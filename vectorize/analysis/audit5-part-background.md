# 第五輪證據深挖：background 逐 shape

範圍：只查證據、未改 `src/`。DLL 偽 C 行號指
`~/workspace/user/files/engine_project.dll.c`；我方行號為查核當下版本
（平行審計修改中，可能漂移）。

## 結論摘要

1. **原版 shape = region = segment**，不是 palette label、不是顏色。
   同色但不連通、甚至同 palette index 相鄰的兩個 segment，是兩個
   shape，可分別標背景。我方逐 label（實質逐顏色）是粒度錯誤。
2. 背景狀態是 ExporterSettings 內的 `vector<bool>` bitset，索引 =
   shape/region id；toggle 只翻一個 bit。undo/redo 是兩個
   `list<int>`（存 shape id），無上限。
3. `setNumVectorShapes(n)` 不論增減都呼叫
   `resetMakeBackgroundShapeList()`，但字面語意**不清 bits**：
   bits 保留前綴、新 bit 補 false、超出截斷；reset 只動
   undo/redo list（redo := undo 的複本、undo 清空）。audit4
   「reset 背景清單」須以此修正理解（見 §2.4，含疑點）。
4. Writer 跳過粒度 = 逐 region：`includeRegion(alpha)` →
   （cake=2 時）`startGroup` → `isShapeVisible(shapeId)` →
   不可見則跳過 startRegion/曲線，`endGroup` 仍照常。
   隱藏父 region 連同 compound 洞一起消失；隱藏子 region
   不影響父 region compound 內的 negative-child 洞曲線。
5. **自動背景候選在 DLL 內不存在**：全文 `background` 只出現在
   ExporterSettings 五個方法（toggle/undo/redo/reset/isVisible
   相關宣告與定義），無邊框統計、無候選判定。GUI exe 字串亦只有
   手動頁（Undo/Redo/Revert｜Pan/Erase、
   `revertMakeBackground/undoMakeBackground/redoMakeBackground`
   槽位），無自動判定槽位。我方 `backgroundCandidate`
   （邊框像素最多 label 且 `> (W+H)/2`）是自創產品功能。
6. 最小改造：把 `ColorPath` 從「逐 label 聚合」改為
   「逐 shape（label 的 4-連通 component）一條」，加
   `shapeId/label`，Result 加 `pixelShapeId` 圖供點選；
   GUI 以 bitset+undo/redo list 取代 `g_bgErased` label 集合。
   Writer 的 `splitRegions/buildGroups` 幾乎不用改粒度邏輯，
   只需保證一條 ColorPath = 一個 shape。

---

## 1. 原版 shape 定義（確定）

### 1.1 shape = regions 陣列元素

- `VmController::numShapes()`（dll.c:88492）回傳
  `regions` Array 的元素數（CoreEngine+1328 所指 Array 的 +8）。
- `getShapeColor(shape)`（88913）、`numCurves(shape)`（88504）、
  `getCurve(shape, curve)`（88634）都以同一索引存取
  stride 144B 的 Region 陣列：顏色在 Region+20 起 4 byte，
  curveRefs 指標 Region+104、數量 Region+112。
- `shapeIndexAtPoint(x,y)`（88454）直接轉呼
  `GenerativeModel::regionIdAtPoint`，回傳 region id。
  即 shape id 與 region id 是同一編號空間（確定）。

### 1.2 region = segment（逐 segment 一 region）

- `Segmenter::buildRegions`（77243）：regions 數 =
  `PixelSegmentation maxId + 1`；逐 id 建一 Region，寫入
  Region+0 = segment 像素數、Region+16 = segment+28
  （推定 palette index）、Region+20 = `getColorUc(segmentId)` 色。
  即 region id = segment id，一一對應（確定）。
- segment 身分獨立於 palette：`PixelSegmentation::renumber`
  （70251）線性掃描，對每個舊 id 做同 id flood-fill 賦新緊湊 id，
  palette index 依掃描遭遇序保留；相鄰同色異 segment 不合併
  （既有 residual-seg-palette.md 已坐實，本輪複核）。
- flood-fill 鄰居偏移為 `+W / -1 / -W`（29320，偏移全域在
  64316 初始化為 `W/-1/-W`，掃描方向 +1 補第四鄰），
  即 **4-連通**（確定）。
