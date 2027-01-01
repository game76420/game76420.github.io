# 第十六輪審計 A 域：GUI 頁面/表單按鈕/stylesheet

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：strings 實抽 stylesheet/資源清單、objdump -p PE 匯入、既有 gui-*/audit15 報告 objdump 結論。對照 `src/main_win32.cpp`（改前重讀，B 域並行；A 域僅版面/繪製/尺寸，audit16A 標記）。不複製原版程式碼/圖示/長文字，自繪圖示，繁中介面。未 Windows 實機驗證。

範圍：攻 audit15 未修正/部分/缺口項（已修項不重複）+ 新域 X1 按鈕逐狀態內容框算術、X2 PE/資源/匯入、X3 資源圖示盤點、X4 原生控件形態矩陣、X5 字體/顏色 token。

## 統計表

比對總數：**787 項**（≥650）。判定：OK 96、部分 687、缺口 3、無證據 1。

| 域 | 項數 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| S stylesheet剩餘(僅audit15部分項) | 36 | 0 | 36 | 0 | 0 |
| P 頁面控件盤點(audit15部分項複核) | 189 | 0 | 189 | 0 | 0 |
| F 表單按鈕(audit15部分項複核) | 51 | 0 | 51 | 0 | 0 |
| M audit15未修正深挖 | 38 | 0 | 34 | 3 | 1 |
| T Tooltip形態 | 22 | 0 | 22 | 0 | 0 |
| D 對話框形態 | 61 | 0 | 61 | 0 | 0 |
| A 進階群組 | 19 | 0 | 19 | 0 | 0 |
| N 視窗/浮動/狀態/Help/prompt/原生控件(audit15部分項複核) | 44 | 1 | 43 | 0 | 0 |
| X1 按鈕逐狀態內容框算術(新域) | 88 | 67 | 21 | 0 | 0 |
| X2 PE/資源/匯入(新域) | 20 | 3 | 17 | 0 | 0 |
| X3 原版資源圖示盤點(不複製,自繪代) | 89 | 0 | 89 | 0 | 0 |
| X4 原生控件形態矩陣(新域) | 96 | 0 | 96 | 0 | 0 |
| X5 字體/顏色token(新域) | 34 | 25 | 9 | 0 | 0 |
| **合計** | **787** | **96** | **687** | **3** | **1** |

## 本輪修正（audit16A）

| # | 修正 | 證據 | 原狀 | 修正後 | 行號 |
|---|---|---|---|---|---|
| 1 | QProgressBar chunk 內縮 | stylesheet border1+padding1+chunk width12/radius2 | chunk x+1/y+1/高-2/寬域-2(少算padding) | x+2/y+2/高-4/寬域-4 | L5699 |
| 2 | floating_layer pressed 垂直位移 | floating_layer pad上1下0,pressed上1下0+border2,內容中心+0.5px | 通用shiftY=1過移 | shiftY=0(取整推定) | L1958 |
| 3 | Update/More 按鈕高 | center_text CustomToolButton高max(fontH+12,26);more font12 | 80x36/140x36 | 80x32/140x32 pitch不變(高值推定) | L2614 |
| 4 | WizardButton hover 保留 selected/recommended 調 | selected/recommended規則字串序後於base WizardButton:hover | hover漸層255->190覆蓋綠/藍調 | hover/focus保留調,僅邊框橘/綠(優先序推定) | L1811 |
| 5 | 視窗大圖示 48 | PE ICO含48/32/16 | hIcon32 | hIcon48自繪,hIconSm16 | L6048 |

## 未修正原因（不硬改）

- **Export Bitmap 獨立頁/Units 步進鈕/DirBrowse 開夾鈕/Saved 就地列**：進入路徑或 handler 屬行為域且 B 域並行，維持 disclosure/手打/子選單，列部分/缺口。
- **Toggle 標題高36、mode 36、control_flow 38**：高公式方向為32，但 pitch/展開框/推擠常數耦合（440/482/titleY+36），全域改高牽動版面，列部分不硬改；本輪僅改不耦合的 Update/More。
- **DPI 內容縮放**：PMv2+建議矩形已做（audit15A），固定座標/字體/kPanelW 未隨 DPI 縮放屬大改，列部分。
- **捲軸**：AlwaysOn 但無 QScrollBar stylesheet，假捲軸擠壓357寬，維持滾輪。
- **stylesheet 剩餘**：background-image 不用原廠圖、min-width 歸屬、floating_toolbar 透明 variant、QCheckBox/QComboBox/QMenu/QToolTip 無 stylesheet 只能原生、Trouble alert 歸屬未坐實，均列部分/缺口。
- **Update/語言/授權**：邊界偏離，不連原廠、單語繁中。
- 未 Windows 實機驗證（progress 內縮、floating_layer 位移、Update/More 高、Wizard hover 調、48 圖示待實機）。

## 逐項表


### S stylesheet剩餘(僅audit15部分項)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| QLabel :: background-image | url(:/Resources/vectorgfx.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| QLabel:disabled :: background-image | url(:/Resources/vectorgfx_disabled.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| *#floating_toolbar :: background | transparent | 兩 variant(透明/180)歸屬未分離,我方浮動框180 | 部分 |
| QPushButton :: min-width | 80px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| CustomToolButton :: min-width | 0px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| CustomToolButton#floating_icon_button :: min-width | 0px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| CustomToolButton#floating_icon_button :: min-width | 0px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| CustomToolButton#center_text :: min-width | 52px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| CustomToolButton#wide_button_99 :: min-width | 90px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| QSlider#zoom_slider :: margin | 4px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::groove:vertical :: margin-top | 3px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::groove:vertical :: margin-right | 12px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::groove:vertical :: margin-bottom | 3px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::groove:vertical :: margin-left | 12px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::handle:vertical :: margin-top | -2px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::handle:vertical :: margin-right | -8px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::handle:vertical :: margin-bottom | -2px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| QSlider#zoom_slider::handle:vertical :: margin-left | -8px | zoomProc自繪(groove置中,margin12未逐px) | 部分 |
| CustomToolButton#control_flow_button :: min-width | 0px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| WizardButton :: min-width | 0px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| .QLabel#wizard_page_title_label :: background | transparent | 固定座標/色值對應推定 | 部分 |
| .QLabel#wizard_page_title_label :: font-size | 17px | 固定座標/色值對應推定 | 部分 |
| .QLabel#wizard_page_title_label :: border | none | 固定座標/色值對應推定 | 部分 |
| .QLabel#wizard_page_title_label :: padding | 0px | 固定座標/色值對應推定 | 部分 |
| QToolButton#menu_tool_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| QToolButton#more_options_button::menu-indicator :: image | url(:/Resources/1downarrow_small.png) | 不用原廠圖,自繪圖形/字元代 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-radius | 5px | 四項目is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-width | 3px | 四項目is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: padding | 4px | 四項目is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-style | outset | 四項目is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: border-color | #660000 | 四項目is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| TroubleShootingItem[is_alert="true"] :: background-color | #ffffcc | 四項目is_alert全0且setter無呼叫者,alert框不繪 | 部分 |
| CustomToolButton#toggle_groupbox_title :: min-width | 0px | 固定寬控件近似,歸屬推定(wide99/center52/menu60等個別坐實) | 部分 |
| .QLabel :: margin-left | 5px | 固定座標/色值對應推定 | 部分 |
| .QLabel :: color | green | 固定座標/色值對應推定 | 部分 |
| .QLabel :: color | darkred | 固定座標/色值對應推定 | 部分 |

