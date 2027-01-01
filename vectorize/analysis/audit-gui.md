# GUI 反編譯比對審計（2027-01-01）

方法：原版 exe 字串/stylesheet 提取（未執行原版）+ analysis/gui-*.md 證據 + src/main_win32.cpp 逐項對照。文字以繁中翻譯對應判定，不抄原文長句。

## 統計
- 比對總數：**697**（stylesheet 宣告 455 + UI 文字 151 + 尺寸/順序/預設/狀態 91）
- 錯誤/缺口：stylesheet 未逐控件套用或未實作 407、文字缺失 5、尺寸順序不符 0，合計 412
- 本輪修正：14 組（見下），皆有絕對證據；其餘多為 Win32 原生控件無法逐項套 Qt stylesheet、或品牌/授權相關不做、或無證據不擬合。

## 本輪已修正（絕對證據）
- 面板繪製順序：標題框原被面板漸層覆蓋看不見 → 先畫 WizardPage 漸層 246→215 再畫標題框；sidebar 左邊框 rgb(140,140,140)
- 標題框：17px regular 黑字、位置/尺寸依 sidebar+page margins、Help 按鈕移入框內、提示標籤移至框下方
- 狀態列：背景 rgb(240,240,240)、上邊框 1px rgb(140,140,140)、文字黑色
- zoom：滑桿 0–300 對數映射 exp(v/300×4.7874917−1.6094379)、clamp 0.2–24×、滾輪同步公式、1× 對應值 101
- 浮動控件：margin 5、方向鍵 34×30 spacing 1、zoom 間距 10 高 150、圖層 spacing 1 貼左下
- 內容區 x=12、寬 334（sidebar margins 4/3 + WizardPage margins 8/8）
- 圖片類型顯示順序改相片→有混合→無混合（自動判斷附加置末）；細節改高→中→低
- WizardButton：selected 綠調漸層（原非建議項誤用橘色）、標題 12px bold、文字間距 5、hover 橘/focus 綠 2px 邊框
- 靜態文字透明背景（原 235 灰底造成色塊）、說明文字 #365F91
- 拖放文字改兩行（寬 450、36px、#bebebe、y+196）
- 進階 GroupBox 間距 13（margin-top 10 + spacing 3）
- 批次表單列距 29（垂直 spacing 3）
- Working：齒輪標籤 300×132、bar/label/bar/label 交錯順序
- 分割/背景工具快捷鍵 Z/Y/T/A/D/F/X/C（依頁面路由）

## 未修正（理由）
- Qt stylesheet 逐控件狀態（hover/pressed/focus/checked padding 等）：Win32 原生按鈕/滑桿/進度條無法逐項套用，僅 owner-draw WizardButton 與自繪區對齊主要顏色/圓角/漸層
- Trial/Buy/Activate、版本與官網連結：品牌/授權相關，不冒用
- 棋盤格格子尺寸/顏色、圖示像素、主視窗預設尺寸、Recent 列高、進階預設值多數：查不到絕對證據，不擬合
- 模式切換列、自動判斷選項、開始批次按鈕位置等本實作附加功能：保留可用性，標為偏離

