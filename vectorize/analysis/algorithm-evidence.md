# 嚴格復刻證據表 — engine_project.dll 核心演算法

來源：`workspace/user/files/engine_project.dll.c`（Hex-Rays 偽 C，122,557 行）函式**定義**內容
＋ `presets.md`（DLL 明文 10 組 × 100 參數）。本文只萃取功能層級證據（函式名、常數、
公式結構、呼叫關係），不複製原版程式碼。

證據強度定義：
- **確定**：定義內容直接可讀（公式/常數/呼叫順序明確）
- **推定**：由函式名、參數名、欄位偏移或呼叫關係合理推論，細節未坐實
- **查不到**：偽 C 型別猜測/欄位無名/函式被 inline 或缺失，無法還原

重要前提：偽 C 中多數 struct 欄位只有偏移量（如 `a4+268`、`a4[22]`），欄位語意靠
參數名與上下文對應；凡欄位對應未坐實者一律標推定。顏色一律 4 通道 float，
byte→float 係數 `0.0039215689`（=1/255）反覆出現（確定）。

---

## 1. PaletteFinder（調色盤）

| 證據 | 可實作規格 | 強度 |
|---|---|---|
| `computePixelCost`：像素色（/255）與調色盤色逐通道差的平方和（4 通道，含 alpha）；特定像素標記時先呼叫 `WeightsFinder::computePixelF` 取得該像素的目標色再算差 | 單像素成本 = Σ_c (palette_c − pixel_c)²，c∈RGBA，值域 0–1；抗鋸齒像素的目標色可由權重分解（WeightsFinder）給出，而非原始像素色 | 公式確定；WeightsFinder 分解法查不到 |
| `computeCost`：逐像素累加 `computePixelCost` | 總成本 = Σ 像素成本（無正規化除法可見） | 確定 |
| `doHistogram`：呼叫 `ColorHistogram::setNumBins/addColor/findPeaks`，權重來自 `EdgeImage::getEdgeWeight` | 直方圖以邊權重加權（邊緣像素權重不同），再找峰值 | 呼叫確定；加權公式查不到 |
| 參數 `use_16_hist_bins=1`、`use_26_connected_peaks=1`、`cost_per_color=0.15`（全預設相同） | 16 bins/通道、26 連通峰值、每色成本門檻 0.15 決定顏色數 | 參數確定；門檻如何與成本比較（百分比/絕對值）推定 |
| `initializeK`：`Palette::setNumColors`、`PixelMap::setMaxId`，與兩個欄位比較決定初始化路徑；顏色以 /255 寫入 | k-means 初始中心來自既有調色盤/峰值（非隨機，`randomizeColor` 另有函式但 initializeK 未呼叫它） | 推定 |
| `assignK`：逐像素找最近中心（fminf 取最小成本），成本含 `EdgeImage::getEdgeIntensity` 參與 | 分配步 = argmin 像素成本，但邊強度會修正成本/權重 | argmin 確定；邊強度如何併入查不到 |
| `doKMeans`：initializeK → 迴圈 assignK → `computeWeightedMeanColors` 或 `computeMeanColors`（旗標切換）；收斂門檻 `0.0099999998`（≈0.01，中心最大移動量）；迭代上限可見 9/10 的比較；空群集檢查（某中心權重為 0 則處理/結束） | k-means：加權平均（權重疑似邊權重）或一般平均二選一；中心移動 <0.01 或約 10 輪停止 | 門檻與流程確定；權重定義推定 |
| `findOptimalNumColors`：1377 行，含 ordered map（_Rb_tree）操作 | 對多個 k 值各跑調色盤並以成本+cost_per_color 選最佳 k | 推定；選擇公式查不到 |
| `findPalette/findPalettes`：doHistogram → doKMeans → computeCost；`findPalettes` 後呼叫 `findOptimalNumColors` | 單 k 流程與多 k 選優流程如左 | 呼叫順序確定 |
| EdgeImage 參數 `edge_weight_scale=42`、`edge_weight_floor=0.0032` | 邊權重 = floor + scale×(邊強度函數) 之類形式 | 參數確定；公式查不到（getEdgeWeight 定義未定位/可能 inline） |

