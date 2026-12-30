import type { FiveElement } from '../types/marksix'
import { ELEMENT_META, getNumberElement, getNumberZodiac, getWaveColor, WAVE_META, ZODIAC_LIST, type Zodiac } from './marksixConstants'

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const

const STEM_ELEMENT: FiveElement[] = ['wood', 'wood', 'fire', 'fire', 'earth', 'earth', 'metal', 'metal', 'water', 'water']
const BRANCH_ELEMENT: FiveElement[] = ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water']

// Eight Trigrams (先天八卦數 1-8)
const TRIGRAMS = [
  { num: 1, name: '乾', symbol: '☰', nature: '天', element: 'metal' as FiveElement, desc: '剛健自強、中正高遠' },
  { num: 2, name: '兌', symbol: '☱', nature: '澤', element: 'metal' as FiveElement, desc: '喜悅和合、流通聚財' },
  { num: 3, name: '離', symbol: '☲', nature: '火', element: 'fire' as FiveElement, desc: '光明麗正、顯象先明' },
  { num: 4, name: '震', symbol: '☳', nature: '雷', element: 'wood' as FiveElement, desc: '動而生發、先機突發' },
  { num: 5, name: '巽', symbol: '☴', nature: '風', element: 'wood' as FiveElement, desc: '順勢而行、漸次開展' },
  { num: 6, name: '坎', symbol: '☵', nature: '水', element: 'water' as FiveElement, desc: '潛流蓄勢、以柔克剛' },
  { num: 7, name: '艮', symbol: '☶', nature: '山', element: 'earth' as FiveElement, desc: '厚重止靜、守成待時' },
  { num: 8, name: '坤', symbol: '☷', nature: '地', element: 'earth' as FiveElement, desc: '包容承載、穩健歸元' },
]

// Nine Palace Flying Stars (九宮飛星)
const FLYING_STARS = [
  { star: 1, name: '一白貪狼星', element: 'water' as FiveElement, sector: '正北', auspice: '吉星 · 人緣偏財', note: '利流動與水數，尾數 1、6 相呼應。' },
  { star: 2, name: '二黑巨門星', element: 'earth' as FiveElement, sector: '西南', auspice: '病符 · 宜守宜穩', note: '重穩定收斂，宜以金數洩耗平衡。' },
  { star: 3, name: '三碧祿存星', element: 'wood' as FiveElement, sector: '正東', auspice: '是非 · 宜化不宜激', note: '波動偏高，搭配火數通關較佳。' },
  { star: 4, name: '四綠文曲星', element: 'wood' as FiveElement, sector: '東南', auspice: '文昌 · 靈感思辨', note: '利文數與對稱組合，尾數 3、8 較活。' },
  { star: 5, name: '五黃廉貞星', element: 'earth' as FiveElement, sector: '中宮', auspice: '重星 · 忌偏激押注', note: '宜取金白平衡之象，注重奇偶調和。' },
  { star: 6, name: '六白武曲星', element: 'metal' as FiveElement, sector: '西北', auspice: '偏財 · 武曲當旺', note: '傳統偏財吉星，利金水相生之數。' },
  { star: 7, name: '七赤破軍星', element: 'metal' as FiveElement, sector: '正西', auspice: '退氣 · 反彈冷號', note: '偶有冷門爆冷之意象，可兼顧低頻號。' },
  { star: 8, name: '八白左輔星', element: 'earth' as FiveElement, sector: '東北', auspice: '財星 · 穩中求進', note: '土金相生主厚實，尾數 5、0 與 4、9 相輔。' },
  { star: 9, name: '九紫右弼星', element: 'fire' as FiveElement, sector: '正南', auspice: '喜慶 · 離火九運', note: '當運喜慶之星，火土相生旺紅波雙數。' },
]

// Approximate solar term day (in Gregorian month) for accurate Month & Year pillar transitions
const SOLAR_TERM_DAY: Record<number, number> = {
  1: 6, // 小寒 -> 丑月
  2: 4, // 立春 -> 寅月 (and new zodiac/year pillar)
  3: 6, // 驚蟄 -> 卯月
  4: 5, // 清明 -> 辰月
  5: 6, // 立夏 -> 巳月
  6: 6, // 芒種 -> 午月
  7: 7, // 小暑 -> 未月
  8: 8, // 立秋 -> 申月
  9: 8, // 白露 -> 酉月
  10: 8, // 寒露 -> 戌月
  11: 7, // 立冬 -> 亥月
  12: 7, // 大雪 -> 子月
}

