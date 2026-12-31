# 界限牌局（40+5 遞增卡牌對戰原型）

純前端靜態網頁版策略卡牌戰鬥原型，不需後端、不需 API Key、不依賴外部 CDN 或外部圖片，可直接推送到 GitHub 並部署於 GitHub Pages。

## 遊戲特色

- **40+5 牌組結構**：40 張主牌（16 攻擊 / 13 防禦 / 11 生命，總生命剛好 40 HP）＋ 5 張獨立特殊牌堆。
- **攻防分區數值遞增駐留**：攻擊區與防禦區各自計算門檻，新卡數值 ≤ 現有門檻時會自動破壞該區所有 ≥ 新卡的卡片並重置門檻（手牌會自動標示 `⚠ 重置門檻`）。
- **血線雙面刃特殊牌**：僅在受到對手傷害並首次跌破 80% / 60% / 40% / 20%（32 / 24 / 16 / 8 HP）時，對手隨機抽取受傷方 1 張特殊牌（免費打出、不佔每回合 2 張額度）。
- **無卡圖純數值高質感 UI**：深色桌面漸層風格、內嵌 SVG 圖示、統一右上角數值徽章、浮動飄字、受擊震動與 Web Audio API 合成音效。
- **雙平台 RWD**：電腦版右側固定對戰紀錄欄；手機版改為可收合底部紀錄抽屜與橫向滑動（`scroll-snap`）手牌列。
- **開場設定**：支援切換 AI 難度（`輕鬆` / `標準`）與規則測試開關（`攻擊卡當回合可攻` / `下回合才可攻`）。

## 規則速覽（V1.1 定案版）

1. **初始生命**：由主牌組中所有生命卡數值總和決定（本測試牌組 = `40 HP`，防呆限制總和必須 `> 0`）。
2. **回合流程**：起始手牌各 5 張，每回合開始抽 1 張，每回合最多打出 2 張主牌；特殊牌免費打出不佔額度。
3. **遞增駐留規則**：
   - 攻擊區與防禦區各自獨立，生命卡與特殊卡不受影響。
   - 後續打出的新卡必須「嚴格大於」場上現有同類卡。
   - 若新卡數值 `≤` 場上現有同類卡，會自動破壞所有數值 `≥` 新卡的同類卡並重置門檻。
   - 對手破壞高數值卡時，門檻自動退回場上剩餘最大數值。
4. **戰鬥判定**：
   - 只要對方場上有防禦卡，攻擊卡只能攻擊對方的防禦卡。
   - 攻擊 vs 攻擊：高攻破壞低攻並溢出傷害扣血；同值同歸於盡；低攻打高攻則攻擊者被破壞。
   - 攻擊 vs 防禦：攻擊力嚴格大於防禦值才能破壞防禦卡（溢傷不貫穿）；否則完全擋下（棘盾反傷除外）。
5. **特殊牌觸發**：
   - 僅限對手造成的傷害觸發；自傷不觸發。
   - 首次跌破 80% / 60% / 40% / 20% 時，對手從受傷方的 5 張特殊牌堆隨機抽 1 張（最多觸發 4 次，永遠保留 1 張未知變數；單次跨兩線則連抽 2 張）。

## 模組化架構（方便未來擴充後端 / PvP）

```text
src/
├── data/
│   └── deck.json              # 純 JSON 40+5 牌組資料與數值規則上限
├── engine/
│   ├── types.ts               # 核心領域型別定義
│   ├── deckValidator.ts       # 牌組驗證、血量計算、洗牌工具
│   ├── gameEngine.ts          # 純邏輯規則引擎（不操作 DOM，可直接搬移至後端）
│   └── aiPlayer.ts            # 輕鬆／標準 AI 決策模組
├── utils/
│   └── audio.ts               # Web Audio API 合成音效與靜音偏好
├── components/
│   ├── Icons.tsx              # 內嵌 SVG 圖示與標題標誌
│   ├── CardView.tsx           # 純數值漸層卡片元件
│   ├── HealthBar.tsx          # 含 80/60/40/20% ⚡ 燈號的血條
│   ├── BattleLog.tsx          # 電腦側欄／手機底部抽屜對戰紀錄
│   ├── FloatingFeedback.tsx   # 傷害／補血／擋下／特殊牌浮動飄字
│   ├── RulesDeckModal.tsx     # 規則與完整 40+5 牌組檢視視窗
│   ├── TitleScreen.tsx        # 開場設定頁
│   ├── GameBoard.tsx          # 主對戰桌面與互動流程
│   └── GameOverModal.tsx      # 勝負結算視窗
└── App.tsx                    # 狀態機串接
```

未來若要接入 Firebase / Supabase 儲存自訂牌組與戰績，或將規則引擎搬至 Node.js / Edge Functions 進行真人連線 PvP，只需直接重用 `src/data/deck.json` 與 `src/engine/` 內的純函式（支援注入自訂 `rng` 亂數產生器）。

## 本地開發

```bash
npm install
npm run dev
```

建置靜態產物：

```bash
npm run build
```

建置輸出會位於 `dist/` 目錄，且 `vite.config.ts` 已設定 `base: './'`，可直接部署於 GitHub Pages 子路徑。

## GitHub Pages 部署步驟

1. 將此專案推送到你的 GitHub 儲存庫（例如 `threshold-card-game`）。
2. 在專案根目錄建立 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build-and-deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install --legacy-peer-deps --no-audit --no-fund
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist
      - id: deployment
        uses: actions/deploy-pages@v4
```

3. 前往 GitHub 儲存庫的 **Settings → Pages**，將 **Source** 設為 **GitHub Actions**。
4. 推送至 `main` 分支後，等待 Action 完成即可透過 `https://<你的帳號>.github.io/<儲存庫名稱>/` 遊玩。
