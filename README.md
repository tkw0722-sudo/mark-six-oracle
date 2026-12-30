# Mark Six Oracle｜六合彩數據與玄學分析站

現代化、行動優先（Mobile-First）的香港六合彩攪珠追蹤、歷史統計視覺化、**ASTRA 6.3 影片分析預測回測**與**傳統五行玄學推算**儀表板。

> **免責聲明**：六合彩攪珠結果在數學上屬於完全獨立且隨機之機率事件。本站所有統計圖表、ASTRA 6.3 模擬預測與玄學分析僅供數據視覺化、娛樂及回測研究用途，不構成任何投注建議。

---

## 功能模組一覽

1. **每週頭獎提醒與 Telegram Bot 設定**
   - 顯示下期攪珠日期（HKT）、倒數計時與估計頭獎基金。
   - 當獎金超過預設門檻（預設 **HK\$30,000,000 / 3,000 萬**）自動顯示「**超過 3,000 萬！**」醒目標籤。
   - 可調整提醒門檻、預覽並複製 Telegram 通知訊息（可選附帶 ASTRA 6.3 與玄學組合），亦支援 Webhook 或本地測試 Token 發送 Ping。

2. **攪珠紀錄與歷史統計**
   - 可搜尋、分頁的歷史攪珠表（1–49 正碼 + 特別號碼），採用香港六合彩真實**紅波／藍波／綠波**樣式。
   - 內建 `近 30 期 / 近 100 期 / 全部期數` 切換，搭配 4 組 **Recharts** 圖表：開出頻率長條圖、總和走勢線圖、波色分布圓餅圖、單雙比／大小比。
   - 支援手動「**新增最新攪珠**」視窗與 **JSON 匯入／匯出**，新增後自動結算匹配的待開獎回測紀錄。

3. **ASTRA 6.3 預測引擎與回測追蹤**
   - 獨立 AI 工作區，支援貼上攪珠影片連結、輸入機組／落球觀察筆記，或上傳最多 6 張截圖讀取影格中繼資料。
   - 預設採用本地模擬轉接器，並透過 `src/services/astraClient.ts` 預留 Live API 介面。
   - **Self-Backtesting 準確度測試**：可一鍵鎖定預測至回測表，對比單期命中數、累計平均命中與隨機基準（期望值 `0.73` 字/期）。

4. **風水命理 / 玄學預測**
   - 依據開獎日期與時間（預設 **21:30 HKT**）計算**四柱干支（八字）**、**河圖尾數五行強弱與喜用神**（`1/6 水`、`2/7 火`、`3/8 木`、`4/9 金`、`5/0 土`）、**梅花易數卦象**與**九宮飛星**。
   - 可輸入個人出生年份進行生肖三合／六合／相沖提示，並展示 1–49 五行波色矩陣與推薦組合理由。

---

## 本機開發啟動

```bash
npm install
npm run dev
```

建置生產版本：

```bash
npm run build
npm run preview
```

---

## 設定 GitHub Pages 與每週自動更新（Telegram Bot）

專案已內建兩組 GitHub Actions 工作流程：
- `.github/workflows/deploy.yml`：推送至 `main` 後自動建置並部署至 **GitHub Pages**（`vite.config.ts` 已設定 `base: './'` 相對路徑）。
- `.github/workflows/weekly_update.yml`：逢星期二、四、六香港時間 **22:15 HKT**（`14:15 UTC`）自動執行 `scripts/update_marksix.mjs`，抓取最新數據更新 `public/data/marksix_history.json`，並在頭獎基金達標時發送 Telegram 警報。

### 步驟 1：建立 Telegram Bot 並取得 Chat ID
1. 在 Telegram 搜尋 **@BotFather**，傳送 `/newbot` 建立機器人，取得 `TELEGRAM_BOT_TOKEN`。
2. 傳送一則訊息給你的新 Bot（或將 Bot 加入群組）。
3. 透過 **@userinfobot** 或呼叫 `https://api.telegram.org/bot<TOKEN>/getUpdates` 查詢你的 `TELEGRAM_CHAT_ID`。

### 步驟 2：設定 GitHub Repository Secrets
前往 GitHub 專案頁面：**Settings → Secrets and variables → Actions → New repository secret**，新增以下項目：

| Secret 名稱 | 必填 | 說明 |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | 是 | @BotFather 提供的 Bot Token |
| `TELEGRAM_CHAT_ID` | 是 | 接收提醒的個人或群組 Chat ID |
| `JACKPOT_THRESHOLD` | 否 | 通知門檻金額（預設 `30000000`） |
| `MARKSIX_FEED_URL` | 否 | 自訂六合彩 JSON API 來源網址 |

### 步驟 3：啟用 Actions 寫入權限與 Pages
1. 前往 **Settings → Actions → General → Workflow permissions**，選擇 **Read and write permissions**（讓自動更新能提交 `marksix_history.json`）。
2. 前往 **Settings → Pages → Source**，選擇 **GitHub Actions**。
3. 你隨時可在 **Actions → Weekly Mark Six Update & Jackpot Alert** 點擊 **Run workflow** 手動測試排程。

---

## 串接真實 ASTRA 6.3 API 端點

系統所有 AI 呼叫邏輯皆封裝於 [`src/services/astraClient.ts`](src/services/astraClient.ts)。

1. 點擊網頁右上角 **設定（齒輪圖示）**。
2. 將 **ASTRA 6.3 API 轉接器** 切換至 **連接 Live API**。
3. 填入你的 `API Endpoint URL`、`API Key`（Bearer Token）及模型名稱（預設 `astra-6.3`）。
4. 你的端點將收到 `POST application/json` 請求，需回傳符合以下欄位的 JSON：

```json
{
  "analysisId": "ASTRA-20261231-001",
  "model": "ASTRA 6.3",
  "summary": "摘要說明...",
  "machineNote": "攪珠機 A 組 / 膠球套裝 #2",
  "predictedMain": [4, 12, 19, 27, 35, 44],
  "predictedExtra": 9,
  "observations": [
    {
      "category": "時序節奏",
      "title": "平均落球間隔 3.6 秒",
      "detail": "觀察細節...",
      "signal": "bullish"
    }
  ]
}
```

> 安全提醒：前端設定頁的 API Key 與本地測試用 Telegram Bot Token 僅用於個人開發測試。若公開部署，請務必透過後端代理或 Cloudflare Worker 轉發請求，避免金鑰外洩。

---

## 專案結構

```text
├── .github/workflows/
│   ├── deploy.yml              # GitHub Pages 自動部署
│   └── weekly_update.yml       # 每週二／四／六更新與 >30M Telegram 通知
├── public/data/
│   └── marksix_history.json    # 內建 60 期範例歷史 + 10 期回測種子資料
├── scripts/
│   └── update_marksix.mjs      # Node.js 資料更新與 Telegram Bot 發送腳本
└── src/
    ├── components/             # 4 大主分頁、球號元件、設定抽屜、頁首與頁尾
    ├── services/
    │   ├── astraClient.ts      # ASTRA 6.3 模組化轉接器與回測計算
    │   └── telegramClient.ts   # Telegram 訊息範本與測試發送服務
    ├── types/marksix.ts        # TypeScript 型別定義
    └── utils/
        ├── marksixConstants.ts # 官方紅／藍／綠波與河圖五行對應
        ├── metaphysics.ts      # 四柱干支、五行喜用神、梅花易數、九宮飛星
        └── stats.ts            # 頻率、冷熱號、遺漏、總和與 JSON 匯入驗證
```