export interface PillarInfo {
  label: string
  stem: string
  branch: string
  ganZhi: string
  stemElement: FiveElement
  branchElement: FiveElement
  zodiac: Zodiac
}

export interface MetaphysicalPick {
  number: number
  isExtra: boolean
  element: FiveElement
  zodiac: Zodiac
  reasons: string[]
  score: number
}

export interface MetaphysicsReading {
  dateStr: string
  timeStr: string
  yearPillar: PillarInfo
  monthPillar: PillarInfo
  dayPillar: PillarInfo
  hourPillar: PillarInfo
  yearZodiacIndex: number
  elementCounts: Record<FiveElement, number>
  dominantElement: FiveElement
  weakestElement: FiveElement
  favorableElements: FiveElement[] // 喜用神 (primary + secondary)
  dayHarmonyBranches: Zodiac[] // 日支三合/六合
  clashBranch: Zodiac // 日支相沖
  personalZodiac?: Zodiac
  personalNote?: string
  hexagram: {
    name: string
    upper: (typeof TRIGRAMS)[number]
    lower: (typeof TRIGRAMS)[number]
    movingLine: number
    element: FiveElement
    interpretation: string
  }
  flyingStar: (typeof FLYING_STARS)[number]
  auspiciousNumbers: number[]
  recommendedPicks: MetaphysicalPick[]
  recommendedMain: number[]
  recommendedExtra: number
}

// Convert Gregorian calendar date to Julian Day Number (at noon UT)
function toJulianDay(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12)
  const y = year + 4800 - a
  const m = month + 12 * a - 3
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045
}

// Determine 2-hour Chinese branch index from hour (0..23): 23:00-00:59 = 子(0), 21:00-22:59 = 亥(11)
function getHourBranchIndex(hour: number): number {
  if (hour === 23 || hour === 0) return 0
  return Math.floor((hour + 1) / 2)
}

function buildPillar(label: string, stemIdx: number, branchIdx: number): PillarInfo {
  const s = ((stemIdx % 10) + 10) % 10
  const b = ((branchIdx % 12) + 12) % 12
  return {
    label,
    stem: STEMS[s],
    branch: BRANCHES[b],
    ganZhi: `${STEMS[s]}${BRANCHES[b]}`,
    stemElement: STEM_ELEMENT[s],
    branchElement: BRANCH_ELEMENT[b],
    zodiac: ZODIAC_LIST[b],
  }
}

// Classic Six Harmony (六合) & Three Harmony (三合) maps by branch index (0=子..11=亥)
const SIX_HARMONY: Record<number, number> = {
  0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6,
}

const THREE_HARMONY_GROUPS = [
  [8, 0, 4], // 申子辰
  [11, 3, 7], // 亥卯未
  [2, 6, 10], // 寅午戌
  [5, 9, 1], // 巳酉丑
]

function getHarmonyBranches(branchIdx: number): number[] {
  const res = new Set<number>([SIX_HARMONY[branchIdx]])
  for (const grp of THREE_HARMONY_GROUPS) {
    if (grp.includes(branchIdx)) {
      grp.forEach((b) => {
        if (b !== branchIdx) res.add(b)
      })
    }
  }
  return Array.from(res)
}

function getIchingName(upperNum: number, lowerNum: number): string {
  const pairNames: Record<string, string> = {
    '1-1': '乾為天', '1-2': '天澤履', '1-3': '天火同人', '1-4': '天雷無妄',
    '1-5': '天風姤', '1-6': '天水訟', '1-7': '天山遁', '1-8': '天地否',
    '2-1': '澤天夬', '2-2': '兌為澤', '2-3': '澤火革', '2-4': '澤雷隨',
    '2-5': '澤風大過', '2-6': '澤水困', '2-7': '澤山咸', '2-8': '澤地萃',
    '3-1': '火天大有', '3-2': '火澤睽', '3-3': '離為火', '3-4': '火雷噬嗑',
    '3-5': '火風鼎', '3-6': '火水未濟', '3-7': '火山旅', '3-8': '火地晉',
    '4-1': '雷天大壯', '4-2': '雷澤歸妹', '4-3': '雷火豐', '4-4': '震為雷',
    '4-5': '雷風恆', '4-6': '雷水解', '4-7': '雷山小過', '4-8': '雷地豫',
    '5-1': '風天小畜', '5-2': '風澤中孚', '5-3': '風火家人', '5-4': '風雷益',
    '5-5': '巽為風', '5-6': '風水渙', '5-7': '風山漸', '5-8': '風地觀',
    '6-1': '水天需', '6-2': '水澤節', '6-3': '水火既濟', '6-4': '水雷屯',
    '6-5': '水風井', '6-6': '坎為水', '6-7': '水山蹇', '6-8': '水地比',
    '7-1': '山天大畜', '7-2': '山澤損', '7-3': '山火賁', '7-4': '山雷頤',
    '7-5': '山風蠱', '7-6': '山水蒙', '7-7': '艮為山', '7-8': '山地剝',
    '8-1': '地天泰', '8-2': '地澤臨', '8-3': '地火明夷', '8-4': '地雷復',
    '8-5': '地風升', '8-6': '地水師', '8-7': '地山謙', '8-8': '坤為地',
  }
  return pairNames[`${upperNum}-${lowerNum}`] || '天地泰'
}

