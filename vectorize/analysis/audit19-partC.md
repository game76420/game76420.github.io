# Audit19 Part C — 核心代碼審計（第十九輪）

範圍：`src/engine.cpp/h`（+ GUI/CLI 接線）vs 原版 DLL 偽C `engine_project.dll.c`（122,557 行）＋ `analysis/` 既有證據。重點：audit18 未修正（證據不足 46／推定 15）逐項複核、Transparency 節點差距（320 vs 官方引用 253／SVG 段 223）深挖、新域（合成邊界／writer 格式／ASAN）。不複製原版程式碼；絕對證據才改、不擬合調參、未改 preset 值。原版 exe/DLL 未執行（僅靜態偽C）。未打包 exe/zip（父代理統一做）。

## 統計
| 判定 | 項數 |
|---|---:|
| 一致 | 837 |
| 推定偏離 | 30 |
| 證據不足 | 14 |
| **合計** | **881** |

類別：盤點複核 794、已知未修 44、audit19已修 43。
分節：T Transparency深挖 66、A advanced/flatten修正 46、U audit18未修正複核 61、X 新域合成/ASAN/writer 17、E DLL核心函式 379、N engine函式 70、R engine.h欄位 112、P preset參數 130。

## 修正清單（絕對證據，audit19 已修）

1. **advanced aa-cont 連動 is_anti_aliased**（audit18 #28）：`populateSettings` stage3/4（dll.c L89408）`*(_DWORD *)(v19+900)=v34`，v34=settings+48 aa-cont。先前 `useContourAa` 只選 prior/length 表，smooth endOfIteration 閘門與 fit dense/抽稀仍用 preset/aa-pal 的 `ep.antiAliased`。已在 `applyAdvancedContourSmoothness` 設 `ep.antiAliased=aa`（本地副本，不污染 palette/segment 階段），且 `fitChain` 改傳 `stSmooth`（basic 時與 `st` 完全相同）。
2. **advanced puncture/enabled 連帶覆寫 + det-c**（dll.c L89395-89401）：同迴圈 `do_puncture_corners[ph]=0`（+7728）、`is_enabled[ph]=1`（+7740）；其後 det-c（settings+40，reset 1）非 0 → `puncture[1]=1`（+7732），為 0 → `is_enabled[1]=0`（+7744，phase1）。先前全漏（photo advanced 只跑 phase0、puncture 沿用 preset）。新增 `Settings.detectSharpCorners=true`，GUI「偵測尖角」接線。
3. **advanced curve stat thresh 覆寫**（dll.c L89402-89409）：curve=settings+44（reset 6），`v44=12-curve`，`stat_thresh_initial=(float)((v44+1)*0.0001)`（+9456），`stat_thresh_final=(float)(exp(v44*0.4816652151407306)*0.1)`（+9464）。先前 GUI nodes 滑桿用自創 pow2 映射且方向相反（值↑門檻↑=節點↓；原版值↑門檻↓=節點↑）。新增 `Settings.curveComplexity=6`，GUI nodes 滑桿直傳、移除 pow2 映射；CLI 新增 `--sharp/--curve`。
4. **flattenAlpha 精確公式**：公開 API 先前 straight+lround，與核心 `coreWorkImage`（audit12 坐實 premultiply 截斷 + float 合成 `(int)(v*255+0.5f)`，dll.c L64561/L91668）不一致。改走同一路徑。全域枚舉 (c,a,bg∈{0,128,255}) 有 95,346 組差 1（如 c=1,a=1,bg=128：舊 128、新 127）。

未改：preset 值、basic 路徑（Samples 節點不變，見下）、advanced 底 preset 未換 EP_LOGO_MED_AA 與 seg 域覆寫（既有明示偏離，populate 全域重構未做）。

## Transparency 節點差距結論

- **palette／拓撲／顏色全對**：findPalettes mode=1、numColors=4、argminK=4，k4=(0,0,0,0)/(0,0,0,255)/(156,202,21,255)/(106,117,215,255)，3 不透明色與官方 fill 逐值相同；路徑 6=6、subpath 14=14、fill 集合全同。差距不在選色或拓撲。
- **多餘段集中黑環**：C 段 320 vs 官方 223（+97）；黑 225 vs 154（+71，73%）、藍 56 vs 37（+19）、綠 39 vs 32（+7）。單環最大差黑環 B 104 vs 64。
- alpha 結構：透明 29,190（全白透明，premultiply 後 (0,0,0,0)）、不透明 29,859、半透明 3,451（256 種 alpha），黑邊 (0,0,0,248)=829 最大半透明色。黑環同時鄰透明與彩色，邊界量測含 alpha 通道。
- 與 Blending 同型：dense 逐節點 + SSE 不除點數 + stat 0.2 明文門檻下，差距來自上游輪廓偏差（GM crumb/pair、init 次像素、prior 梯度、alpha<16 透明段不參與 assemble 等未坐實項）。無絕對證據可改，不調參擬合。detail0/1/2=344/320/372 本輪重跑確認。

## audit18 未修正複核結論

- 推定 15：#28 已修（上）；其餘 14 項維持推定偏離（節點差距與上游未坐實）。
- 證據不足 46：逐項查 dll.c 全部命中行（宣告/定義/呼叫者/字串）。39 項改判一致——Exporter 12 項有 writer 對應（toSvg/toEps/toPdf/toAi/toDxf/buildGroups）、ParameterClassifier 訓練/除錯死路徑（無呼叫者或僅死路徑內呼叫）、ctor/dtor/memoryUsed/dump/exportSegmentation（a14 閘門寫 segmentation.png）非行為、getter/恆等賦值有直查對應。audit18「無同名對應」不構成行為缺口。
- 剩 7 項證據不足（有真呼叫者、介面非 1:1 未坐實）：computeEdgeProfileFeature、computeInteriorCost、computeSegmentCostColorF、computePixelAntiAliasingSwapCostInDirection、divideAndConquer、applySegMods、importSegmentation。不局部改。

## Samples 節點（detail1，CLI -O2，修正後重跑）

| 樣本 | 官方引用 | 官方SVG段(L+C) | 修正前 | 修正後 | 顏色 | 路徑 |
|---|---:|---:|---:|---:|---:|---:|
| Small | 128 | 96 | 133 | 133 | 2 | 8 |
| Blending | 381 | 334 | 397 | 397 | 6 | 13 |
| Transparency | 253 | 223 | 320 | 320 | 4 | 6 |
| Without | 280 | 248 | 245 | 245 | 2 | 8 |

advanced Transparency（smooth6）：aa1/sharp1/curve6=243、aa0=211、sharp0=253、curve12=364、curve1=194——三連帶覆寫方向皆與原版公式一致（curve↑節點↑、sharp0 停 phase1 節點↑、aa0 抽稀節點↓）。

## 驗證

- CLI -O2 四 Samples basic 節點與修正前全同（133/397/320/245）；Transparency detail0/2=344/372 同 audit18。
- ASAN/UBSAN（`-O1 -g -fsanitize=address,undefined`）：Transparency detail1 exit0、sanitizer 報告 0、節點 320 與 -O2 同；合成圖（1x1 不透明/透明、2x2 棋盤、32x32 圓/漸層/alpha 漸層、16x16 全白/全透明）svg 及多格式 eps/pdf/ai/dxf 抽查 exit0 無 sanitizer 報告。
- harness：flattenAlpha 三 mode 值、Transparency palette slots k2..12 全表、classify LogoAA quality2。
- 未改 preset 值；原版 exe/DLL 未執行；不含原版程式碼；未打包 exe/zip；未 Windows 實機驗證（GUI 接線僅編譯層面檢視，main_win32 未在此編譯）。

