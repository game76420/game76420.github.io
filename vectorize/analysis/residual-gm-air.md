# 殘餘深挖：GenerativeModel crumb 簿記 + air_pressure target + anti-inversion

來源：`engine_project.dll.c` 偽 C（行號）＋ `engine_project.dll` 反組譯
（ImageBase 0x36c950000，marker 即 VA）。只萃取公式/結構/常數，不複製程式碼。
先讀 blackbox-evidence.md Part1、algorithm-evidence.md §4；本文補其未逐行展開處，
並更正三處舊結論（見 §0）。

## 0. 對舊報告的更正（確定）

1. **負 coverage 不是「仍照算」**：computePixelColor 中任一片段 coverage<0
   且該 region 節點數 ≥5 時直接判壞像素排除（不做 island 修正）；
   island 修正後仍有負 coverage 或總和偏離 1 超過 0.001 也排除（§1.6）。
2. **anti-inversion prior 是「附加」不是「取代」**：node 旗標 0x10 時
   Quadratic 項以 anti_inv_pot_prior_scale 淨係數**額外加上**，
   之後照常再加 phase prior（大 region）或 Quadratic（小 region，§2.3）。
3. **air 梯度沒有多乘 prior_strength**：梯度順序是 prior 梯度累加 →
   整體乘 prior_strength → 才加 air 梯度（係數已含 prior_strength×air），
   與能量自洽。舊報告「多乘一次」是讀序誤判（§2.2）。

函式位址速查：GM setup 0x36c97f720、dropBreadCrumb 0x36c97fd30、
dropBreadCrumbs 0x36c97ff90、insertCornerNode 0x36c980a30、
insertCornerNodes 0x36c980ae0、checkInsertCornerNodes 0x36c980c80、
checkCloseRegion 0x36c980de0、closePixel 0x36c980f00、
cleanOutTwoCrumbRegions 0x36c97e690、computePixelColor 0x36c982860、
findPotential 0x36c984f30、findPixelGradient 0x36c983cd0；
CS findPotential 0x36c95f090、findGradient 0x36c962030、execute 0x36c961ec0
（行 15827）、afterMove 0x36c95de60；
VectorImage updateArea 0x36c96ad80、flagInversionNodesForRegion 0x36c96bb30、
flagInversionNodes 0x36c96c240、computeBaseSignOffset 0x36c96b7d0（行 24769）、
findIntersectionCrossProductSign 0x36c967470、OnUnitCircle 0x36c967720、
findRayIntersectionCrossProductSign 0x36c967900、setNodeInversionState 0x36c9672e0；
Segmenter::buildRegions 0x36c9aa9d0。

---

## 1. GenerativeModel crumb 光柵化簿記

### 1.1 資料結構（確定）

- **Crumb 步長 40B**（getNextCrumb 行 39957、memoryUsed 行 41440 以 40 計）：
  +0 next 指標；+8 旗標 int；+12 segment 索引 id（region 內節點序號，
  checkInsertCornerNodes 行 41131 以 `(id+1)%nodeCount` 判定相鄰坐實；
  插入的角點 id=-2）；+16 region id；+20 x float；+24 y float；
  +28 邊界參數 s float（見 1.3，非邊界點為 -1）；+32 累積轉角 float
  （dump_crumb 表頭 `id|regid|NEChv| x y squarians other_region`，行 38655 起，
  +32 以度印出；「squarians」欄對應 +28 的 s）。
- **旗標 bit**（dump_crumb 行 38775–38791 逐 bit 印字坐實）：
  0x01=E（在像素邊界上，s 有效）、0x02=C（在格點/角上）、0x04=N（節點點）、
  0x80=h（水平格線）、0x100=v（垂直格線）；另 0x08=插入角點專用
  （insertCornerNode 旗標 0x18b=E|C|h|v|0x08，行 40979）、
  0x10=邊終點（見 1.2 終點旗標比起點多 0x10；命名推定為 end 標記，
  無任何讀取處以 0x10 分支——grep 全 GM 範圍只有 findPixelGradient
  讀 crumb 旗標 0x10 行 43892/44107，屬梯度分發條件）。
