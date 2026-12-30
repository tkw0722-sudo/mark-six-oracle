import { Loader2, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AiForecastPanel } from './components/AiForecastPanel'
import { AstraTab } from './components/AstraTab'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HistoryStatsTab } from './components/HistoryStatsTab'
import { JackpotTab } from './components/JackpotTab'
import { MetaphysicsTab } from './components/MetaphysicsTab'
import { SettingsDrawer } from './components/SettingsDrawer'
import {
  loadAstraConfig,
  reconcileBacktestsWithDraws,
  saveAstraConfig,
} from './services/astraClient'
import { fetchLiveHkjcData } from './services/hkjcClient'
import { loadTelegramConfig, saveTelegramConfig } from './services/telegramClient'
import type {
  AstraAnalysisResult,
  AstraConfig,
  BacktestRecord,
  MainTab,
  MarkSixDataset,
  MarkSixDraw,
  TelegramConfig,
  UpcomingDrawInfo,
} from './types/marksix'
import { calculateMetaphysics } from './utils/metaphysics'
import {
  computeAiStatisticalForecast,
  DEFAULT_AI_WEIGHTS,
  type AiForecastWeights,
  type AiWindowOption,
} from './utils/aiForecast'
import { mergeDraws } from './utils/stats'

const DRAWS_OVERRIDE_KEY = 'marksix_oracle_custom_draws_v2'
const BACKTESTS_KEY = 'marksix_oracle_backtests_v2'
const UPCOMING_KEY = 'marksix_oracle_upcoming_v2'
const ASTRA_LAST_KEY = 'marksix_oracle_astra_last_v2'

function fmtHktClock(isoOrDate: Date | string): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('zh-HK', {
    timeZone: 'Asia/Hong_Kong',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d)
}

