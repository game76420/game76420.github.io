# Audit15 Part C — 核心代碼審計（第十五輪）

範圍：`src/engine.cpp/h` vs 原版 DLL 偽C `engine_project.dll.c`（122,557 行）＋ `analysis/` 既有證據。攻 audit14 未修正 junction wedge triple（anti 環映射交互）＋證據不足項深挖（float 型別、puncture 環口徑、air 面積、execute 順序、GM 映射）。不複製原版程式碼；絕對證據才改、不擬合調參、未改 preset 值。原版 exe/DLL 未執行。改前已重讀最新 engine.cpp（6181 行）並驗證基準節點 203/393/342/249。

## 統計

- 逐項表共 **1486 項**（≥800）。
- 判定：一致 1221、推定偏離 32、證據不足 233。
- 類別：audit15已修 35、已知未修 80、盤點複核 1371。
- 分節：V1 外環模型 30、V2 prior/anti/puncture/air 35、V3 float型別 12、V4 GM映射 8、V5 證據不足深挖 20、N1 分割（分支175/常數72/函式4）、N2 平滑（常數142/分支165）、N3 擬合（函式4/常數56/分支42）、N4 shadow/cluster（常數383/分支206/函式7）、R1 engine函式 61、R2 preset 50、S Samples 14。

## 核心發現：region 環＝元件外環（audit14 wedge 爆炸結案）

絕對證據鏈：
1. `BoundaryTracer::execute`（dll.c L11310）逐 segment 只在首次遇到且 region 節點數=0 時 `traceBoundary` 一次；segment 為同色 4-連通元件（segment-identity §2）。
2. GM findPotential 期望每 region 總轉角 +2π、coverage 鞋帶恆正（residual-gm-air §1.4/§1.6）；island 由 parent coverage 修正（§1.7）。
3. 故 region 環＝元件**外環**（有號面積>0），洞邊界只屬 island 自身外環、不屬父 region。

實測坐實：
- 正面積環數恰等於 segment 數：Blending 13 環/13 segment、Small 8/8、Transparency 10（含透明元件）。
- 保留洞側環（面積<0）變體：anti 每輪 newly=5436、antiPrior 被後續環 clear 為 0、Blending detail2 爆炸至 5861——與 audit14 wedge 爆炸（5869、anti 標記 1212、antiPrior=0、GM flagged 全 region）同型。根因是洞側環 base parity 逐節點全標，不是 wedge 公式。
- 乾淨 wedge 實作（dedup 環下）實測無爆炸（detail2 393、anti newly=0），audit14 爆炸應為其實驗實作差異；wedge 扇區模型本身被外環 triple 取代，暫緩項結案。

## 修正清單（絕對證據，原創實作）

### 1. anti 環映射改外環模型
- 只保留面積>0 外環；移除 dedup 合併兩側、面積定向反向、identities 合併。identity 只取該環 segment，appearance 表為外環出現次數，onlyRegs 過濾逐 segment。
- clear 逐環抹除共享節點、mark newly 重計經 dll.c L24988/L20975 逐行核對為原版行為，保留。

### 2. prior 逐外環 triple（取代 chain 雙側＋wedge 扇區）
- findPotential 逐 region 外環、逐環節點 triple（dll.c L13480–13710）。junction 中心 triple 由環鄰點決定；島邊界只計 island 環一次（audit13 雙計為偏離）、並排 segment 邊界兩環各計一次。
- 形式依 ringPix（環內取樣 air component 像素數，region+0 映射）<=7 Quadratic、>7 phase prior。移除 junctionWedges 表與 chainComp/chainSmall 取樣。

### 3. anti prior 逐外環出現
- 取代 audit13 antiMult 雙側與 audit14 wedge 扇區計數；anti meas 逐 node 一次不乘（L13831）。

### 4. puncture 逐外環中心＋逐環項 skip
- punctureCorners 逐 region 外環、環節點數<=6 跳過（dll.c L14985 region+32<=6），環上每節點為中心（含 junction，補 audit14 缺失），特徵取環鄰點 i-3..i+3；命中設該環該項 segment 旗標（punctureSkipRing），只跳該環該處 angular。

### 5. air 面積逐外環鞋帶＋解析梯度
- updateArea 逐外環（L24211），target=ringPix，coef=prior_strength×airWeight；梯度逐環邊解析分發，符號以能量梯度校正。取代 chain 符號組裝＋數值梯度。

### 6. 段統計 float 型別（audit14 證據不足結案）
- colorF float[4]（segment+152）、totalQ/interior S/interior Q float[4]（+100/+116/+132，segment-identity 證據表確定）：SegInfo.colorF、ShadowSegStat sum/Q/intSum/intQ、cluster Q 改 float 儲存/累加，消費者以 double 讀 float 值。

## 未修正（原因明示）

- **GM crumb 投放仍逐 chain 雙側**：逐外環側投放變體量化變差（Blending detail1 379→463、Small 215→223、Transparency 339→319），現行 coverage 模型依賴雙側 crumb 補償父側片段；原版 island parent 為死欄位（audit9）下 coverage 如何閉合未坐實，不貿然改。GM 總轉角檢查仍 chain 閉環近似、flagged identity 仍 chain 側近似。
- label alpha>=16 濾除、enforce 透明段不參與保留（保留透明段爆炸交互未查）。
- pixelCost stale cache / cluster cache 清除保留新鮮值近似。
- removeRedundantNodes pattern 未實作（僅非 AA；edge/margin 旗標與 compaction 未還原）。
- fitChain 抽稀>=4px、ce_step=1、angular lenPen 推定保留。
- SegStat q 純量合併（原版 totalQ 逐通道）、quadTree/palette 統計型別證據不足未改。
- puncture node type3/segment bit3 消費者、execute 後 flagInversion（無能量消費者）未實作。
- 環組裝 junction 選 use 為推定（pinch 環分解可能與 BoundaryTracer 不同）；segment 多元件（編輯重建）逐元件外環近似；ringPix 取樣映射推定。
- 未 Windows 實機驗證；未打包 exe/zip。

## Samples 節點差分（CLI 同口徑，detail=1 為主）

| Sample | 官方引用 | 官方段(L+C) | audit14 detail1 | audit15 detail1 | audit15 detail2 | audit15 detail0 |
|---|---:|---:|---:|---:|---:|---:|
| Logo With Blending Small | 128 | 96 | 203 | **215** | 225 | 235 |
| Logo With Blending | 381 | 334 | 393 | **379** | 421 | 489 |
| Logo With Transparency | 253 | 223 | 342 | **339** | 327 | 347 |
| Logo Without Blending | 280 | 248 | 249 | **245** | 257 | 245 |

歸因：外環 prior 使島邊界 prior 減半（證據優先、不擬合回退）：Blending detail1 393→379（近官方 381）、detail2 459→421；Small detail1 203→215、Blending detail0 455→489 變差。float 型別與 air 改動對四樣本節點無影響（消融同值）。

## 驗證

- CLI：`g++ -O2 -std=c++17 src/engine.cpp src/image_io.cpp src/main_cli.cpp` 成功，四樣本 detail0/1/2 實跑（上表）；`-Wall -Wextra` 僅既有 3 個 unused-function 警告。
- ASAN/UBSAN：`-O1 -g -fsanitize=address,undefined` Blending detail1 379、Transparency detail1 339，皆 exit 0、stderr 空、與 O2 同節點。
- 未改任何 preset 值。

## 逐項表

