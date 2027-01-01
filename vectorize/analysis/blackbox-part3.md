# 黑箱證據 Part 3：PixelSegmenter 邊界項 / SubPixelSegmentation cost / Optimizer CG / punctureCorners+selectKeepers

來源：`engine_project.dll.c`（122,557 行 Hex-Rays 偽C）＋ `engine_project.dll` 本體
`objdump -d -M intel` 交叉驗證。每項標【確定/推定/查不到】與證據來源
（偽C行號／反組譯位址與 .rdata 常數／呼叫圖）。公式皆以自己的話描述結構，
不複製程式碼。顏色一律 4 通道（含 alpha）、正規化 0–1（byte×1/255），除非註明 255 尺度。

---

## 1. PixelSegmenter 邊界項

### 1.1 affinity 公式【確定】
- `computeAffinityCost`（偽C L61576–61793；反組譯 0x36c999730）：
  cost(pixel, label) = |pixelColor − segmentMeanColor(label)|²
  ＋ 0.5 ×（4-鄰居中 label 與候選 label 不同的鄰居數）。
  - 0.5 是**每個異鄰居固定加 0.5**，不是 lambda×邊界長度，也沒有
    affinity_cost_scale 參與。反組譯 0x36c99989c：`addss xmm0,[0x36c9e66b4]`，
    該 .rdata float = 0.5；1/255 常數在 0x36c99979e（[0x36c9e66b0]=0.0039215689）。
  - 圖外鄰居不計（只算界內且 label 不同的鄰居，L61763–61772 迴圈條件）。
  - 附帶副作用：傳入旗標為真且四鄰居全同 label 時，把該像素從 boundary mask 清除
    （L61773–61779）。
- `affinityLoop`（L61795–62202）是 ICM 式掃描：只處理 boundary mask 內的像素，
  依序試每個 4-鄰居的不同 label，取 affinity cost **嚴格更小**者（平手保留原 label，
  L62023–62027 的 fmin＋嚴格比較），改 label 後把四鄰居標回 boundary mask（L62074–62145）。
  重複 `*(a8)` 輪（L61885、62169）。
  - 【查不到】偽C 內找不到 affinityLoop 的呼叫者（只有宣告 L487 與定義），
    可能經 vtable 呼叫或已是死碼；overSegmentation 主路徑走 mergeAndSwapLoop（見 1.2），
    不走 affinityLoop。實作時不要假設它在主流程內。

### 1.2 merge metric 與比較對象【確定】
- `computeMergeMetric`（L62319–62400；反組譯 0x36c99a360）是 Ward 型 SSE 增量：
  metric(A,B) = |S_A|²/n_A + |S_B|²/n_B − |S_A+S_B|²/(n_A+n_B)
  （S=顏色和、n=像素數；等價於 (n_A·n_B/(n_A+n_B))·|mean_A−mean_B|² ≥ 0），
  即合併造成的顏色 SSE 增加量。**完全不含邊界長度項。**
  - size penalty（預設 weight=0 不啟用）：weight>0 時再減
    weight×(1/n_A^p + 1/n_B^p − 1/(n_A+n_B)^p)，p=size_penalty_power
    （L62363、62379–62395；參數註冊 L32819–32824）。
- `considerMergeAndSwap`（L62531–62711；反組譯 0x36c99a7e0）：
  - **合併條件：metric < 目前 lambda**（結構偏移 +88 的 current lambda，
    L62598–62600；反組譯 0x36c99a833 comiss、0x36c99a826 call computeMergeMetric）。
    不是 lambda×邊界長度——邊界長度在這條路徑根本沒被計數。
  - 例外強制合併：current lambda 已等於 lambda_final（+12）且任一段
    n < min_num_pixels（+16）時，不看 metric 直接合併（L62601–62608；
    反組譯 0x36c99a838 與 [rbx+0xc] 比較）。
  - lambda 排程：initialize 把 current lambda 設為 lambda_initial（+8），
    步進倍率 = exp( ln(lambda_final/lambda_initial) / (max_iterations × rise_fraction) )
    （L62267–62282）；每輪 mergeAndSwapLoop 後
    lambda = min(lambda_final, lambda×倍率)（L63037–63041，stepLambda L62288 同式）。
    預設 lambda_pre=lambda_initial=0.0001、lambda_final=1、rise_fraction=0.4、
    max_iterations=50（內嵌設定字串 L1281；註冊 L32767–32817）。
