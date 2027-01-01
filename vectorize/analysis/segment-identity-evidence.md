# 段身分架構證據（segment identity）

來源：`~/workspace/user/files/engine_project.dll.c`（行號指此檔）＋ DLL 本體
`.rdata` vtable 指標讀取（objdump 區段表定位）＋
`residual-seg-palette.md`、`beaches-evidence.md`、`audit4-partA.md`。
只萃取規格，不複製程式碼。
標記：【確定】偽 C 直接可讀或多處坐實；【推定】證據強但一環未直接驗證；
【查不到】靜態證據不足，註明原因。

核心結論先講：**段身分 ≠ palette label**。PixelMap 存 segment id，
segment 物件另有 `paletteIndex(+28)` 與（SubPixel 層）`colorF(+152)`；
有效色 = paletteIndex≥0 時 palette 色、否則 colorF（SubPixel）或
total mean（Pixel）。直到 `flattenTo` 才把 PixelMap 改寫成 paletteIndex，
再經 renumber 切回「同 paletteIndex 的連通元件」成為最終 region 段；
相鄰同色段在 region 層**不合併**，只在 Exporter 輸出時依顏色分組。

---

## 1. 管線呼叫順序（Segmenter::execute L77483–77898）

呼叫端：`VmController::segmentImage` L92003（buildRegions=1、export=0、
finalize 旗標 0）；`CoreEngine::classifyImage` L30679（先把 Shared+0 清 0，
buildRegions/export=0、旗標 1，不 finalize）；trainer L76772（1,1,1）。
【確定】

Shared 物件 = CoreEngine+896（Segmenter+456 指標，ctor L77215）：
`+0` byte＝使用者固定 palette 旗標（設定時寫 1，L89413；classify 清 0，
L30678）【確定】；`+4` dword＝`is_anti_aliased`（參數註冊 Core+900，
L32651）【確定】；`+8` byte、`+12` dword、`+16` dword 為未命名旗標
（+12 由設定模式寫入 L89344–89353、+16 由設定 byte 寫入 L89356；
語意【推定】+12 與 blurry/shadow 處理有關、+16 與 cluster 啟用有關，
+8 抑制 cluster；名稱【查不到】）；`+20`＝image_type_code（Core+916）。

execute 本體順序【確定，行號為呼叫點】：

1. `PixelSegmenter::initialize`（L77565）：PixelSegmentation::initialize
   把每像素 label 設為線性索引、resetRedirects、usingPaletteIndices=0
   （L65949–66004）。
2. 依 Shared 分四分支：
   - **AA（+4≠0）且固定 palette（+0≠0）**：overSegmentation(diag=0)
     L77572 → SubPixelSegmenter::execute L77582 → 若 +12≠0：
     snapColorsToPalette L77599 → flattenTo L77608 → flagShadowSegments
     L77619 → splitAndMergeFlaggedSegmentsFromBlurryImage L77632；
     若 +8==0：clusterColors（進度 id 46）L77649 → snapColorsToPalette
     L77661。
   - **AA 且非固定 palette**：overSegmentation(0) L77674 →
     SubPixel execute L77684 → 若 +12≠0：{若 +16≠0：clusterColors（id 26）
     L77703 → flattenTo L77715} → flagShadow L77727 → splitFlagged
     L77740；若 +8==0 且 +16≠0：clusterColors（id 46）L77756。
     注意此分支在 +12 區塊內**不 snap**（與固定 palette 分支不同）。
   - 兩 AA 分支共通收尾：flattenTo L77769 → SubPixelSegmenter::finalize
     L77780（釋放 SubPixel 段陣列等，L78805–78836）。
   - **非 AA 且固定 palette**：executeSingleAssignK L77785 → renumber
     L77797 → executeSingleAssignK L77809 → performDiagonalExtrusions
     L77821 → assignPaletteIndicesFromMap L77823 → updateStatistics
     L77825。不跑 overSeg/SubPixel。【確定】
   - **非 AA、非固定、use_over_seg_diag_extr（Segmenter+0）≠0**：
     overSegmentation(diag=1) L77838 → PixelSegmenter::
     clusterColorsAndGeneratePalette L77848 → updateStatistics L77857。
   - **非 AA、非固定、diag=0**：overSegmentation(0) L77870 →
     generatePaletteFromSegments L77880。
