# Audit13 Part C — 核心代碼審計（第十三輪）+ Blending 節點上升下游深挖

範圍：`src/engine.cpp`（5994 行，改前）/`src/engine.h` vs 原版 DLL 偽 C `engine_project.dll.c`（122,557 行）＋ `analysis/vm-install` 內 `engine_project.dll` 常數抽取（只讀、未執行）＋ Samples 實測。不複製原版程式碼；公式/偏移為規格萃取，實作原創。逐項表含 audit12 逐項複核（判定/類別依本輪證據更新）＋本輪 C3 下游深挖 110 項。

## 統計

- 逐項表共 **1934 項**（≥800）。
- 判定：一致 1470、推定偏離 40、證據不足 424。
- 類別：audit13已修 24、audit12已修 30、已知未修 466、盤點複核 1414。
- 分節：A1 preset 註冊 100、A2 preset 值域 100、A3 preset 消費者 100、B Config/類別 43、C 上游碎段化 55、D engine 常數 643、E DLL 核心函式 668、C2 上游深挖 115、C3 下游節點深挖 110。

## Blending 節點上升原因（量化結論）

1. **不是段數**：Blending detail0/1/2 final 皆 13 段/13 路徑（enter 239/466/1398 → stage3 13）。audit12 median 移除使 enter 413→466、邊界像素改屬數十顆，節點 407→449；段數/路徑數不變，差全在邊界鋸齒經平滑/擬合放大。
2. **口徑先講清**：我方 nodeCount = 路徑 L+C 段數。官方引用值 128/381/253/280 與 Sample Output SVG 複算 L+C=96/334/223/248、M=15/22/14/15、L+C+2M=126/378/251/278，引用值約 L+C+2M+2~3。真實段差距 audit12：Small +119、Blending +115、Transparency +107、Without −3。**三 AA 樣本 excess、非 AA 無 excess**，指向 AA 平滑。
3. **粗糙度**：平滑後 mean chord（sqrt(2−2cosθ)）Blending 0.187、Small 0.219、Transparency 0.096、Without 0.025。AA prior_strength detail1=1（logo=10）且 measurement=GM。
4. **主因（絕對證據，做錯處）**：原版 prior 逐 region 環累加（dll.c L13480–13710 findPotential：外層 region、內層環節點；residual-gm-air §2.3），內部邊界節點在兩側 region 環各計一次，形式依該 region 大小（≤7px Quadratic、>7 Angular）。我方 chain 模型每 triple 只計一次、任一側小就全 Quadratic——有效 prior 強度減半。anti-prior 同在環迴圈內（L13640 起）亦雙計；anti-meas/measurement/air 在環外逐 node/region 一次，不雙計。
5. 關抽稀實驗（副本）：Blending 449→1213、Small 215→243、Transparency 330→460、Without 245→321。原版逐節點 fragment 必須配原版節點集合（removeRedundantNodes pattern 段僅非 AA，execute L11788 傳 is_anti_aliased）與平滑，不能單刪抽稀；抽稀 ≥4px 仍為推定保留。

## 逐項修正清單（絕對證據，原創實作）

### 1. prior 逐側（逐 region 環）累加
- 證據：dll.c L13480–13710、residual-gm-air §2.3。形式逐側 region 大小；puncture 旗標原版逐 region segment，我方不分側（命中跳兩側 angular、quad 側保留，標明偏離）；junction triple/端點固定仍 chain 近似。
- 修正：`smoothAllChains` priorTerm 改 chainCompA/B 兩側累加，圖外側不計。

### 2. anti-prior 逐環倍數
- 證據：同上 L13640 起 anti 項在環迴圈內；anti-meas L13831 起逐 node。
- 修正：anti-prior 能量/梯度乘 sides 數，anti-meas 不乘。

### 3. perturbation_range / mergeSegments+100 結案（無程式變更）
- perturbation_range=CS+128，CS 範圍僅 ctor 寫 0.01、無消費者，死參數不實作。
- +100=float4 total Q（addPixelF 累加），cost 路徑無消費者，不建模。

未改任何 preset 值（禁止擬合調參）。

## Samples 節點差分（CLI 同口徑）

detail=1（CLI 預設，未用 classify quality；classify quality 四樣本皆 2）：

| Sample | 官方引用 | 官方段(L+C) | audit11 | audit12 | audit13 |
|---|---|---|---|---|---|
| Logo With Blending Small | 128 | 96 | 225 | 215 | **203** |
| Logo With Blending | 381 | 334 | 407 | 449 | **365** |
| Logo With Transparency | 253 | 223 | 2047 | 330 | **342** |
| Logo Without Blending | 280 | 248 | 245 | 245 | **249** |

detail=2：Small 231、Blending 401、Transparency 329、Without 247（audit12：225/437/330/257）。detail=0：Small 235、Blending 457、Transparency 343、Without 241（audit12 前量測 235/409/341/245；detail0 變差，證據優先不擬合）。

段數軌跡 detail1：Small enter32→final8；Blending enter466→stage1 435→final13；Transparency enter82→final11；Without enter8→final8。chain 量化（audit12 口徑）：Blending 18 chains/9312 pts/抽稀1951/unique fit 230；Small 8/2900/599/110；Transparency 10/5850/1120/227；Without 8/6516/1330/125。

逐路徑 audit13 detail1：Blending 黑164（官方148）、#ff9900 37（40）、白29/11/21/21（32/8/23/22）；Small 藍94+10（46+4）；Transparency 黑121+106+14（80+64+10）、#6a75d7 58（37）。

## 驗證

- CLI：`g++ -O2 -std=c++17 src/engine.cpp src/image_io.cpp src/main_cli.cpp` 成功，四樣本 detail0/1/2 實跑（上表），`VEC_DEBUG_SEG=1` 軌跡如上。
- ASAN/UBSAN：`-O1 -g -fsanitize=address,undefined` Blending（365）與 Transparency（342）detail1 exit 0、stderr 空、與 O2 同。
- 未打包 exe/zip。未做 Windows 實機驗證（prior 修正影響 GUI 平滑，待 Win11）。

## 未修正/已知偏離

- junction triple 缺失、chain 端點固定、puncture 旗標不分側（chain 模型近似）。
- fitChain 抽稀 ≥4px+cornerDeg 推定；ce_step/node 間距未坐實；removeRedundantNodes（pattern 表已抽取：len 5/9/9/13/10/10）未實作，pattern 段僅非 AA。
- label alpha≥16 濾除：保留透明段實驗 Transparency detail1 342→359、detail2 330→3594 爆炸，未實作，需先查組裝/GM 交互；enforce 透明段不參與同因。
- pixelCost stale cache、段統計 float vs double、cluster cache 清除、split PQ 平手、f33–38/f40 零初始化、rebuild colorF palette 閘門逐段近似。
- CLI detail 固定 1 未用 classify quality=2；Small/Transparency 段 excess 仍大（+107/+119），下游 GM/CG/fit 殘餘未坐實，未擬合調參。

## 逐項表

