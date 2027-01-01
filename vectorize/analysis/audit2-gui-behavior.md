# 第二輪 GUI 行為/狀態域反編譯比對審計

方法：原版 exe 字串/訊號 slot/設定鍵 + analysis/gui-*.md 證據，對照 src/main_win32.cpp 現況；不重複 audit-gui 的 stylesheet/文字。未執行原版、未複製原廠資產/內文。

## 統計

- 比對總數：**380 項**

- OK：226
- 修正：45
- 部分：39
- 缺口：65
- 無絕對證據：1
- 不做：4

分類項數：A 頁面流程 88、B 選擇/預設 50、C 啟用/停用 43、D 快捷鍵 25、E 選單/對話框 41、F 持久化鍵 49、G 圖層/工具 39、H 進階/匯出行為 45

## 本輪修正（絕對證據）

- Working：Next 前進（22頁定義/wp_*.html/buttonStatusChanged）：進度列取代導覽列，隱藏 Back/Next/Start
- Working：Back 返回（22頁定義/wp_*.html/buttonStatusChanged）：進度列取代導覽列，隱藏 Back/Next/Start
- Working：StartOver/Reset（22頁定義/wp_*.html/buttonStatusChanged）：進度列取代導覽列，隱藏 Back/Next/Start
- Type 無 Auto 選項（僅三選定義）：原多 Auto 已移除
- Type 預設=分類器結果（Recommended 行為）：載入時分類選取
- Type Recommended 動態（分類器）：動態標示
- Export Save As 預設格式（export_format 鍵）：持久化格式
- Export 格式選取不存檔（Formats 選單）：選格式同步
- Batch Format 預設（export_format）：持久化
- Working Back/Next/Start 隱藏（QStackedLayout 進度列）：原顯示已隱藏
- Help Back 無歷史停用（backwardAvailable）：停用
- Help Next 無前進停用（forwardAvailable）：停用
- Help Contents 可用（goHome）：可用
- Save 處理中阻擋（Cannot Save While Processing）：原可存舊結果已阻擋
- Open 處理中阻擋（Cannot Open While Processing）：原可開啟已阻擋
- Paste 處理中阻擋（同上）：阻擋
- Drop 處理中阻擋（同上+start page）：阻擋/詢問
- QuickSave 無結果提示（No result available）：提示
- Drag 無結果提示（同上）：提示
- PNG 無結果提示（同上）：提示
- Save 覆寫來源阻擋（Cannot Overwrite Source）：阻擋
- QuickSave 覆寫來源阻擋（同上）：阻擋
- Ctrl-O 開啟（Import 說明 Ctrl-O）：開啟並進模式頁
- Ctrl-S 另存（Save As Ctrl-S）：依所選格式存檔
- 編輯框 Ctrl-O/S 仍作用（全域快捷鍵）：原被擋已修正
- More: Restore Defaults（選單順序）：確認後還原
- Recent Dirs 清單（tryBrowsingMruDirectory）：初始目錄開啟
- Recent Clear All（clearAllClicked→clearMruFiles）：清除項
- Format 選單 SVG（Formats）：選取
- Format EPS（Formats）：選取
- Format PDF（Formats）：選取
- Format AI（Formats）：選取
- Format DXF（Formats）：選取
- Restore 確認對話框（reset 字串）：確認
- Batch Overwrite 對話框（Overwrite Existing Files）：覆寫/跳過/取消
- Drop 非起始頁對話框（Images may only be added）：詢問回起始頁
- export_directory（exe 設定鍵字串）：登錄持久化
- export_format（exe 設定鍵字串）：登錄持久化
- size（exe 設定鍵字串）：登錄持久化
- is_maximized（exe 設定鍵字串）：登錄持久化
- 預設圖層 Vector 選取（Review 截圖）：原並排已改 Vector
- Bitmap Width 同步 Height（updateFromWidth）：長寬比同步
- Bitmap Height 同步 Width（updateFromHeight）：長寬比同步
- Bitmap Original Size 顯示（Original Size）：原圖尺寸
- Drag 跟隨格式（saveTemporaryFile）：跟隨所選格式

## 逐項清單


