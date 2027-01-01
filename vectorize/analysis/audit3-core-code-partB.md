# 第三輪核心代碼審計 Part B：engine.cpp 行 901–1800

範圍：`src/engine.cpp` 901–1800 全文（subPixelMerge 尾段、Chain/subP/dotP/normP/
buildChains、CGSettings/OptimizerState/doCG、punctureDecision、Crumb/gmCrumbEnergy、
smoothAllChains 前半至 GM 梯度中段）。1800 行後僅作上下文核對（如 puncture 特徵、
air/anti 項、CG 設定填入），不計入比對數，引用時明標「1800 後」。
對照：`~/workspace/user/files/engine_project.dll.c` 對應定義（grep 函式名，行號以 L 標示）、
`analysis/audit2-partB.md`（下稱 B2，編號 B2#n；subPixel 段另對 audit2-partA F 節 A2#n）。
唯讀審計，未改任何 src 檔案；只述規格與證據值，不複製反編譯程式碼。

判定分類：**一致**／**錯誤-絕對證據可修**（偽 C 給出精確規格可直接改）／
**證據不足**（行為確定不同，但需架構重做或缺資料，不可擬合）／**查不到**／**推定**
（我方值無證據、亦無反證）。另標 **[純bug]** 者為與原版無關、代碼自身缺陷
（越界/除零/NaN/UB/死碼/能量-梯度不一致），可獨立修。

## 摘要（先講結論）

- 比對 **178 項**（統計見文末計數核對）。
- **B2 已修項驗證**：多數真的已修（見下節清單），但有三類殘留：
  (1) B2 判定本身錯誤、現行代碼仍錯——punctureDecision 分支順序（#87/#88，
  B2#71 誤判一致）、insertCorners 兩端各多插一角（#124/#125，B2#107 誤判一致）、
  cumAngle wrap 對 −π 嚴格性（#113，B2#102 誤判一致）；
  (2) 修了表面、語意未到位——closePixel 先插後刪但單顆 run 先丟（#120）、
  checkInsert 排除條件加了 chain 身分（#122）、afterMove clamp 每 move 執行但
  margin 集合/雙軸語意不同（#156–#158）、puncture 跳 prior 但 priorType=0 時不跳（#170）；
  (3) 完全未修——endOfIteration（#82）、crumb 投放序/邊0雙投（#110/#111）、
  normP 零向量（#29，puncture 路徑已繞過）、sParam/flags 雙容差（#101/#102）、
  DDA epsilon 守衛（#106）、antiFlag 靜態不衰減（#152）、prior 逐 chain（#171）等。
- **新發現絕對證據可修（B2 未列）**：punctureDecision 兩分支（#87/#88）、
  insertCorners 多一角（#124/#125）、sParam 應由旗標位元決定且 NW 角 s=4 非 0（#100）、
  wrap −π（#113）、measurement 非 0/1/2 型別應無 measurement 而非 GM（#175）、
  priorType 非 0/1/3 應中止而非 Angular（#169）、margin 雙軸 clamp 與 edge 節點
  排除（#156–#158）、subPixel 鄰居 tie key 應為鄰居像素索引而非 min(own,鄰居)（#17）。
- **純 bug 重點**：clampAfterMove 對 NaN 座標把 margin 節點傳送到右/下邊（#162）、
  doCG eps=0/NaN/maxD=inf 時除零與 NaN 傳播無防護（#61/#62/#84）、
  gmCrumbEnergy 對 NaN/巨大座標的 (int)floor 轉換 UB 與 DDA guard 靜默截斷（#104/#107）、
  GM 梯度 samples 對 NaN/巨大 len 的 int 轉換 UB（#177）、fixed 向量永不寫入的死碼
  與 meas 梯度不查 fixed 的不一致（#148）、多處 label/img 尺寸不一致時越界（#1/#31/#98/#145）。

## B2 已修項驗證（現行代碼逐項核對）

| B2 項 | 現況 | 說明 |
|---|---|---|
| #22 初始 f/梯度分開 | 已修 | 1183–1184 先 fg(x,nullptr) 再 fg(x,&g) |
| #25 learnedStep 屬 Optimizer | 已修 | 1168–1171 OptimizerState，smoothAllChains 1664 跨 phase 共用一物件 |
| #27 knockCount 跨 phase | 已修 | doCG 不重置 opt.knockCount（1282）；但見 #80 殘留 |
| #39 type1/2 分派 | 部分 | 1266–1274 不落入 quadratic；但 type1 繼續 CG 迴圈、type2 效果 0 直接 break，與原版 assert/backtrack 中止不同（#74） |
| #42/#146 afterMove 每 move clamp | 部分 | clampFn 進 evalAt/落點/blind（1194/1220/1252）；但初始 x 也 clamp（1181，原版無此步）、margin 語意差（#156–#158） |
| #45 learned 只 blind 路徑更新 | 已修 | quadratic(iter,updateLearned) 僅 type5 路徑傳 true（1241/1257） |
| #74/#75/#83/#90 puncture 特徵 | 已修（1800 後） | 1943–1950 f8/three/f3/f4/f5/f7 依 c1≤c3 分支；但決策樹本身錯（#87/#88） |
| #79 f15 旗標副作用 | 未修 | 1952 只算 f[15]，無 segment 旗標 \|=8 對應物；命中才設 punctureSkipVar |
| #81 命中跳 prior 不釘死 | 部分 | 1972–1973 設 skip、節點自由；但 priorType=0 不跳（#170）、跳的範圍為中心 triple 非 segment（#153） |
| #82 變異數負值不 clamp | 已修（1800 後） | 1960–1961/1967–1968 留負變異數 |
| #87 零長邊零向量 | 已修（1800 後） | 1930–1932 繞過 normP；normP 本身未修（#29） |
| #105 closePixel 先插後刪 | 部分 | 1481–1524 先插角再以 poly≤2 刪；但 crumbs.size()<2 先丟（#120） |
| #106 checkInsert 排除 | 部分 | 1511–1520 三排除＋wrap；加了 chain 身分條件（#122） |
| #121 無全域 smooth 門檻 | 已修 | 1550–1551 移除；但 priorStrength 仍乘 st.smooth（#165，B2#122 未修） |
| #132 antiFlag 衰減 | 未修 | 1628–1658 初始算一次，永不更新/衰減 |
| #138 measurement 不跳 fixed | 已修 | 1748–1752 全 vars 計入；但端點非 vars 仍缺（#140）、type2 梯度亦不查 fixed |
| #139 measurement 逐 phase | 已修 | 1682 measType 逐 phase；但 else 分支型別語意錯（#175） |
| #140 type2 死區 | 已實作 | 1753–1768 公式與 L13795–13814 一致（#171）；啟用路徑仍查不到 |
| #145 anti meas 權重衰減 | 未修（1800 後） | 1877 固定 1.5×3，node 計數不衰減 |
| #147 anti 梯度鄰點分發 | 已修（1800 後） | 1880–1893 三節點中央差分 |
| #149 fixed 還原 | 已移除 | 無 xBefore 還原；fixed 成死碼（#148） |
| #152 prior type 分派 | 部分 | 1716 useQuad 含 priorType==0；type1/2/其他走 Angular（#169） |
| A2#123 interior 統計 | 已修 | 903–917 只算 8 鄰居同 label 者，圖外不算異段 |
| A2#128 boundary set | 已修 | 949–975 own boundary ∪ 段外 8 鄰接像素，排序後逐顆算 |
| A2#131 neighbors8 表序 | 已修 | 877–878 右下左上左下右上左上右下 |
| A2#134 鄰居 8 收集 | 已修 | 957–969 對角亦為候選 |
| A2#136 tie 依 boundary 索引 | 部分 | 945/966–982 有排序，但 key 用 min(cur,ni) 非鄰居像素索引（#17） |
| A2#138/#139 同時改標/20 輪 | 未修 | 940/1025 snapshot 同時改標、879 固定 20 輪（#22/#23） |