## 逐項表
| # | 節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---:|---|---|---|---|---|---|
| 1 | T Transparency深挖 | Transparency 250x250 RGBA distinctRGBA=718 | PIL實測 | 一致 | 盤點複核 |  |
| 2 | T Transparency深挖 | alpha0=29190 (46.7%)，全為(255,255,255,0) | PIL實測 | 一致 | 盤點複核 | premultiply後(0,0,0,0) |
| 3 | T Transparency深挖 | alpha255=29859，mid alpha=3451，distinct alpha=256 | PIL實測 | 一致 | 盤點複核 | 真AA邊 |
| 4 | T Transparency深挖 | 主色黑(0,0,0,255)=12071、綠(156,202,21,255)=7964、藍(106,117,215,255)=7933 | PIL實測 | 一致 | 盤點複核 | 與官方fill逐值同 |
| 5 | T Transparency深挖 | (0,0,0,248)=829 為最大半透明色 | PIL實測 | 一致 | 盤點複核 | 黑環AA邊 |
| 6 | T Transparency深挖 | classify .png type=LogoAA quality=2 | harness classifyImageEx | 一致 | 盤點複核 | CLI detail1為人工指定，非分類quality |
| 7 | T Transparency深挖 | palette mode=1(fixed) numColors=4 argminK=4 | harness findPalettes 2..12 | 一致 | 盤點複核 | 決策樹非flexible |
| 8 | T Transparency深挖 | k4 palette=(0,0,0,0)/(0,0,0,255)/(156,202,21,255)/(106,117,215,255) | harness | 一致 | 盤點複核 | 3不透明色與官方fill逐值同+透明色 |
| 9 | T Transparency深挖 | 官方SVG fills僅#000000x3/#9cca15x2/#6a75d7x1 | Sample Output解析 | 一致 | 盤點複核 | 透明palette不輸出(alpha門檻) |
| 10 | T Transparency深挖 | 我方SVG fills #000000x3/#6a75d7x1/#9cca15x2 | CLI trans.svg解析 | 一致 | 盤點複核 | 顏色集合與官方全同 |
| 11 | T Transparency深挖 | 路徑數 我方6=官方6 | CLI+官方SVG | 一致 | 盤點複核 | 拓撲同 |
| 12 | T Transparency深挖 | subpath(M)總數 我方14=官方14 | SVG解析 | 一致 | 盤點複核 | 洞/環拓撲全同 |
| 13 | T Transparency深挖 | L段 我方0=官方0，C段320 vs 223 | SVG解析 | 推定偏離 | 已知未修 | 節點口徑=L+C |
| 14 | T Transparency深挖 | 官方引用節點253 vs SVG段223 vs 我方320 | audit18+本輪CLI | 推定偏離 | 已知未修 | 引用口徑含keeper等，非段數 |
| 15 | T Transparency深挖 | 黑路徑段 我方225(104+104+17) vs 官方154(80+64+10) | SVG解析逐path | 推定偏離 | 已知未修 | 多71段，占總差97的73% |
| 16 | T Transparency深挖 | 藍路徑段 我方56 vs 官方37 | SVG解析 | 推定偏離 | 已知未修 | 多19 |
| 17 | T Transparency深挖 | 綠路徑段 我方39(22+17) vs 官方32(18+14) | SVG解析 | 推定偏離 | 已知未修 | 多7 |
| 18 | T Transparency深挖 | 最大黑環(6 subpath)104 vs 官方80 | SVG解析 | 推定偏離 | 已知未修 | 外環+洞 |
| 19 | T Transparency深挖 | 次黑環(2 subpath)104 vs 官方64 | SVG解析 | 推定偏離 | 已知未修 | 單環差最大+40 |
| 20 | T Transparency深挖 | detail0/1/2節點 audit18=344/320/372，本輪detail1重跑320 | CLI -O2 | 推定偏離 | 已知未修 | detail非單調，preset prior/lambda差 |
| 21 | T Transparency深挖 | type0 detail1=233、type2 detail1=189 (audit18矩陣) | audit18 CLI | 一致 | 盤點複核 | 顏色/路徑僅type1吻合，排除type選錯 |
| 22 | T Transparency深挖 | palette非根因：k4顏色逐值正確且argmin=num=4 | harness | 一致 | 盤點複核 | 差距在分割邊界/平滑/節點集合 |
| 23 | T Transparency深挖 | 拓撲非根因：path/subpath/fill全同 | SVG解析 | 一致 | 盤點複核 |  |
| 24 | T Transparency深挖 | stat_thresh type1 detail1=0.2 明文preset | presets.md | 一致 | 盤點複核 | 不調參擬合 |
| 25 | T Transparency深挖 | dense AA逐節點證據同audit18 W2 | dll.c L9594/L10074/L3644 | 一致 | 盤點複核 |  |
| 26 | T Transparency深挖 | alpha<16 label濾除使透明段不參與assemble | engine.cpp label建構 | 推定偏離 | 已知未修 | 原版全段參與，audit12明示偏離 |
| 27 | T Transparency深挖 | enforce尾段透明段不參與(min=0不觸發於logo_aa) | engine.cpp enforce尾段 | 一致 | 盤點複核 | Transparency minPixels=0 |
| 28 | T Transparency深挖 | GM crumb/pair/init/prior梯度未坐實項同audit18 | audit18結論 | 推定偏離 | 已知未修 | 無絕對證據不改 |
| 29 | T Transparency深挖 | palette slot k=2 rawScore=3.98499 colors=(0,0,0,0)(82,100,74,255) | harness findPalettes | 一致 | 盤點複核 | weights=895.2/1711 |
| 30 | T Transparency深挖 | palette slot k=2 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 31 | T Transparency深挖 | palette slot k=3 rawScore=3.63006 colors=(0,0,0,0)(0,0,0,255)(131,160,118,255) | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1315/465.2 |
| 32 | T Transparency深挖 | palette slot k=3 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 33 | T Transparency深挖 | palette slot k=4 rawScore=0.574038 colors=(0,0,0,0)(0,0,0,255)(156,202,21,255)(106,117,215,255) | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1317/223.9/239.5 |
| 34 | T Transparency深挖 | palette slot k=4 score標記=0(選中) | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 35 | T Transparency深挖 | palette slot k=5 rawScore=0.94197 colors=k4+(55,65,62,255) | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1206/204.9/199.8/169.9 |
| 36 | T Transparency深挖 | palette slot k=5 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 37 | T Transparency深挖 | palette slot k=6 rawScore=1.02405 colors=k4+(52,58,106,255)(81,105,11,255) | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1221/180.3/185.7/110.8/82.64 |
| 38 | T Transparency深挖 | palette slot k=6 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 39 | T Transparency深挖 | palette slot k=7 rawScore=1.17387 colors=含重複(0,0,0,0)權重0 | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1219/187.1/182.6/110.5/81.66/0 |
| 40 | T Transparency深挖 | palette slot k=7 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 41 | T Transparency深挖 | palette slot k=8 rawScore=1.46601 colors=含重複(0,0,0,0)權重0 | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1187/168.6/172.3/93.57/99.08/59.77/0 |
| 42 | T Transparency深挖 | palette slot k=8 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 43 | T Transparency深挖 | palette slot k=9 rawScore=1.68224 colors=含重複(0,0,0,0)權重0 | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1150/154/175.8/91.8/46.67/50.93/110.9/0 |
| 44 | T Transparency深挖 | palette slot k=9 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 45 | T Transparency深挖 | palette slot k=10 rawScore=1.83902 colors=含重複(0,0,0,0)權重0 | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1144/165.6/151.5/83.67/0/70.51/54.69/60.8/50.11 |
| 46 | T Transparency深挖 | palette slot k=10 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 47 | T Transparency深挖 | palette slot k=11 rawScore=1.96734 colors=含重複(0,0,0,0)權重0 | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1163/153.2/149.7/49.04/57.84/64.27/0/55.11/38.85/49.93 |
| 48 | T Transparency深挖 | palette slot k=11 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 49 | T Transparency深挖 | palette slot k=12 rawScore=2.1557 colors=含重複(0,0,0,0)權重0 | harness findPalettes | 一致 | 盤點複核 | weights=825.5/1152/154/142.7/80.51/43.2/12.71/36.16/52.06/51.77/0/55.31 |
| 50 | T Transparency深挖 | palette slot k=12 score標記=1 | harness | 一致 | 盤點複核 | (2,12)標記覆寫證據 |
| 51 | T Transparency深挖 | alpha bin [0,0] 像素=29190 | PIL實測 | 一致 | 盤點複核 |  |
| 52 | T Transparency深挖 | alpha bin [1,15] 像素=232 | PIL實測 | 一致 | 盤點複核 |  |
| 53 | T Transparency深挖 | alpha bin [16,63] 像素=385 | PIL實測 | 一致 | 盤點複核 |  |
| 54 | T Transparency深挖 | alpha bin [64,127] 像素=394 | PIL實測 | 一致 | 盤點複核 |  |
| 55 | T Transparency深挖 | alpha bin [128,191] 像素=403 | PIL實測 | 一致 | 盤點複核 |  |
| 56 | T Transparency深挖 | alpha bin [192,254] 像素=2037 | PIL實測 | 一致 | 盤點複核 |  |
| 57 | T Transparency深挖 | alpha bin [255,255] 像素=29859 | PIL實測 | 一致 | 盤點複核 |  |
| 58 | T Transparency深挖 | 透明像素RGB全255=29190 | PIL實測 | 一致 | 盤點複核 |  |
| 59 | T Transparency深挖 | 半透明像素RGB全0(黑邊)=3451 | PIL實測 | 一致 | 盤點複核 |  |
| 60 | T Transparency深挖 | 半透明非黑RGB=0 | PIL實測 | 一致 | 盤點複核 |  |
| 61 | T Transparency深挖 | 黑環A subpath=6(雙方同) C段 104 vs 官方80 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 62 | T Transparency深挖 | 黑環B subpath=2(雙方同) C段 104 vs 官方64 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 63 | T Transparency深挖 | 黑環C subpath=2(雙方同) C段 17 vs 官方10 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 64 | T Transparency深挖 | 藍 subpath=2(雙方同) C段 56 vs 官方37 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 65 | T Transparency深挖 | 綠A subpath=1(雙方同) C段 22 vs 官方18 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 66 | T Transparency深挖 | 綠B subpath=1(雙方同) C段 17 vs 官方14 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 67 | A advanced/flatten修正 | populate stage3/4 aa-cont=settings+48選表 | dll.c L89359-89363 | 一致 | audit19已修 | audit5坐實，本輪原文複核 |
| 68 | A advanced/flatten修正 | 同迴圈 measurement=aa?1:0 prior_type=3 | dll.c L89366-89383 | 一致 | audit19已修 | 既有實作 |
| 69 | A advanced/flatten修正 | 同迴圈 do_puncture_corners[ph]=0 (+7728) | dll.c L89395 | 一致 | audit19已修 | audit19補：先前漏覆寫 |
| 70 | A advanced/flatten修正 | 同迴圈 is_enabled[ph]=1 (+7740) | dll.c L89396 | 一致 | audit19已修 | audit19補：photo advanced原僅phase0 |
| 71 | A advanced/flatten修正 | det-c=settings+40非0 -> puncture[1]=1 (+7732) | dll.c L89398-89399 | 一致 | audit19已修 | audit19補 Settings.detectSharpCorners |
| 72 | A advanced/flatten修正 | det-c=0 -> is_enabled[1]=0 (+7744 phase1) | dll.c L89400-89401 | 一致 | audit19已修 | audit19補；非phase2 |
| 73 | A advanced/flatten修正 | curve=settings+44，v44=12-curve | dll.c L89402 | 一致 | audit19已修 | audit19補 Settings.curveComplexity |
| 74 | A advanced/flatten修正 | stat_thresh_initial=(float)((v44+1)*0.0001) +9456 | dll.c L89403-89404 | 一致 | audit19已修 | audit19補 |
| 75 | A advanced/flatten修正 | stat_thresh_final=(float)(exp(v44*0.4816652151407306)*0.1) +9464 | dll.c L89405-89409 | 一致 | audit19已修 | audit19補；exp後乘0.1再float |
| 76 | A advanced/flatten修正 | aa-cont寫Shared::is_anti_aliased +900=v34 | dll.c L89408 | 一致 | audit19已修 | audit19補 ep.antiAliased=aa（stage3/4副本） |
| 77 | A advanced/flatten修正 | fitChain改傳stSmooth而非st | engine.cpp assembleFromLabels | 一致 | audit19已修 | basic stSmooth==st不變；advanced stage4同populate |
| 78 | A advanced/flatten修正 | smooth endOfIteration閘門隨aa-cont | engine.cpp smoothAllChains stSmooth | 一致 | audit19已修 | 先前用preset aa |
| 79 | A advanced/flatten修正 | fit dense/抽稀隨aa-cont | engine.cpp fitChain !antiAliased抽稀 | 一致 | audit19已修 | audit18#28已修 |
| 80 | A advanced/flatten修正 | GUI sharp勾選寫detectSharpCorners | main_win32.cpp readSettings | 一致 | audit19已修 | cornerDeg保留產品欄 |
| 81 | A advanced/flatten修正 | GUI nodes滑桿寫curveComplexity，移除pow2 thresh映射 | main_win32.cpp readSettings | 一致 | audit19已修 | 舊映射方向相反：值↑門檻↑ |
| 82 | A advanced/flatten修正 | CLI --sharp/--curve新增(設advanced) | main_cli.cpp | 一致 | audit19已修 | 驗證用 |
| 83 | A advanced/flatten修正 | curveComplexity sanitize clamp1..12 | engine.cpp sanitizeSettings | 一致 | audit19已修 | API防護明示偏離，DLL不clamp |
| 84 | A advanced/flatten修正 | flattenAlpha改coreWorkImage(premultiply+float合成) | engine.cpp flattenAlpha | 一致 | audit19已修 | audit19修：先前straight+lround |
| 85 | A advanced/flatten修正 | flatten mode0原圖不變、mode>2原圖 | harness | 一致 | audit19已修 | mode1白/mode2自訂 |
| 86 | A advanced/flatten修正 | flatten (200,100,50,128)白底=(227,177,152,255) | harness實跑 | 一致 | audit19已修 |  |
| 87 | A advanced/flatten修正 | flatten (255,255,255,0)白底=(255,255,255,255) 紅底=(255,0,0,255) | harness實跑 | 一致 | audit19已修 | premultiply後(0,0,0,0)合成 |
| 88 | A advanced/flatten修正 | flatten舊公式差異例 c=1,a=1,bg=128 舊128新127 | python全域枚舉 | 一致 | audit19已修 | 95346組(c,a,bg in{0,128,255})差1 |
| 89 | A advanced/flatten修正 | advanced Transparency smooth6/aa1/sharp1/curve6節點=243 | CLI實跑 | 一致 | audit19已修 | basic320 |
| 90 | A advanced/flatten修正 | advanced aa0節點=211(抽稀+非AA表) | CLI實跑 | 一致 | audit19已修 | aa-cont連動生效 |
| 91 | A advanced/flatten修正 | advanced sharp0節點=253(phase1停用) | CLI實跑 | 一致 | audit19已修 | det-c連動生效 |
| 92 | A advanced/flatten修正 | advanced curve12節點=364(thresh0.1) | CLI實跑 | 一致 | audit19已修 | curve↑節點↑方向正確 |
| 93 | A advanced/flatten修正 | advanced curve1節點=194(thresh20) | CLI實跑 | 一致 | audit19已修 |  |
| 94 | A advanced/flatten修正 | basic Transparency節點仍320、Small仍133 | CLI -O2重跑 | 一致 | audit19已修 | 修正不影響basic |
| 95 | A advanced/flatten修正 | curve=1 stat_initial=0.0012 stat_final=20 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 96 | A advanced/flatten修正 | curve=2 stat_initial=0.0011 stat_final=12.3551 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 97 | A advanced/flatten修正 | curve=3 stat_initial=0.001 stat_final=7.6324 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 98 | A advanced/flatten修正 | curve=4 stat_initial=0.0009 stat_final=4.71494 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 99 | A advanced/flatten修正 | curve=5 stat_initial=0.0008 stat_final=2.91267 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 100 | A advanced/flatten修正 | curve=6 stat_initial=0.0007 stat_final=1.79932 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 101 | A advanced/flatten修正 | curve=7 stat_initial=0.0006 stat_final=1.11153 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 102 | A advanced/flatten修正 | curve=8 stat_initial=0.0005 stat_final=0.686654 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 103 | A advanced/flatten修正 | curve=9 stat_initial=0.0004 stat_final=0.424183 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 104 | A advanced/flatten修正 | curve=10 stat_initial=0.0003 stat_final=0.262041 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 105 | A advanced/flatten修正 | curve=11 stat_initial=0.0002 stat_final=0.161877 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 106 | A advanced/flatten修正 | curve=12 stat_initial=0.0001 stat_final=0.1 | dll.c L89402-89409公式計算 | 一致 | audit19已修 |  |
| 107 | A advanced/flatten修正 | smooth s=1 aa=0 prior=[0.05000000074505806, 0.009999999776482582, 0.44999998807907104] length=[0.5, 0.5, 0.5] | audit5八表公式複算 | 一致 | 盤點複核 |  |
| 108 | A advanced/flatten修正 | smooth s=1 aa=1 prior=[0.05000000074505806, 0.009999999776482582, 0.44999998807907104] length=[0.25, 0.05000000074505806, 0.004999999888241291] | audit5八表公式複算 | 一致 | 盤點複核 |  |
| 109 | A advanced/flatten修正 | smooth s=6 aa=0 prior=[0.7615957856178284, 0.31656885147094727, 2.5247621536254883] length=[3.6644678115844727, 3.6644678115844727, 3.6644678115844727] | audit5八表公式複算 | 一致 | 盤點複核 |  |
| 110 | A advanced/flatten修正 | smooth s=6 aa=1 prior=[0.5557669401168823, 0.2310129702091217, 1.842419981956482] length=[1.3370544910430908, 0.19514043629169464, 0.05557669699192047] | audit5八表公式複算 | 一致 | 盤點複核 |  |
| 111 | A advanced/flatten修正 | smooth s=12 aa=0 prior=[20.0, 20.0, 20.0] length=[40.0, 40.0, 40.0] | audit5八表公式複算 | 一致 | 盤點複核 |  |
| 112 | A advanced/flatten修正 | smooth s=12 aa=1 prior=[10.0, 10.0, 10.0] length=[10.0, 1.0, 1.0] | audit5八表公式複算 | 一致 | 盤點複核 |  |
| 113 | U audit18未修正複核 | audit18#2 Blending detail1 節點=397（官方引用381，官方SVG段334） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色/路徑與官方一致 |
| 114 | U audit18未修正複核 | audit18#3 Transparency detail1 節點=320（官方引用253，官方SVG段223） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色4路徑6 |
| 115 | U audit18未修正複核 | audit18#4 Without detail1 節點=245（官方引用280，官方SVG段248） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色/路徑與官方一致 |
| 116 | U audit18未修正複核 | audit18#9 dense前(thin4) detail1 節點 Small221/Blending353/Transparency330/Without245 | audit17 CLI | 推定偏離 | 已知未修 | audit17移除抽稀後133/397/320/245 |
| 117 | U audit18未修正複核 | audit18#10 Blending dense變差 +44節點(+12.5%)，Small改善-88，Transparency改善-10，Without不變 | audit17 vs 本輪CLI | 推定偏離 | 已知未修 | 本輪重點 |
| 118 | U audit18未修正複核 | audit18#28 advanced useContourAa僅改measurementTypes/prior/len，不改ep.antiAliased | dll.c L89408 +900=v34 | 一致 | audit19已修 | aa-cont連動antiAliased+fitChain stSmooth |
| 119 | U audit18未修正複核 | audit18#42 dense frag Blending204 vs thin4 182(+22)，Small69 vs113(-44) | 複刻 | 推定偏離 | 已知未修 | 大環dense SSE累積、小環sagitta阻斷，交叉現象 |
| 120 | U audit18未修正複核 | audit18#80 Blending blocked metric近[.2,.4)=19對、[.4,1)=28對 | A18_DIAG彙總 | 推定偏離 | 已知未修 | 門檻懸崖附近，小偏差放大 |
| 121 | U audit18未修正複核 | audit18#84 /二階差/中位 Small0.0007/Blending0.0085/Trans0.0098/Without0.0184 | dump量測 | 推定偏離 | 已知未修 | Blending高頻成分高於Small大環 |
| 122 | U audit18未修正複核 | audit18#88 結論:Blending上升為證據正確dense在目前上游輪廓下的必然結果，非dense實作錯誤 | 本輪全部消融 | 推定偏離 | 已知未修 | 差距在上游GM/init/prior/節點集合，未坐實不改 |
| 123 | U audit18未修正複核 | audit18#119 span1 frag無type1節點不建curve | dll.c L6655推論 | 推定偏離 | 已知未修 | 我方chain未切段/span1以cubic輸出 |
| 124 | U audit18未修正複核 | audit18#135 puncture type3使segmentContours切段 | dll.c L7709推論 | 推定偏離 | 已知未修 | 我方chain未切段/span1以cubic輸出 |
| 125 | U audit18未修正複核 | audit18#144 initializeNodePosition 2x2 WeightsFinder權重 | dll.c L14160 | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 126 | U audit18未修正複核 | audit18#148 GM逐region外環投放crumb | residual-gm-air | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 127 | U audit18未修正複核 | audit18#149 GM pair配對other=next同region否則self | audit16 W1 | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 128 | U audit18未修正複核 | audit18#273 Exporter::Exporter | dll.c L34777 命中行[299, 34369, 34777] | 一致 | 盤點複核 | writer函式群對應，ctor無行為輸出；audit18「無同名」不構成行為缺口 |
| 129 | U audit18未修正複核 | audit18#274 Exporter::~Exporter | dll.c L34813 命中行[300, 31668, 34813] | 一致 | 盤點複核 | RAII對應；audit18「無同名」不構成行為缺口 |
| 130 | U audit18未修正複核 | audit18#276 Exporter::setupExporter | dll.c L34961 命中行[302, 34961, 88264] | 一致 | 盤點複核 | WriterOptions對應；audit18「無同名」不構成行為缺口 |
| 131 | U audit18未修正複核 | audit18#278 Exporter::memoryUsed | dll.c L34978 命中行[304, 34978] | 一致 | 盤點複核 | 無呼叫者，記憶體統計非行為；audit18「無同名」不構成行為缺口 |
| 132 | U audit18未修正複核 | audit18#279 Exporter::writeLineOrCurve | dll.c L35016 命中行[305, 35016, 35782, 35890] | 一致 | 盤點複核 | toSvg/toEps段輸出對應；audit18「無同名」不構成行為缺口 |
| 133 | U audit18未修正複核 | audit18#280 Exporter::groupRegionsByColor | dll.c L35185 命中行[306, 35185, 35682, 37932] | 一致 | 盤點複核 | buildGroups對應；audit18「無同名」不構成行為缺口 |
| 134 | U audit18未修正複核 | audit18#282 Exporter::writeEPS | dll.c L35934 命中行[308, 35934, 36915, 37955] | 一致 | 盤點複核 | toEps對應；audit18「無同名」不構成行為缺口 |
| 135 | U audit18未修正複核 | audit18#283 Exporter::writeSVG | dll.c L36081 命中行[309, 36081, 36839, 37987] | 一致 | 盤點複核 | toSvg對應；audit18「無同名」不構成行為缺口 |
| 136 | U audit18未修正複核 | audit18#285 Exporter::writeAI | dll.c L36354 命中行[311, 36354, 36922] | 一致 | 盤點複核 | toAi對應；audit18「無同名」不構成行為缺口 |
| 137 | U audit18未修正複核 | audit18#286 Exporter::writePDF | dll.c L36502 命中行[312, 36502, 36798, 38024] | 一致 | 盤點複核 | toPdf對應；audit18「無同名」不構成行為缺口 |
| 138 | U audit18未修正複核 | audit18#287 Exporter::writeVectorFileW | dll.c L36650 命中行[313, 36650, 88273] | 一致 | 盤點複核 | CLI/GUI格式分派對應；audit18「無同名」不構成行為缺口 |
| 139 | U audit18未修正複核 | audit18#288 Exporter::generateCompoundCurves | dll.c L36957 命中行[314, 36957, 37924, 91419] | 一致 | 盤點複核 | cake compound buildGroups對應；audit18「無同名」不構成行為缺口 |
| 140 | U audit18未修正複核 | audit18#365 ParameterClassifier::dumpEdge | dll.c L54762 命中行[456, 54762, 54826] | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者，debug；audit18「無同名」不構成行為缺口 |
| 141 | U audit18未修正複核 | audit18#366 ParameterClassifier::computeEdgeProfileFeature | dll.c L54882 命中行[457, 54882, 58950] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 142 | U audit18未修正複核 | audit18#367 ParameterClassifier::computeFeatureCorrelation | dll.c L55043 命中行[458, 55043, 55235, 55338] | 一致 | 盤點複核 | 呼叫者僅correlateFeatureBases(無呼叫者)內，訓練死路徑；audit18「無同名」不構成行為缺口 |
| 143 | U audit18未修正複核 | audit18#368 ParameterClassifier::correlateFeatureBases | dll.c L55075 命中行[459, 55075] | 一致 | 盤點複核 | 無呼叫者，訓練死路徑；audit18「無同名」不構成行為缺口 |
| 144 | U audit18未修正複核 | audit18#369 ParameterClassifier::computeTestCorrelation | dll.c L55373 命中行[460, 55373] | 一致 | 盤點複核 | 無呼叫者，訓練死路徑；audit18「無同名」不構成行為缺口 |
| 145 | U audit18未修正複核 | audit18#370 ParameterClassifier::memoryUsed | dll.c L55404 命中行[461, 55404] | 一致 | 盤點複核 | 無呼叫者；audit18「無同名」不構成行為缺口 |
| 146 | U audit18未修正複核 | audit18#371 ParameterClassifier::correlateBases | dll.c L55410 命中行[462, 55410, 55777] | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者；audit18「無同名」不構成行為缺口 |
| 147 | U audit18未修正複核 | audit18#372 ParameterClassifier::extractStripes | dll.c L55866 命中行[463, 55866, 56013] | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者；audit18「無同名」不構成行為缺口 |
| 148 | U audit18未修正複核 | audit18#373 ParameterClassifier::writeClassification | dll.c L56313 命中行[465, 56313, 56463] | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者，debug輸出；audit18「無同名」不構成行為缺口 |
| 149 | U audit18未修正複核 | audit18#375 ParameterClassifier::ParameterClassifier | dll.c L59115 命中行[469, 34354, 59115] | 一致 | 盤點複核 | ctor對應；audit18「無同名」不構成行為缺口 |
| 150 | U audit18未修正複核 | audit18#394 PixelSegmentation::updateMaxId | dll.c L63682 命中行[565, 63682, 68617, 70412, 70524, 70846, 73299] | 一致 | 盤點複核 | renumber/maxId維護對應；audit18「無同名」不構成行為缺口 |
| 151 | U audit18未修正複核 | audit18#410 PixelSegmentation::memoryUsed | dll.c L65200 命中行[516, 524, 563, 65200, 65731, 65767, 68576, 68584] | 一致 | 盤點複核 | 記憶體統計非行為；audit18「無同名」不構成行為缺口 |
| 152 | U audit18未修正複核 | audit18#411 SubPixelSegmentation::memoryUsed | dll.c L65731 命中行[524, 65731, 65767, 68584] | 一致 | 盤點複核 | 記憶體統計非行為；audit18「無同名」不構成行為缺口 |
| 153 | U audit18未修正複核 | audit18#412 PixelSegmentation::PixelSegmentation | dll.c L65915 命中行[527, 34345, 65915] | 一致 | 盤點複核 | SegMap建構對應；audit18「無同名」不構成行為缺口 |
| 154 | U audit18未修正複核 | audit18#413 PixelSegmentation::~PixelSegmentation | dll.c L65933 命中行[528, 31739, 65933] | 一致 | 盤點複核 | RAII對應；audit18「無同名」不構成行為缺口 |
| 155 | U audit18未修正複核 | audit18#416 PixelSegmentation::segmentOf | dll.c L66036 命中行[531, 66036] | 一致 | 盤點複核 | id[]直查對應；audit18「無同名」不構成行為缺口 |
| 156 | U audit18未修正複核 | audit18#417 PixelSegmentation::isUsingPaletteIndices | dll.c L66047 命中行[532, 66047, 84602, 85878] | 一致 | 盤點複核 | paletteMode/paletteIndex>=0對應；audit18「無同名」不構成行為缺口 |
| 157 | U audit18未修正複核 | audit18#420 PixelSegmentation::assignPaletteIndicesFromMap | dll.c L66144 命中行[535, 66144, 77822] | 一致 | 盤點複核 | paletteIndex=i恆等賦值，generate/snap對應；audit18「無同名」不構成行為缺口 |
| 158 | U audit18未修正複核 | audit18#423 SubPixelSegmentation::SubPixelSegmentation | dll.c L66355 命中行[538, 34346, 66355] | 一致 | 盤點複核 | SegMap建構對應；audit18「無同名」不構成行為缺口 |
| 159 | U audit18未修正複核 | audit18#426 SubPixelSegmentation::computeInteriorCost | dll.c L66463 命中行[541, 66463, 66590, 66657, 67895, 68344, 68539, 78864, 79582, 81397, 85914] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 160 | U audit18未修正複核 | audit18#428 SubPixelSegmentation::computeSegmentCostColorF | dll.c L66611 命中行[543, 66611] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 161 | U audit18未修正複核 | audit18#430 SubPixelSegmentation::dumpColors | dll.c L67582 命中行[549, 67582] | 一致 | 盤點複核 | 無呼叫者，debug；audit18「無同名」不構成行為缺口 |
| 162 | U audit18未修正複核 | audit18#432 SubPixelSegmentation::~SubPixelSegmentation | dll.c L68676 命中行[566, 31738, 68676] | 一致 | 盤點複核 | RAII對應；audit18「無同名」不構成行為缺口 |
| 163 | U audit18未修正複核 | audit18#434 SubPixelSegmentation::computePixelAntiAliasingSwapCostInDirection | dll.c L68744 命中行[568, 68744, 68896, 68909, 68924, 68939] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 164 | U audit18未修正複核 | audit18#438 PixelSegmentation::dump | dll.c L69435 命中行[549, 573, 574, 67582, 69435, 69488, 69539] | 一致 | 盤點複核 | debug輸出，產品不呼叫；audit18「無同名」不構成行為缺口 |
| 165 | U audit18未修正複核 | audit18#439 PixelSegmentation::divideAndConquer | dll.c L69573 命中行[575, 69573, 70182] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 166 | U audit18未修正複核 | audit18#440 PixelSegmentation::applySegMods | dll.c L69843 命中行[576, 69843, 73309] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 167 | U audit18未修正複核 | audit18#443 PixelSegmentation::writeSegmentationImage | dll.c L72982 命中行[586, 72982, 73106, 73318] | 一致 | 盤點複核 | exportSegmentation debug圖，a14閘門；audit18「無同名」不構成行為缺口 |
| 168 | U audit18未修正複核 | audit18#444 PixelSegmentation::exportSegmentation | dll.c L73090 命中行[587, 73090, 77892] | 一致 | 盤點複核 | 寫segmentation.png，a14閘門debug；audit18「無同名」不構成行為缺口 |
| 169 | U audit18未修正複核 | audit18#445 PixelSegmentation::importSegmentation | dll.c L73114 命中行[588, 69994, 70037, 70115, 70173, 73114, 75179, 77477] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 170 | U audit18未修正複核 | audit18#527 ParameterClassifier::~ParameterClassifier | dll.c L107505 命中行[1065, 107505] | 一致 | 盤點複核 | dtor對應；audit18「無同名」不構成行為缺口 |
| 171 | U audit18未修正複核 | audit18#528 PixelSegmentation::getPixelSegment | dll.c L116700 命中行[1187, 1189, 1486, 1499, 116700, 116739] | 一致 | 盤點複核 | id[]直查對應；audit18「無同名」不構成行為缺口 |
| 172 | U audit18未修正複核 | audit18#529 SubPixelSegmentation::getPixelSegment | dll.c L116739 命中行[1189, 1499, 116739] | 一致 | 盤點複核 | id[]直查對應；audit18「無同名」不構成行為缺口 |
| 173 | U audit18未修正複核 | audit18#530 SubPixelSegmentation::getSubPixelSegment | dll.c L116772 命中行[1190, 116772] | 一致 | 盤點複核 | id[]直查對應；audit18「無同名」不構成行為缺口 |
| 174 | X 新域合成/ASAN/writer | all_trans 16x16 svg ASAN exit0 路徑0節點0 bytes252 | ASAN CLI | 一致 | 盤點複核 |  |
| 175 | X 新域合成/ASAN/writer | all_trans eps/pdf/ai/dxf exit0 bytes135/745/1694/14081 | ASAN CLI | 一致 | 盤點複核 |  |
| 176 | X 新域合成/ASAN/writer | all_white 16x16 svg ASAN 路徑1節點5 bytes509 | ASAN CLI | 一致 | 盤點複核 |  |
| 177 | X 新域合成/ASAN/writer | all_white eps/pdf/ai/dxf bytes421/963/1924/15649 | ASAN CLI | 一致 | 盤點複核 |  |
| 178 | X 新域合成/ASAN/writer | alpha_grad 32x32 svg ASAN 調色盤3路徑3節點20 bytes1248 | ASAN CLI | 一致 | 盤點複核 |  |
| 179 | X 新域合成/ASAN/writer | alpha_grad eps/pdf/ai bytes896/1777/2323 | ASAN CLI | 一致 | 盤點複核 |  |
| 180 | X 新域合成/ASAN/writer | circle_alpha 32x32 svg ASAN 路徑1節點5 bytes518 sanitizer0 | ASAN CLI | 一致 | 盤點複核 |  |
| 181 | X 新域合成/ASAN/writer | gradient 32x32 svg ASAN 調色盤17路徑17節點168 bytes7761 sanitizer0 | ASAN CLI | 一致 | 盤點複核 |  |
| 182 | X 新域合成/ASAN/writer | one_opaque 1x1 svg ASAN 路徑1節點4 bytes461 sanitizer0 | ASAN CLI | 一致 | 盤點複核 |  |
| 183 | X 新域合成/ASAN/writer | one_trans 1x1 svg ASAN 路徑0節點0 bytes248 sanitizer0 | ASAN CLI | 一致 | 盤點複核 |  |
| 184 | X 新域合成/ASAN/writer | two_checker 2x2 svg ASAN 路徑4節點16 bytes1048 sanitizer0 | ASAN CLI | 一致 | 盤點複核 |  |
| 185 | X 新域合成/ASAN/writer | circle_alpha eps/pdf/ai/dxf exit0 bytes429/971/1932/34389 | CLI -O2 | 一致 | 盤點複核 |  |
| 186 | X 新域合成/ASAN/writer | Transparency ASAN/UBSAN detail1 exit0 sanitizer0 節點320與-O2同 | ASAN CLI | 一致 | 盤點複核 |  |
| 187 | X 新域合成/ASAN/writer | Blending basic重跑 節點397 調色盤6路徑13 | CLI -O2 | 一致 | 盤點複核 |  |
| 188 | X 新域合成/ASAN/writer | Without basic重跑 節點245 調色盤2路徑8 | CLI -O2 | 一致 | 盤點複核 |  |
| 189 | X 新域合成/ASAN/writer | Small basic重跑 節點133 調色盤2路徑8 | CLI -O2 | 一致 | 盤點複核 |  |
| 190 | X 新域合成/ASAN/writer | Transparency basic重跑 節點320 調色盤4路徑6 | CLI -O2 | 一致 | 盤點複核 |  |
| 191 | E DLL核心函式 | BezierFitter::BezierFitter | dll.c L2131 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 192 | E DLL核心函式 | BezierFitter::~BezierFitter | dll.c L2147 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 193 | E DLL核心函式 | BezierFitter::initialize | dll.c L2155 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 194 | E DLL核心函式 | BezierFitter::buildCurveReferenceArrays | dll.c L2270 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 195 | E DLL核心函式 | BezierFitter::followContour | dll.c L3514 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 196 | E DLL核心函式 | BezierFitter::initializeFragments | dll.c L3644 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 197 | E DLL核心函式 | BezierFitter::memoryUsed | dll.c L4114 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 198 | E DLL核心函式 | BezierFitter::getStateVariable | dll.c L4158 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 199 | E DLL核心函式 | BezierFitter::setStateVariable | dll.c L4281 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 200 | E DLL核心函式 | VectorImage::isBezierWithFreeVariables | dll.c L5723 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 201 | E DLL核心函式 | BezierFitter::findNumericalGradient | dll.c L5826 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 202 | E DLL核心函式 | BezierFitter::findHessianAndGradient | dll.c L6021 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 203 | E DLL核心函式 | BezierFitter::fitBezierCurves | dll.c L6655 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 204 | E DLL核心函式 | BezierFitter::computeSelfCost | dll.c L6922 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 205 | E DLL核心函式 | BezierFitter::computeDislikeOf | dll.c L6955 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 206 | E DLL核心函式 | BezierFitter::computeMergeMetric | dll.c L7072 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 207 | E DLL核心函式 | BezierFitter::fitBezierCurve | dll.c L7153 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 208 | E DLL核心函式 | BezierFitter::considerMergeAndSwap | dll.c L7163 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 209 | E DLL核心函式 | BezierFitter::mergeAndSwapLoop | dll.c L7292 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 210 | E DLL核心函式 | BezierFitter::selectKeepers | dll.c L7404 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 211 | E DLL核心函式 | BezierFitter::segmentContours | dll.c L7709 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 212 | E DLL核心函式 | BezierFitter::execute | dll.c L7937 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 213 | E DLL核心函式 | BoundaryTracer::~BoundaryTracer | dll.c L8000 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 214 | E DLL核心函式 | BoundaryTracer::finalize | dll.c L8019 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 215 | E DLL核心函式 | BoundaryTracer::patternMatch | dll.c L8039 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 216 | E DLL核心函式 | BoundaryTracer::memoryUsed | dll.c L8081 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 217 | E DLL核心函式 | BoundaryTracer::BoundaryTracer | dll.c L8088 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 218 | E DLL核心函式 | BoundaryTracer::traceBoundary | dll.c L8424 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 219 | E DLL核心函式 | BoundaryTracer::enumerateBoundaryNodes | dll.c L9594 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 220 | E DLL核心函式 | BoundaryTracer::removeRedundantNodes | dll.c L10074 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 221 | E DLL核心函式 | BoundaryTracer::execute | dll.c L11310 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 222 | E DLL核心函式 | ContourSmoother::size | dll.c L12281 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 223 | E DLL核心函式 | ContourSmoother::afterMove | dll.c L12287 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 224 | E DLL核心函式 | ContourSmoother::afterCGReset | dll.c L12297 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 225 | E DLL核心函式 | ContourSmoother::findSqrtPriorGradient | dll.c L12307 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 226 | E DLL核心函式 | ContourSmoother::findSqrtPriorPotential | dll.c L12345 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 227 | E DLL核心函式 | ContourSmoother::endOfIteration | dll.c L12386 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 228 | E DLL核心函式 | GenerativeModel::checkFlaggedRegionsForInversions | dll.c L12427 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 229 | E DLL核心函式 | ContourSmoother::findQuadraticPriorPotential | dll.c L12473 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 230 | E DLL核心函式 | ContourSmoother::findQuadraticPriorGradient | dll.c L12560 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 231 | E DLL核心函式 | ContourSmoother::findAngularPriorPotential | dll.c L12674 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 232 | E DLL核心函式 | ContourSmoother::findAngularPriorGradient | dll.c L12807 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 233 | E DLL核心函式 | ContourSmoother::getGradientPointers | dll.c L13007 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 234 | E DLL核心函式 | ContourSmoother::getStatePointers | dll.c L13084 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 235 | E DLL核心函式 | ContourSmoother::getSearchDirectionPointers | dll.c L13124 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 236 | E DLL核心函式 | ContourSmoother::ContourSmoother | dll.c L13873 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 237 | E DLL核心函式 | ContourSmoother::~ContourSmoother | dll.c L14031 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 238 | E DLL核心函式 | ContourSmoother::dumpSettings | dll.c L14073 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 239 | E DLL核心函式 | ContourSmoother::initializeConjugateGradientData | dll.c L14082 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 240 | E DLL核心函式 | ContourSmoother::initializeLineSearchData | dll.c L14108 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 241 | E DLL核心函式 | ContourSmoother::restore | dll.c L14128 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 242 | E DLL核心函式 | ContourSmoother::initializeNodePosition | dll.c L14160 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 243 | E DLL核心函式 | ContourSmoother::initializeNodePositions | dll.c L14577 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 244 | E DLL核心函式 | ContourSmoother::initialize | dll.c L14716 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 245 | E DLL核心函式 | ContourSmoother::isProbablyPuncturedNodeOld | dll.c L14783 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 246 | E DLL核心函式 | ContourSmoother::punctureCorners | dll.c L14794 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 247 | E DLL核心函式 | ContourSmoother::executeCurrentPhase | dll.c L15640 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 248 | E DLL核心函式 | Optimizer::doCG | dll.c L15757 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 249 | E DLL核心函式 | ContourSmoother::execute | dll.c L15827 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 250 | E DLL核心函式 | ContourSmoother::memoryUsed | dll.c L15912 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 251 | E DLL核心函式 | ContourSmoother::findGradient | dll.c L15918 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 252 | E DLL核心函式 | VectorImage::VectorImage | dll.c L20673 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 253 | E DLL核心函式 | VectorImage::~VectorImage | dll.c L20695 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 254 | E DLL核心函式 | VectorImage::clear | dll.c L20785 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 255 | E DLL核心函式 | VectorImage::findIntersection | dll.c L20864 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 256 | E DLL核心函式 | VectorImage::decrementNodeCounts | dll.c L20919 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 257 | E DLL核心函式 | VectorImage::clearNodeFlags | dll.c L20946 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 258 | E DLL核心函式 | VectorImage::setNodeInversionState | dll.c L20975 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 259 | E DLL核心函式 | VectorImage::isPointOnLineSegment | dll.c L20996 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 260 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSign | dll.c L21037 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 261 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSignOnUnitCircle | dll.c L21178 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 262 | E DLL核心函式 | VectorImage::findRayIntersectionCrossProductSign | dll.c L21285 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 263 | E DLL核心函式 | VectorImage::freeKdTree | dll.c L21350 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 264 | E DLL核心函式 | VectorImage::setNodesSize | dll.c L21371 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 265 | E DLL核心函式 | VectorImage::initializeEdgeNodeCounts | dll.c L21437 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 266 | E DLL核心函式 | VectorImage::clampMarginNodes | dll.c L21457 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 267 | E DLL核心函式 | VectorImage::isIntersection | dll.c L21496 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 268 | E DLL核心函式 | VectorImage::memoryUsed | dll.c L21541 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 269 | E DLL核心函式 | VectorImage::getNodeIndex | dll.c L23501 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 270 | E DLL核心函式 | VectorImage::buildKdTree | dll.c L23510 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 271 | E DLL核心函式 | VectorImage::getBezierPointDa | dll.c L23732 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 272 | E DLL核心函式 | VectorImage::getStateOffset | dll.c L23979 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 273 | E DLL核心函式 | VectorImage::getStartTangentDaFa | dll.c L24033 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 274 | E DLL核心函式 | VectorImage::getEndTangentDaFa | dll.c L24085 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 275 | E DLL核心函式 | VectorImage::getNode | dll.c L24137 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 276 | E DLL核心函式 | VectorImage::isInsideRegion | dll.c L24150 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 277 | E DLL核心函式 | VectorImage::updateArea | dll.c L24211 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 278 | E DLL核心函式 | VectorImage::clampEdgeNodes | dll.c L24257 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 279 | E DLL核心函式 | VectorImage::getNodeIJ | dll.c L24357 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 280 | E DLL核心函式 | VectorImage::getMovedVector | dll.c L24372 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 281 | E DLL核心函式 | VectorImage::computeInsideNormal | dll.c L24389 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 282 | E DLL核心函式 | VectorImage::initializeMarginNodes | dll.c L24497 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 283 | E DLL核心函式 | VectorImage::setInitialNodePositionAndType | dll.c L24617 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 284 | E DLL核心函式 | VectorImage::resetNodePositionsAndFlags | dll.c L24656 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 285 | E DLL核心函式 | VectorImage::computeBaseSignOffset | dll.c L24769 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 286 | E DLL核心函式 | VectorImage::updateBaseSignOffset | dll.c L24969 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 287 | E DLL核心函式 | VectorImage::flagInversionNodesForRegion | dll.c L24988 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 288 | E DLL核心函式 | VectorImage::flagInversionNodes | dll.c L25392 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 289 | E DLL核心函式 | VectorImage::buildIricNeighbors | dll.c L25436 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 290 | E DLL核心函式 | VectorImage::findNodeAt | dll.c L25746 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 291 | E DLL核心函式 | VectorImage::exportVectorImage | dll.c L25921 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 292 | E DLL核心函式 | VectorImage::importVectorImage | dll.c L26460 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 293 | E DLL核心函式 | VectorImage::countIntersections | dll.c L29992 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 294 | E DLL核心函式 | VectorImage::outputErrorStats | dll.c L30440 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 295 | E DLL核心函式 | CoreEngine::classifyImage | dll.c L30661 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 296 | E DLL核心函式 | CoreEngine::~CoreEngine | dll.c L31567 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 297 | E DLL核心函式 | CoreEngine::clean | dll.c L31857 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 298 | E DLL核心函式 | CoreEngine::initialize | dll.c L31957 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 299 | E DLL核心函式 | CoreEngine::setImageFilename | dll.c L31983 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 300 | E DLL核心函式 | CoreEngine::getSegmentation | dll.c L32002 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 301 | E DLL核心函式 | CoreEngine::registerOptimizerParameters | dll.c L32013 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 302 | E DLL核心函式 | CoreEngine::registerParameters | dll.c L32452 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 303 | E DLL核心函式 | CoreEngine::loadParameters | dll.c L33383 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 304 | E DLL核心函式 | CoreEngine::saveParameters | dll.c L33444 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 305 | E DLL核心函式 | CoreEngine::initializeTask | dll.c L33505 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 306 | E DLL核心函式 | CoreEngine::setProgressCallback | dll.c L33525 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 307 | E DLL核心函式 | CoreEngine::computeProgress | dll.c L33532 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 308 | E DLL核心函式 | CoreEngine::triggerProgress | dll.c L33795 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 309 | E DLL核心函式 | CoreEngine::triggerFinegrainedProgress | dll.c L33841 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 310 | E DLL核心函式 | CoreEngine::loadEngineParameters | dll.c L33847 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 311 | E DLL核心函式 | CoreEngine::CoreEngine | dll.c L34305 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 312 | E DLL核心函式 | Exporter::Exporter | dll.c L34777 命中3行 | 一致 | 盤點複核 | writer函式群對應，ctor無行為輸出 |
| 313 | E DLL核心函式 | Exporter::~Exporter | dll.c L34813 命中3行 | 一致 | 盤點複核 | RAII對應 |
| 314 | E DLL核心函式 | Exporter::computeImAndPtSizes | dll.c L34880 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 315 | E DLL核心函式 | Exporter::setupExporter | dll.c L34961 命中3行 | 一致 | 盤點複核 | WriterOptions對應 |
| 316 | E DLL核心函式 | Exporter::useCompoundPaths | dll.c L34972 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 317 | E DLL核心函式 | Exporter::memoryUsed | dll.c L34978 命中2行 | 一致 | 盤點複核 | 無呼叫者，記憶體統計非行為 |
| 318 | E DLL核心函式 | Exporter::writeLineOrCurve | dll.c L35016 命中4行 | 一致 | 盤點複核 | toSvg/toEps段輸出對應 |
| 319 | E DLL核心函式 | Exporter::groupRegionsByColor | dll.c L35185 命中4行 | 一致 | 盤點複核 | buildGroups對應 |
| 320 | E DLL核心函式 | Exporter::writeW | dll.c L35592 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 321 | E DLL核心函式 | Exporter::writeEPS | dll.c L35934 命中4行 | 一致 | 盤點複核 | toEps對應 |
| 322 | E DLL核心函式 | Exporter::writeSVG | dll.c L36081 命中4行 | 一致 | 盤點複核 | toSvg對應 |
| 323 | E DLL核心函式 | Exporter::writeDXF | dll.c L36229 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 324 | E DLL核心函式 | Exporter::writeAI | dll.c L36354 命中3行 | 一致 | 盤點複核 | toAi對應 |
| 325 | E DLL核心函式 | Exporter::writePDF | dll.c L36502 命中4行 | 一致 | 盤點複核 | toPdf對應 |
| 326 | E DLL核心函式 | Exporter::writeVectorFileW | dll.c L36650 命中3行 | 一致 | 盤點複核 | CLI/GUI格式分派對應 |
| 327 | E DLL核心函式 | Exporter::generateCompoundCurves | dll.c L36957 命中4行 | 一致 | 盤點複核 | cake compound buildGroups對應 |
| 328 | E DLL核心函式 | Exporter::execute | dll.c L37859 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 329 | E DLL核心函式 | GenerativeModel::ffCheck | dll.c L38348 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 330 | E DLL核心函式 | GenerativeModel::ffMark | dll.c L38515 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 331 | E DLL核心函式 | GenerativeModel::~GenerativeModel | dll.c L38592 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 332 | E DLL核心函式 | GenerativeModel::dump_crumb_header | dll.c L38655 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 333 | E DLL核心函式 | GenerativeModel::dump_crumb | dll.c L38686 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 334 | E DLL核心函式 | GenerativeModel::startNewRegion | dll.c L38904 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 335 | E DLL核心函式 | GenerativeModel::cleanOutSingleCrumbRegions | dll.c L38919 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 336 | E DLL核心函式 | GenerativeModel::cleanOutTwoCrumbRegions | dll.c L38956 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 337 | E DLL核心函式 | GenerativeModel::regionToIsland | dll.c L39084 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 338 | E DLL核心函式 | GenerativeModel::dump_islands | dll.c L39116 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 339 | E DLL核心函式 | GenerativeModel::computePartialGradients | dll.c L39253 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 340 | E DLL核心函式 | GenerativeModel::debugClosePixel | dll.c L39349 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 341 | E DLL核心函式 | GenerativeModel::clearErrorStats | dll.c L39543 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 342 | E DLL核心函式 | GenerativeModel::outputErrorStats | dll.c L39549 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 343 | E DLL核心函式 | GenerativeModel::memoryUsed | dll.c L39653 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 344 | E DLL核心函式 | GenerativeModel::setup | dll.c L39766 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 345 | E DLL核心函式 | GenerativeModel::dropBreadCrumbs | dll.c L40215 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 346 | E DLL核心函式 | GenerativeModel::insertCornerNode | dll.c L40952 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 347 | E DLL核心函式 | GenerativeModel::insertCornerNodes | dll.c L40987 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 348 | E DLL核心函式 | GenerativeModel::checkInsertCornerNodes | dll.c L41081 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 349 | E DLL核心函式 | GenerativeModel::checkCloseRegion | dll.c L41161 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 350 | E DLL核心函式 | GenerativeModel::closePixel | dll.c L41236 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 351 | E DLL核心函式 | GenerativeModel::dump_to_disk | dll.c L41649 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 352 | E DLL核心函式 | GenerativeModel::GenerativeModel | dll.c L42274 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 353 | E DLL核心函式 | GenerativeModel::findPixelRegion | dll.c L42480 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 354 | E DLL核心函式 | GenerativeModel::flagRegionForInversionCheck | dll.c L42515 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 355 | E DLL核心函式 | GenerativeModel::findPixelGradient | dll.c L43524 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 356 | E DLL核心函式 | GenerativeModel::findGradient | dll.c L44353 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 357 | E DLL核心函式 | GenerativeModel::findPotential | dll.c L44429 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 358 | E DLL核心函式 | GenerativeModel::render | dll.c L45026 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 359 | E DLL核心函式 | Optimizer::Optimizer | dll.c L45235 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 360 | E DLL核心函式 | Optimizer::deleteAll | dll.c L45260 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 361 | E DLL核心函式 | Optimizer::~Optimizer | dll.c L45286 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 362 | E DLL核心函式 | Optimizer::setup | dll.c L45296 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 363 | E DLL核心函式 | Optimizer::printStateVector | dll.c L45429 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 364 | E DLL核心函式 | Optimizer::findPotential | dll.c L45491 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 365 | E DLL核心函式 | Optimizer::doFiniteDifference | dll.c L45497 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 366 | E DLL核心函式 | Optimizer::findGradient | dll.c L45618 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 367 | E DLL核心函式 | Optimizer::move | dll.c L45643 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 368 | E DLL核心函式 | Optimizer::storeState | dll.c L45711 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 369 | E DLL核心函式 | Optimizer::recallState | dll.c L45738 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 370 | E DLL核心函式 | Optimizer::resetBestYet | dll.c L45779 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 371 | E DLL核心函式 | Optimizer::knockOutCheck | dll.c L45789 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 372 | E DLL核心函式 | Optimizer::doBacktrackLineSearch | dll.c L45817 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 373 | E DLL核心函式 | Optimizer::doQuadraticLineSearch | dll.c L45859 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 374 | E DLL核心函式 | Optimizer::doThoroughLineSearch | dll.c L46088 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 375 | E DLL核心函式 | Optimizer::doSecantLineSearch | dll.c L46094 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 376 | E DLL核心函式 | Optimizer::doBlindLineSearch | dll.c L46100 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 377 | E DLL核心函式 | Optimizer::doLineSearch | dll.c L46225 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 378 | E DLL核心函式 | Optimizer::forceCGReset | dll.c L46473 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 379 | E DLL核心函式 | Optimizer::initializeRun | dll.c L46511 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 380 | E DLL核心函式 | Optimizer::memoryUsed | dll.c L46532 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 381 | E DLL核心函式 | Optimizer::doBasicCG | dll.c L46550 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 382 | E DLL核心函式 | Optimizer::compareGradients | dll.c L47133 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 383 | E DLL核心函式 | PaletteFinder::~PaletteFinder | dll.c L48393 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 384 | E DLL核心函式 | PaletteFinder::initializeDimensions | dll.c L48502 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 385 | E DLL核心函式 | PaletteFinder::clear | dll.c L48519 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 386 | E DLL核心函式 | PaletteFinder::getPalette | dll.c L48525 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 387 | E DLL核心函式 | PaletteFinder::setPalette | dll.c L48566 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 388 | E DLL核心函式 | PaletteFinder::computePixelCost | dll.c L48612 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 389 | E DLL核心函式 | PaletteFinder::computeCost | dll.c L48834 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 390 | E DLL核心函式 | PaletteFinder::randomizeColor | dll.c L48908 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 391 | E DLL核心函式 | PaletteFinder::initializeK | dll.c L48925 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 392 | E DLL核心函式 | PaletteFinder::assignK | dll.c L49027 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 393 | E DLL核心函式 | PaletteFinder::executeSingleAssignK | dll.c L49337 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 394 | E DLL核心函式 | PaletteFinder::computeWeightedMeanColors | dll.c L49362 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 395 | E DLL核心函式 | PaletteFinder::computeMeanColors | dll.c L49702 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 396 | E DLL核心函式 | PaletteFinder::doKMeans | dll.c L50065 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 397 | E DLL核心函式 | PaletteFinder::memoryUsed | dll.c L50293 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 398 | E DLL核心函式 | PaletteFinder::writePaletteWithScoreStringList | dll.c L50578 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 399 | E DLL核心函式 | PaletteFinder::PaletteFinder | dll.c L50828 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 400 | E DLL核心函式 | PaletteFinder::doHistogram | dll.c L52845 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 401 | E DLL核心函式 | PaletteFinder::findPalette | dll.c L52970 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 402 | E DLL核心函式 | PaletteFinder::findPalettes | dll.c L53094 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 403 | E DLL核心函式 | PaletteFinder::checkInitialize | dll.c L53254 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 404 | E DLL核心函式 | ParameterClassifier::dumpEdge | dll.c L54762 命中3行 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者，debug |
| 405 | E DLL核心函式 | ParameterClassifier::computeEdgeProfileFeature | dll.c L54882 命中3行 | 證據不足 | 已知未修 | 見U節 |
| 406 | E DLL核心函式 | ParameterClassifier::computeFeatureCorrelation | dll.c L55043 命中4行 | 一致 | 盤點複核 | 呼叫者僅correlateFeatureBases(無呼叫者)內，訓練死路徑 |
| 407 | E DLL核心函式 | ParameterClassifier::correlateFeatureBases | dll.c L55075 命中2行 | 一致 | 盤點複核 | 無呼叫者，訓練死路徑 |
| 408 | E DLL核心函式 | ParameterClassifier::computeTestCorrelation | dll.c L55373 命中2行 | 一致 | 盤點複核 | 無呼叫者，訓練死路徑 |
| 409 | E DLL核心函式 | ParameterClassifier::memoryUsed | dll.c L55404 命中2行 | 一致 | 盤點複核 | 無呼叫者 |
| 410 | E DLL核心函式 | ParameterClassifier::correlateBases | dll.c L55410 命中3行 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者 |
| 411 | E DLL核心函式 | ParameterClassifier::extractStripes | dll.c L55866 命中3行 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者 |
| 412 | E DLL核心函式 | ParameterClassifier::writeClassification | dll.c L56313 命中3行 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者，debug輸出 |
| 413 | E DLL核心函式 | ParameterClassifier::classifyParameters | dll.c L57267 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 414 | E DLL核心函式 | ParameterClassifier::ParameterClassifier | dll.c L59115 命中3行 | 一致 | 盤點複核 | ctor對應 |
| 415 | E DLL核心函式 | ParameterClassifier::classifyImage | dll.c L60301 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 416 | E DLL核心函式 | PixelSegmenter::PixelSegmenter | dll.c L61559 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 417 | E DLL核心函式 | PixelSegmenter::computeAffinityCost | dll.c L61576 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 418 | E DLL核心函式 | PixelSegmenter::affinityLoop | dll.c L61795 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 419 | E DLL核心函式 | PixelSegmenter::preSegmentation | dll.c L62204 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 420 | E DLL核心函式 | PixelSegmenter::initialize | dll.c L62257 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 421 | E DLL核心函式 | PixelSegmenter::stepLambda | dll.c L62286 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 422 | E DLL核心函式 | PixelSegmenter::considerRenumberingSegments | dll.c L62292 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 423 | E DLL核心函式 | PixelSegmenter::computeMergeMetric | dll.c L62319 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 424 | E DLL核心函式 | PixelSegmenter::swapPixel | dll.c L62402 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 425 | E DLL核心函式 | PixelSegmenter::mergeSegments | dll.c L62502 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 426 | E DLL核心函式 | PixelSegmenter::considerMergeAndSwap | dll.c L62531 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 427 | E DLL核心函式 | PixelSegmenter::mergeAndSwapLoop | dll.c L62713 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 428 | E DLL核心函式 | PixelSegmenter::overSegmentation | dll.c L62955 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 429 | E DLL核心函式 | PixelSegmentation::updateStatistics | dll.c L62985 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 430 | E DLL核心函式 | PixelSegmenter::enforceMinNumPixels | dll.c L63094 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 431 | E DLL核心函式 | PixelSegmenter::memoryUsed | dll.c L63122 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 432 | E DLL核心函式 | PixelSegmenter::clusterColorsAndGeneratePalette | dll.c L63128 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 433 | E DLL核心函式 | PixelSegmentation::updateMaxId | dll.c L63682 命中7行 | 一致 | 盤點複核 | renumber/maxId維護對應 |
| 434 | E DLL核心函式 | Preprocessor::Preprocessor | dll.c L63749 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 435 | E DLL核心函式 | Preprocessor::~Preprocessor | dll.c L63763 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 436 | E DLL核心函式 | Preprocessor::resetVariables | dll.c L63771 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 437 | E DLL核心函式 | Preprocessor::computeNewSize | dll.c L63778 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 438 | E DLL核心函式 | Preprocessor::downsampleAliased | dll.c L63826 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 439 | E DLL核心函式 | Preprocessor::setBlurredPixels | dll.c L63961 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 440 | E DLL核心函式 | Preprocessor::updateNeighborOffsets | dll.c L64255 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 441 | E DLL核心函式 | Preprocessor::setSizes | dll.c L64435 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 442 | E DLL核心函式 | Preprocessor::ensureFiltered | dll.c L64475 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 443 | E DLL核心函式 | Preprocessor::isTransparent | dll.c L64489 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 444 | E DLL核心函式 | Preprocessor::memoryUsed | dll.c L64546 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 445 | E DLL核心函式 | Preprocessor::setPixels | dll.c L64552 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 446 | E DLL核心函式 | Preprocessor::loadFromMemory | dll.c L64561 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 447 | E DLL核心函式 | Preprocessor::rescaleImage | dll.c L64763 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 448 | E DLL核心函式 | Preprocessor::setDownsampledPixels | dll.c L65152 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 449 | E DLL核心函式 | PixelSegmentation::memoryUsed | dll.c L65200 命中8行 | 一致 | 盤點複核 | 記憶體統計非行為 |
| 450 | E DLL核心函式 | SubPixelSegmentation::memoryUsed | dll.c L65731 命中4行 | 一致 | 盤點複核 | 記憶體統計非行為 |
| 451 | E DLL核心函式 | PixelSegmentation::PixelSegmentation | dll.c L65915 命中3行 | 一致 | 盤點複核 | SegMap建構對應 |
| 452 | E DLL核心函式 | PixelSegmentation::~PixelSegmentation | dll.c L65933 命中3行 | 一致 | 盤點複核 | RAII對應 |
| 453 | E DLL核心函式 | PixelSegmentation::initialize | dll.c L65949 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 454 | E DLL核心函式 | PixelSegmentation::finalize | dll.c L66015 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 455 | E DLL核心函式 | PixelSegmentation::segmentOf | dll.c L66036 命中2行 | 一致 | 盤點複核 | id[]直查對應 |
| 456 | E DLL核心函式 | PixelSegmentation::isUsingPaletteIndices | dll.c L66047 命中4行 | 一致 | 盤點複核 | paletteMode/paletteIndex>=0對應 |
| 457 | E DLL核心函式 | PixelSegmentation::getColorF | dll.c L66062 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 458 | E DLL核心函式 | PixelSegmentation::getColorUc | dll.c L66127 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 459 | E DLL核心函式 | PixelSegmentation::assignPaletteIndicesFromMap | dll.c L66144 命中3行 | 一致 | 盤點複核 | paletteIndex=i恆等賦值，generate/snap對應 |
| 460 | E DLL核心函式 | PixelSegmentation::computeColorDistance | dll.c L66169 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 461 | E DLL核心函式 | PixelSegmentation::generatePaletteFromSegments | dll.c L66269 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 462 | E DLL核心函式 | SubPixelSegmentation::SubPixelSegmentation | dll.c L66355 命中3行 | 一致 | 盤點複核 | SegMap建構對應 |
| 463 | E DLL核心函式 | SubPixelSegmentation::getColorFRef | dll.c L66382 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 464 | E DLL核心函式 | SubPixelSegmentation::resetPaletteIndices | dll.c L66432 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 465 | E DLL核心函式 | SubPixelSegmentation::computeInteriorCost | dll.c L66463 命中11行 | 證據不足 | 已知未修 | 見U節 |
| 466 | E DLL核心函式 | SubPixelSegmentation::computeSegmentCost | dll.c L66571 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 467 | E DLL核心函式 | SubPixelSegmentation::computeSegmentCostColorF | dll.c L66611 命中2行 | 證據不足 | 已知未修 | 見U節 |
| 468 | E DLL核心函式 | SubPixelSegmentation::updateAllPixelCosts | dll.c L67440 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 469 | E DLL核心函式 | SubPixelSegmentation::dumpColors | dll.c L67582 命中2行 | 一致 | 盤點複核 | 無呼叫者，debug |
| 470 | E DLL核心函式 | PixelSegmentation::compact | dll.c L68602 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 471 | E DLL核心函式 | SubPixelSegmentation::~SubPixelSegmentation | dll.c L68676 命中3行 | 一致 | 盤點複核 | RAII對應 |
| 472 | E DLL核心函式 | SubPixelSegmentation::finalize | dll.c L68703 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 473 | E DLL核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCostInDirection | dll.c L68744 命中6行 | 證據不足 | 已知未修 | 見U節 |
| 474 | E DLL核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCost | dll.c L68809 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 475 | E DLL核心函式 | PixelSegmentation::computeDiagonalCurvature | dll.c L68987 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 476 | E DLL核心函式 | PixelSegmentation::performDiagonalExtrusions | dll.c L69068 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 477 | E DLL核心函式 | PixelSegmentation::dump | dll.c L69435 命中7行 | 一致 | 盤點複核 | debug輸出，產品不呼叫 |
| 478 | E DLL核心函式 | PixelSegmentation::divideAndConquer | dll.c L69573 命中3行 | 證據不足 | 已知未修 | 見U節 |
| 479 | E DLL核心函式 | PixelSegmentation::applySegMods | dll.c L69843 命中3行 | 證據不足 | 已知未修 | 見U節 |
| 480 | E DLL核心函式 | PixelSegmentation::renumber | dll.c L70251 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 481 | E DLL核心函式 | SubPixelSegmentation::flattenTo | dll.c L70700 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 482 | E DLL核心函式 | PixelSegmentation::writeSegmentationImage | dll.c L72982 命中4行 | 一致 | 盤點複核 | exportSegmentation debug圖，a14閘門 |
| 483 | E DLL核心函式 | PixelSegmentation::exportSegmentation | dll.c L73090 命中3行 | 一致 | 盤點複核 | 寫segmentation.png，a14閘門debug |
| 484 | E DLL核心函式 | PixelSegmentation::importSegmentation | dll.c L73114 命中8行 | 證據不足 | 已知未修 | 見U節 |
| 485 | E DLL核心函式 | SubPixelSegmentation::initialize | dll.c L73858 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 486 | E DLL核心函式 | SubPixelSegmentation::mergeSegments | dll.c L74012 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 487 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPalette | dll.c L77661 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 488 | E DLL核心函式 | SubPixelSegmenter::SubPixelSegmenter | dll.c L78513 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 489 | E DLL核心函式 | SubPixelSegmenter::~SubPixelSegmenter | dll.c L78539 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 490 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPaletteLoop | dll.c L78567 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 491 | E DLL核心函式 | SubPixelSegmenter::initialize | dll.c L78779 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 492 | E DLL核心函式 | SubPixelSegmenter::finalize | dll.c L78805 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 493 | E DLL核心函式 | SubPixelSegmenter::mergeLoop | dll.c L78878 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 494 | E DLL核心函式 | SubPixelSegmenter::considerMerge | dll.c L79289 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 495 | E DLL核心函式 | SubPixelSegmenter::computeColorAngle | dll.c L79315 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 496 | E DLL核心函式 | SubPixelSegmenter::memoryUsed | dll.c L79321 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 497 | E DLL核心函式 | SubPixelSegmenter::clusterColors | dll.c L79327 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 498 | E DLL核心函式 | SubPixelSegmenter::exportFeatureFile | dll.c L79678 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 499 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeBeaches | dll.c L80143 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 500 | E DLL核心函式 | WeightsFinder::getHeaviestSegmentId | dll.c L80508 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 501 | E DLL核心函式 | SubPixelSegmenter::execute | dll.c L80616 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 502 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeFlaggedSegmentsFromBlurryImage | dll.c L80925 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 503 | E DLL核心函式 | SubPixelSegmenter::updateAllFeatureVectors | dll.c L82281 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 504 | E DLL核心函式 | SubPixelSegmenter::flagShadowSegments | dll.c L84051 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 505 | E DLL核心函式 | VmController::progressCallback | dll.c L86470 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 506 | E DLL核心函式 | VmController::~VmController | dll.c L86823 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 507 | E DLL核心函式 | VmController::initializeTask | dll.c L87748 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 508 | E DLL核心函式 | VmController::finalizeTask | dll.c L87763 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 509 | E DLL核心函式 | VmController::getDefaultColor | dll.c L87788 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 510 | E DLL核心函式 | VmController::getUnusedColor | dll.c L87809 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 511 | E DLL核心函式 | VmController::segmentationImagePointer | dll.c L87841 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 512 | E DLL核心函式 | VmController::paletteImageWidth | dll.c L88043 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 513 | E DLL核心函式 | VmController::paletteImageHeight | dll.c L88049 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 514 | E DLL核心函式 | VmController::imagePointer | dll.c L88055 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 515 | E DLL核心函式 | VmController::imageWidth | dll.c L88061 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 516 | E DLL核心函式 | VmController::imageHeight | dll.c L88067 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 517 | E DLL核心函式 | VmController::getPaletteColor | dll.c L88073 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 518 | E DLL核心函式 | VmController::computeNewSize | dll.c L88113 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 519 | E DLL核心函式 | VmController::shrinkImageAsNeeded | dll.c L88145 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 520 | E DLL核心函式 | VmController::maxImageSize | dll.c L88157 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 521 | E DLL核心函式 | VmController::capImageSize | dll.c L88177 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 522 | E DLL核心函式 | VmController::writeVectorFileW | dll.c L88201 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 523 | E DLL核心函式 | VmController::transparencyMode | dll.c L88338 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 524 | E DLL核心函式 | VmController::loadImageFromMemory | dll.c L88400 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 525 | E DLL核心函式 | VmController::shapeIndexAtPoint | dll.c L88454 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 526 | E DLL核心函式 | VmController::numShapes | dll.c L88492 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 527 | E DLL核心函式 | VmController::numCurves | dll.c L88498 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 528 | E DLL核心函式 | VmController::numNegativeChildren | dll.c L88546 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 529 | E DLL核心函式 | VmController::startNegativeChild | dll.c L88588 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 530 | E DLL核心函式 | VmController::getCurve | dll.c L88634 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 531 | E DLL核心函式 | VmController::getNextNegativeCurve | dll.c L88845 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 532 | E DLL核心函式 | VmController::getShapeColor | dll.c L88913 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 533 | E DLL核心函式 | VmController::getCurveColor | dll.c L88977 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 534 | E DLL核心函式 | VmController::populateSettings | dll.c L89098 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 535 | E DLL核心函式 | VmController::paletteImagePointer | dll.c L89485 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 536 | E DLL核心函式 | VmController::cancelTask | dll.c L89684 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 537 | E DLL核心函式 | VmController::clearAllTokens | dll.c L89690 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 538 | E DLL核心函式 | VmController::needsToSegment | dll.c L90446 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 539 | E DLL核心函式 | VmController::needsToPushSegmentation | dll.c L90593 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 540 | E DLL核心函式 | VmController::pushSegmentation | dll.c L90634 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 541 | E DLL核心函式 | VmController::needsToContourSmooth | dll.c L91071 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 542 | E DLL核心函式 | VmController::contourSmoothImage | dll.c L91112 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 543 | E DLL核心函式 | VmController::needsToBezierFit | dll.c L91303 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 544 | E DLL核心函式 | VmController::needsToVectorize | dll.c L91344 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 545 | E DLL核心函式 | VmController::bezierFitImage | dll.c L91375 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 546 | E DLL核心函式 | VmController::ensureFlattened | dll.c L91668 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 547 | E DLL核心函式 | VmController::setPixels | dll.c L91923 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 548 | E DLL核心函式 | VmController::setDownsampledPixels | dll.c L91935 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 549 | E DLL核心函式 | VmController::segmentImage | dll.c L91947 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 550 | E DLL核心函式 | VmController::classifyImage | dll.c L92028 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 551 | E DLL核心函式 | VmController::debug | dll.c L92146 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 552 | E DLL核心函式 | VmController::resetVmController | dll.c L92847 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 553 | E DLL核心函式 | VmController::VmController | dll.c L92981 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 554 | E DLL核心函式 | VmController::fetchPalette | dll.c L93056 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 555 | E DLL核心函式 | WeightsFinder::~WeightsFinder | dll.c L94058 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 556 | E DLL核心函式 | WeightsFinder::setUsePaletteIndicesAndColorSource | dll.c L94081 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 557 | E DLL核心函式 | WeightsFinder::setUsePaletteIndexSource | dll.c L94098 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 558 | E DLL核心函式 | WeightsFinder::updateNeighborsFromSegmentLists | dll.c L94110 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 559 | E DLL核心函式 | WeightsFinder::getColorF | dll.c L94302 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 560 | E DLL核心函式 | WeightsFinder::paletteOrIdOfWithReplace | dll.c L94346 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 561 | E DLL核心函式 | WeightsFinder::updateNeighbors | dll.c L94425 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 562 | E DLL核心函式 | WeightsFinder::setupQP | dll.c L94517 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 563 | E DLL核心函式 | WeightsFinder::printStats | dll.c L95751 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 564 | E DLL核心函式 | WeightsFinder::clear | dll.c L95947 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 565 | E DLL核心函式 | WeightsFinder::WeightsFinder | dll.c L96012 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 566 | E DLL核心函式 | ParameterClassifier::~ParameterClassifier | dll.c L107505 命中2行 | 一致 | 盤點複核 | dtor對應 |
| 567 | E DLL核心函式 | PixelSegmentation::getPixelSegment | dll.c L116700 命中6行 | 一致 | 盤點複核 | id[]直查對應 |
| 568 | E DLL核心函式 | SubPixelSegmentation::getPixelSegment | dll.c L116739 命中3行 | 一致 | 盤點複核 | id[]直查對應 |
| 569 | E DLL核心函式 | SubPixelSegmentation::getSubPixelSegment | dll.c L116772 命中2行 | 一致 | 盤點複核 | id[]直查對應 |
| 570 | N engine函式 | triggerProgress() | src/engine.cpp:298 | 一致 | 盤點複核 | 現行行號程式複核 |
| 571 | N engine函式 | triggerProgressRatio() | src/engine.cpp:299 | 一致 | 盤點複核 | 現行行號程式複核 |
| 572 | N engine函式 | labDist2() | src/engine.cpp:317 | 一致 | 盤點複核 | 現行行號程式複核 |
| 573 | N engine函式 | pixelCostNorm() | src/engine.cpp:323 | 一致 | 盤點複核 | 現行行號程式複核 |
| 574 | N engine函式 | colorNorm() | src/engine.cpp:328 | 一致 | 盤點複核 | 現行行號程式複核 |
| 575 | N engine函式 | colorNormF() | src/engine.cpp:333 | 一致 | 盤點複核 | 現行行號程式複核 |
| 576 | N engine函式 | pixelCostNormF() | src/engine.cpp:337 | 一致 | 盤點複核 | 現行行號程式複核 |
| 577 | N engine函式 | medianFilter() | src/engine.cpp:472 | 一致 | 盤點複核 | 現行行號程式複核 |
| 578 | N engine函式 | histogramPeaks() | src/engine.cpp:502 | 一致 | 盤點複核 | 現行行號程式複核 |
| 579 | N engine函式 | classifyPaletteMode() | src/engine.cpp:732 | 一致 | 盤點複核 | 現行行號程式複核 |
| 580 | N engine函式 | searchPalettesInternal() | src/engine.cpp:775 | 一致 | 盤點複核 | 現行行號程式複核 |
| 581 | N engine函式 | findPaletteAuto() | src/engine.cpp:861 | 一致 | 盤點複核 | 現行行號程式複核 |
| 582 | N engine函式 | findPalette() | src/engine.cpp:873 | 一致 | 盤點複核 | 現行行號程式複核 |
| 583 | N engine函式 | wardMergeMetric() | src/engine.cpp:901 | 一致 | 盤點複核 | 現行行號程式複核 |
| 584 | N engine函式 | quadTreeSegments() | src/engine.cpp:922 | 一致 | 盤點複核 | 現行行號程式複核 |
| 585 | N engine函式 | diagonalExtrusions() | src/engine.cpp:998 | 一致 | 盤點複核 | 現行行號程式複核 |
| 586 | N engine函式 | segmentPixels() | src/engine.cpp:1095 | 一致 | 盤點複核 | 現行行號程式複核 |
| 587 | N engine函式 | renumberComponents() | src/engine.cpp:1314 | 一致 | 盤點複核 | 現行行號程式複核 |
| 588 | N engine函式 | subPixelMerge() | src/engine.cpp:1315 | 一致 | 盤點複核 | 現行行號程式複核 |
| 589 | N engine函式 | snapSegsToPalette() | src/engine.cpp:1720 | 一致 | 盤點複核 | 現行行號程式複核 |
| 590 | N engine函式 | subP() | src/engine.cpp:1751 | 一致 | 盤點複核 | 現行行號程式複核 |
| 591 | N engine函式 | dotP() | src/engine.cpp:1752 | 一致 | 盤點複核 | 現行行號程式複核 |
| 592 | N engine函式 | normP() | src/engine.cpp:1753 | 一致 | 盤點複核 | 現行行號程式複核 |
| 593 | N engine函式 | buildChains() | src/engine.cpp:1758 | 一致 | 盤點複核 | 現行行號程式複核 |
| 594 | N engine函式 | doCG() | src/engine.cpp:1908 | 一致 | 盤點複核 | 現行行號程式複核 |
| 595 | N engine函式 | punctureDecision() | src/engine.cpp:2042 | 一致 | 盤點複核 | 現行行號程式複核 |
| 596 | N engine函式 | gmCrumbEnergy() | src/engine.cpp:2078 | 一致 | 盤點複核 | 現行行號程式複核 |
| 597 | N engine函式 | smoothAllChains() | src/engine.cpp:2436 | 一致 | 盤點複核 | 現行行號程式複核 |
| 598 | N engine函式 | bezierAt() | src/engine.cpp:3263 | 一致 | 盤點複核 | 現行行號程式複核 |
| 599 | N engine函式 | fitBezierCurveSSE() | src/engine.cpp:3274 | 一致 | 盤點複核 | 現行行號程式複核 |
| 600 | N engine函式 | fitChain() | src/engine.cpp:3367 | 一致 | 盤點複核 | 現行行號程式複核 |
| 601 | N engine函式 | reversedSegs() | src/engine.cpp:3472 | 一致 | 盤點複核 | 現行行號程式複核 |
| 602 | N engine函式 | flattenSegMap() | src/engine.cpp:3491 | 一致 | 盤點複核 | 現行行號程式複核 |
| 603 | N engine函式 | clusterSegColors() | src/engine.cpp:3541 | 一致 | 盤點複核 | 現行行號程式複核 |
| 604 | N engine函式 | isProbablyShadowing() | src/engine.cpp:3720 | 一致 | 盤點複核 | 現行行號程式複核 |
| 605 | N engine函式 | isProbablyNotFalsePositive() | src/engine.cpp:3745 | 一致 | 盤點複核 | 現行行號程式複核 |
| 606 | N engine函式 | shadowRebuild() | src/engine.cpp:3799 | 一致 | 盤點複核 | 現行行號程式複核 |
| 607 | N engine函式 | flagShadowSplit() | src/engine.cpp:3872 | 一致 | 盤點複核 | 現行行號程式複核 |
| 608 | N engine函式 | presetParams() | src/engine.cpp:4232 | 一致 | 盤點複核 | 現行行號程式複核 |
| 609 | N engine函式 | premultiplyImage() | src/engine.cpp:4310 | 一致 | 盤點複核 | 現行行號程式複核 |
| 610 | N engine函式 | coreWorkImage() | src/engine.cpp:4325 | 一致 | 盤點複核 | 現行行號程式複核 |
| 611 | N engine函式 | classifyImage() | src/engine.cpp:4650 | 一致 | 盤點複核 | 現行行號程式複核 |
| 612 | N engine函式 | transparencyMode() | src/engine.cpp:4653 | 一致 | 盤點複核 | 現行行號程式複核 |
| 613 | N engine函式 | flattenAlpha() | src/engine.cpp:4661 | 一致 | 盤點複核 | 現行行號程式複核 |
| 614 | N engine函式 | cancelledNow() | src/engine.cpp:4675 | 一致 | 盤點複核 | 現行行號程式複核 |
| 615 | N engine函式 | applyAdvancedContourSmoothness() | src/engine.cpp:4681 | 一致 | 盤點複核 | 現行行號程式複核 |
| 616 | N engine函式 | assembleFromLabels() | src/engine.cpp:4724 | 一致 | 盤點複核 | 現行行號程式複核 |
| 617 | N engine函式 | validImage() | src/engine.cpp:4914 | 一致 | 盤點複核 | 現行行號程式複核 |
| 618 | N engine函式 | sanitizeSettings() | src/engine.cpp:4918 | 一致 | 盤點複核 | 現行行號程式複核 |
| 619 | N engine函式 | findPalettes() | src/engine.cpp:4988 | 一致 | 盤點複核 | 現行行號程式複核 |
| 620 | N engine函式 | vectorize() | src/engine.cpp:5016 | 一致 | 盤點複核 | 現行行號程式複核 |
| 621 | N engine函式 | vectorizeFromLabels() | src/engine.cpp:5253 | 一致 | 盤點複核 | 現行行號程式複核 |
| 622 | N engine函式 | sanitizeCoord() | src/engine.cpp:5284 | 一致 | 盤點複核 | 現行行號程式複核 |
| 623 | N engine函式 | fixDecimal() | src/engine.cpp:5290 | 一致 | 盤點複核 | 現行行號程式複核 |
| 624 | N engine函式 | imSizeOf() | src/engine.cpp:5295 | 一致 | 盤點複核 | 現行行號程式複核 |
| 625 | N engine函式 | subPathSignedArea() | src/engine.cpp:5320 | 一致 | 盤點複核 | 現行行號程式複核 |
| 626 | N engine函式 | pointInSubPath() | src/engine.cpp:5343 | 一致 | 盤點複核 | 現行行號程式複核 |
| 627 | N engine函式 | countShapes() | src/engine.cpp:5371 | 一致 | 盤點複核 | 現行行號程式複核 |
| 628 | N engine函式 | splitRegions() | src/engine.cpp:5380 | 一致 | 盤點複核 | 現行行號程式複核 |
| 629 | N engine函式 | buildGroups() | src/engine.cpp:5430 | 一致 | 盤點複核 | 現行行號程式複核 |
| 630 | N engine函式 | f2() | src/engine.cpp:5461 | 一致 | 盤點複核 | 現行行號程式複核 |
| 631 | N engine函式 | rgb3() | src/engine.cpp:5465 | 一致 | 盤點複核 | 現行行號程式複核 |
| 632 | N engine函式 | rgbSig() | src/engine.cpp:5470 | 一致 | 盤點複核 | 現行行號程式複核 |
| 633 | N engine函式 | hexRgb() | src/engine.cpp:5475 | 一致 | 盤點複核 | 現行行號程式複核 |
| 634 | N engine函式 | toSvg() | src/engine.cpp:5482 | 一致 | 盤點複核 | 現行行號程式複核 |
| 635 | N engine函式 | toEps() | src/engine.cpp:5524 | 一致 | 盤點複核 | 現行行號程式複核 |
| 636 | N engine函式 | toPdf() | src/engine.cpp:5598 | 一致 | 盤點複核 | 現行行號程式複核 |
| 637 | N engine函式 | toAi() | src/engine.cpp:5690 | 一致 | 盤點複核 | 現行行號程式複核 |
| 638 | N engine函式 | toDxf() | src/engine.cpp:5779 | 一致 | 盤點複核 | 現行行號程式複核 |
| 639 | N engine函式 | saveTextFile() | src/engine.cpp:6138 | 一致 | 盤點複核 | 現行行號程式複核 |
| 640 | R engine.h欄位 | uint8_t r = 0, g = 0, b = 0, a = 255; | src/engine.h:22 | 一致 | 盤點複核 | 現行行號程式複核 |
| 641 | R engine.h欄位 | bool operator==(const Color& o) const { return r == o.r && g == o.g && b == o.b && a == o. | src/engine.h:23 | 一致 | 盤點複核 | 現行行號程式複核 |
| 642 | R engine.h欄位 | int width = 0, height = 0; | src/engine.h:27 | 一致 | 盤點複核 | 現行行號程式複核 |
| 643 | R engine.h欄位 | std::vector<Color> pixels; | src/engine.h:28 | 一致 | 盤點複核 | 現行行號程式複核 |
| 644 | R engine.h欄位 | int    typeCode = 1; | src/engine.h:34 | 一致 | 盤點複核 | 現行行號程式複核 |
| 645 | R engine.h欄位 | bool   antiAliased = false; | src/engine.h:35 | 一致 | 盤點複核 | 現行行號程式複核 |
| 646 | R engine.h欄位 | int    noiseOrder = 0;             // Preprocessor::reduce_noise_order | src/engine.h:36 | 一致 | 盤點複核 | 現行行號程式複核 |
| 647 | R engine.h欄位 | double costPerColor = 0.15;        // PaletteFinder::cost_per_color | src/engine.h:37 | 一致 | 盤點複核 | 現行行號程式複核 |
| 648 | R engine.h欄位 | int    segIterations = 50;         // Segmenter::max_iterations | src/engine.h:38 | 一致 | 盤點複核 | 現行行號程式複核 |
| 649 | R engine.h欄位 | double lambdaInitial = 0.0001;     // Segmenter::lambda_initial | src/engine.h:39 | 一致 | 盤點複核 | 現行行號程式複核 |
| 650 | R engine.h欄位 | double lambdaFinal = 0.5;          // Segmenter::lambda_final | src/engine.h:40 | 一致 | 盤點複核 | 現行行號程式複核 |
| 651 | R engine.h欄位 | int    minPixels = 4;              // Segmenter::min_num_pixels | src/engine.h:41 | 一致 | 盤點複核 | 現行行號程式複核 |
| 652 | R engine.h欄位 | double priorStrength = 10;         // ContourSmoother::prior_strengths[1] | src/engine.h:42 | 一致 | 盤點複核 | 現行行號程式複核 |
| 653 | R engine.h欄位 | double lengthPenalty = 0.5;        // ContourSmoother::length_penalty_weights[1] | src/engine.h:43 | 一致 | 盤點複核 | 現行行號程式複核 |
| 654 | R engine.h欄位 | double punctureCornerThresh = 1.2; // ContourSmoother::puncture_corner_thresh | src/engine.h:44 | 一致 | 盤點複核 | 現行行號程式複核 |
| 655 | R engine.h欄位 | double bezierStatThresh = 0.6;     // BezierFitter::stat_thresh_final | src/engine.h:45 | 一致 | 盤點複核 | 現行行號程式複核 |
| 656 | R engine.h欄位 | double priorStrengths[3] = {10, 10, 20};   // ContourSmoother::prior_strengths | src/engine.h:42 | 一致 | 盤點複核 | 現行行號程式複核 |
| 657 | R engine.h欄位 | double lengthPenalties[3] = {5, 0.5, 0.1}; // ContourSmoother::length_penalty_weights | src/engine.h:48 | 一致 | 盤點複核 | 現行行號程式複核 |
| 658 | R engine.h欄位 | bool   phaseEnabled[3] = {true, true, true}; // ContourSmoother::is_enabled（photo 僅 phase0 | src/engine.h:49 | 一致 | 盤點複核 | 現行行號程式複核 |
| 659 | R engine.h欄位 | bool   punctureAfter[3] = {false, true, false}; // ContourSmoother::do_puncture_corners | src/engine.h:50 | 一致 | 盤點複核 | 現行行號程式複核 |
| 660 | R engine.h欄位 | double punctureFlatnessThresh = 0.2; // ContourSmoother::puncture_flatness_thresh | src/engine.h:51 | 一致 | 盤點複核 | 現行行號程式複核 |
| 661 | R engine.h欄位 | double riseFraction = 0.4;         // Segmenter::rise_fraction | src/engine.h:52 | 一致 | 盤點複核 | 現行行號程式複核 |
| 662 | R engine.h欄位 | int    bezierMaxIterations = 20;   // BezierFitter::max_iterations（photo 10） | src/engine.h:53 | 一致 | 盤點複核 | 現行行號程式複核 |
| 663 | R engine.h欄位 | double bezierStatInitial = 1e-8;   // BezierFitter::stat_thresh_initial | src/engine.h:54 | 一致 | 盤點複核 | 現行行號程式複核 |
| 664 | R engine.h欄位 | double lambdaPre = 0.0001;         // Segmenter::lambda_pre（photo 0.001，確定） | src/engine.h:55 | 一致 | 盤點複核 | 現行行號程式複核 |
| 665 | R engine.h欄位 | int    cgLineType[3] = {0,0,0};   // logo_aa 全 5，其餘 0 | src/engine.h:57 | 一致 | 盤點複核 | 現行行號程式複核 |
| 666 | R engine.h欄位 | int    cgRestart[3] = {10,100,100}; | src/engine.h:58 | 一致 | 盤點複核 | 現行行號程式複核 |
| 667 | R engine.h欄位 | int    cgMinIter[3] = {10,50,20}; | src/engine.h:59 | 一致 | 盤點複核 | 現行行號程式複核 |
| 668 | R engine.h欄位 | int    cgMaxIter[3] = {30,200,500}; | src/engine.h:60 | 一致 | 盤點複核 | 現行行號程式複核 |
| 669 | R engine.h欄位 | int    cgKnockOut[3] = {10,10,10}; | src/engine.h:61 | 一致 | 盤點複核 | 現行行號程式複核 |
| 670 | R engine.h欄位 | double cgMinEps = 1e-6; | src/engine.h:62 | 一致 | 盤點複核 | 現行行號程式複核 |
| 671 | R engine.h欄位 | double cgRelTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:63 | 一致 | 盤點複核 | 現行行號程式複核 |
| 672 | R engine.h欄位 | double cgAbsTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:64 | 一致 | 盤點複核 | 現行行號程式複核 |
| 673 | R engine.h欄位 | bool   use16HistBins = true;       // PaletteFinder::use_16_hist_bins（全 preset 1） | src/engine.h:66 | 一致 | 盤點複核 | 現行行號程式複核 |
| 674 | R engine.h欄位 | bool   use26ConnectedPeaks = true; // PaletteFinder::use_26_connected_peaks（全 preset 1） | src/engine.h:67 | 一致 | 盤點複核 | 現行行號程式複核 |
| 675 | R engine.h欄位 | double sizePenaltyWeight = 0;      // Segmenter::size_penalty_weight（全 preset 0） | src/engine.h:68 | 一致 | 盤點複核 | 現行行號程式複核 |
| 676 | R engine.h欄位 | double sizePenaltyPower = 1;       // Segmenter::size_penalty_power（全 preset 1） | src/engine.h:69 | 一致 | 盤點複核 | 現行行號程式複核 |
| 677 | R engine.h欄位 | int    numIterBtwnRenum = 1;       // Segmenter::num_iter_btwn_renum（logo_aa 5，其餘 1） | src/engine.h:70 | 一致 | 盤點複核 | 現行行號程式複核 |
| 678 | R engine.h欄位 | int    measurementTypes[3] = {0,0,0}; // ContourSmoother::measurement_types（logo_aa 1，其餘 0 | src/engine.h:71 | 一致 | 盤點複核 | 現行行號程式複核 |
| 679 | R engine.h欄位 | int    priorTypes[3] = {3,3,3};    // ContourSmoother::prior_types（preset 全 3=Angular） | src/engine.h:72 | 一致 | 盤點複核 | 現行行號程式複核 |
| 680 | R engine.h欄位 | bool   useOverSegDiagExtr = false; // Segmenter::use_over_seg_diag_extr（logo 1，其餘 0） | src/engine.h:73 | 一致 | 盤點複核 | 現行行號程式複核 |
| 681 | R engine.h欄位 | int    filterType = 1;             // Preprocessor::filter_type（全 1；ensureFiltered 1..3 設旗 | src/engine.h:75 | 一致 | 盤點複核 | 現行行號程式複核 |
| 682 | R engine.h欄位 | double edgeWeightScale = 42;       // EdgeImage::edge_weight_scale（全 42） | src/engine.h:76 | 一致 | 盤點複核 | 現行行號程式複核 |
| 683 | R engine.h欄位 | double edgeWeightFloor = 0.0032;   // EdgeImage::edge_weight_floor（全 0.0032） | src/engine.h:77 | 一致 | 盤點複核 | 現行行號程式複核 |
| 684 | R engine.h欄位 | double subPixelLambdaF = 0.1;      // SubPixelSegmenter::lambda_f（全 0.1） | src/engine.h:78 | 一致 | 盤點複核 | 現行行號程式複核 |
| 685 | R engine.h欄位 | double beachLambdaF = 1e-5;        // SubPixelSegmenter::beach_lambda_f（全 1e-5） | src/engine.h:79 | 一致 | 盤點複核 | 現行行號程式複核 |
| 686 | R engine.h欄位 | double colorClusterMargin = 0.1;   // SubPixelSegmenter::color_cluster_margin（全 0.1） | src/engine.h:80 | 一致 | 盤點複核 | 現行行號程式複核 |
| 687 | R engine.h欄位 | bool   useConnected24 = false;     // SubPixelSegmenter::use_connected_24_iteration（全 0，階段 | src/engine.h:81 | 一致 | 盤點複核 | 現行行號程式複核 |
| 688 | R engine.h欄位 | double superPixelLambdaF = 0.01;   // SuperPixelSegmenter::lambda_f（死路徑，僅欄位） | src/engine.h:82 | 一致 | 盤點複核 | 現行行號程式複核 |
| 689 | R engine.h欄位 | bool   superPixelUseConnected24 = false; // SuperPixelSegmenter::use_connected_24_iteratio | src/engine.h:83 | 一致 | 盤點複核 | 現行行號程式複核 |
| 690 | R engine.h欄位 | double selfWeightEps = 0.1;        // SubPixelSegmentation::self_weight_eps（全 0.1） | src/engine.h:84 | 一致 | 盤點複核 | 現行行號程式複核 |
| 691 | R engine.h欄位 | double selfWeightPenaltyLow = 0.01;// SubPixelSegmentation::self_weight_penalty_low（全 0.01 | src/engine.h:85 | 一致 | 盤點複核 | 現行行號程式複核 |
| 692 | R engine.h欄位 | double selfWeightPenaltyHigh = 1;  // SubPixelSegmentation::self_weight_penalty_high（全 1） | src/engine.h:85 | 一致 | 盤點複核 | 現行行號程式複核 |
| 693 | R engine.h欄位 | double superSelfWeightEps = 0.1;   // SuperPixels::self_weight_eps（死路徑） | src/engine.h:87 | 一致 | 盤點複核 | 現行行號程式複核 |
| 694 | R engine.h欄位 | double superSelfWeightPenaltyLow = 0.01;  // SuperPixels::self_weight_penalty_low（死路徑） | src/engine.h:87 | 一致 | 盤點複核 | 現行行號程式複核 |
| 695 | R engine.h欄位 | double superSelfWeightPenaltyHigh = 1;    // SuperPixels::self_weight_penalty_high（死路徑） | src/engine.h:87 | 一致 | 盤點複核 | 現行行號程式複核 |
| 696 | R engine.h欄位 | double flowAffinityCostScale = 0.0001;    // FlowField::affinity_cost_scale（affinityLoop 無 | src/engine.h:90 | 一致 | 盤點複核 | 現行行號程式複核 |
| 697 | R engine.h欄位 | int    optimizerTypes[3] = {0,0,0};// ContourSmoother::optimizer_type（全 0） | src/engine.h:91 | 一致 | 盤點複核 | 現行行號程式複核 |
| 698 | R engine.h欄位 | double lengthBarrierWeight = 0.1;  // ContourSmoother::length_barrier_weight（原版無消費者） | src/engine.h:92 | 一致 | 盤點複核 | 現行行號程式複核 |
| 699 | R engine.h欄位 | double airPressureWeight = 5;      // ContourSmoother::air_pressure_weight（全 5） | src/engine.h:93 | 一致 | 盤點複核 | 現行行號程式複核 |
| 700 | R engine.h欄位 | double perturbationRange = 0.01;   // ContourSmoother::perturbation_range（logo_aa 高 0.1，消費 | src/engine.h:94 | 一致 | 盤點複核 | 現行行號程式複核 |
| 701 | R engine.h欄位 | double antiInvMeasScale = 1.5;     // ContourSmoother::anti_inv_pot_meas_scale（全 1.5） | src/engine.h:95 | 一致 | 盤點複核 | 現行行號程式複核 |
| 702 | R engine.h欄位 | double antiInvPriorScale = 1.5;    // ContourSmoother::anti_inv_pot_prior_scale（全 1.5） | src/engine.h:96 | 一致 | 盤點複核 | 現行行號程式複核 |
| 703 | R engine.h欄位 | bool   cgUseEpsFromStep = true;    // phase_*.cg_use_eps_from_step（全 1） | src/engine.h:97 | 一致 | 盤點複核 | 現行行號程式複核 |
| 704 | R engine.h欄位 | int    cgQuadMaxIter = 1;          // phase_*.cg_quad_line_srch_max_iter（全 1） | src/engine.h:98 | 一致 | 盤點複核 | 現行行號程式複核 |
| 705 | R engine.h欄位 | double cgMaxEps = 0.01;            // phase_*.cg_max_eps（全 0.01） | src/engine.h:99 | 一致 | 盤點複核 | 現行行號程式複核 |
| 706 | R engine.h欄位 | double cgStepFraction = 0.1;       // phase_*.cg_step_fraction（全 0.1） | src/engine.h:100 | 一致 | 盤點複核 | 現行行號程式複核 |
| 707 | R engine.h欄位 | double cgQuadRelTol = 0.001;       // phase_*.cg_quad_line_srch_rel_tol（全 0.001） | src/engine.h:101 | 一致 | 盤點複核 | 現行行號程式複核 |
| 708 | R engine.h欄位 | double cgMaxStep = 0.3;            // phase_*.cg_max_step_size（全 0.3） | src/engine.h:102 | 一致 | 盤點複核 | 現行行號程式複核 |
| 709 | R engine.h欄位 | int    cgBlindSteps = 50;          // phase_*.cg_num_blind_steps（全 50） | src/engine.h:103 | 一致 | 盤點複核 | 現行行號程式複核 |
| 710 | R engine.h欄位 | int    cgSeeingSteps = 2;          // phase_*.cg_num_seeing_steps（全 2） | src/engine.h:104 | 一致 | 盤點複核 | 現行行號程式複核 |
| 711 | R engine.h欄位 | double cgBlindBlend = 0.5;         // phase_*.cg_blind_blend_latest（全 0.5） | src/engine.h:105 | 一致 | 盤點複核 | 現行行號程式複核 |
| 712 | R engine.h欄位 | int    colors     = 32;   // 顏色數上限 | src/engine.h:121 | 一致 | 盤點複核 | 現行行號程式複核 |
| 713 | R engine.h欄位 | bool   autoColors = true; // cost_per_color 自動決定 | src/engine.h:122 | 一致 | 盤點複核 | 現行行號程式複核 |
| 714 | R engine.h欄位 | int    paletteMode = -1;  // diag: -1=auto(決策樹) 0=two 1=fixed 2=flexible(不固定palette,每段獨立估色 | src/engine.h:123 | 一致 | 盤點複核 | 現行行號程式複核 |
| 715 | R engine.h欄位 | double fitTol     = 0.95; // 產品參數（audit3 已證為死欄位，stat thresh 由 preset 決定） | src/engine.h:124 | 一致 | 盤點複核 | 現行行號程式複核 |
| 716 | R engine.h欄位 | double smooth     = 1.0;  // 已棄用相容欄位（audit5：引擎不再讀取） | src/engine.h:125 | 一致 | 盤點複核 | 現行行號程式複核 |
| 717 | R engine.h欄位 | bool   advanced = false; | src/engine.h:130 | 一致 | 盤點複核 | 現行行號程式複核 |
| 718 | R engine.h欄位 | int    contourSmoothness = 6; | src/engine.h:131 | 一致 | 盤點複核 | 現行行號程式複核 |
| 719 | R engine.h欄位 | bool   useContourAa = true; | src/engine.h:132 | 一致 | 盤點複核 | 現行行號程式複核 |
| 720 | R engine.h欄位 | double cornerDeg  = 100;  // 轉角保留角度 | src/engine.h:140 | 一致 | 盤點複核 | 現行行號程式複核 |
| 721 | R engine.h欄位 | int    minArea    = 10;  // 產品參數（原版門檻為 ep.minPixels；CLI 已改傳 ep.minPixels） | src/engine.h:141 | 一致 | 盤點複核 | 現行行號程式複核 |
| 722 | R engine.h欄位 | bool   preprocess = true; | src/engine.h:142 | 一致 | 盤點複核 | 現行行號程式複核 |
| 723 | R engine.h欄位 | bool   clusterColors = true; // audit6 adv_cluster_colors（setAdvClusterColors證據，消費者cluster | src/engine.h:143 | 一致 | 盤點複核 | 現行行號程式複核 |
| 724 | R engine.h欄位 | bool   shadowSplit = true; | src/engine.h:147 | 一致 | 盤點複核 | 現行行號程式複核 |
| 725 | R engine.h欄位 | std::string sourceExt; | src/engine.h:151 | 一致 | 盤點複核 | 現行行號程式複核 |
| 726 | R engine.h欄位 | int    flattenMode = 0; | src/engine.h:153 | 一致 | 盤點複核 | 現行行號程式複核 |
| 727 | R engine.h欄位 | std::vector<Color> fixedPalette; | src/engine.h:158 | 一致 | 盤點複核 | 現行行號程式複核 |
| 728 | R engine.h欄位 | EngineParams ep; | src/engine.h:159 | 一致 | 盤點複核 | 現行行號程式複核 |
| 729 | R engine.h欄位 | int shapeId = -1; int label = -1; int pixelCount = 0; }; | src/engine.h:169 | 一致 | 盤點複核 | 現行行號程式複核 |
| 730 | R engine.h欄位 | int width = 0, height = 0; | src/engine.h:27 | 一致 | 盤點複核 | 現行行號程式複核 |
| 731 | R engine.h欄位 | std::vector<ColorPath> paths; | src/engine.h:173 | 一致 | 盤點複核 | 現行行號程式複核 |
| 732 | R engine.h欄位 | std::vector<Color> palette; | src/engine.h:28 | 一致 | 盤點複核 | 現行行號程式複核 |
| 733 | R engine.h欄位 | int nodeCount = 0; | src/engine.h:175 | 一致 | 盤點複核 | 現行行號程式複核 |
| 734 | R engine.h欄位 | int regionCount = 0; | src/engine.h:176 | 一致 | 盤點複核 | 現行行號程式複核 |
| 735 | R engine.h欄位 | std::vector<int> labels; | src/engine.h:178 | 一致 | 盤點複核 | 現行行號程式複核 |
| 736 | R engine.h欄位 | std::vector<int> pixelShapeId; | src/engine.h:180 | 一致 | 盤點複核 | 現行行號程式複核 |
| 737 | R engine.h欄位 | bool cancelled = false; | src/engine.h:181 | 一致 | 盤點複核 | 現行行號程式複核 |
| 738 | R engine.h欄位 | int k = 0; bool valid = false; | src/engine.h:193 | 一致 | 盤點複核 | 現行行號程式複核 |
| 739 | R engine.h欄位 | std::vector<Color> colors; | src/engine.h:194 | 一致 | 盤點複核 | 現行行號程式複核 |
| 740 | R engine.h欄位 | float score = 1e10f, rawScore = 1e10f, logCost = 0, penalty = 0; | src/engine.h:195 | 一致 | 盤點複核 | 現行行號程式複核 |
| 741 | R engine.h欄位 | std::vector<double> clusterWeights; | src/engine.h:196 | 一致 | 盤點複核 | 現行行號程式複核 |
| 742 | R engine.h欄位 | int paletteMode = 1; // 0 two / 1 fixed / 2 flexible | src/engine.h:200 | 一致 | 盤點複核 | 現行行號程式複核 |
| 743 | R engine.h欄位 | int numColors = 2; | src/engine.h:201 | 一致 | 盤點複核 | 現行行號程式複核 |
| 744 | R engine.h欄位 | int argminK = -1; | src/engine.h:202 | 一致 | 盤點複核 | 現行行號程式複核 |
| 745 | R engine.h欄位 | bool recommendedValid = false; | src/engine.h:203 | 一致 | 盤點複核 | 現行行號程式複核 |
| 746 | R engine.h欄位 | int cakeStackMode = 2; // audit4: 持久化預設證據=2（樣本呈現1） | src/engine.h:225 | 一致 | 盤點複核 | 現行行號程式複核 |
| 747 | R engine.h欄位 | int epsCompatibilityMode = 1; | src/engine.h:226 | 一致 | 盤點複核 | 現行行號程式複核 |
| 748 | R engine.h欄位 | int shapeStrokingMode = 1; | src/engine.h:227 | 一致 | 盤點複核 | 現行行號程式複核 |
| 749 | R engine.h欄位 | int dxfMode = 2; // audit4: 持久化預設證據=2 | src/engine.h:228 | 一致 | 盤點複核 | 現行行號程式複核 |
| 750 | P preset參數 | type0 detail0 type=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 751 | P preset參數 | type0 detail0 detail=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 752 | P preset參數 | type0 detail0 typeCode=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 753 | P preset參數 | type0 detail0 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 754 | P preset參數 | type0 detail0 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 755 | P preset參數 | type0 detail0 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 756 | P preset參數 | type0 detail0 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 757 | P preset參數 | type0 detail0 lambdaFinal=1.0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 758 | P preset參數 | type0 detail0 minPixels=4 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 759 | P preset參數 | type0 detail0 priorStrengths=20/20/20 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 760 | P preset參數 | type0 detail0 lengthPenalties=5/0.5/0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 761 | P preset參數 | type0 detail0 bezierStatThresh=0.7 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 762 | P preset參數 | type0 detail1 type=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 763 | P preset參數 | type0 detail1 detail=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 764 | P preset參數 | type0 detail1 typeCode=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 765 | P preset參數 | type0 detail1 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 766 | P preset參數 | type0 detail1 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 767 | P preset參數 | type0 detail1 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 768 | P preset參數 | type0 detail1 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 769 | P preset參數 | type0 detail1 lambdaFinal=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 770 | P preset參數 | type0 detail1 minPixels=4 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 771 | P preset參數 | type0 detail1 priorStrengths=10/10/20 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 772 | P preset參數 | type0 detail1 lengthPenalties=5/0.5/0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 773 | P preset參數 | type0 detail1 bezierStatThresh=0.6 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 774 | P preset參數 | type0 detail2 type=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 775 | P preset參數 | type0 detail2 detail=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 776 | P preset參數 | type0 detail2 typeCode=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 777 | P preset參數 | type0 detail2 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 778 | P preset參數 | type0 detail2 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 779 | P preset參數 | type0 detail2 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 780 | P preset參數 | type0 detail2 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 781 | P preset參數 | type0 detail2 lambdaFinal=0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 782 | P preset參數 | type0 detail2 minPixels=3 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 783 | P preset參數 | type0 detail2 priorStrengths=10/10/20 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 784 | P preset參數 | type0 detail2 lengthPenalties=5/0.5/0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 785 | P preset參數 | type0 detail2 bezierStatThresh=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 786 | P preset參數 | type1 detail0 type=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 787 | P preset參數 | type1 detail0 detail=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 788 | P preset參數 | type1 detail0 typeCode=3 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 789 | P preset參數 | type1 detail0 antiAliased=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 790 | P preset參數 | type1 detail0 noiseOrder=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 791 | P preset參數 | type1 detail0 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 792 | P preset參數 | type1 detail0 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 793 | P preset參數 | type1 detail0 lambdaFinal=1.0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 794 | P preset參數 | type1 detail0 minPixels=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 795 | P preset參數 | type1 detail0 priorStrengths=5/5/5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 796 | P preset參數 | type1 detail0 lengthPenalties=5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 797 | P preset參數 | type1 detail0 bezierStatThresh=0.2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 798 | P preset參數 | type1 detail1 type=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 799 | P preset參數 | type1 detail1 detail=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 800 | P preset參數 | type1 detail1 typeCode=4 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 801 | P preset參數 | type1 detail1 antiAliased=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 802 | P preset參數 | type1 detail1 noiseOrder=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 803 | P preset參數 | type1 detail1 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 804 | P preset參數 | type1 detail1 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 805 | P preset參數 | type1 detail1 lambdaFinal=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 806 | P preset參數 | type1 detail1 minPixels=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 807 | P preset參數 | type1 detail1 priorStrengths=1/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 808 | P preset參數 | type1 detail1 lengthPenalties=5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 809 | P preset參數 | type1 detail1 bezierStatThresh=0.2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 810 | P preset參數 | type1 detail2 type=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 811 | P preset參數 | type1 detail2 detail=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 812 | P preset參數 | type1 detail2 typeCode=5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 813 | P preset參數 | type1 detail2 antiAliased=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 814 | P preset參數 | type1 detail2 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 815 | P preset參數 | type1 detail2 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 816 | P preset參數 | type1 detail2 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 817 | P preset參數 | type1 detail2 lambdaFinal=0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 818 | P preset參數 | type1 detail2 minPixels=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 819 | P preset參數 | type1 detail2 priorStrengths=0.1/0.02/0.9 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 820 | P preset參數 | type1 detail2 lengthPenalties=0.5/0.1/0.01 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 821 | P preset參數 | type1 detail2 bezierStatThresh=0.2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 822 | P preset參數 | type2 detail0 type=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 823 | P preset參數 | type2 detail0 detail=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 824 | P preset參數 | type2 detail0 typeCode=6 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 825 | P preset參數 | type2 detail0 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 826 | P preset參數 | type2 detail0 noiseOrder=3 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 827 | P preset參數 | type2 detail0 segIterations=100 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 828 | P preset參數 | type2 detail0 lambdaInitial=0.001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 829 | P preset參數 | type2 detail0 lambdaFinal=10.0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 830 | P preset參數 | type2 detail0 minPixels=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 831 | P preset參數 | type2 detail0 priorStrengths=5/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 832 | P preset參數 | type2 detail0 lengthPenalties=0.5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 833 | P preset參數 | type2 detail0 bezierStatThresh=10.0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 834 | P preset參數 | type2 detail1 type=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 835 | P preset參數 | type2 detail1 detail=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 836 | P preset參數 | type2 detail1 typeCode=7 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 837 | P preset參數 | type2 detail1 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 838 | P preset參數 | type2 detail1 noiseOrder=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 839 | P preset參數 | type2 detail1 segIterations=75 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 840 | P preset參數 | type2 detail1 lambdaInitial=0.001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 841 | P preset參數 | type2 detail1 lambdaFinal=1.0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 842 | P preset參數 | type2 detail1 minPixels=4 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 843 | P preset參數 | type2 detail1 priorStrengths=2/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 844 | P preset參數 | type2 detail1 lengthPenalties=0.5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 845 | P preset參數 | type2 detail1 bezierStatThresh=3.0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 846 | P preset參數 | type2 detail2 type=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 847 | P preset參數 | type2 detail2 detail=2 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 848 | P preset參數 | type2 detail2 typeCode=8 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 849 | P preset參數 | type2 detail2 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 850 | P preset參數 | type2 detail2 noiseOrder=1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 851 | P preset參數 | type2 detail2 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 852 | P preset參數 | type2 detail2 lambdaInitial=0.001 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 853 | P preset參數 | type2 detail2 lambdaFinal=0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 854 | P preset參數 | type2 detail2 minPixels=7 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 855 | P preset參數 | type2 detail2 priorStrengths=1/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 856 | P preset參數 | type2 detail2 lengthPenalties=0.5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 857 | P preset參數 | type2 detail2 bezierStatThresh=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 858 | P preset參數 | costPerColor=0.15全preset | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 859 | P preset參數 | bezierMaxIterations type2=10其餘20 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 860 | P preset參數 | bezierStatInitial type2=1e-4其餘1e-8 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 861 | P preset參數 | cgLineType type1=5其餘0 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 862 | P preset參數 | cgMaxIter logo30/200/500 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 863 | P preset參數 | cgMaxIter logo_aa30/225/300 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 864 | P preset參數 | cgMaxIter photo200/200/200 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 865 | P preset參數 | cgRestart logo10/100/100 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 866 | P preset參數 | cgRestart logo_aa5/25/25 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 867 | P preset參數 | cgRestart photo5/5/5 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 868 | P preset參數 | cgMinIter 10/50/20 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 869 | P preset參數 | cgKnockOut photo phase0=5其餘10 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 870 | P preset參數 | cgRelTol logo_aa phase2=2e-5其餘1e-5 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 871 | P preset參數 | cgAbsTol logo_aa phase2=0.01其餘1e-5 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 872 | P preset參數 | cgMinEps photo1e-4其餘1e-6 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 873 | P preset參數 | use16HistBins=true | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 874 | P preset參數 | use26ConnectedPeaks=true | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 875 | P preset參數 | sizePenaltyWeight=0 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 876 | P preset參數 | numIterBtwnRenum logo_aa5其餘1 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 877 | P preset參數 | perturbationRange type1detail2=0.1其餘0.01 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 878 | P preset參數 | measurementTypes type1=1其餘0 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 879 | P preset參數 | priorTypes全3 | presets.md | 一致 | 盤點複核 | preset未改，presets.md明文 |
| 880 | R engine.h欄位 | bool detectSharpCorners = true; | src/engine.h:138 | 一致 | audit19已修 | det-c/curve |
| 881 | R engine.h欄位 | int curveComplexity = 6; | src/engine.h:139 | 一致 | audit19已修 | det-c/curve |
