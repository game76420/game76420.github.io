# 第三輪核心代碼審計 Part C：smooth 尾段 / BezierFitter / preset / classify / flatten / assemble / vectorize 開頭

範圍：`src/engine.cpp` 行 1801–2700 全文逐函式審計（smoothAllChains 尾段
1801–1984、bezierAt/fitBezierCurveSSE 1988–2080、fitChain 2088–2184、
reversedSegs 2188–2197、presetParams 2201–2267、classifyImage 2274–2526、
flattenAlpha 2529–2541、assembleFromLabels 2548–2678、vectorize 開頭
2681–2700）。對照 `~/workspace/user/files/engine_project.dll.c` 對應定義
（行號以 dll.c L 標示）與既有分析（blackbox-part2、residual-gm-air、
residual-optimizer-classifier、presets.md）。參考 audit2-partC 避免重複：
已修項只驗證落地狀態，新項聚焦輸入輸出、公式、常數、分支、迴圈、
比較嚴格性、索引/記憶體安全與純代碼 bug。唯讀審計，未改 src；
只述規格，不複製反編譯程式碼。

判定標記（每項第一個標記為主判定）：一致＝與證據/規格相符；
錯誤-絕對證據可修＝有絕對證據可給精確修正；證據不足＝已知偏離或
風險但證據不足以給等價修正；查不到＝原版對應行為無證據；
推定＝依現有證據推定、未坐實。純代碼 bug 另加標記。

audit2-partC 已修項驗證結論（詳見對應編號）：#2 死碼 fitCubicRun 已刪
（本段 #35）、#21 m<=0 控制點已改（#37）、#52 maxIter<=0 已改（#66）、
#55 final<=initial 照算 factor 已改（#68）、#61 合併後跳過已改（#73）、
#64/#66 swap guard 不參與決策已改（#76）、#76/#88 fitChain CG 已刪
（#82）、#155 area label guard 已加（#150）。#54 factor float 捨入
部分落地但多一次捨入（#67，新發現）。#143/#144 分類 quality/ext
仍未修（#136/#137）。

## A. smoothAllChains 尾段：GM 梯度 / air / anti / CG 呼叫 / puncture（1801–1984）

