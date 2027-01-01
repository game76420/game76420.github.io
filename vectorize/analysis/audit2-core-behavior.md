# 第二輪反編譯比對審計：核心函式行為域

日期：2027-01-01。來源：`workspace/user/files/engine_project.dll.c` 函式定義、
`src/engine.cpp`，及既有證據檔（blackbox / residual 系列）。
與上一輪 `audit-core-params.md`（參數/常數域）不重複：本輪專比函式行為——
分支條件、迴圈界限、索引方向、比較嚴格性（< vs <=）、初始化值、
回傳值、副作用順序。原則：有絕對證據才修正；推定不改、只標明；
不做功能擬合；不複製反編譯程式碼，只述規格。

逐項明細見三份子報告：
- `audit2-partA.md`：行 24–940（Edge/Weights/Palette/Segmenter/SubPixel）
- `audit2-partB.md`：行 941–1775（buildChains/doCG/puncture/GM/smooth）
- `audit2-partC.md`：行 1776–2666（Bezier/分類/組裝/管線）

## 比對項數統計

| 域 | 比對 | 一致 | 錯誤 | 錯誤-絕對證據可修 | 錯誤-證據不足不改 | 查不到 |
|---|---:|---:|---:|---:|---:|---:|
| A Palette/Segmenter/SubPixel | 145 | 89 | 40 | 25 | 15 | 16 |
| B Contour/GM/CG | 152 | 78 | 68 | 37 | 31 | 6 |
| C Bezier/分類/管線 | 178 | 87 | 79 | 16 | 63 | 12 |
| **合計** | **475** | **254** | **187** | **78** | **109** | **34** |

## 已修正（絕對證據，約 50 項，含連帶消失項）

### A 域（15 項）
- #46 8-bin 路徑、#49 face-neighbor peak（加參數，preset 不觸發）
- #67/#68/#70 doKMeans 時機：final assign 只在收斂後或 iter9、
  耗盡 10 輪不重指派，label/clusterWeights/cost 時點隨之
- #69 空 cluster 中心歸零（最後 mean 權重 ==0）
- #89 Ward size penalty 項（preset weight=0）
- #106 強制合併改 `lambda==final`（lambda 以 float 計）
- #117 break 改用步進前 lambda，不跳過 final 輪強制合併
- #118 週期 renumber＋重算統計（週期依 preset 明文）
- #123 SubPixel interior 統計只算 8 鄰居同 label 像素
- #128 boundary set 含段外鄰接像素、8 鄰居判定、各自以自身 label 為中心
- #131 WeightsFinder 鄰居表序（右下左上左下右上左上右下）
- #134 鄰居候選改 8 鄰居收集；#136 tie 依最小 boundary 像素索引序

### B 域（24 項，含連帶）
- #20/#87 零長邊保留零向量（puncture 局部）
- #22 初始 f 與梯度分開求值
- #25/#27 learnedStep/knockCount 改 Optimizer 物件狀態（跨 phase 保留、不跨圖）
- #39 type1 不落入 quadratic、type2 效果 0 結束 CG
- #42/#146 afterMove clamp 移入每次 move（含試探步）：edge 釘座標、
  margin 只夾初始近邊 <1.1 節點
- #45 learned 只在 blind/seeing quadratic 輪更新
- #74 f8 = c1<=c3 ? c4 : c0（非 max）；#75 three={c0,c4,min(c1,c3)}（連帶 #83）
- #81 puncture 命中改跳後續 phase prior、不釘死節點（局部映射，見下註）
- #82 f18/f20 負變異數不 clamp 不開根；#90 f3=f4+f5 與 f4/f5/f7 分支賦值
- #105 closePixel 先插角點再刪 ≤2 run；#106 checkInsert 三排除條件、
  wrap 由 checkClose 另判
- #121 移除 smooth 全域門檻；#138 measurement 不跳 fixed
- #139 measurement type 逐 phase；#140 type2 死區公式
- #147 anti Quadratic 梯度分發 prev/當前/next
- #149 移除 fixed 還原；#152 prior type 逐 phase（0=Quadratic/3=Angular）

