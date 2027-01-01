# 黑箱證據深挖 — engine_project.dll 原理公式

來源：`workspace/user/files/engine_project.dll.c`（Hex-Rays 偽C定義）＋
`workspace/user/files/engine_project.dll` 本體反組譯（objdump -M intel，
ImageBase 0x36c950000，偽C marker 地址即 DLL VA，可直接對位驗證常數載入與呼叫圖）。
只萃取功能證據（公式結構、常數、呼叫關係），不複製原版程式碼。
每項標確定/推定/查不到，並註明證據來源（偽C定義/反組譯常數/呼叫圖）。

## 結論先講：哪些從黑箱變確定

| # | 項目 | 原狀態 | 現狀態 |
|---|---|---|---|
| 1 | GenerativeModel::findPotential | 公式查不到 | **確定**：0.5·Σ像素Σ4通道(rendered−observed)²，crumb 光柵化+coverage 混色，無隱藏常數 |
| 2 | air_pressure_weight=5 | 乘入位置查不到 | **確定**：prior_strength·air·Σ_{小region}(area−目標)²；目標欄位語意推定 |
| 2b | length_barrier_weight=0.1 | 乘入位置查不到 | **確定不存在消費者**（反組譯掃描零命中），不要自創 barrier 項 |
| 3 | EdgeImage 邊權重 | 公式查不到 | **確定**：weight=max(floor, 1−scale·byte/255)，scale=42/floor=0.0032；update 梯度公式確定 |
| 4 | WeightsFinder QP | 分解法查不到 | **確定**：min ½\|Cᵀw−p\|²+0.005\|w\|², sum=1, w≥0，主動集只加不刪，容差 −0.0001 |
| 4b | getHeaviestSegmentId | 判定查不到 | **確定** argmax 無門檻；但欄位疑似原版 bug，實際永遠回 ids[0]（推定） |
| 5 | Bezier stat / findPotential | 公式查不到 | **確定**：stat=原始 SSE（像素²）無正規化；findPotential=SSE+切線懲罰 W·\|unitΔ\|²；3.0 是 Bernstein 係數 |
| 6 | PixelSegmenter 邊界項/affinity | 公式查不到 | **確定**：merge metric 直接與 lambda 比較，**無 lambda×邊界長度**；affinity=\|色−mean\|²+0.5×異label鄰居數 |
| 7 | SubPixel interior/boundary | 公式查不到 | **確定**：interior=對 ref 總 SSE；pixelCost 含 self-weight 雙懲罰；lambda_f 是門檻不乘任何東西 |
| 8 | Optimizer::doCG | 內部未查 | **確定**：Fletcher–Reeves beta、blind 步 0.8×learned、quadratic 線搜尋、knockOut 條件 |
| 9 | punctureCorners / selectKeepers | 判定查不到 | **確定**：硬編碼決策樹（門檻常數 .rdata 逐一驗證），參數不參與；keeper 由 fragment merge/swap 存活邊界決定 |

殘餘推定/查不到（詳見各節）：region 首欄位語意（air 目標）、air 梯度多乘 prior 疑似不一致、
WeightsFinder E 矩陣殘留疑似 bug、切線懲罰 W 註冊點、SubPixel ref 索引語意、
分類器訓練基底（不在本次範圍）。

以下三部分為逐項證據（行號=偽C、VA=DLL 反組譯）。

---
# 黑箱深挖 Part 1：GenerativeModel 能量 / ContourSmoother air·length / EdgeImage

來源：`engine_project.dll.c`（122,557 行 Hex-Rays 偽 C）+ `engine_project.dll` 本體
`objdump -d -M intel` 交叉驗證。只萃取功能證據，公式以自己的話描述，不複製程式碼。
每項標 **確定 / 推定 / 查不到**，並註明證據來源（偽 C 定義 / 反組譯常數 / 呼叫圖 / 參數註冊 / preset 明文）。

