# 殘餘黑箱深挖：Optimizer blind/seeing（type=5）+ CG 停止條件 / 分類器決策規則

來源：`~/workspace/user/files/engine_project.dll.c`（Hex-Rays 偽 C）函式定義
＋ `engine_project.dll` 本體 `objdump -d -M intel` / `.rdata` 讀值交叉驗證
＋ `blackbox-evidence.md` Part 3 §3、`algorithm-evidence.md`、`presets.md`。
只萃取功能層級證據（常數、公式結構、比較順序、呼叫關係），不複製原版程式碼。
位址為 DLL 載入基址 `0x36c950000` 下的虛擬位址（偽 C 函式頭註解即此位址）。

證據強度：**確定**＝定義/.rdata 直接可讀；**推定**＝欄位語意由上下文對應、未完全坐實；
**查不到**＝偽 C 型別猜測或靜態初始化資料無法還原，附原因。

對既有報告的更正（本輪查證）：
1. blackbox Part 3 §3.5 稱 knockOut「f 變差反而算夠好」——**不成立**（見 §1.5）：
   abs<0 時 rel 同時為負，過不了 rel_tol≥0 的門檻，除非 rel_tol 本身 ≤ 負值。
2. blackbox Part 3 §3 稱「部分 preset phase_2 為 5」——依 presets.md，type=5 是
   **logo_aa 三個 phase 全部**（低/中/高皆然），logo/photo/classify 三 phase 皆 0。
3. blackbox §3.4 blind 步長「夾 max_step 後 move」順序有誤：先夾 learned_step、
   再乘 0.8，實際位移上限是 0.8×max_step_size（見 §1.4）。

---

## 1. Optimizer：blind/seeing 線搜尋（type=5）與 CG 迭代參數

### 1.1 參數佈局與預設【確定】

OptimizerSettings 嵌在 Optimizer 物件 +8；下表偏移為 Optimizer 物件偏移
（註冊點偽 C L32126–32375，settings 基底 a3，物件偏移 = a3 偏移 + 8；
預設值 `OptimizerSettings::setDefaultParameters` L45198，位址 0x36c985d20，
其中 .rdata 0x36c9e5a60 = int[1000,0,1000,0]、0x36c9e5ab0 = double[0.5, 1e-5]）。

| 物件偏移 | 參數 | 型別 | 程式預設 | preset 實際值（presets.md） |
|---|---|---|---|---|
| +8 | cg_iter_for_restart | int | 1000 | phase0: logo10/其餘5；phase1/2: logo100、logo_aa25、photo5 |
| +12 | cg_min_iter | int | 0 | 10 / 50 / 20（phase0/1/2，全類型同） |
| +16 | cg_max_iter | int | 1 | phase0: 30（photo200）；phase1: 200（logo_aa225）；phase2: logo500、logo_aa300、photo200 |
| +20 | cg_knock_out_count_down | int | 1 | 10（photo phase0 為 5） |
| +24 | （未註冊旗標） | int | 1 | —（quadratic 存/還原狀態方式，見 §1.3） |
| +28 | cg_use_eps_from_step | int | 1 | 1 |
| +32 | cg_min_eps | double | 1e-4 | 1e-6（photo 1e-4） |
| +40 | cg_max_eps | double | 0.01 | 0.01 |
| +48 | eps 衰減倍率（未註冊） | double | 0.5 | —（永遠 0.5） |
| +56 | cg_step_fraction | double | 0.1 | 0.1 |
| +64 | 有限差分 eps（未註冊） | double | 1e-4 | — |
| +72 | （未註冊） | int | 0 | —（用途查不到，定義中未見讀取） |
| +76 | cg_num_blind_steps | int | 50 | 50 |
| +80 | cg_num_seeing_steps | int | 2 | 2 |
| +88 | cg_blind_blend_latest | double | 0.5 | 0.5 |
| +96 | cg_rel_tol | double | 1e-5 | 1e-5（logo_aa phase2: 2e-5） |
| +104 | cg_abs_tol | double | 1e-5 | 1e-5（logo_aa phase2: 0.01） |
| +112 | cg_line_search_type | int | 0 | logo_aa=5，其餘 0（三 phase 同） |
| +120 | cg_quad_line_srch_rel_tol | double | 0.001 | 0.001 |
| +128 | cg_quad_line_srch_max_iter | int | 1 | 1 |
| +136 | cg_max_step_size | double | **0（不夾制）** | 0.3 |

