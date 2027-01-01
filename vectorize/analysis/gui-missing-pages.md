# GUI 缺頁證據深挖（反組譯，未執行原版）

方法：objdump 反組譯 + PE import IAT slot 定位 Qt call site，讀 call 前
edx/r8d/r9d/[rsp+0x20] 立即數；.rdata 字串 lea xref 定位建構順序。
位址 VA（image base 0x140000000）。主建構函式 0x14006baa0–0x1400774f0。

## 1. Working 處理中頁
頁面定義僅標題 "Working"（0x140012297 lea，無 help 檔、無選擇項）。
實際進度 UI 在主建構函式尾段（0x1400741fe 起）與獨立進度框類：

| 元件 | 排列/尺寸 | 證據 |
|---|---|---|
| QVBoxLayout 容器 | 底部導覽區 QStackedLayout 切換（導覽列↔進度列） | 確定 |
| QProgressBar ×2 | setTextVisible(true)；setFixedHeight(max(26, 字體高+12))（lea edx,[rbx+0xc]、cmp 0x1a） | 確定 0x140074214/0x1400742cb |
| QLabel ×2（階段文字） | 與進度條交錯建立（bar,label,bar,label 順序） | 確定順序；配對推定 |
| gears.png QLabel | setFixedHeight(132=0x84)、setFixedWidth(300=0x12c) | 確定 0x1400743e3/0x1400743f9 |
| 進度更新 | connect taskProgressNotification(int)→setValue(int)；taskStartedNotification(QString)→setText；batchProgressNotification(int,int)→updateBatchProgress | 確定 0x1400744b6–0x140074595 |
| setRange | 上限 100（r8d=0x64，0x14003f0a2） | 確定 |
| 階段文字字串 | "Classifying Image"/"Segmenting Image"/"Smoothing Result"/"Done classifying/finding palette/segmenting/smoothing/fitting" | 確定存在；顯示時機推定 |
| 取消（進度框類 0x14001c155） | QFrame+QHBoxLayout margins 0；addWidget 順序：Cancel 按鈕（kill.png 圖示、helper 0x14001a120）→ QProgressBar；clicked()→cancel() | 確定 |
| 取消按鈕寬 | setFixedWidth(水平量測 "Cancelling" 文字寬)（0x14001c489）；showEvent 量測 | 確定 |
| 取消狀態 | setDisabled(true)+文字改 "Cancelling"；還原 setDisabled(false)+"Cancel" | 確定 0x14001c51f–0x14001c5e9 |
| CustomProgressDialog | QProgressDialog 子類：Cancel QPushButton（setDefault/setAutoDefault）、setCancelButton、setWindowModality(1=WindowModal)、setMinimumDuration(參數)、setValue、hide；clicked(bool)→cancelPressed() | 確定 0x14001bfde–0x14001c0db |
| 進度條樣式 | stylesheet：border 1px rgb(140,140,140)、radius 3、bg rgb(245,245,245)、min-height 16、padding 1、text-align center；chunk 寬 12、radius 2、綠漸層 171,237,172→40,210,43 | 確定 |
| 導覽圖示順序 | undo-small、redo-small、player_start、kill、1rightarrow、1leftarrow（0x1400745ae 起字串順序） | 確定 |

註："<center>Please wait...</center>"（0x140004ebf）是批次縮圖佔位
（QGraphicsTextItem、字體 pixelSize 10），非 Working 頁，勿混用。

## 2. Batch Settings / Summary 子頁
建構順序（主建構函式字串 xref 順序，確定）：
1. Recent Folders（0x14006db8f，tryAddingBatchFileFromMruDirectory）
2. 檔案清單（clearAllFilesPressed/deleteSelectedPressed(QList<int>) 訊號；
   清單本體規格見 gui-pages-advanced.md：最小高 180、ExtendedSelection）