1. GM coverage 梯度 dEdCov=Σ(rendered-obs)(colR-colL)、coeff 乘法線 nrm（1801–1812）vs GM 能量 0.5·Σ(rendered-obs)²（residual-gm-air §1）【一致】0.5 與微分 2 相消，係數正確；法線符號經東向/南向邊驗算，covR 高值落在 labelRight 側，符號正確。梯度本身仍是邊距離近似（原版 findPixelGradient 未還原），此點屬既有偏離。
2. covR<=0 或 >=1 跳過該取樣（1799 附近，梯度段 1801 起承接）vs 原版 crumb coverage 有號無 clamp（residual-gm-air §1.5）【證據不足】clamp 後導數為零的處理與原版有號 coverage 不等價，無等價規格。
3. 取樣權重 wgt=len/samples、t=(sIdx+0.5)/samples 中點取樣（1807、1793）【推定】原版逐像素 crumb 光柵化，無此取樣規格；len=0 時 wgt=0、梯度為零，安全。
4. 閉環 n=1 時 vids[0]==vids[1]，梯度以 (1-t)+t 分兩次累加同一變數（1808–1812）【一致】總和等於整段導數，無重複計錯。
5. fixed 檢查（1809、1849、1883、1894）【證據不足】【純代碼bug】fixed 向量全程只初始化為 0、從未寫入 1（全檔 grep 無賦值），四處檢查為死碼；若日後啟用 fixed，meas type0 梯度（範圍外）不跳 fixed 而此處跳，屆時能量/梯度不一致。現行為無影響，可刪或補齊語意。
6. img.at(px,py)（1801）索引安全【證據不足】【純代碼bug】px,py 已在取樣迴圈做邊界檢查，但 Image::at 不驗 pixels.size()，pixels 短於 width*height 時越界讀；全段多處同型（classify、assemble），屬輸入契約未驗證。
7. air 參與條件 pixelCount<=7、>7 跳過（1823）vs residual-gm-air §2.2（region+0<=7 參與、>7 完全跳過）【一致】pixelCount<=0 分支不可達（region 建立後必遞增），死條件無害。
8. air 能量 coef=priorStrength*5、E+=coef*(area-pixelCount)²（1844–1846）vs coef=prior_strength×air_pressure_weight（preset 全 5）、target=原始像素數不縮放（residual-gm-air §2.1–2.2）【一致】airWeight=5 硬編碼於範圍外（1637 附近），preset 全組同值故等價；GUI 改 ep 無此欄位。
9. signedArea 鞋帶公式 sign*0.5*(a.x*b.y-b.x*a.y)、sign 依 labelRight=+1/labelLeft=-1（1830–1838）vs updateArea 0.5·Σ(x_i*y_{i+1}-y_i*x_{i+1})（dll.c L24211 附近、residual-gm-air §2.2）【推定】公式一致；sign 約定與 buildChains 右側標籤自洽（audit2-partB #3/#4），但 chain 歸屬 region 的映射為推定（見 #10）。
10. chain 歸屬以首段中點法線兩側取樣定 chainCompA/B（範圍外 1610–1626，1829 使用）【證據不足】長 chain 沿途兩側 region 改變時（chain 標籤只存首段），signedArea 會漏計或誤計整條 chain；原版逐 region 節點環無此問題。架構性偏離，無局部等價修正。
11. 開鏈（貼圖框）參與 signedArea（1835 segCount=n-1）【推定】圖框邊 chain 標籤一側為 -1、另一側為 region，集體拼出封閉邊界時面積正確；任一邊界 chain 因 #10 漏計則面積系統性偏小，target 仍為像素數，能量把邊界往外推。
12. air 梯度中心差分 eps=1e-6、2*coef*diff*dArea（1852–1856）【一致】【純代碼bug】面積對座標為二次式，中心差分數學上精確（僅捨入差），與原版解析分發（residual-gm-air §2.2）等價；但每變數每軸複製整條 xv 並重算全部 chain 面積，複雜度 O(變數×chain 總點數)，小 region 多時為效能熱點，解析式可直接替代。
13. air 梯度跳 fixed、能量不跳（1847–1849）【證據不足】同 #5，fixed 恆假故現無影響。
14. anti-inversion Quadratic 淨係數 1.5（1875）vs anti_inv_pot_prior_scale=1.5、淨係數即 1.5 不乘 prior_strength（residual-gm-air §2.3）【一致】小 region 標記節點總係數 prior+1.5、大 region Angular+1.5 Quad，附加非取代，與證據相符。
15. anti meas 係數 1.5*3=4.5 恆定（1877）vs anti_inv_pot_meas_scale×node+30，權重由 3 衰減至 1（residual-gm-air §2.3–2.4）【證據不足】我方 antiFlag 在 phase 前算一次、權重不衰減、標記不隨 move 更新（原版 afterMove 動態標記）；係數初值正確，時序與衰減無等價局部修正。
16. anti Quad 三點取同 chain 前/當前/後（1867–1874），每變數只計一次【證據不足】原版逐 region 節點出現次數累加，共享節點在多 region 出現時計多次；我方 chain 模型只計一次。開鏈端點非變數故 max/min 夾制（1867–1868）不可達，閉環 n<=2 時三點重複、梯度分發求和仍正確。
17. anti Quad 梯度分發 prev/當前/next 三節點中心差分（1880–1892）【一致】與能量（1875）微分一致；同節點在三位置重複出現時逐位置偏導求和正確。
18. anti meas 梯度 2*1.5*3*moved（1894–1896）【一致】與能量 4.5*|moved|² 微分一致。
19. CG 設定逐 phase 複製 maxIter/minIter/knockOut/restart/lineType/relTol/absTol，minEps 用純量（1902–1910）vs presets.md phase_0/1/2 CG 列【一致】cg_min_eps 三 phase 同值（photo 1e-4、其餘 1e-6），純量等價。
20. doCG 回傳值忽略、x 原地更新（1911）【推定】原版 executeCurrentPhase 亦不依 doCG 回傳分流（algorithm-evidence §ContourSmoother）；x 長度由 vars*2 決定，fg 內 grad 索引 vid*2+1 不越界前提是 doCG 傳入同長度 grad。
21. puncture 在每 phase CG 後、依 punctureAfter[phase] 開關（1913）vs do_puncture_corners[phase] 在 doCG 後（dll.c L15757–15774 附近）【一致】photo 高 detail punctureAfter={0,1,0} 但 phaseEnabled={1,0,0}，phase1 整段跳過，puncture 永不執行，與 preset 組合語意一致。
22. puncture 跳過 n<=6 的 chain、開鏈 i 範圍 [3,n-3)、閉環全 i（1916、1921–1923）【推定】特徵窗需 i-3..i+3 共 7 點，n=7 閉環繞圈取點成立；原版 punctureCorners 逐 region 環、節點數下限規格查不到。
23. 零長邊 u 保留零向量、c=2-2*dot 得 2（1930–1934）【證據不足】audit2-partB #20/#87 已定此處理；單位邊 c 值域 [0,4]，零向量使相鄰 c 皆為 2，特徵落入決策樹中段，無原版對應證據。
24. c[k]=2-2*dot(u[k],u[k+1])、k=0..4（1934）【一致】與 audit2-partB 特徵規格相符，迴圈界正確（u 共 6 條邊）。
25. f0=c0+c1+c3+c4、f1=c1+c3、f6=c2、f3=f4+f5 及 c1<=c3 分支定 f4/f5/f7/f8（1936–1948）【一致】audit2-partB #74/#75/#90 修正已落地；平手 c1==c3 走 f8=c4 分支，與證據分支序相符。
26. f9–f14=edgeLen[0..5]、f15 中心 c2 為 c0..c3 最大（不含 c4）取 1（1951–1952）【一致】f15 用 >= 含平手，與證據相符。
27. f16/f17 為 {c0,c1,c3,c4} 排序後最小/次小、f19 為 three 中位數（1953–1964）【一致】sort 升冪取 [0]/[1]、threeSorted[1]，索引正確。
28. f18/f20 變異數公式 0.25*Σv²-mean²、Σv²/3-mean²，負變異數保留不開根不 clamp（1957–1968）【一致】audit2-partB #82 規格；mean4=f0/4、mean3=f2/3 與分子集合一致。
29. puncture 命中只設中心節點 punctureSkipVar、跨 phase 不清除（1969–1973）【證據不足】原版 segment 旗標 bit0 使後續 phase 跳過該段 prior（audit2-partB #81）；我方以中心節點 triple 近似 segment 身分，旗標生命週期（是否每 phase 重置）無證據。節點保持自由、不釘死，已與證據一致。
30. punctureFlatnessThresh/punctureCornerThresh 存入 ep（2234–2235）但 puncture 段不讀【證據不足】【純代碼bug】原版 punctureCorners 用 flatness/corner 雙門檻（presets.md、algorithm-evidence）；我方以決策樹（punctureDecision）替代整段，兩參數為死參數，GUI/preset 改值無效。門檻判定公式查不到，不可擬合。
31. 寫回前 clampAfterMove(x) 再逐 vars 寫回 chain pts（1981–1983）【一致】與 audit2-partB #146（每次 move clamp）疊加，寫回再套同一規則無害；非變數端點不寫回，原座標保留。
32. priorStrength 乘 st.smooth（範圍外 1670 附近）連帶縮放 air coef，但 anti Quad/meas 係數不縮放（1875、1877）【證據不足】smooth 為 GUI 自創倍率，原版無對應；縮放範圍不一致（air 隨 smooth、anti 不隨）屬產品行為，無證據可判對錯。smooth=0 時 prior 與 air 消失、anti 仍作用，smooth<0 時能量符號翻轉，輸入未驗證。

## B. bezierAt / fitBezierCurveSSE（1988–2080）