---

## A. subPixelMerge 尾段（901–1028）

對照 SubPixelSegmenter::mergeLoop L78878、computeMergeMetric L78842、considerMerge L79289、
SubPixelSegmentation::computeInteriorCost L66463、computeSegmentCost L66571、
computeBoundaryCost L66834、computePixelCost L66706。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 1 | comp 以 label.size() 建、迴圈以 W×H 索引 label/img.pixels（882–917，901 起） | 原版 Array 邊界檢查 assert（mergeLoop L78984 起） | 錯誤-絕對證據可修 [純bug]：label.size()≠W×H 或 pixels 不足即越界；入口應驗證尺寸 |
| 2 | members 以 int 存像素索引、cur%W/cur/W（891–905） | 原版 int 索引同 | 一致（W×H>2^31 時截斷，實務不可達） |
| 3 | interior：8 鄰居任一異 label 即非 interior，圖外鄰居跳過（906–911） | rebuildSubPixelSegments 統計只算 interior、圖外不算異段（A2#123） | 一致 |
| 4 | interior 統計 S.n/S.q/S.sum 同步累加（913–916） | computeInteriorCost 用 n/S/Q（L66531–66540，float 儲存） | 一致（精度：我方 double） |
| 5 | S.q 累加後從未被讀，interiorCost 逐次重算 Q[4]（915、927–931） | 原版 Q 為儲存欄位直接用 | 一致 [純bug]：死碼＋每鄰居重算 O(interior×鄰居數)，值相同 |
| 6 | interiorCost n≤0 回 0（923） | computeInteriorCost 段 n≤0 回 0（L66504–66505） | 一致 |
| 7 | mean=sum/n、逐通道 max(0,Q−n·mean²)+n(ref−mean)²（925–936） | L66535–66559 同式，負變異項以 ≤0 夾 0 | 一致 |
| 8 | ref 為 palette 色（983、1015） | ref=segment id，經 paletteIndex/colorF 解析（residual-seg §6） | 證據不足（需 colorF 狀態，A2#126/#127） |
| 9 | 鄰居候選 8 鄰居收集、nl 限 [0,palette.size())（957–969） | mergeLoop 候選來自 boundary set 8 鄰接（L79043 idOf） | 一致 |
| 10 | boundarySet=own boundary ∪ 段外鄰接像素、去重排序（949–975） | computeBoundaryCost 對 boundary list 全 set 求和（L66941–67002） | 一致 |
| 11 | inSet 以 label.size() 建、addToSet 不查界（950–953） | 同 #1 | 錯誤-絕對證據可修 [純bug]：尺寸不一致時 inSet[idx] 越界 |
| 12 | neighKey 空即 continue、不算 boundaryCost（976） | mergeLoop 無鄰居段即不合併 | 一致 |
| 13 | boundaryCost 逐 boundary 像素以自身 label 為中心（986–1012） | computeBoundaryCost 逐像素 computePixelCost（L66959） | 一致 |
| 14 | ids=中心先、neighbors8 序、去重、上限 9（990–999） | updateNeighbors L94425 同序同上限（A2#131/#132） | 一致（上限 9 為 1+8，恆不觸發） |
| 15 | pixelCost=\|pix−pred\|²+0.01·max(0,1−w)+1·max(0,0.1−w)（1008–1010） | computePixelCost L66811–66817：兩懲罰 >0 才加，係數為欄位值，preset 0.01/0.1/1（presets.md:33–35） | 一致 |
| 16 | w 空回 1、w NaN 時 max(0,NaN)=0 掩蓋（1007、1009–1010） | 原版 w 由 WeightsFinder 回傳，無空/NaN 路徑證據 | 查不到 [純bug]：std::max(0,NaN) 回 0，NaN 懲罰被吞、pred NaN 則傳播至 metric 使比較全假 |
| 17 | tie key=min(own 像素,鄰居像素)（966–968、979–982） | mergeLoop 依 boundary set 像素索引升序、idOf 該像素得鄰居段（L79041–79046），首次出現 key=最小鄰居像素索引 | 錯誤-絕對證據可修：key 改 ni（鄰居像素索引）；own 索引較小時現行序與原版不同 |
| 18 | metric=interior(ref)−(segCost+boundaryCost)，≤lambdaF 再加 boundaryCost（1016–1017） | computeMergeMetric L78864–78873：interior(ref)−segmentCost，≤lambda_f 加 boundaryCost；segmentCost=interior+boundary（L66590–66605） | 一致（代數等價） |
| 19 | 加回的 boundaryCost 與鄰居無關、每 comp 算一次（985–1017） | computeMergeMetric 加回項呼叫帶鄰居 id 參數（L78867–78873，residual-seg:288） | 證據不足：鄰居參數如何影響 computePixelCost 的 WeightsFinder 排除語意未坐實，不可擬合 |
| 20 | bestMetric 初值 lambdaF=0.1、嚴格 < 更新、等於不合併（1013、1018） | mergeLoop best 初值 lambda_f、fmin＋嚴格更小才換（L79116–79118）；considerMerge metric<lambda_f（L79306） | 一致 |
| 21 | lambdaF 硬編碼 double 0.1（874，901 前） | lambda_f 為 float 欄位、preset 全 0.1（presets.md:27） | 一致（精度） |
| 22 | 全 comp 以 snapshot label 同時改標、輪末 swap（940、1020–1025） | mergeLoop 段 id 升序逐段、mergeSegments 即時生效（L79078–79083） | 證據不足（A2#138，需改即時合併架構） |
| 23 | 固定 20 輪、無合併 break（879、1026） | execute L80616 排程：上限遞增 mergeLoop 多階段至無合併/max_iterations | 證據不足（A2#139） |
| 24 | own/鄰居無像素數上限、任何 comp 都評估（941–942） | mergeLoop 有 own 尺寸門檻與鄰居尺寸上限參數（L79019、L79106） | 證據不足（隨 #23 排程） |
| 25 | label<0 或 ≥palette 的 comp 跳過、鄰居同限（942、965、988、996） | 原版透明段同參與、palette index 有邊界檢查 | 證據不足（A2#144/#145 架構銜接） |
| 26 | mergedAny 後下一輪重建 comp/統計（1022–1027） | mergeLoop 後 rebuild 統計與 boundary list | 一致（語意等效，時機差見 #22） |

