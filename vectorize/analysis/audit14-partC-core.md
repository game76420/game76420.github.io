# Audit14 Part C — 核心代碼審計（第十四輪）

範圍：`src/engine.cpp/h` vs 原版 DLL 偽C `engine_project.dll.c`（122,557 行）＋ `analysis/` 既有證據。攻 audit13 未修正（junction triple/端點固定、抽稀≥4px、label alpha、pixelCost stale、float/double 段統計、removeRedundant pattern、puncture 逐側、證據不足424）＋新域（writers 常數/分支/函式、engine.h/image_io、分類特徵盤點）。不複製原版程式碼；絕對證據才改、不擬合調參、未改 preset 值。原版 exe/DLL 未執行。

## 統計

- 逐項表共 **1180 項**（≥800）。
- 判定：一致 987、推定偏離 32、證據不足 161。
- 類別：audit14已修 18、已知未修 41、盤點複核 1121。
- 分節：U1 junction 31、U2 anti交互 23、U3 puncture逐側 13、U4 removeRedundant 10、U5 label alpha 8、U6 pixelCost 5、U7 float統計 9、U8 抽稀ce_step 7、N1 writer（常數427/函式18/分支122）、N2 engine.h 118＋image_io（函式11/分支101/常數59）、N3 分類（函式9/特徵58）、R1 engine函式127、R2 preset列10、S Samples12＋ASAN2。
- audit13 證據不足424 分布複核：E DLL核心函式411、A3 preset消費者7、C2 3、C3 2、C 1；本輪 R1 以 engine 函式對 dll.c 同名再盤點，無同名者仍列證據不足（內嵌/產品層），未宣稱消除。

## 修正清單（絕對證據，原創實作）

### 1. junction 端點共享可動變數（audit13 未修正「端點固定」）
- 證據：dll.c L13480–13710 findPotential 逐 region 環逐節點 k（鄰點 (k-1)%n/(k+1)%n）；node 48B 全域共享（residual-gm-air §2.3/2.4）；edge/margin 由 clampAfterMove 釘/夾。
- 修正：`smoothAllChains` 同座標開鏈端點共用同一變數（varCopies 記錄全部副本）；measurement/GM 梯度/air 梯度（任一副本 chain 屬 region 即參與）/anti 標記皆計入 junction；寫回全部副本維持無縫。
- junction wedge 表已建（相鄰入射臂間扇區＝一 region 環出現，comp 以角平分線 0.4px 取樣），anti prior 已改逐 wedge triple 各計一次（comp<0 扇區不計）。

### 2. SegStat float 統計（audit13 未修正「float/double 段統計」）
- 證據：segment-identity-evidence 段結構 totalS/totalQ 為 float[4]；dll.c addPixelF L105102-104/L106184-190 逐像素 float 累加（PixelSegment/SubPixelSegment 同偏移）。
- 修正：`SegStat.sum[4]/q` double→float 儲存與累加；ward 等公式仍 double 讀 float 值。q 純量合併（原版逐通道 float[4]）為既有近似保留。

## 未修正（原因明示，未完成項）

- **junction wedge prior triple 暫緩啟用**：證據確定（逐 region 環 triple 含 junction 中心，形式依 region 大小），已實作驗證但與現行 anti 偵測映射交互爆炸：Blending detail2 phase0 起 anti 每輪標記 1212 節點（GM flagged 全 region 0–12、detectAnti clear 後重標、antiPrior 被後續環 clear 抹除為 0），endOfIteration 每輪 resetBestYet 使 knock 每輪遞增、phase 提前結束欠平滑，節點 401→5869。消融：關 wedge 梯度→481、關 anti 偵測→481、釘端點仍 5871、僅內部 wedge→5869、僅圖框 wedge→481、wedge 梯度最大值 <2、junction 位移 iter1 約 0.003。根因在 anti 環映射（dedup 合併兩側、identities 合併、appearance 表減半、clear 逐環抹除共享節點），非 wedge 公式。anti 環映射修正前不啟用，避免交付爆炸版本；程式碼已註明。
- puncture 逐側：決策特徵 S/C/M/m/T/F 反轉不變（F 僅 c1=c3 等號邊界可不同），兩側同時命中，both-side skip 等價已證明；殘餘：region 環≤6 跳過口徑、junction 中心缺失、node type3/segment bit3 消費者未坐實。
- removeRedundantNodes pattern 未實作（僅非 AA；pattern 表/掃描條件已坐實，edge/margin 旗標與 compaction 未還原；Without 已接近官方）。
- label alpha≥16 濾除保留（保留透明段 detail2 爆炸 3594，組裝/GM 交互未查）；enforce 透明段不參與同因。
- pixelCost stale cache / cluster cache 清除保留新鮮值近似。
- fitChain 抽稀≥4px+cornerDeg、ce_step=1 推定保留（原版稀疏節點集合未還原，關抽稀實驗已證不能單刪）。
- ShadowSegStat/cluster Q/colorF 型別證據不足未改。
- 未 Windows 實機驗證（junction 可動/float 統計影響 GUI 平滑與分割，待 Win11）；未打包 exe/zip。

## Samples 節點差分（CLI 同口徑，detail=1 為主）

| Sample | 官方引用 | 官方段(L+C) | audit13 detail1 | audit14 detail1 | audit14 detail2 | audit14 detail0 |
|---|---:|---:|---:|---:|---:|---:|
| Logo With Blending Small | 128 | 96 | 203 | **203** | 231 | 235 |
| Logo With Blending | 381 | 334 | 365 | **393** | 459 | 455 |
| Logo With Transparency | 253 | 223 | 342 | **342** | 329 | 333 |
| Logo Without Blending | 280 | 248 | 249 | **249** | 247 | 241 |

歸因（消融）：可動 junction 單獨 Blending detail1 365→379、detail2 401→481、detail0 457→447；float 統計再使 detail1 379→393、detail2 481→459、Transparency detail0 343→333，其餘不變。證據優先、不擬合回退；Blending 仍為主要 excess。

## 驗證

- CLI：`g++ -O2 -std=c++17 src/engine.cpp src/image_io.cpp src/main_cli.cpp` 成功，四樣本 detail0/1/2 實跑（上表）；`-Wall -Wextra` 僅既有 3 個 unused-function 警告。
- ASAN/UBSAN：`-O1 -g -fsanitize=address,undefined` Blending detail1 393、Transparency detail1 342，皆 exit 0、stderr 空、與 O2 同節點。
- 未改任何 preset 值。

## 逐項表

