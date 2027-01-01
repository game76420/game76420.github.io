# SuperPixelSegmenter 啟用條件與規格深挖

來源：`engine_project.dll.c`（偽C，行號 Lxxxx）、`engine_project.dll`（objdump 反組譯，ImageBase 0x36c950000，偽C marker 地址即 VA）、`presets.md` / `presets_raw.json`、`core-gap-inventory.md`、`algorithm-evidence.md`、`blackbox-evidence.md`、`residual-seg-palette.md`。
本文件只萃取規格（公式、條件、流程），不含原版程式碼。每項標【確定】/【推定】/【查不到】。

## 0. 結論摘要

- 【確定】SuperPixel 路徑在 DLL 內部**沒有任何呼叫者**：`SuperPixelSegmenter::execute`（VA 0x36c9b4450）、`spawnLoop`（0x36c9b44e0）、`computeSpawnMetric`（0x36c9b44c0）、`debugComputeTotalDeltaCost`（0x36c9b33a0）在全 `.text` 反組譯中直接 call/jmp/lea 引用數皆為 0，偽C 中亦只有宣告與定義。證明方法見 §1.4。
- 【確定】因此不存在 image_type / 尺寸 / preset 旗標啟用條件：管線分派者 `Segmenter::execute` 的全部 4 條分支都不碰 SuperPixelSegmenter 子物件（Segmenter+304）。10 組 preset 的 SuperPixel 參數全相同，也無啟用旗標。
- 【確定】但它不是被連結器刪除的死碼：全部方法都在 DLL 匯出表（`_ZN19SuperPixelSegmenter7executeEv` 等，匯出序號 599–614），且 `CoreEngine::getSegmentation` 會在 SuperPixel 初始化旗標為真時把下游分割來源切換成 SuperPixelSegmentation。即設計上預留給外部（exe 端）直接呼叫；exe 是否真的呼叫【查不到】（不在本次來源範圍；既有 architecture.md 記錄 exe 只 import VmController 等 60 符號，未提 SuperPixel，屬旁證）。
- 【確定】對我方實作的含義：主流程不實作 SuperPixel 不影響與原版 GUI 管線的等價性；若要補齊，規格如下（§2），且須注意 execute 本身不含 spawnLoop、無輸出 flatten 步驟。

## 1. 呼叫端與啟用條件

### 1.1 物件佈局【確定】

- `CoreEngine` 建構子（L34303–34382，VA 0x36c9785e0）依序建子物件：PixelSegmentation@+408、SubPixelSegmentation@+496、**SuperPixelSegmentation@+640**（大小 256，繼承 SuperPixels）、Shared/Configuration@+896、PaletteFinder@+2608、**Segmenter@+3400**。
- `Segmenter` 建構子（L77200–77224，VA 0x36c9aa8c0）：Segmenter+0 為 int 旗標（`use_over_seg_diag_extr`，見 residual-seg-palette.md:33），子物件 **PixelSegmenter@+8、SubPixelSegmenter@+120、SuperPixelSegmenter@+304**；+456 起為指標表（+456→Shared@Core+896、+464→PixelMap@Core+248、+480→PaletteFinder、+488→PixelSegmentation、+496→SubPixelSegmentation、+504→SuperPixelSegmentation、+512→Palette）。
- `SuperPixelSegmenter` 建構子（L84434–84459，VA 0x36c9b2990）：物件+4 float `lambda_f` 預設 0.01（位元 0x3c23d70a，與 +8 的 `use_connected_24_iteration`=0 一起以 64-bit 寫入）；指標 +16→Core+8（image）、+24→PixelMap、+32→SuperPixelSegmentation、+40→FlowField@Core+312、+48→Core+384、+56→Palette、+64→Core+360；+80 起為已處理 segment 對的 std::map（mergeLoop 去重用）、+128 起為已釋放 segment id 的 list、+144 計數。
- 參數註冊（`CoreEngine::registerParameters` L32877–32886）：`SuperPixelSegmenter::lambda_f`→Core+3708（即物件+4，float）、`use_connected_24_iteration`→Core+3712（物件+8，int）；`SuperPixels::self_weight_eps/penalty_low/penalty_high`→Core+736/740/744（SuperPixelSegmentation 物件+96/100/104，float，建構預設 0.1/0.01/1.0，L68303、L68309）。