3. 共通尾端【確定】：enforceMinNumPixels L77882（mode2 一遍，見 §4；
   即 flatten/renumber 之後還會再強制合併小段）→ exportSegmentation
   （旗標 a14）L77892 → buildRegions（旗標 a13）L77894 →
   PixelSegmentation::finalize（旗標 a3==0 時）L77896。

SubPixelSegmenter::execute（L80616–80881）內部順序見 beaches-evidence §1：
initialize（含 rebuild）→ mergeLoop 遞增上限多階段 →（use24 階段）→
splitAndMergeBeaches → performDiagonalExtrusions → rebuild →
mergeLoop(own≤4) → rebuild。【確定，沿用】

VectorImage 建構【確定】：不在 segment 管線內逐次建構；CoreEngine 建構時
一次建於 Core+1168（L34349），regions 陣列由 Segmenter+472 指標持有
（ctor L77218，來源 Core+1328）。幾何填充在更晚的
`VmController::contourSmoothImage`：BoundaryTracer::execute L91160 →
ContourSmoother::execute L91161。即順序為
segment（buildRegions）→（之後的 task）BoundaryTracer → smoother →
bezier/exporter。

flattenTo 語意（L70700–70856）【確定】，這是段身分轉換的關鍵一步：
- 若 !usingPaletteIndices 或 segment[0].paletteIndex<0，先
  generatePaletteFromSegments（依每段 getColorF 量化去重建 palette、
  回填 paletteIndex，L66269–66338）。
- 逐像素把 PixelMap raw id 改寫為該段的 paletteIndex（段身分在此被
  palette label 取代；同 paletteIndex 的不相鄰/相鄰段暫時同 id）。
- updateMaxId(max(舊 maxId, palette 色數))；segment[i].paletteIndex=i
  （i<色數）。
- updateStatistics：renumber 把同 label 連通元件切成新段 id（§3），
  並保存/回填 paletteIndex；再重算統計。
故 flatten 後最終段＝「同 paletteIndex 的 4-連通元件」，
paletteIndex 由舊 label 繼承。【確定】

## 2. Segment 物件欄位全表

兩層共用基底 PixelSegment（32 bytes，陣列步距 L116722）；
SubPixelSegment 264 bytes（L116757、L116792），前 32 bytes 同基底。
vtable（DLL .rdata 讀取）【確定】：PixelSegment +0 clearStats、
+8 addPixelF、+16 getInteriorColorF；SubPixelSegment 同三槽覆寫。
Segmentation vtable：+0 getPixelSegment、+8 memoryUsed；
SubPixelSegmentation 另有 +16 getSubPixelSegment、+24 computeSegmentCost、
+32 computeBoundaryCost。

| 偏移 | 型別 | 語意 | 證據 | 標記 |
|---|---|---|---|---|
| +0 | vtable* | — | ctor L73925 | 確定 |
| +8 | int | totalPixels（全部像素數） | addPixelF ++ L105101/106182；merge 相加 | 確定 |
| +12 | float[4] | totalS：全部像素 RGBA/255 和 | addPixelF L105102–104 | 確定 |
| +28 | int | paletteIndex，−1＝無 | ctor −1 L73924；reset L66454 | 確定 |
| +32 | std::set\<int\>（48B：header+40、size+72） | boundarySet：自段 boundary 像素 ∪ 鄰段相鄰像素的線性索引，升冪 | rebuild 插入 L73654（鄰像素）、L73709（自像素） | 確定 |
| +80,+88 | qword×2 | ctor 清 0，段相關函式無消費者 | ctor L73931–932 | 查不到（疑保留/未用） |
| +96 | int | interiorCount（8/24 鄰全同段或出界的像素數） | rebuild L73736；beaches 判定 | 確定 |
| +100 | float[4] | totalQ：全部像素顏色平方和 | addPixelF L106184–190；merge 相加 L74072–777 | 確定 |
| +116 | float[4] | interior S（僅 interior 像素和） | rebuild L73737–740 | 確定 |
| +132 | float[4] | interior Q（僅 interior 平方和） | rebuild L73741–743 | 確定 |
| +148 | byte | flags：bit0 shadow、bit1 not-false-positive | 設定 L82059–82065、L84162；clearStats 清 0 L106167 | 確定 |
| +149–151 | padding | ctor 未初始化 | ctor 寫入範圍 L73919–938 | 確定 |
| +152 | float[4] | colorF：段自身參考色 | 見下 | 確定 |
| +168,+192,+216,+240 | vector\<uchar\>×4 | interior 像素逐通道 byte 值（供 median） | interiorPushBack L27457；median L19806 | 確定 |

