# Audit17 Part C — 核心代碼審計（第十七輪）

範圍：`src/engine.cpp/h` vs 原版 DLL 偽C `engine_project.dll.c`（122,557 行）＋ `analysis/` 既有證據。重點：平滑 wiggle 與 Small 樣本節點差距（221 vs 官方引用 128）。先讀 audit16-gui-priority 核心未修正清單（GM 雙側投放/pair 配對/抽稀節點集合、removeRedundant pattern、puncture type3 等）。不複製原版程式碼；絕對證據才改、不擬合調參、未改 preset 值。原版 exe/DLL 未執行。改前已重讀最新 engine.cpp 並驗證基準節點 221/353/330/245（detail1）。

## 統計
| 判定 | 項數 |
|---|---:|
| 一致 | 852 |
| 推定偏離 | 70 |
| 證據不足 | 130 |
| **合計** | **1052** |

類別：盤點複核 834、已知未修 210、audit17已修 8。
分節：N engine核心逐行 609、E DLL核心函式 153、R engine.h欄位 102、P preset參數 100、W2 平滑/GM/CG/puncture 48、W1 Small根因/抽稀 40。

## 核心發現：Small 差距根因不在平滑 wiggle，在擬合抽稀阻斷合併級聯
- 拓撲與官方全同（path 8/13/6/8）；Small 小環我方 21/21/18 段 vs 官方 4/13/4 段。
- 平滑輪廓本身夠平滑：Small 大環二階差中位 0.002–0.003px；小環轉角中位 3.2° 為 r≈14 圓曲率本身。dense（逐節點）四分之一環 fit SSE 僅 0.028。
- 舊 fitChain 抽稀 ≥4px（自創、無原版證據）使小環 span2 成對合併 SSE=0.41 > stat_thresh 0.2，貪婪合併永遠啟動不了（span5 SSE 僅 0.0037 也到不了）；nthin=22 的環產出 21 段、幾乎零合併。間距消融非單調（3px→203、6px→573 等）正是級聯斷裂特徵，非 wiggle。
- 原版證據鏈：enumerateBoundaryNodes（dll.c L9594）每邊界頂點一 node；removeRedundantNodes（L10074）AA 僅刪圖框共線、pattern 僅非 AA（L10422 `!a3`）；initializeFragments（L3644）逐節點 fragment；ce_step=1（L20549）。AA 無抽稀。
- Blending/Transparency 大環 dense 後段數仍高於官方：1px wiggle（二階差中位 0.01–0.028px）使 dense SSE 累積，根因在 GM 雙側投放/pair 配對/初始位置等未坐實項（見 W2 實驗，皆混合或爆炸、不採用）。

## 修正清單（絕對證據，原創實作）
1. **AA 擬合移除 ≥4px 抽稀，改 dense 逐節點 fragment**（`fitChain`，`!st.ep.antiAliased` 才抽稀）。證據如上。非 AA 原版 pattern 刪除未實作，保留抽稀為明示近似並註解，不宣稱證據。
- 實驗未採用（量化）：initializeNodePosition 次像素初始偏移近似版（公式/矩陣/clamp 坐實，權重鄰居集合未坐實）節點 219/385/337 混合；GM outer-only 投放 219/393/347 混合；GM pair 配對近似爆炸 2889/5515/3725；抽稀間距 1/1.5px 節點較佳但屬擬合調參、不採用。

## 未修正（原因明示）
- GM crumb 雙側投放（原版逐 region 外環）、pair 配對/鏈序、region 色 colorF 時點：實驗混合/爆炸，證據不足不改。
- initializeNodePosition(s) 次像素初始位置＋隨機擾動：公式坐實但 WeightsFinder 鄰居/顏色來源未坐實，近似版混合。
- puncture type3 強制 Bezier 端點、segmentContours type 切段：我方 chain 僅 junction 切段。
- removeRedundantNodes pattern（非 AA）、圖框共線刪除（AA）：未實作。
- prior/anti 梯度數值差分（原版解析）、GM 梯度不連續（壞像素翻轉）、CG learned 塌陷/knock 提前：量測記錄，未坐實改法。
- audit16 延續：label alpha、enforce 透明段、pixelCost stale、cluster cache、flagInversion、ringPix、junction 選 use、SegStat q 合併等。
- 未 Windows 實機驗證；未打包 exe/zip（主代理彙整）。

## Samples 節點差分
CLI `g++ -O2 -std=c++17 src/engine.cpp src/image_io.cpp src/main_cli.cpp`，Samples detail 0/1/2：

| 樣本 | 官方引用 | 官方SVG段 | 修正前 d0/d1/d2 | 修正後 d0/d1/d2 |
|---|---:|---:|---|---|
| Small | 128 | 96 | 233/221/217 | 169/133/115 |
| Blending | 381 | 334 | 373/353/409 | 459/397/391 |
| Transparency | 253 | 223 | 317/330/324 | 344/320/372 |
| Without | 280 | 248 | 245/245/257 | 245/245/257 |

detail1：Small 221→133（官方 128，差距 93→5）、Transparency 330→320、Blending 353→397（變差如實記錄，dense SSE 累積大環 wiggle）、Without 不變。顏色數 2/6/4/2、路徑數 8/13/6/8 全不變，拓撲維持。

## 驗證
- `-Wall -Wextra`：僅既有 3 個 unused-function 警告，無新增。
- ASAN/UBSAN（`-O1 -g -fsanitize=address,undefined`）Small/Blending detail1：無錯誤輸出、exit 0，節點 133/397 與 -O2 一致。
- 未改 preset 值；原版 exe/DLL 未執行；不含原版程式碼。

## 逐項表

