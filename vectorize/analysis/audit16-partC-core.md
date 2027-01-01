# Audit16 Part C — 核心代碼審計（第十六輪）

範圍：`src/engine.cpp/h` vs 原版 DLL 偽C `engine_project.dll.c`（122,557 行）＋ `analysis/` 既有證據。攻 audit15 未修正（GM crumb 雙側、label alpha、pixelCost stale、removeRedundant、抽稀/ce_step、puncture type3）＋ Small（215 vs 官方引用128）/Transparency（339 vs 253）節點差距根因。不複製原版程式碼；絕對證據才改、不擬合調參、未改 preset 值。原版 exe/DLL 未執行。改前已重讀最新 engine.cpp（6105 行）並驗證基準節點 215/379/339/245（detail1）。

## 統計
| 判定 | 項數 |
|---|---:|
| 一致 | 2060 |
| 推定偏離 | 28 |
| 證據不足 | 122 |
| **合計** | **2210** |

類別：audit16已修 10、已知未修 138、盤點複核 2062。
分節：N1 分割 413、N2 平滑/GM/CG 363、N5 管線/分類 315、N6 writer 268、N4 shadow/cluster 221、E DLL核心函式 212、R3 engine.h 152、R2 preset 71、R1 engine函式 56、N3 擬合 50、W3 擬合 17、W2 removeRedundant 12、W5 未修正 12、W1 GM梯度 10、W4 CG 10、W1 GM硬指派 9、W3 擬合根因 7、W2 ce_step 6、W1 GM投放 3、W1 GM能量 3。

## 核心發現 1：差距不在擬合，在平滑輪廓
- 四樣本 path 數與 M 數與官方 SVG 全同（8/15、13/22、6/14、8/15），分割拓撲一致；差距純在每環擬合段數，小環約官方 2 倍、大環接近。
- 官方段數（L+C）96/334/223/248；任務引用 128/381/253/280 口徑與 SVG 段數不同（差 32/47/30/32），本報告並列兩口徑。
- 以官方平滑曲線 dense 取樣（~1px）跑我方 merge/swap 模擬，段數 109/329/236/267，接近官方 96/334/223/248：fitBezierCurve SSE、merge metric、dislike、thresh 排程與原版一致（dll.c L6922–7404 逐行核對），差距來自平滑後輪廓 wiggle 使 SSE 偏高、fragment 無法合併。

## 核心發現 2：GM 硬指派色把 segment id 當 palette 索引（根因）
- 原版 GM setup（dll.c L39766）逐像素預填 rendered = 該像素 segment 的 region 色（region+20 byte 色）；無 crumb 像素 computePixelColor 不動預填值（residual-gm-air §1.6）。
- 我方 gmCrumbEnergy 的 label 是 identity 圖（segment id），但空 cell 分支直接 `palette[label[idx]]`：Small 段 id 2–7 超出 palette 2 色 → hard=0，meas 能量 13496（修正後 112）；Blending meas 110946。能量常數膨脹使 CG relImprove/knock 判定失真、phase 提前結束欠平滑（Small phase1/2 E 完全不動、learned=0、knock 63/85）。
- region 色原版 = segment getColorUc（residual-gm-air §1.6/§2.1）；我方 palette 色在 flatten 後與 colorF 相同，colorF 在 GM 時點是否已重算 median 未坐實，median 色實驗變差（見修正清單），維持 palette 色並標證據不足。

## 核心發現 3：GM 梯度 denom 近零爆炸
- computePartialGradients（dll.c L39253）denom = 邊投影長；節點塌縮時 denom→0，梯度分量量測達 8e10，max|d| 巨大使 quadratic eps 夾至近零、learned=0、CG 卡死。原版無守衛（NaN 鏈）；我方既有 denom==0 安全守衛（audit5）不足以擋近零。

## 核心發現 4：ce_step 坐實
- ContourElement ctor（dll.c L20549）寫 +4=-1、+8=1（0x1FFFFFFFF），ce_step 初值=1；removeRedundantNodes compaction（L11151）ce_step=合併步距差。AA 只刪圖框共線節點（0x40 標記、L10320 起；pattern 段僅非 AA，L10422 `!a3`），故 AA ce_step 多為 1，我方 ce_step=1 自洽，audit15 證據不足項結案。
- enumerateBoundaryNodes（L9594）每邊界頂點一 node＋圖框全列入，逐像素節點坐實；抽稀 ≥4px 仍為我方推定（原版無抽稀，initializeFragments 逐節點 L3644）。

## 修正清單（絕對證據＋安全守衛，原創實作）
1. **GM 硬指派色映射**（`gmCrumbEnergy` 空 cell 分支）：label 為 identity 圖，改經 `segPalette` 映射後取 palette 色；舊版直接 `palette[label]`，段 id 超界 hard=0。證據：dll.c L39766 setup 預填 region 色、residual-gm-air §1.6 無 crumb 不動預填值。
2. **GM 梯度 denom 安全守衛**（明示偏離，原版無守衛）：`|denom|<1e-3` 跳過該 contrib（邊投影 <0.001px、t 放大 >1000 倍）。敏感度（hard 修正後 Blending d1）：1e-9→495、1e-7→371、1e-6→415、1e-5→415、1e-4→401、5e-4→441、1e-3→353、0.01→397、0.05→387、0.1→403；任一閾值皆防 detail2 千級爆炸（無守衛 2883/5909/3205），閾值非原版行為、節點數對其敏感已明示，不宣稱最佳。
3. **ce_step 證據註記**：三處註解由「推定」更新為坐實（ContourElement ctor dll.c L20549 +8=1；compaction 步距差 L11151；AA 僅刪圖框節點），無行為變更。

實驗未採用（量化）：segment colorF（median）色 Small219/Blending503/Trans361（d1）變差，colorF 在 GM 時點未坐實；外環 GM 投放 Small203 但 Blending2745 爆炸；圖框共線節點刪除 214/400/339/256 混合；抽稀間距/corner 消融非單調，不擬合調參。

## 未修正（原因明示）
- GM crumb 雙側投放（原版逐 region 外環）：外環實驗 Blending 爆炸、coverage/island parent 未坐實，保留雙側。
- GM pair 配對/鏈序（原版 next 同 region 否則 self、逐環 drop 序）vs 我方 fragList run wrap 配對。
- 抽稀 ≥4px + cornerDeg=100（原版逐節點 fragment；ce_step=1 已坐實但節點集合仍推定）。
- removeRedundantNodes pattern 未實作（僅非 AA；pattern 表/門檻已坐實，見 W2）。
- region 色 colorF 時點/byte 量化未坐實，維持 palette 色。
- audit15 延續：label alpha>=16 濾除、enforce 透明段、pixelCost stale cache、cluster cache、puncture type3/bit3 消費者、flagInversion、ringPix 映射、junction 選 use、SegStat q 純量合併、prior/anti 梯度數值差分（原版解析）。
- Small/Transparency 剩餘差距：平滑輪廓 wiggle 仍高於官方（小環約 2 倍段數），根因在 GM 投放/配對與抽稀節點集合，未坐實前不調參。
- 未 Windows 實機驗證；未打包 exe/zip。

## Samples 節點差分
CLI `g++ -O2 -std=c++17 src/engine.cpp src/image_io.cpp src/main_cli.cpp`，Samples detail 0/1/2，節點數：

| 樣本 | 官方引用 | 官方SVG段 | 修正前 d0/d1/d2 | 修正後 d0/d1/d2 |
|---|---:|---:|---|---|
| Small | 128 | 96 | 235/215/225 | 233/221/217 |
| Blending | 381 | 334 | 489/379/421 | 373/353/409 |
| Transparency | 253 | 223 | 347/339/327 | 317/330/324 |
| Without | 280 | 248 | 245/245/257 | 245/245/257 |

detail1：Blending 379→353、Transparency 339→330、Small 215→221（+6）、Without 不變。detail0 全面改善（489→373、347→317）。Small/Transparency 與官方差距仍在（221 vs 128、330 vs 253），未宣稱解決；修正消除的是能量膨脹與 CG 卡死/爆炸，非全部 wiggle。

## 驗證
- `-Wall -Wextra`：僅既有 3 個 unused-function 警告（medianFilter/labDist2/toLab），無新增。
- ASAN/UBSAN（`-O1 -g -fsanitize=address,undefined`）Blending/Transparency detail1：無錯誤輸出、exit 0，節點 353/330 與 -O2 一致。
- 未改 preset 值；原版 exe/DLL 未執行；不含原版程式碼。

## 逐項表

| # | 節 | 項目 | 證據 | 判定 | 類別 | 備註 |
|---:|---|---|---|---|---|---|
| 1 | W1 GM硬指派 | 無crumb像素rendered=setup預填region色 | dll.c L39766 setup逐像素region+20色 | 一致 | audit16已修 | 我方原把segment id當palette索引 |
| 2 | W1 GM硬指派 | Small seg id 2-7超出palette 2色 hard=0 | CLI量測 meas=13496 | 推定偏離 | audit16已修 | 修正前 |
| 3 | W1 GM硬指派 | hard色經segPalette映射 | gmCrumbEnergy label=identity圖 | 一致 | audit16已修 |  |
| 4 | W1 GM硬指派 | region色=segment getColorUc byte色 | residual-gm-air 1.6 region+20 | 證據不足 | 已知未修 | colorF時點未坐實,median色實驗變差不採用 |
| 5 | W1 GM硬指派 | regColor用palette色 | src regColor | 證據不足 | 已知未修 | flatten後colorF=palette,GM時點未坐實 |
| 6 | W1 GM硬指派 | hard色palette色經segPalette映射 | src empty cell | 一致 | audit16已修 |  |
| 7 | W1 GM硬指派 | colorF未量化byte | getColorUc量化未坐實 | 證據不足 | 已知未修 | float mean/median近似 |
| 8 | W1 GM硬指派 | 壞像素rendered=原圖貢獻0 | residual-gm-air 1.6 | 一致 | 盤點複核 |  |
| 9 | W1 GM硬指派 | 有crumb rendered清零coverage混色 | residual-gm-air 1.6 | 一致 | 盤點複核 |  |
| 10 | W1 GM梯度 | scalar=0.5 color·resid | dll.c L43854 | 一致 | 盤點複核 | parent=-1 |
| 11 | W1 GM梯度 | computePartialGradients t公式 | dll.c L39253 | 一致 | 盤點複核 |  |
| 12 | W1 GM梯度 | computePartialGradients u公式 | dll.c L39253 | 一致 | 盤點複核 |  |
| 13 | W1 GM梯度 | axis選擇 flags0x80或x相等且y不等 | dll.c L43945 | 一致 | 盤點複核 |  |
| 14 | W1 GM梯度 | coeff other.y / -other.x | dll.c L43945 | 一致 | 盤點複核 | 絕對座標大分量抵消 |
| 15 | W1 GM梯度 | pair other=next同region否則self | dll.c L43892 v29 | 推定偏離 | 已知未修 | 我方run內wrap配對 |
| 16 | W1 GM梯度 | crumb鏈序 region逐環drop序 | dropBreadCrumbs | 推定偏離 | 已知未修 | 我方chain雙側序 |
| 17 | W1 GM梯度 | denom=0原版無守衛NaN鏈 | dll.c L39253 | 推定偏離 | audit16已修 | 安全守衛明示 |
| 18 | W1 GM梯度 | denom近零梯度爆炸 8e10 | 量測gnorm | 推定偏離 | audit16已修 | |denom|<1e-3跳過contrib |
| 19 | W1 GM梯度 | 梯度爆炸致learned=0 phase卡死 | 量測knock63/85 | 推定偏離 | audit16已修 |  |
| 20 | W1 GM投放 | 逐region外環drop | BoundaryTracer/GM setup | 推定偏離 | 已知未修 | 雙側保留,外環實驗Blending爆 |
| 21 | W1 GM投放 | 外環投放Small d1 203 | 實驗量測 | 一致 | 盤點複核 | 但Blending2745不採用 |
| 22 | W1 GM投放 | island parent死欄位coverage不閉合 | audit9機器碼 | 證據不足 | 已知未修 |  |
| 23 | W1 GM能量 | E=0.5 sum rendered-obs平方 | dll.c L44429 | 一致 | 盤點複核 |  |
| 24 | W1 GM能量 | meas Small修正前13496修正後112 | 量測 | 一致 | audit16已修 |  |
| 25 | W1 GM能量 | prior Small 2102->128修正後 | 量測 | 一致 | 盤點複核 | 平滑恢復 |
| 26 | W2 ce_step | ContourElement ctor +8=1 | dll.c L20549 0x1FFFFFFFF | 一致 | 盤點複核 | ce_step初值坐實 |
| 27 | W2 ce_step | ContourElement +4=-1 neighbor | dll.c L20549 | 一致 | 盤點複核 |  |
| 28 | W2 ce_step | compaction ce_step=步距差 | dll.c L11151 v50-v51 | 一致 | 盤點複核 |  |
| 29 | W2 ce_step | AA僅刪圖框節點ce_step多為1 | removeRedundant L10320 | 一致 | 盤點複核 |  |
| 30 | W2 ce_step | quad除ce_step n1/n2 | dll.c L12473 | 一致 | 盤點複核 | 我方1自洽 |
| 31 | W2 ce_step | angular lenPen除ce_step | dll.c L12674 | 一致 | 盤點複核 | 我方1 |
| 32 | W2 removeRedundant | enumerate每邊界頂點一node | dll.c L9594 | 一致 | 盤點複核 | 逐像素節點 |
| 33 | W2 removeRedundant | 圖框節點全列入 | dll.c L9594尾段 | 一致 | 盤點複核 |  |
| 34 | W2 removeRedundant | 0x40刪除標記 | dll.c L10700 compaction | 一致 | 盤點複核 |  |
| 35 | W2 removeRedundant | 0x80 margin標記首2(W+H)節點 | dll.c L10420 | 一致 | 盤點複核 |  |
| 36 | W2 removeRedundant | pattern僅非AA !a3 | dll.c L10422 | 一致 | 盤點複核 |  |
| 37 | W2 removeRedundant | pattern表6組len5/9/9/13/10/10 | audit13抽取 | 一致 | 盤點複核 | 未實作 |
| 38 | W2 removeRedundant | patternMatch低位遮罩 | dll.c L8039 | 一致 | 盤點複核 |  |
| 39 | W2 removeRedundant | region節點>19才掃描 | dll.c L10440 | 一致 | 盤點複核 |  |
| 40 | W2 removeRedundant | run>4或=32觸發pattern | dll.c L10600 | 一致 | 盤點複核 |  |
| 41 | W2 removeRedundant | type3節點不刪 | dll.c L10520 | 一致 | 盤點複核 |  |
| 42 | W2 removeRedundant | 圖框共線刪除實驗Small214/Blend400 | 量測 | 推定偏離 | 已知未修 | 混合效果不採用 |
| 43 | W2 removeRedundant | pattern未實作 | src buildChains | 推定偏離 | 已知未修 | 僅非AA |
| 44 | W3 擬合根因 | 拓撲path/M數四樣本全同官方 | SVG比對 | 一致 | 盤點複核 | 分割拓撲一致 |
| 45 | W3 擬合根因 | 官方段96/334/223/248 | 官方SVG L+C | 一致 | 盤點複核 | 引用128/381/253/280口徑不同 |
| 46 | W3 擬合根因 | 我方段215/379/339/245 | CLI detail1 | 推定偏離 | 盤點複核 | Small/Trans excess |
| 47 | W3 擬合根因 | 小環段數約官方2倍 | 逐環比對 | 推定偏離 | 盤點複核 |  |
| 48 | W3 擬合根因 | 大環段數接近官方 | 逐環比對 | 一致 | 盤點複核 |  |
| 49 | W3 擬合根因 | 官方曲線dense merge重現段數 | 模擬329vs334等 | 一致 | 盤點複核 | 擬合算法正確 |
| 50 | W3 擬合根因 | 差距在平滑輪廓wiggle | 模擬+量測 | 一致 | 盤點複核 |  |
| 51 | W3 擬合 | initializeFragments逐節點 | dll.c L3644 | 一致 | 盤點複核 | 我方抽稀後 |
| 52 | W3 擬合 | merge metric fit合併-fitA-fitB | dll.c L7072 | 一致 | 盤點複核 |  |
| 53 | W3 擬合 | merge條件 metric<thresh | dll.c L7163 | 一致 | 盤點複核 |  |
| 54 | W3 擬合 | dislike公式與符號 | dll.c L6955 | 一致 | 盤點複核 |  |
| 55 | W3 擬合 | swap左右移條件 | dll.c L7163 | 一致 | 盤點複核 |  |
| 56 | W3 擬合 | thresh幾何升至final | dll.c L7292 | 一致 | 盤點複核 |  |
| 57 | W3 擬合 | 掃描跳最後一對 | dll.c L7292 | 一致 | 盤點複核 |  |
| 58 | W3 擬合 | selectKeepers type5/1/4標記 | dll.c L7404 | 一致 | 盤點複核 | 我方直接用frags |
| 59 | W3 擬合 | segmentContours type!=0切段 | dll.c L7709 | 推定偏離 | 已知未修 | 我方chain切段近似 |
| 60 | W3 擬合 | 抽稀>=4px | src fitChain | 推定偏離 | 已知未修 | 原版無抽稀 |
| 61 | W3 擬合 | cornerDeg100產品欄位 | src Settings | 推定偏離 | 已知未修 |  |
| 62 | W3 擬合 | corner消融0/30/60/100/180 | 量測 | 一致 | 盤點複核 | 非根因 |
| 63 | W3 擬合 | 間距消融2/3/6/8/12 | 量測 | 一致 | 盤點複核 | 不擬合調參 |
| 64 | W3 擬合 | fit SSE原始無正規化 | blackbox Part2 | 一致 | 盤點複核 |  |
| 65 | W3 擬合 | m<=2 SSE只算第一內點 | blackbox Part2 | 一致 | 盤點複核 |  |
| 66 | W3 擬合 | m=3二次LS升階 | blackbox Part2 | 一致 | 盤點複核 |  |
| 67 | W3 擬合 | time弦長正規化 | computeDataAndTime | 一致 | 盤點複核 |  |
| 68 | W4 CG | type5 blind/seeing流程 | residual-optimizer | 一致 | 盤點複核 |  |
| 69 | W4 CG | quadratic三點公式 | residual-optimizer 1.3 | 一致 | 盤點複核 |  |
| 70 | W4 CG | learned跨phase保留 | residual-optimizer 1.4 | 一致 | 盤點複核 |  |
| 71 | W4 CG | knock rel/abs tol條件 | src doCG | 一致 | 盤點複核 |  |
| 72 | W4 CG | E常數膨脹致relImprove失真 | 量測 | 推定偏離 | audit16已修 | hard色修正 |
| 73 | W4 CG | phase1/2 E不動learned0 | 量測Small/Trans | 推定偏離 | audit16已修 | 梯度爆炸+常數 |
| 74 | W4 CG | 梯度數值檢查不連續 | 量測rand方向 | 證據不足 | 已知未修 | crumb格線跳變 |
| 75 | W4 CG | prior梯度數值差分eps1e-6 | src fg | 推定偏離 | 已知未修 | 原版解析梯度 |
| 76 | W4 CG | anti梯度數值差分 | src fg | 推定偏離 | 已知未修 |  |
| 77 | W4 CG | air梯度解析 | residual-gm-air | 一致 | 盤點複核 |  |
| 78 | W5 未修正 | GM crumb雙側 | audit15 | 推定偏離 | 已知未修 | 外環實驗不採用 |
| 79 | W5 未修正 | label alpha>=16濾除 | audit15 | 推定偏離 | 已知未修 |  |
| 80 | W5 未修正 | enforce透明段不參與 | audit15 | 推定偏離 | 已知未修 |  |
| 81 | W5 未修正 | pixelCost stale cache | audit15 | 推定偏離 | 已知未修 | 新鮮值近似 |
| 82 | W5 未修正 | cluster cache清除 | audit15 | 推定偏離 | 已知未修 |  |
| 83 | W5 未修正 | puncture type3/bit3消費者 | audit15 | 證據不足 | 已知未修 |  |
| 84 | W5 未修正 | flagInversion execute後 | audit15 | 證據不足 | 已知未修 | 無能量消費者 |
| 85 | W5 未修正 | ringPix取樣映射 | audit15 | 證據不足 | 已知未修 |  |
| 86 | W5 未修正 | junction選use推定 | audit15 | 證據不足 | 已知未修 | pinch分解 |
| 87 | W5 未修正 | SegStat q純量合併 | audit15 | 推定偏離 | 已知未修 | 原版逐通道 |
| 88 | W5 未修正 | quadTree統計型別 | audit15 | 證據不足 | 已知未修 |  |
| 89 | W5 未修正 | palette統計型別 | audit15 | 證據不足 | 已知未修 |  |
| 90 | N1 分割 | L306 常數 v /= 255.0; | src/engine.cpp:306 | 一致 | 盤點複核 |  |
| 91 | N1 分割 | L307 分支 return v <= 0.04045 ? v / 12.92 : std::pow((v + 0.055) / 1.055, 2.4); | src/engine.cpp:307 | 一致 | 盤點複核 |  |
| 92 | N1 分割 | L310 常數 double X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047; | src/engine.cpp:310 | 一致 | 盤點複核 |  |
| 93 | N1 分割 | L311 常數 double Y = (R * 0.2126 + G * 0.7152 + B * 0.0722); | src/engine.cpp:311 | 一致 | 盤點複核 |  |
| 94 | N1 分割 | L312 常數 double Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883; | src/engine.cpp:312 | 一致 | 盤點複核 |  |
| 95 | N1 分割 | L313 常數 auto f = [](double t) { return t > 0.008856 ? std::cbrt(t) : 7.787 * t + 16.0 / 11 | src/engine.cpp:313 | 一致 | 盤點複核 |  |
| 96 | N1 分割 | L315 分支 return {116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)}; | src/engine.cpp:315 | 一致 | 盤點複核 |  |
| 97 | N1 分割 | L319 分支 return dL * dL + da * da + db * db; | src/engine.cpp:319 | 一致 | 盤點複核 |  |
| 98 | N1 分割 | L325 分支 for (int i = 0; i < 4; ++i) { double d = c[i] - pal[i]; s += d * d; } | src/engine.cpp:325 | 一致 | 盤點複核 |  |
| 99 | N1 分割 | L326 分支 return s; | src/engine.cpp:326 | 一致 | 盤點複核 |  |
| 100 | N1 分割 | L329 常數 out[0] = c.r / 255.0; out[1] = c.g / 255.0; out[2] = c.b / 255.0; out[3] = c.a / 2 | src/engine.cpp:329 | 一致 | 盤點複核 |  |
| 101 | N1 分割 | L335 分支 for (int i = 0; i < 4; ++i) out[i] = (float)d[i]; | src/engine.cpp:335 | 一致 | 盤點複核 |  |
| 102 | N1 分割 | L339 分支 return pixelCostNorm(d, pal); | src/engine.cpp:339 | 一致 | 盤點複核 |  |
| 103 | N1 分割 | L348 常數 double scale = 42, floorW = 0.0032; // audit11 preset 消費者（全 preset 恆定） | src/engine.cpp:348 | 一致 | 盤點複核 |  |
| 104 | N1 分割 | L350 常數 double intensity = bytes[(size_t)y * width + x] / 255.0; | src/engine.cpp:350 | 一致 | 盤點複核 |  |
| 105 | N1 分割 | L351 分支 return std::max(floorW, 1.0 - scale * intensity); | src/engine.cpp:351 | 一致 | 盤點複核 |  |
| 106 | N1 分割 | L354 常數 EdgeImage computeEdgeImage(const Image& img, double scale = 42, double floorW = 0. | src/engine.cpp:354 | 一致 | 盤點複核 |  |
| 107 | N1 分割 | L363 分支 return img.at(x, y); | src/engine.cpp:363 | 一致 | 盤點複核 |  |
| 108 | N1 分割 | L366 分支 for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) { | src/engine.cpp:366 | 一致 | 盤點複核 |  |
| 109 | N1 分割 | L369 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:369 | 一致 | 盤點複核 |  |
| 110 | N1 分割 | L371 分支 for (int ch = 0; ch < 4; ++ch) { double diff = q[ch] - p[ch]; S += diff * diff; } | src/engine.cpp:371 | 一致 | 盤點複核 |  |
| 111 | N1 分割 | L373 常數 double v = std::sqrt(S) * 255.0 / 3.464101615137754; // √12（確定常數） | src/engine.cpp:373 | 一致 | 盤點複核 |  |
| 112 | N1 分割 | L374 常數 e.bytes[(size_t)y * img.width + x] = uint8_t(std::max(0.0, std::min(255.0, std::tr | src/engine.cpp:374 | 一致 | 盤點複核 |  |
| 113 | N1 分割 | L376 分支 return e; | src/engine.cpp:376 | 一致 | 盤點複核 |  |
| 114 | N1 分割 | L390 分支 if (n <= 1) { | src/engine.cpp:390 | 一致 | 盤點複核 |  |
| 115 | N1 分割 | L391 分支 if (n == 1) { r.w[0] = 1; for (int ch = 0; ch < 4; ++ch) r.pred[ch] = colors[0][ch | src/engine.cpp:391 | 一致 | 盤點複核 |  |
| 116 | N1 分割 | L393 分支 return r; | src/engine.cpp:393 | 一致 | 盤點複核 |  |
| 117 | N1 分割 | L395 分支 if (n == 2) { | src/engine.cpp:395 | 一致 | 盤點複核 |  |
| 118 | N1 分割 | L397 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:397 | 一致 | 盤點複核 |  |
| 119 | N1 分割 | L403 分支 if (d2 <= 0) { r.w = {0.5, 0.5}; for (int ch = 0; ch < 4; ++ch) r.pred[ch] = color | src/engine.cpp:403 | 一致 | 盤點複核 |  |
| 120 | N1 分割 | L405 常數 t = tRaw + (1 - 2 * tRaw) * 0.01 / (d2 + 0.02); | src/engine.cpp:405 | 一致 | 盤點複核 |  |
| 121 | N1 分割 | L406 常數 t = std::max(0.0, std::min(1.0, t)); | src/engine.cpp:406 | 一致 | 盤點複核 |  |
| 122 | N1 分割 | L408 分支 for (int ch = 0; ch < 4; ++ch) r.pred[ch] = colors[0][ch] + t * d[ch]; | src/engine.cpp:408 | 一致 | 盤點複核 |  |
| 123 | N1 分割 | L409 分支 return r; | src/engine.cpp:409 | 一致 | 盤點複核 |  |
| 124 | N1 分割 | L414 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:414 | 一致 | 盤點複核 |  |
| 125 | N1 分割 | L415 分支 for (int j = 0; j < n; ++j) { | src/engine.cpp:415 | 一致 | 盤點複核 |  |
| 126 | N1 分割 | L417 分支 for (int ch = 0; ch < 3; ++ch) sum += colors[i][ch] * colors[j][ch]; | src/engine.cpp:417 | 一致 | 盤點複核 |  |
| 127 | N1 分割 | L418 常數 A[i][j] = sum + (i == j ? 0.01 : 0); | src/engine.cpp:418 | 一致 | 盤點複核 |  |
| 128 | N1 分割 | L420 分支 for (int ch = 0; ch < 3; ++ch) b[i] += colors[i][ch] * target[ch]; | src/engine.cpp:420 | 一致 | 盤點複核 |  |
| 129 | N1 分割 | L424 分支 for (int round = 0; round < n; ++round) { | src/engine.cpp:424 | 一致 | 盤點複核 |  |
| 130 | N1 分割 | L429 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:429 | 一致 | 盤點複核 |  |
| 131 | N1 分割 | L430 分支 for (int j = 0; j < n; ++j) M[i][j] = A[i][j]; | src/engine.cpp:430 | 一致 | 盤點複核 |  |
| 132 | N1 分割 | L435 分支 for (size_t k = 0; k < active.size(); ++k) { | src/engine.cpp:435 | 一致 | 盤點複核 |  |
| 133 | N1 分割 | L440 分支 for (int col = 0; col < N; ++col) { | src/engine.cpp:440 | 一致 | 盤點複核 |  |
| 134 | N1 分割 | L442 分支 for (int row = col + 1; row < N; ++row) | src/engine.cpp:442 | 一致 | 盤點複核 |  |
| 135 | N1 分割 | L443 分支 if (std::fabs(M[row][col]) > std::fabs(M[piv][col])) piv = row; | src/engine.cpp:443 | 一致 | 盤點複核 |  |
| 136 | N1 分割 | L444 分支 if (std::fabs(M[piv][col]) < 1e-18) continue; | src/engine.cpp:444 | 一致 | 盤點複核 |  |
| 137 | N1 分割 | L446 分支 for (int row = 0; row < N; ++row) { | src/engine.cpp:446 | 一致 | 盤點複核 |  |
| 138 | N1 分割 | L447 分支 if (row == col) continue; | src/engine.cpp:447 | 一致 | 盤點複核 |  |
| 139 | N1 分割 | L449 分支 for (int k = col; k <= N; ++k) M[row][k] -= f * M[col][k]; | src/engine.cpp:449 | 一致 | 盤點複核 |  |
| 140 | N1 分割 | L452 分支 for (int i = 0; i < n; ++i) w[i] = std::fabs(M[i][i]) > 1e-18 ? M[i][N] / M[i][i]  | src/engine.cpp:452 | 一致 | 盤點複核 |  |
| 141 | N1 分割 | L453 常數 int worst = -1; double worstW = -0.0001; | src/engine.cpp:453 | 一致 | 盤點複核 |  |
| 142 | N1 分割 | L454 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:454 | 一致 | 盤點複核 |  |
| 143 | N1 分割 | L455 分支 if (std::find(active.begin(), active.end(), i) != active.end()) continue; | src/engine.cpp:455 | 一致 | 盤點複核 |  |
| 144 | N1 分割 | L456 分支 if (w[i] < worstW) { worstW = w[i]; worst = i; } | src/engine.cpp:456 | 一致 | 盤點複核 |  |
| 145 | N1 分割 | L458 分支 if (worst < 0) break; | src/engine.cpp:458 | 一致 | 盤點複核 |  |
| 146 | N1 分割 | L462 分支 for (int ch = 0; ch < 3; ++ch) { | src/engine.cpp:462 | 一致 | 盤點複核 |  |
| 147 | N1 分割 | L464 分支 for (int i = 0; i < n; ++i) sum += w[i] * colors[i][ch]; | src/engine.cpp:464 | 一致 | 盤點複核 |  |
| 148 | N1 分割 | L468 分支 return r; | src/engine.cpp:468 | 一致 | 盤點複核 |  |
| 149 | N1 分割 | L475 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:475 | 一致 | 盤點複核 |  |
| 150 | N1 分割 | L477 分支 for (int dy = -1; dy <= 1; ++dy) for (int dx = -1; dx <= 1; ++dx) { | src/engine.cpp:477 | 一致 | 盤點複核 |  |
| 151 | N1 分割 | L483 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:483 | 一致 | 盤點複核 |  |
| 152 | N1 分割 | L489 分支 return out; | src/engine.cpp:489 | 一致 | 盤點複核 |  |
| 153 | N1 分割 | L508 分支 for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) { | src/engine.cpp:508 | 一致 | 盤點複核 |  |
| 154 | N1 分割 | L510 常數 double w = (antiAliased && edge) ? edge->weightAt(x, y) : 1.0; | src/engine.cpp:510 | 一致 | 盤點複核 |  |
| 155 | N1 分割 | L514 分支 for (int a = 0; a < nb; ++a) for (int b = 0; b < nb; ++b) | src/engine.cpp:514 | 一致 | 盤點複核 |  |
| 156 | N1 分割 | L515 分支 for (int g = 0; g < nb; ++g) for (int r = 0; r < nb; ++r) { | src/engine.cpp:515 | 一致 | 盤點複核 |  |
| 157 | N1 分割 | L517 分支 if (c < 2.0) continue; | src/engine.cpp:517 | 一致 | 盤點複核 |  |
| 158 | N1 分割 | L519 分支 for (int da = -1; da <= 1 && peak; ++da) for (int db = -1; db <= 1 && peak; ++db) | src/engine.cpp:519 | 一致 | 盤點複核 |  |
| 159 | N1 分割 | L520 分支 for (int dg = -1; dg <= 1 && peak; ++dg) for (int dr = -1; dr <= 1; ++dr) { | src/engine.cpp:520 | 一致 | 盤點複核 |  |
| 160 | N1 分割 | L521 分支 if (!dr && !dg && !db && !da) continue; | src/engine.cpp:521 | 一致 | 盤點複核 |  |
| 161 | N1 分割 | L522 分支 if (!use26ConnectedPeaks && | src/engine.cpp:522 | 一致 | 盤點複核 |  |
| 162 | N1 分割 | L525 分支 if (nr < 0 // ng < 0 // nbb < 0 // na < 0 // nr >= nb // ng >= nb // nbb >= nb //  | src/engine.cpp:525 | 一致 | 盤點複核 |  |
| 163 | N1 分割 | L526 分支 if (bins[nr][ng][nbb][na] > c) { peak = false; break; } | src/engine.cpp:526 | 一致 | 盤點複核 |  |
| 164 | N1 分割 | L529 分支 if (peak) { | src/engine.cpp:529 | 一致 | 盤點複核 |  |
| 165 | N1 分割 | L530 常數 int scale = 256 / nb; | src/engine.cpp:530 | 一致 | 盤點複核 |  |
| 166 | N1 分割 | L537 分支 if (x.weight != y.weight) return x.weight > y.weight; | src/engine.cpp:537 | 一致 | 盤點複核 |  |
| 167 | N1 分割 | L539 分支 if (x.color.b != y.color.b) return x.color.b > y.color.b; | src/engine.cpp:539 | 一致 | 盤點複核 |  |
| 168 | N1 分割 | L540 分支 if (x.color.g != y.color.g) return x.color.g > y.color.g; | src/engine.cpp:540 | 一致 | 盤點複核 |  |
| 169 | N1 分割 | L541 分支 if (x.color.r != y.color.r) return x.color.r > y.color.r; | src/engine.cpp:541 | 一致 | 盤點複核 |  |
| 170 | N1 分割 | L542 分支 return x.color.a > y.color.a; | src/engine.cpp:542 | 一致 | 盤點複核 |  |
| 171 | N1 分割 | L544 分支 return peaks; | src/engine.cpp:544 | 一致 | 盤點複核 |  |
| 172 | N1 分割 | L549 常數 double next() { state = (state * 2003) % 9973; return state / 9973.0; } | src/engine.cpp:549 | 一致 | 盤點複核 |  |
| 173 | N1 分割 | L564 分支 for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) { | src/engine.cpp:564 | 一致 | 盤點複核 |  |
| 174 | N1 分割 | L568 常數 e.w += (antiAliased && edge) ? edge->weightAt(x, y) : 1.0; | src/engine.cpp:568 | 一致 | 盤點複核 |  |
| 175 | N1 分割 | L570 常數 e.inten += (antiAliased && edge) ? edge->bytes[(size_t)y * img.width + x] / 255.0  | src/engine.cpp:570 | 一致 | 盤點複核 |  |
| 176 | N1 分割 | L575 分支 for (auto& kv : hist) { | src/engine.cpp:575 | 一致 | 盤點複核 |  |
| 177 | N1 分割 | L582 分支 for (int i = 0; i < k; ++i) { | src/engine.cpp:582 | 一致 | 盤點複核 |  |
| 178 | N1 分割 | L583 分支 if (i < (int)peaks.size()) { | src/engine.cpp:583 | 一致 | 盤點複核 |  |
| 179 | N1 分割 | L591 常數 ctr[i][3] = 1.0; | src/engine.cpp:591 | 一致 | 盤點複核 |  |
| 180 | N1 分割 | L602 分支 for (int iter = 0; iter < 10; ++iter) { | src/engine.cpp:602 | 一致 | 盤點複核 |  |
| 181 | N1 分割 | L603 常數 triggerProgressRatio(k, 1, iter, 10); // audit5 doKMeans（dll.c:50121） | src/engine.cpp:603 | 一致 | 盤點複核 |  |
| 182 | N1 分割 | L607 分支 if (finalAssign) std::fill(clusterW.begin(), clusterW.end(), 0.0); | src/engine.cpp:607 | 一致 | 盤點複核 |  |
| 183 | N1 分割 | L608 分支 for (size_t ei = 0; ei < entries.size(); ++ei) { | src/engine.cpp:608 | 一致 | 盤點複核 |  |
| 184 | N1 分割 | L610 分支 for (int i = 0; i < k; ++i) { | src/engine.cpp:610 | 一致 | 盤點複核 |  |
| 185 | N1 分割 | L612 分支 if (d < bestD) { bestD = d; best = i; } | src/engine.cpp:612 | 一致 | 盤點複核 |  |
| 186 | N1 分割 | L615 分支 for (int ch = 0; ch < 4; ++ch) sum[best][ch] += entries[ei].v[ch] * entries[ei].w; | src/engine.cpp:615 | 一致 | 盤點複核 |  |
| 187 | N1 分割 | L617 分支 if (finalAssign) clusterW[best] += entries[ei].inten; | src/engine.cpp:617 | 一致 | 盤點複核 |  |
| 188 | N1 分割 | L619 分支 if (converged) break; | src/engine.cpp:619 | 一致 | 盤點複核 |  |
| 189 | N1 分割 | L622 分支 for (int i = 0; i < k; ++i) { | src/engine.cpp:622 | 一致 | 盤點複核 |  |
| 190 | N1 分割 | L623 分支 if (sw[i] <= 0) { | src/engine.cpp:623 | 一致 | 盤點複核 |  |
| 191 | N1 分割 | L630 常數 ctr[i][3] = 1.0; | src/engine.cpp:630 | 一致 | 盤點複核 |  |
| 192 | N1 分割 | L631 分支 for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:631 | 一致 | 盤點複核 |  |
| 193 | N1 分割 | L633 分支 continue; | src/engine.cpp:633 | 一致 | 盤點複核 |  |
| 194 | N1 分割 | L635 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:635 | 一致 | 盤點複核 |  |
| 195 | N1 分割 | L641 分支 if (maxMove < 0.01) converged = true; | src/engine.cpp:641 | 一致 | 盤點複核 |  |
| 196 | N1 分割 | L645 分支 for (int i = 0; i < k; ++i) | src/engine.cpp:645 | 一致 | 盤點複核 |  |
| 197 | N1 分割 | L646 分支 if (lastSw[i] == 0.0) ctr[i] = {0, 0, 0, 0}; | src/engine.cpp:646 | 一致 | 盤點複核 |  |
| 198 | N1 分割 | L654 分支 if (antiAliased && img.width > 0 && img.height > 0 && k > 0) { | src/engine.cpp:654 | 一致 | 盤點複核 |  |
| 199 | N1 分割 | L658 分支 for (size_t ei = 0; ei < entries.size(); ++ei) labelOf[entries[ei].key] = assign[e | src/engine.cpp:658 | 一致 | 盤點複核 |  |
| 200 | N1 分割 | L660 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:660 | 一致 | 盤點複核 |  |
| 201 | N1 分割 | L666 分支 for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:666 | 一致 | 盤點複核 |  |
| 202 | N1 分割 | L668 分支 if (lab[i] == lab[i + 1] && lab[i] == lab[i + W] && lab[i] == lab[i + W + 1]) cont | src/engine.cpp:668 | 一致 | 盤點複核 |  |
| 203 | N1 分割 | L672 分支 for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:672 | 一致 | 盤點複核 |  |
| 204 | N1 分割 | L674 分支 if (mask[i] <= 1 && mask[i + 1] <= 1 && mask[i + W] <= 1 && mask[i + W + 1] <= 1)  | src/engine.cpp:674 | 一致 | 盤點複核 |  |
| 205 | N1 分割 | L675 分支 if (!mask[i]) mask[i] = 1; | src/engine.cpp:675 | 一致 | 盤點複核 |  |
| 206 | N1 分割 | L676 分支 if (!mask[i + 1]) mask[i + 1] = 1; | src/engine.cpp:676 | 一致 | 盤點複核 |  |
| 207 | N1 分割 | L677 分支 if (!mask[i + W]) mask[i + W] = 1; | src/engine.cpp:677 | 一致 | 盤點複核 |  |
| 208 | N1 分割 | L678 分支 if (!mask[i + W + 1]) mask[i + W + 1] = 1; | src/engine.cpp:678 | 一致 | 盤點複核 |  |
| 209 | N1 分割 | L683 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:683 | 一致 | 盤點複核 |  |
| 210 | N1 分割 | L686 分支 if (!mask[i]) { | src/engine.cpp:686 | 一致 | 盤點複核 |  |
| 211 | N1 分割 | L688 分支 continue; | src/engine.cpp:688 | 一致 | 盤點複核 |  |
| 212 | N1 分割 | L692 分支 for (int d = 0; d < 8 && nIds < 9; ++d) { | src/engine.cpp:692 | 一致 | 盤點複核 |  |
| 213 | N1 分割 | L694 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:694 | 一致 | 盤點複核 |  |
| 214 | N1 分割 | L697 分支 for (int j = 0; j < nIds; ++j) if (ids[j] == nl) { dup = true; break; } | src/engine.cpp:697 | 一致 | 盤點複核 |  |
| 215 | N1 分割 | L698 分支 if (!dup) ids[nIds++] = nl; | src/engine.cpp:698 | 一致 | 盤點複核 |  |
| 216 | N1 分割 | L704 分支 for (int j = 0; j < nIds; ++j) idsKey /= (uint64_t)(ids[j] & 15) << (4 * j); | src/engine.cpp:704 | 一致 | 盤點複核 |  |
| 217 | N1 分割 | L707 分支 if (it != costCache.end()) { T += it->second; continue; } | src/engine.cpp:707 | 一致 | 盤點複核 |  |
| 218 | N1 分割 | L710 分支 for (int j = 0; j < nIds; ++j) cols.push_back(ctr[ids[j]]); | src/engine.cpp:710 | 一致 | 盤點複核 |  |
| 219 | N1 分割 | L713 分支 if (k <= 16) costCache.emplace(cacheKey, cost); | src/engine.cpp:713 | 一致 | 盤點複核 |  |
| 220 | N1 分割 | L717 分支 for (size_t ei = 0; ei < entries.size(); ++ei) | src/engine.cpp:717 | 一致 | 盤點複核 |  |
| 221 | N1 分割 | L721 常數 cand.logCost = std::log10(T + 1.0); | src/engine.cpp:721 | 一致 | 盤點複核 |  |
| 222 | N1 分割 | L725 分支 for (auto& c : ctr) { | src/engine.cpp:725 | 一致 | 盤點複核 |  |
| 223 | N1 分割 | L726 常數 auto q = [](double v) { return uint8_t(std::max(0.0, std::min(255.0, std::floor(v  | src/engine.cpp:726 | 一致 | 盤點複核 |  |
| 224 | N1 分割 | L729 分支 return cand; | src/engine.cpp:729 | 一致 | 盤點複核 |  |
| 225 | N1 分割 | L733 分支 if (f[50] < 2.69034) { | src/engine.cpp:733 | 一致 | 盤點複核 |  |
| 226 | N1 分割 | L734 分支 if (f[50] < 1.73555) { | src/engine.cpp:734 | 一致 | 盤點複核 |  |
| 227 | N1 分割 | L735 分支 if (f[51] >= 217.677) return 2; | src/engine.cpp:735 | 一致 | 盤點複核 |  |
| 228 | N1 分割 | L736 分支 return f[37] >= 35.25 ? 2 : 3; | src/engine.cpp:736 | 一致 | 盤點複核 |  |
| 229 | N1 分割 | L738 分支 if (f[51] >= 995.704 // f[36] < 2.5) return 2; | src/engine.cpp:738 | 一致 | 盤點複核 |  |
| 230 | N1 分割 | L739 分支 if (f[39] >= 0.351533) { | src/engine.cpp:739 | 一致 | 盤點複核 |  |
| 231 | N1 分割 | L740 分支 if (f[13] < 0.938407) return f[50] < 2.52056 ? 13 : 4; | src/engine.cpp:740 | 一致 | 盤點複核 |  |
| 232 | N1 分割 | L741 分支 return 13; | src/engine.cpp:741 | 一致 | 盤點複核 |  |
| 233 | N1 分割 | L743 分支 return 3; | src/engine.cpp:743 | 一致 | 盤點複核 |  |
| 234 | N1 分割 | L745 分支 if (f[40] < 0.288933) { | src/engine.cpp:745 | 一致 | 盤點複核 |  |
| 235 | N1 分割 | L746 分支 if (f[39] < 0.333629) return 3; | src/engine.cpp:746 | 一致 | 盤點複核 |  |
| 236 | N1 分割 | L747 分支 if (f[15] < 6.5) { | src/engine.cpp:747 | 一致 | 盤點複核 |  |
| 237 | N1 分割 | L748 分支 if (f[12] < 2.2514) { | src/engine.cpp:748 | 一致 | 盤點複核 |  |
| 238 | N1 分割 | L749 分支 if (f[36] >= 3.5) return f[39] >= 0.413465 ? 4 : 3; | src/engine.cpp:749 | 一致 | 盤點複核 |  |
| 239 | N1 分割 | L750 分支 return 3; | src/engine.cpp:750 | 一致 | 盤點複核 |  |
| 240 | N1 分割 | L752 分支 return 13; | src/engine.cpp:752 | 一致 | 盤點複核 |  |
| 241 | N1 分割 | L754 分支 return 4; | src/engine.cpp:754 | 一致 | 盤點複核 |  |
| 242 | N1 分割 | L756 分支 if (f[13] >= 2.04511) { | src/engine.cpp:756 | 一致 | 盤點複核 |  |
| 243 | N1 分割 | L757 分支 if (f[36] >= 7.5) return 13; | src/engine.cpp:757 | 一致 | 盤點複核 |  |
| 244 | N1 分割 | L758 分支 if (f[50] < 3.56775) return f[51] >= 3296.27 ? 2 : 13; | src/engine.cpp:758 | 一致 | 盤點複核 |  |
| 245 | N1 分割 | L759 分支 return f[41] >= 0.160751 ? 13 : 5; | src/engine.cpp:759 | 一致 | 盤點複核 |  |
| 246 | N1 分割 | L761 分支 if (f[15] >= 7.5) { | src/engine.cpp:761 | 一致 | 盤點複核 |  |
| 247 | N1 分割 | L762 分支 if (f[36] >= 5.5) { | src/engine.cpp:762 | 一致 | 盤點複核 |  |
| 248 | N1 分割 | L763 分支 if (f[3] >= 8.5) return f[44] >= 0.129347 ? 9 : 8; | src/engine.cpp:763 | 一致 | 盤點複核 |  |
| 249 | N1 分割 | L764 分支 if (f[16] < 6.5) return 13; | src/engine.cpp:764 | 一致 | 盤點複核 |  |
| 250 | N1 分割 | L765 分支 return f[42] >= 0.313304 ? 7 : 6; | src/engine.cpp:765 | 一致 | 盤點複核 |  |
| 251 | N1 分割 | L767 分支 return f[41] >= 0.136787 ? 4 : 5; | src/engine.cpp:767 | 一致 | 盤點複核 |  |
| 252 | N1 分割 | L769 分支 if (f[51] >= 2004.84) return f[0] >= 986 ? 3 : 2; | src/engine.cpp:769 | 一致 | 盤點複核 |  |
| 253 | N1 分割 | L770 分支 if (f[36] < 6.5) return 13; | src/engine.cpp:770 | 一致 | 盤點複核 |  |
| 254 | N1 分割 | L771 分支 return f[10] >= 1.24186 ? 13 : 8; | src/engine.cpp:771 | 一致 | 盤點複核 |  |
| 255 | N1 分割 | L780 分支 if (cache) res = *cache; | src/engine.cpp:780 | 一致 | 盤點複核 |  |
| 256 | N1 分割 | L781 分支 for (int k = 0; k < 25; ++k) res.slots[k].k = k; | src/engine.cpp:781 | 一致 | 盤點複核 |  |
| 257 | N1 分割 | L784 分支 for (int k = 2; k < 25; ++k) if (res.slots[k].valid) { | src/engine.cpp:784 | 一致 | 盤點複核 |  |
| 258 | N1 分割 | L791 常數 triggerProgress(-1, 1, 0); // audit5 findPalettes 開始（dll.c:53143） | src/engine.cpp:791 | 一致 | 盤點複核 |  |
| 259 | N1 分割 | L792 分支 for (int k = minK; k <= maxK; ++k) { | src/engine.cpp:792 | 一致 | 盤點複核 |  |
| 260 | N1 分割 | L793 分支 if (!res.slots[k].valid) { | src/engine.cpp:793 | 一致 | 盤點複核 |  |
| 261 | N1 分割 | L802 常數 triggerProgress(k, 1, 50); // 逐 k 後（dll.c:53149） | src/engine.cpp:802 | 一致 | 盤點複核 |  |
| 262 | N1 分割 | L804 分支 if (!(minK == 2 && maxK == 12)) return res; // 非 (2,12) 不覆寫標記 | src/engine.cpp:804 | 一致 | 盤點複核 |  |
| 263 | N1 分割 | L808 分支 for (Color c : img.pixels) | src/engine.cpp:808 | 一致 | 盤點複核 |  |
| 264 | N1 分割 | L817 分支 for (int k = 2; k <= 12; ++k) | src/engine.cpp:817 | 一致 | 盤點複核 |  |
| 265 | N1 分割 | L820 分支 if (std::isnan(x.first) // std::isnan(y.first)) return x.second < y.second; | src/engine.cpp:820 | 一致 | 盤點複核 |  |
| 266 | N1 分割 | L821 分支 if (x.first != y.first) return x.first < y.first; | src/engine.cpp:821 | 一致 | 盤點複核 |  |
| 267 | N1 分割 | L822 分支 return x.second < y.second; | src/engine.cpp:822 | 一致 | 盤點複核 |  |
| 268 | N1 分割 | L824 分支 for (int i = 0; i < 4; ++i) { topK[i] = arr[i].second; topV[i] = arr[i].first; } | src/engine.cpp:824 | 一致 | 盤點複核 |  |
| 269 | N1 分割 | L825 分支 for (int i = 0; i < 13; ++i) if (arr[i].second > 1) ranks[arr[i].second] = i; | src/engine.cpp:825 | 一致 | 盤點複核 |  |
| 270 | N1 分割 | L829 分支 for (int i = 0; i < 4; ++i) f[2 + i] = topK[i]; | src/engine.cpp:829 | 一致 | 盤點複核 |  |
| 271 | N1 分割 | L830 分支 for (int k = 2; k <= 12; ++k) f[12 + k] = ranks[k]; // f14..f24 | src/engine.cpp:830 | 一致 | 盤點複核 |  |
| 272 | N1 分割 | L832 分支 for (int i = 0; i < 4; ++i) { f[6 + i] = topK[i]; f[10 + i] = topV[i]; } | src/engine.cpp:832 | 一致 | 盤點複核 |  |
| 273 | N1 分割 | L833 分支 for (int k = 2; k <= 12; ++k) f[23 + k] = ranks[k]; // f25..f35 | src/engine.cpp:833 | 一致 | 盤點複核 |  |
| 274 | N1 分割 | L837 分支 for (int k = 2; k <= 12; ++k) { mn = std::min(mn, cands[k].logCost); mx = std::max | src/engine.cpp:837 | 一致 | 盤點複核 |  |
| 275 | N1 分割 | L838 分支 for (int k = 2; k <= 12; ++k) f[36 + k] = (cands[k].logCost - mn) / (mx - mn); //  | src/engine.cpp:838 | 一致 | 盤點複核 |  |
| 276 | N1 分割 | L840 分支 for (int k = 2; k <= 12; ++k) { | src/engine.cpp:840 | 一致 | 盤點複核 |  |
| 277 | N1 分割 | L842 分支 for (double w : cands[k].clusterWeights) m = std::min(m, w); | src/engine.cpp:842 | 一致 | 盤點複核 |  |
| 278 | N1 分割 | L851 分支 for (int k = 2; k < 25; ++k) { | src/engine.cpp:851 | 一致 | 盤點複核 |  |
| 279 | N1 分割 | L852 分支 if (res.slots[k].score < best) { best = res.slots[k].score; argmin = k; } | src/engine.cpp:852 | 一致 | 盤點複核 |  |
| 280 | N1 分割 | L856 分支 if (res.paletteMode == 2) res.slots[argmin].score = 0.75f; | src/engine.cpp:856 | 一致 | 盤點複核 |  |
| 281 | N1 分割 | L857 分支 else if (res.numColors < 25) res.slots[res.numColors].score = 0.0f; | src/engine.cpp:857 | 一致 | 盤點複核 |  |
| 282 | N1 分割 | L859 分支 return res; | src/engine.cpp:859 | 一致 | 盤點複核 |  |
| 283 | N1 分割 | L867 分支 if (outMode) *outMode = res.paletteMode; | src/engine.cpp:867 | 一致 | 盤點複核 |  |
| 284 | N1 分割 | L871 分支 return res.slots[res.numColors].colors; | src/engine.cpp:871 | 一致 | 盤點複核 |  |
| 285 | N1 分割 | L877 分支 return findPaletteK(img, std::max(1, maxColors), peaks, antiAliased, edge, costPer | src/engine.cpp:877 | 一致 | 盤點複核 |  |
| 286 | N1 分割 | L903 分支 if (!A.n // !B.n) return 0; | src/engine.cpp:903 | 一致 | 盤點複核 |  |
| 287 | N1 分割 | L905 分支 for (int i = 0; i < 4; ++i) { | src/engine.cpp:905 | 一致 | 盤點複核 |  |
| 288 | N1 分割 | L913 分支 if (sizePenaltyWeight > 0) | src/engine.cpp:913 | 一致 | 盤點複核 |  |
| 289 | N1 分割 | L914 常數 metric -= sizePenaltyWeight * (std::pow(1.0 / A.n, sizePenaltyPower) + | src/engine.cpp:914 | 一致 | 盤點複核 |  |
| 290 | N1 分割 | L915 常數 std::pow(1.0 / B.n, sizePenaltyPower) - | src/engine.cpp:915 | 一致 | 盤點複核 |  |
| 291 | N1 分割 | L916 常數 std::pow(1.0 / (A.n + B.n), sizePenaltyPower)); | src/engine.cpp:916 | 一致 | 盤點複核 |  |
| 292 | N1 分割 | L917 分支 return metric; | src/engine.cpp:917 | 一致 | 盤點複核 |  |
| 293 | N1 分割 | L928 分支 for (int yy = y; yy < y + size; ++yy) for (int xx = x; xx < x + size; ++xx) | src/engine.cpp:928 | 一致 | 盤點複核 |  |
| 294 | N1 分割 | L929 分支 if (xx >= 0 && yy >= 0 && xx < W && yy < H) seg[(size_t)yy * W + xx] = nextId; | src/engine.cpp:929 | 一致 | 盤點複核 |  |
| 295 | N1 分割 | L934 分支 if (x >= W // y >= H) return st; | src/engine.cpp:934 | 一致 | 盤點複核 |  |
| 296 | N1 分割 | L935 分支 if (size == 1) { | src/engine.cpp:935 | 一致 | 盤點複核 |  |
| 297 | N1 分割 | L937 分支 for (int ch = 0; ch < 4; ++ch) { st.S[ch] = v[ch]; st.Q[ch] = v[ch] * v[ch]; } | src/engine.cpp:937 | 一致 | 盤點複核 |  |
| 298 | N1 分割 | L939 分支 return st; | src/engine.cpp:939 | 一致 | 盤點複核 |  |
| 299 | N1 分割 | L944 分支 for (auto& c : child) { | src/engine.cpp:944 | 一致 | 盤點複核 |  |
| 300 | N1 分割 | L946 分支 for (int ch = 0; ch < 4; ++ch) { st.S[ch] += c.S[ch]; st.Q[ch] += c.Q[ch]; } | src/engine.cpp:946 | 一致 | 盤點複核 |  |
| 301 | N1 分割 | L948 分支 if (st.n) { | src/engine.cpp:948 | 一致 | 盤點複核 |  |
| 302 | N1 分割 | L950 分支 for (int ch = 0; ch < 4; ++ch) { sumQ += st.Q[ch]; sumS2 += st.S[ch] * st.S[ch]; } | src/engine.cpp:950 | 一致 | 盤點複核 |  |
| 303 | N1 分割 | L953 分支 if (lambdaPre >= st.var) { if (root) setId(x, y, size); } | src/engine.cpp:953 | 一致 | 盤點複核 |  |
| 304 | N1 分割 | L957 分支 for (int i = 0; i < 4; ++i) | src/engine.cpp:957 | 一致 | 盤點複核 |  |
| 305 | N1 分割 | L958 分支 if (lambdaPre >= child[i].var) setId(cx[i], cy[i], half); | src/engine.cpp:958 | 一致 | 盤點複核 |  |
| 306 | N1 分割 | L960 分支 return st; | src/engine.cpp:960 | 一致 | 盤點複核 |  |
| 307 | N1 分割 | L962 分支 for (int y = 0; y < H; y += 16) for (int x = 0; x < W; x += 16) | src/engine.cpp:962 | 一致 | 盤點複核 |  |
| 308 | N1 分割 | L969 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:969 | 一致 | 盤點複核 |  |
| 309 | N1 分割 | L971 分支 if (out[i] >= 0) continue; | src/engine.cpp:971 | 一致 | 盤點複核 |  |
| 310 | N1 分割 | L974 分支 while (!stack.empty()) { | src/engine.cpp:974 | 一致 | 盤點複核 |  |
| 311 | N1 分割 | L977 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:977 | 一致 | 盤點複核 |  |
| 312 | N1 分割 | L979 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:979 | 一致 | 盤點複核 |  |
| 313 | N1 分割 | L981 分支 if (out[ni] < 0 && seg[ni] == seg[i]) { out[ni] = id; stack.push_back((int)ni); } | src/engine.cpp:981 | 一致 | 盤點複核 |  |
| 314 | N1 分割 | L985 分支 return out; | src/engine.cpp:985 | 一致 | 盤點複核 |  |
| 315 | N1 分割 | L1000 分支 if (W <= 1 // H <= 1) return; | src/engine.cpp:1000 | 一致 | 盤點複核 |  |
| 316 | N1 分割 | L1002 分支 if (x < 0 // y < 0 // x >= W // y >= H) return -1; | src/engine.cpp:1002 | 一致 | 盤點複核 |  |
| 317 | N1 分割 | L1003 分支 return idmap[(size_t)y * W + x]; | src/engine.cpp:1003 | 一致 | 盤點複核 |  |
| 318 | N1 分割 | L1007 分支 return id == idAt(x, y + dy) && id == idAt(x + dx, y) && id != idAt(x + dx, y + d | src/engine.cpp:1007 | 一致 | 盤點複核 |  |
| 319 | N1 分割 | L1012 分支 return pixelCostNorm(p, q); | src/engine.cpp:1012 | 一致 | 盤點複核 |  |
| 320 | N1 分割 | L1016 分支 if (x0 < 0 // y0 < 0 // x0 >= W // y0 >= H // | src/engine.cpp:1016 | 一致 | 盤點複核 |  |
| 321 | N1 分割 | L1017 常數 x1 < 0 // y1 < 0 // x1 >= W // y1 >= H) return 0.0; | src/engine.cpp:1017 | 一致 | 盤點複核 |  |
| 322 | N1 分割 | L1023 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1023 | 一致 | 盤點複核 |  |
| 323 | N1 分割 | L1024 常數 double d = (b0[ch] - 2 * bm[ch] + b1[ch]) / 255.0; | src/engine.cpp:1024 | 一致 | 盤點複核 |  |
| 324 | N1 分割 | L1027 分支 return s; | src/engine.cpp:1027 | 一致 | 盤點複核 |  |
| 325 | N1 分割 | L1029 分支 for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:1029 | 一致 | 盤點複核 |  |
| 326 | N1 分割 | L1031 分支 if (a < 0 // b < 0 // c < 0 // d < 0) continue; | src/engine.cpp:1031 | 一致 | 盤點複核 |  |
| 327 | N1 分割 | L1032 分支 if (a == c // a == b // c == d // b == d) continue; | src/engine.cpp:1032 | 一致 | 盤點複核 |  |
| 328 | N1 分割 | L1035 分支 if (a != d && b == c) mode38 = true; | src/engine.cpp:1035 | 一致 | 盤點複核 |  |
| 329 | N1 分割 | L1036 分支 else if (a == d && b != c) mode38 = false; | src/engine.cpp:1036 | 一致 | 盤點複核 |  |
| 330 | N1 分割 | L1037 分支 else if (a == d && b == c) { | src/engine.cpp:1037 | 一致 | 盤點複核 |  |
| 331 | N1 分割 | L1039 分支 for (int yy = y - 1; yy <= y; ++yy) for (int xx = x - 1; xx <= x; ++xx) { | src/engine.cpp:1039 | 一致 | 盤點複核 |  |
| 332 | N1 分割 | L1043 分支 if (diag > anti) mode38 = true; | src/engine.cpp:1043 | 一致 | 盤點複核 |  |
| 333 | N1 分割 | L1044 分支 else if (anti > diag) mode38 = false; | src/engine.cpp:1044 | 一致 | 盤點複核 |  |
| 334 | N1 分割 | L1049 分支 if (mode38) { | src/engine.cpp:1049 | 一致 | 盤點複核 |  |
| 335 | N1 分割 | L1062 分支 if (topo1 // topo2) { | src/engine.cpp:1062 | 一致 | 盤點複核 |  |
| 336 | N1 分割 | L1063 分支 if (topo1 && !topo2) | src/engine.cpp:1063 | 一致 | 盤點複核 |  |
| 337 | N1 分割 | L1065 分支 else if (!topo1 && topo2) | src/engine.cpp:1065 | 一致 | 盤點複核 |  |
| 338 | N1 分割 | L1073 分支 if (dist1 <= dist2) idmap[(size_t)cand1y * W + cand1x] = target; | src/engine.cpp:1073 | 一致 | 盤點複核 |  |
| 339 | N1 分割 | L1088 常數 float colorF[4] = {0, 0, 0, 0}; // audit15 float[4]（+152 確定） | src/engine.cpp:1088 | 一致 | 盤點複核 |  |
| 340 | N1 分割 | L1098 常數 std::vector<int> label((size_t)W * H, -1); // 僅 alpha 遮罩（原版無 palette label，audit2 | src/engine.cpp:1098 | 一致 | 盤點複核 |  |
| 341 | N1 分割 | L1099 分支 if (palette.empty()) return SegMap{label, {}}; | src/engine.cpp:1099 | 一致 | 盤點複核 |  |
| 342 | N1 分割 | L1102 分支 for (size_t i = 0; i < img.pixels.size(); ++i) label[i] = 0; | src/engine.cpp:1102 | 一致 | 盤點複核 |  |
| 343 | N1 分割 | L1123 分支 if (true) { | src/engine.cpp:1123 | 一致 | 盤點複核 |  |
| 344 | N1 分割 | L1133 分支 for (size_t i = 0; i < N; ++i) { | src/engine.cpp:1133 | 一致 | 盤點複核 |  |
| 345 | N1 分割 | L1134 分支 if (label[i] < 0) seg[i] = -1; | src/engine.cpp:1134 | 一致 | 盤點複核 |  |
| 346 | N1 分割 | L1138 分支 for (size_t i = 0; i < N; ++i) { | src/engine.cpp:1138 | 一致 | 盤點複核 |  |
| 347 | N1 分割 | L1139 分支 if (seg[i] < 0) continue; | src/engine.cpp:1139 | 一致 | 盤點複核 |  |
| 348 | N1 分割 | L1143 分支 for (int ch = 0; ch < 4; ++ch) S.sum[ch] += v[ch]; | src/engine.cpp:1143 | 一致 | 盤點複核 |  |
| 349 | N1 分割 | L1150 分支 while (redirect[root] != root) root = redirect[root]; | src/engine.cpp:1150 | 一致 | 盤點複核 |  |
| 350 | N1 分割 | L1151 分支 while (redirect[id] != root) { int nxt = redirect[id]; redirect[id] = root; id =  | src/engine.cpp:1151 | 一致 | 盤點複核 |  |
| 351 | N1 分割 | L1152 分支 return root; | src/engine.cpp:1152 | 一致 | 盤點複核 |  |
| 352 | N1 分割 | L1159 分支 for (int ch = 0; ch < 4; ++ch) A.sum[ch] += B.sum[ch]; | src/engine.cpp:1159 | 一致 | 盤點複核 |  |
| 353 | N1 分割 | L1168 分支 for (int ch = 0; ch < 4; ++ch) { A.sum[ch] -= v[ch]; B.sum[ch] += v[ch]; } | src/engine.cpp:1168 | 一致 | 盤點複核 |  |
| 354 | N1 分割 | L1176 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:1176 | 一致 | 盤點複核 |  |
| 355 | N1 分割 | L1178 分支 if (seg[i] < 0 // nseg[i] >= 0) continue; | src/engine.cpp:1178 | 一致 | 盤點複核 |  |
| 356 | N1 分割 | L1183 分支 while (!stack.empty()) { | src/engine.cpp:1183 | 一致 | 盤點複核 |  |
| 357 | N1 分割 | L1188 分支 for (int ch = 0; ch < 4; ++ch) S.sum[ch] += v[ch]; | src/engine.cpp:1188 | 一致 | 盤點複核 |  |
| 358 | N1 分割 | L1190 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:1190 | 一致 | 盤點複核 |  |
| 359 | N1 分割 | L1192 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1192 | 一致 | 盤點複核 |  |
| 360 | N1 分割 | L1194 分支 if (nseg[ni] < 0 && seg[ni] >= 0 && resolve(seg[ni]) == srcId) { | src/engine.cpp:1194 | 一致 | 盤點複核 |  |
| 361 | N1 分割 | L1217 分支 if (lambda > metric // forced) { | src/engine.cpp:1217 | 一致 | 盤點複核 |  |
| 362 | N1 分割 | L1219 分支 return true; | src/engine.cpp:1219 | 一致 | 盤點複核 |  |
| 363 | N1 分割 | L1223 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1223 | 一致 | 盤點複核 |  |
| 364 | N1 分割 | L1228 分支 if (pixelCostNorm(pix, meanC) > pixelCostNorm(pix, meanN)) { | src/engine.cpp:1228 | 一致 | 盤點複核 |  |
| 365 | N1 分割 | L1230 分支 return true; | src/engine.cpp:1230 | 一致 | 盤點複核 |  |
| 366 | N1 分割 | L1233 分支 if (pixelCostNorm(pix, meanN) > pixelCostNorm(pix, meanC)) { | src/engine.cpp:1233 | 一致 | 盤點複核 |  |
| 367 | N1 分割 | L1235 分支 return true; | src/engine.cpp:1235 | 一致 | 盤點複核 |  |
| 368 | N1 分割 | L1237 分支 return false; | src/engine.cpp:1237 | 一致 | 盤點複核 |  |
| 369 | N1 分割 | L1243 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:1243 | 一致 | 盤點複核 |  |
| 370 | N1 分割 | L1245 分支 if (seg[i] < 0) continue; | src/engine.cpp:1245 | 一致 | 盤點複核 |  |
| 371 | N1 分割 | L1247 分支 for (int d = 0; d < nDirs; ++d) { | src/engine.cpp:1247 | 一致 | 盤點複核 |  |
| 372 | N1 分割 | L1249 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1249 | 一致 | 盤點複核 |  |
| 373 | N1 分割 | L1251 分支 if (seg[ni] < 0) continue; | src/engine.cpp:1251 | 一致 | 盤點複核 |  |
| 374 | N1 分割 | L1253 分支 if (neighId == centerId) continue; | src/engine.cpp:1253 | 一致 | 盤點複核 |  |
| 375 | N1 分割 | L1254 分支 if (mode == 2) { | src/engine.cpp:1254 | 一致 | 盤點複核 |  |
| 376 | N1 分割 | L1255 分支 if (stats[centerId].n < minEff // stats[neighId].n < minEff) { | src/engine.cpp:1255 | 一致 | 盤點複核 |  |
| 377 | N1 分割 | L1267 分支 for (int iter = 0; iter < st.ep.segIterations; ++iter) { | src/engine.cpp:1267 | 一致 | 盤點複核 |  |
| 378 | N1 分割 | L1269 分支 if (st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed)) break; // au | src/engine.cpp:1269 | 一致 | 盤點複核 |  |
| 379 | N1 分割 | L1271 分支 if (st.ep.numIterBtwnRenum > 0 && (iter + 1) % st.ep.numIterBtwnRenum == 0) | src/engine.cpp:1271 | 一致 | 盤點複核 |  |
| 380 | N1 分割 | L1275 分支 if (diag) { | src/engine.cpp:1275 | 一致 | 盤點複核 |  |
| 381 | N1 分割 | L1277 分支 for (size_t i = 0; i < N; ++i) if (seg[i] >= 0) seg[i] = resolve(seg[i]); | src/engine.cpp:1277 | 一致 | 盤點複核 |  |
| 382 | N1 分割 | L1281 分支 if (st.minArea > 0) { | src/engine.cpp:1281 | 一致 | 盤點複核 |  |
| 383 | N1 分割 | L1290 分支 for (size_t id = 0; id < stats.size(); ++id) { | src/engine.cpp:1290 | 一致 | 盤點複核 |  |
| 384 | N1 分割 | L1292 分支 if (stats[id].n) | src/engine.cpp:1292 | 一致 | 盤點複核 |  |
| 385 | N1 分割 | L1293 分支 for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:1293 | 一致 | 盤點複核 |  |
| 386 | N1 分割 | L1296 分支 for (size_t i = 0; i < N; ++i) if (seg[i] >= 0) out.id[i] = resolve(seg[i]); | src/engine.cpp:1296 | 一致 | 盤點複核 |  |
| 387 | N1 分割 | L1297 分支 return out; | src/engine.cpp:1297 | 一致 | 盤點複核 |  |
| 388 | N1 分割 | L1324 分支 if (sg.paletteIndex >= 0 && sg.paletteIndex < (int)palette.size()) | src/engine.cpp:1324 | 一致 | 盤點複核 |  |
| 389 | N1 分割 | L1359 分支 for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:1359 | 一致 | 盤點複核 |  |
| 390 | N1 分割 | L1361 分支 if (id < 0 // id >= (int)rs.size()) continue; | src/engine.cpp:1361 | 一致 | 盤點複核 |  |
| 391 | N1 分割 | L1364 分支 if (recomputeColorF) { | src/engine.cpp:1364 | 一致 | 盤點複核 |  |
| 392 | N1 分割 | L1366 分支 for (int ch = 0; ch < 4; ++ch) totalS[id][ch] += v[ch]; | src/engine.cpp:1366 | 一致 | 盤點複核 |  |
| 393 | N1 分割 | L1369 分支 for (size_t id = 0; id < rs.size(); ++id) { | src/engine.cpp:1369 | 一致 | 盤點複核 |  |
| 394 | N1 分割 | L1372 分支 for (int cur : rs[id].members) { | src/engine.cpp:1372 | 一致 | 盤點複核 |  |
| 395 | N1 分割 | L1375 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:1375 | 一致 | 盤點複核 |  |
| 396 | N1 分割 | L1377 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1377 | 一致 | 盤點複核 |  |
| 397 | N1 分割 | L1379 分支 if (sm.id[ni] != (int)id) { | src/engine.cpp:1379 | 一致 | 盤點複核 |  |
| 398 | N1 分割 | L1384 分支 if (!interior) { | src/engine.cpp:1384 | 一致 | 盤點複核 |  |
| 399 | N1 分割 | L1386 分支 continue; | src/engine.cpp:1386 | 一致 | 盤點複核 |  |
| 400 | N1 分割 | L1388 分支 if (recomputeColorF) { | src/engine.cpp:1388 | 一致 | 盤點複核 |  |
| 401 | N1 分割 | L1395 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1395 | 一致 | 盤點複核 |  |
| 402 | N1 分割 | L1400 分支 if (recomputeColorF && rs[id].total > 0 && | src/engine.cpp:1400 | 一致 | 盤點複核 |  |
| 403 | N1 分割 | L1402 分支 if (rs[id].stat.n > 2) { | src/engine.cpp:1402 | 一致 | 盤點複核 |  |
| 404 | N1 分割 | L1403 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1403 | 一致 | 盤點複核 |  |
| 405 | N1 分割 | L1406 分支 for (auto& a : interiorVals) vals.push_back(a[ch]); | src/engine.cpp:1406 | 一致 | 盤點複核 |  |
| 406 | N1 分割 | L1408 常數 sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0; | src/engine.cpp:1408 | 一致 | 盤點複核 |  |
| 407 | N1 分割 | L1411 分支 for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:1411 | 一致 | 盤點複核 |  |
| 408 | N1 分割 | L1416 分支 if (recomputeColorF) { pixelCostCache.clear(); pixelCostReplaceCache.clear(); } | src/engine.cpp:1416 | 一致 | 盤點複核 |  |
| 409 | N1 分割 | L1420 分支 if (S.n <= 0) return 0.0; | src/engine.cpp:1420 | 一致 | 盤點複核 |  |
| 410 | N1 分割 | L1422 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1422 | 一致 | 盤點複核 |  |
| 411 | N1 分割 | L1424 常數 cost += std::max(0.0, c.Q[ch] - S.n * mean * mean); | src/engine.cpp:1424 | 一致 | 盤點複核 |  |
| 412 | N1 分割 | L1428 分支 return cost; | src/engine.cpp:1428 | 一致 | 盤點複核 |  |
| 413 | N1 分割 | L1436 分支 if (sid < 0 // sid >= (int)sm.segs.size() // sid == excludeSeg) return; | src/engine.cpp:1436 | 一致 | 盤點複核 |  |
| 414 | N1 分割 | L1437 分支 for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:1437 | 一致 | 盤點複核 |  |
| 415 | N1 分割 | L1438 分支 if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:1438 | 一致 | 盤點複核 |  |
| 416 | N1 分割 | L1441 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:1441 | 一致 | 盤點複核 |  |
| 417 | N1 分割 | L1443 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1443 | 一致 | 盤點複核 |  |
| 418 | N1 分割 | L1446 分支 if (nIds == 0) return 1e100; | src/engine.cpp:1446 | 一致 | 盤點複核 |  |
| 419 | N1 分割 | L1447 分支 if (!outIds) { | src/engine.cpp:1447 | 一致 | 盤點複核 |  |
| 420 | N1 分割 | L1452 分支 if (it != pixelCostCache.end()) return it->second; | src/engine.cpp:1452 | 一致 | 盤點複核 |  |
| 421 | N1 分割 | L1454 分支 for (int j = 0; j < nIds; ++j) { | src/engine.cpp:1454 | 一致 | 盤點複核 |  |
| 422 | N1 分割 | L1462 常數 + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) | src/engine.cpp:1462 | 一致 | 盤點複核 |  |
| 423 | N1 分割 | L1463 常數 + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); | src/engine.cpp:1463 | 一致 | 盤點複核 |  |
| 424 | N1 分割 | L1465 分支 return cost; | src/engine.cpp:1465 | 一致 | 盤點複核 |  |
| 425 | N1 分割 | L1468 分支 for (int j = 0; j < nIds; ++j) { | src/engine.cpp:1468 | 一致 | 盤點複核 |  |
| 426 | N1 分割 | L1476 分支 return pixelCostNorm(pix, wr.pred) | src/engine.cpp:1476 | 一致 | 盤點複核 |  |
| 427 | N1 分割 | L1477 常數 + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) | src/engine.cpp:1477 | 一致 | 盤點複核 |  |
| 428 | N1 分割 | L1478 常數 + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); | src/engine.cpp:1478 | 一致 | 盤點複核 |  |
| 429 | N1 分割 | L1488 分支 if (sid == ownSeg) sid = refSeg; | src/engine.cpp:1488 | 一致 | 盤點複核 |  |
| 430 | N1 分割 | L1489 分支 if (sid < 0 // sid >= (int)sm.segs.size()) return; | src/engine.cpp:1489 | 一致 | 盤點複核 |  |
| 431 | N1 分割 | L1490 分支 for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:1490 | 一致 | 盤點複核 |  |
| 432 | N1 分割 | L1491 分支 if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:1491 | 一致 | 盤點複核 |  |
| 433 | N1 分割 | L1494 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:1494 | 一致 | 盤點複核 |  |
| 434 | N1 分割 | L1496 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:1496 | 一致 | 盤點複核 |  |
| 435 | N1 分割 | L1499 分支 if (nIds == 0) return 1e100; | src/engine.cpp:1499 | 一致 | 盤點複核 |  |
| 436 | N1 分割 | L1507 分支 if (itc != pixelCostReplaceCache.end()) return itc->second; | src/engine.cpp:1507 | 一致 | 盤點複核 |  |
| 437 | N1 分割 | L1509 分支 for (int j = 0; j < nIds; ++j) { | src/engine.cpp:1509 | 一致 | 盤點複核 |  |
| 438 | N1 分割 | L1517 常數 + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) | src/engine.cpp:1517 | 一致 | 盤點複核 |  |
| 439 | N1 分割 | L1518 常數 + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); | src/engine.cpp:1518 | 一致 | 盤點複核 |  |
| 440 | N1 分割 | L1520 分支 return cost; | src/engine.cpp:1520 | 一致 | 盤點複核 |  |
| 441 | N1 分割 | L1532 分支 for (size_t id = 0; id < rs.size(); ++id) { | src/engine.cpp:1532 | 一致 | 盤點複核 |  |
| 442 | N1 分割 | L1533 分支 if (rs[id].dead // rs[id].total == 0 // | src/engine.cpp:1533 | 一致 | 盤點複核 |  |
| 443 | N1 分割 | L1536 分支 for (int cur : rs[id].boundarySet) { | src/engine.cpp:1536 | 一致 | 盤點複核 |  |
| 444 | N1 分割 | L1538 分支 if (nid < 0 // nid >= (int)rs.size() // nid == (int)id // | src/engine.cpp:1538 | 一致 | 盤點複核 |  |
| 445 | N1 分割 | L1541 分支 if (std::find(neighSegs.begin(), neighSegs.end(), nid) == | src/engine.cpp:1541 | 一致 | 盤點複核 |  |
| 446 | N1 分割 | L1545 分支 if (neighSegs.empty()) continue; | src/engine.cpp:1545 | 一致 | 盤點複核 |  |
| 447 | N1 分割 | L1548 分支 for (int cur : rs[id].boundarySet) { | src/engine.cpp:1548 | 一致 | 盤點複核 |  |
| 448 | N1 分割 | L1549 分支 if (sm.id[cur] < 0) continue; | src/engine.cpp:1549 | 一致 | 盤點複核 |  |
| 449 | N1 分割 | L1554 分支 for (int nid : neighSegs) { | src/engine.cpp:1554 | 一致 | 盤點複核 |  |
| 450 | N1 分割 | L1555 分支 if (rs[nid].dead) continue; | src/engine.cpp:1555 | 一致 | 盤點複核 |  |
| 451 | N1 分割 | L1557 分支 if (!visitedPairs.insert(pairKey).second) continue; | src/engine.cpp:1557 | 一致 | 盤點複核 |  |
| 452 | N1 分割 | L1560 分支 if (metric <= lambdaF) { | src/engine.cpp:1560 | 一致 | 盤點複核 |  |
| 453 | N1 分割 | L1562 分支 for (int cur : rs[id].boundarySet) { | src/engine.cpp:1562 | 一致 | 盤點複核 |  |
| 454 | N1 分割 | L1563 分支 if (sm.id[cur] < 0) continue; | src/engine.cpp:1563 | 一致 | 盤點複核 |  |
| 455 | N1 分割 | L1568 分支 if (metric < bestMetric) { bestMetric = metric; bestSeg = nid; } | src/engine.cpp:1568 | 一致 | 盤點複核 |  |
| 456 | N1 分割 | L1570 分支 if (bestSeg >= 0) { | src/engine.cpp:1570 | 一致 | 盤點複核 |  |
| 457 | N1 分割 | L1571 分支 for (int cur : rs[id].members) | src/engine.cpp:1571 | 一致 | 盤點複核 |  |
| 458 | N1 分割 | L1572 分支 if (sm.id[cur] == (int)id) sm.id[cur] = bestSeg; | src/engine.cpp:1572 | 一致 | 盤點複核 |  |
| 459 | N1 分割 | L1578 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1578 | 一致 | 盤點複核 |  |
| 460 | N1 分割 | L1588 分支 for (int cur : A.boundarySet) { | src/engine.cpp:1588 | 一致 | 盤點複核 |  |
| 461 | N1 分割 | L1589 分支 if (!B.boundarySet.insert(cur).second) { | src/engine.cpp:1589 | 一致 | 盤點複核 |  |
| 462 | N1 分割 | L1592 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:1592 | 一致 | 盤點複核 |  |
| 463 | N1 分割 | L1594 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) | src/engine.cpp:1594 | 一致 | 盤點複核 |  |
| 464 | N1 分割 | L1595 分支 continue; | src/engine.cpp:1595 | 一致 | 盤點複核 |  |
| 465 | N1 分割 | L1596 分支 if (sm.id[(size_t)ny * W + nx] != bestSeg) { | src/engine.cpp:1596 | 一致 | 盤點複核 |  |
| 466 | N1 分割 | L1600 分支 if (interior) { | src/engine.cpp:1600 | 一致 | 盤點複核 |  |
| 467 | N1 分割 | L1606 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:1606 | 一致 | 盤點複核 |  |
| 468 | N1 分割 | L1622 分支 return merges; | src/engine.cpp:1622 | 一致 | 盤點複核 |  |
| 469 | N1 分割 | L1627 分支 if (!std::getenv("VEC_DEBUG_SEG")) return; | src/engine.cpp:1627 | 一致 | 盤點複核 |  |
| 470 | N1 分割 | L1630 分支 for (int id : sm.id) if (id >= 0 && id < (int)seen.size() && !seen[id]) { seen[id | src/engine.cpp:1630 | 一致 | 盤點複核 |  |
| 471 | N1 分割 | L1635 分支 for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1635 | 一致 | 盤點複核 |  |
| 472 | N1 分割 | L1637 分支 if (!mergeLoopPass(iter + 1, iter + 1)) break; | src/engine.cpp:1637 | 一致 | 盤點複核 |  |
| 473 | N1 分割 | L1641 分支 for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1641 | 一致 | 盤點複核 |  |
| 474 | N1 分割 | L1643 分支 if (!mergeLoopPass(iter + 1, INF)) break; | src/engine.cpp:1643 | 一致 | 盤點複核 |  |
| 475 | N1 分割 | L1650 分支 for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1650 | 一致 | 盤點複核 |  |
| 476 | N1 分割 | L1652 分支 if (!mergeLoopPass(INF, INF)) break; | src/engine.cpp:1652 | 一致 | 盤點複核 |  |
| 477 | N1 分割 | L1662 分支 for (size_t id = 0; id < rs.size(); ++id) { | src/engine.cpp:1662 | 一致 | 盤點複核 |  |
| 478 | N1 分割 | L1663 分支 if ((id & 3) == 0) | src/engine.cpp:1663 | 一致 | 盤點複核 |  |
| 479 | N1 分割 | L1665 分支 if (rs[id].dead // rs[id].total == 0 // rs[id].stat.n != 0) | src/engine.cpp:1665 | 一致 | 盤點複核 |  |
| 480 | N1 分割 | L1666 分支 continue; | src/engine.cpp:1666 | 一致 | 盤點複核 |  |
| 481 | N1 分割 | L1668 分支 for (int cur : rs[id].boundarySet) | src/engine.cpp:1668 | 一致 | 盤點複核 |  |
| 482 | N1 分割 | L1669 分支 if (sm.id[cur] == (int)id) remaining.push_back(cur); | src/engine.cpp:1669 | 一致 | 盤點複核 |  |
| 483 | N1 分割 | L1670 分支 if (remaining.empty()) continue; | src/engine.cpp:1670 | 一致 | 盤點複核 |  |
| 484 | N1 分割 | L1672 分支 for (int cur : remaining) { | src/engine.cpp:1672 | 一致 | 盤點複核 |  |
| 485 | N1 分割 | L1675 分支 return nx >= 0 && ny >= 0 && nx < W && ny < H && | src/engine.cpp:1675 | 一致 | 盤點複核 |  |
| 486 | N1 分割 | L1678 分支 if (same(cx, cy - 1) // same(cx, cy + 1)) axisHits++; | src/engine.cpp:1678 | 一致 | 盤點複核 |  |
| 487 | N1 分割 | L1679 分支 if (same(cx - 1, cy) // same(cx + 1, cy)) axisHits++; | src/engine.cpp:1679 | 一致 | 盤點複核 |  |
| 488 | N1 分割 | L1681 分支 if ((double)axisHits / (double)remaining.size() > 1.2) continue; | src/engine.cpp:1681 | 一致 | 盤點複核 |  |
| 489 | N1 分割 | L1682 分支 while (!remaining.empty()) { | src/engine.cpp:1682 | 一致 | 盤點複核 |  |
| 490 | N1 分割 | L1685 分支 for (int cur : remaining) { | src/engine.cpp:1685 | 一致 | 盤點複核 |  |
| 491 | N1 分割 | L1690 分支 if (!ids.empty() && newCost - oldCost < beachLambdaF) { | src/engine.cpp:1690 | 一致 | 盤點複核 |  |
| 492 | N1 分割 | L1692 分支 for (size_t j = 1; j < ws.size(); ++j) | src/engine.cpp:1692 | 一致 | 盤點複核 |  |
| 493 | N1 分割 | L1693 分支 if (ws[j] > ws[best]) best = (int)j; | src/engine.cpp:1693 | 一致 | 盤點複核 |  |
| 494 | N1 分割 | L1697 分支 if (!done) keep.push_back(cur); | src/engine.cpp:1697 | 一致 | 盤點複核 |  |
| 495 | N1 分割 | L1700 分支 if (!moved) break; | src/engine.cpp:1700 | 一致 | 盤點複核 |  |
| 496 | N1 分割 | L1708 分支 for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:1708 | 一致 | 盤點複核 |  |
| 497 | N1 分割 | L1710 分支 if (!mergeLoopPass(4, INF)) break; | src/engine.cpp:1710 | 一致 | 盤點複核 |  |
| 498 | N1 分割 | L1721 分支 if (palette.empty()) return; | src/engine.cpp:1721 | 一致 | 盤點複核 |  |
| 499 | N1 分割 | L1722 分支 for (auto& sg : sm.segs) { | src/engine.cpp:1722 | 一致 | 盤點複核 |  |
| 500 | N1 分割 | L1723 分支 if (sg.total == 0 // sg.paletteIndex >= 0) continue; | src/engine.cpp:1723 | 一致 | 盤點複核 |  |
| 501 | N1 分割 | L1725 分支 for (size_t pi = 0; pi < palette.size(); ++pi) { | src/engine.cpp:1725 | 一致 | 盤點複核 |  |
| 502 | N1 分割 | L1728 分支 if (d < bestD) { bestD = d; best = (int)pi; } | src/engine.cpp:1728 | 一致 | 盤點複核 |  |
| 503 | N2 平滑/GM/CG | L1913 分支 if (!n) return 0; // 原版 exit，函式庫層改回傳（明示偏離） | src/engine.cpp:1913 | 一致 | 盤點複核 |  |
| 504 | N2 平滑/GM/CG | L1915 分支 if (clampFn) clampFn(x); | src/engine.cpp:1915 | 一致 | 盤點複核 |  |
| 505 | N2 平滑/GM/CG | L1919 分支 for (int i = 0; i < n; ++i) d[i] = -g[i]; | src/engine.cpp:1919 | 一致 | 盤點複核 |  |
| 506 | N2 平滑/GM/CG | L1927 分支 for (int i = 0; i < n; ++i) xt[i] = base[i] + t * d[i]; | src/engine.cpp:1927 | 一致 | 盤點複核 |  |
| 507 | N2 平滑/GM/CG | L1928 分支 if (clampFn) clampFn(xt); // 試探步亦 afterMove clamp（B#42） | src/engine.cpp:1928 | 一致 | 盤點複核 |  |
| 508 | N2 平滑/GM/CG | L1929 分支 return fg(xt, nullptr); | src/engine.cpp:1929 | 一致 | 盤點複核 |  |
| 509 | N2 平滑/GM/CG | L1934 分支 if (cs.maxStep > 0 && maxD * eps > cs.maxStep) eps = cs.maxStep / maxD; | src/engine.cpp:1934 | 一致 | 盤點複核 |  |
| 510 | N2 平滑/GM/CG | L1937 分支 for (int sub = 0; sub < std::max(1, cs.quadMaxIter); ++sub) { | src/engine.cpp:1937 | 一致 | 盤點複核 |  |
| 511 | N2 平滑/GM/CG | L1941 分支 if (f1 < bestF) { bestF = f1; bestT = eps; } | src/engine.cpp:1941 | 一致 | 盤點複核 |  |
| 512 | N2 平滑/GM/CG | L1942 分支 if (f2 < bestF) { bestF = f2; bestT = 2 * eps; } | src/engine.cpp:1942 | 一致 | 盤點複核 |  |
| 513 | N2 平滑/GM/CG | L1944 分支 if (a > 0) { | src/engine.cpp:1944 | 一致 | 盤點複核 |  |
| 514 | N2 平滑/GM/CG | L1946 分支 if (cs.maxStep > 0 && std::fabs(delta) * maxD > cs.maxStep) | src/engine.cpp:1946 | 一致 | 盤點複核 |  |
| 515 | N2 平滑/GM/CG | L1948 分支 if (delta != 0) { | src/engine.cpp:1948 | 一致 | 盤點複核 |  |
| 516 | N2 平滑/GM/CG | L1950 分支 if (fq < bestF) { bestF = fq; bestT = 2 * eps + delta; } | src/engine.cpp:1950 | 一致 | 盤點複核 |  |
| 517 | N2 平滑/GM/CG | L1953 分支 for (int i = 0; i < n; ++i) x[i] = base[i] + bestT * d[i]; | src/engine.cpp:1953 | 一致 | 盤點複核 |  |
| 518 | N2 平滑/GM/CG | L1954 分支 if (clampFn) clampFn(x); | src/engine.cpp:1954 | 一致 | 盤點複核 |  |
| 519 | N2 平滑/GM/CG | L1957 常數 eps = std::min(cs.maxEps, std::max(cs.minEps, eps * 0.5)); | src/engine.cpp:1957 | 一致 | 盤點複核 |  |
| 520 | N2 平滑/GM/CG | L1958 分支 if (!(f0 != 0 && (f0 - bestF) / f0 > cs.quadRelTol)) break; | src/engine.cpp:1958 | 一致 | 盤點複核 |  |
| 521 | N2 平滑/GM/CG | L1960 分支 if (cs.useEpsFromStep) | src/engine.cpp:1960 | 一致 | 盤點複核 |  |
| 522 | N2 平滑/GM/CG | L1965 分支 if (updateLearned) { | src/engine.cpp:1965 | 一致 | 盤點複核 |  |
| 523 | N2 平滑/GM/CG | L1966 分支 if (iter == 0) opt.learnedStep = totalStep; | src/engine.cpp:1966 | 一致 | 盤點複核 |  |
| 524 | N2 平滑/GM/CG | L1969 分支 return totalStep; | src/engine.cpp:1969 | 一致 | 盤點複核 |  |
| 525 | N2 平滑/GM/CG | L1971 分支 for (int iter = 0; iter < cs.maxIter; ++iter) { | src/engine.cpp:1971 | 一致 | 盤點複核 |  |
| 526 | N2 平滑/GM/CG | L1972 分支 if (cs.lineType == 5 && period > 0) { | src/engine.cpp:1972 | 一致 | 盤點複核 |  |
| 527 | N2 平滑/GM/CG | L1974 分支 if (counter < cs.seeingSteps) { | src/engine.cpp:1974 | 一致 | 盤點複核 |  |
| 528 | N2 平滑/GM/CG | L1982 分支 if (cs.maxStep > 0 && std::fabs(step) * maxD > cs.maxStep) | src/engine.cpp:1982 | 一致 | 盤點複核 |  |
| 529 | N2 平滑/GM/CG | L1984 常數 step *= 0.8; // 硬編碼（確定），先夾後乘 | src/engine.cpp:1984 | 一致 | 盤點複核 |  |
| 530 | N2 平滑/GM/CG | L1985 分支 for (int i = 0; i < n; ++i) x[i] += step * d[i]; | src/engine.cpp:1985 | 一致 | 盤點複核 |  |
| 531 | N2 平滑/GM/CG | L1986 分支 if (clampFn) clampFn(x); | src/engine.cpp:1986 | 一致 | 盤點複核 |  |
| 532 | N2 平滑/GM/CG | L1988 分支 if (!std::isfinite(fNew) // fNew > fOld) { // 嚴格大於失敗（確定）；audit5防護:非有限亦回退 | src/engine.cpp:1988 | 一致 | 盤點複核 |  |
| 533 | N2 平滑/GM/CG | L2008 分支 if (f == fBefore) break; | src/engine.cpp:2008 | 一致 | 盤點複核 |  |
| 534 | N2 平滑/GM/CG | L2012 分支 if (endOfIteration) endOfIteration(iter, x, f, fPrev, d, g); | src/engine.cpp:2012 | 一致 | 盤點複核 |  |
| 535 | N2 平滑/GM/CG | L2018 分支 if (opt.knockCount > cs.knockOut && iter > cs.minIter) break; | src/engine.cpp:2018 | 一致 | 盤點複核 |  |
| 536 | N2 平滑/GM/CG | L2023 分支 for (int i = 0; i < n; ++i) { d[i] = beta * d[i] - g[i]; dg += d[i] * g[i]; } | src/engine.cpp:2023 | 一致 | 盤點複核 |  |
| 537 | N2 平滑/GM/CG | L2024 分支 if (-dg <= 0 // (cs.restart > 0 && iter % cs.restart == 0)) | src/engine.cpp:2024 | 一致 | 盤點複核 |  |
| 538 | N2 平滑/GM/CG | L2025 分支 for (int i = 0; i < n; ++i) d[i] = -g[i]; | src/engine.cpp:2025 | 一致 | 盤點複核 |  |
| 539 | N2 平滑/GM/CG | L2029 分支 return fg(x, nullptr); | src/engine.cpp:2029 | 一致 | 盤點複核 |  |
| 540 | N2 平滑/GM/CG | L2046 分支 if (C >= 0.611194) { | src/engine.cpp:2046 | 一致 | 盤點複核 |  |
| 541 | N2 平滑/GM/CG | L2047 分支 if (M >= 0.5) { | src/engine.cpp:2047 | 一致 | 盤點複核 |  |
| 542 | N2 平滑/GM/CG | L2048 分支 if (!(m < 0.097537)) return false; | src/engine.cpp:2048 | 一致 | 盤點複核 |  |
| 543 | N2 平滑/GM/CG | L2049 分支 if (C < 1.42496 && T >= 0.122841 && S >= 0.445642) return F < 0.0046405; | src/engine.cpp:2049 | 一致 | 盤點複核 |  |
| 544 | N2 平滑/GM/CG | L2050 分支 return true; | src/engine.cpp:2050 | 一致 | 盤點複核 |  |
| 545 | N2 平滑/GM/CG | L2052 分支 return C >= 1.72002; | src/engine.cpp:2052 | 一致 | 盤點複核 |  |
| 546 | N2 平滑/GM/CG | L2054 分支 if (!(C >= 0.282594 && S < 0.322933)) return false; | src/engine.cpp:2054 | 一致 | 盤點複核 |  |
| 547 | N2 平滑/GM/CG | L2055 分支 if (S >= 0.0286571 && C < 0.483023) return T < 0.00209524; | src/engine.cpp:2055 | 一致 | 盤點複核 |  |
| 548 | N2 平滑/GM/CG | L2056 分支 return true; | src/engine.cpp:2056 | 一致 | 盤點複核 |  |
| 549 | N2 平滑/GM/CG | L2074 常數 int chain = -1; int segCount = 0; // checkInsert 排除條件用（B#106） | src/engine.cpp:2074 | 一致 | 盤點複核 |  |
| 550 | N2 平滑/GM/CG | L2088 分支 if (pi < 0 // pi >= (int)palette.size()) return false; | src/engine.cpp:2088 | 一致 | 盤點複核 |  |
| 551 | N2 平滑/GM/CG | L2090 分支 return true; | src/engine.cpp:2090 | 一致 | 盤點複核 |  |
| 552 | N2 平滑/GM/CG | L2096 分支 if (!(flags & 1)) return -1; | src/engine.cpp:2096 | 一致 | 盤點複核 |  |
| 553 | N2 平滑/GM/CG | L2097 分支 if (flags & 0x100) { // 垂直格線 | src/engine.cpp:2097 | 一致 | 盤點複核 |  |
| 554 | N2 平滑/GM/CG | L2099 分支 return (float)(x == (double)i ? 4.0 - dy : 1.0 + dy); | src/engine.cpp:2099 | 一致 | 盤點複核 |  |
| 555 | N2 平滑/GM/CG | L2102 分支 return (float)(y == (double)j ? dx : 3.0 - dx); | src/engine.cpp:2102 | 一致 | 盤點複核 |  |
| 556 | N2 平滑/GM/CG | L2111 分支 if (reg < 0) return; | src/engine.cpp:2111 | 一致 | 盤點複核 |  |
| 557 | N2 平滑/GM/CG | L2115 分支 if (i < 0 // j < 0 // i >= W // j >= H) return; // 越界丟棄（確定） | src/engine.cpp:2115 | 一致 | 盤點複核 |  |
| 558 | N2 平滑/GM/CG | L2129 分支 if (onV && onH) { fl = 391; if (dx < 0) i--; if (dy < 0) j--; } | src/engine.cpp:2129 | 一致 | 盤點複核 |  |
| 559 | N2 平滑/GM/CG | L2130 分支 else if (onV) { fl = 261; if (dx < 0) i--; } | src/engine.cpp:2130 | 一致 | 盤點複核 |  |
| 560 | N2 平滑/GM/CG | L2131 分支 else if (onH) { fl = 133; if (dy < 0) j--; } | src/engine.cpp:2131 | 一致 | 盤點複核 |  |
| 561 | N2 平滑/GM/CG | L2136 分支 for (int guard = 0; guard < 100000; ++guard) { | src/engine.cpp:2136 | 一致 | 盤點複核 |  |
| 562 | N2 平滑/GM/CG | L2137 常數 double tx = 2.0, ty = 2.0, nextBx = bx, nextBy = by; | src/engine.cpp:2137 | 一致 | 盤點複核 |  |
| 563 | N2 平滑/GM/CG | L2138 分支 if (dx > 0) { nextBx = std::floor(bx) + 1; tx = (nextBx - p0.x) / dx; } | src/engine.cpp:2138 | 一致 | 盤點複核 |  |
| 564 | N2 平滑/GM/CG | L2139 分支 else if (dx < 0) { nextBx = std::ceil(bx) - 1; tx = (nextBx - p0.x) / dx; } | src/engine.cpp:2139 | 一致 | 盤點複核 |  |
| 565 | N2 平滑/GM/CG | L2140 分支 if (dy > 0) { nextBy = std::floor(by) + 1; ty = (nextBy - p0.y) / dy; } | src/engine.cpp:2140 | 一致 | 盤點複核 |  |
| 566 | N2 平滑/GM/CG | L2141 分支 else if (dy < 0) { nextBy = std::ceil(by) - 1; ty = (nextBy - p0.y) / dy; } | src/engine.cpp:2141 | 一致 | 盤點複核 |  |
| 567 | N2 平滑/GM/CG | L2142 分支 if (tx >= 1.0 && ty >= 1.0) break; | src/engine.cpp:2142 | 一致 | 盤點複核 |  |
| 568 | N2 平滑/GM/CG | L2145 分支 if (ty > tx) { // 垂直格線 | src/engine.cpp:2145 | 一致 | 盤點複核 |  |
| 569 | N2 平滑/GM/CG | L2148 常數 fl = 257; | src/engine.cpp:2148 | 一致 | 盤點複核 |  |
| 570 | N2 平滑/GM/CG | L2152 常數 fl = 129; | src/engine.cpp:2152 | 一致 | 盤點複核 |  |
| 571 | N2 平滑/GM/CG | L2156 分支 if (cur.x == (double)i && cur.y == (double)j) { | src/engine.cpp:2156 | 一致 | 盤點複核 |  |
| 572 | N2 平滑/GM/CG | L2157 常數 push(i, j, cur, 387); push(i - 1, j, cur, 387); | src/engine.cpp:2157 | 一致 | 盤點複核 |  |
| 573 | N2 平滑/GM/CG | L2158 常數 push(i, j - 1, cur, 387); push(i - 1, j - 1, cur, 387); | src/engine.cpp:2158 | 一致 | 盤點複核 |  |
| 574 | N2 平滑/GM/CG | L2159 常數 } else if (fl == 257) { | src/engine.cpp:2159 | 一致 | 盤點複核 |  |
| 575 | N2 平滑/GM/CG | L2168 分支 if (onV // onH) { | src/engine.cpp:2168 | 一致 | 盤點複核 |  |
| 576 | N2 平滑/GM/CG | L2171 分支 if (onV && onH) { fl = 407; if (dx > 0) i--; if (dy > 0) j--; } | src/engine.cpp:2171 | 一致 | 盤點複核 |  |
| 577 | N2 平滑/GM/CG | L2172 分支 else if (onV) { fl = 277; if (dx > 0) i--; } | src/engine.cpp:2172 | 一致 | 盤點複核 |  |
| 578 | N2 平滑/GM/CG | L2173 常數 else { fl = 149; if (dy > 0) j--; } | src/engine.cpp:2173 | 一致 | 盤點複核 |  |
| 579 | N2 平滑/GM/CG | L2182 分支 for (size_t ci = 0; ci < chains.size(); ++ci) { | src/engine.cpp:2182 | 一致 | 盤點複核 |  |
| 580 | N2 平滑/GM/CG | L2185 分支 if (segCount <= 0) continue; | src/engine.cpp:2185 | 一致 | 盤點複核 |  |
| 581 | N2 平滑/GM/CG | L2187 分支 for (int i = 0; i < segCount; ++i) { | src/engine.cpp:2187 | 一致 | 盤點複核 |  |
| 582 | N2 平滑/GM/CG | L2190 分支 if (i == 0) { cum[i] = 0; continue; } | src/engine.cpp:2190 | 一致 | 盤點複核 |  |
| 583 | N2 平滑/GM/CG | L2192 分支 while (d > PI) d -= 2 * PI; | src/engine.cpp:2192 | 一致 | 盤點複核 |  |
| 584 | N2 平滑/GM/CG | L2193 分支 while (d < -PI) d += 2 * PI; // audit3 B#113 d=-pi 保留 | src/engine.cpp:2193 | 一致 | 盤點複核 |  |
| 585 | N2 平滑/GM/CG | L2199 分支 if (chains[ci].closed && flaggedRegs) { | src/engine.cpp:2199 | 一致 | 盤點複核 |  |
| 586 | N2 平滑/GM/CG | L2201 分支 while (d > PI) d -= 2 * PI; | src/engine.cpp:2201 | 一致 | 盤點複核 |  |
| 587 | N2 平滑/GM/CG | L2202 分支 while (d < -PI) d += 2 * PI; | src/engine.cpp:2202 | 一致 | 盤點複核 |  |
| 588 | N2 平滑/GM/CG | L2204 分支 if (std::fabs(std::fabs(total) - 2 * PI) > 0.001) { | src/engine.cpp:2204 | 一致 | 盤點複核 |  |
| 589 | N2 平滑/GM/CG | L2205 分支 if (total > 0.001) { | src/engine.cpp:2205 | 一致 | 盤點複核 |  |
| 590 | N2 平滑/GM/CG | L2206 分支 if (chains[ci].labelRight >= 0) flaggedRegs->insert(chains[ci].segRight >= 0 ? ch | src/engine.cpp:2206 | 一致 | 盤點複核 |  |
| 591 | N2 平滑/GM/CG | L2207 常數 } else if (total < -0.001) { | src/engine.cpp:2207 | 一致 | 盤點複核 |  |
| 592 | N2 平滑/GM/CG | L2208 分支 if (chains[ci].labelLeft >= 0) flaggedRegs->insert(chains[ci].segLeft >= 0 ? chai | src/engine.cpp:2208 | 一致 | 盤點複核 |  |
| 593 | N2 平滑/GM/CG | L2210 分支 if (chains[ci].labelRight >= 0) flaggedRegs->insert(chains[ci].segRight >= 0 ? ch | src/engine.cpp:2210 | 一致 | 盤點複核 |  |
| 594 | N2 平滑/GM/CG | L2211 分支 if (chains[ci].labelLeft >= 0) flaggedRegs->insert(chains[ci].segLeft >= 0 ? chai | src/engine.cpp:2211 | 一致 | 盤點複核 |  |
| 595 | N2 平滑/GM/CG | L2215 分支 for (int i = 0; i < segCount; ++i) { | src/engine.cpp:2215 | 一致 | 盤點複核 |  |
| 596 | N2 平滑/GM/CG | L2225 分支 for (int k = 0; k < segCount; ++k) { | src/engine.cpp:2225 | 一致 | 盤點複核 |  |
| 597 | N2 平滑/GM/CG | L2230 分支 if (k > 0) { | src/engine.cpp:2230 | 一致 | 盤點複核 |  |
| 598 | N2 平滑/GM/CG | L2232 分支 while (d > PI) d -= 2 * PI; | src/engine.cpp:2232 | 一致 | 盤點複核 |  |
| 599 | N2 平滑/GM/CG | L2233 分支 while (d < -PI) d += 2 * PI; | src/engine.cpp:2233 | 一致 | 盤點複核 |  |
| 600 | N2 平滑/GM/CG | L2243 分支 for (auto& ch : chains) { | src/engine.cpp:2243 | 一致 | 盤點複核 |  |
| 601 | N2 平滑/GM/CG | L2246 分支 if (rr >= 0 && rr < (int)regNodes.size()) regNodes[rr] += (int)ch.pts.size(); | src/engine.cpp:2246 | 一致 | 盤點複核 |  |
| 602 | N2 平滑/GM/CG | L2247 分支 if (rl >= 0 && rl < (int)regNodes.size()) regNodes[rl] += (int)ch.pts.size(); | src/engine.cpp:2247 | 一致 | 盤點複核 |  |
| 603 | N2 平滑/GM/CG | L2250 分支 for (int j = 0; j < H; ++j) for (int i = 0; i < W; ++i) { | src/engine.cpp:2250 | 一致 | 盤點複核 |  |
| 604 | N2 平滑/GM/CG | L2254 分支 if (cell.empty()) { | src/engine.cpp:2254 | 一致 | 盤點複核 |  |
| 605 | N2 平滑/GM/CG | L2263 分支 if (pi >= 0 && pi < (int)palette.size()) colorNorm(palette[pi], hard); | src/engine.cpp:2263 | 一致 | 盤點複核 |  |
| 606 | N2 平滑/GM/CG | L2264 分支 for (int ch = 0; ch < 4; ++ch) { double d = hard[ch] - obs[ch]; E += 0.5 * d * d; | src/engine.cpp:2264 | 一致 | 盤點複核 |  |
| 607 | N2 平滑/GM/CG | L2265 分支 continue; | src/engine.cpp:2265 | 一致 | 盤點複核 |  |
| 608 | N2 平滑/GM/CG | L2276 分支 for (auto& c : cell) { | src/engine.cpp:2276 | 一致 | 盤點複核 |  |
| 609 | N2 平滑/GM/CG | L2277 分支 if (runs.empty() // runs.back().first != c.reg) | src/engine.cpp:2277 | 一致 | 盤點複核 |  |
| 610 | N2 平滑/GM/CG | L2283 分支 for (size_t ri = 0; ri < runs.size(); ++ri) { | src/engine.cpp:2283 | 一致 | 盤點複核 |  |
| 611 | N2 平滑/GM/CG | L2286 分支 if (crumbs.size() >= 2) { | src/engine.cpp:2286 | 一致 | 盤點複核 |  |
| 612 | N2 平滑/GM/CG | L2290 分支 if (cur.id > nxt.id) dAng += 2 * PI; | src/engine.cpp:2290 | 一致 | 盤點複核 |  |
| 613 | N2 平滑/GM/CG | L2294 常數 c.flags = 395; c.id = -2; c.reg = cur.reg; | src/engine.cpp:2294 | 一致 | 盤點複核 |  |
| 614 | N2 平滑/GM/CG | L2300 分支 if (dAng >= 0) { | src/engine.cpp:2300 | 一致 | 盤點複核 |  |
| 615 | N2 平滑/GM/CG | L2302 分支 for (int cs = (int)std::floor(s0) + 1; cs < (int)hi; ++cs) | src/engine.cpp:2302 | 一致 | 盤點複核 |  |
| 616 | N2 平滑/GM/CG | L2306 分支 for (int cs = (int)std::ceil(s0) - 1; cs > (int)lo; --cs) | src/engine.cpp:2306 | 一致 | 盤點複核 |  |
| 617 | N2 平滑/GM/CG | L2310 分支 for (size_t k = 0; k + 1 < crumbs.size(); ++k) { | src/engine.cpp:2310 | 一致 | 盤點複核 |  |
| 618 | N2 平滑/GM/CG | L2318 分支 if (!((cur.flags & 1) && (nxt.flags & 1))) continue; | src/engine.cpp:2318 | 一致 | 盤點複核 |  |
| 619 | N2 平滑/GM/CG | L2319 分支 if (cur.chain == nxt.chain && cur.id == nxt.id) continue; | src/engine.cpp:2319 | 一致 | 盤點複核 |  |
| 620 | N2 平滑/GM/CG | L2320 分支 if (cur.chain == nxt.chain && cur.segCount > 0 && | src/engine.cpp:2320 | 一致 | 盤點複核 |  |
| 621 | N2 平滑/GM/CG | L2322 分支 if ((cur.flags & 2) && (nxt.flags & 2) && | src/engine.cpp:2322 | 一致 | 盤點複核 |  |
| 622 | N2 平滑/GM/CG | L2330 分支 if ((last.flags & 1) && (first.flags & 1) && | src/engine.cpp:2330 | 一致 | 盤點複核 |  |
| 623 | N2 平滑/GM/CG | L2338 分支 if (closed.size() > 2 // (isTail && closed.size() == 2)) | src/engine.cpp:2338 | 一致 | 盤點複核 |  |
| 624 | N2 平滑/GM/CG | L2341 分支 for (auto& kv : fragList) { | src/engine.cpp:2341 | 一致 | 盤點複核 |  |
| 625 | N2 平滑/GM/CG | L2344 分支 for (size_t k = 0; k < poly.size(); ++k) { | src/engine.cpp:2344 | 一致 | 盤點複核 |  |
| 626 | N2 平滑/GM/CG | L2351 分支 if (cov < 0 && reg >= 0 && reg < (int)regNodes.size() && regNodes[reg] >= 5) | src/engine.cpp:2351 | 一致 | 盤點複核 |  |
| 627 | N2 平滑/GM/CG | L2356 分支 if (regColor(reg, col)) | src/engine.cpp:2356 | 一致 | 盤點複核 |  |
| 628 | N2 平滑/GM/CG | L2357 分支 for (int ch = 0; ch < 4; ++ch) rendered[ch] += cov * col[ch]; | src/engine.cpp:2357 | 一致 | 盤點複核 |  |
| 629 | N2 平滑/GM/CG | L2364 常數 bool bad = negBad // std::fabs(sumCov - 1.0) > 0.001 // fragList.size() > 10; | src/engine.cpp:2364 | 一致 | 盤點複核 |  |
| 630 | N2 平滑/GM/CG | L2365 分支 if (bad) { | src/engine.cpp:2365 | 一致 | 盤點複核 |  |
| 631 | N2 平滑/GM/CG | L2366 分支 if (flaggedRegs) | src/engine.cpp:2366 | 一致 | 盤點複核 |  |
| 632 | N2 平滑/GM/CG | L2367 分支 for (auto& kv : fragList) | src/engine.cpp:2367 | 一致 | 盤點複核 |  |
| 633 | N2 平滑/GM/CG | L2368 分支 if (kv.first >= 0) flaggedRegs->insert(kv.first); | src/engine.cpp:2368 | 一致 | 盤點複核 |  |
| 634 | N2 平滑/GM/CG | L2369 分支 continue; | src/engine.cpp:2369 | 一致 | 盤點複核 |  |
| 635 | N2 平滑/GM/CG | L2371 分支 for (int ch = 0; ch < 4; ++ch) { double d = rendered[ch] - obs[ch]; E += 0.5 * d  | src/engine.cpp:2371 | 一致 | 盤點複核 |  |
| 636 | N2 平滑/GM/CG | L2376 分支 if (addGrad) { | src/engine.cpp:2376 | 一致 | 盤點複核 |  |
| 637 | N2 平滑/GM/CG | L2378 分支 for (int ch = 0; ch < 4; ++ch) resid[ch] = rendered[ch] - obs[ch]; | src/engine.cpp:2378 | 一致 | 盤點複核 |  |
| 638 | N2 平滑/GM/CG | L2381 分支 if (c.id < 0 // c.chain < 0) return; | src/engine.cpp:2381 | 一致 | 盤點複核 |  |
| 639 | N2 平滑/GM/CG | L2383 分支 if (c.flags & 0x10) { e0 = c.idxB; e1 = c.idxNext; } | src/engine.cpp:2383 | 一致 | 盤點複核 |  |
| 640 | N2 平滑/GM/CG | L2384 分支 if (e0 < 0) return; | src/engine.cpp:2384 | 一致 | 盤點複核 |  |
| 641 | N2 平滑/GM/CG | L2385 分支 if (!(c.flags & 1)) { | src/engine.cpp:2385 | 一致 | 盤點複核 |  |
| 642 | N2 平滑/GM/CG | L2388 分支 return; | src/engine.cpp:2388 | 一致 | 盤點複核 |  |
| 643 | N2 平滑/GM/CG | L2390 分支 if (e1 < 0) return; | src/engine.cpp:2390 | 一致 | 盤點複核 |  |
| 644 | N2 平滑/GM/CG | L2394 分支 if (((c.flags & 0x80) // p0.x == p1.x) && p0.y != p1.y) { | src/engine.cpp:2394 | 一致 | 盤點複核 |  |
| 645 | N2 平滑/GM/CG | L2406 分支 if (std::fabs(denom) < 0.001 // !std::isfinite(denom)) return; | src/engine.cpp:2406 | 一致 | 盤點複核 |  |
| 646 | N2 平滑/GM/CG | L2416 分支 for (auto& kv : fragList) { | src/engine.cpp:2416 | 一致 | 盤點複核 |  |
| 647 | N2 平滑/GM/CG | L2419 分支 if (!regColor(reg, col)) continue; | src/engine.cpp:2419 | 一致 | 盤點複核 |  |
| 648 | N2 平滑/GM/CG | L2421 分支 for (int ch = 0; ch < 4; ++ch) scalar += col[ch] * resid[ch]; | src/engine.cpp:2421 | 一致 | 盤點複核 |  |
| 649 | N2 平滑/GM/CG | L2422 常數 scalar *= 0.5; | src/engine.cpp:2422 | 一致 | 盤點複核 |  |
| 650 | N2 平滑/GM/CG | L2424 分支 for (size_t k = 0; k < poly.size(); ++k) { | src/engine.cpp:2424 | 一致 | 盤點複核 |  |
| 651 | N2 平滑/GM/CG | L2427 常數 contrib(cur, nxt, 1.0, scalar); | src/engine.cpp:2427 | 一致 | 盤點複核 |  |
| 652 | N2 平滑/GM/CG | L2428 常數 contrib(nxt, cur, -1.0, scalar); | src/engine.cpp:2428 | 一致 | 盤點複核 |  |
| 653 | N2 平滑/GM/CG | L2433 分支 return E; | src/engine.cpp:2433 | 一致 | 盤點複核 |  |
| 654 | N2 平滑/GM/CG | L2456 分支 for (size_t ci = 0; ci < chains.size(); ++ci) { | src/engine.cpp:2456 | 一致 | 盤點複核 |  |
| 655 | N2 平滑/GM/CG | L2459 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:2459 | 一致 | 盤點複核 |  |
| 656 | N2 平滑/GM/CG | L2460 分支 if (!chains[ci].closed && (i == 0 // i == n - 1)) { | src/engine.cpp:2460 | 一致 | 盤點複核 |  |
| 657 | N2 平滑/GM/CG | L2462 常數 long long key = (llround(p.x) + 100000) * 1000000LL + | src/engine.cpp:2462 | 一致 | 盤點複核 |  |
| 658 | N2 平滑/GM/CG | L2463 常數 (llround(p.y) + 100000); | src/engine.cpp:2463 | 一致 | 盤點複核 |  |
| 659 | N2 平滑/GM/CG | L2466 分支 if (it == endpointVar.end()) { | src/engine.cpp:2466 | 一致 | 盤點複核 |  |
| 660 | N2 平滑/GM/CG | L2474 分支 continue; | src/engine.cpp:2474 | 一致 | 盤點複核 |  |
| 661 | N2 平滑/GM/CG | L2481 分支 if (vars.empty()) return; | src/engine.cpp:2481 | 一致 | 盤點複核 |  |
| 662 | N2 平滑/GM/CG | L2483 分支 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2483 | 一致 | 盤點複核 |  |
| 663 | N2 平滑/GM/CG | L2490 分支 if (vid >= 0) return {xv[vid*2], xv[vid*2+1]}; | src/engine.cpp:2490 | 一致 | 盤點複核 |  |
| 664 | N2 平滑/GM/CG | L2491 分支 return chains[ci].pts[idx]; | src/engine.cpp:2491 | 一致 | 盤點複核 |  |
| 665 | N2 平滑/GM/CG | L2501 分支 for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) { | src/engine.cpp:2501 | 一致 | 盤點複核 |  |
| 666 | N2 平滑/GM/CG | L2503 分支 if (label[i] < 0 // comp[i] >= 0) continue; | src/engine.cpp:2503 | 一致 | 盤點複核 |  |
| 667 | N2 平滑/GM/CG | L2507 分支 while (!stack.empty()) { | src/engine.cpp:2507 | 一致 | 盤點複核 |  |
| 668 | N2 平滑/GM/CG | L2511 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:2511 | 一致 | 盤點複核 |  |
| 669 | N2 平滑/GM/CG | L2513 分支 if (nx < 0 // ny < 0 // nx >= img.width // ny >= img.height) continue; | src/engine.cpp:2513 | 一致 | 盤點複核 |  |
| 670 | N2 平滑/GM/CG | L2515 分支 if (comp[ni] < 0 && label[ni] == label[i]) { comp[ni] = id; stack.push_back((int) | src/engine.cpp:2515 | 一致 | 盤點複核 |  |
| 671 | N2 平滑/GM/CG | L2562 分支 if (!c.closed && (idx == 0 // idx == (int)c.pts.size() - 1)) { | src/engine.cpp:2562 | 一致 | 盤點複核 |  |
| 672 | N2 平滑/GM/CG | L2564 常數 key = (kx + 100000) * 1000000LL + (ky + 100000); | src/engine.cpp:2564 | 一致 | 盤點複核 |  |
| 673 | N2 平滑/GM/CG | L2569 分支 if (it != nodeByKey.end()) return it->second; | src/engine.cpp:2569 | 一致 | 盤點複核 |  |
| 674 | N2 平滑/GM/CG | L2573 分支 return id; | src/engine.cpp:2573 | 一致 | 盤點複核 |  |
| 675 | N2 平滑/GM/CG | L2577 分支 for (int ci = 0; ci < (int)chains.size(); ++ci) { | src/engine.cpp:2577 | 一致 | 盤點複核 |  |
| 676 | N2 平滑/GM/CG | L2579 分支 if (chains[ci].compLeft != chains[ci].compRight) | src/engine.cpp:2579 | 一致 | 盤點複核 |  |
| 677 | N2 平滑/GM/CG | L2585 分支 return u.second ? c.pts[n - 1 - k] : c.pts[k]; | src/engine.cpp:2585 | 一致 | 盤點複核 |  |
| 678 | N2 平滑/GM/CG | L2587 分支 for (auto& kv : usesByShape) { | src/engine.cpp:2587 | 一致 | 盤點複核 |  |
| 679 | N2 平滑/GM/CG | L2590 分支 for (size_t s = 0; s < uses.size(); ++s) { | src/engine.cpp:2590 | 一致 | 盤點複核 |  |
| 680 | N2 平滑/GM/CG | L2591 分支 if (used[s]) continue; | src/engine.cpp:2591 | 一致 | 盤點複核 |  |
| 681 | N2 平滑/GM/CG | L2594 分支 for (int guard = 0; guard <= (int)uses.size(); ++guard) { | src/engine.cpp:2594 | 一致 | 盤點複核 |  |
| 682 | N2 平滑/GM/CG | L2599 分支 if (guard == 0) { | src/engine.cpp:2599 | 一致 | 盤點複核 |  |
| 683 | N2 平滑/GM/CG | L2605 分支 for (int k = 0; k < cnt; ++k) { | src/engine.cpp:2605 | 一致 | 盤點複核 |  |
| 684 | N2 平滑/GM/CG | L2609 分支 if (c.closed) break; | src/engine.cpp:2609 | 一致 | 盤點複核 |  |
| 685 | N2 平滑/GM/CG | L2612 分支 for (size_t t = 0; t < uses.size(); ++t) { | src/engine.cpp:2612 | 一致 | 盤點複核 |  |
| 686 | N2 平滑/GM/CG | L2613 分支 if (used[t]) continue; | src/engine.cpp:2613 | 一致 | 盤點複核 |  |
| 687 | N2 平滑/GM/CG | L2615 分支 if (st.x == end.x && st.y == end.y) { nxt = t; break; } | src/engine.cpp:2615 | 一致 | 盤點複核 |  |
| 688 | N2 平滑/GM/CG | L2617 分支 if (nxt == uses.size()) break; | src/engine.cpp:2617 | 一致 | 盤點複核 |  |
| 689 | N2 平滑/GM/CG | L2620 分支 if (loop.nodes.size() >= 2) antiLoops.push_back(std::move(loop)); | src/engine.cpp:2620 | 一致 | 盤點複核 |  |
| 690 | N2 平滑/GM/CG | L2625 分支 for (auto& loop : antiLoops) { | src/engine.cpp:2625 | 一致 | 盤點複核 |  |
| 691 | N2 平滑/GM/CG | L2628 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:2628 | 一致 | 盤點複核 |  |
| 692 | N2 平滑/GM/CG | L2633 分支 if (area2 > 0) outer.push_back(std::move(loop)); | src/engine.cpp:2633 | 一致 | 盤點複核 |  |
| 693 | N2 平滑/GM/CG | L2638 分支 for (int r = 0; r < (int)antiLoops.size(); ++r) | src/engine.cpp:2638 | 一致 | 盤點複核 |  |
| 694 | N2 平滑/GM/CG | L2639 分支 for (int j = 0; j < (int)antiLoops[r].nodes.size(); ++j) | src/engine.cpp:2639 | 一致 | 盤點複核 |  |
| 695 | N2 平滑/GM/CG | L2645 常數 std::vector<int> ringPix(antiLoops.size(), 1000000); | src/engine.cpp:2645 | 一致 | 盤點複核 |  |
| 696 | N2 平滑/GM/CG | L2646 分支 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:2646 | 一致 | 盤點複核 |  |
| 697 | N2 平滑/GM/CG | L2648 分支 if (loop.nodes.size() >= 2) { | src/engine.cpp:2648 | 一致 | 盤點複核 |  |
| 698 | N2 平滑/GM/CG | L2652 常數 double fx = (a.x + b.x) / 2 - 0.6 * dir.y; | src/engine.cpp:2652 | 一致 | 盤點複核 |  |
| 699 | N2 平滑/GM/CG | L2653 常數 double fy = (a.y + b.y) / 2 + 0.6 * dir.x; | src/engine.cpp:2653 | 一致 | 盤點複核 |  |
| 700 | N2 平滑/GM/CG | L2655 分支 if (px >= 0 && py >= 0 && px < img.width && py < img.height) { | src/engine.cpp:2655 | 一致 | 盤點複核 |  |
| 701 | N2 平滑/GM/CG | L2657 分支 if (comp >= 0) ringPix[ri] = airRegions[comp].pixelCount; | src/engine.cpp:2657 | 一致 | 盤點複核 |  |
| 702 | N2 平滑/GM/CG | L2660 分支 if (ringPix[ri] >= 1000000 && !loop.identities.empty()) { | src/engine.cpp:2660 | 一致 | 盤點複核 |  |
| 703 | N2 平滑/GM/CG | L2662 分支 for (int v : label) if (v == loop.identities[0]) cnt++; | src/engine.cpp:2662 | 一致 | 盤點複核 |  |
| 704 | N2 平滑/GM/CG | L2663 分支 if (cnt > 0) ringPix[ri] = cnt; | src/engine.cpp:2663 | 一致 | 盤點複核 |  |
| 705 | N2 平滑/GM/CG | L2669 分支 for (size_t ri = 0; ri < antiLoops.size(); ++ri) | src/engine.cpp:2669 | 一致 | 盤點複核 |  |
| 706 | N2 平滑/GM/CG | L2677 分支 for (auto& loop : antiLoops) { | src/engine.cpp:2677 | 一致 | 盤點複核 |  |
| 707 | N2 平滑/GM/CG | L2679 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:2679 | 一致 | 盤點複核 |  |
| 708 | N2 平滑/GM/CG | L2682 分支 if (vid >= 0) | src/engine.cpp:2682 | 一致 | 盤點複核 |  |
| 709 | N2 平滑/GM/CG | L2690 分支 return pointAt(xv, antiNodes[node].chain, antiNodes[node].idx); | src/engine.cpp:2690 | 一致 | 盤點複核 |  |
| 710 | N2 平滑/GM/CG | L2695 分支 if (std::fabs(unitDir.x * d.y - unitDir.y * d.x) >= 0.0001) return false; | src/engine.cpp:2695 | 一致 | 盤點複核 |  |
| 711 | N2 平滑/GM/CG | L2697 分支 if (proj < 0.0 // std::hypot(b.x - a.x, b.y - a.y) < proj) { | src/engine.cpp:2697 | 一致 | 盤點複核 |  |
| 712 | N2 平滑/GM/CG | L2698 分支 if (dotP(d, d) >= 0.00000001) { | src/engine.cpp:2698 | 一致 | 盤點複核 |  |
| 713 | N2 平滑/GM/CG | L2700 分支 return dotP(e, e) < 0.00000001; | src/engine.cpp:2700 | 一致 | 盤點複核 |  |
| 714 | N2 平滑/GM/CG | L2703 分支 return true; | src/engine.cpp:2703 | 一致 | 盤點複核 |  |
| 715 | N2 平滑/GM/CG | L2710 分支 if (cr == 0.0) return 0; | src/engine.cpp:2710 | 一致 | 盤點複核 |  |
| 716 | N2 平滑/GM/CG | L2714 分支 return l > 0 ? Point{v.x / l, v.y / l} : v; | src/engine.cpp:2714 | 一致 | 盤點複核 |  |
| 717 | N2 平滑/GM/CG | L2717 分支 if (pointOnSeg(p1, p3, p4, u2) // pointOnSeg(p2, p3, p4, u2) // | src/engine.cpp:2717 | 一致 | 盤點複核 |  |
| 718 | N2 平滑/GM/CG | L2719 分支 return sign; | src/engine.cpp:2719 | 一致 | 盤點複核 |  |
| 719 | N2 平滑/GM/CG | L2723 分支 if (cr < 0) { cr = -cr; v40 = -v40; v41 = -v41; } | src/engine.cpp:2723 | 一致 | 盤點複核 |  |
| 720 | N2 平滑/GM/CG | L2724 分支 if (v40 <= 0.0 // cr <= v40 // v41 <= 0.0 // cr <= v41) return 0; | src/engine.cpp:2724 | 一致 | 盤點複核 |  |
| 721 | N2 平滑/GM/CG | L2725 分支 return 2 * sign; | src/engine.cpp:2725 | 一致 | 盤點複核 |  |
| 722 | N2 平滑/GM/CG | L2733 分支 return l > 0 ? Point{d.x / l, d.y / l} : d; | src/engine.cpp:2733 | 一致 | 盤點複核 |  |
| 723 | N2 平滑/GM/CG | L2735 分支 return interSign(norm(p1), norm(p2), norm(p3), norm(p4)); | src/engine.cpp:2735 | 一致 | 盤點複核 |  |
| 724 | N2 平滑/GM/CG | L2741 分支 if (v17 == 0.0) return 0; | src/engine.cpp:2741 | 一致 | 盤點複核 |  |
| 725 | N2 平滑/GM/CG | L2742 分支 if (std::fabs((b.y - origin.y) * dir.x - (b.x - origin.x) * dir.y) < 0.0001 // | src/engine.cpp:2742 | 一致 | 盤點複核 |  |
| 726 | N2 平滑/GM/CG | L2743 常數 std::fabs((a.y - origin.y) * dir.x - (a.x - origin.x) * dir.y) < 0.0001) | src/engine.cpp:2743 | 一致 | 盤點複核 |  |
| 727 | N2 平滑/GM/CG | L2744 分支 return v17 > 0 ? 1 : -1; | src/engine.cpp:2744 | 一致 | 盤點複核 |  |
| 728 | N2 平滑/GM/CG | L2748 分支 if (v17 > 0) { | src/engine.cpp:2748 | 一致 | 盤點複核 |  |
| 729 | N2 平滑/GM/CG | L2749 分支 if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0; | src/engine.cpp:2749 | 一致 | 盤點複核 |  |
| 730 | N2 平滑/GM/CG | L2750 分支 return 0; | src/engine.cpp:2750 | 一致 | 盤點複核 |  |
| 731 | N2 平滑/GM/CG | L2752 分支 if (v23 > 0.0 // v24 >= 0.0) return 0; | src/engine.cpp:2752 | 一致 | 盤點複核 |  |
| 732 | N2 平滑/GM/CG | L2753 分支 if (v24 <= v17) return 0; | src/engine.cpp:2753 | 一致 | 盤點複核 |  |
| 733 | N2 平滑/GM/CG | L2754 分支 return -2; | src/engine.cpp:2754 | 一致 | 盤點複核 |  |
| 734 | N2 平滑/GM/CG | L2760 分支 if (n <= 2) return 2; | src/engine.cpp:2760 | 一致 | 盤點複核 |  |
| 735 | N2 平滑/GM/CG | L2766 分支 return l > 0 ? Point{v.x / l, v.y / l} : v; | src/engine.cpp:2766 | 一致 | 盤點複核 |  |
| 736 | N2 平滑/GM/CG | L2772 分支 if (dotP(candA, candA) > dotP(candB, candB)) { | src/engine.cpp:2772 | 一致 | 盤點複核 |  |
| 737 | N2 平滑/GM/CG | L2773 分支 if (w.y * u.x - u.y * w.x > 0.0) candA = {-candA.x, -candA.y}; | src/engine.cpp:2773 | 一致 | 盤點複核 |  |
| 738 | N2 平滑/GM/CG | L2779 分支 if (nl > 0) normal = {normal.x / nl, normal.y / nl}; | src/engine.cpp:2779 | 一致 | 盤點複核 |  |
| 739 | N2 平滑/GM/CG | L2781 分支 for (int k = 1; k <= n - 2; ++k) { | src/engine.cpp:2781 | 一致 | 盤點複核 |  |
| 740 | N2 平滑/GM/CG | L2786 分支 return (sum & 1) == 0 ? 2 - sum : 2; // 奇數原版記 bad parity 回 2 | src/engine.cpp:2786 | 一致 | 盤點複核 |  |
| 741 | N2 平滑/GM/CG | L2794 分支 if (!antiNodeBit1[node]) { | src/engine.cpp:2794 | 一致 | 盤點複核 |  |
| 742 | N2 平滑/GM/CG | L2797 分支 if (vid >= 0) newly++; | src/engine.cpp:2797 | 一致 | 盤點複核 |  |
| 743 | N2 平滑/GM/CG | L2800 分支 if (vid >= 0) { antiPrior[vid] = 1; antiCount[vid] = 3; } | src/engine.cpp:2800 | 一致 | 盤點複核 |  |
| 744 | N2 平滑/GM/CG | L2802 分支 for (int r = 0; r < (int)antiLoops.size(); ++r) { | src/engine.cpp:2802 | 一致 | 盤點複核 |  |
| 745 | N2 平滑/GM/CG | L2804 分支 if (onlyRegs) { | src/engine.cpp:2804 | 一致 | 盤點複核 |  |
| 746 | N2 平滑/GM/CG | L2806 分支 for (int idv : loop.identities) if (onlyRegs->count(idv)) hit = true; | src/engine.cpp:2806 | 一致 | 盤點複核 |  |
| 747 | N2 平滑/GM/CG | L2807 分支 if (!hit) continue; | src/engine.cpp:2807 | 一致 | 盤點複核 |  |
| 748 | N2 平滑/GM/CG | L2812 分支 for (int node : loop.nodes) { | src/engine.cpp:2812 | 一致 | 盤點複核 |  |
| 749 | N2 平滑/GM/CG | L2815 分支 if (vid >= 0) antiPrior[vid] = 0; | src/engine.cpp:2815 | 一致 | 盤點複核 |  |
| 750 | N2 平滑/GM/CG | L2818 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:2818 | 一致 | 盤點複核 |  |
| 751 | N2 平滑/GM/CG | L2822 分支 for (auto& app : antiApps[ni]) { | src/engine.cpp:2822 | 一致 | 盤點複核 |  |
| 752 | N2 平滑/GM/CG | L2828 分支 if (r2 == r && nj1 == ni1) { | src/engine.cpp:2828 | 一致 | 盤點複核 |  |
| 753 | N2 平滑/GM/CG | L2839 分支 if (r2 == r) v28 += s; | src/engine.cpp:2839 | 一致 | 盤點複核 |  |
| 754 | N2 平滑/GM/CG | L2843 分支 if (v100 != 0) { | src/engine.cpp:2843 | 一致 | 盤點複核 |  |
| 755 | N2 平滑/GM/CG | L2848 分支 if (++v109 > 20) { | src/engine.cpp:2848 | 一致 | 盤點複核 |  |
| 756 | N2 平滑/GM/CG | L2850 常數 v109 = -2147483647; | src/engine.cpp:2850 | 一致 | 盤點複核 |  |
| 757 | N2 平滑/GM/CG | L2858 分支 return newly; | src/engine.cpp:2858 | 一致 | 盤點複核 |  |
| 758 | N2 平滑/GM/CG | L2862 分支 for (int& c : antiCount) if (c > 1) { c--; decayed++; } | src/engine.cpp:2862 | 一致 | 盤點複核 |  |
| 759 | N2 平滑/GM/CG | L2863 分支 return decayed; | src/engine.cpp:2863 | 一致 | 盤點複核 |  |
| 760 | N2 平滑/GM/CG | L2866 分支 if (gmFlaggedRegs.empty()) return 0; | src/engine.cpp:2866 | 一致 | 盤點複核 |  |
| 761 | N2 平滑/GM/CG | L2869 分支 return detectAnti(xv, &regs); | src/engine.cpp:2869 | 一致 | 盤點複核 |  |
| 762 | N2 平滑/GM/CG | L2879 分支 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2879 | 一致 | 盤點複核 |  |
| 763 | N2 平滑/GM/CG | L2883 分支 if (ox <= 0) xv[i*2] = 0; | src/engine.cpp:2883 | 一致 | 盤點複核 |  |
| 764 | N2 平滑/GM/CG | L2884 分支 else if (ox >= img.width) xv[i*2] = img.width; | src/engine.cpp:2884 | 一致 | 盤點複核 |  |
| 765 | N2 平滑/GM/CG | L2885 分支 if (oy <= 0) xv[i*2+1] = 0; | src/engine.cpp:2885 | 一致 | 盤點複核 |  |
| 766 | N2 平滑/GM/CG | L2886 分支 else if (oy >= img.height) xv[i*2+1] = img.height; | src/engine.cpp:2886 | 一致 | 盤點複核 |  |
| 767 | N2 平滑/GM/CG | L2889 分支 if (!edgeX && !edgeY && | src/engine.cpp:2889 | 一致 | 盤點複核 |  |
| 768 | N2 平滑/GM/CG | L2890 常數 (ox < 1.1 // ox > img.width - 1.1 // oy < 1.1 // oy > img.height - 1.1)) { | src/engine.cpp:2890 | 一致 | 盤點複核 |  |
| 769 | N2 平滑/GM/CG | L2891 常數 xv[i*2] = std::max(0.01, std::min(img.width - 0.01, xv[i*2])); | src/engine.cpp:2891 | 一致 | 盤點複核 |  |
| 770 | N2 平滑/GM/CG | L2892 常數 xv[i*2+1] = std::max(0.01, std::min(img.height - 0.01, xv[i*2+1])); | src/engine.cpp:2892 | 一致 | 盤點複核 |  |
| 771 | N2 平滑/GM/CG | L2896 分支 for (int phase = 0; phase < 3; ++phase) { | src/engine.cpp:2896 | 一致 | 盤點複核 |  |
| 772 | N2 平滑/GM/CG | L2897 分支 if (g_progress) g_progress->triggerFine(2, 8, phase, 3); // audit5 CSM phase2 fin | src/engine.cpp:2897 | 一致 | 盤點複核 |  |
| 773 | N2 平滑/GM/CG | L2898 分支 if (st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed)) break; // au | src/engine.cpp:2898 | 一致 | 盤點複核 |  |
| 774 | N2 平滑/GM/CG | L2899 分支 if (!st.ep.phaseEnabled[phase]) continue; | src/engine.cpp:2899 | 一致 | 盤點複核 |  |
| 775 | N2 平滑/GM/CG | L2904 分支 if ((unsigned)measType > 2 // | src/engine.cpp:2904 | 一致 | 盤點複核 |  |
| 776 | N2 平滑/GM/CG | L2911 分支 return dotP(d, d); | src/engine.cpp:2911 | 一致 | 盤點複核 |  |
| 777 | N2 平滑/GM/CG | L2916 分支 if (l1 < 1e-12 // l2 < 1e-12) return 0.0; | src/engine.cpp:2916 | 一致 | 盤點複核 |  |
| 778 | N2 平滑/GM/CG | L2918 分支 return std::sqrt(std::max(0.0, 2 - 2 * cosT + 0.001)) + | src/engine.cpp:2918 | 一致 | 盤點複核 |  |
| 779 | N2 平滑/GM/CG | L2923 分支 if (grad) std::fill(grad->begin(), grad->end(), 0.0); | src/engine.cpp:2923 | 一致 | 盤點複核 |  |
| 780 | N2 平滑/GM/CG | L2937 分支 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:2937 | 一致 | 盤點複核 |  |
| 781 | N2 平滑/GM/CG | L2941 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:2941 | 一致 | 盤點複核 |  |
| 782 | N2 平滑/GM/CG | L2947 分支 for (int k = 0; k < 3; ++k) | src/engine.cpp:2947 | 一致 | 盤點複核 |  |
| 783 | N2 平滑/GM/CG | L2952 分支 if (small // priorType == 0) | src/engine.cpp:2952 | 一致 | 盤點複核 |  |
| 784 | N2 平滑/GM/CG | L2953 分支 return quadTerm(q0, q1, q2); | src/engine.cpp:2953 | 一致 | 盤點複核 |  |
| 785 | N2 平滑/GM/CG | L2954 分支 if (priorType == 1 // punctSkip) return 0.0; | src/engine.cpp:2954 | 一致 | 盤點複核 |  |
| 786 | N2 平滑/GM/CG | L2955 分支 return angularTerm(q0, q1, q2); | src/engine.cpp:2955 | 一致 | 盤點複核 |  |
| 787 | N2 平滑/GM/CG | L2958 分支 if (grad) { | src/engine.cpp:2958 | 一致 | 盤點複核 |  |
| 788 | N2 平滑/GM/CG | L2959 分支 for (int k = 0; k < 3; ++k) { | src/engine.cpp:2959 | 一致 | 盤點複核 |  |
| 789 | N2 平滑/GM/CG | L2961 分支 if (vid < 0 // fixed[vid]) continue; | src/engine.cpp:2961 | 一致 | 盤點複核 |  |
| 790 | N2 平滑/GM/CG | L2963 分支 for (int j = 0; j < k; ++j) | src/engine.cpp:2963 | 一致 | 盤點複核 |  |
| 791 | N2 平滑/GM/CG | L2964 分支 if (vids[j] == vid) dup = true; | src/engine.cpp:2964 | 一致 | 盤點複核 |  |
| 792 | N2 平滑/GM/CG | L2965 分支 if (dup) continue; | src/engine.cpp:2965 | 一致 | 盤點複核 |  |
| 793 | N2 平滑/GM/CG | L2966 分支 for (int axis = 0; axis < 2; ++axis) { | src/engine.cpp:2966 | 一致 | 盤點複核 |  |
| 794 | N2 平滑/GM/CG | L2968 分支 for (int j = 0; j < 3; ++j) | src/engine.cpp:2968 | 一致 | 盤點複核 |  |
| 795 | N2 平滑/GM/CG | L2969 分支 if (vids[j] == vid) { | src/engine.cpp:2969 | 一致 | 盤點複核 |  |
| 796 | N2 平滑/GM/CG | L2970 分支 if (axis == 0) pts3[j].x += eps; | src/engine.cpp:2970 | 一致 | 盤點複核 |  |
| 797 | N2 平滑/GM/CG | L2974 分支 for (int j = 0; j < 3; ++j) pts3[j] = save[j]; | src/engine.cpp:2974 | 一致 | 盤點複核 |  |
| 798 | N2 平滑/GM/CG | L2975 分支 for (int j = 0; j < 3; ++j) | src/engine.cpp:2975 | 一致 | 盤點複核 |  |
| 799 | N2 平滑/GM/CG | L2976 分支 if (vids[j] == vid) { | src/engine.cpp:2976 | 一致 | 盤點複核 |  |
| 800 | N2 平滑/GM/CG | L2977 分支 if (axis == 0) pts3[j].x -= eps; | src/engine.cpp:2977 | 一致 | 盤點複核 |  |
| 801 | N2 平滑/GM/CG | L2981 分支 for (int j = 0; j < 3; ++j) pts3[j] = save[j]; | src/engine.cpp:2981 | 一致 | 盤點複核 |  |
| 802 | N2 平滑/GM/CG | L2990 分支 if (measType == 0) { | src/engine.cpp:2990 | 一致 | 盤點複核 |  |
| 803 | N2 平滑/GM/CG | L2992 分支 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:2992 | 一致 | 盤點複核 |  |
| 804 | N2 平滑/GM/CG | L2995 分支 if (grad) { (*grad)[i*2] += 2*dx; (*grad)[i*2+1] += 2*dy; } | src/engine.cpp:2995 | 一致 | 盤點複核 |  |
| 805 | N2 平滑/GM/CG | L3000 分支 for (size_t i = 0; i < vars.size(); ++i) { | src/engine.cpp:3000 | 一致 | 盤點複核 |  |
| 806 | N2 平滑/GM/CG | L3003 分支 if (len > 0.7) { | src/engine.cpp:3003 | 一致 | 盤點複核 |  |
| 807 | N2 平滑/GM/CG | L3004 常數 double excess = len - 0.7; | src/engine.cpp:3004 | 一致 | 盤點複核 |  |
| 808 | N2 平滑/GM/CG | L3006 分支 if (grad) { | src/engine.cpp:3006 | 一致 | 盤點複核 |  |
| 809 | N2 平滑/GM/CG | L3007 常數 double coef = 2 * (1 - 0.7 / len); | src/engine.cpp:3007 | 一致 | 盤點複核 |  |
| 810 | N2 平滑/GM/CG | L3017 分支 if (grad) { | src/engine.cpp:3017 | 一致 | 盤點複核 |  |
| 811 | N2 平滑/GM/CG | L3020 分支 if (vid < 0 // fixed[vid]) return; | src/engine.cpp:3020 | 一致 | 盤點複核 |  |
| 812 | N2 平滑/GM/CG | L3036 分支 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:3036 | 一致 | 盤點複核 |  |
| 813 | N2 平滑/GM/CG | L3037 分支 if (ringPix[ri] <= 0 // ringPix[ri] > 7) continue; | src/engine.cpp:3037 | 一致 | 盤點複核 |  |
| 814 | N2 平滑/GM/CG | L3041 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:3041 | 一致 | 盤點複核 |  |
| 815 | N2 平滑/GM/CG | L3044 常數 area += 0.5 * (a.x * b.y - b.x * a.y); | src/engine.cpp:3044 | 一致 | 盤點複核 |  |
| 816 | N2 平滑/GM/CG | L3049 分支 if (grad) { | src/engine.cpp:3049 | 一致 | 盤點複核 |  |
| 817 | N2 平滑/GM/CG | L3051 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:3051 | 一致 | 盤點複核 |  |
| 818 | N2 平滑/GM/CG | L3056 分支 if (vidA >= 0 && !fixed[vidA]) { | src/engine.cpp:3056 | 一致 | 盤點複核 |  |
| 819 | N2 平滑/GM/CG | L3057 常數 (*grad)[vidA*2] += scalar * (0.5 * b.y); | src/engine.cpp:3057 | 一致 | 盤點複核 |  |
| 820 | N2 平滑/GM/CG | L3058 常數 (*grad)[vidA*2+1] += scalar * (-0.5 * b.x); | src/engine.cpp:3058 | 一致 | 盤點複核 |  |
| 821 | N2 平滑/GM/CG | L3060 分支 if (vidB >= 0 && !fixed[vidB]) { | src/engine.cpp:3060 | 一致 | 盤點複核 |  |
| 822 | N2 平滑/GM/CG | L3061 常數 (*grad)[vidB*2] += scalar * (-0.5 * a.y); | src/engine.cpp:3061 | 一致 | 盤點複核 |  |
| 823 | N2 平滑/GM/CG | L3062 常數 (*grad)[vidB*2+1] += scalar * (0.5 * a.x); | src/engine.cpp:3062 | 一致 | 盤點複核 |  |
| 824 | N2 平滑/GM/CG | L3074 分支 return dotP(d, d); | src/engine.cpp:3074 | 一致 | 盤點複核 |  |
| 825 | N2 平滑/GM/CG | L3076 分支 for (size_t vi = 0; vi < vars.size(); ++vi) { | src/engine.cpp:3076 | 一致 | 盤點複核 |  |
| 826 | N2 平滑/GM/CG | L3077 分支 if (!antiPrior[vi] && antiCount[vi] <= 0) continue; | src/engine.cpp:3077 | 一致 | 盤點複核 |  |
| 827 | N2 平滑/GM/CG | L3080 分支 if (antiPrior[vi]) { | src/engine.cpp:3080 | 一致 | 盤點複核 |  |
| 828 | N2 平滑/GM/CG | L3081 分支 for (auto& rt : ringTriplesByVid[vi]) { | src/engine.cpp:3081 | 一致 | 盤點複核 |  |
| 829 | N2 平滑/GM/CG | L3084 分支 for (int k = 0; k < 3; ++k) { | src/engine.cpp:3084 | 一致 | 盤點複核 |  |
| 830 | N2 平滑/GM/CG | L3091 分支 for (auto& t : triples) | src/engine.cpp:3091 | 一致 | 盤點複核 |  |
| 831 | N2 平滑/GM/CG | L3097 分支 if (grad && antiPrior[vi]) { | src/engine.cpp:3097 | 一致 | 盤點複核 |  |
| 832 | N2 平滑/GM/CG | L3100 分支 for (auto& t : triples) { | src/engine.cpp:3100 | 一致 | 盤點複核 |  |
| 833 | N2 平滑/GM/CG | L3101 分支 for (int k = 0; k < 3; ++k) { | src/engine.cpp:3101 | 一致 | 盤點複核 |  |
| 834 | N2 平滑/GM/CG | L3103 分支 if (vid < 0 // fixed[vid]) continue; | src/engine.cpp:3103 | 一致 | 盤點複核 |  |
| 835 | N2 平滑/GM/CG | L3105 分支 for (int j = 0; j < k; ++j) | src/engine.cpp:3105 | 一致 | 盤點複核 |  |
| 836 | N2 平滑/GM/CG | L3106 分支 if (t.vid[j] == vid) dup = true; | src/engine.cpp:3106 | 一致 | 盤點複核 |  |
| 837 | N2 平滑/GM/CG | L3107 分支 if (dup) continue; | src/engine.cpp:3107 | 一致 | 盤點複核 |  |
| 838 | N2 平滑/GM/CG | L3108 分支 for (int axis = 0; axis < 2; ++axis) { | src/engine.cpp:3108 | 一致 | 盤點複核 |  |
| 839 | N2 平滑/GM/CG | L3110 分支 for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) { | src/engine.cpp:3110 | 一致 | 盤點複核 |  |
| 840 | N2 平滑/GM/CG | L3111 分支 if (axis == 0) t.p[j].x += eps; else t.p[j].y += eps; | src/engine.cpp:3111 | 一致 | 盤點複核 |  |
| 841 | N2 平滑/GM/CG | L3114 分支 for (int j = 0; j < 3; ++j) t.p[j] = save[j]; | src/engine.cpp:3114 | 一致 | 盤點複核 |  |
| 842 | N2 平滑/GM/CG | L3115 分支 for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) { | src/engine.cpp:3115 | 一致 | 盤點複核 |  |
| 843 | N2 平滑/GM/CG | L3116 分支 if (axis == 0) t.p[j].x -= eps; else t.p[j].y -= eps; | src/engine.cpp:3116 | 一致 | 盤點複核 |  |
| 844 | N2 平滑/GM/CG | L3119 分支 for (int j = 0; j < 3; ++j) t.p[j] = save[j]; | src/engine.cpp:3119 | 一致 | 盤點複核 |  |
| 845 | N2 平滑/GM/CG | L3127 分支 if (grad && !fixed[vi]) { | src/engine.cpp:3127 | 一致 | 盤點複核 |  |
| 846 | N2 平滑/GM/CG | L3132 分支 return E; | src/engine.cpp:3132 | 一致 | 盤點複核 |  |
| 847 | N2 平滑/GM/CG | L3159 分支 if (st.ep.antiAliased) { | src/engine.cpp:3159 | 一致 | 盤點複核 |  |
| 848 | N2 平滑/GM/CG | L3165 分支 if (st.ep.punctureAfter[phase]) { | src/engine.cpp:3165 | 一致 | 盤點複核 |  |
| 849 | N2 平滑/GM/CG | L3167 分支 if (changed) resetBestYet(); | src/engine.cpp:3167 | 一致 | 盤點複核 |  |
| 850 | N2 平滑/GM/CG | L3172 分支 if (changed) { | src/engine.cpp:3172 | 一致 | 盤點複核 |  |
| 851 | N2 平滑/GM/CG | L3173 分支 for (size_t i = 0; i < d.size(); ++i) d[i] = -gOld[i]; | src/engine.cpp:3173 | 一致 | 盤點複核 |  |
| 852 | N2 平滑/GM/CG | L3186 分支 if (st.ep.punctureAfter[phase]) { | src/engine.cpp:3186 | 一致 | 盤點複核 |  |
| 853 | N2 平滑/GM/CG | L3187 分支 for (size_t ri = 0; ri < antiLoops.size(); ++ri) { | src/engine.cpp:3187 | 一致 | 盤點複核 |  |
| 854 | N2 平滑/GM/CG | L3190 分支 if (n <= 6) continue; | src/engine.cpp:3190 | 一致 | 盤點複核 |  |
| 855 | N2 平滑/GM/CG | L3193 分支 return antiPos(x, loop.nodes[w]); | src/engine.cpp:3193 | 一致 | 盤點複核 |  |
| 856 | N2 平滑/GM/CG | L3195 分支 for (int i = 0; i < n; ++i) { | src/engine.cpp:3195 | 一致 | 盤點複核 |  |
| 857 | N2 平滑/GM/CG | L3198 分支 for (int k = 0; k < 6; ++k) { | src/engine.cpp:3198 | 一致 | 盤點複核 |  |
| 858 | N2 平滑/GM/CG | L3206 分支 for (int k = 0; k < 5; ++k) c[k] = 2 - 2 * dotP(u[k], u[k + 1]); | src/engine.cpp:3206 | 一致 | 盤點複核 |  |
| 859 | N2 平滑/GM/CG | L3215 分支 if (c[1] <= c[3]) { | src/engine.cpp:3215 | 一致 | 盤點複核 |  |
| 860 | N2 平滑/GM/CG | L3223 分支 for (int k = 0; k < 6; ++k) f[9 + k] = edgeLen[k]; | src/engine.cpp:3223 | 一致 | 盤點複核 |  |
| 861 | N2 平滑/GM/CG | L3224 常數 f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 : 0.0; // 中心為 c0..c3 | src/engine.cpp:3224 | 一致 | 盤點複核 |  |
| 862 | N2 平滑/GM/CG | L3230 分支 for (double v : {c[0], c[1], c[3], c[4]}) sq4 += v * v; | src/engine.cpp:3230 | 一致 | 盤點複核 |  |
| 863 | N2 平滑/GM/CG | L3232 常數 double var4 = 0.25 * sq4 - mean4 * mean4; | src/engine.cpp:3232 | 一致 | 盤點複核 |  |
| 864 | N2 平滑/GM/CG | L3238 分支 for (double v : three) sq3 += v * v; | src/engine.cpp:3238 | 一致 | 盤點複核 |  |
| 865 | N2 平滑/GM/CG | L3241 分支 if (punctureDecision(f)) { | src/engine.cpp:3241 | 一致 | 盤點複核 |  |
| 866 | N3 擬合 | L3256 分支 for (size_t i = 0; i < vars.size(); ++i) | src/engine.cpp:3256 | 一致 | 盤點複核 |  |
| 867 | N3 擬合 | L3257 分支 for (auto& cp : varCopies[i]) | src/engine.cpp:3257 | 一致 | 盤點複核 |  |
| 868 | N3 擬合 | L3265 分支 return {u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x, | src/engine.cpp:3265 | 一致 | 盤點複核 |  |
| 869 | N3 擬合 | L3276 分支 if (pts.empty() // first < 0 // last >= (int)pts.size() // first > last) | src/engine.cpp:3276 | 一致 | 盤點複核 |  |
| 870 | N3 擬合 | L3277 分支 return {0, {0, 0}, {0, 0}}; | src/engine.cpp:3277 | 一致 | 盤點複核 |  |
| 871 | N3 擬合 | L3282 分支 if (m <= 0) return {0, pts[std::min(first + 1, (int)pts.size() - 1)], | src/engine.cpp:3282 | 一致 | 盤點複核 |  |
| 872 | N3 擬合 | L3289 分支 for (int i = 1; i < m; ++i) { | src/engine.cpp:3289 | 一致 | 盤點複核 |  |
| 873 | N3 擬合 | L3295 分支 if (total == 0) total = 1; | src/engine.cpp:3295 | 一致 | 盤點複核 |  |
| 874 | N3 擬合 | L3296 分支 for (int i = 0; i < m; ++i) t[i] = cum[i] / total; | src/engine.cpp:3296 | 一致 | 盤點複核 |  |
| 875 | N3 擬合 | L3298 分支 if (m <= 2) { | src/engine.cpp:3298 | 一致 | 盤點複核 |  |
| 876 | N3 擬合 | L3303 分支 return {dx * dx + dy * dy, c1, c2}; | src/engine.cpp:3303 | 一致 | 盤點複核 |  |
| 877 | N3 擬合 | L3305 分支 if (m == 3) { | src/engine.cpp:3305 | 一致 | 盤點複核 |  |
| 878 | N3 擬合 | L3308 分支 for (int i = 0; i < m; ++i) { | src/engine.cpp:3308 | 一致 | 盤點複核 |  |
| 879 | N3 擬合 | L3318 分支 for (int i = 0; i < m; ++i) { | src/engine.cpp:3318 | 一致 | 盤點複核 |  |
| 880 | N3 擬合 | L3325 常數 Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0) * (q1.y - p0.y)}; | src/engine.cpp:3325 | 一致 | 盤點複核 |  |
| 881 | N3 擬合 | L3326 常數 Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0) * (q1.y - p3.y)}; | src/engine.cpp:3326 | 一致 | 盤點複核 |  |
| 882 | N3 擬合 | L3327 分支 return {sse, c1, c2}; | src/engine.cpp:3327 | 一致 | 盤點複核 |  |
| 883 | N3 擬合 | L3332 分支 for (int i = 0; i < m; ++i) { | src/engine.cpp:3332 | 一致 | 盤點複核 |  |
| 884 | N3 擬合 | L3338 分支 for (int r = 0; r < 2; ++r) { | src/engine.cpp:3338 | 一致 | 盤點複核 |  |
| 885 | N3 擬合 | L3339 分支 for (int c = 0; c < 2; ++c) M[r][c] += basis[r] * basis[c]; | src/engine.cpp:3339 | 一致 | 盤點複核 |  |
| 886 | N3 擬合 | L3346 分支 if (std::fabs(det) > 1e-18) { | src/engine.cpp:3346 | 一致 | 盤點複核 |  |
| 887 | N3 擬合 | L3353 分支 for (int i = 0; i < m; ++i) { | src/engine.cpp:3353 | 一致 | 盤點複核 |  |
| 888 | N3 擬合 | L3358 分支 return {sse, c1, c2}; | src/engine.cpp:3358 | 一致 | 盤點複核 |  |
| 889 | N3 擬合 | L3369 分支 if (chain.closed && pts.size() >= 2) pts.push_back(pts.front()); | src/engine.cpp:3369 | 推定偏離 | 盤點複核 |  |
| 890 | N3 擬合 | L3373 分支 if (n < 2) return; | src/engine.cpp:3373 | 推定偏離 | 盤點複核 |  |
| 891 | N3 擬合 | L3379 分支 if (n > 8) { | src/engine.cpp:3379 | 推定偏離 | 盤點複核 |  |
| 892 | N3 擬合 | L3382 常數 double cosT = std::cos(st.cornerDeg * PI / 180.0); | src/engine.cpp:3382 | 一致 | 盤點複核 |  |
| 893 | N3 擬合 | L3383 分支 for (int i = 1; i + 1 < n; ++i) { | src/engine.cpp:3383 | 推定偏離 | 盤點複核 |  |
| 894 | N3 擬合 | L3387 分支 if (corner // std::hypot(pts[i].x - thinned.back().x, pts[i].y - thinned.back().y | src/engine.cpp:3387 | 一致 | 盤點複核 |  |
| 895 | N3 擬合 | L3396 分支 for (int i = 0; i + 1 < n; ++i) frags.push_back({i, i + 1}); | src/engine.cpp:3396 | 一致 | 盤點複核 |  |
| 896 | N3 擬合 | L3401 分支 if (it != cache.end()) return it->second; | src/engine.cpp:3401 | 一致 | 盤點複核 |  |
| 897 | N3 擬合 | L3404 分支 return r; | src/engine.cpp:3404 | 一致 | 盤點複核 |  |
| 898 | N3 擬合 | L3409 分支 if (b <= a) return 0.0; | src/engine.cpp:3409 | 一致 | 盤點複核 |  |
| 899 | N3 擬合 | L3411 分支 if (dEnd > dStart) v = -v; | src/engine.cpp:3411 | 一致 | 盤點複核 |  |
| 900 | N3 擬合 | L3412 分支 return v; | src/engine.cpp:3412 | 一致 | 盤點複核 |  |
| 901 | N3 擬合 | L3420 常數 double factor = 1.0; | src/engine.cpp:3420 | 一致 | 盤點複核 |  |
| 902 | N3 擬合 | L3421 分支 if (maxIter > 0 && st.ep.bezierStatInitial > 0) { | src/engine.cpp:3421 | 一致 | 盤點複核 |  |
| 903 | N3 擬合 | L3423 常數 float quotient = (float)(std::log(st.ep.bezierStatThresh / st.ep.bezierStatInitia | src/engine.cpp:3423 | 一致 | 盤點複核 |  |
| 904 | N3 擬合 | L3426 分支 for (int iter = 0; iter < maxIter; ++iter) { | src/engine.cpp:3426 | 一致 | 盤點複核 |  |
| 905 | N3 擬合 | L3428 分支 for (size_t i = 0; i + 2 < frags.size(); ) { | src/engine.cpp:3428 | 一致 | 盤點複核 |  |
| 906 | N3 擬合 | L3431 分支 if (metric < thresh) { | src/engine.cpp:3431 | 一致 | 盤點複核 |  |
| 907 | N3 擬合 | L3437 分支 continue; | src/engine.cpp:3437 | 一致 | 盤點複核 |  |
| 908 | N3 擬合 | L3443 分支 if (dislike(B, -1, 0) - dislike(A, 0, -1) < 0) { | src/engine.cpp:3443 | 一致 | 盤點複核 |  |
| 909 | N3 擬合 | L3444 分支 if (A.end - A.start > 1) { frags[i].end--; frags[i + 1].start--; } | src/engine.cpp:3444 | 一致 | 盤點複核 |  |
| 910 | N3 擬合 | L3446 分支 if (B.end - B.start > 1) { frags[i].end++; frags[i + 1].start++; } | src/engine.cpp:3446 | 一致 | 盤點複核 |  |
| 911 | N3 擬合 | L3450 分支 if (iter < maxIter * 0.5) thresh *= factor; | src/engine.cpp:3450 | 一致 | 盤點複核 |  |
| 912 | N3 擬合 | L3456 分支 for (auto& f : frags) { | src/engine.cpp:3456 | 一致 | 盤點複核 |  |
| 913 | N3 擬合 | L3467 分支 for (int i = (int)chain.segs.size() - 1; i >= 0; --i) { | src/engine.cpp:3467 | 一致 | 盤點複核 |  |
| 914 | N3 擬合 | L3470 分支 if (s.line) out.push_back({prev, prev, prev, true}); | src/engine.cpp:3470 | 一致 | 盤點複核 |  |
| 915 | N3 擬合 | L3473 分支 return out; | src/engine.cpp:3473 | 一致 | 盤點複核 |  |
| 916 | N4 shadow/cluster | L3490 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:3490 | 一致 | 盤點複核 |  |
| 917 | N4 shadow/cluster | L3493 分支 if (sid < 0 // sid >= (int)sm.segs.size() // out.id[i] >= 0) continue; | src/engine.cpp:3493 | 一致 | 盤點複核 |  |
| 918 | N4 shadow/cluster | L3498 分支 if (pi >= 0 && pi < (int)palette.size()) | src/engine.cpp:3498 | 一致 | 盤點複核 |  |
| 919 | N4 shadow/cluster | L3501 分支 for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:3501 | 一致 | 盤點複核 |  |
| 920 | N4 shadow/cluster | L3504 分支 while (!stack.empty()) { | src/engine.cpp:3504 | 一致 | 盤點複核 |  |
| 921 | N4 shadow/cluster | L3508 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:3508 | 一致 | 盤點複核 |  |
| 922 | N4 shadow/cluster | L3510 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3510 | 一致 | 盤點複核 |  |
| 923 | N4 shadow/cluster | L3513 分支 if (out.id[ni] < 0 && nsid >= 0 && | src/engine.cpp:3513 | 一致 | 盤點複核 |  |
| 924 | N4 shadow/cluster | L3521 分支 return out; | src/engine.cpp:3521 | 一致 | 盤點複核 |  |
| 925 | N4 shadow/cluster | L3547 分支 for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3547 | 一致 | 盤點複核 |  |
| 926 | N4 shadow/cluster | L3549 分支 if (id < 0 // id >= (int)sts.size()) continue; | src/engine.cpp:3549 | 一致 | 盤點複核 |  |
| 927 | N4 shadow/cluster | L3552 分支 for (size_t id = 0; id < sts.size(); ++id) | src/engine.cpp:3552 | 一致 | 盤點複核 |  |
| 928 | N4 shadow/cluster | L3553 分支 for (int cur : sts[id].members) { | src/engine.cpp:3553 | 一致 | 盤點複核 |  |
| 929 | N4 shadow/cluster | L3556 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:3556 | 一致 | 盤點複核 |  |
| 930 | N4 shadow/cluster | L3558 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3558 | 一致 | 盤點複核 |  |
| 931 | N4 shadow/cluster | L3559 分支 if (sm.id[(size_t)ny * W + nx] != (int)id) { interior = false; break; } | src/engine.cpp:3559 | 一致 | 盤點複核 |  |
| 932 | N4 shadow/cluster | L3561 分支 if (!interior) continue; | src/engine.cpp:3561 | 一致 | 盤點複核 |  |
| 933 | N4 shadow/cluster | L3564 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3564 | 一致 | 盤點複核 |  |
| 934 | N4 shadow/cluster | L3571 分支 if (sg.paletteIndex >= 0 && sg.paletteIndex < (int)palette.size()) | src/engine.cpp:3571 | 一致 | 盤點複核 |  |
| 935 | N4 shadow/cluster | L3576 分支 if (c.stat.n <= 0) return 0.0; | src/engine.cpp:3576 | 一致 | 盤點複核 |  |
| 936 | N4 shadow/cluster | L3578 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3578 | 一致 | 盤點複核 |  |
| 937 | N4 shadow/cluster | L3580 常數 cost += std::max(0.0, c.Q[ch] - c.stat.n * mean * mean); | src/engine.cpp:3580 | 一致 | 盤點複核 |  |
| 938 | N4 shadow/cluster | L3584 分支 return cost; | src/engine.cpp:3584 | 一致 | 盤點複核 |  |
| 939 | N4 shadow/cluster | L3587 分支 for (size_t id = 0; id < sts.size(); ++id) | src/engine.cpp:3587 | 一致 | 盤點複核 |  |
| 940 | N4 shadow/cluster | L3588 分支 if (sts[id].stat.n > 2) big.push_back((int)id); | src/engine.cpp:3588 | 一致 | 盤點複核 |  |
| 941 | N4 shadow/cluster | L3590 分支 if (sts[a].stat.n != sts[b].stat.n) return sts[a].stat.n > sts[b].stat.n; | src/engine.cpp:3590 | 一致 | 盤點複核 |  |
| 942 | N4 shadow/cluster | L3591 分支 return a > b; | src/engine.cpp:3591 | 一致 | 盤點複核 |  |
| 943 | N4 shadow/cluster | L3593 分支 if (big.size() > 100) big.resize(100); | src/engine.cpp:3593 | 一致 | 盤點複核 |  |
| 944 | N4 shadow/cluster | L3594 分支 if (big.empty()) return; | src/engine.cpp:3594 | 一致 | 盤點複核 |  |
| 945 | N4 shadow/cluster | L3601 分支 if (refSeg >= 0 && sid == ownSeg) sid = refSeg; | src/engine.cpp:3601 | 一致 | 盤點複核 |  |
| 946 | N4 shadow/cluster | L3602 分支 if (sid < 0 // sid >= (int)sm.segs.size()) return; | src/engine.cpp:3602 | 一致 | 盤點複核 |  |
| 947 | N4 shadow/cluster | L3603 分支 for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:3603 | 一致 | 盤點複核 |  |
| 948 | N4 shadow/cluster | L3604 分支 if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:3604 | 一致 | 盤點複核 |  |
| 949 | N4 shadow/cluster | L3607 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:3607 | 一致 | 盤點複核 |  |
| 950 | N4 shadow/cluster | L3609 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3609 | 一致 | 盤點複核 |  |
| 951 | N4 shadow/cluster | L3612 分支 if (nIds == 0) return 1e100; | src/engine.cpp:3612 | 一致 | 盤點複核 |  |
| 952 | N4 shadow/cluster | L3618 分支 if (itc != pcCache.end()) return itc->second; | src/engine.cpp:3618 | 一致 | 盤點複核 |  |
| 953 | N4 shadow/cluster | L3620 分支 for (int j = 0; j < nIds; ++j) { | src/engine.cpp:3620 | 一致 | 盤點複核 |  |
| 954 | N4 shadow/cluster | L3628 常數 + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) | src/engine.cpp:3628 | 一致 | 盤點複核 |  |
| 955 | N4 shadow/cluster | L3629 常數 + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); | src/engine.cpp:3629 | 一致 | 盤點複核 |  |
| 956 | N4 shadow/cluster | L3631 分支 return cost; | src/engine.cpp:3631 | 一致 | 盤點複核 |  |
| 957 | N4 shadow/cluster | L3635 分支 for (size_t id = 0; id < sts.size(); ++id) { | src/engine.cpp:3635 | 一致 | 盤點複核 |  |
| 958 | N4 shadow/cluster | L3636 分支 if ((id & 3) == 0) | src/engine.cpp:3636 | 一致 | 盤點複核 |  |
| 959 | N4 shadow/cluster | L3638 分支 if (sts[id].stat.n > 2) continue; // small 含死段（§6）；死段 boundary 空、門檻-0.1 永不複製 | src/engine.cpp:3638 | 一致 | 盤點複核 |  |
| 960 | N4 shadow/cluster | L3642 分支 for (int cur : sts[id].members) { | src/engine.cpp:3642 | 一致 | 盤點複核 |  |
| 961 | N4 shadow/cluster | L3645 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:3645 | 一致 | 盤點複核 |  |
| 962 | N4 shadow/cluster | L3647 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3647 | 一致 | 盤點複核 |  |
| 963 | N4 shadow/cluster | L3649 分支 if (sm.id[ni] != (int)id) { | src/engine.cpp:3649 | 一致 | 盤點複核 |  |
| 964 | N4 shadow/cluster | L3651 分支 if (seenStamp[ni] != stamp) { seenStamp[ni] = stamp; boundarySet.push_back((int)n | src/engine.cpp:3651 | 一致 | 盤點複核 |  |
| 965 | N4 shadow/cluster | L3654 分支 if (boundary && seenStamp[cur] != stamp) { | src/engine.cpp:3654 | 一致 | 盤點複核 |  |
| 966 | N4 shadow/cluster | L3661 分支 for (int cur : boundarySet) { | src/engine.cpp:3661 | 一致 | 盤點複核 |  |
| 967 | N4 shadow/cluster | L3662 分支 if (sm.id[cur] < 0) continue; | src/engine.cpp:3662 | 一致 | 盤點複核 |  |
| 968 | N4 shadow/cluster | L3667 分支 for (int b : big) { | src/engine.cpp:3667 | 一致 | 盤點複核 |  |
| 969 | N4 shadow/cluster | L3668 分支 if (b == (int)id) continue; | src/engine.cpp:3668 | 一致 | 盤點複核 |  |
| 970 | N4 shadow/cluster | L3671 分支 if (!(interior < thresh)) continue; // 原版 interior>=thresh 跳過候選 | src/engine.cpp:3671 | 一致 | 盤點複核 |  |
| 971 | N4 shadow/cluster | L3673 分支 for (int cur : boundarySet) { | src/engine.cpp:3673 | 一致 | 盤點複核 |  |
| 972 | N4 shadow/cluster | L3674 分支 if (sm.id[cur] < 0) continue; | src/engine.cpp:3674 | 一致 | 盤點複核 |  |
| 973 | N4 shadow/cluster | L3676 分支 if (bc > limit) break; // boundaryCostUpTo 提早停（確定） | src/engine.cpp:3676 | 一致 | 盤點複核 |  |
| 974 | N4 shadow/cluster | L3679 分支 if (cost < thresh) { thresh = cost; best = b; } | src/engine.cpp:3679 | 一致 | 盤點複核 |  |
| 975 | N4 shadow/cluster | L3681 分支 if (best >= 0) { | src/engine.cpp:3681 | 一致 | 盤點複核 |  |
| 976 | N4 shadow/cluster | L3683 分支 for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:3683 | 一致 | 盤點複核 |  |
| 977 | N4 shadow/cluster | L3714 分支 if (f[23] >= 0.00402429) { | src/engine.cpp:3714 | 一致 | 盤點複核 |  |
| 978 | N4 shadow/cluster | L3715 分支 if (f[23] >= 0.0241458 // f[5] >= 0.0473801) return false; | src/engine.cpp:3715 | 一致 | 盤點複核 |  |
| 979 | N4 shadow/cluster | L3716 分支 if (f[22] < 0.0138127) return f[39] >= 0.0102382; | src/engine.cpp:3716 | 一致 | 盤點複核 |  |
| 980 | N4 shadow/cluster | L3717 分支 return true; | src/engine.cpp:3717 | 一致 | 盤點複核 |  |
| 981 | N4 shadow/cluster | L3719 分支 if (f[18] >= 1.5) { | src/engine.cpp:3719 | 一致 | 盤點複核 |  |
| 982 | N4 shadow/cluster | L3720 分支 if (f[20] >= 0.5) { | src/engine.cpp:3720 | 一致 | 盤點複核 |  |
| 983 | N4 shadow/cluster | L3721 分支 if (f[19] >= 0.5) { | src/engine.cpp:3721 | 一致 | 盤點複核 |  |
| 984 | N4 shadow/cluster | L3722 分支 if (f[41] < 0.449972) { | src/engine.cpp:3722 | 一致 | 盤點複核 |  |
| 985 | N4 shadow/cluster | L3723 分支 if (f[21] >= 0.118876) return f[11] < 5.5; | src/engine.cpp:3723 | 一致 | 盤點複核 |  |
| 986 | N4 shadow/cluster | L3724 分支 return f[0] < 41.535; | src/engine.cpp:3724 | 一致 | 盤點複核 |  |
| 987 | N4 shadow/cluster | L3726 分支 return false; | src/engine.cpp:3726 | 一致 | 盤點複核 |  |
| 988 | N4 shadow/cluster | L3728 分支 return f[1] < 0.0112894; | src/engine.cpp:3728 | 一致 | 盤點複核 |  |
| 989 | N4 shadow/cluster | L3730 分支 return false; | src/engine.cpp:3730 | 一致 | 盤點複核 |  |
| 990 | N4 shadow/cluster | L3732 分支 if (f[14] >= 1.5) { | src/engine.cpp:3732 | 一致 | 盤點複核 |  |
| 991 | N4 shadow/cluster | L3733 分支 if (f[5] >= 0.0491163) return f[22] >= 0.196468; | src/engine.cpp:3733 | 一致 | 盤點複核 |  |
| 992 | N4 shadow/cluster | L3734 分支 return f[20] < 1.5; | src/engine.cpp:3734 | 一致 | 盤點複核 |  |
| 993 | N4 shadow/cluster | L3736 分支 return false; | src/engine.cpp:3736 | 一致 | 盤點複核 |  |
| 994 | N4 shadow/cluster | L3739 分支 if (f[37] >= 3.57554) return f[35] < 0.00258463; | src/engine.cpp:3739 | 一致 | 盤點複核 |  |
| 995 | N4 shadow/cluster | L3740 分支 if (f[28] >= 0.0442212) { | src/engine.cpp:3740 | 一致 | 盤點複核 |  |
| 996 | N4 shadow/cluster | L3741 分支 if (!category) return true; | src/engine.cpp:3741 | 一致 | 盤點複核 |  |
| 997 | N4 shadow/cluster | L3742 分支 if (f[34] < 0.694472) return f[0] >= 3.09081; | src/engine.cpp:3742 | 一致 | 盤點複核 |  |
| 998 | N4 shadow/cluster | L3743 分支 return false; | src/engine.cpp:3743 | 一致 | 盤點複核 |  |
| 999 | N4 shadow/cluster | L3745 分支 if (f[39] < 0.00627504 && (category < 1 // category > 2)) | src/engine.cpp:3745 | 一致 | 盤點複核 |  |
| 1000 | N4 shadow/cluster | L3746 分支 return f[4] >= 0.934367; | src/engine.cpp:3746 | 一致 | 盤點複核 |  |
| 1001 | N4 shadow/cluster | L3747 分支 return true; | src/engine.cpp:3747 | 一致 | 盤點複核 |  |
| 1002 | N4 shadow/cluster | L3756 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:3756 | 一致 | 盤點複核 |  |
| 1003 | N4 shadow/cluster | L3759 分支 if (sid < 0 // sid >= (int)sm.segs.size() // out.id[i] >= 0) continue; | src/engine.cpp:3759 | 一致 | 盤點複核 |  |
| 1004 | N4 shadow/cluster | L3764 分支 while (!stack.empty()) { | src/engine.cpp:3764 | 一致 | 盤點複核 |  |
| 1005 | N4 shadow/cluster | L3768 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:3768 | 一致 | 盤點複核 |  |
| 1006 | N4 shadow/cluster | L3770 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3770 | 一致 | 盤點複核 |  |
| 1007 | N4 shadow/cluster | L3772 分支 if (out.id[ni] < 0 && sm.id[ni] == sid) { | src/engine.cpp:3772 | 一致 | 盤點複核 |  |
| 1008 | N4 shadow/cluster | L3796 分支 for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3796 | 一致 | 盤點複核 |  |
| 1009 | N4 shadow/cluster | L3798 分支 if (id < 0 // id >= (int)sts.size()) continue; | src/engine.cpp:3798 | 一致 | 盤點複核 |  |
| 1010 | N4 shadow/cluster | L3801 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3801 | 一致 | 盤點複核 |  |
| 1011 | N4 shadow/cluster | L3809 分支 for (size_t id = 0; id < sts.size(); ++id) { | src/engine.cpp:3809 | 一致 | 盤點複核 |  |
| 1012 | N4 shadow/cluster | L3813 分支 for (int cur : sts[id].members) { | src/engine.cpp:3813 | 一致 | 盤點複核 |  |
| 1013 | N4 shadow/cluster | L3816 分支 for (int dy = -R; dy <= R; ++dy) for (int dx = -R; dx <= R; ++dx) { | src/engine.cpp:3816 | 一致 | 盤點複核 |  |
| 1014 | N4 shadow/cluster | L3817 分支 if (!dx && !dy) continue; | src/engine.cpp:3817 | 一致 | 盤點複核 |  |
| 1015 | N4 shadow/cluster | L3819 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:3819 | 一致 | 盤點複核 |  |
| 1016 | N4 shadow/cluster | L3821 分支 if (sm.id[ni] != (int)id) { | src/engine.cpp:3821 | 一致 | 盤點複核 |  |
| 1017 | N4 shadow/cluster | L3823 分支 if (seen[ni] != stamp) { | src/engine.cpp:3823 | 一致 | 盤點複核 |  |
| 1018 | N4 shadow/cluster | L3829 分支 if (boundary) { | src/engine.cpp:3829 | 一致 | 盤點複核 |  |
| 1019 | N4 shadow/cluster | L3830 分支 if (seen[cur] != stamp) { | src/engine.cpp:3830 | 一致 | 盤點複核 |  |
| 1020 | N4 shadow/cluster | L3839 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3839 | 一致 | 盤點複核 |  |
| 1021 | N4 shadow/cluster | L3846 分支 if (sts[id].total > 0) { | src/engine.cpp:3846 | 一致 | 盤點複核 |  |
| 1022 | N4 shadow/cluster | L3847 分支 if (sts[id].interior > 2) { | src/engine.cpp:3847 | 一致 | 盤點複核 |  |
| 1023 | N4 shadow/cluster | L3848 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3848 | 一致 | 盤點複核 |  |
| 1024 | N4 shadow/cluster | L3851 分支 for (auto& a : interiorVals) vals.push_back(a[ch]); | src/engine.cpp:3851 | 一致 | 盤點複核 |  |
| 1025 | N4 shadow/cluster | L3855 常數 sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0; | src/engine.cpp:3855 | 一致 | 盤點複核 |  |
| 1026 | N4 shadow/cluster | L3858 分支 for (int ch = 0; ch < 4; ++ch) | src/engine.cpp:3858 | 一致 | 盤點複核 |  |
| 1027 | N4 shadow/cluster | L3863 分支 return sts; | src/engine.cpp:3863 | 一致 | 盤點複核 |  |
| 1028 | N4 shadow/cluster | L3868 分支 if (W <= 0 // H <= 0 // sm.segs.empty()) return; | src/engine.cpp:3868 | 一致 | 盤點複核 |  |
| 1029 | N4 shadow/cluster | L3872 分支 for (auto& sg : sm.segs) sg.paletteIndex = -1; | src/engine.cpp:3872 | 一致 | 盤點複核 |  |
| 1030 | N4 shadow/cluster | L3883 分支 if (x < 0) x = W > 1 ? 1 : 0; else if (x >= W) x = W > 1 ? W - 2 : 0; | src/engine.cpp:3883 | 一致 | 盤點複核 |  |
| 1031 | N4 shadow/cluster | L3884 分支 if (y < 0) y = H > 1 ? 1 : 0; else if (y >= H) y = H > 1 ? H - 2 : 0; | src/engine.cpp:3884 | 一致 | 盤點複核 |  |
| 1032 | N4 shadow/cluster | L3887 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:3887 | 一致 | 盤點複核 |  |
| 1033 | N4 shadow/cluster | L3890 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:3890 | 一致 | 盤點複核 |  |
| 1034 | N4 shadow/cluster | L3892 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3892 | 一致 | 盤點複核 |  |
| 1035 | N4 shadow/cluster | L3894 常數 s1 += df * df; avg[ch] += q[ch] * 0.25; | src/engine.cpp:3894 | 一致 | 盤點複核 |  |
| 1036 | N4 shadow/cluster | L3898 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:3898 | 一致 | 盤點複核 |  |
| 1037 | N4 shadow/cluster | L3906 分支 for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:3906 | 一致 | 盤點複核 |  |
| 1038 | N4 shadow/cluster | L3908 分支 if (sm.id[i] == sm.id[i+1] && sm.id[i] == sm.id[i+W] && | src/engine.cpp:3908 | 一致 | 盤點複核 |  |
| 1039 | N4 shadow/cluster | L3912 分支 for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:3912 | 一致 | 盤點複核 |  |
| 1040 | N4 shadow/cluster | L3914 分支 if (bmask[i] <= 1 && bmask[i+1] <= 1 && bmask[i+W] <= 1 && | src/engine.cpp:3914 | 一致 | 盤點複核 |  |
| 1041 | N4 shadow/cluster | L3916 分支 if (!bmask[i]) bmask[i] = 1; | src/engine.cpp:3916 | 一致 | 盤點複核 |  |
| 1042 | N4 shadow/cluster | L3917 分支 if (!bmask[i+1]) bmask[i+1] = 1; | src/engine.cpp:3917 | 一致 | 盤點複核 |  |
| 1043 | N4 shadow/cluster | L3918 分支 if (!bmask[i+W]) bmask[i+W] = 1; | src/engine.cpp:3918 | 一致 | 盤點複核 |  |
| 1044 | N4 shadow/cluster | L3919 分支 if (!bmask[i+W+1]) bmask[i+W+1] = 1; | src/engine.cpp:3919 | 一致 | 盤點複核 |  |
| 1045 | N4 shadow/cluster | L3922 分支 for (auto& f : feat) f.fill(0); | src/engine.cpp:3922 | 一致 | 盤點複核 |  |
| 1046 | N4 shadow/cluster | L3924 分支 for (auto& o : outer) o.fill(0); | src/engine.cpp:3924 | 一致 | 盤點複核 |  |
| 1047 | N4 shadow/cluster | L3925 分支 for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3925 | 一致 | 盤點複核 |  |
| 1048 | N4 shadow/cluster | L3927 分支 if (id < 0 // id >= nSeg) continue; | src/engine.cpp:3927 | 一致 | 盤點複核 |  |
| 1049 | N4 shadow/cluster | L3930 常數 f[6] += std::sqrt(std::max(0.0, (double)sig1[i])); | src/engine.cpp:3930 | 一致 | 盤點複核 |  |
| 1050 | N4 shadow/cluster | L3932 分支 if (!bmask[i]) f[10] += 1.0; | src/engine.cpp:3932 | 一致 | 盤點複核 |  |
| 1051 | N4 shadow/cluster | L3934 分支 for (int a = 0; a < 4; ++a) | src/engine.cpp:3934 | 一致 | 盤點複核 |  |
| 1052 | N4 shadow/cluster | L3935 分支 for (int b = 0; b < 4; ++b) outer[id][a*4+b] += v[a] * v[b]; | src/engine.cpp:3935 | 一致 | 盤點複核 |  |
| 1053 | N4 shadow/cluster | L3941 分支 for (int id = 0; id < nSeg; ++id) { | src/engine.cpp:3941 | 一致 | 盤點複核 |  |
| 1054 | N4 shadow/cluster | L3943 分支 if (sts[id].total <= 0) continue; | src/engine.cpp:3943 | 一致 | 盤點複核 |  |
| 1055 | N4 shadow/cluster | L3945 分支 for (int a = 0; a < 4; ++a) mean[a] = sts[id].sum[a] / sts[id].total; | src/engine.cpp:3945 | 一致 | 盤點複核 |  |
| 1056 | N4 shadow/cluster | L3946 分支 for (int a = 0; a < 4; ++a) | src/engine.cpp:3946 | 一致 | 盤點複核 |  |
| 1057 | N4 shadow/cluster | L3947 分支 for (int b = 0; b < 4; ++b) | src/engine.cpp:3947 | 一致 | 盤點複核 |  |
| 1058 | N4 shadow/cluster | L3950 分支 for (int iter = 0; iter < 10; ++iter) { | src/engine.cpp:3950 | 一致 | 盤點複核 |  |
| 1059 | N4 shadow/cluster | L3952 分支 for (int a = 0; a < 4; ++a) | src/engine.cpp:3952 | 一致 | 盤點複核 |  |
| 1060 | N4 shadow/cluster | L3953 分支 for (int b = 0; b < 4; ++b) cv[a] += cov[a][b] * vec[b]; | src/engine.cpp:3953 | 一致 | 盤點複核 |  |
| 1061 | N4 shadow/cluster | L3954 分支 if (iter == 0) for (int a = 0; a < 4; ++a) vec[a] = cv[a]; | src/engine.cpp:3954 | 一致 | 盤點複核 |  |
| 1062 | N4 shadow/cluster | L3957 分支 if (norm > 0) for (int a = 0; a < 4; ++a) vec[a] /= norm; | src/engine.cpp:3957 | 一致 | 盤點複核 |  |
| 1063 | N4 shadow/cluster | L3958 分支 for (int a = 0; a < 4; ++a) eigvec[id][a] = vec[a]; | src/engine.cpp:3958 | 一致 | 盤點複核 |  |
| 1064 | N4 shadow/cluster | L3960 分支 for (int a = 0; a < 4; ++a) | src/engine.cpp:3960 | 一致 | 盤點複核 |  |
| 1065 | N4 shadow/cluster | L3961 分支 for (int b = 0; b < 4; ++b) cv2[a] += cov[a][b] * vec[b]; | src/engine.cpp:3961 | 一致 | 盤點複核 |  |
| 1066 | N4 shadow/cluster | L3964 分支 if (std::fabs(prev - eig) < 1e-6) break; | src/engine.cpp:3964 | 一致 | 盤點複核 |  |
| 1067 | N4 shadow/cluster | L3966 分支 for (int a = 0; a < 4; ++a) vec[a] = cv2[a]; | src/engine.cpp:3966 | 一致 | 盤點複核 |  |
| 1068 | N4 shadow/cluster | L3970 分支 for (size_t i = 0; i < sm.id.size(); ++i) { | src/engine.cpp:3970 | 一致 | 盤點複核 |  |
| 1069 | N4 shadow/cluster | L3972 分支 if (id < 0 // id >= nSeg // sts[id].total <= 0) continue; | src/engine.cpp:3972 | 一致 | 盤點複核 |  |
| 1070 | N4 shadow/cluster | L3975 分支 for (int a = 0; a < 4; ++a) { | src/engine.cpp:3975 | 一致 | 盤點複核 |  |
| 1071 | N4 shadow/cluster | L3980 分支 for (int a = 0; a < 4; ++a) { | src/engine.cpp:3980 | 一致 | 盤點複核 |  |
| 1072 | N4 shadow/cluster | L3988 常數 const float* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/0.11 | src/engine.cpp:3988 | 一致 | 盤點複核 |  |
| 1073 | N4 shadow/cluster | L3989 分支 return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; | src/engine.cpp:3989 | 一致 | 盤點複核 |  |
| 1074 | N4 shadow/cluster | L3991 分支 for (int id = 0; id < nSeg; ++id) { | src/engine.cpp:3991 | 一致 | 盤點複核 |  |
| 1075 | N4 shadow/cluster | L3996 分支 if (total > 0) { | src/engine.cpp:3996 | 一致 | 盤點複核 |  |
| 1076 | N4 shadow/cluster | L4008 分支 for (int o = 0; o < nSeg; ++o) { | src/engine.cpp:4008 | 一致 | 盤點複核 |  |
| 1077 | N4 shadow/cluster | L4009 分支 if (sts[o].interior <= 10) continue; | src/engine.cpp:4009 | 一致 | 盤點複核 |  |
| 1078 | N4 shadow/cluster | L4013 分支 if (f[39] > dist) f[39] = dist; | src/engine.cpp:4013 | 一致 | 盤點複核 |  |
| 1079 | N4 shadow/cluster | L4016 分支 if (total > 0) { | src/engine.cpp:4016 | 一致 | 盤點複核 |  |
| 1080 | N4 shadow/cluster | L4018 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:4018 | 一致 | 盤點複核 |  |
| 1081 | N4 shadow/cluster | L4026 分支 if (sts[id].boundarySet.empty()) { | src/engine.cpp:4026 | 一致 | 盤點複核 |  |
| 1082 | N4 shadow/cluster | L4027 常數 f[11] = -1.0; | src/engine.cpp:4027 | 一致 | 盤點複核 |  |
| 1083 | N4 shadow/cluster | L4032 分支 for (int cur : sts[id].boundarySet) { | src/engine.cpp:4032 | 一致 | 盤點複核 |  |
| 1084 | N4 shadow/cluster | L4038 常數 f[11] = (double)neigh.size() - 1.0; | src/engine.cpp:4038 | 一致 | 盤點複核 |  |
| 1085 | N4 shadow/cluster | L4041 分支 for (int nid : neigh) { | src/engine.cpp:4041 | 一致 | 盤點複核 |  |
| 1086 | N4 shadow/cluster | L4042 分支 if (nid == id // nid < 0 // nid >= nSeg) continue; | src/engine.cpp:4042 | 一致 | 盤點複核 |  |
| 1087 | N4 shadow/cluster | L4044 分支 if (ni == 0) f[12] += 1; | src/engine.cpp:4044 | 一致 | 盤點複核 |  |
| 1088 | N4 shadow/cluster | L4045 分支 if (ni > 4) { f[16] += 1; if (ni > 9) { f[17] += 1; | src/engine.cpp:4045 | 一致 | 盤點複核 |  |
| 1089 | N4 shadow/cluster | L4046 分支 if (ni > 14) f[18] += 1; } } | src/engine.cpp:4046 | 一致 | 盤點複核 |  |
| 1090 | N4 shadow/cluster | L4047 分支 if (nt > 4) { f[13] += 1; if (nt > 9) { f[14] += 1; | src/engine.cpp:4047 | 一致 | 盤點複核 |  |
| 1091 | N4 shadow/cluster | L4048 分支 if (nt > 14) f[15] += 1; } } | src/engine.cpp:4048 | 一致 | 盤點複核 |  |
| 1092 | N4 shadow/cluster | L4049 分支 if (grayOf(nid) <= f[21]) f[20] += 1; else f[19] += 1; | src/engine.cpp:4049 | 一致 | 盤點複核 |  |
| 1093 | N4 shadow/cluster | L4056 分支 for (int id = 0; id < nSeg; ++id) | src/engine.cpp:4056 | 一致 | 盤點複核 |  |
| 1094 | N4 shadow/cluster | L4057 分支 if (sts[id].total > 0 && isProbablyShadowing(feat[id].data())) { | src/engine.cpp:4057 | 一致 | 盤點複核 |  |
| 1095 | N4 shadow/cluster | L4060 分支 if (std::getenv("VEC_DEBUG_SEG")) { | src/engine.cpp:4060 | 一致 | 盤點複核 |  |
| 1096 | N4 shadow/cluster | L4063 分支 for (int id = 0; id < nSeg; ++id) | src/engine.cpp:4063 | 一致 | 盤點複核 |  |
| 1097 | N4 shadow/cluster | L4064 分支 if (!flagged[id] && sts[id].total > 0) | src/engine.cpp:4064 | 一致 | 盤點複核 |  |
| 1098 | N4 shadow/cluster | L4075 分支 if (!nFlagged) return; | src/engine.cpp:4075 | 一致 | 盤點複核 |  |
| 1099 | N4 shadow/cluster | L4086 分支 if (sid < 0 // sid >= (int)sm.segs.size()) return; | src/engine.cpp:4086 | 一致 | 盤點複核 |  |
| 1100 | N4 shadow/cluster | L4087 分支 for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return; | src/engine.cpp:4087 | 一致 | 盤點複核 |  |
| 1101 | N4 shadow/cluster | L4088 分支 if (nIds < 9) ids[nIds++] = sid; | src/engine.cpp:4088 | 一致 | 盤點複核 |  |
| 1102 | N4 shadow/cluster | L4091 分支 for (int d = 0; d < 8; ++d) { | src/engine.cpp:4091 | 一致 | 盤點複核 |  |
| 1103 | N4 shadow/cluster | L4093 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:4093 | 一致 | 盤點複核 |  |
| 1104 | N4 shadow/cluster | L4096 分支 if (connected24) | src/engine.cpp:4096 | 一致 | 盤點複核 |  |
| 1105 | N4 shadow/cluster | L4097 分支 for (int dy = -2; dy <= 2; ++dy) | src/engine.cpp:4097 | 一致 | 盤點複核 |  |
| 1106 | N4 shadow/cluster | L4098 分支 for (int dx = -2; dx <= 2; ++dx) { | src/engine.cpp:4098 | 一致 | 盤點複核 |  |
| 1107 | N4 shadow/cluster | L4099 分支 if (std::max(std::abs(dx), std::abs(dy)) != 2) continue; | src/engine.cpp:4099 | 一致 | 盤點複核 |  |
| 1108 | N4 shadow/cluster | L4101 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:4101 | 一致 | 盤點複核 |  |
| 1109 | N4 shadow/cluster | L4104 分支 if (!nIds) return 1e100; | src/engine.cpp:4104 | 一致 | 盤點複核 |  |
| 1110 | N4 shadow/cluster | L4106 分支 for (int j = 0; j < nIds; ++j) { | src/engine.cpp:4106 | 一致 | 盤點複核 |  |
| 1111 | N4 shadow/cluster | L4113 分支 return pixelCostNorm(pix, wr.pred) | src/engine.cpp:4113 | 一致 | 盤點複核 |  |
| 1112 | N4 shadow/cluster | L4114 常數 + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w) | src/engine.cpp:4114 | 一致 | 盤點複核 |  |
| 1113 | N4 shadow/cluster | L4115 常數 + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w); | src/engine.cpp:4115 | 一致 | 盤點複核 |  |
| 1114 | N4 shadow/cluster | L4124 分支 for (int id = 0; id < nSeg; ++id) { | src/engine.cpp:4124 | 一致 | 盤點複核 |  |
| 1115 | N4 shadow/cluster | L4125 分支 if (!flagged[id]) continue; | src/engine.cpp:4125 | 一致 | 盤點複核 |  |
| 1116 | N4 shadow/cluster | L4129 分支 if (sts24[id].interior > 0) { | src/engine.cpp:4129 | 一致 | 盤點複核 |  |
| 1117 | N4 shadow/cluster | L4130 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:4130 | 一致 | 盤點複核 |  |
| 1118 | N4 shadow/cluster | L4132 常數 interiorCost += std::max(0.0, sts24[id].intQ[ch] - | src/engine.cpp:4132 | 一致 | 盤點複核 |  |
| 1119 | N4 shadow/cluster | L4139 分支 for (int cur : sts24[id].boundarySet) { | src/engine.cpp:4139 | 一致 | 盤點複核 |  |
| 1120 | N4 shadow/cluster | L4141 分支 if (sm.id[cur] != id) wk.boundary.push_back(cur); | src/engine.cpp:4141 | 一致 | 盤點複核 |  |
| 1121 | N4 shadow/cluster | L4150 分支 for (auto& wk : works) { | src/engine.cpp:4150 | 一致 | 盤點複核 |  |
| 1122 | N4 shadow/cluster | L4155 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:4155 | 一致 | 盤點複核 |  |
| 1123 | N4 shadow/cluster | L4157 分支 if (nx < 0 // ny < 0 // nx >= W // ny >= H) continue; | src/engine.cpp:4157 | 一致 | 盤點複核 |  |
| 1124 | N4 shadow/cluster | L4160 分支 if (nid < 0 // nid >= nSeg // flagged[nid]) continue; | src/engine.cpp:4160 | 一致 | 盤點複核 |  |
| 1125 | N4 shadow/cluster | L4163 分支 if (cost < best) { best = cost; outSeg = nid; } | src/engine.cpp:4163 | 一致 | 盤點複核 |  |
| 1126 | N4 shadow/cluster | L4165 分支 return best; | src/engine.cpp:4165 | 一致 | 盤點複核 |  |
| 1127 | N4 shadow/cluster | L4169 分支 for (size_t k = 0; k < wk.own.size(); ++k) { | src/engine.cpp:4169 | 一致 | 盤點複核 |  |
| 1128 | N4 shadow/cluster | L4174 分支 while (remaining > 0 && !pq.empty()) { | src/engine.cpp:4174 | 一致 | 盤點複核 |  |
| 1129 | N4 shadow/cluster | L4176 分支 if (sm.id[cur] != wk.seg) continue; // 已改屬 | src/engine.cpp:4176 | 一致 | 盤點複核 |  |
| 1130 | N4 shadow/cluster | L4178 分支 if (now != cost) { pq.emplace(now, order, cur); continue; } | src/engine.cpp:4178 | 一致 | 盤點複核 |  |
| 1131 | N4 shadow/cluster | L4191 分支 for (auto& wk : works) { | src/engine.cpp:4191 | 一致 | 盤點複核 |  |
| 1132 | N4 shadow/cluster | L4193 分支 for (int cur : wk.own) wk.after += pixelCost(cur, false); | src/engine.cpp:4193 | 一致 | 盤點複核 |  |
| 1133 | N4 shadow/cluster | L4194 分支 for (int cur : wk.boundary) wk.after += pixelCost(cur, false); | src/engine.cpp:4194 | 一致 | 盤點複核 |  |
| 1134 | N4 shadow/cluster | L4199 分支 for (auto& wk : works) { | src/engine.cpp:4199 | 一致 | 盤點複核 |  |
| 1135 | N4 shadow/cluster | L4208 分支 if (std::getenv("VEC_DEBUG_SEG")) | src/engine.cpp:4208 | 一致 | 盤點複核 |  |
| 1136 | N4 shadow/cluster | L4214 分支 if (!keep) | src/engine.cpp:4214 | 一致 | 盤點複核 |  |
| 1137 | N5 管線/分類 | L4215 分支 for (int cur : wk.own) sm.id[cur] = wk.seg; | src/engine.cpp:4215 | 一致 | 盤點複核 |  |
| 1138 | N5 管線/分類 | L4248 常數 ep.costPerColor = 0.15; ep.segIterations = r.segIter; | src/engine.cpp:4248 | 一致 | 盤點複核 |  |
| 1139 | N5 管線/分類 | L4250 分支 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4250 | 一致 | 盤點複核 |  |
| 1140 | N5 管線/分類 | L4261 常數 ep.riseFraction = 0.4; | src/engine.cpp:4261 | 一致 | 盤點複核 |  |
| 1141 | N5 管線/分類 | L4264 常數 ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定 | src/engine.cpp:4264 | 一致 | 盤點複核 |  |
| 1142 | N5 管線/分類 | L4266 常數 static const int cgRestartT[3][3] = {{10,100,100},{5,25,25},{5,5,5}}; | src/engine.cpp:4266 | 一致 | 盤點複核 |  |
| 1143 | N5 管線/分類 | L4267 常數 static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,300},{200,200,200}}; | src/engine.cpp:4267 | 一致 | 盤點複核 |  |
| 1144 | N5 管線/分類 | L4268 分支 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4268 | 一致 | 盤點複核 |  |
| 1145 | N5 管線/分類 | L4275 常數 ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5; | src/engine.cpp:4275 | 一致 | 盤點複核 |  |
| 1146 | N5 管線/分類 | L4287 常數 ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0.01; // audit11 preset | src/engine.cpp:4287 | 一致 | 盤點複核 |  |
| 1147 | N5 管線/分類 | L4288 分支 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4288 | 一致 | 盤點複核 |  |
| 1148 | N5 管線/分類 | L4292 分支 return ep; | src/engine.cpp:4292 | 一致 | 盤點複核 |  |
| 1149 | N5 管線/分類 | L4305 分支 for (auto& c : out.pixels) { | src/engine.cpp:4305 | 一致 | 盤點複核 |  |
| 1150 | N5 管線/分類 | L4306 常數 double a = c.a / 255.0; | src/engine.cpp:4306 | 一致 | 盤點複核 |  |
| 1151 | N5 管線/分類 | L4311 分支 return out; | src/engine.cpp:4311 | 一致 | 盤點複核 |  |
| 1152 | N5 管線/分類 | L4320 分支 if (st.flattenMode == 1 // st.flattenMode == 2) { | src/engine.cpp:4320 | 一致 | 盤點複核 |  |
| 1153 | N5 管線/分類 | L4321 常數 Color bg = st.flattenMode == 1 ? Color{255, 255, 255, 255} | src/engine.cpp:4321 | 一致 | 盤點複核 |  |
| 1154 | N5 管線/分類 | L4325 分支 for (auto& c : work.pixels) { | src/engine.cpp:4325 | 一致 | 盤點複核 |  |
| 1155 | N5 管線/分類 | L4330 常數 int n = (int)(float)(v * 255.0f + 0.5f); | src/engine.cpp:4330 | 一致 | 盤點複核 |  |
| 1156 | N5 管線/分類 | L4331 分支 return (uint8_t)std::max(0, std::min(255, n)); | src/engine.cpp:4331 | 一致 | 盤點複核 |  |
| 1157 | N5 管線/分類 | L4345 分支 return work; | src/engine.cpp:4345 | 一致 | 盤點複核 |  |
| 1158 | N5 管線/分類 | L4363 分支 if (W <= 0 // H <= 0) return {ImageType::Logo, 2}; | src/engine.cpp:4363 | 一致 | 盤點複核 |  |
| 1159 | N5 管線/分類 | L4365 分支 if ((long long)img.pixels.size() < N) return {ImageType::Logo, 2}; | src/engine.cpp:4365 | 一致 | 盤點複核 |  |
| 1160 | N5 管線/分類 | L4371 分支 if (x < 0) x = W > 1 ? 1 : 0; else if (x >= W) x = W > 1 ? W - 2 : 0; | src/engine.cpp:4371 | 一致 | 盤點複核 |  |
| 1161 | N5 管線/分類 | L4372 分支 if (y < 0) y = H > 1 ? 1 : 0; else if (y >= H) y = H > 1 ? H - 2 : 0; | src/engine.cpp:4372 | 一致 | 盤點複核 |  |
| 1162 | N5 管線/分類 | L4380 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:4380 | 一致 | 盤點複核 |  |
| 1163 | N5 管線/分類 | L4383 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:4383 | 一致 | 盤點複核 |  |
| 1164 | N5 管線/分類 | L4385 分支 for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - q[ch]; s1 += df * df; avg[ch | src/engine.cpp:4385 | 一致 | 盤點複核 |  |
| 1165 | N5 管線/分類 | L4388 分支 for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - avg[ch]; s2 += df * df; } | src/engine.cpp:4388 | 一致 | 盤點複核 |  |
| 1166 | N5 管線/分類 | L4400 分支 for (int i = 0; i < 6; ++i) { | src/engine.cpp:4400 | 一致 | 盤點複核 |  |
| 1167 | N5 管線/分類 | L4402 常數 L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BGRA 儲存序證據：0.11B+0.59G+ | src/engine.cpp:4402 | 一致 | 盤點複核 |  |
| 1168 | N5 管線/分類 | L4405 分支 for (int i = 0; i < 5; ++i) d[i] = L[i + 1] - L[i]; | src/engine.cpp:4405 | 一致 | 盤點複核 |  |
| 1169 | N5 管線/分類 | L4406 分支 if (d[2] < 0) for (int i = 0; i < 5; ++i) d[i] = -d[i]; | src/engine.cpp:4406 | 一致 | 盤點複核 |  |
| 1170 | N5 管線/分類 | L4407 分支 if (d[1] < 0) { d[1] = 0; d[0] = 0; } | src/engine.cpp:4407 | 一致 | 盤點複核 |  |
| 1171 | N5 管線/分類 | L4408 分支 if (d[3] < 0) { d[3] = 0; d[4] = 0; } | src/engine.cpp:4408 | 一致 | 盤點複核 |  |
| 1172 | N5 管線/分類 | L4409 分支 for (int i = 0; i < 5; ++i) if (d[i] < 0) d[i] = 0; | src/engine.cpp:4409 | 一致 | 盤點複核 |  |
| 1173 | N5 管線/分類 | L4411 分支 if (!(d[2] == mx && d[2] > 0.1)) return false; | src/engine.cpp:4411 | 一致 | 盤點複核 |  |
| 1174 | N5 管線/分類 | L4413 分支 for (int i = 0; i < 5; ++i) out[i] = sum > 0 ? d[i] / sum : 0; | src/engine.cpp:4413 | 一致 | 盤點複核 |  |
| 1175 | N5 管線/分類 | L4414 分支 return true; | src/engine.cpp:4414 | 一致 | 盤點複核 |  |
| 1176 | N5 管線/分類 | L4416 分支 for (int y = 2; y <= H - 4; ++y) for (int x = 2; x <= W - 4; ++x) { | src/engine.cpp:4416 | 一致 | 盤點複核 |  |
| 1177 | N5 管線/分類 | L4418 分支 if (profile(x, y, true, out)) { for (int i = 0; i < 5; ++i) prof[i] += out[i]; ++ | src/engine.cpp:4418 | 一致 | 盤點複核 |  |
| 1178 | N5 管線/分類 | L4419 分支 if (profile(x, y, false, out)) { for (int i = 0; i < 5; ++i) prof[i] += out[i]; + | src/engine.cpp:4419 | 一致 | 盤點複核 |  |
| 1179 | N5 管線/分類 | L4421 分支 if (strong) for (int i = 0; i < 5; ++i) prof[i] /= strong; | src/engine.cpp:4421 | 一致 | 盤點複核 |  |
| 1180 | N5 管線/分類 | L4423 常數 f[2] = 0.5 * (prof[4] + prof[0]); | src/engine.cpp:4423 | 一致 | 盤點複核 |  |
| 1181 | N5 管線/分類 | L4424 常數 f[3] = 0.5 * (prof[3] + prof[1]); | src/engine.cpp:4424 | 一致 | 盤點複核 |  |
| 1182 | N5 管線/分類 | L4429 分支 for (int id : seg) segCount = std::max(segCount, id + 1); | src/engine.cpp:4429 | 一致 | 盤點複核 |  |
| 1183 | N5 管線/分類 | L4432 分支 for (long long i = 0; i < N; ++i) { | src/engine.cpp:4432 | 一致 | 盤點複核 |  |
| 1184 | N5 管線/分類 | L4434 分支 if (sid < 0 // sid >= segCount) continue; | src/engine.cpp:4434 | 一致 | 盤點複核 |  |
| 1185 | N5 管線/分類 | L4436 分支 for (int ch = 0; ch < 4; ++ch) segSum[sid][ch] += v[ch]; | src/engine.cpp:4436 | 一致 | 盤點複核 |  |
| 1186 | N5 管線/分類 | L4444 分支 for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:4444 | 一致 | 盤點複核 |  |
| 1187 | N5 管線/分類 | L4446 分支 if (seg[i] == seg[i + 1] && seg[i] == seg[i + W] && seg[i] == seg[i + W + 1]) con | src/engine.cpp:4446 | 一致 | 盤點複核 |  |
| 1188 | N5 管線/分類 | L4449 分支 for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) { | src/engine.cpp:4449 | 一致 | 盤點複核 |  |
| 1189 | N5 管線/分類 | L4451 分支 if (bmask[i] <= 1 && bmask[i + 1] <= 1 && bmask[i + W] <= 1 && bmask[i + W + 1] < | src/engine.cpp:4451 | 一致 | 盤點複核 |  |
| 1190 | N5 管線/分類 | L4452 分支 if (!bmask[i]) bmask[i] = 1; | src/engine.cpp:4452 | 一致 | 盤點複核 |  |
| 1191 | N5 管線/分類 | L4453 分支 if (!bmask[i + 1]) bmask[i + 1] = 1; | src/engine.cpp:4453 | 一致 | 盤點複核 |  |
| 1192 | N5 管線/分類 | L4454 分支 if (!bmask[i + W]) bmask[i + W] = 1; | src/engine.cpp:4454 | 一致 | 盤點複核 |  |
| 1193 | N5 管線/分類 | L4455 分支 if (!bmask[i + W + 1]) bmask[i + W + 1] = 1; | src/engine.cpp:4455 | 一致 | 盤點複核 |  |
| 1194 | N5 管線/分類 | L4459 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:4459 | 一致 | 盤點複核 |  |
| 1195 | N5 管線/分類 | L4464 分支 for (int ch = 0; ch < 4; ++ch) { | src/engine.cpp:4464 | 一致 | 盤點複核 |  |
| 1196 | N5 管線/分類 | L4469 分支 if (bmask[(size_t)i]) { sumB += d2; ++cntB; } else { sumNB += d2; ++cntNB; } | src/engine.cpp:4469 | 一致 | 盤點複核 |  |
| 1197 | N5 管線/分類 | L4481 分支 for (long long i = 0; i < N; ++i) { Color c = img.pixels[(size_t)i]; | src/engine.cpp:4481 | 一致 | 盤點複核 |  |
| 1198 | N5 管線/分類 | L4487 分支 if (peaks.empty()) peaks.push_back({Color{0, 0, 0, 0}, (double)N}); // 無峰假峰（確定） | src/engine.cpp:4487 | 一致 | 盤點複核 |  |
| 1199 | N5 管線/分類 | L4493 分支 for (long long i = 0; i < N; ++i) { | src/engine.cpp:4493 | 一致 | 盤點複核 |  |
| 1200 | N5 管線/分類 | L4496 分支 for (int k = 0; k < K; ++k) { | src/engine.cpp:4496 | 一致 | 盤點複核 |  |
| 1201 | N5 管線/分類 | L4500 分支 if (d < bestD) { bestD = d; best = k; } | src/engine.cpp:4500 | 一致 | 盤點複核 |  |
| 1202 | N5 管線/分類 | L4503 分支 if (best >= 0) { | src/engine.cpp:4503 | 一致 | 盤點複核 |  |
| 1203 | N5 管線/分類 | L4505 分支 for (int ch = 0; ch < 4; ++ch) center[best][ch] += v[ch] * w; | src/engine.cpp:4505 | 一致 | 盤點複核 |  |
| 1204 | N5 管線/分類 | L4509 分支 for (int k = 0; k < K; ++k) if (cw[k] > 0) | src/engine.cpp:4509 | 一致 | 盤點複核 |  |
| 1205 | N5 管線/分類 | L4510 分支 for (int ch = 0; ch < 4; ++ch) center[k][ch] /= cw[k]; | src/engine.cpp:4510 | 一致 | 盤點複核 |  |
| 1206 | N5 管線/分類 | L4512 分支 for (long long i = 0; i < N; ++i) { | src/engine.cpp:4512 | 一致 | 盤點複核 |  |
| 1207 | N5 管線/分類 | L4513 分支 if (assign[(size_t)i] < 0) continue; | src/engine.cpp:4513 | 一致 | 盤點複核 |  |
| 1208 | N5 管線/分類 | L4516 分支 for (int ch = 0; ch < 4; ++ch) signedSum += v[ch] - center[assign[(size_t)i]][ch] | src/engine.cpp:4516 | 一致 | 盤點複核 |  |
| 1209 | N5 管線/分類 | L4526 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:4526 | 一致 | 盤點複核 |  |
| 1210 | N5 管線/分類 | L4534 分支 for (int a = 0; a < 16; ++a) for (int b = 0; b < 16; ++b) | src/engine.cpp:4534 | 一致 | 盤點複核 |  |
| 1211 | N5 管線/分類 | L4535 分支 for (int g = 0; g < 16; ++g) for (int r = 0; r < 16; ++r) rem += bins[r][g][b][a] | src/engine.cpp:4535 | 一致 | 盤點複核 |  |
| 1212 | N5 管線/分類 | L4536 分支 return total > 0 ? rem / total : 0; | src/engine.cpp:4536 | 一致 | 盤點複核 |  |
| 1213 | N5 管線/分類 | L4538 分支 for (auto& pk : peaks) | src/engine.cpp:4538 | 一致 | 盤點複核 |  |
| 1214 | N5 管線/分類 | L4541 分支 for (auto& pk : peaks) | src/engine.cpp:4541 | 一致 | 盤點複核 |  |
| 1215 | N5 管線/分類 | L4542 分支 for (int da = -1; da <= 1; ++da) for (int db = -1; db <= 1; ++db) | src/engine.cpp:4542 | 一致 | 盤點複核 |  |
| 1216 | N5 管線/分類 | L4543 分支 for (int dg = -1; dg <= 1; ++dg) for (int dr = -1; dr <= 1; ++dr) { | src/engine.cpp:4543 | 一致 | 盤點複核 |  |
| 1217 | N5 管線/分類 | L4546 分支 if (r < 0 // g < 0 // b < 0 // a < 0 // r >= 16 // g >= 16 // b >= 16 // a >= 16) | src/engine.cpp:4546 | 一致 | 盤點複核 |  |
| 1218 | N5 管線/分類 | L4550 分支 for (size_t i = 0; i < peaks.size(); ++i) for (size_t j = i + 1; j < peaks.size() | src/engine.cpp:4550 | 一致 | 盤點複核 |  |
| 1219 | N5 管線/分類 | L4554 分支 for (int t = 0; t < pts; ++t) { | src/engine.cpp:4554 | 一致 | 盤點複核 |  |
| 1220 | N5 管線/分類 | L4556 常數 int r = int(std::round((a[0] + (b[0] - a[0]) * u) * 255)) >> 4; | src/engine.cpp:4556 | 一致 | 盤點複核 |  |
| 1221 | N5 管線/分類 | L4557 常數 int g = int(std::round((a[1] + (b[1] - a[1]) * u) * 255)) >> 4; | src/engine.cpp:4557 | 一致 | 盤點複核 |  |
| 1222 | N5 管線/分類 | L4558 常數 int bb = int(std::round((a[2] + (b[2] - a[2]) * u) * 255)) >> 4; | src/engine.cpp:4558 | 一致 | 盤點複核 |  |
| 1223 | N5 管線/分類 | L4559 常數 int al = int(std::round((a[3] + (b[3] - a[3]) * u) * 255)) >> 4; | src/engine.cpp:4559 | 一致 | 盤點複核 |  |
| 1224 | N5 管線/分類 | L4575 分支 if (f[18] >= 0.0134977) { | src/engine.cpp:4575 | 一致 | 盤點複核 |  |
| 1225 | N5 管線/分類 | L4576 分支 if (f[5] >= 0.867741) { | src/engine.cpp:4576 | 一致 | 盤點複核 |  |
| 1226 | N5 管線/分類 | L4577 分支 if (f[2] < 0.0124402) { | src/engine.cpp:4577 | 一致 | 盤點複核 |  |
| 1227 | N5 管線/分類 | L4578 分支 if (f[4] < 0.984352) { | src/engine.cpp:4578 | 一致 | 盤點複核 |  |
| 1228 | N5 管線/分類 | L4579 分支 if (f[3] >= 0.091711) return AA(2); | src/engine.cpp:4579 | 一致 | 盤點複核 |  |
| 1229 | N5 管線/分類 | L4580 分支 return f[7] < 0.00301763 ? AA(2) : PH; | src/engine.cpp:4580 | 一致 | 盤點複核 |  |
| 1230 | N5 管線/分類 | L4582 分支 return LG; | src/engine.cpp:4582 | 一致 | 盤點複核 |  |
| 1231 | N5 管線/分類 | L4584 分支 if (f[0] >= 0.241446) return f[3] >= 0.132534 ? AA(2) : PH; | src/engine.cpp:4584 | 一致 | 盤點複核 |  |
| 1232 | N5 管線/分類 | L4585 分支 if (f[3] >= 0.183605) { | src/engine.cpp:4585 | 一致 | 盤點複核 |  |
| 1233 | N5 管線/分類 | L4586 分支 if (f[7] >= 0.00268996) return f[15] < 1.19829 ? AA(1) : PH; | src/engine.cpp:4586 | 一致 | 盤點複核 |  |
| 1234 | N5 管線/分類 | L4587 分支 return PH; | src/engine.cpp:4587 | 一致 | 盤點複核 |  |
| 1235 | N5 管線/分類 | L4589 分支 if (f[2] >= 0.0225216) return f[2] >= 0.103327 ? AA(1) : PH; | src/engine.cpp:4589 | 一致 | 盤點複核 |  |
| 1236 | N5 管線/分類 | L4590 分支 if (f[5] >= 0.915114) { | src/engine.cpp:4590 | 一致 | 盤點複核 |  |
| 1237 | N5 管線/分類 | L4591 分支 if (f[4] < 0.649337) return AA(2); | src/engine.cpp:4591 | 一致 | 盤點複核 |  |
| 1238 | N5 管線/分類 | L4592 分支 return f[13] >= 80543.5 ? AA(2) : PH; | src/engine.cpp:4592 | 一致 | 盤點複核 |  |
| 1239 | N5 管線/分類 | L4594 分支 return PH; | src/engine.cpp:4594 | 一致 | 盤點複核 |  |
| 1240 | N5 管線/分類 | L4596 分支 if (f[18] < 0.0649332) { | src/engine.cpp:4596 | 一致 | 盤點複核 |  |
| 1241 | N5 管線/分類 | L4597 分支 if (f[15] < 0.0323685) return AA(2); | src/engine.cpp:4597 | 一致 | 盤點複核 |  |
| 1242 | N5 管線/分類 | L4598 分支 return f[10] >= 9497.5 ? AA(1) : PH; | src/engine.cpp:4598 | 一致 | 盤點複核 |  |
| 1243 | N5 管線/分類 | L4600 分支 if (f[0] >= 0.20806) return f[0] >= 0.928628 ? AA(0) : PH; | src/engine.cpp:4600 | 一致 | 盤點複核 |  |
| 1244 | N5 管線/分類 | L4601 分支 if (f[15] < 0.158062 && f[4] < 0.619184 && f[7] < 0.00190362) | src/engine.cpp:4601 | 一致 | 盤點複核 |  |
| 1245 | N5 管線/分類 | L4602 分支 return f[1] < 0.00002355 ? AA(2) : PH; | src/engine.cpp:4602 | 一致 | 盤點複核 |  |
| 1246 | N5 管線/分類 | L4603 分支 return PH; | src/engine.cpp:4603 | 一致 | 盤點複核 |  |
| 1247 | N5 管線/分類 | L4605 分支 if (f[4] >= 0.960049) { | src/engine.cpp:4605 | 一致 | 盤點複核 |  |
| 1248 | N5 管線/分類 | L4606 分支 if (f[18] >= 0.000000516) { | src/engine.cpp:4606 | 一致 | 盤點複核 |  |
| 1249 | N5 管線/分類 | L4607 分支 if (f[0] < 0.380912) return f[2] >= 0.00114401 ? AA(1) : AA(2); | src/engine.cpp:4607 | 一致 | 盤點複核 |  |
| 1250 | N5 管線/分類 | L4608 分支 return AA(1); | src/engine.cpp:4608 | 一致 | 盤點複核 |  |
| 1251 | N5 管線/分類 | L4610 分支 return f[2] >= 0.00130897 ? AA(2) : LG; | src/engine.cpp:4610 | 一致 | 盤點複核 |  |
| 1252 | N5 管線/分類 | L4612 分支 if (f[2] >= 0.0197072) { | src/engine.cpp:4612 | 一致 | 盤點複核 |  |
| 1253 | N5 管線/分類 | L4613 分支 if (f[18] < 0.00291393) { | src/engine.cpp:4613 | 一致 | 盤點複核 |  |
| 1254 | N5 管線/分類 | L4614 分支 if (f[2] < 0.0285461) { | src/engine.cpp:4614 | 一致 | 盤點複核 |  |
| 1255 | N5 管線/分類 | L4615 分支 if (f[4] < 0.674069) return f[2] >= 0.0238979 ? AA(1) : AA(2); | src/engine.cpp:4615 | 一致 | 盤點複核 |  |
| 1256 | N5 管線/分類 | L4616 分支 if (f[18] >= 0.00132773) return AA(2); | src/engine.cpp:4616 | 一致 | 盤點複核 |  |
| 1257 | N5 管線/分類 | L4617 分支 return extHit ? AA(1) : AA(2); | src/engine.cpp:4617 | 一致 | 盤點複核 |  |
| 1258 | N5 管線/分類 | L4619 分支 return AA(1); | src/engine.cpp:4619 | 一致 | 盤點複核 |  |
| 1259 | N5 管線/分類 | L4621 分支 if (f[12] < 2.63168) return f[2] >= 0.0540923 ? AA(1) : PH; | src/engine.cpp:4621 | 一致 | 盤點複核 |  |
| 1260 | N5 管線/分類 | L4622 分支 if (f[2] >= 0.0380126 // f[0] >= 0.400423 // f[3] >= 0.136656) return AA(1); | src/engine.cpp:4622 | 一致 | 盤點複核 |  |
| 1261 | N5 管線/分類 | L4623 分支 return f[8] >= 0.000193388 ? AA(2) : PH; | src/engine.cpp:4623 | 一致 | 盤點複核 |  |
| 1262 | N5 管線/分類 | L4625 分支 if (f[18] < 0.00219943) { | src/engine.cpp:4625 | 一致 | 盤點複核 |  |
| 1263 | N5 管線/分類 | L4626 分支 if (f[3] >= 0.0923396) { | src/engine.cpp:4626 | 一致 | 盤點複核 |  |
| 1264 | N5 管線/分類 | L4627 分支 if (f[2] >= 0.0111265) { | src/engine.cpp:4627 | 一致 | 盤點複核 |  |
| 1265 | N5 管線/分類 | L4628 分支 if (f[8] < 0.000665414) { | src/engine.cpp:4628 | 一致 | 盤點複核 |  |
| 1266 | N5 管線/分類 | L4629 分支 if (f[9] >= 400368) return f[19] < 0.0000003515 ? AA(1) : AA(2); | src/engine.cpp:4629 | 一致 | 盤點複核 |  |
| 1267 | N5 管線/分類 | L4630 分支 return AA(2); | src/engine.cpp:4630 | 一致 | 盤點複核 |  |
| 1268 | N5 管線/分類 | L4632 分支 return AA(1); | src/engine.cpp:4632 | 一致 | 盤點複核 |  |
| 1269 | N5 管線/分類 | L4634 分支 return AA(2); | src/engine.cpp:4634 | 一致 | 盤點複核 |  |
| 1270 | N5 管線/分類 | L4636 分支 if (f[16] < 0.111529 // f[11] >= 0.00792502) return AA(2); | src/engine.cpp:4636 | 一致 | 盤點複核 |  |
| 1271 | N5 管線/分類 | L4637 分支 return f[13] >= 57.5 ? AA(1) : AA(0); | src/engine.cpp:4637 | 一致 | 盤點複核 |  |
| 1272 | N5 管線/分類 | L4639 分支 if (f[0] >= 0.406237) return AA(2); | src/engine.cpp:4639 | 一致 | 盤點複核 |  |
| 1273 | N5 管線/分類 | L4640 分支 return f[2] >= 0.0162755 ? PH : AA(2); | src/engine.cpp:4640 | 一致 | 盤點複核 |  |
| 1274 | N5 管線/分類 | L4648 分支 for (auto& c : img.pixels) { | src/engine.cpp:4648 | 一致 | 盤點複核 |  |
| 1275 | N5 管線/分類 | L4649 分支 if (c.a == 0) { if (mode == 0) mode = 1; } | src/engine.cpp:4649 | 一致 | 盤點複核 |  |
| 1276 | N5 管線/分類 | L4650 分支 else if (c.a < 255) return 2; | src/engine.cpp:4650 | 一致 | 盤點複核 |  |
| 1277 | N5 管線/分類 | L4652 分支 return mode; | src/engine.cpp:4652 | 一致 | 盤點複核 |  |
| 1278 | N5 管線/分類 | L4655 分支 if (mode <= 0 // mode > 2) return img; // audit3: 原版(mode-1)<=1才壓平 | src/engine.cpp:4655 | 一致 | 盤點複核 |  |
| 1279 | N5 管線/分類 | L4656 分支 if (mode == 1) bg = Color{255, 255, 255, 255}; | src/engine.cpp:4656 | 一致 | 盤點複核 |  |
| 1280 | N5 管線/分類 | L4658 分支 for (auto& c : out.pixels) { | src/engine.cpp:4658 | 一致 | 盤點複核 |  |
| 1281 | N5 管線/分類 | L4659 常數 double a = c.a / 255.0; | src/engine.cpp:4659 | 一致 | 盤點複核 |  |
| 1282 | N5 管線/分類 | L4663 常數 c.a = 255; | src/engine.cpp:4663 | 一致 | 盤點複核 |  |
| 1283 | N5 管線/分類 | L4665 分支 return out; | src/engine.cpp:4665 | 一致 | 盤點複核 |  |
| 1284 | N5 管線/分類 | L4670 分支 return st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed); | src/engine.cpp:4670 | 一致 | 盤點複核 |  |
| 1285 | N5 管線/分類 | L4676 常數 static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}}; | src/engine.cpp:4676 | 一致 | 盤點複核 |  |
| 1286 | N5 管線/分類 | L4678 常數 static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}}; | src/engine.cpp:4678 | 一致 | 盤點複核 |  |
| 1287 | N5 管線/分類 | L4681 分支 for (int ph = 0; ph < 3; ++ph) { | src/engine.cpp:4681 | 一致 | 盤點複核 |  |
| 1288 | N5 管線/分類 | L4685 常數 priorMin[a][ph] * std::exp(std::log(priorMax[a][ph] / priorMin[a][ph]) / 11.0 * ( | src/engine.cpp:4685 | 一致 | 盤點複核 |  |
| 1289 | N5 管線/分類 | L4687 常數 lenMin[a][ph] * std::exp(std::log(lenMax[a][ph] / lenMin[a][ph]) / 11.0 * (s - 1) | src/engine.cpp:4687 | 一致 | 盤點複核 |  |
| 1290 | N5 管線/分類 | L4703 分支 if (progress) progress(pct, phase); | src/engine.cpp:4703 | 一致 | 盤點複核 |  |
| 1291 | N5 管線/分類 | L4706 分支 if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; } | src/engine.cpp:4706 | 一致 | 盤點複核 |  |
| 1292 | N5 管線/分類 | L4717 分支 for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) { | src/engine.cpp:4717 | 一致 | 盤點複核 |  |
| 1293 | N5 管線/分類 | L4719 分支 if (label[i] < 0 // r.pixelShapeId[i] >= 0) continue; | src/engine.cpp:4719 | 一致 | 盤點複核 |  |
| 1294 | N5 管線/分類 | L4724 分支 while (!stack.empty()) { | src/engine.cpp:4724 | 一致 | 盤點複核 |  |
| 1295 | N5 管線/分類 | L4728 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:4728 | 一致 | 盤點複核 |  |
| 1296 | N5 管線/分類 | L4730 分支 if (nx < 0 // ny < 0 // nx >= img.width // ny >= img.height) continue; | src/engine.cpp:4730 | 一致 | 盤點複核 |  |
| 1297 | N5 管線/分類 | L4733 分支 if (r.pixelShapeId[ni] < 0 && identN == ident0 && label[ni] >= 0) { | src/engine.cpp:4733 | 一致 | 盤點複核 |  |
| 1298 | N5 管線/分類 | L4741 分支 if (segMap) for (auto& sg : segMap->segs) segPalette.push_back(sg.paletteIndex); | src/engine.cpp:4741 | 一致 | 盤點複核 |  |
| 1299 | N5 管線/分類 | L4745 分支 if (stSmooth.advanced) | src/engine.cpp:4745 | 一致 | 盤點複核 |  |
| 1300 | N5 管線/分類 | L4750 分支 if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; } | src/engine.cpp:4750 | 一致 | 盤點複核 |  |
| 1301 | N5 管線/分類 | L4753 分支 for (size_t ci = 0; ci < chains.size(); ++ci) { | src/engine.cpp:4753 | 一致 | 盤點複核 |  |
| 1302 | N5 管線/分類 | L4754 分支 if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; } | src/engine.cpp:4754 | 一致 | 盤點複核 |  |
| 1303 | N5 管線/分類 | L4755 分支 if ((ci & 3) == 0) tracker.triggerRatio(1, 10, (long long)ci, (long long)chains.s | src/engine.cpp:4755 | 一致 | 盤點複核 |  |
| 1304 | N5 管線/分類 | L4762 分支 for (int shapeId = 0; shapeId < (int)shapeLabel.size(); ++shapeId) { | src/engine.cpp:4762 | 一致 | 盤點複核 |  |
| 1305 | N5 管線/分類 | L4764 分支 if (idx < 0 // idx >= (int)r.palette.size()) continue; | src/engine.cpp:4764 | 一致 | 盤點複核 |  |
| 1306 | N5 管線/分類 | L4766 分支 for (int i = 0; i < (int)chains.size(); ++i) { | src/engine.cpp:4766 | 一致 | 盤點複核 |  |
| 1307 | N5 管線/分類 | L4767 分支 if (chains[i].compRight == shapeId) uses.push_back({i, false, false}); | src/engine.cpp:4767 | 一致 | 盤點複核 |  |
| 1308 | N5 管線/分類 | L4768 分支 else if (chains[i].compLeft == shapeId) uses.push_back({i, true, false}); | src/engine.cpp:4768 | 一致 | 盤點複核 |  |
| 1309 | N5 管線/分類 | L4770 分支 if (uses.empty()) continue; | src/engine.cpp:4770 | 一致 | 盤點複核 |  |
| 1310 | N5 管線/分類 | L4776 分支 return u.reversed ? c.pts.back() : c.pts.front(); | src/engine.cpp:4776 | 一致 | 盤點複核 |  |
| 1311 | N5 管線/分類 | L4780 分支 return u.reversed ? c.pts.front() : c.pts.back(); | src/engine.cpp:4780 | 一致 | 盤點複核 |  |
| 1312 | N5 管線/分類 | L4782 分支 for (size_t ui = 0; ui < uses.size(); ++ui) { | src/engine.cpp:4782 | 一致 | 盤點複核 |  |
| 1313 | N5 管線/分類 | L4783 分支 if (uses[ui].used) continue; | src/engine.cpp:4783 | 一致 | 盤點複核 |  |
| 1314 | N5 管線/分類 | L4790 分支 while (true) { | src/engine.cpp:4790 | 一致 | 盤點複核 |  |
| 1315 | N5 管線/分類 | L4794 分支 for (auto& s : segs) sp.segs.push_back(s); | src/engine.cpp:4794 | 一致 | 盤點複核 |  |
| 1316 | N5 管線/分類 | L4796 分支 if (c.closed) break; | src/engine.cpp:4796 | 一致 | 盤點複核 |  |
| 1317 | N5 管線/分類 | L4797 分支 if (std::hypot(curEnd.x - sp.start.x, curEnd.y - sp.start.y) < 0.01) break; | src/engine.cpp:4797 | 一致 | 盤點複核 |  |
| 1318 | N5 管線/分類 | L4805 分支 if (m >= 2) { | src/engine.cpp:4805 | 一致 | 盤點複核 |  |
| 1319 | N5 管線/分類 | L4806 分支 if (uses[cur].reversed) { | src/engine.cpp:4806 | 一致 | 盤點複核 |  |
| 1320 | N5 管線/分類 | L4808 分支 while (k + 1 < m && std::hypot(cc.pts[k].x - cc.pts[0].x, cc.pts[k].y - cc.pts[0] | src/engine.cpp:4808 | 一致 | 盤點複核 |  |
| 1321 | N5 管線/分類 | L4812 分支 while (k > 0 && std::hypot(cc.pts[k].x - cc.pts[m-1].x, cc.pts[k].y - cc.pts[m-1] | src/engine.cpp:4812 | 一致 | 盤點複核 |  |
| 1322 | N5 管線/分類 | L4817 分支 for (size_t cand = 0; cand < uses.size(); ++cand) { | src/engine.cpp:4817 | 一致 | 盤點複核 |  |
| 1323 | N5 管線/分類 | L4818 分支 if (uses[cand].used) continue; | src/engine.cpp:4818 | 一致 | 盤點複核 |  |
| 1324 | N5 管線/分類 | L4820 分支 if (std::hypot(s.x - curEnd.x, s.y - curEnd.y) > 0.01) continue; | src/engine.cpp:4820 | 一致 | 盤點複核 |  |
| 1325 | N5 管線/分類 | L4825 分支 if (m >= 2) { | src/engine.cpp:4825 | 一致 | 盤點複核 |  |
| 1326 | N5 管線/分類 | L4826 分支 if (uses[cand].reversed) { | src/engine.cpp:4826 | 一致 | 盤點複核 |  |
| 1327 | N5 管線/分類 | L4828 分支 while (k > 0 && std::hypot(cc.pts[k].x - cc.pts[m-1].x, cc.pts[k].y - cc.pts[m-1] | src/engine.cpp:4828 | 一致 | 盤點複核 |  |
| 1328 | N5 管線/分類 | L4832 分支 while (k + 1 < m && std::hypot(cc.pts[k].x - cc.pts[0].x, cc.pts[k].y - cc.pts[0] | src/engine.cpp:4832 | 一致 | 盤點複核 |  |
| 1329 | N5 管線/分類 | L4841 分支 if (score > bestScore) { bestScore = score; next = (int)cand; } | src/engine.cpp:4841 | 一致 | 盤點複核 |  |
| 1330 | N5 管線/分類 | L4843 分支 if (next < 0) break; | src/engine.cpp:4843 | 一致 | 盤點複核 |  |
| 1331 | N5 管線/分類 | L4846 分支 if (!sp.segs.empty()) { | src/engine.cpp:4846 | 一致 | 盤點複核 |  |
| 1332 | N5 管線/分類 | L4851 分支 if (!cp.subs.empty()) r.paths.push_back(std::move(cp)); | src/engine.cpp:4851 | 一致 | 盤點複核 |  |
| 1333 | N5 管線/分類 | L4859 分支 for (int x = 0; x < img.width; ++x) bump(r.pixelShapeId[x]); | src/engine.cpp:4859 | 一致 | 盤點複核 |  |
| 1334 | N5 管線/分類 | L4860 分支 if (img.height > 1) | src/engine.cpp:4860 | 一致 | 盤點複核 |  |
| 1335 | N5 管線/分類 | L4861 分支 for (int x = 0; x < img.width; ++x) bump(r.pixelShapeId[(size_t)(img.height - 1)  | src/engine.cpp:4861 | 一致 | 盤點複核 |  |
| 1336 | N5 管線/分類 | L4862 分支 for (int y = 1; y + 1 < img.height; ++y) { | src/engine.cpp:4862 | 一致 | 盤點複核 |  |
| 1337 | N5 管線/分類 | L4864 分支 if (img.width > 1) bump(r.pixelShapeId[(size_t)y * img.width + img.width - 1]); | src/engine.cpp:4864 | 一致 | 盤點複核 |  |
| 1338 | N5 管線/分類 | L4867 分支 for (size_t i = 0; i < borderCount.size(); ++i) | src/engine.cpp:4867 | 一致 | 盤點複核 |  |
| 1339 | N5 管線/分類 | L4868 分支 if (borderCount[i] > bestCount) { bestCount = borderCount[i]; best = (int)i; } | src/engine.cpp:4868 | 一致 | 盤點複核 |  |
| 1340 | N5 管線/分類 | L4869 分支 if (best >= 0 && bestCount > (img.width + img.height) / 2) | src/engine.cpp:4869 | 一致 | 盤點複核 |  |
| 1341 | N5 管線/分類 | L4870 分支 for (auto& cp : r.paths) if (cp.shapeId == best) cp.backgroundCandidate = true; | src/engine.cpp:4870 | 一致 | 盤點複核 |  |
| 1342 | N5 管線/分類 | L4873 常數 report(100, "done"); | src/engine.cpp:4873 | 一致 | 盤點複核 |  |
| 1343 | N5 管線/分類 | L4874 分支 return r; | src/engine.cpp:4874 | 一致 | 盤點複核 |  |
| 1344 | N5 管線/分類 | L4881 分支 return img.width > 0 && img.height > 0 && | src/engine.cpp:4881 | 一致 | 盤點複核 |  |
| 1345 | N5 管線/分類 | L4888 常數 s.fitTol = fin(s.fitTol, 0); s.smooth = std::max(0.0, fin(s.smooth, 1.0)); | src/engine.cpp:4888 | 一致 | 盤點複核 |  |
| 1346 | N5 管線/分類 | L4890 常數 s.cornerDeg = std::max(0.0, std::min(180.0, fin(s.cornerDeg, 100))); | src/engine.cpp:4890 | 一致 | 盤點複核 |  |
| 1347 | N5 管線/分類 | L4892 常數 s.ep.costPerColor = std::max(0.0, fin(s.ep.costPerColor, 0.15)); | src/engine.cpp:4892 | 一致 | 盤點複核 |  |
| 1348 | N5 管線/分類 | L4893 常數 s.ep.lambdaInitial = std::max(1e-12, fin(s.ep.lambdaInitial, 0.0001)); | src/engine.cpp:4893 | 一致 | 盤點複核 |  |
| 1349 | N5 管線/分類 | L4894 常數 s.ep.lambdaFinal = std::max(0.0, fin(s.ep.lambdaFinal, 0.5)); | src/engine.cpp:4894 | 一致 | 盤點複核 |  |
| 1350 | N5 管線/分類 | L4895 常數 s.ep.lambdaPre = std::max(0.0, fin(s.ep.lambdaPre, 0.0001)); | src/engine.cpp:4895 | 一致 | 盤點複核 |  |
| 1351 | N5 管線/分類 | L4896 常數 s.ep.priorStrength = std::max(0.0, fin(s.ep.priorStrength, 10)); | src/engine.cpp:4896 | 一致 | 盤點複核 |  |
| 1352 | N5 管線/分類 | L4897 常數 s.ep.bezierStatThresh = std::max(0.0, fin(s.ep.bezierStatThresh, 0.6)); | src/engine.cpp:4897 | 一致 | 盤點複核 |  |
| 1353 | N5 管線/分類 | L4898 常數 s.ep.bezierStatInitial = std::max(0.0, fin(s.ep.bezierStatInitial, 1e-8)); | src/engine.cpp:4898 | 一致 | 盤點複核 |  |
| 1354 | N5 管線/分類 | L4899 常數 s.ep.segIterations = std::max(0, std::min(10000, s.ep.segIterations)); | src/engine.cpp:4899 | 一致 | 盤點複核 |  |
| 1355 | N5 管線/分類 | L4900 常數 s.ep.bezierMaxIterations = std::max(0, std::min(1000, s.ep.bezierMaxIterations)); | src/engine.cpp:4900 | 一致 | 盤點複核 |  |
| 1356 | N5 管線/分類 | L4903 分支 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4903 | 一致 | 盤點複核 |  |
| 1357 | N5 管線/分類 | L4904 常數 s.ep.priorStrengths[i] = std::max(0.0, fin(s.ep.priorStrengths[i], 10)); | src/engine.cpp:4904 | 一致 | 盤點複核 |  |
| 1358 | N5 管線/分類 | L4905 常數 s.ep.lengthPenalties[i] = std::max(0.0, fin(s.ep.lengthPenalties[i], 0.5)); | src/engine.cpp:4905 | 一致 | 盤點複核 |  |
| 1359 | N5 管線/分類 | L4906 常數 s.ep.cgMaxIter[i] = std::max(0, std::min(100000, s.ep.cgMaxIter[i])); | src/engine.cpp:4906 | 一致 | 盤點複核 |  |
| 1360 | N5 管線/分類 | L4908 分支 for (int i = 0; i < 3; ++i) { // audit6 CG參數防護（restart除零等） | src/engine.cpp:4908 | 一致 | 盤點複核 |  |
| 1361 | N5 管線/分類 | L4913 常數 s.ep.cgRelTol[i] = std::max(0.0, fin(s.ep.cgRelTol[i], 1e-5)); | src/engine.cpp:4913 | 一致 | 盤點複核 |  |
| 1362 | N5 管線/分類 | L4914 常數 s.ep.cgAbsTol[i] = std::max(0.0, fin(s.ep.cgAbsTol[i], 1e-5)); | src/engine.cpp:4914 | 一致 | 盤點複核 |  |
| 1363 | N5 管線/分類 | L4917 常數 s.ep.cgMinEps = std::max(0.0, fin(s.ep.cgMinEps, 1e-6)); | src/engine.cpp:4917 | 一致 | 盤點複核 |  |
| 1364 | N5 管線/分類 | L4918 常數 s.ep.lengthPenalty = std::max(0.0, fin(s.ep.lengthPenalty, 0.5)); | src/engine.cpp:4918 | 一致 | 盤點複核 |  |
| 1365 | N5 管線/分類 | L4919 常數 s.ep.sizePenaltyWeight = std::max(0.0, fin(s.ep.sizePenaltyWeight, 0)); | src/engine.cpp:4919 | 一致 | 盤點複核 |  |
| 1366 | N5 管線/分類 | L4922 常數 s.ep.punctureCornerThresh = std::max(0.0, fin(s.ep.punctureCornerThresh, 1.2)); | src/engine.cpp:4922 | 一致 | 盤點複核 |  |
| 1367 | N5 管線/分類 | L4923 常數 s.ep.punctureFlatnessThresh = std::max(0.0, fin(s.ep.punctureFlatnessThresh, 0.2) | src/engine.cpp:4923 | 一致 | 盤點複核 |  |
| 1368 | N5 管線/分類 | L4924 常數 s.ep.riseFraction = std::max(0.0, fin(s.ep.riseFraction, 0.4)); | src/engine.cpp:4924 | 一致 | 盤點複核 |  |
| 1369 | N5 管線/分類 | L4925 常數 s.minArea = std::min(s.minArea, 1000000000); // audit7 上限防極大值全合併溢位路徑 | src/engine.cpp:4925 | 一致 | 盤點複核 |  |
| 1370 | N5 管線/分類 | L4927 常數 s.ep.edgeWeightScale = std::max(0.0, fin(s.ep.edgeWeightScale, 42)); | src/engine.cpp:4927 | 一致 | 盤點複核 |  |
| 1371 | N5 管線/分類 | L4928 常數 s.ep.edgeWeightFloor = std::max(0.0, fin(s.ep.edgeWeightFloor, 0.0032)); | src/engine.cpp:4928 | 一致 | 盤點複核 |  |
| 1372 | N5 管線/分類 | L4929 常數 s.ep.subPixelLambdaF = std::max(0.0, fin(s.ep.subPixelLambdaF, 0.1)); | src/engine.cpp:4929 | 一致 | 盤點複核 |  |
| 1373 | N5 管線/分類 | L4930 常數 s.ep.beachLambdaF = std::max(0.0, fin(s.ep.beachLambdaF, 1e-5)); | src/engine.cpp:4930 | 一致 | 盤點複核 |  |
| 1374 | N5 管線/分類 | L4931 常數 s.ep.colorClusterMargin = fin(s.ep.colorClusterMargin, 0.1); | src/engine.cpp:4931 | 一致 | 盤點複核 |  |
| 1375 | N5 管線/分類 | L4932 常數 s.ep.selfWeightEps = std::max(0.0, fin(s.ep.selfWeightEps, 0.1)); | src/engine.cpp:4932 | 一致 | 盤點複核 |  |
| 1376 | N5 管線/分類 | L4933 常數 s.ep.selfWeightPenaltyLow = std::max(0.0, fin(s.ep.selfWeightPenaltyLow, 0.01)); | src/engine.cpp:4933 | 一致 | 盤點複核 |  |
| 1377 | N5 管線/分類 | L4934 常數 s.ep.selfWeightPenaltyHigh = std::max(0.0, fin(s.ep.selfWeightPenaltyHigh, 1)); | src/engine.cpp:4934 | 一致 | 盤點複核 |  |
| 1378 | N5 管線/分類 | L4935 常數 s.ep.airPressureWeight = std::max(0.0, fin(s.ep.airPressureWeight, 5)); | src/engine.cpp:4935 | 一致 | 盤點複核 |  |
| 1379 | N5 管線/分類 | L4936 常數 s.ep.antiInvMeasScale = std::max(0.0, fin(s.ep.antiInvMeasScale, 1.5)); | src/engine.cpp:4936 | 一致 | 盤點複核 |  |
| 1380 | N5 管線/分類 | L4937 常數 s.ep.antiInvPriorScale = std::max(0.0, fin(s.ep.antiInvPriorScale, 1.5)); | src/engine.cpp:4937 | 一致 | 盤點複核 |  |
| 1381 | N5 管線/分類 | L4938 常數 s.ep.cgMaxEps = std::max(0.0, fin(s.ep.cgMaxEps, 0.01)); | src/engine.cpp:4938 | 一致 | 盤點複核 |  |
| 1382 | N5 管線/分類 | L4939 常數 s.ep.cgStepFraction = std::max(0.0, fin(s.ep.cgStepFraction, 0.1)); | src/engine.cpp:4939 | 一致 | 盤點複核 |  |
| 1383 | N5 管線/分類 | L4940 常數 s.ep.cgQuadRelTol = std::max(0.0, fin(s.ep.cgQuadRelTol, 0.001)); | src/engine.cpp:4940 | 一致 | 盤點複核 |  |
| 1384 | N5 管線/分類 | L4941 常數 s.ep.cgMaxStep = std::max(0.0, fin(s.ep.cgMaxStep, 0.3)); | src/engine.cpp:4941 | 一致 | 盤點複核 |  |
| 1385 | N5 管線/分類 | L4942 常數 s.ep.cgBlindBlend = fin(s.ep.cgBlindBlend, 0.5); | src/engine.cpp:4942 | 一致 | 盤點複核 |  |
| 1386 | N5 管線/分類 | L4943 常數 s.ep.cgQuadMaxIter = std::max(0, std::min(1000, s.ep.cgQuadMaxIter)); | src/engine.cpp:4943 | 一致 | 盤點複核 |  |
| 1387 | N5 管線/分類 | L4948 分支 if (s.fixedPalette.size() > 256) s.fixedPalette.resize(256); // 防護:costCache乘積 | src/engine.cpp:4948 | 一致 | 盤點複核 |  |
| 1388 | N5 管線/分類 | L4949 分支 return s; | src/engine.cpp:4949 | 一致 | 盤點複核 |  |
| 1389 | N5 管線/分類 | L4956 分支 if (!validImage(img)) return PaletteSearchResult{}; // audit6 入口驗證 | src/engine.cpp:4956 | 一致 | 盤點複核 |  |
| 1390 | N5 管線/分類 | L4959 分支 if (cache) { | src/engine.cpp:4959 | 一致 | 盤點複核 |  |
| 1391 | N5 管線/分類 | L4961 分支 for (int k = minK; k <= maxK; ++k) if (!cache->slots[k].valid) allValid = false; | src/engine.cpp:4961 | 一致 | 盤點複核 |  |
| 1392 | N5 管線/分類 | L4962 分支 if (allValid && !(minK == 2 && maxK == 12 && !cache->recommendedValid)) | src/engine.cpp:4962 | 一致 | 盤點複核 |  |
| 1393 | N5 管線/分類 | L4963 分支 return *cache; // valid 全真不重找、不重覆寫（證據） | src/engine.cpp:4963 | 一致 | 盤點複核 |  |
| 1394 | N5 管線/分類 | L4977 分支 if (cache) *cache = res; | src/engine.cpp:4977 | 一致 | 盤點複核 |  |
| 1395 | N5 管線/分類 | L4978 分支 return res; | src/engine.cpp:4978 | 一致 | 盤點複核 |  |
| 1396 | N5 管線/分類 | L4991 分支 if (progress) progress(pct, phase); | src/engine.cpp:4991 | 一致 | 盤點複核 |  |
| 1397 | N5 管線/分類 | L4993 分支 if (!validImage(img)) { report(100, "done"); return r; } // audit5 pixels驗證；audit | src/engine.cpp:4993 | 一致 | 盤點複核 |  |
| 1398 | N5 管線/分類 | L4996 分支 if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; } | src/engine.cpp:4996 | 一致 | 盤點複核 |  |
| 1399 | N5 管線/分類 | L5002 分支 if (!st.fixedPalette.empty()) | src/engine.cpp:5002 | 一致 | 盤點複核 |  |
| 1400 | N5 管線/分類 | L5004 分支 else if (flexible) | src/engine.cpp:5004 | 一致 | 盤點複核 |  |
| 1401 | N5 管線/分類 | L5005 常數 r.palette = {Color{0, 0, 0, 255}}; // 佔位；分割後 generatePaletteFromSegments | src/engine.cpp:5005 | 一致 | 盤點複核 |  |
| 1402 | N5 管線/分類 | L5006 分支 else if (st.autoColors) { | src/engine.cpp:5006 | 一致 | 盤點複核 |  |
| 1403 | N5 管線/分類 | L5016 分支 if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; } | src/engine.cpp:5016 | 一致 | 盤點複核 |  |
| 1404 | N5 管線/分類 | L5023 分支 if (tracker.aa) tracker.trigger(-1, 4, 0); // SubPixelSegmenter 開始 | src/engine.cpp:5023 | 一致 | 盤點複核 |  |
| 1405 | N5 管線/分類 | L5063 分支 for (auto& sg : segMap.segs) { | src/engine.cpp:5063 | 一致 | 盤點複核 |  |
| 1406 | N5 管線/分類 | L5064 分支 if (sg.total == 0) continue; | src/engine.cpp:5064 | 一致 | 盤點複核 |  |
| 1407 | N5 管線/分類 | L5066 常數 int n = (int)(float)(v * 255.0 + 0.5); | src/engine.cpp:5066 | 一致 | 盤點複核 |  |
| 1408 | N5 管線/分類 | L5067 分支 return uint8_t(std::max(0, std::min(255, n))); | src/engine.cpp:5067 | 一致 | 盤點複核 |  |
| 1409 | N5 管線/分類 | L5073 分支 if (it == seen.end()) { | src/engine.cpp:5073 | 一致 | 盤點複核 |  |
| 1410 | N5 管線/分類 | L5078 分支 if (!gen.empty()) r.palette = std::move(gen); | src/engine.cpp:5078 | 一致 | 盤點複核 |  |
| 1411 | N5 管線/分類 | L5080 分支 if (flexible) { | src/engine.cpp:5080 | 一致 | 盤點複核 |  |
| 1412 | N5 管線/分類 | L5084 分支 if (shadowGate && clusterGate) clusterSegColors(segMap, work, r.palette, 26, st.e | src/engine.cpp:5084 | 一致 | 盤點複核 |  |
| 1413 | N5 管線/分類 | L5086 分支 if (st.ep.antiAliased && st.shadowSplit) { | src/engine.cpp:5086 | 一致 | 盤點複核 |  |
| 1414 | N5 管線/分類 | L5090 分支 if (clusterGate) clusterSegColors(segMap, work, r.palette, 46, st.ep); | src/engine.cpp:5090 | 一致 | 盤點複核 |  |
| 1415 | N5 管線/分類 | L5093 分支 if (st.ep.antiAliased) generatePalette(); | src/engine.cpp:5093 | 一致 | 盤點複核 |  |
| 1416 | N5 管線/分類 | L5097 分支 if (!st.ep.antiAliased) snapSegsToPalette(segMap, r.palette); | src/engine.cpp:5097 | 一致 | 盤點複核 |  |
| 1417 | N5 管線/分類 | L5105 分支 if (st.shadowSplit) { | src/engine.cpp:5105 | 一致 | 盤點複核 |  |
| 1418 | N5 管線/分類 | L5113 分支 if (!st.fixedPalette.empty()) snapSegsToPalette(segMap, r.palette); | src/engine.cpp:5113 | 一致 | 盤點複核 |  |
| 1419 | N5 管線/分類 | L5114 分支 if (st.clusterColors) clusterSegColors(segMap, work, r.palette, 46, st.ep); | src/engine.cpp:5114 | 一致 | 盤點複核 |  |
| 1420 | N5 管線/分類 | L5118 分支 for (size_t i = 0; i < segMap.id.size(); ++i) { | src/engine.cpp:5118 | 一致 | 盤點複核 |  |
| 1421 | N5 管線/分類 | L5120 分支 if (sid >= 0 && sid < (int)segMap.segs.size()) { | src/engine.cpp:5120 | 一致 | 盤點複核 |  |
| 1422 | N5 管線/分類 | L5122 分支 if (pi >= 0 && pi < (int)r.palette.size() && r.palette[pi].a >= 16) | src/engine.cpp:5122 | 一致 | 盤點複核 |  |
| 1423 | N5 管線/分類 | L5133 分支 for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) { | src/engine.cpp:5133 | 一致 | 盤點複核 |  |
| 1424 | N5 管線/分類 | L5135 分支 if (label[i] < 0 // label[i] >= (int)r.palette.size() // flat.id[i] >= 0) continu | src/engine.cpp:5135 | 一致 | 盤點複核 |  |
| 1425 | N5 管線/分類 | L5141 分支 while (!stack.empty()) { | src/engine.cpp:5141 | 一致 | 盤點複核 |  |
| 1426 | N5 管線/分類 | L5145 分支 for (int d = 0; d < 4; ++d) { | src/engine.cpp:5145 | 一致 | 盤點複核 |  |
| 1427 | N5 管線/分類 | L5147 分支 if (nx < 0 // ny < 0 // nx >= img.width // ny >= img.height) continue; | src/engine.cpp:5147 | 一致 | 盤點複核 |  |
| 1428 | N5 管線/分類 | L5149 分支 if (flat.id[ni] < 0 && label[ni] == label[i]) { | src/engine.cpp:5149 | 一致 | 盤點複核 |  |
| 1429 | N5 管線/分類 | L5165 分支 if (st.ep.minPixels > 0 && !segMap.segs.empty()) { | src/engine.cpp:5165 | 一致 | 盤點複核 |  |
| 1430 | N5 管線/分類 | L5171 分支 while (redirect[root] != root) root = redirect[root]; | src/engine.cpp:5171 | 一致 | 盤點複核 |  |
| 1431 | N5 管線/分類 | L5172 分支 while (redirect[id] != root) { | src/engine.cpp:5172 | 一致 | 盤點複核 |  |
| 1432 | N5 管線/分類 | L5175 分支 return root; | src/engine.cpp:5175 | 一致 | 盤點複核 |  |
| 1433 | N5 管線/分類 | L5178 分支 for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) { | src/engine.cpp:5178 | 一致 | 盤點複核 |  |
| 1434 | N5 管線/分類 | L5180 分支 if (segMap.id[i] < 0) continue; | src/engine.cpp:5180 | 一致 | 盤點複核 |  |
| 1435 | N5 管線/分類 | L5182 分支 for (int d = 0; d < 2; ++d) { | src/engine.cpp:5182 | 一致 | 盤點複核 |  |
| 1436 | N5 管線/分類 | L5184 分支 if (nx >= W // ny >= H) continue; | src/engine.cpp:5184 | 一致 | 盤點複核 |  |
| 1437 | N5 管線/分類 | L5186 分支 if (segMap.id[ni] < 0) continue; | src/engine.cpp:5186 | 一致 | 盤點複核 |  |
| 1438 | N5 管線/分類 | L5188 分支 if (neighId == centerId) continue; | src/engine.cpp:5188 | 一致 | 盤點複核 |  |
| 1439 | N5 管線/分類 | L5189 分支 if (segMap.segs[centerId].total < st.ep.minPixels // | src/engine.cpp:5189 | 一致 | 盤點複核 |  |
| 1440 | N5 管線/分類 | L5199 分支 for (size_t i = 0; i < segMap.id.size(); ++i) | src/engine.cpp:5199 | 一致 | 盤點複核 |  |
| 1441 | N5 管線/分類 | L5200 分支 if (segMap.id[i] >= 0) segMap.id[i] = resolve(segMap.id[i]); | src/engine.cpp:5200 | 一致 | 盤點複核 |  |
| 1442 | N5 管線/分類 | L5202 分支 for (size_t i = 0; i < segMap.id.size(); ++i) { | src/engine.cpp:5202 | 一致 | 盤點複核 |  |
| 1443 | N5 管線/分類 | L5205 分支 if (sid >= 0 && sid < (int)segMap.segs.size()) { | src/engine.cpp:5205 | 一致 | 盤點複核 |  |
| 1444 | N5 管線/分類 | L5207 分支 if (pi >= 0 && pi < (int)r.palette.size() && | src/engine.cpp:5207 | 一致 | 盤點複核 |  |
| 1445 | N5 管線/分類 | L5214 分支 if (cancelledNow(st)) { r.cancelled = true; r.labels = label; report(100, "done") | src/engine.cpp:5214 | 一致 | 盤點複核 |  |
| 1446 | N5 管線/分類 | L5215 分支 return assembleFromLabels(img, work, std::move(r), std::move(label), st, progress | src/engine.cpp:5215 | 一致 | 盤點複核 |  |
| 1447 | N5 管線/分類 | L5223 分支 for (int& v : labels) if (v < -1 // v >= (int)palette.size()) v = -1; // audit5防護 | src/engine.cpp:5223 | 一致 | 盤點複核 |  |
| 1448 | N5 管線/分類 | L5227 分支 if (!validImage(img) // palette.empty() // | src/engine.cpp:5227 | 一致 | 盤點複核 |  |
| 1449 | N5 管線/分類 | L5229 分支 if (progress) progress(100, "done"); // audit7 同 vectorize | src/engine.cpp:5229 | 一致 | 盤點複核 |  |
| 1450 | N5 管線/分類 | L5230 分支 return r; | src/engine.cpp:5230 | 一致 | 盤點複核 |  |
| 1451 | N5 管線/分類 | L5233 分支 return assembleFromLabels(img, work, std::move(r), labels, st, progress); | src/engine.cpp:5233 | 一致 | 盤點複核 |  |
| 1452 | N6 writer | L5250 分支 if (std::isnan(v)) return 0; | src/engine.cpp:5250 | 一致 | 盤點複核 |  |
| 1453 | N6 writer | L5251 分支 return std::max(-1e15, std::min(1e15, v)); | src/engine.cpp:5251 | 一致 | 盤點複核 |  |
| 1454 | N6 writer | L5256 分支 for (char& ch : t) if (ch == ',') ch = '.'; | src/engine.cpp:5256 | 一致 | 盤點複核 |  |
| 1455 | N6 writer | L5257 分支 return t; | src/engine.cpp:5257 | 一致 | 盤點複核 |  |
| 1456 | N6 writer | L5262 分支 for (auto& cp : r.paths) | src/engine.cpp:5262 | 一致 | 盤點複核 |  |
| 1457 | N6 writer | L5263 分支 for (auto& sp : cp.subs) { | src/engine.cpp:5263 | 一致 | 盤點複核 |  |
| 1458 | N6 writer | L5264 分支 if (std::isfinite(sp.start.x)) mx = std::max(mx, sp.start.x); | src/engine.cpp:5264 | 一致 | 盤點複核 |  |
| 1459 | N6 writer | L5265 分支 if (std::isfinite(sp.start.y)) my = std::max(my, sp.start.y); | src/engine.cpp:5265 | 一致 | 盤點複核 |  |
| 1460 | N6 writer | L5266 分支 for (auto& s : sp.segs) { | src/engine.cpp:5266 | 一致 | 盤點複核 |  |
| 1461 | N6 writer | L5267 分支 if (std::isfinite(s.p.x)) mx = std::max(mx, s.p.x); | src/engine.cpp:5267 | 一致 | 盤點複核 |  |
| 1462 | N6 writer | L5268 分支 if (std::isfinite(s.p.y)) my = std::max(my, s.p.y); | src/engine.cpp:5268 | 一致 | 盤點複核 |  |
| 1463 | N6 writer | L5273 常數 int w = (int)std::floor(mx + 0.5), h = (int)std::floor(my + 0.5); | src/engine.cpp:5273 | 一致 | 盤點複核 |  |
| 1464 | N6 writer | L5279 分支 return {std::max(w, 0), std::max(h, 0)}; | src/engine.cpp:5279 | 一致 | 盤點複核 |  |
| 1465 | N6 writer | L5294 分支 for (auto& seg : sp.segs) { | src/engine.cpp:5294 | 一致 | 盤點複核 |  |
| 1466 | N6 writer | L5295 分支 if (seg.line) { add(seg.p); continue; } | src/engine.cpp:5295 | 一致 | 盤點複核 |  |
| 1467 | N6 writer | L5297 分支 for (double t : {0.25, 0.5, 0.75, 1.0}) { | src/engine.cpp:5297 | 一致 | 盤點複核 |  |
| 1468 | N6 writer | L5304 分支 return 0.5 * sum; | src/engine.cpp:5304 | 一致 | 盤點複核 |  |
| 1469 | N6 writer | L5312 分支 for (auto& seg : sp.segs) { | src/engine.cpp:5312 | 一致 | 盤點複核 |  |
| 1470 | N6 writer | L5313 分支 if (seg.line) { | src/engine.cpp:5313 | 一致 | 盤點複核 |  |
| 1471 | N6 writer | L5316 分支 continue; | src/engine.cpp:5316 | 一致 | 盤點複核 |  |
| 1472 | N6 writer | L5319 分支 for (double t : {0.25, 0.5, 0.75, 1.0}) { | src/engine.cpp:5319 | 一致 | 盤點複核 |  |
| 1473 | N6 writer | L5327 分支 for (size_t i = 0, j = poly.size() - 1; i < poly.size(); j = i++) { | src/engine.cpp:5327 | 一致 | 盤點複核 |  |
| 1474 | N6 writer | L5329 分支 if ((a.y > pt.y) != (b.y > pt.y) && | src/engine.cpp:5329 | 一致 | 盤點複核 |  |
| 1475 | N6 writer | L5333 分支 return inside; | src/engine.cpp:5333 | 一致 | 盤點複核 |  |
| 1476 | N6 writer | L5337 分支 return (int)r.paths.size(); // audit5 逐 shape：numShapes=paths 數（含隱藏） | src/engine.cpp:5337 | 一致 | 盤點複核 |  |
| 1477 | N6 writer | L5348 分支 for (auto& sp : cp.subs) areas.push_back(subPathSignedArea(sp)); | src/engine.cpp:5348 | 一致 | 盤點複核 |  |
| 1478 | N6 writer | L5351 分支 for (size_t i = 0; i < cp.subs.size(); ++i) { | src/engine.cpp:5351 | 一致 | 盤點複核 |  |
| 1479 | N6 writer | L5352 分支 if (areas[i] > 0 // areas[i] == 0) { | src/engine.cpp:5352 | 一致 | 盤點複核 |  |
| 1480 | N6 writer | L5357 分支 if (regions.empty()) { // 異常：全為洞迴路，逐子路徑保留不丟棄 | src/engine.cpp:5357 | 一致 | 盤點複核 |  |
| 1481 | N6 writer | L5358 分支 for (auto& sp : cp.subs) regions.push_back({cp.color, {&sp}, !cp.background}); | src/engine.cpp:5358 | 一致 | 盤點複核 |  |
| 1482 | N6 writer | L5359 分支 return regions; | src/engine.cpp:5359 | 一致 | 盤點複核 |  |
| 1483 | N6 writer | L5361 分支 if (!compound) return regions; // cake=0：洞迴路不輸出 | src/engine.cpp:5361 | 一致 | 盤點複核 |  |
| 1484 | N6 writer | L5362 分支 for (size_t i = 0; i < cp.subs.size(); ++i) { | src/engine.cpp:5362 | 一致 | 盤點複核 |  |
| 1485 | N6 writer | L5363 分支 if (areas[i] >= 0) continue; | src/engine.cpp:5363 | 一致 | 盤點複核 |  |
| 1486 | N6 writer | L5368 分支 for (auto& sg : cp.subs[i].segs) | src/engine.cpp:5368 | 一致 | 盤點複核 |  |
| 1487 | N6 writer | L5370 分支 if (probes.size() > 1) { | src/engine.cpp:5370 | 一致 | 盤點複核 |  |
| 1488 | N6 writer | L5372 分支 for (auto& q : probes) { cen.x += q.x; cen.y += q.y; } | src/engine.cpp:5372 | 一致 | 盤點複核 |  |
| 1489 | N6 writer | L5377 分支 for (size_t k = 0; k < regions.size(); ++k) { | src/engine.cpp:5377 | 一致 | 盤點複核 |  |
| 1490 | N6 writer | L5379 分支 if (oi < 0) continue; | src/engine.cpp:5379 | 一致 | 盤點複核 |  |
| 1491 | N6 writer | L5381 分支 for (auto& probe : probes) | src/engine.cpp:5381 | 一致 | 盤點複核 |  |
| 1492 | N6 writer | L5382 分支 if (pointInSubPath(probe, cp.subs[oi])) { inside = true; break; } | src/engine.cpp:5382 | 一致 | 盤點複核 |  |
| 1493 | N6 writer | L5383 分支 if (inside && (best < 0 // areas[oi] < bestArea)) { best = (int)k; bestArea = are | src/engine.cpp:5383 | 一致 | 盤點複核 |  |
| 1494 | N6 writer | L5385 分支 if (best >= 0) regions[best].subs.push_back(&cp.subs[i]); | src/engine.cpp:5385 | 一致 | 盤點複核 |  |
| 1495 | N6 writer | L5388 分支 return regions; | src/engine.cpp:5388 | 一致 | 盤點複核 |  |
| 1496 | N6 writer | L5397 分支 for (auto& cp : r.paths) { | src/engine.cpp:5397 | 一致 | 盤點複核 |  |
| 1497 | N6 writer | L5398 分支 if (cp.subs.empty()) continue; | src/engine.cpp:5398 | 一致 | 盤點複核 |  |
| 1498 | N6 writer | L5399 分支 if ((int)cp.color.a <= alphaThresh) continue; | src/engine.cpp:5399 | 一致 | 盤點複核 |  |
| 1499 | N6 writer | L5400 分支 for (auto& reg : splitRegions(cp, opt.cakeStackMode)) { | src/engine.cpp:5400 | 一致 | 盤點複核 |  |
| 1500 | N6 writer | L5402 分支 if (opt.cakeStackMode != 2 && !reg.visible) continue; | src/engine.cpp:5402 | 一致 | 盤點複核 |  |
| 1501 | N6 writer | L5407 分支 if (opt.cakeStackMode == 2) { | src/engine.cpp:5407 | 一致 | 盤點複核 |  |
| 1502 | N6 writer | L5409 分支 for (auto& reg : regions) { | src/engine.cpp:5409 | 一致 | 盤點複核 |  |
| 1503 | N6 writer | L5413 分支 if (it == byColor.end()) { | src/engine.cpp:5413 | 一致 | 盤點複核 |  |
| 1504 | N6 writer | L5421 分支 for (auto& reg : regions) groups.push_back({reg.color, {std::move(reg)}}); | src/engine.cpp:5421 | 一致 | 盤點複核 |  |
| 1505 | N6 writer | L5423 分支 return groups; | src/engine.cpp:5423 | 一致 | 盤點複核 |  |
| 1506 | N6 writer | L5428 分支 return fixDecimal(buf); | src/engine.cpp:5428 | 一致 | 盤點複核 |  |
| 1507 | N6 writer | L5433 分支 return fixDecimal(buf); | src/engine.cpp:5433 | 一致 | 盤點複核 |  |
| 1508 | N6 writer | L5438 分支 return fixDecimal(buf); | src/engine.cpp:5438 | 一致 | 盤點複核 |  |
| 1509 | N6 writer | L5450 常數 s += "<?xml version=\"1.0\" encoding=\"UTF-8\" ?>"; s += NL; | src/engine.cpp:5450 | 一致 | 盤點複核 |  |
| 1510 | N6 writer | L5451 常數 s += "<!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" " | src/engine.cpp:5451 | 一致 | 盤點複核 |  |
| 1511 | N6 writer | L5452 常數 "\"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\">"; s += NL; | src/engine.cpp:5452 | 一致 | 盤點複核 |  |
| 1512 | N6 writer | L5455 常數 "\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\">"; | src/engine.cpp:5455 | 一致 | 盤點複核 |  |
| 1513 | N6 writer | L5456 分支 for (auto& g : buildGroups(r, opt, 10)) { | src/engine.cpp:5456 | 一致 | 盤點複核 |  |
| 1514 | N6 writer | L5457 分支 if (opt.cakeStackMode == 2) { | src/engine.cpp:5457 | 一致 | 盤點複核 |  |
| 1515 | N6 writer | L5462 分支 for (auto& reg : g.regions) { | src/engine.cpp:5462 | 一致 | 盤點複核 |  |
| 1516 | N6 writer | L5463 分支 if (!reg.visible) continue; // cake=2 空群組僅留 <g></g>（D#24） | src/engine.cpp:5463 | 一致 | 盤點複核 |  |
| 1517 | N6 writer | L5466 分支 if (opt.shapeStrokingMode == 0) | src/engine.cpp:5466 | 一致 | 盤點複核 |  |
| 1518 | N6 writer | L5467 常數 s += " stroke=\"" + hexRgb(reg.color) + "\" stroke-width=\"0.09375\""; | src/engine.cpp:5467 | 一致 | 盤點複核 |  |
| 1519 | N6 writer | L5469 分支 if (reg.color.a > 250) std::snprintf(ob, sizeof ob, "1.00"); | src/engine.cpp:5469 | 一致 | 盤點複核 |  |
| 1520 | N6 writer | L5470 常數 else std::snprintf(ob, sizeof ob, "%0.2f", reg.color.a / 255.0); | src/engine.cpp:5470 | 一致 | 盤點複核 |  |
| 1521 | N6 writer | L5472 分支 for (auto* sp : reg.subs) { | src/engine.cpp:5472 | 一致 | 盤點複核 |  |
| 1522 | N6 writer | L5474 分支 for (auto& seg : sp->segs) { | src/engine.cpp:5474 | 一致 | 盤點複核 |  |
| 1523 | N6 writer | L5475 分支 if (seg.line) s += " L " + f2(seg.p.x) + " " + f2(seg.p.y); | src/engine.cpp:5475 | 一致 | 盤點複核 |  |
| 1524 | N6 writer | L5483 分支 if (opt.cakeStackMode == 2) { s += NL; s += "</g>"; } | src/engine.cpp:5483 | 一致 | 盤點複核 |  |
| 1525 | N6 writer | L5486 分支 return s; | src/engine.cpp:5486 | 一致 | 盤點複核 |  |
| 1526 | N6 writer | L5493 常數 s += "%!PS-Adobe-3.0 EPSF-3.0"; s += NL; | src/engine.cpp:5493 | 一致 | 盤點複核 |  |
| 1527 | N6 writer | L5498 分支 if (const char* ct = std::ctime(&now)) { | src/engine.cpp:5498 | 一致 | 盤點複核 |  |
| 1528 | N6 writer | L5500 分支 while (!dateStr.empty() && (dateStr.back() == '\n' // dateStr.back() == '\r')) | src/engine.cpp:5500 | 一致 | 盤點複核 |  |
| 1529 | N6 writer | L5507 分支 if (!compat) { | src/engine.cpp:5507 | 一致 | 盤點複核 |  |
| 1530 | N6 writer | L5514 常數 s += "/er { gsave fill grestore 0.09375 setlinewidth stroke } def"; s += NL; | src/engine.cpp:5514 | 一致 | 盤點複核 |  |
| 1531 | N6 writer | L5525 分支 for (auto& g : buildGroups(r, opt, 50)) { | src/engine.cpp:5525 | 一致 | 盤點複核 |  |
| 1532 | N6 writer | L5528 分支 for (auto& reg : g.regions) { | src/engine.cpp:5528 | 一致 | 盤點複核 |  |
| 1533 | N6 writer | L5529 分支 if (!reg.visible) continue; | src/engine.cpp:5529 | 一致 | 盤點複核 |  |
| 1534 | N6 writer | L5530 分支 if (!merged // !pathStarted) { s += NP; s += NL; pathStarted = true; } | src/engine.cpp:5530 | 一致 | 盤點複核 |  |
| 1535 | N6 writer | L5531 分支 for (auto* sp : reg.subs) { | src/engine.cpp:5531 | 一致 | 盤點複核 |  |
| 1536 | N6 writer | L5533 分支 for (auto& seg : sp->segs) { | src/engine.cpp:5533 | 一致 | 盤點複核 |  |
| 1537 | N6 writer | L5534 分支 if (seg.line) s += f2(X(seg.p.x)) + " " + f2(Y(seg.p.y)) + " " + LT; | src/engine.cpp:5534 | 一致 | 盤點複核 |  |
| 1538 | N6 writer | L5541 分支 if (!merged) { | src/engine.cpp:5541 | 一致 | 盤點複核 |  |
| 1539 | N6 writer | L5545 常數 ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er") | src/engine.cpp:5545 | 一致 | 盤點複核 |  |
| 1540 | N6 writer | L5550 分支 if (merged) { | src/engine.cpp:5550 | 一致 | 盤點複核 |  |
| 1541 | N6 writer | L5554 常數 ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er") | src/engine.cpp:5554 | 一致 | 盤點複核 |  |
| 1542 | N6 writer | L5560 分支 return s; | src/engine.cpp:5560 | 一致 | 盤點複核 |  |
| 1543 | N6 writer | L5567 常數 std::string content = "0.09375 w"; content += NL; | src/engine.cpp:5567 | 一致 | 盤點複核 |  |
| 1544 | N6 writer | L5569 常數 int curAlpha = 255;      // 初始假設 255（證據） | src/engine.cpp:5569 | 一致 | 盤點複核 |  |
| 1545 | N6 writer | L5571 分支 for (auto& g : buildGroups(r, opt, 10)) { | src/engine.cpp:5571 | 一致 | 盤點複核 |  |
| 1546 | N6 writer | L5573 分支 for (auto& reg : g.regions) { | src/engine.cpp:5573 | 一致 | 盤點複核 |  |
| 1547 | N6 writer | L5574 分支 if (!reg.visible) continue; // 空群組僅 endGroup 的 f/b（D#24） | src/engine.cpp:5574 | 一致 | 盤點複核 |  |
| 1548 | N6 writer | L5579 分支 if ((int)reg.color.a != curAlpha) { | src/engine.cpp:5579 | 一致 | 盤點複核 |  |
| 1549 | N6 writer | L5582 分支 if (std::find(usedAlpha.begin(), usedAlpha.end(), curAlpha) == usedAlpha.end()) | src/engine.cpp:5582 | 一致 | 盤點複核 |  |
| 1550 | N6 writer | L5585 分支 for (auto* sp : reg.subs) { | src/engine.cpp:5585 | 一致 | 盤點複核 |  |
| 1551 | N6 writer | L5587 分支 for (auto& seg : sp->segs) { | src/engine.cpp:5587 | 一致 | 盤點複核 |  |
| 1552 | N6 writer | L5588 分支 if (seg.line) content += f2(seg.p.x) + " " + f2(Y(seg.p.y)) + " l"; | src/engine.cpp:5588 | 一致 | 盤點複核 |  |
| 1553 | N6 writer | L5595 分支 if (!merged) { content += (opt.shapeStrokingMode == 0 ? "b" : "f"); content += NL | src/engine.cpp:5595 | 一致 | 盤點複核 |  |
| 1554 | N6 writer | L5597 分支 if (merged) { content += (opt.shapeStrokingMode == 0 ? "b" : "f"); content += NL; | src/engine.cpp:5597 | 一致 | 盤點複核 |  |
| 1555 | N6 writer | L5601 常數 std::string s = "%PDF-1.4"; s += NL; | src/engine.cpp:5601 | 一致 | 盤點複核 |  |
| 1556 | N6 writer | L5628 分支 for (int a : usedAlpha) { | src/engine.cpp:5628 | 一致 | 盤點複核 |  |
| 1557 | N6 writer | L5630 常數 std::snprintf(buf, sizeof buf, "/Vmt%d <</CA %.3f/ca %.3f>>", a, a / 255.0, a / 2 | src/engine.cpp:5630 | 一致 | 盤點複核 |  |
| 1558 | N6 writer | L5640 常數 s += "0000000000 65535 f"; s += NL; | src/engine.cpp:5640 | 一致 | 盤點複核 |  |
| 1559 | N6 writer | L5641 分支 for (int n = 1; n <= 8; ++n) { | src/engine.cpp:5641 | 一致 | 盤點複核 |  |
| 1560 | N6 writer | L5643 常數 std::snprintf(buf, sizeof buf, "%010lld 00000 n", offsets[n]); | src/engine.cpp:5643 | 一致 | 盤點複核 |  |
| 1561 | N6 writer | L5652 分支 return s; | src/engine.cpp:5652 | 一致 | 盤點複核 |  |
| 1562 | N6 writer | L5660 常數 line("%!PS-Adobe-3.0"); | src/engine.cpp:5660 | 一致 | 盤點複核 |  |
| 1563 | N6 writer | L5666 常數 line("%%HiResBoundingBox: 0.0000 0.0000 " + f2(imW) + " " + f2(imH)); | src/engine.cpp:5666 | 一致 | 盤點複核 |  |
| 1564 | N6 writer | L5669 常數 line("%%DocumentNeededResources: procset Adobe_level2_AI5 1.0 0"); | src/engine.cpp:5669 | 一致 | 盤點複核 |  |
| 1565 | N6 writer | L5670 常數 line("%%+ procset Adobe_typography_AI5 1.0 0"); | src/engine.cpp:5670 | 一致 | 盤點複核 |  |
| 1566 | N6 writer | L5672 常數 line("%%+ procset Adobe_Illustrator_AI5 1.0 0"); | src/engine.cpp:5672 | 一致 | 盤點複核 |  |
| 1567 | N6 writer | L5680 常數 line("%AI5_TargetResolution: 800"); | src/engine.cpp:5680 | 一致 | 盤點複核 |  |
| 1568 | N6 writer | L5686 常數 line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9"); | src/engine.cpp:5686 | 一致 | 盤點複核 |  |
| 1569 | N6 writer | L5689 常數 line("%%IncludeResource: procset Adobe_level2_AI5 1.0 0"); | src/engine.cpp:5689 | 一致 | 盤點複核 |  |
| 1570 | N6 writer | L5690 常數 line("%%IncludeResource: procset Adobe_typography_AI5 1.0 0"); | src/engine.cpp:5690 | 一致 | 盤點複核 |  |
| 1571 | N6 writer | L5692 常數 line("%%IncludeResource: procset Adobe_Illustrator_AI5 1.0 0"); | src/engine.cpp:5692 | 一致 | 盤點複核 |  |
| 1572 | N6 writer | L5701 常數 line("1 1 1 1 0 0 0 79 128 255 Lb"); | src/engine.cpp:5701 | 一致 | 盤點複核 |  |
| 1573 | N6 writer | L5703 常數 line("10.43 M"); | src/engine.cpp:5703 | 一致 | 盤點複核 |  |
| 1574 | N6 writer | L5704 常數 line("0.09375 w"); | src/engine.cpp:5704 | 一致 | 盤點複核 |  |
| 1575 | N6 writer | L5705 常數 line("[] 0.0000 d"); | src/engine.cpp:5705 | 一致 | 盤點複核 |  |
| 1576 | N6 writer | L5707 分支 for (auto& g : buildGroups(r, opt, 50)) { | src/engine.cpp:5707 | 一致 | 盤點複核 |  |
| 1577 | N6 writer | L5708 分支 if (opt.cakeStackMode == 2) line("u"); | src/engine.cpp:5708 | 一致 | 盤點複核 |  |
| 1578 | N6 writer | L5709 分支 for (auto& reg : g.regions) { | src/engine.cpp:5709 | 一致 | 盤點複核 |  |
| 1579 | N6 writer | L5710 分支 if (!reg.visible) continue; // 空群組僅 u/U（D#24） | src/engine.cpp:5710 | 一致 | 盤點複核 |  |
| 1580 | N6 writer | L5712 分支 if (opt.shapeStrokingMode == 0) line(rgb3(reg.color) + " XA"); | src/engine.cpp:5712 | 一致 | 盤點複核 |  |
| 1581 | N6 writer | L5714 分支 if (compound) { line("u"); line("*u"); } | src/engine.cpp:5714 | 一致 | 盤點複核 |  |
| 1582 | N6 writer | L5715 分支 for (size_t i = 0; i < reg.subs.size(); ++i) { | src/engine.cpp:5715 | 一致 | 盤點複核 |  |
| 1583 | N6 writer | L5717 分支 if (i > 0) line(fillOp); // 複合子路徑起點先填前一子路徑（證據 flag=2） | src/engine.cpp:5717 | 一致 | 盤點複核 |  |
| 1584 | N6 writer | L5719 分支 for (auto& seg : sp->segs) { | src/engine.cpp:5719 | 一致 | 盤點複核 |  |
| 1585 | N6 writer | L5720 分支 if (seg.line) line(f2(seg.p.x) + " " + f2(Y(seg.p.y)) + " L"); | src/engine.cpp:5720 | 一致 | 盤點複核 |  |
| 1586 | N6 writer | L5727 分支 if (compound) { line("*U"); line("U"); } | src/engine.cpp:5727 | 一致 | 盤點複核 |  |
| 1587 | N6 writer | L5729 分支 if (opt.cakeStackMode == 2) line("U"); | src/engine.cpp:5729 | 一致 | 盤點複核 |  |
| 1588 | N6 writer | L5741 分支 return s; | src/engine.cpp:5741 | 一致 | 盤點複核 |  |
| 1589 | N6 writer | L5746 常數 auto TX = [&](double x) { return sanitizeCoord(x) / 72.0; };         // x·ptW/(72 | src/engine.cpp:5746 | 一致 | 盤點複核 |  |
| 1590 | N6 writer | L5747 常數 auto TY = [&](double y) { return (imH - sanitizeCoord(y)) / 72.0; }; // (imH−y)·p | src/engine.cpp:5747 | 一致 | 盤點複核 |  |
| 1591 | N6 writer | L5754 常數 char buf[128]; std::snprintf(buf, sizeof buf, "%.16lf", sanitizeCoord(v)); | src/engine.cpp:5754 | 一致 | 盤點複核 |  |
| 1592 | N6 writer | L5756 分支 if (t.find('.') != std::string::npos) { | src/engine.cpp:5756 | 一致 | 盤點複核 |  |
| 1593 | N6 writer | L5757 分支 while (t.size() > 1 && t.back() == '0') t.pop_back(); | src/engine.cpp:5757 | 一致 | 盤點複核 |  |
| 1594 | N6 writer | L5758 分支 if (t.back() == '.') t += '0'; | src/engine.cpp:5758 | 一致 | 盤點複核 |  |
| 1595 | N6 writer | L5760 分支 if (t == "-0.0") t = "0.0"; | src/engine.cpp:5760 | 一致 | 盤點複核 |  |
| 1596 | N6 writer | L5761 分支 return t; | src/engine.cpp:5761 | 一致 | 盤點複核 |  |
| 1597 | N6 writer | L5766 分支 return std::string(buf); | src/engine.cpp:5766 | 一致 | 盤點複核 |  |
| 1598 | N6 writer | L5772 分支 for (int n = numShapes; n >= 10; n /= 10) ++padWidth; | src/engine.cpp:5772 | 一致 | 盤點複核 |  |
| 1599 | N6 writer | L5775 分支 return "shape" + std::string(std::max(0, padWidth - (int)num.size()), '0') + num; | src/engine.cpp:5775 | 一致 | 盤點複核 |  |
| 1600 | N6 writer | L5780 分支 return std::string(buf); | src/engine.cpp:5780 | 一致 | 盤點複核 |  |
| 1601 | N6 writer | L5783 分支 if (opt.cakeStackMode == 2) { | src/engine.cpp:5783 | 一致 | 盤點複核 |  |
| 1602 | N6 writer | L5786 分支 for (auto& c : r.palette) layerNames.push_back(colorLayer(c)); | src/engine.cpp:5786 | 一致 | 盤點複核 |  |
| 1603 | N6 writer | L5788 分支 for (int i = 0; i < numShapes; ++i) layerNames.push_back(shapeLayer(i)); | src/engine.cpp:5788 | 一致 | 盤點複核 |  |
| 1604 | N6 writer | L5800 常數 pair(999, "VectorizeApp DXF writer"); // 自家字串（偏離標明；原版為 dxflib 標記） | src/engine.cpp:5800 | 一致 | 盤點複核 |  |
| 1605 | N6 writer | L5805 常數 pair(9, "$DIMEXE"); pair(40, real(1.25)); | src/engine.cpp:5805 | 一致 | 盤點複核 |  |
| 1606 | N6 writer | L5812 常數 pair(100, "AcDbSymbolTable"); pair(70, "1"); | src/engine.cpp:5812 | 一致 | 盤點複核 |  |
| 1607 | N6 writer | L5814 常數 pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbViewportTableRecord"); | src/engine.cpp:5814 | 一致 | 盤點複核 |  |
| 1608 | N6 writer | L5817 常數 pair(12, real(286.3055555555555)); pair(22, real(148.5)); | src/engine.cpp:5817 | 一致 | 盤點複核 |  |
| 1609 | N6 writer | L5822 常數 pair(40, real(297)); pair(41, real(1.92798353909465)); | src/engine.cpp:5822 | 一致 | 盤點複核 |  |
| 1610 | N6 writer | L5825 常數 pair(71, "0"); pair(72, "100"); pair(73, "1"); pair(74, "3"); | src/engine.cpp:5825 | 一致 | 盤點複核 |  |
| 1611 | N6 writer | L5827 常數 pair(281, "0"); pair(65, "1"); | src/engine.cpp:5827 | 一致 | 盤點複核 |  |
| 1612 | N6 writer | L5828 常數 pair(110, real(0)); pair(120, real(0)); pair(130, real(0)); | src/engine.cpp:5828 | 一致 | 盤點複核 |  |
| 1613 | N6 writer | L5829 常數 pair(111, real(1)); pair(121, real(0)); pair(131, real(0)); | src/engine.cpp:5829 | 一致 | 盤點複核 |  |
| 1614 | N6 writer | L5830 常數 pair(112, real(0)); pair(122, real(1)); pair(132, real(0)); | src/engine.cpp:5830 | 一致 | 盤點複核 |  |
| 1615 | N6 writer | L5831 常數 pair(79, "0"); pair(146, real(0)); | src/engine.cpp:5831 | 一致 | 盤點複核 |  |
| 1616 | N6 writer | L5842 常數 {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.35 | src/engine.cpp:5842 | 一致 | 盤點複核 |  |
| 1617 | N6 writer | L5843 常數 {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4, | src/engine.cpp:5843 | 一致 | 盤點複核 |  |
| 1618 | N6 writer | L5845 常數 {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3.1 | src/engine.cpp:5845 | 一致 | 盤點複核 |  |
| 1619 | N6 writer | L5846 常數 {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7, | src/engine.cpp:5846 | 一致 | 盤點複核 |  |
| 1620 | N6 writer | L5848 常數 {"DASHDOT2", "Dash dot (.5x) _._._._._._._._._._._._._._._.", {6.35, -3.175, 0, - | src/engine.cpp:5848 | 一致 | 盤點複核 |  |
| 1621 | N6 writer | L5849 常數 {"DASHDOTX2", "Dash dot (2x) ____  .  ____  .  ____  .  ___", {25.4, -12.7, 0, -1 | src/engine.cpp:5849 | 一致 | 盤點複核 |  |
| 1622 | N6 writer | L5851 常數 {"DASHED2", "Dashed (.5x) _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _", {6.35, -3.175}}, | src/engine.cpp:5851 | 一致 | 盤點複核 |  |
| 1623 | N6 writer | L5852 常數 {"DASHEDX2", "Dashed (2x) ____  ____  ____  ____  ____  ___", {25.4, -12.7}}, | src/engine.cpp:5852 | 一致 | 盤點複核 |  |
| 1624 | N6 writer | L5854 常數 {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0, - | src/engine.cpp:5854 | 一致 | 盤點複核 |  |
| 1625 | N6 writer | L5855 常數 {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, -1 | src/engine.cpp:5855 | 一致 | 盤點複核 |  |
| 1626 | N6 writer | L5857 常數 {"DOT2", "Dot (.5x) .....................................", {0, -3.175}}, | src/engine.cpp:5857 | 一致 | 盤點複核 |  |
| 1627 | N6 writer | L5858 常數 {"DOTX2", "Dot (2x) .  .  .  .  .  .  .  .  .  .  .  .  .", {0, -12.7}}, | src/engine.cpp:5858 | 一致 | 盤點複核 |  |
| 1628 | N6 writer | L5861 常數 pair(100, "AcDbSymbolTable"); pair(70, std::to_string(ltypes.size())); | src/engine.cpp:5861 | 一致 | 盤點複核 |  |
| 1629 | N6 writer | L5862 分支 for (auto& lt : ltypes) { | src/engine.cpp:5862 | 一致 | 盤點複核 |  |
| 1630 | N6 writer | L5864 常數 pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbLinetypeTableRecord"); | src/engine.cpp:5864 | 一致 | 盤點複核 |  |
| 1631 | N6 writer | L5869 分支 for (double v : lt.pat) { pair(49, real(v)); pair(74, "0"); } | src/engine.cpp:5869 | 一致 | 盤點複核 |  |
| 1632 | N6 writer | L5874 常數 pair(100, "AcDbSymbolTable"); pair(70, std::to_string(layerNames.size() + 1)); | src/engine.cpp:5874 | 一致 | 盤點複核 |  |
| 1633 | N6 writer | L5877 常數 pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbLayerTableRecord"); | src/engine.cpp:5877 | 一致 | 盤點複核 |  |
| 1634 | N6 writer | L5879 常數 pair(6, "CONTINUOUS"); pair(370, "100"); pair(390, "F"); | src/engine.cpp:5879 | 一致 | 盤點複核 |  |
| 1635 | N6 writer | L5881 常數 writeLayer("0", 250); | src/engine.cpp:5881 | 一致 | 盤點複核 |  |
| 1636 | N6 writer | L5882 分支 for (auto& n : layerNames) writeLayer(n, 7); | src/engine.cpp:5882 | 一致 | 盤點複核 |  |
| 1637 | N6 writer | L5886 常數 pair(100, "AcDbSymbolTable"); pair(70, "1"); | src/engine.cpp:5886 | 一致 | 盤點複核 |  |
| 1638 | N6 writer | L5888 常數 pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbTextStyleTableRecord"); | src/engine.cpp:5888 | 一致 | 盤點複核 |  |
| 1639 | N6 writer | L5890 常數 pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0"); | src/engine.cpp:5890 | 一致 | 盤點複核 |  |
| 1640 | N6 writer | L5891 常數 pair(42, real(2.5)); pair(3, "txt"); pair(4, ""); | src/engine.cpp:5891 | 一致 | 盤點複核 |  |
| 1641 | N6 writer | L5894 分支 for (const char* t : {"VIEW", "UCS"}) { | src/engine.cpp:5894 | 一致 | 盤點複核 |  |
| 1642 | N6 writer | L5896 常數 pair(100, "AcDbSymbolTable"); pair(70, "0"); | src/engine.cpp:5896 | 一致 | 盤點複核 |  |
| 1643 | N6 writer | L5901 常數 pair(100, "AcDbSymbolTable"); pair(70, "1"); | src/engine.cpp:5901 | 一致 | 盤點複核 |  |
| 1644 | N6 writer | L5903 常數 pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbRegAppTableRecord"); | src/engine.cpp:5903 | 一致 | 盤點複核 |  |
| 1645 | N6 writer | L5908 常數 pair(100, "AcDbSymbolTable"); pair(70, "1"); | src/engine.cpp:5908 | 一致 | 盤點複核 |  |
| 1646 | N6 writer | L5909 常數 pair(100, "AcDbDimStyleTable"); pair(71, "0"); | src/engine.cpp:5909 | 一致 | 盤點複核 |  |
| 1647 | N6 writer | L5910 常數 pair(0, "DIMSTYLE"); pair(105, newHandle()); | src/engine.cpp:5910 | 一致 | 盤點複核 |  |
| 1648 | N6 writer | L5911 常數 pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbDimStyleTableRecord"); | src/engine.cpp:5911 | 一致 | 盤點複核 |  |
| 1649 | N6 writer | L5913 常數 pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1)); | src/engine.cpp:5913 | 一致 | 盤點複核 |  |
| 1650 | N6 writer | L5915 常數 pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016)); | src/engine.cpp:5915 | 一致 | 盤點複核 |  |
| 1651 | N6 writer | L5916 常數 pair(147, real(1)); | src/engine.cpp:5916 | 一致 | 盤點複核 |  |
| 1652 | N6 writer | L5917 常數 pair(171, "3"); pair(172, "1"); pair(271, "2"); pair(272, "2"); | src/engine.cpp:5917 | 一致 | 盤點複核 |  |
| 1653 | N6 writer | L5918 常數 pair(274, "3"); pair(278, "44"); pair(283, "0"); pair(284, "8"); | src/engine.cpp:5918 | 一致 | 盤點複核 |  |
| 1654 | N6 writer | L5919 常數 pair(340, hStyleRec); | src/engine.cpp:5919 | 一致 | 盤點複核 |  |
| 1655 | N6 writer | L5923 常數 pair(100, "AcDbSymbolTable"); pair(70, "1"); | src/engine.cpp:5923 | 一致 | 盤點複核 |  |
| 1656 | N6 writer | L5925 分支 for (int i = 0; i < 3; ++i) { | src/engine.cpp:5925 | 一致 | 盤點複核 |  |
| 1657 | N6 writer | L5927 常數 pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbBlockTableRecord"); | src/engine.cpp:5927 | 一致 | 盤點複核 |  |
| 1658 | N6 writer | L5928 常數 pair(2, blockNames[i]); pair(340, hLayout[i]); // 340→LAYOUT（樣本證據） | src/engine.cpp:5928 | 一致 | 盤點複核 |  |
| 1659 | N6 writer | L5934 分支 for (int i = 0; i < 3; ++i) { | src/engine.cpp:5934 | 一致 | 盤點複核 |  |
| 1660 | N6 writer | L5936 常數 pair(100, "AcDbEntity"); | src/engine.cpp:5936 | 一致 | 盤點複核 |  |
| 1661 | N6 writer | L5937 分支 if (i == 1) pair(67, "1"); | src/engine.cpp:5937 | 一致 | 盤點複核 |  |
| 1662 | N6 writer | L5939 常數 pair(100, "AcDbBlockBegin"); | src/engine.cpp:5939 | 一致 | 盤點複核 |  |
| 1663 | N6 writer | L5944 常數 pair(100, "AcDbEntity"); | src/engine.cpp:5944 | 一致 | 盤點複核 |  |
| 1664 | N6 writer | L5945 分支 if (i == 1) pair(67, "1"); | src/engine.cpp:5945 | 一致 | 盤點複核 |  |
| 1665 | N6 writer | L5947 常數 pair(100, "AcDbBlockEnd"); | src/engine.cpp:5947 | 一致 | 盤點複核 |  |
| 1666 | N6 writer | L5953 常數 pair(8, layer); pair(62, "256"); pair(370, "-1"); pair(6, "BYLAYER"); | src/engine.cpp:5953 | 一致 | 盤點複核 |  |
| 1667 | N6 writer | L5957 常數 pair(100, "AcDbEntity"); pair(100, "AcDbLine"); | src/engine.cpp:5957 | 一致 | 盤點複核 |  |
| 1668 | N6 writer | L5965 常數 pair(100, "AcDbEntity"); pair(100, "AcDbSpline"); | src/engine.cpp:5965 | 一致 | 盤點複核 |  |
| 1669 | N6 writer | L5967 分支 for (int i = 0; i < 4; ++i) pair(40, real(0)); | src/engine.cpp:5967 | 一致 | 盤點複核 |  |
| 1670 | N6 writer | L5968 分支 for (int i = 0; i < 4; ++i) pair(40, real(1)); | src/engine.cpp:5968 | 一致 | 盤點複核 |  |
| 1671 | N6 writer | L5969 分支 for (Point p : {p0, p1, p2, p3}) { | src/engine.cpp:5969 | 一致 | 盤點複核 |  |
| 1672 | N6 writer | L5973 常數 double flatThresh = opt.dxfMode == 2 ? 0.0005 : 0.002; | src/engine.cpp:5973 | 一致 | 盤點複核 |  |
| 1673 | N6 writer | L5975 分支 for (auto& g : buildGroups(r, opt, 50)) { | src/engine.cpp:5975 | 一致 | 盤點複核 |  |
| 1674 | N6 writer | L5976 分支 for (auto& reg : g.regions) { | src/engine.cpp:5976 | 一致 | 盤點複核 |  |
| 1675 | N6 writer | L5977 分支 if (!reg.visible) continue; // startRegion 不呼叫、不耗序號（writeW 證據） | src/engine.cpp:5977 | 一致 | 盤點複核 |  |
| 1676 | N6 writer | L5981 分支 for (auto* sp : reg.subs) { | src/engine.cpp:5981 | 一致 | 盤點複核 |  |
| 1677 | N6 writer | L5983 分支 for (auto& seg : sp->segs) { | src/engine.cpp:5983 | 一致 | 盤點複核 |  |
| 1678 | N6 writer | L5984 分支 if (seg.line) { | src/engine.cpp:5984 | 一致 | 盤點複核 |  |
| 1679 | N6 writer | L5991 分支 for (int i = 0; i < 30; ++i) { | src/engine.cpp:5991 | 一致 | 盤點複核 |  |
| 1680 | N6 writer | L5992 常數 double t = i / 29.0, u = 1 - t; | src/engine.cpp:5992 | 一致 | 盤點複核 |  |
| 1681 | N6 writer | L5999 分支 for (int i = 2; i < 30; ++i) { | src/engine.cpp:5999 | 一致 | 盤點複核 |  |
| 1682 | N6 writer | L6003 分支 if (accum > flatThresh) { keep.push_back(i - 1); accum = 0; } | src/engine.cpp:6003 | 一致 | 盤點複核 |  |
| 1683 | N6 writer | L6006 分支 for (size_t k = 1; k < keep.size(); ++k) | src/engine.cpp:6006 | 一致 | 盤點複核 |  |
| 1684 | N6 writer | L6020 常數 pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); | src/engine.cpp:6020 | 一致 | 盤點複核 |  |
| 1685 | N6 writer | L6021 常數 pair(3, "ACAD_GROUP"); pair(350, hGroupDict); | src/engine.cpp:6021 | 一致 | 盤點複核 |  |
| 1686 | N6 writer | L6022 常數 pair(3, "ACAD_LAYOUT"); pair(350, hLayoutDict); | src/engine.cpp:6022 | 一致 | 盤點複核 |  |
| 1687 | N6 writer | L6023 常數 pair(3, "ACAD_MLINESTYLE"); pair(350, hMlineDict); | src/engine.cpp:6023 | 一致 | 盤點複核 |  |
| 1688 | N6 writer | L6024 常數 pair(3, "ACAD_PLOTSETTINGS"); pair(350, hPlotDict); | src/engine.cpp:6024 | 一致 | 盤點複核 |  |
| 1689 | N6 writer | L6025 常數 pair(3, "ACAD_PLOTSTYLENAME"); pair(350, hPlotStyleDict); | src/engine.cpp:6025 | 一致 | 盤點複核 |  |
| 1690 | N6 writer | L6026 常數 pair(3, "AcDbVariableDictionary"); pair(350, hVarDict); | src/engine.cpp:6026 | 一致 | 盤點複核 |  |
| 1691 | N6 writer | L6029 常數 pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); | src/engine.cpp:6029 | 一致 | 盤點複核 |  |
| 1692 | N6 writer | L6033 常數 pair(100, "AcDbDictionary"); pair(281, "1"); | src/engine.cpp:6033 | 一致 | 盤點複核 |  |
| 1693 | N6 writer | L6034 常數 pair(3, "Normal"); pair(350, hPlaceholder); | src/engine.cpp:6034 | 一致 | 盤點複核 |  |
| 1694 | N6 writer | L6035 常數 pair(100, "AcDbDictionaryWithDefault"); pair(340, hPlaceholder); | src/engine.cpp:6035 | 一致 | 盤點複核 |  |
| 1695 | N6 writer | L6038 常數 pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1"); | src/engine.cpp:6038 | 一致 | 盤點複核 |  |
| 1696 | N6 writer | L6039 常數 pair(3, "Standard"); pair(350, hMlineStyle); | src/engine.cpp:6039 | 一致 | 盤點複核 |  |
| 1697 | N6 writer | L6041 常數 pair(100, "AcDbMlineStyle"); | src/engine.cpp:6041 | 一致 | 盤點複核 |  |
| 1698 | N6 writer | L6042 常數 pair(2, "STANDARD"); pair(70, "0"); pair(3, ""); pair(62, "256"); | src/engine.cpp:6042 | 一致 | 盤點複核 |  |
| 1699 | N6 writer | L6044 常數 pair(49, real(0.5)); pair(62, "256"); pair(6, "BYLAYER"); | src/engine.cpp:6044 | 一致 | 盤點複核 |  |
| 1700 | N6 writer | L6045 常數 pair(49, real(-0.5)); pair(62, "256"); pair(6, "BYLAYER"); | src/engine.cpp:6045 | 一致 | 盤點複核 |  |
| 1701 | N6 writer | L6048 常數 pair(100, "AcDbDictionary"); pair(281, "1"); | src/engine.cpp:6048 | 一致 | 盤點複核 |  |
| 1702 | N6 writer | L6049 常數 pair(3, "Layout1"); pair(350, hLayout[1]); | src/engine.cpp:6049 | 一致 | 盤點複核 |  |
| 1703 | N6 writer | L6050 常數 pair(3, "Layout2"); pair(350, hLayout[2]); | src/engine.cpp:6050 | 一致 | 盤點複核 |  |
| 1704 | N6 writer | L6051 常數 pair(3, "Model"); pair(350, hLayout[0]); | src/engine.cpp:6051 | 一致 | 盤點複核 |  |
| 1705 | N6 writer | L6061 分支 for (int li = 0; li < 3; ++li) { | src/engine.cpp:6061 | 一致 | 盤點複核 |  |
| 1706 | N6 writer | L6064 常數 pair(100, "AcDbPlotSettings"); | src/engine.cpp:6064 | 一致 | 盤點複核 |  |
| 1707 | N6 writer | L6066 常數 pair(2, "C:\\Program Files\\AutoCAD 2002\\plotters\\DWF ePlot (optimized for plot | src/engine.cpp:6066 | 一致 | 盤點複核 |  |
| 1708 | N6 writer | L6071 常數 pair(140, real(0)); pair(141, real(0)); pair(142, real(1)); pair(143, real(1)); | src/engine.cpp:6071 | 一致 | 盤點複核 |  |
| 1709 | N6 writer | L6074 常數 pair(147, real(1)); pair(148, real(0)); pair(149, real(0)); | src/engine.cpp:6074 | 一致 | 盤點複核 |  |
| 1710 | N6 writer | L6075 常數 pair(100, "AcDbLayout"); | src/engine.cpp:6075 | 一致 | 盤點複核 |  |
| 1711 | N6 writer | L6082 常數 pair(146, real(0)); | src/engine.cpp:6082 | 一致 | 盤點複核 |  |
| 1712 | N6 writer | L6087 常數 pair(330, hBlockRec[L.blockIdx]); // 330→BLOCK_RECORD（樣本證據） | src/engine.cpp:6087 | 一致 | 盤點複核 |  |
| 1713 | N6 writer | L6091 常數 pair(100, "AcDbDictionary"); pair(281, "1"); | src/engine.cpp:6091 | 一致 | 盤點複核 |  |
| 1714 | N6 writer | L6092 常數 pair(3, "DIMASSOC"); pair(350, hDictVar[1]); | src/engine.cpp:6092 | 一致 | 盤點複核 |  |
| 1715 | N6 writer | L6093 常數 pair(3, "HIDETEXT"); pair(350, hDictVar[0]); | src/engine.cpp:6093 | 一致 | 盤點複核 |  |
| 1716 | N6 writer | L6095 常數 pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "2"); | src/engine.cpp:6095 | 一致 | 盤點複核 |  |
| 1717 | N6 writer | L6097 常數 pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "1"); | src/engine.cpp:6097 | 一致 | 盤點複核 |  |
| 1718 | N6 writer | L6100 分支 return s; | src/engine.cpp:6100 | 一致 | 盤點複核 |  |
| 1719 | N6 writer | L6105 分支 if (!f) { err = "cannot open for writing: " + path; return false; } | src/engine.cpp:6105 | 一致 | 盤點複核 |  |
| 1720 | R1 engine函式 | triggerProgress L298 | src/engine.cpp:298 | 一致 | 盤點複核 |  |
| 1721 | R1 engine函式 | triggerProgressRatio L299 | src/engine.cpp:299 | 一致 | 盤點複核 |  |
| 1722 | R1 engine函式 | toLab L304 | src/engine.cpp:304 | 一致 | 盤點複核 |  |
| 1723 | R1 engine函式 | labDist2 L317 | src/engine.cpp:317 | 一致 | 盤點複核 |  |
| 1724 | R1 engine函式 | pixelCostNorm L323 | src/engine.cpp:323 | 一致 | 盤點複核 |  |
| 1725 | R1 engine函式 | colorNorm L328 | src/engine.cpp:328 | 一致 | 盤點複核 |  |
| 1726 | R1 engine函式 | colorNormF L333 | src/engine.cpp:333 | 一致 | 盤點複核 |  |
| 1727 | R1 engine函式 | pixelCostNormF L337 | src/engine.cpp:337 | 一致 | 盤點複核 |  |
| 1728 | R1 engine函式 | computeEdgeImage L354 | src/engine.cpp:354 | 一致 | 盤點複核 |  |
| 1729 | R1 engine函式 | medianFilter L472 | src/engine.cpp:472 | 一致 | 盤點複核 |  |
| 1730 | R1 engine函式 | globalPrng L551 | src/engine.cpp:551 | 一致 | 盤點複核 |  |
| 1731 | R1 engine函式 | classifyPaletteMode L732 | src/engine.cpp:732 | 一致 | 盤點複核 |  |
| 1732 | R1 engine函式 | quadTreeSegments L922 | src/engine.cpp:922 | 一致 | 盤點複核 |  |
| 1733 | R1 engine函式 | diagonalExtrusions L998 | src/engine.cpp:998 | 一致 | 盤點複核 |  |
| 1734 | R1 engine函式 | snapSegsToPalette L1720 | src/engine.cpp:1720 | 一致 | 盤點複核 |  |
| 1735 | R1 engine函式 | subP L1751 | src/engine.cpp:1751 | 一致 | 盤點複核 |  |
| 1736 | R1 engine函式 | dotP L1752 | src/engine.cpp:1752 | 一致 | 盤點複核 |  |
| 1737 | R1 engine函式 | normP L1753 | src/engine.cpp:1753 | 一致 | 盤點複核 |  |
| 1738 | R1 engine函式 | punctureDecision L2042 | src/engine.cpp:2042 | 一致 | 盤點複核 |  |
| 1739 | R1 engine函式 | bezierAt L3263 | src/engine.cpp:3263 | 一致 | 盤點複核 |  |
| 1740 | R1 engine函式 | fitBezierCurveSSE L3274 | src/engine.cpp:3274 | 一致 | 盤點複核 |  |
| 1741 | R1 engine函式 | fitChain L3367 | src/engine.cpp:3367 | 一致 | 盤點複核 |  |
| 1742 | R1 engine函式 | reversedSegs L3465 | src/engine.cpp:3465 | 一致 | 盤點複核 |  |
| 1743 | R1 engine函式 | isProbablyShadowing L3713 | src/engine.cpp:3713 | 一致 | 盤點複核 |  |
| 1744 | R1 engine函式 | isProbablyNotFalsePositive L3738 | src/engine.cpp:3738 | 一致 | 盤點複核 |  |
| 1745 | R1 engine函式 | renumberComponents L3751 | src/engine.cpp:3751 | 一致 | 盤點複核 |  |
| 1746 | R1 engine函式 | presetParams L4225 | src/engine.cpp:4225 | 一致 | 盤點複核 |  |
| 1747 | R1 engine函式 | premultiplyImage L4303 | src/engine.cpp:4303 | 一致 | 盤點複核 |  |
| 1748 | R1 engine函式 | coreWorkImage L4318 | src/engine.cpp:4318 | 一致 | 盤點複核 |  |
| 1749 | R1 engine函式 | classifyImageEx L4355 | src/engine.cpp:4355 | 一致 | 盤點複核 |  |
| 1750 | R1 engine函式 | classifyImage L4643 | src/engine.cpp:4643 | 一致 | 盤點複核 |  |
| 1751 | R1 engine函式 | transparencyMode L4646 | src/engine.cpp:4646 | 一致 | 盤點複核 |  |
| 1752 | R1 engine函式 | flattenAlpha L4654 | src/engine.cpp:4654 | 一致 | 盤點複核 |  |
| 1753 | R1 engine函式 | cancelledNow L4669 | src/engine.cpp:4669 | 一致 | 盤點複核 |  |
| 1754 | R1 engine函式 | applyAdvancedContourSmoothness L4675 | src/engine.cpp:4675 | 一致 | 盤點複核 |  |
| 1755 | R1 engine函式 | validImage L4880 | src/engine.cpp:4880 | 一致 | 盤點複核 |  |
| 1756 | R1 engine函式 | sanitizeSettings L4884 | src/engine.cpp:4884 | 一致 | 盤點複核 |  |
| 1757 | R1 engine函式 | vectorize L4981 | src/engine.cpp:4981 | 一致 | 盤點複核 |  |
| 1758 | R1 engine函式 | sanitizeCoord L5249 | src/engine.cpp:5249 | 一致 | 盤點複核 |  |
| 1759 | R1 engine函式 | fixDecimal L5255 | src/engine.cpp:5255 | 一致 | 盤點複核 |  |
| 1760 | R1 engine函式 | imSizeOf L5260 | src/engine.cpp:5260 | 一致 | 盤點複核 |  |
| 1761 | R1 engine函式 | subPathSignedArea L5285 | src/engine.cpp:5285 | 一致 | 盤點複核 |  |
| 1762 | R1 engine函式 | pointInSubPath L5308 | src/engine.cpp:5308 | 一致 | 盤點複核 |  |
| 1763 | R1 engine函式 | countShapes L5336 | src/engine.cpp:5336 | 一致 | 盤點複核 |  |
| 1764 | R1 engine函式 | splitRegions L5345 | src/engine.cpp:5345 | 一致 | 盤點複核 |  |
| 1765 | R1 engine函式 | buildGroups L5395 | src/engine.cpp:5395 | 一致 | 盤點複核 |  |
| 1766 | R1 engine函式 | f2 L5426 | src/engine.cpp:5426 | 一致 | 盤點複核 |  |
| 1767 | R1 engine函式 | rgb3 L5430 | src/engine.cpp:5430 | 一致 | 盤點複核 |  |
| 1768 | R1 engine函式 | rgbSig L5435 | src/engine.cpp:5435 | 一致 | 盤點複核 |  |
| 1769 | R1 engine函式 | hexRgb L5440 | src/engine.cpp:5440 | 一致 | 盤點複核 |  |
| 1770 | R1 engine函式 | toSvg L5447 | src/engine.cpp:5447 | 一致 | 盤點複核 |  |
| 1771 | R1 engine函式 | toEps L5489 | src/engine.cpp:5489 | 一致 | 盤點複核 |  |
| 1772 | R1 engine函式 | toPdf L5563 | src/engine.cpp:5563 | 一致 | 盤點複核 |  |
| 1773 | R1 engine函式 | toAi L5655 | src/engine.cpp:5655 | 一致 | 盤點複核 |  |
| 1774 | R1 engine函式 | toDxf L5744 | src/engine.cpp:5744 | 一致 | 盤點複核 |  |
| 1775 | R1 engine函式 | saveTextFile L6103 | src/engine.cpp:6103 | 一致 | 盤點複核 |  |
| 1776 | R2 preset | L4215 for (int cur : wk.own) sm.id[cur] = wk.seg; | src/engine.cpp:4215 | 一致 | 盤點複核 | 未改 preset 值 |
| 1777 | R2 preset | L4216 } | src/engine.cpp:4216 | 一致 | 盤點複核 | 未改 preset 值 |
| 1778 | R2 preset | L4217 triggerProgress(42, 4, 2); | src/engine.cpp:4217 | 一致 | 盤點複核 | 未改 preset 值 |
| 1779 | R2 preset | L4218 renumberComponents(sm, W, H); | src/engine.cpp:4218 | 一致 | 盤點複核 | 未改 preset 值 |
| 1780 | R2 preset | L4219 triggerProgress(43, 4, 0); | src/engine.cpp:4219 | 一致 | 盤點複核 | 未改 preset 值 |
| 1781 | R2 preset | L4220 shadowRebuild(sm, img, false); | src/engine.cpp:4220 | 一致 | 盤點複核 | 未改 preset 值 |
| 1782 | R2 preset | L4221 } | src/engine.cpp:4221 | 一致 | 盤點複核 | 未改 preset 值 |
| 1783 | R2 preset | L4223 } // namespace | src/engine.cpp:4223 | 一致 | 盤點複核 | 未改 preset 值 |
| 1784 | R2 preset | L4225 EngineParams presetParams(int type, int detail) { | src/engine.cpp:4225 | 一致 | 盤點複核 | 未改 preset 值 |
| 1785 | R2 preset | L4227 struct Row { | src/engine.cpp:4227 | 一致 | 盤點複核 | 未改 preset 值 |
| 1786 | R2 preset | L4228 int typeCode; bool aa; int noise; int segIter; double lamInit, lamFinal; | src/engine.cpp:4228 | 一致 | 盤點複核 | 未改 preset 值 |
| 1787 | R2 preset | L4229 int minPx; double prior[3]; double lenPen[3]; bool enabled[3]; bool punct[3]; | src/engine.cpp:4229 | 一致 | 盤點複核 | 未改 preset 值 |
| 1788 | R2 preset | L4230 double punctFlat, punctCorner, statFinal; | src/engine.cpp:4230 | 一致 | 盤點複核 | 未改 preset 值 |
| 1789 | R2 preset | L4231 }; | src/engine.cpp:4231 | 一致 | 盤點複核 | 未改 preset 值 |
| 1790 | R2 preset | L4232 static const Row table[3][3] = { | src/engine.cpp:4232 | 一致 | 盤點複核 | 未改 preset 值 |
| 1791 | R2 preset | L4233 {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7}, | src/engine.cpp:4233 | 一致 | 盤點複核 | 未改 preset 值 |
| 1792 | R2 preset | L4234 {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6}, | src/engine.cpp:4234 | 一致 | 盤點複核 | 未改 preset 值 |
| 1793 | R2 preset | L4235 {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}}, | src/engine.cpp:4235 | 一致 | 盤點複核 | 未改 preset 值 |
| 1794 | R2 preset | L4236 {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, | src/engine.cpp:4236 | 一致 | 盤點複核 | 未改 preset 值 |
| 1795 | R2 preset | L4237 {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2}, | src/engine.cpp:4237 | 一致 | 盤點複核 | 未改 preset 值 |
| 1796 | R2 preset | L4238 {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2} | src/engine.cpp:4238 | 一致 | 盤點複核 | 未改 preset 值 |
| 1797 | R2 preset | L4239 {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0}, | src/engine.cpp:4239 | 一致 | 盤點複核 | 未改 preset 值 |
| 1798 | R2 preset | L4240 {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0}, | src/engine.cpp:4240 | 一致 | 盤點複核 | 未改 preset 值 |
| 1799 | R2 preset | L4241 {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}}, | src/engine.cpp:4241 | 一致 | 盤點複核 | 未改 preset 值 |
| 1800 | R2 preset | L4242 }; | src/engine.cpp:4242 | 一致 | 盤點複核 | 未改 preset 值 |
| 1801 | R2 preset | L4243 type = std::max(0, std::min(2, type)); | src/engine.cpp:4243 | 一致 | 盤點複核 | 未改 preset 值 |
| 1802 | R2 preset | L4244 detail = std::max(0, std::min(2, detail)); | src/engine.cpp:4244 | 一致 | 盤點複核 | 未改 preset 值 |
| 1803 | R2 preset | L4245 const Row& r = table[type][detail]; | src/engine.cpp:4245 | 一致 | 盤點複核 | 未改 preset 值 |
| 1804 | R2 preset | L4246 EngineParams ep; | src/engine.cpp:4246 | 一致 | 盤點複核 | 未改 preset 值 |
| 1805 | R2 preset | L4247 ep.typeCode = r.typeCode; ep.antiAliased = r.aa; ep.noiseOrder = r.noise; | src/engine.cpp:4247 | 一致 | 盤點複核 | 未改 preset 值 |
| 1806 | R2 preset | L4248 ep.costPerColor = 0.15; ep.segIterations = r.segIter; | src/engine.cpp:4248 | 一致 | 盤點複核 | 未改 preset 值 |
| 1807 | R2 preset | L4249 ep.lambdaInitial = r.lamInit; ep.lambdaFinal = r.lamFinal; ep.minPixels = r.minPx; | src/engine.cpp:4249 | 一致 | 盤點複核 | 未改 preset 值 |
| 1808 | R2 preset | L4250 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4250 | 一致 | 盤點複核 | 未改 preset 值 |
| 1809 | R2 preset | L4251 ep.priorStrengths[i] = r.prior[i]; | src/engine.cpp:4251 | 一致 | 盤點複核 | 未改 preset 值 |
| 1810 | R2 preset | L4252 ep.lengthPenalties[i] = r.lenPen[i]; | src/engine.cpp:4252 | 一致 | 盤點複核 | 未改 preset 值 |
| 1811 | R2 preset | L4253 ep.phaseEnabled[i] = r.enabled[i]; | src/engine.cpp:4253 | 一致 | 盤點複核 | 未改 preset 值 |
| 1812 | R2 preset | L4254 ep.punctureAfter[i] = r.punct[i]; | src/engine.cpp:4254 | 一致 | 盤點複核 | 未改 preset 值 |
| 1813 | R2 preset | L4255 } | src/engine.cpp:4255 | 一致 | 盤點複核 | 未改 preset 值 |
| 1814 | R2 preset | L4256 ep.priorStrength = r.prior[1]; | src/engine.cpp:4256 | 一致 | 盤點複核 | 未改 preset 值 |
| 1815 | R2 preset | L4257 ep.lengthPenalty = r.lenPen[1]; | src/engine.cpp:4257 | 一致 | 盤點複核 | 未改 preset 值 |
| 1816 | R2 preset | L4258 ep.punctureFlatnessThresh = r.punctFlat; | src/engine.cpp:4258 | 一致 | 盤點複核 | 未改 preset 值 |
| 1817 | R2 preset | L4259 ep.punctureCornerThresh = r.punctCorner; | src/engine.cpp:4259 | 一致 | 盤點複核 | 未改 preset 值 |
| 1818 | R2 preset | L4260 ep.bezierStatThresh = r.statFinal; | src/engine.cpp:4260 | 一致 | 盤點複核 | 未改 preset 值 |
| 1819 | R2 preset | L4261 ep.riseFraction = 0.4; | src/engine.cpp:4261 | 一致 | 盤點複核 | 未改 preset 值 |
| 1820 | R2 preset | L4262 ep.bezierMaxIterations = type == 2 ? 10 : 20;      // 證據確定 | src/engine.cpp:4262 | 一致 | 盤點複核 | 未改 preset 值 |
| 1821 | R2 preset | L4263 ep.bezierStatInitial = type == 2 ? 1e-4 : 1e-8;    // 證據確定 | src/engine.cpp:4263 | 一致 | 盤點複核 | 未改 preset 值 |
| 1822 | R2 preset | L4264 ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定 | src/engine.cpp:4264 | 一致 | 盤點複核 | 未改 preset 值 |
| 1823 | R2 preset | L4266 static const int cgRestartT[3][3] = {{10,100,100},{5,25,25},{5,5,5}}; | src/engine.cpp:4266 | 一致 | 盤點複核 | 未改 preset 值 |
| 1824 | R2 preset | L4267 static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,300},{200,200,200}}; | src/engine.cpp:4267 | 一致 | 盤點複核 | 未改 preset 值 |
| 1825 | R2 preset | L4268 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4268 | 一致 | 盤點複核 | 未改 preset 值 |
| 1826 | R2 preset | L4269 ep.cgLineType[i] = type == 1 ? 5 : 0; | src/engine.cpp:4269 | 一致 | 盤點複核 | 未改 preset 值 |
| 1827 | R2 preset | L4270 ep.cgRestart[i] = cgRestartT[type][i]; | src/engine.cpp:4270 | 一致 | 盤點複核 | 未改 preset 值 |
| 1828 | R2 preset | L4271 ep.cgMaxIter[i] = cgMaxIterT[type][i]; | src/engine.cpp:4271 | 一致 | 盤點複核 | 未改 preset 值 |
| 1829 | R2 preset | L4272 ep.cgMinIter[i] = i == 0 ? 10 : i == 1 ? 50 : 20; | src/engine.cpp:4272 | 一致 | 盤點複核 | 未改 preset 值 |
| 1830 | R2 preset | L4273 ep.cgKnockOut[i] = (type == 2 && i == 0) ? 5 : 10; | src/engine.cpp:4273 | 一致 | 盤點複核 | 未改 preset 值 |
| 1831 | R2 preset | L4274 ep.cgRelTol[i] = (type == 1 && i == 2) ? 2e-5 : 1e-5; | src/engine.cpp:4274 | 一致 | 盤點複核 | 未改 preset 值 |
| 1832 | R2 preset | L4275 ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5; | src/engine.cpp:4275 | 一致 | 盤點複核 | 未改 preset 值 |
| 1833 | R2 preset | L4276 } | src/engine.cpp:4276 | 一致 | 盤點複核 | 未改 preset 值 |
| 1834 | R2 preset | L4277 ep.cgMinEps = type == 2 ? 1e-4 : 1e-6; | src/engine.cpp:4277 | 一致 | 盤點複核 | 未改 preset 值 |
| 1835 | R2 preset | L4281 ep.use16HistBins = true; | src/engine.cpp:4281 | 一致 | 盤點複核 | 未改 preset 值 |
| 1836 | R2 preset | L4282 ep.use26ConnectedPeaks = true; | src/engine.cpp:4282 | 一致 | 盤點複核 | 未改 preset 值 |
| 1837 | R2 preset | L4283 ep.sizePenaltyWeight = 0; | src/engine.cpp:4283 | 一致 | 盤點複核 | 未改 preset 值 |
| 1838 | R2 preset | L4284 ep.sizePenaltyPower = 1; | src/engine.cpp:4284 | 一致 | 盤點複核 | 未改 preset 值 |
| 1839 | R2 preset | L4285 ep.numIterBtwnRenum = type == 1 ? 5 : 1; | src/engine.cpp:4285 | 一致 | 盤點複核 | 未改 preset 值 |
| 1840 | R2 preset | L4286 ep.useOverSegDiagExtr = type == 0; // presets.md：logo 1，其餘 0 | src/engine.cpp:4286 | 一致 | 盤點複核 | 未改 preset 值 |
| 1841 | R2 preset | L4287 ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0.01; // audit11 presets.m | src/engine.cpp:4287 | 一致 | 盤點複核 | 未改 preset 值 |
| 1842 | R2 preset | L4288 for (int i = 0; i < 3; ++i) { | src/engine.cpp:4288 | 一致 | 盤點複核 | 未改 preset 值 |
| 1843 | R2 preset | L4289 ep.measurementTypes[i] = type == 1 ? 1 : 0; | src/engine.cpp:4289 | 一致 | 盤點複核 | 未改 preset 值 |
| 1844 | R2 preset | L4290 ep.priorTypes[i] = 3; | src/engine.cpp:4290 | 一致 | 盤點複核 | 未改 preset 值 |
| 1845 | R2 preset | L4291 } | src/engine.cpp:4291 | 一致 | 盤點複核 | 未改 preset 值 |
| 1846 | R2 preset | L4292 return ep; | src/engine.cpp:4292 | 一致 | 盤點複核 | 未改 preset 值 |
| 1847 | R3 engine.h | L21 struct Color { | src/engine.h:21 | 一致 | 盤點複核 |  |
| 1848 | R3 engine.h | L22 uint8_t r = 0, g = 0, b = 0, a = 255; | src/engine.h:22 | 一致 | 盤點複核 |  |
| 1849 | R3 engine.h | L23 bool operator==(const Color& o) const { return r == o.r && g == o.g && b == o.b && a = | src/engine.h:23 | 一致 | 盤點複核 |  |
| 1850 | R3 engine.h | L24 }; | src/engine.h:24 | 一致 | 盤點複核 |  |
| 1851 | R3 engine.h | L26 struct Image { | src/engine.h:26 | 一致 | 盤點複核 |  |
| 1852 | R3 engine.h | L27 int width = 0, height = 0; | src/engine.h:27 | 一致 | 盤點複核 |  |
| 1853 | R3 engine.h | L28 std::vector<Color> pixels; | src/engine.h:28 | 一致 | 盤點複核 |  |
| 1854 | R3 engine.h | L29 const Color& at(int x, int y) const { return pixels[(size_t)y * width + x]; } | src/engine.h:29 | 一致 | 盤點複核 |  |
| 1855 | R3 engine.h | L30 }; | src/engine.h:30 | 一致 | 盤點複核 |  |
| 1856 | R3 engine.h | L33 struct EngineParams { | src/engine.h:33 | 一致 | 盤點複核 |  |
| 1857 | R3 engine.h | L34 int    typeCode = 1; | src/engine.h:34 | 一致 | 盤點複核 |  |
| 1858 | R3 engine.h | L35 bool   antiAliased = false; | src/engine.h:35 | 一致 | 盤點複核 |  |
| 1859 | R3 engine.h | L36 int    noiseOrder = 0;             // Preprocessor::reduce_noise_order | src/engine.h:36 | 一致 | 盤點複核 |  |
| 1860 | R3 engine.h | L37 double costPerColor = 0.15;        // PaletteFinder::cost_per_color | src/engine.h:37 | 一致 | 盤點複核 |  |
| 1861 | R3 engine.h | L38 int    segIterations = 50;         // Segmenter::max_iterations | src/engine.h:38 | 一致 | 盤點複核 |  |
| 1862 | R3 engine.h | L39 double lambdaInitial = 0.0001;     // Segmenter::lambda_initial | src/engine.h:39 | 一致 | 盤點複核 |  |
| 1863 | R3 engine.h | L40 double lambdaFinal = 0.5;          // Segmenter::lambda_final | src/engine.h:40 | 一致 | 盤點複核 |  |
| 1864 | R3 engine.h | L41 int    minPixels = 4;              // Segmenter::min_num_pixels | src/engine.h:41 | 一致 | 盤點複核 |  |
| 1865 | R3 engine.h | L42 double priorStrength = 10;         // ContourSmoother::prior_strengths[1] | src/engine.h:42 | 一致 | 盤點複核 |  |
| 1866 | R3 engine.h | L43 double lengthPenalty = 0.5;        // ContourSmoother::length_penalty_weights[1] | src/engine.h:43 | 一致 | 盤點複核 |  |
| 1867 | R3 engine.h | L44 double punctureCornerThresh = 1.2; // ContourSmoother::puncture_corner_thresh | src/engine.h:44 | 一致 | 盤點複核 |  |
| 1868 | R3 engine.h | L45 double bezierStatThresh = 0.6;     // BezierFitter::stat_thresh_final | src/engine.h:45 | 一致 | 盤點複核 |  |
| 1869 | R3 engine.h | L47 double priorStrengths[3] = {10, 10, 20};   // ContourSmoother::prior_strengths | src/engine.h:47 | 一致 | 盤點複核 |  |
| 1870 | R3 engine.h | L48 double lengthPenalties[3] = {5, 0.5, 0.1}; // ContourSmoother::length_penalty_weights | src/engine.h:48 | 一致 | 盤點複核 |  |
| 1871 | R3 engine.h | L49 bool   phaseEnabled[3] = {true, true, true}; // ContourSmoother::is_enabled（photo 僅 ph | src/engine.h:49 | 一致 | 盤點複核 |  |
| 1872 | R3 engine.h | L50 bool   punctureAfter[3] = {false, true, false}; // ContourSmoother::do_puncture_corner | src/engine.h:50 | 一致 | 盤點複核 |  |
| 1873 | R3 engine.h | L51 double punctureFlatnessThresh = 0.2; // ContourSmoother::puncture_flatness_thresh | src/engine.h:51 | 一致 | 盤點複核 |  |
| 1874 | R3 engine.h | L52 double riseFraction = 0.4;         // Segmenter::rise_fraction | src/engine.h:52 | 一致 | 盤點複核 |  |
| 1875 | R3 engine.h | L53 int    bezierMaxIterations = 20;   // BezierFitter::max_iterations（photo 10） | src/engine.h:53 | 一致 | 盤點複核 |  |
| 1876 | R3 engine.h | L54 double bezierStatInitial = 1e-8;   // BezierFitter::stat_thresh_initial | src/engine.h:54 | 一致 | 盤點複核 |  |
| 1877 | R3 engine.h | L55 double lambdaPre = 0.0001;         // Segmenter::lambda_pre（photo 0.001，確定） | src/engine.h:55 | 一致 | 盤點複核 |  |
| 1878 | R3 engine.h | L57 int    cgLineType[3] = {0,0,0};   // logo_aa 全 5，其餘 0 | src/engine.h:57 | 一致 | 盤點複核 |  |
| 1879 | R3 engine.h | L58 int    cgRestart[3] = {10,100,100}; | src/engine.h:58 | 一致 | 盤點複核 |  |
| 1880 | R3 engine.h | L59 int    cgMinIter[3] = {10,50,20}; | src/engine.h:59 | 一致 | 盤點複核 |  |
| 1881 | R3 engine.h | L60 int    cgMaxIter[3] = {30,200,500}; | src/engine.h:60 | 一致 | 盤點複核 |  |
| 1882 | R3 engine.h | L61 int    cgKnockOut[3] = {10,10,10}; | src/engine.h:61 | 一致 | 盤點複核 |  |
| 1883 | R3 engine.h | L62 double cgMinEps = 1e-6; | src/engine.h:62 | 一致 | 盤點複核 |  |
| 1884 | R3 engine.h | L63 double cgRelTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:63 | 一致 | 盤點複核 |  |
| 1885 | R3 engine.h | L64 double cgAbsTol[3] = {1e-5,1e-5,1e-5}; | src/engine.h:64 | 一致 | 盤點複核 |  |
| 1886 | R3 engine.h | L66 bool   use16HistBins = true;       // PaletteFinder::use_16_hist_bins（全 preset 1） | src/engine.h:66 | 一致 | 盤點複核 |  |
| 1887 | R3 engine.h | L67 bool   use26ConnectedPeaks = true; // PaletteFinder::use_26_connected_peaks（全 preset 1 | src/engine.h:67 | 一致 | 盤點複核 |  |
| 1888 | R3 engine.h | L68 double sizePenaltyWeight = 0;      // Segmenter::size_penalty_weight（全 preset 0） | src/engine.h:68 | 一致 | 盤點複核 |  |
| 1889 | R3 engine.h | L69 double sizePenaltyPower = 1;       // Segmenter::size_penalty_power（全 preset 1） | src/engine.h:69 | 一致 | 盤點複核 |  |
| 1890 | R3 engine.h | L70 int    numIterBtwnRenum = 1;       // Segmenter::num_iter_btwn_renum（logo_aa 5，其餘 1） | src/engine.h:70 | 一致 | 盤點複核 |  |
| 1891 | R3 engine.h | L71 int    measurementTypes[3] = {0,0,0}; // ContourSmoother::measurement_types（logo_aa 1， | src/engine.h:71 | 一致 | 盤點複核 |  |
| 1892 | R3 engine.h | L72 int    priorTypes[3] = {3,3,3};    // ContourSmoother::prior_types（preset 全 3=Angular） | src/engine.h:72 | 一致 | 盤點複核 |  |
| 1893 | R3 engine.h | L73 bool   useOverSegDiagExtr = false; // Segmenter::use_over_seg_diag_extr（logo 1，其餘 0） | src/engine.h:73 | 一致 | 盤點複核 |  |
| 1894 | R3 engine.h | L75 int    filterType = 1;             // Preprocessor::filter_type（全 1；ensureFiltered 1.. | src/engine.h:75 | 一致 | 盤點複核 |  |
| 1895 | R3 engine.h | L76 double edgeWeightScale = 42;       // EdgeImage::edge_weight_scale（全 42） | src/engine.h:76 | 一致 | 盤點複核 |  |
| 1896 | R3 engine.h | L77 double edgeWeightFloor = 0.0032;   // EdgeImage::edge_weight_floor（全 0.0032） | src/engine.h:77 | 一致 | 盤點複核 |  |
| 1897 | R3 engine.h | L78 double subPixelLambdaF = 0.1;      // SubPixelSegmenter::lambda_f（全 0.1） | src/engine.h:78 | 一致 | 盤點複核 |  |
| 1898 | R3 engine.h | L79 double beachLambdaF = 1e-5;        // SubPixelSegmenter::beach_lambda_f（全 1e-5） | src/engine.h:79 | 一致 | 盤點複核 |  |
| 1899 | R3 engine.h | L80 double colorClusterMargin = 0.1;   // SubPixelSegmenter::color_cluster_margin（全 0.1） | src/engine.h:80 | 一致 | 盤點複核 |  |
| 1900 | R3 engine.h | L81 bool   useConnected24 = false;     // SubPixelSegmenter::use_connected_24_iteration（全  | src/engine.h:81 | 一致 | 盤點複核 |  |
| 1901 | R3 engine.h | L82 double superPixelLambdaF = 0.01;   // SuperPixelSegmenter::lambda_f（死路徑，僅欄位） | src/engine.h:82 | 一致 | 盤點複核 |  |
| 1902 | R3 engine.h | L83 bool   superPixelUseConnected24 = false; // SuperPixelSegmenter::use_connected_24_iter | src/engine.h:83 | 一致 | 盤點複核 |  |
| 1903 | R3 engine.h | L84 double selfWeightEps = 0.1;        // SubPixelSegmentation::self_weight_eps（全 0.1） | src/engine.h:84 | 一致 | 盤點複核 |  |
| 1904 | R3 engine.h | L85 double selfWeightPenaltyLow = 0.01;// SubPixelSegmentation::self_weight_penalty_low（全  | src/engine.h:85 | 一致 | 盤點複核 |  |
| 1905 | R3 engine.h | L86 double selfWeightPenaltyHigh = 1;  // SubPixelSegmentation::self_weight_penalty_high（全 | src/engine.h:86 | 一致 | 盤點複核 |  |
| 1906 | R3 engine.h | L87 double superSelfWeightEps = 0.1;   // SuperPixels::self_weight_eps（死路徑） | src/engine.h:87 | 一致 | 盤點複核 |  |
| 1907 | R3 engine.h | L88 double superSelfWeightPenaltyLow = 0.01;  // SuperPixels::self_weight_penalty_low（死路徑） | src/engine.h:88 | 一致 | 盤點複核 |  |
| 1908 | R3 engine.h | L89 double superSelfWeightPenaltyHigh = 1;    // SuperPixels::self_weight_penalty_high（死路徑 | src/engine.h:89 | 一致 | 盤點複核 |  |
| 1909 | R3 engine.h | L90 double flowAffinityCostScale = 0.0001;    // FlowField::affinity_cost_scale（affinityLo | src/engine.h:90 | 一致 | 盤點複核 |  |
| 1910 | R3 engine.h | L91 int    optimizerTypes[3] = {0,0,0};// ContourSmoother::optimizer_type（全 0） | src/engine.h:91 | 一致 | 盤點複核 |  |
| 1911 | R3 engine.h | L92 double lengthBarrierWeight = 0.1;  // ContourSmoother::length_barrier_weight（原版無消費者） | src/engine.h:92 | 一致 | 盤點複核 |  |
| 1912 | R3 engine.h | L93 double airPressureWeight = 5;      // ContourSmoother::air_pressure_weight（全 5） | src/engine.h:93 | 一致 | 盤點複核 |  |
| 1913 | R3 engine.h | L94 double perturbationRange = 0.01;   // ContourSmoother::perturbation_range（logo_aa 高 0. | src/engine.h:94 | 一致 | 盤點複核 |  |
| 1914 | R3 engine.h | L95 double antiInvMeasScale = 1.5;     // ContourSmoother::anti_inv_pot_meas_scale（全 1.5） | src/engine.h:95 | 一致 | 盤點複核 |  |
| 1915 | R3 engine.h | L96 double antiInvPriorScale = 1.5;    // ContourSmoother::anti_inv_pot_prior_scale（全 1.5） | src/engine.h:96 | 一致 | 盤點複核 |  |
| 1916 | R3 engine.h | L97 bool   cgUseEpsFromStep = true;    // phase_*.cg_use_eps_from_step（全 1） | src/engine.h:97 | 一致 | 盤點複核 |  |
| 1917 | R3 engine.h | L98 int    cgQuadMaxIter = 1;          // phase_*.cg_quad_line_srch_max_iter（全 1） | src/engine.h:98 | 一致 | 盤點複核 |  |
| 1918 | R3 engine.h | L99 double cgMaxEps = 0.01;            // phase_*.cg_max_eps（全 0.01） | src/engine.h:99 | 一致 | 盤點複核 |  |
| 1919 | R3 engine.h | L100 double cgStepFraction = 0.1;       // phase_*.cg_step_fraction（全 0.1） | src/engine.h:100 | 一致 | 盤點複核 |  |
| 1920 | R3 engine.h | L101 double cgQuadRelTol = 0.001;       // phase_*.cg_quad_line_srch_rel_tol（全 0.001） | src/engine.h:101 | 一致 | 盤點複核 |  |
| 1921 | R3 engine.h | L102 double cgMaxStep = 0.3;            // phase_*.cg_max_step_size（全 0.3） | src/engine.h:102 | 一致 | 盤點複核 |  |
| 1922 | R3 engine.h | L103 int    cgBlindSteps = 50;          // phase_*.cg_num_blind_steps（全 50） | src/engine.h:103 | 一致 | 盤點複核 |  |
| 1923 | R3 engine.h | L104 int    cgSeeingSteps = 2;          // phase_*.cg_num_seeing_steps（全 2） | src/engine.h:104 | 一致 | 盤點複核 |  |
| 1924 | R3 engine.h | L105 double cgBlindBlend = 0.5;         // phase_*.cg_blind_blend_latest（全 0.5） | src/engine.h:105 | 一致 | 盤點複核 |  |
| 1925 | R3 engine.h | L106 }; | src/engine.h:106 | 一致 | 盤點複核 |  |
| 1926 | R3 engine.h | L107 EngineParams presetParams(int type, int detail); // type 0=logo 1=logo_aa 2=photo | src/engine.h:107 | 一致 | 盤點複核 |  |
| 1927 | R3 engine.h | L109 enum class ImageType { Logo, LogoAA, Photo }; | src/engine.h:109 | 一致 | 盤點複核 |  |
| 1928 | R3 engine.h | L113 struct Classification { ImageType type; int quality; }; | src/engine.h:113 | 一致 | 盤點複核 |  |
| 1929 | R3 engine.h | L117 Classification classifyImageEx(const Image& img, const std::string& ext = ""); | src/engine.h:117 | 一致 | 盤點複核 |  |
| 1930 | R3 engine.h | L118 ImageType classifyImage(const Image& img); // 相容包裝：ext 空、只回 type | src/engine.h:118 | 一致 | 盤點複核 |  |
| 1931 | R3 engine.h | L120 struct Settings { | src/engine.h:120 | 一致 | 盤點複核 |  |
| 1932 | R3 engine.h | L121 int    colors     = 32;   // 顏色數上限 | src/engine.h:121 | 一致 | 盤點複核 |  |
| 1933 | R3 engine.h | L122 bool   autoColors = true; // cost_per_color 自動決定 | src/engine.h:122 | 一致 | 盤點複核 |  |
| 1934 | R3 engine.h | L123 int    paletteMode = -1;  // diag: -1=auto(決策樹) 0=two 1=fixed 2=flexible(不固定palette,每 | src/engine.h:123 | 一致 | 盤點複核 |  |
| 1935 | R3 engine.h | L124 double fitTol     = 0.95; // 產品參數（audit3 已證為死欄位，stat thresh 由 preset 決定） | src/engine.h:124 | 一致 | 盤點複核 |  |
| 1936 | R3 engine.h | L125 double smooth     = 1.0;  // 已棄用相容欄位（audit5：引擎不再讀取） | src/engine.h:125 | 一致 | 盤點複核 |  |
| 1937 | R3 engine.h | L130 bool   advanced = false; | src/engine.h:130 | 一致 | 盤點複核 |  |
| 1938 | R3 engine.h | L131 int    contourSmoothness = 6; | src/engine.h:131 | 一致 | 盤點複核 |  |
| 1939 | R3 engine.h | L132 bool   useContourAa = true; | src/engine.h:132 | 一致 | 盤點複核 |  |
| 1940 | R3 engine.h | L133 double cornerDeg  = 100;  // 轉角保留角度 | src/engine.h:133 | 一致 | 盤點複核 |  |
| 1941 | R3 engine.h | L134 int    minArea    = 10;  // 產品參數（原版門檻為 ep.minPixels；CLI 已改傳 ep.minPixels） | src/engine.h:134 | 一致 | 盤點複核 |  |
| 1942 | R3 engine.h | L135 bool   preprocess = true; | src/engine.h:135 | 一致 | 盤點複核 |  |
| 1943 | R3 engine.h | L136 bool   clusterColors = true; // audit6 adv_cluster_colors（setAdvClusterColors證據，消費者cl | src/engine.h:136 | 一致 | 盤點複核 |  |
| 1944 | R3 engine.h | L140 bool   shadowSplit = true; | src/engine.h:140 | 一致 | 盤點複核 |  |
| 1945 | R3 engine.h | L144 std::string sourceExt; | src/engine.h:144 | 一致 | 盤點複核 |  |
| 1946 | R3 engine.h | L146 int    flattenMode = 0; | src/engine.h:146 | 一致 | 盤點複核 |  |
| 1947 | R3 engine.h | L147 Color  flattenColor{255, 255, 255, 255}; | src/engine.h:147 | 一致 | 盤點複核 |  |
| 1948 | R3 engine.h | L149 std::atomic<bool>* cancelFlag = nullptr; | src/engine.h:149 | 一致 | 盤點複核 |  |
| 1949 | R3 engine.h | L151 std::vector<Color> fixedPalette; | src/engine.h:151 | 一致 | 盤點複核 |  |
| 1950 | R3 engine.h | L152 EngineParams ep; | src/engine.h:152 | 一致 | 盤點複核 |  |
| 1951 | R3 engine.h | L153 }; | src/engine.h:153 | 一致 | 盤點複核 |  |
| 1952 | R3 engine.h | L155 struct Point { double x = 0, y = 0; }; | src/engine.h:155 | 一致 | 盤點複核 |  |
| 1953 | R3 engine.h | L156 struct Segment { Point c1, c2, p; bool line = false; }; | src/engine.h:156 | 一致 | 盤點複核 |  |
| 1954 | R3 engine.h | L157 struct SubPath { Point start; std::vector<Segment> segs; }; | src/engine.h:157 | 一致 | 盤點複核 |  |
| 1955 | R3 engine.h | L161 struct ColorPath { Color color; std::vector<SubPath> subs; bool backgroundCandidate = | src/engine.h:161 | 一致 | 盤點複核 |  |
| 1956 | R3 engine.h | L162 int shapeId = -1; int label = -1; int pixelCount = 0; }; | src/engine.h:162 | 一致 | 盤點複核 |  |
| 1957 | R3 engine.h | L164 struct Result { | src/engine.h:164 | 一致 | 盤點複核 |  |
| 1958 | R3 engine.h | L165 int width = 0, height = 0; | src/engine.h:165 | 一致 | 盤點複核 |  |
| 1959 | R3 engine.h | L166 std::vector<ColorPath> paths; | src/engine.h:166 | 一致 | 盤點複核 |  |
| 1960 | R3 engine.h | L167 std::vector<Color> palette; | src/engine.h:167 | 一致 | 盤點複核 |  |
| 1961 | R3 engine.h | L168 int nodeCount = 0; | src/engine.h:168 | 一致 | 盤點複核 |  |
| 1962 | R3 engine.h | L169 int regionCount = 0; | src/engine.h:169 | 一致 | 盤點複核 |  |
| 1963 | R3 engine.h | L171 std::vector<int> labels; | src/engine.h:171 | 一致 | 盤點複核 |  |
| 1964 | R3 engine.h | L173 std::vector<int> pixelShapeId; | src/engine.h:173 | 一致 | 盤點複核 |  |
| 1965 | R3 engine.h | L174 bool cancelled = false; | src/engine.h:174 | 一致 | 盤點複核 |  |
| 1966 | R3 engine.h | L175 }; | src/engine.h:175 | 一致 | 盤點複核 |  |
| 1967 | R3 engine.h | L181 using ProgressFn = std::function<void(int, const char*)>; | src/engine.h:181 | 一致 | 盤點複核 |  |
| 1968 | R3 engine.h | L185 struct PaletteCandidate { | src/engine.h:185 | 一致 | 盤點複核 |  |
| 1969 | R3 engine.h | L186 int k = 0; bool valid = false; | src/engine.h:186 | 一致 | 盤點複核 |  |
| 1970 | R3 engine.h | L187 std::vector<Color> colors; | src/engine.h:187 | 一致 | 盤點複核 |  |
| 1971 | R3 engine.h | L188 float score = 1e10f, rawScore = 1e10f, logCost = 0, penalty = 0; | src/engine.h:188 | 一致 | 盤點複核 |  |
| 1972 | R3 engine.h | L189 std::vector<double> clusterWeights; | src/engine.h:189 | 一致 | 盤點複核 |  |
| 1973 | R3 engine.h | L190 }; | src/engine.h:190 | 一致 | 盤點複核 |  |
| 1974 | R3 engine.h | L191 struct PaletteSearchResult { | src/engine.h:191 | 一致 | 盤點複核 |  |
| 1975 | R3 engine.h | L192 PaletteCandidate slots[25]; | src/engine.h:192 | 一致 | 盤點複核 |  |
| 1976 | R3 engine.h | L193 int paletteMode = 1; // 0 two / 1 fixed / 2 flexible | src/engine.h:193 | 一致 | 盤點複核 |  |
| 1977 | R3 engine.h | L194 int numColors = 2; | src/engine.h:194 | 一致 | 盤點複核 |  |
| 1978 | R3 engine.h | L195 int argminK = -1; | src/engine.h:195 | 一致 | 盤點複核 |  |
| 1979 | R3 engine.h | L196 bool recommendedValid = false; | src/engine.h:196 | 一致 | 盤點複核 |  |
| 1980 | R3 engine.h | L197 }; | src/engine.h:197 | 一致 | 盤點複核 |  |
| 1981 | R3 engine.h | L202 const ProgressFn& progress = nullptr); | src/engine.h:202 | 一致 | 盤點複核 |  |
| 1982 | R3 engine.h | L203 Result vectorize(const Image& img, const Settings& st, const ProgressFn& progress = n | src/engine.h:203 | 一致 | 盤點複核 |  |
| 1983 | R3 engine.h | L207 const ProgressFn& progress = nullptr); | src/engine.h:207 | 一致 | 盤點複核 |  |
| 1984 | R3 engine.h | L209 Image flattenAlpha(const Image& img, int mode, Color bg); | src/engine.h:209 | 一致 | 盤點複核 |  |
| 1985 | R3 engine.h | L211 int transparencyMode(const Image& img); | src/engine.h:211 | 一致 | 盤點複核 |  |
| 1986 | R3 engine.h | L217 struct WriterOptions { | src/engine.h:217 | 一致 | 盤點複核 |  |
| 1987 | R3 engine.h | L218 int cakeStackMode = 2; // audit4: 持久化預設證據=2（樣本呈現1） | src/engine.h:218 | 一致 | 盤點複核 |  |
| 1988 | R3 engine.h | L219 int epsCompatibilityMode = 1; | src/engine.h:219 | 一致 | 盤點複核 |  |
| 1989 | R3 engine.h | L220 int shapeStrokingMode = 1; | src/engine.h:220 | 一致 | 盤點複核 |  |
| 1990 | R3 engine.h | L221 int dxfMode = 2; // audit4: 持久化預設證據=2 | src/engine.h:221 | 一致 | 盤點複核 |  |
| 1991 | R3 engine.h | L222 }; | src/engine.h:222 | 一致 | 盤點複核 |  |
| 1992 | R3 engine.h | L223 std::string toSvg(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:223 | 一致 | 盤點複核 |  |
| 1993 | R3 engine.h | L224 std::string toEps(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:224 | 一致 | 盤點複核 |  |
| 1994 | R3 engine.h | L225 std::string toPdf(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:225 | 一致 | 盤點複核 |  |
| 1995 | R3 engine.h | L226 std::string toAi(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:226 | 一致 | 盤點複核 |  |
| 1996 | R3 engine.h | L227 std::string toDxf(const Result& r, const WriterOptions& opt = WriterOptions{}); | src/engine.h:227 | 一致 | 盤點複核 |  |
| 1997 | R3 engine.h | L228 bool loadImageFile(const std::string& path, Image& out, std::string& err); | src/engine.h:228 | 一致 | 盤點複核 |  |
| 1998 | R3 engine.h | L229 bool saveTextFile(const std::string& path, const std::string& text, std::string& err) | src/engine.h:229 | 一致 | 盤點複核 |  |
| 1999 | E DLL核心函式 | BezierFitter::followContour | dll.c L3514 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2000 | E DLL核心函式 | BezierFitter::initializeFragments | dll.c L3644 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2001 | E DLL核心函式 | BezierFitter::computeDataAndTime | dll.c L3738 | 一致 | 盤點複核 |  |
| 2002 | E DLL核心函式 | BezierFitter::memoryUsed | dll.c L4114 | 一致 | 盤點複核 |  |
| 2003 | E DLL核心函式 | BezierFitter::getStateVariable | dll.c L4158 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2004 | E DLL核心函式 | BezierFitter::setStateVariable | dll.c L4281 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2005 | E DLL核心函式 | BezierFitter::findNumericalGradient | dll.c L5826 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2006 | E DLL核心函式 | BezierFitter::findHessianAndGradient | dll.c L6021 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2007 | E DLL核心函式 | BezierFitter::fitBezierCurves | dll.c L6655 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2008 | E DLL核心函式 | BezierFitter::computeSelfCost | dll.c L6922 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2009 | E DLL核心函式 | BezierFitter::computeDislikeOf | dll.c L6955 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2010 | E DLL核心函式 | BezierFitter::computeMergeMetric | dll.c L7072 | 一致 | 盤點複核 |  |
| 2011 | E DLL核心函式 | BezierFitter::considerMergeAndSwap | dll.c L7163 | 一致 | 盤點複核 |  |
| 2012 | E DLL核心函式 | BezierFitter::mergeAndSwapLoop | dll.c L7292 | 一致 | 盤點複核 |  |
| 2013 | E DLL核心函式 | BezierFitter::selectKeepers | dll.c L7404 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2014 | E DLL核心函式 | BezierFitter::segmentContours | dll.c L7709 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2015 | E DLL核心函式 | BezierFitter::execute | dll.c L7937 | 一致 | 盤點複核 |  |
| 2016 | E DLL核心函式 | BoundaryTracer::~BoundaryTracer | dll.c L8000 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2017 | E DLL核心函式 | BoundaryTracer::finalize | dll.c L8019 | 一致 | 盤點複核 |  |
| 2018 | E DLL核心函式 | BoundaryTracer::patternMatch | dll.c L8039 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2019 | E DLL核心函式 | BoundaryTracer::memoryUsed | dll.c L8081 | 一致 | 盤點複核 |  |
| 2020 | E DLL核心函式 | BoundaryTracer::BoundaryTracer | dll.c L8088 | 一致 | 盤點複核 |  |
| 2021 | E DLL核心函式 | BoundaryTracer::traceBoundary | dll.c L8424 | 一致 | 盤點複核 |  |
| 2022 | E DLL核心函式 | BoundaryTracer::enumerateBoundaryNodes | dll.c L9594 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2023 | E DLL核心函式 | BoundaryTracer::removeRedundantNodes | dll.c L10074 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2024 | E DLL核心函式 | BoundaryTracer::execute | dll.c L11310 | 一致 | 盤點複核 |  |
| 2025 | E DLL核心函式 | ContourSmoother::size | dll.c L12281 | 一致 | 盤點複核 |  |
| 2026 | E DLL核心函式 | ContourSmoother::afterMove | dll.c L12287 | 一致 | 盤點複核 |  |
| 2027 | E DLL核心函式 | ContourSmoother::afterCGReset | dll.c L12297 | 一致 | 盤點複核 |  |
| 2028 | E DLL核心函式 | ContourSmoother::endOfIteration | dll.c L12386 | 一致 | 盤點複核 |  |
| 2029 | E DLL核心函式 | ContourSmoother::findQuadraticPriorPotential | dll.c L12473 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2030 | E DLL核心函式 | ContourSmoother::findQuadraticPriorGradient | dll.c L12560 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2031 | E DLL核心函式 | ContourSmoother::findAngularPriorPotential | dll.c L12674 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2032 | E DLL核心函式 | ContourSmoother::findAngularPriorGradient | dll.c L12807 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2033 | E DLL核心函式 | ContourSmoother::getGradientPointers | dll.c L13007 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2034 | E DLL核心函式 | ContourSmoother::getStatePointers | dll.c L13084 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2035 | E DLL核心函式 | ContourSmoother::getSearchDirectionPointers | dll.c L13124 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2036 | E DLL核心函式 | ContourSmoother::ContourSmoother | dll.c L13873 | 一致 | 盤點複核 |  |
| 2037 | E DLL核心函式 | ContourSmoother::~ContourSmoother | dll.c L14031 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2038 | E DLL核心函式 | ContourSmoother::dumpSettings | dll.c L14073 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2039 | E DLL核心函式 | ContourSmoother::initializeConjugateGradientData | dll.c L14082 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2040 | E DLL核心函式 | ContourSmoother::initializeLineSearchData | dll.c L14108 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2041 | E DLL核心函式 | ContourSmoother::restore | dll.c L14128 | 一致 | 盤點複核 |  |
| 2042 | E DLL核心函式 | ContourSmoother::initializeNodePosition | dll.c L14160 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2043 | E DLL核心函式 | ContourSmoother::initializeNodePositions | dll.c L14577 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2044 | E DLL核心函式 | ContourSmoother::initialize | dll.c L14716 | 一致 | 盤點複核 |  |
| 2045 | E DLL核心函式 | ContourSmoother::isProbablyPuncturedNodeOld | dll.c L14783 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2046 | E DLL核心函式 | ContourSmoother::punctureCorners | dll.c L14794 | 一致 | 盤點複核 |  |
| 2047 | E DLL核心函式 | ContourSmoother::executeCurrentPhase | dll.c L15640 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2048 | E DLL核心函式 | ContourSmoother::execute | dll.c L15827 | 一致 | 盤點複核 |  |
| 2049 | E DLL核心函式 | ContourSmoother::memoryUsed | dll.c L15912 | 一致 | 盤點複核 |  |
| 2050 | E DLL核心函式 | ContourSmoother::findGradient | dll.c L15918 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2051 | E DLL核心函式 | VectorImage::VectorImage | dll.c L20673 | 一致 | 盤點複核 |  |
| 2052 | E DLL核心函式 | VectorImage::~VectorImage | dll.c L20695 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2053 | E DLL核心函式 | VectorImage::clear | dll.c L20785 | 一致 | 盤點複核 |  |
| 2054 | E DLL核心函式 | VectorImage::findIntersection | dll.c L20864 | 一致 | 盤點複核 |  |
| 2055 | E DLL核心函式 | VectorImage::decrementNodeCounts | dll.c L20919 | 一致 | 盤點複核 |  |
| 2056 | E DLL核心函式 | VectorImage::clearNodeFlags | dll.c L20946 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2057 | E DLL核心函式 | VectorImage::setNodeInversionState | dll.c L20975 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2058 | E DLL核心函式 | VectorImage::isPointOnLineSegment | dll.c L20996 | 一致 | 盤點複核 |  |
| 2059 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSign | dll.c L21037 | 一致 | 盤點複核 |  |
| 2060 | E DLL核心函式 | VectorImage::findIntersectionCrossProductSignOnUnitCircle | dll.c L21178 | 一致 | 盤點複核 |  |
| 2061 | E DLL核心函式 | VectorImage::findRayIntersectionCrossProductSign | dll.c L21285 | 一致 | 盤點複核 |  |
| 2062 | E DLL核心函式 | VectorImage::freeKdTree | dll.c L21350 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2063 | E DLL核心函式 | VectorImage::setNodesSize | dll.c L21371 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2064 | E DLL核心函式 | VectorImage::initializeEdgeNodeCounts | dll.c L21437 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2065 | E DLL核心函式 | VectorImage::clampMarginNodes | dll.c L21457 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2066 | E DLL核心函式 | VectorImage::isIntersection | dll.c L21496 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2067 | E DLL核心函式 | VectorImage::memoryUsed | dll.c L21541 | 一致 | 盤點複核 |  |
| 2068 | E DLL核心函式 | VectorImage::getNodeIndex | dll.c L23501 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2069 | E DLL核心函式 | VectorImage::buildKdTree | dll.c L23510 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2070 | E DLL核心函式 | VectorImage::getBezierPointDa | dll.c L23732 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2071 | E DLL核心函式 | VectorImage::getStateOffset | dll.c L23979 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2072 | E DLL核心函式 | VectorImage::isBezierWithFreeVariables | dll.c L24020 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2073 | E DLL核心函式 | VectorImage::getStartTangentDaFa | dll.c L24033 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2074 | E DLL核心函式 | VectorImage::getEndTangentDaFa | dll.c L24085 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2075 | E DLL核心函式 | VectorImage::getNode | dll.c L24137 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2076 | E DLL核心函式 | VectorImage::isInsideRegion | dll.c L24150 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2077 | E DLL核心函式 | VectorImage::updateArea | dll.c L24211 | 一致 | 盤點複核 |  |
| 2078 | E DLL核心函式 | VectorImage::clampEdgeNodes | dll.c L24257 | 一致 | 盤點複核 |  |
| 2079 | E DLL核心函式 | VectorImage::getNodeIJ | dll.c L24357 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2080 | E DLL核心函式 | VectorImage::getMovedVector | dll.c L24372 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2081 | E DLL核心函式 | VectorImage::computeInsideNormal | dll.c L24389 | 一致 | 盤點複核 |  |
| 2082 | E DLL核心函式 | VectorImage::initializeMarginNodes | dll.c L24497 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2083 | E DLL核心函式 | VectorImage::setInitialNodePositionAndType | dll.c L24617 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2084 | E DLL核心函式 | VectorImage::resetNodePositionsAndFlags | dll.c L24656 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2085 | E DLL核心函式 | VectorImage::computeBaseSignOffset | dll.c L24769 | 一致 | 盤點複核 |  |
| 2086 | E DLL核心函式 | VectorImage::updateBaseSignOffset | dll.c L24969 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2087 | E DLL核心函式 | VectorImage::flagInversionNodesForRegion | dll.c L24988 | 一致 | 盤點複核 |  |
| 2088 | E DLL核心函式 | VectorImage::flagInversionNodes | dll.c L25392 | 一致 | 盤點複核 |  |
| 2089 | E DLL核心函式 | VectorImage::buildIricNeighbors | dll.c L25436 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2090 | E DLL核心函式 | VectorImage::findNodeAt | dll.c L25746 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2091 | E DLL核心函式 | VectorImage::exportVectorImage | dll.c L25921 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2092 | E DLL核心函式 | VectorImage::importVectorImage | dll.c L26460 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2093 | E DLL核心函式 | VectorImage::countIntersections | dll.c L29992 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2094 | E DLL核心函式 | VectorImage::outputErrorStats | dll.c L30440 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2095 | E DLL核心函式 | GenerativeModel::ffCheck | dll.c L38348 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2096 | E DLL核心函式 | GenerativeModel::ffMark | dll.c L38515 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2097 | E DLL核心函式 | GenerativeModel::~GenerativeModel | dll.c L38592 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2098 | E DLL核心函式 | GenerativeModel::dump_crumb_header | dll.c L38655 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2099 | E DLL核心函式 | GenerativeModel::dump_crumb | dll.c L38686 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2100 | E DLL核心函式 | GenerativeModel::startNewRegion | dll.c L38904 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2101 | E DLL核心函式 | GenerativeModel::cleanOutSingleCrumbRegions | dll.c L38919 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2102 | E DLL核心函式 | GenerativeModel::cleanOutTwoCrumbRegions | dll.c L38956 | 一致 | 盤點複核 |  |
| 2103 | E DLL核心函式 | GenerativeModel::regionToIsland | dll.c L39084 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2104 | E DLL核心函式 | GenerativeModel::dump_islands | dll.c L39116 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2105 | E DLL核心函式 | GenerativeModel::computePartialGradients | dll.c L39253 | 一致 | 盤點複核 |  |
| 2106 | E DLL核心函式 | GenerativeModel::checkFlaggedRegionsForInversions | dll.c L39291 | 一致 | 盤點複核 |  |
| 2107 | E DLL核心函式 | GenerativeModel::debugClosePixel | dll.c L39349 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2108 | E DLL核心函式 | GenerativeModel::clearErrorStats | dll.c L39543 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2109 | E DLL核心函式 | GenerativeModel::outputErrorStats | dll.c L39549 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2110 | E DLL核心函式 | GenerativeModel::memoryUsed | dll.c L39653 | 一致 | 盤點複核 |  |
| 2111 | E DLL核心函式 | GenerativeModel::setup | dll.c L39766 | 一致 | 盤點複核 |  |
| 2112 | E DLL核心函式 | GenerativeModel::dropBreadCrumb | dll.c L40084 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2113 | E DLL核心函式 | GenerativeModel::dropBreadCrumbs | dll.c L40215 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2114 | E DLL核心函式 | GenerativeModel::insertCornerNode | dll.c L40952 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2115 | E DLL核心函式 | GenerativeModel::insertCornerNodes | dll.c L40987 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2116 | E DLL核心函式 | GenerativeModel::checkInsertCornerNodes | dll.c L41081 | 一致 | 盤點複核 |  |
| 2117 | E DLL核心函式 | GenerativeModel::checkCloseRegion | dll.c L41161 | 一致 | 盤點複核 |  |
| 2118 | E DLL核心函式 | GenerativeModel::closePixel | dll.c L41236 | 一致 | 盤點複核 |  |
| 2119 | E DLL核心函式 | GenerativeModel::dump_to_disk | dll.c L41649 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2120 | E DLL核心函式 | GenerativeModel::GenerativeModel | dll.c L42274 | 一致 | 盤點複核 |  |
| 2121 | E DLL核心函式 | GenerativeModel::regionIdAtPoint | dll.c L42310 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2122 | E DLL核心函式 | GenerativeModel::findPixelRegion | dll.c L42480 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2123 | E DLL核心函式 | GenerativeModel::flagRegionForInversionCheck | dll.c L42515 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2124 | E DLL核心函式 | GenerativeModel::findPixelGradient | dll.c L43524 | 一致 | 盤點複核 |  |
| 2125 | E DLL核心函式 | GenerativeModel::findGradient | dll.c L44353 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2126 | E DLL核心函式 | GenerativeModel::findPotential | dll.c L44429 | 一致 | 盤點複核 |  |
| 2127 | E DLL核心函式 | GenerativeModel::render | dll.c L45026 | 一致 | 盤點複核 |  |
| 2128 | E DLL核心函式 | Optimizer::Optimizer | dll.c L45235 | 一致 | 盤點複核 |  |
| 2129 | E DLL核心函式 | Optimizer::deleteAll | dll.c L45260 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2130 | E DLL核心函式 | Optimizer::~Optimizer | dll.c L45286 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2131 | E DLL核心函式 | Optimizer::setup | dll.c L45296 | 一致 | 盤點複核 |  |
| 2132 | E DLL核心函式 | Optimizer::printStateVector | dll.c L45429 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2133 | E DLL核心函式 | Optimizer::findPotential | dll.c L45491 | 一致 | 盤點複核 |  |
| 2134 | E DLL核心函式 | Optimizer::doFiniteDifference | dll.c L45497 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2135 | E DLL核心函式 | Optimizer::findGradient | dll.c L45618 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2136 | E DLL核心函式 | Optimizer::move | dll.c L45643 | 一致 | 盤點複核 |  |
| 2137 | E DLL核心函式 | Optimizer::storeState | dll.c L45711 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2138 | E DLL核心函式 | Optimizer::recallState | dll.c L45738 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2139 | E DLL核心函式 | Optimizer::resetBestYet | dll.c L45779 | 一致 | 盤點複核 |  |
| 2140 | E DLL核心函式 | Optimizer::knockOutCheck | dll.c L45789 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2141 | E DLL核心函式 | Optimizer::doQuadraticLineSearch | dll.c L45859 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2142 | E DLL核心函式 | Optimizer::doThoroughLineSearch | dll.c L46088 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2143 | E DLL核心函式 | Optimizer::doSecantLineSearch | dll.c L46094 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2144 | E DLL核心函式 | Optimizer::doBlindLineSearch | dll.c L46100 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2145 | E DLL核心函式 | Optimizer::doLineSearch | dll.c L46225 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2146 | E DLL核心函式 | Optimizer::forceCGReset | dll.c L46473 | 一致 | 盤點複核 |  |
| 2147 | E DLL核心函式 | Optimizer::initializeRun | dll.c L46511 | 一致 | 盤點複核 |  |
| 2148 | E DLL核心函式 | Optimizer::memoryUsed | dll.c L46532 | 一致 | 盤點複核 |  |
| 2149 | E DLL核心函式 | Optimizer::doBasicCG | dll.c L46550 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2150 | E DLL核心函式 | Optimizer::doCG | dll.c L47073 | 一致 | 盤點複核 |  |
| 2151 | E DLL核心函式 | Optimizer::compareGradients | dll.c L47133 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2152 | E DLL核心函式 | PaletteFinder::~PaletteFinder | dll.c L48393 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2153 | E DLL核心函式 | PaletteFinder::initializeDimensions | dll.c L48502 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2154 | E DLL核心函式 | PaletteFinder::clear | dll.c L48519 | 一致 | 盤點複核 |  |
| 2155 | E DLL核心函式 | PaletteFinder::getPalette | dll.c L48525 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2156 | E DLL核心函式 | PaletteFinder::setPalette | dll.c L48566 | 一致 | 盤點複核 |  |
| 2157 | E DLL核心函式 | PaletteFinder::computePixelCost | dll.c L48612 | 一致 | 盤點複核 |  |
| 2158 | E DLL核心函式 | PaletteFinder::computeCost | dll.c L48834 | 一致 | 盤點複核 |  |
| 2159 | E DLL核心函式 | PaletteFinder::randomizeColor | dll.c L48908 | 一致 | 盤點複核 |  |
| 2160 | E DLL核心函式 | PaletteFinder::initializeK | dll.c L48925 | 一致 | 盤點複核 |  |
| 2161 | E DLL核心函式 | PaletteFinder::assignK | dll.c L49027 | 一致 | 盤點複核 |  |
| 2162 | E DLL核心函式 | PaletteFinder::executeSingleAssignK | dll.c L49337 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2163 | E DLL核心函式 | PaletteFinder::computeWeightedMeanColors | dll.c L49362 | 一致 | 盤點複核 |  |
| 2164 | E DLL核心函式 | PaletteFinder::computeMeanColors | dll.c L49702 | 一致 | 盤點複核 |  |
| 2165 | E DLL核心函式 | PaletteFinder::doKMeans | dll.c L50065 | 一致 | 盤點複核 |  |
| 2166 | E DLL核心函式 | PaletteFinder::memoryUsed | dll.c L50293 | 一致 | 盤點複核 |  |
| 2167 | E DLL核心函式 | PaletteFinder::writePaletteWithScoreStringList | dll.c L50578 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2168 | E DLL核心函式 | PaletteFinder::PaletteFinder | dll.c L50828 | 一致 | 盤點複核 |  |
| 2169 | E DLL核心函式 | PaletteFinder::doHistogram | dll.c L52845 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2170 | E DLL核心函式 | PaletteFinder::findPalette | dll.c L52970 | 一致 | 盤點複核 |  |
| 2171 | E DLL核心函式 | PaletteFinder::findPalettes | dll.c L53094 | 一致 | 盤點複核 |  |
| 2172 | E DLL核心函式 | PaletteFinder::checkInitialize | dll.c L53254 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2173 | E DLL核心函式 | PixelSegmenter::PixelSegmenter | dll.c L61559 | 一致 | 盤點複核 |  |
| 2174 | E DLL核心函式 | PixelSegmenter::computeAffinityCost | dll.c L61576 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2175 | E DLL核心函式 | PixelSegmenter::affinityLoop | dll.c L61795 | 一致 | 盤點複核 |  |
| 2176 | E DLL核心函式 | PixelSegmenter::preSegmentation | dll.c L62204 | 一致 | 盤點複核 |  |
| 2177 | E DLL核心函式 | PixelSegmenter::initialize | dll.c L62257 | 一致 | 盤點複核 |  |
| 2178 | E DLL核心函式 | PixelSegmenter::stepLambda | dll.c L62286 | 一致 | 盤點複核 |  |
| 2179 | E DLL核心函式 | PixelSegmenter::considerRenumberingSegments | dll.c L62292 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2180 | E DLL核心函式 | PixelSegmenter::computeMergeMetric | dll.c L62319 | 一致 | 盤點複核 |  |
| 2181 | E DLL核心函式 | PixelSegmenter::swapPixel | dll.c L62402 | 一致 | 盤點複核 |  |
| 2182 | E DLL核心函式 | PixelSegmenter::mergeSegments | dll.c L62502 | 一致 | 盤點複核 |  |
| 2183 | E DLL核心函式 | PixelSegmenter::considerMergeAndSwap | dll.c L62531 | 一致 | 盤點複核 |  |
| 2184 | E DLL核心函式 | PixelSegmenter::mergeAndSwapLoop | dll.c L62713 | 一致 | 盤點複核 |  |
| 2185 | E DLL核心函式 | PixelSegmenter::overSegmentation | dll.c L62955 | 一致 | 盤點複核 |  |
| 2186 | E DLL核心函式 | PixelSegmenter::enforceMinNumPixels | dll.c L63094 | 一致 | 盤點複核 |  |
| 2187 | E DLL核心函式 | PixelSegmenter::memoryUsed | dll.c L63122 | 一致 | 盤點複核 |  |
| 2188 | E DLL核心函式 | PixelSegmenter::clusterColorsAndGeneratePalette | dll.c L63128 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2189 | E DLL核心函式 | Segmenter::Segmenter | dll.c L77202 | 一致 | 盤點複核 |  |
| 2190 | E DLL核心函式 | Segmenter::~Segmenter | dll.c L77228 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2191 | E DLL核心函式 | Segmenter::buildRegions | dll.c L77243 | 一致 | 盤點複核 |  |
| 2192 | E DLL核心函式 | Segmenter::restore | dll.c L77465 | 一致 | 盤點複核 |  |
| 2193 | E DLL核心函式 | Segmenter::execute | dll.c L77483 | 一致 | 盤點複核 |  |
| 2194 | E DLL核心函式 | SubPixelSegmenter::SubPixelSegmenter | dll.c L78513 | 一致 | 盤點複核 |  |
| 2195 | E DLL核心函式 | SubPixelSegmenter::~SubPixelSegmenter | dll.c L78539 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2196 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPaletteLoop | dll.c L78567 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2197 | E DLL核心函式 | SubPixelSegmenter::snapColorsToPalette | dll.c L78765 | 一致 | 盤點複核 |  |
| 2198 | E DLL核心函式 | SubPixelSegmenter::initialize | dll.c L78779 | 一致 | 盤點複核 |  |
| 2199 | E DLL核心函式 | SubPixelSegmenter::finalize | dll.c L78805 | 一致 | 盤點複核 |  |
| 2200 | E DLL核心函式 | SubPixelSegmenter::mergeLoop | dll.c L78878 | 一致 | 盤點複核 |  |
| 2201 | E DLL核心函式 | SubPixelSegmenter::considerMerge | dll.c L79289 | 一致 | 盤點複核 |  |
| 2202 | E DLL核心函式 | SubPixelSegmenter::computeColorAngle | dll.c L79315 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2203 | E DLL核心函式 | SubPixelSegmenter::memoryUsed | dll.c L79321 | 一致 | 盤點複核 |  |
| 2204 | E DLL核心函式 | SubPixelSegmenter::clusterColors | dll.c L79327 | 一致 | 盤點複核 |  |
| 2205 | E DLL核心函式 | SubPixelSegmenter::exportFeatureFile | dll.c L79678 | 一致 | 盤點複核 |  |
| 2206 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeBeaches | dll.c L80143 | 一致 | 盤點複核 |  |
| 2207 | E DLL核心函式 | SubPixelSegmenter::execute | dll.c L80616 | 一致 | 盤點複核 |  |
| 2208 | E DLL核心函式 | SubPixelSegmenter::splitAndMergeFlaggedSegmentsFromBlurryImage | dll.c L80925 | 證據不足 | 已知未修 | 無同名函式(內嵌/未實作) |
| 2209 | E DLL核心函式 | SubPixelSegmenter::updateAllFeatureVectors | dll.c L82281 | 一致 | 盤點複核 |  |
| 2210 | E DLL核心函式 | SubPixelSegmenter::flagShadowSegments | dll.c L84051 | 一致 | 盤點複核 |  |
