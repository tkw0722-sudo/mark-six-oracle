import { CheckCircle2, RotateCcw, Server, ShieldAlert, X } from 'lucide-react'
import { useState } from 'react'
import type { AstraConfig, TelegramConfig } from '../types/marksix'
import { formatHKDWan } from '../utils/marksixConstants'

interface SettingsDrawerProps {
  open: boolean
  onClose: () => void
  astraConfig: AstraConfig
  onSaveAstraConfig: (cfg: AstraConfig) => void
  telegramConfig: TelegramConfig
  onSaveTelegramConfig: (cfg: TelegramConfig) => void
  onResetAllData: () => void
}

export function SettingsDrawer({
  open,
  onClose,
  astraConfig,
  onSaveAstraConfig,
  telegramConfig,
  onSaveTelegramConfig,
  onResetAllData,
}: SettingsDrawerProps) {
  const [draftAstra, setDraftAstra] = useState<AstraConfig>(astraConfig)
  const [draftThreshold, setDraftThreshold] = useState<number>(telegramConfig.threshold)
  const [savedNotice, setSavedNotice] = useState(false)

  if (!open) return null

  const handleSave = () => {
    onSaveAstraConfig(draftAstra)
    onSaveTelegramConfig({ ...telegramConfig, threshold: Math.max(1000000, draftThreshold) })
    setSavedNotice(true)
    window.setTimeout(() => setSavedNotice(false), 2200)
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/[0.08] bg-obsidian-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">系統與引擎設定</h2>
            <p className="text-xs text-slate-400">設定只會儲存在你的瀏覽器 localStorage</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉設定面板"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:bg-obsidian-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* ASTRA 6.3 Adapter Settings */}
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-gold-300">
              <Server className="h-4 w-4" />
              <span>ASTRA 6.3 API 轉接器</span>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-obsidian-900 p-1 border border-white/[0.06]">
              {(['simulation', 'live-api'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDraftAstra({ ...draftAstra, mode })}
                  className={[
                    'rounded-lg py-2 text-xs font-semibold transition-all',
                    draftAstra.mode === mode
                      ? 'bg-gold-500/20 text-gold-200 border border-gold-500/35'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent',
                  ].join(' ')}
                >
                  {mode === 'simulation' ? '本地模擬模式（預設）' : '連接 Live API'}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  API Endpoint URL
                </label>
                <input
                  type="url"
                  className="control-input font-mono text-xs"
                  placeholder="https://your-endpoint.example.com/v1/astra-6.3/analyze"
                  value={draftAstra.endpointUrl}
                  onChange={(e) => setDraftAstra({ ...draftAstra, endpointUrl: e.target.value })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  API Key（選填 · Bearer Token）
                </label>
                <input
                  type="password"
                  className="control-input font-mono text-xs"
                  placeholder="astra_live_••••••••"
                  value={draftAstra.apiKey}
                  onChange={(e) => setDraftAstra({ ...draftAstra, apiKey: e.target.value })}
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  僅儲存於本機瀏覽器，建議部署正式環境時改用後端代理隱藏金鑰。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">模型名稱</label>
                  <input
                    type="text"
                    className="control-input font-mono text-xs"
                    value={draftAstra.modelName}
                    onChange={(e) => setDraftAstra({ ...draftAstra, modelName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">逾時 (ms)</label>
                  <input
                    type="number"
                    min={3000}
                    max={60000}
                    step={1000}
                    className="control-input font-mono text-xs tabular-nums"
                    value={draftAstra.timeoutMs}
                    onChange={(e) =>
                      setDraftAstra({ ...draftAstra, timeoutMs: Number(e.target.value) || 15000 })
                    }
                  />
                </div>
              </div>
            </div>
          </section>

          <hr className="border-white/[0.06]" />

          {/* Default Jackpot Alert Threshold */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-100">頭獎提醒預設門檻</h3>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-slate-400">金額門檻 (HK$)</span>
                <span className="font-mono font-semibold text-gold-300">
                  {formatHKDWan(draftThreshold)}
                </span>
              </div>
              <input
                type="number"
                min={8000000}
                max={200000000}
                step={1000000}
                className="control-input font-mono tabular-nums"
                value={draftThreshold}
                onChange={(e) => setDraftThreshold(Number(e.target.value) || 30000000)}
              />
            </div>
          </section>

          <hr className="border-white/[0.06]" />

          {/* Data Reset */}
          <section className="space-y-3 rounded-xl border border-red-500/20 bg-red-500/[0.04] p-4">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="space-y-1">
                <h3 className="text-xs font-semibold text-red-300">重設本地範例資料</h3>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  將清除瀏覽器內手動新增的開獎紀錄、自訂回測日誌與快取設定，並重新載入內建的 60 期範例數據與 10 筆回測紀錄。
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onResetAllData()
                onClose()
              }}
              className="btn-secondary w-full border-red-500/25 text-xs text-red-300 hover:bg-red-500/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              還原預設資料庫
            </button>
          </section>
        </div>

        <div className="border-t border-white/[0.06] px-6 py-4 flex items-center justify-between gap-3">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              已儲存設定
            </span>
          ) : (
            <span className="text-xs text-slate-500">src/services/astraClient.ts</span>
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-secondary py-2 text-xs">
              取消
            </button>
            <button type="button" onClick={handleSave} className="btn-primary py-2 text-xs">
              儲存變更
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