## B. Chain / normP / buildChains（1035–1147）

對照 BoundaryTracer::traceBoundary L8424、removeRedundantNodes L10074、
VectorImage 節點環模型（B2 A 節）。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 27 | Chain 以 pts＋兩側標籤＋closed 表示（1035–1042） | 逐 region 節點環、共享節點 | 證據不足（B2#1 架構差） |
| 28 | subP/dotP 純向量運算（1044–1045） | 無對應單一函式 | 一致 |
| 29 | normP 長度<1e-12 回 (1,0)（1046–1049） | puncture 單位化長度>0 才除、零邊留零向量（L15062–15066）；angular 無零保護（L12766–12768） | 錯誤-絕對證據可修：normP 呼叫端（1612 採樣、1789 GM 梯度）零向量應回 (0,0) 或明標推定；現行 (1,0) 為自創方向 |
| 30 | normP NaN/Inf 輸入回 NaN 分量（1047–1048） | 原版除法同樣傳播 | 一致 [純bug]：hypot=NaN 時 <1e-12 為假、NaN/NaN 傳播無攔截 |
| 31 | lab 越界回 −1、界內直接索引 label（1052–1055） | 原版圖框 edge nodes 專屬（clampEdgeNodes L24257） | 證據不足 [純bug]：label.size()<W×H 時界內索引越界（同 #1） |
| 32 | 水平邊 +x、右=下、左=上；垂直邊 +y、右=左像素、左=右像素（1069–1077） | 環繞約定總轉角 +2π（GM findPotential L44810） | 一致 |
| 33 | 兩側標籤不同才產生單位邊（1071、1076） | 邊界只在異 region 相鄰處 | 一致 |
| 34 | 圖外標籤 −1 與圖內同等產生邊（1053、1070–1076） | 背景是否為 region 查不到（B2#2） | 查不到 |
| 35 | 每像素角保留、含共線點（1098–1117） | removeRedundantNodes L10074 刪冗餘節點 | 證據不足（B2#6） |
| 36 | 度數≠2 為節點切 chain（1088–1090、1109） | 三/四 region 交點為共享節點、環不切斷 | 證據不足（B2#7–#9） |
| 37 | 兩端皆節點從 x1 端出發（1095） | 環起點/方向由 traceBoundary 決定 | 證據不足（B2#10） |
| 38 | 僅一端節點從節點端出發、必要時反向且兩側標籤互換（1096、1105–1106） | 同 #37 | 證據不足（B2#11） |
| 39 | 度數 2 取第一個未用候選邊（1111–1112） | 度數 2 候選唯一 | 一致 |
| 40 | chain 兩側標籤只取第一條邊（1104–1107） | 度數 2 轉角兩側標籤對不變（幾何自洽） | 一致 |
| 41 | 到達度數≠2 即停、含回到起點節點（1109） | 環不停止 | 證據不足（B2#14） |
| 42 | pts≥2 才保留（1117） | pts 恆 ≥2（起點＋至少一邊） | 一致 [純bug]：恆真條件，死碼 |
| 43 | 無節點閉環第二趟、forward=true 起步（1120–1126） | 孤立環方向由環繞約定；首邊為掃描序最上水平邊 | 一致 |
| 44 | 閉環 pts 不重複首點、pts≥4 才保留（1134、1144） | region 環不重複首節點；最小環 4 節點 | 一致 |
| 45 | 單位邊掃描序水平全先於垂直（1069、1074） | traceBoundary 順序不同，影響 chain 序與投放序 | 證據不足（B2#19） |
| 46 | vkey=y·(W+1)+x 以 long long 計（1061） | 無對應 | 一致（W=INT_MAX 時 W+1 溢位，實務不可達） |
| 47 | while 走鏈每步標 used、有限步終止（1099–1116、1127–1143） | — | 一致 |
| 48 | 度數 2 但 next<0 時 break 截斷 chain（1113、1140） | 度數 2 另一邊應未用；若已被他鏈用掉表示拓撲異常 | 查不到 [純bug]：靜默截斷產生懸空端點，無診斷 |

## C. CGSettings / OptimizerState / doCG（1154–1295）

