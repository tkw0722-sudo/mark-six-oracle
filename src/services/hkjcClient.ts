import type { MarkSixDraw, UpcomingDrawInfo } from '../types/marksix'
import { formatHKD, formatHKDWan } from '../utils/marksixConstants'

const HKJC_GRAPHQL_URL = 'https://info.cld.hkjc.com/graphql/base/'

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

interface RawHkjcDraw {
  id?: string
  year?: string
  no?: number
  closeDate?: string
  drawDate?: string
  status?: string
  snowballCode?: string
  snowballName_ch?: string
  lotteryPool?: {
    sell?: boolean
    status?: string
    totalInvestment?: string
    jackpot?: string
    unitBet?: string
    estimatedPrize?: string
    derivedFirstPrizeDiv?: string
    lotteryPrizes?: Array<{
      type?: number
      winningUnit?: number
      dividend?: string
    }>
  }
  drawResult?: {
    drawnNo?: number[]
    xDrawnNo?: number
  }
}

function toNum(val?: string | number | null): number | undefined {
  if (val === null || val === undefined || val === '') return undefined
  const n = Number(val)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function toDisplayId(year?: string, no?: number, snowballCode?: string): string {
  const yy = String(year || '').slice(-2)
  const nn = String(no ?? '').padStart(3, '0')
  return `${yy}/${nn}${snowballCode ? ` ${snowballCode}` : ''}`
}

function normalizeCompleted(raw: RawHkjcDraw): MarkSixDraw | null {
  if (!raw || raw.status !== 'Result') return null
  const drawn = raw.drawResult?.drawnNo
  const extra = Number(raw.drawResult?.xDrawnNo)
  const date = String(raw.drawDate || '').slice(0, 10)
  if (!Array.isArray(drawn) || drawn.length !== 6 || !Number.isInteger(extra) || extra < 1 || extra > 49) {
    return null
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null

  const pool = raw.lotteryPool || {}
  const unitBet = Number(pool.unitBet || 10) || 10
  const firstPrize = pool.lotteryPrizes?.find((p) => Number(p.type) === 1)

  return {
    id: toDisplayId(raw.year, raw.no),
    officialId: raw.id,
    date,
    drawTime: '21:30 HKT',
    numbers: drawn.map(Number).sort((a, b) => a - b),
    extra,
    firstPrizePool:
      toNum(pool.derivedFirstPrizeDiv) ?? toNum(pool.estimatedPrize) ?? toNum(pool.jackpot),
    firstPrizeDividend: firstPrize ? toNum(firstPrize.dividend) : undefined,
    jackpot: toNum(pool.jackpot),
    turnover: toNum(pool.totalInvestment),
    ...(raw.snowballName_ch ? { snowballName: raw.snowballName_ch } : {}),
    ...(firstPrize
      ? { winnersCount: Number((Number(firstPrize.winningUnit || 0) / unitBet).toFixed(1)) }
      : {}),
    source: 'hkjc-graphql',
  }
}

function normalizeUpcoming(raw: RawHkjcDraw, threshold: number): UpcomingDrawInfo | null {
  if (!raw || raw.status === 'Result') return null
  const date = String(raw.drawDate || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const pool = raw.lotteryPool || {}
  const estimatedFirstPrize =
    toNum(pool.derivedFirstPrizeDiv) ??
    toNum(pool.estimatedPrize) ??
    toNum(pool.jackpot) ??
    8_000_000
  const timeMatch = String(raw.closeDate || '').match(/T(\d{2}:\d{2})/)

  return {
    id: toDisplayId(raw.year, raw.no, raw.snowballCode),
    officialId: raw.id,
    date,
    time: '21:30',
    stopSellingTime: timeMatch ? timeMatch[1] : '21:15',
    estimatedFirstPrize,
    jackpotAmount: toNum(pool.jackpot),
    turnover: toNum(pool.totalInvestment),
    ...(raw.snowballName_ch ? { snowballName: raw.snowballName_ch } : {}),
    note:
      estimatedFirstPrize >= threshold
        ? `HKJC 官方估計頭獎基金達 ${formatHKD(estimatedFirstPrize)}（已突破 ${formatHKDWan(threshold)} 門檻）。`
        : `HKJC 官方估計頭獎基金為 ${formatHKD(estimatedFirstPrize)}。`,
    lastUpdated: new Date().toISOString(),
    dataSource: 'live-api',
  }
}

async function postHkjc(variables: Record<string, unknown>): Promise<RawHkjcDraw[]> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 12000)
  try {
    const res = await fetch(HKJC_GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operationName: 'marksixResult',
        variables,
        query: MARKSIX_QUERY,
      }),
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`HKJC HTTP ${res.status}`)
    const json = (await res.json()) as {
      data?: { lotteryDraws?: RawHkjcDraw[] }
      errors?: Array<{ message?: string }>
    }
    if (json.errors?.length) throw new Error(json.errors[0].message || 'HKJC GraphQL error')
    return json.data?.lotteryDraws || []
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * Fetches live official upcoming draw (next draw date, stop-selling time, snowball,
 * live turnover & estimated 1st Division Prize) + latest completed draws directly
 * from HKJC's CORS-enabled GraphQL API.
 */
export async function fetchLiveHkjcData(threshold = 30_000_000): Promise<{
  upcoming: UpcomingDrawInfo | null
  draws: MarkSixDraw[]
}> {
  const [activeRaw, recentRaw] = await Promise.all([
    postHkjc({}),
    postHkjc({ lastNDraw: 60 }),
  ])

  const openDrawRaw = activeRaw.find((d) => d.status !== 'Result')
  const upcoming = openDrawRaw ? normalizeUpcoming(openDrawRaw, threshold) : null

  const map = new Map<string, MarkSixDraw>()
  for (const r of [...recentRaw, ...activeRaw]) {
    const norm = normalizeCompleted(r)
    if (norm) map.set(norm.id, norm)
  }
  const draws = Array.from(map.values()).sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  )
  return { upcoming, draws }
}
