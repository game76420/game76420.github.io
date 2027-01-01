# splitAndMergeBeaches 可實作規格（證據萃取）

來源：`~/workspace/user/files/engine_project.dll.c`（122,557 行）。只萃取規格，不複製程式碼。
標記：【確定】偽 C 直接可讀；【推定】由欄位/呼叫關係推得；【查不到】偽 C 暫存器錯位或無消費者，無法坐實。

## 0. 一句話結論

【確定】`splitAndMergeBeaches`（L80143–80581）不是「把 beach 段切成新段」，而是
**逐段檢查「無 interior 像素的存活段」，若形狀夠細長（軸向連通比 ≤ 1.2），就把它的
boundary 像素逐顆試著改屬到鄰近段中權重最大者；改屬門檻是新舊 pixel cost 差
< beach_lambda_f（預設 1e-5）**。一顆像素一個目的地，所以一個 beach 段會被
「split」到多個鄰居段、各自「merge」進去；沒通過門檻的像素留下來，段只被部分溶解。
不產生新 segment id、不呼叫 mergeSegments、不改 palette。

## 1. 在管線中的位置（execute 呼叫端）

【確定】`SubPixelSegmenter::execute` L80616–80881，順序：

1. `SubPixelSegmentation::initialize`（L80679）→ mergeLoop 多輪（own-pixel 上限
   1,2,3,… 遞增，L80682–80703）→ rebuildSubPixelSegments（L80705–80719）→
   mergeLoop（上限 INT_MAX，L80722–80745）→ mergeLoop（own 上限 INT_MAX、
   鄰居上限 INT_MAX，L80747–80763）。每階段跑到無合併或達 max_iterations
   （segmenter +0，預設 20；迴圈條件 `*a12 > i`，L80694/80739/80760）。
2. 若 use_connected_24_iteration（segmenter +12，`a12[3]`，L80765）：設
   connected 旗標（+32 byte =1）→ rebuild（L80770–80784）→ mergeLoop 多輪
   （L80786–80800）→ 旗標清 0 → rebuild（L80802–80816）。
   **所以進 beaches 前 interior/boundary 口徑已切回 8-鄰居**【確定，L80803–80816】。
3. **`splitAndMergeBeaches` 一次**（L80828–80839）。
4. **緊接著 `PixelSegmentation::performDiagonalExtrusions`**（L80840）——
   beaches 在 diagonal extrusions **之前**【確定】。extrusions 本體
   L69068 起：掃 2×2 棋盤格對角（a≠b、a≠c、b≠d、c≠d 且一對對角相等）做擠出，
   與 beaches 無參數傳遞，純粹先後順序。
5. rebuild（L80842–80856）→ mergeLoop 多輪、**own-pixel 上限 4**
   （L80858–80872，參數 `4`）→ rebuild（L80873–80880）結束。
   即 beaches 之後還有「小段（≤4 像素）再 merge」收尾，beaches 溶解剩下的
   殘段若 ≤4 像素會在這裡被一般 mergeLoop 處理【確定】。

【確定】flagShadowSegments / splitAndMergeFlaggedSegmentsFromBlurryImage
**不在 execute 內**，在上層呼叫端（L77619–77645、L77727–77753）於 execute
之後、且僅在 blurry/shadow 條件成立時依序呼叫；與 beaches 無直接互動，
beaches 不讀 segment +148 旗標 byte（shadow bit0 / not-false-positive bit1，
設定點 L84162、L82059–82065）。實作 beaches 不需先做 shadow 標記。

【確定】`computeColorAngle`（L79315–79318）是空殼，恆回傳 0.0，
全檔只有宣告（L629）與定義、無呼叫端。beach 判定**沒有顏色角度條件**。

## 2. 參數與欄位

