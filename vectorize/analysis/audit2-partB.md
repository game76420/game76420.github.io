# 第二輪核心行為審計 Part B：buildChains / Optimizer doCG / puncture / gmCrumb / smoothAllChains

範圍：`src/engine.cpp` 行 941–1775（審計開始時版本；審計期間 1772 行後新增了
最終寫回 clamp，行號 941–1771 未變，該 clamp 一併在 #146 評估）。
對照：`~/workspace/user/files/engine_project.dll.c` 對應定義（行號以 L 標示）、
`analysis/blackbox-evidence.md`、`analysis/residual-gm-air.md`、
`analysis/residual-optimizer-classifier.md`。只述規格，不複製反編譯程式碼；
只審計、未改任何程式檔。

判定分類：**一致**／**錯誤·可修**（絕對證據、精確規格可直接改）／
**錯誤·不足**（行為確定不同，但缺資料或需架構重做，不可擬合）／**查不到**。

## 摘要（先講結論）

- 比對 **152 項**：一致 78、錯誤·可修 37、錯誤·不足 31、查不到 6（錯誤合計 68）。
- 最重要的可修錯誤（不需架構重做）：
  1. **puncture 特徵 f8 與 three 子集寫錯**（#74、#75）：f8 不是 max(c0,c4)，
     three 不是現行分支；偽 C L15111–15130 可逐欄解出精確規格。
  2. **puncture 命中後把節點固定是反的**（#81）：原版是 segment 旗標 bit0
     使後續 phase 跳過該處 phase prior，節點仍是自由變數。
  3. **CG knockCount 跨 doCG 不重置**（#27）：initializeRun 重置清單不含
     knock 計數（+332），我方每 phase 歸零。
  4. **learnedStep 更新時機與生命週期**（#25、#26、#45）：只在 blind/seeing
     路徑的 quadratic 輪更新；我方所有 quadratic（含 type0、Bezier）都更新，
     且 static thread_local 跨圖、跨 Optimizer 物件共用。
  5. **afterMove clamp 只在最終寫回做**（#146）：原版每次 move（含試探步）
     都 clamp edge/margin 節點，試探位置與落點都受影響。
  6. **endOfIteration 完全缺席**（#56–#58）：每輪 line search 後、knock 判定前
     做 inversion 標記／衰減／forceCGReset／resetBestYet，我方 antiFlag
     只在 phase 前算一次、永不更新、無衰減。
  7. **crumb 投放順序與邊0雙投**（#99、#100）：原版逐 region 環、邊0投兩次；
     我方逐 chain 左右交錯、每邊只投一次，像素內 run 切分因此不同。
  8. **closePixel 順序顛倒**（#105）：原版先插角點再刪 ≤2 run；我方先刪後插。
- 架構性不足（確定不同、不可局部修）：chain 模型 vs region 環（#1、#113–#115）、
  prior 逐 region 重數（#128）、GM 梯度近似（#124）、island parent 缺資料（#111）。

---

## A. buildChains（行 964–1060）對 BoundaryTracer / VectorImage

