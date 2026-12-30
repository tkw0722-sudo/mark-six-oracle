export function Footer() {
  return (
    <footer className="mt-14 border-t border-white/[0.06] bg-obsidian-950/60 pb-24 pt-7 lg:pb-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-serif font-semibold text-gold-300/90">Mark Six Oracle</span>
            <span className="text-slate-600">·</span>
            <span>六合彩數據與玄學分析站</span>
          </div>
          <p className="max-w-3xl text-[11px] leading-relaxed text-slate-500">
            免責聲明：六合彩攪珠結果屬於數學上完全獨立且隨機之機率事件，過往開獎紀錄不代表未來趨勢。本站所有統計圖表、ASTRA 6.3 AI 模擬預測與傳統五行玄學分析僅供數據視覺化、娛樂及回測研究用途，不構成任何投注建議。請理性參與，量力而為。
          </p>
        </div>
      </div>
    </footer>
  )
}
