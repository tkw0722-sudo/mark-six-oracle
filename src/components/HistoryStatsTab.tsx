import {
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Plus,
  Search,
  Snowflake,
  Upload,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { MarkSixDraw, UpcomingDrawInfo } from '../types/marksix'
import { formatHKDWan, formatShortDate, padBall, WAVE_META } from '../utils/marksixConstants'
import {
  computeDrawStats,
  parseImportedJson,
  sliceByTimeframe,
  type TimeframeOption,
} from '../utils/stats'
import { MarkSixBall } from './MarkSixBall'

interface HistoryStatsTabProps {
  draws: MarkSixDraw[]
  upcoming: UpcomingDrawInfo
  onAddDraw: (draw: MarkSixDraw) => void
  onImportDraws: (draws: MarkSixDraw[], upcoming?: UpcomingDrawInfo) => void
}

const PAGE_SIZE = 10

export function HistoryStatsTab({ draws, upcoming, onAddDraw, onImportDraws }: HistoryStatsTabProps) {
  const [timeframe, setTimeframe] = useState<TimeframeOption>('30')
  const [includeExtra, setIncludeExtra] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [showAddModal, setShowAddModal] = useState(false)
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Modal form state
  const [newId, setNewId] = useState(upcoming.id)
  const [newDate, setNewDate] = useState(upcoming.date)
  const [newNums, setNewNums] = useState('')
  const [newExtra, setNewExtra] = useState('')
  const [newPool, setNewPool] = useState(String(upcoming.estimatedFirstPrize))
  const [modalError, setModalError] = useState('')

  const slicedDraws = useMemo(() => sliceByTimeframe(draws, timeframe), [draws, timeframe])
  const stats = useMemo(
    () => computeDrawStats(slicedDraws, includeExtra),
    [slicedDraws, includeExtra]
  )

  const filteredDraws = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const sorted = [...draws].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    if (!q) return sorted
    return sorted.filter((d) => {
      const numsText = d.numbers.map(padBall).join(' ')
      return (
        d.id.toLowerCase().includes(q) ||
        d.date.includes(q) ||
        (d.snowballName || '').toLowerCase().includes(q) ||
        numsText.includes(q) ||
        padBall(d.extra).includes(q)
      )
    })
  }, [draws, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredDraws.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedDraws = filteredDraws.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const handleExportJson = () => {
    const payload = {
      updatedAt: new Date().toISOString(),
      upcoming,
      draws,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `marksix_history_${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleFileImport = async (file: File) => {
    try {
      const text = await file.text()
      const res = parseImportedJson(text)
      onImportDraws(res.draws, res.upcoming)
      setImportFeedback({ ok: true, msg: `成功匯入 ${res.draws.length} 期攪珠紀錄！` })
    } catch (err) {
      setImportFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : '匯入失敗，請確認 JSON 格式。',
      })
    }
    window.setTimeout(() => setImportFeedback(null), 4000)
  }

  const handleSubmitNewDraw = (e: React.FormEvent) => {
    e.preventDefault()
    setModalError('')
    const parsedNums = newNums
      .split(/[\s,，、]+/)
      .filter(Boolean)
      .map(Number)
    const parsedExtra = Number(newExtra.trim())

    if (!newId.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      setModalError('請填寫有效的期數（例如 26/141）與日期（YYYY-MM-DD）。')
      return
    }
    if (
      parsedNums.length !== 6 ||
      parsedNums.some((n) => !Number.isInteger(n) || n < 1 || n > 49) ||
      new Set(parsedNums).size !== 6
    ) {
      setModalError('請輸入 6 個 1–49 之間不重複的正碼，以空白或逗號分隔。')
      return
    }
    if (
      !Number.isInteger(parsedExtra) ||
      parsedExtra < 1 ||
      parsedExtra > 49 ||
      parsedNums.includes(parsedExtra)
    ) {
      setModalError('特別號碼必須為 1–49 且不可與 6 個正碼重複。')
      return
    }

    onAddDraw({
      id: newId.trim(),
      date: newDate,
      drawTime: '21:30 HKT',
      numbers: [...parsedNums].sort((a, b) => a - b),
      extra: parsedExtra,
      firstPrizePool: Number(newPool) || undefined,
      source: 'manual',
    })
    setShowAddModal(false)
    setNewNums('')
    setNewExtra('')
    setPage(1)
  }

  const oddEvenChartData = [
    { name: '單數', count: stats.oddEven.odd, pct: stats.oddEven.oddPct, fill: '#D4AF37' },
    { name: '雙數', count: stats.oddEven.even, pct: stats.oddEven.evenPct, fill: '#64748B' },
  ]

  const bigSmallChartData = [
    { name: '大號 (25–49)', count: stats.bigSmall.big, pct: stats.bigSmall.bigPct, fill: '#3B8EEA' },
    { name: '小號 (1–24)', count: stats.bigSmall.small, pct: stats.bigSmall.smallPct, fill: '#22B573' },
  ]

  return (
    <div className="space-y-6 animate-tab-in">
      {/* Toolbar */}
      <div className="surface-panel p-4 sm:p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-white/[0.08] bg-obsidian-950 p-1">
            {(
              [
                { id: '30', label: '近 30 期' },
                { id: '100', label: '近 100 期' },
                { id: 'all', label: `全部（${draws.length}）` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTimeframe(opt.id)}
                className={[
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                  timeframe === opt.id
                    ? 'bg-obsidian-800 text-gold-200 border border-gold-500/30'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 rounded-xl border border-white/[0.07] bg-obsidian-850 px-3 py-1.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeExtra}
              onChange={(e) => setIncludeExtra(e.target.checked)}
              className="accent-[#D4AF37]"
            />
            計入特別號碼
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleFileImport(file)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary py-2 text-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            匯入 JSON
          </button>
          <button type="button" onClick={handleExportJson} className="btn-secondary py-2 text-xs">
            <Download className="h-3.5 w-3.5" />
            匯出 JSON
          </button>
          <button
            id="open-add-draw-modal-btn"
            type="button"
            onClick={() => {
              setNewId(upcoming.id)
              setNewDate(upcoming.date)
              setNewPool(String(upcoming.estimatedFirstPrize))
              setModalError('')
              setShowAddModal(true)
            }}
            className="btn-primary py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            新增最新攪珠
          </button>
        </div>
      </div>

      {importFeedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            importFeedback.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-red-500/30 bg-red-500/10 text-red-200'
          }`}
        >
          {importFeedback.msg}
        </div>
      )}

      {/* Hot & Cold Numbers Strips */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-panel p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-red-400" />
              <h2 className="text-sm font-bold text-slate-100">
                最熱門號碼 Top 8（近 {stats.totalDraws} 期）
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">下方為開出次數</span>
          </div>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
            {stats.hotNumbers.slice(0, 8).map((item) => (
              <div key={item.number} className="flex flex-col items-center gap-1">
                <MarkSixBall number={item.number} size="sm" />
                <span className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                  {item.count} 次
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="surface-panel p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Snowflake className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-bold text-slate-100">
                最冷門 / 遺漏號碼（近 {stats.totalDraws} 期）
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">下方為次數（遺漏）</span>
          </div>
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
            {stats.coldNumbers.slice(0, 8).map((item) => (
              <div key={item.number} className="flex flex-col items-center gap-1">
                <MarkSixBall number={item.number} size="sm" />
                <span className="font-mono text-[11px] text-sky-300 tabular-nums">
                  {item.count}（{item.overdue}）
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Main Frequency Bar Chart (1-49 colored by Red/Blue/Green Wave) */}
      <section className="surface-panel p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">1–49 號碼開出頻率分布</h2>
            <p className="text-xs text-slate-400">
              依真實波色著色（紅波 / 藍波 / 綠波） · 統計範圍：最近 {stats.totalDraws} 期
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {(['red', 'blue', 'green'] as const).map((w) => (
              <span key={w} className="inline-flex items-center gap-1.5 text-slate-300">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: WAVE_META[w].hex }}
                />
                {WAVE_META[w].label}
              </span>
            ))}
          </div>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.numberStats} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis
                dataKey="number"
                tick={{ fill: '#94A3B8', fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                interval={1}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  backgroundColor: '#0C1017',
                  borderColor: 'rgba(212,175,55,0.35)',
                  borderRadius: 12,
                  fontSize: 12,
                  color: '#E8ECF2',
                }}
                formatter={(value: unknown, _name: unknown, props: { payload?: { wave?: 'red' | 'blue' | 'green'; overdue?: number } }) => [
                  `${String(value)} 次（遺漏 ${props.payload?.overdue ?? 0} 期）`,
                  `${props.payload?.wave ? WAVE_META[props.payload.wave].label : ''}開出`,
                ]}
                labelFormatter={(label) => `號碼 ${padBall(Number(label))}`}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={20}>
                {stats.numberStats.map((entry) => (
                  <Cell key={entry.number} fill={WAVE_META[entry.wave].hex} fillOpacity={0.9} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Secondary Charts Grid: Sum Trend + Wave Donut + Odd/Even & Big/Small */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sum Trend */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-6 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-100">正碼總和走勢</h2>
              <p className="text-xs text-slate-400">
                平均 {stats.avgSum} · 區間 {stats.minSum}–{stats.maxSum}
              </p>
            </div>
            <span className="rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-mono text-[11px] text-gold-300">
              理論均值 150
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.sumTrend} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis
                  dataKey="shortId"
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={['dataMin - 15', 'dataMax + 15']}
                  tick={{ fill: '#94A3B8', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine y={stats.avgSum} stroke="#D4AF37" strokeDasharray="4 4" strokeOpacity={0.65} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0C1017',
                    borderColor: 'rgba(212,175,55,0.35)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(v: unknown) => [`${String(v)}`, '6 個正碼總和']}
                  labelFormatter={(l) => `第 ${String(l)} 期`}
                />
                <Line
                  type="monotone"
                  dataKey="sum"
                  stroke="#E7C86B"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: '#E7C86B', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#F5E3A8' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Wave Distribution Pie */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-3 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-100">紅 / 藍 / 綠波分布</h2>
            <p className="text-xs text-slate-400">波色出現比例統計</p>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.waveDist}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={44}
                  outerRadius={68}
                  paddingAngle={3}
                  stroke="none"
                >
                  {stats.waveDist.map((entry) => (
                    <Cell key={entry.wave} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0C1017',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                  formatter={(val: unknown, name: unknown, props: { payload?: { pct?: number } }) => [
                    `${String(val)} 球 (${props.payload?.pct ?? 0}%)`,
                    String(name),
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
            {stats.waveDist.map((w) => (
              <div key={w.wave} className="rounded-lg bg-obsidian-850 py-1.5 border border-white/[0.05]">
                <div className="font-semibold" style={{ color: w.fill }}>
                  {w.label}
                </div>
                <div className="font-mono text-slate-300 tabular-nums">{w.pct}%</div>
              </div>
            ))}
          </div>
        </section>

        {/* Odd/Even & Big/Small Ratios */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-3 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <h2 className="font-bold text-slate-100">單雙比</h2>
              <span className="font-mono text-slate-400">
                {stats.oddEven.oddPct}% / {stats.oddEven.evenPct}%
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-obsidian-950">
              {oddEvenChartData.map((item) => (
                <div
                  key={item.name}
                  style={{ width: `${item.pct}%`, backgroundColor: item.fill }}
                  title={`${item.name}: ${item.count} 球 (${item.pct}%)`}
                />
              ))}
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
              <span>單數 {stats.oddEven.odd} 球</span>
              <span>雙數 {stats.oddEven.even} 球</span>
            </div>
          </div>

          <hr className="border-white/[0.06]" />

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <h2 className="font-bold text-slate-100">大小比（1–24 / 25–49）</h2>
              <span className="font-mono text-slate-400">
                {stats.bigSmall.bigPct}% / {stats.bigSmall.smallPct}%
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-obsidian-950">
              {bigSmallChartData.map((item) => (
                <div
                  key={item.name}
                  style={{ width: `${item.pct}%`, backgroundColor: item.fill }}
                  title={`${item.name}: ${item.count} 球 (${item.pct}%)`}
                />
              ))}
            </div>
            <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
              <span className="text-sky-300">大號 {stats.bigSmall.big} 球</span>
              <span className="text-emerald-300">小號 {stats.bigSmall.small} 球</span>
            </div>
          </div>

          <p className="rounded-lg bg-obsidian-850 p-2.5 text-[11px] leading-relaxed text-slate-400 border border-white/[0.05]">
            平均每期開出 <strong className="text-gold-300">{stats.oddEven.avgOddPerDraw}</strong> 個單數與{' '}
            <strong className="text-sky-300">{stats.bigSmall.avgBigPerDraw}</strong> 個大號。
          </p>
        </section>
      </div>

      {/* Searchable Paginated Draws Table */}
      <section className="surface-panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-100">歷史攪珠紀錄</h2>
            <p className="text-xs text-slate-400">共 {filteredDraws.length} 期符合條件</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              placeholder="搜尋期數、日期、金多寶或號碼..."
              className="control-input pl-9 py-2 text-xs"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setPage(1)
              }}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="bg-obsidian-950/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-white/[0.06]">
              <tr>
                <th className="px-5 py-3">期數 / 日期</th>
                <th className="px-5 py-3">攪珠號碼（6 個正碼 + 特別號碼）</th>
                <th className="px-4 py-3 text-right">總和</th>
                <th className="px-4 py-3 text-center">單:雙</th>
                <th className="px-5 py-3 text-right">頭獎基金</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.045]">
              {pagedDraws.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    找不到符合條件的攪珠紀錄。
                  </td>
                </tr>
              ) : (
                pagedDraws.map((draw) => {
                  const sum = draw.numbers.reduce((a, b) => a + b, 0)
                  const oddCnt = draw.numbers.filter((n) => n % 2 === 1).length
                  return (
                    <tr
                      key={draw.id}
                      className="transition-colors hover:bg-white/[0.025]"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-slate-100">{draw.id}</span>
                          {draw.snowballName && (
                            <span className="rounded bg-gold-500/15 px-1.5 py-0.5 text-[10px] font-medium text-gold-300 border border-gold-500/20">
                              {draw.snowballName}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {formatShortDate(draw.date)}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {draw.numbers.map((n) => (
                            <MarkSixBall key={n} number={n} size="sm" />
                          ))}
                          <span className="px-0.5 text-slate-500 font-bold">+</span>
                          <MarkSixBall number={draw.extra} size="sm" isExtra />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-200 tabular-nums">
                        {sum}
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono text-slate-300 tabular-nums">
                        {oddCnt}:{6 - oddCnt}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums">
                        {draw.firstPrizePool ? (
                          <span
                            className={
                              draw.firstPrizePool >= 30_000_000
                                ? 'font-semibold text-gold-300'
                                : 'text-slate-300'
                            }
                          >
                            {formatHKDWan(draw.firstPrizePool)}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-3 text-xs text-slate-400">
          <span>
            第 {safePage} / {totalPages} 頁
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              上一頁
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary px-2.5 py-1.5 text-xs"
            >
              下一頁
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Manual Add Draw Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setShowAddModal(false)}
          />
          <form
            onSubmit={handleSubmitNewDraw}
            className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-obsidian-900 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-100">手動新增最新攪珠紀錄</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-obsidian-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">期數</label>
                <input
                  className="control-input font-mono text-xs"
                  placeholder="26/141"
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">日期</label>
                <input
                  type="date"
                  className="control-input font-mono text-xs"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                6 個正碼（1–49，以空白或逗號分隔）
              </label>
              <input
                className="control-input font-mono text-xs"
                placeholder="例如：3 11 19 27 34 46"
                value={newNums}
                onChange={(e) => setNewNums(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">特別號碼</label>
                <input
                  type="number"
                  min={1}
                  max={49}
                  className="control-input font-mono text-xs"
                  placeholder="例如：22"
                  value={newExtra}
                  onChange={(e) => setNewExtra(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">頭獎基金 (HK$，選填)</label>
                <input
                  type="number"
                  min={0}
                  step={500000}
                  className="control-input font-mono text-xs"
                  value={newPool}
                  onChange={(e) => setNewPool(e.target.value)}
                />
              </div>
            </div>

            {modalError && (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {modalError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="btn-secondary text-xs"
              >
                取消
              </button>
              <button type="submit" className="btn-primary text-xs">
                儲存並自動更新回測
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