對照 Optimizer::doCG L47073、doBasicCG L46550、initializeRun L46511、
doLineSearch L46225、doQuadraticLineSearch L45859、doBlindLineSearch L46100、
move L45643、forceCGReset L46473、resetBestYet L45779。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 49 | CGSettings 預設 maxIter50/minIter10/knockOut5/restart1000（1155） | preset 逐 phase：30/10/10/10、200/50/10/100、500/20/10/100（presets CG 節） | 推定：預設值無證據，靠呼叫端覆寫（1800 後 1903–1910 覆寫此四項） |
| 50 | 預設 maxStep0.3/minEps1e-6/maxEps0.01/relTol1e-5/absTol1e-5/quadRelTol0.001/quadMaxIter1（1156–1158） | preset 三 phase 全同此值 | 一致 |
| 51 | 預設 blind50/seeing2/blend0.5/stepFraction0.1/useEpsFromStep=true（1160–1162） | preset 全同 | 一致；但呼叫端不覆寫此組與 maxEps/quad/maxStep（1800 後），設定檔改值被忽略 |
| 52 | OptimizerState learnedStep/knockCount 建構清零、跨 phase 保留（1168–1171） | Optimizer 成員 +360/+332，initializeRun 不重設（L46517–46527） | 一致 |
| 53 | n=0 回 0（1178–1179） | doCG nVars=0 印錯 exit | 證據不足（明示偏離，B2#21） |
| 54 | n=(int)x.size()（1178） | 原版 int nVars | 一致 [純bug]：size>2^31 截斷，實務不可達 |
| 55 | 初始 clampFn(x) 後才算 f（1181–1183） | afterMove 只在 move 後呼叫（move L45702–45706）；初始狀態不 clamp | 錯誤-絕對證據可修：移除初始 clamp，或明標為偏離；x 初始在 margin 外時初始 f/梯度與原版不同 |
| 56 | 初始 f 與梯度分開求值（1183–1184） | doBasicCG 先 findPotential 存 f 再 findGradient（L46735–46756） | 一致 |
| 57 | d=−g、ggOld=Σg²（1185–1186） | L46758–46777 同 | 一致 |
| 58 | eps=maxEps、counter=0、period=blind+seeing（1187–1189） | initializeRun eps=max_eps、counter=0、period 存 +352（L46518、L46525–46527） | 一致（period int 溢位不可達） |
| 59 | fPrev=f 初始化（1190） | doBasicCG 迴圈前 +296=+288（L46781–46782） | 一致 |
| 60 | evalAt=base+t·d 後 clamp 再 fg（1191–1196） | move＋afterMove clamp（L45680–45706） | 一致 |
| 61 | quadratic 入口 maxD·eps>maxStep 時 eps=maxStep/maxD（1199–1200） | doQuadraticLineSearch L45915–45924 同；maxD 由 doLineSearch 先算（L46257–46271）值相同 | 一致 [純bug]：maxD=inf 時 eps=0，後續 a 除以 eps² 得 NaN；maxD=NaN 時不夾 |
| 62 | eps=0（maxEps=0 或 #61）時 a=(f2−2f1+f0)/(2eps²) 除零（1209） | 原版同式 L45977，eps 由 preset 保證 >0 | 一致 [純bug]：無防護，a=NaN 後 a>0 為假、bestT=0，靜默不動 |
| 63 | 候選 0/eps/2eps 嚴格小於、同值偏好小步（1206–1208） | L46005–46026 同順序判定 | 一致 |
| 64 | a>0 才二次步、delta 公式自 2eps 起算（1210–1211） | L45978–45980 同 | 一致 |
| 65 | delta 夾制 \|delta\|·maxD≤maxStep 用 copysign（1212–1213） | L45985–45991 雙向分別夾，值等價 | 一致 |
| 66 | delta≠0 才評估二次點（1214–1217） | L45993–46004 delta=0 時 f35=f0+1 哨兵不選 | 一致（delta=NaN 時我方評估 NaN 點、原版 a NaN 不進分支；結果同不選） |
| 67 | 落點 x=base+bestT·d、clamp、重算 f（1219–1221） | recallState+move(best) 後重算（L46025–46053） | 一致 |
| 68 | totalStep 累加名義 bestT（1222） | 總步長存 +304 名義值（L46058–46060），clamp 後實際位移不同亦同 | 一致 |
| 69 | 子輪末 eps=min(maxEps,max(minEps,eps·0.5))（1223） | L46056–46062 fmax(min_eps,eps·0.5) 再 fmin(max_eps) | 一致 [純bug]：eps 被 maxStep 夾到 <minEps 時 eps 回升至 minEps，下一子輪步長可超 maxStep（原版同式，同病） |
| 70 | 續子輪條件 f0≠0 且 (f0−bestF)/f0>quadRelTol（1224） | L46064 同，另加子輪數上限 | 一致（f0<0 時改善比為負、永不續輪，原版同） |
| 71 | 子輪上限 max(1,quadMaxIter)（1203） | quad_max_iter=0 時原版 do-while 至少一子輪（L45927 do 起） | 一致 |
| 72 | 收尾 eps=clamp(\|total\|·stepFraction) 或還原 epsEntry（1226–1228） | L46065–46076 同 | 一致 |
| 73 | learned 更新：iter==0 直接賦值、否則 blend（1231–1234） | doBlindLineSearch L46208–46212：迭代計數 *this==0 賦值、否則 blend；計數每 CG 輪末 +1（L46975–46987） | 一致 |
| 74 | type1 不動續跑、type2 效果 0 break（1266–1274） | doLineSearch L46304–46314：type3/4 回 0、type1 backtrack、type2 quadratic 效果 0 再 backtrack | 證據不足：backtrack 未還原，現行安全處理與原版不同（B2#39） |
| 75 | type3/4 不動、f 不變、仍算 knock/梯度/beta（1264–1265、1278–1292） | doThorough/doSecant 空殼回 0（L46088–46097），CG 迴圈照常 | 一致 |
| 76 | type5 且 period>0 才 blind，period≤0 落 quadratic（1238、1275–1276） | period=0 原版 counter%period 除零（L46134） | 證據不足（preset 不發生，B2#31） |
| 77 | counter 先取模、seeing 輪 quadratic 後 +1（1239–1242） | L46133–46138、L46214–46215 同 | 一致 |
| 78 | blind 步先夾 maxStep 後 ×0.8（1246–1250） | L46154–46167 同序，0.8 硬編碼 | 一致 |
| 79 | blind 失敗嚴格 fNew>fOld、還原/counter=0/quadratic/counter=1；成功 counter+1 不更新 learned（1254–1262） | L46177–46215 同 | 一致（還原不重 clamp，saved 已 clamp，等價） |
| 80 | knockCount 跨 doCG 保留、good 才歸零（1282） | initializeRun 不重設 +332（L46517–46527） | 一致；殘留：knock 觸發 break 後計數留 >knockOut，下一 phase 首輪不 good 即再 +1（原版同） |
| 81 | good=rel≥relTol 且 (abs≥absTol 或 abs<0)，rel=fPrev>0?abs/fPrev:0（1279–1281） | L46805–46812 同 | 一致 |
| 82 | 無 endOfIteration（line search 後直接 knock） | doBasicCG L46800–46804 呼叫 endOfIteration：inversion 標記/衰減/forceCGReset/resetBestYet（L12409–12455） | 錯誤-絕對證據可修（B2#56–#58 未修）：需回呼介面，規格已坐實 |
| 83 | knockCount>knockOut 且 iter>minIter 才 break、break 前不算梯度（1283） | L46815–46819 同 | 一致 |
| 84 | beta=ggOld<1e-30?0:ggNew/ggOld（1286） | fabs(ggOld)≥1e-30 才除（L46844–46858） | 一致 [純bug]：ggOld=inf 時 beta=NaN（inf/inf）或 0，NaN 傳播至 d 且 #85 不攔截 |
| 85 | d=beta·d−g、−dg≤0 或 iter%restart==0 時 d=−g（1287–1290） | L46859–46883、forceCGReset L46485–46506 同（beta 清零＋d=−g） | 一致 [純bug]：dg=NaN 時 −dg≤0 為假、restart 非 0 輪 d 保持 NaN |
| 86 | ggOld=ggNew、fPrev=min(fNew,fPrev)、結尾多算 fg 回傳（1291–1294） | L46989–46990、doCG 結尾重算 f（L47123） | 一致 |

## D. punctureDecision（1307–1319）

