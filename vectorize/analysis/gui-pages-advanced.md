# 原版 GUI 排版證據：主框架／進階／分割編輯／批次（反組譯，未執行原版）

方法：objdump 反組譯 + PE import IAT slot 定位 Qt 函式 call site，讀 call 前
edx/r8d/r9d/[rsp+0x20] 立即數；以 .pdata 函式邊界 + 字串 lea xref 定位建構函式，
依指令順序還原元件排列。位址為 VA（image base 0x140000000）。

## 重要更正：名稱來源
- `segedit_*`、`layers_*`、`navigation_frame`、`back/next_button`、`adv_play`、
  `palette_widget`、`quick_save_save_button`、`formats_button` 等，**不是 objectName**，
  而是內嵌說明 HTML 的截圖檔名（`..._frame.png` / `..._button.png`）。
- 真正 setObjectName 的有：`central_widget`、`status_bar`、`padded_label`、`sidebar`、
  `stack`、`scroll_area`、`more_options_button`、`center_text`、`custom_groupbox`、
  `toggle_groupbox(_title)`、`menu_tool_button`、`vm_main_view`、
  `floating_icon_button`、`floating_layer_button`、`zoom_slider`、`wizard_page(_title_frame/_title_label)`、
  `control_flow_button`、`units_textfield(_label)`、`directory_browse_label`、`edit_instructions`。
- `adv_*`（adv_num_colors 等）是 **VectorizationSettings 設定鍵**，不是控件名
  （函式 0x140057b20 / 0x140058260 為設定序列化，順序見下）。

## 1. 主視窗框架（建構函式 0x14006baa0，約 47.7KB，含多數 UI 建構）
| 元件 | 排列方式 | 尺寸/間距 | 證據 |
|---|---|---|---|
| QMainWindow，標題 "Vector Magic Desktop Edition"，icon `vmde.png` | — | setMinimumWidth(864) | 確定（0x14006be4d） |
| central_widget | setCentralWidget | 背景 rgb(245,245,245)（stylesheet） | 確定 |
| status_bar + padded_label（版本 v1.21、官網連結） | QStatusBar::addWidget(stretch=0)，setStatusBar | label 左右 margin 5px（stylesheet） | 確定 |
| MainView（預覽，0x14005c540，objectName `vm_main_view`） | central 內與 sidebar 並排（layout 型別未完全還原） | setMinimumSize(150,150) | 確定尺寸；並排方式推定 |
| HelpView（0x14001e340，QTextBrowser） | sidebar 內 | setFixedWidth(357)（0x165） | 確定 |
| sidebar QFrame | QVBoxLayout，margins 左4 上3 右3 下3，spacing 5 | setFixedWidth(357) | 確定（0x14006c6a9–0x14006c7c9） |
| stack QStackedWidget | 加入 sidebar VBox，addWidget stretch=10000（0x2710） | — | 確定 |
| WizardPage（0x140079210） | 放入 QScrollArea（setWidgetResizable(true)，objectName `scroll_area`），scroll area 加入 stack | 頁面 margins 8,5,8,5；內容 VBox spacing 3；addLayout stretch=1 後 addStretch | 確定 |
| 底部導覽/進度區 | QVBoxLayout + QStackedLayout 切換（導覽列 vs 進度列）；3 個 TextButton（control_flow_button 樣式） | 按鈕 sizePolicy 原始值 0x570000、另一組立即數 43（0x2b，疑固定高/寬，歸屬推定）；進度相關立即數 132/300/22/15/5（歸屬未定） | 排列確定；數值歸屬推定 |
| 導覽圖示順序 | undo-small、redo-small、player_start、kill、1rightarrow、1leftarrow（字串出現順序） | — | 確定（順序） |
| More Options 按鈕 | QToolButton，setToolButtonStyle=1（TextBesideIcon），setPopupMode=2（InstantPopup），掛 QMenu（About / Restore Default Settings / Change Language / Update） | Update 按鈕 setMaximumWidth(80)、objectName `center_text`；其上方 layout spacing 0 | 確定 |

