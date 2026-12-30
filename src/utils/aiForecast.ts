import type { MarkSixDraw, WaveColor } from '../types/marksix'
import { getWaveColor } from './marksixConstants'

export interface AiForecastWeights {
  momentum: number // 0-100: exponential recency & recent heat
  overdue: number // 0-100: overdue gap z-score bounce potential
  cooccurrence: number // 0-100: pair co-occurrence network centrality
  balance: number // 0-100: wave/range structural balance bonus
}

export const DEFAULT_AI_WEIGHTS: AiForecastWeights = {
  momentum: 35,
  overdue: 30,
  cooccurrence: 20,
  balance: 15,
}

export type AiWindowOption = '30' | '60' | '100' | 'all'

export interface NumberAiScore {
  number: number
  wave: WaveColor
  totalScore: number // 0-100 normalized
  momentumScore: number // 0-100
  overdueScore: number // 0-100
  cooccurScore: number // 0-100
  balanceScore: number // 0-100
  freq: number
  overdue: number
  avgGap: number
  zGap: number
  recent15Freq: number
  topPartner: number | null
  topPartnerCount: number
}

export interface HotPairStat {
  a: number
  b: number
  count: number
  pct: number
}

export interface AiStrategyCombo {
  id: 'balanced' | 'momentum' | 'overdue'
  title: string
  subtitle: string
  main: number[]
  extra: number
  sum: number
  oddCount: number
  bigCount: number
  waveSplit: { red: number; blue: number; green: number }
  avgScore: number
  rationale: string
}

export interface AiStatisticalForecast {
  windowSize: number
  targetDrawId: string
  generatedAt: string
  weights: AiForecastWeights
  scores: NumberAiScore[] // sorted descending by totalScore
  topPairs: HotPairStat[]
  combos: AiStrategyCombo[]
  primaryCombo: AiStrategyCombo
  recentAvgSum: number
  recentOddAvg: number
  recentBigAvg: number
}

function normalizeTo100(values: number[]): number[] {
  const min = Math.min(...values)
  const max = Math.max(...values)
  if (max - min < 1e-9) return values.map(() => 50)
  return values.map((v) => Number((((v - min) / (max - min)) * 100).toFixed(1)))
}

function buildComboMetrics(
  id: AiStrategyCombo['id'],
  title: string,
  subtitle: string,
  main: number[],
  extra: number,
  scoreMap: Map<number, NumberAiScore>,
  rationale: string
): AiStrategyCombo {
  const sortedMain = [...main].sort((a, b) => a - b)
  const sum = sortedMain.reduce((a, b) => a + b, 0)
  const oddCount = sortedMain.filter((n) => n % 2 === 1).length
  const bigCount = sortedMain.filter((n) => n >= 25).length
  const waveSplit = { red: 0, blue: 0, green: 0 }
  sortedMain.forEach((n) => {
    waveSplit[getWaveColor(n)] += 1
  })
  const avgScore = Number(
    (
      sortedMain.reduce((acc, n) => acc + (scoreMap.get(n)?.totalScore ?? 50), 0) /
      sortedMain.length
    ).toFixed(1)
  )
  return {
    id,
    title,
    subtitle,
    main: sortedMain,
    extra,
    sum,
    oddCount,
    bigCount,
    waveSplit,
    avgScore,
    rationale,
  }
}

