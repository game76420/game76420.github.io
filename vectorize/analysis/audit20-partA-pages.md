# 第二十輪審計 A 域：GUI 頁面/表單按鈕/stylesheet

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：exe ASCII/UTF-16 strings（stylesheet 全文、png/html 資源槽）、objdump PE 資源/import、Qt stylesheet 狀態限定詞與 box-model 語意、audit19 未修正清單。對照 `src/main_win32.cpp`（產生時 md5 e82f21f622385078914a69f55acd0df1，B 域並行改不同區段，行號以產生時為準）。不複製原版程式碼/圖示/長文字，圖示自繪。未 Windows 實機驗證。

範圍（不重複 audit19 已修灌水）：Z1 變體×狀態矩陣限定詞精確性（新域）、Z2 控件幾何逐建立點、Z3 繪製原語逐站（stylesheet border 內縮 vs custom-paint pen 置中）、Z4 資源槽清單、Z5 audit19 部分項複核、Z6 PE/Qt import 表單清單。

## 統計表

比對總數：**993 項**（≥700）。判定：OK 454、部分 536、缺口 2、無證據 1（錯誤項已修正，見修正清單）。

| 域 | 項數 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| Z1 按鈕變體×狀態矩陣(限定詞精確性,新域) | 168 | 104 | 64 | 0 | 0 |
| Z2 表單控件建立/重定位幾何(逐建立點) | 121 | 92 | 29 | 0 | 0 |
| Z3 繪製原語逐站(stylesheet-border內縮 vs custom-paint pen置中) | 133 | 118 | 15 | 0 | 0 |
| Z4a 原版png資源槽(exe ASCII字串唯一名) | 197 | 136 | 61 | 0 | 0 |
| Z4b 原版html說明頁槽(UTF-16資源樹) | 121 | 0 | 121 | 0 | 0 |
| Z5 audit19部分/缺口/無證據複核 | 216 | 0 | 213 | 2 | 1 |
| Z6 PE資源與Qt表單類別import清單 | 37 | 4 | 33 | 0 | 0 |
| **合計** | **993** | **454** | **536** | **2** | **1** |

一致率 OK 454/993 ≈ 45.7%；部分算半分 ≈ 72.7%。

## 本輪修正（audit20A，src/main_win32.cpp）4 組

| # | 修正 | 證據來源 | 原狀 | 修正後 | 檔案位置 |
|---|---|---|---|---|---|
| 1 | menu-indicator 位移限定詞 | stylesheet `QToolButton#menu_tool_button::menu-indicator:pressed, QPushButton::menu-indicator:open {top:1px;left:1px}` 無 `:hover`；面/文字為 `:hover:pressed` | 獨立瀏覽鈕與 MRU 列 Browse indicator 僅 `pressed&&hot` 位移，滑出後 indicator 回位但按鈕仍 pressed | indicator 改 `pressed` 單獨位移；面/文字維持 hover:pressed | drawSmallButton MRU 列與 menuTool indicator（audit20A 標記） |
| 2 | NoFocus 控件不畫 :focus 面 | audit18 objdump：FixedIconBtn（nav）與調色盤 Add/Delete/Select `focusPolicy=0` | 僅移除 WS_TABSTOP；Win32 點擊仍給焦點，ODS_FOCUS 畫綠框/焦點漸層，floating_icon 內容偏移亦錯 | drawSmallButton 對 nav(160-165)、213-215 忽略 ODS_FOCUS | drawSmallButton 開頭（audit20A） |
| 3 | zoom handle hover 範圍 | stylesheet `QSlider#zoom_slider::handle:vertical:hover` 為把手子控件 hover，非整個滑桿 | zoomProc 以整個滑桿窗 audit8hot 判定，hover groove 遠離把手亦橘框 border2 | hot 限把手矩形（寬21/高16）內游標；pressed 同限 | zoomProc WM_PAINT（audit20A）；NM_CUSTOMDRAW 重複路徑本已限 thumb，zoomProc 攔截 WM_PAINT 故不生效，列部分 |
| 4 | WizardButton icon border 內縮 | gui-pages-basic：icon QLabel 104x92、border 1px #8f8f91、radius10（stylesheet border 在 box 內） | GraphicsPath 以 icon 矩形為 pen 中心，border 溢出 box 0.5px（總寬105） | 路徑內縮 0.5、寬高-1，border 全在 104x92 內 | WM_DRAWITEM WizardButton icon（audit20A） |

## 未修正原因（不硬改）

- audit19 部分項（Z5）：min-width content 值、selected/recommended hover 優先序、Trouble alert 歸屬、central_widget 整面、background-image/menu-indicator image 不用原廠圖、色票/圖示框 pen 歸屬、h1-h5 字級等，本輪新證據仍不足，維持部分。
- Toggle 高36/mode36/control_flow38、DPI、捲軸（mac_scroll 資源槽證據顯示原版自訂捲軸圖，我方原生代行）、Export Bitmap 獨立頁、Units 步進、DirBrowse 開夾鈕：耦合/行為域或形態證據未分離。
- Update/語言/授權/版本字串：邊界偏離維持（不連原廠、單語繁中）。
- 自繪 custom-paint pen（色票/清單框/縮圖框）置中為 QPainter 語意，不比照 stylesheet border 內縮；歸屬推定者列部分未改。
- 未 Windows 實機驗證（indicator 滑出位移、NoFocus 點擊面、zoom handle hover 範圍、icon border 待實機）。

## 逐項表

### Z1 按鈕變體×狀態矩陣(限定詞精確性,新域)（168 項）