export function getZodiacFromBirthYear(birthYear: number): { zodiac: Zodiac; index: number } {
  const index = (((birthYear - 4) % 12) + 12) % 12
  return { zodiac: ZODIAC_LIST[index], index }
}

export function calculateMetaphysics(dateStr: string, timeStr = '21:30', birthYear?: number | null): MetaphysicsReading {
  const [yRaw, mRaw, dRaw] = dateStr.split('-').map(Number)
  const [hhRaw, mmRaw] = timeStr.split(':').map(Number)
  const year = Number.isFinite(yRaw) ? yRaw : 2026
  const month = Number.isFinite(mRaw) ? mRaw : 12
  const day = Number.isFinite(dRaw) ? dRaw : 31
  const hour = Number.isFinite(hhRaw) ? hhRaw : 21
  const minute = Number.isFinite(mmRaw) ? mmRaw : 30

  // Year pillar switches around LiChun (Feb 4)
  const solarYear = month < 2 || (month === 2 && day < SOLAR_TERM_DAY[2]) ? year - 1 : year
  const yearStemIdx = (((solarYear - 4) % 10) + 10) % 10
  const yearBranchIdx = (((solarYear - 4) % 12) + 12) % 12

  // Month pillar switches on solar term "Jie" day
  const termDay = SOLAR_TERM_DAY[month] || 6
  const adjustedMonth = day >= termDay ? month : month === 1 ? 12 : month - 1
  // 寅月 (branch 2) corresponds to adjustedMonth 2 (Feb); 子月(0)=12, 丑月(1)=1
  const monthBranchIdx = (adjustedMonth + 0) % 12
  // Five Tigers rule (五虎遁) for month stem starting at 寅月 (branch 2)
  const tigerStartStem = [2, 4, 6, 8, 0][yearStemIdx % 5]
  const offsetFromYin = (monthBranchIdx - 2 + 12) % 12
  const monthStemIdx = (tigerStartStem + offsetFromYin) % 10

  // Exact Julian Day Number formula for Day Pillar:
  // Known reference: 2026-12-30 (JDN 2461405) -> verify offset using 2000-01-01 = 戊午 (stem 4, branch 6), JDN 2451545
  const jdn = toJulianDay(year, month, day)
  const diffFrom2000 = jdn - 2451545
  // 晚子時 (23:00-23:59) advances day pillar by 1 in traditional Zi-hour convention
  const dayOffset = hour >= 23 ? diffFrom2000 + 1 : diffFrom2000
  const dayStemIdx = (((4 + dayOffset) % 10) + 10) % 10
  const dayBranchIdx = (((6 + dayOffset) % 12) + 12) % 12

  // Hour pillar (五鼠遁)
  const hourBranchIdx = getHourBranchIndex(hour)
  const ratStartStem = [0, 2, 4, 6, 8][dayStemIdx % 5]
  const hourStemIdx = (ratStartStem + hourBranchIdx) % 10

  const yearPillar = buildPillar('年柱', yearStemIdx, yearBranchIdx)
  const monthPillar = buildPillar('月柱', monthStemIdx, monthBranchIdx)
  const dayPillar = buildPillar('日柱', dayStemIdx, dayBranchIdx)
  const hourPillar = buildPillar('時柱', hourStemIdx, hourBranchIdx)

  // Weighted Five Elements balance across the 4 pillars (month branch gets higher seasonal weight)
  const elementCounts: Record<FiveElement, number> = { metal: 0, wood: 0, water: 0, fire: 0, earth: 0 }
  elementCounts[yearPillar.stemElement] += 1
  elementCounts[yearPillar.branchElement] += 1.2
  elementCounts[monthPillar.stemElement] += 1
  elementCounts[monthPillar.branchElement] += 2.2
  elementCounts[dayPillar.stemElement] += 1.5
  elementCounts[dayPillar.branchElement] += 1.4
  elementCounts[hourPillar.stemElement] += 0.9
  elementCounts[hourPillar.branchElement] += 1.0

  // Round nicely
  ;(Object.keys(elementCounts) as FiveElement[]).forEach((k) => {
    elementCounts[k] = Number(elementCounts[k].toFixed(1))
  })

  const sortedElems = (Object.entries(elementCounts) as Array<[FiveElement, number]>).sort((a, b) => b[1] - a[1])
  const dominantElement = sortedElems[0][0]
  const weakestElement = sortedElems[sortedElems.length - 1][0]

  // Favorable elements (喜用神): harmonize weakest element + element generating day master if weakened, or draining dominant
  const secondaryCandidate =
    ELEMENT_META[weakestElement].generatedBy !== dominantElement
      ? ELEMENT_META[weakestElement].generatedBy
      : ELEMENT_META[dominantElement].generates
  const favorableElements: FiveElement[] =
    secondaryCandidate === weakestElement ? [weakestElement, ELEMENT_META[dominantElement].generates] : [weakestElement, secondaryCandidate]

  const dayHarmonyIndices = getHarmonyBranches(dayBranchIdx)
  const dayHarmonyBranches = dayHarmonyIndices.map((idx) => ZODIAC_LIST[idx])
  const clashBranchIdx = (dayBranchIdx + 6) % 12
  const clashBranch = ZODIAC_LIST[clashBranchIdx]

  // Personal zodiac compatibility
  let personalZodiac: Zodiac | undefined
  let personalBranchIdx: number | null = null
  let personalNote: string | undefined
  if (birthYear && birthYear >= 1920 && birthYear <= 2026) {
    const pz = getZodiacFromBirthYear(birthYear)
    personalZodiac = pz.zodiac
    personalBranchIdx = pz.index
    if (pz.index === clashBranchIdx) {
      personalNote = `生肖屬${pz.zodiac}與今日日支「${dayPillar.branch}」相沖，選號宜避過燥組合，取喜用神「${ELEMENT_META[favorableElements[0]].label}」調和。`
    } else if (dayHarmonyIndices.includes(pz.index)) {
      personalNote = `生肖屬${pz.zodiac}與今日日支「${dayPillar.branch}」呈三合／六合吉象，個人幸運氣場相旺！`
    } else if (pz.index === yearBranchIdx) {
      personalNote = `生肖屬${pz.zodiac}逢值年太歲氣場，宜取穩健平衡波色與喜用尾數。`
    } else {
      personalNote = `生肖屬${pz.zodiac}與今日「${dayPillar.ganZhi}」氣場平穩，建議優先關注本命合肖與喜用五行尾數。`
    }
  }

  // Plum Blossom I Ching (梅花易數起卦)
  const upperIdx = ((solarYear + month + day) % 8) || 8
  const lowerIdx = ((solarYear + month + day + hourBranchIdx + 1) % 8) || 8
  const movingLine = ((solarYear + month + day + hourBranchIdx + 1 + minute) % 6) || 6
  const upper = TRIGRAMS[upperIdx - 1]
  const lower = TRIGRAMS[lowerIdx - 1]
  const hexName = getIchingName(upper.num, lower.num)

  // Daily Flying Star (九宮飛星日飛星)
  const starIdx = Math.abs(jdn + 4) % 9
  const flyingStar = FLYING_STARS[starIdx]

  // Score all 49 Mark Six numbers against today's metaphysics reading
  const scored: MetaphysicalPick[] = []
  for (let num = 1; num <= 49; num++) {
    const elem = getNumberElement(num)
    const zodiac = getNumberZodiac(num, yearBranchIdx)
    const zIdx = ZODIAC_LIST.indexOf(zodiac)
    const wave = getWaveColor(num)
    const reasons: string[] = []
    let score = 20

    if (elem === favorableElements[0]) {
      score += 30
      reasons.push(`尾數屬${ELEMENT_META[elem].label}（首選喜用神）`)
    } else if (elem === favorableElements[1]) {
      score += 21
      reasons.push(`尾數屬${ELEMENT_META[elem].label}（次選用神）`)
    } else if (elem === flyingStar.element) {
      score += 12
      reasons.push(`契合當日飛星「${flyingStar.name.slice(0, 2)}」五行`)
    }

    if (dayHarmonyIndices.includes(zIdx)) {
      score += 18
      reasons.push(`肖${zodiac}與日柱「${dayPillar.branch}」相合`)
    }

    if (personalBranchIdx !== null) {
      const pHarmony = getHarmonyBranches(personalBranchIdx)
      if (zIdx === personalBranchIdx) {
        score += 16
        reasons.push(`個人本命生肖（${personalZodiac}）`)
      } else if (pHarmony.includes(zIdx)) {
        score += 12
        reasons.push(`與個人生肖${personalZodiac}三合／六合`)
      }
    }

    if (zIdx === clashBranchIdx) {
      score -= 10
    }

    // Subtle hexagram upper/lower resonance
    const mod8 = num % 8 || 8
    if (mod8 === upper.num || mod8 === lower.num) {
      score += 9
      reasons.push(`應「${hexName}」卦象數（除八餘${mod8}）`)
    }

    // Ensure every wave color has readable note if shortlisted
    if (num % 9 === flyingStar.star % 9) {
      score += 6
      reasons.push(`九宮落宮數呼應「${flyingStar.sector}」`)
    }

    // Small deterministic tie-breaker based on draw date so different dates yield varied curated combos
    const hash = Math.abs(Math.sin(num * 12.9898 + jdn * 78.233) * 43758.5453) % 1
    score += Number((hash * 7.5).toFixed(2))

    if (reasons.length === 0) {
      reasons.push(`${WAVE_META[wave].label}、${ELEMENT_META[elem].label}行平穩搭配`)
    }

    scored.push({
      number: num,
      isExtra: false,
      element: elem,
      zodiac,
      reasons,
      score: Math.round(score),
    })
  }

  const ranked = [...scored].sort((a, b) => b.score - a.score || a.number - b.number)
  const auspiciousNumbers = ranked.slice(0, 14).map((x) => x.number).sort((a, b) => a - b)

  // Curate balanced 6 main + 1 extra (preferring wave & range diversity among top-scored candidates)
  const topPool = ranked.slice(0, 18)
  const selectedMain: MetaphysicalPick[] = []
  const waveCounts: Record<string, number> = { red: 0, blue: 0, green: 0 }
  const tailCounts = new Map<number, number>()

  for (const cand of topPool) {
    if (selectedMain.length >= 6) break
    const w = getWaveColor(cand.number)
    const t = cand.number % 10
    if (waveCounts[w] >= 3) continue
    if ((tailCounts.get(t) || 0) >= 2) continue
    selectedMain.push(cand)
    waveCounts[w] += 1
    tailCounts.set(t, (tailCounts.get(t) || 0) + 1)
  }

  while (selectedMain.length < 6) {
    const next = ranked.find((x) => !selectedMain.some((s) => s.number === x.number))
    if (!next) break
    selectedMain.push(next)
  }

  selectedMain.sort((a, b) => a.number - b.number)
  const extraCandidate = ranked.find((x) => !selectedMain.some((s) => s.number === x.number)) || ranked[6]
  const extraPick: MetaphysicalPick = {
    ...extraCandidate,
    isExtra: true,
    reasons: [`特別號首選：${extraCandidate.reasons[0]}`],
  }

  const interpretation = `上${upper.name}（${upper.nature}）下${lower.name}（${lower.nature}），第 ${movingLine} 爻動。卦氣偏重「${ELEMENT_META[upper.element].label}」，與日柱喜用「${ELEMENT_META[favorableElements[0]].label}」互參，宜取${ELEMENT_META[favorableElements[0]].tails}之數為主軸，兼顧單雙均衡。`

  return {
    dateStr,
    timeStr,
    yearPillar,
    monthPillar,
    dayPillar,
    hourPillar,
    yearZodiacIndex: yearBranchIdx,
    elementCounts,
    dominantElement,
    weakestElement,
    favorableElements,
    dayHarmonyBranches,
    clashBranch,
    personalZodiac,
    personalNote,
    hexagram: {
      name: hexName,
      upper,
      lower,
      movingLine,
      element: upper.element,
      interpretation,
    },
    flyingStar,
    auspiciousNumbers,
    recommendedPicks: [...selectedMain, extraPick],
    recommendedMain: selectedMain.map((x) => x.number),
    recommendedExtra: extraPick.number,
  }
}