注意基底層（PixelSegment）只有 +0..+31：無 interior/boundary/colorF；
其 getInteriorColorF = totalS/totalPixels（mean，L116671–684）。
SubPixel getInteriorColorF 直接回 colorF（L116687–697）。【確定】
PixelSegmentation 物件：+8 palette、+16 PixelMap、+24 image、+32 config、
+40 shared、+48 保存 paletteIndex 陣列、+56 其 size、+64
usingPaletteIndices byte、+72 PixelSegment 陣列、+80 其 size
（ctor L65915–928）。SubPixelSegmentation 另加 +88 pixelCostCache 陣列
持有者、+96/+100/+104 self-weight eps/penalty（0.1/0.01/1.0）、
+112 WeightsFinder、+120 connected24 byte、+128 SubPixelSegment 陣列、
+136 其 size（ctor L66355–378）。【確定】

colorF 生命週期【確定】：
- 陣列建構時 +96..+167（含 colorF/flags）**未初始化**（ctor 只寫
  +0..+95 與 +168..+263，L73919–938）；靠後續 clearStats/rebuild 賦值。
- clearStats（L106121–169）：清 total/totalS/totalQ/interiorCount/
  interior S/Q/boundarySet/interior vectors/flags/colorF=0；
  **不清 paletteIndex、不清 +80/+88**。
- rebuildSubPixelSegments（L73346–73823）：先（除非 skipRenumber 旗標）
  renumber；逐段 clearStats（skipRenumber 時保留 flags+148，
  L73508–511）；掃像素累統計；最後若「usingPaletteIndices 且
  segment[0].paletteIndex≥0」為真，colorF **不重算**（維持 clearStats
  的 0，有效色走 palette 分支，interior vectors 也不填）；否則
  interiorCount≤2 時 colorF=total mean，>2 時 colorF=interior 逐通道
  median（nth_element 索引 n/2，byte/255）（L73775–792）。
  即 colorF 是 **median（或小段 mean），不是 interior mean**。
- merge：survivor 與 loser 的 colorF/paletteIndex **都不改**（§4）。
- snap：colorF=palette 色且 paletteIndex=該索引（§6）。
- clusterColors：小段複製大段 colorF+paletteIndex（§6）。
- computeSegmentCostColorF：candidate 寫入 colorF，成本≥門檻時不還原
  （residual-seg-palette 項目 6）【確定】；呼叫端前置條件【查不到】。
- 有效色解析 getColorF（L66062–116）/getColorFRef（L66382–421）：
  paletteIndex≥0 → palette.colors[paletteIndex]；否則 Pixel 層 mean、
  SubPixel 層 colorF。【確定】

## 3. PixelMap

欄位（48 bytes，Core+248）【確定】：+0 int* data（W×H raw id）、
+8 W、+12 H、+16 存活段數（setMaxId 設 maxId+1、redirect 遞減）、
+24 int* redirects、+32 redirects 陣列 size、+40 dirty byte、+44 maxId。
（+20 未見消費者，疑 padding【推定】。）

- setSize（L20432–451）：尺寸變才重配 data；maxId=−1、存活數=0。
- setMaxId（L20472–506）：maxId 與存活數=maxId+1 一律重設；僅當
  maxId+1 ≥ redirects size 時重配 redirects 並全填 −1、dirty=0
  （舊 redirect 全失）；否則保留舊 redirects、dirty 不動。
- redirect(loser→survivor)（L21547–556）：redirects[loser]=survivor、
  dirty=1、存活數−1。不改 data。
- idOfWithReplace(k)（L22595–620）：raw=data[k]，沿 redirects≥0 跟隨到
  存活 id；replaceTo≥0 且結果==replaceFrom 時回 replaceTo。
  **無負 raw 防護**：raw=−1 會索引 redirects[−1]（UB）【確定】，
  故管線內不存在「無段像素」。
- flushRedirectsIfDirty（L22653–676）：dirty 時逐像素把 data 改寫為
  解析後 id，redirects 全填 −1、dirty=0。
- compact（PixelMap L27067–094；PixelSegmentation::compact L68602–613）：
  只把 redirects 陣列縮到 maxId+1、段陣列 resize 到 maxId+1；
  **不重編號、不改 data**。overSegmentation 尾端呼叫（L63076）。