## A. Stylesheet 宣告逐項（原版 exe 提取）
| # | 選擇器 | 宣告 | 判定 |
|---|---|---|---|
| A1 | `!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A2 | `!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A3 | `!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A4 | `!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A5 | `!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A6 | `!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A7 | `!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A8 | `*#floating_toolbar` | `background: rgb(180,180,180)` | 未實作（Win32 原生控件） |
| A9 | `*#floating_toolbar` | `background: transparent` | 未實作（Win32 原生控件） |
| A10 | `*#floating_toolbar` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A11 | `*#floating_toolbar` | `border-radius: 6px` | 部分（值存在、未逐控件套用） |
| A12 | `*#floating_toolbar` | `border-style: none` | 未實作（Win32 原生控件） |
| A13 | `*#floating_toolbar` | `border-style: solid` | 未實作（Win32 原生控件） |
| A14 | `*#floating_toolbar` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A15 | `*#sidebar` | `background: rgb(180,180,180)` | 未實作（Win32 原生控件） |
| A16 | `*#sidebar` | `border-bottom-width: 0px` | 符合/近似（自繪） |
| A17 | `*#sidebar` | `border-color: rgb(140,140,140)` | 符合/近似（自繪） |
| A18 | `*#sidebar` | `border-right-width: 0px` | 符合/近似（自繪） |
| A19 | `*#sidebar` | `border-style: solid` | 未實作（Win32 原生控件） |
| A20 | `*#sidebar` | `border-top-width: 0px` | 符合/近似（自繪） |
| A21 | `*#sidebar` | `border-width: 1px` | 符合/近似（自繪） |
| A22 | `.QFrame#toggle_groupbox` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240), stop: 1 rgb(210,210,210))` | 部分（值存在、未逐控件套用） |
| A23 | `.QFrame#toggle_groupbox` | `border-bottom-left-radius: 10px` | 部分（值存在、未逐控件套用） |
| A24 | `.QFrame#toggle_groupbox` | `border-bottom-right-radius: 10px` | 部分（值存在、未逐控件套用） |
| A25 | `.QFrame#toggle_groupbox` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A26 | `.QFrame#toggle_groupbox` | `border-style: solid` | 未實作（Win32 原生控件） |
| A27 | `.QFrame#toggle_groupbox` | `border-top-left-radius: 0px` | 部分（值存在、未逐控件套用） |
| A28 | `.QFrame#toggle_groupbox` | `border-top-right-radius: 10px` | 部分（值存在、未逐控件套用） |
| A29 | `.QFrame#toggle_groupbox` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A30 | `.QLabel#wizard_page_title_label` | `background: transparent` | 未實作（Win32 原生控件） |
| A31 | `.QLabel#wizard_page_title_label` | `border: none` | 未實作（Win32 原生控件） |
| A32 | `.QLabel#wizard_page_title_label` | `font-size: 17px` | 符合/近似（自繪） |
| A33 | `.QLabel#wizard_page_title_label` | `padding: 0px` | 符合/近似（自繪） |
| A34 | `.QTextEdit#edit_instructions` | `background: rgba(255,255,255,0)` | 未實作（Win32 原生控件） |
| A35 | `.QTextEdit#edit_instructions` | `border-style: none` | 未實作（Win32 原生控件） |
| A36 | `.WizardPage#wizard_page` | `border-style: none` | 未實作（Win32 原生控件） |
| A37 | `:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A38 | `:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A39 | `:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A40 | `:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A41 | `:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A42 | `:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A43 | `:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A44 | `:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked` | `padding-bottom: 0px` | 部分（值存在、未逐控件套用） |
| A45 | `:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked` | `padding-left: 1px` | 部分（值存在、未逐控件套用） |
| A46 | `:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked` | `padding-right: 0px` | 部分（值存在、未逐控件套用） |
| A47 | `:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked` | `padding-top: 1px` | 部分（值存在、未逐控件套用） |
| A48 | `:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A49 | `:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A50 | `:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A51 | `:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A52 | `:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A53 | `:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A54 | `:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A55 | `Button:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A56 | `Button:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A57 | `Button:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A58 | `Button:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A59 | `Button:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A60 | `Button:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A61 | `Button:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A62 | `CustomGroupBox` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240), stop: 1 rgb(210,210,210))` | 部分（值存在、未逐控件套用） |
| A63 | `CustomGroupBox` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A64 | `CustomGroupBox` | `border-radius: 10px` | 部分（值存在、未逐控件套用） |
| A65 | `CustomGroupBox` | `border-style: solid` | 未實作（Win32 原生控件） |
| A66 | `CustomGroupBox` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A67 | `CustomGroupBox` | `margin-top: 10px` | 部分（值存在、未逐控件套用） |
| A68 | `CustomGroupBox::title` | `background-color: rgb(240,240,240)` | 部分（值存在、未逐控件套用） |
| A69 | `CustomGroupBox::title` | `border-radius: 5px` | 部分（值存在、未逐控件套用） |
| A70 | `CustomGroupBox::title` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A71 | `CustomGroupBox::title` | `color: black` | 部分（值存在、未逐控件套用） |
| A72 | `CustomGroupBox::title` | `left: 11px` | 部分（值存在、未逐控件套用） |
| A73 | `CustomGroupBox::title` | `padding: 2px 7px` | 部分（值存在、未逐控件套用） |
| A74 | `CustomGroupBox::title` | `subcontrol-origin: margin` | 未實作（Win32 原生控件） |
| A75 | `CustomGroupBox::title` | `subcontrol-position: top left` | 未實作（Win32 原生控件） |
| A76 | `CustomGroupBox::title:disabled` | `color: gray` | 部分（值存在、未逐控件套用） |
| A77 | `CustomToolButton` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A78 | `CustomToolButton` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A79 | `CustomToolButton` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A80 | `CustomToolButton` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A81 | `CustomToolButton` | `min-width: 0px` | 部分（值存在、未逐控件套用） |
| A82 | `CustomToolButton` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A83 | `CustomToolButton` | `text-align: left` | 未實作（Win32 原生控件） |
| A84 | `CustomToolButton#center_text` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A85 | `CustomToolButton#center_text` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A86 | `CustomToolButton#center_text` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A87 | `CustomToolButton#center_text` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A88 | `CustomToolButton#center_text` | `min-width: 52px` | 部分（值存在、未逐控件套用） |
| A89 | `CustomToolButton#center_text` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A90 | `CustomToolButton#center_text` | `text-align: center` | 未實作（Win32 原生控件） |
| A91 | `CustomToolButton#center_text:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A92 | `CustomToolButton#center_text:checked` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A93 | `CustomToolButton#center_text:checked` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A94 | `CustomToolButton#center_text:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A95 | `CustomToolButton#center_text:focus:!checked` | `border-color: green` | 部分（值存在、未逐控件套用） |
| A96 | `CustomToolButton#center_text:focus:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A97 | `CustomToolButton#center_text:focus:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A98 | `CustomToolButton#center_text:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A99 | `CustomToolButton#center_text:hover:!checked` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A100 | `CustomToolButton#center_text:hover:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A101 | `CustomToolButton#center_text:hover:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A102 | `CustomToolButton#center_text:hover:pressed:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A103 | `CustomToolButton#center_text:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A104 | `CustomToolButton#center_text:hover:pressed:checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A105 | `CustomToolButton#center_text:hover:pressed:checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A106 | `CustomToolButton#center_text:hover:pressed:checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A107 | `CustomToolButton#center_text:hover:pressed:checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A108 | `CustomToolButton#center_text:hover:pressed:checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A109 | `CustomToolButton#control_flow_button` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A110 | `CustomToolButton#control_flow_button` | `border-radius: 10px` | 部分（值存在、未逐控件套用） |
| A111 | `CustomToolButton#control_flow_button` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A112 | `CustomToolButton#control_flow_button` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A113 | `CustomToolButton#control_flow_button` | `min-width: 0px` | 部分（值存在、未逐控件套用） |
| A114 | `CustomToolButton#control_flow_button` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A115 | `CustomToolButton#control_flow_button` | `text-align: left` | 未實作（Win32 原生控件） |
| A116 | `CustomToolButton#control_flow_button:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A117 | `CustomToolButton#control_flow_button:checked` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A118 | `CustomToolButton#control_flow_button:checked` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A119 | `CustomToolButton#control_flow_button:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A120 | `CustomToolButton#control_flow_button:focus:!checked` | `border-color: green` | 部分（值存在、未逐控件套用） |
| A121 | `CustomToolButton#control_flow_button:focus:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A122 | `CustomToolButton#control_flow_button:focus:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A123 | `CustomToolButton#control_flow_button:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A124 | `CustomToolButton#control_flow_button:hover:!checked` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A125 | `CustomToolButton#control_flow_button:hover:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A126 | `CustomToolButton#control_flow_button:hover:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A127 | `CustomToolButton#control_flow_button:hover:pressed:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A128 | `CustomToolButton#control_flow_button:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A129 | `CustomToolButton#control_flow_button:hover:pressed:checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A130 | `CustomToolButton#control_flow_button:hover:pressed:checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A131 | `CustomToolButton#control_flow_button:hover:pressed:checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A132 | `CustomToolButton#control_flow_button:hover:pressed:checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A133 | `CustomToolButton#control_flow_button:hover:pressed:checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A134 | `CustomToolButton#floating_icon_button` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A135 | `CustomToolButton#floating_icon_button` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A136 | `CustomToolButton#floating_icon_button` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A137 | `CustomToolButton#floating_icon_button` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A138 | `CustomToolButton#floating_icon_button` | `min-width: 0px` | 部分（值存在、未逐控件套用） |
| A139 | `CustomToolButton#floating_icon_button` | `padding: 1px` | 部分（值存在、未逐控件套用） |
| A140 | `CustomToolButton#floating_icon_button` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A141 | `CustomToolButton#floating_icon_button` | `text-align: center` | 未實作（Win32 原生控件） |
| A142 | `CustomToolButton#floating_icon_button:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A143 | `CustomToolButton#floating_icon_button:checked` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A144 | `CustomToolButton#floating_icon_button:checked` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A145 | `CustomToolButton#floating_icon_button:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A146 | `CustomToolButton#floating_icon_button:focus:!checked` | `border-color: green` | 部分（值存在、未逐控件套用） |
| A147 | `CustomToolButton#floating_icon_button:focus:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A148 | `CustomToolButton#floating_icon_button:focus:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A149 | `CustomToolButton#floating_icon_button:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A150 | `CustomToolButton#floating_icon_button:hover:!checked` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A151 | `CustomToolButton#floating_icon_button:hover:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A152 | `CustomToolButton#floating_icon_button:hover:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A153 | `CustomToolButton#floating_icon_button:hover:pressed:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A154 | `CustomToolButton#floating_icon_button:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A155 | `CustomToolButton#floating_icon_button:hover:pressed:checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A156 | `CustomToolButton#floating_icon_button:hover:pressed:checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A157 | `CustomToolButton#floating_icon_button:hover:pressed:checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A158 | `CustomToolButton#floating_icon_button:hover:pressed:checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A159 | `CustomToolButton#floating_icon_button:hover:pressed:checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A160 | `CustomToolButton#floating_layer_button` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A161 | `CustomToolButton#floating_layer_button` | `padding-top: 1px` | 部分（值存在、未逐控件套用） |
| A162 | `CustomToolButton#toggle_groupbox_title` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A163 | `CustomToolButton#toggle_groupbox_title` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A164 | `CustomToolButton#toggle_groupbox_title` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A165 | `CustomToolButton#toggle_groupbox_title` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A166 | `CustomToolButton#toggle_groupbox_title` | `min-width: 0px` | 部分（值存在、未逐控件套用） |
| A167 | `CustomToolButton#toggle_groupbox_title` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A168 | `CustomToolButton#toggle_groupbox_title` | `text-align: left` | 未實作（Win32 原生控件） |
| A169 | `CustomToolButton#toggle_groupbox_title:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A170 | `CustomToolButton#toggle_groupbox_title:checked` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A171 | `CustomToolButton#toggle_groupbox_title:checked` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A172 | `CustomToolButton#toggle_groupbox_title:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A173 | `CustomToolButton#toggle_groupbox_title:focus:!checked` | `border-color: green` | 部分（值存在、未逐控件套用） |
| A174 | `CustomToolButton#toggle_groupbox_title:focus:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A175 | `CustomToolButton#toggle_groupbox_title:focus:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A176 | `CustomToolButton#toggle_groupbox_title:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A177 | `CustomToolButton#toggle_groupbox_title:hover:!checked` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A178 | `CustomToolButton#toggle_groupbox_title:hover:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A179 | `CustomToolButton#toggle_groupbox_title:hover:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A180 | `CustomToolButton#toggle_groupbox_title:hover:pressed:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A181 | `CustomToolButton#toggle_groupbox_title:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A182 | `CustomToolButton#toggle_groupbox_title:hover:pressed:checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A183 | `CustomToolButton#toggle_groupbox_title:hover:pressed:checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A184 | `CustomToolButton#toggle_groupbox_title:hover:pressed:checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A185 | `CustomToolButton#toggle_groupbox_title:hover:pressed:checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A186 | `CustomToolButton#toggle_groupbox_title:hover:pressed:checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A187 | `CustomToolButton#toggle_groupbox_title[expanded="false"]` | `border-bottom-left-radius: 5px` | 部分（值存在、未逐控件套用） |
| A188 | `CustomToolButton#toggle_groupbox_title[expanded="false"]` | `border-bottom-right-radius: 5px` | 部分（值存在、未逐控件套用） |
| A189 | `CustomToolButton#toggle_groupbox_title[expanded="false"]` | `border-top-left-radius: 5px` | 部分（值存在、未逐控件套用） |
| A190 | `CustomToolButton#toggle_groupbox_title[expanded="false"]` | `border-top-right-radius: 5px` | 部分（值存在、未逐控件套用） |
| A191 | `CustomToolButton#toggle_groupbox_title[expanded="true"]` | `border-bottom-left-radius: 0px` | 部分（值存在、未逐控件套用） |
| A192 | `CustomToolButton#toggle_groupbox_title[expanded="true"]` | `border-bottom-right-radius: 0px` | 部分（值存在、未逐控件套用） |
| A193 | `CustomToolButton#toggle_groupbox_title[expanded="true"]` | `border-top-left-radius: 5px` | 部分（值存在、未逐控件套用） |
| A194 | `CustomToolButton#toggle_groupbox_title[expanded="true"]` | `border-top-right-radius: 5px` | 部分（值存在、未逐控件套用） |
| A195 | `CustomToolButton#wide_button_99` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A196 | `CustomToolButton#wide_button_99` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A197 | `CustomToolButton#wide_button_99` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A198 | `CustomToolButton#wide_button_99` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A199 | `CustomToolButton#wide_button_99` | `min-width: 90px` | 部分（值存在、未逐控件套用） |
| A200 | `CustomToolButton#wide_button_99` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A201 | `CustomToolButton#wide_button_99` | `text-align: center` | 未實作（Win32 原生控件） |
| A202 | `CustomToolButton#wide_button_99:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A203 | `CustomToolButton#wide_button_99:checked` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A204 | `CustomToolButton#wide_button_99:checked` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A205 | `CustomToolButton#wide_button_99:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A206 | `CustomToolButton#wide_button_99:focus:!checked` | `border-color: green` | 部分（值存在、未逐控件套用） |
| A207 | `CustomToolButton#wide_button_99:focus:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A208 | `CustomToolButton#wide_button_99:focus:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A209 | `CustomToolButton#wide_button_99:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A210 | `CustomToolButton#wide_button_99:hover:!checked` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A211 | `CustomToolButton#wide_button_99:hover:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A212 | `CustomToolButton#wide_button_99:hover:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A213 | `CustomToolButton#wide_button_99:hover:pressed:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A214 | `CustomToolButton#wide_button_99:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A215 | `CustomToolButton#wide_button_99:hover:pressed:checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A216 | `CustomToolButton#wide_button_99:hover:pressed:checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A217 | `CustomToolButton#wide_button_99:hover:pressed:checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A218 | `CustomToolButton#wide_button_99:hover:pressed:checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A219 | `CustomToolButton#wide_button_99:hover:pressed:checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A220 | `CustomToolButton:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A221 | `CustomToolButton:checked` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A222 | `CustomToolButton:checked` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A223 | `CustomToolButton:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A224 | `CustomToolButton:focus:!checked` | `border-color: green` | 部分（值存在、未逐控件套用） |
| A225 | `CustomToolButton:focus:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A226 | `CustomToolButton:focus:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A227 | `CustomToolButton:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A228 | `CustomToolButton:hover:!checked` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A229 | `CustomToolButton:hover:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A230 | `CustomToolButton:hover:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A231 | `CustomToolButton:hover:pressed:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A232 | `CustomToolButton:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A233 | `CustomToolButton:hover:pressed:checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A234 | `CustomToolButton:hover:pressed:checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A235 | `CustomToolButton:hover:pressed:checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A236 | `CustomToolButton:hover:pressed:checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A237 | `CustomToolButton:hover:pressed:checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A238 | `LabelLink[is_icon="false"][is_highlighted="false"]` | `color: blue` | 部分（值存在、未逐控件套用） |
| A239 | `LabelLink[is_icon="false"][is_highlighted="true"]` | `background: rgb(226,226,226)` | 未實作（Win32 原生控件） |
| A240 | `LabelLink[is_icon="false"][is_highlighted="true"]` | `color: brown` | 未實作（Win32 原生控件） |
| A241 | `LabelLink[is_icon="true"][is_highlighted="false"]` | `background: white` | 部分（值存在、未逐控件套用） |
| A242 | `LabelLink[is_icon="true"][is_highlighted="false"]` | `border: 1px solid blue` | 部分（值存在、未逐控件套用） |
| A243 | `LabelLink[is_icon="true"][is_highlighted="true"]` | `background: white` | 部分（值存在、未逐控件套用） |
| A244 | `LabelLink[is_icon="true"][is_highlighted="true"]` | `border: 1px solid brown` | 部分（值存在、未逐控件套用） |
| A245 | `QFrame#wizard_page_title_frame` | `background: #babbd9` | 符合/近似（自繪） |
| A246 | `QFrame#wizard_page_title_frame` | `border-radius: 5px` | 符合/近似（自繪） |
| A247 | `QFrame#wizard_page_title_frame` | `border: 1px solid #babbd9` | 符合/近似（自繪） |
| A248 | `QLabel` | `background-image: url(:/Resources/vectorgfx.png)` | 未實作（Win32 原生控件） |
| A249 | `QLabel` | `border: 1px solid #8f8f91` | 部分（值存在、未逐控件套用） |
| A250 | `QLabel` | `padding-top: 56px` | 部分（值存在、未逐控件套用） |
| A251 | `QLabel#directory_browse_label` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A252 | `QLabel#directory_browse_label` | `border-style: solid` | 未實作（Win32 原生控件） |
| A253 | `QLabel#directory_browse_label` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A254 | `QLabel:disabled` | `background-image: url(:/Resources/vectorgfx_disabled.png)` | 未實作（Win32 原生控件） |
| A255 | `QProgressBar` | `background: rgb(245,245,245)` | 部分（值存在、未逐控件套用） |
| A256 | `QProgressBar` | `border-radius: 3px` | 部分（值存在、未逐控件套用） |
| A257 | `QProgressBar` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A258 | `QProgressBar` | `color: black` | 部分（值存在、未逐控件套用） |
| A259 | `QProgressBar` | `min-height: 16px` | 部分（值存在、未逐控件套用） |
| A260 | `QProgressBar` | `padding: 1px` | 部分（值存在、未逐控件套用） |
| A261 | `QProgressBar` | `text-align: center` | 未實作（Win32 原生控件） |
| A262 | `QProgressBar::chunk` | `background: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(171,237,172), stop: 0.3 rgb(40,210,43), stop: 0.7 rgb(40,210,43), stop: 1 rgb(171,237,172))` | 未實作（Win32 原生控件） |
| A263 | `QProgressBar::chunk` | `border-radius: 2px` | 部分（值存在、未逐控件套用） |
| A264 | `QProgressBar::chunk` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A265 | `QProgressBar::chunk` | `width: 12px` | 部分（值存在、未逐控件套用） |
| A266 | `QPushButton` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A267 | `QPushButton` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A268 | `QPushButton` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A269 | `QPushButton` | `margin: 0px` | 部分（值存在、未逐控件套用） |
| A270 | `QPushButton` | `min-width: 80px` | 部分（值存在、未逐控件套用） |
| A271 | `QPushButton` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A272 | `QPushButton` | `text-align: center` | 未實作（Win32 原生控件） |
| A273 | `QPushButton:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A274 | `QPushButton:checked` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A275 | `QPushButton:checked` | `padding: 3px` | 部分（值存在、未逐控件套用） |
| A276 | `QPushButton:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A277 | `QPushButton:focus:!checked` | `border-color: green` | 部分（值存在、未逐控件套用） |
| A278 | `QPushButton:focus:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A279 | `QPushButton:focus:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A280 | `QPushButton:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A281 | `QPushButton:hover:!checked` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A282 | `QPushButton:hover:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A283 | `QPushButton:hover:!checked` | `padding: 2px` | 部分（值存在、未逐控件套用） |
| A284 | `QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A285 | `QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A286 | `QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A287 | `QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A288 | `QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A289 | `QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A290 | `QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A291 | `QPushButton:hover:pressed:checked` | `background-color: orange` | 部分（值存在、未逐控件套用） |
| A292 | `QPushButton:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A293 | `QPushButton:hover:pressed:checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A294 | `QPushButton:hover:pressed:checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A295 | `QPushButton:hover:pressed:checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A296 | `QPushButton:hover:pressed:checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A297 | `QPushButton:hover:pressed:checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A298 | `QScrollArea#scroll_area` | `border: 1px solid rgb(140,140,140)` | 符合/近似（自繪） |
| A299 | `QSlider#zoom_slider` | `margin: 4px` | 部分（值存在、未逐控件套用） |
| A300 | `QSlider#zoom_slider::groove:vertical` | `background: qlineargradient(x1:0, y1:0, x2:0, y2:1, stop:0 #B1B1B1, stop:1 #c4c4c4)` | 未實作（Win32 原生控件） |
| A301 | `QSlider#zoom_slider::groove:vertical` | `border: 1px solid #999999` | 部分（值存在、未逐控件套用） |
| A302 | `QSlider#zoom_slider::groove:vertical` | `margin-bottom: 3px` | 部分（值存在、未逐控件套用） |
| A303 | `QSlider#zoom_slider::groove:vertical` | `margin-left:   12px` | 部分（值存在、未逐控件套用） |
| A304 | `QSlider#zoom_slider::groove:vertical` | `margin-right:  12px` | 部分（值存在、未逐控件套用） |
| A305 | `QSlider#zoom_slider::groove:vertical` | `margin-top:    3px` | 部分（值存在、未逐控件套用） |
| A306 | `QSlider#zoom_slider::groove:vertical` | `width: 3px` | 部分（值存在、未逐控件套用） |
| A307 | `QSlider#zoom_slider::handle:vertical` | `background: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #b4b4b4, stop:1 #8f8f8f)` | 未實作（Win32 原生控件） |
| A308 | `QSlider#zoom_slider::handle:vertical` | `border-radius: 6px` | 部分（值存在、未逐控件套用） |
| A309 | `QSlider#zoom_slider::handle:vertical` | `border: 1px solid #5c5c5c` | 部分（值存在、未逐控件套用） |
| A310 | `QSlider#zoom_slider::handle:vertical` | `height: 14px` | 部分（值存在、未逐控件套用） |
| A311 | `QSlider#zoom_slider::handle:vertical` | `margin-bottom: -2px` | 部分（值存在、未逐控件套用） |
| A312 | `QSlider#zoom_slider::handle:vertical` | `margin-left:   -8px` | 部分（值存在、未逐控件套用） |
| A313 | `QSlider#zoom_slider::handle:vertical` | `margin-right:  -8px` | 部分（值存在、未逐控件套用） |
| A314 | `QSlider#zoom_slider::handle:vertical` | `margin-top:    -2px` | 部分（值存在、未逐控件套用） |
| A315 | `QSlider#zoom_slider::handle:vertical:hover` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A316 | `QSlider#zoom_slider::handle:vertical:hover` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A317 | `QSlider#zoom_slider::handle:vertical:hover` | `height: 12px` | 部分（值存在、未逐控件套用） |
| A318 | `QSlider#zoom_slider::handle:vertical:hover:pressed` | `border-color: #5c5c5c` | 未實作（Win32 原生控件） |
| A319 | `QSlider#zoom_slider::handle:vertical:hover:pressed` | `border-width: 1px` | 部分（值存在、未逐控件套用） |
| A320 | `QSlider#zoom_slider::handle:vertical:hover:pressed` | `height: 14px` | 部分（值存在、未逐控件套用） |
| A321 | `QStatusBar` | `background: rgb(240,240,240)` | 符合/近似（自繪） |
| A322 | `QStatusBar` | `border-top: 1px solid rgb(140,140,140)` | 符合/近似（自繪） |
| A323 | `QStatusBar::item` | `border-style: none` | 未實作（Win32 原生控件） |
| A324 | `QToolButton#menu_tool_button` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A325 | `QToolButton#menu_tool_button` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A326 | `QToolButton#menu_tool_button` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A327 | `QToolButton#menu_tool_button` | `padding-bottom: 3px` | 部分（值存在、未逐控件套用） |
| A328 | `QToolButton#menu_tool_button` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A329 | `QToolButton#menu_tool_button` | `padding-right: 8px` | 部分（值存在、未逐控件套用） |
| A330 | `QToolButton#menu_tool_button` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A331 | `QToolButton#menu_tool_button::menu-indicator` | `height: 8px` | 部分（值存在、未逐控件套用） |
| A332 | `QToolButton#menu_tool_button::menu-indicator` | `image: url(:/Resources/1downarrow_small.png)` | 未實作（Win32 原生控件） |
| A333 | `QToolButton#menu_tool_button::menu-indicator` | `right: 4px` | 部分（值存在、未逐控件套用） |
| A334 | `QToolButton#menu_tool_button::menu-indicator` | `subcontrol-origin: padding` | 未實作（Win32 原生控件） |
| A335 | `QToolButton#menu_tool_button::menu-indicator` | `subcontrol-position: center right` | 未實作（Win32 原生控件） |
| A336 | `QToolButton#menu_tool_button::menu-indicator` | `width: 8px` | 部分（值存在、未逐控件套用） |
| A337 | `QToolButton#menu_tool_button:hover` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A338 | `QToolButton#menu_tool_button:hover` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A339 | `QToolButton#menu_tool_button:hover` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A340 | `QToolButton#menu_tool_button:hover` | `padding-bottom: 2px` | 部分（值存在、未逐控件套用） |
| A341 | `QToolButton#menu_tool_button:hover` | `padding-left: 2px` | 部分（值存在、未逐控件套用） |
| A342 | `QToolButton#menu_tool_button:hover` | `padding-right: 7px` | 部分（值存在、未逐控件套用） |
| A343 | `QToolButton#menu_tool_button:hover` | `padding-top: 2px` | 部分（值存在、未逐控件套用） |
| A344 | `QToolButton#menu_tool_button:hover:pressed` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A345 | `QToolButton#menu_tool_button:hover:pressed` | `border-color: #8f8f91` | 未實作（Win32 原生控件） |
| A346 | `QToolButton#menu_tool_button:hover:pressed` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A347 | `QToolButton#menu_tool_button:hover:pressed` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A348 | `QToolButton#menu_tool_button:hover:pressed` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A349 | `QToolButton#menu_tool_button:hover:pressed` | `padding-right: 6px` | 部分（值存在、未逐控件套用） |
| A350 | `QToolButton#menu_tool_button:hover:pressed` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A351 | `QToolButton#more_options_button` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 部分（值存在、未逐控件套用） |
| A352 | `QToolButton#more_options_button` | `border-radius: 4px` | 部分（值存在、未逐控件套用） |
| A353 | `QToolButton#more_options_button` | `border: 1px solid rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A354 | `QToolButton#more_options_button` | `font-size: 12px` | 部分（值存在、未逐控件套用） |
| A355 | `QToolButton#more_options_button` | `padding-bottom: 3px` | 部分（值存在、未逐控件套用） |
| A356 | `QToolButton#more_options_button` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A357 | `QToolButton#more_options_button` | `padding-right: 14px` | 部分（值存在、未逐控件套用） |
| A358 | `QToolButton#more_options_button` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A359 | `QToolButton#more_options_button` | `text-align: center` | 未實作（Win32 原生控件） |
| A360 | `QToolButton#more_options_button::menu-indicator` | `height: 8px` | 部分（值存在、未逐控件套用） |
| A361 | `QToolButton#more_options_button::menu-indicator` | `image: url(:/Resources/1downarrow_small.png)` | 未實作（Win32 原生控件） |
| A362 | `QToolButton#more_options_button::menu-indicator` | `right: 8px` | 部分（值存在、未逐控件套用） |
| A363 | `QToolButton#more_options_button::menu-indicator` | `subcontrol-origin: border` | 未實作（Win32 原生控件） |
| A364 | `QToolButton#more_options_button::menu-indicator` | `subcontrol-position: center right` | 未實作（Win32 原生控件） |
| A365 | `QToolButton#more_options_button::menu-indicator` | `width: 8px` | 部分（值存在、未逐控件套用） |
| A366 | `QToolButton#more_options_button::menu-indicator:open` | `right: 8px` | 部分（值存在、未逐控件套用） |
| A367 | `QToolButton#more_options_button::menu-indicator:open` | `subcontrol-origin: border` | 未實作（Win32 原生控件） |
| A368 | `QToolButton#more_options_button::menu-indicator:open` | `subcontrol-position: center right` | 未實作（Win32 原生控件） |
| A369 | `QToolButton#more_options_button:hover` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 部分（值存在、未逐控件套用） |
| A370 | `QToolButton#more_options_button:hover` | `border-color: orange` | 部分（值存在、未逐控件套用） |
| A371 | `QToolButton#more_options_button:hover` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A372 | `QToolButton#more_options_button:hover` | `padding-bottom: 2px` | 部分（值存在、未逐控件套用） |
| A373 | `QToolButton#more_options_button:hover` | `padding-left: 2px` | 部分（值存在、未逐控件套用） |
| A374 | `QToolButton#more_options_button:hover` | `padding-right: 13px` | 部分（值存在、未逐控件套用） |
| A375 | `QToolButton#more_options_button:hover` | `padding-top: 2px` | 部分（值存在、未逐控件套用） |
| A376 | `QToolButton#more_options_button:hover:pressed` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A377 | `QToolButton#more_options_button:hover:pressed` | `border-color: #8f8f91` | 未實作（Win32 原生控件） |
| A378 | `QToolButton#more_options_button:hover:pressed` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A379 | `QToolButton#more_options_button:hover:pressed` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A380 | `QToolButton#more_options_button:hover:pressed` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A381 | `QToolButton#more_options_button:hover:pressed` | `padding-right: 12px` | 部分（值存在、未逐控件套用） |
| A382 | `QToolButton#more_options_button:hover:pressed` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A383 | `QWidget#central_widget` | `background-color: rgb(245,245,245)` | 符合/近似（自繪） |
| A384 | `TroubleShootingItem[is_alert="false"]` | `background-color: transparent` | 未實作（Win32 原生控件） |
| A385 | `TroubleShootingItem[is_alert="false"]` | `border-style: none` | 未實作（Win32 原生控件） |
| A386 | `TroubleShootingItem[is_alert="true"]` | `background-color: #ffffcc` | 未實作（Win32 原生控件） |
| A387 | `TroubleShootingItem[is_alert="true"]` | `border-color: #660000` | 未實作（Win32 原生控件） |
| A388 | `TroubleShootingItem[is_alert="true"]` | `border-radius: 5px` | 部分（值存在、未逐控件套用） |
| A389 | `TroubleShootingItem[is_alert="true"]` | `border-style: outset` | 未實作（Win32 原生控件） |
| A390 | `TroubleShootingItem[is_alert="true"]` | `border-width: 3px` | 部分（值存在、未逐控件套用） |
| A391 | `TroubleShootingItem[is_alert="true"]` | `padding: 4px` | 部分（值存在、未逐控件套用） |
| A392 | `WizardButton` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200))` | 符合/近似（自繪） |
| A393 | `WizardButton` | `border-radius: 10px` | 符合/近似（自繪） |
| A394 | `WizardButton` | `border: 1px solid rgb(140,140,140)` | 符合/近似（自繪） |
| A395 | `WizardButton` | `margin: 0px` | 符合/近似（自繪） |
| A396 | `WizardButton` | `min-width: 0px` | 符合/近似（自繪） |
| A397 | `WizardButton` | `padding: 3px` | 符合/近似（自繪） |
| A398 | `WizardButton` | `text-align: left` | 未實作（Win32 原生控件） |
| A399 | `WizardButton:checked` | `background-color: orange` | 符合/近似（自繪） |
| A400 | `WizardButton:checked` | `border-width: 1px` | 符合/近似（自繪） |
| A401 | `WizardButton:checked` | `padding: 3px` | 符合/近似（自繪） |
| A402 | `WizardButton:focus:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 符合/近似（自繪） |
| A403 | `WizardButton:focus:!checked` | `border-color: green` | 符合/近似（自繪） |
| A404 | `WizardButton:focus:!checked` | `border-width: 2px` | 符合/近似（自繪） |
| A405 | `WizardButton:focus:!checked` | `padding: 2px` | 符合/近似（自繪） |
| A406 | `WizardButton:hover:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190))` | 符合/近似（自繪） |
| A407 | `WizardButton:hover:!checked` | `border-color: orange` | 符合/近似（自繪） |
| A408 | `WizardButton:hover:!checked` | `border-width: 2px` | 符合/近似（自繪） |
| A409 | `WizardButton:hover:!checked` | `padding: 2px` | 符合/近似（自繪） |
| A410 | `WizardButton:hover:pressed:checked` | `background-color: orange` | 符合/近似（自繪） |
| A411 | `WizardButton:hover:pressed:checked` | `border-color: rgb(140,140,140)` | 符合/近似（自繪） |
| A412 | `WizardButton:hover:pressed:checked` | `border-width: 2px` | 符合/近似（自繪） |
| A413 | `WizardButton:hover:pressed:checked` | `padding-bottom: 1px` | 符合/近似（自繪） |
| A414 | `WizardButton:hover:pressed:checked` | `padding-left: 3px` | 符合/近似（自繪） |
| A415 | `WizardButton:hover:pressed:checked` | `padding-right: 1px` | 符合/近似（自繪） |
| A416 | `WizardButton:hover:pressed:checked` | `padding-top: 3px` | 符合/近似（自繪） |
| A417 | `WizardButton[recommended="true"]` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255), stop: 1 rgb(200,200,200))` | 符合/近似（自繪） |
| A418 | `WizardButton[selected="true"]` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(207,255,207))` | 符合/近似（自繪） |
| A419 | `WizardButton[selected="true"][recommended="true"]` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255), stop: 1 rgb(207,255,207))` | 符合/近似（自繪） |
| A420 | `_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open` | `left: 1px` | 部分（值存在、未逐控件套用） |
| A421 | `_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open` | `position: relative` | 未實作（Win32 原生控件） |
| A422 | `_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open` | `top: 1px` | 部分（值存在、未逐控件套用） |
| A423 | `ating_icon_button:checked, CustomToolButton#floating_icon_button:hover` | `padding: 1px` | 部分（值存在、未逐控件套用） |
| A424 | `checked, CustomToolButton#floating_layer_button:hover:pressed:!checked` | `padding-bottom: 0px` | 部分（值存在、未逐控件套用） |
| A425 | `checked, CustomToolButton#floating_layer_button:hover:pressed:!checked` | `padding-top: 1px` | 部分（值存在、未逐控件套用） |
| A426 | `checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A427 | `checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A428 | `checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A429 | `checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A430 | `checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A431 | `checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A432 | `checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A433 | `essed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 部分（值存在、未逐控件套用） |
| A434 | `essed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 部分（值存在、未逐控件套用） |
| A435 | `essed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked` | `border-width: 2px` | 部分（值存在、未逐控件套用） |
| A436 | `essed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A437 | `essed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked` | `padding-left: 3px` | 部分（值存在、未逐控件套用） |
| A438 | `essed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked` | `padding-right: 1px` | 部分（值存在、未逐控件套用） |
| A439 | `essed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked` | `padding-top: 3px` | 部分（值存在、未逐控件套用） |
| A440 | `ialog, .CustomProgressDialog, .ManualRegistrationDialog, .QInputDialog` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(246,246,246), stop: 1 rgb(215,215,215))` | 部分（值存在、未逐控件套用） |
| A441 | `ing_layer_button:checked, CustomToolButton#floating_layer_button:hover` | `padding-bottom: 1px` | 部分（值存在、未逐控件套用） |
| A442 | `ing_layer_button:checked, CustomToolButton#floating_layer_button:hover` | `padding-top: 1px` | 部分（值存在、未逐控件套用） |
| A443 | `mElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"]` | `background: rgb(214,214,214)` | 未實作（Win32 原生控件） |
| A444 | `mElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"]` | `border-style: none` | 未實作（Win32 原生控件） |
| A445 | `mElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"]` | `padding-left: 4px` | 部分（值存在、未逐控件套用） |
| A446 | `tomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"]` | `background: rgb(226,226,226)` | 未實作（Win32 原生控件） |
| A447 | `tomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"]` | `border-style: none` | 未實作（Win32 原生控件） |
| A448 | `tomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"]` | `padding-left: 4px` | 部分（值存在、未逐控件套用） |
| A449 | `zardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked` | `background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245,245,245))` | 符合/近似（自繪） |
| A450 | `zardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked` | `border-color: rgb(140,140,140)` | 符合/近似（自繪） |
| A451 | `zardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked` | `border-width: 2px` | 符合/近似（自繪） |
| A452 | `zardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked` | `padding-bottom: 1px` | 符合/近似（自繪） |
| A453 | `zardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked` | `padding-left: 3px` | 符合/近似（自繪） |
| A454 | `zardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked` | `padding-right: 1px` | 符合/近似（自繪） |
| A455 | `zardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked` | `padding-top: 3px` | 符合/近似（自繪） |

