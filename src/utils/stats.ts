import type { MarkSixDataset, MarkSixDraw, WaveColor } from '../types/marksix'
import { getWaveColor } from './marksixConstants'

export type TimeframeOption = '30' | '100' | 'all'

export interface NumberStat {
  number: number
  count: number
  mainCount: number
  extraCount: number
  wave: WaveColor
  overdue: number // draws since last seen (0 = seen in latest draw)
  frequencyPct: number
}

export interface DrawSummaryStats {
  totalDraws: number
  numberStats: NumberStat[]
  hotNumbers: NumberStat[]
  coldNumbers: NumberStat[]
  overdueNumbers: NumberStat[]
  oddEven: {
    odd: number
    even: number
    oddPct: number
    evenPct: number
    avgOddPerDraw: number
  }
  bigSmall: {
    big: number // 25-49
    small: number // 1-24
    bigPct: number
    smallPct: number
    avgBigPerDraw: number
  }
  waveDist: Array<{
    wave: WaveColor
    label: string
    count: number
    pct: number
    fill: string
  }>
  sumTrend: Array<{
    id: string
    shortId: string
    date: string
    sum: number
    avg: number
    extra: number
    oddCount: number
  }>
  avgSum: number
  minSum: number
  maxSum: number
}

export function sliceByTimeframe(draws: MarkSixDraw[], timeframe: TimeframeOption): MarkSixDraw[] {
  const sorted = [...draws].sort((a, b) => b.date.localeCompare(a.date))
  if (timeframe === '30') return sorted.slice(0, 30)
  if (timeframe === '100') return sorted.slice(0, 100)
  return sorted
}

export function computeDrawStats(draws: MarkSixDraw[], includeExtra = true): DrawSummaryStats {
  const sorted = [...draws].sort((a, b) => b.date.localeCompare(a.date))
  const totalDraws = sorted.length

  const counts = new Array<number>(50).fill(0)
  const mainCounts = new Array<number>(50).fill(0)
  const extraCounts = new Array<number>(50).fill(0)
  const lastSeen = new Array<number>(50).fill(totalDraws)

  let odd = 0
  let even = 0
  let big = 0
  let small = 0
  let redCount = 0
  let blueCount = 0
  let greenCount = 0

  sorted.forEach((draw, idx) => {
    const balls = includeExtra ? [...draw.numbers, draw.extra] : [...draw.numbers]
    draw.numbers.forEach((n) => {
      if (n >= 1 && n <= 49) {
        mainCounts[n] += 1
        if (lastSeen[n] === totalDraws) lastSeen[n] = idx
      }
    })
    if (draw.extra >= 1 && draw.extra <= 49) {
      extraCounts[draw.extra] += 1
      if (includeExtra && lastSeen[draw.extra] === totalDraws) lastSeen[draw.extra] = idx
    }

    balls.forEach((n) => {
      if (n < 1 || n > 49) return
      counts[n] += 1
      if (n % 2 === 1) odd += 1
      else even += 1
      if (n >= 25) big += 1
      else small += 1
      const w = getWaveColor(n)
      if (w === 'red') redCount += 1
      else if (w === 'blue') blueCount += 1
      else greenCount += 1
    })
  })

  const totalBalls = Math.max(1, odd + even)
  const numberStats: NumberStat[] = []
  for (let n = 1; n <= 49; n++) {
    numberStats.push({
      number: n,
      count: counts[n],
      mainCount: mainCounts[n],
      extraCount: extraCounts[n],
      wave: getWaveColor(n),
      overdue: lastSeen[n],
      frequencyPct: Number(((counts[n] / Math.max(1, totalDraws)) * 100).toFixed(1)),
    })
  }

  const hotNumbers = [...numberStats].sort((a, b) => b.count - a.count || a.overdue - b.overdue).slice(0, 10)
  const coldNumbers = [...numberStats].sort((a, b) => a.count - b.count || b.overdue - a.overdue).slice(0, 10)
  const overdueNumbers = [...numberStats].sort((a, b) => b.overdue - a.overdue || a.count - b.count).slice(0, 10)

  const chronological = [...sorted].reverse()
  const sums = chronological.map((d) => d.numbers.reduce((acc, n) => acc + n, 0))
  const avgSum = sums.length > 0 ? Math.round(sums.reduce((a, b) => a + b, 0) / sums.length) : 150
  const minSum = sums.length > 0 ? Math.min(...sums) : 0
  const maxSum = sums.length > 0 ? Math.max(...sums) : 0

  const sumTrend = chronological.map((d, i) => ({
    id: d.id,
    shortId: d.id.split('/')[1] || d.id,
    date: d.date,
    sum: sums[i],
    avg: avgSum,
    extra: d.extra,
    oddCount: d.numbers.filter((n) => n % 2 === 1).length,
  }))

  return {
    totalDraws,
    numberStats,
    hotNumbers,
    coldNumbers,
    overdueNumbers,
    oddEven: {
      odd,
      even,
      oddPct: Number(((odd / totalBalls) * 100).toFixed(1)),
      evenPct: Number(((even / totalBalls) * 100).toFixed(1)),
      avgOddPerDraw: totalDraws > 0 ? Number((odd / totalDraws).toFixed(2)) : 0,
    },
    bigSmall: {
      big,
      small,
      bigPct: Number(((big / totalBalls) * 100).toFixed(1)),
      smallPct: Number(((small / totalBalls) * 100).toFixed(1)),
      avgBigPerDraw: totalDraws > 0 ? Number((big / totalDraws).toFixed(2)) : 0,
    },
    waveDist: [
      { wave: 'red', label: '紅波', count: redCount, pct: Number(((redCount / totalBalls) * 100).toFixed(1)), fill: '#E14D56' },
      { wave: 'blue', label: '藍波', count: blueCount, pct: Number(((blueCount / totalBalls) * 100).toFixed(1)), fill: '#3B8EEA' },
      { wave: 'green', label: '綠波', count: greenCount, pct: Number(((greenCount / totalBalls) * 100).toFixed(1)), fill: '#22B573' },
    ],
    sumTrend,
    avgSum,
    minSum,
    maxSum,
  }
}