執行期狀態（同物件）：iter +0、nVars +232、狀態指標陣列 +240、存檔緩衝 +248、
梯度指標陣列 +256、方向 d（連續陣列）+280、目前 f +288、上輪基準 f +296、
本輪 quadratic 總步長 +304、reset 次數 +312、beta +320、quadratic 子迭代累計 +328、
knockOut 計數 +332、max|d_i| +336、目前 eps +344、blind 週期 +352、
learned_step +360、blind 計數器 +368、有限差分旗標 +372、方向來源旗標 +376。

### 1.2 線搜尋分派【確定】

`Optimizer::doLineSearch`（L46225，0x36c986f10）：
先算 max|d_i| 存 +336（**僅當 max_step_size > 0**，否則 +336 保留舊值但後續
夾制也以 max_step>0 為前提，故無影響）。方向來源依 +376 旗標：doCG 路徑
`initializeRun(this, ..., 1)` 恆傳 1（L47121），即用連續陣列 d（+280）；
旗標 0 的指標陣列路徑（+272）在 doCG 不走。
再依 type 分派：

| type | 行為 |
|---|---|
| 0、負數、>5 | quadratic（§1.3） |
| 1 | backtrack：直接 assert 中止（訊息明言不能用，L45817） |
| 2 | quadratic；若回傳步長效果恰為 0.0 再走 backtrack（即中止） |
| 3、4 | 回傳 0.0、完全不動（doThorough/doSecant 是回傳 0 的空殼 L46088/46094，且**未被呼叫**） |
| 5 | blind/seeing（§1.4） |

### 1.3 quadratic 線搜尋（seeing 步的本體）【確定】

`Optimizer::doQuadraticLineSearch`（L45859，0x36c9868a0）。回傳 f_new − f_old，
總步長寫 +304，eps（+344）跨 CG 迭代保留、只在 initializeRun 重設為 max_eps。

1. 進場先夾 eps：max_step>0 且 max|d|×eps > max_step 時 eps = max_step/max|d|
   （即單步最大座標位移 ≤ max_step_size）。
2. 每子輪：存狀態（旗標 +24=1 時複製狀態向量到 +248；=0 時不存、改以反向
   move 還原）；沿 d 依序評估 f(0)（已知）、f(eps)、f(2eps)；
   曲率 a = (f(2eps) − 2f(eps) + f(0)) / (2eps²)；
   a ≤ 0 時不做二次步（第四候選 f 值視為 f(0)+1，必落選）；
   a > 0 時二次極小偏移 delta = −((f(2eps)−f(0))/(2eps) + 2·eps·a)/(2a)
   （自 2eps 點起算），delta 先夾到 |delta|×max|d| ≤ max_step（max_step>0 時），
   delta=0 視同不做，否則 move(delta) 評估 f(2eps+delta)。
3. 落點：在 {0, eps, 2eps, 2eps+delta} 取 f 最小者；同值時偏好較小步長
   （比較為嚴格小於才換，順序 0→eps→2eps→二次點）。需要時 recallState
   回起點再 move(落點步長)，並重算 f。
4. 子輪結束：總步長 += 落點步長；eps = min(max_eps, max(min_eps, eps×0.5))。
   繼續子輪的條件（三者皆須成立）：f(0) ≠ 0、相對改善 (f(0)−f_best)/f(0)
   > quad_rel_tol、子輪數 < quad_max_iter。preset quad_max_iter=1，
   故實務上**只跑一子輪**，quad_rel_tol 不起作用。
5. 收尾 eps：use_eps_from_step=1 時 eps = clamp(|總步長|×step_fraction,
   min_eps, max_eps)（preset：|步長|×0.1，夾 [1e-6, 0.01]）；
   =0 時還原進場 eps（經步驟 1 夾制後的值）。

### 1.4 type=5 blind/seeing 完整流程【確定】

`Optimizer::doBlindLineSearch`（L46100，0x36c986d30；反組譯交叉驗證：
counter 取模 idiv [rcx+0x160]（+352）@0x36c986d4c、0.8 常數 .rdata
0x36c9e5b00 mulsd @0x36c986e35、blend 讀 [rbx+0x58]（+88）、總步長
[rbx+0x130]（+304）、learned [rbx+0x168]（+360）、counter [rbx+0x170]（+368））。