對照 isProbablyPuncturedNode L45083–45117。常數逐一相同，分支結構不同。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 87 | 高 C 高 M：先查內層 (C<1.42496 且 T≥0.122841 且 S≥0.445642) 回 F<0.0046405，否則回 m<0.097537（1311–1313） | L45093–45099：先 m<0.097537 才進內層，m≥門檻直接回 0 | 錯誤-絕對證據可修：反例 C=1.0,M=1,S=0.5,T=0.2,m=0.2,F=0 → 原版 0、我方 1。改為 m 門檻在外層 |
| 88 | 低 C：先查 (S≥0.0286571 且 C<0.483023) 回 T<0.00209524，否則回 (C≥0.282594 且 S<0.322933)（1317–1318） | L45108–45114：先外層 (C≥0.282594 且 S<0.322933) 才進內層，否則回 0 | 錯誤-絕對證據可修：反例 C=0.1,S=0.1,T=0 → 原版 0、我方 1；C=0.4,S=0.4,T=0 亦同。改為外層在先 |
| 89 | 高 C 低 M 回 C≥1.72002（1315） | L45101–45104 同 | 一致 |
| 90 | 門檻常數 0.611194/0.5/1.42496/0.122841/0.445642/0.0046405/0.097537/1.72002/0.0286571/0.483023/0.00209524/0.282594/0.322933 全同（1310–1318） | L45089–45113 同值 | 一致 |
| 91 | 比較嚴格性 ≥/</≤ 逐一同（1310–1318） | 同上 | 一致（結構差見 #87/#88） |
| 92 | 特徵索引 C=f6,S=f0,M=f15,m=f16,T=f2,F=f8（1309） | a4[6]/[0]/[15]/[16]/[2]/[8] | 一致 |
| 93 | f 以 const double[21] 傳入、不查空（1307） | 原版 double* 同 | 一致 [純bug]：呼叫端陣列 <21 或空即越界，介面無防護 |
| 94 | NaN 特徵：C NaN 走低分支回假、M NaN 走低 M 分支（1310–1318） | 原版比較同序（結構差下 NaN 路徑亦差） | 證據不足：隨 #87/#88 修正後 NaN 行為自動對齊 |
| 95 | 決策樹無副作用（1307–1319） | isProbablyPuncturedNode 純函式，副作用在 punctureCorners | 一致 |
| 96 | 未用特徵 f1/f3/f4/f5/f7/f9–f14/f17–f20 不讀 | 原版決策樹亦不讀 | 一致 |

## E. Crumb / gmCrumbEnergy（1326–1545）

