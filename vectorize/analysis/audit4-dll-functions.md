# 第四輪審計：DLL 函式清單域

日期：2027-01-01。範圍：原版 `engine_project.dll` 匯出表＋偽 C
`engine_project.dll.c` 全部函式定義 vs `src/engine.cpp`／`src/engine.h`
函式。逐函式比對存在對應、簽名語意、呼叫關係、缺失重要性。
原則：有絕對證據才修正；推定標明不擬合；不複製反編譯程式碼、
不用原廠資產。方法：PE 匯出目錄/section 直接解析（未執行 DLL）、
`c++filt` demangle、偽 C marker 地址比對、`.data` 實際值讀取、
偽 C 呼叫點 grep。

## 比對項數統計（合計 1665 項主比對，另資料條目 297 項）

| 子域 | 比對 | 一致 | 部分 | 缺失 | 錯誤 |
|---|---:|---:|---:|---:|---:|
| A 匯出表分類（1075 符號） | 1075 | — | — | — | 見下 |
| A plain 資料符號實讀 | 81 | 14 | 6 | 19 | 41（多為進度表未移植） |
| A STATUS_MAP 條目 | 124 | — | — | 7 表 | 0 |
| A PROGRESS MOD 條目 | 173 | — | — | — | 表未移植 |
| B 公開 API 類（8 類＋語意檢查） | 157 | 3 | 91 | 59 | 4 |
| C 核心內部類（26 類） | 433 | 21 | 254 | 152 | 6 |

主比對 1075＋157＋433＝1665 項（≥400 要求）；A 資料條目與 B/C
有重疊，不重複計入總數。判定：一致＝語意等價；部分＝合併實作／
近似／介面不同；缺失＝無對應；錯誤＝有實作但與絕對證據矛盾。
引擎為一次性 `vectorize()`＋約 42 個頂層函式/lambda 區塊的多對一
合併實作，無一類達 1:1，一致數低屬架構事實。

## A. 匯出表 vs 偽 C 定義

- 匯出 1075：plain 81、mangled 994；無 forwarder、無 guard variable。
  依 section：`.text` 程式碼 924、`.rdata` 59（vtable 17＋typeinfo 21
  ＋typeinfo name 21）、`.data` 58、`.bss` 34。
- 程式碼分類：class method 635、sla 模板/成員 82、ctor 72
  （唯一簽名 37）、dtor 61（唯一簽名 37）、std 模板/成員 39、
  free function 29、operator<</>> 4、plain cblas 2。
  56 組重複 RVA 幾乎全為 ctor C1/C2、dtor D1/D2 別名。
- 偽 C 定義 marker 1060（named 約 861、sub_/nullsub 約 199，
  依萃取方式 ±4）。匯出程式碼 924 中 908 有定義且全為 named
  （Hex-Rays 命名來自匯出表）；16 符號/15 RVA 無定義，實查機器碼
  全為單一 `ret` 空函式：`Configuration::dumpSettings`、
  `OptimizerSettings::dumpSettings`、`Optimizer::setDefaultParameters/
  iterationStatusReport/optimizationStatusReport`、
  `debugPrintAllTimers`、`exportPrintAllTimers`、
  `PixelSegmenter::~PixelSegmenter`、`SubPixelSegmenter::test`、
  `VmController::testFunction`、`StateContainer` 五個虛擬函式。
  原版即空實作，引擎不做即一致。
- 偽 C 有定義未匯出 207：CRT 啟動、sla/std 本地模板實例與 inline
  展開、static 函式，屬 internal，正常。
- imports 205：libstdc++ 125、msvcrt 38、formats.dll 22（DL_Dxf）、
  KERNEL32 13、ann.dll 3、blas.dll 3、libgcc 1。
  `cblas_dgemm/dgemv` 為 DLL 本地 wrapper 轉呼叫 blas.dll Fortran
  符號；`dgesv_` 只 import。引擎以自寫線性代數替代，無 BLAS/ANN
  對應，數值/tie 差異屬中重要性。

### plain 資料符號實讀（81）

- `EP_*`（10）：`.data` 指標指向窄字串 preset。實讀
  `image_type_code`＝classify 9、logo 0/1/2、logo_aa 3/4/5、
  photo 6/7/8；`is_anti_aliased` 僅 logo_aa 為 1。
  presets.md 映射推定由此升為絕對證據；引擎 `presetParams` 一致。
- `PROGRESS_*`（30）：基表 9 為指標陣列（索引即 module id），
  MOD 表 21 每筆 16B `{float 起, float 訖, int t0, int t1}`，
  173 筆有效條目全讀；`computeProgress` 依 stat 在 t0→t1 插值，
  task1 ×0.5、task8 依 module scale/offset。引擎
  `report(5/30/55/70/85/100)` 為自創粗粒度百分比（錯誤，見修正）。