| 項目 | 值/偏移 | 證據 | 標記 |
|---|---|---|---|
| beach_lambda_f 預設 | 1e-5，segmenter 物件 +4（float） | 建構子 L78531 `*(_QWORD*)a4 = 0x3727C5AC00000014`：低 dword 20 = max_iterations（+0），高 dword 0x3727C5AC = float 1e-5（+4）；註冊名 L32850–32851（settings 基底 a4+3524）；preset 10 組全為 1e-005 | 確定 |
| lambda_f（一般 merge 門檻） | 0.1，segmenter +28 | 建構子 L78532 +8 = 1036831949 = 0.1f 為另一欄位；mergeLoop/considerMerge 讀 +28（L79023、L79306），註冊 L32846–32847 | 確定（+8 與 +28 何者為 lambda_f 本體查不到，beaches 不用） |
| maxId | PixelMap +44，迴圈 id = 0..maxId **含端點** | L80261、L80574；setMaxId L20472–20478 | 確定 |
| redirects[id] | PixelMap +24 陣列；<0 = 存活，≥0 = 已被 merge 導向的目標 id | resetRedirects 全填 0xFF（L20454–20463）；redirect 寫目標並遞減存活數（L21547–21555） | 確定 |
| segment.interiorCount | segment +96 | rebuild 中非 boundary 像素 `++*(seg+96)` 並累加顏色和（L73736–73747）；mergeSegments 兩段相加、敗者清 0（L74067–74086） | 確定 |
| segment.totalPixels | segment +8 | mergeLoop 以 +8 為像素數上限比較（L78967–78970、L79093）；mergeSegments 相加（L74065） | 確定（beaches 本身不讀 +8） |
| segment.boundarySet | segment +32 的 std::set\<int\>（header +40、leftmost +56、size +72），元素為像素線性索引 k，**升冪** | beaches L80313–80336 遍歷；rebuild boundary 像素 insert 到 seg+32（L73710–73714） | 確定 |
| pixelCostCache[k] | SubPixelSegmentation +88 陣列（float） | beaches 讀 L80482、寫 L80558；rebuild 末 updateAllPixelCosts（L73833–73847） | 確定 |
| WeightsFinder | SubPixelSegmentation +112 | beaches L80512 傳給 getHeaviestSegmentId | 確定 |

## 3. Beach 段判定（逐段，id 升冪）

【確定】對 id = 0..maxId（L80267–80574，每 4 段 triggerProgress 一次 L80270–80271，
純進度回報）：

### 3.1 前置條件（兩者皆須成立，L80305）

1. `redirects[id] < 0`：段存活（未被先前 merge 吞掉）。
2. `segment.interiorCount == 0`：**沒有任何 interior 像素**。
   interior 定義【確定】：rebuild 時像素的 8 鄰居（connected24 模式為 24 鄰居，
   但進 beaches 前已切回 8，見 §1）全部同 id 或出界，才算 interior；
   任一鄰居不同 id 即 boundary（L73517、L73568–73663 分類，L73710–73747 落帳；
   isInterior 同語意 L23124–23200，出界鄰居忽略）。
   推論：1–2 像素寬的條帶、孤立小塊、細長抗鋸齒過渡帶（beach）都滿足；
   只要有一個被同段包圍的像素就整段跳過，**與段大小無關**。

### 3.2 收集像素清單（L80307–80336）

- 清空 list；遍歷 boundarySet（升冪 k），只收 `PixelMap::idOf(k) == id` 的像素
  （idOf 會沿 redirects 解析，L22595–22621；已改屬他段的 stale 項目跳過）。
- 【推定】因 interiorCount==0，段的全部像素都在 boundarySet 內，
  清單即段的全部像素（stale 過濾後）。偽 C 在 else 分支有一個疑似
  暫存器錯位的 `goto LABEL_3`（L80328–80333），若照字面讀會在遇到第一顆
  stale 像素且 seg+96≠0 時跳段；但前置條件已保證 seg+96==0，該分支實際不可達，
  實作可忽略【推定】。
- 清單為空（段無 boundary 像素）→ 直接跳過（L80316–80317、L80339–80340）。

### 3.3 形狀條件：軸向連通比 ≤ 1.2（L80341–80382）

【確定】對清單每顆像素 (x = k % W, y = k / W)（W = image +8，L80363–80364）：

- 上下軸：`idOf(x, y-1) == id || idOf(x, y+1) == id` → 計數 +1（L80367–80370）。
- 左右軸：`idOf(x-1, y) == id || idOf(x+1, y) == id` → 計數 +1（L80371–80374）。
- 每顆像素最多 +2（每軸至多 1，不因兩側都有鄰居而 +2）。
- 出界 idOf 回傳 -1（L22705–22714），不計。
- `ratio = 總計數 / N`（N = 清單長度，double 除法 L80379–80380）。
- **`ratio <= 1.2` 才溶解**（L80381）；`> 1.2` 整段保留、換下一段（L80571–80574）。

形狀含義（由公式直接推得）【確定】：