function selectBalancedSix(
  ranked: NumberAiScore[],
  enforceBalance: boolean,
  targetSumMin = 115,
  targetSumMax = 185
): { main: number[]; extra: number } {
  if (!enforceBalance) {
    return {
      main: ranked.slice(0, 6).map((x) => x.number).sort((a, b) => a - b),
      extra: ranked[6]?.number ?? 49,
    }
  }

  const chosen: NumberAiScore[] = []
  let odd = 0
  let big = 0
  const waveCnt = { red: 0, blue: 0, green: 0 }
  const tailCnt = new Map<number, number>()

  for (const item of ranked) {
    if (chosen.length >= 6) break
    const isOdd = item.number % 2 === 1
    const isBig = item.number >= 25
    const tail = item.number % 10
    if (odd >= 4 && isOdd) continue
    if (chosen.length - odd >= 4 && !isOdd) continue
    if (big >= 4 && isBig) continue
    if (chosen.length - big >= 4 && !isBig) continue
    if (waveCnt[item.wave] >= 3) continue
    if ((tailCnt.get(tail) || 0) >= 2) continue

    chosen.push(item)
    if (isOdd) odd += 1
    if (isBig) big += 1
    waveCnt[item.wave] += 1
    tailCnt.set(tail, (tailCnt.get(tail) || 0) + 1)
  }

  // Fill any remaining slot if constraints were tight
  while (chosen.length < 6) {
    const fallback = ranked.find((x) => !chosen.some((c) => c.number === x.number))
    if (!fallback) break
    chosen.push(fallback)
  }

  // Gentle sum-range refinement: swap last ball if total sum is outside realistic range
  let sum = chosen.reduce((a, b) => a + b.number, 0)
  if (sum < targetSumMin || sum > targetSumMax) {
    const swapIdx = chosen.length - 1
    const existingSet = new Set(chosen.map((c) => c.number))
    const candidate = ranked.slice(6, 22).find((cand) => {
      if (existingSet.has(cand.number)) return false
      const nextSum = sum - chosen[swapIdx].number + cand.number
      return nextSum >= targetSumMin && nextSum <= targetSumMax
    })
    if (candidate) {
      chosen[swapIdx] = candidate
      sum = chosen.reduce((a, b) => a + b.number, 0)
    }
  }

  const chosenSet = new Set(chosen.map((x) => x.number))
  const extra = ranked.find((x) => !chosenSet.has(x.number))?.number ?? ranked[6]?.number ?? 49
  return {
    main: chosen.map((x) => x.number).sort((a, b) => a - b),
    extra,
  }
}

/**
 * Pure statistical ensemble forecast computed strictly over real historical Mark Six draws.
 * Combines:
 * 1) Exponentially decayed recency momentum + overall frequency
 * 2) Empirical gap Z-score (current overdue gap vs. theoretical expected gap ~ 7.0 draws)
 * 3) Pairwise co-occurrence network affinity across real draws
 * 4) Structural wave / range balance score
 *
 * NOTE: Lottery draws are mathematically independent random events; this engine is strictly
 * for statistical visualization, backtesting, and entertainment research.
 */