### A 頁面流程

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| Load Image：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 無圖時停用（截圖證據） | OK |
| Load Image：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 無圖時停用（截圖證據） | OK |
| Load Image：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Load Image：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Batch Processing：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Batch Processing：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Batch Processing：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Batch Processing：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Batch Settings：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Batch Settings：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Batch Settings：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Batch Settings：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Batch Summary：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Batch Summary：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Batch Summary：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Batch Summary：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Wizard Mode：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Wizard Mode：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Wizard Mode：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Wizard Mode：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Image Type：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Image Type：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Image Type：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Image Type：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Transparency：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Transparency：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Transparency：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Transparency：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Output Detail：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Output Detail：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Output Detail：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Output Detail：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality aa：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality aa：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality aa：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality aa：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality logo：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality logo：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality logo：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Input Quality logo：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Color Mode：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Color Mode：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Color Mode：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Color Mode：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Palette Selection fixed：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Palette Selection fixed：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Palette Selection fixed：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Palette Selection fixed：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Palette Selection adv：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Palette Selection adv：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Palette Selection adv：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Palette Selection adv：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Image Segmentation：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Image Segmentation：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Image Segmentation：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Image Segmentation：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Edit Segmentation：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Edit Segmentation：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Edit Segmentation：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Edit Segmentation：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Remove Background：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Remove Background：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Remove Background：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Remove Background：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Path Smoothing：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Path Smoothing：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Path Smoothing：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Path Smoothing：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Export single：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Export single：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Export single：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Export single：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Export adv：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Export adv：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Export adv：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Export adv：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Review：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Review：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Review：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Review：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |
| Export Bitmap：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Export Bitmap：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Export Bitmap：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Export Bitmap：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 合併頁面，非獨立頁 | 部分 |
| Working：Next 前進 | 22頁定義/wp_*.html/buttonStatusChanged | 進度列取代導覽列，隱藏 Back/Next/Start | 修正 |
| Working：Back 返回 | 22頁定義/wp_*.html/buttonStatusChanged | 進度列取代導覽列，隱藏 Back/Next/Start | 修正 |
| Working：StartOver/Reset | 22頁定義/wp_*.html/buttonStatusChanged | 進度列取代導覽列，隱藏 Back/Next/Start | 修正 |
| Working：Help 開啟 | 22頁定義/wp_*.html/buttonStatusChanged | 流程接通 | OK |