### 1.2 管線分派：Segmenter::execute 全部四分支【確定】

`Segmenter::execute(bool,bool,bool)`（L77482–77898，VA 0x36c9aae70；簽名由匯出符號 `_ZN9Segmenter7executeEbbb` 確認）是唯一分割分派點。先無條件 `PixelSegmenter::initialize`，再依 Shared 物件（Segmenter+456 所指）欄位分派。Shared+4 = `is_anti_aliased`（註冊 L32651→Core+900）、Shared+20 = `image_type_code`（L32663→Core+916）；Shared+0/+8/+12/+16 為未註冊的執行期旗標【語意查不到】，但不影響下述結論：

| 條件 | 路徑 |
|---|---|
| `is_anti_aliased != 0` 且 Shared+0 byte 真 | PixelSegmenter::overSegmentation → SubPixelSegmenter::execute →（Shared+12 真時 snapColorsToPalette/flattenTo/flagShadowSegments/splitAndMergeFlaggedSegmentsFromBlurryImage）→（Shared+8 byte 假時 clusterColors+snap）→ flattenTo → SubPixelSegmenter::finalize |
| `is_anti_aliased != 0` 且 Shared+0 byte 假 | 同上主幹，差異在 clusterColors 上限參數（26/46）與條件組合 |
| `is_anti_aliased == 0` 且 Shared+0 byte 真 | PaletteFinder::executeSingleAssignK → renumber → executeSingleAssignK → performDiagonalExtrusions → assignPaletteIndicesFromMap → updateStatistics（不跑 overSegmentation/SubPixel） |
| `is_anti_aliased == 0`、Shared+0 假、`use_over_seg_diag_extr != 0` | overSegmentation(對角擠出版) → clusterColorsAndGeneratePalette → updateStatistics |
| 其餘 | overSegmentation → generatePaletteFromSegments |

收尾無條件：`enforceMinNumPixels`、（旗標時 exportSegmentation / buildRegions / PixelSegmentation::finalize）。
**全函式從未引用 Segmenter+304（SuperPixelSegmenter）或 +504（SuperPixelSegmentation 指標）**——偽C 逐行核對 L77562–77898 確認。

`Segmenter::execute` 的 DLL 內呼叫者僅 3 處（反組譯 call 目標 0x36c9aae70 共 3 條）：`VmController::segmentImage`（L92003，主流程）、`CoreEngine::classifyImage`（L30679，分類前先分割，Shared+0 先清 0）、`SegmentationTrainer::findPotential`（L76772，訓練工具）。三者皆不另行呼叫 SuperPixel。

### 1.3 preset 差異【確定】

10 組 preset（logo/logo_aa/photo × 低/中/高 + classify）中 SuperPixel 相關參數**全部相同、無啟用旗標**（presets.md:31–38；presets_raw.json 中每個 SuperPixel* 參數恰出現 10 次）：

| 參數 | 全部 preset 值 |
|---|---|
| SuperPixelSegmenter::lambda_f | 0.01 |
| SuperPixelSegmenter::use_connected_24_iteration | 0 |
| SuperPixels::self_weight_eps | 0.1 |
| SuperPixels::self_weight_penalty_low | 0.01 |
| SuperPixels::self_weight_penalty_high | 1 |

即 preset 只調 Segmenter/SubPixelSegmenter/ContourSmoother/BezierFitter 參數，SuperPixel 參數是常數陪跑——與「路徑未啟用」一致。尺寸條件【確定不存在】：execute/initialize 內無任何寬高門檻判斷（只有陣列邊界 assert）。

### 1.4 無呼叫者的證明方法【確定】

