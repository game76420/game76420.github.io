# 第五輪證據深挖：palette 真找（25 槽 / Suggested Palettes）

日期：2027-01-01。範圍：只查證據、不改 `src/`。來源：DLL 偽 C
`engine_project.dll.c`（下稱 dll.c，行號為該檔行號）、GUI exe
`Vector Magic.exe` 靜態反組譯（未執行，VA 為 ImageBase 0x140000000）、
既有 `audit4-dll-functions.md`、`residual-seg-palette.md`、
`writer-part-palette-gui.md`、`gui-pages-basic/advanced.md`，對照現行
`src/engine.cpp` `findPaletteAuto/findPaletteK` 與 `src/main_win32.cpp`
建議清單產生處。每項標 **確定 / 推定 / 查不到**。

## 0. 結論先行（含對 audit4 的更正）

1. **25 槽不是「找 25 組」**（確定）：三層各有一個 25 容量、**以色數 k
   為索引**的陣列（槽號 = k，0..24）。常規真找只填 k=2..12；k=13..24
   只在 GUI「Add Additional Palette」逐一追加時填；槽 0、1 永遠不填
   （k=1 無候選、k=0 無意義）。audit4「palette 候選 25 槽逐 k 真找」
   應更正為「25 槽容量、逐 k 真找 2..12（可延伸至 24）」。
2. **score 有兩種語意**（確定）：真找當下是懲罰分數
   `log10(T+1)+(k-2)*cost_per_color`；但 `VmController::findPalettes`
   在範圍**恰為 2..12** 時，會把 controller 側 scores 全面覆寫成
   推薦標記（選中 0.0 / flexible 時 argmin 0.75 / 其餘 1.0）。
   GUI 箭頭只看覆寫後的標記：`score < 0.5` 顯示雙箭頭、其餘空圖；
   單箭頭 pixmap（play.png）已載入但 updateView 不使用，屬死碼
   （確定，見 §5）。所以 flexible 的 0.75 argmin **不會**顯示箭頭。
3. **清單不排序**（確定）：GUI 列序 = k 升冪（2,3,…,12，追加 13…），
   score 只決定箭頭、不決定列序。現行我方「前 k 色截斷」清單在列序
   外觀上偶然相同，但每列顏色、score、箭頭、追加行為全錯（§7）。
4. **basic 與 advanced 共用同一 Suggested Palettes 清單**（確定）；
   差異在入口與生成控制：basic 由 Color Mode 選擇決定是否進清單頁；
   advanced 另有 Palette Generation（色數/敏感度/AA/Auto-Update），
   其重算多為**單 k** 真找（`findPalettes(k,k)`），不重跑 2..12、
   不覆寫推薦標記（§6）。
5. 引擎 API 規格見 §8：候選清單應回傳 25 槽平行結構
   （colors / score / valid + mode/numColors/argmin），GUI 只做
   列序呈現與箭頭判定，不自行截斷或重算。

## 1. 三層 25 槽結構

### 1.1 PaletteFinder 層（引擎內部，確定）

`PaletteFinder` 建構（dll.c:50828-50880）：

- `+0` int = 2（BoundaryMask level，非色數）、`+4` float
  `cost_per_color` 建構預設 0.3f（preset 載入後全組 0.15，確定，
  presets.md）、`+8` `use_16_hist_bins`=1、`+12`
  `use_26_connected_peaks`=1。
- `+16` 指標 → `Array<Palette,1>` 資料，`+24` int 容量 = **25**；
  逐一建構 25 個 `Palette`，每個 **96 bytes**（步距 96，
  getPalette/setPalette 以 `96*index` 存取，dll.c:48553/48600，
  索引越界走 array.h assert）。
- `+32` ColorHistogram、`+112` 目前 Palette 指標（CoreEngine+152）、
  `+120/+124/+128` W/H/像素數、`+132` histogram-done bool、
  `+136` 起 62 個 double 特徵向量。

`Palette`（96B，ctor dll.c:19042、operator= dll.c:19058、
writeTo dll.c:19609、computeCost dll.c:48834）：

