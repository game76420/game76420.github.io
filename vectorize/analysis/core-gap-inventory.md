# 核心缺口盤點（engine_project.dll.c vs vectorize-v4）

更新日期：2027-01-01（本輪重新盤點）

來源：DLL 宣告區抽取 **60 類 / 669 方法**（定義區 58 類/637 方法；DL_Dxf、ANNkd_tree 為外部 dll 僅宣告）；我方 `src/engine.cpp`（3305 行）+ `src/engine.h`（130 行），分割編輯/undo 的 GUI 對應在 `src/main_win32.cpp`。判定為功能等價對照，非逐函式 1:1；ctor/dtor/memoryUsed 等樣板不計缺口。狀態分四級：完成／大部分／部分／未做（無一類達「完成」：介面皆非 1:1，且每類或多或少有未還原函式或刻意偏離）。

本輪相對上一版的新增實作：分割編輯 label 重建（`vectorizeFromLabels`＋GUI Zap/Fill/Pencil/undo/redo）、Transparency flatten（`flattenAlpha` 三模式）、PDF/AI/DXF writer（`toPdf/toAi/toDxf`）、SVG/EPS cake 對齊（cake 0/1/2、alpha 門檻、描邊/相容模式）；另有粗粒度取消旗標（`cancelFlag` 階段邊界檢查）與背景候選標記。SuperPixel 全家經 writer-part-superpixel.md 證實為內部死路徑（DLL 內無呼叫者），維持未做且不計入重要缺口。

證據狀態三級：**已有證據未實作**＝analysis 報告已挖出規格、只差寫程式（含已證實死路徑/不做）；**可挖證據**＝偽 C／DLL／官方樣本尚在、未深挖該函式；**無絕對證據**＝已挖過仍查不到（訓練基底、GUI 預設值、欄位寫入者等），只能推定或明示選擇。

## 統計（60 類）

- 完成：0 類
- 大部分：20 類（上一版 10）
- 部分：28 類（上一版 29＋變體）
- 未做：12 類（上一版 18＋變體；其中 SuperPixel 全家 5 類＋FlowField 為已證實死路徑、ANNkd_tree 為外部 dll 以線性搜尋代替，真正待做的未做僅 ParameterFiler、SegmentationTrainer、Configuration、BipartiteMatcher、CoOccurrenceMatrix 5 類輔助）

## 逐類盤點

