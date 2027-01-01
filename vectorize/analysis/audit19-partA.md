# 第十九輪審計 A 域：GUI 頁面/表單按鈕/stylesheet

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：exe ASCII strings 新抽 stylesheet 字串（37 組含 h1–h5）+ 附加 style 字串 16 宣告、Qt box-model/cascade 語意、audit18 未修正項。對照 `src/main_win32.cpp`（改前重讀，B 域並行；A 域僅繪製/版面/文字，audit19A 標記）。不複製原版程式碼/圖示/長文字。未 Windows 實機驗證。

範圍（不重複 audit18 已修）：Y1 stylesheet 原始宣告 cascade 解析（audit18 去重 470，本輪含重複/被覆蓋宣告逐條）、Y2 audit18 未修正 150 項複核、Y3 表單控件建立點 class/style 歸屬、Y4 UI 中文文字/mnemonic/結構。

## 統計表

比對總數：**1263 項**（≥600）。判定：OK 1047、部分 213、缺口 2、無證據 1（錯誤項已修正，見修正清單）。

| 域 | 項數 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| Y1 stylesheet原始宣告cascade | 602 | 562 | 40 | 0 | 0 |
| Y2 audit18未修正複核 | 150 | 0 | 147 | 2 | 1 |
| Y3 控件建立點歸屬 | 165 | 144 | 21 | 0 | 0 |
| Y4 UI文字結構 | 346 | 341 | 5 | 0 | 0 |
| **合計** | **1263** | **1047** | **213** | **2** | **1** |

一致率 OK 1047/1263 ≈ 82.9%；部分算半分 ≈ 91.3%。

## 本輪修正（audit19A，src/main_win32.cpp）5 組

| # | 修正 | 證據 | 原狀 | 修正後 |
|---|---|---|---|---|
| 1 | menu_tool pressed 邊框 #8f8f91 全套用 | stylesheet `QToolButton#menu_tool_button:hover:pressed border-color:#8f8f91` | 獨立瀏覽鈕/MRU列Browse pressed 邊框 140（僅 more_options/combo 正確） | menuTool 全用 143,143,145 |
| 2 | 瀏覽(&W)/(&O) menu_tool 偵測 | id290 彈出選單=menu_tool_button；文字含 mnemonic | 全等比對「瀏覽」漏兩鈕：無 indicator、padR4、focus 綠框 | 前綴比對，套 indicator/padR8/pressed 邊框 |
| 3 | menu indicator origin padding 定位 | `::menu-indicator right:4 subcontrol-origin:padding`；padding box 右緣=W-border1 | 中心 W-8（獨立鈕/combo） | 中心 W-9；MRU 列內容右同步 +1 |
| 4 | CustomGroupBox::title box-model | `::title padding:2px 7px;border:1px` | 寬=文字+14、文字偏移(7,2)（少算 border） | 寬=文字+16、文字偏移(8,3) |
| 5 | Drag 標籤文字頂 + EDIT 邊框裁切 | QLabel `border:1px;padding-top:56px`；GDI Rectangle 右/下排除 | 文字 y+56；directory EDIT 右/下邊框落在窗外被裁 | 文字 y+57；Rectangle 用 W-1/H-1 |

## 未修正原因（不硬改）

- Toggle 高36/mode36/control_flow38、DPI、捲軸、Export Bitmap 獨立頁、Units 步進、DirBrowse 開夾鈕：耦合/行為域，同 audit18。
- background-image/menu-indicator image 不用原廠圖自繪代；Trouble alert 歸屬、central_widget 整面、selected/recommended hover 優先序、min-width content 值：證據不足列部分。
- 色票/圖示框邊 pen、非 palette 顏色字面：歸屬推定未硬改（Y2）。
- Update/語言/授權邊界偏離維持。未 Windows 實機驗證（indicator 位置、title 寬、EDIT 邊框待實機）。

## 逐項表


### Y1 stylesheet原始宣告cascade

