# Audit18 Part C — 核心代碼審計（第十八輪）

範圍：`src/engine.cpp/h` vs 原版 DLL 偽C `engine_project.dll.c`（122,557 行）＋ `analysis/` 既有證據（audit17 C 未修正清單、algorithm-evidence、blackbox-evidence、residual-*、core-gap-inventory）。重點：audit17 移除自創 ≥4px 抽稀改 dense 逐節點後 Small 221→133（官方引用 128），但 Blending 353→397 變差；查明是證據正確的必然結果還是實作錯誤。不複製原版程式碼；絕對證據才改、不擬合調參、未改 preset 值。原版 exe/DLL 未執行（僅靜態偽C）。本輪**無程式碼修正**（理由見下）；未打包 exe/zip（父代理統一做）。

## 統計
| 判定 | 項數 |
|---|---:|
| 一致 | 779 |
| 推定偏離 | 15 |
| 證據不足 | 46 |
| **合計** | **840** |

類別：盤點複核 779、已知未修 61、audit18已修 0。
分節：W1 Blending根因/dense 88、W2 DLL擬合/平滑證據 63、E DLL核心函式 379、N engine函式 70、R engine.h欄位 110、P preset參數 130。

## 核心結論：Blending 上升是證據正確的必然結果，非 dense 實作錯誤

### 1. dense 適用條件正確（type/detail 交互排除）
- `removeRedundantNodes` 呼叫端傳 `is_anti_aliased`（dll.c L11788，Shared+900，audit13 坐實），pattern 刪除段僅 `!a3`（L10422）；AA 僅刪圖框共線節點。原版 AA 節點集合本來就是逐邊界頂點（enumerateBoundaryNodes L9594），`initializeFragments`（L3644）逐節點建 fragment（frag 數=end-start、每 frag span1）。
- 我方 `fitChain` 僅 `!st.ep.antiAliased` 才抽稀；antiAliased 僅 type1（logo_aa）三 detail 皆 true，type0/2 皆 false。detail 不改變 aa，type1 三 detail 的 stat_thresh_final 皆 0.2（detail 差異來自 prior/lambda/noise）。
- type×detail 全矩陣實跑（36 組，見 W1）：官方顏色/路徑僅 type1（Blending 6色/13路徑、Small 2/8、Transparency 6路徑）與 type0（Without 2/8）吻合，分類與 preset 選擇無誤。Blending detail0/1/2=459/397/391，無一 detail 接近 thin4 的 353，排除「detail 選錯」。
- 唯一未連動處：advanced `useContourAa` 僅改 measurementTypes/prior/len，未改 `ep.antiAliased`，故 GUI 進階關 contour-aa 時 fit 仍 dense。原版 adv_use_contour_aa 是否寫入 is_anti_aliased 無絕對證據，不改（列已知未修）。

### 2. merge 級聯實作與原版逐項一致（實作錯誤排除）
逐項核對 dll.c 原文（見 W2）並以 Python 複刻 fitChain 驗證（frag 數與 C++ 逐鏈完全一致：Small 69 / Blending 204 / Transparency 225 / Without 125）後消融：
- 掃描順序、合併後跳過（不重比 A-C）：原版 L7292 鏈結掃描同行為；消融 no_skip frag 71/211/231/127 更差。
- 末對不處理（只處理有 next 且 next 有 next 者，L7377）：每鏈恰剩 1 對 mergeable（Blending 16/18 鏈），成本量化 last_pair 消融 61/188/216/117（每鏈約 -1 frag）。原版同行為，不改。
- thresh 排程：iter0 以 initial=1e-8 掃描、factor=exp((float)(log(final/initial)/(maxIter*0.5))) 再 cast float、iter<10 乘 factor 後達 final、跑滿 20 輪無提早停止——與 dll.c L7292–7401 逐行一致。合併在 iter12–13 後歸零，迭代上限非綁定；maxIter=40 反而更差（節點 135/407/342/253，thresh 爬升變慢改變級聯），排除「輪數不足」。
- dislike/swap 符號與方向（L6955/L7163）一致；swap 有益（no_swap frag +1/+10/+1/+2）。swap 長度 guard 與原版 assert 差異經 span0 消融證實不綁定（四變體結果全同）。
- fit SSE 分支：m≤0 回 0、m=1/2 控制點 0.75/0.25 且 SSE 僅首內點、m=3 二次 LS 升階、m>3 三次 LS 固定端點 1e-5 正則、time 弦長正規化——皆與 dll.c L3738/L6238 一致；both2/uniform_time/cubic3 消融皆更差或混合，證據版最優。
- fit cache 以 (a,b) 精確鍵、無 stale；原版 dirty 旗標等價。
- 閉環 seam 位置：旋轉實驗 frag 變化 ±1–2/鏈，現行 seam 多近最小，非根因。節點間距 Blending mean 0.883/med 0.894，無異常。

### 3. 量化根因：SSE 不除點數，dense 內點約 4 倍
- stat 是原始 SSE（像素²，隨內點數增長，blackbox §3.2 確定），門檻固定 0.2。thin4 每段內點約 dense 的 1/4；大半徑環上每點偏差相近，dense metric 約 thin4 的數倍，合併更早被擋。唯一 frag：Blending dense 204 vs thin4 182（+22，path 雙計後節點 +44）；Small 相反 69 vs 113（小環 thin4 span2 sagitta SSE=0.41>0.2 阻斷級聯，audit17 坐實）。同一機制、相反方向，交叉點由環半徑/偏差決定——這是給定我方上游輪廓時的數學必然。
- Blending 最終 blocked metric 近門檻密集：[.2,.4) 19 對、[.4,1) 28 對，處於門檻懸崖；thresh 敏感度（僅量化、不調參）0.3/0.4/0.6/1.0 → frag 189/188/180/169。若輪廓相同，官方等效門檻約 0.6–0.7——但 preset 明文 0.2 為確定值，故差距只能來自輪廓本身偏差較小或節點/run 集合不同。
- 高頻 wiggle 不是主因：移動平均削 wiggle（alpha 0.75/0.5/0，win5/9）frag 反而上升（Blending 214/235/251/255），顯示偏差是形狀級（分割邊界位置/GM 平衡點），非可平滑掉的噪聲。|二階差| 中位 Blending 0.0085 高於 Small 0.0007，與 audit17 量測一致。

### 4. 與官方的剩余差距來源（推定，未坐實不改）
官方 dense 仍較少段（SVG 段 334 vs 我方節點口徑 397；唯一 frag 我方 204），推定來自上游與節點集合的既有未坐實項，皆非本輪可憑絕對證據修正者：
- GM crumb 雙側投放 vs 原版逐 region 外環、pair 配對/鏈序、region 色 colorF 時點（audit17 實驗混合/爆炸）。
- initializeNodePosition(s) 次像素初始位置＋隨機擾動（公式坐實、WeightsFinder 鄰居集合未坐實，近似版混合）。
- puncture type3 切段：原版 segmentContours 以 type≠0（junction 圖框角/puncture）切 run、selectKeepers 標 type5/type1/type4、fitBezierCurves 僅 type1 觸發（span1 frag 不建 curve）；我方共享邊鏈僅 junction 切段、span1 以 cubic 輸出。官方 L 段僅圖框邊（Small 4/Blending 8/Without 4/Transparency 0），span1 非 L 來源；完整 run/keeper/curve-reference 模型未還原前不局部改。
- prior/anti 梯度數值差分 vs 原版解析、CG learned 塌陷/knock 提前、anti 標記恆 0（audit17 量測）。
- audit16/17 延續：label alpha、enforce 透明段、pixelCost stale、cluster cache、flagInversion、ringPix、junction 選 use、SegStat q 合併、removeRedundant pattern（非 AA）未實作（Without 245 vs 官方引用 280、SVG 段 248，我方已較少，不動）。

## 修正清單
- 無。本輪所有候選修正（末對合併、no-skip、both2、uniform time、cubic3、thresh/間距調參、wiggle 平滑、span0 swap）或與原版證據矛盾、或屬擬合調參、或消融更差，全部不採用。dense 保留 audit17 證據版。

## Samples 節點差分（detail1，CLI -O2）
| 樣本 | 官方引用 | 官方SVG段(L+C) | thin4(舊) | dense(現行) | 顏色 | 路徑 |
|---|---:|---:|---:|---:|---:|---:|
| Small | 128 | 96 | 221 | 133 | 2 | 8 |
| Blending | 381 | 334 | 353 | 397 | 6 | 13 |
| Transparency | 253 | 223 | 330 | 320 | 4 | 6 |
| Without | 280 | 248 | 245 | 245 | 2 | 8 |

detail0/2：Small 169/115、Blending 459/391、Transparency 344/372、Without 245/257。拓撲（路徑數）與官方全同。

## 驗證
- 基準重跑確認 133/397/320/245（detail1），與 audit17 一致；本輪未改任何 src 檔案。
- Python 複刻 fitChain 與 C++ 逐鏈 frag 數完全一致，消融結論可信。
- ASAN/UBSAN（`-O1 -g -fsanitize=address,undefined`）Small/Blending detail1：stderr 0 bytes、exit 0，節點 133/397 與 -O2 一致。
- 使用者人物圖（236x359，detail1）：自動判斷抗鋸齒商標（type_code=4），調色盤 190 色、路徑 228 條、節點 3675 個。
- 未改 preset 值；原版 exe/DLL 未執行；不含原版程式碼；未打包 exe/zip；未 Windows 實機驗證。

