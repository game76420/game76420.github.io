# 第九輪全方位審計（GUI優先，2000+項）
日期：2027-01-01。原版 exe/dll 未執行，證據：strings/objdump/stylesheet/偽C/既有 audit。
子報告：audit9-partA-pages.md、audit9-partB-behavior.md、audit9-partC-core.md

## 統計
| 域 | 比對 | 結果 |
|---|---:|---|
| A GUI頁面/表單按鈕/文字/尺寸/顏色/狀態 | 1007 | OK667 部分280 錯誤15 缺口27 無證據18；修正20組 |
| B GUI事件/流程/快捷鍵/對話框/持久化 | 665 | OK615 部分38 缺口10 無證據2；修正18組 |
| C 核心函式/公式/常數/分支/結構 | 812 | 一致611 推定偏離93 證據不足106 查不到2；已修40 |
| 合計 | 2484 | GUI 1672（≥1200）、核心 812（≥800） |

## 重點修正
- A：WizardButton說明行序、ToggleGroupBox滿寬、control_flow左對齊、浮動框拆分、進階群高/滑桿ticks、文字色改黑、Export Options form佈局、Alt mnemonic接通
- B：WizardButton點選即前進、Reset關閉圖片、Saved fastForward直達Export、進階dirty還原/更新、Tab order、圖層可用性、剪貼簿DIB通用解碼、QuickSave流程
- C：Shared旗標坐實與AA管線順序（flatten renumber）、SubPixel進度phase、GM island parent死欄位確定no-op；Samples 225/407/2087/245（官方128/381/253/280）

## 未修正明示
stylesheet主體、Flatten Recommended算法、Export Bitmap獨立頁、Transparency flexible（flagShadow/splitFlagged特徵公式未還原）、Update/語言、批次縮圖。未Windows實機驗證。