## 2. PixelSegmenter（像素分割）

| 證據 | 可實作規格 | 強度 |
|---|---|---|
| `stepLambda` 全文一行：`lambda = fminf(lambda_final欄位, lambda * factor欄位)` | lambda 每步乘固定倍率、封頂 lambda_final（幾何遞增） | 確定；factor 欄位與 rise_fraction=0.4/max_iterations 的換算關係推定（疑似 factor=(final/initial)^(1/(rise_fraction×max_iter))，未坐實） |
| 參數：lambda_pre=lambda_initial=0.0001（photo 0.001）、lambda_final 依類型/細節 10/1/0.5/0.1、max_iterations 50（photo 低 100/中 75）、rise_fraction=0.4、num_iter_btwn_renum 1（logo_aa 5）、min_num_pixels 0–7、size_penalty_weight=0、size_penalty_power=1 | lambda 從 1e-4 幾何升至 final；總迭代約 50；每 num_iter_btwn_renum 步重新編號 segment | 參數確定；pre 與 initial 兩階段分工推定 |
| `swapPixel`：把像素改標籤，舊 segment 的像素數−1、顏色總和向量（4 通道 float）減去該像素色；segment 空了則總 segment 數−1。**本身不算能量** | swap 是純資料更新；是否接受由呼叫端 metric 決定。segment 統計 = {count, Σcolor}，平均色 = Σ/count | 確定 |
| `computeMergeMetric`：兩 segment A,B 的 count n1,n2 與顏色總和向量 S1,S2；計算 ‖S1‖²/n1 + ‖S2‖²/n2 − ‖S1+S2‖²/(n1+n2)（4 通道）；若 size_penalty_weight>0，再減 weight×(1/n1^p + 1/n2^p − 1/(n1+n2)^p)，p=size_penalty_power（pow 函式呼叫） | 合併收益 = 合併前後「Σ‖S‖²/n」之差（即 Ward 式群內平方和減少量）；size penalty 為可選修正項（預設 weight=0 不啟用） | 公式確定（欄位對應 S/count 由 swapPixel 交叉坐實） |
| `computeAffinityCost`/`affinityLoop`：affinityLoop 逐像素呼叫 computeAffinityCost；內含 +0.5 常數；參數 `FlowField::affinity_cost_scale=0.0001` | 像素與 segment 的親和成本，含 0.5 偏移項；與 FlowField 有關 | 常數確定；完整公式查不到（欄位無名） |
| `considerMergeAndSwap`：先 computeMergeMetric 判斷合併，否則對邊界像素 swapPixel（兩個方向各試一次） | 每輪：合併收益達門檻就合併，否則嘗試像素搬移 | 流程確定；門檻與 lambda 的關係推定（疑似 metric 與 lambda×邊界長度比較） |
| `mergeAndSwapLoop`：模式參數 0/1/2 三種（overSegmentation 依序以 1、0、2 呼叫）；含 considerRenumberingSegments | 三階段 merge/swap（疑似 pre/主/收尾或不同鄰域） | 呼叫確定；三模式差異查不到 |
| `overSegmentation`：preSegmentation → mergeAndSwapLoop(1) → (0) → `performDiagonalExtrusions` → mergeAndSwapLoop(2) → updateStatistics/compact | 過分割→合併/搬移→對角擠出修正→再合併 | 順序確定；performDiagonalExtrusions 細節查不到 |
| `enforceMinNumPixels`：呼叫 mergeAndSwapLoop(2) | 小 segment 以 merge 流程併掉（非單純改標籤） | 推定 |
| `clusterColorsAndGeneratePalette` | 分割後由 segment 平均色聚類產生新調色盤 | 名稱推定 |

