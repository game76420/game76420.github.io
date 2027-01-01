# 第七輪核心代碼抽查 子域C（Bezier/preset/分類/管線尾段/writer）

- 範圍：`src/engine.cpp` 後段（bezierAt/fitBezierCurveSSE/fitChain/reversedSegs/clusterSegColors/presetParams/classifyImageEx/transparency/flatten/advanced/assemble/sanitize/findPalettes/vectorize/vectorizeFromLabels/writers/saveTextFile）＋ `src/engine.h` 相關欄位。行號為 audit6 快照、本輪函式名定位為準（同期修正使行號漂移）。
- 證據：`~/workspace/user/files/engine_project.dll.c`（classifyImageType L11867、computeInteriorCost L66463、clusterColors L79327）、`analysis/presets_raw.json`、`residual-seg-palette.md`、`segment-identity-evidence.md` §6/§7、`core-gap-inventory.md`、官方 Samples。
- 方法：逐函式靜態比對公式/分支/界限/索引＋實跑 harness（preset 531欄、classify 53門檻抽取比對、合成邊界案例、writer cake0/1/2）＋CLI 官方 Samples＋ASAN/UBSAN。做錯直接修正絕對證據/純bug者，不擬合推定項。
- 明細以 audit6 逐項表為底逐項複核更新判定（已修/反駁/保留逐項標明），新增 C429–C440 本輪驗證。

## 統計

- 比對總項：**440 項**（≥350 要求；另 preset 逐欄實測 531 欄計入 C429 一項）
  - A Bezier/cluster：71
  - B preset：36
  - B preset/欄位：20
  - C classify：56
  - C classify樹：53
  - D flatten/advanced：20
  - E 管線/assemble：77
  - F writer：95
  - G 本輪新增驗證：12
- 判定分布：{'一致': 380, '證據不足': 21, '推定偏離': 38, '查不到': 1}
- 類別分布：{'已修驗證': 345, '已知未修': 62, '本輪已修': 19, '複核反駁': 4, '本輪新增': 10}

## audit6 未修清單處置（E1–E30）

| 項目 | 處置 |
|---|---|
| cluster ref colorF（E4） | **複核反駁，不改**：computeInteriorCost（dll.c L66463）/getColorFRef 絕對證據為 ref 段 paletteIndex≥0 用 palette 色、否則 colorF，現行 eff 正確；audit6「ref=big colorF」不完整 |
| cluster 死段（E5） | **已修**：移除 total==0 排除，small 含死段照 §6；死段 interior=0、門檻 −0.1 永不複製，結果等價 |
| regionCount（E10/E12/E14/E28） | **保留證據不足**：numShapes=region 數扣空 region（segment-identity §7.5），uses 空視空 region；palette 越界跳過仍可能少計，未坐實不擬合。solid/1x1 實測 region=1 |
| 孤兒洞（E29） | **已修**：多探針（start/各段終點/質心）任一在外框內即歸屬，觸邊洞合成測試 2→1 path；零面積外框仍自成 region |
| sanitize（E15–E21） | **已修齊**：cgRestart/MinIter/KnockOut、paletteMode/flattenMode 夾制（audit6 後已落地複核）；本輪補 cgRelTol/cgAbsTol/cgMinEps、lengthPenalty scalar、sizePenaltyWeight/Power、numIterBtwnRenum≥1、puncture 雙門檻、riseFraction 有限下限、minArea 上限 1e9。measurement/priorTypes 使用處已有白名單跳過 phase |
| fit 越界/死算式（E1/E2） | 已修：入口防護+索引夾制、刪死 base 算式 |
| final=0 factor（E3） | **複核反駁，不改**：exp(log(0)/(maxIter·0.5))=0，thresh 首輪後歸 0，與公式極限等價 |
| classify seg 索引（E7） | 已修：id 範圍防護 |
| shape stack 溢位（E9） | 已修：assemble/flatten flood stack 改 size_t |
| closed 死三元（E11）、borderCount 雙計（E13）、EPS 死算式（E30）、regionCountOf 死碼（E27） | 已修（刪死碼/每邊框像素只計一次） |
| findPalettes validImage/RAII（E22/E23） | validImage 已落地複核；本輪補 RAII guard |
| 無效圖 progress（E24/E26） | 已修：vectorize/vectorizeFromLabels 無效回報 100 |
| flatten palette 索引（E25） | 已修：範圍防護 |
| pixels>N 契約（E6）、transparency 空圖（E8） | 保留證據不足，不擬合 |

## 本輪修正清單（src/engine.cpp，最小化）

1. fitBezierCurveSSE 入口防護＋m≤0 索引夾制；刪 m>3 死 base 算式。
2. clusterSegColors small 含死段（移除 total==0 排除）。
3. classifyImageEx seg id 範圍防護（兩處）。
4. assemble/flatten flood stack int→size_t；closed sp.start 刪死三元；borderCount 角落/單行列不雙計。
5. sanitizeSettings 補齊 CG 容差/length scalar/sizePenalty/renum/puncture/riseFraction/minArea 上限。
6. findPalettes g_progress RAII；vectorize/vectorizeFromLabels 無效圖報 100；flatten palette 索引防護。
7. splitRegions 孤兒洞多探針歸屬；刪 regionCountOf 死碼；EPS X=x 刪死算式。

## 驗證

- presetParams 9 組逐欄 vs presets_raw.json：**531/531 相等**（scalar 18×9＋phase 13×27＋cgMinEps/diagExtr 2×9）。
- classify 決策樹 53 門檻 vs dll.c classifyImageType 前 53 比較：逐序逐值全等（腳本抽取）。
- CLI 官方 Samples（修正前後）：Small 225／Blending 407／Transparency 2087／Without 245 節點，**4/4 SVG 逐字相同**；官方 128/381/253/280（Transparency flexible 模式差異已知，官方樣本 fixed 產生）。
- ASAN+UBSAN：Logo With Blending Small 全管線 225 節點 exit 0；邊界 harness（solid/1x1/無效圖/NaN 參數/觸邊洞/writer 三 cake）exit 0。
- harness：solid 8×8 paths=1 region=1 nodes=5；1×1 paths=1 region=1 nodes=3；無效圖 progress=100；findPalettes 無效回空；NaN 參數正常輸出；觸邊洞 cake1 單 path。
- 未做 Windows 實機驗證。

## 逐項比對明細