- Segmenter::execute 尾段（77780–77894）：各分支在
  buildRegions 前有 updateStatistics（內含 renumber）或
  flattenTo，之後 `enforceMinNumPixels` 合併小 segment，
  最後 buildRegions。最終 segment 是否在所有分支都保證
  4-連通：renumber 後 merge 只合併相鄰 segment、swap 單像素
  理論上可切斷——**推定**通常連通，未逐分支證明（查不到保證）。
- Region 邊界是單一 node 環：`VectorImage::isInsideRegion`
  （24150）對 Region+24 的 node id 環（數量 Region+32）做
  ray-casting。洞不是 region 自己的第二環，而是內部 region；
  compound 時由 negative children 清單補入（§3）。

### 1.3 點選映射 shapeIndexAtPoint（確定）

`regionIdAtPoint`（42310，VmController 傳 checkBounds=1）：

1. 座標 trunc 為整數像素；出界回 -1。
2. 先取像素 region id 圖（GM+128 PixelMap）的 id，
   以 `isInsideRegion` 驗證點在該 region 向量環內；
   在內即回該 id。
3. 不在內（邊界平滑後移位）時，以半徑遞增的方形環搜尋
   鄰近像素的 region id（去重集合），第一個
   `isInsideRegion` 為真者回傳；搜尋半徑上限由到四邊距離
   決定，找不到回 -1。

即原版點選不是純像素查表，含向量環驗證與鄰近搜尋（確定）。

---

## 2. ExporterSettings 背景狀態機（確定，參數名推定）

欄位佈局（由 set/copy ctor 92604/92722 與各方法偏移重建）：
+0..15 四個 mode int；+16 起 `vector<bool>`（bit 陣列指標 +16、
finish 指標 +32、finish offset +40，size =
`offset + 8*(finishPtr-startPtr)`）；+56 undo `list<int>`
（head +56、size +72）；+80 redo `list<int>`（head +80、
size +96）。總長約 104B。

### 2.1 toggleShapeIsBackground(int, bool, bool)（87085）

簽名由 exe/DLL mangled 名坐實：`toggleShapeIsBackgroundEibb`。
本體：

- 翻轉 bitset 第 shapeId bit（word = id>>5、bit = id%32；
  負 id 有對應處理但屬未定義用法）。**無範圍檢查**——
  id 必須 < bitset size，否則越界寫（確定）。
- 第二 bool（a5）：為真時在翻轉後清空 redo list。
- 第三 bool（a6）：為真時把 shapeId push_back 到 undo list。
- 參數正式名稱查不到；依內部呼叫推定
  `(shape, clearRedo, recordUndo)`：undo 內部呼叫
  `toggle(id, false, false)`、redo 內部呼叫
  `toggle(id, false, true)`，此分配使 undo/redo 對稱
  （推定，但行為本身確定）。GUI 正常點選傳值查不到，
  推定 `(id, true, true)`。

### 2.2 undo / redo（87159 / 87184）

- undo：undo list 非空時 pop_back 取 id、toggle(id,false,false)、
  把 id push_front 到 redo list。空 list 時無操作。
- redo：redo list 非空時 pop_front 取 id、
  toggle(id,false,true)（即重新 push_back 回 undo list）。
  空 list 時無操作。
- `isUndoAvailable/isRedoAvailable`（87231/87237）= 對應
  list 非空。兩 list **無上限**（確定；我方快照上限 50 不符）。
- 同一 shape 重複 toggle 在 undo list 留多筆，逐筆復原
  （確定，list 不去重）。

### 2.3 isShapeVisible(int)（87201）

id < bitset size 時回 `bit == 0`；id >= size 時回 true
（確定）。即未 setNumVectorShapes 涵蓋的 shape 預設可見；
負 id 會走 bit 讀取路徑，屬未定義用法。

### 2.4 setNumVectorShapes(int) 與 reset（92800 / 92753）

- `setNumVectorShapes(n)`：n >= 現 size 時以 false 補齊到 n；
  n < 現 size 時截斷 finish 到 n。**兩分支之後都無條件呼叫
  `resetMakeBackgroundShapeList()`**（確定）。
- `resetMakeBackgroundShapeList()` 字面行為（確定）：
  1. bitset finish 正規化為同 size（**bits 不清零**）；
  2. `redoList.assign(undoList.begin, undoList.end)`
     （sub_36C9BC780 為 list assign，dest=redo、src=undo，
     於 set() 的同型呼叫複核方向）；
  3. undo list 清空。