| offset | 型別 | 語意 | 判定 |
|---|---|---|---|
| +0 / +8 | ptr / int | 顏色陣列（每色 4×float RGBA 序，16B）/ numColors | 確定 |
| +16 / +24 | ptr / int | 每色 cluster 累積權重 double 陣列 / 個數（findOptimal 特徵 f51..f61 來源） | 確定 |
| +32..+79 | std::map | 顏色→索引 map（buildMapFromCurrentPalette 等用） | 確定 |
| +80 | float | **score** = logCost + penalty（writeTo 帶 score 旗標時印此欄） | 確定 |
| +84 | float | **logCost** = `(float)log10((float)T + 1.0f)`，T 為全像素成本 float 總和 | 確定 |
| +88 | float | **penalty** = `(float)(numColors-2) * cost_per_color` | 確定 |
| +92..95 | — | padding（operator= 只複製至 +88 dword） | 推定 |

**Palette 本身沒有 valid 欄位**（確定）：未填槽的 numColors=0、
score/logCost/penalty=0。valid 是 controller 層的概念（§1.2）。
audit4「每槽 score/valid」把兩層混在一起，應拆開。

### 1.2 VmController 層（公開 API 側，確定）

`resetVmController`（dll.c:92847-92974）建立三組平行陣列，皆 25 槽、
槽號 = k：

| controller offset | 型別 | 初始值 |
|---|---|---|
| +432 | `vector<vector<VmColor>>`（每槽 24B vector） | 25 個空 vector |
| +456 | `vector<float>` scores | 25 個 **1e10f**（bits 0x501502f9，哨兵大值） |
| +480/+488 | size=25 / `bool*` valid（自訂 Array<bool> 式） | 25 個 0 |

`fetchPalette(k)`（dll.c:93056-93141）：把 PaletteFinder 槽 k 複製進
controller：顏色逐色通道反序（shuffle 27，引擎內序↔VmColor 序）、
`scores[k] = Palette.score(+80)`、`valid[k] = 1`。注意 fetch 只複製
顏色與 score，**不複製 logCost/penalty/clusterWeights**——公開 API
拿不到這三者（確定）。

`getPaletteColor(numColors, index, VmColor&, float& score)`
（dll.c:88073-88110，exe import 簽名
`_ZN12VmController15getPaletteColorEiiR7VmColorRf`）：

- `!valid[numColors]` → 回 1（失敗），不寫輸出。
- 要求 `0 <= index < numColors`（直接用槽號當色數上限，不查 vector
  實際長度；槽 k 恆有 k 色是呼叫端不變量），否則回 1。
- 成功回 0，寫顏色與 `scores[numColors]`（每色呼叫都回同一 score）。

即 GUI 取清單的唯一通道是逐 (k, i) 呼叫 getPaletteColor，靠回傳碼
判斷該槽是否已算（確定）。

### 1.3 GUI settings 層（推定為主）

GUI `VectorizationSettings` 內含 palette list（meta 方法
`clearPaletteList / setPaletteListColor(num_colors, index, color,
score) / setPaletteFromList / addPalette`，writer-part-palette-gui
§5 確定存在）。`CustomPaletteListWidget::updateView`
（0x1400139a0）讀 settings 內層物件 `+0xc0`（每列顏色）、`+0xc8`
（numPalettes 計數）、`+0xd0`（每列 score float 陣列）：

- 列以 k 升冪呈現，第 r 列（0-based）顯示 k=r+2 色（色票數逐列
  +1，內迴圈上限隨列號增加，0x140013a68-13c04 確定）。
- `numPalettes` 語意為「已填最大 k」（初始 12、列數 11 = k2..12）：
  由 addPalette 算術反推（§5），**推定**；其初始寫入點與
  setPaletteListColor 的內部索引偏移（entry[k-1] / score[k-2]）
  未逐指令坐實，**查不到**，實作時不要照抄偏移、只照列序語意。

## 2. 單 k 真找：PaletteFinder::findPalette(k)

