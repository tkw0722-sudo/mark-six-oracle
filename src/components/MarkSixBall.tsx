import type { FiveElement } from '../types/marksix'
import { ELEMENT_META, getNumberElement, getWaveColor, padBall, WAVE_META } from '../utils/marksixConstants'

interface MarkSixBallProps {
  number: number
  isExtra?: boolean
  size?: 'xs' | 'sm' | 'md' | 'lg'
  showElement?: boolean
  highlight?: boolean
  muted?: boolean
  subLabel?: string
}

const SIZE_CLASSES: Record<NonNullable<MarkSixBallProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-8 h-8 text-xs sm:w-9 sm:h-9 sm:text-sm',
  md: 'w-10 h-10 text-sm sm:w-11 sm:h-11 sm:text-base',
  lg: 'w-12 h-12 text-base sm:w-14 sm:h-14 sm:text-lg',
}

export function MarkSixBall({
  number,
  isExtra = false,
  size = 'md',
  showElement = false,
  highlight = false,
  muted = false,
  subLabel,
}: MarkSixBallProps) {
  const wave = getWaveColor(number)
  const meta = WAVE_META[wave]
  const elem: FiveElement = getNumberElement(number)
  const elemMeta = ELEMENT_META[elem]

  return (
    <div className={`inline-flex flex-col items-center gap-1 ${muted ? 'opacity-45' : ''}`}>
      <span
        title={`號碼 ${padBall(number)} · ${meta.label} · 五行屬${elemMeta.label}${isExtra ? '（特別號碼）' : ''}`}
        className={[
          'relative inline-flex items-center justify-center rounded-full font-mono font-bold tracking-tight text-white tabular-nums select-none transition-transform duration-150 hover:scale-105',
          SIZE_CLASSES[size],
          meta.ballClass,
          isExtra ? 'ring-2 ring-gold-400/90 ring-offset-2 ring-offset-obsidian-950' : '',
          highlight && !isExtra ? 'ring-2 ring-white/80 ring-offset-1 ring-offset-obsidian-950' : '',
        ].join(' ')}
      >
        <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">{padBall(number)}</span>
        {isExtra && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-gold-400 text-[9px] font-bold text-obsidian-950 shadow">
            特
          </span>
        )}
      </span>
      {(showElement || subLabel) && (
        <span className="text-[10px] font-medium text-slate-400 leading-none whitespace-nowrap">
          {subLabel || `${elemMeta.label}·${meta.short}`}
        </span>
      )}
    </div>
  )
}