## 0. 位址與指標基準（先講清，後面偏移才讀得懂）

- **確定（反組譯）**：偽 C marker 地址即 DLL 虛擬位址（.text VMA `0x36c951000`，
  image base `0x36c950000`），可直接用 `--start-address` 對位。例如
  `VectorImage::updateArea` marker `0x36c96ad80`、GM `findPotential` `0x36c984f30`。
- **確定（偽 C 註冊 + 建構子）**：參數註冊在 CoreEngine 基準上（行 32736–33077），
  但函式內用的是子物件基準，Hex-Rays 還把 `this` 錯位成後面的參數（真 ABI 裡
  `this` 在 rcx，反組譯可證）。換算：
  - `EdgeImage` 子物件 = CoreEngine+112：`edge_weight_scale` = Edge+0（double）、
    `edge_weight_floor` = Edge+8、像素緩衝 Edge+16、寬 Edge+24、高 Edge+28、
    原圖指標 Edge+32（行 20235–20241 建構子、34331 CoreEngine 建構處傳入 +112）。
  - `ContourSmoother` 子物件 = CoreEngine+7648（由多個註冊偏移反推一致）：
    `measurement_types`=CS+8（3×int）、`prior_types`=CS+20、`prior_strengths`=CS+32
    （3×double）、`length_penalty_weights`=CS+56（3×double）、
    `do_puncture_corners`=CS+80、`is_enabled`=CS+92、
    `air_pressure_weight`=CS+120、`perturbation_range`=CS+128、
    `length_barrier_weight`=CS+136、`puncture_flatness_thresh`=CS+144、
    `puncture_corner_thresh`=CS+152、`anti_inv_pot_meas_scale`=CS+160、
    `anti_inv_pot_prior_scale`=CS+168。當前 phase 索引在 CS+1608（0..2），
    regions 陣列指標 CS+1624、nodes CS+1632、VectorImage CS+1680、
    梯度陣列 CS+1576、GM 子物件 = CS+1216（行 13917 建構子、13783 呼叫處）。
  - `GenerativeModel`（GM）欄位：crumb 鏈頭陣列 GM+8（每像素 16B）、
    渲染色緩衝 GM+24（每像素 4×float）、basket GM+40、累積轉角 GM+88、
    regions GM+104、nodes GM+112、原圖 GM+120、像素 region id 圖 GM+128、
    尺寸（交換過）GM+136/+140、coverage 暫存 GM+160（id）/+200（值）/計數 GM+280。

---

## 1. GenerativeModel::findPotential 公式結構

定義行 44428–45024（VA `0x36c984f30`）；`render` 行 45026–45050（VA `0x36c9859a0`）。

### 1.1 回傳值組成（確定）

```
findPotential = 0.5 * Σ_全部像素 Σ_4通道 (rendered[p][c] − observed[p][c])²
```

- 逐像素、逐通道累加，沒有 log、沒有權重、沒有 edge weight、沒有正規化除數
  （不除像素數）。誤差是純平方差，係數恰 0.5。
- 通道數 = 4（Color4，含 alpha 通道一起算；observed 由 byte×(1/255) 轉 float，
  rendered 是 4×float）。alpha 若兩邊同為 1 則貢獻 0，程式不特別排除。
- 證據（偽 C）：像素雙迴圈行 44867–44967，observed 轉換行 44923–44929
  （常數 0.0039215689 = 1/255 float），SSE 差平方四通道求和行 44957–44965，
  回傳 0.5×總和行 44881–44882。
- 證據（反組譯常數）：GM.findPotential 內 rip 相對常數只有 π（`0x36c9e54f0`）、
  2π（`0x36c9e5558`）、−π、0.001（`0x36c9e5580`）、float 1/255（`0x36c9e54e0`）、
  0.5（`0x36c9e5570`）。**沒有其他誤差權重常數**——這點反組譯比偽 C 更硬：
  函式體內不存在藏起來的 scale。
