# 第二輪核心行為審計 Part C：BezierFitter / preset / classify / flatten / assemble / 管線

範圍：`src/engine.cpp` 現行快照行 1786–2677（任務指定 1776–2666；審計期間檔案前方
新增 11 行，函式內容未見變動，以下行號以現行快照為準）對照
`~/workspace/user/files/engine_project.dll.c` 對應定義、
`blackbox-evidence.md` Part2 §3、`residual-optimizer-classifier.md` §2、
`core-gap-inventory.md`。只述規格，不複製反編譯程式碼；只審計、不改檔。

判定：【一致】行為與證據相符；【錯誤-可修】絕對證據可給精確修正規格；
【錯誤-不足】已知偏離但證據不足以給等價修正（不擬合、不改）；
【查不到】原版對應行為無證據，無法判定。

## A. bezierAt / fitCubicRun（行 1788–1876）

1. bezierAt 三次 Bernstein 係數 1/3/3/1（1788–1792）vs BezierFitter::findPotential 偽C 5337–5824、blackbox Part2 §3.4【一致】
2. fitCubicRun 無外部呼叫者、僅自我遞迴（1794、1874–1875）vs 原版無 Schneider 遞迴分割函式，流程為 selectKeepers→fitBezierCurves（execute 7937–7972）【錯誤-可修】死碼應刪，避免誤認已還原；刪之不影響輸出
3. n<=2 或 depth>24 時以 chord/3 沿切線置控制點（1799–1803）vs 原版 m<=0/m=1,2 固定規格（fitBezierCurve 6238–6653）【錯誤-不足】死碼內行為，無對應證據
4. 弦長參數 u 累加相鄰點距並除總長（1804–1810）vs computeDataAndTime 3738–4112 弦長正規化【一致】形式相同（死碼）
5. total<1e-9 回 line 段（1809）vs 原版 total==0 取 1 防除零（computeDataAndTime 尾段）【錯誤-不足】門檻自創，死碼
6. LS 迭代恰 3 次（1812）vs 原版 fitDataFixedEnds 一次正規方程求解（108474 起）【錯誤-不足】
7. 切線約束 alpha 參數化（1816–1822）vs 原版固定端點、P1/P2 自由（Part2 §3.2）【錯誤-不足】
8. det<1e-12 時 alpha=total/3（1824–1829）vs 原版 1e-5 正則+dgesv，無此 fallback【錯誤-不足】
9. alpha<1e-6 或 alpha>chord 時兩 alpha 同置 total/3（1830–1831）vs 原版無 alpha 夾制【錯誤-不足】
10. Newton 重參數化僅內點 i=1..n-2、夾 [0,1]（1834–1847）vs 原版 time 固定不迭代【錯誤-不足】
11. denom<=1e-12 跳過更新（1845–1846）vs 原版無此路徑【查不到】
12. maxErr 嚴格 > 才更新 split、平手取先出現內點（1849–1855）vs 原版無 maxErr 分割【查不到】
13. 25 點均勻採樣 worstDev 驗證（1856–1867）vs 原版無穿越驗證【錯誤-不足】自創
14. worstDev>max(tol*2.5,2.0) 且內點才覆寫 split（1868–1870）vs 原版無【錯誤-不足】
15. maxErr<=tol 或 split 非內點即輸出一段（1871–1874）vs 原版 stat_thresh 比較在 merge metric（considerMergeAndSwap 7163）【錯誤-不足】
16. 分割切線取 split 前後點差正規化（1873）vs 原版 keeper 邊界無切線輸入【錯誤-不足】
17. 左右子段依序遞迴、共享 split 點（1874–1875）vs 原版 fragment 邊界共享節點【一致】僅拓撲形式
18. tol 參數來源 Settings.fitTol 未在此函式群使用於 fitChain vs 原版無 fitTol、只有 stat_thresh【錯誤-不足】

## B. fitBezierCurveSSE（行 1883–1961）對 fitBezierCurve 6238–6653 / computeDataAndTime 3738–4112