| 類別 | 函式數 | 重要性 | 狀態 | 已實作對應 | 未實作函式/缺口 | 證據狀態 |
|---|---:|---|---|---|---|---|
| VmController | 52 | 核心管線 | 部分 | vectorize() 管線（classify/palette/segment/subPixelMerge/smooth/bezier/五格式 write）、progress callback、cancelFlag 粗粒度取消、flattenAlpha 透明壓平、vectorizeFromLabels 編輯重建、backgroundCandidate 標記 | 分階段快取 token（needsTo*/clearAllTokens）、cap/shrink/maxImageSize、fetchPalette/getPaletteColor/getUnusedColor/getDefaultColor、getCurve/getShapeColor/numShapes/numCurves/shapeIndexAtPoint、negative children（getNextNegativeCurve/startNegativeChild/numNegativeChildren）、palette/segmentationImagePointer 預覽圖、populateSettings、debug、initialize/finalizeTask、setPixels/setDownsampledPixels 介面、取消未深入內層迴圈 | 可挖證據 |
| VectorImage | 44 | 核心管線 | 部分 | buildChains 共享邊界圖（單位邊→節點→邊鏈）、updateArea 等價（鞋帶面積）、flagInversion 簡化版 | kd-tree（build/free/findNodeAt）、intersection 全套（findIntersection/crossProductSign/onUnitCircle/ray/count/isIntersection/isPointOnLineSegment）、margin nodes（initialize/clamp）、clampEdgeNodes、insideNormal/isInsideRegion、export/importVectorImage、node 旗標/計數全套、getBezierPointDa/tangentDaFa/isBezierWithFreeVariables 介面、outputErrorStats | 可挖證據 |
| GenerativeModel | 33 | 核心管線 | 部分 | findPotential 0.5Σ(rendered-observed)²、crumb DDA/coverage/closePixel/dropBreadCrumbs/render 等價 | findPixelGradient（梯度以邊距離近似）、findPixelRegion/regionIdAtPoint、island 修正（regionToIsland/parent 寫入者查不到不啟用）、checkInsertCornerNodes/insertCornerNode(s)、cleanOutSingle/TwoCrumbRegions、checkFlaggedRegionsForInversions/flagRegionForInversionCheck、computePartialGradients、dump_* 除錯 | 可挖證據（island 寫入者為無絕對證據） |
| ContourSmoother | 28 | 核心管線 | 大部分 | execute 三 phase、Angular/Quadratic prior+gradient、punctureCorners 決策樹、CG initialize、restore 等價 | findSqrtPrior*（原版 abort，確定不做）、afterMove/afterCGReset/endOfIteration 回呼排程、getState/Gradient/SearchDirectionPointers 介面、initializeNodePosition(s) 逐節點、isProbablyPuncturedNodeOld（死碼）、dumpSettings | 可挖證據 |
| Optimizer | 25 | 核心管線 | 大部分 | doCG Fletcher-Reeves、doQuadraticLineSearch、doBlindLineSearch(type5)、knockOutCheck、forceCGReset 等價 | doBacktrack/doSecant/doThorough/doBasicCG/doLineSearch 其他線搜尋型別、doFiniteDifference、compareGradients、store/recallState、resetBestYet、printStateVector、deleteAll | 可挖證據 |
| PixelSegmentation | 25 | 核心管線 | 大部分 | segment 統計/updateStatistics、renumber 等價、generatePaletteFromSegments 等價、applySegMods 等價（編輯後 label 經 vectorizeFromLabels 重建） | export/importSegmentation、writeSegmentationImage、assignPaletteIndicesFromMap/isUsingPaletteIndices、divideAndConquer、computeDiagonalCurvature、performDiagonalExtrusions 呼叫端對應、getColorF/Uc 介面、dump | 可挖證據 |
| PixelMap | 23 | 輔助/編輯 | 部分 | label 陣列＋GUI floodRelabel 連通填滿/清除（Zap/Fill）、pencilPaint、undo/redo label 快照（上限 50） | floodFillKeepList/radialFloodFill、redirect/flushRedirects/idOfWithReplace、isBoundary4/8/isInterior/isNeighbor、wouldChangeTopology/swapWouldChangeTopology（拓撲保護）、compact、read/write | 可挖證據 |
| BezierFitter | 21 | 核心管線 | 大部分 | initializeFragments、computeSelfCost/Dislike/Swap/MergeMetric、considerMergeAndSwap、mergeAndSwapLoop、selectKeepers、fitBezierCurve SSE、findPotential 切線懲罰 | followContour/buildCurveReferenceArrays 介面、computeDataAndTime 逐行、findNumericalGradient/findHessianAndGradient（以解析/CG 代替）、get/setStateVariable、segmentContours 雙向走訪細節 | 可挖證據 |
| PaletteFinder | 21 | 核心管線 | 大部分 | doHistogram peaks、doKMeans、assignK、computePixelCost/Cost、findPalette(s) 選k決策樹、initializeK PRNG | checkInitialize、executeSingleAssignK、get/setPalette 介面、writePaletteWithScoreStringList、randomizeColor、AA boundary WeightsFinder 成本路徑 | 已有證據未實作 |
| SubPixelSegmentation | 20 | 核心管線 | 部分 | computeInteriorCost、computePixelCost self-weight、mergeSegments 門檻、rebuild 等價（flattenAlpha 為影像層壓平，非本類 flattenTo） | computePixelAntiAliasingSwapCost(InDirection)、computeSegmentCost(ColorF)、flattenTo、resetPaletteIndices、updateAllPixelCosts、getSubPixelSegment 介面、dumpColors | 可挖證據 |
| DL_Dxf | 20 | 匯出 | 大部分 | toDxf 功能等價（HEADER/TABLES/BLOCKS/ENTITIES LINE+SPLINE/OBJECTS、shape/color 圖層、dxf_mode 攤平），不經 formats.dll | OBJECTS 為簡化版字典群、999 標記用自家字串、handle 配置與原版不逐一相同、writeDimStyle 參數原值未坐實 | 已有證據未實作 |
| SuperPixels | 18 | 核心管線 | 未做 | 無（已證實內部死路徑：DLL 內無呼叫者、無啟用條件，不影響等價性） | 全部：buildSuperPixels、floodFillSuperPixels、assignPaletteColors、affinity/cost 全套、segmentCounting* | 已有證據未實作（確定不做） |
| CoreEngine | 17 | 核心管線 | 部分 | presetParams 參數表、progress、classify 入口等價 | loadEngineParameters/load/saveParameters 參數檔、registerParameters/registerOptimizerParameters 註冊表、clean、getSegmentation、setImageFilename、triggerFinegrainedProgress、initializeTask | 可挖證據 |
| Exporter | 17 | 匯出 | 大部分 | 五格式 writer（toSvg/toEps/toPdf/toAi/toDxf）、cake 複合 holes/依色分組（generateCompoundCurves/useCompoundPaths 等價）、imSize/ptSize 尺寸換算（dpi=72 時 pt=im）、隱藏背景 shape 跳過、alpha include 門檻 | dpi≠72 的 pt 換算路徑、region 原始排序/negative children 生成、writeLineOrCurve/writeW/setupExporter 介面 | 無絕對證據（dpi 觸發與 GUI 預設查不到） |
| PixelSegmenter | 17 | 核心管線 | 大部分 | stepLambda、swapPixel、computeMergeMetric Ward、considerMergeAndSwap、mergeAndSwapLoop、enforceMinNumPixels、preSegmentation QuadTree、overSegmentation 順序 | affinityLoop/computeAffinityCost（主路徑不走，公式已挖）、clusterColorsAndGeneratePalette 逐行、considerRenumberingSegments 細節、mergeSegments 介面 | 已有證據未實作 |
| SubPixelSegmenter | 17 | 核心管線 | 部分 | execute mergeLoop、clusterColors、snapColorsToPalette 等價 | splitAndMergeBeaches 逐行、splitAndMergeFlaggedSegmentsFromBlurryImage、flagShadowSegments、computeColorAngle、updateAllFeatureVectors/exportFeatureFile、considerMerge/finalize 細節 | 可挖證據 |
| Preprocessor | 15 | 核心管線 | 部分 | medianFilter reduce_noise、loadImageFile 等價、ensureFlattened 等價（flattenAlpha 保持/壓白/自訂色） | downsampleAliased/rescaleImage/computeNewSize（縮圖）、ensureFiltered/setBlurredPixels（模糊）、isTransparent、setDownsampledPixels/setSizes/updateNeighborOffsets | 可挖證據 |
| ParameterClassifier | 14 | 核心管線 | 大部分 | classifyParameters 決策樹、isStrongEdge、computeEdgeProfileFeature、特徵 f[0..19] | extractStripes/correlateBases/computeFeature/TestCorrelation（訓練基底路徑未啟用）、dumpEdge、writeClassification、enum/quality 映射 | 無絕對證據（訓練基底未萃取） |
| WeightsFinder | 14 | 核心管線 | 大部分 | setupQP/solveQP、computePixelF、getHeaviestSegmentId（bug 不照抄） | updateNeighbors(FromSegmentLists)、paletteOrIdOfWithReplace、setUsePaletteIndexSource/IndicesAndColorSource、printStats、E 矩陣殘留 bug 不照抄 | 已有證據未實作 |
| Palette | 13 | 輔助 | 部分 | palette vector 等價 | buildMapFromCurrentPalette/findColorInMap/tryAddColorToMap/setNewPaletteFromMap 色票 map、read/write 序列化 | 可挖證據 |
| SuperPixelSegmenter | 13 | 核心管線 | 未做 | 無（已證實死路徑，規格見 writer-part-superpixel.md） | 全部：spawn/swap/merge loops、computeSpawn/SwapMetric | 已有證據未實作（確定不做） |
| ExporterSettings | 12 | 編輯 | 大部分 | WriterOptions（cake/epsCompatibility/shapeStroking/dxfMode）、backgroundCandidate/background 旗標與 writer 跳過（isShapeVisible 等價） | undo/redoMakeBackground、isUndo/RedoAvailable（GUI undo 為 label 快照，非背景專用）、resetMakeBackgroundShapeList、setNumVectorShapes、printState、GUI 傳入預設值（現取樣本呈現 cake=1、dxf_mode=1） | 無絕對證據（GUI 預設查不到） |
| CompatiblePdfWriter | 11 | 匯出 | 大部分 | toPdf 功能等價（物件序 5,6,4,3,1,7,8,2、ExtGState alpha、首 region 有效數字格式、cake 合併） | Producer 用自家字串、Length/xref Size 寫正確值（原版 bug 不照抄）、setup/startGroup 等介面非 1:1、dpi≠72 路徑 | 已有證據未實作 |
| DxfWriter | 11 | 匯出 | 大部分 | toDxf 功能等價（見 DL_Dxf 列） | writeDxfHeader 等介面非 1:1、OBJECTS 簡化、spline 反轉是否反序為推定 | 已有證據未實作 |
| EpsWriter | 11 | 匯出 | 大部分 | toEps 功能等價（cake 0/1/2、相容/縮寫運算子、描邊模式、alpha>50 門檻、BoundingBox） | writer 介面全套（group/region/includeRegion/finalize 非 1:1）、青色描邊輪廓模式（原版呼叫端恆 false 不可達，未做）、%%EOF 與官方樣本差異（樣本缺，疑舊版） | 已有證據未實作 |
| AiWriter | 10 | 匯出 | 大部分 | toAi 功能等價（AI5 檔頭、u/*u 複合、Xa/XA、cake=2 u/U 包裹、alpha>50 門檻） | Creator 用自家字串、writer 介面非 1:1、dpi≠72 路徑 | 已有證據未實作 |
| SvgWriter | 10 | 匯出 | 大部分 | toSvg 功能等價（cake 0/1/2 含 <g id="#rrggbbaa">、opacity、描邊模式、alpha>10 門檻） | writer 介面全套（group/region/includeRegion/finalize 非 1:1） | 已有證據未實作 |
| BoundaryTracer | 9 | 核心管線 | 部分 | buildChains 邊界追蹤等價 | patternMatch、enumerateBoundaryNodes、removeRedundantNodes、finalize 逐行 | 可挖證據 |
| ParameterFiler | 9 | 輔助 | 未做 | 無（參數寫死 presetParams） | APF 參數檔 read/write/addParameter/comment | 可挖證據 |
| FlowField | 8 | 輔助 | 未做 | 無（確定不參與 PixelSegmenter，僅 SuperPixel 死路徑使用） | build/filter/updateVectorField/getCost 全套 | 已有證據未實作（確定不做） |
| BreadCrumbContainer | 7 | 核心管線 | 部分 | Crumb vector 等價 | getNextCrumb/resetCounters/setBasketSize 介面 | 可挖證據 |
| SegmentationTrainer | 7 | 輔助/訓練 | 未做 | 無 | loadTruth、computeMatchingPenalty、buildNeighbors（訓練工具） | 可挖證據 |
| Configuration | 6 | 輔助 | 未做 | 無 | addPath/baseDirectory/dumpSettings | 可挖證據 |
| SubPixelSegment | 6 | 核心管線 | 部分 | segment 統計等價 | addPixelF/interiorMedianPixelF/interiorPushBack 介面 | 可挖證據 |
| BipartiteMatcher | 6 | 輔助 | 未做 | 無 | addEdge/computeMatch/permute/validate（二分匹配，疑似 segment 對應，呼叫端未確認） | 可挖證據 |
| StateContainer | 6 | 輔助 | 部分 | CG 狀態 vector 等價 | afterMove/afterCGReset/endOfIteration/startOfIteration 回呼介面 | 可挖證據 |
| CoOccurrenceMatrix | 5 | 輔助 | 未做 | 無 | exportAffinities/updateMaxima/valRef | 可挖證據 |
| ColorHistogram | 5 | 核心管線 | 大部分 | histogramPeaks 等價 | zeroOutColor/totalWeight 介面 | 已有證據未實作 |
| ImageClassification | 5 | 核心管線 | 部分 | ImageType enum+分類結果等價 | setFromString 介面、palette mode/quality 欄位映射 | 無絕對證據 |
| SuperPixelSegmentation | 5 | 核心管線 | 未做 | 無（死路徑） | computeDeltaNumSegments/computeSuperPixelSegmentCost/initialize | 已有證據未實作（確定不做） |
| Segmenter | 5 | 核心管線 | 部分 | segmentPixels 管線等價 | buildRegions/restore 介面 | 可挖證據 |
| SuperPixel | 4 | 核心管線 | 未做 | 無（死路徑） | clearStats/cutOutFromOwner/swap | 已有證據未實作（確定不做） |
| SignalImage | 4 | 核心管線 | 部分 | 分類特徵內嵌等價（鄰居集合推定） | getAntiAliasingLevel/initialize/reset 介面 | 無絕對證據（鄰居集合推定） |
| EdgeImage | 4 | 核心管線 | 大部分 | computeEdgeImage、weight 公式 | getEdgeIntensity 介面（內嵌） | 已有證據未實作 |
| QuadTree | 4 | 核心管線 | 大部分 | quadTreeSegments 等價 | variance/setId 介面（內嵌） | 已有證據未實作 |
| GmPixelColorContainer | 4 | 輔助 | 部分 | vector 等價 | operator[]/setSize 介面 | 可挖證據 |
| Fragment | 3 | 核心管線 | 部分 | fragment 結構內嵌等價 | eat/take/clear 介面 | 可挖證據 |
| VmVectorizationSettings | 3 | 編輯/設定 | 部分 | Settings/EngineParams/WriterOptions 等價 | reset/resetPalette/set 介面（GUI 設定物件） | 可挖證據 |
| ANNkd_tree | 3 | 外部 | 未做 | 無（以線性搜尋代替） | annkSearch kd-tree 最近鄰（ann.dll 外部） | 已有證據未實作（介面已知，效能替代） |
| PixelSegment | 3 | 核心管線 | 部分 | SegStat 等價 | addPixelF/getInteriorColorF 介面 | 可挖證據 |
| ContourElement | 2 | 輔助 | 部分 | Chain 等價 | clear 介面 | 可挖證據 |
| OptimizerSettings | 2 | 輔助 | 部分 | CGSettings 等價 | dumpSettings/setDefaultParameters | 可挖證據 |
| ToolActionRecord | 2 | 編輯 | 部分 | GUI undo/redo label 快照棧功能等價 | 動作紀錄結構本身（ctor/set）、序列化、背景切換專用 undo | 可挖證據 |
| DL_WriterA | 2 | 匯出 | 部分 | toDxf 寫出至 EOF 功能等價 | close 等基底介面非 1:1 | 已有證據未實作 |
| CancelTaskException | 2 | 輔助 | 部分 | cancelFlag 階段邊界檢查、Result.cancelled | 例外機制本身、內層迴圈（palette/segment/smooth/fit）即時取消、what | 可挖證據 |
| Writer | 2 | 匯出 | 大部分 | 五格式共通 buildGroups/imSizeOf/alpha 門檻等價 | setupWriter 基底介面 | 已有證據未實作 |
| VisitedMask | 1 | 輔助 | 部分 | visited vector 等價 | start 介面 | 可挖證據 |
| SuperPixelSegment | 1 | 核心管線 | 未做 | 無（死路徑） | spawn | 已有證據未實作（確定不做） |
| BoundaryMask | 1 | 核心管線 | 部分 | 邊界判定內嵌（推定） | update8 | 可挖證據 |
| DL_Writer | 1 | 匯出 | 部分 | toDxf 表格段（TABLES/LTYPE/LAYER 等）功能等價 | table 基底介面非 1:1 | 已有證據未實作 |

## 剩餘缺口（依重要性排序，前 15 大）

已排除確定不做者：SuperPixel 全家（5 類）＋FlowField（死路徑）、ContourSmoother findSqrtPrior*（原版 abort）、各原版 bug（WeightsFinder 殘留、PDF Length/Size）。

1. GenerativeModel findPixelGradient 近似、corner insert、cleanOutSingle/TwoCrumb、inversion flag 檢查未還原（AA 平滑品質）— 可挖證據（island parent 寫入者為無絕對證據）
2. VectorImage intersection/inversion 幾何全套、margin/clamp 節點、kd-tree 未還原（flagInversion 僅簡化，幾何正確性）— 可挖證據
3. SubPixelSegmenter splitAndMergeBeaches/blurry/shadow/feature 全套（次像素邊界品質）— 可挖證據
4. Preprocessor downsample/rescale/blur 未還原（大圖縮放路徑；flatten 已完成）— 可挖證據
5. VmController 分階段快取 token、cap/shrink、預覽圖指標、shape 查詢、negative children 介面全缺（現一次性 vectorize＋編輯重建）— 可挖證據
6. PixelMap 拓撲保護（wouldChangeTopology/swapWouldChangeTopology）、redirect、radialFloodFill 未還原（編輯正確性；基本 flood/pencil/undo 已有）— 可挖證據
7. BoundaryTracer patternMatch/removeRedundantNodes 逐行未還原 — 可挖證據
8. BezierFitter Hessian/numerical gradient/state variable 介面（現解析/CG 代替）— 可挖證據
9. Optimizer 其他線搜尋（backtrack/secant/thorough/basicCG/finiteDifference）— 可挖證據
10. PaletteFinder AA boundary WeightsFinder 成本路徑、Palette 色票 map 與序列化 — 已有證據未實作（前者）／可挖證據（後者）
11. WeightsFinder neighbors 更新與 palette index source 模式 — 已有證據未實作
12. ContourSmoother 回呼排程（afterMove/afterCGReset/endOfIteration）與逐節點 initialize — 可挖證據
13. ParameterClassifier stripes/訓練基底相關路徑、enum/quality 映射 — 無絕對證據
14. CoreEngine/ParameterFiler 參數檔讀寫與註冊表 — 可挖證據
15. Exporter/ExporterSettings 的 dpi≠72 換算與 GUI 預設值（cake/dxf_mode 現取樣本值明示）— 無絕對證據

次要（16 名後）：ANN kd-tree 效能替代（已有證據未實作）、PixelSegmentation export/import/writeSegmentationImage 序列化（可挖證據）、ExporterSettings 背景專用 undo/redo（可挖證據）、取消深入內層迴圈（可挖證據）、SignalImage 鄰居集合推定（無絕對證據）、SegmentationTrainer/BipartiteMatcher/CoOccurrenceMatrix/Configuration 輔助全缺（可挖證據）、DXF OBJECTS 簡化與 writer 介面非 1:1（已有證據未實作）。

## 自由函式（32）
classifyImageType/classifyPaletteMode 已等價實作；cblas/dgemm/dgesv（blas.dll 外部）以自寫線性代數代替；StringToWString/WStringToString/fileExists/getFilenameComponents 等工具未逐一對應；isProbablyPuncturedNode/ShadowingSegment/NotFalsePositive、populateBigSegmentIds、loadMap、makeBits 未實作（多為可挖證據）。
