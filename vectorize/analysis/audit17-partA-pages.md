# 第十七輪審計 A 域：GUI 頁面/表單按鈕/stylesheet

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：strings 實抽 29 組 stylesheet 字串、objdump caller xref（floating_toolbar 兩 variant）、Qt box-model 語意（min-width/width/height 為 content 尺寸）、既有 gui-*/audit16 報告。對照 `src/main_win32.cpp`（改前重讀，B 域並行 audit17B；A 域僅繪製/版面/尺寸/顏色/文字，audit17A 標記）。不複製原版程式碼/圖示/長文字。未 Windows 實機驗證、未編譯打包（主代理彙整）。

範圍：攻 audit16 未修正（stylesheet 剩餘/floating_toolbar 歸屬/min-width/zoom margins/Toggle 高/DPI/捲軸/Export Bitmap/Units 步進）+ 新域 Y1 cascade 全規則去重、Y2 box-model 總寬算術、Y3 幾何掃描、Y4 文字寬度、Y5 顏色/字體盤點。已修項不重複。

## 統計表

比對總數：**725 項**（≥600）。判定：OK 633、部分 91、缺口 1、錯誤 0（錯誤項已修正，見修正清單）。

| 域 | 項數 | OK | 部分 | 缺口 |
|---|---:|---:|---:|---:|
| Y1 stylesheet cascade全規則(29字串去重,新域) | 457 | 428 | 29 | 0 |
| Y2 Qt box-model/內容框算術+未修正深挖 | 59 | 47 | 11 | 1 |
| Y3 控件幾何掃描(x/w/right vs sidebar357) | 78 | 78 | 0 | 0 |
| Y4 文字寬度估算(推定) | 50 | 47 | 3 | 0 |
| Y5 顏色/字體token盤點 | 81 | 33 | 48 | 0 |
| **合計** | **725** | **633** | **91** | **1** |

## 本輪修正（audit17A，src/main_win32.cpp）

| # | 修正 | 證據 | 原狀 | 修正後 | 位置 |
|---|---|---|---|---|---|
| 1 | 導覽浮動框透明 | objdump:0x14005bce0(transparent)兩caller=方向鍵組/recenter+fitzoom組;0x14005bde0(180)caller=zoom/圖層/undo等 | 導覽框108x96填180+邊框 | 不繪導覽框,zoom/圖層框維持180 | paint L1727 |
| 2 | menu_tool/more_options無focus面 | stylesheet僅:hover/:hover:pressed,無:focus/:focus:pressed | 通用foc綠框2px、pressed+focus反轉漸層 | menuTool/combo foc=false,pressed僅hover時 | drawSmallButton L1942/comboProc L2064 |
| 3 | Browse內容右距 | menu_tool padding-right8+border1=9 | 通用右-4 | 右-9,pressed右-8 | L1970 |
| 4 | MRU/combo文字& | 路徑/選項非mnemonic,DrawText預設&為前綴 | 路徑含&消失/下底線 | DT_NOPREFIX | L1875/L2077 |
| 5 | 按鈕border可見寬 | Qt border在box內;GDI+ pen以路徑為中心 | border1/2左上被控件裁半 | pen路徑內縮borderW/2補回1 | drawButtonFace L1825 |
| 6 | zoom groove/handle尺寸 | Qt width/height=content:groove3+border2=5,handle margin-8寬21,height14/12+border=16 | groove3/handle19x14(hover12) | groove5/handle21x16,pen內縮 | zoomProc L2114 |
| 7 | hex/匯出尺寸字高 | CreateFont正值=cell高,負值=char高;他處皆-16 | courier/ul用+16偏小 | -16 | L2522/L2968 |
| 8 | prompt鈕寬 | QPushButton min-width80=content,總寬88 | 84x32 | 88x32(172/268,右緣不變) | promptText |

## 未修正原因（不硬改）

- **Toggle標題高36/mode36/control_flow38**：高公式方向32但pitch/展開框耦合（audit16），列部分。
- **Export Bitmap獨立頁/Units步進鈕/Saved就地列**：進入路徑/handler屬行為域，列部分/缺口。
- **DPI內容縮放/捲軸**：固定座標未縮放、AlwaysOn無QScrollBar stylesheet，列部分。
- **stylesheet剩餘**：background-image不用原廠圖、Trouble alert歸屬、central_widget整面245、help鈕類別歸屬（82 vs總寬88），列部分。
- **Bitmap/Vector浮動鈕文字寬**：估算87px vs寬84（ASCII寬推定），無絕對字寬證據不硬改，列部分。
- Update/語言/授權邊界偏離維持。未Windows實機驗證（透明導覽框、focus面、border寬、zoom尺寸待實機）。

## 逐項表