### B 選擇/預設

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| Load 三選順序 Import/Paste/Batch | 定義順序 | 同序 | OK |
| Load 預設無選取 | 截圖 | 無 | OK |
| Mode 三選 Auto/Basic/Advanced | 定義順序 | 同序 | OK |
| Mode 預設 Basic 選取 | 使用者截圖 | Basic | OK |
| Mode Recommended=Basic | 截圖/stylesheet | 藍調+建議 | OK |
| Type 三選 Photo/AA/Logo | 定義順序 | 同序 | OK |
| Type 無 Auto 選項 | 僅三選定義 | 原多 Auto 已移除 | 修正 |
| Type 預設=分類器結果 | Recommended 行為 | 載入時分類選取 | 修正 |
| Type Recommended 動態 | 分類器 | 動態標示 | 修正 |
| Transparency 三選 Leave/White/Custom | 定義 | 同 | OK |
| Transparency 預設 Leave | 定義首項/流程 | Leave | OK |
| Transparency hover 預覽 | hoveredWithButtonId | hover 壓平預覽 | OK |
| Quality High/Medium/Low 順序 | 定義 | 高/中/低 | OK |
| Quality 預設 Medium | 截圖/usually best | 中 | OK |
| Quality Recommended=Medium | 說明文字 | 藍調 | OK |
| Photo 頁標題 Output Detail | wp_photo_detail | 輸出細節程度 | OK |
| AA 頁標題 Input Quality | wp_logo_aa_quality | 輸入品質 | OK |
| Logo 頁標題 Input Quality | wp_logo_quality | 輸入品質 | OK |
| Color Mode Two/Custom/Unlimited | 定義 | 同序 | OK |
| Color Mode 預設 Unlimited | Review 截圖 | 無限 | OK |
| Two Colors=固定2色 | palette_mode | colors=2 | OK |
| Custom 進調色盤頁 | 流程 | 進附加頁 | OK |
| Unlimited=自動色數 | flexible palette | autoColors | OK |
| Review Done Reviewing | 定義 | 檢視完成進匯出 | OK |
| Review Detail 高/中/低 | 截圖 | 同 | OK |
| Review Colors Unlimited/Custom | 截圖 | 同 | OK |
| Review Skip 預設關 | checkbox | 登錄值 | OK |
| Export Save As 預設格式 | export_format 鍵 | 持久化格式 | 修正 |
| Export 格式選取不存檔 | Formats 選單 | 選格式同步 | 修正 |
| Batch Resize 預設 | 下拉選項 | 依建議（推定） | 無絕對證據 |
| Batch Type 預設 Auto-detect | 下拉選項 | 自動判斷 | OK |
| Batch Quality 預設 Auto-detect | 下拉選項 | 自動判斷 | OK |
| Batch ColorMode 預設 Auto | 下拉選項 | 自動判斷 | OK |
| Batch NumColors 預設 Auto | 下拉選項 | 自動判斷 | OK |
| Batch Transparency 預設 Auto | 下拉選項 | 自動判斷 | OK |
| Batch Format 預設 | export_format | 持久化 | 修正 |
| Adv ColorMode 預設 Pick | RadioGroup | 挑選顏色 | OK |
| Adv Sensitivity 預設 Medium | RadioGroup | 中 | OK |
| Adv AA Rejection 預設 Moderate | RadioGroup | 中等 | OK |
| Adv Cluster 預設開 | checkbox | 開 | OK |
| Adv Sharp 預設開 | checkbox | 開 | OK |
| Adv AA Engine 預設開 | checkbox x2 | 開 | OK |
| Adv Auto-Update x3 預設開 | AutoCheckBox | 開 | OK |
| Adv MinPixels 預設0 | 說明 normally 0 | 0 | OK |
| Seg 工具預設 Fill | 工具列 | 填滿 | OK |
| Bg 工具預設 Erase | 工具列 | 擦除 | OK |
| Palette Custom 上限24 | writer-part-palette | 24 停用 Add | OK |
| Palette Delete 下限2 | 同上 | ≤2 停用 | OK |
| Palette Add 白色 | 同上 | 白色 | OK |
| Quick-color 8色預設 | 色票證據 | 同色序 | OK |

