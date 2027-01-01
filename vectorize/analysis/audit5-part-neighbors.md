# 第五輪證據深挖：neighbors4 表序逐處判定

範圍：只查證據，未改 `src/`。對象為 `src/engine.cpp` 全部方向陣列定義處
（grep `dx[4]/dy[4]/dx8/dy8`：dx[4] 共 7 處、dx8 共 3 處，合計 10 處；
audit4 稱「8 處 dx[4]」與現行檔案不符，應為 7 處）。
原版證據來自 `engine_project.dll.c`（下稱 dll.c）。

## 結論先行

1. **只有一處應改，且是實質 bug，不是 tie-breaking 級差異**：
   `engine.cpp:786`（`segmentPixels` over-segmentation）。
   該陣列同時供 `mergeAndSwapLoop` mode0/2 取「前二方向」，
   註解寫「neighbors4 前二（右/下）」，但陣列序為右、左、下、上，
   前二實際是**右、左**。結果：mode0 全部 `segIterations` 輪與
   mode2（enforceMin）**永遠不查垂直鄰接**（上下段永不 merge/swap），
   水平鄰接則被查兩次（左右各一次、survivor 互換）。
   非 logo preset 無 mode1（neighbors8）補救；logo preset 也只有
   mode1 一遍部分補救。修法一行：改為原版 neighbors4 序
   `dx={1,0,-1,0}, dy={0,1,0,-1}`，前二即右、下。
2. **其餘 6 處 dx[4] 不改**：其中 2 處（76、2608）原版根本不用
   neighbors4 表，而是手寫展開的自訂序，且與我方現行序**完全一致**，
   盲改成 neighbors4 反而偏離原版；另 4 處（628、972、1822、2668）
   為 flood fill 連通元件或 any-match 布林判定，方向序對結果
   數學上不變（僅浮點累加捨入級差異，見各列）。
3. **3 處 dx8 全對，不改**：與原版 neighbors8 序逐項一致，
   且用途（中心先、去重、上限 9 / mode1 全序）與原版
   `WeightsFinder::updateNeighbors`、`mergeAndSwapLoop` mode1 對應。
4. 因此 audit4「neighbors4 表序統一（8 處逐處未坐實，盲改影響
   tie-breaking）」可結案：**不是統一表序問題**。原版各處本就混用
   neighbors4 全序／前二／neighbors8／手寫自訂序；我方只需修 786 一處。

## 原版鄰居表證據（dll.c）

`Preprocessor::updateNeighborOffsets`（dll.c:64254）執行期填表，
`.bss` 佈局（位址尾碼）：

| 表 | 位址 | 內容（i=x 偏移, j=y 偏移） |
|---|---|---|
| neighbors24_j / _i | 6060 / 60C0 | 24 鄰居（preset `use_connected_24_iteration` 全 0，休眠） |
| neighbors8_j / _i | 6120 / 6140 | (1,0),(0,1),(-1,0),(0,-1),(-1,1),(1,-1),(-1,-1),(1,1) |
| neighbors8_k | 6160 | neighbors8 的 flat offset（i + j·W，迴圈計算 dll.c:64353） |
| neighbors4_j / _i | 6180 / 6190 | **(1,0),(0,1),(-1,0),(0,-1)（右、下、左、上）** |
| neighbors4_k | 61A0 | flat offset {1, W, -1, -W}（dll.c:64317-64320 逐項賦值，與上序互證） |

neighbors4_i 與 neighbors8_i 共用同一組 xmm 常數（si128，dll.c:64306/64312），
即 neighbors4 恰為 neighbors8 前四項。

原版消費者盤點（grep `neighbors` 全檔，逐函式歸屬）：

| 用法 | 函式（dll.c 行） | 序 |
|---|---|---|
| neighbors4 **前二**（終止條件 `&neighbors4_i[2]`） | `PixelSegmenter::mergeAndSwapLoop` mode0（62896-62932）、mode2（62839-62869） | 右、下 |
| neighbors8 **全序**（終止 `&neighbors8_k`） | 同上 mode1（62777-62814） | 8 全序 |
| neighbors4 全序（i/j 指標同步走至 `&neighbors4_k`） | `PixelMap::radialFloodFill`（23043）、`floodFillKeepList`（23314）、`isBoundary4`（23113，索引式） | 右、下、左、上 |
| neighbors4_k flat 全序 | `PixelMap::isNeighbor4`（22634）、`isRawNeighbor4`（22685）：any-match 布林 | 右、下、左、上 |
| neighbors4_k flat 分解使用 | `PixelMap::floodFill`（29320）：scanline 填色，左掃（-1）/右掃（+1）成 run，上下 seed（∓W）各推一次入 deque | 非表序迭代 |
| neighbors4 全序（索引） | `PixelSegmenter::computeAffinityCost`（61725）、`affinityLoop`（62077）：affinityLoop 無呼叫者（engine.cpp:554 已註記不實作） | 右、下、左、上 |
| neighbors8/24 全序、中心先、去重、上限 9 | `WeightsFinder::updateNeighbors`（94424）：中心 id 先入列，再依表序收集異 id，`v18>8` 即回傳（最多 9） | 8（或 24）全序 |
| neighbors8/24 全序 | `PixelMap::isBoundary8`（22722）、`isInterior`（23157/23172，24 或 8）、`SubPixelSegmentation::rebuildSubPixelSegments`（73577/73598，`v117 = use24?24:8`） | 8（或 24）全序 |
| **不用表、手寫展開自訂序** | `EdgeImage::update`（27484）：上、下、左、右（鏡射邊界）逐項累加；`SignalImage::initialize`（28064）：右、左、下、上（鏡射）逐項累加 s1 與鄰居平均 | 自訂序 |
| 不用表 | `BoundaryMask::update8`（27097）：2x2 異質塊標記＋dilation，非方向表迭代 | — |