能量函數總覽（PixelSegmenter）：資料項 = Σ_segment (Σ‖pixel‖² − ‖S‖²/n) 形式的
群內平方和（由 merge metric 反推，確定）；邊界項 = lambda × 邊界長度（推定，
lambda 遞增排程確定但邊界項公式未在定義中直接讀到）；size penalty 項如上（確定，預設關閉）。

## 3. SubPixelSegmenter（次像素分割）

| 證據 | 可實作規格 | 強度 |
|---|---|---|
| `execute` 順序：SubPixelSegmentation::initialize → mergeLoop → rebuildSubPixelSegments → mergeLoop（多輪，進度刻度 3/7/8/12/17/21/25）→ `splitAndMergeBeaches` → performDiagonalExtrusions → rebuild → mergeLoop… | 次像素 segment 反覆 merge/rebuild，中段做 beach（抗鋸齒過渡帶）分割合併 | 順序確定 |
| `computeMergeMetric`：直接轉呼叫 `SubPixelSegmentation::computeInteriorCost` | 合併 metric = interior cost 差 | 推定 |
| `clusterColors`：用 computeInteriorCost 與 `computeBoundaryCostUpTo`，ordered map 排序 | 顏色聚類同時考慮內部成本與邊界成本上限 | 呼叫確定；公式查不到 |
| `splitAndMergeBeaches`：常數 1.2；用 `WeightsFinder::getHeaviestSegmentId`、`SubPixelSegmentation::computePixelCost` | beach 像素依權重歸屬最重 segment；1.2 為某門檻/倍率 | 常數確定；用途推定 |
| `snapColorsToPaletteLoop`：逐 segment 把顏色吸附到調色盤 | 分割後顏色量化回調色盤 | 推定 |
| 參數：lambda_f=0.1、beach_lambda_f=1e-5、color_cluster_margin=0.1、self_weight_eps=0.1、self_weight_penalty_low=0.01、self_weight_penalty_high=1、use_connected_24_iteration=0 | 邊界成本權重 lambda_f；beach 專用極小 lambda；self-weight 懲罰分段（eps 以下低懲罰、以上高懲罰） | 參數確定；self-weight 公式查不到 |
| 「push」：VmController 階段名 pushSegmentation；核心內無名為 push 的函式，execute 即其內容 | push = 把像素分割推進為次像素邊界（merge/beach 流程） | 推定；次像素邊界的幾何表示（權重/覆蓋率）查不到 |

## 4. ContourSmoother（輪廓平滑）