- `mergeAndSwapLoop`（L62713–62953）三種模式：
  mode 0 = 4-鄰居（只查 2 個方向避免重複，L62906–62932）逐對 considerMergeAndSwap；
  mode 1 = 8-鄰居版（L62783–62814）；mode 2 = 只做 min_num_pixels 強制合併
  （任一段 n<min_num_pixels 即合併，L62854–62862）。
  overSegmentation（L62955–63092）流程：preSegmentation（QuadTree 16×16 區塊，
  lambda_pre）→ max_iterations 輪 mode 0（lambda 幾何上升）→ 若啟用對角擠出
  跑一輪 mode 1＋performDiagonalExtrusions → mode 2 收尾 → compact。

### 1.3 swap 接受條件【確定】
- 不合併時才試 swap，且只試邊界兩側各一顆像素（L62615–62699）：
  像素 p（屬 A）：若 |p−mean_A|² > |p−mean_B|²（255 尺度，mean=255×S/n，
  反組譯 0x36c99a88c 載入 255.0）則把 p 改屬 B，回傳 2；
  否則試另一側像素 q（屬 B）：若 |q−mean_B|² > |q−mean_A|² 則改屬 A，回傳 3。
  嚴格大於才換（平手不換）；**無邊界/lambda 項、mean 含像素本身（非 leave-one-out）**。
- swapPixel（L62402–62500）同步更新兩段的 n 與顏色和；段被掏空時段總數減一。

### 1.4 FlowField / affinity_cost_scale 關係【確定】
- FlowField **不參與** PixelSegmenter 的 affinity/merge/swap（上述函式皆無呼叫）。
  它只被 SuperPixels 路徑使用：`SuperPixels::computePixelAffinityCost`（L67633–67744）
  與 `SuperPixels::floodFillSuperPixels`（呼叫點 L72321）。
- `FlowField::getCost` 兩 overload（L28364–28417；反組譯 0x36c96fc70 / 0x36c96fd30）：
  cost = weightByte × affinity_cost_scale，或 weightByte × (1/85) × affinity_cost_scale
  （反組譯 0x36c96fd5c mulss [0x36c9e3574]=0.011764706=1/85，0x36c96fd64 mulss [rbx+0x20]；
  物件偏移 +32 即註冊的 a4+344，註冊 L32932–32933，預設 0.0001）。
- weightByte 由 updateWeights（L28510–28590）產生：對 8 個鄰居方向單位向量 u，
  byte = min(255, |u·flowVector|×85)（85=255/3）。flowVector 由 updateVectorField
  從影像梯度建（L28593 起），build（L29233–29316）先建向量場再算權重。
- SuperPixels 端用法：像素 affinity = 對「鄰居段顏色 id 不同」的 8-鄰居
  getCost 取**平均**（除以不同鄰居數，L67715–67731），再加進
  SuperPixels::computeSegmentCost（L67874–67911）與 interior+boundary 並列。

---

## 2. SubPixelSegmentation interior / boundary cost

參數（註冊 L32900–32908；建構子預設 L66376–66377）：
self_weight_eps=0.1（物件 +96）、penalty_low=0.01（+100）、penalty_high=1（+104）。

### 2.1 computeInteriorCost【確定】
L66463–66569。段統計：n（+96）、顏色和 S（+116）、平方和 Q（+132）
（mergeSegments L74060–74090 證實三者合併時直接相加）。
- n≤0 回傳 0。
- mean=S/n；每通道 SSE_c = max(0, Q_c − n·mean_c²)（逐通道 clamp 防負，L66537–66549）。
- cost = Σ_c SSE_c + n·|refColor − mean|²，即段內像素對 refColor 的總 SSE。
  refColor：palette index = −1 用段自身 colorF（+152）；≥0 用 palette 該色
  （getColorFRef L66382–66430 同邏輯）。double 精度計算。

### 2.2 computeSegmentCost / ColorF【確定】
- computeSegmentCost（L66571–66609）= interiorCost ＋ boundaryCost（vtable+32，
  即 computeBoundaryCost L66834–67033）。boundaryCost = 對段的 boundary pixel list
  逐顆 computePixelCost 求和（或讀快取陣列，L66906–67004）；
  computeBoundaryCostUpTo（L67035–67149）同但累計超過上限即提早停（剪枝用）。