### C 啟用/停用

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| Load Back 停用 | 截圖 | 停用 | OK |
| Load Next 停用 | 截圖 | 停用 | OK |
| Load Reset 可用 | 截圖 | 可用 | OK |
| Mode Back 可用 | 流程 | 可用 | OK |
| Mode Next 可用 | 流程 | 可用 | OK |
| Working Back/Next/Start 隱藏 | QStackedLayout 進度列 | 原顯示已隱藏 | 修正 |
| Working Cancel 可用 | cancel() | 可用 | OK |
| Working Cancel 按下停用+取消中 | Cancelling 證據 | 停用+文字 | OK |
| Batch Start 執行中停用 | acceptingBatchFileListEdits | 停用 | OK |
| Batch Cancel 閒置停用 | 進度框 | 停用 | OK |
| Batch Cancel 執行中可用 | cancelPressed | 可用 | OK |
| Batch Clear/Remove 執行中停用 | 清單編輯狀態 | 停用 | OK |
| Palette Add 滿24停用 | updateButtonEnabled | 停用 | OK |
| Palette Delete 無選取停用 | 同上 | 停用 | OK |
| Palette Select 無選取停用 | 同上 | 停用 | OK |
| Palette Revert 未修改停用 | paletteCustomized→setEnabled | 未接 | 缺口 |
| Compare 按住/放開 | pressed/released | 按住原圖 | OK |
| Help Back 無歷史停用 | backwardAvailable | 停用 | 修正 |
| Help Next 無前進停用 | forwardAvailable | 停用 | 修正 |
| Help Contents 可用 | goHome | 可用 | 修正 |
| Help Close 可用 | setHelpClosed | 可用 | OK |
| Seg Undo 空堆疊 | undoStackChanged | 狀態文字 | 部分 |
| Seg Redo 空堆疊 | 同上 | 狀態文字 | 部分 |
| Bg Undo 空堆疊 | isUndoAvailable | 狀態文字 | 部分 |
| Bg Redo 空堆疊 | isRedoAvailable | 狀態文字 | 部分 |
| Layers 無圖隱藏 | setHaveImage | 隱藏 | OK |
| Nav 無圖隱藏 | MainView | 隱藏 | OK |
| Zoom 無圖隱藏 | zoom_slider | 隱藏 | OK |
| Paths 無圖隱藏 | Paths checkbox | 隱藏 | OK |
| Save 處理中阻擋 | Cannot Save While Processing | 原可存舊結果已阻擋 | 修正 |
| Open 處理中阻擋 | Cannot Open While Processing | 原可開啟已阻擋 | 修正 |
| Paste 處理中阻擋 | 同上 | 阻擋 | 修正 |
| Drop 處理中阻擋 | 同上+start page | 阻擋/詢問 | 修正 |
| QuickSave 無結果提示 | No result available | 提示 | 修正 |
| Drag 無結果提示 | 同上 | 提示 | 修正 |
| PNG 無結果提示 | 同上 | 提示 | 修正 |
| Save 覆寫來源阻擋 | Cannot Overwrite Source | 阻擋 | 修正 |
| QuickSave 覆寫來源阻擋 | 同上 | 阻擋 | 修正 |
| Update 按鈕 | checkForUpdate | stub 提示 | 缺口 |
| More Options 可用 | InstantPopup | 選單 | OK |
| Recent 空清單提示 | No items in list | 提示 | OK |
| Saved Adv 空清單提示 | MRU widget | 提示 | OK |
| Recent Basic 空清單提示 | 同上 | 提示 | OK |

### D 快捷鍵

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| Ctrl-O 開啟 | Import 說明 Ctrl-O | 開啟並進模式頁 | 修正 |
| Ctrl-S 另存 | Save As Ctrl-S | 依所選格式存檔 | 修正 |
| B Bitmap 圖層 | help B/V 無 Ctrl | 切 Bitmap | OK |
| V Vector 圖層 | help B/V | 切 Vector | OK |
| Z Undo seg/bg | 工具列 Z | 兩頁皆作用 | OK |
| Y Redo seg/bg | 工具列 Y | 兩頁皆作用 | OK |
| T Revert seg/bg | 工具列 T | 兩頁皆作用 | OK |
| A Pan seg/bg | 工具列 A | 兩頁皆作用 | OK |
| D Zap/Erase | 工具列 D | 依頁作用 | OK |
| F Fill | 工具列 F | 填滿 | OK |
| X Pencil | 工具列 X | 鉛筆 | OK |
| C Color | 工具列 C | 取色 | OK |
| Esc 取消工作 | Cancel 行為 | 取消/關 Help | OK |
| 編輯框單鍵不攔截 | 文字輸入 | 不攔截 | OK |
| 編輯框 Ctrl-O/S 仍作用 | 全域快捷鍵 | 原被擋已修正 | 修正 |
| &Quick Save mnemonic | &Quick Save 字串 | 無 mnemonic | 缺口 |
| Bro&wse mnemonic | Bro&wse | 無 | 缺口 |
| &Save mnemonic | &Save | 無 | 缺口 |
| Bitmap &Export mnemonic | Bitmap &Export | 無 | 缺口 |
| Br&owse/Sa&ve mnemonic | 字串 | 無 | 缺口 |
| Save Se&ttings mnemonic | 字串 | 無 | 缺口 |
| &Improve Result mnemonic | 字串 | 無 | 缺口 |
| Recent B&asic mnemonic | 字串 | 無 | 缺口 |
| &Saved Advanced mnemonic | 字串 | 無 | 缺口 |
| Enter 確認 | enterPressed | 未接 | 缺口 |

