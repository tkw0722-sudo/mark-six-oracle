export type WaveColor = 'red' | 'blue' | 'green'
export type FiveElement = 'metal' | 'wood' | 'water' | 'fire' | 'earth'
export type MainTab = 'jackpot' | 'history' | 'ai-forecast' | 'astra' | 'metaphysics'

export interface MarkSixDraw {
  id: string // e.g., "26/137"
  officialId?: string // e.g., "2026137N"
  date: string // ISO date "YYYY-MM-DD"
  drawTime?: string // "21:30 HKT"
  numbers: number[] // 6 sorted main numbers (1-49)
  extra: number // 1 extra number (特別號碼)
  firstPrizePool?: number // HKD (HKJC derivedFirstPrizeDiv)
  firstPrizeDividend?: number // HKD paid per winning unit (0 if rolled over)
  jackpot?: number // HKD rolled jackpot / snowball
  turnover?: number // HKD total investment
  snowballName?: string
  winnersCount?: number // HKD winning units (0.5 = half unit)
  source?: string
}

export interface UpcomingDrawInfo {
  id: string // e.g., "27/001 SBD"
  officialId?: string // e.g., "20271N"
  date: string // "YYYY-MM-DD"
  time: string // "21:30"
  stopSellingTime?: string // "21:15"
  estimatedFirstPrize: number // HKD
  jackpotAmount?: number // HKD snowball / rolled jackpot
  turnover?: number // HKD live sales turnover
  snowballName?: string
  note?: string
  lastUpdated: string
  dataSource: 'live-api' | 'fallback-mock' | 'manual'
}

export interface AstraObservation {
  category: '時序節奏' | '攪珠機組' | '視覺動能' | '物理分布'
  title: string
  detail: string
  signal: 'bullish' | 'neutral' | 'caution'
}

export interface AstraPredictionPick {
  number: number
  weight: number // 0-100 confidence weight
  isExtra: boolean
  reason: string
}

export interface AstraAnalysisResult {
  analysisId: string
  model: string
  mode: 'simulation' | 'live-api'
  timestamp: string
  targetDrawId: string
  videoSource: string
  summary: string
  machineNote: string
  observations: AstraObservation[]
  picks: AstraPredictionPick[]
  predictedMain: number[]
  predictedExtra: number
}

export interface BacktestRecord {
  id: string
  drawId: string // e.g., "26/137"
  drawDate: string
  model: string
  predictedMain: number[]
  predictedExtra: number
  actualMain?: number[]
  actualExtra?: number
  status: 'settled' | 'pending'
  note?: string
  createdAt: string
}

export interface MarkSixDataset {
  updatedAt: string
  sourceUrl?: string
  upcoming: UpcomingDrawInfo
  draws: MarkSixDraw[]
  backtestSeed: BacktestRecord[]
}

export interface AstraConfig {
  mode: 'simulation' | 'live-api'
  endpointUrl: string
  apiKey: string
  modelName: string
  timeoutMs: number
}

export interface TelegramConfig {
  threshold: number // default 30000000
  webhookUrl: string // optional proxy webhook
  localBotToken: string // optional local browser test only, never persisted unless user chooses
  localChatId: string
  includeAstraPicks: boolean
  includeMetaphysicsPicks: boolean
  messageStyle: 'detailed' | 'compact'
}

export interface VideoFrameMeta {
  name: string
  sizeKb: number
  width?: number
  height?: number
  lastModified: string
  previewUrl?: string
}
