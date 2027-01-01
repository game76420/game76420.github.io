# 第三輪反編譯比對審計：資料結構／欄位語意域

範圍：DLL 偽 C 結構偏移／欄位使用 vs `src/engine.cpp/h`。不重複 audit1（參數/writer 輸出/GUI stylesheet）與 audit2（函式行為/GUI 行為/幾何數值）已修項。本輪三子域逐項比對。

## 統計

| 子域 | 項 | 一致 | 錯誤 | 查不到 |
|---|---:|---:|---:|---:|
| A 顏色/調色盤/分割結構 | 145 | 76 | 64（絕對可修 15、架構/推定 49） | 5 |
| B 輪廓/GM/Optimizer/Bezier 結構 | 224 | 106 | 105（多為結構缺席） | 13 |
| C writer/列舉/設定結構 | 243 | 143 | 86（50 為 preset 缺欄，其中 43 行為等價） | 14 |
| **合計** | **612** | **325** | **255** | **32** |

## 核心發現：Color4 儲存序 B,G,R,A

證據：SvgWriter 輸出 RGB 取 byte[2],[1],[0]、alpha[3]；isStrongEdge 權重儲存序 0.11c0+0.59c1+0.30c2 = 0.11B+0.59G+0.30R。我方語意欄位 r,g,b,a 對稱運算等價，但不對稱操作（排序字典序、PRNG 指派序、bin 線性索引）錯位，audit2 通道序推定本輪坐實並更正。

## 本輪已修正（絕對證據）

1. Peak 同權排序改 packed BGRA 字典序降冪（findPeaks list sort byte24..27），原 R,G,B,A。
2. 隨機中心與空 cluster PRNG 指派序改 R,G,B（randomizeColor +8,+4,+0），原 B,G,R。
3. cake 非法值（非 1/2）同 0 不複合（useCompoundPaths `(cake-1)<=1`），原非法值同 1。
4. dxf_mode 非 1/2 走 SPLINE，原僅 0 走 spline、非法值攤平。
5. Writer RGB 換算改 float 乘 0.0039215689f（原 double 除 255；256 值 %.3f/%.3g 輸出無差，結構對齊）。
6. GM 片段 >10 不再靜默截斷，標壞像素貢獻 0（原版 assert 的安全等價）。
7. 亮度註解更正為 BGRA 證據（數值不變）。

同期其他 audit3 審計（核心代碼/管線）亦修正 margin 節點級 clamp、histogram static→thread_local、insertCorners 界限等，節點變化含其影響。

## 未修正（架構級，不局部打補丁）

- A：Palette map（palette id 首次出現序/去重）、PixelMap redirect/numIds/dirty、segment paletteIndex/colorF、WeightsFinder mode 欄位、label -1 語意 conflation。49 項集中三根因。
- B：VectorImage regions/nodes/BezierCurve 陣列與 kd-tree、region 環身分（crumb id/累積角/puncture 旗標以 chain 代替）、GM island/parent、fragment cost/dirty 欄位、CG 設定逐 phase 完整欄位（preset 值等價）。105 項多為欄位缺席以等價物替代。
- C：ExporterSettings background bitset/undo/redo、cake group 旗標與空群組/不平衡輸出、region 單位 writer、ptSize/dpi 欄位（dpi 恆 72 為推定）、preset 50 列缺欄（43 硬編碼行為等價、7 消費者未還原）、DXF numShapes 以顏色數計。
- 刻意偏離不改：prior type1 原版 abort、CG line type1 assert/type2 中止、PDF /Size 寫死 10、Producer 自家字串。

## 推定（與絕對證據分開）

detail 欄序映射、GUI 預設 cake/dxf、dpi 恆 72、DXF cake=2 色序、region+16=palette 索引、VI+80 語意、GM 未名欄位用途、AirRegion component 對應。

## CLI 驗證

基準（本輪前）：227 / 401 / 345 / 253 節點（Small/Blending/Transparency/Without，官方 128/381/253/280）。
修正後（含同期 audit3 並行修正）：227 / 425（8 色）/ 345 / 245。g++ 編譯通過、Samples 全跑完無崩潰。節點變化主因並行核心修正，非本域六項（peak/PRNG 僅影響同權/隨機中心路徑，樣本未觸發或影響小）。