### E 選單/對話框

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| More: About | 選單順序 | 關於對話框 | OK |
| More: Restore Defaults | 選單順序 | 確認後還原 | 修正 |
| More: Change Language | 選單順序 | 僅繁中提示 | 部分 |
| Language 重啟提示 | 字串 | 未顯示 | 缺口 |
| Update 獨立按鈕 | tooltip 證據 | stub | 缺口 |
| Recent Files 清單 | tryLoadingMruFile | 選單載入 | OK |
| Recent Dirs 清單 | tryBrowsingMruDirectory | 初始目錄開啟 | 修正 |
| Recent Clear All | clearAllClicked→clearMruFiles | 清除項 | 修正 |
| Recent Basic 清單 | quickLinkClicked | 載入設定 | OK |
| Recent Basic Clear | clearMruSettings | 清除 | OK |
| Saved Adv 清單 | MRU settings | 載入 | OK |
| Saved Adv Play | playMruAdvSettings | 未做 | 缺口 |
| Saved Adv FastForward | fastForwardMruAdvSettings | 未做 | 缺口 |
| Saved Adv Rename | renameMruAdvSettings | 未做 | 缺口 |
| Saved Adv Delete | deleteMruAdvSettings | 未做 | 缺口 |
| Saved Adv Overwrite 確認 | Overwrite Settings 字串 | 固定名無確認 | 缺口 |
| Format 選單 SVG | Formats | 選取 | 修正 |
| Format EPS | Formats | 選取 | 修正 |
| Format PDF | Formats | 選取 | 修正 |
| Format AI | Formats | 選取 | 修正 |
| Format DXF | Formats | 選取 | 修正 |
| Open 對話框濾鏡 | All Image Formats 字串 | 圖片濾鏡 | OK |
| Save 對話框覆寫確認 | OFN/Overwrite | 確認 | OK |
| Color 對話框 | QColorDialog options1 | ChooseColor | OK |
| Folder 對話框 | Browse | 選資料夾 | OK |
| About 對話框 | showAboutBox | 訊息框 | 部分 |
| Restore 確認對話框 | reset 字串 | 確認 | 修正 |
| No Files 對話框 | No Files To Process | 提示 | OK |
| Batch Overwrite 對話框 | Overwrite Existing Files | 覆寫/跳過/取消 | 修正 |
| Palette Overwrite 對話框 | Overwrite Palette Edits | 確認 | OK |
| Seg Overwrite 對話框 | Overwrite Segmentation Edits | 未做 | 缺口 |
| Drop 非起始頁對話框 | Images may only be added | 詢問回起始頁 | 修正 |
| Clipboard 無圖提示 | No image on clipboard | 提示 | OK |
| Clipboard 過大提示 | Image too large | 未做 | 缺口 |
| Bitmap 透明選 PNG | Please choose PNG | PNG 匯出 | OK |
| Batch Resize 選項2 | 下拉證據 | 2項 | OK |
| Batch Type 選項4 | 下拉證據 | 4項 | OK |
| Batch Quality 選項4 | 下拉證據 | 4項 | OK |
| Batch ColorMode 選項3 | 下拉證據 | 3項 | OK |
| Batch NumColors 選項 | %1 colors/Auto | 16/32/Auto | 部分 |
| Batch Transparency 選項3 | 下拉證據 | 3項 | OK |

