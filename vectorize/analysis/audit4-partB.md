# 第四輪核心再檢查 B 域：GM / ContourSmoother 未修架構項

日期：2027-01-01。範圍：audit3-core-code 未修 B 項（B#82、#100/#101、
#106、#111、#120、#122、#133/#135、#169、B#17）及 GM 梯度/island
證據不足項。對照 `~/workspace/user/files/engine_project.dll.c` 對應定義
（行號 L）與 DLL 反組譯（objdump，parent 寫入者搜尋）。原則：絕對證據
才改、不擬合、不複製程式碼；只述規格與常數。
改動：`src/engine.cpp` GM/smoother 段（+ subPixel tie key、doCG 回呼
介面），改前重讀、最小改動。判定標籤：[實作] 本輪照證據實作；
[更正] 前輪判定/前提錯誤，本輪以證據更正；[一致] 原已一致；
[不足] 證據不足或架構差，未改或僅近似；[偏離] 明示安全偏離。

## 摘要（先講結論）

- 比對 **84 項**（統計見文末）。
- **三處前輪前提更正**：(1) B#111 邊0雙投不存在——GM findPotential
  迴圈在 v24=n 時只累積總轉角、跳過投放，每邊只投一次；
  (2) B#120 單顆 run 不插角——closePixel 須先找到相鄰同 region 對
  才處理 run，單顆直接被 cleanOut 刪除，我方原行為等價；
  (3) island 候選掃描跳過的是**末**片段（掃 0..n-2），非 residual
  報告所寫首片段。另 cleanOut 尾 run 長度 2 保留（非全刪 <=2）。
- **本輪實作**：endOfIteration 全排程（AA 門檻、puncture/一般分支、
  衰減、checkFlagged、forceCGReset/resetBestYet 時序）、anti 狀態
  （prior 位元不清除、meas 計數 3→1、初始未標記、非 AA 不啟用）、
  sParam 旗標驅動 exact 判定（NW 角 s=4）、DDA 格線狀態推進
  （移除 epsilon）、起訖 exact 旗標與 trunc 像素、左側逆序遍歷
  id/累積轉角、closePixel/cleanOut 精確語意、壞像素/總轉角記入
  待查集合、GM 解析梯度（findPixelGradient +
  computePartialGradients，取代邊距離近似）、prior/meas 無效型別
  跳過 phase、subPixel tie key 改鄰居像素索引。
- **island 結論**：parent 欄位（region+72）在偽 C 中僅見
  buildRegions 初始化 -1 與讀取處（dump_islands、
  computePixelColor、findPixelGradient），DLL 反組譯亦未定位其他
  寫入者。parent 全 -1 時 island 修正為 no-op（候選恆 -1、扣減
  恆跳過），我方不實作 island 與原版能量等價；若存在遮蔽寫入者
  則屬證據不足，不擬合 parent 推定。
- **GM 梯度驗證**：合成場景數值微分（eps=1e-3，避 float crumb
  捨入噪音）內部點解析/數值誤差 ~1e-4 量級；端點在圖邊 exact
  格線時能量不連續（原版同），不計。

## A. endOfIteration / anti 衰減（B#82）

對照 ContourSmoother::endOfIteration L12386、afterCGReset（L12287
afterMove 後）、Optimizer::doBasicCG L46550、forceCGReset L46473、
resetBestYet L45779、VectorImage::decrementNodeCounts L20919、
setNodeInversionState L20975、flagInversionNodesForRegion L24988、
flagInversionNodes L25392、GM::checkFlaggedRegionsForInversions
L39291、CS::execute L15827、CS::findPotential L13218。