## 逐處判定表（engine.cpp 現行行號）

| 行 | 我方序 | 用途 | 原版對應與證據 | 改序影響 | 判定 |
|---|---|---|---|---|---|
| 76 | 上、下、左、右 | `computeEdgeImage` 四鄰居色差平方和累加 | `EdgeImage::update`（dll.c:27484）手寫展開：上（y-1 鏡射，27620 附近）、下（`y+2*(H-1>y)-1`）、左（`x+(x?-1:1)`，27692）、右（`x+2*(W-1>x)-1`，27739），float 逐項累加。**與我方序完全一致**，原版不用 neighbors4 | 改 neighbors4 序只動 double 累加捨入，且偏離原版累加序 | **不改** |
| 390-391 | dx8 全序 | PaletteFinder AA computeCost：中心 label 先、8 鄰居去重、上限 9 收集候選色做 QP | `WeightsFinder::updateNeighbors`（dll.c:94424）中心先＋neighbors8 序去重＋上限 9；`PaletteFinder::computeCost` 經 `computePixelF` 呼叫（95520）。序與協定皆一致 | 候選序影響 QP active-set tie-breaking 與 w[0]（中心權重）身分；現行正確 | **不改** |
| 628 | 右、左、下、上 | `quadTreeSegments` renumber：同 leaf id 連通元件 flood（DFS stack）賦緊湊 id | 原版 renumber 走 `PixelSegmentation::renumber`→`PixelMap::floodFill`（dll.c:70517 呼叫；floodFill 本體 29320 為 scanline，非表序 DFS） | 元件集合與「掃描序首像素決定新 id」皆與方向序無關；輸出逐像素相同。改序也不會變成原版 scanline | **不改**（無影響） |
| 786 | 右、左、下、上 | `segmentPixels`：(a) `renumberStats` flood（850 行用）；(b) `mergeAndSwapLoop` mode0/2 取前二方向（899-901 行，註解自稱右/下） | `PixelSegmenter::mergeAndSwapLoop`（dll.c:62712）：mode0/2 終止條件 `&neighbors4_i[2]`＝neighbors4 前二＝**右、下**；mode1 neighbors8 全序 | (b) 現行前二＝右、左：**垂直鄰接永不 consider**（上下段不 merge/swap、enforceMin 不合併上下小段），水平鄰接查兩次。屬結果級錯誤，非 tie-breaking。(a) flood 改序僅統計累加捨入級 | **應改**：`dx={1,0,-1,0}, dy={0,1,0,-1}`（一行，同時修正 (b)、(a) 無害） |
| 787-788 | dx8 全序 | `mergeAndSwapLoop` mode1（diag 路徑）8 方向 consider | 同上 mode1 neighbors8 全序（dll.c:62777-62814） | 方向序即 consider 順序，影響 merge/swap 先後與 survivor；現行正確 | **不改** |
| 972 | 右、左、下、上 | `subPixelMerge` 連通元件 flood（994 行），members 供 interior 統計與 boundary 收集 | 原版段身分來自 PixelMap id，`SubPixelSegmentation::rebuildSubPixelSegments`（dll.c:73346）以 neighbors8/24 查邊界鄰段，不以 label flood 重建元件；我方 flood 為架構重建 | 元件集合/id（掃描種子）不變；members 順序影響 interior 統計 double 累加捨入、boundarySet 排序前序（已 sort）、neighKey 取最小索引（序無關） | **不改**（僅捨入級） |
| 974-975 | dx8 全序 | `subPixelMerge`：interior 判定（1004）、boundary/鄰居 label 收集（1055）、boundary cost 候選 ids（1092，中心先去重上限 9） | interior/boundary 對應 `isInterior`/rebuild 的 neighbors8 全序；ids 收集對應 `updateNeighbors` 協定。interior 為 any-diff、neighKey 取最小像素索引，序不敏感；ids 序敏感且現行正確 | 現行與原版一致 | **不改** |
| 1822 | 右、左、下、上 | `smoothAllChains` air region 連通元件 flood，只計 pixelCount 與 label | 原版 region＝segment，target＝原始 segment 像素數，連通定義屬上游（audit2-partB #127 已判定一致）；無對應方向表消費者 | 計數與 id（掃描種子）皆序不變 | **不改**（無影響） |
| 2608 | 右、左、下、上 | `classifyImageEx` f0/f1：s1 四鄰居色差和、avg 鄰居平均（q*0.25 累加） | `SignalImage::initialize`（dll.c:28064）手寫展開：右（x+j，j 為右鏡射偏移，28220）、左（x+v11，左鏡射，28237）、下（v87=y 下鏡射，28264）、上（v88=y 上鏡射，28278）；s1 與平均（`((右+左)+下)+上)*0.25`，28328）同序。**與我方序完全一致**，原版不用 neighbors4 | 改序僅 double 累加捨入且偏離原版。註：我方邊界 clamp vs 原版鏡射是既有已知差異（audit3-partC #109），與表序無關 | **不改** |
| 2668 | 右、左、下、上 | `classifyImageEx` f5-f8 boundary 判定：任一鄰居 seg 不同即 boundary | 原版邊界來自 `BoundaryMask::update8(2)`（`classifyParameters` dll.c:57709 呼叫），非 4 鄰居 label 差；我方為已知近似（audit2-partC #111、audit-core-params） | any-match 布林，序完全不影響；真修正是換 BoundaryMask 機制，不在本主題 | **不改**（改序無效） |