dll.c:52970-53080，確定：

1. 若 `+132` histogram-done 為假：initializeDimensions +
   `doHistogram`（16/8 bins、AA 時 edge weight、findPeaks），
   置 done=1。**同一次 findPalettes 內 histogram 只算一次**，
   k 間共用 peaks。
2. `doKMeans(k)`（initializeK 前 k peaks、不足 PRNG 填、assignK/
   mean 迭代，細節見 residual-seg-palette 項目 4，我方 findPaletteK
   已對齊）。
3. `computeCost` 寫目前 Palette 的 score/logCost/penalty（§1.1）。
4. 顏色逐通道量化到 8-bit 格：`byte = (int)(c*255+0.5)` 再除回
   255（就地改目前 Palette，確定）。故槽內顏色是量化後值，
   score 是量化**前**中心算的。
5. `palettes[k] = 目前 Palette`（operator= 深複製顏色、
   clusterWeights、map、三個 float）。回 0；取消經 progress
   callback 擲例外中斷，不回錯誤碼。

`PaletteFinder::clear`（dll.c:48519）只清 histogram-done 旗標，
**不清 25 槽**（確定）：舊槽顏色/score 保留，直到同 k 重找覆寫。

## 3. 兩條 findPalettes 路徑（關係）

### 3.1 PaletteFinder::findPalettes（內部，classify 用，確定）

dll.c:53094-53241。固定迴圈 k=2..12 逐一 `findPalette(k)`，
每 k 後 triggerProgress。之後若輸出字串指標非 null：

- `findOptimalNumColors` 以槽 2..12 的 score/logCost/
  clusterWeights 建 62 特徵、決策樹輸出模式字串 "2".."9"/"13"
  （residual-seg-palette 項目 4，我方 classifyPaletteMode 已對齊；
  樹不輸出 "10"/"11"/"12"）。
- 解析字串為 ImageClassification（+72 paletteMode、+76 numColors；
  映射 "2"→mode0/num2、"3".."12"→mode1/num 自身、"13"→mode2/
  num12，初始化 dll.c:59658-59882 確定）。
- **mode <= 1 時**把 finder 槽 2..12 的 score 覆寫：選中 k 者 0.0f、
  其餘 1.0f。mode=2（"13"）保留原始懲罰分數（確定）。
- 模式字串回傳給呼叫端（ParameterClassifier::classifyImage
  dll.c:60476，再解析進正式 classification）。

此路徑**不 fetch 到 controller**：classify 後 controller 的
valid/list/scores 不變（確定，classifyImage dll.c:92028 無 fetch）。
GUI 之後要清單仍須呼叫 controller findPalettes，會重跑各 k
（histogram 已 clear、重算；PRNG 狀態延續，顏色可能與 classify
當下微差——屬原版行為，推定影響僅 PRNG 填色/空 cluster 時）。

### 3.2 VmController::findPalettes(settings, minK, maxK)（公開，確定）

dll.c:93148-93408，exe import 簽名
`_ZN12VmController12findPalettesERK23VmVectorizationSettingsii`：

1. initializeTask(4)、populateSettings（依 basic/advanced 寫
   anti-aliased 旗標、敏感度旗標等，見 §6）。
2. `maxK = max(minK, maxK)`（不 clamp 上限；傳入 >24 會越界寫
   valid/scores，屬呼叫端責任，GUI 只傳 ≤24）。
   範圍對 (minK, maxK) 存 CoreEngine+9992。
3. `needsToFindPalettes`（dll.c:90160）：先比 tokenForPalette
   （含 anti-aliased 二值、flattenMode、flattenColor、sens；
   **不含色數/detail/paletteMode/palette 內容**，audit3-partA
   #43-49 確定）；token 不同 → 需要找。token 相同時再查
   valid[minK..maxK] 是否全真，全真 → 不需要找（直接跳到收尾，
   清單與 scores 維持原樣，**不重覆寫推薦標記**）。