export function validateImportedDraw(raw: unknown): MarkSixDraw | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || typeof r.date !== 'string') return null
  if (!Array.isArray(r.numbers) || r.numbers.length !== 6) return null
  const nums = r.numbers.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 49)
  const unique = new Set(nums)
  const extra = Number(r.extra)
  if (nums.length !== 6 || unique.size !== 6) return null
  if (!Number.isInteger(extra) || extra < 1 || extra > 49 || unique.has(extra)) return null
  return {
    id: r.id.trim(),
    date: r.date.trim().slice(0, 10),
    drawTime: typeof r.drawTime === 'string' ? r.drawTime : '21:30 HKT',
    numbers: [...nums].sort((a, b) => a - b),
    extra,
    ...(typeof r.firstPrizePool === 'number' ? { firstPrizePool: r.firstPrizePool } : {}),
    ...(typeof r.snowballName === 'string' && r.snowballName ? { snowballName: r.snowballName } : {}),
    ...(typeof r.winnersCount === 'number' ? { winnersCount: r.winnersCount } : {}),
    source: typeof r.source === 'string' ? r.source : 'manual-import',
  }
}

export function parseImportedJson(text: string): { draws: MarkSixDraw[]; upcoming?: MarkSixDataset['upcoming'] } {
  const parsed = JSON.parse(text) as unknown
  if (Array.isArray(parsed)) {
    const draws = parsed.map(validateImportedDraw).filter((x): x is MarkSixDraw => x !== null)
    if (draws.length === 0) throw new Error('JSON 陣列內沒有有效的六合彩攪珠紀錄格式。')
    return { draws }
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>
    if (Array.isArray(obj.draws)) {
      const draws = obj.draws.map(validateImportedDraw).filter((x): x is MarkSixDraw => x !== null)
      if (draws.length === 0) throw new Error('draws 陣列內沒有有效的六合彩攪珠紀錄。')
      const upcoming =
        obj.upcoming && typeof obj.upcoming === 'object' ? (obj.upcoming as MarkSixDataset['upcoming']) : undefined
      return { draws, upcoming }
    }
    const single = validateImportedDraw(obj)
    if (single) return { draws: [single] }
  }
  throw new Error('無法識別的 JSON 格式，請確認包含 id、date、numbers (6個不重複數字) 及 extra。')
}

export function mergeDraws(existing: MarkSixDraw[], incoming: MarkSixDraw[]): MarkSixDraw[] {
  const map = new Map<string, MarkSixDraw>()
  existing.forEach((d) => map.set(d.id, d))
  incoming.forEach((d) => map.set(d.id, d))
  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
}