- 證據（呼叫圖）：findPotential 只呼叫清 crumb 容器（`0x36c97dca0`，遞迴 delete
  鏈）、atan2 包裝（`0x36c9c3480`，行 98671–98674 確認就是 atan2）、
  `dropBreadCrumbs` ×2（`0x36c97ff90`）、`closePixel`（`0x36c980f00`）、
  `computePixelColor`（`0x36c982860`），其餘全是 iostream assert 噪音。

### 1.2 rendered 怎麼來：crumb 光柵化 + coverage 混色（確定）

findPotential 不是直接對多邊形求面積，而是每呼叫一次就重建整張渲染圖：

1. 清空 crumb 容器與錯誤集合（行 44542–44550）。
2. 逐 region、逐邊：算邊方向角 atan2(dy,dx)，累積 wrap 到 (−π,π] 的轉角變化
   （行 44645–44809，常數 π/2π），同時對每條邊呼叫 `dropBreadCrumbs`
   把邊段光柵化進它穿過的像素。
   - `dropBreadCrumbs`（行 40214–40950）：DDA 網格穿越——起點取 floor，
     依方向逐格步進，在每個像素格邊界交點處 `dropBreadCrumb`
     （行 40084–40213）塞一顆 crumb：含交點座標（float）、region id、
     當前累積轉角、以及編碼穿越型態的旗標（一般 4、貼格線 133/261、
     貼格點 391，行 40463–40494；crumb 內再依旗標算 0..4 的邊界參數，
     行 40142–40180）。
   - region 總轉角若與 2π 差 > 0.001，該 region id 記入錯誤集合
     （行 44810–44822）——即自交/反轉（inversion）偵測，不進能量值本身。
3. 逐像素：若該像素有 crumb 鏈，先 `closePixel`（行 41235–41363：把同 region
   的 crumb 分組、插入角點、封閉像素內的 region 片段、清掉只有兩顆 crumb
   的退化片段），再 `computePixelColor`（行 42538–43522）算該像素渲染色；
   沒有 crumb 的像素保留 `setup` 預填的硬指派色（見 1.4）。
4. `computePixelColor` 本質（確定）：對像素內每個 region 片段，用其 crumb
   邊界點做鞋帶式求和得 coverage（面積分率，公式含 0.5 係數，行 42820–42861），
   rendered = Σ_r coverage_r × color_r（color 為 region 顏色 byte×1/255，
   行 42908–42921）。最多記 10 個 region 片段（行 42966–42991）。
   - coverage 總和與 1 差 > 0.001 → 該像素標記錯誤（旗標 byte |= 2），
     rendered 直接改寫成 observed 色、回傳 −1（行 43413–43476）——
     即壞像素在能量裡貢獻恰好 0，被靜默排除。
   - coverage 為負 → 標記旗標 |= 1（行 42992–43042），但仍照算。
   - island/parent 關係有額外修正：片段 region 的 parent（region+72）
     與 island 對應不一致時，coverage 在 region 與其 island 之間搬移
     （行 43071–43300）。細節屬拓撲簿記，不改變「coverage 加權混色」本體；
     **推定**：這是處理巢狀 region（洞/島）時避免重複計色的修正。
5. 最後逐像素與 observed 比平方差（1.1）。

### 1.3 與 render / findGradient 的關係（確定）

- `render`（行 45026–45050）= 先 `findPotential`（回傳值寫出），
  再把梯度陣列 memset 清零（反組譯 `0x36c9859be` 呼叫 memset 類函式，
  偽 C 漏了這步），最後 tail-jump `findGradient`。所以 render 是
  「能量+梯度」一次算完的入口，兩者共用 findPotential 剛建好的 crumb 狀態。
- `findGradient`（行 44352–44427）逐像素、只對有 crumb 的像素呼叫
  `findPixelGradient`（行 43523–44351）。