4. 需要找時：PaletteFinder::clear（只清 histogram 旗標）、
   ensureFlattened、downsampled pixels、edge update；
   逐 k=minK..maxK：`valid[k]` 已真者**跳過**（不重算、不
   re-fetch），未真者 `findPalette(k)` + `fetchPalette(k)`。
   取消旗標每 k 前檢查。
5. **推薦標記覆寫**：僅當範圍恰為 (2,12) 時執行（§4）。
6. 收尾：progress=100；未取消回 0 並保存 settings 快照，
   取消回 2 並清 token（下次必重找）。

關鍵後果（確定）：

- 改色數/模式不失效快取；改 sens/flatten/AA 才失效（token 變，
  但 valid 仍真者仍跳過——token 變只觸發進入迴圈，逐 k 仍看
  valid；除非 resetVmController 清 valid。換圖走 reset，
  valid 全清、scores 回 1e10）。
  註：token 變但 valid 全真時實際不重算任何 k，是原版行為。
- 單 k 呼叫 `findPalettes(k,k)` 只填一槽、score 為原始懲罰分數。
- 追加呼叫 `findPalettes(12,13)` 時 k=12 已 valid 跳過、只算 13；
  範圍非 (2,12)，不覆寫標記，新槽 score 為原始懲罰分數
  （通常 >0.5，無箭頭）。

## 4. 推薦標記覆寫（恰 2..12 時，確定）

dll.c:93305-93394。先 `findOptimalNumColors` + 解析 mode/numColors，
再對 **controller scores[2..24]**（迴圈至 vector size 25，非只
2..12）逐一處理：

```
argmin = 2; best = scores[2]          # 原始懲罰分數
for k in 2..24:
    if scores[k] < best: best = scores[k]; argmin = k   # 首個最小勝
    scores[k] = 1.0f
if mode == 2:                          # flexible ("13")
    scores[argmin] = 0.75f
else:                                  # mode 0 two / 1 fixed
    if numColors < 25: scores[numColors] = 0.0f
```

注意（皆確定）：

- argmin 在 k=2..24 上取，含未填槽的 1e10 哨兵與追加槽的原始
  分數；正常 2..12 剛填完時 argmin 落在 2..12（原始分數恆
  <<1e10），但若先追加過 13..24 再重跑 2..12，argmin 可能落在
  追加槽。覆寫同時把 13..24 的原始分數洗成 1.0。
- 槽 0、1 不覆寫，保留 1e10（或舊值）。
- mode<=1 時 argmin 計算結果不用（只用決策樹 numColors）；
  mode=2 時決策樹 numColors=12 不用，只用 argmin 標 0.75。
- 與 finder 層覆寫（§3.1）不同：controller 版 mode=2 也覆寫
  （0.75/1.0），finder 版 mode=2 保留原始分數。GUI 看到的是
  controller 版。
- 我方現行 findPaletteAuto 在 mode=13 時以 argmin(score) 選
  k 繼續分割（engine.cpp:531-535 自標產品決策）：原版 flexible
  語意是**不固定 palette**（每形狀獨立估色），argmin 只供
  0.75 標記、不用於選色分割。此為已知偏離，勿把 argmin 選 k
  當原版證據。

## 5. GUI 取用、排序、箭頭、追加（確定為主）

- **取用**：任務完成後 GUI 逐 k/i 以 getPaletteColor 取色與
  score，經 setPaletteListColor 存入 settings 清單（呼叫鏈的
  逐指令追蹤未做，**推定**；但 getPaletteColor 是唯一公開通道，
  且 setPaletteListColor 簽名含 num_colors/index/color/score，
  對應關係確定）。
- **排序**：無排序。列序 k 升冪，單擊列即套用為 Custom Palette
  （selectedSet→setPaletteFromList），雙擊前進精靈
  （writer-part-palette-gui §4.2 確定）。