| # | 項目 | 原版證據 | 我方 | 判定 |
|---|---|---|---|---|
| 1 | AA 門檻 | endOfIteration 僅 is_anti_aliased 非零才做標記/衰減 | 原 antiFlag 全類型預先標記；改僅 AA 啟用 | [實作] |
| 2 | puncture 分支 | punctureAfter[phase] 時每輪 decrementNodeCounts + checkFlagged | 照此排程 | [實作] |
| 3 | puncture 副作用 | 兩者之和非零才 resetBestYet（f 與 fPrev 皆重算） | 同 | [實作] |
| 4 | 一般分支全域檢查 | iter%10==9（CS+176 ctor 10）flagInversionNodes | 同 | [實作] |
| 5 | 一般分支其餘輪 | checkFlaggedRegionsForInversions | 同 | [實作] |
| 6 | forceCGReset | 有新標記/衰減時 d=-g_old（舊梯度） | 同；原無此步 | [實作] |
| 7 | afterCGReset(0) | AA 且旗標 0 時 resetBestYet | force 路徑同 | [實作] |
| 8 | restart/下降性 reset | forceCGReset(1) 不 resetBestYet，d=-g_new | 原 d=-g_new 已等價 | [一致] |
| 9 | beta 時序 | force 後 beta 仍照常計算，d=beta*(-g_old)-g_new | 回呼在 knock 前改 d，beta 計算不變，自然成立 | [實作] |
| 10 | knock 時序 | endOfIteration 在 line search 後、knock 前，knock 用 reset 後 f/fPrev | 回呼位置同 | [實作] |
| 11 | decrementNodeCounts | count>1 者 -1（停在 1），回傳衰減數 | 同 | [實作] |
| 12 | flagInversionNodes 回傳 | 先衰減、再逐 region 標記，回傳衰減數+新標記數 | 同（偵測近似見 #19） | [實作] |
| 13 | 標記寫入 | count=3、旗標 \|=0x16，新標記=bit1 原未置位 | 同 | [實作] |
| 14 | bit 清除 | region 檢查前清低 nibble（bit1 清、0x10 antiPrior 保留不清除） | antiPrior 置位後不清除、bit1 檢查前清 | [實作] |
| 15 | anti prior 項 | bit0x10 額外加 1.5*Quadratic（附加非取代 phase prior） | 同 | [一致] |
| 16 | anti meas 項 | 1.5*count*\|moved\|^2，count 3→2→1 | 原固定 1.5*3；改計數 | [實作] |
| 17 | 初始狀態 | 節點初始未標記，initialize 不預標記；非 AA 全程不啟用 | 移除預先標記 | [實作] |
| 18 | execute 後標記 | 三 phase 後 AA 再 flagInversionNodes 一次 | 無能量消費者，未實作狀態 | [不足] |
| 19 | 偵測判定 | base sign offset、端點在段上 +-1、真交叉 +-2、連續反轉>20 重算 base | 僅嚴格交叉、標記交叉段端點 | [不足] |
| 20 | checkFlagged 消費 | 逐待查 region 標記、回傳>0 布林、清空集合 | 集合消費清空；回傳計數僅以 >0 判定，等價 | [實作] |

## B. sParam / 旗標 / DDA（B#100/#101/#106）

對照 GM::dropBreadCrumb L40084（s 計算 L40142 起）、
dropBreadCrumbs L40215（起點 L40463、DDA L40524 起、終點 L40809）。