註 #81：segment 身分現架構不存在，整 chain 跳 prior 曾使節點暴增，
已收斂為只跳以命中節點為中心的 prior triple、節點保持自由。
屬局部映射、非 segment 級精確還原，明示之。

### C 域（11 項＋驗證 1 項）
- #2 刪 fitCubicRun 死碼；#52 maxIter<=0 不跑 merge 迴圈
- #54 stat factor 依序 float 捨入（log→除法→exp）
- #55 final<=initial 照算 factor<1（initial<=0 保留 guard 並註明）
- #61 merge 後 i+=1 跳過合併後片段（原版鏈結掃描同輪不重比）
- #64/#66 swap 長度 guard 不參與決策：決策成立但 assert 條件不成立時
  不移動、不得改試另一方向
- #76/#88 刪 fitChain 每 chain CG 區塊（原版 BezierFitter::execute 無 CG，
  doCG 唯一呼叫點在 ContourSmoother；連帶 #79/#82/#86 消失）
- #95 刪 reversedSegs 死變數；#155 label 值域 guard
- #21 m<=0 控制點 c1=p3、c2=p0（平行修改已先修，本輪驗證）

## 未修的可修項（28 項）與原因

架構重做級、無法局部精確實作，半套改風險高，故不改、明示：
- A#71 AA boundary cost 用 WeightsFinder（BoundaryMask update8 語意未坐實）
- A#104/#108/#110/#111 PixelSegmenter 逐鄰接即時 considerMergeAndSwap
  （回傳碼與中心 id 更新語意不在審計規格內）
- A#119 diagonal mode1/extrusion；A#120 enforceMin mode2
  （與產品 minArea 及 snap 後 segment 身分衝突）
- A#133/#138/#139 SubPixel 24 鄰居階段/逐段即時合併/execute 排程
- B#56–#58、#132、#145、#151 endOfIteration 與 anti 衰減/重標
  （依賴 inversion 標記完整邏輯，該邏輯本身證據不足）
- B#79 f15 segment 旗標下游語意不明；B#94 雙容差無精確值證據
- B#98 DDA epsilon 守衛移除會使現行公式原地迴圈
- B#100 邊0雙投屬 region 環架構；B#114 片段上限 assert 不照抄、維持安全截斷
- B#118/#119 壞像素標記/總轉角檢查無消費者
- B#136 angular 零長邊 guard 移除會 NaN 毒化，刻意保留
- C#143/#144 分類 quality/ext 分支（需改 API 並連動 GUI，本輪未動 GUI）

證據不足不改 109 項與查不到 34 項明細見子報告，重點：
chain 模型 vs region 環、端點固定 vs 全部節點為變數、GM 梯度近似、
island parent 寫入者查不到、抽稀/節點間距未坐實、assemble 排序與
背景候選啟發式、取消旗標輪詢 vs 原版 callback throw、管線 token 快取缺失、
median 濾波消費者未坐實（8 項全查不到）。

## 驗證：CLI Samples

Linux CLI（g++ -O2 -std=c++17 -Wall，無警告）四張官方 Samples，
顏色/路徑/節點，修正前 → 修正後（官方節點）：

| Sample | 修正前 | 修正後 | 官方 |
|---|---:|---:|---:|
| Logo With Blending Small | 2色/15路徑/229 | 2色/15路徑/227 | 128 |
| Logo With Blending | 9色/31路徑/531 | 9色/17路徑/401 | 381 |
| Logo With Transparency | 4色/15路徑/348 | 4色/15路徑/345 | 253 |
| Logo Without Blending | 2色/15路徑/265 | 2色/15路徑/253 | 280 |

註：修正前第四張實測 265（審計期間平行修改所致，非上一輪報告的 268）。
Blending 路徑 31→17、節點大幅下降，主要來自 SubPixel boundary/interior
與 renumber 等證據修正；官方路徑計數方式不同，僅供方向參考、不宣稱等價。
ASAN/UBSAN 跑 Blending 與 Without Blending 皆 exit 0、結果與 O2 一致；
四張輸出 SVG 均無 NaN/inf。未做 Windows 實機驗證；GUI/writer 未動。