- **像素格 16B**：head+tail 兩指標（GM+8 陣列，維度 GM+16/+20）；
  dropBreadCrumb 尾端 append（行 40196–40201），鏈序＝投放序。
- **Basket 分配**：crumb 從 basket 池依序取（GM+40：basket 陣列/目前 basket/
  basket 內索引/basket 大小，行 39957–40083），不逐顆 malloc；
  basket 大小取自 GM+96 所指物件 +80（setup 行 39861 附近）。
  findPotential 開頭整池重置（sub_36C97DCA0 清鏈、計數歸零，行 44542–44550）。
- GM 欄位補齊：+24 渲染色 Array2（維度 +32/+36）、+72 錯誤旗標 byte Array2
  （維度 +80/+84）、+88 目前累積轉角 double、+104 regions、+112 nodes、
  +120 原圖、+128 像素硬指派 region id 圖、+136/+140 交換過的維度、
  +152 除錯用 s 暫存（只被 outputErrorStats 讀）、+160 片段 region id[10]、
  +200 片段 coverage[10] double、+280 片段數、+284 island parent 候選、
  +288 待查反轉 region 集合（std::set）、+336 closePixel 呼叫計數、
  +340 負 coverage 計數、+344 多 parent 衝突計數、+348 總和錯誤計數
  （setup 清 +340 起 16B，行 39780）。

### 1.2 dropBreadCrumbs：DDA 網格穿越（確定，行 40215–40950）

輸入 region id 與起訖節點序號（a12/a13），座標取自 nodes 陣列（步長 48B，
+0/+8 為 double x/y），region 節點 id 表 region+24、節點數 region+32。

1. **起點 crumb 必投**：像素 = floor(p0)，但 p0 在格線上且方向為負時該軸 −1
   （投進線段實際進入的像素）。旗標：內部點 4（僅 N，s=-1）；
   垂直格線 261（E|N|v）；水平格線 133（E|N|h）；格點 391（E|C|N|h|v）
   （行 40463–40494）。座標存 p0 本身，id=起點序號，轉角=GM+88 現值。
2. **步進迴圈**：每輪由目前交點算到下一條垂直/水平格線的參數 t_x、t_y
   （floor/ceil 以 2^52 技巧，行 40441 起；dx=0 或 dy=0 時該 t 哨兵值 2.0）。
   t_x、t_y 皆 ≥1 結束。取較小者為交點（t_y>t_x 走垂直格線，
   t_y≤t_x 走水平格線，平手落入水平分支但交點兩座標皆整數→角點分支）。
   - 一般穿越：在格線兩側像素各投一顆（垂直線：(i,j) 與 (i−1,j)，
     旗標 257=E|v；水平線：(i,j) 與 (i,j−1)，旗標 129=E|h），
     座標同為交點、id 同為起點序號（行 40707–40756）。
   - 角點穿越（交點兩座標皆整數）：四個相鄰像素各投一顆，
     旗標 387=E|C|h|v（無 N），座標同為格點（行 40611–40706）。
3. **終點 crumb 條件投**：僅 p1 在格線上才投，像素 = floor(p1)，
   方向為正時該軸 −1（投進線段來向像素）；旗標 = 起點型旗標 +0x10：
   水平 149、垂直 277、格點 407（行 40809–40893）。
   p1 為內部點不投——由下一條邊的起點 crumb（旗標 4）標記該節點。
4. **投放前置檢查**（dropBreadCrumb 行 40131）：像素索引越界直接不投
   （靜默丟棄，圖外線段不產生 crumb）。

### 1.3 邊界參數 s（確定，dropBreadCrumb 行 40142–40180）

僅 E 旗標時計算，否則 s=-1。s 是像素周長參數，範圍 [0,4]，角點依序
0=(i,j)、1=(i+1,j)、2=(i+1,j+1)、3=(i,j+1)、4 回到 0：
上邊（y=j）s=x−i；右邊（x=i+1）s=1+(y−j)；下邊（y=j+1）s=3−(x−i)；
左邊（x=i）s=4−(y−j)。insertCornerNode 以 s=角序號 0..3、
座標 (i+(s∈{1,2}), j+(s∈{2,3})) 坐實同一約定（行 40971–40981）。

