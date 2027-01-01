# 第十九輪全方位審計（GUI優先）詳細修改報告
日期 2027-01-01。子報告 audit19-partA/B/C.md 逐項表。
## 統計
|域|比對|OK/一致|部分/推定|缺口/證據不足|
|A GUI頁面/表單按鈕/stylesheet|1263|1047|213|3|
|B GUI行為/精靈流程|1950|1656|266|28|
|C 核心|881|837|30|14|
|**合計**|**4094**|**3540**|**509**|**45**|
一致性 3540/4094≈86.5%，部分算半分≈92.7%。GUI合計3213項。
## 精靈流程專章
B域96項逐頁表 Load→Mode→Type→Transparency→Color Mode→Palette→Quality→Working→Review→Export+Advanced/Batch，三模式分支、Back/Next/Start、條件頁、Skip/fastForward，證據 exe strings control flow 複核。部分7項證據未分離不自創。
## 修正
A 5組：menu_tool pressed邊框#8f8f91、瀏覽鈕menu_tool偵測、indicator origin、GroupBox title box-model、Drag標籤/EDIT邊框。
B 8組：全自動重置無限顏色、調色盤雙擊、鉛筆未改色不重建、Restore殘留、Bitmap/QuickSave/批次副作用順序、批次Ctrl+A。
C 4項：advanced aa-cont連動is_anti_aliased、puncture/enabled+det-c、curve stat thresh公式（移除自創pow2）、flattenAlpha精確公式。
## 節點
133/397/320/245（官方128/381/253/280），basic不變，ASAN通過。Transparency拓撲/顏色全對，多餘段集中黑環，上游輪廓偏差未坐實不擬合。
## 未修正
Flatten偵測算法、Export Bitmap頁id20進入、DPI/捲軸、Update/語言、7個核心函式有呼叫者未坐實。未Windows實機驗證。