33. bezierAt 三次 Bernstein 係數 1/3/3/1（1988–1992）vs BezierFitter::findPotential 資料項基底（dll.c L5337 起、blackbox-part2 §3.4）【一致】
34. bezierAt t 不夾 [0,1]、NaN 直接傳播（1989–1991）【證據不足】【純代碼bug】內部呼叫 t 為弦長正規化值域 [0,1]（#39），安全；函式本身無契約保護，外部誤用得外推值。
35. fitCubicRun（Schneider 遞迴）已不存在，全檔僅 bezierAt 一處定義、fitBezierCurveSSE 內呼叫（1988、2075）【一致】audit2-partC #2 死碼刪除已落地，註解 1986 仍寫「Schneider 最小二乘」與現行 fragment 流程不符，屬註解過時。
36. fitBezierCurveSSE 入口 pts[first]/pts[last] 及 m<=0 時 pts[first+1]/pts[last-1] 無邊界檢查（2000–2003）【證據不足】【純代碼bug】fitChain 呼叫保證 0<=first<last<n，安全；函式契約本身 first==last 或越界即 UB（first=last=0 時讀 pts[1] 與 pts[-1]）。
37. m=last-first-1、m<=0 回 SSE 0 且 c1=pts[first+1]、c2=pts[last-1]（2001–2003）vs fitBezierCurve m<=0 誤差 0、控制點維持初始化 P1=point(start+1)/P2=point(end-1)（dll.c L6238 起、L6468）【一致】audit2-partC #21 修正已落地；相鄰跨度時 c1=p3、c2=p0。
38. time 弦長累積：首內點距 p0、其後相鄰距、total 加末內點距 p3、total==0 取 1、t=cum/total（2007–2016）vs computeDataAndTime（dll.c L3738 起、L4083 total==0 處理）【一致】累加順序與原版相同；total 用 ==0 嚴格比較，極小非零 total 使 t 仍在 [0,1]（分子分母同尺度）。
39. t 單調不減且值域 [0,1]（有限座標前提）（2004–2016）【一致】cum 逐項加非負 hypot，cum[m-1]<=total 恆成立；座標含 inf/NaN 時 t 為 NaN，下游 SSE NaN（見 #72）。
40. m=1,2 控制點 0.75/0.25 凸組合（2018–2020）vs .rdata 常數 0.75/0.25（blackbox-part2 §3.2）【一致】
41. m=1,2 SSE 只算第一內點對線性插值 (1-t0)p0+t0p3 平方距（2021–2023）【一致】m=2 第二點不計，照原版規格；插值非貝茲曲線點，正確。
42. m=3 二次基底 2t(1-t)、右端扣 (1-t)²p0+t²p3、正則 A 初值 1e-5（2025–2035）vs 二次 fitDataFixedEnds（dll.c L6521、L6551）【一致】
43. m=3 A>=1e-5 恆成立、q1=rhs/A 無除零（2027、2036）【一致】basis² 非負累加，A 下界即正則值。
44. m=3 SSE 以二次曲線逐內點累加、升階 c1=p0+2/3(q1-p0)、c2=p3+2/3(q1-p3)（2037–2047）【一致】回傳二次 SSE 而非升階三次 SSE，與原版相同；2/3 用 double 除法常數，無 float 捨入差。
45. m>3 基底 b0..b3=(1-t)³/3(1-t)²t/3(1-t)t²/t³、右端 data-(b0*p0+b3*p3)（2052–2058）vs 三次 fitDataFixedEnds（dll.c L6476、L6499）【一致】
46. m>3 base 先算 (b0+b1)p0+(b2+b3)p3 再覆寫（2055–2057）【一致】【純代碼bug】第一式為死算式，結果正確；audit2-partC #33 已指出仍未清，建議刪除避免誤讀。
47. 正規矩陣 M 對角初值 1e-5、非對角 0，逐 i 累加 basis 外積與 rhs（2050–2063）vs MᵀM+1e-5I【一致】累加順序 i 遞增、r/c 雙迴圈，浮點捨入與原版設計矩陣+dgesv 路徑不同，屬捨入級。
48. det guard |det|>1e-18 才解、否則 c1=p0/c2=p3（2065–2072）【一致】【純代碼bug】M=1e-5I+Gram 半正定，det>=1e-10 恆成立（有限輸入），guard 與 fallback 為死碼；原版 dgesv 無此 guard，現行為等價但註解未明。
49. Cramer 公式解 c1/c2（2068–2071）【一致】分子分母對應正確，M 對稱（M[0][1]==M[1][0] 逐項同序累加，位元相等）。
50. m>3 SSE 原始平方和、無除 m/開根（2073–2079）vs stat=原始 SSE（blackbox-part2 §3.3）【一致】
51. 輸入線性索引 first/last、無 contour 繞圈取模（1999）vs computeDataAndTime end<start 加 contour 長、索引取模（dll.c L3738 起）【證據不足】我方以閉合複製首點代替，跨 span 邊界語意不同，架構性偏離（audit2-partC #38 未變）。
52. fit 不寫頂點旗標（1999–2080）vs computeDataAndTime 旗標開時內點標 byte=2【證據不足】旗標下游語意未坐實，不擬合。
53. 全程 double 累加（2004–2079）【證據不足】原版 fitDataFixedEnds 為 double 模板（dll.c L6499/L6551 型別名），精度等級一致；逐位累加序無證據。
54. hypot 計算弦長（2007–2014）【查不到】原版距離公式（sqrt(x²+y²) 或 hypot）查不到；hypot 抗溢位，像素尺度下兩者差在捨入級。
55. m=last-first-1 int 運算（2001）【證據不足】【純代碼bug】first/last 為 int 索引，極端值相減溢位 UB；管線內 n 受記憶體限制，實際不可達。

## C. fitChain：抽稀 / fragment merge-swap / stat 排程（2088–2184）