- **箭頭**（updateView 0x140013c18-13ce3，本輪新坐實）：
  逐列比較 `score < 0.5f`（常數 float @0x1400b87c0 = 0.5，
  comiss + ja）：真 → 雙箭頭 pixmap（2rightarrow.png，欄位
  widget+0x120）；假 → 空 pixmap（widget+0xf0）。單箭頭
  play.png 欄位（widget+0x108）只在 ctor 載入、dtor 釋放，
  全 exe 無其他引用——**死碼**（確定）。故實際只有
  「雙箭頭（決策樹選中，score=0）/ 無箭頭」兩態；
  flexible 的 0.75、其餘 1.0、追加槽原始分數（>0.5 時）
  皆無箭頭。help 的單/雙箭頭敘述與實作不符，以實作為準。
- **Add Additional Palette**（0x140013770，本輪新坐實）：
  `numPalettes <= 23` 才啟用；呼叫任務啟動器 0x1400394e0，
  參數 minK=numPalettes、maxK=numPalettes+1（初始即 12..13，
  只新算 13）、完成後下一頁參數 11（writer 報告的「參數 11」
  即此頁面/狀態碼，**推定**為 palette selection 頁 id）；
  按下後按鈕停用，算完恢復，numPalettes 達 24 後保持停用
  （updateView 0x140013c04-13c12 以 numPalettes==24 停用）。
  新增後捲到底（writer §4.2 確定）。上限即 k=24，與 25 槽
  容量（槽 0..24、可用 2..24 共 23 列）吻合。
- **初始清單**：進 basic Custom 頁的任務啟動（0x140039130）
  以 minK=2、maxK=12 呼叫同一啟動器（確定）；classify 任務
  （0x140039450，dispatch type 1）亦帶 (2,12) 參數但走
  classifyImage，不填 controller 清單（§3.1）。

## 6. basic 選色 vs advanced 建議清單（確定）

| 面向 | basic | advanced |
|---|---|---|
| 入口 | Color Mode 三選：Two（mode0）/ Custom（mode1）/ Unlimited（mode2）；選 Custom 才進 Palette Selection 頁看清單 | Color Mode radio 二選：Pick the Colors（mode1）/ Flexible Colors（mode2）；無 Two（以色數=2 代替） |
| 清單 | Suggested Palettes（上 Custom、下清單+Add Additional+雙擊說明） | Sidebar 群組 1 Suggested Palettes、2 Custom Palette，同一清單控件（gui-pages-advanced §3） |
| 生成控制 | 無；進頁即 findPalettes(2,12) | 群組 5 Palette Generation：Number of Colors、Color Sensitivity Low/Med/High、Use AA Engine、Auto-Update Palette；另有 Compare/Revert（群組 4） |
| 重算範圍 | 追加時 (numPal, numPal+1) | advUpdatePalette（0x140046150）：mode1 且色數=0（自動）→ (2,12)；mode1 且色數>0 → **單 k (k,k)**；mode0 → (2,2)；mode2 → 不找 palette、走 flexible 分割任務（0x140039590） |
| 敏感度語意 | 不適用（preset 旗標 1,1） | sens 值序 Low=2/Med=1/High=0；populateSettings 寫 PaletteFinder+8/+12 旗標：Low→(use16=0,use26=1)、Med→(1,1)、High→(1,0)（dll.c:89210-89222 確定）。**不是 cost_per_color**；cost 恆 preset 0.15 |
| AA 旗標 | basic 依 imageType==logo_aa 決定 anti-aliased（token 同） | adv_use_palette_aa 直接寫 shared anti-aliased（dll.c:89209） |
| 標記覆寫 | (2,12) 觸發，箭頭顯示決策樹選中列 | 單 k 重算不觸發覆寫；清單既有標記保留，新算槽 score 為原始分數 |

我方現行敏感度→costPerColor 三檔（main_win32.cpp readSettings）
與 cluster 未勾 cost×0.5 皆自創（audit3-partB B039/B040 已標
推定），本輪證據確認應改為 use16/use26 旗標組合；引擎
findPaletteK 已支援兩旗標（engine.cpp histogramPeaks 參數），
只差 GUI 接法與快取失效語意。

## 7. 對照我方現行實作

