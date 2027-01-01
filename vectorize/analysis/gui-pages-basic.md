# 基本精靈逐頁排版證據（反組譯 call site，未執行原版）

方法：objdump 反組譯 + import IAT slot 定位 Qt 函式 call site，讀 call 前
mov edx/r8d/r9d/stack 立即數；.pdata 函式邊界；.rdata 字串 lea xref。
關鍵函式：
- 頁面/選擇項定義資料：`0x140007560–0x1400133a7`（24 頁、27 個選擇項）
- WizardPage 建構：`0x140079210–0x140079b0f`
- WizardButton 建構：`0x140077830–0x14007885b`
- 主視窗建構：`0x14006baa0–0x1400774f0`
- 預覽區建構：`0x14005c540–0x14006108a`

**先講清楚：Qt 是動態 layout，沒有絕對座標。** 能精準還原的是：
元件清單、排列順序、layout 類型、固定/最小尺寸、間距、margins、stretch。
以下座標式推算都以「相對位置」呈現，屬推定。

## 共通版式（每頁相同，確定）

```
sidebar（QStackedWidget 'stack' 內的一頁，WizardPage 包在 QScrollArea 裡）
└─ WizardPage 'wizard_page'（QFrame，灰漸層 246→215）
   ├─ wizard_page_title_frame（#babbd9 圓角5）
   │   QHBoxLayout，margins 左8 上5 右8 下5
   │   ├─ wizard_page_title_label（17px，頁面標題）
   │   └─ Help 按鈕（question_mark.png，checkable，toggleHelp）
   ├─ 提示標籤 'Please select the best option:'（wordWrap）
   │   （部分頁另有說明標籤，見各頁）
   ├─ 選擇項 QVBoxLayout，spacing = 3，stretch = 1
   │   └─ WizardButton × N（QButtonGroup 單選）
   └─ addStretch（底部留白）
底部 navigation_frame（主視窗層，非頁面內）：
   control_flow_button × 3（StartOver player_start / Back 1leftarrow / Next 1rightarrow，
   另有 undo-small / redo-small / kill 進度取消），QStackedLayout 切換進度條
```

### WizardButton 尺寸（確定）
- 按鈕本體：`setFixedHeight(100)`，寬度隨 sidebar 拉伸
- 內部：QFrame margins 四邊 1；QHBoxLayout（左圖示、右文字 QVBoxLayout）
- 圖示 QLabel：`setFixedSize(104, 92)`，stylesheet border-radius 10px、
  border 1px #8f8f91、padding-top 21px，background-image 為選擇項圖示
- 文字：標題 `<div bold 12px margin-bottom 2px>` + 說明 `<ul>` 清單
  （li margin-left -1.75em），wordWrap、RichText
- 狀態標籤：`<b>Recommended</b>` / `<b>Selected</b>`
- 內部 addSpacing(5)
- 相對座標推算：第 i 個選擇項 top ≈ 標題框高 + 提示高 + i×(100+3)（推定）

### 主視窗（確定）
- central_widget 最小寬 864；預覽區最小尺寸 150×150
- sidebar 頁面 QScrollArea：水平捲軸 AlwaysOff、垂直捲軸 AlwaysOn、widgetResizable
- status_bar：padded_label + 版本 'v1.21' + 網址連結
- 視窗尺寸以 QSettings 'size'/'is_maximized' 持久化，預設值查不到
- sidebar 確切寬度查不到（無 setFixedWidth 證據，靠 layout stretch）

### 預覽區（確定）
- vm_main_view + checker.png 棋盤格、drag_and_drop_target
- 浮動工具列 floating_icon_button：方向鍵 up/down/left/right、recenter、fitzoom；
  QGridLayout 水平/垂直間距皆 1
- zoom_slider 垂直滑桿：最大值高 150、值域 0–300
- 圖層浮動按鈕 floating_layer_button：Bitmap (B) / Segments / Vector (V) / Paths checkbox

## 逐頁

### 1. 模式選擇 Wizard Mode（wp_wizard_mode.html）
選擇項（建構順序，顯示順序推定相同）：
1. Fully Automatic — go_button.png — "Single-click vectorization."
2. Basic — basic_interface.png — "Simple multiple choice questions." / "Very similar to the web tool."
3. Advanced — control_panel.png — "Fine-tuned control." / "More complicated choices."
每項高 100、間距 3（確定，見共通版式）。

### 2. Load Image（wp_load_image.html）
選擇項：
1. Import from Folder — folder_open.png — "Tip: try the recently used images and folder listed below." / Shortcut Ctrl-O
2. Paste from Clipboard — editpaste.png — "Image currently on clipboard shown to the left."
3. Batch Processing — wpi_batch.png — "Process multiple images in batch with the same settings."
頁面下方附加元件（主視窗建構，確定存在、順序推定）：
- 剪貼簿預覽 pixmap（佔位 98×29，Arial 字 'No image on' / 'Image too large'）
- Recent Folders（most_recent_dirs_widget）
- Recent Images（most_recent_files_widget）
- 附加區 layout spacing = 0；Update 按鈕 maxWidth 80（center_text）+ More Options 按鈕

### 3. Image Type（wp_image_type.html）
選擇項：
1. Photograph — type_photo.png — "Was captured using a camera."
2. Artwork with Blended Edges — type_logo_aa.png — "Anti-aliased." / "Most common category."（紅字註記 #660000）
3. Artwork without Blended Edges — type_logo.png — "Not anti-aliased." / "Zoom in on edge to inspect."