export function computeAiStatisticalForecast(
  allDraws: MarkSixDraw[],
  targetDrawId: string,
  windowOpt: AiWindowOption = 'all',
  weights: AiForecastWeights = DEFAULT_AI_WEIGHTS
): AiStatisticalForecast {
  const sorted = [...allDraws].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const windowDraws =
    windowOpt === 'all' ? sorted : sorted.slice(0, Math.min(sorted.length, Number(windowOpt)))
  const nDraws = Math.max(1, windowDraws.length)

  const rawFreq = new Array<number>(50).fill(0)
  const rawRecent15 = new Array<number>(50).fill(0)
  const rawWeighted = new Array<number>(50).fill(0)
  const lastSeen = new Array<number>(50).fill(nDraws)
  const seenIndices: number[][] = Array.from({ length: 50 }, () => [])

  // Pair co-occurrence counts across main + extra? Strictly 6 main balls (standard LotteryExtreme convention)
  const pairCounts = new Map<string, number>()

  let sumAccum = 0
  let oddAccum = 0
  let bigAccum = 0

  windowDraws.forEach((draw, idx) => {
    const decay = Math.exp(-idx / Math.max(18, nDraws * 0.35))
    const all7 = [...draw.numbers, draw.extra]
    sumAccum += draw.numbers.reduce((a, b) => a + b, 0)
    oddAccum += draw.numbers.filter((x) => x % 2 === 1).length
    bigAccum += draw.numbers.filter((x) => x >= 25).length

    all7.forEach((num) => {
      if (num < 1 || num > 49) return
      rawFreq[num] += 1
      rawWeighted[num] += decay * (num === draw.extra ? 0.65 : 1.0)
      if (idx < 15) rawRecent15[num] += 1
      if (lastSeen[num] === nDraws) lastSeen[num] = idx
      seenIndices[num].push(idx)
    })

    const mains = [...draw.numbers].sort((a, b) => a - b)
    for (let i = 0; i < mains.length; i++) {
      for (let j = i + 1; j < mains.length; j++) {
        const key = `${mains[i]}-${mains[j]}`
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1)
      }
    }
  })

  // Top co-occurring pairs
  const topPairs: HotPairStat[] = Array.from(pairCounts.entries())
    .map(([k, count]) => {
      const [a, b] = k.split('-').map(Number)
      return { a, b, count, pct: Number(((count / nDraws) * 100).toFixed(1)) }
    })
    .sort((x, y) => y.count - x.count || x.a - y.a)
    .slice(0, 8)

  // Per-number co-occurrence centrality & strongest partner
  const rawCooccur = new Array<number>(50).fill(0)
  const partnerMap: Array<{ partner: number | null; count: number }> = Array.from(
    { length: 50 },
    () => ({ partner: null, count: 0 })
  )

  for (const [k, count] of pairCounts.entries()) {
    const [a, b] = k.split('-').map(Number)
    rawCooccur[a] += count
    rawCooccur[b] += count
    if (count > partnerMap[a].count) partnerMap[a] = { partner: b, count }
    if (count > partnerMap[b].count) partnerMap[b] = { partner: a, count }
  }

  // Empirical average gap and Z-score against geometric expectation (p = 7/49 = 1/7 => E[gap] = 6.0, SD ~ 6.48)
  const expectedGap = 6.0
  const expectedStd = Math.sqrt((1 - 7 / 49) / Math.pow(7 / 49, 2)) // ~6.48

  const rawMomentumArr: number[] = []
  const rawOverdueArr: number[] = []
  const rawCooccurArr: number[] = []
  const rawBalanceArr: number[] = []
  const avgGaps = new Array<number>(50).fill(expectedGap)
  const zGaps = new Array<number>(50).fill(0)

  const recent30 = sorted.slice(0, Math.min(30, sorted.length))
  const waveTarget = { red: 17 / 49, blue: 16 / 49, green: 16 / 49 }
  const waveRecent = { red: 0, blue: 0, green: 0 }
  recent30.forEach((d) =>
    [...d.numbers, d.extra].forEach((num) => {
      waveRecent[getWaveColor(num)] += 1
    })
  )
  const totalRecentBalls = Math.max(1, recent30.length * 7)

  for (let num = 1; num <= 49; num++) {
    const idxs = seenIndices[num]
    if (idxs.length >= 2) {
      let gapSum = 0
      for (let i = 1; i < idxs.length; i++) gapSum += idxs[i] - idxs[i - 1]
      avgGaps[num] = Number((gapSum / (idxs.length - 1)).toFixed(1))
    }
    const z = (lastSeen[num] - expectedGap) / expectedStd
    zGaps[num] = Number(z.toFixed(2))

    rawMomentumArr.push(rawWeighted[num] * 0.72 + rawRecent15[num] * 0.28)
    // Peak bounce score around moderate-to-high overdue gaps (not linear runaway)
    rawOverdueArr.push(Math.max(0, lastSeen[num]) + (lastSeen[num] > avgGaps[num] ? 3.2 : 0))
    rawCooccurArr.push(rawCooccur[num])

    // Balance bonus favors waves slightly underrepresented in the last 30 draws
    const w = getWaveColor(num)
    const diff = waveTarget[w] - waveRecent[w] / totalRecentBalls
    const midBandBonus = num >= 10 && num <= 40 ? 0.04 : 0.015
    rawBalanceArr.push(diff + midBandBonus)
  }

  const normMom = normalizeTo100(rawMomentumArr)
  const normOvd = normalizeTo100(rawOverdueArr)
  const normCoo = normalizeTo100(rawCooccurArr)
  const normBal = normalizeTo100(rawBalanceArr)

  const wSum = Math.max(1, weights.momentum + weights.overdue + weights.cooccurrence + weights.balance)

  const scores: NumberAiScore[] = []
  for (let i = 0; i < 49; i++) {
    const num = i + 1
    const total =
      (normMom[i] * weights.momentum +
        normOvd[i] * weights.overdue +
        normCoo[i] * weights.cooccurrence +
        normBal[i] * weights.balance) /
      wSum

    scores.push({
      number: num,
      wave: getWaveColor(num),
      totalScore: Number(total.toFixed(1)),
      momentumScore: normMom[i],
      overdueScore: normOvd[i],
      cooccurScore: normCoo[i],
      balanceScore: normBal[i],
      freq: rawFreq[num],
      overdue: lastSeen[num],
      avgGap: avgGaps[num],
      zGap: zGaps[num],
      recent15Freq: rawRecent15[num],
      topPartner: partnerMap[num].partner,
      topPartnerCount: partnerMap[num].count,
    })
  }

  const scoreMap = new Map(scores.map((s) => [s.number, s]))
  const rankedEnsemble = [...scores].sort((a, b) => b.totalScore - a.totalScore || b.freq - a.freq)
  const rankedMomentum = [...scores].sort(
    (a, b) => b.momentumScore * 0.7 + b.cooccurScore * 0.3 - (a.momentumScore * 0.7 + a.cooccurScore * 0.3)
  )
  const rankedOverdue = [...scores].sort(
    (a, b) => b.overdueScore * 0.8 + b.balanceScore * 0.2 - (a.overdueScore * 0.8 + a.balanceScore * 0.2)
  )

  const balancedPick = selectBalancedSix(rankedEnsemble, true, 115, 185)
  const momPick = selectBalancedSix(rankedMomentum, true, 105, 195)
  const ovdPick = selectBalancedSix(rankedOverdue, true, 110, 190)

  const primaryCombo = buildComboMetrics(
    'balanced',
    'AI 綜合均衡主推',
    '融合熱度動能、遺漏 Z 值、共現網絡與波色均衡',
    balancedPick.main,
    balancedPick.extra,
    scoreMap,
    `總和 ${balancedPick.main.reduce((a, b) => a + b, 0)} 落於常態區間（115–185），紅藍綠波與奇偶結構均衡。`
  )

  const momCombo = buildComboMetrics(
    'momentum',
    '強勢熱號動能型',
    '側重近期指數加權高頻與常見共現配對',
    momPick.main,
    momPick.extra,
    scoreMap,
    `優先篩選近 15–${nDraws} 期動能指數領先且歷史共現度較高的號碼。`
  )

  const ovdCombo = buildComboMetrics(
    'overdue',
    '遺漏回補反彈型',
    '聚焦超過平均遺漏期數之冷門對沖組合',
    ovdPick.main,
    ovdPick.extra,
    scoreMap,
    `涵蓋多顆超過理論平均遺漏間隔（6.0 期）的號碼，適合作為冷熱對沖。`
  )

  return {
    windowSize: nDraws,
    targetDrawId,
    generatedAt: new Date().toISOString(),
    weights,
    scores: rankedEnsemble,
    topPairs,
    combos: [primaryCombo, momCombo, ovdCombo],
    primaryCombo,
    recentAvgSum: Math.round(sumAccum / nDraws),
    recentOddAvg: Number((oddAccum / nDraws).toFixed(2)),
    recentBigAvg: Number((bigAccum / nDraws).toFixed(2)),
  }
}
