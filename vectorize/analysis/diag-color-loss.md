# 診斷：彩色人物顏色流失（236x359）

原圖 `workspace/user/media_library/image/29e1815a-c15c-44b8-87c9-b0123e216f8a.png`
（RGBA，透明 38219px、半透明 2366px、不透明 44139px、不透明唯一色 23905）。

## 逐環定位

| 環 | 結果 | 判定 |
|---|---|---|
| 分類器 type/quality | LogoAA / quality=1（中） | 合理，非吃色點 |
| PaletteFinder peak/score | k=2..12 逐 k 真找，score=log10(T+1)+(k-2)*0.15，argmin k=4（raw 3.2974），k=12 raw 3.8185 | 公式照證據 |
| classifyPaletteMode 決策樹 | 輸出 13 → paletteMode=2（flexible）、numColors=12 | 確定（dll.c:59658 映射） |
| **下游選色（吃色點）** | 舊版 `findPaletteAuto` 在 mode=2 時以 **argmin 選 k=4** 固定調色盤分割，只剩透明+膚+髮+橘 4 色，黃飾邊（k>=11 才出現 #f5e981）、腮紅、漸層全被 snap 吃掉 | **錯誤** |
| Segmenter lambda | lambda_final=0.5，分割本身段身分獨立、不依 palette；snap 才把段色壓到 4 色 | 非主因 |

## 證據

- argmin 只供推薦標記 0.75，不用於選色分割（audit5-part-palette §4，dll.c:93305-93394）。
- flexible 語意：不固定 palette、每形狀獨立估色、色數不限（writer-part-palette-gui §4.2；populateSettings paletteMode>1 時 Shared+0=0，dll.c:89406-89410）。
- Segmenter::execute AA 非固定分支：overSeg → SubPixel → **不 snap** → flattenTo（segment-identity-evidence §1，dll.c L77674-77769）。
- flattenTo 在 paletteIndex<0 時先 generatePaletteFromSegments：段 id 升冪、colorF 量化 `(int)(float)(v*255+0.5)`、tryAddColorToMap 去重回填 paletteIndex（dll.c L66269-66338）。
- clusterColors 在 AA 非固定分支受 Shared+16 旗標控制；該旗標僅 advanced populate 寫入（dll.c:89356），basic 未寫，語意未坐實 → 本輪推定不跑，標明。

## 修正（最小化）

- `Settings.paletteMode` 新增：-1=auto（決策樹決定）、0=two、1=fixed、2=flexible。
- `findPaletteAuto` 移除 argmin 選 k，回傳 mode；mode=2 時 vectorize 走 flexible：不 snap/cluster，分割後 generatePaletteFromSegments 生成調色盤。
- GUI：basic 無限顏色（g_colorMode=2，預設）→ paletteMode=2；advanced Flexible → 2、Pick → 1。
- CLI：`--palette-mode N`。

## 驗證

人物圖自動模式：
- 修正前：調色盤 4 色、路徑 71、節點 5861（首跑；其後段身分平行輪改動使路徑/節點基準浮動）
- 修正後：調色盤 200 色、路徑 490、節點 14839；黃飾邊/腮紅/漸層恢復，目視接近原圖（test/diag_compare.png）
- 對照 fixed 12 色：路徑 437、節點 13538（路徑數高主因段身分 flatten 逐連通元件，非本輪）

官方 Samples 自動模式（修正後）：
- Blending Small：2 色 / 8 路徑 / 225 節點（官方 128 seg）
- Blending：6 色 / 15 路徑 / 395 節點（官方 381）
- Transparency：94 色 / 384 路徑 / 2993 節點（官方 253；此圖決策樹亦為 flexible，官方樣本輸出應為 fixed 設定產生，模式不同不可直接比；--palette-mode 1 時 12 色/5 路徑/363 節點）
- Without Blending：2 色 / 8 路徑 / 245 節點（官方 280）

GUI zig 交叉編譯通過（2.2MB，未覆寫交付 exe）。未 Windows 實機驗證。

## 殘餘

- flexible 段數/節點偏高（490 路徑）：cluster 旗標語意、flagShadow/splitFlagged（Shared+12 區塊）未還原，可能影響段合併。
- Transparency 類圖 auto flexible 與官方樣本 fixed 輸出的模式差異，需使用者實機以 Fully Automatic 對照確認原版行為。