初始化（`initializeRun` L46511，0x36c9873a0）：iter=0、eps=max_eps、
counter=0、週期 period = num_blind_steps + num_seeing_steps 存 +352。
learned_step（+360）**不在 initializeRun 重設**（建構子清零，跨 phase/跨
doCG 呼叫保留舊值；但 iter=0 的第一個 seeing 步會直接覆寫，見下）。

每一 CG 迭代呼叫一次，流程：

1. counter = counter mod period（寫回）。
2. **seeing 輪**（counter < num_seeing_steps）：直接做 quadratic（§1.3），
   然後更新 learned_step（步驟 5），counter += 1，回傳 f_new − f_old。
3. **blind 輪**（counter ≥ num_seeing_steps）：
   a. 存狀態到緩衝 +248（無條件複製，不看 +24 旗標）。
   b. 步長 s = learned_step；max_step>0 時先把 s 夾到
      |s|×max|d| ≤ max_step，**然後** s *= 0.8（硬編碼常數，非參數）。
      故 blind 單步最大座標位移 = 0.8×max_step_size（preset 0.24）。
   c. move(s)（x += s·d），評估 f_new。
   d. **失敗**（f_new > f_old，嚴格大於；相等算成功）：還原狀態、f 還原、
      counter 歸零，**同一迭代改做 quadratic**，再依步驟 5 更新
      learned_step，最後 counter = 0+1 = 1。
   e. **成功**（f_new ≤ f_old）：接受該步，不做 quadratic、不更新
      learned_step，counter += 1。
4. 回傳 f_new − f_old（blind 成功時 ≤ 0；quadratic 路徑同 §1.3）。
5. learned_step 更新（**只在做了 quadratic 的輪**，即 seeing 輪與 blind
   失敗輪）：iter（+0）= 0 時 learned_step = 本輪 quadratic 總步長（+304）；
   iter > 0 時 learned_step = (1−blend)×learned_step + blend×總步長，
   blend = cg_blind_blend_latest（preset 0.5，即指數移動平均）。
   注意總步長可為負（quadratic 落點可為負步長），learned_step 隨之可負，
   blind 步即沿 −d 方向走；learned_step=0 時 blind 步原地不動、f 相等
   算成功、counter 照常遞增（不會觸發校準）。

preset 節奏（blind=50、seeing=2、period=52）：counter 0、1 兩輪 quadratic
校準 learned_step；counter 2..51 共 50 輪盲走 0.8×learned；任一 blind 步
使 f 變差即還原、歸零並立即 quadratic 校準，下一輪 counter=1（再一輪
seeing 後又進 blind）。週期走滿 52 後 counter 取模回 0，重新校準。
邊界：period=0（blind=seeing=0）會 idiv 除以零——preset 不發生，無防護【確定】。

### 1.5 CG 主迴圈與停止判定【確定】

`Optimizer::doBasicCG`（L46550，0x36c9874c0）、`doCG`（L47073，0x36c987e40，
nVars=0 時印錯 exit；結束後重算 f 存 +288）、`forceCGReset`（L46473）、
`knockOutCheck`（L45789，0x36c9867b0；主迴圈內 inline 同邏輯 L46805–46819）。

- 變體：Fletcher–Reeves。初始 d = −g；每輪 line search → endOfIteration
  回呼 → knockOut 判定 → startOfIteration 回呼 → 重算梯度 →
  beta = |g_new|²/|g_old|²（|g_old|² < 1e-30 時 beta=0；1e-30 在
  .rdata 0x36c9e5b10）→ d = beta·d − g_new。
- 梯度：setup 時若 StateContainer 未提供梯度指標，改中央有限差分
  (f(x+eps)−f(x−eps))/(2eps)，eps=+64 固定 1e-4（未註冊、preset 無此項）；
  有解析梯度則用之（ContourSmoother/BezierFitter 何者走哪條不在本項目範圍）。
- **cg_max_iter**：硬上限。iter 自 0 起，每輪末 iter+=1，iter < max_iter
  才續跑，即最多恰 max_iter 次 line search；max_iter ≤ 0 時一輪都不跑。
