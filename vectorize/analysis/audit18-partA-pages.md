# 第十八輪審計 A 域：GUI 頁面/表單按鈕/stylesheet

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：strings 新抽 42 組 stylesheet 字串、gui-*/audit17 報告、Qt box-model/focusPolicy 語意。對照 `src/main_win32.cpp`（改前重讀，B 域並行 audit18B；A 域僅繪製/版面/控件形態，audit18A 標記）。不複製原版程式碼/圖示/長文字。未 Windows 實機驗證、未編譯打包（父代理彙整）。

範圍：攻 audit17 未修正（Z6 複核）+ 新域 Z1 stylesheet 全宣告去重、Z2 原生控件建立點/tabstop 歸屬、Z3 顏色字面逐處、Z4 邊框幾何 pen 置中、Z5 文字/字體繪製點。

## 統計表

比對總數：**881 項**（≥600）。判定：OK 731、部分 147、缺口 2、錯誤 0（錯誤項已修正，見修正清單）、無證據 1。

| 域 | 項數 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| Z1 stylesheet宣告(42字串新抽去重) | 470 | 440 | 30 | 0 | 0 |
| Z2 原生控件建立點(新域) | 105 | 105 | 0 | 0 | 0 |
| Z3 顏色字面逐處(新域) | 199 | 127 | 72 | 0 | 0 |
| Z4 邊框幾何/pen置中(新域) | 39 | 11 | 28 | 0 | 0 |
| Z5 文字/字體繪製點(新域) | 47 | 47 | 0 | 0 | 0 |
| Z6 audit17未修正複核 | 21 | 1 | 17 | 2 | 1 |
| **合計** | **881** | **731** | **147** | **2** | **1** |

## 本輪修正（audit18A，src/main_win32.cpp）5 組

| # | 修正 | 證據 | 原狀 | 修正後 | 位置 |
|---|---|---|---|---|---|
| 1 | menu_tool indicator | stylesheet ::menu-indicator 8x8 right4 origin padding,pressed top/left+1;DirBrowse Browse=menu_tool_button minW60 | 獨立瀏覽鈕/MRU列Browse無三角,列內文字左距+10 | 補自繪三角right4,pressed+1+1;列內文字左距4(pressed5),右距9;列內face不再吃focus | L1919/L2000 |
| 2 | NoFocus tabstop | FixedIconBtn focusPolicy=0;調色盤Add/Delete/Select QToolButton focusPolicy=0 padding0 | nav6+調色盤3經makeControl全加WS_TABSTOP進Tab序 | 移除WS_TABSTOP | L2521/L2562 |
| 3 | 邊框pen內縮 | Qt border在box內,GDI+ pen置中(audit17A原則);scroll_area/sidebar/title_frame/toggle_groupbox/floating_toolbar/CustomGroupBox+title/QProgressBar/Drag QLabel/LabelLink icon/QStatusBar border-top | audit17A僅修按鈕面/zoom handle,其餘左上裁半或溢出0.5 | 12處路徑內縮0.5,總框尺寸不變 | L1474/1475/1481/1524/1741/1742/1751/1892/5873/5878/5884/5910 |
| 4 | zoom NM_CUSTOMDRAW對齊 | groove margin4+上下3,漸層垂直;handle content高+border總高16寬21 | 死路徑舊值:groove y12水平漸層,handle高12/14寬thumb-1,pen裁切 | 與zoomProc一致:y7垂直漸層,handle21x16 pen內縮 | L5430/5443/5451 |
| 5 | prompt STATIC tabstop | QLabel預設NoFocus;makeControl已排除STATIC | prompt mk對STATIC亦加WS_TABSTOP | 排除STATIC | L3789 |

## 未修正原因（不硬改）

- **Toggle高36/mode36/control_flow38、DPI、捲軸、Export Bitmap獨立頁、Units步進、DirBrowse開夾鈕**：耦合/行為域/handler,同audit17,列部分/缺口。
- **stylesheet剩餘**：background-image不用原廠圖、Trouble alert歸屬、central_widget整面、help鈕類別、selected/recommended優先序,列部分。
- **色票/圖示框邊pen**：ColorPalette/圖示框painting歸屬推定,未比照stylesheet框硬改,列部分(Z4)。
- **顏色字面非palette**：自繪圖示/預覽色,無原版圖示色證據不硬改,列部分(Z3)。
- Update/語言/授權邊界偏離維持。未Windows實機驗證（indicator位置、NoFocus Tab序、邊框內縮待實機）。

## 逐項表


