/**
 * Mark Six Oracle — Official HKJC GraphQL Data Pipeline & Telegram Jackpot Alert
 *
 * Fetches real, official Hong Kong Mark Six data directly from HKJC's GraphQL endpoint:
 *   https://info.cld.hkjc.com/graphql/base/
 *
 * 1. Calls `marksixResult` with `variables: {}` to get the latest completed draw +
 *    the live upcoming draw (next draw date, stop selling time, snowball name,
 *    jackpot/snowball amount, turnover, and estimated 1st Division Prize Fund).
 * 2. Calls `marksixResult` with `variables: { lastNDraw: 100 }` to refresh recent
 *    historical draw results (deduplicated, sorted newest first).
 * 3. Updates `public/data/marksix_history.json` (preserving backtest records, and
 *    automatically settling any pending backtest records matching newly drawn IDs).
 * 4. Sends a Telegram Bot API alert when upcoming Estimated 1st Division Prize Fund
 *    >= JACKPOT_THRESHOLD (default HK$30,000,000).
 *
 * Flags:
 *   --no-notify   Skip sending Telegram message (useful for local data refreshes)
 */

import fs from 'node:fs'
import path from 'node:path'

const DATA_PATH = path.resolve(process.cwd(), 'public/data/marksix_history.json')
const THRESHOLD = Number(process.env.JACKPOT_THRESHOLD || 30_000_000)
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || ''
const HKJC_GRAPHQL_URL =
  process.env.MARKSIX_GRAPHQL_URL || 'https://info.cld.hkjc.com/graphql/base/'
const NO_NOTIFY = process.argv.includes('--no-notify')
const LAST_N_DRAWS = Number(process.env.MARKSIX_LAST_N || 100)

const MARKSIX_QUERY = `fragment lotteryDrawsFragment on LotteryDraw {
  id
  year
  no
  openDate
  closeDate
  drawDate
  status
  snowballCode
  snowballName_en
  snowballName_ch
  lotteryPool {
    sell
    status
    totalInvestment
    jackpot
    unitBet
    estimatedPrize
    derivedFirstPrizeDiv
    lotteryPrizes {
      type
      winningUnit
      dividend
    }
  }
  drawResult {
    drawnNo
    xDrawnNo
  }
}

query marksixResult($lastNDraw: Int, $startDate: String, $endDate: String, $drawType: LotteryDrawType) {
  lotteryDraws(
    lastNDraw: $lastNDraw
    startDate: $startDate
    endDate: $endDate
    drawType: $drawType
  ) {
    ...lotteryDrawsFragment
  }
}`

function formatHKD(amount) {
  return `HK$${Math.round(amount).toLocaleString('en-US')}`
}

function formatWan(amount) {
  if (amount >= 100_000_000) {
    return `${(amount / 100_000_000).toFixed(2).replace(/\.00$/, '')} 億`
  }
  return `${Math.round(amount / 10_000).toLocaleString('en-US')} 萬`
}

function toDisplayDrawId(year, no, snowballCode) {
  const yy = String(year).slice(-2)
  const nn = String(no).padStart(3, '0')
  const suffix = snowballCode ? ` ${snowballCode}` : ''
  return `${yy}/${nn}${suffix}`
}

function toIsoDate(rawDate) {
  return String(rawDate || '').slice(0, 10)
}

function toTimeHHMM(rawCloseDate, fallback = '21:15') {
  const m = String(rawCloseDate || '').match(/T(\d{2}:\d{2})/)
  return m ? m[1] : fallback
}