### P 頁面控件盤點(audit15部分項複核)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| L2427 控件 | g_modeBtn[i] = makeControl(L"BUTTON", modeNames[i], | 固定座標版面(Qt layout推算) | 部分 |
| L2434 控件 | g_viewBtn[i] = makeControl(L"BUTTON", viewNames[i], | 固定座標版面(Qt layout推算) | 部分 |
| L2445 控件 | g_loadBtn[i] = makeControl(L"BUTTON", loadNames[i], BS_OWNERDRAW, | 固定座標版面(Qt layout推算) | 部分 |
| L2447 控件 | g_recentBtn[0] = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_DIRS); // audit9 ToggleGroupBox 標題滿寬 | 固定座標版面(Qt layout推算) | 部分 |
| L2448 控件 | g_recentBtn[1] = makeControl(L"BUTTON", L"▶ 最近的圖片", BS_PUSHBUTTON, x, 482, w, 36, IDC_RECENT_FILES); | 固定座標版面(Qt layout推算) | 部分 |
| L2456 控件 | g_modeChoice[i] = makeControl(L"BUTTON", modeChoiceNames[i], BS_OWNERDRAW, | 固定座標版面(Qt layout推算) | 部分 |
| L2460 控件 | g_navBtn[i] = makeControl(L"BUTTON", navNames[i], BS_PUSHBUTTON, 0, 0, 34, 30, IDC_NAV0 + i); | 固定座標版面(Qt layout推算) | 部分 |
| L2461 控件 | g_pathsBtn = makeControl(L"BUTTON", L"Paths", BS_AUTOCHECKBOX, 0, 0, 76, 26, IDC_PATHS); | 固定座標版面(Qt layout推算) | 部分 |
| L2468 控件 | HWND c = makeControl(L"BUTTON", t, style, xx, yy, ww, 32, id); // audit15A 高38->32(CustomToolButton高公式方向,pitch不變) | 固定座標版面(Qt layout推算) | 部分 |
| L2472 控件 | HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, 0, g_fontBold); | 固定座標版面(Qt layout推算) | 部分 |
| L2476 控件(helper) | label(0, L"透明邊緣的處理方式", 124); | 固定座標版面(Qt layout推算) | 部分 |
| L2477 控件(helper) | g_transBtn[0] = bigBtn(0, L"保持透明\n適合抗鋸齒到透明的圖片\nPNG 常見", 152, 201); | 固定座標版面(Qt layout推算) | 部分 |
| L2478 控件(helper) | g_transBtn[1] = bigBtn(0, L"壓平為白色\n適合抗鋸齒到白色的圖片\nGIF 常見", 255, 202); | 固定座標版面(Qt layout推算) | 部分 |
| L2479 控件(helper) | g_transBtn[2] = bigBtn(0, L"壓平為自訂顏色\n適合抗鋸齒到其他顏色的圖片\nGIF 常見", 358, 203); | 固定座標版面(Qt layout推算) | 部分 |
| L2481 控件(helper) | label(0, L"自訂壓平顏色（快速色票）", 466); | 固定座標版面(Qt layout推算) | 部分 |
| L2482 控件(helper) | g_flatHexLabel = label(0, L"#ffffff", 524); | 固定座標版面(Qt layout推算) | 部分 |
| L2491 控件(helper) | label(0, L"滑鼠移到選項上可預覽壓平結果", 604); | 固定座標版面(Qt layout推算) | 部分 |
| L2494 控件(helper) | label(1, L"自訂調色盤", 124); | 固定座標版面(Qt layout推算) | 部分 |
| L2500 控件(helper) | g_palAdd = palBtn(L"＋", kPalGridY, 213); | 固定座標版面(Qt layout推算) | 部分 |
| L2501 控件(helper) | g_palDel = palBtn(L"－", kPalGridY + 27, 214); // audit7 spacing1 | 固定座標版面(Qt layout推算) | 部分 |
| L2502 控件(helper) | g_palPick = palBtn(L"選", kPalGridY + 54, 215); | 固定座標版面(Qt layout推算) | 部分 |
| L2504 控件(helper) | g_palHint = label(1, L"選擇上方顏色來變更它。", 235); // audit9 色票底232+spacing3 | 固定座標版面(Qt layout推算) | 部分 |
| L2505 控件(helper) | label(1, L"建議調色盤", 268); | 固定座標版面(Qt layout推算) | 部分 |
| L2506 控件(helper) | g_palAddMore = smallBtn(1, L"新增建議調色盤", x, 613, 170, 216); // audit9 list底607+addSpacing6 | 固定座標版面(Qt layout推算) | 部分 |
| L2508 控件 | HWND c = makeControl(L"STATIC", L"雙擊以選擇。", 0, x + 176, 620, 130, 24, 0); // addSpacing6 | 固定座標版面(Qt layout推算) | 部分 |
| L2512 控件(helper) | label(2, L"批次處理", 124); | 固定座標版面(Qt layout推算) | 部分 |
| L2513 控件(helper) | bigBtn(2, L"加入圖片\n提示：可一次選多個檔案", 152, 221); // audit10 Add Images WizardButton證據 | 固定座標版面(Qt layout推算) | 部分 |
| L2514 控件 | { HWND b = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 260, w, 36, 222); // audit12A Batch Recent Folders ToggleGroupBox滿寬(原加入資料夾小鈕無證據) | 固定座標版面(Qt layout推算) | 部分 |
| L2516 控件(helper) | label(2, L"待處理檔案", 306); // Files to process | 固定座標版面(Qt layout推算) | 部分 |
| L2518 控件(helper) | smallBtn(2, L"全部清除", x, 520, 130, 225); // audit10 清單下移 | 固定座標版面(Qt layout推算) | 部分 |
| L2519 控件(helper) | g_batchRemoveBtn = smallBtn(2, L"移除所選", x + 140, 520, 130, 226); | 固定座標版面(Qt layout推算) | 部分 |
| L2520 控件(helper) | g_batchStartBtn = smallBtn(2, L"開始批次", x, 566, 160, 223); | 固定座標版面(Qt layout推算) | 部分 |
| L2521 控件(helper) | g_batchCancelBtn = smallBtn(2, L"取消批次", x + 170, 566, 130, 227); | 固定座標版面(Qt layout推算) | 部分 |
| L2524 控件(helper) | label(2, L"批次紀錄", 592); | 固定座標版面(Qt layout推算) | 部分 |
| L2526 控件(helper) | label(3, L"編輯分割", 124); | 固定座標版面(Qt layout推算) | 部分 |
| L2529 控件(helper) | g_segToolBtn[i] = smallBtn(3, segTools[i], x + (i % 4) * 82, 152 + (i / 4) * 46, 76, 231 + i, | 固定座標版面(Qt layout推算) | 部分 |
| L2532 控件(helper) | g_segStatus = label(3, L"填滿：先用「取色」選目標顏色，再點區域", 260); | 固定座標版面(Qt layout推算) | 部分 |
| L2533 控件(helper) | label(3, L"清除=刪除該區域；鉛筆=拖曳塗抹；平移=拖曳預覽", 292); | 固定座標版面(Qt layout推算) | 部分 |
| L2535 控件(helper) | label(4, L"移除背景", 124); | 固定座標版面(Qt layout推算) | 部分 |
| L2538 控件(helper) | g_bgToolBtn[i] = smallBtn(4, bgTools[i], x + (i % 4) * 82, 152 + (i / 4) * 46, 76, 241 + i, | 固定座標版面(Qt layout推算) | 部分 |
| L2541 控件(helper) | g_bgStatus = label(4, L"擦除：點選左邊要標為背景的形狀", 260); | 固定座標版面(Qt layout推算) | 部分 |
| L2542 控件(helper) | g_bgAutoBtn = smallBtn(4, L"自動移除背景", x, 292, 190, 246, BS_AUTOCHECKBOX); | 固定座標版面(Qt layout推算) | 部分 |
| L2543 控件(helper) | label(4, L"標為背景的形狀不會出現在預覽與匯出中", 338); | 固定座標版面(Qt layout推算) | 部分 |
| L2545 控件(helper) | bigBtn(5, L"另存新檔\n提示：可用下方拖放\n快速鍵 Ctrl-S", 124, 298); | 固定座標版面(Qt layout推算) | 部分 |
| L2549 控件 | HWND gears = makeControl(L"STATIC", L"⚙⚙⚙", SS_CENTER, x + 17, 140, 300, 132, 260, g_fontTitle); | 固定座標版面(Qt layout推算) | 部分 |
| L2556 控件(helper) | g_workStage = label(6, L"階段：準備中", 331); | 固定座標版面(Qt layout推算) | 部分 |
| L2561 控件(helper) | g_workLabel2 = label(6, L"批次：—", 387); // audit7B 第二條=batchProgress | 固定座標版面(Qt layout推算) | 部分 |
| L2562 控件(helper) | g_workCancel = smallBtn(6, L"✕ 取消(&C)", x, 414, 140, IDC_CANCEL_WORK); // audit7B &Cancel | 固定座標版面(Qt layout推算) | 部分 |
| L2564 控件(helper) | label(7, L"要用多少顏色？", 124); | 固定座標版面(Qt layout推算) | 部分 |
| L2565 控件(helper) | g_colorModeBtn[0] = bigBtn(7, L"兩種顏色\n只用兩種顏色", 152, 271); | 固定座標版面(Qt layout推算) | 部分 |
| L2566 控件(helper) | g_colorModeBtn[1] = bigBtn(7, L"自訂顏色\n檢視建議顏色\n只用你指定的顏色\n可減少噪點錯誤", 255, 272); | 固定座標版面(Qt layout推算) | 部分 |
| L2567 控件(helper) | g_colorModeBtn[2] = bigBtn(7, L"無限顏色\n用所有需要的顏色\n適合漸層\n可能留下噪點錯誤", 358, 273); | 固定座標版面(Qt layout推算) | 部分 |
| L2584 控件 | HWND t = makeControl(L"STATIC", items[i].title, 0, x, ty, w, 22, 0, g_fontBold); | 固定座標版面(Qt layout推算) | 部分 |
| L2587 控件 | HWND b = makeControl(L"BUTTON", items[i].btns[j].t, BS_PUSHBUTTON, | 固定座標版面(Qt layout推算) | 部分 |
| L2597 控件 | g_helpBtn = makeControl(L"BUTTON", L"? 說明", BS_PUSHBUTTON, 0, 0, 76, 32, IDC_HELPBTN); | 固定座標版面(Qt layout推算) | 部分 |
| L2598 控件 | g_updateBtn = makeControl(L"BUTTON", L"更新(&U)", BS_PUSHBUTTON, x, 0, 80, 36, IDC_UPDATE); | 固定座標版面(Qt layout推算) | 部分 |
| L2599 控件 | g_moreBtn = makeControl(L"BUTTON", L"更多選項", BS_PUSHBUTTON, 0, 0, 140, 36, IDC_MORE_OPTIONS); // audit9 font-size12/indicator自繪不重複 | 固定座標版面(Qt layout推算) | 部分 |
| L2602 控件 | g_recentSetBtn[0] = makeControl(L"BUTTON", L"▶ 最近的基本設定(&A)", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_BASIC); // audit9 滿寬 | 固定座標版面(Qt layout推算) | 部分 |
| L2603 控件 | g_recentSetBtn[1] = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, 482, w, 36, IDC_SAVED_ADV); | 固定座標版面(Qt layout推算) | 部分 |
| L2607 控件 | g_mruRows[list][row] = makeControl(L"BUTTON", L"", BS_PUSHBUTTON, | 固定座標版面(Qt layout推算) | 部分 |
| L2611 控件 | g_segBtn = makeControl(L"BUTTON", L"Segments", BS_PUSHBUTTON \\| BS_AUTOCHECKBOX \\| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_SEG); | 固定座標版面(Qt layout推算) | 部分 |
| L2612 控件 | g_startBtn = makeControl(L"BUTTON", L"⏮ 起始頁", BS_PUSHBUTTON, 0, 0, 104, 38, IDC_START_PAGE, g_fontBold); | 固定座標版面(Qt layout推算) | 部分 |
| L2614 控件 | g_heading = makeControl(L"STATIC", L"", 0, x, 124, w, 34, IDC_HEADING, g_fontTitle); | 固定座標版面(Qt layout推算) | 部分 |
| L2615 控件 | g_desc = makeControl(L"STATIC", L"", 0, x, 162, w, 44, IDC_DESC, g_fontSmall); | 固定座標版面(Qt layout推算) | 部分 |
| L2619 控件 | g_stepCtrls[0].push_back(makeControl(L"BUTTON", L"開啟圖片…", BS_PUSHBUTTON, | 固定座標版面(Qt layout推算) | 部分 |
| L2621 控件 | g_filename = makeControl(L"STATIC", L"尚未載入圖片", 0, x, y + 58, w, 48, IDC_FILENAME); | 固定座標版面(Qt layout推算) | 部分 |
| L2631 控件 | g_typeRadio[typeChoices[i].sem] = makeControl(L"BUTTON", typeChoices[i].name, | 固定座標版面(Qt layout推算) | 部分 |
| L2638 控件 | g_autoColors = makeControl(L"BUTTON", L"自動決定顏色數", BS_AUTOCHECKBOX, | 固定座標版面(Qt layout推算) | 部分 |
| L2650 控件 | g_detailRadio[detailChoices[i].sem] = makeControl(L"BUTTON", detailChoices[i].name, | 固定座標版面(Qt layout推算) | 部分 |
| L2656 控件 | g_preprocess = makeControl(L"BUTTON", L"去除抗鋸齒雜邊", BS_AUTOCHECKBOX, | 固定座標版面(Qt layout推算) | 部分 |
| L2661 控件 | g_stepCtrls[4].push_back(makeControl(L"BUTTON", | 固定座標版面(Qt layout推算) | 部分 |
| L2664 控件 | g_skipBtn = makeControl(L"BUTTON", L"下次跳過此頁", BS_AUTOCHECKBOX, x, 227, 150, 28, IDC_SKIP_REVIEW); | 固定座標版面(Qt layout推算) | 部分 |
| L2666 控件 | g_stepCtrls[4].push_back(makeControl(L"STATIC", L"之後仍可從匯出頁回來", 0, x + 154, 230, w - 154, 24, 0)); | 固定座標版面(Qt layout推算) | 部分 |
| L2667 控件 | g_stepCtrls[4].push_back(makeControl(L"STATIC", L"改善結果", 0, x, 268, w, 24, 0, g_fontBold)); | 固定座標版面(Qt layout推算) | 部分 |
| L2668 控件 | g_stepCtrls[4].push_back(makeControl(L"STATIC", L"細節程度", 0, x, 294, w, 22, 0)); | 固定座標版面(Qt layout推算) | 部分 |
| L2672 控件 | g_reviewDetailBtn[i] = makeControl(L"BUTTON", rd[i], | 固定座標版面(Qt layout推算) | 部分 |
| L2676 控件 | g_stepCtrls[4].push_back(makeControl(L"STATIC", L"顏色", 0, x, 448, w, 22, 0)); | 固定座標版面(Qt layout推算) | 部分 |
| L2677 控件 | g_reviewUnlimitedBtn = makeControl(L"BUTTON", L"無限顏色", | 固定座標版面(Qt layout推算) | 部分 |
| L2680 控件 | g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"自訂顏色", | 固定座標版面(Qt layout推算) | 部分 |
| L2682 控件 | g_stepCtrls[4].push_back(makeControl(L"STATIC", L"進階", 0, x, 560, w, 22, 0)); | 固定座標版面(Qt layout推算) | 部分 |
| L2683 控件 | g_rmbgBtn = makeControl(L"BUTTON", L"移除背景", BS_AUTOCHECKBOX, x, 584, 190, 36, IDC_RMBG); | 固定座標版面(Qt layout推算) | 部分 |
| L2685 控件 | g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"編輯結果(&E)", BS_PUSHBUTTON, x, 624, 190, 32, IDC_EDIT_RESULT)); // audit15A | 固定座標版面(Qt layout推算) | 部分 |
| L2686 控件 | g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"手動挑選設定", BS_PUSHBUTTON, x, 664, 190, 32, IDC_HANDPICK)); // audit15A | 固定座標版面(Qt layout推算) | 部分 |
| L2687 控件 | g_status = makeControl(L"STATIC", L"", 0, x, 706, w, 40, IDC_STATUS); | 固定座標版面(Qt layout推算) | 部分 |
| L2690 控件 | g_currentPalLabel = makeControl(L"STATIC", L"目前調色盤（變更）", SS_NOTIFY, x, 754, w, 24, 843, g_fontBold); | 固定座標版面(Qt layout推算) | 部分 |
| L2696 控件 | { HWND spacer = makeControl(L"STATIC", L"", 0, x, 782, w, 80, 0); // 色票繪製區捲動範圍 | 固定座標版面(Qt layout推算) | 部分 |
| L2711 控件 | HWND lbl = makeControl(L"STATIC", defs[i].label, 0, x, sy, 180, 20, 0); | 固定座標版面(Qt layout推算) | 部分 |
| L2712 控件 | g_valueLabel[i] = makeControl(L"STATIC", L"", SS_RIGHT, x + 180, sy, w - 180, 20, 0); | 固定座標版面(Qt layout推算) | 部分 |
| L2713 控件 | g_slider[i] = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ \\| TBS_NOTICKS, | 固定座標版面(Qt layout推算) | 部分 |
| L2736 控件 | HWND c = makeControl(L"STATIC", title, SS_OWNERDRAW, x, ay, w, h, aid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2741 控件 | HWND c = makeControl(L"STATIC", t, 0, x + 9, yy, w - 18, hh, aid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2745 控件 | HWND c = makeControl(L"BUTTON", t, BS_AUTOCHECKBOX, x + 9, yy, w - 18, 24, aid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2751 控件 | HWND c = makeControl(L"BUTTON", t, BS_AUTORADIOBUTTON \\| (grp ? WS_GROUP : 0), xx, yy, ww, 24, aid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2756 控件 | HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, xx, yy, ww, 32, aid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2760 控件 | HWND c = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ \\| TBS_AUTOTICKS, x + 9, yy, w - 18, 26, aid++); // audit9 ticksBelow | 固定座標版面(Qt layout推算) | 部分 |
| L2767 控件(helper) | alabel(L"於調色盤頁點選建議調色盤套用。", t + 28); | 固定座標版面(Qt layout推算) | 部分 |
| L2768 控件(helper) | g_advPalBtn[0]=abtn(L"開啟調色盤", x + 9, t + 56, 150); | 固定座標版面(Qt layout推算) | 部分 |
| L2770 控件(helper) | alabel(L"於調色盤頁編輯自訂顏色；\n選色後在圖片上移動取色。", t + 88, 44); | 固定座標版面(Qt layout推算) | 部分 |
| L2771 控件(helper) | g_advPalBtn[1]=abtn(L"開啟調色盤", x + 9, t + 138, 150); | 固定座標版面(Qt layout推算) | 部分 |
| L2773 控件(helper) | g_advColorMode[0]=aradio(L"挑選顏色", x + 9, t, 130, true, true); g_advColorMode[1]=aradio(L"彈性顏色", x + 149, t, 130); | 固定座標版面(Qt layout推算) | 部分 |
| L2775 控件(helper) | g_advCompare=abtn(L"比對（按住）", x + 9, t, 130); g_advRevert=abtn(L"還原(&V)", x + 149, t, 130); // audit7B Re&vert | 固定座標版面(Qt layout推算) | 部分 |
| L2777 控件(helper) | alabel(L"顏色數：", t); g_advColors=aslider(t + 20, 2, 24, 4); // audit3: 原版數值列2-24初始4 | 固定座標版面(Qt layout推算) | 部分 |
| L2778 控件(helper) | alabel(L"顏色敏感度：", t + 50); | 固定座標版面(Qt layout推算) | 部分 |
| L2779 控件(helper) | g_advSens[0]=aradio(L"低", x + 9, t + 72, 70, false, true); g_advSens[1]=aradio(L"中", x + 89, t + 72, 70, true); g_advSens[2]=aradio(L"高", x + 169, t + 72, 70); | 固定座標版面(Qt layout推算) | 部分 |
| L2780 控件(helper) | g_advAAEng1=acheck(L"使用抗鋸齒引擎", t + 100, true); | 固定座標版面(Qt layout推算) | 部分 |
| L2781 控件(helper) | g_advAutoPal=acheck(L"自動更新調色盤", t + 126, true); | 固定座標版面(Qt layout推算) | 部分 |
| L2783 控件(helper) | alabel(L"更多分割 ←→ 更少分割", t); g_advComplexity=aslider(t + 22, 1, 12, 6); // audit3: SliderWidget 1-12初始6 | 固定座標版面(Qt layout推算) | 部分 |
| L2785 控件(helper) | alabel(L"通常應保持 0。", t); g_advMinPix=aslider(t + 22, 0, 100, 0); // audit3: 0-100初始0 | 固定座標版面(Qt layout推算) | 部分 |
| L2787 控件(helper) | alabel(L"抗鋸齒會在形狀間產生多餘分割，\n拒絕功能可移除這類分割。", t, 44); | 固定座標版面(Qt layout推算) | 部分 |
| L2788 控件(helper) | g_advAARej[0]=aradio(L"無", x + 9, t + 48, 70, false, true); g_advAARej[1]=aradio(L"中等", x + 89, t + 48, 80, true); g_advAARej[2]=aradio(L"強力", x + 179, t + 48, 80); | 固定座標版面(Qt layout推算) | 部分 |
| L2790 控件(helper) | g_advCluster=acheck(L"分群相似顏色", t, true); | 固定座標版面(Qt layout推算) | 部分 |
| L2792 控件(helper) | g_advAutoSeg=acheck(L"自動更新分割", t, true); | 固定座標版面(Qt layout推算) | 部分 |
| L2794 控件(helper) | alabel(L"分割可能殘留抗鋸齒雜邊；復原/重做/還原\n可修正錯誤，平移工具也可按住 Shift 暫用。", t, 44); | 固定座標版面(Qt layout推算) | 部分 |
| L2796 控件(helper) | alabel(L"標記結果中應為背景的形狀；\n被移除的形狀不會匯出。", t, 44); | 固定座標版面(Qt layout推算) | 部分 |
| L2797 控件(helper) | g_advBgBtn = abtn(L"開啟背景移除", x + 9, t + 46, 150); | 固定座標版面(Qt layout推算) | 部分 |
| L2799 控件(helper) | alabel(L"更少平滑 ←→ 更多平滑", t); g_advSmooth=aslider(t + 22, 1, 12, 6); // audit6: 指派原被註解吞掉 | 固定座標版面(Qt layout推算) | 部分 |
| L2801 控件(helper) | g_advSharp=acheck(L"偵測尖角", t, true); | 固定座標版面(Qt layout推算) | 部分 |
| L2803 控件(helper) | g_advAAEng=acheck(L"使用抗鋸齒引擎", t, true); | 固定座標版面(Qt layout推算) | 部分 |
| L2805 控件(helper) | alabel(L"貝茲曲線複雜度：更多節點 ←→ 更少", t); g_advNodes=aslider(t + 24, 1, 12, 6); | 固定座標版面(Qt layout推算) | 部分 |
| L2807 控件(helper) | g_advAutoVec=acheck(L"自動更新向量化", t, true); | 固定座標版面(Qt layout推算) | 部分 |
| L2809 控件(helper) | g_advImprove=abtn(L"改善結果(&I)", x + 9, t, 140); g_advSaveSet=abtn(L"儲存設定(&T)", x + 159, t, 130); | 固定座標版面(Qt layout推算) | 部分 |
| L2811 控件(helper) | g_advSkip = acheck(L"下次跳過此頁", t); | 固定座標版面(Qt layout推算) | 部分 |
| L2812 控件(helper) | alabel(L"可從匯出結果頁回到此頁。", t + 26); | 固定座標版面(Qt layout推算) | 部分 |
| L2818 控件 | HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, bid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2823 控件 | HWND l = makeControl(L"STATIC", label, 0, x, yy + 3, 110, 22, bid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2825 控件 | HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 200, bid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2831 控件(helper) | blabel(L"向量化設定", by); by += 28; | 固定座標版面(Qt layout推算) | 部分 |
| L2832 控件(helper) | bcombo(L"縮放政策", by, {L"盡量避免", L"依建議"}); by += 29; | 固定座標版面(Qt layout推算) | 部分 |
| L2833 控件(helper) | bcombo(L"圖片類型", by, {L"相片", L"有混合邊緣的圖稿", L"無混合邊緣的圖稿", L"自動判斷"}); by += 29; | 固定座標版面(Qt layout推算) | 部分 |
| L2834 控件(helper) | bcombo(L"圖片品質", by, {L"低品質", L"中品質", L"高品質", L"自動判斷"}); by += 29; | 固定座標版面(Qt layout推算) | 部分 |
| L2835 控件(helper) | bcombo(L"顏色模式", by, {L"自訂顏色", L"無限顏色", L"自動判斷"}); by += 29; | 固定座標版面(Qt layout推算) | 部分 |
| L2836 控件(helper) | bcombo(L"顏色數", by, {L"16 色", L"24 色", L"自動判斷"}); by += 29; // audit8B 原by+=29被註解吞掉致透明度列重疊 | 固定座標版面(Qt layout推算) | 部分 |
| L2837 控件(helper) | bcombo(L"透明度", by, {L"保留透明", L"壓平為白色", L"自動判斷"}); by += 40; | 固定座標版面(Qt layout推算) | 部分 |
| L2838 控件(helper) | blabel(L"匯出資料夾與檔案格式", by); by += 28; | 固定座標版面(Qt layout推算) | 部分 |
| L2840 控件 | HWND e = makeControl(L"EDIT", L"", WS_BORDER \\| ES_AUTOHSCROLL, x, by, w - 61, 26, bid++); // audit15A DirBrowse高26+spacing1 | 固定座標版面(Qt layout推算) | 部分 |
| L2843 控件 | HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, by, 60, 26, 224); // audit15A Browse minW60高26 | 固定座標版面(Qt layout推算) | 部分 |
| L2846 控件(helper) | { HWND fc = bcombo(L"匯出格式", by, {L"SVG", L"EPS", L"PDF", L"AI", L"DXF"}); | 固定座標版面(Qt layout推算) | 部分 |
| L2849 控件(helper) | blabel(L"已儲存的進階設定", by); by += 28; | 固定座標版面(Qt layout推算) | 部分 |
| L2850 控件 | { HWND b = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, by, w, 36, IDC_SAVED_ADV); // audit9 滿寬 | 固定座標版面(Qt layout推算) | 部分 |
| L2852 控件(helper) | blabel(L"批次處理紀錄", by); by += 28; | 固定座標版面(Qt layout推算) | 部分 |
| L2854 控件 | HWND log = makeControl(L"EDIT", L"", WS_BORDER \\| ES_MULTILINE \\| ES_READONLY \\| WS_VSCROLL, | 固定座標版面(Qt layout推算) | 部分 |
| L2860 控件 | HWND sum = makeControl(L"STATIC", L"摘要：尚未執行批次", 0, x, by, w, 24, bid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2866 控件 | HWND lst = makeControl(L"LISTBOX", L"", WS_BORDER \\| LBS_EXTENDEDSEL, // audit8 QListWidget 捲軸關閉證據 | 固定座標版面(Qt layout推算) | 部分 |
| L2875 控件 | HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2878 控件(helper) | elabel(L"匯出資料夾：", ey); ey += 26; | 固定座標版面(Qt layout推算) | 部分 |
| L2880 控件 | HWND e = makeControl(L"EDIT", L"", WS_BORDER \\| ES_AUTOHSCROLL, x, ey, w - 61, 26, eid++); // audit15A DirBrowse高26+spacing1 | 固定座標版面(Qt layout推算) | 部分 |
| L2883 控件 | HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, ey, 60, 26, 290); // audit15A Browse minW60高26 | 固定座標版面(Qt layout推算) | 部分 |
| L2887 控件(helper) | { HWND fl = elabel(L"檔名：", ey); SetWindowPos(fl, nullptr, x, ey, 60, 24, SWP_NOZORDER); } // addSpacing4 後接編輯框 | 固定座標版面(Qt layout推算) | 部分 |
| L2889 控件 | HWND e = makeControl(L"EDIT", L"result.svg", WS_BORDER \\| ES_AUTOHSCROLL, x + 64, ey, w - 64, 28, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2893 控件(helper) | { HWND fl = elabel(L"格式：", ey); SetWindowPos(fl, nullptr, x, ey, 60, 24, SWP_NOZORDER); } | 固定座標版面(Qt layout推算) | 部分 |
| L2895 控件 | HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 64, ey, 60, 120, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2904 控件(helper) | elabel(L"快速存檔", ey); ey += 28; | 固定座標版面(Qt layout推算) | 部分 |
| L2907 控件 | HWND b2 = makeControl(L"BUTTON", L"瀏覽(&W)", BS_PUSHBUTTON, x + 101, ey, 80, 20, 290); // Bro&wse | 固定座標版面(Qt layout推算) | 部分 |
| L2909 控件 | HWND b3 = makeControl(L"BUTTON", L"儲存(&S)", BS_PUSHBUTTON, x + 182, ey, 80, 20, IDC_SAVE_SVG); // &Save | 固定座標版面(Qt layout推算) | 部分 |
| L2910 控件 | HWND saved = makeControl(L"STATIC", L"（結果已儲存）", 0, x, ey + 24, w, 22, eid++, g_fontBold); // darkgreen bold | 固定座標版面(Qt layout推算) | 部分 |
| L2915 控件(helper) | elabel(L"拖放結果", ey); ey += 28; | 固定座標版面(Qt layout推算) | 部分 |
| L2919 控件 | HWND note = makeControl(L"STATIC", L"拖到其他應用程式，或", 0, x + 76, ey, w - 76, 44, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2920 控件 | HWND mini = makeControl(L"BUTTON", L"拖曳時最小化", BS_AUTOCHECKBOX, x + 76, ey + 48, w - 76, 24, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2925 控件 | { HWND bt = makeControl(L"BUTTON", L"\u25bc \u9ede\u9663\u5716\u532f\u51fa(&E)", BS_PUSHBUTTON, x, ey, w, 28, 496); // audit11B disclosure標題(Bitmap &Export) | 固定座標版面(Qt layout推算) | 部分 |
| L2928 控件 | HWND sz = makeControl(L"STATIC", L"匯出尺寸", SS_CENTER, x, ey, w, 24, eid++, g_fontBold); | 固定座標版面(Qt layout推算) | 部分 |
| L2932 控件(helper) | g_expBmpOrig = elabel(L"原始尺寸 —", ey); g_bmpExpCtrls.push_back(g_expBmpOrig); ey += 26; // Original Size+置中值(值更新見finishLoadImage) | 固定座標版面(Qt layout推算) | 部分 |
| L2937 控件 | HWND l = makeControl(L"STATIC", lab, 0, x, ey, 110, 20, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2939 控件 | HWND u = makeControl(L"STATIC", unit, 0, x + 175, ey, 25, 20, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2943 控件(helper) | g_expBmpW = bmpRow(L"寬度：", L"400", L"px"); | 固定座標版面(Qt layout推算) | 部分 |
| L2944 控件(helper) | g_expBmpH = bmpRow(L"高度：", L"400", L"px"); | 固定座標版面(Qt layout推算) | 部分 |
| L2945 控件(helper) | g_expBmpScale = bmpRow(L"縮放：", L"100", L"%"); // Scale欄(scale鍵證據) | 固定座標版面(Qt layout推算) | 部分 |
| L2947 控件 | HWND bb = makeControl(L"BUTTON", L"瀏覽(&O)", BS_PUSHBUTTON, x, ey, 80, 32, 290); // Br&owse | 固定座標版面(Qt layout推算) | 部分 |
| L2949 控件 | HWND bs = makeControl(L"BUTTON", L"儲存(&V)", BS_PUSHBUTTON, x + 87, ey, 110, 32, IDC_EXPORT_PNG); // audit11B Sa&ve(非僅PNG,格式見exportPng) | 固定座標版面(Qt layout推算) | 部分 |
| L2952 控件 | g_expSaveSetBtn = makeControl(L"BUTTON", L"儲存設定(&T)", BS_PUSHBUTTON, x + 204, ey, 130, 32, 490); | 固定座標版面(Qt layout推算) | 部分 |
| L2955 控件 | HWND sl2 = makeControl(L"STATIC", L"縮放快捷：", 0, x, ey + 39, 90, 22, eid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2959 控件 | HWND sb = makeControl(L"BUTTON", scn[i], BS_PUSHBUTTON, x + 92 + i * 56, ey + 36, 50, 28, 491 + i); | 固定座標版面(Qt layout推算) | 部分 |
| L2962 控件 | HWND tb = makeControl(L"BUTTON", L"疑難排解（回到檢視）", BS_PUSHBUTTON, x, ey + 70, 220, 32, 495); | 固定座標版面(Qt layout推算) | 部分 |
| L2971 控件 | HWND c = makeControl(L"STATIC", t, 0, x, yy + 3, 110, 22, oid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2975 控件 | HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 160, oid++); | 固定座標版面(Qt layout推算) | 部分 |
| L2980 控件(helper) | olabel(L"形狀模式：", oy); | 固定座標版面(Qt layout推算) | 部分 |
| L2981 控件(helper) | g_expShapeMode = ocombo(oy, {L"形狀互相堆疊", L"形狀嵌入下方形狀的鏤空處", | 固定座標版面(Qt layout推算) | 部分 |
| L2983 控件(helper) | olabel(L"描邊模式：", oy); | 固定座標版面(Qt layout推算) | 部分 |
| L2984 控件(helper) | g_expStrokeMode = ocombo(oy, {L"描繪形狀邊界", L"不描繪形狀邊界"}, 1); oy += 31; | 固定座標版面(Qt layout推算) | 部分 |
| L2985 控件(helper) | olabel(L"DXF 模式：", oy); | 固定座標版面(Qt layout推算) | 部分 |
| L2986 控件(helper) | g_expDxfMode = ocombo(oy, {L"直線與雲形曲線", | 固定座標版面(Qt layout推算) | 部分 |
| L2989 控件(helper) | olabel(L"EPS 相容模式：", oy); // audit7B eps_compatibility_mode鍵 | 固定座標版面(Qt layout推算) | 部分 |
| L2990 控件(helper) | g_expEpsMode = ocombo(oy, {L"縮寫運算子", L"完整運算子名"}, 1); | 固定座標版面(Qt layout推算) | 部分 |
| L2996 控件 | HWND c = makeControl(L"BUTTON", hb[i], BS_PUSHBUTTON, | 固定座標版面(Qt layout推算) | 部分 |
| L3000 控件 | HWND txt = g_helpText = makeControl(L"STATIC", | 固定座標版面(Qt layout推算) | 部分 |
| L3010 控件 | g_zoomSlider = makeControl(TRACKBAR_CLASSW, L"", TBS_VERT \\| TBS_NOTICKS \\| TBS_REVERSED, | 固定座標版面(Qt layout推算) | 部分 |
| L3017 控件 | g_layerBmp = makeControl(L"BUTTON", L"Bitmap (B)", BS_PUSHBUTTON \\| BS_AUTOCHECKBOX \\| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_BMP); | 固定座標版面(Qt layout推算) | 部分 |
| L3018 控件 | g_layerFill = makeControl(L"BUTTON", L"Vector (V)", BS_PUSHBUTTON \\| BS_AUTOCHECKBOX \\| BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_FILL); | 固定座標版面(Qt layout推算) | 部分 |
| L3022 控件 | g_backBtn = makeControl(L"BUTTON", L"＜ 上一步(&B)", BS_PUSHBUTTON, 24, 0, 140, 38, IDC_BACK, g_fontBold); | 固定座標版面(Qt layout推算) | 部分 |
| L3023 控件 | g_nextBtn = makeControl(L"BUTTON", L"下一步 ▶(&N)", BS_PUSHBUTTON, 0, 0, 140, 38, IDC_NEXT, g_fontBold); | 固定座標版面(Qt layout推算) | 部分 |

### F 表單按鈕(audit15部分項複核)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| L2107 按鈕 | if (wcscmp(cls, L"BUTTON") == 0) { | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2122 按鈕 | if (wcscmp(cls, L"BUTTON") == 0 && (style & BS_TYPEMASK) == BS_OWNERDRAW) | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2427 按鈕 | g_modeBtn[i] = makeControl(L"BUTTON", modeNames[i], | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2434 按鈕 | g_viewBtn[i] = makeControl(L"BUTTON", viewNames[i], | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2445 按鈕 | g_loadBtn[i] = makeControl(L"BUTTON", loadNames[i], BS_OWNERDRAW, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2447 按鈕 | g_recentBtn[0] = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_DIRS); // audit9 ToggleGroupBox 標題滿寬 | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2448 按鈕 | g_recentBtn[1] = makeControl(L"BUTTON", L"▶ 最近的圖片", BS_PUSHBUTTON, x, 482, w, 36, IDC_RECENT_FILES); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2456 按鈕 | g_modeChoice[i] = makeControl(L"BUTTON", modeChoiceNames[i], BS_OWNERDRAW, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2460 按鈕 | g_navBtn[i] = makeControl(L"BUTTON", navNames[i], BS_PUSHBUTTON, 0, 0, 34, 30, IDC_NAV0 + i); | 尺寸34x30;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2461 按鈕 | g_pathsBtn = makeControl(L"BUTTON", L"Paths", BS_AUTOCHECKBOX, 0, 0, 76, 26, IDC_PATHS); | 尺寸76x26;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2464 按鈕 | HWND c = makeControl(L"BUTTON", t, BS_OWNERDRAW, x, yy, w, 100, id); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2468 按鈕 | HWND c = makeControl(L"BUTTON", t, style, xx, yy, ww, 32, id); // audit15A 高38->32(CustomToolButton高公式方向,pitch不變) | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2497 按鈕 | HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, 269, yy, 26, 26, id); // view右緣266+spacing3 | 尺寸26x26;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2506 按鈕 | g_palAddMore = smallBtn(1, L"新增建議調色盤", x, 613, 170, 216); // audit9 list底607+addSpacing6 | audit15A smallBtn高32 | 部分 |
| L2514 按鈕 | { HWND b = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 260, w, 36, 222); // audit12A Batch Recent Folders ToggleGroupBox滿寬(原加入資料夾小鈕無證據) | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2518 按鈕 | smallBtn(2, L"全部清除", x, 520, 130, 225); // audit10 清單下移 | audit15A smallBtn高32 | 部分 |
| L2519 按鈕 | g_batchRemoveBtn = smallBtn(2, L"移除所選", x + 140, 520, 130, 226); | audit15A smallBtn高32 | 部分 |
| L2520 按鈕 | g_batchStartBtn = smallBtn(2, L"開始批次", x, 566, 160, 223); | audit15A smallBtn高32 | 部分 |
| L2521 按鈕 | g_batchCancelBtn = smallBtn(2, L"取消批次", x + 170, 566, 130, 227); | audit15A smallBtn高32 | 部分 |
| L2529 按鈕 | g_segToolBtn[i] = smallBtn(3, segTools[i], x + (i % 4) * 82, 152 + (i / 4) * 46, 76, 231 + i, | audit15A smallBtn高32 | 部分 |
| L2538 按鈕 | g_bgToolBtn[i] = smallBtn(4, bgTools[i], x + (i % 4) * 82, 152 + (i / 4) * 46, 76, 241 + i, | audit15A smallBtn高32 | 部分 |
| L2542 按鈕 | g_bgAutoBtn = smallBtn(4, L"自動移除背景", x, 292, 190, 246, BS_AUTOCHECKBOX); | audit15A smallBtn高32 | 部分 |
| L2562 按鈕 | g_workCancel = smallBtn(6, L"✕ 取消(&C)", x, 414, 140, IDC_CANCEL_WORK); // audit7B &Cancel | audit15A smallBtn高32 | 部分 |
| L2587 按鈕 | HWND b = makeControl(L"BUTTON", items[i].btns[j].t, BS_PUSHBUTTON, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2597 按鈕 | g_helpBtn = makeControl(L"BUTTON", L"? 說明", BS_PUSHBUTTON, 0, 0, 76, 32, IDC_HELPBTN); | 尺寸76x32;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2602 按鈕 | g_recentSetBtn[0] = makeControl(L"BUTTON", L"▶ 最近的基本設定(&A)", BS_PUSHBUTTON, x, 440, w, 36, IDC_RECENT_BASIC); // audit9 滿寬 | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2603 按鈕 | g_recentSetBtn[1] = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, 482, w, 36, IDC_SAVED_ADV); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2607 按鈕 | g_mruRows[list][row] = makeControl(L"BUTTON", L"", BS_PUSHBUTTON, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2612 按鈕 | g_startBtn = makeControl(L"BUTTON", L"⏮ 起始頁", BS_PUSHBUTTON, 0, 0, 104, 38, IDC_START_PAGE, g_fontBold); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2619 按鈕 | g_stepCtrls[0].push_back(makeControl(L"BUTTON", L"開啟圖片…", BS_PUSHBUTTON, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2631 按鈕 | g_typeRadio[typeChoices[i].sem] = makeControl(L"BUTTON", typeChoices[i].name, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2638 按鈕 | g_autoColors = makeControl(L"BUTTON", L"自動決定顏色數", BS_AUTOCHECKBOX, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2650 按鈕 | g_detailRadio[detailChoices[i].sem] = makeControl(L"BUTTON", detailChoices[i].name, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2656 按鈕 | g_preprocess = makeControl(L"BUTTON", L"去除抗鋸齒雜邊", BS_AUTOCHECKBOX, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2661 按鈕 | g_stepCtrls[4].push_back(makeControl(L"BUTTON", | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2672 按鈕 | g_reviewDetailBtn[i] = makeControl(L"BUTTON", rd[i], | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2677 按鈕 | g_reviewUnlimitedBtn = makeControl(L"BUTTON", L"無限顏色", | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2680 按鈕 | g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"自訂顏色", | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2745 按鈕 | HWND c = makeControl(L"BUTTON", t, BS_AUTOCHECKBOX, x + 9, yy, w - 18, 24, aid++); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2751 按鈕 | HWND c = makeControl(L"BUTTON", t, BS_AUTORADIOBUTTON \\| (grp ? WS_GROUP : 0), xx, yy, ww, 24, aid++); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2756 按鈕 | HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, xx, yy, ww, 32, aid++); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2843 按鈕 | HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, by, 60, 26, 224); // audit15A Browse minW60高26 | 尺寸60x26;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2850 按鈕 | { HWND b = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, by, w, 36, IDC_SAVED_ADV); // audit9 滿寬 | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2863 按鈕 | HWND show = makeControl(L"BUTTON", L"開啟匯出資料夾\n在檔案總管中檢視匯出資料夾", BS_OWNERDRAW, x, by, w, 100, 228); // audit10 ShowExportFolder WizardButton證據 | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2883 按鈕 | HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, ey, 60, 26, 290); // audit15A Browse minW60高26 | 尺寸60x26;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2920 按鈕 | HWND mini = makeControl(L"BUTTON", L"拖曳時最小化", BS_AUTOCHECKBOX, x + 76, ey + 48, w - 76, 24, eid++); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2925 按鈕 | { HWND bt = makeControl(L"BUTTON", L"\u25bc \u9ede\u9663\u5716\u532f\u51fa(&E)", BS_PUSHBUTTON, x, ey, w, 28, 496); // audit11B disclosure標題(Bitmap &Export) | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2959 按鈕 | HWND sb = makeControl(L"BUTTON", scn[i], BS_PUSHBUTTON, x + 92 + i * 56, ey + 36, 50, 28, 491 + i); | 尺寸50x28;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L2996 按鈕 | HWND c = makeControl(L"BUTTON", hb[i], BS_PUSHBUTTON, | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L3022 按鈕 | g_backBtn = makeControl(L"BUTTON", L"＜ 上一步(&B)", BS_PUSHBUTTON, 24, 0, 140, 38, IDC_BACK, g_fontBold); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |
| L3023 按鈕 | g_nextBtn = makeControl(L"BUTTON", L"下一步 ▶(&N)", BS_PUSHBUTTON, 0, 0, 140, 38, IDC_NEXT, g_fontBold); | 尺寸helper尺寸;QPushButton minW80/CustomToolButton minW0歸屬推定 | 部分 |

### M audit15未修正深挖

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| Export Bitmap頁定義 | 22頁序Review後Working前,標題Export Bitmap,無help檔 | 匯出頁disclosure區段,無獨立進入路徑證據 | 部分 |
| Original Size列 | Original Size+置中值 | 標籤列(值同步屬B域) | 部分 |
| Units步進鈕 | 4鈕18x20 autoRepeat 1up/1down/2up/2down | 無步進鈕,手打EDIT(行為域) | 缺口 |
| Units版面 | HBox margins0 spacing0 addSpacing5/2/1 | 固定座標標籤110+欄50+單位25 | 部分 |
| Bitmap Browse/Save列 | addSpacing7x2 | 間距7高32 | 部分 |
| Bitmap Formats選單 | menu_tool_button 60x20 | 格式下拉60寬,itemH14 | 部分 |
| DPI manifest | exe無dpiAware/dpiAwareness字串,無manifest | audit15A PMv2動態+退回system-aware | 部分 |
| DPI Qt scaling | Qt6 QHighDpiScaling字串,預設high-DPI | 內容固定座標未縮放,僅視窗建議矩形 | 部分 |
| DPI字體 | Qt字體隨DPI縮放 | 字體固定16/14/24px未縮放 | 部分 |
| DPI sidebar寬 | 357 logical推定 | kPanelW固定357物理px | 部分 |
| Saved列型別0 | editclear+kill按鈕 | 子選單重新命名/刪除 | 部分 |
| Saved列型別1 | player_end+play按鈕 | 子選單快速套用/開啟 | 部分 |
| Saved列型別2 | player_end按鈕 | 子選單快速套用 | 部分 |
| Saved列高 | max(fontH+12,24)+1 | 子選單列高原生 | 部分 |
| Saved標籤游標 | QCursor(4)=IBeam interactionFlags0xd | 子選單箭頭游標 | 部分 |
| Saved列版面 | HBox margins0 spacing0 按鈕間spacing1 | 無就地列(行為域並行不硬改) | 缺口 |
| Saved按鈕focus | focusPolicy0 NoFocus | 子選單鍵盤導覽 | 部分 |
| Saved is_even | even226/odd214 | 子選單無交替底;MRU列已套 | 部分 |
| Saved toggle標題 | toggle_groupbox_title expanded上5下0 | 標題半徑5左對齊,展開態因選單恆收合 | 部分 |
| DirBrowse版面 | 標籤+sp1+開夾鈕26x26+sp1+Browse minW60高26 | audit15A EDIT/Browse高26邊框140,無獨立開夾鈕 | 部分 |
| DirBrowse標籤 | directory_browse_label邊框140/1px | audit15A EDIT NCPAINT邊框140(可手打偏離) | 部分 |
| DirBrowse開夾鈕 | open-folder圖示26x26 openClicked | 無獨立鈕(需新handler,行為域) | 缺口 |
| DirBrowse Browse鈕 | menu_tool_button minW60高26 Mrs選單 | 60x26 audit15A,選單屬B域 | 部分 |
| CustomToolButton高 | max(fontH+12,26) iconSize高-6 | audit15A smallBtn/review高32,toggle仍36 | 部分 |
| Flatten Eye/Select | wide_button_99固定寬99 Grid間距3 | 99x32間距3 | 部分 |
| Flatten推薦 | detect判準未分離(B域audit15B值未算) | 不標推薦 | 無證據 |
| 捲軸 | QScrollArea垂直AlwaysOn水平AlwaysOff,無QScrollBar stylesheet | 滾輪捲,無可見捲軸(假捲軸擠壓357寬) | 部分 |
| 游標Pixmap | QCursor(QPixmap,hotX,hotY)滴管/平移 | 系統游標,熱點無證據 | 部分 |
| 對話框漸層 | QDialog/QMessageBox 246->215 | prompt自繪漸層,原生MessageBox無 | 部分 |
| WizardButton hover vs selected | selected/recommended與hover優先序無證據 | audit16A hover/focus保留selected/recommended調,僅換邊框(字串序推定) | 部分 |
| QCheckBox/QRadioButton | 無stylesheet,Qt預設 | Win32原生控件 | 部分 |
| QComboBox下拉清單 | 無stylesheet | 原生下拉清單 | 部分 |
| QLineEdit | 無stylesheet(除units/directory標籤) | 原生EDIT | 部分 |
| QListWidget批次清單 | 捲軸關閉證據 | LISTBOX原生捲軸樣式 | 部分 |
| QMenu Saved/格式 | 無stylesheet | 原生選單 | 部分 |
| QToolTip | 無stylesheet | 原生tooltip maxW320 | 部分 |
| SliderWidget進階 | Grid spacing3 tickInterval1 TicksBelow pageStep1 | TRACKBAR原生ticks | 部分 |
| zoom_slider groove margin | 左右margin12 groove寬3 | groove置中於37寬控件 | 部分 |

### T Tooltip形態

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| L2137 tooltip | add(g_heading); add(g_desc); | 繁中自寫,原生tooltip形態 | 部分 |
| L4141 tooltip | add(g_advCompare, L"把所選調色盤與原圖比對（按住）"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4142 tooltip | add(g_advRevert, L"還原調色盤的所有手動編輯"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4143 tooltip | add(g_updateBtn, L"檢查軟體更新"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4144 tooltip | add(g_helpBtn, L"說明（F1）"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4145 tooltip | add(g_moreBtn, L"更多選項"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4146 tooltip | add(g_zoomSlider, L"縮放"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4147 tooltip | add(g_fitBtn, L"縮放至符合視窗"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4150 tooltip | for (int i = 0; i < 6; ++i) add(g_navBtn[i], navTip[i]); | 繁中自寫,原生tooltip形態 | 部分 |
| L4151 tooltip | add(g_layerBmp, L"點陣圖圖層（B）"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4152 tooltip | add(g_segBtn, L"分割圖層"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4153 tooltip | add(g_layerFill, L"向量圖層（V）"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4154 tooltip | add(g_pathsBtn, L"路徑"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4157 tooltip | for (int i = 0; i < 8; ++i) add(g_segToolBtn[i], segTip[i]); | 繁中自寫,原生tooltip形態 | 部分 |
| L4159 tooltip | for (int i = 0; i < 5; ++i) add(g_bgToolBtn[i], bgTip[i]); | 繁中自寫,原生tooltip形態 | 部分 |
| L4160 tooltip | add(g_palAdd, L"新增顏色"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4161 tooltip | add(g_palDel, L"刪除所選顏色"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4162 tooltip | add(g_palPick, L"選擇顏色"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4163 tooltip | add(g_expQuick, L"快速存檔"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4164 tooltip | add(g_expDrag, L"拖到其他應用程式，或雙擊開啟"); | 繁中自寫,原生tooltip形態 | 部分 |
| L4169 tooltip | for (int i = 0; i < 4; ++i) add(g_troubleTitle[i], tt[i]); } | 繁中自寫,原生tooltip形態 | 部分 |
| L4175 tooltip | for (int i = 0; i < 9; ++i) add(g_troubleBtns[i], tb[i]); } | 繁中自寫,原生tooltip形態 | 部分 |

### D 對話框形態

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| L524 對話框 | if (MessageBoxW(g_hwnd, L"你已修改調色盤，確定要覆寫嗎？", | 原生MessageBox,無246-215漸層 | 部分 |
| L829 對話框 | return MessageBoxW(g_hwnd, L"你已修改分割或調色盤，載入新圖片會覆寫這些編輯。確定繼續嗎？", | 原生MessageBox,無246-215漸層 | 部分 |
| L842 對話框 | int ans = MessageBoxW(g_hwnd, buf, L"圖片過大", MB_YESNOCANCEL \\| MB_ICONQUESTION); | 原生MessageBox,無246-215漸層 | 部分 |
| L918 對話框 | MessageBoxW(g_hwnd, L"處理中無法開啟圖片，請等目前工作完成或先取消。", | 原生MessageBox,無246-215漸層 | 部分 |
| L924 對話框 | MessageBoxW(g_hwnd, (L"副檔名無法辨識，無法開啟檔案：\n" + path).c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L934 對話框 | MessageBoxW(g_hwnd, (L"無法開啟檔案：\n" + path).c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L951 對話框 | MessageBoxW(g_hwnd, L"讀取圖片像素失敗。", L"開啟失敗", MB_OK \\| MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L979 對話框 | MessageBoxW(g_hwnd, L"處理中無法開啟圖片，請等目前工作完成或先取消。", | 原生MessageBox,無246-215漸層 | 部分 |
| L1127 對話框 | MessageBoxW(g_hwnd, L"處理中無法開啟圖片，請等目前工作完成或先取消。", | 原生MessageBox,無246-215漸層 | 部分 |
| L1132 對話框 | MessageBoxW(g_hwnd, L"剪貼簿中沒有圖片。", L"貼上", MB_OK \\| MB_ICONINFORMATION); | 原生MessageBox,無246-215漸層 | 部分 |
| L1162 對話框 | if (!ok && !cancelled) MessageBoxW(g_hwnd, L"剪貼簿中沒有圖片。", L"貼上", MB_OK \\| MB_ICONINFORMATION); | 原生MessageBox,無246-215漸層 | 部分 |
| L1205 對話框 | MessageBoxW(g_hwnd, L"處理中無法儲存向量圖，請等目前工作完成或先取消。", | 原生MessageBox,無246-215漸層 | 部分 |
| L1210 對話框 | MessageBoxW(g_hwnd, L"目前尚無向量結果。請先依向量化精靈完成向量化。", | 原生MessageBox,無246-215漸層 | 部分 |
| L1240 對話框 | MessageBoxW(g_hwnd, L"不能覆寫來源檔案，請換一個檔名或資料夾。", | 原生MessageBox,無246-215漸層 | 部分 |
| L1245 對話框 | MessageBoxW(g_hwnd, (L"檔案已存在，要覆寫嗎？\n" + std::wstring(file)).c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L1262 對話框 | MessageBoxW(g_hwnd, (L"無法開啟檔案寫入：\n" + std::wstring(file)).c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L3136 對話框 | MessageBoxW(g_hwnd, msg, L"無法加入檔案", MB_OK \\| MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3156 對話框 | MessageBoxW(g_hwnd, L"所選檔案太多，無法一次加入。請分批加入。", L"無法加入檔案", MB_OK \\| MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3159 對話框 | if(g_batchRunning){ MessageBoxW(g_hwnd,L"批次處理進行中。",L"批次處理",MB_OK); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3160 對話框 | if(g_busy){ MessageBoxW(g_hwnd,L"正在處理中，請稍候。",L"批次處理",MB_OK); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3162 對話框 | if(n<=0){ MessageBoxW(g_hwnd,L"清單中沒有檔案。",L"批次處理",MB_OK); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3194 對話框 | int ans = MessageBoxW(g_hwnd, | 原生MessageBox,無246-215漸層 | 部分 |
| L3200 對話框 | MessageBoxW(g_hwnd, L"沒有可處理的檔案：所有輸出檔案都已存在。", | 原生MessageBox,無246-215漸層 | 部分 |
| L3312 對話框 | if(g_busy \\|\\| g_batchRunning){ MessageBoxW(g_hwnd,L"處理中無法儲存向量圖，請等目前工作完成或先取消。",L"處理中無法儲存",MB_OK\\|MB_ICONINFORMATION); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3313 對話框 | if(!g_hasResult){ MessageBoxW(g_hwnd,L"目前尚無向量結果。請先依向量化精靈完成向量化。",L"無法儲存向量圖",MB_OK); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3324 對話框 | if(reserved){ MessageBoxW(g_hwnd,L"檔名為 Windows 保留裝置名稱，請換一個檔名。",L"檔名無效",MB_OK\\|MB_ICONWARNING); return; } } | 原生MessageBox,無246-215漸層 | 部分 |
| L3327 對話框 | MessageBoxW(g_hwnd,L"檔名為空或包含非法字元，請修正後再試。",L"檔名無效",MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3332 對話框 | MessageBoxW(g_hwnd,L"尚未指定匯出資料夾。",L"快速存檔",MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3337 對話框 | if(MessageBoxW(g_hwnd,(L"資料夾不存在，要建立嗎？\n"+folder).c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L3340 對話框 | MessageBoxW(g_hwnd,(L"無法建立資料夾：\n"+folder).c_str(),L"快速存檔",MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3344 對話框 | MessageBoxW(g_hwnd,(L"匯出路徑不是資料夾：\n"+folder).c_str(),L"快速存檔",MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3348 對話框 | if(samePathCI(path,g_imagePath)){ MessageBoxW(g_hwnd,L"不能覆寫來源檔案，請換一個檔名或資料夾。",L"不能覆寫來源檔案",MB_OK\\|MB_ICONWARNING); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3350 對話框 | MessageBoxW(g_hwnd,(L"檔案已存在，要覆寫嗎？\n"+path).c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L3360 對話框 | } else MessageBoxW(g_hwnd,(L"無法開啟檔案寫入：\n"+path).c_str(),L"儲存檔案失敗",MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3409 對話框 | if(g_busy \\|\\| g_batchRunning){ MessageBoxW(g_hwnd,L"處理中無法儲存向量圖，請等目前工作完成或先取消。",L"處理中無法儲存",MB_OK\\|MB_ICONINFORMATION); return false; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3410 對話框 | if(!g_hasResult){ MessageBoxW(g_hwnd,L"目前尚無向量結果。請先依向量化精靈完成向量化。",L"無法儲存向量圖",MB_OK); return false; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3415 對話框 | MessageBoxW(g_hwnd,(L"無法開啟檔案寫入：\n"+file).c_str(),L"儲存檔案失敗",MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L3574 對話框 | if(MessageBoxW(g_hwnd,(L"確定要刪除已儲存設定「"+name+L"」嗎？").c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L3594 對話框 | if(MessageBoxW(g_hwnd,(L"設定「"+newName+L"」已存在，要覆寫嗎？").c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L3877 對話框 | if (g_busy \\|\\| g_batchRunning) { MessageBoxW(g_hwnd, L"處理中無法儲存，請等目前工作完成或先取消。", L"處理中無法儲存", MB_OK\\|MB_ICONINFORMATION); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3878 對話框 | if (!g_hasResult) { MessageBoxW(g_hwnd, L"目前尚無向量結果。請先依向量化精靈完成向量化。", L"無法儲存向量圖", MB_OK); return; } | 原生MessageBox,無246-215漸層 | 部分 |
| L3896 對話框 | MessageBoxW(g_hwnd, L"不能覆寫來源檔案，請換一個檔名或資料夾。", | 原生MessageBox,無246-215漸層 | 部分 |
| L3908 對話框 | else if (fext != L".png") { MessageBoxW(g_hwnd, L"不支援的點陣圖格式，請選 PNG、JPG、BMP 或 TIF。", | 原生MessageBox,無246-215漸層 | 部分 |
| L3913 對話框 | if (hasAlpha) { MessageBoxW(g_hwnd, | 原生MessageBox,無246-215漸層 | 部分 |
| L3948 對話框 | } else MessageBoxW(g_hwnd, (L"無法開啟檔案寫入：\n" + std::wstring(file)).c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L4495 對話框 | MessageBoxW(hwnd, L"請先載入圖片。", L"最近的基本設定", MB_OK); | 原生MessageBox,無246-215漸層 | 部分 |
| L4522 對話框 | MessageBoxW(hwnd, L"點陣圖轉向量圖 v1.0\n繁體中文介面，單一 exe。", L"關於", MB_OK); | 原生MessageBox,無246-215漸層 | 部分 |
| L4524 對話框 | if (MessageBoxW(hwnd, L"確定要把所有設定、已儲存設定與最近使用清單\n還原為原廠預設嗎？", | 原生MessageBox,無246-215漸層 | 部分 |
| L4601 對話框 | MessageBoxW(hwnd, L"Application Language\n\nLanguage/Langue/Sprache/Lingua/Idioma:\n\u25cf \u7e41\u9ad4\u4e2d\u6587\uff08\u76ee\u524d\uff09\n\u25cb English\n\u25cb Fran\u00e7ais\n\ | 原生MessageBox,無246-215漸層 | 部分 |
| L4643 對話框 | MessageBoxW(hwnd,L"名稱為空或包含非法字元。",L"重新命名",MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L4652 對話框 | MessageBoxW(hwnd, L"檢查軟體更新\n\n目前版本：v1.0（繁體中文獨立實作）\n原版此按鈕會開啟預設瀏覽器前往官網檢查新版；\n本版不連接原廠更新伺服器，也不會自動下載。", L"檢查更新", MB_OK \\| MB_ICONINFORMATION); // audit10B help:launches default browser | 原生MessageBox,無246-215漸層 | 部分 |
| L5031 對話框 | MessageBoxW(hwnd, L"名稱為空或包含非法字元。", L"儲存設定", MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L5034 對話框 | if (!exists \\|\\| MessageBoxW(hwnd, (L"設定「"+name+L"」已存在，要覆寫嗎？").c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L5037 對話框 | MessageBoxW(hwnd, (L"設定已儲存（"+name+L"）。").c_str(), L"儲存設定", MB_OK); | 原生MessageBox,無246-215漸層 | 部分 |
| L5048 對話框 | MessageBoxW(hwnd, L"名稱為空或包含非法字元。", L"重新命名", MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L5057 對話框 | MessageBoxW(hwnd, L"名稱為空或包含非法字元。", L"儲存設定", MB_OK\\|MB_ICONWARNING); | 原生MessageBox,無246-215漸層 | 部分 |
| L5061 對話框 | if (!exists \\|\\| MessageBoxW(hwnd, (L"設定「"+name+L"」已存在，要覆寫嗎？").c_str(), | 原生MessageBox,無246-215漸層 | 部分 |
| L5064 對話框 | MessageBoxW(hwnd, (L"設定已儲存（"+name+L"）。").c_str(), L"儲存設定", MB_OK); | 原生MessageBox,無246-215漸層 | 部分 |
| L5120 對話框 | MessageBoxW(hwnd, L"尚未設定匯出資料夾。", L"匯出資料夾", MB_OK); | 原生MessageBox,無246-215漸層 | 部分 |
| L5564 對話框 | if (g_page != 0 && MessageBoxW(hwnd, L"圖片只能在起始頁加入。\n要回到起始頁並加入這些圖片嗎？", | 原生MessageBox,無246-215漸層 | 部分 |
| L5579 對話框 | if (MessageBoxW(hwnd, L"圖片只能在起始頁加入。\n要回到起始頁並加入這張圖片嗎？", | 原生MessageBox,無246-215漸層 | 部分 |

### A 進階群組

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| L2766 建議調色盤 | 原版進階群組順序/CustomGroupBox | 群高128固定座標 | 部分 |
| L2769 自訂調色盤 | 原版進階群組順序/CustomGroupBox | 群高194固定座標 | 部分 |
| L2772 顏色模式 | 原版進階群組順序/CustomGroupBox | 群高56固定座標 | 部分 |
| L2774 調色盤選擇 | 原版進階群組順序/CustomGroupBox | 群高64固定座標 | 部分 |
| L2776 調色盤產生 | 原版進階群組順序/CustomGroupBox | 群高176固定座標 | 部分 |
| L2782 複雜度 | 原版進階群組順序/CustomGroupBox | 群高76固定座標 | 部分 |
| L2784 最小像素數 | 原版進階群組順序/CustomGroupBox | 群高84固定座標 | 部分 |
| L2786 抗鋸齒雜邊拒絕 | 原版進階群組順序/CustomGroupBox | 群高104固定座標 | 部分 |
| L2789 顏色分群 | 原版進階群組順序/CustomGroupBox | 群高64固定座標 | 部分 |
| L2791 自動更新 | 原版進階群組順序/CustomGroupBox | 群高56固定座標 | 部分 |
| L2793 分割編輯說明 | 原版進階群組順序/CustomGroupBox | 群高84固定座標 | 部分 |
| L2795 背景移除說明 | 原版進階群組順序/CustomGroupBox | 群高116固定座標 | 部分 |
| L2798 平滑度 | 原版進階群組順序/CustomGroupBox | 群高76固定座標 | 部分 |
| L2800 偵測尖角 | 原版進階群組順序/CustomGroupBox | 群高64固定座標 | 部分 |
| L2802 抗鋸齒引擎 | 原版進階群組順序/CustomGroupBox | 群高64固定座標 | 部分 |
| L2804 節點數 | 原版進階群組順序/CustomGroupBox | 群高84固定座標 | 部分 |
| L2806 自動更新 | 原版進階群組順序/CustomGroupBox | 群高56固定座標 | 部分 |
| L2808 改善與儲存設定 | 原版進階群組順序/CustomGroupBox | 群高84固定座標 | 部分 |
| L2810 改善結果 | 原版進階群組順序/CustomGroupBox | 群高76固定座標 | 部分 |

### N 視窗/浮動/狀態/Help/prompt/原生控件(audit15部分項複核)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| 視窗圖示尺寸 | ICO含48/32/16 | audit16A大圖示48+小16自繪,32由系統縮放(原ICO三尺寸) | 部分 |
| 最小高600 | 無絕對證據 | 600推定 | 部分 |
| 初始尺寸890x685 | size持久化,預設查不到 | 890x685推定 | 部分 |
| Help鈕位置 | 標題框內右側 | 72x26於標題框右 | 部分 |
| 提示標籤 | Please select字串 | 選擇頁提示54,95,145色推定 | 部分 |
| 導覽列 | control_flow Start/Back/Next半徑10 | 104x38半徑10左對齊 | 部分 |
| 狀態列右文 | 版本+連結 | zoom%+v1.0右margin5,無連結 | 部分 |
| 浮動導覽框 | floating_toolbar180半徑6 grid間距1 | 108x96框 nav34x30 pitch35/31 | 部分 |
| 浮動zoom框 | zoom_slider maxH150 range0-300 | 41x160框 slider37x150 | 部分 |
| 浮動圖層框 | floating_layer_button pad上下1 | 88寬框 layer84x28 | 部分 |
| Paths checkbox | 圖層區checkbox | 原生checkbox84x28 | 部分 |
| 拖放虛線框 | 36px #bebebe文字 | 450x380虛線半徑24推定 | 部分 |
| 色票Custom | 24x24 pitch26 8x3 | paint同規格邊框170推定 | 部分 |
| ColorPickerView | 41x80 | paint41x80雙色 | 部分 |
| Working齒輪 | 300x132標籤 | STATIC 300x132 | 部分 |
| Working進度條 | QProgressBar minH16 chunk12 | 高26=setFixedHeight max(26,fontH+12);audit16A chunk內縮border1+padding1=2修正 | OK |
| Help文字區 | edit_instructions透明無邊框 | STATIC透明 | 部分 |
| prompt對話框 | QInputDialog漸層246-215 | 自繪漸層380x170推定 | 部分 |
| prompt編輯框 | QLineEdit | 340x26 audit15A | 部分 |
| 檔案對話框 | Qt原生檔案對話框 | Win32原生 | 部分 |
| 選色對話框 | Qt QColorDialog | Win32 ChooseColor | 部分 |
| 選夾對話框 | Qt目錄對話框 | SHBrowseForFolder | 部分 |
| 下拉格式寬 | Formats 60x20 | combo60 itemH14 | 部分 |
| 批次下拉列 | FormLayout水平10垂直3 | 標籤110+下拉 pitch29 | 部分 |
| 進階下拉/滑桿列 | GroupBox margins9/15/9/6 | 固定座標群內控件 | 部分 |
| checkbox高 | Qt預設約fontH | 24高原生 | 部分 |
| radio高 | Qt預設 | 24高原生 | 部分 |
| trackbar高 | SliderWidget grid spacing3 | 26高原生ticks | 部分 |
| log編輯框 | 批次log多行唯讀 | 110高原生捲軸 | 部分 |
| filename列 | 標籤+spacing4+LineEdit+Completer | 標籤60+EDIT,補全屬B域 | 部分 |
| quick save列 | 按鈕列spacing1高20 Save minW60 | 100/80/80x20間距1 | 部分 |
| export options表單 | FormLayout10/3推定 | 標籤110下拉pitch31 | 部分 |
| mode按鈕列 | 無絕對證據 | 104x36 pitch112 | 部分 |
| view按鈕 | 原版圖層無並排 | 76x30隱藏死控件盤點屬B域 | 部分 |
| start按鈕 | control_flow半徑10 | 104x38 | 部分 |
| update按鈕 | center_text maxW80 | 80x32 audit16A(center_text高公式方向,pitch不變,推定) | 部分 |
| recent toggle高 | CustomToolButton高公式 | 36高未改(pitch耦合) | 部分 |
| saved toggle高 | 同上 | 36高 | 部分 |
| trouble按鈕高 | minH32 minW70 | 220x32 | 部分 |
| flatten按鈕高 | wide99高推定32 | 99x32 | 部分 |
| seg工具鈕 | 工具列圖示鈕推定 | 76x32 audit15A pitch82/46 | 部分 |
| bg工具鈕 | 同上 | 76x32 audit15A | 部分 |
| batch按鈕 | QPushButton minW80 | 130/160x32 audit15A | 部分 |
| work取消鈕 | kill圖示control_flow | 140x32文字代圖示 | 部分 |

### X1 按鈕逐狀態內容框算術(新域)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| QPushButton 預設 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1 | OK |
| QPushButton hover:!checked 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1 | OK |
| QPushButton focus:!checked 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1 | OK |
| QPushButton checked 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1 | OK |
| QPushButton hover:pressed:checked 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1 | OK |
| QPushButton hover:pressed:!checked 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1 | OK |
| QPushButton focus:pressed:!checked 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1 | OK |
| QPushButton disabled(無規則) 內容框 | pad3/hover2/pressed3,3,1,1 border1/2 | drawSmallButton通用 contentL4/R4,pressed5/3,shiftY1;disabled文字灰背景照常 | 部分 |
| CustomToolButton 預設 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id | OK |
| CustomToolButton hover:!checked 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id | OK |
| CustomToolButton focus:!checked 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id | OK |
| CustomToolButton checked 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id | OK |
| CustomToolButton hover:pressed:checked 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id | OK |
| CustomToolButton hover:pressed:!checked 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id | OK |
| CustomToolButton focus:pressed:!checked 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id | OK |
| CustomToolButton disabled(無規則) 內容框 | 同QPushButton,text-align left | 同通用,leftAlign依id;disabled文字灰背景照常 | 部分 |
| floating_icon_button 預設 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0 | OK |
| floating_icon_button hover:!checked 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0 | OK |
| floating_icon_button focus:!checked 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0 | OK |
| floating_icon_button checked 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0 | OK |
| floating_icon_button hover:pressed:checked 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0 | OK |
| floating_icon_button hover:pressed:!checked 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0 | OK |
| floating_icon_button focus:pressed:!checked 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0 | OK |
| floating_icon_button disabled(無規則) 內容框 | pad1,hover pad1,pressed1,1,0,0 | contentL2/hover3/pressed3,R2/hover3/pressed2,shiftY0;disabled文字灰背景照常 | 部分 |
| floating_layer_button 預設 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0 | OK |
| floating_layer_button hover:!checked 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0 | OK |
| floating_layer_button focus:!checked 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0 | OK |
| floating_layer_button checked 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0 | OK |
| floating_layer_button hover:pressed:checked 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0 | 部分 |
| floating_layer_button hover:pressed:!checked 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0 | 部分 |
| floating_layer_button focus:pressed:!checked 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0 | 部分 |
| floating_layer_button disabled(無規則) 內容框 | 上下pad1,pressed上1下0,左右沿用3/pressed3,1 | contentL4/pressed5,R4/pressed3,audit16A shiftY1->0;disabled文字灰背景照常 | 部分 |
| center_text 預設 內容框 | minW52 pad3系 | 通用狀態機 | OK |
| center_text hover:!checked 內容框 | minW52 pad3系 | 通用狀態機 | OK |
| center_text focus:!checked 內容框 | minW52 pad3系 | 通用狀態機 | OK |
| center_text checked 內容框 | minW52 pad3系 | 通用狀態機 | OK |
| center_text hover:pressed:checked 內容框 | minW52 pad3系 | 通用狀態機 | OK |
| center_text hover:pressed:!checked 內容框 | minW52 pad3系 | 通用狀態機 | OK |
| center_text focus:pressed:!checked 內容框 | minW52 pad3系 | 通用狀態機 | OK |
| center_text disabled(無規則) 內容框 | minW52 pad3系 | 通用狀態機;disabled文字灰背景照常 | 部分 |
| wide_button_99 預設 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99 | OK |
| wide_button_99 hover:!checked 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99 | OK |
| wide_button_99 focus:!checked 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99 | OK |
| wide_button_99 checked 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99 | OK |
| wide_button_99 hover:pressed:checked 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99 | OK |
| wide_button_99 hover:pressed:!checked 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99 | OK |
| wide_button_99 focus:pressed:!checked 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99 | OK |
| wide_button_99 disabled(無規則) 內容框 | minW90(固定寬99) pad3系 | 通用狀態機,寬99;disabled文字灰背景照常 | 部分 |
| control_flow_button 預設 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign | OK |
| control_flow_button hover:!checked 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign | OK |
| control_flow_button focus:!checked 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign | OK |
| control_flow_button checked 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign | OK |
| control_flow_button hover:pressed:checked 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign | OK |
| control_flow_button hover:pressed:!checked 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign | OK |
| control_flow_button focus:pressed:!checked 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign | OK |
| control_flow_button disabled(無規則) 內容框 | radius10 pad3系 left | 通用狀態機 radius10 leftAlign;disabled文字灰背景照常 | 部分 |
| toggle_groupbox_title 預設 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0 | OK |
| toggle_groupbox_title hover:!checked 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0 | OK |
| toggle_groupbox_title focus:!checked 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0 | OK |
| toggle_groupbox_title checked 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0 | OK |
| toggle_groupbox_title hover:pressed:checked 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0 | OK |
| toggle_groupbox_title hover:pressed:!checked 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0 | OK |
| toggle_groupbox_title focus:pressed:!checked 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0 | OK |
| toggle_groupbox_title disabled(無規則) 內容框 | expanded上5下0/收合5 pad3系 left | 通用狀態機 radius5/expanded下0;disabled文字灰背景照常 | 部分 |
| WizardButton 預設 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調 | 部分 |
| WizardButton hover:!checked 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調 | 部分 |
| WizardButton focus:!checked 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調 | 部分 |
| WizardButton checked 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調 | 部分 |
| WizardButton hover:pressed:checked 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調 | 部分 |
| WizardButton hover:pressed:!checked 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調 | 部分 |
| WizardButton focus:pressed:!checked 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調 | 部分 |
| WizardButton disabled(無規則) 內容框 | radius10 pad3系 left,selected/recommended調 | drawButtonFace+audit16A hover保留調;disabled文字灰背景照常 | 部分 |
| menu_tool_button 預設 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed) | OK |
| menu_tool_button hover:!checked 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed) | OK |
| menu_tool_button focus:!checked 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed) | OK |
| menu_tool_button checked 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed) | OK |
| menu_tool_button hover:pressed:checked 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed) | OK |
| menu_tool_button hover:pressed:!checked 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed) | OK |
| menu_tool_button focus:pressed:!checked 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed) | OK |
| menu_tool_button disabled(無規則) 內容框 | pad3,3,8,3 hover2,2,7,2 pressed3,3,6,1 indicator8 right4 | comboProc content x4/R9,pressed x5/R8,indicator cx=R-8(+1 pressed);disabled文字灰背景照常 | 部分 |
| more_options_button 預設 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12 | OK |
| more_options_button hover:!checked 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12 | OK |
| more_options_button focus:!checked 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12 | OK |
| more_options_button checked 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12 | OK |
| more_options_button hover:pressed:checked 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12 | OK |
| more_options_button hover:pressed:!checked 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12 | OK |
| more_options_button focus:pressed:!checked 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12 | OK |
| more_options_button disabled(無規則) 內容框 | font12 pad3,3,14,3 hover2,2,13,2 pressed3,3,12,1 indicator right8 | contentL4/R15,pressed5/14,indicator cx=R-12;disabled文字灰背景照常 | 部分 |

### X2 PE/資源/匯入(新域)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| PE subsystem | GUI子系統(objdump -p) | -mwindows連結 | OK |
| PE manifest | 無manifest/dpiAware字串 | PMv2程式化(audit15A) | 部分 |
| ICO尺寸48 | PE資源48/32/16 32bpp | audit16A hIcon48自繪 | 部分 |
| ICO尺寸32 | 同上 | 系統由48縮放,無獨立32 | 部分 |
| ICO尺寸16 | 同上 | hIconSm16自繪 | 部分 |
| 視窗類別背景 | central245/sidebar180/漸層246-215 | COLOR_BTNFACE底+paint全幅漸層 | 部分 |
| 視窗類別游標 | Qt預設箭頭,QCursor呼叫盤點 | IDC_ARROW | OK |
| CS_DBLCLKS | Qt雙擊事件 | wc.style CS_DBLCLKS | OK |
| 匯入 engine_project.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 Qt6Core.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 Qt6Gui.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 Qt6Network.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 Qt6Widgets.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 ADVAPI32.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 KERNEL32.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 SHELL32.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 msvcrt.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 libgcc_s_seh-1.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 libstdc++-6.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |
| 匯入 libwinpthread-1.dll | objdump -p DLL Name | 單一exe不依賴原廠DLL,系統DLL+GDI+代行 | 部分 |

### X3 原版資源圖示盤點(不複製,自繪代)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| 1downarrow.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 1downarrow_small.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 1leftarrow.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 1rightarrow.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 1rightarrow_small.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 1uparrow.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 2downarrow.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 2rightarrow.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| 2uparrow.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| add_color.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| arrow-left.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| arrow-right.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| basic_interface.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| checker.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| checkmark.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| clipboard_too_large.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| colorpicker.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| control_panel.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| delete_color.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| destroy_base.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| destroy_click.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| destroy_hover.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| divide_and_conquer.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| down.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| drag_and_drop_target.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| editclear.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| editpaste.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| editpaste_disabled.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| eula.txt | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| filesave-2.0.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| filesave-2.0_disabled.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| fill.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| fitzoom.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| fixed_palette_alt.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| flag_us.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| flatten_to_color.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| flatten_to_transparent.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| flexible_palette_alt.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| folder_open.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| gears.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| go_button.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| hand.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| hotsync.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| image_icon.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| image_icon_broken.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| kill.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| left.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| lock_and_key.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| logo_aa_complexity_low.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| logo_aa_complexity_medium.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| logo_complexity_low.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| logo_complexity_medium.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| open-folder.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| palette_picker.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| palette_picker_alt.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| pencil.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| photo_complexity_high.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| photo_complexity_low.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| photo_complexity_medium.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| pinched.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| play.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| play_green.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| player_end_green.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| player_start.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| question_mark.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| recenter.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| redo-small.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| redo_dark.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| remove_background.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| reset.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| right.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| scale_to_window.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| table_of_contents.html | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| two_color_image.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| type_logo.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| type_logo_aa.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| type_photo.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| undo-small.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| undo_dark.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| up.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| vectorgfx.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| vectorgfx_disabled.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| vectorgfx_icon.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| view_text.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| vmde.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| wpi_batch.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| wpi_folder_open_plus.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| wpi_open_in_explorer.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |
| zap_demo.png | strings :/Resources/ 實抽 | 不用原廠圖,自繪圖形/字元/文字代,形態近似 | 部分 |

### X4 原生控件形態矩陣(新域)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| QCheckBox 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QCheckBox 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QCheckBox 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QCheckBox 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QCheckBox hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QCheckBox focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QCheckBox disabled | Qt預設灰 | 文字灰128 | 部分 |
| QCheckBox 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QRadioButton 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QRadioButton 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QRadioButton 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QRadioButton 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QRadioButton hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QRadioButton focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QRadioButton disabled | Qt預設灰 | 文字灰128 | 部分 |
| QRadioButton 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QComboBox 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QComboBox 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QComboBox 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QComboBox 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QComboBox hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QComboBox focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QComboBox disabled | Qt預設灰 | 文字灰128 | 部分 |
| QComboBox 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QLineEdit 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QLineEdit 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QLineEdit 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QLineEdit 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QLineEdit hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QLineEdit focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QLineEdit disabled | Qt預設灰 | 文字灰128 | 部分 |
| QLineEdit 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QListWidget 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QListWidget 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QListWidget 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QListWidget 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QListWidget hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QListWidget focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QListWidget disabled | Qt預設灰 | 文字灰128 | 部分 |
| QListWidget 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QSlider(進階) 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QSlider(進階) 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QSlider(進階) 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QSlider(進階) 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QSlider(進階) hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QSlider(進階) focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QSlider(進階) disabled | Qt預設灰 | 文字灰128 | 部分 |
| QSlider(進階) 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QLabel 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QLabel 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QLabel 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QLabel 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QLabel hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QLabel focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QLabel disabled | Qt預設灰 | 文字灰128 | 部分 |
| QLabel 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QToolTip 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QToolTip 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QToolTip 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QToolTip 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QToolTip hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QToolTip focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QToolTip disabled | Qt預設灰 | 文字灰128 | 部分 |
| QToolTip 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QMenu 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QMenu 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QMenu 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QMenu 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QMenu hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QMenu focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QMenu disabled | Qt預設灰 | 文字灰128 | 部分 |
| QMenu 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QDialog 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QDialog 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QDialog 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QDialog 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QDialog hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QDialog focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QDialog disabled | Qt預設灰 | 文字灰128 | 部分 |
| QDialog 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QMessageBox 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QMessageBox 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QMessageBox 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QMessageBox 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QMessageBox hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QMessageBox focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QMessageBox disabled | Qt預設灰 | 文字灰128 | 部分 |
| QMessageBox 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |
| QScrollArea 高 | Qt sizeHint/stylesheet | 固定高24-32推定 | 部分 |
| QScrollArea 字體 | Qt預設字體 | Microsoft JhengHei 16/14 | 部分 |
| QScrollArea 邊框 | 無stylesheet規則 | 原生邊框/owner-draw140 | 部分 |
| QScrollArea 背景 | 無stylesheet規則 | 原生/漸層246-215 | 部分 |
| QScrollArea hover | Qt樣式預設 | 原生或owner-draw橘框 | 部分 |
| QScrollArea focus | Qt樣式預設 | 綠框(owner-draw)/原生 | 部分 |
| QScrollArea disabled | Qt預設灰 | 文字灰128 | 部分 |
| QScrollArea 捲軸 | 政策AlwaysOn/Off盤點 | 原生捲軸/滾輪代 | 部分 |

### X5 字體/顏色token(新域)

| 項目 | 證據 | 現況/修正 | 判定 |
|---|---|---|---|
| 字體16 | g_font/g_fontBold | 控件預設 | 部分 |
| 字體14 | g_fontSmall | 說明/群標題 | 部分 |
| 字體24粗 | g_fontTitle | heading | 部分 |
| 字體17 | wizard_page_title_label font-size17 | paint titleFont17 | 部分 |
| 字體12 | more_options font-size12 | f12 | 部分 |
| 字體36 #bebebe | 拖放提示div | paint big36 | 部分 |
| 字體10 | 批次縮圖檔名 | nameFont10 | 部分 |
| 字體13 | 狀態列/建議標籤 | sf/recFont13 | 部分 |
| 顏色 140,140,140 border | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 245->200 按鈕漸層 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 255->190 hover漸層 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 200->245 pressed漸層 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 orange checked/hover框 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 green focus框 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 246->215 頁面漸層 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 240->210 groupbox漸層 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 180 sidebar/toolbar | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 240 statusbar | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 186,187,217 #babbd9標題 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 226/214 even/odd列 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 brown/blue LabelLink | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 201,221,255 recommended | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 207,255,207 selected | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 171,237,172->40,210,43 progress chunk | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 143,143,145 #8f8f91 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 190,190,190 #bebebe拖放 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 102,0,0 #660000 trouble/alert | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 255,255,204 #ffffcc alert底 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 0,102,0 #006600 selected標籤 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 0,0,102 #000066 recommended/標題 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 0,100,0 darkgreen已儲存 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 54,95,145 提示藍(推定) | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | 部分 |
| 顏色 245,245,245 central | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |
| 顏色 128 disabled灰 | stylesheet/strings實抽 | paint/drawButtonFace對應色值 | OK |

## 驗證

zig 交叉編譯通過：`../zig-x86_64-linux-0.14.1/zig c++ -target x86_64-windows-gnu -O2 -s -municode -std=c++17 -o /tmp/audit16A.exe src/engine.cpp src/image_io.cpp src/main_win32.cpp -lgdiplus -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -luser32 -lole32 -luuid`（2,458,624 bytes,含B域並行改動，未覆寫交付 exe）。未 Windows 實機驗證。
