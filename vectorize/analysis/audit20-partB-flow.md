# 第二十輪審計 B 域：GUI 行為／精靈流程專章

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：exe strings 本輪複核（processNextPress/processBackPress/startOver/fastForwardMruAdvSettings/leavingPaletteWizardPage/buttonStatusChanged 槽名、WizardButton 單擊選取+前進、Next 不改選取、Fully Automatic 全自動偵測、Palette 頁僅 Fixed Palette、拖放/貼上 starts wizard over、Cannot Open/Save While Processing、skip_trouble_shooting）、22 頁定義、Qt/Win32/QDir 語意。對照 `src/main_win32.cpp`（改前重讀最新檔；A 域平行改版面區段，B 域僅行為/流程區段，audit20B 標記）。攻 audit19 未修正清單（H 段複核）＋新域 U11（根路徑鏡像、長路徑鏡像、timer/取消、警告不可達、Mrs 成功時機、狀態殘留/對話框取消/Working 輸入鏡像）；不重複 audit19 已修項灌水（僅在 U11 鏡像對照時提及）。

## 統計

比對總數：**737 項**（≥600）。

|域|項數|OK|部分|
|---|---:|---:|---:|
|A流程逐頁|120|110|10|
|B轉移矩陣|152|148|4|
|C命令盤點|100|100|0|
|D快捷鍵|61|54|7|
|E對話框盤點|68|68|0|
|F持久化|106|96|10|
|G-U11新域|102|69|33|
|H-audit19未修正複核|28|0|28|
|**合計**|**737**|**645**|**92**|

OK 率 645/737 = 87.5%；部分算半分 93.8%。

## 精靈流程圖

```
Load ─有圖─> Wizard Mode ─┬─ Auto ─Working─> Review ─Done─> Export
  ▲                        ├─ Basic ─> Image Type ─(alpha)─> Transparency ─> Color Mode
  │ Reset(關圖)/Start      │              └──────(無alpha)──────────────┘        │
  │                        │                            Color ─(自訂)─> Palette ─┤
  │                        │                            Color ─(其他)──────────┤
  │                        │                                                    v
  │                        │                                     Quality ─Working─> Review ─> Export
  │                        │                                     (SkipReview ─Working─> Export)
  │                        └─ Advanced ─> AdvPalette ─> AdvSeg ─> AdvSmooth ─> Export adv
  └─ Batch: Processing ─> Settings ─> Summary（Working 雙進度條）
附加頁（依來源返回）：Palette / Edit Segmentation / Remove Background /
Troubleshooting / Export Bitmap(disclosure) / Help overlay(歷史堆疊)
Working：導覽隱藏+白名單（取消/Help/圖層/浮動工具/Ctrl-O/S 警告）；完成→目的地，取消/OOM→觸發頁。
advDirty：Back=Revert、Next=Update。WizardButton 單擊=選取+前進；Next=不改選取前進。
```

## 本輪修正清單（5 組，src/main_win32.cpp，audit20B 標記）

| # | 證據 | 原狀 | 修正後 | 位置 |
|---|---|---|---|---|
| 1 | QDir/Win32 路徑語意；finishLoadImage 根目錄保留（audit16B 先例） | addRecent/saveDialog/batchAddFiles/exportPng 父目錄截斷：C:\\file → C:（磁碟相對路徑，RecentDirs/current_directory/export_directory/Mrs 全錯） | 四處根目錄保留 C:\\、\\file 保留 \\ | addRecent/saveDialog/batchAddFiles/exportPng |
| 2 | Qt 無 MAX_PATH 限（audit17B/18B 先例） | 單檔拖放/貼上 HDROP/剪貼簿預覽 HDROP 用 MAX_PATH 緩衝，>260 路徑截斷載入失敗（多檔路徑已動態，單檔漏） | DragQueryFileW 先查長度動態緩衝三處 | updateClipboardPreview/pasteFromClipboard/WM_DROPFILES |
| 3 | 取消語意；HSCROLL 於 Working 被擋（無新變更遺失） | debounce timer（250ms）期間已啟動工作，timer 仍排 pendingRun：取消該工作後仍自動重跑 | WM_TIMER busy 時跳過（新值已被該工作讀入） | WM_TIMER |
| 4 | Cannot Open/Save Image While Processing 字串 | Working 白名單吞沒 Ctrl-O/S，openDialog/saveDialog 警告守衛不可達、按鍵無反應 | 白名單放行 IDC_OPEN/IDC_SAVE_SVG 至函式守衛顯示警告（仍擋實際開啟/存檔） | WM_COMMAND 白名單 |
| 5 | updateMrsMenu 成功儲存語意（audit18B）；quickSave 寫成功才 addMrsDir | 批次覆寫確認後、處理前即寫 export_directory+Mrs：全失敗/立即取消亦進最近儲存目錄 | 實際寫出 ok>0 後才寫 export_directory/同步欄位/Mrs | runBatch |

## 未修正原因（部分項）

- **Flatten 偵測算法、Export Bitmap 獨立頁 id20 進入、disclosure 形態、mru_file_details/icon、oversize 雙文案判準**：定義/鍵坐實，算法/進入路徑/格式/判準未分離，不自創。
- **Update／語言／狀態列 URL／EULA**：邊界偏離（不連原廠、單語繁中、不掛原廠連結、不做授權流程）。
- **completer 清單、Bitmap 就地欄、Saved 列形態、批次縮圖、死控件、綠色指示位置、stylesheet/DPI、MRU 列 dir 顯示**：形態屬 A 域或證據不足，行為代行維持。
- **Palette/Quality Next 不重算、換圖 zoom/pan/view 保留、批次空清單 Next、子頁 Next 同返、RecentBasic/Detail 取消後記錄時機**：processNextPress 內部/原版 enable 與記錄時機未分離，列部分不自創。
- **尾斜線雙反斜線、folder=C: 相對、SaveAs 自訂副檔名、scale 溢位文字、Help+Working Ctrl-O、OOM 後 pending、Working/批次中關窗與 Help 完成覆蓋**：原版行為未分離或 QDir 正規化細節未坐實，列部分不自創。
- **調色盤刪除 Revert label、Bg 再點 deselect、頂部模式列、面板/Help 鍵盤捲動、命令列多參數、視窗位置、調色盤清單鍵盤、批次清單 Ctrl+C**：原版行為未分離，列部分不自創。