### F 持久化鍵

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| export_directory | exe 設定鍵字串 | 登錄持久化 | 修正 |
| export_format | exe 設定鍵字串 | 登錄持久化 | 修正 |
| transparent | exe 設定鍵字串 | 未持久化 | 缺口 |
| minimize_on_drag | exe 設定鍵字串 | 未持久化 | 缺口 |
| scale | exe 設定鍵字串 | 未持久化 | 缺口 |
| cake_stack_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| eps_compatibility_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| shape_stroking_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| dxf_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| mru_directories | exe 設定鍵字串 | 登錄 MRU | OK |
| mru_files | exe 設定鍵字串 | 登錄 MRU | OK |
| mru_file_details | exe 設定鍵字串 | 未持久化 | 缺口 |
| num_mcu_settings | exe 設定鍵字串 | 未持久化 | 缺口 |
| num_adv_settings | exe 設定鍵字串 | 未持久化 | 缺口 |
| batch_shrink_image_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| current_directory | exe 設定鍵字串 | 未持久化 | 缺口 |
| language | exe 設定鍵字串 | 未持久化 | 缺口 |
| flatten_image_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| flatten_image_color | exe 設定鍵字串 | 未持久化 | 缺口 |
| recommended_flatten_image_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_num_colors | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_color_sensitivity | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_use_palette_aa | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_segmentation_complexity | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_min_num_pixels | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_anti_aliasing_rejection | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_cluster_colors | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_contour_smoothness | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_detect_sharp_corners | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_curve_complexity | exe 設定鍵字串 | 未持久化 | 缺口 |
| adv_use_contour_aa | exe 設定鍵字串 | 未持久化 | 缺口 |
| use_advanced_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| image_category | exe 設定鍵字串 | 未持久化 | 缺口 |
| image_quality | exe 設定鍵字串 | 未持久化 | 缺口 |
| batch_num_colors | exe 設定鍵字串 | 未持久化 | 缺口 |
| palette_mode | exe 設定鍵字串 | 未持久化 | 缺口 |
| num_palette_colors | exe 設定鍵字串 | 未持久化 | 缺口 |
| size | exe 設定鍵字串 | 登錄持久化 | 修正 |
| is_maximized | exe 設定鍵字串 | 登錄持久化 | 修正 |
| auto_palette | exe 設定鍵字串 | 未持久化 | 缺口 |
| auto_segment | exe 設定鍵字串 | 未持久化 | 缺口 |
| auto_contour | exe 設定鍵字串 | 未持久化 | 缺口 |
| skip_trouble_shooting | exe 設定鍵字串 | SkipReview 登錄 | 部分 |
| accepted_eula | exe 設定鍵字串 | 授權相關不做 | 不做 |
| product_key | exe 設定鍵字串 | 授權相關不做 | 不做 |
| user_name | exe 設定鍵字串 | 授權相關不做 | 不做 |
| user_organization | exe 設定鍵字串 | 授權相關不做 | 不做 |
| version | exe 設定鍵字串 | 未持久化 | 缺口 |
| platform | exe 設定鍵字串 | 未持久化 | 缺口 |

### G 圖層/工具

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| Bitmap 圖層切換 | setCurrentLayerToBitmap | 切原圖 | OK |
| Segments 圖層切換 | setCurrentLayerToSegmentation | label 圖 | OK |
| Vector 圖層切換 | setCurrentLayerToFills | 向量 | OK |
| Paths checkbox | setPathsVisible | 外框節點 | OK |
| 預設圖層 Vector 選取 | Review 截圖 | 原並排已改 Vector | 修正 |
| Bitmap/Vector 互斥選取 | floating_layer_button | 互斥 | OK |
| Segments 選取狀態 | layerStateChanged | 同步 | OK |
| Paths 選取狀態 | checkbox | 同步 | OK |
| Nav Up | stepUp | 平移 | OK |
| Nav Down | stepDown | 平移 | OK |
| Nav Left | stepLeft | 平移 | OK |
| Nav Right | stepRight | 平移 | OK |
| Recenter | updateCenter | 置中 | OK |
| FitZoom | setScaleToFitAndRecenter | 符合視窗 | OK |
| Zoom slider 0-300 | range 證據 | 0-300 | OK |
| Zoom 對數 0.2-24x | 公式證據 | 對數映射 | OK |
| Mouse wheel zoom | scaleChanged | 滾輪縮放 | OK |
| Drag pan | ScrollHandDrag | 拖曳平移 | OK |
| Seg Pan | 工具列 | 平移 | OK |
| Seg Zap | 工具列 | 清除區域 | OK |
| Seg Fill | 工具列 | 填滿 | OK |
| Seg Pencil | 工具列 | 塗抹 | OK |
| Seg Color | 工具列 | 取色 | OK |
| Seg Undo | 工具列 | 復原 | OK |
| Seg Redo | 工具列 | 重做 | OK |
| Seg Revert | 工具列 | 還原 | OK |
| Bg Pan | 工具列 | 平移 | OK |
| Bg Erase | 工具列 | 標背景 | OK |
| Bg Undo | 工具列 | 復原 | OK |
| Bg Redo | 工具列 | 重做 | OK |
| Bg Revert | 工具列 | 還原 | OK |
| Palette hover 框 | cellHovered | hover 框 | OK |
| Palette 單擊選/取消 | cellClicked | 選/取消 | OK |
| Palette 雙擊前進 | cellDoubleClicked→Next | 雙擊前進 | OK |
| Palette 滴管 hover | palEyeDropperHover | 即時改色 | OK |
| Palette Ctrl 混合夾24 | ctrl-click blend | running average | OK |
| Flatten hover | flattenEyeDropperHover | 預覽 | OK |
| Flatten Ctrl 混合 | eyeDropper | 未做 | 缺口 |
| Compare palette image | showPaletteImage | 顯示原圖非 palette image | 部分 |