function toNumberOrUndefined(val) {
  if (val === null || val === undefined || val === '') return undefined
  const n = Number(val)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function normalizeCompletedDraw(raw) {
  if (!raw || raw.status !== 'Result') return null
  const drawnNo = raw.drawResult?.drawnNo
  const xDrawnNo = Number(raw.drawResult?.xDrawnNo)
  const date = toIsoDate(raw.drawDate)
  if (
    !Array.isArray(drawnNo) ||
    drawnNo.length !== 6 ||
    !Number.isInteger(xDrawnNo) ||
    xDrawnNo < 1 ||
    xDrawnNo > 49 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return null
  }

  const pool = raw.lotteryPool || {}
  const unitBet = Number(pool.unitBet || 10) || 10
  const firstPrizeObj = Array.isArray(pool.lotteryPrizes)
    ? pool.lotteryPrizes.find((p) => Number(p.type) === 1)
    : undefined

  // Prefer derivedFirstPrizeDiv (HKJC's published Est. 1st Division Prize Fund), else jackpot
  const firstPrizePool =
    toNumberOrUndefined(pool.derivedFirstPrizeDiv) ??
    toNumberOrUndefined(pool.estimatedPrize) ??
    toNumberOrUndefined(pool.jackpot)

  const winnersUnits = firstPrizeObj
    ? Number((Number(firstPrizeObj.winningUnit || 0) / unitBet).toFixed(1))
    : undefined

  const firstPrizeDividend = firstPrizeObj
    ? toNumberOrUndefined(firstPrizeObj.dividend)
    : undefined

  return {
    id: toDisplayDrawId(raw.year, raw.no),
    officialId: String(raw.id || ''),
    date,
    drawTime: '21:30 HKT',
    numbers: drawnNo.map(Number).sort((a, b) => a - b),
    extra: xDrawnNo,
    ...(firstPrizePool !== undefined ? { firstPrizePool } : {}),
    ...(toNumberOrUndefined(pool.totalInvestment) !== undefined
      ? { turnover: toNumberOrUndefined(pool.totalInvestment) }
      : {}),
    ...(toNumberOrUndefined(pool.jackpot) !== undefined
      ? { jackpot: toNumberOrUndefined(pool.jackpot) }
      : {}),
    ...(firstPrizeDividend !== undefined ? { firstPrizeDividend } : {}),
    ...(raw.snowballName_ch ? { snowballName: String(raw.snowballName_ch) } : {}),
    ...(winnersUnits !== undefined ? { winnersCount: winnersUnits } : {}),
    source: 'hkjc-graphql',
  }
}

function normalizeUpcomingDraw(raw) {
  if (!raw || raw.status === 'Result') return null
  const date = toIsoDate(raw.drawDate)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const pool = raw.lotteryPool || {}
  const estimatedFirstPrize =
    toNumberOrUndefined(pool.derivedFirstPrizeDiv) ??
    toNumberOrUndefined(pool.estimatedPrize) ??
    toNumberOrUndefined(pool.jackpot) ??
    8_000_000

  const stopSellingTime = toTimeHHMM(raw.closeDate, '21:15')
  const snowballName = raw.snowballName_ch || undefined
  const jackpotAmount = toNumberOrUndefined(pool.jackpot)
  const turnover = toNumberOrUndefined(pool.totalInvestment)

  return {
    id: toDisplayDrawId(raw.year, raw.no, raw.snowballCode),
    officialId: String(raw.id || ''),
    date,
    time: '21:30',
    stopSellingTime,
    estimatedFirstPrize,
    ...(jackpotAmount !== undefined ? { jackpotAmount } : {}),
    ...(turnover !== undefined ? { turnover } : {}),
    ...(snowballName ? { snowballName } : {}),
    note:
      estimatedFirstPrize >= THRESHOLD
        ? `HKJC 官方估計頭獎基金達 ${formatHKD(estimatedFirstPrize)}（已突破 ${formatWan(THRESHOLD)} 門檻）。`
        : `HKJC 官方估計頭獎基金為 ${formatHKD(estimatedFirstPrize)}（未達 ${formatWan(THRESHOLD)} 提醒門檻）。`,
    lastUpdated: new Date().toISOString(),
    dataSource: 'live-api',
  }
}

async function queryHkjc(variables) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const res = await fetch(HKJC_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://bet.hkjc.com',
        Referer: 'https://bet.hkjc.com/',
        'User-Agent':
          'Mozilla/5.0 (compatible; MarkSixOracleBot/1.0; +https://github.com/actions)',
      },
      body: JSON.stringify({
        operationName: 'marksixResult',
        variables,
        query: MARKSIX_QUERY,
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      throw new Error(`HKJC GraphQL HTTP ${res.status}`)
    }
    const json = await res.json()
    if (json.errors?.length) {
      throw new Error(`HKJC GraphQL error: ${json.errors[0].message}`)
    }
    return json.data?.lotteryDraws || []
  } finally {
    clearTimeout(timeout)
  }
}

function getWeekdayZh(dateStr) {
  const d = new Date(`${dateStr}T12:00:00+08:00`)
  const days = ['日', '一', '二', '三', '四', '五', '六']
  return `星期${days[d.getDay()]}`
}

async function sendTelegramAlert(upcoming, latestDraw, state) {
  if (NO_NOTIFY) {
    console.log('[Telegram] Skipped (--no-notify flag).')
    return
  }
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.log('[Telegram] Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID; skipping notification.')
    return
  }

  // Avoid sending duplicate identical alerts when neither the draw ID nor prize pool changed
  const alertKey = `${upcoming.id}:${upcoming.estimatedFirstPrize}`
  if (process.env.FORCE_NOTIFY !== 'true' && state.lastNotifiedKey === alertKey) {
    console.log(`[Telegram] Already notified for ${alertKey}; skipping duplicate alert.`)
    return
  }

  const lines = [
    '🔮 【Mark Six Oracle · HKJC 官方頭獎情報】',
    `🚨 頭獎基金突破 ${formatWan(THRESHOLD)}！`,
    '',
    `📅 下期攪珠：${upcoming.date}（${getWeekdayZh(upcoming.date)}）${upcoming.time || '21:30'} HKT`,
    `⏰ 截止投注：${upcoming.stopSellingTime || '21:15'} HKT`,
    `🎫 攪珠期數：${upcoming.id}${upcoming.snowballName ? `｜${upcoming.snowballName}` : ''}`,
    `💰 估計頭獎基金：${formatHKD(upcoming.estimatedFirstPrize)}（約 ${formatWan(upcoming.estimatedFirstPrize)}）`,
  ]

  if (upcoming.jackpotAmount) {
    lines.push(`🏆 金多寶 / 多寶獎金：${formatHKD(upcoming.jackpotAmount)}`)
  }
  if (upcoming.turnover) {
    lines.push(`📈 暫時總投注額：${formatHKD(upcoming.turnover)}`)
  }
  if (latestDraw) {
    lines.push(
      '',
      `📌 上期開獎結果（${latestDraw.id} · ${latestDraw.date}）：`,
      `   ${latestDraw.numbers.map((n) => String(n).padStart(2, '0')).join(' · ')} + 特 ${String(latestDraw.extra).padStart(2, '0')}`
    )
  }

  lines.push('', '資料來源：香港賽馬會 bet.hkjc.com', '※ 免責聲明：六合彩為隨機數學事件，僅供數據追蹤與研究參考。')

  const endpoint = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: lines.join('\n'),
      disable_web_page_preview: true,
    }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok || !body.ok) {
    throw new Error(`Telegram API failed: ${body.description || res.status}`)
  }
  state.lastNotifiedKey = alertKey
  console.log('[Telegram] Alert sent successfully for', alertKey)
}