- 疑點：reset 後 redo 變成舊 undo 的複本、bits 不變。
  若 GUI Revert 直接呼叫 reset，畫面不會還原；推測 GUI
  revert 流程另有迴圈（例如 reset 後逐筆 redo 把 toggle
  全部翻回、或先逐筆 undo 再 reset 清 redo），
  **GUI 呼叫序列查不到**（exe 未反編譯至此）。
  同理 setNumVectorShapes 後 redo 保留舊 undo 內容，
  是否原版 bug 查不到；規格應先照字面實作並標明。
- GUI 確有直接 import `resetMakeBackgroundShapeList` 與
  `setNumVectorShapes`（exe import 字串坐實），呼叫時機
  （每次向量化後？進頁時？）查不到，推定向量化完成後以
  numShapes 呼叫 setNumVectorShapes。

### 2.5 複製語意

`set`/copy ctor/operator=（92604/92722/92742）完整複製
modes、bitset、undo/redo 兩 list（確定）。Writer 內嵌一份
ExporterSettings 副本（setupExporter 34961），匯出用的是
呼叫當下快照。

---

## 3. Writer 如何跳過（確定）

`Exporter::writeW`（35592）逐 region 迭代；cake=2 時先
`groupRegionsByColor`（35185）依顏色首次出現序分組、組內
region id 遞增，產出 (regionId, flag) 序列
（flag：0=組首、1=組尾、2=唯一、3=組中，依賦值式推定命名）。

每 region 順序：

1. `includeRegion(color)`（alpha 門檻）不過 → 整個跳過，
   連 startGroup 都不呼叫（整組同色同 alpha，故整組消失）。
2. cake=2 且為組首/唯一 → `startGroup(color)`。
3. `isShapeVisible(regionId)` 為假 → 跳過 startRegion 與
   全部曲線；若為組尾/唯一仍呼叫 `endGroup`
   （整組隱藏時產生空群組）。
4. 可見時輸出 region 主環曲線；cake=1/2 且有 negative
   children 時，再輸出子 region 曲線（方向反轉）。
   **negative child 本身的可見性不檢查**——隱藏子 shape
   只移除它自己的主環輸出，父 compound 內的洞曲線仍在；
   隱藏父 shape 則主環與洞一起消失。
5. cake=0 不輸出 negative children，洞靠內層 region 覆蓋；
   隱藏內層 shape 後洞面露出父色（無洞曲線補償）。

DXF 同走 writeW（36312），跳過粒度相同；圖層在 header
預先宣告（既有 writer-part-dxf.md）。

---

## 4. 自動背景候選（確定不存在於 DLL；GUI 查不到）

- DLL 偽 C 全文搜尋 `background`：僅 ExporterSettings
  toggle/undo/redo/reset/isVisible 與宣告，無候選判定、
  無邊框/面積啟發式（確定）。
- GUI exe 字串：Remove Background 頁說明為手動標記
  （"remove background shapes"、Pan/Erase/Undo/Redo/Revert），
  槽位只有 undo/redo/revertMakeBackground、
  enter/setMakeBackgroundMode；無 auto 槽位（確定至字串層）。
- 結論：原版背景完全由使用者逐 shape toggle。
  我方 `backgroundCandidate` + 自動移除勾選為自創功能，
  應移除或明確標示產品擴充（見 §6.5）。

---

## 5. 我方現況對照

| 項目 | 原版 | 我方 | 判定 |
|---|---|---|---|
| shape 粒度 | segment/region | label（同色全圖一條 ColorPath，engine.cpp assembleFromLabels 2937 起逐 label 聚合、依面積排序） | 錯誤 |
| 背景索引 | shape id bitset | `g_bgErased` 存 palette label，applyBackgroundState 以顏色比對 cp（main_win32.cpp:95,525） | 錯誤（同色重複 palette 亦誤傷） |
| 點選 | shapeIndexAtPoint（像素 id+環驗證+鄰近搜尋） | 像素 label 查表（main_win32.cpp:3420 附近） | 粒度錯誤、邊界近似 |
| undo/redo | list<int> shape id、無上限、逐筆 toggle | label 集合快照、上限 50（main_win32.cpp:541） | 行為不同 |
| Revert | GUI 序列查不到；reset 字面不清 bits | 清空 erased 集合並 push 快照 | 推定不同 |
| 重新向量化 | setNumVectorShapes 保留 bits 前綴、reset list | erased 以 label 保留、load 圖時清空（721/821） | 不同 |
| 自動候選 | 無 | 邊框最多 label 且 >(W+H)/2（engine.cpp:3058 附近） | 自創 |
| writer 跳過 | 逐 region、空群組、洞曲線不查子可見性 | splitRegions 逐外框拆 region、visible=!cp.background（3248）；buildGroups 已處理 cake2 空群組與 alpha 先行（3285） | 結構接近，粒度被 cp.background 拖累 |
| regionCount | numShapes=region 數 | subs 總數（外框+洞） | 錯誤（writer countShapes 另以正面積外框計，兩處不一致） |
| 預覽 | 推定逐 shape 隱藏 | 逐 cp 隱藏填色（996）、Paths 層灰顯（1022）、PNG 匯出逐 cp 跳過（2510） | 粒度隨 cp |