### A Bezier/cluster

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C001 | bezierAt Bernstein 1/3/3/1 雙軸 | 3042-3046 | blackbox-part2 §3.4 | 一致 | 已修驗證 |  |
| C002 | bezierAt t 不夾[0,1]、NaN 傳播 | 3042 | 內部 t∈[0,1] | 證據不足 | 已知未修 | 函式契約無防護 |
| C003 | fit m=last-first-1 定義 | 3055 | dll fitBezierCurve m 內點數 | 一致 | 已修驗證 |  |
| C004 | m<=0 SSE=0 | 3057 | blackbox §3.2 | 一致 | 已修驗證 | audit2 C#21 已修 |
| C005 | m<=0 c1=pts[first+1],c2=pts[last-1] | 3057 | 原版初始化 P1/P2 | 一致 | 已修驗證 | 相鄰跨度 c1=p3,c2=p0 |
| C006 | m<=0 且 first=last=n-1 時 pts[first+1] 越界 | 3057 | — | 一致 | 本輪已修 | 內部呼叫保證 first<last，契約未明示；建議入口 assert/夾制；audit7 入口防護+索引夾制，契約外不越界 |
| C007 | 弦長 cum 首點距 p0 | 3061-3063 | computeDataAndTime | 一致 | 已修驗證 |  |
| C008 | 弦長逐內點累加順序 | 3064-3068 | computeDataAndTime | 一致 | 已修驗證 |  |
| C009 | total=cum末+距p3 | 3069 | 同上 | 一致 | 已修驗證 |  |
| C010 | total==0→1 防除零 | 3070 | blackbox total==0 處理 | 一致 | 已修驗證 |  |
| C011 | t=cum/total 單調[0,1]（有限座標） | 3071 | 同上 | 一致 | 已修驗證 | NaN 座標 t=NaN |
| C012 | m=1,2 c1=.75p0+.25p3 | 3074 | .rdata 0.75/0.25 | 一致 | 已修驗證 |  |
| C013 | m=1,2 c2=.75p3+.25p0 | 3075 | 同上 | 一致 | 已修驗證 |  |
| C014 | m=1,2 SSE 只算第一內點線性插值 | 3076-3078 | blackbox §3.2 | 一致 | 已修驗證 | m=2 第二點不計照原版 |
| C015 | m=3 二次基底 2t(1-t) | 3082 | fitDataFixedEnds 二次 | 一致 | 已修驗證 |  |
| C016 | m=3 右端扣 (1-t)²p0+t²p3 | 3084-3086 | 同上 | 一致 | 已修驗證 |  |
| C017 | m=3 正則 A 初值 1e-5 | 3081 | .rdata 1e-5 | 一致 | 已修驗證 |  |
| C018 | m=3 q1=rhs/A 無除零（A≥1e-5） | 3089 | 同上 | 一致 | 已修驗證 |  |
| C019 | m=3 SSE 二次曲線逐點累加 | 3090-3097 | 同上 | 一致 | 已修驗證 | 回傳二次 SSE 非升階後 |
| C020 | m=3 升階 c1=p0+2/3(q1-p0) | 3098 | 同上 | 一致 | 已修驗證 |  |
| C021 | m=3 升階 c2=p3+2/3(q1-p3) | 3099 | 同上 | 一致 | 已修驗證 |  |
| C022 | m>3 基底 b0..b3 三次 Bernstein | 3107 | fitDataFixedEnds 三次 | 一致 | 已修驗證 |  |
| C023 | m>3 base 先算(b0+b1)p0+(b2+b3)p3 再覆寫死算式 | 3108-3110 | — | 一致 | 本輪已修 | 結果正確，audit3 已指出未清；建議刪死算式；audit7 刪死算式 |
| C024 | m>3 右端 data-(b0 p0+b3 p3) | 3110-3114 | blackbox §3.2 | 一致 | 已修驗證 |  |
| C025 | m>3 M 對角初值 1e-5 非對角0 | 3104 | MᵀM+1e-5I | 一致 | 已修驗證 |  |
| C026 | m>3 Gram 外積+rhs 累加序 i 遞增 | 3111-3115 | dgesv 路徑 | 一致 | 已修驗證 | 捨入級差異 |
| C027 | det guard |det|>1e-18 否則 c1=p0,c2=p3 | 3117-3123 | 原版 dgesv 無 guard | 一致 | 已知未修 | M 半正定 det≥1e-10 有限輸入下 guard 死碼 |
| C028 | Cramer 解 c1/c2 分子分母對應 | 3119-3122 | 正規方程 | 一致 | 已修驗證 | M 對稱位元相等 |
| C029 | m>3 SSE 以 bezierAt 逐內點 | 3124-3129 | stat=原始 SSE | 一致 | 已修驗證 | 無正規化 |
| C030 | fitChain closed 複製首點至尾 | 3144 | 閉環 fragment | 推定偏離 | 已知未修 | 原版 node 環無複製點 |
| C031 | fitChain n<2 清 segs 回傳、fitStart 設定 | 3145-3148 | — | 一致 | 已修驗證 | 空 pts fitStart={0,0} |
| C032 | 抽稀門檻 n>8 才抽稀 | 3153 | 原版 ce_step 未坐實 | 推定偏離 | 已知未修 | 自創 node 集合 |
| C033 | 抽稀間距 ≥4.0px | 3160 | 同上 | 推定偏離 | 已知未修 | SSE 量級與 stat_thresh 匹配為推定 |
| C034 | 抽稀轉角 cos(cornerDeg·π/180)、cornerDeg 預設100 | 3156,engine.h | 原版無此參數 | 推定偏離 | 已知未修 | 產品參數 |
| C035 | 轉角判定 dot/(l1·l2)>cosT 且 l>1e-9 | 3158-3159 | — | 一致 | 已修驗證 | 直線 dot=-1 不保留、銳角保留 |
| C036 | 抽稀保留首尾（含閉環複製點） | 3154,3162 | — | 一致 | 已修驗證 |  |
| C037 | 初始 fragment 每相鄰點一 frag | 3167-3168 | initializeFragments | 一致 | 已修驗證 | 抽稀後點集 |
| C038 | fit cache key (a<<32)|b | 3170-3176 | — | 一致 | 已修驗證 | a,b≥0；unordered_map |
| C039 | dislike=self-fit(偏移跨度) 符號規則 dEnd>dStart 取負 | 3177-3184 | computeDislikeOf xor 符號 | 一致 | 已修驗證 |  |
| C040 | dislike 夾制 a≥0,b≤n-1,b≤a 回0 | 3179-3180 | 原版無夾制靠 assert | 一致 | 已修驗證 | 內部呼叫等價（見報告） |
| C041 | maxIter=ep.bezierMaxIterations、≤0 不跑迴圈 | 3186-3187 | preset 20/10 | 一致 | 已修驗證 | audit2 C#52 |
| C042 | thresh 初值 statInitial | 3188 | this+0 | 一致 | 已修驗證 |  |
| C043 | factor quotient=(float)(log(final/initial)/(maxIter·0.5)) | 3193-3195 | dll L7331-7337 | 一致 | 已修驗證 | audit3 C#67 已修多一次捨入 |
| C044 | factor=(double)(float)exp(quotient) | 3195 | 同上 | 一致 | 已修驗證 |  |
| C045 | final≤initial 照算 factor<1 | 3193 | blackbox §3.3 | 一致 | 已修驗證 | audit2 C#55 |
| C046 | initial≤0 guard factor=1、thresh 停在≤0 至後半 | 3193 | 原版 log 無定義 | 證據不足 | 已知未修 | sanitize 允許 initial=0 |
| C047 | final=0,initial>0 時 log(0)=-inf→factor=0,thresh 前半歸0 | 3194-3217 | 原版未定義 | 一致 | 複核反駁 | sanitize 允許 thresh=0；建議 final≤0 時 factor=0 且 thresh 直接 final 或夾下限；final=0 時 log(0)=-inf、exp=0，thresh 首輪後歸0，與公式極限等價，非bug；不改 |
| C048 | 掃描 i+2<frags.size() 不處理最後一對 | 3198 | considerMergeAndSwap 掃描 | 一致 | 已修驗證 |  |
| C049 | mergeMetric=fit(A.start,B.end)-fitA-fitB | 3200 | mergeMetric 定義 | 一致 | 已修驗證 |  |
| C050 | metric<thresh 嚴格小於才合併 | 3201 | this+112 門檻 | 一致 | 已修驗證 | 等號不合併 |
| C051 | 合併後 ++i 跳過合併片段同輪不重比 | 3202-3207 | 鏈結掃描增量 | 一致 | 已修驗證 | audit2 C#61 |
| C052 | swap 左移條件 dislike(B,-1,0)-dislike(A,0,-1)<0 | 3212 | computeSwapMetric | 一致 | 已修驗證 |  |
| C053 | swap 右移 else-if dislike(A,0,1)-dislike(B,1,0)<0 | 3214 | 同上 | 一致 | 已修驗證 | 左移成立不試右移 |
| C054 | swap 長度 guard A/B 長>1 才移動、不改試另一向 | 3213,3215 | 原版 assert 條件 | 一致 | 已修驗證 | audit2 C#64/#66 |
| C055 | thresh 更新 iter<maxIter·0.5 乘 factor 否則=final | 3218-3219 | blackbox §3.3 | 一致 | 已修驗證 | 奇數 maxIter 比較為 double |
| C056 | 跑滿 maxIter 無提早停止 | 3197 | mergeAndSwapLoop | 一致 | 已修驗證 |  |
| C057 | 輸出 segs 逐 frag fit c1/c2/pts[end] line=false | 3223-3227 | fragment fit 結果 | 一致 | 已修驗證 | 無 CG 微調 audit2 C#76 |
| C058 | reversedSegs 逆序 c2/c1 交換終點 prev | 3239-3247 | 共享邊反向 | 一致 | 已修驗證 |  |
| C059 | reversedSegs line 段 prev,prev,prev | 3244 | — | 一致 | 已修驗證 |  |
| C060 | cluster dx8/dy8 表序 (1,0)(0,1)(-1,0)(0,-1)(-1,1)(1,-1)(-1,-1)(1,1) | 3259-3260 | neighbors8 表序 | 一致 | 已修驗證 | 集合等價、順序不影響 interior |
| C061 | cluster interior=8鄰同段或出界 | 3272-3280 | segment-identity §6 interiorCount | 一致 | 已修驗證 | 出界 continue |
| C062 | cluster interior 統計 n/sum/Q colorNorm | 3281-3287 | interior S/Q | 一致 | 已修驗證 | double 非 float |
| C063 | cluster eff paletteIndex 有效用 palette 色否則 colorF | 3289-3294 | 證據 ref=big colorF | 一致 | 複核反駁 | 非固定分支 snap 前 colorF 可≠palette 色；建議 ref/own 一律 colorF 或坐實 computeSegmentCost；computeInteriorCost/getColorFRef 絕對證據：ref段 paletteIndex≥0 用 palette 色、否則 colorF（residual-seg-palette.md），eff 正確；audit6 建議改 colorF 有誤，不改 |
| C064 | cluster interiorCost=Σmax(0,Q-n·mean²)+n(ref-mean)² | 3295-3304 | interiorCost 形式 | 推定偏離 | 已知未修 | 無 boundaryCostUpTo |
| C065 | cluster big interior>2 | 3306-3307 | §6 big 定義 | 一致 | 已修驗證 |  |
| C066 | cluster big 依 n 降冪、tie id 降冪取100 | 3308-3312 | (interiorCount,id)由大到小取100 | 一致 | 已修驗證 |  |
| C067 | cluster big 空回傳 | 3313 | — | 一致 | 已修驗證 |  |
| C068 | cluster small interior≤2 | 3315 | §6 small 含死段 | 一致 | 本輪已修 | 現值 total==0 跳過死段；證據 small 含死段。建議移除 total==0 排除或證明死段 paletteIndex 後續不用；audit7 移除 total==0 排除，small 含死段照 §6；死段 interior=0、門檻-0.1 永不複製，結果等價 |
| C069 | cluster 門檻 ownCost-0.1 margin | 3317 | color_cluster_margin=0.1 preset | 一致 | 已修驗證 |  |
| C070 | cluster 逐 big cost<thresh 嚴格收緊 best | 3319-3324 | §6 逐候選收緊 | 一致 | 已修驗證 | 缺 boundary 增量（推定近似已標） |
| C071 | cluster 複製 best paletteIndex+colorF 四通道 | 3325-3329 | L79642-646 | 一致 | 已修驗證 | 不移像素 |