| 形狀 | ratio | 結果 |
|---|---|---|
| 單像素 | 0 | 溶解 |
| 1px 寬直線/折線（長 L） | ≈1（每顆只有沿線一軸；轉角處 2，佔比低） | 溶解 |
| 2×2 方塊 | 2（每顆兩軸都有鄰居） | 保留 |
| 2px 寬條帶 | 2 | 保留 |
| 1px 寬但多分岔/十字 | 分岔點 2、其餘 1；分岔占比 ≤20% 時仍 ≤1.2 | 視比例 |

即 1.2 = 「平均每顆像素至多 1.2 個軸向有同段鄰居」，本質是
**1 像素寬鏈狀段**的判定；沒有像素數上限、沒有長寬比、沒有顏色條件【確定】。
注意 ratio 用的是收集當下的 idOf 結果；先前段的溶解已改寫 PixelMap，
會影響後續段的 idOf 與形狀判定（段與段之間有順序耦合，id 升冪）【確定】。

## 4. Split / Merge：逐像素改屬（L80383–80568）

形狀通過後進入多趟（pass）迴圈。每一趟依清單順序（k 升冪）逐顆處理
仍留在清單中的像素：

### 4.1 成本門檻（beach_lambda_f 取用方式）

【確定】每顆像素：

1. `oldCost = pixelCostCache[k]`（L80482，快取來自上次 rebuild 的
   updateAllPixelCosts）。
2. `newCost = computePixelCost(x, y, replaceTo=-1, replaceFrom=id)`
   （L80483–80502）。computePixelCost 本體 L66706–66832：
   `cost = |pixelColor − pred|² + penalty_low·max(0, 1−w) + penalty_high·max(0, eps−w)`，
   其中 pred/w 由 WeightsFinder::computePixelF（L95439–95709）對
   「自己 + 8 鄰居的相異段顏色」做混合擬合（2 色解析解、≥3 色 QP），
   w = 自己段的權重；penalty 參數在 SubPixelSegmentation +96/+100/+104
   （eps=0.1、low=0.01、high=1，L66811–66817）。
3. **`delta = newCost − oldCost`；`beach_lambda_f > delta`（嚴格大於）
   才改屬**（L80503–80506，讀 segmenter +4 float）。
   即新成本只要不比舊成本高出 1e-5 以上就搬——幾乎是「不變差就搬」，
   beach_lambda_f 是**容忍的成本上升上限，不是乘在邊界長度上的權重**【確定】。

【推定/查不到】replaceTo=-1 的意圖應是「把自己段從鄰居顏色集合移除後重算成本」，
但 idOfWithReplace 的守衛是 `if (replaceTo >= 0 && id == replaceFrom) id = replaceTo`
（L22617–22620），replaceTo=-1 時不替換、自己段仍留在集合首位。
偽 C 參數順序經多層轉手（computePixelCost→computePixelF→updateNeighbors→
paletteOrIdOfWithReplace→idOfWithReplace，L66742–66763、L95499–95512、
L94464、L94368、L22850–22856），無法排除 Hex-Rays 把 -1 與 id 對調的可能。
兩種讀法的實作差異：
- 讀法 A（字面）：鄰居集合含自己段，heaviest 可能是自己 → 改屬自己（無變化）
  但仍從清單移除、計入本趟 moved。
- 讀法 B（意圖）：鄰居集合排除自己段，heaviest 必為鄰居段。
實作建議採 B（語意合理），但須標明與偽 C 字面不符【推定】。

### 4.2 目的地：權重最大段（merge 目標）

【確定】通過門檻後呼叫 `WeightsFinder::getHeaviestSegmentId`
（L80508–80512，本體 L95711–95749），使用剛才 computePixelCost 留在
WeightsFinder 中的狀態：鄰居段 id 陣列（+60 起）、對應混合權重 double 陣列
（+96 起）、個數（+3532）。規則：

- 個數 ≤ 1 → 回傳 ids[0]（L95721–95723）。
- 否則取權重最大者；**嚴格大於才更新，平手保留較早者**（L95728–95735）。
  順序為：自己段第一，其後 8 鄰居依 neighbors8 順序首次出現的相異段
  （updateNeighbors L94425–94515，相異段上限 9，超過即截斷回傳）。
- 目的地是「顏色混合權重最大」而非「顏色距離最近」或「相鄰邊最長」【確定】。

### 4.3 改屬寫入與清單維護