好消息：writer 已有逐 region 的 WRegion.visible 與空群組
處理，改造主要在 assemble 粒度與 GUI 狀態，不必重寫 writer。

---

## 6. 最小改造規格

### 6.1 資料結構（engine.h）

```cpp
struct SubPath { Point start; std::vector<Segment> segs; };
struct ColorPath {              // 一條 = 一個 shape（原 region）
    Color color;
    std::vector<SubPath> subs;  // 外框 + 洞迴路（洞屬本 shape）
    int shapeId = -1;           // 0..numShapes-1，掃描序
    int label = -1;             // palette index
    int pixelCount = 0;         // 對應 Region+0
    bool background = false;    // 由 GUI bitset 套用，引擎不判定
    // 移除 backgroundCandidate（或保留為產品擴充，見 6.5）
};
struct Result {
    int width = 0, height = 0;
    std::vector<ColorPath> paths;   // 逐 shape，shapeId 遞增序
    std::vector<Color> palette;
    int nodeCount = 0;
    int regionCount = 0;            // = numShapes = paths.size()
    std::vector<int> labels;        // palette label 圖（既有）
    std::vector<int> pixelShapeId;  // 新增：逐像素 shape id，-1=透明/無
    bool cancelled = false;
};
```

- SubPath 不需加欄位：洞迴路歸屬由所屬 ColorPath 表達，
  與原版 negative-child 語意等價（隱藏父 shape 連洞消失；
  隱藏子 shape 不影響父洞曲線——因洞迴路存在父 cp 內）。
- `background` 保留為 GUI 套用後的快取，writer/預覽照舊讀它；
  權威狀態在 GUI bitset（§6.3）。

### 6.2 assemble 逐 component（engine.cpp）

1. assembleFromLabels 開頭對 label 圖做 4-連通 component
   標記（同 label、4 鄰；label<0 不成 shape），掃描序賦
   shapeId，填 `pixelShapeId` 與每 shape 的 label/pixelCount。
   （與原版 renumber 同序；但原版 segment 身分獨立於
   palette，相鄰同 palette 異 segment 在我方會合併——
   架構近似，標推定，見 §7。）
2. Chain 加 `compRight/compLeft`（buildChains 傳入
   pixelShapeId，邊兩側像素的 shape id；圖外/透明 = -1）。
3. 組裝迴圈改逐 shape：uses = compRight==shapeId（正向）
   或 compLeft==shapeId（反向）的 chains，串環邏輯不變；
   產出 cp.color=palette[label]、shapeId/label/pixelCount。
   移除逐 label 面積排序（paths 改掃描序，與原版 region
   序及 cake=2 分組首次出現序一致）。
4. 刪除 backgroundCandidate 邊框統計段。
5. regionCount = paths.size()；writer countShapes 改回
   paths.size()（DXF numShapes 含隱藏/alpha 排除者，
   與原版一致）。splitRegions 對單 shape cp 應只產一
   WRegion（外框+洞）；保留現行拆分作退化防護
   （捏合 component 多外框時逐外框拆，但 visible 同屬
   本 shape——與原版單環 region 的差異標推定）。

效能：component 標記 O(W*H) 一遍；paths 數增加使預覽
逐 cp FillPath 次數上升，屬可接受量級，交付時量測。

### 6.3 GUI 狀態機（main_win32.cpp）

以 ExporterSettings 等價狀態取代 g_bgErased/g_bgUndo/g_bgRedo
快照：

```cpp
std::vector<char> g_bgBits;      // size = numShapes
std::list<int> g_bgUndoList;     // push_back / pop_back
std::list<int> g_bgRedoList;     // push_front / pop_front
void bgToggle(int shape, bool clearRedo, bool recordUndo);
void bgUndo(); void bgRedo();
void bgResetList();              // redo=undo 複本、undo 清空、bits 不動
void bgSetNumShapes(int n);      // bits resize(n,false) 後 bgResetList()
```

