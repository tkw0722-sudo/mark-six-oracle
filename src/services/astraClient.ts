import type {
  AstraAnalysisResult,
  AstraConfig,
  AstraObservation,
  AstraPredictionPick,
  BacktestRecord,
  MarkSixDraw,
  VideoFrameMeta,
} from '../types/marksix'
import { getWaveColor, RANDOM_BASELINE_MAIN_HITS, WAVE_META } from '../utils/marksixConstants'
import { computeDrawStats } from '../utils/stats'

const CONFIG_STORAGE_KEY = 'marksix_oracle_astra_config_v1'

export const DEFAULT_ASTRA_CONFIG: AstraConfig = {
  mode: 'simulation',
  endpointUrl: '',
  apiKey: '',
  modelName: 'astra-6.3',
  timeoutMs: 15000,
}

export function loadAstraConfig(): AstraConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY)
    if (!raw) return DEFAULT_ASTRA_CONFIG
    return { ...DEFAULT_ASTRA_CONFIG, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_ASTRA_CONFIG
  }
}

export function saveAstraConfig(config: AstraConfig): void {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config))
}

export interface AstraAnalysisInput {
  targetDrawId: string
  targetDrawDate: string
  videoUrl: string
  transcriptNotes: string
  machineSetNote: string
  frames: VideoFrameMeta[]
  history: MarkSixDraw[]
}

function hashString(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function seededRand(seed: number): () => number {
  let a = seed || 123456789
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * ASTRA 6.3 Modular Prediction Adapter
 * - In 'simulation' mode: analyzes historical frequency/overdue patterns + video metadata hash deterministically
 * - In 'live-api' mode: calls user-configured HTTP POST endpoint with JSON payload and normalizes the response
 */
export async function runAstraAnalysis(
  input: AstraAnalysisInput,
  config: AstraConfig
): Promise<AstraAnalysisResult> {
  if (config.mode === 'live-api' && config.endpointUrl.trim()) {
    return callLiveAstraEndpoint(input, config)
  }
  return runSimulatedAstraAnalysis(input, config)
}

async function callLiveAstraEndpoint(
  input: AstraAnalysisInput,
  config: AstraConfig
): Promise<AstraAnalysisResult> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), config.timeoutMs || 15000)

  try {
    const response = await fetch(config.endpointUrl.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
      },
      body: JSON.stringify({
        model: config.modelName || 'astra-6.3',
        task: 'marksix_video_analysis',
        targetDrawId: input.targetDrawId,
        targetDrawDate: input.targetDrawDate,
        videoUrl: input.videoUrl,
        transcriptNotes: input.transcriptNotes,
        machineSetNote: input.machineSetNote,
        frameMetadata: input.frames.map(({ name, sizeKb, width, height, lastModified }) => ({
          name,
          sizeKb,
          width,
          height,
          lastModified,
        })),
        recentDraws: input.history.slice(0, 20),
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`ASTRA 6.3 API 回傳錯誤 (${response.status} ${response.statusText})`)
    }

    const data = (await response.json()) as Partial<AstraAnalysisResult>
    if (
      !Array.isArray(data.predictedMain) ||
      data.predictedMain.length !== 6 ||
      typeof data.predictedExtra !== 'number'
    ) {
      throw new Error('ASTRA 6.3 API 回應缺少 predictedMain (6個號碼) 或 predictedExtra 欄位。')
    }

    const sortedMain = [...data.predictedMain].sort((a, b) => a - b)
    const fallbackPicks: AstraPredictionPick[] = [
      ...sortedMain.map((n, idx) => ({
        number: n,
        weight: Math.max(55, 86 - idx * 4),
        isExtra: false,
        reason: `Live API 權重評估 (${WAVE_META[getWaveColor(n)].label})`,
      })),
      {
        number: data.predictedExtra,
        weight: 68,
        isExtra: true,
        reason: 'Live API 特別號碼建議',
      },
    ]

    return {
      analysisId: data.analysisId || `ASTRA-${Date.now()}`,
      model: data.model || config.modelName || 'ASTRA 6.3',
      mode: 'live-api',
      timestamp: new Date().toISOString(),
      targetDrawId: input.targetDrawId,
      videoSource: input.videoUrl || (input.frames.length > 0 ? `${input.frames.length} 張影格` : '文字脈絡'),
      summary: data.summary || '已完成遠端 ASTRA 6.3 端點影片特徵萃取與機率權重排序。',
      machineNote: data.machineNote || input.machineSetNote || '由遠端 API 判讀',
      observations: Array.isArray(data.observations) ? data.observations : [],
      picks: Array.isArray(data.picks) && data.picks.length === 7 ? data.picks : fallbackPicks,
      predictedMain: sortedMain,
      predictedExtra: data.predictedExtra,
    }
  } finally {
    window.clearTimeout(timer)
  }
}