## 2. 預覽區 / floating toolbar / layers（0x14005c540）
| 元件 | 排列方式 | 尺寸/間距 | 證據 |
|---|---|---|---|
| QGraphicsView + checker.png 背景、drag_and_drop_target | 填滿預覽區；捲軸政策關閉（MainView 內） | — | 確定 |
| 方向浮動按鈕組：up、down、left、right、recenter、fitzoom | QGridLayout，水平/垂直 spacing 皆 1；按鈕 objectName `floating_icon_button`，FixedIconBtn helper（0x140019d80，固定寬高由字體高度推算，數值非立即數） | grid spacing 1/1 | 確定 |
| zoom_slider（QSlider 垂直） | QHBoxLayout 內，位於方向鍵 grid 之後（addLayout stretch=0） | setMaximumHeight(150)；range 0–300；stylesheet groove 寬 3、左右 margin 12、把手高 14 | 確定 |
| 分割編輯工具列（見 §4） | 浮動，Undo/Redo/Revert 一組 + 工具一組，AddBtnToLayout helper（0x14005a350）逐顆加入 | 按鈕高由字體高度推算 | 順序確定 |
| 背景移除工具列（見 §4） | 同上，另一組 | 同上 | 順序確定 |
| Layers：Bitmap (B)、Segments、Vector (V)、Paths | 浮動框，margins 2,2,2,2，spacing 1；前三者為 floating_layer_button（press/release 切層），Paths 為 QCheckBox；另有對應可見性 checkbox（setBitmap/Fills/Segmentation/PathsVisible） | margins 2、spacing 1 | 確定 |
| Trial 提示：Trial Version / Buy Full Version / Activate Software | 預覽區內文字+按鈕 | — | 確定存在；位置推定 |

浮動工具列的絕對位置由 resizeEvent 動態計算（exe 無 QWidget::move/setGeometry
import 命中），**無寫死座標**，只能還原相對排列。

## 3. 進階模式（adv_* 設定 + sidebar 頁面內容，順序依建構指令）
設定鍵順序（0x140057b20）：flatten_image_mode/color、adv_num_colors、
adv_color_sensitivity、adv_use_palette_aa、adv_segmentation_complexity、
adv_min_num_pixels、adv_anti_aliasing_rejection、adv_cluster_colors、
adv_contour_smoothness、adv_detect_sharp_corners、adv_curve_complexity、
adv_use_contour_aa、use_advanced_mode、image_category/quality、
batch_num_colors、palette_mode、num_palette_colors。

Sidebar 進階頁元件順序（GroupBox helper 0x140019ae0：QGroupBox+QVBoxLayout，
margins 左9 上15 右9 下6，objectName `custom_groupbox`）：
1. **Suggested Palettes**（GroupBox）
2. **Custom Palette**（GroupBox）
3. **Color Mode**（GroupBox + RadioGroup「Pick the Colors, Flexible Colors」）
4. **Palette Selection**（GroupBox；Compare 按鈕、Revert 按鈕，IconBtn helper）
5. **Palette Generation**（GroupBox；Number of Colors: 數值列、Color Sensitivity:
   RadioGroup Low/Medium/High、Use Anti-Aliasing Engine checkbox、
   Auto-Update Palette AutoCheckBox）
6. **Complexity**（GroupBox + SliderWidget，兩端標籤 More/Fewer Segments）
7. **Minimum Number of Pixels**（GroupBox + 數值列，單位 px）
8. **Anti-Aliasing Artifact Rejection**（GroupBox + RadioGroup None/Moderate/Aggressive）
9. **Color Clustering**（GroupBox + Cluster Similar Colors checkbox）
10. **Auto-Update**（GroupBox + Auto-Update Segmentation AutoCheckBox）
11. 分割編輯說明頁（edit_instructions 圖文）
12. 背景移除說明頁（edit_instructions 圖文）
13. **Smoothness**（GroupBox + SliderWidget More/Less Smoothing）
14. **Detect Sharp Corners**（GroupBox + checkbox）
15. **Anti-Aliasing Engine**（GroupBox + Use Anti-Aliasing Engine checkbox）
16. **Number of Nodes**（GroupBox + SliderWidget More/Fewer Nodes，標題 Bezier Curve Complexity）
17. **Auto-Update**（GroupBox + Auto-Update Vectorization AutoCheckBox）
18. Improve Result 按鈕（hotsync 圖示）+ Save Settings ToggleGroupBox
19. **Improve Result**（GroupBox + Skip this page next time checkbox）