### 1.4 findPotential 的投放順序與轉角（確定，行 44429–44865）

- 逐 region（節點數須 ≥2，=0/1 觸發 assert）：邊 0 先投（累積轉角清零），
  之後 k=1..n 依序投邊 k%n；每投一邊前先把該邊方向角 atan2(dy,dx)
  與前邊的差 wrap 到 (−π,π] 累加進 GM+88。**邊 0 因此投兩次**
  （轉角 0 與總轉角各一次），在像素鏈中形成閉合。
- region 總轉角與 +2π 差 >0.001 → region id 記入 GM+288 集合
  （行 44810–44822），供 checkFlaggedRegionsForInversions 後續標記 node；
  能量值本身不受影響。注意期望值是 +2π（環繞方向符號固定，
  反向環總轉角 −2π 必然被記入）。
- 之後逐像素：鏈非空才 closePixel + computePixelColor（行 44890–44894）；
  空鏈像素保留 setup 預填的硬指派 region 色，照常進 SSE。

### 1.5 closePixel：封閉像素內片段（確定，行 41236–41363）

反覆處理鏈首的同 region 連續段（run）：

1. 找第一對相鄰同 region 的 crumb；其前的單顆異 region crumb 被
   head 指標跳過（從鏈上丟棄，留在 basket 不回收）。
2. 對 run 內每顆 crumb 呼叫 checkInsertCornerNodes（行 41081–41146）：
   本顆與下一顆皆 E、且非「同 segment」也非「相鄰 segment 且 s 相同」、
   且非「兩顆皆 C 且同 x 或同 y」時，在兩者之間插入角點。
3. checkCloseRegion（行 41161–41221）：run 尾與 run 首皆 E、且非
   「尾 id+1≡首 id (mod n) 且 s 相同」時，插入角點把片段沿像素周長封閉。
4. insertCornerNodes（行 40987–41072）插入方向由**轉角差符號**決定：
   Δ=angle_next−angle_cur（cur id>next id 時 +2π）；
   Δ≥0 沿 s 遞增插入 floor(s_cur)+1 .. ceil(s_next)（s_cur>s_next 時上限 +4）
   的整數角（mod 4）；Δ<0 沿 s 遞減插入 ceil(s_cur)−1 .. floor(s_next)
   （s_next>s_cur 時下限 −4）。插入角點 id=-2、轉角欄 0、旗標 0x18b。
5. 全部 run 處理完後 cleanOutTwoCrumbRegions（行 38956–39077）：
   刪除長度 ≤2 的同 region 連續段（含鏈尾段），≥3 才保留。
   cleanOutSingleCrumbRegions/startNewRegion 全檔無呼叫者（死碼，確定）。

### 1.6 computePixelColor：coverage 與壞像素（確定，行 42538–43522）

- 無 crumb：回傳 1.0，渲染色不動（setup 預填值）。
- 有 crumb：渲染色先清零；依鏈上**連續同 region 段**逐片段計算
  （同 region 非連續出現＝多個片段、多個條目；條目上限 10，
  超過觸發 Vec 界限 assert，行 42966）。
  coverage = 0.5·Σ (x_k·y_{k+1} − y_k·x_{k+1})，鞋帶閉合（尾接首），
  **絕對座標、float 累加、無 abs、無 clamp**（行 42820–42861）。
  符號由環繞方向決定，正常 region 應為正。
  渲染色 += (float)coverage × region 色（region+20 起 4 byte ×1/255）。
  片段 id/coverage 寫入 GM+160/+200 陣列供梯度用，總和累加。