原版對應物不是 chain：BoundaryTracer::traceBoundary（L8424）產出逐 region 的
節點環（region+24 節點 id 表、region+32 節點數），節點全域共享（48B/node），
removeRedundantNodes（L10074）再刪冗餘節點。以下逐項比對行為等價性。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 1 | 以度數≠2 頂點切 chain，兩側標籤固定（964–1030） | 逐 region 閉合節點環，共享節點（traceBoundary L8424；region 表 residual-gm-air §2.1） | 錯誤·不足 |
| 2 | 圖外標籤 -1，與圖內標籤同等產生邊（965–984） | 圖框有專屬 edge nodes（clampEdgeNodes L24257 四組邊節點）；背景是否為 region 查不到 | 查不到 |
| 3 | 水平邊方向 +x、右=下、左=上（982–984） | 環繞方向使總轉角期望 +2π（GM findPotential L44810，residual §1.4）；我方右側標籤與正鞋帶號自洽 | 一致 |
| 4 | 垂直邊方向 +y、右=左像素、左=右像素（987–989） | 同上，y 向下座標下與 #3 同一環繞約定 | 一致 |
| 5 | 只在兩側標籤不同時產生單位邊（984、989） | 邊界只存在於異 region 相鄰處（traceBoundary 規格） | 一致 |
| 6 | 每像素角都保留，含共線點（1011–1021） | removeRedundantNodes 刪冗餘節點，type=3 節點保留（L10356、L10520） | 錯誤·不足 |
| 7 | 度數 1 頂點為 chain 端點（1001–1002） | region 環無度數 1 端點；圖框節點另列 | 錯誤·不足 |
| 8 | 度數 3 頂點切斷 chain（1022） | 三 region 交點是共享節點，環在此轉向不切斷 | 錯誤·不足 |
| 9 | 度數 4（棋盤格）頂點切斷，但走法在 #12 | 同上，共享節點 | 錯誤·不足 |
| 10 | 兩端皆節點的邊從 x1 端出發（1008） | 環起點由 traceBoundary 決定，方向由環繞約定；我方方向可能與任一側 region 環相反 | 錯誤·不足 |
| 11 | 只有一端節點時從節點端出發、必要時反向（1008–1009） | 同 #10 | 錯誤·不足 |
| 12 | 度數 2 頂點取第一個未用候選邊（1024–1025） | 度數 2 時候選唯一（除已用邊），等價 | 一致 |
| 13 | chain 兩側標籤只取第一條邊（1017–1019） | 度數 2 轉角處兩側標籤對不變（幾何自洽）；但若 chain 誤入度數 4 區（不會，因 #9 切斷）才失效 | 一致 |
| 14 | 到達度數≠2 即停，含回到起點節點（1022） | 環不停止；chain 模型內自洽 | 錯誤·不足 |
| 15 | pts≥2 才保留 chain（1030） | region 環節點數可為 2 以下時 GM assert（residual §1.4 節點數≥2） | 查不到 |
| 16 | 無節點閉環第二趟處理，forward=true 起步（1033–1039） | 孤立 region 環方向由環繞約定；我方首邊為掃描序最上水平邊，右=下，與正環繞一致（洞環則相反，鞋帶號自動反） | 一致 |
| 17 | 閉環 pts 不重複首點（1047） | region 環節點表不重複首節點，邊以 (i+1)%n 閉合 | 一致 |
| 18 | 閉環 pts≥4 才保留（1057） | 1×1 像素環 4 節點；更小環不存在於像素格 | 一致 |
| 19 | 單位邊掃描序：水平全部先於垂直（982、987） | traceBoundary 順序不同；影響 chain 順序與後續投放序（見 #99） | 錯誤·不足 |
| 20 | normP 零向量回 (1,0)（959–961） | puncture 單位化：長度>0 才除，零邊保留零向量（L15062–15066）；angular 無零保護 | 錯誤·可修 |

## B. Optimizer::doCG（行 1067–1183）