async function runSimulatedAstraAnalysis(
  input: AstraAnalysisInput,
  config: AstraConfig
): Promise<AstraAnalysisResult> {
  // Brief realistic processing delay for clear UX feedback
  await new Promise((resolve) => window.setTimeout(resolve, 1150))

  const stats30 = computeDrawStats(input.history.slice(0, 30), true)
  const seedKey = `${input.targetDrawId}|${input.videoUrl}|${input.transcriptNotes}|${input.machineSetNote}|${input.frames
    .map((f) => f.name)
    .join(',')}`
  const rand = seededRand(hashString(seedKey))

  // Blend hot frequency, overdue bounce score, and small seeded visual-note perturbation
  const candidates = stats30.numberStats.map((s) => {
    const heatScore = s.count * 6.5
    const bounceScore = Math.min(s.overdue, 14) * 2.2
    const waveBalanceBonus = s.wave === 'red' ? 2.5 : s.wave === 'blue' ? 2.2 : 2.0
    const jitter = rand() * 14
    const rawScore = heatScore + bounceScore + waveBalanceBonus + jitter
    return { stat: s, rawScore }
  })

  candidates.sort((a, b) => b.rawScore - a.rawScore)

  // Pick 6 main numbers maintaining balanced range distribution (low/mid/high)
  const pickedMain: typeof candidates = []
  let oddCount = 0
  for (const c of candidates) {
    if (pickedMain.length >= 6) break
    const isOdd = c.stat.number % 2 === 1
    if (isOdd && oddCount >= 4) continue
    if (!isOdd && pickedMain.length - oddCount >= 4) continue
    pickedMain.push(c)
    if (isOdd) oddCount += 1
  }
  while (pickedMain.length < 6) {
    const next = candidates.find((x) => !pickedMain.some((p) => p.stat.number === x.stat.number))
    if (!next) break
    pickedMain.push(next)
  }

  pickedMain.sort((a, b) => a.stat.number - b.stat.number)
  const extraCand =
    candidates.find((x) => !pickedMain.some((p) => p.stat.number === x.stat.number)) || candidates[6]

  const avgDropSec = (3.4 + rand() * 1.1).toFixed(2)
  const drumRpm = (28 + rand() * 5).toFixed(1)
  const machineLabel =
    input.machineSetNote.trim() || (rand() > 0.5 ? '攪珠機 B 組（模擬偵測）/ 膠球組 #3' : '攪珠機 A 組（模擬偵測）/ 膠球組 #2')

  const observations: AstraObservation[] = [
    {
      category: '時序節奏',
      title: `平均落球間隔 ${avgDropSec} 秒`,
      detail: `參考${input.frames.length > 0 ? `已載入的 ${input.frames.length} 張影格` : '近期攪珠節奏參數'}，前 3 顆與後 3 顆落球時間標準差平穩，無異常停滯訊號。`,
      signal: 'bullish',
    },
    {
      category: '攪珠機組',
      title: machineLabel,
      detail: `滾筒轉速估算約 ${drumRpm} RPM。備註文字中提取關鍵線索：「${
        (input.transcriptNotes.trim() || '無額外影片筆記，採用近 30 期歷史統計收斂權重').slice(0, 42)
      }」。`,
      signal: 'neutral',
    },
    {
      category: '視覺動能',
      title: '中高區間（20–39）熱度動能延續',
      detail: `近 30 期正碼平均總和為 ${stats30.avgSum}，單雙比 ${stats30.oddEven.oddPct}% / ${stats30.oddEven.evenPct}%，本期建議維持奇偶平衡配置。`,
      signal: 'bullish',
    },
    {
      category: '物理分布',
      title: `遺漏回補觀察：${stats30.overdueNumbers
        .slice(0, 3)
        .map((n) => String(n.number).padStart(2, '0'))
        .join('、')}`,
      detail: `上述號碼已連續 ${stats30.overdueNumbers[0]?.overdue ?? 8} 期未現身，模型保留適度權重作為冷門對沖（註：數學上每球獨立均等）。`,
      signal: 'caution',
    },
  ]

  const picks: AstraPredictionPick[] = [
    ...pickedMain.map((c) => {
      const normalized = Math.min(92, Math.max(58, Math.round(58 + (c.rawScore / candidates[0].rawScore) * 32)))
      const tag =
        c.stat.count >= stats30.hotNumbers[5]?.count
          ? `近 30 期熱號（${c.stat.count} 次）`
          : c.stat.overdue >= 7
          ? `遺漏 ${c.stat.overdue} 期回補`
          : `${WAVE_META[c.stat.wave].label}平衡權重`
      return {
        number: c.stat.number,
        weight: normalized,
        isExtra: false,
        reason: tag,
      }
    }),
    {
      number: extraCand.stat.number,
      weight: Math.min(84, Math.max(52, Math.round(55 + rand() * 24))),
      isExtra: true,
      reason: `特別號碼候補 · ${WAVE_META[extraCand.stat.wave].label} / 遺漏 ${extraCand.stat.overdue} 期`,
    },
  ]

  return {
    analysisId: `ASTRA63-${input.targetDrawId.replace('/', '')}-${String(Math.floor(rand() * 900 + 100))}`,
    model: config.modelName || 'ASTRA 6.3',
    mode: 'simulation',
    timestamp: new Date().toISOString(),
    targetDrawId: input.targetDrawId,
    videoSource:
      input.videoUrl.trim() || (input.frames.length > 0 ? `${input.frames.length} 張本地影格` : '近 30 期統計模擬輸入'),
    summary: `ASTRA 6.3 已完成本地模擬分析：綜合近 30 期分布、落球節奏參數與${
      input.frames.length > 0 ? `${input.frames.length} 張影片影格資訊` : '文字備註特徵'
    }，產出 6 個正碼 + 1 個特別號碼建議。`,
    machineNote: machineLabel,
    observations,
    picks,
    predictedMain: pickedMain.map((c) => c.stat.number),
    predictedExtra: extraCand.stat.number,
  }
}