async function main() {
  const dataset = fs.existsSync(DATA_PATH)
    ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
    : { updatedAt: '', upcoming: null, draws: [], backtestSeed: [] }

  // 1. Fetch active current + next open draw (variables: {})
  const activeDraws = await queryHkjc({})
  const openDrawRaw = activeDraws.find((d) => d.status !== 'Result')
  const latestCompletedFromActive = activeDraws
    .map(normalizeCompletedDraw)
    .filter(Boolean)

  // 2. Fetch last N completed historical draws
  const historyRaw = await queryHkjc({ lastNDraw: LAST_N_DRAWS })
  const historyNormalized = historyRaw.map(normalizeCompletedDraw).filter(Boolean)

  // Merge strictly real HKJC draws when seeding/updating
  const realMap = new Map()
  for (const d of dataset.draws || []) {
    // Only keep prior hkjc-graphql draws (discard old fake seed-archive mock draws)
    if (d.source === 'hkjc-graphql' || d.source === 'manual' || d.source === 'live-api') {
      realMap.set(d.id, d)
    }
  }
  let addedCount = 0
  for (const d of [...latestCompletedFromActive, ...historyNormalized]) {
    if (!realMap.has(d.id)) addedCount += 1
    realMap.set(d.id, d)
  }

  dataset.draws = Array.from(realMap.values()).sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  )

  // 3. Update upcoming draw with exact official HKJC date & estimated prize
  const upcomingNormalized = openDrawRaw ? normalizeUpcomingDraw(openDrawRaw) : null
  if (upcomingNormalized) {
    dataset.upcoming = upcomingNormalized
    console.log(
      `[HKJC] Next draw: ${upcomingNormalized.id} on ${upcomingNormalized.date} | Est. 1st Prize: ${formatHKD(upcomingNormalized.estimatedFirstPrize)}${upcomingNormalized.snowballName ? ` (${upcomingNormalized.snowballName})` : ''}`
    )
  } else {
    console.warn('[HKJC] No open upcoming draw found in activeDraws response; preserving existing upcoming.')
  }

  // 4. Reconcile any pending backtestSeed records against newly fetched completed draws
  const drawLookup = new Map(dataset.draws.map((d) => [d.id, d]))
  if (Array.isArray(dataset.backtestSeed)) {
    dataset.backtestSeed = dataset.backtestSeed.map((bt) => {
      const normalizedId = String(bt.drawId || '').split(' ')[0]
      const actual = drawLookup.get(normalizedId)
      if (actual && bt.status === 'pending') {
        return {
          ...bt,
          actualMain: actual.numbers,
          actualExtra: actual.extra,
          status: 'settled',
        }
      }
      return bt
    })
  }

  dataset.updatedAt = new Date().toISOString()
  dataset.sourceUrl = 'https://bet.hkjc.com/en/marksix'

  fs.writeFileSync(DATA_PATH, JSON.stringify(dataset, null, 2) + '\n', 'utf8')
  console.log(
    `[Save] Updated ${DATA_PATH}: ${dataset.draws.length} real HKJC draws (${addedCount} new). Latest: ${dataset.draws[0]?.id} (${dataset.draws[0]?.date})`
  )

  // 5. Telegram alert check
  const estPrize = Number(dataset.upcoming?.estimatedFirstPrize || 0)
  console.log(`[Check] Upcoming prize: ${formatHKD(estPrize)} | Threshold: ${formatHKD(THRESHOLD)}`)
  if (dataset.upcoming && estPrize >= THRESHOLD) {
    dataset.meta = dataset.meta || {}
    await sendTelegramAlert(dataset.upcoming, dataset.draws[0], dataset.meta)
    fs.writeFileSync(DATA_PATH, JSON.stringify(dataset, null, 2) + '\n', 'utf8')
  }
}

main().catch((err) => {
  console.error('[Pipeline Error]', err)
  process.exit(1)
})