- `findPixelGradient` 的梯度結構（確定）：先 `computePixelColor` 得 rendered，
  殘差 d = rendered − observed（4 通道，行 43793–43813）；對像素內每個
  region 片段算純量 s = 0.5 × Σ_c (color_r[c] − color_island[c]) × d[c]
  （無 island 時第二項為 0，行 43826–43875；0.5 與 coverage 的鞋帶 0.5 對應，
  使梯度與 0.5·Σd² 的能量自洽）；再沿片段邊界把 s 乘上
  `computePartialGradients`（行 39253–39288，線性插值參數 t 與 1−t 的
  偏導，含方向符號）分發到邊的兩個端點 node 的梯度（行 43954–44013、
  44162–44230，另有 crumb 座標本身的直接項行 44018/44237）。
  **沒有 edge weight、沒有額外常數**（反組譯常數僅 1/255、−0.0、0.5）。

### 1.4 setup 的角色（確定）

`setup`（行 39765–39950，VA `0x36c97f720`）：依原圖尺寸配置 crumb 陣列、
渲染緩衝、錯誤旗標陣列；設定 basket 大小（取自 GM+96 所指物件 +80）；
把每個像素的 rendered 預填為其硬指派 region（像素 id 圖 GM+128）的顏色
（行 39871–39908）。所以 findPotential 只覆寫邊界像素，內部像素渲染色
恆等於其 region 色，誤差只來自「region 色 ≠ 原像素色」的量化誤差——
這部分與 node 位置無關，是常數偏移。

### 1.5 能坐實到什麼程度

- **確定**：能量公式、0.5 係數、四通道、無權重無 log、壞像素排除、
  coverage 混色本體、梯度純量結構。偽 C 與反組譯常數/呼叫圖三方一致。
- **推定**：island coverage 搬移的完整拓撲語意；crumb 旗標各 bit 的命名；
  region 顏色（region+20 起 4 byte）的來源（應為分割階段的代表色，
  本批函式只讀不寫）。
- **查不到**：無。GM 能量沒有黑箱常數——黑箱在於 coverage 幾何簿記的
  邊界情況（closePixel/checkInsertCornerNodes/checkCloseRegion/
  cleanOutTwoCrumbRegions 四個輔助函式未逐行展開，屬實作細節而非公式）。

---

## 2. air_pressure_weight / length_barrier_weight 乘入位置

CS 總能量在 `ContourSmoother::findPotential`（行 13217–13870，
VA `0x36c95f090`），梯度在 `findGradient`（行 15917–17122，VA `0x36c962030`）。
先給總式（確定，行號見下）：

```
E = prior_strength[phase] × Σ_邊 prior_term
  + prior_strength[phase] × air_pressure_weight × Σ_{小 region} (area_r − target_r)²
  + measurement_term
  + anti_inv_pot_meas_scale × Σ_{被標記 node} flag_byte × |moved|²
```

### 2.1 prior 項與 anti_inv_pot_prior_scale（確定）

- 逐 region 逐 node 取前/當前/後三點，呼叫當前 phase 的 prior 函式指標
  （CS+1776，`executeCurrentPhase` 行 15710–15729 依 `prior_types[phase]`
  設定：0=Quadratic、3=Angular、1=Sqrt——Sqrt 兩函式是 noreturn 樁，
  行 12306–12384，明說未計入 ce_step、勿用；preset 三 phase 全為 3=Angular）。
- Quadratic（行 12473–12553）：| (p_next−p)/n2 − (p−p_prev)/n1 |²，
  n1/n2 是相鄰兩段的 node 數（存 CS+1744/+1748，由 region 段資訊
  12B/段 讀入，行 13577–13615）。即以「每 node 平均邊向量」的變化為罰。
- Angular（行 12673–12805）：sqrt(2 − 2cosθ + 0.001)
  + length_penalty_weights[phase] × (L2/n2 − L1/n1)²，
  θ 為兩邊夾角，L 為邊長。反組譯常數 2.0（`0x36c9e2c90`）、
  0.001（`0x36c9e2cd8`）佐證。注意 **length_penalty 在 angular 內部**，
  與 length_barrier 是兩回事。