### B preset

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C072 | logo低 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type0/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C073 | logo低 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C074 | logo低 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C075 | logo低 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C076 | logo中 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type1/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C077 | logo中 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C078 | logo中 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C079 | logo中 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C080 | logo高 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type2/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C081 | logo高 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C082 | logo高 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C083 | logo高 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C084 | logo_aa低 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type3/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C085 | logo_aa低 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C086 | logo_aa低 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C087 | logo_aa低 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C088 | logo_aa中 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type4/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C089 | logo_aa中 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C090 | logo_aa中 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C091 | logo_aa中 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C092 | logo_aa高 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type5/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C093 | logo_aa高 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C094 | logo_aa高 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C095 | logo_aa高 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C096 | photo低 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type6/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C097 | photo低 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C098 | photo低 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C099 | photo低 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C100 | photo中 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type7/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C101 | photo中 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C102 | photo中 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C103 | photo中 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C104 | photo高 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type8/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C105 | photo高 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C106 | photo高 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C107 | photo高 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |

### B preset/欄位

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C108 | cgMinIter 10/50/20 三 phase 全類型 | 3385 | presets phase cg_min_iter | 一致 | 已修驗證 | 實跑 harness v[19..21] |
| C109 | cgKnockOut photo phase0=5 其餘10 | 3386 | presets cg_knock_out | 一致 | 已修驗證 |  |
| C110 | measurementTypes logo_aa=1 其餘0 | 3399 | presets measurement_types | 一致 | 已修驗證 |  |
| C111 | priorTypes 全3 Angular | 3400 | presets prior_types | 一致 | 已修驗證 |  |
| C112 | sizePenaltyWeight=0/power=1 全 preset | 3393-3394 | presets size_penalty | 一致 | 已修驗證 |  |
| C113 | priorStrength scalar=prior[1]、lengthPenalty=lenPen[1] | 3363-3364 | 原版無 scalar 欄 | 推定偏離 | 已知未修 | 相容欄位 |
| C114 | type/detail 夾制 [0,2] | 3358-3359 | 原版 typeCode 0..8 查表 | 推定偏離 | 已知未修 | 越界不報錯改夾制 |
| C115 | preset type9 classify/通用組未暴露 | 3332 | presets 10組 | 證據不足 | 已知未修 | classify lambda_pre=1e-5 另硬編碼 |
| C116 | 未暴露 filter_type=1 | engine.h EngineParams | presets 全1 | 證據不足 | 已知未修 |  |
| C117 | 未暴露 edge_weight_scale42/floor0.0032 欄位（他處硬編碼） | engine.h | presets | 證據不足 | 已知未修 |  |
| C118 | 未暴露 SubPixel lambda_f0.1/beach1e-5/clusterMargin0.1 欄位 | engine.h | presets | 證據不足 | 已知未修 | cluster 0.1 硬編碼 |
| C119 | 未暴露 self_weight eps0.1/low0.01/high1 | engine.h | presets | 證據不足 | 已知未修 |  |
| C120 | 未暴露 length_barrier0.1/air5/anti_inv1.5,1.5 欄位 | engine.h | presets | 證據不足 | 已知未修 | 他處硬編碼 |
| C121 | 未暴露 perturbation_range（logo_aa高0.1 其餘0.01） | engine.h | presets | 證據不足 | 已知未修 | 唯一非全同未暴露值 |
| C122 | 未暴露 CG maxEps0.01/stepFraction0.1/quadTol0.001/quadMaxIter1/maxStep0.3/blind50/seeing2/blend0.5/useEpsFromStep1/optimizerType0 | engine.h | presets CG 列 | 證據不足 | 已知未修 | 他處硬編碼或未實作 |
| C123 | EngineParams 預設值=logo中近似（typeCode1,prior10/10/20,len5/.5/.1） | engine.h:29-68 | preset logo中 | 一致 | 已修驗證 | lengthPenalty scalar .5 |
| C124 | Settings 預設 colors32/auto true/paletteMode-1 | engine.h:91-94 | GUI 預設查不到 | 查不到 | 已知未修 | 產品預設 |
| C125 | Settings fitTol0.95 死欄位、smooth1.0 已棄用 | engine.h:95-96 | audit3/audit5 | 一致 | 已修驗證 | 引擎不讀 |
| C126 | Settings cornerDeg100/minArea10 產品參數 | engine.h:104-105 | 原版無 | 推定偏離 | 已知未修 |  |
| C127 | WriterOptions 預設 cake2/epsCompat1/stroking1/dxf2 | engine.h:172-177 | writer-evidence 建構預設 | 一致 | 已修驗證 | 樣本呈現 cake1 |

### C classify

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C128 | 空圖 W/H≤0 回{Logo,2} | 3410 | 原版查不到 | 推定偏離 | 已知未修 | 防越界 |
| C129 | pixels<N 回{Logo,2} | 3412 | 同上 | 推定偏離 | 已知未修 | audit3 防護 |
| C130 | pixels>N 允許、只用前N | 3412 | — | 證據不足 | 已知未修 | vectorize 要求恰等，classify 不一致；建議統一契約；契約不一致保留：classify 只用前N、vectorize 要求恰等；無證據不擬合 |
| C131 | f0 sqrt(mean(s1²)) s1=4鄰居4通道平方差和 | 3418-3432 | residual §2.2 f0 | 一致 | 已修驗證 | 鄰居集合推定 |
| C132 | f1 sqrt(mean(s2²)) s2=‖p-0.25Σ鄰居‖² | 3424-3433 | §2.2 f1 | 一致 | 已修驗證 | avg 0.25/鄰居 |
| C133 | f0/f1 邊界夾制鏡射近似 pxNorm clamp | 3414-3417 | 邊界鏡射索引 | 推定偏離 | 已知未修 | clamp≠mirror（W>1 時差） |
| C134 | 邊剖面 6像素 x-2..x+3 / y-2..y+3 | 3441-3444 | isStrongEdge L54507 | 一致 | 已修驗證 |  |
| C135 | 亮度 0.30R+0.59G+0.11B 除255 | 3444 | 儲存序0.11B+0.59G+0.30R | 一致 | 已修驗證 | audit3 坐實通道序 |
| C136 | d[i]=L[i+1]-L[i] i0..4 | 3446-3447 | §2.3 | 一致 | 已修驗證 |  |
| C137 | d[2]<0 全體變號 | 3448 | §2.3 | 一致 | 已修驗證 |  |
| C138 | d[1]<0⇒d[1]=d[0]=0 向外截斷 | 3449 | §2.3 | 一致 | 已修驗證 |  |
| C139 | d[3]<0⇒d[3]=d[4]=0 | 3450 | §2.3 | 一致 | 已修驗證 |  |
| C140 | 其餘負 d 歸零 | 3451 | §2.3 | 一致 | 已修驗證 |  |
| C141 | 強邊 d[2]==max 且 d[2]>0.1 嚴格 | 3452-3453 | 門檻0.1嚴格 | 一致 | 已修驗證 | 同值可 |
| C142 | 剖面正規化 d/Σd、sum≤0 回0 | 3454-3456 | 輸出恆正規化 | 一致 | 已修驗證 | 強邊 sum>0.1 故防護死碼 |
| C143 | 掃描 x,y=2..W-4/H-4 雙方向累加 strong 計數 | 3458-3462 | computeEdgeProfileFeature | 一致 | 已修驗證 | W/H≤5 prof=0 |
| C144 | prof 除 strong 平均 | 3463 | §2.3 | 一致 | 已修驗證 |  |
| C145 | f2=0.5(prof4+prof0) | 3465 | §2.2 | 一致 | 已修驗證 |  |
| C146 | f3=0.5(prof3+prof1) | 3466 | §2.2 | 一致 | 已修驗證 |  |
| C147 | f4=prof2 | 3467 | §2.2 | 一致 | 已修驗證 |  |
| C148 | quadTree lambda_pre classify=1e-5 | 3469 | preset type9 lambda_pre | 一致 | 已修驗證 |  |
| C149 | segCount=max(id+1) | 3470-3471 | 段數 | 一致 | 已修驗證 | id 負值時 segCount 可0 |
| C150 | segSum/segN 以 seg[i] 直接索引無檢查 | 3480-3486 | quadTree 保證 id∈[0,segCount) | 一致 | 本輪已修 | seg 長度/負 id 契約未驗；建議 assert 或夾制；audit7 seg id 範圍防護 |
| C151 | 段平均色 segSum/segN、segN0 時0 | 3495 | §2.2 f5-8 | 一致 | 已修驗證 |  |
| C152 | d2=‖p-段平均‖² 4通道 | 3493-3498 | §2.2 | 一致 | 已修驗證 | 0-1尺度 |
| C153 | boundary=4鄰居任一 seg 不同、出界不計 | 3500-3506 | BoundaryMask 推定 | 推定偏離 | 已知未修 | 原版 BoundaryMask update8 |
| C154 | f5=avgB/(avgB+avgNB)、分母0回0 | 3510 | §2.2 f5 | 一致 | 已修驗證 |  |
| C155 | f6=sumAll/N（樹未用） | 3511 | §2.2 f6 | 一致 | 已修驗證 |  |
| C156 | f7=avgB,f8=avgNB | 3512 | §2.2 | 一致 | 已修驗證 | cnt0 時0 |
| C157 | f9=N | 3513 | §2.2 | 一致 | 已修驗證 | double |
| C158 | f10=segCount+1 | 3514 | §2.2 | 一致 | 已修驗證 |  |
| C159 | f11=(segCount+1)/N | 3515 | §2.2 | 一致 | 已修驗證 |  |
| C160 | f12=(segCount+1)/sqrt(N) | 3516 | §2.2 | 一致 | 已修驗證 |  |
| C161 | f13 相異 ARGB uint32 集合大小 | 3518-3523 | §2.2 | 一致 | 已修驗證 | 只計前N |
| C162 | f14 恆0未算（樹未用） | 3418 | f14 峰度式樹未用 | 一致 | 已知未修 | 對輸出無影響 |
| C163 | histogramPeaks(img,true,&edge,0) 峰來源 | 3525 | findPeaks 門檻2.0/26連通 | 推定偏離 | 已知未修 | 他域實作 |
| C164 | 無峰假峰色0權重N | 3526 | L58018-58077 | 一致 | 已修驗證 |  |
| C165 | K=min(peaks,12) | 3528 | §2.2 f15 | 一致 | 已修驗證 |  |
| C166 | 最近峰距離峰色 byte 未除255照抄 | 3536-3540 | §2.2 確定疑似原bug | 一致 | 已修驗證 |  |
| C167 | assign tie 嚴格<先出現勝、bestD初1e100 | 3534-3541 | — | 一致 | 已修驗證 | K≥1 故 best≥0 |
| C168 | 叢集中心 edge-weight 加權平均 | 3543-3549 | §2.2 | 一致 | 已修驗證 | cw0 中心留0 |
| C169 | sw 初值1e-6 | 3550 | §2.2 另加1e-6 | 一致 | 已修驗證 |  |
| C170 | s=(Σc(p_c-center_c))² 先帶號求和再平方 | 3555-3557 | §2.2 確定 | 一致 | 已修驗證 |  |
| C171 | f15=s1/sw E_w[s] | 3561 | §2.2 | 一致 | 已修驗證 |  |
| C172 | f16=s2/sw E_w[s²] | 3561 | §2.2 | 一致 | 已修驗證 |  |
| C173 | bins 16^4 thread_local memset 清零 | 3563-3564 | 16-bin直方圖 | 一致 | 已修驗證 | 512KB/執行緒 audit3 重入安全 |
| C174 | bins 以 r/g/b/a>>4 累 edge weight、total | 3566-3572 | ColorHistogram | 一致 | 已修驗證 |  |
| C175 | remaining=Σbins/total、total0回0 | 3573-3578 | §2.2 f17-19 | 一致 | 已修驗證 | 迴圈序不影響和（捨入級） |
| C176 | f17 清峰 bin 後 remaining（樹未用） | 3579-3581 | zeroOutColor 模式0 | 一致 | 已修驗證 | 不還原累積清 |
| C177 | f18 再清峰3^4鄰域 remaining | 3582-3591 | zeroOutColor 模式1 | 一致 | 已修驗證 | 邊界夾制跳過 |
| C178 | f19 峰對插值 pts=int(16·dist)+3 | 3592-3596 | §2.2 f19 | 一致 | 已修驗證 | dist=colorNorm歐氏 |
| C179 | f19 u=t/(pts-1)、round byte>>4 夾[0,15] 清bin | 3597-3604 | §2.2 | 一致 | 已修驗證 | pts≥3 |
| C180 | ext 長4 .bmp/.png 長5 .jpeg/.tiff 大小寫敏感 | 3601-3603 | dll L12040-12052 | 一致 | 已修驗證 | audit4 C#137；.jpg/.PNG 不命中 |
| C181 | 葉輸出僅 logo2/logo_aa0,1,2/photo1 | 3605-3670 | classifyImageType 五葉 | 一致 | 已修驗證 | audit4 C#136 |
| C182 | classifyImage 包裝 ext空只回type | 3673 | — | 一致 | 已修驗證 | quality 遺失為 API 設計 |
| C183 | 實跑 4x4 全白 classify=LogoAA2 | harness | 樹推演 f18=0,f4=0,f2=0,f3=0,f16=0→AA2 | 一致 | 已修驗證 |  |