對照 doCG L47073、doBasicCG L46550、initializeRun L46511、doLineSearch L46225、
doQuadraticLineSearch L45859、doBlindLineSearch L46100（residual-optimizer §1）。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 21 | n=0 回傳 0（1083） | doCG nVars=0 印錯 exit（residual §1.5）；明示偏離 | 錯誤·不足 |
| 22 | 初始 f 與梯度同一次 fg 求值（1086） | doBasicCG 先 findPotential 存 +288，再 findGradient（L46735–46756）兩次呼叫 | 錯誤·可修 |
| 23 | 初始 d=-g、ggOld=Σg²（1087–1088） | L46758–46777 同 | 一致 |
| 24 | eps 每 doCG 重設 maxEps（1089） | initializeRun eps=max_eps（L46518） | 一致 |
| 25 | learnedStep static thread_local，跨圖/跨物件保留（1084） | Optimizer 成員 +360，建構清零、跨 phase 保留、initializeRun 不重設（residual §1.4）；Bezier 是另一 Optimizer | 錯誤·可修 |
| 26 | counter 每 doCG 歸零、period=blind+seeing（1090–1091） | initializeRun counter=0、period 存 +352（L46525–46527） | 一致 |
| 27 | knockCount 每 doCG 歸零（1093） | initializeRun 重置清單（L46517–46527）不含 knock 計數 +332；跨 phase 保留 | 錯誤·可修 |
| 28 | fPrev 初始化 = f（1092） | doBasicCG 迴圈前 +296=+288（L46781–46782），且每輪首 +296=上輪 fmin | 一致 |
| 29 | maxIter≤0 不跑迴圈（1135） | max_iter>0 才進迴圈（L46783）；但原版仍先算 f/梯度/d，我方亦然 | 一致 |
| 30 | 每輪恰一次 line search（1135–1165） | L46788 每輪一次 doLineSearch | 一致 |
| 31 | type5 且 period>0 才 blind；period=0 落入 quadratic（1136、1164） | period=0 原版 idiv 除零（residual §1.4 邊界）；preset 不發生 | 錯誤·不足 |
| 32 | counter 先取模再分 seeing/blind（1137–1138） | L46133–46136 同 | 一致 |
| 33 | seeing 輪 quadratic 後 counter+=1（1139–1140） | residual §1.4 步驟 2 同 | 一致 |
| 34 | blind 步先夾 learned 再 ×0.8（1145–1148） | L46154–46176、先夾後乘（residual 更正 3） | 一致 |
| 35 | blind 失敗嚴格 fNew>fOld，相等成功（1151） | residual §1.4 步驟 3d 同 | 一致 |
| 36 | blind 失敗還原、counter=0、同輪 quadratic、counter=1（1152–1155） | 同上步驟 3d | 一致 |
| 37 | blind 成功不更新 learned、counter+=1（1156–1158） | 同上步驟 3e | 一致 |
| 38 | type3/4 不動、f 不變（1161–1162） | doThorough/doSecant 空殼回 0（L46088/46094）；但原版仍算 max\|d\|，無副作用差 | 一致 |
| 39 | type1/2 落入 quadratic（1164） | type1 assert 中止（L45817）；type2 quadratic 回傳效果 0 時再走 backtrack 中止（residual §1.2） | 錯誤·可修 |
| 40 | quadratic 進場夾 eps：maxD·eps>maxStep 時 eps=maxStep/maxD（1101–1102） | §1.3 步驟 1 同；maxD 在 doLineSearch 先算（L46225），值相同 | 一致 |
| 41 | epsEntry 在夾制後保存（1103） | use_eps_from_step=0 還原夾制後進場值（§1.3 步驟 5） | 一致 |
| 42 | 子輪評估 f0（已知）、f(eps)、f(2eps)（1107） | §1.3 步驟 2 同；但原版以 move 逐步移動+afterMove clamp，我方 evalAt 純函數（見 #146） | 錯誤·可修 |
| 43 | 候選取嚴格小於、同值偏好小步長（1108–1118） | §1.3 步驟 3 同順序 0→eps→2eps→二次點 | 一致 |
| 44 | a>0 才二次步，a≤0 不做（1112） | §1.3 步驟 2 同 | 一致 |
| 45 | quadratic 結尾一律更新 learned（1130–1132） | learned 只在 doBlindLineSearch 的 quadratic 輪更新（§1.4 步驟 5）；type0 路徑不更新 | 錯誤·可修 |
| 46 | delta 公式自 2eps 起算（1113） | §1.3 步驟 2 同式 | 一致 |
| 47 | delta 夾制 \|delta\|·maxD≤maxStep（1114–1115） | 同，max_step>0 時 | 一致 |
| 48 | delta=0 不評估（1116） | 同 | 一致 |
| 49 | 落點 x=base+bestT·d 後重算 f（1121–1122） | recallState+move(best) 後重算 f（§1.3 步驟 3）；clamp 差見 #42 | 一致 |
| 50 | 子輪末 eps=min(maxEps,max(minEps,eps·0.5))（1124） | §1.3 步驟 4 同 | 一致 |
| 51 | 繼續子輪條件 f0≠0 且相對改善>quadRelTol（1125） | §1.3 步驟 4 三條件之二；第三為子輪數上限，見 #52 | 一致 |
| 52 | 子輪上限 max(1,quadMaxIter)（1105） | quad_max_iter=0 時原版是否跑一子輪查不到；preset=1 | 查不到 |
| 53 | 收尾 eps=clamp(\|total\|·stepFraction) 或還原 epsEntry（1127–1129） | §1.3 步驟 5 同 | 一致 |
| 54 | quadratic 回傳 totalStep（1133） | 原版回傳 f_new-f_old、總步長存 +304；我方呼叫端不用回傳值，knock 用 f，內部等價 | 一致 |
| 55 | knock 判定在 line search 後、梯度前（1166–1171） | L46805–46819 同位置；但中間缺 endOfIteration（#56） | 一致 |
| 56 | 無 endOfIteration 回呼 | line search 後、knock 前呼叫 CS endOfIteration（L46800–46804、L12386） | 錯誤·可修 |
| 57 | 無每輪 inversion 標記/衰減 | endOfIteration：AA 時依 +104[phase] 分支 decrementNodeCounts+checkFlagged，或每 10 步 flagInversionNodes、其餘 checkFlagged（L12409–12455） | 錯誤·可修 |
| 58 | 無 forceCGReset/resetBestYet 副作用 | endOfIteration 有新標記→forceCGReset；特定分支→resetBestYet 重算 f 並令 +288=+296（L12434–12435、L45779–45785） | 錯誤·可修 |
| 59 | good = rel≥relTol 且 (abs≥absTol 或 abs<0)（1169） | L46809 同；f 變差時 rel<0 過不了門檻（residual 更正 1） | 一致 |
| 60 | rel = fPrev>0 ? abs/fPrev : 0（1168） | L46807 同 | 一致 |
| 61 | knockCount>knockOut 且 iter>minIter 才停（1171） | L46815–46819 嚴格大於、iter 0-based | 一致 |
| 62 | 梯度在 knock 後重算，含最後一輪（1172） | L46825–46841 同，max 檢查在梯度/beta 後（L46975–46987） | 一致 |
| 63 | beta=ggNew/ggOld，ggOld<1e-30 時 0（1174） | L46844–46858：fabs(ggOld)≥1e-30 才除，否則 0；NaN 時行為不同 | 一致 |
| 64 | d=beta·d-g 後算 -d·g（1175–1176） | L46859–46876 同 | 一致 |
| 65 | -dg≤0 或 iter%restart==0 時 d=-g（1177–1178） | L46878–46883 同；iter=0 必重置 | 一致 |
| 66 | restart=0 有防護（1177） | 原版除零、preset 不發生（residual §1.5） | 錯誤·不足 |
| 67 | 重置後 ggOld 仍更新為 ggNew（1179） | 迴圈尾 v29=ggNew（L46989）；max 到達時跳過更新但無後續影響 | 一致 |
| 68 | fPrev=min(fNew,fPrev) 單調基準（1180） | L46990 fmin(+288,+296) 供下輪 | 一致 |
| 69 | 結束多算一次 fg 回傳（1182） | doCG 結束重算 f 存 +288（L47123）；我方回傳值未用，副作用僅多一次能量求值 | 一致 |
| 70 | 無梯度範數收斂 | residual §1.5 明確無 | 一致 |

