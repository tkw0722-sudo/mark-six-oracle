import { BellRing, BrainCircuit, Compass, Cpu, History, Settings, Sparkles } from 'lucide-react'
import type { MainTab, UpcomingDrawInfo } from '../types/marksix'
import { formatHKDWan } from '../utils/marksixConstants'

interface HeaderProps {
  activeTab: MainTab
  onSelectTab: (tab: MainTab) => void
  onOpenSettings: () => void
  upcoming: UpcomingDrawInfo
  threshold: number
}

export const NAV_ITEMS: Array<{
  id: MainTab
  label: string
  shortLabel: string
  icon: typeof BellRing
}> = [
  { id: 'jackpot', label: '頭獎提醒', shortLabel: '頭獎提醒', icon: BellRing },
  { id: 'history', label: '歷史統計', shortLabel: '歷史統計', icon: History },
  { id: 'ai-forecast', label: 'AI 統計預測', shortLabel: 'AI 預測', icon: Cpu },
  { id: 'astra', label: 'ASTRA 6.3 回測', shortLabel: 'ASTRA 6.3', icon: BrainCircuit },
  { id: 'metaphysics', label: '玄學預測', shortLabel: '玄學預測', icon: Compass },
]

export function Header({ activeTab, onSelectTab, onOpenSettings, upcoming, threshold }: HeaderProps) {
  const meetsAlert = upcoming.estimatedFirstPrize >= threshold

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-obsidian-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onSelectTab('jackpot')}
            className="flex items-center gap-3 text-left group focus:outline-none"
            id="brand-home-btn"
          >
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-gold-400/20 to-gold-700/15 border border-gold-400/35 shadow-sm transition-transform group-hover:scale-[1.03]">
              <Sparkles className="h-5 w-5 text-gold-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif text-base font-bold tracking-wide text-slate-50 sm:text-lg">
                  Mark Six Oracle
                </span>
                <span className="hidden rounded-md border border-gold-500/25 bg-gold-500/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-gold-300 sm:inline-block">
                  HK 49
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-tight">六合彩數據與玄學分析站</p>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="主要功能選單"
            className="hidden lg:flex items-center gap-1 rounded-2xl border border-white/[0.06] bg-obsidian-900/80 p-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  id={`nav-tab-${item.id}`}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={[
                    'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all',
                    isActive
                      ? 'bg-obsidian-750 text-gold-200 shadow-sm border border-gold-500/25'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent',
                  ].join(' ')}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-gold-400' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                  {item.id === 'jackpot' && meetsAlert && (
                    <span className="h-2 w-2 rounded-full bg-gold-400" title="已突破提醒門檻" />
                  )}
                </button>
              )
            })}
          </nav>

          {/* Right Live Jackpot Pill + Settings */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTab('jackpot')}
              className={[
                'hidden sm:inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                meetsAlert
                  ? 'border-gold-500/35 bg-gold-500/10 text-gold-200 hover:bg-gold-500/15'
                  : 'border-white/[0.08] bg-obsidian-900 text-slate-300 hover:bg-obsidian-800',
              ].join(' ')}
              title="查看下期頭獎詳情"
            >
              <span className="text-slate-400">{upcoming.id}</span>
              <span className="h-3 w-px bg-white/10" />
              <span className="font-mono font-semibold tabular-nums">
                {formatHKDWan(upcoming.estimatedFirstPrize)}
              </span>
            </button>

            <button
              id="open-settings-btn"
              type="button"
              onClick={onOpenSettings}
              aria-label="開啟系統設定"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-obsidian-900 text-slate-300 transition-colors hover:border-gold-500/30 hover:text-gold-200"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Bottom Tab Bar */}
      <nav
        aria-label="行動版功能選單"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/[0.08] bg-obsidian-950/92 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={[
                  'relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-medium transition-colors sm:text-[11px]',
                  isActive ? 'text-gold-300' : 'text-slate-400 hover:text-slate-200',
                ].join(' ')}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-gold-400' : 'text-slate-500'}`} />
                <span className="truncate max-w-full">{item.shortLabel}</span>
                {item.id === 'jackpot' && meetsAlert && (
                  <span className="absolute top-1.5 right-[22%] h-1.5 w-1.5 rounded-full bg-gold-400" />
                )}
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}
