# 審計：核心參數 / 常數域（反編譯比對）

日期：2027-01-01。來源：`workspace/user/files/engine_project.dll.c`（偽 C）、
`analysis/presets.md`、`analysis/algorithm-evidence.md`、`blackbox-evidence.md`、
`residual-*.md`，對照 `src/engine.cpp` / `src/engine.h`。
原則：有絕對證據才修正；推定不改、只標明；不做功能擬合。

## 比對項數統計

| 域 | 比對項 | 結果 |
|---|---:|---|
| preset 10 組 × 100 參數列 | 1000 列值 | 見下 |
| preset 三值列展開（7 列 ×3） | 1140 純量值（10 組） | 已全數逐值比對 |
| 其中 9 組 type/detail（presetParams） | 1026 純量 | 855 已實作且值正確；171 未實作（17 列） |
| 其中 classify 組（type 9） | 114 純量 | presetParams 未暴露；僅 lambda_pre=1e-5 被分類路徑使用（映射推定） |
| 硬編碼常數/門檻/公式係數 | 304 項 | 分類見下 |
| **合計** | **1444 項** | 錯誤 12 項已修正；未修正缺口見「未修正」節 |

preset 已實作 855 純量 = presetParams 欄位 459（43 列，程式傾印 9 組逐值
比對 presets.md，0 差異）+ 硬編碼於引擎其他處 396（40 列：16-bin、
26 連通、edge scale/floor、SubPixel lambda_f/self-weight 三值、
measurement/prior types、air 5、anti scales 1.5、CG 九參數×3 phase 等，
逐值核對與 preset 一致）。

硬編碼 304 項分類：EdgeImage 8、PaletteFinder 24、WeightsFinder 12、
PixelSegmenter 18、SubPixel 14、GenerativeModel/ContourSmoother 28、
Optimizer CG 18、BezierFitter 16、puncture 特徵與決策樹 24、
分類器特徵 20 + 決策樹閾值約 30、palette-mode 特徵 62 + 決策樹閾值 30。

## 發現的錯誤（證據值 vs 我們舊值）與修正

1. **k-means 空 cluster**：證據（computeMeanColors/
   computeWeightedMeanColors）權重 ≤0 時 PRNG 隨機化中心，呼叫序
   通道 2→1→0、alpha=1。舊：跳過不動。**已修正**。
2. **k-means 最終 assignK clusterWeights**：證據 AA 累積 edge
   intensity（byte/255）、非 AA 累積 1.0/像素，且以最終中心指派。
   舊：AA 用 edge weight、指派停在最後一次移動前，污染 palette-mode
   特徵 f51..f61。**已修正**（耗盡迭代時的指派時機差異見未修正節）。
3. **WeightsFinder 鄰居集合**：證據中心段第一位 + 該像素 8 鄰居相異
   id、上限 9。舊：整個 component 的全部鄰居標籤、無上限。
   **已修正**為逐 boundary 像素 8 鄰居、上限 9。
4. **Bezier 自由變數**：證據 findPotential 段內點 m<3 無自由變數、
   不進切線懲罰；切線懲罰僅兩側段皆有自由變數且非 corner。
   舊：全部段 4 變數、全部非 corner 接點都罰。**已修正**
   （m<3 凍結還原、切線懲罰加門檻；m=3 的 Q1 參數化未修正，見下）。
5. **GM 片段分組**：證據連續同 region run 為一片段，非連續同 region
   是多片段。舊：以 region 為鍵合併全部 crumbs。**已修正**為連續 run。
6. **GM cleanOutTwoCrumbRegions**：證據刪除長度 ≤2 的 run。
   舊：未刪除。**已修正**。
7. **GM 壞像素貢獻**：證據恰為 0。舊：硬指派色 SSE（明示偏離）。
   **已修正**為 0。
8. **puncture 特徵 f15**：證據中心 c2 為 c0..c3 最大（不含 c4）。
   舊：含 c4。**已修正**。
9. **分類器無峰假峰**：證據峰表換成單一假峰（色 0、權重 N）照常算
   特徵。舊：K=0 使 f15/f16=0。**已修正**。
10. **分類器峰色**：證據 ImageClassification 峰色 = bin<<4；
    PaletteFinder 峰色 = bin 中心 +8。舊：兩處共用 +8。
    **已修正**（histogramPeaks 加 centerOffset，分類路徑傳 0）。