- `STATUS_MAP_*`（7 表 124 筆）：`{const char* 名, int64 代碼}`，
  是狀態/計時統計代碼非百分比（跨模組重疊，如 PAL_DONE=70 後
  SEG_START=4）。`STATUS_MAP_CLASSIFICATION` 內容與
  `STATUS_MAP_SEGMENTATION` 逐筆相同，疑原版複製未改；日後實作
  應照抄此事實或明示偏離，勿自行「修正」。引擎無對應，低優先。
- prior/length 邊界（8，double[3]）：
  `length_penalty_weights_max`={40,40,40}、min={0.5,0.5,0.5}、
  max_aa={10,1,1}、min_aa={0.25,0.05,0.005}、
  `prior_strengths_max`={20,20,20}、min={0.05,0.01,0.45}、
  max_aa={10,10,10}、min_aa={0.05,0.01,0.45}。
  原版 advanced 平滑滑桿（1–12）對三 phase 幾何插值
  `min·(max/min)^((smooth-1)/11)`，prior 與 length 同時改
  （length 取 float），aa/非 aa 不同表。引擎現行只乘 prior、
  length 不動（錯誤，未修正，見下）。
- neighbors（8，`.bss` 執行期填入）：neighbors8 序
  (1,0),(0,1),(-1,0),(0,-1),(-1,1),(1,-1),(-1,-1),(1,1)
  與引擎 dx8/dy8 完全一致；neighbors4 原版序
  (1,0),(0,1),(-1,0),(0,-1)，引擎 8 處 dx[4] 集合相同順序不同
  （表序錯誤，逐處對應未坐實，未盲改）；neighbors24 引擎未用
  （preset `use_connected_24_iteration` 全 0，休眠缺失）。
- 其餘：`ep_files` 與 presetParams 等價；`int_filetypes`/
  `str_filetypes`={.gif,.jpg,.jpeg,.png}（引擎 GUI 另收
  bmp/tif/ppm 為介面擴充）；`p_callback/p_failure_callback/
  p_debug_token/p_engine` 以 ProgressFn+cancelFlag 部分等價
  （無 failure callback）；debug/progress 計時全域缺失低優先；
  `expanded_patterns` 用途查不到。

## B. 公開 API 類（157 項）

exe import 60 符號分佈：VmController 41、ExporterSettings 9、
ToolActionRecord 6、VmVectorizationSettings 3、
AdvVectorizationSettings 1。**更正 architecture.md**：「4 個類別」
應為 5 類（本輪已修正該文件）。

| 類 | 符號 | 一致/部分/缺失/錯誤 | 重點 |
|---|---:|---|---|
| VmController | 57 | 3/35/19/0 | 階段函式回狀態碼 0/2；needsTo* token×6 缺失；shape 查詢協定部分 |
| CoreEngine | 27 | 0/14/13/0 | exe 未 import，純內部；computeProgress 表格插值 |
| ExporterSettings | 14 | 0/11/2/1 | toggle 逐 shape；我方逐 label（錯誤） |
| VmVectorizationSettings | 10 | 0/4/6/0 | token×5、reset/resetPalette 精確語意部分 |
| AdvVectorizationSettings | 1 | 0/0/1/0 | 僅 operator== 匯出，欄位 POD |
| ToolActionRecord | 12 | 0/10/2/0 | 動作紀錄結構；我方 label 快照代替 |
| ImageClassification | 9 | 0/7/2/0 | quality/paletteMode 欄位缺失 |
| CancelTaskException | 3 | 0/0/3/0 | 以 cancelFlag 代替 |

語意檢查 24 項重點：管線 classify(task1)→findPalettes(4)→
segment(3)→push(無 task)→contour(5)→bezier(6)→write(7)；
token 6 槽與失效傳播（segment 重跑清 push/contour/bezier、
contour 重跑清 bezier、取消回復舊 token）全缺失；
needsToVectorize 不含 findPalettes/push；progress 階段開始 0、
結束 100（取消亦 100）、變化才通知；cancel 經 callback 在進度點
擲例外即時中斷內層；palette 候選 25 槽逐 k 真找＋score/valid；
background toggle 逐 shape bit 翻轉、undo list 無上限；
`setNumVectorShapes` 不論增減都 reset 背景清單；
cap/max 公式與 shrink 1.6M px 主載入路徑未用。

## C. 核心內部類（433 項，26 類）

一致 21／部分 254／缺失 152／錯誤 6。舊盤點漏計註解形式
`__usercall` 宣告 21 個，多類少計（EdgeImage 4→5 名/7 occ、
BezierFitter 21→25、ContourSmoother 28→29、GenerativeModel
33→34、Optimizer 25→26 名/27 occ、SubPixelSegmenter 17→18、
SubPixelSegmentation 20→22）；全 DLL 宣告 710 occ／689 唯一
(類,名)／定義 678 occ，非舊盤點「669 方法」。

