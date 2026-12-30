import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  Webhook,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { MainTab, MarkSixDraw, TelegramConfig, UpcomingDrawInfo } from '../types/marksix'
import type { AiStatisticalForecast } from '../utils/aiForecast'
import {
  buildTelegramMessage,
  GITHUB_SECRETS_GUIDE,
  sendTelegramTestPing,
} from '../services/telegramClient'
import { formatHKD, formatHKDWan, formatShortDate, getWeekdayZh } from '../utils/marksixConstants'
import { MarkSixBall } from './MarkSixBall'

interface JackpotTabProps {
  upcoming: UpcomingDrawInfo
  latestDraw?: MarkSixDraw
  telegramConfig: TelegramConfig
  onUpdateTelegramConfig: (cfg: TelegramConfig) => void
  astraMain?: number[]
  astraExtra?: number
  metaMain?: number[]
  metaExtra?: number
  onNavigateTab: (tab: MainTab) => void
  syncingHkjc?: boolean
  syncStatus?: { ok: boolean; text: string } | null
  onSyncHkjc?: () => void
  aiForecast?: AiStatisticalForecast
}

function getCountdown(dateStr: string, timeStr: string) {
  const target = new Date(`${dateStr}T${timeStr}:00+08:00`).getTime()
  const diff = Math.max(0, target - Date.now())
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24)
  const minutes = Math.floor((diff / (1000 * 60)) % 60)
  const seconds = Math.floor((diff / 1000) % 60)
  return { diff, days, hours, minutes, seconds }
}