19. m=last-first-1 內點數定義（1885）vs computeDataAndTime 回 end-start-1【一致】
20. m<=0 回 SSE 0（1886）vs 原版 m<=0 回誤差 0【一致】
21. m<=0 控制點回 (p0,p3)（1886）vs 原版初始化 P1=point(start+1)=p3、P2=point(end-1)=p0，m<=0 維持初始化【錯誤-可修】改回 c1=p3、c2=p0（SSE 不變、曲線形狀變）
22. time 累積：首內點距 p0、其後相鄰距（1889–1898）vs computeDataAndTime 同序累加【一致】
23. total=累積+末內點距 p3（1899）vs 原版同【一致】
24. total==0 取 1（1900）vs 原版 total==0 取 1【一致】
25. time[i]=cum/total、端點不含（1901）vs 原版同【一致】
26. m=1,2 控制點 0.75/0.25 凸組合（1903–1906）vs 原版 0.75/0.25 常數【一致】
27. m=1,2 SSE 只算第一內點對線性插值平方距（1907–1909）vs 原版同，m=2 第二點不計【一致】
28. m=3 二次基底 2t(1-t)、右端扣 (1-t)²p0+t²p3（1911–1922）vs 原版二次 fitDataFixedEnds 同構【一致】
29. m=3 正則 A 初值 1e-5（1913）vs 原版 1e-5【一致】
30. m=3 SSE 以二次曲線逐內點累加（1923–1930）vs 原版回二次擬合 SSE【一致】
31. m=3 升階 c1=p0+2/3(q1-p0)、c2=p3+2/3(q1-p3)（1931–1932）vs 原版冪基轉換升階，等價【一致】
32. m>3 基底 b1=3(1-t)²t、b2=3(1-t)t²（1936–1945）vs 原版同【一致】
33. m>3 右端 data-((1-t)³p0+t³p3)（1940–1941，1940 行先算錯值再覆寫）vs 原版同【一致】結果正確，1940 為死算式
34. m>3 正規矩陣對角初值 1e-5、非對角 0（1935）vs 原版 MᵀM+1e-5I【一致】
35. m>3 累加順序 i 遞增、r/c 雙迴圈（1936–1946）vs 原版設計矩陣+dgesv，浮點累加序不同【錯誤-不足】數值差在捨入級，無逐位證據
36. det 絕對值>1e-18 才解、否則 c1=p0/c2=p3（1948–1955）vs 原版 dgesv 無此 guard【錯誤-不足】正則下近奇異情形規格查不到
37. m>3 SSE 原始平方和、無除 m/開根（1956–1960）vs 原版 stat=原始 SSE【一致】
38. 輸入 first/last 線性索引、無 contour 繞圈取模（1883）vs computeDataAndTime end<start 加 contour 長、索引取模【錯誤-不足】我方以閉合複製首點代替，跨界 span 語意不同
39. fit 不寫入頂點旗標（1883–1961）vs computeDataAndTime 旗標開時內點標 byte=2【錯誤-不足】旗標下游語意未坐實
40. 回傳 FitResult{sse,c1,c2} 無副作用（1882）vs 原版寫入曲線緩衝控制點再回 SSE【一致】值等價、副作用由呼叫端承接

## C. fitChain fragment merge/swap/stat（行 1972–2055）對 initializeFragments 3644 / mergeAndSwapLoop 7292 / considerMergeAndSwap 7163 / computeDislikeOf 6955 / computeMergeMetric 7072 / selectKeepers 7404