## 786 深挖：影響範圍與修法

- 現行行為：`mergeAndSwapLoop(0)` 每像素查右、左鄰居。
  水平相鄰段對 (A|B) 在 A 的像素查右、B 的像素查左各 consider 一次
  （survivor 分別為 A、B，swap 試探方向亦互換）；垂直相鄰段對
  上下永遠不 consider。`mergeAndSwapLoop(2)`（enforceMin）同理：
  上下相鄰的小段不會被強制合併。
- 補救路徑有限：`useOverSegDiagExtr`（僅 logo preset=1）時 mode1
  neighbors8 一遍會查到垂直鄰接，但只有一遍、且在 mode0 全部輪次之後，
  lambda 已達 final，merge 判定條件與逐輪演化不同；logo_aa/photo
  preset（diag=0）完全無補救。`renumberStats` 只合併同 id 連通，
  不跨段；後續 snap 以段 mean 吸附 palette 可能掩蓋部分過分割，
  但段統計本身（mean/n）已被垂直未合併扭曲。
- 修法：786 行改 `dx={1,0,-1,0}, dy={0,1,0,-1}`。同一陣列供
  `renumberStats` flood 使用，改序對其僅捨入級影響（見表）。
  註解 770-771、901 行「右/下」敘述改後即與程式一致，無需改註解。
- 預期影響：segment 結果實質改變（垂直 merge/swap 開始發生），
  Samples 節點/顏色數應重新量測對照官方；建議加合成測試：
  上下兩色水平條紋圖，mode0 應能跨水平邊界合併同色段
  （修前垂直鄰接零 consider 可直接斷言）。
- 本輪依任務未改 src；此為唯一建議修正。

## flood 類順序不變性說明（628 / 972 / 1822 / 786a）

四處皆「y/x 掃描找未標記種子 → 賦新 id → stack DFS 擴散同值像素」。
連通元件集合由 4-連通定義唯一決定，種子順序由掃描序決定，
故 id 指派與元件劃分與方向序無關。差異僅在 visit 順序：
628/1822 不累積浮點（只寫 id / 計數），輸出逐位相同；
972 members 順序與 786a 統計累加順序影響 double 加法捨入
（相對誤差 ~1e-16 量級，不構成 tie-breaking 來源；
原版 floodFill 為 scanline、統計另行掃描累加，改表序也無法對齊）。

## 附錄：非陣列的方向序（grep 擴查）

- `medianFilter` 188 行 3x3 巢狀迴圈（dy,dx 各 -1..1）：
  中位數值與收集序無關；原版 `filter_type`/`reduce_noise_order`
  消費者未坐實（audit2-partA C 段全查不到），維持現狀，判定查不到。
- `histogramPeaks` 4D 鄰居迴圈：peak 為「無鄰居嚴格大於」布林，
  序不影響。
- `buildChains` 邊界追蹤、diagonalExtrusions 2x2 掃描：
  非方向表機制，不在本主題；未發現其他 dx/dy 陣列定義。

## 對 audit4 的更正

- 「引擎 8 處 dx[4]」→ 現行 7 處 dx[4]＋3 處 dx8。
- 「表序錯誤，逐處對應未坐實」→ 逐處坐實後：真正錯誤僅 786 一處
  且為前二取向錯誤（右/左 vs 右/下）；76、2608 與原版自訂展開序
  一致；其餘順序不變量。**不應做全域表序統一**，只修 786。
