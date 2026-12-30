import {
  Activity,
  BookmarkPlus,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Film,
  ImagePlus,
  Link2,
  Loader2,
  Settings2,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type {
  AstraAnalysisResult,
  AstraConfig,
  BacktestRecord,
  MarkSixDraw,
  UpcomingDrawInfo,
  VideoFrameMeta,
} from '../types/marksix'
import { runAstraAnalysis, summarizeBacktests } from '../services/astraClient'
import type { AiForecastWeights, AiStatisticalForecast, AiWindowOption } from '../utils/aiForecast'
import { formatShortDate, padBall, RANDOM_BASELINE_MAIN_HITS } from '../utils/marksixConstants'
import { AiForecastPanel } from './AiForecastPanel'
import { MarkSixBall } from './MarkSixBall'

interface AstraTabProps {
  upcoming: UpcomingDrawInfo
  draws: MarkSixDraw[]
  astraConfig: AstraConfig
  latestAnalysis: AstraAnalysisResult | null
  onAnalysisComplete: (result: AstraAnalysisResult) => void
  backtests: BacktestRecord[]
  onAddBacktest: (record: BacktestRecord) => void
  onDeleteBacktest: (id: string) => void
  onOpenSettings: () => void
  aiForecast: AiStatisticalForecast
  aiWindow: AiWindowOption
  onChangeAiWindow: (w: AiWindowOption) => void
  aiWeights: AiForecastWeights
  onChangeAiWeights: (w: AiForecastWeights) => void
}

export function AstraTab({
  upcoming,
  draws,
  astraConfig,
  latestAnalysis,
  onAnalysisComplete,
  backtests,
  onAddBacktest,
  onDeleteBacktest,
  onOpenSettings,
  aiForecast,
  aiWindow,
  onChangeAiWindow,
  aiWeights,
  onChangeAiWeights,
}: AstraTabProps) {
  const [subMode, setSubMode] = useState<'stats' | 'video'>('stats')
  const [videoUrl, setVideoUrl] = useState('')
  const [machineSetNote, setMachineSetNote] = useState('攪珠機 B 組 / 黃色膠球套裝 #3')
  const [transcriptNotes, setTranscriptNotes] = useState(
    '第 1–3 顆落球節奏偏快（約 3.5 秒），第 4 顆起滾筒動能轉穩，中段 20–38 區間出球較密集。'
  )
  const [frames, setFrames] = useState<VideoFrameMeta[]>([])
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [lockedNotice, setLockedNotice] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const summary = useMemo(() => summarizeBacktests(backtests), [backtests])

  const chartData = useMemo(() => {
    const chrono = [...summary.settled].reverse()
    let cumHits = 0
    return chrono.map((r, i) => {
      cumHits += r.mainHits
      return {
        drawId: r.drawId.split('/')[1] || r.drawId,
        fullId: r.drawId,
        mainHits: r.mainHits,
        rollingAvg: Number((cumHits / (i + 1)).toFixed(2)),
        baseline: Number(RANDOM_BASELINE_MAIN_HITS.toFixed(2)),
        accuracyPct: r.accuracyPct,
        extraHit: r.extraHit,
      }
    })
  }, [summary.settled])

  const handleUploadFrames = async (fileList: FileList | null) => {
    if (!fileList) return
    const next: VideoFrameMeta[] = []
    for (const file of Array.from(fileList).slice(0, 6)) {
      if (!file.type.startsWith('image/')) continue
      const previewUrl = URL.createObjectURL(file)
      const dims = await new Promise<{ w?: number; h?: number }>((resolve) => {
        const img = new Image()
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight })
        img.onerror = () => resolve({})
        img.src = previewUrl
      })
      next.push({
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        width: dims.w,
        height: dims.h,
        lastModified: new Date(file.lastModified).toISOString().slice(0, 10),
        previewUrl,
      })
    }
    setFrames((prev) => [...prev, ...next].slice(0, 6))
  }

  const handleRunAnalysis = async () => {
    setLoading(true)
    setErrorMsg('')
    setLockedNotice(false)
    try {
      const result = await runAstraAnalysis(
        {
          targetDrawId: upcoming.id,
          targetDrawDate: upcoming.date,
          videoUrl,
          transcriptNotes,
          machineSetNote,
          frames,
          history: draws,
        },
        astraConfig
      )
      onAnalysisComplete(result)
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ASTRA 6.3 分析失敗，請檢查 API Endpoint 設定或切換回模擬模式。'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleLockToBacktest = () => {
    if (!latestAnalysis) return
    const existingDraw = draws.find((d) => d.id === latestAnalysis.targetDrawId)
    const record: BacktestRecord = {
      id: `bt-${latestAnalysis.targetDrawId.replace('/', '-')}-${Date.now().toString(36)}`,
      drawId: latestAnalysis.targetDrawId,
      drawDate: existingDraw?.date || upcoming.date,
      model: latestAnalysis.model,
      predictedMain: latestAnalysis.predictedMain,
      predictedExtra: latestAnalysis.predictedExtra,
      ...(existingDraw
        ? { actualMain: existingDraw.numbers, actualExtra: existingDraw.extra, status: 'settled' as const }
        : { status: 'pending' as const }),
      note: `來源：${latestAnalysis.videoSource}`,
      createdAt: new Date().toISOString(),
    }
    onAddBacktest(record)
    setLockedNotice(true)
    window.setTimeout(() => setLockedNotice(false), 3000)
  }

  return (
    <div className="space-y-6 animate-tab-in">
      {/* Header Banner */}
      <section className="surface-panel p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold-400/35 bg-gold-500/10">
            <BrainCircuit className="h-5 w-5 text-gold-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-100 sm:text-xl">ASTRA 6.3 預測引擎</h1>
              <span
                className={[
                  'rounded-md px-2 py-0.5 text-[10px] font-semibold border',
                  astraConfig.mode === 'live-api' && astraConfig.endpointUrl
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-gold-500/30 bg-gold-500/10 text-gold-300',
                ].join(' ')}
              >
                {astraConfig.mode === 'live-api' && astraConfig.endpointUrl
                  ? 'Live API 模式'
                  : '本地模擬轉接器'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              輸入近期攪珠影片連結、影格截圖或觀察筆記，由模組化轉接器{' '}
              <code className="text-slate-300">src/services/astraClient.ts</code> 輸出結構化觀察與 6+1 預測。
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl border border-white/[0.08] bg-obsidian-950 p-1">
            <button
              id="astra-mode-stats-btn"
              type="button"
              onClick={() => setSubMode('stats')}
              className={[
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                subMode === 'stats'
                  ? 'bg-gold-500/20 text-gold-200 border border-gold-500/35'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent',
              ].join(' ')}
            >
              <Cpu className="h-3.5 w-3.5" />
              AI 統計預測
            </button>
            <button
              id="astra-mode-video-btn"
              type="button"
              onClick={() => setSubMode('video')}
              className={[
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                subMode === 'video'
                  ? 'bg-gold-500/20 text-gold-200 border border-gold-500/35'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent',
              ].join(' ')}
            >
              <BrainCircuit className="h-3.5 w-3.5" />
              影片分析
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-secondary py-2 text-xs"
          >
            <Settings2 className="h-3.5 w-3.5" />
            API 設定
          </button>
        </div>
      </section>

      {subMode === 'stats' ? (
        <AiForecastPanel
          upcoming={upcoming}
          forecast={aiForecast}
          windowOpt={aiWindow}
          onChangeWindow={onChangeAiWindow}
          weights={aiWeights}
          onChangeWeights={onChangeAiWeights}
          onLockCombo={onAddBacktest}
          totalDrawsCount={draws.length}
        />
      ) : (
      <>
      {/* Main Split: Video Input + Analysis Output */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Input Workspace */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Film className="h-4 w-4 text-gold-400" />
              攪珠影片輸入介面
            </h2>
            <span className="font-mono text-[11px] text-slate-400">目標：{upcoming.id}</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs text-slate-300">
                <Link2 className="h-3.5 w-3.5 text-slate-400" />
                影片連結（YouTube / 直播回放 URL）
              </label>
              <input
                type="url"
                className="control-input text-xs font-mono"
                placeholder="https://www.youtube.com/watch?v=..."
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">攪珠機 / 膠球組備註</label>
              <input
                type="text"
                className="control-input text-xs"
                value={machineSetNote}
                onChange={(e) => setMachineSetNote(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                影片逐字稿 / 落球節奏觀察筆記
              </label>
              <textarea
                rows={3}
                className="control-input text-xs leading-relaxed resize-none"
                value={transcriptNotes}
                onChange={(e) => setTranscriptNotes(e.target.value)}
                placeholder="貼上落球順序時間點、主持人提及的機組資訊或異常停頓觀察..."
              />
            </div>

            {/* Frame Metadata Upload */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleUploadFrames(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-obsidian-950/60 px-4 py-3 text-xs text-slate-300 transition-colors hover:border-gold-500/40 hover:text-gold-200"
              >
                <ImagePlus className="h-4 w-4 text-gold-400" />
                上傳攪珠影片截圖／影格（最多 6 張，僅讀取本地中繼資料）
              </button>

              {frames.length > 0 && (
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {frames.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="relative overflow-hidden rounded-lg border border-white/10 bg-obsidian-950"
                    >
                      {f.previewUrl && (
                        <img
                          src={f.previewUrl}
                          alt={f.name}
                          className="h-14 w-full object-cover opacity-80"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setFrames((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1 right-1 rounded bg-black/75 p-0.5 text-slate-200 hover:text-red-300"
                        aria-label="移除影格"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                      <div className="truncate px-1.5 py-1 text-[9px] text-slate-400">
                        {f.width ? `${f.width}×${f.height}` : `${f.sizeKb}KB`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            id="run-astra-analysis-btn"
            type="button"
            onClick={handleRunAnalysis}
            disabled={loading}
            className="btn-primary w-full"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                ASTRA 6.3 正在分析影片特徵與權重...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                執行 ASTRA 6.3 分析並生成預測
              </>
            )}
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
            >
              {errorMsg}
            </div>
          )}
        </section>

        {/* Analysis Output */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between gap-5">
          {!latestAnalysis ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              <BrainCircuit className="h-10 w-10 text-slate-600 mb-3" />
              <p className="text-sm font-medium text-slate-300">尚未執行 ASTRA 6.3 分析</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                點擊左側「執行 ASTRA 6.3 分析」即可提取模擬特徵並生成本期 6 + 1 推薦號碼與權重評估。
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-slate-100">
                        分析報告 · {latestAnalysis.analysisId}
                      </h2>
                      <span className="rounded bg-obsidian-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        {latestAnalysis.mode === 'live-api' ? 'LIVE' : 'SIM'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{latestAnalysis.summary}</p>
                  </div>

                  <button
                    id="lock-prediction-backtest-btn"
                    type="button"
                    onClick={handleLockToBacktest}
                    className="btn-secondary py-1.5 text-xs border-gold-500/30 text-gold-200 hover:bg-gold-500/10"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    加入回測日誌
                  </button>
                </div>

                {lockedNotice && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    已將第 {latestAnalysis.targetDrawId} 期預測鎖定至下方回測追蹤表！
                  </div>
                )}

                {/* Recommended Balls + Confidence Weights */}
                <div className="rounded-xl border border-gold-500/20 bg-obsidian-950/70 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gold-300">
                      ASTRA 6.3 推薦組合（第 {latestAnalysis.targetDrawId} 期）
                    </span>
                    <span className="text-slate-400">{latestAnalysis.machineNote}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
                    {latestAnalysis.picks.map((pick) => (
                      <div key={`${pick.number}-${pick.isExtra}`} className="flex flex-col items-center gap-1.5">
                        <MarkSixBall number={pick.number} isExtra={pick.isExtra} size="md" />
                        <div className="w-full max-w-[46px] space-y-0.5 text-center">
                          <div className="h-1 w-full overflow-hidden rounded-full bg-obsidian-800">
                            <div
                              className="h-full rounded-full bg-gold-400"
                              style={{ width: `${pick.weight}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-slate-300 tabular-nums">
                            {pick.weight}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Observations Grid */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {latestAnalysis.observations.map((obs, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-white/[0.06] bg-obsidian-850/90 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-gold-300/90">
                          {obs.category}
                        </span>
                        <span
                          className={[
                            'h-2 w-2 rounded-full',
                            obs.signal === 'bullish'
                              ? 'bg-emerald-400'
                              : obs.signal === 'caution'
                              ? 'bg-amber-400'
                              : 'bg-sky-400',
                          ].join(' ')}
                        />
                      </div>
                      <p className="text-xs font-semibold text-slate-100">{obs.title}</p>
                      <p className="text-[11px] leading-relaxed text-slate-400">{obs.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
      </>
      )}

      {/* Self-Backtesting Tracker Section */}
      <section className="space-y-5 pt-2">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-100">準確度回測追蹤（Self-Backtesting）</h2>
            <p className="text-xs text-slate-400">
              對比每期 ASTRA 6.3 預測與實際攪珠結果；純隨機基準期望值為{' '}
              <span className="font-mono text-slate-200">{summary.randomBaselineHits}</span> 個正碼/期（
              <span className="font-mono text-slate-200">{summary.randomBaselinePct}%</span>）。
            </p>
          </div>
          <span className="text-xs text-slate-500">
            已結算 {summary.settled.length} 期 · 待開獎 {summary.pendingCount} 期
          </span>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="surface-panel p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Target className="h-3.5 w-3.5 text-gold-400" />
              平均命中正碼
            </div>
            <div className="font-mono text-2xl font-bold text-gold-200 tabular-nums">
              {summary.avgMainHits}
              <span className="ml-1 text-xs font-normal text-slate-400">/ 6</span>
            </div>
            <div className="text-[11px] text-slate-500">
              隨機基準：{summary.randomBaselineHits} 字
            </div>
          </div>

          <div className="surface-panel p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              平均正碼準確率
            </div>
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {summary.avgAccuracyPct}%
            </div>
            <div className="text-[11px] text-emerald-400/90">
              {summary.aboveBaselineRate}% 期數高於期望值
            </div>
          </div>

          <div className="surface-panel p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              單期最佳紀錄
            </div>
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              中 {summary.bestHit} 字
            </div>
            <div className="text-[11px] text-slate-500">含正碼最高命中數</div>
          </div>

          <div className="surface-panel p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Activity className="h-3.5 w-3.5 text-sky-400" />
              命中特別號碼
            </div>
            <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {summary.extraHitCount}
              <span className="ml-1 text-xs font-normal text-slate-400">次</span>
            </div>
            <div className="text-[11px] text-slate-500">累計 {summary.settled.length} 期樣本</div>
          </div>
        </div>

        {/* Rolling Accuracy Chart */}
        <div className="surface-panel p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                單期命中數與累計平均 vs. 隨機基準
              </h3>
              <p className="text-xs text-slate-400">柱狀為當期命中正碼數，金線為累計平均命中</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-500/80" /> 單期命中
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-gold-400" /> 累計平均
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t border-dashed border-slate-400" /> 隨機基準 (0.73)
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="drawId" tick={{ fill: '#94A3B8', fontSize: 11 }} tickLine={false} />
                <YAxis
                  domain={[0, 4]}
                  allowDecimals={false}
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <ReferenceLine
                  y={RANDOM_BASELINE_MAIN_HITS}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  strokeOpacity={0.75}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0C1017',
                    borderColor: 'rgba(212,175,55,0.35)',
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  labelFormatter={(l) => `期數 #${String(l)}`}
                />
                <Bar dataKey="mainHits" name="單期命中正碼" fill="#3B8EEA" fillOpacity={0.75} radius={[4, 4, 0, 0]} maxBarSize={32} />
                <Line
                  type="monotone"
                  dataKey="rollingAvg"
                  name="累計平均命中"
                  stroke="#E7C86B"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#E7C86B' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Backtest Log Table */}
        <div className="surface-panel overflow-hidden">
          <div className="border-b border-white/[0.06] px-5 py-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-100">歷史預測紀錄表</h3>
            <span className="text-[11px] text-slate-500">發亮號碼代表與實際開獎命中</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead className="bg-obsidian-950/70 text-[11px] font-semibold text-slate-400 border-b border-white/[0.06]">
                <tr>
                  <th className="px-5 py-3">期數</th>
                  <th className="px-4 py-3">預測號碼</th>
                  <th className="px-4 py-3">實際開獎</th>
                  <th className="px-4 py-3 text-center">命中數</th>
                  <th className="px-4 py-3 text-right">準確率</th>
                  <th className="px-4 py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.045]">
                {summary.evaluated.map((rec) => {
                  const actualMainSet = new Set(rec.actualMain || [])
                  return (
                    <tr key={rec.id} className="hover:bg-white/[0.025] transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-100">{rec.drawId}</div>
                        <div className="text-[10px] text-slate-500">
                          {formatShortDate(rec.drawDate)} · {rec.model}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {rec.predictedMain.map((n) => {
                            const hit = rec.status === 'settled' && actualMainSet.has(n)
                            return (
                              <MarkSixBall
                                key={n}
                                number={n}
                                size="xs"
                                highlight={hit}
                                muted={rec.status === 'settled' && !hit}
                              />
                            )
                          })}
                          <span className="text-slate-600 text-[11px]">+</span>
                          <MarkSixBall
                            number={rec.predictedExtra}
                            size="xs"
                            isExtra
                            muted={rec.status === 'settled' && !rec.extraHit}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                        {rec.status === 'settled' && rec.actualMain ? (
                          <div className="space-y-0.5">
                            <div className="text-slate-200">
                              {rec.actualMain.map(padBall).join(' · ')}{' '}
                              <span className="text-gold-300 font-semibold">
                                + {typeof rec.actualExtra === 'number' ? padBall(rec.actualExtra) : '--'}
                              </span>
                            </div>
                            {rec.note && <div className="text-[10px] font-sans text-slate-500">{rec.note}</div>}
                          </div>
                        ) : (
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300 border border-amber-500/25">
                            等待開獎結算
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {rec.status === 'settled' ? (
                          <span
                            className={[
                              'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold font-mono',
                              rec.mainHits >= 2
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                                : rec.mainHits === 1 || rec.extraHit
                                ? 'bg-gold-500/15 text-gold-200 border border-gold-500/25'
                                : 'bg-obsidian-800 text-slate-400',
                            ].join(' ')}
                          >
                            {rec.mainHits} 正{rec.extraHit ? ' + 特' : ''}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {rec.status === 'settled' ? (
                          <span className={rec.accuracyPct >= 25 ? 'text-emerald-300 font-semibold' : 'text-slate-300'}>
                            {rec.accuracyPct}%
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteBacktest(rec.id)}
                          aria-label="刪除此回測紀錄"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-300 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}