- **knockOut（cg_min_iter / cg_knock_out_count_down / rel_tol / abs_tol）**：
  每輪 line search 後、算新梯度前判定。基準 f_prev 不是單純上一輪 f：
  每輪末基準更新為 min(f_new, f_prev)，即「迄今最佳 f」式的單調基準
  （L46990）；abs = f_prev − f_new，rel = f_prev > 0 ? abs/f_prev : 0。
  「夠好」= rel ≥ rel_tol **且**（abs ≥ abs_tol 或 abs < 0）。
  夠好 → 計數歸零；不夠好 → 計數+1，計數 **> knock_out_count_down**
  （即連續 knock_out+1 輪不夠好）**且 iter > min_iter**（嚴格大於，
  iter 為 0-based 當輪序號）→ 停止。
  因 abs<0 ⇒ rel<0（f_prev>0 時），preset rel_tol=1e-5 下 f 變差輪
  必為不夠好；abs<0 的豁免只在 rel_tol ≤ 0 或 f_prev ≤ 0（rel=0）時生效。
  無梯度範數收斂判定；line search 回傳值不參與停止判定。
- **cg_iter_for_restart**：每輪更新 d 後，若下降性檢查 −d·g_new ≤ 0，
  或 iter % iter_for_restart == 0 → forceCGReset（beta=0、d=−g_new、
  afterCGReset 回呼、reset 計數+1）。iter=0 必觸發，即第一輪後必重置一次；
  preset phase0 restart=5/10、phase1/2 logo=100（等於/大於 max_iter 時
  實質只有 iter=0 與下降性重置）、logo_aa=25、photo=5。
  iter_for_restart=0 會除以零——preset 不發生，無防護【確定】。
- **eps 參數**（min/max_eps、step_fraction、use_eps_from_step）只影響
  quadratic/seeing 步（§1.3 步驟 1、4、5）；blind 步不讀 eps，
  只受 max_step_size 夾制。eps 初值 max_eps=0.01，第一個 seeing 步即以
  0.01 與 0.02 兩探測點起步（再受 max_step 夾制）。

---

## 2. 分類器決策規則

### 2.1 整體流程與「訓練基底」的位置【確定】

`ParameterClassifier::classifyImage`（L60301，0x36c997d10）：
預設分類（type/quality 欄位 (1,1)、palette mode 欄位 (2,2)，ImageClassification
建構子 L54421）→ `classifyParameters`（L57267，0x36c993c50）算 20 個 float
特徵（物件 +264 起 80 bytes；匯出符號證實 Vec<float,20>）→
`classifyImageType`（L11867，0x36c95d2c0）硬編碼決策樹輸出字串
（"logo 2" / "logo_aa 0|1|2" / "photo 1"，見 §2.4）→
`setImageTypeAndQualityFromString`（L56795）查表轉 enum →
依 type 設 anti-aliased 相關旗標（type≠2 時為真，L60468；enum 對應見 §2.7）
→ PaletteFinder::findPalettes 跑 k=2..12 共 11 個候選調色盤 →
`findOptimalNumColors`（L50883，0x36c98c0e0）組 62 個 double 特徵
（PaletteFinder 物件 +136 起；匯出符號 Vec<double,62>）→
`classifyPaletteMode`（L12121，0x36c95da40）決策樹輸出 "2".."9" 或 "13"（§2.6）。

`correlateBases`（L55410）/`extractStripes`（L55866）/`writeClassification`
（L56313）/`computeFeatureCorrelation`（L55043）/`correlateFeatureBases`
（L55075）/`computeTestCorrelation`（L55373）在偽 C 內**無任何呼叫者**
（僅定義與匯出符號），是離線訓練/診斷碼，不參與執行期分類【確定】。
執行期決策完全是兩棵硬編碼決策樹（閾值為 .rdata double 常數，
classifyImageType 常數表 0x36c9e2680 起逐一讀值驗證與偽 C 一致），
不需要訓練基底資料即可嚴格復刻。

### 2.2 type/quality 特徵 f[0..19]【確定為主，註記者推定】

