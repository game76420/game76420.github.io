# Boundary cost / merge metric 證據萃取

來源：`~/workspace/user/files/engine_project.dll.c`（下稱偽 C，行號 Lxxxx）＋
`analysis/vm-install/PFiles64/Vector Magic/engine_project.dll` objdump 反組譯（VA）。
偽 C 的 `__usercall` 參數列被 Hex-Rays 攪亂，**參數對應一律以反組譯 Win64 ABI
（rcx, rdx, r8, r9, stack）為準**；偽 C 只用來對照控制流與欄位。

## 0. 真實簽名（反組譯坐實）【確定】

```
computeMergeMetric(neighbor=edx, own=r8d)                       0x36c9abe50, L78842
computeBoundaryCost(useCache=edx:bool, store=r8:bool,
                    seg=r9d, ref=stack1)                        0x36c99f1a0, L66834
computeBoundaryCostUpTo(limit=xmm1:double, seg=r8d, ref=r9d)    0x36c99f490, L67035
computeSegmentCost(seg=edx, ref=r8d)                            0x36c99ee70, L66571
computePixelCost(x=edx, y=r8d, replaceTo=r9d,
                 replaceFrom=stack1, unused=stack2)             0x36c99ef90, L66706
WeightsFinder::computePixelF(pred*, wf, x, y,
                 replaceTo, replaceFrom, &w, connected24, unused)
                                                                0x36c9bf790, L95439
WeightsFinder::updateNeighbors(x, y, replaceTo, replaceFrom, connected24)
                                                                0x36c9be8b0, L94425
PixelMap::idOfWithReplace(x, y, replaceTo, replaceFrom)         0x36c969450, L22839
  → idOfWithReplace(k, replaceTo, replaceFrom)                  0x36c968fc0, L22595
mergeLoop(neighLimit=edx, ownLimit=r8d)                         0x36c9abee0, L78878
considerMerge(neighbor=edx, own=r8d)                            0x36c9ac490, L79289
```

- `computePixelCost` 的 stack2（各呼叫端皆傳 -1）在 `computePixelF` 內
  **從未被讀取**（反組譯全函式無該 stack 槽讀取）【確定】，語意查不到、不影響結果。
- `computeBoundaryCost`：`useCache=true` 時只加總 `pixelCostCache[k]`
  （k ∈ seg.boundarySet，升冪，L66904–66937），**ref 完全不作用**；
  `useCache=false` 時逐 k 重算 `computePixelCost`（L66941–67002），
  `store=true` 時把每顆結果寫回 `pixelCostCache[k]`（L66979–66999）。
  回傳 double 累加（pixelCost 本身 float）。
- `computeBoundaryCostUpTo`：同重算路徑（無 cache/store），累計 `> limit`
  即 break 提早回傳（L67124–67127）；clusterColors 以
  `limit = bestInterior − interior(seg,ref)` 呼叫（0x36c9ac7e5 起）。

## 1. ref 如何影響逐像素 computePixelCost【確定】

### 1.1 傳遞鏈

`computeMergeMetric` 在 `metric0 <= lambda_f` 時呼叫
`computeBoundaryCost(useCache=false, store=false, seg=own, ref=neighbor)`
（0x36c9abea4–0x36c9abeb7：edx=0, r8=0, r9=own, stack=neighbor；偽 C L78865–78873
把 stack 參數誤植為 own，反組譯為 neighbor）。

`computeBoundaryCost` 逐 k（boundarySet 升冪）呼叫
`computePixelCost(x=k%W, y=k/W, replaceTo=ref, replaceFrom=seg, -1)`
（0x36c99f2c5–0x36c99f2dd：r9=ref, stack1=seg, stack2=-1；L66959–66978）。
UpTo 完全相同（0x36c99f500–0x36c99f518）。

### 1.2 replaceFrom / replaceTo 語意：改標，不是排除

`idOfWithReplace(k, replaceTo, replaceFrom)`（L22617–22618；0x36c969037–0x36c969043）：

```cpp
id = resolveRedirects(data[k]);
if (replaceTo >= 0 && id == replaceFrom) id = replaceTo;
return id;
```