【確定】`pixelMap.data[k] = heaviestId` 直接寫入（L80533），不經 redirect、
不更新任何段的 interiorCount/totalPixels/boundarySet（統計要等 beaches 後的
rebuild 才刷新，§1 步驟 5）；像素節點自清單移除、清單長度 −1（L80534–80536）、
本趟 moved 計數 +1（L80538）。

【查不到/疑似原版 bug】偽 C 顯示改屬後把 newCost 寫進**下一顆**像素的
pixelCostCache 槽位（L80537 取 next 節點的 k、L80558 寫入），且迭代器
疑似跳過下一顆（L80557 先進到 next、L80560 再進一次）。這可能是
Hex-Rays 對 list erase 回傳迭代器的誤讀，也可能是原版真的跳一顆
（下一趟會補處理，僅影響趟內順序與快取污染）。實作建議：newCost 寫回
自己槽位、不跳顆；若要逐位元對齊需反組譯確認【查不到】。

### 4.4 趟迴圈與終止（無固定上限）

【確定】一趟掃完清單後：若本趟 moved > 0 且清單非空 → 再掃一趟
（L80563–80564 `continue`）；moved == 0 或清單空 → 結束本段
（L80566–80567 triggerCallback 後 break）。
- **沒有趟數上限常數**；但每趟至少移除一顆才會續跑，清單長 N，
  故趟數 ≤ N+1，必然終止【確定】。
- 續跑的意義：鄰居像素先搬走後，剩下像素的鄰居顏色集合/權重改變，
  原本 delta ≥ 1e-5 的像素可能在下一趟通過【推定，機制由迴圈結構確定】。
- 未通過者永久留在原段（本函式內不再重試其他段）；段可能只溶解一部分。
- 每段處理完清單即釋放，換下一個 id（L80571–80580）；**同一段只處理一次**，
  不因後續段溶解而回頭【確定】。

## 5. 可實作偽碼（原創重寫）

```
for id in 0..=maxId:                       # 升冪，含端點
  if redirects[id] >= 0: continue          # 已被 merge 吞掉
  seg = segments[id]
  if seg.interiorCount != 0: continue      # 有 interior 像素 → 不是 beach
  pixels = [k for k in seg.boundarySet ascending if idOf(k) == id]
  if pixels.empty: continue
  axisHits = sum over k in pixels:
      (idOf(x,y-1)==id or idOf(x,y+1)==id) + (idOf(x-1,y)==id or idOf(x+1,y)==id)
  if axisHits / len(pixels) > 1.2: continue   # 太「厚」→ 保留
  remaining = list(pixels)
  while remaining not empty:
      moved = 0
      for k in list(remaining):            # k 升冪
          oldCost = pixelCostCache[k]
          (newCost, neighborIds, weights) =
              computePixelCostWithWeights(k, excludeSegment=id)   # 見 §4.1 讀法 B
          if newCost - oldCost < beachLambdaF:    # 預設 1e-5，嚴格小於
              dest = neighborIds[argmaxFirst(weights)]
              pixelMap[k] = dest
              pixelCostCache[k] = newCost         # 見 §4.3 存疑點
              remaining.remove(k); moved += 1
      if moved == 0: break
# 之後依序: performDiagonalExtrusions → rebuild → mergeLoop(own上限4) → rebuild
```

前置狀態要求【確定】：呼叫前須已 rebuildSubPixelSegments（boundarySet、
interiorCount、pixelCostCache、段顏色 colorF 皆為最新，且 connected24 旗標為 0）；
呼叫後段統計失效，必須 rebuild 才能再用（execute 正是如此安排）。

## 6. 查不到 / 待反組譯確認清單

1. replaceTo=-1 與 replaceFrom=id 是否被 Hex-Rays 對調（§4.1 讀法 A/B）。
2. 改屬後 newCost 寫入槽位與迭代器是否跳顆（§4.3）。
3. lambda_f 本體在 segmenter +8 或 +28（beaches 不用，僅完整性）。
4. computePixelF ≥3 色 QP 的權重精確值（setupQP L94517、solveQP L94724 未深挖）；
   影響 heaviest 選擇與 delta，但屬 WeightsFinder 規格、非 beaches 本身。
5. neighbors8 的確切順序（全域表 neighbors8_i/j，L737 之後僅宣告）；
   影響平手時 heaviest 與鄰居集合截斷順序。