11. **小 region prior 形式**：證據 region 像素數 ≤7 用 Quadratic
    （淨係數 prior_strength），>7 用 phase prior（Angular）。
    舊：一律 Angular。**已修正**（chain 兩側 component 取樣映射為
    推定，公式與門檻確定，已在程式註明）。
12. **air pressure 逐 region**：證據逐 region（component）、僅 ≤7
    像素參與、coef=prior_strength×5、target=像素數。舊：面積把同
    label 全部 component 的 chain 一起加。**已修正**為逐 component。

## preset 未實作 17 列（171 純量，9 組）

- 無消費者/死路徑（證據確定，不實作正確）：`length_barrier_weight`
  （無消費者）、SuperPixel 五列 + `FlowField::affinity_cost_scale`
  （SuperPixelSegmenter 無內部呼叫者）、`size_penalty_weight=0`
  （無效果，power 隨之無效）、`optimizer_type` 全 0（=CG，已用 CG）。
- 有消費者未還原：`filter_type`、`num_iter_btwn_renum`、
  `use_over_seg_diag_extr`（logo=1，對角擠出未做）、
  `beach_lambda_f`、`color_cluster_margin`、
  `use_connected_24_iteration`、`perturbation_range`。

## 未修正（證據不足或結構未還原，不擬合）

- Palette 成本 AA boundary 路徑（WeightsFinder 預測色）未還原；
  現用 palette 標籤色。
- Segmenter：對角 mode1 + performDiagonalExtrusions、
  updateStatistics renumber 週期、mode2 min-pixel 流程、
  considerMergeAndSwap 僅試段對兩像素（現掃全部 boundary 像素）。
- SubPixel execute 排程（像素上限遞增、beaches、connected24、
  clusterColors margin）未還原；現 20 輪 component merge。
- GM：island/parent 修正、findPixelGradient、corner insert 精確
  條件、edge0 雙投；coverage 簿記仍不完整。
- Bezier m=3 段應為 quadratic Q1 兩變數，現仍 cubic 四變數；
  Hessian 未還原；Bezier CG 參數（maxIter30/minIter5）無證據、推定。
- 分類器 BoundaryMask::update8（參數 2）與 SignalImage 鄰居集合
  為推定；現用 4 鄰居標籤差 boundary。
- Preprocessor filter_type=1 的濾波形式、downsample/blur 未還原；
  現 median 3×3 重複 noiseOrder 次（推定）。
- k-means 耗盡 10 輪時原版 clusterWeights 來自移動前中心指派，
  現一律以最終中心重指派（收斂路徑一致，耗盡路徑差異）。
- puncture f8「遠側角」現用 max(c0,c4)，推定。
- ce_step=1（Angular length penalty 的 n1/n2、Quadratic 除數）推定。
- CG fPrev 初始化、learnedStep 作用域（thread_local vs 每
  Optimizer 物件）推定。
- WeightsFinder E 矩陣疑似原版 bug 未照抄（證據強但屬推定）。
- 產品參數非原版證據：`Settings.fitTol` 在引擎未使用（死參數）、
  `minArea` 下限、`smooth` 倍率、`cornerDeg`、初始標籤 Lab 成本與
  alpha<16 排除、enforceMin 流程、segment mean snap 到 palette。
  保留但標明，不宣稱對齊原版。

## 驗證：CLI Samples 節點變化

Linux CLI（g++ -O2）四張官方 Samples，修正前 → 修正後（官方節點）：

| Sample | 修正前 | 修正後 | 官方 |
|---|---:|---:|---:|
| Logo With Blending Small | 2 色/15 路徑/211 | 2 色/15 路徑/229 | 128 |
| Logo With Blending | 8 色/29 路徑/523 | 9 色/31 路徑/531 | 381 |
| Logo With Transparency | 4 色/15 路徑/345 | 4 色/15 路徑/348 | 253 |
| Logo Without Blending | 2 色/15 路徑/268 | 2 色/15 路徑/268 | 280 |

節點數上升主因是 GM 連續片段/cleanOut 與 Bezier 自由變數凍結等
證據修正套用到仍不完整的 GM 簿記上；Blending 調色盤 8→9 色來自
clusterWeights 改 edge-intensity 後 palette-mode 特徵改變。
分類結果四張不變（抗鋸齒商標×3、商標/插圖×1）。未做 Windows 實機驗證。