- renumber（L70251–555）【確定】：先 flushRedirects；若
  usingPaletteIndices 且 segment[0].paletteIndex≥0，保存舊
  paletteIndex[oldId] 陣列；線性掃像素，對每個未處理（≥0）label 做
  同 label floodFill（4-連通【推定，neighbors4 表為 .bss 執行期初始化，
  沿用 audit4 #38/#96】）寫入 ~newId，newId 依掃描首次出現順序遞增；
  每元件把舊 label 的 paletteIndex 依序入列；updateMaxId(newCount−1)
  後依序回填新段 paletteIndex。非 palette 模式不保存/回填
  （段物件 paletteIndex 為殘值，靠後續 assign/generate 覆寫）。
  updateStatistics（L70587–686）= renumber + 逐段 clearStats +
  逐像素 addPixelF（只 total 統計；SubPixel 段的 interior/boundary
  統計由 rebuild 另行建立，updateStatistics 不建）。
- 透明像素【確定】：段層無任何 alpha 特殊處理——alpha 是完整第四通道
  參與 variance/mean/median/palette/snap/cluster；每像素必屬一段，
  無 −1 段。透明只在輸出層以顏色 alpha 呈現（region colorUc 含 alpha，
  §5）；Writer 是否跳過 alpha=0 region 本輪未查【查不到，屬 writer 域】。

## 4. mergeSegments 兩層語意差異

共同點【確定】：redirect(loser→survivor)；統計相加到 survivor、
loser 統計清 0；**paletteIndex 與 colorF 兩邊都不繼承/不更新**——
survivor 保留自己原值，loser 保留殘值（之後靠 renumber/rebuild/snap
刷新；rebuild 的 clearStats 會清 colorF 但不清 paletteIndex）。

Pixel 層（PixelSegmenter::mergeSegments L62502–528）【確定】：
survivor=中心段、loser=鄰居段（considerMergeAndSwap 方向，audit4 #25）；
只搬 totalPixels/totalS。無 boundary/interior 概念。
enforceMin mode2 亦用此（小段併入中心段方向同上）。

SubPixel 層（SubPixelSegmentation::mergeSegments L74012–169）【確定】：
呼叫方向 mergeSegments(neighbor, own)，**survivor=鄰居段、own 被併**
（considerMerge L79289–312，residual 項目 6）。搬移：
total/totalS/totalQ、interiorCount/interior S/interior Q 全相加；
loser 清 total/totalS/interiorCount/interior S/Q（**totalQ 未清，殘值**，
L74070–790）。接著以 survivor 呼叫 vtable+32 computeBoundaryCost
（更新 boundary pixel cost cache，非更新 colorF；vtable 讀取坐實）。
再把 loser boundarySet 逐顆 insert 到 survivor boundarySet；
insert 成功（新像素）且該像素現已 interior（isInterior，鄰居口徑依
connected24 旗標 +120）者，從 survivor boundarySet 移除並把該像素
計入 survivor interior 統計（count/S/Q，L74109–153）。最後清空 loser
boundarySet。loser 的 interior vectors、flags、colorF、paletteIndex
不搬不清。【確定】

## 5. 最終 region/shape 顏色與同色相鄰段

buildRegions（L77243–458）【確定】：regions 陣列大小=maxId+1，
逐 id 0..maxId（含已 redirect 的死段，不檢查存活）建 144-byte region：
+0=segment.totalPixels、+16=segment.paletteIndex、
+20=colorUc（getColorUc：getColorF 後逐通道 (int)(c*255+0.5)，
L66127–141）、+72=−1、+136=INT_MAX，其餘清 0。
即 region 顏色在 buildRegions 當下由有效色（paletteIndex 優先、
否則 colorF/mean）量化定版，之後段再變不影響 region。

同 paletteIndex 相鄰段【確定】：
- flatten+renumber 後，相鄰同 paletteIndex 像素已屬同一連通元件段，
  故「相鄰同色不同 region」在 AA 主路徑只剩 enforceMin 合併或
  非 flatten 路徑造成的情形；region 層本身不做同色合併，
  BoundaryTracer 逐 region id 追蹤邊界（L11512–618，region+32 為
  已追蹤旗標【推定】），相鄰 region 共享邊、各自成 shape。