41. closed 時複製首點到尾（1973–1974）vs 原版 contour 環狀索引、span 可繞圈（segmentContours 7760 起 followContour 雙向）【錯誤-不足】錨點任意，見 66
42. segs 清空、fitStart=首點、n<2 直接回（1976–1978）vs 原版 initializeFragments 依 span 建 fragment，無 n<2 捷徑【錯誤-不足】退化鏈規格查不到
43. smooth<=0.001 逐點 line 段繞過 merge（1979–1982）vs 原版無 smooth 開關，BezierFitter 恆執行 merge/swap【錯誤-不足】GUI 倍率自創，刪之影響產品行為
44. n>8 抽稀：間距>=4 或轉角保留（1987–2000）vs 原版每 contour 節點一 fragment（initializeFragments 3644：start..end 逐一、長度 1、dirty=1）【錯誤-不足】原版節點間距 ce_step 未坐實，不能只刪抽稀
45. 抽稀轉角判定 dot/(l1*l2)>cos(cornerDeg)（1992–1995）vs 原版 keeper/corner 由旗標決定，無角度門檻證據【錯誤-不足】
46. 抽稀保留首尾、內點 i=1..n-2 掃描（1989–1998）vs 原版無抽稀【錯誤-不足】同 44
47. 初始 fragment 每相鄰點一格 [i,i+1]（2001–2003）vs initializeFragments 每節點長度 1、鏈結 next、末者 next=null【一致】在抽稀後點集上
48. fit 快取以 (a,b) 為鍵、命中回舊值（2004–2011）vs computeSelfCost 6922 dirty 旗標快取各 fragment SSE【一致】值等價；我方快取跨 swap 仍正確因鍵含跨度
49. dislike=self-fit(偏移跨度)（2012–2018）vs computeDislikeOf 同定義【一致】
50. dislike 偏移夾 [0,n-1]、b<=a 回 0（2014–2015）vs 原版無夾制、跨度可越 span 界取 contour 節點【一致】掃描條件下四種偏移皆在界內，夾制不觸發（見 58）
51. dislike 符號：dEnd>dStart 時取負（2017）vs 原版 a6>a5 時取負【一致】四組合 (-1,0)/(0,-1)/(0,1)/(1,0) 逐一相符
52. maxIter=max(1,bezierMaxIterations)（2020）vs mergeAndSwapLoop max<=0 不跑迴圈（7292：v14>0 才 do-while）【錯誤-可修】改為 maxIter<=0 跳過 merge 迴圈（preset 10/20 不受影響）
53. thresh 初值=statInitial、掃描前不爬升（2022）vs 原版 current=initial 後才算 factor、首輪用 initial【一致】
54. factor=exp(log(final/initial)/(maxIter*0.5)) 雙精度（2023–2024）vs 原版 log 結果 cast float、除法後 cast float、exp 結果 cast float 再轉 double（mergeAndSwapLoop 7327 後段）【錯誤-可修】依序做 float 捨入：factor=(double)(float)exp((float)(log(final/initial)/(maxIter*0.5)))
55. final<=initial 或 initial<=0 時 factor=1（2023）vs 原版無條件算 log(final/initial)，final<initial 時 factor<1、thresh 先降後跳 final【錯誤-可修】移除 final>initial 條件（initial<=0 原版 log 無定義，保留 guard 並註明）
56. 爬升比例硬編碼 0.5（2024、2045）vs 原版 this+16=0.5 未註冊內部常數【一致】
57. 共跑滿 maxIter 輪、無提早停止（2025）vs 原版跑滿 max_iterations【一致】
58. 掃描 i+2<size 才處理、最後一對不處理（2027）vs 原版 next 與 next.next 皆非 null 才 consider、最後一對不處理【一致】
59. merge metric=fit合併-fitA-fitB（2029）vs computeMergeMetric=fit合併-(fitA+fitB)【一致】浮點結合序差捨入級
60. metric<thresh 嚴格小於才合併（2030）vs 原版 thresh<=metric 走 swap、否則 merge，等價嚴格【一致】平手不合併
61. 合併後 continue 同 i 再試（2031–2034）vs 原版鏈結表 for 迴圈增量讀 A.next（已改指 C），同輪跳到 C、A 與 C 下一輪才比【錯誤-可修】合併後 i+=1（跳過合併後片段），與原版同輪掃描序一致；此為本域最大行為差
62. 合併跨度 [A.start,B.end]、刪 B（2032–2033）vs 原版 A 長度+=B 長度、A.next=B.next、A dirty【一致】跨度等價
63. swap 先試左移：dislike(B,-1,0)-dislike(A,0,-1)<0（2037）vs considerMergeAndSwap 同序同式、>=0 才試右移【一致】差=0 不左移、轉試右移，兩邊相同
64. 左移加 B 長度>1 guard（2037）vs 原版無 guard，左移後 assert A.start<新 B.start（即 A 長度>1），不成立是 assert 中止而非改試右移【錯誤-可修】移除長度 guard 參與決策；A 長度=1 且左移條件成立時依原版 assert 規格處理，不得靜默改試右移
65. 右移 dislike(A,0,1)-dislike(B,1,0)<0 嚴格（2039）vs 原版同、<0 才移【一致】
66. 右移加 A 長度>1 guard（2039）vs 原版無 guard，右移後 assert 新 B.start<next.start 且 <總長【錯誤-可修】同 64，guard 不得改變決策分支
67. 邊界移動恰一格、兩片段同步（2038、2040）vs 原版 A/B 長度與 B.start 同步增減一、兩者 dirty【一致】
68. 每對每輪至多 merge 或 swap 一次（2027–2043）vs 原版 consider 每對一次【一致】但合併後掃描位置差見 61
69. thresh 更新在整輪掃描後（2045–2046）vs 原版掃描後才更新【一致】
70. iter<maxIter*0.5 時 thresh*=factor，否則 thresh=final（2045–2046）vs 原版 maxIter*0.5<=iter 時 =final、否則 *=factor（iter 為 0-based 當輪序號）【一致】max=20 時第 0–9 輪後乘、第 10 輪後設 final，兩邊相同
71. thresh 爬升不夾 final 上限（2045）vs 原版同不夾、後半直接賦 final【一致】
72. 迴圈後不補最後一對合併（2048–2049 註解明示）vs 原版同不處理【一致】
73. 每 fragment 以 fit(c1,c2,pts[end]) 出段、順序同 fragment 序（2050–2054）vs fitBezierCurves 6655 逐 keeper span fit 出曲線【一致】形式；原版另標內點旗標/曲線參考陣列，我方無
74. selectKeepers 旗標標記（keeper=5、內點=1、span 端點=4）我方無（2050–2055）vs selectKeepers 7404 逐 fragment 標記【錯誤-不足】旗標下游（corner 判定）語意推定中
75. span 起訖錨點=chain 首尾（1973）vs segmentContours followContour 雙向找 span 端點、selectKeepers 端點旗標=4【錯誤-不足】最後一對不處理的錨點位置因此不同，無等價規格

