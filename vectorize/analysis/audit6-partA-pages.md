# 第六輪 GUI 優先審計 Part A：頁面控件存在/順序/文字/尺寸/顏色/狀態

日期：2027-01-01。範圍：只審計不改檔；未執行原版 exe。證據：`analysis/vm-install/PFiles64/Vector Magic/Vector Magic.exe`（2.6MB，sha256 469ecda6…596fa）本輪 `strings` 實抽 stylesheet/UI 字串 + `objdump -p` PE 頭確認 + 既有 `analysis/gui-*.md`、`gui-24pages-audit.md`、`gui-missing-pages.md`、`writer-part-palette-gui.md`、`audit*.md` 反組譯證據（函式位址/IAT 立即數）。對照：`src/main_win32.cpp`（3971 行）逐項。繁中文字以翻譯對應判定，不抄原廠圖/說明長句。

## 頁面映射（22 頁 → 現行實作）

| # | 原版頁 | 現行位置 | 形態 |
|---|---|---|---|

| 1 | Load Image | g_page0 | 獨立 |
| 2 | Batch Processing | extra2 前段 | 合併 |
| 3 | Batch Settings | extra2 中段(y640+) | 合併 |
| 4 | Batch Summary | extra2 尾段 | 合併 |
| 5 | Wizard Mode | g_page1 | 獨立 |
| 6 | Image Type | page2 step1 | 獨立(附加mode/heading列) |
| 7 | Transparency | extra0 | 獨立 |
| 8 | Output Detail | page2 step3(photo) | 共用step3 |
| 9 | Input Quality aa | page2 step3(aa) | 共用step3 |
| 10 | Input Quality logo | page2 step3(logo) | 共用step3 |
| 11 | Color Mode | extra7 | 獨立 |
| 12 | Palette fixed | extra1 | 獨立 |
| 13 | Palette adv | advanced群1-5 | 合併19群 |
| 14 | Image Segmentation | advanced群6-10 | 合併19群 |
| 15 | Edit Segmentation | extra3 | 獨立(sidebar工具列) |
| 16 | Remove Background | extra4 | 獨立(sidebar工具列) |
| 17 | Path Smoothing | advanced群13-17 | 合併19群 |
| 18 | Export single | extra5 | 與adv/bitmap合併+重複控件 |
| 19 | Export adv | extra5共用 | 合併 |
| 20 | Review | page2 step4 | 獨立 |
| 21 | Export Bitmap | extra5尾段 | 合併 |
| 22 | Working | extra6 | 獨立 |

## 統計表

比對總數：**370 項**（≥350）。一致 121、錯誤 187、缺口 36、無證據 26。

| 區 | 項數 | 一致 | 錯誤 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| 00 共通框架 | 55 | 18 | 32 | 0 | 5 |
| 01 Load Image | 24 | 11 | 11 | 1 | 1 |
| 02 Batch Processing | 15 | 3 | 7 | 5 | 0 |
| 03 Batch Settings | 20 | 6 | 8 | 1 | 5 |
| 04 Batch Summary | 7 | 0 | 5 | 1 | 1 |
| 05 Wizard Mode | 13 | 6 | 5 | 2 | 0 |
| 06 Image Type | 11 | 5 | 5 | 1 | 0 |
| 07 Transparency | 16 | 7 | 7 | 1 | 1 |
| 08 Output Detail(photo) | 10 | 2 | 6 | 1 | 1 |
| 09 Input Quality(logo_aa) | 10 | 2 | 6 | 1 | 1 |
| 10 Input Quality(logo) | 10 | 2 | 6 | 1 | 1 |
| 11 Color Mode | 9 | 4 | 4 | 1 | 0 |
| 12 Palette Selection(fixed) | 24 | 13 | 8 | 1 | 2 |
| 13 Palette Selection(adv) | 15 | 3 | 10 | 1 | 1 |
| 14 Image Segmentation | 9 | 3 | 4 | 1 | 1 |
| 15 Edit Segmentation | 10 | 3 | 5 | 1 | 1 |
| 16 Remove Background | 8 | 3 | 4 | 1 | 0 |
| 17 Path Smoothing | 8 | 3 | 4 | 1 | 0 |
| 18 Export Result(single) | 18 | 8 | 8 | 2 | 0 |
| 19 Export Result(adv) | 9 | 0 | 2 | 6 | 1 |
| 20 Review Result | 12 | 3 | 7 | 2 | 0 |
| 21 Export Bitmap | 10 | 2 | 4 | 3 | 1 |
| 22 Working | 13 | 6 | 6 | 0 | 1 |
| 23 預覽浮動(跨頁) | 14 | 4 | 8 | 1 | 1 |
| 24 進階群11/12/18/19與細節 | 20 | 4 | 15 | 0 | 1 |
| **合計** | **370** | **121** | **187** | **36** | **26** |

## 優先錯誤清單（先修這些；完整逐項見下表「錯誤/缺口」列）

1. **checked≠selected 混淆**：WizardButton `:checked` 橘、`[selected]` 綠漸層、`[recommended]` 藍漸層是三態；現行 checked 直接綠、永不橘，pressed/disabled/hover 底色全缺（3673-3703）。小按鈕/GroupBox/Toggle/進度條/zoom/浮動框同樣未套 stylesheet（原生 Win32）。
2. **標題框文字錯 + 提示缺席**：主流程標題框一律「點陣圖轉向量圖」，「請選擇最佳選項：」僅前兩頁；附加 mode 列+heading24bold+desc 把選擇項從 y124 擠到 y222（1142-1145,1452,1640-1641）。
3. **導覽列壓狀態列**：footer58 與 status24 重疊 14px（1283-1298,1448-1449）。
4. **死控件/死頁**：檢視三鈕、符合、舊滑桿組永遠隱藏；step0/step2 無入口（1454-1455,1431,1644-1670）。
5. **合併頁未拆**：Batch 三頁、Palette adv/Segmentation/Smoothing（19 群）、Export single/adv/Bitmap 共用；Export 頁 Quick/Drag/Bitmap/格式控件重複兩組且順序錯（1596-1610 vs 1879-1960）。
6. **Recommended 硬編碼**：Import/Basic/Medium 永遠藍調（3682-3685），無證據。
7. **剪貼簿預覽缺 + 文字被蓋**：無獨立 98×29 預覽；Paste 圖示內「剪貼簿沒有圖片」被後畫白紙 rect 覆蓋（3727-3741）。
8. **Working 第二條進度永遠 0**、階段 label 固定「—」；進度條無綠 chunk/置中文字（1613-1626,3595）。
9. **Review 缺 Current Palette、Skip 位置錯、附加匯出鈕**（1690-1714）；**工具列應浮動右中卻在 sidebar 格狀排列**（1578-1590）。
10. **Recent/Saved/Log 應 ToggleGroupBox 清單**（even226/odd214、LabelLink 藍/棕），現為單顆按鈕或 label（1503-1504,1636-1637,1863-1864）。

## 逐項比對（證據值 vs 現值 / 行號 / 建議修正）

判定：一致=證據支持且現值相符；錯誤=有證據證明不一致；缺口=證據控件不存在/未接；無證據=原版值查不到、現值為推定（勿宣稱一致）。行號皆 `src/main_win32.cpp`。