| # | 項目 | 原版證據 | 我方 | 判定 |
|---|---|---|---|---|
| 21 | s 門檻 | 僅 E 旗標（bit0）算 s，否則 -1 | 同 | [一致] |
| 22 | 垂直分支 | 旗標 bit8(v)：x==i exact 時 s=4-(y-j)，否則 1+(y-j) | 原幾何容差判邊；改旗標驅動 exact | [實作] |
| 23 | NW 角 | (i,j) s=4 非 0 | 修正（原回 0，差一整圈） | [實作] |
| 24 | 其餘角 | NE=1、SE=2、SW=3 | 同 | [實作] |
| 25 | 水平分支 | 無 v：y==j exact 時 s=x-i，否則 3-(x-i) | 同 | [實作] |
| 26 | 精度 | s double 計算存 float；座標存 float | 同（原以 float 座標算 s） | [實作] |
| 27 | 起點旗標 | exact 等於 floor：角 391、垂直 261、水平 133、內部 4 | 原 1e-9 容差；改 exact | [實作] |
| 28 | 起點像素 | floor，格線軸方向負時該軸 -1（僅格線軸） | 同 | [實作] |
| 29 | DDA 終止 | tx/ty 哨兵 2.0，皆 >=1 結束 | 同 | [一致] |
| 30 | 穿越分支 | ty>tx 垂直格線，否則水平（平手水平，角點另判） | 同 | [一致] |
| 31 | DDA 推進 | 格線座標狀態推進，無 epsilon 守衛 | 原 t+1e-12 作廢；改狀態推進移除 epsilon | [實作] |
| 32 | 角點穿越 | 交點兩座標 exact 整數，四像素 387，序 (i,j)(i-1,j)(i,j-1)(i-1,j-1) | 同 | [實作] |
| 33 | 一般穿越 | 兩側像素旗標 257/129，第二像素偏移 (-1,0)/(0,-1) 不分方向 | 同 | [一致] |
| 34 | 穿越像素索引 | (int) trunc 非 floor | 原 floor/round；改 trunc | [實作] |
| 35 | 終點投放 | 僅格線投，旗標起點型+0x10（407/277/149），像素 trunc、格線軸方向正時 -1 | 原容差+floor；改 exact+trunc | [實作] |
| 36 | DDA 步數上限 | 原版無上限 | 我方 guard 100000 安全上限（邊穿越逾此才觸發） | [偏離] |

## C. 投放序 / 總轉角 / checkInsert / 單顆 run（B#111/#120/#122/#135）

對照 GM::findPotential L44429（投放迴圈 L44654 起、總轉角
L44810）、closePixel L41236、checkInsertCornerNodes L41081、
checkCloseRegion L41161、insertCornerNodes L40987、
insertCornerNode L40952、cleanOutTwoCrumbRegions L38956。

| # | 項目 | 原版證據 | 我方 | 判定 |
|---|---|---|---|---|
| 37 | 邊0投放 | v24=0..n，v24=n 只累積總轉角跳過投放，每邊一次 | 原每邊一次已正確；註解「邊0雙投近似」錯誤已移除 | [更正] |
| 38 | 累積轉角起點 | 邊0 cum=0（相對值），逐邊加 wrap 差 | 右側同；左側改逆序相對值 | [實作] |
| 39 | wrap 嚴格性 | d>pi 減 2pi、d<-pi 加 2pi，d=-pi 保留 | audit3 已修 | [一致] |
| 40 | 總轉角檢查 | \|total-2pi\|>0.001 記入待查集合，能量不受影響 | 閉環 chain 檢查並記入 | [實作] |
| 41 | 總轉角符號 | region 環期望 +2pi（反向環必記入） | chain 以總轉角符號判內側 label，近 0 兩側皆記 | [不足] |
| 42 | 左側遍歷 | region 環 id/轉角皆遍歷序 | 左側改逆序 id 與累積轉角（原 id 為正序、角度 +pi） | [實作] |
| 43 | checkInsert 門檻 | 雙 E 才插角 | 同（原以 s<0 近似） | [實作] |
| 44 | 同 segment 排除 | cur.id==nxt.id 不插 | 同（加 chain 身分，見 #48） | [實作] |
| 45 | 相鄰 segment 排除 | nxt.id==(cur.id+1)%nodeCount 且 s exact 同不插 | 同 | [一致] |
| 46 | 雙 C 排除 | 雙 C 且同 x 或同 y 不插 | 同 | [一致] |
| 47 | checkClose 排除 | 尾首雙 E、僅相鄰 segment 且 s 同不插（無同 id/雙 C 排除） | 同 | [一致] |
| 48 | chain 身分條件 | 原版 id 為 region 環序，本身含身分 | 我方 id 為 chain 遍歷序，須加 chain 才等價；開鏈交界 successor 未知 | [不足] |
| 49 | 單顆 run | closePixel 須相鄰同 region 對才處理，單顆不插角、cleanOut 刪 | 原先丟等價；B#120 前提更正 | [更正] |
| 50 | 成對 run | checkInsert 逐對 + checkClose 尾接首，先插後刪 | 同 | [一致] |
| 51 | cleanOut 非尾 | 長度 <=2 的 run 刪除 | 同 | [實作] |
| 52 | cleanOut 尾 run | 長度 2 保留、長度 1 刪除 | 原全刪 <=2；修正 | [實作] |
| 53 | 片段上限 | 片段數 >10 觸發 Vec assert | 我方標壞像素貢獻 0 | [偏離] |
| 54 | coverage | 鞋帶絕對座標 float、有號無 clamp、x0.5 | 同 | [一致] |

