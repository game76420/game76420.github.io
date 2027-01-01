# 第五輪審計：核心代碼再深挖（audit4 未修五項）

日期：2027-01-01。範圍：PROGRESS 表、平滑幾何插值、neighbors4
表序、background 逐 shape、palette 真找。原則：絕對證據才做、
不擬合、不複製反編譯程式碼、不用原廠資產。子報告：
audit5-part-progress.md（415 項比對）、audit5-part-smooth.md、
audit5-part-neighbors.md、audit5-part-background.md、
audit5-part-palette.md。合計比對 ≥415 項（僅 PROGRESS 一域），
其餘四域另計表值/呼叫點/槽位/狀態機逐項。

## 已實作（絕對證據）

1. **neighbors4 表序**：`segmentPixels` 方向陣列改
   (1,0),(0,1),(-1,0),(0,-1)。舊序右/左/下/上使
   mergeAndSwapLoop mode0/2 前二取到右/左，垂直鄰接永不
   merge/swap、enforceMin 不合併上下小段（結果級 bug）。
   其餘 9 處經逐處坐實不改（原版混用自訂序/neighbors8，
   「表序統一」不應做）。
2. **advanced 平滑幾何插值**：Settings 新增
   advanced/contourSmoothness(1-12,reset6)/useContourAa(reset1)；
   八組 min/max 表 .data 實讀，prior 與 length 同時覆寫、
   皆 float 取整，measurement/prior type 連帶覆寫；basic
   完全忽略。GUI Less 左 More 右、pos 直傳、群15 aa-cont
   獨立欄、群5 aa-pal 接上；CLI `--smooth 1-12` +
   `--contour-aa`；刪除原版不存在的 smooth≤0.001 直線分支
   與 basic 滑桿倍率。明示偏離：底 preset 未換
   EP_LOGO_MED_AA、det-c 連帶覆寫未含、API clamp [1,12]、
   舊存檔 pos 語意翻轉未遷移、`double smooth` 欄位保留相容
   但引擎不再讀取。
3. **PROGRESS 表**：173 筆逐筆移植 + computeProgress
   B1-B28 公式 + ProgressTracker（三元組去重、pct 換算、
   finalize 100）；階段對映 palette task4（逐 k/doKMeans）、
   segment task3（overSegmentation/SubPixel phase3/7/12/16/23）、
   smooth task5 CSM、fit task6 BZF（chain 比）。各階段獨立
   task、百分比跨階段重置（原版語意）。明示安全偏離：
   查表邊界檢查回 -1（不複製越界讀鄰表）、ratio 分母≤0
   滿格、SubPixel/smooth phase 映射為推定對映。
4. **background 逐 shape**：shape=label 4-連通 component
   掃描序賦號，ColorPath 逐 shape（shapeId/label/pixelCount）、
   Result.pixelShapeId、Chain compRight/compLeft、paths 改
   掃描序、regionCount=numShapes、DXF countShapes=paths 數。
   GUI 改 ExporterSettings 等價狀態：bitset + undo/redo
   list 無上限逐筆 toggle、setNumShapes 保留 bits 前綴且
   reset 不清 bits（redo:=undo 複本）、Erase 查 pixelShapeId。
   自動候選原版不存在，保留為產品擴充 overlay（邊框最多
   shape、門檻自創明示、不進 undo）。推定：label component
   代替 segment（相鄰同 palette 異 segment 合併）、Revert
   序列、Erase 純像素查表（無環驗證/鄰近搜尋）。
5. **palette 真找**：引擎 API `findPalettes(img,st,minK,maxK,
   cache,progress)` 回 25 槽 PaletteSearchResult（valid/
   colors/score/rawScore/logCost/penalty/clusterWeights）；
   只真找 invalid 槽、範圍恰 (2,12) 決策樹+標記覆寫
   （選中 0/flexible argmin 0.75/其餘 1.0、argmin 取 2..24）。
   GUI 建議清單改真找 k=2..12、Add Additional 真算一槽至
   k=24、score<0.5 自製雙箭頭、單擊套用/雙擊前進；
   敏感度改 use16/use26 旗標組合（Low(0,1)/Med(1,1)/
   High(1,0)），刪除自創 cost 三檔與 cluster cost×0.5。
   明示偏離：flexible 下游未還原（auto 路徑仍 argmin 選 k
   分割）、入口 clamp 2..24、初始預選列推定。

## 量化驗證

官方 Samples 自動模式（CLI，修正後）：

| 樣本 | 顏色/路徑(shape)/節點 | 官方 segments | audit4 基準節點 |
|---|---|---|---:|
| Logo With Blending Small | 2 / 8 / 233 | 128 | 233 |
| Logo With Blending | 6 / 15 / 507 | 381 | 485 |
| Logo With Transparency | 4 / 5 / 382 | 253 | 364 |
| Logo Without Blending | 2 / 8 / 245 | 280 | 245 |

節點上升主因 neighbors4 修正後垂直鄰接開始參與
merge/swap（正確行為，非退步擬合）。進度序列實測：
palette 逐 k 爬升至 100、segmentation 依 SEG 表、
smoothing/fitting 依 CSM/BZF 表，各 task 起訖與表值一致。
palette API 實測（Blending Small）：mode0/num2/argmin2、
k=2 score 0、其餘 1.0、追加 k=13 真算 13 色 raw score。
advanced 平滑實測 s=1/6/12 節點 235/219/227（s=6 非中性）。
zig 交叉編譯 GUI 通過（2.2MB，/tmp 驗證未覆寫交付 exe）。
未做 Windows 實機驗證。

## 殘餘未做（無絕對證據/架構級，不擬合）

- flexible（mode2）分割本體、token 快取全套、det-c/
  EP_LOGO_MED_AA 底 preset 連帶覆寫、shapeIndexAtPoint
  環驗證+鄰近搜尋、task2/task8 GUI 語意、STATUS_MAP。
- 同期平行審計亦在改 engine.cpp/main_win32.cpp，節點變化
  不能全歸因本輪；改前皆重讀最新檔、精確字串最小化套用。