| 證據 | 可實作規格 | 強度 |
|---|---|---|
| `findQuadraticPriorPotential`：三連續節點 p0,p1,p2，兩段各自除以整數欄位（ce_step，兩段可不同）：回傳 ‖(p2−p1)/s2 − (p1−p0)/s1‖² | 二次先驗 = 正規化邊向量差的平方（離散加速度能量） | 公式確定；s1/s2 欄位語意（步長/段長）推定 |
| `findAngularPriorPotential`：單位邊向量 u,v；回傳 sqrt(2 − 2(u·v) + 0.001) + length_penalty_weight[phase] × (‖e2‖/s2 − ‖e1‖/s1)² | 角度先驗 = 弦長式角度懲罰 sqrt(2−2cosθ+0.001) ＋ 邊長變化懲罰（權重取 length_penalty_weights 當前 phase 值） | 公式確定（含硬編碼 0.001）；權重欄位對應推定但與參數表三值陣列吻合 |
| prior_types 全預設 = 3,3,3；executeCurrentPhase switch：0=Quadratic、1=Sqrt、3=Angular | 實際使用的是 **Angular prior**（type 3）；Sqrt prior 函式直接 abort（錯誤訊息「Not taking ce_step into account - fix before using」）不可用 | 確定 |
| `findPotential`（總能量）：逐節點累加 prior（×prior_strength，欄位）＋ measurement 項：measurement_type 1 時呼叫 `GenerativeModel::findPotential`，type 2 直接回傳累計值（略過後段）；另有 anti-inversion 項：`sqrt(‖moved vector‖²) − 0.7`（硬編碼 0.7），參數 anti_inv_pot_meas_scale=anti_inv_pot_prior_scale=1.5 | 總能量 = prior_strength×Σangular prior ＋ 生成模型測量項 ＋ 防反轉懲罰（節點位移長度超過 0.7 起算） | 結構與 0.7 確定；GenerativeModel 公式查不到（定義未定位）；各項係數欄位對應推定 |
| air_pressure_weight=5、length_barrier_weight=0.1（全預設） | 氣壓項（面積保持）與長度屏障項存在於參數中 | 參數確定；**在 findPotential 定義中未直接讀到這兩個權重的乘入位置**——可能在 GenerativeModel 或 VectorImage::updateArea 內，查不到 |
| `executeCurrentPhase`：phase 0/1/2；is_enabled[phase]=0 則跳過；依 prior_type 選 potential/gradient 函式指標；載入該 phase 的 CG 參數（216 bytes/phase）→ `Optimizer::doCG` → 若 do_puncture_corners[phase] 則 punctureCorners | 三階段共軛梯度最佳化，階段間可 puncture | 確定 |
| 參數：prior_strengths 三值（如 logo 中 10,10,20；logo_aa 高 0.1,0.02,0.9）、length_penalty_weights 三值（5,0.5,0.1 等）、do_puncture_corners 多為 0,1,0、is_enabled photo 為 1,0,0（只跑 phase0）、measurement_types logo_aa=1,1,1 其餘 0,0,0 | 每 phase 獨立 prior 強度/長度懲罰/是否 puncture/是否啟用；logo_aa 用生成模型測量（type1），其餘 type0 | 參數確定；measurement type0 的公式查不到 |
| CG 參數（每 phase）：cg_max_iter 30/200–225/300–500、cg_min_iter 10/50/20、cg_max_step_size=0.3、cg_step_fraction=0.1、cg_rel_tol=cg_abs_tol=1e-5（logo_aa phase2 abs_tol=0.01）、cg_min_eps 1e-6（photo 1e-4）、cg_max_eps=0.01、cg_iter_for_restart、cg_knock_out_count_down、cg_num_blind_steps=50、cg_num_seeing_steps=2、cg_blind_blend_latest=0.5、cg_line_search_type logo_aa=5 其餘 0 | CG 迭代/步長/容差全參數化；blind/seeing steps 為其線搜尋策略 | 參數確定；Optimizer::doCG 內部演算法未查（不在本次範圍） |
| `punctureCorners`：838 行；常數 0.25（×3）、3.0（×3）、2.0；多處 sqrt、fmin/fmax 取極值；參數 puncture_flatness_thresh 0.2（logo_aa 0.4）、puncture_corner_thresh 1.2（logo_aa 1/1/0.5）、perturbation_range=0.01（logo_aa 高 0.1） | 在平坦段中找轉角並「刺穿」節點（釋放平滑約束使轉角變尖），用 flatness/corner 雙門檻 | 門檻參數確定；判定公式細節查不到（欄位無名） |
| `execute`：initialize → flagInversionNodes → 逐 phase executeCurrentPhase | 先標記反轉節點再三階段最佳化 | 順序確定 |

## 5. BezierFitter（貝茲擬合）