前置：SignalImage::initialize、BoundaryMask::update8（參數 2）、EdgeImage::update；
16-bin/通道、edge-weight 加權的 ColorHistogram（addColor 權重 =
EdgeImage::getEdgeWeight）；findPeaks（L52466，0x36c98e280）：bin 權重 ≥ 2.0
且 26 連通鄰居（3^4−1，參數傳 1）無權重嚴格大於者 → 峰，峰色 = bin 座標
左移 bin 位移、峰權重另存。zeroOutColor（L52311，0x36c98e0e0）：模式 0 清
單一 bin，模式 1 清 3^4 鄰域 bins。直方圖在三段清零之間不還原
（sla::Array<double,4>::set 只複製物件頭 32 bytes【推定：淺複製】），
故 f17 ≥ f18 ≥ f19 單調遞減【推定，依呼叫順序】。

| # | 定義 |
|---|---|
| f0 | sqrt(mean(s1²))，s1 = SignalImage 陣列 1：每像素與 4 鄰居的 4 通道平方色差和（邊界鏡射索引）【形式確定；鄰居確切集合推定，偽 C 索引運算被截斷】 |
| f1 | sqrt(mean(s2²))，s2 = SignalImage 陣列 2：\|p − 0.25×(4 個鄰居色和)\|²【同上推定】 |
| f2 | 0.5×(prof[4]+prof[0])，prof 為邊剖面平均（§2.3） |
| f3 | 0.5×(prof[3]+prof[1]) |
| f4 | prof[2]（中心差分佔比；剖面已正規化，和為 1） |
| f5 | 邊界像素平均段內色差² /（邊界+非邊界平均之和）；分母 ≤0 時 0。段 = PixelMap 分割，色差 = \|p − 段平均色\|²（4 通道、0–1 尺度），邊界依 BoundaryMask |
| f6 | 全圖平均段內色差²（決策樹未使用） |
| f7 | 邊界像素平均段內色差² |
| f8 | 非邊界像素平均段內色差² |
| f9 | 像素總數 N |
| f10 | 分割段數 + 1 |
| f11 | (段數+1)/N |
| f12 | (段數+1)/sqrt(N) |
| f13 | 相異精確像素顏色數（uint32 集合大小） |
| f14 | E[s²]/E[s]² − 3（超額峰度式；s 見 f15；決策樹未使用） |
| f15 | E_w[s]，s = (Σ_c (p_c − 叢集中心_c))²（**先帶號求和再平方**，非平方和【確定】），叢集 = 最近峰（取前 min(峰數,12) 峰；距離 \|p/255 − 峰色 byte 值\|²，**峰色未除 255**【確定，疑似原版 bug，樹閾值已適應此尺度，復刻須照抄】），中心 = 該叢集 edge-weight 加權平均色，w = edge weight，另加 1e-6 初值 |
| f16 | E_w[s²]（同上） |
| f17 | 清掉峰 bin 後剩餘直方圖權重 / 總權重（決策樹未使用） |
| f18 | 再清掉峰 3^4 鄰域後剩餘 / 總權重（樹的根節點） |
| f19 | 再清掉任兩峰連線插值色（每對峰取 int(16×色距)+3 個插值點、t=j/(點數−1)、四捨五入到 byte）bin 後剩餘 / 總權重 |

無峰時特徵照常計算：峰表被換成單一假峰（色 0、權重 N）【確定 L58018–58077】。

### 2.3 isStrongEdge 與邊剖面【確定】

`isStrongEdge`（L54507，0x36c990880）：取通過 (x,y) 的 6 像素一維剖面
（水平：x−2..x+3 同列；垂直：y−2..y+3 同行），像素 /255，亮度
L = 0.11·c0 + 0.59·c1 + 0.30·c2（c 為儲存通道序，alpha 不計）；
差分 d[i] = L[i+1]−L[i]，i=0..4。d[2] < 0 時全體變號；接著向外截斷：
d[1]<0 ⇒ d[1]=d[0]=0；d[3]<0 ⇒ d[3]=d[4]=0；其餘負值歸零。
**強邊 ⟺ d[2] 為五者最大（同值可）且 d[2] > 門檻**；呼叫端
`computeEdgeProfileFeature`（L54882，0x36c991020）傳門檻 **0.1**
（正規化亮度，嚴格大於）。輸出剖面 d/Σd（恆正規化，非強邊時亦然）。
computeEdgeProfileFeature 對 x=2..W−4、y=2..H−4 每像素兩方向都測，
強邊剖面累加平均；無強邊或 W≤5/H≤5 時 prof 全零。

### 2.4 type/quality 決策樹【確定】

