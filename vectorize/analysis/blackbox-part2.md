# 黑箱深挖 Part 2：WeightsFinder QP + BezierFitter stat/potential

來源：`engine_project.dll.c`（122,557 行 Hex-Rays 偽C）+ `engine_project.dll` 本體
`objdump -d -M intel` 反組譯交叉驗證（.rdata 常數以檔案偏移讀出數值）。
每項標【確定】（偽C定義與反組譯常數/呼叫圖一致）/【推定】/【查不到】，附行號與函式位址。
公式皆以自己的話重述結構，不複製程式碼。

函式位址速查（偽C marker = 反組譯起點，已核對）：
WeightsFinder：updateNeighbors 0x36C9BE8B0、setupQP 0x36C9BE9C0、solveQP 0x36C9BED90、
computePixelF 0x36C9BF790、getHeaviestSegmentId 0x36C9BFC60、getColorF 0x36C9BE6C0、clear 約 0x36C9C01C0。
BezierFitter：ctor 0x36C9517C0、initializeFragments 0x36C953430、computeDataAndTime 0x36C953620、
getStateVariable 0x36C953DF0、setStateVariable 0x36C954080、findPotential 0x36C9554D0、
findNumericalGradient 0x36C955E70、findHessianAndGradient 0x36C9561B0、fitBezierCurve 0x36C9565C0、
fitBezierCurves 0x36C956DE0、computeSelfCost 0x36C957260、computeDislikeOf 0x36C9572C0、
computeMergeMetric 0x36C957420、considerMergeAndSwap 0x36C957530、mergeAndSwapLoop 0x36C957790、
selectKeepers 0x36C957930。sla::BezierCurve<double,2,3>::fitDataFixedEnds 0x36C9CE6A0、
<2,2> 版 0x36C9CD2A0。BLAS 走匯入 dgemm_/dgemv_/dgesv_ 的封裝（0x36C9C1BB0/0x36C9C1B00）【反組譯呼叫圖】。

---

## 1. WeightsFinder::computePixelF（行 95439–95709）

### 1.1 鄰居集合【確定】
先呼叫 updateNeighbors（行 94425–94515）：中心像素的 segment/palette id 放第一位，
再掃 8 鄰居（或旗標開啟時 24 鄰居，neighbors8/24 表），收集相異且 >=0 的 id，上限 9 個。
id 經 paletteOrIdOfWithReplace（行 94346）轉換：先套 replace 映射，再依模式
（this+272：0=segment id 本身、1=segment 的 palette 索引、2=另一陣列的欄位）輸出。
顏色由 getColorF（行 94302）取得：模式旗標 this+277 開時讀 palette 顏色陣列（步長 16B float4），
否則讀 SubPixelSegmentation 的 segment 顏色。目標像素顏色為 RGBA 位元組 /255（常數 0.0039215689，
.rdata 0x36C9F871C 的 float）【偽C+反組譯常數】，故顏色空間為 0..1。

### 1.2 三個分支【確定】
設鄰居數 n（this+56）、ids 在 this+60、權重 w 在 this+96（double[9]）。

- n<=1：回傳 F = ids[0] 的顏色（float4），可選輸出權重指標寫 1.0。w 陣列不寫。
- n==2：解析解（見 1.4），用 RGBA 四維。
- n>=3：setupQP + solveQP，只用 RGB 三維；F 的 alpha 直接沿用目標像素 alpha。

回傳值 F 不是權重向量，而是重建顏色 float4（寫入呼叫者緩衝並回傳其指標）；
權重留在 this+96，可選輸出指標只回 w[0]（中心 id 的權重）。
呼叫端 SubPixelSegmentation::computePixelCost（行 66757 起）證實用途：
cost = |像素 - F|^2（四維）+ 對 w[0] 不足的懲罰項（兩個 self_weight 參數）【呼叫圖】。

### 1.3 QP 形式【確定】
setupQP（行 94517–94722）組：
- C：n×3 顏色矩陣（this+280，double，列步長 3），每列一鄰居 RGB。
- A = C·C^T + 0.01·I（n×n，this+496，列步長 9；dgemm "N","T" 後對角逐一加 0.01，
  .rdata 0x36C9F8700 = 0.01【反組譯常數】），再原地 Cholesky 分解（失敗 assert
  "Cholesky decomposition of A failed."）。
solveQP（行 94724–95437）先算 b = C·p（p=目標 RGB，dgemv 轉置），
等價於解：minimize  (1/2) w^T A w - b^T w
即 minimize  (1/2)|C^T w - p|^2 + 0.005|w|^2（常數項略），
約束：sum(w) = 1（等式）、w_i >= 0（不等式）。
正則 0.01 在 0..1 顏色尺度下不可忽略：偏好權重分散、抑制單一鄰居獨佔。