- Exporter::groupRegionsByColor（L35185 起）依 region+20 colorUc
  把 region id 分組（map color→vector\<id\>，L35297–35345），
  輸出時同色多 shape 歸同一 fill 群組，但幾何不合併。【確定】
- 死段 region（totalPixels=0）仍存在於陣列；BoundaryTracer 以像素
  id 掃描追蹤，死段無像素故不產生邊界【推定】；Exporter 分組是否
  過濾空 region 本輪未查【查不到】。

## 6. snap 門檻與 clusterColors 條件

snap【確定】：snapColorsToPalette（L78765–776）恆傳門檻 0 給
snapColorsToPaletteLoop（L78567–756）；全檔無其他呼叫端。
Loop 是**逐像素**掃描（y/x，idOf 解析），非逐段：段 paletteIndex≥0
或 interiorCount < 門檻（0 時永不成立）跳過；否則在 palette 中找與
colorF 四通道平方距離最小者（float 累加、嚴格小於才更新、同距取先
出現），寫 paletteIndex 與 colorF=palette 色。無距離上限——再遠也
snap 到最近色。故 snap 後所有「有像素的段」paletteIndex≥0；
無像素死段不被造訪、保留殘值。呼叫時機見 §1（固定 palette 分支
SubPixel execute 後、及 cluster 後再 snap 一次；非固定分支僅
cluster 後的 snap 在 +8==0 時發生，+12 區塊內不 snap）。

clusterColors（SubPixel，L79327–661）【確定】：
- big 段＝interiorCount>2，依 (interiorCount,id) 排序取最大 100 個
  （populateBigSegmentIds L21757–，由大到小）。
- small 段＝interiorCount≤2（含死段），逐段：門檻 =
  computeSegmentCost(small, ref=−1) − color_cluster_margin
  （SubPixelSegmenter+8 float，preset 0.1，註冊 L32855）；
  依序對每個 big 段算 interiorCost(small, ref=big)，< 現門檻時再加
  boundaryCostUpTo(small, ref=big, upTo=門檻−interior)；
  總成本嚴格 < 現門檻才更新最佳 big 與門檻（即須比自身成本低
  超過 margin，且逐候選收緊）。
- 最佳 big ≠ 自身時，把 big 的 colorF 與 paletteIndex 複製到 small 段
  （L79642–646）。不移像素、不 merge、不改統計。
- 呼叫條件見 §1；參數 26/46 只是進度 step id，非門檻。
Pixel 層對應物 clusterColorsAndGeneratePalette（L63128 起）：
big/small 以 totalPixels≤9 為 small【確定，L63313/63496 附近】，
其後產生 palette；細節本輪未深挖【查不到完整公式】。

## 7. 可實作子集建議（依段身分架構還原優先序）

1. **先立段身分骨架**【確定規格齊全】：PixelMap（data/redirects/
   maxId/dirty/flush/compact）＋ segment 物件（total/totalS/totalQ/
   interior 三統計/boundarySet/flags/colorF/paletteIndex）＋
   renumber 保存 paletteIndex。產品銜接的透明段（seg=−1）與原版
   「無無段像素」衝突，須在入口把透明像素也成段、出口再濾除，
   不要讓 −1 進 idOf。
2. **rebuild 語意**【確定】：clearStats 不清 paletteIndex；colorF=
   interior median（≤2 mean）；usingPalette 時 colorF 不重算；
   boundarySet 含鄰段像素。此為 snap/cluster/merge metric 的前置狀態。
3. **merge 兩層方向與不繼承**【確定】：Pixel survivor=中心、
   SubPixel survivor=鄰居；colorF/paletteIndex 不更新；
   SubPixel boundarySet 合併＋新 interior 像素轉帳。
4. **snap＋cluster＋flatten 順序**【確定】：依 §1 分支表；
   snap 無距離門檻、逐像素造訪；cluster margin=0.1、big 上限 100、
   small interior≤2；flatten 改寫 label→paletteIndex 後 renumber
   切連通元件；其後 enforceMin 再合併小段；buildRegions 定版顏色。
5. **region 不合併同色、Exporter 依 colorUc 分組**【確定】：
   輸出 shape 數＝region 數（扣空 region），fill 群組依量化色。
6. 未解、實作時須標推定：Shared+8/+12/+16 語意名稱、segment+80/+88、
   Pixel clusterColorsAndGeneratePalette 公式、Writer 空/透明 region
   過濾、floodFill 連通表值（4-連通為推定）。