## C. punctureDecision 與特徵構造（行 1195–1207、1721–1770）

對照 isProbablyPuncturedNode L45083、punctureCorners L14794（blackbox Part3 §4）。
特徵欄位映射由偽 C L15086–15339 逐欄解出：c0..c4 依序存於連續 double 陣列，
分支比較的是 c1 與 c3。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 71 | 決策樹分支與門檻逐一相同（1198–1206） | L45083–45116、.rdata 常數驗證（Part3 §4.2） | 一致 |
| 72 | C≥0.611194 且 M<0.5 時回 C≥1.72002（1203） | 同 | 一致 |
| 73 | 低 C 分支先查 S≥0.0286571 且 C<0.483023（1205） | 同順序 | 一致 |
| 74 | f8=max(c0,c4)（1745） | f8 = c1≤c3 ? c4 : c0（L15111–15130 的 v49 寫入 f[8]）；是「較大近角對側的遠角」，非 max | 錯誤·可修 |
| 75 | three={c0,c1,c3}，c3>c1 時換 c4（1746–1748） | three={c0,c4,min(c1,c3)}，即 f2=f0-max(c1,c3)（L15176–15177、L15260）；我方 c1≥c3 分支錯（含等號） | 錯誤·可修 |
| 76 | f0=c0+c1+c3+c4、f1=c1+c3、f6=c2（1742–1744） | L15108–15109、f[6]=c2（L15126） | 一致 |
| 77 | f9..f14=六邊長（1749） | L15061、L15131–15134 | 一致 |
| 78 | f15 = c2 為 c0..c3 最大（1750） | max 迴圈只掃 c0..c3、c2 等於 max 才 1（L15136–15147） | 一致 |
| 79 | f15 命中無副作用 | 同條件另把 segment 旗標 byte \|=8（L15158–15169） | 錯誤·可修 |
| 80 | f16=min、f17=排序第二（1751–1754） | L15179、排序 [c0,c1,c3,c4] 取 [1]（L15262） | 一致 |
| 81 | 命中後 fixed=1，後續 phase 釘死（1764–1766） | 命中設 node type=3、segment 旗標 \|=1（L15374、L15410）；prior 迴圈 segment bit0 置位跳過 phase prior（L13698），節點仍自由 | 錯誤·可修 |
| 82 | f18/f20 變異數負值 clamp 0 再 sqrt（1757、1763） | 變異數<0 時只記錄診斷、f 值留負變異數不開根（L15191–15203、L15266–15273）；決策樹不用 f18/f20 | 錯誤·可修 |
| 83 | f19=three 排序中位（1758–1760） | 形式同（L15338），但 three 本身錯（#75）連帶錯 | 錯誤·可修 |
| 84 | 只處理 n>6（1725） | region 節點數≤6 跳過（L14985）；我方 n 是 chain 點數非環節點數 | 錯誤·不足 |
| 85 | 閉環每點為中心、開鏈 i=3..n-4（1730–1732） | 環上每節點輪流為中心（視窗滑動 L15450 起）；開鏈端點附近原版無對應 | 錯誤·不足 |
| 86 | 視窗六邊、c[k]=2-2u[k]·u[k+1]、中心 c2（1735–1740） | L15051–15083 同 | 一致 |
| 87 | 零長邊 u=(1,0)（1738 經 normP） | 長度>0 才單位化，零邊 u=0 向量（L15062–15066） | 錯誤·可修 |
| 88 | puncture 在 phase 的 CG 後、依 punctureAfter 開關（1722） | executeCurrentPhase：doCG 後若 do_puncture_corners[phase] 則 punctureCorners（L15757–15774） | 一致 |
| 89 | 特徵用 post-CG 位置、掃描中不改位置（1726–1728） | 同，掃描只改 type/旗標 | 一致 |
| 90 | f3、f4、f5、f7 未填（1741 全零） | f3=f4+f5、f4/f5/f7 由 c1/c3 分支填（L15123–15130、L15177）；決策樹不用此四欄 | 錯誤·可修 |

