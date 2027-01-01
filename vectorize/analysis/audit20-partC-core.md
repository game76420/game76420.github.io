# Audit20 Part C — 核心代碼審計（第二十輪）

範圍：`src/engine.cpp/h`（+ GUI/CLI 接線）vs 原版 DLL 偽C `workspace/user/files/engine_project.dll.c`（122,557 行）＋ `analysis/` 既有證據。重點：audit19 未修正（推定 30／證據不足 14，含 E 節重複列）逐項複核、新域 advanced populateSettings stage2 seg 覆寫（先前全漏）、數值常數逐字比對、preset 參數 harness 實測比對、死代碼/死路徑呼叫鏈全查、合成邊界/ASAN/writer。不複製原版程式碼；絕對證據才改、不擬合調參、未改 preset 值。原版 exe/DLL 未執行（僅靜態偽C）。未打包 exe/zip（父代理統一做）。

## 統計
| 判定 | 項數 |
|---|---:|
| 一致 | 928 |
| 推定偏離 | 55 |
| 證據不足 | 15 |
| **合計** | **998** |

類別：盤點複核 884、已知未修 70、audit20已修 44。
分節：A advanced populate 48、U audit19未修正複核 37、E DLL核心函式 379、N engine函式 72、R engine.h欄位 112、P preset參數 114、K 數值常數 184、X 合成/ASAN/writer 40、T Samples 12。

## 修正清單（絕對證據，audit20 已修）

1. **advanced stage2 seg 覆寫全漏**（新域深挖）：`populateSettings` stage2（dll.c L89327-89356，advanced segment 階段）原先引擎完全沒有 cmplx/min/aa-seg 三欄，GUI 用自創 pow2 縮放 lambdaFinal、minpix 以 `mp>0` 閘門保留 preset、AA Rejection 映射到死欄位 noiseOrder（原版無消費者）。
   - 證據：cmplx=settings+20（reset 5，L87737）、min=+24（reset 0）、aa-seg=+28（reset 0）；`lambda_pre`(+3412)=`lambda_initial`(+3416)=`(float)((12-cmplx+1)*0.0001)`（moveldup/storel 雙 float，註冊表 L32780/32784）；`lambda_final`(+3420)=`(float)(exp((12-cmplx)*0.5446785951916348)*0.05)`（常數=ln(400)/11，cmplx1→20.0、12→0.05）；`min_num_pixels`(+3424)=min 直接寫含 0；aa-seg switch 0→shadow(+908)=1,AA(+900)=1／1→shadow=0,AA=1／2→shadow=0,AA=0／其他不寫；AA Rejection 值序 None=2/Moderate=1/Aggressive=0（audit3-partB 絕對）。
   - 修正後：`Settings` 新增 `segComplexity=5/segMinPixels=0/aaSegMode=0`（engine.h）；`vectorize` 在 palette（stage1）後、分割前 advanced 時套用公式與 switch（同時 `minArea=segMinPixels` 使 overSeg mode2 與尾段同欄），basic 完全忽略；GUI complexity/minpix 直傳、AA Rejection `aaSegMode=2-rej`、移除 pow2/mp>0/noiseOrder 映射與 AARej 隨 preset 同步（預設 Moderate）；CLI 新增 `--complexity/--aa-seg`，`--min-area` 同步 segMinPixels。sanitize clamp segComplexity 1..12、segMinPixels 0..1e6（API 防護明示偏離，同 smooth/curve）。
   - 量化：basic Samples 節點不變（下表）；advanced Transparency `--smooth 6` 243→247（reset seg 預設 cmplx5/min0/aaSeg0 生效），GUI 預設等值（cmplx6/aaSeg1）=252，complexity1/12=250/247，aaSeg0/1/2 皆 252（此樣本最終節點同），min-area20=250。方向與公式一致，不擬合。
   - 仍偏離：advanced 底 preset 未換 EP_LOGO_MED_AA、stage1 aa-pal 無獨立欄位（GUI 直寫 ep.antiAliased），populate 全域重構未做。
2. **死代碼移除**：`medianFilter/toLab/labDist2/Lab/HistEntry` 全文無呼叫者（-Wall unused-function；audit12 已證原版無像素濾波、reduce_noise_order 無消費者）。移除後 -Wall -Wextra 零警告，行為不變（basic 節點不變）。
3. **audit19 證據不足 7 項中 4 項改判一致（死路徑）**：`computeSegmentCostColorF` 僅宣告+定義無呼叫者；`importSegmentation` 呼叫者僅 `Segmenter::restore`（僅宣告+定義無呼叫者）與 `SegmentationTrainer::loadTruth`（訓練死路徑無呼叫者）；`divideAndConquer/applySegMods` 僅在 importSegmentation 內呼叫。故四者非行為缺口。剩 3 項證據不足：computeEdgeProfileFeature（分類器特徵，真呼叫者 L58950）、computeInteriorCost（多呼叫者）、computePixelAntiAliasingSwapCostInDirection（swap 成本呼叫者），介面非 1:1 未坐實，不局部改。

未改：preset 值（P 節 114 項 harness 實測全對）、basic 路徑、advanced 底 preset。

## Samples 節點（detail1，CLI -O2，修正後重跑）

| 樣本 | 官方引用 | 官方SVG段(L+C) | 修正前 | 修正後 | 顏色 | 路徑 | subpath |
|---|---:|---:|---:|---:|---:|---:|---:|
| Small | 128 | 96 | 133 | 133 | 2 | 8 | 15 |
| Blending | 381 | 334 | 397 | 397 | 6 | 13 | 22 |
| Transparency | 253 | 223 | 320 | 320 | 4 | 6 | 14 |
| Without | 280 | 248 | 245 | 245 | 2 | 8 | 15 |

顏色 fill 集合與官方逐值相同。節點差距維持推定偏離（上游 GM crumb/pair、init 次像素、prior 梯度、alpha<16 透明段不參與 assemble 等未坐實項），無絕對證據不調參。advanced Transparency（smooth6）：aa-cont0=208、sharp0=244、curve12=358、curve1=193、smooth1/12=240/256，方向皆與原版公式一致。

## 驗證

- CLI `g++ -O2 -std=c++17 -o test/vectorize_cli src/engine.cpp src/image_io.cpp src/main_cli.cpp` 編譯成功，-Wall -Wextra 零警告；四 Samples basic 133/397/320/245 與上輪基準全同，迴歸不退步。
- ASAN/UBSAN（`-O1 -g -fsanitize=address,undefined`）：harness（preset dump、flattenAlpha、transparencyMode、classify ext、9 種合成圖×basic/advanced×五格式、無效設定/壞圖/findPalettes 越界）exit0、sanitizer 報告 0；Transparency advanced（smooth6/complexity6/aa-seg1）exit0、節點 252 與 -O2 同。
- writer：Transparency 五格式輸出非空（svg14115/eps16042/pdf14745/ai16014/dxf410253 bytes），PDF startxref=14480 與實際 xref 位置同、8 物件偏移逐一正確。
- progress：Without basic 出現 -99%（task3 module4 空槽 frac=-1→pct=-99，audit5 B13/B24 原版公式；由非 AA cluster 近似路徑觸發，原版非 AA 不跑 cluster），維持不 clamp 既有決策，列已知。
- preset：harness dump 9 組 presetParams vs presets_raw.json 114 項（100 參數含三 phase 展開）全對。

## 未修正原因

- 推定偏離 55：Samples 節點差距與上游未坐實項（GM/init/prior/alpha<16/span1/puncture 切段）無絕對證據，不擬合；advanced 底 preset/aa-pal 全域重構未做；epsilon/哨兵常數與 sanitize clamp 為明示安全防護；fitTol/smooth/preprocess 產品相容死欄位保留；DXF 預設體積既有行為。
- 證據不足 15：3 個真呼叫者函式（U/E 重複列）介面未坐實；9 個數值常數 dll.c 無逐字命中（0.75/0.934367/1.0213e100/2e-5/0.0923396/0.45/0.005/1.92798353909465/3.75，可能 exe 決策樹/推導值），未查到絕對證據前不改。

## 逐項比對表
| # | 分節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---:|---|---|---|---|---|---|