- **壞像素判定（三條，任一成立即排除）**：
  a. 任一片段 coverage<0 且該 region 節點數 ≥5（行 42992–43060）：
     錯誤旗標 |=1、計數 GM+340++，跳過 island 修正直接排除。
     （節點數 <5 的負 coverage 不觸發此條，進 island 修正流程。）
  b. 總和 |Σ−1|>0.001 且未觸發 (a)：先做 island 修正（1.7），
     修正後仍有任一 coverage<0 → GM+340++ 排除（行 43309–43321）。
  c. island 修正後 |Σ−1| 仍 >0.001：旗標 |=2、GM+348++ 排除
     （行 43413–43476）。
  排除動作（確定）：該像素各片段 region 逐一 flagRegionForInversionCheck
  記入 GM+288 集合、像素 crumb 鏈 head 清零（梯度因此跳過此像素）、
  渲染色改寫為原圖色（SSE 貢獻恰 0）、回傳 −1。
- 正常：回傳總和 Σ（≈1）。findPotential 不使用回傳值；
  findPixelGradient 重呼叫 computePixelColor 後使用 GM+160/+200 條目。

### 1.7 island/parent coverage 修正（確定流程，行 43066–43308）

parent 欄位 = region+72（dump_islands 印字 "parent:" 行 39201 坐實名稱；
buildRegions 初始化 −1 行 77435；寫入者偽 C 未定位，查不到——
疑在 BoundaryTracer 以結構偏移寫入，grep `+72)=` 無命中）。

僅在總和偏離且未觸發 1.6(a) 時執行：
1. 掃描片段 1..n−1（**跳過片段 0**）：parent≥0 且 parent 不在片段 id 表中者，
   第一個記為候選 GM+284；之後出現不同候選只計數 GM+344++，保留第一個。
2. 候選存在：追加片段 (候選, coverage=+1.0)，渲染色 += 候選色，總和 +=1。
3. 逐片段 r（parent p_r）：p_r 在片段表中 → 該表項 coverage −= cov_r、
   渲染色 −= cov_r×色(p_r)、總和 −= cov_r（子片段從父片段挖除）；
   p_r<0 且候選存在 → 渲染色 −= cov_r×色(候選)、總和 −= cov_r，
   且 coverage 寫入槽位索引 = **目前片段數 count**（反組譯
   0x36c982eb6 取 [rsi+0x118]=count、0x36c982ef2 以 count 為索引減，
   確定不是 count−1）——追加的候選表項在 count−1，故其儲存 coverage
   停留在 1.0 不被扣減，疑似原版 off-by-one；渲染色與總和則正確扣減，
   差異只影響之後梯度讀到的候選 coverage。復刻須明示照抄或修正。
   p_r≥0 但不在表中且非候選路徑：不處理。

### 1.8 像素貢獻條件彙總（確定）

像素進 SSE 的渲染色來源三選一：無 crumb→硬指派色；有 crumb 且正常→
coverage 混色；壞像素→原圖色（貢獻 0）。梯度只處理鏈非空像素，
壞像素鏈已被清零故梯度為 0。能量公式本身（0.5·ΣΣ(rendered−observed)²）
與梯度純量結構見 blackbox Part1 §1，未變。

---

## 2. air_pressure target 與 anti-inversion

### 2.1 region 首欄位語意（確定，原推定升級）

region 步長 144B，首欄位 int = **原始 segment 像素數**：
Segmenter::buildRegions（行 77243–77400）逐 region 初始化
（+0=0、+8 area=0、+16=0、+20 色=0、+24/+32 節點表、+40/+48、+56/+64
輔助表、+72 parent=−1、+136=INT_MAX），再以虛擬呼叫取 segment 物件，
寫入 region+20=getColorUc 色、**region+0=segment+8**、region+16=segment+28。
segment+8 為像素計數三方坐實：PixelSegment::addPixelF ++（行 105097）、
swapPixel −− 且歸零時 segment 總數 −1（行 62402）、mergeSegments +=（行 62502）；
SubPixelSegment::addPixelF/clearStats 同偏移（行 106121/106175）。
region+16 = segment+28（推定 palette 索引，欄位無名）。
area 目標即此像素數，不經任何縮放；buildRegions 之後無其他寫入處
（grep 144 步長函式清單核對，確定）。

### 2.2 air 項能量/梯度（確定）

