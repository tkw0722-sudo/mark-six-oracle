import type { FiveElement, WaveColor } from '../types/marksix'

// Official Hong Kong Mark Six Red / Blue / Green Wave mapping (紅波 / 藍波 / 綠波)
export const RED_WAVE = [1, 2, 7, 8, 12, 13, 18, 19, 23, 24, 29, 30, 34, 35, 40, 45, 46] as const
export const BLUE_WAVE = [3, 4, 9, 10, 14, 15, 20, 25, 26, 31, 36, 37, 41, 42, 47, 48] as const
export const GREEN_WAVE = [5, 6, 11, 16, 17, 21, 22, 27, 28, 32, 33, 38, 39, 43, 44, 49] as const

const RED_SET = new Set<number>(RED_WAVE)
const BLUE_SET = new Set<number>(BLUE_WAVE)

export function getWaveColor(num: number): WaveColor {
  if (RED_SET.has(num)) return 'red'
  if (BLUE_SET.has(num)) return 'blue'
  return 'green'
}

export const WAVE_META: Record<
  WaveColor,
  {
    label: string
    short: string
    hex: string
    badgeClass: string
    ballClass: string
    textClass: string
    borderClass: string
  }
> = {
  red: {
    label: '紅波',
    short: '紅',
    hex: '#E14D56',
    badgeClass: 'bg-red-500/15 text-red-300 border border-red-500/25',
    ballClass: 'ball-red',
    textClass: 'text-red-400',
    borderClass: 'border-red-500/30',
  },
  blue: {
    label: '藍波',
    short: '藍',
    hex: '#3B8EEA',
    badgeClass: 'bg-sky-500/15 text-sky-300 border border-sky-500/25',
    ballClass: 'ball-blue',
    textClass: 'text-sky-400',
    borderClass: 'border-sky-500/30',
  },
  green: {
    label: '綠波',
    short: '綠',
    hex: '#22B573',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25',
    ballClass: 'ball-green',
    textClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/30',
  },
}

// HeTu / Tail-Digit Five Elements (河圖尾數五行):
// 1/6 水 (Water), 2/7 火 (Fire), 3/8 木 (Wood), 4/9 金 (Metal), 5/0 土 (Earth)
export function getNumberElement(num: number): FiveElement {
  const tail = num % 10
  if (tail === 1 || tail === 6) return 'water'
  if (tail === 2 || tail === 7) return 'fire'
  if (tail === 3 || tail === 8) return 'wood'
  if (tail === 4 || tail === 9) return 'metal'
  return 'earth'
}

export const ELEMENT_META: Record<
  FiveElement,
  {
    label: string
    en: string
    tails: string
    color: string
    pillClass: string
    ringClass: string
    barColor: string
    direction: string
    generates: FiveElement
    controls: FiveElement
    generatedBy: FiveElement
  }
> = {
  metal: {
    label: '金',
    en: 'Metal',
    tails: '尾數 4、9',
    color: '#E7C86B',
    pillClass: 'bg-amber-400/15 text-amber-200 border border-amber-400/30',
    ringClass: 'ring-amber-400/50',
    barColor: '#E7C86B',
    direction: '西方',
    generates: 'water',
    controls: 'wood',
    generatedBy: 'earth',
  },
  wood: {
    label: '木',
    en: 'Wood',
    tails: '尾數 3、8',
    color: '#34D399',
    pillClass: 'bg-emerald-400/15 text-emerald-200 border border-emerald-400/30',
    ringClass: 'ring-emerald-400/50',
    barColor: '#34D399',
    direction: '東方',
    generates: 'fire',
    controls: 'earth',
    generatedBy: 'water',
  },
  water: {
    label: '水',
    en: 'Water',
    tails: '尾數 1、6',
    color: '#60A5FA',
    pillClass: 'bg-sky-400/15 text-sky-200 border border-sky-400/30',
    ringClass: 'ring-sky-400/50',
    barColor: '#60A5FA',
    direction: '北方',
    generates: 'wood',
    controls: 'fire',
    generatedBy: 'metal',
  },
  fire: {
    label: '火',
    en: 'Fire',
    tails: '尾數 2、7',
    color: '#F87171',
    pillClass: 'bg-rose-400/15 text-rose-200 border border-rose-400/30',
    ringClass: 'ring-rose-400/50',
    barColor: '#F87171',
    direction: '南方',
    generates: 'earth',
    controls: 'metal',
    generatedBy: 'wood',
  },
  earth: {
    label: '土',
    en: 'Earth',
    tails: '尾數 5、0',
    color: '#D6A46F',
    pillClass: 'bg-orange-300/15 text-orange-200 border border-orange-300/30',
    ringClass: 'ring-orange-300/50',
    barColor: '#D6A46F',
    direction: '中央',
    generates: 'metal',
    controls: 'water',
    generatedBy: 'fire',
  },
}

export const ZODIAC_LIST = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'] as const
export type Zodiac = (typeof ZODIAC_LIST)[number]

// Given a lunar year zodiac index (0=鼠 ... 11=豬), map Mark Six number (1-49) to zodiac
// Standard HK Mark Six convention: #1 is current year's zodiac, then counts backwards
export function getNumberZodiac(num: number, yearZodiacIndex: number): Zodiac {
  const idx = (yearZodiacIndex - ((num - 1) % 12) + 12) % 12
  return ZODIAC_LIST[idx]
}

export function padBall(num: number): string {
  return String(num).padStart(2, '0')
}

export function formatHKD(amount: number): string {
  return `HK$${Math.round(amount).toLocaleString('en-US')}`
}

export function formatHKDWan(amount: number): string {
  if (amount >= 100000000) {
    return `${(amount / 100000000).toFixed(2).replace(/\.00$/, '')} 億`
  }
  if (amount >= 10000) {
    return `${Math.round(amount / 10000).toLocaleString('en-US')} 萬`
  }
  return amount.toLocaleString('en-US')
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-')
  if (parts.length !== 3) return dateStr
  return `${parts[0]}/${parts[1]}/${parts[2]}`
}

export function getWeekdayZh(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '日期未定'
  const d = new Date(`${dateStr}T12:00:00+08:00`)
  const day = d.getDay()
  if (!Number.isInteger(day) || day < 0 || day > 6) return '日期未定'
  const days = ['日', '一', '二', '三', '四', '五', '六']
  return `星期${days[day]}`
}

export const DEFAULT_JACKPOT_THRESHOLD = 30_000_000
export const RANDOM_BASELINE_MAIN_HITS = (6 * 6) / 49 // ≈ 0.7347
export const RANDOM_BASELINE_TOTAL_HITS = (6 * 7) / 49 // ≈ 0.8571