| # | 節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| 1 | V1 外環模型 | traceBoundary 逐 segment 只追一次 | dll.c L11310 execute 首次遇到且 region+32=0 才 trace | 一致 | audit15已修 | region 環=元件外環 |
| 2 | V1 外環模型 | segment 為同色連通元件 | segment-identity §2 renumber 4-連通 | 一致 | 盤點複核 |  |
| 3 | V1 外環模型 | GM 總轉角期望 +2π | residual-gm-air §1.4 L44810 | 一致 | 盤點複核 | 反向環必被記入待查 |
| 4 | V1 外環模型 | GM coverage 恆正 | residual-gm-air §1.6 鞋帶無 abs | 一致 | 盤點複核 |  |
| 5 | V1 外環模型 | island parent coverage 修正存在 | residual-gm-air §1.7 | 一致 | 盤點複核 | parent 寫入者死欄位 audit9 |
| 6 | V1 外環模型 | 洞邊界只屬 island 外環 | 外環模型推論（trace 一次+轉角+2π） | 一致 | audit15已修 | 父 region 環不含洞 |
| 7 | V1 外環模型 | 正面積環數=segment 數 Blending | 實測 13 環/13 segment | 一致 | 盤點複核 | detail1 |
| 8 | V1 外環模型 | 正面積環數=segment 數 Small | 實測 8 環/8 路徑 | 一致 | 盤點複核 |  |
| 9 | V1 外環模型 | 正面積環數 Transparency | 實測 10 環（含透明元件） | 一致 | 盤點複核 | 路徑6/色4 |
| 10 | V1 外環模型 | 洞側環保留 parity 全標 | 變體實測 newly 5436/輪 | 推定偏離 | audit15已修 | 負面積環 base 判定全節點 |
| 11 | V1 外環模型 | 洞側環 antiPrior 被 clear 為 0 | 變體實測 antiPrior=0 | 推定偏離 | audit15已修 | 後續環 clear 共享節點 |
| 12 | V1 外環模型 | 無 dedup detail2 爆炸 5861 | 變體實測 Blending detail2 | 推定偏離 | audit15已修 | 與 audit14 wedge 爆炸 5869 同型 |
| 13 | V1 外環模型 | dedup 合併兩側為錯誤映射 | 外環模型 | 推定偏離 | audit15已修 | 改只保留面積>0 |
| 14 | V1 外環模型 | dedup 面積定向反向洞環 | 外環模型 | 推定偏離 | audit15已修 | 不再 reverse |
| 15 | V1 外環模型 | identities 合併兩側錯誤 | checkFlagged 逐 region | 推定偏離 | audit15已修 | identity 只取該環 segment |
| 16 | V1 外環模型 | appearance 表減半根因 | dedup 合併 | 一致 | audit15已修 | 外環出現表自然計數 |
| 17 | V1 外環模型 | clear 逐環抹除為原版行為 | flagForRegion L24988 清低 nibble | 一致 | 盤點複核 | 共享節點後環覆寫 |
| 18 | V1 外環模型 | mark newly 重計為原版行為 | setNodeInversionState bit1 回傳 | 一致 | 盤點複核 | clear 後重標再計 |
| 19 | V1 外環模型 | anti 環映射爆炸根因結案 | 洞側環 parity 全標實測 | 一致 | audit15已修 | 非 wedge 公式 |
| 20 | V1 外環模型 | 乾淨 wedge 實作無爆炸 | 變體 detail2 393/anti newly=0 | 一致 | 盤點複核 | audit14 實驗實作差異推定 |
| 21 | V1 外環模型 | wedge 扇區模型被外環取代 | findPotential 逐環 triple | 一致 | audit15已修 | junction triple=環鄰點 |
| 22 | V1 外環模型 | frame 環面積<0 丟棄 | 實測 loop0 n=1600 area<0 | 一致 | audit15已修 | 背景外環含圖框 |
| 23 | V1 外環模型 | 透明元件正面積環保留 | Transparency ids=-1 正環 | 一致 | 盤點複核 | transparent region 存在 |
| 24 | V1 外環模型 | vars 環覆蓋 Small 全 1 次 | 實測 cover 1:2900 | 一致 | 盤點複核 |  |
| 25 | V1 外環模型 | vars 環覆蓋 Blending 1/2/3 次 | 實測 7032/2266/2 | 一致 | 盤點複核 | 並排邊界兩環 |
| 26 | V1 外環模型 | vars 環覆蓋 Transparency 全 1 次 | 實測 1:5850 | 一致 | 盤點複核 |  |
| 27 | V1 外環模型 | vars 環覆蓋 Without 全 1 次 | 實測 1:6516 | 一致 | 盤點複核 |  |
| 28 | V1 外環模型 | 環組裝 junction 選 use 推定 | usesByShape 首個起點吻合 | 推定偏離 | 已知未修 | pinch 環分解可能不同 |
| 29 | V1 外環模型 | segment 多元件時環數>segment | 編輯重建 label 模式 | 推定偏離 | 已知未修 | 逐元件外環近似 |
| 30 | V1 外環模型 | region+40 segment 表逐項旗標 | findPotential L13640 ce_step/旗標 | 一致 | 盤點複核 | puncture 逐環項對應 |
| 31 | V2 prior/anti/puncture/air | prior 逐外環 triple | findPotential L13480-13710 | 一致 | audit15已修 | 取代 chain 雙側 |
| 32 | V2 prior/anti/puncture/air | 島邊界 prior 只計一次 | 外環模型 | 一致 | audit15已修 | audit13 雙計偏離修正 |
| 33 | V2 prior/anti/puncture/air | 並排邊界 prior 兩環各一次 | 外環模型 | 一致 | audit15已修 |  |
| 34 | V2 prior/anti/puncture/air | junction prior triple 環鄰點 | findPotential 環節點 k 鄰點 | 一致 | audit15已修 | wedge 暫緩結案 |
| 35 | V2 prior/anti/puncture/air | prior 形式依 ringPix<=7 Quad | region+0<=7 分支 | 一致 | audit15已修 | ringPix 取樣 air comp |
| 36 | V2 prior/anti/puncture/air | ringPix 取樣環內左法線 | 面積>0 環內方向 | 推定偏離 | 已知未修 | 取樣失敗退 identity 計數 |
| 37 | V2 prior/anti/puncture/air | priorType1 大 region 不加 | sqrt assert abort 明示偏離 | 推定偏離 | 已知未修 | preset 全 3 |
| 38 | V2 prior/anti/puncture/air | anti prior 逐外環出現 | findPotential L13640 環迴圈內 | 一致 | audit15已修 | 取代 antiMult/wedge 扇區 |
| 39 | V2 prior/anti/puncture/air | anti meas 逐 node 一次 | L13831 環外 | 一致 | 盤點複核 |  |
| 40 | V2 prior/anti/puncture/air | anti 標記 count=3 衰減至1 | setNodeInversionState/decrement | 一致 | 盤點複核 |  |
| 41 | V2 prior/anti/puncture/air | detectAnti 只查外環 | flagForRegion 逐 region | 一致 | audit15已修 |  |
| 42 | V2 prior/anti/puncture/air | onlyRegs identity 單 segment | checkFlagged L39291 | 一致 | audit15已修 |  |
| 43 | V2 prior/anti/puncture/air | GM flagged 全 region 非誤標 | 實測 gmflag 13 regs newly=0 | 一致 | 盤點複核 | 壞像素待查集合 |
| 44 | V2 prior/anti/puncture/air | puncture 逐外環中心 | punctureCorners L14794 | 一致 | audit15已修 | 含 junction 中心 |
| 45 | V2 prior/anti/puncture/air | puncture 環節點<=6 跳過 | L14985 region+32<=6 | 一致 | audit15已修 | 取代 chain 長度口徑 |
| 46 | V2 prior/anti/puncture/air | puncture 特徵環鄰點 i-3..i+3 | 特徵構造 Part3 | 一致 | audit15已修 |  |
| 47 | V2 prior/anti/puncture/air | puncture skip 逐環項 | segment 表 bit0 逐項 | 一致 | audit15已修 | 不跳其他環同節點 |
| 48 | V2 prior/anti/puncture/air | puncture quad 側不受 skip | 分支序 audit13 | 一致 | 盤點複核 |  |
| 49 | V2 prior/anti/puncture/air | puncture node type3 副作用 | L15374 type=3 | 證據不足 | 已知未修 | removeRedundant/fit 消費者未建模 |
| 50 | V2 prior/anti/puncture/air | puncture segment bit3 | L15158 flag/=8 | 證據不足 | 已知未修 | 消費者未坐實 |
| 51 | V2 prior/anti/puncture/air | air 面積逐外環鞋帶 | updateArea L24211 | 一致 | audit15已修 | 取代 chain 符號組裝 |
| 52 | V2 prior/anti/puncture/air | air target=ringPix | region+0 像素數 | 一致 | audit15已修 |  |
| 53 | V2 prior/anti/puncture/air | air coef=prior*airWeight | CS+120 preset 5 | 一致 | 盤點複核 |  |
| 54 | V2 prior/anti/puncture/air | air 梯度解析逐環邊 | residual-gm-air §2.2 | 一致 | audit15已修 | 符號以能量梯度校正 |
| 55 | V2 prior/anti/puncture/air | air 只 ringPix<=7 參與 | findPotential L13352 | 一致 | 盤點複核 |  |
| 56 | V2 prior/anti/puncture/air | measurement type0 逐 node | findPotential | 一致 | 盤點複核 | junction 共享計一次 |
| 57 | V2 prior/anti/puncture/air | measurement type2 死區0.7 | 硬編碼常數 | 一致 | 盤點複核 | preset 無使用 |
| 58 | V2 prior/anti/puncture/air | GM meas type1 crumb | findPotential GM | 一致 | 盤點複核 |  |
| 59 | V2 prior/anti/puncture/air | endOfIteration puncture 分支 | dll.c L12386 | 一致 | 盤點複核 | decrement+checkFlagged resetBestYet |
| 60 | V2 prior/anti/puncture/air | endOfIteration 一般分支 | dll.c L12386 iter%10==9 | 一致 | 盤點複核 | forceCGReset(0) |
| 61 | V2 prior/anti/puncture/air | afterCGReset(0) resetBestYet | L12297 AA 且旗標0 | 一致 | 盤點複核 |  |
| 62 | V2 prior/anti/puncture/air | execute 後 flagInversion 一次 | L15901 AA | 證據不足 | 已知未修 | 無能量消費者未實作 |
| 63 | V2 prior/anti/puncture/air | execute 前無 initial flag | execute L15680 順序 | 一致 | 盤點複核 | initialize→phases→flag |
| 64 | V2 prior/anti/puncture/air | junction 共享可動變數保留 | audit14 node 48B 共享 | 一致 | 盤點複核 | varCopies 寫回全副本 |
| 65 | V2 prior/anti/puncture/air | edge/margin clamp 保留 | clampAfterMove 證據 | 一致 | 盤點複核 |  |
| 66 | V3 float型別 | colorF float[4] | segment+152 證據表確定 | 一致 | audit15已修 | 原 double[4] |
| 67 | V3 float型別 | totalS float[4] | segment+12 | 一致 | 盤點複核 | SegStat sum audit14 |
| 68 | V3 float型別 | totalQ float[4] | segment+100 | 一致 | audit15已修 | Shadow Q 改 float |
| 69 | V3 float型別 | interior S float[4] | segment+116 | 一致 | audit15已修 | Shadow intSum 改 float |
| 70 | V3 float型別 | interior Q float[4] | segment+132 | 一致 | audit15已修 | Shadow intQ/cluster Q 改 float |
| 71 | V3 float型別 | SegStat q 純量合併 | totalQ 逐通道 float[4] | 推定偏離 | 已知未修 | 四通道合併純量近似 |
| 72 | V3 float型別 | colorF 寫入窄化 float | colorNormF | 一致 | audit15已修 |  |
| 73 | V3 float型別 | colorF 距離 double 讀 float | pixelCostNormF | 一致 | audit15已修 | snap/cluster 消費者 |
| 74 | V3 float型別 | shadow 累加 float 增量 | addPixelF float 累加 | 一致 | audit15已修 |  |
| 75 | V3 float型別 | cluster interior 累加 float | rebuild interior 統計 | 一致 | audit15已修 |  |
| 76 | V3 float型別 | quadTree Stats double S/Q | preSegmentation 統計型別未坐實 | 證據不足 | 已知未修 | 16x16 block 變異數 |
| 77 | V3 float型別 | palette Entry double v/w | PaletteFinder 型別未坐實 | 證據不足 | 已知未修 |  |
| 78 | V4 GM映射 | GM 投放逐外環側變體 | findPotential 逐 region 邊投放 | 推定偏離 | 已知未修 | 變體量化後不採用 |
| 79 | V4 GM映射 | GM 外環投放 Blending d1 463 | 變體實測 vs 現行 379 | 推定偏離 | 已知未修 | coverage 模型依賴雙側 crumb |
| 80 | V4 GM映射 | GM 外環投放 Small d1 223 | 變體實測 vs 現行 215 | 推定偏離 | 已知未修 |  |
| 81 | V4 GM映射 | GM 外環投放 Transparency d1 319 | 變體實測 vs 現行 339 | 一致 | 盤點複核 | 改善但整體變差 |
| 82 | V4 GM映射 | GM 雙側投放保留 | chain 兩側 crumb | 推定偏離 | 已知未修 | 島邊界父側 crumb 為補償近似 |
| 83 | V4 GM映射 | GM 總轉角 chain 閉環檢查 | 原版逐 region 環 +2π | 推定偏離 | 已知未修 | 開鏈無完整環檢查 |
| 84 | V4 GM映射 | GM flagged identity segRight/Left | 壞像素片段 region | 推定偏離 | 已知未修 | chain 側 identity 近似 |
| 85 | V4 GM映射 | island parent 死欄位 | audit9 機器碼 | 一致 | 盤點複核 | island 修正 no-op |
| 86 | V5 證據不足深挖 | label alpha>=16 濾除 | 原版透明段全參與 | 推定偏離 | 已知未修 | 保留透明段 detail2 爆炸未查 |
| 87 | V5 證據不足深挖 | enforce 透明段不參與 | flat 已濾 alpha<16 | 推定偏離 | 已知未修 |  |
| 88 | V5 證據不足深挖 | pixelCost stale cache | boundary-cost-evidence §3 | 推定偏離 | 已知未修 | 我方新鮮值近似 |
| 89 | V5 證據不足深挖 | cluster cache 清除 | 原版不更新新舊混雜 | 推定偏離 | 已知未修 |  |
| 90 | V5 證據不足深挖 | removeRedundant pattern 未實作 | 僅非 AA L11788 | 推定偏離 | 已知未修 | pattern 表已坐實 |
| 91 | V5 證據不足深挖 | removeRedundant edge/margin 旗標 | 0x40/0x80 L10074 | 證據不足 | 已知未修 | compaction 未還原 |
| 92 | V5 證據不足深挖 | fitChain 抽稀>=4px | ce_step 未坐實 | 推定偏離 | 已知未修 | 關抽稀實驗不能單刪 |
| 93 | V5 證據不足深挖 | quadTerm ce_step=1 | segment 表 +8 欄位 | 推定偏離 | 已知未修 | 逐像素步長自洽 |
| 94 | V5 證據不足深挖 | angular lenPen n1/n2 | blackbox Part1 | 推定偏離 | 已知未修 |  |
| 95 | V5 證據不足深挖 | cornerDeg 轉角保留 | 產品欄位 | 推定偏離 | 已知未修 |  |
| 96 | V5 證據不足深挖 | node+28 旗標語意 | 欄位無名 | 證據不足 | 已知未修 | puncture type3 寫入 |
| 97 | V5 證據不足深挖 | region+16 名稱 | segment+28 palette 索引推定 | 證據不足 | 已知未修 |  |
| 98 | V5 證據不足深挖 | basket 大小來源 | GM+96 物件 +80 | 證據不足 | 已知未修 | 不影響公式 |
| 99 | V5 證據不足深挖 | measurement type2 啟用路徑 | preset 無使用 | 證據不足 | 已知未修 | 公式確定 |
| 100 | V5 證據不足深挖 | OnUnitCircle 第二點身分 | align3 坐實 node i+2 | 一致 | 盤點複核 |  |
| 101 | V5 證據不足深挖 | baseSignOffset 奇數回2 | bad parity L24769 | 一致 | 盤點複核 |  |
| 102 | V5 證據不足深挖 | computeInsideNormal 公式 | L24389 | 一致 | 盤點複核 | 外環定向下指向環內 |
| 103 | V5 證據不足深挖 | raySign 容差 1e-4 | L21285 | 一致 | 盤點複核 |  |
| 104 | V5 證據不足深挖 | pointOnSeg 容差 | L20996 1e-4/1e-8 | 一致 | 盤點複核 |  |
| 105 | V5 證據不足深挖 | interSign ±1/±2 | L21037 | 一致 | 盤點複核 |  |
| 106 | N1 分割分支 | if (!A.n // !B.n) return 0; | src/engine.cpp:905 | 一致 | 盤點複核 |  |
| 107 | N1 分割分支 | for (int i = 0; i < 4; ++i) { | src/engine.cpp:907 | 一致 | 盤點複核 |  |
| 108 | N1 分割常數 | L913 常數 89 | src/engine.cpp:913 | 一致 | 盤點複核 | // size penalty（audit2 A#89，preset weight=0 不觸發）： |
| 109 | N1 分割分支 | if (sizePenaltyWeight > 0) | src/engine.cpp:915 | 一致 | 盤點複核 |  |
| 110 | N1 分割常數 | L916 常數 1.0 | src/engine.cpp:916 | 一致 | 盤點複核 | metric -= sizePenaltyWeight * (std::pow(1.0 / A.n, sizePenal |
| 111 | N1 分割常數 | L917 常數 1.0 | src/engine.cpp:917 | 一致 | 盤點複核 | std::pow(1.0 / B.n, sizePenaltyPower) - |
| 112 | N1 分割常數 | L918 常數 1.0 | src/engine.cpp:918 | 一致 | 盤點複核 | std::pow(1.0 / (A.n + B.n), sizePenaltyPower)); |
| 113 | N1 分割函式 | quadTreeSegments | src/engine.cpp:924 | 一致 | 盤點複核 | std::vector<int> quadTreeSegments(const Image& img, double l |
| 114 | N1 分割分支 | for (int yy = y; yy < y + size; ++yy) for (int xx = x; xx < x + size;  | src/engine.cpp:930 | 一致 | 盤點複核 |  |
| 115 | N1 分割分支 | if (xx >= 0 && yy >= 0 && xx < W && yy < H) seg[(size_t)yy * W + xx] = | src/engine.cpp:931 | 一致 | 盤點複核 |  |
| 116 | N1 分割分支 | if (x >= W // y >= H) return st; | src/engine.cpp:936 | 一致 | 盤點複核 |  |
| 117 | N1 分割分支 | if (size == 1) { | src/engine.cpp:937 | 一致 | 盤點複核 |  |
| 118 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { st.S[ch] = v[ch]; st.Q[ch] = v[ch] *  | src/engine.cpp:939 | 一致 | 盤點複核 |  |
| 119 | N1 分割分支 | for (auto& c : child) { | src/engine.cpp:946 | 一致 | 盤點複核 |  |
| 120 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { st.S[ch] += c.S[ch]; st.Q[ch] += c.Q[ | src/engine.cpp:948 | 一致 | 盤點複核 |  |
| 121 | N1 分割分支 | if (st.n) { | src/engine.cpp:950 | 一致 | 盤點複核 |  |
| 122 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { sumQ += st.Q[ch]; sumS2 += st.S[ch] * | src/engine.cpp:952 | 一致 | 盤點複核 |  |
| 123 | N1 分割分支 | if (lambdaPre >= st.var) { if (root) setId(x, y, size); } | src/engine.cpp:955 | 一致 | 盤點複核 |  |
| 124 | N1 分割分支 | for (int i = 0; i < 4; ++i) | src/engine.cpp:959 | 一致 | 盤點複核 |  |
| 125 | N1 分割分支 | if (lambdaPre >= child[i].var) setId(cx[i], cy[i], half); | src/engine.cpp:960 | 一致 | 盤點複核 |  |
| 126 | N1 分割分支 | for (int y = 0; y < H; y += 16) for (int x = 0; x < W; x += 16) | src/engine.cpp:964 | 一致 | 盤點複核 |  |
| 127 | N1 分割常數 | L964 常數 16 | src/engine.cpp:964 | 一致 | 盤點複核 | for (int y = 0; y < H; y += 16) for (int x = 0; x < W; x +=  |
| 128 | N1 分割常數 | L964 常數 16 | src/engine.cpp:964 | 一致 | 盤點複核 | for (int y = 0; y < H; y += 16) for (int x = 0; x < W; x +=  |
| 129 | N1 分割常數 | L965 常數 16 | src/engine.cpp:965 | 一致 | 盤點複核 | compute(x, y, 16, true); |
| 130 | N1 分割分支 | for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:971 | 一致 | 盤點複核 |  |
| 131 | N1 分割分支 | if (out[i] >= 0) continue; | src/engine.cpp:973 | 一致 | 盤點複核 |  |
| 132 | N1 分割分支 | while (!stack.empty()) { | src/engine.cpp:976 | 一致 | 盤點複核 |  |
| 133 | N1 分割分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:979 | 一致 | 盤點複核 |  |
| 134 | N1 分割分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:981 | 一致 | 盤點複核 |  |
| 135 | N1 分割分支 | if (out[ni] < 0 && seg[ni] == seg[i]) { out[ni] = id; stack.push_back( | src/engine.cpp:983 | 一致 | 盤點複核 |  |
| 136 | N1 分割常數 | L990 常數 127 | src/engine.cpp:990 | 一致 | 盤點複核 | // performDiagonalExtrusions（audit4 A#127，dll.c L69068；輔助 |
| 137 | N1 分割函式 | diagonalExtrusions | src/engine.cpp:1000 | 一致 | 盤點複核 | void diagonalExtrusions(std::vector<int>& idmap, const Image |
| 138 | N1 分割分支 | if (W <= 1 // H <= 1) return; | src/engine.cpp:1002 | 一致 | 盤點複核 |  |
| 139 | N1 分割分支 | if (x < 0 // y < 0 // x >= W // y >= H) return -1; | src/engine.cpp:1004 | 一致 | 盤點複核 |  |
| 140 | N1 分割常數 | L1016 常數 255 | src/engine.cpp:1016 | 一致 | 盤點複核 | // 對角二階差分：/P0-2Pmid+P1/^2/255^2，端點出界回 0 |
| 141 | N1 分割分支 | if (x0 < 0 // y0 < 0 // x0 >= W // y0 >= H // | src/engine.cpp:1018 | 一致 | 盤點複核 |  |
| 142 | N1 分割常數 | L1019 常數 0.0 | src/engine.cpp:1019 | 證據不足 | 盤點複核 | x1 < 0 // y1 < 0 // x1 >= W // y1 >= H) return 0.0; |
| 143 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1025 | 一致 | 盤點複核 |  |
| 144 | N1 分割常數 | L1026 常數 255.0 | src/engine.cpp:1026 | 一致 | 盤點複核 | double d = (b0[ch] - 2 * bm[ch] + b1[ch]) / 255.0; |
| 145 | N1 分割分支 | for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:1031 | 一致 | 盤點複核 |  |
| 146 | N1 分割分支 | if (a < 0 // b < 0 // c < 0 // d < 0) continue; | src/engine.cpp:1033 | 一致 | 盤點複核 |  |
| 147 | N1 分割分支 | if (a == c // a == b // c == d // b == d) continue; | src/engine.cpp:1034 | 一致 | 盤點複核 |  |
| 148 | N1 分割分支 | if (a != d && b == c) mode38 = true; | src/engine.cpp:1037 | 一致 | 盤點複核 |  |
| 149 | N1 分割函式 | if | src/engine.cpp:1039 | 一致 | 盤點複核 | else if (a == d && b == c) { |
| 150 | N1 分割分支 | for (int yy = y - 1; yy <= y; ++yy) for (int xx = x - 1; xx <= x; ++xx | src/engine.cpp:1041 | 一致 | 盤點複核 |  |
| 151 | N1 分割分支 | if (diag > anti) mode38 = true; | src/engine.cpp:1045 | 一致 | 盤點複核 |  |
| 152 | N1 分割分支 | if (mode38) { | src/engine.cpp:1051 | 一致 | 盤點複核 |  |
| 153 | N1 分割分支 | if (topo1 // topo2) { | src/engine.cpp:1064 | 一致 | 盤點複核 |  |
| 154 | N1 分割分支 | if (topo1 && !topo2) | src/engine.cpp:1065 | 一致 | 盤點複核 |  |
| 155 | N1 分割分支 | if (dist1 <= dist2) idmap[(size_t)cand1y * W + cand1x] = target; | src/engine.cpp:1075 | 一致 | 盤點複核 |  |
| 156 | N1 分割常數 | L1083 常數 28 | src/engine.cpp:1083 | 一致 | 盤點複核 | // paletteIndex+28 / colorF+152 / interiorCount+96 / totalPi |
| 157 | N1 分割常數 | L1083 常數 152 | src/engine.cpp:1083 | 一致 | 盤點複核 | // paletteIndex+28 / colorF+152 / interiorCount+96 / totalPi |
| 158 | N1 分割常數 | L1083 常數 96 | src/engine.cpp:1083 | 一致 | 盤點複核 | // paletteIndex+28 / colorF+152 / interiorCount+96 / totalPi |
| 159 | N1 分割常數 | L1083 常數 8 | src/engine.cpp:1083 | 一致 | 盤點複核 | // paletteIndex+28 / colorF+152 / interiorCount+96 / totalPi |
| 160 | N1 分割常數 | L1086 常數 77661 | src/engine.cpp:1086 | 一致 | 盤點複核 | // SubPixel execute 之後（Segmenter::execute L77582-77661 確定）。 |
| 161 | N1 分割常數 | L1090 常數 152 | src/engine.cpp:1090 | 一致 | 盤點複核 | float colorF[4] = {0, 0, 0, 0}; // audit15 float[4]（+152 確定） |
| 162 | N1 分割常數 | L1100 常數 100 | src/engine.cpp:1100 | 一致 | 盤點複核 | std::vector<int> label((size_t)W * H, -1); // 僅 alpha 遮罩（原版無 |
| 163 | N1 分割分支 | if (palette.empty()) return SegMap{label, {}}; | src/engine.cpp:1101 | 一致 | 盤點複核 |  |
| 164 | N1 分割分支 | for (size_t i = 0; i < img.pixels.size(); ++i) label[i] = 0; | src/engine.cpp:1104 | 一致 | 盤點複核 |  |
| 165 | N1 分割常數 | L1105 常數 113 | src/engine.cpp:1105 | 一致 | 盤點複核 | // overSegmentation（audit4 A#113/#114/#117/#127/#129，dll.c |
| 166 | N1 分割常數 | L1105 常數 114 | src/engine.cpp:1105 | 一致 | 盤點複核 | // overSegmentation（audit4 A#113/#114/#117/#127/#129，dll.c |
| 167 | N1 分割常數 | L1105 常數 117 | src/engine.cpp:1105 | 一致 | 盤點複核 | // overSegmentation（audit4 A#113/#114/#117/#127/#129，dll.c |
| 168 | N1 分割常數 | L1105 常數 127 | src/engine.cpp:1105 | 一致 | 盤點複核 | // overSegmentation（audit4 A#113/#114/#117/#127/#129，dll.c |
| 169 | N1 分割常數 | L1105 常數 129 | src/engine.cpp:1105 | 一致 | 盤點複核 | // overSegmentation（audit4 A#113/#114/#117/#127/#129，dll.c |
| 170 | N1 分割分支 | if (true) { | src/engine.cpp:1125 | 一致 | 盤點複核 |  |
| 171 | N1 分割常數 | L1126 常數 62712 | src/engine.cpp:1126 | 一致 | 盤點複核 | // audit5 neighbors4 表序（絕對證據 dll.c:62712 mergeAndSwapLoop |
| 172 | N1 分割常數 | L1130 常數 8 | src/engine.cpp:1130 | 一致 | 盤點複核 | const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1}; |
| 173 | N1 分割常數 | L1131 常數 8 | src/engine.cpp:1131 | 一致 | 盤點複核 | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; |
| 174 | N1 分割分支 | for (size_t i = 0; i < N; ++i) { | src/engine.cpp:1135 | 一致 | 盤點複核 |  |
| 175 | N1 分割分支 | if (label[i] < 0) seg[i] = -1; | src/engine.cpp:1136 | 一致 | 盤點複核 |  |
| 176 | N1 分割分支 | for (size_t i = 0; i < N; ++i) { | src/engine.cpp:1140 | 一致 | 盤點複核 |  |
| 177 | N1 分割分支 | if (seg[i] < 0) continue; | src/engine.cpp:1141 | 一致 | 盤點複核 |  |
| 178 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) S.sum[ch] += v[ch]; | src/engine.cpp:1145 | 一致 | 盤點複核 |  |
| 179 | N1 分割分支 | while (redirect[root] != root) root = redirect[root]; | src/engine.cpp:1152 | 一致 | 盤點複核 |  |
| 180 | N1 分割分支 | while (redirect[id] != root) { int nxt = redirect[id]; redirect[id] =  | src/engine.cpp:1153 | 一致 | 盤點複核 |  |
| 181 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) A.sum[ch] += B.sum[ch]; | src/engine.cpp:1161 | 一致 | 盤點複核 |  |
| 182 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { A.sum[ch] -= v[ch]; B.sum[ch] += v[ch | src/engine.cpp:1170 | 一致 | 盤點複核 |  |
| 183 | N1 分割分支 | for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:1178 | 一致 | 盤點複核 |  |
| 184 | N1 分割分支 | if (seg[i] < 0 // nseg[i] >= 0) continue; | src/engine.cpp:1180 | 一致 | 盤點複核 |  |
| 185 | N1 分割分支 | while (!stack.empty()) { | src/engine.cpp:1185 | 一致 | 盤點複核 |  |
| 186 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) S.sum[ch] += v[ch]; | src/engine.cpp:1190 | 一致 | 盤點複核 |  |
| 187 | N1 分割分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:1192 | 一致 | 盤點複核 |  |
| 188 | N1 分割分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1194 | 一致 | 盤點複核 |  |
| 189 | N1 分割分支 | if (nseg[ni] < 0 && seg[ni] >= 0 && resolve(seg[ni]) == srcId) { | src/engine.cpp:1196 | 一致 | 盤點複核 |  |
| 190 | N1 分割常數 | L1209 常數 120 | src/engine.cpp:1209 | 一致 | 盤點複核 | // audit3 A#120：factor 存 float（PixelSegmenter::initialize 證據 |
| 191 | N1 分割分支 | if (lambda > metric // forced) { | src/engine.cpp:1219 | 一致 | 盤點複核 |  |
| 192 | N1 分割常數 | L1223 常數 255 | src/engine.cpp:1223 | 一致 | 盤點複核 | // swap：mean 含像素本身，255 尺度與正規化尺度等比（精度差標明） |
| 193 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1225 | 一致 | 盤點複核 |  |
| 194 | N1 分割分支 | if (pixelCostNorm(pix, meanC) > pixelCostNorm(pix, meanN)) { | src/engine.cpp:1230 | 一致 | 盤點複核 |  |
| 195 | N1 分割分支 | if (pixelCostNorm(pix, meanN) > pixelCostNorm(pix, meanC)) { | src/engine.cpp:1235 | 一致 | 盤點複核 |  |
| 196 | N1 分割常數 | L1244 常數 8 | src/engine.cpp:1244 | 一致 | 盤點複核 | int nDirs = mode == 1 ? 8 : 2; // mode0/2 只查 neighbors4 前二（右 |
| 197 | N1 分割分支 | for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:1245 | 一致 | 盤點複核 |  |
| 198 | N1 分割分支 | if (seg[i] < 0) continue; | src/engine.cpp:1247 | 一致 | 盤點複核 |  |
| 199 | N1 分割分支 | for (int d = 0; d < nDirs; ++d) { | src/engine.cpp:1249 | 一致 | 盤點複核 |  |
| 200 | N1 分割分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1251 | 一致 | 盤點複核 |  |
| 201 | N1 分割分支 | if (seg[ni] < 0) continue; | src/engine.cpp:1253 | 一致 | 盤點複核 |  |
| 202 | N1 分割分支 | if (neighId == centerId) continue; | src/engine.cpp:1255 | 一致 | 盤點複核 |  |
| 203 | N1 分割分支 | if (mode == 2) { | src/engine.cpp:1256 | 一致 | 盤點複核 |  |
| 204 | N1 分割分支 | if (stats[centerId].n < minEff // stats[neighId].n < minEff) { | src/engine.cpp:1257 | 一致 | 盤點複核 |  |
| 205 | N1 分割分支 | for (int iter = 0; iter < st.ep.segIterations; ++iter) { | src/engine.cpp:1269 | 一致 | 盤點複核 |  |
| 206 | N1 分割分支 | if (st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed)) b | src/engine.cpp:1271 | 一致 | 盤點複核 |  |
| 207 | N1 分割分支 | if (st.ep.numIterBtwnRenum > 0 && (iter + 1) % st.ep.numIterBtwnRenum  | src/engine.cpp:1273 | 一致 | 盤點複核 |  |
| 208 | N1 分割分支 | if (diag) { | src/engine.cpp:1277 | 一致 | 盤點複核 |  |
| 209 | N1 分割分支 | for (size_t i = 0; i < N; ++i) if (seg[i] >= 0) seg[i] = resolve(seg[i | src/engine.cpp:1279 | 一致 | 盤點複核 |  |
| 210 | N1 分割分支 | if (st.minArea > 0) { | src/engine.cpp:1283 | 一致 | 盤點複核 |  |
| 211 | N1 分割分支 | for (size_t id = 0; id < stats.size(); ++id) { | src/engine.cpp:1292 | 一致 | 盤點複核 |  |
| 212 | N1 分割分支 | if (stats[id].n) | src/engine.cpp:1294 | 一致 | 盤點複核 |  |
| 213 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:1295 | 一致 | 盤點複核 |  |
| 214 | N1 分割分支 | for (size_t i = 0; i < N; ++i) if (seg[i] >= 0) out.id[i] = resolve(se | src/engine.cpp:1298 | 一致 | 盤點複核 |  |
| 215 | N1 分割常數 | L1305 常數 131 | src/engine.cpp:1305 | 一致 | 盤點複核 | // diagonal→mergeLoop(own<=4)（audit4 A#131）；merge metric = |
| 216 | N1 分割常數 | L1310 常數 1.2 | src/engine.cpp:1310 | 證據不足 | 盤點複核 | // 軸向比<=1.2、delta<1e-5 改屬最重鄰居段（beaches-evidence 確定）。 |
| 217 | N1 分割常數 | L1310 常數 5 | src/engine.cpp:1310 | 一致 | 盤點複核 | // 軸向比<=1.2、delta<1e-5 改屬最重鄰居段（beaches-evidence 確定）。 |
| 218 | N1 分割常數 | L1322 常數 8 | src/engine.cpp:1322 | 一致 | 盤點複核 | const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1}; |
| 219 | N1 分割常數 | L1323 常數 8 | src/engine.cpp:1323 | 一致 | 盤點複核 | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; |
| 220 | N1 分割分支 | if (sg.paletteIndex >= 0 && sg.paletteIndex < (int)palette.size()) | src/engine.cpp:1326 | 一致 | 盤點複核 |  |
| 221 | N1 分割分支 | for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:1361 | 一致 | 盤點複核 |  |
| 222 | N1 分割分支 | if (id < 0 // id >= (int)rs.size()) continue; | src/engine.cpp:1363 | 一致 | 盤點複核 |  |
| 223 | N1 分割分支 | if (recomputeColorF) { | src/engine.cpp:1366 | 一致 | 盤點複核 |  |
| 224 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) totalS[id][ch] += v[ch]; | src/engine.cpp:1368 | 一致 | 盤點複核 |  |
| 225 | N1 分割分支 | for (size_t id = 0; id < rs.size(); ++id) { | src/engine.cpp:1371 | 一致 | 盤點複核 |  |
| 226 | N1 分割分支 | for (int cur : rs[id].members) { | src/engine.cpp:1374 | 一致 | 盤點複核 |  |
| 227 | N1 分割分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:1377 | 一致 | 盤點複核 |  |
| 228 | N1 分割常數 | L1377 常數 8 | src/engine.cpp:1377 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 229 | N1 分割分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1379 | 一致 | 盤點複核 |  |
| 230 | N1 分割分支 | if (sm.id[ni] != (int)id) { | src/engine.cpp:1381 | 一致 | 盤點複核 |  |
| 231 | N1 分割分支 | if (!interior) { | src/engine.cpp:1386 | 一致 | 盤點複核 |  |
| 232 | N1 分割分支 | if (recomputeColorF) { | src/engine.cpp:1390 | 一致 | 盤點複核 |  |
| 233 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1397 | 一致 | 盤點複核 |  |
| 234 | N1 分割分支 | if (recomputeColorF && rs[id].total > 0 && | src/engine.cpp:1402 | 一致 | 盤點複核 |  |
| 235 | N1 分割分支 | if (rs[id].stat.n > 2) { | src/engine.cpp:1404 | 一致 | 盤點複核 |  |
| 236 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1405 | 一致 | 盤點複核 |  |
| 237 | N1 分割分支 | for (auto& a : interiorVals) vals.push_back(a[ch]); | src/engine.cpp:1408 | 一致 | 盤點複核 |  |
| 238 | N1 分割常數 | L1410 常數 255.0 | src/engine.cpp:1410 | 一致 | 盤點複核 | sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0; |
| 239 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:1413 | 一致 | 盤點複核 |  |
| 240 | N1 分割分支 | if (recomputeColorF) { pixelCostCache.clear(); pixelCostReplaceCache.c | src/engine.cpp:1418 | 一致 | 盤點複核 |  |
| 241 | N1 分割分支 | if (S.n <= 0) return 0.0; | src/engine.cpp:1422 | 一致 | 盤點複核 |  |
| 242 | N1 分割常數 | L1422 常數 0.0 | src/engine.cpp:1422 | 證據不足 | 盤點複核 | if (S.n <= 0) return 0.0; |
| 243 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1424 | 一致 | 盤點複核 |  |
| 244 | N1 分割常數 | L1426 常數 0.0 | src/engine.cpp:1426 | 證據不足 | 盤點複核 | cost += std::max(0.0, c.Q[ch] - S.n * mean * mean); |
| 245 | N1 分割常數 | L1432 常數 9 | src/engine.cpp:1432 | 一致 | 盤點複核 | // pixelCost：中心段在首位、鄰居段 dx8 序去重、上限 9（確定） |
| 246 | N1 分割常數 | L1436 常數 9 | src/engine.cpp:1436 | 一致 | 盤點複核 | int ids[9]; int nIds = 0; |
| 247 | N1 分割分支 | if (sid < 0 // sid >= (int)sm.segs.size() // sid == excludeSeg) return | src/engine.cpp:1438 | 一致 | 盤點複核 |  |
| 248 | N1 分割分支 | for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:1439 | 一致 | 盤點複核 |  |
| 249 | N1 分割分支 | if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:1440 | 一致 | 盤點複核 |  |
| 250 | N1 分割常數 | L1440 常數 9 | src/engine.cpp:1440 | 一致 | 盤點複核 | if (nIds < 9) ids[nIds++] = sid; |
| 251 | N1 分割分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:1443 | 一致 | 盤點複核 |  |
| 252 | N1 分割常數 | L1443 常數 8 | src/engine.cpp:1443 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 253 | N1 分割分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1445 | 一致 | 盤點複核 |  |
| 254 | N1 分割分支 | if (nIds == 0) return 1e100; | src/engine.cpp:1448 | 一致 | 盤點複核 |  |
| 255 | N1 分割分支 | if (!outIds) { | src/engine.cpp:1449 | 一致 | 盤點複核 |  |
| 256 | N1 分割分支 | if (it != pixelCostCache.end()) return it->second; | src/engine.cpp:1454 | 一致 | 盤點複核 |  |
| 257 | N1 分割分支 | for (int j = 0; j < nIds; ++j) { | src/engine.cpp:1456 | 一致 | 盤點複核 |  |
| 258 | N1 分割常數 | L1464 常數 0.0 | src/engine.cpp:1464 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 259 | N1 分割常數 | L1465 常數 0.0 | src/engine.cpp:1465 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps  |
| 260 | N1 分割分支 | for (int j = 0; j < nIds; ++j) { | src/engine.cpp:1470 | 一致 | 盤點複核 |  |
| 261 | N1 分割常數 | L1479 常數 0.0 | src/engine.cpp:1479 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 262 | N1 分割常數 | L1480 常數 0.0 | src/engine.cpp:1480 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps  |
| 263 | N1 分割常數 | L1488 常數 9 | src/engine.cpp:1488 | 一致 | 盤點複核 | int ids[9]; int nIds = 0; |
| 264 | N1 分割分支 | if (sid == ownSeg) sid = refSeg; | src/engine.cpp:1490 | 一致 | 盤點複核 |  |
| 265 | N1 分割分支 | if (sid < 0 // sid >= (int)sm.segs.size()) return; | src/engine.cpp:1491 | 一致 | 盤點複核 |  |
| 266 | N1 分割分支 | for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:1492 | 一致 | 盤點複核 |  |
| 267 | N1 分割分支 | if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:1493 | 一致 | 盤點複核 |  |
| 268 | N1 分割常數 | L1493 常數 9 | src/engine.cpp:1493 | 一致 | 盤點複核 | if (nIds < 9) ids[nIds++] = sid; |
| 269 | N1 分割分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:1496 | 一致 | 盤點複核 |  |
| 270 | N1 分割常數 | L1496 常數 8 | src/engine.cpp:1496 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 271 | N1 分割分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1498 | 一致 | 盤點複核 |  |
| 272 | N1 分割分支 | if (nIds == 0) return 1e100; | src/engine.cpp:1501 | 一致 | 盤點複核 |  |
| 273 | N1 分割分支 | if (itc != pixelCostReplaceCache.end()) return itc->second; | src/engine.cpp:1509 | 一致 | 盤點複核 |  |
| 274 | N1 分割分支 | for (int j = 0; j < nIds; ++j) { | src/engine.cpp:1511 | 一致 | 盤點複核 |  |
| 275 | N1 分割常數 | L1519 常數 0.0 | src/engine.cpp:1519 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 276 | N1 分割常數 | L1520 常數 0.0 | src/engine.cpp:1520 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps  |
| 277 | N1 分割常數 | L1529 常數 16 | src/engine.cpp:1529 | 一致 | 盤點複核 | // 只評估一次（原版 key (own<<16)/neigh 於 id>=65536 碰撞 |
| 278 | N1 分割常數 | L1529 常數 65536 | src/engine.cpp:1529 | 一致 | 盤點複核 | // 只評估一次（原版 key (own<<16)/neigh 於 id>=65536 碰撞 |
| 279 | N1 分割分支 | for (size_t id = 0; id < rs.size(); ++id) { | src/engine.cpp:1534 | 一致 | 盤點複核 |  |
| 280 | N1 分割分支 | if (rs[id].dead // rs[id].total == 0 // | src/engine.cpp:1535 | 一致 | 盤點複核 |  |
| 281 | N1 分割分支 | for (int cur : rs[id].boundarySet) { | src/engine.cpp:1538 | 一致 | 盤點複核 |  |
| 282 | N1 分割分支 | if (nid < 0 // nid >= (int)rs.size() // nid == (int)id // | src/engine.cpp:1540 | 一致 | 盤點複核 |  |
| 283 | N1 分割分支 | if (std::find(neighSegs.begin(), neighSegs.end(), nid) == | src/engine.cpp:1543 | 一致 | 盤點複核 |  |
| 284 | N1 分割分支 | if (neighSegs.empty()) continue; | src/engine.cpp:1547 | 一致 | 盤點複核 |  |
| 285 | N1 分割分支 | for (int cur : rs[id].boundarySet) { | src/engine.cpp:1550 | 一致 | 盤點複核 |  |
| 286 | N1 分割分支 | if (sm.id[cur] < 0) continue; | src/engine.cpp:1551 | 一致 | 盤點複核 |  |
| 287 | N1 分割分支 | for (int nid : neighSegs) { | src/engine.cpp:1556 | 一致 | 盤點複核 |  |
| 288 | N1 分割分支 | if (rs[nid].dead) continue; | src/engine.cpp:1557 | 一致 | 盤點複核 |  |
| 289 | N1 分割常數 | L1558 常數 32 | src/engine.cpp:1558 | 一致 | 盤點複核 | long long pairKey = ((long long)id << 32) / (unsigned int)ni |
| 290 | N1 分割分支 | if (!visitedPairs.insert(pairKey).second) continue; | src/engine.cpp:1559 | 一致 | 盤點複核 |  |
| 291 | N1 分割分支 | if (metric <= lambdaF) { | src/engine.cpp:1562 | 一致 | 盤點複核 |  |
| 292 | N1 分割分支 | for (int cur : rs[id].boundarySet) { | src/engine.cpp:1564 | 一致 | 盤點複核 |  |
| 293 | N1 分割分支 | if (sm.id[cur] < 0) continue; | src/engine.cpp:1565 | 一致 | 盤點複核 |  |
| 294 | N1 分割分支 | if (metric < bestMetric) { bestMetric = metric; bestSeg = nid; } | src/engine.cpp:1570 | 一致 | 盤點複核 |  |
| 295 | N1 分割分支 | if (bestSeg >= 0) { | src/engine.cpp:1572 | 一致 | 盤點複核 |  |
| 296 | N1 分割分支 | for (int cur : rs[id].members) | src/engine.cpp:1573 | 一致 | 盤點複核 |  |
| 297 | N1 分割分支 | if (sm.id[cur] == (int)id) sm.id[cur] = bestSeg; | src/engine.cpp:1574 | 一致 | 盤點複核 |  |
| 298 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1580 | 一致 | 盤點複核 |  |
| 299 | N1 分割分支 | for (int cur : A.boundarySet) { | src/engine.cpp:1590 | 一致 | 盤點複核 |  |
| 300 | N1 分割分支 | if (!B.boundarySet.insert(cur).second) { | src/engine.cpp:1591 | 一致 | 盤點複核 |  |
| 301 | N1 分割分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:1594 | 一致 | 盤點複核 |  |
| 302 | N1 分割常數 | L1594 常數 8 | src/engine.cpp:1594 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 303 | N1 分割分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) | src/engine.cpp:1596 | 一致 | 盤點複核 |  |
| 304 | N1 分割分支 | if (sm.id[(size_t)ny * W + nx] != bestSeg) { | src/engine.cpp:1598 | 一致 | 盤點複核 |  |
| 305 | N1 分割分支 | if (interior) { | src/engine.cpp:1602 | 一致 | 盤點複核 |  |
| 306 | N1 分割分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1608 | 一致 | 盤點複核 |  |
| 307 | N1 分割常數 | L1627 常數 20 | src/engine.cpp:1627 | 一致 | 盤點複核 | const int maxIter = 20; |
| 308 | N1 分割分支 | if (!std::getenv("VEC_DEBUG_SEG")) return; | src/engine.cpp:1629 | 一致 | 盤點複核 |  |
| 309 | N1 分割分支 | for (int id : sm.id) if (id >= 0 && id < (int)seen.size() && !seen[id] | src/engine.cpp:1632 | 一致 | 盤點複核 |  |
| 310 | N1 分割分支 | for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1637 | 一致 | 盤點複核 |  |
| 311 | N1 分割分支 | if (!mergeLoopPass(iter + 1, iter + 1)) break; | src/engine.cpp:1639 | 一致 | 盤點複核 |  |
| 312 | N1 分割分支 | for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1643 | 一致 | 盤點複核 |  |
| 313 | N1 分割常數 | L1644 常數 7 | src/engine.cpp:1644 | 一致 | 盤點複核 | triggerProgressRatio(7, 4, iter, maxIter); |
| 314 | N1 分割分支 | if (!mergeLoopPass(iter + 1, INF)) break; | src/engine.cpp:1645 | 一致 | 盤點複核 |  |
| 315 | N1 分割常數 | L1648 常數 80925 | src/engine.cpp:1648 | 一致 | 盤點複核 | // （dll.c L80616-80925）確定：merge 三階段 phase 3/7/8 |
| 316 | N1 分割常數 | L1648 常數 7 | src/engine.cpp:1648 | 一致 | 盤點複核 | // （dll.c L80616-80925）確定：merge 三階段 phase 3/7/8 |
| 317 | N1 分割常數 | L1648 常數 8 | src/engine.cpp:1648 | 一致 | 盤點複核 | // （dll.c L80616-80925）確定：merge 三階段 phase 3/7/8 |
| 318 | N1 分割常數 | L1649 常數 12 | src/engine.cpp:1649 | 一致 | 盤點複核 | // （12 為 use_connected_24 階段，preset 全0 不跑）、 |
| 319 | N1 分割常數 | L1650 常數 17 | src/engine.cpp:1650 | 一致 | 盤點複核 | // beaches phase16 ratio、diagonal 後 17、末 merge phase21、 |
| 320 | N1 分割常數 | L1651 常數 25 | src/engine.cpp:1651 | 一致 | 盤點複核 | // 結束 25。audit8 前誤用 12/16sub0/23/-2。 |
| 321 | N1 分割常數 | L1651 常數 12 | src/engine.cpp:1651 | 一致 | 盤點複核 | // 結束 25。audit8 前誤用 12/16sub0/23/-2。 |
| 322 | N1 分割常數 | L1651 常數 23 | src/engine.cpp:1651 | 一致 | 盤點複核 | // 結束 25。audit8 前誤用 12/16sub0/23/-2。 |
| 323 | N1 分割分支 | for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1652 | 一致 | 盤點複核 |  |
| 324 | N1 分割常數 | L1653 常數 8 | src/engine.cpp:1653 | 一致 | 盤點複核 | triggerProgressRatio(8, 4, iter, maxIter); |
| 325 | N1 分割分支 | if (!mergeLoopPass(INF, INF)) break; | src/engine.cpp:1654 | 一致 | 盤點複核 |  |
| 326 | N1 分割分支 | for (size_t id = 0; id < rs.size(); ++id) { | src/engine.cpp:1664 | 一致 | 盤點複核 |  |
| 327 | N1 分割分支 | if ((id & 3) == 0) | src/engine.cpp:1665 | 一致 | 盤點複核 |  |
| 328 | N1 分割常數 | L1666 常數 16 | src/engine.cpp:1666 | 一致 | 盤點複核 | triggerProgressRatio(16, 4, (long long)id, (long long)rs.siz |
| 329 | N1 分割分支 | if (rs[id].dead // rs[id].total == 0 // rs[id].stat.n != 0) | src/engine.cpp:1667 | 一致 | 盤點複核 |  |
| 330 | N1 分割分支 | for (int cur : rs[id].boundarySet) | src/engine.cpp:1670 | 一致 | 盤點複核 |  |
| 331 | N1 分割分支 | if (sm.id[cur] == (int)id) remaining.push_back(cur); | src/engine.cpp:1671 | 一致 | 盤點複核 |  |
| 332 | N1 分割分支 | if (remaining.empty()) continue; | src/engine.cpp:1672 | 一致 | 盤點複核 |  |
| 333 | N1 分割分支 | for (int cur : remaining) { | src/engine.cpp:1674 | 一致 | 盤點複核 |  |
| 334 | N1 分割分支 | if (same(cx, cy - 1) // same(cx, cy + 1)) axisHits++; | src/engine.cpp:1680 | 一致 | 盤點複核 |  |
| 335 | N1 分割分支 | if (same(cx - 1, cy) // same(cx + 1, cy)) axisHits++; | src/engine.cpp:1681 | 一致 | 盤點複核 |  |
| 336 | N1 分割分支 | if ((double)axisHits / (double)remaining.size() > 1.2) continue; | src/engine.cpp:1683 | 一致 | 盤點複核 |  |
| 337 | N1 分割常數 | L1683 常數 1.2 | src/engine.cpp:1683 | 證據不足 | 盤點複核 | if ((double)axisHits / (double)remaining.size() > 1.2) conti |
| 338 | N1 分割分支 | while (!remaining.empty()) { | src/engine.cpp:1684 | 一致 | 盤點複核 |  |
| 339 | N1 分割分支 | for (int cur : remaining) { | src/engine.cpp:1687 | 一致 | 盤點複核 |  |
| 340 | N1 分割分支 | if (!ids.empty() && newCost - oldCost < beachLambdaF) { | src/engine.cpp:1692 | 一致 | 盤點複核 |  |
| 341 | N1 分割分支 | for (size_t j = 1; j < ws.size(); ++j) | src/engine.cpp:1694 | 一致 | 盤點複核 |  |
| 342 | N1 分割分支 | if (ws[j] > ws[best]) best = (int)j; | src/engine.cpp:1695 | 一致 | 盤點複核 |  |
| 343 | N1 分割分支 | if (!done) keep.push_back(cur); | src/engine.cpp:1699 | 一致 | 盤點複核 |  |
| 344 | N1 分割分支 | if (!moved) break; | src/engine.cpp:1702 | 一致 | 盤點複核 |  |
| 345 | N1 分割常數 | L1708 常數 17 | src/engine.cpp:1708 | 一致 | 盤點複核 | triggerProgress(17, 4, 0); |
| 346 | N1 分割分支 | for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1710 | 一致 | 盤點複核 |  |
| 347 | N1 分割常數 | L1711 常數 21 | src/engine.cpp:1711 | 一致 | 盤點複核 | triggerProgressRatio(21, 4, iter, maxIter); |
| 348 | N1 分割分支 | if (!mergeLoopPass(4, INF)) break; | src/engine.cpp:1712 | 一致 | 盤點複核 |  |
| 349 | N1 分割常數 | L1714 常數 22 | src/engine.cpp:1714 | 一致 | 盤點複核 | rebuild(true); // audit12 execute 末 rebuild(22) 重算 colorF（確定 |
| 350 | N1 分割常數 | L1716 常數 25 | src/engine.cpp:1716 | 一致 | 盤點複核 | triggerProgress(25, 4, 0); |
| 351 | N1 分割函式 | snapSegsToPalette | src/engine.cpp:1722 | 一致 | 盤點複核 | void snapSegsToPalette(SegMap& sm, const std::vector<Color>& |
| 352 | N1 分割分支 | if (palette.empty()) return; | src/engine.cpp:1723 | 一致 | 盤點複核 |  |
| 353 | N1 分割分支 | for (auto& sg : sm.segs) { | src/engine.cpp:1724 | 一致 | 盤點複核 |  |
| 354 | N1 分割分支 | if (sg.total == 0 // sg.paletteIndex >= 0) continue; | src/engine.cpp:1725 | 一致 | 盤點複核 |  |
| 355 | N1 分割分支 | for (size_t pi = 0; pi < palette.size(); ++pi) { | src/engine.cpp:1727 | 一致 | 盤點複核 |  |
| 356 | N1 分割分支 | if (d < bestD) { bestD = d; best = (int)pi; } | src/engine.cpp:1730 | 一致 | 盤點複核 |  |
| 357 | N2 平滑常數 | L2434 常數 121 | src/engine.cpp:2434 | 一致 | 盤點複核 | // 無全域 smooth 門檻（audit2 B#121）：phase 以 is_enabled 逐一開關 |
| 358 | N2 平滑常數 | L2436 常數 13710 | src/engine.cpp:2436 | 一致 | 盤點複核 | // audit14 絕對證據（dll.c L13480-13710 findPotential 逐 region 環 |
| 359 | N2 平滑常數 | L2438 常數 2.3 | src/engine.cpp:2438 | 證據不足 | 盤點複核 | // gm-air §2.3/2.4）：junction 節點是共享可動變數（edge/margin |
| 360 | N2 平滑常數 | L2438 常數 2.4 | src/engine.cpp:2438 | 證據不足 | 盤點複核 | // gm-air §2.3/2.4）：junction 節點是共享可動變數（edge/margin |
| 361 | N2 平滑分支 | for (size_t ci = 0; ci < chains.size(); ++ci) { | src/engine.cpp:2449 | 一致 | 盤點複核 |  |
| 362 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:2452 | 一致 | 盤點複核 |  |
| 363 | N2 平滑分支 | if (!chains[ci].closed && (i == 0 // i == n - 1)) { | src/engine.cpp:2453 | 一致 | 盤點複核 |  |
| 364 | N2 平滑常數 | L2455 常數 100000 | src/engine.cpp:2455 | 一致 | 盤點複核 | long long key = (llround(p.x) + 100000) * 1000000LL + |
| 365 | N2 平滑常數 | L2456 常數 100000 | src/engine.cpp:2456 | 一致 | 盤點複核 | (llround(p.y) + 100000); |
| 366 | N2 平滑分支 | if (it == endpointVar.end()) { | src/engine.cpp:2459 | 一致 | 盤點複核 |  |
| 367 | N2 平滑分支 | if (vars.empty()) return; | src/engine.cpp:2474 | 一致 | 盤點複核 |  |
| 368 | N2 平滑分支 | for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2476 | 一致 | 盤點複核 |  |
| 369 | N2 平滑分支 | if (vid >= 0) return {xv[vid*2], xv[vid*2+1]}; | src/engine.cpp:2483 | 一致 | 盤點複核 |  |
| 370 | N2 平滑分支 | for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++ | src/engine.cpp:2494 | 一致 | 盤點複核 |  |
| 371 | N2 平滑分支 | if (label[i] < 0 // comp[i] >= 0) continue; | src/engine.cpp:2496 | 一致 | 盤點複核 |  |
| 372 | N2 平滑分支 | while (!stack.empty()) { | src/engine.cpp:2500 | 一致 | 盤點複核 |  |
| 373 | N2 平滑分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:2504 | 一致 | 盤點複核 |  |
| 374 | N2 平滑分支 | if (nx < 0 // ny < 0 // nx >= img.width // ny >= img.height) continue; | src/engine.cpp:2506 | 一致 | 盤點複核 |  |
| 375 | N2 平滑分支 | if (comp[ni] < 0 && label[ni] == label[i]) { comp[ni] = id; stack.push | src/engine.cpp:2508 | 一致 | 盤點複核 |  |
| 376 | N2 平滑常數 | L2513 常數 5 | src/engine.cpp:2513 | 一致 | 盤點複核 | const double airWeight = st.ep.airPressureWeight; // audit11 |
| 377 | N2 平滑常數 | L2514 常數 82 | src/engine.cpp:2514 | 一致 | 盤點複核 | // anti-inversion 狀態（audit4 B#82）：antiPrior=node+29 bit0x10、 |
| 378 | N2 平滑常數 | L2514 常數 29 | src/engine.cpp:2514 | 一致 | 盤點複核 | // anti-inversion 狀態（audit4 B#82）：antiPrior=node+29 bit0x10、 |
| 379 | N2 平滑常數 | L2515 常數 30 | src/engine.cpp:2515 | 一致 | 盤點複核 | // antiCount=node+30（標記=3，衰減至 1 停）。初始全未標記；僅 |
| 380 | N2 平滑常數 | L2522 常數 2.4 | src/engine.cpp:2522 | 證據不足 | 盤點複核 | // residual-gm-air §2.4 + 偽C L20975-21360/L24389/L24769/L249 |
| 381 | N2 平滑常數 | L2522 常數 21360 | src/engine.cpp:2522 | 一致 | 盤點複核 | // residual-gm-air §2.4 + 偽C L20975-21360/L24389/L24769/L249 |
| 382 | N2 平滑常數 | L2534 常數 1.4 | src/engine.cpp:2534 | 證據不足 | 盤點複核 | // （residual-gm-air §1.4/§1.6），island 由 parent coverage |
| 383 | N2 平滑常數 | L2534 常數 1.6 | src/engine.cpp:2534 | 證據不足 | 盤點複核 | // （residual-gm-air §1.4/§1.6），island 由 parent coverage |
| 384 | N2 平滑常數 | L2535 常數 1.7 | src/engine.cpp:2535 | 證據不足 | 盤點複核 | // 修正（§1.7）。故 region 環＝元件外環（有號面積>0）， |
| 385 | N2 平滑常數 | L2539 常數 5861 | src/engine.cpp:2539 | 一致 | 盤點複核 | // antiPrior 被後續環 clear 為 0、detail2 爆炸至 5861， |
| 386 | N2 平滑常數 | L2541 常數 13 | src/engine.cpp:2541 | 一致 | 盤點複核 | // 數（Blending 13、Small 8）。改：只保留面積>0 外環， |
| 387 | N2 平滑常數 | L2541 常數 8 | src/engine.cpp:2541 | 一致 | 盤點複核 | // 數（Blending 13、Small 8）。改：只保留面積>0 外環， |
| 388 | N2 平滑分支 | if (!c.closed && (idx == 0 // idx == (int)c.pts.size() - 1)) { | src/engine.cpp:2555 | 一致 | 盤點複核 |  |
| 389 | N2 平滑常數 | L2557 常數 100000 | src/engine.cpp:2557 | 一致 | 盤點複核 | key = (kx + 100000) * 1000000LL + (ky + 100000); |
| 390 | N2 平滑常數 | L2557 常數 100000 | src/engine.cpp:2557 | 一致 | 盤點複核 | key = (kx + 100000) * 1000000LL + (ky + 100000); |
| 391 | N2 平滑分支 | if (it != nodeByKey.end()) return it->second; | src/engine.cpp:2562 | 一致 | 盤點複核 |  |
| 392 | N2 平滑分支 | for (int ci = 0; ci < (int)chains.size(); ++ci) { | src/engine.cpp:2570 | 一致 | 盤點複核 |  |
| 393 | N2 平滑分支 | if (chains[ci].compLeft != chains[ci].compRight) | src/engine.cpp:2572 | 一致 | 盤點複核 |  |
| 394 | N2 平滑分支 | for (auto& kv : usesByShape) { | src/engine.cpp:2580 | 一致 | 盤點複核 |  |
| 395 | N2 平滑分支 | for (size_t s = 0; s < uses.size(); ++s) { | src/engine.cpp:2583 | 一致 | 盤點複核 |  |
| 396 | N2 平滑分支 | if (used[s]) continue; | src/engine.cpp:2584 | 一致 | 盤點複核 |  |
| 397 | N2 平滑分支 | for (int guard = 0; guard <= (int)uses.size(); ++guard) { | src/engine.cpp:2587 | 一致 | 盤點複核 |  |
| 398 | N2 平滑分支 | if (guard == 0) { | src/engine.cpp:2592 | 一致 | 盤點複核 |  |
| 399 | N2 平滑分支 | for (int k = 0; k < cnt; ++k) { | src/engine.cpp:2598 | 一致 | 盤點複核 |  |
| 400 | N2 平滑分支 | if (c.closed) break; | src/engine.cpp:2602 | 一致 | 盤點複核 |  |
| 401 | N2 平滑分支 | for (size_t t = 0; t < uses.size(); ++t) { | src/engine.cpp:2605 | 一致 | 盤點複核 |  |
| 402 | N2 平滑分支 | if (used[t]) continue; | src/engine.cpp:2606 | 一致 | 盤點複核 |  |
| 403 | N2 平滑分支 | if (st.x == end.x && st.y == end.y) { nxt = t; break; } | src/engine.cpp:2608 | 一致 | 盤點複核 |  |
| 404 | N2 平滑分支 | if (nxt == uses.size()) break; | src/engine.cpp:2610 | 一致 | 盤點複核 |  |
| 405 | N2 平滑分支 | if (loop.nodes.size() >= 2) antiLoops.push_back(std::move(loop)); | src/engine.cpp:2613 | 一致 | 盤點複核 |  |
| 406 | N2 平滑分支 | for (auto& loop : antiLoops) { | src/engine.cpp:2618 | 一致 | 盤點複核 |  |
| 407 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:2621 | 一致 | 盤點複核 |  |
| 408 | N2 平滑分支 | if (area2 > 0) outer.push_back(std::move(loop)); | src/engine.cpp:2626 | 一致 | 盤點複核 |  |
| 409 | N2 平滑分支 | for (int r = 0; r < (int)antiLoops.size(); ++r) | src/engine.cpp:2631 | 一致 | 盤點複核 |  |
| 410 | N2 平滑分支 | for (int j = 0; j < (int)antiLoops[r].nodes.size(); ++j) | src/engine.cpp:2632 | 一致 | 盤點複核 |  |
| 411 | N2 平滑常數 | L2638 常數 1000000 | src/engine.cpp:2638 | 一致 | 盤點複核 | std::vector<int> ringPix(antiLoops.size(), 1000000); |
| 412 | N2 平滑分支 | for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:2639 | 一致 | 盤點複核 |  |
| 413 | N2 平滑分支 | if (loop.nodes.size() >= 2) { | src/engine.cpp:2641 | 一致 | 盤點複核 |  |
| 414 | N2 平滑常數 | L2645 常數 0.6 | src/engine.cpp:2645 | 證據不足 | 盤點複核 | double fx = (a.x + b.x) / 2 - 0.6 * dir.y; |
| 415 | N2 平滑常數 | L2646 常數 0.6 | src/engine.cpp:2646 | 證據不足 | 盤點複核 | double fy = (a.y + b.y) / 2 + 0.6 * dir.x; |
| 416 | N2 平滑分支 | if (px >= 0 && py >= 0 && px < img.width && py < img.height) { | src/engine.cpp:2648 | 一致 | 盤點複核 |  |
| 417 | N2 平滑分支 | if (comp >= 0) ringPix[ri] = airRegions[comp].pixelCount; | src/engine.cpp:2650 | 一致 | 盤點複核 |  |
| 418 | N2 平滑分支 | if (ringPix[ri] >= 1000000 && !loop.identities.empty()) { | src/engine.cpp:2653 | 一致 | 盤點複核 |  |
| 419 | N2 平滑常數 | L2653 常數 1000000 | src/engine.cpp:2653 | 一致 | 盤點複核 | if (ringPix[ri] >= 1000000 && !loop.identities.empty()) { |
| 420 | N2 平滑分支 | for (int v : label) if (v == loop.identities[0]) cnt++; | src/engine.cpp:2655 | 一致 | 盤點複核 |  |
| 421 | N2 平滑分支 | if (cnt > 0) ringPix[ri] = cnt; | src/engine.cpp:2656 | 一致 | 盤點複核 |  |
| 422 | N2 平滑常數 | L2659 常數 40 | src/engine.cpp:2659 | 一致 | 盤點複核 | // puncture segment 旗標逐環節點項（region+40 表逐項 bit0）： |
| 423 | N2 平滑分支 | for (size_t ri = 0; ri < antiLoops.size(); ++ri) | src/engine.cpp:2662 | 一致 | 盤點複核 |  |
| 424 | N2 平滑分支 | for (auto& loop : antiLoops) { | src/engine.cpp:2670 | 一致 | 盤點複核 |  |
| 425 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:2672 | 一致 | 盤點複核 |  |
| 426 | N2 平滑分支 | if (vid >= 0) | src/engine.cpp:2675 | 一致 | 盤點複核 |  |
| 427 | N2 平滑常數 | L2685 常數 8 | src/engine.cpp:2685 | 一致 | 盤點複核 | // isPointOnLineSegment（L20996）：容差 1e-4、端點重合 dist2<1e-8 |
| 428 | N2 平滑分支 | if (std::fabs(unitDir.x * d.y - unitDir.y * d.x) >= 0.0001) return fal | src/engine.cpp:2688 | 一致 | 盤點複核 |  |
| 429 | N2 平滑常數 | L2688 常數 0.0001 | src/engine.cpp:2688 | 證據不足 | 盤點複核 | if (std::fabs(unitDir.x * d.y - unitDir.y * d.x) >= 0.0001)  |
| 430 | N2 平滑分支 | if (proj < 0.0 // std::hypot(b.x - a.x, b.y - a.y) < proj) { | src/engine.cpp:2690 | 一致 | 盤點複核 |  |
| 431 | N2 平滑常數 | L2690 常數 0.0 | src/engine.cpp:2690 | 證據不足 | 盤點複核 | if (proj < 0.0 // std::hypot(b.x - a.x, b.y - a.y) < proj) { |
| 432 | N2 平滑分支 | if (dotP(d, d) >= 0.00000001) { | src/engine.cpp:2691 | 一致 | 盤點複核 |  |
| 433 | N2 平滑常數 | L2691 常數 0.00000001 | src/engine.cpp:2691 | 證據不足 | 盤點複核 | if (dotP(d, d) >= 0.00000001) { |
| 434 | N2 平滑常數 | L2693 常數 0.00000001 | src/engine.cpp:2693 | 證據不足 | 盤點複核 | return dotP(e, e) < 0.00000001; |
| 435 | N2 平滑分支 | if (cr == 0.0) return 0; | src/engine.cpp:2703 | 一致 | 盤點複核 |  |
| 436 | N2 平滑常數 | L2703 常數 0.0 | src/engine.cpp:2703 | 證據不足 | 盤點複核 | if (cr == 0.0) return 0; |
| 437 | N2 平滑分支 | if (pointOnSeg(p1, p3, p4, u2) // pointOnSeg(p2, p3, p4, u2) // | src/engine.cpp:2710 | 一致 | 盤點複核 |  |
| 438 | N2 平滑分支 | if (cr < 0) { cr = -cr; v40 = -v40; v41 = -v41; } | src/engine.cpp:2716 | 一致 | 盤點複核 |  |
| 439 | N2 平滑分支 | if (v40 <= 0.0 // cr <= v40 // v41 <= 0.0 // cr <= v41) return 0; | src/engine.cpp:2717 | 一致 | 盤點複核 |  |
| 440 | N2 平滑常數 | L2717 常數 0.0 | src/engine.cpp:2717 | 證據不足 | 盤點複核 | if (v40 <= 0.0 // cr <= v40 // v41 <= 0.0 // cr <= v41) retu |
| 441 | N2 平滑常數 | L2717 常數 0.0 | src/engine.cpp:2717 | 證據不足 | 盤點複核 | if (v40 <= 0.0 // cr <= v40 // v41 <= 0.0 // cr <= v41) retu |
| 442 | N2 平滑分支 | if (v17 == 0.0) return 0; | src/engine.cpp:2734 | 一致 | 盤點複核 |  |
| 443 | N2 平滑常數 | L2734 常數 0.0 | src/engine.cpp:2734 | 證據不足 | 盤點複核 | if (v17 == 0.0) return 0; |
| 444 | N2 平滑分支 | if (std::fabs((b.y - origin.y) * dir.x - (b.x - origin.x) * dir.y) < 0 | src/engine.cpp:2735 | 一致 | 盤點複核 |  |
| 445 | N2 平滑常數 | L2735 常數 0.0001 | src/engine.cpp:2735 | 證據不足 | 盤點複核 | if (std::fabs((b.y - origin.y) * dir.x - (b.x - origin.x) *  |
| 446 | N2 平滑常數 | L2736 常數 0.0001 | src/engine.cpp:2736 | 證據不足 | 盤點複核 | std::fabs((a.y - origin.y) * dir.x - (a.x - origin.x) * dir. |
| 447 | N2 平滑分支 | if (v17 > 0) { | src/engine.cpp:2741 | 一致 | 盤點複核 |  |
| 448 | N2 平滑分支 | if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0; | src/engine.cpp:2742 | 一致 | 盤點複核 |  |
| 449 | N2 平滑常數 | L2742 常數 0.0 | src/engine.cpp:2742 | 證據不足 | 盤點複核 | if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0; |
| 450 | N2 平滑常數 | L2742 常數 0.0 | src/engine.cpp:2742 | 證據不足 | 盤點複核 | if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0; |
| 451 | N2 平滑分支 | if (v23 > 0.0 // v24 >= 0.0) return 0; | src/engine.cpp:2745 | 一致 | 盤點複核 |  |
| 452 | N2 平滑常數 | L2745 常數 0.0 | src/engine.cpp:2745 | 證據不足 | 盤點複核 | if (v23 > 0.0 // v24 >= 0.0) return 0; |
| 453 | N2 平滑常數 | L2745 常數 0.0 | src/engine.cpp:2745 | 證據不足 | 盤點複核 | if (v23 > 0.0 // v24 >= 0.0) return 0; |
| 454 | N2 平滑分支 | if (v24 <= v17) return 0; | src/engine.cpp:2746 | 一致 | 盤點複核 |  |
| 455 | N2 平滑分支 | if (n <= 2) return 2; | src/engine.cpp:2753 | 一致 | 盤點複核 |  |
| 456 | N2 平滑分支 | if (dotP(candA, candA) > dotP(candB, candB)) { | src/engine.cpp:2765 | 一致 | 盤點複核 |  |
| 457 | N2 平滑分支 | if (w.y * u.x - u.y * w.x > 0.0) candA = {-candA.x, -candA.y}; | src/engine.cpp:2766 | 一致 | 盤點複核 |  |
| 458 | N2 平滑常數 | L2766 常數 0.0 | src/engine.cpp:2766 | 證據不足 | 盤點複核 | if (w.y * u.x - u.y * w.x > 0.0) candA = {-candA.x, -candA.y |
| 459 | N2 平滑分支 | if (nl > 0) normal = {normal.x / nl, normal.y / nl}; | src/engine.cpp:2772 | 一致 | 盤點複核 |  |
| 460 | N2 平滑分支 | for (int k = 1; k <= n - 2; ++k) { | src/engine.cpp:2774 | 一致 | 盤點複核 |  |
| 461 | N2 平滑分支 | if (!antiNodeBit1[node]) { | src/engine.cpp:2787 | 一致 | 盤點複核 |  |
| 462 | N2 平滑分支 | if (vid >= 0) newly++; | src/engine.cpp:2790 | 一致 | 盤點複核 |  |
| 463 | N2 平滑分支 | if (vid >= 0) { antiPrior[vid] = 1; antiCount[vid] = 3; } | src/engine.cpp:2793 | 一致 | 盤點複核 |  |
| 464 | N2 平滑分支 | for (int r = 0; r < (int)antiLoops.size(); ++r) { | src/engine.cpp:2795 | 一致 | 盤點複核 |  |
| 465 | N2 平滑分支 | if (onlyRegs) { | src/engine.cpp:2797 | 一致 | 盤點複核 |  |
| 466 | N2 平滑分支 | for (int idv : loop.identities) if (onlyRegs->count(idv)) hit = true; | src/engine.cpp:2799 | 一致 | 盤點複核 |  |
| 467 | N2 平滑分支 | if (!hit) continue; | src/engine.cpp:2800 | 一致 | 盤點複核 |  |
| 468 | N2 平滑分支 | for (int node : loop.nodes) { | src/engine.cpp:2805 | 一致 | 盤點複核 |  |
| 469 | N2 平滑分支 | if (vid >= 0) antiPrior[vid] = 0; | src/engine.cpp:2808 | 一致 | 盤點複核 |  |
| 470 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:2811 | 一致 | 盤點複核 |  |
| 471 | N2 平滑分支 | for (auto& app : antiApps[ni]) { | src/engine.cpp:2815 | 一致 | 盤點複核 |  |
| 472 | N2 平滑分支 | if (r2 == r && nj1 == ni1) { | src/engine.cpp:2821 | 一致 | 盤點複核 |  |
| 473 | N2 平滑分支 | if (r2 == r) v28 += s; | src/engine.cpp:2832 | 一致 | 盤點複核 |  |
| 474 | N2 平滑分支 | if (v100 != 0) { | src/engine.cpp:2836 | 一致 | 盤點複核 |  |
| 475 | N2 平滑分支 | if (++v109 > 20) { | src/engine.cpp:2841 | 一致 | 盤點複核 |  |
| 476 | N2 平滑常數 | L2841 常數 20 | src/engine.cpp:2841 | 一致 | 盤點複核 | if (++v109 > 20) { |
| 477 | N2 平滑常數 | L2843 常數 2147483647 | src/engine.cpp:2843 | 一致 | 盤點複核 | v109 = -2147483647; |
| 478 | N2 平滑分支 | for (int& c : antiCount) if (c > 1) { c--; decayed++; } | src/engine.cpp:2855 | 一致 | 盤點複核 |  |
| 479 | N2 平滑分支 | if (gmFlaggedRegs.empty()) return 0; | src/engine.cpp:2859 | 一致 | 盤點複核 |  |
| 480 | N2 平滑常數 | L2866 常數 81 | src/engine.cpp:2866 | 一致 | 盤點複核 | // 節點仍自由（audit2 B#81；segment 身分現架構無，局部映射為 |
| 481 | N2 平滑常數 | L2868 常數 25 | src/engine.cpp:2868 | 一致 | 盤點複核 | OptimizerState optimizer; // 跨 phase 保留 learned/knock（B#25/# |
| 482 | N2 平滑常數 | L2868 常數 27 | src/engine.cpp:2868 | 一致 | 盤點複核 | OptimizerState optimizer; // 跨 phase 保留 learned/knock（B#25/# |
| 483 | N2 平滑常數 | L2869 常數 146 | src/engine.cpp:2869 | 一致 | 盤點複核 | // afterMove clamp（audit2 B#146）：edge 節點釘一座標；margin 只夾 |
| 484 | N2 平滑常數 | L2870 常數 1.1 | src/engine.cpp:2870 | 證據不足 | 盤點複核 | // 初始近邊（<1.1 或 >dim-1.1）節點入 [0.01, dim-0.01] |
| 485 | N2 平滑常數 | L2870 常數 1.1 | src/engine.cpp:2870 | 證據不足 | 盤點複核 | // 初始近邊（<1.1 或 >dim-1.1）節點入 [0.01, dim-0.01] |
| 486 | N2 平滑常數 | L2870 常數 0.01 | src/engine.cpp:2870 | 證據不足 | 盤點複核 | // 初始近邊（<1.1 或 >dim-1.1）節點入 [0.01, dim-0.01] |
| 487 | N2 平滑常數 | L2870 常數 0.01 | src/engine.cpp:2870 | 證據不足 | 盤點複核 | // 初始近邊（<1.1 或 >dim-1.1）節點入 [0.01, dim-0.01] |
| 488 | N2 平滑分支 | for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2872 | 一致 | 盤點複核 |  |
| 489 | N2 平滑分支 | if (ox <= 0) xv[i*2] = 0; | src/engine.cpp:2876 | 一致 | 盤點複核 |  |
| 490 | N2 平滑分支 | if (oy <= 0) xv[i*2+1] = 0; | src/engine.cpp:2878 | 一致 | 盤點複核 |  |
| 491 | N2 平滑常數 | L2880 常數 156 | src/engine.cpp:2880 | 一致 | 盤點複核 | // audit3 B#156-158：margin 節點級判定，任一軸近邊雙軸 clamp， |
| 492 | N2 平滑常數 | L2880 常數 158 | src/engine.cpp:2880 | 一致 | 盤點複核 | // audit3 B#156-158：margin 節點級判定，任一軸近邊雙軸 clamp， |
| 493 | N2 平滑分支 | if (!edgeX && !edgeY && | src/engine.cpp:2882 | 一致 | 盤點複核 |  |
| 494 | N2 平滑常數 | L2883 常數 1.1 | src/engine.cpp:2883 | 證據不足 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.he |
| 495 | N2 平滑常數 | L2883 常數 1.1 | src/engine.cpp:2883 | 證據不足 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.he |
| 496 | N2 平滑常數 | L2883 常數 1.1 | src/engine.cpp:2883 | 證據不足 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.he |
| 497 | N2 平滑常數 | L2883 常數 1.1 | src/engine.cpp:2883 | 證據不足 | 盤點複核 | (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.he |
| 498 | N2 平滑常數 | L2884 常數 0.01 | src/engine.cpp:2884 | 證據不足 | 盤點複核 | xv[i*2] = std::max(0.01, std::min(img.width - 0.01, xv[i*2]) |
| 499 | N2 平滑常數 | L2884 常數 0.01 | src/engine.cpp:2884 | 證據不足 | 盤點複核 | xv[i*2] = std::max(0.01, std::min(img.width - 0.01, xv[i*2]) |
| 500 | N2 平滑常數 | L2885 常數 0.01 | src/engine.cpp:2885 | 證據不足 | 盤點複核 | xv[i*2+1] = std::max(0.01, std::min(img.height - 0.01, xv[i* |
| 501 | N2 平滑常數 | L2885 常數 0.01 | src/engine.cpp:2885 | 證據不足 | 盤點複核 | xv[i*2+1] = std::max(0.01, std::min(img.height - 0.01, xv[i* |
| 502 | N2 平滑分支 | for (int phase = 0; phase < 3; ++phase) { | src/engine.cpp:2889 | 一致 | 盤點複核 |  |
| 503 | N2 平滑分支 | if (g_progress) g_progress->triggerFine(2, 8, phase, 3); // audit5 CSM | src/engine.cpp:2890 | 一致 | 盤點複核 |  |
| 504 | N2 平滑常數 | L2890 常數 8 | src/engine.cpp:2890 | 一致 | 盤點複核 | if (g_progress) g_progress->triggerFine(2, 8, phase, 3); //  |
| 505 | N2 平滑分支 | if (st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed)) b | src/engine.cpp:2891 | 一致 | 盤點複核 |  |
| 506 | N2 平滑分支 | if (!st.ep.phaseEnabled[phase]) continue; | src/engine.cpp:2892 | 一致 | 盤點複核 |  |
| 507 | N2 平滑常數 | L2895 常數 169 | src/engine.cpp:2895 | 一致 | 盤點複核 | // audit4 B#169：原版 measurement>2 或 prior 非 0/1/3 印錯 exit； |
| 508 | N2 平滑分支 | if ((unsigned)measType > 2 // | src/engine.cpp:2897 | 一致 | 盤點複核 |  |
| 509 | N2 平滑分支 | if (l1 < 1e-12 // l2 < 1e-12) return 0.0; | src/engine.cpp:2909 | 一致 | 盤點複核 |  |
| 510 | N2 平滑常數 | L2909 常數 12 | src/engine.cpp:2909 | 一致 | 盤點複核 | if (l1 < 1e-12 // l2 < 1e-12) return 0.0; |
| 511 | N2 平滑常數 | L2909 常數 12 | src/engine.cpp:2909 | 一致 | 盤點複核 | if (l1 < 1e-12 // l2 < 1e-12) return 0.0; |
| 512 | N2 平滑常數 | L2909 常數 0.0 | src/engine.cpp:2909 | 證據不足 | 盤點複核 | if (l1 < 1e-12 // l2 < 1e-12) return 0.0; |
| 513 | N2 平滑常數 | L2911 常數 0.0 | src/engine.cpp:2911 | 證據不足 | 盤點複核 | return std::sqrt(std::max(0.0, 2 - 2 * cosT + 0.001)) + |
| 514 | N2 平滑常數 | L2911 常數 0.001 | src/engine.cpp:2911 | 證據不足 | 盤點複核 | return std::sqrt(std::max(0.0, 2 - 2 * cosT + 0.001)) + |
| 515 | N2 平滑分支 | if (grad) std::fill(grad->begin(), grad->end(), 0.0); | src/engine.cpp:2916 | 一致 | 盤點複核 |  |
| 516 | N2 平滑常數 | L2916 常數 0.0 | src/engine.cpp:2916 | 證據不足 | 盤點複核 | if (grad) std::fill(grad->begin(), grad->end(), 0.0); |
| 517 | N2 平滑常數 | L2917 常數 6 | src/engine.cpp:2917 | 一致 | 盤點複核 | const double eps = 1e-6; |
| 518 | N2 平滑常數 | L2920 常數 13710 | src/engine.cpp:2920 | 一致 | 盤點複核 | // L13480-13710）。junction 中心 triple 由環鄰點決定， |
| 519 | N2 平滑常數 | L2926 常數 7 | src/engine.cpp:2926 | 一致 | 盤點複核 | // 形式依該 region 像素數：<=7 Quadratic、>7 phase |
| 520 | N2 平滑常數 | L2926 常數 7 | src/engine.cpp:2926 | 一致 | 盤點複核 | // 形式依該 region 像素數：<=7 Quadratic、>7 phase |
| 521 | N2 平滑分支 | for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:2930 | 一致 | 盤點複核 |  |
| 522 | N2 平滑常數 | L2933 常數 7 | src/engine.cpp:2933 | 一致 | 盤點複核 | bool small = ringPix[ri] <= 7; |
| 523 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:2934 | 一致 | 盤點複核 |  |
| 524 | N2 平滑分支 | for (int k = 0; k < 3; ++k) | src/engine.cpp:2940 | 一致 | 盤點複核 |  |
| 525 | N2 平滑分支 | if (small // priorType == 0) | src/engine.cpp:2945 | 一致 | 盤點複核 |  |
| 526 | N2 平滑分支 | if (priorType == 1 // punctSkip) return 0.0; | src/engine.cpp:2947 | 一致 | 盤點複核 |  |
| 527 | N2 平滑常數 | L2947 常數 0.0 | src/engine.cpp:2947 | 證據不足 | 盤點複核 | if (priorType == 1 // punctSkip) return 0.0; |
| 528 | N2 平滑分支 | if (grad) { | src/engine.cpp:2951 | 一致 | 盤點複核 |  |
| 529 | N2 平滑分支 | for (int k = 0; k < 3; ++k) { | src/engine.cpp:2952 | 一致 | 盤點複核 |  |
| 530 | N2 平滑分支 | if (vid < 0 // fixed[vid]) continue; | src/engine.cpp:2954 | 一致 | 盤點複核 |  |
| 531 | N2 平滑分支 | for (int j = 0; j < k; ++j) | src/engine.cpp:2956 | 一致 | 盤點複核 |  |
| 532 | N2 平滑分支 | if (vids[j] == vid) dup = true; | src/engine.cpp:2957 | 一致 | 盤點複核 |  |
| 533 | N2 平滑分支 | if (dup) continue; | src/engine.cpp:2958 | 一致 | 盤點複核 |  |
| 534 | N2 平滑分支 | for (int axis = 0; axis < 2; ++axis) { | src/engine.cpp:2959 | 一致 | 盤點複核 |  |
| 535 | N2 平滑分支 | for (int j = 0; j < 3; ++j) | src/engine.cpp:2961 | 一致 | 盤點複核 |  |
| 536 | N2 平滑分支 | if (vids[j] == vid) { | src/engine.cpp:2962 | 一致 | 盤點複核 |  |
| 537 | N2 平滑分支 | if (axis == 0) pts3[j].x += eps; | src/engine.cpp:2963 | 一致 | 盤點複核 |  |
| 538 | N2 平滑分支 | for (int j = 0; j < 3; ++j) pts3[j] = save[j]; | src/engine.cpp:2967 | 一致 | 盤點複核 |  |
| 539 | N2 平滑分支 | for (int j = 0; j < 3; ++j) | src/engine.cpp:2968 | 一致 | 盤點複核 |  |
| 540 | N2 平滑分支 | if (vids[j] == vid) { | src/engine.cpp:2969 | 一致 | 盤點複核 |  |
| 541 | N2 平滑分支 | if (axis == 0) pts3[j].x -= eps; | src/engine.cpp:2970 | 一致 | 盤點複核 |  |
| 542 | N2 平滑分支 | for (int j = 0; j < 3; ++j) pts3[j] = save[j]; | src/engine.cpp:2974 | 一致 | 盤點複核 |  |
| 543 | N2 平滑常數 | L2982 常數 139 | src/engine.cpp:2982 | 一致 | 盤點複核 | // measurement 項（逐 phase type，B#139） |
| 544 | N2 平滑分支 | if (measType == 0) { | src/engine.cpp:2983 | 一致 | 盤點複核 |  |
| 545 | N2 平滑常數 | L2984 常數 138 | src/engine.cpp:2984 | 一致 | 盤點複核 | // 逐全部 node Σ/moved/²，不跳 fixed（audit2 B#138） |
| 546 | N2 平滑分支 | for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2985 | 一致 | 盤點複核 |  |
| 547 | N2 平滑分支 | if (grad) { (*grad)[i*2] += 2*dx; (*grad)[i*2+1] += 2*dy; } | src/engine.cpp:2988 | 一致 | 盤點複核 |  |
| 548 | N2 平滑常數 | L2991 常數 140 | src/engine.cpp:2991 | 一致 | 盤點複核 | // type2（audit2 B#140）：Σ max(0,/moved/-0.7)²， |
| 549 | N2 平滑常數 | L2991 常數 0.7 | src/engine.cpp:2991 | 證據不足 | 盤點複核 | // type2（audit2 B#140）：Σ max(0,/moved/-0.7)²， |
| 550 | N2 平滑常數 | L2992 常數 0.7 | src/engine.cpp:2992 | 證據不足 | 盤點複核 | // 梯度 2(1-0.7//moved/)·moved（/moved/>0.7 才有） |
| 551 | N2 平滑常數 | L2992 常數 0.7 | src/engine.cpp:2992 | 證據不足 | 盤點複核 | // 梯度 2(1-0.7//moved/)·moved（/moved/>0.7 才有） |
| 552 | N2 平滑分支 | for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2993 | 一致 | 盤點複核 |  |
| 553 | N2 平滑分支 | if (len > 0.7) { | src/engine.cpp:2996 | 一致 | 盤點複核 |  |
| 554 | N2 平滑常數 | L2996 常數 0.7 | src/engine.cpp:2996 | 證據不足 | 盤點複核 | if (len > 0.7) { |
| 555 | N2 平滑常數 | L2997 常數 0.7 | src/engine.cpp:2997 | 證據不足 | 盤點複核 | double excess = len - 0.7; |
| 556 | N2 平滑分支 | if (grad) { | src/engine.cpp:2999 | 一致 | 盤點複核 |  |
| 557 | N2 平滑常數 | L3000 常數 0.7 | src/engine.cpp:3000 | 證據不足 | 盤點複核 | double coef = 2 * (1 - 0.7 / len); |
| 558 | N2 平滑分支 | if (grad) { | src/engine.cpp:3010 | 一致 | 盤點複核 |  |
| 559 | N2 平滑分支 | if (vid < 0 // fixed[vid]) return; | src/engine.cpp:3013 | 一致 | 盤點複核 |  |
| 560 | N2 平滑常數 | L3022 常數 7 | src/engine.cpp:3022 | 一致 | 盤點複核 | // air pressure（確定）：逐 region pixelCount<=7， |
| 561 | N2 平滑常數 | L3026 常數 2.2 | src/engine.cpp:3026 | 證據不足 | 盤點複核 | // §2.2 逐邊分發；符號以能量解析梯度為準： |
| 562 | N2 平滑常數 | L3027 常數 0.5 | src/engine.cpp:3027 | 一致 | 盤點複核 | // node i += 純量*0.5*(p_next.y,-p_next.x)、 |
| 563 | N2 平滑常數 | L3028 常數 0.5 | src/engine.cpp:3028 | 一致 | 盤點複核 | // node next += 純量*0.5*(-p_i.y,p_i.x)）。 |
| 564 | N2 平滑分支 | for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:3029 | 一致 | 盤點複核 |  |
| 565 | N2 平滑分支 | if (ringPix[ri] <= 0 // ringPix[ri] > 7) continue; | src/engine.cpp:3030 | 一致 | 盤點複核 |  |
| 566 | N2 平滑常數 | L3030 常數 7 | src/engine.cpp:3030 | 一致 | 盤點複核 | if (ringPix[ri] <= 0 // ringPix[ri] > 7) continue; |
| 567 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:3034 | 一致 | 盤點複核 |  |
| 568 | N2 平滑常數 | L3037 常數 0.5 | src/engine.cpp:3037 | 一致 | 盤點複核 | area += 0.5 * (a.x * b.y - b.x * a.y); |
| 569 | N2 平滑分支 | if (grad) { | src/engine.cpp:3042 | 一致 | 盤點複核 |  |
| 570 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:3044 | 一致 | 盤點複核 |  |
| 571 | N2 平滑分支 | if (vidA >= 0 && !fixed[vidA]) { | src/engine.cpp:3049 | 一致 | 盤點複核 |  |
| 572 | N2 平滑常數 | L3050 常數 0.5 | src/engine.cpp:3050 | 一致 | 盤點複核 | (*grad)[vidA*2] += scalar * (0.5 * b.y); |
| 573 | N2 平滑常數 | L3051 常數 0.5 | src/engine.cpp:3051 | 一致 | 盤點複核 | (*grad)[vidA*2+1] += scalar * (-0.5 * b.x); |
| 574 | N2 平滑分支 | if (vidB >= 0 && !fixed[vidB]) { | src/engine.cpp:3053 | 一致 | 盤點複核 |  |
| 575 | N2 平滑常數 | L3054 常數 0.5 | src/engine.cpp:3054 | 一致 | 盤點複核 | (*grad)[vidB*2] += scalar * (-0.5 * a.y); |
| 576 | N2 平滑常數 | L3055 常數 0.5 | src/engine.cpp:3055 | 一致 | 盤點複核 | (*grad)[vidB*2+1] += scalar * (0.5 * a.x); |
| 577 | N2 平滑常數 | L3061 常數 1.5 | src/engine.cpp:3061 | 證據不足 | 盤點複核 | // 1.5*Quadratic（附加非取代），逐外環出現 triple 計 |
| 578 | N2 平滑常數 | L3062 常數 1.5 | src/engine.cpp:3062 | 證據不足 | 盤點複核 | // （audit15）；anti meas 1.5*antiCount*/moved/^2 逐 |
| 579 | N2 平滑分支 | for (size_t vi = 0; vi < vars.size(); ++vi) { | src/engine.cpp:3069 | 一致 | 盤點複核 |  |
| 580 | N2 平滑分支 | if (!antiPrior[vi] && antiCount[vi] <= 0) continue; | src/engine.cpp:3070 | 一致 | 盤點複核 |  |
| 581 | N2 平滑分支 | if (antiPrior[vi]) { | src/engine.cpp:3073 | 一致 | 盤點複核 |  |
| 582 | N2 平滑分支 | for (auto& rt : ringTriplesByVid[vi]) { | src/engine.cpp:3074 | 一致 | 盤點複核 |  |
| 583 | N2 平滑分支 | for (int k = 0; k < 3; ++k) { | src/engine.cpp:3077 | 一致 | 盤點複核 |  |
| 584 | N2 平滑分支 | for (auto& t : triples) | src/engine.cpp:3084 | 一致 | 盤點複核 |  |
| 585 | N2 平滑分支 | if (grad && antiPrior[vi]) { | src/engine.cpp:3090 | 一致 | 盤點複核 |  |
| 586 | N2 平滑常數 | L3091 常數 147 | src/engine.cpp:3091 | 一致 | 盤點複核 | // Quadratic 梯度分發 prev/當前/next 三節點（B#147）； |
| 587 | N2 平滑分支 | for (auto& t : triples) { | src/engine.cpp:3093 | 一致 | 盤點複核 |  |
| 588 | N2 平滑分支 | for (int k = 0; k < 3; ++k) { | src/engine.cpp:3094 | 一致 | 盤點複核 |  |
| 589 | N2 平滑分支 | if (vid < 0 // fixed[vid]) continue; | src/engine.cpp:3096 | 一致 | 盤點複核 |  |
| 590 | N2 平滑分支 | for (int j = 0; j < k; ++j) | src/engine.cpp:3098 | 一致 | 盤點複核 |  |
| 591 | N2 平滑分支 | if (t.vid[j] == vid) dup = true; | src/engine.cpp:3099 | 一致 | 盤點複核 |  |
| 592 | N2 平滑分支 | if (dup) continue; | src/engine.cpp:3100 | 一致 | 盤點複核 |  |
| 593 | N2 平滑分支 | for (int axis = 0; axis < 2; ++axis) { | src/engine.cpp:3101 | 一致 | 盤點複核 |  |
| 594 | N2 平滑分支 | for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) { | src/engine.cpp:3103 | 一致 | 盤點複核 |  |
| 595 | N2 平滑分支 | if (axis == 0) t.p[j].x += eps; else t.p[j].y += eps; | src/engine.cpp:3104 | 一致 | 盤點複核 |  |
| 596 | N2 平滑分支 | for (int j = 0; j < 3; ++j) t.p[j] = save[j]; | src/engine.cpp:3107 | 一致 | 盤點複核 |  |
| 597 | N2 平滑分支 | for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) { | src/engine.cpp:3108 | 一致 | 盤點複核 |  |
| 598 | N2 平滑分支 | if (axis == 0) t.p[j].x -= eps; else t.p[j].y -= eps; | src/engine.cpp:3109 | 一致 | 盤點複核 |  |
| 599 | N2 平滑分支 | for (int j = 0; j < 3; ++j) t.p[j] = save[j]; | src/engine.cpp:3112 | 一致 | 盤點複核 |  |
| 600 | N2 平滑常數 | L3115 常數 15 | src/engine.cpp:3115 | 一致 | 盤點複核 | (ep - em) / (2 * eps); // audit11+15 |
| 601 | N2 平滑分支 | if (grad && !fixed[vi]) { | src/engine.cpp:3120 | 一致 | 盤點複核 |  |
| 602 | N2 平滑常數 | L3146 常數 82 | src/engine.cpp:3146 | 一致 | 盤點複核 | // endOfIteration（audit4 B#82）：僅 AA；puncture phase 每輪 |
| 603 | N2 平滑常數 | L3148 常數 10 | src/engine.cpp:3148 | 一致 | 盤點複核 | // 其他 phase 每 10 輪（iter%10==9）全域 flagInversionNodes |
| 604 | N2 平滑常數 | L3148 常數 10 | src/engine.cpp:3148 | 一致 | 盤點複核 | // 其他 phase 每 10 輪（iter%10==9）全域 flagInversionNodes |
| 605 | N2 平滑常數 | L3148 常數 9 | src/engine.cpp:3148 | 一致 | 盤點複核 | // 其他 phase 每 10 輪（iter%10==9）全域 flagInversionNodes |
| 606 | N2 平滑分支 | if (st.ep.antiAliased) { | src/engine.cpp:3152 | 一致 | 盤點複核 |  |
| 607 | N2 平滑分支 | if (st.ep.punctureAfter[phase]) { | src/engine.cpp:3158 | 一致 | 盤點複核 |  |
| 608 | N2 平滑分支 | if (changed) resetBestYet(); | src/engine.cpp:3160 | 一致 | 盤點複核 |  |
| 609 | N2 平滑常數 | L3162 常數 10 | src/engine.cpp:3162 | 一致 | 盤點複核 | int changed = (iter % 10 == 9) |
| 610 | N2 平滑常數 | L3162 常數 9 | src/engine.cpp:3162 | 一致 | 盤點複核 | int changed = (iter % 10 == 9) |
| 611 | N2 平滑分支 | if (changed) { | src/engine.cpp:3165 | 一致 | 盤點複核 |  |
| 612 | N2 平滑分支 | for (size_t i = 0; i < d.size(); ++i) d[i] = -gOld[i]; | src/engine.cpp:3166 | 一致 | 盤點複核 |  |
| 613 | N2 平滑常數 | L3173 常數 4.1 | src/engine.cpp:3173 | 證據不足 | 盤點複核 | // puncture（決策樹確定；特徵構造 Part3 §4.1） |
| 614 | N2 平滑常數 | L3174 常數 6 | src/engine.cpp:3174 | 一致 | 盤點複核 | // audit15：punctureCorners 逐 region 外環、環節點數<=6 |
| 615 | N2 平滑常數 | L3175 常數 32 | src/engine.cpp:3175 | 一致 | 盤點複核 | // 跳過（dll.c L14985 region+32<=6），環上每節點為中心 |
| 616 | N2 平滑常數 | L3175 常數 6 | src/engine.cpp:3175 | 一致 | 盤點複核 | // 跳過（dll.c L14985 region+32<=6），環上每節點為中心 |
| 617 | N2 平滑分支 | if (st.ep.punctureAfter[phase]) { | src/engine.cpp:3179 | 一致 | 盤點複核 |  |
| 618 | N2 平滑分支 | for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:3180 | 一致 | 盤點複核 |  |
| 619 | N2 平滑分支 | if (n <= 6) continue; | src/engine.cpp:3183 | 一致 | 盤點複核 |  |
| 620 | N2 平滑常數 | L3183 常數 6 | src/engine.cpp:3183 | 一致 | 盤點複核 | if (n <= 6) continue; |
| 621 | N2 平滑分支 | for (int i = 0; i < n; ++i) { | src/engine.cpp:3188 | 一致 | 盤點複核 |  |
| 622 | N2 平滑常數 | L3189 常數 5 | src/engine.cpp:3189 | 一致 | 盤點複核 | double c[5]; double edgeLen[6]; |
| 623 | N2 平滑常數 | L3189 常數 6 | src/engine.cpp:3189 | 一致 | 盤點複核 | double c[5]; double edgeLen[6]; |
| 624 | N2 平滑常數 | L3190 常數 6 | src/engine.cpp:3190 | 一致 | 盤點複核 | Point u[6]; |
| 625 | N2 平滑分支 | for (int k = 0; k < 6; ++k) { | src/engine.cpp:3191 | 一致 | 盤點複核 |  |
| 626 | N2 平滑常數 | L3191 常數 6 | src/engine.cpp:3191 | 一致 | 盤點複核 | for (int k = 0; k < 6; ++k) { |
| 627 | N2 平滑常數 | L3194 常數 20 | src/engine.cpp:3194 | 一致 | 盤點複核 | // 零長邊保留零向量：長度>0 才單位化（B#20/#87） |
| 628 | N2 平滑常數 | L3194 常數 87 | src/engine.cpp:3194 | 一致 | 盤點複核 | // 零長邊保留零向量：長度>0 才單位化（B#20/#87） |
| 629 | N2 平滑分支 | for (int k = 0; k < 5; ++k) c[k] = 2 - 2 * dotP(u[k], u[k + 1]); | src/engine.cpp:3199 | 一致 | 盤點複核 |  |
| 630 | N2 平滑常數 | L3199 常數 5 | src/engine.cpp:3199 | 一致 | 盤點複核 | for (int k = 0; k < 5; ++k) c[k] = 2 - 2 * dotP(u[k], u[k +  |
| 631 | N2 平滑常數 | L3200 常數 21 | src/engine.cpp:3200 | 一致 | 盤點複核 | double f[21] = {}; |
| 632 | N2 平滑常數 | L3203 常數 6 | src/engine.cpp:3203 | 一致 | 盤點複核 | f[6] = c[2]; |
| 633 | N2 平滑常數 | L3205 常數 74 | src/engine.cpp:3205 | 一致 | 盤點複核 | // （audit2 B#74/#75）；f3=f4+f5、f4/f5/f7 依 c1/c3 |
| 634 | N2 平滑常數 | L3205 常數 75 | src/engine.cpp:3205 | 一致 | 盤點複核 | // （audit2 B#74/#75）；f3=f4+f5、f4/f5/f7 依 c1/c3 |
| 635 | N2 平滑常數 | L3206 常數 90 | src/engine.cpp:3206 | 一致 | 盤點複核 | // 分支（B#90）：c1<=c3 時 f4=c0,f5=c1,f7=c3； |
| 636 | N2 平滑分支 | if (c[1] <= c[3]) { | src/engine.cpp:3208 | 一致 | 盤點複核 |  |
| 637 | N2 平滑常數 | L3209 常數 8 | src/engine.cpp:3209 | 一致 | 盤點複核 | f[8] = c[4]; f[4] = c[0]; f[5] = c[1]; f[7] = c[3]; |
| 638 | N2 平滑常數 | L3209 常數 5 | src/engine.cpp:3209 | 一致 | 盤點複核 | f[8] = c[4]; f[4] = c[0]; f[5] = c[1]; f[7] = c[3]; |
| 639 | N2 平滑常數 | L3209 常數 7 | src/engine.cpp:3209 | 一致 | 盤點複核 | f[8] = c[4]; f[4] = c[0]; f[5] = c[1]; f[7] = c[3]; |
| 640 | N2 平滑常數 | L3211 常數 8 | src/engine.cpp:3211 | 一致 | 盤點複核 | f[8] = c[0]; f[4] = c[4]; f[5] = c[3]; f[7] = c[1]; |
| 641 | N2 平滑常數 | L3211 常數 5 | src/engine.cpp:3211 | 一致 | 盤點複核 | f[8] = c[0]; f[4] = c[4]; f[5] = c[3]; f[7] = c[1]; |
| 642 | N2 平滑常數 | L3211 常數 7 | src/engine.cpp:3211 | 一致 | 盤點複核 | f[8] = c[0]; f[4] = c[4]; f[5] = c[3]; f[7] = c[1]; |
| 643 | N2 平滑常數 | L3213 常數 5 | src/engine.cpp:3213 | 一致 | 盤點複核 | f[3] = f[4] + f[5]; |
| 644 | N2 平滑分支 | for (int k = 0; k < 6; ++k) f[9 + k] = edgeLen[k]; | src/engine.cpp:3216 | 一致 | 盤點複核 |  |
| 645 | N2 平滑常數 | L3216 常數 6 | src/engine.cpp:3216 | 一致 | 盤點複核 | for (int k = 0; k < 6; ++k) f[9 + k] = edgeLen[k]; |
| 646 | N2 平滑常數 | L3216 常數 9 | src/engine.cpp:3216 | 一致 | 盤點複核 | for (int k = 0; k < 6; ++k) f[9 + k] = edgeLen[k]; |
| 647 | N2 平滑常數 | L3217 常數 15 | src/engine.cpp:3217 | 一致 | 盤點複核 | f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 |
| 648 | N2 平滑常數 | L3217 常數 1.0 | src/engine.cpp:3217 | 一致 | 盤點複核 | f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 |
| 649 | N2 平滑常數 | L3217 常數 0.0 | src/engine.cpp:3217 | 證據不足 | 盤點複核 | f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 |
| 650 | N2 平滑常數 | L3220 常數 16 | src/engine.cpp:3220 | 一致 | 盤點複核 | f[16] = nonC[0]; |
| 651 | N2 平滑常數 | L3221 常數 17 | src/engine.cpp:3221 | 一致 | 盤點複核 | f[17] = nonC[1]; |
| 652 | N2 平滑分支 | for (double v : {c[0], c[1], c[3], c[4]}) sq4 += v * v; | src/engine.cpp:3223 | 一致 | 盤點複核 |  |
| 653 | N2 平滑常數 | L3224 常數 82 | src/engine.cpp:3224 | 一致 | 盤點複核 | // 變異數<0 時 f 留負變異數不開根、不 clamp（B#82） |
| 654 | N2 平滑常數 | L3225 常數 0.25 | src/engine.cpp:3225 | 一致 | 盤點複核 | double var4 = 0.25 * sq4 - mean4 * mean4; |
| 655 | N2 平滑常數 | L3226 常數 18 | src/engine.cpp:3226 | 一致 | 盤點複核 | f[18] = var4 < 0 ? var4 : std::sqrt(var4); |
| 656 | N2 平滑常數 | L3229 常數 19 | src/engine.cpp:3229 | 一致 | 盤點複核 | f[19] = threeSorted[1]; |
| 657 | N2 平滑分支 | for (double v : three) sq3 += v * v; | src/engine.cpp:3231 | 一致 | 盤點複核 |  |
| 658 | N2 平滑常數 | L3233 常數 20 | src/engine.cpp:3233 | 一致 | 盤點複核 | f[20] = var3 < 0 ? var3 : std::sqrt(var3); |
| 659 | N2 平滑分支 | if (punctureDecision(f)) { | src/engine.cpp:3234 | 一致 | 盤點複核 |  |
| 660 | N2 平滑常數 | L3236 常數 81 | src/engine.cpp:3236 | 一致 | 盤點複核 | // 節點仍自由、不釘死（audit2 B#81） |
| 661 | N2 平滑常數 | L3243 常數 146 | src/engine.cpp:3243 | 一致 | 盤點複核 | // afterMove clamp 已在每次 move 執行（B#146）；寫回前再套一次 |
| 662 | N2 平滑分支 | for (size_t i = 0; i < vars.size(); ++i) | src/engine.cpp:3249 | 一致 | 盤點複核 |  |
| 663 | N2 平滑分支 | for (auto& cp : varCopies[i]) | src/engine.cpp:3250 | 一致 | 盤點複核 |  |
| 664 | N3 擬合函式 | bezierAt | src/engine.cpp:3256 | 一致 | 盤點複核 | Point bezierAt(Point p0, Point p1, Point p2, Point p3, doubl |
| 665 | N3 擬合常數 | L3262 常數 3.2 | src/engine.cpp:3262 | 證據不足 | 盤點複核 | // fitBezierCurve（絕對證據 Part2 §3.2）：stat = 原始 SSE（像素²，無正規化） |
| 666 | N3 擬合常數 | L3264 常數 5 | src/engine.cpp:3264 | 一致 | 盤點複核 | //  m=3: 二次 LS（1e-5 正則）升階；m>3: 三次 LS 固定端點（1e-5 正則） |
| 667 | N3 擬合常數 | L3264 常數 5 | src/engine.cpp:3264 | 一致 | 盤點複核 | //  m=3: 二次 LS（1e-5 正則）升階；m>3: 三次 LS 固定端點（1e-5 正則） |
| 668 | N3 擬合函式 | fitBezierCurveSSE | src/engine.cpp:3267 | 一致 | 盤點複核 | FitResult fitBezierCurveSSE(const std::vector<Point>& pts, i |
| 669 | N3 擬合分支 | if (pts.empty() // first < 0 // last >= (int)pts.size() // first > las | src/engine.cpp:3269 | 一致 | 盤點複核 |  |
| 670 | N3 擬合分支 | if (m <= 0) return {0, pts[std::min(first + 1, (int)pts.size() - 1)], | src/engine.cpp:3275 | 一致 | 盤點複核 |  |
| 671 | N3 擬合分支 | for (int i = 1; i < m; ++i) { | src/engine.cpp:3282 | 一致 | 盤點複核 |  |
| 672 | N3 擬合分支 | if (total == 0) total = 1; | src/engine.cpp:3288 | 一致 | 盤點複核 |  |
| 673 | N3 擬合分支 | for (int i = 0; i < m; ++i) t[i] = cum[i] / total; | src/engine.cpp:3289 | 一致 | 盤點複核 |  |
| 674 | N3 擬合分支 | if (m <= 2) { | src/engine.cpp:3291 | 一致 | 盤點複核 |  |
| 675 | N3 擬合常數 | L3292 常數 0.75 | src/engine.cpp:3292 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.2 |
| 676 | N3 擬合常數 | L3292 常數 0.25 | src/engine.cpp:3292 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.2 |
| 677 | N3 擬合常數 | L3292 常數 0.75 | src/engine.cpp:3292 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.2 |
| 678 | N3 擬合常數 | L3292 常數 0.25 | src/engine.cpp:3292 | 一致 | 盤點複核 | Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.2 |
| 679 | N3 擬合常數 | L3293 常數 0.75 | src/engine.cpp:3293 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.2 |
| 680 | N3 擬合常數 | L3293 常數 0.25 | src/engine.cpp:3293 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.2 |
| 681 | N3 擬合常數 | L3293 常數 0.75 | src/engine.cpp:3293 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.2 |
| 682 | N3 擬合常數 | L3293 常數 0.25 | src/engine.cpp:3293 | 一致 | 盤點複核 | Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.2 |
| 683 | N3 擬合分支 | if (m == 3) { | src/engine.cpp:3298 | 一致 | 盤點複核 |  |
| 684 | N3 擬合常數 | L3299 常數 5 | src/engine.cpp:3299 | 一致 | 盤點複核 | // 二次 LS 解 Q1：基底 2t(1-t)，右端 data-((1-t)²P0+t²P3)，正則 1e-5 |
| 685 | N3 擬合常數 | L3300 常數 5 | src/engine.cpp:3300 | 一致 | 盤點複核 | double A = 1e-5; Point rhs{0, 0}; |
| 686 | N3 擬合分支 | for (int i = 0; i < m; ++i) { | src/engine.cpp:3301 | 一致 | 盤點複核 |  |
| 687 | N3 擬合分支 | for (int i = 0; i < m; ++i) { | src/engine.cpp:3311 | 一致 | 盤點複核 |  |
| 688 | N3 擬合常數 | L3318 常數 2.0 | src/engine.cpp:3318 | 一致 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0)  |
| 689 | N3 擬合常數 | L3318 常數 3.0 | src/engine.cpp:3318 | 證據不足 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0)  |
| 690 | N3 擬合常數 | L3318 常數 2.0 | src/engine.cpp:3318 | 一致 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0)  |
| 691 | N3 擬合常數 | L3318 常數 3.0 | src/engine.cpp:3318 | 證據不足 | 盤點複核 | Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0)  |
| 692 | N3 擬合常數 | L3319 常數 2.0 | src/engine.cpp:3319 | 一致 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0)  |
| 693 | N3 擬合常數 | L3319 常數 3.0 | src/engine.cpp:3319 | 證據不足 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0)  |
| 694 | N3 擬合常數 | L3319 常數 2.0 | src/engine.cpp:3319 | 一致 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0)  |
| 695 | N3 擬合常數 | L3319 常數 3.0 | src/engine.cpp:3319 | 證據不足 | 盤點複核 | Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0)  |
| 696 | N3 擬合常數 | L3323 常數 5 | src/engine.cpp:3323 | 一致 | 盤點複核 | double M[2][2] = {{1e-5, 0}, {0, 1e-5}}; |
| 697 | N3 擬合常數 | L3323 常數 5 | src/engine.cpp:3323 | 一致 | 盤點複核 | double M[2][2] = {{1e-5, 0}, {0, 1e-5}}; |
| 698 | N3 擬合分支 | for (int i = 0; i < m; ++i) { | src/engine.cpp:3325 | 一致 | 盤點複核 |  |
| 699 | N3 擬合分支 | for (int r = 0; r < 2; ++r) { | src/engine.cpp:3331 | 一致 | 盤點複核 |  |
| 700 | N3 擬合分支 | for (int c = 0; c < 2; ++c) M[r][c] += basis[r] * basis[c]; | src/engine.cpp:3332 | 一致 | 盤點複核 |  |
| 701 | N3 擬合分支 | if (std::fabs(det) > 1e-18) { | src/engine.cpp:3339 | 一致 | 盤點複核 |  |
| 702 | N3 擬合常數 | L3339 常數 18 | src/engine.cpp:3339 | 一致 | 盤點複核 | if (std::fabs(det) > 1e-18) { |
| 703 | N3 擬合分支 | for (int i = 0; i < m; ++i) { | src/engine.cpp:3346 | 一致 | 盤點複核 |  |
| 704 | N3 擬合常數 | L3354 常數 3.3 | src/engine.cpp:3354 | 證據不足 | 盤點複核 | // 擬合一條邊鏈：fragment merge/swap（絕對證據 Part2 §3.3/3.5、Part3 §4.3 |
| 705 | N3 擬合常數 | L3354 常數 3.5 | src/engine.cpp:3354 | 證據不足 | 盤點複核 | // 擬合一條邊鏈：fragment merge/swap（絕對證據 Part2 §3.3/3.5、Part3 §4.3 |
| 706 | N3 擬合常數 | L3354 常數 4.3 | src/engine.cpp:3354 | 證據不足 | 盤點複核 | // 擬合一條邊鏈：fragment merge/swap（絕對證據 Part2 §3.3/3.5、Part3 §4.3 |
| 707 | N3 擬合常數 | L3357 常數 0.5 | src/engine.cpp:3357 | 一致 | 盤點複核 | //  （倍率 exp(ln(final/initial)/(max_iter*0.5))，後半固定 final，跑滿  |
| 708 | N3 擬合常數 | L3358 常數 76 | src/engine.cpp:3358 | 一致 | 盤點複核 | //  原版 BezierFitter::execute 無 CG（audit2 C#76/#88）：fit 後直接用 |
| 709 | N3 擬合常數 | L3358 常數 88 | src/engine.cpp:3358 | 一致 | 盤點複核 | //  原版 BezierFitter::execute 無 CG（audit2 C#76/#88）：fit 後直接用 |
| 710 | N3 擬合函式 | fitChain | src/engine.cpp:3360 | 一致 | 盤點複核 | void fitChain(Chain& chain, const Settings& st) { |
| 711 | N3 擬合分支 | if (chain.closed && pts.size() >= 2) pts.push_back(pts.front()); | src/engine.cpp:3362 | 一致 | 盤點複核 |  |
| 712 | N3 擬合分支 | if (n < 2) return; | src/engine.cpp:3366 | 一致 | 盤點複核 |  |
| 713 | N3 擬合常數 | L3367 常數 0.001 | src/engine.cpp:3367 | 證據不足 | 盤點複核 | // audit5: 刪除原版不存在的 smooth<=0.001 全直線分支 |
| 714 | N3 擬合分支 | if (n > 8) { | src/engine.cpp:3371 | 一致 | 盤點複核 |  |
| 715 | N3 擬合常數 | L3371 常數 8 | src/engine.cpp:3371 | 一致 | 盤點複核 | if (n > 8) { |
| 716 | N3 擬合常數 | L3374 常數 180.0 | src/engine.cpp:3374 | 證據不足 | 盤點複核 | double cosT = std::cos(st.cornerDeg * PI / 180.0); |
| 717 | N3 擬合分支 | for (int i = 1; i + 1 < n; ++i) { | src/engine.cpp:3375 | 一致 | 盤點複核 |  |
| 718 | N3 擬合常數 | L3378 常數 9 | src/engine.cpp:3378 | 一致 | 盤點複核 | bool corner = l1 > 1e-9 && l2 > 1e-9 && dotP(v1, v2) / (l1 * |
| 719 | N3 擬合常數 | L3378 常數 9 | src/engine.cpp:3378 | 一致 | 盤點複核 | bool corner = l1 > 1e-9 && l2 > 1e-9 && dotP(v1, v2) / (l1 * |
| 720 | N3 擬合分支 | if (corner // std::hypot(pts[i].x - thinned.back().x, pts[i].y - thinn | src/engine.cpp:3379 | 一致 | 盤點複核 |  |
| 721 | N3 擬合常數 | L3379 常數 4.0 | src/engine.cpp:3379 | 證據不足 | 盤點複核 | if (corner // std::hypot(pts[i].x - thinned.back().x, pts[i] |
| 722 | N3 擬合分支 | for (int i = 0; i + 1 < n; ++i) frags.push_back({i, i + 1}); | src/engine.cpp:3388 | 一致 | 盤點複核 |  |
| 723 | N3 擬合常數 | L3391 常數 32 | src/engine.cpp:3391 | 一致 | 盤點複核 | long long key = ((long long)a << 32) / (unsigned)b; |
| 724 | N3 擬合分支 | if (it != cache.end()) return it->second; | src/engine.cpp:3393 | 一致 | 盤點複核 |  |
| 725 | N3 擬合分支 | if (b <= a) return 0.0; | src/engine.cpp:3401 | 一致 | 盤點複核 |  |
| 726 | N3 擬合常數 | L3401 常數 0.0 | src/engine.cpp:3401 | 證據不足 | 盤點複核 | if (b <= a) return 0.0; |
| 727 | N3 擬合分支 | if (dEnd > dStart) v = -v; | src/engine.cpp:3403 | 一致 | 盤點複核 |  |
| 728 | N3 擬合常數 | L3406 常數 52 | src/engine.cpp:3406 | 一致 | 盤點複核 | // maxIter<=0 不跑 merge 迴圈（audit2 C#52，preset 10/20 不受影響） |
| 729 | N3 擬合常數 | L3406 常數 10 | src/engine.cpp:3406 | 一致 | 盤點複核 | // maxIter<=0 不跑 merge 迴圈（audit2 C#52，preset 10/20 不受影響） |
| 730 | N3 擬合常數 | L3406 常數 20 | src/engine.cpp:3406 | 一致 | 盤點複核 | // maxIter<=0 不跑 merge 迴圈（audit2 C#52，preset 10/20 不受影響） |
| 731 | N3 擬合常數 | L3409 常數 54 | src/engine.cpp:3409 | 一致 | 盤點複核 | // factor float 捨入（C#54）：log 結果、除法、exp 結果依序 cast float； |
| 732 | N3 擬合常數 | L3410 常數 55 | src/engine.cpp:3410 | 一致 | 盤點複核 | // final<=initial 時亦照算 factor<1（C#55）；initial<=0 原版 log |
| 733 | N3 擬合常數 | L3412 常數 1.0 | src/engine.cpp:3412 | 一致 | 盤點複核 | double factor = 1.0; |
| 734 | N3 擬合分支 | if (maxIter > 0 && st.ep.bezierStatInitial > 0) { | src/engine.cpp:3413 | 一致 | 盤點複核 |  |
| 735 | N3 擬合常數 | L3414 常數 67 | src/engine.cpp:3414 | 一致 | 盤點複核 | // audit3 C#67：log 與除法 double，僅商 cast float |
| 736 | N3 擬合常數 | L3415 常數 0.5 | src/engine.cpp:3415 | 一致 | 盤點複核 | float quotient = (float)(std::log(st.ep.bezierStatThresh / s |
| 737 | N3 擬合分支 | for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:3418 | 一致 | 盤點複核 |  |
| 738 | N3 擬合分支 | for (size_t i = 0; i + 2 < frags.size(); ) { | src/engine.cpp:3420 | 一致 | 盤點複核 |  |
| 739 | N3 擬合分支 | if (metric < thresh) { | src/engine.cpp:3423 | 一致 | 盤點複核 |  |
| 740 | N3 擬合常數 | L3426 常數 61 | src/engine.cpp:3426 | 一致 | 盤點複核 | // 合併後跳過合併後片段（audit2 C#61）：原版鏈結掃描 |
| 741 | N3 擬合常數 | L3431 常數 64 | src/engine.cpp:3431 | 一致 | 盤點複核 | // swap 邊界一格；長度 guard 不參與決策（audit2 C#64/#66）： |
| 742 | N3 擬合常數 | L3431 常數 66 | src/engine.cpp:3431 | 一致 | 盤點複核 | // swap 邊界一格；長度 guard 不參與決策（audit2 C#64/#66）： |
| 743 | N3 擬合分支 | if (dislike(B, -1, 0) - dislike(A, 0, -1) < 0) { | src/engine.cpp:3435 | 一致 | 盤點複核 |  |
| 744 | N3 擬合分支 | if (A.end - A.start > 1) { frags[i].end--; frags[i + 1].start--; } | src/engine.cpp:3436 | 一致 | 盤點複核 |  |
| 745 | N3 擬合分支 | if (B.end - B.start > 1) { frags[i].end++; frags[i + 1].start++; } | src/engine.cpp:3438 | 一致 | 盤點複核 |  |
| 746 | N3 擬合分支 | if (iter < maxIter * 0.5) thresh *= factor; | src/engine.cpp:3442 | 一致 | 盤點複核 |  |
| 747 | N3 擬合常數 | L3442 常數 0.5 | src/engine.cpp:3442 | 一致 | 盤點複核 | if (iter < maxIter * 0.5) thresh *= factor; |
| 748 | N3 擬合分支 | for (auto& f : frags) { | src/engine.cpp:3448 | 一致 | 盤點複核 |  |
| 749 | N3 擬合函式 | reversedSegs | src/engine.cpp:3457 | 一致 | 盤點複核 | std::vector<Segment> reversedSegs(const Chain& chain) { |
| 750 | N3 擬合分支 | for (int i = (int)chain.segs.size() - 1; i >= 0; --i) { | src/engine.cpp:3459 | 一致 | 盤點複核 |  |
| 751 | N3 擬合分支 | if (s.line) out.push_back({prev, prev, prev, true}); | src/engine.cpp:3462 | 一致 | 盤點複核 |  |
| 752 | N3 擬合常數 | L3468 常數 70856 | src/engine.cpp:3468 | 一致 | 盤點複核 | // flattenTo renumber（audit9，dll.c L70700-70856 確定）：逐像素 id |
| 753 | N3 擬合分支 | for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:3482 | 一致 | 盤點複核 |  |
| 754 | N3 擬合分支 | if (sid < 0 // sid >= (int)sm.segs.size() // out.id[i] >= 0) continue; | src/engine.cpp:3485 | 一致 | 盤點複核 |  |
| 755 | N3 擬合分支 | if (pi >= 0 && pi < (int)palette.size()) | src/engine.cpp:3490 | 一致 | 盤點複核 |  |
| 756 | N3 擬合分支 | for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:3493 | 一致 | 盤點複核 |  |
| 757 | N3 擬合分支 | while (!stack.empty()) { | src/engine.cpp:3496 | 一致 | 盤點複核 |  |
| 758 | N3 擬合分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:3500 | 一致 | 盤點複核 |  |
| 759 | N3 擬合分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3502 | 一致 | 盤點複核 |  |
| 760 | N3 擬合分支 | if (out.id[ni] < 0 && nsid >= 0 && | src/engine.cpp:3505 | 一致 | 盤點複核 |  |
| 761 | N3 擬合常數 | L3516 常數 6 | src/engine.cpp:3516 | 一致 | 盤點複核 | // clusterColors（segment-identity-evidence §6 確定）：big=interi |
| 762 | N3 擬合常數 | L3517 常數 100 | src/engine.cpp:3517 | 一致 | 盤點複核 | // 依 interior 降冪取最大 100；small=interior<=2；門檻= |
| 763 | N3 擬合常數 | L3518 常數 0.1 | src/engine.cpp:3518 | 證據不足 | 盤點複核 | // computeSegmentCost(small,-1)-margin(0.1)=interior(own)+ |
| 764 | N3 擬合常數 | L3519 常數 0.1 | src/engine.cpp:3519 | 證據不足 | 盤點複核 | // boundaryCached-0.1；候選 interior<thresh 時加 |
| 765 | N3 擬合常數 | L3523 常數 0.1 | src/engine.cpp:3523 | 證據不足 | 盤點複核 | // 門檻=-0.1 永不複製，與原版 Δboundary 判定不符（已修）。 |
| 766 | N4 shadow/cluster常數 | L3528 常數 46 | src/engine.cpp:3528 | 一致 | 盤點複核 | int progressPhase = 46, |
| 767 | N4 shadow/cluster常數 | L3531 常數 26 | src/engine.cpp:3531 | 一致 | 盤點複核 | // 呼叫端傳入 26/46，開始 sub0、逐段 (id&3)==0 ratio。 |
| 768 | N4 shadow/cluster常數 | L3531 常數 46 | src/engine.cpp:3531 | 一致 | 盤點複核 | // 呼叫端傳入 26/46，開始 sub0、逐段 (id&3)==0 ratio。 |
| 769 | N4 shadow/cluster常數 | L3534 常數 8 | src/engine.cpp:3534 | 一致 | 盤點複核 | const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1}; |
| 770 | N4 shadow/cluster常數 | L3535 常數 8 | src/engine.cpp:3535 | 一致 | 盤點複核 | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; |
| 771 | N4 shadow/cluster分支 | for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3539 | 一致 | 盤點複核 |  |
| 772 | N4 shadow/cluster分支 | if (id < 0 // id >= (int)sts.size()) continue; | src/engine.cpp:3541 | 一致 | 盤點複核 |  |
| 773 | N4 shadow/cluster分支 | for (size_t id = 0; id < sts.size(); ++id) | src/engine.cpp:3544 | 一致 | 盤點複核 |  |
| 774 | N4 shadow/cluster分支 | for (int cur : sts[id].members) { | src/engine.cpp:3545 | 一致 | 盤點複核 |  |
| 775 | N4 shadow/cluster分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:3548 | 一致 | 盤點複核 |  |
| 776 | N4 shadow/cluster常數 | L3548 常數 8 | src/engine.cpp:3548 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 777 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3550 | 一致 | 盤點複核 |  |
| 778 | N4 shadow/cluster分支 | if (sm.id[(size_t)ny * W + nx] != (int)id) { interior = false; break;  | src/engine.cpp:3551 | 一致 | 盤點複核 |  |
| 779 | N4 shadow/cluster分支 | if (!interior) continue; | src/engine.cpp:3553 | 一致 | 盤點複核 |  |
| 780 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3556 | 一致 | 盤點複核 |  |
| 781 | N4 shadow/cluster分支 | if (sg.paletteIndex >= 0 && sg.paletteIndex < (int)palette.size()) | src/engine.cpp:3563 | 一致 | 盤點複核 |  |
| 782 | N4 shadow/cluster分支 | if (c.stat.n <= 0) return 0.0; | src/engine.cpp:3568 | 一致 | 盤點複核 |  |
| 783 | N4 shadow/cluster常數 | L3568 常數 0.0 | src/engine.cpp:3568 | 證據不足 | 盤點複核 | if (c.stat.n <= 0) return 0.0; |
| 784 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3570 | 一致 | 盤點複核 |  |
| 785 | N4 shadow/cluster常數 | L3572 常數 0.0 | src/engine.cpp:3572 | 證據不足 | 盤點複核 | cost += std::max(0.0, c.Q[ch] - c.stat.n * mean * mean); |
| 786 | N4 shadow/cluster分支 | for (size_t id = 0; id < sts.size(); ++id) | src/engine.cpp:3579 | 一致 | 盤點複核 |  |
| 787 | N4 shadow/cluster分支 | if (sts[id].stat.n > 2) big.push_back((int)id); | src/engine.cpp:3580 | 一致 | 盤點複核 |  |
| 788 | N4 shadow/cluster分支 | if (sts[a].stat.n != sts[b].stat.n) return sts[a].stat.n > sts[b].stat | src/engine.cpp:3582 | 一致 | 盤點複核 |  |
| 789 | N4 shadow/cluster分支 | if (big.size() > 100) big.resize(100); | src/engine.cpp:3585 | 一致 | 盤點複核 |  |
| 790 | N4 shadow/cluster常數 | L3585 常數 100 | src/engine.cpp:3585 | 一致 | 盤點複核 | if (big.size() > 100) big.resize(100); |
| 791 | N4 shadow/cluster常數 | L3585 常數 100 | src/engine.cpp:3585 | 一致 | 盤點複核 | if (big.size() > 100) big.resize(100); |
| 792 | N4 shadow/cluster分支 | if (big.empty()) return; | src/engine.cpp:3586 | 一致 | 盤點複核 |  |
| 793 | N4 shadow/cluster常數 | L3591 常數 9 | src/engine.cpp:3591 | 一致 | 盤點複核 | int ids[9]; int nIds = 0; |
| 794 | N4 shadow/cluster分支 | if (refSeg >= 0 && sid == ownSeg) sid = refSeg; | src/engine.cpp:3593 | 一致 | 盤點複核 |  |
| 795 | N4 shadow/cluster分支 | if (sid < 0 // sid >= (int)sm.segs.size()) return; | src/engine.cpp:3594 | 一致 | 盤點複核 |  |
| 796 | N4 shadow/cluster分支 | for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:3595 | 一致 | 盤點複核 |  |
| 797 | N4 shadow/cluster分支 | if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:3596 | 一致 | 盤點複核 |  |
| 798 | N4 shadow/cluster常數 | L3596 常數 9 | src/engine.cpp:3596 | 一致 | 盤點複核 | if (nIds < 9) ids[nIds++] = sid; |
| 799 | N4 shadow/cluster分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:3599 | 一致 | 盤點複核 |  |
| 800 | N4 shadow/cluster常數 | L3599 常數 8 | src/engine.cpp:3599 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 801 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3601 | 一致 | 盤點複核 |  |
| 802 | N4 shadow/cluster分支 | if (nIds == 0) return 1e100; | src/engine.cpp:3604 | 一致 | 盤點複核 |  |
| 803 | N4 shadow/cluster分支 | if (itc != pcCache.end()) return itc->second; | src/engine.cpp:3610 | 一致 | 盤點複核 |  |
| 804 | N4 shadow/cluster分支 | for (int j = 0; j < nIds; ++j) { | src/engine.cpp:3612 | 一致 | 盤點複核 |  |
| 805 | N4 shadow/cluster常數 | L3620 常數 0.0 | src/engine.cpp:3620 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 806 | N4 shadow/cluster常數 | L3621 常數 0.0 | src/engine.cpp:3621 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps  |
| 807 | N4 shadow/cluster分支 | for (size_t id = 0; id < sts.size(); ++id) { | src/engine.cpp:3627 | 一致 | 盤點複核 |  |
| 808 | N4 shadow/cluster分支 | if ((id & 3) == 0) | src/engine.cpp:3628 | 一致 | 盤點複核 |  |
| 809 | N4 shadow/cluster分支 | if (sts[id].stat.n > 2) continue; // small 含死段（§6）；死段 boundary 空、門檻-0. | src/engine.cpp:3630 | 一致 | 盤點複核 |  |
| 810 | N4 shadow/cluster常數 | L3630 常數 6 | src/engine.cpp:3630 | 一致 | 盤點複核 | if (sts[id].stat.n > 2) continue; // small 含死段（§6）；死段 bounda |
| 811 | N4 shadow/cluster常數 | L3630 常數 0.1 | src/engine.cpp:3630 | 證據不足 | 盤點複核 | if (sts[id].stat.n > 2) continue; // small 含死段（§6）；死段 bounda |
| 812 | N4 shadow/cluster分支 | for (int cur : sts[id].members) { | src/engine.cpp:3634 | 一致 | 盤點複核 |  |
| 813 | N4 shadow/cluster分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:3637 | 一致 | 盤點複核 |  |
| 814 | N4 shadow/cluster常數 | L3637 常數 8 | src/engine.cpp:3637 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 815 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3639 | 一致 | 盤點複核 |  |
| 816 | N4 shadow/cluster分支 | if (sm.id[ni] != (int)id) { | src/engine.cpp:3641 | 一致 | 盤點複核 |  |
| 817 | N4 shadow/cluster分支 | if (seenStamp[ni] != stamp) { seenStamp[ni] = stamp; boundarySet.push_ | src/engine.cpp:3643 | 一致 | 盤點複核 |  |
| 818 | N4 shadow/cluster分支 | if (boundary && seenStamp[cur] != stamp) { | src/engine.cpp:3646 | 一致 | 盤點複核 |  |
| 819 | N4 shadow/cluster分支 | for (int cur : boundarySet) { | src/engine.cpp:3653 | 一致 | 盤點複核 |  |
| 820 | N4 shadow/cluster分支 | if (sm.id[cur] < 0) continue; | src/engine.cpp:3654 | 一致 | 盤點複核 |  |
| 821 | N4 shadow/cluster分支 | for (int b : big) { | src/engine.cpp:3659 | 一致 | 盤點複核 |  |
| 822 | N4 shadow/cluster分支 | if (b == (int)id) continue; | src/engine.cpp:3660 | 一致 | 盤點複核 |  |
| 823 | N4 shadow/cluster分支 | if (!(interior < thresh)) continue; // 原版 interior>=thresh 跳過候選 | src/engine.cpp:3663 | 一致 | 盤點複核 |  |
| 824 | N4 shadow/cluster分支 | for (int cur : boundarySet) { | src/engine.cpp:3665 | 一致 | 盤點複核 |  |
| 825 | N4 shadow/cluster分支 | if (sm.id[cur] < 0) continue; | src/engine.cpp:3666 | 一致 | 盤點複核 |  |
| 826 | N4 shadow/cluster分支 | if (bc > limit) break; // boundaryCostUpTo 提早停（確定） | src/engine.cpp:3668 | 一致 | 盤點複核 |  |
| 827 | N4 shadow/cluster分支 | if (cost < thresh) { thresh = cost; best = b; } | src/engine.cpp:3671 | 一致 | 盤點複核 |  |
| 828 | N4 shadow/cluster分支 | if (best >= 0) { | src/engine.cpp:3673 | 一致 | 盤點複核 |  |
| 829 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:3675 | 一致 | 盤點複核 |  |
| 830 | N4 shadow/cluster常數 | L3683 常數 41 | src/engine.cpp:3683 | 一致 | 盤點複核 | // 證據：exportFeatureFile 欄名表（dll.c L79948，41 名/42 doubles， |
| 831 | N4 shadow/cluster常數 | L3683 常數 42 | src/engine.cpp:3683 | 一致 | 盤點複核 | // 證據：exportFeatureFile 欄名表（dll.c L79948，41 名/42 doubles， |
| 832 | N4 shadow/cluster常數 | L3684 常數 84050 | src/engine.cpp:3684 | 一致 | 盤點複核 | // f41 無名）＋ updateAllFeatureVectors L82281-84050 ＋ |
| 833 | N4 shadow/cluster常數 | L3685 常數 84220 | src/engine.cpp:3685 | 一致 | 盤點複核 | // flagShadowSegments L84051-84220 ＋ splitAndMergeFlagged L8 |
| 834 | N4 shadow/cluster常數 | L3685 常數 82280 | src/engine.cpp:3685 | 一致 | 盤點複核 | // flagShadowSegments L84051-84220 ＋ splitAndMergeFlagged L8 |
| 835 | N4 shadow/cluster常數 | L3687 常數 68960 | src/engine.cpp:3687 | 一致 | 盤點複核 | // L45053 ＋ computePixelAntiAliasingSwapCost(InDirection) L6 |
| 836 | N4 shadow/cluster常數 | L3688 常數 8 | src/engine.cpp:3688 | 一致 | 盤點複核 | // ＋ rebuildSubPixelSegments L73346（8/24 鄰 interior/boundary |
| 837 | N4 shadow/cluster常數 | L3688 常數 24 | src/engine.cpp:3688 | 一致 | 盤點複核 | // ＋ rebuildSubPixelSegments L73346（8/24 鄰 interior/boundary |
| 838 | N4 shadow/cluster常數 | L3691 常數 27 | src/engine.cpp:3691 | 一致 | 盤點複核 | // 流程：resetPaletteIndices → rebuild(27,8鄰,renumber) → 42 特徵  |
| 839 | N4 shadow/cluster常數 | L3691 常數 42 | src/engine.cpp:3691 | 一致 | 盤點複核 | // 流程：resetPaletteIndices → rebuild(27,8鄰,renumber) → 42 特徵  |
| 840 | N4 shadow/cluster常數 | L3692 常數 32 | src/engine.cpp:3692 | 一致 | 盤點複核 | // 決策樹標 flags bit0 → split rebuild(32,24鄰,skipRenumber,保留 |
| 841 | N4 shadow/cluster常數 | L3695 常數 36 | src/engine.cpp:3695 | 一致 | 盤點複核 | // 最小者，成本最小像素先）→ renumber+initialize(36) 算 afterCost |
| 842 | N4 shadow/cluster常數 | L3696 常數 38 | src/engine.cpp:3696 | 一致 | 盤點複核 | // → 還原試算圖 → f33-38 填入、isProbablyNotFalsePositive 不成立 |
| 843 | N4 shadow/cluster常數 | L3697 常數 43 | src/engine.cpp:3697 | 一致 | 盤點複核 | // 者還原原段 → renumber+initialize(43)。 |
| 844 | N4 shadow/cluster常數 | L3698 常數 264 | src/engine.cpp:3698 | 一致 | 盤點複核 | // 推定/偏離：Config+264 類別值 audit11 坐實為副檔名類別 |
| 845 | N4 shadow/cluster常數 | L3702 常數 38 | src/engine.cpp:3702 | 一致 | 盤點複核 | // 原版 O(n^2) 清單掃描（平手以掃描序）；f33-38/f40 原版未初始化 |
| 846 | N4 shadow/cluster常數 | L3703 常數 38 | src/engine.cpp:3703 | 一致 | 盤點複核 | // 記憶體，我方零初始化（split 使用前覆寫 f33-38）；空段/零分母 |
| 847 | N4 shadow/cluster函式 | isProbablyShadowing | src/engine.cpp:3705 | 一致 | 盤點複核 | bool isProbablyShadowing(const double f[42]) { |
| 848 | N4 shadow/cluster常數 | L3705 常數 42 | src/engine.cpp:3705 | 一致 | 盤點複核 | bool isProbablyShadowing(const double f[42]) { |
| 849 | N4 shadow/cluster分支 | if (f[23] >= 0.00402429) { | src/engine.cpp:3706 | 一致 | 盤點複核 |  |
| 850 | N4 shadow/cluster常數 | L3706 常數 23 | src/engine.cpp:3706 | 一致 | 盤點複核 | if (f[23] >= 0.00402429) { |
| 851 | N4 shadow/cluster常數 | L3706 常數 0.00402429 | src/engine.cpp:3706 | 證據不足 | 盤點複核 | if (f[23] >= 0.00402429) { |
| 852 | N4 shadow/cluster分支 | if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; | src/engine.cpp:3707 | 一致 | 盤點複核 |  |
| 853 | N4 shadow/cluster常數 | L3707 常數 23 | src/engine.cpp:3707 | 一致 | 盤點複核 | if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; |
| 854 | N4 shadow/cluster常數 | L3707 常數 0.0241458 | src/engine.cpp:3707 | 證據不足 | 盤點複核 | if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; |
| 855 | N4 shadow/cluster常數 | L3707 常數 5 | src/engine.cpp:3707 | 一致 | 盤點複核 | if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; |
| 856 | N4 shadow/cluster常數 | L3707 常數 0.0473801 | src/engine.cpp:3707 | 證據不足 | 盤點複核 | if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; |
| 857 | N4 shadow/cluster分支 | if (f[22] < 0.0138127) return f[39] >= 0.0102382; | src/engine.cpp:3708 | 一致 | 盤點複核 |  |
| 858 | N4 shadow/cluster常數 | L3708 常數 22 | src/engine.cpp:3708 | 一致 | 盤點複核 | if (f[22] < 0.0138127) return f[39] >= 0.0102382; |
| 859 | N4 shadow/cluster常數 | L3708 常數 0.0138127 | src/engine.cpp:3708 | 證據不足 | 盤點複核 | if (f[22] < 0.0138127) return f[39] >= 0.0102382; |
| 860 | N4 shadow/cluster常數 | L3708 常數 39 | src/engine.cpp:3708 | 一致 | 盤點複核 | if (f[22] < 0.0138127) return f[39] >= 0.0102382; |
| 861 | N4 shadow/cluster常數 | L3708 常數 0.0102382 | src/engine.cpp:3708 | 證據不足 | 盤點複核 | if (f[22] < 0.0138127) return f[39] >= 0.0102382; |
| 862 | N4 shadow/cluster分支 | if (f[18] >= 1.5) { | src/engine.cpp:3711 | 一致 | 盤點複核 |  |
| 863 | N4 shadow/cluster常數 | L3711 常數 18 | src/engine.cpp:3711 | 一致 | 盤點複核 | if (f[18] >= 1.5) { |
| 864 | N4 shadow/cluster常數 | L3711 常數 1.5 | src/engine.cpp:3711 | 證據不足 | 盤點複核 | if (f[18] >= 1.5) { |
| 865 | N4 shadow/cluster分支 | if (f[20] >= 0.5) { | src/engine.cpp:3712 | 一致 | 盤點複核 |  |
| 866 | N4 shadow/cluster常數 | L3712 常數 20 | src/engine.cpp:3712 | 一致 | 盤點複核 | if (f[20] >= 0.5) { |
| 867 | N4 shadow/cluster常數 | L3712 常數 0.5 | src/engine.cpp:3712 | 一致 | 盤點複核 | if (f[20] >= 0.5) { |
| 868 | N4 shadow/cluster分支 | if (f[19] >= 0.5) { | src/engine.cpp:3713 | 一致 | 盤點複核 |  |
| 869 | N4 shadow/cluster常數 | L3713 常數 19 | src/engine.cpp:3713 | 一致 | 盤點複核 | if (f[19] >= 0.5) { |
| 870 | N4 shadow/cluster常數 | L3713 常數 0.5 | src/engine.cpp:3713 | 一致 | 盤點複核 | if (f[19] >= 0.5) { |
| 871 | N4 shadow/cluster分支 | if (f[41] < 0.449972) { | src/engine.cpp:3714 | 一致 | 盤點複核 |  |
| 872 | N4 shadow/cluster常數 | L3714 常數 41 | src/engine.cpp:3714 | 一致 | 盤點複核 | if (f[41] < 0.449972) { |
| 873 | N4 shadow/cluster常數 | L3714 常數 0.449972 | src/engine.cpp:3714 | 證據不足 | 盤點複核 | if (f[41] < 0.449972) { |
| 874 | N4 shadow/cluster分支 | if (f[21] >= 0.118876) return f[11] < 5.5; | src/engine.cpp:3715 | 一致 | 盤點複核 |  |
| 875 | N4 shadow/cluster常數 | L3715 常數 21 | src/engine.cpp:3715 | 一致 | 盤點複核 | if (f[21] >= 0.118876) return f[11] < 5.5; |
| 876 | N4 shadow/cluster常數 | L3715 常數 0.118876 | src/engine.cpp:3715 | 證據不足 | 盤點複核 | if (f[21] >= 0.118876) return f[11] < 5.5; |
| 877 | N4 shadow/cluster常數 | L3715 常數 11 | src/engine.cpp:3715 | 一致 | 盤點複核 | if (f[21] >= 0.118876) return f[11] < 5.5; |
| 878 | N4 shadow/cluster常數 | L3715 常數 5.5 | src/engine.cpp:3715 | 證據不足 | 盤點複核 | if (f[21] >= 0.118876) return f[11] < 5.5; |
| 879 | N4 shadow/cluster常數 | L3716 常數 41.535 | src/engine.cpp:3716 | 證據不足 | 盤點複核 | return f[0] < 41.535; |
| 880 | N4 shadow/cluster常數 | L3720 常數 0.0112894 | src/engine.cpp:3720 | 證據不足 | 盤點複核 | return f[1] < 0.0112894; |
| 881 | N4 shadow/cluster分支 | if (f[14] >= 1.5) { | src/engine.cpp:3724 | 一致 | 盤點複核 |  |
| 882 | N4 shadow/cluster常數 | L3724 常數 14 | src/engine.cpp:3724 | 一致 | 盤點複核 | if (f[14] >= 1.5) { |
| 883 | N4 shadow/cluster常數 | L3724 常數 1.5 | src/engine.cpp:3724 | 證據不足 | 盤點複核 | if (f[14] >= 1.5) { |
| 884 | N4 shadow/cluster分支 | if (f[5] >= 0.0491163) return f[22] >= 0.196468; | src/engine.cpp:3725 | 一致 | 盤點複核 |  |
| 885 | N4 shadow/cluster常數 | L3725 常數 5 | src/engine.cpp:3725 | 一致 | 盤點複核 | if (f[5] >= 0.0491163) return f[22] >= 0.196468; |
| 886 | N4 shadow/cluster常數 | L3725 常數 0.0491163 | src/engine.cpp:3725 | 證據不足 | 盤點複核 | if (f[5] >= 0.0491163) return f[22] >= 0.196468; |
| 887 | N4 shadow/cluster常數 | L3725 常數 22 | src/engine.cpp:3725 | 一致 | 盤點複核 | if (f[5] >= 0.0491163) return f[22] >= 0.196468; |
| 888 | N4 shadow/cluster常數 | L3725 常數 0.196468 | src/engine.cpp:3725 | 證據不足 | 盤點複核 | if (f[5] >= 0.0491163) return f[22] >= 0.196468; |
| 889 | N4 shadow/cluster常數 | L3726 常數 20 | src/engine.cpp:3726 | 一致 | 盤點複核 | return f[20] < 1.5; |
| 890 | N4 shadow/cluster常數 | L3726 常數 1.5 | src/engine.cpp:3726 | 證據不足 | 盤點複核 | return f[20] < 1.5; |
| 891 | N4 shadow/cluster函式 | isProbablyNotFalsePositive | src/engine.cpp:3730 | 一致 | 盤點複核 | bool isProbablyNotFalsePositive(int category, const double f |
| 892 | N4 shadow/cluster常數 | L3730 常數 42 | src/engine.cpp:3730 | 一致 | 盤點複核 | bool isProbablyNotFalsePositive(int category, const double f |
| 893 | N4 shadow/cluster分支 | if (f[37] >= 3.57554) return f[35] < 0.00258463; | src/engine.cpp:3731 | 一致 | 盤點複核 |  |
| 894 | N4 shadow/cluster常數 | L3731 常數 37 | src/engine.cpp:3731 | 一致 | 盤點複核 | if (f[37] >= 3.57554) return f[35] < 0.00258463; |
| 895 | N4 shadow/cluster常數 | L3731 常數 3.57554 | src/engine.cpp:3731 | 證據不足 | 盤點複核 | if (f[37] >= 3.57554) return f[35] < 0.00258463; |
| 896 | N4 shadow/cluster常數 | L3731 常數 35 | src/engine.cpp:3731 | 一致 | 盤點複核 | if (f[37] >= 3.57554) return f[35] < 0.00258463; |
| 897 | N4 shadow/cluster常數 | L3731 常數 0.00258463 | src/engine.cpp:3731 | 證據不足 | 盤點複核 | if (f[37] >= 3.57554) return f[35] < 0.00258463; |
| 898 | N4 shadow/cluster分支 | if (f[28] >= 0.0442212) { | src/engine.cpp:3732 | 一致 | 盤點複核 |  |
| 899 | N4 shadow/cluster常數 | L3732 常數 28 | src/engine.cpp:3732 | 一致 | 盤點複核 | if (f[28] >= 0.0442212) { |
| 900 | N4 shadow/cluster常數 | L3732 常數 0.0442212 | src/engine.cpp:3732 | 證據不足 | 盤點複核 | if (f[28] >= 0.0442212) { |
| 901 | N4 shadow/cluster分支 | if (!category) return true; | src/engine.cpp:3733 | 一致 | 盤點複核 |  |
| 902 | N4 shadow/cluster分支 | if (f[34] < 0.694472) return f[0] >= 3.09081; | src/engine.cpp:3734 | 一致 | 盤點複核 |  |
| 903 | N4 shadow/cluster常數 | L3734 常數 34 | src/engine.cpp:3734 | 一致 | 盤點複核 | if (f[34] < 0.694472) return f[0] >= 3.09081; |
| 904 | N4 shadow/cluster常數 | L3734 常數 0.694472 | src/engine.cpp:3734 | 證據不足 | 盤點複核 | if (f[34] < 0.694472) return f[0] >= 3.09081; |
| 905 | N4 shadow/cluster常數 | L3734 常數 3.09081 | src/engine.cpp:3734 | 證據不足 | 盤點複核 | if (f[34] < 0.694472) return f[0] >= 3.09081; |
| 906 | N4 shadow/cluster分支 | if (f[39] < 0.00627504 && (category < 1 // category > 2)) | src/engine.cpp:3737 | 一致 | 盤點複核 |  |
| 907 | N4 shadow/cluster常數 | L3737 常數 39 | src/engine.cpp:3737 | 一致 | 盤點複核 | if (f[39] < 0.00627504 && (category < 1 // category > 2)) |
| 908 | N4 shadow/cluster常數 | L3737 常數 0.00627504 | src/engine.cpp:3737 | 證據不足 | 盤點複核 | if (f[39] < 0.00627504 && (category < 1 // category > 2)) |
| 909 | N4 shadow/cluster常數 | L3738 常數 0.934367 | src/engine.cpp:3738 | 證據不足 | 盤點複核 | return f[4] >= 0.934367; |
| 910 | N4 shadow/cluster函式 | renumberComponents | src/engine.cpp:3743 | 一致 | 盤點複核 | void renumberComponents(SegMap& sm, int W, int H) { |
| 911 | N4 shadow/cluster分支 | for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:3748 | 一致 | 盤點複核 |  |
| 912 | N4 shadow/cluster分支 | if (sid < 0 // sid >= (int)sm.segs.size() // out.id[i] >= 0) continue; | src/engine.cpp:3751 | 一致 | 盤點複核 |  |
| 913 | N4 shadow/cluster分支 | while (!stack.empty()) { | src/engine.cpp:3756 | 一致 | 盤點複核 |  |
| 914 | N4 shadow/cluster分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:3760 | 一致 | 盤點複核 |  |
| 915 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3762 | 一致 | 盤點複核 |  |
| 916 | N4 shadow/cluster分支 | if (out.id[ni] < 0 && sm.id[ni] == sid) { | src/engine.cpp:3764 | 一致 | 盤點複核 |  |
| 917 | N4 shadow/cluster常數 | L3774 常數 12 | src/engine.cpp:3774 | 一致 | 盤點複核 | // （segment+12/+100/+116/+132，segment-identity 證據確定） |
| 918 | N4 shadow/cluster常數 | L3774 常數 100 | src/engine.cpp:3774 | 一致 | 盤點複核 | // （segment+12/+100/+116/+132，segment-identity 證據確定） |
| 919 | N4 shadow/cluster常數 | L3774 常數 116 | src/engine.cpp:3774 | 一致 | 盤點複核 | // （segment+12/+100/+116/+132，segment-identity 證據確定） |
| 920 | N4 shadow/cluster常數 | L3774 常數 132 | src/engine.cpp:3774 | 一致 | 盤點複核 | // （segment+12/+100/+116/+132，segment-identity 證據確定） |
| 921 | N4 shadow/cluster常數 | L3780 常數 8 | src/engine.cpp:3780 | 一致 | 盤點複核 | // rebuild 統計：connected24=0 用 8 鄰、=1 用 24 鄰（5x5 除中心）； |
| 922 | N4 shadow/cluster常數 | L3780 常數 24 | src/engine.cpp:3780 | 一致 | 盤點複核 | // rebuild 統計：connected24=0 用 8 鄰、=1 用 24 鄰（5x5 除中心）； |
| 923 | N4 shadow/cluster常數 | L3783 常數 255 | src/engine.cpp:3783 | 一致 | 盤點複核 | // （nth_element n/2，byte/255）、<=2 total mean。 |
| 924 | N4 shadow/cluster分支 | for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3788 | 一致 | 盤點複核 |  |
| 925 | N4 shadow/cluster分支 | if (id < 0 // id >= (int)sts.size()) continue; | src/engine.cpp:3790 | 一致 | 盤點複核 |  |
| 926 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3793 | 一致 | 盤點複核 |  |
| 927 | N4 shadow/cluster分支 | for (size_t id = 0; id < sts.size(); ++id) { | src/engine.cpp:3801 | 一致 | 盤點複核 |  |
| 928 | N4 shadow/cluster分支 | for (int cur : sts[id].members) { | src/engine.cpp:3805 | 一致 | 盤點複核 |  |
| 929 | N4 shadow/cluster分支 | for (int dy = -R; dy <= R; ++dy) for (int dx = -R; dx <= R; ++dx) { | src/engine.cpp:3808 | 一致 | 盤點複核 |  |
| 930 | N4 shadow/cluster分支 | if (!dx && !dy) continue; | src/engine.cpp:3809 | 一致 | 盤點複核 |  |
| 931 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3811 | 一致 | 盤點複核 |  |
| 932 | N4 shadow/cluster分支 | if (sm.id[ni] != (int)id) { | src/engine.cpp:3813 | 一致 | 盤點複核 |  |
| 933 | N4 shadow/cluster分支 | if (seen[ni] != stamp) { | src/engine.cpp:3815 | 一致 | 盤點複核 |  |
| 934 | N4 shadow/cluster分支 | if (boundary) { | src/engine.cpp:3821 | 一致 | 盤點複核 |  |
| 935 | N4 shadow/cluster分支 | if (seen[cur] != stamp) { | src/engine.cpp:3822 | 一致 | 盤點複核 |  |
| 936 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3831 | 一致 | 盤點複核 |  |
| 937 | N4 shadow/cluster分支 | if (sts[id].total > 0) { | src/engine.cpp:3838 | 一致 | 盤點複核 |  |
| 938 | N4 shadow/cluster分支 | if (sts[id].interior > 2) { | src/engine.cpp:3839 | 一致 | 盤點複核 |  |
| 939 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3840 | 一致 | 盤點複核 |  |
| 940 | N4 shadow/cluster分支 | for (auto& a : interiorVals) vals.push_back(a[ch]); | src/engine.cpp:3843 | 一致 | 盤點複核 |  |
| 941 | N4 shadow/cluster常數 | L3847 常數 255.0 | src/engine.cpp:3847 | 一致 | 盤點複核 | sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0; |
| 942 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:3850 | 一致 | 盤點複核 |  |
| 943 | N4 shadow/cluster分支 | if (W <= 0 // H <= 0 // sm.segs.empty()) return; | src/engine.cpp:3860 | 一致 | 盤點複核 |  |
| 944 | N4 shadow/cluster常數 | L3861 常數 8 | src/engine.cpp:3861 | 一致 | 盤點複核 | const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1}; |
| 945 | N4 shadow/cluster常數 | L3862 常數 8 | src/engine.cpp:3862 | 一致 | 盤點複核 | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; |
| 946 | N4 shadow/cluster常數 | L3863 常數 27 | src/engine.cpp:3863 | 一致 | 盤點複核 | // updateAllFeatureVectors：resetPaletteIndices + rebuild(27) |
| 947 | N4 shadow/cluster分支 | for (auto& sg : sm.segs) sg.paletteIndex = -1; | src/engine.cpp:3864 | 一致 | 盤點複核 |  |
| 948 | N4 shadow/cluster常數 | L3865 常數 27 | src/engine.cpp:3865 | 一致 | 盤點複核 | triggerProgress(27, 4, 0); |
| 949 | N4 shadow/cluster常數 | L3869 常數 30 | src/engine.cpp:3869 | 一致 | 盤點複核 | triggerProgress(30, 4, 0); |
| 950 | N4 shadow/cluster分支 | if (x < 0) x = W > 1 ? 1 : 0; else if (x >= W) x = W > 1 ? W - 2 : 0; | src/engine.cpp:3875 | 一致 | 盤點複核 |  |
| 951 | N4 shadow/cluster分支 | if (y < 0) y = H > 1 ? 1 : 0; else if (y >= H) y = H > 1 ? H - 2 : 0; | src/engine.cpp:3876 | 一致 | 盤點複核 |  |
| 952 | N4 shadow/cluster分支 | for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:3879 | 一致 | 盤點複核 |  |
| 953 | N4 shadow/cluster分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:3882 | 一致 | 盤點複核 |  |
| 954 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3884 | 一致 | 盤點複核 |  |
| 955 | N4 shadow/cluster常數 | L3886 常數 0.25 | src/engine.cpp:3886 | 一致 | 盤點複核 | s1 += df * df; avg[ch] += q[ch] * 0.25; |
| 956 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3890 | 一致 | 盤點複核 |  |
| 957 | N4 shadow/cluster分支 | for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:3898 | 一致 | 盤點複核 |  |
| 958 | N4 shadow/cluster分支 | if (sm.id[i] == sm.id[i+1] && sm.id[i] == sm.id[i+W] && | src/engine.cpp:3900 | 一致 | 盤點複核 |  |
| 959 | N4 shadow/cluster分支 | for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:3904 | 一致 | 盤點複核 |  |
| 960 | N4 shadow/cluster分支 | if (bmask[i] <= 1 && bmask[i+1] <= 1 && bmask[i+W] <= 1 && | src/engine.cpp:3906 | 一致 | 盤點複核 |  |
| 961 | N4 shadow/cluster分支 | if (!bmask[i]) bmask[i] = 1; | src/engine.cpp:3908 | 一致 | 盤點複核 |  |
| 962 | N4 shadow/cluster分支 | if (!bmask[i+1]) bmask[i+1] = 1; | src/engine.cpp:3909 | 一致 | 盤點複核 |  |
| 963 | N4 shadow/cluster分支 | if (!bmask[i+W]) bmask[i+W] = 1; | src/engine.cpp:3910 | 一致 | 盤點複核 |  |
| 964 | N4 shadow/cluster分支 | if (!bmask[i+W+1]) bmask[i+W+1] = 1; | src/engine.cpp:3911 | 一致 | 盤點複核 |  |
| 965 | N4 shadow/cluster常數 | L3913 常數 42 | src/engine.cpp:3913 | 一致 | 盤點複核 | std::vector<std::array<double,42>> feat(nSeg); |
| 966 | N4 shadow/cluster分支 | for (auto& f : feat) f.fill(0); | src/engine.cpp:3914 | 一致 | 盤點複核 |  |
| 967 | N4 shadow/cluster常數 | L3915 常數 16 | src/engine.cpp:3915 | 一致 | 盤點複核 | std::vector<std::array<double,16>> outer(nSeg); |
| 968 | N4 shadow/cluster分支 | for (auto& o : outer) o.fill(0); | src/engine.cpp:3916 | 一致 | 盤點複核 |  |
| 969 | N4 shadow/cluster分支 | for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3917 | 一致 | 盤點複核 |  |
| 970 | N4 shadow/cluster分支 | if (id < 0 // id >= nSeg) continue; | src/engine.cpp:3919 | 一致 | 盤點複核 |  |
| 971 | N4 shadow/cluster常數 | L3922 常數 6 | src/engine.cpp:3922 | 一致 | 盤點複核 | f[6] += std::sqrt(std::max(0.0, (double)sig1[i])); |
| 972 | N4 shadow/cluster常數 | L3922 常數 0.0 | src/engine.cpp:3922 | 證據不足 | 盤點複核 | f[6] += std::sqrt(std::max(0.0, (double)sig1[i])); |
| 973 | N4 shadow/cluster常數 | L3923 常數 7 | src/engine.cpp:3923 | 一致 | 盤點複核 | f[7] += sig2[i]; // 偽 C curve_srs 與 curve_ssq 同累加（疑原版 bug） |
| 974 | N4 shadow/cluster分支 | if (!bmask[i]) f[10] += 1.0; | src/engine.cpp:3924 | 一致 | 盤點複核 |  |
| 975 | N4 shadow/cluster常數 | L3924 常數 10 | src/engine.cpp:3924 | 一致 | 盤點複核 | if (!bmask[i]) f[10] += 1.0; |
| 976 | N4 shadow/cluster常數 | L3924 常數 1.0 | src/engine.cpp:3924 | 一致 | 盤點複核 | if (!bmask[i]) f[10] += 1.0; |
| 977 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) | src/engine.cpp:3926 | 一致 | 盤點複核 |  |
| 978 | N4 shadow/cluster分支 | for (int b = 0; b < 4; ++b) outer[id][a*4+b] += v[a] * v[b]; | src/engine.cpp:3927 | 一致 | 盤點複核 |  |
| 979 | N4 shadow/cluster常數 | L3929 常數 30 | src/engine.cpp:3929 | 一致 | 盤點複核 | triggerProgress(30, 4, 1); |
| 980 | N4 shadow/cluster常數 | L3930 常數 10 | src/engine.cpp:3930 | 一致 | 盤點複核 | // 共變異數主特徵向量冪迭代（初值 1 向量、至多 10 次、 |
| 981 | N4 shadow/cluster常數 | L3931 常數 6 | src/engine.cpp:3931 | 一致 | 盤點複核 | // /Δeig/<1e-6 停）；f41 隨後累主軸外殘差平方和 |
| 982 | N4 shadow/cluster分支 | for (int id = 0; id < nSeg; ++id) { | src/engine.cpp:3933 | 一致 | 盤點複核 |  |
| 983 | N4 shadow/cluster常數 | L3934 常數 41 | src/engine.cpp:3934 | 一致 | 盤點複核 | feat[id][41] = 0; |
| 984 | N4 shadow/cluster分支 | if (sts[id].total <= 0) continue; | src/engine.cpp:3935 | 一致 | 盤點複核 |  |
| 985 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) mean[a] = sts[id].sum[a] / sts[id].total; | src/engine.cpp:3937 | 一致 | 盤點複核 |  |
| 986 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) | src/engine.cpp:3938 | 一致 | 盤點複核 |  |
| 987 | N4 shadow/cluster分支 | for (int b = 0; b < 4; ++b) | src/engine.cpp:3939 | 一致 | 盤點複核 |  |
| 988 | N4 shadow/cluster分支 | for (int iter = 0; iter < 10; ++iter) { | src/engine.cpp:3942 | 一致 | 盤點複核 |  |
| 989 | N4 shadow/cluster常數 | L3942 常數 10 | src/engine.cpp:3942 | 一致 | 盤點複核 | for (int iter = 0; iter < 10; ++iter) { |
| 990 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) | src/engine.cpp:3944 | 一致 | 盤點複核 |  |
| 991 | N4 shadow/cluster分支 | for (int b = 0; b < 4; ++b) cv[a] += cov[a][b] * vec[b]; | src/engine.cpp:3945 | 一致 | 盤點複核 |  |
| 992 | N4 shadow/cluster分支 | if (iter == 0) for (int a = 0; a < 4; ++a) vec[a] = cv[a]; | src/engine.cpp:3946 | 一致 | 盤點複核 |  |
| 993 | N4 shadow/cluster分支 | if (norm > 0) for (int a = 0; a < 4; ++a) vec[a] /= norm; | src/engine.cpp:3949 | 一致 | 盤點複核 |  |
| 994 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) eigvec[id][a] = vec[a]; | src/engine.cpp:3950 | 一致 | 盤點複核 |  |
| 995 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) | src/engine.cpp:3952 | 一致 | 盤點複核 |  |
| 996 | N4 shadow/cluster分支 | for (int b = 0; b < 4; ++b) cv2[a] += cov[a][b] * vec[b]; | src/engine.cpp:3953 | 一致 | 盤點複核 |  |
| 997 | N4 shadow/cluster分支 | if (std::fabs(prev - eig) < 1e-6) break; | src/engine.cpp:3956 | 一致 | 盤點複核 |  |
| 998 | N4 shadow/cluster常數 | L3956 常數 6 | src/engine.cpp:3956 | 一致 | 盤點複核 | if (std::fabs(prev - eig) < 1e-6) break; |
| 999 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) vec[a] = cv2[a]; | src/engine.cpp:3958 | 一致 | 盤點複核 |  |
| 1000 | N4 shadow/cluster常數 | L3961 常數 30 | src/engine.cpp:3961 | 一致 | 盤點複核 | triggerProgress(30, 4, 2); |
| 1001 | N4 shadow/cluster分支 | for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3962 | 一致 | 盤點複核 |  |
| 1002 | N4 shadow/cluster分支 | if (id < 0 // id >= nSeg // sts[id].total <= 0) continue; | src/engine.cpp:3964 | 一致 | 盤點複核 |  |
| 1003 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) { | src/engine.cpp:3967 | 一致 | 盤點複核 |  |
| 1004 | N4 shadow/cluster分支 | for (int a = 0; a < 4; ++a) { | src/engine.cpp:3972 | 一致 | 盤點複核 |  |
| 1005 | N4 shadow/cluster常數 | L3976 常數 41 | src/engine.cpp:3976 | 一致 | 盤點複核 | feat[id][41] += res; |
| 1006 | N4 shadow/cluster常數 | L3978 常數 30 | src/engine.cpp:3978 | 一致 | 盤點複核 | triggerProgress(30, 4, 3); |
| 1007 | N4 shadow/cluster常數 | L3980 常數 0.30 | src/engine.cpp:3980 | 證據不足 | 盤點複核 | const float* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/ |
| 1008 | N4 shadow/cluster常數 | L3980 常數 0.59 | src/engine.cpp:3980 | 證據不足 | 盤點複核 | const float* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/ |
| 1009 | N4 shadow/cluster常數 | L3980 常數 0.11 | src/engine.cpp:3980 | 證據不足 | 盤點複核 | const float* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/ |
| 1010 | N4 shadow/cluster常數 | L3981 常數 0.3 | src/engine.cpp:3981 | 證據不足 | 盤點複核 | return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; |
| 1011 | N4 shadow/cluster常數 | L3981 常數 0.59 | src/engine.cpp:3981 | 證據不足 | 盤點複核 | return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; |
| 1012 | N4 shadow/cluster常數 | L3981 常數 0.11 | src/engine.cpp:3981 | 證據不足 | 盤點複核 | return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; |
| 1013 | N4 shadow/cluster分支 | for (int id = 0; id < nSeg; ++id) { | src/engine.cpp:3983 | 一致 | 盤點複核 |  |
| 1014 | N4 shadow/cluster分支 | if (total > 0) { | src/engine.cpp:3988 | 一致 | 盤點複核 |  |
| 1015 | N4 shadow/cluster常數 | L3991 常數 5 | src/engine.cpp:3991 | 一致 | 盤點複核 | f[5] = g1 < 0 ? g1 : std::sqrt(g1); |
| 1016 | N4 shadow/cluster常數 | L3992 常數 25 | src/engine.cpp:3992 | 一致 | 盤點複核 | f[25] = g0; f[26] = g1; |
| 1017 | N4 shadow/cluster常數 | L3992 常數 26 | src/engine.cpp:3992 | 一致 | 盤點複核 | f[25] = g0; f[26] = g1; |
| 1018 | N4 shadow/cluster常數 | L3993 常數 27 | src/engine.cpp:3993 | 一致 | 盤點複核 | f[27] = f[2] / total; f[28] = f[3] / total; |
| 1019 | N4 shadow/cluster常數 | L3993 常數 28 | src/engine.cpp:3993 | 一致 | 盤點複核 | f[27] = f[2] / total; f[28] = f[3] / total; |
| 1020 | N4 shadow/cluster常數 | L3994 常數 29 | src/engine.cpp:3994 | 一致 | 盤點複核 | f[29] = f[4] / total; f[30] = f[5] / total; |
| 1021 | N4 shadow/cluster常數 | L3994 常數 30 | src/engine.cpp:3994 | 一致 | 盤點複核 | f[29] = f[4] / total; f[30] = f[5] / total; |
| 1022 | N4 shadow/cluster常數 | L3994 常數 5 | src/engine.cpp:3994 | 一致 | 盤點複核 | f[29] = f[4] / total; f[30] = f[5] / total; |
| 1023 | N4 shadow/cluster常數 | L3995 常數 31 | src/engine.cpp:3995 | 一致 | 盤點複核 | f[31] = f[6] / total; f[32] = f[7] / total; |
| 1024 | N4 shadow/cluster常數 | L3995 常數 6 | src/engine.cpp:3995 | 一致 | 盤點複核 | f[31] = f[6] / total; f[32] = f[7] / total; |
| 1025 | N4 shadow/cluster常數 | L3995 常數 32 | src/engine.cpp:3995 | 一致 | 盤點複核 | f[31] = f[6] / total; f[32] = f[7] / total; |
| 1026 | N4 shadow/cluster常數 | L3995 常數 7 | src/engine.cpp:3995 | 一致 | 盤點複核 | f[31] = f[6] / total; f[32] = f[7] / total; |
| 1027 | N4 shadow/cluster常數 | L3997 常數 8 | src/engine.cpp:3997 | 一致 | 盤點複核 | f[8] = total; |
| 1028 | N4 shadow/cluster常數 | L3998 常數 9 | src/engine.cpp:3998 | 一致 | 盤點複核 | f[9] = sts[id].interior; |
| 1029 | N4 shadow/cluster常數 | L3999 常數 39 | src/engine.cpp:3999 | 一致 | 盤點複核 | f[39] = 1.0213465204402346e100; |
| 1030 | N4 shadow/cluster分支 | for (int o = 0; o < nSeg; ++o) { | src/engine.cpp:4000 | 一致 | 盤點複核 |  |
| 1031 | N4 shadow/cluster分支 | if (sts[o].interior <= 10) continue; | src/engine.cpp:4001 | 一致 | 盤點複核 |  |
| 1032 | N4 shadow/cluster常數 | L4001 常數 10 | src/engine.cpp:4001 | 一致 | 盤點複核 | if (sts[o].interior <= 10) continue; |
| 1033 | N4 shadow/cluster分支 | if (f[39] > dist) f[39] = dist; | src/engine.cpp:4005 | 一致 | 盤點複核 |  |
| 1034 | N4 shadow/cluster常數 | L4005 常數 39 | src/engine.cpp:4005 | 一致 | 盤點複核 | if (f[39] > dist) f[39] = dist; |
| 1035 | N4 shadow/cluster常數 | L4005 常數 39 | src/engine.cpp:4005 | 一致 | 盤點複核 | if (f[39] > dist) f[39] = dist; |
| 1036 | N4 shadow/cluster常數 | L4007 常數 21 | src/engine.cpp:4007 | 一致 | 盤點複核 | f[21] = grayOf(id); |
| 1037 | N4 shadow/cluster分支 | if (total > 0) { | src/engine.cpp:4008 | 一致 | 盤點複核 |  |
| 1038 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:4010 | 一致 | 盤點複核 |  |
| 1039 | N4 shadow/cluster常數 | L4014 常數 22 | src/engine.cpp:4014 | 一致 | 盤點複核 | f[22] = var; |
| 1040 | N4 shadow/cluster常數 | L4016 常數 23 | src/engine.cpp:4016 | 一致 | 盤點複核 | f[23] = sts[id].boundarySet.empty() ? 0 |
| 1041 | N4 shadow/cluster分支 | if (sts[id].boundarySet.empty()) { | src/engine.cpp:4018 | 一致 | 盤點複核 |  |
| 1042 | N4 shadow/cluster常數 | L4019 常數 11 | src/engine.cpp:4019 | 一致 | 盤點複核 | f[11] = -1.0; |
| 1043 | N4 shadow/cluster常數 | L4019 常數 1.0 | src/engine.cpp:4019 | 一致 | 盤點複核 | f[11] = -1.0; |
| 1044 | N4 shadow/cluster常數 | L4020 常數 24 | src/engine.cpp:4020 | 一致 | 盤點複核 | f[24] = H > 0 ? (double)W / H : 0; |
| 1045 | N4 shadow/cluster分支 | for (int cur : sts[id].boundarySet) { | src/engine.cpp:4024 | 一致 | 盤點複核 |  |
| 1046 | N4 shadow/cluster常數 | L4030 常數 11 | src/engine.cpp:4030 | 一致 | 盤點複核 | f[11] = (double)neigh.size() - 1.0; |
| 1047 | N4 shadow/cluster常數 | L4030 常數 1.0 | src/engine.cpp:4030 | 一致 | 盤點複核 | f[11] = (double)neigh.size() - 1.0; |
| 1048 | N4 shadow/cluster常數 | L4031 常數 24 | src/engine.cpp:4031 | 一致 | 盤點複核 | f[24] = (maxY > minY) |
| 1049 | N4 shadow/cluster分支 | for (int nid : neigh) { | src/engine.cpp:4033 | 一致 | 盤點複核 |  |
| 1050 | N4 shadow/cluster分支 | if (nid == id // nid < 0 // nid >= nSeg) continue; | src/engine.cpp:4034 | 一致 | 盤點複核 |  |
| 1051 | N4 shadow/cluster分支 | if (ni == 0) f[12] += 1; | src/engine.cpp:4036 | 一致 | 盤點複核 |  |
| 1052 | N4 shadow/cluster常數 | L4036 常數 12 | src/engine.cpp:4036 | 一致 | 盤點複核 | if (ni == 0) f[12] += 1; |
| 1053 | N4 shadow/cluster分支 | if (ni > 4) { f[16] += 1; if (ni > 9) { f[17] += 1; | src/engine.cpp:4037 | 一致 | 盤點複核 |  |
| 1054 | N4 shadow/cluster常數 | L4037 常數 16 | src/engine.cpp:4037 | 一致 | 盤點複核 | if (ni > 4) { f[16] += 1; if (ni > 9) { f[17] += 1; |
| 1055 | N4 shadow/cluster常數 | L4037 常數 9 | src/engine.cpp:4037 | 一致 | 盤點複核 | if (ni > 4) { f[16] += 1; if (ni > 9) { f[17] += 1; |
| 1056 | N4 shadow/cluster常數 | L4037 常數 17 | src/engine.cpp:4037 | 一致 | 盤點複核 | if (ni > 4) { f[16] += 1; if (ni > 9) { f[17] += 1; |
| 1057 | N4 shadow/cluster分支 | if (ni > 14) f[18] += 1; } } | src/engine.cpp:4038 | 一致 | 盤點複核 |  |
| 1058 | N4 shadow/cluster常數 | L4038 常數 14 | src/engine.cpp:4038 | 一致 | 盤點複核 | if (ni > 14) f[18] += 1; } } |
| 1059 | N4 shadow/cluster常數 | L4038 常數 18 | src/engine.cpp:4038 | 一致 | 盤點複核 | if (ni > 14) f[18] += 1; } } |
| 1060 | N4 shadow/cluster分支 | if (nt > 4) { f[13] += 1; if (nt > 9) { f[14] += 1; | src/engine.cpp:4039 | 一致 | 盤點複核 |  |
| 1061 | N4 shadow/cluster常數 | L4039 常數 13 | src/engine.cpp:4039 | 一致 | 盤點複核 | if (nt > 4) { f[13] += 1; if (nt > 9) { f[14] += 1; |
| 1062 | N4 shadow/cluster常數 | L4039 常數 9 | src/engine.cpp:4039 | 一致 | 盤點複核 | if (nt > 4) { f[13] += 1; if (nt > 9) { f[14] += 1; |
| 1063 | N4 shadow/cluster常數 | L4039 常數 14 | src/engine.cpp:4039 | 一致 | 盤點複核 | if (nt > 4) { f[13] += 1; if (nt > 9) { f[14] += 1; |
| 1064 | N4 shadow/cluster分支 | if (nt > 14) f[15] += 1; } } | src/engine.cpp:4040 | 一致 | 盤點複核 |  |
| 1065 | N4 shadow/cluster常數 | L4040 常數 14 | src/engine.cpp:4040 | 一致 | 盤點複核 | if (nt > 14) f[15] += 1; } } |
| 1066 | N4 shadow/cluster常數 | L4040 常數 15 | src/engine.cpp:4040 | 一致 | 盤點複核 | if (nt > 14) f[15] += 1; } } |
| 1067 | N4 shadow/cluster分支 | if (grayOf(nid) <= f[21]) f[20] += 1; else f[19] += 1; | src/engine.cpp:4041 | 一致 | 盤點複核 |  |
| 1068 | N4 shadow/cluster常數 | L4041 常數 21 | src/engine.cpp:4041 | 一致 | 盤點複核 | if (grayOf(nid) <= f[21]) f[20] += 1; else f[19] += 1; |
| 1069 | N4 shadow/cluster常數 | L4041 常數 20 | src/engine.cpp:4041 | 一致 | 盤點複核 | if (grayOf(nid) <= f[21]) f[20] += 1; else f[19] += 1; |
| 1070 | N4 shadow/cluster常數 | L4041 常數 19 | src/engine.cpp:4041 | 一致 | 盤點複核 | if (grayOf(nid) <= f[21]) f[20] += 1; else f[19] += 1; |
| 1071 | N4 shadow/cluster常數 | L4045 常數 30 | src/engine.cpp:4045 | 一致 | 盤點複核 | triggerProgress(30, 4, 4); |
| 1072 | N4 shadow/cluster分支 | for (int id = 0; id < nSeg; ++id) | src/engine.cpp:4048 | 一致 | 盤點複核 |  |
| 1073 | N4 shadow/cluster分支 | if (sts[id].total > 0 && isProbablyShadowing(feat[id].data())) { | src/engine.cpp:4049 | 一致 | 盤點複核 |  |
| 1074 | N4 shadow/cluster分支 | if (std::getenv("VEC_DEBUG_SEG")) { | src/engine.cpp:4052 | 一致 | 盤點複核 |  |
| 1075 | N4 shadow/cluster分支 | for (int id = 0; id < nSeg; ++id) | src/engine.cpp:4055 | 一致 | 盤點複核 |  |
| 1076 | N4 shadow/cluster分支 | if (!flagged[id] && sts[id].total > 0) | src/engine.cpp:4056 | 一致 | 盤點複核 |  |
| 1077 | N4 shadow/cluster常數 | L4063 常數 23 | src/engine.cpp:4063 | 一致 | 盤點複核 | feat[id][23], feat[id][5], feat[id][22]); |
| 1078 | N4 shadow/cluster常數 | L4063 常數 5 | src/engine.cpp:4063 | 一致 | 盤點複核 | feat[id][23], feat[id][5], feat[id][22]); |
| 1079 | N4 shadow/cluster常數 | L4063 常數 22 | src/engine.cpp:4063 | 一致 | 盤點複核 | feat[id][23], feat[id][5], feat[id][22]); |
| 1080 | N4 shadow/cluster常數 | L4065 常數 31 | src/engine.cpp:4065 | 一致 | 盤點複核 | triggerProgress(31, 4, 0); |
| 1081 | N4 shadow/cluster常數 | L4066 常數 31 | src/engine.cpp:4066 | 一致 | 盤點複核 | triggerProgress(31, 4, 1); |
| 1082 | N4 shadow/cluster分支 | if (!nFlagged) return; | src/engine.cpp:4067 | 一致 | 盤點複核 |  |
| 1083 | N4 shadow/cluster常數 | L4068 常數 32 | src/engine.cpp:4068 | 一致 | 盤點複核 | // split：rebuild(32,24鄰,skipRenumber) 後算 beforeCost |
| 1084 | N4 shadow/cluster常數 | L4069 常數 32 | src/engine.cpp:4069 | 一致 | 盤點複核 | triggerProgress(32, 4, 0); |
| 1085 | N4 shadow/cluster常數 | L4071 常數 120 | src/engine.cpp:4071 | 一致 | 盤點複核 | // pixelCost 鄰居集合隨 connected24（rebuild 寫入 segm+120）： |
| 1086 | N4 shadow/cluster常數 | L4072 常數 24 | src/engine.cpp:4072 | 一致 | 盤點複核 | // beforeCost 的 cache 在 24 鄰 rebuild 後填、afterCost 在 |
| 1087 | N4 shadow/cluster常數 | L4073 常數 8 | src/engine.cpp:4073 | 一致 | 盤點複核 | // initialize 的 8 鄰 rebuild 後算（boundary-cost §1.3）。 |
| 1088 | N4 shadow/cluster常數 | L4073 常數 1.3 | src/engine.cpp:4073 | 證據不足 | 盤點複核 | // initialize 的 8 鄰 rebuild 後算（boundary-cost §1.3）。 |
| 1089 | N4 shadow/cluster常數 | L4076 常數 9 | src/engine.cpp:4076 | 一致 | 盤點複核 | int ids[9]; int nIds = 0; |
| 1090 | N4 shadow/cluster分支 | if (sid < 0 // sid >= (int)sm.segs.size()) return; | src/engine.cpp:4078 | 一致 | 盤點複核 |  |
| 1091 | N4 shadow/cluster分支 | for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:4079 | 一致 | 盤點複核 |  |
| 1092 | N4 shadow/cluster分支 | if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:4080 | 一致 | 盤點複核 |  |
| 1093 | N4 shadow/cluster常數 | L4080 常數 9 | src/engine.cpp:4080 | 一致 | 盤點複核 | if (nIds < 9) ids[nIds++] = sid; |
| 1094 | N4 shadow/cluster分支 | for (int d = 0; d < 8; ++d) { | src/engine.cpp:4083 | 一致 | 盤點複核 |  |
| 1095 | N4 shadow/cluster常數 | L4083 常數 8 | src/engine.cpp:4083 | 一致 | 盤點複核 | for (int d = 0; d < 8; ++d) { |
| 1096 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:4085 | 一致 | 盤點複核 |  |
| 1097 | N4 shadow/cluster分支 | if (connected24) | src/engine.cpp:4088 | 一致 | 盤點複核 |  |
| 1098 | N4 shadow/cluster分支 | for (int dy = -2; dy <= 2; ++dy) | src/engine.cpp:4089 | 一致 | 盤點複核 |  |
| 1099 | N4 shadow/cluster分支 | for (int dx = -2; dx <= 2; ++dx) { | src/engine.cpp:4090 | 一致 | 盤點複核 |  |
| 1100 | N4 shadow/cluster分支 | if (std::max(std::abs(dx), std::abs(dy)) != 2) continue; | src/engine.cpp:4091 | 一致 | 盤點複核 |  |
| 1101 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:4093 | 一致 | 盤點複核 |  |
| 1102 | N4 shadow/cluster分支 | if (!nIds) return 1e100; | src/engine.cpp:4096 | 一致 | 盤點複核 |  |
| 1103 | N4 shadow/cluster分支 | for (int j = 0; j < nIds; ++j) { | src/engine.cpp:4098 | 一致 | 盤點複核 |  |
| 1104 | N4 shadow/cluster常數 | L4106 常數 0.0 | src/engine.cpp:4106 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) |
| 1105 | N4 shadow/cluster常數 | L4107 常數 0.0 | src/engine.cpp:4107 | 證據不足 | 盤點複核 | + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps  |
| 1106 | N4 shadow/cluster常數 | L4115 常數 35 | src/engine.cpp:4115 | 一致 | 盤點複核 | triggerProgress(35, 4, 0); |
| 1107 | N4 shadow/cluster分支 | for (int id = 0; id < nSeg; ++id) { | src/engine.cpp:4116 | 一致 | 盤點複核 |  |
| 1108 | N4 shadow/cluster分支 | if (!flagged[id]) continue; | src/engine.cpp:4117 | 一致 | 盤點複核 |  |
| 1109 | N4 shadow/cluster分支 | if (sts24[id].interior > 0) { | src/engine.cpp:4121 | 一致 | 盤點複核 |  |
| 1110 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:4122 | 一致 | 盤點複核 |  |
| 1111 | N4 shadow/cluster常數 | L4124 常數 0.0 | src/engine.cpp:4124 | 證據不足 | 盤點複核 | interiorCost += std::max(0.0, sts24[id].intQ[ch] - |
| 1112 | N4 shadow/cluster分支 | for (int cur : sts24[id].boundarySet) { | src/engine.cpp:4131 | 一致 | 盤點複核 |  |
| 1113 | N4 shadow/cluster分支 | if (sm.id[cur] != id) wk.boundary.push_back(cur); | src/engine.cpp:4133 | 一致 | 盤點複核 |  |
| 1114 | N4 shadow/cluster常數 | L4137 常數 35 | src/engine.cpp:4137 | 一致 | 盤點複核 | triggerProgress(35, 4, 1); |
| 1115 | N4 shadow/cluster常數 | L4138 常數 35 | src/engine.cpp:4138 | 一致 | 盤點複核 | triggerProgress(35, 4, 2); |
| 1116 | N4 shadow/cluster常數 | L4139 常數 35 | src/engine.cpp:4139 | 一致 | 盤點複核 | triggerProgress(35, 4, 3); |
| 1117 | N4 shadow/cluster分支 | for (auto& wk : works) { | src/engine.cpp:4142 | 一致 | 盤點複核 |  |
| 1118 | N4 shadow/cluster分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:4147 | 一致 | 盤點複核 |  |
| 1119 | N4 shadow/cluster分支 | if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:4149 | 一致 | 盤點複核 |  |
| 1120 | N4 shadow/cluster分支 | if (nid < 0 // nid >= nSeg // flagged[nid]) continue; | src/engine.cpp:4152 | 一致 | 盤點複核 |  |
| 1121 | N4 shadow/cluster分支 | if (cost < best) { best = cost; outSeg = nid; } | src/engine.cpp:4155 | 一致 | 盤點複核 |  |
| 1122 | N4 shadow/cluster分支 | for (size_t k = 0; k < wk.own.size(); ++k) { | src/engine.cpp:4161 | 一致 | 盤點複核 |  |
| 1123 | N4 shadow/cluster分支 | while (remaining > 0 && !pq.empty()) { | src/engine.cpp:4166 | 一致 | 盤點複核 |  |
| 1124 | N4 shadow/cluster分支 | if (sm.id[cur] != wk.seg) continue; // 已改屬 | src/engine.cpp:4168 | 一致 | 盤點複核 |  |
| 1125 | N4 shadow/cluster分支 | if (now != cost) { pq.emplace(now, order, cur); continue; } | src/engine.cpp:4170 | 一致 | 盤點複核 |  |
| 1126 | N4 shadow/cluster常數 | L4175 常數 35 | src/engine.cpp:4175 | 一致 | 盤點複核 | triggerProgress(35, 4, 4); |
| 1127 | N4 shadow/cluster常數 | L4176 常數 36 | src/engine.cpp:4176 | 一致 | 盤點複核 | // 試算：備份改屬圖 → renumber+initialize(36) → afterCost → 還原 |
| 1128 | N4 shadow/cluster常數 | L4180 常數 36 | src/engine.cpp:4180 | 一致 | 盤點複核 | triggerProgress(36, 4, 0); |
| 1129 | N4 shadow/cluster常數 | L4182 常數 42 | src/engine.cpp:4182 | 一致 | 盤點複核 | triggerProgress(42, 4, 0); |
| 1130 | N4 shadow/cluster分支 | for (auto& wk : works) { | src/engine.cpp:4183 | 一致 | 盤點複核 |  |
| 1131 | N4 shadow/cluster分支 | for (int cur : wk.own) wk.after += pixelCost(cur, false); | src/engine.cpp:4185 | 一致 | 盤點複核 |  |
| 1132 | N4 shadow/cluster分支 | for (int cur : wk.boundary) wk.after += pixelCost(cur, false); | src/engine.cpp:4186 | 一致 | 盤點複核 |  |
| 1133 | N4 shadow/cluster常數 | L4188 常數 42 | src/engine.cpp:4188 | 一致 | 盤點複核 | triggerProgress(42, 4, 1); |
| 1134 | N4 shadow/cluster分支 | for (auto& wk : works) { | src/engine.cpp:4191 | 一致 | 盤點複核 |  |
| 1135 | N4 shadow/cluster常數 | L4194 常數 33 | src/engine.cpp:4194 | 一致 | 盤點複核 | f[33] = wk.before; f[34] = wk.after; |
| 1136 | N4 shadow/cluster常數 | L4194 常數 34 | src/engine.cpp:4194 | 一致 | 盤點複核 | f[33] = wk.before; f[34] = wk.after; |
| 1137 | N4 shadow/cluster常數 | L4195 常數 35 | src/engine.cpp:4195 | 一致 | 盤點複核 | f[35] = count > 0 ? wk.before / count : 0; |
| 1138 | N4 shadow/cluster常數 | L4196 常數 36 | src/engine.cpp:4196 | 一致 | 盤點複核 | f[36] = count > 0 ? wk.after / count : 0; |
| 1139 | N4 shadow/cluster常數 | L4197 常數 37 | src/engine.cpp:4197 | 一致 | 盤點複核 | f[37] = wk.after - wk.before; |
| 1140 | N4 shadow/cluster常數 | L4198 常數 38 | src/engine.cpp:4198 | 一致 | 盤點複核 | f[38] = count > 0 ? f[37] / count : 0; |
| 1141 | N4 shadow/cluster常數 | L4198 常數 37 | src/engine.cpp:4198 | 一致 | 盤點複核 | f[38] = count > 0 ? f[37] / count : 0; |
| 1142 | N4 shadow/cluster分支 | if (std::getenv("VEC_DEBUG_SEG")) | src/engine.cpp:4200 | 一致 | 盤點複核 |  |
| 1143 | N4 shadow/cluster常數 | L4205 常數 28 | src/engine.cpp:4205 | 一致 | 盤點複核 | wk.after, f[28], f[35], f[37], f[39], (int)keep); |
| 1144 | N4 shadow/cluster常數 | L4205 常數 35 | src/engine.cpp:4205 | 一致 | 盤點複核 | wk.after, f[28], f[35], f[37], f[39], (int)keep); |
| 1145 | N4 shadow/cluster常數 | L4205 常數 37 | src/engine.cpp:4205 | 一致 | 盤點複核 | wk.after, f[28], f[35], f[37], f[39], (int)keep); |
| 1146 | N4 shadow/cluster常數 | L4205 常數 39 | src/engine.cpp:4205 | 一致 | 盤點複核 | wk.after, f[28], f[35], f[37], f[39], (int)keep); |
| 1147 | N4 shadow/cluster分支 | if (!keep) | src/engine.cpp:4206 | 一致 | 盤點複核 |  |
| 1148 | N4 shadow/cluster分支 | for (int cur : wk.own) sm.id[cur] = wk.seg; | src/engine.cpp:4207 | 一致 | 盤點複核 |  |
| 1149 | N4 shadow/cluster常數 | L4209 常數 42 | src/engine.cpp:4209 | 一致 | 盤點複核 | triggerProgress(42, 4, 2); |
| 1150 | N4 shadow/cluster常數 | L4211 常數 43 | src/engine.cpp:4211 | 一致 | 盤點複核 | triggerProgress(43, 4, 0); |
| 1151 | N4 shadow/cluster函式 | presetParams | src/engine.cpp:4217 | 一致 | 盤點複核 | EngineParams presetParams(int type, int detail) { |
| 1152 | N4 shadow/cluster常數 | L4225 常數 50 | src/engine.cpp:4225 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1153 | N4 shadow/cluster常數 | L4225 常數 0.0001 | src/engine.cpp:4225 | 證據不足 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1154 | N4 shadow/cluster常數 | L4225 常數 1.0 | src/engine.cpp:4225 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1155 | N4 shadow/cluster常數 | L4225 常數 20 | src/engine.cpp:4225 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1156 | N4 shadow/cluster常數 | L4225 常數 20 | src/engine.cpp:4225 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1157 | N4 shadow/cluster常數 | L4225 常數 20 | src/engine.cpp:4225 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1158 | N4 shadow/cluster常數 | L4225 常數 5 | src/engine.cpp:4225 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1159 | N4 shadow/cluster常數 | L4225 常數 0.5 | src/engine.cpp:4225 | 一致 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1160 | N4 shadow/cluster常數 | L4225 常數 0.1 | src/engine.cpp:4225 | 證據不足 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1161 | N4 shadow/cluster常數 | L4225 常數 0.2 | src/engine.cpp:4225 | 證據不足 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1162 | N4 shadow/cluster常數 | L4225 常數 1.2 | src/engine.cpp:4225 | 證據不足 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1163 | N4 shadow/cluster常數 | L4225 常數 0.7 | src/engine.cpp:4225 | 證據不足 | 盤點複核 | {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{ |
| 1164 | N4 shadow/cluster常數 | L4226 常數 50 | src/engine.cpp:4226 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1165 | N4 shadow/cluster常數 | L4226 常數 0.0001 | src/engine.cpp:4226 | 證據不足 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1166 | N4 shadow/cluster常數 | L4226 常數 0.5 | src/engine.cpp:4226 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1167 | N4 shadow/cluster常數 | L4226 常數 10 | src/engine.cpp:4226 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1168 | N4 shadow/cluster常數 | L4226 常數 10 | src/engine.cpp:4226 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1169 | N4 shadow/cluster常數 | L4226 常數 20 | src/engine.cpp:4226 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1170 | N4 shadow/cluster常數 | L4226 常數 5 | src/engine.cpp:4226 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1171 | N4 shadow/cluster常數 | L4226 常數 0.5 | src/engine.cpp:4226 | 一致 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1172 | N4 shadow/cluster常數 | L4226 常數 0.1 | src/engine.cpp:4226 | 證據不足 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1173 | N4 shadow/cluster常數 | L4226 常數 0.2 | src/engine.cpp:4226 | 證據不足 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1174 | N4 shadow/cluster常數 | L4226 常數 1.2 | src/engine.cpp:4226 | 證據不足 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1175 | N4 shadow/cluster常數 | L4226 常數 0.6 | src/engine.cpp:4226 | 證據不足 | 盤點複核 | {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1176 | N4 shadow/cluster常數 | L4227 常數 50 | src/engine.cpp:4227 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1177 | N4 shadow/cluster常數 | L4227 常數 0.0001 | src/engine.cpp:4227 | 證據不足 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1178 | N4 shadow/cluster常數 | L4227 常數 0.1 | src/engine.cpp:4227 | 證據不足 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1179 | N4 shadow/cluster常數 | L4227 常數 10 | src/engine.cpp:4227 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1180 | N4 shadow/cluster常數 | L4227 常數 10 | src/engine.cpp:4227 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1181 | N4 shadow/cluster常數 | L4227 常數 20 | src/engine.cpp:4227 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1182 | N4 shadow/cluster常數 | L4227 常數 5 | src/engine.cpp:4227 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1183 | N4 shadow/cluster常數 | L4227 常數 0.5 | src/engine.cpp:4227 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1184 | N4 shadow/cluster常數 | L4227 常數 0.1 | src/engine.cpp:4227 | 證據不足 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1185 | N4 shadow/cluster常數 | L4227 常數 0.2 | src/engine.cpp:4227 | 證據不足 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1186 | N4 shadow/cluster常數 | L4227 常數 1.2 | src/engine.cpp:4227 | 證據不足 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1187 | N4 shadow/cluster常數 | L4227 常數 0.5 | src/engine.cpp:4227 | 一致 | 盤點複核 | {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0 |
| 1188 | N4 shadow/cluster常數 | L4228 常數 50 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1189 | N4 shadow/cluster常數 | L4228 常數 0.0001 | src/engine.cpp:4228 | 證據不足 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1190 | N4 shadow/cluster常數 | L4228 常數 1.0 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1191 | N4 shadow/cluster常數 | L4228 常數 5 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1192 | N4 shadow/cluster常數 | L4228 常數 5 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1193 | N4 shadow/cluster常數 | L4228 常數 5 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1194 | N4 shadow/cluster常數 | L4228 常數 5 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1195 | N4 shadow/cluster常數 | L4228 常數 0.5 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1196 | N4 shadow/cluster常數 | L4228 常數 0.5 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1197 | N4 shadow/cluster常數 | L4228 常數 0.4 | src/engine.cpp:4228 | 證據不足 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1198 | N4 shadow/cluster常數 | L4228 常數 1.0 | src/engine.cpp:4228 | 一致 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1199 | N4 shadow/cluster常數 | L4228 常數 0.2 | src/engine.cpp:4228 | 證據不足 | 盤點複核 | {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1, |
| 1200 | N4 shadow/cluster常數 | L4229 常數 50 | src/engine.cpp:4229 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1201 | N4 shadow/cluster常數 | L4229 常數 0.0001 | src/engine.cpp:4229 | 證據不足 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1202 | N4 shadow/cluster常數 | L4229 常數 0.5 | src/engine.cpp:4229 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1203 | N4 shadow/cluster常數 | L4229 常數 5 | src/engine.cpp:4229 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1204 | N4 shadow/cluster常數 | L4229 常數 0.5 | src/engine.cpp:4229 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1205 | N4 shadow/cluster常數 | L4229 常數 0.5 | src/engine.cpp:4229 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1206 | N4 shadow/cluster常數 | L4229 常數 0.4 | src/engine.cpp:4229 | 證據不足 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1207 | N4 shadow/cluster常數 | L4229 常數 1.0 | src/engine.cpp:4229 | 一致 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1208 | N4 shadow/cluster常數 | L4229 常數 0.2 | src/engine.cpp:4229 | 證據不足 | 盤點複核 | {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0 |
| 1209 | N4 shadow/cluster常數 | L4230 常數 5 | src/engine.cpp:4230 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1210 | N4 shadow/cluster常數 | L4230 常數 50 | src/engine.cpp:4230 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1211 | N4 shadow/cluster常數 | L4230 常數 0.0001 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1212 | N4 shadow/cluster常數 | L4230 常數 0.1 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1213 | N4 shadow/cluster常數 | L4230 常數 0.1 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1214 | N4 shadow/cluster常數 | L4230 常數 0.02 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1215 | N4 shadow/cluster常數 | L4230 常數 0.9 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1216 | N4 shadow/cluster常數 | L4230 常數 0.5 | src/engine.cpp:4230 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1217 | N4 shadow/cluster常數 | L4230 常數 0.1 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1218 | N4 shadow/cluster常數 | L4230 常數 0.01 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1219 | N4 shadow/cluster常數 | L4230 常數 0.4 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1220 | N4 shadow/cluster常數 | L4230 常數 0.5 | src/engine.cpp:4230 | 一致 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1221 | N4 shadow/cluster常數 | L4230 常數 0.2 | src/engine.cpp:4230 | 證據不足 | 盤點複核 | {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1 |
| 1222 | N4 shadow/cluster常數 | L4231 常數 6 | src/engine.cpp:4231 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1223 | N4 shadow/cluster常數 | L4231 常數 100 | src/engine.cpp:4231 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1224 | N4 shadow/cluster常數 | L4231 常數 0.001 | src/engine.cpp:4231 | 證據不足 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1225 | N4 shadow/cluster常數 | L4231 常數 10.0 | src/engine.cpp:4231 | 證據不足 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1226 | N4 shadow/cluster常數 | L4231 常數 5 | src/engine.cpp:4231 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1227 | N4 shadow/cluster常數 | L4231 常數 0.5 | src/engine.cpp:4231 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1228 | N4 shadow/cluster常數 | L4231 常數 0.5 | src/engine.cpp:4231 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1229 | N4 shadow/cluster常數 | L4231 常數 0.5 | src/engine.cpp:4231 | 一致 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1230 | N4 shadow/cluster常數 | L4231 常數 0.2 | src/engine.cpp:4231 | 證據不足 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1231 | N4 shadow/cluster常數 | L4231 常數 1.2 | src/engine.cpp:4231 | 證據不足 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1232 | N4 shadow/cluster常數 | L4231 常數 10.0 | src/engine.cpp:4231 | 證據不足 | 盤點複核 | {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{ |
| 1233 | N4 shadow/cluster常數 | L4232 常數 7 | src/engine.cpp:4232 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1234 | N4 shadow/cluster常數 | L4232 常數 75 | src/engine.cpp:4232 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1235 | N4 shadow/cluster常數 | L4232 常數 0.001 | src/engine.cpp:4232 | 證據不足 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1236 | N4 shadow/cluster常數 | L4232 常數 1.0 | src/engine.cpp:4232 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1237 | N4 shadow/cluster常數 | L4232 常數 0.5 | src/engine.cpp:4232 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1238 | N4 shadow/cluster常數 | L4232 常數 0.5 | src/engine.cpp:4232 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1239 | N4 shadow/cluster常數 | L4232 常數 0.5 | src/engine.cpp:4232 | 一致 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1240 | N4 shadow/cluster常數 | L4232 常數 0.2 | src/engine.cpp:4232 | 證據不足 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1241 | N4 shadow/cluster常數 | L4232 常數 1.2 | src/engine.cpp:4232 | 證據不足 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1242 | N4 shadow/cluster常數 | L4232 常數 3.0 | src/engine.cpp:4232 | 證據不足 | 盤點複核 | {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0 |
| 1243 | N4 shadow/cluster常數 | L4233 常數 8 | src/engine.cpp:4233 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1244 | N4 shadow/cluster常數 | L4233 常數 50 | src/engine.cpp:4233 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1245 | N4 shadow/cluster常數 | L4233 常數 0.001 | src/engine.cpp:4233 | 證據不足 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1246 | N4 shadow/cluster常數 | L4233 常數 0.1 | src/engine.cpp:4233 | 證據不足 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1247 | N4 shadow/cluster常數 | L4233 常數 7 | src/engine.cpp:4233 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1248 | N4 shadow/cluster常數 | L4233 常數 0.5 | src/engine.cpp:4233 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1249 | N4 shadow/cluster常數 | L4233 常數 0.5 | src/engine.cpp:4233 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1250 | N4 shadow/cluster常數 | L4233 常數 0.5 | src/engine.cpp:4233 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1251 | N4 shadow/cluster常數 | L4233 常數 0.2 | src/engine.cpp:4233 | 證據不足 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1252 | N4 shadow/cluster常數 | L4233 常數 1.2 | src/engine.cpp:4233 | 證據不足 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1253 | N4 shadow/cluster常數 | L4233 常數 0.5 | src/engine.cpp:4233 | 一致 | 盤點複核 | {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1 |
| 1254 | N4 shadow/cluster常數 | L4240 常數 0.15 | src/engine.cpp:4240 | 證據不足 | 盤點複核 | ep.costPerColor = 0.15; ep.segIterations = r.segIter; |
| 1255 | N4 shadow/cluster分支 | for (int i = 0; i < 3; ++i) { | src/engine.cpp:4242 | 一致 | 盤點複核 |  |
| 1256 | N4 shadow/cluster常數 | L4253 常數 0.4 | src/engine.cpp:4253 | 證據不足 | 盤點複核 | ep.riseFraction = 0.4; |
| 1257 | N4 shadow/cluster常數 | L4254 常數 10 | src/engine.cpp:4254 | 一致 | 盤點複核 | ep.bezierMaxIterations = type == 2 ? 10 : 20;      // 證據確定 |
| 1258 | N4 shadow/cluster常數 | L4254 常數 20 | src/engine.cpp:4254 | 一致 | 盤點複核 | ep.bezierMaxIterations = type == 2 ? 10 : 20;      // 證據確定 |
| 1259 | N4 shadow/cluster常數 | L4255 常數 8 | src/engine.cpp:4255 | 一致 | 盤點複核 | ep.bezierStatInitial = type == 2 ? 1e-4 : 1e-8;    // 證據確定 |
| 1260 | N4 shadow/cluster常數 | L4256 常數 0.001 | src/engine.cpp:4256 | 證據不足 | 盤點複核 | ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定 |
| 1261 | N4 shadow/cluster常數 | L4256 常數 0.0001 | src/engine.cpp:4256 | 證據不足 | 盤點複核 | ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定 |
| 1262 | N4 shadow/cluster常數 | L4258 常數 10 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1263 | N4 shadow/cluster常數 | L4258 常數 100 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1264 | N4 shadow/cluster常數 | L4258 常數 100 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1265 | N4 shadow/cluster常數 | L4258 常數 5 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1266 | N4 shadow/cluster常數 | L4258 常數 25 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1267 | N4 shadow/cluster常數 | L4258 常數 25 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1268 | N4 shadow/cluster常數 | L4258 常數 5 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1269 | N4 shadow/cluster常數 | L4258 常數 5 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1270 | N4 shadow/cluster常數 | L4258 常數 5 | src/engine.cpp:4258 | 一致 | 盤點複核 | static const int cgRestartT[3][3] = {{10,100,100},{5,25,25}, |
| 1271 | N4 shadow/cluster常數 | L4259 常數 30 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1272 | N4 shadow/cluster常數 | L4259 常數 200 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1273 | N4 shadow/cluster常數 | L4259 常數 500 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1274 | N4 shadow/cluster常數 | L4259 常數 30 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1275 | N4 shadow/cluster常數 | L4259 常數 225 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1276 | N4 shadow/cluster常數 | L4259 常數 300 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1277 | N4 shadow/cluster常數 | L4259 常數 200 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1278 | N4 shadow/cluster常數 | L4259 常數 200 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1279 | N4 shadow/cluster常數 | L4259 常數 200 | src/engine.cpp:4259 | 一致 | 盤點複核 | static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,30 |
| 1280 | N4 shadow/cluster分支 | for (int i = 0; i < 3; ++i) { | src/engine.cpp:4260 | 一致 | 盤點複核 |  |
| 1281 | N4 shadow/cluster常數 | L4261 常數 5 | src/engine.cpp:4261 | 一致 | 盤點複核 | ep.cgLineType[i] = type == 1 ? 5 : 0; |
| 1282 | N4 shadow/cluster常數 | L4264 常數 10 | src/engine.cpp:4264 | 一致 | 盤點複核 | ep.cgMinIter[i] = i == 0 ? 10 : i == 1 ? 50 : 20; |
| 1283 | N4 shadow/cluster常數 | L4264 常數 50 | src/engine.cpp:4264 | 一致 | 盤點複核 | ep.cgMinIter[i] = i == 0 ? 10 : i == 1 ? 50 : 20; |
| 1284 | N4 shadow/cluster常數 | L4264 常數 20 | src/engine.cpp:4264 | 一致 | 盤點複核 | ep.cgMinIter[i] = i == 0 ? 10 : i == 1 ? 50 : 20; |
| 1285 | N4 shadow/cluster常數 | L4265 常數 5 | src/engine.cpp:4265 | 一致 | 盤點複核 | ep.cgKnockOut[i] = (type == 2 && i == 0) ? 5 : 10; |
| 1286 | N4 shadow/cluster常數 | L4265 常數 10 | src/engine.cpp:4265 | 一致 | 盤點複核 | ep.cgKnockOut[i] = (type == 2 && i == 0) ? 5 : 10; |
| 1287 | N4 shadow/cluster常數 | L4266 常數 5 | src/engine.cpp:4266 | 一致 | 盤點複核 | ep.cgRelTol[i] = (type == 1 && i == 2) ? 2e-5 : 1e-5; |
| 1288 | N4 shadow/cluster常數 | L4266 常數 5 | src/engine.cpp:4266 | 一致 | 盤點複核 | ep.cgRelTol[i] = (type == 1 && i == 2) ? 2e-5 : 1e-5; |
| 1289 | N4 shadow/cluster常數 | L4267 常數 0.01 | src/engine.cpp:4267 | 證據不足 | 盤點複核 | ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5; |
| 1290 | N4 shadow/cluster常數 | L4267 常數 5 | src/engine.cpp:4267 | 一致 | 盤點複核 | ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5; |
| 1291 | N4 shadow/cluster常數 | L4269 常數 6 | src/engine.cpp:4269 | 一致 | 盤點複核 | ep.cgMinEps = type == 2 ? 1e-4 : 1e-6; |
| 1292 | N4 shadow/cluster常數 | L4270 常數 26 | src/engine.cpp:4270 | 一致 | 盤點複核 | // audit2 參數（presets.md 明文）：hist bins/26 連通全 1、 |
| 1293 | N4 shadow/cluster常數 | L4271 常數 5 | src/engine.cpp:4271 | 一致 | 盤點複核 | // size penalty weight 全 0/power 全 1、renum 週期 logo_aa 5 其餘 1 |
| 1294 | N4 shadow/cluster常數 | L4277 常數 5 | src/engine.cpp:4277 | 一致 | 盤點複核 | ep.numIterBtwnRenum = type == 1 ? 5 : 1; |
| 1295 | N4 shadow/cluster常數 | L4279 常數 0.1 | src/engine.cpp:4279 | 證據不足 | 盤點複核 | ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0. |
| 1296 | N4 shadow/cluster常數 | L4279 常數 0.01 | src/engine.cpp:4279 | 證據不足 | 盤點複核 | ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0. |
| 1297 | N4 shadow/cluster分支 | for (int i = 0; i < 3; ++i) { | src/engine.cpp:4280 | 一致 | 盤點複核 |  |
| 1298 | N4 shadow/cluster常數 | L4290 常數 255.0 | src/engine.cpp:4290 | 一致 | 盤點複核 | // (int)((double)ch * (a/255.0)) 截斷、alpha 不變；分類/palette/ |
| 1299 | N4 shadow/cluster常數 | L4293 常數 255 | src/engine.cpp:4293 | 一致 | 盤點複核 | // 主因（白透明 (255,255,255,0) 在原版為 (0,0,0,0)，與黑不透明 |
| 1300 | N4 shadow/cluster常數 | L4293 常數 255 | src/engine.cpp:4293 | 一致 | 盤點複核 | // 主因（白透明 (255,255,255,0) 在原版為 (0,0,0,0)，與黑不透明 |
| 1301 | N4 shadow/cluster常數 | L4293 常數 255 | src/engine.cpp:4293 | 一致 | 盤點複核 | // 主因（白透明 (255,255,255,0) 在原版為 (0,0,0,0)，與黑不透明 |
| 1302 | N4 shadow/cluster函式 | premultiplyImage | src/engine.cpp:4295 | 一致 | 盤點複核 | Image premultiplyImage(const Image& img) { |
| 1303 | N4 shadow/cluster分支 | for (auto& c : out.pixels) { | src/engine.cpp:4297 | 一致 | 盤點複核 |  |
| 1304 | N4 shadow/cluster常數 | L4298 常數 255.0 | src/engine.cpp:4298 | 一致 | 盤點複核 | double a = c.a / 255.0; |
| 1305 | N4 shadow/cluster常數 | L4308 常數 255 | src/engine.cpp:4308 | 一致 | 盤點複核 | // (int)(float)(v*255.0f + 0.5f)；alpha 通道同式合成（bg 不透明 |
| 1306 | N4 shadow/cluster常數 | L4309 常數 255 | src/engine.cpp:4309 | 一致 | 盤點複核 | // 時為 255）。mode 1=白底、2=自訂底（產品對應既有）。 |
| 1307 | N4 shadow/cluster函式 | coreWorkImage | src/engine.cpp:4310 | 一致 | 盤點複核 | Image coreWorkImage(const Image& img, const Settings& st) { |
| 1308 | N4 shadow/cluster分支 | if (st.flattenMode == 1 // st.flattenMode == 2) { | src/engine.cpp:4312 | 一致 | 盤點複核 |  |
| 1309 | N4 shadow/cluster常數 | L4313 常數 255 | src/engine.cpp:4313 | 一致 | 盤點複核 | Color bg = st.flattenMode == 1 ? Color{255, 255, 255, 255} |
| 1310 | N4 shadow/cluster常數 | L4313 常數 255 | src/engine.cpp:4313 | 一致 | 盤點複核 | Color bg = st.flattenMode == 1 ? Color{255, 255, 255, 255} |
| 1311 | N4 shadow/cluster常數 | L4313 常數 255 | src/engine.cpp:4313 | 一致 | 盤點複核 | Color bg = st.flattenMode == 1 ? Color{255, 255, 255, 255} |
| 1312 | N4 shadow/cluster常數 | L4313 常數 255 | src/engine.cpp:4313 | 一致 | 盤點複核 | Color bg = st.flattenMode == 1 ? Color{255, 255, 255, 255} |
| 1313 | N4 shadow/cluster分支 | for (auto& c : work.pixels) { | src/engine.cpp:4317 | 一致 | 盤點複核 |  |
| 1314 | N4 shadow/cluster常數 | L4322 常數 255 | src/engine.cpp:4322 | 一致 | 盤點複核 | int n = (int)(float)(v * 255.0f + 0.5f); |
| 1315 | N4 shadow/cluster常數 | L4323 常數 255 | src/engine.cpp:4323 | 一致 | 盤點複核 | return (uint8_t)std::max(0, std::min(255, n)); |
| 1316 | N4 shadow/cluster常數 | L4334 常數 1348 | src/engine.cpp:4334 | 一致 | 盤點複核 | // （CoreEngine+1348）全偽 C 僅註冊、無消費者，Preprocessor |
| 1317 | N4 shadow/cluster常數 | L4342 常數 0.11 | src/engine.cpp:4342 | 證據不足 | 盤點複核 | // isStrongEdge 亮度 0.11/0.59/0.30、6 像素剖面、d[2] 最大且 >0.1（嚴格） |
| 1318 | N4 shadow/cluster常數 | L4342 常數 0.59 | src/engine.cpp:4342 | 證據不足 | 盤點複核 | // isStrongEdge 亮度 0.11/0.59/0.30、6 像素剖面、d[2] 最大且 >0.1（嚴格） |
| 1319 | N4 shadow/cluster常數 | L4342 常數 0.30 | src/engine.cpp:4342 | 證據不足 | 盤點複核 | // isStrongEdge 亮度 0.11/0.59/0.30、6 像素剖面、d[2] 最大且 >0.1（嚴格） |
| 1320 | N4 shadow/cluster常數 | L4342 常數 6 | src/engine.cpp:4342 | 一致 | 盤點複核 | // isStrongEdge 亮度 0.11/0.59/0.30、6 像素剖面、d[2] 最大且 >0.1（嚴格） |
| 1321 | N4 shadow/cluster常數 | L4342 常數 0.1 | src/engine.cpp:4342 | 證據不足 | 盤點複核 | // isStrongEdge 亮度 0.11/0.59/0.30、6 像素剖面、d[2] 最大且 >0.1（嚴格） |
| 1322 | N4 shadow/cluster常數 | L4344 常數 255 | src/engine.cpp:4344 | 一致 | 盤點複核 | // 峰色未除 255 照抄（疑似原版 bug，閾值已適應此尺度） |
| 1323 | N4 shadow/cluster常數 | L4346 常數 136 | src/engine.cpp:4346 | 一致 | 盤點複核 | // audit4 C#136/#137：quality 與 ext 葉分支依 dll.c L11867 全樹還原。 |
| 1324 | N4 shadow/cluster常數 | L4346 常數 137 | src/engine.cpp:4346 | 一致 | 盤點複核 | // audit4 C#136/#137：quality 與 ext 葉分支依 dll.c L11867 全樹還原。 |
| 1325 | N4 shadow/cluster函式 | classifyImageEx | src/engine.cpp:4347 | 一致 | 盤點複核 | Classification classifyImageEx(const Image& imgIn, const std |
| 1326 | N4 shadow/cluster常數 | L4354 常數 107 | src/engine.cpp:4354 | 一致 | 盤點複核 | // {Logo,2} 不變，僅防越界（audit3 C#107/#6 純bug防護）。 |
| 1327 | N4 shadow/cluster常數 | L4354 常數 6 | src/engine.cpp:4354 | 一致 | 盤點複核 | // {Logo,2} 不變，僅防越界（audit3 C#107/#6 純bug防護）。 |
| 1328 | N4 shadow/cluster分支 | if (W <= 0 // H <= 0) return {ImageType::Logo, 2}; | src/engine.cpp:4355 | 一致 | 盤點複核 |  |
| 1329 | N4 shadow/cluster分支 | if ((long long)img.pixels.size() < N) return {ImageType::Logo, 2}; | src/engine.cpp:4357 | 一致 | 盤點複核 |  |
| 1330 | N4 shadow/cluster分支 | if (x < 0) x = W > 1 ? 1 : 0; else if (x >= W) x = W > 1 ? W - 2 : 0; | src/engine.cpp:4363 | 一致 | 盤點複核 |  |
| 1331 | N4 shadow/cluster分支 | if (y < 0) y = H > 1 ? 1 : 0; else if (y >= H) y = H > 1 ? H - 2 : 0; | src/engine.cpp:4364 | 一致 | 盤點複核 |  |
| 1332 | N4 shadow/cluster常數 | L4367 常數 20 | src/engine.cpp:4367 | 一致 | 盤點複核 | double f[20] = {}; |
| 1333 | N4 shadow/cluster分支 | for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:4372 | 一致 | 盤點複核 |  |
| 1334 | N4 shadow/cluster分支 | for (int d = 0; d < 4; ++d) { | src/engine.cpp:4375 | 一致 | 盤點複核 |  |
| 1335 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - q[ch]; s1 += df * | src/engine.cpp:4377 | 一致 | 盤點複核 |  |
| 1336 | N4 shadow/cluster常數 | L4377 常數 0.25 | src/engine.cpp:4377 | 一致 | 盤點複核 | for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - q[ch];  |
| 1337 | N4 shadow/cluster分支 | for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - avg[ch]; s2 += df | src/engine.cpp:4380 | 一致 | 盤點複核 |  |
| 1338 | N4 shadow/cluster常數 | L4386 常數 5 | src/engine.cpp:4386 | 一致 | 盤點複核 | // 邊剖面 prof[5] |
| 1339 | N4 shadow/cluster常數 | L4387 常數 5 | src/engine.cpp:4387 | 一致 | 盤點複核 | double prof[5] = {0,0,0,0,0}; |
| 1340 | N4 shadow/cluster常數 | L4390 常數 5 | src/engine.cpp:4390 | 一致 | 盤點複核 | auto profile = [&](int x, int y, bool horiz, double out[5])  |
| 1341 | N4 shadow/cluster常數 | L4391 常數 6 | src/engine.cpp:4391 | 一致 | 盤點複核 | double L[6]; |
| 1342 | N4 shadow/cluster分支 | for (int i = 0; i < 6; ++i) { | src/engine.cpp:4392 | 一致 | 盤點複核 |  |
| 1343 | N4 shadow/cluster常數 | L4392 常數 6 | src/engine.cpp:4392 | 一致 | 盤點複核 | for (int i = 0; i < 6; ++i) { |
| 1344 | N4 shadow/cluster常數 | L4394 常數 0.30 | src/engine.cpp:4394 | 證據不足 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BG |
| 1345 | N4 shadow/cluster常數 | L4394 常數 0.59 | src/engine.cpp:4394 | 證據不足 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BG |
| 1346 | N4 shadow/cluster常數 | L4394 常數 0.11 | src/engine.cpp:4394 | 證據不足 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BG |
| 1347 | N4 shadow/cluster常數 | L4394 常數 255.0 | src/engine.cpp:4394 | 一致 | 盤點複核 | L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BG |
| 1348 | N4 shadow/cluster常數 | L4396 常數 5 | src/engine.cpp:4396 | 一致 | 盤點複核 | double d[5]; |
| 1349 | N4 shadow/cluster分支 | for (int i = 0; i < 5; ++i) d[i] = L[i + 1] - L[i]; | src/engine.cpp:4397 | 一致 | 盤點複核 |  |
| 1350 | N4 shadow/cluster常數 | L4397 常數 5 | src/engine.cpp:4397 | 一致 | 盤點複核 | for (int i = 0; i < 5; ++i) d[i] = L[i + 1] - L[i]; |
| 1351 | N4 shadow/cluster分支 | if (d[2] < 0) for (int i = 0; i < 5; ++i) d[i] = -d[i]; | src/engine.cpp:4398 | 一致 | 盤點複核 |  |
| 1352 | N4 shadow/cluster常數 | L4398 常數 5 | src/engine.cpp:4398 | 一致 | 盤點複核 | if (d[2] < 0) for (int i = 0; i < 5; ++i) d[i] = -d[i]; |
| 1353 | N4 shadow/cluster分支 | if (d[1] < 0) { d[1] = 0; d[0] = 0; } | src/engine.cpp:4399 | 一致 | 盤點複核 |  |
| 1354 | N4 shadow/cluster分支 | if (d[3] < 0) { d[3] = 0; d[4] = 0; } | src/engine.cpp:4400 | 一致 | 盤點複核 |  |
| 1355 | N4 shadow/cluster分支 | for (int i = 0; i < 5; ++i) if (d[i] < 0) d[i] = 0; | src/engine.cpp:4401 | 一致 | 盤點複核 |  |
| 1356 | N4 shadow/cluster常數 | L4401 常數 5 | src/engine.cpp:4401 | 一致 | 盤點複核 | for (int i = 0; i < 5; ++i) if (d[i] < 0) d[i] = 0; |
| 1357 | N4 shadow/cluster常數 | L4402 常數 5 | src/engine.cpp:4402 | 一致 | 盤點複核 | double mx = *std::max_element(d, d + 5); |
| 1358 | N4 shadow/cluster分支 | if (!(d[2] == mx && d[2] > 0.1)) return false; | src/engine.cpp:4403 | 一致 | 盤點複核 |  |
| 1359 | N4 shadow/cluster常數 | L4403 常數 0.1 | src/engine.cpp:4403 | 證據不足 | 盤點複核 | if (!(d[2] == mx && d[2] > 0.1)) return false; |
| 1360 | N4 shadow/cluster分支 | for (int i = 0; i < 5; ++i) out[i] = sum > 0 ? d[i] / sum : 0; | src/engine.cpp:4405 | 一致 | 盤點複核 |  |
| 1361 | N4 shadow/cluster常數 | L4405 常數 5 | src/engine.cpp:4405 | 一致 | 盤點複核 | for (int i = 0; i < 5; ++i) out[i] = sum > 0 ? d[i] / sum :  |
| 1362 | R1 engine函式 | initializeTask | src/engine.cpp:219 dll.c 同名 | 一致 | 盤點複核 |  |
| 1363 | R1 engine函式 | trigger | src/engine.cpp:277 dll.c 同名 | 一致 | 盤點複核 |  |
| 1364 | R1 engine函式 | triggerRatio | src/engine.cpp:285 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1365 | R1 engine函式 | triggerFine | src/engine.cpp:289 dll.c 同名 | 一致 | 盤點複核 |  |
| 1366 | R1 engine函式 | finalize | src/engine.cpp:293 dll.c 同名 | 一致 | 盤點複核 |  |
| 1367 | R1 engine函式 | triggerProgress | src/engine.cpp:298 dll.c 同名 | 一致 | 盤點複核 |  |
| 1368 | R1 engine函式 | triggerProgressRatio | src/engine.cpp:299 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1369 | R1 engine函式 | toLab | src/engine.cpp:304 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1370 | R1 engine函式 | labDist2 | src/engine.cpp:317 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1371 | R1 engine函式 | pixelCostNorm | src/engine.cpp:323 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1372 | R1 engine函式 | colorNorm | src/engine.cpp:330 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1373 | R1 engine函式 | colorNormF | src/engine.cpp:335 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1374 | R1 engine函式 | pixelCostNormF | src/engine.cpp:339 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1375 | R1 engine函式 | computeEdgeImage | src/engine.cpp:356 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1376 | R1 engine函式 | medianFilter | src/engine.cpp:474 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1377 | R1 engine函式 | next | src/engine.cpp:551 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1378 | R1 engine函式 | globalPrng | src/engine.cpp:553 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1379 | R1 engine函式 | classifyPaletteMode | src/engine.cpp:734 dll.c 同名 | 一致 | 盤點複核 |  |
| 1380 | R1 engine函式 | quadTreeSegments | src/engine.cpp:924 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1381 | R1 engine函式 | diagonalExtrusions | src/engine.cpp:1000 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1382 | R1 engine函式 | snapSegsToPalette | src/engine.cpp:1722 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1383 | R1 engine函式 | subP | src/engine.cpp:1753 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1384 | R1 engine函式 | dotP | src/engine.cpp:1754 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1385 | R1 engine函式 | normP | src/engine.cpp:1755 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1386 | R1 engine函式 | punctureDecision | src/engine.cpp:2044 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1387 | R1 engine函式 | bezierAt | src/engine.cpp:3256 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1388 | R1 engine函式 | fitBezierCurveSSE | src/engine.cpp:3267 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1389 | R1 engine函式 | fitChain | src/engine.cpp:3360 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1390 | R1 engine函式 | reversedSegs | src/engine.cpp:3457 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1391 | R1 engine函式 | isProbablyShadowing | src/engine.cpp:3705 dll.c 同名 | 一致 | 盤點複核 |  |
| 1392 | R1 engine函式 | isProbablyNotFalsePositive | src/engine.cpp:3730 dll.c 同名 | 一致 | 盤點複核 |  |
| 1393 | R1 engine函式 | renumberComponents | src/engine.cpp:3743 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1394 | R1 engine函式 | presetParams | src/engine.cpp:4217 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1395 | R1 engine函式 | premultiplyImage | src/engine.cpp:4295 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1396 | R1 engine函式 | coreWorkImage | src/engine.cpp:4310 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1397 | R1 engine函式 | classifyImageEx | src/engine.cpp:4347 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1398 | R1 engine函式 | classifyImage | src/engine.cpp:4635 dll.c 同名 | 一致 | 盤點複核 |  |
| 1399 | R1 engine函式 | transparencyMode | src/engine.cpp:4638 dll.c 同名 | 一致 | 盤點複核 |  |
| 1400 | R1 engine函式 | flattenAlpha | src/engine.cpp:4646 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1401 | R1 engine函式 | cancelledNow | src/engine.cpp:4661 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1402 | R1 engine函式 | applyAdvancedContourSmoothness | src/engine.cpp:4667 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1403 | R1 engine函式 | validImage | src/engine.cpp:4872 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1404 | R1 engine函式 | sanitizeSettings | src/engine.cpp:4876 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1405 | R1 engine函式 | vectorize | src/engine.cpp:4973 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1406 | R1 engine函式 | sanitizeCoord | src/engine.cpp:5241 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1407 | R1 engine函式 | fixDecimal | src/engine.cpp:5247 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1408 | R1 engine函式 | subPathSignedArea | src/engine.cpp:5277 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1409 | R1 engine函式 | pointInSubPath | src/engine.cpp:5300 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1410 | R1 engine函式 | countShapes | src/engine.cpp:5328 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1411 | R1 engine函式 | splitRegions | src/engine.cpp:5337 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1412 | R1 engine函式 | buildGroups | src/engine.cpp:5387 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1413 | R1 engine函式 | f2 | src/engine.cpp:5418 dll.c 同名 | 一致 | 盤點複核 |  |
| 1414 | R1 engine函式 | rgb3 | src/engine.cpp:5422 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1415 | R1 engine函式 | rgbSig | src/engine.cpp:5427 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1416 | R1 engine函式 | hexRgb | src/engine.cpp:5432 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1417 | R1 engine函式 | toSvg | src/engine.cpp:5439 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1418 | R1 engine函式 | toEps | src/engine.cpp:5481 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1419 | R1 engine函式 | toPdf | src/engine.cpp:5555 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1420 | R1 engine函式 | toAi | src/engine.cpp:5647 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1421 | R1 engine函式 | toDxf | src/engine.cpp:5736 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1422 | R1 engine函式 | saveTextFile | src/engine.cpp:6095 | 證據不足 | 已知未修 | 無同名（內嵌/產品層） |
| 1423 | R2 preset | static const int kProgressExpSizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0,  | src/engine.cpp:200 | 一致 | 盤點複核 | 未改 preset 值 |
| 1424 | R2 preset | static const int kProgressBzfSizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0,  | src/engine.cpp:201 | 一致 | 盤點複核 | 未改 preset 值 |
| 1425 | R2 preset | static const int kProgressCsmAA0Sizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 6}; | src/engine.cpp:202 | 一致 | 盤點複核 | 未改 preset 值 |
| 1426 | R2 preset | static const int kProgressCsmAA1Sizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 6}; | src/engine.cpp:203 | 一致 | 盤點複核 | 未改 preset 值 |
| 1427 | R2 preset | static const int kProgressSegAA0FIXP0Sizes[] = {0, 0, 2, 7, 0, 0, 2}; | src/engine.cpp:204 | 一致 | 盤點複核 | 未改 preset 值 |
| 1428 | R2 preset | static const int kProgressSegAA1FIXP1Sizes[] = {0, 0, 2, 6, 49, 0, 2}; | src/engine.cpp:205 | 一致 | 盤點複核 | 未改 preset 值 |
| 1429 | R2 preset | static const int kProgressSegAA1FIXP0Sizes[] = {0, 0, 2, 6, 49, 0, 2}; | src/engine.cpp:206 | 一致 | 盤點複核 | 未改 preset 值 |
| 1430 | R2 preset | static const int kProgressSegAA0FIXP1Sizes[] = {0, 0, 7, 0, 0, 0, 2}; | src/engine.cpp:207 | 一致 | 盤點複核 | 未改 preset 值 |
| 1431 | R2 preset | static const int kProgressCfySizes[] = {0, 0, 2, 6, 0, 0, 2, 0, 0, 0,  | src/engine.cpp:208 | 一致 | 盤點複核 | 未改 preset 值 |
| 1432 | R2 preset | std::vector<std::array<double,4>> sum(k, {0,0,0,0}); | src/engine.cpp:607 | 一致 | 盤點複核 | 未改 preset 值 |
| 1433 | R2 preset | if (lastSw[i] == 0.0) ctr[i] = {0, 0, 0, 0}; | src/engine.cpp:648 | 一致 | 盤點複核 | 未改 preset 值 |
| 1434 | R2 preset | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; | src/engine.cpp:683 | 一致 | 盤點複核 | 未改 preset 值 |
| 1435 | R2 preset | float sum[4] = {0, 0, 0, 0}; | src/engine.cpp:899 | 一致 | 盤點複核 | 未改 preset 值 |
| 1436 | R2 preset | struct Stats { double S[4] = {0,0,0,0}, Q[4] = {0,0,0,0}; int n = 0; d | src/engine.cpp:928 | 一致 | 盤點複核 | 未改 preset 值 |
| 1437 | R2 preset | const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1}; | src/engine.cpp:970 | 一致 | 盤點複核 | 未改 preset 值 |
| 1438 | R2 preset | float colorF[4] = {0, 0, 0, 0}; // audit15 float[4]（+152 確定） | src/engine.cpp:1090 | 一致 | 盤點複核 | 未改 preset 值 |
| 1439 | R2 preset | const int dx[4] = {1, 0, -1, 0}, dy[4] = {0, 1, 0, -1}; | src/engine.cpp:1129 | 一致 | 盤點複核 | 未改 preset 值 |
| 1440 | R2 preset | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; | src/engine.cpp:1131 | 一致 | 盤點複核 | 未改 preset 值 |
| 1441 | R2 preset | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; | src/engine.cpp:1323 | 一致 | 盤點複核 | 未改 preset 值 |
| 1442 | R2 preset | double Q[4] = {0,0,0,0}; | src/engine.cpp:1333 | 一致 | 盤點複核 | 未改 preset 值 |
| 1443 | R2 preset | std::vector<std::array<double,4>> totalS(sm.segs.size(), {0,0,0,0}); | src/engine.cpp:1360 | 一致 | 盤點複核 | 未改 preset 值 |
| 1444 | R2 preset | double hard[4] = {0,0,0,0}; | src/engine.cpp:2258 | 一致 | 盤點複核 | 未改 preset 值 |
| 1445 | R2 preset | double rendered[4] = {0,0,0,0}; | src/engine.cpp:2268 | 一致 | 盤點複核 | 未改 preset 值 |
| 1446 | R2 preset | const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1}; | src/engine.cpp:2493 | 一致 | 盤點複核 | 未改 preset 值 |
| 1447 | R2 preset | const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1}; | src/engine.cpp:3481 | 一致 | 盤點複核 | 未改 preset 值 |
| 1448 | R2 preset | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; | src/engine.cpp:3535 | 一致 | 盤點複核 | 未改 preset 值 |
| 1449 | R2 preset | struct St { int total = 0; SegStat stat; float Q[4] = {0,0,0,0}; // in | src/engine.cpp:3536 | 一致 | 盤點複核 | 未改 preset 值 |
| 1450 | R2 preset | const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1}; | src/engine.cpp:3747 | 一致 | 盤點複核 | 未改 preset 值 |
| 1451 | R2 preset | float sum[4] = {0,0,0,0}, Q[4] = {0,0,0,0}; | src/engine.cpp:3776 | 一致 | 盤點複核 | 未改 preset 值 |
| 1452 | R2 preset | float intSum[4] = {0,0,0,0}, intQ[4] = {0,0,0,0}; | src/engine.cpp:3777 | 一致 | 盤點複核 | 未改 preset 值 |
| 1453 | R2 preset | const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1}; | src/engine.cpp:3862 | 一致 | 盤點複核 | 未改 preset 值 |
| 1454 | R2 preset | const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1}; | src/engine.cpp:3873 | 一致 | 盤點複核 | 未改 preset 值 |
| 1455 | R2 preset | double s1 = 0, avg[4] = {0,0,0,0}; | src/engine.cpp:3881 | 一致 | 盤點複核 | 未改 preset 值 |
| 1456 | R2 preset | std::vector<std::array<double,4>> eigvec(nSeg, {0,0,0,0}); | src/engine.cpp:3932 | 一致 | 盤點複核 | 未改 preset 值 |
| 1457 | R2 preset | double vec[4] = {1,1,1,1}, prev = 0; | src/engine.cpp:3941 | 一致 | 盤點複核 | 未改 preset 值 |
| 1458 | R2 preset | double cv[4] = {0,0,0,0}; | src/engine.cpp:3943 | 一致 | 盤點複核 | 未改 preset 值 |
| 1459 | R2 preset | double cv2[4] = {0,0,0,0}; | src/engine.cpp:3951 | 一致 | 盤點複核 | 未改 preset 值 |
| 1460 | R2 preset | EngineParams presetParams(int type, int detail) { | src/engine.cpp:4217 | 一致 | 盤點複核 | 未改 preset 值 |
| 1461 | R2 preset | Color bg = st.flattenMode == 1 ? Color{255, 255, 255, 255} | src/engine.cpp:4313 | 一致 | 盤點複核 | 未改 preset 值 |
| 1462 | R2 preset | const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1}; | src/engine.cpp:4371 | 一致 | 盤點複核 | 未改 preset 值 |
| 1463 | R2 preset | double s1 = 0, avg[4] = {0,0,0,0}; | src/engine.cpp:4374 | 一致 | 盤點複核 | 未改 preset 值 |
| 1464 | R2 preset | double prof[5] = {0,0,0,0,0}; | src/engine.cpp:4387 | 一致 | 盤點複核 | 未改 preset 值 |
| 1465 | R2 preset | std::vector<std::array<double,4>> segSum(segCount, {0,0,0,0}); | src/engine.cpp:4422 | 一致 | 盤點複核 | 未改 preset 值 |
| 1466 | R2 preset | if (peaks.empty()) peaks.push_back({Color{0, 0, 0, 0}, (double)N}); // | src/engine.cpp:4479 | 一致 | 盤點複核 | 未改 preset 值 |
| 1467 | R2 preset | std::vector<std::array<double,4>> center(K, {0,0,0,0}); | src/engine.cpp:4482 | 一致 | 盤點複核 | 未改 preset 值 |
| 1468 | R2 preset | if (mode == 1) bg = Color{255, 255, 255, 255}; | src/engine.cpp:4648 | 一致 | 盤點複核 | 未改 preset 值 |
| 1469 | R2 preset | const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1}; // neighbors | src/engine.cpp:4708 | 一致 | 盤點複核 | 未改 preset 值 |
| 1470 | R2 preset | r.palette = {Color{0, 0, 0, 255}}; // 佔位；分割後 generatePaletteFromSegmen | src/engine.cpp:4997 | 一致 | 盤點複核 | 未改 preset 值 |
| 1471 | R2 preset | // 指標表），命中寫類別表 {0,1,1,2}（0x36c9e0620）。 | src/engine.cpp:5041 | 一致 | 盤點複核 | 未改 preset 值 |
| 1472 | R2 preset | const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1}; | src/engine.cpp:5124 | 一致 | 盤點複核 | 未改 preset 值 |
| 1473 | S Samples | Small detail1 215 | CLI 實測 官方128 | 推定偏離 | 盤點複核 | baseline203 |
| 1474 | S Samples | Blending detail1 379 | CLI 實測 官方381 | 一致 | 盤點複核 | baseline393 |
| 1475 | S Samples | Transparency detail1 339 | CLI 實測 官方253 | 推定偏離 | 盤點複核 | baseline342 |
| 1476 | S Samples | Without detail1 245 | CLI 實測 官方280 | 一致 | 盤點複核 | baseline249 |
| 1477 | S Samples | Small detail0 235 | CLI 實測 | 一致 | 盤點複核 | baseline235 |
| 1478 | S Samples | Blending detail0 489 | CLI 實測 | 推定偏離 | 盤點複核 | baseline455 |
| 1479 | S Samples | Transparency detail0 347 | CLI 實測 | 推定偏離 | 盤點複核 | baseline333 |
| 1480 | S Samples | Without detail0 245 | CLI 實測 | 一致 | 盤點複核 | baseline241 |
| 1481 | S Samples | Small detail2 225 | CLI 實測 | 一致 | 盤點複核 | baseline231 |
| 1482 | S Samples | Blending detail2 421 | CLI 實測 | 推定偏離 | 盤點複核 | baseline459 |
| 1483 | S Samples | Transparency detail2 327 | CLI 實測 | 一致 | 盤點複核 | baseline329 |
| 1484 | S Samples | Without detail2 257 | CLI 實測 | 推定偏離 | 盤點複核 | baseline247 |
| 1485 | S Samples | ASAN Blending detail1 | -fsanitize=address,undefined | 一致 | 盤點複核 | 見報告驗證節 |
| 1486 | S Samples | ASAN Transparency detail1 | -fsanitize=address,undefined | 一致 | 盤點複核 | 見報告驗證節 |