共用控件規格：
| 控件 | 排列 | 尺寸/間距 | 證據 |
|---|---|---|---|
| GroupBox helper 0x140019ae0 | QVBoxLayout | margins 9,15,9,6；sizePolicy 原始值 0x70000 | 確定 |
| ToggleGroupBox 0x14001c700 | QFrame + 標題按鈕（1rightarrow/1downarrow_small 圖示） | addSpacing(-1)；標題高由字體推算；layout sizeConstraint=2 | 確定 |
| SliderWidget 0x1400216d0 | QFrame + QGridLayout：標籤/滑桿/數值，addItem 跨欄（row/col 立即數 0–2） | margins 0,0,0,0；grid spacing 3；滑桿水平、tickInterval 1、tickPosition 2（TicksBelow）、pageStep 1 | 確定 |
| RadioGroup 0x140021a80 | QFrame：標籤 + QHBoxLayout 單選鈕列（QButtonGroup）+ addStretch；外層 QVBoxLayout | margins 0（同類控件） | 排列確定 |
| 數值列 0x1400223d0 | QHBoxLayout：QLineEdit + 上/下箭頭（1up/1down、2up/2down 圖示）+ 單位標籤 | QLineEdit setFixedWidth(25)；margins 0；spacing 0；addSpacing(5) | 確定 |
| AutoCheckBox 0x14001a490 | QCheckBox + QTimer（singleShot，延遲觸發更新） | — | 確定 |
| MenuToolBtn 0x140020b90 | QToolButton + QMenu + QActionGroup（exclusive，checkable） | popupMode 2 | 確定 |
| 分隔線 0x1400195b0 | QFrame（frameStyle/shape 設定） | setFixedWidth（值由參數） | 推定為分隔線 |

## 4. 分割編輯 / 背景移除工具列（0x14005c540 內，順序確定）
- 分割編輯：Undo (Z)、Redo (Y)、Revert (T)｜Pan (A)、Zap (D)、Fill (F)、
  Pencil (X)、Color (C)。圖示 undo_dark/redo_dark/reset/hand/
  divide_and_conquer/fill/pencil/colorpicker。
- 背景移除：Undo (Z)、Redo (Y)、Revert (T)｜Pan (A)、Erase (D)。
  圖示同上 + remove_background。
- 兩組皆 IconPushBtn helper（0x14001a000）建立、AddBtnToLayout（0x14005a350）
  逐顆加入 layout；按鈕高 = 字體高度推算（非寫死像素）。

## 5. 批次頁（主建構函式內順序）
1. Recent Folders / Recent Images（MRU 清單，GridLabel/LabelRow helper）
2. 檔案清單 ListWidget helper 0x14001aa80：「Files to process」標題、
   QListWidget（ExtendedSelection、捲軸關閉）、Clear all / Remove selected 按鈕列
   （QHBoxLayout + addStretch）；setMinimumHeight(180)
3. **Vectorization Settings**（GroupBox + QFormLayout，水平 spacing 10、垂直 3）：
   Resize Policy（Avoid if possible / As recommended）、Image Type
   （Photograph / Artwork with blending / Artwork without blending / Auto-detect）、
   Image Quality（Low/Medium/High/Auto-detect）、Color Mode（Custom/Unlimited/Auto-detect）、
   Number of Colors（%1 colors / Auto-detect）、Transparency
   （Preserve transparency / Flatten to white / Auto-detect）——皆 MenuToolBtn 下拉
4. **Export Folder and File Format**（GroupBox；Export Folder: 目錄列、
   Export Format: 格式選單）
5. **Saved Advanced Settings**（ToggleGroupBox）
6. **Batch Processing Log**（ToggleGroupBox）
7. Recent Basic Settings + Saved Advanced Settings（ToggleGroupBox）