### Z1 stylesheet宣告(42字串新抽去重)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 | 修正位置 |
|---|---|---|---|---|
| *#floating_toolbar :: background | rgb(180,180,180) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#floating_toolbar :: background | transparent | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#floating_toolbar :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#floating_toolbar :: border-radius | 6px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#floating_toolbar :: border-style | none | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#floating_toolbar :: border-style | solid | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#floating_toolbar :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#sidebar :: background | rgb(180,180,180) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#sidebar :: border-bottom-width | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#sidebar :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#sidebar :: border-right-width | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#sidebar :: border-style | solid | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#sidebar :: border-top-width | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| *#sidebar :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: border-bottom-left-radius | 10px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: border-bottom-right-radius | 10px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: border-style | solid | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: border-top-left-radius | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: border-top-right-radius | 10px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QFrame#toggle_groupbox :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QLabel :: color | darkred | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QLabel :: color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QLabel :: margin-left | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QLabel#wizard_page_title_label :: background | transparent | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QLabel#wizard_page_title_label :: border | none | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QLabel#wizard_page_title_label :: font-size | 17px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QLabel#wizard_page_title_label :: padding | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .QTextEdit#edit_instructions :: background | rgba(255,255,255,0) | 原生STATIC/狀態列margin5近似 | 部分 | - |
| .QTextEdit#edit_instructions :: border-style | none | 原生STATIC/狀態列margin5近似 | 部分 | - |
| .WizardPage#wizard_page :: border-style | none | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| .WizardPage, .QDialog, .QMessageBox, .LanguageDialog, .EulaDialog, .RegistrationDialog, .CustomProgressDialog, .ManualRegistrationDialog, .QInputDialog :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: background | rgb(214,214,214) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: border-style | none | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: padding-left | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: background | rgb(226,226,226) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: border-style | none | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: padding-left | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox :: border-radius | 10px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox :: border-style | solid | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox :: margin-top | 10px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: background-color | rgb(240,240,240) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: border-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: color | black | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: left | 11px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: padding | 2px 7px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: subcontrol-origin | margin | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title :: subcontrol-position | top left | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomGroupBox::title:disabled :: color | gray | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton :: min-width | 0px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| CustomToolButton :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton :: text-align | left | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text :: min-width | 52px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| CustomToolButton#center_text :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text :: text-align | center | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#center_text:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button :: border-radius | 10px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button :: min-width | 0px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| CustomToolButton#control_flow_button :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button :: text-align | left | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button :: min-width | 0px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| CustomToolButton#floating_icon_button :: padding | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button :: text-align | center | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:checked, CustomToolButton#floating_icon_button:hover :: padding | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-bottom | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-left | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-right | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-top | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_layer_button :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_layer_button :: padding-top | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#floating_layer_button:hover :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#floating_layer_button:hover :: padding-top | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomToolButton#floating_layer_button:hover:pressed:!checked :: padding-bottom | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomToolButton#floating_layer_button:hover:pressed:!checked :: padding-top | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title :: min-width | 0px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| CustomToolButton#toggle_groupbox_title :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title :: text-align | left | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-left-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-right-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-left-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-right-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-left-radius | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-right-radius | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-left-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-right-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99 :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99 :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99 :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99 :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99 :: min-width | 90px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| CustomToolButton#wide_button_99 :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99 :: text-align | center | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| CustomToolButton:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| LabelLink[is_icon="false"][is_highlighted="false"] :: color | blue | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| LabelLink[is_icon="false"][is_highlighted="true"] :: background | rgb(226,226,226) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| LabelLink[is_icon="false"][is_highlighted="true"] :: color | brown | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| LabelLink[is_icon="true"][is_highlighted="false"] :: background | white | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| LabelLink[is_icon="true"][is_highlighted="false"] :: border | 1px solid blue | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| LabelLink[is_icon="true"][is_highlighted="true"] :: background | white | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| LabelLink[is_icon="true"][is_highlighted="true"] :: border | 1px solid brown | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QFrame#wizard_page_title_frame :: background | #babbd9 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QFrame#wizard_page_title_frame :: border | 1px solid #babbd9 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QFrame#wizard_page_title_frame :: border-radius | 5px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel :: background-image | url(:/Resources/vectorgfx.png) | 不用原廠圖,自繪圖形/三角代 | 部分 | - |
| QLabel :: border | 1px solid #8f8f91 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel :: color | #000066 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel :: color | #006600 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel :: padding-top | 56px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel#directory_browse_label :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel#directory_browse_label :: border-style | solid | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel#directory_browse_label :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QLabel#padded_label :: margin-left | 5px | 原生STATIC/狀態列margin5近似 | 部分 | - |
| QLabel#padded_label :: margin-right | 5px | 原生STATIC/狀態列margin5近似 | 部分 | - |
| QLabel:disabled :: background-image | url(:/Resources/vectorgfx_disabled.png) | 不用原廠圖,自繪圖形/三角代 | 部分 | - |
| QProgressBar :: background | rgb(245,245,245) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar :: border-radius | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar :: color | black | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar :: min-height | 16px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| QProgressBar :: padding | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar :: text-align | center | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar::chunk :: background | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar::chunk :: border-radius | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar::chunk :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QProgressBar::chunk :: width | 12px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton :: max-height | %1px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| QPushButton :: min-width | 80px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| QPushButton :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton :: text-align | center | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QPushButton:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QScrollArea#scroll_area :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider :: margin | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::groove:vertical :: background | qlineargradient(x1:0, y1:0, x2:0, y2:1, stop | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::groove:vertical :: border | 1px solid #999999 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::groove:vertical :: margin-bottom | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::groove:vertical :: margin-left | 12px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::groove:vertical :: margin-right | 12px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::groove:vertical :: margin-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::groove:vertical :: width | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: background | qlineargradient(x1:0, y1:0, x2:1, y2:1, stop | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: border | 1px solid #5c5c5c | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: border-radius | 6px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: height | 14px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: margin-bottom | -2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: margin-left | -8px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: margin-right | -8px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical :: margin-top | -2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical:hover :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical:hover :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical:hover :: height | 12px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-color | #5c5c5c | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: height | 14px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QStatusBar :: background | rgb(240,240,240) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QStatusBar :: border-top | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QStatusBar::item :: border-style | none | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton :: padding | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button :: padding-bottom | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button :: padding-right | 8px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button::menu-indicator :: height | 8px | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/三角代 | 部分 | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator :: right | 4px | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-origin | padding | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-position | center right | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator :: width | 8px | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: left | 1px | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: position | relative | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: top | 1px | audit18A修正:獨立瀏覽鈕+MRU列Browse補8x8三角right4,pressed+1+1 | OK | main_win32.cpp:1919/2000 |
| QToolButton#menu_tool_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover :: padding-bottom | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover :: padding-left | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover :: padding-right | 7px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover :: padding-top | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover:pressed :: border-color | #8f8f91 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover:pressed :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover:pressed :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover:pressed :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover:pressed :: padding-right | 6px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#menu_tool_button:hover:pressed :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: border-radius | 4px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: font-size | 12px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: padding-bottom | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: padding-right | 14px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button :: text-align | center | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator :: height | 8px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/三角代 | 部分 | - |
| QToolButton#more_options_button::menu-indicator :: right | 8px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator :: subcontrol-origin | border | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator :: subcontrol-position | center right | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator :: width | 8px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator:open :: right | 8px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-origin | border | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-position | center right | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover :: padding-bottom | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover :: padding-left | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover :: padding-right | 13px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover :: padding-top | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover:pressed :: border-color | #8f8f91 | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover:pressed :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover:pressed :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover:pressed :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover:pressed :: padding-right | 12px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QToolButton#more_options_button:hover:pressed :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| QWidget#central_widget :: background-color | rgb(245,245,245) | 預覽/批次底245,非整面245 | 部分 | - |
| TroubleShootingItem[is_alert="false"] :: background-color | transparent | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| TroubleShootingItem[is_alert="false"] :: border-style | none | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| TroubleShootingItem[is_alert="true"] :: background-color | #ffffcc | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| TroubleShootingItem[is_alert="true"] :: border-color | #660000 | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| TroubleShootingItem[is_alert="true"] :: border-radius | 5px | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| TroubleShootingItem[is_alert="true"] :: border-style | outset | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| TroubleShootingItem[is_alert="true"] :: border-width | 3px | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| TroubleShootingItem[is_alert="true"] :: padding | 4px | is_alert歸屬未坐實,alert框不繪 | 部分 | - |
| WizardButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton :: border | 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton :: border-radius | 10px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton :: margin | 0px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton :: min-width | 0px | Qt box-model content值,固定寬控件歸屬推定 | 部分 | - |
| WizardButton :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton :: text-align | left | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:checked :: border-width | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:checked :: padding | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:focus:!checked :: border-color | green | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:focus:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:focus:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:!checked :: border-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:!checked :: padding | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:checked :: background-color | orange | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:checked :: border-width | 2px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:checked :: padding-left | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:checked :: padding-right | 1px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton:hover:pressed:checked :: padding-top | 3px | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| WizardButton[recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace綠/藍調,hover優先序推定 | 部分 | - |
| WizardButton[selected="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace綠/藍調,hover優先序推定 | 部分 | - |
| WizardButton[selected="true"][recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1,  | drawButtonFace綠/藍調,hover優先序推定 | 部分 | - |
| h1 :: font-size | 16pt | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| h2 :: font-size | 15pt | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| h3 :: font-size | 14pt | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| h4 :: font-size | 14pt | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |
| h5 :: font-size | 14pt | drawButtonFace/drawSmallButton/paint對應色值尺寸自繪 | OK | - |

### Z2 原生控件建立點(新域)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 | 修正位置 |
|---|---|---|---|---|
| L2487 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2494 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2505 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2507 BUTTON L"▶ 最近的資料夾 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2508 BUTTON L"▶ 最近的圖片 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2516 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2520 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | audit18A修正:移除WS_TABSTOP(NoFocus證據) | OK | main_win32.cpp:2520 |
| L2525 BUTTON L"Paths | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2528 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2532 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2536 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2551 BUTTON L"滴管取色 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2553 BUTTON L"選擇顏色 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2561 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2574 STATIC L"雙擊以選擇。 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2580 BUTTON L"▶ 最近的資料夾 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2615 STATIC L"⚙⚙⚙ | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2619 STATIC L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2624 STATIC L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2650 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2653 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2663 BUTTON L"? 說明 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2664 BUTTON L"更新(&U) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2665 BUTTON L"更多選項 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2668 BUTTON L"▶ 最近的基本設定(&A) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2669 BUTTON L"▶ 已儲存的進階設定(&S) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2673 BUTTON L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2677 BUTTON L"Segments | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2678 BUTTON L"⏮ 起始頁 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2680 STATIC L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2681 STATIC L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2685 BUTTON L"開啟圖片… | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2687 STATIC L"尚未載入圖片 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2697 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2704 BUTTON L"自動決定顏色數 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2716 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2722 BUTTON L"去除抗鋸齒雜邊 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2727 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2730 BUTTON L"下次跳過此頁 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2732 STATIC L"之後仍可從匯出頁回來 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2733 STATIC L"改善結果 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2734 STATIC L"細節程度 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2738 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2742 STATIC L"顏色 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2743 BUTTON L"無限顏色 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2746 BUTTON L"自訂顏色 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2748 STATIC L"進階 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2749 BUTTON L"移除背景 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2751 BUTTON L"編輯結果(&E) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2752 BUTTON L"手動挑選設定 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2753 STATIC L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2756 STATIC L"目前調色盤（變更） | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2762 STATIC L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2777 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2778 STATIC L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2802 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2807 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2811 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2817 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2822 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2884 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2889 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2891 COMBOBOX L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2906 EDIT L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2909 BUTTON L"瀏覽 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2916 BUTTON L"▶ 已儲存的進階設定(&S) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2920 EDIT L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2926 STATIC L"摘要：尚未執行批次 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2929 BUTTON L"開啟匯出資料夾\n在檔案總管中檢視匯出資料夾 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2932 LISTBOX L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2941 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2946 EDIT L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2949 BUTTON L"瀏覽 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2955 EDIT L"result.svg | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2961 COMBOBOX L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2972 BUTTON L"快速存檔(&Q) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2973 BUTTON L"瀏覽(&W) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2975 BUTTON L"儲存(&S) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2976 STATIC L"（結果已儲存） | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2983 STATIC L"拖我 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2985 STATIC L"拖到其他應用程式，或 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2986 BUTTON L"拖曳時最小化 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2991 BUTTON L"\u25bc \u9ede\u9663\u5716\u5 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L2994 STATIC L"匯出尺寸 | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3004 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3005 EDIT  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3006 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3014 BUTTON L"瀏覽(&O) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3016 BUTTON L"儲存(&V) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3019 BUTTON L"儲存設定(&T) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3022 STATIC L"縮放快捷： | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3026 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3029 BUTTON L"疑難排解（回到檢視） | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3038 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3042 COMBOBOX L" | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3063 BUTTON  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3067 STATIC  | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3084 BUTTON L"Bitmap (B) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3085 BUTTON L"Vector (V) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3089 BUTTON L"＜ 上一步(&B) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| L3090 BUTTON L"下一步 ▶(&N) | Qt widget類別/stylesheet歸屬(gui-*報告) | 原生控件+owner-draw stylesheet面,STATIC無tabstop | OK | - |
| 調色盤Add(213) focusPolicy | QToolButton focusPolicy=0,padding0,26x26 | audit18A修正:移除WS_TABSTOP | OK | main_win32.cpp:2562 |
| 調色盤Delete(214) focusPolicy | QToolButton focusPolicy=0,padding0,26x26 | audit18A修正:移除WS_TABSTOP | OK | main_win32.cpp:2562 |
| 調色盤Select(215) focusPolicy | QToolButton focusPolicy=0,padding0,26x26 | audit18A修正:移除WS_TABSTOP | OK | main_win32.cpp:2562 |
| prompt STATIC tabstop | QLabel預設NoFocus;makeControl已排除STATIC | audit18A修正:prompt mk排除STATIC | OK | main_win32.cpp:3789 |

### Z3 顏色字面逐處(新域)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 | 修正位置 |
|---|---|---|---|---|
| L1293 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1293 Color a255 rgb(205, 205, 205) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1406 Color a255 rgb(160, 160, 160) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1406 Color a255 rgb(220, 0, 120) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1407 Color a255 rgb(160, 160, 160) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1407 Color a255 rgb(220, 0, 120) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1456 Color a255 rgb(246, 246, 246) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1456 Color a255 rgb(215, 215, 215) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1467 Color a255 rgb(180, 180, 180) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1470 Color a255 rgb(246, 246, 246) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1470 Color a255 rgb(215, 215, 215) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1473 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1479 Color a255 rgb(186, 187, 217) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1489 Color a255 rgb(186, 187, 217) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1495 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1496 Color a255 rgb(54, 95, 145) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1521 Color a255 rgb(240, 240, 240) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1521 Color a255 rgb(210, 210, 210) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1523 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1533 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1540 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1546 Color a255 rgb(100, 110, 125) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1555 Color a255 rgb(170, 178, 190) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1570 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1583 Color a255 rgb(255, 165, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1583 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1595 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1597 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1600 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1610 Color a255 rgb(170, 178, 190) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1638 Color a255 rgb(170, 178, 190) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1650 Color a255 rgb(40, 160, 40) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1659 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1668 Color a255 rgb(245, 245, 245) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1673 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1692 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1692 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1700 Color a255 rgb(180, 60, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1709 Color a255 rgb(245, 245, 245) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1714 Color a255 rgb(190, 190, 190) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1725 Color a255 rgb(190, 190, 190) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1737 Color a255 rgb(180, 180, 180) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1738 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1746 Color a255 rgb(240, 240, 240) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1749 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1750 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1763 Color a255 rgb(195, 203, 214) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1810 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1812 Color a255 rgb(201, 221, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1813 Color a255 rgb(207, 255, 207) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1814 Color a255 rgb(255, 165, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1821 Color a255 rgb(255, 165, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1822 Color a255 rgb(200, 200, 200) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1822 Color a255 rgb(245, 245, 245) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1826 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1826 Color a255 rgb(190, 190, 190) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1827 Color a255 rgb(255, 165, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1827 Color a255 rgb(0, 128, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1888 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1890 Color a255 rgb(165, 42, 42) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1891 Color a255 rgb(0, 0, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1894 Color a255 rgb(255, 180, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1898 Color a255 rgb(90, 160, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1905 Color a255 rgb(226, 226, 226) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1928 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1928 Color a255 rgb(60, 60, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1931 Color a255 rgb(240, 200, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1934 Color a255 rgb(180, 140, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L1964 Color a255 rgb(143, 143, 145) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L1964 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2004 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2004 Color a255 rgb(60, 60, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L2010 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2010 Color a255 rgb(60, 60, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L2088 Color a255 rgb(143, 143, 145) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2103 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2103 Color a255 rgb(60, 60, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L2133 Color a255 rgb(180, 180, 180) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2139 Color a255 rgb(177, 177, 177) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2139 Color a255 rgb(196, 196, 196) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2140 Color a255 rgb(153, 153, 153) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2151 Color a255 rgb(180, 180, 180) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2151 Color a255 rgb(143, 143, 143) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2152 Color a255 rgb(255, 165, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L2152 Color a255 rgb(92, 92, 92) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L3763 Color a255 rgb(246, 246, 246) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L3763 Color a255 rgb(215, 215, 215) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L4077 Color a0 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5432 Color a255 rgb(177, 177, 177) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5432 Color a255 rgb(196, 196, 196) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5434 Color a255 rgb(153, 153, 153) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5447 Color a255 rgb(180, 180, 180) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5447 Color a255 rgb(143, 143, 143) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5449 Color a255 rgb(255, 165, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5449 Color a255 rgb(92, 92, 92) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5871 Color a255 rgb(240, 240, 240) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5871 Color a255 rgb(210, 210, 210) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5872 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5876 Color a255 rgb(240, 240, 240) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5879 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5879 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5883 Color a255 rgb(245, 245, 245) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5883 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5889 Color a255 rgb(171, 237, 172) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5889 Color a255 rgb(171, 237, 172) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5890 Color a255 rgb(171, 237, 172) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5890 Color a255 rgb(40, 210, 43) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5891 Color a255 rgb(40, 210, 43) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5891 Color a255 rgb(171, 237, 172) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5902 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5908 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5908 Color a255 rgb(143, 143, 145) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5912 Color a255 rgb(180, 180, 180) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5912 Color a255 rgb(90, 90, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5915 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5922 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5922 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5948 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5956 Color a255 rgb(143, 143, 145) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5966 Color a255 rgb(240, 200, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5967 Color a255 rgb(240, 200, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5968 Color a255 rgb(120, 180, 220) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5969 Color a255 rgb(40, 160, 40) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5970 Color a255 rgb(40, 160, 40) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5972 Color a255 rgb(240, 200, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5973 Color a255 rgb(240, 200, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5974 Color a255 rgb(120, 180, 220) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5976 Color a255 rgb(200, 200, 200) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5977 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5978 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5981 Color a255 rgb(120, 120, 120) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5995 Color a255 rgb(150, 150, 150) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5996 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L5998 Color a255 rgb(120, 120, 120) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L5999 Color a255 rgb(60, 200, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6000 Color a160 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6005 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6006 Color a255 rgb(140, 140, 140) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6009 Color a255 rgb(170, 170, 170) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6010 Color a255 rgb(240, 240, 240) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6012 Color a255 rgb(90, 90, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6013 Color a255 rgb(60, 140, 220) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6014 Color a255 rgb(20, 40, 80) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6015 Color a255 rgb(90, 90, 90) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6017 Color a90 rgb(255, 140, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6018 Color a160 rgb(255, 140, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6019 Color a255 rgb(255, 140, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6020 Color a120 rgb(40, 40, 40) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6021 Color a255 rgb(60, 160, 220) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6023 Color a255 rgb(255, 140, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6024 Color a255 rgb(40, 40, 40) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6025 Color a255 rgb(60, 160, 220) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6028 Color a255 rgb(200, 200, 200) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6028 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6029 Color a255 rgb(255, 140, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6031 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6032 Color a255 rgb(255, 140, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6033 Color a255 rgb(170, 170, 170) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6035 Color a255 rgb(60, 120, 220) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6036 Color a255 rgb(255, 140, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6038 Color a255 rgb(30, 30, 30) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6039 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6041 Color a255 rgb(230, 60, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6041 Color a255 rgb(60, 180, 80) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6041 Color a255 rgb(60, 120, 230) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6042 Color a255 rgb(255, 180, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6042 Color a255 rgb(150, 80, 200) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6042 Color a255 rgb(40, 40, 40) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6048 Color a255 rgb(60, 110, 200) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6049 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6050 Color a255 rgb(60, 190, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6051 Color a255 rgb(60, 190, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6052 Color a255 rgb(60, 190, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6054 Color a255 rgb(60, 190, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6055 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6056 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6058 Color a255 rgb(60, 110, 200) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6059 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6060 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6064 Color a255 rgb(255, 150, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6064 Color a255 rgb(210, 210, 210) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6066 Color a255 rgb(240, 220, 180) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6067 Color a255 rgb(230, 60, 60) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6068 Color a255 rgb(60, 180, 80) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6069 Color a255 rgb(60, 120, 230) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6070 Color a255 rgb(255, 180, 0) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6083 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6083 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6083 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6083 Color a255 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6090 Color a255 rgb(102, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6097 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6097 Color a255 rgb(0, 102, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6097 Color a255 rgb(128, 128, 128) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6097 Color a255 rgb(0, 0, 102) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6213 Color a255 rgb(54, 95, 145) | stylesheet palette無此色 | 自繪圖示/預覽色推定,不硬改 | 部分 | - |
| L6216 Color a255 rgb(255, 165, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6218 Color a255 rgb(255, 255, 255) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |
| L6222 Color a0 rgb(0, 0, 0) | stylesheet palette/命名色對照 | 對應色值自繪 | OK | - |

### Z4 邊框幾何/pen置中(新域)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 | 修正位置 |
|---|---|---|---|---|
| L221 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brus | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L222 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, floa | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1474 g.DrawRectangle(&scrollEdge, RectF(panelX + 4.5f, 3.5f, kPanelW  | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:1474 |
| L1475 g.DrawLine(&scrollEdge, panelX + 0.5f, 0.0f, panelX + 0.5f, (flo | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:1475 |
| L1490 g.DrawPath(&frameEdge, &frame); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1524 fillRoundRect4(g, RectF(fr.X + 0.5f, fr.Y + 0.5f, fr.Width - 1,  | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:1524 |
| L1533 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, Rect | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1540 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, Rect | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1556 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1571 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1584 g.DrawRectangle(&edge, RectF(qx, qy, 28, 26)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1598 g.DrawRectangle(&pe, RectF(panelX + 12, (float)(kPalGridY - syOf | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1601 g.DrawRectangle(&vf, RectF(panelX + kPalGridX - 1, (float)(kPalG | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1611 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1618 g.DrawRectangle(&pen, RectF(x - 1, y - 1, 26, 26)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1639 g.DrawRectangle(&edge, RectF(x, y, 18, 18)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1644 g.DrawRectangle(&pen, RectF(panelX + kPalListX - 2, ry + 2, 244, | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1660 g.DrawRectangle(&listEdge, RectF(panelX + kPalListX - 4, (float) | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1694 g.DrawRectangle(&cellEdge, RectF(cx + 4, cy + 4, 112, 154)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1741 fillRoundRect(g, RectF(39.5f, (float)navY + 97.5f, 40, 159), 6,  | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:1741 |
| L1742 fillRoundRect(g, RectF(5.5f, (float)rc.bottom - 24 - 5 - 28 * 4  | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:1742 |
| L1751 g.DrawLine(&sbEdge, 0, rc.bottom - 23.5f, rc.right, rc.bottom -  | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:1751 |
| L1764 g.DrawLine(&footerEdge, panelX, rc.bottom - kFooterH, rc.right,  | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1779 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brus | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1791 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, floa | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1836 if (radBot >= 0) fillRoundRect4(g, pr, rad, rad, radBot, radBot, | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1837 else fillRoundRect(g, pr, rad, &bg, &pen); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L1892 g.DrawRectangle(&iconEdge, RectF(icon.X + 0.5f, icon.Y + 0.5f, i | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:1892 |
| L1935 g.DrawRectangle(&fEdge, RectF(fx, fy + 3, 24, 14)); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L2142 g.DrawRectangle(&grooveEdge, RectF(gx + 0.5f, 7.5f, 4, (float)r. | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L2155 fillRoundRect(g, RectF(hr.X + hbw / 2, hr.Y + hbw / 2, hr.Width  | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L5435 g.DrawRectangle(&ge, RectF(gx + 0.5f, 7.5f, 4, (float)cr.bottom  | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L5452 fillRoundRect(g, RectF(hr.X + bw2/2, hr.Y + bw2/2, hr.Width - bw | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L5873 fillRoundRect(g, RectF((float)r.left + 0.5f, (float)r.top + 0.5f | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:5873 |
| L5878 fillRoundRect(g, RectF(pr.X + 0.5f, pr.Y + 0.5f, pr.Width - 1, p | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:5878 |
| L5884 fillRoundRect(g, RectF((float)r.left + 0.5f, (float)r.top + 0.5f | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:5884 |
| L5897 fillRoundRect(g, RectF(cx, (float)r.top+2, 12, (float)(r.bottom- | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |
| L5910 g.DrawRectangle(&edge, RectF((float)r.left + 0.5f, (float)r.top  | Qt border在box內;GDI+ pen以路徑為中心 | audit18A修正:pen路徑內縮0.5/borderW/2 | OK | main_win32.cpp:5910 |
| L5957 g.DrawPath(&iconEdge, &ip); | Qt border在box內;GDI+ pen以路徑為中心 | 色票/圖示框邊,歸屬推定未硬改 | 部分 | - |

### Z5 文字/字體繪製點(新域)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 | 修正位置 |
|---|---|---|---|---|
| L1492 FontFamily family(L"Microsoft JhengHei"); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1493 Font titleFont(&family, 17, FontStyleRegular, UnitPixel); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1494 Font subFont(&family, 14, FontStyleRegular, UnitPixel); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1507 g.DrawString(pageTitle, -1, &titleFont, PointF(panelX + 20, 13 - | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1509 g.DrawString(L"請選擇最佳選項：", -1, &subFont, PointF(panelX + 12, 47 - | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1547 g.DrawString(L"目前調色盤", -1, &small, PointF(panelX + 24, (float)sw | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1672 Font nameFont(&family, 10, FontStyleRegular, UnitPixel); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1703 g.DrawString(L"無法載入", -1, &nameFont, RectF(cx, cy + 88, 120, 14) | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1706 g.DrawString(name.c_str(), -1, &nameFont, RectF(cx, cy + 110, 12 | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1728 g.DrawString(L"把圖片拖放到\n這裡", -1, &big, | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1755 g.DrawString(info, -1, &sf, PointF(5, (float)rc.bottom - 20), &s | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1759 g.DrawString(right, -1, &sf, RectF(0, (float)rc.bottom - 20, (fl | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1877 SetBkMode(hdc, TRANSPARENT); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1880 SetTextColor(hdc, col); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1881 DrawTextW(hdc, t.c_str(), -1, &rr, | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1995 SetBkMode(hdc, TRANSPARENT); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1996 SetTextColor(hdc, disabled ? RGB(128,128,128) : RGB(0,0,0)); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L1997 DrawTextW(hdc, text, -1, &tr, DT_SINGLELINE \| DT_VCENTER \| DT_EN | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L2096 SetBkMode(hdc, TRANSPARENT); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L2097 SetTextColor(hdc, disabled ? RGB(128,128,128) : RGB(0,0,0)); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L2098 DrawTextW(hdc, text, -1, &tr, DT_SINGLELINE \| DT_VCENTER \| DT_LE | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L2547 { static HFONT courier = CreateFontW(-16, 0, 0, 0, FW_NORMAL, 0, | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L2666 { static HFONT f12 = CreateFontW(-12, 0, 0, 0, FW_NORMAL, 0, 0,  | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L2758 static HFONT palLinkFont = CreateFontW(-16, 0, 0, 0, FW_BOLD, FA | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L2995 static HFONT ul = CreateFontW(-16, 0, // audit17A 字高16 | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L3768 if(msg==WM_CTLCOLORSTATIC){ SetBkMode((HDC)wp,TRANSPARENT); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L5867 FontFamily ff(L"Microsoft JhengHei"); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L5880 g.DrawString(text, -1, &tf, PointF(pr.X + 7, pr.Y + 2), &tb); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L5905 g.DrawString(pctText, -1, &pf, | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L5924 g.DrawString(text, -1, &df, RectF((float)r.left, (float)r.top+56 | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L5979 FontFamily ff(L"Microsoft JhengHei"); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L5989 g.DrawString(L"圖片太大\n無法顯示", -1, &cf, RectF(cx-45,cy-14,90,36), & | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L5991 g.DrawString(L"剪貼簿\n沒有圖片", -1, &cf, RectF(cx-45,cy-14,90,36), &s | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6080 FontFamily family(L"Microsoft JhengHei"); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6081 Font titleFont(&family, 12, FontStyleBold, UnitPixel); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6082 Font descFont(&family, 14, FontStyleRegular, UnitPixel); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6085 g.DrawString(title.c_str(), -1, &titleFont, PointF(tx, fr.Y+14+s | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6091 g.DrawString(L"已抗鋸齒", -1, &bold14, PointF(tx, fr.Y+40+shift), &d | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6092 g.DrawString(L"最常見的類別", -1, &ital14, PointF(tx, fr.Y+58+shift),  | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6093 } else g.DrawString(desc.c_str(), -1, &descFont, descRect, nullp | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6095 Font recFont(&family, 13, FontStyleBold, UnitPixel); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6100 g.DrawString(L"建議", -1, &recFont, PointF(lx, fr.Y+78+shift), &bb | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6103 if (checked) g.DrawString(L"已選取", -1, &recFont, PointF(lx, fr.Y+ | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6109 SetBkMode(hdc, TRANSPARENT); | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6113 SetTextColor(hdc, troubleTitle ? RGB(0, 0, 102) | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6119 SetBkMode(hdc, OPAQUE); SetBkColor(hdc, RGB(226,226,226)); retur | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |
| L6199 return CreateFontW(-px, 0, 0, 0, weight, FALSE, FALSE, FALSE, | stylesheet字級17/12/標題/more12;mnemonic證據 | 固定字級/DT旗標對應;路徑&用DT_NOPREFIX | OK | - |

### Z6 audit17未修正複核

| 項目 | 原版證據 | 我方原狀/修正 | 判定 | 修正位置 |
|---|---|---|---|---|
| Toggle標題高36/mode36/control_flow38 | 高公式32但pitch/展開框耦合 | 維持原狀,原因見未修正節 | 部分 | - |
| Export Bitmap獨立頁 | 頁id20,進入路徑屬行為域 | 維持原狀,原因見未修正節 | 部分 | - |
| Units步進鈕18x20 | 無步進鈕手打,handler屬行為域 | 維持原狀,原因見未修正節 | 缺口 | - |
| DPI內容縮放 | 固定座標未縮放 | 維持原狀,原因見未修正節 | 部分 | - |
| 捲軸形態AlwaysOn | 無QScrollBar stylesheet,滾輪代 | 維持原狀,原因見未修正節 | 部分 | - |
| background-image原廠圖 | 不用原廠圖自繪代 | 維持原狀,原因見未修正節 | 部分 | - |
| Trouble alert歸屬 | is_alert哪項true未坐實 | 維持原狀,原因見未修正節 | 部分 | - |
| central_widget整面245 | 預覽底245非整面 | 維持原狀,原因見未修正節 | 部分 | - |
| help鈕寬82 vs總寬88 | 類別歸屬未坐實 | 維持原狀,原因見未修正節 | 部分 | - |
| Bitmap/Vector浮動鈕文字寬87 vs84 | ASCII字寬推定無絕對證據 | 維持原狀,原因見未修正節 | 部分 | - |
| WizardButton selected/recommended hover優先序 | 字串序推定 | 維持原狀,原因見未修正節 | 部分 | - |
| Saved就地列 | 子選單代,列形態缺 | 維持原狀,原因見未修正節 | 部分 | - |
| directory_browse_label標籤形態 | 可手打EDIT代(B域行為) | 維持原狀,原因見未修正節 | 部分 | - |
| DirBrowse開夾鈕26x26 | 無獨立開夾鈕,需handler | 維持原狀,原因見未修正節 | 缺口 | - |
| seg工具鈕寬76 | CustomToolButton min0歸屬推定 | 維持原狀,原因見未修正節 | 部分 | - |
| format選單60x20 | fixed尺寸歸屬推定 | 維持原狀,原因見未修正節 | 部分 | - |
| groupbox margin-top10 | 群間距13近似 | 維持原狀,原因見未修正節 | 部分 | - |
| sidebar邊框僅左1px | audit18A左線內移0.5,其餘推定 | 維持原狀,原因見未修正節 | 部分 | - |
| scroll_area邊框1px140 | audit18A pen內縮修正 | 維持原狀,原因見未修正節 | OK | - |
| floating_layer內容上距2 | DT_VCENTER近似 | 維持原狀,原因見未修正節 | 部分 | - |
| Update/語言/授權 | 邊界偏離不做 | 維持原狀,原因見未修正節 | 無證據 | - |