對照 GenerativeModel::findPotential L44429、dropBreadCrumbs L40215、dropBreadCrumb L40131、
closePixel L41236、checkInsertCornerNodes L41081、checkCloseRegion L41161、
insertCornerNodes L40987、insertCornerNode L40952、cleanOutTwoCrumbRegions L38956、
computePixelColor L42538。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 97 | Crumb 欄位 flags/id/reg/seq/chain/segCount/x/y/s/angle（1326–1330） | 原版 crumb 40B：next/flags/id/reg/x/y/s/angle | 一致（seq/chain/segCount 為我方附加，seq 從未被讀） |
| 98 | cells 以 (size_t)W·H 建、label[idx] 直接索引（1335–1336、1456） | 原版 Array2 邊界檢查 | 錯誤-絕對證據可修 [純bug]：W/H 負值使 (size_t)W·H 巨大配置；label 尺寸不一致越界 |
| 99 | sParam 非 E 旗標回 −1（1338） | dropBreadCrumb flags&1 才算 s、否則 −1（L40142–40143） | 一致 |
| 100 | sParam 以幾何容差判邊、角點回 0/1/2/3（1339–1352） | L40147–40177：由旗標 bit8 分垂直/水平，座標 exact 相等判邊；NW 角（x=i,y=j）s=4−0=4 非 0 | 錯誤-絕對證據可修：改旗標驅動＋exact 判定；現行 NW 角 s=0 與原版 4 差一整圈，影響 insertCorners 範圍 |
| 101 | sParam 容差 1e-6、flagsFor 容差 1e-9（1339–1340、1368–1369） | 原版 exact 相等（L40463、L40611、L40809） | 錯誤-絕對證據可修（B2#94 未修）：近格線點 flags 與 s 不自洽 |
| 102 | flagsFor 起點 4/261/133/391、終點 407/277/149（1367–1376） | dropBreadCrumbs 起點 L40472–40494、終點 L40837/40863/40889 同值 | 一致（容差差見 #101；終點非格線時 149 不可達，靠呼叫端守衛） |
| 103 | 起點必投、格線上方向負該軸 −1（1378–1383） | L40463–40519 同 | 一致 |
| 104 | 起點/終點 (int)floor 對 NaN/超大座標轉換（1379、1416） | 原版 floor 後 int 轉換同 | 一致 [純bug]：NaN 或絕對值>2^31 時 UB，節點飛出圖外遠處可觸發 |
| 105 | DDA 哨兵 2.0、tn≥1 結束（1388、1396） | L40546/L40568 哨兵 2、tx/ty≥1 結束（L40562–40590） | 一致 |
| 106 | tx/ty≤t+1e-12 作廢（1393–1394） | 原版無 epsilon 守衛，格線狀態增量推進（L40524–40583） | 錯誤-絕對證據可修（B2#98 未修）：極短穿越被跳過、少投一對 crumb |
| 107 | DDA guard 10000 步靜默截斷、終點照投（1387、1413–1420） | 原版 while 無步數上限 | 錯誤-絕對證據可修 [純bug]：邊穿越 >10000 格（大圖/節點跳躍）coverage 靜默錯誤；應改以邊長推導上限或明標 |
| 108 | 角點穿越四像素 387、垂直 257、水平 129（1401–1411） | L40613–40755 同旗標、同投放格 | 一致（tie 且非 exact 角點時我方走水平支，原版 ty>tx 才垂直、tie 亦水平，等價） |
| 109 | 終點僅格線投、方向正該軸 −1（1414–1420） | L40809–40892 同 | 一致 |
| 110 | 逐 chain 每段右側正向＋左側反向交錯投（1423–1440） | 逐 region 環投放、像素鏈序=投放序（L44555–44865） | 證據不足（B2#99 架構差） |
| 111 | 每邊只投一次，註解稱邊0雙投以閉環重複首邊近似但程式未重複（1422、1428–1440） | 每 region 邊0投兩次（v24=0 與 v24=n，L44654–44804） | 錯誤-絕對證據可修（B2#100 未修）：閉環 chain 應重複投首段；註解與程式不符 |
| 112 | cumAngle 逐 chain 歸零、左側 +π（1426、1439） | 累積轉角逐 region、邊前加 wrap 差（L44765–44785） | 證據不足（B2#101） |
| 113 | 轉角差 wrap：while d>π 減、while d≤−π 加（1433–1434） | L44768–44783：d>π 減 2π、d<−π 加 2π，d=−π 保留 | 錯誤-絕對證據可修：改 d<−π 嚴格；軸向反轉時 cumAngle 差 2π，影響 insertCorners 方向判定 |
| 114 | reg<0 整邊不投（1356） | 原版無 −1 region、圖框邊由圖內環投 | 查不到（B2#110） |
| 115 | reg≥palette.size() 照投、coverage 計入 sumCov 但 rendered 跳過（1356、1535–1539） | 原版 region id 必有效、computePixelColor 以 region 色計 | 錯誤-絕對證據可修 [純bug]：無效 reg 應整邊不投或入口驗證，現行 sumCov 與 rendered 不一致 |
| 116 | 越界 crumb 靜默丟棄（1360） | dropBreadCrumb L40131 界外不投 | 一致 |
| 117 | regNodes=逐 chain 兩側 pts 數總和（1443–1449） | region 環節點數 region+32（computePixelColor L43058） | 證據不足（B2#113 交點重複計） |
| 118 | 空 cell 用 label 硬色算 SSE、label −1 用透明黑（1455–1461） | setup 預填硬指派色、空鏈保留（findPotential L44890–44965） | 一致 |
| 119 | run=連續同 reg 片段、非連續不合併（1469–1474） | closePixel 依鏈序同 region 連續段（L41302–41333） | 一致 |
| 120 | crumbs.size()<2 先丟、不插角（1478） | closePixel 先 checkInsert/checkClose 插角、後 cleanOutTwoCrumbRegions 刪 ≤2（L41329–41353） | 錯誤-絕對證據可修：單顆 run 插角後可能 >2 被保留，現行先丟；改先插後判 poly≤2（B2#105 殘留） |
| 121 | 先插角、poly≤2 才刪（1481–1524） | 同 #120 順序 | 一致（單顆例外見 #120） |
| 122 | checkInsert 排除加 chain 相同條件（1511–1515） | checkInsertCornerNodes L41127–41141：只比 seg id 與旗標，無 chain 身分 | 錯誤-絕對證據可修：同 reg 不同 chain 同 id 時原版跳過、我方插角；移除 chain 條件或明標架構差 |
| 123 | wrap 排除僅相鄰 seg＋s 同（1519–1520） | checkCloseRegion L41209–41216 同，另要求雙 bit0 | 一致（我方以 s<0 近似 bit0，見 #100 修正後應改旗標判定） |
| 124 | insertCorners dAng≥0：cs 自 floor(s0)+1 至 hi=ceil(s1)+(s0>s1?4:0) 含 hi（1486–1492） | insertCornerNodes L41028–41048：cs 自 floor(s0+1) 至 hi−1（迴圈 v20>v21） | 錯誤-絕對證據可修：上界改 cs<hi；現行每對多插一角（如 s0=0.2,s1=0.8 原版不插、我方插 s=1 角） |
| 125 | insertCorners dAng<0：cs 自 ceil(s0)−1 至 lo=floor(s1)−(s1>s0?4:0) 含 lo（1493–1500） | L41051–41071：cs 自 ceil(s0)−1 遞減至 lo+1（迴圈 v25<v26） | 錯誤-絕對證據可修：下界改 cs>lo；現行多插一角 |
| 126 | dAng=id 逆序 +2π、符號分向（1484–1486） | L41020–41025 同 | 一致（angle 為 float 差，我方 double 差，捨入級） |
| 127 | 插角點座標由 corner%4 決定（1490–1491、1497–1498） | insertCornerNode L40971–40981 同映射，旗標 395、angle=0、id 同 cur | 一致（我方不建 crumb 故旗標/angle 無消費者） |
| 128 | frags>10 break、只計 poly>2 的 run（1525） | computePixelColor entries 上限 10、超限 assert（L42966–42968），計全部 run | 錯誤-絕對證據可修（B2#114）：改計全部 run 並明標截斷；現行 break 後 sumCov 不全、整像素判壞 |
| 129 | coverage 鞋帶絕對座標 float、×0.5、有號無 clamp（1526–1531） | computePixelColor L42838–42861 float 增量鞋帶 ×0.5 | 一致 [純bug]：大座標（i,j~1e4）float 抵消誤差，原版同病 |
| 130 | cov<0 且 regNodes≥5 判壞（1533–1534） | L42992–43059 cov<0 標記、region 節點≥5 才判壞 | 一致（regNodes 計數差見 #117） |
| 131 | rendered=Σcov·palette 色（1536–1539） | Σcov·region 色 byte/255 float（L42908–42965） | 一致（精度） |
| 132 | 壞像素（bad 或 \|sumCov−1\|>0.001）貢獻 0（1541–1542） | computePixelColor 壞像素 rendered 改原圖色、回 −1（L43352–43368、L43452–43476） | 一致（能量面） |
| 133 | 壞像素不清鏈、不標記 region 待查（1541） | 負 coverage 路徑清鏈＋插入待查集合、sum 偏離路徑標記（L43321–43368、L43430–43451） | 錯誤-絕對證據可修（B2#118 未修）：梯度/後續 phase 消費者缺失時至少應記錄 |
| 134 | 無 island/parent 修正（1541 直接判壞） | sum 偏離先 island 修正再複判（L43077–43306） | 證據不足（B2#111，parent 寫入者查不到） |
| 135 | 無總轉角檢查（1423–1441） | 總轉角與 2π 差>0.001 記入待查集合（L44810–44822） | 錯誤-絕對證據可修（B2#119 未修） |
| 136 | E 逐像素 0.5·Σ(rendered−obs)²（1459、1542） | findPotential 總和 ×0.5（L44881–44882） | 一致 |
| 137 | ptAt 索引 (i+1)%n、segCount 閉環 n/開鏈 n−1（1425、1429） | region 環邊 (i,i+1 mod n) | 一致（n=0 時 segCount=−1 迴圈不跑；n=1 閉環零長邊照投，見 #138） |
| 138 | 零長邊起訖同點照投 start+endpoint（1358、1378–1420） | dropBreadCrumbs dx=dy=0 時 DDA 不進、起訖依格線投（L40544–40567、L40809） | 一致 |

## F. smoothAllChains 前半（1547–1800）