1. 偽C 全文搜尋 `SuperPixelSegmenter::`：除宣告（L642–655）、定義（L84434 起）、參數註冊字串（L32872–32886）外，呼叫點僅 Segmenter 建構/解構子（L77212、L77234）與 SuperPixelSegmenter 自身方法互呼（execute→mergeLoop×2/swapLoop、mergeLoop→computeMergeMetric/merge、swapLoop→computeSwapMetric/swap、spawnLoop→computeSwapMetric/spawn、computeSpawnMetric→computeSwapMetric）。
2. objdump 全 `.text` 反組譯（148,914 行、15,617 條 call）搜尋各 SuperPixel 家族函式 VA 的引用：`execute`/`spawnLoop`/`computeSpawnMetric`/`debugComputeTotalDeltaCost`/`cutOutFromOwner`/`countSuperPixelNeighborSegments`/`getPixelSegment`/`getSubPixelSegment`/`SuperPixels::memoryUsed` 等引用數 = 0；其餘引用皆來自家族內部（例 mergeLoop 僅被 execute 兩處 call，0x36c9b4469/0x36c9b449d）。
3. 排除 vtable/函式指標間接呼叫：全 DLL 二進位搜尋 execute 等 VA 的 64-bit 小端指標 = 0 筆；32-bit RVA 僅出現在 .pdata 例外目錄與匯出位址表（execute RVA 出現於檔案偏移 0xaac30、0xb33a4），無 vtable 槽位。
4. 匯出表確認對外可見：SuperPixel（序號 107–110）、SuperPixels（116–134）、SuperPixelSegment::spawn（536）、SuperPixelSegmenter（599–614）、SuperPixelSegmentation（641–648）全部匯出。故結論精確表述為「DLL 內部死路徑、對外匯出的預留 API」，不能斷言 exe 端永不呼叫【exe 端查不到】。

### 1.5 下游銜接點 getSegmentation【確定】

`CoreEngine::getSegmentation`（L32001–32010，VA 0x36c974370）：預設回傳 SubPixelSegmentation（Core+496）；若 byte Core+880（= SuperPixelSegmentation+240，僅由 `SuperPixelSegmentation::initialize` 結尾設 1，L74582）為真，改回傳 SuperPixelSegmentation（Core+640）。此函式在 DLL 內同樣無呼叫者（反組譯僅定義處）、僅匯出。含義：若外部呼叫 SuperPixelSegmenter::execute，後續以 getSegmentation 取分割的階段（推定為 BoundaryTracer/ContourSmoother 的外部驅動）會改吃 SuperPixel 結果；SuperPixelSegmentation 與 SubPixelSegmentation 同介面（皆繼承同型基底、欄位佈局一致，建構子 L68286 與 L67605 幾乎相同，SuperPixel 版多 +224 segment 陣列/+232 計數/+240 旗標/+248 指標）。

## 2. 演算法規格

### 2.1 execute 總流程【確定】

`SuperPixelSegmenter::execute()`（L86225–86285，無參數，匯出符號 `...7executeEv`）固定三段，進度刻度模組 5：

1. `SuperPixelSegmentation::initialize(true)`（§2.2）
2. `mergeLoop()` → triggerProgress(1,5)
3. `swapLoop()` → triggerProgress(2,5)
4. `mergeLoop()` → triggerProgress(3,5)

注意：**不含 spawnLoop**（spawn 只能由外部直接呼叫匯出的 spawnLoop）；無 flatten/export/finalize，結果只留在 SuperPixelSegmentation 物件內（owner 指標與 palette index，§2.5）。各 loop 回傳操作次數但 execute 不檢查、不重跑——每段固定單趟（與 SubPixelSegmenter::execute 多輪跑到無合併不同，§3）。

### 2.2 初始分割：initialize 鏈【確定】

`SuperPixelSegmentation::initialize(bool)`（L74479–74583）→ `SuperPixels::initialize(bool)`（L74229–74461）→ 回來建立 SuperPixelSegment 陣列：