56. 閉環複製首點到尾、fitStart=首點（2089–2093）【證據不足】原版 contour 環狀索引、span 端點由 selectKeepers 旗標定（dll.c L7404）；我方錨點任意，最後一對不處理的位置因此不同（audit2-partC #41/#75 未變）。
57. n<2 直接回、segs 已清空（2092–2094）【推定】閉環單點複製後 n=2，走 frag [0,1] 產一段退化貝茲；空 chain fitStart=(0,0)。原版退化 contour 規格查不到。
58. smooth<=0.001 逐點 line 段繞過 merge（2095–2098）【證據不足】【純代碼bug】原版無 smooth 開關、BezierFitter 恆執行 merge/swap；smooth=NaN 時比較為假、走貝茲路徑，輸入未驗證。line 段 c1=c2=p=終點，反向由 reversedSegs 補 prev，幾何正確。
59. n>8 抽稀：距上保留點 >=4.0 或轉角保留、首尾必留（2102–2115）vs initializeFragments 逐節點一 fragment（dll.c L3644）【證據不足】原版節點間距 ce_step 未坐實，抽稀為既有推定（audit2-partC #44 未變）；>=4.0 含等號、距離為直線距非弧長。
60. 轉角判定 dot/(l1*l2)>cos(cornerDeg)、l1/l2>1e-9 才判（2105–2110）【證據不足】【純代碼bug】嚴格 > 使恰等門檻不保留；cornerDeg 未驗證（NaN 使 cosT=NaN、轉角永不觸發；>180 或負值語意反轉）。原版 keeper 由旗標決定、無角度門檻證據。
61. 抽稀保留點索引嚴格遞增、尾點只加一次（2106–2113）【一致】迴圈 i<=n-2，pts.back() 不重複加入；但座標可與前保留點重合（重複點觸發轉角時），產生零長 frag，fit m=0 SSE 0，不崩潰。
62. 初始 frag 每相鄰點一格 [i,i+1]（2119）vs initializeFragments 每節點長度 1、鏈結 next（dll.c L3644、L7327）【一致】在抽稀後點集上成立。
63. fit 快取鍵 (a<<32)|b、命中回舊 FitResult（2120–2128）【一致】【純代碼bug】a,b 非負且 <2^31 時鍵無碰撞、值正確；快取無上限，merge/dislike 探索跨度最壞 O(n²) 筆，每筆含兩 Point，長 chain 記憶體成長無界。原版 dirty 旗標只快取各 frag 自身 SSE（dll.c L6922 computeSelfCost）。
64. dislike=self-fit(偏移跨度)、dEnd>dStart 取負（2129–2136）vs computeDislikeOf 同定義同符號（dll.c L6955、L7026）【一致】四種偏移組合 (-1,0)/(0,-1)/(0,1)/(1,0) 逐一相符。
65. dislike 夾制 a=max(0,..)、b=min(n-1,..)、b<=a 回 0（2131–2132）【一致】本輪驗證等價性：掃描中四種偏移皆不觸發夾制（B.start>=1、A.end+1<=n-1）；b<=a 僅發生於 frag 長度 1，此時 self SSE=0（m=0），回 0 與原版 self-fit(空跨度)=0-0 相等。audit2-partC #50 結論成立且理由補齊。
66. maxIter=bezierMaxIterations、<=0 時 merge 迴圈不跑（2138、2149）vs mergeAndSwapLoop max>0 才 do-while（dll.c L7338）【一致】audit2-partC #52 修正已落地；maxIter<0 與 =0 同行為，preset 10/20 不受影響。
67. factor 計算多一次 float 捨入：logRatio 先 cast float 再除（2145–2147）vs factor=exp((float)(log(final/initial)/(max_iter*0.5))) 再 cast float，log 與除法皆 double、僅商 cast float（dll.c L7331–L7337、blackbox-part2 §3.3）【錯誤-絕對證據可修】修正規格：quotient=(float)(log(final/initial)/(maxIter*0.5))（log 不先 cast），factor=(double)(float)exp(quotient)。audit2-partC #54 規格敘述多列一次 log cast，實作照其落地；影響為 factor 相對差約 1e-8 級，thresh 爬升軌跡微差。
68. final<=initial 時照算 factor（<1）、initial<=0 或 maxIter<=0 時 factor=1（2143–2148）【一致】【純代碼bug】audit2-partC #55 修正已落地；但 final<=0<initial 時 log(負/正)=NaN、factor=NaN，thresh 乘 NaN 後 metric<thresh 恆假、只走 swap，後半 thresh 賦 final 才恢復。原版 log 無定義同樣未定義，屬輸入契約問題，preset 值域內不發生。
69. thresh 初值=initial、整輪掃描後更新、iter<maxIter*0.5 乘 factor 否則賦 final（2139、2173–2174）vs 原版 max*0.5<=iter 賦 final 否則乘 factor（dll.c L7385–L7391）【一致】兩式互為補集，嚴格性等價；maxIter 奇數時（如 5）iter=0,1,2 乘、iter=3 起賦 final，兩邊相同。thresh 爬升不夾 final 上限，與原版相同。
70. 掃描條件 i+2<frags.size()、最後一對不處理（2151）vs next 與 next.next 皆非 null 才 consider（dll.c L7375–L7382）【一致】frags.size() 為 size_t，i+2 不溢位（size 受記憶體限制）。
71. metric=fit(合併)-fitA-fitB 左結合（2153）vs computeMergeMetric=fit(合併)-(fitA+fitB)（dll.c L7072）【一致】浮點結合序差捨入級；三 fit 皆走快取。
72. metric<thresh 嚴格小於才合併、平手走 swap（2154）vs thresh<=metric 走 swap（dll.c L7200）【一致】metric 或 thresh 為 NaN 時比較假、走 swap，與原版分支方向相同（原版 NaN 亦落入 swap 側）。
73. 合併跨度 [A.start,B.end]、erase B、++i 跳過合併後 frag（2155–2160）vs 原版 A 長度+=B 長度、A.next=B.next、迴圈增量讀 A.next 跳到 C（dll.c L7265–L7268、L7375）【一致】audit2-partC #61 修正已落地，同輪不重比合併結果。
74. 左移條件 dislike(B,-1,0)-dislike(A,0,-1)<0 嚴格、差=0 轉試右移（2166）vs 原版差>=0 才試右移（dll.c L7202–L7203）【一致】
75. 右移條件 dislike(A,0,1)-dislike(B,1,0)<0 嚴格（2168）vs 原版同式同嚴格性（dll.c L7206–L7207）【一致】
76. swap 長度 guard 只擋移動、不參與決策：左移成立但 A 長度<=1 時不移動且不改試右移，右移對稱（2166–2170）【證據不足】audit2-partC #64/#66 修正已落地（決策分支與原版一致）；原版此情形觸發 assert 中止（dll.c L7216、L7242–L7244），我方靜默不移動，屬安全偏離、明示不照抄 assert。
77. 邊界移動一格且 frags[i].end 與 frags[i+1].start 同步增減（2167、2169）【一致】移動前 A.end==B.start 不變量維持；guard 保證移動後兩 frag 長度皆 >=1。
78. frag 不變量：start<end、相鄰 frag 首尾相接、覆蓋 [0,n-1]（2119、2155、2167–2169）【一致】初始成立，合併/swap 皆保持；final segs 因此連續無縫。
79. erase 為 O(frags) 搬移、掃描每輪 O(frags) 對（2156）【一致】【純代碼bug】行為正確；長 chain 多輪合併總成本 O(maxIter*frags + 合併數*frags)，原版鏈結表刪除 O(1)。效能偏離非行為偏離。
80. final segs 逐 frag fit、p=pts[f.end]、line=false（2178–2183）vs fitBezierCurves 逐 keeper span fit（dll.c L6655）【一致】形式相符；m<=0 的 frag 段 c1/c2 為交換端點（#37），曲線形狀與原版初始化一致。
81. selectKeepers 旗標標記（keeper/內點/span 端點）缺席（2178–2184）vs selectKeepers 逐 frag 標記（dll.c L7404）【證據不足】旗標下游 corner 判定語意推定中（audit2-partC #74 未變）。
82. fitChain 無全域 CG、fit 後直接用 frag 結果（2086–2087 註解、2178–2183）vs BezierFitter::execute 無 CG、doCG 唯一呼叫點在 ContourSmoother（dll.c L7937、L15757 附近）【一致】audit2-partC #76/#88 修正已落地。
83. Settings.fitTol 在 fitChain 不使用（2088–2184 全段無引用）【證據不足】【純代碼bug】GUI/CLI fitTol 滑桿改值對輸出無效（全 src grep 僅設定端）；原版無 fitTol、只有 stat_thresh，屬產品死參數，應移除或接回 stat 推導並明示。
84. st.smooth 同時作 prior 倍率（#32）與 line 捷徑開關（2095）【推定】雙重語意使 smooth 調小先弱化平滑、跨 0.001 突變為逐點折線，行為不連續；原版無此參數。
85. final fit 命中快取回 merge 階段同跨度結果（2180）【一致】pts 在 merge 期間不變，快取值恆正確；segs 指派覆寫舊值（2183），重跑 fitChain 不殘留。