3. **Vectorization Settings** GroupBox（0x14006ddcd）+ QFormLayout
   水平 spacing 10、垂直 3（0x14006de28/36）
   六列標籤順序：Resize Policy / Image Type / Image Quality / Color Mode /
   Number of Colors / Transparency（0x14006de8d–0x14006e2f1）
   各列 MenuToolBtn 下拉選項（建構順序確定）：
   - Resize：Avoid if possible / As recommended
   - Type：Photograph / Artwork with blending / Artwork without blending / Auto-detect
   - Quality：Low quality / Medium quality / High quality / Auto-detect
   - Color Mode：Custom colors / Unlimited colors / Auto-detect
   - Num Colors："%1 colors" / Auto-detect（數值列具體值查不到）
   - Transparency：Preserve transparency / Flatten to white / Auto-detect
   訊號：indexChanged(int)→setBatchShrinkImageMode/setImageCategory/
   setImageQuality/setPaletteMode/setBatchNumColors/setFlattenImageMode；
   updateBatchSettingsPage() 由 batchShrinkImageModeChanged/basicSettingsChanged/
   flattenSettingsChanged 觸發
4. **Export Folder and File Format** GroupBox（0x14006f9a7）：
   Export Folder: 標籤 + 目錄瀏覽列（Browse 按鈕）；
   Export Format: 標籤 + 格式選單（0x14006fcf5）
5. **&Saved Advanced Settings** ToggleGroupBox（0x14006fe17）
6. **Batch Processing Log** ToggleGroupBox（0x14006ffb6）：
   batchLogChanged(QString)→setText(QString)
7. Recent B&asic Settings（0x140070176，quickLinkClicked(int)）+
   &Saved Advanced Settings（0x1400702e7）— 屬 Wizard Mode 頁附加區

Batch Summary 頁：選擇項 Show Export Folder（說明 "View export folder in
the Windows Explorer."）+ Batch Processing Log 群組（help HTML 內文確定）；
頁面專屬建構 call site 未分離（與 Settings 共用主建構區段），歸屬推定。
批次進度文字："Processing image %1 of %2..."、"Starting batch processing
of %1 images..."、"Done processing images."（字串確定）。

## 3. Export Adv / Export Bitmap 子頁
共用 helper（classic/adv 共用，註冊表字串 classic_/adv_ 前綴兩套）：
| 控件 | 函式 | 規格 | 證據 |
|---|---|---|---|
| 目錄瀏覽列 | 0x1400261e0 | QHBoxLayout margins 0；directory_browse_label；addSpacing(1)；open-folder.png 圖示框 setFixedSize（參數）；Browse 按鈕 setMinimumWidth(60)；openClicked/openFolder 訊號 | 確定 |
| 格式選單 | 0x14002c660 | menu_tool_button；"Formats"；setFixedHeight(20)、setFixedWidth(60)；triggered(QAction*)→setFormatFromMenu | 確定 |
| 檔名列 | 0x14002d020 | margins 0；"Filename:" 標籤；addSpacing(4)；QLineEdit+QCompleter；editingFinished→ensureFilenameValid、textEdited→updateCompletionPrefix、activated→setFileName | 確定 |
| Quick Save | 0x14002d710 | &Quick Save / Bro&wse / &Save 按鈕列；addSpacing(1)；margins 0；"(Result saved)" darkgreen bold 提示；Save 按鈕 center_text、setFixedHeight（字體推算）、setMinimumWidth(60)；QTimer 5000ms(0x1388)→animateClick、timeout→hide | 確定 |
| Drag Result | 0x14002dd60 | "Drag and Drop" 群組；"Drag me" 標籤 setFixedSize(66,80)（edx=0x42,r8d=0x50）；vectorgfx.png 背景 stylesheet border 1px #8f8f91；"Drag to another application, or" 說明；Minimize on drag checkbox | 確定 |
| Bitmap Export | 0x140030b40 | "Bitmap &Export"；QVBoxLayout spacing 1、margins 0；Br&owse/Sa&ve 按鈕列 addSpacing(7)×2；QGridLayout columnStretch(1,1)；"Export Size" 底線置中標題；"Original Size" + "<center>100 px</center>"；Width:/Height: 數值框寬 50 | 確定（寬 50 見 advanced 表） |
| Export Options 表單 | — | QFormLayout spacing 10/3（與批次同 helper 型） | 推定 |
Export Adv 與 single 差異：註冊表 adv_quick_save/adv_export_options/
adv_bitmap_size/adv_drag_result/adv_settings_toggle 與 classic_ 對應，
控件同 helper、僅實例不同（確定字串；版面差異查不到）。
Export Bitmap 頁定義標題 "Export Bitmap"（0x1400121c2），無 help 檔。