## D. fitChain 全域 CG / 切線懲罰（行 2056–2151）對 findPotential 5337 / get/setStateVariable 4158/4281 / findHessianAndGradient 6021 / execute 7937

76. 每 chain 各跑一次 CG（2056、2138）vs BezierFitter::execute 7937 順序 initialize→segmentContours→fitBezierCurves→buildCurveReferenceArrays，無 CG；全 DLL Optimizer::doCG 唯一呼叫點在 ContourSmoother（15757）【錯誤-可修】刪除 fitChain CG 區塊（2056–2150），fit 後直接用 fragment fit 結果，與原版管線一致
77. CG 能量=SSE+W|unitΔtangent|²（2096–2136）vs findPotential 同式（Part2 §3.4）【一致】公式本身；但原版此能量在管線中無呼叫者，見 76
78. W=10 硬編碼（2088）vs ctor 預設 10、註冊點查不到【一致】預設值；preset 是否覆寫查不到
79. segFree=m>=3 全給 4 變數（2090–2092）vs 原版 m>3 給 4、m=3 給 2（二次 Q1）、m<3 給 0（findHessianAndGradient 6021、get/setStateVariable）【錯誤-可修】若保留 CG，m=3 須約束為升階曲線 2 變數；依 76 刪除則自動消失
80. m<3 段梯度零、CG 後還原（2105、2140–2144）vs 原版 m<3 無自由變數【一致】結果等價
81. m<3 段 SSE 仍進能量（2098–2110）vs findPotential 逐啟用曲線累加資料項【一致】常數項影響 knockOut 相對量，兩邊相同
82. 切線懲罰只比相鄰 i,i+1、不含閉合 wrap（2111）vs findPotential 逐 contour 相鄰段對循環（含尾首）【錯誤-可修】閉合鏈須加尾首對；依 76 刪除則消失
83. cornerJoin 以角度門檻跳過（2079–2086）vs 原版共用頂點旗標 bit0 置位跳過【錯誤-不足】旗標語意推定、角度門檻自創
84. 任一段非 free 即跳過切線項（2112）vs 原版兩段皆 isBezierWithFreeVariables 才加【一致】
85. 切線方向 end=pEnd-c2、start=c1-pStart（2113–2116）vs getEnd/StartTangentDaFa 三次段 P3-P2、P1-P0【一致】正向段；反向 CurveReference 型別 2 取反，我方無此概念
86. 切線長<1e-12 跳過（2118）vs 原版單位化無零向量保護【錯誤-可修】原版規格為不 guard（零切線產生 NaN/除零）；依 76 刪除則消失，不建議單獨照抄 guard 移除
87. 解析梯度（含切線投影式 2122–2133）vs 原版資料項 Hessian/梯度解析、切線項靠 findNumericalGradient 前向差分（5826）【錯誤-不足】數值路徑不同，CG 軌跡不等價
88. CG 參數 maxIter=30/minIter=5（2137）vs 原版 Bezier 無 CG preset（preset CG 全屬 ContourSmoother phase）【錯誤-可修】同 76 刪除
89. segData time 重算（2063–2077）vs computeDataAndTime 弦長參數【一致】含 total==0 取 1；m=1 時 total 公式分支不同但 segData 空、無影響
90. CG 後 chain.segs=segs（2151）vs 原版曲線存 VectorImage 曲線陣列+參考陣列【錯誤-不足】資料模型不同

## E. reversedSegs（行 2154–2167）