對照 ContourSmoother::execute L15827、initialize L14716、executeCurrentPhase L15640、
findPotential L13218、findGradient L15918、afterMove L12287、endOfIteration L12386、
VectorImage::clampEdgeNodes L24257、clampMarginNodes L21457、initializeMarginNodes L24497、
flagInversionNodes L24988。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 139 | 無全域 smooth 門檻、phase 逐一開關（1550、1680–1681） | execute 三 phase、executeCurrentPhase 查 is_enabled（L15880–15898、L15691） | 一致 |
| 140 | 開鏈端點非變數、閉環全變數（1558–1562） | 全部節點為狀態變數 size=2·節點總數 | 證據不足（B2#123） |
| 141 | vars 空 return（1564） | 節點 0 時 prior/air 清零、doCG n=0 exit | 查不到（B2#125） |
| 142 | orig=chain 初始點（1565–1569） | moved=目前−原始 float 位置（getMovedVector L24372） | 一致（精度 double vs float） |
| 143 | air region=4 連通 component、target=像素數（1577–1602） | region+0=原始 segment 像素數 | 一致（連通定義屬上游） |
| 144 | label<0 不入 air component（1586） | 原版 segment 含透明段 | 證據不足 |
| 145 | compMap 以 label.size() 建、迴圈以 img 尺寸索引（1579、1584–1598） | 原版邊界檢查 | 錯誤-絕對證據可修 [純bug]：尺寸不一致越界（同 #1） |
| 146 | chain 兩側 component 以首段中點 ±0.6 法線採樣（1608–1625） | region 身分由環結構確定 | 證據不足（B2#130 採樣可誤判；首段零長時 normP 回 (1,0) 採樣任意，見 #29） |
| 147 | chainSmall=任一側 component 像素≤7（1623–1624） | 小 region 用 Quadratic、大 region phase prior，兩側可各一份（findPotential L13666–13718） | 證據不足（B2#129） |
| 148 | fixed 向量建後永不寫入、prior/GM 梯度查 fixed、meas 梯度不查（1570、1731、1751、1764） | 原版無 fixed 概念 | 一致 [純bug]：死碼＋能量-梯度不一致（fixed 若被寫入，meas 能量含、梯度亦含，prior 梯度跳過但能量含） |
| 149 | antiFlag 嚴格交叉才標、端點在段上/共線不標（1641–1656） | flagInversionNodes 含端點在段 ±1、真交叉 ±2、base sign parity | 證據不足（B2#131） |
| 150 | antiFlag 相鄰段跳過僅同 chain \|i−j\|≤1（1642） | 原版以 region 環鄰接判定 | 一致（閉環首尾段共享端點、嚴格交叉為假，等價） |
| 151 | antiFlag O(segs²) 全配對（1641） | 原版以空間結構/region 檢查 | 一致 [純bug]：大圖效能，無正確性影響 |
| 152 | antiFlag 初始算一次、永不衰減/重標（1628–1658） | endOfIteration 每輪衰減＋重標（L12440–12454）、execute 後全域標一次（L15900–15901） | 錯誤-絕對證據可修（B2#132/#151 未修，隨 #82） |
| 153 | punctureSkipVar 逐 var 旗標（1663） | segment 旗標 bit0 跳 phase prior（findPotential L13698） | 證據不足（範圍差見 #168） |
| 154 | OptimizerState 跨 phase 共用（1664） | Optimizer 物件跨 phase、learned/knock 保留 | 一致 |
| 155 | clampAfterMove edge：ox≤0 釘 0、ox≥W 釘 W（1670–1671、1674–1675） | clampEdgeNodes 釘邊節點一座標（L24285–24353） | 一致（以 orig 判定 vs 原版邊節點表，端點非 vars 時不釘） |
| 156 | margin 判定 ox<1.1 或 ox>W−1.1 逐軸（1672、1676） | initializeMarginNodes L24551–24554：x<1.1f 或 x>W−1.1f 或 y 同，任一軸觸發即入 margin 表 | 錯誤-絕對證據可修：改節點級判定（任一軸近邊→雙軸 clamp） |
| 157 | margin clamp 逐軸入 [0.01,dim−0.01]（1673、1677） | clampMarginNodes L21468–21490：margin 節點雙座標 clamp 入 [0.01,dim−0.01] | 錯誤-絕對證據可修：隨 #156 雙軸 clamp；現行近左邊節點 y 可飛出 [0,H] |
| 158 | edge 節點同時 margin clamp 另一軸（1670–1677） | initializeMarginNodes 跳過 edge 節點（L24527 計數起點）、margin 表不含 edge | 錯誤-絕對證據可修：ox 在邊上時 oy 不應 margin clamp，反之亦然 |
| 159 | 門檻 double 1.1、W−1.1（1672、1676） | float 1.100000023841858、(float)W−1.1f（L24551–24554） | 一致（精度，邊界值差 2.4e-8） |
| 160 | clamp 以 orig 判定集合（1669） | margin 表以初始位置建立（initialize L14751） | 一致 |
| 161 | W/H 為 img 尺寸（1671–1677） | clampMarginNodes 用 VectorImage 寬高欄位 | 一致 |
| 162 | xv=NaN 且 margin 時 max(0.01,min(W−0.01,NaN))=W−0.01（1673、1677） | 原版 SIMD clamp NaN 行為未坐實 | 查不到 [純bug]：NaN 節點被傳送到右/下邊而非保持 NaN，掩蓋上游 NaN 來源 |
| 163 | phase 0..2 依序、disabled 跳過（1680–1681） | execute L15880–15898 同 | 一致 |
| 164 | measType/priorType/lenPen 逐 phase 讀（1682–1685） | executeCurrentPhase 逐 phase 設定（L15687–15729） | 一致 |
| 165 | priorStrength=priorStrengths[phase]·st.smooth（1684） | prior_strengths[phase] 直接用（findPotential L13324–13350） | 證據不足（B2#122，smooth 為我方額外縮放；air coef 連帶縮放） |
| 166 | quadTerm ce_step=1：\|e2−e1\|²（1686–1690） | findQuadraticPriorPotential 除以相鄰段 node 數 n1/n2（L12549–12552） | 證據不足（B2#134） |
| 167 | angularTerm sqrt(max(0,2−2cos+0.001))+lenPen(l2−l1)²（1691–1698） | findAngularPriorPotential L12766–12789：sqrt(2−2cos+0.001)+lenPen(l2/n2−l1/n1)² | 證據不足（B2#135，n=1 等價；0.001 常數一致） |
| 168 | angular 零長邊回 0（1694） | 無零保護、單位化除零（L12766–12768） | 錯誤-絕對證據可修（B2#136）：明標偏離或照原版傳播 NaN；現行靜默 0 使梯度亦 0 |
| 169 | priorType=1/2/其他走 Angular、僅 0 走 Quadratic（1716、1723–1725） | executeCurrentPhase switch：0 Quadratic、1 Sqrt（assert 中止）、3 Angular、其他印錯 exit（L15710–15802） | 錯誤-絕對證據可修：非 0/3 應中止或明標安全偏離，不應靜默 Angular |
| 170 | puncture skip 僅 !useQuad 時跳（1719–1722） | segment bit0 跳 phase prior（L13698），phase prior 含 priorType=0 的 Quadratic；小 region Quadratic 不受旗標（L13714–13718） | 錯誤-絕對證據可修：skip 條件改「非小 region」而非 !useQuad；priorType=0 大 region 現行不跳 |
| 171 | prior 逐 chain triple 一次（1704–1744） | 逐 region 逐 node 累加、共享節點多計（L13469–13721） | 證據不足（B2#128） |
| 172 | prior 梯度中央差分 eps=1e-6（1702、1728–1742） | 解析梯度 findGradient L15918 | 證據不足（B2#137；angular sqrt 尖點附近差分平滑） |
| 173 | meas type0 Σ\|moved\|²、梯度 2·moved（1746–1752） | findPotential L13818–13830 全 node Σ\|moved\|² | 一致（端點非 vars 缺計，見 #140） |
| 174 | meas type2 Σmax(0,\|moved\|−0.7)²、len>0.7 嚴格、梯度 2(1−0.7/len)moved（1753–1768） | L13795–13814 同式同嚴格性（v56≤0 回 0） | 一致 |
| 175 | meas 其他型別（≠0,2）走 GM（1769–1773） | findPotential L13775–13817：type1 GM、type2 死區、type0 moved、其他無 measurement；executeCurrentPhase meas>2 印錯 exit（L15696–15708） | 錯誤-絕對證據可修：else 改僅 type1 走 GM、其他不加 measurement（或中止） |
| 176 | GM 能量呼叫 gmCrumbEnergy、梯度邊距離近似（1771–1800） | findPixelGradient crumb 解析梯度（L43524 起） | 證據不足（B2#124 明示偏離） |
| 177 | GM 梯度 samples=max(1,ceil(len))、零長邊 normP(1,0) 照算（1787–1794） | 原版解析梯度無採樣 | 證據不足 [純bug]：len=NaN/巨大時 (int)ceil UB/迴圈爆炸；零長邊產生虛假梯度 |
| 178 | GM 梯度 covR=clamp(0.5−dist)、dEdCov 無 0.5 係數、權重 len/samples 分配 (1−t)/t（1797–1813，1800 後） | GM 能量 0.5·SSE 導數 0.5 抵消 | 推定：近似式無原版證據，符號自洽（cov 對 mid 導數 +nrm） |

