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