91. 段序逆序遍歷 i=size-1..0（2157）vs 原版 CurveReference 型別 2 反向引用同一曲線（getTangentDaFa 反向差）【一致】幾何等價、模型不同
92. 控制點交換 c2/c1、終點=prev（2160）vs 三次貝茲反向規格【一致】
93. prev 取 segs[i-1].p、i=0 取 fitStart（2159）vs 原版段端點為 contour 節點【一致】前提 fitStart=首段起點；抽稀後 fitStart 仍為抽稀前首點（1977 在抽稀前設定、首點保留）故成立
94. line 段反向回 (prev,prev,prev,line)（2160）vs 原版無 line 段型別【錯誤-不足】smooth 捷徑產物
95. cur 變數寫入未用（2156、2162–2165）vs 無對應【一致】無行為影響，死碼
96. 空 segs 回空（2155–2166）vs 原版無此函式【查不到】

## F. presetParams 行為（行 2170–2228）

97. type/detail 夾 [0,2]（2185–2186）vs 原版以 image_type_code 0–8（+classify 9）載入參數組、無夾制證據【錯誤-不足】越界行為查不到
98. 表格 type×detail 對 typeCode 0–8 順序（2176–2183）vs presets.md 明文欄序【一致】detail 低/中/高對應欄序為映射推定
99. costPerColor 恆 0.15（2189）vs preset 全組 0.15【一致】
100. riseFraction 恆 0.4（2205）vs Segmenter rise_fraction 全組 0.4【一致】注意 Bezier 爬升 0.5 為內部常數、非此欄
101. bezierMaxIterations photo=10、其餘 20（2206）vs presets.md BezierFitter::max_iterations【一致】
102. bezierStatInitial photo=1e-4、其餘 1e-8（2207）vs presets.md stat_thresh_initial【一致】
103. lambdaPre photo=0.001、其餘 0.0001（2208）vs presets.md lambda_pre【一致】classify 組 1e-5 未暴露，分類路徑另硬編碼（見 122）
104. CG 表 restart/maxIter/minIter/knockOut/rel/abs 依 type/phase（2210–2223）vs presets.md phase_0/1/2 CG 列、residual §1.1【一致】逐格核對相符
105. cgLineType logo_aa=5、其餘 0 三 phase 同（2215）vs presets.md cg_line_search_type【一致】
106. cgMinEps photo=1e-4、其餘 1e-6（2225）vs presets.md cg_min_eps【一致】
107. priorStrength/lengthPenalty 純量取 phase1（2200–2201）vs 原版只有三 phase 陣列、無純量欄【錯誤-不足】消費者若用純量則 phase 語意偏離
108. 回傳全新 EngineParams、無全域副作用（2187–2227）vs 原版 loadEngineParameters 寫入 CoreEngine 註冊欄位【錯誤-不足】模型不同、值等價
109. 未暴露參數（edge scale/floor、air、anti_inv、optimizer 其餘欄）不在回傳內 vs preset 每組 100 參數【錯誤-不足】上一輪已盤點，本輪不重複計分

## G. classifyImage（行 2231–2474）對 classifyParameters 57267 / isStrongEdge 54507 / computeEdgeProfileFeature 54882 / classifyImageType 11867 / ParameterClassifier::classifyImage 60301