- Erase 點選：previewToImage 後查
  `g_result.pixelShapeId[idx]`；-1 時提示無形狀；
  否則 `bgToggle(shape, true, true)`。
  （原版環驗證+鄰近搜尋為進階對齊項：可用 pointInSubPath
  對該 shape 外框驗證、失敗時方形環搜尋鄰近 shape；
  最小版先純像素查表，邊界差異標推定。）
- applyBackgroundState 改為
  `cp.background = shapeId < bits.size && bits[shapeId]`，
  不再比對顏色、不再讀 label。
- finishWork 新結果到達：`bgSetNumShapes(numShapes)` 後
  apply（保留 bits 前綴，照原版字面）；load 新圖時
  bits/lists 全清（原版時機查不到，產品行為保留）。
- Undo/Redo 按鈕啟用 = list 非空；無 50 上限。
- Revert：GUI 原版序列查不到。建議實作
  「逐筆 undo 至空，再 bgResetList() 清 redo」
  （淨效果：全部還原、undo/redo 皆空），並在程式註解
  標明推定；不要直接只呼叫 bgResetList（bits 不變、
  畫面不還原，與按鈕名稱不符）。

### 6.4 Writer / 預覽粒度

- Writer 不改跳過邏輯：WRegion.visible = !cp.background
  已是逐 shape；cake=2 空群組、alpha 先行、cake=0 丟洞
  迴路維持。驗證點：同色兩 shape 只隱藏其一，cake=2
  群組內只少一 region；隱藏父 shape 洞消失、隱藏子
  shape 父洞仍在。
- 預覽填色/PNG 匯出逐 cp 跳過自動變逐 shape；
  Paths 層灰顯同理。狀態列 regionCount 改顯示 numShapes。

### 6.5 自動候選去留

原版無此功能。兩案：
- **對齊原版（建議）**：移除 backgroundCandidate、
  g_removeBg 與兩顆自動勾選（Review/移除背景頁）。
- 保留產品擴充：候選改逐 shape 判定（邊框像素最多的
  component），且與手動 bitset 分離（overlay 旗標、
  不進 undo list），介面與註解明示非原版行為。
  門檻 >(W+H)/2 為自創，不得宣稱原版證據。

### 6.6 驗收案例（改造後）

1. 同色兩不連通色塊：只擦其一，預覽/SVG 只少一塊；
   undo 還原、redo 再隱藏；連擦兩次同塊 = 還原，
   undo 兩步依序回復。
2. 甜甜圈（父）+ 島（子）：隱藏子，父洞仍透明；
   隱藏父，子仍在、洞消失；cake=0/1/2 各驗。
3. 同色兩 shape cake=2 全隱藏 → 空 `<g></g>`；
   只隱藏其一 → 群組保留一 path。
4. 重新向量化 shape 數增減：bits 前綴保留、新 shape
   可見、undo 不可用（list 已 reset）。
5. 點透明處/圖外：無操作不進 undo list。

---

## 7. 確定 / 推定 / 查不到

**確定**：shape=region=segment、4-連通 flood、bitset 索引
與翻轉、undo/redo list 語意與無上限、isShapeVisible
越界回 true、setNumVectorShapes 增減都 reset、
reset 不清 bits 且 redo:=undo/undo 清空、writer 跳過順序
與空群組、negative child 不查可見性、DLL 無自動候選、
shapeIndexAtPoint 環驗證+鄰近搜尋、ExporterSettings
複製含 bitset/lists。

**推定**：toggle 兩 bool 參數名與 GUI 傳值 (true,true)；
Region+16=palette index；最終 segment 恆 4-連通；
我方以 label component 代替 segment（相鄰同 palette
異 segment 會合併、swap 切斷等情形不還原）；
捏合 component 多外框拆分；GUI Revert 序列；
setNumVectorShapes 呼叫時機；預覽逐 shape 隱藏呈現方式。

**查不到**：GUI revert/進頁/load 時的 reset 與
setNumVectorShapes 呼叫序列；reset 後 redo 保留舊 undo
是否原版 bug；透明 segment 在原版 numShapes 中的
實際呈現（我方 label=-1 不成 shape，shape 數與索引
與原版可能差一截）；toggle 負 id/越界 id 的 GUI 防護。