### 00 共通框架（55 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | sidebar 寬 | setFixedWidth(357) | kPanelW=357 | 40 | — |
| 2 | 錯誤 | sidebar 外框底色 | #sidebar bg rgb(180,180,180),border 1px rgb(140,140,140),右/上/下框寬0 | 僅左豎線140，面板直接246→215漸層，無180灰框 | 1110-1120 | 畫180外框或至少上下/左邊界層次 |
| 3 | 一致 | WizardPage 漸層 | 246,246,246→215,215,215 垂直 | 同值垂直漸層 | 1104-1117 | — |
| 4 | 錯誤 | central_widget 底色 | rgb(245,245,245) | 全窗先鋪246→215，預覽無圖白、 有圖棋盤格，無245中央區 | 1103-1108,1255-1257 | 預覽外圍/中央區改245 |
| 5 | 一致 | 內容 x/寬 | sidebar margins4/3/3/3+page8/5/8/5→x12,w334,右緣346 | x=12,w=kPanelW-23=334 | 1479 | — |
| 6 | 一致 | 標題框位置/寬 | x12,y8,w334 | panelX+12,8-syOff,kPanelW-23 | 1126 | — |
| 7 | 無證據 | 標題框高 | 17px字+margins5/5，確切高無立即數 | 36 | 1126 | 勿宣稱精確；實機量測後定 |
| 8 | 一致 | 標題框色/圓角 | #babbd9,border同色,radius5 | 186,187,217,r5 | 1123-1134 | — |
| 9 | 一致 | 標題字級 | 17px regular,transparent,padding0 | 17px regular黑字自繪 | 1137-1143 | — |
| 10 | 錯誤 | 主流程頁標題文字 | 各頁標題(Image Type/Input Quality/Output Detail/Palette Selection等) | page2 step≠4一律「點陣圖轉向量圖」，真頁名只在下方heading或全缺 | 1142,1395-1422 | 標題框改逐頁頁名 |
| 11 | 錯誤 | 提示標籤存在範圍 | 選擇頁「Please select the best option:」wordWrap | 僅g_page<2繪製；類型/細節/透明/顏色/Review皆無 | 1144-1145 | 所有選擇項頁補提示 |
| 12 | 無證據 | 提示標籤 y/高 | 標題框下 spacing3，字高推算 | y50,14px #365F91 | 1138-1145 | 實機對照 |
| 13 | 錯誤 | 提示/說明色歸屬 | 說明色#365F91(help CSS)；一般QLabel margin-left5 | 僅g_desc藍54,95,145，其餘label黑且x12無+5 | 1140,1528-1530,3852 | 區分說明與一般label，補margin |
| 14 | 錯誤 | Help 按鈕形態 | question_mark圖示,checkable,toggleHelp | 文字「? 說明」72×26原生按鈕，非checkable | 1632,1383 | 改圖示型checkable並同步pressed態 |
| 15 | 無證據 | Help 按鈕尺寸 | 無固定尺寸證據 | 72×26,x266右緣338(框內margin8) | 1383 | 保留但標推定 |
| 16 | 錯誤 | QScrollArea 實體捲軸 | scroll_area border1px140,水平AlwaysOff,垂直AlwaysOn,widgetResizable | 僅滾輪g_scrollY，無捲軸控件/邊框，鍵盤捲動缺 | 1341-1362,3358-3375 | 補常顯垂直捲軸與邊框 |
| 17 | 一致 | 捲動範圍/換頁重置 | 內容可捲、導覽固定 | 依內容底動態maxScroll，換頁key重置，Working不捲 | 1341-1362 | — |
| 18 | 錯誤 | 捲動步進 | Qt預設/無自訂證據 | 固定60px/格，palette list 28px | 3372,3367 | 標偏離或依Qt預設換算 |
| 19 | 一致 | WizardButton 高/間距 | fixedHeight100,VBox spacing3 | bigBtn h100,y pitch103 | 1502,1513,1521 | — |
| 20 | 一致 | WizardButton 圓角/邊框 | radius10,border1px rgb(140,140,140),padding3 | r10,border140/1px | 3688-3703 | — |
| 21 | 一致 | WizardButton 預設漸層 | 245,245,245→200,200,200 | 非recommended/checked同值 | 3686-3687 | — |
| 22 | 一致 | selected 漸層 | 245→207,255,207 | checked時bot=207,255,207 | 3686-3687 | — |
| 23 | 一致 | recommended 漸層 | 201,221,255→200,200,200 | recommended未checked同值 | 3686-3687 | — |
| 24 | 一致 | selected+recommended | 201,221,255→207,255,207 | 雙態同值 | 3686-3687 | — |
| 25 | 錯誤 | WizardButton checked 態 | :checked background orange(與selected屬性分開) | checked=綠漸層，永不橘；checked/selected混為一態 | 3679,3686-3687 | 分開checked橘與selected綠 |
| 26 | 錯誤 | WizardButton pressed 態 | hover/focus:pressed未checked漸層反轉200→245,border2px140,padding3/3/1/1；pressed:checked橘 | 未讀ODS_SELECTED，pressed無變化 | 3699-3703 | 補pressed繪製 |
| 27 | 錯誤 | WizardButton hover/focus 底色 | hover/focus未checked 255→190,border2px orange/green,padding2 | 僅邊框橘255,165,0/綠0,128,0，底色不變 | 3699-3703 | 補255→190漸層，orange/green用CSS原色 |
| 28 | 錯誤 | WizardButton disabled 態 | Qt disabled外觀(stylesheet未明示灰值) | 未讀ODS_DISABLED，停用大按鈕與啟用同繪 | 3673-3703 | 補disabled灰化/文字灰 |
| 29 | 一致 | 圖示框尺寸/圓角/邊 | 104×92,radius10,border1px #8f8f91,padding-top21 | 104×92,r10,143,143,145 | 3705-3715 | — |
| 30 | 錯誤 | 圖示框位置 | frame margins1，圖示左、文字右spacing5 | icon x+1,y+4；y置中推定，padding-top21未落實(自繪圖置中) | 3705,3835 | 標y推定；圖示內容勿宣稱原版 |
| 31 | 一致 | 大按鈕標題字 | bold 12px,margin-bottom2 | 12px bold,色30,30,30 | 3829-3836 | — |
| 32 | 錯誤 | 大按鈕說明字 | <ul><li>清單,li margin-left-1.75em,wordWrap RichText | 14px純文字\n分行,色80,80,80,無bullet/縮排 | 3830-3837 | 補清單符號與換行排版 |
| 33 | 錯誤 | Recommended/Selected 標籤位置色 | <b>Recommended</b>/<b>Selected</b>在文字區 | 底部y+78藍30,80,180「建議」/綠0,102,0「已選取」，雙標籤間距36固定 | 3838-3847 | 位置/色無證據，改依文字流排版 |
| 34 | 錯誤 | Recommended 硬編碼 | 分類/流程推薦屬性逐頁設定 | LOAD_IMPORT、MODE_BASIC、DETAIL_MED永遠藍調推薦，無證據 | 3682-3685 | 僅保留有證據推薦(類型分類/Medium說明) |
| 35 | 錯誤 | 一般小按鈕樣式 | QPushButton radius4,245→200,border140,padding3,min-width80,checked橘,hover/focus同大按鈕 | 原生Win32按鈕，無漸層/圓角/橘checked | 1310-1316,1525-1527 | owner-draw小按鈕統一stylesheet |
| 36 | 錯誤 | 小按鈕高 | 字體推算；一般helper min70×32，QuickSave/Formats h20 | smallBtn一律h38，模式/Recent h36 | 1525-1527,1386-1387,1452 | 逐類改32/20/字高 |
| 37 | 錯誤 | GroupBox 樣式 | 240→210漸層,radius10,border140,margin-top10,標題牌left11 padding2/7 radius5 bg240 | BS_GROUPBOX原生框，無漸層/標題牌 | 1747-1751 | 自繪GroupBox |
| 38 | 錯誤 | GroupBox 內距/間距 | margins9/15/9/6，群間spacing3+margin-top10 | 內容x+9,top=ay+22,群距h+13；下內距未保證6 | 1747-1751 | top改+15起算並校群高 |
| 39 | 錯誤 | ToggleGroupBox | 標題鈕1rightarrow/1downarrow_small,展開上圓角5下0/收合全5,框240→210上左角0其餘10 | Recent/Saved/Log皆普通按鈕或label，無展開收合 | 1636-1637,1863,1864 | 實作toggle群組 |
| 40 | 一致 | 底部導覽三鈕存在/序 | StartOver/Back/Next control_flow_button | 起始/上一步/下一步 x4/127/250 w104 | 1391-1393,1448-1449 | — |
| 41 | 錯誤 | 導覽鈕樣式/文字 | control_flow radius10,245→200,圖示player_start/1leftarrow/1rightarrow | 原生按鈕+文字「⏮/＜/下一步▶」，Review末改「完成」 | 1638,1995-1996,1445 | 改radius10自繪+圖示，文字依證據 |
| 42 | 錯誤 | 導覽列與狀態列重疊 | status_bar在central下方，導覽在sidebar內不重疊 | footerH58但狀態列佔底24，導覽y=bottom-48 h38→下14px壓狀態列 | 41,1283-1298,1448-1449 | 導覽上移至status之上或footer改82 |
| 43 | 錯誤 | Back 啟用狀態 | 依頁面歷史buttonStatusChanged | g_page>0且(page<2或step>0)；extra頁一律啟用，advanced step0停用可能誤 | 1444 | 逐頁歷史表 |
| 44 | 錯誤 | Next 啟用/文字狀態 | Next依頁面可前進狀態 | page1/3一律啟用，page2有圖或step>0；末步文字完成且點擊變存檔 | 1445-1446,3176-3177 | 逐頁狀態表，勿以存檔冒充Next |
| 45 | 一致 | 主視窗最小寬 | setMinimumWidth864 | ptMinTrackSize864×600 | 3866-3869 | — |
| 46 | 無證據 | 主視窗最小高/預設尺寸/位置 | 預設查不到，QSettings size/is_maximized持久化 | minH600,預設890×685@(100,10),clamp864-4000/366-3000 | 3868,3920-3924 | 標推定 |
| 47 | 一致 | 視窗尺寸/最大化持久化 | size/is_maximized | size_w/size_h/is_maximized登錄 | 3880-3887,3920-3926 | — |
| 48 | 錯誤 | 視窗標題 | Vector Magic Desktop Edition | 點陣圖轉向量圖(品牌偏離明示) | 3922-3924 | 保留自家品牌但標偏離 |
| 49 | 錯誤 | 狀態列內容/序 | 左資訊，右zoom%+官網連結+v1.21,padded margin5/5,bg240,上框140 | 左僅尺寸，右「zoom% v1.0」，無連結，版本不同 | 1282-1298 | 補連結/資訊，版本標自家 |
| 50 | 無證據 | 狀態列高 | 字體推算 | 24,字13px,y底-20 | 1283-1298 | 實機對照 |
| 51 | 錯誤 | 字體系統 | Qt預設字體；標題17,大按鈕標題12,more_options12,help arial12/Cambria | 全域Microsoft JhengHei 16/16bold/24bold/14 | 3900-3908 | 逐控件字級，heading24bold過大 |
| 52 | 錯誤 | 模式切換列附加 | 模式僅Wizard Mode頁三選項，進階頁為19群 | page2頂部常駐全自動/基本/進階三鈕104×36 y76，擠壓內容 | 1482-1486,1378,1452 | 移除常駐列或標明確偏離 |
| 53 | 錯誤 | 死控件:檢視三鈕/符合 | 圖層Bitmap/Segments/Vector/Paths，無並排檢視鈕 | 原圖/向量/並排+符合建立後永遠SW_HIDE | 1488-1493,1454-1455,1988-1989 | 刪除死控件 |
| 54 | 錯誤 | 死控件:舊滑桿組 | 進階用19群控件 | g_advCtrls四滑桿建立後永遠隱藏 | 1720-1742,1431 | 刪除 |
| 55 | 錯誤 | 死頁:step0/step2 | 基本流程Load→Mode→Type→Trans→Color→Detail→Review→Export | step0開啟鈕、step2自動色數+顏色滑桿無入口(g_step永不=0於page2/2) | 1644-1648,1664-1670,3159-3175 | 刪除或接回流程 |

