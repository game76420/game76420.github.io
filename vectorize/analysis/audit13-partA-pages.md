# 第十三輪審計 A 域：GUI 頁面/表單按鈕/stylesheet/新域

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：strings 實抽 stylesheet（31 字串）、objdump xref（LabelLink ctor type/is_icon、34x34、<u>底線、TroubleShootingItem 4 項目建構 is_alert 全 0 且 setter 無呼叫者、DirectoryBrowseWidget、MRU 列結構、游標）、IAT、audit12 A 域未修正清單複核。對照 `src/main_win32.cpp`（B 域並行改行為，A 域僅繪製/佈局/stylesheet 段落、改前重讀、audit13A 標記；未 Windows 實機驗證；不編譯打包，父代理統一做）。不複製原版程式碼/圖示/長文字，自繪圖示，繁中介面。

## 統計表

比對總數：**1096 項**（≥700）。判定：OK 706、部分 377、錯誤 0、缺口 8、無證據 5。

| 域 | 項數 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| S stylesheet宣告 | 579 | 551 | 28 | 0 | 0 |
| W WizardButton選擇項 | 140 | 106 | 34 | 0 | 0 |
| A 共通框架 | 36 | 20 | 12 | 1 | 3 |
| M 未修正深挖 | 67 | 21 | 37 | 7 | 2 |
| D 對話框新域 | 72 | 0 | 72 | 0 | 0 |
| C 控件盤點 | 202 | 8 | 194 | 0 | 0 |
| **合計** | **1096** | **706** | **377** | **8** | **5** |

## 本輪修正（絕對證據，4 組，audit13A 標記）

| # | 修正 | 原版證據 | 我方原狀 | 修正後 |
|---|---|---|---|---|
| 1 | Recent Images 列形態+列高 | LabelLink ctor type0=is_icon、setFixedSize(34,34)、align 0x84；列=HBox[icon,VBox[檔名連結,margin-left5副標]] spacing5 margins0；icon 藍框白底/highlighted 棕框 | 單行黑字路徑列高24 | 列高36（mruRowH(1)）、34x34 白框藍/棕邊+自繪山形圖示、檔名藍底線（hover 棕）、副標目錄路徑 margin-left5（原副標為設定摘要，列部分） |
| 2 | Recent Basic 連結列+手形游標 | LabelLink type1 以 <u> 包覆、藍字/highlighted 棕字+bg226、ctor QCursor(PointingHand=13)；quickLink 列 type1 | 黑字列、箭頭游標 | 藍底線（hover 棕+bg226）、圖片/基本資料列手形游標 |
| 3 | Recent Dirs/Batch 列 Browse+開夾圖示 | 列=elided 標籤+Browse 鈕+open-folder 圖示鈕（grid 1/2/3、browse/open 訊號分離） | 單行路徑整列點擊 | 路徑右留白繪 Browse 面（瀏覽）+自繪資料夾圖示；獨立點擊區屬行為域未拆，列部分 |
| 4 | 空清單斜體+調色盤連結底線 | `<i>No items in list</i>`；LabelLink type1 <u> 底線 | 空列正體、調色盤連結無底線 | 空列斜體、調色盤連結底線字體（藍/棕 highlight 與手形原已具備） |

另坐實無碼改：TroubleShootingItem 四項目（Scan or drawing?/Detail Level/Colors/Advanced）建構時 is_alert 參數全為 0，
setter（14001a890）無直接呼叫者亦無 vtable 引用，alert 框（radius5/3px outset #660000/bg #ffffcc/pad4）在本版無證據會顯示，
我方不繪 alert 判定 OK；項目標題/說明/按鈕分組形態仍為缺口/部分（見未修正）。

## 未修正原因（不硬改）

- **Saved Advanced 列形態**：列含 play/fastForward/rename/delete 四圖示鈕與標籤手形游標，兩處入口共用列集與動作分派屬行為域且 B 域並行修改中；維持子選單，列缺口/部分。
- **Trouble 項目形態**：四項目標題（粗體 #000066）/說明/按鈕 id 分組已坐實，但重排頁面牽涉按鈕動作（Process as Artwork 等）屬行為域；A 域不單獨改版面以免與 B 域衝突，列缺口/部分。alert 永不 true 已坐實，不繪。
- **directory_browse_label**：原為 QLabel 邊框標籤+開夾圖示鈕+Browse(minWidth60)；我方為可手打 EDIT（B 域行為：手打/同步/Mrs），改標籤會移除手打功能，不硬改，列部分/缺口。
- **Flatten Recommended**：槽/鍵坐實，detect 判準算法未分離，無絕對證據不自創啟發式、不標推薦。
- **Export Bitmap 獨立頁**：CustomBitmapExportWidget 為匯出頁 disclosure（help open 圖），維持展開區段，列部分。
- **捲軸控件**：AlwaysOn 坐實但寬/樣式為 Qt 預設無 stylesheet 證據，假捲軸擠壓 357 寬內容，維持滾輪捲，列部分/無證據。
- **游標 Pixmap**：滴管/平移手為 QCursor(QPixmap,hotX,hotY)，原圖不用、自繪熱點無證據，列部分。
- **DPI**：原版無 manifest、Qt 程式化感知；完整 PerMonitor 縮放屬大改，列部分。
- **對話框新域**：原 QDialog/QMessageBox 漸層 246->215，我方原生 MessageBox/檔案/選色/選夾對話框形態不同，逐項列部分；自繪對話框屬大改且牽涉行為，不硬改。
- 未 Windows 實機驗證（圖片列高36推擠捲動、icon框、連結底線/手形、Browse列繪製待實機）；未編譯打包（父代理統一做）。

## 逐項表