- node 旗標 byte（node+29）bit 0x10 置位時，該 node 改用 Quadratic
  且預乘 anti_inv_pot_prior_scale / prior_strength[phase]
  （行 13646–13662；梯度行 16208–16217、16574–16637 同構），
  之後總和再乘 prior_strength（行 13350）→ 淨係數恰 anti_inv_pot_prior_scale。
  **推定**：0x10 = 反轉風險 node（anti-inversion），這類 node 不用 angular、
  改用 quadratic 並換權重。preset anti_inv_pot_prior_scale = 1.5。
- 其餘 node 的 prior 項淨係數 = prior_strength[phase]
  （preset 依類型 0.02–20 不等）。

### 2.2 air_pressure_weight：只罰小 region 的面積偏離（確定）

- 乘入位置（偽 C）：CS.findPotential 行 13352 先算
  `coef = prior_strength[phase] × *(CS+120)`，逐 region：
  若 region 首欄位（int）> 7 跳過（行 13360）；否則 `updateArea` 後
  累加 `(area − (double)首欄位)² × coef`（行 13371–13374）。
- 證據（反組譯）：CS.findPotential 內 `mulsd xmm7, [r12+0x78]`
  （+0x78=120=air_pressure）僅一處；CS.findGradient 內
  `movsd xmm1, [rsi+0x78]` 兩處（行 16237、16783 對應）。
  GM 函式內無此偏移的浮點使用（GM+120 是原圖指標，勿混）。
- region 首欄位語意：**推定**為原始像素數（target area）。理由：它同時作
  門檻（≤7 才罰）與目標值，量綱與 area（像素²）相同；即 air pressure
  只保護 ≤7 像素的小 region 不被壓扁/膨脹，大 region 不受此項約束。
  欄位無名、寫入處不在本批函式內，故標推定而非確定。
- preset：air_pressure_weight 全類型 = 5（建構子預設 1.0，行 13929；
  preset 明文覆寫）。係數再乘 prior_strength，故實際權重 5×prior_strength。
- 梯度（確定，行 16237–16370）：純量 2×coef×(area−target)，
  沿 region 邊逐邊分發：對邊 (i→next)，node i 得
  scalar×(−0.5×swap(p_next))、node next 得 scalar×(+0.5×swap(p_i))
  （常數向量 −0.5/+0.5 在 `0x36c9e2d90`/`0x36c9e2da0`，反組譯佐證），
  合起來即鞋帶面積對 node 位置的解析梯度（旋轉 90° 的鄰點差）。
- **疑似原版不一致（推定，需實測）**：梯度裡 air 項在行 16241 已含
  prior_strength，之後行 16779 又把整個梯度陣列乘 prior_strength，
  使 air 梯度淨係數變 prior_strength²×air，而能量只有 prior_strength×air。
  prior 項因預除/不預乘的安排恰好自洽，唯 air 項多乘一次。
  第二處 air 載入（行 16783–16784）在 GM 梯度呼叫前、偽 C 中未見消費，
  **推定**為死載入或 Hex-Rays 參數錯位。復刻時若要「跟原版相同」，
  應照梯度實作（多乘一次），不要自行修正——但先以數值梯度檢查實測確認。

### 2.3 length_barrier_weight：查不到消費者（確定其不存在於能量/梯度）

- 註冊 CS+136（行 33000–33005），建構子預設 0.1（行 13945，
  位元型 0x3FB999999999999A），preset 全類型 0.1。
- 偽 C 全檔搜尋：CS 範圍（行 12280–17122）內 +136 只出現在建構子寫入；
  findPotential / findGradient / angular / quadratic / execute 均無讀取。