- 能量（CS.findPotential 行 13352–13380）：coef=prior_strength[phase]×
  air_pressure_weight（CS+120，preset 全 5、ctor 預設 1.0 行 13929）；
  僅 region+0 ≤7（小 region）參與：先 updateArea 重算鞋帶有號面積
  region+8（0.5·Σ(x_i·y_{i+1}−y_i·x_{i+1})，行 24211），
  加 coef×(area−像素數)²。>7 完全跳過（不更新 area）。
- 梯度（CS.findGradient 行 16237–16370）：prior 梯度先整體乘
  prior_strength（行 16779 附近），**之後**加 air 梯度：
  純量 2×coef×(area−像素數)，逐邊 (i→next) 分發
  node i += 純量×(−0.5·swap(p_next))、node next += 純量×(+0.5·swap(p_i))
  （swap=(y,x)，常數向量 ∓0.5 在 0x36c9e2d90/0x36c9e2da0）。
  與能量解析梯度一致，無多乘（更正舊報告）。
  注意梯度不重算 updateArea，用 region+8 現值——依賴先前 findPotential
  更新過的面積，順序耦合為原版行為（確定）。
- 小 region 同時影響 prior 形式（2.3）與 air 參與，門檻同為 ≤7，
  比較對象同為 region+0 像素數（非節點數）。

### 2.3 anti-inversion 兩項與 0.7/1.5 使用處（確定）

參數：anti_inv_pot_meas_scale CS+160（preset 1.5、ctor 0.75 行 14013）、
anti_inv_pot_prior_scale CS+168（preset 1.5、ctor 1.0 行 14014）。
0.7 為硬編碼常數（.rdata 0x36c9e2cc0），**只**用於 measurement_type=2
的位移死區，與 anti-inversion 無關（舊 algorithm-evidence 誤連）。

每節點（region 內序號 k，前/當前/後三點，ce_step 取 segment 表
region+40、12B/段、+8 欄位寫入 CS+1744/+1748）prior 累加順序
（findPotential 行 13640–13710、findGradient 同構行 16570 起）：
1. node 旗標 byte+29 bit 0x10 置位 → 額外加
   QuadraticPrior × (anti_inv_pot_prior_scale/prior_strength[phase])，
   之後總和乘 prior_strength，淨係數 anti_inv_pot_prior_scale=1.5。
2. region 像素數 ≤7 → 加 QuadraticPrior（淨係數 prior_strength）；
   >7 → segment 表該段旗標 byte bit0 未置位時加 phase prior
   （preset Angular），置位則不加。
   故小 region 被標記 node 的 Quadratic 淨係數 = prior_strength+1.5；
   大 region 被標記 = 1.5×Quadratic + Angular（附加非取代）。
3. measurement 項（CS+8 三 phase 值）：type1=GM 能量/梯度；
   type2=Σ max(0,|moved|−0.7)²，梯度 2(1−0.7/|moved|)·moved
   （|moved|>0.7 才有）；type0=Σ|moved|²，梯度 2·moved。
   moved = 目前位置 − 原始位置（node+16/+20 float，getMovedVector 行 24372）。
   preset 僅 logo_aa 三類型 type1，其餘 type0；type2 無 preset 使用
   （查不到啟用路徑，參數可由設定檔改）。
4. anti meas 項：node+30 byte 非零者加
   anti_inv_pot_meas_scale × node+30 × |moved|²（行 13831–13854），
   梯度 2×scale×node+30×moved。node+30 由標記時寫入固定值 3（2.4），
   故實際係數 1.5×3=4.5，隨衰減降為 3.0、1.5 後停在 1（見 2.5）。

### 2.4 flagInversionNodes 判定（確定，行 24988–25435）

node 48B：+0 目前位置 double2、+16 原始位置 float2、+28/+29 旗標 byte
（+29 低 nibble 為反轉相關）、+30 anti meas 權重 byte、
+32 出現表指標（(region,序號) 對陣列）、+40 出現數。
setNodeInversionState（行 20975）：state bit1 置位 → +30=3、+29|=0x16
（bit1+bit2+bit4），回傳 bit1 原先是否未置位；否則 +29|=0x04 回傳 0。
即 bit2(0x04)=已檢查、bit1(0x02)=反轉、bit4(0x10)=anti prior 觸發，
三者由同一次標記同時寫入（確定）。

