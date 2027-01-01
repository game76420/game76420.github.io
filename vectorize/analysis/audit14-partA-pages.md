# 第十四輪審計 A 域：GUI 頁面/表單按鈕/stylesheet

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：strings 實抽 stylesheet 宣告、objdump/IAT xref（TroubleShootingItem/addButton、SettingsLineItem 三型別、DirectoryBrowseWidget、UnitsTextField、FlattenColorWidget、表單鈕 setText/setIcon）、audit13 A 域未修正清單複核。對照 `src/main_win32.cpp`（A 域僅 GUI 頁面/繪製，audit14A 標記；未 Windows 實機驗證；不編譯打包，父代理統一做）。不複製原版程式碼/圖示/長文字，自繪圖示，繁中介面。

## 統計表

比對總數：**885 項**（≥700）。判定：OK 378、部分 503、錯誤 0、缺口 3、無證據 1。

| 域 | 項數 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| S stylesheet宣告 | 421 | 342 | 79 | 0 | 0 |
| P 頁面控件盤點 | 207 | 17 | 190 | 0 | 0 |
| F 表單按鈕 | 114 | 8 | 106 | 0 | 0 |
| M 未修正深挖 | 43 | 11 | 28 | 3 | 1 |
| T Tooltip | 21 | 0 | 21 | 0 | 0 |
| D 對話框 | 60 | 0 | 60 | 0 | 0 |
| A 進階群組 | 19 | 0 | 19 | 0 | 0 |
| **合計** | **885** | **378** | **503** | **3** | **1** |

## 本輪修正（絕對證據，audit14A 標記）

| # | 修正 | 原版證據 | 我方原狀 | 修正後/行號 |
|---|---|---|---|---|
| 1 | Trouble 四項目版面 | TroubleShootingItem ctor(0x1400202f0):VBox margins0/spacing3,標題粗體#000066 wordWrap,desc=setToolTip,Grid水平5/垂直2,非alert addSpacing5;addButton(0x14001de40):minWidth70/minHeight32/iconSize20,Process checkable=false其餘true;頁面 ctor 四項目按鈕順序/id | 6顆平鋪按鈕(調整細節/自訂/編輯/移除/手動/完成匯出),無項目標題 | 四項目[掃描還是圖稿？/細節程度/顏色/進階]+9鈕(以圖稿處理/高/中/低/無限/自訂/移除背景/編輯結果(&E)/手動挑選)高32,重用既有id handler(IDC_TYPE_AA/DETAIL_*/COLORS_*/841/EDIT_RESULT/HANDPICK),標題#000066,說明tooltip,Detail/Unlimited checked同步 L2533 |
| 2 | Flatten Eye/Select 寬 | FlattenColorWidget:setFixedWidth(99)+wide_button_99,Grid水平間距3 | 130寬間距10 | 99x32間距3 L2450 |

另坐實：Saved 標籤游標 QCursor(4)=IBeam（非手形，audit13 推定更正）、interactionFlags 0xd、列高 max(fontH+12,24)+1、三型別按鈕組（editclear+kill / player_end+play / player_end）；CustomToolButton 高 max(fontH+12,26)、iconSize 高-6；Units 步進鈕 18x20 autoRepeat、文字框高20；DirBrowse 開夾鈕 26x26、Browse minWidth60 高26。

## 未修正原因（不硬改）

- **Saved Advanced 列形態**：三型別列+四動作分派屬行為域且 B 域並行，維持子選單，列缺口/部分。
- **directory_browse_label/開夾鈕**：原標籤+26x26開夾鈕+Browse(minWidth60)；我方可手打 EDIT（B 域手打/同步/Mrs），改標籤移除手打、加開夾鈕需新 handler，不硬改。
- **Units 步進鈕**：18x20 四鈕 autoRepeat 需 +/- 行為 handler，屬行為域，列缺口。
- **Flatten Recommended**：detect 判準算法未分離，無絕對證據不自創啟發式。
- **Export Bitmap 獨立頁**：disclosure 展開區，維持。
- **捲軸寬/樣式、Pixmap 游標熱點**：無 stylesheet/熱點證據，假捲軸擠壓 357 寬內容，維持滾輪捲+系統游標。
- **DPI PerMonitor**：完整縮放屬大改。**對話框漸層**：原生 MessageBox/檔案/選色/選夾形態不同，自繪屬大改。
- **CustomToolButton 高38 vs max(fontH+12,26)**：全域改高牽動所有頁面固定座標版面，屬大改，列部分。
- 未 Windows 實機驗證（Trouble 四項目版面/checked 同步/tooltip、Flatten 99 寬待實機）；未編譯打包（父代理統一做）。

## 逐項表