| # | 節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---:|---|---|---|---|---|---|
| 1 | W1 Small根因/抽稀 | 基準節點 detail1 Small/Blending/Transparency/Without=221/353/330/245 | CLI -O2 實跑 | 一致 | 盤點複核 | 與 audit16 修正後一致 |
| 2 | W1 Small根因/抽稀 | 官方引用節點 128/381/253/280 | 任務背景/audit16 | 一致 | 盤點複核 | 口徑與官方 SVG 段數不同 |
| 3 | W1 Small根因/抽稀 | 官方 SVG 段數(L+C) 96/334/223/248 | Sample Output SVG 計數 | 一致 | 盤點複核 |  |
| 4 | W1 Small根因/抽稀 | 拓撲 path 數 8/13/6/8 與官方全同 | CLI+SVG | 一致 | 盤點複核 | 分割拓撲非差距來源 |
| 5 | W1 Small根因/抽稀 | Small 逐環段數我方 5/21/21/18/7/15/10 vs 官方 4/4/13/4/5/10/6 | SVG 逐 subpath | 推定偏離 | audit17已修 | 小環約 4-5 倍 |
| 6 | W1 Small根因/抽稀 | Blending 逐環段數接近官方 | SVG 逐 subpath | 一致 | 盤點複核 | 大環差距小 |
| 7 | W1 Small根因/抽稀 | Transparency 逐環 25/45/21/16 vs 官方 12/29/18/14 | SVG 逐 subpath | 推定偏離 | 已知未修 |  |
| 8 | W1 Small根因/抽稀 | Small chain1 n=114 平滑後轉角中位 3.2 度 | dump 量測 | 一致 | 盤點複核 | r~14 圓曲率本身,非 wiggle |
| 9 | W1 Small根因/抽稀 | Small chain1 二階差中位 0.047px | dump 量測 | 一致 | 盤點複核 |  |
| 10 | W1 Small根因/抽稀 | Small chain3/6 二階差中位 0.002-0.003px | dump 量測 | 一致 | 盤點複核 | 大環平滑 |
| 11 | W1 Small根因/抽稀 | Blending 二階差中位 0.01-0.028px | dump 量測 | 推定偏離 | 已知未修 | 1px wiggle 高於 Small 大環 |
| 12 | W1 Small根因/抽稀 | Transparency 二階差中位 0.01-0.02px | dump 量測 | 推定偏離 | 已知未修 |  |
| 13 | W1 Small根因/抽稀 | 抽稀後 Small chain1 nthin=22 frags=21 幾乎零合併 | 插樁 CLI | 推定偏離 | audit17已修 | 根因定位 |
| 14 | W1 Small根因/抽稀 | 抽稀 span2 合併 SSE=0.4099 > stat_thresh 0.2 | python 重算 fit SSE | 推定偏離 | audit17已修 | sagitta 阻斷級聯 |
| 15 | W1 Small根因/抽稀 | 抽稀 span3 SSE=1.619 | python 重算 | 推定偏離 | audit17已修 |  |
| 16 | W1 Small根因/抽稀 | 抽稀 span5 SSE=0.0037 本可完美擬合 | python 重算 | 一致 | 盤點複核 | 貪婪成對合併到不了 span5 |
| 17 | W1 Small根因/抽稀 | dense span28(四分之一環) SSE=0.0281 | python 重算 | 一致 | 盤點複核 | 平滑輪廓夠平滑 |
| 18 | W1 Small根因/抽稀 | dense span14 SSE=0.0038 | python 重算 | 一致 | 盤點複核 |  |
| 19 | W1 Small根因/抽稀 | chain2 抽稀 span2 SSE=1.0062,dense span22 SSE=0.0167 | python 重算 | 推定偏離 | audit17已修 | 同型 |
| 20 | W1 Small根因/抽稀 | chain4 抽稀 span2 SSE=0.5300,dense span25 SSE=0.0269 | python 重算 | 推定偏離 | audit17已修 | 同型 |
| 21 | W1 Small根因/抽稀 | 抽稀間距消融 -1(dense):133/397/320/321 | 插樁 CLI detail1 | 一致 | 盤點複核 | Small 大幅改善 |
| 22 | W1 Small根因/抽稀 | 抽稀間距 0.5:133/397/320/321 | 插樁 CLI | 一致 | 盤點複核 | 等同 dense |
| 23 | W1 Small根因/抽稀 | 抽稀間距 1:121/359/304/281 | 插樁 CLI | 一致 | 盤點複核 | 不擬合選參,僅量化 |
| 24 | W1 Small根因/抽稀 | 抽稀間距 1.5:115/355/292/273 | 插樁 CLI | 一致 | 盤點複核 | 不擬合選參,僅量化 |
| 25 | W1 Small根因/抽稀 | 抽稀間距 2:127/351/318/275 | 插樁 CLI | 一致 | 盤點複核 |  |
| 26 | W1 Small根因/抽稀 | 抽稀間距 3:203/329/319/251 | 插樁 CLI | 一致 | 盤點複核 | 非單調 |
| 27 | W1 Small根因/抽稀 | 抽稀間距 4(舊):221/353/330/245 | CLI | 推定偏離 | audit17已修 |  |
| 28 | W1 Small根因/抽稀 | 抽稀間距 6:173/573/388/267 | 插樁 CLI | 一致 | 盤點複核 | 大間距級聯再斷 |
| 29 | W1 Small根因/抽稀 | 抽稀間距 8:149/757/434/273 | 插樁 CLI | 一致 | 盤點複核 |  |
| 30 | W1 Small根因/抽稀 | thin4 nocorner:226/406/329 | 插樁 CLI | 一致 | 盤點複核 | corner 保留非根因 |
| 31 | W1 Small根因/抽稀 | merge 模擬 dense chain 合計 Small 67 vs 抽稀4 113 | python merge/swap 模擬 | 一致 | 盤點複核 |  |
| 32 | W1 Small根因/抽稀 | merge 模擬 dense Blending chain 合計 203 vs 抽稀4 187 | python 模擬 | 推定偏離 | 已知未修 | 大環 dense SSE 累積 wiggle |
| 33 | W1 Small根因/抽稀 | merge 模擬 dense Transparency 226 vs 抽稀4 223 | python 模擬 | 推定偏離 | 已知未修 |  |
| 34 | W1 Small根因/抽稀 | merge 模擬 dense Without 164 vs 抽稀4 125 | python 模擬 | 推定偏離 | 已知未修 | 非AA pattern 未實作 |
| 35 | W1 Small根因/抽稀 | AA dense 修正後 detail1:133/397/320/245 | CLI 實跑 | 一致 | audit17已修 | Small 221->133,Trans 330->320,Blending 353->397 如實記錄 |
| 36 | W1 Small根因/抽稀 | AA dense detail0:169/459/344/245 | CLI 實跑 | 一致 | 盤點複核 |  |
| 37 | W1 Small根因/抽稀 | AA dense detail2:115/391/372/257 | CLI 實跑 | 一致 | 盤點複核 |  |
| 38 | W1 Small根因/抽稀 | 非AA Without 三 detail 不變 245/245/257 | CLI 實跑 | 一致 | 盤點複核 | 抽稀保留為近似 |
| 39 | W1 Small根因/抽稀 | 顏色數 2/6/4/2 不變 | CLI 實跑 | 一致 | 盤點複核 |  |
| 40 | W1 Small根因/抽稀 | 路徑數 8/13/6/8 不變 | CLI 實跑 | 一致 | 盤點複核 |  |
| 41 | W2 平滑/GM/CG/puncture | enumerateBoundaryNodes 每邊界頂點一 node | dll.c L9594 | 一致 | 盤點複核 | dense 節點集合證據 |
| 42 | W2 平滑/GM/CG/puncture | removeRedundantNodes AA 僅刪圖框共線 | dll.c L10074/L10320 | 一致 | 盤點複核 |  |
| 43 | W2 平滑/GM/CG/puncture | pattern 刪除僅非 AA (!a3) | dll.c L10422 | 一致 | 盤點複核 |  |
| 44 | W2 平滑/GM/CG/puncture | initializeFragments 逐節點建 fragment | dll.c L3644 | 一致 | 盤點複核 | 無抽稀 |
| 45 | W2 平滑/GM/CG/puncture | ContourElement ctor ce_step 初值=1 | dll.c L20549 | 一致 | 盤點複核 | audit16 坐實 |
| 46 | W2 平滑/GM/CG/puncture | compaction ce_step=步距差 | dll.c L11151 | 一致 | 盤點複核 |  |
| 47 | W2 平滑/GM/CG/puncture | angular prior sqrt(2-2cos+0.001) 形式 | dll.c L12674 | 一致 | 盤點複核 | 我方同式 |
| 48 | W2 平滑/GM/CG/puncture | angular length 項 (l2/ce2-l1/ce1)^2*lenPen[phase] | dll.c L12674 | 一致 | 盤點複核 | AA ce=1 我方自洽 |
| 49 | W2 平滑/GM/CG/puncture | quadratic prior ((p2-p1)/ce2-(p1-p0)/ce1)^2 | dll.c L12473 | 一致 | 盤點複核 |  |
| 50 | W2 平滑/GM/CG/puncture | prior 總和後乘 prior_strength[phase] | dll.c L13218 findPotential | 一致 | 盤點複核 |  |
| 51 | W2 平滑/GM/CG/puncture | anti quad 淨係數 field168=1.0 乘 quad 附加 | dll.c L13218/L14007 | 一致 | 盤點複核 | v17=168/prior_strength 再乘回 |
| 52 | W2 平滑/GM/CG/puncture | air 係數 prior_strength*field120(air weight) | dll.c L13218 | 一致 | 盤點複核 | preset 全 5 |
| 53 | W2 平滑/GM/CG/puncture | anti meas 係數 field160=0.75? 與 preset 1.5 映射 | dll.c L13873 ctor +160=0.75,+152=1.5 | 證據不足 | 已知未修 | 欄位映射待坐實,不改 |
| 54 | W2 平滑/GM/CG/puncture | puncture 命中設 node type=3 | dll.c L14794 尾段 | 一致 | 盤點複核 | 我方未設 type,僅 skip prior |
| 55 | W2 平滑/GM/CG/puncture | puncture 命中設 segment 旗標 bit0 | dll.c L14794 | 一致 | 盤點複核 | 我方 punctureSkipRing 對應 |
| 56 | W2 平滑/GM/CG/puncture | puncture type3 為 Bezier 強制端點 | dll.c L7709 segmentContours type!=0 切段 | 推定偏離 | 已知未修 | 我方 chain 僅 junction 切段 |
| 57 | W2 平滑/GM/CG/puncture | segmentContours 以 type!=0 節點切環 | dll.c L7709 | 推定偏離 | 已知未修 |  |
| 58 | W2 平滑/GM/CG/puncture | followContour 沿環至 type!=a11 節點 | dll.c L3514 | 一致 | 盤點複核 |  |
| 59 | W2 平滑/GM/CG/puncture | selectKeepers 標 type5 端點/type1 內部 | dll.c L7404 | 一致 | 盤點複核 | 我方直接用 frags |
| 60 | W2 平滑/GM/CG/puncture | initializeNodePosition 2x2 WeightsFinder 權重累積 | dll.c L14160 | 推定偏離 | 已知未修 | 我方整數格點出發 |
| 61 | W2 平滑/GM/CG/puncture | initializeNodePosition 偏移矩陣 ±0.7071 旋轉*0.5 | dll.c L14508+ctor L14005-14015 | 一致 | 盤點複核 | 矩陣值坐實 |
| 62 | W2 平滑/GM/CG/puncture | initializeNodePosition 偏移 clamp ±0.333 | dll.c L14511-14530 | 一致 | 盤點複核 |  |
| 63 | W2 平滑/GM/CG/puncture | initializeNodePositions 跳過 margin 節點後逐 node 初始化 | dll.c L14577 | 推定偏離 | 已知未修 |  |
| 64 | W2 平滑/GM/CG/puncture | initializeNodePositions 隨機擾動 ±perturbation_range | dll.c L14577 myPrngVm | 推定偏離 | 已知未修 | preset 0.01/detail2 AA 0.1,我方無 |
| 65 | W2 平滑/GM/CG/puncture | init offset 實驗 avgOff Small0.25/Blending0.28/Trans0.10 | 插樁 CLI | 一致 | 盤點複核 | 權重近似版 |
| 66 | W2 平滑/GM/CG/puncture | init offset 實驗節點 219/385/337 detail1 | 插樁 CLI | 推定偏離 | 已知未修 | 混合,不採用 |
| 67 | W2 平滑/GM/CG/puncture | init offset E0 Small 1477<2215 終E 122.9<132.3 | 插樁 CLI | 一致 | 盤點複核 | 方向正確權重近似不足 |
| 68 | W2 平滑/GM/CG/puncture | init offset 象限/符號變體 8 組皆混合 | 插樁 CLI | 一致 | 盤點複核 | 不擬合選變體 |
| 69 | W2 平滑/GM/CG/puncture | GM 逐 region 外環投放 vs 我方 chain 雙側 | dll.c L44429/residual-gm-air 1.4 | 推定偏離 | 已知未修 |  |
| 70 | W2 平滑/GM/CG/puncture | outer-only 投放實驗 219/393/347 | 插樁 CLI | 推定偏離 | 已知未修 | 混合不採用 |
| 71 | W2 平滑/GM/CG/puncture | GM pair 配對 other=next 同 region 否則 self | audit16 W1#15 | 推定偏離 | 已知未修 |  |
| 72 | W2 平滑/GM/CG/puncture | pair 近似實驗節點爆炸 2889/5515/3725 | 插樁 CLI | 一致 | 盤點複核 | 近似錯誤不採用 |
| 73 | W2 平滑/GM/CG/puncture | GM 壞像素率 crumb cells 約0.44% | 插樁量測 | 一致 | 盤點複核 |  |
| 74 | W2 平滑/GM/CG/puncture | GM covDevAvg 0.00289 | 插樁量測 | 推定偏離 | 已知未修 | coverage 分割不完美 |
| 75 | W2 平滑/GM/CG/puncture | GM 能量梯度數值檢查不連續(壞像素翻轉) | 方向導數 eps1e-4..1e-6 | 推定偏離 | 已知未修 | E 跳變約0.1 |
| 76 | W2 平滑/GM/CG/puncture | CG phase0 跑滿30 iter knock=0 | 插樁 CLI | 一致 | 盤點複核 |  |
| 77 | W2 平滑/GM/CG/puncture | CG phase1 knock break iter62/184/72 (Small/Blend/Trans) | 插樁 CLI | 一致 | 盤點複核 | max225 |
| 78 | W2 平滑/GM/CG/puncture | CG phase2 knock break iter98/136/58 | 插樁 CLI | 一致 | 盤點複核 | max300 |
| 79 | W2 平滑/GM/CG/puncture | CG learned step 塌至 1e-7..1e-9 phase1 | 插樁 CLI | 推定偏離 | 已知未修 | blind 步失敗頻繁 |
| 80 | W2 平滑/GM/CG/puncture | 梯度範數 phase0 77/138/93,phase2 11/80/24 | 插樁 CLI | 一致 | 盤點複核 | 未收斂即 knock |
| 81 | W2 平滑/GM/CG/puncture | prior 梯度數值差分 eps1e-6 vs 原版解析 | src fg/dll.c L12807 | 推定偏離 | 已知未修 |  |
| 82 | W2 平滑/GM/CG/puncture | angular 解析梯度公式 (u2-cos*u1)/(l1*sqrt) 等 | dll.c L12807 | 一致 | 盤點複核 | 未改,數值差分近似 |
| 83 | W2 平滑/GM/CG/puncture | puncture 命中數 phase2 前 Small12/Blend83/Trans68 | 插樁 CLI | 一致 | 盤點複核 |  |
| 84 | W2 平滑/GM/CG/puncture | anti 標記數三樣本皆0 | 插樁 CLI | 一致 | 盤點複核 | anti 項未啟用 |
| 85 | W2 平滑/GM/CG/puncture | dispAvg 0.22/0.23/0.24 dispMax 0.84/0.87/0.77 | 插樁 CLI | 一致 | 盤點複核 |  |
| 86 | W2 平滑/GM/CG/puncture | E phase 進程 Small 2215->202->160->132 | 插樁 CLI | 一致 | 盤點複核 |  |
| 87 | W2 平滑/GM/CG/puncture | E phase 進程 Blending 6216->903->852->454 | 插樁 CLI | 一致 | 盤點複核 |  |
| 88 | W2 平滑/GM/CG/puncture | E phase 進程 Transparency 3945->447->353->268 | 插樁 CLI | 一致 | 盤點複核 |  |
| 89 | E DLL核心函式 | BezierFitter::BezierFitter | dll.c L2131 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 90 | E DLL核心函式 | BezierFitter::initialize | dll.c L2155 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 91 | E DLL核心函式 | BezierFitter::buildCurveReferenceArrays | dll.c L2270 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 92 | E DLL核心函式 | BezierFitter::followContour | dll.c L3514 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 93 | E DLL核心函式 | BezierFitter::initializeFragments | dll.c L3644 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 94 | E DLL核心函式 | BezierFitter::computeDataAndTime | dll.c L3738 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 95 | E DLL核心函式 | BezierFitter::memoryUsed | dll.c L4114 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 96 | E DLL核心函式 | BezierFitter::getStateVariable | dll.c L4158 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 97 | E DLL核心函式 | BezierFitter::setStateVariable | dll.c L4281 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 98 | E DLL核心函式 | BezierFitter::findNumericalGradient | dll.c L5826 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 99 | E DLL核心函式 | BezierFitter::findHessianAndGradient | dll.c L6021 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 100 | E DLL核心函式 | BezierFitter::fitBezierCurves | dll.c L6655 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 101 | E DLL核心函式 | BezierFitter::computeSelfCost | dll.c L6922 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 102 | E DLL核心函式 | BezierFitter::computeDislikeOf | dll.c L6955 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 103 | E DLL核心函式 | BezierFitter::computeMergeMetric | dll.c L7072 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 104 | E DLL核心函式 | BezierFitter::considerMergeAndSwap | dll.c L7163 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 105 | E DLL核心函式 | BezierFitter::mergeAndSwapLoop | dll.c L7292 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 106 | E DLL核心函式 | BezierFitter::selectKeepers | dll.c L7404 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 107 | E DLL核心函式 | BezierFitter::segmentContours | dll.c L7709 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 108 | E DLL核心函式 | BezierFitter::execute | dll.c L7937 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 109 | E DLL核心函式 | BoundaryTracer::finalize | dll.c L8019 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 110 | E DLL核心函式 | BoundaryTracer::patternMatch | dll.c L8039 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 111 | E DLL核心函式 | BoundaryTracer::memoryUsed | dll.c L8081 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 112 | E DLL核心函式 | BoundaryTracer::BoundaryTracer | dll.c L8088 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 113 | E DLL核心函式 | BoundaryTracer::traceBoundary | dll.c L8424 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 114 | E DLL核心函式 | BoundaryTracer::enumerateBoundaryNodes | dll.c L9594 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 115 | E DLL核心函式 | BoundaryTracer::removeRedundantNodes | dll.c L10074 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 116 | E DLL核心函式 | BoundaryTracer::execute | dll.c L11310 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 117 | E DLL核心函式 | ContourSmoother::size | dll.c L12281 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 118 | E DLL核心函式 | ContourSmoother::afterMove | dll.c L12287 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 119 | E DLL核心函式 | ContourSmoother::afterCGReset | dll.c L12297 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 120 | E DLL核心函式 | ContourSmoother::findSqrtPriorGradient | dll.c L12307 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 121 | E DLL核心函式 | ContourSmoother::findSqrtPriorPotential | dll.c L12345 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 122 | E DLL核心函式 | ContourSmoother::endOfIteration | dll.c L12386 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 123 | E DLL核心函式 | ContourSmoother::findQuadraticPriorPotential | dll.c L12473 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 124 | E DLL核心函式 | ContourSmoother::findQuadraticPriorGradient | dll.c L12560 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 125 | E DLL核心函式 | ContourSmoother::findAngularPriorPotential | dll.c L12674 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 126 | E DLL核心函式 | ContourSmoother::findAngularPriorGradient | dll.c L12807 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 127 | E DLL核心函式 | ContourSmoother::getGradientPointers | dll.c L13007 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 128 | E DLL核心函式 | ContourSmoother::getStatePointers | dll.c L13084 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 129 | E DLL核心函式 | ContourSmoother::ContourSmoother | dll.c L13873 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 130 | E DLL核心函式 | ContourSmoother::dumpSettings | dll.c L14073 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 131 | E DLL核心函式 | ContourSmoother::initializeConjugateGradientData | dll.c L14082 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 132 | E DLL核心函式 | ContourSmoother::initializeLineSearchData | dll.c L14108 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 133 | E DLL核心函式 | ContourSmoother::restore | dll.c L14128 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 134 | E DLL核心函式 | ContourSmoother::initializeNodePosition | dll.c L14160 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 135 | E DLL核心函式 | ContourSmoother::initializeNodePositions | dll.c L14577 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 136 | E DLL核心函式 | ContourSmoother::initialize | dll.c L14716 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 137 | E DLL核心函式 | ContourSmoother::isProbablyPuncturedNodeOld | dll.c L14783 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 138 | E DLL核心函式 | ContourSmoother::punctureCorners | dll.c L14794 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 139 | E DLL核心函式 | ContourSmoother::executeCurrentPhase | dll.c L15640 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 140 | E DLL核心函式 | ContourSmoother::execute | dll.c L15827 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 141 | E DLL核心函式 | ContourSmoother::memoryUsed | dll.c L15912 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 142 | E DLL核心函式 | ContourSmoother::findGradient | dll.c L15918 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 143 | E DLL核心函式 | VectorImage::VectorImage | dll.c L20673 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 144 | E DLL核心函式 | VectorImage::clear | dll.c L20785 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 145 | E DLL核心函式 | VectorImage::findIntersection | dll.c L20864 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 146 | E DLL核心函式 | VectorImage::decrementNodeCounts | dll.c L20919 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 147 | E DLL核心函式 | VectorImage::clearNodeFlags | dll.c L20946 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 148 | E DLL核心函式 | VectorImage::setNodeInversionState | dll.c L20975 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 149 | E DLL核心函式 | VectorImage::isPointOnLineSegment | dll.c L20996 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 150 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSign | dll.c L21037 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 151 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSignOnUnitCircle | dll.c L21178 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 152 | E DLL核心函式 | VectorImage::findRayIntersectionCrossProductSign | dll.c L21285 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 153 | E DLL核心函式 | VectorImage::freeKdTree | dll.c L21350 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 154 | E DLL核心函式 | VectorImage::setNodesSize | dll.c L21371 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 155 | E DLL核心函式 | VectorImage::initializeEdgeNodeCounts | dll.c L21437 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 156 | E DLL核心函式 | VectorImage::clampMarginNodes | dll.c L21457 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 157 | E DLL核心函式 | VectorImage::isIntersection | dll.c L21496 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 158 | E DLL核心函式 | VectorImage::memoryUsed | dll.c L21541 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 159 | E DLL核心函式 | VectorImage::getNodeIndex | dll.c L23501 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 160 | E DLL核心函式 | VectorImage::buildKdTree | dll.c L23510 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 161 | E DLL核心函式 | VectorImage::getBezierPointDa | dll.c L23732 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 162 | E DLL核心函式 | VectorImage::getStateOffset | dll.c L23979 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 163 | E DLL核心函式 | VectorImage::isBezierWithFreeVariables | dll.c L24020 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 164 | E DLL核心函式 | VectorImage::getStartTangentDaFa | dll.c L24033 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 165 | E DLL核心函式 | VectorImage::getEndTangentDaFa | dll.c L24085 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 166 | E DLL核心函式 | VectorImage::getNode | dll.c L24137 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 167 | E DLL核心函式 | VectorImage::isInsideRegion | dll.c L24150 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 168 | E DLL核心函式 | VectorImage::updateArea | dll.c L24211 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 169 | E DLL核心函式 | VectorImage::clampEdgeNodes | dll.c L24257 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 170 | E DLL核心函式 | VectorImage::getNodeIJ | dll.c L24357 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 171 | E DLL核心函式 | VectorImage::getMovedVector | dll.c L24372 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 172 | E DLL核心函式 | VectorImage::computeInsideNormal | dll.c L24389 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 173 | E DLL核心函式 | VectorImage::initializeMarginNodes | dll.c L24497 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 174 | E DLL核心函式 | VectorImage::setInitialNodePositionAndType | dll.c L24617 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 175 | E DLL核心函式 | VectorImage::resetNodePositionsAndFlags | dll.c L24656 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 176 | E DLL核心函式 | VectorImage::computeBaseSignOffset | dll.c L24769 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 177 | E DLL核心函式 | VectorImage::updateBaseSignOffset | dll.c L24969 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 178 | E DLL核心函式 | VectorImage::flagInversionNodesForRegion | dll.c L24988 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 179 | E DLL核心函式 | VectorImage::flagInversionNodes | dll.c L25392 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 180 | E DLL核心函式 | VectorImage::buildIricNeighbors | dll.c L25436 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 181 | E DLL核心函式 | VectorImage::findNodeAt | dll.c L25746 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 182 | E DLL核心函式 | VectorImage::exportVectorImage | dll.c L25921 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 183 | E DLL核心函式 | VectorImage::importVectorImage | dll.c L26460 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 184 | E DLL核心函式 | VectorImage::countIntersections | dll.c L29992 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 185 | E DLL核心函式 | VectorImage::outputErrorStats | dll.c L30440 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 186 | E DLL核心函式 | GenerativeModel::ffCheck | dll.c L38348 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 187 | E DLL核心函式 | GenerativeModel::ffMark | dll.c L38515 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 188 | E DLL核心函式 | GenerativeModel::dump_crumb_header | dll.c L38655 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 189 | E DLL核心函式 | GenerativeModel::dump_crumb | dll.c L38686 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 190 | E DLL核心函式 | GenerativeModel::startNewRegion | dll.c L38904 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 191 | E DLL核心函式 | GenerativeModel::cleanOutSingleCrumbRegions | dll.c L38919 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 192 | E DLL核心函式 | GenerativeModel::cleanOutTwoCrumbRegions | dll.c L38956 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 193 | E DLL核心函式 | GenerativeModel::regionToIsland | dll.c L39084 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 194 | E DLL核心函式 | GenerativeModel::dump_islands | dll.c L39116 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 195 | E DLL核心函式 | GenerativeModel::computePartialGradients | dll.c L39253 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 196 | E DLL核心函式 | GenerativeModel::checkFlaggedRegionsForInversions | dll.c L39291 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 197 | E DLL核心函式 | GenerativeModel::debugClosePixel | dll.c L39349 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 198 | E DLL核心函式 | GenerativeModel::clearErrorStats | dll.c L39543 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 199 | E DLL核心函式 | GenerativeModel::outputErrorStats | dll.c L39549 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 200 | E DLL核心函式 | GenerativeModel::memoryUsed | dll.c L39653 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 201 | E DLL核心函式 | GenerativeModel::setup | dll.c L39766 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 202 | E DLL核心函式 | GenerativeModel::dropBreadCrumb | dll.c L40084 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 203 | E DLL核心函式 | GenerativeModel::dropBreadCrumbs | dll.c L40215 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 204 | E DLL核心函式 | GenerativeModel::insertCornerNode | dll.c L40952 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 205 | E DLL核心函式 | GenerativeModel::insertCornerNodes | dll.c L40987 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 206 | E DLL核心函式 | GenerativeModel::checkInsertCornerNodes | dll.c L41081 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 207 | E DLL核心函式 | GenerativeModel::checkCloseRegion | dll.c L41161 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 208 | E DLL核心函式 | GenerativeModel::closePixel | dll.c L41236 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 209 | E DLL核心函式 | GenerativeModel::dump_to_disk | dll.c L41649 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 210 | E DLL核心函式 | GenerativeModel::GenerativeModel | dll.c L42274 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 211 | E DLL核心函式 | GenerativeModel::regionIdAtPoint | dll.c L42310 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 212 | E DLL核心函式 | GenerativeModel::findPixelRegion | dll.c L42480 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 213 | E DLL核心函式 | GenerativeModel::flagRegionForInversionCheck | dll.c L42515 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 214 | E DLL核心函式 | GenerativeModel::findPixelGradient | dll.c L43524 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 215 | E DLL核心函式 | GenerativeModel::findGradient | dll.c L44353 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 216 | E DLL核心函式 | GenerativeModel::findPotential | dll.c L44429 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 217 | E DLL核心函式 | GenerativeModel::render | dll.c L45026 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 218 | E DLL核心函式 | Optimizer::Optimizer | dll.c L45235 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 219 | E DLL核心函式 | Optimizer::deleteAll | dll.c L45260 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 220 | E DLL核心函式 | Optimizer::setup | dll.c L45296 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 221 | E DLL核心函式 | Optimizer::printStateVector | dll.c L45429 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 222 | E DLL核心函式 | Optimizer::findPotential | dll.c L45491 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 223 | E DLL核心函式 | Optimizer::doFiniteDifference | dll.c L45497 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 224 | E DLL核心函式 | Optimizer::findGradient | dll.c L45618 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 225 | E DLL核心函式 | Optimizer::move | dll.c L45643 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 226 | E DLL核心函式 | Optimizer::storeState | dll.c L45711 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 227 | E DLL核心函式 | Optimizer::recallState | dll.c L45738 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 228 | E DLL核心函式 | Optimizer::resetBestYet | dll.c L45779 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 229 | E DLL核心函式 | Optimizer::knockOutCheck | dll.c L45789 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 230 | E DLL核心函式 | Optimizer::doBacktrackLineSearch | dll.c L45817 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 231 | E DLL核心函式 | Optimizer::doQuadraticLineSearch | dll.c L45859 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 232 | E DLL核心函式 | Optimizer::doThoroughLineSearch | dll.c L46088 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 233 | E DLL核心函式 | Optimizer::doSecantLineSearch | dll.c L46094 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 234 | E DLL核心函式 | Optimizer::doBlindLineSearch | dll.c L46100 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 235 | E DLL核心函式 | Optimizer::doLineSearch | dll.c L46225 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 236 | E DLL核心函式 | Optimizer::forceCGReset | dll.c L46473 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 237 | E DLL核心函式 | Optimizer::initializeRun | dll.c L46511 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 238 | E DLL核心函式 | Optimizer::memoryUsed | dll.c L46532 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 239 | E DLL核心函式 | Optimizer::doBasicCG | dll.c L46550 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 240 | E DLL核心函式 | Optimizer::doCG | dll.c L47073 | 一致 | 已知未修 | 有對應實作或內嵌 |
| 241 | E DLL核心函式 | Optimizer::compareGradients | dll.c L47133 | 證據不足 | 已知未修 | 有對應實作或內嵌 |
| 242 | N engine核心逐行 | L1736 // 證據：原版 VectorImage 以節點/邊建模，相鄰色塊共用同一條邊， | src/engine.cpp:1736 | 一致 | 盤點複核 |  |
| 243 | N engine核心逐行 | L1744 int compRight = -1, compLeft = -1; // audit5 兩側 shape id | src/engine.cpp:1744 | 一致 | 盤點複核 |  |
| 244 | N engine核心逐行 | L1751 Point subP(Point a, Point b) { return {a.x - b.x, a.y - b.y}; } | src/engine.cpp:1751 | 一致 | 盤點複核 |  |
| 245 | N engine核心逐行 | L1752 double dotP(Point a, Point b) { return a.x * b.x + a.y * b.y; } | src/engine.cpp:1752 | 一致 | 盤點複核 |  |
| 246 | N engine核心逐行 | L1755 return l < 1e-12 ? Point{1, 0} : Point{a.x / l, a.y / l}; | src/engine.cpp:1755 | 一致 | 盤點複核 |  |
| 247 | N engine核心逐行 | L1762 if (!pixelShapeId // x < 0 // y < 0 // x >= W // y >= H) return -1; | src/engine.cpp:1762 | 一致 | 盤點複核 |  |
| 248 | N engine核心逐行 | L1763 return (*pixelShapeId)[(size_t)y * W + x]; | src/engine.cpp:1763 | 一致 | 盤點複核 |  |
| 249 | N engine核心逐行 | L1766 if (x < 0 // y < 0 // x >= W // y >= H) return -1; | src/engine.cpp:1766 | 一致 | 盤點複核 |  |
| 250 | N engine核心逐行 | L1767 return label[(size_t)y * W + x]; | src/engine.cpp:1767 | 一致 | 盤點複核 |  |
| 251 | N engine核心逐行 | L1770 if (!identity) return lab(x, y); | src/engine.cpp:1770 | 一致 | 盤點複核 |  |
| 252 | N engine核心逐行 | L1771 if (x < 0 // y < 0 // x >= W // y >= H) return -1; | src/engine.cpp:1771 | 一致 | 盤點複核 |  |
| 253 | N engine核心逐行 | L1772 return (*identity)[(size_t)y * W + x]; | src/engine.cpp:1772 | 一致 | 盤點複核 |  |
| 254 | N engine核心逐行 | L1779 auto vkey = [&](int x, int y) { return (long long)y * (W + 1) + x; }; | src/engine.cpp:1779 | 一致 | 盤點複核 |  |
| 255 | N engine核心逐行 | L1789 for (int y = 0; y <= H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:1789 | 一致 | 盤點複核 |  |
| 256 | N engine核心逐行 | L1791 if (idn(x, y - 1) != idn(x, y)) addUnit(x, y, x + 1, y, below, above, shp(x, y), shp(x, y  | src/engine.cpp:1791 | 一致 | 盤點複核 |  |
| 257 | N engine核心逐行 | L1794 for (int y = 0; y < H; ++y) for (int x = 0; x <= W; ++x) { | src/engine.cpp:1794 | 一致 | 盤點複核 |  |
| 258 | N engine核心逐行 | L1796 if (idn(x - 1, y) != idn(x, y)) addUnit(x, y, x, y + 1, leftPx, rightPx, shp(x - 1, y), sh | src/engine.cpp:1796 | 一致 | 盤點複核 |  |
| 259 | N engine核心逐行 | L1800 return it == atVertex.end() ? 0 : (int)it->second.size(); | src/engine.cpp:1800 | 一致 | 盤點複核 |  |
| 260 | N engine核心逐行 | L1804 for (int startId = 0; startId < (int)units.size(); ++startId) { | src/engine.cpp:1804 | 一致 | 盤點複核 |  |
| 261 | N engine核心逐行 | L1805 if (units[startId].used) continue; | src/engine.cpp:1805 | 一致 | 盤點複核 |  |
| 262 | N engine核心逐行 | L1810 if (!aNode && !bNode) continue; | src/engine.cpp:1810 | 一致 | 盤點複核 |  |
| 263 | N engine核心逐行 | L1815 if (aNode) { cx = units[cur].x1; cy = units[cur].y1; forward = true; } | src/engine.cpp:1815 | 一致 | 盤點複核 |  |
| 264 | N engine核心逐行 | L1819 while (true) { | src/engine.cpp:1819 | 一致 | 盤點複核 |  |
| 265 | N engine核心逐行 | L1824 if (chain.pts.size() == 1) { | src/engine.cpp:1824 | 一致 | 盤點複核 |  |
| 266 | N engine核心逐行 | L1833 if (degree(nx, ny) != 2) break; // 到達節點 | src/engine.cpp:1833 | 一致 | 盤點複核 |  |
| 267 | N engine核心逐行 | L1835 for (int cand : atVertex[vkey(nx, ny)]) | src/engine.cpp:1835 | 一致 | 盤點複核 |  |
| 268 | N engine核心逐行 | L1836 if (cand != cur && !units[cand].used) { next = cand; break; } | src/engine.cpp:1836 | 一致 | 盤點複核 |  |
| 269 | N engine核心逐行 | L1837 if (next < 0) break; | src/engine.cpp:1837 | 一致 | 盤點複核 |  |
| 270 | N engine核心逐行 | L1841 if (chain.pts.size() >= 2) chains.push_back(std::move(chain)); | src/engine.cpp:1841 | 一致 | 盤點複核 |  |
| 271 | N engine核心逐行 | L1844 for (int startId = 0; startId < (int)units.size(); ++startId) { | src/engine.cpp:1844 | 一致 | 盤點複核 |  |
| 272 | N engine核心逐行 | L1845 if (units[startId].used) continue; | src/engine.cpp:1845 | 一致 | 盤點複核 |  |
| 273 | N engine核心逐行 | L1851 while (true) { | src/engine.cpp:1851 | 一致 | 盤點複核 |  |
| 274 | N engine核心逐行 | L1854 if (chain.pts.empty()) { | src/engine.cpp:1854 | 一致 | 盤點複核 |  |
| 275 | N engine核心逐行 | L1866 for (int cand : atVertex[vkey(nx, ny)]) | src/engine.cpp:1866 | 一致 | 盤點複核 |  |
| 276 | N engine核心逐行 | L1867 if (cand != cur && !units[cand].used) { next = cand; break; } | src/engine.cpp:1867 | 一致 | 盤點複核 |  |
| 277 | N engine核心逐行 | L1868 if (next < 0) break; | src/engine.cpp:1868 | 一致 | 盤點複核 |  |
| 278 | N engine核心逐行 | L1872 if (chain.pts.size() >= 4) chains.push_back(std::move(chain)); | src/engine.cpp:1872 | 一致 | 盤點複核 |  |
| 279 | N engine核心逐行 | L1874 return chains; | src/engine.cpp:1874 | 一致 | 盤點複核 |  |
| 280 | N engine核心逐行 | L1877 // ---------- Optimizer::doCG（絕對證據 Part3 §3） ---------- | src/engine.cpp:1877 | 一致 | 盤點複核 |  |
| 281 | N engine核心逐行 | L1878 // Fletcher-Reeves beta、quadratic 線搜尋（eps 夾制 max_step=0.3、 | src/engine.cpp:1878 | 推定偏離 | 已知未修 |  |
| 282 | N engine核心逐行 | L1879 // 三點二次極小、eps 衰減 0.5）、knockOut 條件、無梯度範數收斂。 | src/engine.cpp:1879 | 一致 | 盤點複核 |  |
| 283 | N engine核心逐行 | L1884 double maxStep = 0.3, minEps = 1e-6, maxEps = 0.01; | src/engine.cpp:1884 | 一致 | 盤點複核 |  |
| 284 | N engine核心逐行 | L1885 double relTol = 1e-5, absTol = 1e-5, quadRelTol = 0.001; | src/engine.cpp:1885 | 一致 | 盤點複核 |  |
| 285 | N engine核心逐行 | L1887 int lineType = 0;              // 5=blind/seeing（logo_aa 三 phase，確定） | src/engine.cpp:1887 | 一致 | 盤點複核 |  |
| 286 | N engine核心逐行 | L1889 double blindBlend = 0.5, stepFraction = 0.1; | src/engine.cpp:1889 | 一致 | 盤點複核 |  |
| 287 | N engine核心逐行 | L1893 // Optimizer 物件狀態（audit2 B#25/#27）：learnedStep 與 knockCount 屬 | src/engine.cpp:1893 | 一致 | 盤點複核 |  |
| 288 | N engine核心逐行 | L1900 // Optimizer::doCG（residual-optimizer-classifier.md 絕對證據） | src/engine.cpp:1900 | 一致 | 盤點複核 |  |
| 289 | N engine核心逐行 | L1902 // clampFn：afterMove 每 move（含試探步）clamp edge/margin 節點（B#42/#146） | src/engine.cpp:1902 | 推定偏離 | 已知未修 |  |
| 290 | N engine核心逐行 | L1903 // endOfIteration 回呼（audit4 B#82）：line search 後、knock 判定前呼叫； | src/engine.cpp:1903 | 一致 | 盤點複核 |  |
| 291 | N engine核心逐行 | L1910 const std::function<void(std::vector<double>&)>& clampFn = nullptr, | src/engine.cpp:1910 | 推定偏離 | 已知未修 |  |
| 292 | N engine核心逐行 | L1913 if (!n) return 0; // 原版 exit，函式庫層改回傳（明示偏離） | src/engine.cpp:1913 | 推定偏離 | 已知未修 |  |
| 293 | N engine核心逐行 | L1915 if (clampFn) clampFn(x); | src/engine.cpp:1915 | 推定偏離 | 已知未修 |  |
| 294 | N engine核心逐行 | L1916 // 初始 f 與梯度分開求值（audit2 B#22）：先 findPotential 存 f，再梯度 | src/engine.cpp:1916 | 一致 | 盤點複核 |  |
| 295 | N engine核心逐行 | L1919 for (int i = 0; i < n; ++i) d[i] = -g[i]; | src/engine.cpp:1919 | 一致 | 盤點複核 |  |
| 296 | N engine核心逐行 | L1920 double ggOld = 0; for (double v : g) ggOld += v * v; | src/engine.cpp:1920 | 一致 | 盤點複核 |  |
| 297 | N engine核心逐行 | L1924 double fPrev = f; // 初始化推定（報告未明寫） | src/engine.cpp:1924 | 推定偏離 | 已知未修 |  |
| 298 | N engine核心逐行 | L1927 for (int i = 0; i < n; ++i) xt[i] = base[i] + t * d[i]; | src/engine.cpp:1927 | 一致 | 盤點複核 |  |
| 299 | N engine核心逐行 | L1928 if (clampFn) clampFn(xt); // 試探步亦 afterMove clamp（B#42） | src/engine.cpp:1928 | 推定偏離 | 已知未修 |  |
| 300 | N engine核心逐行 | L1929 return fg(xt, nullptr); | src/engine.cpp:1929 | 一致 | 盤點複核 |  |
| 301 | N engine核心逐行 | L1933 double maxD = 0; for (double v : d) maxD = std::max(maxD, std::fabs(v)); | src/engine.cpp:1933 | 一致 | 盤點複核 |  |
| 302 | N engine核心逐行 | L1934 if (cs.maxStep > 0 && maxD * eps > cs.maxStep) eps = cs.maxStep / maxD; | src/engine.cpp:1934 | 一致 | 盤點複核 |  |
| 303 | N engine核心逐行 | L1937 for (int sub = 0; sub < std::max(1, cs.quadMaxIter); ++sub) { | src/engine.cpp:1937 | 一致 | 盤點複核 |  |
| 304 | N engine核心逐行 | L1941 if (f1 < bestF) { bestF = f1; bestT = eps; } | src/engine.cpp:1941 | 一致 | 盤點複核 |  |
| 305 | N engine核心逐行 | L1942 if (f2 < bestF) { bestF = f2; bestT = 2 * eps; } | src/engine.cpp:1942 | 一致 | 盤點複核 |  |
| 306 | N engine核心逐行 | L1944 if (a > 0) { | src/engine.cpp:1944 | 一致 | 盤點複核 |  |
| 307 | N engine核心逐行 | L1946 if (cs.maxStep > 0 && std::fabs(delta) * maxD > cs.maxStep) | src/engine.cpp:1946 | 一致 | 盤點複核 |  |
| 308 | N engine核心逐行 | L1948 if (delta != 0) { | src/engine.cpp:1948 | 一致 | 盤點複核 |  |
| 309 | N engine核心逐行 | L1950 if (fq < bestF) { bestF = fq; bestT = 2 * eps + delta; } | src/engine.cpp:1950 | 一致 | 盤點複核 |  |
| 310 | N engine核心逐行 | L1953 for (int i = 0; i < n; ++i) x[i] = base[i] + bestT * d[i]; | src/engine.cpp:1953 | 一致 | 盤點複核 |  |
| 311 | N engine核心逐行 | L1954 if (clampFn) clampFn(x); | src/engine.cpp:1954 | 推定偏離 | 已知未修 |  |
| 312 | N engine核心逐行 | L1957 eps = std::min(cs.maxEps, std::max(cs.minEps, eps * 0.5)); | src/engine.cpp:1957 | 一致 | 盤點複核 |  |
| 313 | N engine核心逐行 | L1958 if (!(f0 != 0 && (f0 - bestF) / f0 > cs.quadRelTol)) break; | src/engine.cpp:1958 | 一致 | 盤點複核 |  |
| 314 | N engine核心逐行 | L1960 if (cs.useEpsFromStep) | src/engine.cpp:1960 | 一致 | 盤點複核 |  |
| 315 | N engine核心逐行 | L1963 // learned 只在 blind/seeing 路徑的 quadratic 輪更新（audit2 B#45）； | src/engine.cpp:1963 | 一致 | 盤點複核 |  |
| 316 | N engine核心逐行 | L1965 if (updateLearned) { | src/engine.cpp:1965 | 一致 | 盤點複核 |  |
| 317 | N engine核心逐行 | L1966 if (iter == 0) opt.learnedStep = totalStep; | src/engine.cpp:1966 | 一致 | 盤點複核 |  |
| 318 | N engine核心逐行 | L1969 return totalStep; | src/engine.cpp:1969 | 一致 | 盤點複核 |  |
| 319 | N engine核心逐行 | L1971 for (int iter = 0; iter < cs.maxIter; ++iter) { | src/engine.cpp:1971 | 一致 | 盤點複核 |  |
| 320 | N engine核心逐行 | L1972 if (cs.lineType == 5 && period > 0) { | src/engine.cpp:1972 | 一致 | 盤點複核 |  |
| 321 | N engine核心逐行 | L1974 if (counter < cs.seeingSteps) { | src/engine.cpp:1974 | 一致 | 盤點複核 |  |
| 322 | N engine核心逐行 | L1980 double maxD = 0; for (double v : d) maxD = std::max(maxD, std::fabs(v)); | src/engine.cpp:1980 | 一致 | 盤點複核 |  |
| 323 | N engine核心逐行 | L1982 if (cs.maxStep > 0 && std::fabs(step) * maxD > cs.maxStep) | src/engine.cpp:1982 | 一致 | 盤點複核 |  |
| 324 | N engine核心逐行 | L1984 step *= 0.8; // 硬編碼（確定），先夾後乘 | src/engine.cpp:1984 | 一致 | 盤點複核 |  |
| 325 | N engine核心逐行 | L1985 for (int i = 0; i < n; ++i) x[i] += step * d[i]; | src/engine.cpp:1985 | 一致 | 盤點複核 |  |
| 326 | N engine核心逐行 | L1986 if (clampFn) clampFn(x); | src/engine.cpp:1986 | 推定偏離 | 已知未修 |  |
| 327 | N engine核心逐行 | L1988 if (!std::isfinite(fNew) // fNew > fOld) { // 嚴格大於失敗（確定）；audit5防護:非有限亦回退 | src/engine.cpp:1988 | 推定偏離 | 已知未修 |  |
| 328 | N engine核心逐行 | L1998 } else if (cs.lineType == 3 // cs.lineType == 4) { | src/engine.cpp:1998 | 一致 | 盤點複核 |  |
| 329 | N engine核心逐行 | L2000 } else if (cs.lineType == 1) { | src/engine.cpp:2000 | 一致 | 盤點複核 |  |
| 330 | N engine核心逐行 | L2001 // type1 原版 assert 中止（audit2 B#39）；安全處理：不動、 | src/engine.cpp:2001 | 推定偏離 | 已知未修 |  |
| 331 | N engine核心逐行 | L2003 } else if (cs.lineType == 2) { | src/engine.cpp:2003 | 一致 | 盤點複核 |  |
| 332 | N engine核心逐行 | L2005 // backtrack 中止（B#39）；安全處理：效果 0 即結束 CG | src/engine.cpp:2005 | 推定偏離 | 已知未修 |  |
| 333 | N engine核心逐行 | L2008 if (f == fBefore) break; | src/engine.cpp:2008 | 一致 | 盤點複核 |  |
| 334 | N engine核心逐行 | L2012 if (endOfIteration) endOfIteration(iter, x, f, fPrev, d, g); | src/engine.cpp:2012 | 一致 | 盤點複核 |  |
| 335 | N engine核心逐行 | L2018 if (opt.knockCount > cs.knockOut && iter > cs.minIter) break; | src/engine.cpp:2018 | 一致 | 盤點複核 |  |
| 336 | N engine核心逐行 | L2020 double ggNew = 0; for (double v : g) ggNew += v * v; | src/engine.cpp:2020 | 一致 | 盤點複核 |  |
| 337 | N engine核心逐行 | L2021 double beta = (ggOld < 1e-30 // !std::isfinite(ggNew)) ? 0 : ggNew / ggOld; // audit5防護 | src/engine.cpp:2021 | 推定偏離 | 已知未修 |  |
| 338 | N engine核心逐行 | L2023 for (int i = 0; i < n; ++i) { d[i] = beta * d[i] - g[i]; dg += d[i] * g[i]; } | src/engine.cpp:2023 | 一致 | 盤點複核 |  |
| 339 | N engine核心逐行 | L2024 if (-dg <= 0 // (cs.restart > 0 && iter % cs.restart == 0)) | src/engine.cpp:2024 | 一致 | 盤點複核 |  |
| 340 | N engine核心逐行 | L2025 for (int i = 0; i < n; ++i) d[i] = -g[i]; | src/engine.cpp:2025 | 一致 | 盤點複核 |  |
| 341 | N engine核心逐行 | L2029 return fg(x, nullptr); | src/engine.cpp:2029 | 一致 | 盤點複核 |  |
| 342 | N engine核心逐行 | L2033 // ContourSmoother 全域最佳化（絕對證據 Part1 §1-2、Part3 §3-4） | src/engine.cpp:2033 | 一致 | 盤點複核 |  |
| 343 | N engine核心逐行 | L2036 //    + measurement（type1 logo_aa: GenerativeModel 0.5·Σ(rendered-observed)²； | src/engine.cpp:2036 | 一致 | 盤點複核 |  |
| 344 | N engine核心逐行 | L2038 //  length_barrier 無消費者，不實作（確定）。 | src/engine.cpp:2038 | 一致 | 盤點複核 |  |
| 345 | N engine核心逐行 | L2039 //  殘餘推定：air target=原始像素數；GM coverage 為 crumb 光柵化 + | src/engine.cpp:2039 | 推定偏離 | 已知未修 |  |
| 346 | N engine核心逐行 | L2040 //  解析梯度（audit4）；puncture 命中跳後續 phase prior（節點自由）； | src/engine.cpp:2040 | 一致 | 盤點複核 |  |
| 347 | N engine核心逐行 | L2041 //  anti-inversion 依 endOfIteration 排程啟用（偵測為嚴格交叉近似）。 | src/engine.cpp:2041 | 推定偏離 | 已知未修 |  |
| 348 | N engine核心逐行 | L2043 // 硬編碼決策樹（確定，常數 .rdata 驗證） | src/engine.cpp:2043 | 一致 | 盤點複核 |  |
| 349 | N engine核心逐行 | L2045 // audit3 B#87/#88：外層門檻在先（isProbablyPuncturedNode 證據） | src/engine.cpp:2045 | 一致 | 盤點複核 |  |
| 350 | N engine核心逐行 | L2046 if (C >= 0.611194) { | src/engine.cpp:2046 | 一致 | 盤點複核 |  |
| 351 | N engine核心逐行 | L2047 if (M >= 0.5) { | src/engine.cpp:2047 | 一致 | 盤點複核 |  |
| 352 | N engine核心逐行 | L2048 if (!(m < 0.097537)) return false; | src/engine.cpp:2048 | 一致 | 盤點複核 |  |
| 353 | N engine核心逐行 | L2049 if (C < 1.42496 && T >= 0.122841 && S >= 0.445642) return F < 0.0046405; | src/engine.cpp:2049 | 一致 | 盤點複核 |  |
| 354 | N engine核心逐行 | L2050 return true; | src/engine.cpp:2050 | 一致 | 盤點複核 |  |
| 355 | N engine核心逐行 | L2052 return C >= 1.72002; | src/engine.cpp:2052 | 一致 | 盤點複核 |  |
| 356 | N engine核心逐行 | L2054 if (!(C >= 0.282594 && S < 0.322933)) return false; | src/engine.cpp:2054 | 一致 | 盤點複核 |  |
| 357 | N engine核心逐行 | L2055 if (S >= 0.0286571 && C < 0.483023) return T < 0.00209524; | src/engine.cpp:2055 | 一致 | 盤點複核 |  |
| 358 | N engine核心逐行 | L2056 return true; | src/engine.cpp:2056 | 一致 | 盤點複核 |  |
| 359 | N engine核心逐行 | L2059 // GenerativeModel crumb 光柵化（residual-gm-air.md 絕對證據） | src/engine.cpp:2059 | 一致 | 盤點複核 |  |
| 360 | N engine核心逐行 | L2061 // 絕對座標 float 無 clamp、壞像素排除（負 coverage 且節點>=5 / 總和偏離>0.001） | src/engine.cpp:2061 | 推定偏離 | 已知未修 |  |
| 361 | N engine核心逐行 | L2062 // 偏離標明：region 以 palette label 代表（原版逐 segment 環）；parent | src/engine.cpp:2062 | 推定偏離 | 已知未修 |  |
| 362 | N engine核心逐行 | L2063 // （region+72）audit9 機器碼坐實為死欄位：全 DLL 對 +0x48 的 dword | src/engine.cpp:2063 | 一致 | 盤點複核 |  |
| 363 | N engine核心逐行 | L2067 // 梯度依 findPixelGradient/computePartialGradients 證據（audit4）， | src/engine.cpp:2067 | 一致 | 盤點複核 |  |
| 364 | N engine核心逐行 | L2088 if (pi < 0 // pi >= (int)palette.size()) return false; | src/engine.cpp:2088 | 一致 | 盤點複核 |  |
| 365 | N engine核心逐行 | L2090 return true; | src/engine.cpp:2090 | 一致 | 盤點複核 |  |
| 366 | N engine核心逐行 | L2093 // audit4 B#100/#101：s 由旗標 bit8(v) 分支、座標 exact 相等判定， | src/engine.cpp:2093 | 一致 | 盤點複核 |  |
| 367 | N engine核心逐行 | L2096 if (!(flags & 1)) return -1; | src/engine.cpp:2096 | 一致 | 盤點複核 |  |
| 368 | N engine核心逐行 | L2097 if (flags & 0x100) { // 垂直格線 | src/engine.cpp:2097 | 一致 | 盤點複核 |  |
| 369 | N engine核心逐行 | L2099 return (float)(x == (double)i ? 4.0 - dy : 1.0 + dy); | src/engine.cpp:2099 | 一致 | 盤點複核 |  |
| 370 | N engine核心逐行 | L2102 return (float)(y == (double)j ? dx : 3.0 - dx); | src/engine.cpp:2102 | 一致 | 盤點複核 |  |
| 371 | N engine核心逐行 | L2105 // audit4 B#100/#101/#106：起訖旗標以座標 exact 等於 floor 判定； | src/engine.cpp:2105 | 一致 | 盤點複核 |  |
| 372 | N engine核心逐行 | L2111 if (reg < 0) return; | src/engine.cpp:2111 | 一致 | 盤點複核 |  |
| 373 | N engine核心逐行 | L2115 if (i < 0 // j < 0 // i >= W // j >= H) return; // 越界丟棄（確定） | src/engine.cpp:2115 | 一致 | 盤點複核 |  |
| 374 | N engine核心逐行 | L2123 auto onGrid = [](double v) { return v == std::floor(v); }; | src/engine.cpp:2123 | 一致 | 盤點複核 |  |
| 375 | N engine核心逐行 | L2129 if (onV && onH) { fl = 391; if (dx < 0) i--; if (dy < 0) j--; } | src/engine.cpp:2129 | 一致 | 盤點複核 |  |
| 376 | N engine核心逐行 | L2130 else if (onV) { fl = 261; if (dx < 0) i--; } | src/engine.cpp:2130 | 一致 | 盤點複核 |  |
| 377 | N engine核心逐行 | L2131 else if (onH) { fl = 133; if (dy < 0) j--; } | src/engine.cpp:2131 | 一致 | 盤點複核 |  |
| 378 | N engine核心逐行 | L2134 // DDA 步進：tx/ty 哨兵 2.0，皆 >=1 結束；ty>tx 垂直、否則水平 | src/engine.cpp:2134 | 一致 | 盤點複核 |  |
| 379 | N engine核心逐行 | L2136 for (int guard = 0; guard < 100000; ++guard) { | src/engine.cpp:2136 | 推定偏離 | 已知未修 |  |
| 380 | N engine核心逐行 | L2137 double tx = 2.0, ty = 2.0, nextBx = bx, nextBy = by; | src/engine.cpp:2137 | 一致 | 盤點複核 |  |
| 381 | N engine核心逐行 | L2138 if (dx > 0) { nextBx = std::floor(bx) + 1; tx = (nextBx - p0.x) / dx; } | src/engine.cpp:2138 | 一致 | 盤點複核 |  |
| 382 | N engine核心逐行 | L2139 else if (dx < 0) { nextBx = std::ceil(bx) - 1; tx = (nextBx - p0.x) / dx; } | src/engine.cpp:2139 | 一致 | 盤點複核 |  |
| 383 | N engine核心逐行 | L2140 if (dy > 0) { nextBy = std::floor(by) + 1; ty = (nextBy - p0.y) / dy; } | src/engine.cpp:2140 | 一致 | 盤點複核 |  |
| 384 | N engine核心逐行 | L2141 else if (dy < 0) { nextBy = std::ceil(by) - 1; ty = (nextBy - p0.y) / dy; } | src/engine.cpp:2141 | 一致 | 盤點複核 |  |
| 385 | N engine核心逐行 | L2142 if (tx >= 1.0 && ty >= 1.0) break; | src/engine.cpp:2142 | 一致 | 盤點複核 |  |
| 386 | N engine核心逐行 | L2145 if (ty > tx) { // 垂直格線 | src/engine.cpp:2145 | 一致 | 盤點複核 |  |
| 387 | N engine核心逐行 | L2156 if (cur.x == (double)i && cur.y == (double)j) { | src/engine.cpp:2156 | 一致 | 盤點複核 |  |
| 388 | N engine核心逐行 | L2159 } else if (fl == 257) { | src/engine.cpp:2159 | 一致 | 盤點複核 |  |
| 389 | N engine核心逐行 | L2168 if (onV // onH) { | src/engine.cpp:2168 | 一致 | 盤點複核 |  |
| 390 | N engine核心逐行 | L2171 if (onV && onH) { fl = 407; if (dx > 0) i--; if (dy > 0) j--; } | src/engine.cpp:2171 | 一致 | 盤點複核 |  |
| 391 | N engine核心逐行 | L2172 else if (onV) { fl = 277; if (dx > 0) i--; } | src/engine.cpp:2172 | 一致 | 盤點複核 |  |
| 392 | N engine核心逐行 | L2173 else { fl = 149; if (dy > 0) j--; } | src/engine.cpp:2173 | 一致 | 盤點複核 |  |
| 393 | N engine核心逐行 | L2178 // 逐 chain 兩側投放。audit4 B#111 更正：原版每 region 邊只投一次 | src/engine.cpp:2178 | 一致 | 盤點複核 |  |
| 394 | N engine核心逐行 | L2182 for (size_t ci = 0; ci < chains.size(); ++ci) { | src/engine.cpp:2182 | 一致 | 盤點複核 |  |
| 395 | N engine核心逐行 | L2185 if (segCount <= 0) continue; | src/engine.cpp:2185 | 一致 | 盤點複核 |  |
| 396 | N engine核心逐行 | L2187 for (int i = 0; i < segCount; ++i) { | src/engine.cpp:2187 | 一致 | 盤點複核 |  |
| 397 | N engine核心逐行 | L2190 if (i == 0) { cum[i] = 0; continue; } | src/engine.cpp:2190 | 一致 | 盤點複核 |  |
| 398 | N engine核心逐行 | L2192 while (d > PI) d -= 2 * PI; | src/engine.cpp:2192 | 一致 | 盤點複核 |  |
| 399 | N engine核心逐行 | L2193 while (d < -PI) d += 2 * PI; // audit3 B#113 d=-pi 保留 | src/engine.cpp:2193 | 一致 | 盤點複核 |  |
| 400 | N engine核心逐行 | L2196 // 總轉角檢查（audit4 B#135）：閉環才有完整環；與 +-2pi 差 | src/engine.cpp:2196 | 一致 | 盤點複核 |  |
| 401 | N engine核心逐行 | L2197 // >0.001 記入待查集合（能量不受影響）。內側 label 依總轉角 | src/engine.cpp:2197 | 一致 | 盤點複核 |  |
| 402 | N engine核心逐行 | L2199 if (chains[ci].closed && flaggedRegs) { | src/engine.cpp:2199 | 一致 | 盤點複核 |  |
| 403 | N engine核心逐行 | L2201 while (d > PI) d -= 2 * PI; | src/engine.cpp:2201 | 一致 | 盤點複核 |  |
| 404 | N engine核心逐行 | L2202 while (d < -PI) d += 2 * PI; | src/engine.cpp:2202 | 一致 | 盤點複核 |  |
| 405 | N engine核心逐行 | L2204 if (std::fabs(std::fabs(total) - 2 * PI) > 0.001) { | src/engine.cpp:2204 | 一致 | 盤點複核 |  |
| 406 | N engine核心逐行 | L2205 if (total > 0.001) { | src/engine.cpp:2205 | 一致 | 盤點複核 |  |
| 407 | N engine核心逐行 | L2206 if (chains[ci].labelRight >= 0) flaggedRegs->insert(chains[ci].segRight >= 0 ? chains[ci]. | src/engine.cpp:2206 | 一致 | 盤點複核 |  |
| 408 | N engine核心逐行 | L2207 } else if (total < -0.001) { | src/engine.cpp:2207 | 一致 | 盤點複核 |  |
| 409 | N engine核心逐行 | L2208 if (chains[ci].labelLeft >= 0) flaggedRegs->insert(chains[ci].segLeft >= 0 ? chains[ci].se | src/engine.cpp:2208 | 一致 | 盤點複核 |  |
| 410 | N engine核心逐行 | L2210 if (chains[ci].labelRight >= 0) flaggedRegs->insert(chains[ci].segRight >= 0 ? chains[ci]. | src/engine.cpp:2210 | 一致 | 盤點複核 |  |
| 411 | N engine核心逐行 | L2211 if (chains[ci].labelLeft >= 0) flaggedRegs->insert(chains[ci].segLeft >= 0 ? chains[ci].se | src/engine.cpp:2211 | 一致 | 盤點複核 |  |
| 412 | N engine核心逐行 | L2215 for (int i = 0; i < segCount; ++i) { | src/engine.cpp:2215 | 一致 | 盤點複核 |  |
| 413 | N engine核心逐行 | L2225 for (int k = 0; k < segCount; ++k) { | src/engine.cpp:2225 | 一致 | 盤點複核 |  |
| 414 | N engine核心逐行 | L2230 if (k > 0) { | src/engine.cpp:2230 | 一致 | 盤點複核 |  |
| 415 | N engine核心逐行 | L2232 while (d > PI) d -= 2 * PI; | src/engine.cpp:2232 | 一致 | 盤點複核 |  |
| 416 | N engine核心逐行 | L2233 while (d < -PI) d += 2 * PI; | src/engine.cpp:2233 | 一致 | 盤點複核 |  |
| 417 | N engine核心逐行 | L2243 for (auto& ch : chains) { | src/engine.cpp:2243 | 一致 | 盤點複核 |  |
| 418 | N engine核心逐行 | L2246 if (rr >= 0 && rr < (int)regNodes.size()) regNodes[rr] += (int)ch.pts.size(); | src/engine.cpp:2246 | 一致 | 盤點複核 |  |
| 419 | N engine核心逐行 | L2247 if (rl >= 0 && rl < (int)regNodes.size()) regNodes[rl] += (int)ch.pts.size(); | src/engine.cpp:2247 | 一致 | 盤點複核 |  |
| 420 | N engine核心逐行 | L2250 for (int j = 0; j < H; ++j) for (int i = 0; i < W; ++i) { | src/engine.cpp:2250 | 一致 | 盤點複核 |  |
| 421 | N engine核心逐行 | L2254 if (cell.empty()) { | src/engine.cpp:2254 | 一致 | 盤點複核 |  |
| 422 | N engine核心逐行 | L2255 // audit16：無 crumb 像素 rendered = setup 預填的 region 色 | src/engine.cpp:2255 | 一致 | 盤點複核 |  |
| 423 | N engine核心逐行 | L2256 // （dll.c L39766，segment getColorUc；residual-gm-air §1.6）。 | src/engine.cpp:2256 | 一致 | 盤點複核 |  |
| 424 | N engine核心逐行 | L2263 if (pi >= 0 && pi < (int)palette.size()) colorNorm(palette[pi], hard); | src/engine.cpp:2263 | 一致 | 盤點複核 |  |
| 425 | N engine核心逐行 | L2264 for (int ch = 0; ch < 4; ++ch) { double d = hard[ch] - obs[ch]; E += 0.5 * d * d; } | src/engine.cpp:2264 | 一致 | 盤點複核 |  |
| 426 | N engine核心逐行 | L2268 // audit4 B#120 更正：單顆 run 無相鄰對，closePixel 不插角、 | src/engine.cpp:2268 | 一致 | 盤點複核 |  |
| 427 | N engine核心逐行 | L2276 for (auto& c : cell) { | src/engine.cpp:2276 | 一致 | 盤點複核 |  |
| 428 | N engine核心逐行 | L2277 if (runs.empty() // runs.back().first != c.reg) | src/engine.cpp:2277 | 一致 | 盤點複核 |  |
| 429 | N engine核心逐行 | L2283 for (size_t ri = 0; ri < runs.size(); ++ri) { | src/engine.cpp:2283 | 一致 | 盤點複核 |  |
| 430 | N engine核心逐行 | L2286 if (crumbs.size() >= 2) { | src/engine.cpp:2286 | 一致 | 盤點複核 |  |
| 431 | N engine核心逐行 | L2290 if (cur.id > nxt.id) dAng += 2 * PI; | src/engine.cpp:2290 | 一致 | 盤點複核 |  |
| 432 | N engine核心逐行 | L2300 if (dAng >= 0) { | src/engine.cpp:2300 | 一致 | 盤點複核 |  |
| 433 | N engine核心逐行 | L2302 for (int cs = (int)std::floor(s0) + 1; cs < (int)hi; ++cs) | src/engine.cpp:2302 | 一致 | 盤點複核 |  |
| 434 | N engine核心逐行 | L2306 for (int cs = (int)std::ceil(s0) - 1; cs > (int)lo; --cs) | src/engine.cpp:2306 | 一致 | 盤點複核 |  |
| 435 | N engine核心逐行 | L2310 for (size_t k = 0; k + 1 < crumbs.size(); ++k) { | src/engine.cpp:2310 | 一致 | 盤點複核 |  |
| 436 | N engine核心逐行 | L2316 // audit4 B#122：原版以 region 環 id 判定，我方 id 為 | src/engine.cpp:2316 | 一致 | 盤點複核 |  |
| 437 | N engine核心逐行 | L2318 if (!((cur.flags & 1) && (nxt.flags & 1))) continue; | src/engine.cpp:2318 | 一致 | 盤點複核 |  |
| 438 | N engine核心逐行 | L2319 if (cur.chain == nxt.chain && cur.id == nxt.id) continue; | src/engine.cpp:2319 | 一致 | 盤點複核 |  |
| 439 | N engine核心逐行 | L2320 if (cur.chain == nxt.chain && cur.segCount > 0 && | src/engine.cpp:2320 | 一致 | 盤點複核 |  |
| 440 | N engine核心逐行 | L2322 if ((cur.flags & 2) && (nxt.flags & 2) && | src/engine.cpp:2322 | 一致 | 盤點複核 |  |
| 441 | N engine核心逐行 | L2330 if ((last.flags & 1) && (first.flags & 1) && | src/engine.cpp:2330 | 一致 | 盤點複核 |  |
| 442 | N engine核心逐行 | L2338 if (closed.size() > 2 // (isTail && closed.size() == 2)) | src/engine.cpp:2338 | 一致 | 盤點複核 |  |
| 443 | N engine核心逐行 | L2341 for (auto& kv : fragList) { | src/engine.cpp:2341 | 一致 | 盤點複核 |  |
| 444 | N engine核心逐行 | L2344 for (size_t k = 0; k < poly.size(); ++k) { | src/engine.cpp:2344 | 一致 | 盤點複核 |  |
| 445 | N engine核心逐行 | L2349 cov *= 0.5f; // 有號無 clamp（確定） | src/engine.cpp:2349 | 推定偏離 | 已知未修 |  |
| 446 | N engine核心逐行 | L2351 if (cov < 0 && reg >= 0 && reg < (int)regNodes.size() && regNodes[reg] >= 5) | src/engine.cpp:2351 | 一致 | 盤點複核 |  |
| 447 | N engine核心逐行 | L2356 if (regColor(reg, col)) | src/engine.cpp:2356 | 一致 | 盤點複核 |  |
| 448 | N engine核心逐行 | L2357 for (int ch = 0; ch < 4; ++ch) rendered[ch] += cov * col[ch]; | src/engine.cpp:2357 | 一致 | 盤點複核 |  |
| 449 | N engine核心逐行 | L2360 // 壞像素：負 coverage 且節點>=5，或總和偏離>0.001（island | src/engine.cpp:2360 | 推定偏離 | 已知未修 |  |
| 450 | N engine核心逐行 | L2361 // 修正 parent=-1 時為 no-op，audit4）；片段>10 原版 assert， | src/engine.cpp:2361 | 一致 | 盤點複核 |  |
| 451 | N engine核心逐行 | L2364 bool bad = negBad // std::fabs(sumCov - 1.0) > 0.001 // fragList.size() > 10; | src/engine.cpp:2364 | 一致 | 盤點複核 |  |
| 452 | N engine核心逐行 | L2366 if (flaggedRegs) | src/engine.cpp:2366 | 一致 | 盤點複核 |  |
| 453 | N engine核心逐行 | L2367 for (auto& kv : fragList) | src/engine.cpp:2367 | 一致 | 盤點複核 |  |
| 454 | N engine核心逐行 | L2368 if (kv.first >= 0) flaggedRegs->insert(kv.first); | src/engine.cpp:2368 | 一致 | 盤點複核 |  |
| 455 | N engine核心逐行 | L2371 for (int ch = 0; ch < 4; ++ch) { double d = rendered[ch] - obs[ch]; E += 0.5 * d * d; } | src/engine.cpp:2371 | 一致 | 盤點複核 |  |
| 456 | N engine核心逐行 | L2372 // findPixelGradient（audit4）：逐 crumb 對（cur, next 或 run 首） | src/engine.cpp:2372 | 一致 | 盤點複核 |  |
| 457 | N engine核心逐行 | L2373 // 純量 s=0.5*sum_c color_reg[c]*(rendered-obs)[c]（parent=-1）； | src/engine.cpp:2373 | 一致 | 盤點複核 |  |
| 458 | N engine核心逐行 | L2376 if (addGrad) { | src/engine.cpp:2376 | 一致 | 盤點複核 |  |
| 459 | N engine核心逐行 | L2378 for (int ch = 0; ch < 4; ++ch) resid[ch] = rendered[ch] - obs[ch]; | src/engine.cpp:2378 | 一致 | 盤點複核 |  |
| 460 | N engine核心逐行 | L2381 if (c.id < 0 // c.chain < 0) return; | src/engine.cpp:2381 | 一致 | 盤點複核 |  |
| 461 | N engine核心逐行 | L2383 if (c.flags & 0x10) { e0 = c.idxB; e1 = c.idxNext; } | src/engine.cpp:2383 | 一致 | 盤點複核 |  |
| 462 | N engine核心逐行 | L2384 if (e0 < 0) return; | src/engine.cpp:2384 | 一致 | 盤點複核 |  |
| 463 | N engine核心逐行 | L2385 if (!(c.flags & 1)) { | src/engine.cpp:2385 | 一致 | 盤點複核 |  |
| 464 | N engine核心逐行 | L2390 if (e1 < 0) return; | src/engine.cpp:2390 | 一致 | 盤點複核 |  |
| 465 | N engine核心逐行 | L2394 if (((c.flags & 0x80) // p0.x == p1.x) && p0.y != p1.y) { | src/engine.cpp:2394 | 一致 | 盤點複核 |  |
| 466 | N engine核心逐行 | L2403 // audit5/16 防護（明示偏離，原版無守衛）：denom 為邊投影長， | src/engine.cpp:2403 | 推定偏離 | 已知未修 |  |
| 467 | N engine核心逐行 | L2405 // /denom/<1e-3px 跳過該 contrib（敏感度見 audit16 報告） | src/engine.cpp:2405 | 一致 | 盤點複核 |  |
| 468 | N engine核心逐行 | L2406 if (std::fabs(denom) < 0.001 // !std::isfinite(denom)) return; | src/engine.cpp:2406 | 一致 | 盤點複核 |  |
| 469 | N engine核心逐行 | L2416 for (auto& kv : fragList) { | src/engine.cpp:2416 | 一致 | 盤點複核 |  |
| 470 | N engine核心逐行 | L2419 if (!regColor(reg, col)) continue; | src/engine.cpp:2419 | 一致 | 盤點複核 |  |
| 471 | N engine核心逐行 | L2421 for (int ch = 0; ch < 4; ++ch) scalar += col[ch] * resid[ch]; | src/engine.cpp:2421 | 一致 | 盤點複核 |  |
| 472 | N engine核心逐行 | L2422 scalar *= 0.5; | src/engine.cpp:2422 | 一致 | 盤點複核 |  |
| 473 | N engine核心逐行 | L2424 for (size_t k = 0; k < poly.size(); ++k) { | src/engine.cpp:2424 | 一致 | 盤點複核 |  |
| 474 | N engine核心逐行 | L2427 contrib(cur, nxt, 1.0, scalar); | src/engine.cpp:2427 | 一致 | 盤點複核 |  |
| 475 | N engine核心逐行 | L2428 contrib(nxt, cur, -1.0, scalar); | src/engine.cpp:2428 | 一致 | 盤點複核 |  |
| 476 | N engine核心逐行 | L2441 // 無全域 smooth 門檻（audit2 B#121）：phase 以 is_enabled 逐一開關 | src/engine.cpp:2441 | 一致 | 盤點複核 |  |
| 477 | N engine核心逐行 | L2443 // audit14 絕對證據（dll.c L13480-13710 findPotential 逐 region 環 | src/engine.cpp:2443 | 一致 | 盤點複核 |  |
| 478 | N engine核心逐行 | L2445 // gm-air §2.3/2.4）：junction 節點是共享可動變數（edge/margin | src/engine.cpp:2445 | 一致 | 盤點複核 |  |
| 479 | N engine核心逐行 | L2446 // 由 clampAfterMove 釘/夾），且是各 region 環 prior triple 的 | src/engine.cpp:2446 | 推定偏離 | 已知未修 |  |
| 480 | N engine核心逐行 | L2447 // 中心。先前端點固定且無 triple 為 chain 模型偏離。改：同座標 | src/engine.cpp:2447 | 推定偏離 | 已知未修 |  |
| 481 | N engine核心逐行 | L2449 // audit15：junction triple 不是逐扇區 wedge，而是逐 region | src/engine.cpp:2449 | 一致 | 盤點複核 |  |
| 482 | N engine核心逐行 | L2456 for (size_t ci = 0; ci < chains.size(); ++ci) { | src/engine.cpp:2456 | 一致 | 盤點複核 |  |
| 483 | N engine核心逐行 | L2459 for (int i = 0; i < n; ++i) { | src/engine.cpp:2459 | 一致 | 盤點複核 |  |
| 484 | N engine核心逐行 | L2460 if (!chains[ci].closed && (i == 0 // i == n - 1)) { | src/engine.cpp:2460 | 一致 | 盤點複核 |  |
| 485 | N engine核心逐行 | L2466 if (it == endpointVar.end()) { | src/engine.cpp:2466 | 一致 | 盤點複核 |  |
| 486 | N engine核心逐行 | L2481 if (vars.empty()) return; | src/engine.cpp:2481 | 一致 | 盤點複核 |  |
| 487 | N engine核心逐行 | L2483 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2483 | 一致 | 盤點複核 |  |
| 488 | N engine核心逐行 | L2490 if (vid >= 0) return {xv[vid*2], xv[vid*2+1]}; | src/engine.cpp:2490 | 一致 | 盤點複核 |  |
| 489 | N engine核心逐行 | L2491 return chains[ci].pts[idx]; | src/engine.cpp:2491 | 一致 | 盤點複核 |  |
| 490 | N engine核心逐行 | L2493 // air region = 連通 component，target=原始像素數（確定） | src/engine.cpp:2493 | 一致 | 盤點複核 |  |
| 491 | N engine核心逐行 | L2501 for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) { | src/engine.cpp:2501 | 一致 | 盤點複核 |  |
| 492 | N engine核心逐行 | L2503 if (label[i] < 0 // comp[i] >= 0) continue; | src/engine.cpp:2503 | 一致 | 盤點複核 |  |
| 493 | N engine核心逐行 | L2507 while (!stack.empty()) { | src/engine.cpp:2507 | 一致 | 盤點複核 |  |
| 494 | N engine核心逐行 | L2511 for (int d = 0; d < 4; ++d) { | src/engine.cpp:2511 | 一致 | 盤點複核 |  |
| 495 | N engine核心逐行 | L2513 if (nx < 0 // ny < 0 // nx >= img.width // ny >= img.height) continue; | src/engine.cpp:2513 | 一致 | 盤點複核 |  |
| 496 | N engine核心逐行 | L2515 if (comp[ni] < 0 && label[ni] == label[i]) { comp[ni] = id; stack.push_back((int)ni); } | src/engine.cpp:2515 | 一致 | 盤點複核 |  |
| 497 | N engine核心逐行 | L2520 const double airWeight = st.ep.airPressureWeight; // audit11 preset 消費者（全 5） | src/engine.cpp:2520 | 一致 | 盤點複核 |  |
| 498 | N engine核心逐行 | L2521 // anti-inversion 狀態（audit4 B#82）：antiPrior=node+29 bit0x10、 | src/engine.cpp:2521 | 一致 | 盤點複核 |  |
| 499 | N engine核心逐行 | L2528 // flagInversionNodesForRegion 完整判定（align3，證據： | src/engine.cpp:2528 | 一致 | 盤點複核 |  |
| 500 | N engine核心逐行 | L2529 // residual-gm-air §2.4 + 偽C L20975-21360/L24389/L24769/L24988 | src/engine.cpp:2529 | 一致 | 盤點複核 |  |
| 501 | N engine核心逐行 | L2534 // 映射（架構差明示）：region 環由 chain comp 兩側組環， | src/engine.cpp:2534 | 推定偏離 | 已知未修 |  |
| 502 | N engine核心逐行 | L2536 // audit14：端點已為共享可動變數，標記計入 junction 節點。 | src/engine.cpp:2536 | 一致 | 盤點複核 |  |
| 503 | N engine核心逐行 | L2537 // audit15 外環模型（絕對證據）：BoundaryTracer::execute | src/engine.cpp:2537 | 一致 | 盤點複核 |  |
| 504 | N engine核心逐行 | L2538 // （dll.c L11310）逐 segment 只在首次遇到且 region 節點數=0 | src/engine.cpp:2538 | 一致 | 盤點複核 |  |
| 505 | N engine核心逐行 | L2541 // （residual-gm-air §1.4/§1.6），island 由 parent coverage | src/engine.cpp:2541 | 一致 | 盤點複核 |  |
| 506 | N engine核心逐行 | L2542 // 修正（§1.7）。故 region 環＝元件外環（有號面積>0）， | src/engine.cpp:2542 | 一致 | 盤點複核 |  |
| 507 | N engine核心逐行 | L2547 // 與 audit14 wedge 爆炸同型）；正面積環數恰等於 segment | src/engine.cpp:2547 | 一致 | 盤點複核 |  |
| 508 | N engine核心逐行 | L2551 // (node j,node j+2)、中心 node i+1（更正舊推定）。 | src/engine.cpp:2551 | 推定偏離 | 已知未修 |  |
| 509 | N engine核心逐行 | L2562 if (!c.closed && (idx == 0 // idx == (int)c.pts.size() - 1)) { | src/engine.cpp:2562 | 一致 | 盤點複核 |  |
| 510 | N engine核心逐行 | L2569 if (it != nodeByKey.end()) return it->second; | src/engine.cpp:2569 | 一致 | 盤點複核 |  |
| 511 | N engine核心逐行 | L2577 for (int ci = 0; ci < (int)chains.size(); ++ci) { | src/engine.cpp:2577 | 一致 | 盤點複核 |  |
| 512 | N engine核心逐行 | L2579 if (chains[ci].compLeft != chains[ci].compRight) | src/engine.cpp:2579 | 一致 | 盤點複核 |  |
| 513 | N engine核心逐行 | L2585 return u.second ? c.pts[n - 1 - k] : c.pts[k]; | src/engine.cpp:2585 | 一致 | 盤點複核 |  |
| 514 | N engine核心逐行 | L2587 for (auto& kv : usesByShape) { | src/engine.cpp:2587 | 一致 | 盤點複核 |  |
| 515 | N engine核心逐行 | L2590 for (size_t s = 0; s < uses.size(); ++s) { | src/engine.cpp:2590 | 一致 | 盤點複核 |  |
| 516 | N engine核心逐行 | L2591 if (used[s]) continue; | src/engine.cpp:2591 | 一致 | 盤點複核 |  |
| 517 | N engine核心逐行 | L2594 for (int guard = 0; guard <= (int)uses.size(); ++guard) { | src/engine.cpp:2594 | 推定偏離 | 已知未修 |  |
| 518 | N engine核心逐行 | L2599 if (guard == 0) { | src/engine.cpp:2599 | 推定偏離 | 已知未修 |  |
| 519 | N engine核心逐行 | L2605 for (int k = 0; k < cnt; ++k) { | src/engine.cpp:2605 | 一致 | 盤點複核 |  |
| 520 | N engine核心逐行 | L2609 if (c.closed) break; | src/engine.cpp:2609 | 一致 | 盤點複核 |  |
| 521 | N engine核心逐行 | L2612 for (size_t t = 0; t < uses.size(); ++t) { | src/engine.cpp:2612 | 一致 | 盤點複核 |  |
| 522 | N engine核心逐行 | L2613 if (used[t]) continue; | src/engine.cpp:2613 | 一致 | 盤點複核 |  |
| 523 | N engine核心逐行 | L2615 if (st.x == end.x && st.y == end.y) { nxt = t; break; } | src/engine.cpp:2615 | 一致 | 盤點複核 |  |
| 524 | N engine核心逐行 | L2617 if (nxt == uses.size()) break; | src/engine.cpp:2617 | 一致 | 盤點複核 |  |
| 525 | N engine核心逐行 | L2620 if (loop.nodes.size() >= 2) antiLoops.push_back(std::move(loop)); | src/engine.cpp:2620 | 一致 | 盤點複核 |  |
| 526 | N engine核心逐行 | L2625 for (auto& loop : antiLoops) { | src/engine.cpp:2625 | 一致 | 盤點複核 |  |
| 527 | N engine核心逐行 | L2628 for (int i = 0; i < n; ++i) { | src/engine.cpp:2628 | 一致 | 盤點複核 |  |
| 528 | N engine核心逐行 | L2633 if (area2 > 0) outer.push_back(std::move(loop)); | src/engine.cpp:2633 | 一致 | 盤點複核 |  |
| 529 | N engine核心逐行 | L2638 for (int r = 0; r < (int)antiLoops.size(); ++r) | src/engine.cpp:2638 | 一致 | 盤點複核 |  |
| 530 | N engine核心逐行 | L2639 for (int j = 0; j < (int)antiLoops[r].nodes.size(); ++j) | src/engine.cpp:2639 | 一致 | 盤點複核 |  |
| 531 | N engine核心逐行 | L2646 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:2646 | 一致 | 盤點複核 |  |
| 532 | N engine核心逐行 | L2648 if (loop.nodes.size() >= 2) { | src/engine.cpp:2648 | 一致 | 盤點複核 |  |
| 533 | N engine核心逐行 | L2652 double fx = (a.x + b.x) / 2 - 0.6 * dir.y; | src/engine.cpp:2652 | 一致 | 盤點複核 |  |
| 534 | N engine核心逐行 | L2653 double fy = (a.y + b.y) / 2 + 0.6 * dir.x; | src/engine.cpp:2653 | 一致 | 盤點複核 |  |
| 535 | N engine核心逐行 | L2655 if (px >= 0 && py >= 0 && px < img.width && py < img.height) { | src/engine.cpp:2655 | 一致 | 盤點複核 |  |
| 536 | N engine核心逐行 | L2657 if (comp >= 0) ringPix[ri] = airRegions[comp].pixelCount; | src/engine.cpp:2657 | 一致 | 盤點複核 |  |
| 537 | N engine核心逐行 | L2660 if (ringPix[ri] >= 1000000 && !loop.identities.empty()) { | src/engine.cpp:2660 | 一致 | 盤點複核 |  |
| 538 | N engine核心逐行 | L2662 for (int v : label) if (v == loop.identities[0]) cnt++; | src/engine.cpp:2662 | 一致 | 盤點複核 |  |
| 539 | N engine核心逐行 | L2663 if (cnt > 0) ringPix[ri] = cnt; | src/engine.cpp:2663 | 一致 | 盤點複核 |  |
| 540 | N engine核心逐行 | L2669 for (size_t ri = 0; ri < antiLoops.size(); ++ri) | src/engine.cpp:2669 | 一致 | 盤點複核 |  |
| 541 | N engine核心逐行 | L2673 // 並排邊界兩次；取代 audit13 antiMult 雙側與 audit14 | src/engine.cpp:2673 | 一致 | 盤點複核 |  |
| 542 | N engine核心逐行 | L2677 for (auto& loop : antiLoops) { | src/engine.cpp:2677 | 一致 | 盤點複核 |  |
| 543 | N engine核心逐行 | L2679 for (int i = 0; i < n; ++i) { | src/engine.cpp:2679 | 一致 | 盤點複核 |  |
| 544 | N engine核心逐行 | L2682 if (vid >= 0) | src/engine.cpp:2682 | 一致 | 盤點複核 |  |
| 545 | N engine核心逐行 | L2690 return pointAt(xv, antiNodes[node].chain, antiNodes[node].idx); | src/engine.cpp:2690 | 一致 | 盤點複核 |  |
| 546 | N engine核心逐行 | L2695 if (std::fabs(unitDir.x * d.y - unitDir.y * d.x) >= 0.0001) return false; | src/engine.cpp:2695 | 一致 | 盤點複核 |  |
| 547 | N engine核心逐行 | L2697 if (proj < 0.0 // std::hypot(b.x - a.x, b.y - a.y) < proj) { | src/engine.cpp:2697 | 一致 | 盤點複核 |  |
| 548 | N engine核心逐行 | L2698 if (dotP(d, d) >= 0.00000001) { | src/engine.cpp:2698 | 一致 | 盤點複核 |  |
| 549 | N engine核心逐行 | L2700 return dotP(e, e) < 0.00000001; | src/engine.cpp:2700 | 一致 | 盤點複核 |  |
| 550 | N engine核心逐行 | L2703 return true; | src/engine.cpp:2703 | 一致 | 盤點複核 |  |
| 551 | N engine核心逐行 | L2710 if (cr == 0.0) return 0; | src/engine.cpp:2710 | 一致 | 盤點複核 |  |
| 552 | N engine核心逐行 | L2714 return l > 0 ? Point{v.x / l, v.y / l} : v; | src/engine.cpp:2714 | 一致 | 盤點複核 |  |
| 553 | N engine核心逐行 | L2717 if (pointOnSeg(p1, p3, p4, u2) // pointOnSeg(p2, p3, p4, u2) // | src/engine.cpp:2717 | 一致 | 盤點複核 |  |
| 554 | N engine核心逐行 | L2719 return sign; | src/engine.cpp:2719 | 一致 | 盤點複核 |  |
| 555 | N engine核心逐行 | L2723 if (cr < 0) { cr = -cr; v40 = -v40; v41 = -v41; } | src/engine.cpp:2723 | 一致 | 盤點複核 |  |
| 556 | N engine核心逐行 | L2724 if (v40 <= 0.0 // cr <= v40 // v41 <= 0.0 // cr <= v41) return 0; | src/engine.cpp:2724 | 一致 | 盤點複核 |  |
| 557 | N engine核心逐行 | L2725 return 2 * sign; | src/engine.cpp:2725 | 一致 | 盤點複核 |  |
| 558 | N engine核心逐行 | L2733 return l > 0 ? Point{d.x / l, d.y / l} : d; | src/engine.cpp:2733 | 一致 | 盤點複核 |  |
| 559 | N engine核心逐行 | L2735 return interSign(norm(p1), norm(p2), norm(p3), norm(p4)); | src/engine.cpp:2735 | 一致 | 盤點複核 |  |
| 560 | N engine核心逐行 | L2741 if (v17 == 0.0) return 0; | src/engine.cpp:2741 | 一致 | 盤點複核 |  |
| 561 | N engine核心逐行 | L2742 if (std::fabs((b.y - origin.y) * dir.x - (b.x - origin.x) * dir.y) < 0.0001 // | src/engine.cpp:2742 | 一致 | 盤點複核 |  |
| 562 | N engine核心逐行 | L2743 std::fabs((a.y - origin.y) * dir.x - (a.x - origin.x) * dir.y) < 0.0001) | src/engine.cpp:2743 | 一致 | 盤點複核 |  |
| 563 | N engine核心逐行 | L2744 return v17 > 0 ? 1 : -1; | src/engine.cpp:2744 | 一致 | 盤點複核 |  |
| 564 | N engine核心逐行 | L2748 if (v17 > 0) { | src/engine.cpp:2748 | 一致 | 盤點複核 |  |
| 565 | N engine核心逐行 | L2749 if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0; | src/engine.cpp:2749 | 一致 | 盤點複核 |  |
| 566 | N engine核心逐行 | L2752 if (v23 > 0.0 // v24 >= 0.0) return 0; | src/engine.cpp:2752 | 一致 | 盤點複核 |  |
| 567 | N engine核心逐行 | L2753 if (v24 <= v17) return 0; | src/engine.cpp:2753 | 一致 | 盤點複核 |  |
| 568 | N engine核心逐行 | L2760 if (n <= 2) return 2; | src/engine.cpp:2760 | 一致 | 盤點複核 |  |
| 569 | N engine核心逐行 | L2766 return l > 0 ? Point{v.x / l, v.y / l} : v; | src/engine.cpp:2766 | 一致 | 盤點複核 |  |
| 570 | N engine核心逐行 | L2772 if (dotP(candA, candA) > dotP(candB, candB)) { | src/engine.cpp:2772 | 一致 | 盤點複核 |  |
| 571 | N engine核心逐行 | L2773 if (w.y * u.x - u.y * w.x > 0.0) candA = {-candA.x, -candA.y}; | src/engine.cpp:2773 | 一致 | 盤點複核 |  |
| 572 | N engine核心逐行 | L2779 if (nl > 0) normal = {normal.x / nl, normal.y / nl}; | src/engine.cpp:2779 | 一致 | 盤點複核 |  |
| 573 | N engine核心逐行 | L2781 for (int k = 1; k <= n - 2; ++k) { | src/engine.cpp:2781 | 一致 | 盤點複核 |  |
| 574 | N engine核心逐行 | L2786 return (sum & 1) == 0 ? 2 - sum : 2; // 奇數原版記 bad parity 回 2 | src/engine.cpp:2786 | 一致 | 盤點複核 |  |
| 575 | N engine核心逐行 | L2794 if (!antiNodeBit1[node]) { | src/engine.cpp:2794 | 一致 | 盤點複核 |  |
| 576 | N engine核心逐行 | L2797 if (vid >= 0) newly++; | src/engine.cpp:2797 | 一致 | 盤點複核 |  |
| 577 | N engine核心逐行 | L2800 if (vid >= 0) { antiPrior[vid] = 1; antiCount[vid] = 3; } | src/engine.cpp:2800 | 一致 | 盤點複核 |  |
| 578 | N engine核心逐行 | L2802 for (int r = 0; r < (int)antiLoops.size(); ++r) { | src/engine.cpp:2802 | 一致 | 盤點複核 |  |
| 579 | N engine核心逐行 | L2804 if (onlyRegs) { | src/engine.cpp:2804 | 一致 | 盤點複核 |  |
| 580 | N engine核心逐行 | L2806 for (int idv : loop.identities) if (onlyRegs->count(idv)) hit = true; | src/engine.cpp:2806 | 一致 | 盤點複核 |  |
| 581 | N engine核心逐行 | L2807 if (!hit) continue; | src/engine.cpp:2807 | 一致 | 盤點複核 |  |
| 582 | N engine核心逐行 | L2812 for (int node : loop.nodes) { | src/engine.cpp:2812 | 一致 | 盤點複核 |  |
| 583 | N engine核心逐行 | L2815 if (vid >= 0) antiPrior[vid] = 0; | src/engine.cpp:2815 | 一致 | 盤點複核 |  |
| 584 | N engine核心逐行 | L2818 for (int i = 0; i < n; ++i) { | src/engine.cpp:2818 | 一致 | 盤點複核 |  |
| 585 | N engine核心逐行 | L2822 for (auto& app : antiApps[ni]) { | src/engine.cpp:2822 | 一致 | 盤點複核 |  |
| 586 | N engine核心逐行 | L2828 if (r2 == r && nj1 == ni1) { | src/engine.cpp:2828 | 一致 | 盤點複核 |  |
| 587 | N engine核心逐行 | L2835 } else if (ni != nj && ni != nj1 && ni1 != nj && ni1 != nj1) { | src/engine.cpp:2835 | 一致 | 盤點複核 |  |
| 588 | N engine核心逐行 | L2839 if (r2 == r) v28 += s; | src/engine.cpp:2839 | 一致 | 盤點複核 |  |
| 589 | N engine核心逐行 | L2843 if (v100 != 0) { | src/engine.cpp:2843 | 一致 | 盤點複核 |  |
| 590 | N engine核心逐行 | L2846 } else if (base + v108 != 0) { | src/engine.cpp:2846 | 一致 | 盤點複核 |  |
| 591 | N engine核心逐行 | L2848 if (++v109 > 20) { | src/engine.cpp:2848 | 一致 | 盤點複核 |  |
| 592 | N engine核心逐行 | L2858 return newly; | src/engine.cpp:2858 | 一致 | 盤點複核 |  |
| 593 | N engine核心逐行 | L2862 for (int& c : antiCount) if (c > 1) { c--; decayed++; } | src/engine.cpp:2862 | 一致 | 盤點複核 |  |
| 594 | N engine核心逐行 | L2863 return decayed; | src/engine.cpp:2863 | 一致 | 盤點複核 |  |
| 595 | N engine核心逐行 | L2866 if (gmFlaggedRegs.empty()) return 0; | src/engine.cpp:2866 | 一致 | 盤點複核 |  |
| 596 | N engine核心逐行 | L2869 return detectAnti(xv, &regs); | src/engine.cpp:2869 | 一致 | 盤點複核 |  |
| 597 | N engine核心逐行 | L2873 // 節點仍自由（audit2 B#81；segment 身分現架構無，局部映射為 | src/engine.cpp:2873 | 一致 | 盤點複核 |  |
| 598 | N engine核心逐行 | L2876 // afterMove clamp（audit2 B#146）：edge 節點釘一座標；margin 只夾 | src/engine.cpp:2876 | 推定偏離 | 已知未修 |  |
| 599 | N engine核心逐行 | L2877 // 初始近邊（<1.1 或 >dim-1.1）節點入 [0.01, dim-0.01] | src/engine.cpp:2877 | 一致 | 盤點複核 |  |
| 600 | N engine核心逐行 | L2878 auto clampAfterMove = [&](std::vector<double>& xv) { | src/engine.cpp:2878 | 推定偏離 | 已知未修 |  |
| 601 | N engine核心逐行 | L2879 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2879 | 一致 | 盤點複核 |  |
| 602 | N engine核心逐行 | L2883 if (ox <= 0) xv[i*2] = 0; | src/engine.cpp:2883 | 一致 | 盤點複核 |  |
| 603 | N engine核心逐行 | L2884 else if (ox >= img.width) xv[i*2] = img.width; | src/engine.cpp:2884 | 一致 | 盤點複核 |  |
| 604 | N engine核心逐行 | L2885 if (oy <= 0) xv[i*2+1] = 0; | src/engine.cpp:2885 | 一致 | 盤點複核 |  |
| 605 | N engine核心逐行 | L2886 else if (oy >= img.height) xv[i*2+1] = img.height; | src/engine.cpp:2886 | 一致 | 盤點複核 |  |
| 606 | N engine核心逐行 | L2887 // audit3 B#156-158：margin 節點級判定，任一軸近邊雙軸 clamp， | src/engine.cpp:2887 | 推定偏離 | 已知未修 |  |
| 607 | N engine核心逐行 | L2889 if (!edgeX && !edgeY && | src/engine.cpp:2889 | 一致 | 盤點複核 |  |
| 608 | N engine核心逐行 | L2890 (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.height - 1.1)) { | src/engine.cpp:2890 | 一致 | 盤點複核 |  |
| 609 | N engine核心逐行 | L2891 xv[i*2] = std::max(0.01, std::min(img.width - 0.01, xv[i*2])); | src/engine.cpp:2891 | 一致 | 盤點複核 |  |
| 610 | N engine核心逐行 | L2892 xv[i*2+1] = std::max(0.01, std::min(img.height - 0.01, xv[i*2+1])); | src/engine.cpp:2892 | 一致 | 盤點複核 |  |
| 611 | N engine核心逐行 | L2896 for (int phase = 0; phase < 3; ++phase) { | src/engine.cpp:2896 | 一致 | 盤點複核 |  |
| 612 | N engine核心逐行 | L2897 if (g_progress) g_progress->triggerFine(2, 8, phase, 3); // audit5 CSM phase2 fine（映射：phas | src/engine.cpp:2897 | 一致 | 盤點複核 |  |
| 613 | N engine核心逐行 | L2898 if (st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed)) break; // audit4 內層取消 | src/engine.cpp:2898 | 一致 | 盤點複核 |  |
| 614 | N engine核心逐行 | L2899 if (!st.ep.phaseEnabled[phase]) continue; | src/engine.cpp:2899 | 一致 | 盤點複核 |  |
| 615 | N engine核心逐行 | L2902 // audit4 B#169：原版 measurement>2 或 prior 非 0/1/3 印錯 exit； | src/engine.cpp:2902 | 一致 | 盤點複核 |  |
| 616 | N engine核心逐行 | L2903 // 函式庫層改跳過該 phase（明示偏離，不靜默走 Angular/GM） | src/engine.cpp:2903 | 推定偏離 | 已知未修 |  |
| 617 | N engine核心逐行 | L2904 if ((unsigned)measType > 2 // | src/engine.cpp:2904 | 一致 | 盤點複核 |  |
| 618 | N engine核心逐行 | L2906 double priorStrength = st.ep.priorStrengths[phase]; // audit5: advanced 插值已覆寫 ep，basic 用 p | src/engine.cpp:2906 | 一致 | 盤點複核 |  |
| 619 | N engine核心逐行 | L2910 Point d = subP(e2, e1); // ce_step=1（audit16坐實:ContourElement ctor +8=1, dll.c L20549; AA僅 | src/engine.cpp:2910 | 一致 | 盤點複核 |  |
| 620 | N engine核心逐行 | L2911 return dotP(d, d); | src/engine.cpp:2911 | 一致 | 盤點複核 |  |
| 621 | N engine核心逐行 | L2916 if (l1 < 1e-12 // l2 < 1e-12) return 0.0; | src/engine.cpp:2916 | 一致 | 盤點複核 |  |
| 622 | N engine核心逐行 | L2918 return std::sqrt(std::max(0.0, 2 - 2 * cosT + 0.001)) + | src/engine.cpp:2918 | 一致 | 盤點複核 |  |
| 623 | N engine核心逐行 | L2923 if (grad) std::fill(grad->begin(), grad->end(), 0.0); | src/engine.cpp:2923 | 一致 | 盤點複核 |  |
| 624 | N engine核心逐行 | L2925 // prior 項（audit15 外環模型）：findPotential 逐 | src/engine.cpp:2925 | 一致 | 盤點複核 |  |
| 625 | N engine核心逐行 | L2926 // region 外環、逐環節點 triple 累加（dll.c | src/engine.cpp:2926 | 一致 | 盤點複核 |  |
| 626 | N engine核心逐行 | L2928 // 不是逐扇區 wedge（audit14 暫緩項就此結案：乾淨 | src/engine.cpp:2928 | 一致 | 盤點複核 |  |
| 627 | N engine核心逐行 | L2932 // 取代 audit13 chain 雙側計數（島邊界雙計為偏離）。 | src/engine.cpp:2932 | 推定偏離 | 已知未修 |  |
| 628 | N engine核心逐行 | L2935 // 影響，分支序證據同 audit13）。prior_types 1 原版 | src/engine.cpp:2935 | 一致 | 盤點複核 |  |
| 629 | N engine核心逐行 | L2936 // sqrt assert abort，大 region 不加（明示偏離）。 | src/engine.cpp:2936 | 推定偏離 | 已知未修 |  |
| 630 | N engine核心逐行 | L2937 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:2937 | 一致 | 盤點複核 |  |
| 631 | N engine核心逐行 | L2941 for (int i = 0; i < n; ++i) { | src/engine.cpp:2941 | 一致 | 盤點複核 |  |
| 632 | N engine核心逐行 | L2947 for (int k = 0; k < 3; ++k) | src/engine.cpp:2947 | 一致 | 盤點複核 |  |
| 633 | N engine核心逐行 | L2952 if (small // priorType == 0) | src/engine.cpp:2952 | 一致 | 盤點複核 |  |
| 634 | N engine核心逐行 | L2953 return quadTerm(q0, q1, q2); | src/engine.cpp:2953 | 一致 | 盤點複核 |  |
| 635 | N engine核心逐行 | L2954 if (priorType == 1 // punctSkip) return 0.0; | src/engine.cpp:2954 | 一致 | 盤點複核 |  |
| 636 | N engine核心逐行 | L2955 return angularTerm(q0, q1, q2); | src/engine.cpp:2955 | 一致 | 盤點複核 |  |
| 637 | N engine核心逐行 | L2959 for (int k = 0; k < 3; ++k) { | src/engine.cpp:2959 | 一致 | 盤點複核 |  |
| 638 | N engine核心逐行 | L2961 if (vid < 0 // fixed[vid]) continue; | src/engine.cpp:2961 | 一致 | 盤點複核 |  |
| 639 | N engine核心逐行 | L2963 for (int j = 0; j < k; ++j) | src/engine.cpp:2963 | 一致 | 盤點複核 |  |
| 640 | N engine核心逐行 | L2964 if (vids[j] == vid) dup = true; | src/engine.cpp:2964 | 一致 | 盤點複核 |  |
| 641 | N engine核心逐行 | L2965 if (dup) continue; | src/engine.cpp:2965 | 一致 | 盤點複核 |  |
| 642 | N engine核心逐行 | L2966 for (int axis = 0; axis < 2; ++axis) { | src/engine.cpp:2966 | 一致 | 盤點複核 |  |
| 643 | N engine核心逐行 | L2968 for (int j = 0; j < 3; ++j) | src/engine.cpp:2968 | 一致 | 盤點複核 |  |
| 644 | N engine核心逐行 | L2969 if (vids[j] == vid) { | src/engine.cpp:2969 | 一致 | 盤點複核 |  |
| 645 | N engine核心逐行 | L2970 if (axis == 0) pts3[j].x += eps; | src/engine.cpp:2970 | 一致 | 盤點複核 |  |
| 646 | N engine核心逐行 | L2974 for (int j = 0; j < 3; ++j) pts3[j] = save[j]; | src/engine.cpp:2974 | 一致 | 盤點複核 |  |
| 647 | N engine核心逐行 | L2975 for (int j = 0; j < 3; ++j) | src/engine.cpp:2975 | 一致 | 盤點複核 |  |
| 648 | N engine核心逐行 | L2976 if (vids[j] == vid) { | src/engine.cpp:2976 | 一致 | 盤點複核 |  |
| 649 | N engine核心逐行 | L2977 if (axis == 0) pts3[j].x -= eps; | src/engine.cpp:2977 | 一致 | 盤點複核 |  |
| 650 | N engine核心逐行 | L2981 for (int j = 0; j < 3; ++j) pts3[j] = save[j]; | src/engine.cpp:2981 | 一致 | 盤點複核 |  |
| 651 | N engine核心逐行 | L2990 if (measType == 0) { | src/engine.cpp:2990 | 一致 | 盤點複核 |  |
| 652 | N engine核心逐行 | L2991 // 逐全部 node Σ/moved/²，不跳 fixed（audit2 B#138） | src/engine.cpp:2991 | 一致 | 盤點複核 |  |
| 653 | N engine核心逐行 | L2992 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2992 | 一致 | 盤點複核 |  |
| 654 | N engine核心逐行 | L2995 if (grad) { (*grad)[i*2] += 2*dx; (*grad)[i*2+1] += 2*dy; } | src/engine.cpp:2995 | 一致 | 盤點複核 |  |
| 655 | N engine核心逐行 | L2997 } else if (measType == 2) { | src/engine.cpp:2997 | 一致 | 盤點複核 |  |
| 656 | N engine核心逐行 | L2998 // type2（audit2 B#140）：Σ max(0,/moved/-0.7)²， | src/engine.cpp:2998 | 一致 | 盤點複核 |  |
| 657 | N engine核心逐行 | L2999 // 梯度 2(1-0.7//moved/)·moved（/moved/>0.7 才有） | src/engine.cpp:2999 | 一致 | 盤點複核 |  |
| 658 | N engine核心逐行 | L3000 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:3000 | 一致 | 盤點複核 |  |
| 659 | N engine核心逐行 | L3003 if (len > 0.7) { | src/engine.cpp:3003 | 一致 | 盤點複核 |  |
| 660 | N engine核心逐行 | L3004 double excess = len - 0.7; | src/engine.cpp:3004 | 一致 | 盤點複核 |  |
| 661 | N engine核心逐行 | L3007 double coef = 2 * (1 - 0.7 / len); | src/engine.cpp:3007 | 一致 | 盤點複核 |  |
| 662 | N engine核心逐行 | L3013 } else if (measType == 1) { | src/engine.cpp:3013 | 一致 | 盤點複核 |  |
| 663 | N engine核心逐行 | L3014 // GenerativeModel crumb 能量 + 解析梯度（audit4）； | src/engine.cpp:3014 | 一致 | 盤點複核 |  |
| 664 | N engine核心逐行 | L3020 if (vid < 0 // fixed[vid]) return; | src/engine.cpp:3020 | 一致 | 盤點複核 |  |
| 665 | N engine核心逐行 | L3026 [&](int ci, int idx) { return pointAt(xv, ci, idx); }, | src/engine.cpp:3026 | 一致 | 盤點複核 |  |
| 666 | N engine核心逐行 | L3029 // air pressure（確定）：逐 region pixelCount<=7， | src/engine.cpp:3029 | 一致 | 盤點複核 |  |
| 667 | N engine核心逐行 | L3031 // （updateArea 逐外環，audit15 取代 chain 符號組裝）， | src/engine.cpp:3031 | 一致 | 盤點複核 |  |
| 668 | N engine核心逐行 | L3033 // §2.2 逐邊分發；符號以能量解析梯度為準： | src/engine.cpp:3033 | 一致 | 盤點複核 |  |
| 669 | N engine核心逐行 | L3034 // node i += 純量*0.5*(p_next.y,-p_next.x)、 | src/engine.cpp:3034 | 一致 | 盤點複核 |  |
| 670 | N engine核心逐行 | L3035 // node next += 純量*0.5*(-p_i.y,p_i.x)）。 | src/engine.cpp:3035 | 一致 | 盤點複核 |  |
| 671 | N engine核心逐行 | L3036 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:3036 | 一致 | 盤點複核 |  |
| 672 | N engine核心逐行 | L3037 if (ringPix[ri] <= 0 // ringPix[ri] > 7) continue; | src/engine.cpp:3037 | 一致 | 盤點複核 |  |
| 673 | N engine核心逐行 | L3041 for (int i = 0; i < n; ++i) { | src/engine.cpp:3041 | 一致 | 盤點複核 |  |
| 674 | N engine核心逐行 | L3044 area += 0.5 * (a.x * b.y - b.x * a.y); | src/engine.cpp:3044 | 一致 | 盤點複核 |  |
| 675 | N engine核心逐行 | L3051 for (int i = 0; i < n; ++i) { | src/engine.cpp:3051 | 一致 | 盤點複核 |  |
| 676 | N engine核心逐行 | L3056 if (vidA >= 0 && !fixed[vidA]) { | src/engine.cpp:3056 | 一致 | 盤點複核 |  |
| 677 | N engine核心逐行 | L3057 (*grad)[vidA*2] += scalar * (0.5 * b.y); | src/engine.cpp:3057 | 一致 | 盤點複核 |  |
| 678 | N engine核心逐行 | L3058 (*grad)[vidA*2+1] += scalar * (-0.5 * b.x); | src/engine.cpp:3058 | 一致 | 盤點複核 |  |
| 679 | N engine核心逐行 | L3060 if (vidB >= 0 && !fixed[vidB]) { | src/engine.cpp:3060 | 一致 | 盤點複核 |  |
| 680 | N engine核心逐行 | L3061 (*grad)[vidB*2] += scalar * (-0.5 * a.y); | src/engine.cpp:3061 | 一致 | 盤點複核 |  |
| 681 | N engine核心逐行 | L3062 (*grad)[vidB*2+1] += scalar * (0.5 * a.x); | src/engine.cpp:3062 | 一致 | 盤點複核 |  |
| 682 | N engine核心逐行 | L3067 // anti-inversion 附加項（audit4）：antiPrior 置位額外 | src/engine.cpp:3067 | 一致 | 盤點複核 |  |
| 683 | N engine核心逐行 | L3068 // 1.5*Quadratic（附加非取代），逐外環出現 triple 計 | src/engine.cpp:3068 | 一致 | 盤點複核 |  |
| 684 | N engine核心逐行 | L3069 // （audit15）；anti meas 1.5*antiCount*/moved/^2 逐 | src/engine.cpp:3069 | 一致 | 盤點複核 |  |
| 685 | N engine核心逐行 | L3073 Point d = subP(e2, e1); // ce_step=1（audit16坐實:ContourElement ctor +8=1, dll.c L20549; AA僅 | src/engine.cpp:3073 | 一致 | 盤點複核 |  |
| 686 | N engine核心逐行 | L3074 return dotP(d, d); | src/engine.cpp:3074 | 一致 | 盤點複核 |  |
| 687 | N engine核心逐行 | L3076 for (size_t vi = 0; vi < vars.size(); ++vi) { | src/engine.cpp:3076 | 一致 | 盤點複核 |  |
| 688 | N engine核心逐行 | L3077 if (!antiPrior[vi] && antiCount[vi] <= 0) continue; | src/engine.cpp:3077 | 一致 | 盤點複核 |  |
| 689 | N engine核心逐行 | L3080 if (antiPrior[vi]) { | src/engine.cpp:3080 | 一致 | 盤點複核 |  |
| 690 | N engine核心逐行 | L3081 for (auto& rt : ringTriplesByVid[vi]) { | src/engine.cpp:3081 | 一致 | 盤點複核 |  |
| 691 | N engine核心逐行 | L3084 for (int k = 0; k < 3; ++k) { | src/engine.cpp:3084 | 一致 | 盤點複核 |  |
| 692 | N engine核心逐行 | L3091 for (auto& t : triples) | src/engine.cpp:3091 | 一致 | 盤點複核 |  |
| 693 | N engine核心逐行 | L3093 quad(t.p[0], t.p[1], t.p[2]); // audit11 | src/engine.cpp:3093 | 一致 | 盤點複核 |  |
| 694 | N engine核心逐行 | L3096 E += st.ep.antiInvMeasScale * antiCount[vi] * (dxm*dxm + dym*dym); // audit11 | src/engine.cpp:3096 | 一致 | 盤點複核 |  |
| 695 | N engine核心逐行 | L3097 if (grad && antiPrior[vi]) { | src/engine.cpp:3097 | 一致 | 盤點複核 |  |
| 696 | N engine核心逐行 | L3100 for (auto& t : triples) { | src/engine.cpp:3100 | 一致 | 盤點複核 |  |
| 697 | N engine核心逐行 | L3101 for (int k = 0; k < 3; ++k) { | src/engine.cpp:3101 | 一致 | 盤點複核 |  |
| 698 | N engine核心逐行 | L3103 if (vid < 0 // fixed[vid]) continue; | src/engine.cpp:3103 | 一致 | 盤點複核 |  |
| 699 | N engine核心逐行 | L3105 for (int j = 0; j < k; ++j) | src/engine.cpp:3105 | 一致 | 盤點複核 |  |
| 700 | N engine核心逐行 | L3106 if (t.vid[j] == vid) dup = true; | src/engine.cpp:3106 | 一致 | 盤點複核 |  |
| 701 | N engine核心逐行 | L3107 if (dup) continue; | src/engine.cpp:3107 | 一致 | 盤點複核 |  |
| 702 | N engine核心逐行 | L3108 for (int axis = 0; axis < 2; ++axis) { | src/engine.cpp:3108 | 一致 | 盤點複核 |  |
| 703 | N engine核心逐行 | L3110 for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) { | src/engine.cpp:3110 | 一致 | 盤點複核 |  |
| 704 | N engine核心逐行 | L3111 if (axis == 0) t.p[j].x += eps; else t.p[j].y += eps; | src/engine.cpp:3111 | 一致 | 盤點複核 |  |
| 705 | N engine核心逐行 | L3114 for (int j = 0; j < 3; ++j) t.p[j] = save[j]; | src/engine.cpp:3114 | 一致 | 盤點複核 |  |
| 706 | N engine核心逐行 | L3115 for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) { | src/engine.cpp:3115 | 一致 | 盤點複核 |  |
| 707 | N engine核心逐行 | L3116 if (axis == 0) t.p[j].x -= eps; else t.p[j].y -= eps; | src/engine.cpp:3116 | 一致 | 盤點複核 |  |
| 708 | N engine核心逐行 | L3119 for (int j = 0; j < 3; ++j) t.p[j] = save[j]; | src/engine.cpp:3119 | 一致 | 盤點複核 |  |
| 709 | N engine核心逐行 | L3122 (ep - em) / (2 * eps); // audit11+15 | src/engine.cpp:3122 | 一致 | 盤點複核 |  |
| 710 | N engine核心逐行 | L3127 if (grad && !fixed[vi]) { | src/engine.cpp:3127 | 一致 | 盤點複核 |  |
| 711 | N engine核心逐行 | L3128 (*grad)[vi*2] += 2 * st.ep.antiInvMeasScale * antiCount[vi] * dxm; // audit11 | src/engine.cpp:3128 | 一致 | 盤點複核 |  |
| 712 | N engine核心逐行 | L3143 // audit11 CG preset 其餘消費者（全 preset/phase 恆定） | src/engine.cpp:3143 | 一致 | 盤點複核 |  |
| 713 | N engine核心逐行 | L3153 // endOfIteration（audit4 B#82）：僅 AA；puncture phase 每輪 | src/engine.cpp:3153 | 一致 | 盤點複核 |  |
| 714 | N engine核心逐行 | L3159 if (st.ep.antiAliased) { | src/engine.cpp:3159 | 一致 | 盤點複核 |  |
| 715 | N engine核心逐行 | L3165 if (st.ep.punctureAfter[phase]) { | src/engine.cpp:3165 | 一致 | 盤點複核 |  |
| 716 | N engine核心逐行 | L3167 if (changed) resetBestYet(); | src/engine.cpp:3167 | 一致 | 盤點複核 |  |
| 717 | N engine核心逐行 | L3172 if (changed) { | src/engine.cpp:3172 | 一致 | 盤點複核 |  |
| 718 | N engine核心逐行 | L3173 for (size_t i = 0; i < d.size(); ++i) d[i] = -gOld[i]; | src/engine.cpp:3173 | 一致 | 盤點複核 |  |
| 719 | N engine核心逐行 | L3179 doCG(x, fg, cs, optimizer, clampAfterMove, endOfIteration); | src/engine.cpp:3179 | 推定偏離 | 已知未修 |  |
| 720 | N engine核心逐行 | L3180 // puncture（決策樹確定；特徵構造 Part3 §4.1） | src/engine.cpp:3180 | 一致 | 盤點複核 |  |
| 721 | N engine核心逐行 | L3181 // audit15：punctureCorners 逐 region 外環、環節點數<=6 | src/engine.cpp:3181 | 一致 | 盤點複核 |  |
| 722 | N engine核心逐行 | L3182 // 跳過（dll.c L14985 region+32<=6），環上每節點為中心 | src/engine.cpp:3182 | 一致 | 盤點複核 |  |
| 723 | N engine核心逐行 | L3186 if (st.ep.punctureAfter[phase]) { | src/engine.cpp:3186 | 一致 | 盤點複核 |  |
| 724 | N engine核心逐行 | L3187 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:3187 | 一致 | 盤點複核 |  |
| 725 | N engine核心逐行 | L3190 if (n <= 6) continue; | src/engine.cpp:3190 | 一致 | 盤點複核 |  |
| 726 | N engine核心逐行 | L3193 return antiPos(x, loop.nodes[w]); | src/engine.cpp:3193 | 一致 | 盤點複核 |  |
| 727 | N engine核心逐行 | L3195 for (int i = 0; i < n; ++i) { | src/engine.cpp:3195 | 一致 | 盤點複核 |  |
| 728 | N engine核心逐行 | L3198 for (int k = 0; k < 6; ++k) { | src/engine.cpp:3198 | 一致 | 盤點複核 |  |
| 729 | N engine核心逐行 | L3206 for (int k = 0; k < 5; ++k) c[k] = 2 - 2 * dotP(u[k], u[k + 1]); | src/engine.cpp:3206 | 一致 | 盤點複核 |  |
| 730 | N engine核心逐行 | L3212 // （audit2 B#74/#75）；f3=f4+f5、f4/f5/f7 依 c1/c3 | src/engine.cpp:3212 | 一致 | 盤點複核 |  |
| 731 | N engine核心逐行 | L3215 if (c[1] <= c[3]) { | src/engine.cpp:3215 | 一致 | 盤點複核 |  |
| 732 | N engine核心逐行 | L3223 for (int k = 0; k < 6; ++k) f[9 + k] = edgeLen[k]; | src/engine.cpp:3223 | 一致 | 盤點複核 |  |
| 733 | N engine核心逐行 | L3224 f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 : 0.0; // 中心為 c0..c3 最大（確定，不含 | src/engine.cpp:3224 | 一致 | 盤點複核 |  |
| 734 | N engine核心逐行 | L3230 for (double v : {c[0], c[1], c[3], c[4]}) sq4 += v * v; | src/engine.cpp:3230 | 一致 | 盤點複核 |  |
| 735 | N engine核心逐行 | L3231 // 變異數<0 時 f 留負變異數不開根、不 clamp（B#82） | src/engine.cpp:3231 | 推定偏離 | 已知未修 |  |
| 736 | N engine核心逐行 | L3232 double var4 = 0.25 * sq4 - mean4 * mean4; | src/engine.cpp:3232 | 一致 | 盤點複核 |  |
| 737 | N engine核心逐行 | L3238 for (double v : three) sq3 += v * v; | src/engine.cpp:3238 | 一致 | 盤點複核 |  |
| 738 | N engine核心逐行 | L3241 if (punctureDecision(f)) { | src/engine.cpp:3241 | 一致 | 盤點複核 |  |
| 739 | N engine核心逐行 | L3243 // 節點仍自由、不釘死（audit2 B#81） | src/engine.cpp:3243 | 一致 | 盤點複核 |  |
| 740 | N engine核心逐行 | L3250 // afterMove clamp 已在每次 move 執行（B#146）；寫回前再套一次 | src/engine.cpp:3250 | 推定偏離 | 已知未修 |  |
| 741 | N engine核心逐行 | L3252 clampAfterMove(x); | src/engine.cpp:3252 | 推定偏離 | 已知未修 |  |
| 742 | N engine核心逐行 | L3253 // audit14：寫回全部副本（junction 共享變數的每條 chain 端點 | src/engine.cpp:3253 | 一致 | 盤點複核 |  |
| 743 | N engine核心逐行 | L3256 for (size_t i = 0; i < vars.size(); ++i) | src/engine.cpp:3256 | 一致 | 盤點複核 |  |
| 744 | N engine核心逐行 | L3257 for (auto& cp : varCopies[i]) | src/engine.cpp:3257 | 一致 | 盤點複核 |  |
| 745 | N engine核心逐行 | L3262 // 絕對證據（blackbox-evidence.md Part2 §3）：stat=原始 SSE、fragment merge/swap、切線懲罰。 | src/engine.cpp:3262 | 一致 | 盤點複核 |  |
| 746 | N engine核心逐行 | L3265 return {u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x, | src/engine.cpp:3265 | 一致 | 盤點複核 |  |
| 747 | N engine核心逐行 | L3269 // fitBezierCurve（絕對證據 Part2 §3.2）：stat = 原始 SSE（像素²，無正規化） | src/engine.cpp:3269 | 一致 | 盤點複核 |  |
| 748 | N engine核心逐行 | L3272 //  time = 弦長正規化參數（computeDataAndTime，確定） | src/engine.cpp:3272 | 一致 | 盤點複核 |  |
| 749 | N engine核心逐行 | L3275 // audit7 防護：內部呼叫保證 0<=first<last<n；契約外輸入不越界 | src/engine.cpp:3275 | 推定偏離 | 已知未修 |  |
| 750 | N engine核心逐行 | L3276 if (pts.empty() // first < 0 // last >= (int)pts.size() // first > last) | src/engine.cpp:3276 | 一致 | 盤點複核 |  |
| 751 | N engine核心逐行 | L3277 return {0, {0, 0}, {0, 0}}; | src/engine.cpp:3277 | 一致 | 盤點複核 |  |
| 752 | N engine核心逐行 | L3280 // m<=0（確定）：誤差 0，控制點維持初始化 P1=point(start+1)、P2=point(end-1) | src/engine.cpp:3280 | 一致 | 盤點複核 |  |
| 753 | N engine核心逐行 | L3281 // audit7：first==last 時夾制索引（原式 pts[first+1] 在尾端越界） | src/engine.cpp:3281 | 推定偏離 | 已知未修 |  |
| 754 | N engine核心逐行 | L3282 if (m <= 0) return {0, pts[std::min(first + 1, (int)pts.size() - 1)], | src/engine.cpp:3282 | 一致 | 盤點複核 |  |
| 755 | N engine核心逐行 | L3289 for (int i = 1; i < m; ++i) { | src/engine.cpp:3289 | 一致 | 盤點複核 |  |
| 756 | N engine核心逐行 | L3295 if (total == 0) total = 1; | src/engine.cpp:3295 | 一致 | 盤點複核 |  |
| 757 | N engine核心逐行 | L3296 for (int i = 0; i < m; ++i) t[i] = cum[i] / total; | src/engine.cpp:3296 | 一致 | 盤點複核 |  |
| 758 | N engine核心逐行 | L3298 if (m <= 2) { | src/engine.cpp:3298 | 一致 | 盤點複核 |  |
| 759 | N engine核心逐行 | L3299 Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.25}; | src/engine.cpp:3299 | 一致 | 盤點複核 |  |
| 760 | N engine核心逐行 | L3300 Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.25}; | src/engine.cpp:3300 | 一致 | 盤點複核 |  |
| 761 | N engine核心逐行 | L3303 return {dx * dx + dy * dy, c1, c2}; | src/engine.cpp:3303 | 一致 | 盤點複核 |  |
| 762 | N engine核心逐行 | L3305 if (m == 3) { | src/engine.cpp:3305 | 一致 | 盤點複核 |  |
| 763 | N engine核心逐行 | L3308 for (int i = 0; i < m; ++i) { | src/engine.cpp:3308 | 一致 | 盤點複核 |  |
| 764 | N engine核心逐行 | L3318 for (int i = 0; i < m; ++i) { | src/engine.cpp:3318 | 一致 | 盤點複核 |  |
| 765 | N engine核心逐行 | L3325 Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0) * (q1.y - p0.y)}; | src/engine.cpp:3325 | 一致 | 盤點複核 |  |
| 766 | N engine核心逐行 | L3326 Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0) * (q1.y - p3.y)}; | src/engine.cpp:3326 | 一致 | 盤點複核 |  |
| 767 | N engine核心逐行 | L3327 return {sse, c1, c2}; | src/engine.cpp:3327 | 一致 | 盤點複核 |  |
| 768 | N engine核心逐行 | L3332 for (int i = 0; i < m; ++i) { | src/engine.cpp:3332 | 一致 | 盤點複核 |  |
| 769 | N engine核心逐行 | L3335 // 右端 data-((1-t)³P0+t³P3)，基底 b1/b2 對 P1/P2（audit7 刪死算式） | src/engine.cpp:3335 | 一致 | 盤點複核 |  |
| 770 | N engine核心逐行 | L3338 for (int r = 0; r < 2; ++r) { | src/engine.cpp:3338 | 一致 | 盤點複核 |  |
| 771 | N engine核心逐行 | L3339 for (int c = 0; c < 2; ++c) M[r][c] += basis[r] * basis[c]; | src/engine.cpp:3339 | 一致 | 盤點複核 |  |
| 772 | N engine核心逐行 | L3346 if (std::fabs(det) > 1e-18) { | src/engine.cpp:3346 | 一致 | 盤點複核 |  |
| 773 | N engine核心逐行 | L3353 for (int i = 0; i < m; ++i) { | src/engine.cpp:3353 | 一致 | 盤點複核 |  |
| 774 | N engine核心逐行 | L3358 return {sse, c1, c2}; | src/engine.cpp:3358 | 一致 | 盤點複核 |  |
| 775 | N engine核心逐行 | L3361 // 擬合一條邊鏈：fragment merge/swap（絕對證據 Part2 §3.3/3.5、Part3 §4.3） | src/engine.cpp:3361 | 一致 | 盤點複核 |  |
| 776 | N engine核心逐行 | L3364 //  （倍率 exp(ln(final/initial)/(max_iter*0.5))，後半固定 final，跑滿 max_iter） | src/engine.cpp:3364 | 一致 | 盤點複核 |  |
| 777 | N engine核心逐行 | L3365 //  原版 BezierFitter::execute 無 CG（audit2 C#76/#88）：fit 後直接用 | src/engine.cpp:3365 | 一致 | 盤點複核 |  |
| 778 | N engine核心逐行 | L3369 if (chain.closed && pts.size() >= 2) pts.push_back(pts.front()); | src/engine.cpp:3369 | 一致 | 盤點複核 |  |
| 779 | N engine核心逐行 | L3373 if (n < 2) return; | src/engine.cpp:3373 | 一致 | 盤點複核 |  |
| 780 | N engine核心逐行 | L3374 // audit5: 刪除原版不存在的 smooth<=0.001 全直線分支 | src/engine.cpp:3374 | 一致 | 盤點複核 |  |
| 781 | N engine核心逐行 | L3375 // audit16：ce_step 初值=1 坐實（ContourElement ctor dll.c L20549， | src/engine.cpp:3375 | 一致 | 盤點複核 |  |
| 782 | N engine核心逐行 | L3377 // audit17：AA 不抽稀。原版 enumerateBoundaryNodes（dll.c L9594） | src/engine.cpp:3377 | 一致 | 盤點複核 |  |
| 783 | N engine核心逐行 | L3381 // 合併級聯斷裂：Small 小環（r~14）抽稀後 span2 合併 SSE=0.41> | src/engine.cpp:3381 | 一致 | 盤點複核 |  |
| 784 | N engine核心逐行 | L3382 // stat_thresh 0.2 永不合併（span5 SSE 僅 0.0037、dense span28 | src/engine.cpp:3382 | 一致 | 盤點複核 |  |
| 785 | N engine核心逐行 | L3383 // SSE 0.028），節點 221；dense 後 133（官方引用 128）。 | src/engine.cpp:3383 | 一致 | 盤點複核 |  |
| 786 | N engine核心逐行 | L3384 // 非 AA 原版 pattern 刪除未實作，保留抽稀為明示近似（ce_step>1 | src/engine.cpp:3384 | 推定偏離 | 已知未修 |  |
| 787 | N engine核心逐行 | L3386 if (n > 8 && !st.ep.antiAliased) { | src/engine.cpp:3386 | 一致 | 盤點複核 |  |
| 788 | N engine核心逐行 | L3389 double cosT = std::cos(st.cornerDeg * PI / 180.0); | src/engine.cpp:3389 | 一致 | 盤點複核 |  |
| 789 | N engine核心逐行 | L3390 for (int i = 1; i + 1 < n; ++i) { | src/engine.cpp:3390 | 一致 | 盤點複核 |  |
| 790 | N engine核心逐行 | L3394 if (corner // std::hypot(pts[i].x - thinned.back().x, pts[i].y - thinned.back().y) >= 4.0) | src/engine.cpp:3394 | 一致 | 盤點複核 |  |
| 791 | N engine核心逐行 | L3403 for (int i = 0; i + 1 < n; ++i) frags.push_back({i, i + 1}); | src/engine.cpp:3403 | 一致 | 盤點複核 |  |
| 792 | N engine核心逐行 | L3408 if (it != cache.end()) return it->second; | src/engine.cpp:3408 | 一致 | 盤點複核 |  |
| 793 | N engine核心逐行 | L3416 if (b <= a) return 0.0; | src/engine.cpp:3416 | 一致 | 盤點複核 |  |
| 794 | N engine核心逐行 | L3418 if (dEnd > dStart) v = -v; | src/engine.cpp:3418 | 一致 | 盤點複核 |  |
| 795 | N engine核心逐行 | L3421 // maxIter<=0 不跑 merge 迴圈（audit2 C#52，preset 10/20 不受影響） | src/engine.cpp:3421 | 一致 | 盤點複核 |  |
| 796 | N engine核心逐行 | L3427 double factor = 1.0; | src/engine.cpp:3427 | 一致 | 盤點複核 |  |
| 797 | N engine核心逐行 | L3428 if (maxIter > 0 && st.ep.bezierStatInitial > 0) { | src/engine.cpp:3428 | 一致 | 盤點複核 |  |
| 798 | N engine核心逐行 | L3429 // audit3 C#67：log 與除法 double，僅商 cast float | src/engine.cpp:3429 | 一致 | 盤點複核 |  |
| 799 | N engine核心逐行 | L3430 float quotient = (float)(std::log(st.ep.bezierStatThresh / st.ep.bezierStatInitial) / (max | src/engine.cpp:3430 | 一致 | 盤點複核 |  |
| 800 | N engine核心逐行 | L3433 for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:3433 | 一致 | 盤點複核 |  |
| 801 | N engine核心逐行 | L3434 // 掃描片段對（證據：只處理有 next 且 next 還有 next 者） | src/engine.cpp:3434 | 一致 | 盤點複核 |  |
| 802 | N engine核心逐行 | L3435 for (size_t i = 0; i + 2 < frags.size(); ) { | src/engine.cpp:3435 | 一致 | 盤點複核 |  |
| 803 | N engine核心逐行 | L3438 if (metric < thresh) { | src/engine.cpp:3438 | 一致 | 盤點複核 |  |
| 804 | N engine核心逐行 | L3441 // 合併後跳過合併後片段（audit2 C#61）：原版鏈結掃描 | src/engine.cpp:3441 | 一致 | 盤點複核 |  |
| 805 | N engine核心逐行 | L3446 // swap 邊界一格；長度 guard 不參與決策（audit2 C#64/#66）： | src/engine.cpp:3446 | 推定偏離 | 已知未修 |  |
| 806 | N engine核心逐行 | L3447 // 原版無 guard、靠 assert（左移須 A 長度>1、右移須 B 長度>1）； | src/engine.cpp:3447 | 推定偏離 | 已知未修 |  |
| 807 | N engine核心逐行 | L3448 // 安全處理：決策成立但 assert 條件不成立時不移動，且不得 | src/engine.cpp:3448 | 推定偏離 | 已知未修 |  |
| 808 | N engine核心逐行 | L3450 if (dislike(B, -1, 0) - dislike(A, 0, -1) < 0) { | src/engine.cpp:3450 | 一致 | 盤點複核 |  |
| 809 | N engine核心逐行 | L3451 if (A.end - A.start > 1) { frags[i].end--; frags[i + 1].start--; } | src/engine.cpp:3451 | 一致 | 盤點複核 |  |
| 810 | N engine核心逐行 | L3452 } else if (dislike(A, 0, 1) - dislike(B, 1, 0) < 0) { | src/engine.cpp:3452 | 一致 | 盤點複核 |  |
| 811 | N engine核心逐行 | L3453 if (B.end - B.start > 1) { frags[i].end++; frags[i + 1].start++; } | src/engine.cpp:3453 | 一致 | 盤點複核 |  |
| 812 | N engine核心逐行 | L3457 if (iter < maxIter * 0.5) thresh *= factor; | src/engine.cpp:3457 | 一致 | 盤點複核 |  |
| 813 | N engine核心逐行 | L3463 for (auto& f : frags) { | src/engine.cpp:3463 | 一致 | 盤點複核 |  |
| 814 | N engine核心逐行 | L3474 for (int i = (int)chain.segs.size() - 1; i >= 0; --i) { | src/engine.cpp:3474 | 一致 | 盤點複核 |  |
| 815 | N engine核心逐行 | L3477 if (s.line) out.push_back({prev, prev, prev, true}); | src/engine.cpp:3477 | 一致 | 盤點複核 |  |
| 816 | N engine核心逐行 | L3483 // flattenTo renumber（audit9，dll.c L70700-70856 確定）：逐像素 id | src/engine.cpp:3483 | 一致 | 盤點複核 |  |
| 817 | N engine核心逐行 | L3490 // 保留為獨立元件並保留 colorF，為產品防護。 | src/engine.cpp:3490 | 推定偏離 | 已知未修 |  |
| 818 | N engine核心逐行 | L3497 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:3497 | 一致 | 盤點複核 |  |
| 819 | N engine核心逐行 | L3500 if (sid < 0 // sid >= (int)sm.segs.size() // out.id[i] >= 0) continue; | src/engine.cpp:3500 | 一致 | 盤點複核 |  |
| 820 | N engine核心逐行 | L3505 if (pi >= 0 && pi < (int)palette.size()) | src/engine.cpp:3505 | 一致 | 盤點複核 |  |
| 821 | N engine核心逐行 | L3508 for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:3508 | 一致 | 盤點複核 |  |
| 822 | N engine核心逐行 | L3511 while (!stack.empty()) { | src/engine.cpp:3511 | 一致 | 盤點複核 |  |
| 823 | N engine核心逐行 | L3515 for (int d = 0; d < 4; ++d) { | src/engine.cpp:3515 | 一致 | 盤點複核 |  |
| 824 | N engine核心逐行 | L3517 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3517 | 一致 | 盤點複核 |  |
| 825 | N engine核心逐行 | L3520 if (out.id[ni] < 0 && nsid >= 0 && | src/engine.cpp:3520 | 一致 | 盤點複核 |  |
| 826 | N engine核心逐行 | L3531 // clusterColors（segment-identity-evidence §6 確定）：big=interior>2 | src/engine.cpp:3531 | 一致 | 盤點複核 |  |
| 827 | N engine核心逐行 | L3533 // computeSegmentCost(small,-1)-margin(0.1)=interior(own)+ | src/engine.cpp:3533 | 一致 | 盤點複核 |  |
| 828 | N engine核心逐行 | L3534 // boundaryCached-0.1；候選 interior<thresh 時加 | src/engine.cpp:3534 | 一致 | 盤點複核 |  |
| 829 | N engine核心逐行 | L4233 // 全部數值來自 presets.md（DLL 明文參數，確定）；欄位順序 type×detail | src/engine.cpp:4233 | 一致 | 盤點複核 |  |
| 830 | N engine核心逐行 | L4240 {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, | src/engine.cpp:4240 | 一致 | 盤點複核 |  |
| 831 | N engine核心逐行 | L4241 {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, | src/engine.cpp:4241 | 一致 | 盤點複核 |  |
| 832 | N engine核心逐行 | L4242 {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, | src/engine.cpp:4242 | 一致 | 盤點複核 |  |
| 833 | N engine核心逐行 | L4243 {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, | src/engine.cpp:4243 | 一致 | 盤點複核 |  |
| 834 | N engine核心逐行 | L4244 {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, | src/engine.cpp:4244 | 一致 | 盤點複核 |  |
| 835 | N engine核心逐行 | L4245 {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, | src/engine.cpp:4245 | 一致 | 盤點複核 |  |
| 836 | N engine核心逐行 | L4246 {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, | src/engine.cpp:4246 | 一致 | 盤點複核 |  |
| 837 | N engine核心逐行 | L4247 {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, | src/engine.cpp:4247 | 一致 | 盤點複核 |  |
| 838 | N engine核心逐行 | L4248 {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, | src/engine.cpp:4248 | 一致 | 盤點複核 |  |
| 839 | N engine核心逐行 | L4255 ep.costPerColor = 0.15; ep.segIterations = r.segIter; | src/engine.cpp:4255 | 一致 | 盤點複核 |  |
| 840 | N engine核心逐行 | L4257 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4257 | 一致 | 盤點複核 |  |
| 841 | N engine核心逐行 | L4268 ep.riseFraction = 0.4; | src/engine.cpp:4268 | 一致 | 盤點複核 |  |
| 842 | N engine核心逐行 | L4269 ep.bezierMaxIterations = type == 2 ? 10 : 20;      // 證據確定 | src/engine.cpp:4269 | 一致 | 盤點複核 |  |
| 843 | N engine核心逐行 | L4270 ep.bezierStatInitial = type == 2 ? 1e-4 : 1e-8;    // 證據確定 | src/engine.cpp:4270 | 一致 | 盤點複核 |  |
| 844 | N engine核心逐行 | L4271 ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定 | src/engine.cpp:4271 | 一致 | 盤點複核 |  |
| 845 | N engine核心逐行 | L4272 // CG preset 表（detail 三檔相同，確定） | src/engine.cpp:4272 | 一致 | 盤點複核 |  |
| 846 | N engine核心逐行 | L4275 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4275 | 一致 | 盤點複核 |  |
| 847 | N engine核心逐行 | L4282 ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5; | src/engine.cpp:4282 | 一致 | 盤點複核 |  |
| 848 | N engine核心逐行 | L4285 // audit2 參數（presets.md 明文）：hist bins/26 連通全 1、 | src/engine.cpp:4285 | 一致 | 盤點複核 |  |
| 849 | N engine核心逐行 | L4294 ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0.01; // audit11 presets.md | src/engine.cpp:4294 | 一致 | 盤點複核 |  |
| 850 | N engine核心逐行 | L4295 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4295 | 一致 | 盤點複核 |  |
| 851 | R engine.h欄位 | bool operator==(const Color& o) const { return r == o.r && g == o.g && b == o.b && a == o. | src/engine.h:23 | 一致 | 盤點複核 |  |
| 852 | R engine.h欄位 | int width = 0, height = 0; | src/engine.h:27 | 一致 | 盤點複核 |  |
| 853 | R engine.h欄位 | int    typeCode = 1; | src/engine.h:34 | 一致 | 盤點複核 |  |
| 854 | R engine.h欄位 | bool   antiAliased = false; | src/engine.h:35 | 一致 | 盤點複核 |  |
| 855 | R engine.h欄位 | int    noiseOrder = 0;             // Preprocessor::reduce_noise_order | src/engine.h:36 | 一致 | 盤點複核 |  |
| 856 | R engine.h欄位 | double costPerColor = 0.15;        // PaletteFinder::cost_per_color | src/engine.h:37 | 一致 | 盤點複核 |  |
| 857 | R engine.h欄位 | int    segIterations = 50;         // Segmenter::max_iterations | src/engine.h:38 | 一致 | 盤點複核 |  |
| 858 | R engine.h欄位 | double lambdaInitial = 0.0001;     // Segmenter::lambda_initial | src/engine.h:39 | 一致 | 盤點複核 |  |
| 859 | R engine.h欄位 | double lambdaFinal = 0.5;          // Segmenter::lambda_final | src/engine.h:40 | 一致 | 盤點複核 |  |
| 860 | R engine.h欄位 | int    minPixels = 4;              // Segmenter::min_num_pixels | src/engine.h:41 | 一致 | 盤點複核 |  |
| 861 | R engine.h欄位 | double priorStrength = 10;         // ContourSmoother::prior_strengths[1] | src/engine.h:42 | 一致 | 盤點複核 |  |
| 862 | R engine.h欄位 | double lengthPenalty = 0.5;        // ContourSmoother::length_penalty_weights[1] | src/engine.h:43 | 一致 | 盤點複核 |  |
| 863 | R engine.h欄位 | double punctureCornerThresh = 1.2; // ContourSmoother::puncture_corner_thresh | src/engine.h:44 | 一致 | 盤點複核 |  |
| 864 | R engine.h欄位 | double bezierStatThresh = 0.6;     // BezierFitter::stat_thresh_final | src/engine.h:45 | 一致 | 盤點複核 |  |
| 865 | R engine.h欄位 | double priorStrengths[3] = {10, 10, 20};   // ContourSmoother::prior_strengths | src/engine.h:47 | 一致 | 盤點複核 |  |
| 866 | R engine.h欄位 | double lengthPenalties[3] = {5, 0.5, 0.1}; // ContourSmoother::length_penalty_weights | src/engine.h:48 | 一致 | 盤點複核 |  |
| 867 | R engine.h欄位 | bool   phaseEnabled[3] = {true, true, true}; // ContourSmoother::is_enabled（photo 僅 phase0 | src/engine.h:49 | 一致 | 盤點複核 |  |
| 868 | R engine.h欄位 | bool   punctureAfter[3] = {false, true, false}; // ContourSmoother::do_puncture_corners | src/engine.h:50 | 一致 | 盤點複核 |  |
| 869 | R engine.h欄位 | double punctureFlatnessThresh = 0.2; // ContourSmoother::puncture_flatness_thresh | src/engine.h:51 | 一致 | 盤點複核 |  |
| 870 | R engine.h欄位 | double riseFraction = 0.4;         // Segmenter::rise_fraction | src/engine.h:52 | 一致 | 盤點複核 |  |
| 871 | R engine.h欄位 | int    bezierMaxIterations = 20;   // BezierFitter::max_iterations（photo 10） | src/engine.h:53 | 一致 | 盤點複核 |  |
| 872 | R engine.h欄位 | double bezierStatInitial = 1e-8;   // BezierFitter::stat_thresh_initial | src/engine.h:54 | 一致 | 盤點複核 |  |
| 873 | R engine.h欄位 | double lambdaPre = 0.0001;         // Segmenter::lambda_pre（photo 0.001，確定） | src/engine.h:55 | 一致 | 盤點複核 |  |
| 874 | R engine.h欄位 | int    cgLineType[3] = {0,0,0};   // logo_aa 全 5，其餘 0 | src/engine.h:57 | 一致 | 盤點複核 |  |
| 875 | R engine.h欄位 | int    cgRestart[3] = {10,100,100}; | src/engine.h:58 | 一致 | 盤點複核 |  |
| 876 | R engine.h欄位 | int    cgMinIter[3] = {10,50,20}; | src/engine.h:59 | 一致 | 盤點複核 |  |
| 877 | R engine.h欄位 | int    cgMaxIter[3] = {30,200,500}; | src/engine.h:60 | 一致 | 盤點複核 |  |
| 878 | R engine.h欄位 | int    cgKnockOut[3] = {10,10,10}; | src/engine.h:61 | 一致 | 盤點複核 |  |
| 879 | R engine.h欄位 | double cgMinEps = 1e-6; | src/engine.h:62 | 一致 | 盤點複核 |  |
| 880 | R engine.h欄位 | double cgRelTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:63 | 一致 | 盤點複核 |  |
| 881 | R engine.h欄位 | double cgAbsTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:64 | 一致 | 盤點複核 |  |
| 882 | R engine.h欄位 | bool   use16HistBins = true;       // PaletteFinder::use_16_hist_bins（全 preset 1） | src/engine.h:66 | 一致 | 盤點複核 |  |
| 883 | R engine.h欄位 | bool   use26ConnectedPeaks = true; // PaletteFinder::use_26_connected_peaks（全 preset 1） | src/engine.h:67 | 一致 | 盤點複核 |  |
| 884 | R engine.h欄位 | double sizePenaltyWeight = 0;      // Segmenter::size_penalty_weight（全 preset 0） | src/engine.h:68 | 一致 | 盤點複核 |  |
| 885 | R engine.h欄位 | double sizePenaltyPower = 1;       // Segmenter::size_penalty_power（全 preset 1） | src/engine.h:69 | 一致 | 盤點複核 |  |
| 886 | R engine.h欄位 | int    numIterBtwnRenum = 1;       // Segmenter::num_iter_btwn_renum（logo_aa 5，其餘 1） | src/engine.h:70 | 一致 | 盤點複核 |  |
| 887 | R engine.h欄位 | int    measurementTypes[3] = {0,0,0}; // ContourSmoother::measurement_types（logo_aa 1，其餘 0 | src/engine.h:71 | 一致 | 盤點複核 |  |
| 888 | R engine.h欄位 | int    priorTypes[3] = {3,3,3};    // ContourSmoother::prior_types（preset 全 3=Angular） | src/engine.h:72 | 一致 | 盤點複核 |  |
| 889 | R engine.h欄位 | bool   useOverSegDiagExtr = false; // Segmenter::use_over_seg_diag_extr（logo 1，其餘 0） | src/engine.h:73 | 一致 | 盤點複核 |  |
| 890 | R engine.h欄位 | int    filterType = 1;             // Preprocessor::filter_type（全 1；ensureFiltered 1..3 設旗 | src/engine.h:75 | 一致 | 盤點複核 |  |
| 891 | R engine.h欄位 | double edgeWeightScale = 42;       // EdgeImage::edge_weight_scale（全 42） | src/engine.h:76 | 一致 | 盤點複核 |  |
| 892 | R engine.h欄位 | double edgeWeightFloor = 0.0032;   // EdgeImage::edge_weight_floor（全 0.0032） | src/engine.h:77 | 一致 | 盤點複核 |  |
| 893 | R engine.h欄位 | double subPixelLambdaF = 0.1;      // SubPixelSegmenter::lambda_f（全 0.1） | src/engine.h:78 | 一致 | 盤點複核 |  |
| 894 | R engine.h欄位 | double beachLambdaF = 1e-5;        // SubPixelSegmenter::beach_lambda_f（全 1e-5） | src/engine.h:79 | 一致 | 盤點複核 |  |
| 895 | R engine.h欄位 | double colorClusterMargin = 0.1;   // SubPixelSegmenter::color_cluster_margin（全 0.1） | src/engine.h:80 | 一致 | 盤點複核 |  |
| 896 | R engine.h欄位 | bool   useConnected24 = false;     // SubPixelSegmenter::use_connected_24_iteration（全 0，階段 | src/engine.h:81 | 一致 | 盤點複核 |  |
| 897 | R engine.h欄位 | double superPixelLambdaF = 0.01;   // SuperPixelSegmenter::lambda_f（死路徑，僅欄位） | src/engine.h:82 | 一致 | 盤點複核 |  |
| 898 | R engine.h欄位 | bool   superPixelUseConnected24 = false; // SuperPixelSegmenter::use_connected_24_iteratio | src/engine.h:83 | 一致 | 盤點複核 |  |
| 899 | R engine.h欄位 | double selfWeightEps = 0.1;        // SubPixelSegmentation::self_weight_eps（全 0.1） | src/engine.h:84 | 一致 | 盤點複核 |  |
| 900 | R engine.h欄位 | double selfWeightPenaltyLow = 0.01;// SubPixelSegmentation::self_weight_penalty_low（全 0.01 | src/engine.h:85 | 一致 | 盤點複核 |  |
| 901 | R engine.h欄位 | double selfWeightPenaltyHigh = 1;  // SubPixelSegmentation::self_weight_penalty_high（全 1） | src/engine.h:86 | 一致 | 盤點複核 |  |
| 902 | R engine.h欄位 | double superSelfWeightEps = 0.1;   // SuperPixels::self_weight_eps（死路徑） | src/engine.h:87 | 一致 | 盤點複核 |  |
| 903 | R engine.h欄位 | double superSelfWeightPenaltyLow = 0.01;  // SuperPixels::self_weight_penalty_low（死路徑） | src/engine.h:88 | 一致 | 盤點複核 |  |
| 904 | R engine.h欄位 | double superSelfWeightPenaltyHigh = 1;    // SuperPixels::self_weight_penalty_high（死路徑） | src/engine.h:89 | 一致 | 盤點複核 |  |
| 905 | R engine.h欄位 | double flowAffinityCostScale = 0.0001;    // FlowField::affinity_cost_scale（affinityLoop 無 | src/engine.h:90 | 一致 | 盤點複核 |  |
| 906 | R engine.h欄位 | int    optimizerTypes[3] = {0,0,0};// ContourSmoother::optimizer_type（全 0） | src/engine.h:91 | 一致 | 盤點複核 |  |
| 907 | R engine.h欄位 | double lengthBarrierWeight = 0.1;  // ContourSmoother::length_barrier_weight（原版無消費者） | src/engine.h:92 | 一致 | 盤點複核 |  |
| 908 | R engine.h欄位 | double airPressureWeight = 5;      // ContourSmoother::air_pressure_weight（全 5） | src/engine.h:93 | 一致 | 盤點複核 |  |
| 909 | R engine.h欄位 | double perturbationRange = 0.01;   // ContourSmoother::perturbation_range（logo_aa 高 0.1，消費 | src/engine.h:94 | 一致 | 盤點複核 |  |
| 910 | R engine.h欄位 | double antiInvMeasScale = 1.5;     // ContourSmoother::anti_inv_pot_meas_scale（全 1.5） | src/engine.h:95 | 一致 | 盤點複核 |  |
| 911 | R engine.h欄位 | double antiInvPriorScale = 1.5;    // ContourSmoother::anti_inv_pot_prior_scale（全 1.5） | src/engine.h:96 | 一致 | 盤點複核 |  |
| 912 | R engine.h欄位 | bool   cgUseEpsFromStep = true;    // phase_*.cg_use_eps_from_step（全 1） | src/engine.h:97 | 一致 | 盤點複核 |  |
| 913 | R engine.h欄位 | int    cgQuadMaxIter = 1;          // phase_*.cg_quad_line_srch_max_iter（全 1） | src/engine.h:98 | 一致 | 盤點複核 |  |
| 914 | R engine.h欄位 | double cgMaxEps = 0.01;            // phase_*.cg_max_eps（全 0.01） | src/engine.h:99 | 一致 | 盤點複核 |  |
| 915 | R engine.h欄位 | double cgStepFraction = 0.1;       // phase_*.cg_step_fraction（全 0.1） | src/engine.h:100 | 一致 | 盤點複核 |  |
| 916 | R engine.h欄位 | double cgQuadRelTol = 0.001;       // phase_*.cg_quad_line_srch_rel_tol（全 0.001） | src/engine.h:101 | 一致 | 盤點複核 |  |
| 917 | R engine.h欄位 | double cgMaxStep = 0.3;            // phase_*.cg_max_step_size（全 0.3） | src/engine.h:102 | 一致 | 盤點複核 |  |
| 918 | R engine.h欄位 | int    cgBlindSteps = 50;          // phase_*.cg_num_blind_steps（全 50） | src/engine.h:103 | 一致 | 盤點複核 |  |
| 919 | R engine.h欄位 | int    cgSeeingSteps = 2;          // phase_*.cg_num_seeing_steps（全 2） | src/engine.h:104 | 一致 | 盤點複核 |  |
| 920 | R engine.h欄位 | double cgBlindBlend = 0.5;         // phase_*.cg_blind_blend_latest（全 0.5） | src/engine.h:105 | 一致 | 盤點複核 |  |
| 921 | R engine.h欄位 | int    colors     = 32;   // 顏色數上限 | src/engine.h:121 | 一致 | 盤點複核 |  |
| 922 | R engine.h欄位 | bool   autoColors = true; // cost_per_color 自動決定 | src/engine.h:122 | 一致 | 盤點複核 |  |
| 923 | R engine.h欄位 | int    paletteMode = -1;  // diag: -1=auto(決策樹) 0=two 1=fixed 2=flexible(不固定palette,每段獨立估色 | src/engine.h:123 | 一致 | 盤點複核 |  |
| 924 | R engine.h欄位 | double fitTol     = 0.95; // 產品參數（audit3 已證為死欄位，stat thresh 由 preset 決定） | src/engine.h:124 | 一致 | 盤點複核 |  |
| 925 | R engine.h欄位 | double smooth     = 1.0;  // 已棄用相容欄位（audit5：引擎不再讀取） | src/engine.h:125 | 一致 | 盤點複核 |  |
| 926 | R engine.h欄位 | bool   advanced = false; | src/engine.h:130 | 一致 | 盤點複核 |  |
| 927 | R engine.h欄位 | int    contourSmoothness = 6; | src/engine.h:131 | 一致 | 盤點複核 |  |
| 928 | R engine.h欄位 | bool   useContourAa = true; | src/engine.h:132 | 一致 | 盤點複核 |  |
| 929 | R engine.h欄位 | double cornerDeg  = 100;  // 轉角保留角度 | src/engine.h:133 | 一致 | 盤點複核 |  |
| 930 | R engine.h欄位 | int    minArea    = 10;  // 產品參數（原版門檻為 ep.minPixels；CLI 已改傳 ep.minPixels） | src/engine.h:134 | 一致 | 盤點複核 |  |
| 931 | R engine.h欄位 | bool   preprocess = true; | src/engine.h:135 | 一致 | 盤點複核 |  |
| 932 | R engine.h欄位 | bool   clusterColors = true; // audit6 adv_cluster_colors（setAdvClusterColors證據，消費者cluster | src/engine.h:136 | 一致 | 盤點複核 |  |
| 933 | R engine.h欄位 | bool   shadowSplit = true; | src/engine.h:140 | 一致 | 盤點複核 |  |
| 934 | R engine.h欄位 | int    flattenMode = 0; | src/engine.h:146 | 一致 | 盤點複核 |  |
| 935 | R engine.h欄位 | int shapeId = -1; int label = -1; int pixelCount = 0; }; | src/engine.h:162 | 一致 | 盤點複核 |  |
| 936 | R engine.h欄位 | int width = 0, height = 0; | src/engine.h:165 | 一致 | 盤點複核 |  |
| 937 | R engine.h欄位 | int nodeCount = 0; | src/engine.h:168 | 一致 | 盤點複核 |  |
| 938 | R engine.h欄位 | int regionCount = 0; | src/engine.h:169 | 一致 | 盤點複核 |  |
| 939 | R engine.h欄位 | bool cancelled = false; | src/engine.h:174 | 一致 | 盤點複核 |  |
| 940 | R engine.h欄位 | int k = 0; bool valid = false; | src/engine.h:186 | 一致 | 盤點複核 |  |
| 941 | R engine.h欄位 | float score = 1e10f, rawScore = 1e10f, logCost = 0, penalty = 0; | src/engine.h:188 | 一致 | 盤點複核 |  |
| 942 | R engine.h欄位 | int paletteMode = 1; // 0 two / 1 fixed / 2 flexible | src/engine.h:193 | 一致 | 盤點複核 |  |
| 943 | R engine.h欄位 | int numColors = 2; | src/engine.h:194 | 一致 | 盤點複核 |  |
| 944 | R engine.h欄位 | int argminK = -1; | src/engine.h:195 | 一致 | 盤點複核 |  |
| 945 | R engine.h欄位 | bool recommendedValid = false; | src/engine.h:196 | 一致 | 盤點複核 |  |
| 946 | R engine.h欄位 | int transparencyMode(const Image& img); | src/engine.h:211 | 一致 | 盤點複核 |  |
| 947 | R engine.h欄位 | int cakeStackMode = 2; // audit4: 持久化預設證據=2（樣本呈現1） | src/engine.h:218 | 一致 | 盤點複核 |  |
| 948 | R engine.h欄位 | int epsCompatibilityMode = 1; | src/engine.h:219 | 一致 | 盤點複核 |  |
| 949 | R engine.h欄位 | int shapeStrokingMode = 1; | src/engine.h:220 | 一致 | 盤點複核 |  |
| 950 | R engine.h欄位 | int dxfMode = 2; // audit4: 持久化預設證據=2 | src/engine.h:221 | 一致 | 盤點複核 |  |
| 951 | R engine.h欄位 | bool loadImageFile(const std::string& path, Image& out, std::string& err); | src/engine.h:228 | 一致 | 盤點複核 |  |
| 952 | R engine.h欄位 | bool saveTextFile(const std::string& path, const std::string& text, std::string& err); | src/engine.h:229 | 一致 | 盤點複核 |  |
| 953 | P preset參數 | Shared::is_anti_aliased type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 954 | P preset參數 | Shared::image_type_code type4(detail1)=4 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 955 | P preset參數 | Preprocessor::filter_type type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 956 | P preset參數 | Preprocessor::reduce_noise_order type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 957 | P preset參數 | PaletteFinder::cost_per_color type4(detail1)=0.15 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 958 | P preset參數 | PaletteFinder::use_16_hist_bins type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 959 | P preset參數 | PaletteFinder::use_26_connected_peaks type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 960 | P preset參數 | EdgeImage::edge_weight_scale type4(detail1)=42 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 961 | P preset參數 | EdgeImage::edge_weight_floor type4(detail1)=0.0032 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 962 | P preset參數 | Segmenter::max_iterations type4(detail1)=50 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 963 | P preset參數 | Segmenter::lambda_pre type4(detail1)=0.0001 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 964 | P preset參數 | Segmenter::lambda_initial type4(detail1)=0.0001 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 965 | P preset參數 | Segmenter::lambda_final type4(detail1)=0.5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 966 | P preset參數 | Segmenter::min_num_pixels type4(detail1)=0 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 967 | P preset參數 | Segmenter::num_iter_btwn_renum type4(detail1)=5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 968 | P preset參數 | Segmenter::rise_fraction type4(detail1)=0.4 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 969 | P preset參數 | Segmenter::size_penalty_weight type4(detail1)=0 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 970 | P preset參數 | Segmenter::size_penalty_power type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 971 | P preset參數 | Segmenter::use_over_seg_diag_extr type4(detail1)=0 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 972 | P preset參數 | SubPixelSegmenter::lambda_f type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 973 | P preset參數 | SubPixelSegmenter::beach_lambda_f type4(detail1)=1e-005 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 974 | P preset參數 | SubPixelSegmenter::color_cluster_margin type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 975 | P preset參數 | SubPixelSegmenter::use_connected_24_iteration type4(detail1)=0 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 976 | P preset參數 | SuperPixelSegmenter::lambda_f type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 977 | P preset參數 | SuperPixelSegmenter::use_connected_24_iteration type4(detail1)=0 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 978 | P preset參數 | SubPixelSegmentation::self_weight_eps type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 979 | P preset參數 | SubPixelSegmentation::self_weight_penalty_low type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 980 | P preset參數 | SubPixelSegmentation::self_weight_penalty_high type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 981 | P preset參數 | SuperPixels::self_weight_eps type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 982 | P preset參數 | SuperPixels::self_weight_penalty_low type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 983 | P preset參數 | SuperPixels::self_weight_penalty_high type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 984 | P preset參數 | FlowField::affinity_cost_scale type4(detail1)=0.0001 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 985 | P preset參數 | ContourSmoother::measurement_types type4(detail1)=1      1      1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 986 | P preset參數 | ContourSmoother::optimizer_type type4(detail1)=0      0      0 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 987 | P preset參數 | ContourSmoother::prior_types type4(detail1)=3      3      3 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 988 | P preset參數 | ContourSmoother::prior_strengths type4(detail1)=1      1      1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 989 | P preset參數 | ContourSmoother::length_penalty_weights type4(detail1)=5    0.5    0.5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 990 | P preset參數 | ContourSmoother::do_puncture_corners type4(detail1)=0      1      0 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 991 | P preset參數 | ContourSmoother::is_enabled type4(detail1)=1      1      1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 992 | P preset參數 | ContourSmoother::length_barrier_weight type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 993 | P preset參數 | ContourSmoother::air_pressure_weight type4(detail1)=5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 994 | P preset參數 | ContourSmoother::perturbation_range type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 995 | P preset參數 | ContourSmoother::puncture_flatness_thresh type4(detail1)=0.4 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 996 | P preset參數 | ContourSmoother::puncture_corner_thresh type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 997 | P preset參數 | ContourSmoother::anti_inv_pot_meas_scale type4(detail1)=1.5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 998 | P preset參數 | ContourSmoother::anti_inv_pot_prior_scale type4(detail1)=1.5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 999 | P preset參數 | ContourSmoother::phase_0.cg_line_search_type type4(detail1)=5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1000 | P preset參數 | ContourSmoother::phase_0.cg_iter_for_restart type4(detail1)=5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1001 | P preset參數 | ContourSmoother::phase_0.cg_min_iter type4(detail1)=10 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1002 | P preset參數 | ContourSmoother::phase_0.cg_max_iter type4(detail1)=30 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1003 | P preset參數 | ContourSmoother::phase_0.cg_knock_out_count_down type4(detail1)=10 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1004 | P preset參數 | ContourSmoother::phase_0.cg_use_eps_from_step type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1005 | P preset參數 | ContourSmoother::phase_0.cg_quad_line_srch_max_iter type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1006 | P preset參數 | ContourSmoother::phase_0.cg_min_eps type4(detail1)=1e-006 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1007 | P preset參數 | ContourSmoother::phase_0.cg_max_eps type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1008 | P preset參數 | ContourSmoother::phase_0.cg_step_fraction type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1009 | P preset參數 | ContourSmoother::phase_0.cg_rel_tol type4(detail1)=1e-005 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1010 | P preset參數 | ContourSmoother::phase_0.cg_abs_tol type4(detail1)=1e-005 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1011 | P preset參數 | ContourSmoother::phase_0.cg_quad_line_srch_rel_tol type4(detail1)=0.001 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1012 | P preset參數 | ContourSmoother::phase_0.cg_max_step_size type4(detail1)=0.3 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1013 | P preset參數 | ContourSmoother::phase_0.cg_num_blind_steps type4(detail1)=50 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1014 | P preset參數 | ContourSmoother::phase_0.cg_num_seeing_steps type4(detail1)=2 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1015 | P preset參數 | ContourSmoother::phase_0.cg_blind_blend_latest type4(detail1)=0.5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1016 | P preset參數 | ContourSmoother::phase_1.cg_line_search_type type4(detail1)=5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1017 | P preset參數 | ContourSmoother::phase_1.cg_iter_for_restart type4(detail1)=25 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1018 | P preset參數 | ContourSmoother::phase_1.cg_min_iter type4(detail1)=50 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1019 | P preset參數 | ContourSmoother::phase_1.cg_max_iter type4(detail1)=225 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1020 | P preset參數 | ContourSmoother::phase_1.cg_knock_out_count_down type4(detail1)=10 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1021 | P preset參數 | ContourSmoother::phase_1.cg_use_eps_from_step type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1022 | P preset參數 | ContourSmoother::phase_1.cg_quad_line_srch_max_iter type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1023 | P preset參數 | ContourSmoother::phase_1.cg_min_eps type4(detail1)=1e-006 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1024 | P preset參數 | ContourSmoother::phase_1.cg_max_eps type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1025 | P preset參數 | ContourSmoother::phase_1.cg_step_fraction type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1026 | P preset參數 | ContourSmoother::phase_1.cg_rel_tol type4(detail1)=1e-005 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1027 | P preset參數 | ContourSmoother::phase_1.cg_abs_tol type4(detail1)=1e-005 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1028 | P preset參數 | ContourSmoother::phase_1.cg_quad_line_srch_rel_tol type4(detail1)=0.001 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1029 | P preset參數 | ContourSmoother::phase_1.cg_max_step_size type4(detail1)=0.3 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1030 | P preset參數 | ContourSmoother::phase_1.cg_num_blind_steps type4(detail1)=50 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1031 | P preset參數 | ContourSmoother::phase_1.cg_num_seeing_steps type4(detail1)=2 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1032 | P preset參數 | ContourSmoother::phase_1.cg_blind_blend_latest type4(detail1)=0.5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1033 | P preset參數 | ContourSmoother::phase_2.cg_line_search_type type4(detail1)=5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1034 | P preset參數 | ContourSmoother::phase_2.cg_iter_for_restart type4(detail1)=25 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1035 | P preset參數 | ContourSmoother::phase_2.cg_min_iter type4(detail1)=20 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1036 | P preset參數 | ContourSmoother::phase_2.cg_max_iter type4(detail1)=300 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1037 | P preset參數 | ContourSmoother::phase_2.cg_knock_out_count_down type4(detail1)=10 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1038 | P preset參數 | ContourSmoother::phase_2.cg_use_eps_from_step type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1039 | P preset參數 | ContourSmoother::phase_2.cg_quad_line_srch_max_iter type4(detail1)=1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1040 | P preset參數 | ContourSmoother::phase_2.cg_min_eps type4(detail1)=1e-006 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1041 | P preset參數 | ContourSmoother::phase_2.cg_max_eps type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1042 | P preset參數 | ContourSmoother::phase_2.cg_step_fraction type4(detail1)=0.1 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1043 | P preset參數 | ContourSmoother::phase_2.cg_rel_tol type4(detail1)=2e-005 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1044 | P preset參數 | ContourSmoother::phase_2.cg_abs_tol type4(detail1)=0.01 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1045 | P preset參數 | ContourSmoother::phase_2.cg_quad_line_srch_rel_tol type4(detail1)=0.001 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1046 | P preset參數 | ContourSmoother::phase_2.cg_max_step_size type4(detail1)=0.3 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1047 | P preset參數 | ContourSmoother::phase_2.cg_num_blind_steps type4(detail1)=50 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1048 | P preset參數 | ContourSmoother::phase_2.cg_num_seeing_steps type4(detail1)=2 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1049 | P preset參數 | ContourSmoother::phase_2.cg_blind_blend_latest type4(detail1)=0.5 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1050 | P preset參數 | BezierFitter::max_iterations type4(detail1)=20 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1051 | P preset參數 | BezierFitter::stat_thresh_initial type4(detail1)=1e-008 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
| 1052 | P preset參數 | BezierFitter::stat_thresh_final type4(detail1)=0.2 | analysis/presets.md | 一致 | 盤點複核 | DLL 明文參數 |