### 7.1 引擎 findPaletteAuto / findPaletteK（engine.cpp:264-544）

一致（確定）：k=2..12 逐 k 真找、peaks 共用、score/logCost/
penalty 公式、62 特徵、決策樹輸出 2..9/13、量化方式。
差異：

1. **候選不保留**：findPaletteAuto 只回選中一組顏色，其餘 10 組
   候選與 score/valid/mode/argmin 全丟棄。GUI 無從呈現真清單，
   只能截斷偽造（§7.2）。此為本主題主要缺口。
2. **mode=13 下游**：我方 argmin 選 k 分割；原版 flexible 不固定
   palette、argmin 只標 0.75（§4）。autoColors 路徑選色語意偏離。
3. **單 k 路徑**：findPalette(maxColors) 每次重算 histogram+
   peaks，無 valid 快取、無 token；colors 上限 clamp 24
   （vectorize 呼叫處）與原版槽容量吻合，但 k=1 我方允許、
   原版清單無 k=1（advanced 色數列下限 2，確定）。
4. **精度**：我方 score/logCost/penalty 為 double，原版 float
   （audit3 已標一致（精度））；標記覆寫後 GUI 只比 0.5，
   精度差不影響箭頭，但 argmin tie 可能不同。
5. **PRNG/快取**：我方 globalPrng 跨呼叫延續與原版同；但我方
   每次 vectorize 重跑 2..12，原版 valid 跳過。結果差異僅在
   PRNG 填色情境，屬效能/一致性議題非正確性。

### 7.2 GUI 簡化清單（main_win32.cpp:354-365, 466-475）

現行 `syncPaletteFromResult` 以目前 palette 前 k 色截斷組成
2..13 色各一組；`paletteAddAdditional` 循環複製顏色湊新列；
無 score、無箭頭繪製（paint 清單段無箭頭）、單擊只選列不套用
（applyPaletteListEntry 由雙擊觸發，與原版單擊套用/雙擊前進
相反，writer §4.2）。與原版差異：

- 每列顏色應為該 k 的獨立 k-means 結果，非同一 palette 截斷；
  截斷列的色數雖同、顏色組成全錯，套用後分割結果與原版不同。
- 列數應為 k=2..12 共 11 列（追加至 24 共 23 列）；我方
  2..13 共 12 列且受目前色數限制（palette 小於 13 色時列更少）。
- 推薦列（決策樹選中）應有雙箭頭且通常為預選/預套用對象；
  我方無標記，使用者無從知道建議色數。
- Add Additional 應真算 k=13,14,…；我方循環複製產生重複色列。

## 8. 引擎 API 規格（建議，依證據設計）

目標：一次真找、候選全保留，GUI 只呈現。對應原版三層但收斂為
單一回傳結構（不照抄 controller 全域狀態；快取由 GUI/引擎
持有者決定，見 §8.3）。

### 8.1 結構

```cpp
// engine.h 新增（規格，非本輪實作）
struct PaletteCandidate {
    int k = 0;                    // 槽號 = 色數，2..24
    bool valid = false;           // 已真找（原版 valid[k]）
    std::vector<Color> colors;    // k 色，量化後（原版槽顏色）
    float score = 1e10f;          // 覆寫後標記或原始懲罰分數（見下）
    float rawScore = 1e10f;       // 原始懲罰分數（原版公開 API 拿不到；
                                  // 保留供 argmin/除錯，GUI 不顯示）
    float logCost = 0, penalty = 0; // 同上，內部用
};
struct PaletteSearchResult {
    PaletteCandidate slots[25];   // 索引 = k；0,1 永遠 invalid
    int paletteMode = 1;          // 0 two / 1 fixed / 2 flexible
    int numColors = 2;            // 決策樹選中 k（mode2 時為 12）
    int argminK = -1;             // 原始分數 argmin（mode2 標記用）
    bool recommendedValid = false;// 是否已做 (2,12) 標記覆寫
};
```