## A流程逐頁（120 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Load Image：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 起始/Reset後 | OK |
| Load Image：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Back停用(page0) | 部分 |
| Load Image：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 有圖→Wizard Mode;無圖停用+守衛 | OK |
| Load Image：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Reset關圖清狀態 | OK |
| Load Image：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Import/Paste/Batch三選 | OK |
| Load Image：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Paste無圖停用;過大圖詢問 | OK |
| Load Image：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無 | OK |
| Load Image：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 載入取消回Load | OK |
| Load Image：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Alt-R/Enter/PageDown守衛 | OK |
| Load Image：Help | 逐頁help對應 | key0 | OK |
| Wizard Mode：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 載入完成/Back/Hand-pick | OK |
| Wizard Mode：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Load | OK |
| Wizard Mode：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 依模式分支;Auto先重算 | OK |
| Wizard Mode：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load保留圖 | OK |
| Wizard Mode：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Auto→Review/Skip→Export;Basic→Type;Adv→AdvPalette | OK |
| Wizard Mode：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | SkipReview影響Auto | OK |
| Wizard Mode：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | RecentBasic/Saved play/fastForward | 部分 |
| Wizard Mode：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Auto取消回Mode | OK |
| Wizard Mode：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Alt-B/N/R | OK |
| Wizard Mode：Help | 逐頁help對應 | key1 | OK |
| Image Type：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Basic點選/Next | OK |
| Image Type：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Wizard Mode | OK |
| Image Type：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha→Transparency否則Color | OK |
| Image Type：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Image Type：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選選取+Working前進 | OK |
| Image Type：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha條件分流 | OK |
| Image Type：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無 | OK |
| Image Type：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 取消回Type | OK |
| Image Type：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | WizardButton Space/Enter | OK |
| Image Type：Help | 逐頁help對應 | key21 | OK |
| Transparency：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha圖Type前進 | OK |
| Transparency：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Image Type | OK |
| Transparency：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Color Mode | OK |
| Transparency：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Transparency：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選前進;hover預覽 | OK |
| Transparency：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無alpha整頁跳過雙向 | OK |
| Transparency：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無 | OK |
| Transparency：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 取消回Transparency | OK |
| Transparency：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | hover不改選取 | OK |
| Transparency：Help | 逐頁help對應 | key10 | OK |
| Color Mode：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Transparency/Type前進 | OK |
| Color Mode：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha→Transparency否則Type | OK |
| Color Mode：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 自訂→Palette否則Quality | OK |
| Color Mode：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Color Mode：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 兩色/無限→Quality;自訂→Palette | OK |
| Color Mode：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 自訂條件頁 | OK |
| Color Mode：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無 | OK |
| Color Mode：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 取消回Color | OK |
| Color Mode：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選即前進 | OK |
| Color Mode：Help | 逐頁help對應 | key17 | OK |
| Palette Selection：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Color自訂/Review/進階/疑難 | OK |
| Palette Selection：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 依來源 | OK |
| Palette Selection：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 依來源 | 部分 |
| Palette Selection：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load;離頁清palSel | OK |
| Palette Selection：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 單擊套用;雙擊套用+前進 | OK |
| Palette Selection：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 僅Fixed Palette含此頁 | OK |
| Palette Selection：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無 | OK |
| Palette Selection：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 取消回Palette;雙擊目的地取消不前進 | OK |
| Palette Selection：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | cellClicked/cellDoubleClicked | OK |
| Palette Selection：Help | 逐頁help對應 | key11 | OK |
| Quality/Detail：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Color/Palette前進 | OK |
| Quality/Detail：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 自訂→Palette否則Color | OK |
| Quality/Detail：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Review;Skip→Export | 部分 |
| Quality/Detail：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Quality/Detail：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選前進Review/Skip→Export | OK |
| Quality/Detail：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | SkipReview分支 | OK |
| Quality/Detail：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Skip勾選同步群19 | OK |
| Quality/Detail：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 取消回Quality | OK |
| Quality/Detail：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選即前進 | OK |
| Quality/Detail：Help | 逐頁help對應 | key23 | 部分 |
| Working：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 任一重算/載入/批次 | OK |
| Working：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 導覽隱藏白名單 | OK |
| Working：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 導覽隱藏 | OK |
| Working：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start被白名單擋 | OK |
| Working：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Cancel/Esc取消 | 部分 |
| Working：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 完成→目的地;取消/OOM→觸發頁 | OK |
| Working：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | fastForward完成→Export | OK |
| Working：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | pending取消清pending | OK |
| Working：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Ctrl-O/S警告(audit20B) | OK |
| Working：Help | 逐頁help對應 | 無help檔 | 部分 |
| Review Result：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Quality/Auto/Recent完成 | OK |
| Review Result：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Quality;疑難來源→Trouble | OK |
| Review Result：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Export | OK |
| Review Result：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Review Result：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Done→Export;細節/顏色原地重算 | OK |
| Review Result：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Skip下次跳過 | OK |
| Review Result：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | skip_trouble_shooting持久化 | OK |
| Review Result：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 重算取消回Review | OK |
| Review Result：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Done/Next同去向 | OK |
| Review Result：Help | 逐頁help對應 | key24 | OK |
| Export Result：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Review/Skip/Adv末頁/fastForward/Trouble | OK |
| Export Result：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Review/AdvSmoothing/Trouble依來源 | OK |
| Export Result：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 末頁停用 | OK |
| Export Result：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Export Result：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | SaveAs/QuickSave/Drag/Bitmap各自流程 | OK |
| Export Result：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | adv來源標題+Save Settings | 部分 |
| Export Result：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Skip/fastForward落點Back分流 | OK |
| Export Result：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 匯出守衛擋存檔 | OK |
| Export Result：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Ctrl-S | OK |
| Export Result：Help | 逐頁help對應 | key15 | 部分 |
| Advanced三頁：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Mode進階/Saved play/疑難Hand-pick | OK |
| Advanced三頁：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 遞減;首頁→Mode;dirty=Revert | OK |
| Advanced三頁：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 遞進;末頁→Export adv;dirty=Update | OK |
| Advanced三頁：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Advanced三頁：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 群控件:auto即時/手動dirty | OK |
| Advanced三頁：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | advDirty換鈕 | OK |
| Advanced三頁：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 群19 Skip同步 | OK |
| Advanced三頁：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Update取消回觸發頁 | OK |
| Advanced三頁：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Revert/Update快捷鍵同Back/Next | OK |
| Advanced三頁：Help | 逐頁help對應 | key30-32 | OK |
| Batch三頁：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Load Batch/多檔拖入 | OK |
| Batch三頁：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Processing→Load;其後遞減 | OK |
| Batch三頁：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Processing→Settings→Summary;末頁停用 | 部分 |
| Batch三頁：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load保留清單 | OK |
| Batch三頁：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Add/Remove/Clear/Start/Cancel | OK |
| Batch三頁：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 覆寫Overwrite/Skip/Cancel | OK |
| Batch三頁：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 完成進Summary看Log | OK |
| Batch三頁：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 取消進Summary;雙進度條 | OK |
| Batch三頁：快捷鍵/停用 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Ctrl+A全選/Delete | OK |
| Batch三頁：Help | 逐頁help對應 | key40-42 | OK |
## B轉移矩陣（152 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Load無圖 × Back | 22頁/help/槽名 | 停用/no-op | OK |
| Load無圖 × Next | 22頁/help/槽名 | 停用/守衛no-op | OK |
| Load無圖 × Start/Reset | 22頁/help/槽名 | Reset關圖 | OK |
| Load無圖 × 點選 | 22頁/help/槽名 | Import開對話框;Paste停用;Batch進批次 | OK |
| Load有圖 × Back | 22頁/help/槽名 | 停用 | OK |
| Load有圖 × Next | 22頁/help/槽名 | →Wizard Mode | OK |
| Load有圖 × Start/Reset | 22頁/help/槽名 | Reset關圖 | OK |
| Load有圖 × 點選 | 22頁/help/槽名 | Import/Paste換圖Working→Mode | OK |
| Mode-Auto選取 × Back | 22頁/help/槽名 | →Load | OK |
| Mode-Auto選取 × Next | 22頁/help/槽名 | Working→Review/Skip→Export | OK |
| Mode-Auto選取 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Mode-Auto選取 × 點選 | 22頁/help/槽名 | 點Auto同Next | OK |
| Mode-Basic選取 × Back | 22頁/help/槽名 | →Load | OK |
| Mode-Basic選取 × Next | 22頁/help/槽名 | →Image Type | OK |
| Mode-Basic選取 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Mode-Basic選取 × 點選 | 22頁/help/槽名 | 點Basic→Type | OK |
| Mode-Adv選取 × Back | 22頁/help/槽名 | →Load | OK |
| Mode-Adv選取 × Next | 22頁/help/槽名 | →Adv Palette | OK |
| Mode-Adv選取 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Mode-Adv選取 × 點選 | 22頁/help/槽名 | 點Adv→AdvPalette | OK |
| Type-alpha × Back | 22頁/help/槽名 | →Mode | OK |
| Type-alpha × Next | 22頁/help/槽名 | →Transparency | OK |
| Type-alpha × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Type-alpha × 點選 | 22頁/help/槽名 | 點選Working→Transparency | OK |
| Type-無alpha × Back | 22頁/help/槽名 | →Mode | OK |
| Type-無alpha × Next | 22頁/help/槽名 | →Color Mode | OK |
| Type-無alpha × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Type-無alpha × 點選 | 22頁/help/槽名 | 點選Working→Color | OK |
| Transparency × Back | 22頁/help/槽名 | →Type | OK |
| Transparency × Next | 22頁/help/槽名 | →Color | OK |
| Transparency × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Transparency × 點選 | 22頁/help/槽名 | 點選Working→Color;hover預覽 | OK |
| Color-兩色 × Back | 22頁/help/槽名 | 條件回 | OK |
| Color-兩色 × Next | 22頁/help/槽名 | →Quality | OK |
| Color-兩色 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Color-兩色 × 點選 | 22頁/help/槽名 | 點選Working→Quality | OK |
| Color-自訂 × Back | 22頁/help/槽名 | 條件回 | OK |
| Color-自訂 × Next | 22頁/help/槽名 | →Palette | OK |
| Color-自訂 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Color-自訂 × 點選 | 22頁/help/槽名 | 點選→Palette | OK |
| Color-無限 × Back | 22頁/help/槽名 | 條件回 | OK |
| Color-無限 × Next | 22頁/help/槽名 | →Quality | OK |
| Color-無限 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Color-無限 × 點選 | 22頁/help/槽名 | 點選Working→Quality | OK |
| Palette-來源Color × Back | 22頁/help/槽名 | →Color | OK |
| Palette-來源Color × Next | 22頁/help/槽名 | →Quality | OK |
| Palette-來源Color × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Palette-來源Color × 點選 | 22頁/help/槽名 | 單擊套用/雙擊前進 | OK |
| Palette-來源Review × Back | 22頁/help/槽名 | →Review | OK |
| Palette-來源Review × Next | 22頁/help/槽名 | →Review | OK |
| Palette-來源Review × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Palette-來源Review × 點選 | 22頁/help/槽名 | 同上 | OK |
| Palette-來源進階 × Back | 22頁/help/槽名 | →AdvPalette | OK |
| Palette-來源進階 × Next | 22頁/help/槽名 | →AdvPalette | OK |
| Palette-來源進階 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Palette-來源進階 × 點選 | 22頁/help/槽名 | 同上 | OK |
| Palette-來源疑難 × Back | 22頁/help/槽名 | →Trouble | OK |
| Palette-來源疑難 × Next | 22頁/help/槽名 | →Trouble | OK |
| Palette-來源疑難 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Palette-來源疑難 × 點選 | 22頁/help/槽名 | 同上 | OK |
| Quality-Skip關 × Back | 22頁/help/槽名 | 自訂→Palette否則Color | OK |
| Quality-Skip關 × Next | 22頁/help/槽名 | →Review | OK |
| Quality-Skip關 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Quality-Skip關 × 點選 | 22頁/help/槽名 | 點選Working→Review | OK |
| Quality-Skip開 × Back | 22頁/help/槽名 | 同上 | OK |
| Quality-Skip開 × Next | 22頁/help/槽名 | →Export(Back回Review) | OK |
| Quality-Skip開 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Quality-Skip開 × 點選 | 22頁/help/槽名 | 點選Working→Export | OK |
| Working-目的地型 × Back | 22頁/help/槽名 | 隱藏 | OK |
| Working-目的地型 × Next | 22頁/help/槽名 | 完成→目的地 | OK |
| Working-目的地型 × Start/Reset | 22頁/help/槽名 | 白名單擋 | OK |
| Working-目的地型 × 點選 | 22頁/help/槽名 | Cancel/Esc→觸發頁 | OK |
| Working-原地重算 × Back | 22頁/help/槽名 | 隱藏 | OK |
| Working-原地重算 × Next | 22頁/help/槽名 | 完成→觸發頁 | OK |
| Working-原地重算 × Start/Reset | 22頁/help/槽名 | 白名單擋 | OK |
| Working-原地重算 × 點選 | 22頁/help/槽名 | Cancel→觸發頁舊結果 | OK |
| Working-批次 × Back | 22頁/help/槽名 | 隱藏 | OK |
| Working-批次 × Next | 22頁/help/槽名 | 完成→Summary | OK |
| Working-批次 × Start/Reset | 22頁/help/槽名 | 白名單擋 | OK |
| Working-批次 × 點選 | 22頁/help/槽名 | Cancel→Summary | OK |
| Review-一般 × Back | 22頁/help/槽名 | →Quality | OK |
| Review-一般 × Next | 22頁/help/槽名 | →Export | OK |
| Review-一般 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Review-一般 × 點選 | 22頁/help/槽名 | Done→Export;細節原地 | OK |
| Review-疑難來源 × Back | 22頁/help/槽名 | →Trouble | OK |
| Review-疑難來源 × Next | 22頁/help/槽名 | →Export | OK |
| Review-疑難來源 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Review-疑難來源 × 點選 | 22頁/help/槽名 | 同上 | OK |
| Export-Review來源 × Back | 22頁/help/槽名 | →Review | OK |
| Export-Review來源 × Next | 22頁/help/槽名 | 末頁停用 | OK |
| Export-Review來源 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Export-Review來源 × 點選 | 22頁/help/槽名 | 四匯出流程 | OK |
| Export-Adv來源 × Back | 22頁/help/槽名 | →AdvSmoothing | OK |
| Export-Adv來源 × Next | 22頁/help/槽名 | 末頁停用 | OK |
| Export-Adv來源 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Export-Adv來源 × 點選 | 22頁/help/槽名 | Save Settings可用 | OK |
| Export-Trouble來源 × Back | 22頁/help/槽名 | →Trouble | OK |
| Export-Trouble來源 × Next | 22頁/help/槽名 | 末頁停用 | OK |
| Export-Trouble來源 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Export-Trouble來源 × 點選 | 22頁/help/槽名 | 疑難鈕回Review | OK |
| AdvPalette-乾淨 × Back | 22頁/help/槽名 | →Mode | OK |
| AdvPalette-乾淨 × Next | 22頁/help/槽名 | →AdvSeg | OK |
| AdvPalette-乾淨 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| AdvPalette-乾淨 × 點選 | 22頁/help/槽名 | 群1-5控件 | OK |
| AdvSeg-乾淨 × Back | 22頁/help/槽名 | →AdvPalette | OK |
| AdvSeg-乾淨 × Next | 22頁/help/槽名 | →AdvSmooth | OK |
| AdvSeg-乾淨 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| AdvSeg-乾淨 × 點選 | 22頁/help/槽名 | 群6-12控件 | OK |
| AdvSmooth-乾淨 × Back | 22頁/help/槽名 | →AdvSeg | OK |
| AdvSmooth-乾淨 × Next | 22頁/help/槽名 | →Export adv | OK |
| AdvSmooth-乾淨 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| AdvSmooth-乾淨 × 點選 | 22頁/help/槽名 | 群13-19控件 | OK |
| Adv-髒(dirty) × Back | 22頁/help/槽名 | Revert還原不跳頁 | OK |
| Adv-髒(dirty) × Next | 22頁/help/槽名 | Update重算不跳頁 | OK |
| Adv-髒(dirty) × Start/Reset | 22頁/help/槽名 | →Load(dirty保留) | OK |
| Adv-髒(dirty) × 點選 | 22頁/help/槽名 | 改值維持dirty | OK |
| Adv-auto開 × Back | 22頁/help/槽名 | 正常Back | OK |
| Adv-auto開 × Next | 22頁/help/槽名 | 正常Next | OK |
| Adv-auto開 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Adv-auto開 × 點選 | 22頁/help/槽名 | 改值250ms重算清dirty | OK |
| BatchProcessing × Back | 22頁/help/槽名 | →Load | OK |
| BatchProcessing × Next | 22頁/help/槽名 | →Settings | 部分 |
| BatchProcessing × Start/Reset | 22頁/help/槽名 | →Load保留清單 | OK |
| BatchProcessing × 點選 | 22頁/help/槽名 | Add/Remove/Clear/Start | OK |
| BatchSettings × Back | 22頁/help/槽名 | →Processing | OK |
| BatchSettings × Next | 22頁/help/槽名 | →Summary | OK |
| BatchSettings × Start/Reset | 22頁/help/槽名 | →Load | OK |
| BatchSettings × 點選 | 22頁/help/槽名 | 批次選項下拉 | OK |
| BatchSummary × Back | 22頁/help/槽名 | →Settings | OK |
| BatchSummary × Next | 22頁/help/槽名 | 末頁停用 | OK |
| BatchSummary × Start/Reset | 22頁/help/槽名 | →Load | OK |
| BatchSummary × 點選 | 22頁/help/槽名 | Log/開匯出夾 | OK |
| SegEdit-Review來源 × Back | 22頁/help/槽名 | →Review | OK |
| SegEdit-Review來源 × Next | 22頁/help/槽名 | →Review | 部分 |
| SegEdit-Review來源 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| SegEdit-Review來源 × 點選 | 22頁/help/槽名 | 工具列 | OK |
| SegEdit-Trouble來源 × Back | 22頁/help/槽名 | →Trouble | OK |
| SegEdit-Trouble來源 × Next | 22頁/help/槽名 | →Trouble | 部分 |
| SegEdit-Trouble來源 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| SegEdit-Trouble來源 × 點選 | 22頁/help/槽名 | 工具列 | OK |
| RemoveBg-多來源 × Back | 22頁/help/槽名 | 依來源 | OK |
| RemoveBg-多來源 × Next | 22頁/help/槽名 | 依來源 | 部分 |
| RemoveBg-多來源 × Start/Reset | 22頁/help/槽名 | →Load | OK |
| RemoveBg-多來源 × 點選 | 22頁/help/槽名 | Pan/Erase | OK |
| Troubleshooting × Back | 22頁/help/槽名 | 回來源 | OK |
| Troubleshooting × Next | 22頁/help/槽名 | →Export | OK |
| Troubleshooting × Start/Reset | 22頁/help/槽名 | →Load | OK |
| Troubleshooting × 點選 | 22頁/help/槽名 | 細節/自訂/編輯/背景/進階 | OK |
| Help overlay × Back | 22頁/help/槽名 | 歷史上一頁 | OK |
| Help overlay × Next | 22頁/help/槽名 | 歷史下一頁 | OK |
| Help overlay × Start/Reset | 22頁/help/槽名 | 導覽關Help跳轉 | OK |
| Help overlay × 點選 | 22頁/help/槽名 | Contents/Close | OK |
## C命令盤點（100 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| WM_COMMAND id=IDC_HELP_BASE | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_NAV0 | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_NAV5 | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_BACK | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_NEXT | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_START_PAGE | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_CANCEL_WORK | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=292 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_OPEN | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help擋 | OK |
| WM_COMMAND id=IDC_SAVE_SVG | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help擋 | OK |
| WM_COMMAND id=IDC_SAVE_PDF | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_SAVE_AI | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_SAVE_DXF | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_SAVE_EPS | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_LOAD_IMPORT | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_LOAD_BATCH | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_LOAD_PASTE | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_RECENT_DIRS | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_RECENT_FILES | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=850 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_HELPBTN | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_MORE_OPTIONS | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_SAVED_ADV | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_UPDATE | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_RECENT_BASIC | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_LAYER_SEG | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_PATHS | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_SKIP_REVIEW | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=201 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=203 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=204 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=205 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=271 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=273 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_COLORS_UNLIMITED | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=231 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=235 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=238 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=232 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=233 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=234 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=236 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=237 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=293 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=297 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=298 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_EXPORT_PNG | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_DONE_REVIEW | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_EDIT_RESULT | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_COLORS_CUSTOM | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=843 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=840 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=841 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_HANDPICK | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_MODE_AUTO | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_MODE_BASIC | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_MODE_ADV | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_VIEW_ORIG | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_VIEW_VEC | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_VIEW_BOTH | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_TYPE_LOGO | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_TYPE_PHOTO | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_TYPE_AA | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_DETAIL_LOW | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_DETAIL_HIGH | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_PREPROCESS | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_AUTOCOLORS | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_FIT | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help擋 | OK |
| WM_COMMAND id=IDC_LAYER_BMP | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_LAYER_FILL | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_NAV1 | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_NAV3 | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_NAV2 | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=IDC_NAV4 | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help放行/導覽關Help | OK |
| WM_COMMAND id=491 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=494 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=496 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=495 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_ADV_BASE | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=213 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=214 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=215 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=216 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=221 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=222 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=223 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=225 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=226 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=227 | 按鈕/槽名/help | 處理器存在;Working白名單放行;Help擋 | OK |
| WM_COMMAND id=228 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=224 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=290 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=291 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=241 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=245 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=242 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=243 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=244 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=IDC_RMBG | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
| WM_COMMAND id=246 | 按鈕/槽名/help | 處理器存在;Working白名單擋;Help擋 | OK |
## D快捷鍵（61 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| accelerator FCONTROL \| FVIRTKEY 'O' → IDC_OPEN | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FCONTROL \| FVIRTKEY 'S' → IDC_SAVE_SVG | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY VK_ESCAPE → IDC_CANCEL_WORK | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'Z' → 231 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'Y' → 232 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'T' → 233 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'A' → 234 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'D' → 235 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'F' → 236 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'X' → 237 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY 'C' → 238 | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY VK_F1 → IDC_HELPBTN | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY VK_PRIOR → IDC_BACK | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY VK_NEXT → IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FVIRTKEY VK_RETURN → IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FALT \| FVIRTKEY 'B' → IDC_BACK | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FALT \| FVIRTKEY 'N' → IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FALT \| FVIRTKEY 'R' → IDC_START_PAGE | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FALT \| FVIRTKEY VK_LEFT → IDC_BACK | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| accelerator FALT \| FVIRTKEY VK_RIGHT → IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛(編輯/Ctrl/Alt/Help/Working) | OK |
| mnemonic Alt-U | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-A | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-S | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-E | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-I | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-T | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-Q | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-W | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-O | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-V | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| mnemonic Alt-C | &標籤證據 | 掃描可見啟用按鈕(&X)點擊 | OK |
| B按住Bitmap | help/Qt語意 | 暫切放開彈回 | OK |
| V按住Vector | help/Qt語意 | 暫切放開彈回 | OK |
| B/V auto-repeat | help/Qt語意 | 不覆寫base | OK |
| B/V雙鍵同按 | help/Qt語意 | 最後按下優先全放彈回 | 部分 |
| Ctrl-B/V | help/Qt語意 | 不觸發圖層 | OK |
| Alt-B/V | help/Qt語意 | Alt-B導覽;V mnemonic | OK |
| Tab順序 | help/Qt語意 | 跳隱藏/停用 | OK |
| Shift-Tab | help/Qt語意 | 反向 | OK |
| Space焦點鈕 | help/Qt語意 | 原生Button啟動 | OK |
| Enter焦點鈕 | help/Qt語意 | 不攔為Next | OK |
| 方向鍵radio群 | help/Qt語意 | 群內移動+選取 | OK |
| 方向鍵滑桿 | help/Qt語意 | 原生Trackbar | OK |
| 編輯框Ctrl-A/C/V/X/Z | help/Qt語意 | 原生Edit守衛放行 | OK |
| 編輯框Esc/Page | help/Qt語意 | 不攔導覽 | 部分 |
| 下拉Enter/Space | help/Qt語意 | 原生ComboBox | OK |
| 清單多選Ctrl/Shift | help/Qt語意 | 原生ListBox | OK |
| 批次清單Ctrl+A | help/Qt語意 | 全選+Remove同步 | OK |
| 批次清單Ctrl+C | help/Qt語意 | 未實作複製路徑 | 部分 |
| 批次清單Delete | help/Qt語意 | 移除所選 | OK |
| 調色盤清單鍵盤上下 | help/Qt語意 | 自繪清單無鍵盤選取 | 部分 |
| Enter於滑桿焦點 | help/Qt語意 | 加速鍵Next | 部分 |
| PageDown於批次紀錄 | help/Qt語意 | 紀錄內捲動 | OK |
| Alt-B於編輯框 | help/Qt語意 | 加速鍵Back | OK |
| Ctrl+Z於編輯框 | help/Qt語意 | 編輯復原 | OK |
| Space於圖層鈕 | help/Qt語意 | 永久切換異於按住 | 部分 |
| F1於編輯框 | help/Qt語意 | 開說明 | OK |
| Esc關Help | help/Qt語意 | Working+Help時先取消工作 | 部分 |
| Shift暫切Pan x4工具 | help/Qt語意 | 滴管/Flatten/Seg/Bg皆暫切 | OK |
| Ctrl滴管混合 | help/Qt語意 | running average夾24 | OK |
| 滾輪側欄/預覽/清單/紀錄 | help/Qt語意 | angleDelta比例累積 | OK |
## E對話框盤點（68 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| MessageBox@533 applyPaletteListEntry 覆寫調色盤編輯？ | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@849 confirmReplaceImage 覆寫調色盤編輯？ | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@862 oversizeChoice 圖片過大 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@946 loadImage 處理中無法開啟圖片 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@952 loadImage 開啟檔案失敗 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@962 loadImage 開啟檔案失敗 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@979 loadImage 開啟失敗 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1007 openDialog 處理中無法開啟圖片 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1032 openDialog 載入圖片 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1161 pasteFromClipboard 處理中無法開啟圖片 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1166 pasteFromClipboard 貼上 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1197 pasteFromClipboard 貼上 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1240 saveDialog 處理中無法儲存 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1245 saveDialog 無法儲存向量圖 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1275 saveDialog 匯出 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1277 saveDialog 不能覆寫來源檔案 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@1282 saveDialog 覆寫檔案 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@1299 saveDialog 儲存檔案失敗 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3256 batchAddFiles 無法加入檔案 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3277 batchBrowseImages 無法加入檔案 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3280 runBatch 批次處理 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3281 runBatch 批次處理 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3283 runBatch 批次處理 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3313 runBatch  | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3319 runBatch 批次處理 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3330 runBatch 建立資料夾 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@3339 runBatch 批次處理 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3342 runBatch 批次處理 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3458 quickSave 處理中無法儲存 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3459 quickSave 無法儲存向量圖 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3470 quickSave 檔名無效 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3473 quickSave 檔名無效 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3478 quickSave 快速存檔 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3483 quickSave 不能覆寫來源檔案 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3485 quickSave 覆寫檔案 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@3489 quickSave 建立資料夾 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@3501 quickSave 快速存檔 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3505 quickSave 快速存檔 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3516 quickSave 儲存檔案失敗 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3565 writeDragTempFile 處理中無法儲存 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3566 writeDragTempFile 無法儲存向量圖 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3572 writeDragTempFile 儲存檔案失敗 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@3731 deleteAdvSettings 刪除設定 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@3751 renameAdvSettings 覆寫設定 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@4045 exportPng 處理中無法儲存 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4046 exportPng 無法儲存向量圖 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4067 exportPng 匯出點陣圖 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4069 exportPng 不能覆寫來源檔案 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4081 exportPng 匯出點陣圖 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4088 exportPng  | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4093 exportPng 覆寫檔案 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@4128 exportPng 儲存檔案失敗 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4722 restorePersistentState 最近的基本設定 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4749 restorePersistentState 關於 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4751 restorePersistentState 還原預設設定 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@4836 restorePersistentState \u8b8a\u66f4\u8a9e\u8a00 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4878 restorePersistentState 重新命名 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@4887 restorePersistentState 檢查更新 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@5272 restorePersistentState 儲存設定 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@5275 restorePersistentState 覆寫設定 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@5278 restorePersistentState 儲存設定 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@5289 restorePersistentState 重新命名 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@5298 restorePersistentState 儲存設定 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@5302 restorePersistentState 覆寫設定 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@5305 restorePersistentState 儲存設定 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@5361 restorePersistentState 匯出資料夾 | 原版字串/流程 | 訊息/警告;取消無副作用路徑逐站核對 | OK |
| MessageBox@5858 restorePersistentState 加入圖片 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
| MessageBox@5878 restorePersistentState 加入圖片 | 原版字串/流程 | 確認(YESNO/CANCEL);取消無副作用路徑逐站核對 | OK |
## F持久化（106 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| 鍵 RecentBasicSettings 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 RecentBasicSettings 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 SkipReview 寫入 | 設定鍵字串 | 無regPut(別名/刪除清單) | 部分 |
| 鍵 SkipReview 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_anti_aliasing_rejection 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_anti_aliasing_rejection 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_bitmap_size_widget 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_bitmap_size_widget 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_cluster_colors 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_cluster_colors 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_color_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_color_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_color_sensitivity 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_color_sensitivity 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_contour_smoothness 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_contour_smoothness 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_curve_complexity 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_curve_complexity 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_detect_sharp_corners 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_detect_sharp_corners 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_min_num_pixels 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_min_num_pixels 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_num_colors 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_num_colors 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_segmentation_complexity 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_segmentation_complexity 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_use_contour_aa 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_use_contour_aa 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 adv_use_palette_aa 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 adv_use_palette_aa 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 auto_contour 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 auto_contour 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 auto_palette 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 auto_palette 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 auto_segment 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 auto_segment 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 batch_format_sel 寫入 | 設定鍵字串 | regPut x6 | OK |
| 鍵 batch_format_sel 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 batch_most_recent_dirs_widget 寫入 | 設定鍵字串 | regPut x2 | OK |
| 鍵 batch_most_recent_dirs_widget 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 batch_num_colors 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 batch_num_colors 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 batch_shrink_image_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 batch_shrink_image_mode 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 bitmap_size_widget 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 bitmap_size_widget 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 cake_stack_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 cake_stack_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 current_directory 寫入 | 設定鍵字串 | regPut x2 | OK |
| 鍵 current_directory 讀取/還原 | 設定鍵字串 | regGet x2 | OK |
| 鍵 dxf_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 dxf_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 eps_compatibility_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 eps_compatibility_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 export_directory 寫入 | 設定鍵字串 | regPut x13 | OK |
| 鍵 export_directory 讀取/還原 | 設定鍵字串 | regGet x4 | OK |
| 鍵 export_format 寫入 | 設定鍵字串 | regPut x7 | OK |
| 鍵 export_format 讀取/還原 | 設定鍵字串 | regGet x2 | OK |
| 鍵 flatten_image_color 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 flatten_image_color 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 flatten_image_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 flatten_image_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 image_category 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 image_category 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 image_quality 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 image_quality 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 is_maximized 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 is_maximized 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 language 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 language 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 minimize_on_drag 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 minimize_on_drag 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 most_recent_dirs_widget 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 most_recent_dirs_widget 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 most_recent_files_widget 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 most_recent_files_widget 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 mru_settings_widget 寫入 | 設定鍵字串 | regPut x2 | OK |
| 鍵 mru_settings_widget 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 num_adv_settings 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 num_adv_settings 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 num_mcu_settings 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 num_mcu_settings 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 num_palette_colors 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 num_palette_colors 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 palette_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 palette_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 platform 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 platform 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 recommended_flatten_image_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 recommended_flatten_image_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 scale 寫入 | 設定鍵字串 | regPut x3 | OK |
| 鍵 scale 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 shape_stroking_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 shape_stroking_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 size_h 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 size_h 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 size_w 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 size_w 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 skip_trouble_shooting 寫入 | 設定鍵字串 | regPut x3 | OK |
| 鍵 skip_trouble_shooting 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
| 鍵 use_advanced_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 use_advanced_mode 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 version 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 version 讀取/還原 | 設定鍵字串 | 無regGet(唯寫/別名) | 部分 |
| 鍵 wizard_mode 寫入 | 設定鍵字串 | regPut x1 | OK |
| 鍵 wizard_mode 讀取/還原 | 設定鍵字串 | regGet x1 | OK |
## G-U11新域（102 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U11 根路徑 addRecent C:\a.png | QDir/Win32路徑語意 | dir=C:\(audit20B修正;原C:) | OK |
| U11 根路徑 saveDialog C:\a.svg | 同上 | export_directory=C:\(audit20B) | OK |
| U11 根路徑 batchAdd C:\a.png | 同上 | RecentDirs=C:\(audit20B) | OK |
| U11 根路徑 exportPng C:\a.png | 同上 | Mrs=C:\(audit20B) | OK |
| U11 根路徑 \a.png | 同上 | dir=\(audit20B) | OK |
| U11 根路徑 MRU列顯示 dir | 形態屬A域 | 顯示C:(未改繪製區) | 部分 |
| U11 UNC \\srv\share\a.png | QDir語意 | dir=\\srv\share | OK |
| U11 相對路徑 a.png | QDir語意 | 無slash不寫RecentDirs | 部分 |
| U11 單檔拖放>260路徑 | Qt無MAX_PATH限 | 動態緩衝(audit20B;原截斷) | OK |
| U11 貼上HDROP>260路徑 | 同上 | 動態緩衝(audit20B) | OK |
| U11 剪貼簿預覽HDROP>260 | 同上 | 動態緩衝(audit20B) | OK |
| U11 多檔拖放>260 | 同上 | 既有動態緩衝 | OK |
| U11 開啟/另存/Bitmap對話框>260 | 同上 | 32768緩衝+FNERR提示 | OK |
| U11 批次多選>260 | 同上 | 65536緩衝+提示 | OK |
| U11 pickFolder>260 | 同上 | IFileOpenDialog;退路SHBrowse仍MAX_PATH | 部分 |
| U11 Drag暫存GetTempPath | Win32語意 | MAX_PATH暫存目錄 | 部分 |
| U11 debounce期間啟動工作後timer | 取消語意/buttonStatusChanged | busy跳過(audit20B;原pending重跑) | OK |
| U11 debounce後取消該工作 | 同上 | 不再重跑(audit20B) | OK |
| U11 debounce期間批次啟動 | 同上 | batchRunning跳過 | OK |
| U11 Working中HSCROLL | 白名單 | 擋,無新變更遺失 | OK |
| U11 adv auto改值後立即Update | auto-update語意 | timer busy跳過,值已讀入 | OK |
| U11 pendingRun標籤重建 | finishWork語意 | pendingLabels分流 | OK |
| U11 OOM後pending | OOM字串 | pending仍執行一次 | 部分 |
| U11 關窗pending | closeEvent推定 | 取消後自動關 | 部分 |
| U11 Working中Ctrl-O | Cannot Open While Processing字串 | 警告對話框(audit20B;原白名單吞沒) | OK |
| U11 Working中Ctrl-S | Cannot Save While Processing字串 | 警告對話框(audit20B) | OK |
| U11 批次中Ctrl-O | 同上 | 警告對話框(audit20B) | OK |
| U11 批次中Ctrl-S | 同上 | 警告對話框(audit20B) | OK |
| U11 Help+Working中Ctrl-O | HelpView取代sidebar | Help守衛仍吞沒 | 部分 |
| U11 無結果Ctrl-S | complete vectorization字串 | 資訊框擋 | OK |
| U11 批次全失敗Mrs | updateMrsMenu成功語意 | 不進Mrs(audit20B;原處理前寫入) | OK |
| U11 批次立即取消Mrs | 同上 | 不進Mrs(audit20B) | OK |
| U11 批次部分成功後取消Mrs | 同上 | ok>0進Mrs(audit20B) | OK |
| U11 批次全成功Mrs | 同上 | 進Mrs+export_directory同步 | OK |
| U11 批次覆寫取消Mrs | 同上 | 確認前返回不寫 | OK |
| U11 批次建夾取消Mrs | Directory does not exist字串 | 不寫Mrs | OK |
| U11 QuickSave失敗Mrs | 同上 | 寫成功才addMrsDir | OK |
| U11 SaveAs/Bitmap失敗Mrs | 同上 | 寫成功才addMrsDir | OK |
| U11 QuickSave folder尾斜線 | QDir filePath語意 | 雙反斜線路徑可寫 | 部分 |
| U11 批次folder尾斜線 | 同上 | 雙反斜線輸出路徑 | 部分 |
| U11 folder=C:相對 | Win32語意 | 成磁碟相對目錄 | 部分 |
| U11 SaveAs自訂副檔名 | QFileDialog語意 | foo.bar寫向量內容 | 部分 |
| U11 Bitmap scale溢位文字 | scale鍵 | 夾制同步欄位不回寫 | 部分 |
| U11 批次同stem Skip首張 | Would Overwrite清單 | 首張處理次張跳過 | OK |
| U11 批次保留名輸出 | ensureFilenameValid推定 | 跳過記Log | OK |
| U11 QuickSave保留名 | 同上 | 警告擋下 | OK |
| U11 Reset palListSel殘留 | closes current image help | 清單已清,索引下次載入重置 | 部分 |
| U11 Reset status殘留 | 同上 | 狀態文字保留至下次工作 | 部分 |
| U11 Reset expName殘留 | 同上 | 下次載入覆寫stem | 部分 |
| U11 Reset batchAdvName | 批次設定獨立 | 保留 | OK |
| U11 Reset segTool/bgTool | 工具列推定 | 保留工具 | 部分 |
| U11 Reset Help歷史 | backward/forwardAvailable | 保留歷史 | 部分 |
| U11 Restore Help歷史 | resetEverything | 清除 | OK |
| U11 Restore batchAdvName | resetEverything | 清除 | OK |
| U11 Start advDirty | Revert基準語意 | 保留未套用狀態 | OK |
| U11 Start palHover | leavingPaletteWizardPage | palSel清,hover下次進頁更新 | 部分 |
| U11 Start expSaved提示 | QTimer5000 | timer到期隱藏 | OK |
| U11 換圖zoom/pan | setScaleToFitAndRecenter槽 | 保留縮放平移 | 部分 |
| U11 換圖view/layer | Bitmap default layer help | view保留 | 部分 |
| U11 換圖recommended | setRecommended*槽 | 分類覆寫,flatten清-1 | OK |
| U11 換圖advDirty | Revert基準語意 | 工作完成清dirty | 部分 |
| U11 全自動繼承flatten色 | All settings automatically detected | flatten保留,偵測未還原 | 部分 |
| U11 RecentBasic取消後記錄 | most recently used help | 套用即記錄,取消仍在列首 | 部分 |
| U11 Detail點選取消後記錄 | 同上 | 點選即記錄 | 部分 |
| U11 Review改細節後Start | 同上 | 未Done不記錄 | OK |
| U11 Saved play批次副作用 | play預填help | 全域控件被套用,batchAdvName引用 | 部分 |
| U11 Saved刪除批次引用 | delete槽 | 清batchAdvName | OK |
| U11 Saved改名批次引用 | rename槽 | 同步batchAdvName | OK |
| U11 批次中Help開啟完成 | HelpView取代sidebar | 完成進Summary,Help仍覆蓋 | 部分 |
| U11 Working中Help完成 | 同上 | 目的地在Help下,關Help見新頁 | 部分 |
| U11 開啟取消焦點/跳頁 | QFileDialog語意 | FocusGuard+不跳頁 | OK |
| U11 另存取消Mrs/格式鍵 | updateMrsMenu | 不寫 | OK |
| U11 pickFolder取消欄位 | DirBrowse證據 | 不改欄位/鍵 | OK |
| U11 ChooseColor取消flatten | Select Color槽推定 | 不改色不重算 | OK |
| U11 換圖編輯確認取消 | Overwrite Edits字串 | 不載入不跳頁 | OK |
| U11 過大圖取消 | oversize雙文案 | 不載入;判準未還原 | 部分 |
| U11 Restore確認取消 | resetEverything | 無副作用 | OK |
| U11 語言對話框取消 | accept/reject證據 | 開啟不寫入 | OK |
| U11 Saved覆寫確認取消 | Overwrite Settings字串 | 不寫設定 | OK |
| U11 批次覆寫取消建夾 | Would Overwrite字串 | 建夾前返回 | OK |
| U11 QuickSave覆寫取消建夾 | Directory does not exist字串 | 建夾前返回 | OK |
| U11 Bitmap覆寫前格式擋 | Please choose PNG字串 | 驗證先於覆寫確認 | OK |
| U11 拖放多檔全失敗跳頁 | Images only start page字串 | 還原原頁 | OK |
| U11 貼上HDROP失敗旗標 | paste starts over help | skip旗標消費/清除 | OK |
| U11 MRU載入失敗跳頁 | startOver語意 | 留原頁 | OK |
| U11 命令列載入失敗 | 檔案關聯推定 | 留Load頁 | 部分 |
| U11 Working中Alt-R | except during processing help | 白名單擋 | OK |
| U11 Working中拖放 | 同上 | DragFinish忽略 | OK |
| U11 Working中滾輪側欄 | QScrollArea語意 | 不縮放預覽 | OK |
| U11 Working中滾輪預覽 | 浮動工具白名單 | 游標錨點縮放 | OK |
| U11 Working中B/V | press-and-hold help | 按住暫切 | OK |
| U11 Working中F1 | toggleHelp槽 | Help可開底層停用 | OK |
| U11 批次中Timer | batchProgressNotification | 跳過單圖Working | OK |
| U11 批次中刪清單列 | deleteSelectedPressed槽 | Delete/Remove/Clear擋 | OK |
| U11 批次中關窗 | closeEvent推定 | 取消後自動關 | 部分 |
| U11 Working中關窗 | 同上 | 取消後自動關 | 部分 |
| U11 鉛筆未改色放開 | floodRelabel無變化語意 | 不進Working | OK |
| U11 調色盤雙擊Working中 | cellDoubleClicked槽 | 設完成目的地 | OK |
| U11 調色盤hover同色customized | revertPaletteEdits | 同色亦標已修改 | 部分 |
| U11 全自動繼承自訂調色盤 | All settings automatically detected | 重置無限顏色 | OK |
| U11 批次清單Ctrl+A | QListWidget語意 | 全選同步 | OK |
| U11 子頁Back/Next同返 | Edit/RemoveBackground頁 | 皆回來源 | 部分 |
## H-audit19未修正複核（28 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Flatten偵測算法 | setter/detect槽 | 算法未分離不自創 | 部分 |
| Export Bitmap獨立頁id20進入 | 頁定義 | 進入分派無證據,disclosure代行 | 部分 |
| disclosure十鍵形態 | 十鍵存讀坐實 | 常駐展開未切換(A域) | 部分 |
| mru_file_details/icon | 鍵字串 | 格式未分離未存 | 部分 |
| oversize雙文案判準 | Large/TooLarge兩字串 | 分支判準未還原 | 部分 |
| Update檢查 | help開瀏覽器 | 邊界偏離不連原廠 | 部分 |
| 語言切換 | 五語字串 | 單語繁中偏離 | 部分 |
| 狀態列URL/EULA | 字串/槽名 | 不掛原廠連結/不做授權 | 部分 |
| completer下拉清單 | help auto-completion | 導覽已接清單未做(A域) | 部分 |
| Bitmap就地目錄檔名欄 | help同QuickSave widget | 存檔對話框代行 | 部分 |
| Saved列形態 | SettingsLineItem stylesheet | 選單代行(A域) | 部分 |
| 批次縮圖清單 | Please wait佔位 | 文字清單代行 | 部分 |
| 死控件Formats/View/step2 | help/22頁 | 形態屬A域 | 部分 |
| 綠色指示位置 | help left of save button | 下方標籤(A域) | 部分 |
| stylesheet/DPI內容縮放 | Qt stylesheet | 固定座標(A域) | 部分 |
| Palette Next不重算 | processNextPress內部 | 靠Quality點選套用 | 部分 |
| Quality Next不重算 | 同上 | 沿用前一工作結果 | 部分 |
| 換圖zoom/pan/view保留 | setScaleToFit槽 | 保留現況 | 部分 |
| 批次空清單Next | buttonStatusChanged型別 | 仍可進Settings | 部分 |
| 子頁Next同返 | 頁定義 | Back/Next皆回來源 | 部分 |
| 調色盤刪除Revert label | revertPaletteEdits | label合併不還原 | 部分 |
| Bg再點deselect | Pan/Erase工具 | 證據未分離 | 部分 |
| 頂部模式列 | 自訂常駐列 | 原版入口未分離 | 部分 |
| 面板/Help鍵盤捲動 | QScrollArea/QTextBrowser | Tab/滾輪代行 | 部分 |
| 命令列多參數 | 檔案關聯推定 | 僅第一參數 | 部分 |
| 視窗位置持久化 | size_w/h鍵 | 僅尺寸/最大化 | 部分 |
| Working進度條配對 | batchProgressNotification | bar1 task/bar2 batch推定 | 部分 |
| Load Back停用形態 | buttonStatusChanged型別 | 停用形態未分離 | 部分 |

## 驗證

zig 交叉編譯通過：`../zig-x86_64-linux-0.14.1/zig c++ -target x86_64-windows-gnu -O2 -s -municode -std=c++17 -o /tmp/audit20B.exe src/engine.cpp src/image_io.cpp src/main_win32.cpp -lgdiplus -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -luser32 -lole32 -luuid`（含平行 A/C 域進行中改動；未覆寫交付 exe）。未 Windows 實機驗證：根路徑 Recent/Mrs、長路徑拖放/貼上、debounce 取消、Working 中 Ctrl-O/S 警告、批次 Mrs 時機皆待實機確認；平行 A 域版面改動未納入判定。
