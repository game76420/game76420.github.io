# 第八輪審計子域 A（GUI 新域）

範圍：stylesheet 逐控件套用、合併頁拆分（Batch 三頁／進階 19 群／Export adv）、
剪貼簿預覽、Current Palette、Recommended 動態。
證據：原版 exe 字串抽取（未執行原版）、`updateClipboardPixmap` 反組譯、
moc setter 字串、`analysis/gui-*.md`、`audit6/7`。對照 `src/main_win32.cpp` 逐項修正。
與平行子域 audit8B 同改一檔，導覽接線（拆頁 Next/Back、批次完成跳摘要、
Export adv 儲存設定 handler、Current Palette 點擊）由 audit8B 完成，本域補
stylesheet 自繪、拆頁 visibility/位移/標題、剪貼簿、Recommended、Current Palette 顯示。

## 統計表

stylesheet 全文抽取：34 條字串、127 條 rule、111 個 unique selector、
489 個 unique（selector, 宣告）。

| 域 | 比對項 | 已套用/正確 | 本輪修正 | 缺口/無證據 |
|---|---|---|---|---|
| stylesheet 宣告（unique） | 489 | 421 | 見下逐類 | 68 |
| 合併頁拆分 | 25 | 3 | 18 | 4 |
| 剪貼簿預覽 | 9 | 1 | 7 | 1 |
| Current Palette | 6 | 1 | 4 | 1 |
| Recommended 動態 | 11 | 2 | 6 | 3 |
| **合計** | **540** | | | |

stylesheet 68 項未套用構成：ToggleGroupBox 清單形態（Recent/Saved 本程式為選單，
非清單列）約 22、CustomElidedLabel/SettingsLineItemWidget 列背景 8、
LabelLink hover brown 4、TroubleShootingItem alert 歸屬 6、Drag 背景圖
（不用原廠圖）3、directory_browse_label 等單點 6、min-width 違規未改寬 9、
其餘動態組裝片段歸屬推定 10。

關鍵前提：stylesheet 中**完全沒有** QCheckBox／QRadioButton／QComboBox／
QLineEdit／QListWidget／QScrollBar／QMenu／QSpinBox 規則（grep 計數 0）。
這些控件維持 Win32 原生外觀即忠實（Qt 預設樣式），不自創樣式；
只有有規則的類別才 owner-draw。

## stylesheet 逐類判定與修正

共通狀態機（QPushButton／CustomToolButton／WizardButton／control_flow_button）：
預設 border 1px rgb(140,140,140)、漸層 245→200、padding 3；
`:checked` 純 orange (255,165,0)；`:hover:!checked` 漸層 255→190＋border 2px orange；
`:focus:!checked` 同漸層＋border 2px green (0,128,0)；
pressed 內容右下位移 1px、`:hover:pressed:checked` orange＋border 2px 140、
pressed 未 checked 漸層反轉 200→245。**無 `:disabled` 規則**，背景照常、
文字灰 128 為 Qt 預設推定。

本輪實作（`drawButtonFace`／`drawSmallButton`／`hoverProc`／`comboProc`）：

- 所有 BS_PUSHBUTTON／BS_DEFPUSHBUTTON／BS_PUSHLIKE toggle 改 BS_OWNERDRAW，
  套上述狀態機；hover 以 TrackMouseEvent＋prop 追蹤（ODS_HOTLIGHT 不可靠）。
- owner-draw toggle 無自動切換，WM_COMMAND 手動反轉（滴管取色讀 BM_GETCHECK 需要）。
- 圓角：一般 4、control_flow（Start/Back/Next）10、toggle 標題
  （Recent/Saved）5、WizardButton 10、標題框 5、進度條 3/chunk 2、
  zoom handle 6、floating_toolbar 6。
- More Options：padding-right 14＋自繪三角 indicator 8x8 right 8。
- ComboBox 下拉面以 menu_tool_button 形態自繪（padding-right 8、indicator
  right 4、dropped=pressed、focus 綠框、hover 橘框）；彈出清單無規則，維持原生。