## D. gmCrumbEnergy（行 1214–1408）

對照 GM findPotential L44428、dropBreadCrumbs L40215、dropBreadCrumb L40131、
closePixel L41236、computePixelColor L42538（residual-gm-air §1）。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 91 | s 參數：上 x-i、右 1+(y-j)、下 3-(x-i)、左 4-(y-j)（1235–1238） | residual §1.3 同約定 | 一致 |
| 92 | 角點 s=0/1/2/3 依 (i,j)/(i+1,j)/(i+1,j+1)/(i,j+1)（1228–1233） | 同 | 一致 |
| 93 | 非 E 旗標 s=-1（1225） | 同 | 一致 |
| 94 | sParam 容差 1e-6、flagsFor 容差 1e-9 不一致（1226、1254） | 原版以旗標/格線判定，無雙容差；近格線點可能 flags 與 s 不自洽 | 錯誤·可修 |
| 95 | 起點必投，格線上且方向負時該軸 -1（1264–1268） | residual §1.2 步驟 1 同 | 一致 |
| 96 | 起點旗標 4/261/133/391（1256–1259） | 同（L40463–40494） | 一致 |
| 97 | DDA 哨兵 2.0、tn≥1 結束（1274、1282） | 同（§1.2 步驟 2） | 一致 |
| 98 | tx/ty≤t+1e-12 時作廢（1279–1280） | 原版無 epsilon 守衛；極短穿越可能被跳過 | 錯誤·可修 |
| 99 | 逐 chain、每段右側正向+左側反向交錯投（1309–1325） | 逐 region 環投放，像素鏈序=投放序（§1.1、§1.4）；交錯改變 run 切分 | 錯誤·不足 |
| 100 | 每邊只投一次（1311、1324–1325） | 每 region 邊0投兩次（轉角 0 與總轉角），形成閉合（§1.4）；註解稱近似但程式未重複首邊 | 錯誤·可修 |
| 101 | cumAngle 逐 chain 歸零、左側 +π（1312、1325） | 累積轉角逐 region、邊前加 wrap 差（§1.4）；chain 切斷使角度基準重置 | 錯誤·不足 |
| 102 | 轉角差 wrap 到 (-π,π]（1319–1320） | 同（while d>π 減、d≤-π 加） | 一致 |
| 103 | 角點穿越四像素旗標 387（1287–1290） | 同（§1.2） | 一致 |
| 104 | 垂直穿越兩側旗標 257、水平 129（1291–1296） | 同 | 一致 |
| 105 | 先刪 ≤2 run、再插角點（1361、1365–1387） | closePixel 先 checkInsert/checkClose 插角點，之後 cleanOutTwoCrumbRegions 刪 ≤2（§1.5 步驟 5） | 錯誤·可修 |
| 106 | 每對相鄰 crumb（含 wrap）都試插角點（1365–1371） | checkInsertCornerNodes 有三個排除條件（同 segment、相鄰 segment 且 s 同、雙 C 同 x/y）（§1.5 步驟 2）；wrap 由 checkCloseRegion 另判 | 錯誤·可修 |
| 107 | 插角方向由 dAng 符號、id 逆序 +2π（1370–1385） | insertCornerNodes 同公式與範圍（§1.5 步驟 4） | 一致 |
| 108 | 終點僅格線投、方向正時該軸 -1、旗標 +0x10（1300–1305、1260） | 同（§1.2 步驟 3） | 一致 |
| 109 | 越界 crumb 靜默丟棄（1247） | dropBreadCrumb 同（§1.2 步驟 4） | 一致 |
| 110 | reg<0 整邊不投（1243） | 原版無 -1 region；圖框邊由圖內 region 環投放，我方另一側有投，等價性取決於 #2 | 查不到 |
| 111 | 總和偏離直接排除，無 island 修正（1404） | 先 island/parent 修正再複判（§1.6b/c、§1.7）；parent 寫入者查不到 | 錯誤·不足 |
| 112 | 負 coverage 且節點數≥5 判壞（1396） | 門檻同（§1.6a），但 regNodes 計數錯（#113） | 一致 |
| 113 | regNodes=逐 chain 兩側 pts 數總和（1330–1332） | region 環節點數（region+32）；我方交點重複計、同 palette 多 component 合併計 | 錯誤·不足 |
| 114 | 片段上限 10，超過靜默 break（1362） | 條目上限 10、超過 assert（§1.6）；且我方只計 >2 的 run | 錯誤·可修 |
| 115 | 空 cell 用 label 硬色算 SSE（1339–1344） | setup 預填硬指派色、空鏈保留（§1.4、§1.8）；label=-1 時我方用透明黑，原版無此情形 | 一致 |
| 116 | coverage 鞋帶絕對座標、float、0.5、有號無 clamp（1389–1394） | 同（§1.6） | 一致 |
| 117 | rendered=Σ cov·palette 色（1399–1401） | Σ cov·region 色 byte/255（§1.6）；palette 色與 region 色來源不同屬上游 | 一致 |
| 118 | 壞像素貢獻 0（1404） | 渲染色改原圖色、貢獻 0（§1.6）；但原版另清鏈（梯度跳過）+標記 region 待 inversion 檢查，我方皆無 | 錯誤·可修 |
| 119 | 無總轉角檢查 | 總轉角與 +2π 差>0.001 記入待查集合（§1.4） | 錯誤·可修 |
| 120 | poly 依 run 內投放序（1366） | 鏈序經 closePixel 原地插入後的順序；我方投放序已不同（#99），註解稱角序但程式未排序 | 錯誤·不足 |