## 6. Export options / Quick save / Drag result（helper 函式）
| 控件 | 函式 | 排列 | 尺寸/間距 | 證據 |
|---|---|---|---|---|
| 目錄瀏覽列 | 0x1400261e0 | QHBoxLayout：標籤（directory_browse_label）+ 圖示框 + Browse ToolButton（menu_tool_button） | margins 0；圖示框 setFixedSize（參數）；按鈕 setMinimumWidth(60) | 確定 |
| 格式選單 | 0x14002c660 | QToolButton + QMenu + QActionGroup | setFixedHeight(20)、setFixedWidth(60) | 確定 |
| 檔名列 | 0x14002d020 | QHBoxLayout：Filename: 標籤 + QLineEdit（QCompleter+QFileSystemModel） | margins 0；addSpacing(4) | 確定 |
| Quick Save | 0x14002d710 | QHBoxLayout：標籤 + 按鈕列（&Quick Save / Bro&wse / &Save）+ 結果提示 | margins 0；按鈕 setFixedHeight(20)、setMinimumWidth(60)；center_text 樣式 | 確定 |
| Drag Result | 0x14002dd60 | GroupBox 內：Drag me 標籤（vectorgfx_icon）+ Minimize on drag checkbox | setFixedSize(66,80) | 確定 |
| Bitmap Export | 0x140030b40 | QVBoxLayout spacing 1 + QGridLayout（columnStretch 1,1）：Export Size、Width:/Height: 數值（LineEdit 固定寬 50）、Scale、Original Size、Browse/Save、Formats 選單 | spacing 1；數值框寬 50 | 確定 |
| 扁平顏色選擇 | 0x140023670 | QGridLayout 水平 spacing 3、垂直 1；色票按鈕 + Eye Dropper / Select Color | 色票 setFixedSize(28,26)；columnStretch(4,1) | 確定 |
| 調色盤格 | 0x140022c50 | QGridLayout spacing 3、margins 0，checker 背景 | spacing 3 | 確定 |
| MRU 設定清單 | 0x140030860 | QFrame + QVBoxLayout spacing 0、margins 0；「No items in list」標籤；play/fastForward/rename/delete 動作 | spacing 0 | 確定 |
| Widget 註冊表 | 0x1400641d0 / 0x140067fc0 | 依序登記 classic/adv quick_save、bitmap_size、batch/classic/adv export_options、most_recent_dirs/files、batch_most_recent_dirs、adv/batch settings_toggle、adv_save_settings_container、classic/adv drag_result（字串順序兩函式一致） | — | 確定（順序）；用途推定為頁面組裝/查找表 |

## 7. 其他尺寸證據（歸屬標明）
- WizardButton（0x140077830）：setFixedHeight(100)；內部圖示標籤 setFixedSize(104,92)；
  margins 1,1,1,1；addSpacing(5)。確定。
- WizardPage（0x140079210）：標題框 QHBoxLayout margins 8,5,8,5；內容 spacing 3。確定。
- 對話框：語言 300 寬/maxHeight 800；手動啟用 440 寬、文字框高 140；
  註冊 470 寬；一般對話框 500×300。確定數值、歸屬依字串確定。
- 固定尺寸控件：80×45、41×80（0x1400166f0，checker 預覽小圖，推定）、
  20×20、34×34（圖示按鈕，推定）、高 311（0x140013db0 調色盤選擇檢視，推定）。
- 最小寬 60（多處按鈕）、70（0x14001de40 模式按鈕，minHeight 32、iconSize 設定）。
- FormLayout spacing 10/3 出現兩處（批次設定 + 註冊對話框 fieldGrowthPolicy）。

## 查不到 / 無絕對座標
- Qt 動態 layout：除固定/最小尺寸、margins、spacing、stretch 外，
  元件最終座標由視窗尺寸與字體度量決定，exe 內無寫死座標表。
- 浮動工具列/layers 的螢幕位置在 resizeEvent 計算，無立即數座標。
- 主視窗預設開啟尺寸：未找到 resize(W,H) 立即數（僅 setMinimumWidth 864）；
  可能由 QSettings 還原，屬推定。
- sidebar 與 MainView 的分割比例：僅知 sidebar 固定寬 357、MainView 最小 150×150，
  其餘寬度歸預覽（推定）。