| 證據 | 可實作規格 | 強度 |
|---|---|---|
| `initializeFragments`：86 行，逐輪廓切 fragment（32 bytes/fragment 記錄步進） | 輪廓先切成初始片段鏈，每片段含起訖索引、快取成本、dirty 旗標（offset+24 byte）、成本值（offset+16 double） | 結構推定（欄位偏移交叉坐實於 computeSelfCost） |
| `computeSelfCost`：dirty 時呼叫 fitBezierCurve(片段範圍) 並快取回傳值，清除 dirty | 片段成本 = fitBezierCurve 的回傳統計量（stat），快取重用 | 確定 |
| `computeDislikeOf`：回傳 selfCost − fitBezierCurve(起訖各偏移 a5/a6 的範圍)；偏移方向使範圍變大時取負號（xor 符號位） | dislike = 目前成本 − 邊界移動後的成本（移動端點的收益，帶方向符號） | 公式確定 |
| `computeSwapMetric`：兩相鄰片段 dislike 之差（端點左移 vs 右移） | swap 收益 = 邊界點移動一格的總成本變化 | 確定 |
| `computeMergeMetric`：fitBezierCurve(合併範圍) 與兩片段各自成本比較（三次 fit 呼叫） | merge 收益 = 合併後成本 −（兩片段成本和）之類差值 | 結構確定；正負號/門檻比較方向推定 |
| `considerMergeAndSwap`：mergeMetric 與欄位門檻（a4+112，疑似 stat_thresh）比較決定合併；否則以 dislike 差的正負決定邊界左/右移（swap） | 每片段：合併收益達門檻就合併，否則移動邊界點 | 流程確定；門檻欄位對應推定 |
| `mergeAndSwapLoop`：initializeFragments 後反覆 considerMergeAndSwap；參數 max_iterations=20（photo 10） | 最多 20 輪 merge/swap | 確定 |
| `selectKeepers`：先 mergeAndSwapLoop，再逐片段以取模索引環狀檢查、標記 keeper（保留的片段邊界） | merge/swap 收斂後選出最終保留的片段集合 | 流程確定；keeper 判定條件查不到 |
| `segmentContours`：followContour 雙向走輪廓 → selectKeepers | 每條輪廓獨立片段化 | 確定 |
| `fitBezierCurve`：384 行，呼叫 computeDataAndTime；回傳 double 統計量；參數 stat_thresh_initial=1e-8（photo 1e-4）、stat_thresh_final 0.2–10 | 擬合成本是統計量（疑似正規化誤差/似然），門檻由 initial 逐步升至 final（mergeAndSwapLoop 的 stat 排程） | 參數確定；stat 公式查不到（computeDataAndTime 內部未還原） |
| `findPotential`（Bezier 版）：呼叫 computeDataAndTime、VectorImage::getStart/EndTangentDaFa、isBezierWithFreeVariables；常數 3.0（×4） | 貝茲控制點以最佳化求解（potential/gradient/Hessian 三件套：findNumericalGradient、findHessianAndGradient），端點切線有自由變數處理 | 呼叫確定；potential 公式查不到 |
| `execute`：initialize → segmentContours → fitBezierCurves → buildCurveReferenceArrays | 先片段化選邊界，再逐片段擬合曲線 | 順序確定 |

## 6. ParameterClassifier / ImageClassification（分類）