## D. reversedSegs（2188–2197）

86. 段序逆序、控制點交換 c2/c1（2190–2194）【一致】三次貝茲反向幾何正確；原版以 CurveReference 型別 2 反向引用同一曲線，幾何等價、模型不同。
87. prev 取 segs[i-1].p、i=0 取 fitStart（2192）【一致】前提 segs 連續且 fitStart 為首段起點（#78、2093）；抽稀保留首點故 fitStart 不變。
88. line 段反向回 (prev,prev,prev,line)（2193）【一致】與正向 line 段（2096）對稱；原版無 line 段型別，屬 smooth 捷徑產物。
89. 空 segs 回空向量（2189–2196）【查不到】原版無此函式；迴圈 i=-1 不進入，安全。
90. i 以 int 計、(int)segs.size() 轉換（2190）【證據不足】【純代碼bug】segs 數超過 INT_MAX 時轉換實作定義；實際受記憶體限制不可達。
91. reversedSegs 假設 chain.segs 與 fitStart 已由 fitChain 填好（2188–2194）【推定】未 fit 的 chain（segs 空）回空，assemble 會產空 subpath 並丟棄（2650），不崩潰但靜默丟形狀。

## E. presetParams（2201–2267）

92. type/detail 夾 [0,2]（2219–2220）【證據不足】原版以 image_type_code 0–8 載入參數組、無夾制證據；越界輸入靜默取邊界組，呼叫端錯誤被掩蓋。
93. 表格 typeCode/aa/noise/segIter/lamInit/lamFinal/minPx 九組（2208–2218）vs presets.md 對應列【一致】逐格核對：noise logo 0/0/0、logo_aa 2/1/0、photo 3/2/1；segIter photo 100/75/50；minPx logo_aa 全 0、photo 2/4/7，皆相符。
94. prior/lenPen/enabled/punct 三 phase 九組（2208–2218）vs presets.md prior_strengths/length_penalty_weights/is_enabled/do_puncture_corners【一致】photo enabled 全 {1,0,0}、punct 僅 photo 高 {0,1,0}，逐格相符。
95. punctFlat/punctCorner/statFinal 九組值（2208–2218、2234–2236）vs presets.md puncture_flatness/corner_thresh、stat_thresh_final【一致】值正確；flat/corner 消費者缺席見 #30。
96. costPerColor=0.15、riseFraction=0.4 恆定（2224、2237）vs presets.md 全組同值【一致】
97. bezierMaxIterations photo=10 其餘 20、bezierStatInitial photo=1e-4 其餘 1e-8、lambdaPre photo=0.001 其餘 0.0001（2238–2240）vs presets.md【一致】三者皆 detail 不變、只依 type，寫法正確；classify 組 lambda_pre=1e-5 未暴露，classifyImage 內硬編碼（2335）。
98. CG restart/maxIter 表格（2242–2243、2246–2247）vs presets.md phase cg_iter_for_restart/cg_max_iter【一致】restart logo {10,100,100}、logo_aa {5,25,25}、photo {5,5,5}；maxIter logo {30,200,500}、logo_aa {30,225,300}、photo {200,200,200}。
99. cgMinIter {10,50,20}、cgKnockOut photo phase0=5 其餘 10、cgRelTol/cgAbsTol logo_aa phase2 例外 2e-5/0.01、cgMinEps photo=1e-4 其餘 1e-6、cgLineType logo_aa=5 其餘 0（2244–2253）vs presets.md【一致】逐項相符，例外條件 (type==1 && i==2) 正確。
100. 純量 priorStrength/lengthPenalty 取 phase1 值（2232–2233）【證據不足】原版只有三 phase 陣列；消費者若用純量（範圍外舊路徑）則 phase 語意偏離，現 smooth 用陣列版。
101. use16HistBins/use26ConnectedPeaks=true、sizePenaltyWeight=0、sizePenaltyPower=1、numIterBtwnRenum logo_aa=5 其餘 1、measurementTypes logo_aa=1 其餘 0、priorTypes 全 3（2257–2265）vs presets.md【一致】逐項相符。
102. 未暴露 preset 欄位：use_over_seg_diag_extr（logo=1 其餘 0）、perturbation_range（logo_aa 高=0.1 其餘 0.01）、air_pressure_weight、anti_inv 雙 scale、edge_weight_scale/floor、filter_type、SubPixel/SuperPixel 群（2201–2267 無對應欄位）【證據不足】相關常數硬編碼於消費者（air 5、anti 1.5、edge 42/0.0032），preset 值域內等價；perturbation_range 與 over_seg_diag 無消費者，行為缺席。
103. EngineParams 預設值（engine.h）與 presetParams 覆寫範圍（2222–2266）【一致】presetParams 回傳全新物件、無全域副作用；未覆寫欄位取 engine.h 預設，預設即 logo 中組值，與 typeCode=1 預設自洽。
104. 表格 static const、函式無靜態可變狀態（2208、2242–2243）【一致】執行緒安全，可重入。
105. detail 低/中/高對 typeCode 欄序映射（2208–2218）【推定】presets.md 明文欄序與參數梯度推定，映射本身未坐實（audit2-partC #98 未變）。
106. lambdaPre 等 type 條件用夾制後 type（2238–2240、2245、2261、2263）【一致】夾制在讀表前（2219），條件與表格列一致，不會出現表外組合。

## F. classifyImage（2274–2526）