1. WeightsFinder 清空並設為「非 palette index」模式（L74292–74293）。
2. 配置 SuperPixel 陣列：數量 = PixelMap max segment id（PixelMap+44）+ 2（L74294–74302），元素大小 368 bytes。**即一個既有 PixelMap segment = 一個 SuperPixel**，不是 QuadTree 區塊、不是規則格網 SLIC；輸入前提是 PixelMap 已有分割結果（主流程中由 PixelSegmenter::overSegmentation 產生，但 SuperPixel 路徑本身不呼叫它——若外部在未分割時呼叫，輸入為何【查不到】，推定沿用當下 PixelMap 狀態）。末尾多出的元素作 sentinel（其 +268 id 欄位設為 maxId+1，L74373–74375；陣列指標存 SuperPixels+152 供 spawn 暫存，見 §2.6）。
3. 清空兩張 W×H mask（VisitedMask/BoundaryMask 類，L74376–74428）。
4. `SubPixelSegmentation::rebuildSubPixelSegments`（L74430–74444）：以 PixelMap 標籤重建每個 SuperPixel 的像素清單與統計（n、顏色和、平方和、邊界像素等；SuperPixel 與 SubPixelSegment 同佈局，`getPixelSegment`/`getSubPixelSegment` 兩匯出函式實作完全相同、都回傳陣列元素，L116604–116661）。
5. bool 參數真時（execute 傳 true）`assignPaletteColors`（§2.3）；假時跳過（palette index 保持 -1）。
6. `buildSuperPixels`（§2.4）；設 SuperPixels+64 初始化旗標。
7. 回到 SuperPixelSegmentation::initialize：配置 SuperPixelSegment 陣列（24 bytes/個，數量同 SuperPixel 數），逐個填入 {palette index（SuperPixel+28）、id（+268）、owner 指標回指 SuperPixel 陣列元素（存 SuperPixel+360）}（L74515–74551），設 +240 旗標（即 §1.5 的切換開關）。

### 2.3 assignPaletteColors【確定】

L67917–68153：把全部 segment 依統計鍵排序（排序鍵含 +96 與 +8 欄位，比較器細節【查不到】）後，逐段以平均色（顏色和/n，四通道）找 palette 中平方距離最近的顏色（嚴格小於才更新、同距取先出現者；palette 只有 1 色時直接取 0），寫入 palette index（+28）與 colorF（+152）。最後 WeightsFinder 切換為 palette-index 模式並 `updateAllPixelCosts` 重算像素成本快取。

### 2.4 buildSuperPixels：鄰接與幾何【確定大綱 / 細節推定】

L71460–72981（約 1,520 行）：
- 掃全部像素，依 PixelMap 標籤累加每 SuperPixel 的座標和（+336 float x/y），再除以 n 並加 0.5 偏移得質心【確定，L71786–71863；0.5 常數由 .rdata 載入，值推定】。
- 逐 SuperPixel 走訪其像素清單，收集相鄰像素的標籤，依 `PixelMap::isNeighbor4` 分成兩組鄰居 id 清單，排序去重後存入陣列 +272/+280（merge/swap loop 使用的鄰居表）與 +304/+312（另一組）【確定，L71864–71980 起；哪組是 4-鄰居、哪組含對角【推定】+272 組為 loop 實際使用者】。
- 後段（L72160 起）以 8-鄰居表（neighbors8_i/j）逐邊界像素查 PixelMap::idOf 與 `FlowField::getCost`（L72320–72321），累積 affinity 相關統計，並呼叫 WeightsFinder::updateNeighbors【確定有此呼叫集合；逐項統計欄位語意查不到】。FlowField 在此路徑的角色：像素 affinity = 對「鄰居段顏色 id 不同」的 8-鄰居 getCost 平均（blackbox-evidence.md §1.4，computePixelAffinityCost L67633–67744）；getCost = weightByte × affinity_cost_scale（預設 0.0001）或再乘 1/85 的 overload。FlowField 向量場本身由誰在此路徑前 build【查不到】（buildSuperPixels 內未呼叫 FlowField::build；SegmentationTrainer 路徑有呼叫，L76770–76771）。

### 2.5 merge / swap metric 與 lambda_f【確定】