## E. smoothAllChains（行 1410–1775）

對照 CS execute L15827、initialize L14716、findPotential L13217、
findGradient L15918、afterMove L12287、endOfIteration L12386。

| # | 我方行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 121 | smooth≤0.001 直接 return（1413） | 無全域 smooth 門檻；phase 以 is_enabled 逐一開關（L15691） | 錯誤·可修 |
| 122 | priorStrength 乘 st.smooth（1525） | prior_strengths[phase] 直接用（L13324–13325）；smooth 是我方額外縮放 | 錯誤·不足 |
| 123 | 開鏈端點非變數、閉環全變數（1421–1424） | size=2·節點總數，全部節點為狀態變數（L12283、getStatePointers L13084） | 錯誤·不足 |
| 124 | GM 梯度邊距離近似（1598–1627） | findPixelGradient crumb 解析梯度（blackbox Part1 §1.3）；我方明示偏離 | 錯誤·不足 |
| 125 | vars 空 return（1427） | 節點數 0 時 prior+air 清零、只剩 measurement（L13771–13772）；doCG n=0 exit | 查不到 |
| 126 | orig=chain 初始點（1428–1431） | moved=目前-原始位置 float（node+16/+20，getMovedVector L24372） | 一致 |
| 127 | air region=4 連通 component、target=像素數（1443–1464） | region+0=原始 segment 像素數（residual §2.1）；segment 連通性定義屬上游 | 一致 |
| 128 | prior 逐 chain triple 一次（1545–1558） | 逐 region 逐 node 累加，共享節點在每個所屬 region 各計一次（L13469–13721） | 錯誤·不足 |
| 129 | chain 任一側小（≤7）整 chain 用 Quadratic（1486–1487、1555） | 小 region 用 Quadratic、大 region 用 phase prior，同一邊界兩側可各一份（L13666–13718） | 錯誤·不足 |
| 130 | chain 兩側 component 以首段中點 ±0.6 法線取樣（1471–1485） | region 身分由環結構確定，無取樣；取樣可誤判 | 錯誤·不足 |
| 131 | antiFlag 初始幾何嚴格交叉才標（1504–1519） | flagInversionNodes 含端點在段上 ±1、真交叉 ±2、base sign parity 判定（residual §2.4） | 錯誤·不足 |
| 132 | antiFlag phase 前算一次、永不衰減（1491–1520） | 每輪 endOfIteration 衰減（node+30>1 者 -1）+重標（L12440–12454、§2.4）；execute 後 AA 再全域標一次（L15900–15901） | 錯誤·可修 |
| 133 | phase 0..2 依序、disabled 跳過（1523–1524） | execute 三 phase 依序、executeCurrentPhase 內查 is_enabled（L15880–15898、L15691） | 一致 |
| 134 | quadTerm ce_step=1（1527–1530） | Quadratic 除以相鄰段 node 數 n1/n2（segment 表 +8，L13578、L13615；blackbox Part1 §2.1） | 錯誤·不足 |
| 135 | angularTerm 含 lenPen·(l2-l1)²（1532–1538） | Angular 含 length_penalty·(L2/n2-L1/n1)²（Part1 §2.1）；n=1 時等價 | 錯誤·不足 |
| 136 | angular 零長邊回 0（1535） | 無零保護，單位化除零（findAngularPriorPotential L12674） | 錯誤·可修 |
| 137 | prior 梯度中央差分 eps=1e-6（1543、1563–1570） | 解析梯度（findGradient L15918、angular/quadratic gradient 函式） | 錯誤·不足 |
| 138 | measurement type0 只計 vars、fixed 跳過（1577–1583） | 逐全部 node Σ\|moved\|²（L13818–13830）；跳過 fixed 改能量常數偏移，影響 rel 判定分母 | 錯誤·可修 |
| 139 | useGM 由 antiAliased 全 phase 共用（1466） | measurement_types[phase] 逐 phase（L13775）；preset 三 phase 同值，設定檔可改 | 錯誤·可修 |
| 140 | measurement type2（0.7 死區）未實作 | type2 公式確定（L13795–13814）；preset 無使用、啟用路徑查不到（residual §2.5） | 查不到 |
| 141 | air 只計 1..7 像素、coef=prior·5（1636、1658） | region+0≤7、coef=prior_strength·air(5)（L13352–13373）；像素數 0 的 region 原版亦進（target 0） | 一致 |
| 142 | air 面積逐 chain 有號鞋帶加總（1638–1654） | updateArea 逐 region 環鞋帶（L24211、L13371）；chain 歸屬取樣誤判時錯（#130） | 錯誤·不足 |
| 143 | air 梯度數值差分、面積即時重算（1660–1670） | 解析梯度且用 findPotential 更新過的 area（residual §2.2）；CG 流程中 area 為落點值，近似等價 | 一致 |
| 144 | anti prior 附加 1.5·Quadratic（1688） | 附加非取代、淨係數 1.5（residual §2.3 步驟 1–2）；但我方 triple 逐 chain 一次（#128） | 一致 |
| 145 | anti meas 固定 1.5·3·\|moved\|²（1690） | 1.5·node+30·\|moved\|²，node+30 由 3 衰減至 1（§2.3 步驟 4、§2.4） | 錯誤·可修 |
| 146 | clamp 只在最終寫回、全部 vars 依 orig 邊界判定（1772–1785，審計期間新增） | afterMove 每 move：clampEdgeNodes 釘邊節點一座標、clampMarginNodes 只夾初始近邊（<1.1 或 >dim-1.1）節點入 [0.01,dim-0.01]（L12287–12292、L21457、L24497、L45643 move 後呼叫） | 錯誤·可修 |
| 147 | anti 梯度只對中心變數（1691–1701） | Quadratic 梯度分發 prev/當前/next 三節點（findQuadraticPriorGradient L12560）；我方能量-梯度不一致 | 錯誤·可修 |
| 148 | CG 設定逐 phase 填入，其餘用預設常數（1706–1714） | executeCurrentPhase 複製該 phase 216B OptimizerSettings（L15725–15756）；預設值與 preset 相符處等價（上一輪已比參數） | 一致 |
| 149 | fixed 變數 CG 後還原 xBefore（1716–1720） | 無 fixed 概念（#81、#123）；我方梯度歸零使還原多半冗餘 | 錯誤·可修 |
| 150 | 無 initialize 步驟（GM setup 條件、margin 節點、perturbation） | initialize：任一 measurement=1 才 GM setup、initializeMarginNodes、AA buildIricNeighbors、initializeNodePositions（L14747–14772）；perturbation_range 用途未在此坐實 | 錯誤·不足 |
| 151 | execute 後無 flagInversionNodes | AA 時三 phase 後全域標一次（L15900–15901），供後續 Bezier 階段 | 錯誤·可修 |
| 152 | prior type 恆 Angular（大）/Quadratic（小、anti） | prior_types[phase] 0=Quadratic、1=Sqrt(abort)、3=Angular（L15710–15729）；preset 全 3 | 錯誤·可修 |