score 語意約定（確定對齊原版）：`findPalettes(2,12)` 後
slots[k].score 為標記（選中 0 / flexible argmin 0.75 / 其餘
2..24 為 1.0）；單 k 或追加後該槽 score = rawScore；
未填槽 score = 1e10。GUI 箭頭判定只用 `valid && score < 0.5f`。

### 8.2 函式

```cpp
// 對應 VmController::findPalettes(settings, minK, maxK)
// 只真找 [minK,maxK] 內 invalid 槽；範圍恰 (2,12) 時做決策樹 +
// 標記覆寫。minK/maxK 由呼叫端保證 2<=minK<=maxK<=24
//（原版不 clamp，我方入口 clamp 並標偏離）。
PaletteSearchResult findPalettes(const Image& img, const Settings& st,
                                 int minK, int maxK,
                                 PaletteSearchResult* cache /*可空*/,
                                 const ProgressFn& progress = nullptr);
```

- Settings 需補：`paletteMode` 三態取代 autoColors bool、
  `sens` 三值（映射 use16/use26，§6）、`advNumColors`
  （0=自動）。token 失效欄位：antiAliased、flattenMode/Color、
  sens（§3.2）；cache 命中且範圍全 valid 時直接回 cache。
- vectorize auto 路徑改用 findPalettes(2,12) 結果：mode<=1 用
  slots[numColors] 分割；mode=2 走 flexible（現行無此路徑，
  過渡期維持 argmin 選 k 並明示偏離，勿宣稱對齊）。
- 單 k（advanced 色數、two colors）用 findPalettes(k,k)，
  不觸發覆寫、不動既有標記。

### 8.3 GUI 接法

1. 進 basic Custom 頁 / advanced 首次需要清單時：
   `findPalettes(2,12)`（背景執行緒、進度/取消同現行 WorkJob），
   結果存 `g_palSearch`，清單列 = slots[2..12]（valid 者），
   列序 k 升冪不排序；score<0.5 列繪雙箭頭（自製圖形，
   不用原廠 pixmap）。
2. 單擊列：套用該列 colors 為 Custom Palette（覆寫警告同現行
   applyPaletteListEntry 的確認框）；雙擊：套用後前進精靈。
   初始預選 = score 最小列（標記 0 者；flexible 時無 0，
   預選 argminK 列但無箭頭，**推定**——原版初始選中列未坐實）。
3. Add Additional：numPal = 目前最大 valid k；若 <24 呼叫
   `findPalettes(numPal, numPal+1)` 只新算一槽， append 列、
   捲到底；達 24 停用按鈕。執行中停用按鈕。
4. advanced Generation 變更：sens/AA 變更使 cache 失效
   （valid 全清、重跑當前範圍）；色數變更只 findPalettes(k,k)
   並套用該槽；Auto-Update 關閉時延後至手動觸發（觸發方式
   原版查不到，維持現行行為並標推定）。
5. 刪除 syncPaletteFromResult 的截斷清單與
   paletteAddAdditional 的循環複製；sync 改為由
   PaletteSearchResult 填列。Custom Palette 編輯（add/delete/
   滴管）不動清單與 score，僅清列選中高亮（writer §4.2）。

## 9. 查不到 / 未證實清單

- GUI settings 清單內部索引偏移與 numPalettes 初始寫入點
  （§1.3，推定 12）；任務完成後逐 k 取色的呼叫鏈未逐指令追。
- 初始預選列（是否自動套用決策樹選中列進 Custom Palette）：
  writer 報告未坐實，本輪未追 setPaletteFromList 呼叫端。
- 完成後頁面參數 11/17/26 的確切語意（推定頁面/狀態 id）。
- flexible 分割本體（mode2 下游）不在本主題範圍；
  argmin 0.75 標記之後 GUI 是否有其他用途，查不到。
- 決策樹閾值訓練理由（residual 已標查不到，本輪不重複）。
- getPaletteColor 通道反序的確切序（shuffle 27 確定，
  VmColor 欄位序推定 RGBA↔ABGR 互換，實作時以現行 Color
  序為準、不需照抄）。