兩 metric 同型：**delta cost =（新狀態 interior + affinity）− 目前 segment cost + lambda_f × deltaNumSegments**，若結果 ≤ 0 再加上 boundary cost 增量（先便宜項剪枝、值得才算 boundary，與 SubPixel 同模式）。lambda_f 在此是**每段懲罰乘數**（乘 segment 數變化量），不是門檻——與 SubPixelSegmenter::lambda_f（門檻）語意不同，見 §3。反組譯坐實：computeMergeMetric 0x36c9b2be8 `cvtss2sd 0x4(%rbx)` 載 lambda_f、0x36c9b2bf6 `mulsd` 乘 deltaNumSegments、0x36c9b2c02 `comisd` 與 0 比較決定是否加 boundary；computeSwapMetric 同型（0x36c9b3fab/0x36c9b3fb4/0x36c9b3fc0）。

- `computeMergeMetric(segA, segB)`（L84574–84669）：若正使用 palette indices 且兩段 palette index 相同，直接回傳 0（不算成本）。否則 delta = interiorCost(A 以 B 為 ref) + affinityCost(A,B) − superPixelSegmentCost(A) + lambda_f × computeDeltaNumSegments(A,B)；≤0 時再加 boundaryCost 增量。interior/affinity/boundary 三項定義在 SuperPixelSegmentation（L68321–68575），其中 interior 與 SubPixel 版同公式（段內像素對 ref 色的 SSE，含 self-weight 懲罰的 pixel cost 在 boundary 項；residual-seg-palette.md:291 證明 ref=-1 時以暫設 palette index 覆寫有效色）。
- `computeSwapMetric(superPixel, 目標)`（L85843–85962）：若使用 palette indices 且目標 palette index 與自身相同，assert 中止（錯誤訊息明言不可 swap 同色，L85895，源檔 superpixelsegmenter.cpp:311）。delta = interiorCost（以目標 palette index 為 ref）+ affinityCost − segmentCost（目前）+ lambda_f × deltaNumSegments；≤0 時加 boundaryCost 增量（先 VisitedMask::start）。
- `computeSpawnMetric(superPixel, paletteIndex)`（L86298–86315）：把 sentinel 元素（SuperPixels+152）的 palette index 設為候選值，轉呼叫 computeSwapMetric——即 spawn 評估 = 「把該 SuperPixel 改屬一個尚不存在的新段（指定顏色）」的 swap delta。

### 2.6 三個 loop 的接受條件與停止條件【確定】

三者皆**單趟掃描、逐個貪婪立即執行**（非全域優先佇列、非迭代到收斂），掃完即停，結尾 triggerCallback（取消檢查）並回傳執行次數：

- `mergeLoop()`（L84680–85154）：依序掃每個 SuperPixel，看其鄰居表（+272/+280）；跳過同 owner segment 者；以 (segmentIdA | segmentIdB<<16) 為鍵的 map 去重已評估的段對（同一對不重算，L84890–85083）；取 metric 最小者（初始 best=0，`metric <= best` 才更新，即接受 ≤0 且平手取後到者，L84930–84934）；掃完鄰居後若有最佳者立即 `merge`。merge 本體（L84499–84567）：palette index 不同時先以 boundary cost 函式做副作用更新（推定為重算/快取失效），把被併段全部 SuperPixel 的 owner 改指存活段、palette index 改為存活段的值，串接 SuperPixel 鏈，空段 id 記入已釋放 list。loop 結尾清除 map 的已訪旗標。
- `swapLoop()`（L85983–86216）：依序掃每個 SuperPixel，看鄰居表中 palette index（+28）與自身不同者，取 computeSwapMetric 最小者（初始 best=0，嚴格小於才更新）；**best < 0（嚴格）才執行 swap**（L86142–86157；與 merge 的 ≤0 不同）。swap 本體（L85775–85834）：顏色不同時先 boundary cost 副作用更新，再 `SuperPixel::swap` 把該 SuperPixel 從原 owner 段切出、掛到目標段（cutOutFromOwner 為其內部步驟，本身無外部呼叫者）；原段若變空，段 id 記入已釋放 list。
- `spawnLoop()`（L86318–86461，execute 不呼叫）：依序掃每個 SuperPixel，先算 segmentCost / n（每像素平均成本），**< 0.15 直接跳過**（L86364–86377，常數 0.15 硬編碼、非參數）；否則對全部 palette 顏色（跳過自身顏色）算 computeSpawnMetric 取最小，**best < 0 才 spawn**（L86400–86429）。spawn 本體（L85646–85775）與 SuperPixelSegment::spawn（L20152 起）建立新 segment 承接該 SuperPixel 並指定新 palette index。0.15 同時作為 spawn 呼叫的尾參數傳入（L86423），推定為成本門檻參數。