### 01 Load Image（24 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Load Image | 載入圖片 | 1142 | — |
| 2 | 一致 | 提示 | Please select... | 請選擇最佳選項： | 1145 | — |
| 3 | 一致 | 選項1序/名 | Import from Folder(folder_open) | 從資料夾匯入 | 1496 | — |
| 4 | 一致 | 選項1說明 | Tip:recent.../Shortcut Ctrl-O | 提示+快速鍵Ctrl-O | 1496 | — |
| 5 | 一致 | 選項2序/名 | Paste from Clipboard(editpaste) | 從剪貼簿貼上 | 1497 | — |
| 6 | 一致 | 選項2說明 | Image currently on clipboard shown to the left. | 剪貼簿圖片顯示在左側 | 1497 | — |
| 7 | 一致 | 選項3序/名 | Batch Processing(wpi_batch) | 批次處理 | 1498 | — |
| 8 | 一致 | 選項3說明 | Process multiple images...same settings. | 以相同設定批次處理多張 | 1498 | — |
| 9 | 一致 | 三鈕尺寸/間距 | h100 spacing3 | y124/227/330 h100 | 1500-1502 | — |
| 10 | 錯誤 | 剪貼簿預覽控件 | 獨立預覽pixmap 98×29(或寬132歸屬未定),Arial,No image/Image too large,clipboard dataChanged更新 | 無獨立預覽；僅Paste大按鈕圖示內文字，且白紙rect後畫蓋住文字 | 3727-3741,3615-3618 | 補預覽控件並修繪序 |
| 11 | 錯誤 | Paste 停用狀態 | 無圖時editpaste_disabled/No image佔位 | EnableWindow依CF_DIB/HDROP，但owner-draw不灰化 | 2814-2815,3615-3618,3673-3703 | 補disabled繪製 |
| 12 | 錯誤 | Recent Folders 形態 | most_recent_dirs_widget清單列(LabelLink藍/棕,even226/odd214,padding-left4)+clearAll | 單顆「▶最近的資料夾」180×36彈選單 | 1503 | 改清單列+清除 |
| 13 | 錯誤 | Recent Images 形態 | most_recent_files_widget清單列+clearAll | 單顆「▶最近的圖片」180×36 | 1504 | 同上 |
| 14 | 無證據 | Recent 列高/筆數上限 | 查不到 | 按鈕h36 | 1503-1504 | 挖證據後定 |
| 15 | 錯誤 | Update 按鈕 | Update,center_text min52,maxWidth80,tooltip,spacing0區 | 80×36原生鈕，固定footer上方y=bottom-110 | 1633,1386 | 尺寸/位置依layout，補center_text樣式 |
| 16 | 錯誤 | More Options 按鈕 | more_options_button font12,padding-right14,indicator8×8 right8,InstantPopup | 140×36,16px,文字▾ | 1634,1387 | 改12px+indicator |
| 17 | 一致 | More Options 選單序 | About/Restore Default Settings/Change Language | 三項同序(品牌/語言偏離另計) | 2918-2921 | — |
| 18 | 錯誤 | Update/More 相對位置 | 附加區layout spacing0,Update max80 | Update x12 w80,More x206 w140,中間114空白,右緣346 | 1386-1387 | 依附加區layout重排 |
| 19 | 錯誤 | 拖放虛線框 | drag_and_drop_target.png圖片本身,尺寸查不到(截圖約450×440推定) | 自繪450×380圓角24虛線3px #bebebe | 1258-1270 | 標推定，勿宣稱尺寸一致 |
| 20 | 一致 | 拖放文字 | 36px #bebebe,寬450,y+196,兩行置中 | 36px,190,190,190,寬450,y+196 | 1271-1276 | — |
| 21 | 錯誤 | 拖放文字內容 | Drag and drop / your image here | 把圖片拖放到/這裡(翻譯可接受但斷行語意略異) | 1275 | 改兩行對應譯文 |
| 22 | 錯誤 | 無圖預覽底色 | mode10不畫checker,central245 | 白底填滿預覽 | 1255-1257 | 改245或查證 |
| 23 | 錯誤 | Next 無圖狀態 | Load頁未載入不可進Wizard Mode(推定依流程) | page0 Next啟用條件未含hasImage? page<2時Enable公式page==1\|\|3\|\|...故page0停用，正確但Back/Start文字重設附加 | 1444-1446,1393 | 保留停用，Start文字對齊StartOver |
| 24 | 缺口 | Help 逐頁檔 | wp_load_image.html | 自寫摘要key0 | 2672 | 補逐頁說明結構 |

### 02 Batch Processing（15 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁存在 | wp_load_batch.html獨立頁,Add Images選擇項 | 與Settings/Summary合併extra2單頁捲動 | 80,1563-1573,1825-1878 | 拆三頁 |
| 2 | 錯誤 | 頁標題 | Batch Processing/Add Images | 標題框批次處理+內label批次處理重複 | 1141,1548 | 去重複label |
| 3 | 缺口 | Add Images 大按鈕 | WizardButton+Tip:select more than one file | 小鈕加入檔案130×38+加入資料夾130×38 | 1549-1550 | 改大按鈕，資料夾為附加 |
| 4 | 一致 | 檔案清單最小高 | QListWidget minHeight180,ExtendedSelection | LISTBOX h180,LBS_EXTENDEDSEL | 1874-1877 | — |
| 5 | 錯誤 | 檔案清單位置/序 | 標題Files to process→清單→Clear/Remove列 | label y204,清單y232-412,Clear/Remove y418 | 1551-1554,1874 | — |
| 6 | 一致 | Clear all/Remove selected 文字序 | Clear all / Remove selected | 全部清除/移除所選同序 | 1553-1554 | — |
| 7 | 錯誤 | Clear/Remove 尺寸 | 按鈕列QHBox+addStretch,min80 | 各130×38,無stretch | 1553-1554 | 改min80字高 |
| 8 | 錯誤 | Remove 啟用狀態 | 有選取才啟用(推定) | 初始未停用，僅LBN_SELCHANGE後更新；清單空仍可按 | 2842-2844,1554 | 初始Disable並同步 |
| 9 | 缺口 | Recent Folders(批次) | batch_most_recent_dirs,tryAddingBatchFileFromMruDirectory | 本頁無 | 1563-1573 | 補批次Recent |
| 10 | 缺口 | Recent Images(批次) | Recent清單 | 本頁無 | 1563-1573 | 補 |
| 11 | 錯誤 | 開始/取消批次鈕 | 原版以Next/Working取消推進，無Start/Cancel小鈕證據 | 開始160×38/取消130×38 y540,位於設定之前 | 1555-1557 | 移至Summary/Working流程 |
| 12 | 一致 | 取消初始停用 | 執行中才可取消 | EnableWindow FALSE初始,執行切換 | 1557,2141-2142 | — |
| 13 | 缺口 | 檔案縮圖 | 批次縮圖Please wait佔位(pixel10) | 清單純文字無縮圖 | 1874-1877 | 補縮圖列 |
| 14 | 錯誤 | 清單捲軸 | QListWidget捲軸關閉(advanced證據) | WS_VSCROLL常顯 | 1874-1875 | 依證據關閉或標偏離 |
| 15 | 缺口 | Help 檔 | wp_load_batch.html | 批次摘要key12合併三頁 | 2677 | 拆頁說明 |

### 03 Batch Settings（20 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁/群組框 | Vectorization Settings GroupBox+FormLayout10/3 | label+六下拉，無GroupBox框，y640起在Log label之後 | 1825-1843 | 補GroupBox並重排序 |
| 2 | 一致 | Resize Policy 選項序/文字 | Avoid if possible/As recommended | 盡量避免/依建議,預設依建議 | 1831 | — |
| 3 | 無證據 | Resize Policy 預設值 | 預設查不到 | 預設依建議 | 1831 | 挖設定預設證據 |
| 4 | 一致 | Image Type 選項序/文字 | Photograph/Artwork with/without/Auto-detect | 相片/有混合/無混合/自動判斷,預設自動 | 1832 | — |
| 5 | 無證據 | Image Type 預設值 | 預設查不到 | 預設自動 | 1832 | 挖設定預設證據 |
| 6 | 一致 | Image Quality 選項序/文字 | Low/Medium/High quality/Auto-detect | 低/中/高品質/自動,預設自動 | 1833 | — |
| 7 | 無證據 | Image Quality 預設值 | 預設查不到 | 預設自動 | 1833 | 挖設定預設證據 |
| 8 | 一致 | Color Mode 選項序/文字 | Custom/Unlimited/Auto-detect | 自訂/無限/自動,預設自動 | 1834 | — |
| 9 | 無證據 | Color Mode 預設值 | 預設查不到 | 預設自動 | 1834 | 挖設定預設證據 |
| 10 | 一致 | Transparency 選項序/文字 | Preserve/Flatten to white/Auto-detect | 保留/壓平白/自動,預設自動 | 1836 | — |
| 11 | 無證據 | Transparency 預設值 | 預設查不到 | 預設自動 | 1836 | 挖設定預設證據 |
| 12 | 錯誤 | Number of Colors 選項 | %1 colors清單/Auto-detect,具體值查不到 | 自創16色/32色/自動 | 1835 | 改證據值清單，勿自創16/32 |
| 13 | 錯誤 | 表單欄寬/間距 | FormLayout hSpacing10 v3,MenuToolBtn indicator8×8 | label w110,combo x+120 w214,列距29,原生COMBOBOX h200 | 1828-1830 | label/combo間距改10，menu樣式 |
| 14 | 錯誤 | 下拉控件形態 | MenuToolButton+QMenu exclusive checkable,menu_tool_button padding-right8 | CBS_DROPDOWNLIST原生 | 1829 | 自繪menu button |
| 15 | 錯誤 | Export Folder 群 | Export Folder and File Format GroupBox,Export Folder:目錄列Browse min60 | label+EDIT w273+Browse60×28,無群框 | 1837-1848 | 補GroupBox,Browse高依字體 |
| 16 | 一致 | 目錄列間距 | addSpacing1,Browse minWidth60 | EDIT w-61,Browse x+w-60 w60 gap1 | 1840-1844 | — |
| 17 | 錯誤 | Export Format 列 | Export Format:格式選單60×20 | bcombo label110+combo214寬,預設SVG | 1846-1847 | 改60×20 menu |
| 18 | 錯誤 | Saved Advanced Settings | ToggleGroupBox可展開清單 | 僅label一行,無清單/展開 | 1863 | 補toggle清單 |
| 19 | 錯誤 | 頁內順序 | 清單→Vectorization→Export Folder/Format→Saved→Log | 加入/清單/Clear/開始取消/Log label→設定→匯出→Saved→Log編輯→摘要 | 1563-1573,1825-1873 | 依原序重排 |
| 20 | 缺口 | Help 檔 | wp_batch_settings.html | 合併摘要 | 2677 | 補 |