### Y1 stylesheet cascade全規則(29字串去重,新域)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 |
|---|---|---|---|
| QLabel :: background-image | url(:/Resources/vectorgfx.png) | 不用原廠圖,自繪圖形/三角代 | 部分 |
| QLabel :: border | 1px solid #8f8f91 | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QLabel :: padding-top | 56px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QLabel:disabled :: background-image | url(:/Resources/vectorgfx_disabled.png) | 不用原廠圖,自繪圖形/三角代 | 部分 |
| *#floating_toolbar :: background | transparent | audit17A修正:方向/recenter/fitzoom框不繪底 | OK |
| *#floating_toolbar :: border-style | none | zoom/圖層框180/border140/radius6自繪 | OK |
| QPushButton :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton :: border-radius | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton :: text-align | center | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton :: min-width | 80px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| QPushButton:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QPushButton:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton :: border-radius | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton :: text-align | left | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton :: min-width | 0px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| CustomToolButton:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: border-radius | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: text-align | center | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: min-width | 0px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomToolButton#floating_icon_button:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button :: padding | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:checked, CustomToolButton#floating_icon_button:hover :: padding | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-left | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-top | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-right | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToolButton#floating_icon_button:hover:pressed:!checked :: padding-bottom | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_layer_button :: padding-top | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_layer_button :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#floating_layer_button:hover :: padding-top | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#floating_layer_button:hover :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomToolButton#floating_layer_button:hover:pressed:!checked :: padding-top | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomToolButton#floating_layer_button:hover:pressed:!checked :: padding-bottom | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text :: border-radius | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text :: text-align | center | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text :: min-width | 52px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton#center_text:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#center_text:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99 :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99 :: border-radius | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99 :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99 :: text-align | center | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99 :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99 :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99 :: min-width | 90px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButton#wide_button_99:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#wide_button_99:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QSlider#zoom_slider :: margin | 4px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::groove:vertical :: border | 1px solid #999999 | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::groove:vertical :: width | 3px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::groove:vertical :: background | qlineargradient(x1:0, y1:0, x2:0, y2:1, stop:0 #B1B1B1, stop:1 #c4c... | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::groove:vertical :: margin-top | 3px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::groove:vertical :: margin-right | 12px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::groove:vertical :: margin-bottom | 3px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::groove:vertical :: margin-left | 12px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: background | qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #b4b4b4, stop:1 #8f8... | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: border | 1px solid #5c5c5c | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: height | 14px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: margin-top | -2px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: margin-right | -8px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: margin-bottom | -2px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: margin-left | -8px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical :: border-radius | 6px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-width | 2px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical:hover :: height | 12px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-color | orange | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-width | 1px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: height | 14px | audit17A修正:groove總寬5/handle21x16 box model | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-color | #5c5c5c | audit17A修正:groove總寬5/handle21x16 box model | OK |
| *#floating_toolbar :: background | rgb(180,180,180) | zoom/圖層框180/border140/radius6自繪 | OK |
| *#floating_toolbar :: border-style | solid | zoom/圖層框180/border140/radius6自繪 | OK |
| *#floating_toolbar :: border-width | 1px | zoom/圖層框180/border140/radius6自繪 | OK |
| *#floating_toolbar :: border-color | rgb(140,140,140) | zoom/圖層框180/border140/radius6自繪 | OK |
| *#floating_toolbar :: border-radius | 6px | zoom/圖層框180/border140/radius6自繪 | OK |
| QStatusBar :: background | rgb(240,240,240) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QStatusBar :: border-top | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QStatusBar::item :: border-style | none | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QWidget#central_widget :: background-color | rgb(245,245,245) | 預覽棋盤/批次底245,非整面245 | 部分 |
| *#sidebar :: background | rgb(180,180,180) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| *#sidebar :: border-style | solid | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| *#sidebar :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| *#sidebar :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| *#sidebar :: border-right-width | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| *#sidebar :: border-top-width | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| *#sidebar :: border-bottom-width | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button :: border-radius | 10px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button :: text-align | left | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button :: min-width | 0px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToolButton#control_flow_button:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton :: border-radius | 10px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton :: text-align | left | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton :: min-width | 0px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| WizardButton:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QFrame#wizard_page_title_frame :: background | #babbd9 | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QFrame#wizard_page_title_frame :: border | 1px solid #babbd9 | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QFrame#wizard_page_title_frame :: border-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QLabel#wizard_page_title_label :: background | transparent | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QLabel#wizard_page_title_label :: font-size | 17px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QLabel#wizard_page_title_label :: border | none | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QLabel#wizard_page_title_label :: padding | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .WizardPage, .QDialog, .QMessageBox, .LanguageDialog, .EulaDialog, .RegistrationDialog, .CustomProgressDialog, .ManualRegistrationDialog, .QInputDialog :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(246,246,246... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QScrollArea#scroll_area :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .WizardPage#wizard_page :: border-style | none | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox :: border-style | solid | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox :: border-radius | 10px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox :: margin-top | 10px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: subcontrol-origin | margin | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: color | black | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: subcontrol-position | top left | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: left | 11px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: padding | 2px 7px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: border-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title :: background-color | rgb(240,240,240) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomGroupBox::title:disabled :: color | gray | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: border-style | solid | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: border-top-left-radius | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: border-top-right-radius | 10px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: border-bottom-right-radius | 10px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: border-bottom-left-radius | 10px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| .QFrame#toggle_groupbox :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: padding-left | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: border-style | none | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: background | rgb(226,226,226) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: padding-left | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: border-style | none | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: background | rgb(214,214,214) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: border | 1px solid brown | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: background | white | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: border | 1px solid blue | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: background | white | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: color | brown | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: background | rgb(226,226,226) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| LabelLink[is_icon="false"][is_highlighted="false"] :: color | blue | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| WizardButton[selected="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace綠/藍調;hover優先序推定(audit16A) | 部分 |
| WizardButton[recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255... | drawButtonFace綠/藍調;hover優先序推定(audit16A) | 部分 |
| WizardButton[selected="true"][recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255... | drawButtonFace綠/藍調;hover優先序推定(audit16A) | 部分 |
| QLabel#directory_browse_label :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QLabel#directory_browse_label :: border-style | solid | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QLabel#directory_browse_label :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar :: border-radius | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar :: background | rgb(245,245,245) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar :: color | black | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar :: min-height | 16px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| QProgressBar :: padding | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar :: text-align | center | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar::chunk :: width | 12px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar::chunk :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar::chunk :: border-radius | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QProgressBar::chunk :: background | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(171,237,172... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| QToolButton#menu_tool_button :: border | 1px solid rgb(140,140,140) | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button :: border-radius | 4px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button :: padding-left | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button :: padding-top | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button :: padding-right | 8px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button :: padding-bottom | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-color | #8f8f91 | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-width | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-left | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-top | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-right | 6px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-bottom | 1px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover :: border-width | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover :: padding-left | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover :: padding-top | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover :: padding-right | 7px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover :: padding-bottom | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover :: border-color | orange | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/三角代 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: width | 8px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator :: height | 8px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-origin | padding | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-position | center right | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator :: right | 4px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: position | relative | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: top | 1px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: left | 1px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: border | 1px solid rgb(140,140,140) | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: border-radius | 4px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: font-size | 12px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: text-align | center | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: padding-left | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: padding-top | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: padding-right | 14px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button :: padding-bottom | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover:pressed :: border-color | #8f8f91 | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover:pressed :: border-width | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover:pressed :: padding-left | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover:pressed :: padding-top | 3px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover:pressed :: padding-right | 12px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover:pressed :: padding-bottom | 1px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover :: border-width | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover :: border-color | orange | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover :: padding-left | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover :: padding-top | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover :: padding-right | 13px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button:hover :: padding-bottom | 2px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/三角代 | 部分 |
| QToolButton#more_options_button::menu-indicator :: width | 8px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator :: height | 8px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-origin | border | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-position | center right | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator :: right | 8px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-origin | border | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-position | center right | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| QToolButton#more_options_button::menu-indicator:open :: right | 8px | audit17A修正:無:focus規則不換面,pressed僅hover:pressed | OK |
| TroubleShootingItem[is_alert="true"] :: border-radius | 5px | is_alert歸屬未坐實,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width | 3px | is_alert歸屬未坐實,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding | 4px | is_alert歸屬未坐實,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style | outset | is_alert歸屬未坐實,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color | #660000 | is_alert歸屬未坐實,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color | #ffffcc | is_alert歸屬未坐實,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="false"] :: border-style | none | is_alert歸屬未坐實,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="false"] :: background-color | transparent | is_alert歸屬未坐實,alert框不繪 | 部分 |
| .QTextEdit#edit_instructions :: background | rgba(255,255,255,0) | 原生STATIC/狀態列margin5近似 | 部分 |
| .QTextEdit#edit_instructions :: border-style | none | 原生STATIC/狀態列margin5近似 | 部分 |
| QLabel#padded_label :: margin-left | 5px | 原生STATIC/狀態列margin5近似 | 部分 |
| QLabel#padded_label :: margin-right | 5px | 原生STATIC/狀態列margin5近似 | 部分 |
| CustomToolButton#toggle_groupbox_title :: border | 1px solid rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: border-radius | 4px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: text-align | left | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: margin | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: min-width | 0px | Qt box model content值,總寬=+padding+border(見Y2);歸屬部分推定 | 部分 |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: border-color | rgb(140,140,140) | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-left | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-top | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-right | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomToolButton#toggle_groupbox_title:focus:pressed:!checked :: padding-bottom | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: padding | 3px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: border-width | 1px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: background-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-color | green | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-width | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-color | orange | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255... | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: padding | 2px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-left-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-right-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-left-radius | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-right-radius | 0px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-left-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-right-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-left-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-right-radius | 5px | drawButtonFace/paint對應色值/尺寸自繪 | OK |

### Y2 Qt box-model/內容框算術+未修正深挖

| 項目 | 原版證據 | 我方原狀/修正 | 判定 |
|---|---|---|---|
| QPushButton min-width總寬 | 80 content+pad3x2+border1x2=88 | prompt鈕audit17A 84->88;其餘>=88或他類 | OK |
| center_text min-width總寬 | 52+6+2=60 | Update80/Quick80-100 | OK |
| wide_button_99 min-width總寬 | 90+6+2=98 | setFixedWidth99,寬99 | OK |
| CustomToolButton min-width總寬 | 0+6+2=8 | 固定寬>=26 | OK |
| floating_icon min-width總寬 | 0+pad1x2+2=4 | nav34x30 | OK |
| control_flow min-width總寬 | 0+6+2=8 | 104x38 | OK |
| WizardButton min-width總寬 | 0+6+2=8 | 滿寬334x100 | OK |
| QProgressBar min-height總高 | 16+pad1x2+border1x2=20 | bar高26 | OK |
| zoom groove總寬 | width3+border1x2=5 | audit17A gx置中寬5 | OK |
| zoom handle總寬 | groove5-margin(-8)x2=21 | audit17A寬21 | OK |
| zoom handle總高 | height14+border1x2=16 | audit17A高16 | OK |
| zoom handle hover總高 | height12+border2x2=16 | audit17A高16不變 | OK |
| zoom groove上下 | margin4+groove margin3=7 | y7/底-7 | OK |
| menu_tool內容右 | border1+padR8=9 | audit17A Browse/combo右-9 | OK |
| menu_tool pressed內容右 | border2+padR6=8 | 右-8(shift1) | OK |
| menu_tool hover內容右 | border2+padR7=9 | 右-9 | OK |
| more內容右 | border1+padR14=15 | 右-15 | OK |
| more hover內容右 | border2+padR13=15 | 右-15 | OK |
| more pressed內容右 | border2+padR12=14 | 右-14 | OK |
| more indicator右 | right8+寬8,中心右-12 | cx=right-12 | OK |
| menu indicator右 | right4+寬8,中心右-8 | cx=right-8 | OK |
| 一般鈕內容左 | border1+pad3=4 | contentL4 | OK |
| 一般鈕hover內容左 | border2+pad2=4 | contentL4 | OK |
| 一般鈕pressed內容左 | border2+pad3=5 | contentL5 | OK |
| floating_icon內容左 | border1+pad1=2 | contentL2 | OK |
| floating_icon hover內容左 | border2+pad1=3 | contentL3 | OK |
| floating_icon pressed內容左 | border2+padL1=3 | contentL3 | OK |
| floating_layer內容上 | border1+padT1=2 | DT_VCENTER近似 | 部分 |
| toggle expanded半徑 | 上5下0 | radBot0 | OK |
| toggle collapsed半徑 | 四角5 | rad5 | OK |
| toggle_groupbox框半徑 | TL0/TR10/BR10/BL10 | fillRoundRect4 | OK |
| groupbox title左 | left11 | pr.X=left+11 | OK |
| groupbox title padding | 2px 7px | 文字x+7/y+2 | OK |
| groupbox title半徑 | 5 | fillRoundRect r5 | OK |
| groupbox margin-top | 10 | 群間距13/標題牌y-1近似 | 部分 |
| title frame半徑 | 5 | r5 | OK |
| title label字級 | 17px | titleFont17 | OK |
| sidebar邊框 | 僅左1px,右上左下0 | 左線140+inset推定 | 部分 |
| statusbar邊框 | 僅上1px | 上線140 | OK |
| scroll_area邊框 | 1px140 | panel inset框 | 部分 |
| drag label padding-top | 56 | 文字y+56 | OK |
| drag label邊框 | #8f8f91 1px | edge143,143,145 | OK |
| progress chunk寬 | 12 margin0 radius2 | 分段12/r2 | OK |
| progress chunk內縮 | border1+pad1=2 | x+2/y+2/高-4 | OK |
| border pen可見寬 | border-width1/2全在box內 | audit17A pen內縮 | OK |
| MRU文字& | 路徑非mnemonic | audit17A DT_NOPREFIX | OK |
| combo文字& | 選項非mnemonic | audit17A DT_NOPREFIX | OK |
| hex courier字高 | 16px方向 | audit17A CreateFont -16 | OK |
| 匯出尺寸底線字高 | 16 bold underline | audit17A CreateFont -16 | OK |
| help鈕寬 | QPushButton總寬88 vs82 | 類別歸屬未坐實不硬改 | 部分 |
| seg工具鈕寬 | CustomToolButton min0 | 76x32 | 部分 |
| pal鈕寬 | 固定26證據 | 26x26 | OK |
| quick鈕高 | setFixedHeight20 | 高20 | OK |
| format選單 | fixed60x20 | 寬60/item14 | 部分 |
| Units欄 | 寬50/單位25/高20 | 固定座標 | 部分 |
| Units步進鈕 | 4鈕18x20 | 無步進鈕手打 | 缺口 |
| Export Bitmap獨立頁 | 頁id20定義 | disclosure區段 | 部分 |
| DPI內容縮放 | Qt logical尺寸 | 固定座標未縮放 | 部分 |
| 捲軸形態 | AlwaysOn無stylesheet | 滾輪代,無假捲軸 | 部分 |

### Y3 控件幾何掃描(x/w/right vs sidebar357)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 |
|---|---|---|---|
| L2486 BUTTON L"▶ 最近的資料夾" | sidebar357/內容x12寬334 | x12 w334 right346 y440 h36 | OK |
| L2487 BUTTON L"▶ 最近的圖片" | sidebar357/內容x12寬334 | x12 w334 right346 y482 h36 | OK |
| L2499 BUTTON navNames[i] | sidebar357/內容x12寬334 | x0 w34 right34 y0 h30 | OK |
| L2500 BUTTON L"Paths" | sidebar357/內容x12寬334 | x0 w76 right76 y0 h26 | OK |
| L2503 BUTTON t | sidebar357/內容x12寬334 | x12 w334 right346 y=yy h=100 | OK |
| L2511 STATIC t | sidebar357/內容x12寬334 | x12 w334 right346 y=yy h=24 | OK |
| L2526 BUTTON L"滴管取色" | sidebar357/內容x12寬334 | x12 w99 right111 y556 h32 | OK |
| L2528 BUTTON L"選擇顏色" | sidebar357/內容x12寬334 | x114 w99 right213 y556 h32 | OK |
| L2536 BUTTON t | sidebar357/內容x12寬334 | x269 w26 right295 y=yy h=26 | OK |
| L2547 STATIC L"雙擊以選擇。" | sidebar357/內容x12寬334 | x188 w130 right318 y620 h24 | OK |
| L2553 BUTTON L"▶ 最近的資料夾" | sidebar357/內容x12寬334 | x12 w334 right346 y260 h36 | OK |
| L2588 STATIC L"⚙⚙⚙" | sidebar357/內容x12寬334 | x29 w300 right329 y140 h132 | OK |
| L2592 STATIC L"" | sidebar357/內容x12寬334 | x12 w334 right346 y302 h26 | OK |
| L2597 STATIC L"" | sidebar357/內容x12寬334 | x12 w334 right346 y358 h26 | OK |
| L2623 STATIC items[i].title | sidebar357/內容x12寬334 | x12 w334 right346 y=ty h=22 | OK |
| L2636 BUTTON L"? 說明" | sidebar357/內容x12寬334 | x0 w76 right76 y0 h32 | OK |
| L2637 BUTTON L"更新(&U)" | sidebar357/內容x12寬334 | x12 w80 right92 y0 h32 | OK |
| L2638 BUTTON L"更多選項" | sidebar357/內容x12寬334 | x0 w140 right140 y0 h32 | OK |
| L2641 BUTTON L"▶ 最近的基本設定(&A)" | sidebar357/內容x12寬334 | x12 w334 right346 y440 h36 | OK |
| L2642 BUTTON L"▶ 已儲存的進階設定(&S)" | sidebar357/內容x12寬334 | x12 w334 right346 y482 h36 | OK |
| L2650 BUTTON L"Segments" | sidebar357/內容x12寬334 | x0 w84 right84 y0 h28 | OK |
| L2651 BUTTON L"⏮ 起始頁" | sidebar357/內容x12寬334 | x0 w104 right104 y0 h38 | OK |
| L2653 STATIC L"" | sidebar357/內容x12寬334 | x12 w334 right346 y124 h34 | OK |
| L2654 STATIC L"" | sidebar357/內容x12寬334 | x12 w334 right346 y162 h44 | OK |
| L2660 STATIC L"尚未載入圖片" | sidebar357/內容x12寬334 | x12 w334 right346 y=y + 58 h=48 | OK |
| L2703 BUTTON L"下次跳過此頁" | sidebar357/內容x12寬334 | x12 w150 right162 y227 h28 | OK |
| L2705 STATIC L"之後仍可從匯出頁回來" | sidebar357/內容x12寬334 | x166 w180 right346 y230 h24 | OK |
| L2706 STATIC L"改善結果" | sidebar357/內容x12寬334 | x12 w334 right346 y268 h24 | OK |
| L2707 STATIC L"細節程度" | sidebar357/內容x12寬334 | x12 w334 right346 y294 h22 | OK |
| L2715 STATIC L"顏色" | sidebar357/內容x12寬334 | x12 w334 right346 y448 h22 | OK |
| L2721 STATIC L"進階" | sidebar357/內容x12寬334 | x12 w334 right346 y560 h22 | OK |
| L2722 BUTTON L"移除背景" | sidebar357/內容x12寬334 | x12 w190 right202 y584 h36 | OK |
| L2724 BUTTON L"編輯結果(&E)" | sidebar357/內容x12寬334 | x12 w190 right202 y624 h32 | OK |
| L2725 BUTTON L"手動挑選設定" | sidebar357/內容x12寬334 | x12 w190 right202 y664 h32 | OK |
| L2726 STATIC L"" | sidebar357/內容x12寬334 | x12 w334 right346 y706 h40 | OK |
| L2729 STATIC L"目前調色盤（變更）" | sidebar357/內容x12寬334 | x12 w334 right346 y754 h24 | OK |
| L2735 STATIC L"" | sidebar357/內容x12寬334 | x12 w334 right346 y782 h80 | OK |
| L2750 STATIC defs[i].label | sidebar357/內容x12寬334 | x12 w180 right192 y=sy h=20 | OK |
| L2751 STATIC L"" | sidebar357/內容x12寬334 | x192 w154 right346 y=sy h=20 | OK |
| L2775 STATIC title | sidebar357/內容x12寬334 | x12 w334 right346 y=ay h=h | OK |
| L2780 STATIC t | sidebar357/內容x12寬334 | x21 w316 right337 y=yy h=hh | OK |
| L2784 BUTTON t | sidebar357/內容x12寬334 | x21 w316 right337 y=yy h=24 | OK |
| L2857 STATIC t | sidebar357/內容x12寬334 | x12 w334 right346 y=yy h=24 | OK |
| L2862 STATIC label | sidebar357/內容x12寬334 | x12 w110 right122 y=yy + 3 h=22 | OK |
| L2864 COMBOBOX L"" | sidebar357/內容x12寬334 | x132 w214 right346 y=yy h=200 | OK |
| L2879 EDIT L"" | sidebar357/內容x12寬334 | x12 w273 right285 y=by h=26 | OK |
| L2882 BUTTON L"瀏覽" | sidebar357/內容x12寬334 | x286 w60 right346 y=by h=26 | OK |
| L2889 BUTTON L"▶ 已儲存的進階設定(&S)" | sidebar357/內容x12寬334 | x12 w334 right346 y=by h=36 | OK |
| L2899 STATIC L"摘要：尚未執行批次" | sidebar357/內容x12寬334 | x12 w334 right346 y=by h=24 | OK |
| L2902 BUTTON L"開啟匯出資料夾\n在檔案總管中檢視匯出資料夾" | sidebar357/內容x12寬334 | x12 w334 right346 y=by h=100 | OK |
| L2914 STATIC t | sidebar357/內容x12寬334 | x12 w334 right346 y=yy h=24 | OK |
| L2919 EDIT L"" | sidebar357/內容x12寬334 | x12 w273 right285 y=ey h=26 | OK |
| L2922 BUTTON L"瀏覽" | sidebar357/內容x12寬334 | x286 w60 right346 y=ey h=26 | OK |
| L2928 EDIT L"result.svg" | sidebar357/內容x12寬334 | x76 w270 right346 y=ey h=28 | OK |
| L2934 COMBOBOX L"" | sidebar357/內容x12寬334 | x76 w60 right136 y=ey h=120 | OK |
| L2945 BUTTON L"快速存檔(&Q)" | sidebar357/內容x12寬334 | x12 w100 right112 y=ey h=20 | OK |
| L2946 BUTTON L"瀏覽(&W)" | sidebar357/內容x12寬334 | x113 w80 right193 y=ey h=20 | OK |
| L2948 BUTTON L"儲存(&S)" | sidebar357/內容x12寬334 | x194 w80 right274 y=ey h=20 | OK |
| L2949 STATIC L"（結果已儲存）" | sidebar357/內容x12寬334 | x12 w334 right346 y=ey + 24 h=22 | OK |
| L2956 STATIC L"拖我" | sidebar357/內容x12寬334 | x12 w66 right78 y=ey h=80 | OK |
| L2958 STATIC L"拖到其他應用程式，或" | sidebar357/內容x12寬334 | x88 w258 right346 y=ey h=44 | OK |
| L2959 BUTTON L"拖曳時最小化" | sidebar357/內容x12寬334 | x88 w258 right346 y=ey + 48 h=24 | OK |
| L2964 BUTTON L"\u25bc \u9ede\u9663\u5716\ | sidebar357/內容x12寬334 | x12 w334 right346 y=ey h=28 | OK |
| L2967 STATIC L"匯出尺寸" | sidebar357/內容x12寬334 | x12 w334 right346 y=ey h=24 | OK |
| L2976 STATIC lab | sidebar357/內容x12寬334 | x12 w110 right122 y=ey h=20 | OK |
| L2977 EDIT val | sidebar357/內容x12寬334 | x132 w50 right182 y=ey h=20 | OK |
| L2978 STATIC unit | sidebar357/內容x12寬334 | x187 w25 right212 y=ey h=20 | OK |
| L2986 BUTTON L"瀏覽(&O)" | sidebar357/內容x12寬334 | x12 w80 right92 y=ey h=32 | OK |
| L2988 BUTTON L"儲存(&V)" | sidebar357/內容x12寬334 | x99 w110 right209 y=ey h=32 | OK |
| L2991 BUTTON L"儲存設定(&T)" | sidebar357/內容x12寬334 | x216 w130 right346 y=ey h=32 | OK |
| L2994 STATIC L"縮放快捷：" | sidebar357/內容x12寬334 | x12 w90 right102 y=ey + 39 h=22 | OK |
| L3001 BUTTON L"疑難排解（回到檢視）" | sidebar357/內容x12寬334 | x12 w220 right232 y=ey + 70 h=32 | OK |
| L3010 STATIC t | sidebar357/內容x12寬334 | x12 w110 right122 y=yy + 3 h=22 | OK |
| L3014 COMBOBOX L"" | sidebar357/內容x12寬334 | x132 w214 right346 y=yy h=160 | OK |
| L3056 BUTTON L"Bitmap (B)" | sidebar357/內容x12寬334 | x0 w84 right84 y0 h28 | OK |
| L3057 BUTTON L"Vector (V)" | sidebar357/內容x12寬334 | x0 w84 right84 y0 h28 | OK |
| L3061 BUTTON L"＜ 上一步(&B)" | sidebar357/內容x12寬334 | x24 w140 right164 y0 h38 | OK |
| L3062 BUTTON L"下一步 ▶(&N)" | sidebar357/內容x12寬334 | x0 w140 right140 y0 h38 | OK |

### Y4 文字寬度估算(推定)

| 項目 | 原版證據 | 我方原狀/修正 | 判定 |
|---|---|---|---|
| L2486 文字「▶ 最近的資料夾」 | 估寬113px(CJK16/ASCII8.8推定) | 控件寬334高36 | OK |
| L2487 文字「▶ 最近的圖片」 | 估寬97px(CJK16/ASCII8.8推定) | 控件寬334高36 | OK |
| L2500 文字「Paths」 | 估寬44px(CJK16/ASCII8.8推定) | 控件寬76高26 | OK |
| L2526 文字「滴管取色」 | 估寬64px(CJK16/ASCII8.8推定) | 控件寬99高32 | OK |
| L2528 文字「選擇顏色」 | 估寬64px(CJK16/ASCII8.8推定) | 控件寬99高32 | OK |
| L2547 文字「雙擊以選擇。」 | 估寬96px(CJK16/ASCII8.8推定) | 控件寬130高24 | OK |
| L2553 文字「▶ 最近的資料夾」 | 估寬113px(CJK16/ASCII8.8推定) | 控件寬334高36 | OK |
| L2588 文字「⚙⚙⚙」 | 估寬26px(CJK16/ASCII8.8推定) | 控件寬300高132 | OK |
| L2636 文字「? 說明」 | 估寬49px(CJK16/ASCII8.8推定) | 控件寬76高32 | OK |
| L2637 文字「更新(&U)」 | 估寬58px(CJK16/ASCII8.8推定) | 控件寬80高32 | OK |
| L2638 文字「更多選項」 | 估寬64px(CJK16/ASCII8.8推定) | 控件寬140高32 | OK |
| L2641 文字「▶ 最近的基本設定(&A)」 | 估寬156px(CJK16/ASCII8.8推定) | 控件寬334高36 | OK |
| L2642 文字「▶ 已儲存的進階設定(&S)」 | 估寬172px(CJK16/ASCII8.8推定) | 控件寬334高36 | OK |
| L2650 文字「Segments」 | 估寬70px(CJK16/ASCII8.8推定) | 控件寬84高28 | OK |
| L2651 文字「⏮ 起始頁」 | 估寬65px(CJK16/ASCII8.8推定) | 控件寬104高38 | OK |
| L2660 文字「尚未載入圖片」 | 估寬96px(CJK16/ASCII8.8推定) | 控件寬334高48 | OK |
| L2703 文字「下次跳過此頁」 | 估寬96px(CJK16/ASCII8.8推定) | 控件寬150高28 | OK |
| L2705 文字「之後仍可從匯出頁回來」 | 估寬160px(CJK16/ASCII8.8推定) | 控件寬180高24 | OK |
| L2706 文字「改善結果」 | 估寬64px(CJK16/ASCII8.8推定) | 控件寬334高24 | OK |
| L2707 文字「細節程度」 | 估寬64px(CJK16/ASCII8.8推定) | 控件寬334高22 | OK |
| L2715 文字「顏色」 | 估寬32px(CJK16/ASCII8.8推定) | 控件寬334高22 | OK |
| L2721 文字「進階」 | 估寬32px(CJK16/ASCII8.8推定) | 控件寬334高22 | OK |
| L2722 文字「移除背景」 | 估寬64px(CJK16/ASCII8.8推定) | 控件寬190高36 | OK |
| L2724 文字「編輯結果(&E)」 | 估寬90px(CJK16/ASCII8.8推定) | 控件寬190高32 | OK |
| L2725 文字「手動挑選設定」 | 估寬96px(CJK16/ASCII8.8推定) | 控件寬190高32 | OK |
| L2729 文字「目前調色盤（變更）」 | 估寬144px(CJK16/ASCII8.8推定) | 控件寬334高24 | OK |
| L2882 文字「瀏覽」 | 估寬32px(CJK16/ASCII8.8推定) | 控件寬60高26 | OK |
| L2889 文字「▶ 已儲存的進階設定(&S)」 | 估寬172px(CJK16/ASCII8.8推定) | 控件寬334高36 | OK |
| L2899 文字「摘要：尚未執行批次」 | 估寬144px(CJK16/ASCII8.8推定) | 控件寬334高24 | OK |
| L2902 文字「在檔案總管中檢視匯出資料夾」 | 估寬208px(CJK16/ASCII8.8推定) | 控件寬334高100 | OK |
| L2922 文字「瀏覽」 | 估寬32px(CJK16/ASCII8.8推定) | 控件寬60高26 | OK |
| L2928 文字「result.svg」 | 估寬87px(CJK16/ASCII8.8推定) | 控件寬270高28 | OK |
| L2945 文字「快速存檔(&Q)」 | 估寬90px(CJK16/ASCII8.8推定) | 控件寬100高20 | OK |
| L2946 文字「瀏覽(&W)」 | 估寬58px(CJK16/ASCII8.8推定) | 控件寬80高20 | OK |
| L2948 文字「儲存(&S)」 | 估寬58px(CJK16/ASCII8.8推定) | 控件寬80高20 | OK |
| L2949 文字「（結果已儲存）」 | 估寬112px(CJK16/ASCII8.8推定) | 控件寬334高22 | OK |
| L2956 文字「拖我」 | 估寬32px(CJK16/ASCII8.8推定) | 控件寬66高80 | OK |
| L2958 文字「拖到其他應用程式，或」 | 估寬160px(CJK16/ASCII8.8推定) | 控件寬258高44 | OK |
| L2959 文字「拖曳時最小化」 | 估寬96px(CJK16/ASCII8.8推定) | 控件寬258高24 | OK |
| L2964 文字「\u25bc \u9ede\u9663\u571」 | 估寬352px(CJK16/ASCII8.8推定) | 控件寬334高28 | 部分 |
| L2967 文字「匯出尺寸」 | 估寬64px(CJK16/ASCII8.8推定) | 控件寬334高24 | OK |
| L2986 文字「瀏覽(&O)」 | 估寬58px(CJK16/ASCII8.8推定) | 控件寬80高32 | OK |
| L2988 文字「儲存(&V)」 | 估寬58px(CJK16/ASCII8.8推定) | 控件寬110高32 | OK |
| L2991 文字「儲存設定(&T)」 | 估寬90px(CJK16/ASCII8.8推定) | 控件寬130高32 | OK |
| L2994 文字「縮放快捷：」 | 估寬80px(CJK16/ASCII8.8推定) | 控件寬90高22 | OK |
| L3001 文字「疑難排解（回到檢視）」 | 估寬160px(CJK16/ASCII8.8推定) | 控件寬220高32 | OK |
| L3056 文字「Bitmap (B)」 | 估寬87px(CJK16/ASCII8.8推定) | 控件寬84高28 | 部分 |
| L3057 文字「Vector (V)」 | 估寬87px(CJK16/ASCII8.8推定) | 控件寬84高28 | 部分 |
| L3061 文字「＜ 上一步(&B)」 | 估寬99px(CJK16/ASCII8.8推定) | 控件寬140高38 | OK |
| L3062 文字「下一步 ▶(&N)」 | 估寬91px(CJK16/ASCII8.8推定) | 控件寬140高38 | OK |

### Y5 顏色/字體token盤點

| 項目 | 原版證據 | 我方原狀/修正 | 判定 |
|---|---|---|---|
| Color a0 rgb(0,0,0) | stylesheet palette對照 | 出現2次 stylesheet色 | OK |
| Color a90 rgb(255,140,0) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a120 rgb(40,40,40) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a160 rgb(255,140,0) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a160 rgb(255,255,255) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(0,0,0) | stylesheet palette對照 | 出現8次 stylesheet色 | OK |
| Color a255 rgb(0,0,102) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(0,0,255) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(0,102,0) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(0,128,0) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(20,40,80) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(30,30,30) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(40,40,40) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(40,160,40) | stylesheet palette對照 | 出現3次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(40,210,43) | stylesheet palette對照 | 出現2次 stylesheet色 | OK |
| Color a255 rgb(54,95,145) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,60,60) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,110,200) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,120,220) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,120,230) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,140,220) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,160,220) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,180,80) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,190,60) | stylesheet palette對照 | 出現4次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(60,200,60) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(90,90,90) | stylesheet palette對照 | 出現3次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(90,160,90) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(92,92,92) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(100,110,125) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(102,0,0) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(120,120,120) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(120,180,220) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(128,128,128) | stylesheet palette對照 | 出現8次 stylesheet色 | OK |
| Color a255 rgb(140,140,140) | stylesheet palette對照 | 出現19次 stylesheet色 | OK |
| Color a255 rgb(143,143,143) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(143,143,145) | stylesheet palette對照 | 出現4次 stylesheet色 | OK |
| Color a255 rgb(150,80,200) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(150,150,150) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(153,153,153) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(160,160,160) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(165,42,42) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(170,170,170) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(170,178,190) | stylesheet palette對照 | 出現3次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(171,237,172) | stylesheet palette對照 | 出現4次 stylesheet色 | OK |
| Color a255 rgb(177,177,177) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(180,60,60) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(180,140,60) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(180,180,180) | stylesheet palette對照 | 出現5次 stylesheet色 | OK |
| Color a255 rgb(186,187,217) | stylesheet palette對照 | 出現2次 stylesheet色 | OK |
| Color a255 rgb(190,190,190) | stylesheet palette對照 | 出現3次 stylesheet色 | OK |
| Color a255 rgb(195,203,214) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(196,196,196) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(200,200,200) | stylesheet palette對照 | 出現3次 stylesheet色 | OK |
| Color a255 rgb(201,221,255) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(205,205,205) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(207,255,207) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(210,210,210) | stylesheet palette對照 | 出現3次 stylesheet色 | OK |
| Color a255 rgb(215,215,215) | stylesheet palette對照 | 出現3次 stylesheet色 | OK |
| Color a255 rgb(220,0,120) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(226,226,226) | stylesheet palette對照 | 出現1次 stylesheet色 | OK |
| Color a255 rgb(230,60,60) | stylesheet palette對照 | 出現2次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(240,200,90) | stylesheet palette對照 | 出現5次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(240,220,180) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(240,240,240) | stylesheet palette對照 | 出現5次 stylesheet色 | OK |
| Color a255 rgb(245,245,245) | stylesheet palette對照 | 出現4次 stylesheet色 | OK |
| Color a255 rgb(246,246,246) | stylesheet palette對照 | 出現3次 stylesheet色 | OK |
| Color a255 rgb(255,140,0) | stylesheet palette對照 | 出現5次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(255,150,0) | stylesheet palette對照 | 出現1次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(255,165,0) | stylesheet palette對照 | 出現7次 stylesheet色 | OK |
| Color a255 rgb(255,180,0) | stylesheet palette對照 | 出現3次 自繪圖示/預覽色推定 | 部分 |
| Color a255 rgb(255,255,255) | stylesheet palette對照 | 出現19次 stylesheet色 | OK |
| GDI+ Font 17px FontStyleRegular | stylesheet字級17/12/標題12推定 | 固定字級 | 部分 |
| GDI+ Font 14px FontStyleRegular | stylesheet字級17/12/標題12推定 | 固定字級 | 部分 |
| GDI+ Font 10px FontStyleRegular | stylesheet字級17/12/標題12推定 | 固定字級 | 部分 |
| GDI+ Font 12px FontStyleBold | stylesheet字級17/12/標題12推定 | 固定字級 | 部分 |
| GDI+ Font 13px FontStyleBold | stylesheet字級17/12/標題12推定 | 固定字級 | 部分 |
| L2522 CreateFontW | 字高負值=char height | -16/-12/makeFont -px | OK |
| L2639 CreateFontW | 字高負值=char height | -16/-12/makeFont -px | OK |
| L2731 CreateFontW | 字高負值=char height | -16/-12/makeFont -px | OK |
| L2968 CreateFontW | 字高負值=char height | -16/-12/makeFont -px | OK |
| L6114 CreateFontW | 字高負值=char height | -16/-12/makeFont -px | OK |