- 反組譯：CS.findPotential、CS.findGradient、angular 梯度
  （`0x36c95e7d0` 起）三處掃描 `[reg+0x88]`（+0x88=136）**零命中**；
  對照 +0x78（air）有命中，證明掃描有效。
- 結論：**確定** length_barrier_weight 在本 DLL 的 CS 能量與梯度中
  不被消費，是註冊了但無作用的參數（或消費者在未反編譯的 inline 路徑，
  但反組譯位移掃描已排除本批函式）。不要自創 barrier 項
  （例如 1/L 或 log barrier）——原版沒有。
  與它名字相近、真正有作用的是 angular 內的 length_penalty_weights（2.1）。

### 2.4 updateArea 與面積進能量（確定）

- `VectorImage::updateArea`（行 24210–24255，VA `0x36c96ad80`）：
  對 region 的 node 環做鞋帶求和 Σ (x_i·y_{i+1} − y_i·x_{i+1})，
  乘 0.5（反組譯常數 0.5 @`0x36c9e3538`）寫入 region+8（double）。
  有號面積，符號依環繞方向；node 數 ≤0 時寫 0。
- 面積只經 2.2 的 air 項進能量；梯度不重算 updateArea，
  直接用 region+8 的現值（行 16254）——即梯度依賴先前 findPotential
  或其他路徑更新過的面積，順序耦合是原版行為。
- `computeInsideNormal`（行 24388–24495）：取 node 前後鄰點的單位邊向量，
  組合出內法線並正規化（兩候選取模長大者、符號以叉積校正）。
  呼叫圖上只被行 24823 一處呼叫，**不在 CS 能量/梯度路徑內**（確定）。

### 2.5 measurement 項與 anti_inv_pot_meas_scale（確定）

`measurement_types[phase]`（CS+8+4·phase，行 13775）三選一：

- =1：加 GM.findPotential（行 13778–13789，GM 子物件 CS+1216）；
  梯度加 GM.findGradient（行 16790–16793）。preset 中 logo_aa 三類型
  （type 3/4/5）為 1，其餘為 0。建構子預設 (1,1,1)（行 13923 的
  xmmword `0x36c9e2d10` 反組譯讀出 int (1,1,1,1)），preset 覆寫。
- =2：Σ_node max(0, |moved|−0.7)²（行 13795–13814；常數 0.7
  @`0x36c9e2cc0` 反組譯佐證）。moved = 當前位置 − 原始位置
  （node+16/+20 的 float，`getMovedVector` 行 24372–24386）。
  梯度為 2(1−0.7/|moved|)·moved（|moved|>0.7 時，行 16802–16819）。
- =0：Σ_node |moved|²（行 13818–13830），梯度 2·moved（行 16879–16900）。
  即不開 GM 時，量測項退化為「node 不許離開原位」的彈簧。
- 之後無論哪種，再加 anti 項：node 旗標 byte（node+30）非零者
  加 anti_inv_pot_meas_scale × flag × |moved|²（行 13831–13854，
  CS+160；反組譯 `mulsd [r12+0xa0]`），梯度 2×scale×flag×moved
  （行 16836–16862）。preset scale = 1.5（建構子預設 0.75，行 14013）。
  **推定**：node+30 是反轉標記計數（flagInversionNodes 寫入），
  把被標記 node 釘回原位防反轉。
- 若 regions 數為 0，prior+air 部分被清零（行 13771–13772 的 ×0.0），
  只剩 measurement+anti 項。
- `executeCurrentPhase`（行 15639–15825）：phase 未啟用或已完成則跳過；
  依 prior_types 設函式指標、把該 phase 的 OptimizerSettings
  （216B/phase）複製到工作區、呼叫 Optimizer::doCG（行 15757），
  之後若 do_puncture_corners[phase] 則 punctureCorners（行 15772–15774）。
  能量/梯度即 doCG 透過 CS 虛表回呼 findPotential/findGradient。

---

## 3. EdgeImage::getEdgeIntensity / getEdgeWeight / update

