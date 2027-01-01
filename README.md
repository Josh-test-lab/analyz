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

## 部署

Cloudflare Pages 連接本 repo，推送到 `main` 後自動部署。沒有建置指令，輸出資料夾為 `public`。

## 第三方程式

| 名稱 | 版本 | 授權 | 用途 |
|---|---|---|---|
| [SunCalc](https://github.com/mourner/suncalc) | 2.1.4 | BSD-2-Clause | 計算日月位置、月相與日出日落 |