`classifyImageType` 全樹（比較順序與閾值照定義；輸出僅五種：
logo 2、logo_aa 0/1/2、photo 1——**不會輸出 logo 0/1、photo 0/2**）。
ext 為檔名字串尾段（長度 4 查 .bmp/.png；長度 5 查 .jpeg/.tiff
【字串確定；memcmp 運算元順序推定】）。

```
f18 >= 0.0134977:
  f5 >= 0.867741:
    f2 < 0.0124402:
      f4 < 0.984352:
        f3 >= 0.091711 -> logo_aa 2
        f7 < 0.00301763 -> logo_aa 2 ; 否則 photo 1
      否則 -> logo 2
    否則 (f2 >= 0.0124402):
      f0 >= 0.241446:  f3 >= 0.132534 -> logo_aa 2 ; 否則 photo 1
      f3 >= 0.183605:
        f7 >= 0.00268996:  f15 < 1.19829 -> logo_aa 1 ; 否則 photo 1
        否則 -> photo 1
      f2 >= 0.0225216:  f2 >= 0.103327 -> logo_aa 1 ; 否則 photo 1
      f5 >= 0.915114:
        f4 < 0.649337 -> logo_aa 2
        f13 >= 80543.5 -> logo_aa 2 ; 否則 photo 1
      否則 -> photo 1
  否則 (f5 < 0.867741):
    f18 < 0.0649332:
      f15 < 0.0323685 -> logo_aa 2
      f10 >= 9497.5 -> logo_aa 1 ; 否則 photo 1
    f0 >= 0.20806:  f0 >= 0.928628 -> logo_aa 0 ; 否則 photo 1
    f15 < 0.158062 且 f4 < 0.619184 且 f7 < 0.00190362:
      f1 < 0.00002355 -> logo_aa 2 ; 否則 photo 1
    否則 -> photo 1
否則 (f18 < 0.0134977):
  f4 >= 0.960049:
    f18 >= 0.000000516:
      f0 < 0.380912:  f2 >= 0.00114401 -> logo_aa 1 ; 否則 logo_aa 2
      否則 -> logo_aa 1
    f2 >= 0.00130897 -> logo_aa 2 ; 否則 logo 2
  f2 >= 0.0197072:
    f18 < 0.00291393:
      f2 < 0.0285461:
        f4 < 0.674069:  f2 >= 0.0238979 -> logo_aa 1 ; 否則 logo_aa 2
        f18 >= 0.00132773 -> logo_aa 2
        ext ∈ {.bmp,.png,.jpeg,.tiff} -> logo_aa 1 ; 否則 logo_aa 2
      否則 -> logo_aa 1
    f12 < 2.63168:  f2 >= 0.0540923 -> logo_aa 1 ; 否則 photo 1
    f2 >= 0.0380126 或 f0 >= 0.400423 或 f3 >= 0.136656 -> logo_aa 1
    f8 >= 0.000193388 -> logo_aa 2 ; 否則 photo 1
  f18 < 0.00219943:
    f3 >= 0.0923396:
      f2 >= 0.0111265:
        f8 < 0.000665414:
          f9 >= 400368:  f19 < 0.0000003515 -> logo_aa 1 ; 否則 logo_aa 2
          否則 -> logo_aa 2
        否則 -> logo_aa 1
      否則 -> logo_aa 2
    f16 < 0.111529 或 f11 >= 0.00792502 -> logo_aa 2
    f13 >= 57.5 -> logo_aa 1 ; 否則 logo_aa 0
  f0 >= 0.406237 -> logo_aa 2
  f2 >= 0.0162755 -> photo 1 ; 否則 logo_aa 2
```

### 2.5 palette mode 特徵 g[0..61]【確定為主】

候選 k=2..12 各跑 findPalette（doHistogram→doKMeans→computeCost）；
Palette 欄位 +84 = log10(總像素成本+1)（成本為逐像素最近調色盤色
4 通道平方差和）、+88 = (k−2)×cost_per_color、+80 = 兩者和（懲罰後成本）
【確定，computeCost L48834】。下表只列決策樹用到的索引；
其餘（g1=N、g4/g5、g7–g9、g17–g35 排名、g43、g45–g49、g52–g61）同法組裝。

