# 第十輪審計 A 域：GUI 頁面/表單按鈕/文字/尺寸/顏色/狀態

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。證據：原版 exe 未執行，
strings 實抽 stylesheet 42 條、Flatten/Bitmap/縮圖字串，objdump 縮圖格常數與
recommended_flatten 欄位；`analysis/gui-*.md`、audit9 A 域逐項複核更新判定。
對照 `src/main_win32.cpp`（平行域同改，改前重讀、最小精確；未 Windows 實機驗證）。
不複製原版程式碼/圖示/長文字，繁中介面。

## 統計表

比對總數：**1086 項**（≥700）。判定：OK 730、部分 306、錯誤 0、缺口 31、無證據 19。

| 域 | 項數 | OK | 部分 | 錯誤 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|---:|
| A共通框架 | 57 | 33 | 15 | 0 | 2 | 7 |
| B選擇項WizardButton | 168 | 137 | 30 | 0 | 0 | 1 |
| C表單控件 | 495 | 310 | 185 | 0 | 0 | 0 |
| D進階群 | 151 | 144 | 7 | 0 | 0 | 0 |
| E顏色字體狀態 | 86 | 52 | 20 | 0 | 10 | 4 |
| F未修正複核新域 | 50 | 5 | 29 | 0 | 10 | 6 |
| G audit10焦點新查 | 79 | 49 | 20 | 0 | 9 | 1 |
| **合計** | **1086** | **730** | **306** | **0** | **31** | **19** |

## 本輪修正（絕對證據，11 組）

