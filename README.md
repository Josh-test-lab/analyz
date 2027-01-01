# Analyz 服務

`analyz.pages.dev` 的原始碼：用一條街呈現各項服務，以及目前能不能使用。

- 同一個網站的服務是同一座大樓的樓層，獨立服務是房子；窗戶顏色代表狀態。
- 有關聯的服務用訊號線連接，設定在 `public/wires.js` 的 `LINKS`。
- 太陽、月亮與光影依台灣目前的時間變化，全部在瀏覽器計算。

純靜態網站，不使用 Pages Functions，也不從網頁呼叫任何 Worker。

## 本機預覽與測試

需要 Node 24，不用安裝套件。

```powershell
node scripts/preview_server.mjs
```

開啟 <http://localhost:4180>，下方工具列可以切換狀態與時間（假資料，不會上線）。

```powershell
node --test tests/*.test.mjs
```

## 狀態檢查

`.github/workflows/check.yml` 約每 30 分鐘執行 `scripts/check_services.mjs`，把結果寫到 `status` 分支的 `status.json`，網頁再直接讀取。停班課的兩項約每小時檢查一次。

需要在 repo 的 Settings → Secrets and variables → Actions 設定：

| 名稱 | 內容 |
|---|---|
| `HARVEST_STATUS_URL` | Harvest 的狀態網址 |
| `CLOSURE_BACKUP_URL` | 停班課備援 API 網址 |
| `COUNTER_URL` | 瀏覽計數器網址（只會檢查首頁） |

沒有設定的項目會顯示「狀態未更新」。執行紀錄是公開的，程式只輸出服務代號與狀態。

## 部署

Cloudflare Pages 連接本 repo，推送到 `main` 後自動部署。沒有建置指令，輸出資料夾為 `public`。

## 第三方程式

| 名稱 | 版本 | 授權 | 用途 |
|---|---|---|---|
| [SunCalc](https://github.com/mourner/suncalc) | 2.1.4 | BSD-2-Clause | 計算日月位置、月相與日出日落 |