所以 boundary 重算時，**凡解析後段 id == seg(own) 的像素，在鄰居集合中一律
改標為 ref(neighbor)**——中心像素與 8/24 鄰居位置皆然。own 的顏色因此
從混合集合中消失、與 neighbor 合併成同一條目（去重後只剩一份 neighbor 色），
不是把 own 排除後留下其餘顏色，也不是把 own 色換成 neighbor 色的兩份條目。

對照組：`updateAllPixelCosts` 填 cache 時傳 `replaceTo=-1, replaceFrom=-1`
（0x36c99fafa–0x36c99fb11），守衛 `replaceTo>=0` 不成立＝不替換，
cache 是「現況（own 仍在集合內）」的 pixelCost。
beaches 傳 `replaceTo=-1, replaceFrom=id`（0x36c9ad881–0x36c9ad89c），
同樣不替換——beaches-evidence §4.1 的「讀法 A（字面）」即原版行為，
「排除自己段（讀法 B）」原版並未實作【確定，本輪反組譯坐實】。

### 1.3 WeightsFinder 鄰居集合的構成

`updateNeighbors(x, y, replaceTo, replaceFrom, connected24)`（L94457–94501；
0x36c9be8b0）：

1. `ids[0] = paletteOrIdOfWithReplace(x, y, replaceTo, replaceFrom)`（中心像素）；
   count = (ids[0] >= 0)。
2. 依 neighbors8（或 connected24 時 neighbors24）表序逐鄰居位置查
   `paletteOrIdOfWithReplace`，`>=0` 且未出現過才 append；
   count 超過 8（即已滿 9）立即回傳截斷。
3. `paletteOrIdOfWithReplace`（L94377–94409；0x36c9be7a0）：先做上述改標，
   再依 WeightsFinder 模式（+0x110）映射：mode 1 → `segment[id].paletteIndex`，
   mode 2 → region 的 palette 欄位，否則 id 本身。出界位置回 -1 被跳過。

即集合 = {改標後的中心身分} ∪ {改標後鄰居身分，表序首次出現}，上限 9，
顏色由身分經 paletteIndex/colorF 解析（getColorF，L95552 起）。

### 1.4 中心段權重 w 指誰

`computePixelCost` 的懲罰項（L66811–66817；0x36c99f086 起）：

```
cost = ||pixelColor - pred||^2
     + 0.01 * max(0, 1 - w)        // this+100
     + 1.0  * max(0, 0.1 - w)      // this+104, eps=this+96=0.1
```

`w` 是 `computePixelF` 輸出的 **ids[0]（中心像素改標後身分）的混合權重**：
集合大小 ≤1 時 w=1（L95548–95551）；=2 時解析解的 ids[0] 權重
（L95643–95660 起）；≥3 時 QP 權重陣列 [0]（L95600–95601，WF+96）。
因此 boundary 重算中：

- k 屬 own 或 neighbor → ids[0] 都是 neighbor 身分，w = 合併條目的權重；
- k 屬第三段 → w = 該第三段權重（但其鄰居集合內的 own 仍被改標為 neighbor，
  pred 與權重分布仍受 ref 影響）。

現行實作 `pixelCost(cur, -1)` 的 w 是中心像素實際段的權重、且 boundaryCost
與鄰居無關，與原版不同（見 §4）。

## 2. mergeLoop 候選選擇：全掃取最小，非第一個通過【確定】

反組譯 0x36c9abee0 起（偽 C L78878–79287，關鍵點 L79043 idOf、
L79114 computeMergeMetric、L79118 fmin）：

1. own 段 id **升冪**逐段評估（0..PixelMap.maxId）；跳過已被 redirect 的段；
   own 尺寸門檻：segmenter+32 旗標為真時用 `interiorCount`（seg+96）、
   否則 `totalPixels`（seg+8），`> ownLimit` 跳過（0x36c9abf28–0x36c9abf4e）。
2. `bestMetric = lambda_f`（segmenter+28 float，0x36c9abeec 處 cvtss2sd），
   `bestSeg = -1`。遍歷 own.boundarySet（std::set<int>，**k 升冪**，
   _Rb_tree_increment），逐 k 取 `neigh = PixelMap::idOf(k)`（已解析 redirect），
   `neigh == own` 跳過。