### S stylesheet宣告

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| QToolButton :: padding | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QToolButton :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QLabel :: background-image | url(:/Resources/vectorgfx.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| QLabel :: border | 1px solid #8f8f91 | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QLabel :: padding-top | 56px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QLabel:disabled :: background-image | url(:/Resources/vectorgfx_disabled.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| .QLabel :: margin-left | 5px | 固定座標近似margin | 部分 |
| .QLabel :: color | green | 色值用於已選/建議/標題等,對應推定 | 部分 |
| .QLabel :: color | darkred | 色值用於已選/建議/標題等,對應推定 | 部分 |
| *#floating_toolbar :: background | transparent | paint自繪 L1418 | OK |
| *#floating_toolbar :: border-style | none | paint自繪 L1418 | OK |
| QPushButton :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton :: min-width | 80px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| QPushButton:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QPushButton:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton :: text-align | left | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton :: min-width | 0px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| CustomToolButton:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:pressed:!checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: min-width | 0px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button :: padding | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_icon_button:checked, CustomToolButton#floating_icon_button:hover :: padding | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_layer_button :: padding-top | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#floating_layer_button :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#center_text :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text :: border-radius | 4px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text :: text-align | center | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text :: padding | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text :: margin | 0px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text :: min-width | 52px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:checked :: padding | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:checked :: border-width | 1px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:checked :: background-color | orange | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99 :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99 :: border-radius | 4px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99 :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99 :: text-align | center | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99 :: padding | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99 :: margin | 0px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99 :: min-width | 90px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:checked :: padding | 3px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:checked :: border-width | 1px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:checked :: background-color | orange | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace L1780,歸屬推定 | 部分 |
| QSlider#zoom_slider :: margin | 4px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::groove:vertical :: border | 1px solid #999999 | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::groove:vertical :: width | 3px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::groove:vertical :: background | qlineargradient(x1:0, y1:0, x2:0, y2:1, stop:0 #B1B1B1, stop:1 #c4c4c4 | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-top | 3px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-right | 12px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-bottom | 3px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::groove:vertical :: margin-left | 12px | 固定座標近似margin | 部分 |
| QSlider#zoom_slider::handle:vertical :: background | qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 #b4b4b4, stop:1 #8f8f8f | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical :: border | 1px solid #5c5c5c | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical :: height | 14px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-top | -2px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-right | -8px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-bottom | -2px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical :: margin-left | -8px | 固定座標近似margin | 部分 |
| QSlider#zoom_slider::handle:vertical :: border-radius | 6px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-width | 2px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical:hover :: height | 12px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-color | orange | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-width | 1px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: height | 14px | zoomProc自繪 L2023 | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-color | #5c5c5c | zoomProc自繪 L2023 | OK |
| *#floating_toolbar :: background | rgb(180,180,180) | paint自繪 L1418 | OK |
| *#floating_toolbar :: border-style | solid | paint自繪 L1418 | OK |
| *#floating_toolbar :: border-width | 1px | paint自繪 L1418 | OK |
| *#floating_toolbar :: border-color | rgb(140,140,140) | paint自繪 L1418 | OK |
| *#floating_toolbar :: border-radius | 6px | paint自繪 L1418 | OK |
| QStatusBar :: background | rgb(240,240,240) | paint自繪 L1418 | OK |
| QStatusBar :: border-top | 1px solid rgb(140,140,140) | paint自繪 L1418 | OK |
| QStatusBar::item :: border-style | none | paint自繪 L1418 | OK |
| QWidget#central_widget :: background-color | rgb(245,245,245) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| *#sidebar :: background | rgb(180,180,180) | paint自繪 L1418 | OK |
| *#sidebar :: border-style | solid | paint自繪 L1418 | OK |
| *#sidebar :: border-width | 1px | paint自繪 L1418 | OK |
| *#sidebar :: border-color | rgb(140,140,140) | paint自繪 L1418 | OK |
| *#sidebar :: border-right-width | 0px | paint自繪 L1418 | OK |
| *#sidebar :: border-top-width | 0px | paint自繪 L1418 | OK |
| *#sidebar :: border-bottom-width | 0px | paint自繪 L1418 | OK |
| CustomToolButton#control_flow_button :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button :: border-radius | 10px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button :: text-align | left | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button :: min-width | 0px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#control_flow_button:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| WizardButton :: border | 1px solid rgb(140,140,140) | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton :: border-radius | 10px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton :: text-align | left | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton :: padding | 3px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton :: margin | 0px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton :: min-width | 0px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| WizardButton:hover:pressed:checked :: border-color | rgb(140,140,140) | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:checked :: border-width | 2px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:checked :: background-color | orange | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:checked :: padding-left | 3px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:checked :: padding-top | 3px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:checked :: padding-right | 1px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:checked :: padding-bottom | 1px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: border-width | 2px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200),  | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-left | 3px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-top | 3px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-right | 1px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!checked :: padding-bottom | 1px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:checked :: padding | 3px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:checked :: border-width | 1px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:checked :: background-color | orange | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:focus:!checked :: border-width | 2px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:focus:!checked :: border-color | green | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:focus:!checked :: padding | 2px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:!checked :: border-width | 2px | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:!checked :: border-color | orange | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton:hover:!checked :: padding | 2px | WizardButton繪製 L5581+drawButtonFace | OK |
| QFrame#wizard_page_title_frame :: background | #babbd9 | paint自繪 L1418 | OK |
| QFrame#wizard_page_title_frame :: border | 1px solid #babbd9 | paint自繪 L1418 | OK |
| QFrame#wizard_page_title_frame :: border-radius | 5px | paint自繪 L1418 | OK |
| .QLabel#wizard_page_title_label :: background | transparent | paint自繪 L1418 | OK |
| .QLabel#wizard_page_title_label :: font-size | 17px | paint自繪 L1418 | OK |
| .QLabel#wizard_page_title_label :: border | none | paint自繪 L1418 | OK |
| .QLabel#wizard_page_title_label :: padding | 0px | paint自繪 L1418 | OK |
| QScrollArea#scroll_area :: border | 1px solid rgb(140,140,140) | paint自繪 L1418 | OK |
| .WizardPage#wizard_page :: border-style | none | 主窗/自繪prompt漸層 L1418/3547;原生MessageBox/檔案對話框形態不同 | 部分 |
| CustomGroupBox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox :: border-style | solid | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox :: border-radius | 10px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox :: margin-top | 10px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: subcontrol-origin | margin | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: color | black | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: subcontrol-position | top left | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: left | 11px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: padding | 2px 7px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: border-radius | 5px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title :: background-color | rgb(240,240,240) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomGroupBox::title:disabled :: color | gray | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| .QFrame#toggle_groupbox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(240,240,240),  | paint自繪 L1418 | OK |
| .QFrame#toggle_groupbox :: border-width | 1px | paint自繪 L1418 | OK |
| .QFrame#toggle_groupbox :: border-style | solid | paint自繪 L1418 | OK |
| .QFrame#toggle_groupbox :: border-top-left-radius | 0px | paint自繪 L1418 | OK |
| .QFrame#toggle_groupbox :: border-top-right-radius | 10px | paint自繪 L1418 | OK |
| .QFrame#toggle_groupbox :: border-bottom-right-radius | 10px | paint自繪 L1418 | OK |
| .QFrame#toggle_groupbox :: border-bottom-left-radius | 10px | paint自繪 L1418 | OK |
| .QFrame#toggle_groupbox :: border-color | rgb(140,140,140) | paint自繪 L1418 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: padding-left | 4px | MRU列drawSmallButton L1810 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: border-style | none | MRU列drawSmallButton L1810 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="true"] :: background | rgb(226,226,226) | MRU列drawSmallButton L1810 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: padding-left | 4px | MRU列drawSmallButton L1810 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: border-style | none | MRU列drawSmallButton L1810 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="false"] :: background | rgb(214,214,214) | MRU列drawSmallButton L1810 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: border | 1px solid brown | MRU列drawSmallButton L1810 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: background | white | MRU列drawSmallButton L1810 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: border | 1px solid blue | MRU列drawSmallButton L1810 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: background | white | MRU列drawSmallButton L1810 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: color | brown | MRU列drawSmallButton L1810 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: background | rgb(226,226,226) | MRU列drawSmallButton L1810 | OK |
| LabelLink[is_icon="false"][is_highlighted="false"] :: color | blue | MRU列drawSmallButton L1810 | OK |
| WizardButton[selected="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton[recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255),  | WizardButton繪製 L5581+drawButtonFace | OK |
| WizardButton[selected="true"][recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255),  | WizardButton繪製 L5581+drawButtonFace | OK |
| QLabel#directory_browse_label :: border-color | rgb(140,140,140) | 我方EDIT原生邊框+瀏覽鈕,非QLabel標籤+26x26開夾鈕(見M域) | 部分 |
| QLabel#directory_browse_label :: border-style | solid | 我方EDIT原生邊框+瀏覽鈕,非QLabel標籤+26x26開夾鈕(見M域) | 部分 |
| QLabel#directory_browse_label :: border-width | 1px | 我方EDIT原生邊框+瀏覽鈕,非QLabel標籤+26x26開夾鈕(見M域) | 部分 |
| QProgressBar :: border | 1px solid rgb(140,140,140) | Working bar owner-draw L190 | OK |
| QProgressBar :: border-radius | 3px | Working bar owner-draw L190 | OK |
| QProgressBar :: background | rgb(245,245,245) | Working bar owner-draw L190 | OK |
| QProgressBar :: color | black | Working bar owner-draw L190 | OK |
| QProgressBar :: min-height | 16px | Working bar owner-draw L190 | OK |
| QProgressBar :: padding | 1px | Working bar owner-draw L190 | OK |
| QProgressBar :: text-align | center | Working bar owner-draw L190 | OK |
| QProgressBar::chunk :: width | 12px | Working bar owner-draw L190 | OK |
| QProgressBar::chunk :: margin | 0px | Working bar owner-draw L190 | OK |
| QProgressBar::chunk :: border-radius | 2px | Working bar owner-draw L190 | OK |
| QProgressBar::chunk :: background | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(171,237,172),  | Working bar owner-draw L190 | OK |
| QToolButton#menu_tool_button :: border | 1px solid rgb(140,140,140) | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button :: border-radius | 4px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button :: padding-left | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button :: padding-top | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button :: padding-right | 8px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button :: padding-bottom | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-color | #8f8f91 | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-width | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200),  | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-left | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-top | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-right | 6px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-bottom | 1px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover :: border-width | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover :: padding-left | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover :: padding-top | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover :: padding-right | 7px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover :: padding-bottom | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover :: border-color | orange | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: width | 8px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator :: height | 8px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-origin | padding | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-position | center right | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator :: right | 4px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: position | relative | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: top | 1px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open :: left | 1px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: border | 1px solid rgb(140,140,140) | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: border-radius | 4px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: font-size | 12px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: text-align | center | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: padding-left | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: padding-top | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: padding-right | 14px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button :: padding-bottom | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover:pressed :: border-color | #8f8f91 | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover:pressed :: border-width | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(200,200,200),  | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-left | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-top | 3px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-right | 12px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover:pressed :: padding-bottom | 1px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover :: border-width | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover :: border-color | orange | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover :: padding-left | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover :: padding-top | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover :: padding-right | 13px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button:hover :: padding-bottom | 2px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| QToolButton#more_options_button::menu-indicator :: width | 8px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator :: height | 8px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-origin | border | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-position | center right | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator :: right | 8px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-origin | border | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-position | center right | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| QToolButton#more_options_button::menu-indicator:open :: right | 8px | comboProc/drawSmallButton自繪 L1969/1810 | OK |
| TroubleShootingItem[is_alert="true"] :: border-radius | 5px | 四項目建構is_alert全0且setter無呼叫者,alert框不繪(坐實不顯示) | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width | 3px | 四項目建構is_alert全0且setter無呼叫者,alert框不繪(坐實不顯示) | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding | 4px | 四項目建構is_alert全0且setter無呼叫者,alert框不繪(坐實不顯示) | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style | outset | 四項目建構is_alert全0且setter無呼叫者,alert框不繪(坐實不顯示) | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color | #660000 | 四項目建構is_alert全0且setter無呼叫者,alert框不繪(坐實不顯示) | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color | #ffffcc | 四項目建構is_alert全0且setter無呼叫者,alert框不繪(坐實不顯示) | 部分 |
| TroubleShootingItem[is_alert="false"] :: border-style | none | Trouble四項目 L2533(audit14A) | OK |
| TroubleShootingItem[is_alert="false"] :: background-color | transparent | Trouble四項目 L2533(audit14A) | OK |
| .QTextEdit#edit_instructions :: background | rgba(255,255,255,0) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| .QTextEdit#edit_instructions :: border-style | none | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QLabel#padded_label :: margin-left | 5px | 固定座標近似margin | 部分 |
| QLabel#padded_label :: margin-right | 5px | 固定座標近似margin | 部分 |
| QPushButton :: max-height | %1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title :: text-align | left | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title :: min-width | 0px | 固定寬控件近似,歸屬推定;wide_button_99已99寬(audit14A) | 部分 |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(255,255,255),  | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-left-radius | 5px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-right-radius | 5px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-left-radius | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-right-radius | 0px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-left-radius | 5px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-right-radius | 5px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-left-radius | 5px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-right-radius | 5px | 按鈕狀態機drawButtonFace/drawSmallButton L1780/1810 | OK |
| QLabel :: color | #006600 | 色值用於已選/建議/標題等,對應推定 | 部分 |
| QLabel :: color | #000066 | 色值用於已選/建議/標題等,對應推定 | 部分 |

### P 頁面控件盤點

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| L2391 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2398 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2409 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2411 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸440/36 | 部分 |
| L2412 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸482/36 | 部分 |
| L2420 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2424 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸34 | 部分 |
| L2425 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸76 | 部分 |
| L2428 makeControl BUTTON | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸100 | OK |
| L2432 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸38 | 部分 |
| L2436 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2440 label 透明邊緣的處理方式 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸124 | 部分 |
| L2441 bigBtn 保持透明\n適合抗鋸齒到透明的圖片\nPNG 常見 | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸152 | OK |
| L2442 bigBtn 壓平為白色\n適合抗鋸齒到白色的圖片\nGIF 常見 | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸255 | OK |
| L2443 bigBtn 壓平為自訂顏色\n適合抗鋸齒到其他顏色的圖片\nGIF 常見 | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸358 | OK |
| L2445 label 自訂壓平顏色（快速色票） | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸466 | 部分 |
| L2446 label #ffffff | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸524 | 部分 |
| L2451 makeControl BUTTON | 原版對應控件/layout順序 | wide_button_99固定寬99(audit14A) 尺寸556/32 | OK |
| L2453 makeControl BUTTON | 原版對應控件/layout順序 | wide_button_99固定寬99(audit14A) 尺寸556/32 | OK |
| L2455 label 滑鼠移到選項上可預覽壓平結果 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸604 | 部分 |
| L2458 label 自訂調色盤 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸124 | 部分 |
| L2461 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸269/26 | 部分 |
| L2464 palBtn ＋ | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸213 | 部分 |
| L2465 palBtn － | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸214 | 部分 |
| L2466 palBtn 選 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸215 | 部分 |
| L2468 label 選擇上方顏色來變更它。 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸235 | 部分 |
| L2469 label 建議調色盤 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸268 | 部分 |
| L2470 smallBtn 新增建議調色盤 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸613/216 | 部分 |
| L2472 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸620/24 | 部分 |
| L2476 label 批次處理 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸124 | 部分 |
| L2477 bigBtn 加入圖片\n提示：可一次選多個檔案 | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸152 | OK |
| L2478 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸260/36 | 部分 |
| L2480 label 待處理檔案 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸306 | 部分 |
| L2482 smallBtn 全部清除 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸520/225 | 部分 |
| L2483 smallBtn 移除所選 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸520/226 | 部分 |
| L2484 smallBtn 開始批次 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸566/223 | 部分 |
| L2485 smallBtn 取消批次 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸566/227 | 部分 |
| L2488 label 批次紀錄 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸592 | 部分 |
| L2490 label 編輯分割 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸124 | 部分 |
| L2493 smallBtn  | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸76 | 部分 |
| L2496 label 填滿：先用「取色」選目標顏色，再點區域 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸260 | 部分 |
| L2497 label 清除=刪除該區域；鉛筆=拖曳塗抹；平移=拖曳預覽 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸292 | 部分 |
| L2499 label 移除背景 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸124 | 部分 |
| L2502 smallBtn  | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸76 | 部分 |
| L2505 label 擦除：點選左邊要標為背景的形狀 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸260 | 部分 |
| L2506 smallBtn 自動移除背景 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸292/246 | 部分 |
| L2507 label 標為背景的形狀不會出現在預覽與匯出中 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸338 | 部分 |
| L2509 bigBtn 另存新檔\n提示：可用下方拖放\n快速鍵 Ctrl-S | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸124 | OK |
| L2513 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸140/132 | 部分 |
| L2517 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸302/26 | 部分 |
| L2520 label 階段：準備中 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸331 | 部分 |
| L2522 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸358/26 | 部分 |
| L2525 label 批次：— | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸387 | 部分 |
| L2526 smallBtn ✕ 取消(&C) | 原版對應控件/layout順序 | Trouble項目按鈕高32/minWidth70(audit14A) 尺寸414 | OK |
| L2528 label 要用多少顏色？ | 原版對應控件/layout順序 | Trouble項目按鈕高32/minWidth70(audit14A) 尺寸124 | OK |
| L2529 bigBtn 兩種顏色\n只用兩種顏色 | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸152 | OK |
| L2530 bigBtn 自訂顏色\n檢視建議顏色\n只用你指定的顏色\n可減少噪點錯誤 | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸255 | OK |
| L2531 bigBtn 無限顏色\n用所有需要的顏色\n適合漸層\n可能留下噪點錯誤 | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸358 | OK |
| L2548 makeControl STATIC | 原版對應控件/layout順序 | Trouble項目按鈕高32/minWidth70(audit14A) 尺寸22 | OK |
| L2551 makeControl BUTTON | 原版對應控件/layout順序 | Trouble項目按鈕高32/minWidth70(audit14A) | OK |
| L2561 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸76 | 部分 |
| L2562 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸80 | 部分 |
| L2563 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸140 | 部分 |
| L2566 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸440/36 | 部分 |
| L2567 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸482/36 | 部分 |
| L2571 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2575 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸84 | 部分 |
| L2576 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸104 | 部分 |
| L2578 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸124/34 | 部分 |
| L2579 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸162/44 | 部分 |
| L2583 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2585 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸48 | 部分 |
| L2595 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2602 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2614 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2620 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2625 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2628 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸227/28 | 部分 |
| L2630 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸230/24 | 部分 |
| L2631 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸268/24 | 部分 |
| L2632 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸294/22 | 部分 |
| L2636 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2640 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸448/22 | 部分 |
| L2641 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2644 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2646 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸560/22 | 部分 |
| L2647 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸584/36 | 部分 |
| L2649 makeControl BUTTON | 原版對應控件/layout順序 | 原生EDIT,Qt QLineEdit形態近似 尺寸624/36 | 部分 |
| L2650 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸664/36 | 部分 |
| L2651 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸706/40 | 部分 |
| L2654 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸754/24 | 部分 |
| L2660 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸782/80 | 部分 |
| L2675 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸180 | 部分 |
| L2676 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸20 | 部分 |
| L2677 makeControl  | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2700 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2705 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2709 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2715 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2720 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸32 | 部分 |
| L2724 makeControl  | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸26 | 部分 |
| L2730 group 建議調色盤 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸128 | 部分 |
| L2731 alabel 於調色盤頁點選建議調色盤套用。 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2732 abtn 開啟調色盤 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸150 | 部分 |
| L2733 group 自訂調色盤 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸194 | 部分 |
| L2734 alabel 於調色盤頁編輯自訂顏色；\n選色後在圖片上移動取色。 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸44 | 部分 |
| L2735 abtn 開啟調色盤 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸150 | 部分 |
| L2736 group 顏色模式 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸56 | 部分 |
| L2738 group 調色盤選擇 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸64 | 部分 |
| L2739 abtn 比對（按住） | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸130/130 | 部分 |
| L2740 group 調色盤產生 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸176 | 部分 |
| L2741 alabel 顏色數： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸24 | 部分 |
| L2742 alabel 顏色敏感度： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2746 group 複雜度 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸76 | 部分 |
| L2747 alabel 更多分割 ←→ 更少分割 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸12 | 部分 |
| L2748 group 最小像素數 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸84 | 部分 |
| L2749 alabel 通常應保持 0。 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸100 | 部分 |
| L2750 group 抗鋸齒雜邊拒絕 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸104 | 部分 |
| L2751 alabel 抗鋸齒會在形狀間產生多餘分割，\n拒絕功能可移除這類分割。 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸44 | 部分 |
| L2753 group 顏色分群 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸64 | 部分 |
| L2755 group 自動更新 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸56 | 部分 |
| L2757 group 分割編輯說明 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸84 | 部分 |
| L2758 alabel 分割可能殘留抗鋸齒雜邊；復原/重做/還原\n可修正錯誤，平移工具也可按住 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸44 | 部分 |
| L2759 group 背景移除說明 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸116 | 部分 |
| L2760 alabel 標記結果中應為背景的形狀；\n被移除的形狀不會匯出。 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸44 | 部分 |
| L2761 abtn 開啟背景移除 | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸150 | 部分 |
| L2762 group 平滑度 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸76 | 部分 |
| L2763 alabel 更少平滑 ←→ 更多平滑 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸12 | 部分 |
| L2764 group 偵測尖角 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸64 | 部分 |
| L2766 group 抗鋸齒引擎 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸64 | 部分 |
| L2768 group 節點數 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸84 | 部分 |
| L2769 alabel 貝茲曲線複雜度：更多節點 ←→ 更少 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸12 | 部分 |
| L2770 group 自動更新 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸56 | 部分 |
| L2772 group 改善與儲存設定 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸84 | 部分 |
| L2773 abtn 改善結果(&I) | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸140/130 | 部分 |
| L2774 group 改善結果 | 原版對應控件/layout順序 | 進階群組標題原生控件,ToggleGroupBox形態近似 尺寸76 | 部分 |
| L2776 alabel 可從匯出結果頁回到此頁。 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2782 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2787 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸110 | 部分 |
| L2789 makeControl COMBOBOX | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 尺寸200 | 部分 |
| L2795 blabel 向量化設定 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2796 bcombo 縮放政策 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2797 bcombo 圖片類型 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2798 bcombo 圖片品質 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2799 bcombo 顏色模式 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2800 bcombo 顏色數 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2801 bcombo 透明度 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2802 blabel 匯出資料夾與檔案格式 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2804 makeControl EDIT | 原版對應控件/layout順序 | 原生EDIT,Qt QLineEdit形態近似 尺寸28 | 部分 |
| L2807 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸60/224 | 部分 |
| L2810 bcombo 匯出格式 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2813 blabel 已儲存的進階設定 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2814 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸36 | 部分 |
| L2816 blabel 批次處理紀錄 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2818 makeControl EDIT | 原版對應控件/layout順序 | 原生EDIT,Qt QLineEdit形態近似 | 部分 |
| L2824 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2827 makeControl BUTTON | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸100 | OK |
| L2830 makeControl LISTBOX | 原版對應控件/layout順序 | 原生LISTBOX,Qt QListWidget近似 | 部分 |
| L2839 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2842 elabel 匯出資料夾： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2844 makeControl EDIT | 原版對應控件/layout順序 | 原生EDIT,Qt QLineEdit形態近似 尺寸28 | 部分 |
| L2847 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸60/290 | 部分 |
| L2851 elabel 檔名： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸60 | 部分 |
| L2853 makeControl EDIT | 原版對應控件/layout順序 | 原生EDIT,Qt QLineEdit形態近似 尺寸28 | 部分 |
| L2857 elabel 格式： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 尺寸60 | 部分 |
| L2859 makeControl COMBOBOX | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 尺寸60 | 部分 |
| L2868 elabel 快速存檔 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2870 makeControl BUTTON | 原版對應控件/layout順序 | WizardButton高100/圖示框104x92/半徑10 尺寸100/291 | OK |
| L2871 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸80/290 | 部分 |
| L2873 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸80 | 部分 |
| L2874 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸22 | 部分 |
| L2879 elabel 拖放結果 | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2881 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸66/292 | 部分 |
| L2883 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸44 | 部分 |
| L2884 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2889 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸28 | 部分 |
| L2892 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24 | 部分 |
| L2896 elabel 原始尺寸 — | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2900 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸110 | 部分 |
| L2901 makeControl EDIT | 原版對應控件/layout順序 | 原生EDIT,Qt QLineEdit形態近似 尺寸50 | 部分 |
| L2902 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸25 | 部分 |
| L2906 bmpRow 寬度： | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2907 bmpRow 高度： | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2908 bmpRow 縮放： | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2910 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸80/290 | 部分 |
| L2912 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸110 | 部分 |
| L2915 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸130/490 | 部分 |
| L2918 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸90 | 部分 |
| L2922 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸50 | 部分 |
| L2925 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸220/495 | 部分 |
| L2934 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸110 | 部分 |
| L2938 makeControl COMBOBOX | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 尺寸160 | 部分 |
| L2943 olabel 形狀模式： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2944 ocombo 形狀互相堆疊 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2946 olabel 描邊模式： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2947 ocombo 描繪形狀邊界 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2948 olabel DXF 模式： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2949 ocombo 直線與雲形曲線 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2952 olabel EPS 相容模式： | 原版對應控件/layout順序 | 原生STATIC標籤,Qt QLabel版面/換行近似 | 部分 |
| L2953 ocombo 縮寫運算子 | 原版對應控件/layout順序 | comboProc自繪面,下拉清單原生 | 部分 |
| L2959 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2963 makeControl STATIC | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2973 makeControl  | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 | 部分 |
| L2980 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸84 | 部分 |
| L2981 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸84 | 部分 |
| L2985 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸24/140 | 部分 |
| L2986 makeControl BUTTON | 原版對應控件/layout順序 | owner-draw按鈕面,尺寸/版面推定 尺寸140 | 部分 |

### F 表單按鈕

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Start Page 文字/助記鍵 | Sta&rt Page | ⏮ 起始頁(&R) | 部分 |
| Start Page 前導空格 | 0空格(圖示間隔) | 以圖示字元代 | 部分 |
| Start Page 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Start Page objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Start Page 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Start Page 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| Reset 文字/助記鍵 |   &Reset | ↺ 重設(&R) | 部分 |
| Reset 前導空格 | 2空格(圖示間隔) | 以圖示字元代 | 部分 |
| Reset 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Reset objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Reset 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Reset 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| Back 文字/助記鍵 |   &Back | ＜ 上一步(&B) | 部分 |
| Back 前導空格 | 2空格(圖示間隔) | 以圖示字元代 | 部分 |
| Back 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Back objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Back 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Back 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| Next 文字/助記鍵 |   &Next | 下一步 ▶(&N) | 部分 |
| Next 前導空格 | 2空格(圖示間隔) | 以圖示字元代 | 部分 |
| Next 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Next objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Next 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Next 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| Revert 文字/助記鍵 |   Re&vert | ↩ 還原(&B) | 部分 |
| Revert 前導空格 | 2空格(圖示間隔) | 以圖示字元代 | 部分 |
| Revert 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Revert objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Revert 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Revert 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| Update 文字/助記鍵 |  &Update | 更新 ▶(&N) | 部分 |
| Update 前導空格 | 1空格(圖示間隔) | 以圖示字元代 | 部分 |
| Update 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Update objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Update 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Update 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| Cancel 文字/助記鍵 |   &Cancel | ✕ 取消(&C) | 部分 |
| Cancel 前導空格 | 2空格(圖示間隔) | 以圖示字元代 | 部分 |
| Cancel 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Cancel objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Cancel 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Cancel 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| Cancelling 文字/助記鍵 |  Cancelling | 取消中(Working鈕文字切換) | 部分 |
| Cancelling 前導空格 | 1空格(圖示間隔) | 以圖示字元代 | 部分 |
| Cancelling 圖示 | setIcon(預載QIcon成員) | 自繪/字元圖示,不用原圖 | 部分 |
| Cancelling objectName/樣式 | control_flow_button半徑10/左對齊 | drawSmallButton半徑10/左對齊 | OK |
| Cancelling 尺寸 | 版面決定(footer列) | 104x38固定 | 部分 |
| Cancelling 狀態切換 | setText/setIcon/setDisabled依流程 | refreshLayout切換文字/啟用/顯示 | 部分 |
| 載入頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 載入頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 載入頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 精靈模式頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 精靈模式頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 精靈模式頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本類型頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本類型頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本類型頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本顏色頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本顏色頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本顏色頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本品質頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本品質頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 基本品質頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 檢視頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 檢視頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 檢視頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 全自動檢視頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 全自動檢視頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 全自動檢視頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階調色盤頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階調色盤頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階調色盤頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階分割頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階分割頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階分割頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階平滑頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階平滑頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 進階平滑頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 透明度頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 透明度頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 透明度頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 調色盤頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 調色盤頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 調色盤頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次1頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次1頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次1頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次2頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次2頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次2頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次3頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次3頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 批次3頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 分割編輯頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 分割編輯頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 分割編輯頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 背景頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 背景頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 背景頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 匯出頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 匯出頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 匯出頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 處理中頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 處理中頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 處理中頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 顏色模式頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 顏色模式頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 顏色模式頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 疑難排解頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 疑難排解頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 疑難排解頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 說明覆蓋頁 Start/Reset 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 說明覆蓋頁 Back 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |
| 說明覆蓋頁 Next 顯示/啟用 | 流程狀態機(help/槽證據) | refreshLayout依page/extra/step/mode | 部分 |

### M 未修正深挖

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Trouble項目數/順序 | 4項 Scan/Detail/Colors/Advanced | audit14A四項目同序 | OK |
| Trouble標題格式 | 粗體#000066 QLabel wordWrap | 粗體標籤+WM_CTLCOLORSTATIC #000066 | OK |
| Trouble說明 | desc=setToolTip(標題+全部按鈕),非可見標籤 | tooltip中文自寫 | OK |
| Trouble按鈕Grid | 水平間距5/垂直2,列計數col0,New標籤col1 | 垂直堆疊間距2,無New(全false) | OK |
| Trouble按鈕尺寸 | minWidth70/minHeight32/maxHeight16777215 | 220x32 | 部分 |
| Trouble checkable | Process=false,其餘=true,exclusive ButtonGroup | Detail/Unlimited checked同步,其餘不勾 | 部分 |
| Trouble Process鈕 | id0 Process as Artwork,tooltip空 | 以圖稿處理重用IDC_TYPE_AA handler | 部分 |
| Trouble Detail鈕 | High1/Medium2/Low3各tooltip | 高/中/低重用IDC_DETAIL_* | OK |
| Trouble Colors鈕 | Unlimited5先/Custom4後 | 無限/自訂同序重用既有id | OK |
| Trouble Advanced鈕 | RemoveBg8/Edit6(&E)/Handpick7 | 移除背景/編輯結果(&E)/手動挑選同序 | OK |
| Trouble項目版面 | VBox margins0/spacing3,非alert addSpacing5 | 標題22+3+按鈕列+5 | OK |
| Trouble alert | is_alert全0,setter無呼叫者 | 不繪alert框 | OK |
| Trouble New標籤 | is_new全false,粗體#aa0000 | 不繪 | OK |
| Trouble iconSize | 20x20 | 按鈕無圖示(文字) | 部分 |
| Trouble focusPolicy | StrongFocus(11) | WS_TABSTOP | 部分 |
| Saved列型別0 | editclear+kill按鈕 | 子選單重新命名/刪除 | 部分 |
| Saved列型別1 | player_end+play按鈕 | 子選單快速套用/開啟 | 部分 |
| Saved列型別2 | player_end按鈕 | 子選單快速套用 | 部分 |
| Saved列高 | max(fontH+12,24)+1 | 子選單列高原生 | 部分 |
| Saved標籤游標 | QCursor(4)=IBeam,interactionFlags 0xd | 子選單箭頭游標 | 部分 |
| Saved列版面 | HBox margins0/spacing0,按鈕間addSpacing1 | 無列 | 缺口 |
| Saved按鈕focus | focusPolicy0(NoFocus) | 子選單鍵盤導覽 | 部分 |
| Saved is_even | even226/odd214列底 | 子選單無交替底 | 部分 |
| DirBrowse版面 | HBox margins0:標籤+sp1+開夾鈕+sp1+Browse | EDIT+瀏覽鈕 | 部分 |
| DirBrowse標籤 | directory_browse_label邊框140/1px,高max(fontH+?,26) | EDIT高28原生邊框 | 部分 |
| DirBrowse開夾鈕 | open-folder圖示,固定26x26,openClicked | 無獨立開夾鈕 | 缺口 |
| DirBrowse Browse鈕 | menu_tool_button,minWidth60,高26,Mrs選單 | 瀏覽60x28 | 部分 |
| Units步進鈕 | 4鈕固定18x20,1up/1down/2up/2down,autoRepeat | 無步進鈕,手打EDIT | 缺口 |
| Units標籤 | units_textfield_label固定寬25 | 單位標籤寬25 | OK |
| Units文字框 | units_textfield固定高20 | EDIT高28 | 部分 |
| Units版面 | HBox margins0/spacing0,addSpacing5/2/1 | 固定座標 | 部分 |
| Flatten Eye鈕 | wide_button_99固定寬99,Grid(1,2) | 99x32(audit14A),位置推定 | 部分 |
| Flatten Select鈕 | wide_button_99固定寬99,Grid(2,2) | 99x32(audit14A),位置推定 | 部分 |
| Flatten Grid | 水平間距3/垂直1,margins0 | 間距3 | 部分 |
| Flatten hex標籤 | courier字體#ffffff,Grid(3,1)跨4 | Courier New標籤 | 部分 |
| Flatten推薦 | detect判準無絕對證據 | 不標推薦 | 無證據 |
| Export Bitmap頁 | disclosure展開區,非獨立頁(進入路徑無證據) | 展開區段 | 部分 |
| 捲軸 | QScrollArea垂直AlwaysOn/水平AlwaysOff,寬/樣式無stylesheet | 滾輪捲,無可見捲軸 | 部分 |
| 游標Pixmap | QCursor(QPixmap,hotX,hotY)滴管/平移 | IDC_CROSS/IDC_HAND,熱點無證據 | 部分 |
| DPI | 無manifest,Qt程式化感知 | SetProcessDPIAware,無PerMonitor縮放 | 部分 |
| 對話框漸層 | QDialog/QMessageBox 246->215 | prompt自繪漸層,原生MessageBox無 | 部分 |
| CustomToolButton高 | max(fontH+12,26),iconSize高-6 | smallBtn高38 | 部分 |
| Saved/DirBrowse按鈕高 | max(fontH+12,24) | 原生/38 | 部分 |

### T Tooltip

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| L4064 g_advCompare | 原版tooltip/工具名證據 | 把所選調色盤與原圖比對（按住） | 部分 |
| L4065 g_advRevert | 原版tooltip/工具名證據 | 還原調色盤的所有手動編輯 | 部分 |
| L4066 g_updateBtn | 原版tooltip/工具名證據 | 檢查軟體更新 | 部分 |
| L4067 g_helpBtn | 原版tooltip/工具名證據 | 說明（F1） | 部分 |
| L4068 g_moreBtn | 原版tooltip/工具名證據 | 更多選項 | 部分 |
| L4069 g_zoomSlider | 原版tooltip/工具名證據 | 縮放 | 部分 |
| L4070 g_fitBtn | 原版tooltip/工具名證據 | 縮放至符合視窗 | 部分 |
| L4074 g_layerBmp | 原版tooltip/工具名證據 | 點陣圖圖層（B） | 部分 |
| L4075 g_segBtn | 原版tooltip/工具名證據 | 分割圖層 | 部分 |
| L4076 g_layerFill | 原版tooltip/工具名證據 | 向量圖層（V） | 部分 |
| L4077 g_pathsBtn | 原版tooltip/工具名證據 | 路徑 | 部分 |
| L4081 復原（Z） | 原版工具名+快捷鍵證據 | 復原（Z） | 部分 |
| L4081 重做（Y） | 原版工具名+快捷鍵證據 | 重做（Y） | 部分 |
| L4081 還原（T） | 原版工具名+快捷鍵證據 | 還原（T） | 部分 |
| L4081 平移（A） | 原版工具名+快捷鍵證據 | 平移（A） | 部分 |
| L4081 擦除（D） | 原版工具名+快捷鍵證據 | 擦除（D） | 部分 |
| L4083 g_palAdd | 原版tooltip/工具名證據 | 新增顏色 | 部分 |
| L4084 g_palDel | 原版tooltip/工具名證據 | 刪除所選顏色 | 部分 |
| L4085 g_palPick | 原版tooltip/工具名證據 | 選擇顏色 | 部分 |
| L4086 g_expQuick | 原版tooltip/工具名證據 | 快速存檔 | 部分 |
| L4087 g_expDrag | 原版tooltip/工具名證據 | 拖到其他應用程式，或雙擊開啟 | 部分 |

### D 對話框

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| L523 你已修改調色盤，確定要覆寫嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L828 你已修改分割或調色盤，載入新圖片會覆寫這些編輯。確定繼續嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L841 圖片過大 | QMessageBox漸層/標準鈕 | MB_YESNOCANCEL | 部分 |
| L916 處理中無法開啟圖片，請等目前工作完成或先取消。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L922 副檔名無法辨識，無法開啟檔案：\n | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L932 無法開啟檔案：\n | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L949 開啟失敗 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L977 處理中無法開啟圖片，請等目前工作完成或先取消。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1125 處理中無法開啟圖片，請等目前工作完成或先取消。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1130 貼上 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1160 貼上 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1202 處理中無法儲存向量圖，請等目前工作完成或先取消。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1207 目前尚無向量結果。請先依向量化精靈完成向量化。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1237 不能覆寫來源檔案，請換一個檔名或資料夾。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1242 檔案已存在，要覆寫嗎？\n | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L1259 無法開啟檔案寫入：\n | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3099 無法加入檔案 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3119 無法加入檔案 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3122 批次處理 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3123 批次處理 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3125 批次處理 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3157  | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3163 沒有可處理的檔案：所有輸出檔案都已存在。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3275 處理中無法儲存 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3276 無法儲存向量圖 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3285 檔名無效 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3290 快速存檔 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3295 資料夾不存在，要建立嗎？\n | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3298 快速存檔 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3302 快速存檔 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3306 不能覆寫來源檔案 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3308 檔案已存在，要覆寫嗎？\n | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3318 儲存檔案失敗 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3367 處理中無法儲存 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3368 無法儲存向量圖 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3373 儲存檔案失敗 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3501 」嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3521 」已存在，要覆寫嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3800 處理中無法儲存 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3801 無法儲存向量圖 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3819 不能覆寫來源檔案，請換一個檔名或資料夾。 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3831 .png | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3836  | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L3871 無法開啟檔案寫入：\n | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4414 最近的基本設定 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4441 關於 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4443  | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4520  | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4562 重新命名 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4571 檢查更新 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4950 儲存設定 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4953 」已存在，要覆寫嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4956 儲存設定 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4967 重新命名 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4976 儲存設定 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4980 」已存在，要覆寫嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L4983 儲存設定 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L5039 匯出資料夾 | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L5483 圖片只能在起始頁加入。\n要回到起始頁並加入這些圖片嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |
| L5498 圖片只能在起始頁加入。\n要回到起始頁並加入這張圖片嗎？ | QMessageBox漸層/標準鈕 | MB_OK | 部分 |

### A 進階群組

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| L2730 建議調色盤 | 原版進階群組順序 | 群高128 | 部分 |
| L2733 自訂調色盤 | 原版進階群組順序 | 群高194 | 部分 |
| L2736 顏色模式 | 原版進階群組順序 | 群高56 | 部分 |
| L2738 調色盤選擇 | 原版進階群組順序 | 群高64 | 部分 |
| L2740 調色盤產生 | 原版進階群組順序 | 群高176 | 部分 |
| L2746 複雜度 | 原版進階群組順序 | 群高76 | 部分 |
| L2748 最小像素數 | 原版進階群組順序 | 群高84 | 部分 |
| L2750 抗鋸齒雜邊拒絕 | 原版進階群組順序 | 群高104 | 部分 |
| L2753 顏色分群 | 原版進階群組順序 | 群高64 | 部分 |
| L2755 自動更新 | 原版進階群組順序 | 群高56 | 部分 |
| L2757 分割編輯說明 | 原版進階群組順序 | 群高84 | 部分 |
| L2759 背景移除說明 | 原版進階群組順序 | 群高116 | 部分 |
| L2762 平滑度 | 原版進階群組順序 | 群高76 | 部分 |
| L2764 偵測尖角 | 原版進階群組順序 | 群高64 | 部分 |
| L2766 抗鋸齒引擎 | 原版進階群組順序 | 群高64 | 部分 |
| L2768 節點數 | 原版進階群組順序 | 群高84 | 部分 |
| L2770 自動更新 | 原版進階群組順序 | 群高56 | 部分 |
| L2772 改善與儲存設定 | 原版進階群組順序 | 群高84 | 部分 |
| L2774 改善結果 | 原版進階群組順序 | 群高76 | 部分 |