## 逐項表
| # | 節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---:|---|---|---|---|---|---|
| 1 | W1 Blending根因/dense | Small detail1 節點=133（官方引用128，官方SVG段96） | CLI -O2 實跑+Sample Output SVG計數 | 一致 | 盤點複核 | 顏色/路徑與官方一致 |
| 2 | W1 Blending根因/dense | Blending detail1 節點=397（官方引用381，官方SVG段334） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色/路徑與官方一致 |
| 3 | W1 Blending根因/dense | Transparency detail1 節點=320（官方引用253，官方SVG段223） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色4路徑6 |
| 4 | W1 Blending根因/dense | Without detail1 節點=245（官方引用280，官方SVG段248） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色/路徑與官方一致 |
| 5 | W1 Blending根因/dense | Small detail0/1/2 節點=169/133/115 | CLI實跑 | 一致 | 盤點複核 |  |
| 6 | W1 Blending根因/dense | Blending detail0/1/2 節點=459/397/391 | CLI實跑 | 一致 | 盤點複核 |  |
| 7 | W1 Blending根因/dense | Transparency detail0/1/2 節點=344/320/372 | CLI實跑 | 一致 | 盤點複核 |  |
| 8 | W1 Blending根因/dense | Without detail0/1/2 節點=245/245/257 | CLI實跑 | 一致 | 盤點複核 |  |
| 9 | W1 Blending根因/dense | dense前(thin4) detail1 節點 Small221/Blending353/Transparency330/Without245 | audit17 CLI | 推定偏離 | 已知未修 | audit17移除抽稀後133/397/320/245 |
| 10 | W1 Blending根因/dense | Blending dense變差 +44節點(+12.5%)，Small改善-88，Transparency改善-10，Without不變 | audit17 vs 本輪CLI | 推定偏離 | 已知未修 | 本輪重點 |
| 11 | W1 Blending根因/dense | 唯一frag總數 detail1 Small69/Blending204/Transparency225/Without125(thin4) | A18_DIAG插樁+python複刻 | 一致 | 盤點複核 | nodeCount為path段和，共享鏈雙計 |
| 12 | W1 Blending根因/dense | python複刻fitChain frag數與C++逐鏈完全一致(69/204/225/125) | /tmp複刻對照diag | 一致 | 盤點複核 | 複刻可信，消融有效 |
| 13 | W1 Blending根因/dense | Small type0 detail0/1/2 節點=143/139/153 顏色2 路徑8 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 14 | W1 Blending根因/dense | Small type1 detail0/1/2 節點=169/133/115 顏色2 路徑8 | CLI --type/--detail實跑 | 一致 | 盤點複核 | 官方顏色/路徑僅type1(Blending/Small/Trans)與type0(Without)吻合 |
| 15 | W1 Blending根因/dense | Small type2 detail0/1/2 節點=77/87/165 顏色2 路徑8 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 16 | W1 Blending根因/dense | Blending type0 detail0/1/2 節點=319/321/331 顏色9 路徑14 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 17 | W1 Blending根因/dense | Blending type1 detail0/1/2 節點=459/397/391 顏色6 路徑13 | CLI --type/--detail實跑 | 一致 | 盤點複核 | 官方顏色/路徑僅type1(Blending/Small/Trans)與type0(Without)吻合 |
| 18 | W1 Blending根因/dense | Blending type2 detail0/1/2 節點=241/251/291 顏色9 路徑13 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 19 | W1 Blending根因/dense | Transparency type0 detail0/1/2 節點=238/233/305 顏色4 路徑6 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 20 | W1 Blending根因/dense | Transparency type1 detail0/1/2 節點=344/320/372 顏色4 路徑6 | CLI --type/--detail實跑 | 一致 | 盤點複核 | 官方顏色/路徑僅type1(Blending/Small/Trans)與type0(Without)吻合 |
| 21 | W1 Blending根因/dense | Transparency type2 detail0/1/2 節點=152/189/255 顏色4 路徑6 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 22 | W1 Blending根因/dense | Without type0 detail0/1/2 節點=245/245/257 顏色2 路徑8 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 23 | W1 Blending根因/dense | Without type1 detail0/1/2 節點=555/651/751 顏色2 路徑8 | CLI --type/--detail實跑 | 一致 | 盤點複核 | 官方顏色/路徑僅type1(Blending/Small/Trans)與type0(Without)吻合 |
| 24 | W1 Blending根因/dense | Without type2 detail0/1/2 節點=191/211/299 顏色2 路徑8 | CLI --type/--detail實跑 | 一致 | 盤點複核 |  |
| 25 | W1 Blending根因/dense | dense適用條件: antiAliased僅type1三detail皆true，type0/2皆false | presetParams表+presets.md | 一致 | 盤點複核 | detail不改變aa |
| 26 | W1 Blending根因/dense | stat_thresh_final type1三detail皆0.2，type0為0.7/0.6/0.5，type2為10/3/0.5 | presetParams表 | 一致 | 盤點複核 | detail差異來自prior/lambda/noise非stat |
| 27 | W1 Blending根因/dense | removeRedundant a3=is_anti_aliased(Shared+900)，pattern段僅!a3 | dll.c L11788/L10422+audit13 | 一致 | 盤點複核 | dense條件證據正確 |
| 28 | W1 Blending根因/dense | advanced useContourAa僅改measurementTypes/prior/len，不改ep.antiAliased | engine.cpp applyAdvancedContourSmoothness | 推定偏離 | 已知未修 | fitChain dense條件與contour-aa開關未連動，證據不足不改 |
| 29 | W1 Blending根因/dense | fitChain傳st非stSmooth，bezier參數不受advanced插值影響 | engine.cpp L4763 | 一致 | 盤點複核 | advanced僅prior/len/measurement |
| 30 | W1 Blending根因/dense | maxIter=10 節點=137/410/345/263 | A18_ITER插樁CLI | 一致 | 盤點複核 |  |
| 31 | W1 Blending根因/dense | maxIter=20 節點=133/397/320/245 | A18_ITER插樁CLI | 一致 | 盤點複核 |  |
| 32 | W1 Blending根因/dense | maxIter=40 節點=135/407/342/253 | A18_ITER插樁CLI | 一致 | 盤點複核 | iter40更差:thresh爬升變慢改變級聯，非未收斂 |
| 33 | W1 Blending根因/dense | maxIter=80 節點=135/415/343/255 | A18_ITER插樁CLI | 一致 | 盤點複核 |  |
| 34 | W1 Blending根因/dense | Blending各鏈合併在iter12-13後歸零，之後僅swap | A18_DIAG fragsPerIter | 一致 | 盤點複核 | 迭代上限非綁定因素 |
| 35 | W1 Blending根因/dense | Small/Transparency合併同樣iter13前結束 | A18_DIAG | 一致 | 盤點複核 |  |
| 36 | W1 Blending根因/dense | 抽稀間距1px frag總數=63/185/214/143 | python複刻消融 | 一致 | 盤點複核 | 僅量化，不擬合選參 |
| 37 | W1 Blending根因/dense | 抽稀間距1.5px frag總數=60/183/205/139 | python複刻消融 | 一致 | 盤點複核 | 僅量化，不擬合選參 |
| 38 | W1 Blending根因/dense | 抽稀間距2px frag總數=66/181/217/140 | python複刻消融 | 一致 | 盤點複核 | 僅量化，不擬合選參 |
| 39 | W1 Blending根因/dense | 抽稀間距3px frag總數=104/170/220/128 | python複刻消融 | 一致 | 盤點複核 | 僅量化，不擬合選參 |
| 40 | W1 Blending根因/dense | 抽稀間距4px frag總數=113/182/231/125 | python複刻消融 | 一致 | 盤點複核 | 僅量化，不擬合選參 |
| 41 | W1 Blending根因/dense | 抽稀間距6px frag總數=89/292/273/136 | python複刻消融 | 一致 | 盤點複核 | 僅量化，不擬合選參 |
| 42 | W1 Blending根因/dense | dense frag Blending204 vs thin4 182(+22)，Small69 vs113(-44) | 複刻 | 推定偏離 | 已知未修 | 大環dense SSE累積、小環sagitta阻斷，交叉現象 |
| 43 | W1 Blending根因/dense | SSE為原始平方和不除點數，dense內點約thin4的4倍，metric同比例放大 | dll.c fitBezierCurve+blackbox 3.2 | 一致 | 盤點複核 | Blending上升的數學必然(給定我方輪廓) |
| 44 | W1 Blending根因/dense | 消融 last_pair(處理末對) frag=61/188/216/117 | python複刻 | 一致 | 盤點複核 | 每鏈恰-1 frag左右，末對成本量化 |
| 45 | W1 Blending根因/dense | 消融 no_skip(合併後重比) frag=71/211/231/127 | python複刻 | 一致 | 盤點複核 | 原版skip證據正確，重比更差 |
| 46 | W1 Blending根因/dense | 消融 no_swap frag=70/214/226/127 | python複刻 | 一致 | 盤點複核 | swap有益，Blending-10 frag |
| 47 | W1 Blending根因/dense | 消融 both2(m<=2兩點SSE) frag=68/212/220/130 | python複刻 | 一致 | 盤點複核 | 原版僅首點證據正確 |
| 48 | W1 Blending根因/dense | 消融 uniform_time frag=81/282/242/163 | python複刻 | 一致 | 盤點複核 | 弦長時間證據正確 |
| 49 | W1 Blending根因/dense | 消融 cubic3(m=3三次) frag=72/207/224/129 | python複刻 | 一致 | 盤點複核 | 原版二次升階證據正確 |
| 50 | W1 Blending根因/dense | 消融 thresh0.3 frag=65/189/211/147 | python複刻 | 一致 | 盤點複核 | 敏感度量化，不調參 |
| 51 | W1 Blending根因/dense | 消融 thresh0.4 frag=63/188/198/131 | python複刻 | 一致 | 盤點複核 | 敏感度量化，不調參 |
| 52 | W1 Blending根因/dense | 消融 thresh0.6 frag=61/180/195/125 | python複刻 | 一致 | 盤點複核 | 敏感度量化，不調參 |
| 53 | W1 Blending根因/dense | 消融 thresh1.0 frag=61/169/182/125 | python複刻 | 一致 | 盤點複核 | 官方等效thresh約0.6-0.7(若輪廓相同)，僅推定 |
| 54 | W1 Blending根因/dense | 消融 wiggle alpha0.75 win5 frag=74/214/233/134 | python複刻 | 一致 | 盤點複核 | 移動平均平滑反而更差 |
| 55 | W1 Blending根因/dense | 消融 wiggle alpha0.5 win5 frag=78/235/252/133 | python複刻 | 一致 | 盤點複核 | 高頻wiggle非主因，形狀級偏差 |
| 56 | W1 Blending根因/dense | 消融 wiggle alpha0 win5 frag=79/251/259/150 | python複刻 | 一致 | 盤點複核 | 同上 |
| 57 | W1 Blending根因/dense | 消融 wiggle alpha0.5 win9 frag=82/255/255/137 | python複刻 | 一致 | 盤點複核 | 同上 |
| 58 | W1 Blending根因/dense | 消融 allow_right_span0 frag=69/204/225/125 | python複刻 | 一致 | 盤點複核 | swap guard不綁定 |
| 59 | W1 Blending根因/dense | 消融 allow_left_span0 frag=69/204/225/125 | python複刻 | 一致 | 盤點複核 | swap guard不綁定 |
| 60 | W1 Blending根因/dense | 消融 allow_both_span0 frag=69/204/225/125 | python複刻 | 一致 | 盤點複核 | 原版assert guard差異無影響 |
| 61 | W1 Blending根因/dense | Blending鏈0 n=1543 closed=1 finalFrags=33 | A18_DIAG | 一致 | 盤點複核 |  |
| 62 | W1 Blending根因/dense | Blending鏈1 n=1295 closed=0 finalFrags=25 | A18_DIAG | 一致 | 盤點複核 |  |
| 63 | W1 Blending根因/dense | Blending鏈2 n=841 closed=1 finalFrags=24 | A18_DIAG | 一致 | 盤點複核 |  |
| 64 | W1 Blending根因/dense | Blending鏈3 n=835 closed=1 finalFrags=22 | A18_DIAG | 一致 | 盤點複核 |  |
| 65 | W1 Blending根因/dense | Blending鏈4 n=687 closed=1 finalFrags=12 | A18_DIAG | 一致 | 盤點複核 |  |
| 66 | W1 Blending根因/dense | Blending鏈5 n=602 closed=0 finalFrags=3 | A18_DIAG | 一致 | 盤點複核 |  |
| 67 | W1 Blending根因/dense | Blending鏈6 n=495 closed=1 finalFrags=18 | A18_DIAG | 一致 | 盤點複核 |  |
| 68 | W1 Blending根因/dense | Blending鏈7 n=417 closed=0 finalFrags=3 | A18_DIAG | 一致 | 盤點複核 |  |
| 69 | W1 Blending根因/dense | Blending鏈8 n=407 closed=0 finalFrags=11 | A18_DIAG | 一致 | 盤點複核 |  |
| 70 | W1 Blending根因/dense | Blending鏈9 n=393 closed=0 finalFrags=3 | A18_DIAG | 一致 | 盤點複核 |  |
| 71 | W1 Blending根因/dense | Blending鏈10 n=377 closed=1 finalFrags=15 | A18_DIAG | 一致 | 盤點複核 |  |
| 72 | W1 Blending根因/dense | Blending鏈11 n=255 closed=0 finalFrags=3 | A18_DIAG | 一致 | 盤點複核 |  |
| 73 | W1 Blending根因/dense | Blending鏈12 n=250 closed=0 finalFrags=5 | A18_DIAG | 一致 | 盤點複核 |  |
| 74 | W1 Blending根因/dense | Blending鏈13 n=231 closed=1 finalFrags=8 | A18_DIAG | 一致 | 盤點複核 |  |
| 75 | W1 Blending根因/dense | Blending鏈14 n=225 closed=1 finalFrags=9 | A18_DIAG | 一致 | 盤點複核 |  |
| 76 | W1 Blending根因/dense | Blending鏈15 n=211 closed=1 finalFrags=5 | A18_DIAG | 一致 | 盤點複核 |  |
| 77 | W1 Blending根因/dense | Blending鏈16 n=192 closed=0 finalFrags=2 | A18_DIAG | 一致 | 盤點複核 |  |
| 78 | W1 Blending根因/dense | Blending鏈17 n=65 closed=0 finalFrags=3 | A18_DIAG | 一致 | 盤點複核 |  |
| 79 | W1 Blending根因/dense | Blending每鏈mergeableLeft多為1(16/18鏈)，恰為末對未處理 | A18_DIAG | 一致 | 盤點複核 | 原版同行為，成本已量化 |
| 80 | W1 Blending根因/dense | Blending blocked metric近[.2,.4)=19對、[.4,1)=28對 | A18_DIAG彙總 | 推定偏離 | 已知未修 | 門檻懸崖附近，小偏差放大 |
| 81 | W1 Blending根因/dense | Blending span分佈以16+為主，span1多為每鏈1個(seam/末段) | A18_DIAG | 一致 | 盤點複核 |  |
| 82 | W1 Blending根因/dense | 閉環seam旋轉frag變化±1~2/鏈，現行seam多近最小 | 複刻旋轉實驗 | 一致 | 盤點複核 | seam位置非根因 |
| 83 | W1 Blending根因/dense | 節點間距 Blending mean0.883 med0.894 p10 0.711 p90 1.000 | dump量測 | 一致 | 盤點複核 | 無間距異常 |
| 84 | W1 Blending根因/dense | /二階差/中位 Small0.0007/Blending0.0085/Trans0.0098/Without0.0184 | dump量測 | 推定偏離 | 已知未修 | Blending高頻成分高於Small大環 |
| 85 | W1 Blending根因/dense | 官方SVG L段僅圖框邊(Small4/Blending8/Without4/Trans0) | Sample Output解析 | 一致 | 盤點複核 | span1非官方L段來源 |
| 86 | W1 Blending根因/dense | 官方Blending最大path 148段/10 subpath(背景含洞) | Sample Output解析 | 一致 | 盤點複核 |  |
| 87 | W1 Blending根因/dense | 人物圖 detail1 自動抗鋸齒商標 type_code=4 顏色190 路徑228 節點3675 236x359 | CLI實跑 | 一致 | 盤點複核 | 見驗證節 |
| 88 | W1 Blending根因/dense | 結論:Blending上升為證據正確dense在目前上游輪廓下的必然結果，非dense實作錯誤 | 本輪全部消融 | 推定偏離 | 已知未修 | 差距在上游GM/init/prior/節點集合，未坐實不改 |
| 89 | W2 DLL擬合/平滑證據 | enumerateBoundaryNodes每邊界頂點一node | dll.c L9594 | 一致 | 盤點複核 |  |
| 90 | W2 DLL擬合/平滑證據 | removeRedundantNodes AA僅刪圖框共線(0x40) | dll.c L10074/L10320 | 一致 | 盤點複核 |  |
| 91 | W2 DLL擬合/平滑證據 | pattern刪除僅非AA(!a3) | dll.c L10422 | 一致 | 盤點複核 |  |
| 92 | W2 DLL擬合/平滑證據 | removeRedundant呼叫端傳is_anti_aliased | dll.c L11788 | 一致 | 盤點複核 |  |
| 93 | W2 DLL擬合/平滑證據 | junction節點type3(2x2標籤等對<=1) | dll.c L11778前段 | 一致 | 盤點複核 |  |
| 94 | W2 DLL擬合/平滑證據 | 圖框角節點type3，邊中段type0 | dll.c L24617 setInitialNodePositionAndType | 一致 | 盤點複核 |  |
| 95 | W2 DLL擬合/平滑證據 | initializeFragments frag數=end-start，每frag span1 dirty=1 | dll.c L3644 | 一致 | 盤點複核 |  |
| 96 | W2 DLL擬合/平滑證據 | Fragment欄位 start+0/len+4/next+8/cost+16/dirty+24 | dll.c L3644/L6922 | 一致 | 盤點複核 |  |
| 97 | W2 DLL擬合/平滑證據 | computeSelfCost dirty才重算並快取 | dll.c L6922 | 一致 | 盤點複核 |  |
| 98 | W2 DLL擬合/平滑證據 | computeDislikeOf self-fit(偏移)，變長取負號 | dll.c L6955 | 一致 | 盤點複核 |  |
| 99 | W2 DLL擬合/平滑證據 | computeSwapMetric dislike差 | dll.c L7072前 | 一致 | 盤點複核 |  |
| 100 | W2 DLL擬合/平滑證據 | computeMergeMetric fit(合併)-fitA-fitB | dll.c L7072 | 一致 | 盤點複核 |  |
| 101 | W2 DLL擬合/平滑證據 | considerMergeAndSwap metric<thresh合併 | dll.c L7163 | 一致 | 盤點複核 |  |
| 102 | W2 DLL擬合/平滑證據 | consider左移條件 dislike(B,-1,0)-dislike(A,0,-1)<0 | dll.c L7163 | 一致 | 盤點複核 |  |
| 103 | W2 DLL擬合/平滑證據 | consider右移條件 dislike(A,0,1)-dislike(B,1,0)<0 | dll.c L7163 | 一致 | 盤點複核 |  |
| 104 | W2 DLL擬合/平滑證據 | merge後A.next跳過B，同輪不重比A-C | dll.c L7292掃描 | 一致 | 盤點複核 |  |
| 105 | W2 DLL擬合/平滑證據 | 掃描只處理有next且next有next者，末對不處理 | dll.c L7377 | 一致 | 盤點複核 |  |
| 106 | W2 DLL擬合/平滑證據 | thresh初值initial，iter0即以initial掃描 | dll.c L7292 | 一致 | 盤點複核 |  |
| 107 | W2 DLL擬合/平滑證據 | factor=exp((float)(log(final/initial)/(maxIter*0.5)))再cast float | dll.c L7292+blackbox3.3 | 一致 | 盤點複核 |  |
| 108 | W2 DLL擬合/平滑證據 | thresh更新:iter<maxIter*0.5乘factor，否則=final | dll.c L7384 | 一致 | 盤點複核 |  |
| 109 | W2 DLL擬合/平滑證據 | maxIter跑滿無提早停止 | dll.c L7292 | 一致 | 盤點複核 |  |
| 110 | W2 DLL擬合/平滑證據 | selectKeepers先mergeAndSwapLoop再標keeper | dll.c L7404 | 一致 | 盤點複核 |  |
| 111 | W2 DLL擬合/平滑證據 | selectKeepers frag起點type5、內部type1+curveId | dll.c L7566/L7620 | 一致 | 盤點複核 |  |
| 112 | W2 DLL擬合/平滑證據 | selectKeepers run起訖節點type4 | dll.c L7648/L7681 | 一致 | 盤點複核 |  |
| 113 | W2 DLL擬合/平滑證據 | selectKeepers span<=1 frag不標內部仍計curveCount | dll.c L7404 | 一致 | 盤點複核 |  |
| 114 | W2 DLL擬合/平滑證據 | segmentContours跳過type!=0節點 | dll.c L7709 | 一致 | 盤點複核 |  |
| 115 | W2 DLL擬合/平滑證據 | segmentContours followContour雙向找run起訖 | dll.c L7709 | 一致 | 盤點複核 |  |
| 116 | W2 DLL擬合/平滑證據 | followContour沿環至type!=a11或回起點 | dll.c L3514 | 一致 | 盤點複核 |  |
| 117 | W2 DLL擬合/平滑證據 | fitBezierCurves僅type1節點觸發fit | dll.c L6655 | 一致 | 盤點複核 |  |
| 118 | W2 DLL擬合/平滑證據 | fitBezierCurves span為type1連續段兩端 | dll.c L6655 | 一致 | 盤點複核 |  |
| 119 | W2 DLL擬合/平滑證據 | span1 frag無type1節點不建curve | dll.c L6655推論 | 推定偏離 | 已知未修 | 我方chain未切段/span1以cubic輸出 |
| 120 | W2 DLL擬合/平滑證據 | computeDataAndTime data=內部頂點座標 | dll.c L3738 | 一致 | 盤點複核 |  |
| 121 | W2 DLL擬合/平滑證據 | computeDataAndTime time=弦長正規化 | dll.c L3738 | 一致 | 盤點複核 |  |
| 122 | W2 DLL擬合/平滑證據 | computeDataAndTime a14旗標標記內部節點byte=2 | dll.c L3738 | 一致 | 盤點複核 |  |
| 123 | W2 DLL擬合/平滑證據 | fitBezierCurve P0/P1/P2/P3初始化point(start/start+1/end-1/end) | dll.c L6238 | 一致 | 盤點複核 |  |
| 124 | W2 DLL擬合/平滑證據 | fit m<=0回傳0控制點維持初始化 | dll.c L6238 | 一致 | 盤點複核 |  |
| 125 | W2 DLL擬合/平滑證據 | fit m>3三次LS固定端點1e-5正則 | dll.c L6238+blackbox3.2 | 一致 | 盤點複核 |  |
| 126 | W2 DLL擬合/平滑證據 | fit m=3二次LS升階 | dll.c L6238 | 一致 | 盤點複核 |  |
| 127 | W2 DLL擬合/平滑證據 | fit m=1/2控制點0.75/0.25 | dll.c L6238常數0x36C9E2380/388 | 一致 | 盤點複核 |  |
| 128 | W2 DLL擬合/平滑證據 | fit m=1/2 SSE僅首內點對直線插值 | dll.c L6238尾段 | 一致 | 盤點複核 |  |
| 129 | W2 DLL擬合/平滑證據 | fit SSE原始平方和無正規化 | blackbox3.2 | 一致 | 盤點複核 |  |
| 130 | W2 DLL擬合/平滑證據 | Bezier findPotential資料項+切線懲罰W=10 | blackbox3.4 | 一致 | 盤點複核 |  |
| 131 | W2 DLL擬合/平滑證據 | 切線懲罰跳過bit0旗標共用頂點 | blackbox3.4 | 一致 | 盤點複核 |  |
| 132 | W2 DLL擬合/平滑證據 | 自由變數僅內部控制點，端點固定 | blackbox3.5 | 一致 | 盤點複核 |  |
| 133 | W2 DLL擬合/平滑證據 | execute順序initialize->segmentContours->fitBezierCurves->buildCurveReferenceArrays | dll.c L7937 | 一致 | 盤點複核 |  |
| 134 | W2 DLL擬合/平滑證據 | puncture命中設node type3 | dll.c L15374 | 一致 | 盤點複核 |  |
| 135 | W2 DLL擬合/平滑證據 | puncture type3使segmentContours切段 | dll.c L7709推論 | 推定偏離 | 已知未修 | 我方chain未切段/span1以cubic輸出 |
| 136 | W2 DLL擬合/平滑證據 | angular prior sqrt(2-2cos+0.001) | dll.c L12674 | 一致 | 盤點複核 |  |
| 137 | W2 DLL擬合/平滑證據 | angular length項(l2/ce2-l1/ce1)^2*lenPen[phase] | dll.c L12674 | 一致 | 盤點複核 |  |
| 138 | W2 DLL擬合/平滑證據 | quadratic prior正規化邊向量差平方 | dll.c L12473 | 一致 | 盤點複核 |  |
| 139 | W2 DLL擬合/平滑證據 | prior總和乘prior_strength[phase] | dll.c L13218 | 一致 | 盤點複核 |  |
| 140 | W2 DLL擬合/平滑證據 | air係數prior_strength*air_weight(5) | dll.c L13218 | 一致 | 盤點複核 |  |
| 141 | W2 DLL擬合/平滑證據 | anti quad淨係數1.0 | dll.c L13218/L14007 | 一致 | 盤點複核 |  |
| 142 | W2 DLL擬合/平滑證據 | ce_step初值1 | dll.c L20549 | 一致 | 盤點複核 |  |
| 143 | W2 DLL擬合/平滑證據 | compaction ce_step=步距差 | dll.c L11151 | 一致 | 盤點複核 |  |
| 144 | W2 DLL擬合/平滑證據 | initializeNodePosition 2x2 WeightsFinder權重 | dll.c L14160 | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 145 | W2 DLL擬合/平滑證據 | initializeNodePosition偏移矩陣0.7071*0.5 | dll.c L14508 | 一致 | 盤點複核 |  |
| 146 | W2 DLL擬合/平滑證據 | initializeNodePosition clamp+-0.333 | dll.c L14511 | 一致 | 盤點複核 |  |
| 147 | W2 DLL擬合/平滑證據 | perturbation_range preset0.01/detail2 AA0.1 | presets.md | 一致 | 盤點複核 |  |
| 148 | W2 DLL擬合/平滑證據 | GM逐region外環投放crumb | residual-gm-air | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 149 | W2 DLL擬合/平滑證據 | GM pair配對other=next同region否則self | audit16 W1 | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 150 | W2 DLL擬合/平滑證據 | CG Fletcher-Reeves beta | residual-optimizer-classifier | 一致 | 盤點複核 |  |
| 151 | W2 DLL擬合/平滑證據 | CG knockOut條件無梯度範數收斂 | blackbox Part3 | 一致 | 盤點複核 |  |
| 152 | E DLL核心函式 | BezierFitter::BezierFitter | dll.c L2131 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 153 | E DLL核心函式 | BezierFitter::~BezierFitter | dll.c L2147 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 154 | E DLL核心函式 | BezierFitter::initialize | dll.c L2155 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 155 | E DLL核心函式 | BezierFitter::buildCurveReferenceArrays | dll.c L2270 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 156 | E DLL核心函式 | BezierFitter::followContour | dll.c L3514 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 157 | E DLL核心函式 | BezierFitter::initializeFragments | dll.c L3644 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 158 | E DLL核心函式 | BezierFitter::memoryUsed | dll.c L4114 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 159 | E DLL核心函式 | BezierFitter::getStateVariable | dll.c L4158 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 160 | E DLL核心函式 | BezierFitter::setStateVariable | dll.c L4281 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 161 | E DLL核心函式 | VectorImage::isBezierWithFreeVariables | dll.c L5723 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 162 | E DLL核心函式 | BezierFitter::findNumericalGradient | dll.c L5826 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 163 | E DLL核心函式 | BezierFitter::findHessianAndGradient | dll.c L6021 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 164 | E DLL核心函式 | BezierFitter::fitBezierCurves | dll.c L6655 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 165 | E DLL核心函式 | BezierFitter::computeSelfCost | dll.c L6922 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 166 | E DLL核心函式 | BezierFitter::computeDislikeOf | dll.c L6955 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 167 | E DLL核心函式 | BezierFitter::computeMergeMetric | dll.c L7072 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 168 | E DLL核心函式 | BezierFitter::fitBezierCurve | dll.c L7153 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 169 | E DLL核心函式 | BezierFitter::considerMergeAndSwap | dll.c L7163 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 170 | E DLL核心函式 | BezierFitter::mergeAndSwapLoop | dll.c L7292 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 171 | E DLL核心函式 | BezierFitter::selectKeepers | dll.c L7404 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 172 | E DLL核心函式 | BezierFitter::segmentContours | dll.c L7709 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 173 | E DLL核心函式 | BezierFitter::execute | dll.c L7937 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 174 | E DLL核心函式 | BoundaryTracer::~BoundaryTracer | dll.c L8000 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 175 | E DLL核心函式 | BoundaryTracer::finalize | dll.c L8019 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 176 | E DLL核心函式 | BoundaryTracer::patternMatch | dll.c L8039 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 177 | E DLL核心函式 | BoundaryTracer::memoryUsed | dll.c L8081 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 178 | E DLL核心函式 | BoundaryTracer::BoundaryTracer | dll.c L8088 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 179 | E DLL核心函式 | BoundaryTracer::traceBoundary | dll.c L8424 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 180 | E DLL核心函式 | BoundaryTracer::enumerateBoundaryNodes | dll.c L9594 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 181 | E DLL核心函式 | BoundaryTracer::removeRedundantNodes | dll.c L10074 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 182 | E DLL核心函式 | BoundaryTracer::execute | dll.c L11310 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 183 | E DLL核心函式 | ContourSmoother::size | dll.c L12281 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 184 | E DLL核心函式 | ContourSmoother::afterMove | dll.c L12287 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 185 | E DLL核心函式 | ContourSmoother::afterCGReset | dll.c L12297 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 186 | E DLL核心函式 | ContourSmoother::findSqrtPriorGradient | dll.c L12307 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 187 | E DLL核心函式 | ContourSmoother::findSqrtPriorPotential | dll.c L12345 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 188 | E DLL核心函式 | ContourSmoother::endOfIteration | dll.c L12386 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 189 | E DLL核心函式 | GenerativeModel::checkFlaggedRegionsForInversions | dll.c L12427 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 190 | E DLL核心函式 | ContourSmoother::findQuadraticPriorPotential | dll.c L12473 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 191 | E DLL核心函式 | ContourSmoother::findQuadraticPriorGradient | dll.c L12560 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 192 | E DLL核心函式 | ContourSmoother::findAngularPriorPotential | dll.c L12674 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 193 | E DLL核心函式 | ContourSmoother::findAngularPriorGradient | dll.c L12807 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 194 | E DLL核心函式 | ContourSmoother::getGradientPointers | dll.c L13007 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 195 | E DLL核心函式 | ContourSmoother::getStatePointers | dll.c L13084 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 196 | E DLL核心函式 | ContourSmoother::getSearchDirectionPointers | dll.c L13124 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 197 | E DLL核心函式 | ContourSmoother::ContourSmoother | dll.c L13873 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 198 | E DLL核心函式 | ContourSmoother::~ContourSmoother | dll.c L14031 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 199 | E DLL核心函式 | ContourSmoother::dumpSettings | dll.c L14073 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 200 | E DLL核心函式 | ContourSmoother::initializeConjugateGradientData | dll.c L14082 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 201 | E DLL核心函式 | ContourSmoother::initializeLineSearchData | dll.c L14108 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 202 | E DLL核心函式 | ContourSmoother::restore | dll.c L14128 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 203 | E DLL核心函式 | ContourSmoother::initializeNodePosition | dll.c L14160 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 204 | E DLL核心函式 | ContourSmoother::initializeNodePositions | dll.c L14577 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 205 | E DLL核心函式 | ContourSmoother::initialize | dll.c L14716 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 206 | E DLL核心函式 | ContourSmoother::isProbablyPuncturedNodeOld | dll.c L14783 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 207 | E DLL核心函式 | ContourSmoother::punctureCorners | dll.c L14794 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 208 | E DLL核心函式 | ContourSmoother::executeCurrentPhase | dll.c L15640 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 209 | E DLL核心函式 | Optimizer::doCG | dll.c L15757 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 210 | E DLL核心函式 | ContourSmoother::execute | dll.c L15827 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 211 | E DLL核心函式 | ContourSmoother::memoryUsed | dll.c L15912 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 212 | E DLL核心函式 | ContourSmoother::findGradient | dll.c L15918 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 213 | E DLL核心函式 | VectorImage::VectorImage | dll.c L20673 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 214 | E DLL核心函式 | VectorImage::~VectorImage | dll.c L20695 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 215 | E DLL核心函式 | VectorImage::clear | dll.c L20785 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 216 | E DLL核心函式 | VectorImage::findIntersection | dll.c L20864 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 217 | E DLL核心函式 | VectorImage::decrementNodeCounts | dll.c L20919 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 218 | E DLL核心函式 | VectorImage::clearNodeFlags | dll.c L20946 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 219 | E DLL核心函式 | VectorImage::setNodeInversionState | dll.c L20975 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 220 | E DLL核心函式 | VectorImage::isPointOnLineSegment | dll.c L20996 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 221 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSign | dll.c L21037 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 222 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSignOnUnitCircle | dll.c L21178 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 223 | E DLL核心函式 | VectorImage::findRayIntersectionCrossProductSign | dll.c L21285 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 224 | E DLL核心函式 | VectorImage::freeKdTree | dll.c L21350 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 225 | E DLL核心函式 | VectorImage::setNodesSize | dll.c L21371 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 226 | E DLL核心函式 | VectorImage::initializeEdgeNodeCounts | dll.c L21437 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 227 | E DLL核心函式 | VectorImage::clampMarginNodes | dll.c L21457 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 228 | E DLL核心函式 | VectorImage::isIntersection | dll.c L21496 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 229 | E DLL核心函式 | VectorImage::memoryUsed | dll.c L21541 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 230 | E DLL核心函式 | VectorImage::getNodeIndex | dll.c L23501 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 231 | E DLL核心函式 | VectorImage::buildKdTree | dll.c L23510 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 232 | E DLL核心函式 | VectorImage::getBezierPointDa | dll.c L23732 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 233 | E DLL核心函式 | VectorImage::getStateOffset | dll.c L23979 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 234 | E DLL核心函式 | VectorImage::getStartTangentDaFa | dll.c L24033 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 235 | E DLL核心函式 | VectorImage::getEndTangentDaFa | dll.c L24085 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 236 | E DLL核心函式 | VectorImage::getNode | dll.c L24137 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 237 | E DLL核心函式 | VectorImage::isInsideRegion | dll.c L24150 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 238 | E DLL核心函式 | VectorImage::updateArea | dll.c L24211 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 239 | E DLL核心函式 | VectorImage::clampEdgeNodes | dll.c L24257 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 240 | E DLL核心函式 | VectorImage::getNodeIJ | dll.c L24357 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 241 | E DLL核心函式 | VectorImage::getMovedVector | dll.c L24372 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 242 | E DLL核心函式 | VectorImage::computeInsideNormal | dll.c L24389 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 243 | E DLL核心函式 | VectorImage::initializeMarginNodes | dll.c L24497 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 244 | E DLL核心函式 | VectorImage::setInitialNodePositionAndType | dll.c L24617 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 245 | E DLL核心函式 | VectorImage::resetNodePositionsAndFlags | dll.c L24656 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 246 | E DLL核心函式 | VectorImage::computeBaseSignOffset | dll.c L24769 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 247 | E DLL核心函式 | VectorImage::updateBaseSignOffset | dll.c L24969 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 248 | E DLL核心函式 | VectorImage::flagInversionNodesForRegion | dll.c L24988 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 249 | E DLL核心函式 | VectorImage::flagInversionNodes | dll.c L25392 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 250 | E DLL核心函式 | VectorImage::buildIricNeighbors | dll.c L25436 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 251 | E DLL核心函式 | VectorImage::findNodeAt | dll.c L25746 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 252 | E DLL核心函式 | VectorImage::exportVectorImage | dll.c L25921 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 253 | E DLL核心函式 | VectorImage::importVectorImage | dll.c L26460 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 254 | E DLL核心函式 | VectorImage::countIntersections | dll.c L29992 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 255 | E DLL核心函式 | VectorImage::outputErrorStats | dll.c L30440 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 256 | E DLL核心函式 | CoreEngine::classifyImage | dll.c L30661 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 257 | E DLL核心函式 | CoreEngine::~CoreEngine | dll.c L31567 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 258 | E DLL核心函式 | CoreEngine::clean | dll.c L31857 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 259 | E DLL核心函式 | CoreEngine::initialize | dll.c L31957 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 260 | E DLL核心函式 | CoreEngine::setImageFilename | dll.c L31983 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 261 | E DLL核心函式 | CoreEngine::getSegmentation | dll.c L32002 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 262 | E DLL核心函式 | CoreEngine::registerOptimizerParameters | dll.c L32013 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 263 | E DLL核心函式 | CoreEngine::registerParameters | dll.c L32452 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 264 | E DLL核心函式 | CoreEngine::loadParameters | dll.c L33383 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 265 | E DLL核心函式 | CoreEngine::saveParameters | dll.c L33444 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 266 | E DLL核心函式 | CoreEngine::initializeTask | dll.c L33505 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 267 | E DLL核心函式 | CoreEngine::setProgressCallback | dll.c L33525 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 268 | E DLL核心函式 | CoreEngine::computeProgress | dll.c L33532 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 269 | E DLL核心函式 | CoreEngine::triggerProgress | dll.c L33795 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 270 | E DLL核心函式 | CoreEngine::triggerFinegrainedProgress | dll.c L33841 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 271 | E DLL核心函式 | CoreEngine::loadEngineParameters | dll.c L33847 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 272 | E DLL核心函式 | CoreEngine::CoreEngine | dll.c L34305 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 273 | E DLL核心函式 | Exporter::Exporter | dll.c L34777 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 274 | E DLL核心函式 | Exporter::~Exporter | dll.c L34813 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 275 | E DLL核心函式 | Exporter::computeImAndPtSizes | dll.c L34880 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 276 | E DLL核心函式 | Exporter::setupExporter | dll.c L34961 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 277 | E DLL核心函式 | Exporter::useCompoundPaths | dll.c L34972 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 278 | E DLL核心函式 | Exporter::memoryUsed | dll.c L34978 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 279 | E DLL核心函式 | Exporter::writeLineOrCurve | dll.c L35016 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 280 | E DLL核心函式 | Exporter::groupRegionsByColor | dll.c L35185 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 281 | E DLL核心函式 | Exporter::writeW | dll.c L35592 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 282 | E DLL核心函式 | Exporter::writeEPS | dll.c L35934 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 283 | E DLL核心函式 | Exporter::writeSVG | dll.c L36081 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 284 | E DLL核心函式 | Exporter::writeDXF | dll.c L36229 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 285 | E DLL核心函式 | Exporter::writeAI | dll.c L36354 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 286 | E DLL核心函式 | Exporter::writePDF | dll.c L36502 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 287 | E DLL核心函式 | Exporter::writeVectorFileW | dll.c L36650 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 288 | E DLL核心函式 | Exporter::generateCompoundCurves | dll.c L36957 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 289 | E DLL核心函式 | Exporter::execute | dll.c L37859 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 290 | E DLL核心函式 | GenerativeModel::ffCheck | dll.c L38348 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 291 | E DLL核心函式 | GenerativeModel::ffMark | dll.c L38515 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 292 | E DLL核心函式 | GenerativeModel::~GenerativeModel | dll.c L38592 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 293 | E DLL核心函式 | GenerativeModel::dump_crumb_header | dll.c L38655 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 294 | E DLL核心函式 | GenerativeModel::dump_crumb | dll.c L38686 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 295 | E DLL核心函式 | GenerativeModel::startNewRegion | dll.c L38904 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 296 | E DLL核心函式 | GenerativeModel::cleanOutSingleCrumbRegions | dll.c L38919 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 297 | E DLL核心函式 | GenerativeModel::cleanOutTwoCrumbRegions | dll.c L38956 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 298 | E DLL核心函式 | GenerativeModel::regionToIsland | dll.c L39084 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 299 | E DLL核心函式 | GenerativeModel::dump_islands | dll.c L39116 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 300 | E DLL核心函式 | GenerativeModel::computePartialGradients | dll.c L39253 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 301 | E DLL核心函式 | GenerativeModel::debugClosePixel | dll.c L39349 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 302 | E DLL核心函式 | GenerativeModel::clearErrorStats | dll.c L39543 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 303 | E DLL核心函式 | GenerativeModel::outputErrorStats | dll.c L39549 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 304 | E DLL核心函式 | GenerativeModel::memoryUsed | dll.c L39653 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 305 | E DLL核心函式 | GenerativeModel::setup | dll.c L39766 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 306 | E DLL核心函式 | GenerativeModel::dropBreadCrumbs | dll.c L40215 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 307 | E DLL核心函式 | GenerativeModel::insertCornerNode | dll.c L40952 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 308 | E DLL核心函式 | GenerativeModel::insertCornerNodes | dll.c L40987 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 309 | E DLL核心函式 | GenerativeModel::checkInsertCornerNodes | dll.c L41081 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 310 | E DLL核心函式 | GenerativeModel::checkCloseRegion | dll.c L41161 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 311 | E DLL核心函式 | GenerativeModel::closePixel | dll.c L41236 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 312 | E DLL核心函式 | GenerativeModel::dump_to_disk | dll.c L41649 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 313 | E DLL核心函式 | GenerativeModel::GenerativeModel | dll.c L42274 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 314 | E DLL核心函式 | GenerativeModel::findPixelRegion | dll.c L42480 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 315 | E DLL核心函式 | GenerativeModel::flagRegionForInversionCheck | dll.c L42515 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 316 | E DLL核心函式 | GenerativeModel::findPixelGradient | dll.c L43524 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 317 | E DLL核心函式 | GenerativeModel::findGradient | dll.c L44353 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 318 | E DLL核心函式 | GenerativeModel::findPotential | dll.c L44429 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 319 | E DLL核心函式 | GenerativeModel::render | dll.c L45026 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 320 | E DLL核心函式 | Optimizer::Optimizer | dll.c L45235 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 321 | E DLL核心函式 | Optimizer::deleteAll | dll.c L45260 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 322 | E DLL核心函式 | Optimizer::~Optimizer | dll.c L45286 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 323 | E DLL核心函式 | Optimizer::setup | dll.c L45296 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 324 | E DLL核心函式 | Optimizer::printStateVector | dll.c L45429 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 325 | E DLL核心函式 | Optimizer::findPotential | dll.c L45491 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 326 | E DLL核心函式 | Optimizer::doFiniteDifference | dll.c L45497 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 327 | E DLL核心函式 | Optimizer::findGradient | dll.c L45618 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 328 | E DLL核心函式 | Optimizer::move | dll.c L45643 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 329 | E DLL核心函式 | Optimizer::storeState | dll.c L45711 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 330 | E DLL核心函式 | Optimizer::recallState | dll.c L45738 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 331 | E DLL核心函式 | Optimizer::resetBestYet | dll.c L45779 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 332 | E DLL核心函式 | Optimizer::knockOutCheck | dll.c L45789 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 333 | E DLL核心函式 | Optimizer::doBacktrackLineSearch | dll.c L45817 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 334 | E DLL核心函式 | Optimizer::doQuadraticLineSearch | dll.c L45859 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 335 | E DLL核心函式 | Optimizer::doThoroughLineSearch | dll.c L46088 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 336 | E DLL核心函式 | Optimizer::doSecantLineSearch | dll.c L46094 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 337 | E DLL核心函式 | Optimizer::doBlindLineSearch | dll.c L46100 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 338 | E DLL核心函式 | Optimizer::doLineSearch | dll.c L46225 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 339 | E DLL核心函式 | Optimizer::forceCGReset | dll.c L46473 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 340 | E DLL核心函式 | Optimizer::initializeRun | dll.c L46511 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 341 | E DLL核心函式 | Optimizer::memoryUsed | dll.c L46532 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 342 | E DLL核心函式 | Optimizer::doBasicCG | dll.c L46550 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 343 | E DLL核心函式 | Optimizer::compareGradients | dll.c L47133 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 344 | E DLL核心函式 | PaletteFinder::~PaletteFinder | dll.c L48393 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 345 | E DLL核心函式 | PaletteFinder::initializeDimensions | dll.c L48502 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 346 | E DLL核心函式 | PaletteFinder::clear | dll.c L48519 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 347 | E DLL核心函式 | PaletteFinder::getPalette | dll.c L48525 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 348 | E DLL核心函式 | PaletteFinder::setPalette | dll.c L48566 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 349 | E DLL核心函式 | PaletteFinder::computePixelCost | dll.c L48612 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 350 | E DLL核心函式 | PaletteFinder::computeCost | dll.c L48834 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 351 | E DLL核心函式 | PaletteFinder::randomizeColor | dll.c L48908 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 352 | E DLL核心函式 | PaletteFinder::initializeK | dll.c L48925 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 353 | E DLL核心函式 | PaletteFinder::assignK | dll.c L49027 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 354 | E DLL核心函式 | PaletteFinder::executeSingleAssignK | dll.c L49337 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 355 | E DLL核心函式 | PaletteFinder::computeWeightedMeanColors | dll.c L49362 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 356 | E DLL核心函式 | PaletteFinder::computeMeanColors | dll.c L49702 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 357 | E DLL核心函式 | PaletteFinder::doKMeans | dll.c L50065 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 358 | E DLL核心函式 | PaletteFinder::memoryUsed | dll.c L50293 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 359 | E DLL核心函式 | PaletteFinder::writePaletteWithScoreStringList | dll.c L50578 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 360 | E DLL核心函式 | PaletteFinder::PaletteFinder | dll.c L50828 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 361 | E DLL核心函式 | PaletteFinder::doHistogram | dll.c L52845 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 362 | E DLL核心函式 | PaletteFinder::findPalette | dll.c L52970 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 363 | E DLL核心函式 | PaletteFinder::findPalettes | dll.c L53094 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 364 | E DLL核心函式 | PaletteFinder::checkInitialize | dll.c L53254 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 365 | E DLL核心函式 | ParameterClassifier::dumpEdge | dll.c L54762 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 366 | E DLL核心函式 | ParameterClassifier::computeEdgeProfileFeature | dll.c L54882 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 367 | E DLL核心函式 | ParameterClassifier::computeFeatureCorrelation | dll.c L55043 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 368 | E DLL核心函式 | ParameterClassifier::correlateFeatureBases | dll.c L55075 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 369 | E DLL核心函式 | ParameterClassifier::computeTestCorrelation | dll.c L55373 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 370 | E DLL核心函式 | ParameterClassifier::memoryUsed | dll.c L55404 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 371 | E DLL核心函式 | ParameterClassifier::correlateBases | dll.c L55410 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 372 | E DLL核心函式 | ParameterClassifier::extractStripes | dll.c L55866 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 373 | E DLL核心函式 | ParameterClassifier::writeClassification | dll.c L56313 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 374 | E DLL核心函式 | ParameterClassifier::classifyParameters | dll.c L57267 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 375 | E DLL核心函式 | ParameterClassifier::ParameterClassifier | dll.c L59115 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 376 | E DLL核心函式 | ParameterClassifier::classifyImage | dll.c L60301 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 377 | E DLL核心函式 | PixelSegmenter::PixelSegmenter | dll.c L61559 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 378 | E DLL核心函式 | PixelSegmenter::computeAffinityCost | dll.c L61576 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 379 | E DLL核心函式 | PixelSegmenter::affinityLoop | dll.c L61795 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 380 | E DLL核心函式 | PixelSegmenter::preSegmentation | dll.c L62204 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 381 | E DLL核心函式 | PixelSegmenter::initialize | dll.c L62257 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 382 | E DLL核心函式 | PixelSegmenter::stepLambda | dll.c L62286 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 383 | E DLL核心函式 | PixelSegmenter::considerRenumberingSegments | dll.c L62292 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 384 | E DLL核心函式 | PixelSegmenter::computeMergeMetric | dll.c L62319 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 385 | E DLL核心函式 | PixelSegmenter::swapPixel | dll.c L62402 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 386 | E DLL核心函式 | PixelSegmenter::mergeSegments | dll.c L62502 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 387 | E DLL核心函式 | PixelSegmenter::considerMergeAndSwap | dll.c L62531 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 388 | E DLL核心函式 | PixelSegmenter::mergeAndSwapLoop | dll.c L62713 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 389 | E DLL核心函式 | PixelSegmenter::overSegmentation | dll.c L62955 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 390 | E DLL核心函式 | PixelSegmentation::updateStatistics | dll.c L62985 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 391 | E DLL核心函式 | PixelSegmenter::enforceMinNumPixels | dll.c L63094 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 392 | E DLL核心函式 | PixelSegmenter::memoryUsed | dll.c L63122 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 393 | E DLL核心函式 | PixelSegmenter::clusterColorsAndGeneratePalette | dll.c L63128 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 394 | E DLL核心函式 | PixelSegmentation::updateMaxId | dll.c L63682 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 395 | E DLL核心函式 | Preprocessor::Preprocessor | dll.c L63749 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 396 | E DLL核心函式 | Preprocessor::~Preprocessor | dll.c L63763 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 397 | E DLL核心函式 | Preprocessor::resetVariables | dll.c L63771 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 398 | E DLL核心函式 | Preprocessor::computeNewSize | dll.c L63778 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 399 | E DLL核心函式 | Preprocessor::downsampleAliased | dll.c L63826 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 400 | E DLL核心函式 | Preprocessor::setBlurredPixels | dll.c L63961 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 401 | E DLL核心函式 | Preprocessor::updateNeighborOffsets | dll.c L64255 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 402 | E DLL核心函式 | Preprocessor::setSizes | dll.c L64435 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 403 | E DLL核心函式 | Preprocessor::ensureFiltered | dll.c L64475 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 404 | E DLL核心函式 | Preprocessor::isTransparent | dll.c L64489 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 405 | E DLL核心函式 | Preprocessor::memoryUsed | dll.c L64546 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 406 | E DLL核心函式 | Preprocessor::setPixels | dll.c L64552 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 407 | E DLL核心函式 | Preprocessor::loadFromMemory | dll.c L64561 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 408 | E DLL核心函式 | Preprocessor::rescaleImage | dll.c L64763 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 409 | E DLL核心函式 | Preprocessor::setDownsampledPixels | dll.c L65152 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 410 | E DLL核心函式 | PixelSegmentation::memoryUsed | dll.c L65200 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 411 | E DLL核心函式 | SubPixelSegmentation::memoryUsed | dll.c L65731 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 412 | E DLL核心函式 | PixelSegmentation::PixelSegmentation | dll.c L65915 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 413 | E DLL核心函式 | PixelSegmentation::~PixelSegmentation | dll.c L65933 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 414 | E DLL核心函式 | PixelSegmentation::initialize | dll.c L65949 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 415 | E DLL核心函式 | PixelSegmentation::finalize | dll.c L66015 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 416 | E DLL核心函式 | PixelSegmentation::segmentOf | dll.c L66036 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 417 | E DLL核心函式 | PixelSegmentation::isUsingPaletteIndices | dll.c L66047 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 418 | E DLL核心函式 | PixelSegmentation::getColorF | dll.c L66062 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 419 | E DLL核心函式 | PixelSegmentation::getColorUc | dll.c L66127 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 420 | E DLL核心函式 | PixelSegmentation::assignPaletteIndicesFromMap | dll.c L66144 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 421 | E DLL核心函式 | PixelSegmentation::computeColorDistance | dll.c L66169 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 422 | E DLL核心函式 | PixelSegmentation::generatePaletteFromSegments | dll.c L66269 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 423 | E DLL核心函式 | SubPixelSegmentation::SubPixelSegmentation | dll.c L66355 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 424 | E DLL核心函式 | SubPixelSegmentation::getColorFRef | dll.c L66382 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 425 | E DLL核心函式 | SubPixelSegmentation::resetPaletteIndices | dll.c L66432 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 426 | E DLL核心函式 | SubPixelSegmentation::computeInteriorCost | dll.c L66463 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 427 | E DLL核心函式 | SubPixelSegmentation::computeSegmentCost | dll.c L66571 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 428 | E DLL核心函式 | SubPixelSegmentation::computeSegmentCostColorF | dll.c L66611 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 429 | E DLL核心函式 | SubPixelSegmentation::updateAllPixelCosts | dll.c L67440 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 430 | E DLL核心函式 | SubPixelSegmentation::dumpColors | dll.c L67582 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 431 | E DLL核心函式 | PixelSegmentation::compact | dll.c L68602 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 432 | E DLL核心函式 | SubPixelSegmentation::~SubPixelSegmentation | dll.c L68676 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 433 | E DLL核心函式 | SubPixelSegmentation::finalize | dll.c L68703 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 434 | E DLL核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCostInDirection | dll.c L68744 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 435 | E DLL核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCost | dll.c L68809 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 436 | E DLL核心函式 | PixelSegmentation::computeDiagonalCurvature | dll.c L68987 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 437 | E DLL核心函式 | PixelSegmentation::performDiagonalExtrusions | dll.c L69068 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 438 | E DLL核心函式 | PixelSegmentation::dump | dll.c L69435 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 439 | E DLL核心函式 | PixelSegmentation::divideAndConquer | dll.c L69573 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 440 | E DLL核心函式 | PixelSegmentation::applySegMods | dll.c L69843 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 441 | E DLL核心函式 | PixelSegmentation::renumber | dll.c L70251 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 442 | E DLL核心函式 | SubPixelSegmentation::flattenTo | dll.c L70700 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 443 | E DLL核心函式 | PixelSegmentation::writeSegmentationImage | dll.c L72982 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 444 | E DLL核心函式 | PixelSegmentation::exportSegmentation | dll.c L73090 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 445 | E DLL核心函式 | PixelSegmentation::importSegmentation | dll.c L73114 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 446 | E DLL核心函式 | SubPixelSegmentation::initialize | dll.c L73858 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 447 | E DLL核心函式 | SubPixelSegmentation::mergeSegments | dll.c L74012 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 448 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPalette | dll.c L77661 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 449 | E DLL核心函式 | SubPixelSegmenter::SubPixelSegmenter | dll.c L78513 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 450 | E DLL核心函式 | SubPixelSegmenter::~SubPixelSegmenter | dll.c L78539 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 451 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPaletteLoop | dll.c L78567 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 452 | E DLL核心函式 | SubPixelSegmenter::initialize | dll.c L78779 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 453 | E DLL核心函式 | SubPixelSegmenter::finalize | dll.c L78805 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 454 | E DLL核心函式 | SubPixelSegmenter::mergeLoop | dll.c L78878 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 455 | E DLL核心函式 | SubPixelSegmenter::considerMerge | dll.c L79289 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 456 | E DLL核心函式 | SubPixelSegmenter::computeColorAngle | dll.c L79315 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 457 | E DLL核心函式 | SubPixelSegmenter::memoryUsed | dll.c L79321 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 458 | E DLL核心函式 | SubPixelSegmenter::clusterColors | dll.c L79327 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 459 | E DLL核心函式 | SubPixelSegmenter::exportFeatureFile | dll.c L79678 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 460 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeBeaches | dll.c L80143 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 461 | E DLL核心函式 | WeightsFinder::getHeaviestSegmentId | dll.c L80508 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 462 | E DLL核心函式 | SubPixelSegmenter::execute | dll.c L80616 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 463 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeFlaggedSegmentsFromBlurryImage | dll.c L80925 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 464 | E DLL核心函式 | SubPixelSegmenter::updateAllFeatureVectors | dll.c L82281 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 465 | E DLL核心函式 | SubPixelSegmenter::flagShadowSegments | dll.c L84051 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 466 | E DLL核心函式 | VmController::progressCallback | dll.c L86470 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 467 | E DLL核心函式 | VmController::~VmController | dll.c L86823 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 468 | E DLL核心函式 | VmController::initializeTask | dll.c L87748 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 469 | E DLL核心函式 | VmController::finalizeTask | dll.c L87763 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 470 | E DLL核心函式 | VmController::getDefaultColor | dll.c L87788 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 471 | E DLL核心函式 | VmController::getUnusedColor | dll.c L87809 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 472 | E DLL核心函式 | VmController::segmentationImagePointer | dll.c L87841 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 473 | E DLL核心函式 | VmController::paletteImageWidth | dll.c L88043 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 474 | E DLL核心函式 | VmController::paletteImageHeight | dll.c L88049 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 475 | E DLL核心函式 | VmController::imagePointer | dll.c L88055 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 476 | E DLL核心函式 | VmController::imageWidth | dll.c L88061 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 477 | E DLL核心函式 | VmController::imageHeight | dll.c L88067 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 478 | E DLL核心函式 | VmController::getPaletteColor | dll.c L88073 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 479 | E DLL核心函式 | VmController::computeNewSize | dll.c L88113 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 480 | E DLL核心函式 | VmController::shrinkImageAsNeeded | dll.c L88145 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 481 | E DLL核心函式 | VmController::maxImageSize | dll.c L88157 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 482 | E DLL核心函式 | VmController::capImageSize | dll.c L88177 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 483 | E DLL核心函式 | VmController::writeVectorFileW | dll.c L88201 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 484 | E DLL核心函式 | VmController::transparencyMode | dll.c L88338 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 485 | E DLL核心函式 | VmController::loadImageFromMemory | dll.c L88400 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 486 | E DLL核心函式 | VmController::shapeIndexAtPoint | dll.c L88454 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 487 | E DLL核心函式 | VmController::numShapes | dll.c L88492 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 488 | E DLL核心函式 | VmController::numCurves | dll.c L88498 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 489 | E DLL核心函式 | VmController::numNegativeChildren | dll.c L88546 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 490 | E DLL核心函式 | VmController::startNegativeChild | dll.c L88588 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 491 | E DLL核心函式 | VmController::getCurve | dll.c L88634 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 492 | E DLL核心函式 | VmController::getNextNegativeCurve | dll.c L88845 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 493 | E DLL核心函式 | VmController::getShapeColor | dll.c L88913 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 494 | E DLL核心函式 | VmController::getCurveColor | dll.c L88977 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 495 | E DLL核心函式 | VmController::populateSettings | dll.c L89098 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 496 | E DLL核心函式 | VmController::paletteImagePointer | dll.c L89485 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 497 | E DLL核心函式 | VmController::cancelTask | dll.c L89684 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 498 | E DLL核心函式 | VmController::clearAllTokens | dll.c L89690 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 499 | E DLL核心函式 | VmController::needsToSegment | dll.c L90446 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 500 | E DLL核心函式 | VmController::needsToPushSegmentation | dll.c L90593 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 501 | E DLL核心函式 | VmController::pushSegmentation | dll.c L90634 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 502 | E DLL核心函式 | VmController::needsToContourSmooth | dll.c L91071 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 503 | E DLL核心函式 | VmController::contourSmoothImage | dll.c L91112 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 504 | E DLL核心函式 | VmController::needsToBezierFit | dll.c L91303 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 505 | E DLL核心函式 | VmController::needsToVectorize | dll.c L91344 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 506 | E DLL核心函式 | VmController::bezierFitImage | dll.c L91375 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 507 | E DLL核心函式 | VmController::ensureFlattened | dll.c L91668 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 508 | E DLL核心函式 | VmController::setPixels | dll.c L91923 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 509 | E DLL核心函式 | VmController::setDownsampledPixels | dll.c L91935 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 510 | E DLL核心函式 | VmController::segmentImage | dll.c L91947 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 511 | E DLL核心函式 | VmController::classifyImage | dll.c L92028 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 512 | E DLL核心函式 | VmController::debug | dll.c L92146 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 513 | E DLL核心函式 | VmController::resetVmController | dll.c L92847 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 514 | E DLL核心函式 | VmController::VmController | dll.c L92981 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 515 | E DLL核心函式 | VmController::fetchPalette | dll.c L93056 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 516 | E DLL核心函式 | WeightsFinder::~WeightsFinder | dll.c L94058 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 517 | E DLL核心函式 | WeightsFinder::setUsePaletteIndicesAndColorSource | dll.c L94081 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 518 | E DLL核心函式 | WeightsFinder::setUsePaletteIndexSource | dll.c L94098 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 519 | E DLL核心函式 | WeightsFinder::updateNeighborsFromSegmentLists | dll.c L94110 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 520 | E DLL核心函式 | WeightsFinder::getColorF | dll.c L94302 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 521 | E DLL核心函式 | WeightsFinder::paletteOrIdOfWithReplace | dll.c L94346 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 522 | E DLL核心函式 | WeightsFinder::updateNeighbors | dll.c L94425 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 523 | E DLL核心函式 | WeightsFinder::setupQP | dll.c L94517 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 524 | E DLL核心函式 | WeightsFinder::printStats | dll.c L95751 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 525 | E DLL核心函式 | WeightsFinder::clear | dll.c L95947 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 526 | E DLL核心函式 | WeightsFinder::WeightsFinder | dll.c L96012 | 一致 | 盤點複核 | 有對應實作或內嵌 |
| 527 | E DLL核心函式 | ParameterClassifier::~ParameterClassifier | dll.c L107505 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 528 | E DLL核心函式 | PixelSegmentation::getPixelSegment | dll.c L116700 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 529 | E DLL核心函式 | SubPixelSegmentation::getPixelSegment | dll.c L116739 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 530 | E DLL核心函式 | SubPixelSegmentation::getSubPixelSegment | dll.c L116772 | 證據不足 | 已知未修 | 無同名對應/介面非1:1 |
| 531 | N engine函式 | triggerProgress() | src/engine.cpp:298 | 一致 | 盤點複核 |  |
| 532 | N engine函式 | triggerProgressRatio() | src/engine.cpp:299 | 一致 | 盤點複核 |  |
| 533 | N engine函式 | labDist2() | src/engine.cpp:317 | 一致 | 盤點複核 |  |
| 534 | N engine函式 | pixelCostNorm() | src/engine.cpp:323 | 一致 | 盤點複核 |  |
| 535 | N engine函式 | colorNorm() | src/engine.cpp:328 | 一致 | 盤點複核 |  |
| 536 | N engine函式 | colorNormF() | src/engine.cpp:333 | 一致 | 盤點複核 |  |
| 537 | N engine函式 | pixelCostNormF() | src/engine.cpp:337 | 一致 | 盤點複核 |  |
| 538 | N engine函式 | medianFilter() | src/engine.cpp:472 | 一致 | 盤點複核 |  |
| 539 | N engine函式 | histogramPeaks() | src/engine.cpp:502 | 一致 | 盤點複核 |  |
| 540 | N engine函式 | classifyPaletteMode() | src/engine.cpp:732 | 一致 | 盤點複核 |  |
| 541 | N engine函式 | searchPalettesInternal() | src/engine.cpp:775 | 一致 | 盤點複核 |  |
| 542 | N engine函式 | findPaletteAuto() | src/engine.cpp:861 | 一致 | 盤點複核 |  |
| 543 | N engine函式 | findPalette() | src/engine.cpp:873 | 一致 | 盤點複核 |  |
| 544 | N engine函式 | wardMergeMetric() | src/engine.cpp:901 | 一致 | 盤點複核 |  |
| 545 | N engine函式 | quadTreeSegments() | src/engine.cpp:922 | 一致 | 盤點複核 |  |
| 546 | N engine函式 | diagonalExtrusions() | src/engine.cpp:998 | 一致 | 盤點複核 |  |
| 547 | N engine函式 | segmentPixels() | src/engine.cpp:1095 | 一致 | 盤點複核 |  |
| 548 | N engine函式 | renumberComponents() | src/engine.cpp:1314 | 一致 | 盤點複核 |  |
| 549 | N engine函式 | subPixelMerge() | src/engine.cpp:1315 | 一致 | 盤點複核 |  |
| 550 | N engine函式 | snapSegsToPalette() | src/engine.cpp:1720 | 一致 | 盤點複核 |  |
| 551 | N engine函式 | subP() | src/engine.cpp:1751 | 一致 | 盤點複核 |  |
| 552 | N engine函式 | dotP() | src/engine.cpp:1752 | 一致 | 盤點複核 |  |
| 553 | N engine函式 | normP() | src/engine.cpp:1753 | 一致 | 盤點複核 |  |
| 554 | N engine函式 | buildChains() | src/engine.cpp:1758 | 一致 | 盤點複核 |  |
| 555 | N engine函式 | doCG() | src/engine.cpp:1908 | 一致 | 盤點複核 |  |
| 556 | N engine函式 | punctureDecision() | src/engine.cpp:2042 | 一致 | 盤點複核 |  |
| 557 | N engine函式 | gmCrumbEnergy() | src/engine.cpp:2078 | 一致 | 盤點複核 |  |
| 558 | N engine函式 | smoothAllChains() | src/engine.cpp:2436 | 一致 | 盤點複核 |  |
| 559 | N engine函式 | bezierAt() | src/engine.cpp:3263 | 一致 | 盤點複核 |  |
| 560 | N engine函式 | fitBezierCurveSSE() | src/engine.cpp:3274 | 一致 | 盤點複核 |  |
| 561 | N engine函式 | fitChain() | src/engine.cpp:3367 | 一致 | 盤點複核 |  |
| 562 | N engine函式 | reversedSegs() | src/engine.cpp:3472 | 一致 | 盤點複核 |  |
| 563 | N engine函式 | flattenSegMap() | src/engine.cpp:3491 | 一致 | 盤點複核 |  |
| 564 | N engine函式 | clusterSegColors() | src/engine.cpp:3541 | 一致 | 盤點複核 |  |
| 565 | N engine函式 | isProbablyShadowing() | src/engine.cpp:3720 | 一致 | 盤點複核 |  |
| 566 | N engine函式 | isProbablyNotFalsePositive() | src/engine.cpp:3745 | 一致 | 盤點複核 |  |
| 567 | N engine函式 | shadowRebuild() | src/engine.cpp:3799 | 一致 | 盤點複核 |  |
| 568 | N engine函式 | flagShadowSplit() | src/engine.cpp:3872 | 一致 | 盤點複核 |  |
| 569 | N engine函式 | presetParams() | src/engine.cpp:4232 | 一致 | 盤點複核 |  |
| 570 | N engine函式 | premultiplyImage() | src/engine.cpp:4310 | 一致 | 盤點複核 |  |
| 571 | N engine函式 | coreWorkImage() | src/engine.cpp:4325 | 一致 | 盤點複核 |  |
| 572 | N engine函式 | classifyImage() | src/engine.cpp:4650 | 一致 | 盤點複核 |  |
| 573 | N engine函式 | transparencyMode() | src/engine.cpp:4653 | 一致 | 盤點複核 |  |
| 574 | N engine函式 | flattenAlpha() | src/engine.cpp:4661 | 一致 | 盤點複核 |  |
| 575 | N engine函式 | cancelledNow() | src/engine.cpp:4676 | 一致 | 盤點複核 |  |
| 576 | N engine函式 | applyAdvancedContourSmoothness() | src/engine.cpp:4682 | 一致 | 盤點複核 |  |
| 577 | N engine函式 | assembleFromLabels() | src/engine.cpp:4700 | 一致 | 盤點複核 |  |
| 578 | N engine函式 | validImage() | src/engine.cpp:4887 | 一致 | 盤點複核 |  |
| 579 | N engine函式 | sanitizeSettings() | src/engine.cpp:4891 | 一致 | 盤點複核 |  |
| 580 | N engine函式 | findPalettes() | src/engine.cpp:4960 | 一致 | 盤點複核 |  |
| 581 | N engine函式 | vectorize() | src/engine.cpp:4988 | 一致 | 盤點複核 |  |
| 582 | N engine函式 | vectorizeFromLabels() | src/engine.cpp:5225 | 一致 | 盤點複核 |  |
| 583 | N engine函式 | sanitizeCoord() | src/engine.cpp:5256 | 一致 | 盤點複核 |  |
| 584 | N engine函式 | fixDecimal() | src/engine.cpp:5262 | 一致 | 盤點複核 |  |
| 585 | N engine函式 | imSizeOf() | src/engine.cpp:5267 | 一致 | 盤點複核 |  |
| 586 | N engine函式 | subPathSignedArea() | src/engine.cpp:5292 | 一致 | 盤點複核 |  |
| 587 | N engine函式 | pointInSubPath() | src/engine.cpp:5315 | 一致 | 盤點複核 |  |
| 588 | N engine函式 | countShapes() | src/engine.cpp:5343 | 一致 | 盤點複核 |  |
| 589 | N engine函式 | splitRegions() | src/engine.cpp:5352 | 一致 | 盤點複核 |  |
| 590 | N engine函式 | buildGroups() | src/engine.cpp:5402 | 一致 | 盤點複核 |  |
| 591 | N engine函式 | f2() | src/engine.cpp:5433 | 一致 | 盤點複核 |  |
| 592 | N engine函式 | rgb3() | src/engine.cpp:5437 | 一致 | 盤點複核 |  |
| 593 | N engine函式 | rgbSig() | src/engine.cpp:5442 | 一致 | 盤點複核 |  |
| 594 | N engine函式 | hexRgb() | src/engine.cpp:5447 | 一致 | 盤點複核 |  |
| 595 | N engine函式 | toSvg() | src/engine.cpp:5454 | 一致 | 盤點複核 |  |
| 596 | N engine函式 | toEps() | src/engine.cpp:5496 | 一致 | 盤點複核 |  |
| 597 | N engine函式 | toPdf() | src/engine.cpp:5570 | 一致 | 盤點複核 |  |
| 598 | N engine函式 | toAi() | src/engine.cpp:5662 | 一致 | 盤點複核 |  |
| 599 | N engine函式 | toDxf() | src/engine.cpp:5751 | 一致 | 盤點複核 |  |
| 600 | N engine函式 | saveTextFile() | src/engine.cpp:6110 | 一致 | 盤點複核 |  |
| 601 | R engine.h欄位 | uint8_t r = 0, g = 0, b = 0, a = 255; | src/engine.h:22 | 一致 | 盤點複核 |  |
| 602 | R engine.h欄位 | bool operator==(const Color& o) const { return r == o.r && g == o.g && b == o.b && a == o. | src/engine.h:23 | 一致 | 盤點複核 |  |
| 603 | R engine.h欄位 | int width = 0, height = 0; | src/engine.h:27 | 一致 | 盤點複核 |  |
| 604 | R engine.h欄位 | std::vector<Color> pixels; | src/engine.h:28 | 一致 | 盤點複核 |  |
| 605 | R engine.h欄位 | int    typeCode = 1; | src/engine.h:34 | 一致 | 盤點複核 |  |
| 606 | R engine.h欄位 | bool   antiAliased = false; | src/engine.h:35 | 一致 | 盤點複核 |  |
| 607 | R engine.h欄位 | int    noiseOrder = 0;             // Preprocessor::reduce_noise_order | src/engine.h:36 | 一致 | 盤點複核 |  |
| 608 | R engine.h欄位 | double costPerColor = 0.15;        // PaletteFinder::cost_per_color | src/engine.h:37 | 一致 | 盤點複核 |  |
| 609 | R engine.h欄位 | int    segIterations = 50;         // Segmenter::max_iterations | src/engine.h:38 | 一致 | 盤點複核 |  |
| 610 | R engine.h欄位 | double lambdaInitial = 0.0001;     // Segmenter::lambda_initial | src/engine.h:39 | 一致 | 盤點複核 |  |
| 611 | R engine.h欄位 | double lambdaFinal = 0.5;          // Segmenter::lambda_final | src/engine.h:40 | 一致 | 盤點複核 |  |
| 612 | R engine.h欄位 | int    minPixels = 4;              // Segmenter::min_num_pixels | src/engine.h:41 | 一致 | 盤點複核 |  |
| 613 | R engine.h欄位 | double priorStrength = 10;         // ContourSmoother::prior_strengths[1] | src/engine.h:42 | 一致 | 盤點複核 |  |
| 614 | R engine.h欄位 | double lengthPenalty = 0.5;        // ContourSmoother::length_penalty_weights[1] | src/engine.h:43 | 一致 | 盤點複核 |  |
| 615 | R engine.h欄位 | double punctureCornerThresh = 1.2; // ContourSmoother::puncture_corner_thresh | src/engine.h:44 | 一致 | 盤點複核 |  |
| 616 | R engine.h欄位 | double bezierStatThresh = 0.6;     // BezierFitter::stat_thresh_final | src/engine.h:45 | 一致 | 盤點複核 |  |
| 617 | R engine.h欄位 | double priorStrengths[3] = {10, 10, 20};   // ContourSmoother::prior_strengths | src/engine.h:47 | 一致 | 盤點複核 |  |
| 618 | R engine.h欄位 | double lengthPenalties[3] = {5, 0.5, 0.1}; // ContourSmoother::length_penalty_weights | src/engine.h:48 | 一致 | 盤點複核 |  |
| 619 | R engine.h欄位 | bool   phaseEnabled[3] = {true, true, true}; // ContourSmoother::is_enabled（photo 僅 phase0 | src/engine.h:49 | 一致 | 盤點複核 |  |
| 620 | R engine.h欄位 | bool   punctureAfter[3] = {false, true, false}; // ContourSmoother::do_puncture_corners | src/engine.h:50 | 一致 | 盤點複核 |  |
| 621 | R engine.h欄位 | double punctureFlatnessThresh = 0.2; // ContourSmoother::puncture_flatness_thresh | src/engine.h:51 | 一致 | 盤點複核 |  |
| 622 | R engine.h欄位 | double riseFraction = 0.4;         // Segmenter::rise_fraction | src/engine.h:52 | 一致 | 盤點複核 |  |
| 623 | R engine.h欄位 | int    bezierMaxIterations = 20;   // BezierFitter::max_iterations（photo 10） | src/engine.h:53 | 一致 | 盤點複核 |  |
| 624 | R engine.h欄位 | double bezierStatInitial = 1e-8;   // BezierFitter::stat_thresh_initial | src/engine.h:54 | 一致 | 盤點複核 |  |
| 625 | R engine.h欄位 | double lambdaPre = 0.0001;         // Segmenter::lambda_pre（photo 0.001，確定） | src/engine.h:55 | 一致 | 盤點複核 |  |
| 626 | R engine.h欄位 | int    cgLineType[3] = {0,0,0};   // logo_aa 全 5，其餘 0 | src/engine.h:57 | 一致 | 盤點複核 |  |
| 627 | R engine.h欄位 | int    cgRestart[3] = {10,100,100}; | src/engine.h:58 | 一致 | 盤點複核 |  |
| 628 | R engine.h欄位 | int    cgMinIter[3] = {10,50,20}; | src/engine.h:59 | 一致 | 盤點複核 |  |
| 629 | R engine.h欄位 | int    cgMaxIter[3] = {30,200,500}; | src/engine.h:60 | 一致 | 盤點複核 |  |
| 630 | R engine.h欄位 | int    cgKnockOut[3] = {10,10,10}; | src/engine.h:61 | 一致 | 盤點複核 |  |
| 631 | R engine.h欄位 | double cgMinEps = 1e-6; | src/engine.h:62 | 一致 | 盤點複核 |  |
| 632 | R engine.h欄位 | double cgRelTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:63 | 一致 | 盤點複核 |  |
| 633 | R engine.h欄位 | double cgAbsTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:64 | 一致 | 盤點複核 |  |
| 634 | R engine.h欄位 | bool   use16HistBins = true;       // PaletteFinder::use_16_hist_bins（全 preset 1） | src/engine.h:66 | 一致 | 盤點複核 |  |
| 635 | R engine.h欄位 | bool   use26ConnectedPeaks = true; // PaletteFinder::use_26_connected_peaks（全 preset 1） | src/engine.h:67 | 一致 | 盤點複核 |  |
| 636 | R engine.h欄位 | double sizePenaltyWeight = 0;      // Segmenter::size_penalty_weight（全 preset 0） | src/engine.h:68 | 一致 | 盤點複核 |  |
| 637 | R engine.h欄位 | double sizePenaltyPower = 1;       // Segmenter::size_penalty_power（全 preset 1） | src/engine.h:69 | 一致 | 盤點複核 |  |
| 638 | R engine.h欄位 | int    numIterBtwnRenum = 1;       // Segmenter::num_iter_btwn_renum（logo_aa 5，其餘 1） | src/engine.h:70 | 一致 | 盤點複核 |  |
| 639 | R engine.h欄位 | int    measurementTypes[3] = {0,0,0}; // ContourSmoother::measurement_types（logo_aa 1，其餘 0 | src/engine.h:71 | 一致 | 盤點複核 |  |
| 640 | R engine.h欄位 | int    priorTypes[3] = {3,3,3};    // ContourSmoother::prior_types（preset 全 3=Angular） | src/engine.h:72 | 一致 | 盤點複核 |  |
| 641 | R engine.h欄位 | bool   useOverSegDiagExtr = false; // Segmenter::use_over_seg_diag_extr（logo 1，其餘 0） | src/engine.h:73 | 一致 | 盤點複核 |  |
| 642 | R engine.h欄位 | int    filterType = 1;             // Preprocessor::filter_type（全 1；ensureFiltered 1..3 設旗 | src/engine.h:75 | 一致 | 盤點複核 |  |
| 643 | R engine.h欄位 | double edgeWeightScale = 42;       // EdgeImage::edge_weight_scale（全 42） | src/engine.h:76 | 一致 | 盤點複核 |  |
| 644 | R engine.h欄位 | double edgeWeightFloor = 0.0032;   // EdgeImage::edge_weight_floor（全 0.0032） | src/engine.h:77 | 一致 | 盤點複核 |  |
| 645 | R engine.h欄位 | double subPixelLambdaF = 0.1;      // SubPixelSegmenter::lambda_f（全 0.1） | src/engine.h:78 | 一致 | 盤點複核 |  |
| 646 | R engine.h欄位 | double beachLambdaF = 1e-5;        // SubPixelSegmenter::beach_lambda_f（全 1e-5） | src/engine.h:79 | 一致 | 盤點複核 |  |
| 647 | R engine.h欄位 | double colorClusterMargin = 0.1;   // SubPixelSegmenter::color_cluster_margin（全 0.1） | src/engine.h:80 | 一致 | 盤點複核 |  |
| 648 | R engine.h欄位 | bool   useConnected24 = false;     // SubPixelSegmenter::use_connected_24_iteration（全 0，階段 | src/engine.h:81 | 一致 | 盤點複核 |  |
| 649 | R engine.h欄位 | double superPixelLambdaF = 0.01;   // SuperPixelSegmenter::lambda_f（死路徑，僅欄位） | src/engine.h:82 | 一致 | 盤點複核 |  |
| 650 | R engine.h欄位 | bool   superPixelUseConnected24 = false; // SuperPixelSegmenter::use_connected_24_iteratio | src/engine.h:83 | 一致 | 盤點複核 |  |
| 651 | R engine.h欄位 | double selfWeightEps = 0.1;        // SubPixelSegmentation::self_weight_eps（全 0.1） | src/engine.h:84 | 一致 | 盤點複核 |  |
| 652 | R engine.h欄位 | double selfWeightPenaltyLow = 0.01;// SubPixelSegmentation::self_weight_penalty_low（全 0.01 | src/engine.h:85 | 一致 | 盤點複核 |  |
| 653 | R engine.h欄位 | double selfWeightPenaltyHigh = 1;  // SubPixelSegmentation::self_weight_penalty_high（全 1） | src/engine.h:86 | 一致 | 盤點複核 |  |
| 654 | R engine.h欄位 | double superSelfWeightEps = 0.1;   // SuperPixels::self_weight_eps（死路徑） | src/engine.h:87 | 一致 | 盤點複核 |  |
| 655 | R engine.h欄位 | double superSelfWeightPenaltyLow = 0.01;  // SuperPixels::self_weight_penalty_low（死路徑） | src/engine.h:88 | 一致 | 盤點複核 |  |
| 656 | R engine.h欄位 | double superSelfWeightPenaltyHigh = 1;    // SuperPixels::self_weight_penalty_high（死路徑） | src/engine.h:89 | 一致 | 盤點複核 |  |
| 657 | R engine.h欄位 | double flowAffinityCostScale = 0.0001;    // FlowField::affinity_cost_scale（affinityLoop 無 | src/engine.h:90 | 一致 | 盤點複核 |  |
| 658 | R engine.h欄位 | int    optimizerTypes[3] = {0,0,0};// ContourSmoother::optimizer_type（全 0） | src/engine.h:91 | 一致 | 盤點複核 |  |
| 659 | R engine.h欄位 | double lengthBarrierWeight = 0.1;  // ContourSmoother::length_barrier_weight（原版無消費者） | src/engine.h:92 | 一致 | 盤點複核 |  |
| 660 | R engine.h欄位 | double airPressureWeight = 5;      // ContourSmoother::air_pressure_weight（全 5） | src/engine.h:93 | 一致 | 盤點複核 |  |
| 661 | R engine.h欄位 | double perturbationRange = 0.01;   // ContourSmoother::perturbation_range（logo_aa 高 0.1，消費 | src/engine.h:94 | 一致 | 盤點複核 |  |
| 662 | R engine.h欄位 | double antiInvMeasScale = 1.5;     // ContourSmoother::anti_inv_pot_meas_scale（全 1.5） | src/engine.h:95 | 一致 | 盤點複核 |  |
| 663 | R engine.h欄位 | double antiInvPriorScale = 1.5;    // ContourSmoother::anti_inv_pot_prior_scale（全 1.5） | src/engine.h:96 | 一致 | 盤點複核 |  |
| 664 | R engine.h欄位 | bool   cgUseEpsFromStep = true;    // phase_*.cg_use_eps_from_step（全 1） | src/engine.h:97 | 一致 | 盤點複核 |  |
| 665 | R engine.h欄位 | int    cgQuadMaxIter = 1;          // phase_*.cg_quad_line_srch_max_iter（全 1） | src/engine.h:98 | 一致 | 盤點複核 |  |
| 666 | R engine.h欄位 | double cgMaxEps = 0.01;            // phase_*.cg_max_eps（全 0.01） | src/engine.h:99 | 一致 | 盤點複核 |  |
| 667 | R engine.h欄位 | double cgStepFraction = 0.1;       // phase_*.cg_step_fraction（全 0.1） | src/engine.h:100 | 一致 | 盤點複核 |  |
| 668 | R engine.h欄位 | double cgQuadRelTol = 0.001;       // phase_*.cg_quad_line_srch_rel_tol（全 0.001） | src/engine.h:101 | 一致 | 盤點複核 |  |
| 669 | R engine.h欄位 | double cgMaxStep = 0.3;            // phase_*.cg_max_step_size（全 0.3） | src/engine.h:102 | 一致 | 盤點複核 |  |
| 670 | R engine.h欄位 | int    cgBlindSteps = 50;          // phase_*.cg_num_blind_steps（全 50） | src/engine.h:103 | 一致 | 盤點複核 |  |
| 671 | R engine.h欄位 | int    cgSeeingSteps = 2;          // phase_*.cg_num_seeing_steps（全 2） | src/engine.h:104 | 一致 | 盤點複核 |  |
| 672 | R engine.h欄位 | double cgBlindBlend = 0.5;         // phase_*.cg_blind_blend_latest（全 0.5） | src/engine.h:105 | 一致 | 盤點複核 |  |
| 673 | R engine.h欄位 | int    colors     = 32;   // 顏色數上限 | src/engine.h:121 | 一致 | 盤點複核 |  |
| 674 | R engine.h欄位 | bool   autoColors = true; // cost_per_color 自動決定 | src/engine.h:122 | 一致 | 盤點複核 |  |
| 675 | R engine.h欄位 | int    paletteMode = -1;  // diag: -1=auto(決策樹) 0=two 1=fixed 2=flexible(不固定palette,每段獨立估色 | src/engine.h:123 | 一致 | 盤點複核 |  |
| 676 | R engine.h欄位 | double fitTol     = 0.95; // 產品參數（audit3 已證為死欄位，stat thresh 由 preset 決定） | src/engine.h:124 | 一致 | 盤點複核 |  |
| 677 | R engine.h欄位 | double smooth     = 1.0;  // 已棄用相容欄位（audit5：引擎不再讀取） | src/engine.h:125 | 一致 | 盤點複核 |  |
| 678 | R engine.h欄位 | bool   advanced = false; | src/engine.h:130 | 一致 | 盤點複核 |  |
| 679 | R engine.h欄位 | int    contourSmoothness = 6; | src/engine.h:131 | 一致 | 盤點複核 |  |
| 680 | R engine.h欄位 | bool   useContourAa = true; | src/engine.h:132 | 一致 | 盤點複核 |  |
| 681 | R engine.h欄位 | double cornerDeg  = 100;  // 轉角保留角度 | src/engine.h:133 | 一致 | 盤點複核 |  |
| 682 | R engine.h欄位 | int    minArea    = 10;  // 產品參數（原版門檻為 ep.minPixels；CLI 已改傳 ep.minPixels） | src/engine.h:134 | 一致 | 盤點複核 |  |
| 683 | R engine.h欄位 | bool   preprocess = true; | src/engine.h:135 | 一致 | 盤點複核 |  |
| 684 | R engine.h欄位 | bool   clusterColors = true; // audit6 adv_cluster_colors（setAdvClusterColors證據，消費者cluster | src/engine.h:136 | 一致 | 盤點複核 |  |
| 685 | R engine.h欄位 | bool   shadowSplit = true; | src/engine.h:140 | 一致 | 盤點複核 |  |
| 686 | R engine.h欄位 | std::string sourceExt; | src/engine.h:144 | 一致 | 盤點複核 |  |
| 687 | R engine.h欄位 | int    flattenMode = 0; | src/engine.h:146 | 一致 | 盤點複核 |  |
| 688 | R engine.h欄位 | std::vector<Color> fixedPalette; | src/engine.h:151 | 一致 | 盤點複核 |  |
| 689 | R engine.h欄位 | EngineParams ep; | src/engine.h:152 | 一致 | 盤點複核 |  |
| 690 | R engine.h欄位 | int shapeId = -1; int label = -1; int pixelCount = 0; }; | src/engine.h:162 | 一致 | 盤點複核 |  |
| 691 | R engine.h欄位 | int width = 0, height = 0; | src/engine.h:165 | 一致 | 盤點複核 |  |
| 692 | R engine.h欄位 | std::vector<ColorPath> paths; | src/engine.h:166 | 一致 | 盤點複核 |  |
| 693 | R engine.h欄位 | std::vector<Color> palette; | src/engine.h:167 | 一致 | 盤點複核 |  |
| 694 | R engine.h欄位 | int nodeCount = 0; | src/engine.h:168 | 一致 | 盤點複核 |  |
| 695 | R engine.h欄位 | int regionCount = 0; | src/engine.h:169 | 一致 | 盤點複核 |  |
| 696 | R engine.h欄位 | std::vector<int> labels; | src/engine.h:171 | 一致 | 盤點複核 |  |
| 697 | R engine.h欄位 | std::vector<int> pixelShapeId; | src/engine.h:173 | 一致 | 盤點複核 |  |
| 698 | R engine.h欄位 | bool cancelled = false; | src/engine.h:174 | 一致 | 盤點複核 |  |
| 699 | R engine.h欄位 | int k = 0; bool valid = false; | src/engine.h:186 | 一致 | 盤點複核 |  |
| 700 | R engine.h欄位 | std::vector<Color> colors; | src/engine.h:187 | 一致 | 盤點複核 |  |
| 701 | R engine.h欄位 | float score = 1e10f, rawScore = 1e10f, logCost = 0, penalty = 0; | src/engine.h:188 | 一致 | 盤點複核 |  |
| 702 | R engine.h欄位 | std::vector<double> clusterWeights; | src/engine.h:189 | 一致 | 盤點複核 |  |
| 703 | R engine.h欄位 | int paletteMode = 1; // 0 two / 1 fixed / 2 flexible | src/engine.h:193 | 一致 | 盤點複核 |  |
| 704 | R engine.h欄位 | int numColors = 2; | src/engine.h:194 | 一致 | 盤點複核 |  |
| 705 | R engine.h欄位 | int argminK = -1; | src/engine.h:195 | 一致 | 盤點複核 |  |
| 706 | R engine.h欄位 | bool recommendedValid = false; | src/engine.h:196 | 一致 | 盤點複核 |  |
| 707 | R engine.h欄位 | int cakeStackMode = 2; // audit4: 持久化預設證據=2（樣本呈現1） | src/engine.h:218 | 一致 | 盤點複核 |  |
| 708 | R engine.h欄位 | int epsCompatibilityMode = 1; | src/engine.h:219 | 一致 | 盤點複核 |  |
| 709 | R engine.h欄位 | int shapeStrokingMode = 1; | src/engine.h:220 | 一致 | 盤點複核 |  |
| 710 | R engine.h欄位 | int dxfMode = 2; // audit4: 持久化預設證據=2 | src/engine.h:221 | 一致 | 盤點複核 |  |
| 711 | P preset參數 | type0 detail0 type=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 712 | P preset參數 | type0 detail0 detail=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 713 | P preset參數 | type0 detail0 typeCode=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 714 | P preset參數 | type0 detail0 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 715 | P preset參數 | type0 detail0 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 716 | P preset參數 | type0 detail0 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 717 | P preset參數 | type0 detail0 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 718 | P preset參數 | type0 detail0 lambdaFinal=1.0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 719 | P preset參數 | type0 detail0 minPixels=4 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 720 | P preset參數 | type0 detail0 priorStrengths=20/20/20 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 721 | P preset參數 | type0 detail0 lengthPenalties=5/0.5/0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 722 | P preset參數 | type0 detail0 bezierStatThresh=0.7 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 723 | P preset參數 | type0 detail1 type=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 724 | P preset參數 | type0 detail1 detail=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 725 | P preset參數 | type0 detail1 typeCode=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 726 | P preset參數 | type0 detail1 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 727 | P preset參數 | type0 detail1 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 728 | P preset參數 | type0 detail1 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 729 | P preset參數 | type0 detail1 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 730 | P preset參數 | type0 detail1 lambdaFinal=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 731 | P preset參數 | type0 detail1 minPixels=4 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 732 | P preset參數 | type0 detail1 priorStrengths=10/10/20 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 733 | P preset參數 | type0 detail1 lengthPenalties=5/0.5/0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 734 | P preset參數 | type0 detail1 bezierStatThresh=0.6 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 735 | P preset參數 | type0 detail2 type=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 736 | P preset參數 | type0 detail2 detail=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 737 | P preset參數 | type0 detail2 typeCode=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 738 | P preset參數 | type0 detail2 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 739 | P preset參數 | type0 detail2 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 740 | P preset參數 | type0 detail2 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 741 | P preset參數 | type0 detail2 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 742 | P preset參數 | type0 detail2 lambdaFinal=0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 743 | P preset參數 | type0 detail2 minPixels=3 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 744 | P preset參數 | type0 detail2 priorStrengths=10/10/20 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 745 | P preset參數 | type0 detail2 lengthPenalties=5/0.5/0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 746 | P preset參數 | type0 detail2 bezierStatThresh=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 747 | P preset參數 | type1 detail0 type=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 748 | P preset參數 | type1 detail0 detail=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 749 | P preset參數 | type1 detail0 typeCode=3 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 750 | P preset參數 | type1 detail0 antiAliased=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 751 | P preset參數 | type1 detail0 noiseOrder=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 752 | P preset參數 | type1 detail0 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 753 | P preset參數 | type1 detail0 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 754 | P preset參數 | type1 detail0 lambdaFinal=1.0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 755 | P preset參數 | type1 detail0 minPixels=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 756 | P preset參數 | type1 detail0 priorStrengths=5/5/5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 757 | P preset參數 | type1 detail0 lengthPenalties=5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 758 | P preset參數 | type1 detail0 bezierStatThresh=0.2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 759 | P preset參數 | type1 detail1 type=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 760 | P preset參數 | type1 detail1 detail=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 761 | P preset參數 | type1 detail1 typeCode=4 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 762 | P preset參數 | type1 detail1 antiAliased=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 763 | P preset參數 | type1 detail1 noiseOrder=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 764 | P preset參數 | type1 detail1 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 765 | P preset參數 | type1 detail1 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 766 | P preset參數 | type1 detail1 lambdaFinal=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 767 | P preset參數 | type1 detail1 minPixels=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 768 | P preset參數 | type1 detail1 priorStrengths=1/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 769 | P preset參數 | type1 detail1 lengthPenalties=5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 770 | P preset參數 | type1 detail1 bezierStatThresh=0.2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 771 | P preset參數 | type1 detail2 type=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 772 | P preset參數 | type1 detail2 detail=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 773 | P preset參數 | type1 detail2 typeCode=5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 774 | P preset參數 | type1 detail2 antiAliased=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 775 | P preset參數 | type1 detail2 noiseOrder=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 776 | P preset參數 | type1 detail2 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 777 | P preset參數 | type1 detail2 lambdaInitial=0.0001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 778 | P preset參數 | type1 detail2 lambdaFinal=0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 779 | P preset參數 | type1 detail2 minPixels=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 780 | P preset參數 | type1 detail2 priorStrengths=0.1/0.02/0.9 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 781 | P preset參數 | type1 detail2 lengthPenalties=0.5/0.1/0.01 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 782 | P preset參數 | type1 detail2 bezierStatThresh=0.2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 783 | P preset參數 | type2 detail0 type=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 784 | P preset參數 | type2 detail0 detail=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 785 | P preset參數 | type2 detail0 typeCode=6 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 786 | P preset參數 | type2 detail0 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 787 | P preset參數 | type2 detail0 noiseOrder=3 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 788 | P preset參數 | type2 detail0 segIterations=100 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 789 | P preset參數 | type2 detail0 lambdaInitial=0.001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 790 | P preset參數 | type2 detail0 lambdaFinal=10.0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 791 | P preset參數 | type2 detail0 minPixels=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 792 | P preset參數 | type2 detail0 priorStrengths=5/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 793 | P preset參數 | type2 detail0 lengthPenalties=0.5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 794 | P preset參數 | type2 detail0 bezierStatThresh=10.0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 795 | P preset參數 | type2 detail1 type=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 796 | P preset參數 | type2 detail1 detail=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 797 | P preset參數 | type2 detail1 typeCode=7 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 798 | P preset參數 | type2 detail1 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 799 | P preset參數 | type2 detail1 noiseOrder=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 800 | P preset參數 | type2 detail1 segIterations=75 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 801 | P preset參數 | type2 detail1 lambdaInitial=0.001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 802 | P preset參數 | type2 detail1 lambdaFinal=1.0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 803 | P preset參數 | type2 detail1 minPixels=4 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 804 | P preset參數 | type2 detail1 priorStrengths=2/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 805 | P preset參數 | type2 detail1 lengthPenalties=0.5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 806 | P preset參數 | type2 detail1 bezierStatThresh=3.0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 807 | P preset參數 | type2 detail2 type=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 808 | P preset參數 | type2 detail2 detail=2 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 809 | P preset參數 | type2 detail2 typeCode=8 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 810 | P preset參數 | type2 detail2 antiAliased=0 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 811 | P preset參數 | type2 detail2 noiseOrder=1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 812 | P preset參數 | type2 detail2 segIterations=50 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 813 | P preset參數 | type2 detail2 lambdaInitial=0.001 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 814 | P preset參數 | type2 detail2 lambdaFinal=0.1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 815 | P preset參數 | type2 detail2 minPixels=7 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 816 | P preset參數 | type2 detail2 priorStrengths=1/1/1 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 817 | P preset參數 | type2 detail2 lengthPenalties=0.5/0.5/0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 818 | P preset參數 | type2 detail2 bezierStatThresh=0.5 | presets.md+presetParams表 | 一致 | 盤點複核 | DLL明文參數 |
| 819 | P preset參數 | costPerColor=0.15全preset | presets.md | 一致 | 盤點複核 |  |
| 820 | P preset參數 | bezierMaxIterations type2=10其餘20 | presets.md | 一致 | 盤點複核 |  |
| 821 | P preset參數 | bezierStatInitial type2=1e-4其餘1e-8 | presets.md | 一致 | 盤點複核 |  |
| 822 | P preset參數 | cgLineType type1=5其餘0 | presets.md | 一致 | 盤點複核 |  |
| 823 | P preset參數 | cgMaxIter logo30/200/500 | presets.md | 一致 | 盤點複核 |  |
| 824 | P preset參數 | cgMaxIter logo_aa30/225/300 | presets.md | 一致 | 盤點複核 |  |
| 825 | P preset參數 | cgMaxIter photo200/200/200 | presets.md | 一致 | 盤點複核 |  |
| 826 | P preset參數 | cgRestart logo10/100/100 | presets.md | 一致 | 盤點複核 |  |
| 827 | P preset參數 | cgRestart logo_aa5/25/25 | presets.md | 一致 | 盤點複核 |  |
| 828 | P preset參數 | cgRestart photo5/5/5 | presets.md | 一致 | 盤點複核 |  |
| 829 | P preset參數 | cgMinIter 10/50/20 | presets.md | 一致 | 盤點複核 |  |
| 830 | P preset參數 | cgKnockOut photo phase0=5其餘10 | presets.md | 一致 | 盤點複核 |  |
| 831 | P preset參數 | cgRelTol logo_aa phase2=2e-5其餘1e-5 | presets.md | 一致 | 盤點複核 |  |
| 832 | P preset參數 | cgAbsTol logo_aa phase2=0.01其餘1e-5 | presets.md | 一致 | 盤點複核 |  |
| 833 | P preset參數 | cgMinEps photo1e-4其餘1e-6 | presets.md | 一致 | 盤點複核 |  |
| 834 | P preset參數 | use16HistBins=true | presets.md | 一致 | 盤點複核 |  |
| 835 | P preset參數 | use26ConnectedPeaks=true | presets.md | 一致 | 盤點複核 |  |
| 836 | P preset參數 | sizePenaltyWeight=0 | presets.md | 一致 | 盤點複核 |  |
| 837 | P preset參數 | numIterBtwnRenum logo_aa5其餘1 | presets.md | 一致 | 盤點複核 |  |
| 838 | P preset參數 | perturbationRange type1detail2=0.1其餘0.01 | presets.md | 一致 | 盤點複核 |  |
| 839 | P preset參數 | measurementTypes type1=1其餘0 | presets.md | 一致 | 盤點複核 |  |
| 840 | P preset參數 | priorTypes全3 | presets.md | 一致 | 盤點複核 |  |