### C classify樹

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C184 | 門檻#1 f[18]>=0.0134977 | 3605-3670 | dll.c classifyImageType L11867 第1比較 0.0134977 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C185 | 門檻#2 f[5]>=0.867741 | 3605-3670 | dll.c classifyImageType L11867 第2比較 0.867741 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C186 | 門檻#3 f[2]<0.0124402 | 3605-3670 | dll.c classifyImageType L11867 第3比較 0.0124402 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C187 | 門檻#4 f[4]<0.984352 | 3605-3670 | dll.c classifyImageType L11867 第4比較 0.984352 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C188 | 門檻#5 f[3]>=0.091711 | 3605-3670 | dll.c classifyImageType L11867 第5比較 0.091711 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C189 | 門檻#6 f[7]<0.00301763 | 3605-3670 | dll.c classifyImageType L11867 第6比較 0.00301763 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C190 | 門檻#7 f[0]>=0.241446 | 3605-3670 | dll.c classifyImageType L11867 第7比較 0.241446 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C191 | 門檻#8 f[3]>=0.132534 | 3605-3670 | dll.c classifyImageType L11867 第8比較 0.132534 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C192 | 門檻#9 f[3]>=0.183605 | 3605-3670 | dll.c classifyImageType L11867 第9比較 0.183605 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C193 | 門檻#10 f[7]>=0.00268996 | 3605-3670 | dll.c classifyImageType L11867 第10比較 0.00268996 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C194 | 門檻#11 f[15]<1.19829 | 3605-3670 | dll.c classifyImageType L11867 第11比較 1.19829 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C195 | 門檻#12 f[2]>=0.0225216 | 3605-3670 | dll.c classifyImageType L11867 第12比較 0.0225216 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C196 | 門檻#13 f[2]>=0.103327 | 3605-3670 | dll.c classifyImageType L11867 第13比較 0.103327 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C197 | 門檻#14 f[5]>=0.915114 | 3605-3670 | dll.c classifyImageType L11867 第14比較 0.915114 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C198 | 門檻#15 f[4]<0.649337 | 3605-3670 | dll.c classifyImageType L11867 第15比較 0.6493370000000001 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C199 | 門檻#16 f[13]>=80543.5 | 3605-3670 | dll.c classifyImageType L11867 第16比較 80543.5 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C200 | 門檻#17 f[18]<0.0649332 | 3605-3670 | dll.c classifyImageType L11867 第17比較 0.0649332 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C201 | 門檻#18 f[15]<0.0323685 | 3605-3670 | dll.c classifyImageType L11867 第18比較 0.0323685 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C202 | 門檻#19 f[10]>=9497.5 | 3605-3670 | dll.c classifyImageType L11867 第19比較 9497.5 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C203 | 門檻#20 f[0]>=0.20806 | 3605-3670 | dll.c classifyImageType L11867 第20比較 0.20806 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C204 | 門檻#21 f[0]>=0.928628 | 3605-3670 | dll.c classifyImageType L11867 第21比較 0.928628 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C205 | 門檻#22 f[15]<0.158062 | 3605-3670 | dll.c classifyImageType L11867 第22比較 0.158062 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C206 | 門檻#23 f[4]<0.619184 | 3605-3670 | dll.c classifyImageType L11867 第23比較 0.619184 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C207 | 門檻#24 f[7]<0.00190362 | 3605-3670 | dll.c classifyImageType L11867 第24比較 0.00190362 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C208 | 門檻#25 f[1]<0.00002355 | 3605-3670 | dll.c classifyImageType L11867 第25比較 0.00002355 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C209 | 門檻#26 f[4]>=0.960049 | 3605-3670 | dll.c classifyImageType L11867 第26比較 0.960049 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C210 | 門檻#27 f[18]>=0.000000516 | 3605-3670 | dll.c classifyImageType L11867 第27比較 0.000000516 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C211 | 門檻#28 f[0]<0.380912 | 3605-3670 | dll.c classifyImageType L11867 第28比較 0.380912 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C212 | 門檻#29 f[2]>=0.00114401 | 3605-3670 | dll.c classifyImageType L11867 第29比較 0.00114401 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C213 | 門檻#30 f[2]>=0.00130897 | 3605-3670 | dll.c classifyImageType L11867 第30比較 0.00130897 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C214 | 門檻#31 f[2]>=0.0197072 | 3605-3670 | dll.c classifyImageType L11867 第31比較 0.0197072 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C215 | 門檻#32 f[18]<0.00291393 | 3605-3670 | dll.c classifyImageType L11867 第32比較 0.00291393 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C216 | 門檻#33 f[2]<0.0285461 | 3605-3670 | dll.c classifyImageType L11867 第33比較 0.0285461 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C217 | 門檻#34 f[4]<0.674069 | 3605-3670 | dll.c classifyImageType L11867 第34比較 0.674069 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C218 | 門檻#35 f[2]>=0.0238979 | 3605-3670 | dll.c classifyImageType L11867 第35比較 0.0238979 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C219 | 門檻#36 f[18]>=0.00132773 | 3605-3670 | dll.c classifyImageType L11867 第36比較 0.00132773 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C220 | 門檻#37 f[12]<2.63168 | 3605-3670 | dll.c classifyImageType L11867 第37比較 2.63168 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C221 | 門檻#38 f[2]>=0.0540923 | 3605-3670 | dll.c classifyImageType L11867 第38比較 0.0540923 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C222 | 門檻#39 f[2]>=0.0380126 | 3605-3670 | dll.c classifyImageType L11867 第39比較 0.0380126 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C223 | 門檻#40 f[0]>=0.400423 | 3605-3670 | dll.c classifyImageType L11867 第40比較 0.400423 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C224 | 門檻#41 f[3]>=0.136656 | 3605-3670 | dll.c classifyImageType L11867 第41比較 0.136656 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C225 | 門檻#42 f[8]>=0.000193388 | 3605-3670 | dll.c classifyImageType L11867 第42比較 0.000193388 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C226 | 門檻#43 f[18]<0.00219943 | 3605-3670 | dll.c classifyImageType L11867 第43比較 0.00219943 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C227 | 門檻#44 f[3]>=0.0923396 | 3605-3670 | dll.c classifyImageType L11867 第44比較 0.09233959999999999 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C228 | 門檻#45 f[2]>=0.0111265 | 3605-3670 | dll.c classifyImageType L11867 第45比較 0.0111265 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C229 | 門檻#46 f[8]<0.000665414 | 3605-3670 | dll.c classifyImageType L11867 第46比較 0.000665414 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C230 | 門檻#47 f[9]>=400368 | 3605-3670 | dll.c classifyImageType L11867 第47比較 400368.0 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C231 | 門檻#48 f[19]<0.0000003515 | 3605-3670 | dll.c classifyImageType L11867 第48比較 0.0000003515 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C232 | 門檻#49 f[16]<0.111529 | 3605-3670 | dll.c classifyImageType L11867 第49比較 0.111529 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C233 | 門檻#50 f[11]>=0.00792502 | 3605-3670 | dll.c classifyImageType L11867 第50比較 0.00792502 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C234 | 門檻#51 f[13]>=57.5 | 3605-3670 | dll.c classifyImageType L11867 第51比較 57.5 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C235 | 門檻#52 f[0]>=0.406237 | 3605-3670 | dll.c classifyImageType L11867 第52比較 0.406237 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C236 | 門檻#53 f[2]>=0.0162755 | 3605-3670 | dll.c classifyImageType L11867 第53比較 0.0162755 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |

### D flatten/advanced

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C237 | transparencyMode 全不透明0 | 3676-3682 | audit3 絕對 | 一致 | 已修驗證 |  |
| C238 | transparencyMode 僅全透明像素1 | 3679 | 同上 | 一致 | 已修驗證 |  |
| C239 | transparencyMode 半透明1-254 立即回2 | 3680 | 同上 | 一致 | 已修驗證 | 優先於1 |
| C240 | transparencyMode 空 pixels 回0 | 3678 | — | 證據不足 | 已知未修 | 空圖與全不透明同碼；建議呼叫端先 validImage；空圖回0保留，呼叫端先 validImage |
| C241 | flatten mode≤0或>2 回原圖 | 3685 | 原版(mode-1)≤1才壓平 | 一致 | 已修驗證 |  |
| C242 | flatten mode1 bg 強制白255 | 3686 | Transparency頁 | 一致 | 已修驗證 |  |
| C243 | flatten mode2 自訂 bg | 3687-3694 | 同上 | 一致 | 已修驗證 |  |
| C244 | flatten 公式 c·a+bg(1-a) a=alpha/255 lround | 3690-3693 | 合成公式推定 | 推定偏離 | 已知未修 | 捨入方式未坐實；實跑128灰→177,152,127 |
| C245 | flatten 輸出 alpha=255、尺寸不變 | 3687,3693 | — | 一致 | 已修驗證 |  |
| C246 | advanced priorMin 非aa/aa 皆{0.05,0.01,0.45} | 3706 | audit5-part-smooth .data | 一致 | 已修驗證 | 6值 |
| C247 | advanced priorMax 非aa{20,20,20} aa{10,10,10} | 3707 | 同上 | 一致 | 已修驗證 | 6值 |
| C248 | advanced lenMin 非aa{0.5,0.5,0.5} aa{0.25,0.05,0.005} | 3708 | 同上 | 一致 | 已修驗證 | 6值 |
| C249 | advanced lenMax 非aa{40,40,40} aa{10,1,1} | 3709 | 同上 | 一致 | 已修驗證 | 6值 |
| C250 | advanced 公式 min·exp(log(max/min)/11·(s-1)) 運算序 | 3714-3717 | audit5 §2 公式 | 一致 | 已修驗證 | 不改 pow |
| C251 | advanced prior/length 皆(float)取整存double | 3713-3717 | audit5 兩邊 float | 一致 | 已修驗證 |  |
| C252 | advanced measurement=aa?1:0、priorType=3 連帶覆寫 | 3712-3713 | audit5 | 一致 | 已修驗證 |  |
| C253 | advanced scalar prior/length 同步 phase1 | 3719-3720 | 相容欄位 | 一致 | 已修驗證 |  |
| C254 | advanced s 本函式不夾制（sanitize 夾1..12） | 3705,3913 | DLL 無 clamp 外推 | 推定偏離 | 已知未修 | 明示偏離 |
| C255 | advanced 底 preset 未換 EP_LOGO_MED_AA、det-c 未含 | 3723註 | audit5 明示偏離 | 推定偏離 | 已知未修 |  |
| C256 | basic 不呼叫 advanced（stSmooth.advanced 閘門） | 3778-3780 | audit5 basic忽略 | 一致 | 已修驗證 |  |