- computeSegmentCostColorF（L66611–66704）：暫時把段 colorF 換成候選色算
  interiorCost；若 interiorCost < 傳入門檻（a4）才再加 boundaryCost，之後還原原色。
  即「先用便宜的 interior 剪枝、值得才算 boundary」。

### 2.3 computePixelCost 與 self-weight penalty【確定】
L66706–66832；反組譯 0x36c99ef90（1.0 常數 0x36c99f086、1/255 0x36c99f01e）。
- 先由 WeightsFinder::computePixelF 算該像素的預測色 pred 與 self weight w
  （w = 鄰居段顏色混合權重中屬於自己段的那份，見 2.4）。
- cost = |pixelColor − pred|²
  ＋ penalty_low × max(0, 1−w)
  ＋ penalty_high × max(0, eps − w)   （L66811–66817）
  即 w 不足 1 就線性罰（斜率 0.01），w 跌破 eps=0.1 再加陡罰（斜率 1）。
  這是把「像素應主要由自己段顏色解釋」寫進 boundary cost 的軟約束。

### 2.4 WeightsFinder::computePixelF（w 與 pred 的來源）【確定】
L95439–95709。鄰居段顏色集合（updateNeighbors 收集，首項為自己段）：
- 只有 1 色：w=1，pred=該色（L95548–95559）。
- 恰 2 色 c0（自己）、c1：解析解
  t = ⟨p−c0, c1−c0⟩/|c1−c0|²；
  t' = t + (1−2t)×0.01/(|c1−c0|²+0.02)（向 0.5 收縮的正則化，L95659）；
  clamp t' 到 [0,1]；w=1−t'，pred=c0+t'(c1−c0)。
  |c1−c0|²=0 時 w=0.5、pred=c0（L95643–95650）。
- ≥3 色：setupQP+solveQP 解 QP（權重非負、和為 1 的混合擬合），
  w=權重[0]（L95563–95608）。QP 細節（setupQP L94517、solveQP L94724）未深挖【查不到細節】。

### 2.5 anti-aliasing swap cost【確定】
- computePixelAntiAliasingSwapCost（L68809–68985；反組譯 0x36c9a1070，
  四次 call InDirection 0x36c9a111f/113d/1162/1187）：
  best 初始化 1e10（float bits 1343554297，L68895），依序試左/右/上/下四鄰居。
- InDirection（L68744–68807）：鄰居段旗標 +148 bit0 為真（鎖定類）則跳過；
  cost = |自己像素色 − 鄰居像素色|²；若 cost < best 則更新 best 並記錄鄰居段 id。
  回傳是否找到（bool），best 與段 id 經指標輸出。
  注意比的是**像素色對像素色**，不是對段 mean。
- 呼叫端（splitAndMergeFlaggedSegmentsFromBlurryImage 內 L81665–81712）：
  反覆挑 AA cost 最小的 boundary 像素、**無門檻**直接改屬候選段，直到清單清空
  （greedy 逐顆搬移）。

### 2.6 lambda_f 在哪乘入【確定：不乘，是門檻】
- SubPixelSegmenter::computeMergeMetric（L78842–78876）：
  metric = interiorCost(自己段, 以鄰居段顏色為 ref) − segmentCost(自己段)；
  若 metric ≤ lambda_f，再加 boundaryCost(自己段)（同樣先剪枝後加 boundary 的模式）。
  【推定】interior 的 ref 參數傳的是鄰居段 id、segmentCost 算的是自己段——
  偽C 暫存器對應含混（L78857–78873），此解讀與 considerMerge/mergeLoop 語意一致，
  但 ref 究竟索引 palette 還是鄰居段 colorF 無法由偽C 完全坐實。
- considerMerge（L79289–79313）：**lambda_f > metric 才合併**（L79306）。
  mergeLoop（L78878–79287）對每段掃 boundary 鄰居段、取 metric 最小者，
  初始 best=lambda_f（L79023），嚴格更小才更新（L79116–79118），
  且鄰居段像素數須 ≤ 傳入上限（L79106），掃完合併最佳者。