## 計數核對

- A subPixelMerge 尾段：#1–26（一致 16、錯誤-絕對證據可修 3、證據不足 6、查不到 1）
- B buildChains：#27–48（一致 11、錯誤-絕對證據可修 1、證據不足 8、查不到 2）
- C doCG：#49–86（一致 32、錯誤-絕對證據可修 2、證據不足 3、推定 1）
- D punctureDecision：#87–96（一致 7、錯誤-絕對證據可修 2、證據不足 1）
- E gmCrumbEnergy：#97–138（一致 22、錯誤-絕對證據可修 15、證據不足 4、查不到 1）
- F smoothAllChains 前半：#139–178（一致 15、錯誤-絕對證據可修 9、證據不足 13、查不到 2、推定 1）

合計 **178 項**：一致 103、錯誤-絕對證據可修 32、證據不足 35、查不到 6、推定 2
（103+32+35+6+2=178，編號 1–178 無缺號）。[純bug] 標記共 24 項
（#1/#5/#11/#16/#30/#31/#42/#48/#54/#61/#62/#69/#84/#85/#93/#98/#107/#115/#129/
#145/#148/#151/#162/#177），與主判定重疊、不另加總。

## 可修錯誤清單（位置、錯在哪、證據、建議修正）

1. **punctureDecision 分支順序**（1307–1319，#87/#88）：內外層顛倒。
   證據 isProbablyPuncturedNode L45083–45117。改外層門檻在先：
   高 C 高 M 先 m<0.097537 才查內層；低 C 先 (C≥0.282594 且 S<0.322933) 才查內層。
2. **insertCorners 多一角**（1486–1500，#124/#125）：兩分支上/下界含端點。
   證據 insertCornerNodes L41028–41071。改 cs<hi 與 cs>lo。
3. **sParam 旗標驅動**（1337–1352，#100/#101）：改 bit8 分支＋exact 相等，NW 角 s=4。
   證據 dropBreadCrumb L40142–40177。
4. **cumAngle wrap −π**（1433–1434，#113）：改 d<−π 嚴格。證據 GM findPotential L44768–44783。
5. **邊0雙投**（1423–1440，#111）：閉環重複首段。證據 L44654–44804。
6. **單顆 run 先丟**（1478，#120）：改先插角後判。證據 closePixel L41329–41353。
7. **checkInsert chain 條件**（1511，#122）：移除 chain 相同要求。證據 L41127–41141。
8. **frags 上限計數**（1525，#128）：計全部 run。證據 computePixelColor L42966。
9. **壞像素清鏈/標記、總轉角檢查**（1541、1423–1441，#133/#135）。
   證據 L43321–43476、L44810–44822。
10. **DDA epsilon 守衛**（1393–1394，#106）：移除或改格線狀態推進。證據 L40524–40583。
11. **margin 雙軸/edge 排除**（1667–1679，#156–#158）：節點級判定、雙軸 clamp、
    edge 節點不入 margin。證據 initializeMarginNodes L24497、clampMarginNodes L21457。
12. **初始 clamp**（1181，#55）：移除 doCG 初始 clampFn。證據 move L45643。
13. **endOfIteration/antiFlag 衰減**（1237–1283、1628–1658，#82/#152）：
    line search 後回呼標記/衰減/forceCGReset/resetBestYet。證據 L46800–46804、L12409–12455。
14. **measurement/prior 型別分派**（1716、1769，#169/#175）：meas 僅 1 走 GM；
    prior 非 0/3 中止或明標。證據 L13775–13817、L15696–15802。
15. **puncture skip 條件**（1719–1722，#170）：改非小 region 才跳。
    證據 findPotential L13698、L13714–13718。
16. **subPixel tie key**（966–968，#17）：key 改鄰居像素索引 ni。證據 mergeLoop L79043。
17. **normP/angular 零向量**（1046–1049、1694，#29/#168）：回零向量或明標偏離。
    證據 L15062–15066、L12766–12768。
18. **尺寸驗證與 NaN/UB 防護**（#1/#11/#31/#61/#62/#84/#85/#98/#104/#107/#115/#145/#162/#177）：
    入口驗 label/img 尺寸、reg 範圍；eps/maxD/len/floor 轉換前查 finite 與範圍；
    DDA guard 改邊長推導上限。純 bug，與原版無關可先修。