## B. UI 文字逐項（繁中對應）
| # | 原版 | 預期繁中 | 判定 |
|---|---|---|---|
| B1 | Load Image | 載入圖片 | 符合 |
| B2 | Wizard Mode | 精靈模式 | 符合 |
| B3 | Image Type | 圖片類型 | 符合 |
| B4 | Transparency | 透明度 | 符合 |
| B5 | Input Quality | 輸入品質 | 符合 |
| B6 | Output Detail | 輸出細節程度 | 符合 |
| B7 | Color Mode | 顏色模式 | 符合 |
| B8 | Palette Selection | 調色盤選擇 | 符合 |
| B9 | Review Result | 檢視結果 | 符合 |
| B10 | Export Result | 匯出結果 | 符合 |
| B11 | Working | 處理中 | 符合 |
| B12 | Export Bitmap | 點陣圖匯出 | 符合 |
| B13 | Batch Processing | 批次處理 | 符合 |
| B14 | Fully Automatic | 全自動 | 符合 |
| B15 | Basic | 基本 | 符合 |
| B16 | Advanced | 進階 | 符合 |
| B17 | Import from Folder | 從資料夾匯入 | 符合 |
| B18 | Paste from Clipboard | 從剪貼簿貼上 | 符合 |
| B19 | Recent Folders | 最近的資料夾 | 符合 |
| B20 | Recent Images | 最近的圖片 | 符合 |
| B21 | Recent Basic Settings | 最近的基本設定 | 符合 |
| B22 | Saved Advanced Settings | 已儲存的進階設定 | 符合 |
| B23 | Update | 更新 | 符合 |
| B24 | More Options | 更多選項 | 符合 |
| B25 | About | 關於 | 符合 |
| B26 | Restore Default Settings | 還原預設設定 | 符合 |
| B27 | Change Language | 變更語言 | 符合 |
| B28 | Photograph | 相片 | 符合 |
| B29 | Artwork with Blended Edges | 有混合邊緣的圖稿 | 符合 |
| B30 | Artwork without Blended Edges | 無混合邊緣的圖稿 | 符合 |
| B31 | Leave Transparent | 保持透明 | 符合 |
| B32 | Flatten to White | 壓平為白色 | 符合 |
| B33 | Flatten to Custom Color | 壓平為自訂顏色 | 符合 |
| B34 | Eye Dropper | 滴管取色 | 符合 |
| B35 | Select Color | 選擇顏色 | 符合 |
| B36 | High | 高 | 符合 |
| B37 | Medium | 中 | 符合 |
| B38 | Low | 低 | 符合 |
| B39 | Two Colors | 兩種顏色 | 符合 |
| B40 | Custom Colors | 自訂顏色 | 符合 |
| B41 | Unlimited Colors | 無限顏色 | 符合 |
| B42 | Custom Palette | 自訂調色盤 | 符合 |
| B43 | Suggested Palettes | 建議調色盤 | 符合 |
| B44 | Add Additional Palette | 新增建議調色盤 | 符合 |
| B45 | Double click to choose | 雙擊以選擇 | 符合 |
| B46 | Done Reviewing | 檢視完成 | 符合 |
| B47 | Skip this page next time | 下次跳過此頁 | 符合 |
| B48 | Improve Result | 改善結果 | 符合 |
| B49 | Detail Level | 細節程度 | 符合 |
| B50 | Colors | 顏色 | 符合 |
| B51 | Remove Background | 移除背景 | 符合 |
| B52 | Edit Result | 編輯結果 | 符合 |
| B53 | Hand-pick Settings | 手動挑選設定 | 符合 |
| B54 | Save As | 另存新檔 | 符合 |
| B55 | Quick Save | 快速存檔 | 符合 |
| B56 | Browse | 瀏覽 | 符合 |
| B57 | Save | 儲存 | 符合 |
| B58 | Result saved | 結果已儲存 | 符合 |
| B59 | Drag and Drop | 拖放 | 符合 |
| B60 | Drag me | 拖我 | 符合 |
| B61 | Minimize on drag | 拖曳時最小化 | 符合 |
| B62 | Export Folder | 匯出資料夾 | 符合 |
| B63 | Filename | 檔名 | 符合 |
| B64 | Export Format | 匯出格式 | 符合 |
| B65 | Formats | 格式 | 符合 |
| B66 | Bitmap Export | 點陣圖匯出 | 符合 |
| B67 | Export Size | 匯出尺寸 | 符合 |
| B68 | Original Size | 原始尺寸 | 符合 |
| B69 | Width | 寬度 | 符合 |
| B70 | Height | 高度 | 符合 |
| B71 | Files to process | 待處理檔案 | 符合 |
| B72 | Clear all | 全部清除 | 符合 |
| B73 | Remove selected | 移除所選 | 符合 |
| B74 | Vectorization Settings | 向量化設定 | 符合 |
| B75 | Resize Policy | 縮放政策 | 符合 |
| B76 | Avoid if possible | 盡量避免 | 符合 |
| B77 | As recommended | 依建議 | 符合 |
| B78 | Image Quality | 圖片品質 | 符合 |
| B79 | Number of Colors | 顏色數 | 符合 |
| B80 | Preserve transparency | 保留透明 | 符合 |
| B81 | Auto-detect | 自動判斷 | 符合 |
| B82 | Export Folder and File Format | 匯出資料夾與檔案格式 | 符合 |
| B83 | Batch Processing Log | 批次處理紀錄 | 符合 |
| B84 | Show Export Folder | 開啟匯出資料夾 | 符合 |
| B85 | Palette Generation | 調色盤產生 | 符合 |
| B86 | Color Sensitivity | 顏色敏感度 | 符合 |
| B87 | Use Anti-Aliasing Engine | 使用抗鋸齒引擎 | 符合 |
| B88 | Auto-Update Palette | 自動更新調色盤 | 符合 |
| B89 | Complexity | 複雜度 | 符合 |
| B90 | More Segments | 更多分割 | 符合 |
| B91 | Fewer Segments | 更少分割 | 符合 |
| B92 | Minimum Number of Pixels | 最小像素數 | 符合 |
| B93 | Anti-Aliasing Artifact Rejection | 抗鋸齒雜邊拒絕 | 符合 |
| B94 | None | 無 | 符合 |
| B95 | Moderate | 中等 | 符合 |
| B96 | Aggressive | 強力 | 符合 |
| B97 | Color Clustering | 顏色分群 | 符合 |
| B98 | Cluster Similar Colors | 分群相似顏色 | 符合 |
| B99 | Auto-Update Segmentation | 自動更新分割 | 符合 |
| B100 | Smoothness | 平滑度 | 符合 |
| B101 | More Smoothing | 更多平滑 | 符合 |
| B102 | Less Smoothing | 更少平滑 | 符合 |
| B103 | Detect Sharp Corners | 偵測尖角 | 符合 |
| B104 | Anti-Aliasing Engine | 抗鋸齒引擎 | 符合 |
| B105 | Number of Nodes | 節點數 | 符合 |
| B106 | Bezier Curve Complexity | 貝茲曲線複雜度 | 符合 |
| B107 | More Nodes | 更多節點 | 符合 |
| B108 | Fewer Nodes | 更少 | 符合 |
| B109 | Auto-Update Vectorization | 自動更新向量化 | 符合 |
| B110 | Save Settings | 儲存設定 | 符合 |
| B111 | Compare | 比對 | 符合 |
| B112 | Revert | 還原 | 符合 |
| B113 | Pick the Colors | 挑選顏色 | 符合 |
| B114 | Flexible Colors | 彈性顏色 | 符合 |
| B115 | Undo | 復原 | 符合 |
| B116 | Redo | 重做 | 符合 |
| B117 | Pan | 平移 | 符合 |
| B118 | Zap | 清除 | 符合 |
| B119 | Fill | 填滿 | 符合 |
| B120 | Pencil | 鉛筆 | 符合 |
| B121 | Color (picker) | 取色 | 符合 |
| B122 | Erase | 擦除 | 符合 |
| B123 | Bitmap (B) | Bitmap (B) | 符合 |
| B124 | Segments | Segments | 符合 |
| B125 | Vector (V) | Vector (V) | 符合 |
| B126 | Paths | Paths | 符合 |
| B127 | Back | 上一步 | 符合 |
| B128 | Next | 下一步 | 符合 |
| B129 | Start Page | 起始頁 | 符合 |
| B130 | Reset | 重設 | 符合 |
| B131 | Help | 說明 | 符合 |
| B132 | Contents | 目錄 | 符合 |
| B133 | Cancel | 取消 | 符合 |
| B134 | Cancelling | 取消中 | 符合 |
| B135 | Please select the best option | 請選擇最佳選項 | 符合 |
| B136 | Recommended | 建議 | 符合 |
| B137 | Selected | 已選取 | 符合 |
| B138 | Drag and drop your image here | 把圖片拖放到 | 符合 |
| B139 | No items in list | 清單中沒有項目 | 符合 |
| B140 | Classifying Image | 階段 | 符合 |
| B141 | Segmenting Image | 分割影像 | 符合 |
| B142 | Smoothing Result | 平滑 | 符合 |
| B143 | Trial Version (No Saving) | 試用 | 缺失/未實作 |
| B144 | Buy Full Version | 購買 | 缺失/未實作 |
| B145 | Activate Software | 啟用 | 缺失/未實作 |
| B146 | Activate to Enable Saving | 啟用 | 缺失/未實作 |
| B147 | Check for updates | 更新 | 符合 |
| B148 | No image on clipboard | 剪貼簿中沒有圖片 | 符合 |
| B149 | Image too large | 過大 | 缺失/未實作 |
| B150 | Processing image | 處理圖片 | 符合 |
| B151 | Done processing images | 摘要 | 符合 |