- lambda_f 物件偏移 +28（註冊 a4+3548，L32846–32847），預設 0.1；
  beach_lambda_f=1e-5（+4，L32850–32851）供 splitAndMergeBeaches 使用
  （取用點 L80505）。兩者都是**與 delta cost 直接比較的門檻，沒有乘邊界長度**。
- execute（L80616–80924）mergeLoop 排程：先以遞增像素數上限（1,2,3,…）多輪、
  再無上限多輪、use_connected_24 時切換統計口徑再跑、splitAndMergeBeaches、
  對角擠出、最後上限 4 再跑；每階段跑到無合併或達 max_iterations（+0，預設 20）。

---

## 3. Optimizer CG

參數偏移（物件；註冊 L32134–32375 以 settings=物件+8 為基底）：
iter_for_restart +8、min_iter +12、max_iter +16、knock_out_count_down +20、
use_eps_from_step +28、min_eps +32、max_eps +40、eps 衰減 +48（預設 0.5，未註冊）、
step_fraction +56、有限差分 eps +64（預設 1e-4）、num_blind_steps +76、
num_seeing_steps +80、blind_blend_latest +88、rel_tol +96、abs_tol +104、
line_search_type +112、quad_rel_tol +120、quad_max_iter +128、max_step_size +136。
預設（setDefaultParameters L45198–45226＋內嵌設定）：blend=0.5、blind=50、seeing=2、
rel/abs tol=1e-5、max_step=0.3；三 phase 的 line_search_type 在預設 preset 為 0，
部分 preset phase_2 為 5（blind）。

### 3.1 CG 變體：Fletcher–Reeves【確定】
doBasicCG（L46550–47071；反組譯 0x36c9874c0）：
- 初始方向 d = −g，gg_old=|g|²（L46758–46777）。
- 每輪：line search 沿 d 移動 → 重算梯度 → beta = |g_new|²/|g_old|²
  （|g_old|²<1e-30 時 beta=0；L46843–46860；反組譯 1e-30 常數
  0x36c9876e3/0x36c987b68 載入 [0x36c9e5b10]=1e-30，divsd 0x36c987744）。
  **是 Fletcher–Reeves，不是 Polak–Ribière**（無 g_new·(g_new−g_old) 項）。
- d = beta·d − g_new（L46859–46875）。
- 重置（forceCGReset L46473–46509：beta=0、d=−g）條件任一：
  下降性檢查 −d·g ≤ 0（L46864、46878–46879），或 iter % iter_for_restart == 0
  （L46880–46883；注意 iter 從 0 起，第一輪後必重置一次）。
- doCG（L47073–47131）只是 initializeRun＋doBasicCG 的包裝；
  initializeRun（L46511–46530）設 eps=max_eps、blind 計數歸零、
  週期=blind+seeing（+352）。

### 3.2 線搜尋分派【確定】
doLineSearch（L46225–46317）先算 max|d_i| 存 +336（供 max_step 夾制），再依 type：
0 或 >5 → quadratic；1 → backtrack（**直接 assert 中止**，L45817–45857
明說不能用）；2 → quadratic，若回傳 0 再 backtrack（即中止）；
3、4 → 回傳 0 不動；5 → blind。

### 3.3 quadratic 線搜尋【確定】
doQuadraticLineSearch（L45859–46086；反組譯 0x36c9868a0）：
- eps 夾制：eps×max|d| ≤ max_step_size（L45913–45922、45981–45990）。
- 每輪取三點 f(0)、f(eps)、f(2eps)，曲率
  a = (f(2eps) − 2f(eps) + f(0)) / (2·eps²)（L45977）；
  a≤0 不做二次步；否則二次極小偏移
  delta = −( (f(2eps)−f(0))/(2eps) + 2·eps·a ) / (2a)（L45980，delta 自 2eps 點起算），
  夾制後移動並評估 f(2eps+delta)（L46000–46003）。
- 在 {0, eps, 2eps, 2eps+delta} 中取 f 最小者落點（L46005–46053，
  必要時 recallState 回起點再 move）。
- eps 更新：eps = clamp(max(min_eps, eps×0.5), …, max_eps)（L46056–46062）；
  結束後若 use_eps_from_step，eps = clamp(|總步長|×step_fraction, min_eps, max_eps)
  （L46065–46075），否則還原進場 eps。