### 04 Batch Summary（7 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁存在 | wp_batch_summary.html | 合併extra2尾段 | 1865-1873 | 拆頁 |
| 2 | 錯誤 | Show Export Folder 形態 | WizardButton選擇項+View export folder in Windows Explorer說明 | 小鈕開啟匯出資料夾180×36,無說明/tooltip | 1871-1872 | 改大按鈕+說明 |
| 3 | 錯誤 | Batch Processing Log 群 | ToggleGroupBox+log文字 | label批次紀錄y592與label批次處理紀錄+EDIT110高重複兩處 | 1575,1864-1870 | 合一toggle群 |
| 4 | 錯誤 | Log 文字內容 | Starting/Processing %1 of %2/Done+Using settings明細 | 逐檔記錄但無設定明細/耗時 | 2009-2015,2197 | 補log明細 |
| 5 | 無證據 | 摘要統計列 | 完成/跳過統計歸屬推定 | 摘要label24高 | 1868-1870 | 標推定 |
| 6 | 錯誤 | 批次進度/取消 | Working雙進度+batchProgressNotification | 同步執行,標題列百分比,取消小鈕,無Working頁 | 2097-2201,1556 | 接Working頁 |
| 7 | 缺口 | Help 檔 | wp_batch_summary.html | 合併摘要 | 2677 | 補 |

### 05 Wizard Mode（13 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Wizard Mode | 精靈模式 | 1142 | — |
| 2 | 一致 | 提示 | Please select... | 請選擇最佳選項： | 1145 | — |
| 3 | 一致 | 選項1 | Fully Automatic/Single-click vectorization. | 全自動/一鍵向量化 | 1507 | — |
| 4 | 一致 | 選項2 | Basic/Very similar.../Simple multiple choice... | 基本/與網頁版非常相似/簡單的選擇題 | 1508 | — |
| 5 | 一致 | 選項3 | Advanced/More complicated.../Fine-tuned control. | 進階/較複雜的選擇/精細控制 | 1509 | — |
| 6 | 一致 | 三鈕尺寸 | h100 spacing3 | y124/227/330 h100 | 1511-1513 | — |
| 7 | 錯誤 | Recent Basic Settings 形態 | ToggleGroupBox+MRU清單列play/rename/delete,No items in list | 單鈕210×36彈選單 | 1636 | 改toggle清單 |
| 8 | 錯誤 | Saved Advanced Settings 形態 | ToggleGroupBox+清單open/rename/delete | 單鈕210×36 | 1637 | 同上 |
| 9 | 錯誤 | Recent/Saved 位置 | 附加區在選擇項下 | y440/482,與Load Recent同位,寬210右緣222留白 | 1636-1637 | 依layout全寬/清單 |
| 10 | 錯誤 | 模式 checked 狀態 | 選擇項selected屬性 | refreshLayout強制checked=g_mode,綠漸層+已選取 | 1373-1377 | 分selected/checked |
| 11 | 錯誤 | Basic recommended | 無絕對證據Basic為recommended | MODE_BASIC永遠藍調+建議 | 3683-3685 | 移除或找證據 |
| 12 | 缺口 | 設定列 even/odd 色 | SettingsLineItem even226/odd214 padding-left4 | 無清單列 | 1636-1637 | 補 |
| 13 | 缺口 | Help 檔 | wp_wizard_mode.html | 自寫摘要key1 | 2673 | 補逐頁 |