| 證據 | 可實作規格 | 強度 |
|---|---|---|
| `isStrongEdge`：取邊兩側像素，亮度權重 **0.11 / 0.59 / 0.3**（B/G/R 或 R/G/B 順序未坐實）算兩側亮度差；多組取 fmaxf | 強邊判定基於亮度差，權重 (0.11,0.59,0.30) | 權重確定；門檻值查不到（欄位） |
| `computeEdgeProfileFeature`：常數 0.1（×2）；沿邊取樣（迴圈 5、20 步進）呼叫 isStrongEdge | 邊剖面特徵：垂直邊方向取樣強度分佈 | 結構推定；特徵定義查不到 |
| `extractStripes`、`correlateBases`、`computeFeatureCorrelation`、`computeTestCorrelation` | 分類法 = 抽取條紋（stripes）特徵，與預先訓練的基底（bases）做相關性比對 | 名稱推定；訓練基底資料在 DLL 內但未萃取，查不到 |
| `classifyParameters`：1758 行；用 ColorHistogram（16.0 常數）、EdgeImage::update/getEdgeWeight、SignalImage、computeEdgeProfileFeature；常數 255.0、0.5、3.0 | 特徵 = 直方圖峰值 + 邊權重統計 + 邊剖面；輸出 ImageClassification（類型+品質+調色盤模式字串） | 呼叫確定；決策規則/權重查不到 |
| `classifyImage`：classifyParameters → PaletteFinder::findPalettes → setPaletteModeFromString；Preprocessor::setDownsampledPixels | 先分類再依分類跑調色盤；分類在降採樣圖上做 | 順序確定 |
| ImageClassification 欄位：image type、quality、palette mode（由 setImageTypeAndQualityFromString / setPaletteModeFromString 坐實） | 分類輸出三元組：類型（logo/logo_aa/photo）、品質（低/中/高）、調色盤模式 | 確定 |

## 7. 硬編碼常數總表（定義中直接出現）

| 常數 | 位置 | 意義 |
|---|---|---|
| 0.0039215689（1/255） | 多處 | byte 顏色正規化 |
| 0.01（0.0099999998） | PaletteFinder::doKMeans | k-means 收斂門檻 |
| 0.5 | PixelSegmenter::computeAffinityCost | affinity 偏移項（用途推定） |
| 0.001 | ContourSmoother::findAngularPriorPotential | 角度先驗 sqrt 內加項 |
| 0.7 | ContourSmoother::findPotential | 防反轉位移門檻 |
| 0.25 / 3.0 / 2.0 | ContourSmoother::punctureCorners | 轉角判定（用途查不到） |
| 1.2 | SubPixelSegmenter::splitAndMergeBeaches | beach 門檻/倍率（推定） |
| 0.11 / 0.59 / 0.3 | ParameterClassifier::isStrongEdge | 亮度權重 |
| 0.1 | ParameterClassifier::computeEdgeProfileFeature | 邊剖面參數（推定） |
| 16.0 / 255.0 / 0.5 / 3.0 | ParameterClassifier::classifyParameters | 直方圖 bins 等（推定） |
| 3.0 | BezierFitter::findPotential | 用途查不到 |

參數化常數（presets.md）不在此重列，重點：cost_per_color=0.15、
edge_weight_scale=42、edge_weight_floor=0.0032、lambda 排程、prior_strengths/
length_penalty_weights 三 phase 值、air_pressure_weight=5、length_barrier_weight=0.1、
stat_thresh_initial/final、CG 全套參數。

## 8. 查不到清單（嚴格復刻的缺口）

1. GenerativeModel::findPotential 公式（ContourSmoother 測量項核心，logo_aa 用）
2. air_pressure / length_barrier 兩權重的乘入位置與公式
3. EdgeImage::getEdgeWeight/getEdgeIntensity 公式（42/0.0032 如何用）
4. WeightsFinder::computePixelF（抗鋸齒像素權重分解）與 getHeaviestSegmentId 判定
5. BezierFitter stat 統計量公式（computeDataAndTime）與 findPotential 公式
6. PixelSegmenter 邊界項公式（lambda×邊界長度的確切形式）與 affinity 公式
7. SubPixelSegmentation interior/boundary cost 公式、次像素幾何表示
8. ParameterClassifier 決策規則與訓練基底資料
9. punctureCorners 轉角判定公式、selectKeepers 保留條件
10. Optimizer::doCG 內部（blind/seeing 線搜尋）——本次未查，可另行萃取

結論：能量函數骨架（Ward 群內平方和、angular prior、merge/swap/dislike 差分、
lambda 幾何排程、三 phase CG）證據確定，可嚴格照規格實作；測量項
（GenerativeModel）、邊權重、stat 統計量三處是黑箱，只能以功能等價的
原創公式替代並標明推定。