- WizardButton：[selected] 漸層 245→(207,255,207)、[recommended]
  (201,221,255)→200、雙態 (201,221,255)→(207,255,207)；hover/focus 蓋過
  recommended 藍調；disabled 保留 selected/recommended 漸層＋灰字；
  pressed 內容（含圖示框、文字、建議/已選取標籤）位移 1px。
  `:checked` 橘與 [selected] 優先序無證據，WizardButton 不套橘（維持綠調）。
- CustomGroupBox（進階 19 群）：改 STATIC SS_OWNERDRAW，漸層 240→210、
  radius 10、border 140、標題牌 left 11／padding 2,7／radius 5／bg 240、
  disabled 標題灰。建立序在內部控件前，z-order 不遮擋。
- QProgressBar（Working 兩條）：改 SS_OWNERDRAW，bg 245、border 140、
  radius 3、padding 1、chunk radius 2 四段綠漸層
  (171,237,172)→(40,210,43) stops 0/.3/.7/1、中央黑字百分比；
  值改 `g_workPct[]`＋`setWorkBar()`（全檔 PBM_SETPOS 已替換）。
- Drag 標籤：SS_OWNERDRAW，border #8f8f91、文字置於 padding-top 56 處、
  自繪圖形（不用原廠圖）、disabled 灰；dragProc 拖曳行為保留。
- QSlider#zoom_slider：NM_CUSTOMDRAW 自繪 groove（寬 3、border #999999、
  漸層 #B1B1B1→#C4C4C4）與 handle（radius 6、對角漸層 #b4b4b4→#8f8f8f、
  border #5c5c5c、hover border 2px orange 且高 14→12、pressed border 1px）。
  水平滑桿無規則，維持原生。
- sidebar rgb(180,180,180) 僅左邊框；內層 WizardPage 漸層 246→215 內縮；
  QScrollArea#scroll_area border 1px 140。
- floating_toolbar 框（導覽+zoom、圖層）：180 底、border 140、radius 6。
- 無圖預覽底色改 central_widget rgb(245,245,245)（原白）。
- Help 按鈕 checkable：checked 同步 g_helpVisible（橘）。
- Prompt 對話框：QDialog 漸層 246→215、確定/取消 owner-draw＋hover、
  靜態文字透明底。
- 批次清單移除 WS_VSCROLL（QListWidget 捲軸關閉證據）。

未套用（明示）：min-width 80 違規控件（nav 34 為 floating 例外、調色盤
+/- 26、help 72）改寬會破版面，只列不改；mnemonic Alt 啟動未接
IsDialogMessage（& 底線已由 DrawText 呈現）；ToggleGroupBox 清單形態、
ElidedLabel 列、LabelLink hover、TroubleShooting alert 歸屬見統計表。

## 合併頁拆分

- **Batch 三頁已拆**：控件以 base y 分區 Processing（y<592）／
  Settings（640≤y<1018）／Summary（y≥1018），y592 重複「批次紀錄」
  標籤不屬任一頁恆隱藏；位移 −516／−894；標題批次處理/批次設定/批次摘要；
  Summary Next 停用；捲動範圍扣位移；拆頁切換捲動歸頂。
  Next/Back 切頁、進批次重置、完成跳摘要由 audit8B 接線。
- **進階 19 群已拆三頁**：群 1–5 調色盤／6–12 分割／13–19 平滑+改善
  （群順序證據 gui-missing-pages §4）；建立時標記每控件所屬群
  （g_advCtrlGroup）與群頂 y（g_advGroupTop），refreshLayout 以群首頂
  位移至 124＋visibility 過濾；標題調色盤選擇/影像分割/路徑平滑；
  進階色票浮層僅第一頁顯示。Next/Back 切頁由 audit8B 接線。