## D. 壞像素 / island / GM 梯度（B#133、梯度/island 不足項）

對照 computePixelColor L42538（island L43066 起）、
regionToIsland L39084、dump_islands L39116、buildRegions L77243、
findPixelGradient L43524、computePartialGradients L39253、
GM::findGradient（呼叫 findPixelGradient）。

| # | 項目 | 原版證據 | 我方 | 判定 |
|---|---|---|---|---|
| 55 | 負 coverage 計數 | 任一片段 cov<0 計數+錯誤旗標\|=1；節點>=5 才判壞 | 能量面同 | [一致] |
| 56 | 總和正常+負壞 | \|sum-1\|<=0.001 但負壞成立仍排除 | 同 | [一致] |
| 57 | 總和偏離+負壞 | 跳過 island 直接排除 | 同 | [一致] |
| 58 | island 候選掃描 | 掃片段 0..n-2（跳末片段），parent>=0 且不在片段表者為候選 | residual 報告寫跳首片段，更正 | [更正] |
| 59 | 候選衝突 | 第一個候選保留，之後不同候選只計數 | 未實作（parent=-1 不觸發，見 #63/#64） | [不足] |
| 60 | 候選追加 | 追加片段 cov=+1、rendered+=候選色、sum+=1 | 同上 | [不足] |
| 61 | 父片段扣減 | parent 在片段表：該項 cov/rendered/sum 扣子片段 cov | 同上 | [不足] |
| 62 | 候選扣減槽位 | parent<0 且候選存在：cov 寫入槽位=目前片段數（off-by-one，儲存 cov 不扣、rendered/sum 扣） | 同上 | [不足] |
| 63 | parent 寫入者 | 僅 buildRegions 初始化 -1 與三處讀取，偽 C+反組譯未定位其他寫入 | 不擬合 parent | [不足] |
| 64 | island 等價性 | parent 全 -1 時候選恆 -1、扣減恆跳過，修正為 no-op | 不實作 island，能量等價（條件同 #63） | [實作] |
| 65 | 壞像素副作用 | 片段 region 全記入待查集合、清鏈（梯度跳過）、rendered=原圖色、回 -1 | 記入集合+貢獻 0+梯度跳過 | [實作] |
| 66 | 總和偏離排除 | island 後仍偏離：旗標\|=2、記入集合、清鏈、rendered=原圖色 | 同 #65 | [實作] |
| 67 | 梯度入口 | findPixelGradient 重算 computePixelColor，鏈空（壞像素已清）無梯度 | 壞像素跳過梯度 | [實作] |
| 68 | 梯度純量 | s=0.5*sum_c colorDiff[c]*(rendered-obs)[c]，float 求和 | 同（double 求和，捨入級差） | [實作] |
| 69 | colorDiff | (candidate\|parent)>=0 時 color_reg-color_parent，否則 color_reg | parent=candidate=-1 時 color_reg | [實作] |
| 70 | crumb 對 | next 同 reg 取 next，否則取 run 首（wrap） | 同 | [實作] |
| 71 | 第一貢獻 | E：軸判定 ((h 旗標或邊兩端 x 同) 且 y 不同) 軸0 係數 +next.y，否則軸1 係數 -next.x | 同 | [實作] |
| 72 | 第二貢獻 | 對 next crumb 係數反號（-cur.y / +cur.x） | 同 | [實作] |
| 73 | 非 E crumb | 梯度 s*(other.y,-other.x)（第二貢獻反號）分發至邊起點 node | 同 | [實作] |
| 74 | partial gradients | t=(crumb[oth]-p1[oth])/(p0[oth]-p1[oth])、u=(p0[axis]-p1[axis])/denom，out0=(t,-ut)、out1=(1-t,-u(1-t)) 分軸置入 | 同 | [實作] |
| 75 | 插入角梯度 | id=-2 不分發，但作對方座標參與係數 | 同（角 crumb 入鏈） | [實作] |
| 76 | 終點旗標梯度 | 0x10 時邊序號 +1（mod nodeCount）再分發 | idxNext 邊分發；開鏈末端無次邊跳過 | [實作] |
| 77 | 待查集合累積 | findPotential 期間累積，checkFlagged 才清空 | fg 評估累積、回呼消費清空 | [實作] |
| 78 | 梯度數值驗證 | 解析梯度應為能量導數（拓撲固定區間） | 合成場景內部點誤差 ~1e-4（eps=1e-3） | [實作] |

