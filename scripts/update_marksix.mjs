/**
 * Mark Six Oracle — Weekly Automated Data Pipeline & Telegram Jackpot Alert
 *
 * Triggered by `.github/workflows/weekly_update.yml` every Tue/Thu/Sat night HKT.
 * 1. Attempts to fetch latest Mark Six results & upcoming estimated jackpot from public endpoint(s).
 * 2. Gracefully falls back to existing dataset / timestamp update if blocked by anti-bot/CORS/network.
 * 3. Writes updated `public/data/marksix_history.json` (deduplicated & sorted newest first).
 * 4. Sends a Telegram Bot API alert when upcoming First Division Prize >= JACKPOT_THRESHOLD (default HK$30,000,000).
 */

import fs from 'node:fs'
import path from 'node:path'

const DATA_PATH = path.resolve(process.cwd(), 'public/data/marksix_history.json')
const THRESHOLD = Number(process.env.JACKPOT_THRESHOLD || 30_000_000)
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || ''
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || ''
const MARKSIX_FEED_URL =
  process.env.MARKSIX_FEED_URL ||
  'https://bet.hkjc.com/contentserver/jcbw/cmc/last30draw.json'

function formatHKD(amount) {
  return `HK$${Math.round(amount).toLocaleString('en-US')}`
}

function formatWan(amount) {
  if (amount >= 100_000_000) return `${(amount / 100_000_000).toFixed(2)} 億`
  return `${Math.round(amount / 10_000).toLocaleString('en-US')} 萬`
}

function normalizeDraw(raw) {
  if (!raw || typeof raw !== 'object') return null
  // Handle common HKJC-style JSON fields (`id`, `date`, `no`, `sno`, `sbNameC`, `inv`)
  const id = String(raw.id || '').trim()
  const rawDate = String(raw.date || '').trim()
  const dateMatch = rawDate.match(/(\d{2})\/(\d{2})\/(\d{4})/)
  const isoDate = dateMatch
    ? `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`
    : rawDate.slice(0, 10)

  const numbers = Array.isArray(raw.numbers)
    ? raw.numbers.map(Number)
    : typeof raw.no === 'string'
    ? raw.no.split('+').map((s) => Number(s.trim()))
    : []

  const extra = Number(raw.extra ?? raw.sno)
  if (
    !id ||
    !/^\d{4}-\d{2}-\d{2}$/.test(isoDate) ||
    numbers.length !== 6 ||
    numbers.some((n) => !Number.isInteger(n) || n < 1 || n > 49) ||
    !Number.isInteger(extra) ||
    extra < 1 ||
    extra > 49
  ) {
    return null
  }

  return {
    id,
    date: isoDate,
    drawTime: '21:30 HKT',
    numbers: [...numbers].sort((a, b) => a - b),
    extra,
    ...(raw.firstPrizePool ? { firstPrizePool: Number(raw.firstPrizePool) } : {}),
    ...(raw.sbNameC ? { snowballName: String(raw.sbNameC) } : {}),
    source: 'live-api',
  }
}

async function fetchLatestFromFeed() {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)
  try {
    const res = await fetch(MARKSIX_FEED_URL, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; MarkSixOracleBot/1.0; +https://github.com/actions)',
        Accept: 'application/json',
      },
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`Feed HTTP ${res.status}`)
    const json = await res.json()
    const list = Array.isArray(json) ? json : Array.isArray(json.draws) ? json.draws : []
    const normalized = list.map(normalizeDraw).filter(Boolean)
    return { draws: normalized, upcoming: json.upcoming || null }
  } finally {
    clearTimeout(timeout)
  }
}

function getNextDrawDate(from = new Date()) {
  const cur = new Date(from.getTime())
  // Step forward in HKT (UTC+8) to find next Tue(2), Thu(4), Sat(6)
  for (let i = 1; i <= 7; i++) {
    cur.setUTCDate(cur.getUTCDate() + 1)
    const hktDay = new Date(cur.getTime() + 8 * 3600 * 1000).getUTCDay()
    if (hktDay === 2 || hktDay === 4 || hktDay === 6) {
      return new Date(cur.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10)
    }
  }
  return cur.toISOString().slice(0, 10)
}

async function sendTelegramAlert(upcoming, latestDraw) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.log('[Telegram] Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID; skipping notification.')
    return
  }

  const lines = [
    '🔮 【Mark Six Oracle · 自動頭獎警報】',
    `🚨 頭獎基金突破 ${formatWan(THRESHOLD)}！`,
    '',
    `📅 下期攪珠：${upcoming.date} ${upcoming.time || '21:30'} HKT`,
    `🎫 攪珠期數：${upcoming.id}${upcoming.snowballName ? `｜${upcoming.snowballName}` : ''}`,
    `💰 估計頭獎基金：${formatHKD(upcoming.estimatedFirstPrize)}（約 ${formatWan(upcoming.estimatedFirstPrize)}）`,
  ]

  if (latestDraw) {
    lines.push(
      '',
      `📌 上期結果（${latestDraw.id}）：`,
      `   ${latestDraw.numbers.map((n) => String(n).padStart(2, '0')).join(' · ')} + 特 ${String(latestDraw.extra).padStart(2, '0')}`
    )
  }

  lines.push('', '※ 免責聲明：六合彩為隨機數學事件，本提醒僅供資訊追蹤與研究參考。')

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
  console.log('[Telegram] Alert sent successfully.')
}

async function main() {
  const dataset = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
  const existingMap = new Map(dataset.draws.map((d) => [d.id, d]))
  let addedCount = 0
  let dataSource = 'fallback-mock'

  try {
    const { draws, upcoming } = await fetchLatestFromFeed()
    for (const d of draws) {
      if (!existingMap.has(d.id)) addedCount += 1
      existingMap.set(d.id, d)
    }
    if (draws.length > 0) dataSource = 'live-api'
    if (upcoming && upcoming.estimatedFirstPrize) {
      dataset.upcoming = {
        ...dataset.upcoming,
        ...upcoming,
        lastUpdated: new Date().toISOString(),
        dataSource,
      }
    }
    console.log(`[Feed] Fetched ${draws.length} draws (${addedCount} new).`)
  } catch (err) {
    console.warn(`[Feed] Live fetch unavailable (${err.message}). Keeping existing dataset & advancing metadata cleanly.`)
    // Only bump timestamp / ensure upcoming date isn't stale in fallback mode
    const todayIso = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)
    if (dataset.upcoming.date < todayIso) {
      dataset.upcoming.date = getNextDrawDate()
    }
    dataset.upcoming.lastUpdated = new Date().toISOString()
    dataset.upcoming.dataSource = 'fallback-mock'
  }

  dataset.draws = Array.from(existingMap.values()).sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  )
  dataset.updatedAt = new Date().toISOString()

  fs.writeFileSync(DATA_PATH, JSON.stringify(dataset, null, 2) + '\n', 'utf8')
  console.log(`[Save] Updated ${DATA_PATH} (total ${dataset.draws.length} draws).`)

  const estPrize = Number(dataset.upcoming?.estimatedFirstPrize || 0)
  console.log(`[Check] Upcoming prize: ${formatHKD(estPrize)} | Threshold: ${formatHKD(THRESHOLD)}`)

  if (estPrize >= THRESHOLD) {
    await sendTelegramAlert(dataset.upcoming, dataset.draws[0])
  } else {
    console.log('[Telegram] Prize below threshold; no alert sent.')
  }
}

main().catch((err) => {
  console.error('[Pipeline Error]', err)
  process.exit(1)
})