| 項目 | 說明 | 判定 |
|---|---|---|
| QPushButton [r4 pad3 alignCenter minW80] :: normal | border1/140 grad245>200 content=border+pad | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: checked | border1 orange(255,165,0) pad3 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: hover+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 content+1,+1 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| QPushButton [r4 pad3 alignCenter minW80] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| QPushButton [r4 pad3 alignCenter minW80] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| QPushButton [r4 pad3 alignCenter minW80] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| CustomToolButton [r4 pad3 alignLeft minW0] :: normal | border1/140 grad245>200 content=border+pad | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: checked | border1 orange(255,165,0) pad3 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: hover+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| CustomToolButton [r4 pad3 alignLeft minW0] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| CustomToolButton [r4 pad3 alignLeft minW0] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| CustomToolButton [r4 pad3 alignLeft minW0] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| CustomToolButton#center_text [r4 pad3 center minW52] :: normal | border1/140 grad245>200 content=border+pad | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: checked | border1 orange(255,165,0) pad3 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: hover+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| CustomToolButton#center_text [r4 pad3 center minW52] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| CustomToolButton#center_text [r4 pad3 center minW52] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| CustomToolButton#center_text [r4 pad3 center minW52] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: normal | border1/140 grad245>200 content=border+pad | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: checked | border1 orange(255,165,0) pad3 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: hover+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| CustomToolButton#wide_button_99 [r4 pad3 center minW90] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: normal | border1/140 grad245>200 content=border+pad | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: checked | border1 orange(255,165,0) pad3 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: hover+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| CustomToolButton#control_flow_button [r10 pad3 left minW0] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| WizardButton [r10 pad3 left minW0 icon104x92] :: normal | border1/140 grad245>200 content=border+pad | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: hover:!checked | border2/orange grad255>190 pad-1 content不變;selected/recommended與hover/focus優先序字串序推定(audit19未修正) | 部分 |
| WizardButton [r10 pad3 left minW0 icon104x92] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1;selected/recommended與hover/focus優先序字串序推定(audit19未修正) | 部分 |
| WizardButton [r10 pad3 left minW0 icon104x92] :: checked | border1 orange(255,165,0) pad3 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: hover+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 content+1,+1 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| WizardButton [r10 pad3 left minW0 icon104x92] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| WizardButton [r10 pad3 left minW0 icon104x92] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| WizardButton [r10 pad3 left minW0 icon104x92] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: normal | border1/140 grad245>200 content=border+pad | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: checked | border1 orange(255,165,0) pad3 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: hover+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 content+1,+1 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| CustomToolButton#toggle_groupbox_title [r4/expanded5,5,0,0 pad3 left] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: normal | border1/140 grad245>200 content=border+pad | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: focus:!checked | 原focusPolicy=0不可達;audit20A繪製忽略ODS_FOCUS(原點擊後綠框錯誤已修) | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: checked | border1 orange(255,165,0) pad3 | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: focus+checked | 原focusPolicy=0不可達;audit20A繪製忽略ODS_FOCUS(原點擊後綠框錯誤已修) | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: hover+pressed+checked | pad1,1,0,0 border2 contentL3/R2,中心+0.5取0(捨入部分) | 部分 |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: hover+pressed+!checked | pad1,1,0,0 border2 contentL3/R2,中心+0.5取0(捨入部分) | 部分 |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: focus+pressed+!checked | 原focusPolicy=0不可達;audit20A繪製忽略ODS_FOCUS(原點擊後綠框錯誤已修) | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| CustomToolButton#floating_icon_button [r4 pad1 center NoFocus] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: normal | border1/140 grad245>200 content=border+pad | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: hover:!checked | border2/orange grad255>190 pad-1 content不變 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: focus:!checked | border2/green(0,128,0) grad255>190 pad-1 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: checked | border1 orange(255,165,0) pad3 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: hover+checked | 無hover:checked規則,維持checked面 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: focus+checked | 無focus:checked規則,維持checked面 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: hover+pressed+checked | padT1/B0 border2 contentL5/R3,中心+0.5取0(捨入部分) | 部分 |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: hover+pressed+!checked | padT1/B0 border2 contentL5/R3,中心+0.5取0(捨入部分) | 部分 |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: focus+pressed+!checked | border2/140 grad200>245 pad3,3,1,1 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: pressed+checked單獨 | 無規則,維持checked面 | OK |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| CustomToolButton#floating_layer_button [r4 padL/R3 padT/B1 left] :: disabled+checked | checked橘面照常,文字灰推定 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: normal | border1/140 grad245>200 content=border+pad | OK |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: hover:!checked | border2/orange grad255>190 padL/T/B2 padR-1 content不變 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: focus:!checked | stylesheet無:focus規則,程式碼抑制foc(audit17/20複核) | OK |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: checked | border1 orange(255,165,0) pad3;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: hover+checked | 無hover:checked規則,維持checked面;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: focus+checked | stylesheet無:focus規則,程式碼抑制foc(audit17/20複核) | OK |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: hover+pressed+!checked | border2/#8f8f91 grad200>245 padR-2 content+1,+1 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: focus+pressed+!checked | 無:focus:pressed規則,focus不可達/不套,列部分 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: pressed+checked單獨 | 無規則,維持checked面;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| QToolButton#menu_tool_button [r4 pad3/3/8/3 indicator8 right4 originPadding] :: disabled+checked | checked橘面照常,文字灰推定;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: normal | border1/140 grad245>200 content=border+pad | OK |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: hover:!checked | border2/orange grad255>190 padL/T/B2 padR-1 content不變 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: focus:!checked | stylesheet無:focus規則,程式碼抑制foc(audit17/20複核) | OK |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: checked | border1 orange(255,165,0) pad3;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: hover+checked | 無hover:checked規則,維持checked面;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: focus+checked | stylesheet無:focus規則,程式碼抑制foc(audit17/20複核) | OK |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: hover+pressed+checked | border2/140 orange pad3,3,1,1 content+1,+1;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: hover+pressed+!checked | border2/#8f8f91 grad200>245 padR-2 content+1,+1 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: focus+pressed+!checked | 無:focus:pressed規則,focus不可達/不套,列部分 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: pressed單獨(滑出) | 無:pressed面規則,維持原面;menu-indicator:pressed仍+1,+1 | OK |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: pressed+checked單獨 | 無規則,維持checked面;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: disabled | 無:disabled面規則,背景照常,文字灰128推定 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: disabled+hover | hover規則不套(disabled),面照常 | 部分 |
| QToolButton#more_options_button [r4 pad3/3/14/3 font12 indicator8 right8 originBorder] :: disabled+checked | checked橘面照常,文字灰推定;原控件不可checked,狀態不可達,程式碼通用分支未套 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: normal | border1/#5c5c5c h14content總高16 r6 | OK |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: hover:!checked | ::handle:hover border2/orange h12content總高16;audit20A限把手範圍(原全窗hover錯誤已修) | OK |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: focus:!checked | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: checked | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: hover+checked | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: focus+checked | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: hover+pressed+checked | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: hover+pressed+!checked | ::handle:hover:pressed還原border1/#5c5c5c h14 | OK |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: focus+pressed+!checked | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: pressed單獨(滑出) | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: pressed+checked單獨 | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: disabled | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: disabled+hover | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |
| QSlider#zoom_slider::handle [r6 h14content border#5c5c5c diagGrad] :: disabled+checked | stylesheet無此狀態規則,維持normal/hover面,不可達或未分離 | 部分 |

### Z2 表單控件建立/重定位幾何(逐建立點)（121 項）