## E. priorType / subPixel tie（B#169/#17）

對照 executeCurrentPhase L15640、SubPixelSegmenter::mergeLoop
L78878（boundary 迭代 L79041 起）。

| # | 項目 | 原版證據 | 我方 | 判定 |
|---|---|---|---|---|
| 79 | measurement 無效 | >2 印錯 exit | 跳過該 phase（audit3 無 measurement 改此） | [偏離] |
| 80 | prior 無效 | 非 0/1/3 印錯 exit | 跳過該 phase，不再靜默 Angular | [偏離] |
| 81 | prior=1 | sqrt prior 函式 assert abort（大 region 呼叫時） | 大 region 不加 phase prior，小 region Quadratic 照常 | [偏離] |
| 82 | tie key | boundary set 像素升序，鄰居首次出現 key=最小段外像素索引 | 原 min(own,鄰居)；改鄰居像素索引 | [實作] |
| 83 | tie 判定 | metric 嚴格更小才換 best，平手先出現者勝 | 同 | [一致] |
| 84 | anti 偵測效能 | 原版逐 region 邊出現表檢查 | 我方空間格網配對（自有實作）；跨 >64 格的退化長段只入一格，兩長段交叉可能漏檢 | [不足] |

## 計數核對

84 項：[實作] 50、[更正] 3、[一致] 16、[不足] 10、[偏離] 5
（50+3+16+10+5=84，編號 1-84 無缺號；以表格列標籤計數核對）。

## 驗證：CLI Samples + ASAN

CLI（-O2，官方 Samples 自動判斷）：

| Sample | 色 | 路徑 | 節點（本輪） | audit3 節點 | 官方節點 |
|---|---:|---:|---:|---:|---:|
| Logo With Blending Small | 2 | 15 | 233 | 227 | 128 |
| Logo With Blending | 6 | 17 | 503 | 415 | 381 |
| Logo With Transparency | 4 | 15 | 387 | 345 | 253 |
| Logo Without Blending | 2 | 15 | 245 | 253 | 280 |

節點變化含同期其他輪次對 engine.cpp 的並行修改（分類/palette 等，
Blending 色數與 audit3 不同），不能全歸因本輪；本輪 GM 能量/梯度/
anti 排程本身亦會改變平滑結果，節點數非正確性判準。SVG 無
NaN/inf。GM 解析梯度合成場景數值微分驗證見 #78。
ASAN+UBSAN（-O1 -fsanitize=address,undefined
-fno-sanitize-recover=all）：四 Samples 全 exit 0、無 sanitizer
錯誤、SVG 無 NaN/inf；節點 233/485/364/245（ASAN 二進位編譯
時點與一般版不同，期間 engine.cpp 有並行修改，故與上表不全同）。

## 殘留缺口（證據不足，不擬合）

- flagInversionNodesForRegion 完整判定（base sign、端點在段上、
  連續反轉重算）與 region 環架構（chain 模型差）：偵測僅嚴格交叉。
- island parent 寫入者未定位；parent 非 -1 的情形（若存在）未還原。
- checkInsert 開鏈交界 successor、總轉角內側 label 判定為 chain
  映射近似。
- 投放序仍為 chain-major（原版 region-major），像素鏈序不同；
  左側逆序已使單 chain 內遍歷序正確。
- 端點節點非變數（原版全節點變數）：GM 梯度分發至端點時我方丟棄。