### 1.4 n==2 解析解與 QP 等價【確定】
d = c1-c0（四維含 alpha），t_raw = (p-c0)·d/|d|^2，
t = t_raw + (1-2 t_raw)·0.01/(|d|^2+0.02)，clamp 到 [0,1]，w=(1-t, t)，F=c0+t·d。
代數上等於同一 QP（A=CC^T+0.01I、sum=1）在二變數時的閉式解
t=(d·(p-c0)+0.01)/(|d|^2+0.02)；常數 0.01/0.02/0.5 皆在 .rdata
（0x36C9F8700/0x36C9F8720 附近/0x36C9F8728）【反組譯常數】。
|d|^2<=0（兩色相同）時 w=(0.5,0.5)、F=c0。注意此分支含 alpha，與 n>=3 只用 RGB 不一致（原版如此）。

### 1.5 solveQP 解法：主動集（只加不刪）【確定】
不是投影梯度。每輪以等式約束集合 E（第一列恆為全 1 即 sum=1，其後每列一個單位向量 e_i 表示 w_i=0）
解 KKT 系統：
1. X = A^{-1} E^T（用 setupQP 的 Cholesky 前代/回代逐欄解，this+1864）。
2. S = E·X（dgemm，this+2512），rhs = X^T b - (1,0,...,0)（this+3376，首元減 1 對應 sum=1）。
3. S 原地 Cholesky（失敗 assert "Cholesky decomposition of S_neg failed."，故內部變數名 S_neg），解乘子 lambda。
4. w = A^{-1}(b - E^T lambda)（先 dgemv 算 b-E^T lambda，再 Cholesky 三角解原地覆寫 w）。
5. 找未啟用約束中最小的 w_i；若 min w_i < -0.0001（.rdata 0x36C9F8710 = -0.0001，
   反組譯在 0x36C9BF572 movsd 載入後 comisd 比較【反組譯常數】），
   把該 i 加入主動集（E 寫入 1.0、標記 byte、統計計數 this+8 加一），回到步驟 1 全量重算。
   每輪只加最負的一個，永不移除；主動約束數上限 n-1（加入前 assert，行 95316 附近）。
6. 終止後 F = C^T w = sum_i w_i c_i（dgemv，覆寫 this+3464 的目標色前三維）。
容差 -1e-4 表示允許 w_i 落在 [-1e-4, 0) 不處理，且終止後不 clamp、不重新正規化，
F 直接用含微小負權重的 w 計算。無迭代上限常數，靠主動集單調增加保證至多 n-1 輪。

### 1.6 疑似原版 bug：E 矩陣不逐像素清零【推定，證據強】
E（this+1216，9×9 double）只在 clear() 以 memset 648B 清零並寫第一欄全 1
（反組譯 clear 對 +0x4C0/+0x748/+0x9D0 三處 memset 0x288）；
setupQP/computePixelF/solveQP 皆無清 E 的呼叫【反組譯呼叫圖】。
solveQP 加入約束時只寫 E 的單一格 1.0，不清同欄舊值。
因此前一像素留下的 1.0 可能殘留在同一約束欄，使約束變成子集權重和=0 而非單一 w_i=0。
除非呼叫端在每像素前呼叫 clear（已查 computePixelCost 與三處 computePixelF 呼叫點，
行 14406/48705/66757，皆無），否則此為原版行為，復刻時須決定照抄或修正並標明。
同理 ids 快取區 this+3496（clear 寫 -1×9）查不到任何讀寫點【查不到】，疑似未完成的快取。

## 2. getHeaviestSegmentId（行 95711–95749）【確定公式；欄位疑似 bug】
判定：無門檻，純 argmax——在 w[0..count-1] 中找最大權重（嚴格 > 才更新，
故平手取最先出現者），回傳對應 ids[argmax]；count<=1 直接回 ids[0]。
但 count 讀的是 this+3532（反組譯 0x36C9BFC65 mov r8d,[rcx+0xDCC]），不是 computePixelF 寫的 n（this+56）。
全 DLL 反組譯搜尋 +0xDCC：只有 clear 寫 -1 與此處讀取，無其他寫入
（參數表中的 core+3532 是 Segmenter 欄位，與 WeightsFinder 於 core+3920 的 +3532 不同物）【反組譯】。
故依現有證據 count 恆為 -1，此函式實際上永遠回 ids[0]（中心 segment），
呼叫端（行 80508，computePixelCost 後把像素改派給 heaviest）形同不改派。
標【推定原版 bug】：意圖應為讀 n 做 argmax，復刻照抄會得到「永遠中心」，
修正版應讀 this+56；兩者行為差異須在實作中明示選擇。