107. W/H<=0 回 Logo（2275–2276）【查不到】【純代碼bug】原版預設分類 (type,quality)=(1,1) 後跑 classifyParameters，空圖行為無證據；pixels.size() 與 W*H 不符時後續 at()/pixels[i] 越界（同 #6）。
108. 先算 EdgeImage 再算特徵、無 BoundaryMask 前置（2278）vs classifyParameters 序 SignalImage→BoundaryMask::update8(2)→EdgeImage→直方圖（dll.c L57267）【證據不足】前置順序與邊界遮罩缺失影響 f5–f8 來源（audit2-partC #111 未變）。
109. pxNorm 鄰居座標 clamp 複製邊界（2280–2281）【證據不足】原版 SignalImage 邊界為鏡射索引（residual-optimizer-classifier §2.2）；clamp 使邊界像素鄰居差為零、鏡射不為零，f0/f1 邊界貢獻不同。鄰居集合 4 向本身亦為推定。
110. f0=sqrt(mean(s1²))、f1=sqrt(mean(s2²))，s1 為 4 鄰居四通道差平方和、s2 為與鄰居平均差平方和，double 累加（2285–2300）【證據不足】公式形式與證據相符；原版 float 特徵（Vec<float,20>），double 累加捨入差在決策邊界附近可翻轉葉節點。avg 以 q*0.25 逐項累加，順序固定。
111. 剖面亮度 0.30r+0.59g+0.11b、alpha 不計、除 255（2310）vs isStrongEdge 儲存通道序 0.11c0+0.59c1+0.30c2（dll.c L54507）【證據不足】通道序對應（BGR 假設）未坐實（audit2-partC #114 未變）；係數和=1.0，值域 [0,1]。
112. 剖面 6 像素、d[2]<0 全體變號、d[1]<0 清 d[1]/d[0]、d[3]<0 清 d[3]/d[4]、其餘負清零，順序固定（2308–2317）vs isStrongEdge 同序（dll.c L54507）【一致】d[2]==0 不變號，後續強邊判定因 d[2]>0.1 失敗而回 false，正確。
113. 強邊 d[2]==max（含平手）且 d[2]>0.1 嚴格、正規化 d/sum（2318–2322）【一致】max_element 平手取先出現但只用值比較，d[2]==mx 精確相等判定與原版相同；sum>d[2]>0.1 故 sum>0 guard（2321）不可達，無害。
114. 掃描 y=2..H-4、x=2..W-4 含界、每點先水平後垂直剖面（2324–2328）vs computeEdgeProfileFeature 同界（dll.c L54882）【一致】x+3<=W-1、x-2>=0，profile 內 at() 不越界（pixels 契約前提）；W<6 或 H<6 時迴圈不執行、prof 全零。
115. prof 除 strong 計數、無強邊全零（2329）【一致】strong 計兩方向總數，與累加次數一致。
116. f2=0.5(prof4+prof0)、f3=0.5(prof3+prof1)、f4=prof2（2331–2333）【一致】
117. 分割段 quadTreeSegments(img,1e-5)（2335）【推定】1e-5 為 classify 組 lambda_pre 映射推定；原版 f5–f12 段來源（PixelMap 分割）未坐實（audit2-partC #123 未變）。
118. segCount=max(id+1)、segSum/segN 以 seg[i] 索引無檢查（2336–2343）【一致】quadTreeSegments 回傳緊湊 id 0..segCount-1 且全像素有值（範圍外 509–573 驗證），管線內安全；segCount>=1（N>0 時）。
119. 迴圈 int i<N（2340、2387、2406）且 N 為 long long（2277）【錯誤-絕對證據可修】【純代碼bug】N>INT_MAX 時 int 溢位 UB、assign 向量以 N 配置亦可能先失敗；修正規格：三處迴圈改 size_t/long long 索引，行為在正常尺寸不變。原版 Array 索引為 int 並有 assert，屬我方健壯性修正、非行為對齊。
120. 邊界判定 4 鄰居異 label、圖外鄰居不算邊界（2357–2363）vs BoundaryMask::update8（參數 2）【證據不足】8 鄰居/半徑語意未坐實；貼圖框像素若內側同段則計入非邊界，avgB/avgNB 系統性偏移。
121. avgB/avgNB 零計數回 0、f5=avgB/(avgB+avgNB) 分母>0 才除、f6=sumAll/N、f7=avgB、f8=avgNB（2365–2368）【一致】guard 完整；segN[seg[i]] 恆>=1（自身計入），2353 的零 guard 不可達。
122. f9=N、f10=segCount+1、f11=(segCount+1)/N、f12=(segCount+1)/sqrt(N)（2369–2372）【一致】【純代碼bug】值正確（f11 分子 int 除 double N，無整數除法陷阱）；f6、f9 在現決策樹未使用（f9 原版僅供 quality 分支），屬死計算。
123. f13 相異精確色數含 alpha、遍歷全部 img.pixels（2373–2378）【一致】【純代碼bug】uint32 集合大小與原版相同；但遍歷 pixels 全體而非前 N 個，pixels 多於 W*H 時 f13 與其他特徵母體不一致（契約違反時才發生）。
124. 峰 histogramPeaks(edge 加權、centerOffset=0)、無峰假峰色 0 權重 N（2380–2381）vs 16-bin edge-weight 直方圖、峰色 bin<<4、單一假峰（residual-optimizer-classifier §2.2）【一致】峰序由 histogramPeaks 內排序（權重降冪、色降冪平手）決定，影響前 12 峰入選，平手序證據不足。
125. K=min(峰數,12)、最近峰嚴格 < 取先出現、bestD 初值 1e100（2383–2396）【證據不足】峰色未除 255 照抄（2391–2392，確定）；距離全為 NaN/inf 時 best=-1、該像素不計入中心與 f15/f16，靜默丟棄。平手規則原版查不到。
126. 叢集中心 edge-weight 加權平均、cw=0 中心留 0（2397–2404）【查不到】加權平均與證據相符；零權重 guard 原版查不到，edge weight 下限 0.0032 故 cw>0 恆成立（有像素指派時），guard 不可達。
127. s 先帶號求和再平方、sw 初值 1e-6、f15=s1/sw、f16=s2/sw（2405–2415）【一致】帶號求和含 alpha 通道，與證據相符；sw 只累加已指派像素權重。
128. f14 恆 0 未計算（2283 初始化後無賦值）vs 原版 f14=超額峰度式、決策樹未使用（residual-optimizer-classifier §2.2）【一致】對輸出無影響。
129. 清峰 bins 為 static double[16][16][16][16]（2417–2418）【錯誤-絕對證據可修】【純代碼bug】512KB 靜態緩衝每次 memset 清零，值正確但非執行緒安全、不可重入：並行 classifyImage（或與 histogramPeaks 內同型 static bins 並行）互相覆寫。修正規格：改 heap 配置的區域 vector<double>(65536) 或 thread_local，行為不變。
130. bins 索引 r>>4 等四通道、remaining 迴圈序 a/b/g/r、total>0 才除（2420–2431）【一致】uint8>>4 值域 0–15 安全；累加序影響捨入級，原版 totalWeight 內部序查不到。
131. f17 清全部峰 bin 後剩餘比例（2432–2434）【一致】【純代碼bug】清峰對象為全部峰（非僅前 12），與證據相符；f17 決策樹未使用，remaining() 全表掃描 65536 格為死計算（共三次，見 #133）。
132. f18 再清峰 3^4 鄰域、邊界檢查完整（2435–2443）【一致】81 鄰域含中心（已清零，冪等）；r/g/b/a 界檢查無遺漏。
133. f19 清峰對連線：pts=int(16*dist)+3、u=t/(pts-1)、round 後 >>4、夾 [0,15]（2444–2459）【一致】【純代碼bug】公式與證據相符；pts>=3 故 pts>1 guard 不可達，round*255>>4 值域本即 0–15、夾制冗餘。f19 現僅供原版 quality 分支，型別回傳下為死計算，且峰對雙迴圈 O(峰數²) 無上限。
134. f17>=f18>=f19 單調（2434、2443、2459）【一致】累積清零、remaining 分子單調不增，total>0 時成立；total=0 時三者皆 0。
135. 決策樹閾值與 >= / < 嚴格性逐節點（2463–2525）vs classifyImageType 全樹（dll.c L11867、residual-optimizer-classifier §2.4）【一致】audit2-partC #142 結論維持，本輪抽查根節點 f18>=0.0134977、f5>=0.867741、末葉 f2>=0.0162755 皆相符。
136. quality 維度摺疊：logo_aa 0/1/2 全回 LogoAA、logo 2 回 Logo、photo 1 回 Photo，多處分支兩側同值（2495–2496、2503–2505、2516–2522）【錯誤-絕對證據可修】原版輸出含品質、preset 依品質選組（residual-optimizer-classifier §2.4 葉標籤）；修正規格：回傳型別帶 quality（或 typeCode 0–8），死分支依原樹葉標籤還原。audit2-partC #143 未修，自動模式 detail 因此無法對齊原版。
137. ext 分支（檔名尾段分 logo_aa 1/2）恆取否（2505 註解）【錯誤-絕對證據可修】classifyImage 須收檔名/ext 參數；type 不受影響、quality 受影響，與 #136 同批修正。audit2-partC #144 未修。
138. 不跑 palette mode：無 findPalettes k=2..12 與 classifyPaletteMode（2274–2526）vs ParameterClassifier::classifyImage 分類後跑候選調色盤+palette 決策樹（dll.c L60301 附近）【證據不足】我方 palette mode 在 findPaletteAuto 內，時機/PRNG 序不同（audit2-partC #145 未變）。
139. anti-aliased 旗標副作用缺席（2274–2526）【證據不足】原版依 type 設 AA 相關旗標，enum 對應未坐實。
140. 特徵陣列 double f[20]（2283）vs 原版 Vec<float,20>【證據不足】同 #110 捨入級差異，閾值比較在邊界附近可翻轉；改 float 累加需全特徵同步，無逐位證據不擬合。
141. assign 向量 N 個 int、center/cw K 組（2384–2386）【證據不足】【純代碼bug】記憶體 O(N) 額外配置，大圖分類峰值記憶體翻倍；原版逐像素處理無此陣列證據。效能/記憶體偏離非行為偏離。