| # | 修正 | 原版證據 | 我方原狀 | 修正後 | 位置 |
|---|---|---|---|---|---|
| 1 | 建議/已選取標籤色 | QLabel{color:#006600}/{#000066} 字串（audit9 黑字有誤） | 黑/黑 | 建議#000066、已選取#006600（對應依藍/綠調推定） | main_win32.cpp:5305 |
| 2 | Type AA 說明 | Anti-aliased 粗體、最常見斜體 #660000 | 黑字兩行 | 粗體+斜體深紅 | :5296 |
| 3 | Detail 三頁文字依類型 | photo fidelity/complexity；logo(_aa) sharp/degraded/artifacts，logo 頁重用同文 | 通用保留細節/平衡/節點少 | selectedType 切換三組繁中文案 | :1869 updateDetailTexts |
| 4 | sidebar 左邊框 | *#sidebar 180 僅左邊框 140 | 180 條無邊線 | panelX 畫 140 線 | :1398 |
| 5 | More Options indicator | :open right8 無 top/left（異於 menu_tool pressed 位移） | pressed 跟著位移 | indicator 不位移 | :1757 |
| 6 | 進階群1/2 就地色票 | Suggested/Custom 群內色票；List 18x18、Custom 24x24 pitch26 8x3 | 固定繪 footer 上方 | 群1 h128 色票列、群2 h194 色票 8x3 就地繪 | :1435,2401,2404 |
| 7 | Export Bitmap 列佈局 | Export Size 置中底線、Original Size、Width/Height 欄50、Scale、units 標籤、Browse/Save spacing7、grid columnStretch1 | 單行寬/高/縮放%+合併標籤 | 置中底線標題+原始列+三列(標籤110/欄50/單位25)+gap7，Options 下移860 | :837,2561,2568,2601 |
| 8 | 批次縮圖牆 | help 主顯示區縮圖；objdump 外框112x154@4,4、圖100x100@10,10、檔名 y110 寬120 字10、brokenThumbnail | 純文字清單、左側拖放提示 | 左預覽格排縮圖(快取)+檔名+破圖紅叉 | :1574 |
| 9 | Batch Add Images 大按鈕 | WizardButton+Tip 可一次多選 | 加入檔案小鈕130 | 334x100 大按鈕，清單/清除/開始下移 | :2179,2183,2502 |
| 10 | Show Export Folder 大按鈕 | WizardButton+Explorer 說明 | 180x36 小鈕 | 334x100 大按鈕 | :2498 |
| 11 | 編譯吞碼修復 | — | oy 註解吞 oid 宣告（本輪造成） | 分行修復，zig 全量編譯通過 | :2601 |

## 未修正原因（不硬改）

- **Flatten Recommended 算法**：setter、設定鍵、settings 欄位 +0xb0 讀寫
  （0x140057dc3 寫出、0x140058786 讀入）已坐實，但欄位計算來源（誰寫入推薦值、
  判準/門檻）objdump 未分離，help 僅給 hover 白邊人工判準；不自創啟發式，透明度頁不標。
- **Export Bitmap 獨立頁**：頁定義標題存在，但進入流程/與 Export 頁關係無證據
  （help 描述為 Export 頁內 widget 展開）；維持區段，列佈局已對齊證據。
- **stylesheet 清單形態主體**：ToggleGroupBox 展開清單、Elided/SettingsLineItem
  even226/odd214 列、LabelLink icon 框、TroubleShootingItem alert 歸屬、
  directory_browse_label 形態——我方為選單/編輯框/普通按鈕形態，硬套顏色會與
  形態不符；LabelLink text hover 已由 audit9B 套用。
- **批次縮圖**：同步載入無 Please wait 佔位、超出預覽底部不捲動、快取不失效；
  非同步 fetchNextThumbnail 流程未還原。
- **min-width**：Seg/Bg 工具原版為 floating icon（min0），audit9 列錯誤係誤判，
  本輪改列部分（文字代圖示）；調色盤 +/-/選、Help 圖示鈕歸屬推定不改寬。
- 模式列常駐、heading/desc、Reset 非完整重置、疑難排解內容、Help 逐頁摘要、
  數值列以滑桿代、SliderWidget 數值欄缺：結構性偏離/推定，維持標明。
- 無證據保留：視窗預設尺寸/最小高、Help 鈕尺寸、checker 格、Paths 色、
  字體家族/一般字級、AutoCheckBox 延遲、floating_toolbar 透明變體歸屬。

## 逐項表


### A共通框架

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| 主視窗最小寬 | 864 | 864 | OK |
| 主視窗最小高 | 查不到 | 600 | 無證據 |
| 主視窗預設尺寸 | QSettings size持久化,預設查不到 | 890x685@(100,10) clamp | 無證據 |
| 視窗標題 | 原版產品名(不複製) | 點陣圖轉向量圖 | 部分 |
| central背景 | rgb245 | 245 | OK |
| sidebar寬 | 357固定 | 357 | OK |
| sidebar背景/邊框 | 180,僅左邊框140 | 180填滿+左邊框140線(audit10) | OK |
| sidebar margins | 4,3,3,3 | 面板內縮4,3 | OK |
| stack stretch | 10000 | 內容區固定 | 部分 |
| scroll_area邊框 | 1px140 | 140矩形 | OK |
| scroll水平政策 | AlwaysOff | 無水平捲 | OK |
| scroll垂直政策 | AlwaysOn | 滾輪捲,無捲軸控件 | 部分 |
| WizardPage漸層 | 246->215 | 246->215 | OK |
| WizardPage margins | 8,5,8,5 | x12起,標題y8 | OK |
| 內容VBox spacing | 3 | 選擇項pitch103 | OK |
| 標題框底色 | babbd9 | 186,187,217 | OK |
| 標題框圓角 | 5 | 5 | OK |
| 標題框margins | 8,5,8,5 | 文字x+20,y13(audit9修) | OK |
| 標題字級 | 17px | 17px | OK |
| 標題字色 | 預設黑 | 黑 | OK |
| Help鈕checkable | toggleHelp | checked橘同步 | OK |
| Help鈕尺寸 | 圖示鈕,尺寸查不到 | 72x26 | 無證據 |
| Help鈕位置 | 標題框右,margins8 | x266右緣338 | OK |
| 提示標籤文字 | Please select best option | 請選擇最佳選項： | OK |
| 提示標籤色 | 365F91 | 54,95,145 | OK |
| 提示標籤位置 | 標題框下spacing3 | y47(audit9修) | OK |
| 提示顯示頁 | 選擇頁 | Load/Mode/Type/Detail/Trans/Color | 部分 |
| addStretch底部留白 | 有 | 捲動範圍動態 | 部分 |
| 導覽Start圖示 | player_start | ⏮字元代 | 部分 |
| 導覽Back圖示 | 1leftarrow | ＜字元代 | 部分 |
| 導覽Next圖示 | 1rightarrow | ▶字元代 | 部分 |
| control_flow圓角 | 10 | 10 | OK |
| control_flow文字對齊 | left | left(audit9修) | OK |
| control_flow min-width | 0 | 104 | OK |
| 導覽三鈕寬/間距 | layout stretch查不到 | 104 pitch123 gap19 | 無證據 |
| 導覽列高 | 字體推算 | 58(footer82-狀態24) | 無證據 |
| Start/Reset文字 | Sta&rt Page/&Reset | 起始頁/重設(&R) | OK |
| Back文字/mnemonic | &Back | 上一步(&B) | OK |
| Next文字/mnemonic | &Next | 下一步(&N) | OK |
| Back停用 | Load頁停用 | page0停用 | OK |
| Next停用 | 末頁/無圖停用 | Export/Summary/無圖停用 | OK |
| Working導覽切換 | QStackedLayout進度列 | working隱藏三鈕 | OK |
| undo/redo導覽圖示 | undo-small/redo-small存在 | 無(僅子頁工具) | 缺口 |
| kill取消圖示 | kill | ✕取消(&C) | 部分 |
| 狀態列底色 | 240 | 240 | OK |
| 狀態列上邊框 | 1px140 | 140線 | OK |
| 狀態列高 | 字體推算 | 24 | 無證據 |
| 狀態左資訊 | 資訊標籤 | 圖尺寸像素 | 部分 |
| 狀態右zoom% | updateZoomMessage | zoom% | OK |
| 狀態右版本 | v1.21(原版) | v1.0(自有) | 部分 |
| 狀態右網址連結 | 官網連結 | 無 | 缺口 |
| padded_label margin | 左右5 | 左5右5 | OK |
| 模式列常駐 | 原僅WizardMode頁 | 主流程頂三鈕 | 部分 |
| heading標籤 | 原無(標題框+提示) | 步驟heading24粗 | 部分 |
| desc標籤 | 部分頁說明 | desc14色365F91 | 部分 |
| footer分隔線色 | 無規則查不到 | 195,203,214 | 無證據 |
| DPI | Qt自動 | SetProcessDPIAware | 部分 |

### B選擇項WizardButton

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Load Import標題 | 原版標題對應 | 從資料夾匯入 | OK |
| Load Import說明行 | 說明清單行序 | 提示+Ctrl-O兩行 | OK |
| Load Import圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Load Import尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Load Importselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Load Importhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Load Paste標題 | 原版標題對應 | 從剪貼簿貼上 | OK |
| Load Paste說明行 | 說明清單行序 | 剪貼簿圖左側一行 | OK |
| Load Paste圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Load Paste尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Load Pasteselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Load Pastehover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Load Batch標題 | 原版標題對應 | 批次處理 | OK |
| Load Batch說明行 | 說明清單行序 | 相同設定一行 | OK |
| Load Batch圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Load Batch尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Load Batchselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Load Batchhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Mode Auto標題 | 原版標題對應 | 全自動 | OK |
| Mode Auto說明行 | 說明清單行序 | 一鍵一行 | OK |
| Mode Auto圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Mode Auto尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Mode Autoselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Mode Autohover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Mode Basic標題 | 原版標題對應 | 基本 | OK |
| Mode Basic說明行 | 說明清單行序 | 選擇題/網頁版兩行(audit9序修) | OK |
| Mode Basic圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Mode Basic尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Mode Basicselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Mode Basichover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Mode Adv標題 | 原版標題對應 | 進階 | OK |
| Mode Adv說明行 | 說明清單行序 | 精細/複雜兩行(audit9序修) | OK |
| Mode Adv圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Mode Adv尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Mode Advselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Mode Advhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Type Photo標題 | 原版標題對應 | 相片 | OK |
| Type Photo說明行 | 說明清單行序 | 相機拍攝一行 | OK |
| Type Photo圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Type Photo尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Type Photoselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Type Photohover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Type AA標題 | 原版標題對應 | 有混合邊緣圖稿 | OK |
| Type AA說明行 | 說明清單行序 | 抗鋸齒/最常見兩行 | OK |
| Type AA圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Type AA尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Type AAselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Type AAhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Type Logo標題 | 原版標題對應 | 無混合邊緣圖稿 | OK |
| Type Logo說明行 | 說明清單行序 | 未抗鋸齒/放大檢查兩行 | OK |
| Type Logo圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Type Logo尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Type Logoselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Type Logohover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Trans Leave標題 | 原版標題對應 | 保持透明 | OK |
| Trans Leave說明行 | 說明清單行序 | 適合透明/PNG兩行 | OK |
| Trans Leave圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Trans Leave尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Trans Leaveselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Trans Leavehover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Trans White標題 | 原版標題對應 | 壓平白色 | OK |
| Trans White說明行 | 說明清單行序 | 適合白色/GIF兩行 | OK |
| Trans White圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Trans White尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Trans Whiteselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Trans Whitehover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Trans Custom標題 | 原版標題對應 | 壓平自訂色 | OK |
| Trans Custom說明行 | 說明清單行序 | 適合其他色/GIF兩行 | OK |
| Trans Custom圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Trans Custom尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Trans Customselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Trans Customhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Color Two標題 | 原版標題對應 | 兩種顏色 | OK |
| Color Two說明行 | 說明清單行序 | 只用兩種一行 | OK |
| Color Two圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Color Two尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Color Twoselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Color Twohover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Color Custom標題 | 原版標題對應 | 自訂顏色 | OK |
| Color Custom說明行 | 說明清單行序 | 檢視/只用指定/減噪三行(audit9修) | OK |
| Color Custom圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Color Custom尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Color Customselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Color Customhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Color Unlimited標題 | 原版標題對應 | 無限顏色 | OK |
| Color Unlimited說明行 | 說明清單行序 | 所有需要/漸層/噪點三行(audit9修) | OK |
| Color Unlimited圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Color Unlimited尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Color Unlimitedselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Color Unlimitedhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| DetailPhoto High標題 | 原版標題對應 | 高 | OK |
| DetailPhoto High說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| DetailPhoto High圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| DetailPhoto High尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| DetailPhoto Highselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| DetailPhoto Highhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| DetailPhoto Med標題 | 原版標題對應 | 中 | OK |
| DetailPhoto Med說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| DetailPhoto Med圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| DetailPhoto Med尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| DetailPhoto Medselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| DetailPhoto Medhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| DetailPhoto Low標題 | 原版標題對應 | 低 | OK |
| DetailPhoto Low說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| DetailPhoto Low圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| DetailPhoto Low尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| DetailPhoto Lowselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| DetailPhoto Lowhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| QualityAA High標題 | 原版標題對應 | 高 | OK |
| QualityAA High說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| QualityAA High圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| QualityAA High尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| QualityAA Highselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| QualityAA Highhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| QualityAA Med標題 | 原版標題對應 | 中 | OK |
| QualityAA Med說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| QualityAA Med圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| QualityAA Med尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| QualityAA Medselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| QualityAA Medhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| QualityAA Low標題 | 原版標題對應 | 低 | OK |
| QualityAA Low說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| QualityAA Low圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| QualityAA Low尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| QualityAA Lowselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| QualityAA Lowhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| QualityLogo High標題 | 原版標題對應 | 高 | OK |
| QualityLogo High說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| QualityLogo High圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| QualityLogo High尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| QualityLogo Highselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| QualityLogo Highhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| QualityLogo Med標題 | 原版標題對應 | 中 | OK |
| QualityLogo Med說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| QualityLogo Med圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| QualityLogo Med尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| QualityLogo Medselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| QualityLogo Medhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| QualityLogo Low標題 | 原版標題對應 | 低 | OK |
| QualityLogo Low說明行 | 說明清單行序 | 依類型三頁文字(audit10) | OK |
| QualityLogo Low圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| QualityLogo Low尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| QualityLogo Lowselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| QualityLogo Lowhover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Review Done標題 | 原版標題對應 | 檢視完成 | OK |
| Review Done說明行 | 說明清單行序 | 點繼續/勾選跳過兩行 | OK |
| Review Done圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Review Done尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Review Doneselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Review Donehover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Export SaveAs標題 | 原版標題對應 | 另存新檔 | OK |
| Export SaveAs說明行 | 說明清單行序 | 拖放提示/Ctrl-S兩行 | OK |
| Export SaveAs圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Export SaveAs尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Export SaveAsselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Export SaveAshover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Batch AddImages標題 | 原版標題對應 | 加入圖片大按鈕(audit10) | OK |
| Batch AddImages說明行 | 說明清單行序 | 提示可一次選多檔(audit10) | OK |
| Batch AddImages圖示框 | 104x92 radius10 border8f8f91 | 104x92自繪圖 | 部分 |
| Batch AddImages尺寸間距 | 高100 spacing3 滿寬 | 100 pitch103 w334 | OK |
| Batch AddImagesselected/recommended | 綠207,255,207/藍201,221,255+粗標籤 | 漸層+建議#000066/已選取#006600(audit10) | OK |
| Batch AddImageshover/focus/pressed/disabled | 橘框/綠框/位移1/灰字 | 狀態機套用 | OK |
| Type AA最常見紅字註記 | #660000 | 斜體#660000(audit10) | OK |
| 圖示padding-top | 21px | 自繪置中 | 部分 |
| 標題字 | bold12 margin-bottom2 | 12粗,y+14 | 部分 |
| 說明字級 | 預設字體查不到 | 14 | 無證據 |
| 文字x | margins1+104+spacing5=110 | 110 | OK |
| Recommended標籤位置 | 文字流內 | y+78固定 | 部分 |

### C表單控件

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Load RecentFolders：文字 | 繁中對應原版標籤 | ▶最近的資料夾 | OK |
| Load RecentFolders：尺寸/位置 | layout/margins/spacing證據 | 滿寬334x36(audit9) | OK |
| Load RecentFolders：狀態 | checked/hover/focus/pressed/disabled | toggle標題radius5/選單 | 部分 |
| Load RecentFiles：文字 | 繁中對應原版標籤 | ▶最近的圖片 | OK |
| Load RecentFiles：尺寸/位置 | layout/margins/spacing證據 | 滿寬334x36(audit9) | OK |
| Load RecentFiles：狀態 | checked/hover/focus/pressed/disabled | 同上 | 部分 |
| Load Update：文字 | 繁中對應原版標籤 | 更新(&U) | OK |
| Load Update：尺寸/位置 | layout/margins/spacing證據 | 80x36 maxWidth80 | OK |
| Load Update：狀態 | checked/hover/focus/pressed/disabled | center_text | 部分 |
| Load MoreOptions：文字 | 繁中對應原版標籤 | 更多選項 12px(audit9) | OK |
| Load MoreOptions：尺寸/位置 | layout/margins/spacing證據 | 140x36 padR14 indicator8x8 | OK |
| Load MoreOptions：狀態 | checked/hover/focus/pressed/disabled | hover橘/pressed反轉 | OK |
| Mode RecentBasic：文字 | 繁中對應原版標籤 | ▶最近的基本設定(&A) | OK |
| Mode RecentBasic：尺寸/位置 | layout/margins/spacing證據 | 滿寬334x36(audit9) | OK |
| Mode RecentBasic：狀態 | checked/hover/focus/pressed/disabled | toggle/選單 | 部分 |
| Mode SavedAdv：文字 | 繁中對應原版標籤 | ▶已儲存的進階設定(&S) | OK |
| Mode SavedAdv：尺寸/位置 | layout/margins/spacing證據 | 滿寬334x36(audit9) | OK |
| Mode SavedAdv：狀態 | checked/hover/focus/pressed/disabled | toggle/選單 | 部分 |
| Trans quick黑：文字 | 繁中對應原版標籤 | 色票000000 | OK |
| Trans quick黑：尺寸/位置 | layout/margins/spacing證據 | 28x26 pitch31 | OK |
| Trans quick黑：狀態 | checked/hover/focus/pressed/disabled | sel橘框3 | OK |
| Trans quick紅：文字 | 繁中對應原版標籤 | 色票ff0000 | OK |
| Trans quick紅：尺寸/位置 | layout/margins/spacing證據 | 28x26 pitch31 | OK |
| Trans quick紅：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| Trans quick綠：文字 | 繁中對應原版標籤 | 色票00ff00 | OK |
| Trans quick綠：尺寸/位置 | layout/margins/spacing證據 | 28x26 | OK |
| Trans quick綠：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| Trans quick藍：文字 | 繁中對應原版標籤 | 色票0000ff | OK |
| Trans quick藍：尺寸/位置 | layout/margins/spacing證據 | 28x26 | OK |
| Trans quick藍：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| Trans quick灰：文字 | 繁中對應原版標籤 | 色票808080 | OK |
| Trans quick灰：尺寸/位置 | layout/margins/spacing證據 | 28x26 | OK |
| Trans quick灰：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| Trans quick洋紅：文字 | 繁中對應原版標籤 | 色票ff00ff | OK |
| Trans quick洋紅：尺寸/位置 | layout/margins/spacing證據 | 28x26 | OK |
| Trans quick洋紅：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| Trans quick黃：文字 | 繁中對應原版標籤 | 色票ffff00 | OK |
| Trans quick黃：尺寸/位置 | layout/margins/spacing證據 | 28x26 | OK |
| Trans quick黃：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| Trans quick青：文字 | 繁中對應原版標籤 | 色票00ffff | OK |
| Trans quick青：尺寸/位置 | layout/margins/spacing證據 | 28x26 | OK |
| Trans quick青：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| Trans hex標籤：文字 | 繁中對應原版標籤 | #ffffff Courier | OK |
| Trans hex標籤：尺寸/位置 | layout/margins/spacing證據 | w334 h24 | 部分 |
| Trans hex標籤：狀態 | checked/hover/focus/pressed/disabled | 隨選色更新 | OK |
| Trans 滴管：文字 | 繁中對應原版標籤 | 滴管取色 | OK |
| Trans 滴管：尺寸/位置 | layout/margins/spacing證據 | 130x38 min90 | OK |
| Trans 滴管：狀態 | checked/hover/focus/pressed/disabled | pushlike checked橘 | OK |
| Trans 選色：文字 | 繁中對應原版標籤 | 選擇顏色 | OK |
| Trans 選色：尺寸/位置 | layout/margins/spacing證據 | 130x38 min90 | OK |
| Trans 選色：狀態 | checked/hover/focus/pressed/disabled | 系統選色框 | 部分 |
| Trans 說明標籤：文字 | 繁中對應原版標籤 | 透明邊緣處理方式 | 部分 |
| Trans 說明標籤：尺寸/位置 | layout/margins/spacing證據 | y124 h24 | 部分 |
| Trans 說明標籤：狀態 | checked/hover/focus/pressed/disabled | 粗體 | OK |
| Trans hover提示：文字 | 繁中對應原版標籤 | 滑鼠移上預覽 | OK |
| Trans hover提示：尺寸/位置 | layout/margins/spacing證據 | y604 | 部分 |
| Trans hover提示：狀態 | checked/hover/focus/pressed/disabled | hover預覽 | OK |
| Palette 自訂標籤：文字 | 繁中對應原版標籤 | 自訂調色盤 | OK |
| Palette 自訂標籤：尺寸/位置 | layout/margins/spacing證據 | y124 | 部分 |
| Palette 自訂標籤：狀態 | checked/hover/focus/pressed/disabled | 粗體 | OK |
| Palette ColorPickerView：文字 | 繁中對應原版標籤 | reference/sample雙色 | 部分 |
| Palette ColorPickerView：尺寸/位置 | layout/margins/spacing證據 | 41x80 | OK |
| Palette ColorPickerView：狀態 | checked/hover/focus/pressed/disabled | 方向推定 | 部分 |
| Palette CustomView框：文字 | 繁中對應原版標籤 | 色票區框 | OK |
| Palette CustomView框：尺寸/位置 | layout/margins/spacing證據 | 210x80 | OK |
| Palette CustomView框：狀態 | checked/hover/focus/pressed/disabled | border140 | OK |
| Palette 色票格：文字 | 繁中對應原版標籤 | 24x24 pitch26 8x3 | OK |
| Palette 色票格：尺寸/位置 | layout/margins/spacing證據 | x57 y152 | OK |
| Palette 色票格：狀態 | checked/hover/focus/pressed/disabled | hover灰200/sel灰150 pen3 | OK |
| Palette Add：文字 | 繁中對應原版標籤 | ＋ | 部分 |
| Palette Add：尺寸/位置 | layout/margins/spacing證據 | 26x26 pitch27 | 部分 |
| Palette Add：狀態 | checked/hover/focus/pressed/disabled | 24色停用 | OK |
| Palette Delete：文字 | 繁中對應原版標籤 | － | 部分 |
| Palette Delete：尺寸/位置 | layout/margins/spacing證據 | 26x26 | 部分 |
| Palette Delete：狀態 | checked/hover/focus/pressed/disabled | 無選/<=2停用 | OK |
| Palette Select：文字 | 繁中對應原版標籤 | 選 | 部分 |
| Palette Select：尺寸/位置 | layout/margins/spacing證據 | 26x26 | 部分 |
| Palette Select：狀態 | checked/hover/focus/pressed/disabled | 無選停用 | OK |
| Palette hint：文字 | 繁中對應原版標籤 | 選擇上方顏色變更 | OK |
| Palette hint：尺寸/位置 | layout/margins/spacing證據 | y235(audit9) | OK |
| Palette hint：狀態 | checked/hover/focus/pressed/disabled | 選取後換文案 | OK |
| Palette 建議標籤：文字 | 繁中對應原版標籤 | 建議調色盤 | OK |
| Palette 建議標籤：尺寸/位置 | layout/margins/spacing證據 | y268 | 部分 |
| Palette 建議標籤：狀態 | checked/hover/focus/pressed/disabled | 粗體 | OK |
| Palette List：文字 | 繁中對應原版標籤 | 18x18 pitch20 | OK |
| Palette List：尺寸/位置 | layout/margins/spacing證據 | 高311列28/48 | OK |
| Palette List：狀態 | checked/hover/focus/pressed/disabled | hover/sel pen5/雙箭頭 | 部分 |
| Palette AddAdditional：文字 | 繁中對應原版標籤 | 新增建議調色盤 | OK |
| Palette AddAdditional：尺寸/位置 | layout/margins/spacing證據 | 170x38 y613(audit9) | 部分 |
| Palette AddAdditional：狀態 | checked/hover/focus/pressed/disabled | 按下/24組停用 | OK |
| Palette 雙擊提示：文字 | 繁中對應原版標籤 | 雙擊以選擇。 | OK |
| Palette 雙擊提示：尺寸/位置 | layout/margins/spacing證據 | x+176 y620 | OK |
| Palette 雙擊提示：狀態 | checked/hover/focus/pressed/disabled | addSpacing6 | OK |
| Batch 標籤：文字 | 繁中對應原版標籤 | 批次處理 | 部分 |
| Batch 標籤：尺寸/位置 | layout/margins/spacing證據 | y124 | 部分 |
| Batch 標籤：狀態 | checked/hover/focus/pressed/disabled | 粗體 | OK |
| Batch 加入檔案：文字 | 繁中對應原版標籤 | 加入圖片大按鈕 | OK |
| Batch 加入檔案：尺寸/位置 | layout/margins/spacing證據 | 334x100 y152(audit10) | OK |
| Batch 加入檔案：狀態 | checked/hover/focus/pressed/disabled | WizardButton | OK |
| Batch 加入資料夾：文字 | 繁中對應原版標籤 | 加入資料夾 | OK |
| Batch 加入資料夾：尺寸/位置 | layout/margins/spacing證據 | 130x38 y260 | 部分 |
| Batch 加入資料夾：狀態 | checked/hover/focus/pressed/disabled | 附加 | OK |
| Batch 待處理標籤：文字 | 繁中對應原版標籤 | 待處理檔案 | OK |
| Batch 待處理標籤：尺寸/位置 | layout/margins/spacing證據 | y306 | 部分 |
| Batch 待處理標籤：狀態 | checked/hover/focus/pressed/disabled | Files to process | OK |
| Batch 檔案清單：文字 | 繁中對應原版標籤 | 多選清單 | OK |
| Batch 檔案清單：尺寸/位置 | layout/margins/spacing證據 | w334 h180 y334 | OK |
| Batch 檔案清單：狀態 | checked/hover/focus/pressed/disabled | 捲軸關閉 | 部分 |
| Batch 全部清除：文字 | 繁中對應原版標籤 | 全部清除 | OK |
| Batch 全部清除：尺寸/位置 | layout/margins/spacing證據 | 130x38 y520 | 部分 |
| Batch 全部清除：狀態 | checked/hover/focus/pressed/disabled | Clear all | OK |
| Batch 移除所選：文字 | 繁中對應原版標籤 | 移除所選 | OK |
| Batch 移除所選：尺寸/位置 | layout/margins/spacing證據 | 130x38 y520 | 部分 |
| Batch 移除所選：狀態 | checked/hover/focus/pressed/disabled | 無選停用 | OK |
| Batch 開始：文字 | 繁中對應原版標籤 | 開始批次 | 部分 |
| Batch 開始：尺寸/位置 | layout/margins/spacing證據 | 160x38 y566 | 部分 |
| Batch 開始：狀態 | checked/hover/focus/pressed/disabled | 執行停用 | OK |
| Batch 取消：文字 | 繁中對應原版標籤 | 取消批次 | 部分 |
| Batch 取消：尺寸/位置 | layout/margins/spacing證據 | 130x38 y566 | 部分 |
| Batch 取消：狀態 | checked/hover/focus/pressed/disabled | 初始停用 | OK |
| Batch 紀錄標籤(重複)：文字 | 繁中對應原版標籤 | 批次紀錄 | 部分 |
| Batch 紀錄標籤(重複)：尺寸/位置 | layout/margins/spacing證據 | y592恆隱藏 | 部分 |
| Batch 紀錄標籤(重複)：狀態 | checked/hover/focus/pressed/disabled | 拆頁殘留 | 部分 |
| Batch 向量化設定標籤：文字 | 繁中對應原版標籤 | 向量化設定 | OK |
| Batch 向量化設定標籤：尺寸/位置 | layout/margins/spacing證據 | y640 | 部分 |
| Batch 向量化設定標籤：狀態 | checked/hover/focus/pressed/disabled | GroupBox應有框 | OK |
| Batch Resize下拉：文字 | 繁中對應原版標籤 | 盡量避免/依建議 | OK |
| Batch Resize下拉：尺寸/位置 | layout/margins/spacing證據 | 標籤110+下拉214 gap10 | OK |
| Batch Resize下拉：狀態 | checked/hover/focus/pressed/disabled | menu_tool形態 | 部分 |
| Batch Type下拉：文字 | 繁中對應原版標籤 | 相片/混合/無混合/自動 | OK |
| Batch Type下拉：尺寸/位置 | layout/margins/spacing證據 | pitch29 vSpacing3 | OK |
| Batch Type下拉：狀態 | checked/hover/focus/pressed/disabled | 同上 | 部分 |
| Batch Quality下拉：文字 | 繁中對應原版標籤 | 低/中/高/自動 | OK |
| Batch Quality下拉：尺寸/位置 | layout/margins/spacing證據 | pitch29 | OK |
| Batch Quality下拉：狀態 | checked/hover/focus/pressed/disabled | 同上 | 部分 |
| Batch ColorMode下拉：文字 | 繁中對應原版標籤 | 自訂/無限/自動 | OK |
| Batch ColorMode下拉：尺寸/位置 | layout/margins/spacing證據 | pitch29 | OK |
| Batch ColorMode下拉：狀態 | checked/hover/focus/pressed/disabled | 同上 | 部分 |
| Batch NumColors下拉：文字 | 繁中對應原版標籤 | 16/24/自動 | 部分 |
| Batch NumColors下拉：尺寸/位置 | layout/margins/spacing證據 | pitch29 | OK |
| Batch NumColors下拉：狀態 | checked/hover/focus/pressed/disabled | 值列自創 | 部分 |
| Batch Transparency下拉：文字 | 繁中對應原版標籤 | 保留/壓白/自動 | OK |
| Batch Transparency下拉：尺寸/位置 | layout/margins/spacing證據 | pitch29 | OK |
| Batch Transparency下拉：狀態 | checked/hover/focus/pressed/disabled | 同上 | 部分 |
| Batch 匯出群標籤：文字 | 繁中對應原版標籤 | 匯出資料夾與檔案格式 | OK |
| Batch 匯出群標籤：尺寸/位置 | layout/margins/spacing證據 | GroupBox應有框 | 部分 |
| Batch 匯出群標籤：狀態 | checked/hover/focus/pressed/disabled | 標籤代 | OK |
| Batch 資料夾欄：文字 | 繁中對應原版標籤 | 路徑編輯框 | 部分 |
| Batch 資料夾欄：尺寸/位置 | layout/margins/spacing證據 | w-61 h28 | 部分 |
| Batch 資料夾欄：狀態 | checked/hover/focus/pressed/disabled | directory_browse_label缺 | OK |
| Batch 瀏覽：文字 | 繁中對應原版標籤 | 瀏覽 | OK |
| Batch 瀏覽：尺寸/位置 | layout/margins/spacing證據 | 60x28 min60 | OK |
| Batch 瀏覽：狀態 | checked/hover/focus/pressed/disabled | menu_tool | OK |
| Batch 格式下拉：文字 | 繁中對應原版標籤 | SVG..DXF | OK |
| Batch 格式下拉：尺寸/位置 | layout/margins/spacing證據 | 標籤+下拉 | OK |
| Batch 格式下拉：狀態 | checked/hover/focus/pressed/disabled | 預設SVG | 部分 |
| Batch Saved標籤：文字 | 繁中對應原版標籤 | 已儲存的進階設定 | OK |
| Batch Saved標籤：尺寸/位置 | layout/margins/spacing證據 | y段標籤 | 部分 |
| Batch Saved標籤：狀態 | checked/hover/focus/pressed/disabled | ToggleGroupBox | OK |
| Batch Saved鈕：文字 | 繁中對應原版標籤 | ▶已儲存的進階設定(&S) | OK |
| Batch Saved鈕：尺寸/位置 | layout/margins/spacing證據 | 滿寬334x36(audit9) | OK |
| Batch Saved鈕：狀態 | checked/hover/focus/pressed/disabled | 選單 | 部分 |
| Batch Log標籤：文字 | 繁中對應原版標籤 | 批次處理紀錄 | OK |
| Batch Log標籤：尺寸/位置 | layout/margins/spacing證據 | ToggleGroupBox | 部分 |
| Batch Log標籤：狀態 | checked/hover/focus/pressed/disabled | 標籤代 | OK |
| Batch Log欄：文字 | 繁中對應原版標籤 | 多行唯讀 | OK |
| Batch Log欄：尺寸/位置 | layout/margins/spacing證據 | w334 h110 | 部分 |
| Batch Log欄：狀態 | checked/hover/focus/pressed/disabled | 捲軸 | OK |
| Batch 摘要標籤：文字 | 繁中對應原版標籤 | 摘要：尚未執行 | 部分 |
| Batch 摘要標籤：尺寸/位置 | layout/margins/spacing證據 | h24 | 部分 |
| Batch 摘要標籤：狀態 | checked/hover/focus/pressed/disabled | 統計推定 | OK |
| Batch 開啟匯出資料夾：文字 | 繁中對應原版標籤 | 開啟匯出資料夾 | OK |
| Batch 開啟匯出資料夾：尺寸/位置 | layout/margins/spacing證據 | 334x100大按鈕(audit10) | OK |
| Batch 開啟匯出資料夾：狀態 | checked/hover/focus/pressed/disabled | WizardButton | OK |
| Seg 標籤：文字 | 繁中對應原版標籤 | 編輯分割 | OK |
| Seg 標籤：尺寸/位置 | layout/margins/spacing證據 | y124 | 部分 |
| Seg 標籤：狀態 | checked/hover/focus/pressed/disabled | 粗體 | OK |
| Seg Undo：文字 | 繁中對應原版標籤 | 復原 | OK |
| Seg Undo：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Undo：狀態 | checked/hover/focus/pressed/disabled | 無堆疊停用 | OK |
| Seg Redo：文字 | 繁中對應原版標籤 | 重做 | OK |
| Seg Redo：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Redo：狀態 | checked/hover/focus/pressed/disabled | 無堆疊停用 | OK |
| Seg Revert：文字 | 繁中對應原版標籤 | 還原 | OK |
| Seg Revert：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Revert：狀態 | checked/hover/focus/pressed/disabled | 未改停用 | OK |
| Seg Pan：文字 | 繁中對應原版標籤 | 平移 | OK |
| Seg Pan：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Pan：狀態 | checked/hover/focus/pressed/disabled | pushlike | OK |
| Seg Zap：文字 | 繁中對應原版標籤 | 清除 | OK |
| Seg Zap：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Zap：狀態 | checked/hover/focus/pressed/disabled | pushlike | OK |
| Seg Fill：文字 | 繁中對應原版標籤 | 填滿 | OK |
| Seg Fill：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Fill：狀態 | checked/hover/focus/pressed/disabled | 預設checked | OK |
| Seg Pencil：文字 | 繁中對應原版標籤 | 鉛筆 | OK |
| Seg Pencil：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Pencil：狀態 | checked/hover/focus/pressed/disabled | pushlike | OK |
| Seg Color：文字 | 繁中對應原版標籤 | 取色 | OK |
| Seg Color：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Seg Color：狀態 | checked/hover/focus/pressed/disabled | pushlike | OK |
| Seg 狀態標籤：文字 | 繁中對應原版標籤 | 工具說明 | OK |
| Seg 狀態標籤：尺寸/位置 | layout/margins/spacing證據 | y260 h24 | 部分 |
| Seg 狀態標籤：狀態 | checked/hover/focus/pressed/disabled | 隨工具更新 | OK |
| Seg 說明標籤：文字 | 繁中對應原版標籤 | 清除/鉛筆/平移說明 | 部分 |
| Seg 說明標籤：尺寸/位置 | layout/margins/spacing證據 | y292 | 部分 |
| Seg 說明標籤：狀態 | checked/hover/focus/pressed/disabled | 自寫 | OK |
| Bg 標籤：文字 | 繁中對應原版標籤 | 移除背景 | OK |
| Bg 標籤：尺寸/位置 | layout/margins/spacing證據 | y124 | 部分 |
| Bg 標籤：狀態 | checked/hover/focus/pressed/disabled | 粗體 | OK |
| Bg Undo：文字 | 繁中對應原版標籤 | 復原 | OK |
| Bg Undo：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Bg Undo：狀態 | checked/hover/focus/pressed/disabled | 停用同步 | OK |
| Bg Redo：文字 | 繁中對應原版標籤 | 重做 | OK |
| Bg Redo：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Bg Redo：狀態 | checked/hover/focus/pressed/disabled | 停用同步 | OK |
| Bg Revert：文字 | 繁中對應原版標籤 | 還原 | OK |
| Bg Revert：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Bg Revert：狀態 | checked/hover/focus/pressed/disabled | 停用同步 | OK |
| Bg Pan：文字 | 繁中對應原版標籤 | 平移 | OK |
| Bg Pan：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Bg Pan：狀態 | checked/hover/focus/pressed/disabled | pushlike | OK |
| Bg Erase：文字 | 繁中對應原版標籤 | 擦除 | OK |
| Bg Erase：尺寸/位置 | layout/margins/spacing證據 | 76x38 floating_icon min0(文字代圖示) | 部分 |
| Bg Erase：狀態 | checked/hover/focus/pressed/disabled | 預設checked | OK |
| Bg 狀態標籤：文字 | 繁中對應原版標籤 | 擦除說明 | OK |
| Bg 狀態標籤：尺寸/位置 | layout/margins/spacing證據 | y260 | 部分 |
| Bg 狀態標籤：狀態 | checked/hover/focus/pressed/disabled | 隨工具 | OK |
| Bg 自動移除：文字 | 繁中對應原版標籤 | 自動移除背景 | 部分 |
| Bg 自動移除：尺寸/位置 | layout/margins/spacing證據 | 190x38 checkbox | 部分 |
| Bg 自動移除：狀態 | checked/hover/focus/pressed/disabled | 勾選同步 | OK |
| Bg 說明標籤：文字 | 繁中對應原版標籤 | 標記不匯出 | 部分 |
| Bg 說明標籤：尺寸/位置 | layout/margins/spacing證據 | y338 | 部分 |
| Bg 說明標籤：狀態 | checked/hover/focus/pressed/disabled | 自寫 | OK |
| Export 資料夾標籤：文字 | 繁中對應原版標籤 | 匯出資料夾： | OK |
| Export 資料夾標籤：尺寸/位置 | layout/margins/spacing證據 | y240 | 部分 |
| Export 資料夾標籤：狀態 | checked/hover/focus/pressed/disabled | directory label形態差 | OK |
| Export 資料夾欄：文字 | 繁中對應原版標籤 | 路徑 | 部分 |
| Export 資料夾欄：尺寸/位置 | layout/margins/spacing證據 | w-61 h28 gap1 | 部分 |
| Export 資料夾欄：狀態 | checked/hover/focus/pressed/disabled | 圖示框缺 | OK |
| Export 瀏覽：文字 | 繁中對應原版標籤 | 瀏覽 | OK |
| Export 瀏覽：尺寸/位置 | layout/margins/spacing證據 | 60x28 min60 | OK |
| Export 瀏覽：狀態 | checked/hover/focus/pressed/disabled | menu_tool | OK |
| Export 檔名標籤：文字 | 繁中對應原版標籤 | 檔名： | OK |
| Export 檔名標籤：尺寸/位置 | layout/margins/spacing證據 | 60x24 | OK |
| Export 檔名標籤：狀態 | checked/hover/focus/pressed/disabled | spacing4 | OK |
| Export 檔名欄：文字 | 繁中對應原版標籤 | result.svg | OK |
| Export 檔名欄：尺寸/位置 | layout/margins/spacing證據 | w-64 h28 | 部分 |
| Export 檔名欄：狀態 | checked/hover/focus/pressed/disabled | completer缺 | 部分 |
| Export 格式標籤：文字 | 繁中對應原版標籤 | 格式： | OK |
| Export 格式標籤：尺寸/位置 | layout/margins/spacing證據 | 60x24 | OK |
| Export 格式標籤：狀態 | checked/hover/focus/pressed/disabled | spacing4 | OK |
| Export 格式下拉：文字 | 繁中對應原版標籤 | SVG..DXF | OK |
| Export 格式下拉：尺寸/位置 | layout/margins/spacing證據 | 60寬高20(audit9) | OK |
| Export 格式下拉：狀態 | checked/hover/focus/pressed/disabled | menu_tool | OK |
| Export 快速標籤：文字 | 繁中對應原版標籤 | 快速存檔 | 部分 |
| Export 快速標籤：尺寸/位置 | layout/margins/spacing證據 | y段 | 部分 |
| Export 快速標籤：狀態 | checked/hover/focus/pressed/disabled | GroupBox? | OK |
| Export QuickSave：文字 | 繁中對應原版標籤 | 快速存檔(&Q) | OK |
| Export QuickSave：尺寸/位置 | layout/margins/spacing證據 | 100x20 min60 | OK |
| Export QuickSave：狀態 | checked/hover/focus/pressed/disabled | center_text | OK |
| Export QuickBrowse：文字 | 繁中對應原版標籤 | 瀏覽(&W) | OK |
| Export QuickBrowse：尺寸/位置 | layout/margins/spacing證據 | 80x20 spacing1 | OK |
| Export QuickBrowse：狀態 | checked/hover/focus/pressed/disabled | center_text | OK |
| Export Save：文字 | 繁中對應原版標籤 | 儲存(&S) | OK |
| Export Save：尺寸/位置 | layout/margins/spacing證據 | 80x20 spacing1 | OK |
| Export Save：狀態 | checked/hover/focus/pressed/disabled | center_text | OK |
| Export 已儲存提示：文字 | 繁中對應原版標籤 | （結果已儲存）darkgreen粗 | OK |
| Export 已儲存提示：尺寸/位置 | layout/margins/spacing證據 | y+24 | 部分 |
| Export 已儲存提示：狀態 | checked/hover/focus/pressed/disabled | 5秒顯示 | OK |
| Export 拖放標籤：文字 | 繁中對應原版標籤 | 拖放結果 | OK |
| Export 拖放標籤：尺寸/位置 | layout/margins/spacing證據 | 段標籤 | 部分 |
| Export 拖放標籤：狀態 | checked/hover/focus/pressed/disabled | Drag and Drop群 | OK |
| Export DragMe：文字 | 繁中對應原版標籤 | 拖我 padding-top56 | OK |
| Export DragMe：尺寸/位置 | layout/margins/spacing證據 | 66x80 border8f8f91 | OK |
| Export DragMe：狀態 | checked/hover/focus/pressed/disabled | disabled灰 | OK |
| Export Drag說明：文字 | 繁中對應原版標籤 | 拖到其他應用程式，或 | OK |
| Export Drag說明：尺寸/位置 | layout/margins/spacing證據 | x+76 w-76 | 部分 |
| Export Drag說明：狀態 | checked/hover/focus/pressed/disabled | 兩行 | OK |
| Export Minimize：文字 | 繁中對應原版標籤 | 拖曳時最小化 | OK |
| Export Minimize：尺寸/位置 | layout/margins/spacing證據 | checkbox | 部分 |
| Export Minimize：狀態 | checked/hover/focus/pressed/disabled | 持久化 | OK |
| Export Bitmap標籤：文字 | 繁中對應原版標籤 | 點陣圖匯出(&E) | OK |
| Export Bitmap標籤：尺寸/位置 | layout/margins/spacing證據 | 段標籤 | 部分 |
| Export Bitmap標籤：狀態 | checked/hover/focus/pressed/disabled | Bitmap &Export | OK |
| Export 原始尺寸：文字 | 繁中對應原版標籤 | 匯出尺寸底線置中+原始尺寸列(audit10) | OK |
| Export 原始尺寸：尺寸/位置 | layout/margins/spacing證據 | 標題置中/原始列 | OK |
| Export 原始尺寸：狀態 | checked/hover/focus/pressed/disabled | 底線置中(audit10) | OK |
| Export 寬標籤/欄：文字 | 繁中對應原版標籤 | 寬度：/400 | OK |
| Export 寬標籤/欄：尺寸/位置 | layout/margins/spacing證據 | 列:標籤110+欄50+px25(audit10) | OK |
| Export 寬標籤/欄：狀態 | checked/hover/focus/pressed/disabled | 同步比例 | OK |
| Export 高標籤/欄：文字 | 繁中對應原版標籤 | 高度：/400 | OK |
| Export 高標籤/欄：尺寸/位置 | layout/margins/spacing證據 | 列:標籤110+欄50+px25(audit10) | OK |
| Export 高標籤/欄：狀態 | checked/hover/focus/pressed/disabled | 同步比例 | OK |
| Export 縮放標籤/欄：文字 | 繁中對應原版標籤 | 縮放：/100/%單位(audit10) | OK |
| Export 縮放標籤/欄：尺寸/位置 | layout/margins/spacing證據 | 列:標籤110+欄50+%25(audit10) | OK |
| Export 縮放標籤/欄：狀態 | checked/hover/focus/pressed/disabled | 同步 | OK |
| Export Bitmap瀏覽：文字 | 繁中對應原版標籤 | 瀏覽(&O) | OK |
| Export Bitmap瀏覽：尺寸/位置 | layout/margins/spacing證據 | 80x32 spacing7 | OK |
| Export Bitmap瀏覽：狀態 | checked/hover/focus/pressed/disabled | spacing7 | OK |
| Export SavePNG：文字 | 繁中對應原版標籤 | 儲存 PNG(&V) | OK |
| Export SavePNG：尺寸/位置 | layout/margins/spacing證據 | 110x32 gap7 | OK |
| Export SavePNG：狀態 | checked/hover/focus/pressed/disabled | Sa&ve | OK |
| ExportAdv SaveSettings：文字 | 繁中對應原版標籤 | 儲存設定(&T) | OK |
| ExportAdv SaveSettings：尺寸/位置 | layout/margins/spacing證據 | 130x32 | 部分 |
| ExportAdv SaveSettings：狀態 | checked/hover/focus/pressed/disabled | 僅adv顯示 | OK |
| ExportOpt 形狀：文字 | 繁中對應原版標籤 | 形狀模式：+下拉 | OK |
| ExportOpt 形狀：尺寸/位置 | layout/margins/spacing證據 | 表單110+214(audit9) | OK |
| ExportOpt 形狀：狀態 | checked/hover/focus/pressed/disabled | 預設嵌入分組 | 部分 |
| ExportOpt 描邊：文字 | 繁中對應原版標籤 | 描邊模式：+下拉 | OK |
| ExportOpt 描邊：尺寸/位置 | layout/margins/spacing證據 | pitch31 v3 | OK |
| ExportOpt 描邊：狀態 | checked/hover/focus/pressed/disabled | 預設不描 | 部分 |
| ExportOpt DXF：文字 | 繁中對應原版標籤 | DXF模式：+下拉 | OK |
| ExportOpt DXF：尺寸/位置 | layout/margins/spacing證據 | pitch31 | OK |
| ExportOpt DXF：狀態 | checked/hover/focus/pressed/disabled | 預設多直線 | 部分 |
| ExportOpt EPS：文字 | 繁中對應原版標籤 | EPS相容：+下拉 | OK |
| ExportOpt EPS：尺寸/位置 | layout/margins/spacing證據 | pitch31 | OK |
| ExportOpt EPS：狀態 | checked/hover/focus/pressed/disabled | 預設完整名 | 部分 |
| Working 齒輪：文字 | 繁中對應原版標籤 | ⚙⚙⚙ | 部分 |
| Working 齒輪：尺寸/位置 | layout/margins/spacing證據 | 300x132 | OK |
| Working 齒輪：狀態 | checked/hover/focus/pressed/disabled | 靜態無動畫 | 部分 |
| Working bar1：文字 | 繁中對應原版標籤 | task進度 | OK |
| Working bar1：尺寸/位置 | layout/margins/spacing證據 | w334 h26 | OK |
| Working bar1：狀態 | checked/hover/focus/pressed/disabled | chunk綠漸層 | OK |
| Working stage標籤：文字 | 繁中對應原版標籤 | 階段：準備中 | OK |
| Working stage標籤：尺寸/位置 | layout/margins/spacing證據 | y331 | 部分 |
| Working stage標籤：狀態 | checked/hover/focus/pressed/disabled | taskStarted文字 | OK |
| Working bar2：文字 | 繁中對應原版標籤 | batch進度 | OK |
| Working bar2：尺寸/位置 | layout/margins/spacing證據 | w334 h26 | OK |
| Working bar2：狀態 | checked/hover/focus/pressed/disabled | 單圖隱藏 | 部分 |
| Working batch標籤：文字 | 繁中對應原版標籤 | 批次：— | 部分 |
| Working batch標籤：尺寸/位置 | layout/margins/spacing證據 | y387 | 部分 |
| Working batch標籤：狀態 | checked/hover/focus/pressed/disabled | 配對推定 | 部分 |
| Working Cancel：文字 | 繁中對應原版標籤 | ✕取消(&C)/取消中… | OK |
| Working Cancel：尺寸/位置 | layout/margins/spacing證據 | 140x38 | 部分 |
| Working Cancel：狀態 | checked/hover/focus/pressed/disabled | 按下停用改字 | OK |
| ColorMode 說明標籤：文字 | 繁中對應原版標籤 | 要用多少顏色？ | 部分 |
| ColorMode 說明標籤：尺寸/位置 | layout/margins/spacing證據 | y124 | 部分 |
| ColorMode 說明標籤：狀態 | checked/hover/focus/pressed/disabled | 提示重複 | OK |
| Trouble 標籤：文字 | 繁中對應原版標籤 | 疑難排解：改善結果 | 部分 |
| Trouble 標籤：尺寸/位置 | layout/margins/spacing證據 | y124 | 部分 |
| Trouble 標籤：狀態 | checked/hover/focus/pressed/disabled | alert形態缺 | 部分 |
| Trouble 說明：文字 | 繁中對應原版標籤 | 結果不理想時… | 部分 |
| Trouble 說明：尺寸/位置 | layout/margins/spacing證據 | y156 | 部分 |
| Trouble 說明：狀態 | checked/hover/focus/pressed/disabled | 自寫 | OK |
| Trouble 細節鈕：文字 | 繁中對應原版標籤 | 調整細節程度 | 部分 |
| Trouble 細節鈕：尺寸/位置 | layout/margins/spacing證據 | 220x38 | 部分 |
| Trouble 細節鈕：狀態 | checked/hover/focus/pressed/disabled | 跳Quality | OK |
| Trouble 自訂鈕：文字 | 繁中對應原版標籤 | 自訂顏色／調色盤 | 部分 |
| Trouble 自訂鈕：尺寸/位置 | layout/margins/spacing證據 | 220x38 | 部分 |
| Trouble 自訂鈕：狀態 | checked/hover/focus/pressed/disabled | 跳Palette | OK |
| Trouble 編輯鈕：文字 | 繁中對應原版標籤 | 編輯分割結果 | 部分 |
| Trouble 編輯鈕：尺寸/位置 | layout/margins/spacing證據 | 220x38 | 部分 |
| Trouble 編輯鈕：狀態 | checked/hover/focus/pressed/disabled | 跳SegEdit | OK |
| Trouble 背景鈕：文字 | 繁中對應原版標籤 | 移除背景 | 部分 |
| Trouble 背景鈕：尺寸/位置 | layout/margins/spacing證據 | 220x38 | 部分 |
| Trouble 背景鈕：狀態 | checked/hover/focus/pressed/disabled | 跳Bg | OK |
| Trouble 手動鈕：文字 | 繁中對應原版標籤 | 手動挑選進階設定 | 部分 |
| Trouble 手動鈕：尺寸/位置 | layout/margins/spacing證據 | 220x38 | 部分 |
| Trouble 手動鈕：狀態 | checked/hover/focus/pressed/disabled | 跳Adv | OK |
| Trouble 完成鈕：文字 | 繁中對應原版標籤 | 完成，前往匯出 | 部分 |
| Trouble 完成鈕：尺寸/位置 | layout/margins/spacing證據 | 220x38 | 部分 |
| Trouble 完成鈕：狀態 | checked/hover/focus/pressed/disabled | 跳Export | OK |
| Help Back：文字 | 繁中對應原版標籤 | ◀上一頁 | OK |
| Help Back：尺寸/位置 | layout/margins/spacing證據 | 82x34 min80 | OK |
| Help Back：狀態 | checked/hover/focus/pressed/disabled | 無歷史停用 | OK |
| Help Next：文字 | 繁中對應原版標籤 | 下一頁▶ | OK |
| Help Next：尺寸/位置 | layout/margins/spacing證據 | 82x34 | OK |
| Help Next：狀態 | checked/hover/focus/pressed/disabled | 無歷史停用 | OK |
| Help Contents：文字 | 繁中對應原版標籤 | 目錄 | OK |
| Help Contents：尺寸/位置 | layout/margins/spacing證據 | 82x34 | OK |
| Help Contents：狀態 | checked/hover/focus/pressed/disabled | 回目錄 | OK |
| Help Close：文字 | 繁中對應原版標籤 | ✕關閉 | OK |
| Help Close：尺寸/位置 | layout/margins/spacing證據 | 82x34 | OK |
| Help Close：狀態 | checked/hover/focus/pressed/disabled | 關閉 | OK |
| Help 內文：文字 | 繁中對應原版標籤 | 目錄摘要 | 部分 |
| Help 內文：尺寸/位置 | layout/margins/spacing證據 | 325x420固定 | 部分 |
| Help 內文：狀態 | checked/hover/focus/pressed/disabled | 逐頁內容自寫 | 部分 |
| Step0 開啟圖片：文字 | 繁中對應原版標籤 | 開啟圖片… | 部分 |
| Step0 開啟圖片：尺寸/位置 | layout/margins/spacing證據 | w334 h44 | 部分 |
| Step0 開啟圖片：狀態 | checked/hover/focus/pressed/disabled | 死控件頁 | 部分 |
| Step0 檔名：文字 | 繁中對應原版標籤 | 尚未載入圖片 | 部分 |
| Step0 檔名：尺寸/位置 | layout/margins/spacing證據 | y280 h48 | 部分 |
| Step0 檔名：狀態 | checked/hover/focus/pressed/disabled | 死控件 | 部分 |
| Step2 自動色數：文字 | 繁中對應原版標籤 | 自動決定顏色數 | 部分 |
| Step2 自動色數：尺寸/位置 | layout/margins/spacing證據 | checkbox w334 h30 | 部分 |
| Step2 自動色數：狀態 | checked/hover/focus/pressed/disabled | checked | OK |
| Step2 顏色數滑桿：文字 | 繁中對應原版標籤 | 顏色數上限2-24 | 部分 |
| Step2 顏色數滑桿：尺寸/位置 | layout/margins/spacing證據 | w334 h26 | 部分 |
| Step2 顏色數滑桿：狀態 | checked/hover/focus/pressed/disabled | NOTICKS | 部分 |
| Step3 去雜邊：文字 | 繁中對應原版標籤 | 去除抗鋸齒雜邊 | 部分 |
| Step3 去雜邊：尺寸/位置 | layout/margins/spacing證據 | 隱藏保留狀態 | 部分 |
| Step3 去雜邊：狀態 | checked/hover/focus/pressed/disabled | checked | 部分 |
| Review Skip：文字 | 繁中對應原版標籤 | 下次跳過此頁 | OK |
| Review Skip：尺寸/位置 | layout/margins/spacing證據 | 150x28 checkbox | 部分 |
| Review Skip：狀態 | checked/hover/focus/pressed/disabled | 持久化同步 | OK |
| Review Skip說明：文字 | 繁中對應原版標籤 | 之後仍可從匯出頁回來 | OK |
| Review Skip說明：尺寸/位置 | layout/margins/spacing證據 | x+154 | OK |
| Review Skip說明：狀態 | checked/hover/focus/pressed/disabled | 同列 | OK |
| Review 改善標籤：文字 | 繁中對應原版標籤 | 改善結果 | OK |
| Review 改善標籤：尺寸/位置 | layout/margins/spacing證據 | y268粗 | 部分 |
| Review 改善標籤：狀態 | checked/hover/focus/pressed/disabled | 群組框缺 | OK |
| Review 細節標籤：文字 | 繁中對應原版標籤 | 細節程度 | OK |
| Review 細節標籤：尺寸/位置 | layout/margins/spacing證據 | y294 | 部分 |
| Review 細節標籤：狀態 | checked/hover/focus/pressed/disabled | 子標籤 | OK |
| Review Detail高：文字 | 繁中對應原版標籤 | ↺高 | 部分 |
| Review Detail高：尺寸/位置 | layout/margins/spacing證據 | 130x38 | 部分 |
| Review Detail高：狀態 | checked/hover/focus/pressed/disabled | 單選同步 | OK |
| Review Detail中：文字 | 繁中對應原版標籤 | ↺中 | 部分 |
| Review Detail中：尺寸/位置 | layout/margins/spacing證據 | 130x38 pitch42 | 部分 |
| Review Detail中：狀態 | checked/hover/focus/pressed/disabled | 單選同步 | OK |
| Review Detail低：文字 | 繁中對應原版標籤 | ↺低 | 部分 |
| Review Detail低：尺寸/位置 | layout/margins/spacing證據 | 130x38 | 部分 |
| Review Detail低：狀態 | checked/hover/focus/pressed/disabled | 單選同步 | OK |
| Review 顏色標籤：文字 | 繁中對應原版標籤 | 顏色 | OK |
| Review 顏色標籤：尺寸/位置 | layout/margins/spacing證據 | y448 | 部分 |
| Review 顏色標籤：狀態 | checked/hover/focus/pressed/disabled | 子標籤 | OK |
| Review Unlimited：文字 | 繁中對應原版標籤 | 無限顏色 | OK |
| Review Unlimited：尺寸/位置 | layout/margins/spacing證據 | 170x38 | 部分 |
| Review Unlimited：狀態 | checked/hover/focus/pressed/disabled | checked同步 | OK |
| Review Custom：文字 | 繁中對應原版標籤 | 自訂顏色 | OK |
| Review Custom：尺寸/位置 | layout/margins/spacing證據 | 170x38 | 部分 |
| Review Custom：狀態 | checked/hover/focus/pressed/disabled | 跳Palette | OK |
| Review 進階標籤：文字 | 繁中對應原版標籤 | 進階 | OK |
| Review 進階標籤：尺寸/位置 | layout/margins/spacing證據 | y560 | 部分 |
| Review 進階標籤：狀態 | checked/hover/focus/pressed/disabled | 子標籤 | OK |
| Review RemoveBg：文字 | 繁中對應原版標籤 | 移除背景 | OK |
| Review RemoveBg：尺寸/位置 | layout/margins/spacing證據 | 190x36 checkbox | 部分 |
| Review RemoveBg：狀態 | checked/hover/focus/pressed/disabled | 勾選 | OK |
| Review Edit：文字 | 繁中對應原版標籤 | 編輯結果(&E) | OK |
| Review Edit：尺寸/位置 | layout/margins/spacing證據 | 190x36 | 部分 |
| Review Edit：狀態 | checked/hover/focus/pressed/disabled | &Edit Result | OK |
| Review Handpick：文字 | 繁中對應原版標籤 | 手動挑選設定 | OK |
| Review Handpick：尺寸/位置 | layout/margins/spacing證據 | 190x36 | 部分 |
| Review Handpick：狀態 | checked/hover/focus/pressed/disabled | 回WizardMode | OK |
| Review 狀態：文字 | 繁中對應原版標籤 | 結果狀態文字 | 部分 |
| Review 狀態：尺寸/位置 | layout/margins/spacing證據 | y706 h40 | 部分 |
| Review 狀態：狀態 | checked/hover/focus/pressed/disabled | 動態 | OK |
| Review CurrentPal標籤：文字 | 繁中對應原版標籤 | 目前調色盤（變更）藍 | OK |
| Review CurrentPal標籤：尺寸/位置 | layout/margins/spacing證據 | y754 SS_NOTIFY | 部分 |
| Review CurrentPal標籤：狀態 | checked/hover/focus/pressed/disabled | 點擊回Palette | 部分 |
| Review CurrentPal色票：文字 | 繁中對應原版標籤 | 24x24 pitch26 8列 | OK |
| Review CurrentPal色票：尺寸/位置 | layout/margins/spacing證據 | y781(audit9) checker | OK |
| Review CurrentPal色票：狀態 | checked/hover/focus/pressed/disabled | 最多24 | OK |
| 模式列 Auto：文字 | 繁中對應原版標籤 | 全自動 | 部分 |
| 模式列 Auto：尺寸/位置 | layout/margins/spacing證據 | 104x36 | 部分 |
| 模式列 Auto：狀態 | checked/hover/focus/pressed/disabled | pushlike checked橘 | 部分 |
| 模式列 Basic：文字 | 繁中對應原版標籤 | 基本精靈 | 部分 |
| 模式列 Basic：尺寸/位置 | layout/margins/spacing證據 | 104x36 pitch112 | 部分 |
| 模式列 Basic：狀態 | checked/hover/focus/pressed/disabled | 同上 | 部分 |
| 模式列 Adv：文字 | 繁中對應原版標籤 | 進階 | 部分 |
| 模式列 Adv：尺寸/位置 | layout/margins/spacing證據 | 104x36 | 部分 |
| 模式列 Adv：狀態 | checked/hover/focus/pressed/disabled | 同上 | 部分 |
| 檢視列 Orig：文字 | 繁中對應原版標籤 | 原圖 | 部分 |
| 檢視列 Orig：尺寸/位置 | layout/margins/spacing證據 | 76x30恆隱藏 | 部分 |
| 檢視列 Orig：狀態 | checked/hover/focus/pressed/disabled | 死控件 | 部分 |
| 檢視列 Vec：文字 | 繁中對應原版標籤 | 向量 | 部分 |
| 檢視列 Vec：尺寸/位置 | layout/margins/spacing證據 | 76x30恆隱藏 | 部分 |
| 檢視列 Vec：狀態 | checked/hover/focus/pressed/disabled | 死控件 | 部分 |
| 檢視列 Both：文字 | 繁中對應原版標籤 | 並排 | 部分 |
| 檢視列 Both：尺寸/位置 | layout/margins/spacing證據 | 76x30恆隱藏 | 部分 |
| 檢視列 Both：狀態 | checked/hover/focus/pressed/disabled | 死控件 | 部分 |
| 浮動 NavUp：文字 | 繁中對應原版標籤 | ∧ | 部分 |
| 浮動 NavUp：尺寸/位置 | layout/margins/spacing證據 | 34x30 pitch35/31 | OK |
| 浮動 NavUp：狀態 | checked/hover/focus/pressed/disabled | floating pad1(audit9) | OK |
| 浮動 FitZoom：文字 | 繁中對應原版標籤 | ⛶ | 部分 |
| 浮動 FitZoom：尺寸/位置 | layout/margins/spacing證據 | 34x30 grid(0,2) | OK |
| 浮動 FitZoom：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| 浮動 NavLeft：文字 | 繁中對應原版標籤 | ＜ | 部分 |
| 浮動 NavLeft：尺寸/位置 | layout/margins/spacing證據 | 34x30 | OK |
| 浮動 NavLeft：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| 浮動 Recenter：文字 | 繁中對應原版標籤 | ✥ | 部分 |
| 浮動 Recenter：尺寸/位置 | layout/margins/spacing證據 | 34x30中心 | OK |
| 浮動 Recenter：狀態 | checked/hover/focus/pressed/disabled | 100%置中 | OK |
| 浮動 NavRight：文字 | 繁中對應原版標籤 | ＞ | 部分 |
| 浮動 NavRight：尺寸/位置 | layout/margins/spacing證據 | 34x30 | OK |
| 浮動 NavRight：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| 浮動 NavDown：文字 | 繁中對應原版標籤 | ∨ | 部分 |
| 浮動 NavDown：尺寸/位置 | layout/margins/spacing證據 | 34x30 | OK |
| 浮動 NavDown：狀態 | checked/hover/focus/pressed/disabled | 同上 | OK |
| 浮動 Zoom滑桿：文字 | 繁中對應原版標籤 | 垂直0-300 | OK |
| 浮動 Zoom滑桿：尺寸/位置 | layout/margins/spacing證據 | 37x150 | OK |
| 浮動 Zoom滑桿：狀態 | checked/hover/focus/pressed/disabled | groove/handle自繪 | OK |
| 圖層 Bitmap：文字 | 繁中對應原版標籤 | Bitmap (B) | OK |
| 圖層 Bitmap：尺寸/位置 | layout/margins/spacing證據 | 84x28 pitch29 | OK |
| 圖層 Bitmap：狀態 | checked/hover/focus/pressed/disabled | checked橘 | 部分 |
| 圖層 Segments：文字 | 繁中對應原版標籤 | Segments | OK |
| 圖層 Segments：尺寸/位置 | layout/margins/spacing證據 | 84x28 | OK |
| 圖層 Segments：狀態 | checked/hover/focus/pressed/disabled | checked橘 | 部分 |
| 圖層 Vector：文字 | 繁中對應原版標籤 | Vector (V) | OK |
| 圖層 Vector：尺寸/位置 | layout/margins/spacing證據 | 84x28 | OK |
| 圖層 Vector：狀態 | checked/hover/focus/pressed/disabled | checked橘 | 部分 |
| 圖層 Paths：文字 | 繁中對應原版標籤 | Paths | OK |
| 圖層 Paths：尺寸/位置 | layout/margins/spacing證據 | 84x28 checkbox | OK |
| 圖層 Paths：狀態 | checked/hover/focus/pressed/disabled | checked | OK |

### D進階群

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| 群1標題 | 原版群1順序 | 建議調色盤 | OK |
| 群1框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h128 標題牌left11 pad2,7 | OK |
| 群1內容 | 說明+開啟鈕 | 建議色票列+開啟鈕(audit10) | 部分 |
| 群1margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群2標題 | 原版群2順序 | 自訂調色盤 | OK |
| 群2框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h194 標題牌left11 pad2,7 | OK |
| 群2內容 | 色票+說明+開啟鈕 | 自訂色票8x3+說明+開啟鈕(audit10) | 部分 |
| 群2margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群3標題 | 原版群3順序 | 顏色模式 | OK |
| 群3框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h56 標題牌left11 pad2,7 | OK |
| 群3內容 | Pick/Flexible radio | 控件齊/簡化 | OK |
| 群3margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群4標題 | 原版群4順序 | 調色盤選擇 | OK |
| 群4框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h64 標題牌left11 pad2,7 | OK |
| 群4內容 | Compare/Revert | 控件齊/簡化 | OK |
| 群4margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群5標題 | 原版群5順序 | 調色盤產生 | OK |
| 群5框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h176 標題牌left11 pad2,7 | OK |
| 群5內容 | 顏色數/敏感度/AA/Auto | 控件齊/簡化 | OK |
| 群5margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群6標題 | 原版群6順序 | 複雜度 | OK |
| 群6框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h76 標題牌left11 pad2,7 | OK |
| 群6內容 | Slider More/Fewer | 控件齊/簡化 | OK |
| 群6margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群7標題 | 原版群7順序 | 最小像素數 | OK |
| 群7框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h84 標題牌left11 pad2,7 | OK |
| 群7內容 | 說明+滑桿 | 控件齊/簡化 | 部分 |
| 群7margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群8標題 | 原版群8順序 | 抗鋸齒雜邊拒絕 | OK |
| 群8框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h104 標題牌left11 pad2,7 | OK |
| 群8內容 | 兩行說明+三radio(audit9) | 控件齊/簡化 | OK |
| 群8margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群9標題 | 原版群9順序 | 顏色分群 | OK |
| 群9框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h64 標題牌left11 pad2,7 | OK |
| 群9內容 | Cluster checkbox | 控件齊/簡化 | OK |
| 群9margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群10標題 | 原版群10順序 | 自動更新分割 | OK |
| 群10框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h56 標題牌left11 pad2,7 | OK |
| 群10內容 | AutoCheckBox | 控件齊/簡化 | OK |
| 群10margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群11標題 | 原版群11順序 | 分割編輯說明 | OK |
| 群11框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h84 標題牌left11 pad2,7 | OK |
| 群11內容 | edit_instructions | 控件齊/簡化 | 部分 |
| 群11margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群12標題 | 原版群12順序 | 背景移除說明 | OK |
| 群12框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h116 標題牌left11 pad2,7 | OK |
| 群12內容 | 說明+開啟鈕 | 控件齊/簡化 | 部分 |
| 群12margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群13標題 | 原版群13順序 | 平滑度 | OK |
| 群13框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h76 標題牌left11 pad2,7 | OK |
| 群13內容 | Slider More/Less | 控件齊/簡化 | OK |
| 群13margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群14標題 | 原版群14順序 | 偵測尖角 | OK |
| 群14框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h64 標題牌left11 pad2,7 | OK |
| 群14內容 | checkbox | 控件齊/簡化 | OK |
| 群14margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群15標題 | 原版群15順序 | 抗鋸齒引擎 | OK |
| 群15框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h64 標題牌left11 pad2,7 | OK |
| 群15內容 | checkbox | 控件齊/簡化 | OK |
| 群15margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群16標題 | 原版群16順序 | 節點數 | OK |
| 群16框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h84 標題牌left11 pad2,7 | OK |
| 群16內容 | Bezier標籤+滑桿 | 控件齊/簡化 | OK |
| 群16margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群17標題 | 原版群17順序 | 自動更新向量化 | OK |
| 群17框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h56 標題牌left11 pad2,7 | OK |
| 群17內容 | AutoCheckBox | 控件齊/簡化 | OK |
| 群17margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群18標題 | 原版群18順序 | 改善與儲存 | OK |
| 群18框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h84 標題牌left11 pad2,7 | OK |
| 群18內容 | Improve/SaveSettings | 控件齊/簡化 | OK |
| 群18margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群19標題 | 原版群19順序 | 改善結果 | OK |
| 群19框 | CustomGroupBox漸層240-210 radius10 margin-top10 | h76 標題牌left11 pad2,7 | OK |
| 群19內容 | Skip+說明 | 控件齊/簡化 | OK |
| 群19margins | 9,15,9,6 | 內容x+9 w-18 top+22 | OK |
| 群3 Pick radio：文字 | 繁中對應原版標籤 | 挑選顏色 | OK |
| 群3 Pick radio：尺寸/位置 | layout/margins/spacing證據 | 130x24 WS_GROUP | OK |
| 群3 Pick radio：狀態 | checked/hover/focus/pressed/disabled | 預設checked | OK |
| 群3 Flexible radio：文字 | 繁中對應原版標籤 | 彈性顏色 | OK |
| 群3 Flexible radio：尺寸/位置 | layout/margins/spacing證據 | 130x24 | OK |
| 群3 Flexible radio：狀態 | checked/hover/focus/pressed/disabled | 停用群4/5 | OK |
| 群4 Compare：文字 | 繁中對應原版標籤 | 比對（按住） | OK |
| 群4 Compare：尺寸/位置 | layout/margins/spacing證據 | 130x32 | OK |
| 群4 Compare：狀態 | checked/hover/focus/pressed/disabled | flex停用/按住預覽 | OK |
| 群4 Revert：文字 | 繁中對應原版標籤 | 還原(&V) | OK |
| 群4 Revert：尺寸/位置 | layout/margins/spacing證據 | 130x32 | OK |
| 群4 Revert：狀態 | checked/hover/focus/pressed/disabled | 自訂後啟用 | OK |
| 群5 顏色數滑桿：文字 | 繁中對應原版標籤 | 2-24初始4 | OK |
| 群5 顏色數滑桿：尺寸/位置 | layout/margins/spacing證據 | w-18 h26 ticks(audit9) | 部分 |
| 群5 顏色數滑桿：狀態 | checked/hover/focus/pressed/disabled | 數值列應25寬 | OK |
| 群5 敏感低：文字 | 繁中對應原版標籤 | 低 | OK |
| 群5 敏感低：尺寸/位置 | layout/margins/spacing證據 | 70x24 | OK |
| 群5 敏感低：狀態 | checked/hover/focus/pressed/disabled | 值序2 | OK |
| 群5 敏感中：文字 | 繁中對應原版標籤 | 中 | OK |
| 群5 敏感中：尺寸/位置 | layout/margins/spacing證據 | 70x24 | OK |
| 群5 敏感中：狀態 | checked/hover/focus/pressed/disabled | 預設 | OK |
| 群5 敏感高：文字 | 繁中對應原版標籤 | 高 | OK |
| 群5 敏感高：尺寸/位置 | layout/margins/spacing證據 | 70x24 | OK |
| 群5 敏感高：狀態 | checked/hover/focus/pressed/disabled | 值序0 | OK |
| 群5 AA引擎：文字 | 繁中對應原版標籤 | 使用抗鋸齒引擎 | OK |
| 群5 AA引擎：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群5 AA引擎：狀態 | checked/hover/focus/pressed/disabled | checked | OK |
| 群5 AutoPal：文字 | 繁中對應原版標籤 | 自動更新調色盤 | OK |
| 群5 AutoPal：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群5 AutoPal：狀態 | checked/hover/focus/pressed/disabled | checked延遲未知 | OK |
| 群6 Complexity滑桿：文字 | 繁中對應原版標籤 | 1-12初始6 | OK |
| 群6 Complexity滑桿：尺寸/位置 | layout/margins/spacing證據 | ticksBelow(audit9) | OK |
| 群6 Complexity滑桿：狀態 | checked/hover/focus/pressed/disabled | More/Fewer標籤 | OK |
| 群7 MinPix滑桿：文字 | 繁中對應原版標籤 | 0-100初始0 | OK |
| 群7 MinPix滑桿：尺寸/位置 | layout/margins/spacing證據 | ticks | 部分 |
| 群7 MinPix滑桿：狀態 | checked/hover/focus/pressed/disabled | 數值列+px應 | OK |
| 群8 Rej無：文字 | 繁中對應原版標籤 | 無 | OK |
| 群8 Rej無：尺寸/位置 | layout/margins/spacing證據 | 70x24 | OK |
| 群8 Rej無：狀態 | checked/hover/focus/pressed/disabled | 值序2 | OK |
| 群8 Rej中：文字 | 繁中對應原版標籤 | 中等 | OK |
| 群8 Rej中：尺寸/位置 | layout/margins/spacing證據 | 80x24 | OK |
| 群8 Rej中：狀態 | checked/hover/focus/pressed/disabled | 預設 | OK |
| 群8 Rej強：文字 | 繁中對應原版標籤 | 強力 | OK |
| 群8 Rej強：尺寸/位置 | layout/margins/spacing證據 | 80x24 | OK |
| 群8 Rej強：狀態 | checked/hover/focus/pressed/disabled | 值序0 | OK |
| 群9 Cluster：文字 | 繁中對應原版標籤 | 分群相似顏色 | OK |
| 群9 Cluster：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群9 Cluster：狀態 | checked/hover/focus/pressed/disabled | checked | OK |
| 群10 AutoSeg：文字 | 繁中對應原版標籤 | 自動更新分割 | OK |
| 群10 AutoSeg：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群10 AutoSeg：狀態 | checked/hover/focus/pressed/disabled | checked | OK |
| 群13 Smooth滑桿：文字 | 繁中對應原版標籤 | 1-12初始6 | OK |
| 群13 Smooth滑桿：尺寸/位置 | layout/margins/spacing證據 | ticks | OK |
| 群13 Smooth滑桿：狀態 | checked/hover/focus/pressed/disabled | More/Less | OK |
| 群14 Sharp：文字 | 繁中對應原版標籤 | 偵測尖角 | OK |
| 群14 Sharp：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群14 Sharp：狀態 | checked/hover/focus/pressed/disabled | checked | OK |
| 群15 AAEng：文字 | 繁中對應原版標籤 | 使用抗鋸齒引擎 | OK |
| 群15 AAEng：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群15 AAEng：狀態 | checked/hover/focus/pressed/disabled | checked | OK |
| 群16 Nodes滑桿：文字 | 繁中對應原版標籤 | 1-12初始6 | OK |
| 群16 Nodes滑桿：尺寸/位置 | layout/margins/spacing證據 | ticks | OK |
| 群16 Nodes滑桿：狀態 | checked/hover/focus/pressed/disabled | More/Fewer | OK |
| 群17 AutoVec：文字 | 繁中對應原版標籤 | 自動更新向量化 | OK |
| 群17 AutoVec：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群17 AutoVec：狀態 | checked/hover/focus/pressed/disabled | checked | OK |
| 群18 Improve：文字 | 繁中對應原版標籤 | 改善結果(&I) | OK |
| 群18 Improve：尺寸/位置 | layout/margins/spacing證據 | 140x32 | OK |
| 群18 Improve：狀態 | checked/hover/focus/pressed/disabled | 跳疑難排解 | OK |
| 群18 SaveSet：文字 | 繁中對應原版標籤 | 儲存設定(&T) | OK |
| 群18 SaveSet：尺寸/位置 | layout/margins/spacing證據 | 130x32 | OK |
| 群18 SaveSet：狀態 | checked/hover/focus/pressed/disabled | 命名覆寫 | OK |
| 群19 Skip：文字 | 繁中對應原版標籤 | 下次跳過此頁 | OK |
| 群19 Skip：尺寸/位置 | layout/margins/spacing證據 | checkbox | OK |
| 群19 Skip：狀態 | checked/hover/focus/pressed/disabled | 同步Review | OK |

### E顏色字體狀態

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| QPushButton預設 | border140 radius4 漸層245-200 pad3 min80 | owner-draw套用 | OK |
| QPushButton checked | orange pad3 border1 | 橘 | OK |
| QPushButton hover!checked | 漸層255-190 border2橘 pad2 | 套用 | OK |
| QPushButton focus!checked | 漸層255-190 border2綠 pad2 | 套用 | OK |
| QPushButton hover:pressed:checked | orange border2/140 pad3,3,1,1 | 位移1 | OK |
| QPushButton pressed!checked | 漸層反轉200-245 border2 | 位移1 | OK |
| QPushButton disabled | 無規則 | 灰字128背景照常 | 部分 |
| CustomToolButton | 同上 text-left min0 | toggle/control_flow left(audit9) | OK |
| center_text | center min52 | Update/Quick center | OK |
| wide_button_99 | center min90 | 滴管/選色130 | OK |
| control_flow | radius10 left min0 | 三導覽 | OK |
| WizardButton | radius10 left min0 | 大按鈕 | OK |
| floating_icon | pad1 min0 | nav pad1(audit9) | OK |
| floating_layer | pad上下1 | 圖層pad1(audit9) | OK |
| toggle_title收合 | radius5四角 | 選單形態radius5 | 部分 |
| toggle_title展開 | 上5下0 | 無展開形態 | 缺口 |
| toggle_groupbox框 | 漸層240-210 上左0其餘10 | 無清單框 | 缺口 |
| CustomGroupBox | 漸層240-210 radius10 mt10 | 自繪 | OK |
| GroupBox title | left11 pad2,7 radius5 bg240 border140 | 自繪 | OK |
| GroupBox title disabled | gray | 灰128 | OK |
| WizardPage/Dialog漸層 | 246-215 | 頁面/Prompt | OK |
| title_frame | babbd9 radius5 border同色 | 自繪 | OK |
| title_label | 17px transparent | 17px | OK |
| sidebar | 180僅左邊框 | 180填滿 | 部分 |
| floating_toolbar實 | 180 border140 radius6 | 三框分開(audit9) | OK |
| floating_toolbar透 | transparent none(另一字串) | 歸屬未知未套 | 無證據 |
| statusbar | 240 border-top140 | 套用 | OK |
| central | 245 | 無圖底245 | OK |
| progress框 | border140 radius3 bg245 minH16 pad1 center | 自繪h26 | OK |
| progress chunk | 寬12 radius2 綠四段 | 自繪 | OK |
| zoom groove | border999 寬3 漸層B1-C4 margin12/3 | 自繪 | OK |
| zoom handle | 對角b4-8f border5c h14 radius6 margin-8/-2 | 自繪 | OK |
| zoom handle hover | border2橘 h12 | 自繪 | OK |
| zoom handle pressed | border1/5c h14 | 自繪 | OK |
| zoom margin | 4px | 框margins2,5 | 部分 |
| menu_tool | pad3,3,8,3 indicator8x8 right4 | combo自繪 | OK |
| menu_tool hover | border2橘 pad2,2,7,2 漸層255-190 | combo hover | OK |
| menu_tool pressed | border2/8f8f91 反轉 pad3,3,6,1 | dropped態 | 部分 |
| more_options | font12 padR14 indicator right8 | 12px(audit9) | OK |
| more hover/pressed | 橘框/反轉 | 橘框/反轉;indicator不位移(audit10) | OK |
| QToolButton基底 | pad0 margin0 | 圖示鈕代字元 | 部分 |
| QLabel margin-left | 5px(.QLabel) | 標籤x12起 | 部分 |
| padded_label | 左右margin5 | 狀態列5 | OK |
| directory_browse_label | border140實線 | 無邊框標籤 | 缺口 |
| edit_instructions | transparent無邊框 | 說明標籤 | 部分 |
| LabelLink icon highlighted | border brown bg白 | 無 | 缺口 |
| LabelLink icon normal | border blue bg白 | 無 | 缺口 |
| LabelLink text highlighted | color brown bg226 | brown+bg226 hover(audit9B) | OK |
| LabelLink text normal | color blue | CurrentPal藍 | OK |
| ElidedLabel even | bg226 padL4 | Recent選單無列 | 缺口 |
| ElidedLabel odd | bg214 padL4 | 同上 | 缺口 |
| SettingsLineItem even | bg226 padL4 | Saved選單無列 | 缺口 |
| SettingsLineItem odd | bg214 padL4 | 同上 | 缺口 |
| Trouble alert | radius5 border3 outset660000 bgffffcc pad4 | 疑難頁無alert框 | 缺口 |
| Trouble non-alert | 無邊框透明 | 普通按鈕 | 部分 |
| Drag label | border8f8f91 padTop56 圖 | 自繪圖+拖我 | 部分 |
| Drag disabled | disabled圖 | 灰圖灰字 | 部分 |
| QCheckBox | 無stylesheet規則 | 原生 | OK |
| QRadioButton | 無規則 | 原生 | OK |
| QComboBox | 無規則(原MenuToolBtn) | 自繪面+原生清單 | 部分 |
| QLineEdit | 無規則 | 原生邊框 | OK |
| QListWidget | 無規則捲軸關 | ListBox無捲軸 | 部分 |
| QScrollBar | 無規則 | 無捲軸控件 | 部分 |
| QMenu | 無規則 | 原生選單 | OK |
| QSpinBox | 無規則 | 滑桿代數值列 | 部分 |
| QSlider水平 | 無規則 | 原生+ticks | OK |
| 字體家族 | Qt預設查不到 | Microsoft JhengHei | 無證據 |
| 一般字級 | 預設查不到 | 16px | 無證據 |
| 粗體字級 | 標籤粗體 | 16粗 | 部分 |
| heading字級 | 原無 | 24粗 | 部分 |
| desc字級 | 說明預設 | 14 | 無證據 |
| hex字體 | courier | Courier16 | OK |
| tooltip Compare | 比對調色盤與圖 | 繁中tooltip | OK |
| tooltip Revert | 還原手動編輯 | 繁中 | OK |
| tooltip Update | 檢查更新 | 繁中 | OK |
| tooltip 其他 | 多數無tooltip證據 | 自加導覽/工具/圖層 | 部分 |
| mnemonic清單 | 17個&字串 | 全對應繁中(&X) | OK |
| mnemonic Alt啟動 | Qt自動 | Alt+字母點擊(audit9) | OK |
| 快捷鍵Back | Alt-B/Alt-Left/PageUp | accelerator | OK |
| 快捷鍵Next | Alt-N/Alt-Right/PageDown/Enter | accelerator | OK |
| 快捷鍵Start | Alt-R | accelerator | OK |
| 快捷鍵Ctrl-O/S | 開啟/存檔 | accelerator | OK |
| 工具鍵Z/Y/T/A/D/F/X/C | 分割工具 | accelerator | OK |
| 圖層鍵B/V | 按住暫切 | 按住彈回 | OK |
| F1 Help | 標準 | accelerator | 部分 |
| Esc取消 | Working取消 | accelerator | 部分 |

### F未修正複核新域

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| stylesheet68未套 | Toggle清單/Elided/LabelLink/Trouble等 | 本輪部分修,清單形態仍缺 | 部分 |
| Export adv完整拆 | 版面差查不到 | 標題+SaveSettings | 部分 |
| Export Bitmap獨立頁 | 頁定義存在 | 匯出頁內區段,列佈局已對齊(audit10);獨立頁流程無證據 | 部分 |
| Flatten Recommended | 僅setter無算法 | setter+欄位0xb0坐實,算法未還原不標 | 缺口 |
| WizardMode Recommended | 無setter | 不標 | OK |
| mnemonic Alt | audit8未接 | audit9接通 | OK |
| combo彈出清單 | 無規則 | 原生 | OK |
| 非24/32bpp DIB縮圖 | 剪貼簿 | 不建縮圖停用 | 部分 |
| Reset完整重置 | resetEverything | 部分重置 | 部分 |
| 疑難排解內容 | TroubleShootingItem | 選項推定 | 部分 |
| min-width80違規 | QPushButton min80 | Seg/Bg為floating min0非違規;Pal/Help圖示鈕歸屬推定 | 部分 |
| ToggleGroupBox清單 | Recent/Saved/Log展開清單 | 選單代 | 缺口 |
| SettingsLineItem列 | even226/odd214 | 選單無列 | 缺口 |
| LabelLink hover brown | highlighted brown | 已套(audit9B) | OK |
| Trouble alert歸屬 | is_alert | 未套 | 缺口 |
| Drag背景圖 | 原廠圖不用 | 自繪 | 部分 |
| directory_browse_label | 邊框標籤 | 無 | 缺口 |
| Batch AddImages大按鈕 | WizardButton | 已做(audit10) | OK |
| Batch RecentFolders | batch MRU | 無 | 缺口 |
| Batch RecentImages | MRU | 無 | 缺口 |
| Batch 縮圖列 | Please wait佔位 | 主顯示區縮圖牆100x100/檔名(audit10) | 部分 |
| Adv群1就地色票 | Suggested群內 | 群內18x18列(audit10) | 部分 |
| Adv群2就地色票 | Custom群內 | 群內24x24 8x3(audit10) | 部分 |
| Adv數值列 | edit25+箭頭+單位 | 滑桿代 | 部分 |
| SliderWidget數值 | 標籤/滑桿/數值grid | 標籤上滑桿下無數值 | 部分 |
| RadioGroup標籤 | 標籤+radio列+stretch | 標籤上radio下 | 部分 |
| AutoCheckBox延遲 | QTimer singleShot值未知 | 即時 | 無證據 |
| Help逐頁內容 | 20 wp_*.html | 自寫摘要 | 部分 |
| Help工具列圖示 | arrow/view/kill圖 | 字元代 | 部分 |
| 語言對話框 | 300寬 maxH800 flag | 僅提示 | 部分 |
| About對話框 | showAboutBox | 提示框 | 部分 |
| Prompt對話框 | QDialog漸層246-215 | 自繪漸層 | 部分 |
| CustomProgressDialog | WindowModal Cancel預設 | Working頁代 | 部分 |
| 檔案對話框 | Qt/系統 | Win32共通 | 部分 |
| 選色對話框 | Qt色盤 | ChooseColor | 部分 |
| 右鍵選單 | 查不到 | 無 | 無證據 |
| 拖放指示 | drag target圖450寬文字36 | 自繪450x380 | 部分 |
| checker格尺寸 | 資源圖查不到 | 12px白/205 | 無證據 |
| Paths顏色 | 查不到 | 品紅/灰 | 無證據 |
| Trial框 | 左上授權 | 不做 | 缺口 |
| Activate選項 | 授權 | 不做 | 缺口 |
| 狀態網址 | 連結標籤 | 無 | 缺口 |
| 游標座標/顏色 | 查不到 | 無 | 無證據 |
| 視窗圖示 | vmde.png不用原圖 | 系統預設 | 部分 |
| 工作列/Alt-Tab標題 | 產品名 | 繁中名 | 部分 |
| 高對比/主題 | Qt樣式固定 | 固定自繪 | 部分 |
| 觸控 | 查不到 | 滑鼠為主 | 無證據 |
| 鍵盤焦點順序 | layout序 | 建立序 | 部分 |
| 焦點框 | focus綠框stylesheet | 按鈕綠框/其他原生 | 部分 |
| 無障礙名稱 | Qt accessible | 控件文字 | 部分 |

### G audit10焦點新查

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| stylesheet字串總數 | 42條含{}字串(strings實抽) | 逐條分類見下 | OK |
| QPushButton基底 | border140 radius4 漸層245-200 center pad3 min80 | owner-draw | OK |
| QPushButton checked | orange pad3 border1 | 橘 | OK |
| QPushButton hover/focus | 255-190 border2橘/綠 pad2 | 套用 | OK |
| QPushButton pressed | 反轉/橘 border2 pad3,3,1,1 | 位移1 | OK |
| CustomToolButton基底 | 同上 left min0 | toggle/control_flow left | OK |
| floating_icon override | min0 pad1;pressed pad1,1,0,0 | nav pad1 | OK |
| floating_layer override | pad上下1;pressed下0 | 圖層pad1 | 部分 |
| center_text | center min52 | Update/Quick center | OK |
| wide_button_99 | center min90 | 滴管/選色130 | OK |
| control_flow | radius10 left min0 | 導覽三鈕 | OK |
| WizardButton基底 | radius10 left min0 pad3 | 大按鈕 | OK |
| WizardButton selected | 245->207,255,207 | 綠調 | OK |
| WizardButton recommended | 201,221,255->200 | 藍調 | OK |
| WizardButton雙態 | 201,221,255->207,255,207 | 藍綠調 | OK |
| 建議標籤色 | #000066 QLabel字串 | 深藍(audit10,對應推定) | 部分 |
| 已選取標籤色 | #006600 QLabel字串 | 綠(audit10,對應推定) | 部分 |
| Type AA註記 | #660000斜體+Anti-aliased粗體 | 已套(audit10) | OK |
| title_frame | babbd9 radius5 border同色 | 自繪 | OK |
| title_label | 17px transparent pad0 | 17px | OK |
| WizardPage/Dialog | 漸層246-215 | 頁面/Prompt | OK |
| scroll_area | border1 140 | 矩形框 | OK |
| sidebar | 180僅左邊框140 | 左線(audit10) | OK |
| floating_toolbar實 | 180 border140 radius6 | 三框 | OK |
| floating_toolbar透 | transparent none另一字串 | 歸屬未知未套 | 無證據 |
| statusbar | 240 border-top140 item無邊框 | 套用 | OK |
| central | 245 | 無圖底245 | OK |
| CustomGroupBox | 240-210 radius10 mt10 | 自繪 | OK |
| GroupBox title | left11 pad2,7 radius5 bg240 border140 | 自繪 | OK |
| toggle_groupbox框 | 240-210左上0其餘10 | 無清單框 | 缺口 |
| toggle_title展開 | 上5下0 | 選單形態無展開 | 缺口 |
| toggle_title收合 | 四角5 | radius5 | OK |
| Elided even/odd | 226/214 padL4 | 選單無列 | 缺口 |
| SettingsLine even/odd | 226/214 padL4 | 選單無列 | 缺口 |
| LabelLink icon | border blue/brown bg白 | 無圖示連結 | 缺口 |
| LabelLink text | blue/brown+bg226 | CurrentPal hover | OK |
| Trouble alert | radius5 border3 outset660000 bgffffcc pad4 | 歸屬未知未套 | 缺口 |
| Trouble non-alert | 無邊框透明 | 普通按鈕 | 部分 |
| directory_browse_label | border140實線 | 編輯框代 | 部分 |
| edit_instructions | transparent無邊框 | 說明標籤 | 部分 |
| padded_label | 左右margin5 | 狀態列5 | OK |
| QLabel margin-left | 5px | 標籤x12起 | 部分 |
| Drag label | border8f8f91 padTop56圖 | 自繪圖+拖我 | 部分 |
| progress框 | border140 radius3 bg245 minH16 pad1 center | 自繪h26 | OK |
| progress chunk | 寬12 radius2綠四段 | 連續填充 | 部分 |
| zoom groove/handle | 寬3/handle14 radius6 hover橘 | 自繪 | OK |
| menu_tool | pad3,3,8,3 indicator8 right4 | combo自繪 | OK |
| menu_tool pressed | border8f8f91 pad3,3,6,1 indicator位移1 | dropped位移 | OK |
| more_options | font12 padR14 indicator right8 | 12px | OK |
| more indicator open | right8無位移 | 不位移(audit10) | OK |
| QToolButton基底 | pad0 margin0 | 圖示鈕代字元 | 部分 |
| 無規則控件群 | Check/Radio/Combo/Edit/List/Scroll/Menu/Spin無規則 | 原生 | OK |
| Bitmap頁標題 | Export Bitmap頁定義0x1400121c2 | 匯出頁內區段 | 部分 |
| Bitmap toggle標題 | Bitmap &Export | 點陣圖匯出(&E) | OK |
| Export Size標題 | center+underline | 置中底線(audit10) | OK |
| Original Size列 | 標籤+center值 | 原始尺寸 W x H px(audit10) | 部分 |
| Width列 | 標籤+欄50+單位 | 110+50+px25(audit10) | OK |
| Height列 | 標籤+欄50+單位 | 110+50+px25(audit10) | OK |
| Scale列 | Scale:+欄+單位/menu | 110+50+%25(audit10) | 部分 |
| Bitmap Browse/Save | addSpacing7x2 Br&owse/Sa&ve | gap7(audit10) | OK |
| Bitmap grid | columnStretch(1)=1 spacing1 margins0 | 列佈局近似 | 部分 |
| 批次縮圖位置 | help主顯示區 | 左預覽縮圖牆(audit10) | OK |
| 縮圖格 | objdump外框112x154@4,4 | 112x154(audit10) | OK |
| 縮圖圖框 | 100x100@10,10 | 100x100置中(audit10) | OK |
| 縮圖檔名 | y110寬120字10置中 | 已套(audit10) | OK |
| 縮圖broken | brokenThumbnail/image_icon_broken | 紅叉+無法載入(audit10) | 部分 |
| 縮圖Please wait | center佔位字10 | 同步載入無佔位 | 部分 |
| 縮圖捲動 | placeThumbnail格排 | 超出底部不繪 | 部分 |
| Flatten setter | setRecommendedFlattenImageMode moc | 不標 | 缺口 |
| Flatten設定鍵 | recommended_flatten_image_mode | 未存讀 | 缺口 |
| Flatten欄位 | settings+0xb0讀寫(0x140057dc3/58786) | 算法來源未明 | 缺口 |
| Flatten hover判準 | help白邊判準文字 | hover預覽有,推薦無 | 部分 |
| Detail photo文字 | fidelity/complexity/best | 依類型(audit10) | OK |
| Detail logo_aa文字 | sharp/degraded/artifacts | 依類型(audit10) | OK |
| Detail logo文字 | 重用logo_aa文 | 同上(audit10) | OK |
| Adv群1色票 | Suggested群內 | 18x18列(audit10) | 部分 |
| Adv群2色票 | Custom群內24x24 8x3 | 就地(audit10) | 部分 |
| Batch AddImages | WizardButton+Tip多選 | 大按鈕(audit10) | OK |
| Batch ShowExportFolder | WizardButton+Explorer說明 | 大按鈕(audit10) | OK |

## 驗證

zig 全量編譯（指定指令，engine+image_io+main_win32，x86_64-windows-gnu）
通過，產出 /tmp/audit10A.exe（2.3 MB）。平行域同時改同檔，行號為寫入時快照；
Windows 實機版面（縮圖牆、Bitmap 列、進階群色票、Detail 文字、標籤色）待實機截圖確認。