### H 進階/匯出行為

| 項目 | 證據 | 我們 | 判定 |
|---|---|---|---|
| 進階群1 Suggested Palettes 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群2 Custom Palette 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群3 Color Mode 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群4 Palette Selection 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群5 Palette Generation 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群6 Complexity 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群7 Min Pixels 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群8 AA Rejection 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群9 Color Clustering 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群10 Auto-Update Seg 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群11 SegEdit 說明 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群12 Bg 說明 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群13 Smoothness 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群14 Sharp Corners 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群15 AA Engine 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群16 Number of Nodes 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群17 Auto-Update Vec 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群18 Improve/Save 存在/順序 | 19群建構順序 | 同序 | OK |
| 進階群19 Improve/Skip 存在/順序 | 19群建構順序 | 同序 | OK |
| Adv Colors 變更 | setAdvNumColors | 接引擎 | OK |
| Adv Sensitivity 變更 | setAdvColorSensitivity | 接引擎 | OK |
| Adv Palette AA 變更 | setAdvUsePaletteAa | 未被 readSettings 讀 | 缺口 |
| Adv Complexity 變更 | setAdvSegmentationComplexity | 接引擎 | OK |
| Adv MinPix 變更 | setAdvMinNumPixels | 接引擎 | OK |
| Adv AARej 變更 | setAdvAntiAliasingRejection | 接引擎 | OK |
| Adv Cluster 變更 | setAdvClusterColors | 接引擎 | OK |
| Adv Smooth 變更 | setAdvContourSmoothness | 接引擎 | OK |
| Adv Sharp 變更 | setAdvDetectSharpCorners | 接引擎 | OK |
| Adv Contour AA 變更 | setAdvUseContourAa | 接引擎 | OK |
| Adv Curve 變更 | setAdvCurveComplexity | 接引擎 | OK |
| Auto-Update Palette 延遲 | AutoCheckBox timer | 250ms | OK |
| Auto-Update Seg 延遲 | 同上 | 250ms | OK |
| Auto-Update Vec 延遲 | 同上 | 250ms | OK |
| Improve 跳疑難排解 | goToTroubleShootingPage | 跳匯出頁 | 缺口 |
| Save Settings 命名 | Change Settings Label | 固定預設1 | 缺口 |
| Revert Palette | revertPaletteEdits | 還原 preset | 部分 |
| Bitmap Width 同步 Height | updateFromWidth | 長寬比同步 | 修正 |
| Bitmap Height 同步 Width | updateFromHeight | 長寬比同步 | 修正 |
| Bitmap Original Size 顯示 | Original Size | 原圖尺寸 | 修正 |
| Bitmap Scale 欄 | setBitmapExportScale | 未做 | 缺口 |
| Filename completer | QCompleter | 未做 | 缺口 |
| Filename ensureValid | ensureFilenameValid | 副檔名同步 | 部分 |
| QuickSave 提示5秒 | QTimer 5000 | 5秒隱藏 | OK |
| Drag 跟隨格式 | saveTemporaryFile | 跟隨所選格式 | 修正 |
| Minimize on drag | minimize_on_drag | 勾選最小化 | OK |

## 未修正說明

- 缺口多為 MRU 設定 play/rename/delete、mnemonic、持久化鍵全集、Help/語言/更新等；無絕對證據者不擬合。
- 授權相關（EULA/product key/user）依指示不做。
- 未 Windows 實機驗證。