### E 管線/assemble

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C257 | assemble r.labels=label 先填、取消回 cancelled+100 | 3736-3737 | 進度取消語意 | 一致 | 已修驗證 | paths 為傳入值不清（呼叫端新鮮r） |
| C258 | assemble smooth task5/module8 trigger -1,0,1 | 3738-3739 | audit5 PROGRESS | 一致 | 已修驗證 |  |
| C259 | shape flood 4連通 dx4表序右下左上 | 3745 | neighbors4 表序 | 一致 | 已修驗證 | audit5 已修 |
| C260 | shape 掃描序賦 id、label<0 跳過 | 3746-3752 | renumber 掃描序 | 一致 | 已修驗證 |  |
| C261 | shape ident=segMap.id（有）否則 label | 3751,3760 | segment身分 | 推定偏離 | 已知未修 | 相鄰同palette異segment靠segMap區分 |
| C262 | shape flood stack int 索引 N>2^31 溢位 | 3752-3762 | — | 一致 | 本輪已修 | validImage 無像素上限；audit7 flood stack 改 size_t（assemble+flatten 兩處） |
| C263 | segPalette 由 segMap.segs paletteIndex 組 | 3767-3768 | — | 一致 | 已修驗證 |  |
| C264 | buildChains(label,W,H,pixelShapeId,segId) | 3769-3770 | BoundaryTracer | 推定偏離 | 已知未修 | 他域 |
| C265 | smoothAllChains 用 stSmooth、fitChain 用原 st | 3778-3790 | advanced只覆寫smooth參數 | 一致 | 已修驗證 | bezier參數不變 |
| C266 | smooth 後 trigger3,-2,finalize、取消檢查 | 3782-3783 | PROGRESS CSM | 一致 | 已修驗證 |  |
| C267 | fit task6/module10 trigger-1,0、每4 chain ratio | 3784-3789 | PROGRESS BZF | 一致 | 已修驗證 | ci&3==0 |
| C268 | fit 取消逐 chain 檢查回100 | 3787 | 取消語意 | 一致 | 已修驗證 | paths未組、regionCount0 |
| C269 | fit 後 trigger2,3,-2,phase=assemble,finalize | 3791-3792 | PROGRESS | 一致 | 已修驗證 |  |
| C270 | 逐 shape 掃描序收集 compRight正向/compLeft反向 uses | 3796-3801 | 逐shape邊鏈 | 一致 | 已修驗證 | O(shapes×chains)效能 |
| C271 | shape palette idx 越界/uses空 跳過不建path | 3797,3802 | numShapes含空region證據 | 證據不足 | 已知未修 | regionCount=paths數將少計；建議 regionCount 用 shapeLabel.size() 或坐實空region扣除；numShapes=region數扣空region（segment-identity §7.5）；uses空視空region，palette越界跳過仍少計，證據未全坐實保留 |
| C272 | ColorPath color/shapeId/label/pixelCount 賦值 | 3804-3805 | audit5逐shape | 一致 | 已修驗證 | background預設false |
| C273 | useStart/useEnd reversed 取 pts back/front | 3806-3813 | 邊鏈方向 | 一致 | 已修驗證 | pts空時 front/back UB 契約 |
| C274 | closed sp.start 三元兩支皆 fitStart 死分支 | 3818-3820 | — | 一致 | 本輪已修 | 結果正確；建議簡化避免誤讀 reversed 起點；audit7 刪死三元 |
| C275 | 串鏈 segs 依 reversed reversedSegs 否則原segs | 3826-3828 | 共享邊 | 一致 | 已修驗證 |  |
| C276 | closed chain 串一條即 break | 3830 | 閉環 | 一致 | 已修驗證 |  |
| C277 | curEnd 距 sp.start<0.01 break 閉合 | 3831 | 節點吻合容差推定 | 推定偏離 | 已知未修 |  |
| C278 | 下一鏈候選起點距curEnd≤0.01 | 3855-3857 | 節點吻合 | 推定偏離 | 已知未修 |  |
| C279 | 方向向量取距端點≥3px 的點（k 搜尋） | 3836-3850 | — | 推定偏離 | 已知未修 | 自創 |
| C280 | 候選方向同≥3px規則 | 3859-3872 | — | 推定偏離 | 已知未修 |  |
| C281 | 右轉 score=cross·2+dot 取最大、tie先出現 | 3873-3876 | 內部在右繞行 | 推定偏離 | 已知未修 | 權重2自創 |
| C282 | next<0 break 開路徑仍輸出 | 3878-3879 | 原版region環閉合 | 證據不足 | 已知未修 | writer隱含閉合 |
| C283 | nodeCount+=segs數、subs非空才入cp | 3882-3885 | numCurves語意 | 證據不足 | 已知未修 | 段數非節點數 |
| C284 | cp.subs非空才入paths | 3887 | 空region | 證據不足 | 已知未修 | 同上 regionCount少計；同 C271 |
| C285 | backgroundCandidate 邊框最多shape、門檻>(W+H)/2整數除 | 3890-3899 | 原版無自動候選 | 推定偏離 | 已知未修 | 產品擴充明示 |
| C286 | borderCount 角落雙計、H=1/W=1 全邊雙計 | 3893-3894 | — | 一致 | 本輪已修 | audit2/3已載；小圖偏向角落；audit7 邊框每像素只計一次 |
| C287 | regionCount=paths.size() | 3900 | numShapes=region數 | 證據不足 | 已知未修 | 跳過shape時少計（見上）；同 C271；solid 8x8/1x1 實測 region=1 |
| C288 | assemble 結尾 report100 done | 3901 | 進度 | 一致 | 已修驗證 |  |
| C289 | validImage W/H>0且pixels恰等W·H | 3904-3906 | load失敗回1 | 推定偏離 | 已知未修 | 多像素拒絕 |
| C290 | sanitize colors夾1..24 | 3911 | palette上限24 | 一致 | 已修驗證 |  |
| C291 | sanitize contourSmoothness夾1..12 | 3913 | DLL外推 | 推定偏離 | 已知未修 | 明示 |
| C292 | sanitize cornerDeg夾0..180 NaN→100 | 3914 | — | 一致 | 已修驗證 |  |
| C293 | sanitize minArea≥0 無上限 | 3915 | minPixels語意 | 一致 | 本輪已修 | 極大值 enforceMin 全合併；建議夾N或上限；audit7 minArea 夾上限 1e9 |
| C294 | sanitize cost/lambda/prior/stat 有限性+下限 | 3916-3922 | 參數範圍 | 一致 | 已修驗證 | lambdaInitial下限1e-12 |
| C295 | sanitize segIter夾0..10000/bezIter0..1000/noise0..3/minPx≥0 | 3923-3926 | — | 推定偏離 | 已知未修 | 防護夾制 |
| C296 | sanitize prior/len三phase≥0有限、cgMaxIter夾0..100000 | 3927-3931 | — | 一致 | 已修驗證 |  |
| C297 | sanitize 未處理 cgRestart=0（CG iter%restart除零） | 3908-3934 | residual §1.5 restart0除零無防護 | 一致 | 已修驗證 | 建議夾≥1；preset不觸發；audit6 後已夾 cgRestart≥1，本輪複核 |
| C298 | sanitize 未處理 cgMinIter/cgKnockOut負值、cgRel/Abs/MinEps NaN/負 | 3908-3934 | CG停止判定 | 一致 | 本輪已修 | 建議有限性+下限；cgMinIter/cgKnockOut 已夾；audit7 補 cgRelTol/cgAbsTol/cgMinEps 有限下限 |
| C299 | sanitize 未處理 lengthPenalty scalar NaN（prior scalar有） | 3920 | 相容欄位 | 一致 | 本輪已修 | 目前引擎不讀scalar length，影響低；audit7 lengthPenalty scalar 有限下限 |
| C300 | sanitize 未處理 sizePenaltyWeight/Power NaN、numIterBtwnRenum≤0 | 3908-3934 | preset 0/1/1or5 | 一致 | 本輪已修 | renum週期0可能除模；建議夾制；audit7 sizePenaltyWeight/Power 有限、numIterBtwnRenum≥1（使用處原已有 >0 防護） |
| C301 | sanitize 未處理 measurement/priorTypes任意值、puncture門檻NaN | 3908-3934 | preset值域 | 一致 | 本輪已修 | 建議白名單/有限性；measurement/priorTypes 使用處已白名單跳過 phase（engine.cpp smooth 迴圈）；audit7 補 puncture 門檻有限下限 |
| C302 | sanitize 未處理 paletteMode/flattenMode越界（靜默走預設分支） | 3908-3934 | mode語意 | 一致 | 已修驗證 | flatten越界回原圖、paletteMode非2走auto/fixed；audit6 後已夾 paletteMode[-1,2]/flattenMode[0,2]，本輪複核 |
| C303 | sanitize fixedPalette截256 | 3933 | costCache乘積防護 | 推定偏離 | 已知未修 |  |
| C304 | findPalettes minK夾2..24、maxK夾minK..24 | 3940-3941 | 原版不clamp | 推定偏離 | 已知未修 | 明示 |
| C305 | findPalettes cache全valid回傳不重找（2,12需recommendedValid） | 3942-3947 | audit5 palette | 一致 | 已修驗證 |  |
| C306 | findPalettes 無validImage檢查（空/短pixels進median/edge/search） | 3937-3963 | vectorize有檢查 | 一致 | 已修驗證 | 嚴重：建議入口 validImage 回空結果；cache命中先回掩蓋；audit6 後已加 validImage 入口，本輪 harness 實測空結果 |
| C307 | findPalettes g_progress 手動還原非RAII、例外懸空 | 3953-3960 | assemble/vectorize RAII | 一致 | 本輪已修 | 建議 RAII guard；audit7 g_progress RAII guard |
| C308 | findPalettes flatten→median(noiseOrder≤3)→edge→search順序 | 3954-3959 | 管線序 | 一致 | 已修驗證 | preprocess閘門 |
| C309 | findPalettes tracker task4/kLo/kHi/finalize、cache寫回 | 3948-3962 | PROGRESS palette | 一致 | 已修驗證 |  |
| C310 | vectorize 無效圖回r(width/height)不報progress100 | 3968-3978 | load失敗 | 一致 | 本輪已修 | 呼叫端進度可能停滯；建議 report100或錯誤碼；audit7 無效圖報 progress 100，harness 實測 |
| C311 | vectorize palette task4 trigger-1 module0、取消回100 | 3979-3981 | PROGRESS | 一致 | 已修驗證 |  |
| C312 | vectorize flatten→median≤3→edge | 3983-3987 | 管線序 | 一致 | 已修驗證 |  |
| C313 | flexible判定 fixed空且paletteMode==2 | 3988 | palette mode13 | 一致 | 已修驗證 |  |
| C314 | fixedPalette非空直接用不重找 | 3989-3990 | audit3 | 一致 | 已修驗證 |  |
| C315 | flexible佔位palette黑、分割後生成 | 3991-3992 | generatePaletteFromSegments | 一致 | 已修驗證 |  |
| C316 | autoColors findPaletteAuto、autoMode2且paletteMode<0轉flexible | 3993-3997 | 決策樹13 | 一致 | 已修驗證 |  |
| C317 | 非auto findPalette colors夾1..24 | 3999-4000 | 上限24 | 一致 | 已修驗證 |  |
| C318 | palette後finalize、取消檢查（labels未填） | 4001-4002 | 取消語意 | 證據不足 | 已知未修 | 與後段取消labels不一致 |
| C319 | segmentation task3 trigger-1/2,ratio0/3 | 4004-4006 | PROGRESS segment | 一致 | 已修驗證 |  |
| C320 | segmentPixels→AA trigger-1/4→subPixelMerge | 4007-4010 | SubPixel排程 | 一致 | 已修驗證 |  |
| C321 | flexible generatePalette 段id升冪、total0跳過 | 4018-4020 | dll L66269 | 一致 | 已修驗證 |  |
| C322 | flexible量化 q=(int)(float)(v·255+0.5)夾0..255 | 4021-4024 | tryAddColorToMap | 一致 | 已修驗證 | 負值截斷向零後夾 |
| C323 | flexible去重key ARGB、回填paletteIndex | 4026-4033 | 同上 | 一致 | 已修驗證 |  |
| C324 | flexible gen非空才換palette、cluster推定不跑 | 4035 | Shared+16未坐實 | 推定偏離 | 已知未修 | 明示 |
| C325 | 非flexible fixed:snap→cluster→snap；非fixed:cluster→snap | 4036-4040 | segment-identity §1分支表 | 一致 | 已修驗證 |  |
| C326 | label由seg paletteIndex填、sid越界留-1 | 4041-4046 | flattenTo前置 | 一致 | 已修驗證 | paletteIndex本身未驗範圍 |
| C327 | flatten 4連通同label切元件、掃描序新id | 4052-4076 | flattenTo renumber | 一致 | 已修驗證 |  |
| C328 | flatten r.palette[label[i]] 無範圍檢查 | 4060 | label應< palette.size() | 一致 | 本輪已修 | paletteIndex異常即OOB；建議檢查留-1；audit7 flatten palette 索引防護 |
| C329 | flatten flat.segs total/paletteIndex/colorF賦值 | 4058-4060 | 段統計 | 一致 | 已修驗證 | 其餘SegInfo預設 |
| C330 | seg後trigger-1/6,-2/6,finalize、取消填labels回100 | 4079-4080 | PROGRESS | 一致 | 已修驗證 |  |
| C331 | vectorizeFromLabels label越界正規化-1 | 4087-4088 | audit5防護 | 一致 | 已修驗證 | palette空全-1 |
| C332 | vectorizeFromLabels 無效/空palette/labels長度不符回r不報progress | 4091-4094 | — | 一致 | 本輪已修 | 同vectorize進度問題；audit7 同 C310，harness 實測 |
| C333 | vectorizeFromLabels flatten/median後assemble segMap=null | 4095-4098 | 編輯重建 | 推定偏離 | 已知未修 | shape=label component |

