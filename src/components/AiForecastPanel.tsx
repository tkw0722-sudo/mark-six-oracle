import {
  BookmarkPlus,
  CheckCircle2,
  Cpu,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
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
import type { BacktestRecord, UpcomingDrawInfo } from '../types/marksix'
import {
  DEFAULT_AI_WEIGHTS,
  type AiForecastWeights,
  type AiStatisticalForecast,
  type AiStrategyCombo,
  type AiWindowOption,
} from '../utils/aiForecast'
import { padBall, WAVE_META } from '../utils/marksixConstants'
import { MarkSixBall } from './MarkSixBall'

interface AiForecastPanelProps {
  upcoming: UpcomingDrawInfo
  forecast: AiStatisticalForecast
  windowOpt: AiWindowOption
  onChangeWindow: (w: AiWindowOption) => void
  weights: AiForecastWeights
  onChangeWeights: (w: AiForecastWeights) => void
  onLockCombo: (record: BacktestRecord) => void
  totalDrawsCount: number
}

export function AiForecastPanel({
  upcoming,
  forecast,
  windowOpt,
  onChangeWindow,
  weights,
  onChangeWeights,
  onLockCombo,
  totalDrawsCount,
}: AiForecastPanelProps) {
  const [lockedId, setLockedId] = useState<string | null>(null)

  const top15Chart = forecast.scores.slice(0, 15).map((s) => ({
    label: padBall(s.number),
    number: s.number,
    totalScore: s.totalScore,
    momentumScore: s.momentumScore,
    overdueScore: s.overdueScore,
    cooccurScore: s.cooccurScore,
    freq: s.freq,
    overdue: s.overdue,
    fill: WAVE_META[s.wave].hex,
  }))

  const handleLock = (combo: AiStrategyCombo) => {
    const rec: BacktestRecord = {
      id: `bt-ai-${combo.id}-${upcoming.id.replace(/[\s/]/g, '-')}-${Date.now().toString(36)}`,
      drawId: upcoming.id.split(' ')[0],
      drawDate: upcoming.date,
      model: `AI 統計·${combo.title.replace('AI ', '')}`,
      predictedMain: combo.main,
      predictedExtra: combo.extra,
      status: 'pending',
      note: `基於真實 HKJC 近 ${forecast.windowSize} 期（總和 ${combo.sum}，評分 ${combo.avgScore}）`,
      createdAt: new Date().toISOString(),
    }
    onLockCombo(rec)
    setLockedId(combo.id)
    window.setTimeout(() => setLockedId(null), 2500)
  }

  const sliderRows: Array<{ key: keyof AiForecastWeights; label: string; desc: string }> = [
    { key: 'momentum', label: '熱度與短期動能', desc: '指數加權近期出現頻率' },
    { key: 'overdue', label: '遺漏回補（Gap Z 值）', desc: '對比平均間隔 6.0 期之遺漏' },
    { key: 'cooccurrence', label: '共現配對網絡', desc: '真實歷史同場開出次數' },
    { key: 'balance', label: '波色／區間均衡', desc: '紅藍綠波與中段回補修正' },
  ]

  return (
    <div className="space-y-6">
      {/* Header + Window Selector */}
      <section className="surface-gold p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gold-300">
              <Cpu className="h-4 w-4" />
              <span>AI 多維統計預測模型 · 目標期數 {upcoming.id}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-50 sm:text-xl">
              基於真實 {forecast.windowSize} 期 HKJC 數據計算下期預測號碼
            </h2>
            <p className="text-xs text-slate-400">
              整合近期平均總和 <span className="font-mono text-slate-200">{forecast.recentAvgSum}</span>、平均單數{' '}
              <span className="font-mono text-slate-200">{forecast.recentOddAvg}</span>、平均大號{' '}
              <span className="font-mono text-slate-200">{forecast.recentBigAvg}</span> 與號碼共現關聯，即時計算 1–49 綜合評分。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-white/[0.08] bg-obsidian-950/90 p-1">
              {(
                [
                  { id: '30', label: '近 30 期' },
                  { id: '60', label: '近 60 期' },
                  { id: '100', label: '近 100 期' },
                  { id: 'all', label: `全部(${totalDrawsCount})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeWindow(opt.id)}
                  className={[
                    'rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all',
                    windowOpt === opt.id
                      ? 'bg-obsidian-800 text-gold-200 border border-gold-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3 Strategy Combo Cards */}
        <div className="grid gap-4 lg:grid-cols-3">
          {forecast.combos.map((combo, idx) => {
            const isPrimary = idx === 0
            return (
              <div
                key={combo.id}
                className={[
                  'rounded-2xl border p-4 flex flex-col justify-between gap-4',
                  isPrimary
                    ? 'border-gold-400/45 bg-obsidian-950/85'
                    : 'border-white/[0.07] bg-obsidian-950/60',
                ].join(' ')}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        {isPrimary && <Sparkles className="h-3.5 w-3.5 text-gold-400" />}
                        <h3 className="text-sm font-bold text-slate-100">{combo.title}</h3>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{combo.subtitle}</p>
                    </div>
                    <span className="shrink-0 rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-gold-200 tabular-nums">
                      {combo.avgScore} 分
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 py-1">
                    {combo.main.map((n) => (
                      <MarkSixBall key={n} number={n} size="sm" />
                    ))}
                    <span className="text-xs font-bold text-slate-500">+</span>
                    <MarkSixBall number={combo.extra} size="sm" isExtra />
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-300 font-mono">
                    <span className="rounded bg-obsidian-850 px-2 py-0.5 border border-white/[0.06]">
                      總和 {combo.sum}
                    </span>
                    <span className="rounded bg-obsidian-850 px-2 py-0.5 border border-white/[0.06]">
                      單雙 {combo.oddCount}:{6 - combo.oddCount}
                    </span>
                    <span className="rounded bg-obsidian-850 px-2 py-0.5 border border-white/[0.06]">
                      大小 {combo.bigCount}:{6 - combo.bigCount}
                    </span>
                    <span className="rounded bg-obsidian-850 px-2 py-0.5 border border-white/[0.06]">
                      紅{combo.waveSplit.red} 藍{combo.waveSplit.blue} 綠{combo.waveSplit.green}
                    </span>
                  </div>

                  <p className="text-[11px] leading-relaxed text-slate-400">{combo.rationale}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleLock(combo)}
                  className={[
                    'w-full py-2 text-xs',
                    isPrimary ? 'btn-primary' : 'btn-secondary',
                  ].join(' ')}
                >
                  {lockedId === combo.id ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      已鎖定至回測日誌！
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      鎖定此組至回測
                    </>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* Middle Split: Weight Tuners + Top 15 AI Score Bar Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="surface-panel p-5 sm:p-6 lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <SlidersHorizontal className="h-4 w-4 text-gold-400" />
              模型權重微調
            </h3>
            <button
              type="button"
              onClick={() => onChangeWeights(DEFAULT_AI_WEIGHTS)}
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-gold-300 transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
              預設
            </button>
          </div>

          <div className="space-y-4">
            {sliderRows.map((row) => (
              <div key={row.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{row.label}</span>
                  <span className="font-mono font-semibold text-gold-300 tabular-nums">
                    {weights[row.key]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={weights[row.key]}
                  onChange={(e) =>
                    onChangeWeights({ ...weights, [row.key]: Number(e.target.value) })
                  }
                  className="w-full accent-[#D4AF37] cursor-pointer"
                />
                <p className="text-[10px] text-slate-500">{row.desc}</p>
              </div>
            ))}
          </div>

          <p className="rounded-lg border border-white/[0.06] bg-obsidian-950/70 p-2.5 text-[11px] leading-relaxed text-slate-400">
            提示：調整滑桿會即時重算 1–49 評分與 3 套預測組合。數學上每期攪珠獨立均等，本模型僅供統計視覺化與回測研究。
          </p>
        </section>

        <section className="surface-panel p-5 sm:p-6 lg:col-span-8 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-100">AI 統計綜合評分 Top 15 號碼</h3>
            <p className="text-xs text-slate-400">
              依真實波色著色；滑鼠移上可檢視該號碼之開出次數與遺漏期數
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top15Chart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#CBD5E1', fontSize: 11 }} tickLine={false} />
                <YAxis
                  domain={[0, 100]}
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
                  }}
                  formatter={(val: unknown, _name: unknown, props: { payload?: { freq?: number; overdue?: number } }) => [
                    `${String(val)} 分（開出 ${props.payload?.freq ?? 0} 次 · 遺漏 ${props.payload?.overdue ?? 0} 期）`,
                    'AI 綜合評分',
                  ]}
                  labelFormatter={(l) => `號碼 ${String(l)}`}
                />
                <Bar dataKey="totalScore" radius={[6, 6, 0, 0]} maxBarSize={28}>
                  {top15Chart.map((entry) => (
                    <Cell key={entry.number} fill={entry.fill} fillOpacity={0.9} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Real Top Co-occurring Pairs (LotteryExtreme-style) */}
      <section className="surface-panel p-5 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              真實歷史最常見共現配對 Top 8（近 {forecast.windowSize} 期）
            </h3>
            <p className="text-xs text-slate-400">統計 6 個正碼同場開出次數最高的雙號組合</p>
          </div>
          <a
            href="https://www.lotteryextreme.com/marksix/statistics"
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-gold-400 hover:text-gold-300 transition-colors"
          >
            對照 LotteryExtreme ↗
          </a>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {forecast.topPairs.map((pair) => (
            <div
              key={`${pair.a}-${pair.b}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-obsidian-850/90 px-3 py-2.5"
            >
              <div className="flex items-center gap-1.5">
                <MarkSixBall number={pair.a} size="xs" />
                <MarkSixBall number={pair.b} size="xs" />
              </div>
              <div className="text-right">
                <div className="font-mono text-xs font-bold text-gold-300 tabular-nums">
                  {pair.count} 次
                </div>
                <div className="font-mono text-[10px] text-slate-500 tabular-nums">{pair.pct}%</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
