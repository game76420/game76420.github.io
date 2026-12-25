雷曼超人 RAYMAN（1995 DOS demo）HTML 重製 — 第九輪
====================================================

【開啟方式】
先把 zip 完整解壓縮，再雙擊 index.html 直接玩（file://，不用 server、不用選資料夾）。
不要在壓縮檔內直接點開，瀏覽器會找不到 css/js/image/sound 資料夾內的檔案。

【內容】
- index.html        遊戲本體（標題選單 start/options/credits、8 個 demo 關卡、暫停）
- viewer.html       HTML 資源提取器／讀取器（地圖、DES 精靈/動畫、VIGNET 背景、音效、文字、檔案清單；可匯出 PNG/JSON/WAV）
- css/              樣式（手機橫版/豎版版面）
- image/            VIGNET.DAT 解出的 13 張 PCX 背景圖 PNG
- sound/            SNDD8B.DAT 解出的 48 個音效 WAV（11025 Hz 8-bit mono）
- js/               遊戲/讀取器程式與靜態解析出的原版資料（data.js）
- ROUND9_REPORT.md  本輪報告（Game Boy 手機排版、說明文字移除、漢堡左上）
- ROUND1~8_REPORT.md 歷輪報告

【操作】（原版 README 證據）
方向鍵移動、Ctrl 跳（也可 Space/Z）、Alt 出拳（按住越久拳飛越遠，也可 C）、
X 做臉、Esc 暫停、Enter 選擇。空中放開跳再按跳 = 頭髮直升機緩降（50幀）；移動中按住 X 跑步、靜止 X 做臉；蹲下+跳+方向爬行；拳打紫色環抓環擺盪；藤蔓處按 ↑ 攀爬。
手機：Game Boy 式排版（豎版畫面上方、十字鍵左下、圓形按鈕右下；橫版十字鍵左、畫面置中、按鈕右），按鈕為圖示無文字，畫面無說明文字；旋轉不重載、不丟進度。
【設定】左上角 ☰ 漢堡按鈕：修改物理參數（15 項滑桿、回復預設）、無限命、跳關（8 關/上一關/下一關）。
此為額外功能、非原版選單；預設值為原版校準值，未調整時行為與原版一致，設定會保存。

【來源說明】
使用者提供的 Google Drive 檔案為 DOSBox 包裝的 Rayman 1995 PC demo
（README 明載：Dream Forest 一個可玩 demo + 其餘循環展示 demo）。
原版 exe 只做靜態分析、未執行。音樂為 CD 音軌、demo 檔案未包含，故無背景音樂（見報告）。