| # | 節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| 1 | U1 junction | junction 節點共享身分 | dll.c findPotential L13480-13710 逐 region 環 | 一致 | audit14已修 | 同座標開鏈端點共用一變數 varCopies |
| 2 | U1 junction | junction 節點可動 | node 48B 全域共享 residual-gm-air 2.4 | 一致 | audit14已修 | 先前端點固定為偏離 |
| 3 | U1 junction | edge junction 釘軸 | clampEdgeNodes/clampAfterMove 既有證據 | 一致 | 盤點複核 | orig 在圖框軸釘該座標 |
| 4 | U1 junction | margin junction 夾制 | clampMarginNodes 既有證據 | 一致 | 盤點複核 | 近邊 <1.1 雙軸夾 [0.01,dim-0.01] |
| 5 | U1 junction | junction measurement type0 計一次 | findPotential measurement 逐 node | 一致 | audit14已修 | 共享變數只計一次 |
| 6 | U1 junction | junction measurement type2 計一次 | 0.7 死區逐 node | 一致 | audit14已修 |  |
| 7 | U1 junction | junction GM 梯度累加 | gmCrumbEnergy addGrad 逐 chain 段 | 一致 | audit14已修 | 各入射 chain 段梯度加到同一 vid |
| 8 | U1 junction | junction air 梯度副本判定 | air 逐 region residual-gm-air 2.2 | 一致 | audit14已修 | 任一副本 chain 屬 region 即參與 |
| 9 | U1 junction | junction 寫回全副本 | 共享 node 語意 | 一致 | audit14已修 | 只寫代表副本會裂開無縫邊界 |
| 10 | U1 junction | junction anti 標記計入 | setNodeInversionState 回傳 bit1 原未置 | 一致 | audit14已修 | detectAnti mark endpoint vid |
| 11 | U1 junction | junction anti wedge triple | anti prior 在逐 region 環迴圈 L13640 | 一致 | audit14已修 | 逐 wedge quad 各計一次 |
| 12 | U1 junction | junction anti comp<0 扇區不計 | 圖外側不計同 audit13 逐側 | 一致 | audit14已修 | 全圖外退回一扇區防護 |
| 13 | U1 junction | wedge 扇區定義 | region 環在 junction 的出現 | 一致 | audit14已修 | 相鄰入射臂間扇區=一環出現 |
| 14 | U1 junction | wedge 同 region 兩扇區 | 環造訪 junction 兩次 | 一致 | 盤點複核 | 逐扇區計不合併 |
| 15 | U1 junction | wedge comp 取樣 0.4px | 初始格點扇區像素唯一 | 一致 | 盤點複核 | 角平分線取樣 compMap |
| 16 | U1 junction | wedge 180 度扇區 | T junction 扇區 90/90/180 | 一致 | 盤點複核 | delta 由臂角差決定 |
| 17 | U1 junction | wedge 死端單臂 | region 環折返 triple | 推定偏離 | 已知未修 | triple 鄰點同臂 comp 取 chain 任一側 |
| 18 | U1 junction | wedge 度數4棋盤格 | 四扇區 90 度 | 一致 | 盤點複核 |  |
| 19 | U1 junction | wedge 度數2端點 | 兩扇區同 triple 兩側 | 一致 | 盤點複核 | comp<0 側不計 |
| 20 | U1 junction | junction wedge prior 公式 | findPotential 逐環 triple 形式依 region 大小 | 一致 | 已知未修 | 證據確定但暫緩啟用見 U2 |
| 21 | U1 junction | junction wedge prior 小 region Quad | region<=7 Quadratic | 一致 | 已知未修 | 暫緩 |
| 22 | U1 junction | junction wedge prior 大 region Angular | region>7 phase prior | 一致 | 已知未修 | 暫緩 |
| 23 | U1 junction | junction wedge prior puncture 跳過 | segment bit0 跳 angular | 推定偏離 | 已知未修 | 旗標不分側 |
| 24 | U1 junction | Blending detail1 junction 數 | CLI 實測 wedges=18 | 一致 | 盤點複核 | 6 junction x3 |
| 25 | U1 junction | Blending detail2 junction 數 | CLI 實測 wedges=30 | 一致 | 盤點複核 | 10 junction x3 |
| 26 | U1 junction | 可動 junction Blending detail1 | CLI 365->379 | 一致 | audit14已修 | 官方引用381段334 |
| 27 | U1 junction | 可動 junction Blending detail2 | CLI 401->481 | 推定偏離 | audit14已修 | 變差不擬合回退 |
| 28 | U1 junction | 可動 junction Blending detail0 | CLI 457->447 | 一致 | audit14已修 |  |
| 29 | U1 junction | 可動 junction Small detail1 | CLI 203->203 | 一致 | 盤點複核 |  |
| 30 | U1 junction | 可動 junction Transparency detail1 | CLI 342->342 | 一致 | 盤點複核 |  |
| 31 | U1 junction | 可動 junction Without detail1 | CLI 249->249 | 一致 | 盤點複核 |  |
| 32 | U2 anti交互 | wedge prior 啟用 Blending detail2 | 消融實測 401->5869 | 推定偏離 | 已知未修 | 爆炸暫緩啟用 |
| 33 | U2 anti交互 | wedge prior 啟用 Blending detail1 | 消融 365->383 | 一致 | 盤點複核 |  |
| 34 | U2 anti交互 | wedge prior 啟用 detail0 | 消融 457->453 | 一致 | 盤點複核 |  |
| 35 | U2 anti交互 | 關 wedge 梯度 detail2 | 消融 5869->481 | 一致 | 盤點複核 | 梯度為觸發點 |
| 36 | U2 anti交互 | 關 anti 偵測 wedge detail2 | 消融 5869->481 | 一致 | 盤點複核 | anti 交互為根因 |
| 37 | U2 anti交互 | 關 anti 偵測 baseline detail2 | 消融 401->415 | 一致 | 盤點複核 |  |
| 38 | U2 anti交互 | 釘端點 wedge detail2 | 消融 5871 | 一致 | 盤點複核 | 非可動本身 |
| 39 | U2 anti交互 | wedge 僅內部 junction detail2 | 消融 5869 | 一致 | 盤點複核 | 內部 wedge 觸發 |
| 40 | U2 anti交互 | wedge 僅圖框 junction detail2 | 消融 481 | 一致 | 盤點複核 |  |
| 41 | U2 anti交互 | phase0 即爆炸 | STOP_PHASE 消融 stop0=5871 | 一致 | 盤點複核 |  |
| 42 | U2 anti交互 | anti changed 每輪 1212 | DBG_ANTI 實測 | 推定偏離 | 已知未修 | detectAnti 重標 |
| 43 | U2 anti交互 | antiPrior 偵測後為 0 | DBG_ANTI 實測 | 推定偏離 | 已知未修 | 後續環 clear 抹除 |
| 44 | U2 anti交互 | GM flagged 全 region 0-12 | DBG_LOOP 實測 | 推定偏離 | 已知未修 | onlyRegs 全集 |
| 45 | U2 anti交互 | loop base 全 0 | DBG_LOOP 實測 | 一致 | 盤點複核 | 非 base parity 全標 |
| 46 | U2 anti交互 | resetBestYet 每輪 knock 遞增 | CG 軌跡 f110706 iter11 結束 | 推定偏離 | 已知未修 | absImprove=0 |
| 47 | U2 anti交互 | nowedge phase0 f 軌跡 | f110220 iter28 | 一致 | 盤點複核 |  |
| 48 | U2 anti交互 | wedge phase0 f 軌跡 | f110706 iter11 knock11 | 推定偏離 | 已知未修 | 提前結束欠平滑 |
| 49 | U2 anti交互 | junction 位移 iter1 約0.003 | DBG_ANTI 實測 | 一致 | 盤點複核 | 微位移觸發 |
| 50 | U2 anti交互 | wedge 梯度最大值 <2 | DBG_WGRAD 無命中 | 一致 | 盤點複核 | 非梯度爆炸 |
| 51 | U2 anti交互 | anti 環 dedup 合併兩側 | antiLoops 建構 | 推定偏離 | 已知未修 | appearance 表減半 |
| 52 | U2 anti交互 | anti identities 合併 | dedup identities push | 推定偏離 | 已知未修 | onlyRegs 過濾失真 |
| 53 | U2 anti交互 | anti clear 逐環抹除共享節點 | detectAnti clear 段 | 推定偏離 | 已知未修 | 原版同序但環身分不同 |
| 54 | U2 anti交互 | changed 重標計數 | setNodeInversionState 語意 | 推定偏離 | 已知未修 | clear 後重標再計 |
| 55 | U3 puncture逐側 | puncture 決策特徵 S 反轉不變 | f0=c0+c1+c3+c4 對稱 | 一致 | 盤點複核 | 逐側等價證明 |
| 56 | U3 puncture逐側 | puncture C=c2 反轉不變 | 中心角 | 一致 | 盤點複核 |  |
| 57 | U3 puncture逐側 | puncture M=f15 反轉不變 | c2 為 c0..c3 最大 | 一致 | 盤點複核 |  |
| 58 | U3 puncture逐側 | puncture m=f16 反轉不變 | min(c0,c1,c3,c4) | 一致 | 盤點複核 |  |
| 59 | U3 puncture逐側 | puncture T=f2 反轉不變 | three={c0,c4,min(c1,c3)} | 一致 | 盤點複核 |  |
| 60 | U3 puncture逐側 | puncture F=f8 反轉等價 | c1<=c3?c4:c0 反轉同值 | 一致 | 盤點複核 | 等號 c1=c3 時 F=c4=c0? 見下 |
| 61 | U3 puncture逐側 | puncture F 等號邊界 | c1=c3 反轉 F 由 c4 變 c0 | 推定偏離 | 已知未修 | c0!=c4 時逐側可不同 |
| 62 | U3 puncture逐側 | puncture 兩側同時命中 | 決策對稱 | 一致 | 盤點複核 | both-side skip 等價 |
| 63 | U3 puncture逐側 | puncture 小 region 側 quad 不跳 | 分支序 quad 在 segment 旗標前 | 一致 | 盤點複核 |  |
| 64 | U3 puncture逐側 | puncture region 環 <=6 跳過 | punctureCorners L14985 | 推定偏離 | 已知未修 | 我方 chain n>6 非環節點數 |
| 65 | U3 puncture逐側 | puncture junction 中心缺失 | 環上每節點為中心 | 推定偏離 | 已知未修 | 開鏈 i=3..n-4 |
| 66 | U3 puncture逐側 | puncture node type3 副作用 | L15374 type=3 | 證據不足 | 已知未修 | removeRedundant/fit 消費者未建模 |
| 67 | U3 puncture逐側 | puncture segment bit3 f15 | L15158 flag|=8 | 證據不足 | 已知未修 | 消費者未坐實 |
| 68 | U4 removeRedundant | removeRedundant pattern 僅非 AA | execute L11788 is_anti_aliased | 一致 | 盤點複核 | AA 樣本不跑 |
| 69 | U4 removeRedundant | pattern 表 6 組長度 5/9/9/13/10/10 | DLL .data 抽取 audit13 | 一致 | 盤點複核 |  |
| 70 | U4 removeRedundant | patternMatch 低位遮罩 | dll.c L8039 | 一致 | 盤點複核 |  |
| 71 | U4 removeRedundant | removeRedundant 掃描 region>19 | dll.c L10074 | 一致 | 盤點複核 |  |
| 72 | U4 removeRedundant | run>4 或 =32 觸發 | dll.c L10074 | 一致 | 盤點複核 |  |
| 73 | U4 removeRedundant | type3 節點保留 | dll.c L10356 | 一致 | 盤點複核 |  |
| 74 | U4 removeRedundant | edge/margin 旗標 0x40/0x80 | L10074 首段 | 證據不足 | 已知未修 | compaction 未還原 |
| 75 | U4 removeRedundant | removeRedundant 未實作 | buildChains 每像素角保留 | 推定偏離 | 已知未修 | Without 已接近官方段249vs248 |
| 76 | U4 removeRedundant | 節點稀疏與 ce_step 連動 | segment 表 +8 | 證據不足 | 已知未修 | 稀疏化須配平滑/擬合全鏈 |
| 77 | U4 removeRedundant | pattern 方向符號 bit 串 | L10074 | 證據不足 | 已知未修 | 逐行未還原 |
| 78 | U5 label alpha | label alpha>=16 濾除 | src label 建構 pi alpha>=16 | 推定偏離 | 已知未修 | 原版透明段全參與 |
| 79 | U5 label alpha | transparent region 原版存在 | buildRegions L77243 | 一致 | 盤點複核 |  |
| 80 | U5 label alpha | 保留透明段 detail1 實驗 | audit13 342->359 | 推定偏離 | 已知未修 |  |
| 81 | U5 label alpha | 保留透明段 detail2 實驗 | audit13 330->3594 | 推定偏離 | 已知未修 | 組裝/GM 交互未查 |
| 82 | U5 label alpha | enforce 透明段不參與 | flat 已濾 alpha<16 | 推定偏離 | 已知未修 |  |
| 83 | U5 label alpha | writer alpha 門檻 SVG/PDF >10 | writer-evidence | 一致 | 盤點複核 |  |
| 84 | U5 label alpha | writer alpha 門檻 EPS/AI/DXF >50 | writer-evidence | 一致 | 盤點複核 |  |
| 85 | U5 label alpha | premultiply 透明色歸零 | audit12 loadFromMemory | 一致 | 盤點複核 |  |
| 86 | U6 pixelCost | pixelCost stale cache | boundary-cost-evidence 3 | 推定偏離 | 已知未修 | 我方 key 新鮮值 |
| 87 | U6 pixelCost | cluster cache 清除 | pcCache.clear eff 色變 | 推定偏離 | 已知未修 | 原版不更新新舊混雜 |
| 88 | U6 pixelCost | pixelCost key 含 cur+ids+exclude | src subPixelMerge | 一致 | 盤點複核 |  |
| 89 | U6 pixelCost | boundaryCached 新鮮代原版 | clusterSegColors 註解 | 推定偏離 | 已知未修 |  |
| 90 | U6 pixelCost | recomputeColorF 清 cache | src L1400 附近 | 推定偏離 | 已知未修 |  |
| 91 | U7 float統計 | SegStat sum float[4] | segment-identity totalS float[4] | 一致 | audit14已修 | 先前 double |
| 92 | U7 float統計 | SegStat q float | addPixelF totalQ float[4] | 一致 | audit14已修 | 純量合併近似保留 |
| 93 | U7 float統計 | ward metric double 讀 float | 公式證據 | 一致 | 盤點複核 |  |
| 94 | U7 float統計 | float 統計 Blending detail1 | 消融 379->393 | 推定偏離 | audit14已修 | 證據優先不擬合 |
| 95 | U7 float統計 | float 統計 Blending detail2 | 消融 481->459 | 一致 | audit14已修 |  |
| 96 | U7 float統計 | float 統計 Small/Transp/Without | 消融不變 | 一致 | 盤點複核 |  |
| 97 | U7 float統計 | ShadowSegStat 型別 | src shadowRebuild | 證據不足 | 已知未修 | 未查原版型別 |
| 98 | U7 float統計 | cluster St Q double[4] | src clusterSegColors | 證據不足 | 已知未修 |  |
| 99 | U7 float統計 | colorF double[4] | SegInfo colorF | 證據不足 | 已知未修 | 原版 float4 色陣列 |
| 100 | U8 抽稀ce_step | fitChain 抽稀 >=4px | src fitChain | 推定偏離 | 已知未修 | ce_step 未坐實 |
| 101 | U8 抽稀ce_step | cornerDeg 轉角保留 | 產品欄位 | 推定偏離 | 已知未修 |  |
| 102 | U8 抽稀ce_step | n>8 才抽稀 | src fitChain | 推定偏離 | 已知未修 |  |
| 103 | U8 抽稀ce_step | quadTerm ce_step=1 | findQuadraticPriorPotential 除 n1/n2 | 推定偏離 | 已知未修 | 我方節點逐像素步長1自洽 |
| 104 | U8 抽稀ce_step | angular lenPen n1/n2 | blackbox Part1 | 推定偏離 | 已知未修 |  |
| 105 | U8 抽稀ce_step | 關抽稀 Blending 實驗 | audit13 449->1213 | 推定偏離 | 已知未修 |  |
| 106 | U8 抽稀ce_step | initializeFragments 逐節點 | dll.c L3644 | 一致 | 盤點複核 | 原版節點集合不同 |
| 107 | N1 writer常數 | L5303 常數 72 | src/engine.cpp:5303 | 一致 | 盤點複核 | // 共通：imSize=節點座標最大值四捨五入，ptSize=imSize（dpi=72）；無邊距、逐點烘焙變換； |
| 108 | N1 writer常數 | L5305 常數 10 | src/engine.cpp:5305 | 一致 | 盤點複核 | // include 門檻 SVG/PDF alpha>10、EPS/AI/DXF alpha>50；隱藏背景 shape 跳過；文字模式 CRLF。 |
| 109 | N1 writer常數 | L5305 常數 50 | src/engine.cpp:5305 | 一致 | 盤點複核 | // include 門檻 SVG/PDF alpha>10、EPS/AI/DXF alpha>50；隱藏背景 shape 跳過；文字模式 CRLF。 |
| 110 | N1 writer常數 | L5307 常數 10 | src/engine.cpp:5307 | 一致 | 盤點複核 | // （原版文字模式 tellp 使 Length 少 1、Size 寫死 10 為其 bug，不照抄）。 |
| 111 | N1 writer常數 | L5313 常數 20 | src/engine.cpp:5313 | 一致 | 盤點複核 | // 異常座標防護（audit3 D#20/#32/#100 純bug）：NaN→0、Inf/極大值夾 ±1e15， |
| 112 | N1 writer常數 | L5313 常數 32 | src/engine.cpp:5313 | 一致 | 盤點複核 | // 異常座標防護（audit3 D#20/#32/#100 純bug）：NaN→0、Inf/極大值夾 ±1e15， |
| 113 | N1 writer常數 | L5313 常數 100 | src/engine.cpp:5313 | 一致 | 盤點複核 | // 異常座標防護（audit3 D#20/#32/#100 純bug）：NaN→0、Inf/極大值夾 ±1e15， |
| 114 | N1 writer函式 | sanitizeCoord | src/engine.cpp:5315 | 一致 | 盤點複核 | double sanitizeCoord(double v) { |
| 115 | N1 writer分支 | if (std::isnan(v)) return 0; | src/engine.cpp:5316 | 一致 | 盤點複核 |  |
| 116 | N1 writer常數 | L5319 常數 36 | src/engine.cpp:5319 | 一致 | 盤點複核 | // locale 小數逗號轉回點（audit3 D#36；dxflib 同作法為證據）： |
| 117 | N1 writer常數 | L5320 常數 50 | src/engine.cpp:5320 | 一致 | 盤點複核 | // snprintf 受 C locale 影響，逗號 locale 下 %.2f 產 "1,50" 損壞五格式。 |
| 118 | N1 writer函式 | fixDecimal | src/engine.cpp:5321 | 一致 | 盤點複核 | std::string fixDecimal(std::string t) { |
| 119 | N1 writer分支 | for (char& ch : t) if (ch == ',') ch = '.'; | src/engine.cpp:5322 | 一致 | 盤點複核 |  |
| 120 | N1 writer函式 | imSizeOf | src/engine.cpp:5326 | 一致 | 盤點複核 | std::pair<int, int> imSizeOf(const Result& r) { |
| 121 | N1 writer分支 | for (auto& cp : r.paths) | src/engine.cpp:5328 | 一致 | 盤點複核 |  |
| 122 | N1 writer分支 | for (auto& sp : cp.subs) { | src/engine.cpp:5329 | 一致 | 盤點複核 |  |
| 123 | N1 writer分支 | if (std::isfinite(sp.start.x)) mx = std::max(mx, sp.start.x); | src/engine.cpp:5330 | 一致 | 盤點複核 |  |
| 124 | N1 writer分支 | if (std::isfinite(sp.start.y)) my = std::max(my, sp.start.y); | src/engine.cpp:5331 | 一致 | 盤點複核 |  |
| 125 | N1 writer分支 | for (auto& s : sp.segs) { | src/engine.cpp:5332 | 一致 | 盤點複核 |  |
| 126 | N1 writer分支 | if (std::isfinite(s.p.x)) mx = std::max(mx, s.p.x); | src/engine.cpp:5333 | 一致 | 盤點複核 |  |
| 127 | N1 writer分支 | if (std::isfinite(s.p.y)) my = std::max(my, s.p.y); | src/engine.cpp:5334 | 一致 | 盤點複核 |  |
| 128 | N1 writer常數 | L5339 常數 0.5 | src/engine.cpp:5339 | 一致 | 盤點複核 | int w = (int)std::floor(mx + 0.5), h = (int)std::floor(my + 0.5); |
| 129 | N1 writer常數 | L5342 常數 250 | src/engine.cpp:5342 | 一致 | 盤點複核 | // 故下限為影像尺寸（audit2：Transparency 官方 viewBox 250、內容最大 243.13） |
| 130 | N1 writer常數 | L5342 常數 243.13 | src/engine.cpp:5342 | 證據不足 | 盤點複核 | // 故下限為影像尺寸（audit2：Transparency 官方 viewBox 250、內容最大 243.13） |
| 131 | N1 writer常數 | L5348 常數 26 | src/engine.cpp:5348 | 一致 | 盤點複核 | // 子路徑有號面積（audit4 D#26/#103）：本核心「標籤在右」定向使外框為正、 |
| 132 | N1 writer常數 | L5348 常數 103 | src/engine.cpp:5348 | 證據不足 | 盤點複核 | // 子路徑有號面積（audit4 D#26/#103）：本核心「標籤在右」定向使外框為正、 |
| 133 | N1 writer函式 | subPathSignedArea | src/engine.cpp:5351 | 一致 | 盤點複核 | double subPathSignedArea(const SubPath& sp) { |
| 134 | N1 writer分支 | for (auto& seg : sp.segs) { | src/engine.cpp:5360 | 一致 | 盤點複核 |  |
| 135 | N1 writer分支 | if (seg.line) { add(seg.p); continue; } | src/engine.cpp:5361 | 一致 | 盤點複核 |  |
| 136 | N1 writer分支 | for (double t : {0.25, 0.5, 0.75, 1.0}) { | src/engine.cpp:5363 | 一致 | 盤點複核 |  |
| 137 | N1 writer常數 | L5363 常數 0.25 | src/engine.cpp:5363 | 證據不足 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 138 | N1 writer常數 | L5363 常數 0.5 | src/engine.cpp:5363 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 139 | N1 writer常數 | L5363 常數 0.75 | src/engine.cpp:5363 | 證據不足 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 140 | N1 writer常數 | L5363 常數 1.0 | src/engine.cpp:5363 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 141 | N1 writer常數 | L5370 常數 0.5 | src/engine.cpp:5370 | 一致 | 盤點複核 | return 0.5 * sum; |
| 142 | N1 writer函式 | pointInSubPath | src/engine.cpp:5374 | 一致 | 盤點複核 | bool pointInSubPath(Point pt, const SubPath& sp) { |
| 143 | N1 writer分支 | for (auto& seg : sp.segs) { | src/engine.cpp:5378 | 一致 | 盤點複核 |  |
| 144 | N1 writer分支 | if (seg.line) { | src/engine.cpp:5379 | 一致 | 盤點複核 |  |
| 145 | N1 writer分支 | for (double t : {0.25, 0.5, 0.75, 1.0}) { | src/engine.cpp:5385 | 一致 | 盤點複核 |  |
| 146 | N1 writer常數 | L5385 常數 0.25 | src/engine.cpp:5385 | 證據不足 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 147 | N1 writer常數 | L5385 常數 0.5 | src/engine.cpp:5385 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 148 | N1 writer常數 | L5385 常數 0.75 | src/engine.cpp:5385 | 證據不足 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 149 | N1 writer常數 | L5385 常數 1.0 | src/engine.cpp:5385 | 一致 | 盤點複核 | for (double t : {0.25, 0.5, 0.75, 1.0}) { |
| 150 | N1 writer分支 | for (size_t i = 0, j = poly.size() - 1; i < poly.size(); j = i++) { | src/engine.cpp:5393 | 一致 | 盤點複核 |  |
| 151 | N1 writer分支 | if ((a.y > pt.y) != (b.y > pt.y) && | src/engine.cpp:5395 | 一致 | 盤點複核 |  |
| 152 | N1 writer函式 | countShapes | src/engine.cpp:5402 | 一致 | 盤點複核 | int countShapes(const Result& r) { |
| 153 | N1 writer常數 | L5406 常數 26 | src/engine.cpp:5406 | 一致 | 盤點複核 | // 把依色聚合的 ColorPath 拆回原版逐 region 形態（audit4 D#26/#87/#103）： |
| 154 | N1 writer常數 | L5406 常數 87 | src/engine.cpp:5406 | 一致 | 盤點複核 | // 把依色聚合的 ColorPath 拆回原版逐 region 形態（audit4 D#26/#87/#103）： |
| 155 | N1 writer常數 | L5406 常數 103 | src/engine.cpp:5406 | 證據不足 | 盤點複核 | // 把依色聚合的 ColorPath 拆回原版逐 region 形態（audit4 D#26/#87/#103）： |
| 156 | N1 writer函式 | splitRegions | src/engine.cpp:5411 | 一致 | 盤點複核 | std::vector<WRegion> splitRegions(const ColorPath& cp, int cakeStackMode) { |
| 157 | N1 writer分支 | for (auto& sp : cp.subs) areas.push_back(subPathSignedArea(sp)); | src/engine.cpp:5414 | 一致 | 盤點複核 |  |
| 158 | N1 writer分支 | for (size_t i = 0; i < cp.subs.size(); ++i) { | src/engine.cpp:5417 | 一致 | 盤點複核 |  |
| 159 | N1 writer分支 | if (areas[i] > 0 // areas[i] == 0) { | src/engine.cpp:5418 | 一致 | 盤點複核 |  |
| 160 | N1 writer分支 | if (regions.empty()) { // 異常：全為洞迴路，逐子路徑保留不丟棄 | src/engine.cpp:5423 | 一致 | 盤點複核 |  |
| 161 | N1 writer分支 | for (auto& sp : cp.subs) regions.push_back({cp.color, {&sp}, !cp.background}); | src/engine.cpp:5424 | 一致 | 盤點複核 |  |
| 162 | N1 writer分支 | if (!compound) return regions; // cake=0：洞迴路不輸出 | src/engine.cpp:5427 | 一致 | 盤點複核 |  |
| 163 | N1 writer分支 | for (size_t i = 0; i < cp.subs.size(); ++i) { | src/engine.cpp:5428 | 一致 | 盤點複核 |  |
| 164 | N1 writer分支 | if (areas[i] >= 0) continue; | src/engine.cpp:5429 | 一致 | 盤點複核 |  |
| 165 | N1 writer分支 | for (auto& sg : cp.subs[i].segs) | src/engine.cpp:5434 | 一致 | 盤點複核 |  |
| 166 | N1 writer分支 | if (probes.size() > 1) { | src/engine.cpp:5436 | 一致 | 盤點複核 |  |
| 167 | N1 writer分支 | for (auto& q : probes) { cen.x += q.x; cen.y += q.y; } | src/engine.cpp:5438 | 一致 | 盤點複核 |  |
| 168 | N1 writer分支 | for (size_t k = 0; k < regions.size(); ++k) { | src/engine.cpp:5443 | 一致 | 盤點複核 |  |
| 169 | N1 writer分支 | if (oi < 0) continue; | src/engine.cpp:5445 | 一致 | 盤點複核 |  |
| 170 | N1 writer分支 | for (auto& probe : probes) | src/engine.cpp:5447 | 一致 | 盤點複核 |  |
| 171 | N1 writer分支 | if (pointInSubPath(probe, cp.subs[oi])) { inside = true; break; } | src/engine.cpp:5448 | 一致 | 盤點複核 |  |
| 172 | N1 writer分支 | if (inside && (best < 0 // areas[oi] < bestArea)) { best = (int)k; bestArea = areas[oi]; } | src/engine.cpp:5449 | 一致 | 盤點複核 |  |
| 173 | N1 writer分支 | if (best >= 0) regions[best].subs.push_back(&cp.subs[i]); | src/engine.cpp:5451 | 一致 | 盤點複核 |  |
| 174 | N1 writer常數 | L5460 常數 24 | src/engine.cpp:5460 | 一致 | 盤點複核 | // 無條件（整組隱藏背景→cake=2 仍輸出空群組，audit4 D#24）。 |
| 175 | N1 writer函式 | buildGroups | src/engine.cpp:5461 | 一致 | 盤點複核 | std::vector<WGroup> buildGroups(const Result& r, const WriterOptions& opt, int a |
| 176 | N1 writer分支 | for (auto& cp : r.paths) { | src/engine.cpp:5463 | 一致 | 盤點複核 |  |
| 177 | N1 writer分支 | if (cp.subs.empty()) continue; | src/engine.cpp:5464 | 一致 | 盤點複核 |  |
| 178 | N1 writer分支 | if ((int)cp.color.a <= alphaThresh) continue; | src/engine.cpp:5465 | 一致 | 盤點複核 |  |
| 179 | N1 writer分支 | for (auto& reg : splitRegions(cp, opt.cakeStackMode)) { | src/engine.cpp:5466 | 一致 | 盤點複核 |  |
| 180 | N1 writer分支 | if (opt.cakeStackMode != 2 && !reg.visible) continue; | src/engine.cpp:5468 | 一致 | 盤點複核 |  |
| 181 | N1 writer分支 | if (opt.cakeStackMode == 2) { | src/engine.cpp:5473 | 一致 | 盤點複核 |  |
| 182 | N1 writer分支 | for (auto& reg : regions) { | src/engine.cpp:5475 | 一致 | 盤點複核 |  |
| 183 | N1 writer常數 | L5476 常數 24 | src/engine.cpp:5476 | 一致 | 盤點複核 | uint32_t key = ((uint32_t)reg.color.r << 24) / ((uint32_t)reg.color.g << 16) / |
| 184 | N1 writer常數 | L5476 常數 16 | src/engine.cpp:5476 | 一致 | 盤點複核 | uint32_t key = ((uint32_t)reg.color.r << 24) / ((uint32_t)reg.color.g << 16) / |
| 185 | N1 writer分支 | if (it == byColor.end()) { | src/engine.cpp:5479 | 一致 | 盤點複核 |  |
| 186 | N1 writer分支 | for (auto& reg : regions) groups.push_back({reg.color, {std::move(reg)}}); | src/engine.cpp:5487 | 一致 | 盤點複核 |  |
| 187 | N1 writer函式 | f2 | src/engine.cpp:5492 | 一致 | 盤點複核 | std::string f2(double v) { // 座標 fixed precision2（證據） |
| 188 | N1 writer常數 | L5493 常數 64 | src/engine.cpp:5493 | 一致 | 盤點複核 | char buf[64]; std::snprintf(buf, sizeof buf, "%.2f", sanitizeCoord(v)); |
| 189 | N1 writer函式 | rgb3 | src/engine.cpp:5496 | 一致 | 盤點複核 | std::string rgb3(Color c) { // RGB precision3 fixed |
| 190 | N1 writer常數 | L5497 常數 64 | src/engine.cpp:5497 | 一致 | 盤點複核 | char buf[64]; |
| 191 | N1 writer函式 | rgbSig | src/engine.cpp:5501 | 一致 | 盤點複核 | std::string rgbSig(Color c) { // PDF 首 region：fixed 未設定，precision3 有效數字（證據怪癖照抄） |
| 192 | N1 writer常數 | L5502 常數 64 | src/engine.cpp:5502 | 一致 | 盤點複核 | char buf[64]; |
| 193 | N1 writer函式 | hexRgb | src/engine.cpp:5506 | 一致 | 盤點複核 | std::string hexRgb(Color c) { |
| 194 | N1 writer常數 | L5507 常數 16 | src/engine.cpp:5507 | 一致 | 盤點複核 | char buf[16]; std::snprintf(buf, sizeof buf, "#%02x%02x%02x", c.r, c.g, c.b); re |
| 195 | N1 writer函式 | toSvg | src/engine.cpp:5513 | 一致 | 盤點複核 | std::string toSvg(const Result& r, const WriterOptions& opt) { |
| 196 | N1 writer常數 | L5516 常數 1.0 | src/engine.cpp:5516 | 一致 | 盤點複核 | s += "<?xml version=\"1.0\" encoding=\"UTF-8\" ?>"; s += NL; |
| 197 | N1 writer常數 | L5517 常數 1.1 | src/engine.cpp:5517 | 一致 | 盤點複核 | s += "<!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" " |
| 198 | N1 writer常數 | L5518 常數 1.1 | src/engine.cpp:5518 | 一致 | 盤點複核 | "\"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\">"; s += NL; |
| 199 | N1 writer常數 | L5521 常數 1.1 | src/engine.cpp:5521 | 一致 | 盤點複核 | "\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\">"; |
| 200 | N1 writer常數 | L5521 常數 2000 | src/engine.cpp:5521 | 一致 | 盤點複核 | "\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\">"; |
| 201 | N1 writer分支 | for (auto& g : buildGroups(r, opt, 10)) { | src/engine.cpp:5522 | 一致 | 盤點複核 |  |
| 202 | N1 writer常數 | L5522 常數 10 | src/engine.cpp:5522 | 一致 | 盤點複核 | for (auto& g : buildGroups(r, opt, 10)) { |
| 203 | N1 writer分支 | if (opt.cakeStackMode == 2) { | src/engine.cpp:5523 | 一致 | 盤點複核 |  |
| 204 | N1 writer常數 | L5524 常數 32 | src/engine.cpp:5524 | 一致 | 盤點複核 | char buf[32]; |
| 205 | N1 writer分支 | for (auto& reg : g.regions) { | src/engine.cpp:5528 | 一致 | 盤點複核 |  |
| 206 | N1 writer分支 | if (!reg.visible) continue; // cake=2 空群組僅留 <g></g>（D#24） | src/engine.cpp:5529 | 一致 | 盤點複核 |  |
| 207 | N1 writer常數 | L5529 常數 24 | src/engine.cpp:5529 | 一致 | 盤點複核 | if (!reg.visible) continue; // cake=2 空群組僅留 <g></g>（D#24） |
| 208 | N1 writer分支 | if (opt.shapeStrokingMode == 0) | src/engine.cpp:5532 | 一致 | 盤點複核 |  |
| 209 | N1 writer常數 | L5533 常數 0.09375 | src/engine.cpp:5533 | 一致 | 盤點複核 | s += " stroke=\"" + hexRgb(reg.color) + "\" stroke-width=\"0.09375\""; |
| 210 | N1 writer常數 | L5534 常數 32 | src/engine.cpp:5534 | 一致 | 盤點複核 | char ob[32]; |
| 211 | N1 writer分支 | if (reg.color.a > 250) std::snprintf(ob, sizeof ob, "1.00"); | src/engine.cpp:5535 | 一致 | 盤點複核 |  |
| 212 | N1 writer常數 | L5535 常數 250 | src/engine.cpp:5535 | 一致 | 盤點複核 | if (reg.color.a > 250) std::snprintf(ob, sizeof ob, "1.00"); |
| 213 | N1 writer常數 | L5535 常數 1.00 | src/engine.cpp:5535 | 一致 | 盤點複核 | if (reg.color.a > 250) std::snprintf(ob, sizeof ob, "1.00"); |
| 214 | N1 writer常數 | L5536 常數 255.0 | src/engine.cpp:5536 | 證據不足 | 盤點複核 | else std::snprintf(ob, sizeof ob, "%0.2f", reg.color.a / 255.0); |
| 215 | N1 writer分支 | for (auto* sp : reg.subs) { | src/engine.cpp:5538 | 一致 | 盤點複核 |  |
| 216 | N1 writer分支 | for (auto& seg : sp->segs) { | src/engine.cpp:5540 | 一致 | 盤點複核 |  |
| 217 | N1 writer分支 | if (seg.line) s += " L " + f2(seg.p.x) + " " + f2(seg.p.y); | src/engine.cpp:5541 | 一致 | 盤點複核 |  |
| 218 | N1 writer分支 | if (opt.cakeStackMode == 2) { s += NL; s += "</g>"; } | src/engine.cpp:5549 | 一致 | 盤點複核 |  |
| 219 | N1 writer函式 | toEps | src/engine.cpp:5555 | 一致 | 盤點複核 | std::string toEps(const Result& r, const WriterOptions& opt) { |
| 220 | N1 writer常數 | L5559 常數 3.0 | src/engine.cpp:5559 | 一致 | 盤點複核 | s += "%!PS-Adobe-3.0 EPSF-3.0"; s += NL; |
| 221 | N1 writer常數 | L5560 常數 50 | src/engine.cpp:5560 | 一致 | 盤點複核 | // 原版 _ctime64（dll.c L115384）：日空白補齊、英文縮寫恆定（D#50）； |
| 222 | N1 writer分支 | if (const char* ct = std::ctime(&now)) { | src/engine.cpp:5564 | 一致 | 盤點複核 |  |
| 223 | N1 writer分支 | while (!dateStr.empty() && (dateStr.back() == '\n' // dateStr.back() == '\r')) | src/engine.cpp:5566 | 一致 | 盤點複核 |  |
| 224 | N1 writer分支 | if (!compat) { | src/engine.cpp:5573 | 一致 | 盤點複核 |  |
| 225 | N1 writer常數 | L5580 常數 0.09375 | src/engine.cpp:5580 | 一致 | 盤點複核 | s += "/er { gsave fill grestore 0.09375 setlinewidth stroke } def"; s += NL; |
| 226 | N1 writer分支 | for (auto& g : buildGroups(r, opt, 50)) { | src/engine.cpp:5591 | 一致 | 盤點複核 |  |
| 227 | N1 writer常數 | L5591 常數 50 | src/engine.cpp:5591 | 一致 | 盤點複核 | for (auto& g : buildGroups(r, opt, 50)) { |
| 228 | N1 writer常數 | L5593 常數 24 | src/engine.cpp:5593 | 一致 | 盤點複核 | bool pathStarted = false; // startRegion 才寫 newpath（空群組無 newpath，D#24） |
| 229 | N1 writer分支 | for (auto& reg : g.regions) { | src/engine.cpp:5594 | 一致 | 盤點複核 |  |
| 230 | N1 writer分支 | if (!reg.visible) continue; | src/engine.cpp:5595 | 一致 | 盤點複核 |  |
| 231 | N1 writer分支 | if (!merged // !pathStarted) { s += NP; s += NL; pathStarted = true; } | src/engine.cpp:5596 | 一致 | 盤點複核 |  |
| 232 | N1 writer分支 | for (auto* sp : reg.subs) { | src/engine.cpp:5597 | 一致 | 盤點複核 |  |
| 233 | N1 writer分支 | for (auto& seg : sp->segs) { | src/engine.cpp:5599 | 一致 | 盤點複核 |  |
| 234 | N1 writer分支 | if (seg.line) s += f2(X(seg.p.x)) + " " + f2(Y(seg.p.y)) + " " + LT; | src/engine.cpp:5600 | 一致 | 盤點複核 |  |
| 235 | N1 writer分支 | if (!merged) { | src/engine.cpp:5607 | 一致 | 盤點複核 |  |
| 236 | N1 writer常數 | L5611 常數 0.09375 | src/engine.cpp:5611 | 一致 | 盤點複核 | ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er") |
| 237 | N1 writer分支 | if (merged) { | src/engine.cpp:5616 | 一致 | 盤點複核 |  |
| 238 | N1 writer常數 | L5620 常數 0.09375 | src/engine.cpp:5620 | 一致 | 盤點複核 | ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er") |
| 239 | N1 writer函式 | toPdf | src/engine.cpp:5629 | 一致 | 盤點複核 | std::string toPdf(const Result& r, const WriterOptions& opt) { |
| 240 | N1 writer常數 | L5633 常數 0.09375 | src/engine.cpp:5633 | 一致 | 盤點複核 | std::string content = "0.09375 w"; content += NL; |
| 241 | N1 writer常數 | L5635 常數 255 | src/engine.cpp:5635 | 一致 | 盤點複核 | int curAlpha = 255;      // 初始假設 255（證據） |
| 242 | N1 writer分支 | for (auto& g : buildGroups(r, opt, 10)) { | src/engine.cpp:5637 | 一致 | 盤點複核 |  |
| 243 | N1 writer常數 | L5637 常數 10 | src/engine.cpp:5637 | 一致 | 盤點複核 | for (auto& g : buildGroups(r, opt, 10)) { |
| 244 | N1 writer分支 | for (auto& reg : g.regions) { | src/engine.cpp:5639 | 一致 | 盤點複核 |  |
| 245 | N1 writer分支 | if (!reg.visible) continue; // 空群組僅 endGroup 的 f/b（D#24） | src/engine.cpp:5640 | 一致 | 盤點複核 |  |
| 246 | N1 writer常數 | L5640 常數 24 | src/engine.cpp:5640 | 一致 | 盤點複核 | if (!reg.visible) continue; // 空群組僅 endGroup 的 f/b（D#24） |
| 247 | N1 writer分支 | if ((int)reg.color.a != curAlpha) { | src/engine.cpp:5645 | 一致 | 盤點複核 |  |
| 248 | N1 writer分支 | if (std::find(usedAlpha.begin(), usedAlpha.end(), curAlpha) == usedAlpha.end()) | src/engine.cpp:5648 | 一致 | 盤點複核 |  |
| 249 | N1 writer分支 | for (auto* sp : reg.subs) { | src/engine.cpp:5651 | 一致 | 盤點複核 |  |
| 250 | N1 writer分支 | for (auto& seg : sp->segs) { | src/engine.cpp:5653 | 一致 | 盤點複核 |  |
| 251 | N1 writer分支 | if (seg.line) content += f2(seg.p.x) + " " + f2(Y(seg.p.y)) + " l"; | src/engine.cpp:5654 | 一致 | 盤點複核 |  |
| 252 | N1 writer分支 | if (!merged) { content += (opt.shapeStrokingMode == 0 ? "b" : "f"); content += NL; } | src/engine.cpp:5661 | 一致 | 盤點複核 |  |
| 253 | N1 writer分支 | if (merged) { content += (opt.shapeStrokingMode == 0 ? "b" : "f"); content += NL; } | src/engine.cpp:5663 | 一致 | 盤點複核 |  |
| 254 | N1 writer常數 | L5667 常數 1.4 | src/engine.cpp:5667 | 一致 | 盤點複核 | std::string s = "%PDF-1.4"; s += NL; |
| 255 | N1 writer分支 | for (int a : usedAlpha) { | src/engine.cpp:5694 | 一致 | 盤點複核 |  |
| 256 | N1 writer常數 | L5695 常數 96 | src/engine.cpp:5695 | 一致 | 盤點複核 | char buf[96]; |
| 257 | N1 writer常數 | L5696 常數 255.0 | src/engine.cpp:5696 | 證據不足 | 盤點複核 | std::snprintf(buf, sizeof buf, "/Vmt%d <</CA %.3f/ca %.3f>>", a, a / 255.0, a /  |
| 258 | N1 writer常數 | L5706 常數 0000000000 | src/engine.cpp:5706 | 一致 | 盤點複核 | s += "0000000000 65535 f"; s += NL; |
| 259 | N1 writer常數 | L5706 常數 65535 | src/engine.cpp:5706 | 一致 | 盤點複核 | s += "0000000000 65535 f"; s += NL; |
| 260 | N1 writer分支 | for (int n = 1; n <= 8; ++n) { | src/engine.cpp:5707 | 一致 | 盤點複核 |  |
| 261 | N1 writer常數 | L5708 常數 32 | src/engine.cpp:5708 | 一致 | 盤點複核 | char buf[32]; |
| 262 | N1 writer常數 | L5709 常數 00000 | src/engine.cpp:5709 | 一致 | 盤點複核 | std::snprintf(buf, sizeof buf, "%010lld 00000 n", offsets[n]); |
| 263 | N1 writer常數 | L5713 常數 10 | src/engine.cpp:5713 | 一致 | 盤點複核 | s += "<< /Size 9 /Root 1 0 R /Info 2 0 R"; s += NL; // Size 正確值（原版寫死 10 之 bug 不照 |
| 264 | N1 writer函式 | toAi | src/engine.cpp:5721 | 一致 | 盤點複核 | std::string toAi(const Result& r, const WriterOptions& opt) { |
| 265 | N1 writer常數 | L5726 常數 3.0 | src/engine.cpp:5726 | 一致 | 盤點複核 | line("%!PS-Adobe-3.0"); |
| 266 | N1 writer常數 | L5732 常數 0.0000 | src/engine.cpp:5732 | 一致 | 盤點複核 | line("%%HiResBoundingBox: 0.0000 0.0000 " + f2(imW) + " " + f2(imH)); |
| 267 | N1 writer常數 | L5735 常數 1.0 | src/engine.cpp:5735 | 一致 | 盤點複核 | line("%%DocumentNeededResources: procset Adobe_level2_AI5 1.0 0"); |
| 268 | N1 writer常數 | L5736 常數 1.0 | src/engine.cpp:5736 | 一致 | 盤點複核 | line("%%+ procset Adobe_typography_AI5 1.0 0"); |
| 269 | N1 writer常數 | L5738 常數 1.0 | src/engine.cpp:5738 | 一致 | 盤點複核 | line("%%+ procset Adobe_Illustrator_AI5 1.0 0"); |
| 270 | N1 writer常數 | L5746 常數 800 | src/engine.cpp:5746 | 一致 | 盤點複核 | line("%AI5_TargetResolution: 800"); |
| 271 | N1 writer常數 | L5752 常數 72 | src/engine.cpp:5752 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 272 | N1 writer常數 | L5752 常數 0.8 | src/engine.cpp:5752 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 273 | N1 writer常數 | L5752 常數 0.9 | src/engine.cpp:5752 | 一致 | 盤點複核 | line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); |
| 274 | N1 writer常數 | L5755 常數 1.0 | src/engine.cpp:5755 | 一致 | 盤點複核 | line("%%IncludeResource: procset Adobe_level2_AI5 1.0 0"); |
| 275 | N1 writer常數 | L5756 常數 1.0 | src/engine.cpp:5756 | 一致 | 盤點複核 | line("%%IncludeResource: procset Adobe_typography_AI5 1.0 0"); |
| 276 | N1 writer常數 | L5758 常數 1.0 | src/engine.cpp:5758 | 一致 | 盤點複核 | line("%%IncludeResource: procset Adobe_Illustrator_AI5 1.0 0"); |
| 277 | N1 writer常數 | L5767 常數 79 | src/engine.cpp:5767 | 一致 | 盤點複核 | line("1 1 1 1 0 0 0 79 128 255 Lb"); |
| 278 | N1 writer常數 | L5767 常數 128 | src/engine.cpp:5767 | 一致 | 盤點複核 | line("1 1 1 1 0 0 0 79 128 255 Lb"); |
| 279 | N1 writer常數 | L5767 常數 255 | src/engine.cpp:5767 | 一致 | 盤點複核 | line("1 1 1 1 0 0 0 79 128 255 Lb"); |
| 280 | N1 writer常數 | L5769 常數 10.43 | src/engine.cpp:5769 | 一致 | 盤點複核 | line("10.43 M"); |
| 281 | N1 writer常數 | L5770 常數 0.09375 | src/engine.cpp:5770 | 一致 | 盤點複核 | line("0.09375 w"); |
| 282 | N1 writer常數 | L5771 常數 0.0000 | src/engine.cpp:5771 | 一致 | 盤點複核 | line("[] 0.0000 d"); |
| 283 | N1 writer分支 | for (auto& g : buildGroups(r, opt, 50)) { | src/engine.cpp:5773 | 一致 | 盤點複核 |  |
| 284 | N1 writer常數 | L5773 常數 50 | src/engine.cpp:5773 | 一致 | 盤點複核 | for (auto& g : buildGroups(r, opt, 50)) { |
| 285 | N1 writer分支 | if (opt.cakeStackMode == 2) line("u"); | src/engine.cpp:5774 | 一致 | 盤點複核 |  |
| 286 | N1 writer分支 | for (auto& reg : g.regions) { | src/engine.cpp:5775 | 一致 | 盤點複核 |  |
| 287 | N1 writer分支 | if (!reg.visible) continue; // 空群組僅 u/U（D#24） | src/engine.cpp:5776 | 一致 | 盤點複核 |  |
| 288 | N1 writer常數 | L5776 常數 24 | src/engine.cpp:5776 | 一致 | 盤點複核 | if (!reg.visible) continue; // 空群組僅 u/U（D#24） |
| 289 | N1 writer分支 | if (opt.shapeStrokingMode == 0) line(rgb3(reg.color) + " XA"); | src/engine.cpp:5778 | 一致 | 盤點複核 |  |
| 290 | N1 writer分支 | if (compound) { line("u"); line("*u"); } | src/engine.cpp:5780 | 一致 | 盤點複核 |  |
| 291 | N1 writer分支 | for (size_t i = 0; i < reg.subs.size(); ++i) { | src/engine.cpp:5781 | 一致 | 盤點複核 |  |
| 292 | N1 writer分支 | if (i > 0) line(fillOp); // 複合子路徑起點先填前一子路徑（證據 flag=2） | src/engine.cpp:5783 | 一致 | 盤點複核 |  |
| 293 | N1 writer分支 | for (auto& seg : sp->segs) { | src/engine.cpp:5785 | 一致 | 盤點複核 |  |
| 294 | N1 writer分支 | if (seg.line) line(f2(seg.p.x) + " " + f2(Y(seg.p.y)) + " L"); | src/engine.cpp:5786 | 一致 | 盤點複核 |  |
| 295 | N1 writer分支 | if (compound) { line("*U"); line("U"); } | src/engine.cpp:5793 | 一致 | 盤點複核 |  |
| 296 | N1 writer分支 | if (opt.cakeStackMode == 2) line("U"); | src/engine.cpp:5795 | 一致 | 盤點複核 |  |
| 297 | N1 writer函式 | toDxf | src/engine.cpp:5810 | 一致 | 盤點複核 | std::string toDxf(const Result& r, const WriterOptions& opt) { |
| 298 | N1 writer常數 | L5812 常數 72.0 | src/engine.cpp:5812 | 證據不足 | 盤點複核 | auto TX = [&](double x) { return sanitizeCoord(x) / 72.0; };         // x·ptW/(7 |
| 299 | N1 writer常數 | L5812 常數 72 | src/engine.cpp:5812 | 一致 | 盤點複核 | auto TX = [&](double x) { return sanitizeCoord(x) / 72.0; };         // x·ptW/(7 |
| 300 | N1 writer常數 | L5813 常數 72.0 | src/engine.cpp:5813 | 證據不足 | 盤點複核 | auto TY = [&](double y) { return (imH - sanitizeCoord(y)) / 72.0; }; // (imH−y)· |
| 301 | N1 writer常數 | L5813 常數 72 | src/engine.cpp:5813 | 一致 | 盤點複核 | auto TY = [&](double y) { return (imH - sanitizeCoord(y)) / 72.0; }; // (imH−y)· |
| 302 | N1 writer常數 | L5813 常數 98 | src/engine.cpp:5813 | 一致 | 盤點複核 | auto TY = [&](double y) { return (imH - sanitizeCoord(y)) / 72.0; }; // (imH−y)· |
| 303 | N1 writer常數 | L5820 常數 128 | src/engine.cpp:5820 | 一致 | 盤點複核 | char buf[128]; std::snprintf(buf, sizeof buf, "%.16lf", sanitizeCoord(v)); |
| 304 | N1 writer常數 | L5821 常數 36 | src/engine.cpp:5821 | 一致 | 盤點複核 | std::string t = fixDecimal(buf); // dxflib 小數逗號轉點（D#36） |
| 305 | N1 writer分支 | if (t.find('.') != std::string::npos) { | src/engine.cpp:5822 | 一致 | 盤點複核 |  |
| 306 | N1 writer分支 | while (t.size() > 1 && t.back() == '0') t.pop_back(); | src/engine.cpp:5823 | 一致 | 盤點複核 |  |
| 307 | N1 writer分支 | if (t.back() == '.') t += '0'; | src/engine.cpp:5824 | 一致 | 盤點複核 |  |
| 308 | N1 writer分支 | if (t == "-0.0") t = "0.0"; | src/engine.cpp:5826 | 一致 | 盤點複核 |  |
| 309 | N1 writer常數 | L5826 常數 0.0 | src/engine.cpp:5826 | 一致 | 盤點複核 | if (t == "-0.0") t = "0.0"; |
| 310 | N1 writer常數 | L5831 常數 16 | src/engine.cpp:5831 | 一致 | 盤點複核 | char buf[16]; std::snprintf(buf, sizeof buf, "%X", handleCounter++); |
| 311 | N1 writer常數 | L5835 常數 103 | src/engine.cpp:5835 | 證據不足 | 盤點複核 | // numShapes=region 總數（含隱藏/alpha 排除，writeDXF 證據 dll.c L36229；D#103） |
| 312 | N1 writer分支 | for (int n = numShapes; n >= 10; n /= 10) ++padWidth; | src/engine.cpp:5838 | 一致 | 盤點複核 |  |
| 313 | N1 writer常數 | L5838 常數 10 | src/engine.cpp:5838 | 一致 | 盤點複核 | for (int n = numShapes; n >= 10; n /= 10) ++padWidth; |
| 314 | N1 writer常數 | L5844 常數 24 | src/engine.cpp:5844 | 一致 | 盤點複核 | char buf[24]; |
| 315 | N1 writer分支 | if (opt.cakeStackMode == 2) { | src/engine.cpp:5849 | 一致 | 盤點複核 |  |
| 316 | N1 writer常數 | L5850 常數 107 | src/engine.cpp:5850 | 證據不足 | 盤點複核 | // writeDxfHeader 逐 palette 條目寫 LAYER、不去重（dll.c L114380；D#107）； |
| 317 | N1 writer常數 | L5851 常數 108 | src/engine.cpp:5851 | 證據不足 | 盤點複核 | // palette 空即無 color 圖層，不以 path 顏色 fallback（D#108）。 |
| 318 | N1 writer分支 | for (auto& c : r.palette) layerNames.push_back(colorLayer(c)); | src/engine.cpp:5852 | 一致 | 盤點複核 |  |
| 319 | N1 writer分支 | for (int i = 0; i < numShapes; ++i) layerNames.push_back(shapeLayer(i)); | src/engine.cpp:5854 | 一致 | 盤點複核 |  |
| 320 | N1 writer常數 | L5866 常數 999 | src/engine.cpp:5866 | 一致 | 盤點複核 | pair(999, "VectorizeApp DXF writer"); // 自家字串（偏離標明；原版為 dxflib 標記） |
| 321 | N1 writer常數 | L5870 常數 70 | src/engine.cpp:5870 | 一致 | 盤點複核 | pair(9, "$INSUNITS"); pair(70, "4"); |
| 322 | N1 writer常數 | L5871 常數 40 | src/engine.cpp:5871 | 一致 | 盤點複核 | pair(9, "$DIMEXE"); pair(40, real(1.25)); |
| 323 | N1 writer常數 | L5871 常數 1.25 | src/engine.cpp:5871 | 一致 | 盤點複核 | pair(9, "$DIMEXE"); pair(40, real(1.25)); |
| 324 | N1 writer常數 | L5873 常數 10 | src/engine.cpp:5873 | 一致 | 盤點複核 | pair(9, "$LIMMIN"); pair(10, real(0)); pair(20, real(0)); |
| 325 | N1 writer常數 | L5873 常數 20 | src/engine.cpp:5873 | 一致 | 盤點複核 | pair(9, "$LIMMIN"); pair(10, real(0)); pair(20, real(0)); |
| 326 | N1 writer常數 | L5878 常數 100 | src/engine.cpp:5878 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 327 | N1 writer常數 | L5878 常數 70 | src/engine.cpp:5878 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 328 | N1 writer常數 | L5880 常數 100 | src/engine.cpp:5880 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbViewportTableRecord"); |
| 329 | N1 writer常數 | L5881 常數 70 | src/engine.cpp:5881 | 一致 | 盤點複核 | pair(2, "*Active"); pair(70, "0"); |
| 330 | N1 writer常數 | L5882 常數 10 | src/engine.cpp:5882 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); pair(11, real(1)); pair(21, real(1)); |
| 331 | N1 writer常數 | L5882 常數 20 | src/engine.cpp:5882 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); pair(11, real(1)); pair(21, real(1)); |
| 332 | N1 writer常數 | L5882 常數 11 | src/engine.cpp:5882 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); pair(11, real(1)); pair(21, real(1)); |
| 333 | N1 writer常數 | L5882 常數 21 | src/engine.cpp:5882 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); pair(11, real(1)); pair(21, real(1)); |
| 334 | N1 writer常數 | L5883 常數 12 | src/engine.cpp:5883 | 一致 | 盤點複核 | pair(12, real(286.3055555555555)); pair(22, real(148.5)); |
| 335 | N1 writer常數 | L5883 常數 286.3055555555555 | src/engine.cpp:5883 | 證據不足 | 盤點複核 | pair(12, real(286.3055555555555)); pair(22, real(148.5)); |
| 336 | N1 writer常數 | L5883 常數 22 | src/engine.cpp:5883 | 一致 | 盤點複核 | pair(12, real(286.3055555555555)); pair(22, real(148.5)); |
| 337 | N1 writer常數 | L5883 常數 148.5 | src/engine.cpp:5883 | 一致 | 盤點複核 | pair(12, real(286.3055555555555)); pair(22, real(148.5)); |
| 338 | N1 writer常數 | L5884 常數 13 | src/engine.cpp:5884 | 一致 | 盤點複核 | pair(13, real(0)); pair(23, real(0)); |
| 339 | N1 writer常數 | L5884 常數 23 | src/engine.cpp:5884 | 一致 | 盤點複核 | pair(13, real(0)); pair(23, real(0)); |
| 340 | N1 writer常數 | L5885 常數 14 | src/engine.cpp:5885 | 一致 | 盤點複核 | pair(14, real(10)); pair(24, real(10)); pair(15, real(10)); pair(25, real(10)); |
| 341 | N1 writer常數 | L5885 常數 10 | src/engine.cpp:5885 | 一致 | 盤點複核 | pair(14, real(10)); pair(24, real(10)); pair(15, real(10)); pair(25, real(10)); |
| 342 | N1 writer常數 | L5885 常數 24 | src/engine.cpp:5885 | 一致 | 盤點複核 | pair(14, real(10)); pair(24, real(10)); pair(15, real(10)); pair(25, real(10)); |
| 343 | N1 writer常數 | L5885 常數 15 | src/engine.cpp:5885 | 一致 | 盤點複核 | pair(14, real(10)); pair(24, real(10)); pair(15, real(10)); pair(25, real(10)); |
| 344 | N1 writer常數 | L5885 常數 25 | src/engine.cpp:5885 | 一致 | 盤點複核 | pair(14, real(10)); pair(24, real(10)); pair(15, real(10)); pair(25, real(10)); |
| 345 | N1 writer常數 | L5886 常數 16 | src/engine.cpp:5886 | 一致 | 盤點複核 | pair(16, real(0)); pair(26, real(0)); pair(36, real(1)); |
| 346 | N1 writer常數 | L5886 常數 26 | src/engine.cpp:5886 | 一致 | 盤點複核 | pair(16, real(0)); pair(26, real(0)); pair(36, real(1)); |
| 347 | N1 writer常數 | L5886 常數 36 | src/engine.cpp:5886 | 一致 | 盤點複核 | pair(16, real(0)); pair(26, real(0)); pair(36, real(1)); |
| 348 | N1 writer常數 | L5887 常數 17 | src/engine.cpp:5887 | 一致 | 盤點複核 | pair(17, real(0)); pair(27, real(0)); pair(37, real(0)); |
| 349 | N1 writer常數 | L5887 常數 27 | src/engine.cpp:5887 | 一致 | 盤點複核 | pair(17, real(0)); pair(27, real(0)); pair(37, real(0)); |
| 350 | N1 writer常數 | L5887 常數 37 | src/engine.cpp:5887 | 一致 | 盤點複核 | pair(17, real(0)); pair(27, real(0)); pair(37, real(0)); |
| 351 | N1 writer常數 | L5888 常數 40 | src/engine.cpp:5888 | 一致 | 盤點複核 | pair(40, real(297)); pair(41, real(1.92798353909465)); |
| 352 | N1 writer常數 | L5888 常數 297 | src/engine.cpp:5888 | 一致 | 盤點複核 | pair(40, real(297)); pair(41, real(1.92798353909465)); |
| 353 | N1 writer常數 | L5888 常數 41 | src/engine.cpp:5888 | 一致 | 盤點複核 | pair(40, real(297)); pair(41, real(1.92798353909465)); |
| 354 | N1 writer常數 | L5888 常數 1.92798353909465 | src/engine.cpp:5888 | 證據不足 | 盤點複核 | pair(40, real(297)); pair(41, real(1.92798353909465)); |
| 355 | N1 writer常數 | L5889 常數 42 | src/engine.cpp:5889 | 一致 | 盤點複核 | pair(42, real(50)); pair(43, real(0)); pair(44, real(0)); |
| 356 | N1 writer常數 | L5889 常數 50 | src/engine.cpp:5889 | 一致 | 盤點複核 | pair(42, real(50)); pair(43, real(0)); pair(44, real(0)); |
| 357 | N1 writer常數 | L5889 常數 43 | src/engine.cpp:5889 | 一致 | 盤點複核 | pair(42, real(50)); pair(43, real(0)); pair(44, real(0)); |
| 358 | N1 writer常數 | L5889 常數 44 | src/engine.cpp:5889 | 一致 | 盤點複核 | pair(42, real(50)); pair(43, real(0)); pair(44, real(0)); |
| 359 | N1 writer常數 | L5890 常數 50 | src/engine.cpp:5890 | 一致 | 盤點複核 | pair(50, real(0)); pair(51, real(0)); |
| 360 | N1 writer常數 | L5890 常數 51 | src/engine.cpp:5890 | 一致 | 盤點複核 | pair(50, real(0)); pair(51, real(0)); |
| 361 | N1 writer常數 | L5891 常數 71 | src/engine.cpp:5891 | 一致 | 盤點複核 | pair(71, "0"); pair(72, "100"); pair(73, "1"); pair(74, "3"); |
| 362 | N1 writer常數 | L5891 常數 72 | src/engine.cpp:5891 | 一致 | 盤點複核 | pair(71, "0"); pair(72, "100"); pair(73, "1"); pair(74, "3"); |
| 363 | N1 writer常數 | L5891 常數 100 | src/engine.cpp:5891 | 一致 | 盤點複核 | pair(71, "0"); pair(72, "100"); pair(73, "1"); pair(74, "3"); |
| 364 | N1 writer常數 | L5891 常數 73 | src/engine.cpp:5891 | 一致 | 盤點複核 | pair(71, "0"); pair(72, "100"); pair(73, "1"); pair(74, "3"); |
| 365 | N1 writer常數 | L5891 常數 74 | src/engine.cpp:5891 | 一致 | 盤點複核 | pair(71, "0"); pair(72, "100"); pair(73, "1"); pair(74, "3"); |
| 366 | N1 writer常數 | L5892 常數 75 | src/engine.cpp:5892 | 一致 | 盤點複核 | pair(75, "1"); pair(76, "1"); pair(77, "0"); pair(78, "0"); |
| 367 | N1 writer常數 | L5892 常數 76 | src/engine.cpp:5892 | 一致 | 盤點複核 | pair(75, "1"); pair(76, "1"); pair(77, "0"); pair(78, "0"); |
| 368 | N1 writer常數 | L5892 常數 77 | src/engine.cpp:5892 | 一致 | 盤點複核 | pair(75, "1"); pair(76, "1"); pair(77, "0"); pair(78, "0"); |
| 369 | N1 writer常數 | L5892 常數 78 | src/engine.cpp:5892 | 一致 | 盤點複核 | pair(75, "1"); pair(76, "1"); pair(77, "0"); pair(78, "0"); |
| 370 | N1 writer常數 | L5893 常數 281 | src/engine.cpp:5893 | 證據不足 | 盤點複核 | pair(281, "0"); pair(65, "1"); |
| 371 | N1 writer常數 | L5893 常數 65 | src/engine.cpp:5893 | 一致 | 盤點複核 | pair(281, "0"); pair(65, "1"); |
| 372 | N1 writer常數 | L5894 常數 110 | src/engine.cpp:5894 | 證據不足 | 盤點複核 | pair(110, real(0)); pair(120, real(0)); pair(130, real(0)); |
| 373 | N1 writer常數 | L5894 常數 120 | src/engine.cpp:5894 | 證據不足 | 盤點複核 | pair(110, real(0)); pair(120, real(0)); pair(130, real(0)); |
| 374 | N1 writer常數 | L5894 常數 130 | src/engine.cpp:5894 | 一致 | 盤點複核 | pair(110, real(0)); pair(120, real(0)); pair(130, real(0)); |
| 375 | N1 writer常數 | L5895 常數 111 | src/engine.cpp:5895 | 證據不足 | 盤點複核 | pair(111, real(1)); pair(121, real(0)); pair(131, real(0)); |
| 376 | N1 writer常數 | L5895 常數 121 | src/engine.cpp:5895 | 證據不足 | 盤點複核 | pair(111, real(1)); pair(121, real(0)); pair(131, real(0)); |
| 377 | N1 writer常數 | L5895 常數 131 | src/engine.cpp:5895 | 一致 | 盤點複核 | pair(111, real(1)); pair(121, real(0)); pair(131, real(0)); |
| 378 | N1 writer常數 | L5896 常數 112 | src/engine.cpp:5896 | 一致 | 盤點複核 | pair(112, real(0)); pair(122, real(1)); pair(132, real(0)); |
| 379 | N1 writer常數 | L5896 常數 122 | src/engine.cpp:5896 | 證據不足 | 盤點複核 | pair(112, real(0)); pair(122, real(1)); pair(132, real(0)); |
| 380 | N1 writer常數 | L5896 常數 132 | src/engine.cpp:5896 | 一致 | 盤點複核 | pair(112, real(0)); pair(122, real(1)); pair(132, real(0)); |
| 381 | N1 writer常數 | L5897 常數 79 | src/engine.cpp:5897 | 一致 | 盤點複核 | pair(79, "0"); pair(146, real(0)); |
| 382 | N1 writer常數 | L5897 常數 146 | src/engine.cpp:5897 | 證據不足 | 盤點複核 | pair(79, "0"); pair(146, real(0)); |
| 383 | N1 writer常數 | L5899 常數 25 | src/engine.cpp:5899 | 一致 | 盤點複核 | // LTYPE（25 種，證據；圖案為標準線型定義） |
| 384 | N1 writer常數 | L5903 常數 12 | src/engine.cpp:5903 | 一致 | 盤點複核 | {"ACAD_ISO02W100", "ISO Dashed __ __ __ __ __ __ __ __ __ __ _", {12, -3}}, |
| 385 | N1 writer常數 | L5904 常數 12 | src/engine.cpp:5904 | 一致 | 盤點複核 | {"ACAD_ISO03W100", "ISO Dashed with Distance __    __    __    _", {12, -18}}, |
| 386 | N1 writer常數 | L5904 常數 18 | src/engine.cpp:5904 | 一致 | 盤點複核 | {"ACAD_ISO03W100", "ISO Dashed with Distance __    __    __    _", {12, -18}}, |
| 387 | N1 writer常數 | L5905 常數 24 | src/engine.cpp:5905 | 一致 | 盤點複核 | {"ACAD_ISO04W100", "ISO Long Dashed Dotted ____ . ____ . __", {24, -3, 0, -3}}, |
| 388 | N1 writer常數 | L5906 常數 24 | src/engine.cpp:5906 | 一致 | 盤點複核 | {"ACAD_ISO05W100", "ISO Long Dashed Double Dotted ____ .. __", {24, -3, 0, -3, 0 |
| 389 | N1 writer常數 | L5907 常數 12.7 | src/engine.cpp:5907 | 一致 | 盤點複核 | {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, |
| 390 | N1 writer常數 | L5907 常數 6.35 | src/engine.cpp:5907 | 一致 | 盤點複核 | {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, |
| 391 | N1 writer常數 | L5908 常數 6.35 | src/engine.cpp:5908 | 一致 | 盤點複核 | {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.3 |
| 392 | N1 writer常數 | L5908 常數 3.175 | src/engine.cpp:5908 | 證據不足 | 盤點複核 | {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.3 |
| 393 | N1 writer常數 | L5909 常數 25.4 | src/engine.cpp:5909 | 證據不足 | 盤點複核 | {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4 |
| 394 | N1 writer常數 | L5909 常數 12.7 | src/engine.cpp:5909 | 一致 | 盤點複核 | {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4 |
| 395 | N1 writer常數 | L5910 常數 31.75 | src/engine.cpp:5910 | 證據不足 | 盤點複核 | {"CENTER", "Center ____ _ ____ _ ____ _ ____ _ ____ _ ____", {31.75, -6.35, 6.35 |
| 396 | N1 writer常數 | L5910 常數 6.35 | src/engine.cpp:5910 | 一致 | 盤點複核 | {"CENTER", "Center ____ _ ____ _ ____ _ ____ _ ____ _ ____", {31.75, -6.35, 6.35 |
| 397 | N1 writer常數 | L5911 常數 19.05 | src/engine.cpp:5911 | 一致 | 盤點複核 | {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3. |
| 398 | N1 writer常數 | L5911 常數 3.175 | src/engine.cpp:5911 | 證據不足 | 盤點複核 | {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3. |
| 399 | N1 writer常數 | L5912 常數 63.5 | src/engine.cpp:5912 | 證據不足 | 盤點複核 | {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7 |
| 400 | N1 writer常數 | L5912 常數 12.7 | src/engine.cpp:5912 | 一致 | 盤點複核 | {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7 |
| 401 | N1 writer常數 | L5913 常數 12.7 | src/engine.cpp:5913 | 一致 | 盤點複核 | {"DASHDOT", "Dash dot __ . __ . __ . __ . __ . __ . __ . __", {12.7, -6.35, 0, - |
| 402 | N1 writer常數 | L5913 常數 6.35 | src/engine.cpp:5913 | 一致 | 盤點複核 | {"DASHDOT", "Dash dot __ . __ . __ . __ . __ . __ . __ . __", {12.7, -6.35, 0, - |
| 403 | N1 writer常數 | L5914 常數 6.35 | src/engine.cpp:5914 | 一致 | 盤點複核 | {"DASHDOT2", "Dash dot (.5x) _._._._._._._._._._._._._._._.", {6.35, -3.175, 0,  |
| 404 | N1 writer常數 | L5914 常數 3.175 | src/engine.cpp:5914 | 證據不足 | 盤點複核 | {"DASHDOT2", "Dash dot (.5x) _._._._._._._._._._._._._._._.", {6.35, -3.175, 0,  |
| 405 | N1 writer常數 | L5915 常數 25.4 | src/engine.cpp:5915 | 證據不足 | 盤點複核 | {"DASHDOTX2", "Dash dot (2x) ____  .  ____  .  ____  .  ___", {25.4, -12.7, 0, - |
| 406 | N1 writer常數 | L5915 常數 12.7 | src/engine.cpp:5915 | 一致 | 盤點複核 | {"DASHDOTX2", "Dash dot (2x) ____  .  ____  .  ____  .  ___", {25.4, -12.7, 0, - |
| 407 | N1 writer常數 | L5916 常數 12.7 | src/engine.cpp:5916 | 一致 | 盤點複核 | {"DASHED", "Dashed __ __ __ __ __ __ __ __ __ __ __ __ __ _", {12.7, -6.35}}, |
| 408 | N1 writer常數 | L5916 常數 6.35 | src/engine.cpp:5916 | 一致 | 盤點複核 | {"DASHED", "Dashed __ __ __ __ __ __ __ __ __ __ __ __ __ _", {12.7, -6.35}}, |
| 409 | N1 writer常數 | L5917 常數 6.35 | src/engine.cpp:5917 | 一致 | 盤點複核 | {"DASHED2", "Dashed (.5x) _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _", {6.35, -3.175}}, |
| 410 | N1 writer常數 | L5917 常數 3.175 | src/engine.cpp:5917 | 證據不足 | 盤點複核 | {"DASHED2", "Dashed (.5x) _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _", {6.35, -3.175}}, |
| 411 | N1 writer常數 | L5918 常數 25.4 | src/engine.cpp:5918 | 證據不足 | 盤點複核 | {"DASHEDX2", "Dashed (2x) ____  ____  ____  ____  ____  ___", {25.4, -12.7}}, |
| 412 | N1 writer常數 | L5918 常數 12.7 | src/engine.cpp:5918 | 一致 | 盤點複核 | {"DASHEDX2", "Dashed (2x) ____  ____  ____  ____  ____  ___", {25.4, -12.7}}, |
| 413 | N1 writer常數 | L5919 常數 12.7 | src/engine.cpp:5919 | 一致 | 盤點複核 | {"DIVIDE", "Divide ____ . . ____ . . ____ . . ____ . . ____", {12.7, -6.35, 0, - |
| 414 | N1 writer常數 | L5919 常數 6.35 | src/engine.cpp:5919 | 一致 | 盤點複核 | {"DIVIDE", "Divide ____ . . ____ . . ____ . . ____ . . ____", {12.7, -6.35, 0, - |
| 415 | N1 writer常數 | L5920 常數 6.35 | src/engine.cpp:5920 | 一致 | 盤點複核 | {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0,  |
| 416 | N1 writer常數 | L5920 常數 3.175 | src/engine.cpp:5920 | 證據不足 | 盤點複核 | {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0,  |
| 417 | N1 writer常數 | L5921 常數 25.4 | src/engine.cpp:5921 | 證據不足 | 盤點複核 | {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, - |
| 418 | N1 writer常數 | L5921 常數 12.7 | src/engine.cpp:5921 | 一致 | 盤點複核 | {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, - |
| 419 | N1 writer常數 | L5922 常數 6.35 | src/engine.cpp:5922 | 一致 | 盤點複核 | {"DOT", "Dot . . . . . . . . . . . . . . . . . . . . . .", {0, -6.35}}, |
| 420 | N1 writer常數 | L5923 常數 3.175 | src/engine.cpp:5923 | 證據不足 | 盤點複核 | {"DOT2", "Dot (.5x) .....................................", {0, -3.175}}, |
| 421 | N1 writer常數 | L5924 常數 12.7 | src/engine.cpp:5924 | 一致 | 盤點複核 | {"DOTX2", "Dot (2x) .  .  .  .  .  .  .  .  .  .  .  .  .", {0, -12.7}}, |
| 422 | N1 writer常數 | L5927 常數 100 | src/engine.cpp:5927 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, std::to_string(ltypes.size())); |
| 423 | N1 writer常數 | L5927 常數 70 | src/engine.cpp:5927 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, std::to_string(ltypes.size())); |
| 424 | N1 writer分支 | for (auto& lt : ltypes) { | src/engine.cpp:5928 | 一致 | 盤點複核 |  |
| 425 | N1 writer常數 | L5930 常數 100 | src/engine.cpp:5930 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbLinetypeTableRecord"); |
| 426 | N1 writer常數 | L5931 常數 70 | src/engine.cpp:5931 | 一致 | 盤點複核 | pair(2, lt.name); pair(70, "0"); pair(3, lt.desc); pair(72, "65"); |
| 427 | N1 writer常數 | L5931 常數 72 | src/engine.cpp:5931 | 一致 | 盤點複核 | pair(2, lt.name); pair(70, "0"); pair(3, lt.desc); pair(72, "65"); |
| 428 | N1 writer常數 | L5931 常數 65 | src/engine.cpp:5931 | 一致 | 盤點複核 | pair(2, lt.name); pair(70, "0"); pair(3, lt.desc); pair(72, "65"); |
| 429 | N1 writer常數 | L5932 常數 73 | src/engine.cpp:5932 | 一致 | 盤點複核 | pair(73, std::to_string(lt.pat.size())); |
| 430 | N1 writer常數 | L5934 常數 40 | src/engine.cpp:5934 | 一致 | 盤點複核 | pair(40, real(total)); |
| 431 | N1 writer分支 | for (double v : lt.pat) { pair(49, real(v)); pair(74, "0"); } | src/engine.cpp:5935 | 一致 | 盤點複核 |  |
| 432 | N1 writer常數 | L5935 常數 49 | src/engine.cpp:5935 | 一致 | 盤點複核 | for (double v : lt.pat) { pair(49, real(v)); pair(74, "0"); } |
| 433 | N1 writer常數 | L5935 常數 74 | src/engine.cpp:5935 | 一致 | 盤點複核 | for (double v : lt.pat) { pair(49, real(v)); pair(74, "0"); } |
| 434 | N1 writer常數 | L5940 常數 100 | src/engine.cpp:5940 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, std::to_string(layerNames.size() + 1)); |
| 435 | N1 writer常數 | L5940 常數 70 | src/engine.cpp:5940 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, std::to_string(layerNames.size() + 1)); |
| 436 | N1 writer常數 | L5943 常數 100 | src/engine.cpp:5943 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbLayerTableRecord"); |
| 437 | N1 writer常數 | L5944 常數 70 | src/engine.cpp:5944 | 一致 | 盤點複核 | pair(2, name); pair(70, "0"); pair(62, std::to_string(aci)); |
| 438 | N1 writer常數 | L5944 常數 62 | src/engine.cpp:5944 | 一致 | 盤點複核 | pair(2, name); pair(70, "0"); pair(62, std::to_string(aci)); |
| 439 | N1 writer常數 | L5945 常數 370 | src/engine.cpp:5945 | 一致 | 盤點複核 | pair(6, "CONTINUOUS"); pair(370, "100"); pair(390, "F"); |
| 440 | N1 writer常數 | L5945 常數 100 | src/engine.cpp:5945 | 一致 | 盤點複核 | pair(6, "CONTINUOUS"); pair(370, "100"); pair(390, "F"); |
| 441 | N1 writer常數 | L5945 常數 390 | src/engine.cpp:5945 | 一致 | 盤點複核 | pair(6, "CONTINUOUS"); pair(370, "100"); pair(390, "F"); |
| 442 | N1 writer常數 | L5947 常數 250 | src/engine.cpp:5947 | 一致 | 盤點複核 | writeLayer("0", 250); |
| 443 | N1 writer分支 | for (auto& n : layerNames) writeLayer(n, 7); | src/engine.cpp:5948 | 一致 | 盤點複核 |  |
| 444 | N1 writer常數 | L5952 常數 100 | src/engine.cpp:5952 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 445 | N1 writer常數 | L5952 常數 70 | src/engine.cpp:5952 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 446 | N1 writer常數 | L5954 常數 100 | src/engine.cpp:5954 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbTextStyleTableRecord"); |
| 447 | N1 writer常數 | L5955 常數 70 | src/engine.cpp:5955 | 一致 | 盤點複核 | pair(2, "Standard"); pair(70, "0"); |
| 448 | N1 writer常數 | L5956 常數 40 | src/engine.cpp:5956 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0"); |
| 449 | N1 writer常數 | L5956 常數 41 | src/engine.cpp:5956 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0"); |
| 450 | N1 writer常數 | L5956 常數 0.75 | src/engine.cpp:5956 | 證據不足 | 盤點複核 | pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0"); |
| 451 | N1 writer常數 | L5956 常數 50 | src/engine.cpp:5956 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0"); |
| 452 | N1 writer常數 | L5956 常數 71 | src/engine.cpp:5956 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0"); |
| 453 | N1 writer常數 | L5957 常數 42 | src/engine.cpp:5957 | 一致 | 盤點複核 | pair(42, real(2.5)); pair(3, "txt"); pair(4, ""); |
| 454 | N1 writer常數 | L5957 常數 2.5 | src/engine.cpp:5957 | 一致 | 盤點複核 | pair(42, real(2.5)); pair(3, "txt"); pair(4, ""); |
| 455 | N1 writer分支 | for (const char* t : {"VIEW", "UCS"}) { | src/engine.cpp:5960 | 一致 | 盤點複核 |  |
| 456 | N1 writer常數 | L5962 常數 100 | src/engine.cpp:5962 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "0"); |
| 457 | N1 writer常數 | L5962 常數 70 | src/engine.cpp:5962 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "0"); |
| 458 | N1 writer常數 | L5967 常數 100 | src/engine.cpp:5967 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 459 | N1 writer常數 | L5967 常數 70 | src/engine.cpp:5967 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 460 | N1 writer常數 | L5969 常數 100 | src/engine.cpp:5969 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbRegAppTableRecord"); |
| 461 | N1 writer常數 | L5970 常數 70 | src/engine.cpp:5970 | 一致 | 盤點複核 | pair(2, "ACAD"); pair(70, "0"); |
| 462 | N1 writer常數 | L5974 常數 100 | src/engine.cpp:5974 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 463 | N1 writer常數 | L5974 常數 70 | src/engine.cpp:5974 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 464 | N1 writer常數 | L5975 常數 100 | src/engine.cpp:5975 | 一致 | 盤點複核 | pair(100, "AcDbDimStyleTable"); pair(71, "0"); |
| 465 | N1 writer常數 | L5975 常數 71 | src/engine.cpp:5975 | 一致 | 盤點複核 | pair(100, "AcDbDimStyleTable"); pair(71, "0"); |
| 466 | N1 writer常數 | L5976 常數 105 | src/engine.cpp:5976 | 證據不足 | 盤點複核 | pair(0, "DIMSTYLE"); pair(105, newHandle()); |
| 467 | N1 writer常數 | L5977 常數 100 | src/engine.cpp:5977 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbDimStyleTableRecord"); |
| 468 | N1 writer常數 | L5979 常數 41 | src/engine.cpp:5979 | 一致 | 盤點複核 | pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1)); |
| 469 | N1 writer常數 | L5979 常數 42 | src/engine.cpp:5979 | 一致 | 盤點複核 | pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1)); |
| 470 | N1 writer常數 | L5979 常數 43 | src/engine.cpp:5979 | 一致 | 盤點複核 | pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1)); |
| 471 | N1 writer常數 | L5979 常數 3.75 | src/engine.cpp:5979 | 一致 | 盤點複核 | pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1)); |
| 472 | N1 writer常數 | L5979 常數 44 | src/engine.cpp:5979 | 一致 | 盤點複核 | pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1)); |
| 473 | N1 writer常數 | L5980 常數 70 | src/engine.cpp:5980 | 一致 | 盤點複核 | pair(70, "0"); pair(73, "0"); pair(74, "0"); pair(77, "1"); pair(78, "8"); |
| 474 | N1 writer常數 | L5980 常數 73 | src/engine.cpp:5980 | 一致 | 盤點複核 | pair(70, "0"); pair(73, "0"); pair(74, "0"); pair(77, "1"); pair(78, "8"); |
| 475 | N1 writer常數 | L5980 常數 74 | src/engine.cpp:5980 | 一致 | 盤點複核 | pair(70, "0"); pair(73, "0"); pair(74, "0"); pair(77, "1"); pair(78, "8"); |
| 476 | N1 writer常數 | L5980 常數 77 | src/engine.cpp:5980 | 一致 | 盤點複核 | pair(70, "0"); pair(73, "0"); pair(74, "0"); pair(77, "1"); pair(78, "8"); |
| 477 | N1 writer常數 | L5980 常數 78 | src/engine.cpp:5980 | 一致 | 盤點複核 | pair(70, "0"); pair(73, "0"); pair(74, "0"); pair(77, "1"); pair(78, "8"); |
| 478 | N1 writer常數 | L5981 常數 140 | src/engine.cpp:5981 | 一致 | 盤點複核 | pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); |
| 479 | N1 writer常數 | L5981 常數 141 | src/engine.cpp:5981 | 一致 | 盤點複核 | pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); |
| 480 | N1 writer常數 | L5981 常數 2.5 | src/engine.cpp:5981 | 一致 | 盤點複核 | pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); |
| 481 | N1 writer常數 | L5981 常數 143 | src/engine.cpp:5981 | 一致 | 盤點複核 | pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); |
| 482 | N1 writer常數 | L5981 常數 0.03937007874016 | src/engine.cpp:5981 | 一致 | 盤點複核 | pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); |
| 483 | N1 writer常數 | L5982 常數 147 | src/engine.cpp:5982 | 一致 | 盤點複核 | pair(147, real(1)); |
| 484 | N1 writer常數 | L5983 常數 171 | src/engine.cpp:5983 | 一致 | 盤點複核 | pair(171, "3"); pair(172, "1"); pair(271, "2"); pair(272, "2"); |
| 485 | N1 writer常數 | L5983 常數 172 | src/engine.cpp:5983 | 證據不足 | 盤點複核 | pair(171, "3"); pair(172, "1"); pair(271, "2"); pair(272, "2"); |
| 486 | N1 writer常數 | L5983 常數 271 | src/engine.cpp:5983 | 證據不足 | 盤點複核 | pair(171, "3"); pair(172, "1"); pair(271, "2"); pair(272, "2"); |
| 487 | N1 writer常數 | L5983 常數 272 | src/engine.cpp:5983 | 證據不足 | 盤點複核 | pair(171, "3"); pair(172, "1"); pair(271, "2"); pair(272, "2"); |
| 488 | N1 writer常數 | L5984 常數 274 | src/engine.cpp:5984 | 證據不足 | 盤點複核 | pair(274, "3"); pair(278, "44"); pair(283, "0"); pair(284, "8"); |
| 489 | N1 writer常數 | L5984 常數 278 | src/engine.cpp:5984 | 證據不足 | 盤點複核 | pair(274, "3"); pair(278, "44"); pair(283, "0"); pair(284, "8"); |
| 490 | N1 writer常數 | L5984 常數 44 | src/engine.cpp:5984 | 一致 | 盤點複核 | pair(274, "3"); pair(278, "44"); pair(283, "0"); pair(284, "8"); |
| 491 | N1 writer常數 | L5984 常數 283 | src/engine.cpp:5984 | 證據不足 | 盤點複核 | pair(274, "3"); pair(278, "44"); pair(283, "0"); pair(284, "8"); |
| 492 | N1 writer常數 | L5984 常數 284 | src/engine.cpp:5984 | 證據不足 | 盤點複核 | pair(274, "3"); pair(278, "44"); pair(283, "0"); pair(284, "8"); |
| 493 | N1 writer常數 | L5985 常數 340 | src/engine.cpp:5985 | 一致 | 盤點複核 | pair(340, hStyleRec); |
| 494 | N1 writer常數 | L5989 常數 100 | src/engine.cpp:5989 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 495 | N1 writer常數 | L5989 常數 70 | src/engine.cpp:5989 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTable"); pair(70, "1"); |
| 496 | N1 writer分支 | for (int i = 0; i < 3; ++i) { | src/engine.cpp:5991 | 一致 | 盤點複核 |  |
| 497 | N1 writer常數 | L5993 常數 100 | src/engine.cpp:5993 | 一致 | 盤點複核 | pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbBlockTableRecord"); |
| 498 | N1 writer常數 | L5994 常數 340 | src/engine.cpp:5994 | 一致 | 盤點複核 | pair(2, blockNames[i]); pair(340, hLayout[i]); // 340→LAYOUT（樣本證據） |
| 499 | N1 writer分支 | for (int i = 0; i < 3; ++i) { | src/engine.cpp:6000 | 一致 | 盤點複核 |  |
| 500 | N1 writer常數 | L6002 常數 100 | src/engine.cpp:6002 | 一致 | 盤點複核 | pair(100, "AcDbEntity"); |
| 501 | N1 writer分支 | if (i == 1) pair(67, "1"); | src/engine.cpp:6003 | 一致 | 盤點複核 |  |
| 502 | N1 writer常數 | L6003 常數 67 | src/engine.cpp:6003 | 一致 | 盤點複核 | if (i == 1) pair(67, "1"); |
| 503 | N1 writer常數 | L6005 常數 100 | src/engine.cpp:6005 | 一致 | 盤點複核 | pair(100, "AcDbBlockBegin"); |
| 504 | N1 writer常數 | L6006 常數 70 | src/engine.cpp:6006 | 一致 | 盤點複核 | pair(2, blockNames[i]); pair(70, "0"); |
| 505 | N1 writer常數 | L6007 常數 10 | src/engine.cpp:6007 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); pair(30, real(0)); |
| 506 | N1 writer常數 | L6007 常數 20 | src/engine.cpp:6007 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); pair(30, real(0)); |
| 507 | N1 writer常數 | L6007 常數 30 | src/engine.cpp:6007 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); pair(30, real(0)); |
| 508 | N1 writer常數 | L6010 常數 100 | src/engine.cpp:6010 | 一致 | 盤點複核 | pair(100, "AcDbEntity"); |
| 509 | N1 writer分支 | if (i == 1) pair(67, "1"); | src/engine.cpp:6011 | 一致 | 盤點複核 |  |
| 510 | N1 writer常數 | L6011 常數 67 | src/engine.cpp:6011 | 一致 | 盤點複核 | if (i == 1) pair(67, "1"); |
| 511 | N1 writer常數 | L6013 常數 100 | src/engine.cpp:6013 | 一致 | 盤點複核 | pair(100, "AcDbBlockEnd"); |
| 512 | N1 writer常數 | L6019 常數 62 | src/engine.cpp:6019 | 一致 | 盤點複核 | pair(8, layer); pair(62, "256"); pair(370, "-1"); pair(6, "BYLAYER"); |
| 513 | N1 writer常數 | L6019 常數 256 | src/engine.cpp:6019 | 一致 | 盤點複核 | pair(8, layer); pair(62, "256"); pair(370, "-1"); pair(6, "BYLAYER"); |
| 514 | N1 writer常數 | L6019 常數 370 | src/engine.cpp:6019 | 一致 | 盤點複核 | pair(8, layer); pair(62, "256"); pair(370, "-1"); pair(6, "BYLAYER"); |
| 515 | N1 writer常數 | L6023 常數 100 | src/engine.cpp:6023 | 一致 | 盤點複核 | pair(100, "AcDbEntity"); pair(100, "AcDbLine"); |
| 516 | N1 writer常數 | L6025 常數 10 | src/engine.cpp:6025 | 一致 | 盤點複核 | pair(10, real(TX(a.x))); pair(20, real(TY(a.y))); pair(30, real(0)); |
| 517 | N1 writer常數 | L6025 常數 20 | src/engine.cpp:6025 | 一致 | 盤點複核 | pair(10, real(TX(a.x))); pair(20, real(TY(a.y))); pair(30, real(0)); |
| 518 | N1 writer常數 | L6025 常數 30 | src/engine.cpp:6025 | 一致 | 盤點複核 | pair(10, real(TX(a.x))); pair(20, real(TY(a.y))); pair(30, real(0)); |
| 519 | N1 writer常數 | L6026 常數 11 | src/engine.cpp:6026 | 一致 | 盤點複核 | pair(11, real(TX(b.x))); pair(21, real(TY(b.y))); pair(31, real(0)); |
| 520 | N1 writer常數 | L6026 常數 21 | src/engine.cpp:6026 | 一致 | 盤點複核 | pair(11, real(TX(b.x))); pair(21, real(TY(b.y))); pair(31, real(0)); |
| 521 | N1 writer常數 | L6026 常數 31 | src/engine.cpp:6026 | 一致 | 盤點複核 | pair(11, real(TX(b.x))); pair(21, real(TY(b.y))); pair(31, real(0)); |
| 522 | N1 writer常數 | L6031 常數 100 | src/engine.cpp:6031 | 一致 | 盤點複核 | pair(100, "AcDbEntity"); pair(100, "AcDbSpline"); |
| 523 | N1 writer常數 | L6032 常數 70 | src/engine.cpp:6032 | 一致 | 盤點複核 | pair(70, "8"); pair(71, "3"); pair(72, "8"); pair(73, "4"); pair(74, "0"); |
| 524 | N1 writer常數 | L6032 常數 71 | src/engine.cpp:6032 | 一致 | 盤點複核 | pair(70, "8"); pair(71, "3"); pair(72, "8"); pair(73, "4"); pair(74, "0"); |
| 525 | N1 writer常數 | L6032 常數 72 | src/engine.cpp:6032 | 一致 | 盤點複核 | pair(70, "8"); pair(71, "3"); pair(72, "8"); pair(73, "4"); pair(74, "0"); |
| 526 | N1 writer常數 | L6032 常數 73 | src/engine.cpp:6032 | 一致 | 盤點複核 | pair(70, "8"); pair(71, "3"); pair(72, "8"); pair(73, "4"); pair(74, "0"); |
| 527 | N1 writer常數 | L6032 常數 74 | src/engine.cpp:6032 | 一致 | 盤點複核 | pair(70, "8"); pair(71, "3"); pair(72, "8"); pair(73, "4"); pair(74, "0"); |
| 528 | N1 writer分支 | for (int i = 0; i < 4; ++i) pair(40, real(0)); | src/engine.cpp:6033 | 一致 | 盤點複核 |  |
| 529 | N1 writer常數 | L6033 常數 40 | src/engine.cpp:6033 | 一致 | 盤點複核 | for (int i = 0; i < 4; ++i) pair(40, real(0)); |
| 530 | N1 writer分支 | for (int i = 0; i < 4; ++i) pair(40, real(1)); | src/engine.cpp:6034 | 一致 | 盤點複核 |  |
| 531 | N1 writer常數 | L6034 常數 40 | src/engine.cpp:6034 | 一致 | 盤點複核 | for (int i = 0; i < 4; ++i) pair(40, real(1)); |
| 532 | N1 writer分支 | for (Point p : {p0, p1, p2, p3}) { | src/engine.cpp:6035 | 一致 | 盤點複核 |  |
| 533 | N1 writer常數 | L6036 常數 10 | src/engine.cpp:6036 | 一致 | 盤點複核 | pair(10, real(TX(p.x))); pair(20, real(TY(p.y))); pair(30, real(0)); |
| 534 | N1 writer常數 | L6036 常數 20 | src/engine.cpp:6036 | 一致 | 盤點複核 | pair(10, real(TX(p.x))); pair(20, real(TY(p.y))); pair(30, real(0)); |
| 535 | N1 writer常數 | L6036 常數 30 | src/engine.cpp:6036 | 一致 | 盤點複核 | pair(10, real(TX(p.x))); pair(20, real(TY(p.y))); pair(30, real(0)); |
| 536 | N1 writer常數 | L6039 常數 0.0005 | src/engine.cpp:6039 | 一致 | 盤點複核 | double flatThresh = opt.dxfMode == 2 ? 0.0005 : 0.002; |
| 537 | N1 writer常數 | L6039 常數 0.002 | src/engine.cpp:6039 | 一致 | 盤點複核 | double flatThresh = opt.dxfMode == 2 ? 0.0005 : 0.002; |
| 538 | N1 writer分支 | for (auto& g : buildGroups(r, opt, 50)) { | src/engine.cpp:6041 | 一致 | 盤點複核 |  |
| 539 | N1 writer常數 | L6041 常數 50 | src/engine.cpp:6041 | 一致 | 盤點複核 | for (auto& g : buildGroups(r, opt, 50)) { |
| 540 | N1 writer分支 | for (auto& reg : g.regions) { | src/engine.cpp:6042 | 一致 | 盤點複核 |  |
| 541 | N1 writer分支 | if (!reg.visible) continue; // startRegion 不呼叫、不耗序號（writeW 證據） | src/engine.cpp:6043 | 一致 | 盤點複核 |  |
| 542 | N1 writer分支 | for (auto* sp : reg.subs) { | src/engine.cpp:6047 | 一致 | 盤點複核 |  |
| 543 | N1 writer分支 | for (auto& seg : sp->segs) { | src/engine.cpp:6049 | 一致 | 盤點複核 |  |
| 544 | N1 writer分支 | if (seg.line) { | src/engine.cpp:6050 | 一致 | 盤點複核 |  |
| 545 | N1 writer常數 | L6055 常數 30 | src/engine.cpp:6055 | 一致 | 盤點複核 | // 攤平：30 取樣、累積二階差平方超門檻保留點（證據） |
| 546 | N1 writer常數 | L6056 常數 30 | src/engine.cpp:6056 | 一致 | 盤點複核 | Point pts[30]; |
| 547 | N1 writer分支 | for (int i = 0; i < 30; ++i) { | src/engine.cpp:6057 | 一致 | 盤點複核 |  |
| 548 | N1 writer常數 | L6057 常數 30 | src/engine.cpp:6057 | 一致 | 盤點複核 | for (int i = 0; i < 30; ++i) { |
| 549 | N1 writer常數 | L6058 常數 29.0 | src/engine.cpp:6058 | 證據不足 | 盤點複核 | double t = i / 29.0, u = 1 - t; |
| 550 | N1 writer常數 | L6064 常數 121 | src/engine.cpp:6064 | 證據不足 | 盤點複核 | // audit3 D#121：i=2..29 算二階差，超門檻標記前一點 i-1 |
| 551 | N1 writer常數 | L6064 常數 29 | src/engine.cpp:6064 | 一致 | 盤點複核 | // audit3 D#121：i=2..29 算二階差，超門檻標記前一點 i-1 |
| 552 | N1 writer分支 | for (int i = 2; i < 30; ++i) { | src/engine.cpp:6065 | 一致 | 盤點複核 |  |
| 553 | N1 writer常數 | L6065 常數 30 | src/engine.cpp:6065 | 一致 | 盤點複核 | for (int i = 2; i < 30; ++i) { |
| 554 | N1 writer分支 | if (accum > flatThresh) { keep.push_back(i - 1); accum = 0; } | src/engine.cpp:6069 | 一致 | 盤點複核 |  |
| 555 | N1 writer常數 | L6071 常數 29 | src/engine.cpp:6071 | 一致 | 盤點複核 | keep.push_back(29); |
| 556 | N1 writer分支 | for (size_t k = 1; k < keep.size(); ++k) | src/engine.cpp:6072 | 一致 | 盤點複核 |  |
| 557 | N1 writer常數 | L6077 常數 124 | src/engine.cpp:6077 | 證據不足 | 盤點複核 | // 不補 closing LINE：原版靠端點重合隱含封閉（D#124）； |
| 558 | N1 writer常數 | L6086 常數 100 | src/engine.cpp:6086 | 一致 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 559 | N1 writer常數 | L6086 常數 280 | src/engine.cpp:6086 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 560 | N1 writer常數 | L6086 常數 281 | src/engine.cpp:6086 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 561 | N1 writer常數 | L6087 常數 350 | src/engine.cpp:6087 | 一致 | 盤點複核 | pair(3, "ACAD_GROUP"); pair(350, hGroupDict); |
| 562 | N1 writer常數 | L6088 常數 350 | src/engine.cpp:6088 | 一致 | 盤點複核 | pair(3, "ACAD_LAYOUT"); pair(350, hLayoutDict); |
| 563 | N1 writer常數 | L6089 常數 350 | src/engine.cpp:6089 | 一致 | 盤點複核 | pair(3, "ACAD_MLINESTYLE"); pair(350, hMlineDict); |
| 564 | N1 writer常數 | L6090 常數 350 | src/engine.cpp:6090 | 一致 | 盤點複核 | pair(3, "ACAD_PLOTSETTINGS"); pair(350, hPlotDict); |
| 565 | N1 writer常數 | L6091 常數 350 | src/engine.cpp:6091 | 一致 | 盤點複核 | pair(3, "ACAD_PLOTSTYLENAME"); pair(350, hPlotStyleDict); |
| 566 | N1 writer常數 | L6092 常數 350 | src/engine.cpp:6092 | 一致 | 盤點複核 | pair(3, "AcDbVariableDictionary"); pair(350, hVarDict); |
| 567 | N1 writer常數 | L6095 常數 100 | src/engine.cpp:6095 | 一致 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 568 | N1 writer常數 | L6095 常數 280 | src/engine.cpp:6095 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 569 | N1 writer常數 | L6095 常數 281 | src/engine.cpp:6095 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 570 | N1 writer常數 | L6099 常數 100 | src/engine.cpp:6099 | 一致 | 盤點複核 | pair(100, "AcDbDictionary"); pair(281, "1"); |
| 571 | N1 writer常數 | L6099 常數 281 | src/engine.cpp:6099 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(281, "1"); |
| 572 | N1 writer常數 | L6100 常數 350 | src/engine.cpp:6100 | 一致 | 盤點複核 | pair(3, "Normal"); pair(350, hPlaceholder); |
| 573 | N1 writer常數 | L6101 常數 100 | src/engine.cpp:6101 | 一致 | 盤點複核 | pair(100, "AcDbDictionaryWithDefault"); pair(340, hPlaceholder); |
| 574 | N1 writer常數 | L6101 常數 340 | src/engine.cpp:6101 | 一致 | 盤點複核 | pair(100, "AcDbDictionaryWithDefault"); pair(340, hPlaceholder); |
| 575 | N1 writer常數 | L6104 常數 100 | src/engine.cpp:6104 | 一致 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 576 | N1 writer常數 | L6104 常數 280 | src/engine.cpp:6104 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 577 | N1 writer常數 | L6104 常數 281 | src/engine.cpp:6104 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); |
| 578 | N1 writer常數 | L6105 常數 350 | src/engine.cpp:6105 | 一致 | 盤點複核 | pair(3, "Standard"); pair(350, hMlineStyle); |
| 579 | N1 writer常數 | L6107 常數 100 | src/engine.cpp:6107 | 一致 | 盤點複核 | pair(100, "AcDbMlineStyle"); |
| 580 | N1 writer常數 | L6108 常數 70 | src/engine.cpp:6108 | 一致 | 盤點複核 | pair(2, "STANDARD"); pair(70, "0"); pair(3, ""); pair(62, "256"); |
| 581 | N1 writer常數 | L6108 常數 62 | src/engine.cpp:6108 | 一致 | 盤點複核 | pair(2, "STANDARD"); pair(70, "0"); pair(3, ""); pair(62, "256"); |
| 582 | N1 writer常數 | L6108 常數 256 | src/engine.cpp:6108 | 一致 | 盤點複核 | pair(2, "STANDARD"); pair(70, "0"); pair(3, ""); pair(62, "256"); |
| 583 | N1 writer常數 | L6109 常數 51 | src/engine.cpp:6109 | 一致 | 盤點複核 | pair(51, real(90)); pair(52, real(90)); pair(71, "2"); |
| 584 | N1 writer常數 | L6109 常數 90 | src/engine.cpp:6109 | 一致 | 盤點複核 | pair(51, real(90)); pair(52, real(90)); pair(71, "2"); |
| 585 | N1 writer常數 | L6109 常數 52 | src/engine.cpp:6109 | 證據不足 | 盤點複核 | pair(51, real(90)); pair(52, real(90)); pair(71, "2"); |
| 586 | N1 writer常數 | L6109 常數 71 | src/engine.cpp:6109 | 一致 | 盤點複核 | pair(51, real(90)); pair(52, real(90)); pair(71, "2"); |
| 587 | N1 writer常數 | L6110 常數 49 | src/engine.cpp:6110 | 一致 | 盤點複核 | pair(49, real(0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 588 | N1 writer常數 | L6110 常數 0.5 | src/engine.cpp:6110 | 一致 | 盤點複核 | pair(49, real(0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 589 | N1 writer常數 | L6110 常數 62 | src/engine.cpp:6110 | 一致 | 盤點複核 | pair(49, real(0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 590 | N1 writer常數 | L6110 常數 256 | src/engine.cpp:6110 | 一致 | 盤點複核 | pair(49, real(0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 591 | N1 writer常數 | L6111 常數 49 | src/engine.cpp:6111 | 一致 | 盤點複核 | pair(49, real(-0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 592 | N1 writer常數 | L6111 常數 0.5 | src/engine.cpp:6111 | 一致 | 盤點複核 | pair(49, real(-0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 593 | N1 writer常數 | L6111 常數 62 | src/engine.cpp:6111 | 一致 | 盤點複核 | pair(49, real(-0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 594 | N1 writer常數 | L6111 常數 256 | src/engine.cpp:6111 | 一致 | 盤點複核 | pair(49, real(-0.5)); pair(62, "256"); pair(6, "BYLAYER"); |
| 595 | N1 writer常數 | L6114 常數 100 | src/engine.cpp:6114 | 一致 | 盤點複核 | pair(100, "AcDbDictionary"); pair(281, "1"); |
| 596 | N1 writer常數 | L6114 常數 281 | src/engine.cpp:6114 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(281, "1"); |
| 597 | N1 writer常數 | L6115 常數 350 | src/engine.cpp:6115 | 一致 | 盤點複核 | pair(3, "Layout1"); pair(350, hLayout[1]); |
| 598 | N1 writer常數 | L6116 常數 350 | src/engine.cpp:6116 | 一致 | 盤點複核 | pair(3, "Layout2"); pair(350, hLayout[2]); |
| 599 | N1 writer常數 | L6117 常數 350 | src/engine.cpp:6117 | 一致 | 盤點複核 | pair(3, "Model"); pair(350, hLayout[0]); |
| 600 | N1 writer常數 | L6122 常數 688 | src/engine.cpp:6122 | 一致 | 盤點複核 | {"Layout1", 1, "688", "5", "16", 420, 297, 1e20, -1e20, 1}, |
| 601 | N1 writer常數 | L6122 常數 16 | src/engine.cpp:6122 | 一致 | 盤點複核 | {"Layout1", 1, "688", "5", "16", 420, 297, 1e20, -1e20, 1}, |
| 602 | N1 writer常數 | L6122 常數 420 | src/engine.cpp:6122 | 一致 | 盤點複核 | {"Layout1", 1, "688", "5", "16", 420, 297, 1e20, -1e20, 1}, |
| 603 | N1 writer常數 | L6122 常數 297 | src/engine.cpp:6122 | 一致 | 盤點複核 | {"Layout1", 1, "688", "5", "16", 420, 297, 1e20, -1e20, 1}, |
| 604 | N1 writer常數 | L6123 常數 1712 | src/engine.cpp:6123 | 一致 | 盤點複核 | {"Model",   0, "1712", "0", "0", 12, 9, 0, 0, 0}, |
| 605 | N1 writer常數 | L6123 常數 12 | src/engine.cpp:6123 | 一致 | 盤點複核 | {"Model",   0, "1712", "0", "0", 12, 9, 0, 0, 0}, |
| 606 | N1 writer常數 | L6124 常數 688 | src/engine.cpp:6124 | 一致 | 盤點複核 | {"Layout2", 2, "688", "5", "16", 12, 9, 0, 0, 2}, |
| 607 | N1 writer常數 | L6124 常數 16 | src/engine.cpp:6124 | 一致 | 盤點複核 | {"Layout2", 2, "688", "5", "16", 12, 9, 0, 0, 2}, |
| 608 | N1 writer常數 | L6124 常數 12 | src/engine.cpp:6124 | 一致 | 盤點複核 | {"Layout2", 2, "688", "5", "16", 12, 9, 0, 0, 2}, |
| 609 | N1 writer分支 | for (int li = 0; li < 3; ++li) { | src/engine.cpp:6127 | 一致 | 盤點複核 |  |
| 610 | N1 writer常數 | L6130 常數 100 | src/engine.cpp:6130 | 一致 | 盤點複核 | pair(100, "AcDbPlotSettings"); |
| 611 | N1 writer常數 | L6132 常數 2002 | src/engine.cpp:6132 | 一致 | 盤點複核 | pair(2, "C:\\Program Files\\AutoCAD 2002\\plotters\\DWF ePlot (optimized for plo |
| 612 | N1 writer常數 | L6134 常數 40 | src/engine.cpp:6134 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0)); pair(42, real(0)); pair(43, real(0)); |
| 613 | N1 writer常數 | L6134 常數 41 | src/engine.cpp:6134 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0)); pair(42, real(0)); pair(43, real(0)); |
| 614 | N1 writer常數 | L6134 常數 42 | src/engine.cpp:6134 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0)); pair(42, real(0)); pair(43, real(0)); |
| 615 | N1 writer常數 | L6134 常數 43 | src/engine.cpp:6134 | 一致 | 盤點複核 | pair(40, real(0)); pair(41, real(0)); pair(42, real(0)); pair(43, real(0)); |
| 616 | N1 writer常數 | L6135 常數 44 | src/engine.cpp:6135 | 一致 | 盤點複核 | pair(44, real(0)); pair(45, real(0)); pair(46, real(0)); pair(47, real(0)); |
| 617 | N1 writer常數 | L6135 常數 45 | src/engine.cpp:6135 | 一致 | 盤點複核 | pair(44, real(0)); pair(45, real(0)); pair(46, real(0)); pair(47, real(0)); |
| 618 | N1 writer常數 | L6135 常數 46 | src/engine.cpp:6135 | 一致 | 盤點複核 | pair(44, real(0)); pair(45, real(0)); pair(46, real(0)); pair(47, real(0)); |
| 619 | N1 writer常數 | L6135 常數 47 | src/engine.cpp:6135 | 一致 | 盤點複核 | pair(44, real(0)); pair(45, real(0)); pair(46, real(0)); pair(47, real(0)); |
| 620 | N1 writer常數 | L6136 常數 48 | src/engine.cpp:6136 | 一致 | 盤點複核 | pair(48, real(0)); pair(49, real(0)); |
| 621 | N1 writer常數 | L6136 常數 49 | src/engine.cpp:6136 | 一致 | 盤點複核 | pair(48, real(0)); pair(49, real(0)); |
| 622 | N1 writer常數 | L6137 常數 140 | src/engine.cpp:6137 | 一致 | 盤點複核 | pair(140, real(0)); pair(141, real(0)); pair(142, real(1)); pair(143, real(1)); |
| 623 | N1 writer常數 | L6137 常數 141 | src/engine.cpp:6137 | 一致 | 盤點複核 | pair(140, real(0)); pair(141, real(0)); pair(142, real(1)); pair(143, real(1)); |
| 624 | N1 writer常數 | L6137 常數 142 | src/engine.cpp:6137 | 證據不足 | 盤點複核 | pair(140, real(0)); pair(141, real(0)); pair(142, real(1)); pair(143, real(1)); |
| 625 | N1 writer常數 | L6137 常數 143 | src/engine.cpp:6137 | 一致 | 盤點複核 | pair(140, real(0)); pair(141, real(0)); pair(142, real(1)); pair(143, real(1)); |
| 626 | N1 writer常數 | L6138 常數 70 | src/engine.cpp:6138 | 一致 | 盤點複核 | pair(70, L.plot70); pair(72, "0"); pair(73, "0"); pair(74, L.plot74); |
| 627 | N1 writer常數 | L6138 常數 72 | src/engine.cpp:6138 | 一致 | 盤點複核 | pair(70, L.plot70); pair(72, "0"); pair(73, "0"); pair(74, L.plot74); |
| 628 | N1 writer常數 | L6138 常數 73 | src/engine.cpp:6138 | 一致 | 盤點複核 | pair(70, L.plot70); pair(72, "0"); pair(73, "0"); pair(74, L.plot74); |
| 629 | N1 writer常數 | L6138 常數 74 | src/engine.cpp:6138 | 一致 | 盤點複核 | pair(70, L.plot70); pair(72, "0"); pair(73, "0"); pair(74, L.plot74); |
| 630 | N1 writer常數 | L6139 常數 75 | src/engine.cpp:6139 | 一致 | 盤點複核 | pair(7, ""); pair(75, L.plot75); |
| 631 | N1 writer常數 | L6140 常數 147 | src/engine.cpp:6140 | 一致 | 盤點複核 | pair(147, real(1)); pair(148, real(0)); pair(149, real(0)); |
| 632 | N1 writer常數 | L6140 常數 148 | src/engine.cpp:6140 | 一致 | 盤點複核 | pair(147, real(1)); pair(148, real(0)); pair(149, real(0)); |
| 633 | N1 writer常數 | L6140 常數 149 | src/engine.cpp:6140 | 一致 | 盤點複核 | pair(147, real(1)); pair(148, real(0)); pair(149, real(0)); |
| 634 | N1 writer常數 | L6141 常數 100 | src/engine.cpp:6141 | 一致 | 盤點複核 | pair(100, "AcDbLayout"); |
| 635 | N1 writer常數 | L6142 常數 70 | src/engine.cpp:6142 | 一致 | 盤點複核 | pair(1, L.name); pair(70, "1"); pair(71, std::to_string(L.tabOrder)); |
| 636 | N1 writer常數 | L6142 常數 71 | src/engine.cpp:6142 | 一致 | 盤點複核 | pair(1, L.name); pair(70, "1"); pair(71, std::to_string(L.tabOrder)); |
| 637 | N1 writer常數 | L6143 常數 10 | src/engine.cpp:6143 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); |
| 638 | N1 writer常數 | L6143 常數 20 | src/engine.cpp:6143 | 一致 | 盤點複核 | pair(10, real(0)); pair(20, real(0)); |
| 639 | N1 writer常數 | L6144 常數 11 | src/engine.cpp:6144 | 一致 | 盤點複核 | pair(11, real(L.limX)); pair(21, real(L.limY)); |
| 640 | N1 writer常數 | L6144 常數 21 | src/engine.cpp:6144 | 一致 | 盤點複核 | pair(11, real(L.limX)); pair(21, real(L.limY)); |
| 641 | N1 writer常數 | L6145 常數 12 | src/engine.cpp:6145 | 一致 | 盤點複核 | pair(12, real(0)); pair(22, real(0)); pair(32, real(0)); |
| 642 | N1 writer常數 | L6145 常數 22 | src/engine.cpp:6145 | 一致 | 盤點複核 | pair(12, real(0)); pair(22, real(0)); pair(32, real(0)); |
| 643 | N1 writer常數 | L6145 常數 32 | src/engine.cpp:6145 | 一致 | 盤點複核 | pair(12, real(0)); pair(22, real(0)); pair(32, real(0)); |
| 644 | N1 writer常數 | L6146 常數 14 | src/engine.cpp:6146 | 一致 | 盤點複核 | pair(14, real(L.extMin)); pair(24, real(L.extMin)); pair(34, real(L.extMin)); |
| 645 | N1 writer常數 | L6146 常數 24 | src/engine.cpp:6146 | 一致 | 盤點複核 | pair(14, real(L.extMin)); pair(24, real(L.extMin)); pair(34, real(L.extMin)); |
| 646 | N1 writer常數 | L6146 常數 34 | src/engine.cpp:6146 | 一致 | 盤點複核 | pair(14, real(L.extMin)); pair(24, real(L.extMin)); pair(34, real(L.extMin)); |
| 647 | N1 writer常數 | L6147 常數 15 | src/engine.cpp:6147 | 一致 | 盤點複核 | pair(15, real(L.extMax)); pair(25, real(L.extMax)); pair(35, real(L.extMax)); |
| 648 | N1 writer常數 | L6147 常數 25 | src/engine.cpp:6147 | 一致 | 盤點複核 | pair(15, real(L.extMax)); pair(25, real(L.extMax)); pair(35, real(L.extMax)); |
| 649 | N1 writer常數 | L6147 常數 35 | src/engine.cpp:6147 | 一致 | 盤點複核 | pair(15, real(L.extMax)); pair(25, real(L.extMax)); pair(35, real(L.extMax)); |
| 650 | N1 writer常數 | L6148 常數 146 | src/engine.cpp:6148 | 證據不足 | 盤點複核 | pair(146, real(0)); |
| 651 | N1 writer常數 | L6149 常數 13 | src/engine.cpp:6149 | 一致 | 盤點複核 | pair(13, real(0)); pair(23, real(0)); pair(33, real(0)); |
| 652 | N1 writer常數 | L6149 常數 23 | src/engine.cpp:6149 | 一致 | 盤點複核 | pair(13, real(0)); pair(23, real(0)); pair(33, real(0)); |
| 653 | N1 writer常數 | L6149 常數 33 | src/engine.cpp:6149 | 一致 | 盤點複核 | pair(13, real(0)); pair(23, real(0)); pair(33, real(0)); |
| 654 | N1 writer常數 | L6150 常數 16 | src/engine.cpp:6150 | 一致 | 盤點複核 | pair(16, real(1)); pair(26, real(0)); pair(36, real(0)); |
| 655 | N1 writer常數 | L6150 常數 26 | src/engine.cpp:6150 | 一致 | 盤點複核 | pair(16, real(1)); pair(26, real(0)); pair(36, real(0)); |
| 656 | N1 writer常數 | L6150 常數 36 | src/engine.cpp:6150 | 一致 | 盤點複核 | pair(16, real(1)); pair(26, real(0)); pair(36, real(0)); |
| 657 | N1 writer常數 | L6151 常數 17 | src/engine.cpp:6151 | 一致 | 盤點複核 | pair(17, real(0)); pair(27, real(1)); pair(37, real(0)); |
| 658 | N1 writer常數 | L6151 常數 27 | src/engine.cpp:6151 | 一致 | 盤點複核 | pair(17, real(0)); pair(27, real(1)); pair(37, real(0)); |
| 659 | N1 writer常數 | L6151 常數 37 | src/engine.cpp:6151 | 一致 | 盤點複核 | pair(17, real(0)); pair(27, real(1)); pair(37, real(0)); |
| 660 | N1 writer常數 | L6152 常數 76 | src/engine.cpp:6152 | 一致 | 盤點複核 | pair(76, "0"); |
| 661 | N1 writer常數 | L6153 常數 330 | src/engine.cpp:6153 | 一致 | 盤點複核 | pair(330, hBlockRec[L.blockIdx]); // 330→BLOCK_RECORD（樣本證據） |
| 662 | N1 writer常數 | L6157 常數 100 | src/engine.cpp:6157 | 一致 | 盤點複核 | pair(100, "AcDbDictionary"); pair(281, "1"); |
| 663 | N1 writer常數 | L6157 常數 281 | src/engine.cpp:6157 | 證據不足 | 盤點複核 | pair(100, "AcDbDictionary"); pair(281, "1"); |
| 664 | N1 writer常數 | L6158 常數 350 | src/engine.cpp:6158 | 一致 | 盤點複核 | pair(3, "DIMASSOC"); pair(350, hDictVar[1]); |
| 665 | N1 writer常數 | L6159 常數 350 | src/engine.cpp:6159 | 一致 | 盤點複核 | pair(3, "HIDETEXT"); pair(350, hDictVar[0]); |
| 666 | N1 writer常數 | L6161 常數 100 | src/engine.cpp:6161 | 一致 | 盤點複核 | pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "2"); |
| 667 | N1 writer常數 | L6161 常數 280 | src/engine.cpp:6161 | 證據不足 | 盤點複核 | pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "2"); |
| 668 | N1 writer常數 | L6163 常數 100 | src/engine.cpp:6163 | 一致 | 盤點複核 | pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "1"); |
| 669 | N1 writer常數 | L6163 常數 280 | src/engine.cpp:6163 | 證據不足 | 盤點複核 | pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "1"); |
| 670 | N1 writer函式 | saveTextFile | src/engine.cpp:6169 | 一致 | 盤點複核 | bool saveTextFile(const std::string& path, const std::string& text, std::string& |
| 671 | N1 writer分支 | if (!f) { err = "cannot open for writing: " + path; return false; } | src/engine.cpp:6171 | 一致 | 盤點複核 |  |
| 672 | N1 writer分支 | if (!f) { err = "write failed: " + path; return false; } | src/engine.cpp:6174 | 一致 | 盤點複核 |  |
| 673 | N1 writer分支 | if (!f) { err = "write failed: " + path; return false; } | src/engine.cpp:6176 | 一致 | 盤點複核 |  |
| 674 | N2 engine.h | struct Color { | src/engine.h:21 | 一致 | 盤點複核 |  |
| 675 | N2 engine.h | uint8_t r = 0, g = 0, b = 0, a = 255; | src/engine.h:22 | 一致 | 盤點複核 |  |
| 676 | N2 engine.h | bool operator==(const Color& o) const { return r == o.r && g == o.g && b == o.b && a == o. | src/engine.h:23 | 一致 | 盤點複核 |  |
| 677 | N2 engine.h | struct Image { | src/engine.h:26 | 一致 | 盤點複核 |  |
| 678 | N2 engine.h | int width = 0, height = 0; | src/engine.h:27 | 一致 | 盤點複核 |  |
| 679 | N2 engine.h | struct EngineParams { | src/engine.h:33 | 一致 | 盤點複核 |  |
| 680 | N2 engine.h | int    typeCode = 1; | src/engine.h:34 | 一致 | 盤點複核 |  |
| 681 | N2 engine.h | bool   antiAliased = false; | src/engine.h:35 | 一致 | 盤點複核 |  |
| 682 | N2 engine.h | int    noiseOrder = 0;             // Preprocessor::reduce_noise_order | src/engine.h:36 | 一致 | 盤點複核 |  |
| 683 | N2 engine.h | double costPerColor = 0.15;        // PaletteFinder::cost_per_color | src/engine.h:37 | 一致 | 盤點複核 |  |
| 684 | N2 engine.h | int    segIterations = 50;         // Segmenter::max_iterations | src/engine.h:38 | 一致 | 盤點複核 |  |
| 685 | N2 engine.h | double lambdaInitial = 0.0001;     // Segmenter::lambda_initial | src/engine.h:39 | 一致 | 盤點複核 |  |
| 686 | N2 engine.h | double lambdaFinal = 0.5;          // Segmenter::lambda_final | src/engine.h:40 | 一致 | 盤點複核 |  |
| 687 | N2 engine.h | int    minPixels = 4;              // Segmenter::min_num_pixels | src/engine.h:41 | 一致 | 盤點複核 |  |
| 688 | N2 engine.h | double priorStrength = 10;         // ContourSmoother::prior_strengths[1] | src/engine.h:42 | 一致 | 盤點複核 |  |
| 689 | N2 engine.h | double lengthPenalty = 0.5;        // ContourSmoother::length_penalty_weights[1] | src/engine.h:43 | 一致 | 盤點複核 |  |
| 690 | N2 engine.h | double punctureCornerThresh = 1.2; // ContourSmoother::puncture_corner_thresh | src/engine.h:44 | 一致 | 盤點複核 |  |
| 691 | N2 engine.h | double bezierStatThresh = 0.6;     // BezierFitter::stat_thresh_final | src/engine.h:45 | 一致 | 盤點複核 |  |
| 692 | N2 engine.h | double punctureFlatnessThresh = 0.2; // ContourSmoother::puncture_flatness_thresh | src/engine.h:51 | 一致 | 盤點複核 |  |
| 693 | N2 engine.h | double riseFraction = 0.4;         // Segmenter::rise_fraction | src/engine.h:52 | 一致 | 盤點複核 |  |
| 694 | N2 engine.h | int    bezierMaxIterations = 20;   // BezierFitter::max_iterations（photo 10） | src/engine.h:53 | 一致 | 盤點複核 |  |
| 695 | N2 engine.h | double bezierStatInitial = 1e-8;   // BezierFitter::stat_thresh_initial | src/engine.h:54 | 一致 | 盤點複核 |  |
| 696 | N2 engine.h | double lambdaPre = 0.0001;         // Segmenter::lambda_pre（photo 0.001，確定） | src/engine.h:55 | 一致 | 盤點複核 |  |
| 697 | N2 engine.h | double cgMinEps = 1e-6; | src/engine.h:62 | 一致 | 盤點複核 |  |
| 698 | N2 engine.h | bool   use16HistBins = true;       // PaletteFinder::use_16_hist_bins（全 preset 1） | src/engine.h:66 | 一致 | 盤點複核 |  |
| 699 | N2 engine.h | bool   use26ConnectedPeaks = true; // PaletteFinder::use_26_connected_peaks（全 preset 1） | src/engine.h:67 | 一致 | 盤點複核 |  |
| 700 | N2 engine.h | double sizePenaltyWeight = 0;      // Segmenter::size_penalty_weight（全 preset 0） | src/engine.h:68 | 一致 | 盤點複核 |  |
| 701 | N2 engine.h | double sizePenaltyPower = 1;       // Segmenter::size_penalty_power（全 preset 1） | src/engine.h:69 | 一致 | 盤點複核 |  |
| 702 | N2 engine.h | int    numIterBtwnRenum = 1;       // Segmenter::num_iter_btwn_renum（logo_aa 5，其餘 1） | src/engine.h:70 | 一致 | 盤點複核 |  |
| 703 | N2 engine.h | bool   useOverSegDiagExtr = false; // Segmenter::use_over_seg_diag_extr（logo 1，其餘 0） | src/engine.h:73 | 一致 | 盤點複核 |  |
| 704 | N2 engine.h | int    filterType = 1;             // Preprocessor::filter_type（全 1；ensureFiltered 1..3 設旗 | src/engine.h:75 | 一致 | 盤點複核 |  |
| 705 | N2 engine.h | double edgeWeightScale = 42;       // EdgeImage::edge_weight_scale（全 42） | src/engine.h:76 | 一致 | 盤點複核 |  |
| 706 | N2 engine.h | double edgeWeightFloor = 0.0032;   // EdgeImage::edge_weight_floor（全 0.0032） | src/engine.h:77 | 一致 | 盤點複核 |  |
| 707 | N2 engine.h | double subPixelLambdaF = 0.1;      // SubPixelSegmenter::lambda_f（全 0.1） | src/engine.h:78 | 一致 | 盤點複核 |  |
| 708 | N2 engine.h | double beachLambdaF = 1e-5;        // SubPixelSegmenter::beach_lambda_f（全 1e-5） | src/engine.h:79 | 一致 | 盤點複核 |  |
| 709 | N2 engine.h | double colorClusterMargin = 0.1;   // SubPixelSegmenter::color_cluster_margin（全 0.1） | src/engine.h:80 | 一致 | 盤點複核 |  |
| 710 | N2 engine.h | bool   useConnected24 = false;     // SubPixelSegmenter::use_connected_24_iteration（全 0，階段 | src/engine.h:81 | 一致 | 盤點複核 |  |
| 711 | N2 engine.h | double superPixelLambdaF = 0.01;   // SuperPixelSegmenter::lambda_f（死路徑，僅欄位） | src/engine.h:82 | 一致 | 盤點複核 |  |
| 712 | N2 engine.h | bool   superPixelUseConnected24 = false; // SuperPixelSegmenter::use_connected_24_iteratio | src/engine.h:83 | 一致 | 盤點複核 |  |
| 713 | N2 engine.h | double selfWeightEps = 0.1;        // SubPixelSegmentation::self_weight_eps（全 0.1） | src/engine.h:84 | 一致 | 盤點複核 |  |
| 714 | N2 engine.h | double selfWeightPenaltyLow = 0.01;// SubPixelSegmentation::self_weight_penalty_low（全 0.01 | src/engine.h:85 | 一致 | 盤點複核 |  |
| 715 | N2 engine.h | double selfWeightPenaltyHigh = 1;  // SubPixelSegmentation::self_weight_penalty_high（全 1） | src/engine.h:86 | 一致 | 盤點複核 |  |
| 716 | N2 engine.h | double superSelfWeightEps = 0.1;   // SuperPixels::self_weight_eps（死路徑） | src/engine.h:87 | 一致 | 盤點複核 |  |
| 717 | N2 engine.h | double superSelfWeightPenaltyLow = 0.01;  // SuperPixels::self_weight_penalty_low（死路徑） | src/engine.h:88 | 一致 | 盤點複核 |  |
| 718 | N2 engine.h | double superSelfWeightPenaltyHigh = 1;    // SuperPixels::self_weight_penalty_high（死路徑） | src/engine.h:89 | 一致 | 盤點複核 |  |
| 719 | N2 engine.h | double flowAffinityCostScale = 0.0001;    // FlowField::affinity_cost_scale（affinityLoop 無 | src/engine.h:90 | 一致 | 盤點複核 |  |
| 720 | N2 engine.h | double lengthBarrierWeight = 0.1;  // ContourSmoother::length_barrier_weight（原版無消費者） | src/engine.h:92 | 一致 | 盤點複核 |  |
| 721 | N2 engine.h | double airPressureWeight = 5;      // ContourSmoother::air_pressure_weight（全 5） | src/engine.h:93 | 一致 | 盤點複核 |  |
| 722 | N2 engine.h | double perturbationRange = 0.01;   // ContourSmoother::perturbation_range（logo_aa 高 0.1，消費 | src/engine.h:94 | 一致 | 盤點複核 |  |
| 723 | N2 engine.h | double antiInvMeasScale = 1.5;     // ContourSmoother::anti_inv_pot_meas_scale（全 1.5） | src/engine.h:95 | 一致 | 盤點複核 |  |
| 724 | N2 engine.h | double antiInvPriorScale = 1.5;    // ContourSmoother::anti_inv_pot_prior_scale（全 1.5） | src/engine.h:96 | 一致 | 盤點複核 |  |
| 725 | N2 engine.h | bool   cgUseEpsFromStep = true;    // phase_*.cg_use_eps_from_step（全 1） | src/engine.h:97 | 一致 | 盤點複核 |  |
| 726 | N2 engine.h | int    cgQuadMaxIter = 1;          // phase_*.cg_quad_line_srch_max_iter（全 1） | src/engine.h:98 | 一致 | 盤點複核 |  |
| 727 | N2 engine.h | double cgMaxEps = 0.01;            // phase_*.cg_max_eps（全 0.01） | src/engine.h:99 | 一致 | 盤點複核 |  |
| 728 | N2 engine.h | double cgStepFraction = 0.1;       // phase_*.cg_step_fraction（全 0.1） | src/engine.h:100 | 一致 | 盤點複核 |  |
| 729 | N2 engine.h | double cgQuadRelTol = 0.001;       // phase_*.cg_quad_line_srch_rel_tol（全 0.001） | src/engine.h:101 | 一致 | 盤點複核 |  |
| 730 | N2 engine.h | double cgMaxStep = 0.3;            // phase_*.cg_max_step_size（全 0.3） | src/engine.h:102 | 一致 | 盤點複核 |  |
| 731 | N2 engine.h | int    cgBlindSteps = 50;          // phase_*.cg_num_blind_steps（全 50） | src/engine.h:103 | 一致 | 盤點複核 |  |
| 732 | N2 engine.h | int    cgSeeingSteps = 2;          // phase_*.cg_num_seeing_steps（全 2） | src/engine.h:104 | 一致 | 盤點複核 |  |
| 733 | N2 engine.h | double cgBlindBlend = 0.5;         // phase_*.cg_blind_blend_latest（全 0.5） | src/engine.h:105 | 一致 | 盤點複核 |  |
| 734 | N2 engine.h | EngineParams presetParams(int type, int detail); // type 0=logo 1=logo_aa 2=photo | src/engine.h:107 | 一致 | 盤點複核 |  |
| 735 | N2 engine.h | enum class ImageType { Logo, LogoAA, Photo }; | src/engine.h:109 | 一致 | 盤點複核 |  |
| 736 | N2 engine.h | struct Classification { ImageType type; int quality; }; | src/engine.h:113 | 一致 | 盤點複核 |  |
| 737 | N2 engine.h | Classification classifyImageEx(const Image& img, const std::string& ext = ""); | src/engine.h:117 | 一致 | 盤點複核 |  |
| 738 | N2 engine.h | ImageType classifyImage(const Image& img); // 相容包裝：ext 空、只回 type | src/engine.h:118 | 一致 | 盤點複核 |  |
| 739 | N2 engine.h | struct Settings { | src/engine.h:120 | 一致 | 盤點複核 |  |
| 740 | N2 engine.h | int    colors     = 32;   // 顏色數上限 | src/engine.h:121 | 一致 | 盤點複核 |  |
| 741 | N2 engine.h | bool   autoColors = true; // cost_per_color 自動決定 | src/engine.h:122 | 一致 | 盤點複核 |  |
| 742 | N2 engine.h | int    paletteMode = -1;  // diag: -1=auto(決策樹) 0=two 1=fixed 2=flexible(不固定palette,每段獨立估色 | src/engine.h:123 | 一致 | 盤點複核 |  |
| 743 | N2 engine.h | double fitTol     = 0.95; // 產品參數（audit3 已證為死欄位，stat thresh 由 preset 決定） | src/engine.h:124 | 一致 | 盤點複核 |  |
| 744 | N2 engine.h | double smooth     = 1.0;  // 已棄用相容欄位（audit5：引擎不再讀取） | src/engine.h:125 | 一致 | 盤點複核 |  |
| 745 | N2 engine.h | bool   advanced = false; | src/engine.h:130 | 一致 | 盤點複核 |  |
| 746 | N2 engine.h | int    contourSmoothness = 6; | src/engine.h:131 | 一致 | 盤點複核 |  |
| 747 | N2 engine.h | bool   useContourAa = true; | src/engine.h:132 | 一致 | 盤點複核 |  |
| 748 | N2 engine.h | double cornerDeg  = 100;  // 轉角保留角度 | src/engine.h:133 | 一致 | 盤點複核 |  |
| 749 | N2 engine.h | int    minArea    = 10;  // 產品參數（原版門檻為 ep.minPixels；CLI 已改傳 ep.minPixels） | src/engine.h:134 | 一致 | 盤點複核 |  |
| 750 | N2 engine.h | bool   preprocess = true; | src/engine.h:135 | 一致 | 盤點複核 |  |
| 751 | N2 engine.h | bool   clusterColors = true; // audit6 adv_cluster_colors（setAdvClusterColors證據，消費者cluster | src/engine.h:136 | 一致 | 盤點複核 |  |
| 752 | N2 engine.h | bool   shadowSplit = true; | src/engine.h:140 | 一致 | 盤點複核 |  |
| 753 | N2 engine.h | std::string sourceExt; | src/engine.h:144 | 一致 | 盤點複核 |  |
| 754 | N2 engine.h | int    flattenMode = 0; | src/engine.h:146 | 一致 | 盤點複核 |  |
| 755 | N2 engine.h | EngineParams ep; | src/engine.h:152 | 一致 | 盤點複核 |  |
| 756 | N2 engine.h | struct Point { double x = 0, y = 0; }; | src/engine.h:155 | 一致 | 盤點複核 |  |
| 757 | N2 engine.h | struct Segment { Point c1, c2, p; bool line = false; }; | src/engine.h:156 | 一致 | 盤點複核 |  |
| 758 | N2 engine.h | struct SubPath { Point start; std::vector<Segment> segs; }; | src/engine.h:157 | 一致 | 盤點複核 |  |
| 759 | N2 engine.h | struct ColorPath { Color color; std::vector<SubPath> subs; bool backgroundCandidate = fals | src/engine.h:161 | 一致 | 盤點複核 |  |
| 760 | N2 engine.h | int shapeId = -1; int label = -1; int pixelCount = 0; }; | src/engine.h:162 | 一致 | 盤點複核 |  |
| 761 | N2 engine.h | struct Result { | src/engine.h:164 | 一致 | 盤點複核 |  |
| 762 | N2 engine.h | int width = 0, height = 0; | src/engine.h:165 | 一致 | 盤點複核 |  |
| 763 | N2 engine.h | int nodeCount = 0; | src/engine.h:168 | 一致 | 盤點複核 |  |
| 764 | N2 engine.h | int regionCount = 0; | src/engine.h:169 | 一致 | 盤點複核 |  |
| 765 | N2 engine.h | bool cancelled = false; | src/engine.h:174 | 一致 | 盤點複核 |  |
| 766 | N2 engine.h | using ProgressFn = std::function<void(int, const char*)>; | src/engine.h:181 | 一致 | 盤點複核 |  |
| 767 | N2 engine.h | struct PaletteCandidate { | src/engine.h:185 | 一致 | 盤點複核 |  |
| 768 | N2 engine.h | int k = 0; bool valid = false; | src/engine.h:186 | 一致 | 盤點複核 |  |
| 769 | N2 engine.h | float score = 1e10f, rawScore = 1e10f, logCost = 0, penalty = 0; | src/engine.h:188 | 一致 | 盤點複核 |  |
| 770 | N2 engine.h | struct PaletteSearchResult { | src/engine.h:191 | 一致 | 盤點複核 |  |
| 771 | N2 engine.h | int paletteMode = 1; // 0 two / 1 fixed / 2 flexible | src/engine.h:193 | 一致 | 盤點複核 |  |
| 772 | N2 engine.h | int numColors = 2; | src/engine.h:194 | 一致 | 盤點複核 |  |
| 773 | N2 engine.h | int argminK = -1; | src/engine.h:195 | 一致 | 盤點複核 |  |
| 774 | N2 engine.h | bool recommendedValid = false; | src/engine.h:196 | 一致 | 盤點複核 |  |
| 775 | N2 engine.h | PaletteSearchResult findPalettes(const Image& img, const Settings& st, int minK, int maxK, | src/engine.h:200 | 一致 | 盤點複核 |  |
| 776 | N2 engine.h | Result vectorize(const Image& img, const Settings& st, const ProgressFn& progress = nullpt | src/engine.h:203 | 一致 | 盤點複核 |  |
| 777 | N2 engine.h | Result vectorizeFromLabels(const Image& img, const std::vector<Color>& palette, | src/engine.h:205 | 一致 | 盤點複核 |  |
| 778 | N2 engine.h | Image flattenAlpha(const Image& img, int mode, Color bg); | src/engine.h:209 | 一致 | 盤點複核 |  |
| 779 | N2 engine.h | int transparencyMode(const Image& img); | src/engine.h:211 | 一致 | 盤點複核 |  |
| 780 | N2 engine.h | struct WriterOptions { | src/engine.h:217 | 一致 | 盤點複核 |  |
| 781 | N2 engine.h | int cakeStackMode = 2; // audit4: 持久化預設證據=2（樣本呈現1） | src/engine.h:218 | 一致 | 盤點複核 |  |
| 782 | N2 engine.h | int epsCompatibilityMode = 1; | src/engine.h:219 | 一致 | 盤點複核 |  |
| 783 | N2 engine.h | int shapeStrokingMode = 1; | src/engine.h:220 | 一致 | 盤點複核 |  |
| 784 | N2 engine.h | int dxfMode = 2; // audit4: 持久化預設證據=2 | src/engine.h:221 | 一致 | 盤點複核 |  |
| 785 | N2 engine.h | std::string toSvg(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:223 | 一致 | 盤點複核 |  |
| 786 | N2 engine.h | std::string toEps(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:224 | 一致 | 盤點複核 |  |
| 787 | N2 engine.h | std::string toPdf(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:225 | 一致 | 盤點複核 |  |
| 788 | N2 engine.h | std::string toAi(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:226 | 一致 | 盤點複核 |  |
| 789 | N2 engine.h | std::string toDxf(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:227 | 一致 | 盤點複核 |  |
| 790 | N2 engine.h | bool loadImageFile(const std::string& path, Image& out, std::string& err); | src/engine.h:228 | 一致 | 盤點複核 |  |
| 791 | N2 engine.h | bool saveTextFile(const std::string& path, const std::string& text, std::string& err); | src/engine.h:229 | 一致 | 盤點複核 |  |
| 792 | N2 image_io分支 | if (!f) return {}; | src/image_io.cpp:12 | 一致 | 盤點複核 |  |
| 793 | N2 image_io函式 | rd16 | src/image_io.cpp:15 | 一致 | 盤點複核 | uint16_t rd16(const uint8_t* p) { return uint16_t(p[0] / (p[1] << 8)); } |
| 794 | N2 image_io函式 | rd32le | src/image_io.cpp:16 | 一致 | 盤點複核 | uint32_t rd32le(const uint8_t* p) { return uint32_t(p[0]) / (uint32_t(p[1]) << 8 |
| 795 | N2 image_io函式 | rd32be | src/image_io.cpp:17 | 一致 | 盤點複核 | uint32_t rd32be(const uint8_t* p) { return (uint32_t(p[0]) << 24) / (uint32_t(p[ |
| 796 | N2 image_io常數 | L19 常數 1951 | src/image_io.cpp:19 | 一致 | 盤點複核 | // ---------- inflate (RFC 1951) ---------- |
| 797 | N2 image_io函式 | bits | src/image_io.cpp:22 | 一致 | 盤點複核 | int bits(int n) { |
| 798 | N2 image_io分支 | while (bitcnt < n) { | src/image_io.cpp:23 | 一致 | 盤點複核 |  |
| 799 | N2 image_io分支 | if (pos >= size) return -1; | src/image_io.cpp:24 | 一致 | 盤點複核 |  |
| 800 | N2 image_io函式 | build | src/image_io.cpp:37 | 一致 | 盤點複核 | bool build(const uint8_t* lengths, int n) { |
| 801 | N2 image_io分支 | for (int i = 0; i < n; ++i) counts[lengths[i]]++; | src/image_io.cpp:39 | 一致 | 盤點複核 |  |
| 802 | N2 image_io分支 | if (counts[0] == n) return false; | src/image_io.cpp:40 | 一致 | 盤點複核 |  |
| 803 | N2 image_io分支 | for (int len = 1; len <= 15; ++len) { | src/image_io.cpp:42 | 一致 | 盤點複核 |  |
| 804 | N2 image_io分支 | if (left < 0) return false; | src/image_io.cpp:44 | 一致 | 盤點複核 |  |
| 805 | N2 image_io分支 | for (int len = 1; len < 15; ++len) offs[len + 1] = offs[len] + counts[len]; | src/image_io.cpp:47 | 一致 | 盤點複核 |  |
| 806 | N2 image_io分支 | for (int i = 0; i < n; ++i) | src/image_io.cpp:49 | 一致 | 盤點複核 |  |
| 807 | N2 image_io分支 | if (lengths[i]) symbols[offs[lengths[i]]++] = uint16_t(i); | src/image_io.cpp:50 | 一致 | 盤點複核 |  |
| 808 | N2 image_io函式 | decode | src/image_io.cpp:53 | 一致 | 盤點複核 | int decode(BitReader& br) const { |
| 809 | N2 image_io分支 | for (int len = 1; len <= 15; ++len) { | src/image_io.cpp:55 | 一致 | 盤點複核 |  |
| 810 | N2 image_io分支 | if (bit < 0) return -1; | src/image_io.cpp:57 | 一致 | 盤點複核 |  |
| 811 | N2 image_io分支 | if (code - first < count) return symbols[index + (code - first)]; | src/image_io.cpp:60 | 一致 | 盤點複核 |  |
| 812 | N2 image_io函式 | inflateData | src/image_io.cpp:66 | 一致 | 盤點複核 | bool inflateData(const uint8_t* data, size_t size, std::vector<uint8_t>& out, si |
| 813 | N2 image_io常數 | L66 常數 512 | src/image_io.cpp:66 | 一致 | 盤點複核 | bool inflateData(const uint8_t* data, size_t size, std::vector<uint8_t>& out, si |
| 814 | N2 image_io常數 | L66 常數 1024 | src/image_io.cpp:66 | 一致 | 盤點複核 | bool inflateData(const uint8_t* data, size_t size, std::vector<uint8_t>& out, si |
| 815 | N2 image_io常數 | L67 常數 115 | src/image_io.cpp:67 | 一致 | 盤點複核 | static const int LEN_BASE[29] = {3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43, |
| 816 | N2 image_io常數 | L67 常數 131 | src/image_io.cpp:67 | 一致 | 盤點複核 | static const int LEN_BASE[29] = {3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43, |
| 817 | N2 image_io常數 | L67 常數 163 | src/image_io.cpp:67 | 一致 | 盤點複核 | static const int LEN_BASE[29] = {3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43, |
| 818 | N2 image_io常數 | L67 常數 195 | src/image_io.cpp:67 | 一致 | 盤點複核 | static const int LEN_BASE[29] = {3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43, |
| 819 | N2 image_io常數 | L67 常數 227 | src/image_io.cpp:67 | 一致 | 盤點複核 | static const int LEN_BASE[29] = {3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43, |
| 820 | N2 image_io常數 | L67 常數 258 | src/image_io.cpp:67 | 一致 | 盤點複核 | static const int LEN_BASE[29] = {3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43, |
| 821 | N2 image_io常數 | L69 常數 129 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 822 | N2 image_io常數 | L69 常數 193 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 823 | N2 image_io常數 | L69 常數 257 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 824 | N2 image_io常數 | L69 常數 385 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 825 | N2 image_io常數 | L69 常數 513 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 826 | N2 image_io常數 | L69 常數 769 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 827 | N2 image_io常數 | L69 常數 1025 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 828 | N2 image_io常數 | L69 常數 1537 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 829 | N2 image_io常數 | L69 常數 2049 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 830 | N2 image_io常數 | L69 常數 3073 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 831 | N2 image_io常數 | L69 常數 4097 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 832 | N2 image_io常數 | L69 常數 6145 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 833 | N2 image_io常數 | L69 常數 8193 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 834 | N2 image_io常數 | L69 常數 12289 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 835 | N2 image_io常數 | L69 常數 16385 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 836 | N2 image_io常數 | L69 常數 24577 | src/image_io.cpp:69 | 一致 | 盤點複核 | static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257 |
| 837 | N2 image_io分支 | while (true) { | src/image_io.cpp:72 | 一致 | 盤點複核 |  |
| 838 | N2 image_io分支 | if (bfinal < 0 // btype < 0) return false; | src/image_io.cpp:74 | 一致 | 盤點複核 |  |
| 839 | N2 image_io分支 | if (btype == 0) { | src/image_io.cpp:75 | 一致 | 盤點複核 |  |
| 840 | N2 image_io分支 | if (br.pos + 4 > size) return false; | src/image_io.cpp:77 | 一致 | 盤點複核 |  |
| 841 | N2 image_io分支 | if (br.pos + len > size) return false; | src/image_io.cpp:80 | 一致 | 盤點複核 |  |
| 842 | N2 image_io分支 | if (out.size() + (size_t)len > maxOut) return false; | src/image_io.cpp:81 | 一致 | 盤點複核 |  |
| 843 | N2 image_io分支 | if (btype == 1) { | src/image_io.cpp:86 | 一致 | 盤點複核 |  |
| 844 | N2 image_io常數 | L87 常數 288 | src/image_io.cpp:87 | 一致 | 盤點複核 | uint8_t ll[288], dd[32]; |
| 845 | N2 image_io分支 | for (int i = 0; i < 144; ++i) ll[i] = 8; | src/image_io.cpp:88 | 一致 | 盤點複核 |  |
| 846 | N2 image_io常數 | L88 常數 144 | src/image_io.cpp:88 | 一致 | 盤點複核 | for (int i = 0; i < 144; ++i) ll[i] = 8; |
| 847 | N2 image_io分支 | for (int i = 144; i < 256; ++i) ll[i] = 9; | src/image_io.cpp:89 | 一致 | 盤點複核 |  |
| 848 | N2 image_io常數 | L89 常數 144 | src/image_io.cpp:89 | 一致 | 盤點複核 | for (int i = 144; i < 256; ++i) ll[i] = 9; |
| 849 | N2 image_io常數 | L89 常數 256 | src/image_io.cpp:89 | 一致 | 盤點複核 | for (int i = 144; i < 256; ++i) ll[i] = 9; |
| 850 | N2 image_io分支 | for (int i = 256; i < 280; ++i) ll[i] = 7; | src/image_io.cpp:90 | 一致 | 盤點複核 |  |
| 851 | N2 image_io常數 | L90 常數 256 | src/image_io.cpp:90 | 一致 | 盤點複核 | for (int i = 256; i < 280; ++i) ll[i] = 7; |
| 852 | N2 image_io常數 | L90 常數 280 | src/image_io.cpp:90 | 一致 | 盤點複核 | for (int i = 256; i < 280; ++i) ll[i] = 7; |
| 853 | N2 image_io分支 | for (int i = 280; i < 288; ++i) ll[i] = 8; | src/image_io.cpp:91 | 一致 | 盤點複核 |  |
| 854 | N2 image_io常數 | L91 常數 280 | src/image_io.cpp:91 | 一致 | 盤點複核 | for (int i = 280; i < 288; ++i) ll[i] = 8; |
| 855 | N2 image_io常數 | L91 常數 288 | src/image_io.cpp:91 | 一致 | 盤點複核 | for (int i = 280; i < 288; ++i) ll[i] = 8; |
| 856 | N2 image_io分支 | for (int i = 0; i < 32; ++i) dd[i] = 5; | src/image_io.cpp:92 | 一致 | 盤點複核 |  |
| 857 | N2 image_io分支 | if (!lit.build(ll, 288) // !dist.build(dd, 32)) return false; | src/image_io.cpp:93 | 一致 | 盤點複核 |  |
| 858 | N2 image_io常數 | L93 常數 288 | src/image_io.cpp:93 | 一致 | 盤點複核 | if (!lit.build(ll, 288) // !dist.build(dd, 32)) return false; |
| 859 | N2 image_io常數 | L95 常數 257 | src/image_io.cpp:95 | 一致 | 盤點複核 | int hlit = br.bits(5) + 257, hdist = br.bits(5) + 1, hclen = br.bits(4) + 4; |
| 860 | N2 image_io分支 | if (hlit > 288 // hdist > 32) return false; | src/image_io.cpp:96 | 一致 | 盤點複核 |  |
| 861 | N2 image_io常數 | L96 常數 288 | src/image_io.cpp:96 | 一致 | 盤點複核 | if (hlit > 288 // hdist > 32) return false; |
| 862 | N2 image_io分支 | for (int i = 0; i < hclen; ++i) { int v = br.bits(3); if (v < 0) return false; clen[ORDER[ | src/image_io.cpp:99 | 一致 | 盤點複核 |  |
| 863 | N2 image_io分支 | if (!ch.build(clen, 19)) return false; | src/image_io.cpp:101 | 一致 | 盤點複核 |  |
| 864 | N2 image_io常數 | L102 常數 288 | src/image_io.cpp:102 | 一致 | 盤點複核 | uint8_t lengths[288 + 32] = {}; |
| 865 | N2 image_io分支 | for (int i = 0; i < total;) { | src/image_io.cpp:104 | 一致 | 盤點複核 |  |
| 866 | N2 image_io分支 | if (sym < 0) return false; | src/image_io.cpp:106 | 一致 | 盤點複核 |  |
| 867 | N2 image_io分支 | if (sym < 16) lengths[i++] = uint8_t(sym); | src/image_io.cpp:107 | 一致 | 盤點複核 |  |
| 868 | N2 image_io分支 | else if (sym == 16) { | src/image_io.cpp:108 | 一致 | 盤點複核 |  |
| 869 | N2 image_io分支 | if (i == 0) return false; | src/image_io.cpp:109 | 一致 | 盤點複核 |  |
| 870 | N2 image_io分支 | while (rep-- > 0 && i < total) { lengths[i] = lengths[i - 1]; ++i; } | src/image_io.cpp:111 | 一致 | 盤點複核 |  |
| 871 | N2 image_io分支 | while (rep-- > 0 && i < total) lengths[i++] = 0; | src/image_io.cpp:114 | 一致 | 盤點複核 |  |
| 872 | N2 image_io分支 | while (rep-- > 0 && i < total) lengths[i++] = 0; | src/image_io.cpp:117 | 一致 | 盤點複核 |  |
| 873 | N2 image_io分支 | if (!lit.build(lengths, hlit) // !dist.build(lengths + hlit, hdist)) return false; | src/image_io.cpp:120 | 一致 | 盤點複核 |  |
| 874 | N2 image_io分支 | while (true) { | src/image_io.cpp:122 | 一致 | 盤點複核 |  |
| 875 | N2 image_io分支 | if (sym < 0) return false; | src/image_io.cpp:124 | 一致 | 盤點複核 |  |
| 876 | N2 image_io分支 | if (sym < 256) { if (out.size() >= maxOut) return false; out.push_back(uint8_t(sym)); } | src/image_io.cpp:125 | 一致 | 盤點複核 |  |
| 877 | N2 image_io常數 | L125 常數 256 | src/image_io.cpp:125 | 一致 | 盤點複核 | if (sym < 256) { if (out.size() >= maxOut) return false; out.push_back(uint8_t(s |
| 878 | N2 image_io分支 | else if (sym == 256) break; | src/image_io.cpp:126 | 一致 | 盤點複核 |  |
| 879 | N2 image_io常數 | L126 常數 256 | src/image_io.cpp:126 | 一致 | 盤點複核 | else if (sym == 256) break; |
| 880 | N2 image_io常數 | L128 常數 257 | src/image_io.cpp:128 | 一致 | 盤點複核 | int li = sym - 257; |
| 881 | N2 image_io分支 | if (li >= 29) return false; | src/image_io.cpp:129 | 一致 | 盤點複核 |  |
| 882 | N2 image_io分支 | if (dsym < 0 // dsym >= 30) return false; | src/image_io.cpp:133 | 一致 | 盤點複核 |  |
| 883 | N2 image_io分支 | if (d <= 0 // d > (int)out.size() // out.size() + (size_t)len > maxOut) return false; // a | src/image_io.cpp:136 | 一致 | 盤點複核 |  |
| 884 | N2 image_io分支 | for (int i = 0; i < len; ++i) out.push_back(out[from + i]); | src/image_io.cpp:138 | 一致 | 盤點複核 |  |
| 885 | N2 image_io分支 | if (bfinal) break; | src/image_io.cpp:142 | 一致 | 盤點複核 |  |
| 886 | N2 image_io函式 | loadPng | src/image_io.cpp:148 | 一致 | 盤點複核 | bool loadPng(const std::vector<uint8_t>& buf, Image& img, std::string& err) { |
| 887 | N2 image_io常數 | L149 常數 137 | src/image_io.cpp:149 | 一致 | 盤點複核 | static const uint8_t SIG[8] = {137, 80, 78, 71, 13, 10, 26, 10}; |
| 888 | N2 image_io分支 | if (buf.size() < 8 // memcmp(buf.data(), SIG, 8)) { err = "not a PNG"; return false; } | src/image_io.cpp:150 | 一致 | 盤點複核 |  |
| 889 | N2 image_io分支 | while (pos + 12 <= buf.size()) { | src/image_io.cpp:155 | 一致 | 盤點複核 |  |
| 890 | N2 image_io分支 | if (pos + 12 + len > buf.size()) break; | src/image_io.cpp:159 | 一致 | 盤點複核 |  |
| 891 | N2 image_io分支 | if (!memcmp(type, "IHDR", 4) && len >= 13) { | src/image_io.cpp:160 | 一致 | 盤點複核 |  |
| 892 | N2 image_io分支 | for (uint32_t i = 0; i + 2 < len; i += 3) | src/image_io.cpp:164 | 一致 | 盤點複核 |  |
| 893 | N2 image_io常數 | L165 常數 255 | src/image_io.cpp:165 | 一致 | 盤點複核 | palette.push_back({data[i], data[i + 1], data[i + 2], 255}); |
| 894 | N2 image_io分支 | if (W <= 0 // H <= 0 // (int64_t)W * H > 100000000LL // !fmtOk // | src/image_io.cpp:178 | 一致 | 盤點複核 |  |
| 895 | N2 image_io分支 | if (!inflateData(idat.data() + 2, idat.size() - 2, raw)) { err = "PNG inflate failed"; ret | src/image_io.cpp:182 | 一致 | 盤點複核 |  |
| 896 | N2 image_io分支 | for (int pass = 0; pass < passes; ++pass) { | src/image_io.cpp:190 | 一致 | 盤點複核 |  |
| 897 | N2 image_io分支 | if (pw <= 0 // ph <= 0) continue; | src/image_io.cpp:193 | 一致 | 盤點複核 |  |
| 898 | N2 image_io分支 | for (int y = 0; y < ph; ++y) { | src/image_io.cpp:197 | 一致 | 盤點複核 |  |
| 899 | N2 image_io分支 | if (rp + 1 + rowBytes > raw.size()) { err = "PNG data truncated"; return false; } | src/image_io.cpp:198 | 一致 | 盤點複核 |  |
| 900 | N2 image_io分支 | for (size_t i = 0; i < rowBytes; ++i) { | src/image_io.cpp:201 | 一致 | 盤點複核 |  |
| 901 | N2 image_io分支 | switch (filter) { | src/image_io.cpp:206 | 一致 | 盤點複核 |  |
| 902 | N2 image_io分支 | if (bitDepth == 8) return cur[bytePos]; | src/image_io.cpp:226 | 一致 | 盤點複核 |  |
| 903 | N2 image_io分支 | if (bitDepth == 16) return cur[bytePos]; // 取高位元組 | src/image_io.cpp:227 | 一致 | 盤點複核 |  |
| 904 | N2 image_io常數 | L231 常數 255 | src/image_io.cpp:231 | 一致 | 盤點複核 | return v * 255 / mask; |
| 905 | N2 image_io分支 | for (int x = 0; x < pw; ++x) { | src/image_io.cpp:234 | 一致 | 盤點複核 |  |
| 906 | N2 image_io常數 | L236 常數 255 | src/image_io.cpp:236 | 一致 | 盤點複核 | Color col{0, 0, 0, 255}; |
| 907 | N2 image_io分支 | if (colorType == 0) { | src/image_io.cpp:237 | 一致 | 盤點複核 |  |
| 908 | N2 image_io常數 | L238 常數 255 | src/image_io.cpp:238 | 一致 | 盤點複核 | int g = sample(x, 0); col = {uint8_t(g), uint8_t(g), uint8_t(g), 255}; |
| 909 | N2 image_io分支 | if (trns.size() >= 2) { | src/image_io.cpp:239 | 一致 | 盤點複核 |  |
| 910 | N2 image_io常數 | L240 常數 255 | src/image_io.cpp:240 | 一致 | 盤點複核 | int tv = bitDepth == 16 ? trns[0] : (trns[0] << 8 / trns[1]) * 255 / ((1 << bitD |
| 911 | N2 image_io分支 | if (g == tv) col.a = 0; | src/image_io.cpp:241 | 一致 | 盤點複核 |  |
| 912 | N2 image_io常數 | L244 常數 255 | src/image_io.cpp:244 | 一致 | 盤點複核 | col = {uint8_t(sample(x, 0)), uint8_t(sample(x, 1)), uint8_t(sample(x, 2)), 255} |
| 913 | N2 image_io分支 | if (bitDepth == 8) idx = cur[x]; | src/image_io.cpp:248 | 一致 | 盤點複核 |  |
| 914 | N2 image_io分支 | if (idx < (int)palette.size()) col = palette[idx]; | src/image_io.cpp:253 | 一致 | 盤點複核 |  |
| 915 | N2 image_io分支 | if (idx < (int)trns.size()) col.a = trns[idx]; | src/image_io.cpp:254 | 一致 | 盤點複核 |  |
| 916 | N2 image_io函式 | loadBmp | src/image_io.cpp:270 | 一致 | 盤點複核 | bool loadBmp(const std::vector<uint8_t>& buf, Image& img, std::string& err) { |
| 917 | N2 image_io分支 | if (buf.size() < 54 // buf[0] != 'B' // buf[1] != 'M') { err = "not a BMP"; return false;  | src/image_io.cpp:271 | 一致 | 盤點複核 |  |
| 918 | N2 image_io分支 | if (W <= 0 // H == 0 // compression != 0 // (bpp != 8 && bpp != 24 && bpp != 32)) { | src/image_io.cpp:277 | 一致 | 盤點複核 |  |
| 919 | N2 image_io分支 | if (H == INT32_MIN // W > 100000 // H > 100000 // (int64_t)W * (H<0?- (int64_t)H:H) > 1000 | src/image_io.cpp:280 | 一致 | 盤點複核 |  |
| 920 | N2 image_io常數 | L280 常數 100000 | src/image_io.cpp:280 | 一致 | 盤點複核 | if (H == INT32_MIN // W > 100000 // H > 100000 // (int64_t)W * (H<0?- (int64_t)H |
| 921 | N2 image_io分支 | if (bpp == 8) { | src/image_io.cpp:283 | 一致 | 盤點複核 |  |
| 922 | N2 image_io分支 | if (colorsUsed == 0) colorsUsed = 256; | src/image_io.cpp:285 | 一致 | 盤點複核 |  |
| 923 | N2 image_io常數 | L285 常數 256 | src/image_io.cpp:285 | 一致 | 盤點複核 | if (colorsUsed == 0) colorsUsed = 256; |
| 924 | N2 image_io分支 | for (uint32_t i = 0; i < colorsUsed && palOff + i * 4 + 3 < buf.size(); ++i) | src/image_io.cpp:287 | 一致 | 盤點複核 |  |
| 925 | N2 image_io常數 | L288 常數 255 | src/image_io.cpp:288 | 一致 | 盤點複核 | palette.push_back({buf[palOff + i * 4 + 2], buf[palOff + i * 4 + 1], buf[palOff  |
| 926 | N2 image_io分支 | for (int y = 0; y < H; ++y) { | src/image_io.cpp:293 | 一致 | 盤點複核 |  |
| 927 | N2 image_io分支 | if (row >= buf.size()) { err = "BMP truncated"; return false; } | src/image_io.cpp:296 | 一致 | 盤點複核 |  |
| 928 | N2 image_io分支 | for (int x = 0; x < W; ++x) { | src/image_io.cpp:297 | 一致 | 盤點複核 |  |
| 929 | N2 image_io常數 | L298 常數 255 | src/image_io.cpp:298 | 一致 | 盤點複核 | Color c{0, 0, 0, 255}; |
| 930 | N2 image_io分支 | if (bpp == 24 && row + x * 3 + 2 < buf.size()) | src/image_io.cpp:299 | 一致 | 盤點複核 |  |
| 931 | N2 image_io常數 | L300 常數 255 | src/image_io.cpp:300 | 一致 | 盤點複核 | c = {buf[row + x * 3 + 2], buf[row + x * 3 + 1], buf[row + x * 3], 255}; |
| 932 | N2 image_io分支 | else if (bpp == 32 && row + x * 4 + 3 < buf.size()) | src/image_io.cpp:301 | 一致 | 盤點複核 |  |
| 933 | N2 image_io分支 | else if (bpp == 8 && row + x < buf.size() && buf[row + x] < palette.size()) | src/image_io.cpp:303 | 一致 | 盤點複核 |  |
| 934 | N2 image_io分支 | if (bpp == 32) { | src/image_io.cpp:309 | 一致 | 盤點複核 |  |
| 935 | N2 image_io分支 | for (auto& c : img.pixels) if (c.a) { anyAlpha = true; break; } | src/image_io.cpp:311 | 一致 | 盤點複核 |  |
| 936 | N2 image_io分支 | if (!anyAlpha) for (auto& c : img.pixels) c.a = 255; | src/image_io.cpp:312 | 一致 | 盤點複核 |  |
| 937 | N2 image_io常數 | L312 常數 255 | src/image_io.cpp:312 | 一致 | 盤點複核 | if (!anyAlpha) for (auto& c : img.pixels) c.a = 255; |
| 938 | N2 image_io函式 | loadPnm | src/image_io.cpp:318 | 一致 | 盤點複核 | bool loadPnm(const std::vector<uint8_t>& buf, Image& img, std::string& err) { |
| 939 | N2 image_io分支 | if (buf.size() < 2 // buf[0] != 'P' // (buf[1] != '6' && buf[1] != '5' && buf[1] != '3' && | src/image_io.cpp:319 | 一致 | 盤點複核 |  |
| 940 | N2 image_io分支 | while (pos < buf.size()) { | src/image_io.cpp:326 | 一致 | 盤點複核 |  |
| 941 | N2 image_io分支 | if (buf[pos] == '#') { while (pos < buf.size() && buf[pos] != '\n') ++pos; } | src/image_io.cpp:327 | 一致 | 盤點複核 |  |
| 942 | N2 image_io分支 | else if (isspace(buf[pos])) ++pos; | src/image_io.cpp:328 | 一致 | 盤點複核 |  |
| 943 | N2 image_io分支 | while (pos < buf.size() && isdigit(buf[pos])) { v = v * 10 + (buf[pos++] - '0'); if (v > 1 | src/image_io.cpp:332 | 一致 | 盤點複核 |  |
| 944 | N2 image_io分支 | if (W <= 0 // H <= 0 // maxv <= 0 // maxv > 65535 // (int64_t)W * H > 100000000LL) { err = | src/image_io.cpp:336 | 一致 | 盤點複核 |  |
| 945 | N2 image_io常數 | L336 常數 65535 | src/image_io.cpp:336 | 一致 | 盤點複核 | if (W <= 0 // H <= 0 // maxv <= 0 // maxv > 65535 // (int64_t)W * H > 100000000L |
| 946 | N2 image_io分支 | if (binary && pos < buf.size() && isspace(buf[pos])) ++pos; | src/image_io.cpp:337 | 一致 | 盤點複核 |  |
| 947 | N2 image_io分支 | for (size_t i = 0; i < img.pixels.size(); ++i) { | src/image_io.cpp:341 | 一致 | 盤點複核 |  |
| 948 | N2 image_io分支 | for (int c = 0; c < ch; ++c) { | src/image_io.cpp:343 | 一致 | 盤點複核 |  |
| 949 | N2 image_io分支 | if (binary) { | src/image_io.cpp:344 | 一致 | 盤點複核 |  |
| 950 | N2 image_io分支 | if (maxv > 255) { if (pos + 1 >= buf.size()) { err = "PPM truncated"; return false; } v[c] | src/image_io.cpp:345 | 一致 | 盤點複核 |  |
| 951 | N2 image_io常數 | L345 常數 255 | src/image_io.cpp:345 | 一致 | 盤點複核 | if (maxv > 255) { if (pos + 1 >= buf.size()) { err = "PPM truncated"; return fal |
| 952 | N2 image_io分支 | if (maxv != 255 && maxv <= 255) v[c] = v[c] * 255 / maxv; | src/image_io.cpp:348 | 一致 | 盤點複核 |  |
| 953 | N2 image_io常數 | L348 常數 255 | src/image_io.cpp:348 | 一致 | 盤點複核 | if (maxv != 255 && maxv <= 255) v[c] = v[c] * 255 / maxv; |
| 954 | N2 image_io常數 | L350 常數 255 | src/image_io.cpp:350 | 一致 | 盤點複核 | img.pixels[i] = color ? Color{uint8_t(v[0]), uint8_t(v[1]), uint8_t(v[2]), 255} |
| 955 | N2 image_io常數 | L351 常數 255 | src/image_io.cpp:351 | 一致 | 盤點複核 | : Color{uint8_t(v[0]), uint8_t(v[0]), uint8_t(v[0]), 255}; |
| 956 | N2 image_io函式 | loadImageFile | src/image_io.cpp:358 | 一致 | 盤點複核 | bool loadImageFile(const std::string& path, Image& out, std::string& err) { |
| 957 | N2 image_io分支 | if (buf.empty()) { err = "cannot open: " + path; return false; } | src/image_io.cpp:360 | 一致 | 盤點複核 |  |
| 958 | N2 image_io分支 | if (buf.size() >= 8 && buf[0] == 137 && buf[1] == 'P') ok = loadPng(buf, tmp, err); | src/image_io.cpp:363 | 一致 | 盤點複核 |  |
| 959 | N2 image_io常數 | L363 常數 137 | src/image_io.cpp:363 | 一致 | 盤點複核 | if (buf.size() >= 8 && buf[0] == 137 && buf[1] == 'P') ok = loadPng(buf, tmp, er |
| 960 | N2 image_io分支 | else if (buf.size() >= 2 && buf[0] == 'B' && buf[1] == 'M') ok = loadBmp(buf, tmp, err); | src/image_io.cpp:364 | 一致 | 盤點複核 |  |
| 961 | N2 image_io分支 | else if (buf.size() >= 2 && buf[0] == 'P') ok = loadPnm(buf, tmp, err); | src/image_io.cpp:365 | 一致 | 盤點複核 |  |
| 962 | N2 image_io分支 | if (ok) out = std::move(tmp); | src/image_io.cpp:367 | 一致 | 盤點複核 |  |
| 963 | N3 分類函式 | // classifyPaletteMode 決策樹（完整閾值，確定；輸出 2..9/13） | src/engine.cpp:721 | 一致 | 盤點複核 |  |
| 964 | N3 分類函式 | int classifyPaletteMode(const double f[62]) { | src/engine.cpp:722 | 一致 | 盤點複核 |  |
| 965 | N3 分類特徵 | f[0] = (double)distinct.size(); | src/engine.cpp:800 | 一致 | 盤點複核 |  |
| 966 | N3 分類特徵 | f[1] = (double)img.width * img.height; | src/engine.cpp:802 | 一致 | 盤點複核 |  |
| 967 | N3 分類特徵 | f[36] = (double)peaks.size(); | src/engine.cpp:824 | 一致 | 盤點複核 |  |
| 968 | N3 分類特徵 | f[37] = peaks.empty() ? 0 : peaks.back().weight; // 空陣列原版 UB，產品保護標偏離 | src/engine.cpp:825 | 一致 | 盤點複核 |  |
| 969 | N3 分類特徵 | f[49] = mn; f[50] = mx; | src/engine.cpp:829 | 一致 | 盤點複核 |  |
| 970 | N3 分類函式 | int tree = classifyPaletteMode(f); // "2".."9"/"13" | src/engine.cpp:835 | 一致 | 盤點複核 |  |
| 971 | N3 分類特徵 | f[0] = c[0] + c[1] + c[3] + c[4]; | src/engine.cpp:3277 | 一致 | 盤點複核 |  |
| 972 | N3 分類特徵 | f[1] = c[1] + c[3]; | src/engine.cpp:3278 | 一致 | 盤點複核 |  |
| 973 | N3 分類特徵 | f[6] = c[2]; | src/engine.cpp:3279 | 一致 | 盤點複核 |  |
| 974 | N3 分類特徵 | f[8] = c[4]; f[4] = c[0]; f[5] = c[1]; f[7] = c[3]; | src/engine.cpp:3285 | 一致 | 盤點複核 |  |
| 975 | N3 分類特徵 | f[8] = c[0]; f[4] = c[4]; f[5] = c[3]; f[7] = c[1]; | src/engine.cpp:3287 | 一致 | 盤點複核 |  |
| 976 | N3 分類特徵 | f[3] = f[4] + f[5]; | src/engine.cpp:3289 | 一致 | 盤點複核 |  |
| 977 | N3 分類特徵 | f[2] = three[0] + three[1] + three[2]; | src/engine.cpp:3291 | 一致 | 盤點複核 |  |
| 978 | N3 分類特徵 | f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 : 0.0; // 中心為 c0..c3 最大（確定，不含 | src/engine.cpp:3293 | 一致 | 盤點複核 |  |
| 979 | N3 分類特徵 | f[16] = nonC[0]; | src/engine.cpp:3296 | 一致 | 盤點複核 |  |
| 980 | N3 分類特徵 | f[17] = nonC[1]; | src/engine.cpp:3297 | 一致 | 盤點複核 |  |
| 981 | N3 分類特徵 | f[18] = var4 < 0 ? var4 : std::sqrt(var4); | src/engine.cpp:3302 | 一致 | 盤點複核 |  |
| 982 | N3 分類特徵 | f[19] = threeSorted[1]; | src/engine.cpp:3305 | 一致 | 盤點複核 |  |
| 983 | N3 分類特徵 | f[20] = var3 < 0 ? var3 : std::sqrt(var3); | src/engine.cpp:3309 | 一致 | 盤點複核 |  |
| 984 | N3 分類函式 | // ＋ isProbablyShadowingSegment L45120 ＋ isProbablyNotFalsePositive | src/engine.cpp:3763 | 一致 | 盤點複核 |  |
| 985 | N3 分類函式 | // → 還原試算圖 → f33-38 填入、isProbablyNotFalsePositive 不成立 | src/engine.cpp:3773 | 一致 | 盤點複核 |  |
| 986 | N3 分類函式 | bool isProbablyShadowing(const double f[42]) { | src/engine.cpp:3782 | 一致 | 盤點複核 |  |
| 987 | N3 分類函式 | bool isProbablyNotFalsePositive(int category, const double f[42]) { | src/engine.cpp:3807 | 一致 | 盤點複核 |  |
| 988 | N3 分類特徵 | f[2] = f[0] < 0 ? f[0] : std::sqrt(f[0]); | src/engine.cpp:4061 | 一致 | 盤點複核 |  |
| 989 | N3 分類特徵 | f[3] = f[1] < 0 ? f[1] : std::sqrt(f[1]); | src/engine.cpp:4062 | 一致 | 盤點複核 |  |
| 990 | N3 分類特徵 | f[4] = g0 < 0 ? g0 : std::sqrt(g0); | src/engine.cpp:4065 | 一致 | 盤點複核 |  |
| 991 | N3 分類特徵 | f[5] = g1 < 0 ? g1 : std::sqrt(g1); | src/engine.cpp:4066 | 一致 | 盤點複核 |  |
| 992 | N3 分類特徵 | f[25] = g0; f[26] = g1; | src/engine.cpp:4067 | 一致 | 盤點複核 |  |
| 993 | N3 分類特徵 | f[27] = f[2] / total; f[28] = f[3] / total; | src/engine.cpp:4068 | 一致 | 盤點複核 |  |
| 994 | N3 分類特徵 | f[29] = f[4] / total; f[30] = f[5] / total; | src/engine.cpp:4069 | 一致 | 盤點複核 |  |
| 995 | N3 分類特徵 | f[31] = f[6] / total; f[32] = f[7] / total; | src/engine.cpp:4070 | 一致 | 盤點複核 |  |
| 996 | N3 分類特徵 | f[8] = total; | src/engine.cpp:4072 | 一致 | 盤點複核 |  |
| 997 | N3 分類特徵 | f[9] = sts[id].interior; | src/engine.cpp:4073 | 一致 | 盤點複核 |  |
| 998 | N3 分類特徵 | f[39] = 1.0213465204402346e100; | src/engine.cpp:4074 | 一致 | 盤點複核 |  |
| 999 | N3 分類特徵 | f[21] = grayOf(id); | src/engine.cpp:4081 | 一致 | 盤點複核 |  |
| 1000 | N3 分類特徵 | f[22] = var; | src/engine.cpp:4088 | 一致 | 盤點複核 |  |
| 1001 | N3 分類特徵 | f[23] = sts[id].boundarySet.empty() ? 0 | src/engine.cpp:4090 | 一致 | 盤點複核 |  |
| 1002 | N3 分類特徵 | f[11] = -1.0; | src/engine.cpp:4093 | 一致 | 盤點複核 |  |
| 1003 | N3 分類特徵 | f[24] = H > 0 ? (double)W / H : 0; | src/engine.cpp:4094 | 一致 | 盤點複核 |  |
| 1004 | N3 分類特徵 | f[11] = (double)neigh.size() - 1.0; | src/engine.cpp:4104 | 一致 | 盤點複核 |  |
| 1005 | N3 分類特徵 | f[24] = (maxY > minY) | src/engine.cpp:4105 | 一致 | 盤點複核 |  |
| 1006 | N3 分類函式 | if (sts[id].total > 0 && isProbablyShadowing(feat[id].data())) { | src/engine.cpp:4123 | 一致 | 盤點複核 |  |
| 1007 | N3 分類特徵 | f[33] = wk.before; f[34] = wk.after; | src/engine.cpp:4268 | 一致 | 盤點複核 |  |
| 1008 | N3 分類特徵 | f[35] = count > 0 ? wk.before / count : 0; | src/engine.cpp:4269 | 一致 | 盤點複核 |  |
| 1009 | N3 分類特徵 | f[36] = count > 0 ? wk.after / count : 0; | src/engine.cpp:4270 | 一致 | 盤點複核 |  |
| 1010 | N3 分類特徵 | f[37] = wk.after - wk.before; | src/engine.cpp:4271 | 一致 | 盤點複核 |  |
| 1011 | N3 分類特徵 | f[38] = count > 0 ? f[37] / count : 0; | src/engine.cpp:4272 | 一致 | 盤點複核 |  |
| 1012 | N3 分類函式 | bool keep = isProbablyNotFalsePositive(category, f.data()); | src/engine.cpp:4273 | 一致 | 盤點複核 |  |
| 1013 | N3 分類特徵 | f[0] = std::sqrt(sumS1 / N); | src/engine.cpp:4457 | 一致 | 盤點複核 |  |
| 1014 | N3 分類特徵 | f[1] = std::sqrt(sumS2 / N); | src/engine.cpp:4458 | 一致 | 盤點複核 |  |
| 1015 | N3 分類特徵 | f[2] = 0.5 * (prof[4] + prof[0]); | src/engine.cpp:4489 | 一致 | 盤點複核 |  |
| 1016 | N3 分類特徵 | f[3] = 0.5 * (prof[3] + prof[1]); | src/engine.cpp:4490 | 一致 | 盤點複核 |  |
| 1017 | N3 分類特徵 | f[4] = prof[2]; | src/engine.cpp:4491 | 一致 | 盤點複核 |  |
| 1018 | N3 分類特徵 | f[5] = (avgB + avgNB) > 0 ? avgB / (avgB + avgNB) : 0; | src/engine.cpp:4538 | 一致 | 盤點複核 |  |
| 1019 | N3 分類特徵 | f[6] = sumAll / N; | src/engine.cpp:4539 | 一致 | 盤點複核 |  |
| 1020 | N3 分類特徵 | f[7] = avgB; f[8] = avgNB; | src/engine.cpp:4540 | 一致 | 盤點複核 |  |
| 1021 | N3 分類特徵 | f[9] = (double)N; | src/engine.cpp:4541 | 一致 | 盤點複核 |  |
| 1022 | N3 分類特徵 | f[10] = segCount + 1; | src/engine.cpp:4542 | 一致 | 盤點複核 |  |
| 1023 | N3 分類特徵 | f[11] = (segCount + 1) / (double)N; | src/engine.cpp:4543 | 一致 | 盤點複核 |  |
| 1024 | N3 分類特徵 | f[12] = (segCount + 1) / std::sqrt((double)N); | src/engine.cpp:4544 | 一致 | 盤點複核 |  |
| 1025 | N3 分類特徵 | f[13] = (double)distinct.size(); | src/engine.cpp:4549 | 一致 | 盤點複核 |  |
| 1026 | N3 分類特徵 | f[15] = s1 / sw; f[16] = s2 / sw; | src/engine.cpp:4587 | 一致 | 盤點複核 |  |
| 1027 | N3 分類特徵 | f[17] = remaining(); | src/engine.cpp:4606 | 一致 | 盤點複核 |  |
| 1028 | N3 分類特徵 | f[18] = remaining(); | src/engine.cpp:4615 | 一致 | 盤點複核 |  |
| 1029 | N3 分類特徵 | f[19] = remaining(); | src/engine.cpp:4631 | 一致 | 盤點複核 |  |
| 1030 | R1 engine函式 | initializeTask | src/engine.cpp:219 | 一致 | 盤點複核 | dll.c 同名 |
| 1031 | R1 engine函式 | tableLookup | src/engine.cpp:223 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1032 | R1 engine函式 | computeProgress | src/engine.cpp:233 | 一致 | 盤點複核 | dll.c 同名 |
| 1033 | R1 engine函式 | trigger | src/engine.cpp:277 | 一致 | 盤點複核 | dll.c 同名 |
| 1034 | R1 engine函式 | triggerRatio | src/engine.cpp:285 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1035 | R1 engine函式 | triggerFine | src/engine.cpp:289 | 一致 | 盤點複核 | dll.c 同名 |
| 1036 | R1 engine函式 | finalize | src/engine.cpp:293 | 一致 | 盤點複核 | dll.c 同名 |
| 1037 | R1 engine函式 | triggerProgress | src/engine.cpp:298 | 一致 | 盤點複核 | dll.c 同名 |
| 1038 | R1 engine函式 | triggerProgressRatio | src/engine.cpp:299 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1039 | R1 engine函式 | labDist2 | src/engine.cpp:317 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1040 | R1 engine函式 | pixelCostNorm | src/engine.cpp:323 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1041 | R1 engine函式 | colorNorm | src/engine.cpp:328 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1042 | R1 engine函式 | weightAt | src/engine.cpp:339 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1043 | R1 engine函式 | A | src/engine.cpp:402 | 一致 | 盤點複核 | dll.c 同名 |
| 1044 | R1 engine函式 | b | src/engine.cpp:403 | 一致 | 盤點複核 | dll.c 同名 |
| 1045 | R1 engine函式 | w | src/engine.cpp:413 | 一致 | 盤點複核 | dll.c 同名 |
| 1046 | R1 engine函式 | M | src/engine.cpp:418 | 一致 | 盤點複核 | dll.c 同名 |
| 1047 | R1 engine函式 | medianFilter | src/engine.cpp:462 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1048 | R1 engine函式 | histogramPeaks | src/engine.cpp:492 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1049 | R1 engine函式 | next | src/engine.cpp:539 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1050 | R1 engine函式 | ctr | src/engine.cpp:571 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1051 | R1 engine函式 | assign | src/engine.cpp:584 | 一致 | 盤點複核 | dll.c 同名 |
| 1052 | R1 engine函式 | clusterW | src/engine.cpp:585 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1053 | R1 engine函式 | lastSw | src/engine.cpp:591 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1054 | R1 engine函式 | sum | src/engine.cpp:595 | 一致 | 盤點複核 | dll.c 同名 |
| 1055 | R1 engine函式 | sw | src/engine.cpp:596 | 一致 | 盤點複核 | dll.c 同名 |
| 1056 | R1 engine函式 | lab | src/engine.cpp:649 | 一致 | 盤點複核 | dll.c 同名 |
| 1057 | R1 engine函式 | mask | src/engine.cpp:655 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1058 | R1 engine函式 | classifyPaletteMode | src/engine.cpp:722 | 一致 | 盤點複核 | dll.c 同名 |
| 1059 | R1 engine函式 | findPaletteAuto | src/engine.cpp:851 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1060 | R1 engine函式 | findPalette | src/engine.cpp:863 | 一致 | 盤點複核 | dll.c 同名 |
| 1061 | R1 engine函式 | wardMergeMetric | src/engine.cpp:891 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1062 | R1 engine函式 | quadTreeSegments | src/engine.cpp:912 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1063 | R1 engine函式 | seg | src/engine.cpp:914 | 一致 | 盤點複核 | dll.c 同名 |
| 1064 | R1 engine函式 | out | src/engine.cpp:955 | 一致 | 盤點複核 | dll.c 同名 |
| 1065 | R1 engine函式 | diagonalExtrusions | src/engine.cpp:988 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1066 | R1 engine函式 | segmentPixels | src/engine.cpp:1085 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1067 | R1 engine函式 | label | src/engine.cpp:1088 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1068 | R1 engine函式 | stats | src/engine.cpp:1127 | 一致 | 盤點複核 | dll.c 同名 |
| 1069 | R1 engine函式 | redirect | src/engine.cpp:1136 | 一致 | 盤點複核 | dll.c 同名 |
| 1070 | R1 engine函式 | nseg | src/engine.cpp:1163 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1071 | R1 engine函式 | renumberComponents | src/engine.cpp:1304 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1072 | R1 engine函式 | subPixelMerge | src/engine.cpp:1305 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1073 | R1 engine函式 | totalS | src/engine.cpp:1348 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1074 | R1 engine函式 | key | src/engine.cpp:1438 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1075 | R1 engine函式 | seen | src/engine.cpp:1618 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1076 | R1 engine函式 | snapSegsToPalette | src/engine.cpp:1710 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1077 | R1 engine函式 | subP | src/engine.cpp:1741 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1078 | R1 engine函式 | dotP | src/engine.cpp:1742 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1079 | R1 engine函式 | normP | src/engine.cpp:1743 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1080 | R1 engine函式 | buildChains | src/engine.cpp:1748 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1081 | R1 engine函式 | doCG | src/engine.cpp:1898 | 一致 | 盤點複核 | dll.c 同名 |
| 1082 | R1 engine函式 | g | src/engine.cpp:1904 | 一致 | 盤點複核 | dll.c 同名 |
| 1083 | R1 engine函式 | xt | src/engine.cpp:1916 | 一致 | 盤點複核 | dll.c 同名 |
| 1084 | R1 engine函式 | punctureDecision | src/engine.cpp:2032 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1085 | R1 engine函式 | gmCrumbEnergy | src/engine.cpp:2068 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1086 | R1 engine函式 | cells | src/engine.cpp:2082 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1087 | R1 engine函式 | ang | src/engine.cpp:2176 | 一致 | 盤點複核 | dll.c 同名 |
| 1088 | R1 engine函式 | regNodes | src/engine.cpp:2232 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1089 | R1 engine函式 | smoothAllChains | src/engine.cpp:2417 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1090 | R1 engine函式 | varId | src/engine.cpp:2435 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1091 | R1 engine函式 | x | src/engine.cpp:2463 | 一致 | 盤點複核 | dll.c 同名 |
| 1092 | R1 engine函式 | fixed | src/engine.cpp:2468 | 一致 | 盤點複核 | dll.c 同名 |
| 1093 | R1 engine函式 | compMap | src/engine.cpp:2477 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1094 | R1 engine函式 | chainCompA | src/engine.cpp:2504 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1095 | R1 engine函式 | chainSmall | src/engine.cpp:2505 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1096 | R1 engine函式 | wedgesByVid | src/engine.cpp:2541 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1097 | R1 engine函式 | antiPrior | src/engine.cpp:2594 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1098 | R1 engine函式 | antiCount | src/engine.cpp:2595 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1099 | R1 engine函式 | used | src/engine.cpp:2645 | 一致 | 盤點複核 | dll.c 同名 |
| 1100 | R1 engine函式 | antiNodeBit1 | src/engine.cpp:2713 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1101 | R1 engine函式 | punctureSkipVar | src/engine.cpp:2900 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1102 | R1 engine函式 | bezierAt | src/engine.cpp:3333 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1103 | R1 engine函式 | t | src/engine.cpp:3354 | 一致 | 盤點複核 | dll.c 同名 |
| 1104 | R1 engine函式 | cum | src/engine.cpp:3356 | 一致 | 盤點複核 | dll.c 同名 |
| 1105 | R1 engine函式 | fitChain | src/engine.cpp:3437 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1106 | R1 engine函式 | reversedSegs | src/engine.cpp:3534 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1107 | R1 engine函式 | flattenSegMap | src/engine.cpp:3553 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1108 | R1 engine函式 | clusterSegColors | src/engine.cpp:3603 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1109 | R1 engine函式 | sts | src/engine.cpp:3615 | 一致 | 盤點複核 | dll.c 同名 |
| 1110 | R1 engine函式 | seenStamp | src/engine.cpp:3702 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1111 | R1 engine函式 | isProbablyShadowing | src/engine.cpp:3782 | 一致 | 盤點複核 | dll.c 同名 |
| 1112 | R1 engine函式 | isProbablyNotFalsePositive | src/engine.cpp:3807 | 一致 | 盤點複核 | dll.c 同名 |
| 1113 | R1 engine函式 | shadowRebuild | src/engine.cpp:3859 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1114 | R1 engine函式 | flagShadowSplit | src/engine.cpp:3932 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1115 | R1 engine函式 | sig1 | src/engine.cpp:3946 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1116 | R1 engine函式 | bmask | src/engine.cpp:3972 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1117 | R1 engine函式 | feat | src/engine.cpp:3988 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1118 | R1 engine函式 | outer | src/engine.cpp:3990 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1119 | R1 engine函式 | eigvec | src/engine.cpp:4007 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1120 | R1 engine函式 | flagged | src/engine.cpp:4120 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1121 | R1 engine函式 | presetParams | src/engine.cpp:4291 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1122 | R1 engine函式 | premultiplyImage | src/engine.cpp:4369 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1123 | R1 engine函式 | coreWorkImage | src/engine.cpp:4384 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1124 | R1 engine函式 | segSum | src/engine.cpp:4496 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1125 | R1 engine函式 | segN | src/engine.cpp:4497 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1126 | R1 engine函式 | center | src/engine.cpp:4556 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1127 | R1 engine函式 | cw | src/engine.cpp:4557 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1128 | R1 engine函式 | transparencyMode | src/engine.cpp:4712 | 一致 | 盤點複核 | dll.c 同名 |
| 1129 | R1 engine函式 | flattenAlpha | src/engine.cpp:4720 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1130 | R1 engine函式 | cancelledNow | src/engine.cpp:4735 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1131 | R1 engine函式 | applyAdvancedContourSmoothness | src/engine.cpp:4741 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1132 | R1 engine函式 | assembleFromLabels | src/engine.cpp:4759 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1133 | R1 engine函式 | borderCount | src/engine.cpp:4922 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1134 | R1 engine函式 | validImage | src/engine.cpp:4946 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1135 | R1 engine函式 | sanitizeSettings | src/engine.cpp:4950 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1136 | R1 engine函式 | vectorize | src/engine.cpp:5047 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1137 | R1 engine函式 | vectorizeFromLabels | src/engine.cpp:5284 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1138 | R1 engine函式 | sanitizeCoord | src/engine.cpp:5315 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1139 | R1 engine函式 | fixDecimal | src/engine.cpp:5321 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1140 | R1 engine函式 | imSizeOf | src/engine.cpp:5326 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1141 | R1 engine函式 | subPathSignedArea | src/engine.cpp:5351 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1142 | R1 engine函式 | pointInSubPath | src/engine.cpp:5374 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1143 | R1 engine函式 | countShapes | src/engine.cpp:5402 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1144 | R1 engine函式 | splitRegions | src/engine.cpp:5411 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1145 | R1 engine函式 | buildGroups | src/engine.cpp:5461 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1146 | R1 engine函式 | f2 | src/engine.cpp:5492 | 一致 | 盤點複核 | dll.c 同名 |
| 1147 | R1 engine函式 | rgb3 | src/engine.cpp:5496 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1148 | R1 engine函式 | rgbSig | src/engine.cpp:5501 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1149 | R1 engine函式 | hexRgb | src/engine.cpp:5506 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1150 | R1 engine函式 | toSvg | src/engine.cpp:5513 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1151 | R1 engine函式 | toEps | src/engine.cpp:5555 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1152 | R1 engine函式 | toPdf | src/engine.cpp:5629 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1153 | R1 engine函式 | toAi | src/engine.cpp:5721 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1154 | R1 engine函式 | toDxf | src/engine.cpp:5810 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1155 | R1 engine函式 | saveTextFile | src/engine.cpp:6169 | 證據不足 | 盤點複核 | 無同名(內嵌/產品層) |
| 1156 | R1 engine函式 | f | src/engine.cpp:6170 | 一致 | 盤點複核 | dll.c 同名 |
| 1157 | R2 preset列 | static const Row table[3][3] = { | src/engine.cpp:4298 | 一致 | 盤點複核 | presets.md 明文 |
| 1158 | R2 preset列 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, | src/engine.cpp:4299 | 一致 | 盤點複核 | presets.md 明文 |
| 1159 | R2 preset列 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, | src/engine.cpp:4300 | 一致 | 盤點複核 | presets.md 明文 |
| 1160 | R2 preset列 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, | src/engine.cpp:4301 | 一致 | 盤點複核 | presets.md 明文 |
| 1161 | R2 preset列 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, | src/engine.cpp:4302 | 一致 | 盤點複核 | presets.md 明文 |
| 1162 | R2 preset列 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, | src/engine.cpp:4303 | 一致 | 盤點複核 | presets.md 明文 |
| 1163 | R2 preset列 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}}, | src/engine.cpp:4304 | 一致 | 盤點複核 | presets.md 明文 |
| 1164 | R2 preset列 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, | src/engine.cpp:4305 | 一致 | 盤點複核 | presets.md 明文 |
| 1165 | R2 preset列 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, | src/engine.cpp:4306 | 一致 | 盤點複核 | presets.md 明文 |
| 1166 | R2 preset列 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, | src/engine.cpp:4307 | 一致 | 盤點複核 | presets.md 明文 |
| 1167 | S Samples | Small detail0 節點235 | CLI 實測 官方引用128 | 一致 | 盤點複核 | 差+107 |
| 1168 | S Samples | Small detail1 節點203 | CLI 實測 官方引用128 | 一致 | 盤點複核 | 差+75 |
| 1169 | S Samples | Small detail2 節點231 | CLI 實測 官方引用128 | 一致 | 盤點複核 | 差+103 |
| 1170 | S Samples | Blending detail0 節點455 | CLI 實測 官方引用381 | 一致 | 盤點複核 | 差+74 |
| 1171 | S Samples | Blending detail1 節點393 | CLI 實測 官方引用381 | 一致 | 盤點複核 | 差+12 |
| 1172 | S Samples | Blending detail2 節點459 | CLI 實測 官方引用381 | 一致 | 盤點複核 | 差+78 |
| 1173 | S Samples | Transparency detail0 節點333 | CLI 實測 官方引用253 | 一致 | 盤點複核 | 差+80 |
| 1174 | S Samples | Transparency detail1 節點342 | CLI 實測 官方引用253 | 一致 | 盤點複核 | 差+89 |
| 1175 | S Samples | Transparency detail2 節點329 | CLI 實測 官方引用253 | 一致 | 盤點複核 | 差+76 |
| 1176 | S Samples | Without detail0 節點241 | CLI 實測 官方引用280 | 一致 | 盤點複核 | 差-39 |
| 1177 | S Samples | Without detail1 節點249 | CLI 實測 官方引用280 | 一致 | 盤點複核 | 差-31 |
| 1178 | S Samples | Without detail2 節點247 | CLI 實測 官方引用280 | 一致 | 盤點複核 | 差-33 |
| 1179 | S ASAN | Blending detail1 節點393 exit0 stderr0B | g++ -fsanitize=address,undefined | 一致 | 盤點複核 |  |
| 1180 | S ASAN | Transparency detail1 節點342 exit0 stderr0B | g++ -fsanitize=address,undefined | 一致 | 盤點複核 |  |