3. 去重：segmenter 內的 `map<int,bool>` 以 key `(own<<16)|neigh` 記錄
   本次 mergeLoop 已評估的段對；已評估（值=true）直接跳過
   （0x36c9ac03f–0x36c9ac090、0x36c9ac1d0）。故每位鄰居段的**評估順序 =
   它在 boundarySet 升冪 k 中首次出現的位置**（即其最小 boundary 像素索引），
   後續出現不再重算。注意 key 有方向性：(A,B) 與 (B,A) 是不同段對；
   且 map 在 mergeLoop 結尾只把值清 0、不清除節點（0x36c9abf88 起），
   下一次 mergeLoop 才重新評估——同一 pass 內即使合併改變了統計，
   已評估段對也不重評。
4. 鄰居尺寸門檻：`neigh.totalPixels > neighLimit` 跳過（不標記已評估，
   0x36c9ac09d–0x36c9ac0a7）。
5. `metric = computeMergeMetric(neigh, own)`；**嚴格小於** bestMetric 才更新
   bestSeg（comisd + cmovbe 保留舊值，0x36c9ac0e7–0x36c9ac0f5；
   平手保留先出現者，metric == lambda_f 不選）。
6. boundarySet 全掃完後才合併一次：bestSeg >= 0 時
   `mergeSegments(survivor=bestSeg, loser=own)` 即時生效、計數+1
   （0x36c9ac2b4–0x36c9ac2cd），再進下一 own id（survivor 若 id 較大，
   本 pass 稍後會以更新後統計被評估，但受第 3 點去重限制）。

`considerMerge(neighbor, own)`（L79289–79312）是單對版本：
`metric < lambda_f`（嚴格）才 `mergeSegments(neighbor, own)` 回 1；
mergeLoop 本體不呼叫它、直接內嵌上述 best 選擇＋mergeSegments。

## 3. interiorCount=0 時 metric 為何不恆為 0【確定】

`computeMergeMetric(neigh, own)`（0x36c9abe50；L78857–78874）：

```
segmentCost = computeSegmentCost(own, ref=-1)
            = interiorCost(own, ref=own) + boundaryCost(useCache=true, seg=own)
              // computeSegmentCost: useCache = (ref<0), store=false, seg, ref
              //   0x36c99ee8c–0x36c99eea2
metric0     = interiorCost(own, ref=neigh) - segmentCost
if metric0 <= lambda_f:
    metric  = metric0 + boundaryCost(useCache=false, store=false,
                                     seg=own, ref=neigh)
else:
    metric  = metric0        // 剪枝：boundary 項 >=0，加了只會更大，
                             // 且 > lambda_f 本就不會被選
```

即完整 metric（進入加回分支時）=

```
metric = [interiorCost(own,neigh) - interiorCost(own,own)]
       + [boundaryCost(own→neigh 改標重算) - boundaryCostCached(own 現況)]
       = Δinterior + Δboundary
```

是「own 併入 neigh」的總成本差，boundary 項是**差**不是原值。

interiorCount=0 時 interiorCost 兩項皆 0（n<=0 回 0，residual-seg-palette
項目 6），metric0 = -boundaryCached <= lambda_f 恆成立（boundaryCached>=0），
必進加回分支：

```
metric = boundaryCost(own→neigh) - boundaryCached(own)
```

一般不為 0：own 色被 neighbor 色取代後，boundarySet 各像素的混合擬合
（pred）與中心權重 w 都改變；own 色越不可替代（與 neigh 色差越大、
像素色越接近 own 色），Δboundary 越正、越不會合併（需 < lambda_f=0.1）；
反之 neigh 色能同樣解釋這些像素時 Δboundary 可為負、優先合併。
小段 metric 恆 0 是現行實作把加回項用成與鄰居無關的同一 boundaryCost、
與 segmentCost 內的 boundary 恰好抵消所致（engine.cpp mergeLoopPass
metric 計算處），原版無此問題。

附帶：cache 不是永遠現況值。`mergeSegments(survivor, loser)` 內呼叫
`computeBoundaryCost(useCache=false, store=true, seg=loser, ref=survivor)`
（0x36c9a7159–0x36c9a7247），把 loser boundarySet 各 k 的 cache 更新為
合併後成本（此時 redirect 已生效、改標本身為 no-op，靠 idOf 解析得到
survivor 身分）；其他段 boundary 像素的 cache 不更新、維持舊值，
直到 rebuild/updateAllPixelCosts。故 segmentCost 內的 cached boundary
在同一 mergeLoop pass 內可能部分新、部分舊【確定機制；影響量級查不到】。