## 4. 進階 19 個 GroupBox 群（完整順序與控件）
GroupBox helper 0x140019ae0：margins 左9 上15 右9 下6、custom_groupbox。
建構順序（主建構函式 0x1400706fb–0x140074165 字串順序，確定）：
1. Suggested Palettes
2. Custom Palette（色票格 spacing 3、28×26，見 advanced 表）
3. Color Mode：RadioGroup "Pick the Colors,Flexible Colors"（逗號分隔字串）
4. Palette Selection：Compare 按鈕（pressed→showPaletteImage、
   released→hidePaletteImage、tooltip "Compare the chosen palette to the image"）、
   Revert 按鈕（tooltip "Revert all manual edits to the palette"、
   clicked→revertPaletteEdits、paletteCustomized/paletteSetFromList→setEnabled）
5. Palette Generation：Number of Colors: 數值列（valueChanged→setAdvNumColors）；
   Color Sensitivity: RadioGroup Low,Medium,High（值序 "2,1,0"）+ 說明標籤；
   Use Anti-Aliasing Engine checkbox + 說明；Auto-Update Palette AutoCheckBox
   （advancedSettingsChanged→trigger、timeout→advUpdatePalette）
6. Complexity：SliderWidget More Segments/Fewer Segments
   （valueChanged→setAdvSegmentationComplexity）
7. Minimum Number of Pixels：說明 "Should normally be left at 0..." +
   數值列（→setAdvMinNumPixels）
8. Anti-Aliasing Artifact Rejection：說明兩段 + RadioGroup
   None,Moderate,Aggressive（值序 "2,1,0"）
9. Color Clustering：說明 + Cluster Similar Colors checkbox
10. Auto-Update：Auto-Update Segmentation（timeout→advUpdateSegmentation）
11. 分割編輯說明（edit_instructions 圖文：Note/Try it out/Zap/pinched 等）
12. 背景移除說明（edit_instructions 圖文：undo/redo/pan/erase 說明）
13. Smoothness：SliderWidget More/Less Smoothing（→setAdvContourSmoothness）
14. Detect Sharp Corners：說明 + checkbox（同名標題與 checkbox）
15. Anti-Aliasing Engine：說明 + Use Anti-Aliasing Engine checkbox
    （→setAdvUseContourAa；與第 5 群 palette 版 setAdvUsePaletteAa 區分）
16. Number of Nodes：SliderWidget More/Fewer Nodes，滑桿標題
    "Bezier Curve Complexity"（→setAdvCurveComplexity）
17. Auto-Update：Auto-Update Vectorization（timeout→advUpdateContours）
18. &Improve Result 按鈕（hotsync.png，clicked→goToTroubleShootingPage）+
    Save Se&ttings ToggleGroupBox
19. Improve Result：Skip this page next time checkbox +
    "You can always get back to it from the Export Result page" 說明
共用控件規格（SliderWidget/RadioGroup/數值列/AutoCheckBox）見
gui-pages-advanced.md §3，皆確定。

## 5. QScrollArea / 剪貼簿 / Recent / Help / More Options / Recommended
### QScrollArea（0x14006cc46–0x14006ccf5）
- setWidgetResizable(true)（edx=1，0x14006cc76 前 setHorizontalScrollBarPolicy(1=AlwaysOff)）
- setVerticalScrollBarPolicy(2=AlwaysOn)（0x14006cc83）
- objectName "scroll_area"；stylesheet border 1px solid rgb(140,140,140)
- 加入 stack（QStackedWidget::addWidget 0x14006ccef）
- WizardPage 本身 border-style none（stylesheet）
確定。捲軸寬度/步進無寫死（Qt 預設），查不到自訂值。

### 剪貼簿預覽（0x14006cf7f–0x14006d2c3）
- 佔位 pixmap 繪製：QFont "Arial"，weight 400（r9d=0x190），
  字級參數 r8d=7（推定 pointSize 7 或 pixelSize，歸屬推定）