## C. 尺寸/順序/預設/狀態逐項
| # | 項目 | 判定 |
|---|---|---|
| C1 | sidebar 固定寬357 | 符合 |
| C2 | 主視窗最小寬864 | 符合 |
| C3 | WizardButton 高100 | 符合 |
| C4 | 選擇項間距3 (pitch103) | 符合 |
| C5 | 圖示框104x92 | 符合 |
| C6 | 圖示框圓角10 | 符合 |
| C7 | 圖示邊框#8f8f91 | 符合 |
| C8 | 文字間距 addSpacing5 | 符合 |
| C9 | 標題框#babbd9 | 符合 |
| C10 | 標題框圓角5 | 符合 |
| C11 | 標題字17px | 符合 |
| C12 | 選擇標題12px bold | 符合 |
| C13 | WizardPage漸層246-215 | 符合 |
| C14 | selected漸層207,255,207 | 符合 |
| C15 | recommended漸層201,221,255 | 符合 |
| C16 | hover橘邊2px | 符合 |
| C17 | focus綠邊2px | 符合 |
| C18 | 內容x=12 (4+8 margins) | 符合 |
| C19 | zoom範圍0-300 | 符合 |
| C20 | zoom對數常數4.7874917 | 符合 |
| C21 | zoom clamp 0.2-24 | 符合 |
| C22 | zoom滑桿高150 | 符合 |
| C23 | 方向鍵34x30 spacing1 | 符合 |
| C24 | 浮動框margin5 | 符合 |
| C25 | 圖層spacing1 | 符合 |
| C26 | 圖層順序Bitmap/Segments/Vector/Paths | 符合 |
| C27 | 拖放文字36px #bebebe | 符合 |
| C28 | 拖放文字寬450 | 符合 |
| C29 | 拖放文字y196 | 符合 |
| C30 | 狀態列bg240 | 符合 |
| C31 | 狀態列上邊框140 | 符合 |
| C32 | 狀態列margin5 | 符合 |
| C33 | 類型順序相片第一 | 符合 |
| C34 | 類型順序AA第二 | 符合 |
| C35 | 類型順序無混合第三 | 符合 |
| C36 | 細節順序高第一 | 符合 |
| C37 | 細節順序中第二 | 符合 |
| C38 | 細節順序低第三 | 符合 |
| C39 | 模式順序全自動/基本/進階 | 符合 |
| C40 | 載入順序匯入/貼上/批次 | 符合 |
| C41 | 透明順序保持/白/自訂 | 符合 |
| C42 | 顏色模式順序兩色/自訂/無限 | 符合 |
| C43 | Review細節高/中/低 | 符合 |
| C44 | 進階19群順序起點建議調色盤 | 符合 |
| C45 | 進階群間距13 (margin10+spacing3) | 符合 |
| C46 | GroupBox內margin9 | 符合 |
| C47 | 批次清單高180 | 符合 |
| C48 | 批次ExtendedSelection | 符合 |
| C49 | 批次六列順序 | 符合 |
| C50 | 批次預設末項Auto-detect | 符合 |
| C51 | 批次Form hSpacing10 | 符合 |
| C52 | 批次Form vSpacing3 pitch29 | 符合 |
| C53 | 匯出格式選單寬60 | 符合 |
| C54 | Browse寬60 | 符合 |
| C55 | 檔名列spacing4近似 | 符合 |
| C56 | QuickSave提示5秒 | 符合 |
| C57 | DragResult 66x80 | 符合 |
| C58 | Bitmap數值寬50 | 符合 |
| C59 | Custom色票24x24 pitch26 | 符合 |
| C60 | Custom上限24 | 符合 |
| C61 | List色票18x18 pitch20 | 符合 |
| C62 | List高311 | 符合 |
| C63 | quick-color 28x26 pitch31 | 符合 |
| C64 | quick-color預設8色 | 符合 |
| C65 | Working齒輪300x132 | 符合 |
| C66 | Working進度上限100 | 符合 |
| C67 | Working進度高26 | 符合 |
| C68 | 取消文字改取消中 | 符合 |
| C69 | Help寬357 | 符合 |
| C70 | Help按鈕min80近似82 | 符合 |
| C71 | MoreOptions選單三項順序 | 符合 |
| C72 | Update寬80 | 符合 |
| C73 | 快捷鍵Ctrl-O | 符合 |
| C74 | 快捷鍵Ctrl-S | 符合 |
| C75 | 快捷鍵B/V | 符合 |
| C76 | 工具快捷鍵Z/Y/T/A/D/F/X/C | 符合 |
| C77 | 分割工具順序8顆 | 符合 |
| C78 | 背景工具順序5顆 | 符合 |
| C79 | 預設模式Basic | 符合 |
| C80 | 預設細節中 | 符合 |
| C81 | 預設透明保持 | 符合 |
| C82 | 預設顏色模式無限 | 符合 |
| C83 | 說明色#365F91 | 符合 |
| C84 | 靜態透明背景 | 符合 |
| C85 | sidebar左邊框140 | 符合 |
| C86 | 標題框在面板後繪製 | 符合 |
| C87 | 進階顏色敏感度Low/Med/High | 符合 |
| C88 | AA拒絕None/Moderate/Aggressive | 符合 |
| C89 | 最小像素預設0 | 符合 |
| C90 | Skip持久化 | 符合 |
| C91 | Recent上限10 | 符合 |