## G. flattenAlpha / assembleFromLabels / vectorize 開頭（2529–2700）

142. flatten mode=0 原圖回傳（複製）（2530）vs ensureFlattened 依 transparencyMode 決定是否壓平（dll.c L91668）【一致】形式相符；回傳複製而非引用，呼叫端改 work 不影響原圖。
143. mode=1 強制白底、其餘 mode（含負值、>=3）皆自訂色（2531）【查不到】【純代碼bug】GUI 證據三選項 Leave Transparent/Flatten to White/Flatten to Custom Color（gui-pages-basic §4），mode 值域應為 0/1/2；非法 mode 靜默走自訂色，輸入未驗證。
144. 合成 c*a+bg*(1-a)、a=alpha/255、lround、alpha 寫 255、bg alpha 不參與（2533–2539）vs ensureFlattened float 運算、*255+0.5 截斷逐通道（dll.c L91797、L91854 附近）【一致】正值下 lround 與 +0.5 截斷等價（.5 進位方向相同）；a 先算後逐通道覆寫 c.r/g/b 不互相污染。bg 色來源與 alpha 處理查不到部分維持。
145. flatten 遍歷 out.pixels 全體、width/height 不變（2532–2540）【一致】【純代碼bug】pixels 與尺寸不符時輸出同樣不符，不放大也不修正（同 #6 契約問題）。
146. cancelledNow 空指標檢查、relaxed atomic load（2544–2546）【一致】取消旗標輪詢形式正確；原版 progress callback 回傳真即 throw CancelTaskException（dll.c L33795 起），機制不同屬既有偏離。
147. assemble 先 r.labels=label、取消檢查、其後才 buildChains（2552–2555）【推定】【純代碼bug】r 以值傳入且 paths/nodeCount/regionCount 不清除，呼叫端傳入已有 paths 的 r 時會累加；現兩呼叫端（2706、2720）皆傳新鮮 r，管線內安全。取消時 labels 已填、paths 為傳入值，部分結果語意不一致。
148. report 百分比 55/80/100 硬編碼（2554、2559、2676）vs CoreEngine::triggerProgress 依 module/phase/stat 計算並去重（dll.c L33795、L33835）【證據不足】進度數值與原版不等價，產品行為偏離。
149. buildChains→smoothAllChains→逐 chain fitChain 順序、迴圈內無取消點（2555–2557）vs contourSmoothImage 與 bezierFitImage 為分開階段、token 快取（dll.c L91112、L91375）【證據不足】階段合併、無快取 token；大圖 smooth/fit 期間取消無反應，GUI 需等整段跑完。
150. area 統計 label 值域 guard l>=0 && l<palette.size()（2562）【一致】audit2-partC #155 修正已落地；值域外 label 的 chain 在 uses 收集時不被任何 idx 選中、靜默丟棄，背景 bump 同 guard（2663）。
151. 路徑序 area 降冪 std::sort、平手序未定（2563–2565）【證據不足】comparator 嚴格 > 合法（等值雙向 false）；原版 region/curve 序由 VectorImage 建立序與 negative children 關係決定，平手序與整體序皆不等價。
152. chain 使用方向 labelRight 正向、labelLeft 反向、兩側同 label 只收正向（2571–2574）【查不到】共享邊一正一反保證無縫形式正確；兩側同 label 時原版兩側引用行為查不到，我方 else-if 丟棄反向使用，該 label 形狀可能缺一條邊界。
153. useStart/useEnd 取 pts.front()/back()（2578–2585）【一致】buildChains 保證 chain pts>=2（閉環>=4），管線內不越界；函式本身對空 pts 為 UB，契約未明示。
154. 閉環 sp.start 三元兩分支同為 fitStart（2589–2591）【一致】【純代碼bug】死分支，值正確（正反向閉環起點皆 fitStart，見 #87）；建議簡化避免誤讀為方向相關。
155. 串接 while 迴圈終止性：每輪標記 cur used、next 只選未用（2594–2649）【一致】至多 uses.size() 輪必終止；closed、回起點 <0.01、無下一條三出口完整。
156. curEnd=useEnd（pts 端點）與 segs 末點一致性（2597–2599）【一致】fitChain 保留首尾點（抽稀必留、line 段 p=終點），正向末 seg p=pts.back()、反向末 seg p=fitStart=pts.front()，與 useEnd 相符。
157. 閉合判定 hypot(curEnd-sp.start)<0.01 嚴格（2601）【推定】恰 0.01 不閉合、繼續找下一條；節點多條邊共點時先閉合 subpath、其餘 uses 另起 subpath，拓撲正確性依賴座標吻合而非引用，原版拓撲串接無此判定。
158. 下一條候選起點距 curEnd>0.01 跳過、score 平手嚴格 > 取先出現（2621–2646）【證據不足】候選序為 chains 序；原版拓撲決定、無座標搜尋與評分（audit2-partC #159/#160 未變）。
159. dir/d2 方向向量取距端點 >=3 或至 chain 另一端（2605–2640）【推定】k 搜尋界正確（正向 k 下限 0、反向 k 上限 m-1）；m<2 時 dir/d2 預設 (1,0)。門檻 3 為自創常數，無原版證據。
160. 評分 score=cross*2+dot 未正規化（2641–2645）【證據不足】【純代碼bug】dir/d2 長度隨 chain 形狀變化（3 至整條長），score 量級以長度平方計，長候選邊系統性佔優，與「最靠右轉」意圖不符；正規化後才是角度評分。屬自創啟發式內部不一致，修正方向明確但原版無對應規格，改前需實測對照。
161. next<0 時靜默結束未封閉 subpath（2647）【證據不足】原版 contour 封閉由拓撲保證；我方缺邊時輸出開路徑，writer 填色結果不可預期且無警告。
162. nodeCount=段數總和、regionCount=subpath 數（2650–2657）【證據不足】【純代碼bug】與原版 numShapes/numCurves 語意不同（audit2-partC #162 未變）；int 累加溢位理論存在、實際不可達。
163. 背景邊框計數四邊全掃、角落重複計 2 次（2664–2665）【證據不足】【純代碼bug】assemble 本身不驗 width/height>0：height=0 時 label[(height-1)*width+x] 負索引越界、width=0 時 y 迴圈讀 label[-1]；管線呼叫端已擋空圖（2685、2714），契約未明示。角落重複計使小圖背景判定偏向角落 label。
164. 背景候選 bestCount>(width+height)/2 整數除法嚴格大於、平手取先出現 label（2666–2669）【證據不足】原版背景由使用者 toggleShapeIsBackground 指定（dll.c L87085 附近）、無自動候選證據；門檻與平手規則皆自創。palette 空時 best=-1 安全跳過。
165. 以顏色四通道相等標記 backgroundCandidate、同色多 path 全標（2670–2673）【證據不足】palette 有重複色時非背景 label 的 path 一併標記；原版以 shape 索引 toggle，無此問題。
166. report(100) 在無 paths 時仍發送（2676）【推定】完成語意正確；取消路徑（2553）不發 100，進度條停在前值，GUI 行為推定。
167. vectorize 空圖先回空 Result、後取消檢查（2685–2686）【推定】空圖且取消旗標已設時 cancelled=false 回傳，呼叫端無法區分；r.width/height 已填入原值（含負值）。
168. flatten→median 次數 min(3,noiseOrder)、preprocess 開關（2688–2690）【證據不足】【純代碼bug】noiseOrder 負值時迴圈不跑（安全）；夾 3 與開關自創，原版 reduce_noise_order preset 0–3、ensureFiltered 時機查不到。median 每輪全圖複製，效能成本未明示。
169. edge 在 work（flatten+median 後）上算、palette auto/manual 分支、manual colors 夾 >=1（2692–2699）【證據不足】管線序與原版 classify→findPalettes→segment 不同（audit2-partC #170 未變）；colors 上限不夾，極大值交 findPalette 處理。
170. palette 後取消回傳 r.palette 已填、labels 空（2700）【證據不足】部分結果不一致（segment 後取消 labels 有值、assemble 取消 paths 空），原版例外展開+token 管理，無等價規格。
171. vectorize 開頭 r 僅填 width/height、其餘預設（2682–2684）【一致】nodeCount/regionCount=0、cancelled=false、paths/palette/labels 空，後續階段填入；與 assemble 不清 r 的前提（#147）相容。