## 3. BezierFitter

### 3.1 computeDataAndTime（行 3738–4112）【確定】
輸入：曲線控制點（P0=a3[0..1]、P3=a3[6..7]）、contour 編號、起訖索引（訖<起時加 contour 長度繞圈）。
輸出 data[] 與 time[]，回傳內部點數 m = end-start-1（<=0 回 0）：
- data[i]：contour 上 start+1..end-1 的頂點座標（經頂點 id 查表，步長 48B 結構取 xy）；
  旗標 a14 開時把這些頂點標記 byte 設 2。
- time[i]：弦長正規化參數。累積折線長 L_i = |data0-P0| + sum|data_j-data_{j-1}|，
  總長 L = L_last + |P3-data_last|（L==0 時取 1 防除零），time[i]=L_i/L，落在 (0,1)，端點不含。
即 data=待擬合的內部輪廓點、time=其弧長比例參數；此函式本身不算誤差/stat。

### 3.2 fitBezierCurve 本體（行 6238–6653，0x36C9565C0）【確定】
具名存在，非匿名/虛函式。先以輪廓點初始化 P0=point(start)、P1=point(start+1)、
P2=point(end-1)、P3=point(end)，computeDataAndTime 取內部點 m 個，再分流：
- m<=0：回傳誤差 0，控制點維持初始化值。
- m>3：sla::BezierCurve<double,2,3>::fitDataFixedEnds（行 108474 起）最小二乘解 P1,P2（P0,P3 固定）：
  設計矩陣每點兩列，基底 b1=3t(1-t)^2、b2=3t^2(1-t)，右端 data-((1-t)^3 P0+t^3 P3)；
  正規方程 M^T M + 1e-5·I（.rdata 0x36C9E2360 = 1e-5【反組譯常數】）以 dgesv_ 解。
  回傳 sum_i |data_i - B(time_i)|^2（原始 SSE，無除以 m、無開根號）。
- m==3：改用二次曲線 fitDataFixedEnds（行 107613 起，基底 2t(1-t)，同 1e-5 正則）解中間控制點 Q1，
  再經冪基係數轉換升階為三次（getCoefficients/setCoefficients，行 116864/108404）；
  回傳二次擬合的 SSE。
- m==1 或 2：不擬合，P1=0.75P0+0.25P3、P2=0.75P3+0.25P0（.rdata 0x36C9E2380=0.75、
  0x36C9E2388=0.25【反組譯常數】；注意不是 2/3,1/3），
  回傳只算第一個內部點對直線插值 (1-t0)P0+t0P3 的平方距離（m=2 時第二點不計入，原文如此）。

### 3.3 stat 統計量與 stat_thresh 比較【確定】
stat 不是正規化誤差，就是上節的原始 SSE（單位：像素^2，隨點數與尺度增長）。
比較發生在片段合併：computeMergeMetric（行 7072–7160）= fit(合併跨度).SSE - (左.SSE + 右.SSE)，
computeSelfCost（行 6922）以 dirty 旗標快取各片段 SSE。
considerMergeAndSwap（行 7163）：mergeMetric < 當前門檻 this+112 才合併；
否則嘗試移動邊界一格（swap，見 3.5）。
門檻排程在 mergeAndSwapLoop（行 7292–7401）：
- this+0 = stat_thresh_initial（ctor 預設 1e-4，.rdata 0x36C9E22E0）、
  this+8 = stat_thresh_final（ctor 預設 0.01；參數表註冊於 core+9456/+9464，
  BezierFitter 物件在 core+9456，行 33194/33206；預設值被 preset 覆寫，
  preset final 0.2–10、initial 1e-8–1e-4 見 presets.md）、
  this+16 = 0.5（未註冊的內部常數，爬升比例）、this+24 = max_iterations（預設 10）。
- factor = exp( (float)( log(final/initial) / (max_iter*0.5) ) )，結果再 cast float
  （反組譯 0x36C9577B6 divsd→call log 實作 0x36C9C3950→cvtsd2ss→call exp 實作 0x36C9C3590
  【反組譯呼叫圖】；log/exp 為靜態連結 libm，身份由用法推定【推定】）。
- 每輪掃描後：若已跑輪數 < max_iter*0.5，門檻 *= factor；否則門檻 = final。
  即前半輪次門檻由 initial 幾何爬升到 final，後半固定 final；共跑滿 max_iterations 輪，無提早停止。
掃描只處理「有 next 且 next 還有 next」的片段對（最後一對不處理，行 7377 附近）【確定】。