## 計數核對

- A buildChains：#1–20（一致 8、錯誤·可修 1、錯誤·不足 9、查不到 2）
- B doCG：#21–70（一致 37、錯誤·可修 9、錯誤·不足 3、查不到 1）
- C puncture：#71–90（一致 10、錯誤·可修 8、錯誤·不足 2、查不到 0）
- D gmCrumb：#91–120（一致 16、錯誤·可修 8、錯誤·不足 5、查不到 1）
- E smoothAllChains：#121–152（一致 7、錯誤·可修 11、錯誤·不足 12、查不到 2）

合計 152 項：一致 78、錯誤·可修 37、錯誤·不足 31、查不到 6。

## 建議修正順序（僅規格，不含程式）

1. puncture 特徵 f8/three/f3-f5-f7、f15 旗標副作用、命中改 segment 旗標跳 prior（#74、#75、#79、#81、#90）。
2. CG 狀態生命週期：knockCount 跨 phase、learned 只在 blind 路徑更新且屬 Optimizer 物件（#25、#27、#45）。
3. afterMove clamp 移入每次 move（含試探），margin 節點集合依初始位置 <1.1 判定（#146、#42）。
4. endOfIteration：衰減、標記、forceCGReset/resetBestYet 時序（#56–#58、#132、#145、#151）。
5. crumb：邊0雙投、closePixel 先插後刪、checkInsert 排除條件、壞像素清鏈+標記、總轉角檢查（#100、#105、#106、#118、#119）。
6. anti 梯度補鄰點分發（#147）；measurement 不跳 fixed（#138）；type1/2 分派（#39）。