### 2.7 use_connected_24_iteration【查不到讀取點】

參數存在（物件+8，preset 全 0），但在 SuperPixelSegmenter 全部方法偽C 中找不到對物件+8 的讀取；neighbors24 表的使用點僅 PixelMap::isInterior、SubPixelSegmentation::rebuildSubPixelSegments、WeightsFinder::updateNeighbors 三處，皆非 SuperPixel 專屬。對照 SubPixel 版：use_connected_24 時 execute 切換統計口徑再跑 mergeLoop（blackbox-evidence.md §2.6）。SuperPixel 版推定為同名遺留參數、實際未接線【推定】；preset 全 0 下即使有讀取點也不影響行為。

## 3. 與 SubPixelSegmenter 的區別與銜接

| 面向 | SubPixelSegmenter（主流程） | SuperPixelSegmenter（未啟用） |
|---|---|---|
| 啟用 | Segmenter::execute 在 is_anti_aliased 分支呼叫 | DLL 內無呼叫者，僅匯出 |
| 操作單位 | SubPixelSegment（像素段，id 索引） | SuperPixelSegment（由 SuperPixel 組成，指標鏈）+ SuperPixel（= 初始 PixelMap segment 整塊搬移） |
| 初始分割 | SubPixelSegmentation::initialize 自 PixelMap 重建 | 同源：rebuildSubPixelSegments + assignPaletteColors + buildSuperPixels 鄰接表 |
| lambda_f | 0.1，**門檻**：metric < lambda_f 才 merge（blackbox §2.6） | 0.01，**乘數**：lambda_f × deltaNumSegments 加入 delta cost，接受條件看 delta ≤0（merge）/ <0（swap/spawn） |
| 排程 | mergeLoop 多輪（像素數上限遞增→無上限→connected24→beaches→對角擠出→上限 4），跑到無合併或 max_iterations | execute 固定 merge→swap→merge 各單趟，不檢查回傳次數 |
| 額外機制 | splitAndMergeBeaches、flagShadowSegments、clusterColors、snapColorsToPalette、flattenTo 回寫 PixelSegmentation | spawn（新段生成，execute 甚至不呼叫）、FlowField affinity 項；無 flatten，結果靠 getSegmentation 切換被下游讀取 |
| 成本函式 | interior + boundary（self-weight 懲罰） | interior + affinity（FlowField）+ boundary，同組 self_weight 參數（0.1/0.01/1） |

銜接關係【確定】：兩者是**平行替代**而非串接——同吃 PixelMap 初始分割、同型 segment 統計與成本、下游以 getSegmentation 二選一。主流程中 SubPixel 之後 flattenTo 回 PixelSegmentation 再 buildRegions；SuperPixel 路徑沒有對應回寫步驟，若外部啟用，PixelMap/PixelSegmentation 不會被更新（merge/swap 只改 owner 指標與 palette index）【確定，依 execute/merge/swap 本體無回寫呼叫】。

## 4. 查不到 / 未深挖清單

- exe 端是否呼叫匯出的 SuperPixelSegmenter::execute / getSegmentation【查不到】（來源未含 exe import 表；architecture.md 旁證為否）。
- Shared+0/+8/+12/+16 執行期旗標語意【查不到】（不影響 SuperPixel 未啟用結論）。
- buildSuperPixels 後段 affinity 統計欄位逐項語意、assignPaletteColors 排序鍵欄位（+96）語意、兩組鄰居表（+272 vs +304）的確切分工【推定/查不到】。
- use_connected_24_iteration 讀取點【查不到】，推定未接線。
- FlowField 向量場在 SuperPixel 路徑啟用前由誰 build【查不到】。
- computeDeltaNumSegments 的連通段計數細節（segmentCounting* 家族 L68194–68285、L69422、L70871–71461）僅確認用途為「操作前後連通段數差」供 lambda_f 乘數，未逐行還原【推定】。