export function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('jackpot')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [syncingHkjc, setSyncingHkjc] = useState(false)
  const [syncStatus, setSyncStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const [draws, setDraws] = useState<MarkSixDraw[]>([])
  const [upcoming, setUpcoming] = useState<UpcomingDrawInfo | null>(null)
  const [backtests, setBacktests] = useState<BacktestRecord[]>([])
  const [astraConfig, setAstraConfig] = useState<AstraConfig>(() => loadAstraConfig())
  const [telegramConfig, setTelegramConfig] = useState<TelegramConfig>(() => loadTelegramConfig())
  const [latestAstra, setLatestAstra] = useState<AstraAnalysisResult | null>(() => {
    try {
      const raw = localStorage.getItem(ASTRA_LAST_KEY)
      return raw ? (JSON.parse(raw) as AstraAnalysisResult) : null
    } catch {
      return null
    }
  })

  // AI Statistical Forecast state
  const [aiWindow, setAiWindow] = useState<AiWindowOption>('all')
  const [aiWeights, setAiWeights] = useState<AiForecastWeights>(DEFAULT_AI_WEIGHTS)

  // Metaphysics interactive date/time & birth year state
  const [metaDate, setMetaDate] = useState('2027-01-02')
  const [metaTime, setMetaTime] = useState('21:30')
  const [birthYear, setBirthYear] = useState('')

  const syncWithHkjcLive = async (
    baseDraws?: MarkSixDraw[],
    baseBacktests?: BacktestRecord[],
    silent = false
  ) => {
    setSyncingHkjc(true)
    if (!silent) {
      setSyncStatus({ ok: true, text: '正在連線香港賽馬會官方 GraphQL API...' })
    }
    try {
      const live = await fetchLiveHkjcData(telegramConfig.threshold)
      const nowLabel = fmtHktClock(new Date())
      if (live.draws.length > 0) {
        const merged = mergeDraws(baseDraws ?? draws, live.draws)
        setDraws(merged)
        localStorage.setItem(DRAWS_OVERRIDE_KEY, JSON.stringify(merged))
        const reconciled = reconcileBacktestsWithDraws(baseBacktests ?? backtests, merged)
        setBacktests(reconciled)
        localStorage.setItem(BACKTESTS_KEY, JSON.stringify(reconciled))
      }
      if (live.upcoming) {
        setUpcoming(live.upcoming)
        localStorage.setItem(UPCOMING_KEY, JSON.stringify(live.upcoming))
        setMetaDate(live.upcoming.date)
        setMetaTime(live.upcoming.time)
      }
      if (!silent) {
        setSyncStatus({
          ok: !live.partialWarning,
          text: live.partialWarning
            ? `${live.partialWarning}（${nowLabel} HKT）`
            : live.upcoming
            ? `已即時同步 HKJC（${nowLabel} HKT）：下期 ${live.upcoming.id}（${live.upcoming.date}），最新開獎共 ${Math.max(live.draws.length, (baseDraws ?? draws).length)} 期。`
            : `已同步最新 ${live.draws.length} 期 HKJC 開獎結果（${nowLabel} HKT）。`,
        })
      }
    } catch (err) {
      // Fallback: reload latest committed JSON snapshot (updated automatically by GitHub Actions)
      try {
        const fallbackRes = await fetch(`./data/marksix_history.json?t=${Date.now()}`, {
          cache: 'no-store',
        })
        if (fallbackRes.ok) {
          const ds = (await fallbackRes.json()) as MarkSixDataset
          const merged = mergeDraws(baseDraws ?? draws, ds.draws)
          setDraws(merged)
          setUpcoming(ds.upcoming)
          setMetaDate(ds.upcoming.date)
          setMetaTime(ds.upcoming.time)
          if (!silent) {
            const msg = err instanceof Error ? err.message : '網路連線受限'
            setSyncStatus({
              ok: false,
              text: `目前瀏覽器無法直連 HKJC（${msg}），已改由存檔快照重新載入最新 ${ds.upcoming.id}（${ds.upcoming.date}）及 ${merged.length} 期紀錄。若在獨立網址部署（Vercel/Cloudflare Pages），可直連 HKJC。`,
            })
          }
          return
        }
      } catch {
        // Ignore secondary fallback error
      }
      if (!silent) {
        setSyncStatus({
          ok: false,
          text:
            err instanceof Error
              ? `未能連線 HKJC（${err.message}），可能是瀏覽器預覽沙盒阻擋外部請求。目前仍顯示已驗證之 2026 官方存檔數據。`
              : '未能連線 HKJC，目前仍顯示已驗證之 2026 官方存檔數據。',
        })
      }
    } finally {
      setSyncingHkjc(false)
    }
  }

  const loadSeedDataset = async (ignoreCache = false) => {
    setLoading(true)
    setLoadError('')
    try {
      const res = await fetch('./data/marksix_history.json', { cache: 'no-store' })
      if (!res.ok) {
        throw new Error(`無法讀取歷史資料檔 (HTTP ${res.status})`)
      }
      const dataset = (await res.json()) as MarkSixDataset

      let finalDraws = dataset.draws
      let finalUpcoming = dataset.upcoming
      let finalBacktests = dataset.backtestSeed

      if (!ignoreCache) {
        try {
          const cachedDraws = localStorage.getItem(DRAWS_OVERRIDE_KEY)
          if (cachedDraws) {
            finalDraws = mergeDraws(dataset.draws, JSON.parse(cachedDraws) as MarkSixDraw[])
          }
          const cachedUpcoming = localStorage.getItem(UPCOMING_KEY)
          if (cachedUpcoming) {
            const parsed = JSON.parse(cachedUpcoming) as UpcomingDrawInfo
            if (parsed.lastUpdated >= dataset.upcoming.lastUpdated) {
              finalUpcoming = parsed
            }
          }
          const cachedBt = localStorage.getItem(BACKTESTS_KEY)
          if (cachedBt) {
            finalBacktests = JSON.parse(cachedBt) as BacktestRecord[]
          }
        } catch {
          // Ignore malformed localStorage cache cleanly
        }
      }

      const reconciled = reconcileBacktestsWithDraws(finalBacktests, finalDraws)
      setDraws(finalDraws)
      setUpcoming(finalUpcoming)
      setBacktests(reconciled)
      setMetaDate(finalUpcoming.date)
      setMetaTime(finalUpcoming.time)
      setLoading(false)

      // Silent live sync with HKJC official GraphQL endpoint (CORS-enabled)
      void syncWithHkjcLive(finalDraws, reconciled, true)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '資料載入失敗，請重試。')
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadSeedDataset()
  }, [])

  // Precompute current metaphysics reading & AI statistical forecast over real HKJC history
  const metaReading = useMemo(
    () => calculateMetaphysics(metaDate, metaTime, birthYear.trim() ? Number(birthYear) : null),
    [metaDate, metaTime, birthYear]
  )

  const aiForecast = useMemo(
    () =>
      computeAiStatisticalForecast(
        draws,
        upcoming?.id || '27/001 SBD',
        aiWindow,
        aiWeights
      ),
    [draws, upcoming?.id, aiWindow, aiWeights]
  )

  const handleAddDraw = (newDraw: MarkSixDraw) => {
    const updated = mergeDraws(draws, [newDraw])
    setDraws(updated)
    localStorage.setItem(DRAWS_OVERRIDE_KEY, JSON.stringify(updated))

    // Automatically settle any matching pending backtest predictions
    const reconciled = reconcileBacktestsWithDraws(backtests, updated)
    setBacktests(reconciled)
    localStorage.setItem(BACKTESTS_KEY, JSON.stringify(reconciled))
  }

  const handleImportDraws = (incoming: MarkSixDraw[], newUpcoming?: UpcomingDrawInfo) => {
    const updated = mergeDraws(draws, incoming)
    setDraws(updated)
    localStorage.setItem(DRAWS_OVERRIDE_KEY, JSON.stringify(updated))

    if (newUpcoming) {
      setUpcoming({ ...newUpcoming, dataSource: 'manual' })
      localStorage.setItem(UPCOMING_KEY, JSON.stringify({ ...newUpcoming, dataSource: 'manual' }))
    }

    const reconciled = reconcileBacktestsWithDraws(backtests, updated)
    setBacktests(reconciled)
    localStorage.setItem(BACKTESTS_KEY, JSON.stringify(reconciled))
  }

  const handleAnalysisComplete = (result: AstraAnalysisResult) => {
    setLatestAstra(result)
    localStorage.setItem(ASTRA_LAST_KEY, JSON.stringify(result))
  }

  const handleAddBacktest = (record: BacktestRecord) => {
    const next = [record, ...backtests]
    setBacktests(next)
    localStorage.setItem(BACKTESTS_KEY, JSON.stringify(next))
  }

  const handleDeleteBacktest = (id: string) => {
    const next = backtests.filter((r) => r.id !== id)
    setBacktests(next)
    localStorage.setItem(BACKTESTS_KEY, JSON.stringify(next))
  }

  const handleSaveAstraConfig = (cfg: AstraConfig) => {
    setAstraConfig(cfg)
    saveAstraConfig(cfg)
  }

  const handleUpdateTelegramConfig = (cfg: TelegramConfig) => {
    setTelegramConfig(cfg)
    // Never auto-persist localBotToken to localStorage for security hygiene
    saveTelegramConfig(cfg, false)
  }

  const handleResetAllData = () => {
    localStorage.removeItem(DRAWS_OVERRIDE_KEY)
    localStorage.removeItem(BACKTESTS_KEY)
    localStorage.removeItem(UPCOMING_KEY)
    localStorage.removeItem(ASTRA_LAST_KEY)
    setLatestAstra(null)
    void loadSeedDataset(true)
  }

  if (loading || !upcoming) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-obsidian-950 text-slate-300">
        {loadError ? (
          <div className="surface-panel max-w-sm p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-red-300">{loadError}</p>
            <button type="button" onClick={() => void loadSeedDataset(true)} className="btn-primary text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              重新載入
            </button>
          </div>
        ) : (
          <>
            <Loader2 className="h-7 w-7 animate-spin text-gold-400" />
            <p className="text-xs tracking-wide text-slate-400">正在載入六合彩歷史數據與玄學曆法...</p>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-obsidian-950 text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
        upcoming={upcoming}
        threshold={telegramConfig.threshold}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6 lg:px-8">
        {activeTab === 'jackpot' && (
          <JackpotTab
            upcoming={upcoming}
            latestDraw={draws[0]}
            telegramConfig={telegramConfig}
            onUpdateTelegramConfig={handleUpdateTelegramConfig}
            astraMain={latestAstra?.predictedMain ?? aiForecast.primaryCombo.main}
            astraExtra={latestAstra?.predictedExtra ?? aiForecast.primaryCombo.extra}
            metaMain={metaReading.recommendedMain}
            metaExtra={metaReading.recommendedExtra}
            onNavigateTab={setActiveTab}
            syncingHkjc={syncingHkjc}
            syncStatus={syncStatus}
            onSyncHkjc={() => void syncWithHkjcLive(draws, backtests, false)}
            aiForecast={aiForecast}
          />
        )}

        {activeTab === 'history' && (
          <HistoryStatsTab
            draws={draws}
            upcoming={upcoming}
            onAddDraw={handleAddDraw}
            onImportDraws={handleImportDraws}
          />
        )}

        {activeTab === 'ai-forecast' && (
          <div className="space-y-6 animate-tab-in">
            <AiForecastPanel
              upcoming={upcoming}
              forecast={aiForecast}
              windowOpt={aiWindow}
              onChangeWindow={setAiWindow}
              weights={aiWeights}
              onChangeWeights={setAiWeights}
              onLockCombo={(rec) => {
                handleAddBacktest(rec)
              }}
              totalDrawsCount={draws.length}
            />
          </div>
        )}

        {activeTab === 'astra' && (
          <AstraTab
            upcoming={upcoming}
            draws={draws}
            astraConfig={astraConfig}
            latestAnalysis={latestAstra}
            onAnalysisComplete={handleAnalysisComplete}
            backtests={backtests}
            onAddBacktest={handleAddBacktest}
            onDeleteBacktest={handleDeleteBacktest}
            onOpenSettings={() => setSettingsOpen(true)}
            aiForecast={aiForecast}
            aiWindow={aiWindow}
            onChangeAiWindow={setAiWindow}
            aiWeights={aiWeights}
            onChangeAiWeights={setAiWeights}
          />
        )}

        {activeTab === 'metaphysics' && (
          <MetaphysicsTab
            upcoming={upcoming}
            drawDate={metaDate}
            drawTime={metaTime}
            birthYear={birthYear}
            onChangeDrawDate={setMetaDate}
            onChangeDrawTime={setMetaTime}
            onChangeBirthYear={setBirthYear}
          />
        )}
      </main>

      <Footer />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        astraConfig={astraConfig}
        onSaveAstraConfig={handleSaveAstraConfig}
        telegramConfig={telegramConfig}
        onSaveTelegramConfig={handleUpdateTelegramConfig}
        onResetAllData={handleResetAllData}
      />
    </div>
  )
}

export default App
