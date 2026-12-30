import type { TelegramConfig, UpcomingDrawInfo } from '../types/marksix'
import { DEFAULT_JACKPOT_THRESHOLD, formatHKD, formatHKDWan, getWeekdayZh, padBall } from '../utils/marksixConstants'

const TELEGRAM_CONFIG_KEY = 'marksix_oracle_telegram_config_v1'

export const DEFAULT_TELEGRAM_CONFIG: TelegramConfig = {
  threshold: DEFAULT_JACKPOT_THRESHOLD,
  webhookUrl: '',
  localBotToken: '',
  localChatId: '',
  includeAstraPicks: true,
  includeMetaphysicsPicks: true,
  messageStyle: 'detailed',
}

export function loadTelegramConfig(): TelegramConfig {
  try {
    const raw = localStorage.getItem(TELEGRAM_CONFIG_KEY)
    if (!raw) return DEFAULT_TELEGRAM_CONFIG
    const parsed = JSON.parse(raw) as Partial<TelegramConfig>
    // Do not auto-reload sensitive localBotToken across sessions unless explicitly present
    return { ...DEFAULT_TELEGRAM_CONFIG, ...parsed }
  } catch {
    return DEFAULT_TELEGRAM_CONFIG
  }
}

export function saveTelegramConfig(config: TelegramConfig, persistToken = false): void {
  const toStore: TelegramConfig = persistToken ? config : { ...config, localBotToken: '' }
  localStorage.setItem(TELEGRAM_CONFIG_KEY, JSON.stringify(toStore))
}

export function buildTelegramMessage(params: {
  upcoming: UpcomingDrawInfo
  config: TelegramConfig
  astraMain?: number[]
  astraExtra?: number
  metaMain?: number[]
  metaExtra?: number
}): string {
  const { upcoming, config, astraMain, astraExtra, metaMain, metaExtra } = params
  const meets = upcoming.estimatedFirstPrize >= config.threshold
  const badge = meets
    ? `🚨 頭獎基金突破 ${formatHKDWan(config.threshold)}！`
    : `📊 六合彩攪珠例行提醒`

  const fmtSet = (main?: number[], extra?: number) => {
    if (!main || main.length !== 6) return '尚未生成'
    return `${main.map(padBall).join(' · ')} + 特 ${typeof extra === 'number' ? padBall(extra) : '--'}`
  }

  if (config.messageStyle === 'compact') {
    const lines = [
      `${badge}`,
      `期數：${upcoming.id}（${upcoming.date} ${getWeekdayZh(upcoming.date)} ${upcoming.time} HKT）`,
      `估計頭獎：${formatHKD(upcoming.estimatedFirstPrize)}（${formatHKDWan(upcoming.estimatedFirstPrize)}）`,
    ]
    if (config.includeAstraPicks) {
      lines.push(`ASTRA 6.3：${astraMain?.length ? fmtSet(astraMain, astraExtra) : '待執行分析'}`)
    }
    if (config.includeMetaphysicsPicks && metaMain?.length) {
      lines.push(`玄學參考：${fmtSet(metaMain, metaExtra)}`)
    }
    lines.push('※ 僅供數據視覺化與研究參考')
    return lines.join('\n')
  }

  const lines = [
    `🔮 【Mark Six Oracle · HKJC 官方頭獎情報】`,
    `${badge}`,
    ``,
    `📅 下期攪珠：${upcoming.date}（${getWeekdayZh(upcoming.date)}）${upcoming.time} HKT`,
    `⏰ 截止投注：${upcoming.stopSellingTime || '21:15'} HKT`,
    `🎫 攪珠期數：${upcoming.id}${upcoming.snowballName ? `｜${upcoming.snowballName}` : ''}`,
    `💰 估計頭獎基金：${formatHKD(upcoming.estimatedFirstPrize)}（約 ${formatHKDWan(upcoming.estimatedFirstPrize)}）`,
    ...(upcoming.jackpotAmount ? [`🏆 金多寶 / 多寶：${formatHKD(upcoming.jackpotAmount)}`] : []),
    ...(upcoming.turnover ? [`📈 暫時總投注額：${formatHKD(upcoming.turnover)}`] : []),
    `🎯 提醒門檻：${formatHKDWan(config.threshold)}（${meets ? '已達標 ✅' : '未達門檻'}）`,
  ]

  if (config.includeAstraPicks) {
    lines.push(
      ``,
      `🤖 ASTRA 6.3 模擬推薦：`,
      astraMain?.length ? `   ${fmtSet(astraMain, astraExtra)}` : `   尚未生成本期預測（可至 ASTRA 6.3 分頁執行）`
    )
  }
  if (config.includeMetaphysicsPicks && metaMain?.length) {
    lines.push(``, `🧭 五行玄學推薦組合：`, `   ${fmtSet(metaMain, metaExtra)}`)
  }

  lines.push(
    ``,
    `⚠️ 免責聲明：六合彩為完全隨機數學事件，以上 AI 與玄學數據僅供娛樂與回測研究參考。`
  )
  return lines.join('\n')
}

export async function sendTelegramTestPing(
  config: TelegramConfig,
  message: string
): Promise<{ ok: boolean; detail: string }> {
  // Option 1: Custom webhook/proxy endpoint (recommended for browser safety & CORS)
  if (config.webhookUrl.trim()) {
    const res = await fetch(config.webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: message,
        chat_id: config.localChatId.trim() || undefined,
        source: 'mark-six-oracle-test',
        timestamp: new Date().toISOString(),
      }),
    })
    if (!res.ok) {
      throw new Error(`Webhook 回傳 HTTP ${res.status}`)
    }
    return { ok: true, detail: `已成功傳送測試訊息至自訂 Webhook（HTTP ${res.status}）。` }
  }

  // Option 2: Direct browser call to Telegram Bot API using user-supplied temporary token
  if (config.localBotToken.trim() && config.localChatId.trim()) {
    const endpoint = `https://api.telegram.org/bot${encodeURIComponent(config.localBotToken.trim())}/sendMessage`
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: config.localChatId.trim(),
        text: message,
        disable_web_page_preview: true,
      }),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string }
    if (!res.ok || !data.ok) {
      throw new Error(data.description || `Telegram API 回傳 HTTP ${res.status}`)
    }
    return { ok: true, detail: '已成功透過 Telegram Bot API 發送測試通知！請查看你的 Telegram 對話。' }
  }

  throw new Error('請填寫「自訂 Webhook URL」，或同時填寫「測試用 Bot Token」及「Chat ID」。')
}

export const GITHUB_SECRETS_GUIDE = `# GitHub Repository Secrets 設定清單
1. 前往 GitHub 專案：Settings → Secrets and variables → Actions → New repository secret
2. 新增以下 Secrets：
   - TELEGRAM_BOT_TOKEN  (向 @BotFather 申請的 Bot Token)
   - TELEGRAM_CHAT_ID    (你的個人或群組 Chat ID，可用 @userinfobot 查詢)
   - JACKPOT_THRESHOLD   (選填，預設 30000000，即 HK$3,000 萬)
3. 確認 Actions 權限：Settings → Actions → General → Workflow permissions 選擇 "Read and write permissions"
4. 手動測試：前往 Actions → "Weekly Mark Six Update & Jackpot Alert" → Run workflow`
