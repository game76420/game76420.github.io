# 原版 GUI 證據（Vector Magic.exe 字串/樣式表提取，未執行原版）

## 模式與流程
- 三種模式：Fully Automatic / Basic Wizard / Advanced Wizard
  （圖示 go_button.png / basic_interface.png / control_panel.png）
- 基本精靈是選擇題流程，頁面（wp_*.html 說明頁與 UI 字串）：
  Load Image → Image Type → Palette Mode/Selection（Fixed/Flexible/Custom/Unlimited）
  → Input Quality（logo/logo_aa 的 low/medium/high）或 Photograph Detail
  → Review Result → Export Result；另有 Transparency、Segmentation Edit、
  Make Background、Batch、Troubleshooting 頁
- 底部 Back / Next 導覽（BackButtonType / NextButtonType，arrow-left/right 圖示）
- 進階模式：逐階段播放（play/play_green/player_start/player_end_green）、
  Complexity / Number of Nodes 控件、存設定檔、分割編輯工具
  （pencil/fill/hand/colorpicker/undo/redo/remove_background 圖示）
- 預覽：checker.png 透明棋盤格、zoom_slider 垂直縮放滑桿、fitzoom/scale_to_window

## 視覺樣式（Qt stylesheet 原文證據）
- WizardPage 背景：垂直漸層 rgb(246,246,246) → rgb(215,215,215)
- 中央區背景 rgb(245,245,245)
- 頁面標題框 wizard_page_title_frame：底色 #babbd9、圓角 5px；
  標題字 wizard_page_title_label 17px
- WizardButton：圓角 10px、漸層 rgb(245,245,245)→rgb(200,200,200)、邊框 rgb(140,140,140)；
  checked 橘色；selected 綠色調漸層 →rgb(207,255,207)；
  recommended 藍色調漸層 rgb(201,221,255)→；hover 邊框橘色、focus 邊框綠色
- GroupBox：圓角 10px、漸層 rgb(240,240,240)→rgb(210,210,210)，標題小牌底色 rgb(240,240,240)
- 按鈕：圓角 4px 同上漸層，checked 橘色
- 進度條：綠色 chunk 漸層 rgb(171,237,172)/rgb(40,210,43)
- 說明文字色 #365F91；連結 LabelLink 藍/棕
- 圖示：type_logo / type_logo_aa / type_photo、logo_complexity_low/medium、
  photo_complexity_low/medium/high、fixed_palette / flexible_palette、
  drag_and_drop_target、folder_open、filesave

## 本實作對應
繁體中文精靈介面：全自動／基本精靈／進階三模式；
基本精靈五步（載入圖片→圖片類型→調色盤→細節程度→檢視與匯出），
灰漸層頁面、#babbd9 標題框、圓角按鈕、棋盤格預覽、上一步／下一步。
未做：批次、手動分割編輯、背景移除、逐階段播放、縮放滑桿（後續輪次）。