export function JackpotTab({
  upcoming,
  latestDraw,
  telegramConfig,
  onUpdateTelegramConfig,
  astraMain,
  astraExtra,
  metaMain,
  metaExtra,
  onNavigateTab,
  syncingHkjc = false,
  syncStatus = null,
  onSyncHkjc,
  aiForecast,
}: JackpotTabProps) {
  const [countdown, setCountdown] = useState(() => getCountdown(upcoming.date, upcoming.time))
  const [copiedKey, setCopiedKey] = useState<'msg' | 'guide' | null>(null)
  const [sendMethod, setSendMethod] = useState<'webhook' | 'direct'>(
    telegramConfig.webhookUrl ? 'webhook' : 'direct'
  )
  const [sending, setSending] = useState(false)
  const [pingResult, setPingResult] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getCountdown(upcoming.date, upcoming.time))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [upcoming.date, upcoming.time])

  const meetsThreshold = upcoming.estimatedFirstPrize >= telegramConfig.threshold
  const thresholdLabel =
    telegramConfig.threshold === 30_000_000 ? '超過 3,000 萬！' : `突破 ${formatHKDWan(telegramConfig.threshold)}！`

  const progressPct = Math.min(100, Math.round((upcoming.estimatedFirstPrize / Math.max(1, telegramConfig.threshold)) * 100))

  const messagePreview = useMemo(
    () =>
      buildTelegramMessage({
        upcoming,
        config: telegramConfig,
        astraMain,
        astraExtra,
        metaMain,
        metaExtra,
      }),
    [upcoming, telegramConfig, astraMain, astraExtra, metaMain, metaExtra]
  )

  const handleCopy = async (text: string, key: 'msg' | 'guide') => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1800)
    } catch {
      // Fallback ignored cleanly
    }
  }

  const handleSendTest = async () => {
    setSending(true)
    setPingResult(null)
    try {
      const payloadCfg: TelegramConfig =
        sendMethod === 'webhook'
          ? { ...telegramConfig, localBotToken: '' }
          : { ...telegramConfig, webhookUrl: '' }
      const res = await sendTelegramTestPing(payloadCfg, messagePreview)
      setPingResult({ ok: true, text: res.detail })
    } catch (err) {
      setPingResult({
        ok: false,
        text: err instanceof Error ? err.message : '發送失敗，請檢查 Token、Chat ID 或 CORS 設定。',
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6 animate-tab-in">
      {/* Hero Status Card */}
      <section className={`${meetsThreshold ? 'surface-gold' : 'surface-panel'} p-5 sm:p-8`}>
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-obsidian-950/70 px-2.5 py-1 text-xs font-medium text-slate-300">
                <CalendarClock className="h-3.5 w-3.5 text-gold-400" />
                第 {upcoming.id} 期
              </span>
              {upcoming.snowballName && (
                <span className="inline-flex items-center rounded-lg border border-gold-400/25 bg-gold-500/10 px-2.5 py-1 text-xs font-medium text-gold-200">
                  {upcoming.snowballName}
                </span>
              )}
              {meetsThreshold && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold-400 px-2.5 py-1 text-xs font-bold text-obsidian-950 shadow-sm">
                  <BellRing className="h-3.5 w-3.5" />
                  {thresholdLabel}
                </span>
              )}
            </div>

            <div>
              <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                估計頭獎基金 · Estimated First Division Prize
              </p>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                <h1 className="font-mono text-3xl font-bold tracking-tight text-gold-200 sm:text-5xl tabular-nums">
                  {formatHKD(upcoming.estimatedFirstPrize)}
                </h1>
                <span className="text-base font-semibold text-gold-400/90 sm:text-lg">
                  （約 {formatHKDWan(upcoming.estimatedFirstPrize)}）
                </span>
              </div>
            </div>

            {/* Real HKJC Pool Breakdown */}
            {(upcoming.jackpotAmount || upcoming.turnover) && (
              <div className="flex flex-wrap gap-2.5 text-xs">
                {typeof upcoming.jackpotAmount === 'number' && upcoming.jackpotAmount > 0 && (
                  <div className="rounded-xl border border-gold-400/20 bg-obsidian-950/70 px-3 py-2">
                    <span className="text-slate-400">金多寶／多寶：</span>
                    <span className="font-mono font-semibold text-gold-200 tabular-nums">
                      {formatHKD(upcoming.jackpotAmount)}
                    </span>
                  </div>
                )}
                {typeof upcoming.turnover === 'number' && upcoming.turnover > 0 && (
                  <div className="rounded-xl border border-white/[0.08] bg-obsidian-950/70 px-3 py-2">
                    <span className="text-slate-400">暫時總投注額：</span>
                    <span className="font-mono font-semibold text-slate-100 tabular-nums">
                      {formatHKD(upcoming.turnover)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Threshold progress bar */}
            <div className="max-w-xl space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>提醒門檻：{formatHKDWan(telegramConfig.threshold)}</span>
                <span className={`font-mono font-semibold ${meetsThreshold ? 'text-emerald-400' : 'text-slate-300'}`}>
                  {progressPct}% {meetsThreshold ? '· 已觸發警報' : '· 累積中'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-obsidian-950/90 border border-white/[0.06]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    meetsThreshold
                      ? 'bg-gradient-to-r from-gold-500 to-gold-300'
                      : 'bg-gradient-to-r from-sky-600 to-sky-400'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {syncStatus && (
              <div
                role="status"
                className={`max-w-xl rounded-xl border px-3 py-2 text-xs ${
                  syncStatus.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                }`}
              >
                {syncStatus.text}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button type="button" onClick={() => onNavigateTab('astra')} className="btn-primary">
                開啟 ASTRA 6.3 分析
                <ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onNavigateTab('metaphysics')} className="btn-secondary">
                查看本期五行玄學
              </button>
              {onSyncHkjc && (
                <button
                  id="sync-hkjc-btn"
                  type="button"
                  onClick={onSyncHkjc}
                  disabled={syncingHkjc}
                  className="btn-secondary border-gold-500/25 text-gold-200 hover:bg-gold-500/10"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingHkjc ? 'animate-spin' : ''}`} />
                  {syncingHkjc ? '同步中...' : '同步 HKJC'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
              <a
                href="https://bet.hkjc.com/en/marksix"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-gold-300 transition-colors"
              >
                HKJC 官方六合彩 <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="https://www.lotteryextreme.com/marksix/statistics"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-gold-300 transition-colors"
              >
                LotteryExtreme 統計參考 <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Right Countdown & Next Draw Date Card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-white/[0.08] bg-obsidian-950/75 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-gold-400" />
                  下期攪珠時間（HKT）
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    upcoming.dataSource === 'live-api' ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {upcoming.dataSource === 'live-api'
                    ? 'HKJC 官方同步'
                    : upcoming.dataSource === 'manual'
                    ? '手動更新'
                    : '存檔預設'}
                </span>
              </div>

              <div>
                <p className="font-serif text-xl font-bold text-slate-100 sm:text-2xl">
                  {formatShortDate(upcoming.date)}{' '}
                  <span className="text-base font-medium text-gold-300">{getWeekdayZh(upcoming.date)}</span>
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm">
                  {upcoming.time} 攪珠 · 截止投注 {upcoming.stopSellingTime || '21:15'} HKT
                </p>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: '日', val: countdown.days },
                  { label: '時', val: countdown.hours },
                  { label: '分', val: countdown.minutes },
                  { label: '秒', val: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-lg border border-white/[0.06] bg-obsidian-900 py-2.5"
                  >
                    <div className="font-mono text-xl font-bold text-slate-100 tabular-nums sm:text-2xl">
                      {String(unit.val).padStart(2, '0')}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">{unit.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {latestDraw && (
              <div className="rounded-xl border border-white/[0.06] bg-obsidian-950/60 p-4">
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">
                    上期結果 · {latestDraw.id}（{formatShortDate(latestDraw.date)}）
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('history')}
                    className="text-gold-400 hover:text-gold-300 transition-colors"
                  >
                    全部紀錄 →
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {latestDraw.numbers.map((n) => (
                    <MarkSixBall key={n} number={n} size="sm" />
                  ))}
                  <span className="px-0.5 text-sm font-bold text-slate-500">+</span>
                  <MarkSixBall number={latestDraw.extra} size="sm" isExtra />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* AI Statistical Forecast Quick Card */}
      {aiForecast && (
        <section className="surface-panel p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gold-300">
                <Cpu className="h-4 w-4" />
                <span>AI 統計預測下期號碼 · {upcoming.id}</span>
                <span className="rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-mono text-[10px] text-gold-200">
                  綜合 {aiForecast.primaryCombo.avgScore} 分
                </span>
              </div>
              <p className="text-xs text-slate-400">
                根據真實 {aiForecast.windowSize} 期 HKJC 數據（熱度動能＋遺漏 Z 值＋共現網絡＋波色均衡）自動計算。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {aiForecast.primaryCombo.main.map((n) => (
                <MarkSixBall key={n} number={n} size="md" />
              ))}
              <span className="px-0.5 text-sm font-bold text-slate-500">+</span>
              <MarkSixBall number={aiForecast.primaryCombo.extra} size="md" isExtra />
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('ai-forecast')}
              className="btn-secondary shrink-0 border-gold-500/25 text-xs text-gold-200 hover:bg-gold-500/10"
            >
              開啟 AI 統計預測
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2 text-[11px] font-mono text-slate-400 border-t border-white/[0.05] pt-3">
            <span>總和：{aiForecast.primaryCombo.sum}</span>
            <span>·</span>
            <span>單雙：{aiForecast.primaryCombo.oddCount}:{6 - aiForecast.primaryCombo.oddCount}</span>
            <span>·</span>
            <span>大小：{aiForecast.primaryCombo.bigCount}:{6 - aiForecast.primaryCombo.bigCount}</span>
            <span>·</span>
            <span>
              波色：紅{aiForecast.primaryCombo.waveSplit.red} 藍{aiForecast.primaryCombo.waveSplit.blue} 綠{aiForecast.primaryCombo.waveSplit.green}
            </span>
            <span className="ml-auto font-sans text-slate-500">
              上次更新：{upcoming.lastUpdated.replace('T', ' ').slice(0, 16)} UTC
            </span>
          </div>
        </section>
      )}

      {/* Main Grid: Telegram Config & Message Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Threshold & Tester Controls */}
        <section className="surface-panel p-5 sm:p-6 lg:col-span-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-100 sm:text-lg">
                Telegram 警報設定與即時測試
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                調整頭獎通知門檻、訊息樣式，並可使用 Webhook 或本地測試 Token 發送測試訊息。
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400/90" />
          </div>

          {/* Alert Threshold */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="jackpot-threshold-input" className="font-medium text-slate-300">
                自動通知門檻金額 (HK$)
              </label>
              <span className="font-mono font-bold text-gold-300 tabular-nums">
                {formatHKDWan(telegramConfig.threshold)}
              </span>
            </div>
            <input
              id="jackpot-threshold-range"
              type="range"
              min={8000000}
              max={100000000}
              step={2000000}
              value={Math.min(100000000, telegramConfig.threshold)}
              onChange={(e) =>
                onUpdateTelegramConfig({ ...telegramConfig, threshold: Number(e.target.value) })
              }
              className="w-full accent-[#D4AF37] cursor-pointer"
            />
            <div className="flex flex-wrap gap-2">
              {[20000000, 30000000, 50000000, 80000000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onUpdateTelegramConfig({ ...telegramConfig, threshold: val })}
                  className={[
                    'rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors tabular-nums',
                    telegramConfig.threshold === val
                      ? 'border-gold-400/50 bg-gold-500/15 text-gold-200'
                      : 'border-white/[0.07] bg-obsidian-850 text-slate-400 hover:text-slate-200',
                  ].join(' ')}
                >
                  {formatHKDWan(val)}
                </button>
              ))}
            </div>
          </div>

          {/* Content Toggles */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-obsidian-850 px-3.5 py-2.5 text-xs cursor-pointer hover:border-white/15">
              <span className="text-slate-200">附帶 ASTRA 6.3 推薦</span>
              <input
                type="checkbox"
                checked={telegramConfig.includeAstraPicks}
                onChange={(e) =>
                  onUpdateTelegramConfig({ ...telegramConfig, includeAstraPicks: e.target.checked })
                }
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-obsidian-850 px-3.5 py-2.5 text-xs cursor-pointer hover:border-white/15">
              <span className="text-slate-200">附帶五行玄學組合</span>
              <input
                type="checkbox"
                checked={telegramConfig.includeMetaphysicsPicks}
                onChange={(e) =>
                  onUpdateTelegramConfig({
                    ...telegramConfig,
                    includeMetaphysicsPicks: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#D4AF37]"
              />
            </label>
          </div>

          {/* Message Style */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">訊息格式：</span>
            {(['detailed', 'compact'] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => onUpdateTelegramConfig({ ...telegramConfig, messageStyle: style })}
                className={[
                  'rounded-lg px-3 py-1 font-medium border transition-colors',
                  telegramConfig.messageStyle === style
                    ? 'border-gold-400/40 bg-gold-500/15 text-gold-200'
                    : 'border-white/[0.07] bg-obsidian-850 text-slate-400 hover:text-slate-200',
                ].join(' ')}
              >
                {style === 'detailed' ? '完整情報版' : '精簡快報版'}
              </button>
            ))}
          </div>

          <hr className="border-white/[0.06]" />

          {/* Local Test Sender */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-obsidian-950 p-1 border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setSendMethod('direct')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors',
                  sendMethod === 'direct'
                    ? 'bg-obsidian-800 text-gold-200 border border-gold-500/25'
                    : 'text-slate-400 hover:text-slate-200',
                ].join(' ')}
              >
                <KeyRound className="h-3.5 w-3.5" />
                本地測試 Token
              </button>
              <button
                type="button"
                onClick={() => setSendMethod('webhook')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors',
                  sendMethod === 'webhook'
                    ? 'bg-obsidian-800 text-gold-200 border border-gold-500/25'
                    : 'text-slate-400 hover:text-slate-200',
                ].join(' ')}
              >
                <Webhook className="h-3.5 w-3.5" />
                自訂 Webhook
              </button>
            </div>

            {sendMethod === 'direct' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">
                    Bot Token（僅暫存於記憶體）
                  </label>
                  <input
                    type="password"
                    className="control-input font-mono text-xs"
                    placeholder="123456:ABC-DEF..."
                    value={telegramConfig.localBotToken}
                    onChange={(e) =>
                      onUpdateTelegramConfig({ ...telegramConfig, localBotToken: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Chat ID</label>
                  <input
                    type="text"
                    className="control-input font-mono text-xs"
                    placeholder="例如 987654321 或 -100..."
                    value={telegramConfig.localChatId}
                    onChange={(e) =>
                      onUpdateTelegramConfig({ ...telegramConfig, localChatId: e.target.value })
                    }
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Webhook / Proxy URL</label>
                <input
                  type="url"
                  className="control-input font-mono text-xs"
                  placeholder="https://your-worker.example.com/telegram-notify"
                  value={telegramConfig.webhookUrl}
                  onChange={(e) =>
                    onUpdateTelegramConfig({ ...telegramConfig, webhookUrl: e.target.value })
                  }
                />
              </div>
            )}

            <button
              id="send-telegram-test-btn"
              type="button"
              onClick={handleSendTest}
              disabled={sending}
              className="btn-primary w-full"
            >
              <Send className="h-4 w-4" />
              {sending ? '正在發送測試訊息...' : '發送 Telegram 測試 Ping'}
            </button>

            {pingResult && (
              <div
                role="alert"
                className={[
                  'flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs',
                  pingResult.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-200',
                ].join(' ')}
              >
                {pingResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                )}
                <span>{pingResult.text}</span>
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              安全提示：正式自動提醒建議透過 <code className="text-slate-300">GitHub Actions Secrets</code> 執行，切勿將真實 Bot Token 提交至公開前端程式碼。
            </p>
          </div>
        </section>

        {/* Right: Live Message Preview + GitHub Secrets Guide */}
        <div className="lg:col-span-6 space-y-6">
          <section className="surface-panel p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-100">Telegram 通知範本預覽</h2>
              <button
                type="button"
                onClick={() => handleCopy(messagePreview, 'msg')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-obsidian-850 px-2.5 py-1 text-xs text-slate-300 hover:border-gold-500/35 hover:text-gold-200 transition-colors"
              >
                {copiedKey === 'msg' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    已複製
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    複製訊息
                  </>
                )}
              </button>
            </div>
            <div className="rounded-xl border border-sky-500/15 bg-[#0A1420] p-4 shadow-inner">
              <div className="mb-2 flex items-center gap-2 text-[11px] text-sky-300/80">
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                <span className="font-medium">MarkSixOracleBot</span>
                <span className="ml-auto font-mono text-slate-500">22:15 HKT</span>
              </div>
              <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-200 sm:text-[13px]">
                {messagePreview}
              </pre>
            </div>
          </section>

          <section className="surface-panel p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-gold-400" />
                <h2 className="text-sm font-bold text-slate-100">GitHub Actions 自動排程與 Secrets 指引</h2>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(GITHUB_SECRETS_GUIDE, 'guide')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-obsidian-850 px-2.5 py-1 text-xs text-slate-300 hover:border-gold-500/35 hover:text-gold-200 transition-colors"
              >
                {copiedKey === 'guide' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    已複製
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    複製指南
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl border border-white/[0.06] bg-obsidian-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
              {GITHUB_SECRETS_GUIDE}
            </pre>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span className="rounded-md border border-white/[0.08] bg-obsidian-850 px-2 py-0.5 font-mono">
                cron: 25 14 * * 0,2,4,6 · 30 1 * * *
              </span>
              <span>逢二、四、六、日 22:25 HKT 攪珠後＋每日 09:30 HKT 自動從 HKJC 同步下期日期及估計頭獎</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