- 迴圈條件：f(0)≠0 且相對改善 (f(0)−f_best)/f(0) > quad_rel_tol
  且輪數 < quad_max_iter（L46064；preset quad_max_iter=1，通常只跑一輪）。

### 3.4 blind / seeing 策略【確定】
doBlindLineSearch（L46100–46223；反組譯 0x36c986d30）：
- 計數器 counter（+368）對週期 (blind+seeing) 取模（L46133–46136）；
  counter < seeing → 本輪做 quadratic（「seeing」=看著走，L46203–46212）；
  否則 blind 步：步長 = 0.8 × learned_step（+360），夾 max_step 後直接 move 評估
  （L46154–46176；反組譯 0x36c986e35 mulss/mulsd [0x36c9e5b00]=0.8）。
  - blind 步使 f 變差 → recallState 還原、counter 歸零、**同輪改做 quadratic**
    （L46177–46206）。
  - blind 步成功 → 接受、不做 quadratic，counter+1（L46201–46216）。
- learned_step 更新只在 quadratic 輪：iter>0 時
  learned = (1−blend)×learned + blend×本輪總步長（+304）
  （L46208–46212；反組譯 blend 讀 [rbx+0x58]=+88、總步長 [rbx+0x130]=+304、
  1.0 常數 0x36c986e90；preset blend=0.5）；iter=0 時 learned=總步長。
- preset blind=50、seeing=2：即每 52 輪中前 2 輪 quadratic 校準步長，
  其後 50 輪盲走 0.8×learned，失敗即重置週期並校準。

### 3.5 knockOut 與收斂【確定】
knockOutCheck（L45789–45815，doBasicCG 內 inline 同邏輯 L46805–46819）：
- abs 改善 = f_old − f_new；rel 改善 = f_old>0 ? abs/f_old : 0。
- 「夠好」條件：rel ≥ rel_tol 且（abs ≥ abs_tol **或 abs < 0**）
  （f 變差反而算夠好，照抄原邏輯，L45801）。夠好 → 計數歸零。
- 不夠好 → 計數+1；計數 > knock_out_count_down 且 iter > min_iter → 停止。
- 其他停止：iter 達 max_iter（L46975–46989）。**無梯度範數收斂判定。**
- 梯度來源：有解析梯度指標用之，否則中央有限差分
  (f(x+eps)−f(x−eps))/(2eps)，eps=+64（setup L45356–45415、doFiniteDifference
  L45497–45616）。

---

## 4. punctureCorners 與 selectKeepers

### 4.1 特徵構造【確定】
punctureCorners（L14794–15638；反組譯 0x36c960c50）：只處理節點數 >6 的輪廓
（L14985），滑動視窗 7 節點／6 邊：
- 每邊單位向量 u_i 與長度（L15051–15070）。
- 轉角量 c_i = 2 − 2(u_i·u_{i+1}) = |u_i−u_{i+1}|²，i=0..4
  （L15083；反組譯 0x36c960ebd 載入 [0x36c9e2c90]=2.0、0x36c960ec5 addsd 自加=×2、
  0x36c960ec9 subsd）。直線=0、直角=2、反折=4。中心節點對應 c_2。
- 特徵向量（21 個 double，L15108–15339）主要成分：
  [0]=c0+c1+c3+c4（非中心和）、[1]=c1+c3、[6]=c2（中心）、
  [8]=離中心較遠側的 far corner、[2]=[0] 扣掉 max(c1,c3) 的三項和、
  [9..14]=6 邊長、[15]=中心是否為 c0..c3 最大（1.0/0.0，L15144–15147，
  同時把該節點旗標 |=8，L15158–15169）、[16]=min(c0,c1,c3,c4)、
  [17]=非中心四值中位數（排序取 [1]）、
  [18]=非中心四值標準差：sqrt(0.25·Σc² − (0.25·Σc)²)
  （0.25=1/4，L15181–15198；反組譯 0x36c961163/0x36c961170 mulsd
  [0x36c9e2d78]=0.25）、[19]=三項子集（扣 max(c1,c3)）中位數、
  [20]=該三項標準差：sqrt(Σc²/3 − (Σc/3)²)
  （3.0 為項數，L15264–15269；反組譯 0x36c961293/0x36c9612b2 divsd
  [0x36c9e2d80]=3.0）。
  變異數為負時呼叫 sub_36C9C2FB0 記錄（assert 類，L15193、15267）後 sqrt 不執行
  【推定：僅診斷】。

