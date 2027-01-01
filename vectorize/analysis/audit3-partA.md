# 第三輪審計 Part A：token / 設定欄位域

範圍：原版偽C `engine_project.dll.c` reset/resetPalette/set（87540-87747）、populateSettings（89098-89484）、clearAllTokens+VmColor/ToolActionRecord token（89684-90019）、tokenFor*/needsTo*（90020-91343），輔以 toString（91447-91655）定欄位語意、階段函式（90634,91112,91375,91967,92028,93214）定失效鏈；我方 `src/engine.h/cpp`、`src/main_win32.cpp` 設定使用處。只審計，未改 src。

## 統計（共 140 項）

- A. VmVectorizationSettings 版面 / reset / set / resetPalette：38 項
- B. tokenFor* 欄位域（快取鍵內容）：32 項
- C. needsTo* / clearAllTokens / 下游失效 / 取消：26 項
- D. populateSettings（設定→引擎參數）：26 項
- E. 我方 Settings/EngineParams/GUI 對照：18 項
- 判定：錯誤 44、缺失 85、一致 6、推定/未證實 5（含建議項併入缺失）

## 前列錯誤（優先序）

1. **無 token 快取域**：原版六槽 token + needsTo* 逐欄失效（改 curve 只重跑 bezier、改 smooth 只重跑 contour+bezier、改 sens 只重找 palette）；我方每次全管線重跑，效能與結果穩定性皆異（C 段）。
2. **設定結構錯位**：原版 164B 單一 VmVectorizationSettings（type=-1 哨兵、detail、#advc、sens、aa-pal、cmplx、min#、aa-seg、clust、smooth、det-c、curve、aa-cont、advanced、兩 action list、palette vector、#c、paletteMode 三態、flattenMode=-1+float4 色）；我方 Settings+EngineParams 混雜、autoColors bool 代三態、basic 滑桿自創生效（A/E 段）。
3. **advanced 公式全異**：原版 adv 以 EP_LOGO_MED_AA 為底、cmplx/smooth/curve 1..12 整數幾何插值（常數 0.5446785951916348/0.4816652151407306、/11、*0.05/*0.1）；我方 pow2/倍率/px 擬合，且 fitTol 未接引擎（D 段、第15項）。
4. **palette 域**：tokenForPalette 不含顏色數/detail/paletteMode，改色數不重找 palette；我方 colors 直接決定 findPalette。flexible 時 populate 不寫固定 palette（引擎+896=0），我方無此路徑（第48、116項）。
5. **flatten 枚舉**：原版 +140 reset=-1、值<=2 壓平；我方 0保持/1白/2自訂順序不符，flattenColor 型別/預設亦異（第26-27項）。

## A. VmVectorizationSettings 版面 / reset / set / resetPalette

1. 【缺失】原版設定物件大小至少 164B（末欄 +160 dword，set 行87589-87698 全域複製）；我方無此物件，engine.h:79-96 Settings 與 29-66 EngineParams 兩結構混雜，無偏移版面【絕對：87589-87698】
2. 【缺失】+0 int imageType，reset=-1（xmmword 行1403 解碼 dword0=0xFFFFFFFF，87736 寫入）；-1=未分類哨兵。我方 ImageType enum 無 -1/unknown（engine.h:69），classify 失敗回 Logo（engine.cpp:2276）【絕對】
3. 【錯誤】+4 int detail，reset=1（1403 dword1=1）；我方 detail 預設散落 GUI selectedDetail 回退 1（main_win32:197-200）一致，但 Settings 本身無 detail 欄，presetParams 靠外部傳入【絕對】
4. 【缺失】+8 int #advc（toString 91588-91589），reset=2（1403 dword2=2）；advanced 顏色數。我方無此欄，adv 顏色走 st.colors 滑桿 2-64 預設32（main_win32:1632）【絕對標籤/值，語意推定】
5. 【錯誤】+12 int sens，reset=1（1403 dword3=1）；populate classify 分支 switch sens 0/1/2（89210-89222）。我方以 costPerColor 0.30/0.15/0.05 代替（main_win32:219-221），非三值枚舉、無 sens 欄【絕對】
6. 【錯誤】+16 bool aa-pal，reset=1（87729 byte）；我方 ep.antiAliased 由 preset type 決定（engine.cpp:2227），非獨立 bool，且 basic 模式不可改【絕對】
7. 【缺失】+17..19 padding：reset/set 均不寫（87729 只 byte，87598 qword 複製含 padding 的 set 例外）；我方無版面概念，不影響功能但 byte 相容性缺失【絕對】
8. 【錯誤】+20 int cmplx，reset=5（87737 qword20=5）；populate adv seg 以 12-cmplx 推 lambda（89330）。我方 complexity 滑桿 0-100 預設50 以 pow2 縮放 lambdaFinal（main_win32:222-223），尺度/公式全異【絕對】
9. 【錯誤】+24 int min#，reset=0（87737 qword 高 dword=0）；populate adv 直接寫引擎+3424（89337）。我方 minArea 預設10（engine.h:85）、GUI 預設 max(minPixels,20/6)（main_win32:565），reset 語意不符【絕對】
10. 【缺失】+28 int aa-seg，reset=0（87738）；populate switch 0/1/2 寫引擎+908/+900 兩旗標（89341-89355），是三值非 bool。我方無此欄，AA 雜邊以 noiseOrder 0/1/2 代替（main_win32:227-229）【絕對】
11. 【錯誤】+32 bool clust，reset=1（87739）；populate adv 寫引擎+912（89356）。我方 cluster 未勾時 costPerColor*=0.5（main_win32:230-231），自創代償、非原旗標路徑【絕對】
12. 【缺失】+33..35 padding 不 reset；同 #7【絕對】
13. 【錯誤】+36 int smooth，reset=6（87740 qword36=0x100000006 低 dword）；populate 以 (smooth-1)/11 幾何插值 prior/length（89361,89370-89390），值域推定 1..12。我方 smooth double 倍率預設1.0、滑桿0-1.5（engine.h:83,main_win32:1654）【絕對公式，值域推定】
14. 【錯誤】+40 int det-c，reset=1（87740 高 dword）；populate 非零→引擎+7732=1（phase1 puncture），零→+7744=0（89396-89399）——注意兩分支寫不同偏移。我方 punctureAfter 由 preset 固定、GUI sharp 只改 cornerDeg（main_win32:233）【絕對】
15. 【錯誤】+44 int curve，reset=6（87741）；populate adv contour/bezier 以 12-curve 推 stat thresh（89400-89408）。我方 fitTol double px 滑桿/10（main_win32:235），且 fitChain 根本未用 fitTol（engine.cpp:2088-2180 只用 ep.bezierStatThresh）【絕對】
16. 【缺失】+48 bool aa-cont，reset=1（87742）；populate 寫引擎+900（89405）。我方無獨立欄，antiAliased 與 aa-pal/aa-seg/aa-cont 三者合一【絕對】
17. 【缺失】+49..51 padding 不 reset【絕對】
18. 【錯誤】+52 bool advanced，reset=0（87727）；是 token/populate 的總開關（90084,90334,91031,91270,89243）。我方 g_mode 全域（main_win32:214）不進 Settings，引擎不知 basic/adv，readSettings 混寫同一結構【絕對】
19. 【缺失】+53..55 padding：reset 不寫，set 只複製 byte52（87604）【絕對】
20. 【缺失】+56 std::list<ToolActionRecord>（24B，set 以 sub_36C9B48C0 深拷貝 87605-87606）；tokenPush 遍歷此表（90547-90558）。我方編輯動作用 g_editLabels 全圖 label（main_win32:327-333），無 action 記錄表【絕對】
21. 【缺失】+80 第二個 std::list（24B，set 深拷貝 87607-87608）；token/populate/toString 皆不讀——推定 redo/備份表。我方無【絕對不讀，語意推定】
22. 【缺失】+104 std::vector<VmColor> palette（begin/end/cap 104/112/120，元素16B=4×float，set 87609-87695 深拷貝）。我方 Result.palette 為 uint8 Color 向量（engine.h:104），Settings 內無 palette 欄【絕對】
23. 【錯誤】+128 int #c，reset=2（87730）；resetPalette 亦設2（87551）。我方 colors 預設32（engine.h:80）、GUI 32/24（main_win32:562），與 reset=2 完全不同——原版 #c 是 palette 模式相關計數而非 GUI 顏色上限【絕對值，語意推定】
24. 【缺失】+132 int paletteMode，reset=1（87724）；tokenSeg switch 0=two colors/1=fixed/2=flexible（90353-90412）。我方 autoColors bool（engine.h:81）只有兩態，缺 two-colors 態【絕對】
25. 【缺失】+136 int，reset=0（87732 qword136 高 dword=-1 為+140，低=0）；token/toString/populate 皆不讀。我方無對應欄，語意未證實，不可擬合【絕對不讀】
26. 【錯誤】+140 int flattenMode，reset=-1（87732）；ensureFlattened 呼叫端以 (+140-1<=1) 決定壓平（92001,93259），即值<=2 壓平、>=3 不壓平。我方 flattenMode 0=保持/1=白/2=自訂（engine.h:88），枚舉順序與哨兵 -1 皆不符【絕對門檻，枚舉名推定】
27. 【錯誤】+144 VmColor flattenColor 4×float，reset 全0（87731 qword144=0,87734 qword152=0）含 alpha=0。我方 flattenColor uint8 預設白 255,255,255,255（engine.h:89），型別與預設皆異【絕對】
28. 【缺失】+160 int，reset=-1（87735）；toString 印出（91571）但任何 token/populate 不讀——推定背景/選取索引，改它不失效任何階段。我方 backgroundCandidate bool 在 Result（engine.h:101）【絕對不讀，語意推定】
29. 【缺失】reset 不清 +56/+80 兩 list（87715-87743 無此動作）：reset 後編輯 action 仍保留。我方無 reset 概念，載入新圖靠 GUI 全域狀態【絕對】
30. 【缺失】reset 清 palette vector（112=104，87722-87726）但保留 capacity；我方無【絕對】
31. 【缺失】resetPalette 只清 palette vector + #c=2（87548-87551），不動 paletteMode+132、不動其餘欄。我方無 resetPalette，改色數即全管線重跑【絕對】
32. 【缺失】set/operator= 深拷貝全部欄含兩 list 與 palette vector（87589-87698,87704-87712），自賦值以位址比較跳過容器（87605,87607,87609）。我方 Settings 預設拷貝含 atomic 指標 cancelFlag（engine.h:91），拷貝語意不同【絕對】
33. 【錯誤】set 複製順序先 +140/+152-160/+0..52 再容器再 +128（87589-87698）——欄位順序非版面序；我方若日後做序列化不可照版面序假設原版順序【絕對】
34. 【缺失】VmController 內嵌 currentSettings 於 +32（ctor 93008-93014 以同 xmmword 初始化，finalize 以 set 寫回 87776）；我方無 current/last settings 快照，無法判斷設定是否變更【絕對】
35. 【一致】detail 預設中檔=1 與我方 GUI 預設 detail=1（main_win32:1527）一致【絕對】
36. 【一致】advanced 預設關（+52=0）與我方預設 basic 精靈一致（形式）【絕對】
37. 【一致】clust/aa-pal/aa-cont 預設開與我方 antiAliased/cluster 預設開方向一致，但欄位合併見上【絕對】
38. 【推定】原版值域（cmplx/smooth/curve 1..12、sens/aa-seg 0..2）由公式 12-x 與 /11 推定，偽C 無 clamp；我方滑桿範圍不可直接對映，修正時須先以 GUI 證據定值域【推定】
## B. tokenFor* 欄位域（快取鍵內容）

39. 【缺失】token 是 ostringstream 拼字串作快取鍵（各 tokenFor*），非 hash/struct 比較；我方完全無 token【絕對】
40. 【缺失】VmColor::token 格式 [r, g, b, a] 四 float 以 ostream 預設精度印（89768-89776）；我方 Color uint8 無此序列化，float 精度截斷行為缺失【絕對】
41. 【缺失】ToolActionRecord::token 依序印 int×3、double×4、VmColor（89891-89913），欄位間單空格；我方無 action record【絕對】
42. 【缺失】ToolActionRecord::operator== 以 token 字串相等定義（89987-90016）；我方無【絕對】
43. 【缺失】tokenForPalette 首段：advanced 時依 aa-pal+16 印 antialiased/aliased（90084-90089）；我方無【絕對】
44. 【缺失】tokenForPalette basic 時依 imageType+0==1 印 antialiased、否則 aliased（90091-90098）——basic 只看 type 是否 logo_aa，photo/logo 皆 aliased。我方 preset antiAliased 僅 logo_aa=true 與此一致，但無 token【絕對】
45. 【缺失】tokenForPalette 次印 flattenMode+140（無空格分隔，90101 緊接前字串）；改 flatten 必失效 palette。我方改 flatten 全重跑（結果同、成本異）【絕對】
46. 【缺失】tokenForPalette 再印 flattenColor+144 的 VmColor token（90102-90109）【絕對】
47. 【缺失】tokenForPalette 末印 sens+12（90128）；sens 只影響 palette token，不進 seg/contour/bezier token【絕對】
48. 【錯誤】tokenForPalette 不含 #c+128、#advc+8、paletteMode+132、palette vector、detail+4、imageType 全值（basic 只壓成 aliased 二值）：改顏色數/模式不失效 palette 搜尋（palette 候選全找、後選）。我方 colors/autoColors 直接決定 findPalette 參數（engine.cpp:2694-2699），改色數重找 palette，行為異【絕對】
49. 【錯誤】tokenForPalette 不含 detail：同 type 不同 detail 共用 palette 快取。我方 presetParams(type,detail) 全參數隨 detail 變、palette 重找【絕對】
50. 【缺失】tokenForSegmentation 首印 flattenMode+140 + 空格 + flattenColor token + 空格（90319-90331）；flatten 同時進 palette 與 seg 兩 token【絕對】
51. 【缺失】tokenForSegmentation advanced 分支印 adv + cmplx+20 + min#+24 + aa-seg+28 + clust+32（90334-90343），無空格在 adv 後（adv<cmplx>）【絕對】
52. 【缺失】tokenForSegmentation basic 分支印 basic + imageType+0 + detail+4（90347-90350）；basic seg 快取由 type/detail 決定 preset【絕對】
53. 【缺失】tokenForSegmentation 尾依 paletteMode+132：1 印 fixed + palette vector 每色 token（90356-90381）【絕對】
54. 【缺失】paletteMode=2 印 flexible 且不印 palette 內容（90383-90385）：flexible 時改 palette vector 不失效 seg【絕對】
55. 【缺失】paletteMode=0 印 two colors + palette vector 每色（90386-90411）；與 fixed 差別僅前綴字串【絕對】
56. 【缺失】paletteMode 其他值（非0/1/2）switch 無 default，尾段不印任何字（90354-90413）：非法值與彼此共用 token，屬原版行為不可自行 clamp【絕對】
57. 【錯誤】tokenForSegmentation 不含 sens/aa-pal/#c/#advc/smooth/curve：改 sens 只重找 palette、不重分割（除非 palette 色變經 fixed/two 尾段傳入）。我方 sens 改 costPerColor 後全重跑含分割【絕對】
58. 【缺失】tokenForPushingSegmentation 只印 +56 action list 每筆 ToolActionRecord token、無分隔符（90547-90558）；空表=空字串 token【絕對】
59. 【錯誤】push token 不含任何 scalar 設定/palette/flatten：編輯 action 不變時 push 不重跑，即使 smooth/curve 改。我方 vectorizeFromLabels 每次全 assemble（engine.cpp:2710-2723）【絕對】
60. 【缺失】tokenForContourSmoothing = tokenForSegmentation 全文 + tokenForPushingSegmentation 全文（91007-91028），無分隔【絕對】
61. 【缺失】contour token advanced 尾印 空格+smooth+36+空格+det-c+40+空格+aa-cont+48（91031-91038）【絕對】
62. 【缺失】contour token basic 無尾段：basic smooth/det/aa-cont 改動不進 token（因 basic 由 type/detail preset 決定，且 seg token 已含 type/detail）【絕對】
63. 【錯誤】我方 smooth 倍率在 basic/adv 皆直接乘 priorStrengths（engine.cpp:1684），basic 改 smooth 會改結果——原版 basic 無此自由度【絕對】
64. 【缺失】tokenForBezierFitting = tokenForContourSmoothing 全文（91244-91267）【絕對】
65. 【缺失】bezier token advanced 尾直接印 curve+44、無前置空格（91270-91271）：與 aa-cont 數字黏連，靠 contour token 結尾定界——照抄格式才等價，不可自加分隔【絕對】
66. 【缺失】bezier token basic 無 curve 尾段【絕對】
67. 【錯誤】我方 cornerDeg（sharp）在 token 域無對應欄：原版 det-c 是 puncture 開關（89396），非轉角角度；我方以 cornerDeg 100/170 代替（main_win32:233）且用於 fitChain 抽稀（engine.cpp:2105），設定域錯位【絕對】
68. 【缺失】任一 token 皆不含 +136、+160、+80 第二 list、#c+128、#advc+8：改這些不失效任何階段（#c/#advc 影響在 populate/選色層）。我方無此區分【絕對】
69. 【缺失】token 字串以 ostream 預設格式印 int/bool/double：bool 印 0/1（aa-cont/clust 以 unsigned byte 印，90343,91038）；我方無【絕對】
70. 【推定】token 碰撞風險（無分隔黏連、float 預設 6 位有效數字）為原版既有行為；重做時若改用結構化鍵，失效條件須逐欄等價而非字串等價【推定建議】
## C. needsTo* / clearAllTokens / 下游失效 / 取消

71. 【缺失】VmController 六個 token 字串槽：+216 palette、+248 未知、+280 seg、+312 push、+344 contour、+376 bezier（ctor 92997-93029，clearAll 89692-89697 qword 索引27/31/35/39/43/47）【絕對】
72. 【推定】+248 槽在偽C 內除 ctor/clearAll 外無讀寫（grep +248 無 controller 用途）：推定 classify 或已廢棄槽；clearAll 仍清它。我方無【絕對無用，語意推定】
73. 【缺失】clearAllTokens 清全部六槽為空字串（89690-89698），不動設定本身【絕對】
74. 【缺失】resetVmController 建新 CoreEngine 後 clearAllTokens（92882-92886）：換引擎必全失效。我方無引擎物件生命週期【絕對】
75. 【缺失】needsTo* 通式：算新 token、與槽中字串比長度+memcmp，不等回1（90472-90476 等）；我方無【絕對】
76. 【缺失】needsTo* 最後參數非空時先把新 token 賦值入槽再回結果（90478-90479,90625-90626,91103-91104,91335-91336）：執行前即更新，靠取消時清槽回滾【絕對】
77. 【缺失】needsToVectorize = needsSeg || needsContour || needsBezier（91354-91370），不含 palette/push 單獨檢查（push 已含在 contour token 內）【絕對】
78. 【缺失】needsToFindPalettes 額外條件：token 相等仍檢查 palette 候選範圍 [a9,a10] 內是否有未算旗標（a8[61] 陣列，90213-90223），有缺口回1。我方無候選 palette 快取【絕對】
79. 【缺失】segmentImage：needsSeg 為真才執行，執行後清 push/contour/bezier 三槽（92004-92006）；不重跑時下游 token 保留【絕對】
80. 【缺失】contourSmoothImage：needsContour 為真才執行，後清 bezier 槽（91162）【絕對】
81. 【缺失】bezierFitImage：needsBezier 為真才執行，無下游可清（91407-91427）【絕對】
82. 【缺失】findPalettes 重跑不清下游槽（93255-93407 無清 seg/contour）：靠 seg token 含 palette 色（fixed/two）或不含（flexible）自然決定【絕對】
83. 【缺失】classifyImage 執行後清 seg 槽 +280（92104），迫使下次分割重跑；不清 palette 槽【絕對】
84. 【缺失】pushSegmentation 以 needsPush 決定是否重推（90713-90716），token 槽 +312（a4+39 qword）【絕對】
85. 【錯誤】取消回滾：各階段取消（+420!=0）清自己 token 槽並回2（92017-92018,91173-91174,91437-91438,93405-93406）；我方 cancelFlag 只回 cancelled 結果（engine.cpp:2544-2546,2688-2705），無 token 回滾、部分結果語意異【絕對】
86. 【缺失】成功才 finalize：set(currentSettings+32, 新設定)（92012,91168,91432,93400）；我方無 last-applied 設定【絕對】
87. 【缺失】initializeTask 清 +512 task token、進度歸0、取消旗標清0（87753-87758）；各階段 initializeTask 任務號 classify1/seg3/palette4/contour5/bezier6（92062,91976,93219,91138,91396）【絕對】
88. 【錯誤】我方 progress 百分比寫死 5/30/55/80/100（engine.cpp:2693,2702,2554,2559,2676）與原版任務號/階段進度體系無對映【絕對】
89. 【錯誤】我方每次 runVectorize 全管線重跑（main_win32:314-322→engine.cpp:2681-2706）：只改 curve/smooth 也重找 palette+分割，與 token 增量語意不符（效能與結果穩定性皆異）【絕對】
90. 【錯誤】我方 label 編輯重建重跑 flatten+median（engine.cpp:2717-2719）：原版 push 只依 action token，前處理不重跑【絕對】
91. 【缺失】原版改 flatten 同時失效 palette+seg（兩 token 皆含），但 contour/bezier 靠 seg token 內含傳播；我方無傳播鏈【絕對】
92. 【缺失】原版改 smooth（adv）只失效 contour+bezier，不失效 seg/push/palette；我方全重跑【絕對】
93. 【缺失】原版改 curve（adv）只失效 bezier；我方 fitTol 甚至未接引擎（見第15項）【絕對】
94. 【缺失】原版改 cmplx/min/aa-seg/clust（adv）失效 seg 及其下游（contour token 含 seg token）；不失效 palette【絕對】
95. 【缺失】原版 basic 改 type/detail 失效 seg/contour/bezier（seg token 含 type/detail），palette 僅 aa 二值變化時失效【絕對】
96. 【缺失】原版 basic 改 sens 失效 palette，不直接失效 seg（flexible 時 seg 完全不重跑）【絕對】
## D. populateSettings（設定→引擎參數）

97. 【缺失】populateSettings 階段參數 a5：1=palette/classify、2=segment、3=contour、4=bezier（呼叫點 93225,91982,91144,91402）；我方 presetParams 無階段概念、一次全載【絕對】
98. 【缺失】a5==1 載 EP_CLASSIFY 參數（89179-89203）；我方 classifyImage 硬編碼決策樹不載參數（engine.cpp:2276起）【絕對】
99. 【錯誤】a5==1 且 advanced：引擎+900=aa-pal+16，sens+12 switch 寫引擎+2616 兩旗標（89207-89222）：sens0→(1,0)、1→(1,1)、2→(0,1)（qword 解碼）。我方 sens→costPerColor 三值自創【絕對】
100. 【錯誤】a5==1 且 basic：引擎+900=(imageType==1)（89226）；我方 antiAliased 同義但 sens 路徑缺失【絕對】
101. 【缺失】basic（非 a5==1）：ep_files 索引 = (type==1?3:type==2?6:0)+detail（89243-89255），即 type*3+detail；我方 table[type][detail] 等價（engine.cpp:2207-2217）此點一致但無 ep 載入【絕對】
102. 【一致】basic preset 九組 type×detail 對映與我方 presetParams 表格索引一致【絕對】
103. 【缺失】advanced（非 a5==1）一律先載 EP_LOGO_MED_AA 為底（89293-89324），再以 adv 欄覆寫；我方 adv 仍以所選 type/detail preset 為底（main_win32:211,558），底參數不同【絕對】
104. 【錯誤】adv seg（a5==2）：lambda 相關 = ((12-cmplx)+1)*0.0001 寫引擎+3412 兩 float（89330-89335）；我方 lambdaFinal pow2 縮放異【絕對】
105. 【錯誤】adv seg：sub_36C9C3590 以 (12-cmplx)*0.5446785951916348 計算、*0.05 寫引擎+3420（89336-89340）；常數 0.5446785951916348 我方無【絕對】
106. 【錯誤】adv seg：min#+24 直寫引擎+3424（89337）；我方 minPixels 同時被 minArea 覆寫（main_win32:224-225）且另有 enforceMin 迴圈（engine.cpp:797）雙重作用【絕對】
107. 【缺失】adv seg：aa-seg+28 switch 寫引擎+908/+900：0→(1,1)、1→(0,1)、2→(0,0)（89341-89355）；其他值不寫、保留底值。我方無【絕對】
108. 【缺失】adv seg：clust+32 直寫引擎+912（89356）【絕對】
109. 【錯誤】adv contour/bezier（a5!=1,2）：三 phase 迴圈 v12=0,4,8（89359-89395）；aa-cont 決定 measurement type 引擎+7656.. 為1或0、prior type +7668.. 恆3（89364-89384）。我方 measurementTypes 由 type 決定（engine.cpp:2263）、priorTypes 恆3一致一半【絕對】
110. 【錯誤】prior_strengths 以 min/max 表（aa 與非 aa 兩套）幾何插值：min*exp(ln(max/min)/11*(smooth-1)) 寫引擎+7680..（89366-89386，sub_3950/3590 為 exp/log 包裝推定）；我方 priorStrengths 固定 preset×smooth 倍率（engine.cpp:1684）【絕對公式骨架，函式語意推定】
111. 【錯誤】length_penalty_weights 同法插值寫引擎+7704..（89387-89390）；我方 lengthPenalties 固定不隨 smooth 變（engine.cpp:1685）【絕對】
112. 【缺失】三 phase 引擎+7728..=0、+7740..=1（89391-89392）後 det-c 覆寫：det-c!=0→+7732=1，==0→+7744=0（89396-89399）；即 det-c 控制 phase1 的 +7732 與 phase2 的 +7744 兩欄。我方 punctureAfter[3] preset 固定【絕對】
113. 【錯誤】bezier stat：((12-curve)+1)*0.0001 寫引擎+9456，exp 項 (12-curve)*0.4816652151407306、*0.1 寫 +9464（89400-89408）；我方 bezierStatInitial/Thresh preset 固定、curve/fitTol 不參與【絕對】
114. 【缺失】adv contour/bezier：aa-cont+48 寫引擎+900（89405）【絕對】
115. 【缺失】populate 尾段（所有 a5）：paletteMode+132<=1 時引擎+896=1 並把 palette vector 寫入引擎 Palette（setNumColors+逐色複製 89411-89442）；>1 時引擎+896=0 直接回（89229-89233,89406-89410）【絕對】
116. 【錯誤】即 flexible(2) 時 populate 不寫固定 palette、引擎+896=0；我方 autoColors 仍先 findPaletteAuto 再分割（engine.cpp:2694-2696），無此旗標路徑【絕對】
117. 【缺失】palette vector 寫入時逐色 float 通道重排 shuffle 27（89420-89439）：VmColor 通道序與引擎 Palette 通道序不同。我方 Color RGBA 直用【絕對重排，通道名推定】
118. 【缺失】populate 不讀 #c+128/#advc+8/+136/+160/+56/+80：這些欄不影響引擎參數載入【絕對】
119. 【缺失】populate basic 不讀 cmplx/min/aa-seg/clust/smooth/det-c/curve/aa-cont/aa-pal：basic adv 欄全忽略。我方 basic 滑桿 smooth/corner/minArea/fitTol 卻生效（main_win32:204-208），設定域錯位【絕對】
120. 【錯誤】我方 basic 顏色滑桿+autoColors 生效；原版 basic palette 由 type/detail/sens/flatten 決定、顏色數在選色層（#c）不在 populate。我方把選色與找色合併【絕對】
121. 【推定】sub_36C9C3590/3950 為 exp/log 或 pow 包裝（由幾何插值形狀推定），常數與 /11、*0.05、*0.1 為絕對證據；修正時須先坐實兩函式再實作，不可擬合【推定】
122. 【推定】引擎偏移 +900/+908/+912/+2616/+3412/+3420/+3424/+7656/+7680/+7704/+7728/+7740/+896 與我方 EngineParams 欄名對映多為既有 presets 證據推定；本審計只確認 populate 寫入點【推定】
## E. 我方 Settings/EngineParams/GUI 對照

123. 【錯誤】engine.h Settings 欄序 colors/autoColors/fitTol/smooth/cornerDeg/minArea/preprocess/flattenMode/flattenColor/cancelFlag/ep（79-96）與原版版面序無對映；序列化/存檔若照此序與原版不相容【絕對】
124. 【錯誤】Settings 預設 colors32/auto true/fitTol0.95/smooth1.0/corner100/minArea10/preprocess true（80-87）vs 原版 reset #c2/paletteMode1/smooth6/curve6/min0：無一對應【絕對】
125. 【錯誤】EngineParams 預設 typeCode1/antiAliased false（30-31）vs 原版 reset type-1/aa-pal1：預設物件語意異，presetParams 覆寫後才可用【絕對】
126. 【缺失】我方無 toString 等價物：原版 toString 依序印 flattenMode/color/+160/adv/fixp-flexp/#c/#advc/sens/aa-pal/cmplx/min/aa-seg/clust/smooth/det-c/curve/aa-cont（91556-91619）；除錯/存檔格式缺失【絕對】
127. 【錯誤】toString paletteMode 只分 fixp(==1)/flexp(!=1)（91579-91583），two-colors(0) 顯示 flexp；我方若做顯示不可自行三分【絕對】
128. 【錯誤】GUI adv 存檔只存 colors/complexity/minpix/smooth/nodes/sharp/cluster 七欄（main_win32:2050-2056），缺 sens/aa-seg/aa-pal/aa-cont/det-c/paletteMode/flatten/type/detail；載入預設值 32/50/0/10/13（2070-2074）與原版 reset 無關【絕對】
129. 【錯誤】RecentBasicSetting 只存 type/detail/colorMode/flattenMode/colors/autoColors（main_win32:112,2273）：原版 basic 設定域含 sens 與 paletteMode/palette vector，我方 MRU 還原不完整【絕對】
130. 【錯誤】applyPreset 把 detail 映射到 minArea 20/6 與 fitTol 公式 2.2*sqrt(stat/0.6) clamp1.3-3.2（main_win32:559-565）：自創擬合，原版 basic 無此二欄【絕對】
131. 【錯誤】batch 路徑 typeSel/colorModeSel 映射 colors16/32、flatten 只分白/保持（main_win32:1924-1931）：與原版 paletteMode 三態/flatten 三態+哨兵不符【絕對】
132. 【缺失】我方 cancelFlag 在 Settings 內（engine.h:91）且隨 WorkJob 拷貝後再賦值（main_win32:302）：原版取消旗標在 controller+420、不在 settings，set 拷貝不帶取消狀態【絕對】
133. 【一致】flattenColor 自訂色與原版 +144 欄存在性一致（型別/預設異見第27項）【絕對】
134. 【一致】type 三值 0/1/2 與 detail 三值在我方 GUI/preset 一致（main_win32:191-200,engine.cpp:2219-2220 clamp）【絕對】
135. 【錯誤】presetParams clamp type/detail 到 0..2（engine.cpp:2219-2220）：原版 type=-1 哨兵與非法 paletteMode 皆保留不 clamp，行為異【絕對】
136. 【缺失】建議直接修正（不擬合）：新增 VmVectorizationSettings 等價結構（欄序照 +0..+160）與 reset/resetPalette/set，GUI 只改此結構，引擎由 populate 等價函式依階段載入【建議】
137. 【缺失】建議：實作六 token 槽與 needsTo* 逐欄失效（照 B/C 欄位域），先做 seg/contour/bezier 增量，palette 候選快取次之【建議】
138. 【缺失】建議：basic 模式停用 smooth/corner/minArea/fitTol 滑桿對引擎的直接作用，改由 type/detail preset 決定；adv 改 1..12 整數欄+幾何插值（先坐實 sub_3590/3950）【建議】
139. 【缺失】建議：paletteMode 三態（two/fixed/flexible）取代 autoColors bool，#c 與 palette vector 進 Settings【建議】
140. 【缺失】建議：flattenMode 枚舉照原版門檻重定（含 -1 哨兵）、flattenColor 改 float4 預設全0，GUI 三選映射須以 exe 證據定序後再改【建議】

## 可直接修正項（不擬合，依證據）

- 新增設定結構照 +0..+160 欄序與 reset/resetPalette/set 語意（含 reset 不清兩 list、resetPalette 只清 palette+#c=2）。
- 實作 token 欄位域與 needsTo* 失效鏈（B/C 逐項），取消時清自己槽回滾、成功才寫 currentSettings。
- paletteMode 三態取代 autoColors；basic 停用自創滑桿作用；adv 改整數欄+插值（先坐實 sub_36C9C3590/3950 與 min/max 表值）。
- flatten 枚舉/顏色型別照第26-27項重定，GUI 映射以 exe 證據定序。
- 未證實不擬合：+136、+160、+80 第二 list、+248 token 槽、cmplx/smooth/curve 值域上限、sub_3590/3950 本體。