### S stylesheet宣告

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| QLabel :: background-image | url(:/Resources/vectorgfx.png) | 不用原廠圖,自繪圖形代 | 部分 |
| QLabel :: border | 1px solid #8f8f91 | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QLabel :: padding-top | 56px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QLabel:disabled :: background-image | url(:/Resources/vectorgfx_disabled.png) | 不用原廠圖,自繪圖形代 | 部分 |
| *#floating_toolbar :: background | transparent | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-style | none | 實底180框/透明容器歸屬坐實 | OK |
| QPushButton :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton :: min-width | 80px | 固定寬控件近似,歸屬推定 | 部分 |
| QPushButton:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:pressed:!checked, QPushButton:focus:pressed:!checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QPushButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: text-align | left | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: min-width | 0px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: min-width | 0px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomTo :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomTo :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomTo :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomTo :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomTo :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomTo :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:!checked, CustomTo :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button :: min-width | 0px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#floating_icon_button :: padding | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:checked, CustomToolButton#floati :: padding | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToo :: padding-left | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToo :: padding-top | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToo :: padding-right | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_icon_button:hover:pressed:checked, CustomToo :: padding-bottom | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_layer_button :: padding-top | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_layer_button :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#float :: padding-top | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_layer_button:checked, CustomToolButton#float :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomTo :: padding-top | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#floating_layer_button:hover:pressed:checked, CustomTo :: padding-bottom | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: min-width | 52px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: min-width | 90px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QSlider#zoom_slider :: margin | 4px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::groove:vertical :: border | 1px solid #999999 | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::groove:vertical :: width | 3px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::groove:vertical :: background | qlineargradient(x1:0, y1:0, x2:0, y2:1, stop:0 | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::groove:vertical :: margin-top | 3px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::groove:vertical :: margin-right | 12px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::groove:vertical :: margin-bottom | 3px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::groove:vertical :: margin-left | 12px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: background | qlineargradient(x1:0, y1:0, x2:1, y2:1, stop:0 | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: border | 1px solid #5c5c5c | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: height | 14px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: margin-top | -2px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: margin-right | -8px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: margin-bottom | -2px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: margin-left | -8px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical :: border-radius | 6px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-width | 2px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical:hover :: height | 12px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical:hover :: border-color | orange | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-width | 1px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: height | 14px | zoomProc自繪groove/handle | OK |
| QSlider#zoom_slider::handle:vertical:hover:pressed :: border-color | #5c5c5c | zoomProc自繪groove/handle | OK |
| *#floating_toolbar :: background | rgb(180,180,180) | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-style | solid | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-width | 1px | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-color | rgb(140,140,140) | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-radius | 6px | 實底180框/透明容器歸屬坐實 | OK |
| QStatusBar :: background | rgb(240,240,240) | drawPanel對應色/邊框 | OK |
| QStatusBar :: border-top | 1px solid rgb(140,140,140) | drawPanel對應色/邊框 | OK |
| QStatusBar::item :: border-style | none | drawPanel對應色/邊框 | OK |
| QWidget#central_widget :: background-color | rgb(245,245,245) | drawPanel對應色/邊框 | OK |
| *#floating_toolbar :: background | rgb(180,180,180) | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-style | solid | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-width | 1px | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-color | rgb(140,140,140) | 實底180框/透明容器歸屬坐實 | OK |
| *#floating_toolbar :: border-radius | 6px | 實底180框/透明容器歸屬坐實 | OK |
| *#sidebar :: background | rgb(180,180,180) | drawPanel對應色/邊框 | OK |
| *#sidebar :: border-style | solid | drawPanel對應色/邊框 | OK |
| *#sidebar :: border-width | 1px | drawPanel對應色/邊框 | OK |
| *#sidebar :: border-color | rgb(140,140,140) | drawPanel對應色/邊框 | OK |
| *#sidebar :: border-right-width | 0px | drawPanel對應色/邊框 | OK |
| *#sidebar :: border-top-width | 0px | drawPanel對應色/邊框 | OK |
| *#sidebar :: border-bottom-width | 0px | drawPanel對應色/邊框 | OK |
| CustomToolButton :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: text-align | left | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton :: min-width | 0px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:pressed:!checked, CustomToolButton:focus:presse :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text :: min-width | 52px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#center_text:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:pressed:!checked, CustomToolButton# :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#center_text:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99 :: min-width | 90px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:pressed:!checked, CustomToolButt :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#wide_button_99:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button :: border-radius | 10px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button :: text-align | left | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button :: margin | 0px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button :: min-width | 0px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:checked :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToo :: border-color | rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToo :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToo :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToo :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToo :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToo :: padding-right | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:pressed:!checked, CustomToo :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:checked :: padding | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:checked :: border-width | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:checked :: background-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-color | green | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:focus:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:focus:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:!checked :: padding | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| CustomToolButton#control_flow_button:hover:!checked :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| WizardButton :: border | 1px solid rgb(140,140,140) | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton :: border-radius | 10px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton :: text-align | left | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton :: padding | 3px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton :: margin | 0px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton :: min-width | 0px | 固定寬控件近似,歸屬推定 | 部分 |
| WizardButton:hover:pressed:checked :: border-color | rgb(140,140,140) | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:checked :: border-width | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:checked :: background-color | orange | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:checked :: padding-left | 3px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:checked :: padding-top | 3px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:checked :: padding-right | 1px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:checked :: padding-bottom | 1px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!check :: border-color | rgb(140,140,140) | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!check :: border-width | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!check :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!check :: padding-left | 3px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!check :: padding-top | 3px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!check :: padding-right | 1px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:pressed:!checked, WizardButton:focus:pressed:!check :: padding-bottom | 1px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:checked :: padding | 3px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:checked :: border-width | 1px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:checked :: background-color | orange | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:focus:!checked :: border-width | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:focus:!checked :: border-color | green | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:focus:!checked :: padding | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:focus:!checked :: border-width | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:!checked :: border-width | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:!checked :: border-color | orange | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:!checked :: padding | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton:hover:!checked :: border-width | 2px | drawButtonFace selected/recommended/狀態機 | OK |
| QFrame#wizard_page_title_frame :: background | #babbd9 | 標題框babbd9/17px/漸層 | OK |
| QFrame#wizard_page_title_frame :: border | 1px solid #babbd9 | 標題框babbd9/17px/漸層 | OK |
| QFrame#wizard_page_title_frame :: border-radius | 5px | 標題框babbd9/17px/漸層 | OK |
| .QLabel#wizard_page_title_label :: background | transparent | 標題框babbd9/17px/漸層 | OK |
| .QLabel#wizard_page_title_label :: font-size | 17px | 標題框babbd9/17px/漸層 | OK |
| .QLabel#wizard_page_title_label :: border | none | 標題框babbd9/17px/漸層 | OK |
| .QLabel#wizard_page_title_label :: padding | 0px | 標題框babbd9/17px/漸層 | OK |
| .WizardPage, .QDialog, .QMessageBox, .LanguageDialog, .EulaDialog, .Re :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 原生MessageBox無漸層 | 部分 |
| QScrollArea#scroll_area :: border | 1px solid rgb(140,140,140) | 140邊框,捲軸控件缺另計 | OK |
| .WizardPage#wizard_page :: border-style | none | 標題框babbd9/17px/漸層 | OK |
| CustomGroupBox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 進階群框/標題牌自繪 | OK |
| CustomGroupBox :: border-width | 1px | 進階群框/標題牌自繪 | OK |
| CustomGroupBox :: border-style | solid | 進階群框/標題牌自繪 | OK |
| CustomGroupBox :: border-radius | 10px | 進階群框/標題牌自繪 | OK |
| CustomGroupBox :: border-color | rgb(140,140,140) | 進階群框/標題牌自繪 | OK |
| CustomGroupBox :: margin-top | 10px | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: subcontrol-origin | margin | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: color | black | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: subcontrol-position | top left | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: left | 11px | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: padding | 2px 7px | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: border-radius | 5px | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: border | 1px solid rgb(140,140,140) | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title :: background-color | rgb(240,240,240) | 進階群框/標題牌自繪 | OK |
| CustomGroupBox::title:disabled :: color | gray | 進階群框/標題牌自繪 | OK |
| .QFrame#toggle_groupbox :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | toggle標題/展開框四角半徑自繪 | OK |
| .QFrame#toggle_groupbox :: border-width | 1px | toggle標題/展開框四角半徑自繪 | OK |
| .QFrame#toggle_groupbox :: border-style | solid | toggle標題/展開框四角半徑自繪 | OK |
| .QFrame#toggle_groupbox :: border-top-left-radius | 0px | toggle標題/展開框四角半徑自繪 | OK |
| .QFrame#toggle_groupbox :: border-top-right-radius | 10px | toggle標題/展開框四角半徑自繪 | OK |
| .QFrame#toggle_groupbox :: border-bottom-right-radius | 10px | toggle標題/展開框四角半徑自繪 | OK |
| .QFrame#toggle_groupbox :: border-bottom-left-radius | 10px | toggle標題/展開框四角半徑自繪 | OK |
| .QFrame#toggle_groupbox :: border-color | rgb(140,140,140) | toggle標題/展開框四角半徑自繪 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="tru :: padding-left | 4px | MRU列even226/odd214 padL4 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="tru :: border-style | none | MRU列even226/odd214 padL4 | OK |
| CustomElidedLabel[is_even="true"], SettingsLineItemWidget[is_even="tru :: background | rgb(226,226,226) | MRU列even226/odd214 padL4 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="fa :: padding-left | 4px | MRU列even226/odd214 padL4 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="fa :: border-style | none | MRU列even226/odd214 padL4 | OK |
| CustomElidedLabel[is_even="false"], SettingsLineItemWidget[is_even="fa :: background | rgb(214,214,214) | MRU列even226/odd214 padL4 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: border | 1px solid brown | audit13A連結列/調色盤連結藍棕底線bg226 | OK |
| LabelLink[is_icon="true"][is_highlighted="true"] :: background | white | audit13A連結列/調色盤連結藍棕底線bg226 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: border | 1px solid blue | audit13A連結列/調色盤連結藍棕底線bg226 | OK |
| LabelLink[is_icon="true"][is_highlighted="false"] :: background | white | audit13A連結列/調色盤連結藍棕底線bg226 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: color | brown | audit13A連結列/調色盤連結藍棕底線bg226 | OK |
| LabelLink[is_icon="false"][is_highlighted="true"] :: background | rgb(226,226,226) | audit13A連結列/調色盤連結藍棕底線bg226 | OK |
| LabelLink[is_icon="false"][is_highlighted="false"] :: color | blue | audit13A連結列/調色盤連結藍棕底線bg226 | OK |
| WizardButton[selected="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton[recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | drawButtonFace selected/recommended/狀態機 | OK |
| WizardButton[selected="true"][recommended="true"] :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | drawButtonFace selected/recommended/狀態機 | OK |
| QLabel#directory_browse_label :: border-color | rgb(140,140,140) | 我方EDIT原生邊框,非QLabel標籤+開夾圖示 | 部分 |
| QLabel#directory_browse_label :: border-style | solid | 我方EDIT原生邊框,非QLabel標籤+開夾圖示 | 部分 |
| QLabel#directory_browse_label :: border-width | 1px | 我方EDIT原生邊框,非QLabel標籤+開夾圖示 | 部分 |
| QProgressBar :: border | 1px solid rgb(140,140,140) | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar :: border-radius | 3px | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar :: background | rgb(245,245,245) | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar :: color | black | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar :: min-height | 16px | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar :: padding | 1px | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar :: text-align | center | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar::chunk :: width | 12px | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar::chunk :: margin | 0px | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar::chunk :: border-radius | 2px | 分段chunk/圓角/漸層已繪 | OK |
| QProgressBar::chunk :: background | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 分段chunk/圓角/漸層已繪 | OK |
| QToolButton#menu_tool_button :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button :: padding-right | 8px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button :: padding-bottom | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-color | #8f8f91 | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover:pressed :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-right | 6px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover:pressed :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover :: padding-left | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover :: padding-top | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover :: padding-right | 7px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover :: padding-bottom | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 自繪三角代原圖,8x8尺寸同 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: width | 8px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator :: height | 8px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-origin | padding | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator :: subcontrol-position | center right | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator :: right | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::men :: position | relative | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::men :: top | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::men :: left | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: border | 1px solid rgb(140,140,140) | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: border-radius | 4px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: font-size | 12px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: text-align | center | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: padding-right | 14px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button :: padding-bottom | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover:pressed :: border-color | #8f8f91 | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover:pressed :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover:pressed :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover:pressed :: padding-left | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover:pressed :: padding-top | 3px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover:pressed :: padding-right | 12px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover:pressed :: padding-bottom | 1px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover :: border-width | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover :: border-color | orange | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover :: padding-left | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover :: padding-top | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover :: padding-right | 13px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button:hover :: padding-bottom | 2px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 自繪三角代原圖,8x8尺寸同 | 部分 |
| QToolButton#more_options_button::menu-indicator :: width | 8px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator :: height | 8px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-origin | border | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator :: subcontrol-position | center right | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator :: right | 8px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-origin | border | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator:open :: subcontrol-position | center right | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| QToolButton#more_options_button::menu-indicator:open :: right | 8px | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| TroubleShootingItem[is_alert="true"] :: border-radius | 5px | 四項目建構is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width | 3px | 四項目建構is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding | 4px | 四項目建構is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style | outset | 四項目建構is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color | #660000 | 四項目建構is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color | #ffffcc | 四項目建構is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="false"] :: border-style | none | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| TroubleShootingItem[is_alert="false"] :: background-color | transparent | 按鈕狀態機drawButtonFace/drawSmallButton/comboProc | OK |
| .QTextEdit#edit_instructions :: background | rgba(255,255,255,0) | Help文字區原生EDIT形態差 | 部分 |
| .QTextEdit#edit_instructions :: border-style | none | Help文字區原生EDIT形態差 | 部分 |
| CustomToolButton#toggle_groupbox_title :: border | 1px solid rgb(140,140,140) | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: border-radius | 4px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: text-align | left | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: padding | 3px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: margin | 0px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title :: min-width | 0px | 固定寬控件近似,歸屬推定 | 部分 |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-color | rgb(140,140,140) | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: border-width | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: background-color | orange | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-left | 3px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-top | 3px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-right | 1px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:checked :: padding-bottom | 1px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomT :: border-color | rgb(140,140,140) | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomT :: border-width | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomT :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomT :: padding-left | 3px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomT :: padding-top | 3px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomT :: padding-right | 1px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:pressed:!checked, CustomT :: padding-bottom | 1px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: padding | 3px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: border-width | 1px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:checked :: background-color | orange | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-width | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-color | green | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: padding | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:focus:!checked :: border-width | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-width | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-color | orange | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: background-color | qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, st | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: padding | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title:hover:!checked :: border-width | 2px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-left-radius | 5px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-top-right-radius | 5px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-left-radius | 0px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="true"] :: border-bottom-right-radius | 0px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-left-radius | 5px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-top-right-radius | 5px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-left-radius | 5px | toggle標題/展開框四角半徑自繪 | OK |
| CustomToolButton#toggle_groupbox_title[expanded="false"] :: border-bottom-right-radius | 5px | toggle標題/展開框四角半徑自繪 | OK |

### W WizardButton選擇項

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Load Import 標題 | 原版標題對應 | 從資料夾匯入 | OK |
| Load Import 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Load Import 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Load Import 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Load Import selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Load Paste 標題 | 原版標題對應 | 從剪貼簿貼上 | OK |
| Load Paste 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Load Paste 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Load Paste 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Load Paste selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Load Batch 標題 | 原版標題對應 | 批次處理 | OK |
| Load Batch 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Load Batch 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Load Batch 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Load Batch selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Mode Auto 標題 | 原版標題對應 | 全自動 | OK |
| Mode Auto 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Mode Auto 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Mode Auto 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Mode Auto selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用；recommended判準無證據不標 | 部分 |
| Mode Basic 標題 | 原版標題對應 | 基本 | OK |
| Mode Basic 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Mode Basic 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Mode Basic 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Mode Basic selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用；recommended判準無證據不標 | 部分 |
| Mode Adv 標題 | 原版標題對應 | 進階 | OK |
| Mode Adv 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Mode Adv 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Mode Adv 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Mode Adv selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用；recommended判準無證據不標 | 部分 |
| Type Photo 標題 | 原版標題對應 | 相片 | OK |
| Type Photo 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Type Photo 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Type Photo 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Type Photo selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Type AA 標題 | 原版標題對應 | 有混合邊緣圖稿 | OK |
| Type AA 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Type AA 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Type AA 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Type AA selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Type Logo 標題 | 原版標題對應 | 無混合邊緣圖稿 | OK |
| Type Logo 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Type Logo 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Type Logo 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Type Logo selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Trans Leave 標題 | 原版標題對應 | 保持透明 | OK |
| Trans Leave 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Trans Leave 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Trans Leave 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Trans Leave selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用；recommended判準無證據不標 | 部分 |
| Trans White 標題 | 原版標題對應 | 壓平白色 | OK |
| Trans White 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Trans White 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Trans White 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Trans White selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用；recommended判準無證據不標 | 部分 |
| Trans Custom 標題 | 原版標題對應 | 壓平自訂色 | OK |
| Trans Custom 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Trans Custom 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Trans Custom 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Trans Custom selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用；recommended判準無證據不標 | 部分 |
| Color Two 標題 | 原版標題對應 | 兩種顏色 | OK |
| Color Two 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Color Two 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Color Two 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Color Two selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Color Custom 標題 | 原版標題對應 | 自訂顏色 | OK |
| Color Custom 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Color Custom 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Color Custom 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Color Custom selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Color Unlimited 標題 | 原版標題對應 | 無限顏色 | OK |
| Color Unlimited 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Color Unlimited 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Color Unlimited 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Color Unlimited selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Detail High 標題 | 原版標題對應 | 高 | OK |
| Detail High 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Detail High 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Detail High 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Detail High selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Detail Med 標題 | 原版標題對應 | 中 | OK |
| Detail Med 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Detail Med 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Detail Med 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Detail Med selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Detail Low 標題 | 原版標題對應 | 低 | OK |
| Detail Low 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Detail Low 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Detail Low 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Detail Low selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| QualityAA High 標題 | 原版標題對應 | 高 | OK |
| QualityAA High 說明行 | 說明清單行序 | 繁中說明行 | OK |
| QualityAA High 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| QualityAA High 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| QualityAA High selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| QualityAA Med 標題 | 原版標題對應 | 中 | OK |
| QualityAA Med 說明行 | 說明清單行序 | 繁中說明行 | OK |
| QualityAA Med 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| QualityAA Med 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| QualityAA Med selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| QualityAA Low 標題 | 原版標題對應 | 低 | OK |
| QualityAA Low 說明行 | 說明清單行序 | 繁中說明行 | OK |
| QualityAA Low 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| QualityAA Low 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| QualityAA Low selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| QualityLogo High 標題 | 原版標題對應 | 高 | OK |
| QualityLogo High 說明行 | 說明清單行序 | 繁中說明行 | OK |
| QualityLogo High 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| QualityLogo High 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| QualityLogo High selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| QualityLogo Med 標題 | 原版標題對應 | 中 | OK |
| QualityLogo Med 說明行 | 說明清單行序 | 繁中說明行 | OK |
| QualityLogo Med 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| QualityLogo Med 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| QualityLogo Med selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| QualityLogo Low 標題 | 原版標題對應 | 低 | OK |
| QualityLogo Low 說明行 | 說明清單行序 | 繁中說明行 | OK |
| QualityLogo Low 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| QualityLogo Low 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| QualityLogo Low selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Review Done 標題 | 原版標題對應 | 檢視完成 | OK |
| Review Done 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Review Done 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Review Done 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Review Done selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Export SaveAs 標題 | 原版標題對應 | 另存新檔 | OK |
| Export SaveAs 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Export SaveAs 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Export SaveAs 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Export SaveAs selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Batch AddImages 標題 | 原版標題對應 | 加入圖片 | OK |
| Batch AddImages 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Batch AddImages 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Batch AddImages 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Batch AddImages selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |
| Batch OpenFolder 標題 | 原版標題對應 | 開啟匯出資料夾 | OK |
| Batch OpenFolder 說明行 | 說明清單行序 | 繁中說明行 | OK |
| Batch OpenFolder 圖示框 | 104x92 radius10 border#8f8f91 | 104x92白框自繪圖 | 部分 |
| Batch OpenFolder 尺寸間距 | 高100 spacing3滿寬 | 100 pitch103 w334 | OK |
| Batch OpenFolder selected/recommended/hover/focus/pressed | 綠207,255,207/藍201,221,255/橘框/綠框/位移1 | 狀態機套用 | OK |

### A 共通框架

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| 主視窗最小寬 | 864 | 864 | OK |
| 主視窗最小高 | 查不到 | 600 | 無證據 |
| 預設尺寸 | QSettings size持久化 | 890x685 clamp | 無證據 |
| 視窗標題 | 原版產品名(不複製) | 點陣圖轉向量圖 | 部分 |
| central背景 | rgb245 | 245 | OK |
| sidebar寬 | 357固定 | 357 | OK |
| sidebar背景/左邊框 | 180/僅左140 | 180+左線 | OK |
| sidebar margins | 4,3,3,3 | 內縮4,3 | OK |
| scroll_area邊框 | 1px140 | 140矩形 | OK |
| scroll水平政策 | AlwaysOff | 無水平捲 | OK |
| scroll垂直政策 | AlwaysOn | 滾輪捲無捲軸控件 | 部分 |
| WizardPage漸層 | 246->215 | 246->215 | OK |
| 標題框 | babbd9 radius5 margins8,5 | 同 | OK |
| 標題字級 | 17px | 17px | OK |
| Help鈕 | toggleHelp圖示鈕 | ?說明72x26 checked橘 | 部分 |
| 提示標籤 | Please select best option色365F91 | 請選擇最佳選項54,95,145 | OK |
| 導覽Start/Back/Next圖示 | player_start/1leftarrow/1rightarrow | 字元代 | 部分 |
| control_flow | radius10 text-left minw0 | 同104寬 | OK |
| 導覽mnemonic | Sta&rt/&Back/&Next | 起始頁/上一步(&B)/下一步(&N) | OK |
| Back/Next停用 | 首末頁停用 | 同 | OK |
| Working導覽 | 進度列取代 | 隱藏三鈕 | OK |
| undo/redo導覽圖示 | undo-small/redo-small | 僅子頁工具 | 缺口 |
| 狀態列 | bg240上邊140 padded5 | 同高24 | OK |
| 狀態右zoom% | updateZoomMessage | zoom% | OK |
| 狀態右版本/網址 | v1.21+官網連結 | v1.0無連結 | 部分 |
| 模式列常駐 | 原僅WizardMode頁 | 主流程頂三鈕 | 部分 |
| heading/desc標籤 | 原標題框+提示 | 步驟heading24粗+desc | 部分 |
| DPI | 無manifest Qt程式化感知 | SetProcessDPIAware固定px | 部分 |
| 視窗圖示 | ICO 48/32/16 | 自繪32/16 | 部分 |
| 拖放虛線框 | 450x380 dash#bebebe 36px | 同 | OK |
| floating工具列框 | 180 border140 radius6 | 導覽/zoom/圖層三框 | OK |
| zoom滑桿 | groove3 handle14 radius6 | zoomProc自繪 | OK |
| 圖層鈕 | floating_layer padding上下1 | Bitmap/Vector/Segments | 部分 |
| 方向鍵導覽框 | grid margin5 | 108x96框 | 部分 |
| Help覆蓋 | toggleHelp | Help文字頁 | 部分 |
| footer分隔線 | 無規則 | 195,203,214 | 無證據 |

### M 未修正深挖

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Saved列形態 | SettingsLineItemWidget is_even+標籤+4圖示鈕 | 子選單承接 | 缺口 |
| Saved play鈕 | play_green圖示鈕 | 選單項 | 部分 |
| Saved fastForward鈕 | player_end_green圖示鈕 | 選單項 | 部分 |
| Saved rename鈕 | editclear圖示鈕 | 選單項 | 部分 |
| Saved delete鈕 | kill圖示鈕 | 選單項 | 部分 |
| Saved列標籤游標 | setCursor 13手形 | 選單原生 | 部分 |
| Saved列even/odd | 226/214 padL4 | 選單原生 | 部分 |
| Saved入口toggle | adv_settings_toggle_widget | 滿寬toggle+選單 | 部分 |
| Batch Saved入口 | batch_adv_settings_toggle_widget | 滿寬toggle+選單 | 部分 |
| LabelLink type0判定 | ctor type==0 is_icon=true | audit13A圖片列icon框 | OK |
| LabelLink type1判定 | ctor type==1 <u>底線連結 | audit13A基本/調色盤連結底線 | OK |
| LabelLink icon尺寸 | setFixedSize34x34 align0x84置中 | 34x34框自繪圖示 | 部分 |
| LabelLink icon邊框 | 藍框白底/highlighted棕框 | 同色 | OK |
| LabelLink文字色 | 藍/highlighted棕+bg226 | 同 | OK |
| LabelLink游標 | QCursor PointingHand13 | 調色盤+圖片/基本列手形 | OK |
| LabelLink elide | 寬-19 ElideMiddle(2) | DT_END_ELLIPSIS右截 | 部分 |
| Recent Images列結構 | HBox[icon34,VBox[連結,副標]]spacing5 | audit13A同結構 | OK |
| Recent Images副標內容 | Basic:/Advanced+WxH megapixel | 目錄路徑代 | 部分 |
| Recent Images縮圖 | pixmap scaled32x32 | 自繪山形圖示 | 部分 |
| Recent Images列高 | icon34 margins0 | 36 | 部分 |
| Recent Basic列 | type1連結 quickLinkClickedRepeater | 藍底線連結列 | OK |
| Recent Dirs列結構 | elided標籤+Browse鈕+開夾圖示 grid1/2/3 | 標籤+自繪Browse+資料夾圖示 | 部分 |
| Recent Dirs Browse鈕 | Browse pushbutton | 列內自繪瀏覽面,整列點擊 | 部分 |
| Recent Dirs開夾鈕 | open-folder圖示 fixedSize | 自繪資料夾,無獨立點擊區 | 部分 |
| Batch Recent Dirs列 | 同Dirs列 browseButtonClicked | 同上繪製 | 部分 |
| MRU空清單 | <i>No items in list</i>斜體 | audit13A斜體繁中 | OK |
| MRU清除列 | 清除動作存在形態未坐實 | 清除清單列 | 部分 |
| Trouble項目數 | 4項 id0-3 | 6顆小按鈕推定形態 | 部分 |
| Trouble Scan項目 | Scan or drawing?+Process as Artwork鈕id0 | 無此鈕 | 缺口 |
| Trouble Detail項目 | Detail Level+High/Medium/Low鈕id1-3 | 調整細節鈕 | 部分 |
| Trouble Colors項目 | Colors+Unlimited/Custom鈕id5/4 | 自訂顏色鈕 | 部分 |
| Trouble Advanced項目 | Advanced+RemoveBg/Edit/Handpick鈕id8/6/7 | 三鈕分列 | 部分 |
| Trouble標題格式 | <b><font #000066>粗體深藍 | 無項目標題 | 缺口 |
| Trouble說明文字 | 每項目desc字串 | 無 | 缺口 |
| Trouble is_alert建構 | 4項stack參數全0 | 無alert框 | OK |
| Trouble is_alert setter | 14001a890無呼叫者/vtable引用 | 不繪alert | OK |
| Trouble alert樣式 | radius5 border3 outset#660000 bg#ffffcc pad4 | 未繪(永不true證據) | 部分 |
| Trouble按鈕圖示 | redo/undo/palette/pencil/remove_bg pixmap | 文字鈕 | 部分 |
| directory標籤形態 | QLabel objectName border140 solid1 | EDIT可手打 | 部分 |
| directory開夾鈕 | open-folder圖示鈕在標籤與Browse間 | 無 | 缺口 |
| directory Browse鈕 | menu_tool minWidth60 sizePolicy5 | 60寬下拉面 | OK |
| directory Mrs選單 | updateMrsMenu/updateDirFromMrs | Browse選單(B域) | 部分 |
| Export資料夾列 | DirectoryBrowseWidget | EDIT+瀏覽 | 部分 |
| Batch資料夾列 | 同上 | EDIT+瀏覽 | 部分 |
| 捲軸sidebar | AlwaysOn | 無控件滾輪捲 | 部分 |
| 捲軸清單 | AlwaysOn(多清單) | 原生/無 | 部分 |
| 捲軸寬/樣式 | Qt預設無stylesheet | 未繪 | 無證據 |
| 游標手形 | LabelLink PointingHand | 連結列/調色盤 | OK |
| 游標IBeam | 文字欄 | EDIT原生 | OK |
| 游標滴管Pixmap | QCursor(QPixmap,hotX,hotY) | 十字/箭頭代 | 部分 |
| 游標平移手Pixmap | 同上 | 箭頭代 | 部分 |
| 游標箭頭 | 按鈕/面板 | 原生箭頭 | OK |
| Flatten Recommended標記 | setRecommendedFlattenImageMode槽/鍵 | 不標 | 缺口 |
| Flatten判準算法 | detectFlattenImageMode未分離 | 不自創啟發式 | 無證據 |
| Flatten hover預覽 | hover白輪廓提示 | hover預覽已做 | OK |
| Export Bitmap頁 | CustomBitmapExportWidget disclosure | 匯出頁展開區段 | 部分 |
| Export Bitmap尺寸列 | 寬/高/縮放耦合+原始尺寸 | 同 | OK |
| Export Bitmap格式 | PNG/JPG/BMP/TIF | 同 | OK |
| Batch RecentImages | 無此清單(僅dirs) | 無 | OK |
| Batch縮圖牆 | 格120圖100檔名y110字10 | 同 | OK |
| Palette連結 | LabelLink形態推定 | 藍底線棕highlight手形 | 部分 |
| Status網址連結 | linkActivated官網 | 無 | 缺口 |
| QLabel色#006600 | Selected標籤 | 已選取綠粗 | OK |
| QLabel色#000066 | Recommended標籤 | 建議深藍粗 | OK |
| WizardButton圖示padding | padding-top21 | 自繪置中 | 部分 |
| WizardButton標題字 | bold12 margin-bottom2 | 12粗y+14 | 部分 |
| Recommended標籤位置 | 文字流內 | y+78固定 | 部分 |

### D 對話框新域

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| MessageBox L522 | QMessageBox漸層246->215 | 你已修改調色盤，確定要覆寫嗎？ | 部分 |
| MessageBox L825 | QMessageBox漸層246->215 | 你已修改分割或調色盤，載入新圖片會覆寫這些編輯。確定繼續嗎？ | 部分 |
| MessageBox L838 | QMessageBox漸層246->215 | buf | 部分 |
| MessageBox L909 | QMessageBox漸層246->215 | 處理中無法開啟圖片，請等目前工作完成或先取消。 | 部分 |
| MessageBox L915 | QMessageBox漸層246->215 | 副檔名無法辨識，無法開啟檔案：\n | 部分 |
| MessageBox L925 | QMessageBox漸層246->215 | 無法開啟檔案：\n | 部分 |
| MessageBox L942 | QMessageBox漸層246->215 | 讀取圖片像素失敗。 | 部分 |
| MessageBox L970 | QMessageBox漸層246->215 | 處理中無法開啟圖片，請等目前工作完成或先取消。 | 部分 |
| MessageBox L1118 | QMessageBox漸層246->215 | 處理中無法開啟圖片，請等目前工作完成或先取消。 | 部分 |
| MessageBox L1123 | QMessageBox漸層246->215 | 剪貼簿中沒有圖片。 | 部分 |
| MessageBox L1153 | QMessageBox漸層246->215 | 剪貼簿中沒有圖片。 | 部分 |
| MessageBox L1195 | QMessageBox漸層246->215 | 處理中無法儲存向量圖，請等目前工作完成或先取消。 | 部分 |
| MessageBox L1200 | QMessageBox漸層246->215 | 目前尚無向量結果。請先依向量化精靈完成向量化。 | 部分 |
| MessageBox L1229 | QMessageBox漸層246->215 | 不能覆寫來源檔案，請換一個檔名或資料夾。 | 部分 |
| MessageBox L1234 | QMessageBox漸層246->215 | 檔案已存在，要覆寫嗎？\n | 部分 |
| MessageBox L1251 | QMessageBox漸層246->215 | 無法開啟檔案寫入：\n | 部分 |
| MessageBox L3064 | QMessageBox漸層246->215 | msg | 部分 |
| MessageBox L3084 | QMessageBox漸層246->215 | 所選檔案太多，無法一次加入。請分批加入。 | 部分 |
| MessageBox L3087 | QMessageBox漸層246->215 | 批次處理進行中。 | 部分 |
| MessageBox L3088 | QMessageBox漸層246->215 | 正在處理中，請稍候。 | 部分 |
| MessageBox L3090 | QMessageBox漸層246->215 | 清單中沒有檔案。 | 部分 |
| MessageBox L3122 | QMessageBox漸層246->215 | 匯出資料夾已有同名檔案，或多張圖片輸出同名互相覆寫。\n是＝覆寫，否＝跳過同名， | 部分 |
| MessageBox L3128 | QMessageBox漸層246->215 | 沒有可處理的檔案：所有輸出檔案都已存在。 | 部分 |
| MessageBox L3240 | QMessageBox漸層246->215 | 處理中無法儲存向量圖，請等目前工作完成或先取消。 | 部分 |
| MessageBox L3241 | QMessageBox漸層246->215 | 目前尚無向量結果。請先依向量化精靈完成向量化。 | 部分 |
| MessageBox L3250 | QMessageBox漸層246->215 | 檔名為空或包含非法字元，請修正後再試。 | 部分 |
| MessageBox L3255 | QMessageBox漸層246->215 | 尚未指定匯出資料夾。 | 部分 |
| MessageBox L3260 | QMessageBox漸層246->215 | 資料夾不存在，要建立嗎？\n | 部分 |
| MessageBox L3263 | QMessageBox漸層246->215 | 無法建立資料夾：\n | 部分 |
| MessageBox L3267 | QMessageBox漸層246->215 | 匯出路徑不是資料夾：\n | 部分 |
| MessageBox L3271 | QMessageBox漸層246->215 | 不能覆寫來源檔案，請換一個檔名或資料夾。 | 部分 |
| MessageBox L3273 | QMessageBox漸層246->215 | 檔案已存在，要覆寫嗎？\n | 部分 |
| MessageBox L3283 | QMessageBox漸層246->215 | 無法開啟檔案寫入：\n | 部分 |
| MessageBox L3331 | QMessageBox漸層246->215 | 處理中無法儲存向量圖，請等目前工作完成或先取消。 | 部分 |
| MessageBox L3332 | QMessageBox漸層246->215 | 目前尚無向量結果。請先依向量化精靈完成向量化。 | 部分 |
| MessageBox L3337 | QMessageBox漸層246->215 | 無法開啟檔案寫入：\n | 部分 |
| MessageBox L3453 | QMessageBox漸層246->215 | 確定要刪除已儲存設定「 | 部分 |
| MessageBox L3466 | QMessageBox漸層246->215 | 設定「 | 部分 |
| MessageBox L3744 | QMessageBox漸層246->215 | 處理中無法儲存，請等目前工作完成或先取消。 | 部分 |
| MessageBox L3745 | QMessageBox漸層246->215 | 目前尚無向量結果。請先依向量化精靈完成向量化。 | 部分 |
| MessageBox L3763 | QMessageBox漸層246->215 | 不能覆寫來源檔案，請換一個檔名或資料夾。 | 部分 |
| MessageBox L3775 | QMessageBox漸層246->215 | 不支援的點陣圖格式，請選 PNG、JPG、BMP 或 TIF。 | 部分 |
| MessageBox L3780 | QMessageBox漸層246->215 | 結果可能包含透明度，但所選格式不支援透明。\n請改選 PNG 匯出透明點陣圖。 | 部分 |
| MessageBox L3815 | QMessageBox漸層246->215 | 無法開啟檔案寫入：\n | 部分 |
| MessageBox L4347 | QMessageBox漸層246->215 | 請先載入圖片。 | 部分 |
| MessageBox L4374 | QMessageBox漸層246->215 | 點陣圖轉向量圖 v1.0\n繁體中文介面，單一 exe。 | 部分 |
| MessageBox L4376 | QMessageBox漸層246->215 | 確定要把所有設定、已儲存設定與最近使用清單\n還原為原廠預設嗎？ | 部分 |
| MessageBox L4453 | QMessageBox漸層246->215 | Application Language\n\nLanguage/Langue/ | 部分 |
| MessageBox L4495 | QMessageBox漸層246->215 | 名稱為空或包含非法字元。 | 部分 |
| MessageBox L4504 | QMessageBox漸層246->215 | 檢查軟體更新\n\n目前版本：v1.0（繁體中文獨立實作）\n原版此按鈕會開啟預 | 部分 |
| MessageBox L4883 | QMessageBox漸層246->215 | 名稱為空或包含非法字元。 | 部分 |
| MessageBox L4886 | QMessageBox漸層246->215 | 設定「 | 部分 |
| MessageBox L4889 | QMessageBox漸層246->215 | 設定已儲存（ | 部分 |
| MessageBox L4900 | QMessageBox漸層246->215 | 名稱為空或包含非法字元。 | 部分 |
| MessageBox L4909 | QMessageBox漸層246->215 | 名稱為空或包含非法字元。 | 部分 |
| MessageBox L4913 | QMessageBox漸層246->215 | 設定「 | 部分 |
| MessageBox L4916 | QMessageBox漸層246->215 | 設定已儲存（ | 部分 |
| MessageBox L4972 | QMessageBox漸層246->215 | 尚未設定匯出資料夾。 | 部分 |
| MessageBox L5408 | QMessageBox漸層246->215 | 圖片只能在起始頁加入。\n要回到起始頁並加入這些圖片嗎？ | 部分 |
| MessageBox L5423 | QMessageBox漸層246->215 | 圖片只能在起始頁加入。\n要回到起始頁並加入這張圖片嗎？ | 部分 |
| 開啟圖片對話框 | Open Image+格式filter清單 | GetOpenFileName原生 | 部分 |
| 另存對話框 | SaveAs filter | GetSaveFileName原生 | 部分 |
| 批次加入對話框 | 多選filter | GetOpenFileName多選 | 部分 |
| 選色對話框 | QColorDialog | ChooseColor原生 | 部分 |
| 選資料夾對話框 | Find Target Directory | SHBrowseForFolder原生 | 部分 |
| 語言對話框 | LanguageDialog漸層+五語 | MessageBox清單 | 部分 |
| 關於對話框 | About+版本/授權 | MessageBox | 部分 |
| 重置確認 | Reset Everything | MessageBox YesNo | 部分 |
| 刪除設定確認 | Delete Settings? | MessageBox YesNo | 部分 |
| 覆寫確認 | Overwrite Existing File(s)? Overwrite/Skip/Cancel | MessageBox YesNo | 部分 |
| 處理中開啟警告 | Cannot Open Image While Processing | MessageBox | 部分 |
| 透明格式警告 | Will Flatten Image/PNG提示 | MessageBox | 部分 |

### C 控件盤點

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| L2060 makeControl  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2379 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2386 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2397 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2399 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2400 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2408 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2412 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2413 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2416 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2420 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2424 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2428 label 透明邊緣的處理方式 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2429 bigBtn  | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2430 bigBtn  | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2431 bigBtn  | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2433 label 自訂壓平顏色（快速色票） | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2434 label #ffffff | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2438 smallBtn 滴管取色 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2439 smallBtn 選擇顏色 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2440 label 滑鼠移到選項上可預覽壓平結果 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2443 label 自訂調色盤 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2446 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2453 label 選擇上方顏色來變更它。 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2454 label 建議調色盤 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2455 smallBtn 新增建議調色盤 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2457 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2461 label 批次處理 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2462 bigBtn 加入圖片\n提示：可一次選多個檔案 | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2463 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2465 label 待處理檔案 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2467 smallBtn 全部清除 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2468 smallBtn 移除所選 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2469 smallBtn 開始批次 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2470 smallBtn 取消批次 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2473 label 批次紀錄 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2475 label 編輯分割 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2478 smallBtn  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2481 label 填滿：先用「取色」選目標顏色，再點區域 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2482 label 清除=刪除該區域；鉛筆=拖曳塗抹；平移=拖曳預覽 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2484 label 移除背景 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2487 smallBtn  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2490 label 擦除：點選左邊要標為背景的形狀 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2491 smallBtn 自動移除背景 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2492 label 標為背景的形狀不會出現在預覽與匯出中 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2494 bigBtn  | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2498 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2502 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2505 label 階段：準備中 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2507 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2510 label 批次：— | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2511 smallBtn ✕ 取消(&C) | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2513 label 要用多少顏色？ | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2514 bigBtn 兩種顏色\n只用兩種顏色 | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2515 bigBtn  | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2516 bigBtn  | 原版對應控件/layout | owner-draw WizardButton | OK |
| L2519 label 疑難排解：改善結果 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2520 label 結果不理想時，可從下列方式改善： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2521 smallBtn 調整細節程度 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2522 smallBtn 自訂顏色／調色盤 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2523 smallBtn 編輯分割結果 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2524 smallBtn 移除背景 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2525 smallBtn 手動挑選進階設定 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2526 smallBtn 完成，前往匯出 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2527 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2528 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2529 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2532 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2533 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2537 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2541 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2542 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2544 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2545 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2549 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2551 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2561 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2568 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2580 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2586 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2591 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2594 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2596 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2597 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2598 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2602 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2606 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2607 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2610 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2612 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2613 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2615 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2616 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2617 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2620 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2626 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2641 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2642 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2643 makeControl  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2666 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2671 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2675 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2681 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2686 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2690 makeControl  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2696 group 建議調色盤 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2697 alabel 於調色盤頁點選建議調色盤套用。 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2699 group 自訂調色盤 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2700 alabel  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2702 group 顏色模式 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2704 group 調色盤選擇 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2706 group 調色盤產生 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2707 alabel 顏色數： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2708 alabel 顏色敏感度： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2712 group 複雜度 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2713 alabel 更多分割 ←→ 更少分割 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2714 group 最小像素數 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2715 alabel 通常應保持 0。 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2716 group 抗鋸齒雜邊拒絕 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2717 alabel  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2719 group 顏色分群 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2721 group 自動更新 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2723 group 分割編輯說明 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2724 alabel  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2725 group 背景移除說明 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2726 alabel  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2728 group 平滑度 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2729 alabel 更少平滑 ←→ 更多平滑 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2730 group 偵測尖角 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2732 group 抗鋸齒引擎 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2734 group 節點數 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2735 alabel 貝茲曲線複雜度：更多節點 ←→ 更少 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2736 group 自動更新 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2738 group 改善與儲存設定 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2740 group 改善結果 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2742 alabel 可從匯出結果頁回到此頁。 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2748 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2753 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2755 COMBOBOX COMBOBOX | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2761 label 向量化設定 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2762 bcombo 縮放政策 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2763 bcombo 圖片類型 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2764 bcombo 圖片品質 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2765 bcombo 顏色模式 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2766 bcombo 顏色數 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2767 bcombo 透明度 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2768 label 匯出資料夾與檔案格式 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2770 EDIT EDIT | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2773 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2776 bcombo 匯出格式 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2779 label 已儲存的進階設定 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2780 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2782 label 批次處理紀錄 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2784 EDIT EDIT | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2790 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2793 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2796 LISTBOX LISTBOX | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2805 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2808 label 匯出資料夾： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2810 EDIT EDIT | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2813 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2817 label 檔名： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2819 EDIT EDIT | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2823 label 格式： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2825 COMBOBOX COMBOBOX | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2834 label 快速存檔 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2836 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2837 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2839 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2840 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2845 label 拖放結果 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2847 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2849 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2850 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2855 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2858 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2862 label 原始尺寸 — | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2866 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2867 EDIT EDIT | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2868 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2876 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2878 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2881 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2884 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2888 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2891 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2900 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2904 COMBOBOX COMBOBOX | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2909 label 形狀模式： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2912 label 描邊模式： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2914 label DXF 模式： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2918 label EPS 相容模式： | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2925 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2929 STATIC STATIC | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2939 makeControl  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2946 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2947 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2951 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L2952 BUTTON BUTTON | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L3645 label  | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L3708 label 已清除該區域 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
| L3711 label 已填滿該區域 | 原版對應控件/layout | 原生控件+自繪面/標籤形態近似 | 部分 |