| 項目 | 說明 | 判定 |
|---|---|---|
| QToolButton :: padding: 0px | 調色盤QToolButton以通用面代,padding0未逐套 | 部分 |
| QToolButton :: margin: 0px | 調色盤QToolButton以通用面代,padding0未逐套 | 部分 |
| QLabel :: background-image: url(:/Resources/vectorgfx.png) | 不用原廠圖,自繪代 | 部分 |
| QLabel :: border: 1px solid #8f8f91 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QLabel :: padding-top: 56px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QLabel:disabled :: background-image: url(:/Resources/vectorgfx_disabled.png) | 不用原廠圖,自繪代 | 部分 |
| *#floating_toolbar :: background: transparent | transparent variant導覽框不繪,歸屬推定 | 部分 |
| *#floating_toolbar :: border-style: none | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton :: min-width: 80px | Qt content值,固定尺寸歸屬推定 | 部分 |
| QPushButton:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(20 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| QPushButton:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| QPushButton:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QPushButton:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: text-align: left | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: min-width: 0px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,2 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: min-width: 0px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: border-color: rgb(140,14 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: background-color: qlinea | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop:  | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop:  | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button :: min-width: 0px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#floating_icon_button :: padding: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:checked, CustomToolButton#floating_icon_button:hover :: padding: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-left: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-top: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-right: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-bottom: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_layer_button :: padding-top: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_layer_button :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#floating_layer_button:hover :: padding-top: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#floating_layer_button:hover :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomToolButton#floating_layer_button:hover:pressed:!checked :: padding-top: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomToolButton#floating_layer_button:hover:pressed:!checked :: padding-bottom: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: min-width: 52px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: background-color: qlineargradient(x1: 0, y | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#center_text:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#center_text:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: min-width: 90px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: background-color: qlineargradient(x1 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb( | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb( | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider :: margin: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::groove:vertical :: border: 1px solid #999999 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::groove:vertical :: width: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::groove:vertical :: background: qlineargradient(x1:0, y1:0, x2:0, y2:1, stop:0 #B1B1B1, stop:1 #c4c4c4) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-top:    3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-right:  12px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-bottom: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-left:   12px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: background: qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #b4b4b4, stop:1 #8f8f8f) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: border: 1px solid #5c5c5c | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: height: 14px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-top:    -2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-right:  -8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-bottom: -2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-left:   -8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical :: border-radius: 6px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical:hover :: height: 12px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: height: 14px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-color: #5c5c5c | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: background: rgb(180,180,180) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-style: solid | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-radius: 6px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QStatusBar :: background: rgb(240,240,240) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QStatusBar :: border-top: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QStatusBar::item :: border-style: none | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QWidget#central_widget :: background-color: rgb(245,245,245) | 預覽底245非整面 | 部分 |
| *#floating_toolbar :: background: rgb(180,180,180) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-style: solid | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#floating_toolbar :: border-radius: 6px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#sidebar :: background: rgb(180,180,180) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#sidebar :: border-style: solid | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#sidebar :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#sidebar :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#sidebar :: border-right-width: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#sidebar :: border-top-width: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| *#sidebar :: border-bottom-width: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: text-align: left | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton :: min-width: 0px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text :: min-width: 52px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: background-color: qlineargradient(x1: 0, y | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#center_text:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#center_text:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99 :: min-width: 90px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: background-color: qlineargradient(x1 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb( | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb( | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button :: border-radius: 10px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,20 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button :: text-align: left | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button :: min-width: 0px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: border-color: rgb(140,140, | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: background-color: qlinearg | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton :: border-radius: 10px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton :: text-align: left | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton :: min-width: 0px | Qt content值,固定尺寸歸屬推定 | 部分 |
| WizardButton:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb( | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| WizardButton:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| WizardButton:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QFrame#wizard_page_title_frame :: background: #babbd9 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QFrame#wizard_page_title_frame :: border: 1px solid #babbd9 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QFrame#wizard_page_title_frame :: border-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QLabel#wizard_page_title_label :: background: transparent | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QLabel#wizard_page_title_label :: font-size: 17px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QLabel#wizard_page_title_label :: border: none | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QLabel#wizard_page_title_label :: padding: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .WizardPage, .QDialog, .QMessageBox, .LanguageDialog, .EulaDialog, .RegistrationDialog, .CustomProgressDialog, .ManualRegistrationDialog, .QInputDialo | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QScrollArea#scroll_area :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .WizardPage#wizard_page :: border-style: none | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240), stop: 1 rgb(210,210,210)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox :: border-style: solid | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox :: border-radius: 10px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox :: margin-top: 10px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: subcontrol-origin: margin | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: color: black | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: subcontrol-position: top left | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: left: 11px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: padding: 2px 7px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: border-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title :: background-color: rgb(240,240,240) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomGroupBox::title:disabled :: color: gray | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240), stop: 1 rgb(210,210,210)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: border-style: solid | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: border-top-left-radius: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: border-top-right-radius: 10px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: border-bottom-right-radius: 10px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: border-bottom-left-radius: 10px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QFrame#toggle_groupbox :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: padding-left: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: border-style: none | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: background: rgb(226,226,226) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: padding-left: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: border-style: none | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: background: rgb(214,214,214) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: border: 1px solid brown | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: background: white | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: border: 1px solid blue | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: background: white | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: color: brown | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: background: rgb(226,226,226) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| LabelLink[is_icon="false"][is_highlighted="false"] :: color: blue | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| WizardButton[selected="true"] :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(207,255,207)) | hover/focus優先序字串序推定 | 部分 |
| WizardButton[recommended="true"] :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255), stop: 1 rgb(200,200,200)) | hover/focus優先序字串序推定 | 部分 |
| WizardButton[selected="true"][recommended="true"] :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255), stop: 1 r | hover/focus優先序字串序推定 | 部分 |
| QLabel#directory_browse_label :: border-color: rgb(140,140,140) | EDIT代標籤;邊框140已繪(audit19A修右/下裁切) | 部分 |
| QLabel#directory_browse_label :: border-style: solid | EDIT代標籤;邊框140已繪(audit19A修右/下裁切) | 部分 |
| QLabel#directory_browse_label :: border-width: 1px | EDIT代標籤;邊框140已繪(audit19A修右/下裁切) | 部分 |
| QProgressBar :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar :: border-radius: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar :: background: rgb(245,245,245) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar :: color: black | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar :: min-height: 16px | Qt content值,固定尺寸歸屬推定 | 部分 |
| QProgressBar :: padding: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar::chunk :: width: 12px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar::chunk :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar::chunk :: border-radius: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QProgressBar::chunk :: background: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(171,237,172), stop: 0.3 rgb(40,210,43), stop: 0.7 rgb(40,21 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button :: padding-right: 8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button :: padding-bottom: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-color: #8f8f91 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover:pressed :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(245, | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-right: 6px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover :: padding-left: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover :: padding-top: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover :: padding-right: 7px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover :: padding-bottom: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button:hover :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,190) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator :: image: url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪代 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: width: 8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator :: height: 8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-origin: padding | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-position: center right | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator :: right: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: position: relative | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: top: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: left: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200,200)) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: font-size: 12px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: text-align: center | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: padding-right: 14px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button :: padding-bottom: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover:pressed :: border-color: #8f8f91 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover:pressed :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover:pressed :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200), stop: 1 rgb(2 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-right: 12px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: 1 rgb(190,190,1 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover :: padding-left: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover :: padding-top: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover :: padding-right: 13px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button:hover :: padding-bottom: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator :: image: url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪代 | 部分 |
| QToolButton#more_options_button::menu-indicator :: width: 8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator :: height: 8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-origin: border | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-position: center right | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator :: right: 8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-origin: border | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-position: center right | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QToolButton#more_options_button::menu-indicator:open :: right: 8px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| TroubleShootingItem[is_alert="true"] :: border-radius: 5px | is_alert歸屬未坐實,未繪alert框 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width: 3px | is_alert歸屬未坐實,未繪alert框 | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding: 4px | is_alert歸屬未坐實,未繪alert框 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style: outset | is_alert歸屬未坐實,未繪alert框 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color: #660000 | is_alert歸屬未坐實,未繪alert框 | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color: #ffffcc | is_alert歸屬未坐實,未繪alert框 | 部分 |
| TroubleShootingItem[is_alert="false"] :: border-style: none | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| TroubleShootingItem[is_alert="false"] :: background-color: transparent | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QTextEdit#edit_instructions :: background: rgba(255,255,255,0) | 原生STATIC近似 | 部分 |
| .QTextEdit#edit_instructions :: border-style: none | 原生STATIC近似 | 部分 |
| CustomToolButton#toggle_groupbox_title :: border: 1px solid rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: border-radius: 4px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(200,200, | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: text-align: left | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: margin: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: min-width: 0px | Qt content值,固定尺寸歸屬推定 | 部分 |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-color: rgb(140,140,140) | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: border-color: rgb(140, | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: background-color: qlin | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-left: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-top: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-right: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-bottom: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: padding: 3px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: border-width: 1px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: background-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-width: 2px | 同規則後宣告覆蓋(cascade),不套用正確 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-color: orange | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255), stop: | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: padding: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-width: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-left-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-right-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-left-radius: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-right-radius: 0px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-left-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-right-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-left-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-right-radius: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| h1 :: font-size: 16pt | Help rich-text字級近似 | 部分 |
| h2 :: font-size: 15pt | Help rich-text字級近似 | 部分 |
| h3 :: font-size: 14pt | Help rich-text字級近似 | 部分 |
| h4 :: font-size: 14pt | Help rich-text字級近似 | 部分 |
| h5 :: font-size: 14pt | Help rich-text字級近似 | 部分 |
| .QLabel :: margin-left: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QLabel :: color: green | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| .QLabel :: color: darkred | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QLabel :: color: #006600 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QLabel :: color: #000066 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QLabel#padded_label :: margin-left: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| QLabel#padded_label :: margin-right: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(result saved) :: font-weight: bold | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(result saved) :: color: darkgreen | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(heading) :: color: #365F91 | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(title) :: font-weight: bold | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(title) :: font-size: 12px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(title) :: margin-bottom: 2px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(drag hint) :: font-size: 36px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| div(drag hint) :: margin-bottom: 5px | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |
| font(drag hint) :: color: #bebebe | drawButtonFace/drawSmallButton/paint對應值自繪 | OK |

### Y2 audit18未修正複核

| 項目 | 說明 | 判定 |
|---|---|---|
| .QTextEdit#edit_instructions :: background | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| .QTextEdit#edit_instructions :: border-style | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| CustomToolButton :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| CustomToolButton#center_text :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| CustomToolButton#control_flow_button :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| CustomToolButton#floating_icon_button :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| CustomToolButton#toggle_groupbox_title :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| CustomToolButton#wide_button_99 :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QLabel :: background-image | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QLabel#padded_label :: margin-left | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QLabel#padded_label :: margin-right | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QLabel:disabled :: background-image | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QProgressBar :: min-height | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QPushButton :: max-height | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QPushButton :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: image | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QToolButton#more_options_button::menu-indicator :: image | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| QWidget#central_widget :: background-color | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="false"] :: background-color | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="false"] :: border-style | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-radius | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| WizardButton :: min-width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| WizardButton[recommended="true"] :: background-color | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| WizardButton[selected="true"] :: background-color | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| WizardButton[selected="true"][recommended="true"] :: background-color | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1293 Color a255 rgb(205, 205, 205) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1406 Color a255 rgb(160, 160, 160) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1406 Color a255 rgb(220, 0, 120) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1407 Color a255 rgb(160, 160, 160) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1407 Color a255 rgb(220, 0, 120) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1496 Color a255 rgb(54, 95, 145) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1546 Color a255 rgb(100, 110, 125) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1555 Color a255 rgb(170, 178, 190) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1610 Color a255 rgb(170, 178, 190) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1638 Color a255 rgb(170, 178, 190) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1650 Color a255 rgb(40, 160, 40) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1700 Color a255 rgb(180, 60, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1763 Color a255 rgb(195, 203, 214) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1894 Color a255 rgb(255, 180, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1898 Color a255 rgb(90, 160, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1928 Color a255 rgb(60, 60, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1931 Color a255 rgb(240, 200, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1934 Color a255 rgb(180, 140, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L2004 Color a255 rgb(60, 60, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L2010 Color a255 rgb(60, 60, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L2103 Color a255 rgb(60, 60, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5912 Color a255 rgb(90, 90, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5966 Color a255 rgb(240, 200, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5967 Color a255 rgb(240, 200, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5968 Color a255 rgb(120, 180, 220) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5969 Color a255 rgb(40, 160, 40) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5970 Color a255 rgb(40, 160, 40) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5972 Color a255 rgb(240, 200, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5973 Color a255 rgb(240, 200, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5974 Color a255 rgb(120, 180, 220) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5981 Color a255 rgb(120, 120, 120) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5995 Color a255 rgb(150, 150, 150) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5998 Color a255 rgb(120, 120, 120) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5999 Color a255 rgb(60, 200, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6009 Color a255 rgb(170, 170, 170) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6012 Color a255 rgb(90, 90, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6013 Color a255 rgb(60, 140, 220) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6014 Color a255 rgb(20, 40, 80) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6015 Color a255 rgb(90, 90, 90) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6017 Color a90 rgb(255, 140, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6018 Color a160 rgb(255, 140, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6019 Color a255 rgb(255, 140, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6020 Color a120 rgb(40, 40, 40) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6021 Color a255 rgb(60, 160, 220) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6023 Color a255 rgb(255, 140, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6024 Color a255 rgb(40, 40, 40) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6025 Color a255 rgb(60, 160, 220) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6029 Color a255 rgb(255, 140, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6032 Color a255 rgb(255, 140, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6033 Color a255 rgb(170, 170, 170) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6035 Color a255 rgb(60, 120, 220) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6036 Color a255 rgb(255, 140, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6038 Color a255 rgb(30, 30, 30) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6041 Color a255 rgb(230, 60, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6041 Color a255 rgb(60, 180, 80) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6041 Color a255 rgb(60, 120, 230) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6042 Color a255 rgb(255, 180, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6042 Color a255 rgb(150, 80, 200) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6042 Color a255 rgb(40, 40, 40) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6048 Color a255 rgb(60, 110, 200) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6050 Color a255 rgb(60, 190, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6051 Color a255 rgb(60, 190, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6052 Color a255 rgb(60, 190, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6054 Color a255 rgb(60, 190, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6058 Color a255 rgb(60, 110, 200) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6064 Color a255 rgb(255, 150, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6066 Color a255 rgb(240, 220, 180) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6067 Color a255 rgb(230, 60, 60) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6068 Color a255 rgb(60, 180, 80) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6069 Color a255 rgb(60, 120, 230) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6070 Color a255 rgb(255, 180, 0) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L6213 Color a255 rgb(54, 95, 145) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L221 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brus | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L222 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, floa | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1490 g.DrawPath(&frameEdge, &frame); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1533 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, Rect | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1540 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, Rect | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1556 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1571 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1584 g.DrawRectangle(&edge, RectF(qx, qy, 28, 26)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1598 g.DrawRectangle(&pe, RectF(panelX + 12, (float)(kPalGridY - syOf | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1601 g.DrawRectangle(&vf, RectF(panelX + kPalGridX - 1, (float)(kPalG | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1611 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1618 g.DrawRectangle(&pen, RectF(x - 1, y - 1, 26, 26)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1639 g.DrawRectangle(&edge, RectF(x, y, 18, 18)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1644 g.DrawRectangle(&pen, RectF(panelX + kPalListX - 2, ry + 2, 244, | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1660 g.DrawRectangle(&listEdge, RectF(panelX + kPalListX - 4, (float) | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1694 g.DrawRectangle(&cellEdge, RectF(cx + 4, cy + 4, 112, 154)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1764 g.DrawLine(&footerEdge, panelX, rc.bottom - kFooterH, rc.right, | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1779 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brus | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1791 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, floa | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1836 if (radBot >= 0) fillRoundRect4(g, pr, rad, rad, radBot, radBot, | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1837 else fillRoundRect(g, pr, rad, &bg, &pen); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L1935 g.DrawRectangle(&fEdge, RectF(fx, fy + 3, 24, 14)); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L2142 g.DrawRectangle(&grooveEdge, RectF(gx + 0.5f, 7.5f, 4, (float)r. | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L2155 fillRoundRect(g, RectF(hr.X + hbw / 2, hr.Y + hbw / 2, hr.Width | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5435 g.DrawRectangle(&ge, RectF(gx + 0.5f, 7.5f, 4, (float)cr.bottom | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5452 fillRoundRect(g, RectF(hr.X + bw2/2, hr.Y + bw2/2, hr.Width - bw | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5897 fillRoundRect(g, RectF(cx, (float)r.top+2, 12, (float)(r.bottom- | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| L5957 g.DrawPath(&iconEdge, &ip); | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| Toggle標題高36/mode36/control_flow38 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| Export Bitmap獨立頁 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| Units步進鈕18x20 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 缺口 |
| DPI內容縮放 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| 捲軸形態AlwaysOn | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| background-image原廠圖 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| Trouble alert歸屬 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| central_widget整面245 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| help鈕寬82 vs總寬88 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| Bitmap/Vector浮動鈕文字寬87 vs84 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| WizardButton selected/recommended hover優先序 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| Saved就地列 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| directory_browse_label標籤形態 | audit19A修EDIT邊框右/下裁切,標籤形態仍部分 | 部分 |
| DirBrowse開夾鈕26x26 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 缺口 |
| seg工具鈕寬76 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| format選單60x20 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| groupbox margin-top10 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| sidebar邊框僅左1px | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| floating_layer內容上距2 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 部分 |
| Update/語言/授權 | 本輪新證據(cascade/box-model/命名色)仍不足,不硬改 | 無證據 |

### Y3 控件建立點歸屬

| 項目 | 說明 | 判定 |
|---|---|---|
| L2497 g_modeBtn[i] = makeControl(L"BUTTON", modeNames[i], | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2504 g_viewBtn[i] = makeControl(L"BUTTON", viewNames[i], | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2515 g_loadBtn[i] = makeControl(L"BUTTON", loadNames[i], BS_OWNERDRAW, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2517 g_recentBtn[0] = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_DIRS); // audit9 ToggleGroupBox 標題滿寬 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2518 g_recentBtn[1] = makeControl(L"BUTTON", L"▶ 最近的圖片", BS_PUSHBUTTON, x, 482, w, 36, IDC_RECENT_FILES); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2526 g_modeChoice[i] = makeControl(L"BUTTON", modeChoiceNames[i], BS_OWNERDRAW, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2530 g_navBtn[i] = makeControl(L"BUTTON", navNames[i], BS_PUSHBUTTON, 0, 0, 34, 30, IDC_NAV0 + i); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2535 g_pathsBtn = makeControl(L"BUTTON", L"Paths", BS_AUTOCHECKBOX, 0, 0, 76, 26, IDC_PATHS); | QCheckBox/QRadioButton原生近似 | 部分 |
| L2538 HWND c = makeControl(L"BUTTON", t, BS_OWNERDRAW, x, yy, w, 100, id); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2542 HWND c = makeControl(L"BUTTON", t, style, xx, yy, ww, 32, id); // audit15A 高38->32(CustomToolButton高公式方向,pitch不變) | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2546 HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, 0, g_fontBold); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2550 label(0, L"透明邊緣的處理方式", 124); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2551 g_transBtn[0] = bigBtn(0, L"保持透明\n適合抗鋸齒到透明的圖片\nPNG 常見", 152, 201); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2552 g_transBtn[1] = bigBtn(0, L"壓平為白色\n適合抗鋸齒到白色的圖片\nGIF 常見", 255, 202); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2553 g_transBtn[2] = bigBtn(0, L"壓平為自訂顏色\n適合抗鋸齒到其他顏色的圖片\nGIF 常見", 358, 203); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2555 label(0, L"自訂壓平顏色（快速色票）", 466); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2556 g_flatHexLabel = label(0, L"#ffffff", 524); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2561 g_flatEyeBtn = makeControl(L"BUTTON", L"滴管取色", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, x, 556, 99, 32, 204); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2563 { HWND c = makeControl(L"BUTTON", L"選擇顏色", BS_PUSHBUTTON, x + 102, 556, 99, 32, 205); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2565 label(0, L"滑鼠移到選項上可預覽壓平結果", 604); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2568 label(1, L"自訂調色盤", 124); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2571 HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, 269, yy, 26, 26, id); // view右緣266+spacing3 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2576 g_palAdd = palBtn(L"＋", kPalGridY, 213); | QToolButton以通用owner-draw面代 | 部分 |
| L2577 g_palDel = palBtn(L"－", kPalGridY + 27, 214); // audit7 spacing1 | QToolButton以通用owner-draw面代 | 部分 |
| L2578 g_palPick = palBtn(L"選", kPalGridY + 54, 215); | QToolButton以通用owner-draw面代 | 部分 |
| L2580 g_palHint = label(1, L"選擇上方顏色來變更它。", 235); // audit9 色票底232+spacing3 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2581 label(1, L"建議調色盤", 268); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2582 g_palAddMore = smallBtn(1, L"新增建議調色盤", x, 613, 170, 216); // audit9 list底607+addSpacing6 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2584 HWND c = makeControl(L"STATIC", L"雙擊以選擇。", 0, x + 176, 620, 130, 24, 0); // addSpacing6 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2588 label(2, L"批次處理", 124); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2589 bigBtn(2, L"加入圖片\n提示：可一次選多個檔案", 152, 221); // audit10 Add Images WizardButton證據 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2590 { HWND b = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 260, w, 36, 222); // audit12A Batch Recent Folders ToggleGroupBox滿寬(原加入資料夾小鈕無證據 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2592 label(2, L"待處理檔案", 306); // Files to process | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2594 smallBtn(2, L"全部清除", x, 520, 130, 225); // audit10 清單下移 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2595 g_batchRemoveBtn = smallBtn(2, L"移除所選", x + 140, 520, 130, 226); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2596 g_batchStartBtn = smallBtn(2, L"開始批次", x, 566, 160, 223); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2597 g_batchCancelBtn = smallBtn(2, L"取消批次", x + 170, 566, 130, 227); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2600 label(2, L"批次紀錄", 592); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2602 label(3, L"編輯分割", 124); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2605 g_segToolBtn[i] = smallBtn(3, segTools[i], x + (i % 4) * 82, 152 + (i / 4) * 46, 76, 231 + i, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2608 g_segStatus = label(3, L"填滿：先用「取色」選目標顏色，再點區域", 260); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2609 label(3, L"清除=刪除該區域；鉛筆=拖曳塗抹；平移=拖曳預覽", 292); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2611 label(4, L"移除背景", 124); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2614 g_bgToolBtn[i] = smallBtn(4, bgTools[i], x + (i % 4) * 82, 152 + (i / 4) * 46, 76, 241 + i, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2617 g_bgStatus = label(4, L"擦除：點選左邊要標為背景的形狀", 260); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2618 g_bgAutoBtn = smallBtn(4, L"自動移除背景", x, 292, 190, 246, BS_AUTOCHECKBOX); | QCheckBox/QRadioButton原生近似 | 部分 |
| L2619 label(4, L"標為背景的形狀不會出現在預覽與匯出中", 338); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2621 bigBtn(5, L"另存新檔\n提示：可用下方拖放\n快速鍵 Ctrl-S", 124, 298); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2625 HWND gears = makeControl(L"STATIC", L"⚙⚙⚙", SS_CENTER, x + 17, 140, 300, 132, 260, g_fontTitle); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2629 g_workBar1 = makeControl(L"STATIC", L"", SS_OWNERDRAW, x, 302, w, 26, 261); // audit8 QProgressBar stylesheet | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2632 g_workStage = label(6, L"階段：準備中", 331); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2634 g_workBar2 = makeControl(L"STATIC", L"", SS_OWNERDRAW, x, 358, w, 26, 262); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2637 g_workLabel2 = label(6, L"批次：—", 387); // audit7B 第二條=batchProgress | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2638 g_workCancel = smallBtn(6, L"✕ 取消(&C)", x, 414, 140, IDC_CANCEL_WORK); // audit7B &Cancel | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2640 label(7, L"要用多少顏色？", 124); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2641 g_colorModeBtn[0] = bigBtn(7, L"兩種顏色\n只用兩種顏色", 152, 271); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2642 g_colorModeBtn[1] = bigBtn(7, L"自訂顏色\n檢視建議顏色\n只用你指定的顏色\n可減少噪點錯誤", 255, 272); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2643 g_colorModeBtn[2] = bigBtn(7, L"無限顏色\n用所有需要的顏色\n適合漸層\n可能留下噪點錯誤", 358, 273); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2660 HWND t = makeControl(L"STATIC", items[i].title, 0, x, ty, w, 22, 0, g_fontBold); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2663 HWND b = makeControl(L"BUTTON", items[i].btns[j].t, BS_PUSHBUTTON, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2673 g_helpBtn = makeControl(L"BUTTON", L"? 說明", BS_PUSHBUTTON, 0, 0, 76, 32, IDC_HELPBTN); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2674 g_updateBtn = makeControl(L"BUTTON", L"更新(&U)", BS_PUSHBUTTON, x, 0, 80, 32, IDC_UPDATE); // audit16A center_text高公式32 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2675 g_moreBtn = makeControl(L"BUTTON", L"更多選項", BS_PUSHBUTTON, 0, 0, 140, 32, IDC_MORE_OPTIONS); // audit16A 高32(pitch不變) // audit9 font-size12/indi | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2678 g_recentSetBtn[0] = makeControl(L"BUTTON", L"▶ 最近的基本設定(&A)", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_BASIC); // audit9 滿寬 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2679 g_recentSetBtn[1] = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, 482, w, 36, IDC_SAVED_ADV); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2683 g_mruRows[list][row] = makeControl(L"BUTTON", L"", BS_PUSHBUTTON, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2687 g_segBtn = makeControl(L"BUTTON", L"Segments", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_SEG); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2688 g_startBtn = makeControl(L"BUTTON", L"⏮ 起始頁", BS_PUSHBUTTON, 0, 0, 104, 38, IDC_START_PAGE, g_fontBold); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2690 g_heading = makeControl(L"STATIC", L"", 0, x, 124, w, 34, IDC_HEADING, g_fontTitle); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2691 g_desc = makeControl(L"STATIC", L"", 0, x, 162, w, 44, IDC_DESC, g_fontSmall); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2695 g_stepCtrls[0].push_back(makeControl(L"BUTTON", L"開啟圖片…", BS_PUSHBUTTON, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2697 g_filename = makeControl(L"STATIC", L"尚未載入圖片", 0, x, y + 58, w, 48, IDC_FILENAME); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2707 g_typeRadio[typeChoices[i].sem] = makeControl(L"BUTTON", typeChoices[i].name, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2714 g_autoColors = makeControl(L"BUTTON", L"自動決定顏色數", BS_AUTOCHECKBOX, | QCheckBox/QRadioButton原生近似 | 部分 |
| L2726 g_detailRadio[detailChoices[i].sem] = makeControl(L"BUTTON", detailChoices[i].name, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2732 g_preprocess = makeControl(L"BUTTON", L"去除抗鋸齒雜邊", BS_AUTOCHECKBOX, | QCheckBox/QRadioButton原生近似 | 部分 |
| L2737 g_stepCtrls[4].push_back(makeControl(L"BUTTON", | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2740 g_skipBtn = makeControl(L"BUTTON", L"下次跳過此頁", BS_AUTOCHECKBOX, x, 227, 150, 28, IDC_SKIP_REVIEW); | QCheckBox/QRadioButton原生近似 | 部分 |
| L2742 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"之後仍可從匯出頁回來", 0, x + 154, 230, w - 154, 24, 0)); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2743 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"改善結果", 0, x, 268, w, 24, 0, g_fontBold)); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2744 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"細節程度", 0, x, 294, w, 22, 0)); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2748 g_reviewDetailBtn[i] = makeControl(L"BUTTON", rd[i], | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2752 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"顏色", 0, x, 448, w, 22, 0)); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2753 g_reviewUnlimitedBtn = makeControl(L"BUTTON", L"無限顏色", | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2756 g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"自訂顏色", | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2758 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"進階", 0, x, 560, w, 22, 0)); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2759 g_rmbgBtn = makeControl(L"BUTTON", L"移除背景", BS_AUTOCHECKBOX, x, 584, 190, 36, IDC_RMBG); | QCheckBox/QRadioButton原生近似 | 部分 |
| L2761 g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"編輯結果(&E)", BS_PUSHBUTTON, x, 624, 190, 32, IDC_EDIT_RESULT)); // audit15A | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2762 g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"手動挑選設定", BS_PUSHBUTTON, x, 664, 190, 32, IDC_HANDPICK)); // audit15A | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2763 g_status = makeControl(L"STATIC", L"", 0, x, 706, w, 40, IDC_STATUS); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2766 g_currentPalLabel = makeControl(L"STATIC", L"目前調色盤（變更）", SS_NOTIFY, x, 754, w, 24, 843, g_fontBold); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2772 { HWND spacer = makeControl(L"STATIC", L"", 0, x, 782, w, 80, 0); // 色票繪製區捲動範圍 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2787 HWND lbl = makeControl(L"STATIC", defs[i].label, 0, x, sy, 180, 20, 0); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2788 g_valueLabel[i] = makeControl(L"STATIC", L"", SS_RIGHT, x + 180, sy, w - 180, 20, 0); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2789 g_slider[i] = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ \| TBS_NOTICKS, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2812 HWND c = makeControl(L"STATIC", title, SS_OWNERDRAW, x, ay, w, h, aid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2817 HWND c = makeControl(L"STATIC", t, 0, x + 9, yy, w - 18, hh, aid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2821 HWND c = makeControl(L"BUTTON", t, BS_AUTOCHECKBOX, x + 9, yy, w - 18, 24, aid++); | QCheckBox/QRadioButton原生近似 | 部分 |
| L2827 HWND c = makeControl(L"BUTTON", t, BS_AUTORADIOBUTTON \| (grp ? WS_GROUP : 0), xx, yy, ww, 24, aid++); | QCheckBox/QRadioButton原生近似 | 部分 |
| L2832 HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, xx, yy, ww, 32, aid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2836 HWND c = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ \| TBS_AUTOTICKS, x + 9, yy, w - 18, 26, aid++); // audit9 ticksBelow | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2844 g_advPalBtn[0]=abtn(L"開啟調色盤", x + 9, t + 56, 150); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2847 g_advPalBtn[1]=abtn(L"開啟調色盤", x + 9, t + 138, 150); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2851 g_advCompare=abtn(L"比對（按住）", x + 9, t, 130); g_advRevert=abtn(L"還原(&V)", x + 149, t, 130); // audit7B Re&vert | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2873 g_advBgBtn = abtn(L"開啟背景移除", x + 9, t + 46, 150); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2885 g_advImprove=abtn(L"改善結果(&I)", x + 9, t, 140); g_advSaveSet=abtn(L"儲存設定(&T)", x + 159, t, 130); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2894 HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, bid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2899 HWND l = makeControl(L"STATIC", label, 0, x, yy + 3, 110, 22, bid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2901 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 200, bid++); | 原生控件,stylesheet無對應規則近似 | 部分 |
| L2907 blabel(L"向量化設定", by); by += 28; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2908 bcombo(L"縮放政策", by, {L"盡量避免", L"依建議"}); by += 29; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2909 bcombo(L"圖片類型", by, {L"相片", L"有混合邊緣的圖稿", L"無混合邊緣的圖稿", L"自動判斷"}); by += 29; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2910 bcombo(L"圖片品質", by, {L"低品質", L"中品質", L"高品質", L"自動判斷"}); by += 29; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2911 bcombo(L"顏色模式", by, {L"自訂顏色", L"無限顏色", L"自動判斷"}); by += 29; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2912 bcombo(L"顏色數", by, {L"16 色", L"24 色", L"自動判斷"}); by += 29; // audit8B 原by+=29被註解吞掉致透明度列重疊 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2913 bcombo(L"透明度", by, {L"保留透明", L"壓平為白色", L"自動判斷"}); by += 40; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2914 blabel(L"匯出資料夾與檔案格式", by); by += 28; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2916 HWND e = makeControl(L"EDIT", L"", WS_BORDER \| ES_AUTOHSCROLL, x, by, w - 61, 26, bid++); // audit15A DirBrowse高26+spacing1 | 原生控件,stylesheet無對應規則近似 | 部分 |
| L2919 HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, by, 60, 26, 224); // audit15A Browse minW60高26 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2922 { HWND fc = bcombo(L"匯出格式", by, {L"SVG", L"EPS", L"PDF", L"AI", L"DXF"}); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2925 blabel(L"已儲存的進階設定", by); by += 28; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2926 { HWND b = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, by, w, 36, IDC_SAVED_ADV); // audit9 滿寬 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2928 blabel(L"批次處理紀錄", by); by += 28; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2930 HWND log = makeControl(L"EDIT", L"", WS_BORDER \| ES_MULTILINE \| ES_READONLY \| WS_VSCROLL, | 原生控件,stylesheet無對應規則近似 | 部分 |
| L2936 HWND sum = makeControl(L"STATIC", L"摘要：尚未執行批次", 0, x, by, w, 24, bid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2939 HWND show = makeControl(L"BUTTON", L"開啟匯出資料夾\n在檔案總管中檢視匯出資料夾", BS_OWNERDRAW, x, by, w, 100, 228); // audit10 ShowExportFolder WizardButton證據 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2942 HWND lst = makeControl(L"LISTBOX", L"", WS_BORDER \| LBS_EXTENDEDSEL, // audit8 QListWidget 捲軸關閉證據 | 原生控件,stylesheet無對應規則近似 | 部分 |
| L2951 HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, eid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2954 elabel(L"匯出資料夾：", ey); ey += 26; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2956 HWND e = makeControl(L"EDIT", L"", WS_BORDER \| ES_AUTOHSCROLL, x, ey, w - 61, 26, eid++); // audit15A DirBrowse高26+spacing1 | 原生控件,stylesheet無對應規則近似 | 部分 |
| L2959 HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, ey, 60, 26, 290); // audit15A Browse minW60高26 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2963 { HWND fl = elabel(L"檔名：", ey); SetWindowPos(fl, nullptr, x, ey, 60, 24, SWP_NOZORDER); } // addSpacing4 後接編輯框 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2965 HWND e = makeControl(L"EDIT", L"result.svg", WS_BORDER \| ES_AUTOHSCROLL, x + 64, ey, w - 64, 28, eid++); | 原生控件,stylesheet無對應規則近似 | 部分 |
| L2969 { HWND fl = elabel(L"格式：", ey); SetWindowPos(fl, nullptr, x, ey, 60, 24, SWP_NOZORDER); } | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2971 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 64, ey, 60, 120, eid++); | 原生控件,stylesheet無對應規則近似 | 部分 |
| L2980 elabel(L"快速存檔", ey); ey += 28; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2982 HWND b1 = makeControl(L"BUTTON", L"快速存檔(&Q)", BS_PUSHBUTTON, x, ey, 100, 20, 291); // audit7 h20/&Quick | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2983 HWND b2 = makeControl(L"BUTTON", L"瀏覽(&W)", BS_PUSHBUTTON, x + 101, ey, 80, 20, 290); // Bro&wse | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2985 HWND b3 = makeControl(L"BUTTON", L"儲存(&S)", BS_PUSHBUTTON, x + 182, ey, 80, 20, IDC_SAVE_SVG); // &Save | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2986 HWND saved = makeControl(L"STATIC", L"（結果已儲存）", 0, x, ey + 24, w, 22, eid++, g_fontBold); // darkgreen bold | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2991 elabel(L"拖放結果", ey); ey += 28; | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2993 HWND drag = makeControl(L"STATIC", L"拖我", SS_OWNERDRAW \| SS_NOTIFY, x, ey, 66, 80, 292); // audit8 border#8f8f91/padding-top56 | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2995 HWND note = makeControl(L"STATIC", L"拖到其他應用程式，或", 0, x + 76, ey, w - 76, 44, eid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L2996 HWND mini = makeControl(L"BUTTON", L"拖曳時最小化", BS_AUTOCHECKBOX, x + 76, ey + 48, w - 76, 24, eid++); | QCheckBox/QRadioButton原生近似 | 部分 |
| L3001 { HWND bt = makeControl(L"BUTTON", L"\u25bc \u9ede\u9663\u5716\u532f\u51fa(&E)", BS_PUSHBUTTON, x, ey, w, 28, 496); // audit11B disclosure標題(Bit | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3004 HWND sz = makeControl(L"STATIC", L"匯出尺寸", SS_CENTER, x, ey, w, 24, eid++, g_fontBold); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3009 g_expBmpOrig = elabel(L"原始尺寸 —", ey); g_bmpExpCtrls.push_back(g_expBmpOrig); ey += 26; // Original Size+置中值(值更新見finishLoadImage) | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3014 HWND l = makeControl(L"STATIC", lab, 0, x, ey, 110, 20, eid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3015 HWND e = makeControl(L"EDIT", val, WS_BORDER \| ES_NUMBER, x + 120, ey, 50, 20, eid++); | 原生控件,stylesheet無對應規則近似 | 部分 |
| L3016 HWND u = makeControl(L"STATIC", unit, 0, x + 175, ey, 25, 20, eid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3024 HWND bb = makeControl(L"BUTTON", L"瀏覽(&O)", BS_PUSHBUTTON, x, ey, 80, 32, 290); // Br&owse | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3026 HWND bs = makeControl(L"BUTTON", L"儲存(&V)", BS_PUSHBUTTON, x + 87, ey, 110, 32, IDC_EXPORT_PNG); // audit11B Sa&ve(非僅PNG,格式見exportPng) | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3029 g_expSaveSetBtn = makeControl(L"BUTTON", L"儲存設定(&T)", BS_PUSHBUTTON, x + 204, ey, 130, 32, 490); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3032 HWND sl2 = makeControl(L"STATIC", L"縮放快捷：", 0, x, ey + 39, 90, 22, eid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3036 HWND sb = makeControl(L"BUTTON", scn[i], BS_PUSHBUTTON, x + 92 + i * 56, ey + 36, 50, 28, 491 + i); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3039 HWND tb = makeControl(L"BUTTON", L"疑難排解（回到檢視）", BS_PUSHBUTTON, x, ey + 70, 220, 32, 495); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3048 HWND c = makeControl(L"STATIC", t, 0, x, yy + 3, 110, 22, oid++); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3052 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 160, oid++); | 原生控件,stylesheet無對應規則近似 | 部分 |
| L3073 HWND c = makeControl(L"BUTTON", hb[i], BS_PUSHBUTTON, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3077 HWND txt = g_helpText = makeControl(L"STATIC", | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3087 g_zoomSlider = makeControl(TRACKBAR_CLASSW, L"", TBS_VERT \| TBS_NOTICKS \| TBS_REVERSED, | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3094 g_layerBmp = makeControl(L"BUTTON", L"Bitmap (B)", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_BMP); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3095 g_layerFill = makeControl(L"BUTTON", L"Vector (V)", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_FILL); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3099 g_backBtn = makeControl(L"BUTTON", L"＜ 上一步(&B)", BS_PUSHBUTTON, 24, 0, 140, 38, IDC_BACK, g_fontBold); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |
| L3100 g_nextBtn = makeControl(L"BUTTON", L"下一步 ▶(&N)", BS_PUSHBUTTON, 0, 0, 140, 38, IDC_NEXT, g_fontBold); | class/style/owner-draw歸屬與stylesheet類別一致 | OK |

### Y4 UI文字結構

| 項目 | 說明 | 判定 |
|---|---|---|
| L2400 低\n複雜度低、檔案小 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2400 中\n平衡，通常是最佳選擇 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2400 高\n保真度高、節點多 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2441 ↩ 還原(&B) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2441 ＜ 上一步(&B) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2442 更新 ▶(&N) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2442 下一步 ▶(&N) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2494 全自動 | 繁中譯文,結構/標點一致 | OK |
| L2494 基本精靈 | 繁中譯文,結構/標點一致 | OK |
| L2494 進階 | 繁中譯文,結構/標點一致 | OK |
| L2501 原圖 | 繁中譯文,結構/標點一致 | OK |
| L2501 向量 | 繁中譯文,結構/標點一致 | OK |
| L2501 並排 | 繁中譯文,結構/標點一致 | OK |
| L2509 從資料夾匯入\n提示：可用下方最近使用的圖片與資料夾\n快速鍵：Ctrl-O | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2510 從剪貼簿貼上\n剪貼簿中的圖片會顯示在左側 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2511 批次處理\n以相同設定批次處理多張圖片 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2517 ▶ 最近的資料夾 | 繁中譯文,結構/標點一致 | OK |
| L2518 ▶ 最近的圖片 | 繁中譯文,結構/標點一致 | OK |
| L2521 全自動\n一鍵向量化 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2522 基本\n簡單的選擇題\n與網頁版非常相似 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2523 進階\n精細控制\n較複雜的選擇 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2550 透明邊緣的處理方式 | 繁中譯文,結構/標點一致 | OK |
| L2551 保持透明\n適合抗鋸齒到透明的圖片\nPNG 常見 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2552 壓平為白色\n適合抗鋸齒到白色的圖片\nGIF 常見 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2553 壓平為自訂顏色\n適合抗鋸齒到其他顏色的圖片\nGIF 常見 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2555 自訂壓平顏色（快速色票） | 繁中譯文,結構/標點一致 | OK |
| L2561 滴管取色 | 繁中譯文,結構/標點一致 | OK |
| L2563 選擇顏色 | 繁中譯文,結構/標點一致 | OK |
| L2565 滑鼠移到選項上可預覽壓平結果 | 繁中譯文,結構/標點一致 | OK |
| L2568 自訂調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2578 選 | 繁中譯文,結構/標點一致 | OK |
| L2580 選擇上方顏色來變更它。 | 繁中譯文,結構/標點一致 | OK |
| L2581 建議調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2582 新增建議調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2584 雙擊以選擇。 | 繁中譯文,結構/標點一致 | OK |
| L2588 批次處理 | 繁中譯文,結構/標點一致 | OK |
| L2589 加入圖片\n提示：可一次選多個檔案 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2590 ▶ 最近的資料夾 | 繁中譯文,結構/標點一致 | OK |
| L2592 待處理檔案 | 繁中譯文,結構/標點一致 | OK |
| L2594 全部清除 | 繁中譯文,結構/標點一致 | OK |
| L2595 移除所選 | 繁中譯文,結構/標點一致 | OK |
| L2596 開始批次 | 繁中譯文,結構/標點一致 | OK |
| L2597 取消批次 | 繁中譯文,結構/標點一致 | OK |
| L2600 批次紀錄 | 繁中譯文,結構/標點一致 | OK |
| L2602 編輯分割 | 繁中譯文,結構/標點一致 | OK |
| L2603 復原 | 繁中譯文,結構/標點一致 | OK |
| L2603 重做 | 繁中譯文,結構/標點一致 | OK |
| L2603 還原 | 繁中譯文,結構/標點一致 | OK |
| L2603 平移 | 繁中譯文,結構/標點一致 | OK |
| L2603 清除 | 繁中譯文,結構/標點一致 | OK |
| L2603 填滿 | 繁中譯文,結構/標點一致 | OK |
| L2603 鉛筆 | 繁中譯文,結構/標點一致 | OK |
| L2603 取色 | 繁中譯文,結構/標點一致 | OK |
| L2608 填滿：先用「取色」選目標顏色，再點區域 | 繁中譯文,結構/標點一致 | OK |
| L2609 清除=刪除該區域；鉛筆=拖曳塗抹；平移=拖曳預覽 | 繁中譯文,結構/標點一致 | OK |
| L2611 移除背景 | 繁中譯文,結構/標點一致 | OK |
| L2612 復原 | 繁中譯文,結構/標點一致 | OK |
| L2612 重做 | 繁中譯文,結構/標點一致 | OK |
| L2612 還原 | 繁中譯文,結構/標點一致 | OK |
| L2612 平移 | 繁中譯文,結構/標點一致 | OK |
| L2612 擦除 | 繁中譯文,結構/標點一致 | OK |
| L2617 擦除：點選左邊要標為背景的形狀 | 繁中譯文,結構/標點一致 | OK |
| L2618 自動移除背景 | 繁中譯文,結構/標點一致 | OK |
| L2619 標為背景的形狀不會出現在預覽與匯出中 | 繁中譯文,結構/標點一致 | OK |
| L2621 另存新檔\n提示：可用下方拖放\n快速鍵 Ctrl-S | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2632 階段：準備中 | 繁中譯文,結構/標點一致 | OK |
| L2637 批次：— | 繁中譯文,結構/標點一致 | OK |
| L2638 ✕ 取消(&C) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2640 要用多少顏色？ | 繁中譯文,結構/標點一致 | OK |
| L2641 兩種顏色\n只用兩種顏色 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2642 自訂顏色\n檢視建議顏色\n只用你指定的顏色\n可減少噪點錯誤 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2643 無限顏色\n用所有需要的顏色\n適合漸層\n可能留下噪點錯誤 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2653 掃描還是圖稿？ | 繁中譯文,結構/標點一致 | OK |
| L2653 以圖稿處理 | 繁中譯文,結構/標點一致 | OK |
| L2654 細節程度 | 繁中譯文,結構/標點一致 | OK |
| L2654 高 | 繁中譯文,結構/標點一致 | OK |
| L2654 中 | 繁中譯文,結構/標點一致 | OK |
| L2654 低 | 繁中譯文,結構/標點一致 | OK |
| L2655 顏色 | 繁中譯文,結構/標點一致 | OK |
| L2655 無限顏色 | 繁中譯文,結構/標點一致 | OK |
| L2655 自訂顏色 | 繁中譯文,結構/標點一致 | OK |
| L2656 進階 | 繁中譯文,結構/標點一致 | OK |
| L2656 移除背景 | 繁中譯文,結構/標點一致 | OK |
| L2656 編輯結果(&E) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2656 手動挑選設定 | 繁中譯文,結構/標點一致 | OK |
| L2673 ? 說明 | 繁中譯文,結構/標點一致 | OK |
| L2674 更新(&U) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2675 更多選項 | 繁中譯文,結構/標點一致 | OK |
| L2678 ▶ 最近的基本設定(&A) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2679 ▶ 已儲存的進階設定(&S) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2688 ⏮ 起始頁 | 繁中譯文,結構/標點一致 | OK |
| L2695 開啟圖片… | 省略號…(開啟對話框慣例) | OK |
| L2697 尚未載入圖片 | 繁中譯文,結構/標點一致 | OK |
| L2702 相片\n以相機拍攝的影像 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2703 有混合邊緣的圖稿\n已抗鋸齒\n最常見的類別 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2704 無混合邊緣的圖稿\n未抗鋸齒\n放大檢查邊緣確認 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2714 自動決定顏色數 | 繁中譯文,結構/標點一致 | OK |
| L2721 高\n保留細節、節點多 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2722 中\n平衡，通常是最佳選擇 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2723 低\n節點少、檔案小 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2732 去除抗鋸齒雜邊 | 繁中譯文,結構/標點一致 | OK |
| L2738 檢視完成\n點這裡繼續\n勾選下方可下次跳過此頁 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2740 下次跳過此頁 | 繁中譯文,結構/標點一致 | OK |
| L2742 之後仍可從匯出頁回來 | 繁中譯文,結構/標點一致 | OK |
| L2743 改善結果 | 繁中譯文,結構/標點一致 | OK |
| L2744 細節程度 | 繁中譯文,結構/標點一致 | OK |
| L2745 ↺ 高 | 繁中譯文,結構/標點一致 | OK |
| L2745 ↺ 中 | 繁中譯文,結構/標點一致 | OK |
| L2745 ↺ 低 | 繁中譯文,結構/標點一致 | OK |
| L2752 顏色 | 繁中譯文,結構/標點一致 | OK |
| L2753 無限顏色 | 繁中譯文,結構/標點一致 | OK |
| L2756 自訂顏色 | 繁中譯文,結構/標點一致 | OK |
| L2758 進階 | 繁中譯文,結構/標點一致 | OK |
| L2759 移除背景 | 繁中譯文,結構/標點一致 | OK |
| L2761 編輯結果(&E) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2762 手動挑選設定 | 繁中譯文,結構/標點一致 | OK |
| L2766 目前調色盤（變更） | 繁中譯文,結構/標點一致 | OK |
| L2779 顏色數上限 | 繁中譯文,結構/標點一致 | OK |
| L2780 擬合容差 | 繁中譯文,結構/標點一致 | OK |
| L2781 曲線平滑 | 繁中譯文,結構/標點一致 | OK |
| L2782 轉角保留角度 | 繁中譯文,結構/標點一致 | OK |
| L2783 去除雜點 | 繁中譯文,結構/標點一致 | OK |
| L2842 建議調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2843 於調色盤頁點選建議調色盤套用。 | 繁中譯文,結構/標點一致 | OK |
| L2844 開啟調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2845 自訂調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2846 於調色盤頁編輯自訂顏色；\n選色後在圖片上移動取色。 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2847 開啟調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2848 顏色模式 | 繁中譯文,結構/標點一致 | OK |
| L2849 挑選顏色 | 繁中譯文,結構/標點一致 | OK |
| L2849 彈性顏色 | 繁中譯文,結構/標點一致 | OK |
| L2850 調色盤選擇 | 繁中譯文,結構/標點一致 | OK |
| L2851 比對（按住） | 繁中譯文,結構/標點一致 | OK |
| L2851 還原(&V) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2852 調色盤產生 | 繁中譯文,結構/標點一致 | OK |
| L2853 顏色數： | 繁中譯文,結構/標點一致 | OK |
| L2854 顏色敏感度： | 繁中譯文,結構/標點一致 | OK |
| L2855 低 | 繁中譯文,結構/標點一致 | OK |
| L2855 中 | 繁中譯文,結構/標點一致 | OK |
| L2855 高 | 繁中譯文,結構/標點一致 | OK |
| L2856 使用抗鋸齒引擎 | 繁中譯文,結構/標點一致 | OK |
| L2857 自動更新調色盤 | 繁中譯文,結構/標點一致 | OK |
| L2858 複雜度 | 繁中譯文,結構/標點一致 | OK |
| L2859 更多分割 ←→ 更少分割 | 繁中譯文,結構/標點一致 | OK |
| L2860 最小像素數 | 繁中譯文,結構/標點一致 | OK |
| L2861 通常應保持 0。 | 繁中譯文,結構/標點一致 | OK |
| L2862 抗鋸齒雜邊拒絕 | 繁中譯文,結構/標點一致 | OK |
| L2863 抗鋸齒會在形狀間產生多餘分割，\n拒絕功能可移除這類分割。 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2864 無 | 繁中譯文,結構/標點一致 | OK |
| L2864 中等 | 繁中譯文,結構/標點一致 | OK |
| L2864 強力 | 繁中譯文,結構/標點一致 | OK |
| L2865 顏色分群 | 繁中譯文,結構/標點一致 | OK |
| L2866 分群相似顏色 | 繁中譯文,結構/標點一致 | OK |
| L2867 自動更新 | 繁中譯文,結構/標點一致 | OK |
| L2868 自動更新分割 | 繁中譯文,結構/標點一致 | OK |
| L2869 分割編輯說明 | 繁中譯文,結構/標點一致 | OK |
| L2870 分割可能殘留抗鋸齒雜邊；復原/重做/還原\n可修正錯誤，平移工具也可按住 Shift 暫用。 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2871 背景移除說明 | 繁中譯文,結構/標點一致 | OK |
| L2872 標記結果中應為背景的形狀；\n被移除的形狀不會匯出。 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2873 開啟背景移除 | 繁中譯文,結構/標點一致 | OK |
| L2874 平滑度 | 繁中譯文,結構/標點一致 | OK |
| L2875 更少平滑 ←→ 更多平滑 | 繁中譯文,結構/標點一致 | OK |
| L2876 偵測尖角 | 繁中譯文,結構/標點一致 | OK |
| L2877 偵測尖角 | 繁中譯文,結構/標點一致 | OK |
| L2878 抗鋸齒引擎 | 繁中譯文,結構/標點一致 | OK |
| L2879 使用抗鋸齒引擎 | 繁中譯文,結構/標點一致 | OK |
| L2880 節點數 | 繁中譯文,結構/標點一致 | OK |
| L2881 貝茲曲線複雜度：更多節點 ←→ 更少 | 繁中譯文,結構/標點一致 | OK |
| L2882 自動更新 | 繁中譯文,結構/標點一致 | OK |
| L2883 自動更新向量化 | 繁中譯文,結構/標點一致 | OK |
| L2884 改善與儲存設定 | 繁中譯文,結構/標點一致 | OK |
| L2885 改善結果(&I) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2885 儲存設定(&T) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2886 改善結果 | 繁中譯文,結構/標點一致 | OK |
| L2887 下次跳過此頁 | 繁中譯文,結構/標點一致 | OK |
| L2888 可從匯出結果頁回到此頁。 | 繁中譯文,結構/標點一致 | OK |
| L2907 向量化設定 | 繁中譯文,結構/標點一致 | OK |
| L2908 縮放政策 | 繁中譯文,結構/標點一致 | OK |
| L2908 盡量避免 | 繁中譯文,結構/標點一致 | OK |
| L2908 依建議 | 繁中譯文,結構/標點一致 | OK |
| L2909 圖片類型 | 繁中譯文,結構/標點一致 | OK |
| L2909 相片 | 繁中譯文,結構/標點一致 | OK |
| L2909 有混合邊緣的圖稿 | 繁中譯文,結構/標點一致 | OK |
| L2909 無混合邊緣的圖稿 | 繁中譯文,結構/標點一致 | OK |
| L2909 自動判斷 | 繁中譯文,結構/標點一致 | OK |
| L2910 圖片品質 | 繁中譯文,結構/標點一致 | OK |
| L2910 低品質 | 繁中譯文,結構/標點一致 | OK |
| L2910 中品質 | 繁中譯文,結構/標點一致 | OK |
| L2910 高品質 | 繁中譯文,結構/標點一致 | OK |
| L2910 自動判斷 | 繁中譯文,結構/標點一致 | OK |
| L2911 顏色模式 | 繁中譯文,結構/標點一致 | OK |
| L2911 自訂顏色 | 繁中譯文,結構/標點一致 | OK |
| L2911 無限顏色 | 繁中譯文,結構/標點一致 | OK |
| L2911 自動判斷 | 繁中譯文,結構/標點一致 | OK |
| L2912 顏色數 | 繁中譯文,結構/標點一致 | OK |
| L2912 16 色 | 繁中譯文,結構/標點一致 | OK |
| L2912 24 色 | 繁中譯文,結構/標點一致 | OK |
| L2912 自動判斷 | 繁中譯文,結構/標點一致 | OK |
| L2913 透明度 | 繁中譯文,結構/標點一致 | OK |
| L2913 保留透明 | 繁中譯文,結構/標點一致 | OK |
| L2913 壓平為白色 | 繁中譯文,結構/標點一致 | OK |
| L2913 自動判斷 | 繁中譯文,結構/標點一致 | OK |
| L2914 匯出資料夾與檔案格式 | 繁中譯文,結構/標點一致 | OK |
| L2919 瀏覽 | 繁中譯文,結構/標點一致 | OK |
| L2922 匯出格式 | 繁中譯文,結構/標點一致 | OK |
| L2925 已儲存的進階設定 | 繁中譯文,結構/標點一致 | OK |
| L2926 ▶ 已儲存的進階設定(&S) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2928 批次處理紀錄 | 繁中譯文,結構/標點一致 | OK |
| L2936 摘要：尚未執行批次 | 繁中譯文,結構/標點一致 | OK |
| L2939 開啟匯出資料夾\n在檔案總管中檢視匯出資料夾 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L2954 匯出資料夾： | 繁中譯文,結構/標點一致 | OK |
| L2959 瀏覽 | 繁中譯文,結構/標點一致 | OK |
| L2963 檔名： | 繁中譯文,結構/標點一致 | OK |
| L2969 格式： | 繁中譯文,結構/標點一致 | OK |
| L2980 快速存檔 | 繁中譯文,結構/標點一致 | OK |
| L2982 快速存檔(&Q) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2983 瀏覽(&W) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2985 儲存(&S) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L2986 （結果已儲存） | 繁中譯文,結構/標點一致 | OK |
| L2991 拖放結果 | 繁中譯文,結構/標點一致 | OK |
| L2993 拖我 | 繁中譯文,結構/標點一致 | OK |
| L2995 拖到其他應用程式，或 | 繁中譯文,結構/標點一致 | OK |
| L2996 拖曳時最小化 | 繁中譯文,結構/標點一致 | OK |
| L3004 匯出尺寸 | 繁中譯文,結構/標點一致 | OK |
| L3009 原始尺寸 — | 繁中譯文,結構/標點一致 | OK |
| L3020 寬度： | 繁中譯文,結構/標點一致 | OK |
| L3021 高度： | 繁中譯文,結構/標點一致 | OK |
| L3022 縮放： | 繁中譯文,結構/標點一致 | OK |
| L3024 瀏覽(&O) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L3026 儲存(&V) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L3029 儲存設定(&T) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L3032 縮放快捷： | 繁中譯文,結構/標點一致 | OK |
| L3039 疑難排解（回到檢視） | 繁中譯文,結構/標點一致 | OK |
| L3057 形狀模式： | 繁中譯文,結構/標點一致 | OK |
| L3058 形狀互相堆疊 | 繁中譯文,結構/標點一致 | OK |
| L3058 形狀嵌入下方形狀的鏤空處 | 繁中譯文,結構/標點一致 | OK |
| L3059 形狀嵌入鏤空處並依顏色分組 | 繁中譯文,結構/標點一致 | OK |
| L3060 描邊模式： | 繁中譯文,結構/標點一致 | OK |
| L3061 描繪形狀邊界 | 繁中譯文,結構/標點一致 | OK |
| L3061 不描繪形狀邊界 | 繁中譯文,結構/標點一致 | OK |
| L3062 DXF 模式： | 繁中譯文,結構/標點一致 | OK |
| L3063 直線與雲形曲線 | 繁中譯文,結構/標點一致 | OK |
| L3064 僅直線，雲形曲線轉較少直線（檔案較小） | 繁中譯文,結構/標點一致 | OK |
| L3065 僅直線，雲形曲線轉較多直線（檔案較大） | 繁中譯文,結構/標點一致 | OK |
| L3066 EPS 相容模式： | 繁中譯文,結構/標點一致 | OK |
| L3067 縮寫運算子 | 繁中譯文,結構/標點一致 | OK |
| L3067 完整運算子名 | 繁中譯文,結構/標點一致 | OK |
| L3071 ◀ 上一頁 | 繁中譯文,結構/標點一致 | OK |
| L3071 下一頁 ▶ | 繁中譯文,結構/標點一致 | OK |
| L3071 目錄 | 繁中譯文,結構/標點一致 | OK |
| L3071 ✕ 關閉 | 繁中譯文,結構/標點一致 | OK |
| L3078 說明目錄\n\n1. 載入圖片：匯入、貼上或批次處理\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3079 2. 精靈模式：全自動 / 基本 / 進階\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3080 3. 圖片類型與品質\n4. 調色盤與顏色模式\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3081 5. 檢視結果與改善\n6. 匯出 SVG / EPS / PDF / AI / DXF\n\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3082 左側預覽可用方向鍵、縮放滑桿與圖層開關操作。 | 繁中譯文,結構/標點一致 | OK |
| L3099 ＜ 上一步(&B) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L3100 下一步 ▶(&N) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L3139 選擇資料夾 | 繁中譯文,結構/標點一致 | OK |
| L3160 選擇資料夾 | 繁中譯文,結構/標點一致 | OK |
| L3244 所選檔案中有部分或全部已加入清單，已忽略重複項目。 | 繁中譯文,結構/標點一致 | OK |
| L3245 副檔名無法辨識，無法開啟部分檔案。 | 繁中譯文,結構/標點一致 | OK |
| L3246 部分檔案無法加入清單（重複、格式不支援或不存在）。 | 繁中譯文,結構/標點一致 | OK |
| L3247 無法加入檔案 | 繁中譯文,結構/標點一致 | OK |
| L3255 所有圖片格式\0*.png;*.jpg;*.jpeg;*.bmp;*.gif;*.tif;*.tiff;*.ppm;*.pgm;*.pbm;*.xpm;*.jng\0 | 繁中譯文,結構/標點一致 | OK |
| L3268 所選檔案太多，無法一次加入。請分批加入。 | 繁中譯文,結構/標點一致 | OK |
| L3268 無法加入檔案 | 繁中譯文,結構/標點一致 | OK |
| L3271 批次處理進行中。 | 繁中譯文,結構/標點一致 | OK |
| L3271 批次處理 | 繁中譯文,結構/標點一致 | OK |
| L3272 正在處理中，請稍候。 | 繁中譯文,結構/標點一致 | OK |
| L3272 批次處理 | 繁中譯文,結構/標點一致 | OK |
| L3274 清單中沒有檔案。 | 繁中譯文,結構/標點一致 | OK |
| L3274 批次處理 | 繁中譯文,結構/標點一致 | OK |
| L3305 匯出資料夾已有同名檔案，或多張圖片輸出同名互相覆寫。\n是＝覆寫，否＝跳過同名，取消＝中止批次。 | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3306 覆寫既有檔案？ | 繁中譯文,結構/標點一致 | OK |
| L3310 沒有可處理的檔案：所有輸出檔案都已存在。 | 繁中譯文,結構/標點一致 | OK |
| L3311 批次處理 | 繁中譯文,結構/標點一致 | OK |
| L3321 資料夾不存在，要建立嗎？\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3322 建立資料夾 | 繁中譯文,結構/標點一致 | OK |
| L3330 無法建立資料夾：\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3331 批次處理 | 繁中譯文,結構/標點一致 | OK |
| L3333 匯出路徑不是資料夾：\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3334 批次處理 | 繁中譯文,結構/標點一致 | OK |
| L3347 階段：準備中 | 繁中譯文,結構/標點一致 | OK |
| L3348 批次：0/%d | 格式字串,譯文寬度推定 | 部分 |
| L3349 ✕ 取消(&C) | mnemonic(&X)格式,owner-draw DrawText底線 | OK |
| L3351 開始批次處理 %d 張圖片… | 省略號…(開啟對話框慣例) | OK |
| L3356 批次已取消。 | 繁中譯文,結構/標點一致 | OK |
| L3361 處理圖片 %d/%d… | 省略號…(開啟對話框慣例) | OK |
| L3364 批次：處理圖片 %d/%d | 格式字串,譯文寬度推定 | 部分 |
| L3367 跳過（無法載入）： | 繁中譯文,結構/標點一致 | OK |
| L3371 依建議縮小：%d x %d → %d x %d | 格式字串,譯文寬度推定 | 部分 |
| L3395 使用進階設定： | 繁中譯文,結構/標點一致 | OK |
| L3404 階段：處理中 | 繁中譯文,結構/標點一致 | OK |
| L3405 階段：分析影像顏色 | 繁中譯文,結構/標點一致 | OK |
| L3406 階段：分割影像 | 繁中譯文,結構/標點一致 | OK |
| L3407 階段：平滑結果 | 繁中譯文,結構/標點一致 | OK |
| L3408 階段：減少節點 | 繁中譯文,結構/標點一致 | OK |
| L3409 階段：組裝路徑 | 繁中譯文,結構/標點一致 | OK |
| L3410 階段：完成 | 繁中譯文,結構/標點一致 | OK |
| L3415 批次已取消。 | 繁中譯文,結構/標點一致 | OK |
| L3423 跳過（輸出檔名無效）： | 繁中譯文,結構/標點一致 | OK |
| L3429 跳過（同名輸出）： | 繁中譯文,結構/標點一致 | OK |
| L3431 完成： | 繁中譯文,結構/標點一致 | OK |
| L3432 跳過（無法寫入）： | 繁中譯文,結構/標點一致 | OK |
| L3436 摘要：完成 %d、失敗 %d、未處理 %d（共 %d） | 格式字串,譯文寬度推定 | 部分 |
| L3439 點陣圖轉向量圖 —  | 繁中譯文,結構/標點一致 | OK |
| L3439 點陣圖轉向量圖 | 繁中譯文,結構/標點一致 | OK |
| L3449 處理中無法儲存向量圖，請等目前工作完成或先取消。 | 繁中譯文,結構/標點一致 | OK |
| L3449 處理中無法儲存 | 繁中譯文,結構/標點一致 | OK |
| L3450 目前尚無向量結果。請先依向量化精靈完成向量化。 | 繁中譯文,結構/標點一致 | OK |
| L3450 無法儲存向量圖 | 繁中譯文,結構/標點一致 | OK |
| L3461 檔名為 Windows 保留裝置名稱，請換一個檔名。 | 繁中譯文,結構/標點一致 | OK |
| L3461 檔名無效 | 繁中譯文,結構/標點一致 | OK |
| L3464 檔名為空或包含非法字元，請修正後再試。 | 繁中譯文,結構/標點一致 | OK |
| L3464 檔名無效 | 繁中譯文,結構/標點一致 | OK |
| L3469 尚未指定匯出資料夾。 | 繁中譯文,結構/標點一致 | OK |
| L3469 快速存檔 | 繁中譯文,結構/標點一致 | OK |
| L3474 不能覆寫來源檔案，請換一個檔名或資料夾。 | 繁中譯文,結構/標點一致 | OK |
| L3474 不能覆寫來源檔案 | 繁中譯文,結構/標點一致 | OK |
| L3476 檔案已存在，要覆寫嗎？\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3477 覆寫檔案 | 繁中譯文,結構/標點一致 | OK |
| L3480 資料夾不存在，要建立嗎？\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3481 建立資料夾 | 繁中譯文,結構/標點一致 | OK |
| L3492 無法建立資料夾：\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3492 快速存檔 | 繁中譯文,結構/標點一致 | OK |
| L3496 匯出路徑不是資料夾：\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3496 快速存檔 | 繁中譯文,結構/標點一致 | OK |
| L3506 已儲存： | 繁中譯文,結構/標點一致 | OK |
| L3507 無法開啟檔案寫入：\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3507 儲存檔案失敗 | 繁中譯文,結構/標點一致 | OK |
| L3556 處理中無法儲存向量圖，請等目前工作完成或先取消。 | 繁中譯文,結構/標點一致 | OK |
| L3556 處理中無法儲存 | 繁中譯文,結構/標點一致 | OK |
| L3557 目前尚無向量結果。請先依向量化精靈完成向量化。 | 繁中譯文,結構/標點一致 | OK |
| L3557 無法儲存向量圖 | 繁中譯文,結構/標點一致 | OK |
| L3563 無法開啟檔案寫入：\n | 多行標題/說明結構(WizardButton/STATIC) | OK |
| L3563 儲存檔案失敗 | 繁中譯文,結構/標點一致 | OK |
| L3617 設定 %d | 格式字串,譯文寬度推定 | 部分 |
| L3722 確定要刪除已儲存設定「 | 繁中譯文,結構/標點一致 | OK |
| L3722 」嗎？ | 繁中譯文,結構/標點一致 | OK |
| L3723 刪除設定 | 繁中譯文,結構/標點一致 | OK |
| L3742 設定「 | 繁中譯文,結構/標點一致 | OK |
| L3742 」已存在，要覆寫嗎？ | 繁中譯文,結構/標點一致 | OK |
| L3743 覆寫設定 | 繁中譯文,結構/標點一致 | OK |
| L3807 確定 | 繁中譯文,結構/標點一致 | OK |
| L3808 取消 | 繁中譯文,結構/標點一致 | OK |