### 06 Image Type（11 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 選項序 | Photograph/Artwork with/Artwork without | 相片/有混合/無混合 y222/325/428 | 1650-1660 | — |
| 2 | 一致 | 相片說明 | Was captured using a camera. | 以相機拍攝的影像 | 1651 | — |
| 3 | 一致 | AA說明1 | Anti-aliased. | 已抗鋸齒 | 1652 | 暗紅#660000標註 |
| 4 | 錯誤 | AA說明2 | Most common category.(紅字#660000註記) | 最常見的類別,說明字色80灰非暗紅 | 1652,3832 | 暗紅#660000標註 |
| 5 | 一致 | 無混合說明 | Not anti-aliased./Zoom in on edge to inspect. | 未抗鋸齒/放大檢查邊緣確認 | 1653 | — |
| 6 | 錯誤 | 標題框文字 | Image Type | 點陣圖轉向量圖,heading「這是哪一種圖片？」24bold | 1142,1079-1085,1640 | — |
| 7 | 錯誤 | 提示標籤 | Please select... | 無,改heading+desc兩段 | 1144-1145,1640-1641 | 補提示,移除附加heading |
| 8 | 錯誤 | 選擇項起始 y | 標題框+提示下 spacing3 | mode列y76+heading124+desc162後y222,比Load頁124低98 | 1452,1640-1641,1658 | 移除附加列後上移 |
| 9 | 一致 | 預設/推薦 | 分類結果Recommended標示,最常見AA | 預設checked AA,recommended=分類器g_recommendedType | 47,1662,3682 | — |
| 10 | 錯誤 | 自動判斷選項 | 原版三選,無Auto選項 | 已移除大按鈕但IDC_TYPE_AUTO列舉/selectedType註解殘留,heading desc稱標示建議 | 50-66,201,1086-1092 | 清殘留 |
| 11 | 缺口 | Help 檔 | wp_image_type.html | 摘要key21 | 2682 | 補 |

### 07 Transparency（16 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Transparency | 透明度 | 1141 | — |
| 2 | 一致 | 選項序 | Leave Transparent/Flatten to White/Flatten to Custom Color | 保持透明/壓平白/壓平自訂 y152/255/358 | 1534-1536 | — |
| 3 | 一致 | Leave說明 | Suitable if anti-aliased to transparent./Typical of PNG | 適合抗鋸齒到透明/PNG常見 | 1534 | — |
| 4 | 一致 | White說明 | Suitable if anti-aliased to white./Typical of GIF | 適合抗鋸齒到白色/GIF常見 | 1535 | — |
| 5 | 錯誤 | Custom說明 | Suitable if anti-aliased to some other color./Typical of GIF | 僅適合其他顏色,缺GIF常見行 | 1536 | 補第二行 |
| 6 | 錯誤 | 頁首說明長文 | 透明邊緣抗鋸齒到顏色說明標籤wordWrap | 僅label「透明邊緣的處理方式」124,無長文 | 1533 | 補說明標籤 |
| 7 | 錯誤 | 提示標籤 | Please select... | 無 | 1144-1145 | 補 |
| 8 | 一致 | hover預覽 | hoveredWithButtonId預覽flatten色 | transHoverProc+hoverBitmap | 2713-2733,1000-1005 | — |
| 9 | 一致 | quick-color 尺寸/色序 | 28×26 hSpacing3,8色#000,#f00,#0f0,#00f,#808080,#f0f,#ff0,#0ff | 28×26 pitch31同色序x12 | 110-112,1167-1178 | — |
| 10 | 無證據 | quick-color 排版 | grid vSpacing1 columnStretch(4,1),列數歸屬未定 | 單列8顆y492 | 1169-1176 | 挖grid列欄證據 |
| 11 | 錯誤 | quick-color 選中框 | QButtonGroup checked態(橘/stylesheet) | 綠0,102,0框3px,未選140框1px | 1175-1177 | 改checked樣式 |
| 12 | 錯誤 | Eye Dropper/Select Color 尺寸 | wide_button_99 min-width90,圖示+文字 | 130×38文字鈕,滴管pushlike | 1543-1544 | 寬≥90但高/樣式依menu button |
| 13 | 錯誤 | hex標籤字體 | courier,初始#ffffff | g_fontBold16 label #ffffff y524 | 1542,1528-1530 | 改courier |
| 14 | 錯誤 | 自訂色區標籤 | Change Custom Color/控件群 | label自訂壓平顏色(快速色票)466+滑鼠預覽說明604附加 | 1541,1545 | 對齊原標籤 |
| 15 | 一致 | 預設checked | Leave Transparent推定 | g_transBtn0 checked | 1537 | — |
| 16 | 缺口 | Help 檔 | wp_transparency.html | 摘要key10 | 2674 | 補 |

### 08 Output Detail(photo)（10 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 標題框 | Output Detail | 點陣圖轉向量圖,heading=輸出細節程度24bold | 1142,1404-1419 | 標題框改輸出細節程度 |
| 2 | 錯誤 | 提示標籤 | Please select... | 無,heading+desc | 1144-1145,1640-1641 | 補提示 |
| 3 | 一致 | 選項序 | High/Medium/Low | 高/中/低 y222/325/428 h100 | 1671-1680 | — |
| 4 | 錯誤 | 選項說明 | 高保真複雜/中平衡最佳/低複雜小檔三段fidelity/complexity或artifacts/degraded/sharp | 兩行簡化,中永遠加通常最佳選擇 | 1414-1419,1672-1676 | 逐類型三行對齊 |
| 5 | 無證據 | 圖示 | photo_complexity_high/medium/low原圖 | 自繪階梯,三頁共用 | 3810-3814 | 標自繪偏離 |
| 6 | 一致 | 預設checked | Medium usually best | 中checked | 1681 | — |
| 7 | 錯誤 | Medium recommended | 說明usually best,非必recommended屬性 | DETAIL_MED永遠藍調+建議 | 3683-3685 | 移除硬編碼或找證據 |
| 8 | 錯誤 | 附加checkbox | 原頁僅三選項 | 去除抗鋸齒雜邊checkbox y540 checked附加 | 1682-1685 | 移除或移進階 |
| 9 | 錯誤 | 起始y | 標題+提示下 | y222,mode/heading/desc擠壓 | 1452,1640-1641 | 上移 |
| 10 | 缺口 | Help檔 | wp_photo_detail/wp_logo_aa_quality/wp_logo_quality.html | 共用摘要key23 | 2683 | 拆三頁說明 |

### 09 Input Quality(logo_aa)（10 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 標題框 | Input Quality | 點陣圖轉向量圖,heading=輸入品質24bold | 1142,1404-1419 | 標題框改輸入品質 |
| 2 | 錯誤 | 提示標籤 | Please select... | 無,heading+desc | 1144-1145,1640-1641 | 補提示 |
| 3 | 一致 | 選項序 | High/Medium/Low | 高/中/低 y222/325/428 h100 | 1671-1680 | — |
| 4 | 錯誤 | 選項說明 | 雜邊/平衡/銳利三段fidelity/complexity或artifacts/degraded/sharp | 兩行簡化,中永遠加通常最佳選擇 | 1414-1419,1672-1676 | 逐類型三行對齊 |
| 5 | 無證據 | 圖示 | type_logo_aa/logo_aa_complexity_medium/low原圖 | 自繪階梯,三頁共用 | 3810-3814 | 標自繪偏離 |
| 6 | 一致 | 預設checked | Medium usually best | 中checked | 1681 | — |
| 7 | 錯誤 | Medium recommended | 說明usually best,非必recommended屬性 | DETAIL_MED永遠藍調+建議 | 3683-3685 | 移除硬編碼或找證據 |
| 8 | 錯誤 | 附加checkbox | 原頁僅三選項 | 去除抗鋸齒雜邊checkbox y540 checked附加 | 1682-1685 | 移除或移進階 |
| 9 | 錯誤 | 起始y | 標題+提示下 | y222,mode/heading/desc擠壓 | 1452,1640-1641 | 上移 |
| 10 | 缺口 | Help檔 | wp_photo_detail/wp_logo_aa_quality/wp_logo_quality.html | 共用摘要key23 | 2683 | 拆三頁說明 |

### 10 Input Quality(logo)（10 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 標題框 | Input Quality | 點陣圖轉向量圖,heading=輸入品質24bold | 1142,1404-1419 | 標題框改輸入品質 |
| 2 | 錯誤 | 提示標籤 | Please select... | 無,heading+desc | 1144-1145,1640-1641 | 補提示 |
| 3 | 一致 | 選項序 | High/Medium/Low | 高/中/低 y222/325/428 h100 | 1671-1680 | — |
| 4 | 錯誤 | 選項說明 | 退化/平衡/銳利三段fidelity/complexity或artifacts/degraded/sharp | 兩行簡化,中永遠加通常最佳選擇 | 1414-1419,1672-1676 | 逐類型三行對齊 |
| 5 | 無證據 | 圖示 | type_logo/logo_complexity_medium/low原圖 | 自繪階梯,三頁共用 | 3810-3814 | 標自繪偏離 |
| 6 | 一致 | 預設checked | Medium usually best | 中checked | 1681 | — |
| 7 | 錯誤 | Medium recommended | 說明usually best,非必recommended屬性 | DETAIL_MED永遠藍調+建議 | 3683-3685 | 移除硬編碼或找證據 |
| 8 | 錯誤 | 附加checkbox | 原頁僅三選項 | 去除抗鋸齒雜邊checkbox y540 checked附加 | 1682-1685 | 移除或移進階 |
| 9 | 錯誤 | 起始y | 標題+提示下 | y222,mode/heading/desc擠壓 | 1452,1640-1641 | 上移 |
| 10 | 缺口 | Help檔 | wp_photo_detail/wp_logo_aa_quality/wp_logo_quality.html | 共用摘要key23 | 2683 | 拆三頁說明 |

### 11 Color Mode（9 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Color Mode | 顏色模式 | 1141 | — |
| 2 | 一致 | 選項序 | Two/Custom/Unlimited | 兩種/自訂/無限 y152/255/358 | 1628-1630 | — |
| 3 | 一致 | Two說明 | Use only two colors. | 只用兩種顏色 | 1628 | 補第三行 |
| 4 | 錯誤 | Custom說明 | Use only colors you specify./Review suggested colors./Can reduce errors... | 只用指定/檢視建議,缺減少噪點行 | 1629 | 補第三行 |
| 5 | 錯誤 | Unlimited說明 | Good for gradients./Use all colors necessary./May leave errors... | 適合漸層/用所有顏色,缺噪點行 | 1630 | 補第三行 |
| 6 | 錯誤 | 提示/附加label | Please select... | label要用多少顏色？124,無提示 | 1627,1144-1145 | 改提示 |
| 7 | 一致 | 預設checked | Unlimited(Review截圖證據) | 無限checked,g_colorMode=2 | 147,1631 | — |
| 8 | 錯誤 | 流程位置 | Type→Palette Mode→Palette Selection→Quality(依模式) | Type→Trans→Color→Detail,Custom才進Palette且Back路徑繞 | 3160-3167,3149-3155 | 核對流程序 |
| 9 | 缺口 | Help檔 | wp_palette_mode.html | 摘要key17 | 2681 | 補 |

### 12 Palette Selection(fixed)（24 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Palette Selection | 調色盤選擇 | 1141 | — |
| 2 | 錯誤 | 頁組成序 | 上Custom Palette,下Suggested清單+Add Additional+Double click | label自訂124,色票152,提示233,label建議268,清單296,Add615 | 1545-1561 | 大致同序但label附加 |
| 3 | 一致 | Custom色票 | 24×24 pitch26 8×3上限24 | 24×24 pitch26 8欄 | 1193-1202 | — |
| 4 | 錯誤 | Custom View尺寸 | setFixedSize210×80,scene208×78,捲軸AlwaysOff,邊界 | 無View框,色票直接繪x57 y152,寬208高78 | 157,1193-1202 | 補210×80框 |
| 5 | 錯誤 | 色票棋盤底 | checker縮放20×20@(3+26c,3+26r),色半透明疊 | checker12px格填滿24×24,色全覆蓋alpha | 961-972,1197-1200 | 改20×20底 |
| 6 | 一致 | ColorPickerView | 41×80或80×45方向推定,reference/sample雙色 | 41×80上下雙色x12 | 1181-1191 | — |
| 7 | 無證據 | ColorPicker方向/上下序 | 方向參數歸屬推定 | 上reference下白sample固定 | 1183-1189 | 標推定 |
| 8 | 一致 | Add/Delete/Select尺寸序 | 26×26直排icon16,spacing1,NoFocus,padding0 | 26×26 x269 y152/180/208 pitch28文字＋/－/選 | 1555-1561 | pitch改27,icon化,NoFocus |
| 9 | 錯誤 | Add/Delete/Select tooltip | 按鈕無setToolTip證據 | 補了新增/刪除/選擇tooltip | 2765-2767 | 移除或標附加 |
| 10 | 一致 | Add狀態 | 24色停用,新增白色不自動選 | size<24啟用 | 394,453-461 | — |
| 11 | 一致 | Delete狀態 | 初始停用,選取且>2啟用 | sel>=0且>2 | 395 | — |
| 12 | 一致 | Select狀態 | 選取才啟用,開色盤 | sel>=0啟用 | 396 | — |
| 13 | 錯誤 | 提示標籤文字切換 | Select a color above...→Click in image...(ctrl-click blend) | 選色後在圖片上移動取色(Ctrl混合),hover/點擊語意異 | 397-398,1548 | 對齊點擊語意 |
| 14 | 無證據 | 提示標籤位置 | VBox spacing3,色票區下 | y233,色票底230 gap3正確但label h24 | 1562 | 保留 |
| 15 | 一致 | hover/選中框 | hover灰200 pen3,選中灰150 pen3,rect外擴1 | 同值26×26框 | 1204-1213 | — |
| 16 | 一致 | Palette List高/寬 | 高311,寬捲軸+264+10=291 | kPalListH311,clip寬291 x20 | 158,1215-1220,1249-1250 | — |
| 17 | 一致 | List色票 | 18×18 pitch20 x1+20i,y列+5換行+20 | 18×18 pitch20 x25起,y+5 | 1224-1231 | — |
| 18 | 一致 | List列高 | 前12列28,13列起48 | palListRowTop同 | 507-515 | — |
| 19 | 一致 | List hover/選中框 | pen5灰200/150 rect(-2,top+2,244,24) | 同值 | 1232-1237 | — |
| 20 | 錯誤 | 推薦箭頭 | play單/2rightarrow雙依score門檻,x-27偏移 | 僅score<0.5雙箭頭自繪綠40,160,40,無單箭頭 | 1238-1246 | 補單/雙門檻 |
| 21 | 一致 | Add Additional/說明序 | 按鈕+addSpacing6+Double click to choose.斜體RichText | 170×38按鈕+6+label130,非斜體 | 1563-1567 | 改斜體/按鈕高 |
| 22 | 錯誤 | Add Additional狀態 | 按下停用,算完恢復,>23保持停用,上限24組 | 無停用狀態邏輯 | 492-506,1563 | 補狀態 |
| 23 | 錯誤 | Suggested標籤 | Suggested Palettes | 建議調色盤(單擊套用、雙擊前進)附加說明 | 1562 | 去附加或移tooltip |
| 24 | 缺口 | Help檔 | wp_fixed_palette.html | 摘要key11 | 2675 | 補 |

### 13 Palette Selection(adv)（15 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁 | wp_adv_palette.html,群1-5 | 進階19群單頁捲動,群1/2僅label | 1778-1791 | 拆頁或標合併 |
| 2 | 錯誤 | 群1 Suggested | GroupBox+清單 | 64高群+label於調色盤頁點選 | 1778-1779 | 補就地控件/數值列 |
| 3 | 錯誤 | 群2 Custom | GroupBox+色票格 | 84高群+label,無就地色票(色票繪於footer上64px) | 1780-1781,1148-1164 | 補就地控件/數值列 |
| 4 | 錯誤 | 群3 Color Mode radio | Pick the Colors/Flexible Colors | 挑選/彈性 radio130寬 | 1782-1783 | 補就地控件/數值列 |
| 5 | 錯誤 | 群4 Compare/Revert | Compare按住palette image,Revert還原,tooltip | 比對130/還原130 h32 | 1784-1785 | 補就地控件/數值列 |
| 6 | 錯誤 | 群5 Generation序 | NumColors數值列/Sensitivity radio/AA checkbox/Auto-Update | 滑桿/低中高/兩checkbox同序 | 1786-1791 | 補就地控件/數值列 |
| 7 | 錯誤 | Number of Colors控件 | 數值列LineEdit w25+上下箭頭+單位,2-24初始4 | 滑桿2-24初始4,無數值/箭頭 | 1793,1769-1775 | 改數值列 |
| 8 | 一致 | Sensitivity值序 | Low/Medium/High值序2,1,0 | 低/中/高,預設中 | 1795 | — |
| 9 | 無證據 | Sensitivity/AA說明 | Higher sensitivity.../Enable AA if blended...說明標籤 | 無說明label | 1786-1791 | 補說明 |
| 10 | 一致 | AA Engine預設 | 查不到/設定連動 | checked,與群15同步 | 1796,628-629 | — |
| 11 | 一致 | Auto-Update預設 | AutoCheckBox延遲觸發 | checked,登錄auto_palette | 1797,2807-2808 | — |
| 12 | 錯誤 | Flexible時停用 | Flexible時Palette Selection/Generation停用 | radio切換未停用群4/5控件 | 1788-1799,2403-2416 | 補EnableWindow |
| 13 | 錯誤 | Compare顯示 | palette image(round最近色) | 按住顯示原圖 | 2369-2373 | 改palette image |
| 14 | 錯誤 | Revert啟用狀態 | paletteCustomized/list→setEnabled | 恆啟用 | 1791 | 補狀態 |
| 15 | 缺口 | Help檔 | wp_adv_palette.html | 無專屬摘要,進階共用 | 2669-2685 | 補 |

### 14 Image Segmentation（9 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁 | wp_adv_segment.html群6-10 | 19群合併頁 | 1792-1802 | 拆/標合併 |
| 2 | 一致 | 群6 Complexity | Slider More/Fewer Segments | label更多←→更少+滑桿1-12初始6 | 1792-1793 | — |
| 3 | 錯誤 | 群7 MinPixels | 說明Should normally0+數值列px | label通常保持0+滑桿0-100 | 1794-1795 | 數值列/補說明 |
| 4 | 一致 | 群8 AA Rejection | 說明兩段+None/Moderate/Aggressive值2,1,0 | 說明+無/中等/強力預設中等 | 1796-1798 | — |
| 5 | 錯誤 | 群9 Clustering | 說明Makes similar...+Cluster checkbox | 僅checkbox分群相似顏色checked,無說明 | 1799-1800 | 數值列/補說明 |
| 6 | 一致 | 群10 Auto-Update | Auto-Update Segmentation | 自動更新分割checked | 1801-1802 | — |
| 7 | 錯誤 | SliderWidget形態 | Grid spacing3 margins0,標籤/滑桿/數值,tickInterval1 ticksBelow pageStep1 | 原生TRACKBAR TBS_NOTICKS h26,無數值/ticks | 1769-1775 | 補ticks/數值 |
| 8 | 無證據 | 滑桿預設 | Complexity/MinPixels初始證據6/0 | 6/0 | 1801,1803 | 保留 |
| 9 | 缺口 | Help檔 | wp_adv_segment.html | 無專屬摘要 | 2669-2685 | 補 |

### 15 Edit Segmentation（10 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 工具列位置 | 預覽右中浮動toolbar bg180 radius6 border140 | sidebar內4欄格y152/198 | 1578-1582 | 移浮動右中 |
| 2 | 一致 | 工具序 | Undo/Redo/Revert｜Pan/Zap/Fill/Pencil/Color | 復原/重做/還原/平移/清除/填滿/鉛筆/取色同序 | 1578-1581 | — |
| 3 | 錯誤 | 工具形態 | icon按鈕font高推算,tooltip含(Z)(Y)(T)(A)(D)(F)(X)(C) | 76×38文字鈕,tooltip有鍵 | 1580-1581,2758-2760 | icon化/尺寸 |
| 4 | 錯誤 | 工具分組間隔 | Undo組與工具組分隔 | 4欄等距82 pitch,無分隔,第二列Pan起 | 1580-1581 | 補分組間隔 |
| 5 | 一致 | 預設工具 | 查不到/Fill推定 | 填滿checked | 1582 | — |
| 6 | 一致 | Undo/Redo啟用 | 堆疊空停用 | updatePaletteButtons同步 | 416-417 | — |
| 7 | 錯誤 | 說明圖文 | edit_instructions透明無框RichText圖文Note/Try/Zap/pinched | 兩label狀態+說明,黑字bold | 1583-1584 | 補edit_instructions |
| 8 | 錯誤 | ColorSwatch | 工具列色票控件 | 無色票,取色靠點擊 | 1578-1584 | 補 |
| 9 | 無證據 | 鉛筆筆刷 | 規格查不到 | 半徑固定2px(行為域) | 2458-2471 | 挖證據 |
| 10 | 缺口 | Help檔 | wp_segedit.html | 摘要key13 | 2678 | 補 |

### 16 Remove Background（8 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 工具列位置 | 預覽右中浮動 | sidebar 4欄格 | 1586-1590 | 移浮動 |
| 2 | 一致 | 工具序 | Undo/Redo/Revert｜Pan/Erase | 復原/重做/還原/平移/擦除 | 1587-1590 | — |
| 3 | 錯誤 | 工具形態/尺寸 | icon,tooltip(Z)(Y)(T)(A)(D) | 76×38文字,tooltip有 | 1589-1590,2761-2762 | icon化 |
| 4 | 一致 | 預設工具 | Erase推定 | 擦除checked,g_bgTool=1 | 95,1591 | — |
| 5 | 一致 | Undo/Redo啟用 | 清單空停用 | 同步g_bgUndo/RedoList | 418-419 | — |
| 6 | 錯誤 | 自動移除checkbox | 原頁手動標記,無自動移除checkbox證據 | 自動移除背景190×36附加,與Review共用狀態 | 1593,571-573 | 標附加 |
| 7 | 錯誤 | 說明圖文 | edit_instructions undo/redo/pan/erase+目的/不匯出 | 兩label簡化 | 1592,1594 | 補圖文 |
| 8 | 缺口 | Help檔 | wp_make_background.html | 摘要key14 | 2679 | 補 |

### 17 Path Smoothing（8 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁 | wp_contour_smoothing.html群13-17 | 19群合併 | 1808-1817 | 拆/標合併 |
| 2 | 一致 | 群13 Smoothness | Slider More/Less Smoothing | label更少←→更多+滑桿1-12初始6 | 1808-1809 | — |
| 3 | 錯誤 | 群14 SharpCorners | 說明Produces crisper...+checkbox | 僅checkbox偵測尖角checked | 1810-1811 | 補說明 |
| 4 | 錯誤 | 群15 AA Engine | 說明+Use AA Engine checkbox | 僅checkbox checked | 1812-1813 | 補說明 |
| 5 | 一致 | 群16 Nodes | Bezier Curve Complexity More/Fewer Nodes滑桿 | label貝茲複雜度更多←→更少+滑桿1-12/6 | 1814-1815 | — |
| 6 | 一致 | 群17 Auto-Update | Auto-Update Vectorization | 自動更新向量化checked | 1816-1817 | — |
| 7 | 錯誤 | Slider形態 | SliderWidget ticksBelow+數值 | NOTICKS無數值 | 1769-1775 | 補 |
| 8 | 缺口 | Help檔 | wp_contour_smoothing.html | 無專屬摘要 | 2669-2685 | 補 |

### 18 Export Result(single)（18 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Export Result | 匯出結果 | 1141 | — |
| 2 | 一致 | Save As大按鈕 | Save As/Tip Drag and Drop/Shortcut Ctrl-S h100 | 另存新檔/提示拖放/快速鍵Ctrl-S y124 h100 | 1596 | — |
| 3 | 缺口 | Activate to Enable Saving | 授權選擇項 | 不做(授權) | 1596 | 不做明示 |
| 4 | 錯誤 | 頁內序 | SaveAs→QuickSave→ExportOptions→Drag→Bitmap/Formats | SaveAs→格式五鈕→快速label/鈕→拖出label/鈕→Bitmap label/PNG鈕→(640起)資料夾/檔名/格式/Quick三鈕/Drag66×80/Bitmap尺寸→(1180)Options三下拉 | 1596-1610,1879-1960 | 依原序合併重排,刪重複 |
| 5 | 錯誤 | 格式五鈕附加 | Formats menu60×20 | SVG/EPS/PDF/AI/DXF五鈕96×38兩列+格式combo60寬重複 | 1598-1602,1900-1909 | 刪五鈕留menu |
| 6 | 錯誤 | Quick Save重複 | 一組&Quick Save/Bro&wse/&Save h20 min60 spacing1 | 上段快速存檔170×38單鈕,下段三鈕100/80/80×32重複 | 1603-1604,1911-1920 | 合一組h20 |
| 7 | 一致 | Quick Save間距 | addSpacing1 | 下段x12/113/194 gap1 | 1913-1915 | — |
| 8 | 錯誤 | (Result saved)提示 | darkgreen bold,5秒hide | label（結果已儲存）黑字,5秒hide | 1916-1917,2241,3638 | 改darkgreen bold |
| 9 | 錯誤 | Drag Result重複 | Drag and Drop群:Drag me66×80 vectorgfx border#8f8f91 padding-top56,說明,Minimize checkbox | 上段拖出按鈕170×38,下段66×80文字置中+說明截斷+checkbox | 1605-1606,1922-1930 | 合一,補圖/ padding/說明全文 |
| 10 | 錯誤 | Drag disabled態 | vectorgfx_disabled圖 | 無disabled繪製 | 1924 | 補 |
| 11 | 錯誤 | Export Options位置 | Export Options表單Form10/3 Shape/Stroking/DXF | 三下拉在頁尾1180,與標籤全寬combo | 1939-1960 | 移回Options群,Form排版 |
| 12 | 一致 | Shape選項 | Stack/Cut-outs/Cut-outs+group | 堆疊/嵌入鏤空/嵌入分組預設第3 | 1949-1951 | — |
| 13 | 一致 | Stroking選項 | Stroke/Do not stroke | 描繪/不描繪預設不描繪 | 1952-1953 | — |
| 14 | 一致 | DXF選項 | Lines+splines/fewer/more | 直線雲形/較少/較多預設較多 | 1954-1957 | — |
| 15 | 錯誤 | 目錄列 | directory_browse_label border140+圖示框+Browse min60 | EDIT+Browse60×28 | 1882-1888 | label形態/高 |
| 16 | 一致 | 檔名列 | Filename:+LineEdit completer,addSpacing4 | 檔名label60+EDIT x76,無completer | 1889-1895 | 補completer |
| 17 | 一致 | Formats選單尺寸 | 60×20 | combo60寬(x76)高28 | 1900-1908 | 高改20 |
| 18 | 缺口 | Help檔 | wp_single_save.html | 摘要key15合併adv/bitmap | 2680 | 拆說明 |

### 19 Export Result(adv)（9 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁 | wp_adv_save.html,adv_*註冊實例 | 與single共用extra5 | 80,1595-1610 | 拆頁 |
| 2 | 缺口 | adv_quick_save實例 | adv_quick_save獨立widget | 共用classic控件 | 1879-1960 | 建adv實例 |
| 3 | 缺口 | adv_export_options實例 | adv_export_options獨立widget | 共用classic控件 | 1879-1960 | 建adv實例 |
| 4 | 缺口 | adv_bitmap_size實例 | adv_bitmap_size獨立widget | 共用classic控件 | 1879-1960 | 建adv實例 |
| 5 | 缺口 | adv_drag_result實例 | adv_drag_result獨立widget | 共用classic控件 | 1879-1960 | 建adv實例 |
| 6 | 缺口 | adv_settings_toggle實例 | adv_settings_toggle獨立widget | 共用classic控件 | 1879-1960 | 建adv實例 |
| 7 | 無證據 | 與single版面差 | 差異查不到 | 完全相同 | 1595-1610 | 挖證據 |
| 8 | 錯誤 | Save Settings toggle | Save Settings ToggleGroupBox+命名/rename/delete | 進階群18儲存設定按鈕固定名,匯出頁無 | 1825-1826 | 補toggle+命名 |
| 9 | 缺口 | Help檔 | wp_adv_save.html | 合併摘要 | 2680 | 補 |

### 20 Review Result（12 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Review Result | 檢視結果 | 1142 | — |
| 2 | 一致 | Done大按鈕 | Done Reviewing/Click here/Skip說明 h100 | 檢視完成/點這裡/勾選跳過 y124 h100 | 1687-1689 | — |
| 3 | 錯誤 | Improve群形態 | Improve Result群組框/分隔,Detail/Colors/Advanced子群 | label改善結果+子label,無群框/分隔線 | 1690-1707 | 補群框 |
| 4 | 錯誤 | Detail三鈕形態 | Detail Level高/中/低+說明Preserve... | ↺高/中/低130×38直排,無說明 | 1691-1695 | 補說明/形態 |
| 5 | 錯誤 | Colors兩鈕 | Unlimited/Custom+說明 | 無限170×38 pushlike/自訂170×38,無說明 | 1696-1700 | 補說明 |
| 6 | 缺口 | Current Palette色票 | Current Palette色票區 | Review不繪,僅step2/advanced繪footer上 | 1148-1164 | 補Review色票 |
| 7 | 錯誤 | Advanced三項 | Remove Background/Edit/Hand-pick+說明,alert框#660000/#ffffcc | 移除checkbox/編輯/手動挑選190×36,無說明/alert | 1701-1707 | 補說明/alert樣式 |
| 8 | 錯誤 | Skip位置/序 | Done下Skip checkbox+You can always...說明 | Skip在頁尾y672,無說明label | 1708-1709 | 移Done下+說明 |
| 9 | 一致 | Skip狀態持久化 | skip_trouble_shooting | 登錄同步Review/adv群19 | 102-103,1424-1425,2780-2781 | — |
| 10 | 錯誤 | 附加匯出鈕 | Review無匯出SVG/EPS鈕,Done進Export | 狀態label706+匯出SVG/EPS y750附加 | 1710-1714 | 移除 |
| 11 | 錯誤 | Hand-pick去向 | 回起始手動挑設定 | 直接進advanced模式 | 3126-3128 | 對齊流程 |
| 12 | 缺口 | Help檔 | wp_review.html | 摘要key24 | 2684 | 補 |

### 21 Export Bitmap（10 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 獨立頁 | Export Bitmap無help檔 | 合併Export頁尾段+上段PNG鈕重複 | 1607-1608,1931-1938 | 拆頁刪重複 |
| 2 | 錯誤 | Export Size標題 | Export Size底線置中 | label點陣圖匯出+匯出尺寸(原始尺寸—) | 1931-1932 | 改置中底線 |
| 3 | 一致 | Width/Height框寬 | LineEdit固定寬50 | 50×28 | 1933-1937 | — |
| 4 | 錯誤 | Width/Height高/序 | grid spacing1 columnStretch1,1 | 同列寬label56+框+高label+框,高28 | 1933-1937 | grid排版 |
| 5 | 缺口 | Scale欄 | Scale:數值 | 無 | 1931-1938 | 補 |
| 6 | 錯誤 | Original Size | Original Size+<center>100px</center> | 原始尺寸—/載入後同步實際尺寸 | 1932,762-767 | 對齊標籤 |
| 7 | 缺口 | Browse/Save列 | Br&owse/Sa&ve addSpacing7×2 | 僅上段匯出PNG170×38 | 1608,1931-1938 | 補列 |
| 8 | 缺口 | Formats選單 | Bitmap Formats menu | 無(共用向量格式combo) | 1900-1908 | 補 |
| 9 | 一致 | 長寬比同步 | updateFromWidth/Height | EN_CHANGE同步 | 2823-2840 | — |
| 10 | 無證據 | 預設尺寸 | 原圖尺寸推定 | 初始400×400,載入後改原圖 | 1934,1936,766-767 | 初始改— |

### 22 Working（13 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 標題 | Working | 處理中 | 1141 | — |
| 2 | 一致 | 齒輪尺寸 | gears.png 300×132 | ⚙⚙⚙ STATIC300×132 x29 y140 | 1609-1612 | — |
| 3 | 錯誤 | 齒輪形態/動畫 | gears圖 | 文字齒輪g_fontTitle24,無動畫 | 1609 | 自繪動畫齒輪 |
| 4 | 一致 | 雙進度條序 | bar/label/bar/label | bar302/label331/bar358/label387 spacing3 | 1613-1626 | — |
| 5 | 錯誤 | 進度條樣式 | border140 radius3 bg245 min-h16 padding1置中文字,chunk寬12 radius2綠171,237,172→40,210,43 | 原生msctls_progress32 h26,無綠chunk/文字設定 | 1614-1623 | 自繪進度條 |
| 6 | 一致 | 進度範圍 | 0-100 | PBM_SETRANGE0-100兩條 | 1616,1622 | — |
| 7 | 錯誤 | 雙條語意 | taskProgress+batchProgress分開 | 僅bar1更新pct,bar2永遠0,第二label階段：—固定 | 319-320,3595,1625 | bar2接batch/總進度 |
| 8 | 錯誤 | 階段文字 | Classifying/Analyzing/Segmenting/Smoothing/Reducing/Done... | 分析/分割/平滑/減少/組裝/完成,缺Classifying/Loading/Saving | 3600-3608 | 補階段 |
| 9 | 錯誤 | 取消鈕形態 | kill圖示+Cancel,寬=量測Cancelling文字,進度框內 | ✕取消140×38小鈕 | 1627 | 改寬量測/圖示 |
| 10 | 一致 | 取消狀態 | 按下disabled+文字Cancelling | 同 | 3101-3103 | — |
| 11 | 一致 | 導覽切換 | QStackedLayout進度取代導覽 | working隱藏Back/Next/Start | 1440-1443 | — |
| 12 | 錯誤 | 請稍候label | 頁面僅Working標題+進度UI | label正在處理…275附加 | 1612 | 移除或標附加 |
| 13 | 無證據 | Help | 無help檔 | key16落default目錄 | 2663-2685 | Working不開help或標無 |

### 23 預覽浮動(跨頁)（14 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 一致 | 方向鍵grid序 | (0,1)up(0,2)fit/(1,0)left(1,1)recenter(1,2)right/(2,1)down | navPos同序 | 1457-1460 | — |
| 2 | 錯誤 | 方向鍵尺寸 | h=max(26,fontH+12),w=h+4,icon h-6,focus0,Fixed | 34×30文字∧⛶＜✥＞∨,可focus | 1515-1517,1460 | 公式尺寸+icon+NoFocus |
| 3 | 錯誤 | 浮動框樣式 | floating_toolbar bg180 border140 radius6,frame margins2 | 無框,按鈕直接貼左x7 | 1457-1463 | 補框 |
| 4 | 錯誤 | 導覽+zoom垂直置中 | VBox spacing10左緣垂直置中 | navY=bottom/2-160,總高252中心偏上34 | 1457-1463 | navY=bottom/2-126 |
| 5 | 一致 | zoom範圍/映射 | 0-300對數0.2-24x,maxHeight150 | 0-300同公式,h150 | 1462-1463,1984-1987,3353-3355 | — |
| 6 | 錯誤 | zoom樣式 | groove寬3 border#999 margins12,handle高14 radius6漸層b4→8f,hover橘2px | 原生trackbar37寬 | 1463,1984-1985 | 自繪 |
| 7 | 一致 | 圖層序 | Bitmap(B)/Segments/Vector(V)/Paths | Bmp/Seg/Vector/Paths y pitch29 | 1389-1390,1468-1473 | — |
| 8 | 錯誤 | 圖層形態 | 前三floating_layer_button press切層release回base,Paths checkbox,框margins2 spacing1 | pushlike/checkbox互斥檢視,無框,Paths84×28 | 1518,1635,1990-1993,1464-1473 | press/release語意+框 |
| 9 | 錯誤 | 圖層checked色 | checked橘,padding-top/bottom1 | 原生pushlike | 1990-1993 | 自繪橘 |
| 10 | 無證據 | checker格 | checker.png視窗座標平鋪,格尺寸查不到 | 12px白/205灰,預覽區平鋪不隨zoom | 961-972,991-993 | 標推定 |
| 11 | 錯誤 | Paths顏色 | 無證據 | 品紅220,0,120/背景灰160節點 | 1055-1056 | 標推定 |
| 12 | 缺口 | Trial框 | 左上Trial/Buy/Activate | 不做授權 | — | 不做明示 |
| 13 | 錯誤 | Help面板形態 | HelpView QTextBrowser寬357,Back/Next/Contents/關閉min80,table_of_contents | 四鈕82×34+STATIC420高,底層控件仍顯示重疊,無捲動/連結 | 1962-1979,1364-1368 | QTextBrowser等價+遮罩底層 |
| 14 | 一致 | Help導覽狀態 | Back/Next歷史,Contents,關閉 | 歷史stack,Back/Next啟用同步 | 2686-2711 | — |

### 24 進階群11/12/18/19與細節（20 項）

| # | 判定 | 項目 | 證據值 | 現值 | 行號 | 建議修正 |
|---|---|---|---|---|---|---|
| 1 | 錯誤 | 群11分割編輯說明 | edit_instructions圖文 | 84高群+兩行label | 1803-1804 | 補圖文 |
| 2 | 錯誤 | 群12背景移除說明 | edit_instructions圖文 | 116高群+label+開啟背景移除150×32附加鈕 | 1805-1807 | 補圖文,鈕標附加 |
| 3 | 錯誤 | 群18標題 | Improve Result按鈕+Save Settings ToggleGroupBox分開 | 合併群「改善與儲存設定」84高 | 1818-1819 | 拆按鈕+toggle |
| 4 | 錯誤 | 群18 Improve去向 | hotsync圖示,goToTroubleShootingPage | 改善結果140×32跳匯出頁 | 1819,3226 | 改疑難排解頁 |
| 5 | 錯誤 | 群18 Save Settings | Toggle+命名/rename/delete/覆寫確認 | 儲存設定130×32固定名 | 1819,3223-3225 | 補命名UI |
| 6 | 一致 | 群19 Skip | Skip checkbox+You can always...說明 | 下次跳過+說明同序 | 1820-1822 | — |
| 7 | 錯誤 | 群19標題重複 | Improve Result GroupBox | 改善結果,與群18按鈕同名易混 | 1820 | 依原版保留但區分 |
| 8 | 錯誤 | mnemonic:QuickSave | &Quick Save/Bro&wse/&Save | 無&助記鍵 | 1913-1915 | 補mnemonic |
| 9 | 錯誤 | mnemonic:Saved/Recent | &Saved Advanced/Recent B&asic/Save Se&ttings/&Improve | 無助記鍵 | 1636-1637,1819 | 補 |
| 10 | 錯誤 | mnemonic:Bitmap | Bitmap &Export/Br&owse/Sa&ve | 無 | 1607-1608,1931 | 補 |
| 11 | 一致 | tooltip Compare/Revert | Compare the chosen.../Revert all manual... | 繁中tooltip同義 | 2746-2747 | — |
| 12 | 一致 | tooltip Update | Check for updates to the software | 檢查軟體更新 | 2748 | — |
| 13 | 錯誤 | tooltip附加 | 原版多數控件無tooltip證據 | Help/More/zoom/nav/layer/工具/調色盤/Quick/Drag共22處附加 | 2735-2771 | 標附加保留可用性 |
| 14 | 錯誤 | Help四鈕文字 | Back/Next/Contents/關閉圖示, minWidth80 | ◀上一頁/下一頁▶/目錄/✕關閉82×34 | 1964-1969 | icon化 |
| 15 | 一致 | Help四鈕寬 | min80 | 82 | 1367,1966 | — |
| 16 | 錯誤 | Help面板y/高 | sidebar內全高HelpView寬357 | y76起,文字420高固定,下方露底層控件 | 1364-1368 | 全高遮罩 |
| 17 | 錯誤 | 進階群總高/捲動 | 19群QScrollArea AlwaysOn | 群高+13累計約1800+,僅滾輪無捲軸 | 1745-1822,3370-3374 | 補捲軸 |
| 18 | 錯誤 | 進階標題框 | Palette/Segmentation/Smoothing逐頁標題 | 點陣圖轉向量圖+mode列,無頁標題 | 1142,1452 | 逐頁標題 |
| 19 | 無證據 | AutoCheckBox延遲 | QTimer singleShot延遲觸發,延遲值查不到 | 即時advChanged | 2403-2416,3349 | 挖延遲值 |
| 20 | 錯誤 | 數值列單位標籤 | 單位px固定寬25,units_textfield_label | MinPixels/NumColors皆滑桿無單位 | 1793,1803 | 改數值列+單位 |

## 分類彙總與結論

- **一致**：sidebar357、內容 x12/w334、標題框 #babbd9/r5/17px、WizardPage 246→215、大按鈕 h100/spacing3/圖示框104×92、selected/recommended/雙態漸層值、三選項順序與多數說明翻譯、色票幾何（Custom24/pitch26、List18/pitch20/高311/列高28-48、quick28×26八色）、批次清單高180、Working 齒輪300×132/雙條序/取消態、方向鍵 grid 序、zoom 0-300 對數、圖層序。
- **錯誤**：見優先清單；核心是「值對、態錯」——漸層值抄對但 checked/pressed/hover/disabled 狀態機未實作，小控件全原生樣式，頁標題/提示/順序/重複控件屬結構錯誤。
- **缺口**：獨立頁拆分（Batch×3、Export adv/Bitmap）、Toggle 清單、剪貼簿預覽、Current Palette、Scale/Formats/Browse-Save、逐頁 Help、adv 就地色票、palette image Compare、Flexible 停用、Add Additional 狀態。
- **無證據**：標題框高、Help 鈕尺寸、Recent 列高、批次下拉預設、quick grid 列欄、ColorPicker 方向、checker 格、Paths 色、視窗預設尺寸——現值保留但不得宣稱與原版一致，待實機/深挖。
- 未 Windows 實機驗證；本審計為靜態對照，像素級外觀（字體度量、原生控件主題）需實機截圖確認。

