# 頁面元件齊全度稽核（原版證據 vs main_win32.cpp）

## 先更正頁數
頁面定義函式 `0x140007560–0x1400133a7` 開頭 `mov $0x16,%ebx`（22），
字串 xref 依序還原出 **22 頁**（20 個 wp_*.html + Export Bitmap + Working，
後兩者無 help 檔字串）。先前「24 頁」說法無證據支持，本稽核以 22 頁為準；
若另有 2 頁在其他函式建立，查不到、不編造。
選擇項共 27 個（與先前一致：3+1+1+3+3+3+3+3+3+1+2+1=27，含批次/匯出）。

共通元件（每頁）：標題框 #babbd9 margins 8/5/8/5、Help 按鈕、
提示標籤、選擇項 VBox spacing 3、WizardButton 高 100 圖示框 104×92、
sidebar 寬 357、底部 Start/Back/Next、QScrollArea。
我方：標題框✓ Help 按鈕✓（功能 stub）提示✓ 大按鈕✓ sidebar 357✓
導覽三顆✓ QScrollArea✗（無捲動，長頁會溢出）Recommended/Selected
標籤△（只有已選取、無推薦藍調）原版圖示✗（自繪圖形，依指示不用原圖）。

## 逐頁對照
圖例：✓有 △部分/ stub ✗缺

### 1 Load Image（wp_load_image.html）部分
原版：Import from Folder✓ / Paste from Clipboard△按鈕有功能 stub /
Batch Processing△stub / 剪貼簿預覽 98×29✗ / Recent Folders△stub /
Recent Images△stub / Update△stub / More Options△stub（無選單）/
拖放虛線框+36px 文字✓
### 2 Batch Processing（wp_load_batch.html）未做
Add Images 選擇項、檔案清單（最小高 180、Clear all/Remove selected）、
Recent Folders/Images。我方僅載入頁一顆 stub 按鈕。
### 3 Batch Settings（wp_batch_settings.html）未做
Vectorization Settings 表單（FormLayout 10/3，六個下拉：Resize Policy/
Image Type/Image Quality/Color Mode/Number of Colors/Transparency）、
Export Folder and File Format、Saved Advanced Settings。
### 4 Batch Summary（wp_batch_summary.html）未做
Show Export Folder 選擇項、Batch Processing Log。
### 5 Wizard Mode（wp_wizard_mode.html）部分
Fully Automatic✓ Basic✓ Advanced✓ 三大按鈕；Recent Basic Settings△stub /
Saved Advanced Settings△stub（無清單控件）。
### 6 Image Type（wp_image_type.html）部分
Photograph✓ Artwork with✓ Artwork without✓；我方多一顆「自動判斷」
（原版無此選擇項，分類結果以 Recommended 標示，我方無推薦標籤）。
### 7 Transparency（wp_transparency.html）未做
說明長文標籤、Leave Transparent/Flatten to White/Flatten to Custom Color、
hover 預覽、扁平顏色選擇（色票 28×26 grid spacing 3/1）。
### 8 Output Detail（wp_photo_detail.html）部分
High/Medium/Low✓（與下兩頁共用同一步驟 UI，標題/說明未依類型切換，
原版 fidelity/complexity 說明文字未照抄）。
### 9 Input Quality logo_aa（wp_logo_aa_quality.html）部分
同上；artifacts/degraded/sharp 說明未區分。
### 10 Input Quality logo（wp_logo_quality.html）部分
同上（標題字串重用 Input Quality）。
### 11 Color Mode（wp_palette_mode.html）部分（弱）
原版 Two Colors/Custom Colors/Unlimited Colors 三大按鈕；
我方步驟 2 是「自動顏色數 checkbox + 顏色數滑桿 + 色票繪製」，
無三選擇項，僅 Review 頁有 Unlimited/Custom 兩顆小按鈕。
### 12 Palette Selection fixed（wp_fixed_palette.html）部分（弱）
Custom Palette 色票格 28×26✗（僅繪製色票、不可點）、Eye Dropper✗、
Select Color✗、Palette List 高 311✗、Add Additional Palette✗、
Suggested Palettes/Compare/Revert✗。
### 13 Palette Selection adv（wp_adv_palette.html）部分（弱）
同上 + Palette Generation（Number of Colors 數值列、Color Sensitivity
Low/Medium/High、Use AA Engine、Auto-Update Palette）；
我方僅顏色數滑桿△。
### 14 Image Segmentation（wp_adv_segment.html）部分（弱）
說明標籤、Complexity 滑桿（More/Fewer Segments）、Min Pixels 數值列、
AA Artifact Rejection 三選、Color Clustering、Auto-Update Segmentation；
我方僅去除雜點滑桿△，無 GroupBox 結構。
### 15 Edit Segmentation（wp_segedit.html）未做
工具列 Undo/Redo/Revert｜Pan/Zap/Fill/Pencil/Color、edit_instructions 圖文。
我方僅 Review 頁「編輯結果」stub 按鈕。
### 16 Remove Background（wp_make_background.html）部分（弱）
工具列 Undo/Redo/Revert｜Pan/Erase、說明圖文；
我方僅 Review 頁移除背景 checkbox（自動候選，非手動擦除）。
### 17 Path Smoothing（wp_contour_smoothing.html）部分（弱）
Smoothness 滑桿、Detect Sharp Corners、AA Engine、Number of Nodes 滑桿、
Auto-Update Vectorization；我方擬合容差/平滑/轉角滑桿△，無 GroupBox/標籤。
### 18 Export Result single（wp_single_save.html）部分
Save As 大按鈕✗（我方匯出 SVG/EPS 小按鈕在 Review 頁）、Quick Save✗、
Export Options 表單✗、Drag Result 66×80✗、Formats✗、Bitmap Size✗。
Activate to Enable Saving 為授權元素，不做。
### 19 Export Result adv（wp_adv_save.html）未做
同上進階版（adv quick_save/export_options/bitmap_size/drag_result/
settings_toggle 註冊表證據），我方無獨立頁。
### 20 Review Result（wp_review.html）部分
Done Reviewing✓ Skip checkbox✓ Improve Result 群組（Detail 三鈕✓
Colors 兩鈕✓ Advanced 三鈕△編輯/手動 stub）；
缺 Current Palette 色票區、群組框邊框/分隔線△。
### 21 Export Bitmap（無 help 檔）未做
Export Size、Width/Height 數值框寬 50、Scale、Original Size、
Browse/Save、Formats 選單（spacing 1、columnStretch 1）。
### 22 Working（無 help 檔）未做
處理中頁：綠色進度條（chunk 綠漸層、min-height 16）、
導覽列切換進度/取消（kill 圖示）。我方同步運算無進度頁。

