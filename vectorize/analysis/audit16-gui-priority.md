# 第十六輪全方位審計（GUI 優先）詳細修改報告

日期：2027-01-01。原版 exe/dll 未執行；證據為 strings/objdump/stylesheet、DLL 偽C、既有 analysis 報告，對照 src/main_win32.cpp、src/engine.cpp/h。
子報告：audit16-partA-pages.md、audit16-partB-behavior.md、audit16-partC-core.md（逐項表）。

## 統計（4269 項）
| 域 | 比對 | OK/一致 | 部分 | 缺口/偏離 | 無證據/不足 |
|---|---:|---:|---:|---:|---:|
| A GUI頁面/表單按鈕/stylesheet | 787 | 96 | 687 | 3 | 1 |
| B GUI行為/精靈流程 | 1272 | 1018 | 226 | 27 | 1 |
| C 核心 | 2210 | 2060 | — | 28推定偏離 | 122 |
| 合計 | 4269 | 3174 | 913 | 58 | 124 |

GUI 合計 2059 項（≥1200），核心 2210 項（≥800）。
一致性：OK/一致 3174/4269 = 約74%；部分算半分 (3174+456.5)/4269 = 約85%。
A 域 OK 率低因本輪專掃 stylesheet/原生控件形態矩陣等「部分」密集新域，非退步；B/C 一致率 80%/93%。

## A 修正（5組，main_win32.cpp）
1. QProgressBar chunk 內縮 x+2/y+2/高-4/寬域-4（border1+padding1）。
2. floating_layer pressed shiftY 1→0。
3. Update/More 高 36→32（推定標明）。
4. WizardButton hover/focus 保留 selected/recommended 綠/藍調，僅換邊框。
5. 視窗大圖示 32→48 自繪。

## B 修正（9組，main_win32.cpp）
1. QuickSave 預設目錄=輸入目錄（help 證據，攻下 audit15 未修正）。
2. 檔名欄 `..`/`C:\` 目錄導覽。
3. 選單 & 跳脫（設定名/Mrs 目錄）。
4. WM_ACTIVATEAPP 失焦 held 全清（B/V、Compare、鉛筆/平移、suppress）。
5. Tab 跳隱藏/停用控件。
6. 鉛筆 undo/調色盤 Revert 基準修正。
7. 標題還原圖片名。
8. 巢狀目錄 mkpath＋資料夾欄同步。
9. Bitmap 大數夾制＋拖放失敗還原原頁。

## C 修正（engine.cpp）
根因：GM 硬指派色把 segment id 當 palette 索引超界→hard=0，能量膨脹 CG 卡死欠平滑；GM 梯度 denom 近零爆炸 8e10。
1. GM 空 cell 硬指派色經 segPalette 映射。
2. GM 梯度 denom |denom|<1e-3 守衛（明示偏離，原版無守衛）。
3. ce_step=1 坐實註解（ContourElement ctor）。
拓撲與官方全同；擬合算法模擬官方曲線接近官方段數，差距在平滑 wiggle。

## Samples 節點 detail1（官方引用128/381/253/280）
修正前 215/379/339/245 → 修正後 221/353/330/245。
Blending -26、Transparency -9、Small +6（如實記錄，證據優先不擬合）。detail0 大幅改善（489→373等）。
ASAN/UBSAN Blending/Transparency 通過。

## 未修正（原因見子報告）
Export Bitmap 獨立頁進入、Flatten 偵測算法、stylesheet 剩餘/捲軸/DPI 內容縮放、Update/語言邊界偏離、GM 雙側投放/pair 配對/抽稀節點集合、removeRedundant pattern、completer 清單、長路徑緩衝。未 Windows 實機驗證。