### 4. Transparency（wp_transparency.html）
頁首說明標籤（確定）：透明邊緣抗鋸齒到顏色的說明長文。
選擇項：
1. Leave Transparent — flatten_to_transparent.png — "Suitable if image is anti-aliased to transparent." / "Typical of PNG images."
2. Flatten to White — flatten_to_color.png — "Suitable if the image was anti-aliased to white." / "Typical of GIF images."
3. Flatten to Custom Color — flatten_to_color.png — "Suitable if the image was anti-aliased to some other color." / "Typical of GIF images."
（hover 時預覽 flatten 顏色：hoveredWithButtonId 訊號證據）

### 5. Input Quality / Output Detail（依類型三選一頁）
- Photograph → Output Detail（wp_photo_detail.html）：
  High（photo_complexity_high）/ Medium（photo_complexity_medium，
  "usually the best option"）/ Low（photo_complexity_low，標題字串重用未單獨出現）
- Artwork with → Input Quality（wp_logo_aa_quality.html）：
  High（type_logo_aa）/ Medium（logo_aa_complexity_medium）/ Low（logo_aa_complexity_low）
- Artwork without → Input Quality（wp_logo_quality.html）：
  High（type_logo）/ Medium（logo_complexity_medium）/ Low（logo_complexity_low）
說明文字皆為 fidelity/complexity 或 artifacts/degraded/sharp 三段清單。

### 6. Color Mode（wp_palette_mode.html）
選擇項：
1. Two Colors — two_color_image.png — "Use only two colors."
2. Custom Colors — fixed_palette_alt.png — "Review suggested colors." / "Use only colors you specify." / "Can reduce errors from noise or blurriness."
3. Unlimited Colors — flexible_palette_alt.png — "Use all colors necessary." / "Good for gradients." / "May leave errors from noise or blurriness."

### 7. Palette Selection（wp_fixed_palette.html / wp_adv_palette.html）
無選擇項按鈕，頁面內容為自訂控件（確定）：
- Custom Palette 控件（0x140023670）：QGridLayout 水平間距 3、垂直間距 1；
  Eye Dropper（colorpicker.png）、Select Color（palette_picker.png）兩顆
  wide_button_99（min-width 90）；色票格固定 28×26；
  預設色 '#000000,#ff0000,#00ff00,#0000ff,#808080,#ff00ff,#ffff00,#00ffff'；
  grid 第 4 欄 columnStretch = 1；hex 標籤 courier 字體
- Palette List 控件（0x140013db0）：'Add Additional Palette'、
  'Double click to choose.' 說明、QVBoxLayout + QHBoxLayout、addSpacing 6、
  清單區固定高 311（寬由暫存器傳入，數值查不到）
- 主視窗側：Suggested Palettes / Custom Palette 標題、Compare 按鈕
  （按住比對）、Revert 按鈕、Palette Generation（Number of Colors、
  Color Sensitivity Low/Medium/High）— 後者屬進階，基本頁是否顯示推定

### 8. Review Result（wp_review.html）
選擇項：
1. Done Reviewing — checkmark.png — "Click here to continue." / "Skip this page next time by checking the box below."
附加元件：'Skip this page next time' checkbox + 說明
'You can always get back to it from the Export Result page'，
QVBoxLayout 包裝（主視窗建構 0x1400741fe 起，確定）。

### 9. Export Result（wp_single_save.html）
選擇項：
1. Activate to Enable Saving — lock_and_key.png（未啟用時）
2. Save As — filesave-2.0.png — "Tip: try Drag and Drop below." / Shortcut Ctrl-S
附加元件（objectName 證據）：classic_quick_save_widget（快速存檔）、
classic_export_options_widget（匯出選項）、bitmap_size_widget、
classic_drag_result（拖出結果）、formats_button。
Export Options 控件（0x14002f150）：QFormLayout 水平間距 10、垂直間距 3。
Bitmap Export 控件（0x140030b40）：spacing 1、grid columnStretch(1)=1、
欄寬固定 50、addStretch 1。

## 其他尺寸證據（歸屬）
- CustomGroupBox（0x140019ae0）：QVBoxLayout margins 左9 上15 右9 下6
- 批次檔案清單（0x14001aa80）：'Files to process' + Clear all / Remove selected
  按鈕列（QHBoxLayout）+ QListWidget 最小高 180
- 滑桿控件（0x1400216d0）：QGridLayout spacing 3、margins 0、tickInterval 1、ticksBelow
- 數字欄位（0x1400223d0）：QHBoxLayout spacing 0、margins 0、addSpacing 5、
  單位標籤固定寬 25、上下箭頭圖示 1up/1down/2up/2down
- 選擇題清單控件（0x1400202f0）：標題 #000066 粗體、QGridLayout
  垂直間距 2、水平間距 5、addStretch 10
- 一般按鈕（0x14001de40）：最小寬 70、最小高 32、checkable
- 語言對話框固定寬 300、最大高 800（非精靈頁，勿混用）
- 500×300 / 440 寬高140 / 470 寬：對話框類，非精靈頁

## 查不到 / 推定彙總
- sidebar 確切寬度、主視窗預設尺寸：查不到（QSettings 持久化 + layout stretch）
- 選擇項顯示順序 = 建構順序：推定（無反序插入證據）
- Low 選項標題字串：重用，未在定義函式單獨出現
- Palette List 固定寬數值：暫存器傳入，查不到
- 各頁附加元件與選擇項的相對上下關係：依主視窗建構順序推定
- 圖示像素內容：Qt 資源壓縮，未解包