錯誤 6 項（證據與建議）：
1. Segmenter::execute 後段子步驟遺漏/重排（executeSingleAssignK、
   clusterColors、diagonalExtrusions、assignPaletteIndicesFromMap、
   generatePaletteFromSegments）；palette 為 const 與原版可改寫
   語意不符。
2. enforceMinNumPixels 順序/門檻：原版在 subpixel/cluster 後、
   門檻 `min_num_pixels`；引擎在 segmentPixels 內、subPixel 前、
   用 `Settings::minArea`。
3. snapColorsToPalette 順序：原版在 SubPixel execute 後；
   引擎在 subPixelMerge 前。
4. ParameterClassifier::classifyImage 同時產出 palette 與
   palette mode；引擎只回 ImageType，mode 資訊遺失。
5. flagInversionNodes 時機：原版三 phase 後最後標記；
   引擎 phase 前預算。
6. BezierFitter initializeFragments 無條件逐 node 建 fragment；
   引擎 smooth≤0.001 繞過擬合、n>8 抽稀節點（推定）。

死路徑驗證（呼叫點 grep）：SuperPixel 全家、FlowField、
Exporter::execute 直接呼叫 0，確定不做正確；
SubPixelSegmenter::computeColorAngle 本體回 0.0 為原版空殼。
writer 五類與 ContourSmoother 回呼零直接呼叫屬虛擬分派，非死路徑。

缺失重要性前列：Segmenter 後段子步驟；SubPixel beaches/blurry/
shadow＋AA swap cost；GM findPixelGradient/corner insert/cleanOut；
VectorImage intersection/inversion 幾何；Preprocessor downsample；
BoundaryTracer patternMatch/removeRedundantNodes；BezierFitter
initialize/buildCurveReferenceArrays；PixelMap 拓撲保護；
PaletteFinder AA boundary 成本；WeightsFinder 鄰居來源模式。

## 本輪已修正（絕對證據）

1. `analysis/architecture.md`：exe import 60 符號類別數 4→5，
   補 AdvVectorizationSettings::operator== 與各類計數。
2. 進度語意（CoreEngine::progressCallback，dll.c:86470）：
   `vectorize` 起始 `report(0)`；兩處 report lambda 相同百分比
   去重；所有取消路徑補 `report(100,"done")`（階段結束取消亦 100）。
   百分比數值本身仍為自家估計，已在 `engine.h` 明示偏離，
   未冒充 PROGRESS 表格插值。
3. 取消深入內層（triggerProgress 擲例外語意，dll.c:33813）：
   segmentPixels 迭代迴圈、smoothAllChains phase 迴圈加
   cancelFlag 檢查提前 break；外層既有檢查點負責標記 cancelled。
4. `engine.h` 產品參數明示：fitTol 死欄位、smooth prior 倍率
   （原版 advanced 幾何插值未移植）、minArea 與 ep.minPixels 區別。

註：審計期間其他第四輪平行審計同時修改 engine.cpp（diagonal
extrusions、enforceMin 門檻、GM 梯度等），本輪改前重讀最新檔、
精確字串最小化套用，未覆寫他人改動；CLI 節點變化不能全歸因本輪。

## 未修正（架構級/逐處未坐實，不半套改）

- PROGRESS 173 筆表格移植＋computeProgress 插值（資料已全讀，
  可逐筆移植；本輪先明示估計，避免半套 task 語意）。
- advanced 平滑 min/max 幾何插值（八組表值已坐實，需連動 GUI
  滑桿與 EngineParams 覆寫路徑，basic preset 不受影響）。
- neighbors4 表序統一（8 處逐處原版對應未坐實，盲改影響
  tie-breaking）。
- token 快取全套、palette 候選 25 槽真找、background 逐 shape、
  ToolActionRecord 動作模型、shape/negative children 查詢協定、
  classify quality/paletteMode 回傳、flagInversion 時機、
  Segmenter 後段子步驟（平行審計進行中）。
- STATUS_MAP、debug 全域、參數檔 load/save/register、
  CancelTaskException 型別：低優先/死路徑，不做。

## CLI 驗證

`g++ -O2 -std=c++17 -Wall` 編譯通過（無警告輸出）。官方 Samples
自動模式（修正後，含平行審計同期改動）：

| 樣本 | 顏色/路徑/節點 | 官方 segments |
|---|---|---:|
| Logo With Blending Small | 2 / 15 / 233 | 128 |
| Logo With Blending | 6 / 17 / 485 | 381 |
| Logo With Transparency | 4 / 15 / 364 | 253 |
| Logo Without Blending | 2 / 15 / 245 | 280 |

進度序列實測 `0/5/30/55/70/85/100%`。本輪修正（進度/取消/
文件）不改變向量化結果；節點與審計開始基準 227/425/345/245
的差異來自平行第四輪核心修正。未做 Windows 實機驗證。