- 無圖："No image on" / "clipboard" 兩行文字；過大：
  clipboard_too_large.png + "Image too large"
- 繪製寬度立即數 0x84=132（drawText rect 寬，推定）；先前 98×29
  為 pixmap 佔位尺寸證據（gui-pages-basic.md），兩者並存待實機對照
- 更新：QClipboard::dataChanged()→updateClipboardPixmap()（0x14006d2c3）
確定流程；尺寸歸屬推定。

### Recent 清單
- Recent Folders / Recent Images（0x14006d32b/0x14006d40b）：
  browseButtonClicked(int)→tryBrowsingMruDirectory(int)/tryLoadingMruFile(int)；
  clearAllClicked()→clearMruFiles()
- 批次版 Recent Folders：browseButtonClicked(int)→
  tryAddingBatchFileFromMruDirectory(int)（0x14006db8f）
- Recent Basic Settings：quickLinkClicked(int)→vectorizeImageWithMruSettings(int)、
  clearAllClicked()→clearMruSettings()、listChanged()→updateView()
- MRU 清單控件 helper 0x140030860：QFrame+QVBoxLayout spacing 0 margins 0、
  "No items in list"、play/fastForward/rename/delete（advanced 表）
- 註冊名：most_recent_dirs_widget / most_recent_files_widget /
  batch_most_recent_dirs_widget
確定。清單列高/最大筆數查不到（字體推算/設定值）。

### Help 內容結構
- HelpView 0x14001e340：QTextBrowser，setFixedWidth(357)；
  工具列按鈕順序 Back（arrow-left.png）/ Next（arrow-right.png）/
  Contents（view_text.png）/ 關閉（kill.png，setMinimumWidth(80)=0x50 ×3 處）
- setSource(QUrl) 載入 "table_of_contents.html"（0x14001c64e）；
  資源根 "qrc:/Resources"（0x14001e8ed）
- helpVisibilityChanged(bool)↔setHelpVisible(bool)；setHelpClosed()
- 每頁 help 檔 wp_*.html（22 頁中 20 頁有，Working/Export Bitmap 無）
確定。Help 內文為內嵌 HTML 資源（不複製內容，僅結構）。

### More Options 選單（0x14006d7ce–0x14006da5a）
- 按鈕 "More Options"，objectName more_options_button，
  QToolButton TextBesideIcon + InstantPopup（advanced 表）
- 選單項順序：About Vector Magic Desktop Edition（showAboutBox）/
  Restore Default Settings（resetEverything）/
  Change Language/Langue/Sprache/Lingua/Idioma（flag_us.png 圖示，
  showLanguageDialog）
- Update 按鈕獨立：文字 "Update"、tooltip "Check for updates to the
  software"、center_text、setMaximumWidth(80)、clicked→checkForUpdate
確定。選單是否含 Update 項：字串順序顯示 Update 為獨立按鈕，
選單三項如上（確定）。

### Recommended / Selected 標籤
- stylesheet 確定：
  - selected：漸層 rgb(245,245,245)→rgb(207,255,207)（綠調）
  - recommended：rgb(201,221,255)→rgb(200,200,200)（藍調）
  - selected+recommended：rgb(201,221,255)→rgb(207,255,207)
- 屬性名 "recommended"/"selected" 字串存在（.rdata），
  setProperty call site 未定位（可能經 QVariant/動態屬性表），查不到
- WizardButton 內 "<b>Recommended</b>"/"<b>Selected</b>" 文字標籤
  （gui-pages-basic.md 確定）
- 分類結果以 Recommended 標示對應選擇項（推定，依 Image Type 頁行為）

## 查不到彙總
- Working 兩組進度條/標籤的確切配對與顯示條件
- Batch Summary 專屬建構區段、Number of Colors 下拉具體值
- Export Adv 與 single 版面差異、Export Options 表單列明細
- QScrollArea 捲軸自訂寬度、Recent 列高/筆數上限
- 剪貼簿預覽 132 vs 98×29 尺寸歸屬
- recommended/selected setProperty call site
