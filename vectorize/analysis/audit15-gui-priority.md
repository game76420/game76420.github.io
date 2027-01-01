# 第十五輪全方位審計（GUI 優先，2000+ 項）詳細修改報告

日期：2027-01-01。原版 exe/dll 未執行；反組譯/strings/stylesheet/偽C 證據對照 src/main_win32.cpp、src/engine.cpp/h。不複製原版程式碼/圖示/長文字，修正皆原創實作。
子報告：audit15-partA-pages.md、audit15-partB-behavior.md、audit15-partC-core.md（逐項表）。

## 統計（合計 3600 項）
| 子域 | 比對 | OK/一致 | 部分/推定 | 缺口/證據不足 | 無證據 |
|---|---:|---:|---:|---:|---:|
| A GUI頁面/表單按鈕/stylesheet | 975 | 515 | 456 | 3 | 1 |
| B GUI行為/精靈流程 | 1139 | 950 | 165 | 23 | 1 |
| C 核心 | 1486 | 1221 | 32 | 233 | - |
GUI 合計 2114（≥1200），核心 1486（≥800）。

## GUI 修正
A 9組：按鈕/combo內容框border+padding、Bitmap disclosure toggle形態、MRU列、DirBrowse高26+NCPAINT邊框、Units列高20、smallBtn高32、DPI PMv2+WM_DPICHANGED+minTrack縮放、Help/prompt按鈕高32。
B 6組：Saved設定序列化補9鍵（flatten/類型/品質/顏色模式等 objdump逐鍵坐實）、Flatten Recommended機制接通（偵測算法未分離不自創）、圖層suppress殘留、QuickSave保留名/尾隨正規化、寫檔短寫刪截斷檔、Export Bitmap id20複核（進入路徑仍無證據維持disclosure）。

## 核心修正（region環=元件外環，audit14 wedge爆炸結案）
證據：BoundaryTracer逐segment只trace一次、GM總轉角+2π、island parent；洞側環變體重現爆炸證根因。
修正：anti環只留面積>0外環、prior逐外環triple、anti prior逐外環、puncture逐外環中心、air逐外環、段統計float型別。已修35項。
Samples節點 detail1：215/379/339/245（基準203/393/342/249，官方128/381/253/280）。Blending接近官方，Small略升如實記錄，證據優先不擬合。ASAN/UBSAN通過。

## 未修正（逐項原因見子報告）
Flatten偵測算法、Export Bitmap獨立頁進入、Update/語言（邊界偏離）、DPI內容未縮放、stylesheet剩餘、GM crumb雙側、label alpha、pixelCost stale、removeRedundant、puncture type3/bit3。未Windows實機驗證。
