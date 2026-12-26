# 《彈水阿給》第五十四輪熱修（沒辦法縮小＋玩起來卡卡的）

## 結論

使用者：「有人反映沒辦法縮小」、「玩起來卡卡的請優化效能」。
兩項皆已修正。Ledger **260 項全 PASS**（修正 8 項：HTML
適配 4／效能 4；其餘為逐項驗證，誠實分計）。AI 8 場隨機圖
全到結算（Kart03/Mine15/Patrit03/Village01/Ice11/Forest02/
Ocean11/Ice04，17.1–36.3s，第 20 秒 setTimeLeft(15) 加速
揭露）、JS 錯誤 0、404 為 0、file:// 解壓雙擊進遊戲到結算
正常、205 地圖。原版 exe/dll 只靜態分析未執行；不改規則、
不降畫質。空間同步與 GitHub 交主代理（fixed54_space 已備妥，
與 fixed54 逐檔一致；diff 僅 index.html、css/style.css、
js/engine.js、README.md）。

## 一、沒辦法縮小（證據 round54_evidence/ZOOM_PERF_EVIDENCE.md）

根因：手機雙指捏合被全畫面 `touch-action:none` 擋下
（scale 停在 1）；桌機舞台以 100vw/100dvh 撐滿，Ctrl+-
縮放被版面抵消（50%/100%/200% 物理寬皆 1066.7px）；
對話框開啟時還會攔截 Ctrl+-/Ctrl+滾輪。

修正：非控制表面 `touch-action:pinch-zoom`、搖桿/按鈕維持
`none`（第五十一輪防選取、第五十二輪暫停防誤觸不退化）；
viewport 明示允許縮放；瀏覽器縮放補償 `--zoom-comp` 使
Ctrl+- 真的縮小、Ctrl++ 放大、Ctrl+0 回復；縮放快捷鍵與
Ctrl+滾輪放行；視窗拖曳縮放照常跟隨。

量化：豎版雙指張開 scale=3.19、捏合縮回 1.00；搖桿+水球
多點方向/放球正常且不觸發縮放/選取；桌機舞台物理寬
100%=1440、50%=720、200%=2880、回復 1440；橫版結算
按鈕不裁切（第五十三輪迴歸）。

## 二、效能（同地圖 Village01、進遊戲後 12 秒量測）

根因：atlas pack 到達時逐幀建 Blob+objectURL（common 545
幀、extra 343 幀、charx 每隻 202 幀），背景包在遊戲中
切片搶主執行緒；update() 本身僅 0.34ms/次，非邏輯熱點。

修正：atlas 改索引登記、Blob URL 需求時才建；預解碼預算
10ms→4ms；AnimPlayer 影格快取、HUD 簽名零陣列配置；
paint containment + canvas 獨立合成層。

| 情境 | FPS 前→後 | 幀 p95 前→後 | longtask 前→後 |
|---|---|---|---|
| 桌機 1280x800 | 43.2→60.0 | 66.7→16.8ms | 48→0 個 |
| 豎版 390x844（CPU 節流 4x） | 11.3→48.7 | 183.3→33.4ms | 102→0 個 |
| 橫版 844x390（CPU 節流 4x） | 26.1→49.4 | 100→33.4ms | 51→2 個 |

截圖 `shots_round54/` 分開 8 張（01 捏合放大、02 捏合縮回、
03 豎版遊戲多點、04 橫版結算、05 桌機 100%、06 桌機縮小
50%、07 桌機結算、08 file:// 結算）。

## 打包

- 完整版 `bnb_all_in_one_rerun_round54.zip`（10,555,411 B，
  SHA-256 `13372053d39ac525f20fd0e141ac1233e616f045480edbe72841020cd7f5f885`，
  解壓雙擊 index.html，勿在壓縮檔內直接點開）
- 空間版 `fixed54_space.zip`（同 SHA，`fixed54_space/` 與
  fixed54 逐檔一致）
- 附屬包 `round54_extras.zip`（報告/清單/截圖/證據，SHA 見交付訊息）

## 未解

真實手機/FB 真機捏合縮放與 FPS 未測（headless+CPU 節流
模擬），請回報者更新後實測；手機捏合縮小下限為適配尺寸
（scale 1，瀏覽器行為），桌機 Ctrl+- 可更小；商店價格/
掉落公式/階級給點等伺服器資料、Blind/Waterproof、碰撞
40px 完整模型等既有未解不變，無證據不自創。