| # | 定義 |
|---|---|
| g0 | 相異精確像素顏色數 |
| g2, g3 | +80 成本最小、次小者的 k（13 元素陣列含 k=0,1 的哨兵 (1e6,−1)，升序排序取前 4） |
| g10..g13 | +84 成本最小四者的值（升序） |
| g14..g24 | 各 k 的 +80 排名（g14=k2 … g24=k12，0-based 含哨兵） |
| g15, g16 | 即 k=3、k=4 的 +80 排名 |
| g25..g35 | 各 k 的 +84 排名 |
| g36 | 直方圖峰數 |
| g37 | 最小峰權重 |
| g38..g48 | 正規化 +84：(cost84[k] − min)/(max − min)，g38=k2 … g48=k12（g39=k3、g40=k4、g41=k5、g42=k6、g44=k8） |
| g49, g50 | +84 成本的 min、max（k=2..12） |
| g51 | k=2 調色盤某 double 陣列的最小值【推定：每色權重/像素數；欄位語意未坐實，閾值尺度為百至千】 |
| g52..g61 | k=3..12 同上（樹未使用） |

分類後副作用【確定】：palette mode enum 第一欄 ≤ 1 時，把選中 k 的
Palette+80 改寫 0、其餘 k 改寫 1.0（L53172–53232，標記選中調色盤）。

### 2.6 palette mode 決策樹【確定】

`classifyPaletteMode` 全樹，輸出字串 "2".."9"、"13"：

```
g50 < 2.69034:
  g50 < 1.73555:
    g51 >= 217.677 -> "2"
    g37 >= 35.25 -> "2" ; 否則 "3"
  g51 >= 995.704 或 g36 < 2.5 -> "2"
  g39 >= 0.351533:
    g13 < 0.938407:  g50 < 2.52056 -> "13" ; 否則 "4"
    否則 -> "13"
  否則 -> "3"
否則 (g50 >= 2.69034):
  g40 < 0.288933:
    g39 < 0.333629 -> "3"
    g15 < 6.5:
      g12 < 2.2514:
        g36 >= 3.5:  g39 >= 0.413465 -> "4" ; 否則 "3"
        否則 -> "3"
      否則 -> "13"
    否則 -> "4"
  g13 >= 2.04511:
    g36 >= 7.5 -> "13"
    g50 < 3.56775:  g51 >= 3296.27 -> "2" ; 否則 "13"
    g41 >= 0.160751 -> "13" ; 否則 "5"
  g15 >= 7.5:
    g36 >= 5.5:
      g3 >= 8.5:  g44 >= 0.129347 -> "9" ; 否則 "8"
      g16 < 6.5 -> "13"
      g42 >= 0.313304 -> "7" ; 否則 "6"
    g41 >= 0.136787 -> "4" ; 否則 "5"
  g51 >= 2004.84:  g0 >= 986 -> "3" ; 否則 "2"
  g36 < 6.5 -> "13"
  g10 >= 1.24186 -> "13" ; 否則 "8"
```

### 2.7 查不到 / 推定彙總

1. **enum 數值映射查不到**：type/quality 與 palette mode 字串經全域
   std::map（image_classification_type_map 等）轉 enum，map 在靜態初始化
   建立、偽 C 無逐項賦值可讀。已知：預設 (type,quality)=(1,1)、
   palette=(2,2)；classifyImage 以 type≠2 設 anti-aliased 相關旗標
   （故 type=2 疑為非 AA 類或旗標語意相反，未坐實）。復刻可自訂 enum，
   以字串輸出為準，不影響決策本身。
2. palette mode 字串（"2".."9"/"13"）的下游語意【推定】：疑為建議顏色數
   上限/模式代號（13 = 超出候選範圍的自動模式）；僅坐實 §2.5 的標記副作用。
3. SignalImage 兩陣列鄰居集合、g51 陣列語意、直方圖淺複製還原與否、
   ext memcmp 運算元：推定（理由見各節），其餘特徵公式與兩棵樹確定。
4. 訓練過程（correlateBases/extractStripes 的基底資料、樹的訓練集）
   不在執行期路徑，依任務範圍不萃取；且無呼叫者，查其資料對復刻無必要。
5. EdgeImage::getEdgeWeight 公式（42/0.0032）不在本項目範圍，
   但 f5/f7/f8/f15/f16 與直方圖加權都依賴它，屬既有黑箱缺口。