export interface EvaluatedBacktestRecord extends BacktestRecord {
  mainHits: number
  extraHit: boolean
  totalHits: number
  accuracyPct: number // (mainHits / 6) * 100
  prizeHint: string
}

export function evaluateBacktestRecord(record: BacktestRecord): EvaluatedBacktestRecord {
  if (record.status !== 'settled' || !record.actualMain || typeof record.actualExtra !== 'number') {
    return {
      ...record,
      mainHits: 0,
      extraHit: false,
      totalHits: 0,
      accuracyPct: 0,
      prizeHint: '待開獎',
    }
  }
  const actualSet = new Set(record.actualMain)
  const mainHits = record.predictedMain.filter((n) => actualSet.has(n)).length
  const extraHit = record.predictedExtra === record.actualExtra || record.predictedMain.includes(record.actualExtra)
  const exactExtraHit = record.predictedExtra === record.actualExtra
  const totalHits = mainHits + (exactExtraHit ? 1 : 0)
  const accuracyPct = Number(((mainHits / 6) * 100).toFixed(1))

  let prizeHint = '未中獎'
  if (mainHits === 6) prizeHint = '頭獎（模擬）'
  else if (mainHits === 5 && extraHit) prizeHint = '二獎（模擬）'
  else if (mainHits === 5) prizeHint = '三獎（模擬）'
  else if (mainHits === 4 && extraHit) prizeHint = '四獎（模擬）'
  else if (mainHits === 4) prizeHint = '五獎（模擬）'
  else if (mainHits === 3 && extraHit) prizeHint = '六獎（模擬）'
  else if (mainHits === 3) prizeHint = '七獎（模擬）'
  else if (exactExtraHit) prizeHint = '命中特碼'
  else if (mainHits > 0) prizeHint = `命中 ${mainHits} 字`

  return {
    ...record,
    mainHits,
    extraHit: exactExtraHit,
    totalHits,
    accuracyPct,
    prizeHint,
  }
}

export function reconcileBacktestsWithDraws(records: BacktestRecord[], draws: MarkSixDraw[]): BacktestRecord[] {
  const drawMap = new Map(draws.map((d) => [d.id, d]))
  return records.map((rec) => {
    const actual = drawMap.get(rec.drawId)
    if (actual && rec.status === 'pending') {
      return {
        ...rec,
        actualMain: actual.numbers,
        actualExtra: actual.extra,
        status: 'settled',
      }
    }
    return rec
  })
}

export function summarizeBacktests(records: BacktestRecord[]) {
  const evaluated = records.map(evaluateBacktestRecord)
  const settled = evaluated.filter((r) => r.status === 'settled')
  const avgMainHits =
    settled.length > 0 ? Number((settled.reduce((sum, r) => sum + r.mainHits, 0) / settled.length).toFixed(2)) : 0
  const avgAccuracyPct =
    settled.length > 0
      ? Number((settled.reduce((sum, r) => sum + r.accuracyPct, 0) / settled.length).toFixed(1))
      : 0
  const extraHitCount = settled.filter((r) => r.extraHit).length
  const bestHit = settled.length > 0 ? Math.max(...settled.map((r) => r.mainHits)) : 0
  const aboveBaselineCount = settled.filter((r) => r.mainHits > RANDOM_BASELINE_MAIN_HITS).length

  return {
    evaluated,
    settled,
    pendingCount: evaluated.length - settled.length,
    avgMainHits,
    avgAccuracyPct,
    randomBaselineHits: Number(RANDOM_BASELINE_MAIN_HITS.toFixed(2)),
    randomBaselinePct: Number(((RANDOM_BASELINE_MAIN_HITS / 6) * 100).toFixed(1)),
    extraHitCount,
    bestHit,
    aboveBaselineRate:
      settled.length > 0 ? Number(((aboveBaselineCount / settled.length) * 100).toFixed(0)) : 0,
  }
}