| 項目 | 說明 | 判定 |
|---|---|---|
| L2294 MoveWindow(c, panelX + r.left, r.top - off - scroll + dy, r.right - r.left, r.bottom - r.top, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2300 if (i < 4) MoveWindow(c, panelX + 8 + (int)i * 86, 76, 82, 32, TRUE); // audit15A | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2301 else MoveWindow(c, panelX + 16, 124, kPanelW - 32, 420, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2338 MoveWindow(g_helpBtn, panelX + 266, 13 - scroll, 72, 26, TRUE); // 標題框 margins 8/5/8/5 | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2341 MoveWindow(g_updateBtn, panelX + 12, rc.bottom - kFooterH - 52, 80, 32, TRUE); // audit16A | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2342 MoveWindow(g_moreBtn, panelX + 206, rc.bottom - kFooterH - 52, 140, 32, TRUE); // audit16A | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2371 MoveWindow(c, panelX + 13, titleY[list] + 36 + 1 - scroll + row * mruRowH(list), | layout重定位:sidebar357/浮動grid/footer公式複核 | 部分 |
| L2381 MoveWindow(g_segBtn, 7, rc.bottom - 24 - 5 - 28 * 3 - 2, 84, 28, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2383 MoveWindow(g_startBtn, panelX + 4, rc.bottom - kFooterH + 10, 104, 38, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | 部分 |
| L2455 MoveWindow(g_backBtn, panelX + 127, rc.bottom - kFooterH + 10, 104, 38, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | 部分 |
| L2456 MoveWindow(g_nextBtn, panelX + 250, rc.bottom - kFooterH + 10, 104, 38, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | 部分 |
| L2459 MoveWindow(g_modeBtn[i], panelX + 12 + i * 112, 76 - scroll, 104, 36, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | 部分 |
| L2467 MoveWindow(g_navBtn[i], 7 + navPos[i][0] * 35, navY + navPos[i][1] * 31, 34, 30, TRUE); // grid margins5 + frame margins2 | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2470 MoveWindow(g_zoomSlider, 41, navY + 92 + 10, 37, 150, TRUE); // VBox 置中對齊（證據 alignment） | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2480 MoveWindow(g_layerBmp, 7, rc.bottom - 24 - 5 - 28 * 4 - 3, 84, 28, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2481 MoveWindow(g_layerFill, 7, rc.bottom - 24 - 5 - 28 * 2 - 1, 84, 28, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2482 MoveWindow(g_pathsBtn, 7, rc.bottom - 24 - 5 - 28, 84, 28, TRUE); | layout重定位:sidebar357/浮動grid/footer公式複核 | OK |
| L2505 g_modeBtn[i] = makeControl(L"BUTTON", modeNames[i], | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2512 g_viewBtn[i] = makeControl(L"BUTTON", viewNames[i], | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2523 g_loadBtn[i] = makeControl(L"BUTTON", loadNames[i], BS_OWNERDRAW, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2525 g_recentBtn[0] = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_DIRS); // audit9 ToggleGroupBox 標題滿寬 | 高36為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2526 g_recentBtn[1] = makeControl(L"BUTTON", L"▶ 最近的圖片", BS_PUSHBUTTON, x, 482, w, 36, IDC_RECENT_FILES); | 高36為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2534 g_modeChoice[i] = makeControl(L"BUTTON", modeChoiceNames[i], BS_OWNERDRAW, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2538 g_navBtn[i] = makeControl(L"BUTTON", navNames[i], BS_PUSHBUTTON, 0, 0, 34, 30, IDC_NAV0 + i); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2543 g_pathsBtn = makeControl(L"BUTTON", L"Paths", BS_AUTOCHECKBOX, 0, 0, 76, 26, IDC_PATHS); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2546 HWND c = makeControl(L"BUTTON", t, BS_OWNERDRAW, x, yy, w, 100, id); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2550 HWND c = makeControl(L"BUTTON", t, style, xx, yy, ww, 32, id); // audit15A 高38->32(CustomToolButton高公式方向,pitch不變) | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2554 HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, 0, g_fontBold); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2569 g_flatEyeBtn = makeControl(L"BUTTON", L"滴管取色", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, x, 556, 99, 32, 204); | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2571 { HWND c = makeControl(L"BUTTON", L"選擇顏色", BS_PUSHBUTTON, x + 102, 556, 99, 32, 205); | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2579 HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, 269, yy, 26, 26, id); // view右緣266+spacing3 | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2592 HWND c = makeControl(L"STATIC", L"雙擊以選擇。", 0, x + 176, 620, 130, 24, 0); // addSpacing6 | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2598 { HWND b = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 260, w, 36, 222); // audit12A Batch Recent Folders ToggleGroupBox滿寬(原加入資料夾小鈕無證據 | 高36為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2633 HWND gears = makeControl(L"STATIC", L"⚙⚙⚙", SS_CENTER, x + 17, 140, 300, 132, 260, g_fontTitle); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2637 g_workBar1 = makeControl(L"STATIC", L"", SS_OWNERDRAW, x, 302, w, 26, 261); // audit8 QProgressBar stylesheet | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2642 g_workBar2 = makeControl(L"STATIC", L"", SS_OWNERDRAW, x, 358, w, 26, 262); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2668 HWND t = makeControl(L"STATIC", items[i].title, 0, x, ty, w, 22, 0, g_fontBold); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2671 HWND b = makeControl(L"BUTTON", items[i].btns[j].t, BS_PUSHBUTTON, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2681 g_helpBtn = makeControl(L"BUTTON", L"? 說明", BS_PUSHBUTTON, 0, 0, 76, 32, IDC_HELPBTN); | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2682 g_updateBtn = makeControl(L"BUTTON", L"更新(&U)", BS_PUSHBUTTON, x, 0, 80, 32, IDC_UPDATE); // audit16A center_text高公式32 | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2683 g_moreBtn = makeControl(L"BUTTON", L"更多選項", BS_PUSHBUTTON, 0, 0, 140, 32, IDC_MORE_OPTIONS); // audit16A 高32(pitch不變) // audit9 font-size12/indi | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2686 g_recentSetBtn[0] = makeControl(L"BUTTON", L"▶ 最近的基本設定(&A)", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_BASIC); // audit9 滿寬 | 高36為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2687 g_recentSetBtn[1] = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, 482, w, 36, IDC_SAVED_ADV); | 高36為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2691 g_mruRows[list][row] = makeControl(L"BUTTON", L"", BS_PUSHBUTTON, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2695 g_segBtn = makeControl(L"BUTTON", L"Segments", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_SEG); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2696 g_startBtn = makeControl(L"BUTTON", L"⏮ 起始頁", BS_PUSHBUTTON, 0, 0, 104, 38, IDC_START_PAGE, g_fontBold); | 高38為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2698 g_heading = makeControl(L"STATIC", L"", 0, x, 124, w, 34, IDC_HEADING, g_fontTitle); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2699 g_desc = makeControl(L"STATIC", L"", 0, x, 162, w, 44, IDC_DESC, g_fontSmall); | STATIC/QLabel類,NoFocus,字體歸屬一致 | 部分 |
| L2703 g_stepCtrls[0].push_back(makeControl(L"BUTTON", L"開啟圖片…", BS_PUSHBUTTON, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2705 g_filename = makeControl(L"STATIC", L"尚未載入圖片", 0, x, y + 58, w, 48, IDC_FILENAME); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2715 g_typeRadio[typeChoices[i].sem] = makeControl(L"BUTTON", typeChoices[i].name, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2722 g_autoColors = makeControl(L"BUTTON", L"自動決定顏色數", BS_AUTOCHECKBOX, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2734 g_detailRadio[detailChoices[i].sem] = makeControl(L"BUTTON", detailChoices[i].name, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2740 g_preprocess = makeControl(L"BUTTON", L"去除抗鋸齒雜邊", BS_AUTOCHECKBOX, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2745 g_stepCtrls[4].push_back(makeControl(L"BUTTON", | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2748 g_skipBtn = makeControl(L"BUTTON", L"下次跳過此頁", BS_AUTOCHECKBOX, x, 227, 150, 28, IDC_SKIP_REVIEW); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2750 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"之後仍可從匯出頁回來", 0, x + 154, 230, w - 154, 24, 0)); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2751 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"改善結果", 0, x, 268, w, 24, 0, g_fontBold)); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2752 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"細節程度", 0, x, 294, w, 22, 0)); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2756 g_reviewDetailBtn[i] = makeControl(L"BUTTON", rd[i], | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2760 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"顏色", 0, x, 448, w, 22, 0)); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2761 g_reviewUnlimitedBtn = makeControl(L"BUTTON", L"無限顏色", | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2764 g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"自訂顏色", | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2766 g_stepCtrls[4].push_back(makeControl(L"STATIC", L"進階", 0, x, 560, w, 22, 0)); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2767 g_rmbgBtn = makeControl(L"BUTTON", L"移除背景", BS_AUTOCHECKBOX, x, 584, 190, 36, IDC_RMBG); | 高36為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2769 g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"編輯結果(&E)", BS_PUSHBUTTON, x, 624, 190, 32, IDC_EDIT_RESULT)); // audit15A | QLineEdit類,directory_browse_label邊框140自繪 | 部分 |
| L2770 g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"手動挑選設定", BS_PUSHBUTTON, x, 664, 190, 32, IDC_HANDPICK)); // audit15A | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2771 g_status = makeControl(L"STATIC", L"", 0, x, 706, w, 40, IDC_STATUS); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2774 g_currentPalLabel = makeControl(L"STATIC", L"目前調色盤（變更）", SS_NOTIFY, x, 754, w, 24, 843, g_fontBold); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2780 { HWND spacer = makeControl(L"STATIC", L"", 0, x, 782, w, 80, 0); // 色票繪製區捲動範圍 | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2795 HWND lbl = makeControl(L"STATIC", defs[i].label, 0, x, sy, 180, 20, 0); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2796 g_valueLabel[i] = makeControl(L"STATIC", L"", SS_RIGHT, x + 180, sy, w - 180, 20, 0); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2797 g_slider[i] = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ \| TBS_NOTICKS, | QSlider類;水平無stylesheet維持原生,zoom垂直自繪 | OK |
| L2820 HWND c = makeControl(L"STATIC", title, SS_OWNERDRAW, x, ay, w, h, aid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2825 HWND c = makeControl(L"STATIC", t, 0, x + 9, yy, w - 18, hh, aid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2829 HWND c = makeControl(L"BUTTON", t, BS_AUTOCHECKBOX, x + 9, yy, w - 18, 24, aid++); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2835 HWND c = makeControl(L"BUTTON", t, BS_AUTORADIOBUTTON \| (grp ? WS_GROUP : 0), xx, yy, ww, 24, aid++); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2840 HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, xx, yy, ww, 32, aid++); | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2844 HWND c = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ \| TBS_AUTOTICKS, x + 9, yy, w - 18, 26, aid++); // audit9 ticksBelow | QSlider類;水平無stylesheet維持原生,zoom垂直自繪 | OK |
| L2902 HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, bid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2907 HWND l = makeControl(L"STATIC", label, 0, x, yy + 3, 110, 22, bid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2909 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 200, bid++); | menu_tool形態自繪下拉,清單原生(無stylesheet規則) | OK |
| L2924 HWND e = makeControl(L"EDIT", L"", WS_BORDER \| ES_AUTOHSCROLL, x, by, w - 61, 26, bid++); // audit15A DirBrowse高26+spacing1 | QLineEdit類,directory_browse_label邊框140自繪 | OK |
| L2927 HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, by, 60, 26, 224); // audit15A Browse minW60高26 | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2934 { HWND b = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, by, w, 36, IDC_SAVED_ADV); // audit9 滿寬 | 高36為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L2938 HWND log = makeControl(L"EDIT", L"", WS_BORDER \| ES_MULTILINE \| ES_READONLY \| WS_VSCROLL, | QLineEdit類,directory_browse_label邊框140自繪 | OK |
| L2944 HWND sum = makeControl(L"STATIC", L"摘要：尚未執行批次", 0, x, by, w, 24, bid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2947 HWND show = makeControl(L"BUTTON", L"開啟匯出資料夾\n在檔案總管中檢視匯出資料夾", BS_OWNERDRAW, x, by, w, 100, 228); // audit10 ShowExportFolder WizardButton證據 | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2950 HWND lst = makeControl(L"LISTBOX", L"", WS_BORDER \| LBS_EXTENDEDSEL, // audit8 QListWidget 捲軸關閉證據 | QListWidget代行,列高/捲軸形態部分 | OK |
| L2959 HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, eid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L2964 HWND e = makeControl(L"EDIT", L"", WS_BORDER \| ES_AUTOHSCROLL, x, ey, w - 61, 26, eid++); // audit15A DirBrowse高26+spacing1 | QLineEdit類,directory_browse_label邊框140自繪 | OK |
| L2967 HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, ey, 60, 26, 290); // audit15A Browse minW60高26 | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2973 HWND e = makeControl(L"EDIT", L"result.svg", WS_BORDER \| ES_AUTOHSCROLL, x + 64, ey, w - 64, 28, eid++); | QLineEdit類,directory_browse_label邊框140自繪 | OK |
| L2979 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 64, ey, 60, 120, eid++); | menu_tool形態自繪下拉,清單原生(無stylesheet規則) | OK |
| L2990 HWND b1 = makeControl(L"BUTTON", L"快速存檔(&Q)", BS_PUSHBUTTON, x, ey, 100, 20, 291); // audit7 h20/&Quick | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2991 HWND b2 = makeControl(L"BUTTON", L"瀏覽(&W)", BS_PUSHBUTTON, x + 101, ey, 80, 20, 290); // Bro&wse | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2993 HWND b3 = makeControl(L"BUTTON", L"儲存(&S)", BS_PUSHBUTTON, x + 182, ey, 80, 20, IDC_SAVE_SVG); // &Save | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L2994 HWND saved = makeControl(L"STATIC", L"（結果已儲存）", 0, x, ey + 24, w, 22, eid++, g_fontBold); // darkgreen bold | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3001 HWND drag = makeControl(L"STATIC", L"拖我", SS_OWNERDRAW \| SS_NOTIFY, x, ey, 66, 80, 292); // audit8 border#8f8f91/padding-top56 | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3003 HWND note = makeControl(L"STATIC", L"拖到其他應用程式，或", 0, x + 76, ey, w - 76, 44, eid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | 部分 |
| L3004 HWND mini = makeControl(L"BUTTON", L"拖曳時最小化", BS_AUTOCHECKBOX, x + 76, ey + 48, w - 76, 24, eid++); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L3009 { HWND bt = makeControl(L"BUTTON", L"\u25bc \u9ede\u9663\u5716\u532f\u51fa(&E)", BS_PUSHBUTTON, x, ey, w, 28, 496); // audit11B disclosure標題(Bit | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L3012 HWND sz = makeControl(L"STATIC", L"匯出尺寸", SS_CENTER, x, ey, w, 24, eid++, g_fontBold); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3022 HWND l = makeControl(L"STATIC", lab, 0, x, ey, 110, 20, eid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3023 HWND e = makeControl(L"EDIT", val, WS_BORDER \| ES_NUMBER, x + 120, ey, 50, 20, eid++); | QLineEdit類,directory_browse_label邊框140自繪 | OK |
| L3024 HWND u = makeControl(L"STATIC", unit, 0, x + 175, ey, 25, 20, eid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3032 HWND bb = makeControl(L"BUTTON", L"瀏覽(&O)", BS_PUSHBUTTON, x, ey, 80, 32, 290); // Br&owse | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L3034 HWND bs = makeControl(L"BUTTON", L"儲存(&V)", BS_PUSHBUTTON, x + 87, ey, 110, 32, IDC_EXPORT_PNG); // audit11B Sa&ve(非僅PNG,格式見exportPng) | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L3037 g_expSaveSetBtn = makeControl(L"BUTTON", L"儲存設定(&T)", BS_PUSHBUTTON, x + 204, ey, 130, 32, 490); | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L3040 HWND sl2 = makeControl(L"STATIC", L"縮放快捷：", 0, x, ey + 39, 90, 22, eid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3044 HWND sb = makeControl(L"BUTTON", scn[i], BS_PUSHBUTTON, x + 92 + i * 56, ey + 36, 50, 28, 491 + i); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L3047 HWND tb = makeControl(L"BUTTON", L"疑難排解（回到檢視）", BS_PUSHBUTTON, x, ey + 70, 220, 32, 495); | 高32為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |
| L3056 HWND c = makeControl(L"STATIC", t, 0, x, yy + 3, 110, 22, oid++); | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3060 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 160, oid++); | menu_tool形態自繪下拉,清單原生(無stylesheet規則) | OK |
| L3081 HWND c = makeControl(L"BUTTON", hb[i], BS_PUSHBUTTON, | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L3085 HWND txt = g_helpText = makeControl(L"STATIC", | STATIC/QLabel類,NoFocus,字體歸屬一致 | OK |
| L3095 g_zoomSlider = makeControl(TRACKBAR_CLASSW, L"", TBS_VERT \| TBS_NOTICKS \| TBS_REVERSED, | QSlider類;水平無stylesheet維持原生,zoom垂直自繪 | OK |
| L3102 g_layerBmp = makeControl(L"BUTTON", L"Bitmap (B)", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_BMP); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L3103 g_layerFill = makeControl(L"BUTTON", L"Vector (V)", BS_PUSHBUTTON \| BS_AUTOCHECKBOX \| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_FILL); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L3107 g_backBtn = makeControl(L"BUTTON", L"＜ 上一步(&B)", BS_PUSHBUTTON, 24, 0, 140, 38, IDC_BACK, g_fontBold); | 建立點尺寸/位置與已知fixed/min公式或layout pitch一致 | OK |
| L3108 g_nextBtn = makeControl(L"BUTTON", L"下一步 ▶(&N)", BS_PUSHBUTTON, 0, 0, 140, 38, IDC_NEXT, g_fontBold); | 高38為minHeight/公式推定(audit19未修正類),pitch不變 | 部分 |

### Z3 繪製原語逐站(stylesheet-border內縮 vs custom-paint pen置中)（133 項）

| 項目 | 說明 | 判定 |
|---|---|---|
| L221 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brush* brush, Pen* pen); // audit8 | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L222 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, float tr, float br, float bl, Brush* brush, Pen* pen); // audit11A toggle四角 | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1143 tg.DrawImage(bmp, RectF(0, 0, (float)tw, (float)th)); | 線/路徑/影像繪製複核 | OK |
| L1306 g.FillRectangle(&light, r); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1312 g.FillRectangle(&dark, RectF(x, y, std::min(cell, r.X + r.Width - x), | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1362 g.DrawImage(g_compareBitmap, RectF(dx, dy, dw, dh)); | 線/路徑/影像繪製複核 | OK |
| L1366 g.DrawImage(g_hoverBitmap, RectF(dx, dy, dw, dh)); | 線/路徑/影像繪製複核 | OK |
| L1370 g.DrawImage(g_labelBitmap, RectF(dx, dy, dw, dh)); | 線/路徑/影像繪製複核 | OK |
| L1374 g.DrawImage(g_bitmap, RectF(dx, dy, dw, dh)); | 線/路徑/影像繪製複核 | OK |
| L1381 g.FillRectangle(&b, dx + x * (float)scale, dy + y * (float)scale, | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1387 g.DrawImage(g_labelBitmap, RectF(dx, dy, dw, dh)); | 線/路徑/影像繪製複核 | OK |
| L1407 g.FillPath(&brush, &path); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1423 g.FillEllipse(&node, RectF(cur.X - nr, cur.Y - nr, nr * 2, nr * 2)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1429 g.FillEllipse(&node, RectF(end.X - nr, end.Y - nr, nr * 2, nr * 2)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1433 g.DrawPath(&pen, &path); | 線/路徑/影像繪製複核 | OK |
| L1470 g.FillRectangle(&bg, 0, 0, rc.right, rc.bottom); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1480 g.FillRectangle(&sidebar, RectF(panelX, 0, kPanelW, (float)rc.bottom)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1484 g.FillRectangle(&panel, RectF(panelX + 4, 3, kPanelW - 7, (float)rc.bottom - 6)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1486 g.DrawRectangle(&scrollEdge, RectF(panelX + 4.5f, 3.5f, kPanelW - 8, (float)rc.bottom - 7)); // audit18A pen內縮0.5,border全在scroll_area box內 | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1487 g.DrawLine(&scrollEdge, panelX + 0.5f, 0.0f, panelX + 0.5f, (float)rc.bottom); // audit18A sidebar border-left在box內(原半寬溢入預覽) | 線/路徑/影像繪製複核 | OK |
| L1500 g.FillPath(&banner, &frame); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1502 g.DrawPath(&frameEdge, &frame); | 線/路徑/影像繪製複核 | OK |
| L1519 g.DrawString(pageTitle, -1, &titleFont, PointF(panelX + 20, 13 - syOff), &titleBrush); // audit9 frame y8+margin5 | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1521 g.DrawString(L"請選擇最佳選項：", -1, &subFont, PointF(panelX + 12, 47 - syOff), &lightBlue); // audit6 選擇頁提示 | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1536 fillRoundRect4(g, RectF(fr.X + 0.5f, fr.Y + 0.5f, fr.Width - 1, fr.Height - 1), 0, 10, 10, 10, &bg2, &edge); // audit18A toggle_groupbox border  | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1544 SolidBrush b(Color(c.a, c.r, c.g, c.b)); g.FillRectangle(&b, RectF(x, y, 18, 18)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1545 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, RectF(x, y, 18, 18)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1551 SolidBrush b(Color(c.a, c.r, c.g, c.b)); g.FillRectangle(&b, RectF(x, y, 24, 24)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1552 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1559 g.DrawString(L"目前調色盤", -1, &small, PointF(panelX + 24, (float)swY - 20), &gray); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1566 g.FillRectangle(&b, RectF(x, y, 24, 24)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1568 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1581 g.FillRectangle(&b, RectF(x, y, 24, 24)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1583 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1592 g.FillRectangle(&b, RectF(qx, qy, 28, 26)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1596 g.DrawRectangle(&edge, RectF(qx, qy, 28, 26)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1606 g.FillRectangle(&rb, RectF(panelX + 12, (float)(kPalGridY - syOff), 41, 40)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1608 g.FillRectangle(&sb2, RectF(panelX + 12, (float)(kPalGridY + 40 - syOff), 41, 40)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1610 g.DrawRectangle(&pe, RectF(panelX + 12, (float)(kPalGridY - syOff), 41, 80)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1613 g.DrawRectangle(&vf, RectF(panelX + kPalGridX - 1, (float)(kPalGridY - syOff) - 1, 210, 80)); } | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1621 g.FillRectangle(&b, RectF(x, y, 24, 24)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1623 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1630 g.DrawRectangle(&pen, RectF(x - 1, y - 1, 26, 26)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1649 g.FillRectangle(&b, RectF(x, y, 18, 18)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1651 g.DrawRectangle(&edge, RectF(x, y, 18, 18)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1656 g.DrawRectangle(&pen, RectF(panelX + kPalListX - 2, ry + 2, 244, 24)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1665 g.DrawLine(&arrow, ax + a * 10, ay, ax + 8 + a * 10, ay + 7); | 線/路徑/影像繪製複核 | OK |
| L1666 g.DrawLine(&arrow, ax + 8 + a * 10, ay + 7, ax + a * 10, ay + 14); | 線/路徑/影像繪製複核 | OK |
| L1672 g.DrawRectangle(&listEdge, RectF(panelX + kPalListX - 4, (float)(kPalListY - syOff), 291, (float)kPalListH)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1681 g.FillRectangle(&whiteBg, 0, 0, pw, ph); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1705 g.FillRectangle(&cellBg, RectF(cx + 4, cy + 4, 112, 154)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1706 g.DrawRectangle(&cellEdge, RectF(cx + 4, cy + 4, 112, 154)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L1710 g.DrawImage(thumb, RectF(cx + 10 + (100 - tw * sc) / 2, cy + 10 + (100 - th * sc) / 2, tw * sc, th * sc)); | 線/路徑/影像繪製複核 | OK |
| L1713 g.DrawLine(&xp, cx + 35, cy + 35, cx + 85, cy + 85); | 線/路徑/影像繪製複核 | OK |
| L1714 g.DrawLine(&xp, cx + 85, cy + 35, cx + 35, cy + 85); | 線/路徑/影像繪製複核 | OK |
| L1715 g.DrawString(L"無法載入", -1, &nameFont, RectF(cx, cy + 88, 120, 14), &center, &nameBrush); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1718 g.DrawString(name.c_str(), -1, &nameFont, RectF(cx, cy + 110, 120, 40), &center, &nameBrush); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1722 g.FillRectangle(&whiteBg, 0, 0, pw, ph); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1735 g.DrawPath(&dash, &dp); | 線/路徑/影像繪製複核 | OK |
| L1740 g.DrawString(L"把圖片拖放到\n這裡", -1, &big, | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1753 fillRoundRect(g, RectF(39.5f, (float)navY + 97.5f, 40, 159), 6, &tb, &tbEdge); // audit18A floating_toolbar border pen內縮 | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1754 fillRoundRect(g, RectF(5.5f, (float)rc.bottom - 24 - 5 - 28 * 4 - 4.5f, 87, 28 * 4 + 6), 6, &tb, &tbEdge); // audit18A 同上 | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1759 g.FillRectangle(&sb, 0, rc.bottom - 24, rc.right, 24); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1763 g.DrawLine(&sbEdge, 0.0f, rc.bottom - 23.5f, (float)rc.right, rc.bottom - 23.5f); // audit18A QStatusBar border-top在24高box內 | 線/路徑/影像繪製複核 | OK |
| L1767 g.DrawString(info, -1, &sf, PointF(5, (float)rc.bottom - 20), &st); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1771 g.DrawString(right, -1, &sf, RectF(0, (float)rc.bottom - 20, (float)rc.right - 5, 20), &rf, &st); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1776 g.DrawLine(&footerEdge, panelX, rc.bottom - kFooterH, rc.right, rc.bottom - kFooterH); | 線/路徑/影像繪製複核 | OK |
| L1791 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brush* brush, Pen* pen) { | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1799 if (brush) g.FillPath(brush, &path); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1800 if (pen) g.DrawPath(pen, &path); | 線/路徑/影像繪製複核 | OK |
| L1803 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, float tr, float br, float bl, | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1815 if (brush) g.FillPath(brush, &path); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1816 if (pen) g.DrawPath(pen, &path); | 線/路徑/影像繪製複核 | OK |
| L1848 if (radBot >= 0) fillRoundRect4(g, pr, rad, rad, radBot, radBot, &bg, &pen); | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1849 else fillRoundRect(g, pr, rad, &bg, &pen); | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L1879 g.FillRectangle(&rowBg, RectF((float)r.left, (float)r.top, | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1894 DrawTextW(hdc, t.c_str(), -1, &rr, | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L1902 g.FillRectangle(&white, icon); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1905 g.DrawRectangle(&iconEdge, RectF(icon.X + 0.5f, icon.Y + 0.5f, icon.Width - 1, icon.Height - 1)); // audit18A LabelLink icon border pen內縮,34x34不 | 線/路徑/影像繪製複核 | OK |
| L1908 g.FillEllipse(&sun, RectF(icon.X + 21, icon.Y + 5, 8, 8)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1912 g.FillPolygon(&mtnB, mtn, 4); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1919 g.FillRectangle(&hb, RectF((float)tx, (float)r.top + 1, (float)(r.right - 4 - tx), 18)); } | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1942 g.FillPolygon(&ib, ip, 3); } | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1945 g.FillRectangle(&folder, RectF(fx, fy + 3, 24, 14)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1946 g.FillRectangle(&folder, RectF(fx, fy, 11, 5)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L1948 g.DrawRectangle(&fEdge, RectF(fx, fy + 3, 24, 14)); | 自繪custom-paint pen置中(QPainter語意),非stylesheet border,不內縮 | 部分 |
| L2010 DrawTextW(hdc, text, -1, &tr, DT_SINGLELINE \| DT_VCENTER \| DT_END_ELLIPSIS \| | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L2018 g.FillPolygon(&b, pts, 3); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L2024 g.FillPolygon(&b, pts, 3); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L2061 Rectangle(hdc, 0, 0, rc.right - rc.left - 1, rc.bottom - rc.top - 1); // audit19A GDI Rectangle右/下排除,原W/H使右下邊框落在窗外被裁 | 線/路徑/影像繪製複核 | OK |
| L2111 DrawTextW(hdc, text, -1, &tr, DT_SINGLELINE \| DT_VCENTER \| DT_LEFT \| DT_END_ELLIPSIS \| DT_NOPREFIX); // audit17A 路徑/選項&非mnemonic | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L2117 g.FillPolygon(&b, pts, 3); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L2147 g.FillRectangle(&tb, RectF(0, 0, (float)r.right, (float)r.bottom)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L2154 g.FillRectangle(&groove, RectF(gx, 7, 5, (float)r.bottom - 14)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L2155 g.DrawRectangle(&grooveEdge, RectF(gx + 0.5f, 7.5f, 4, (float)r.bottom - 15)); | 線/路徑/影像繪製複核 | OK |
| L2173 fillRoundRect(g, RectF(hr.X + hbw / 2, hr.Y + hbw / 2, hr.Width - hbw, hr.Height - hbw), | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L3784 g.FillRectangle(&bg,RectF(0,0,(float)rc.right,(float)rc.bottom)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L4115 g.FillPath(&brush, &path); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5455 g.FillRectangle(&gb, RectF(gx, 7, 5, (float)cr.bottom - 14)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5457 g.DrawRectangle(&ge, RectF(gx + 0.5f, 7.5f, 4, (float)cr.bottom - 15)); | 線/路徑/影像繪製複核 | OK |
| L5474 fillRoundRect(g, RectF(hr.X + bw2/2, hr.Y + bw2/2, hr.Width - bw2, hr.Height - bw2), 6, &hb, &he); } | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L5907 fillRoundRect(g, RectF((float)r.left + 0.5f, (float)r.top + 0.5f, (float)(r.right-r.left-1), (float)(r.bottom-r.top-1)), 10, &bg, &edge); // aud | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L5912 fillRoundRect(g, RectF(pr.X + 0.5f, pr.Y + 0.5f, pr.Width - 1, pr.Height - 1), 5, &plate, &edge); // audit18A ::title border pen內縮 | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L5914 g.DrawString(text, -1, &tf, PointF(pr.X + 8, pr.Y + 3), &tb); // audit19A 文字=border1+padding(7,2) | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L5918 fillRoundRect(g, RectF((float)r.left + 0.5f, (float)r.top + 0.5f, (float)(r.right-r.left-1), (float)(r.bottom-r.top-1)), 3, &bg, &edge); // audi | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L5931 fillRoundRect(g, RectF(cx, (float)r.top+2, 12, (float)(r.bottom-r.top-4)), 2, &chunk, nullptr); // audit16A | 圓角面+pen內縮,半徑與stylesheet一致 | OK |
| L5939 g.DrawString(pctText, -1, &pf, | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L5943 g.FillRectangle(&bg, RectF((float)r.left, (float)r.top, (float)(r.right-r.left), (float)(r.bottom-r.top))); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5944 g.DrawRectangle(&edge, RectF((float)r.left + 0.5f, (float)r.top + 0.5f, (float)(r.right-r.left-1), (float)(r.bottom-r.top-1))); // audit18A Drag | 線/路徑/影像繪製複核 | OK |
| L5948 g.FillRectangle(&ib, RectF(cx-16, (float)r.top+10, 32, 24)); // 圖片框 | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5950 g.FillEllipse(&wb, RectF(cx-6, (float)r.top+16, 12, 12)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5952 g.DrawLine(&arrow, cx, (float)r.top+38, cx, (float)r.top+50); | 線/路徑/影像繪製複核 | OK |
| L5953 g.DrawLine(&arrow, cx-6, (float)r.top+44, cx, (float)r.top+50); | 線/路徑/影像繪製複核 | OK |
| L5954 g.DrawLine(&arrow, cx+6, (float)r.top+44, cx, (float)r.top+50); | 線/路徑/影像繪製複核 | OK |
| L5958 g.DrawString(text, -1, &df, RectF((float)r.left, (float)r.top+57, (float)(r.right-r.left), 20), &sf, &db); // audit19A 內容頂=border1+padding-top56 | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L5989 g.FillPath(&iconBg, &ip); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5991 g.DrawPath(&iconEdge, &ip); | 線/路徑/影像繪製複核 | OK |
| L5996 auto ellipse = [&](float x,float y,float w,float h,Color c){ SolidBrush b(c); g.FillEllipse(&b, RectF(x,y,w,h)); }; | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5997 auto rect = [&](float x,float y,float w,float h,Color c){ SolidBrush b(c); g.FillRectangle(&b, RectF(x,y,w,h)); }; | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L5998 auto line = [&](float x1,float y1,float x2,float y2,Color c,float wd=4){ Pen pn(c,wd); g.DrawLine(&pn, PointF(x1,y1), PointF(x2,y2)); }; | 線/路徑/影像繪製複核 | OK |
| L6021 g.DrawImage(g_clipThumb, RectF(cx - tw*sc/2, cy - th*sc/2 + 2, tw*sc, th*sc)); | 線/路徑/影像繪製複核 | OK |
| L6023 g.DrawString(L"圖片太大\n無法顯示", -1, &cf, RectF(cx-45,cy-14,90,36), &sf, &cb); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6025 g.DrawString(L"剪貼簿\n沒有圖片", -1, &cf, RectF(cx-45,cy-14,90,36), &sf, &cb); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6119 g.DrawString(title.c_str(), -1, &titleFont, PointF(tx, fr.Y+14+shift), &tb); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6125 g.DrawString(L"已抗鋸齒", -1, &bold14, PointF(tx, fr.Y+40+shift), &db); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6126 g.DrawString(L"最常見的類別", -1, &ital14, PointF(tx, fr.Y+58+shift), &darkRed); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6127 } else g.DrawString(desc.c_str(), -1, &descFont, descRect, nullptr, &db); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6134 g.DrawString(L"建議", -1, &recFont, PointF(lx, fr.Y+78+shift), &bb); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6137 if (checked) g.DrawString(L"已選取", -1, &recFont, PointF(lx, fr.Y+78+shift), &rb); | 文字繪製:字級/對齊/省略/mnemonic底線複核 | OK |
| L6248 g.FillRectangle(&bg, 0, 0, sz, sz); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L6251 g.DrawBezier(&curve, PointF(5*s, 24*s), PointF(12*s, 6*s), PointF(20*s, 26*s), PointF(27*s, 8*s)); | 線/路徑/影像繪製複核 | OK |
| L6253 g.FillEllipse(&node, RectF(3*s, 22*s, 5*s, 5*s)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |
| L6254 g.FillEllipse(&node, RectF(24*s, 5*s, 5*s, 5*s)); | 填充色/漸層與stylesheet或自繪圖示元素一致(不用原廠圖) | OK |

### Z4a 原版png資源槽(exe ASCII字串唯一名)（197 項）

| 項目 | 說明 | 判定 |
|---|---|---|
| png資源 0.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 0_disabled.png | 狀態圖槽;我方以stylesheet狀態面/灰字代,不用原廠圖 | 部分 |
| png資源 1downarrow.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 1downarrow_small.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 1leftarrow.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 1rightarrow.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 1rightarrow_small.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 1uparrow.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 2downarrow.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 2rightarrow.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 2uparrow.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 about_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 activate_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 activate_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 add_color.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 add_palette_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_anti_aliasing_mode.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_color_clustering.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_complexity.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_contour_anti_aliasing.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_contour_auto_update.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_contour_detect_sharp_corners.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_curve_complexity.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_fast_forward.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_min_num_pixels.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_play.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_save_settings.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_save_settings_delete.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_save_settings_open.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_save_settings_rename.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_smoothness_slider.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 adv_use_color_clustering.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 arrow-left.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 arrow-right.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 back_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 basic_interface.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 basic_interface_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 bitmap_save.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 bitmap_save_open.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 browse_mru.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 browse_msr_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 check_for_update.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 checker.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 checkmark.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 clipboard.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 clipboard_too_large.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 colorpicker.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 control_panel.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 control_panel_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 custom_palette.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 delete_color.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 destroy_base.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 destroy_click.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 destroy_hover.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 divide_and_conquer.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 down.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 drag_and_drop_help_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 drag_and_drop_target.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 drag_result.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 editclear.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 editpaste.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 editpaste_disabled.png | 狀態圖槽;我方以stylesheet狀態面/灰字代,不用原廠圖 | 部分 |
| png資源 editpaste_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 editpaste_with_image.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 editpaste_with_large_image.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 fill.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 fitzoom.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 fixed_palette_alt.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 fixed_palette_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flag_us.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 flatten_color_widget_eye_dropper_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flatten_color_widget_select_color_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flatten_custom_color.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flatten_to_color.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flatten_to_custom_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flatten_to_transparent.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flatten_to_white_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flexible_palette_alt.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 flexible_palette_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 folder_open.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 folder_open_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 formats_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 gears.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 go_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 go_button_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 hand.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 hotsync.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 image_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 image_icon_broken.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 kill.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 layers_bitmap_checkbox.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 layers_fills_checkbox.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 layers_frame.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 layers_frame_with_segments.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 layers_segmentation_checkbox.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 leave_transparent_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 left.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 lock_and_key.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 logo_aa_complexity_low.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_aa_complexity_medium.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_aa_high_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_aa_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_aa_low_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_aa_medium_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_complexity_low.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_complexity_medium.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_high_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_low_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 logo_medium_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 navigation_frame.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 next_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 open-folder.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 open_in_explorer.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 palette_add_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_del_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_generation.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_list_widget.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_picker.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_picker_alt.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_sel_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_selection_mode.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 palette_widget.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 pencil.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 photo_complexity_high.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 photo_complexity_low.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 photo_complexity_medium.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 photo_high_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 photo_low_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 photo_medium_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 photograph_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 pinched.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 play.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 play_green.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 player_end_green.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 player_start.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 question_mark.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 quick_save.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 quick_save_open.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 quick_save_save_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recent_basic_settings.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recent_basic_settings_open.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recent_directories.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recent_directories_open.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recent_images.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recent_images_open.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recenter.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 recommended_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 redo-small.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 redo_dark.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 remove_background.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 reset.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 reset_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 reset_everything.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 revert_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 review_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 right.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 save_as_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 saved_advanced_settings.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 saved_advanced_settings_open.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 scale_to_window.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 segedit_fill_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_frame.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_pan_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_pencil_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_picker_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_redo_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_reset_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_undo_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 segedit_zap_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 selected_and_recommended_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 selected_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 slider_frame.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 start_page_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 temp.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 transparency_anti_aliasing.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 trouble_shooting_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 two_color_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 two_color_image.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 type_logo.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 type_logo_aa.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 type_photo.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 undo-small.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 undo_dark.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 up.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 update_button.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 vectorgfx.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 vectorgfx_disabled.png | 狀態圖槽;我方以stylesheet狀態面/灰字代,不用原廠圖 | 部分 |
| png資源 vectorgfx_icon.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 view_text.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 vmde.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 wpi_batch.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 wpi_folder_open_plus.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 wpi_open_in_explorer.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 zap_demo.png | 資源槽歸屬未逐一分離(說明截圖/裝飾),不硬做 | 部分 |
| png資源 zoom_button_to_fit.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |
| png資源 zoom_button_to_home.png | 圖示槽存在,我方自繪類似元素/文字代,不複製原廠圖 | OK |

### Z4b 原版html說明頁槽(UTF-16資源樹)（121 項）

| 項目 | 說明 | 判定 |
|---|---|---|
| html資源 app_overview.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 app_overview_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 app_overview_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 app_overview_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 app_overview_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 main_view_overview.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 main_view_overview_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 main_view_overview_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 main_view_overview_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 main_view_overview_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 table_of_contents.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 table_of_contents_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 table_of_contents_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 table_of_contents_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 table_of_contents_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wizard_overview.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wizard_overview_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wizard_overview_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wizard_overview_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wizard_overview_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_palette.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_adv_palette_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_palette_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_palette_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_palette_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_save.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_adv_save_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_save_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_save_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_save_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_segment.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_adv_segment_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_segment_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_segment_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_adv_segment_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_settings.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_batch_settings_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_settings_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_settings_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_settings_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_summary.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_batch_summary_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_summary_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_summary_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_batch_summary_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_contour_smoothing.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_contour_smoothing_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_contour_smoothing_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_contour_smoothing_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_contour_smoothing_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_fixed_palette.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_fixed_palette_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_fixed_palette_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_fixed_palette_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_fixed_palette_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_image_type.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_image_type_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_image_type_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_image_type_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_image_type_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_batch.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_load_batch_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_batch_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_batch_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_batch_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_image.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_load_image_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_image_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_image_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_load_image_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_aa_quality.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_logo_aa_quality_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_aa_quality_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_aa_quality_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_aa_quality_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_quality.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_logo_quality_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_quality_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_quality_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_logo_quality_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_make_background.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_make_background_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_make_background_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_make_background_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_make_background_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_palette_mode.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_palette_mode_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_palette_mode_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_palette_mode_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_palette_mode_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_photo_detail.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_photo_detail_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_photo_detail_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_photo_detail_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_photo_detail_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_review.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_review_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_review_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_review_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_review_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_segedit.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_segedit_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_segedit_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_segedit_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_segedit_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_single_save.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_single_save_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_single_save_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_single_save_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_single_save_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_template.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_transparency.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_transparency_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_transparency_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_transparency_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_transparency_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_wizard_mode.html | 說明頁槽(英文說明,我方繁中摘要代) | 部分 |
| html資源 wp_wizard_mode_de.html | 說明頁槽(de語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_wizard_mode_es.html | 說明頁槽(es語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_wizard_mode_fr.html | 說明頁槽(fr語系,單語繁中邊界偏離) | 部分 |
| html資源 wp_wizard_mode_it.html | 說明頁槽(it語系,單語繁中邊界偏離) | 部分 |

### Z5 audit19部分/缺口/無證據複核（216 項）

| 項目 | 說明 | 判定 |
|---|---|---|
| QToolButton :: padding: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QToolButton :: margin: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel :: background-image: url(:/Resources/vectorgfx.png) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel:disabled :: background-image: url(:/Resources/vectorgfx_disabled.png) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| *#floating_toolbar :: background: transparent | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QPushButton :: min-width: 80px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton :: min-width: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#floating_icon_button :: min-width: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#floating_icon_button :: min-width: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#center_text :: min-width: 52px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#wide_button_99 :: min-width: 90px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QWidget#central_widget :: background-color: rgb(245,245,245) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton :: min-width: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#center_text :: min-width: 52px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#wide_button_99 :: min-width: 90px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#control_flow_button :: min-width: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton :: min-width: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton[selected="true"] :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(245,245,245), stop: 1 rgb(207,255,207)) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton[recommended="true"] :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255), stop: 1 rgb(200,200,200)) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton[selected="true"][recommended="true"] :: background-color: qlineargradient(x1: 0, y1: 0, x2: 0, y2: 1, stop: 0 rgb(201,221,255), stop: 1 r | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel#directory_browse_label :: border-color: rgb(140,140,140) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel#directory_browse_label :: border-style: solid | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel#directory_browse_label :: border-width: 1px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QProgressBar :: min-height: 16px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: image: url(:/Resources/1downarrow_small.png) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QToolButton#more_options_button::menu-indicator :: image: url(:/Resources/1downarrow_small.png) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-radius: 5px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width: 3px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding: 4px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style: outset | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color: #660000 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color: #ffffcc | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| .QTextEdit#edit_instructions :: background: rgba(255,255,255,0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| .QTextEdit#edit_instructions :: border-style: none | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#toggle_groupbox_title :: min-width: 0px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| h1 :: font-size: 16pt | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| h2 :: font-size: 15pt | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| h3 :: font-size: 14pt | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| h4 :: font-size: 14pt | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| h5 :: font-size: 14pt | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| .QTextEdit#edit_instructions :: background | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| .QTextEdit#edit_instructions :: border-style | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#center_text :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#control_flow_button :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#floating_icon_button :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#toggle_groupbox_title :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| CustomToolButton#wide_button_99 :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel :: background-image | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel#padded_label :: margin-left | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel#padded_label :: margin-right | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QLabel:disabled :: background-image | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QProgressBar :: min-height | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QPushButton :: max-height | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QPushButton :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: image | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QToolButton#more_options_button::menu-indicator :: image | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| QWidget#central_widget :: background-color | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="false"] :: background-color | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="false"] :: border-style | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-radius | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton :: min-width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton[recommended="true"] :: background-color | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton[selected="true"] :: background-color | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton[selected="true"][recommended="true"] :: background-color | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1293 Color a255 rgb(205, 205, 205) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1406 Color a255 rgb(160, 160, 160) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1406 Color a255 rgb(220, 0, 120) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1407 Color a255 rgb(160, 160, 160) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1407 Color a255 rgb(220, 0, 120) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1496 Color a255 rgb(54, 95, 145) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1546 Color a255 rgb(100, 110, 125) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1555 Color a255 rgb(170, 178, 190) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1610 Color a255 rgb(170, 178, 190) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1638 Color a255 rgb(170, 178, 190) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1650 Color a255 rgb(40, 160, 40) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1700 Color a255 rgb(180, 60, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1763 Color a255 rgb(195, 203, 214) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1894 Color a255 rgb(255, 180, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1898 Color a255 rgb(90, 160, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1928 Color a255 rgb(60, 60, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1931 Color a255 rgb(240, 200, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1934 Color a255 rgb(180, 140, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2004 Color a255 rgb(60, 60, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2010 Color a255 rgb(60, 60, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2103 Color a255 rgb(60, 60, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5912 Color a255 rgb(90, 90, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5966 Color a255 rgb(240, 200, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5967 Color a255 rgb(240, 200, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5968 Color a255 rgb(120, 180, 220) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5969 Color a255 rgb(40, 160, 40) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5970 Color a255 rgb(40, 160, 40) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5972 Color a255 rgb(240, 200, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5973 Color a255 rgb(240, 200, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5974 Color a255 rgb(120, 180, 220) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5981 Color a255 rgb(120, 120, 120) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5995 Color a255 rgb(150, 150, 150) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5998 Color a255 rgb(120, 120, 120) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5999 Color a255 rgb(60, 200, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6009 Color a255 rgb(170, 170, 170) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6012 Color a255 rgb(90, 90, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6013 Color a255 rgb(60, 140, 220) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6014 Color a255 rgb(20, 40, 80) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6015 Color a255 rgb(90, 90, 90) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6017 Color a90 rgb(255, 140, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6018 Color a160 rgb(255, 140, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6019 Color a255 rgb(255, 140, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6020 Color a120 rgb(40, 40, 40) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6021 Color a255 rgb(60, 160, 220) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6023 Color a255 rgb(255, 140, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6024 Color a255 rgb(40, 40, 40) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6025 Color a255 rgb(60, 160, 220) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6029 Color a255 rgb(255, 140, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6032 Color a255 rgb(255, 140, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6033 Color a255 rgb(170, 170, 170) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6035 Color a255 rgb(60, 120, 220) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6036 Color a255 rgb(255, 140, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6038 Color a255 rgb(30, 30, 30) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6041 Color a255 rgb(230, 60, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6041 Color a255 rgb(60, 180, 80) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6041 Color a255 rgb(60, 120, 230) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6042 Color a255 rgb(255, 180, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6042 Color a255 rgb(150, 80, 200) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6042 Color a255 rgb(40, 40, 40) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6048 Color a255 rgb(60, 110, 200) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6050 Color a255 rgb(60, 190, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6051 Color a255 rgb(60, 190, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6052 Color a255 rgb(60, 190, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6054 Color a255 rgb(60, 190, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6058 Color a255 rgb(60, 110, 200) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6064 Color a255 rgb(255, 150, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6066 Color a255 rgb(240, 220, 180) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6067 Color a255 rgb(230, 60, 60) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6068 Color a255 rgb(60, 180, 80) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6069 Color a255 rgb(60, 120, 230) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6070 Color a255 rgb(255, 180, 0) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L6213 Color a255 rgb(54, 95, 145) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L221 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brus | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L222 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, floa | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1490 g.DrawPath(&frameEdge, &frame); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1533 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, Rect | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1540 Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, Rect | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1556 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1571 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1584 g.DrawRectangle(&edge, RectF(qx, qy, 28, 26)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1598 g.DrawRectangle(&pe, RectF(panelX + 12, (float)(kPalGridY - syOf | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1601 g.DrawRectangle(&vf, RectF(panelX + kPalGridX - 1, (float)(kPalG | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1611 g.DrawRectangle(&edge, RectF(x, y, 24, 24)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1618 g.DrawRectangle(&pen, RectF(x - 1, y - 1, 26, 26)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1639 g.DrawRectangle(&edge, RectF(x, y, 18, 18)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1644 g.DrawRectangle(&pen, RectF(panelX + kPalListX - 2, ry + 2, 244, | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1660 g.DrawRectangle(&listEdge, RectF(panelX + kPalListX - 4, (float) | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1694 g.DrawRectangle(&cellEdge, RectF(cx + 4, cy + 4, 112, 154)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1764 g.DrawLine(&footerEdge, panelX, rc.bottom - kFooterH, rc.right, | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1779 void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brus | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1791 void fillRoundRect4(Graphics& g, const RectF& fr, float tl, floa | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1836 if (radBot >= 0) fillRoundRect4(g, pr, rad, rad, radBot, radBot, | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1837 else fillRoundRect(g, pr, rad, &bg, &pen); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L1935 g.DrawRectangle(&fEdge, RectF(fx, fy + 3, 24, 14)); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2142 g.DrawRectangle(&grooveEdge, RectF(gx + 0.5f, 7.5f, 4, (float)r. | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2155 fillRoundRect(g, RectF(hr.X + hbw / 2, hr.Y + hbw / 2, hr.Width | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5435 g.DrawRectangle(&ge, RectF(gx + 0.5f, 7.5f, 4, (float)cr.bottom | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5452 fillRoundRect(g, RectF(hr.X + bw2/2, hr.Y + bw2/2, hr.Width - bw | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5897 fillRoundRect(g, RectF(cx, (float)r.top+2, 12, (float)(r.bottom- | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L5957 g.DrawPath(&iconEdge, &ip); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| Toggle標題高36/mode36/control_flow38 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| Export Bitmap獨立頁 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| DPI內容縮放 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| 捲軸形態AlwaysOn | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| background-image原廠圖 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| Trouble alert歸屬 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| central_widget整面245 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| help鈕寬82 vs總寬88 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| Bitmap/Vector浮動鈕文字寬87 vs84 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| WizardButton selected/recommended hover優先序 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| Saved就地列 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| directory_browse_label標籤形態 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| seg工具鈕寬76 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| format選單60x20 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| groupbox margin-top10 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| sidebar邊框僅左1px | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| floating_layer內容上距2 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2535 g_pathsBtn = makeControl(L"BUTTON", L"Paths", BS_AUTOCHECKBOX, 0, 0, 76, 26, IDC_PATHS); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2576 g_palAdd = palBtn(L"＋", kPalGridY, 213); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2577 g_palDel = palBtn(L"－", kPalGridY + 27, 214); // audit7 spacing1 | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2578 g_palPick = palBtn(L"選", kPalGridY + 54, 215); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2618 g_bgAutoBtn = smallBtn(4, L"自動移除背景", x, 292, 190, 246, BS_AUTOCHECKBOX); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2714 g_autoColors = makeControl(L"BUTTON", L"自動決定顏色數", BS_AUTOCHECKBOX, | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2732 g_preprocess = makeControl(L"BUTTON", L"去除抗鋸齒雜邊", BS_AUTOCHECKBOX, | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2740 g_skipBtn = makeControl(L"BUTTON", L"下次跳過此頁", BS_AUTOCHECKBOX, x, 227, 150, 28, IDC_SKIP_REVIEW); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2759 g_rmbgBtn = makeControl(L"BUTTON", L"移除背景", BS_AUTOCHECKBOX, x, 584, 190, 36, IDC_RMBG); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2821 HWND c = makeControl(L"BUTTON", t, BS_AUTOCHECKBOX, x + 9, yy, w - 18, 24, aid++); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2827 HWND c = makeControl(L"BUTTON", t, BS_AUTORADIOBUTTON \ | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2901 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 200, bid++); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2916 HWND e = makeControl(L"EDIT", L"", WS_BORDER \ | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2930 HWND log = makeControl(L"EDIT", L"", WS_BORDER \ | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2942 HWND lst = makeControl(L"LISTBOX", L"", WS_BORDER \ | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2956 HWND e = makeControl(L"EDIT", L"", WS_BORDER \ | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2965 HWND e = makeControl(L"EDIT", L"result.svg", WS_BORDER \ | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2971 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 64, ey, 60, 120, eid++); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L2996 HWND mini = makeControl(L"BUTTON", L"拖曳時最小化", BS_AUTOCHECKBOX, x + 76, ey + 48, w - 76, 24, eid++); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L3015 HWND e = makeControl(L"EDIT", val, WS_BORDER \ | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L3052 HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 160, oid++); | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L3348 批次：0/%d | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L3364 批次：處理圖片 %d/%d | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L3371 依建議縮小：%d x %d → %d x %d | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L3436 摘要：完成 %d、失敗 %d、未處理 %d（共 %d） | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| L3617 設定 %d | audit19部分項本輪以狀態限定詞/NoFocus/handle-hover新證據複核,仍證據不足/歸屬推定,不硬改 | 部分 |
| Units步進鈕18x20 | audit19缺口複核:耦合行為域,證據仍不足 | 缺口 |
| DirBrowse開夾鈕26x26 | audit19缺口複核:形態推定,證據仍不足 | 缺口 |
| Update/語言/授權 | audit19無證據複核:邊界偏離維持 | 無證據 |

### Z6 PE資源與Qt表單類別import清單（37 項）

| 項目 | 說明 | 判定 |
|---|---|---|
| PE Subsystem=Windows GUI(2) | objdump -x;我方--subsystem,windows一致 | OK |
| PE .rsrc type3 icon x3 | 葉大小9384/4264/1128=48/32/16圖示;我方自繪三尺寸 | OK |
| PE .rsrc type14 IDI_ICON1 | 圖示群組名;我方自繪不複製 | OK |
| PE .rsrc type16 version | 版本資源684B;我方狀態列v1.0(原v1.21邊界偏離) | 部分 |
| PE 無type24 manifest | 無manifest,Qt程式化high-DPI;audit15 DPI部分維持 | 部分 |
| PE 無debug/export | stripped,僅靜態分析 | OK |
| QtWidgets import QAbstractButton 方法23個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QAbstractSlider 方法12個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QBoxLayout 方法7個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QCheckBox 方法16個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QDialog 方法21個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QFormLayout 方法5個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QFrame 方法14個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QGraphicsView 方法42個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QGridLayout 方法11個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QGroupBox 方法17個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QHBoxLayout 方法3個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QLabel 方法31個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QLayout 方法5個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QLineEdit 方法8個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QListWidget 方法5個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QMainWindow 方法10個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QMenu 方法4個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QMessageBox 方法14個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QProgressBar 方法4個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QPushButton 方法18個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QRadioButton 方法2個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QScrollArea 方法3個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QSlider 方法17個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QStackedLayout 方法2個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QStackedWidget 方法3個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QStatusBar 方法3個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QTextBrowser 方法22個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QTextEdit 方法27個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QToolButton 方法25個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QVBoxLayout 方法2個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |
| QtWidgets import QWidget 方法93個 | 原版表單類別使用證據;我方Win32控件/owner-draw代行,ctor/dtor/meta等無對應列部分 | 部分 |

## 編譯驗證
zig c++（指定指令，輸出 /tmp/audit20A.exe，未覆寫交付 exe）：成功，2.4M。首次 clang frontend exit 135（平行編譯資源），main_win32.cpp 單檔編譯與完整重跑均通過。