flagInversionNodes（全域）：先把所有 node+30>1 者 −1（衰減，停在 1），
再逐 region 呼叫 flagInversionNodesForRegion，回傳新標記總數。
CS.execute 在三 phase 後、is_anti_aliased 時呼叫一次（行 15895 附近）；
afterMove（行 12390 起）每步呼叫 checkFlaggedRegionsForInversions
（只查 GM 記入集合的 region），或每 CS+176（ctor 預設 10，行 14006）
步呼叫全域 flagInversionNodes；有新標記則 forceCGReset，
puncture phase 則 decrementNodeCounts+checkFlagged 後 resetBestYet。

flagInversionNodesForRegion(region r)：
1. computeBaseSignOffset(r, node0) 存 region+136（原 INT_MAX 被覆寫）；
   清除 r 所有 node +29 低 nibble（&=0xF0）。
2. 逐邊 i（node i→i+1）：遍歷 node i 的出現表每筆 (r',j)，
   取 r' 的邊 j（node[j]→node[j+1]）：
   - 同邊（r'=r 且 node[j+1]==node i+1）：findIntersectionCrossProductSignOnUnitCircle
     以 node i+1 為中心、其餘點單位化後做線段相交符號（行 21285）；
     符號計入 v28（本 region 累計）與絕對值和 v100。
   - 異邊且四端點互異：findIntersectionCrossProductSign
     （邊 i 與邊 j，行 21037）：回傳 0=不相交、±1=端點落在對方線段上
     （isPointOnLineSegment 容差：垂距 <1e-4 且投影在段內，
     端點重合距離²<1e-8 特判，行 20996）、±2=真交叉；
     符號 = cross(d1,d2) 之號。絕對值計入 v100；
     僅 r'=r 時符號另計入 v28。
   - 共端點的異邊跳過。
3. v108 += v28（跨邊累計符號和）。
   - v100≠0（邊 i 與任何邊相交/相觸）：邊兩端 node 皆標反轉
     （+29|=0x16、+30=3），計新標記數。
   - v100=0：以 base 判定 node i+1：region+136 + v108 ≠0 → 標反轉；
     =0 → 只置已檢查 bit（+29|=0x04）。連續反轉計數 >20 時
     以目前 node 重算 baseSignOffset、v108 歸零、計數設 −2147483647
     （本 region 不再重觸發，行 25150 附近）。

computeBaseSignOffset（行 24769–24968）：computeInsideNormal 取 node a5
的內法線存 region+120；節點數 ≤2 回傳 2；否則由該 node 沿內法線射線，
對其餘邊（排除相鄰）求 findRayIntersectionCrossProductSign 和
（行 21350：端點在射線直線上 ±1、射線穿段 ±2、否則 0，容差 1e-4）；
和為偶數回傳 2−和，奇數記錄 "bad_intersection_sign_sum_parity" 回傳 2。

### 2.5 查不到 / 推定

- region+72 parent 寫入者：偽 C grep 無命中，查不到（欄位名與初值確定）。
- OnUnitCircle 呼叫的第二點確切身分：偽 C 變數錯位（v21/v41 未定義），
  推定為相鄰節點方向，用於偵測 node i+1 處折返；單位化後做相交符號確定。
- node+28 旗標 byte 語意、region+16（segment+28）正式名稱：欄位無名，推定。
- crumb 旗標 0x08/0x10 正式命名：無讀取分支坐實，推定（插入角點/邊終點）。
- basket 大小來源 GM+96 物件 +80 欄位語意：查不到（不影響公式）。
- measurement_type=2 的啟用條件：preset 無使用，查不到觸發路徑；
  公式本身確定。
- island 修正 coverage 槽位 off-by-one（1.7 第 3 點）：索引確定，
  是否原版 bug 屬推定，復刻須明示選擇。