110. W/H<=0 回 Logo（2233）vs 原版預設分類 (type,quality)=(1,1) 後跑 classifyParameters，空圖行為無證據【查不到】
111. 先算 EdgeImage 再特徵（2236）vs classifyParameters 序 SignalImage::initialize→BoundaryMask::update8(2)→EdgeImage::update→直方圖【錯誤-不足】前置順序與 BoundaryMask 缺失
112. f0/f1 鄰居 4 向、邊界 clamp 複製（2240–2256）vs SignalImage 鄰居集合推定、邊界鏡射索引（residual §2.2）【錯誤-不足】
113. f0=sqrt(mean(s1²))、f1=sqrt(mean(s2²)) 雙精度累加（2254–2255）vs 原版 float 特徵、fsqrt【錯誤-不足】捨入級差異，決策邊界附近可翻轉
114. 亮度 0.30r+0.59g+0.11b（2266）vs isStrongEdge 儲存通道序 0.11c0+0.59c1+0.30c2、alpha 不計【錯誤-不足】通道序對應（BGR 假設）未坐實
115. 剖面 6 像素 x-2..x+3 / y-2..y+3（2264–2267）vs isStrongEdge 同【一致】
116. d[2]<0 全體變號（2270）vs 原版同【一致】
117. d[1]<0 清 d[1],d[0]；d[3]<0 清 d[3],d[4]；其餘負清零，順序同（2271–2273）vs 原版同序【一致】
118. 強邊 d[2]==max（平手可）且 d[2]>0.1 嚴格（2274–2275）vs 原版同【一致】
119. 剖面正規化 d/sum 僅強邊時算（2276–2278）vs 原版恆正規化輸出、呼叫端只累加強邊【一致】結果等價
120. 掃描 y=2..H-4、x=2..W-4 含界、每點先水平後垂直（2280–2284）vs computeEdgeProfileFeature 同界（residual §2.3）【一致】累加序推定相同
121. prof 平均除 strong 計數、無強邊全零（2285）vs 原版同【一致】
122. f2/f3/f4 由 prof 組合（2287–2289）vs 原版同式【一致】
123. 分割段 quadTreeSegments(img,1e-5)（2291）vs 原版 f5–f12 段=PixelMap 分割、來源未坐實；1e-5 為 classify 組 lambda_pre 映射推定【錯誤-不足】
124. 邊界判定 4 鄰居異 label（2310–2315）vs 原版 BoundaryMask::update8（參數 2）【錯誤-不足】8 鄰居/半徑語意未坐實
125. f5=avgB/(avgB+avgNB)、分母<=0 回 0（2318）vs 原版同式同 guard【一致】
126. f6 全圖平均、f7 avgB、f8 avgNB（2319–2320）vs 原版同定義【一致】段來源差見 123
127. f9=N、f10=segCount+1、f11/f12 正規化（2321–2324）vs 原版同【一致】
128. f13 相異精確色數含 alpha（2325–2330）vs 原版 uint32 集合大小【一致】
129. 峰 histogramPeaks(edge 加權、centerOffset=0)（2332）vs 原版 16-bin edge-weight 直方圖、findPeaks bin>=2.0 且 26 連通無嚴格大者、峰色 bin<<4【一致】峰序/平手排序在 histogramPeaks 內（範圍外）未核
130. 無峰假峰色 0 權重 N（2333）vs 原版單一假峰（色 0、權重 N）【一致】
131. f15/f16 只取前 min(峰數,12) 峰（2335）vs 原版同【一致】峰序影響入選，見 129
132. 最近峰距離峰色未除 255 照抄（2339–2343）vs 原版同（疑似原版 bug、閾值已適應）【一致】
133. 最近峰平手嚴格 < 取先出現（2344）vs 原版平手規則查不到【查不到】
134. 叢集中心 edge-weight 加權平均、cw=0 中心留 0（2347–2356）vs 原版加權平均、零權重 guard 查不到【查不到】
135. s 先帶號求和再平方（2362–2364）vs 原版同（確定）【一致】
136. sw 初值 1e-6、f15=s1/sw、f16=s2/sw（2357–2368）vs 原版 w 另加 1e-6 初值【一致】
137. f14 未計算恆 0（2238 初始化後無賦值）vs 原版 f14=E[s²]/E[s]²-3、決策樹未使用【一致】對輸出無影響
138. 清峰 bins 重建 edge 加權直方圖（2370–2379）vs 原版沿用同一 ColorHistogram 逐段清零不還原（淺複製推定）【錯誤-不足】重建值等價前提是加權相同；累積清零我方有做（2387–2419）
139. f17 清峰 bin、f18 再清 3^4 鄰域、f19 再清峰對連線，累積序（2385–2419）vs 原版 zeroOutColor 模式 0→1→連線同序【一致】
140. 連線插值點數 int(16*dist)+3、t=j/(pts-1)、四捨五入 byte 後 >>4（2406–2416）vs 原版同式（residual §2.2 f19）【一致】dist 尺度（正規化）推定
141. remaining 總和迴圈序 a,b,g,r（2380–2384）vs 原版 totalWeight 內部序查不到【查不到】捨入級
142. 決策樹閾值與比較嚴格性逐節點（2422–2473）vs classifyImageType 11867 全樹（residual §2.4）【一致】>= 與 < 逐一核對相符
143. 品質維度摺疊：logo_aa 0/1/2 全回 LogoAA、logo 2 回 Logo、photo 1 回 Photo（2421–2473）vs 原版輸出字串含品質、後續 preset 依品質選組【錯誤-可修】回傳型別須帶 quality，否則自動模式 detail 無法對齊原版（現由 GUI 另選）
144. ext 分支（.bmp/.png/.jpeg/.tiff）恆取否、回 LogoAA（2453）vs 原版依檔名尾段分 logo_aa 1/2【錯誤-可修】classifyImage 須收檔名/ext 參數；type 不受影響、quality 受影響（同 143）
145. 不跑 palette mode：無 findPalettes k=2..12 與 classifyPaletteMode（2231–2474）vs ParameterClassifier::classifyImage 60301 分類後跑候選調色盤+palette 決策樹【錯誤-不足】我方 palette mode 在 findPaletteAuto 內（範圍外），時機/PRNG 序不同
146. anti-aliased 旗標副作用無（2231–2474）vs 原版依 type 設 AA 相關旗標（type≠2 為真、enum 對應未坐實）【錯誤-不足】
147. 特徵陣列 double f[20]（2238）vs 原版 Vec<float,20>【錯誤-不足】同 113 捨入級

