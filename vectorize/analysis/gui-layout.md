# 原版 GUI 排版證據（exe objectName / stylesheet / 圖示名提取，未執行原版）

## 主視窗結構（objectName 證據）
```
QMainWindow
└─ central_widget（背景 rgb(245,245,245)）
   ├─ WizardPage（灰漸層 246→215）
   │  ├─ wizard_page_title_frame（#babbd9 圓角5）
   │  │  └─ wizard_page_title_label（17px）
   │  ├─ 頁面內容：WizardButton 選擇題（圓角10，selected 綠調 / recommended 藍調）
   │  └─ navigation_frame
   │     ├─ back_button（arrow-left）
   │     └─ next_button（arrow-right）
   ├─ 預覽區
   │  ├─ checker.png 透明棋盤格
   │  ├─ zoom_slider（垂直，右側，margin 4px，把手 14px 圓角6）
   │  ├─ floating_toolbar（floating_icon_button / floating_layer_button）
   │  └─ layers_frame：layers_bitmap_checkbox / layers_fills_checkbox /
   │     layers_segmentation_checkbox（圖層開關：原圖/填色/分割）
   └─ 狀態/進度：QProgressBar 綠色 chunk
```

## 各模式控件（objectName 證據）
- 載入頁：most_recent_files_widget、most_recent_dirs_widget、
  drag_and_drop_target 圖示、folder_open、editpaste（貼上）
- 調色盤頁：palette_widget、palette_list_widget、palette_add/del/sel_button、
  add_color/delete_color 圖示、fixed_palette / flexible_palette 圖示
- 進階模式（adv_*）：
  adv_num_colors、adv_color_clustering / adv_cluster_colors / adv_color_sensitivity、
  adv_segmentation_complexity、adv_min_num_pixels、
  adv_contour_smoothness / adv_smoothness_slider、adv_contour_detect_sharp_corners、
  adv_curve_complexity、adv_anti_aliasing_rejection / adv_anti_aliasing_mode、
  adv_contour_anti_aliasing / adv_use_contour_aa / adv_use_palette_aa、
  adv_play / adv_fast_forward（逐階段播放）、adv_drag_result（拖出結果）、
  adv_save_settings（open/delete/rename）、adv_quick_save_widget、
  adv_export_options_widget、adv_bitmap_size_widget、adv_settings_toggle_widget
- 分割編輯：segedit_frame + pencil/fill/pan/picker/zap/undo/redo/reset 按鈕
- 批次：batch_log、batch_num_colors、batch_shrink_image_mode、
  batch_export_options_widget、batch_most_recent_dirs_widget
- 匯出：classic_export_options_widget、classic_quick_save_widget、
  quick_save_save_button、formats_button、bitmap_size_widget
- 選項按鈕狀態：selected_button / recommended_button /
  selected_and_recommended_button（對應 stylesheet 綠/藍調）

## 尺寸/間距證據（stylesheet）
- 按鈕 min-width 80px（QPushButton）、52px（center_text）、90px（wide_button_99）
- padding 3px、邊框 1px rgb(140,140,140)、hover/focus 邊框 2px（橘/綠）
- GroupBox margin-top 10px、標題牌 left 11px padding 2px 7px 圓角5
- padded_label 左右 margin 5px；QLabel margin-left 5px
- 進度條 min-height 16px、chunk 寬 12px 圓角2
- zoom_slider groove 寬 3px、左右 margin 12px

## 查不到（無證據，勿編造）
- 主視窗預設尺寸、左/右面板比例、頁面內容確切座標
  （Qt layout 動態排版，數值在程式碼常數裡，字串提取不到）
- 圖示實際像素內容（Qt 資源壓縮，未解包）

## 座標尺寸（反組譯 call site 立即數證據）
方法：定位 Qt import IAT slot，找 call site 前的 mov edx/r8d 立即數。
- setFixedSize（寬×高）：80×45、41×80、20×20、28×26、66×80、34×34、104×92，及一處高 311
- setFixedWidth：17、25、50、300、440、470、500
- setMinimumWidth：60（多處）、70、864（疑主視窗最小寬）
- setMinimumHeight：32、180；setMinimumSize：150×150
- addSpacing：1、2、4、5、6；setSpacing：1、3
- FormLayout 水平/垂直間距：10 / 3（兩處）
- GridLayout 間距 1–5、columnStretch 1 與 4
- setContentsMargins：多處為 0 或小值（1/2/5/8/9/15/25 出現於鄰近指令，歸屬待確認）
限制：call site 不帶控件名稱，尺寸歸屬哪個控件需再對照函式邊界與字串引用，屬推定。