### 3.1 getEdgeWeight 有定義（確定）

全檔 9 處提及：宣告行 149/191、**定義兩處**——行 20298–20335
（VA `0x36c966620`，以線性索引取像素）與行 22542–22584
（VA `0x36c968ec0`，以 (x,y) 經 indexOf 取像素），呼叫處行 49471、
52886、57726、58400、58784（Segmenter/SubPixel 路徑，非 GM/CS）。
兩定義公式相同：

```
intensity = edge_byte / 255
weight    = max(edge_weight_floor, 1 − edge_weight_scale × intensity)
```

- 證據（偽 C）：行 20330–20334 / 22579–22583。
- 證據（反組譯）：`0x36c966620` 處依序 movsd [rcx]（scale）、
  cvtsi2sd byte、divsd 255（常數 @`0x36c9e34c0`）、mulsd、
  movsd 1.0（@`0x36c9e34c8`）、subsd、movsd [rcx+8]（floor）、maxsd。
  與偽 C 逐指令對應，欄位偏移 +0/+8/+16 坐實。
- `getEdgeIntensity` 同樣兩定義（行 20264–20297 VA `0x36c966550`、
  行 22500–22541 VA `0x36c968de0`）：只回 byte/255，不含 scale/floor。
- `setSize`（行 20244–20263）：尺寸變才重配 byte 緩衝，無公式。

### 3.2 scale/floor 的值：建構子預設 vs preset（確定）

- 建構子（行 20235–20241，VA `0x36c9664a0`）把 xmmword @`0x36c9e34b0`
  一次寫入 +0/+8；反組譯讀 .rdata 得 **scale=50.0、floor=0.01**。
- preset 明文（10 組全同）：**scale=42、floor=0.0032**，經參數檔覆寫。
  任務問的 42/0.0032 就用在 3.1 公式，沒有其他乘入點
  （註冊行 32736–32753，CoreEngine+112/+120 = Edge+0/+8）。
- 效果量級（確定，算術）：weight 隨 intensity 線性下降，
  intensity ≥ (1−0.0032)/42 ≈ 0.0237（edge_byte ≥ 7）即觸底 0.0032；
  byte=6 時 weight≈0.0118，byte=0 時 =1。即幾乎二值化：
  有邊處權重 ~0.003、無邊處 ~1，過渡帶只有 byte 0–6。

### 3.3 update 如何算 edge 圖（確定）

`EdgeImage::update`（行 27483–27838，VA `0x36c96e8c0`），原圖取自 Edge+32：

```
對每像素 p：
  S = Σ_{q ∈ {上,下,左,右} 鄰居} Σ_{c=0..3} ((I[q][c] − I[p][c]) / 255)²
  edge_byte[p] = clamp( trunc( sqrt(S) × 255 / 3.464101615137754 ), 0, 255 )
```

- 四鄰居、每鄰居四通道平方差全加（行 27638–27774）；邊界鄰居以鏡射
  取對側一格（上邊界取下一列等，行 27647、27683、27688、27753），
  不是複製邊緣、也不是補零。
- 歸一化常數 3.464101615137754 = √12（反組譯常數 @`0x36c9e3560`；
  255 @`0x36c9e34c0`、1/255 float @`0x36c9e349c` 佐證）。
  **推定**：√12 對應「4 鄰居 × 3 通道、每差最大 1」的理論最大值，
  但實作加了第 4 通道（alpha），故 S 理論上可超過 12、靠 clamp 截頂；
  alpha 恆定時第 4 通道貢獻 0，恰與 √12 自洽。
- 無模糊、無 Sobel 權重、無方向性——就是四鄰居色差的歐氏範數。
  intensity 因此是「與鄰居有多不同」的純量，byte 量化後再除 255 使用。

---

## 4. 反組譯交叉驗證彙總