### 4.2 判定：硬編碼決策樹，非參數門檻【確定】
isProbablyPuncturedNode（L45083–45116；反組譯 0x36c985a90，常數逐一在
.rdata 0x36c9e55f0–0x36c9e5650 驗證，特徵偏移 [rcx+0x30]=[6]、[rcx+0x78]=[15]、
[rcx+0x80]=[16]、[rcx+0x10]=[2]、[rcx]=[0]、[rcx+0x40]=[8]）：
設 C=[6]（中心轉角）、S=[0]、M=[15]、m=[16]、T=[2]、F=[8]：
- C ≥ 0.611194：
  - M ≥ 0.5（中心為最大）：puncture ⟺ m < 0.097537；
    但若 C < 1.42496 且 T ≥ 0.122841 且 S ≥ 0.445642，改要求 F < 0.0046405。
  - M < 0.5：puncture ⟺ C ≥ 1.72002。
- C < 0.611194：puncture ⟺ C ≥ 0.282594 且 S < 0.322933；
  但若 S ≥ 0.0286571 且 C < 0.483023，改要求 T < 0.00209524。
- 命中後：節點 type byte（+28）設 3、輪廓節點旗標 |=1（L15374、15410）。
- 參數 puncture_flatness_thresh=0.2／puncture_corner_thresh=1.2
  **不參與此判定**；舊版 isProbablyPuncturedNodeOld（L14783–14792：
  兩欄位分別大於兩門檻的 AND）偽C 內無呼叫者【確定為死碼/舊路徑】。
  do_puncture_corners 為 phase 開關（preset 0,1,0）。

### 4.3 selectKeepers 保留條件【確定】
selectKeepers 本身（L7404–7707）無門檻：呼叫 mergeAndSwapLoop 決定 fragment 邊界後，
把 keeper 節點 type 設 5、fragment 內部節點 type 設 1 並寫 segment id、
兩端點 type 設 4（L7566–7681）。segmentContours（L7709–7935）對每個未標記節點
followContour 找兩端再呼叫 selectKeepers（L7855–7869）。
保留與否由 BezierFitter fragment merge/swap 決定：
- 初始每節點一個 fragment（長度 1，initializeFragments L3644–3737）。
- computeMergeMetric（L7072–7161）= fitCost(合併段) − fitCost(A) − fitCost(B)
  （fitBezierCurve 的統計成本，含快取 selfCost）。
- considerMergeAndSwap（L7163–7290）：metric < 目前 stat_thresh → 合併（L7200、7263–7268）；
  否則試移動邊界一格：dislike(frag, dStart, dEnd) = selfCost − fitCost(平移後範圍)，
  dEnd>dStart 時取負（computeDislikeOf L6955–7035）；
  左移條件 dislike(右段,−1,0) − dislike(左段,0,−1) < 0（L7202–7203、7235–7241），
  右移條件 dislike(左段,0,1) − dislike(右段,1,0) < 0（L7206–7215）。
- stat_thresh 排程（mergeAndSwapLoop L7292–7402）：自 stat_thresh_initial
  幾何上升至 stat_thresh_final，倍率 =
  exp( ln(final/initial) / (max_iterations × 0.5) )（+16 預設 0.5，建構子 L2140），
  超過 max_iterations×0.5 輪後固定 final（L7384–7391）。
  preset：initial=1e-8、final=0.2、max_iterations=20。
- 存活 fragment 的起點即 keeper；換言之節點被保留 ⟺ 它所在邊界在
  thresh 升至 final 的全程 merge/swap 中未被合併掉。

---

## 附：查不到／未深挖
- affinityLoop、isProbablyPuncturedNodeOld、knockOutCheck（inline 版在用）無偽C呼叫者。
- WeightsFinder QP（setupQP/solveQP）內部公式未深挖；2 色解析解已確定。
- SubPixelSegmenter::computeMergeMetric 的 ref 索引語意（palette vs 鄰居段色）為推定。
- FlowField::updateVectorField 梯度→向量場細節未深挖（只確認權重公式與用途）。