- **Export adv 不能完整拆**：single/adv 版面差異查不到證據
  （gui-missing-pages 明列）。部分實作：來源為進階時標題「匯出結果（進階）」
  ＋「儲存設定(&T)」按鈕（adv settings_toggle 對應，僅 adv 顯示，
  handler 同進階群 18）。Export Bitmap 獨立頁流程證據不足，
  維持匯出頁內區段，列缺口。

## 剪貼簿預覽（98x29 更正）

反組譯 `updateClipboardPixmap`（0x1400698e0）證據：

- **W×H > 2,000,000 → 過大佔位**（cmp 立即數 0x1e8480，確定）。
- 縮圖 `scaled(QSize(90,58), KeepAspectRatio, Smooth)`（常數 VA 0x1400c6a48）。
- 無圖分支停用整顆按鈕；有圖/過大啟用。
- **先前「98x29」歸屬錯誤**：正確縮圖框 90×58；佔位文字 rect 為
  (0,35,97,61)。佔位字體 Arial weight 400，字級參數 7 歸屬推定。

實作 `updateClipboardPreview()`：CF_DIB（24/32bpp 降採樣建 max 90×58
Bitmap）與 CF_HDROP（GDI+ FromFile 同門檻）；WM_CREATE 與
WM_CLIPBOARDUPDATE 更新（dataChanged 對應）；Paste 按鈕 Enable = 有圖或過大；
圖示繪製三態：縮圖疊剪貼簿圖／「圖片太大 無法顯示」／「剪貼簿 沒有圖片」；
WM_DESTROY 釋放縮圖。非 24/32bpp DIB（如 8bpp 調色盤）不建縮圖，
按鈕停用，列缺口。

## Current Palette

證據：字串 `Current Palette`；Review 頁 Improve Result 群組含色票
（影片對照）；writer-part-palette-gui：QGridLayout spacing 3/margins 0、
checker 背景、標籤 `Current Palette (change):` linkActivated 跳回調色盤頁（推定）。

修正：Review（step4）新增「目前調色盤（變更）」標籤（LabelLink blue，
WM_CTLCOLORSTATIC 特判）＋下方色票 24×24 pitch 26、8/列、最多 24、
checker 底（色票尺寸沿用 Custom 規格，歸屬推定）；點擊跳調色盤頁
（audit8B 接線，paletteFrom=4）。原僅 basic step2／進階底部有色票。

## Recommended 動態

證據：moc 只有四個 setter——setRecommendedImageCategory／
setRecommendedImageQuality／setRecommendedPaletteMode／
setRecommendedFlattenImageMode。**無 setRecommendedWizardMode**。

修正：

- 移除 IDC_MODE_BASIC 與 IDC_DETAIL_MED 硬編碼 Recommended
  （audit7B 曾標 OK，無絕對證據）。
- `finishLoadImage(name, ext)` 改用引擎 `classifyImageEx(img, ext)`
  （type, quality 五組合證據），quality 即 detail 檔位：
  推薦並預選 type 與 detail（預選為 prepopulate 推定）；
  loadImage 傳副檔名（保留原大小寫，分類器大小寫敏感）；貼上 ext 空。
- `syncPaletteFromResult()` findPalettes 後接決策樹：
  `recommendedValid` 時 g_recommendedColorMode = paletteMode
  （0 兩色／1 自訂／2 無限，與顏色模式頁對齊），藍調標示。
- Flatten Recommended 計算方式無證據（僅 setter＋設定鍵），
  不自創啟發式，透明度頁不標，列缺口。Wizard Mode 同理不標。

## 驗證

zig 編譯通過（指定指令，產出 /tmp/a8a.exe 2.36 MB）。
過程中修復 audit8B 一行註解吞碼（Current Palette handler）導致的
else-if 鏈斷裂。**未 Windows 實機驗證**：owner-draw hover/pressed、
combo 自繪面、zoom custom draw、拆頁位移、剪貼簿縮圖皆待實機確認。