## H. flattenAlpha / assembleFromLabels / vectorize / vectorizeFromLabels（行 2486–2677）

148. flatten mode=0 原圖回傳（2487）vs ensureFlattened 91668 依 transparencyMode 決定是否壓平【一致】形式
149. mode=1 強制白底、其餘 mode（含負值/>=3）皆自訂色（2488–2496）vs 原版 transparencyMode enum 值域查不到【查不到】
150. 合成 c*a+bg*(1-a)、a=alpha/255、lround、alpha 寫 255（2491–2496）vs ensureFlattened float 運算、*255+0.5 截斷、逐通道【一致】正值下 lround 與 +0.5 截斷等價，float/double 捨入級差
151. bg alpha 不參與（2493–2495）vs 原版背景色來源（getDefaultColor 等）與 alpha 通道處理查不到【查不到】
152. assemble 先 labels 賦值、取消檢查、report55、buildChains→smoothAllChains→逐 chain fitChain（2508–2514）vs 原版 contourSmoothImage（BoundaryTracer→ContourSmoother 91112）與 bezierFitImage（BezierFitter::execute 91375）為分開階段、token 快取【錯誤-不足】階段合併、無快取 token
153. fitChain 逐 chain 依 chains 序（2514）vs segmentContours 逐 contour、contour 內逐 span selectKeepers【錯誤-不足】掃描單位不同（chain vs contour span）
154. 路徑序 area 降冪 std::sort、平手序未定（2518–2522）vs 原版 region/curve 序由 VectorImage 建立序、negative children 關係【錯誤-不足】
155. area 統計 l>=0 即 area[l]++ 無上界檢查（2519）vs 原版 PixelMap id 有界【錯誤-可修】vectorizeFromLabels 須驗證 labels 皆 < palette.size()（或 assemble 內 guard），現外部 label 可越界寫入
156. chain 使用方向 labelRight 正向、labelLeft 反向（2527–2530）vs 原版 curve reference 方向型別【一致】共享邊一正一反、無縫
157. 同 chain 兩側同 label 時只收正向（2528–2529 else-if）vs 原版兩側引用行為查不到【查不到】
158. 閉合 chain 起點恆 fitStart、正反向同（2540–2542 三元兩分支相同）vs 原版 span 端點旗標決定起點【錯誤-不足】死分支，起點錨定任意
159. 串接以起點座標吻合 0.01 找下一 chain（2568–2599）vs 原版拓撲引用直接串接、無座標搜尋【錯誤-不足】
160. 節點候選評分 score=cross*2+dot 取最大、平手取先（2596–2598）vs 原版拓撲決定、無評分【錯誤-不足】自創右轉優先
161. 串接終止：closed 或回起點 0.01 內或無下一條（2557–2601）vs 原版 contour 封閉由拓撲保證【錯誤-不足】無下一條時靜默輸出未封閉 subpath
162. nodeCount=段數總和、regionCount=subpath 數（2603–2612）vs 原版 numShapes/numCurves 語意不同【錯誤-不足】命名與原版不一致
163. 背景候選=邊框像素最多 label 且 > (W+H)/2（2617–2631）vs 原版背景由使用者 toggleShapeIsBackground（87085）指定、無自動候選判定證據【錯誤-不足】產品功能偏離，門檻自創
164. 邊框計數四邊全掃、角落重複計 2 次（2621–2622）vs 無原版對應【錯誤-不足】同 163
165. 背景平手嚴格 > 取先出現 label（2624–2625）vs 無原版對應【查不到】
166. 以顏色相等標記 backgroundCandidate、同色多 path 全標（2627–2630）vs 原版以 shape 索引 toggle【錯誤-不足】
167. report 百分比 55/80/100 硬編碼（2511、2516、2633）vs CoreEngine::triggerProgress 33795 依 module/phase/stat 計算、去重複（last_module/phase/stat 相同不重發）【錯誤-不足】
168. 取消為旗標輪詢：assemble 入口一處（2510）vs 原版 progress callback 回傳真即 throw CancelTaskException（33795–33834）、cancelTask 89684 設旗標【錯誤-不足】我方 smooth/fit/assemble 迴圈內無取消點
169. vectorize 空圖直接回空 Result（2642）vs 原版 loadImageFromMemory/capImageSize 路徑查不到【查不到】
170. vectorize 序 flatten→median→edge→palette→segment→subPixelMerge→assemble（2645–2661）vs 原版 classify→findPalettes→segmentImage→pushSegmentation→contourSmoothImage→bezierFitImage（architecture.md、needsToVectorize 91344）【錯誤-不足】classify 不在 vectorize 內、flatten/median 時機不同
171. median 次數 min(3,noiseOrder)、preprocess 開關控制（2646–2647）vs Preprocessor reduce_noise_order preset 0–3、ensureFiltered 時機查不到【錯誤-不足】夾 3 與開關自創
172. palette auto/manual 分支、colors 夾 >=1（2651–2654）vs 原版 palette mode 決策樹決定顏色數上限語意推定【錯誤-不足】
173. 取消檢查點：開頭、palette 後、segment+subPixel 後（2643、2655、2660）vs 原版 triggerProgress 散布各模組（Bezier segmentContours 每 4 contour 一次 7779）【錯誤-不足】同 168
174. 取消回傳部分結果不一致：palette 後 labels 空、segment 後 labels 有值、assemble 取消 paths 空（2655、2660、2510）vs 原版例外展開、狀態由 token 管理【錯誤-不足】
175. vectorizeFromLabels 驗證尺寸與 labels 長度（2670–2671）vs 原版 pushSegmentation 90634 token/設定比對【錯誤-不足】label 值域未驗證見 155
176. vectorizeFromLabels 重跑 flatten+median 供 smooth 用（2672–2674）vs 原版編輯後 pushSegmentation→contourSmooth→bezierFit、影像前處理不重跑【錯誤-不足】
177. vectorizeFromLabels 不重跑 palette/segment、直接 assemble（2675）vs 原版 needsToContourSmooth/BezierFit token 決定重跑範圍【一致】方向相同、無 token
178. img.pixels 長度未驗證即 at() 存取（全域）vs 原版 Array 索引 assert 邊界【錯誤-不足】健壯性差異，非等價規格

