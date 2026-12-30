import { CalendarDays, Compass, RotateCcw, Sparkles, UserCheck } from 'lucide-react'
import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { FiveElement, UpcomingDrawInfo } from '../types/marksix'
import {
  ELEMENT_META,
  getNumberElement,
  getNumberZodiac,
  getWaveColor,
  getWeekdayZh,
  padBall,
  WAVE_META,
} from '../utils/marksixConstants'
import { calculateMetaphysics, getZodiacFromBirthYear } from '../utils/metaphysics'
import { MarkSixBall } from './MarkSixBall'

interface MetaphysicsTabProps {
  upcoming: UpcomingDrawInfo
  drawDate: string
  drawTime: string
  birthYear: string
  onChangeDrawDate: (val: string) => void
  onChangeDrawTime: (val: string) => void
  onChangeBirthYear: (val: string) => void
}

const ELEMENT_ORDER: FiveElement[] = ['metal', 'wood', 'water', 'fire', 'earth']

export function MetaphysicsTab({
  upcoming,
  drawDate,
  drawTime,
  birthYear,
  onChangeDrawDate,
  onChangeDrawTime,
  onChangeBirthYear,
}: MetaphysicsTabProps) {
  const parsedBirthYear = birthYear.trim() ? Number(birthYear) : null
  const reading = useMemo(
    () => calculateMetaphysics(drawDate, drawTime, parsedBirthYear),
    [drawDate, drawTime, parsedBirthYear]
  )

  const auspiciousSet = useMemo(() => new Set(reading.auspiciousNumbers), [reading.auspiciousNumbers])
  const pickedSet = useMemo(
    () => new Set([...reading.recommendedMain, reading.recommendedExtra]),
    [reading.recommendedMain, reading.recommendedExtra]
  )

  const elementChartData = ELEMENT_ORDER.map((key) => ({
    key,
    label: ELEMENT_META[key].label,
    score: reading.elementCounts[key],
    color: ELEMENT_META[key].barColor,
    tails: ELEMENT_META[key].tails,
  }))

  const birthZodiacInfo =
    parsedBirthYear && parsedBirthYear >= 1920 && parsedBirthYear <= 2026
      ? getZodiacFromBirthYear(parsedBirthYear)
      : null

  return (
    <div className="space-y-6 animate-tab-in">
      {/* Control Header */}
      <section className="surface-gold p-5 sm:p-6">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-gold-300">
              <Compass className="h-4 w-4" />
              <span>傳統玄學推演引擎 · 21:30 HKT 基準</span>
            </div>
            <h1 className="font-serif text-xl font-bold text-slate-50 sm:text-2xl">
              風水命理與五行干支推算
            </h1>
            <p className="text-xs leading-relaxed text-slate-400">
              依開獎日期換算四柱八字干支、河圖尾數五行（1/6 水、2/7 火、3/8 木、4/9 金、5/0 土）、梅花易數卦象與九宮飛星，協助整理文化寓意組合。
            </p>
          </div>

          <div className="lg:col-span-7 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                <CalendarDays className="h-3.5 w-3.5 text-gold-400" />
                推算攪珠日期
              </label>
              <input
                type="date"
                className="control-input font-mono text-xs"
                value={drawDate}
                onChange={(e) => onChangeDrawDate(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                攪珠時間 (HKT)
              </label>
              <input
                type="time"
                className="control-input font-mono text-xs"
                value={drawTime}
                onChange={(e) => onChangeDrawTime(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                <UserCheck className="h-3.5 w-3.5 text-gold-400" />
                出生年份（個人化生肖）
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1920}
                  max={2026}
                  placeholder="例如 1995"
                  className="control-input font-mono text-xs"
                  value={birthYear}
                  onChange={(e) => onChangeBirthYear(e.target.value)}
                />
                {(drawDate !== upcoming.date || drawTime !== upcoming.time) && (
                  <button
                    type="button"
                    title="重設為下期攪珠時間"
                    onClick={() => {
                      onChangeDrawDate(upcoming.date)
                      onChangeDrawTime(upcoming.time)
                    }}
                    className="btn-secondary px-2.5 shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        {birthZodiacInfo && reading.personalNote && (
          <div className="mt-4 rounded-xl border border-gold-400/20 bg-obsidian-950/65 px-4 py-2.5 text-xs text-gold-100/90">
            <span className="font-semibold text-gold-300">
              個人肖{birthZodiacInfo.zodiac}（{birthYear} 年）：
            </span>
            {reading.personalNote}
          </div>
        )}
      </section>

      {/* Four Pillars (四柱干支) + Five Elements Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Four Pillars */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-100">開獎日四柱干支（八字）</h2>
              <p className="text-xs text-slate-400">
                {drawDate}（{getWeekdayZh(drawDate)}）{drawTime} HKT · 對應「{reading.hourPillar.branch}時」
              </p>
            </div>
            <span className="rounded-lg border border-gold-500/25 bg-gold-500/10 px-2.5 py-1 text-[11px] font-semibold text-gold-200">
              {reading.yearPillar.ganZhi}年 · 肖{reading.yearPillar.zodiac}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
            {[reading.yearPillar, reading.monthPillar, reading.dayPillar, reading.hourPillar].map(
              (pillar) => (
                <div
                  key={pillar.label}
                  className={[
                    'rounded-xl border p-3 text-center space-y-1.5',
                    pillar.label === '日柱'
                      ? 'border-gold-400/40 bg-gold-500/[0.08]'
                      : 'border-white/[0.07] bg-obsidian-950/75',
                  ].join(' ')}
                >
                  <div className="text-[11px] font-medium text-slate-400">{pillar.label}</div>
                  <div className="font-serif text-2xl font-bold tracking-widest text-slate-50 sm:text-3xl">
                    {pillar.ganZhi}
                  </div>
                  <div className="flex items-center justify-center gap-1 pt-0.5">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${ELEMENT_META[pillar.stemElement].pillClass}`}>
                      {ELEMENT_META[pillar.stemElement].label}
                    </span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] ${ELEMENT_META[pillar.branchElement].pillClass}`}>
                      {ELEMENT_META[pillar.branchElement].label}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">肖{pillar.zodiac}</div>
                </div>
              )
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-obsidian-850 px-3.5 py-2.5">
              <span className="text-slate-400">日柱合肖（三合／六合）：</span>
              <span className="font-semibold text-emerald-300">
                {reading.dayHarmonyBranches.join('、')}
              </span>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-obsidian-850 px-3.5 py-2.5">
              <span className="text-slate-400">當日相沖生肖：</span>
              <span className="font-semibold text-rose-300">肖{reading.clashBranch}</span>
            </div>
          </div>
        </section>

        {/* Five Elements Strength & Favorable Elements */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-100">五行強弱與喜用神</h2>
              <p className="text-xs text-slate-400">綜合四柱天干地支與月令季節權重</p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">喜用：</span>
              {reading.favorableElements.map((el) => (
                <span key={el} className={`rounded-md px-2 py-0.5 text-xs font-bold ${ELEMENT_META[el].pillClass}`}>
                  {ELEMENT_META[el].label}（{ELEMENT_META[el].tails.replace('尾數 ', '')}尾）
                </span>
              ))}
            </div>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={elementChartData} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#CBD5E1', fontSize: 12 }} tickLine={false} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#0C1017',
                    borderColor: 'rgba(212,175,55,0.35)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                  formatter={(val: unknown, _name: unknown, props: { payload?: { tails?: string } }) => [
                    `權重 ${String(val)}（${props.payload?.tails ?? ''}）`,
                    '五行能量',
                  ]}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} maxBarSize={42}>
                  {elementChartData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} fillOpacity={0.9} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
            <span className="rounded-lg bg-obsidian-850 px-2.5 py-1 border border-white/[0.06]">
              當令最旺：<strong className="text-slate-100">{ELEMENT_META[reading.dominantElement].label}</strong>
            </span>
            <span className="rounded-lg bg-obsidian-850 px-2.5 py-1 border border-white/[0.06]">
              相對偏弱：<strong className="text-gold-300">{ELEMENT_META[reading.weakestElement].label}</strong>（優先取其尾數補平）
            </span>
          </div>
        </section>
      </div>

      {/* Curated Metaphysical Picks + Rationale */}
      <section className="surface-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold-400" />
              玄學推薦號碼組合
            </h2>
            <p className="text-xs text-slate-400">
              綜合喜用神尾數、日支合肖、卦象餘數與九宮落宮權重，並兼顧波色均衡配置
            </p>
          </div>
          <div className="flex items-center gap-2">
            {reading.recommendedMain.map((n) => (
              <MarkSixBall key={n} number={n} size="sm" />
            ))}
            <span className="text-slate-500 font-bold">+</span>
            <MarkSixBall number={reading.recommendedExtra} size="sm" isExtra />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {reading.recommendedPicks.map((pick) => {
            const wave = getWaveColor(pick.number)
            const elemMeta = ELEMENT_META[pick.element]
            return (
              <div
                key={`${pick.number}-${pick.isExtra}`}
                className={[
                  'rounded-xl border p-3.5 flex items-start gap-3',
                  pick.isExtra
                    ? 'border-gold-400/35 bg-gold-500/[0.06]'
                    : 'border-white/[0.06] bg-obsidian-850/90',
                ].join(' ')}
              >
                <MarkSixBall number={pick.number} isExtra={pick.isExtra} size="md" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${elemMeta.pillClass}`}>
                      {elemMeta.label}
                    </span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${WAVE_META[wave].badgeClass}`}>
                      {WAVE_META[wave].label}
                    </span>
                    <span className="text-[10px] text-slate-400">肖{pick.zodiac}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    {pick.reasons[0]}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* I Ching + Flying Star Reading Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="surface-panel p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-100">梅花易數 · 當日卦象</h2>
            <span className="rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 text-[11px] font-semibold text-gold-200">
              第 {reading.hexagram.movingLine} 爻動
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-center justify-center rounded-xl border border-gold-400/25 bg-obsidian-950 px-5 py-3 text-3xl leading-none text-gold-300 select-none">
              <span>{reading.hexagram.upper.symbol}</span>
              <span className="mt-1">{reading.hexagram.lower.symbol}</span>
            </div>
            <div className="space-y-1">
              <h3 className="font-serif text-xl font-bold text-slate-100">
                {reading.hexagram.name}
              </h3>
              <p className="text-xs text-slate-400">
                上{reading.hexagram.upper.name}（{reading.hexagram.upper.desc}）· 下
                {reading.hexagram.lower.name}（{reading.hexagram.lower.desc}）
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{reading.hexagram.interpretation}</p>
        </section>

        <section className="surface-panel p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-100">九宮飛星 · 當日主星</h2>
            <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${ELEMENT_META[reading.flyingStar.element].pillClass}`}>
              五行屬{ELEMENT_META[reading.flyingStar.element].label} · {reading.flyingStar.sector}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-obsidian-950 font-serif text-3xl font-bold text-gold-300">
              {reading.flyingStar.star}
            </div>
            <div className="space-y-1">
              <h3 className="font-serif text-xl font-bold text-slate-100">
                {reading.flyingStar.name}
              </h3>
              <p className="text-xs font-medium text-gold-300/90">{reading.flyingStar.auspice}</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{reading.flyingStar.note}</p>
        </section>
      </div>

      {/* 1-49 Five Elements & Wave Matrix */}
      <section className="surface-panel p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-100">1–49 五行與波色對照矩陣</h2>
            <p className="text-xs text-slate-400">
              金色外框為本日玄學推薦號碼；高亮度為當日吉數，其餘淡化顯示供對比。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {ELEMENT_ORDER.map((el) => (
              <span key={el} className={`rounded px-2 py-0.5 ${ELEMENT_META[el].pillClass}`}>
                {ELEMENT_META[el].label}：{ELEMENT_META[el].tails.replace('尾數 ', '')}尾
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-2.5">
          {Array.from({ length: 49 }, (_, i) => i + 1).map((num) => {
            const wave = getWaveColor(num)
            const elem = getNumberElement(num)
            const zodiac = getNumberZodiac(num, reading.yearZodiacIndex)
            const isPicked = pickedSet.has(num)
            const isAuspicious = auspiciousSet.has(num)
            return (
              <div
                key={num}
                title={`${padBall(num)} · ${WAVE_META[wave].label} · ${ELEMENT_META[elem].label} · 肖${zodiac}`}
                className={[
                  'flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-all',
                  isPicked
                    ? 'border-gold-400/80 bg-gold-500/15 shadow-sm'
                    : isAuspicious
                    ? 'border-white/20 bg-obsidian-800/90'
                    : 'border-white/[0.04] bg-obsidian-950/60 opacity-45',
                ].join(' ')}
              >
                <span
                  className={`font-mono text-xs font-bold sm:text-sm tabular-nums ${WAVE_META[wave].textClass}`}
                >
                  {padBall(num)}
                </span>
                <span className="mt-0.5 text-[10px] text-slate-300 leading-none">
                  {ELEMENT_META[elem].label} · {zodiac}
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