## 統計與摘要

比對 171 項：一致 94、錯誤-絕對證據可修 5、證據不足 51、查不到 6、
推定 15。另標純代碼 bug 32 項（與主判定重疊計數）。

可修清單（絕對證據、精確規格）：

1. **#67 stat factor 多一次 float 捨入**：log 不先 cast float，
   quotient=(float)(log(final/initial)/(maxIter*0.5))，
   factor=(double)(float)exp(quotient)（dll.c L7331–L7337）。
   本輪新發現，audit2 #54 規格需更正。
2. **#136/#137 分類 quality 與 ext 分支**：回傳型別帶 quality
   （或 typeCode 0–8）、classifyImage 收檔名/ext，死分支依原樹
   葉標籤還原（dll.c L11867）。audit2 #143/#144 仍未修。
3. **#129 classify static bins 非執行緒安全**：改 heap 區域配置或
   thread_local，行為不變。
4. **#119 classify int 索引溢位**：三處迴圈改 size_t/long long，
   正常尺寸行為不變。

純代碼 bug 中建議順手清（行為不變）：#46 死算式 base、#48 死 guard
註解、#154 死三元、#5 死 fixed 檢查（或補語意）、#35 過時註解、
#83 死參數 fitTol、#30 死參數 puncture 雙門檻（公式查不到，
至少明示未接）。#160 評分未正規化為自創啟發式內部不一致，
改前需實測，不列入直接可修。

證據不足大項（維持現況、明示偏離、不擬合）：chain 歸屬映射與
prior 逐 region 重數（#10/#16）、anti 動態標記與衰減（#15）、
抽稀/節點間距（#59/#60）、smooth 捷徑（#58）、corner 旗標
（#81）、f5–f12 段與邊界來源（#117/#120）、通道序（#111）、
assemble 排序/串接評分/背景候選（#151/#158/#164）、取消與
進度機制（#146/#148/#149）、管線 token 快取（#149/#169）。

附註：判定計數以編號行第一個標記為準，純代碼 bug 另計；
行號為審計時快照（engine.cpp 共 3467 行）。