## 統計與摘要

比對 178 項：一致 87、錯誤 79（絕對證據可修 16、證據不足不改 63）、查不到 12。

最重要發現（依影響排序）：

1. **merge 後同輪重試（61）**：我方合併後同位置再比，原版鏈結掃描跳到下一個
   fragment，同一輪不重比合併結果。fragment 存活邊界（keeper）因此系統性不同，
   直接影響節點數。此為絕對證據可修、規格精確（合併後 i+=1）。
2. **fitChain CG 為自創階段（76、88）**：原版 BezierFitter::execute 無 CG、
   doCG 唯一呼叫點在 ContourSmoother；findPotential/切線懲罰在原版管線無呼叫者。
   我方每 chain 跑 CG 改變控制點，與原版輸出系統性不同。刪除即對齊管線。
3. **swap 長度 guard 改變決策（64、66）**：原版無 guard、靠 assert；我方 guard
   使本應左移（或 assert）的情形改試右移。
4. **stat factor float 捨入（54）與 final<=initial 行為（55）**、**maxIter<=0（52）**：
   精確規格可修，preset 正常值下影響小。
5. **m=0 控制點交換（21）**：SSE 相同但曲線形狀不同，精確可修。
6. **分類品質/ext 缺失（143、144）**：type 判定與閾值嚴格性全對，但 quality
   摺疊使自動 detail 無法對齊；palette mode 時機不同（145）。
7. 不足不改大項：抽稀/節點間距（44）、smooth 捷徑（43）、corner 旗標（74、83）、
   f5–f12 段與邊界來源（123、124）、通道序（114）、assemble 排序/串接評分/
   背景候選（154、160、163）、取消機制（168、173）、管線 token 快取（152、170）。
   這些維持現況並明示偏離，不擬合。

附註：判定標記計數以 `grep -o` 統計本檔【一致】/【錯誤-可修】/【錯誤-不足】/
【查不到】出現次數為準（標題與說明段亦含標記字樣，計數時只計編號行）。