| 函式 | VA | 常數（.rdata） | 呼叫關係 | 結論 |
|---|---|---|---|---|
| GM.findPotential | 0x36c984f30 | π, 2π, −π, 0.001, 1/255f, 0.5 | atan2, dropBreadCrumbs×2, closePixel, computePixelColor | 誤差無隱藏權重（確定） |
| GM.findPixelGradient | 0x36c983cd0 | 1/255f, −0.0, 0.5 | computePixelColor, computePartialGradients×2 | 梯度純量 0.5·ΣΔcolor·殘差（確定） |
| GM.render | 0x36c9859a0 | — | findPotential → memset 清零 → jmp findGradient | 能量+梯度共用 crumb 狀態（確定） |
| GM.setup | 0x36c97f720 | 1/255f | setBasketSizeAndReset | 預填硬指派色（確定） |
| GM.dropBreadCrumbs | 0x36c97ff90 | 2^52（floor 技巧）, 1, 2, 2π, 5 | dropBreadCrumb×9 站點 | DDA 網格穿越（確定） |
| CS.findPotential | 0x36c95f090 | 0.7 | quadratic×2, updateArea, getMovedVector×3, GM.findPotential | +0x78 air 命中、+0x88 barrier 零命中（確定） |
| CS.findGradient | 0x36c962030 | ∓0.5 向量, 0.7, 1.0 | quadraticGrad×2, GM.findGradient | air 兩載入、barrier 零命中（確定） |
| CS.angularPot | 0x36c95e580 | 2.0, 0.001 | sqrt 錯誤樁 | sqrt(2−2cosθ+0.001)+length_penalty 項（確定） |
| CS.executePhase | 0x36c961af0 | — | Optimizer::doCG, punctureCorners | prior 函式指標在此設定（確定） |
| CS.ctor | 0x36c95fab0 | 1.0, 0.0001/0.001, 0.3 | GM 建構（CS+1216） | 預設值：air=1, barrier=0.1, anti_meas=0.75, anti_prior=1（確定） |
| VI.updateArea | 0x36c96ad80 | 0.5 | Array 存取器 | 鞋帶有號面積（確定） |
| VI.computeInsideNormal | 0x36c96b040 | — | Array 存取器 | 不在能量路徑（確定） |
| Edge.ctor | 0x36c9664a0 | xmmword (50.0, 0.01) | — | scale/floor 預設（確定） |
| Edge.getEdgeIntensity | 0x36c966550 / 0x36c968de0 | 255.0 | — | byte/255（確定） |
| Edge.getEdgeWeight | 0x36c966620 / 0x36c968ec0 | 255.0, 1.0 | —（indexOf 版） | max(floor, 1−scale·intensity)（確定） |
| Edge.update | 0x36c96e8c0 | 1/255f, 255.0, √12 | — | 四鄰居四通道色差範數（確定） |

## 5. 查不到 / 殘餘不確定

1. **length_barrier_weight 消費者：查不到，且證據指向不存在**
   （偽 C 無讀取 + 反組譯位移零命中）。原因：參數註冊與預設/preset 都在，
   但能量與梯度都不用。復刻應保留參數、不用它。
2. **region 首欄位（air 目標）語意：推定**原始像素數。欄位無名、
   寫入處不在本批範圍；門檻 ≤7 與量綱是主要證據。
3. **air 梯度多乘 prior_strength：推定原版不一致**，需數值梯度實測
   決定復刻是否照抄。
4. **node 旗標 bit 0x10（+29）與計數 byte（+30）命名：推定**反轉相關，
   寫入在 flagInversionNodes 一帶，未逐行展開。
5. **island coverage 搬移細節：推定**拓撲修正，公式本體不受影響。
6. Hex-Rays 參數錯位使偽 C 簽名不可信（this 被擠到後面參數）；
   本報告的欄位偏移以反組譯 rcx 基準與註冊偏移交叉校正，
   函式簽名語意（誰是 region id、誰是座標）屬推定重建。

---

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

---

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