| 1 | A advanced populate | stage2 cmplx=settings+20 reset=5 | dll.c L89327 a3[5]; reset L87737 qword+20=5 | 一致 | audit20已修 | Settings.segComplexity=5；GUI滑桿初始6直傳 |
| 2 | A advanced populate | stage2 min=settings+24 reset=0 | dll.c L89337 a3[6]寫+3424; reset qword高dword=0 | 一致 | audit20已修 | Settings.segMinPixels=0 |
| 3 | A advanced populate | stage2 aa-seg=settings+28 reset=0 | dll.c L89341 a3[7] switch; reset L87738 +28=0 | 一致 | audit20已修 | Settings.aaSegMode=0 |
| 4 | A advanced populate | stage2 clust=settings+32 byte寫+912 | dll.c L89356 | 一致 | 盤點複核 | clusterColors+clusterGate既有 |
| 5 | A advanced populate | lambda_pre+3412=lambda_initial+3416=float((12-cmplx+1)*0.0001) | dll.c L89328-89333 moveldup/storel雙float;註冊表L32780/32784 | 一致 | audit20已修 | 先前全漏，GUI pow2自創 |
| 6 | A advanced populate | lambda_final+3420=float(exp((12-cmplx)*0.5446785951916348)*0.05) | dll.c L89334-89336;註冊表L32788 | 一致 | audit20已修 | 常數=ln(400)/11，cmplx1→20.0 cmplx12→0.05 |
| 7 | A advanced populate | min_num_pixels+3424=min直接寫含0 | dll.c L89337;註冊表L32796 | 一致 | audit20已修 | 先前GUI mp>0閘門使0保留preset，移除 |
| 8 | A advanced populate | cmplx=1 lambda_pre/init=0.0012000001 lambda_final=20 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 9 | A advanced populate | cmplx=2 lambda_pre/init=0.0011 lambda_final=11.600564 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 10 | A advanced populate | cmplx=3 lambda_pre/init=0.001 lambda_final=6.7286539 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 11 | A advanced populate | cmplx=4 lambda_pre/init=0.00089999998 lambda_final=3.9028087 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 12 | A advanced populate | cmplx=5 lambda_pre/init=0.00079999998 lambda_final=2.2637391 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 13 | A advanced populate | cmplx=6 lambda_pre/init=0.00069999998 lambda_final=1.3130324 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 14 | A advanced populate | cmplx=7 lambda_pre/init=0.00060000003 lambda_final=0.76159579 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 15 | A advanced populate | cmplx=8 lambda_pre/init=0.00050000002 lambda_final=0.44174704 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 16 | A advanced populate | cmplx=9 lambda_pre/init=0.00039999999 lambda_final=0.25622573 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 17 | A advanced populate | cmplx=10 lambda_pre/init=0.00030000001 lambda_final=0.14861815 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 18 | A advanced populate | cmplx=11 lambda_pre/init=0.00019999999 lambda_final=0.086202711 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 19 | A advanced populate | cmplx=12 lambda_pre/init=9.9999997e-05 lambda_final=0.050000001 | dll.c L89328-89336公式計算 | 一致 | audit20已修 | float窄化後值 |
| 20 | A advanced populate | aa-seg=0→shadow(+908)=1,is_anti_aliased(+900)=1 | dll.c L89341-89355 switch | 一致 | audit20已修 | shadowSplit/antiAliased分割域 |
| 21 | A advanced populate | aa-seg=1→shadow(+908)=0,is_anti_aliased(+900)=1 | dll.c L89341-89355 switch | 一致 | audit20已修 | shadowSplit/antiAliased分割域 |
| 22 | A advanced populate | aa-seg=2→shadow(+908)=0,is_anti_aliased(+900)=0 | dll.c L89341-89355 switch | 一致 | audit20已修 | shadowSplit/antiAliased分割域 |
| 23 | A advanced populate | aa-seg其他值不寫保留底值 | dll.c switch無default | 一致 | audit20已修 | sanitize不clamp aaSegMode；harness aaSeg=7正常 |
| 24 | A advanced populate | AA Rejection值序None=2/Moderate=1/Aggressive=0 | audit3-partB絕對證據 | 一致 | audit20已修 | GUI aaSegMode=2-rej；舊noiseOrder映射移除 |
| 25 | A advanced populate | AA Rejection預設Moderate不隨preset同步 | gui-pages-advanced群8;reset aa-seg=0為DLL設定非GUI預設 | 一致 | audit20已修 | 移除noiseOrder同步（logo原變None關AA） |
| 26 | A advanced populate | stage2在palette後分割前套用 | populate呼叫點stage1/2/3/4 audit5-part-smooth | 一致 | audit20已修 | vectorize內階段順序鏡像 |
| 27 | A advanced populate | basic完全忽略cmplx/min/aa-seg | dll.c basic載preset跳尾段 | 一致 | audit20已修 | st.advanced閘門；Samples basic節點不變 |
| 28 | A advanced populate | advanced底preset未換EP_LOGO_MED_AA | dll.c L89293 | 推定偏離 | 已知未修 | populate全域重構未做；seg域公式已 exact，其餘seg參數仍type preset |
| 29 | A advanced populate | stage1 aa-pal=settings+16寫+900 | dll.c L89208 | 推定偏離 | 已知未修 | GUI直寫ep.antiAliased，引擎無獨立欄位 |
| 30 | A advanced populate | stage1 sens=2→use16=0,use26=1 | dll.c L89210-89222 +2616 qword | 一致 | 盤點複核 | GUI Low/Med/High映射正確 |
| 31 | A advanced populate | stage1 sens=1→use16=1,use26=1 | dll.c L89210-89222 +2616 qword | 一致 | 盤點複核 | GUI Low/Med/High映射正確 |
| 32 | A advanced populate | stage1 sens=0→use16=1,use26=0 | dll.c L89210-89222 +2616 qword | 一致 | 盤點複核 | GUI Low/Med/High映射正確 |
| 33 | A advanced populate | stage1 basic +900=(type==1) | dll.c L89224 | 一致 | 盤點複核 | preset antiAliased |
| 34 | A advanced populate | smooth=1 prior/length幾何插值/min-max表 | dll.c L89359-89394;v41/v42 float窄化 | 一致 | 盤點複核 | audit5/audit19複核，float窄化兩邊皆有 |
| 35 | A advanced populate | smooth=6 prior/length幾何插值/min-max表 | dll.c L89359-89394;v41/v42 float窄化 | 一致 | 盤點複核 | audit5/audit19複核，float窄化兩邊皆有 |
| 36 | A advanced populate | smooth=12 prior/length幾何插值/min-max表 | dll.c L89359-89394;v41/v42 float窄化 | 一致 | 盤點複核 | audit5/audit19複核，float窄化兩邊皆有 |
| 37 | A advanced populate | stage3/4 measurement=aa-cont?1:0,prior_type=3全phase | dll.c L89365/89379 | 一致 | 盤點複核 |  |
| 38 | A advanced populate | stage3/4 puncture全0/enabled全1後det-c改phase1 | dll.c L89395-89401 | 一致 | 盤點複核 | audit19已修複核 |
| 39 | A advanced populate | curve stat_initial=float((12-curve+1)*0.0001) | dll.c L89402-89403 v45 float | 一致 | 盤點複核 | 常數核對 |
| 40 | A advanced populate | curve stat_final=float(exp((12-curve)*0.4816652151407306)*0.1) | dll.c L89404-89409 | 一致 | 盤點複核 | 常數=ln(200)/11 |
| 41 | A advanced populate | aa-cont寫+900 stage3/4 | dll.c L89408 | 一致 | 盤點複核 | audit19已修複核 |
| 42 | A advanced populate | GUI complexity滑桿1-12初始6直傳segComplexity | SliderWidget證據audit5 | 一致 | audit20已修 | 移除pow2 |
| 43 | A advanced populate | GUI minpix滑桿0-100初始0直傳segMinPixels | audit3滑桿證據 | 一致 | audit20已修 |  |
| 44 | A advanced populate | CLI --complexity/--aa-seg/--min-area進advanced seg欄 | main_cli.cpp | 一致 | audit20已修 |  |
| 45 | A advanced populate | sanitize segComplexity clamp1-12/segMinPixels clamp0-1e6 | API防護明示偏離 | 推定偏離 | 已知未修 | 原版無clamp，同smooth/curve既有防護 |
| 46 | A advanced populate | advanced Transparency smooth6節點243→247(reset seg預設) | CLI實跑 | 一致 | audit20已修 | stage2公式生效；GUI預設等值cmplx6/aaSeg1=252 |
| 47 | A advanced populate | advanced complexity1/6/12節點250/252/247(aaSeg1) | CLI實跑 | 一致 | 盤點複核 | 節點非單調，lambda公式方向正確不擬合 |
| 48 | A advanced populate | advanced aaSeg0/1/2節點皆252(Transparency) | CLI實跑 | 一致 | 盤點複核 | 此樣本shadow/AA分割域差異未改變最終節點 |
| 49 | U audit19未修正複核 | L段 我方0=官方0，C段320 vs 223 | SVG解析 | 推定偏離 | 已知未修 | 節點口徑=L+C |
| 50 | U audit19未修正複核 | 官方引用節點253 vs SVG段223 vs 我方320 | audit18+本輪CLI | 推定偏離 | 已知未修 | 引用口徑含keeper等，非段數 |
| 51 | U audit19未修正複核 | 黑路徑段 我方225(104+104+17) vs 官方154(80+64+10) | SVG解析逐path | 推定偏離 | 已知未修 | 多71段，占總差97的73% |
| 52 | U audit19未修正複核 | 藍路徑段 我方56 vs 官方37 | SVG解析 | 推定偏離 | 已知未修 | 多19 |
| 53 | U audit19未修正複核 | 綠路徑段 我方39(22+17) vs 官方32(18+14) | SVG解析 | 推定偏離 | 已知未修 | 多7 |
| 54 | U audit19未修正複核 | 最大黑環(6 subpath)104 vs 官方80 | SVG解析 | 推定偏離 | 已知未修 | 外環+洞 |
| 55 | U audit19未修正複核 | 次黑環(2 subpath)104 vs 官方64 | SVG解析 | 推定偏離 | 已知未修 | 單環差最大+40 |
| 56 | U audit19未修正複核 | detail0/1/2節點 audit18=344/320/372，本輪detail1重跑320 | CLI -O2 | 推定偏離 | 已知未修 | detail非單調，preset prior/lambda差 |
| 57 | U audit19未修正複核 | alpha<16 label濾除使透明段不參與assemble | engine.cpp label建構 | 推定偏離 | 已知未修 | 原版全段參與，audit12明示偏離 |
| 58 | U audit19未修正複核 | GM crumb/pair/init/prior梯度未坐實項同audit18 | audit18結論 | 推定偏離 | 已知未修 | 無絕對證據不改 |
| 59 | U audit19未修正複核 | 黑環A subpath=6(雙方同) C段 104 vs 官方80 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 60 | U audit19未修正複核 | 黑環B subpath=2(雙方同) C段 104 vs 官方64 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 61 | U audit19未修正複核 | 黑環C subpath=2(雙方同) C段 17 vs 官方10 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 62 | U audit19未修正複核 | 藍 subpath=2(雙方同) C段 56 vs 官方37 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 63 | U audit19未修正複核 | 綠A subpath=1(雙方同) C段 22 vs 官方18 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 64 | U audit19未修正複核 | 綠B subpath=1(雙方同) C段 17 vs 官方14 | SVG解析依fill配對 | 推定偏離 | 已知未修 |  |
| 65 | U audit19未修正複核 | audit18#2 Blending detail1 節點=397（官方引用381，官方SVG段334） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色/路徑與官方一致 |
| 66 | U audit19未修正複核 | audit18#3 Transparency detail1 節點=320（官方引用253，官方SVG段223） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色4路徑6 |
| 67 | U audit19未修正複核 | audit18#4 Without detail1 節點=245（官方引用280，官方SVG段248） | CLI -O2 實跑+Sample Output SVG計數 | 推定偏離 | 已知未修 | 顏色/路徑與官方一致 |
| 68 | U audit19未修正複核 | audit18#9 dense前(thin4) detail1 節點 Small221/Blending353/Transparency330/Without245 | audit17 CLI | 推定偏離 | 已知未修 | audit17移除抽稀後133/397/320/245 |
| 69 | U audit19未修正複核 | audit18#10 Blending dense變差 +44節點(+12.5%)，Small改善-88，Transparency改善-10，Without不變 | audit17 vs 本輪CLI | 推定偏離 | 已知未修 | 本輪重點 |
| 70 | U audit19未修正複核 | audit18#42 dense frag Blending204 vs thin4 182(+22)，Small69 vs113(-44) | 複刻 | 推定偏離 | 已知未修 | 大環dense SSE累積、小環sagitta阻斷，交叉現象 |
| 71 | U audit19未修正複核 | audit18#80 Blending blocked metric近[.2,.4)=19對、[.4,1)=28對 | A18_DIAG彙總 | 推定偏離 | 已知未修 | 門檻懸崖附近，小偏差放大 |
| 72 | U audit19未修正複核 | audit18#84 /二階差/中位 Small0.0007/Blending0.0085/Trans0.0098/Without0.0184 | dump量測 | 推定偏離 | 已知未修 | Blending高頻成分高於Small大環 |
| 73 | U audit19未修正複核 | audit18#88 結論:Blending上升為證據正確dense在目前上游輪廓下的必然結果，非dense實作錯誤 | 本輪全部消融 | 推定偏離 | 已知未修 | 差距在上游GM/init/prior/節點集合，未坐實不改 |
| 74 | U audit19未修正複核 | audit18#119 span1 frag無type1節點不建curve | dll.c L6655推論 | 推定偏離 | 已知未修 | 我方chain未切段/span1以cubic輸出 |
| 75 | U audit19未修正複核 | audit18#135 puncture type3使segmentContours切段 | dll.c L7709推論 | 推定偏離 | 已知未修 | 我方chain未切段/span1以cubic輸出 |
| 76 | U audit19未修正複核 | audit18#144 initializeNodePosition 2x2 WeightsFinder權重 | dll.c L14160 | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 77 | U audit19未修正複核 | audit18#148 GM逐region外環投放crumb | residual-gm-air | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 78 | U audit19未修正複核 | audit18#149 GM pair配對other=next同region否則self | audit16 W1 | 推定偏離 | 已知未修 | 上游未坐實，audit17實驗混合/爆炸 |
| 79 | U audit19未修正複核 | audit18#366 ParameterClassifier::computeEdgeProfileFeature | dll.c L54882 命中行[457, 54882, 58950] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 80 | U audit19未修正複核 | audit18#426 SubPixelSegmentation::computeInteriorCost | dll.c L66463 命中行[541, 66463, 66590, 66657, 67895, 68344, 68539, 78864, 79582, 81397, 85914] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 81 | U audit19未修正複核 | audit18#428 SubPixelSegmentation::computeSegmentCostColorF | dll.c呼叫者全查 | 一致 | audit20已修 | 死路徑：無呼叫者或僅restore/trainer死路徑，見修正清單 |
| 82 | U audit19未修正複核 | audit18#434 SubPixelSegmentation::computePixelAntiAliasingSwapCostInDirection | dll.c L68744 命中行[568, 68744, 68896, 68909, 68924, 68939] | 證據不足 | 已知未修 | 有真呼叫者/行為，介面非1:1未坐實，不局部改 |
| 83 | U audit19未修正複核 | audit18#439 PixelSegmentation::divideAndConquer | dll.c呼叫者全查 | 一致 | audit20已修 | 死路徑：無呼叫者或僅restore/trainer死路徑，見修正清單 |
| 84 | U audit19未修正複核 | audit18#440 PixelSegmentation::applySegMods | dll.c呼叫者全查 | 一致 | audit20已修 | 死路徑：無呼叫者或僅restore/trainer死路徑，見修正清單 |
| 85 | U audit19未修正複核 | audit18#445 PixelSegmentation::importSegmentation | dll.c呼叫者全查 | 一致 | audit20已修 | 死路徑：無呼叫者或僅restore/trainer死路徑，見修正清單 |
| 86 | E DLL核心函式 | BezierFitter::BezierFitter | dll.c L2131；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 87 | E DLL核心函式 | BezierFitter::~BezierFitter | dll.c L2147；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 88 | E DLL核心函式 | BezierFitter::initialize | dll.c L2155；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 89 | E DLL核心函式 | BezierFitter::buildCurveReferenceArrays | dll.c L2270；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 90 | E DLL核心函式 | BezierFitter::followContour | dll.c L3514；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 91 | E DLL核心函式 | BezierFitter::initializeFragments | dll.c L3644；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 92 | E DLL核心函式 | BezierFitter::memoryUsed | dll.c L4114；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 93 | E DLL核心函式 | BezierFitter::getStateVariable | dll.c L4158；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 94 | E DLL核心函式 | BezierFitter::setStateVariable | dll.c L4281；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 95 | E DLL核心函式 | VectorImage::isBezierWithFreeVariables | dll.c L5723；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 96 | E DLL核心函式 | BezierFitter::findNumericalGradient | dll.c L5826；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 97 | E DLL核心函式 | BezierFitter::findHessianAndGradient | dll.c L6021；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 98 | E DLL核心函式 | BezierFitter::fitBezierCurves | dll.c L6655；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 99 | E DLL核心函式 | BezierFitter::computeSelfCost | dll.c L6922；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 100 | E DLL核心函式 | BezierFitter::computeDislikeOf | dll.c L6955；本輪重數命中9 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 101 | E DLL核心函式 | BezierFitter::computeMergeMetric | dll.c L7072；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 102 | E DLL核心函式 | BezierFitter::fitBezierCurve | dll.c L7153；本輪重數命中13 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 103 | E DLL核心函式 | BezierFitter::considerMergeAndSwap | dll.c L7163；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 104 | E DLL核心函式 | BezierFitter::mergeAndSwapLoop | dll.c L7292；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 105 | E DLL核心函式 | BezierFitter::selectKeepers | dll.c L7404；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 106 | E DLL核心函式 | BezierFitter::segmentContours | dll.c L7709；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 107 | E DLL核心函式 | BezierFitter::execute | dll.c L7937；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 108 | E DLL核心函式 | BoundaryTracer::~BoundaryTracer | dll.c L8000；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 109 | E DLL核心函式 | BoundaryTracer::finalize | dll.c L8019；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 110 | E DLL核心函式 | BoundaryTracer::patternMatch | dll.c L8039；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 111 | E DLL核心函式 | BoundaryTracer::memoryUsed | dll.c L8081；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 112 | E DLL核心函式 | BoundaryTracer::BoundaryTracer | dll.c L8088；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 113 | E DLL核心函式 | BoundaryTracer::traceBoundary | dll.c L8424；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 114 | E DLL核心函式 | BoundaryTracer::enumerateBoundaryNodes | dll.c L9594；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 115 | E DLL核心函式 | BoundaryTracer::removeRedundantNodes | dll.c L10074；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 116 | E DLL核心函式 | BoundaryTracer::execute | dll.c L11310；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 117 | E DLL核心函式 | ContourSmoother::size | dll.c L12281；本輪重數命中20 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 118 | E DLL核心函式 | ContourSmoother::afterMove | dll.c L12287；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 119 | E DLL核心函式 | ContourSmoother::afterCGReset | dll.c L12297；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 120 | E DLL核心函式 | ContourSmoother::findSqrtPriorGradient | dll.c L12307；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 121 | E DLL核心函式 | ContourSmoother::findSqrtPriorPotential | dll.c L12345；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 122 | E DLL核心函式 | ContourSmoother::endOfIteration | dll.c L12386；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 123 | E DLL核心函式 | GenerativeModel::checkFlaggedRegionsForInversions | dll.c L12427；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 124 | E DLL核心函式 | ContourSmoother::findQuadraticPriorPotential | dll.c L12473；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 125 | E DLL核心函式 | ContourSmoother::findQuadraticPriorGradient | dll.c L12560；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 126 | E DLL核心函式 | ContourSmoother::findAngularPriorPotential | dll.c L12674；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 127 | E DLL核心函式 | ContourSmoother::findAngularPriorGradient | dll.c L12807；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 128 | E DLL核心函式 | ContourSmoother::getGradientPointers | dll.c L13007；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 129 | E DLL核心函式 | ContourSmoother::getStatePointers | dll.c L13084；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 130 | E DLL核心函式 | ContourSmoother::getSearchDirectionPointers | dll.c L13124；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 131 | E DLL核心函式 | ContourSmoother::ContourSmoother | dll.c L13873；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 132 | E DLL核心函式 | ContourSmoother::~ContourSmoother | dll.c L14031；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 133 | E DLL核心函式 | ContourSmoother::dumpSettings | dll.c L14073；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 134 | E DLL核心函式 | ContourSmoother::initializeConjugateGradientData | dll.c L14082；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 135 | E DLL核心函式 | ContourSmoother::initializeLineSearchData | dll.c L14108；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 136 | E DLL核心函式 | ContourSmoother::restore | dll.c L14128；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 137 | E DLL核心函式 | ContourSmoother::initializeNodePosition | dll.c L14160；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 138 | E DLL核心函式 | ContourSmoother::initializeNodePositions | dll.c L14577；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 139 | E DLL核心函式 | ContourSmoother::initialize | dll.c L14716；本輪重數命中14 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 140 | E DLL核心函式 | ContourSmoother::isProbablyPuncturedNodeOld | dll.c L14783；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 141 | E DLL核心函式 | ContourSmoother::punctureCorners | dll.c L14794；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 142 | E DLL核心函式 | ContourSmoother::executeCurrentPhase | dll.c L15640；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 143 | E DLL核心函式 | Optimizer::doCG | dll.c L15757；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 144 | E DLL核心函式 | ContourSmoother::execute | dll.c L15827；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 145 | E DLL核心函式 | ContourSmoother::memoryUsed | dll.c L15912；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 146 | E DLL核心函式 | ContourSmoother::findGradient | dll.c L15918；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 147 | E DLL核心函式 | VectorImage::VectorImage | dll.c L20673；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 148 | E DLL核心函式 | VectorImage::~VectorImage | dll.c L20695；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 149 | E DLL核心函式 | VectorImage::clear | dll.c L20785；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 150 | E DLL核心函式 | VectorImage::findIntersection | dll.c L20864；本輪重數命中9 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 151 | E DLL核心函式 | VectorImage::decrementNodeCounts | dll.c L20919；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 152 | E DLL核心函式 | VectorImage::clearNodeFlags | dll.c L20946；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 153 | E DLL核心函式 | VectorImage::setNodeInversionState | dll.c L20975；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 154 | E DLL核心函式 | VectorImage::isPointOnLineSegment | dll.c L20996；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 155 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSign | dll.c L21037；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 156 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSignOnUnitCircle | dll.c L21178；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 157 | E DLL核心函式 | VectorImage::findRayIntersectionCrossProductSign | dll.c L21285；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 158 | E DLL核心函式 | VectorImage::freeKdTree | dll.c L21350；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 159 | E DLL核心函式 | VectorImage::setNodesSize | dll.c L21371；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 160 | E DLL核心函式 | VectorImage::initializeEdgeNodeCounts | dll.c L21437；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 161 | E DLL核心函式 | VectorImage::clampMarginNodes | dll.c L21457；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 162 | E DLL核心函式 | VectorImage::isIntersection | dll.c L21496；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 163 | E DLL核心函式 | VectorImage::memoryUsed | dll.c L21541；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 164 | E DLL核心函式 | VectorImage::getNodeIndex | dll.c L23501；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 165 | E DLL核心函式 | VectorImage::buildKdTree | dll.c L23510；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 166 | E DLL核心函式 | VectorImage::getBezierPointDa | dll.c L23732；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 167 | E DLL核心函式 | VectorImage::getStateOffset | dll.c L23979；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 168 | E DLL核心函式 | VectorImage::getStartTangentDaFa | dll.c L24033；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 169 | E DLL核心函式 | VectorImage::getEndTangentDaFa | dll.c L24085；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 170 | E DLL核心函式 | VectorImage::getNode | dll.c L24137；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 171 | E DLL核心函式 | VectorImage::isInsideRegion | dll.c L24150；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 172 | E DLL核心函式 | VectorImage::updateArea | dll.c L24211；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 173 | E DLL核心函式 | VectorImage::clampEdgeNodes | dll.c L24257；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 174 | E DLL核心函式 | VectorImage::getNodeIJ | dll.c L24357；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 175 | E DLL核心函式 | VectorImage::getMovedVector | dll.c L24372；本輪重數命中8 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 176 | E DLL核心函式 | VectorImage::computeInsideNormal | dll.c L24389；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 177 | E DLL核心函式 | VectorImage::initializeMarginNodes | dll.c L24497；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 178 | E DLL核心函式 | VectorImage::setInitialNodePositionAndType | dll.c L24617；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 179 | E DLL核心函式 | VectorImage::resetNodePositionsAndFlags | dll.c L24656；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 180 | E DLL核心函式 | VectorImage::computeBaseSignOffset | dll.c L24769；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 181 | E DLL核心函式 | VectorImage::updateBaseSignOffset | dll.c L24969；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 182 | E DLL核心函式 | VectorImage::flagInversionNodesForRegion | dll.c L24988；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 183 | E DLL核心函式 | VectorImage::flagInversionNodes | dll.c L25392；本輪重數命中9 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 184 | E DLL核心函式 | VectorImage::buildIricNeighbors | dll.c L25436；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 185 | E DLL核心函式 | VectorImage::findNodeAt | dll.c L25746；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 186 | E DLL核心函式 | VectorImage::exportVectorImage | dll.c L25921；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 187 | E DLL核心函式 | VectorImage::importVectorImage | dll.c L26460；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 188 | E DLL核心函式 | VectorImage::countIntersections | dll.c L29992；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 189 | E DLL核心函式 | VectorImage::outputErrorStats | dll.c L30440；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 190 | E DLL核心函式 | CoreEngine::classifyImage | dll.c L30661；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 191 | E DLL核心函式 | CoreEngine::~CoreEngine | dll.c L31567；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 192 | E DLL核心函式 | CoreEngine::clean | dll.c L31857；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 193 | E DLL核心函式 | CoreEngine::initialize | dll.c L31957；本輪重數命中11 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 194 | E DLL核心函式 | CoreEngine::setImageFilename | dll.c L31983；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 195 | E DLL核心函式 | CoreEngine::getSegmentation | dll.c L32002；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 196 | E DLL核心函式 | CoreEngine::registerOptimizerParameters | dll.c L32013；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 197 | E DLL核心函式 | CoreEngine::registerParameters | dll.c L32452；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 198 | E DLL核心函式 | CoreEngine::loadParameters | dll.c L33383；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 199 | E DLL核心函式 | CoreEngine::saveParameters | dll.c L33444；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 200 | E DLL核心函式 | CoreEngine::initializeTask | dll.c L33505；本輪重數命中9 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 201 | E DLL核心函式 | CoreEngine::setProgressCallback | dll.c L33525；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 202 | E DLL核心函式 | CoreEngine::computeProgress | dll.c L33532；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 203 | E DLL核心函式 | CoreEngine::triggerProgress | dll.c L33795；本輪重數命中89 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 204 | E DLL核心函式 | CoreEngine::triggerFinegrainedProgress | dll.c L33841；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 205 | E DLL核心函式 | CoreEngine::loadEngineParameters | dll.c L33847；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 206 | E DLL核心函式 | CoreEngine::CoreEngine | dll.c L34305；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 207 | E DLL核心函式 | Exporter::Exporter | dll.c L34777 命中3行；本輪重數命中3 | 一致 | 盤點複核 | writer函式群對應，ctor無行為輸出 |
| 208 | E DLL核心函式 | Exporter::~Exporter | dll.c L34813 命中3行；本輪重數命中3 | 一致 | 盤點複核 | RAII對應 |
| 209 | E DLL核心函式 | Exporter::computeImAndPtSizes | dll.c L34880；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 210 | E DLL核心函式 | Exporter::setupExporter | dll.c L34961 命中3行；本輪重數命中3 | 一致 | 盤點複核 | WriterOptions對應 |
| 211 | E DLL核心函式 | Exporter::useCompoundPaths | dll.c L34972；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 212 | E DLL核心函式 | Exporter::memoryUsed | dll.c L34978 命中2行；本輪重數命中2 | 一致 | 盤點複核 | 無呼叫者，記憶體統計非行為 |
| 213 | E DLL核心函式 | Exporter::writeLineOrCurve | dll.c L35016 命中4行；本輪重數命中4 | 一致 | 盤點複核 | toSvg/toEps段輸出對應 |
| 214 | E DLL核心函式 | Exporter::groupRegionsByColor | dll.c L35185 命中4行；本輪重數命中4 | 一致 | 盤點複核 | buildGroups對應 |
| 215 | E DLL核心函式 | Exporter::writeW | dll.c L35592；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 216 | E DLL核心函式 | Exporter::writeEPS | dll.c L35934 命中4行；本輪重數命中4 | 一致 | 盤點複核 | toEps對應 |
| 217 | E DLL核心函式 | Exporter::writeSVG | dll.c L36081 命中4行；本輪重數命中4 | 一致 | 盤點複核 | toSvg對應 |
| 218 | E DLL核心函式 | Exporter::writeDXF | dll.c L36229；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 219 | E DLL核心函式 | Exporter::writeAI | dll.c L36354 命中3行；本輪重數命中3 | 一致 | 盤點複核 | toAi對應 |
| 220 | E DLL核心函式 | Exporter::writePDF | dll.c L36502 命中4行；本輪重數命中4 | 一致 | 盤點複核 | toPdf對應 |
| 221 | E DLL核心函式 | Exporter::writeVectorFileW | dll.c L36650 命中3行；本輪重數命中3 | 一致 | 盤點複核 | CLI/GUI格式分派對應 |
| 222 | E DLL核心函式 | Exporter::generateCompoundCurves | dll.c L36957 命中4行；本輪重數命中4 | 一致 | 盤點複核 | cake compound buildGroups對應 |
| 223 | E DLL核心函式 | Exporter::execute | dll.c L37859；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 224 | E DLL核心函式 | GenerativeModel::ffCheck | dll.c L38348；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 225 | E DLL核心函式 | GenerativeModel::ffMark | dll.c L38515；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 226 | E DLL核心函式 | GenerativeModel::~GenerativeModel | dll.c L38592；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 227 | E DLL核心函式 | GenerativeModel::dump_crumb_header | dll.c L38655；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 228 | E DLL核心函式 | GenerativeModel::dump_crumb | dll.c L38686；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 229 | E DLL核心函式 | GenerativeModel::startNewRegion | dll.c L38904；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 230 | E DLL核心函式 | GenerativeModel::cleanOutSingleCrumbRegions | dll.c L38919；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 231 | E DLL核心函式 | GenerativeModel::cleanOutTwoCrumbRegions | dll.c L38956；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 232 | E DLL核心函式 | GenerativeModel::regionToIsland | dll.c L39084；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 233 | E DLL核心函式 | GenerativeModel::dump_islands | dll.c L39116；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 234 | E DLL核心函式 | GenerativeModel::computePartialGradients | dll.c L39253；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 235 | E DLL核心函式 | GenerativeModel::debugClosePixel | dll.c L39349；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 236 | E DLL核心函式 | GenerativeModel::clearErrorStats | dll.c L39543；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 237 | E DLL核心函式 | GenerativeModel::outputErrorStats | dll.c L39549；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 238 | E DLL核心函式 | GenerativeModel::memoryUsed | dll.c L39653；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 239 | E DLL核心函式 | GenerativeModel::setup | dll.c L39766；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 240 | E DLL核心函式 | GenerativeModel::dropBreadCrumbs | dll.c L40215；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 241 | E DLL核心函式 | GenerativeModel::insertCornerNode | dll.c L40952；本輪重數命中8 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 242 | E DLL核心函式 | GenerativeModel::insertCornerNodes | dll.c L40987；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 243 | E DLL核心函式 | GenerativeModel::checkInsertCornerNodes | dll.c L41081；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 244 | E DLL核心函式 | GenerativeModel::checkCloseRegion | dll.c L41161；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 245 | E DLL核心函式 | GenerativeModel::closePixel | dll.c L41236；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 246 | E DLL核心函式 | GenerativeModel::dump_to_disk | dll.c L41649；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 247 | E DLL核心函式 | GenerativeModel::GenerativeModel | dll.c L42274；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 248 | E DLL核心函式 | GenerativeModel::findPixelRegion | dll.c L42480；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 249 | E DLL核心函式 | GenerativeModel::flagRegionForInversionCheck | dll.c L42515；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 250 | E DLL核心函式 | GenerativeModel::findPixelGradient | dll.c L43524；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 251 | E DLL核心函式 | GenerativeModel::findGradient | dll.c L44353；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 252 | E DLL核心函式 | GenerativeModel::findPotential | dll.c L44429；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 253 | E DLL核心函式 | GenerativeModel::render | dll.c L45026；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 254 | E DLL核心函式 | Optimizer::Optimizer | dll.c L45235；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 255 | E DLL核心函式 | Optimizer::deleteAll | dll.c L45260；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 256 | E DLL核心函式 | Optimizer::~Optimizer | dll.c L45286；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 257 | E DLL核心函式 | Optimizer::setup | dll.c L45296；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 258 | E DLL核心函式 | Optimizer::printStateVector | dll.c L45429；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 259 | E DLL核心函式 | Optimizer::findPotential | dll.c L45491；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 260 | E DLL核心函式 | Optimizer::doFiniteDifference | dll.c L45497；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 261 | E DLL核心函式 | Optimizer::findGradient | dll.c L45618；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 262 | E DLL核心函式 | Optimizer::move | dll.c L45643；本輪重數命中9 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 263 | E DLL核心函式 | Optimizer::storeState | dll.c L45711；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 264 | E DLL核心函式 | Optimizer::recallState | dll.c L45738；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 265 | E DLL核心函式 | Optimizer::resetBestYet | dll.c L45779；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 266 | E DLL核心函式 | Optimizer::knockOutCheck | dll.c L45789；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 267 | E DLL核心函式 | Optimizer::doBacktrackLineSearch | dll.c L45817；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 268 | E DLL核心函式 | Optimizer::doQuadraticLineSearch | dll.c L45859；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 269 | E DLL核心函式 | Optimizer::doThoroughLineSearch | dll.c L46088；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 270 | E DLL核心函式 | Optimizer::doSecantLineSearch | dll.c L46094；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 271 | E DLL核心函式 | Optimizer::doBlindLineSearch | dll.c L46100；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 272 | E DLL核心函式 | Optimizer::doLineSearch | dll.c L46225；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 273 | E DLL核心函式 | Optimizer::forceCGReset | dll.c L46473；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 274 | E DLL核心函式 | Optimizer::initializeRun | dll.c L46511；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 275 | E DLL核心函式 | Optimizer::memoryUsed | dll.c L46532；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 276 | E DLL核心函式 | Optimizer::doBasicCG | dll.c L46550；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 277 | E DLL核心函式 | Optimizer::compareGradients | dll.c L47133；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 278 | E DLL核心函式 | PaletteFinder::~PaletteFinder | dll.c L48393；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 279 | E DLL核心函式 | PaletteFinder::initializeDimensions | dll.c L48502；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 280 | E DLL核心函式 | PaletteFinder::clear | dll.c L48519；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 281 | E DLL核心函式 | PaletteFinder::getPalette | dll.c L48525；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 282 | E DLL核心函式 | PaletteFinder::setPalette | dll.c L48566；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 283 | E DLL核心函式 | PaletteFinder::computePixelCost | dll.c L48612；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 284 | E DLL核心函式 | PaletteFinder::computeCost | dll.c L48834；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 285 | E DLL核心函式 | PaletteFinder::randomizeColor | dll.c L48908；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 286 | E DLL核心函式 | PaletteFinder::initializeK | dll.c L48925；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 287 | E DLL核心函式 | PaletteFinder::assignK | dll.c L49027；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 288 | E DLL核心函式 | PaletteFinder::executeSingleAssignK | dll.c L49337；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 289 | E DLL核心函式 | PaletteFinder::computeWeightedMeanColors | dll.c L49362；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 290 | E DLL核心函式 | PaletteFinder::computeMeanColors | dll.c L49702；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 291 | E DLL核心函式 | PaletteFinder::doKMeans | dll.c L50065；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 292 | E DLL核心函式 | PaletteFinder::memoryUsed | dll.c L50293；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 293 | E DLL核心函式 | PaletteFinder::writePaletteWithScoreStringList | dll.c L50578；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 294 | E DLL核心函式 | PaletteFinder::PaletteFinder | dll.c L50828；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 295 | E DLL核心函式 | PaletteFinder::doHistogram | dll.c L52845；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 296 | E DLL核心函式 | PaletteFinder::findPalette | dll.c L52970；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 297 | E DLL核心函式 | PaletteFinder::findPalettes | dll.c L53094；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 298 | E DLL核心函式 | PaletteFinder::checkInitialize | dll.c L53254；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 299 | E DLL核心函式 | ParameterClassifier::dumpEdge | dll.c L54762 命中3行；本輪重數命中3 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者，debug |
| 300 | E DLL核心函式 | ParameterClassifier::computeEdgeProfileFeature | dll.c L54882 命中3行；本輪重數命中3 | 證據不足 | 已知未修 | 見U節 |
| 301 | E DLL核心函式 | ParameterClassifier::computeFeatureCorrelation | dll.c L55043 命中4行；本輪重數命中4 | 一致 | 盤點複核 | 呼叫者僅correlateFeatureBases(無呼叫者)內，訓練死路徑 |
| 302 | E DLL核心函式 | ParameterClassifier::correlateFeatureBases | dll.c L55075 命中2行；本輪重數命中2 | 一致 | 盤點複核 | 無呼叫者，訓練死路徑 |
| 303 | E DLL核心函式 | ParameterClassifier::computeTestCorrelation | dll.c L55373 命中2行；本輪重數命中2 | 一致 | 盤點複核 | 無呼叫者，訓練死路徑 |
| 304 | E DLL核心函式 | ParameterClassifier::memoryUsed | dll.c L55404 命中2行；本輪重數命中2 | 一致 | 盤點複核 | 無呼叫者 |
| 305 | E DLL核心函式 | ParameterClassifier::correlateBases | dll.c L55410 命中3行；本輪重數命中3 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者 |
| 306 | E DLL核心函式 | ParameterClassifier::extractStripes | dll.c L55866 命中3行；本輪重數命中3 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者 |
| 307 | E DLL核心函式 | ParameterClassifier::writeClassification | dll.c L56313 命中3行；本輪重數命中3 | 一致 | 盤點複核 | 僅宣告/定義/字串，無呼叫者，debug輸出 |
| 308 | E DLL核心函式 | ParameterClassifier::classifyParameters | dll.c L57267；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 309 | E DLL核心函式 | ParameterClassifier::ParameterClassifier | dll.c L59115 命中3行；本輪重數命中3 | 一致 | 盤點複核 | ctor對應 |
| 310 | E DLL核心函式 | ParameterClassifier::classifyImage | dll.c L60301；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 311 | E DLL核心函式 | PixelSegmenter::PixelSegmenter | dll.c L61559；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 312 | E DLL核心函式 | PixelSegmenter::computeAffinityCost | dll.c L61576；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 313 | E DLL核心函式 | PixelSegmenter::affinityLoop | dll.c L61795；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 314 | E DLL核心函式 | PixelSegmenter::preSegmentation | dll.c L62204；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 315 | E DLL核心函式 | PixelSegmenter::initialize | dll.c L62257；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 316 | E DLL核心函式 | PixelSegmenter::stepLambda | dll.c L62286；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 317 | E DLL核心函式 | PixelSegmenter::considerRenumberingSegments | dll.c L62292；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 318 | E DLL核心函式 | PixelSegmenter::computeMergeMetric | dll.c L62319；本輪重數命中10 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 319 | E DLL核心函式 | PixelSegmenter::swapPixel | dll.c L62402；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 320 | E DLL核心函式 | PixelSegmenter::mergeSegments | dll.c L62502；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 321 | E DLL核心函式 | PixelSegmenter::considerMergeAndSwap | dll.c L62531；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 322 | E DLL核心函式 | PixelSegmenter::mergeAndSwapLoop | dll.c L62713；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 323 | E DLL核心函式 | PixelSegmenter::overSegmentation | dll.c L62955；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 324 | E DLL核心函式 | PixelSegmentation::updateStatistics | dll.c L62985；本輪重數命中14 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 325 | E DLL核心函式 | PixelSegmenter::enforceMinNumPixels | dll.c L63094；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 326 | E DLL核心函式 | PixelSegmenter::memoryUsed | dll.c L63122；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 327 | E DLL核心函式 | PixelSegmenter::clusterColorsAndGeneratePalette | dll.c L63128；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 328 | E DLL核心函式 | PixelSegmentation::updateMaxId | dll.c L63682 命中7行；本輪重數命中7 | 一致 | 盤點複核 | renumber/maxId維護對應 |
| 329 | E DLL核心函式 | Preprocessor::Preprocessor | dll.c L63749；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 330 | E DLL核心函式 | Preprocessor::~Preprocessor | dll.c L63763；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 331 | E DLL核心函式 | Preprocessor::resetVariables | dll.c L63771；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 332 | E DLL核心函式 | Preprocessor::computeNewSize | dll.c L63778；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 333 | E DLL核心函式 | Preprocessor::downsampleAliased | dll.c L63826；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 334 | E DLL核心函式 | Preprocessor::setBlurredPixels | dll.c L63961；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 335 | E DLL核心函式 | Preprocessor::updateNeighborOffsets | dll.c L64255；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 336 | E DLL核心函式 | Preprocessor::setSizes | dll.c L64435；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 337 | E DLL核心函式 | Preprocessor::ensureFiltered | dll.c L64475；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 338 | E DLL核心函式 | Preprocessor::isTransparent | dll.c L64489；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 339 | E DLL核心函式 | Preprocessor::memoryUsed | dll.c L64546；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 340 | E DLL核心函式 | Preprocessor::setPixels | dll.c L64552；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 341 | E DLL核心函式 | Preprocessor::loadFromMemory | dll.c L64561；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 342 | E DLL核心函式 | Preprocessor::rescaleImage | dll.c L64763；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 343 | E DLL核心函式 | Preprocessor::setDownsampledPixels | dll.c L65152；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 344 | E DLL核心函式 | PixelSegmentation::memoryUsed | dll.c L65200 命中8行；本輪重數命中8 | 一致 | 盤點複核 | 記憶體統計非行為 |
| 345 | E DLL核心函式 | SubPixelSegmentation::memoryUsed | dll.c L65731 命中4行；本輪重數命中4 | 一致 | 盤點複核 | 記憶體統計非行為 |
| 346 | E DLL核心函式 | PixelSegmentation::PixelSegmentation | dll.c L65915 命中3行；本輪重數命中3 | 一致 | 盤點複核 | SegMap建構對應 |
| 347 | E DLL核心函式 | PixelSegmentation::~PixelSegmentation | dll.c L65933 命中3行；本輪重數命中3 | 一致 | 盤點複核 | RAII對應 |
| 348 | E DLL核心函式 | PixelSegmentation::initialize | dll.c L65949；本輪重數命中14 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 349 | E DLL核心函式 | PixelSegmentation::finalize | dll.c L66015；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 350 | E DLL核心函式 | PixelSegmentation::segmentOf | dll.c L66036 命中2行；本輪重數命中2 | 一致 | 盤點複核 | id[]直查對應 |
| 351 | E DLL核心函式 | PixelSegmentation::isUsingPaletteIndices | dll.c L66047 命中4行；本輪重數命中4 | 一致 | 盤點複核 | paletteMode/paletteIndex>=0對應 |
| 352 | E DLL核心函式 | PixelSegmentation::getColorF | dll.c L66062；本輪重數命中12 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 353 | E DLL核心函式 | PixelSegmentation::getColorUc | dll.c L66127；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 354 | E DLL核心函式 | PixelSegmentation::assignPaletteIndicesFromMap | dll.c L66144 命中3行；本輪重數命中3 | 一致 | 盤點複核 | paletteIndex=i恆等賦值，generate/snap對應 |
| 355 | E DLL核心函式 | PixelSegmentation::computeColorDistance | dll.c L66169；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 356 | E DLL核心函式 | PixelSegmentation::generatePaletteFromSegments | dll.c L66269；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 357 | E DLL核心函式 | SubPixelSegmentation::SubPixelSegmentation | dll.c L66355 命中3行；本輪重數命中3 | 一致 | 盤點複核 | SegMap建構對應 |
| 358 | E DLL核心函式 | SubPixelSegmentation::getColorFRef | dll.c L66382；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 359 | E DLL核心函式 | SubPixelSegmentation::resetPaletteIndices | dll.c L66432；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 360 | E DLL核心函式 | SubPixelSegmentation::computeInteriorCost | dll.c L66463 命中11行；本輪重數命中11 | 證據不足 | 已知未修 | 見U節 |
| 361 | E DLL核心函式 | SubPixelSegmentation::computeSegmentCost | dll.c L66571；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 362 | E DLL核心函式 | SubPixelSegmentation::computeSegmentCostColorF | dll.c命中2行 | 一致 | audit20已修 | 死路徑改判（呼叫鏈全查） |
| 363 | E DLL核心函式 | SubPixelSegmentation::updateAllPixelCosts | dll.c L67440；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 364 | E DLL核心函式 | SubPixelSegmentation::dumpColors | dll.c L67582 命中2行；本輪重數命中2 | 一致 | 盤點複核 | 無呼叫者，debug |
| 365 | E DLL核心函式 | PixelSegmentation::compact | dll.c L68602；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 366 | E DLL核心函式 | SubPixelSegmentation::~SubPixelSegmentation | dll.c L68676 命中3行；本輪重數命中3 | 一致 | 盤點複核 | RAII對應 |
| 367 | E DLL核心函式 | SubPixelSegmentation::finalize | dll.c L68703；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 368 | E DLL核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCostInDirection | dll.c L68744 命中6行；本輪重數命中6 | 證據不足 | 已知未修 | 見U節 |
| 369 | E DLL核心函式 | SubPixelSegmentation::computePixelAntiAliasingSwapCost | dll.c L68809；本輪重數命中9 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 370 | E DLL核心函式 | PixelSegmentation::computeDiagonalCurvature | dll.c L68987；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 371 | E DLL核心函式 | PixelSegmentation::performDiagonalExtrusions | dll.c L69068；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 372 | E DLL核心函式 | PixelSegmentation::dump | dll.c L69435 命中7行；本輪重數命中7 | 一致 | 盤點複核 | debug輸出，產品不呼叫 |
| 373 | E DLL核心函式 | PixelSegmentation::divideAndConquer | dll.c命中3行 | 一致 | audit20已修 | 死路徑改判（呼叫鏈全查） |
| 374 | E DLL核心函式 | PixelSegmentation::applySegMods | dll.c命中3行 | 一致 | audit20已修 | 死路徑改判（呼叫鏈全查） |
| 375 | E DLL核心函式 | PixelSegmentation::renumber | dll.c L70251；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 376 | E DLL核心函式 | SubPixelSegmentation::flattenTo | dll.c L70700；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 377 | E DLL核心函式 | PixelSegmentation::writeSegmentationImage | dll.c L72982 命中4行；本輪重數命中4 | 一致 | 盤點複核 | exportSegmentation debug圖，a14閘門 |
| 378 | E DLL核心函式 | PixelSegmentation::exportSegmentation | dll.c L73090 命中3行；本輪重數命中3 | 一致 | 盤點複核 | 寫segmentation.png，a14閘門debug |
| 379 | E DLL核心函式 | PixelSegmentation::importSegmentation | dll.c命中8行 | 一致 | audit20已修 | 死路徑改判（呼叫鏈全查） |
| 380 | E DLL核心函式 | SubPixelSegmentation::initialize | dll.c L73858；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 381 | E DLL核心函式 | SubPixelSegmentation::mergeSegments | dll.c L74012；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 382 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPalette | dll.c L77661；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 383 | E DLL核心函式 | SubPixelSegmenter::SubPixelSegmenter | dll.c L78513；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 384 | E DLL核心函式 | SubPixelSegmenter::~SubPixelSegmenter | dll.c L78539；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 385 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPaletteLoop | dll.c L78567；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 386 | E DLL核心函式 | SubPixelSegmenter::initialize | dll.c L78779；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 387 | E DLL核心函式 | SubPixelSegmenter::finalize | dll.c L78805；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 388 | E DLL核心函式 | SubPixelSegmenter::mergeLoop | dll.c L78878；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 389 | E DLL核心函式 | SubPixelSegmenter::considerMerge | dll.c L79289；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 390 | E DLL核心函式 | SubPixelSegmenter::computeColorAngle | dll.c L79315；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 391 | E DLL核心函式 | SubPixelSegmenter::memoryUsed | dll.c L79321；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 392 | E DLL核心函式 | SubPixelSegmenter::clusterColors | dll.c L79327；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 393 | E DLL核心函式 | SubPixelSegmenter::exportFeatureFile | dll.c L79678；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 394 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeBeaches | dll.c L80143；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 395 | E DLL核心函式 | WeightsFinder::getHeaviestSegmentId | dll.c L80508；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 396 | E DLL核心函式 | SubPixelSegmenter::execute | dll.c L80616；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 397 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeFlaggedSegmentsFromBlurryImage | dll.c L80925；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 398 | E DLL核心函式 | SubPixelSegmenter::updateAllFeatureVectors | dll.c L82281；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 399 | E DLL核心函式 | SubPixelSegmenter::flagShadowSegments | dll.c L84051；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 400 | E DLL核心函式 | VmController::progressCallback | dll.c L86470；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 401 | E DLL核心函式 | VmController::~VmController | dll.c L86823；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 402 | E DLL核心函式 | VmController::initializeTask | dll.c L87748；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 403 | E DLL核心函式 | VmController::finalizeTask | dll.c L87763；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 404 | E DLL核心函式 | VmController::getDefaultColor | dll.c L87788；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 405 | E DLL核心函式 | VmController::getUnusedColor | dll.c L87809；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 406 | E DLL核心函式 | VmController::segmentationImagePointer | dll.c L87841；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 407 | E DLL核心函式 | VmController::paletteImageWidth | dll.c L88043；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 408 | E DLL核心函式 | VmController::paletteImageHeight | dll.c L88049；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 409 | E DLL核心函式 | VmController::imagePointer | dll.c L88055；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 410 | E DLL核心函式 | VmController::imageWidth | dll.c L88061；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 411 | E DLL核心函式 | VmController::imageHeight | dll.c L88067；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 412 | E DLL核心函式 | VmController::getPaletteColor | dll.c L88073；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 413 | E DLL核心函式 | VmController::computeNewSize | dll.c L88113；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 414 | E DLL核心函式 | VmController::shrinkImageAsNeeded | dll.c L88145；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 415 | E DLL核心函式 | VmController::maxImageSize | dll.c L88157；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 416 | E DLL核心函式 | VmController::capImageSize | dll.c L88177；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 417 | E DLL核心函式 | VmController::writeVectorFileW | dll.c L88201；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 418 | E DLL核心函式 | VmController::transparencyMode | dll.c L88338；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 419 | E DLL核心函式 | VmController::loadImageFromMemory | dll.c L88400；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 420 | E DLL核心函式 | VmController::shapeIndexAtPoint | dll.c L88454；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 421 | E DLL核心函式 | VmController::numShapes | dll.c L88492；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 422 | E DLL核心函式 | VmController::numCurves | dll.c L88498；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 423 | E DLL核心函式 | VmController::numNegativeChildren | dll.c L88546；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 424 | E DLL核心函式 | VmController::startNegativeChild | dll.c L88588；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 425 | E DLL核心函式 | VmController::getCurve | dll.c L88634；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 426 | E DLL核心函式 | VmController::getNextNegativeCurve | dll.c L88845；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 427 | E DLL核心函式 | VmController::getShapeColor | dll.c L88913；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 428 | E DLL核心函式 | VmController::getCurveColor | dll.c L88977；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 429 | E DLL核心函式 | VmController::populateSettings | dll.c L89098；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 430 | E DLL核心函式 | VmController::paletteImagePointer | dll.c L89485；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 431 | E DLL核心函式 | VmController::cancelTask | dll.c L89684；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 432 | E DLL核心函式 | VmController::clearAllTokens | dll.c L89690；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 433 | E DLL核心函式 | VmController::needsToSegment | dll.c L90446；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 434 | E DLL核心函式 | VmController::needsToPushSegmentation | dll.c L90593；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 435 | E DLL核心函式 | VmController::pushSegmentation | dll.c L90634；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 436 | E DLL核心函式 | VmController::needsToContourSmooth | dll.c L91071；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 437 | E DLL核心函式 | VmController::contourSmoothImage | dll.c L91112；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 438 | E DLL核心函式 | VmController::needsToBezierFit | dll.c L91303；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 439 | E DLL核心函式 | VmController::needsToVectorize | dll.c L91344；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 440 | E DLL核心函式 | VmController::bezierFitImage | dll.c L91375；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 441 | E DLL核心函式 | VmController::ensureFlattened | dll.c L91668；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 442 | E DLL核心函式 | VmController::setPixels | dll.c L91923；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 443 | E DLL核心函式 | VmController::setDownsampledPixels | dll.c L91935；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 444 | E DLL核心函式 | VmController::segmentImage | dll.c L91947；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 445 | E DLL核心函式 | VmController::classifyImage | dll.c L92028；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 446 | E DLL核心函式 | VmController::debug | dll.c L92146；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 447 | E DLL核心函式 | VmController::resetVmController | dll.c L92847；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 448 | E DLL核心函式 | VmController::VmController | dll.c L92981；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 449 | E DLL核心函式 | VmController::fetchPalette | dll.c L93056；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 450 | E DLL核心函式 | WeightsFinder::~WeightsFinder | dll.c L94058；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 451 | E DLL核心函式 | WeightsFinder::setUsePaletteIndicesAndColorSource | dll.c L94081；本輪重數命中7 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 452 | E DLL核心函式 | WeightsFinder::setUsePaletteIndexSource | dll.c L94098；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 453 | E DLL核心函式 | WeightsFinder::updateNeighborsFromSegmentLists | dll.c L94110；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 454 | E DLL核心函式 | WeightsFinder::getColorF | dll.c L94302；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 455 | E DLL核心函式 | WeightsFinder::paletteOrIdOfWithReplace | dll.c L94346；本輪重數命中4 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 456 | E DLL核心函式 | WeightsFinder::updateNeighbors | dll.c L94425；本輪重數命中6 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 457 | E DLL核心函式 | WeightsFinder::setupQP | dll.c L94517；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 458 | E DLL核心函式 | WeightsFinder::printStats | dll.c L95751；本輪重數命中2 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 459 | E DLL核心函式 | WeightsFinder::clear | dll.c L95947；本輪重數命中5 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 460 | E DLL核心函式 | WeightsFinder::WeightsFinder | dll.c L96012；本輪重數命中3 | 一致 | 盤點複核 | 定義行含函式名程式複核 |
| 461 | E DLL核心函式 | ParameterClassifier::~ParameterClassifier | dll.c L107505 命中2行；本輪重數命中2 | 一致 | 盤點複核 | dtor對應 |
| 462 | E DLL核心函式 | PixelSegmentation::getPixelSegment | dll.c L116700 命中6行；本輪重數命中6 | 一致 | 盤點複核 | id[]直查對應 |
| 463 | E DLL核心函式 | SubPixelSegmentation::getPixelSegment | dll.c L116739 命中3行；本輪重數命中3 | 一致 | 盤點複核 | id[]直查對應 |
| 464 | E DLL核心函式 | SubPixelSegmentation::getSubPixelSegment | dll.c L116772 命中2行；本輪重數命中2 | 一致 | 盤點複核 | id[]直查對應 |
| 465 | N engine函式 | triggerProgress() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 466 | N engine函式 | triggerProgressRatio() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 467 | N engine函式 | labDist2() | -Wall unused-function + 全文無呼叫者 | 一致 | audit20已修 | 死代碼移除（含Lab/HistEntry） |
| 468 | N engine函式 | pixelCostNorm() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 469 | N engine函式 | colorNorm() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 470 | N engine函式 | colorNormF() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 471 | N engine函式 | pixelCostNormF() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 472 | N engine函式 | medianFilter() | -Wall unused-function + 全文無呼叫者 | 一致 | audit20已修 | 死代碼移除（含Lab/HistEntry） |
| 473 | N engine函式 | histogramPeaks() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 474 | N engine函式 | classifyPaletteMode() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 475 | N engine函式 | searchPalettesInternal() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 476 | N engine函式 | findPaletteAuto() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 477 | N engine函式 | findPalette() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 478 | N engine函式 | wardMergeMetric() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 479 | N engine函式 | quadTreeSegments() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 480 | N engine函式 | diagonalExtrusions() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 481 | N engine函式 | segmentPixels() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 482 | N engine函式 | renumberComponents() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 483 | N engine函式 | subPixelMerge() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 484 | N engine函式 | snapSegsToPalette() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 485 | N engine函式 | subP() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 486 | N engine函式 | dotP() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 487 | N engine函式 | normP() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 488 | N engine函式 | buildChains() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 489 | N engine函式 | doCG() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 490 | N engine函式 | punctureDecision() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 491 | N engine函式 | gmCrumbEnergy() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 492 | N engine函式 | smoothAllChains() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 493 | N engine函式 | bezierAt() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 494 | N engine函式 | fitBezierCurveSSE() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 495 | N engine函式 | fitChain() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 496 | N engine函式 | reversedSegs() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 497 | N engine函式 | flattenSegMap() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 498 | N engine函式 | clusterSegColors() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 499 | N engine函式 | isProbablyShadowing() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 500 | N engine函式 | isProbablyNotFalsePositive() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 501 | N engine函式 | shadowRebuild() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 502 | N engine函式 | flagShadowSplit() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 503 | N engine函式 | presetParams() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 504 | N engine函式 | premultiplyImage() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 505 | N engine函式 | coreWorkImage() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 506 | N engine函式 | classifyImage() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 507 | N engine函式 | transparencyMode() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 508 | N engine函式 | flattenAlpha() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 509 | N engine函式 | cancelledNow() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 510 | N engine函式 | applyAdvancedContourSmoothness() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 511 | N engine函式 | assembleFromLabels() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 512 | N engine函式 | validImage() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 513 | N engine函式 | sanitizeSettings() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 514 | N engine函式 | findPalettes() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 515 | N engine函式 | vectorize() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 516 | N engine函式 | vectorizeFromLabels() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 517 | N engine函式 | sanitizeCoord() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 518 | N engine函式 | fixDecimal() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 519 | N engine函式 | imSizeOf() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 520 | N engine函式 | subPathSignedArea() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 521 | N engine函式 | pointInSubPath() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 522 | N engine函式 | countShapes() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 523 | N engine函式 | splitRegions() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 524 | N engine函式 | buildGroups() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 525 | N engine函式 | f2() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 526 | N engine函式 | rgb3() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 527 | N engine函式 | rgbSig() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 528 | N engine函式 | hexRgb() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 529 | N engine函式 | toSvg() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 530 | N engine函式 | toEps() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 531 | N engine函式 | toPdf() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 532 | N engine函式 | toAi() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 533 | N engine函式 | toDxf() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 534 | N engine函式 | saveTextFile() | src/engine.cpp現行存在 | 一致 | 盤點複核 |  |
| 535 | N engine函式 | applyAdvancedContourSmoothness() | src/engine.cpp | 一致 | 盤點複核 | audit19新增 |
| 536 | N engine函式 | vectorize stage2 seg覆寫區塊 | src/engine.cpp vectorize | 一致 | audit20已修 |  |
| 537 | R engine.h欄位 | uint8_t r = 0, g = 0, b = 0, a = 255; | engine.h存在 cpp引用211 | 一致 | 盤點複核 |  |
| 538 | R engine.h欄位 | bool operator==(const Color& o) const { return r == o.r && g == o.g && b == o.b && a == o. | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 539 | R engine.h欄位 | int width = 0, height = 0; | engine.h存在 cpp引用72 | 一致 | 盤點複核 |  |
| 540 | R engine.h欄位 | std::vector<Color> pixels; | engine.h存在 cpp引用36 | 一致 | 盤點複核 |  |
| 541 | R engine.h欄位 | int    typeCode = 1; | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 542 | R engine.h欄位 | bool   antiAliased = false; | engine.h存在 cpp引用35 | 一致 | 盤點複核 |  |
| 543 | R engine.h欄位 | int    noiseOrder = 0;             // Preprocessor::reduce_noise_order | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 544 | R engine.h欄位 | double costPerColor = 0.15;        // PaletteFinder::cost_per_color | engine.h存在 cpp引用14 | 一致 | 盤點複核 |  |
| 545 | R engine.h欄位 | int    segIterations = 50;         // Segmenter::max_iterations | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 546 | R engine.h欄位 | double lambdaInitial = 0.0001;     // Segmenter::lambda_initial | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 547 | R engine.h欄位 | double lambdaFinal = 0.5;          // Segmenter::lambda_final | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 548 | R engine.h欄位 | int    minPixels = 4;              // Segmenter::min_num_pixels | engine.h存在 cpp引用10 | 一致 | 盤點複核 |  |
| 549 | R engine.h欄位 | double priorStrength = 10;         // ContourSmoother::prior_strengths[1] | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 550 | R engine.h欄位 | double lengthPenalty = 0.5;        // ContourSmoother::length_penalty_weights[1] | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 551 | R engine.h欄位 | double punctureCornerThresh = 1.2; // ContourSmoother::puncture_corner_thresh | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 552 | R engine.h欄位 | double bezierStatThresh = 0.6;     // BezierFitter::stat_thresh_final | engine.h存在 cpp引用6 | 一致 | 盤點複核 |  |
| 553 | R engine.h欄位 | double priorStrengths[3] = {10, 10, 20};   // ContourSmoother::prior_strengths | engine.h存在 cpp引用6 | 一致 | 盤點複核 |  |
| 554 | R engine.h欄位 | double lengthPenalties[3] = {5, 0.5, 0.1}; // ContourSmoother::length_penalty_weights | engine.h存在 cpp引用6 | 一致 | 盤點複核 |  |
| 555 | R engine.h欄位 | bool   phaseEnabled[3] = {true, true, true}; // ContourSmoother::is_enabled（photo 僅 phase0 | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 556 | R engine.h欄位 | bool   punctureAfter[3] = {false, true, false}; // ContourSmoother::do_puncture_corners | engine.h存在 cpp引用5 | 一致 | 盤點複核 |  |
| 557 | R engine.h欄位 | double punctureFlatnessThresh = 0.2; // ContourSmoother::puncture_flatness_thresh | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 558 | R engine.h欄位 | double riseFraction = 0.4;         // Segmenter::rise_fraction | engine.h存在 cpp引用5 | 一致 | 盤點複核 |  |
| 559 | R engine.h欄位 | int    bezierMaxIterations = 20;   // BezierFitter::max_iterations（photo 10） | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 560 | R engine.h欄位 | double bezierStatInitial = 1e-8;   // BezierFitter::stat_thresh_initial | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 561 | R engine.h欄位 | double lambdaPre = 0.0001;         // Segmenter::lambda_pre（photo 0.001，確定） | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 562 | R engine.h欄位 | int    cgLineType[3] = {0,0,0};   // logo_aa 全 5，其餘 0 | engine.h存在 cpp引用2 | 一致 | 盤點複核 |  |
| 563 | R engine.h欄位 | int    cgRestart[3] = {10,100,100}; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 564 | R engine.h欄位 | int    cgMinIter[3] = {10,50,20}; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 565 | R engine.h欄位 | int    cgMaxIter[3] = {30,200,500}; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 566 | R engine.h欄位 | int    cgKnockOut[3] = {10,10,10}; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 567 | R engine.h欄位 | double cgMinEps = 1e-6; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 568 | R engine.h欄位 | double cgRelTol[3] = {1e-5,1e-5,1e-5}; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 569 | R engine.h欄位 | double cgAbsTol[3] = {1e-5,1e-5,1e-5}; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 570 | R engine.h欄位 | bool   use16HistBins = true;       // PaletteFinder::use_16_hist_bins（全 preset 1） | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 571 | R engine.h欄位 | bool   use26ConnectedPeaks = true; // PaletteFinder::use_26_connected_peaks（全 preset 1） | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 572 | R engine.h欄位 | double sizePenaltyWeight = 0;      // Segmenter::size_penalty_weight（全 preset 0） | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 573 | R engine.h欄位 | double sizePenaltyPower = 1;       // Segmenter::size_penalty_power（全 preset 1） | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 574 | R engine.h欄位 | int    numIterBtwnRenum = 1;       // Segmenter::num_iter_btwn_renum（logo_aa 5，其餘 1） | engine.h存在 cpp引用5 | 一致 | 盤點複核 |  |
| 575 | R engine.h欄位 | int    measurementTypes[3] = {0,0,0}; // ContourSmoother::measurement_types（logo_aa 1，其餘 0 | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 576 | R engine.h欄位 | int    priorTypes[3] = {3,3,3};    // ContourSmoother::prior_types（preset 全 3=Angular） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 577 | R engine.h欄位 | bool   useOverSegDiagExtr = false; // Segmenter::use_over_seg_diag_extr（logo 1，其餘 0） | engine.h存在 cpp引用2 | 一致 | 盤點複核 |  |
| 578 | R engine.h欄位 | int    filterType = 1;             // Preprocessor::filter_type（全 1；ensureFiltered 1..3 設旗 | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 579 | R engine.h欄位 | double edgeWeightScale = 42;       // EdgeImage::edge_weight_scale（全 42） | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 580 | R engine.h欄位 | double edgeWeightFloor = 0.0032;   // EdgeImage::edge_weight_floor（全 0.0032） | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 581 | R engine.h欄位 | double subPixelLambdaF = 0.1;      // SubPixelSegmenter::lambda_f（全 0.1） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 582 | R engine.h欄位 | double beachLambdaF = 1e-5;        // SubPixelSegmenter::beach_lambda_f（全 1e-5） | engine.h存在 cpp引用5 | 一致 | 盤點複核 |  |
| 583 | R engine.h欄位 | double colorClusterMargin = 0.1;   // SubPixelSegmenter::color_cluster_margin（全 0.1） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 584 | R engine.h欄位 | bool   useConnected24 = false;     // SubPixelSegmenter::use_connected_24_iteration（全 0，階段 | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 585 | R engine.h欄位 | double superPixelLambdaF = 0.01;   // SuperPixelSegmenter::lambda_f（死路徑，僅欄位） | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 586 | R engine.h欄位 | bool   superPixelUseConnected24 = false; // SuperPixelSegmenter::use_connected_24_iteratio | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 587 | R engine.h欄位 | double selfWeightEps = 0.1;        // SubPixelSegmentation::self_weight_eps（全 0.1） | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 588 | R engine.h欄位 | double selfWeightPenaltyLow = 0.01;// SubPixelSegmentation::self_weight_penalty_low（全 0.01 | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 589 | R engine.h欄位 | double selfWeightPenaltyHigh = 1;  // SubPixelSegmentation::self_weight_penalty_high（全 1） | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 590 | R engine.h欄位 | double superSelfWeightEps = 0.1;   // SuperPixels::self_weight_eps（死路徑） | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 591 | R engine.h欄位 | double superSelfWeightPenaltyLow = 0.01;  // SuperPixels::self_weight_penalty_low（死路徑） | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 592 | R engine.h欄位 | double superSelfWeightPenaltyHigh = 1;    // SuperPixels::self_weight_penalty_high（死路徑） | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 593 | R engine.h欄位 | double flowAffinityCostScale = 0.0001;    // FlowField::affinity_cost_scale（affinityLoop 無 | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 594 | R engine.h欄位 | int    optimizerTypes[3] = {0,0,0};// ContourSmoother::optimizer_type（全 0） | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 595 | R engine.h欄位 | double lengthBarrierWeight = 0.1;  // ContourSmoother::length_barrier_weight（原版無消費者） | engine.h存在 cpp引用0 | 一致 | 盤點複核 | preset/死路徑欄位保留 |
| 596 | R engine.h欄位 | double airPressureWeight = 5;      // ContourSmoother::air_pressure_weight（全 5） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 597 | R engine.h欄位 | double perturbationRange = 0.01;   // ContourSmoother::perturbation_range（logo_aa 高 0.1，消費 | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 598 | R engine.h欄位 | double antiInvMeasScale = 1.5;     // ContourSmoother::anti_inv_pot_meas_scale（全 1.5） | engine.h存在 cpp引用5 | 一致 | 盤點複核 |  |
| 599 | R engine.h欄位 | double antiInvPriorScale = 1.5;    // ContourSmoother::anti_inv_pot_prior_scale（全 1.5） | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 600 | R engine.h欄位 | bool   cgUseEpsFromStep = true;    // phase_*.cg_use_eps_from_step（全 1） | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 601 | R engine.h欄位 | int    cgQuadMaxIter = 1;          // phase_*.cg_quad_line_srch_max_iter（全 1） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 602 | R engine.h欄位 | double cgMaxEps = 0.01;            // phase_*.cg_max_eps（全 0.01） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 603 | R engine.h欄位 | double cgStepFraction = 0.1;       // phase_*.cg_step_fraction（全 0.1） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 604 | R engine.h欄位 | double cgQuadRelTol = 0.001;       // phase_*.cg_quad_line_srch_rel_tol（全 0.001） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 605 | R engine.h欄位 | double cgMaxStep = 0.3;            // phase_*.cg_max_step_size（全 0.3） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 606 | R engine.h欄位 | int    cgBlindSteps = 50;          // phase_*.cg_num_blind_steps（全 50） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 607 | R engine.h欄位 | int    cgSeeingSteps = 2;          // phase_*.cg_num_seeing_steps（全 2） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 608 | R engine.h欄位 | double cgBlindBlend = 0.5;         // phase_*.cg_blind_blend_latest（全 0.5） | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 609 | R engine.h欄位 | int    colors     = 32;   // 顏色數上限 | engine.h存在 cpp引用23 | 一致 | 盤點複核 |  |
| 610 | R engine.h欄位 | bool   autoColors = true; // cost_per_color 自動決定 | engine.h存在 cpp引用2 | 一致 | 盤點複核 |  |
| 611 | R engine.h欄位 | int    paletteMode = -1;  // diag: -1=auto(決策樹) 0=two 1=fixed 2=flexible(不固定palette,每段獨立估色 | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 612 | R engine.h欄位 | double fitTol     = 0.95; // 產品參數（audit3 已證為死欄位，stat thresh 由 preset 決定） | src/engine.h現行 | 推定偏離 | 已知未修 | 產品相容死欄位，引擎不讀 |
| 613 | R engine.h欄位 | double smooth     = 1.0;  // 已棄用相容欄位（audit5：引擎不再讀取） | src/engine.h現行 | 推定偏離 | 已知未修 | 產品相容死欄位，引擎不讀 |
| 614 | R engine.h欄位 | bool   advanced = false; | engine.h存在 cpp引用11 | 一致 | 盤點複核 |  |
| 615 | R engine.h欄位 | int    contourSmoothness = 6; | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 616 | R engine.h欄位 | bool   useContourAa = true; | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 617 | R engine.h欄位 | double cornerDeg  = 100;  // 轉角保留角度 | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 618 | R engine.h欄位 | int    minArea    = 10;  // 產品參數（原版門檻為 ep.minPixels；CLI 已改傳 ep.minPixels） | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 619 | R engine.h欄位 | bool   preprocess = true; | src/engine.h現行 | 推定偏離 | 已知未修 | 產品相容死欄位，引擎不讀 |
| 620 | R engine.h欄位 | bool   clusterColors = true; // audit6 adv_cluster_colors（setAdvClusterColors證據，消費者cluster | engine.h存在 cpp引用5 | 一致 | 盤點複核 |  |
| 621 | R engine.h欄位 | bool   shadowSplit = true; | engine.h存在 cpp引用6 | 一致 | 盤點複核 |  |
| 622 | R engine.h欄位 | std::string sourceExt; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 623 | R engine.h欄位 | int    flattenMode = 0; | engine.h存在 cpp引用6 | 一致 | 盤點複核 |  |
| 624 | R engine.h欄位 | std::vector<Color> fixedPalette; | engine.h存在 cpp引用8 | 一致 | 盤點複核 |  |
| 625 | R engine.h欄位 | EngineParams ep; | engine.h存在 cpp引用277 | 一致 | 盤點複核 |  |
| 626 | R engine.h欄位 | int shapeId = -1; int label = -1; int pixelCount = 0; }; | engine.h存在 cpp引用11 | 一致 | 盤點複核 |  |
| 627 | R engine.h欄位 | std::vector<ColorPath> paths; | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 628 | R engine.h欄位 | std::vector<Color> palette; | engine.h存在 cpp引用90 | 一致 | 盤點複核 |  |
| 629 | R engine.h欄位 | int nodeCount = 0; | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 630 | R engine.h欄位 | int regionCount = 0; | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 631 | R engine.h欄位 | std::vector<int> labels; | engine.h存在 cpp引用6 | 一致 | 盤點複核 |  |
| 632 | R engine.h欄位 | std::vector<int> pixelShapeId; | engine.h存在 cpp引用13 | 一致 | 盤點複核 |  |
| 633 | R engine.h欄位 | bool cancelled = false; | engine.h存在 cpp引用6 | 一致 | 盤點複核 |  |
| 634 | R engine.h欄位 | int k = 0; bool valid = false; | engine.h存在 cpp引用246 | 一致 | 盤點複核 |  |
| 635 | R engine.h欄位 | float score = 1e10f, rawScore = 1e10f, logCost = 0, penalty = 0; | engine.h存在 cpp引用15 | 一致 | 盤點複核 |  |
| 636 | R engine.h欄位 | std::vector<double> clusterWeights; | engine.h存在 cpp引用9 | 一致 | 盤點複核 |  |
| 637 | R engine.h欄位 | int numColors = 2; | engine.h存在 cpp引用4 | 一致 | 盤點複核 |  |
| 638 | R engine.h欄位 | int argminK = -1; | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 639 | R engine.h欄位 | bool recommendedValid = false; | engine.h存在 cpp引用2 | 一致 | 盤點複核 |  |
| 640 | R engine.h欄位 | int cakeStackMode = 2; // audit4: 持久化預設證據=2（樣本呈現1） | engine.h存在 cpp引用14 | 一致 | 盤點複核 |  |
| 641 | R engine.h欄位 | int epsCompatibilityMode = 1; | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 642 | R engine.h欄位 | int shapeStrokingMode = 1; | engine.h存在 cpp引用7 | 一致 | 盤點複核 |  |
| 643 | R engine.h欄位 | int dxfMode = 2; // audit4: 持久化預設證據=2 | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 644 | R engine.h欄位 | bool detectSharpCorners = true; | engine.h存在 cpp引用1 | 一致 | 盤點複核 |  |
| 645 | R engine.h欄位 | int curveComplexity = 6; | engine.h存在 cpp引用3 | 一致 | 盤點複核 |  |
| 646 | R engine.h欄位 | int segComplexity; | src/engine.h audit20新增 | 一致 | audit20已修 | stage2 seg欄位 |
| 647 | R engine.h欄位 | int segMinPixels; | src/engine.h audit20新增 | 一致 | audit20已修 | stage2 seg欄位 |
| 648 | R engine.h欄位 | int aaSegMode; | src/engine.h audit20新增 | 一致 | audit20已修 | stage2 seg欄位 |
| 649 | P preset參數 | Shared::is_anti_aliased | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 650 | P preset參數 | Shared::image_type_code | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 651 | P preset參數 | Preprocessor::filter_type | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 652 | P preset參數 | Preprocessor::reduce_noise_order | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 653 | P preset參數 | PaletteFinder::cost_per_color | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 654 | P preset參數 | PaletteFinder::use_16_hist_bins | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 655 | P preset參數 | PaletteFinder::use_26_connected_peaks | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 656 | P preset參數 | EdgeImage::edge_weight_scale | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 657 | P preset參數 | EdgeImage::edge_weight_floor | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 658 | P preset參數 | Segmenter::max_iterations | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 659 | P preset參數 | Segmenter::lambda_pre | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 660 | P preset參數 | Segmenter::lambda_initial | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 661 | P preset參數 | Segmenter::lambda_final | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 662 | P preset參數 | Segmenter::min_num_pixels | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 663 | P preset參數 | Segmenter::num_iter_btwn_renum | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 664 | P preset參數 | Segmenter::rise_fraction | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 665 | P preset參數 | Segmenter::size_penalty_weight | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 666 | P preset參數 | Segmenter::size_penalty_power | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 667 | P preset參數 | Segmenter::use_over_seg_diag_extr | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 668 | P preset參數 | SubPixelSegmenter::lambda_f | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 669 | P preset參數 | SubPixelSegmenter::beach_lambda_f | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 670 | P preset參數 | SubPixelSegmenter::color_cluster_margin | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 671 | P preset參數 | SubPixelSegmenter::use_connected_24_iteration | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 672 | P preset參數 | SuperPixelSegmenter::lambda_f | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 673 | P preset參數 | SuperPixelSegmenter::use_connected_24_iteration | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 674 | P preset參數 | SubPixelSegmentation::self_weight_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 675 | P preset參數 | SubPixelSegmentation::self_weight_penalty_low | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 676 | P preset參數 | SubPixelSegmentation::self_weight_penalty_high | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 677 | P preset參數 | SuperPixels::self_weight_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 678 | P preset參數 | SuperPixels::self_weight_penalty_low | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 679 | P preset參數 | SuperPixels::self_weight_penalty_high | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 680 | P preset參數 | FlowField::affinity_cost_scale | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 681 | P preset參數 | ContourSmoother::length_barrier_weight | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 682 | P preset參數 | ContourSmoother::air_pressure_weight | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 683 | P preset參數 | ContourSmoother::perturbation_range | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 684 | P preset參數 | ContourSmoother::puncture_flatness_thresh | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 685 | P preset參數 | ContourSmoother::puncture_corner_thresh | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 686 | P preset參數 | ContourSmoother::anti_inv_pot_meas_scale | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 687 | P preset參數 | ContourSmoother::anti_inv_pot_prior_scale | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 688 | P preset參數 | BezierFitter::max_iterations | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 689 | P preset參數 | BezierFitter::stat_thresh_initial | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 690 | P preset參數 | BezierFitter::stat_thresh_final | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 691 | P preset參數 | ContourSmoother::measurement_types[0] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 692 | P preset參數 | ContourSmoother::optimizer_type[0] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 693 | P preset參數 | ContourSmoother::prior_types[0] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 694 | P preset參數 | ContourSmoother::prior_strengths[0] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 695 | P preset參數 | ContourSmoother::length_penalty_weights[0] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 696 | P preset參數 | ContourSmoother::do_puncture_corners[0] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 697 | P preset參數 | ContourSmoother::is_enabled[0] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 698 | P preset參數 | ContourSmoother::phase_0.cg_line_search_type | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 699 | P preset參數 | ContourSmoother::phase_0.cg_iter_for_restart | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 700 | P preset參數 | ContourSmoother::phase_0.cg_min_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 701 | P preset參數 | ContourSmoother::phase_0.cg_max_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 702 | P preset參數 | ContourSmoother::phase_0.cg_knock_out_count_down | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 703 | P preset參數 | ContourSmoother::phase_0.cg_use_eps_from_step | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 704 | P preset參數 | ContourSmoother::phase_0.cg_quad_line_srch_max_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 705 | P preset參數 | ContourSmoother::phase_0.cg_min_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 706 | P preset參數 | ContourSmoother::phase_0.cg_max_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 707 | P preset參數 | ContourSmoother::phase_0.cg_step_fraction | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 708 | P preset參數 | ContourSmoother::phase_0.cg_rel_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 709 | P preset參數 | ContourSmoother::phase_0.cg_abs_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 710 | P preset參數 | ContourSmoother::phase_0.cg_quad_line_srch_rel_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 711 | P preset參數 | ContourSmoother::phase_0.cg_max_step_size | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 712 | P preset參數 | ContourSmoother::phase_0.cg_num_blind_steps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 713 | P preset參數 | ContourSmoother::phase_0.cg_num_seeing_steps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 714 | P preset參數 | ContourSmoother::phase_0.cg_blind_blend_latest | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 715 | P preset參數 | ContourSmoother::measurement_types[1] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 716 | P preset參數 | ContourSmoother::optimizer_type[1] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 717 | P preset參數 | ContourSmoother::prior_types[1] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 718 | P preset參數 | ContourSmoother::prior_strengths[1] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 719 | P preset參數 | ContourSmoother::length_penalty_weights[1] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 720 | P preset參數 | ContourSmoother::do_puncture_corners[1] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 721 | P preset參數 | ContourSmoother::is_enabled[1] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 722 | P preset參數 | ContourSmoother::phase_1.cg_line_search_type | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 723 | P preset參數 | ContourSmoother::phase_1.cg_iter_for_restart | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 724 | P preset參數 | ContourSmoother::phase_1.cg_min_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 725 | P preset參數 | ContourSmoother::phase_1.cg_max_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 726 | P preset參數 | ContourSmoother::phase_1.cg_knock_out_count_down | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 727 | P preset參數 | ContourSmoother::phase_1.cg_use_eps_from_step | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 728 | P preset參數 | ContourSmoother::phase_1.cg_quad_line_srch_max_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 729 | P preset參數 | ContourSmoother::phase_1.cg_min_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 730 | P preset參數 | ContourSmoother::phase_1.cg_max_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 731 | P preset參數 | ContourSmoother::phase_1.cg_step_fraction | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 732 | P preset參數 | ContourSmoother::phase_1.cg_rel_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 733 | P preset參數 | ContourSmoother::phase_1.cg_abs_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 734 | P preset參數 | ContourSmoother::phase_1.cg_quad_line_srch_rel_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 735 | P preset參數 | ContourSmoother::phase_1.cg_max_step_size | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 736 | P preset參數 | ContourSmoother::phase_1.cg_num_blind_steps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 737 | P preset參數 | ContourSmoother::phase_1.cg_num_seeing_steps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 738 | P preset參數 | ContourSmoother::phase_1.cg_blind_blend_latest | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 739 | P preset參數 | ContourSmoother::measurement_types[2] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 740 | P preset參數 | ContourSmoother::optimizer_type[2] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 741 | P preset參數 | ContourSmoother::prior_types[2] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 742 | P preset參數 | ContourSmoother::prior_strengths[2] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 743 | P preset參數 | ContourSmoother::length_penalty_weights[2] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 744 | P preset參數 | ContourSmoother::do_puncture_corners[2] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 745 | P preset參數 | ContourSmoother::is_enabled[2] | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 746 | P preset參數 | ContourSmoother::phase_2.cg_line_search_type | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 747 | P preset參數 | ContourSmoother::phase_2.cg_iter_for_restart | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 748 | P preset參數 | ContourSmoother::phase_2.cg_min_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 749 | P preset參數 | ContourSmoother::phase_2.cg_max_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 750 | P preset參數 | ContourSmoother::phase_2.cg_knock_out_count_down | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 751 | P preset參數 | ContourSmoother::phase_2.cg_use_eps_from_step | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 752 | P preset參數 | ContourSmoother::phase_2.cg_quad_line_srch_max_iter | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 753 | P preset參數 | ContourSmoother::phase_2.cg_min_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 754 | P preset參數 | ContourSmoother::phase_2.cg_max_eps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 755 | P preset參數 | ContourSmoother::phase_2.cg_step_fraction | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 756 | P preset參數 | ContourSmoother::phase_2.cg_rel_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 757 | P preset參數 | ContourSmoother::phase_2.cg_abs_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 758 | P preset參數 | ContourSmoother::phase_2.cg_quad_line_srch_rel_tol | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 759 | P preset參數 | ContourSmoother::phase_2.cg_max_step_size | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 760 | P preset參數 | ContourSmoother::phase_2.cg_num_blind_steps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 761 | P preset參數 | ContourSmoother::phase_2.cg_num_seeing_steps | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 762 | P preset參數 | ContourSmoother::phase_2.cg_blind_blend_latest | presets_raw.json 9組 vs presetParams harness | 一致 | 盤點複核 |  |
| 763 | K 數值常數 | 255.0 | engine.cpp:310 dll.c逐字命中 | 一致 | 盤點複核 | 出現20處 |
| 764 | K 數值常數 | 0.0032 | engine.cpp:329 dll.c逐字命中 | 一致 | 盤點複核 | 出現3處 |
| 765 | K 數值常數 | 1.0 | engine.cpp:332 dll.c逐字命中 | 一致 | 盤點複核 | 出現36處 |
| 766 | K 數值常數 | 3.464101615137754 | engine.cpp:354 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 767 | K 數值常數 | 0.0 | engine.cpp:355 dll.c逐字命中 | 一致 | 盤點複核 | 出現71處 |
| 768 | K 數值常數 | 0.5 | engine.cpp:384 dll.c逐字命中 | 一致 | 盤點複核 | 出現59處 |
| 769 | K 數值常數 | 0.01 | engine.cpp:386 dll.c逐字命中 | 一致 | 盤點複核 | 出現17處 |
| 770 | K 數值常數 | 0.02 | engine.cpp:386 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 771 | K 數值常數 | 1e-18 | engine.cpp:425 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 772 | K 數值常數 | 0.0001 | engine.cpp:434 dll.c逐字命中 | 一致 | 盤點複核 | 出現15處 |
| 773 | K 數值常數 | 2.0 | engine.cpp:476 dll.c逐字命中 | 一致 | 盤點複核 | 出現7處 |
| 774 | K 數值常數 | 9973.0 | engine.cpp:508 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 775 | K 數值常數 | 1e100 | engine.cpp:568 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 776 | K 數值常數 | 2.69034 | engine.cpp:692 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 777 | K 數值常數 | 1.73555 | engine.cpp:693 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 778 | K 數值常數 | 217.677 | engine.cpp:694 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 779 | K 數值常數 | 35.25 | engine.cpp:695 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 780 | K 數值常數 | 995.704 | engine.cpp:697 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 781 | K 數值常數 | 2.5 | engine.cpp:697 dll.c逐字命中 | 一致 | 盤點複核 | 出現3處 |
| 782 | K 數值常數 | 0.351533 | engine.cpp:698 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 783 | K 數值常數 | 0.938407 | engine.cpp:699 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 784 | K 數值常數 | 2.52056 | engine.cpp:699 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 785 | K 數值常數 | 0.288933 | engine.cpp:704 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 786 | K 數值常數 | 0.333629 | engine.cpp:705 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 787 | K 數值常數 | 6.5 | engine.cpp:706 dll.c逐字命中 | 一致 | 盤點複核 | 出現3處 |
| 788 | K 數值常數 | 2.2514 | engine.cpp:707 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 789 | K 數值常數 | 3.5 | engine.cpp:708 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 790 | K 數值常數 | 0.413465 | engine.cpp:708 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 791 | K 數值常數 | 2.04511 | engine.cpp:715 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 792 | K 數值常數 | 7.5 | engine.cpp:716 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 793 | K 數值常數 | 3.56775 | engine.cpp:717 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 794 | K 數值常數 | 3296.27 | engine.cpp:717 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 795 | K 數值常數 | 0.160751 | engine.cpp:718 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 796 | K 數值常數 | 5.5 | engine.cpp:721 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 797 | K 數值常數 | 8.5 | engine.cpp:722 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 798 | K 數值常數 | 0.129347 | engine.cpp:722 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 799 | K 數值常數 | 0.313304 | engine.cpp:724 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 800 | K 數值常數 | 0.136787 | engine.cpp:726 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 801 | K 數值常數 | 2004.84 | engine.cpp:728 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 802 | K 數值常數 | 1.24186 | engine.cpp:730 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 803 | K 數值常數 | 1e6 | engine.cpp:775 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 804 | K 數值常數 | 0.75 | engine.cpp:815 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 805 | K 數值常數 | 1.2 | engine.cpp:1640 dll.c逐字命中 | 一致 | 盤點複核 | 出現8處 |
| 806 | K 數值常數 | 1e-12 | engine.cpp:1714 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 807 | K 數值常數 | 0.3 | engine.cpp:1843 dll.c逐字命中 | 一致 | 盤點複核 | 出現3處 |
| 808 | K 數值常數 | 1e-6 | engine.cpp:1843 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 809 | K 數值常數 | 1e-5 | engine.cpp:1844 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 810 | K 數值常數 | 0.001 | engine.cpp:1844 dll.c逐字命中 | 一致 | 盤點複核 | 出現12處 |
| 811 | K 數值常數 | 0.1 | engine.cpp:1848 dll.c逐字命中 | 一致 | 盤點複核 | 出現16處 |
| 812 | K 數值常數 | 0.8 | engine.cpp:1943 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 813 | K 數值常數 | 1e-30 | engine.cpp:1980 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 814 | K 數值常數 | 0.611194 | engine.cpp:2005 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 815 | K 數值常數 | 0.097537 | engine.cpp:2007 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 816 | K 數值常數 | 1.42496 | engine.cpp:2008 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 817 | K 數值常數 | 0.122841 | engine.cpp:2008 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 818 | K 數值常數 | 0.445642 | engine.cpp:2008 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 819 | K 數值常數 | 0.0046405 | engine.cpp:2008 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 820 | K 數值常數 | 1.72002 | engine.cpp:2011 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 821 | K 數值常數 | 0.282594 | engine.cpp:2013 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 822 | K 數值常數 | 0.322933 | engine.cpp:2013 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 823 | K 數值常數 | 0.0286571 | engine.cpp:2014 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 824 | K 數值常數 | 0.483023 | engine.cpp:2014 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 825 | K 數值常數 | 0.00209524 | engine.cpp:2014 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 826 | K 數值常數 | 4.0 | engine.cpp:2058 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 827 | K 數值常數 | 3.0 | engine.cpp:2061 dll.c逐字命中 | 一致 | 盤點複核 | 出現6處 |
| 828 | K 數值常數 | 0.6 | engine.cpp:2611 dll.c逐字命中 | 一致 | 盤點複核 | 出現4處 |
| 829 | K 數值常數 | 0.00000001 | engine.cpp:2657 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 830 | K 數值常數 | 1.1 | engine.cpp:2849 dll.c逐字命中 | 一致 | 盤點複核 | 出現4處 |
| 831 | K 數值常數 | 0.7 | engine.cpp:2962 dll.c逐字命中 | 一致 | 盤點複核 | 出現4處 |
| 832 | K 數值常數 | 0.25 | engine.cpp:3191 dll.c逐字命中 | 一致 | 盤點複核 | 出現10處 |
| 833 | K 數值常數 | 180.0 | engine.cpp:3348 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 834 | K 數值常數 | 1e-9 | engine.cpp:3352 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 835 | K 數值常數 | 0.00402429 | engine.cpp:3680 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 836 | K 數值常數 | 0.0241458 | engine.cpp:3681 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 837 | K 數值常數 | 0.0473801 | engine.cpp:3681 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 838 | K 數值常數 | 0.0138127 | engine.cpp:3682 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 839 | K 數值常數 | 0.0102382 | engine.cpp:3682 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 840 | K 數值常數 | 1.5 | engine.cpp:3685 dll.c逐字命中 | 一致 | 盤點複核 | 出現5處 |
| 841 | K 數值常數 | 0.449972 | engine.cpp:3688 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 842 | K 數值常數 | 0.118876 | engine.cpp:3689 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 843 | K 數值常數 | 41.535 | engine.cpp:3690 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 844 | K 數值常數 | 0.0112894 | engine.cpp:3694 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 845 | K 數值常數 | 0.0491163 | engine.cpp:3699 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 846 | K 數值常數 | 0.196468 | engine.cpp:3699 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 847 | K 數值常數 | 3.57554 | engine.cpp:3705 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 848 | K 數值常數 | 0.00258463 | engine.cpp:3705 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 849 | K 數值常數 | 0.0442212 | engine.cpp:3706 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 850 | K 數值常數 | 0.694472 | engine.cpp:3708 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 851 | K 數值常數 | 3.09081 | engine.cpp:3708 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 852 | K 數值常數 | 0.00627504 | engine.cpp:3711 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 853 | K 數值常數 | 0.934367 | engine.cpp:3712 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 854 | K 數值常數 | 0.59 | engine.cpp:3955 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 855 | K 數值常數 | 0.11 | engine.cpp:3955 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 856 | K 數值常數 | 1.0213465204402346e100 | engine.cpp:3973 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 857 | K 數值常數 | 1e10 | engine.cpp:4118 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 858 | K 數值常數 | 0.2 | engine.cpp:4199 dll.c逐字命中 | 一致 | 盤點複核 | 出現10處 |
| 859 | K 數值常數 | 0.4 | engine.cpp:4202 dll.c逐字命中 | 一致 | 盤點複核 | 出現5處 |
| 860 | K 數值常數 | 0.9 | engine.cpp:4204 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 861 | K 數值常數 | 10.0 | engine.cpp:4205 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 862 | K 數值常數 | 0.15 | engine.cpp:4214 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 863 | K 數值常數 | 1e-4 | engine.cpp:4229 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 864 | K 數值常數 | 1e-8 | engine.cpp:4229 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 865 | K 數值常數 | 2e-5 | engine.cpp:4240 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 866 | K 數值常數 | 0.0039215689 | engine.cpp:4289 dll.c逐字命中 | 一致 | 盤點複核 | 出現14處 |
| 867 | K 數值常數 | 0.30 | engine.cpp:4368 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 868 | K 數值常數 | 0.0134977 | engine.cpp:4541 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 869 | K 數值常數 | 0.867741 | engine.cpp:4542 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 870 | K 數值常數 | 0.0124402 | engine.cpp:4543 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 871 | K 數值常數 | 0.984352 | engine.cpp:4544 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 872 | K 數值常數 | 0.091711 | engine.cpp:4545 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 873 | K 數值常數 | 0.00301763 | engine.cpp:4546 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 874 | K 數值常數 | 0.241446 | engine.cpp:4550 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 875 | K 數值常數 | 0.132534 | engine.cpp:4550 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 876 | K 數值常數 | 0.183605 | engine.cpp:4551 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 877 | K 數值常數 | 0.00268996 | engine.cpp:4552 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 878 | K 數值常數 | 1.19829 | engine.cpp:4552 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 879 | K 數值常數 | 0.0225216 | engine.cpp:4555 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 880 | K 數值常數 | 0.103327 | engine.cpp:4555 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 881 | K 數值常數 | 0.915114 | engine.cpp:4556 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 882 | K 數值常數 | 0.649337 | engine.cpp:4557 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 883 | K 數值常數 | 80543.5 | engine.cpp:4558 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 884 | K 數值常數 | 0.0649332 | engine.cpp:4562 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 885 | K 數值常數 | 0.0323685 | engine.cpp:4563 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 886 | K 數值常數 | 9497.5 | engine.cpp:4564 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 887 | K 數值常數 | 0.20806 | engine.cpp:4566 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 888 | K 數值常數 | 0.928628 | engine.cpp:4566 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 889 | K 數值常數 | 0.158062 | engine.cpp:4567 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 890 | K 數值常數 | 0.619184 | engine.cpp:4567 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 891 | K 數值常數 | 0.00190362 | engine.cpp:4567 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 892 | K 數值常數 | 0.00002355 | engine.cpp:4568 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 893 | K 數值常數 | 0.960049 | engine.cpp:4571 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 894 | K 數值常數 | 0.000000516 | engine.cpp:4572 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 895 | K 數值常數 | 0.380912 | engine.cpp:4573 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 896 | K 數值常數 | 0.00114401 | engine.cpp:4573 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 897 | K 數值常數 | 0.00130897 | engine.cpp:4576 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 898 | K 數值常數 | 0.0197072 | engine.cpp:4578 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 899 | K 數值常數 | 0.00291393 | engine.cpp:4579 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 900 | K 數值常數 | 0.0285461 | engine.cpp:4580 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 901 | K 數值常數 | 0.674069 | engine.cpp:4581 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 902 | K 數值常數 | 0.0238979 | engine.cpp:4581 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 903 | K 數值常數 | 0.00132773 | engine.cpp:4582 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 904 | K 數值常數 | 2.63168 | engine.cpp:4587 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 905 | K 數值常數 | 0.0540923 | engine.cpp:4587 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 906 | K 數值常數 | 0.0380126 | engine.cpp:4588 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 907 | K 數值常數 | 0.400423 | engine.cpp:4588 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 908 | K 數值常數 | 0.136656 | engine.cpp:4588 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 909 | K 數值常數 | 0.000193388 | engine.cpp:4589 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 910 | K 數值常數 | 0.00219943 | engine.cpp:4591 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 911 | K 數值常數 | 0.0923396 | engine.cpp:4592 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 912 | K 數值常數 | 0.0111265 | engine.cpp:4593 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 913 | K 數值常數 | 0.000665414 | engine.cpp:4594 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 914 | K 數值常數 | 0.0000003515 | engine.cpp:4595 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 915 | K 數值常數 | 0.111529 | engine.cpp:4602 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 916 | K 數值常數 | 0.00792502 | engine.cpp:4602 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 917 | K 數值常數 | 57.5 | engine.cpp:4603 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 918 | K 數值常數 | 0.406237 | engine.cpp:4605 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 919 | K 數值常數 | 0.0162755 | engine.cpp:4606 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 920 | K 數值常數 | 0.05 | engine.cpp:4643 dll.c逐字命中 | 一致 | 盤點複核 | 出現4處 |
| 921 | K 數值常數 | 0.45 | engine.cpp:4643 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 922 | K 數值常數 | 0.005 | engine.cpp:4645 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 923 | K 數值常數 | 11.0 | engine.cpp:4652 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 924 | K 數值常數 | 0.4816652151407306 | engine.cpp:4676 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 925 | K 數值常數 | 0.5446785951916348 | engine.cpp:5026 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 926 | K 數值常數 | 1e15 | engine.cpp:5269 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 927 | K 數值常數 | 1e9 | engine.cpp:5290 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 928 | K 數值常數 | 0.09375 | engine.cpp:5485 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 929 | K 數值常數 | 72.0 | engine.cpp:5764 dll.c逐字命中 | 一致 | 盤點複核 | 出現2處 |
| 930 | K 數值常數 | 1.25 | engine.cpp:5823 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 931 | K 數值常數 | 286.3055555555555 | engine.cpp:5835 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 932 | K 數值常數 | 148.5 | engine.cpp:5835 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 933 | K 數值常數 | 1.92798353909465 | engine.cpp:5840 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 934 | K 數值常數 | 12.7 | engine.cpp:5859 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 935 | K 數值常數 | 6.35 | engine.cpp:5859 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 936 | K 數值常數 | 3.175 | engine.cpp:5860 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 937 | K 數值常數 | 25.4 | engine.cpp:5861 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 938 | K 數值常數 | 31.75 | engine.cpp:5862 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 939 | K 數值常數 | 19.05 | engine.cpp:5863 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 940 | K 數值常數 | 63.5 | engine.cpp:5864 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 941 | K 數值常數 | 3.75 | engine.cpp:5931 | 證據不足 | 已知未修 | dll.c無逐字命中（可能exe/推導/決策樹） |
| 942 | K 數值常數 | 0.03937007874016 | engine.cpp:5933 | 一致 | 盤點複核 | 單位換算定義值(writer) |
| 943 | K 數值常數 | 0.0005 | engine.cpp:5991 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 944 | K 數值常數 | 0.002 | engine.cpp:5991 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 945 | K 數值常數 | 29.0 | engine.cpp:6010 dll.c逐字命中 | 一致 | 盤點複核 | 出現1處 |
| 946 | K 數值常數 | 1e20 | engine.cpp:6074 | 推定偏離 | 已知未修 | epsilon/哨兵防護，原版無逐字對應 |
| 947 | X 合成/ASAN/writer | FLAT 0 10,20,30,128 200,100,50,0 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 948 | X 合成/ASAN/writer | FLAT 1 132,137,142,255 255,255,255,255 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 949 | X 合成/ASAN/writer | FLAT 2 132,137,142,255 255,255,255,255 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 950 | X 合成/ASAN/writer | TM opaque=0 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 951 | X 合成/ASAN/writer | TM transp=1 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 952 | X 合成/ASAN/writer | TM semi=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 953 | X 合成/ASAN/writer | CLS .bmp type=1 q=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 954 | X 合成/ASAN/writer | CLS .png type=1 q=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 955 | X 合成/ASAN/writer | CLS .jpeg type=1 q=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 956 | X 合成/ASAN/writer | CLS .tiff type=1 q=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 957 | X 合成/ASAN/writer | CLS .jpg type=1 q=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 958 | X 合成/ASAN/writer | CLS .PNG type=1 q=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 959 | X 合成/ASAN/writer | CLS  type=1 q=2 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 960 | X 合成/ASAN/writer | EDGE 1x1 m0 adv0 paths=1 nodes=4 pal=3 svg=461 eps=364 pdf=912 ai=1866 dxf=17541 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 961 | X 合成/ASAN/writer | EDGE 1x1 m0 adv1 paths=1 nodes=2 pal=3 svg=397 eps=286 pdf=846 ai=1798 dxf=15177 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 962 | X 合成/ASAN/writer | EDGE 1x1 m1 adv0 paths=0 nodes=0 pal=3 svg=248 eps=133 pdf=743 ai=1686 dxf=14229 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 963 | X 合成/ASAN/writer | EDGE 1x1 m1 adv1 paths=0 nodes=0 pal=3 svg=248 eps=133 pdf=743 ai=1686 dxf=14229 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 964 | X 合成/ASAN/writer | EDGE 1x8 m2 adv0 paths=1 nodes=5 pal=3 svg=493 eps=403 pdf=961 ai=1900 dxf=17061 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 965 | X 合成/ASAN/writer | EDGE 1x8 m2 adv1 paths=1 nodes=3 pal=3 svg=430 eps=326 pdf=896 ai=1833 dxf=21275 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 966 | X 合成/ASAN/writer | EDGE 8x1 m2 adv0 paths=1 nodes=4 pal=3 svg=461 eps=364 pdf=928 ai=1866 dxf=16277 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 967 | X 合成/ASAN/writer | EDGE 8x1 m2 adv1 paths=1 nodes=3 pal=3 svg=430 eps=325 pdf=895 ai=1832 dxf=18305 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 968 | X 合成/ASAN/writer | EDGE 2x2 m3 adv0 paths=1 nodes=3 pal=3 svg=430 eps=326 pdf=880 ai=1833 dxf=21391 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 969 | X 合成/ASAN/writer | EDGE 2x2 m3 adv1 paths=1 nodes=2 pal=3 svg=398 eps=287 pdf=847 ai=1799 dxf=20863 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 970 | X 合成/ASAN/writer | EDGE 16x16 m4 adv0 paths=2 nodes=15 pal=2 svg=946 eps=932 pdf=1395 ai=2366 dxf=40013 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 971 | X 合成/ASAN/writer | EDGE 16x16 m4 adv1 paths=2 nodes=13 pal=2 svg=878 eps=846 pdf=1321 ai=2290 dxf=40927 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 972 | X 合成/ASAN/writer | EDGE 16x16 m5 adv0 paths=3 nodes=22 pal=3 svg=1290 eps=965 pdf=1850 ai=2382 dxf=22209 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 973 | X 合成/ASAN/writer | EDGE 16x16 m5 adv1 paths=3 nodes=20 pal=3 svg=1216 eps=1194 pdf=1775 ai=2560 dxf=24461 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 974 | X 合成/ASAN/writer | EDGE 32x32 m6 adv0 paths=2 nodes=20 pal=2 svg=1165 eps=1167 pdf=1629 ai=2564 dxf=36911 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 975 | X 合成/ASAN/writer | EDGE 32x32 m6 adv1 paths=2 nodes=20 pal=2 svg=1160 eps=1151 pdf=1613 ai=2548 dxf=47495 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 976 | X 合成/ASAN/writer | EDGE 7x5 m7 adv0 paths=1 nodes=5 pal=3 svg=493 eps=403 pdf=969 ai=1900 dxf=15797 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 977 | X 合成/ASAN/writer | EDGE 7x5 m7 adv1 paths=2 nodes=8 pal=3 svg=678 eps=599 pdf=1132 ai=2050 dxf=30451 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 978 | X 合成/ASAN/writer | INVALID paths=2 nodes=6 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 979 | X 合成/ASAN/writer | BADIMG paths=0 nodes=0 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 980 | X 合成/ASAN/writer | FP mode=1 num=2 argmin=-1 | ASAN/UBSAN harness exit0 | 一致 | 盤點複核 |  |
| 981 | X 合成/ASAN/writer | PDF xref偏移逐物件正確 | out.pdf startxref=14480=實際xref位置，8物件偏移全對 | 一致 | 盤點複核 |  |
| 982 | X 合成/ASAN/writer | SVG/EPS/PDF/AI/DXF五格式Transparency輸出非空 | CLI實跑 14115/16042/14745/16014/410253 bytes | 一致 | 盤點複核 |  |
| 983 | X 合成/ASAN/writer | DXF預設mode2體積410KB | 實測 | 推定偏離 | 已知未修 |  |
| 984 | X 合成/ASAN/writer | progress Without出現-99% | task3 module4空槽frac=-1→pct=-99，B13/B24原版公式；非AA cluster近似路徑觸發 | 一致 | 盤點複核 |  |
| 985 | X 合成/ASAN/writer | progress表173筆 | 實測 | 一致 | 盤點複核 |  |
| 986 | X 合成/ASAN/writer | -Wall -Wextra零警告（死代碼移除後） | 實測 | 一致 | 盤點複核 |  |
| 987 | T Samples | Small節點133 vs官方引用128/SVG段96 | CLI -O2實跑+官方SVG計數 | 推定偏離 | 已知未修 | basic不變 |
| 988 | T Samples | Small顏色2路徑8與官方同 | SVG解析 | 一致 | 盤點複核 | fill集合逐值同 |
| 989 | T Samples | Small subpath與官方同 | SVG解析 | 一致 | 盤點複核 | 15/22/14/15 |
| 990 | T Samples | Blending節點397 vs官方引用381/SVG段334 | CLI -O2實跑+官方SVG計數 | 推定偏離 | 已知未修 | basic不變 |
| 991 | T Samples | Blending顏色6路徑13與官方同 | SVG解析 | 一致 | 盤點複核 | fill集合逐值同 |
| 992 | T Samples | Blending subpath與官方同 | SVG解析 | 一致 | 盤點複核 | 15/22/14/15 |
| 993 | T Samples | Transparency節點320 vs官方引用253/SVG段223 | CLI -O2實跑+官方SVG計數 | 推定偏離 | 已知未修 | basic不變 |
| 994 | T Samples | Transparency顏色4路徑6與官方同 | SVG解析 | 一致 | 盤點複核 | fill集合逐值同 |
| 995 | T Samples | Transparency subpath與官方同 | SVG解析 | 一致 | 盤點複核 | 15/22/14/15 |
| 996 | T Samples | Without節點245 vs官方引用280/SVG段248 | CLI -O2實跑+官方SVG計數 | 推定偏離 | 已知未修 | basic不變 |
| 997 | T Samples | Without顏色2路徑8與官方同 | SVG解析 | 一致 | 盤點複核 | fill集合逐值同 |
| 998 | T Samples | Without subpath與官方同 | SVG解析 | 一致 | 盤點複核 | 15/22/14/15 |