### 3.4 findPotential（行 5337–5824，0x36C9554D0）與常數 3.0【確定】
具名存在，僅經 Optimizer 虛函式介面被呼叫（直接呼叫點只有 findNumericalGradient 內兩處）。
總 potential = 資料項 + 切線連續懲罰，無正規化：
- 資料項：對每條啟用中的曲線（片段表步長 184B，欄位 +160=自由變數數、+168/+176=contour/起訖），
  computeDataAndTime 取內部點，sum |data_i - B(time_i)|^2，
  B 為三次 Bernstein：(1-t)^3、3t(1-t)^2、3t^2(1-t)、t^3。
  常數 3.0（.rdata 0x36C9E2350，旁邊 2.0 為二次基底用）就是 Bernstein 係數，
  不是 stat 權重或門檻【偽C+反組譯常數】。
- 切線項：對每條 contour 的相鄰段對（循環），若兩段皆 isBezierWithFreeVariables
  （行 24020：CurveReference 型別非 0 且自由變數數 !=0）且共用頂點旗標 bit0 未設
  （【推定】corner 標記，設了就跳過懲罰），加
  W · |unit(endTangent_i) - unit(startTangent_{i+1})|^2，
  W = this+80，ctor 預設 10.0（.rdata 0x36C9E22F8），未見參數註冊【查不到註冊點】。
  切線由 getEnd/StartTangentDaFa（行 24033/24085）給方向感知向量：
  三次段 P1-P0 / P3-P2，二次段 Q1-Q0 / Q2-Q1，CurveReference 型別 2（反向）時取反向差。
  單位化無零向量保護（切線為零會除零）【確定無 guard】。
  |u-v|^2 = 2-2cos(theta)，故每接點懲罰上限 4W=40（預設）。

### 3.5 端點切線自由變數處理【確定】
全域最佳化（Optimizer）的狀態變數只含內部控制點，端點 P0/P3 永遠固定在輪廓頂點上：
- get/setStateVariable（行 4158/4281）：段自由變數數（記錄 +160）為 4 時，
  變數 0..3 = P1x,P1y,P2x,P2y 直接讀寫曲線陣列（步長 64B）；
  為 2 時（二次段）變數 0..1 = 二次中間控制點 Q1 的 xy，
  讀寫經冪基係數轉換：三次→截斷至二次係數取 Q1（等價 Q1=P0+1.5(P1-P0) 若原為升階曲線），
  寫入後再升階回三次存回。為 0（m<3 的段）無自由變數，不參與最佳化，
  其切線也不進懲罰項（isBezierWithFreeVariables 為假）。
- findHessianAndGradient（行 6021）：逐段依 m 分流設定自由變數數（m>3→4、m=3→2、m<3→0），
  解析式 Hessian/梯度只含資料項（sla::BezierCurve<2,3>/<2,2>::findHessianAndGradient，
  基底同 3.0/2.0）；切線懲罰項的梯度不在此，靠 findNumericalGradient
  （行 5826，前向差分 (potential(x+eps)-potential(x))/eps，eps 由 Optimizer 傳入，
  逐變數 setStateVariable 擾動後重算 findPotential）涵蓋【呼叫圖】。
- swap 邊界移動（considerMergeAndSwap 後半）：以 computeDislikeOf（行 6955）
  比較片段跨度 ±1 的 SSE 變化決定邊界左移/右移一格，移動後兩片段標 dirty 重算；
  dislike 定義為 selfCost - fit(偏移跨度).SSE，偏移方向使跨度變長時取負號統一符號。

### 3.6 流程定位【確定】
execute（行 7937）→ initialize → segmentContours → 逐 contour selectKeepers
（行 7404，內含 mergeAndSwapLoop 做片段合併/邊界調整，標記 keeper 頂點）
→ fitBezierCurves（行 6655，逐 keeper 跨度 fitBezierCurve 產出曲線並標記內部點）
→ 之後由 Optimizer 以 findPotential/梯度/Hessian 做全域微調（呼叫端不在本函式群內）。

## 4. 查不到 / 待決
- WeightsFinder E 矩陣殘留（1.6）與 getHeaviest count 欄位（§2）：證據指向原版 bug，
  復刻須明示照抄或修正，不能默默選邊。
- 切線權重 W=this+80 的參數註冊點查不到，預設 10.0 以外是否被 preset 改寫未證實。
- 共用頂點旗標 bit0 的正式語意（corner）為推定；只確定設了就跳過切線懲罰。
- log/exp 靜態實作身份由用法推定，未逐指令驗證 libm 演算法（不影響公式）。