| # | 節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| 1 | A1 preset 註冊 | Shared::is_anti_aliased | dll.c L32651 registerParameters CoreEngine+900 | 一致 | 盤點複核 |  |
| 2 | A2 preset 值域 | Shared::is_anti_aliased | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 1 |
| 3 | A3 preset 消費者 | Shared::is_anti_aliased | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | EngineParams.antiAliased，管線 AA 分支 |
| 4 | A1 preset 註冊 | Shared::image_type_code | dll.c L32663 registerParameters CoreEngine+916 | 一致 | 盤點複核 |  |
| 5 | A2 preset 值域 | Shared::image_type_code | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 1 / 2 / 3 / 4 / 5 / 6 / 7 / 8 / 9 |
| 6 | A3 preset 消費者 | Shared::image_type_code | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | EngineParams.typeCode |
| 7 | A1 preset 註冊 | Preprocessor::filter_type | dll.c L32682 registerParameters CoreEngine+1344 | 一致 | 盤點複核 |  |
| 8 | A2 preset 值域 | Preprocessor::filter_type | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 9 | A3 preset 消費者 | Preprocessor::filter_type | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | audit12已修 | audit12: ensureFiltered/setPixels/setDownsampledPixels 僅設 filtered 旗標不改像素，median 推定濾波移除 |
| 10 | A1 preset 註冊 | Preprocessor::reduce_noise_order | dll.c L32694 registerParameters CoreEngine+1348 | 一致 | 盤點複核 |  |
| 11 | A2 preset 值域 | Preprocessor::reduce_noise_order | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 1 / 2 / 3 |
| 12 | A3 preset 消費者 | Preprocessor::reduce_noise_order | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | audit12已修 | audit12: CoreEngine+1348 全偽C僅註冊無消費者，Preprocessor 方法不讀+4；noiseOrder 欄位保留不驅動濾波 |
| 13 | A1 preset 註冊 | PaletteFinder::cost_per_color | dll.c L32709 registerParameters CoreEngine+2612 | 一致 | 盤點複核 |  |
| 14 | A2 preset 值域 | PaletteFinder::cost_per_color | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.15 |
| 15 | A3 preset 消費者 | PaletteFinder::cost_per_color | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.costPerColor |
| 16 | A1 preset 註冊 | PaletteFinder::use_16_hist_bins | dll.c L32717 registerParameters CoreEngine+2616 | 一致 | 盤點複核 |  |
| 17 | A2 preset 值域 | PaletteFinder::use_16_hist_bins | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 18 | A3 preset 消費者 | PaletteFinder::use_16_hist_bins | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.use16HistBins |
| 19 | A1 preset 註冊 | PaletteFinder::use_26_connected_peaks | dll.c L32729 registerParameters CoreEngine+2620 | 一致 | 盤點複核 |  |
| 20 | A2 preset 值域 | PaletteFinder::use_26_connected_peaks | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 21 | A3 preset 消費者 | PaletteFinder::use_26_connected_peaks | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.use26ConnectedPeaks |
| 22 | A1 preset 註冊 | EdgeImage::edge_weight_scale | dll.c L32741 registerParameters CoreEngine+112 | 一致 | 盤點複核 |  |
| 23 | A2 preset 值域 | EdgeImage::edge_weight_scale | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 42 |
| 24 | A3 preset 消費者 | EdgeImage::edge_weight_scale | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.edgeWeightScale→EdgeImage.scale |
| 25 | A1 preset 註冊 | EdgeImage::edge_weight_floor | dll.c L32753 registerParameters CoreEngine+120 | 一致 | 盤點複核 |  |
| 26 | A2 preset 值域 | EdgeImage::edge_weight_floor | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0032 |
| 27 | A3 preset 消費者 | EdgeImage::edge_weight_floor | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.edgeWeightFloor→EdgeImage.floorW |
| 28 | A1 preset 註冊 | Segmenter::max_iterations | dll.c L32772 registerParameters CoreEngine+3408 | 一致 | 盤點複核 |  |
| 29 | A2 preset 值域 | Segmenter::max_iterations | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 100 / 5 / 50 / 75 |
| 30 | A3 preset 消費者 | Segmenter::max_iterations | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.segIterations |
| 31 | A1 preset 註冊 | Segmenter::lambda_pre | dll.c L32780 registerParameters CoreEngine+3412 | 一致 | 盤點複核 |  |
| 32 | A2 preset 值域 | Segmenter::lambda_pre | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0001 / 0.001 / 1e-005 |
| 33 | A3 preset 消費者 | Segmenter::lambda_pre | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.lambdaPre→quadTreeSegments |
| 34 | A1 preset 註冊 | Segmenter::lambda_initial | dll.c L32784 registerParameters CoreEngine+3416 | 一致 | 盤點複核 |  |
| 35 | A2 preset 值域 | Segmenter::lambda_initial | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0001 / 0.001 |
| 36 | A3 preset 消費者 | Segmenter::lambda_initial | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.lambdaInitial |
| 37 | A1 preset 註冊 | Segmenter::lambda_final | dll.c L32788 registerParameters CoreEngine+3420 | 一致 | 盤點複核 |  |
| 38 | A2 preset 值域 | Segmenter::lambda_final | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 / 0.5 / 1 / 10 |
| 39 | A3 preset 消費者 | Segmenter::lambda_final | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.lambdaFinal |
| 40 | A1 preset 註冊 | Segmenter::min_num_pixels | dll.c L32796 registerParameters CoreEngine+3424 | 一致 | 盤點複核 |  |
| 41 | A2 preset 值域 | Segmenter::min_num_pixels | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 2 / 3 / 4 / 7 |
| 42 | A3 preset 消費者 | Segmenter::min_num_pixels | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.minPixels（mode2/forced merge） |
| 43 | A1 preset 註冊 | Segmenter::num_iter_btwn_renum | dll.c L32808 registerParameters CoreEngine+3428 | 一致 | 盤點複核 |  |
| 44 | A2 preset 值域 | Segmenter::num_iter_btwn_renum | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 / 5 |
| 45 | A3 preset 消費者 | Segmenter::num_iter_btwn_renum | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.numIterBtwnRenum |
| 46 | A1 preset 註冊 | Segmenter::rise_fraction | dll.c L32816 registerParameters CoreEngine+3432 | 一致 | 盤點複核 |  |
| 47 | A2 preset 值域 | Segmenter::rise_fraction | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.4 |
| 48 | A3 preset 消費者 | Segmenter::rise_fraction | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.riseFraction→lambda factor |
| 49 | A1 preset 註冊 | Segmenter::size_penalty_weight | dll.c L32820 registerParameters CoreEngine+3436 | 一致 | 盤點複核 |  |
| 50 | A2 preset 值域 | Segmenter::size_penalty_weight | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 |
| 51 | A3 preset 消費者 | Segmenter::size_penalty_weight | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.sizePenaltyWeight→wardMergeMetric |
| 52 | A1 preset 註冊 | Segmenter::size_penalty_power | dll.c L32824 registerParameters CoreEngine+3440 | 一致 | 盤點複核 |  |
| 53 | A2 preset 值域 | Segmenter::size_penalty_power | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 54 | A3 preset 消費者 | Segmenter::size_penalty_power | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.sizePenaltyPower |
| 55 | A1 preset 註冊 | Segmenter::use_over_seg_diag_extr | dll.c L32832 registerParameters CoreEngine+3400 | 一致 | 盤點複核 |  |
| 56 | A2 preset 值域 | Segmenter::use_over_seg_diag_extr | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 1 |
| 57 | A3 preset 消費者 | Segmenter::use_over_seg_diag_extr | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.useOverSegDiagExtr（非 AA 分支） |
| 58 | A1 preset 註冊 | SubPixelSegmenter::lambda_f | dll.c L32847 registerParameters CoreEngine+3548 | 一致 | 盤點複核 |  |
| 59 | A2 preset 值域 | SubPixelSegmenter::lambda_f | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 60 | A3 preset 消費者 | SubPixelSegmenter::lambda_f | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.subPixelLambdaF→mergeLoop 門檻 |
| 61 | A1 preset 註冊 | SubPixelSegmenter::beach_lambda_f | dll.c L32851 registerParameters CoreEngine+3524 | 一致 | 盤點複核 |  |
| 62 | A2 preset 值域 | SubPixelSegmenter::beach_lambda_f | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1e-005 |
| 63 | A3 preset 消費者 | SubPixelSegmenter::beach_lambda_f | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.beachLambdaF→beaches |
| 64 | A1 preset 註冊 | SubPixelSegmenter::color_cluster_margin | dll.c L32855 registerParameters CoreEngine+3528 | 一致 | 盤點複核 |  |
| 65 | A2 preset 值域 | SubPixelSegmenter::color_cluster_margin | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 66 | A3 preset 消費者 | SubPixelSegmenter::color_cluster_margin | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.colorClusterMargin→clusterSegColors thresh |
| 67 | A1 preset 註冊 | SubPixelSegmenter::use_connected_24_iteration | dll.c L32863 registerParameters CoreEngine+3532 | 一致 | 盤點複核 |  |
| 68 | A2 preset 值域 | SubPixelSegmenter::use_connected_24_iteration | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 |
| 69 | A3 preset 消費者 | SubPixelSegmenter::use_connected_24_iteration | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 已知未修 | audit11 欄位；preset 全 0 階段不跑等價，=1 時 connected24 階段未實作 |
| 70 | A1 preset 註冊 | SuperPixelSegmenter::lambda_f | dll.c L32878 registerParameters CoreEngine+3708 | 一致 | 盤點複核 |  |
| 71 | A2 preset 值域 | SuperPixelSegmenter::lambda_f | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 |
| 72 | A3 preset 消費者 | SuperPixelSegmenter::lambda_f | dll.c 消費者/註冊表 + src/engine.cpp/h | 證據不足 | 已知未修 | audit11 欄位；SuperPixel 死路徑（getSegmentation 旗標恆 0 域） |
| 73 | A1 preset 註冊 | SuperPixelSegmenter::use_connected_24_iteration | dll.c L32886 registerParameters CoreEngine+3712 | 一致 | 盤點複核 |  |
| 74 | A2 preset 值域 | SuperPixelSegmenter::use_connected_24_iteration | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 |
| 75 | A3 preset 消費者 | SuperPixelSegmenter::use_connected_24_iteration | dll.c 消費者/註冊表 + src/engine.cpp/h | 證據不足 | 已知未修 | audit11 欄位；死路徑 |
| 76 | A1 preset 註冊 | SubPixelSegmentation::self_weight_eps | dll.c L32901 registerParameters CoreEngine+592 | 一致 | 盤點複核 |  |
| 77 | A2 preset 值域 | SubPixelSegmentation::self_weight_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 78 | A3 preset 消費者 | SubPixelSegmentation::self_weight_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.selfWeightEps→pixelCost 懲罰 |
| 79 | A1 preset 註冊 | SubPixelSegmentation::self_weight_penalty_low | dll.c L32905 registerParameters CoreEngine+596 | 一致 | 盤點複核 |  |
| 80 | A2 preset 值域 | SubPixelSegmentation::self_weight_penalty_low | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 |
| 81 | A3 preset 消費者 | SubPixelSegmentation::self_weight_penalty_low | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.selfWeightPenaltyLow |
| 82 | A1 preset 註冊 | SubPixelSegmentation::self_weight_penalty_high | dll.c L32909 registerParameters CoreEngine+600 | 一致 | 盤點複核 |  |
| 83 | A2 preset 值域 | SubPixelSegmentation::self_weight_penalty_high | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 84 | A3 preset 消費者 | SubPixelSegmentation::self_weight_penalty_high | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.selfWeightPenaltyHigh |
| 85 | A1 preset 註冊 | SuperPixels::self_weight_eps | dll.c L32920 registerParameters CoreEngine+736 | 一致 | 盤點複核 |  |
| 86 | A2 preset 值域 | SuperPixels::self_weight_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 87 | A3 preset 消費者 | SuperPixels::self_weight_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 證據不足 | 已知未修 | audit11 欄位；死路徑 |
| 88 | A1 preset 註冊 | SuperPixels::self_weight_penalty_low | dll.c L32924 registerParameters CoreEngine+740 | 一致 | 盤點複核 |  |
| 89 | A2 preset 值域 | SuperPixels::self_weight_penalty_low | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 |
| 90 | A3 preset 消費者 | SuperPixels::self_weight_penalty_low | dll.c 消費者/註冊表 + src/engine.cpp/h | 證據不足 | 已知未修 | audit11 欄位；死路徑 |
| 91 | A1 preset 註冊 | SuperPixels::self_weight_penalty_high | dll.c L32928 registerParameters CoreEngine+744 | 一致 | 盤點複核 |  |
| 92 | A2 preset 值域 | SuperPixels::self_weight_penalty_high | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 93 | A3 preset 消費者 | SuperPixels::self_weight_penalty_high | dll.c 消費者/註冊表 + src/engine.cpp/h | 證據不足 | 已知未修 | audit11 欄位；死路徑 |
| 94 | A1 preset 註冊 | FlowField::affinity_cost_scale | dll.c L32933 registerParameters CoreEngine+344 | 一致 | 盤點複核 |  |
| 95 | A2 preset 值域 | FlowField::affinity_cost_scale | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0001 |
| 96 | A3 preset 消費者 | FlowField::affinity_cost_scale | dll.c 消費者/註冊表 + src/engine.cpp/h | 證據不足 | 已知未修 | audit11 欄位；affinityLoop 無呼叫者 |
| 97 | A1 preset 註冊 | ContourSmoother::measurement_types | dll.c L32946 registerParameters CoreEngine+7656 | 一致 | 盤點複核 |  |
| 98 | A2 preset 值域 | ContourSmoother::measurement_types | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0      0      0 / 1      1      1 |
| 99 | A3 preset 消費者 | ContourSmoother::measurement_types | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.measurementTypes |
| 100 | A1 preset 註冊 | ContourSmoother::optimizer_type | dll.c L32954 registerParameters CoreEngine+7752 | 一致 | 盤點複核 |  |
| 101 | A2 preset 值域 | ContourSmoother::optimizer_type | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0      0      0 |
| 102 | A3 preset 消費者 | ContourSmoother::optimizer_type | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.optimizerTypes 欄位（全 0，消費者為 optimizer 選擇） |
| 103 | A1 preset 註冊 | ContourSmoother::prior_types | dll.c L32962 registerParameters CoreEngine+7668 | 一致 | 盤點複核 |  |
| 104 | A2 preset 值域 | ContourSmoother::prior_types | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 3      3      3 |
| 105 | A3 preset 消費者 | ContourSmoother::prior_types | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.priorTypes（全 3 Angular） |
| 106 | A1 preset 註冊 | ContourSmoother::prior_strengths | dll.c L32970 registerParameters CoreEngine+7680 | 一致 | 盤點複核 |  |
| 107 | A2 preset 值域 | ContourSmoother::prior_strengths | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1   0.02    0.9 / 1      1      1 / 10     10     10 / 10     10     20 / 2      1      1 / 20     20     20 / 5      1      1 / 5      5      5 |
| 108 | A3 preset 消費者 | ContourSmoother::prior_strengths | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.priorStrengths |
| 109 | A1 preset 註冊 | ContourSmoother::length_penalty_weights | dll.c L32978 registerParameters CoreEngine+7704 | 一致 | 盤點複核 |  |
| 110 | A2 preset 值域 | ContourSmoother::length_penalty_weights | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.5    0.1   0.01 / 0.5    0.5    0.5 / 5    0.5    0.1 / 5    0.5    0.5 |
| 111 | A3 preset 消費者 | ContourSmoother::length_penalty_weights | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.lengthPenalties |
| 112 | A1 preset 註冊 | ContourSmoother::do_puncture_corners | dll.c L32986 registerParameters CoreEngine+7728 | 一致 | 盤點複核 |  |
| 113 | A2 preset 值域 | ContourSmoother::do_puncture_corners | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0      0      0 / 0      1      0 |
| 114 | A3 preset 消費者 | ContourSmoother::do_puncture_corners | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.punctureAfter |
| 115 | A1 preset 註冊 | ContourSmoother::is_enabled | dll.c L32994 registerParameters CoreEngine+7740 | 一致 | 盤點複核 |  |
| 116 | A2 preset 值域 | ContourSmoother::is_enabled | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1      0      0 / 1      1      1 |
| 117 | A3 preset 消費者 | ContourSmoother::is_enabled | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.phaseEnabled |
| 118 | A1 preset 註冊 | ContourSmoother::length_barrier_weight | dll.c L33005 registerParameters CoreEngine+7784 | 一致 | 盤點複核 |  |
| 119 | A2 preset 值域 | ContourSmoother::length_barrier_weight | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 120 | A3 preset 消費者 | ContourSmoother::length_barrier_weight | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 欄位；原版無消費者（audit 前坐實），不實作等價 |
| 121 | A1 preset 註冊 | ContourSmoother::air_pressure_weight | dll.c L33017 registerParameters CoreEngine+7768 | 一致 | 盤點複核 |  |
| 122 | A2 preset 值域 | ContourSmoother::air_pressure_weight | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 5 |
| 123 | A3 preset 消費者 | ContourSmoother::air_pressure_weight | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.airPressureWeight→smooth airWeight |
| 124 | A1 preset 註冊 | ContourSmoother::perturbation_range | dll.c L33029 registerParameters CoreEngine+7776 | 一致 | 盤點複核 |  |
| 125 | A2 preset 值域 | ContourSmoother::perturbation_range | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 / 0.1 |
| 126 | A3 preset 消費者 | ContourSmoother::perturbation_range | dll.c 消費者/註冊表 + src/engine.cpp/h | 證據不足 | 已知未修 | audit11 ep.perturbationRange 逐 preset 值（含 logo_aa 高 0.1）；消費者未坐實 |
| 127 | A1 preset 註冊 | ContourSmoother::puncture_flatness_thresh | dll.c L33041 registerParameters CoreEngine+7792 | 一致 | 盤點複核 |  |
| 128 | A2 preset 值域 | ContourSmoother::puncture_flatness_thresh | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.2 / 0.4 |
| 129 | A3 preset 消費者 | ContourSmoother::puncture_flatness_thresh | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.punctureFlatnessThresh |
| 130 | A1 preset 註冊 | ContourSmoother::puncture_corner_thresh | dll.c L33053 registerParameters CoreEngine+7800 | 一致 | 盤點複核 |  |
| 131 | A2 preset 值域 | ContourSmoother::puncture_corner_thresh | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.5 / 1 / 1.2 |
| 132 | A3 preset 消費者 | ContourSmoother::puncture_corner_thresh | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.punctureCornerThresh |
| 133 | A1 preset 註冊 | ContourSmoother::anti_inv_pot_meas_scale | dll.c L33065 registerParameters CoreEngine+7808 | 一致 | 盤點複核 |  |
| 134 | A2 preset 值域 | ContourSmoother::anti_inv_pot_meas_scale | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1.5 |
| 135 | A3 preset 消費者 | ContourSmoother::anti_inv_pot_meas_scale | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.antiInvMeasScale→antiCount 項 |
| 136 | A1 preset 註冊 | ContourSmoother::anti_inv_pot_prior_scale | dll.c L33077 registerParameters CoreEngine+7816 | 一致 | 盤點複核 |  |
| 137 | A2 preset 值域 | ContourSmoother::anti_inv_pot_prior_scale | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1.5 |
| 138 | A3 preset 消費者 | ContourSmoother::anti_inv_pot_prior_scale | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.antiInvPriorScale→Quadratic 項 |
| 139 | A1 preset 註冊 | ContourSmoother::phase_0.cg_line_search_type | dll.c L32135 registerOptimizerParameters OptimizerSettings+104 phase0 | 一致 | 盤點複核 |  |
| 140 | A2 preset 值域 | ContourSmoother::phase_0.cg_line_search_type | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 5 |
| 141 | A3 preset 消費者 | ContourSmoother::phase_0.cg_line_search_type | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgLineType |
| 142 | A1 preset 註冊 | ContourSmoother::phase_0.cg_iter_for_restart | dll.c L32150 registerOptimizerParameters OptimizerSettings+0 phase0 | 一致 | 盤點複核 |  |
| 143 | A2 preset 值域 | ContourSmoother::phase_0.cg_iter_for_restart | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 10 / 5 |
| 144 | A3 preset 消費者 | ContourSmoother::phase_0.cg_iter_for_restart | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgRestart |
| 145 | A1 preset 註冊 | ContourSmoother::phase_0.cg_min_iter | dll.c L32165 registerOptimizerParameters OptimizerSettings+4 phase0 | 一致 | 盤點複核 |  |
| 146 | A2 preset 值域 | ContourSmoother::phase_0.cg_min_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 10 |
| 147 | A3 preset 消費者 | ContourSmoother::phase_0.cg_min_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMinIter |
| 148 | A1 preset 註冊 | ContourSmoother::phase_0.cg_max_iter | dll.c L32180 registerOptimizerParameters OptimizerSettings+8 phase0 | 一致 | 盤點複核 |  |
| 149 | A2 preset 值域 | ContourSmoother::phase_0.cg_max_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 200 / 30 |
| 150 | A3 preset 消費者 | ContourSmoother::phase_0.cg_max_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMaxIter |
| 151 | A1 preset 註冊 | ContourSmoother::phase_0.cg_knock_out_count_down | dll.c L32195 registerOptimizerParameters OptimizerSettings+12 phase0 | 一致 | 盤點複核 |  |
| 152 | A2 preset 值域 | ContourSmoother::phase_0.cg_knock_out_count_down | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 10 / 5 |
| 153 | A3 preset 消費者 | ContourSmoother::phase_0.cg_knock_out_count_down | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgKnockOut |
| 154 | A1 preset 註冊 | ContourSmoother::phase_0.cg_use_eps_from_step | dll.c L32210 registerOptimizerParameters OptimizerSettings+20 phase0 | 一致 | 盤點複核 |  |
| 155 | A2 preset 值域 | ContourSmoother::phase_0.cg_use_eps_from_step | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 156 | A3 preset 消費者 | ContourSmoother::phase_0.cg_use_eps_from_step | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgUseEpsFromStep→CGSettings |
| 157 | A1 preset 註冊 | ContourSmoother::phase_0.cg_quad_line_srch_max_iter | dll.c L32225 registerOptimizerParameters OptimizerSettings+120 phase0 | 一致 | 盤點複核 |  |
| 158 | A2 preset 值域 | ContourSmoother::phase_0.cg_quad_line_srch_max_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 159 | A3 preset 消費者 | ContourSmoother::phase_0.cg_quad_line_srch_max_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgQuadMaxIter |
| 160 | A1 preset 註冊 | ContourSmoother::phase_0.cg_min_eps | dll.c L32240 registerOptimizerParameters OptimizerSettings+24 phase0 | 一致 | 盤點複核 |  |
| 161 | A2 preset 值域 | ContourSmoother::phase_0.cg_min_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0001 / 1e-006 |
| 162 | A3 preset 消費者 | ContourSmoother::phase_0.cg_min_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMinEps |
| 163 | A1 preset 註冊 | ContourSmoother::phase_0.cg_max_eps | dll.c L32255 registerOptimizerParameters OptimizerSettings+32 phase0 | 一致 | 盤點複核 |  |
| 164 | A2 preset 值域 | ContourSmoother::phase_0.cg_max_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 |
| 165 | A3 preset 消費者 | ContourSmoother::phase_0.cg_max_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgMaxEps |
| 166 | A1 preset 註冊 | ContourSmoother::phase_0.cg_step_fraction | dll.c L32270 registerOptimizerParameters OptimizerSettings+48 phase0 | 一致 | 盤點複核 |  |
| 167 | A2 preset 值域 | ContourSmoother::phase_0.cg_step_fraction | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 168 | A3 preset 消費者 | ContourSmoother::phase_0.cg_step_fraction | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgStepFraction |
| 169 | A1 preset 註冊 | ContourSmoother::phase_0.cg_rel_tol | dll.c L32285 registerOptimizerParameters OptimizerSettings+88 phase0 | 一致 | 盤點複核 |  |
| 170 | A2 preset 值域 | ContourSmoother::phase_0.cg_rel_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1e-005 |
| 171 | A3 preset 消費者 | ContourSmoother::phase_0.cg_rel_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgRelTol |
| 172 | A1 preset 註冊 | ContourSmoother::phase_0.cg_abs_tol | dll.c L32300 registerOptimizerParameters OptimizerSettings+96 phase0 | 一致 | 盤點複核 |  |
| 173 | A2 preset 值域 | ContourSmoother::phase_0.cg_abs_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1e-005 |
| 174 | A3 preset 消費者 | ContourSmoother::phase_0.cg_abs_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgAbsTol |
| 175 | A1 preset 註冊 | ContourSmoother::phase_0.cg_quad_line_srch_rel_tol | dll.c L32315 registerOptimizerParameters OptimizerSettings+112 phase0 | 一致 | 盤點複核 |  |
| 176 | A2 preset 值域 | ContourSmoother::phase_0.cg_quad_line_srch_rel_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.001 |
| 177 | A3 preset 消費者 | ContourSmoother::phase_0.cg_quad_line_srch_rel_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgQuadRelTol |
| 178 | A1 preset 註冊 | ContourSmoother::phase_0.cg_max_step_size | dll.c L32330 registerOptimizerParameters OptimizerSettings+128 phase0 | 一致 | 盤點複核 |  |
| 179 | A2 preset 值域 | ContourSmoother::phase_0.cg_max_step_size | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.3 |
| 180 | A3 preset 消費者 | ContourSmoother::phase_0.cg_max_step_size | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgMaxStep |
| 181 | A1 preset 註冊 | ContourSmoother::phase_0.cg_num_blind_steps | dll.c L32345 registerOptimizerParameters OptimizerSettings+68 phase0 | 一致 | 盤點複核 |  |
| 182 | A2 preset 值域 | ContourSmoother::phase_0.cg_num_blind_steps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 50 |
| 183 | A3 preset 消費者 | ContourSmoother::phase_0.cg_num_blind_steps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgBlindSteps |
| 184 | A1 preset 註冊 | ContourSmoother::phase_0.cg_num_seeing_steps | dll.c L32360 registerOptimizerParameters OptimizerSettings+72 phase0 | 一致 | 盤點複核 |  |
| 185 | A2 preset 值域 | ContourSmoother::phase_0.cg_num_seeing_steps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 2 |
| 186 | A3 preset 消費者 | ContourSmoother::phase_0.cg_num_seeing_steps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgSeeingSteps |
| 187 | A1 preset 註冊 | ContourSmoother::phase_0.cg_blind_blend_latest | dll.c L32375 registerOptimizerParameters OptimizerSettings+80 phase0 | 一致 | 盤點複核 |  |
| 188 | A2 preset 值域 | ContourSmoother::phase_0.cg_blind_blend_latest | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.5 |
| 189 | A3 preset 消費者 | ContourSmoother::phase_0.cg_blind_blend_latest | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgBlindBlend |
| 190 | A1 preset 註冊 | ContourSmoother::phase_1.cg_line_search_type | dll.c L32135 registerOptimizerParameters OptimizerSettings+104 phase1 | 一致 | 盤點複核 |  |
| 191 | A2 preset 值域 | ContourSmoother::phase_1.cg_line_search_type | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 5 |
| 192 | A3 preset 消費者 | ContourSmoother::phase_1.cg_line_search_type | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgLineType |
| 193 | A1 preset 註冊 | ContourSmoother::phase_1.cg_iter_for_restart | dll.c L32150 registerOptimizerParameters OptimizerSettings+0 phase1 | 一致 | 盤點複核 |  |
| 194 | A2 preset 值域 | ContourSmoother::phase_1.cg_iter_for_restart | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 100 / 25 / 5 |
| 195 | A3 preset 消費者 | ContourSmoother::phase_1.cg_iter_for_restart | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgRestart |
| 196 | A1 preset 註冊 | ContourSmoother::phase_1.cg_min_iter | dll.c L32165 registerOptimizerParameters OptimizerSettings+4 phase1 | 一致 | 盤點複核 |  |
| 197 | A2 preset 值域 | ContourSmoother::phase_1.cg_min_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 50 |
| 198 | A3 preset 消費者 | ContourSmoother::phase_1.cg_min_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMinIter |
| 199 | A1 preset 註冊 | ContourSmoother::phase_1.cg_max_iter | dll.c L32180 registerOptimizerParameters OptimizerSettings+8 phase1 | 一致 | 盤點複核 |  |
| 200 | A2 preset 值域 | ContourSmoother::phase_1.cg_max_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 200 / 225 |
| 201 | A3 preset 消費者 | ContourSmoother::phase_1.cg_max_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMaxIter |
| 202 | A1 preset 註冊 | ContourSmoother::phase_1.cg_knock_out_count_down | dll.c L32195 registerOptimizerParameters OptimizerSettings+12 phase1 | 一致 | 盤點複核 |  |
| 203 | A2 preset 值域 | ContourSmoother::phase_1.cg_knock_out_count_down | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 10 |
| 204 | A3 preset 消費者 | ContourSmoother::phase_1.cg_knock_out_count_down | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgKnockOut |
| 205 | A1 preset 註冊 | ContourSmoother::phase_1.cg_use_eps_from_step | dll.c L32210 registerOptimizerParameters OptimizerSettings+20 phase1 | 一致 | 盤點複核 |  |
| 206 | A2 preset 值域 | ContourSmoother::phase_1.cg_use_eps_from_step | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 207 | A3 preset 消費者 | ContourSmoother::phase_1.cg_use_eps_from_step | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgUseEpsFromStep→CGSettings |
| 208 | A1 preset 註冊 | ContourSmoother::phase_1.cg_quad_line_srch_max_iter | dll.c L32225 registerOptimizerParameters OptimizerSettings+120 phase1 | 一致 | 盤點複核 |  |
| 209 | A2 preset 值域 | ContourSmoother::phase_1.cg_quad_line_srch_max_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 210 | A3 preset 消費者 | ContourSmoother::phase_1.cg_quad_line_srch_max_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgQuadMaxIter |
| 211 | A1 preset 註冊 | ContourSmoother::phase_1.cg_min_eps | dll.c L32240 registerOptimizerParameters OptimizerSettings+24 phase1 | 一致 | 盤點複核 |  |
| 212 | A2 preset 值域 | ContourSmoother::phase_1.cg_min_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0001 / 1e-006 |
| 213 | A3 preset 消費者 | ContourSmoother::phase_1.cg_min_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMinEps |
| 214 | A1 preset 註冊 | ContourSmoother::phase_1.cg_max_eps | dll.c L32255 registerOptimizerParameters OptimizerSettings+32 phase1 | 一致 | 盤點複核 |  |
| 215 | A2 preset 值域 | ContourSmoother::phase_1.cg_max_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 |
| 216 | A3 preset 消費者 | ContourSmoother::phase_1.cg_max_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgMaxEps |
| 217 | A1 preset 註冊 | ContourSmoother::phase_1.cg_step_fraction | dll.c L32270 registerOptimizerParameters OptimizerSettings+48 phase1 | 一致 | 盤點複核 |  |
| 218 | A2 preset 值域 | ContourSmoother::phase_1.cg_step_fraction | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 219 | A3 preset 消費者 | ContourSmoother::phase_1.cg_step_fraction | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgStepFraction |
| 220 | A1 preset 註冊 | ContourSmoother::phase_1.cg_rel_tol | dll.c L32285 registerOptimizerParameters OptimizerSettings+88 phase1 | 一致 | 盤點複核 |  |
| 221 | A2 preset 值域 | ContourSmoother::phase_1.cg_rel_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1e-005 |
| 222 | A3 preset 消費者 | ContourSmoother::phase_1.cg_rel_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgRelTol |
| 223 | A1 preset 註冊 | ContourSmoother::phase_1.cg_abs_tol | dll.c L32300 registerOptimizerParameters OptimizerSettings+96 phase1 | 一致 | 盤點複核 |  |
| 224 | A2 preset 值域 | ContourSmoother::phase_1.cg_abs_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1e-005 |
| 225 | A3 preset 消費者 | ContourSmoother::phase_1.cg_abs_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgAbsTol |
| 226 | A1 preset 註冊 | ContourSmoother::phase_1.cg_quad_line_srch_rel_tol | dll.c L32315 registerOptimizerParameters OptimizerSettings+112 phase1 | 一致 | 盤點複核 |  |
| 227 | A2 preset 值域 | ContourSmoother::phase_1.cg_quad_line_srch_rel_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.001 |
| 228 | A3 preset 消費者 | ContourSmoother::phase_1.cg_quad_line_srch_rel_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgQuadRelTol |
| 229 | A1 preset 註冊 | ContourSmoother::phase_1.cg_max_step_size | dll.c L32330 registerOptimizerParameters OptimizerSettings+128 phase1 | 一致 | 盤點複核 |  |
| 230 | A2 preset 值域 | ContourSmoother::phase_1.cg_max_step_size | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.3 |
| 231 | A3 preset 消費者 | ContourSmoother::phase_1.cg_max_step_size | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgMaxStep |
| 232 | A1 preset 註冊 | ContourSmoother::phase_1.cg_num_blind_steps | dll.c L32345 registerOptimizerParameters OptimizerSettings+68 phase1 | 一致 | 盤點複核 |  |
| 233 | A2 preset 值域 | ContourSmoother::phase_1.cg_num_blind_steps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 50 |
| 234 | A3 preset 消費者 | ContourSmoother::phase_1.cg_num_blind_steps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgBlindSteps |
| 235 | A1 preset 註冊 | ContourSmoother::phase_1.cg_num_seeing_steps | dll.c L32360 registerOptimizerParameters OptimizerSettings+72 phase1 | 一致 | 盤點複核 |  |
| 236 | A2 preset 值域 | ContourSmoother::phase_1.cg_num_seeing_steps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 2 |
| 237 | A3 preset 消費者 | ContourSmoother::phase_1.cg_num_seeing_steps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgSeeingSteps |
| 238 | A1 preset 註冊 | ContourSmoother::phase_1.cg_blind_blend_latest | dll.c L32375 registerOptimizerParameters OptimizerSettings+80 phase1 | 一致 | 盤點複核 |  |
| 239 | A2 preset 值域 | ContourSmoother::phase_1.cg_blind_blend_latest | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.5 |
| 240 | A3 preset 消費者 | ContourSmoother::phase_1.cg_blind_blend_latest | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgBlindBlend |
| 241 | A1 preset 註冊 | ContourSmoother::phase_2.cg_line_search_type | dll.c L32135 registerOptimizerParameters OptimizerSettings+104 phase2 | 一致 | 盤點複核 |  |
| 242 | A2 preset 值域 | ContourSmoother::phase_2.cg_line_search_type | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0 / 5 |
| 243 | A3 preset 消費者 | ContourSmoother::phase_2.cg_line_search_type | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgLineType |
| 244 | A1 preset 註冊 | ContourSmoother::phase_2.cg_iter_for_restart | dll.c L32150 registerOptimizerParameters OptimizerSettings+0 phase2 | 一致 | 盤點複核 |  |
| 245 | A2 preset 值域 | ContourSmoother::phase_2.cg_iter_for_restart | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 100 / 25 / 5 |
| 246 | A3 preset 消費者 | ContourSmoother::phase_2.cg_iter_for_restart | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgRestart |
| 247 | A1 preset 註冊 | ContourSmoother::phase_2.cg_min_iter | dll.c L32165 registerOptimizerParameters OptimizerSettings+4 phase2 | 一致 | 盤點複核 |  |
| 248 | A2 preset 值域 | ContourSmoother::phase_2.cg_min_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 20 |
| 249 | A3 preset 消費者 | ContourSmoother::phase_2.cg_min_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMinIter |
| 250 | A1 preset 註冊 | ContourSmoother::phase_2.cg_max_iter | dll.c L32180 registerOptimizerParameters OptimizerSettings+8 phase2 | 一致 | 盤點複核 |  |
| 251 | A2 preset 值域 | ContourSmoother::phase_2.cg_max_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 200 / 300 / 500 |
| 252 | A3 preset 消費者 | ContourSmoother::phase_2.cg_max_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMaxIter |
| 253 | A1 preset 註冊 | ContourSmoother::phase_2.cg_knock_out_count_down | dll.c L32195 registerOptimizerParameters OptimizerSettings+12 phase2 | 一致 | 盤點複核 |  |
| 254 | A2 preset 值域 | ContourSmoother::phase_2.cg_knock_out_count_down | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 10 |
| 255 | A3 preset 消費者 | ContourSmoother::phase_2.cg_knock_out_count_down | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgKnockOut |
| 256 | A1 preset 註冊 | ContourSmoother::phase_2.cg_use_eps_from_step | dll.c L32210 registerOptimizerParameters OptimizerSettings+20 phase2 | 一致 | 盤點複核 |  |
| 257 | A2 preset 值域 | ContourSmoother::phase_2.cg_use_eps_from_step | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 258 | A3 preset 消費者 | ContourSmoother::phase_2.cg_use_eps_from_step | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgUseEpsFromStep→CGSettings |
| 259 | A1 preset 註冊 | ContourSmoother::phase_2.cg_quad_line_srch_max_iter | dll.c L32225 registerOptimizerParameters OptimizerSettings+120 phase2 | 一致 | 盤點複核 |  |
| 260 | A2 preset 值域 | ContourSmoother::phase_2.cg_quad_line_srch_max_iter | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1 |
| 261 | A3 preset 消費者 | ContourSmoother::phase_2.cg_quad_line_srch_max_iter | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgQuadMaxIter |
| 262 | A1 preset 註冊 | ContourSmoother::phase_2.cg_min_eps | dll.c L32240 registerOptimizerParameters OptimizerSettings+24 phase2 | 一致 | 盤點複核 |  |
| 263 | A2 preset 值域 | ContourSmoother::phase_2.cg_min_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0001 / 1e-006 |
| 264 | A3 preset 消費者 | ContourSmoother::phase_2.cg_min_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgMinEps |
| 265 | A1 preset 註冊 | ContourSmoother::phase_2.cg_max_eps | dll.c L32255 registerOptimizerParameters OptimizerSettings+32 phase2 | 一致 | 盤點複核 |  |
| 266 | A2 preset 值域 | ContourSmoother::phase_2.cg_max_eps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 |
| 267 | A3 preset 消費者 | ContourSmoother::phase_2.cg_max_eps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgMaxEps |
| 268 | A1 preset 註冊 | ContourSmoother::phase_2.cg_step_fraction | dll.c L32270 registerOptimizerParameters OptimizerSettings+48 phase2 | 一致 | 盤點複核 |  |
| 269 | A2 preset 值域 | ContourSmoother::phase_2.cg_step_fraction | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.1 |
| 270 | A3 preset 消費者 | ContourSmoother::phase_2.cg_step_fraction | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgStepFraction |
| 271 | A1 preset 註冊 | ContourSmoother::phase_2.cg_rel_tol | dll.c L32285 registerOptimizerParameters OptimizerSettings+88 phase2 | 一致 | 盤點複核 |  |
| 272 | A2 preset 值域 | ContourSmoother::phase_2.cg_rel_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 1e-005 / 2e-005 |
| 273 | A3 preset 消費者 | ContourSmoother::phase_2.cg_rel_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgRelTol |
| 274 | A1 preset 註冊 | ContourSmoother::phase_2.cg_abs_tol | dll.c L32300 registerOptimizerParameters OptimizerSettings+96 phase2 | 一致 | 盤點複核 |  |
| 275 | A2 preset 值域 | ContourSmoother::phase_2.cg_abs_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.01 / 1e-005 |
| 276 | A3 preset 消費者 | ContourSmoother::phase_2.cg_abs_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.cgAbsTol |
| 277 | A1 preset 註冊 | ContourSmoother::phase_2.cg_quad_line_srch_rel_tol | dll.c L32315 registerOptimizerParameters OptimizerSettings+112 phase2 | 一致 | 盤點複核 |  |
| 278 | A2 preset 值域 | ContourSmoother::phase_2.cg_quad_line_srch_rel_tol | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.001 |
| 279 | A3 preset 消費者 | ContourSmoother::phase_2.cg_quad_line_srch_rel_tol | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgQuadRelTol |
| 280 | A1 preset 註冊 | ContourSmoother::phase_2.cg_max_step_size | dll.c L32330 registerOptimizerParameters OptimizerSettings+128 phase2 | 一致 | 盤點複核 |  |
| 281 | A2 preset 值域 | ContourSmoother::phase_2.cg_max_step_size | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.3 |
| 282 | A3 preset 消費者 | ContourSmoother::phase_2.cg_max_step_size | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgMaxStep |
| 283 | A1 preset 註冊 | ContourSmoother::phase_2.cg_num_blind_steps | dll.c L32345 registerOptimizerParameters OptimizerSettings+68 phase2 | 一致 | 盤點複核 |  |
| 284 | A2 preset 值域 | ContourSmoother::phase_2.cg_num_blind_steps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 50 |
| 285 | A3 preset 消費者 | ContourSmoother::phase_2.cg_num_blind_steps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgBlindSteps |
| 286 | A1 preset 註冊 | ContourSmoother::phase_2.cg_num_seeing_steps | dll.c L32360 registerOptimizerParameters OptimizerSettings+72 phase2 | 一致 | 盤點複核 |  |
| 287 | A2 preset 值域 | ContourSmoother::phase_2.cg_num_seeing_steps | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 2 |
| 288 | A3 preset 消費者 | ContourSmoother::phase_2.cg_num_seeing_steps | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgSeeingSteps |
| 289 | A1 preset 註冊 | ContourSmoother::phase_2.cg_blind_blend_latest | dll.c L32375 registerOptimizerParameters OptimizerSettings+80 phase2 | 一致 | 盤點複核 |  |
| 290 | A2 preset 值域 | ContourSmoother::phase_2.cg_blind_blend_latest | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.5 |
| 291 | A3 preset 消費者 | ContourSmoother::phase_2.cg_blind_blend_latest | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | audit11 ep.cgBlindBlend |
| 292 | A1 preset 註冊 | BezierFitter::max_iterations | dll.c L33187 registerParameters CoreEngine+9480 | 一致 | 盤點複核 |  |
| 293 | A2 preset 值域 | BezierFitter::max_iterations | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 10 / 20 |
| 294 | A3 preset 消費者 | BezierFitter::max_iterations | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.bezierMaxIterations |
| 295 | A1 preset 註冊 | BezierFitter::stat_thresh_initial | dll.c L33199 registerParameters CoreEngine+9456 | 一致 | 盤點複核 |  |
| 296 | A2 preset 值域 | BezierFitter::stat_thresh_initial | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.0001 / 1e-008 |
| 297 | A3 preset 消費者 | BezierFitter::stat_thresh_initial | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.bezierStatInitial |
| 298 | A1 preset 註冊 | BezierFitter::stat_thresh_final | dll.c L33211 registerParameters CoreEngine+9464 | 一致 | 盤點複核 |  |
| 299 | A2 preset 值域 | BezierFitter::stat_thresh_final | presets_raw.json 10 組 | 一致 | 盤點複核 | 值域: 0.2 / 0.5 / 0.6 / 0.7 / 10 / 3 |
| 300 | A3 preset 消費者 | BezierFitter::stat_thresh_final | dll.c 消費者/註冊表 + src/engine.cpp/h | 一致 | 盤點複核 | ep.bezierStatThresh |
| 301 | B Config/類別 | Config 物件偏移 CoreEngine+896 | dll.c L34348 Configuration ctor 呼叫 | 一致 | 盤點複核 | VectorImage+1168 故 Config 大小 272 |
| 302 | B Config/類別 | Config+0 fixed palette byte | dll.c populateSettings L89413/L89232 | 一致 | 盤點複核 |  |
| 303 | B Config/類別 | Config+4 is_anti_aliased | dll.c L32651 註冊 CoreEngine+900 | 一致 | 盤點複核 | ctor 預設 1（機器碼 0x36c9ca211） |
| 304 | B Config/類別 | Config+8 debug byte | Configuration ctor 機器碼 0x36c9ca21b movb 0 | 一致 | 盤點複核 | 全 DLL 無寫入者，生產恆 0 |
| 305 | B Config/類別 | Config+12 shadow 閘門 ctor=1 | ctor 0x36c9ca21f movq 0x100000001 → +12 | 一致 | 盤點複核 | audit11 Settings.shadowSplit 預設 true |
| 306 | B Config/類別 | Config+16 cluster 閘門 ctor=1 | 同上 qword 高 dword | 一致 | 盤點複核 | clusterGate 既有 |
| 307 | B Config/類別 | Config+20 image_type_code | dll.c L32663 註冊 CoreEngine+916 | 一致 | 盤點複核 | ctor 0 |
| 308 | B Config/類別 | Config+232 副檔名字串 | getFilenameComponents dll.c L18517 輸出 a6 | 一致 | 盤點複核 | substr 自最後 '.' 含點、不轉小寫 |
| 309 | B Config/類別 | Config+264 類別欄位位置 | dtor 0x36c9cb0c0 字串 0xe8+32=0x108 | 一致 | 盤點複核 | 最後字串之後 int，物件尾 |
| 310 | B Config/類別 | Config+264 ctor 未初始化 | ctor 0x36c9ca0f0-0x36c9cb0c0 無 0x108(%rbx) 寫入 | 一致 | 盤點複核 | audit10 此點正確 |
| 311 | B Config/類別 | Config+264 註冊表無此欄 | registerParameters 49 參數盤點 | 一致 | 盤點複核 | audit10 此點正確 |
| 312 | B Config/類別 | Config+264 寫入者 setBaseDirectoryFrom | dll.c L29707；機器碼 0x36c971902 movl $-1,0x108(%rbx) | 一致 | 盤點複核 | audit10「無寫入者」錯誤更正 |
| 313 | B Config/類別 | Config+264 預設 -1 | 0x36c971902 | 一致 | 盤點複核 | 未知副檔名 |
| 314 | B Config/類別 | 類別表 int {0,1,1,2} | .data 0x36c9e0620 實讀 | 一致 | 盤點複核 |  |
| 315 | B Config/類別 | 副檔名表 {.gif,.jpg,.jpeg,.png} | .data 0x36c9e0640 指標表實讀 | 一致 | 盤點複核 |  |
| 316 | B Config/類別 | 比對函式 strcmp 大小寫敏感 | IAT 0xc69b8=msvcrt strcmp，thunk 0x36c9c9c88 | 一致 | 盤點複核 | .PNG 不命中 → -1 |
| 317 | B Config/類別 | .gif 類別 0 | 表索引 0 | 一致 | 盤點複核 | harness Transparency ext=.gif → 1233 節點（=audit10 cat0） |
| 318 | B Config/類別 | .jpg 類別 1 | 表索引 1 | 一致 | 盤點複核 |  |
| 319 | B Config/類別 | .jpeg 類別 1 | 表索引 2 | 一致 | 盤點複核 |  |
| 320 | B Config/類別 | .png 類別 2 | 表索引 3 | 一致 | 盤點複核 | Samples 皆 .png，audit10 cat0 為錯 |
| 321 | B Config/類別 | 其他副檔名類別 -1 | 迴圈 4 次未命中保留 -1 | 一致 | 盤點複核 | harness .bmp → 2047（同 cat2 路徑判定） |
| 322 | B Config/類別 | setBaseDirectoryFrom 呼叫者 initialize | dll.c L31955 CoreEngine::initialize | 一致 | 盤點複核 |  |
| 323 | B Config/類別 | setBaseDirectoryFrom 呼叫者 setImageFilename | dll.c L31982 | 一致 | 盤點複核 | CLI/GUI sourceExt 接線對應 |
| 324 | B Config/類別 | isProbablyNotFalsePositive 類別語意 a3=0 | dll.c L45053 | 一致 | 盤點複核 | f28 分支寬鬆 |
| 325 | B Config/類別 | isProbablyNotFalsePositive a3=1/2 | dll.c L45053 (a3-1)<=1 | 一致 | 盤點複核 | f39 分支不查 f4 |
| 326 | B Config/類別 | isProbablyNotFalsePositive a3=-1/其他 | dll.c L45053 | 一致 | 盤點複核 | f28 嚴格 + f39 查 f4 |
| 327 | B Config/類別 | isProbablyShadowingSegment 不用類別 | dll.c L45120 a3 未讀 | 一致 | 盤點複核 | flag 判定與類別無關 |
| 328 | B Config/類別 | populateSettings advanced aa_seg=0 → +12=1,+4=1 | dll.c L89344 switch a3[7] | 一致 | 盤點複核 | shadowSplit=true |
| 329 | B Config/類別 | populateSettings aa_seg=1 → +12=0,+4=1 | dll.c L89344 | 一致 | 盤點複核 | AA 無 shadow，shadowSplit=false |
| 330 | B Config/類別 | populateSettings aa_seg=2 → +12=1,+4=0 | dll.c L89344 | 一致 | 盤點複核 | 非 AA 不跑 flag |
| 331 | B Config/類別 | populateSettings +16=adv_cluster_colors | dll.c L89356 byte+32 | 一致 | 盤點複核 |  |
| 332 | B Config/類別 | Segmenter::execute fixed +12 閘門 | dll.c L77582-77661 | 一致 | 盤點複核 | 關閉跳 snap/flatten/flag/split |
| 333 | B Config/類別 | Segmenter::execute flexible +12 閘門 | dll.c L77674-77769 | 一致 | 盤點複核 | 關閉跳 cluster26/flatten/flag/split |
| 334 | B Config/類別 | Segmenter::execute flexible +16 閘門 cluster26/46 | dll.c L77674 | 一致 | 盤點複核 | clusterGate 既有 |
| 335 | B Config/類別 | Segmenter::execute fixed cluster46 只受 +8 | dll.c L77661 | 一致 | 盤點複核 |  |
| 336 | B Config/類別 | enforceMinNumPixels 尾呼叫全分支 | dll.c L77898 Segmenter::execute 尾 | 一致 | audit12已修 | audit11 誤判一致：我方先前漏尾段呼叫，audit12 補 flatten 後 mode2+renumber（logo_aa min=0 不觸發） |
| 337 | B Config/類別 | Settings.sourceExt 欄位 | src/engine.h audit11 | 一致 | 盤點複核 | 含點副檔名 |
| 338 | B Config/類別 | Settings.shadowSplit 欄位 | src/engine.h audit11 | 一致 | 盤點複核 | 預設 true 保舊行為 |
| 339 | B Config/類別 | CLI sourceExt 接線 | src/main_cli.cpp argv[1] | 一致 | 盤點複核 |  |
| 340 | B Config/類別 | GUI readSettings sourceExt 接線 | src/main_win32.cpp g_imagePath | 一致 | 盤點複核 | 未實機驗證 Win32 |
| 341 | B Config/類別 | GUI batch sourceExt 接線 | src/main_win32.cpp ext 變數 | 一致 | 盤點複核 | 未實機驗證 Win32 |
| 342 | B Config/類別 | shadowSplit=0 flexible 實測 | harness Transparency | 一致 | 盤點複核 | 93色/236路徑/2087節點=audit9 pre-flag |
| 343 | B Config/類別 | shadowSplit=0 fixed 實測 | harness Transparency paletteMode=1 | 一致 | 盤點複核 | 12色/5路徑/377節點不變（flagged=0） |
| 344 | C 上游碎段化 | Transparency 尺寸/色盤 | CLI 實測 250x250 | 一致 | 盤點複核 | 唯一 RGBA 718、半透明 3451px/254 色、alpha 256 值 |
| 345 | C 上游碎段化 | quadTree 葉數 raw 14653 | python 複算 lambda_pre=1e-4 | 一致 | 盤點複核 | audit11 straight+median 口徑；audit12 premultiply 無 median 後 overSeg enter 82（見 C2） |
| 346 | C 上游碎段化 | quadTree 葉數 median 14629 | python 複算 | 一致 | 盤點複核 | audit11 straight+median 口徑；audit12 premultiply 無 median 後 overSeg enter 82（見 C2） |
| 347 | C 上游碎段化 | overSeg 後段數 567 | VEC_DEBUG_SEG enter | 推定偏離 | 已知未修 | logo_aa med lambda_final=0.5/min=0 |
| 348 | C 上游碎段化 | SubPixel stage1 後 292 | VEC_DEBUG_SEG | 推定偏離 | 已知未修 | own/neigh 遞增上限至 20 |
| 349 | C 上游碎段化 | SubPixel stage3 後 249 | VEC_DEBUG_SEG | 推定偏離 | 已知未修 | INF mergeLoop |
| 350 | C 上游碎段化 | beaches 後 249 | VEC_DEBUG_SEG | 推定偏離 | 已知未修 | beach 未合併 |
| 351 | C 上游碎段化 | final 後 249 | VEC_DEBUG_SEG | 推定偏離 | 已知未修 | own<=4 mergeLoop 無合併 |
| 352 | C 上游碎段化 | flagged 202/249 | VEC_DEBUG_SEG flagShadow | 一致 | 盤點複核 | 決策樹判定 |
| 353 | C 上游碎段化 | cat0 keep 194/202 | audit10 實測 | 一致 | 盤點複核 | gif 類別口徑 |
| 354 | C 上游碎段化 | cat2 keep 6/202 | audit11 harness .png | 一致 | 盤點複核 | png 類別口徑，路徑 230 |
| 355 | C 上游碎段化 | flexible 路徑 230 cat2 | CLI 實測 | 推定偏離 | 已知未修 | 官方 6 路徑為 fixed 形態 |
| 356 | C 上游碎段化 | fixed 路徑 5/377 節點 | harness paletteMode=1 | 一致 | 盤點複核 | 接近官方 6/253 口徑 |
| 357 | C 上游碎段化 | preprocess 關段數 enter 603 | harness 實驗 | 一致 | 盤點複核 | audit11 實驗；audit12 已移除 median，preprocess 欄位不再驅動濾波 |
| 358 | C 上游碎段化 | noiseOrder=2 enter 571/final 241 | harness 實驗 | 一致 | 盤點複核 |  |
| 359 | C 上游碎段化 | lambdaFinal=1 enter 179 | harness 實驗 | 一致 | 盤點複核 | 敏感度：lambda 主導段數 |
| 360 | C 上游碎段化 | lambdaFinal=2 enter 57 | harness 實驗 | 一致 | 盤點複核 |  |
| 361 | C 上游碎段化 | minArea=4 enter 89 | harness 實驗 | 一致 | 盤點複核 | logo_aa preset min=0 故不強制合併 |
| 362 | C 上游碎段化 | minArea=10 enter 27 | harness 實驗 | 一致 | 盤點複核 |  |
| 363 | C 上游碎段化 | lambdaPre=0.001/0.01 段數不變 | harness 實驗 | 一致 | 盤點複核 | quadTree 非瓶頸 |
| 364 | C 上游碎段化 | QuadTree variance 公式 | dll.c L27840 computeVarianceAndSetIfTooHigh | 一致 | 盤點複核 | 母體變異數四通道和、嚴格大於才切 |
| 365 | C 上游碎段化 | QuadTree 16x16 block | dll.c L62204 preSegmentation | 一致 | 盤點複核 |  |
| 366 | C 上游碎段化 | PixelSegmenter initialize lambda factor | dll.c L62257 exp(log(final/init)/(iter*rise)) | 一致 | 盤點複核 |  |
| 367 | C 上游碎段化 | stepLambda 封頂 final | dll.c L62286 fminf | 一致 | 盤點複核 |  |
| 368 | C 上游碎段化 | overSegmentation 迴圈序 | dll.c L62955 pre→update→50 iter→update→mode2→compact | 一致 | 盤點複核 |  |
| 369 | C 上游碎段化 | overSeg diag 僅非 AA | dll.c L77572 AA 傳 0、L77838 非 AA 傳 use_over_seg | 一致 | 盤點複核 |  |
| 370 | C 上游碎段化 | considerMergeAndSwap metric<lambda | dll.c L62531 | 一致 | 盤點複核 | Ward metric |
| 371 | C 上游碎段化 | considerMergeAndSwap forced min | dll.c L62531 lambda==final 且任一段<min | 一致 | 盤點複核 | logo_aa min=0 不觸發 |
| 372 | C 上游碎段化 | swap mean 距離嚴格更近 | dll.c L62531 255/n 尺度 | 一致 | 盤點複核 | 正規化等比 |
| 373 | C 上游碎段化 | mergeAndSwapLoop mode0 右/下 | dll.c L62713 neighbors4 前二 | 一致 | 盤點複核 |  |
| 374 | C 上游碎段化 | mergeAndSwapLoop mode1 neighbors8 | dll.c L62713 | 一致 | 盤點複核 |  |
| 375 | C 上游碎段化 | mergeAndSwapLoop mode2 右/下強制 | dll.c L62713 | 一致 | 盤點複核 |  |
| 376 | C 上游碎段化 | renumber 週期 logo_aa=5 | preset num_iter_btwn_renum | 一致 | 盤點複核 |  |
| 377 | C 上游碎段化 | SubPixel execute maxIter=20 | ctor +0=20 dll.c L78513 | 一致 | 盤點複核 |  |
| 378 | C 上游碎段化 | SubPixel stage1 own=neigh=iter+1 | dll.c L80616 | 一致 | 盤點複核 |  |
| 379 | C 上游碎段化 | SubPixel stage2 own=iter+1 neigh=INF | dll.c L80616 | 一致 | 盤點複核 |  |
| 380 | C 上游碎段化 | SubPixel stage3 own=neigh=INF | dll.c L80616 | 一致 | 盤點複核 |  |
| 381 | C 上游碎段化 | connected24 階段 preset 0 不跑 | dll.c L80616 a12[3] 閘門 | 一致 | 已知未修 | =1 未實作 |
| 382 | C 上游碎段化 | beaches 排程 | dll.c L80616 splitAndMergeBeaches | 一致 | 盤點複核 |  |
| 383 | C 上游碎段化 | diagonal 後 rebuild+own<=4 | dll.c L80860 | 一致 | 盤點複核 |  |
| 384 | C 上游碎段化 | mergeLoop own 資格 total<=limit | dll.c L78878 seg+8 | 一致 | 盤點複核 | connected24 時 interior |
| 385 | C 上游碎段化 | mergeLoop neigh 資格 total<=limit | dll.c L78878 | 一致 | 盤點複核 |  |
| 386 | C 上游碎段化 | computeMergeMetric 公式 | dll.c L78842 interior(ref)-segmentCost+boundary | 一致 | 盤點複核 |  |
| 387 | C 上游碎段化 | computeInteriorCost 公式 | dll.c L66463 | 一致 | 盤點複核 | interior 統計、負方差夾 0 |
| 388 | C 上游碎段化 | computeSegmentCost=interior+boundary | dll.c L66571 | 一致 | 盤點複核 |  |
| 389 | C 上游碎段化 | computeBoundaryCost cache/重算雙路 | dll.c L66834 a3 旗標 | 推定偏離 | 已知未修 | 我方新鮮值近似 cache |
| 390 | C 上游碎段化 | computePixelCost self-weight 懲罰 | dll.c L66706 +96/+100/+104 | 一致 | 盤點複核 | audit11 ep 欄位 |
| 391 | C 上游碎段化 | clusterColors margin 門檻 | dll.c L79327 | 一致 | 盤點複核 | audit11 ep.colorClusterMargin |
| 392 | C 上游碎段化 | cluster big interior>2 上限 100 | segment-identity §6 | 一致 | 盤點複核 |  |
| 393 | C 上游碎段化 | flatten 同 paletteIndex 4 連通 | dll.c L70700 flattenTo | 一致 | 盤點複核 | flexible 249→249 無合併：量化色皆異 |
| 394 | C 上游碎段化 | generatePalette 量化去重 | dll.c L66269 | 一致 | 盤點複核 |  |
| 395 | C 上游碎段化 | 官方 Sample Output 6 路徑 3 不透明色 | Sample Output SVG 盤點 audit10 | 一致 | 盤點複核 | fixed 形態，非 flexible 口徑 |
| 396 | C 上游碎段化 | flexible 不應等於官方 253 | 規格推論 | 一致 | 盤點複核 | 逐段量化色保留 |
| 397 | C 上游碎段化 | 上游段數原版無直接證據 | DLL 無段數輸出 | 證據不足 | 已知未修 | 不以節點反推門檻、不擬合 |
| 398 | C 上游碎段化 | 碎段根因判定 | audit11 實驗矩陣 | 推定偏離 | 已知未修 | alpha 漸層+lambda_final 0.5+min0+cat2 嚴格 keep 共同造成；無絕對證據改門檻 |
| 399 | D engine 常數 | engine.cpp:24 常數 3.14159265358979323846 | src/engine.cpp:24 | 一致 | 盤點複核 | const double PI = 3.14159265358979323846; |
| 400 | D engine 常數 | engine.cpp:238 常數 1.0 | src/engine.cpp:238 | 一致 | 盤點複核 | double frac = std::min(1.0, 2.0 * s / 50.0); |
| 401 | D engine 常數 | engine.cpp:238 常數 2.0 | src/engine.cpp:238 | 一致 | 盤點複核 | double frac = std::min(1.0, 2.0 * s / 50.0); |
| 402 | D engine 常數 | engine.cpp:238 常數 50.0 | src/engine.cpp:238 | 一致 | 盤點複核 | double frac = std::min(1.0, 2.0 * s / 50.0); |
| 403 | D engine 常數 | engine.cpp:241 常數 0.5 | src/engine.cpp:241 | 一致 | 盤點複核 | if (m != 0 && task == 1) result = result * 0.5 + 0.5; |
| 404 | D engine 常數 | engine.cpp:241 常數 0.5 | src/engine.cpp:241 | 一致 | 盤點複核 | if (m != 0 && task == 1) result = result * 0.5 + 0.5; |
| 405 | D engine 常數 | engine.cpp:270 常數 0.5 | src/engine.cpp:270 | 一致 | 盤點複核 | if (task == 1 && m != 0) result *= 0.5; |
| 406 | D engine 常數 | engine.cpp:272 常數 0.1 | src/engine.cpp:272 | 一致 | 盤點複核 | if (m == 10) result = result * 0.1 + 0.8; |
| 407 | D engine 常數 | engine.cpp:272 常數 0.8 | src/engine.cpp:272 | 一致 | 盤點複核 | if (m == 10) result = result * 0.1 + 0.8; |
| 408 | D engine 常數 | engine.cpp:273 常數 0.6 | src/engine.cpp:273 | 一致 | 盤點複核 | else result = result * 0.6 + 0.2; |
| 409 | D engine 常數 | engine.cpp:273 常數 0.2 | src/engine.cpp:273 | 一致 | 盤點複核 | else result = result * 0.6 + 0.2; |
| 410 | D engine 常數 | engine.cpp:282 常數 0.5 | src/engine.cpp:282 | 一致 | 盤點複核 | int pct = (int)(frac * 100 + 0.5); // B24 |
| 411 | D engine 常數 | engine.cpp:286 常數 50.0 | src/engine.cpp:286 | 一致 | 盤點複核 | int s = den <= 0 ? 50 : (int)(50.0 * double(num) / double(den) + 0.5); |
| 412 | D engine 常數 | engine.cpp:286 常數 0.5 | src/engine.cpp:286 | 一致 | 盤點複核 | int s = den <= 0 ? 50 : (int)(50.0 * double(num) / double(den) + 0.5); |
| 413 | D engine 常數 | engine.cpp:290 常數 500.0 | src/engine.cpp:290 | 一致 | 盤點複核 | int s = den <= 0 ? 500 : (int)(500.0 * double(num) / double(den) + 0.5); |
| 414 | D engine 常數 | engine.cpp:290 常數 0.5 | src/engine.cpp:290 | 一致 | 盤點複核 | int s = den <= 0 ? 500 : (int)(500.0 * double(num) / double(den) + 0.5); |
| 415 | D engine 常數 | engine.cpp:306 常數 255.0 | src/engine.cpp:306 | 一致 | 盤點複核 | v /= 255.0; |
| 416 | D engine 常數 | engine.cpp:307 常數 0.04045 | src/engine.cpp:307 | 一致 | 盤點複核 | return v <= 0.04045 ? v / 12.92 : std::pow((v + 0.055) / 1.055, 2.4); |
| 417 | D engine 常數 | engine.cpp:307 常數 12.92 | src/engine.cpp:307 | 一致 | 盤點複核 | return v <= 0.04045 ? v / 12.92 : std::pow((v + 0.055) / 1.055, 2.4); |
| 418 | D engine 常數 | engine.cpp:307 常數 0.055 | src/engine.cpp:307 | 一致 | 盤點複核 | return v <= 0.04045 ? v / 12.92 : std::pow((v + 0.055) / 1.055, 2.4); |
| 419 | D engine 常數 | engine.cpp:307 常數 1.055 | src/engine.cpp:307 | 一致 | 盤點複核 | return v <= 0.04045 ? v / 12.92 : std::pow((v + 0.055) / 1.055, 2.4); |
| 420 | D engine 常數 | engine.cpp:307 常數 2.4 | src/engine.cpp:307 | 一致 | 盤點複核 | return v <= 0.04045 ? v / 12.92 : std::pow((v + 0.055) / 1.055, 2.4); |
| 421 | D engine 常數 | engine.cpp:310 常數 0.4124 | src/engine.cpp:310 | 一致 | 盤點複核 | double X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047; |
| 422 | D engine 常數 | engine.cpp:310 常數 0.3576 | src/engine.cpp:310 | 一致 | 盤點複核 | double X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047; |
| 423 | D engine 常數 | engine.cpp:310 常數 0.1805 | src/engine.cpp:310 | 一致 | 盤點複核 | double X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047; |
| 424 | D engine 常數 | engine.cpp:310 常數 0.95047 | src/engine.cpp:310 | 一致 | 盤點複核 | double X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047; |
| 425 | D engine 常數 | engine.cpp:311 常數 0.2126 | src/engine.cpp:311 | 一致 | 盤點複核 | double Y = (R * 0.2126 + G * 0.7152 + B * 0.0722); |
| 426 | D engine 常數 | engine.cpp:311 常數 0.7152 | src/engine.cpp:311 | 一致 | 盤點複核 | double Y = (R * 0.2126 + G * 0.7152 + B * 0.0722); |
| 427 | D engine 常數 | engine.cpp:311 常數 0.0722 | src/engine.cpp:311 | 一致 | 盤點複核 | double Y = (R * 0.2126 + G * 0.7152 + B * 0.0722); |
| 428 | D engine 常數 | engine.cpp:312 常數 0.0193 | src/engine.cpp:312 | 一致 | 盤點複核 | double Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; |
| 429 | D engine 常數 | engine.cpp:312 常數 0.1192 | src/engine.cpp:312 | 一致 | 盤點複核 | double Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; |
| 430 | D engine 常數 | engine.cpp:312 常數 0.9505 | src/engine.cpp:312 | 一致 | 盤點複核 | double Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; |
| 431 | D engine 常數 | engine.cpp:312 常數 1.08883 | src/engine.cpp:312 | 一致 | 盤點複核 | double Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; |
| 432 | D engine 常數 | engine.cpp:313 常數 0.008856 | src/engine.cpp:313 | 一致 | 盤點複核 | auto f = [](double t) { return t > 0.008856 ? std::cbrt(t) : 7.787 * t + 16.0 / 116.0; }; |
| 433 | D engine 常數 | engine.cpp:313 常數 7.787 | src/engine.cpp:313 | 一致 | 盤點複核 | auto f = [](double t) { return t > 0.008856 ? std::cbrt(t) : 7.787 * t + 16.0 / 116.0; }; |
| 434 | D engine 常數 | engine.cpp:313 常數 16.0 | src/engine.cpp:313 | 一致 | 盤點複核 | auto f = [](double t) { return t > 0.008856 ? std::cbrt(t) : 7.787 * t + 16.0 / 116.0; }; |
| 435 | D engine 常數 | engine.cpp:313 常數 116.0 | src/engine.cpp:313 | 一致 | 盤點複核 | auto f = [](double t) { return t > 0.008856 ? std::cbrt(t) : 7.787 * t + 16.0 / 116.0; }; |
| 436 | D engine 常數 | engine.cpp:329 常數 255.0 | src/engine.cpp:329 | 一致 | 盤點複核 | out[0] = c.r / 255.0; out[1] = c.g / 255.0; out[2] = c.b / 255.0; out[3] = c.a / 255.0; |
| 437 | D engine 常數 | engine.cpp:329 常數 255.0 | src/engine.cpp:329 | 一致 | 盤點複核 | out[0] = c.r / 255.0; out[1] = c.g / 255.0; out[2] = c.b / 255.0; out[3] = c.a / 255.0; |
| 438 | D engine 常數 | engine.cpp:329 常數 255.0 | src/engine.cpp:329 | 一致 | 盤點複核 | out[0] = c.r / 255.0; out[1] = c.g / 255.0; out[2] = c.b / 255.0; out[3] = c.a / 255.0; |
| 439 | D engine 常數 | engine.cpp:329 常數 255.0 | src/engine.cpp:329 | 一致 | 盤點複核 | out[0] = c.r / 255.0; out[1] = c.g / 255.0; out[2] = c.b / 255.0; out[3] = c.a / 255.0; |
| 440 | D engine 常數 | engine.cpp:338 常數 0.0032 | src/engine.cpp:338 | 一致 | 盤點複核 | double scale = 42, floorW = 0.0032; // audit11 preset 消費者（全 preset 恆定） |
| 441 | D engine 常數 | engine.cpp:340 常數 255.0 | src/engine.cpp:340 | 一致 | 盤點複核 | double intensity = bytes[(size_t)y * width + x] / 255.0; |
| 442 | D engine 常數 | engine.cpp:341 常數 1.0 | src/engine.cpp:341 | 一致 | 盤點複核 | return std::max(floorW, 1.0 - scale * intensity); |
| 443 | D engine 常數 | engine.cpp:344 常數 0.0032 | src/engine.cpp:344 | 一致 | 盤點複核 | EdgeImage computeEdgeImage(const Image& img, double scale = 42, double floorW = 0.0032) { |
| 444 | D engine 常數 | engine.cpp:363 常數 255.0 | src/engine.cpp:363 | 一致 | 盤點複核 | double v = std::sqrt(S) * 255.0 / 3.464101615137754; // √12（確定常數） |
| 445 | D engine 常數 | engine.cpp:363 常數 3.464101615137754 | src/engine.cpp:363 | 一致 | 盤點複核 | double v = std::sqrt(S) * 255.0 / 3.464101615137754; // √12（確定常數） |
| 446 | D engine 常數 | engine.cpp:364 常數 0.0 | src/engine.cpp:364 | 一致 | 盤點複核 | e.bytes[(size_t)y * img.width + x] = uint8_t(std::max(0.0, std::min(255.0, std::trunc(v)))); |
| 447 | D engine 常數 | engine.cpp:364 常數 255.0 | src/engine.cpp:364 | 一致 | 盤點複核 | e.bytes[(size_t)y * img.width + x] = uint8_t(std::max(0.0, std::min(255.0, std::trunc(v)))); |
| 448 | D engine 常數 | engine.cpp:393 常數 0.5 | src/engine.cpp:393 | 一致 | 盤點複核 | if (d2 <= 0) { r.w = {0.5, 0.5}; for (int ch = 0; ch < 4; ++ch) r.pred[ch] = colors[0][ch]; return r; } |
| 449 | D engine 常數 | engine.cpp:393 常數 0.5 | src/engine.cpp:393 | 一致 | 盤點複核 | if (d2 <= 0) { r.w = {0.5, 0.5}; for (int ch = 0; ch < 4; ++ch) r.pred[ch] = colors[0][ch]; return r; } |
| 450 | D engine 常數 | engine.cpp:395 常數 0.01 | src/engine.cpp:395 | 一致 | 盤點複核 | t = tRaw + (1 - 2 * tRaw) * 0.01 / (d2 + 0.02); |
| 451 | D engine 常數 | engine.cpp:395 常數 0.02 | src/engine.cpp:395 | 一致 | 盤點複核 | t = tRaw + (1 - 2 * tRaw) * 0.01 / (d2 + 0.02); |
| 452 | D engine 常數 | engine.cpp:396 常數 0.0 | src/engine.cpp:396 | 一致 | 盤點複核 | t = std::max(0.0, std::min(1.0, t)); |
| 453 | D engine 常數 | engine.cpp:396 常數 1.0 | src/engine.cpp:396 | 一致 | 盤點複核 | t = std::max(0.0, std::min(1.0, t)); |
| 454 | D engine 常數 | engine.cpp:408 常數 0.01 | src/engine.cpp:408 | 一致 | 盤點複核 | A[i][j] = sum + (i == j ? 0.01 : 0); |
| 455 | D engine 常數 | engine.cpp:434 常數 1e-18 | src/engine.cpp:434 | 一致 | 盤點複核 | if (std::fabs(M[piv][col]) < 1e-18) continue; |
| 456 | D engine 常數 | engine.cpp:442 常數 1e-18 | src/engine.cpp:442 | 一致 | 盤點複核 | for (int i = 0; i < n; ++i) w[i] = std::fabs(M[i][i]) > 1e-18 ? M[i][N] / M[i][i] : 0; |
| 457 | D engine 常數 | engine.cpp:443 常數 0.0001 | src/engine.cpp:443 | 一致 | 盤點複核 | int worst = -1; double worstW = -0.0001; |
| 458 | D engine 常數 | engine.cpp:500 常數 1.0 | src/engine.cpp:500 | 一致 | 盤點複核 | double w = (antiAliased && edge) ? edge->weightAt(x, y) : 1.0; |
| 459 | D engine 常數 | engine.cpp:507 常數 2.0 | src/engine.cpp:507 | 一致 | 盤點複核 | if (c < 2.0) continue; |
| 460 | D engine 常數 | engine.cpp:539 常數 9973.0 | src/engine.cpp:539 | 一致 | 盤點複核 | double next() { state = (state * 2003) % 9973; return state / 9973.0; } |
| 461 | D engine 常數 | engine.cpp:558 常數 1.0 | src/engine.cpp:558 | 一致 | 盤點複核 | e.w += (antiAliased && edge) ? edge->weightAt(x, y) : 1.0; |
| 462 | D engine 常數 | engine.cpp:560 常數 255.0 | src/engine.cpp:560 | 一致 | 盤點複核 | e.inten += (antiAliased && edge) ? edge->bytes[(size_t)y * img.width + x] / 255.0 : 1.0; |
| 463 | D engine 常數 | engine.cpp:560 常數 1.0 | src/engine.cpp:560 | 一致 | 盤點複核 | e.inten += (antiAliased && edge) ? edge->bytes[(size_t)y * img.width + x] / 255.0 : 1.0; |
| 464 | D engine 常數 | engine.cpp:581 常數 1.0 | src/engine.cpp:581 | 一致 | 盤點複核 | ctr[i][3] = 1.0; |
| 465 | D engine 常數 | engine.cpp:597 常數 0.0 | src/engine.cpp:597 | 一致 | 盤點複核 | if (finalAssign) std::fill(clusterW.begin(), clusterW.end(), 0.0); |
| 466 | D engine 常數 | engine.cpp:599 常數 1e100 | src/engine.cpp:599 | 一致 | 盤點複核 | int best = 0; double bestD = 1e100; |
| 467 | D engine 常數 | engine.cpp:620 常數 1.0 | src/engine.cpp:620 | 一致 | 盤點複核 | ctr[i][3] = 1.0; |
| 468 | D engine 常數 | engine.cpp:631 常數 0.01 | src/engine.cpp:631 | 一致 | 盤點複核 | if (maxMove < 0.01) converged = true; |
| 469 | D engine 常數 | engine.cpp:636 常數 0.0 | src/engine.cpp:636 | 一致 | 盤點複核 | if (lastSw[i] == 0.0) ctr[i] = {0, 0, 0, 0}; |
| 470 | D engine 常數 | engine.cpp:711 常數 1.0 | src/engine.cpp:711 | 一致 | 盤點複核 | cand.logCost = std::log10(T + 1.0); |
| 471 | D engine 常數 | engine.cpp:716 常數 0.0 | src/engine.cpp:716 | 一致 | 盤點複核 | auto q = [](double v) { return uint8_t(std::max(0.0, std::min(255.0, std::floor(v * 255.0 + 0.5)))); }; |
| 472 | D engine 常數 | engine.cpp:716 常數 255.0 | src/engine.cpp:716 | 一致 | 盤點複核 | auto q = [](double v) { return uint8_t(std::max(0.0, std::min(255.0, std::floor(v * 255.0 + 0.5)))); }; |
| 473 | D engine 常數 | engine.cpp:716 常數 255.0 | src/engine.cpp:716 | 一致 | 盤點複核 | auto q = [](double v) { return uint8_t(std::max(0.0, std::min(255.0, std::floor(v * 255.0 + 0.5)))); }; |
| 474 | D engine 常數 | engine.cpp:716 常數 0.5 | src/engine.cpp:716 | 一致 | 盤點複核 | auto q = [](double v) { return uint8_t(std::max(0.0, std::min(255.0, std::floor(v * 255.0 + 0.5)))); }; |
| 475 | D engine 常數 | engine.cpp:723 常數 2.69034 | src/engine.cpp:723 | 一致 | 盤點複核 | if (f[50] < 2.69034) { |
| 476 | D engine 常數 | engine.cpp:724 常數 1.73555 | src/engine.cpp:724 | 一致 | 盤點複核 | if (f[50] < 1.73555) { |
| 477 | D engine 常數 | engine.cpp:725 常數 217.677 | src/engine.cpp:725 | 一致 | 盤點複核 | if (f[51] >= 217.677) return 2; |
| 478 | D engine 常數 | engine.cpp:726 常數 35.25 | src/engine.cpp:726 | 一致 | 盤點複核 | return f[37] >= 35.25 ? 2 : 3; |
| 479 | D engine 常數 | engine.cpp:728 常數 995.704 | src/engine.cpp:728 | 一致 | 盤點複核 | if (f[51] >= 995.704 // f[36] < 2.5) return 2; |
| 480 | D engine 常數 | engine.cpp:728 常數 2.5 | src/engine.cpp:728 | 一致 | 盤點複核 | if (f[51] >= 995.704 // f[36] < 2.5) return 2; |
| 481 | D engine 常數 | engine.cpp:729 常數 0.351533 | src/engine.cpp:729 | 一致 | 盤點複核 | if (f[39] >= 0.351533) { |
| 482 | D engine 常數 | engine.cpp:730 常數 0.938407 | src/engine.cpp:730 | 一致 | 盤點複核 | if (f[13] < 0.938407) return f[50] < 2.52056 ? 13 : 4; |
| 483 | D engine 常數 | engine.cpp:730 常數 2.52056 | src/engine.cpp:730 | 一致 | 盤點複核 | if (f[13] < 0.938407) return f[50] < 2.52056 ? 13 : 4; |
| 484 | D engine 常數 | engine.cpp:735 常數 0.288933 | src/engine.cpp:735 | 一致 | 盤點複核 | if (f[40] < 0.288933) { |
| 485 | D engine 常數 | engine.cpp:736 常數 0.333629 | src/engine.cpp:736 | 一致 | 盤點複核 | if (f[39] < 0.333629) return 3; |
| 486 | D engine 常數 | engine.cpp:737 常數 6.5 | src/engine.cpp:737 | 一致 | 盤點複核 | if (f[15] < 6.5) { |
| 487 | D engine 常數 | engine.cpp:738 常數 2.2514 | src/engine.cpp:738 | 一致 | 盤點複核 | if (f[12] < 2.2514) { |
| 488 | D engine 常數 | engine.cpp:739 常數 3.5 | src/engine.cpp:739 | 一致 | 盤點複核 | if (f[36] >= 3.5) return f[39] >= 0.413465 ? 4 : 3; |
| 489 | D engine 常數 | engine.cpp:739 常數 0.413465 | src/engine.cpp:739 | 一致 | 盤點複核 | if (f[36] >= 3.5) return f[39] >= 0.413465 ? 4 : 3; |
| 490 | D engine 常數 | engine.cpp:746 常數 2.04511 | src/engine.cpp:746 | 一致 | 盤點複核 | if (f[13] >= 2.04511) { |
| 491 | D engine 常數 | engine.cpp:747 常數 7.5 | src/engine.cpp:747 | 一致 | 盤點複核 | if (f[36] >= 7.5) return 13; |
| 492 | D engine 常數 | engine.cpp:748 常數 3.56775 | src/engine.cpp:748 | 一致 | 盤點複核 | if (f[50] < 3.56775) return f[51] >= 3296.27 ? 2 : 13; |
| 493 | D engine 常數 | engine.cpp:748 常數 3296.27 | src/engine.cpp:748 | 一致 | 盤點複核 | if (f[50] < 3.56775) return f[51] >= 3296.27 ? 2 : 13; |
| 494 | D engine 常數 | engine.cpp:749 常數 0.160751 | src/engine.cpp:749 | 一致 | 盤點複核 | return f[41] >= 0.160751 ? 13 : 5; |
| 495 | D engine 常數 | engine.cpp:751 常數 7.5 | src/engine.cpp:751 | 一致 | 盤點複核 | if (f[15] >= 7.5) { |
| 496 | D engine 常數 | engine.cpp:752 常數 5.5 | src/engine.cpp:752 | 一致 | 盤點複核 | if (f[36] >= 5.5) { |
| 497 | D engine 常數 | engine.cpp:753 常數 8.5 | src/engine.cpp:753 | 一致 | 盤點複核 | if (f[3] >= 8.5) return f[44] >= 0.129347 ? 9 : 8; |
| 498 | D engine 常數 | engine.cpp:753 常數 0.129347 | src/engine.cpp:753 | 一致 | 盤點複核 | if (f[3] >= 8.5) return f[44] >= 0.129347 ? 9 : 8; |
| 499 | D engine 常數 | engine.cpp:754 常數 6.5 | src/engine.cpp:754 | 一致 | 盤點複核 | if (f[16] < 6.5) return 13; |
| 500 | D engine 常數 | engine.cpp:755 常數 0.313304 | src/engine.cpp:755 | 一致 | 盤點複核 | return f[42] >= 0.313304 ? 7 : 6; |
| 501 | D engine 常數 | engine.cpp:757 常數 0.136787 | src/engine.cpp:757 | 一致 | 盤點複核 | return f[41] >= 0.136787 ? 4 : 5; |
| 502 | D engine 常數 | engine.cpp:759 常數 2004.84 | src/engine.cpp:759 | 一致 | 盤點複核 | if (f[51] >= 2004.84) return f[0] >= 986 ? 3 : 2; |
| 503 | D engine 常數 | engine.cpp:760 常數 6.5 | src/engine.cpp:760 | 一致 | 盤點複核 | if (f[36] < 6.5) return 13; |
| 504 | D engine 常數 | engine.cpp:761 常數 1.24186 | src/engine.cpp:761 | 一致 | 盤點複核 | return f[10] >= 1.24186 ? 13 : 8; |
| 505 | D engine 常數 | engine.cpp:806 常數 1e6 | src/engine.cpp:806 | 一致 | 盤點複核 | arr[0] = {1e6, -1}; arr[1] = {1e6, -1}; |
| 506 | D engine 常數 | engine.cpp:806 常數 1e6 | src/engine.cpp:806 | 一致 | 盤點複核 | arr[0] = {1e6, -1}; arr[1] = {1e6, -1}; |
| 507 | D engine 常數 | engine.cpp:826 常數 1e100 | src/engine.cpp:826 | 一致 | 盤點複核 | double mn = 1e100, mx = -1e100; |
| 508 | D engine 常數 | engine.cpp:826 常數 1e100 | src/engine.cpp:826 | 一致 | 盤點複核 | double mn = 1e100, mx = -1e100; |
| 509 | D engine 常數 | engine.cpp:831 常數 1e100 | src/engine.cpp:831 | 一致 | 盤點複核 | double m = 1e100; |
| 510 | D engine 常數 | engine.cpp:898 常數 1.0 | src/engine.cpp:898 | 一致 | 盤點複核 | metric -= sizePenaltyWeight * (std::pow(1.0 / A.n, sizePenaltyPower) + |
| 511 | D engine 常數 | engine.cpp:899 常數 1.0 | src/engine.cpp:899 | 一致 | 盤點複核 | std::pow(1.0 / B.n, sizePenaltyPower) - |
| 512 | D engine 常數 | engine.cpp:900 常數 1.0 | src/engine.cpp:900 | 一致 | 盤點複核 | std::pow(1.0 / (A.n + B.n), sizePenaltyPower)); |
| 513 | D engine 常數 | engine.cpp:1001 常數 0.0 | src/engine.cpp:1001 | 一致 | 盤點複核 | x1 < 0 // y1 < 0 // x1 >= W // y1 >= H) return 0.0; |
| 514 | D engine 常數 | engine.cpp:1008 常數 255.0 | src/engine.cpp:1008 | 一致 | 盤點複核 | double d = (b0[ch] - 2 * bm[ch] + b1[ch]) / 255.0; |
| 515 | D engine 常數 | engine.cpp:1371 常數 255.0 | src/engine.cpp:1371 | 一致 | 盤點複核 | sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0; |
| 516 | D engine 常數 | engine.cpp:1383 常數 0.0 | src/engine.cpp:1383 | 一致 | 盤點複核 | if (S.n <= 0) return 0.0; |
| 517 | D engine 常數 | engine.cpp:1387 常數 0.0 | src/engine.cpp:1387 | 一致 | 盤點複核 | cost += std::max(0.0, c.Q[ch] - S.n * mean * mean); |
| 518 | D engine 常數 | engine.cpp:1409 常數 1e100 | src/engine.cpp:1409 | 一致 | 盤點複核 | if (nIds == 0) return 1e100; |
| 519 | D engine 常數 | engine.cpp:1425 常數 0.0 | src/engine.cpp:1425 | 一致 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 520 | D engine 常數 | engine.cpp:1426 常數 0.0 | src/engine.cpp:1426 | 一致 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); |
| 521 | D engine 常數 | engine.cpp:1440 常數 0.0 | src/engine.cpp:1440 | 一致 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 522 | D engine 常數 | engine.cpp:1441 常數 0.0 | src/engine.cpp:1441 | 一致 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); |
| 523 | D engine 常數 | engine.cpp:1462 常數 1e100 | src/engine.cpp:1462 | 一致 | 盤點複核 | if (nIds == 0) return 1e100; |
| 524 | D engine 常數 | engine.cpp:1480 常數 0.0 | src/engine.cpp:1480 | 一致 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 525 | D engine 常數 | engine.cpp:1481 常數 0.0 | src/engine.cpp:1481 | 一致 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); |
| 526 | D engine 常數 | engine.cpp:1637 常數 1.2 | src/engine.cpp:1637 | 一致 | 盤點複核 | if ((double)axisHits / (double)remaining.size() > 1.2) continue; |
| 527 | D engine 常數 | engine.cpp:1680 常數 1e100 | src/engine.cpp:1680 | 一致 | 盤點複核 | int best = 0; double bestD = 1e100; |
| 528 | D engine 常數 | engine.cpp:1711 常數 1e-12 | src/engine.cpp:1711 | 一致 | 盤點複核 | return l < 1e-12 ? Point{1, 0} : Point{a.x / l, a.y / l}; |
| 529 | D engine 常數 | engine.cpp:1840 常數 0.3 | src/engine.cpp:1840 | 一致 | 盤點複核 | double maxStep = 0.3, minEps = 1e-6, maxEps = 0.01; |
| 530 | D engine 常數 | engine.cpp:1840 常數 1e-6 | src/engine.cpp:1840 | 一致 | 盤點複核 | double maxStep = 0.3, minEps = 1e-6, maxEps = 0.01; |
| 531 | D engine 常數 | engine.cpp:1840 常數 0.01 | src/engine.cpp:1840 | 一致 | 盤點複核 | double maxStep = 0.3, minEps = 1e-6, maxEps = 0.01; |
| 532 | D engine 常數 | engine.cpp:1841 常數 1e-5 | src/engine.cpp:1841 | 一致 | 盤點複核 | double relTol = 1e-5, absTol = 1e-5, quadRelTol = 0.001; |
| 533 | D engine 常數 | engine.cpp:1841 常數 1e-5 | src/engine.cpp:1841 | 一致 | 盤點複核 | double relTol = 1e-5, absTol = 1e-5, quadRelTol = 0.001; |
| 534 | D engine 常數 | engine.cpp:1841 常數 0.001 | src/engine.cpp:1841 | 一致 | 盤點複核 | double relTol = 1e-5, absTol = 1e-5, quadRelTol = 0.001; |
| 535 | D engine 常數 | engine.cpp:1845 常數 0.5 | src/engine.cpp:1845 | 一致 | 盤點複核 | double blindBlend = 0.5, stepFraction = 0.1; |
| 536 | D engine 常數 | engine.cpp:1845 常數 0.1 | src/engine.cpp:1845 | 一致 | 盤點複核 | double blindBlend = 0.5, stepFraction = 0.1; |
| 537 | D engine 常數 | engine.cpp:1913 常數 0.5 | src/engine.cpp:1913 | 一致 | 盤點複核 | eps = std::min(cs.maxEps, std::max(cs.minEps, eps * 0.5)); |
| 538 | D engine 常數 | engine.cpp:1940 常數 0.8 | src/engine.cpp:1940 | 一致 | 盤點複核 | step *= 0.8; // 硬編碼（確定），先夾後乘 |
| 539 | D engine 常數 | engine.cpp:1977 常數 1e-30 | src/engine.cpp:1977 | 一致 | 盤點複核 | double beta = (ggOld < 1e-30 // !std::isfinite(ggNew)) ? 0 : ggNew / ggOld; // audit5防護 |
| 540 | D engine 常數 | engine.cpp:2002 常數 0.611194 | src/engine.cpp:2002 | 一致 | 盤點複核 | if (C >= 0.611194) { |
| 541 | D engine 常數 | engine.cpp:2003 常數 0.5 | src/engine.cpp:2003 | 一致 | 盤點複核 | if (M >= 0.5) { |
| 542 | D engine 常數 | engine.cpp:2004 常數 0.097537 | src/engine.cpp:2004 | 一致 | 盤點複核 | if (!(m < 0.097537)) return false; |
| 543 | D engine 常數 | engine.cpp:2005 常數 1.42496 | src/engine.cpp:2005 | 一致 | 盤點複核 | if (C < 1.42496 && T >= 0.122841 && S >= 0.445642) return F < 0.0046405; |
| 544 | D engine 常數 | engine.cpp:2005 常數 0.122841 | src/engine.cpp:2005 | 一致 | 盤點複核 | if (C < 1.42496 && T >= 0.122841 && S >= 0.445642) return F < 0.0046405; |
| 545 | D engine 常數 | engine.cpp:2005 常數 0.445642 | src/engine.cpp:2005 | 一致 | 盤點複核 | if (C < 1.42496 && T >= 0.122841 && S >= 0.445642) return F < 0.0046405; |
| 546 | D engine 常數 | engine.cpp:2005 常數 0.0046405 | src/engine.cpp:2005 | 一致 | 盤點複核 | if (C < 1.42496 && T >= 0.122841 && S >= 0.445642) return F < 0.0046405; |
| 547 | D engine 常數 | engine.cpp:2008 常數 1.72002 | src/engine.cpp:2008 | 一致 | 盤點複核 | return C >= 1.72002; |
| 548 | D engine 常數 | engine.cpp:2010 常數 0.282594 | src/engine.cpp:2010 | 一致 | 盤點複核 | if (!(C >= 0.282594 && S < 0.322933)) return false; |
| 549 | D engine 常數 | engine.cpp:2010 常數 0.322933 | src/engine.cpp:2010 | 一致 | 盤點複核 | if (!(C >= 0.282594 && S < 0.322933)) return false; |
| 550 | D engine 常數 | engine.cpp:2011 常數 0.0286571 | src/engine.cpp:2011 | 一致 | 盤點複核 | if (S >= 0.0286571 && C < 0.483023) return T < 0.00209524; |
| 551 | D engine 常數 | engine.cpp:2011 常數 0.483023 | src/engine.cpp:2011 | 一致 | 盤點複核 | if (S >= 0.0286571 && C < 0.483023) return T < 0.00209524; |
| 552 | D engine 常數 | engine.cpp:2011 常數 0.00209524 | src/engine.cpp:2011 | 一致 | 盤點複核 | if (S >= 0.0286571 && C < 0.483023) return T < 0.00209524; |
| 553 | D engine 常數 | engine.cpp:2055 常數 4.0 | src/engine.cpp:2055 | 一致 | 盤點複核 | return (float)(x == (double)i ? 4.0 - dy : 1.0 + dy); |
| 554 | D engine 常數 | engine.cpp:2055 常數 1.0 | src/engine.cpp:2055 | 一致 | 盤點複核 | return (float)(x == (double)i ? 4.0 - dy : 1.0 + dy); |
| 555 | D engine 常數 | engine.cpp:2058 常數 3.0 | src/engine.cpp:2058 | 一致 | 盤點複核 | return (float)(y == (double)j ? dx : 3.0 - dx); |
| 556 | D engine 常數 | engine.cpp:2093 常數 2.0 | src/engine.cpp:2093 | 一致 | 盤點複核 | double tx = 2.0, ty = 2.0, nextBx = bx, nextBy = by; |
| 557 | D engine 常數 | engine.cpp:2093 常數 2.0 | src/engine.cpp:2093 | 一致 | 盤點複核 | double tx = 2.0, ty = 2.0, nextBx = bx, nextBy = by; |
| 558 | D engine 常數 | engine.cpp:2098 常數 1.0 | src/engine.cpp:2098 | 一致 | 盤點複核 | if (tx >= 1.0 && ty >= 1.0) break; |
| 559 | D engine 常數 | engine.cpp:2098 常數 1.0 | src/engine.cpp:2098 | 一致 | 盤點複核 | if (tx >= 1.0 && ty >= 1.0) break; |
| 560 | D engine 常數 | engine.cpp:2160 常數 0.001 | src/engine.cpp:2160 | 一致 | 盤點複核 | if (std::fabs(std::fabs(total) - 2 * PI) > 0.001) { |
| 561 | D engine 常數 | engine.cpp:2161 常數 0.001 | src/engine.cpp:2161 | 一致 | 盤點複核 | if (total > 0.001) { |
| 562 | D engine 常數 | engine.cpp:2163 常數 0.001 | src/engine.cpp:2163 | 一致 | 盤點複核 | } else if (total < -0.001) { |
| 563 | D engine 常數 | engine.cpp:2214 常數 0.5 | src/engine.cpp:2214 | 一致 | 盤點複核 | for (int ch = 0; ch < 4; ++ch) { double d = hard[ch] - obs[ch]; E += 0.5 * d * d; } |
| 564 | D engine 常數 | engine.cpp:2314 常數 1.0 | src/engine.cpp:2314 | 一致 | 盤點複核 | bool bad = negBad // std::fabs(sumCov - 1.0) > 0.001 // fragList.size() > 10; |
| 565 | D engine 常數 | engine.cpp:2314 常數 0.001 | src/engine.cpp:2314 | 一致 | 盤點複核 | bool bad = negBad // std::fabs(sumCov - 1.0) > 0.001 // fragList.size() > 10; |
| 566 | D engine 常數 | engine.cpp:2321 常數 0.5 | src/engine.cpp:2321 | 一致 | 盤點複核 | for (int ch = 0; ch < 4; ++ch) { double d = rendered[ch] - obs[ch]; E += 0.5 * d * d; } |
| 567 | D engine 常數 | engine.cpp:2369 常數 0.5 | src/engine.cpp:2369 | 一致 | 盤點複核 | scalar *= 0.5; |
| 568 | D engine 常數 | engine.cpp:2374 常數 1.0 | src/engine.cpp:2374 | 一致 | 盤點複核 | contrib(cur, nxt, 1.0, scalar); |
| 569 | D engine 常數 | engine.cpp:2375 常數 1.0 | src/engine.cpp:2375 | 一致 | 盤點複核 | contrib(nxt, cur, -1.0, scalar); |
| 570 | D engine 常數 | engine.cpp:2455 常數 0.6 | src/engine.cpp:2455 | 一致 | 盤點複核 | double fx = mid.x + sg * 0.6 * nrm.x, fy = mid.y + sg * 0.6 * nrm.y; |
| 571 | D engine 常數 | engine.cpp:2455 常數 0.6 | src/engine.cpp:2455 | 一致 | 盤點複核 | double fx = mid.x + sg * 0.6 * nrm.x, fy = mid.y + sg * 0.6 * nrm.y; |
| 572 | D engine 常數 | engine.cpp:2597 常數 0.0001 | src/engine.cpp:2597 | 一致 | 盤點複核 | if (std::fabs(unitDir.x * d.y - unitDir.y * d.x) >= 0.0001) return false; |
| 573 | D engine 常數 | engine.cpp:2599 常數 0.0 | src/engine.cpp:2599 | 一致 | 盤點複核 | if (proj < 0.0 // std::hypot(b.x - a.x, b.y - a.y) < proj) { |
| 574 | D engine 常數 | engine.cpp:2600 常數 0.00000001 | src/engine.cpp:2600 | 一致 | 盤點複核 | if (dotP(d, d) >= 0.00000001) { |
| 575 | D engine 常數 | engine.cpp:2602 常數 0.00000001 | src/engine.cpp:2602 | 一致 | 盤點複核 | return dotP(e, e) < 0.00000001; |
| 576 | D engine 常數 | engine.cpp:2612 常數 0.0 | src/engine.cpp:2612 | 一致 | 盤點複核 | if (cr == 0.0) return 0; |
| 577 | D engine 常數 | engine.cpp:2626 常數 0.0 | src/engine.cpp:2626 | 一致 | 盤點複核 | if (v40 <= 0.0 // cr <= v40 // v41 <= 0.0 // cr <= v41) return 0; |
| 578 | D engine 常數 | engine.cpp:2626 常數 0.0 | src/engine.cpp:2626 | 一致 | 盤點複核 | if (v40 <= 0.0 // cr <= v40 // v41 <= 0.0 // cr <= v41) return 0; |
| 579 | D engine 常數 | engine.cpp:2643 常數 0.0 | src/engine.cpp:2643 | 一致 | 盤點複核 | if (v17 == 0.0) return 0; |
| 580 | D engine 常數 | engine.cpp:2644 常數 0.0001 | src/engine.cpp:2644 | 一致 | 盤點複核 | if (std::fabs((b.y - origin.y) * dir.x - (b.x - origin.x) * dir.y) < 0.0001 // |
| 581 | D engine 常數 | engine.cpp:2645 常數 0.0001 | src/engine.cpp:2645 | 一致 | 盤點複核 | std::fabs((a.y - origin.y) * dir.x - (a.x - origin.x) * dir.y) < 0.0001) |
| 582 | D engine 常數 | engine.cpp:2651 常數 0.0 | src/engine.cpp:2651 | 一致 | 盤點複核 | if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0; |
| 583 | D engine 常數 | engine.cpp:2651 常數 0.0 | src/engine.cpp:2651 | 一致 | 盤點複核 | if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0; |
| 584 | D engine 常數 | engine.cpp:2654 常數 0.0 | src/engine.cpp:2654 | 一致 | 盤點複核 | if (v23 > 0.0 // v24 >= 0.0) return 0; |
| 585 | D engine 常數 | engine.cpp:2654 常數 0.0 | src/engine.cpp:2654 | 一致 | 盤點複核 | if (v23 > 0.0 // v24 >= 0.0) return 0; |
| 586 | D engine 常數 | engine.cpp:2675 常數 0.0 | src/engine.cpp:2675 | 一致 | 盤點複核 | if (w.y * u.x - u.y * w.x > 0.0) candA = {-candA.x, -candA.y}; |
| 587 | D engine 常數 | engine.cpp:2793 常數 1.1 | src/engine.cpp:2793 | 一致 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.height - 1.1)) { |
| 588 | D engine 常數 | engine.cpp:2793 常數 1.1 | src/engine.cpp:2793 | 一致 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.height - 1.1)) { |
| 589 | D engine 常數 | engine.cpp:2793 常數 1.1 | src/engine.cpp:2793 | 一致 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.height - 1.1)) { |
| 590 | D engine 常數 | engine.cpp:2793 常數 1.1 | src/engine.cpp:2793 | 一致 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.height - 1.1)) { |
| 591 | D engine 常數 | engine.cpp:2794 常數 0.01 | src/engine.cpp:2794 | 一致 | 盤點複核 | xv[i*2] = std::max(0.01, std::min(img.width - 0.01, xv[i*2])); |
| 592 | D engine 常數 | engine.cpp:2794 常數 0.01 | src/engine.cpp:2794 | 一致 | 盤點複核 | xv[i*2] = std::max(0.01, std::min(img.width - 0.01, xv[i*2])); |
| 593 | D engine 常數 | engine.cpp:2795 常數 0.01 | src/engine.cpp:2795 | 一致 | 盤點複核 | xv[i*2+1] = std::max(0.01, std::min(img.height - 0.01, xv[i*2+1])); |
| 594 | D engine 常數 | engine.cpp:2795 常數 0.01 | src/engine.cpp:2795 | 一致 | 盤點複核 | xv[i*2+1] = std::max(0.01, std::min(img.height - 0.01, xv[i*2+1])); |
| 595 | D engine 常數 | engine.cpp:2819 常數 1e-12 | src/engine.cpp:2819 | 一致 | 盤點複核 | if (l1 < 1e-12 // l2 < 1e-12) return 0.0; |
| 596 | D engine 常數 | engine.cpp:2819 常數 1e-12 | src/engine.cpp:2819 | 一致 | 盤點複核 | if (l1 < 1e-12 // l2 < 1e-12) return 0.0; |
| 597 | D engine 常數 | engine.cpp:2819 常數 0.0 | src/engine.cpp:2819 | 一致 | 盤點複核 | if (l1 < 1e-12 // l2 < 1e-12) return 0.0; |
| 598 | D engine 常數 | engine.cpp:2821 常數 0.0 | src/engine.cpp:2821 | 一致 | 盤點複核 | return std::sqrt(std::max(0.0, 2 - 2 * cosT + 0.001)) + |
| 599 | D engine 常數 | engine.cpp:2821 常數 0.001 | src/engine.cpp:2821 | 一致 | 盤點複核 | return std::sqrt(std::max(0.0, 2 - 2 * cosT + 0.001)) + |
| 600 | D engine 常數 | engine.cpp:2826 常數 0.0 | src/engine.cpp:2826 | 一致 | 盤點複核 | if (grad) std::fill(grad->begin(), grad->end(), 0.0); |
| 601 | D engine 常數 | engine.cpp:2827 常數 1e-6 | src/engine.cpp:2827 | 一致 | 盤點複核 | const double eps = 1e-6; |
| 602 | D engine 常數 | engine.cpp:2886 常數 0.7 | src/engine.cpp:2886 | 一致 | 盤點複核 | if (len > 0.7) { |
| 603 | D engine 常數 | engine.cpp:2887 常數 0.7 | src/engine.cpp:2887 | 一致 | 盤點複核 | double excess = len - 0.7; |
| 604 | D engine 常數 | engine.cpp:2890 常數 0.7 | src/engine.cpp:2890 | 一致 | 盤點複核 | double coef = 2 * (1 - 0.7 / len); |
| 605 | D engine 常數 | engine.cpp:2931 常數 0.5 | src/engine.cpp:2931 | 一致 | 盤點複核 | area += sign * 0.5 * (a.x * b.y - b.x * a.y); |
| 606 | D engine 常數 | engine.cpp:3082 常數 1.0 | src/engine.cpp:3082 | 一致 | 盤點複核 | f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 : 0.0; // 中心為 c0..c3 最大（確定，不含 c4） |
| 607 | D engine 常數 | engine.cpp:3082 常數 0.0 | src/engine.cpp:3082 | 一致 | 盤點複核 | f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 : 0.0; // 中心為 c0..c3 最大（確定，不含 c4） |
| 608 | D engine 常數 | engine.cpp:3090 常數 0.25 | src/engine.cpp:3090 | 一致 | 盤點複核 | double var4 = 0.25 * sq4 - mean4 * mean4; |
| 609 | D engine 常數 | engine.cpp:3154 常數 0.75 | src/engine.cpp:3154 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.25}; |
| 610 | D engine 常數 | engine.cpp:3154 常數 0.25 | src/engine.cpp:3154 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.25}; |
| 611 | D engine 常數 | engine.cpp:3154 常數 0.75 | src/engine.cpp:3154 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.25}; |
| 612 | D engine 常數 | engine.cpp:3154 常數 0.25 | src/engine.cpp:3154 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.25}; |
| 613 | D engine 常數 | engine.cpp:3155 常數 0.75 | src/engine.cpp:3155 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.25}; |
| 614 | D engine 常數 | engine.cpp:3155 常數 0.25 | src/engine.cpp:3155 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.25}; |
| 615 | D engine 常數 | engine.cpp:3155 常數 0.75 | src/engine.cpp:3155 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.25}; |
| 616 | D engine 常數 | engine.cpp:3155 常數 0.25 | src/engine.cpp:3155 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.25}; |
| 617 | D engine 常數 | engine.cpp:3162 常數 1e-5 | src/engine.cpp:3162 | 一致 | 盤點複核 | double A = 1e-5; Point rhs{0, 0}; |
| 618 | D engine 常數 | engine.cpp:3180 常數 2.0 | src/engine.cpp:3180 | 一致 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0) * (q1.y - p0.y)}; |
| 619 | D engine 常數 | engine.cpp:3180 常數 3.0 | src/engine.cpp:3180 | 一致 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0) * (q1.y - p0.y)}; |
| 620 | D engine 常數 | engine.cpp:3180 常數 2.0 | src/engine.cpp:3180 | 一致 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0) * (q1.y - p0.y)}; |
| 621 | D engine 常數 | engine.cpp:3180 常數 3.0 | src/engine.cpp:3180 | 一致 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0) * (q1.y - p0.y)}; |
| 622 | D engine 常數 | engine.cpp:3181 常數 2.0 | src/engine.cpp:3181 | 一致 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0) * (q1.y - p3.y)}; |
| 623 | D engine 常數 | engine.cpp:3181 常數 3.0 | src/engine.cpp:3181 | 一致 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0) * (q1.y - p3.y)}; |
| 624 | D engine 常數 | engine.cpp:3181 常數 2.0 | src/engine.cpp:3181 | 一致 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0) * (q1.y - p3.y)}; |
| 625 | D engine 常數 | engine.cpp:3181 常數 3.0 | src/engine.cpp:3181 | 一致 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0) * (q1.y - p3.y)}; |
| 626 | D engine 常數 | engine.cpp:3185 常數 1e-5 | src/engine.cpp:3185 | 一致 | 盤點複核 | double M[2][2] = {{1e-5, 0}, {0, 1e-5}}; |
| 627 | D engine 常數 | engine.cpp:3185 常數 1e-5 | src/engine.cpp:3185 | 一致 | 盤點複核 | double M[2][2] = {{1e-5, 0}, {0, 1e-5}}; |
| 628 | D engine 常數 | engine.cpp:3201 常數 1e-18 | src/engine.cpp:3201 | 一致 | 盤點複核 | if (std::fabs(det) > 1e-18) { |
| 629 | D engine 常數 | engine.cpp:3236 常數 180.0 | src/engine.cpp:3236 | 一致 | 盤點複核 | double cosT = std::cos(st.cornerDeg * PI / 180.0); |
| 630 | D engine 常數 | engine.cpp:3240 常數 1e-9 | src/engine.cpp:3240 | 一致 | 盤點複核 | bool corner = l1 > 1e-9 && l2 > 1e-9 && dotP(v1, v2) / (l1 * l2) > cosT; |
| 631 | D engine 常數 | engine.cpp:3240 常數 1e-9 | src/engine.cpp:3240 | 一致 | 盤點複核 | bool corner = l1 > 1e-9 && l2 > 1e-9 && dotP(v1, v2) / (l1 * l2) > cosT; |
| 632 | D engine 常數 | engine.cpp:3241 常數 4.0 | src/engine.cpp:3241 | 一致 | 盤點複核 | if (corner // std::hypot(pts[i].x - thinned.back().x, pts[i].y - thinned.back().y) >= 4.0) |
| 633 | D engine 常數 | engine.cpp:3263 常數 0.0 | src/engine.cpp:3263 | 一致 | 盤點複核 | if (b <= a) return 0.0; |
| 634 | D engine 常數 | engine.cpp:3274 常數 1.0 | src/engine.cpp:3274 | 一致 | 盤點複核 | double factor = 1.0; |
| 635 | D engine 常數 | engine.cpp:3277 常數 0.5 | src/engine.cpp:3277 | 一致 | 盤點複核 | float quotient = (float)(std::log(st.ep.bezierStatThresh / st.ep.bezierStatInitial) / (maxIter * 0.5)); |
| 636 | D engine 常數 | engine.cpp:3304 常數 0.5 | src/engine.cpp:3304 | 一致 | 盤點複核 | if (iter < maxIter * 0.5) thresh *= factor; |
| 637 | D engine 常數 | engine.cpp:3430 常數 0.0 | src/engine.cpp:3430 | 一致 | 盤點複核 | if (c.stat.n <= 0) return 0.0; |
| 638 | D engine 常數 | engine.cpp:3434 常數 0.0 | src/engine.cpp:3434 | 一致 | 盤點複核 | cost += std::max(0.0, c.Q[ch] - c.stat.n * mean * mean); |
| 639 | D engine 常數 | engine.cpp:3466 常數 1e100 | src/engine.cpp:3466 | 一致 | 盤點複核 | if (nIds == 0) return 1e100; |
| 640 | D engine 常數 | engine.cpp:3482 常數 0.0 | src/engine.cpp:3482 | 一致 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 641 | D engine 常數 | engine.cpp:3483 常數 0.0 | src/engine.cpp:3483 | 一致 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); |
| 642 | D engine 常數 | engine.cpp:3492 常數 0.1 | src/engine.cpp:3492 | 一致 | 盤點複核 | if (sts[id].stat.n > 2) continue; // small 含死段（§6）；死段 boundary 空、門檻-0.1 永不複製 |
| 643 | D engine 常數 | engine.cpp:3568 常數 0.00402429 | src/engine.cpp:3568 | 一致 | 盤點複核 | if (f[23] >= 0.00402429) { |
| 644 | D engine 常數 | engine.cpp:3569 常數 0.0241458 | src/engine.cpp:3569 | 一致 | 盤點複核 | if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; |
| 645 | D engine 常數 | engine.cpp:3569 常數 0.0473801 | src/engine.cpp:3569 | 一致 | 盤點複核 | if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; |
| 646 | D engine 常數 | engine.cpp:3570 常數 0.0138127 | src/engine.cpp:3570 | 一致 | 盤點複核 | if (f[22] < 0.0138127) return f[39] >= 0.0102382; |
| 647 | D engine 常數 | engine.cpp:3570 常數 0.0102382 | src/engine.cpp:3570 | 一致 | 盤點複核 | if (f[22] < 0.0138127) return f[39] >= 0.0102382; |
| 648 | D engine 常數 | engine.cpp:3573 常數 1.5 | src/engine.cpp:3573 | 一致 | 盤點複核 | if (f[18] >= 1.5) { |
| 649 | D engine 常數 | engine.cpp:3574 常數 0.5 | src/engine.cpp:3574 | 一致 | 盤點複核 | if (f[20] >= 0.5) { |
| 650 | D engine 常數 | engine.cpp:3575 常數 0.5 | src/engine.cpp:3575 | 一致 | 盤點複核 | if (f[19] >= 0.5) { |
| 651 | D engine 常數 | engine.cpp:3576 常數 0.449972 | src/engine.cpp:3576 | 一致 | 盤點複核 | if (f[41] < 0.449972) { |
| 652 | D engine 常數 | engine.cpp:3577 常數 0.118876 | src/engine.cpp:3577 | 一致 | 盤點複核 | if (f[21] >= 0.118876) return f[11] < 5.5; |
| 653 | D engine 常數 | engine.cpp:3577 常數 5.5 | src/engine.cpp:3577 | 一致 | 盤點複核 | if (f[21] >= 0.118876) return f[11] < 5.5; |
| 654 | D engine 常數 | engine.cpp:3578 常數 41.535 | src/engine.cpp:3578 | 一致 | 盤點複核 | return f[0] < 41.535; |
| 655 | D engine 常數 | engine.cpp:3582 常數 0.0112894 | src/engine.cpp:3582 | 一致 | 盤點複核 | return f[1] < 0.0112894; |
| 656 | D engine 常數 | engine.cpp:3586 常數 1.5 | src/engine.cpp:3586 | 一致 | 盤點複核 | if (f[14] >= 1.5) { |
| 657 | D engine 常數 | engine.cpp:3587 常數 0.0491163 | src/engine.cpp:3587 | 一致 | 盤點複核 | if (f[5] >= 0.0491163) return f[22] >= 0.196468; |
| 658 | D engine 常數 | engine.cpp:3587 常數 0.196468 | src/engine.cpp:3587 | 一致 | 盤點複核 | if (f[5] >= 0.0491163) return f[22] >= 0.196468; |
| 659 | D engine 常數 | engine.cpp:3588 常數 1.5 | src/engine.cpp:3588 | 一致 | 盤點複核 | return f[20] < 1.5; |
| 660 | D engine 常數 | engine.cpp:3593 常數 3.57554 | src/engine.cpp:3593 | 一致 | 盤點複核 | if (f[37] >= 3.57554) return f[35] < 0.00258463; |
| 661 | D engine 常數 | engine.cpp:3593 常數 0.00258463 | src/engine.cpp:3593 | 一致 | 盤點複核 | if (f[37] >= 3.57554) return f[35] < 0.00258463; |
| 662 | D engine 常數 | engine.cpp:3594 常數 0.0442212 | src/engine.cpp:3594 | 一致 | 盤點複核 | if (f[28] >= 0.0442212) { |
| 663 | D engine 常數 | engine.cpp:3596 常數 0.694472 | src/engine.cpp:3596 | 一致 | 盤點複核 | if (f[34] < 0.694472) return f[0] >= 3.09081; |
| 664 | D engine 常數 | engine.cpp:3596 常數 3.09081 | src/engine.cpp:3596 | 一致 | 盤點複核 | if (f[34] < 0.694472) return f[0] >= 3.09081; |
| 665 | D engine 常數 | engine.cpp:3599 常數 0.00627504 | src/engine.cpp:3599 | 一致 | 盤點複核 | if (f[39] < 0.00627504 && (category < 1 // category > 2)) |
| 666 | D engine 常數 | engine.cpp:3600 常數 0.934367 | src/engine.cpp:3600 | 一致 | 盤點複核 | return f[4] >= 0.934367; |
| 667 | D engine 常數 | engine.cpp:3707 常數 255.0 | src/engine.cpp:3707 | 一致 | 盤點複核 | sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0; |
| 668 | D engine 常數 | engine.cpp:3746 常數 0.25 | src/engine.cpp:3746 | 一致 | 盤點複核 | s1 += df * df; avg[ch] += q[ch] * 0.25; |
| 669 | D engine 常數 | engine.cpp:3782 常數 0.0 | src/engine.cpp:3782 | 一致 | 盤點複核 | f[6] += std::sqrt(std::max(0.0, (double)sig1[i])); |
| 670 | D engine 常數 | engine.cpp:3784 常數 1.0 | src/engine.cpp:3784 | 一致 | 盤點複核 | if (!bmask[i]) f[10] += 1.0; |
| 671 | D engine 常數 | engine.cpp:3816 常數 1e-6 | src/engine.cpp:3816 | 一致 | 盤點複核 | if (std::fabs(prev - eig) < 1e-6) break; |
| 672 | D engine 常數 | engine.cpp:3840 常數 0.30 | src/engine.cpp:3840 | 一致 | 盤點複核 | const double* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/0.11 |
| 673 | D engine 常數 | engine.cpp:3840 常數 0.59 | src/engine.cpp:3840 | 一致 | 盤點複核 | const double* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/0.11 |
| 674 | D engine 常數 | engine.cpp:3840 常數 0.11 | src/engine.cpp:3840 | 一致 | 盤點複核 | const double* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/0.11 |
| 675 | D engine 常數 | engine.cpp:3841 常數 0.3 | src/engine.cpp:3841 | 一致 | 盤點複核 | return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; |
| 676 | D engine 常數 | engine.cpp:3841 常數 0.59 | src/engine.cpp:3841 | 一致 | 盤點複核 | return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; |
| 677 | D engine 常數 | engine.cpp:3841 常數 0.11 | src/engine.cpp:3841 | 一致 | 盤點複核 | return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; |
| 678 | D engine 常數 | engine.cpp:3859 常數 1.0213465204402346e100 | src/engine.cpp:3859 | 一致 | 盤點複核 | f[39] = 1.0213465204402346e100; |
| 679 | D engine 常數 | engine.cpp:3878 常數 1.0 | src/engine.cpp:3878 | 一致 | 盤點複核 | f[11] = -1.0; |
| 680 | D engine 常數 | engine.cpp:3889 常數 1.0 | src/engine.cpp:3889 | 一致 | 盤點複核 | f[11] = (double)neigh.size() - 1.0; |
| 681 | D engine 常數 | engine.cpp:3891 常數 1e100 | src/engine.cpp:3891 | 一致 | 盤點複核 | ? (double)(maxX - minX) / (double)(maxY - minY) : 1e100; |
| 682 | D engine 常數 | engine.cpp:3955 常數 1e100 | src/engine.cpp:3955 | 一致 | 盤點複核 | if (!nIds) return 1e100; |
| 683 | D engine 常數 | engine.cpp:3965 常數 0.0 | src/engine.cpp:3965 | 一致 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 684 | D engine 常數 | engine.cpp:3966 常數 0.0 | src/engine.cpp:3966 | 一致 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); |
| 685 | D engine 常數 | engine.cpp:3983 常數 0.0 | src/engine.cpp:3983 | 一致 | 盤點複核 | interiorCost += std::max(0.0, sts24[id].intQ[ch] - |
| 686 | D engine 常數 | engine.cpp:4003 常數 1e10 | src/engine.cpp:4003 | 一致 | 盤點複核 | double best = 1e10; outSeg = -1; |
| 687 | D engine 常數 | engine.cpp:4084 常數 0.0001 | src/engine.cpp:4084 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, |
| 688 | D engine 常數 | engine.cpp:4084 常數 1.0 | src/engine.cpp:4084 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, |
| 689 | D engine 常數 | engine.cpp:4084 常數 0.5 | src/engine.cpp:4084 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, |
| 690 | D engine 常數 | engine.cpp:4084 常數 0.1 | src/engine.cpp:4084 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, |
| 691 | D engine 常數 | engine.cpp:4084 常數 0.2 | src/engine.cpp:4084 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, |
| 692 | D engine 常數 | engine.cpp:4084 常數 1.2 | src/engine.cpp:4084 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, |
| 693 | D engine 常數 | engine.cpp:4084 常數 0.7 | src/engine.cpp:4084 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, |
| 694 | D engine 常數 | engine.cpp:4085 常數 0.0001 | src/engine.cpp:4085 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, |
| 695 | D engine 常數 | engine.cpp:4085 常數 0.5 | src/engine.cpp:4085 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, |
| 696 | D engine 常數 | engine.cpp:4085 常數 0.5 | src/engine.cpp:4085 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, |
| 697 | D engine 常數 | engine.cpp:4085 常數 0.1 | src/engine.cpp:4085 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, |
| 698 | D engine 常數 | engine.cpp:4085 常數 0.2 | src/engine.cpp:4085 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, |
| 699 | D engine 常數 | engine.cpp:4085 常數 1.2 | src/engine.cpp:4085 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, |
| 700 | D engine 常數 | engine.cpp:4085 常數 0.6 | src/engine.cpp:4085 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, |
| 701 | D engine 常數 | engine.cpp:4086 常數 0.0001 | src/engine.cpp:4086 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, |
| 702 | D engine 常數 | engine.cpp:4086 常數 0.1 | src/engine.cpp:4086 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, |
| 703 | D engine 常數 | engine.cpp:4086 常數 0.5 | src/engine.cpp:4086 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, |
| 704 | D engine 常數 | engine.cpp:4086 常數 0.1 | src/engine.cpp:4086 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, |
| 705 | D engine 常數 | engine.cpp:4086 常數 0.2 | src/engine.cpp:4086 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, |
| 706 | D engine 常數 | engine.cpp:4086 常數 1.2 | src/engine.cpp:4086 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, |
| 707 | D engine 常數 | engine.cpp:4086 常數 0.5 | src/engine.cpp:4086 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, |
| 708 | D engine 常數 | engine.cpp:4087 常數 0.0001 | src/engine.cpp:4087 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 709 | D engine 常數 | engine.cpp:4087 常數 1.0 | src/engine.cpp:4087 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 710 | D engine 常數 | engine.cpp:4087 常數 0.5 | src/engine.cpp:4087 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 711 | D engine 常數 | engine.cpp:4087 常數 0.5 | src/engine.cpp:4087 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 712 | D engine 常數 | engine.cpp:4087 常數 0.4 | src/engine.cpp:4087 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 713 | D engine 常數 | engine.cpp:4087 常數 1.0 | src/engine.cpp:4087 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 714 | D engine 常數 | engine.cpp:4087 常數 0.2 | src/engine.cpp:4087 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 715 | D engine 常數 | engine.cpp:4088 常數 0.0001 | src/engine.cpp:4088 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 716 | D engine 常數 | engine.cpp:4088 常數 0.5 | src/engine.cpp:4088 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 717 | D engine 常數 | engine.cpp:4088 常數 0.5 | src/engine.cpp:4088 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 718 | D engine 常數 | engine.cpp:4088 常數 0.5 | src/engine.cpp:4088 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 719 | D engine 常數 | engine.cpp:4088 常數 0.4 | src/engine.cpp:4088 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 720 | D engine 常數 | engine.cpp:4088 常數 1.0 | src/engine.cpp:4088 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 721 | D engine 常數 | engine.cpp:4088 常數 0.2 | src/engine.cpp:4088 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, |
| 722 | D engine 常數 | engine.cpp:4089 常數 0.0001 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 723 | D engine 常數 | engine.cpp:4089 常數 0.1 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 724 | D engine 常數 | engine.cpp:4089 常數 0.1 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 725 | D engine 常數 | engine.cpp:4089 常數 0.02 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 726 | D engine 常數 | engine.cpp:4089 常數 0.9 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 727 | D engine 常數 | engine.cpp:4089 常數 0.5 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 728 | D engine 常數 | engine.cpp:4089 常數 0.1 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 729 | D engine 常數 | engine.cpp:4089 常數 0.01 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 730 | D engine 常數 | engine.cpp:4089 常數 0.4 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 731 | D engine 常數 | engine.cpp:4089 常數 0.5 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 732 | D engine 常數 | engine.cpp:4089 常數 0.2 | src/engine.cpp:4089 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, |
| 733 | D engine 常數 | engine.cpp:4090 常數 0.001 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 734 | D engine 常數 | engine.cpp:4090 常數 10.0 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 735 | D engine 常數 | engine.cpp:4090 常數 0.5 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 736 | D engine 常數 | engine.cpp:4090 常數 0.5 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 737 | D engine 常數 | engine.cpp:4090 常數 0.5 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 738 | D engine 常數 | engine.cpp:4090 常數 0.2 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 739 | D engine 常數 | engine.cpp:4090 常數 1.2 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 740 | D engine 常數 | engine.cpp:4090 常數 10.0 | src/engine.cpp:4090 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, |
| 741 | D engine 常數 | engine.cpp:4091 常數 0.001 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 742 | D engine 常數 | engine.cpp:4091 常數 1.0 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 743 | D engine 常數 | engine.cpp:4091 常數 0.5 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 744 | D engine 常數 | engine.cpp:4091 常數 0.5 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 745 | D engine 常數 | engine.cpp:4091 常數 0.5 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 746 | D engine 常數 | engine.cpp:4091 常數 0.2 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 747 | D engine 常數 | engine.cpp:4091 常數 1.2 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 748 | D engine 常數 | engine.cpp:4091 常數 3.0 | src/engine.cpp:4091 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, |
| 749 | D engine 常數 | engine.cpp:4092 常數 0.001 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 750 | D engine 常數 | engine.cpp:4092 常數 0.1 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 751 | D engine 常數 | engine.cpp:4092 常數 0.5 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 752 | D engine 常數 | engine.cpp:4092 常數 0.5 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 753 | D engine 常數 | engine.cpp:4092 常數 0.5 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 754 | D engine 常數 | engine.cpp:4092 常數 0.2 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 755 | D engine 常數 | engine.cpp:4092 常數 1.2 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 756 | D engine 常數 | engine.cpp:4092 常數 0.5 | src/engine.cpp:4092 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, |
| 757 | D engine 常數 | engine.cpp:4099 常數 0.15 | src/engine.cpp:4099 | 一致 | 盤點複核 | ep.costPerColor = 0.15; ep.segIterations = r.segIter; |
| 758 | D engine 常數 | engine.cpp:4112 常數 0.4 | src/engine.cpp:4112 | 一致 | 盤點複核 | ep.riseFraction = 0.4; |
| 759 | D engine 常數 | engine.cpp:4114 常數 1e-4 | src/engine.cpp:4114 | 一致 | 盤點複核 | ep.bezierStatInitial = type == 2 ? 1e-4 : 1e-8;    // 證據確定 |
| 760 | D engine 常數 | engine.cpp:4114 常數 1e-8 | src/engine.cpp:4114 | 一致 | 盤點複核 | ep.bezierStatInitial = type == 2 ? 1e-4 : 1e-8;    // 證據確定 |
| 761 | D engine 常數 | engine.cpp:4115 常數 0.001 | src/engine.cpp:4115 | 一致 | 盤點複核 | ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定 |
| 762 | D engine 常數 | engine.cpp:4115 常數 0.0001 | src/engine.cpp:4115 | 一致 | 盤點複核 | ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定 |
| 763 | D engine 常數 | engine.cpp:4125 常數 2e-5 | src/engine.cpp:4125 | 一致 | 盤點複核 | ep.cgRelTol[i] = (type == 1 && i == 2) ? 2e-5 : 1e-5; |
| 764 | D engine 常數 | engine.cpp:4125 常數 1e-5 | src/engine.cpp:4125 | 一致 | 盤點複核 | ep.cgRelTol[i] = (type == 1 && i == 2) ? 2e-5 : 1e-5; |
| 765 | D engine 常數 | engine.cpp:4126 常數 0.01 | src/engine.cpp:4126 | 一致 | 盤點複核 | ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5; |
| 766 | D engine 常數 | engine.cpp:4126 常數 1e-5 | src/engine.cpp:4126 | 一致 | 盤點複核 | ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5; |
| 767 | D engine 常數 | engine.cpp:4128 常數 1e-4 | src/engine.cpp:4128 | 一致 | 盤點複核 | ep.cgMinEps = type == 2 ? 1e-4 : 1e-6; |
| 768 | D engine 常數 | engine.cpp:4128 常數 1e-6 | src/engine.cpp:4128 | 一致 | 盤點複核 | ep.cgMinEps = type == 2 ? 1e-4 : 1e-6; |
| 769 | D engine 常數 | engine.cpp:4138 常數 0.1 | src/engine.cpp:4138 | 一致 | 盤點複核 | ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0.01; // audit11 presets.md |
| 770 | D engine 常數 | engine.cpp:4138 常數 0.01 | src/engine.cpp:4138 | 一致 | 盤點複核 | ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0.01; // audit11 presets.md |
| 771 | D engine 常數 | engine.cpp:4178 常數 0.25 | src/engine.cpp:4178 | 一致 | 盤點複核 | for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - q[ch]; s1 += df * df; avg[ch] += q[ch] * 0.25; } |
| 772 | D engine 常數 | engine.cpp:4195 常數 0.30 | src/engine.cpp:4195 | 一致 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BGRA 儲存序證據：0.11B+0.59G+0.30R（audit3 坐實） |
| 773 | D engine 常數 | engine.cpp:4195 常數 0.59 | src/engine.cpp:4195 | 一致 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BGRA 儲存序證據：0.11B+0.59G+0.30R（audit3 坐實） |
| 774 | D engine 常數 | engine.cpp:4195 常數 0.11 | src/engine.cpp:4195 | 一致 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BGRA 儲存序證據：0.11B+0.59G+0.30R（audit3 坐實） |
| 775 | D engine 常數 | engine.cpp:4195 常數 255.0 | src/engine.cpp:4195 | 一致 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BGRA 儲存序證據：0.11B+0.59G+0.30R（audit3 坐實） |
| 776 | D engine 常數 | engine.cpp:4204 常數 0.1 | src/engine.cpp:4204 | 一致 | 盤點複核 | if (!(d[2] == mx && d[2] > 0.1)) return false; |
| 777 | D engine 常數 | engine.cpp:4216 常數 0.5 | src/engine.cpp:4216 | 一致 | 盤點複核 | f[2] = 0.5 * (prof[4] + prof[0]); |
| 778 | D engine 常數 | engine.cpp:4217 常數 0.5 | src/engine.cpp:4217 | 一致 | 盤點複核 | f[3] = 0.5 * (prof[3] + prof[1]); |
| 779 | D engine 常數 | engine.cpp:4220 常數 1e-5 | src/engine.cpp:4220 | 一致 | 盤點複核 | std::vector<int> seg = quadTreeSegments(img, 1e-5); |
| 780 | D engine 常數 | engine.cpp:4288 常數 1e100 | src/engine.cpp:4288 | 一致 | 盤點複核 | int best = -1; double bestD = 1e100; |
| 781 | D engine 常數 | engine.cpp:4304 常數 1e-6 | src/engine.cpp:4304 | 一致 | 盤點複核 | double sw = 1e-6, s1 = 0, s2 = 0; |
| 782 | D engine 常數 | engine.cpp:4368 常數 0.0134977 | src/engine.cpp:4368 | 一致 | 盤點複核 | if (f[18] >= 0.0134977) { |
| 783 | D engine 常數 | engine.cpp:4369 常數 0.867741 | src/engine.cpp:4369 | 一致 | 盤點複核 | if (f[5] >= 0.867741) { |
| 784 | D engine 常數 | engine.cpp:4370 常數 0.0124402 | src/engine.cpp:4370 | 一致 | 盤點複核 | if (f[2] < 0.0124402) { |
| 785 | D engine 常數 | engine.cpp:4371 常數 0.984352 | src/engine.cpp:4371 | 一致 | 盤點複核 | if (f[4] < 0.984352) { |
| 786 | D engine 常數 | engine.cpp:4372 常數 0.091711 | src/engine.cpp:4372 | 一致 | 盤點複核 | if (f[3] >= 0.091711) return AA(2); |
| 787 | D engine 常數 | engine.cpp:4373 常數 0.00301763 | src/engine.cpp:4373 | 一致 | 盤點複核 | return f[7] < 0.00301763 ? AA(2) : PH; |
| 788 | D engine 常數 | engine.cpp:4377 常數 0.241446 | src/engine.cpp:4377 | 一致 | 盤點複核 | if (f[0] >= 0.241446) return f[3] >= 0.132534 ? AA(2) : PH; |
| 789 | D engine 常數 | engine.cpp:4377 常數 0.132534 | src/engine.cpp:4377 | 一致 | 盤點複核 | if (f[0] >= 0.241446) return f[3] >= 0.132534 ? AA(2) : PH; |
| 790 | D engine 常數 | engine.cpp:4378 常數 0.183605 | src/engine.cpp:4378 | 一致 | 盤點複核 | if (f[3] >= 0.183605) { |
| 791 | D engine 常數 | engine.cpp:4379 常數 0.00268996 | src/engine.cpp:4379 | 一致 | 盤點複核 | if (f[7] >= 0.00268996) return f[15] < 1.19829 ? AA(1) : PH; |
| 792 | D engine 常數 | engine.cpp:4379 常數 1.19829 | src/engine.cpp:4379 | 一致 | 盤點複核 | if (f[7] >= 0.00268996) return f[15] < 1.19829 ? AA(1) : PH; |
| 793 | D engine 常數 | engine.cpp:4382 常數 0.0225216 | src/engine.cpp:4382 | 一致 | 盤點複核 | if (f[2] >= 0.0225216) return f[2] >= 0.103327 ? AA(1) : PH; |
| 794 | D engine 常數 | engine.cpp:4382 常數 0.103327 | src/engine.cpp:4382 | 一致 | 盤點複核 | if (f[2] >= 0.0225216) return f[2] >= 0.103327 ? AA(1) : PH; |
| 795 | D engine 常數 | engine.cpp:4383 常數 0.915114 | src/engine.cpp:4383 | 一致 | 盤點複核 | if (f[5] >= 0.915114) { |
| 796 | D engine 常數 | engine.cpp:4384 常數 0.649337 | src/engine.cpp:4384 | 一致 | 盤點複核 | if (f[4] < 0.649337) return AA(2); |
| 797 | D engine 常數 | engine.cpp:4385 常數 80543.5 | src/engine.cpp:4385 | 一致 | 盤點複核 | return f[13] >= 80543.5 ? AA(2) : PH; |
| 798 | D engine 常數 | engine.cpp:4389 常數 0.0649332 | src/engine.cpp:4389 | 一致 | 盤點複核 | if (f[18] < 0.0649332) { |
| 799 | D engine 常數 | engine.cpp:4390 常數 0.0323685 | src/engine.cpp:4390 | 一致 | 盤點複核 | if (f[15] < 0.0323685) return AA(2); |
| 800 | D engine 常數 | engine.cpp:4391 常數 9497.5 | src/engine.cpp:4391 | 一致 | 盤點複核 | return f[10] >= 9497.5 ? AA(1) : PH; |
| 801 | D engine 常數 | engine.cpp:4393 常數 0.20806 | src/engine.cpp:4393 | 一致 | 盤點複核 | if (f[0] >= 0.20806) return f[0] >= 0.928628 ? AA(0) : PH; |
| 802 | D engine 常數 | engine.cpp:4393 常數 0.928628 | src/engine.cpp:4393 | 一致 | 盤點複核 | if (f[0] >= 0.20806) return f[0] >= 0.928628 ? AA(0) : PH; |
| 803 | D engine 常數 | engine.cpp:4394 常數 0.158062 | src/engine.cpp:4394 | 一致 | 盤點複核 | if (f[15] < 0.158062 && f[4] < 0.619184 && f[7] < 0.00190362) |
| 804 | D engine 常數 | engine.cpp:4394 常數 0.619184 | src/engine.cpp:4394 | 一致 | 盤點複核 | if (f[15] < 0.158062 && f[4] < 0.619184 && f[7] < 0.00190362) |
| 805 | D engine 常數 | engine.cpp:4394 常數 0.00190362 | src/engine.cpp:4394 | 一致 | 盤點複核 | if (f[15] < 0.158062 && f[4] < 0.619184 && f[7] < 0.00190362) |
| 806 | D engine 常數 | engine.cpp:4395 常數 0.00002355 | src/engine.cpp:4395 | 一致 | 盤點複核 | return f[1] < 0.00002355 ? AA(2) : PH; |
| 807 | D engine 常數 | engine.cpp:4398 常數 0.960049 | src/engine.cpp:4398 | 一致 | 盤點複核 | if (f[4] >= 0.960049) { |
| 808 | D engine 常數 | engine.cpp:4399 常數 0.000000516 | src/engine.cpp:4399 | 一致 | 盤點複核 | if (f[18] >= 0.000000516) { |
| 809 | D engine 常數 | engine.cpp:4400 常數 0.380912 | src/engine.cpp:4400 | 一致 | 盤點複核 | if (f[0] < 0.380912) return f[2] >= 0.00114401 ? AA(1) : AA(2); |
| 810 | D engine 常數 | engine.cpp:4400 常數 0.00114401 | src/engine.cpp:4400 | 一致 | 盤點複核 | if (f[0] < 0.380912) return f[2] >= 0.00114401 ? AA(1) : AA(2); |
| 811 | D engine 常數 | engine.cpp:4403 常數 0.00130897 | src/engine.cpp:4403 | 一致 | 盤點複核 | return f[2] >= 0.00130897 ? AA(2) : LG; |
| 812 | D engine 常數 | engine.cpp:4405 常數 0.0197072 | src/engine.cpp:4405 | 一致 | 盤點複核 | if (f[2] >= 0.0197072) { |
| 813 | D engine 常數 | engine.cpp:4406 常數 0.00291393 | src/engine.cpp:4406 | 一致 | 盤點複核 | if (f[18] < 0.00291393) { |
| 814 | D engine 常數 | engine.cpp:4407 常數 0.0285461 | src/engine.cpp:4407 | 一致 | 盤點複核 | if (f[2] < 0.0285461) { |
| 815 | D engine 常數 | engine.cpp:4408 常數 0.674069 | src/engine.cpp:4408 | 一致 | 盤點複核 | if (f[4] < 0.674069) return f[2] >= 0.0238979 ? AA(1) : AA(2); |
| 816 | D engine 常數 | engine.cpp:4408 常數 0.0238979 | src/engine.cpp:4408 | 一致 | 盤點複核 | if (f[4] < 0.674069) return f[2] >= 0.0238979 ? AA(1) : AA(2); |
| 817 | D engine 常數 | engine.cpp:4409 常數 0.00132773 | src/engine.cpp:4409 | 一致 | 盤點複核 | if (f[18] >= 0.00132773) return AA(2); |
| 818 | D engine 常數 | engine.cpp:4414 常數 2.63168 | src/engine.cpp:4414 | 一致 | 盤點複核 | if (f[12] < 2.63168) return f[2] >= 0.0540923 ? AA(1) : PH; |
| 819 | D engine 常數 | engine.cpp:4414 常數 0.0540923 | src/engine.cpp:4414 | 一致 | 盤點複核 | if (f[12] < 2.63168) return f[2] >= 0.0540923 ? AA(1) : PH; |
| 820 | D engine 常數 | engine.cpp:4415 常數 0.0380126 | src/engine.cpp:4415 | 一致 | 盤點複核 | if (f[2] >= 0.0380126 // f[0] >= 0.400423 // f[3] >= 0.136656) return AA(1); |
| 821 | D engine 常數 | engine.cpp:4415 常數 0.400423 | src/engine.cpp:4415 | 一致 | 盤點複核 | if (f[2] >= 0.0380126 // f[0] >= 0.400423 // f[3] >= 0.136656) return AA(1); |
| 822 | D engine 常數 | engine.cpp:4415 常數 0.136656 | src/engine.cpp:4415 | 一致 | 盤點複核 | if (f[2] >= 0.0380126 // f[0] >= 0.400423 // f[3] >= 0.136656) return AA(1); |
| 823 | D engine 常數 | engine.cpp:4416 常數 0.000193388 | src/engine.cpp:4416 | 一致 | 盤點複核 | return f[8] >= 0.000193388 ? AA(2) : PH; |
| 824 | D engine 常數 | engine.cpp:4418 常數 0.00219943 | src/engine.cpp:4418 | 一致 | 盤點複核 | if (f[18] < 0.00219943) { |
| 825 | D engine 常數 | engine.cpp:4419 常數 0.0923396 | src/engine.cpp:4419 | 一致 | 盤點複核 | if (f[3] >= 0.0923396) { |
| 826 | D engine 常數 | engine.cpp:4420 常數 0.0111265 | src/engine.cpp:4420 | 一致 | 盤點複核 | if (f[2] >= 0.0111265) { |
| 827 | D engine 常數 | engine.cpp:4421 常數 0.000665414 | src/engine.cpp:4421 | 一致 | 盤點複核 | if (f[8] < 0.000665414) { |
| 828 | D engine 常數 | engine.cpp:4422 常數 0.0000003515 | src/engine.cpp:4422 | 一致 | 盤點複核 | if (f[9] >= 400368) return f[19] < 0.0000003515 ? AA(1) : AA(2); |
| 829 | D engine 常數 | engine.cpp:4429 常數 0.111529 | src/engine.cpp:4429 | 一致 | 盤點複核 | if (f[16] < 0.111529 // f[11] >= 0.00792502) return AA(2); |
| 830 | D engine 常數 | engine.cpp:4429 常數 0.00792502 | src/engine.cpp:4429 | 一致 | 盤點複核 | if (f[16] < 0.111529 // f[11] >= 0.00792502) return AA(2); |
| 831 | D engine 常數 | engine.cpp:4430 常數 57.5 | src/engine.cpp:4430 | 一致 | 盤點複核 | return f[13] >= 57.5 ? AA(1) : AA(0); |
| 832 | D engine 常數 | engine.cpp:4432 常數 0.406237 | src/engine.cpp:4432 | 一致 | 盤點複核 | if (f[0] >= 0.406237) return AA(2); |
| 833 | D engine 常數 | engine.cpp:4433 常數 0.0162755 | src/engine.cpp:4433 | 一致 | 盤點複核 | return f[2] >= 0.0162755 ? PH : AA(2); |
| 834 | D engine 常數 | engine.cpp:4452 常數 255.0 | src/engine.cpp:4452 | 一致 | 盤點複核 | double a = c.a / 255.0; |
| 835 | D engine 常數 | engine.cpp:4469 常數 0.05 | src/engine.cpp:4469 | 一致 | 盤點複核 | static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}}; |
| 836 | D engine 常數 | engine.cpp:4469 常數 0.01 | src/engine.cpp:4469 | 一致 | 盤點複核 | static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}}; |
| 837 | D engine 常數 | engine.cpp:4469 常數 0.45 | src/engine.cpp:4469 | 一致 | 盤點複核 | static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}}; |
| 838 | D engine 常數 | engine.cpp:4469 常數 0.05 | src/engine.cpp:4469 | 一致 | 盤點複核 | static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}}; |
| 839 | D engine 常數 | engine.cpp:4469 常數 0.01 | src/engine.cpp:4469 | 一致 | 盤點複核 | static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}}; |
| 840 | D engine 常數 | engine.cpp:4469 常數 0.45 | src/engine.cpp:4469 | 一致 | 盤點複核 | static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}}; |
| 841 | D engine 常數 | engine.cpp:4471 常數 0.5 | src/engine.cpp:4471 | 一致 | 盤點複核 | static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}}; |
| 842 | D engine 常數 | engine.cpp:4471 常數 0.5 | src/engine.cpp:4471 | 一致 | 盤點複核 | static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}}; |
| 843 | D engine 常數 | engine.cpp:4471 常數 0.5 | src/engine.cpp:4471 | 一致 | 盤點複核 | static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}}; |
| 844 | D engine 常數 | engine.cpp:4471 常數 0.25 | src/engine.cpp:4471 | 一致 | 盤點複核 | static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}}; |
| 845 | D engine 常數 | engine.cpp:4471 常數 0.05 | src/engine.cpp:4471 | 一致 | 盤點複核 | static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}}; |
| 846 | D engine 常數 | engine.cpp:4471 常數 0.005 | src/engine.cpp:4471 | 一致 | 盤點複核 | static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}}; |
| 847 | D engine 常數 | engine.cpp:4478 常數 11.0 | src/engine.cpp:4478 | 一致 | 盤點複核 | priorMin[a][ph] * std::exp(std::log(priorMax[a][ph] / priorMin[a][ph]) / 11.0 * (s - 1))); |
| 848 | D engine 常數 | engine.cpp:4480 常數 11.0 | src/engine.cpp:4480 | 一致 | 盤點複核 | lenMin[a][ph] * std::exp(std::log(lenMax[a][ph] / lenMin[a][ph]) / 11.0 * (s - 1))); |
| 849 | D engine 常數 | engine.cpp:4590 常數 0.01 | src/engine.cpp:4590 | 一致 | 盤點複核 | if (std::hypot(curEnd.x - sp.start.x, curEnd.y - sp.start.y) < 0.01) break; |
| 850 | D engine 常數 | engine.cpp:4592 常數 1e100 | src/engine.cpp:4592 | 一致 | 盤點複核 | int next = -1; double bestScore = -1e100; |
| 851 | D engine 常數 | engine.cpp:4613 常數 0.01 | src/engine.cpp:4613 | 一致 | 盤點複核 | if (std::hypot(s.x - curEnd.x, s.y - curEnd.y) > 0.01) continue; |
| 852 | D engine 常數 | engine.cpp:4681 常數 0.0 | src/engine.cpp:4681 | 一致 | 盤點複核 | s.fitTol = fin(s.fitTol, 0); s.smooth = std::max(0.0, fin(s.smooth, 1.0)); |
| 853 | D engine 常數 | engine.cpp:4681 常數 1.0 | src/engine.cpp:4681 | 一致 | 盤點複核 | s.fitTol = fin(s.fitTol, 0); s.smooth = std::max(0.0, fin(s.smooth, 1.0)); |
| 854 | D engine 常數 | engine.cpp:4683 常數 0.0 | src/engine.cpp:4683 | 一致 | 盤點複核 | s.cornerDeg = std::max(0.0, std::min(180.0, fin(s.cornerDeg, 100))); |
| 855 | D engine 常數 | engine.cpp:4683 常數 180.0 | src/engine.cpp:4683 | 一致 | 盤點複核 | s.cornerDeg = std::max(0.0, std::min(180.0, fin(s.cornerDeg, 100))); |
| 856 | D engine 常數 | engine.cpp:4685 常數 0.0 | src/engine.cpp:4685 | 一致 | 盤點複核 | s.ep.costPerColor = std::max(0.0, fin(s.ep.costPerColor, 0.15)); |
| 857 | D engine 常數 | engine.cpp:4685 常數 0.15 | src/engine.cpp:4685 | 一致 | 盤點複核 | s.ep.costPerColor = std::max(0.0, fin(s.ep.costPerColor, 0.15)); |
| 858 | D engine 常數 | engine.cpp:4686 常數 1e-12 | src/engine.cpp:4686 | 一致 | 盤點複核 | s.ep.lambdaInitial = std::max(1e-12, fin(s.ep.lambdaInitial, 0.0001)); |
| 859 | D engine 常數 | engine.cpp:4686 常數 0.0001 | src/engine.cpp:4686 | 一致 | 盤點複核 | s.ep.lambdaInitial = std::max(1e-12, fin(s.ep.lambdaInitial, 0.0001)); |
| 860 | D engine 常數 | engine.cpp:4687 常數 0.0 | src/engine.cpp:4687 | 一致 | 盤點複核 | s.ep.lambdaFinal = std::max(0.0, fin(s.ep.lambdaFinal, 0.5)); |
| 861 | D engine 常數 | engine.cpp:4687 常數 0.5 | src/engine.cpp:4687 | 一致 | 盤點複核 | s.ep.lambdaFinal = std::max(0.0, fin(s.ep.lambdaFinal, 0.5)); |
| 862 | D engine 常數 | engine.cpp:4688 常數 0.0 | src/engine.cpp:4688 | 一致 | 盤點複核 | s.ep.lambdaPre = std::max(0.0, fin(s.ep.lambdaPre, 0.0001)); |
| 863 | D engine 常數 | engine.cpp:4688 常數 0.0001 | src/engine.cpp:4688 | 一致 | 盤點複核 | s.ep.lambdaPre = std::max(0.0, fin(s.ep.lambdaPre, 0.0001)); |
| 864 | D engine 常數 | engine.cpp:4689 常數 0.0 | src/engine.cpp:4689 | 一致 | 盤點複核 | s.ep.priorStrength = std::max(0.0, fin(s.ep.priorStrength, 10)); |
| 865 | D engine 常數 | engine.cpp:4690 常數 0.0 | src/engine.cpp:4690 | 一致 | 盤點複核 | s.ep.bezierStatThresh = std::max(0.0, fin(s.ep.bezierStatThresh, 0.6)); |
| 866 | D engine 常數 | engine.cpp:4690 常數 0.6 | src/engine.cpp:4690 | 一致 | 盤點複核 | s.ep.bezierStatThresh = std::max(0.0, fin(s.ep.bezierStatThresh, 0.6)); |
| 867 | D engine 常數 | engine.cpp:4691 常數 0.0 | src/engine.cpp:4691 | 一致 | 盤點複核 | s.ep.bezierStatInitial = std::max(0.0, fin(s.ep.bezierStatInitial, 1e-8)); |
| 868 | D engine 常數 | engine.cpp:4691 常數 1e-8 | src/engine.cpp:4691 | 一致 | 盤點複核 | s.ep.bezierStatInitial = std::max(0.0, fin(s.ep.bezierStatInitial, 1e-8)); |
| 869 | D engine 常數 | engine.cpp:4697 常數 0.0 | src/engine.cpp:4697 | 一致 | 盤點複核 | s.ep.priorStrengths[i] = std::max(0.0, fin(s.ep.priorStrengths[i], 10)); |
| 870 | D engine 常數 | engine.cpp:4698 常數 0.0 | src/engine.cpp:4698 | 一致 | 盤點複核 | s.ep.lengthPenalties[i] = std::max(0.0, fin(s.ep.lengthPenalties[i], 0.5)); |
| 871 | D engine 常數 | engine.cpp:4698 常數 0.5 | src/engine.cpp:4698 | 一致 | 盤點複核 | s.ep.lengthPenalties[i] = std::max(0.0, fin(s.ep.lengthPenalties[i], 0.5)); |
| 872 | D engine 常數 | engine.cpp:4706 常數 0.0 | src/engine.cpp:4706 | 一致 | 盤點複核 | s.ep.cgRelTol[i] = std::max(0.0, fin(s.ep.cgRelTol[i], 1e-5)); |
| 873 | D engine 常數 | engine.cpp:4706 常數 1e-5 | src/engine.cpp:4706 | 一致 | 盤點複核 | s.ep.cgRelTol[i] = std::max(0.0, fin(s.ep.cgRelTol[i], 1e-5)); |
| 874 | D engine 常數 | engine.cpp:4707 常數 0.0 | src/engine.cpp:4707 | 一致 | 盤點複核 | s.ep.cgAbsTol[i] = std::max(0.0, fin(s.ep.cgAbsTol[i], 1e-5)); |
| 875 | D engine 常數 | engine.cpp:4707 常數 1e-5 | src/engine.cpp:4707 | 一致 | 盤點複核 | s.ep.cgAbsTol[i] = std::max(0.0, fin(s.ep.cgAbsTol[i], 1e-5)); |
| 876 | D engine 常數 | engine.cpp:4710 常數 0.0 | src/engine.cpp:4710 | 一致 | 盤點複核 | s.ep.cgMinEps = std::max(0.0, fin(s.ep.cgMinEps, 1e-6)); |
| 877 | D engine 常數 | engine.cpp:4710 常數 1e-6 | src/engine.cpp:4710 | 一致 | 盤點複核 | s.ep.cgMinEps = std::max(0.0, fin(s.ep.cgMinEps, 1e-6)); |
| 878 | D engine 常數 | engine.cpp:4711 常數 0.0 | src/engine.cpp:4711 | 一致 | 盤點複核 | s.ep.lengthPenalty = std::max(0.0, fin(s.ep.lengthPenalty, 0.5)); |
| 879 | D engine 常數 | engine.cpp:4711 常數 0.5 | src/engine.cpp:4711 | 一致 | 盤點複核 | s.ep.lengthPenalty = std::max(0.0, fin(s.ep.lengthPenalty, 0.5)); |
| 880 | D engine 常數 | engine.cpp:4712 常數 0.0 | src/engine.cpp:4712 | 一致 | 盤點複核 | s.ep.sizePenaltyWeight = std::max(0.0, fin(s.ep.sizePenaltyWeight, 0)); |
| 881 | D engine 常數 | engine.cpp:4715 常數 0.0 | src/engine.cpp:4715 | 一致 | 盤點複核 | s.ep.punctureCornerThresh = std::max(0.0, fin(s.ep.punctureCornerThresh, 1.2)); |
| 882 | D engine 常數 | engine.cpp:4715 常數 1.2 | src/engine.cpp:4715 | 一致 | 盤點複核 | s.ep.punctureCornerThresh = std::max(0.0, fin(s.ep.punctureCornerThresh, 1.2)); |
| 883 | D engine 常數 | engine.cpp:4716 常數 0.0 | src/engine.cpp:4716 | 一致 | 盤點複核 | s.ep.punctureFlatnessThresh = std::max(0.0, fin(s.ep.punctureFlatnessThresh, 0.2)); |
| 884 | D engine 常數 | engine.cpp:4716 常數 0.2 | src/engine.cpp:4716 | 一致 | 盤點複核 | s.ep.punctureFlatnessThresh = std::max(0.0, fin(s.ep.punctureFlatnessThresh, 0.2)); |
| 885 | D engine 常數 | engine.cpp:4717 常數 0.0 | src/engine.cpp:4717 | 一致 | 盤點複核 | s.ep.riseFraction = std::max(0.0, fin(s.ep.riseFraction, 0.4)); |
| 886 | D engine 常數 | engine.cpp:4717 常數 0.4 | src/engine.cpp:4717 | 一致 | 盤點複核 | s.ep.riseFraction = std::max(0.0, fin(s.ep.riseFraction, 0.4)); |
| 887 | D engine 常數 | engine.cpp:4720 常數 0.0 | src/engine.cpp:4720 | 一致 | 盤點複核 | s.ep.edgeWeightScale = std::max(0.0, fin(s.ep.edgeWeightScale, 42)); |
| 888 | D engine 常數 | engine.cpp:4721 常數 0.0 | src/engine.cpp:4721 | 一致 | 盤點複核 | s.ep.edgeWeightFloor = std::max(0.0, fin(s.ep.edgeWeightFloor, 0.0032)); |
| 889 | D engine 常數 | engine.cpp:4721 常數 0.0032 | src/engine.cpp:4721 | 一致 | 盤點複核 | s.ep.edgeWeightFloor = std::max(0.0, fin(s.ep.edgeWeightFloor, 0.0032)); |
| 890 | D engine 常數 | engine.cpp:4722 常數 0.0 | src/engine.cpp:4722 | 一致 | 盤點複核 | s.ep.subPixelLambdaF = std::max(0.0, fin(s.ep.subPixelLambdaF, 0.1)); |
| 891 | D engine 常數 | engine.cpp:4722 常數 0.1 | src/engine.cpp:4722 | 一致 | 盤點複核 | s.ep.subPixelLambdaF = std::max(0.0, fin(s.ep.subPixelLambdaF, 0.1)); |
| 892 | D engine 常數 | engine.cpp:4723 常數 0.0 | src/engine.cpp:4723 | 一致 | 盤點複核 | s.ep.beachLambdaF = std::max(0.0, fin(s.ep.beachLambdaF, 1e-5)); |
| 893 | D engine 常數 | engine.cpp:4723 常數 1e-5 | src/engine.cpp:4723 | 一致 | 盤點複核 | s.ep.beachLambdaF = std::max(0.0, fin(s.ep.beachLambdaF, 1e-5)); |
| 894 | D engine 常數 | engine.cpp:4724 常數 0.1 | src/engine.cpp:4724 | 一致 | 盤點複核 | s.ep.colorClusterMargin = fin(s.ep.colorClusterMargin, 0.1); |
| 895 | D engine 常數 | engine.cpp:4725 常數 0.0 | src/engine.cpp:4725 | 一致 | 盤點複核 | s.ep.selfWeightEps = std::max(0.0, fin(s.ep.selfWeightEps, 0.1)); |
| 896 | D engine 常數 | engine.cpp:4725 常數 0.1 | src/engine.cpp:4725 | 一致 | 盤點複核 | s.ep.selfWeightEps = std::max(0.0, fin(s.ep.selfWeightEps, 0.1)); |
| 897 | D engine 常數 | engine.cpp:4726 常數 0.0 | src/engine.cpp:4726 | 一致 | 盤點複核 | s.ep.selfWeightPenaltyLow = std::max(0.0, fin(s.ep.selfWeightPenaltyLow, 0.01)); |
| 898 | D engine 常數 | engine.cpp:4726 常數 0.01 | src/engine.cpp:4726 | 一致 | 盤點複核 | s.ep.selfWeightPenaltyLow = std::max(0.0, fin(s.ep.selfWeightPenaltyLow, 0.01)); |
| 899 | D engine 常數 | engine.cpp:4727 常數 0.0 | src/engine.cpp:4727 | 一致 | 盤點複核 | s.ep.selfWeightPenaltyHigh = std::max(0.0, fin(s.ep.selfWeightPenaltyHigh, 1)); |
| 900 | D engine 常數 | engine.cpp:4728 常數 0.0 | src/engine.cpp:4728 | 一致 | 盤點複核 | s.ep.airPressureWeight = std::max(0.0, fin(s.ep.airPressureWeight, 5)); |
| 901 | D engine 常數 | engine.cpp:4729 常數 0.0 | src/engine.cpp:4729 | 一致 | 盤點複核 | s.ep.antiInvMeasScale = std::max(0.0, fin(s.ep.antiInvMeasScale, 1.5)); |
| 902 | D engine 常數 | engine.cpp:4729 常數 1.5 | src/engine.cpp:4729 | 一致 | 盤點複核 | s.ep.antiInvMeasScale = std::max(0.0, fin(s.ep.antiInvMeasScale, 1.5)); |
| 903 | D engine 常數 | engine.cpp:4730 常數 0.0 | src/engine.cpp:4730 | 一致 | 盤點複核 | s.ep.antiInvPriorScale = std::max(0.0, fin(s.ep.antiInvPriorScale, 1.5)); |
| 904 | D engine 常數 | engine.cpp:4730 常數 1.5 | src/engine.cpp:4730 | 一致 | 盤點複核 | s.ep.antiInvPriorScale = std::max(0.0, fin(s.ep.antiInvPriorScale, 1.5)); |
| 905 | D engine 常數 | engine.cpp:4731 常數 0.0 | src/engine.cpp:4731 | 一致 | 盤點複核 | s.ep.cgMaxEps = std::max(0.0, fin(s.ep.cgMaxEps, 0.01)); |
| 906 | D engine 常數 | engine.cpp:4731 常數 0.01 | src/engine.cpp:4731 | 一致 | 盤點複核 | s.ep.cgMaxEps = std::max(0.0, fin(s.ep.cgMaxEps, 0.01)); |
| 907 | D engine 常數 | engine.cpp:4732 常數 0.0 | src/engine.cpp:4732 | 一致 | 盤點複核 | s.ep.cgStepFraction = std::max(0.0, fin(s.ep.cgStepFraction, 0.1)); |
| 908 | D engine 常數 | engine.cpp:4732 常數 0.1 | src/engine.cpp:4732 | 一致 | 盤點複核 | s.ep.cgStepFraction = std::max(0.0, fin(s.ep.cgStepFraction, 0.1)); |
| 909 | D engine 常數 | engine.cpp:4733 常數 0.0 | src/engine.cpp:4733 | 一致 | 盤點複核 | s.ep.cgQuadRelTol = std::max(0.0, fin(s.ep.cgQuadRelTol, 0.001)); |
| 910 | D engine 常數 | engine.cpp:4733 常數 0.001 | src/engine.cpp:4733 | 一致 | 盤點複核 | s.ep.cgQuadRelTol = std::max(0.0, fin(s.ep.cgQuadRelTol, 0.001)); |
| 911 | D engine 常數 | engine.cpp:4734 常數 0.0 | src/engine.cpp:4734 | 一致 | 盤點複核 | s.ep.cgMaxStep = std::max(0.0, fin(s.ep.cgMaxStep, 0.3)); |
| 912 | D engine 常數 | engine.cpp:4734 常數 0.3 | src/engine.cpp:4734 | 一致 | 盤點複核 | s.ep.cgMaxStep = std::max(0.0, fin(s.ep.cgMaxStep, 0.3)); |
| 913 | D engine 常數 | engine.cpp:4735 常數 0.5 | src/engine.cpp:4735 | 一致 | 盤點複核 | s.ep.cgBlindBlend = fin(s.ep.cgBlindBlend, 0.5); |
| 914 | D engine 常數 | engine.cpp:4867 常數 255.0 | src/engine.cpp:4867 | 一致 | 盤點複核 | int n = (int)(float)(v * 255.0 + 0.5); |
| 915 | D engine 常數 | engine.cpp:4867 常數 0.5 | src/engine.cpp:4867 | 一致 | 盤點複核 | int n = (int)(float)(v * 255.0 + 0.5); |
| 916 | D engine 常數 | engine.cpp:5000 常數 1e15 | src/engine.cpp:5000 | 一致 | 盤點複核 | return std::max(-1e15, std::min(1e15, v)); |
| 917 | D engine 常數 | engine.cpp:5000 常數 1e15 | src/engine.cpp:5000 | 一致 | 盤點複核 | return std::max(-1e15, std::min(1e15, v)); |
| 918 | D engine 常數 | engine.cpp:5021 常數 1e9 | src/engine.cpp:5021 | 一致 | 盤點複核 | mx = std::min(mx, 1e9); my = std::min(my, 1e9); |
| 919 | D engine 常數 | engine.cpp:5021 常數 1e9 | src/engine.cpp:5021 | 一致 | 盤點複核 | mx = std::min(mx, 1e9); my = std::min(my, 1e9); |
| 920 | D engine 常數 | engine.cpp:5022 常數 0.5 | src/engine.cpp:5022 | 一致 | 盤點複核 | int w = (int)std::floor(mx + 0.5), h = (int)std::floor(my + 0.5); |
| 921 | D engine 常數 | engine.cpp:5022 常數 0.5 | src/engine.cpp:5022 | 一致 | 盤點複核 | int w = (int)std::floor(mx + 0.5), h = (int)std::floor(my + 0.5); |
| 922 | D engine 常數 | engine.cpp:5046 常數 0.25 | src/engine.cpp:5046 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 923 | D engine 常數 | engine.cpp:5046 常數 0.5 | src/engine.cpp:5046 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 924 | D engine 常數 | engine.cpp:5046 常數 0.75 | src/engine.cpp:5046 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 925 | D engine 常數 | engine.cpp:5046 常數 1.0 | src/engine.cpp:5046 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 926 | D engine 常數 | engine.cpp:5053 常數 0.5 | src/engine.cpp:5053 | 一致 | 盤點複核 | return 0.5 * sum; |
| 927 | D engine 常數 | engine.cpp:5068 常數 0.25 | src/engine.cpp:5068 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 928 | D engine 常數 | engine.cpp:5068 常數 0.5 | src/engine.cpp:5068 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 929 | D engine 常數 | engine.cpp:5068 常數 0.75 | src/engine.cpp:5068 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 930 | D engine 常數 | engine.cpp:5068 常數 1.0 | src/engine.cpp:5068 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 931 | D engine 常數 | engine.cpp:5199 常數 1.0 | src/engine.cpp:5199 | 一致 | 盤點複核 | s += "<?xml version=\"1.0\" encoding=\"UTF-8\" ?>"; s += NL; |
| 932 | D engine 常數 | engine.cpp:5200 常數 1.1 | src/engine.cpp:5200 | 一致 | 盤點複核 | s += "<!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" " |
| 933 | D engine 常數 | engine.cpp:5201 常數 1.1 | src/engine.cpp:5201 | 一致 | 盤點複核 | "\"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\">"; s += NL; |
| 934 | D engine 常數 | engine.cpp:5204 常數 1.1 | src/engine.cpp:5204 | 一致 | 盤點複核 | "\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\">"; |
| 935 | D engine 常數 | engine.cpp:5216 常數 0.09375 | src/engine.cpp:5216 | 一致 | 盤點複核 | s += " stroke=\"" + hexRgb(reg.color) + "\" stroke-width=\"0.09375\""; |
| 936 | D engine 常數 | engine.cpp:5218 常數 1.00 | src/engine.cpp:5218 | 一致 | 盤點複核 | if (reg.color.a > 250) std::snprintf(ob, sizeof ob, "1.00"); |
| 937 | D engine 常數 | engine.cpp:5219 常數 255.0 | src/engine.cpp:5219 | 一致 | 盤點複核 | else std::snprintf(ob, sizeof ob, "%0.2f", reg.color.a / 255.0); |
| 938 | D engine 常數 | engine.cpp:5242 常數 3.0 | src/engine.cpp:5242 | 一致 | 盤點複核 | s += "%!PS-Adobe-3.0 EPSF-3.0"; s += NL; |
| 939 | D engine 常數 | engine.cpp:5242 常數 3.0 | src/engine.cpp:5242 | 一致 | 盤點複核 | s += "%!PS-Adobe-3.0 EPSF-3.0"; s += NL; |
| 940 | D engine 常數 | engine.cpp:5263 常數 0.09375 | src/engine.cpp:5263 | 一致 | 盤點複核 | s += "/er { gsave fill grestore 0.09375 setlinewidth stroke } def"; s += NL; |
| 941 | D engine 常數 | engine.cpp:5294 常數 0.09375 | src/engine.cpp:5294 | 一致 | 盤點複核 | ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er") |
| 942 | D engine 常數 | engine.cpp:5303 常數 0.09375 | src/engine.cpp:5303 | 一致 | 盤點複核 | ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er") |
| 943 | D engine 常數 | engine.cpp:5316 常數 0.09375 | src/engine.cpp:5316 | 一致 | 盤點複核 | std::string content = "0.09375 w"; content += NL; |
| 944 | D engine 常數 | engine.cpp:5350 常數 1.4 | src/engine.cpp:5350 | 一致 | 盤點複核 | std::string s = "%PDF-1.4"; s += NL; |
| 945 | D engine 常數 | engine.cpp:5379 常數 255.0 | src/engine.cpp:5379 | 一致 | 盤點複核 | std::snprintf(buf, sizeof buf, "/Vmt%d <</CA %.3f/ca %.3f>>", a, a / 255.0, a / 255.0); |
| 946 | D engine 常數 | engine.cpp:5379 常數 255.0 | src/engine.cpp:5379 | 一致 | 盤點複核 | std::snprintf(buf, sizeof buf, "/Vmt%d <</CA %.3f/ca %.3f>>", a, a / 255.0, a / 255.0); |
| 947 | D engine 常數 | engine.cpp:5409 常數 3.0 | src/engine.cpp:5409 | 一致 | 盤點複核 | line("%!PS-Adobe-3.0"); |
| 948 | D engine 常數 | engine.cpp:5415 常數 0.0000 | src/engine.cpp:5415 | 一致 | 盤點複核 | line("%%HiResBoundingBox: 0.0000 0.0000 " + f2(imW) + " " + f2(imH)); |
| 949 | D engine 常數 | engine.cpp:5415 常數 0.0000 | src/engine.cpp:5415 | 一致 | 盤點複核 | line("%%HiResBoundingBox: 0.0000 0.0000 " + f2(imW) + " " + f2(imH)); |
| 950 | D engine 常數 | engine.cpp:5418 常數 1.0 | src/engine.cpp:5418 | 一致 | 盤點複核 | line("%%DocumentNeededResources: procset Adobe_level2_AI5 1.0 0"); |
| 951 | D engine 常數 | engine.cpp:5419 常數 1.0 | src/engine.cpp:5419 | 一致 | 盤點複核 | line("%%+ procset Adobe_typography_AI5 1.0 0"); |
| 952 | D engine 常數 | engine.cpp:5421 常數 1.0 | src/engine.cpp:5421 | 一致 | 盤點複核 | line("%%+ procset Adobe_Illustrator_AI5 1.0 0"); |
| 953 | D engine 常數 | engine.cpp:5435 常數 0.8 | src/engine.cpp:5435 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 954 | D engine 常數 | engine.cpp:5435 常數 0.8 | src/engine.cpp:5435 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 955 | D engine 常數 | engine.cpp:5435 常數 0.8 | src/engine.cpp:5435 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 956 | D engine 常數 | engine.cpp:5435 常數 0.9 | src/engine.cpp:5435 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 957 | D engine 常數 | engine.cpp:5435 常數 0.9 | src/engine.cpp:5435 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 958 | D engine 常數 | engine.cpp:5435 常數 0.9 | src/engine.cpp:5435 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 959 | D engine 常數 | engine.cpp:5438 常數 1.0 | src/engine.cpp:5438 | 一致 | 盤點複核 | line("%%IncludeResource: procset Adobe_level2_AI5 1.0 0"); |
| 960 | D engine 常數 | engine.cpp:5439 常數 1.0 | src/engine.cpp:5439 | 一致 | 盤點複核 | line("%%IncludeResource: procset Adobe_typography_AI5 1.0 0"); |
| 961 | D engine 常數 | engine.cpp:5441 常數 1.0 | src/engine.cpp:5441 | 一致 | 盤點複核 | line("%%IncludeResource: procset Adobe_Illustrator_AI5 1.0 0"); |
| 962 | D engine 常數 | engine.cpp:5452 常數 10.43 | src/engine.cpp:5452 | 一致 | 盤點複核 | line("10.43 M"); |
| 963 | D engine 常數 | engine.cpp:5453 常數 0.09375 | src/engine.cpp:5453 | 一致 | 盤點複核 | line("0.09375 w"); |
| 964 | D engine 常數 | engine.cpp:5454 常數 0.0000 | src/engine.cpp:5454 | 一致 | 盤點複核 | line("[] 0.0000 d"); |
| 965 | D engine 常數 | engine.cpp:5495 常數 72.0 | src/engine.cpp:5495 | 一致 | 盤點複核 | auto TX = [&](double x) { return sanitizeCoord(x) / 72.0; };         // x·ptW/(72·imW), pt=im |
| 966 | D engine 常數 | engine.cpp:5496 常數 72.0 | src/engine.cpp:5496 | 一致 | 盤點複核 | auto TY = [&](double y) { return (imH - sanitizeCoord(y)) / 72.0; }; // (imH−y)·ptH/(72·imH)；imH=0 亦同式（D#98） |
| 967 | D engine 常數 | engine.cpp:5509 常數 0.0 | src/engine.cpp:5509 | 一致 | 盤點複核 | if (t == "-0.0") t = "0.0"; |
| 968 | D engine 常數 | engine.cpp:5509 常數 0.0 | src/engine.cpp:5509 | 一致 | 盤點複核 | if (t == "-0.0") t = "0.0"; |
| 969 | D engine 常數 | engine.cpp:5554 常數 1.25 | src/engine.cpp:5554 | 一致 | 盤點複核 | pair(9, "$DIMEXE"); pair(40, real(1.25)); |
| 970 | D engine 常數 | engine.cpp:5566 常數 286.3055555555555 | src/engine.cpp:5566 | 一致 | 盤點複核 | pair(12, real(286.3055555555555)); pair(22, real(148.5)); |
| 971 | D engine 常數 | engine.cpp:5566 常數 148.5 | src/engine.cpp:5566 | 一致 | 盤點複核 | pair(12, real(286.3055555555555)); pair(22, real(148.5)); |
| 972 | D engine 常數 | engine.cpp:5571 常數 1.92798353909465 | src/engine.cpp:5571 | 一致 | 盤點複核 | pair(40, real(297)); pair(41, real(1.92798353909465)); |
| 973 | D engine 常數 | engine.cpp:5590 常數 12.7 | src/engine.cpp:5590 | 一致 | 盤點複核 | {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, -6.35, 0, -6.35}}, |
| 974 | D engine 常數 | engine.cpp:5590 常數 6.35 | src/engine.cpp:5590 | 一致 | 盤點複核 | {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, -6.35, 0, -6.35}}, |
| 975 | D engine 常數 | engine.cpp:5590 常數 12.7 | src/engine.cpp:5590 | 一致 | 盤點複核 | {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, -6.35, 0, -6.35}}, |
| 976 | D engine 常數 | engine.cpp:5590 常數 6.35 | src/engine.cpp:5590 | 一致 | 盤點複核 | {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, -6.35, 0, -6.35}}, |
| 977 | D engine 常數 | engine.cpp:5590 常數 6.35 | src/engine.cpp:5590 | 一致 | 盤點複核 | {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, -6.35, 0, -6.35}}, |
| 978 | D engine 常數 | engine.cpp:5591 常數 6.35 | src/engine.cpp:5591 | 一致 | 盤點複核 | {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.35, -3.175, 0, -3.175}}, |
| 979 | D engine 常數 | engine.cpp:5591 常數 3.175 | src/engine.cpp:5591 | 一致 | 盤點複核 | {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.35, -3.175, 0, -3.175}}, |
| 980 | D engine 常數 | engine.cpp:5591 常數 6.35 | src/engine.cpp:5591 | 一致 | 盤點複核 | {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.35, -3.175, 0, -3.175}}, |
| 981 | D engine 常數 | engine.cpp:5591 常數 3.175 | src/engine.cpp:5591 | 一致 | 盤點複核 | {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.35, -3.175, 0, -3.175}}, |
| 982 | D engine 常數 | engine.cpp:5591 常數 3.175 | src/engine.cpp:5591 | 一致 | 盤點複核 | {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.35, -3.175, 0, -3.175}}, |
| 983 | D engine 常數 | engine.cpp:5592 常數 25.4 | src/engine.cpp:5592 | 一致 | 盤點複核 | {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4, -12.7, 0, -12.7}}, |
| 984 | D engine 常數 | engine.cpp:5592 常數 12.7 | src/engine.cpp:5592 | 一致 | 盤點複核 | {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4, -12.7, 0, -12.7}}, |
| 985 | D engine 常數 | engine.cpp:5592 常數 25.4 | src/engine.cpp:5592 | 一致 | 盤點複核 | {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4, -12.7, 0, -12.7}}, |
| 986 | D engine 常數 | engine.cpp:5592 常數 12.7 | src/engine.cpp:5592 | 一致 | 盤點複核 | {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4, -12.7, 0, -12.7}}, |
| 987 | D engine 常數 | engine.cpp:5592 常數 12.7 | src/engine.cpp:5592 | 一致 | 盤點複核 | {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4, -12.7, 0, -12.7}}, |
| 988 | D engine 常數 | engine.cpp:5593 常數 31.75 | src/engine.cpp:5593 | 一致 | 盤點複核 | {"CENTER", "Center ____ _ ____ _ ____ _ ____ _ ____ _ ____", {31.75, -6.35, 6.35, -6.35}}, |
| 989 | D engine 常數 | engine.cpp:5593 常數 6.35 | src/engine.cpp:5593 | 一致 | 盤點複核 | {"CENTER", "Center ____ _ ____ _ ____ _ ____ _ ____ _ ____", {31.75, -6.35, 6.35, -6.35}}, |
| 990 | D engine 常數 | engine.cpp:5593 常數 6.35 | src/engine.cpp:5593 | 一致 | 盤點複核 | {"CENTER", "Center ____ _ ____ _ ____ _ ____ _ ____ _ ____", {31.75, -6.35, 6.35, -6.35}}, |
| 991 | D engine 常數 | engine.cpp:5593 常數 6.35 | src/engine.cpp:5593 | 一致 | 盤點複核 | {"CENTER", "Center ____ _ ____ _ ____ _ ____ _ ____ _ ____", {31.75, -6.35, 6.35, -6.35}}, |
| 992 | D engine 常數 | engine.cpp:5594 常數 19.05 | src/engine.cpp:5594 | 一致 | 盤點複核 | {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3.175, -3.175}}, |
| 993 | D engine 常數 | engine.cpp:5594 常數 3.175 | src/engine.cpp:5594 | 一致 | 盤點複核 | {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3.175, -3.175}}, |
| 994 | D engine 常數 | engine.cpp:5594 常數 3.175 | src/engine.cpp:5594 | 一致 | 盤點複核 | {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3.175, -3.175}}, |
| 995 | D engine 常數 | engine.cpp:5594 常數 3.175 | src/engine.cpp:5594 | 一致 | 盤點複核 | {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3.175, -3.175}}, |
| 996 | D engine 常數 | engine.cpp:5595 常數 63.5 | src/engine.cpp:5595 | 一致 | 盤點複核 | {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7, -12.7}}, |
| 997 | D engine 常數 | engine.cpp:5595 常數 12.7 | src/engine.cpp:5595 | 一致 | 盤點複核 | {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7, -12.7}}, |
| 998 | D engine 常數 | engine.cpp:5595 常數 12.7 | src/engine.cpp:5595 | 一致 | 盤點複核 | {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7, -12.7}}, |
| 999 | D engine 常數 | engine.cpp:5595 常數 12.7 | src/engine.cpp:5595 | 一致 | 盤點複核 | {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7, -12.7}}, |
| 1000 | D engine 常數 | engine.cpp:5596 常數 12.7 | src/engine.cpp:5596 | 一致 | 盤點複核 | {"DASHDOT", "Dash dot __ . __ . __ . __ . __ . __ . __ . __", {12.7, -6.35, 0, -6.35}}, |
| 1001 | D engine 常數 | engine.cpp:5596 常數 6.35 | src/engine.cpp:5596 | 一致 | 盤點複核 | {"DASHDOT", "Dash dot __ . __ . __ . __ . __ . __ . __ . __", {12.7, -6.35, 0, -6.35}}, |
| 1002 | D engine 常數 | engine.cpp:5596 常數 6.35 | src/engine.cpp:5596 | 一致 | 盤點複核 | {"DASHDOT", "Dash dot __ . __ . __ . __ . __ . __ . __ . __", {12.7, -6.35, 0, -6.35}}, |
| 1003 | D engine 常數 | engine.cpp:5597 常數 6.35 | src/engine.cpp:5597 | 一致 | 盤點複核 | {"DASHDOT2", "Dash dot (.5x) _._._._._._._._._._._._._._._.", {6.35, -3.175, 0, -3.175}}, |
| 1004 | D engine 常數 | engine.cpp:5597 常數 3.175 | src/engine.cpp:5597 | 一致 | 盤點複核 | {"DASHDOT2", "Dash dot (.5x) _._._._._._._._._._._._._._._.", {6.35, -3.175, 0, -3.175}}, |
| 1005 | D engine 常數 | engine.cpp:5597 常數 3.175 | src/engine.cpp:5597 | 一致 | 盤點複核 | {"DASHDOT2", "Dash dot (.5x) _._._._._._._._._._._._._._._.", {6.35, -3.175, 0, -3.175}}, |
| 1006 | D engine 常數 | engine.cpp:5598 常數 25.4 | src/engine.cpp:5598 | 一致 | 盤點複核 | {"DASHDOTX2", "Dash dot (2x) ____  .  ____  .  ____  .  ___", {25.4, -12.7, 0, -12.7}}, |
| 1007 | D engine 常數 | engine.cpp:5598 常數 12.7 | src/engine.cpp:5598 | 一致 | 盤點複核 | {"DASHDOTX2", "Dash dot (2x) ____  .  ____  .  ____  .  ___", {25.4, -12.7, 0, -12.7}}, |
| 1008 | D engine 常數 | engine.cpp:5598 常數 12.7 | src/engine.cpp:5598 | 一致 | 盤點複核 | {"DASHDOTX2", "Dash dot (2x) ____  .  ____  .  ____  .  ___", {25.4, -12.7, 0, -12.7}}, |
| 1009 | D engine 常數 | engine.cpp:5599 常數 12.7 | src/engine.cpp:5599 | 一致 | 盤點複核 | {"DASHED", "Dashed __ __ __ __ __ __ __ __ __ __ __ __ __ _", {12.7, -6.35}}, |
| 1010 | D engine 常數 | engine.cpp:5599 常數 6.35 | src/engine.cpp:5599 | 一致 | 盤點複核 | {"DASHED", "Dashed __ __ __ __ __ __ __ __ __ __ __ __ __ _", {12.7, -6.35}}, |
| 1011 | D engine 常數 | engine.cpp:5600 常數 6.35 | src/engine.cpp:5600 | 一致 | 盤點複核 | {"DASHED2", "Dashed (.5x) _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _", {6.35, -3.175}}, |
| 1012 | D engine 常數 | engine.cpp:5600 常數 3.175 | src/engine.cpp:5600 | 一致 | 盤點複核 | {"DASHED2", "Dashed (.5x) _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _", {6.35, -3.175}}, |
| 1013 | D engine 常數 | engine.cpp:5601 常數 25.4 | src/engine.cpp:5601 | 一致 | 盤點複核 | {"DASHEDX2", "Dashed (2x) ____  ____  ____  ____  ____  ___", {25.4, -12.7}}, |
| 1014 | D engine 常數 | engine.cpp:5601 常數 12.7 | src/engine.cpp:5601 | 一致 | 盤點複核 | {"DASHEDX2", "Dashed (2x) ____  ____  ____  ____  ____  ___", {25.4, -12.7}}, |
| 1015 | D engine 常數 | engine.cpp:5602 常數 12.7 | src/engine.cpp:5602 | 一致 | 盤點複核 | {"DIVIDE", "Divide ____ . . ____ . . ____ . . ____ . . ____", {12.7, -6.35, 0, -6.35, 0, -6.35}}, |
| 1016 | D engine 常數 | engine.cpp:5602 常數 6.35 | src/engine.cpp:5602 | 一致 | 盤點複核 | {"DIVIDE", "Divide ____ . . ____ . . ____ . . ____ . . ____", {12.7, -6.35, 0, -6.35, 0, -6.35}}, |
| 1017 | D engine 常數 | engine.cpp:5602 常數 6.35 | src/engine.cpp:5602 | 一致 | 盤點複核 | {"DIVIDE", "Divide ____ . . ____ . . ____ . . ____ . . ____", {12.7, -6.35, 0, -6.35, 0, -6.35}}, |
| 1018 | D engine 常數 | engine.cpp:5602 常數 6.35 | src/engine.cpp:5602 | 一致 | 盤點複核 | {"DIVIDE", "Divide ____ . . ____ . . ____ . . ____ . . ____", {12.7, -6.35, 0, -6.35, 0, -6.35}}, |
| 1019 | D engine 常數 | engine.cpp:5603 常數 6.35 | src/engine.cpp:5603 | 一致 | 盤點複核 | {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0, -3.175, 0, -3.175}}, |
| 1020 | D engine 常數 | engine.cpp:5603 常數 3.175 | src/engine.cpp:5603 | 一致 | 盤點複核 | {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0, -3.175, 0, -3.175}}, |
| 1021 | D engine 常數 | engine.cpp:5603 常數 3.175 | src/engine.cpp:5603 | 一致 | 盤點複核 | {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0, -3.175, 0, -3.175}}, |
| 1022 | D engine 常數 | engine.cpp:5603 常數 3.175 | src/engine.cpp:5603 | 一致 | 盤點複核 | {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0, -3.175, 0, -3.175}}, |
| 1023 | D engine 常數 | engine.cpp:5604 常數 25.4 | src/engine.cpp:5604 | 一致 | 盤點複核 | {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, -12.7, 0, -12.7}}, |
| 1024 | D engine 常數 | engine.cpp:5604 常數 12.7 | src/engine.cpp:5604 | 一致 | 盤點複核 | {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, -12.7, 0, -12.7}}, |
| 1025 | D engine 常數 | engine.cpp:5604 常數 12.7 | src/engine.cpp:5604 | 一致 | 盤點複核 | {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, -12.7, 0, -12.7}}, |
| 1026 | D engine 常數 | engine.cpp:5604 常數 12.7 | src/engine.cpp:5604 | 一致 | 盤點複核 | {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, -12.7, 0, -12.7}}, |
| 1027 | D engine 常數 | engine.cpp:5605 常數 6.35 | src/engine.cpp:5605 | 一致 | 盤點複核 | {"DOT", "Dot . . . . . . . . . . . . . . . . . . . . . .", {0, -6.35}}, |
| 1028 | D engine 常數 | engine.cpp:5606 常數 3.175 | src/engine.cpp:5606 | 一致 | 盤點複核 | {"DOT2", "Dot (.5x) .....................................", {0, -3.175}}, |
| 1029 | D engine 常數 | engine.cpp:5607 常數 12.7 | src/engine.cpp:5607 | 一致 | 盤點複核 | {"DOTX2", "Dot (2x) .  .  .  .  .  .  .  .  .  .  .  .  .", {0, -12.7}}, |
| 1030 | D engine 常數 | engine.cpp:5639 常數 0.75 | src/engine.cpp:5639 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0"); |
| 1031 | D engine 常數 | engine.cpp:5640 常數 2.5 | src/engine.cpp:5640 | 一致 | 盤點複核 | pair(42, real(2.5)); pair(3, "txt"); pair(4, ""); |
| 1032 | D engine 常數 | engine.cpp:5662 常數 3.75 | src/engine.cpp:5662 | 一致 | 盤點複核 | pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1)); |
| 1033 | D engine 常數 | engine.cpp:5664 常數 2.5 | src/engine.cpp:5664 | 一致 | 盤點複核 | pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); |
| 1034 | D engine 常數 | engine.cpp:5664 常數 0.03937007874016 | src/engine.cpp:5664 | 一致 | 盤點複核 | pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); |
| 1035 | D engine 常數 | engine.cpp:5722 常數 0.0005 | src/engine.cpp:5722 | 一致 | 盤點複核 | double flatThresh = opt.dxfMode == 2 ? 0.0005 : 0.002; |
| 1036 | D engine 常數 | engine.cpp:5722 常數 0.002 | src/engine.cpp:5722 | 一致 | 盤點複核 | double flatThresh = opt.dxfMode == 2 ? 0.0005 : 0.002; |
| 1037 | D engine 常數 | engine.cpp:5741 常數 29.0 | src/engine.cpp:5741 | 一致 | 盤點複核 | double t = i / 29.0, u = 1 - t; |
| 1038 | D engine 常數 | engine.cpp:5793 常數 0.5 | src/engine.cpp:5793 | 一致 | 盤點複核 | pair(49, real(0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 1039 | D engine 常數 | engine.cpp:5794 常數 0.5 | src/engine.cpp:5794 | 一致 | 盤點複核 | pair(49, real(-0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 1040 | D engine 常數 | engine.cpp:5805 常數 1e20 | src/engine.cpp:5805 | 一致 | 盤點複核 | {"Layout1", 1, "688", "5", "16", 420, 297, 1e20, -1e20, 1}, |
| 1041 | D engine 常數 | engine.cpp:5805 常數 1e20 | src/engine.cpp:5805 | 一致 | 盤點複核 | {"Layout1", 1, "688", "5", "16", 420, 297, 1e20, -1e20, 1}, |
| 1042 | E DLL 核心函式 | DL_WriterA:: | dll.c L1035 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1043 | E DLL 核心函式 | SuperPixel::clearStats | dll.c L1036 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1044 | E DLL 核心函式 | PixelSegment::clearStats | dll.c L1037 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1045 | E DLL 核心函式 | PixelSegment::addPixelF | dll.c L1038 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1046 | E DLL 核心函式 | Configuration::Configuration | dll.c L1039 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1047 | E DLL 核心函式 | Configuration:: | dll.c L1040 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1048 | E DLL 核心函式 | ParameterFiler::addParameter | dll.c L1041 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1049 | E DLL 核心函式 | StateContainer::afterCGReset | dll.c L1042 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1050 | E DLL 核心函式 | StateContainer::findGradient | dll.c L1043 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1051 | E DLL 核心函式 | StateContainer::endOfIteration | dll.c L1044 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1052 | E DLL 核心函式 | StateContainer::startOfIteration | dll.c L1045 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1053 | E DLL 核心函式 | StateContainer::getGradientPointers | dll.c L1046 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1054 | E DLL 核心函式 | StateContainer::afterMove | dll.c L1047 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1055 | E DLL 核心函式 | SubPixelSegment::clearStats | dll.c L1048 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1056 | E DLL 核心函式 | SubPixelSegment::addPixelF | dll.c L1049 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1057 | E DLL 核心函式 | ExporterSettings:: | dll.c L1050 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1058 | E DLL 核心函式 | CoOccurrenceMatrix:: | dll.c L1051 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1059 | E DLL 核心函式 | CancelTaskException:: | dll.c L1052 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1060 | E DLL 核心函式 | CompatiblePdfWriter::startGroup | dll.c L1054 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1061 | E DLL 核心函式 | CompatiblePdfWriter::writeCurve | dll.c L1055 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1062 | E DLL 核心函式 | CompatiblePdfWriter::setupWriter | dll.c L1056 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1063 | E DLL 核心函式 | CompatiblePdfWriter::startObject | dll.c L1057 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1064 | E DLL 核心函式 | CompatiblePdfWriter::startRegion | dll.c L1058 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1065 | E DLL 核心函式 | CompatiblePdfWriter::includeRegion | dll.c L1059 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1066 | E DLL 核心函式 | CompatiblePdfWriter::finalizeRegion | dll.c L1060 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1067 | E DLL 核心函式 | CompatiblePdfWriter::endGroup | dll.c L1061 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1068 | E DLL 核心函式 | CompatiblePdfWriter::finalize | dll.c L1062 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1069 | E DLL 核心函式 | CompatiblePdfWriter::writeLine | dll.c L1063 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1070 | E DLL 核心函式 | CompatiblePdfWriter:: | dll.c L1064 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1071 | E DLL 核心函式 | ParameterClassifier:: | dll.c L1065 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1072 | E DLL 核心函式 | sla::BezierCurve | dll.c L1066 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1073 | E DLL 核心函式 | sla::compareAscending | dll.c L1072 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1074 | E DLL 核心函式 | sla::compareDescending | dll.c L1073 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1075 | E DLL 核心函式 | sla::Vec | dll.c L1074 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1076 | E DLL 核心函式 | sla::Array | dll.c L1076 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1077 | E DLL 核心函式 | sla::Array1 | dll.c L1125 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1078 | E DLL 核心函式 | sla::Array2 | dll.c L1128 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1079 | E DLL 核心函式 | sla::operator | dll.c L1133 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1080 | E DLL 核心函式 | Writer::setupWriter | dll.c L1136 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1081 | E DLL 核心函式 | Writer:: | dll.c L1137 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1082 | E DLL 核心函式 | Palette:: | dll.c L1138 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1083 | E DLL 核心函式 | AiWriter::startGroup | dll.c L1139 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1084 | E DLL 核心函式 | AiWriter::writeCurve | dll.c L1140 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1085 | E DLL 核心函式 | AiWriter::setupWriter | dll.c L1141 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1086 | E DLL 核心函式 | AiWriter::startRegion | dll.c L1142 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1087 | E DLL 核心函式 | AiWriter::includeRegion | dll.c L1143 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1088 | E DLL 核心函式 | AiWriter::finalizeRegion | dll.c L1144 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1089 | E DLL 核心函式 | AiWriter::endGroup | dll.c L1145 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1090 | E DLL 核心函式 | AiWriter::finalize | dll.c L1146 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1091 | E DLL 核心函式 | AiWriter::writeLine | dll.c L1147 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1092 | E DLL 核心函式 | AiWriter:: | dll.c L1148 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1093 | E DLL 核心函式 | PixelMap::PixelMap | dll.c L1149 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1094 | E DLL 核心函式 | DxfWriter::writeCurve | dll.c L1151 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1095 | E DLL 核心函式 | DxfWriter::setupWriter | dll.c L1152 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1096 | E DLL 核心函式 | DxfWriter::startRegion | dll.c L1153 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1097 | E DLL 核心函式 | DxfWriter::includeRegion | dll.c L1154 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1098 | E DLL 核心函式 | DxfWriter::writeDxfHeader | dll.c L1156 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1099 | E DLL 核心函式 | DxfWriter::finalize | dll.c L1158 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1100 | E DLL 核心函式 | DxfWriter::layerName | dll.c L1159 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1101 | E DLL 核心函式 | DxfWriter::writeLine | dll.c L1160 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1102 | E DLL 核心函式 | DxfWriter:: | dll.c L1161 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1103 | E DLL 核心函式 | EpsWriter::startGroup | dll.c L1162 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1104 | E DLL 核心函式 | EpsWriter::writeCurve | dll.c L1163 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1105 | E DLL 核心函式 | EpsWriter::setupWriter | dll.c L1164 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1106 | E DLL 核心函式 | EpsWriter::startRegion | dll.c L1165 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1107 | E DLL 核心函式 | EpsWriter::writeHeader | dll.c L1166 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1108 | E DLL 核心函式 | EpsWriter::includeRegion | dll.c L1167 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1109 | E DLL 核心函式 | EpsWriter::finalizeRegion | dll.c L1168 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1110 | E DLL 核心函式 | EpsWriter::endGroup | dll.c L1169 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1111 | E DLL 核心函式 | EpsWriter::finalize | dll.c L1170 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1112 | E DLL 核心函式 | EpsWriter::writeLine | dll.c L1171 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1113 | E DLL 核心函式 | EpsWriter:: | dll.c L1172 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1114 | E DLL 核心函式 | SvgWriter::startGroup | dll.c L1173 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1115 | E DLL 核心函式 | SvgWriter::writeCurve | dll.c L1174 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1116 | E DLL 核心函式 | SvgWriter::setupWriter | dll.c L1175 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1117 | E DLL 核心函式 | SvgWriter::startRegion | dll.c L1176 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1118 | E DLL 核心函式 | SvgWriter::includeRegion | dll.c L1177 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1119 | E DLL 核心函式 | SvgWriter::finalizeRegion | dll.c L1178 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1120 | E DLL 核心函式 | SvgWriter::endGroup | dll.c L1179 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1121 | E DLL 核心函式 | SvgWriter::finalize | dll.c L1180 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1122 | E DLL 核心函式 | SvgWriter::writeLine | dll.c L1181 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1123 | E DLL 核心函式 | SvgWriter:: | dll.c L1182 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1124 | E DLL 核心函式 | SuperPixels::getPixelSegment | dll.c L1183 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1125 | E DLL 核心函式 | SuperPixels::getSubPixelSegment | dll.c L1184 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1126 | E DLL 核心函式 | PixelSegment::getInteriorColorF | dll.c L1185 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1127 | E DLL 核心函式 | SubPixelSegment::getInteriorColorF | dll.c L1186 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1128 | E DLL 核心函式 | PixelSegmentation::getPixelSegment | dll.c L1187 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1129 | E DLL 核心函式 | CancelTaskException::what | dll.c L1188 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1130 | E DLL 核心函式 | SubPixelSegmentation::getPixelSegment | dll.c L1189 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1131 | E DLL 核心函式 | SubPixelSegmentation::getSubPixelSegment | dll.c L1190 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1132 | E DLL 核心函式 | sla::Array4 | dll.c L1206 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1133 | E DLL 核心函式 | DL_Writer::table | dll.c L1207 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1134 | E DLL 核心函式 | std::ctype | dll.c L1208 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1135 | E DLL 核心函式 | std::map | dll.c L1209 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1136 | E DLL 核心函式 | std::deque | dll.c L1214 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1137 | E DLL 核心函式 | std::vector | dll.c L1215 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1138 | E DLL 核心函式 | std::_List_base | dll.c L1228 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1139 | E DLL 核心函式 | std::stringbuf:: | dll.c L1231 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1140 | E DLL 核心函式 | std::list | dll.c L1232 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1141 | E DLL 核心函式 | std::_Rb_tree | dll.c L1235 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1142 | E DLL 核心函式 | BezierFitter::BezierFitter | dll.c L2131 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1143 | E DLL 核心函式 | BezierFitter:: | dll.c L2147 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1144 | E DLL 核心函式 | BezierFitter::initialize | dll.c L2155 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1145 | E DLL 核心函式 | BezierFitter::buildCurveReferenceArrays | dll.c L2270 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1146 | E DLL 核心函式 | BezierFitter::followContour | dll.c L3514 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1147 | E DLL 核心函式 | BezierFitter::initializeFragments | dll.c L3644 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1148 | E DLL 核心函式 | BezierFitter::computeDataAndTime | dll.c L3738 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1149 | E DLL 核心函式 | BezierFitter::memoryUsed | dll.c L4114 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1150 | E DLL 核心函式 | Fragment::clear | dll.c L4120 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1151 | E DLL 核心函式 | Fragment::eat | dll.c L4133 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1152 | E DLL 核心函式 | Fragment::take | dll.c L4145 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1153 | E DLL 核心函式 | BezierFitter::getStateVariable | dll.c L4158 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1154 | E DLL 核心函式 | BezierFitter::setStateVariable | dll.c L4281 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1155 | E DLL 核心函式 | BezierFitter::findNumericalGradient | dll.c L5826 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1156 | E DLL 核心函式 | BezierFitter::findHessianAndGradient | dll.c L6021 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1157 | E DLL 核心函式 | BezierFitter::fitBezierCurves | dll.c L6655 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1158 | E DLL 核心函式 | BezierFitter::computeSelfCost | dll.c L6922 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1159 | E DLL 核心函式 | BezierFitter::computeDislikeOf | dll.c L6955 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1160 | E DLL 核心函式 | BezierFitter::computeMergeMetric | dll.c L7072 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1161 | E DLL 核心函式 | BezierFitter::considerMergeAndSwap | dll.c L7163 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1162 | E DLL 核心函式 | BezierFitter::mergeAndSwapLoop | dll.c L7292 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1163 | E DLL 核心函式 | BezierFitter::selectKeepers | dll.c L7404 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1164 | E DLL 核心函式 | BezierFitter::segmentContours | dll.c L7709 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1165 | E DLL 核心函式 | BezierFitter::execute | dll.c L7937 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1166 | E DLL 核心函式 | BoundaryTracer:: | dll.c L8000 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1167 | E DLL 核心函式 | BoundaryTracer::finalize | dll.c L8019 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1168 | E DLL 核心函式 | BoundaryTracer::patternMatch | dll.c L8039 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1169 | E DLL 核心函式 | BoundaryTracer::memoryUsed | dll.c L8081 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1170 | E DLL 核心函式 | BoundaryTracer::BoundaryTracer | dll.c L8088 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1171 | E DLL 核心函式 | BoundaryTracer::traceBoundary | dll.c L8424 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1172 | E DLL 核心函式 | BoundaryTracer::enumerateBoundaryNodes | dll.c L9594 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1173 | E DLL 核心函式 | BoundaryTracer::removeRedundantNodes | dll.c L10074 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1174 | E DLL 核心函式 | BoundaryTracer::execute | dll.c L11310 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1175 | E DLL 核心函式 | ContourSmoother::size | dll.c L12281 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1176 | E DLL 核心函式 | ContourSmoother::afterMove | dll.c L12287 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1177 | E DLL 核心函式 | ContourSmoother::afterCGReset | dll.c L12297 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1178 | E DLL 核心函式 | ContourSmoother::endOfIteration | dll.c L12386 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1179 | E DLL 核心函式 | ContourSmoother::findQuadraticPriorPotential | dll.c L12473 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1180 | E DLL 核心函式 | ContourSmoother::findQuadraticPriorGradient | dll.c L12560 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1181 | E DLL 核心函式 | ContourSmoother::findAngularPriorPotential | dll.c L12674 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1182 | E DLL 核心函式 | ContourSmoother::findAngularPriorGradient | dll.c L12807 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1183 | E DLL 核心函式 | ContourSmoother::getGradientPointers | dll.c L13007 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1184 | E DLL 核心函式 | ContourSmoother::getStatePointers | dll.c L13084 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1185 | E DLL 核心函式 | ContourSmoother::getSearchDirectionPointers | dll.c L13124 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1186 | E DLL 核心函式 | ContourSmoother::ContourSmoother | dll.c L13873 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1187 | E DLL 核心函式 | ContourSmoother:: | dll.c L14031 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1188 | E DLL 核心函式 | ContourSmoother::dumpSettings | dll.c L14073 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1189 | E DLL 核心函式 | ContourSmoother::initializeConjugateGradientData | dll.c L14082 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1190 | E DLL 核心函式 | ContourSmoother::initializeLineSearchData | dll.c L14108 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1191 | E DLL 核心函式 | ContourSmoother::restore | dll.c L14128 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1192 | E DLL 核心函式 | ContourSmoother::initializeNodePosition | dll.c L14160 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1193 | E DLL 核心函式 | ContourSmoother::initializeNodePositions | dll.c L14577 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1194 | E DLL 核心函式 | ContourSmoother::initialize | dll.c L14716 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1195 | E DLL 核心函式 | ContourSmoother::isProbablyPuncturedNodeOld | dll.c L14783 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1196 | E DLL 核心函式 | ContourSmoother::punctureCorners | dll.c L14794 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1197 | E DLL 核心函式 | ContourSmoother::executeCurrentPhase | dll.c L15640 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1198 | E DLL 核心函式 | ContourSmoother::execute | dll.c L15827 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1199 | E DLL 核心函式 | ContourSmoother::memoryUsed | dll.c L15912 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1200 | E DLL 核心函式 | ContourSmoother::findGradient | dll.c L15918 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1201 | E DLL 核心函式 | CoOccurrenceMatrix::setSize | dll.c L18749 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1202 | E DLL 核心函式 | VisitedMask::start | dll.c L18894 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1203 | E DLL 核心函式 | Configuration::addPath | dll.c L18912 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1204 | E DLL 核心函式 | Configuration::addPathAndFilename | dll.c L18939 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1205 | E DLL 核心函式 | Palette::Palette | dll.c L19042 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1206 | E DLL 核心函式 | Palette::operator | dll.c L19058 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1207 | E DLL 核心函式 | Palette::setNumColors | dll.c L19227 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1208 | E DLL 核心函式 | Palette::clearMap | dll.c L19244 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1209 | E DLL 核心函式 | Palette::setNewPaletteFromMap | dll.c L19268 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1210 | E DLL 核心函式 | Palette::findColorInMap | dll.c L19351 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1211 | E DLL 核心函式 | Palette::tryAddColorToMap | dll.c L19395 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1212 | E DLL 核心函式 | Palette::buildMapFromCurrentPalette | dll.c L19558 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1213 | E DLL 核心函式 | Palette::writeTo | dll.c L19609 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1214 | E DLL 核心函式 | Palette::readFrom | dll.c L19670 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1215 | E DLL 核心函式 | Palette::memoryUsed | dll.c L19800 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1216 | E DLL 核心函式 | SubPixelSegment::interiorMedianPixelF | dll.c L19806 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1217 | E DLL 核心函式 | SubPixelSegment::memoryUsed | dll.c L20029 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1218 | E DLL 核心函式 | SuperPixel::swap | dll.c L20055 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1219 | E DLL 核心函式 | SuperPixel::cutOutFromOwner | dll.c L20105 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1220 | E DLL 核心函式 | SuperPixel::memoryUsed | dll.c L20141 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1221 | E DLL 核心函式 | SuperPixelSegment::spawn | dll.c L20152 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1222 | E DLL 核心函式 | SignalImage::SignalImage | dll.c L20201 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1223 | E DLL 核心函式 | SignalImage::reset | dll.c L20214 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1224 | E DLL 核心函式 | EdgeImage::EdgeImage | dll.c L20235 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1225 | E DLL 核心函式 | EdgeImage::setSize | dll.c L20245 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1226 | E DLL 核心函式 | EdgeImage::getEdgeIntensity | dll.c L20265 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1227 | E DLL 核心函式 | PixelMap::operator | dll.c L20342 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1228 | E DLL 核心函式 | PixelMap::setSize | dll.c L20432 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1229 | E DLL 核心函式 | PixelMap::resetRedirects | dll.c L20454 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1230 | E DLL 核心函式 | PixelMap::memoryUsed | dll.c L20466 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1231 | E DLL 核心函式 | PixelMap::setMaxId | dll.c L20472 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1232 | E DLL 核心函式 | QuadTree::variance | dll.c L20509 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1233 | E DLL 核心函式 | FlowField::FlowField | dll.c L20519 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1234 | E DLL 核心函式 | FlowField::memoryUsed | dll.c L20530 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1235 | E DLL 核心函式 | ContourElement::ContourElement | dll.c L20549 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1236 | E DLL 核心函式 | ContourElement::clear | dll.c L20556 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1237 | E DLL 核心函式 | VectorImage::VectorImage | dll.c L20673 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1238 | E DLL 核心函式 | VectorImage:: | dll.c L20695 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1239 | E DLL 核心函式 | VectorImage::clear | dll.c L20785 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1240 | E DLL 核心函式 | VectorImage::findIntersection | dll.c L20864 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1241 | E DLL 核心函式 | VectorImage::decrementNodeCounts | dll.c L20919 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1242 | E DLL 核心函式 | VectorImage::clearNodeFlags | dll.c L20946 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1243 | E DLL 核心函式 | VectorImage::setNodeInversionState | dll.c L20975 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1244 | E DLL 核心函式 | VectorImage::isPointOnLineSegment | dll.c L20996 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1245 | E DLL 核心函式 | VectorImage::findIntersectionCrossProductSign | dll.c L21037 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1246 | E DLL 核心函式 | VectorImage::findIntersectionCrossProductSignOnUnitCircle | dll.c L21178 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1247 | E DLL 核心函式 | VectorImage::findRayIntersectionCrossProductSign | dll.c L21285 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1248 | E DLL 核心函式 | VectorImage::freeKdTree | dll.c L21350 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1249 | E DLL 核心函式 | VectorImage::setNodesSize | dll.c L21371 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1250 | E DLL 核心函式 | VectorImage::initializeEdgeNodeCounts | dll.c L21437 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1251 | E DLL 核心函式 | VectorImage::clampMarginNodes | dll.c L21457 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1252 | E DLL 核心函式 | VectorImage::isIntersection | dll.c L21496 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1253 | E DLL 核心函式 | VectorImage::memoryUsed | dll.c L21541 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1254 | E DLL 核心函式 | PixelMap::redirect | dll.c L21547 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1255 | E DLL 核心函式 | CoOccurrenceMatrix::updateMaxima | dll.c L21559 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1256 | E DLL 核心函式 | CoOccurrenceMatrix::valRef | dll.c L22052 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1257 | E DLL 核心函式 | Palette::write | dll.c L22212 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1258 | E DLL 核心函式 | PixelMap::write | dll.c L22304 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1259 | E DLL 核心函式 | PixelMap::idOfWithReplace | dll.c L22595 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1260 | E DLL 核心函式 | PixelMap::idOf | dll.c L22623 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1261 | E DLL 核心函式 | PixelMap::isNeighbor4 | dll.c L22629 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1262 | E DLL 核心函式 | PixelMap::flushRedirectsIfDirty | dll.c L22653 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1263 | E DLL 核心函式 | PixelMap::isRawNeighbor4 | dll.c L22679 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1264 | E DLL 核心函式 | PixelMap::isBoundary8 | dll.c L22716 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1265 | E DLL 核心函式 | PixelMap::wouldChangeTopology | dll.c L22736 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1266 | E DLL 核心函式 | PixelMap::swapWouldChangeTopology | dll.c L22777 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1267 | E DLL 核心函式 | QuadTree::setId | dll.c L22861 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1268 | E DLL 核心函式 | PixelMap::radialFloodFill | dll.c L22924 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1269 | E DLL 核心函式 | PixelMap::isBoundary4 | dll.c L23101 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1270 | E DLL 核心函式 | PixelMap::isInterior | dll.c L23124 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1271 | E DLL 核心函式 | PixelMap::floodFillKeepList | dll.c L23202 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1272 | E DLL 核心函式 | VectorImage::getNodeIndex | dll.c L23501 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1273 | E DLL 核心函式 | VectorImage::buildKdTree | dll.c L23510 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1274 | E DLL 核心函式 | VectorImage::getBezierPointDa | dll.c L23732 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1275 | E DLL 核心函式 | VectorImage::getStateOffset | dll.c L23979 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1276 | E DLL 核心函式 | VectorImage::isBezierWithFreeVariables | dll.c L24020 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1277 | E DLL 核心函式 | VectorImage::getStartTangentDaFa | dll.c L24033 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1278 | E DLL 核心函式 | VectorImage::getEndTangentDaFa | dll.c L24085 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1279 | E DLL 核心函式 | VectorImage::getNode | dll.c L24137 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1280 | E DLL 核心函式 | VectorImage::isInsideRegion | dll.c L24150 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1281 | E DLL 核心函式 | VectorImage::updateArea | dll.c L24211 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1282 | E DLL 核心函式 | VectorImage::clampEdgeNodes | dll.c L24257 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1283 | E DLL 核心函式 | VectorImage::getNodeIJ | dll.c L24357 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1284 | E DLL 核心函式 | VectorImage::getMovedVector | dll.c L24372 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1285 | E DLL 核心函式 | VectorImage::computeInsideNormal | dll.c L24389 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1286 | E DLL 核心函式 | VectorImage::initializeMarginNodes | dll.c L24497 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1287 | E DLL 核心函式 | VectorImage::setInitialNodePositionAndType | dll.c L24617 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1288 | E DLL 核心函式 | VectorImage::resetNodePositionsAndFlags | dll.c L24656 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1289 | E DLL 核心函式 | VectorImage::computeBaseSignOffset | dll.c L24769 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1290 | E DLL 核心函式 | VectorImage::updateBaseSignOffset | dll.c L24969 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1291 | E DLL 核心函式 | VectorImage::flagInversionNodesForRegion | dll.c L24988 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1292 | E DLL 核心函式 | VectorImage::flagInversionNodes | dll.c L25392 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1293 | E DLL 核心函式 | VectorImage::buildIricNeighbors | dll.c L25436 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1294 | E DLL 核心函式 | VectorImage::findNodeAt | dll.c L25746 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1295 | E DLL 核心函式 | VectorImage::exportVectorImage | dll.c L25921 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1296 | E DLL 核心函式 | CoOccurrenceMatrix::exportAffinities | dll.c L26217 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1297 | E DLL 核心函式 | VectorImage::importVectorImage | dll.c L26460 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1298 | E DLL 核心函式 | Palette::read | dll.c L26748 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1299 | E DLL 核心函式 | PixelMap::read | dll.c L26886 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1300 | E DLL 核心函式 | PixelMap::compact | dll.c L27067 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1301 | E DLL 核心函式 | BoundaryMask::update8 | dll.c L27097 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1302 | E DLL 核心函式 | SubPixelSegment::interiorPushBack | dll.c L27457 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1303 | E DLL 核心函式 | EdgeImage::update | dll.c L27484 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1304 | E DLL 核心函式 | QuadTree::computeVarianceAndSetIfTooHigh | dll.c L27840 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1305 | E DLL 核心函式 | QuadTree::preSegmentBlock | dll.c L28011 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1306 | E DLL 核心函式 | SignalImage::getAntiAliasingLevel | dll.c L28055 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1307 | E DLL 核心函式 | SignalImage::initialize | dll.c L28064 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1308 | E DLL 核心函式 | FlowField::getCost | dll.c L28364 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1309 | E DLL 核心函式 | FlowField::filterVectorField | dll.c L28419 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1310 | E DLL 核心函式 | FlowField::filter | dll.c L28475 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1311 | E DLL 核心函式 | FlowField::updateWeights | dll.c L28510 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1312 | E DLL 核心函式 | FlowField::updateVectorField | dll.c L28593 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1313 | E DLL 核心函式 | FlowField::build | dll.c L29233 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1314 | E DLL 核心函式 | PixelMap::floodFill | dll.c L29320 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1315 | E DLL 核心函式 | PixelMap::debugRenumberAndCount | dll.c L29680 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1316 | E DLL 核心函式 | Configuration::setBaseDirectoryFrom | dll.c L29707 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1317 | E DLL 核心函式 | VectorImage::countIntersections | dll.c L29992 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1318 | E DLL 核心函式 | VectorImage::outputErrorStats | dll.c L30440 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1319 | E DLL 核心函式 | CoreEngine::classifyImage | dll.c L30661 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1320 | E DLL 核心函式 | CoreEngine:: | dll.c L31567 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1321 | E DLL 核心函式 | CoreEngine::clean | dll.c L31857 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1322 | E DLL 核心函式 | CoreEngine::initialize | dll.c L31957 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1323 | E DLL 核心函式 | CoreEngine::setImageFilename | dll.c L31983 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1324 | E DLL 核心函式 | CoreEngine::getSegmentation | dll.c L32002 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1325 | E DLL 核心函式 | CoreEngine::registerOptimizerParameters | dll.c L32013 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1326 | E DLL 核心函式 | CoreEngine::registerParameters | dll.c L32452 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1327 | E DLL 核心函式 | CoreEngine::loadParameters | dll.c L33383 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1328 | E DLL 核心函式 | CoreEngine::saveParameters | dll.c L33444 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1329 | E DLL 核心函式 | CoreEngine::initializeTask | dll.c L33505 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1330 | E DLL 核心函式 | CoreEngine::setProgressCallback | dll.c L33525 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1331 | E DLL 核心函式 | CoreEngine::computeProgress | dll.c L33532 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1332 | E DLL 核心函式 | CoreEngine::triggerProgress | dll.c L33795 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1333 | E DLL 核心函式 | CoreEngine::triggerFinegrainedProgress | dll.c L33841 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1334 | E DLL 核心函式 | CoreEngine::loadEngineParameters | dll.c L33847 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1335 | E DLL 核心函式 | CoreEngine::CoreEngine | dll.c L34305 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1336 | E DLL 核心函式 | Exporter::Exporter | dll.c L34777 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1337 | E DLL 核心函式 | Exporter:: | dll.c L34813 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1338 | E DLL 核心函式 | Exporter::computeImAndPtSizes | dll.c L34880 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1339 | E DLL 核心函式 | Exporter::setupExporter | dll.c L34961 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1340 | E DLL 核心函式 | Exporter::useCompoundPaths | dll.c L34972 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1341 | E DLL 核心函式 | Exporter::memoryUsed | dll.c L34978 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1342 | E DLL 核心函式 | Exporter::writeLineOrCurve | dll.c L35016 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1343 | E DLL 核心函式 | Exporter::groupRegionsByColor | dll.c L35185 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1344 | E DLL 核心函式 | Exporter::writeW | dll.c L35592 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1345 | E DLL 核心函式 | Exporter::writeEPS | dll.c L35934 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1346 | E DLL 核心函式 | Exporter::writeSVG | dll.c L36081 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1347 | E DLL 核心函式 | Exporter::writeDXF | dll.c L36229 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1348 | E DLL 核心函式 | Exporter::writeAI | dll.c L36354 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1349 | E DLL 核心函式 | Exporter::writePDF | dll.c L36502 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1350 | E DLL 核心函式 | Exporter::writeVectorFileW | dll.c L36650 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1351 | E DLL 核心函式 | Exporter::generateCompoundCurves | dll.c L36957 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1352 | E DLL 核心函式 | Exporter::execute | dll.c L37859 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1353 | E DLL 核心函式 | GenerativeModel::ffCheck | dll.c L38348 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1354 | E DLL 核心函式 | GenerativeModel::ffMark | dll.c L38515 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1355 | E DLL 核心函式 | GenerativeModel:: | dll.c L38592 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1356 | E DLL 核心函式 | GenerativeModel::dump_crumb_header | dll.c L38655 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1357 | E DLL 核心函式 | GenerativeModel::dump_crumb | dll.c L38686 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1358 | E DLL 核心函式 | GenerativeModel::startNewRegion | dll.c L38904 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1359 | E DLL 核心函式 | GenerativeModel::cleanOutSingleCrumbRegions | dll.c L38919 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1360 | E DLL 核心函式 | GenerativeModel::cleanOutTwoCrumbRegions | dll.c L38956 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1361 | E DLL 核心函式 | GenerativeModel::regionToIsland | dll.c L39084 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1362 | E DLL 核心函式 | GenerativeModel::dump_islands | dll.c L39116 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1363 | E DLL 核心函式 | GenerativeModel::computePartialGradients | dll.c L39253 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1364 | E DLL 核心函式 | GenerativeModel::checkFlaggedRegionsForInversions | dll.c L39291 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1365 | E DLL 核心函式 | GenerativeModel::debugClosePixel | dll.c L39349 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1366 | E DLL 核心函式 | GenerativeModel::clearErrorStats | dll.c L39543 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1367 | E DLL 核心函式 | GenerativeModel::outputErrorStats | dll.c L39549 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1368 | E DLL 核心函式 | GenerativeModel::memoryUsed | dll.c L39653 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1369 | E DLL 核心函式 | BreadCrumbContainer::setBasketSizeAndReset | dll.c L39685 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1370 | E DLL 核心函式 | GenerativeModel::setup | dll.c L39766 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1371 | E DLL 核心函式 | BreadCrumbContainer::resetCounters | dll.c L39952 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1372 | E DLL 核心函式 | BreadCrumbContainer::getNextCrumb | dll.c L39958 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1373 | E DLL 核心函式 | GenerativeModel::dropBreadCrumb | dll.c L40084 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1374 | E DLL 核心函式 | GenerativeModel::dropBreadCrumbs | dll.c L40215 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1375 | E DLL 核心函式 | GenerativeModel::insertCornerNode | dll.c L40952 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1376 | E DLL 核心函式 | GenerativeModel::insertCornerNodes | dll.c L40987 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1377 | E DLL 核心函式 | GenerativeModel::checkInsertCornerNodes | dll.c L41081 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1378 | E DLL 核心函式 | GenerativeModel::checkCloseRegion | dll.c L41161 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1379 | E DLL 核心函式 | GenerativeModel::closePixel | dll.c L41236 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1380 | E DLL 核心函式 | BreadCrumbContainer::getCrumb | dll.c L41365 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1381 | E DLL 核心函式 | BreadCrumbContainer::getNumBreadCrumbs | dll.c L41431 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1382 | E DLL 核心函式 | BreadCrumbContainer::memoryUsed | dll.c L41441 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1383 | E DLL 核心函式 | GmPixelColorContainer::operator | dll.c L41466 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1384 | E DLL 核心函式 | GmPixelColorContainer::clear | dll.c L41559 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1385 | E DLL 核心函式 | GmPixelColorContainer::memoryUsed | dll.c L41611 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1386 | E DLL 核心函式 | GmPixelColorContainer::setSize | dll.c L41617 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1387 | E DLL 核心函式 | GenerativeModel::dump_to_disk | dll.c L41649 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1388 | E DLL 核心函式 | BreadCrumbContainer::BreadCrumbContainer | dll.c L42248 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1389 | E DLL 核心函式 | GenerativeModel::GenerativeModel | dll.c L42274 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1390 | E DLL 核心函式 | GenerativeModel::regionIdAtPoint | dll.c L42310 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1391 | E DLL 核心函式 | GenerativeModel::findPixelRegion | dll.c L42480 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1392 | E DLL 核心函式 | GenerativeModel::flagRegionForInversionCheck | dll.c L42515 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1393 | E DLL 核心函式 | GenerativeModel::findPixelGradient | dll.c L43524 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1394 | E DLL 核心函式 | GenerativeModel::findGradient | dll.c L44353 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1395 | E DLL 核心函式 | GenerativeModel::findPotential | dll.c L44429 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1396 | E DLL 核心函式 | GenerativeModel::render | dll.c L45026 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1397 | E DLL 核心函式 | OptimizerSettings::setDefaultParameters | dll.c L45198 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1398 | E DLL 核心函式 | Optimizer::Optimizer | dll.c L45235 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1399 | E DLL 核心函式 | Optimizer::deleteAll | dll.c L45260 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1400 | E DLL 核心函式 | Optimizer:: | dll.c L45286 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1401 | E DLL 核心函式 | Optimizer::setup | dll.c L45296 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1402 | E DLL 核心函式 | Optimizer::printStateVector | dll.c L45429 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1403 | E DLL 核心函式 | Optimizer::findPotential | dll.c L45491 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1404 | E DLL 核心函式 | Optimizer::doFiniteDifference | dll.c L45497 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1405 | E DLL 核心函式 | Optimizer::findGradient | dll.c L45618 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1406 | E DLL 核心函式 | Optimizer::move | dll.c L45643 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1407 | E DLL 核心函式 | Optimizer::storeState | dll.c L45711 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1408 | E DLL 核心函式 | Optimizer::recallState | dll.c L45738 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1409 | E DLL 核心函式 | Optimizer::resetBestYet | dll.c L45779 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1410 | E DLL 核心函式 | Optimizer::knockOutCheck | dll.c L45789 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1411 | E DLL 核心函式 | Optimizer::doQuadraticLineSearch | dll.c L45859 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1412 | E DLL 核心函式 | Optimizer::doThoroughLineSearch | dll.c L46088 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1413 | E DLL 核心函式 | Optimizer::doSecantLineSearch | dll.c L46094 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1414 | E DLL 核心函式 | Optimizer::doBlindLineSearch | dll.c L46100 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1415 | E DLL 核心函式 | Optimizer::doLineSearch | dll.c L46225 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1416 | E DLL 核心函式 | Optimizer::forceCGReset | dll.c L46473 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1417 | E DLL 核心函式 | Optimizer::initializeRun | dll.c L46511 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1418 | E DLL 核心函式 | Optimizer::memoryUsed | dll.c L46532 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1419 | E DLL 核心函式 | Optimizer::doBasicCG | dll.c L46550 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1420 | E DLL 核心函式 | Optimizer::doCG | dll.c L47073 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1421 | E DLL 核心函式 | Optimizer::compareGradients | dll.c L47133 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1422 | E DLL 核心函式 | PaletteFinder:: | dll.c L48393 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1423 | E DLL 核心函式 | PaletteFinder::initializeDimensions | dll.c L48502 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1424 | E DLL 核心函式 | PaletteFinder::clear | dll.c L48519 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1425 | E DLL 核心函式 | PaletteFinder::getPalette | dll.c L48525 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1426 | E DLL 核心函式 | PaletteFinder::setPalette | dll.c L48566 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1427 | E DLL 核心函式 | PaletteFinder::computePixelCost | dll.c L48612 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1428 | E DLL 核心函式 | PaletteFinder::computeCost | dll.c L48834 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1429 | E DLL 核心函式 | PaletteFinder::randomizeColor | dll.c L48908 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1430 | E DLL 核心函式 | PaletteFinder::initializeK | dll.c L48925 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1431 | E DLL 核心函式 | PaletteFinder::assignK | dll.c L49027 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1432 | E DLL 核心函式 | PaletteFinder::executeSingleAssignK | dll.c L49337 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1433 | E DLL 核心函式 | PaletteFinder::computeWeightedMeanColors | dll.c L49362 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1434 | E DLL 核心函式 | PaletteFinder::computeMeanColors | dll.c L49702 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1435 | E DLL 核心函式 | PaletteFinder::doKMeans | dll.c L50065 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1436 | E DLL 核心函式 | PaletteFinder::memoryUsed | dll.c L50293 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1437 | E DLL 核心函式 | ColorHistogram::addColor | dll.c L50459 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1438 | E DLL 核心函式 | ColorHistogram::totalWeight | dll.c L50550 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1439 | E DLL 核心函式 | PaletteFinder::writePaletteWithScoreStringList | dll.c L50578 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1440 | E DLL 核心函式 | PaletteFinder::PaletteFinder | dll.c L50828 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1441 | E DLL 核心函式 | PaletteFinder::findOptimalNumColors | dll.c L50884 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1442 | E DLL 核心函式 | ColorHistogram::zeroOutColor | dll.c L52311 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1443 | E DLL 核心函式 | ColorHistogram::findPeaks | dll.c L52466 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1444 | E DLL 核心函式 | PaletteFinder::doHistogram | dll.c L52845 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1445 | E DLL 核心函式 | PaletteFinder::findPalette | dll.c L52970 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1446 | E DLL 核心函式 | PaletteFinder::findPalettes | dll.c L53094 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1447 | E DLL 核心函式 | PaletteFinder::checkInitialize | dll.c L53254 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1448 | E DLL 核心函式 | ImageClassification::ImageClassification | dll.c L54421 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1449 | E DLL 核心函式 | ImageClassification::operator | dll.c L54464 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1450 | E DLL 核心函式 | ImageClassification::set | dll.c L54475 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1451 | E DLL 核心函式 | ImageClassification::setDefault | dll.c L54493 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1452 | E DLL 核心函式 | ParameterClassifier::isStrongEdge | dll.c L54507 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1453 | E DLL 核心函式 | ParameterClassifier::dumpEdge | dll.c L54762 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1454 | E DLL 核心函式 | ParameterClassifier::computeEdgeProfileFeature | dll.c L54882 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1455 | E DLL 核心函式 | ParameterClassifier::computeFeatureCorrelation | dll.c L55043 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1456 | E DLL 核心函式 | ParameterClassifier::correlateFeatureBases | dll.c L55075 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1457 | E DLL 核心函式 | ParameterClassifier::computeTestCorrelation | dll.c L55373 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1458 | E DLL 核心函式 | ParameterClassifier::memoryUsed | dll.c L55404 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1459 | E DLL 核心函式 | ParameterClassifier::correlateBases | dll.c L55410 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1460 | E DLL 核心函式 | ParameterClassifier::extractStripes | dll.c L55866 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1461 | E DLL 核心函式 | ParameterClassifier::writeClassification | dll.c L56313 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1462 | E DLL 核心函式 | ImageClassification::setImageTypeAndQualityFromString | dll.c L56795 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1463 | E DLL 核心函式 | ParameterClassifier::classifyParameters | dll.c L57267 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1464 | E DLL 核心函式 | ParameterClassifier::ParameterClassifier | dll.c L59115 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1465 | E DLL 核心函式 | ImageClassification::setPaletteModeFromString | dll.c L59895 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1466 | E DLL 核心函式 | ParameterClassifier::classifyImage | dll.c L60301 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1467 | E DLL 核心函式 | ParameterFiler::addBlankLine | dll.c L60649 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1468 | E DLL 核心函式 | ParameterFiler::addComment | dll.c L60732 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1469 | E DLL 核心函式 | ParameterFiler::writeTo | dll.c L60823 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1470 | E DLL 核心函式 | ParameterFiler::print | dll.c L60992 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1471 | E DLL 核心函式 | ParameterFiler::readFrom | dll.c L60999 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1472 | E DLL 核心函式 | ParameterFiler::writeAPF | dll.c L61164 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1473 | E DLL 核心函式 | ParameterFiler::readAPF | dll.c L61302 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1474 | E DLL 核心函式 | ParameterFiler::reReadAPF | dll.c L61402 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1475 | E DLL 核心函式 | PixelSegmenter::PixelSegmenter | dll.c L61559 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1476 | E DLL 核心函式 | PixelSegmenter::computeAffinityCost | dll.c L61576 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1477 | E DLL 核心函式 | PixelSegmenter::affinityLoop | dll.c L61795 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1478 | E DLL 核心函式 | PixelSegmenter::preSegmentation | dll.c L62204 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1479 | E DLL 核心函式 | PixelSegmenter::initialize | dll.c L62257 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1480 | E DLL 核心函式 | PixelSegmenter::stepLambda | dll.c L62286 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1481 | E DLL 核心函式 | PixelSegmenter::considerRenumberingSegments | dll.c L62292 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1482 | E DLL 核心函式 | PixelSegmenter::computeMergeMetric | dll.c L62319 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1483 | E DLL 核心函式 | PixelSegmenter::swapPixel | dll.c L62402 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1484 | E DLL 核心函式 | PixelSegmenter::mergeSegments | dll.c L62502 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1485 | E DLL 核心函式 | PixelSegmenter::considerMergeAndSwap | dll.c L62531 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1486 | E DLL 核心函式 | PixelSegmenter::mergeAndSwapLoop | dll.c L62713 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1487 | E DLL 核心函式 | PixelSegmenter::overSegmentation | dll.c L62955 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1488 | E DLL 核心函式 | PixelSegmenter::enforceMinNumPixels | dll.c L63094 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1489 | E DLL 核心函式 | PixelSegmenter::memoryUsed | dll.c L63122 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1490 | E DLL 核心函式 | PixelSegmenter::clusterColorsAndGeneratePalette | dll.c L63128 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1491 | E DLL 核心函式 | Preprocessor::Preprocessor | dll.c L63749 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1492 | E DLL 核心函式 | Preprocessor:: | dll.c L63763 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1493 | E DLL 核心函式 | Preprocessor::resetVariables | dll.c L63771 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1494 | E DLL 核心函式 | Preprocessor::computeNewSize | dll.c L63778 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1495 | E DLL 核心函式 | Preprocessor::downsampleAliased | dll.c L63826 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1496 | E DLL 核心函式 | Preprocessor::setBlurredPixels | dll.c L63961 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1497 | E DLL 核心函式 | Preprocessor::updateNeighborOffsets | dll.c L64255 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1498 | E DLL 核心函式 | Preprocessor::setSizes | dll.c L64435 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1499 | E DLL 核心函式 | Preprocessor::ensureFiltered | dll.c L64475 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1500 | E DLL 核心函式 | Preprocessor::isTransparent | dll.c L64489 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1501 | E DLL 核心函式 | Preprocessor::memoryUsed | dll.c L64546 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1502 | E DLL 核心函式 | Preprocessor::setPixels | dll.c L64552 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1503 | E DLL 核心函式 | Preprocessor::loadFromMemory | dll.c L64561 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1504 | E DLL 核心函式 | Preprocessor::rescaleImage | dll.c L64763 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1505 | E DLL 核心函式 | Preprocessor::setDownsampledPixels | dll.c L65152 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1506 | E DLL 核心函式 | PixelSegmentation::memoryUsed | dll.c L65200 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1507 | E DLL 核心函式 | SubPixelSegmentation::memoryUsed | dll.c L65731 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1508 | E DLL 核心函式 | PixelSegmentation::PixelSegmentation | dll.c L65915 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1509 | E DLL 核心函式 | PixelSegmentation:: | dll.c L65933 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1510 | E DLL 核心函式 | PixelSegmentation::initialize | dll.c L65949 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1511 | E DLL 核心函式 | PixelSegmentation::finalize | dll.c L66015 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1512 | E DLL 核心函式 | PixelSegmentation::segmentOf | dll.c L66036 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1513 | E DLL 核心函式 | PixelSegmentation::isUsingPaletteIndices | dll.c L66047 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1514 | E DLL 核心函式 | PixelSegmentation::getColorF | dll.c L66062 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1515 | E DLL 核心函式 | PixelSegmentation::getColorUc | dll.c L66127 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1516 | E DLL 核心函式 | PixelSegmentation::assignPaletteIndicesFromMap | dll.c L66144 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1517 | E DLL 核心函式 | PixelSegmentation::computeColorDistance | dll.c L66169 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1518 | E DLL 核心函式 | PixelSegmentation::generatePaletteFromSegments | dll.c L66269 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1519 | E DLL 核心函式 | SubPixelSegmentation::SubPixelSegmentation | dll.c L66355 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1520 | E DLL 核心函式 | SubPixelSegmentation::getColorFRef | dll.c L66382 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1521 | E DLL 核心函式 | SubPixelSegmentation::resetPaletteIndices | dll.c L66432 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1522 | E DLL 核心函式 | SubPixelSegmentation::computeInteriorCost | dll.c L66463 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1523 | E DLL 核心函式 | SubPixelSegmentation::computeSegmentCost | dll.c L66571 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1524 | E DLL 核心函式 | SubPixelSegmentation::computeSegmentCostColorF | dll.c L66611 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1525 | E DLL 核心函式 | SubPixelSegmentation::computePixelCost | dll.c L66706 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1526 | E DLL 核心函式 | SubPixelSegmentation::updateAllPixelCosts | dll.c L67440 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1527 | E DLL 核心函式 | SubPixelSegmentation::dumpColors | dll.c L67582 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1528 | E DLL 核心函式 | SuperPixels::SuperPixels | dll.c L67605 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1529 | E DLL 核心函式 | SuperPixels::computeAffinityCost | dll.c L67746 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1530 | E DLL 核心函式 | SuperPixels::computeSegmentCost | dll.c L67874 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1531 | E DLL 核心函式 | SuperPixels::assignPaletteColors | dll.c L67917 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1532 | E DLL 核心函式 | SuperPixels::computeAffinityMultiplier | dll.c L68181 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1533 | E DLL 核心函式 | SuperPixels::segmentCountingSetup | dll.c L68194 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1534 | E DLL 核心函式 | SuperPixels::segmentCountingTagTargets | dll.c L68221 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1535 | E DLL 核心函式 | SuperPixelSegmentation::SuperPixelSegmentation | dll.c L68286 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1536 | E DLL 核心函式 | SuperPixelSegmentation::computeSuperPixelSegmentCost | dll.c L68504 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1537 | E DLL 核心函式 | SuperPixelSegmentation::memoryUsed | dll.c L68576 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1538 | E DLL 核心函式 | PixelSegmentation::compact | dll.c L68602 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1539 | E DLL 核心函式 | PixelSegmentation::updateMaxId | dll.c L68617 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1540 | E DLL 核心函式 | SubPixelSegmentation:: | dll.c L68676 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1541 | E DLL 核心函式 | SubPixelSegmentation::finalize | dll.c L68703 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1542 | E DLL 核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCostInDirection | dll.c L68744 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1543 | E DLL 核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCost | dll.c L68809 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1544 | E DLL 核心函式 | PixelSegmentation::computeDiagonalCurvature | dll.c L68987 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1545 | E DLL 核心函式 | PixelSegmentation::performDiagonalExtrusions | dll.c L69068 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1546 | E DLL 核心函式 | SuperPixels::segmentCountingCount | dll.c L69422 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1547 | E DLL 核心函式 | PixelSegmentation::dump | dll.c L69435 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1548 | E DLL 核心函式 | PixelSegmentation::divideAndConquer | dll.c L69573 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1549 | E DLL 核心函式 | PixelSegmentation::applySegMods | dll.c L69843 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1550 | E DLL 核心函式 | PixelSegmentation::renumber | dll.c L70251 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1551 | E DLL 核心函式 | PixelSegmentation::updateStatistics | dll.c L70587 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1552 | E DLL 核心函式 | SubPixelSegmentation::flattenTo | dll.c L70700 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1553 | E DLL 核心函式 | SuperPixels::floodFillSuperPixels | dll.c L70871 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1554 | E DLL 核心函式 | SuperPixels::segmentCountingAdd | dll.c L71027 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1555 | E DLL 核心函式 | SuperPixels::countSuperPixelNeighborSegments | dll.c L71135 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1556 | E DLL 核心函式 | SuperPixelSegmentation::computeDeltaNumSegments | dll.c L71176 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1557 | E DLL 核心函式 | SuperPixels::computeDeltaNumSegments | dll.c L71303 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1558 | E DLL 核心函式 | SuperPixels::buildSuperPixels | dll.c L71461 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1559 | E DLL 核心函式 | PixelSegmentation::writeSegmentationImage | dll.c L72982 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1560 | E DLL 核心函式 | PixelSegmentation::exportSegmentation | dll.c L73090 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1561 | E DLL 核心函式 | PixelSegmentation::importSegmentation | dll.c L73114 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1562 | E DLL 核心函式 | SubPixelSegmentation::rebuildSubPixelSegments | dll.c L73346 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1563 | E DLL 核心函式 | SubPixelSegmentation::initialize | dll.c L73858 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1564 | E DLL 核心函式 | SubPixelSegmentation::mergeSegments | dll.c L74012 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1565 | E DLL 核心函式 | SuperPixels:: | dll.c L74188 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1566 | E DLL 核心函式 | SuperPixels::initialize | dll.c L74230 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1567 | E DLL 核心函式 | SuperPixelSegmentation::initialize | dll.c L74480 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1568 | E DLL 核心函式 | SegmentationTrainer:: | dll.c L74981 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1569 | E DLL 核心函式 | SegmentationTrainer::loadTruth | dll.c L75150 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1570 | E DLL 核心函式 | SegmentationTrainer::getTruthColorFRef | dll.c L75260 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1571 | E DLL 核心函式 | SegmentationTrainer::getCandColorFRef | dll.c L75363 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1572 | E DLL 核心函式 | SegmentationTrainer::computeMatchingPenalty | dll.c L75663 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1573 | E DLL 核心函式 | SegmentationTrainer::buildNeighbors | dll.c L75743 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1574 | E DLL 核心函式 | SegmentationTrainer::SegmentationTrainer | dll.c L77154 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1575 | E DLL 核心函式 | Segmenter::Segmenter | dll.c L77202 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1576 | E DLL 核心函式 | Segmenter:: | dll.c L77228 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1577 | E DLL 核心函式 | Segmenter::buildRegions | dll.c L77243 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1578 | E DLL 核心函式 | Segmenter::restore | dll.c L77465 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1579 | E DLL 核心函式 | Segmenter::execute | dll.c L77483 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1580 | E DLL 核心函式 | SubPixelSegmenter::SubPixelSegmenter | dll.c L78513 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1581 | E DLL 核心函式 | SubPixelSegmenter:: | dll.c L78539 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1582 | E DLL 核心函式 | SubPixelSegmenter::snapColorsToPaletteLoop | dll.c L78567 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1583 | E DLL 核心函式 | SubPixelSegmenter::snapColorsToPalette | dll.c L78765 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1584 | E DLL 核心函式 | SubPixelSegmenter::initialize | dll.c L78779 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1585 | E DLL 核心函式 | SubPixelSegmenter::finalize | dll.c L78805 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1586 | E DLL 核心函式 | SubPixelSegmenter::mergeLoop | dll.c L78878 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1587 | E DLL 核心函式 | SubPixelSegmenter::considerMerge | dll.c L79289 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1588 | E DLL 核心函式 | SubPixelSegmenter::computeColorAngle | dll.c L79315 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1589 | E DLL 核心函式 | SubPixelSegmenter::memoryUsed | dll.c L79321 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1590 | E DLL 核心函式 | SubPixelSegmenter::clusterColors | dll.c L79327 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1591 | E DLL 核心函式 | SubPixelSegmenter::exportFeatureFile | dll.c L79678 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1592 | E DLL 核心函式 | SubPixelSegmenter::splitAndMergeBeaches | dll.c L80143 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1593 | E DLL 核心函式 | SubPixelSegmenter::execute | dll.c L80616 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1594 | E DLL 核心函式 | SubPixelSegmenter::splitAndMergeFlaggedSegmentsFromBlurryImage | dll.c L80925 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1595 | E DLL 核心函式 | SubPixelSegmenter::updateAllFeatureVectors | dll.c L82281 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1596 | E DLL 核心函式 | SubPixelSegmenter::flagShadowSegments | dll.c L84051 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1597 | E DLL 核心函式 | SuperPixelSegmenter::SuperPixelSegmenter | dll.c L84436 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1598 | E DLL 核心函式 | SuperPixelSegmenter:: | dll.c L84463 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1599 | E DLL 核心函式 | SuperPixelSegmenter::merge | dll.c L84499 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1600 | E DLL 核心函式 | SuperPixelSegmenter::mergeLoop | dll.c L84680 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1601 | E DLL 核心函式 | SuperPixelSegmenter::debugComputeTotalDeltaCost | dll.c L85173 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1602 | E DLL 核心函式 | SuperPixelSegmenter::memoryUsed | dll.c L85640 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1603 | E DLL 核心函式 | SuperPixelSegmenter::spawn | dll.c L85646 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1604 | E DLL 核心函式 | SuperPixelSegmenter::swap | dll.c L85775 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1605 | E DLL 核心函式 | SuperPixelSegmenter::computeSwapMetric | dll.c L85843 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1606 | E DLL 核心函式 | SuperPixelSegmenter::swapLoop | dll.c L85983 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1607 | E DLL 核心函式 | SuperPixelSegmenter::execute | dll.c L86226 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1608 | E DLL 核心函式 | SuperPixelSegmenter::computeSpawnMetric | dll.c L86299 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1609 | E DLL 核心函式 | SuperPixelSegmenter::spawnLoop | dll.c L86318 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1610 | E DLL 核心函式 | VmController::progressCallback | dll.c L86470 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1611 | E DLL 核心函式 | VmController:: | dll.c L86823 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1612 | E DLL 核心函式 | ExporterSettings::printState | dll.c L86980 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1613 | E DLL 核心函式 | ExporterSettings::toggleShapeIsBackground | dll.c L87085 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1614 | E DLL 核心函式 | ExporterSettings::undoMakeBackground | dll.c L87159 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1615 | E DLL 核心函式 | ExporterSettings::redoMakeBackground | dll.c L87184 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1616 | E DLL 核心函式 | ExporterSettings::isShapeVisible | dll.c L87201 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1617 | E DLL 核心函式 | ExporterSettings::isUndoAvailable | dll.c L87231 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1618 | E DLL 核心函式 | ExporterSettings::isRedoAvailable | dll.c L87237 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1619 | E DLL 核心函式 | ToolActionRecord::ToolActionRecord | dll.c L87295 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1620 | E DLL 核心函式 | ToolActionRecord::set | dll.c L87396 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1621 | E DLL 核心函式 | ToolActionRecord::operator | dll.c L87489 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1622 | E DLL 核心函式 | AdvVectorizationSettings::operator | dll.c L87518 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1623 | E DLL 核心函式 | VmVectorizationSettings::resetPalette | dll.c L87540 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1624 | E DLL 核心函式 | VmVectorizationSettings::set | dll.c L87556 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1625 | E DLL 核心函式 | VmVectorizationSettings::operator | dll.c L87704 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1626 | E DLL 核心函式 | VmVectorizationSettings::reset | dll.c L87715 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1627 | E DLL 核心函式 | VmController::initializeTask | dll.c L87748 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1628 | E DLL 核心函式 | VmController::finalizeTask | dll.c L87763 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1629 | E DLL 核心函式 | VmController::getDefaultColor | dll.c L87788 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1630 | E DLL 核心函式 | VmController::getUnusedColor | dll.c L87809 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1631 | E DLL 核心函式 | VmController::segmentationImagePointer | dll.c L87841 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1632 | E DLL 核心函式 | VmController::paletteImageWidth | dll.c L88043 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1633 | E DLL 核心函式 | VmController::paletteImageHeight | dll.c L88049 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1634 | E DLL 核心函式 | VmController::imagePointer | dll.c L88055 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1635 | E DLL 核心函式 | VmController::imageWidth | dll.c L88061 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1636 | E DLL 核心函式 | VmController::imageHeight | dll.c L88067 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1637 | E DLL 核心函式 | VmController::getPaletteColor | dll.c L88073 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1638 | E DLL 核心函式 | VmController::computeNewSize | dll.c L88113 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1639 | E DLL 核心函式 | VmController::shrinkImageAsNeeded | dll.c L88145 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1640 | E DLL 核心函式 | VmController::maxImageSize | dll.c L88157 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1641 | E DLL 核心函式 | VmController::capImageSize | dll.c L88177 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1642 | E DLL 核心函式 | VmController::writeVectorFileW | dll.c L88201 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1643 | E DLL 核心函式 | VmController::transparencyMode | dll.c L88338 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1644 | E DLL 核心函式 | VmController::loadImageFromMemory | dll.c L88400 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1645 | E DLL 核心函式 | VmController::shapeIndexAtPoint | dll.c L88454 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1646 | E DLL 核心函式 | VmController::numShapes | dll.c L88492 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1647 | E DLL 核心函式 | VmController::numCurves | dll.c L88498 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1648 | E DLL 核心函式 | VmController::numNegativeChildren | dll.c L88546 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1649 | E DLL 核心函式 | VmController::startNegativeChild | dll.c L88588 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1650 | E DLL 核心函式 | VmController::getCurve | dll.c L88634 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1651 | E DLL 核心函式 | VmController::getNextNegativeCurve | dll.c L88845 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1652 | E DLL 核心函式 | VmController::getShapeColor | dll.c L88913 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1653 | E DLL 核心函式 | VmController::getCurveColor | dll.c L88977 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1654 | E DLL 核心函式 | VmController::populateSettings | dll.c L89098 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1655 | E DLL 核心函式 | VmController::paletteImagePointer | dll.c L89485 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1656 | E DLL 核心函式 | VmController::cancelTask | dll.c L89684 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1657 | E DLL 核心函式 | VmController::clearAllTokens | dll.c L89690 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1658 | E DLL 核心函式 | VmColor::token | dll.c L89702 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1659 | E DLL 核心函式 | ToolActionRecord::token | dll.c L89812 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1660 | E DLL 核心函式 | VmVectorizationSettings::tokenForPalette | dll.c L90020 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1661 | E DLL 核心函式 | VmController::needsToFindPalettes | dll.c L90160 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1662 | E DLL 核心函式 | VmVectorizationSettings::tokenForSegmentation | dll.c L90235 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1663 | E DLL 核心函式 | VmController::needsToSegment | dll.c L90446 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1664 | E DLL 核心函式 | VmVectorizationSettings::tokenForPushingSegmentation | dll.c L90487 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1665 | E DLL 核心函式 | VmController::needsToPushSegmentation | dll.c L90593 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1666 | E DLL 核心函式 | VmController::pushSegmentation | dll.c L90634 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1667 | E DLL 核心函式 | VmVectorizationSettings::tokenForContourSmoothing | dll.c L90944 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1668 | E DLL 核心函式 | VmController::needsToContourSmooth | dll.c L91071 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1669 | E DLL 核心函式 | VmController::contourSmoothImage | dll.c L91112 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1670 | E DLL 核心函式 | VmVectorizationSettings::tokenForBezierFitting | dll.c L91184 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1671 | E DLL 核心函式 | VmController::needsToBezierFit | dll.c L91303 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1672 | E DLL 核心函式 | VmController::needsToVectorize | dll.c L91344 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1673 | E DLL 核心函式 | VmController::bezierFitImage | dll.c L91375 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1674 | E DLL 核心函式 | VmVectorizationSettings::toString | dll.c L91447 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1675 | E DLL 核心函式 | VmController::ensureFlattened | dll.c L91668 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1676 | E DLL 核心函式 | VmController::setPixels | dll.c L91923 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1677 | E DLL 核心函式 | VmController::setDownsampledPixels | dll.c L91935 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1678 | E DLL 核心函式 | VmController::segmentImage | dll.c L91947 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1679 | E DLL 核心函式 | VmController::classifyImage | dll.c L92028 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1680 | E DLL 核心函式 | VmController::debug | dll.c L92146 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1681 | E DLL 核心函式 | ExporterSettings::set | dll.c L92604 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1682 | E DLL 核心函式 | ExporterSettings::ExporterSettings | dll.c L92722 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1683 | E DLL 核心函式 | ExporterSettings::operator | dll.c L92742 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1684 | E DLL 核心函式 | ExporterSettings::resetMakeBackgroundShapeList | dll.c L92753 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1685 | E DLL 核心函式 | ExporterSettings::setNumVectorShapes | dll.c L92800 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1686 | E DLL 核心函式 | VmController::resetVmController | dll.c L92847 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1687 | E DLL 核心函式 | VmController::VmController | dll.c L92981 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1688 | E DLL 核心函式 | VmController::fetchPalette | dll.c L93056 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1689 | E DLL 核心函式 | VmController::findPalettes | dll.c L93148 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1690 | E DLL 核心函式 | WeightsFinder:: | dll.c L94058 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1691 | E DLL 核心函式 | WeightsFinder::setUsePaletteIndicesAndColorSource | dll.c L94081 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1692 | E DLL 核心函式 | WeightsFinder::setUsePaletteIndexSource | dll.c L94098 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1693 | E DLL 核心函式 | WeightsFinder::updateNeighborsFromSegmentLists | dll.c L94110 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1694 | E DLL 核心函式 | WeightsFinder::getColorF | dll.c L94302 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1695 | E DLL 核心函式 | WeightsFinder::paletteOrIdOfWithReplace | dll.c L94346 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1696 | E DLL 核心函式 | WeightsFinder::updateNeighbors | dll.c L94425 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1697 | E DLL 核心函式 | WeightsFinder::setupQP | dll.c L94517 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1698 | E DLL 核心函式 | WeightsFinder::solveQP | dll.c L94724 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1699 | E DLL 核心函式 | WeightsFinder::computePixelF | dll.c L95439 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1700 | E DLL 核心函式 | WeightsFinder::getHeaviestSegmentId | dll.c L95711 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1701 | E DLL 核心函式 | WeightsFinder::printStats | dll.c L95751 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1702 | E DLL 核心函式 | WeightsFinder::clear | dll.c L95947 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1703 | E DLL 核心函式 | WeightsFinder::WeightsFinder | dll.c L96012 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1704 | E DLL 核心函式 | BipartiteMatcher::BipartiteMatcher | dll.c L96037 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1705 | E DLL 核心函式 | BipartiteMatcher:: | dll.c L96053 | 一致 | 盤點複核 | engine.cpp 有同名/對應實作 |
| 1706 | E DLL 核心函式 | BipartiteMatcher::addEdge | dll.c L96087 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1707 | E DLL 核心函式 | BipartiteMatcher::computeMatch | dll.c L96121 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1708 | E DLL 核心函式 | BipartiteMatcher::permute | dll.c L96381 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1709 | E DLL 核心函式 | BipartiteMatcher::validate | dll.c L96497 | 證據不足 | 已知未修 | 無同名函式（內嵌/死路徑/未實作） |
| 1710 | C2 上游深挖 | 核心工作圖 premultiplied RGBA | dll.c L64561 loadFromMemory | 一致 | audit12已修 | RGB=(int)(ch*(a/255.0)) 截斷、alpha 不變；audit5 坐實未修，本輪確認為 Transparency 碎段主因並修正 |
| 1711 | C2 上游深挖 | 白透明像素表示 | dll.c L64692 premultiply 迴圈 | 一致 | audit12已修 | (255,255,255,0)->(0,0,0,0)，與黑不透明僅差 alpha 通道；straight 表示使其成獨立色群 |
| 1712 | C2 上游深挖 | premultiply 套用點 classify | dll.c L92101 ensureFlattened+setPixels | 一致 | audit12已修 | classifyImageEx 先 premultiply；API 無 flatten 設定，保留透明模式（偏離明示） |
| 1713 | C2 上游深挖 | premultiply 套用點 findPalettes/vectorize | dll.c L88400 loadImageFromMemory | 一致 | audit12已修 | coreWorkImage 統一 premultiply 後壓平/分割；GUI 傳 straight 圖不重複 premultiply |
| 1714 | C2 上游深挖 | premultiply 套用點 vectorizeFromLabels | dll.c L64561 | 一致 | audit12已修 | 編輯重建量測圖同 coreWorkImage |
| 1715 | C2 上游深挖 | ensureFlattened 合成公式 | dll.c L91668 | 一致 | audit12已修 | out=premult+(1-a)*bg 四通道 float，bg 量化 byte 後 *0.0039215689f |
| 1716 | C2 上游深挖 | ensureFlattened 輸出量化 | dll.c L91830 (int)(float)(v*255+0.5) | 一致 | audit12已修 | 取代舊 lround straight 合成；alpha 通道同式合成 |
| 1717 | C2 上游深挖 | flattenAlpha 公開 API | src/engine.cpp flattenAlpha | 推定偏離 | 已知未修 | GUI 預覽用 straight 合成保留；核心管線改 coreWorkImage，不再呼叫 flattenAlpha |
| 1718 | C2 上游深挖 | ensureFiltered 不改像素 | dll.c L64475 | 一致 | audit12已修 | filter_type 1..3 僅設 filtered 旗標；無呼叫者 |
| 1719 | C2 上游深挖 | setPixels 只設旗標+複製 | dll.c L64552 | 一致 | audit12已修 | 同上 |
| 1720 | C2 上游深挖 | setDownsampledPixels 只設旗標 | dll.c L65152 | 一致 | 盤點複核 | 同上 |
| 1721 | C2 上游深挖 | reduce_noise_order 無消費者 | dll.c L32694 註冊 CoreEngine+1348；全偽C搜尋 | 一致 | audit12已修 | 僅註冊出現；Preprocessor 全部方法不讀 +4 |
| 1722 | C2 上游深挖 | median 3x3 濾波移除 | src/engine.cpp coreWorkImage | 一致 | audit12已修 | 推定形式無證據；移除後 Blending enter 413->466、Transparency enter 85->82 |
| 1723 | C2 上游深挖 | setBlurredPixels Gaussian 5x5 | dll.c L63961；唯一呼叫 SignalImage::initialize L28164 | 一致 | 盤點複核 | exp(-(dx2+dy2)/1.125) 歸一化、邊界重歸一；屬 SignalImage 特徵非前處理 |
| 1724 | C2 上游深挖 | isTransparent alpha<=249 | dll.c L64489 | 推定偏離 | 已知未修 | 我方 transparencyMode 三態（0/1/2）為產品口徑，與原版 bool+快取不同 |
| 1725 | C2 上游深挖 | 固定 palette 色表示 | GUI fixedPalette 路徑 | 證據不足 | 已知未修 | 使用者固定色是否 premultiply 未坐實；我方照 straight 使用，半透明固定色可能偏亮 |
| 1726 | C2 上游深挖 | writer 不 un-premultiply | dll.c L116290 SvgWriter::startRegion | 一致 | 盤點複核 | fill 直接輸出 region RGB、opacity=a/255（a>250 為1.00）；半透明區可能雙重變暗為原版行為 |
| 1727 | C2 上游深挖 | GenerativeModel region 色 | region 建構未全查 | 證據不足 | 已知未修 | 未發現 un-premultiply；官方 Transparency 三色與我方 premultiply 後完全一致佐證 |
| 1728 | C2 上游深挖 | label alpha>=16 濾除 | src/engine.cpp vectorize label | 推定偏離 | 已知未修 | audit13 實驗: 保留透明段進 flat+組裝 a>10 排除，Transparency detail1 342->359、detail2 330->3594 爆炸，未實作；writer 門檻已在 writer 層 |
| 1729 | C2 上游深挖 | Transparency alpha 統計 | Samples PNG 複算 | 一致 | 盤點複核 | 250x250：a0=29190、a255=29859、半透明=3451；其餘三張全不透明，premultiply 為恆等 |
| 1730 | C2 上游深挖 | QuadTree 16x16 block 掃描 | dll.c L62204 preSegmentation | 一致 | 盤點複核 | 16 步進、nextId 串接 |
| 1731 | C2 上游深挖 | QuadTree 變異數公式 | dll.c L17568 helper、L20509 variance | 一致 | 盤點複核 | (sumQ-sumS2/n)/n 四通道和，byte/255；僅求和序差 |
| 1732 | C2 上游深挖 | QuadTree 嚴格大於才切 | dll.c L27840 computeVarianceAndSetIfTooHigh | 一致 | 盤點複核 | lambda>=var 停、var>lambda 遞迴 |
| 1733 | C2 上游深挖 | QuadTree 子序 TL/TR/BL/BR | dll.c L27920 Vec 座標表 | 一致 | 盤點複核 | x=[x,x+h,x,x+h] y=[y,y,y+h,y+h] |
| 1734 | C2 上游深挖 | QuadTree 出界 leaf 浪費 id | dll.c L22861 setId | 一致 | 盤點複核 | OOB var=0/n=0 仍 setId 耗 id；我方照抄 |
| 1735 | C2 上游深挖 | QuadTree 部分出界變異數 | dll.c L27840 | 一致 | 盤點複核 | 僅界內像素計入 S/Q/n |
| 1736 | C2 上游深挖 | QuadTree lambda_pre preset | presets.md logo/logo_aa 1e-4、photo 1e-3 | 一致 | 盤點複核 | ep.lambdaPre |
| 1737 | C2 上游深挖 | QuadTree 後 renumber | dll.c L65949 initialize、L70587 updateStatistics | 一致 | 盤點複核 | 同 id 4-連通切元件掃描序；我方 quadTreeSegments 內 renumber 等價 |
| 1738 | C2 上游深挖 | QuadTree 葉數 Transparency audit12 | VEC_DEBUG_SEG enter 前 | 一致 | 盤點複核 | premultiply+無 median 後 overSeg enter=82（audit11 straight+median 567） |
| 1739 | C2 上游深挖 | QuadTree float/double | dll.c L27840 double S/Q | 一致 | 盤點複核 | QuadTree 本身 double，與我方同 |
| 1740 | C2 上游深挖 | overSeg 排程總序 | dll.c L62955 overSegmentation | 一致 | 盤點複核 | preSeg->updateStats->mode0 迴圈->(diag mode1+extrusion)->updateStats->mode2->compact |
| 1741 | C2 上游深挖 | lambda factor 公式 | dll.c L62266 initialize、L62314 stepLambda | 一致 | 盤點複核 | exp(log(final/initial)/(iter*rise)) 存 float、封頂 final |
| 1742 | C2 上游深挖 | lambda 步進時機 | dll.c L63030 | 一致 | 盤點複核 | 每 iter mergeAndSwapLoop 後 renumber 判定再 step |
| 1743 | C2 上游深挖 | renumber 週期判定 | dll.c L63020 (iter+1)%numIter==0 | 一致 | 盤點複核 | logo_aa 5、其餘 1 |
| 1744 | C2 上游深挖 | Ward merge metric | dll.c L62319 computeMergeMetric | 一致 | 盤點複核 | //S1//2/n1+//S2//2/n2-//S1+S2//2/(n1+n2) |
| 1745 | C2 上游深挖 | size penalty 形式 | dll.c L62319 | 一致 | 盤點複核 | 原版 reciprocal(pow(n,p))、我方 pow(1/n,p) 數學等價；preset weight=0 不觸發 |
| 1746 | C2 上游深挖 | considerMerge 條件 | dll.c L62531 | 一致 | 盤點複核 | lambda>metric 或 lambda==final 且任一段 n<min 強制 |
| 1747 | C2 上游深挖 | considerMerge survivor | dll.c L62502 mergeSegments | 一致 | 盤點複核 | 中心段存活、鄰段被併（redirect） |
| 1748 | C2 上游深挖 | swap 判定序 | dll.c L62402 swapPixel、L62531 | 一致 | 盤點複核 | 先中心像素後鄰像素、嚴格更近對方 mean、至多一顆 |
| 1749 | C2 上游深挖 | mergeAndSwapLoop mode0 方向 | dll.c L62713 neighbors4 前二 | 一致 | 盤點複核 | 右/下 |
| 1750 | C2 上游深挖 | mergeAndSwapLoop mode1 方向 | dll.c L62713 neighbors8 | 一致 | 盤點複核 | 8 方向表序 |
| 1751 | C2 上游深挖 | mergeAndSwapLoop mode2 | dll.c L62713 | 一致 | 盤點複核 | 右/下、任一段 n<min 即併、無 metric/swap、一遍 |
| 1752 | C2 上游深挖 | 動作後刷新中心 id | dll.c L62713 | 一致 | 盤點複核 | merge/swap 後 resolve 續掃 |
| 1753 | C2 上游深挖 | diagonal min 暫設 0 | dll.c L62980 | 一致 | 盤點複核 | diag 時 mode0 min=0、mode1+extrusion 後還原 |
| 1754 | C2 上游深挖 | diag 旗標來源 | Segmenter::execute AA diag=0、logo diag=1 | 一致 | 盤點複核 | ep.useOverSegDiagExtr preset 等價 |
| 1755 | C2 上游深挖 | updateStatistics renumber+統計 | dll.c L70587、L70251 renumber | 一致 | 盤點複核 | flood 4-連通、掃描序、paletteIndex 保留 |
| 1756 | C2 上游深挖 | redirect 終端 -1 vs 自環 | dll.c L21547 redirect、L22595 idOfWithReplace | 一致 | 盤點複核 | 功能等價；我方 resolve 路徑壓縮 |
| 1757 | C2 上游深挖 | 段統計 float vs double | dll.c L62319 float sum | 推定偏離 | 已知未修 | 原版 float、我方 double；近門檻判定可能差一像素級 |
| 1758 | C2 上游深挖 | overSeg mode2 門檻 minArea | src/engine.cpp segmentPixels | 推定偏離 | 已知未修 | 原版 min_num_pixels；我方 st.minArea 產品滑桿（CLI/GUI 同步 ep.minPixels） |
| 1759 | C2 上游深挖 | overSeg enter 段數四樣本 audit12 | VEC_DEBUG_SEG | 一致 | 盤點複核 | Transparency 82、BlendingSmall 32、Blending 466、Without 8 |
| 1760 | C2 上游深挖 | SubPixel execute 排程 | dll.c L80616 | 一致 | 盤點複核 | stage1 own/neigh 遞增->rebuild->stage2 own 遞增/neigh INF->stage3 INF/INF（不 rebuild）->beaches->diag->rebuild->own<=4->rebuild |
| 1761 | C2 上游深挖 | SubPixel maxIter=20 | dll.c L78513 ctor +0=0x14 | 一致 | 盤點複核 | 非 preset、ctor 硬編；我方 maxIter=20 |
| 1762 | C2 上游深挖 | lambda_f/beach/margin ctor 值 | dll.c L78513 +4=1e-5、+8=0.1、+28 lambda_f | 一致 | 盤點複核 | preset 覆寫 lambda_f=0.1 等 |
| 1763 | C2 上游深挖 | mergeLoop own 升冪存活判定 | dll.c L78878 | 一致 | 盤點複核 | redirect<0 且 total<=ownLimit（connected24=0 用 total） |
| 1764 | C2 上游深挖 | mergeLoop 候選序 | dll.c L78878 boundarySet 升冪 | 一致 | audit12已修 | 改持久 boundarySet 首次出現序；舊版每 pass 重建集合近似 |
| 1765 | C2 上游深挖 | mergeLoop visited 有向對 | dll.c L78878 key (own<<16)/neigh | 一致 | 盤點複核 | neighLimit 排除不標記；id>=65536 碰撞 bug 不照抄 |
| 1766 | C2 上游深挖 | mergeLoop best 平手 | dll.c L79289 considerMerge | 一致 | 盤點複核 | 初值 lambda_f、嚴格改善才換、平手保留先到 |
| 1767 | C2 上游深挖 | mergeLoop survivor=鄰段 | dll.c L74012 mergeSegments | 一致 | 盤點複核 | own 被併入 best 鄰段 |
| 1768 | C2 上游深挖 | computeMergeMetric 結構 | dll.c L78842 | 一致 | 盤點複核 | interiorCost(own,ref)-segmentCost(own)，<=lambda_f 才加 boundaryCost(ref) |
| 1769 | C2 上游深挖 | interiorCost 公式 | dll.c L66463 | 一致 | 盤點複核 | 逐通道 Q-n*mean2 + n*(ref-mean)2，float 統計轉 double |
| 1770 | C2 上游深挖 | boundaryCost 改標重算 | dll.c L66834、L67035 UpTo | 一致 | 盤點複核 | own 改標 ref 後 pixelCost；UpTo 累計>limit 早停 |
| 1771 | C2 上游深挖 | pixelCost cache stale | dll.c computePixelCost cache 陣列 | 推定偏離 | 已知未修 | 原版逐像素 cache 新舊混雜；我方 key 新鮮值近似 |
| 1772 | C2 上游深挖 | rebuild renumber 切元件 | dll.c L73346 rebuildSubPixelSegments | 一致 | audit12已修 | 舊版 rebuild 不切不連通同 id 段；本輪補 renumberComponents |
| 1773 | C2 上游深挖 | rebuild boundarySet 建構 | dll.c L73480 | 一致 | audit12已修 | 自段 boundary 像素 ∪ 異段鄰像素（8 鄰、界外不算異段） |
| 1774 | C2 上游深挖 | rebuild interior 判定 | dll.c L73540 | 一致 | 盤點複核 | 8 鄰全同段或出界為 interior |
| 1775 | C2 上游深挖 | rebuild colorF median/mean | dll.c L73620 interiorMedianPixelF | 一致 | 盤點複核 | interior>2 逐通道 median nth n/2、<=2 total mean |
| 1776 | C2 上游深挖 | rebuild colorF palette 閘門 | dll.c L73390 v119 | 推定偏離 | 已知未修 | 原版 palette 模式且 seg0 paletteIndex>=0 全段跳過；我方逐段 paletteIndex<0 近似 |
| 1777 | C2 上游深挖 | mergeLoop pass 間不 rebuild | dll.c L80616、L78878 | 一致 | audit12已修 | 舊版每 pass rebuild 新鮮統計為結構偏離；改增量狀態 |
| 1778 | C2 上游深挖 | mergeSegments total/interior 相加 | dll.c L74012 | 一致 | audit12已修 | total、interiorCount、interior sum/Q 直接相加 |
| 1779 | C2 上游深挖 | mergeSegments boundary 聯集重複檢查 | dll.c L74012 | 一致 | audit12已修 | 僅 insert 重複者檢查 interior 並轉帳；獨有像素不重查（stale 保留） |
| 1780 | C2 上游深挖 | mergeSegments +100 float4 欄位 | dll.c L74012 | 一致 | audit13已修 | audit13: +100=float4 total Q（addPixelF L106189 累加像素平方、clearStats 清零）；cost 路徑無消費者，不建模等價 |
| 1781 | C2 上游深挖 | merge 不更新 colorF/paletteIndex | dll.c L74012 | 一致 | 盤點複核 | survivor 色保留至下次 rebuild |
| 1782 | C2 上游深挖 | beaches 前不 rebuild | dll.c L80143 splitAndMergeBeaches | 一致 | audit12已修 | 用 mergeLoop 持久狀態；舊版 rebuild 新鮮 interior 判定偏離 |
| 1783 | C2 上游深挖 | beaches 候選像素來源 | dll.c L80220 | 一致 | audit12已修 | boundarySet 中仍屬本段者升冪；非全部 members |
| 1784 | C2 上游深挖 | beaches interiorCount==0 閘門 | dll.c L80200 | 一致 | audit12已修 | 增量 interiorCount（可能 stale）判定 |
| 1785 | C2 上游深挖 | beaches 軸向比<=1.2 | dll.c L80360 | 一致 | 盤點複核 | 上下有同段+1、左右有同段+1、比值<=1.2 才處理 |
| 1786 | C2 上游深挖 | beaches delta 判定 | dll.c L80480 | 一致 | 盤點複核 | beach_lambda_f > newCost-oldCache 才改屬最重鄰段；oldCache stale 為已知偏離 |
| 1787 | C2 上游深挖 | beaches 改屬不更新統計 | dll.c L80520 | 一致 | audit12已修 | 只寫 id 圖；diag 後 rebuild 重算 |
| 1788 | C2 上游深挖 | beaches 迴圈終止 | dll.c L80560 | 一致 | 盤點複核 | 整遍無移動即停 |
| 1789 | C2 上游深挖 | diagonal 後 rebuild renumber | dll.c L80616 phase18 | 一致 | audit12已修 | own<=4 前 rebuild 切元件，舊版未切 |
| 1790 | C2 上游深挖 | 末 rebuild colorF | dll.c L80616 phase22 | 一致 | audit12已修 | 舊版末 rebuild 不重算 colorF；改 rebuild(true) |
| 1791 | C2 上游深挖 | use_connected_24 階段 | dll.c L80616；preset 全 0 | 一致 | 盤點複核 | 未實作但 preset 等價不觸發 |
| 1792 | C2 上游深挖 | SubPixel 段數軌跡 Transparency audit12 | VEC_DEBUG_SEG | 一致 | 盤點複核 | enter82->stage3 11->beaches11->final11->flagged0 |
| 1793 | C2 上游深挖 | cluster big 排序截斷 | dll.c L79320、L21757 populateBigSegmentIds | 一致 | 盤點複核 | interior>2、(interior,id) 集合取最大 100 降冪；平手 id 大者先 |
| 1794 | C2 上游深挖 | cluster small 門檻 | dll.c L79490 | 一致 | 盤點複核 | segmentCost(small,-1)-margin；interior<=2 |
| 1795 | C2 上游深挖 | cluster 候選判定 | dll.c L79520 | 一致 | 盤點複核 | interior<thresh 才加 boundaryCostUpTo(limit)，總成本嚴格<thresh 收緊 |
| 1796 | C2 上游深挖 | cluster 複製 colorF+paletteIndex | dll.c L79600 | 一致 | 盤點複核 | 不改 id 圖 |
| 1797 | C2 上游深挖 | cluster 入口統計新鮮等價 | dll.c L80616/L80925 rebuild 時點 | 一致 | 盤點複核 | cluster26 在 final rebuild 後、cluster46 在 split rebuild43 後，我方重算等價 |
| 1798 | C2 上游深挖 | cluster cache 清除 | src/engine.cpp clusterSegColors | 推定偏離 | 已知未修 | 我方複製後清 pcCache；原版 stale cache 不更新 |
| 1799 | C2 上游深挖 | flag resetPaletteIndices+rebuild27 | dll.c L84051、L82281 | 一致 | 盤點複核 | renumber+8鄰統計+colorF |
| 1800 | C2 上游深挖 | flag 42 特徵 | dll.c L82281 updateAllFeatureVectors | 一致 | 盤點複核 | premultiply 後特徵口徑與原版同（audit12 前 straight 偏離） |
| 1801 | C2 上游深挖 | flag 決策樹 | dll.c L45120 isProbablyShadowingSegment | 一致 | 盤點複核 | 閾值照規格萃取 |
| 1802 | C2 上游深挖 | split rebuild32 24鄰 skipRenumber | dll.c L80925 | 一致 | 盤點複核 | 保留 flags、24 鄰 interior/boundary |
| 1803 | C2 上游深挖 | split 貪婪改屬 | dll.c L80925 | 推定偏離 | 已知未修 | 我方 PQ+懶重算代 O(n2) 掃描，平手掃描序近似 |
| 1804 | C2 上游深挖 | split before/after cost | dll.c L80925 | 一致 | 盤點複核 | interior+boundary pixelCost；f33-38 填入 |
| 1805 | C2 上游深挖 | isProbablyNotFalsePositive 類別 | dll.c L45053；Config+264 audit11 | 一致 | 盤點複核 | png cat=2 |
| 1806 | C2 上游深挖 | split 結尾 renumber+rebuild43 | dll.c L82200 | 一致 | 盤點複核 | 我方 renumberComponents+shadowRebuild |
| 1807 | C2 上游深挖 | flagged 段數 Transparency audit12 | VEC_DEBUG_SEG | 一致 | 盤點複核 | 11 段 flagged 0（audit11 straight 口徑 249 段 flagged 202） |
| 1808 | C2 上游深挖 | flag 特徵 float/double | dll.c L82281 float 訊號 | 推定偏離 | 已知未修 | 我方 double 計特徵 |
| 1809 | C2 上游深挖 | f33-38/f40 未初始化 | dll.c L82281 | 推定偏離 | 已知未修 | 原版未初始化記憶體；我方零初始化，split 使用前覆寫 f33-38 |
| 1810 | C2 上游深挖 | Segmenter::execute AA flexible 序 | dll.c L77483 | 一致 | 盤點複核 | overSeg->SubPixel->cluster26->flatten->flag/split->cluster46->flatten |
| 1811 | C2 上游深挖 | Segmenter::execute AA fixed 序 | dll.c L77483 | 一致 | 盤點複核 | overSeg->SubPixel->snap->flatten->flag/split->cluster46->snap->flatten |
| 1812 | C2 上游深挖 | enforceMinNumPixels 尾呼叫 | dll.c L77882 | 一致 | audit12已修 | 全分支 flatten 後、buildRegions 前；舊版漏呼叫 |
| 1813 | C2 上游深挖 | enforceMinNumPixels 本體 | dll.c L63094 | 一致 | audit12已修 | min>0 mode2 一遍+updateStatistics；門檻 ep.minPixels |
| 1814 | C2 上游深挖 | enforce 透明段參與 | dll.c L77882 | 推定偏離 | 已知未修 | audit13 同 label alpha 實驗，未實作（detail2 爆炸） |
| 1815 | C2 上游深挖 | flattenTo generate+改寫+renumber | dll.c L70700 | 一致 | 盤點複核 | paletteIndex 改寫 id 後 renumber 切同色元件；不 rebuild 統計 |
| 1816 | C2 上游深挖 | generatePaletteFromSegments 量化 | dll.c L66269 | 一致 | 盤點複核 | colorF (int)(float)(v*255+0.5) 去重回填 paletteIndex |
| 1817 | C2 上游深挖 | snapColorsToPalette | dll.c L78540 snapColorsToPaletteLoop | 一致 | 盤點複核 | colorF 四通道平方距離最近、嚴格小於、同距先出現 |
| 1818 | C2 上游深挖 | classifier 特徵 premultiply | dll.c L60301 ParameterClassifier | 一致 | audit12已修 | 四樣本 classify quality 皆 2（audit12 實測） |
| 1819 | C2 上游深挖 | classifier quality 未用於 CLI detail | src/main_cli.cpp detail=1 | 推定偏離 | 已知未修 | GUI recommended quality=2；CLI 口徑 detail1 明示，detail2 節點另列 |
| 1820 | C2 上游深挖 | perturbation_range 消費者 | dll.c L33029 註冊 CoreEngine+7776 | 一致 | audit13已修 | audit13: CS+128 僅 ctor 寫 0.01，CS 範圍 L12280-17122 無讀取；與 length_barrier 同為死參數，不實作等價 |
| 1821 | C2 上游深挖 | detail1 Transparency 節點暴增已解 | CLI 實測 | 一致 | audit12已修 | premultiply+median 時 3798；移除 median 後 330、6 路徑（官方 6/253） |
| 1822 | C2 上游深挖 | 官方 Transparency 色一致 | Samples Output SVG vs 我方 | 一致 | 盤點複核 | #000000/#6a75d7/#9cca15 三色 premultiply 後完全一致 |
| 1823 | C2 上游深挖 | ASAN/UBSAN Transparency+Without | g++ -fsanitize=address,undefined | 一致 | 盤點複核 | exit 0、stderr 空、節點與 O2 同 |
| 1824 | C2 上游深挖 | GUI Win32 未驗證 | Linux 環境 | 證據不足 | 已知未修 | coreWorkImage/classify 改動影響 GUI 路徑，待 Win11 實機 |
| 1825 | C3 下游節點深挖 | Blending detail1 段數軌跡 | VEC_DEBUG_SEG | 一致 | 盤點複核 | enter466->stage1 435->stage3 13->beaches13->final13->flagged0；與 detail0/2 final 同 13 段 |
| 1826 | C3 下游節點深挖 | Blending detail0 段數軌跡 | VEC_DEBUG_SEG | 一致 | 盤點複核 | enter239->stage3 13->final13，節點 audit12 409 |
| 1827 | C3 下游節點深挖 | Blending detail2 段數軌跡 | VEC_DEBUG_SEG | 一致 | 盤點複核 | enter1398->stage1 663->stage3 13->final13，節點 audit12 437 |
| 1828 | C3 下游節點深挖 | Small detail1 段數軌跡 | VEC_DEBUG_SEG | 一致 | 盤點複核 | enter32->stage3 8->final8，audit12 節點215 |
| 1829 | C3 下游節點深挖 | Transparency detail1 段數軌跡 | VEC_DEBUG_SEG | 一致 | 盤點複核 | enter82->stage3 11->final11->flagged0，audit12 節點330 |
| 1830 | C3 下游節點深挖 | Without detail1 段數軌跡 | VEC_DEBUG_SEG | 一致 | 盤點複核 | enter8->final8，節點245；非 AA 與官方段248 接近 |
| 1831 | C3 下游節點深挖 | 節點上升非段數問題 | 段數軌跡+路徑數 | 一致 | 盤點複核 | Blending 三 detail final 皆13段13路徑，節點差全在邊界位置/平滑/擬合 |
| 1832 | C3 下游節點深挖 | 官方節點口徑複算 Small | Sample Output SVG | 推定偏離 | 已知未修 | L+C=96、M=15、L+C+2M=126，引用值128 差2；我方 nodeCount=L+C |
| 1833 | C3 下游節點深挖 | 官方節點口徑複算 Blending | Sample Output SVG | 推定偏離 | 已知未修 | L+C=334、M=22、L+C+2M=378，引用值381 差3 |
| 1834 | C3 下游節點深挖 | 官方節點口徑複算 Transparency | Sample Output SVG | 推定偏離 | 已知未修 | L+C=223、M=14、L+C+2M=251，引用值253 差2 |
| 1835 | C3 下游節點深挖 | 官方節點口徑複算 Without | Sample Output SVG | 推定偏離 | 已知未修 | L+C=248、M=15、L+C+2M=278，引用值280 差2 |
| 1836 | C3 下游節點深挖 | 真實段差距 Blending audit12 | SVG 逐路徑 | 一致 | 盤點複核 | 我方449段 vs 官方334段，差115（非引用口徑差68） |
| 1837 | C3 下游節點深挖 | 真實段差距 Small audit12 | SVG 逐路徑 | 一致 | 盤點複核 | 215 vs 96，差119 |
| 1838 | C3 下游節點深挖 | 真實段差距 Transparency audit12 | SVG 逐路徑 | 一致 | 盤點複核 | 330 vs 223，差107 |
| 1839 | C3 下游節點深挖 | 真實段差距 Without audit12 | SVG 逐路徑 | 一致 | 盤點複核 | 245 vs 248，我方少3段 |
| 1840 | C3 下游節點深挖 | AA excess 模式 | 四樣本對照 | 一致 | 盤點複核 | 三 AA 樣本 excess 107-119 段，非 AA 無 excess；指向 AA 平滑/measurement/prior |
| 1841 | C3 下游節點深挖 | Blending 逐路徑 excess 黑 | SVG 對照 | 一致 | 盤點複核 | audit12 黑197 vs 官方148；audit13 164 |
| 1842 | C3 下游節點深挖 | Blending 逐路徑 excess 橘 | SVG 對照 | 一致 | 盤點複核 | audit12 #ff9900 54 vs 40；audit13 37 |
| 1843 | C3 下游節點深挖 | Blending 逐路徑白段 | SVG 對照 | 一致 | 盤點複核 | audit12 白34/33/21/22 vs 官方32/8/23/22；audit13 29/11/21/21 |
| 1844 | C3 下游節點深挖 | Small 逐路徑 excess 藍 | SVG 對照 | 一致 | 盤點複核 | audit12 藍95+15 vs 官方46+4；audit13 94+10 |
| 1845 | C3 下游節點深挖 | chain 量化 Blending | 副本量測 | 一致 | 盤點複核 | 18 chains(9 closed)、9312 pts、抽稀1951、unique fit segs230、路徑段449（共享計兩次） |
| 1846 | C3 下游節點深挖 | chain 量化 Small | 副本量測 | 一致 | 盤點複核 | 8 closed chains、2900 pts、抽稀599、unique110、路徑215 |
| 1847 | C3 下游節點深挖 | chain 量化 Transparency | 副本量測 | 一致 | 盤點複核 | 10 closed、5850 pts、抽稀1120、unique227、路徑330 |
| 1848 | C3 下游節點深挖 | chain 量化 Without | 副本量測 | 一致 | 盤點複核 | 8 closed、6516 pts、抽稀1330、unique125、路徑245 |
| 1849 | C3 下游節點深挖 | 平滑粗糙度 Blending | 副本量測 mean chord | 一致 | 盤點複核 | 0.1866（n=9294） |
| 1850 | C3 下游節點深挖 | 平滑粗糙度 Small | 副本量測 | 一致 | 盤點複核 | 0.2194 |
| 1851 | C3 下游節點深挖 | 平滑粗糙度 Transparency | 副本量測 | 一致 | 盤點複核 | 0.0964 |
| 1852 | C3 下游節點深挖 | 平滑粗糙度 Without | 副本量測 | 一致 | 盤點複核 | 0.0253，AA 為其 4-9 倍 |
| 1853 | C3 下游節點深挖 | 關抽稀實驗 Blending | 副本診斷 | 推定偏離 | 已知未修 | 節點449->1213；原版逐節點 fragment 須配原版節點集合/平滑，不能單刪抽稀 |
| 1854 | C3 下游節點深挖 | 關抽稀實驗 Small | 副本診斷 | 推定偏離 | 已知未修 | 215->243 |
| 1855 | C3 下游節點深挖 | 關抽稀實驗 Transparency | 副本診斷 | 推定偏離 | 已知未修 | 330->460 |
| 1856 | C3 下游節點深挖 | 關抽稀實驗 Without | 副本診斷 | 推定偏離 | 已知未修 | 245->321 |
| 1857 | C3 下游節點深挖 | fitChain 抽稀 >=4px+轉角 | src/engine.cpp fitChain | 推定偏離 | 已知未修 | ce_step/node 間距未坐實，推定保留；cornerDeg=100 產品欄位 |
| 1858 | C3 下游節點深挖 | m<=2 fit 只算第一內點 | blackbox §3.2 | 一致 | 盤點複核 | 原版如此，m=2 第二點不計；我方同 |
| 1859 | C3 下游節點深挖 | m==3 二次 LS+升階 | blackbox §3.2 | 一致 | 盤點複核 | 1e-5 正則 |
| 1860 | C3 下游節點深挖 | m>3 三次 LS 固定端點 | blackbox §3.2 | 一致 | 盤點複核 | SSE 原始值無正規化 |
| 1861 | C3 下游節點深挖 | stat_thresh 排程 | blackbox §3.3 | 一致 | 盤點複核 | 前半幾何爬升、後半 final、掃描不處理最後一對 |
| 1862 | C3 下游節點深挖 | prior 逐 region 環累加 | dll.c L13480-13710 | 一致 | audit13已修 | 外層 region、內層環節點 k；內部邊界節點兩環各計一次 |
| 1863 | C3 下游節點深挖 | prior 形式逐 region 大小 | residual-gm-air §2.3 | 一致 | audit13已修 | <=7px Quadratic、>7 phase prior；混合大小兩側各一形式 |
| 1864 | C3 下游節點深挖 | prior 先前單計錯誤 | src/engine.cpp smoothAllChains | 一致 | audit13已修 | chain triple 只計一次、任一側小全 Quad；有效強度減半 |
| 1865 | C3 下游節點深挖 | prior 逐側修正實作 | src/engine.cpp | 一致 | audit13已修 | chainCompA/B 兩側累加，圖外側不計，兩側皆圖外退回單次防護 |
| 1866 | C3 下游節點深挖 | puncture 跳過逐側 | dll.c segment 旗標 bit0 | 推定偏離 | 已知未修 | 原版逐 region segment；我方旗標不分側，命中跳兩側 angular、quad 側保留 |
| 1867 | C3 下游節點深挖 | priorType1 sqrt 樁逐側 | dll.c L12306 | 一致 | audit13已修 | 大 region 側不加、小 region quad 側保留（明示偏離 abort） |
| 1868 | C3 下游節點深挖 | junction triple 缺失 | chain 模型 | 推定偏離 | 已知未修 | 原版環在 junction 鄰點跨 chain；我方 open chain 端點不作 triple 中心 |
| 1869 | C3 下游節點深挖 | junction 端點固定 | chain 模型 | 推定偏離 | 已知未修 | 原版共享節點可動（edge/margin 除外）；我方端點固定 |
| 1870 | C3 下游節點深挖 | anti prior 逐環 | dll.c L13640 起 | 一致 | audit13已修 | 同 prior 迴圈，內部節點兩次；乘 sides 數 |
| 1871 | C3 下游節點深挖 | anti meas 逐 node | dll.c L13831 起 | 一致 | 盤點複核 | 環外逐 node 一次，不乘 |
| 1872 | C3 下游節點深挖 | measurement 逐 node/GM | dll.c L13737 起 | 一致 | 盤點複核 | type0/2 逐 node、type1 GM 逐像素，不雙計 |
| 1873 | C3 下游節點深挖 | air 逐 region | residual-gm-air §2.2 | 一致 | 盤點複核 | 小 region 一次，不雙計 |
| 1874 | C3 下游節點深挖 | prior 修正 Blending detail1 | CLI 實測 | 一致 | audit13已修 | 449->365（官方段334/引用381） |
| 1875 | C3 下游節點深挖 | prior 修正 Blending detail2 | CLI 實測 | 一致 | audit13已修 | 437->401 |
| 1876 | C3 下游節點深挖 | prior 修正 Blending detail0 | CLI 實測 | 一致 | audit13已修 | 409->457，變差；detail0 非 classify quality 口徑，證據優先不擬合 |
| 1877 | C3 下游節點深挖 | prior 修正 Small detail1 | CLI 實測 | 一致 | audit13已修 | 215->203（官方段96/引用128） |
| 1878 | C3 下游節點深挖 | prior 修正 Small detail2 | CLI 實測 | 一致 | audit13已修 | 225->231 |
| 1879 | C3 下游節點深挖 | prior 修正 Transparency detail1 | CLI 實測 | 一致 | audit13已修 | 330->342（官方段223/引用253） |
| 1880 | C3 下游節點深挖 | prior 修正 Transparency detail2 | CLI 實測 | 一致 | audit13已修 | 330->329 |
| 1881 | C3 下游節點深挖 | prior 修正 Without detail1 | CLI 實測 | 一致 | audit13已修 | 245->249（官方段248/引用280） |
| 1882 | C3 下游節點深挖 | prior 修正 Without detail2 | CLI 實測 | 一致 | audit13已修 | 257->247 |
| 1883 | C3 下游節點深挖 | perturbation_range 欄位映射 | 註冊+7776、air+7768=CS+120 | 一致 | audit13已修 | CS base=Core+7648，perturbation=CS+128 |
| 1884 | C3 下游節點深挖 | perturbation_range ctor 值 | dll.c CS ctor +128 | 一致 | 盤點複核 | 0x3F847AE147AE147B=0.01 |
| 1885 | C3 下游節點深挖 | perturbation_range 無消費者 | CS 範圍搜尋 | 一致 | audit13已修 | L12280-17122 內 +128 僅 ctor 寫入；死參數不實作 |
| 1886 | C3 下游節點深挖 | length_barrier 同類死參數 | blackbox §2.3 | 一致 | 盤點複核 | CS+136 反組譯掃描零命中先例 |
| 1887 | C3 下游節點深挖 | mergeSegments +96 | dll.c L74012 | 一致 | 盤點複核 | interiorCount |
| 1888 | C3 下游節點深挖 | mergeSegments +100 | dll.c L106189 addPixelF | 一致 | audit13已修 | float4 total Q，像素平方累加 |
| 1889 | C3 下游節點深挖 | mergeSegments +116 | dll.c L74100 | 一致 | 盤點複核 | float4 interior sum，boundary 轉帳更新 |
| 1890 | C3 下游節點深挖 | mergeSegments +132 | dll.c L74100 | 一致 | 盤點複核 | float4 interior Q |
| 1891 | C3 下游節點深挖 | mergeSegments +12 | dll.c L74012 | 一致 | 盤點複核 | float4 total sum |
| 1892 | C3 下游節點深挖 | total Q 無 cost 消費者 | dll.c L66463-67040 | 一致 | 盤點複核 | interiorCost 用 +96/+116/+132；+100 不建模等價 |
| 1893 | C3 下游節點深挖 | 段統計 float 形式 | addPixelF _mm_add_ps | 推定偏離 | 已知未修 | 原版 float4 sum/Q，我方 double；未改（影響面大、近門檻差異未量化） |
| 1894 | C3 下游節點深挖 | pixelCost stale cache | audit12 C2 | 推定偏離 | 已知未修 | 原版逐像素 cache 新舊混雜，我方 key 新鮮；未改 |
| 1895 | C3 下游節點深挖 | cluster cache 清除 | src/engine.cpp | 推定偏離 | 已知未修 | 複製後清 pcCache vs 原版 stale |
| 1896 | C3 下游節點深挖 | label alpha 保留實驗 detail1 | 副本診斷 | 推定偏離 | 已知未修 | Transparency 342->359，未實作 |
| 1897 | C3 下游節點深挖 | label alpha 保留實驗 detail2 | 副本診斷 | 推定偏離 | 已知未修 | 330->3594 爆炸，未實作；需先查組裝/GM 交互 |
| 1898 | C3 下游節點深挖 | writer alpha 門檻已存在 | src/engine.cpp writers | 一致 | 盤點複核 | SVG/PDF a>10、EPS/AI/DXF a>50 在 writer 層 |
| 1899 | C3 下游節點深挖 | transparent region 原版存在 | buildRegions L77243 | 一致 | 盤點複核 | regions=maxId+1 全段含透明；我方 flat 濾 a<16 為偏離 |
| 1900 | C3 下游節點深挖 | BoundaryTracer 每邊界頂點建節點 | enumerateBoundaryNodes L9594 | 一致 | 盤點複核 | 異段相鄰兩端計數增、圖框節點另列 |
| 1901 | C3 下游節點深挖 | removeRedundant pattern 僅非 AA | execute L11788 is_anti_aliased | 一致 | 盤點複核 | a3=Shared+900；!a3 才跑 pattern 段 |
| 1902 | C3 下游節點深挖 | pattern 表 6 組長度 | DLL .data 常數抽取 | 一致 | 盤點複核 | len 5/9/9/13/10/10，stride 256B，ctor 載入 |
| 1903 | C3 下游節點深挖 | pattern 表內容 0 | DLL 常數 | 一致 | 盤點複核 | A=00000 B=10000 |
| 1904 | C3 下游節點深挖 | pattern 表內容 1 | DLL 常數 | 一致 | 盤點複核 | A=010101010 B=100100100 |
| 1905 | C3 下游節點深挖 | pattern 表內容 2 | DLL 常數 | 一致 | 盤點複核 | A=010010010 B=100100100 |
| 1906 | C3 下游節點深挖 | pattern 表內容 3 | DLL 常數 | 一致 | 盤點複核 | A=1000100010001 B=1000010010000 |
| 1907 | C3 下游節點深挖 | pattern 表內容 4 | DLL 常數 | 一致 | 盤點複核 | A=0010000100 B=1000010000 |
| 1908 | C3 下游節點深挖 | pattern 表內容 5 | DLL 常數 | 一致 | 盤點複核 | A=0101001010 B=1000010000 |
| 1909 | C3 下游節點深挖 | patternMatch 判定 | dll.c L8039 | 一致 | 盤點複核 | len<=run 且 (patA 或 patB) 低位遮罩相等，首命中 |
| 1910 | C3 下游節點深挖 | removeRedundant 掃描條件 | dll.c L10074 | 一致 | 盤點複核 | region 節點>19、run>4 或 =32 觸發、方向符號 bit 串 |
| 1911 | C3 下游節點深挖 | removeRedundant 未實作 | src/engine.cpp buildChains | 推定偏離 | 已知未修 | 非 AA Without 已接近官方，AA 不跑 pattern；實作收益/風險未定 |
| 1912 | C3 下游節點深挖 | type3 節點保留 | dll.c L10356 | 一致 | 盤點複核 | removeRedundant 不標 type3 |
| 1913 | C3 下游節點深挖 | edge/margin 節點旗標 | dll.c L10074 首段 | 證據不足 | 已知未修 | 0x40/0x80 旗標與 compaction 逐行未還原 |
| 1914 | C3 下游節點深挖 | ASAN Blending detail1 | g++ -fsanitize | 一致 | 盤點複核 | exit0、stderr空、365節點與 O2 同 |
| 1915 | C3 下游節點深挖 | ASAN Transparency detail1 | g++ -fsanitize | 一致 | 盤點複核 | exit0、stderr空、342節點與 O2 同 |
| 1916 | C3 下游節點深挖 | preset 值未動 | presets_raw.json | 一致 | 盤點複核 | 本輪未改任何 preset 值，禁止擬合 |
| 1917 | C3 下游節點深挖 | classify quality 口徑 | audit12 | 推定偏離 | 已知未修 | CLI detail 固定預設1，classify quality 四樣本皆2；detail2 另列 |
| 1918 | C3 下游節點深挖 | GUI Win32 未驗證 | Linux 環境 | 證據不足 | 已知未修 | prior 修正影響 GUI 平滑，待 Win11 實機 |
| 1919 | C3 下游節點深挖 | Small 路徑數 audit13 | CLI | 一致 | 盤點複核 | 8 路徑 |
| 1920 | C3 下游節點深挖 | Small 節點變化 audit12->13 detail1 | CLI | 一致 | audit13已修 | 215->203 |
| 1921 | C3 下游節點深挖 | Small 官方段差 audit13 | SVG | 一致 | 盤點複核 | 203 vs 官方段96，差107 |
| 1922 | C3 下游節點深挖 | Small 引用口徑差 audit13 | 任務口徑 | 一致 | 盤點複核 | 203 vs 引用128，差75 |
| 1923 | C3 下游節點深挖 | Blending 路徑數 audit13 | CLI | 一致 | 盤點複核 | 13 路徑 |
| 1924 | C3 下游節點深挖 | Blending 節點變化 audit12->13 detail1 | CLI | 一致 | audit13已修 | 449->365 |
| 1925 | C3 下游節點深挖 | Blending 官方段差 audit13 | SVG | 一致 | 盤點複核 | 365 vs 官方段334，差31 |
| 1926 | C3 下游節點深挖 | Blending 引用口徑差 audit13 | 任務口徑 | 一致 | 盤點複核 | 365 vs 引用381，差-16 |
| 1927 | C3 下游節點深挖 | Transparency 路徑數 audit13 | CLI | 一致 | 盤點複核 | 6 路徑 |
| 1928 | C3 下游節點深挖 | Transparency 節點變化 audit12->13 detail1 | CLI | 一致 | audit13已修 | 330->342 |
| 1929 | C3 下游節點深挖 | Transparency 官方段差 audit13 | SVG | 一致 | 盤點複核 | 342 vs 官方段223，差119 |
| 1930 | C3 下游節點深挖 | Transparency 引用口徑差 audit13 | 任務口徑 | 一致 | 盤點複核 | 342 vs 引用253，差89 |
| 1931 | C3 下游節點深挖 | Without 路徑數 audit13 | CLI | 一致 | 盤點複核 | 8 路徑 |
| 1932 | C3 下游節點深挖 | Without 節點變化 audit12->13 detail1 | CLI | 一致 | audit13已修 | 245->249 |
| 1933 | C3 下游節點深挖 | Without 官方段差 audit13 | SVG | 一致 | 盤點複核 | 249 vs 官方段248，差1 |
| 1934 | C3 下游節點深挖 | Without 引用口徑差 audit13 | 任務口徑 | 一致 | 盤點複核 | 249 vs 引用280，差-31 |