## 4. 可實作公式

```cpp
// pixelCost(k, replaceTo, replaceFrom):
//   ids = [mapId(center)] + distinct(mapId(neighbors8/24 表序))  // 上限 9, 跳過 -1
//   mapId(pos) = paletteOrId( resolve(id[pos]) == replaceFrom && replaceTo>=0
//                             ? replaceTo : resolve(id[pos]) )
//   (pred, w) = weightsFinder(ids 的顏色, pixelColor)   // w = ids[0] 權重
//   return ||pixel - pred||^2 + 0.01*max(0,1-w) + 1.0*max(0,0.1-w)   // float

boundaryCached(own) = Σ_{k∈boundarySet(own) 升冪} pixelCostCache[k]
                      // cache 由 updateAllPixelCosts 以 (-1,-1) 填,
                      // mergeSegments 以 (survivor, loser) 更新 loser 的 k
boundaryReplaced(own, neigh)
                    = Σ_{k∈boundarySet(own) 升冪}
                        pixelCost(k, replaceTo=neigh, replaceFrom=own)

metric(neigh, own):
    m0 = interiorCost(own, ref=neigh)
         - interiorCost(own, ref=own) - boundaryCached(own)
    if (m0 > lambda_f) return m0;               // 剪枝, 不會被選
    return m0 + boundaryReplaced(own, neigh);

mergeLoop(neighLimit, ownLimit):
    visited = {}                                // (own,neigh) 有向段對, 本次呼叫內
    for own in 0..maxId ascending, alive, size(own) <= ownLimit:
        best = lambda_f; bestSeg = -1
        for k in boundarySet(own) ascending:
            neigh = idOf(k); if neigh == own: continue
            if (own,neigh) in visited: continue
            if totalPixels(neigh) > neighLimit: continue
            visited.add(own,neigh)
            m = metric(neigh, own)
            if m < best: best = m; bestSeg = neigh   // 嚴格小於, 平手先到者
        if bestSeg >= 0: mergeSegments(survivor=bestSeg, loser=own); merges++
    return merges
```

與現行實作的差異點（修法對應）：
- boundary 加回項改為逐鄰居 `boundaryReplaced(own, neigh)`（pixelCost 需支援
  replaceFrom=own→replaceTo=neigh 改標後去重、w 取改標後中心身分），
  不再與 segmentCost 的 boundary 抵消；interiorCount=0 段由此得到
  Δboundary 而非 0。
- 候選序已是 boundarySet 升冪首次出現（現行 neighKey=min 鄰居像素索引排序
  等價【推定：boundarySet 含鄰段像素時首次出現 k 即該鄰段最小 boundary
  像素，與 neighKey 相同】）；尚缺 visited 段對去重（跨 own 段、同 pass 內）
  與合併即時生效後的統計/boundarySet 更新時機。
- cache 新舊混雜（§3 附帶）若不還原 cache 陣列、以每次重算
  `pixelCost(k,-1,-1)` 代替 boundaryCached，屬近似【推定影響小，
  無證據量化】。

## 5. 確定 / 推定 / 查不到彙總

- 【確定】§0 簽名、§1 改標語意與 w 指涉、§2 全掃取最小＋遍歷序＋去重、
  §3 metric=Δinterior+Δboundary 及 interiorCount=0 的化簡、
  beaches replaceTo=-1 不替換。
- 【推定】現行 neighKey 排序與原版首次出現序等價；以重算代替 cache 的
  近似程度；segmenter+32 旗標（own 尺寸用 interiorCount 或 totalPixels）
  的參數名（機制確定、命名沿用 connected24 推定）。
- 【查不到】computePixelCost stack2 參數語意（未被讀取、無影響）；
  cache 新舊混雜對 metric 的實際影響量級；WeightsFinder mode
  （palette/region/segment 身分）在 SubPixel merge 階段的實際取值
  （本輪未追 setUsePaletteIndices 呼叫時機，公式以 paletteOrId 抽象之）。