### F writer

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C334 | sanitizeCoord NaN→0、夾±1e15 | 4114-4116 | audit4防護 | 一致 | 已修驗證 | Inf夾限 |
| C335 | fixDecimal 逗號轉點 | 4120-4123 | dxflib同作法 | 一致 | 已修驗證 | locale防護 |
| C336 | imSizeOf 只取start/seg.p最大值不含控制點 | 4125-4135 | computeImAndPtSizes節點陣列 | 一致 | 已修驗證 |  |
| C337 | imSizeOf 非有限忽略、夾1e9、floor(max+0.5) | 4130-4138 | max+0.5截斷 | 一致 | 已修驗證 |  |
| C338 | imSizeOf 下限影像W/H、負尺寸下限0 | 4139-4142 | 透明樣本viewBox | 推定偏離 | 已知未修 | 補償透明區無path |
| C339 | subPathSignedArea shoelace 0.5Σ、貝茲取樣1/4,1/2,3/4,1 | 4150-4169 | 外框正/洞負定向 | 推定偏離 | 已知未修 | 取樣近似符號 |
| C340 | pointInSubPath ray casting 取樣多邊形 | 4173-4195 | 洞歸屬 | 推定偏離 | 已知未修 | probe在邊界上判定不穩 |
| C341 | regionCountOf 死碼 maybe_unused | 4200-4209 | audit5保留 | 一致 | 本輪已修 | 編譯警告已抑制；audit7 移除 regionCountOf 死碼 |
| C342 | countShapes=paths.size()含隱藏 | 4213-4215 | numShapes | 證據不足 | 已知未修 | assemble跳過shape時少計（同E）；同 C271/C287 |
| C343 | splitRegions compound=cake1或2 | 4223 | useCompoundPaths | 一致 | 已修驗證 | cake其他值視0 |
| C344 | splitRegions 面積>0或=0 為region、洞<0待歸屬 | 4227-4232 | 逐region拆分 | 一致 | 已修驗證 | 零面積outerIdx=-1 |
| C345 | splitRegions 全洞逐子路徑保留 | 4234-4237 | 防護不丟棄 | 推定偏離 | 已知未修 |  |
| C346 | splitRegions cake0只輸出外框洞靠覆蓋 | 4238 | cake0行為 | 一致 | 已修驗證 | 實跑SVG0一path無洞 |
| C347 | splitRegions 洞歸包含它的最小外框 | 4239-4251 | compound清單 | 一致 | 已修驗證 | probe=洞start |
| C348 | splitRegions 孤兒洞自成region填實 | 4252 | 原版negative children歸父 | 一致 | 本輪已修 | 外框零面積/洞觸邊時洞變實心；建議probe取洞內點或面積絕對值歸屬；audit7 多探針（start/段終點/質心）歸屬；觸邊洞合成測試由2 path變1 path；零面積外框仍自成 region 保留 |
| C349 | buildGroups subs空跳過、alpha≤thresh整組排除 | 4261-4263 | writeW include在startGroup前 | 一致 | 已修驗證 |  |
| C350 | buildGroups cake≠2隱藏region完全跳過 | 4265-4266 | isShapeVisible | 一致 | 已修驗證 |  |
| C351 | buildGroups cake2依色首次出現序分組、組內序保留 | 4271-4284 | groupRegionsByColor | 一致 | 已修驗證 | map key RGBA |
| C352 | buildGroups cake≠2逐region一group | 4285-4287 | writeW序 | 一致 | 已修驗證 |  |
| C353 | f2 %.2f+sanitize+fixDecimal | 4290-4292 | 座標fixed2 | 一致 | 已修驗證 | -0.00照printf |
| C354 | rgb3 %.3f float乘0.0039215689f | 4293-4296 | RGB precision3 | 一致 | 已修驗證 |  |
| C355 | rgbSig %.3g PDF首region有效數字 | 4297-4300 | fixed黏性怪癖 | 一致 | 已修驗證 | 實跑1 0 0 |
| C356 | hexRgb #%02x小寫 | 4301-4303 | SVG hex | 一致 | 已修驗證 |  |
| C357 | NL=CRLF全格式 | 4304 | 文字模式CRLF | 一致 | 已修驗證 | 樣本CRLF |
| C358 | SVG XML1.0/DTD1.1檔頭逐字 | 4314-4317 | 官方樣本 | 一致 | 已修驗證 | 實跑比對 |
| C359 | SVG width/height pt、viewBox im、version/xmlns | 4318-4320 | 樣本298pt/268pt | 一致 | 已修驗證 | dpi72 pt=im |
| C360 | SVG cake2 <g id=#rrggbbaa>、空群組留<g></g> | 4322-4346 | audit4 D#24 | 一致 | 已修驗證 | 實跑隱藏組空g |
| C361 | SVG alpha門檻>10（buildGroups10） | 4321 | include門檻 | 一致 | 已修驗證 | alpha5排除實跑 |
| C362 | SVG fill hex、stroking0加stroke+0.09375 | 4330-4332 | shapeStrokingMode | 一致 | 已修驗證 |  |
| C363 | SVG opacity alpha>250字面1.00否則%0.2f alpha/255 | 4333-4336 | opacity證據 | 一致 | 已修驗證 |  |
| C364 | SVG path M/L/C單一Z、子路徑多M | 4337-4345 | 樣本 | 一致 | 已修驗證 |  |
| C365 | EPS PS-Adobe-3.0 EPSF-3.0/LanguageLevel3/BoundingBox/EndComments | 4357-4369 | 樣本 | 一致 | 已修驗證 |  |
| C366 | EPS CreationDate ctime日空白補齊去尾換行 | 4360-4367 | _ctime64 D#50 | 一致 | 已修驗證 | 實跑Fri Jan  1 |
| C367 | EPS compat0縮寫定義mt/ct/lt/np/cp/sc/er/lw | 4370-4379 | epsCompatibilityMode | 一致 | 已修驗證 |  |
| C368 | EPS X=x·imW/imW恆等、imW0回x死算式 | 4380 | x'=ptW·x/imW dpi72 | 一致 | 本輪已修 | 結果正確；建議X=x並註明dpi72；audit7 X=x 刪死算式 |
| C369 | EPS Y=imH-y翻轉 | 4381 | 座標變換 | 一致 | 已修驗證 |  |
| C370 | EPS alpha門檻>50、忽略alpha值 | 4387 | include門檻 | 一致 | 已修驗證 |  |
| C371 | EPS cake2合併單path、首visible才newpath、空組closepath+色+fill無newpath | 4388-4418 | D#24 | 一致 | 已修驗證 | 實跑第二組無newpath |
| C372 | EPS 非合併逐region closepath/rgb3/setrgbcolor/fill或描邊串 | 4402-4410 | EpsWriter | 一致 | 已修驗證 | 0.09375 |
| C373 | EPS %%EOF結尾 | 4420 | 樣本缺EOF疑舊版 | 證據不足 | 已知未修 | 現行證據寫EOF |
| C374 | PDF %PDF-1.4+二進位註解 | 4448-4449 | 樣本 | 一致 | 已修驗證 |  |
| C375 | PDF內容首行0.09375 w | 4432 | 線寬 | 一致 | 已修驗證 |  |
| C376 | PDF alpha門檻>10、curAlpha初255僅變更輸出/Vmt gs | 4436-4453 | startRegion | 一致 | 已修驗證 |  |
| C377 | PDF首visible region rgbSig其後rgb3、RG+rg雙寫 | 4442-4446 | fixed黏性 | 一致 | 已修驗證 | 空組不耗首色 |
| C378 | PDF m/l/c無h、Y翻轉 | 4454-4463 | 樣本 | 一致 | 已修驗證 |  |
| C379 | PDF cake2合併f/b、空組僅f/b、非合併逐region f/b | 4464-4467 | D#24 | 一致 | 已修驗證 | 實跑cake2 f f |
| C380 | PDF usedAlpha去重遞增序 | 4468 | finalize掃0..255 | 一致 | 已修驗證 |  |
| C381 | PDF物件序5,6,4,3,1,7,8,2 | 4470-4495 | finalize序 | 一致 | 已修驗證 |  |
| C382 | PDF Length=content.size()正確值 | 4480 | 原版tellp少1 bug不照抄 | 推定偏離 | 已知未修 | 明示偏離 |
| C383 | PDF MediaBox im、ProcSet/ExtGState8/Contents5 | 4481-4483 | 物件4 | 一致 | 已修驗證 |  |
| C384 | PDF Pages/Kids/Count1、Catalog/Pages3 | 4484-4485 | 物件3/1 | 一致 | 已修驗證 |  |
| C385 | PDF物件7 ExtGState OPM1、/R7不用、>>endobj同行 | 4486 | 怪癖照抄 | 一致 | 已修驗證 |  |
| C386 | PDF物件8 /Vmt CA/ca %.3f alpha/255 | 4487-4494 | ExtGState字典 | 一致 | 已修驗證 | double與float256值同 |
| C387 | PDF Producer自家字串 | 4495 | 不冒用原廠 | 推定偏離 | 已知未修 | 明示 |
| C388 | PDF xref0 9、offset寬10、Size9正確值 | 4496-4508 | 原版Size寫死10不照抄 | 推定偏離 | 已知未修 | 明示 |
| C389 | AI檔頭Creator自家/For/Title/CreationDate空/BoundingBox/HiRes f2 | 4525-4532 | 樣本逐行 | 一致 | 已修驗證 | Creator明示偏離 |
| C390 | AI DocumentProcessColors/Fonts/NeededResources四行 | 4533-4537 | 樣本 | 一致 | 已修驗證 |  |
| C391 | AI FileFormat3/ColorUsage/ImageSettings/Preview/ArtSize/Ruler/ArtFlags/Target800/NumLayers1/OpenView7 | 4538-4547 | 樣本 | 一致 | 已修驗證 |  |
| C392 | AI PageOrigin/PaperRect缺空格/Margin/GridSettings | 4548-4551 | 怪癖照抄 | 一致 | 已修驗證 | 0 0298形式 |
| C393 | AI Prolog/Setup initialize四行序 | 4552-4562 | 樣本 | 一致 | 已修驗證 |  |
| C394 | AI BeginLayer/Lb/Ln/10.43M/0.09375w/[]0.0000d | 4563-4568 | 樣本 | 一致 | 已修驗證 |  |
| C395 | AI alpha門檻>50忽略alpha | 4570 | include門檻 | 一致 | 已修驗證 |  |
| C396 | AI cake2 u/U包裹、空組僅u/U | 4571,4593 | D#24 | 一致 | 已修驗證 |  |
| C397 | AI Xa填色、stroking0加XA | 4574-4575 | AiWriter | 一致 | 已修驗證 | rgb3 |
| C398 | AI compound subs>1 u/*u…*U/U、子路徑間先fillOp | 4576-4590 | flag=2證據 | 一致 | 已修驗證 | 實跑cake1 fill兩次 |
| C399 | AI m/L/雙空格C、Y翻轉 | 4582-4587 | 樣本 | 一致 | 已修驗證 |  |
| C400 | AI LB/EndLayer/PageTrailer/showpage/Trailer/terminate×4/EOF | 4595-4603 | 樣本 | 一致 | 已修驗證 |  |
| C401 | DXF TX=x/72、TY=(imH-y)/72 sanitize | 4610-4611 | 座標公式dpi72 | 一致 | 已修驗證 | imH0同式D#98 |
| C402 | DXF pair code寬3右對齊+CRLF | 4613-4617 | dxflib格式 | 一致 | 已修驗證 |  |
| C403 | DXF real %.16lf去尾零留一位、-0.0→0.0、逗號轉點 | 4618-4627 | dxflib格式 | 一致 | 已修驗證 |  |
| C404 | DXF handle起0x10大寫hex遞增、預分配物件低號 | 4628-4655 | 樣本handle序 | 證據不足 | 已知未修 | 實跑VPORT表25 vs樣本8；唯一性成立 |
| C405 | DXF numShapes=countShapes、padWidth位數、shape<N>補零 | 4636-4642 | writeDXF | 一致 | 已修驗證 | 8→shape0,13→shape00 |
| C406 | DXF cake2 layer color#rrggbbaa逐palette不去重、palette空無層 | 4647-4652 | D#107/#108 | 一致 | 已修驗證 | 實跑含alpha5層 |
| C407 | DXF 999自家字串、HEADER AC1015/HANDSEED FFFF/INSUNITS4/DIMEXE1.25/TEXTSTYLE/LIMMIN | 4657-4665 | 樣本 | 一致 | 已修驗證 | 999明示偏離 |
| C408 | DXF VPORT表欄位值（286.3055…/148.5/297/1.92798…等） | 4668-4684 | 樣本 | 一致 | 已修驗證 |  |
| C409 | DXF LTYPE 25種名稱/描述/圖案/total=Σ|pat| | 4686-4718 | 樣本 | 一致 | 已修驗證 |  |
| C410 | DXF LAYER 0層ACI250、其餘62=7/370=100/CONTINUOUS/390F | 4720-4730 | 樣本 | 一致 | 已修驗證 |  |
| C411 | DXF STYLE Standard 40/41=.75/42=2.5/txt | 4732-4739 | 樣本 | 一致 | 已修驗證 |  |
| C412 | DXF VIEW/UCS空表70=0 | 4741-4746 | 樣本 | 一致 | 已修驗證 |  |
| C413 | DXF APPID ACAD | 4748-4753 | 樣本 | 一致 | 已修驗證 |  |
| C414 | DXF DIMSTYLE欄位值組 | 4755-4765 | 樣本 | 一致 | 已修驗證 | 143=0.03937007874016 |
| C415 | DXF BLOCK_RECORD三名340→LAYOUT | 4767-4774 | 樣本 | 一致 | 已修驗證 | 表70=1但三記錄照樣本 |
| C416 | DXF BLOCKS三空block、i=1加67=1 | 4777-4790 | 樣本 | 一致 | 已修驗證 |  |
| C417 | DXF LINE欄位序8/62=256/370=-1/6=BYLAYER/10..31 | 4795-4802 | 樣本 | 一致 | 已修驗證 |  |
| C418 | DXF SPLINE 70=8/71=3/72=8/73=4/74=0 knots0×4,1×4 control4 | 4803-4812 | 樣本 | 一致 | 已修驗證 | 屬性在100前照證據 |
| C419 | DXF flatThresh mode2=0.0005其餘0.002 | 4813 | dxf_mode門檻 | 一致 | 已修驗證 | mode非1/2走SPLINE |
| C420 | DXF regionOrdinal逐visible遞增、隱藏不耗號、cake2用color層 | 4814-4820 | writeW序 | 一致 | 已修驗證 |  |
| C421 | DXF攤平30取樣t=i/29、二階差累積>thresh標i-1、keep首尾29 | 4826-4842 | 攤平法證據 | 一致 | 已修驗證 | D#121 |
| C422 | DXF不補closing LINE | 4845 | D#124 | 一致 | 已修驗證 |  |
| C423 | DXF OBJECTS root dict六項/emptyDict/plotStyle/placeholder/mline/plot/layout dict | 4850-4878 | 樣本 | 一致 | 已修驗證 |  |
| C424 | DXF MLINESTYLE 51/52=90、49=±0.5 | 4870-4876 | 樣本 | 一致 | 已修驗證 |  |
| C425 | DXF LAYOUT三組序Layout1/Model/Layout2欄位/plot值/extMinMax | 4880-4915 | 樣本 | 一致 | 已修驗證 | pc3路徑字串照樣本 |
| C426 | DXF DICTIONARYVAR DIMASSOC=1/HIDETEXT=2序 | 4916-4924 | 樣本 | 一致 | 已修驗證 | hDictVar[1]/[0]對應 |
| C427 | DXF ENDSEC/EOF結尾 | 4925-4926 | 樣本 | 一致 | 已修驗證 |  |
| C428 | saveTextFile binary開檔失敗err、寫後flush/close檢查 | 4967-4976 | E-SAVE語意 | 一致 | 已修驗證 | 不覆寫來源檢查在GUI層 |

### G 本輪新增驗證

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C429 | preset 9組逐欄比對 presets_raw（scalar+phase+CG）531欄 | harness | presets_raw.json | 一致 | 本輪新增 | 531/531 相等，0 不符 |
| C430 | classify 決策樹53門檻與 dll.c classifyImageType 前53比較逐序逐值 | script | dll.c L11867起 | 一致 | 本輪新增 | 順序/值全等（後續為 classifyPaletteMode） |
| C431 | cluster ref 有效色來源複核 | 3268-3344 | computeInteriorCost L66463/getColorFRef | 一致 | 複核反駁 | paletteIndex≥0→palette色，否則colorF；eff正確 |
| C432 | cluster 死段等價性 | 3325-3344 | clusterColors L79327 | 一致 | 本輪新增 | interior0成本0<門檻-0.1不成立，永不複製 |
| C433 | bezier final=0 factor 等價性 | 3200-3210 | mergeAndSwapLoop公式 | 一致 | 複核反駁 | exp(log(0)/..)=0 照公式 |
| C434 | solid 8x8 全圖 region/path/node | harness | — | 一致 | 本輪新增 | paths=1 region=1 nodes=5 |
| C435 | 1x1 單像素 region/path/node | harness | — | 一致 | 本輪新增 | paths=1 region=1 nodes=3 |
| C436 | sanitize NaN/負值全欄位 vectorize 不崩 | harness | — | 一致 | 本輪新增 | cg容差/length/size/puncture/rise NaN+minArea極大，正常輸出 |
| C437 | 無效圖 vectorize/vectorizeFromLabels/findPalettes | harness | — | 一致 | 本輪新增 | progress=100/100/空結果 |
| C438 | 孤兒洞觸邊多探針歸屬 | splitRegions | negative children歸父 | 一致 | 本輪新增 | 合成觸邊洞 cake1 由2 path變1 path |
| C439 | 官方Samples修正前後SVG逐字相同 | CLI | 官方Samples | 一致 | 本輪新增 | 225/407/2087/245 不變，4/4 SVG identical |
| C440 | ASAN+UBSAN Sample+harness | CLI | — | 一致 | 本輪新增 | Blending Small 225節點 exit0，harness exit0 |

## 結論

- audit6 三十項錯誤清單：已修 22 項、複核反駁 2 項（cluster ref 色、final=0 factor，均有絕對證據/公式等價證明）、保留證據不足 6 項（regionCount 少計群、pixels>N 契約、transparency 空圖）。
- 核心尾段公式/分支/界限與證據一致處維持；推定偏離（抽稀 node 集合、cluster boundaryCost 近似、backgroundCandidate、PDF Length/Producer 等明示偏離、preset 未暴露欄位）不擬合，見 core-gap-inventory.md。
- 修正不改變官方 Samples 輸出（節點與 SVG 逐字相同），ASAN/UBSAN 通過。