## 統計
- 完整：0 頁（每頁至少缺功能或元件）
- 部分：14 頁（Load/Wizard/Type/Detail×3/ColorMode/Palette×2/Segment/
  MakeBg/Smoothing/ExportSingle/Review）
- 未做：8 頁（Batch×3、Transparency、SegEdit、ExportAdv、
  ExportBitmap、Working）
- 合計 22 頁。部分頁多為「按鈕在、功能 stub」或「滑桿代替 GroupBox 群」。

## 缺失元件重要性排序
1. 頁面捲動（QScrollArea）— 長頁溢出，影響所有頁
2. Transparency 頁 — 基本流程必經（有透明圖時）
3. Color Mode 三選擇項 — 基本流程必經，現被滑桿取代
4. Palette Selection 色票格+清單 — Custom Colors 路徑必經
5. Export 頁完整元件（Save As/Quick Save/Export Options/Drag Result）
6. Working 進度頁+取消 — 大圖體驗
7. Batch 三頁 — 獨立功能線
8. SegEdit/MakeBg 工具列 — 手動編輯
9. 進階 GroupBox 結構（Suggested/Custom/Generation/Complexity 等 19 群）
10. Export Bitmap 頁、剪貼簿預覽、Recent 清單、Help 內容頁、
    Recommended 藍調標籤、More Options 選單
