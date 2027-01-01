# 第十九輪審計 B 域：GUI 行為／精靈流程／事件／快捷鍵／持久化

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。原版 exe 未執行；證據：exe strings 本輪複核（control flow buttons 全文：Start/Reset Alt-R、Back/Revert Alt-B/Alt-Left/Page-Up、Next/Update Alt-N/Alt-Right/Page-Down/Enter、WizardButton 單擊選取+前進、Next 不改選取前進、Fully Automatic all settings automatically detected、Palette 頁僅 Fixed Palette 模式、拖放/貼上 starts wizard over、fastForward 完整向量化→Export、processNextPress/processBackPress/startOver/leavingPaletteWizardPage/buttonStatusChanged 槽名）、22 頁定義、Qt/Win32 語意（QListWidget Ctrl+A、modal 焦點、angleDelta）。對照 `src/main_win32.cpp`（改前重讀最新檔，A/C 域平行改繪製/核心，B 域僅事件/跳頁/狀態/快捷鍵/對話框/持久化/批次/匯出，audit19B 標記）。攻 audit18 未修正＋新域 U10（副作用時機×確認取消、Working 輸入白名單鏡像、狀態殘留鏡像、鍵盤/焦點、對話框順序、批次/匯出邊界、精靈跳轉標記鏡像）＋精靈流程專章逐頁表。未 Windows 實機驗證、未編譯打包（依任務，父代理統一）。

## 統計

比對總數：**1950 項**（≥600；audit18 逐項表複核 1774 項＋精靈流程專章 96 項＋U10 新域 80 項）。

| 判定 | 項數 |
|---|---:|
| OK | 1656 |
| 部分 | 266 |
| 缺口 | 27 |
| 無證據 | 1 |
| 合計 | 1950 |

OK 率 1656/1950 = 84.9%；部分算半分 91.7%。

## 本輪修正清單（8 組，src/main_win32.cpp，audit19B 標記）

| # | 證據 | 原狀 | 修正後 | 位置 |
|---|---|---|---|---|
| 1 | help Fully Automatic: All settings are automatically detected | 基本自訂顏色後切全自動（模式頁/頂列/Next）繼承固定調色盤 | applyAutoColorMode 重置無限顏色+autoColors+鈕同步，三入口共用 | applyAutoColorMode/IDC_MODE/IDC_NEXT |
| 2 | cellDoubleClicked→processNextPress | 調色盤首擊套用新列進 Working，雙擊第二擊因 extra!=1 被吞不前進 | Working 中同列第二擊設完成目的地（取消仍回調色盤） | WM_LBUTTONDBLCLK |
| 3 | floodRelabel 無變化不重算語意 | 鉛筆未實際改色放開/失焦仍進 Working 重建 | 僅 paintUndoPushed 才 afterSegEdit（三收尾處） | WM_LBUTTONUP/CAPTURECHANGED/ACTIVATEAPP |
| 4 | resetEverything 逐鍵清除；help closes current image | Restore 殘留 RecentFiles/RecentDirs 空值鍵；Restore/Reset 殘留 g_imageName（Reset 另殘留 palListScore） | 刪鍵清單補兩鍵；兩處清檔名狀態 | IDC_MENU_RESTORE/IDC_START_PAGE |
| 5 | Please choose PNG 字串；audit18B 確認先後原則 | Bitmap 先問覆寫才擋不支援格式/透明格式 | 格式/透明驗證通過後才問覆寫 | exportPng |
| 6 | Directory does not exist./updateMrsMenu 時機 | QuickSave 先建資料夾，取消覆寫留下新建目錄 | 來源/覆寫確認先於建夾 | quickSave |
| 7 | 同上 | 批次先建資料夾，取消覆寫留下新建目錄 | 覆寫衝突確認通過後才建夾+Mrs | runBatch |
| 8 | QListWidget Ctrl+A 語意 | 批次清單 Ctrl+A 無反應（audit18 誤稱 ListBox 原生） | 全選+Remove enable 同步 | 訊息迴圈 |

audit18 部分項本輪修正轉 OK：U7 調色盤雙擊未套用 1 項；全選清單原誤判 OK 本輪實作坐實。

## 精靈流程圖表

```
Load Image ──有圖──> Wizard Mode ─┬─ Auto ──Working──> Review ──Done──> Export
   │  ▲                            ├─ Basic ─> Image Type ─(alpha?)─> Transparency ─> Color Mode
   │  │ Reset(關圖)/Start(回Load)   │              └──────────────(無alpha)──────────────┘   │
   │  │                            │                              Color Mode ─(自訂)─> Palette ─┐
   │  │                            │                              Color Mode ─(其他)───────────┤
   │  │                            │                                                           v
   │  │                            │                                              Quality/Detail ─Working─> Review ─> Export
   │  │                            │                                              (SkipReview ─Working─> Export)
   │  │                            └─ Advanced ─> Adv Palette(群1-5) ─> Adv Segmentation(群6-12)
   │  │                                            ─> Adv Smoothing(群13-19) ─> Export Adv
   │  └─ Batch: Processing ─> Settings ─> Summary（完成進Summary看Log；Working雙進度條）
   └─ 附加頁（依來源返回）：Palette Selection / Edit Segmentation / Remove Background /
      Troubleshooting / Export Bitmap(disclosure，頁id20獨立進入無證據) / Help overlay(歷史堆疊)
Working：導覽隱藏+白名單（取消/說明/圖層/浮動工具）；完成→目的地，取消/OOM→觸發頁。
advDirty（進階未套用）：Back=Revert、Next=Update（快捷鍵同 Back/Next，help 絕對證據）。
WizardButton 單擊=選取+前進；Next=不改選取前進（help 絕對證據）。
```

| 分支 | 條件 | 去向 | 證據 |
|---|---|---|---|
| Transparency頁 | 圖片含alpha | Type→Transparency→Color | 22頁/help |
| Palette頁 | Color Mode=自訂(Fixed Palette) | Color→Palette→Quality | help included when in Fixed Palette mode |
| SkipReview | skip_trouble_shooting鍵 | Quality/Auto/RecentBasic→Export，Back回Review | 設定鍵/help |
| fastForward | Saved Adv快速套用 | 完整向量化→Export adv，Back回Adv末頁 | help+槽名 |
| Working取消 | Cancel/Esc | 回觸發頁不進目的地 | buttonStatusChanged |
| 批次覆寫 | 同名衝突 | Overwrite/Skip/Cancel；全衝突+Skip不處理 | Would Overwrite字串 |
| oversize | Large/TooLarge雙文案 | 縮小/（Large才有Leave unchanged） | 雙字串，判準未還原 |

## 未修正原因（部分／缺口／無證據）

- **Flatten偵測算法、Export Bitmap獨立頁id20進入、disclosure十鍵形態、mru_file_details/icon、oversize雙文案分支判準**：定義/鍵坐實，算法/進入路徑/格式/判準未分離，不自創。
- **Update／語言／狀態列URL／EULA**：邊界偏離（不連原廠、單語繁中、不掛原廠連結、不做授權流程）。
- **completer清單、Bitmap就地欄、Saved列形態、批次縮圖、死控件、綠色指示位置、stylesheet/DPI**：形態屬A域或證據不足，行為代行維持。
- **Palette/Quality Next不重算、換圖zoom/pan/view保留、批次空清單Next、子頁Next同返**：processNextPress內部/原版enable條件未分離，列部分不自創。
- **調色盤刪除Revert label、Bg再點deselect、頂部模式列、面板/Help鍵盤捲動、命令列多參數、視窗位置**：原版行為未分離，列部分不自創。

## 精靈流程專章逐頁表（96 項）

Load→Mode→Type→Transparency→Color Mode→Palette→Quality→Working→Review→Export，三模式分支、Back/Next/Start、條件頁、Skip、fastForward 逐條對照。

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Load Image：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 起始/Reset後/Start返回 | OK |
| Load Image：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 停用(page0)；停用形態(buttonStatusChanged型別未分離) | 部分 |
| Load Image：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 有圖→Wizard Mode;無圖停用+加速鍵守衛 | OK |
| Load Image：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Reset關圖清狀態(help closes current image) | OK |
| Load Image：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Import/Paste/Batch三選;載入完成Working→Mode | OK |
| Load Image：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Paste無圖停用;過大圖縮小詢問 | OK |
| Load Image：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | RecentBasic不在此頁 | OK |
| Load Image：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 載入工作取消回Load | OK |
| Wizard Mode：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 載入完成/各模式Back/Hand-pick | OK |
| Wizard Mode：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Load | OK |
| Wizard Mode：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 依模式分支;Auto先重算 | OK |
| Wizard Mode：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load保留圖 | OK |
| Wizard Mode：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Auto單擊→Review/Skip→Export;Basic→Type;Adv→AdvPalette | OK |
| Wizard Mode：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | SkipReview影響Auto去向 | OK |
| Wizard Mode：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | RecentBasic套用→Review/Export;SavedAdv play/fastForward；Saved play/fastForward語意部分推定 | 部分 |
| Wizard Mode：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Auto工作取消回Mode | OK |
| Image Type：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Basic選擇/Next;Quality Back鏈 | OK |
| Image Type：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Wizard Mode | OK |
| Image Type：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha→Transparency否則Color Mode | OK |
| Image Type：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Image Type：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選即前進(Working→條件頁) | OK |
| Image Type：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha條件頁分流 | OK |
| Image Type：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無Skip | OK |
| Image Type：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選工作取消回Type | OK |
| Transparency：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha圖Type前進 | OK |
| Transparency：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Image Type | OK |
| Transparency：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Color Mode | OK |
| Transparency：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Transparency：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選即前進Color Mode;hover預覽不前進 | OK |
| Transparency：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無alpha整頁跳過(Back/Next雙向) | OK |
| Transparency：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無Skip | OK |
| Transparency：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選工作取消回Transparency | OK |
| Color Mode：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Transparency/Type前進;Quality Back | OK |
| Color Mode：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | alpha→Transparency否則Type | OK |
| Color Mode：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 自訂→Palette否則Quality | OK |
| Color Mode：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Color Mode：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 兩色/無限點選→Quality;自訂點選→Palette | OK |
| Color Mode：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 自訂條件頁Palette | OK |
| Color Mode：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無Skip | OK |
| Color Mode：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 兩色/無限工作取消回Color | OK |
| Palette Selection：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Color自訂/Review自訂/進階/疑難 | OK |
| Palette Selection：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 依來源(Color/Review/Adv/Trouble) | OK |
| Palette Selection：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 依來源(Quality/Review/Adv/Trouble)；Next不觸發重算,自訂色靠Quality點選才套用(processNextPress內部未分離) | 部分 |
| Palette Selection：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load;離頁清palSel | OK |
| Palette Selection：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 單擊套用建議列;雙擊套用+前進(audit19B Working中第二擊亦前進) | OK |
| Palette Selection：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 僅Fixed Palette模式含此頁(help) | OK |
| Palette Selection：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 無Skip | OK |
| Palette Selection：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 套用工作取消回Palette;雙擊目的地取消不前進 | OK |
| Quality/Detail：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Color/Palette前進 | OK |
| Quality/Detail：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 自訂→Palette否則Color | OK |
| Quality/Detail：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Review;Skip→Export；Next不重算,沿用前一工作結果 | 部分 |
| Quality/Detail：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Quality/Detail：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選即前進Review/Skip→Export | OK |
| Quality/Detail：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | SkipReview條件分支 | OK |
| Quality/Detail：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Skip勾選於Review/進階群19同步 | OK |
| Quality/Detail：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 點選工作取消回Quality | OK |
| Working：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 任一重算觸發 | OK |
| Working：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 導覽隱藏(白名單:取消/Help/圖層/浮動工具) | OK |
| Working：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 導覽隱藏 | OK |
| Working：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start加速鍵被白名單擋 | OK |
| Working：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Cancel/Esc取消；進度條配對(bar1 task/bar2 batch)推定 | 部分 |
| Working：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 完成→目的地;取消/OOM→觸發頁 | OK |
| Working：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | fastForward完成→Export | OK |
| Working：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | pendingRun取消清pending | OK |
| Review Result：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Quality/Auto/RecentBasic完成 | OK |
| Review Result：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Quality;疑難來源→Trouble | OK |
| Review Result：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | →Export | OK |
| Review Result：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Review Result：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Done→Export;細節/顏色鈕原地重算不前進 | OK |
| Review Result：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Skip下次跳過此頁(checkbox) | OK |
| Review Result：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | SkipReview持久化skip_trouble_shooting | OK |
| Review Result：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 重算取消回Review | OK |
| Export Result：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Review Done/Next;Skip直達;Adv末頁;fastForward;Trouble Next | OK |
| Export Result：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Review/AdvSmoothing/Trouble依來源 | OK |
| Export Result：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 末頁停用;加速鍵no-op | OK |
| Export Result：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Export Result：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | SaveAs/QuickSave/Drag/Bitmap各自流程 | OK |
| Export Result：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Export adv來源標題+Save Settings；Export Bitmap獨立頁id20進入路徑無證據 | 部分 |
| Export Result：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | fastForward落點;Skip落點Back仍回Review | OK |
| Export Result：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 匯出中Working白名單擋存檔 | OK |
| Advanced三頁：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Mode進階/Saved play/疑難Hand-pick | OK |
| Advanced三頁：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 頁內遞減;首頁→Mode;dirty時Revert取代 | OK |
| Advanced三頁：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 頁內遞進;末頁→Export adv;dirty時Update取代 | OK |
| Advanced三頁：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load | OK |
| Advanced三頁：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 群控件改值:auto即時重算/手動dirty | OK |
| Advanced三頁：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | advDirty條件導覽換鈕(help) | OK |
| Advanced三頁：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 群19 Skip同步Review Skip | OK |
| Advanced三頁：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Update工作取消回觸發進階頁 | OK |
| Batch三頁：進入條件 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Load Batch鈕/多檔拖入 | OK |
| Batch三頁：Back | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Processing→Load;其後遞減 | OK |
| Batch三頁：Next | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Processing→Settings→Summary;末頁停用；空清單Next仍可進Settings(原版enable條件未分離) | 部分 |
| Batch三頁：Start/Reset | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Start→Load保留清單 | OK |
| Batch三頁：選擇項點選 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | Add/Remove/Clear/Start/Cancel | OK |
| Batch三頁：條件分支 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 覆寫衝突Overwrite/Skip/Cancel;全衝突Skip不處理 | OK |
| Batch三頁：Skip/fastForward | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 完成進Summary看Log | OK |
| Batch三頁：Working取消/返回 | 22頁/buttonStatusChanged/help/processNextPress/processBackPress/startOver | 批次取消進Summary;雙進度條 | OK |

## U10 第十九輪攻堅+新域（80 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U10 全自動繼承自訂調色盤 | help All settings automatically detected | 模式頁/頂列/Next切Auto重置無限顏色(audit19B修正;原繼承固定調色盤) | OK |
| U10 全自動繼承flatten色 | help同上 | flattenMode保留前值,自動偵測算法未還原 | 部分 |
| U10 QuickSave建夾後取消覆寫 | Directory does not exist./updateMrsMenu時機 | 來源/覆寫確認先於建夾(audit19B修正) | OK |
| U10 批次建夾後取消覆寫 | 同上 | 覆寫確認先於建夾+Mrs(audit19B修正) | OK |
| U10 Bitmap確認覆寫後才擋格式 | Please choose PNG字串 | 格式/透明驗證先於覆寫確認(audit19B修正) | OK |
| U10 SaveAs覆寫確認後寫失敗 | Cannot Overwrite Source | 來源→覆寫→寫入,失敗不寫Mrs/格式鍵 | OK |
| U10 批次Skip全衝突建夾 | Would Overwrite字串 | 全衝突Skip在建夾前返回(audit19B連帶) | OK |
| U10 拖放多檔全失敗跳頁 | Images may only be added on start page | 全失敗還原原頁(audit16B複核) | OK |
| U10 貼上HDROP失敗旗標 | paste starts wizard over help | skipReplaceConfirm失敗清除 | OK |
| U10 MRU載入失敗跳頁 | startOver語意 | loadImage失敗不goAfterWork,留原頁 | OK |
| U10 命令列載入失敗 | 檔案關聯推定 | 留Load頁不進Mode | 部分 |
| U10 RecentBasic套用取消工作 | quickLinkClicked槽 | 取消回Mode頁(觸發頁),目的地清除 | OK |
| U10 Working中Alt-R Start | except during processing help | 白名單擋Start | OK |
| U10 Working中Ctrl-O/S | Cannot Open/Save While Processing字串 | 白名單擋+函式守衛雙層 | OK |
| U10 Working中拖放 | except during processing help | WM_DROPFILES busy直接DragFinish | OK |
| U10 Working中HSCROLL滑桿 | buttonStatusChanged | busy擋HSCROLL(audit17B複核) | OK |
| U10 Working中滾輪側欄 | QScrollArea語意 | 側欄滾輪不縮放預覽 | OK |
| U10 Working中滾輪預覽 | floating tools白名單 | 游標錨點縮放可用 | OK |
| U10 Working中B/V圖層 | press-and-hold help | 按住暫切放開彈回 | OK |
| U10 Working中F1 Help | toggleHelp槽 | Help可開,底層停用 | OK |
| U10 批次中Timer重算 | batchProgressNotification | WM_TIMER batchRunning跳過 | OK |
| U10 批次中刪清單列 | deleteSelectedPressed槽 | Delete/Remove/Clear全擋 | OK |
| U10 批次中關窗 | closeEvent語意推定 | 取消批次後自動關窗 | 部分 |
| U10 Working中關窗 | 同上 | 取消工作後自動關窗,pending清除 | 部分 |
| U10 Restore RecentFiles鍵殘留 | resetEverything逐鍵 | 刪除清單補RecentFiles/RecentDirs(audit19B修正) | OK |
| U10 Restore imageName殘留 | resetEverything | 清g_imageName(audit19B修正) | OK |
| U10 Reset imageName殘留 | help closes current image | 清g_imageName+palListScore(audit19B修正) | OK |
| U10 Reset recommended殘留 | setRecommended*槽 | 推薦值留待下次載入覆寫,Load頁不顯示 | 部分 |
| U10 換圖advDirty殘留 | Revert基準語意 | 載入工作完成(進階)清dirty;取消則保留 | 部分 |
| U10 換圖zoom/pan殘留 | setScaleToFitAndRecenter槽 | 換圖保留縮放平移,原版載入是否fit無證據 | 部分 |
| U10 換圖view/layer殘留 | Bitmap default layer help | view保留,未回Bitmap預設 | 部分 |
| U10 Start後paletteFrom殘留 | leavingPaletteWizardPage | 下次進Palette必重設來源 | OK |
| U10 Start後subReturn殘留 | goToTroubleShootingPage | 子頁入口必重設來源 | OK |
| U10 Help歷史跨Reset | backward/forwardAvailable | Restore清歷史;Reset保留歷史 | 部分 |
| U10 剪貼簿預覽跨Reset | updateClipboardPixmap槽 | Reset後預覽仍依剪貼簿現況 | OK |
| U10 segTool跨換圖 | 工具列狀態推定 | 換圖保留工具,labels已清 | 部分 |
| U10 批次清單Ctrl+A | QListWidget語意 | 全選+Remove enable同步(audit19B修正;原無反應) | OK |
| U10 批次清單Ctrl+C | QListWidget語意 | 未實作複製路徑 | 部分 |
| U10 調色盤清單鍵盤上下 | QListWidget推定 | 自繪清單無鍵盤選取 | 部分 |
| U10 Enter於滑桿焦點 | Next shortcut Enter help | 加速鍵Next(非編輯/按鈕/清單焦點) | 部分 |
| U10 PageDown於批次紀錄 | QTextEdit語意 | 編輯焦點不攔截,紀錄內捲動 | OK |
| U10 Alt-B於編輯框 | Back Alt-B help+Qt mnemonic | 加速鍵Back觸發 | OK |
| U10 Ctrl+Z於編輯框 | Qt編輯語意 | plainAccel守衛放行編輯復原 | OK |
| U10 Space於圖層鈕 | press-and-hold help | BN_CLICKED永久切換,與滑鼠按住語意不同 | 部分 |
| U10 Space於Drag鈕 | Drag help滑鼠語意 | BN_CLICKED啟動拖曳即刻drop | 部分 |
| U10 Tab跳隱藏控件 | tab order help | 迴圈跳隱藏/停用(audit16B複核) | OK |
| U10 對話框焦點還原x8 | Qt modal語意 | FocusGuard(audit18B複核) | OK |
| U10 Prompt WM_QUIT | Win32 modal語意 | 不吞WM_QUIT(audit14B複核) | OK |
| U10 openDialog取消焦點 | QFileDialog語意 | FocusGuard還原+不跳頁 | OK |
| U10 saveDialog取消Mrs | updateMrsMenu | 取消不寫Mrs/export_directory | OK |
| U10 pickFolder取消欄位 | DirBrowse證據 | 取消不改欄位/鍵 | OK |
| U10 ChooseColor取消flatten | Select Color槽推定 | 取消不改色不重算 | OK |
| U10 覆寫調色盤確認取消雙擊 | cellDoubleClicked | 首擊拒絕後雙擊再確認一次 | 部分 |
| U10 換圖編輯確認取消 | Overwrite Segmentation Edits字串 | 取消不載入不跳頁 | OK |
| U10 過大圖取消 | oversize雙文案 | 取消不載入;Leave unchanged判準未還原 | 部分 |
| U10 Restore確認取消 | resetEverything | 取消無副作用 | OK |
| U10 語言對話框取消 | accept/reject證據 | 開啟不寫入,取消無副作用 | OK |
| U10 Saved覆寫確認取消 | Overwrite Settings字串 | 取消不寫設定 | OK |
| U10 批次folder=C:相對路徑 | Win32路徑語意 | folder+反斜線成根目錄,相對語意遺失 | 部分 |
| U10 QuickSave folder尾斜線 | QDir語意 | 雙反斜線路徑可寫,Mrs含尾斜線 | 部分 |
| U10 SaveAs自訂副檔名 | QFileDialog語意 | foo.bar寫向量內容不強制副檔名 | 部分 |
| U10 Bitmap scale欄溢位文字 | scale鍵 | EN_CHANGE夾制同步但欄位文字不回寫 | 部分 |
| U10 批次同stem Skip首張 | Would Overwrite清單 | 首張處理次張跳過 | OK |
| U10 批次保留名輸出 | ensureFilenameValid推定 | 跳過並記Log | OK |
| U10 QuickSave保留名 | 同上 | 警告擋下 | OK |
| U10 匯出格式鈕同步批次 | export_format鍵 | 四路徑同步(audit13B複核) | OK |
| U10 Drag暫存唯一名 | help暫存檔關閉移除 | PID+序號(audit18B複核) | OK |
| U10 雙擊Drag開啟 | help double-click open | ShellExecute預設程式 | OK |
| U10 鉛筆未改色重建 | floodRelabel無變化語意 | 放開/失焦不進Working(audit19B修正) | OK |
| U10 調色盤hover同色customized | revertPaletteEdits | hover同色亦標已修改 | 部分 |
| U10 Back鏈Color無alpha | 22頁流程 | Color→Type跳Transparency | OK |
| U10 Next鏈Type無alpha | 22頁流程 | Type→Color跳Transparency | OK |
| U10 Quality Back自訂鏈 | Fixed Palette help | Quality→Palette→Color | OK |
| U10 Review Back疑難鏈 | goToTroubleShootingPage | Review→Trouble→來源 | OK |
| U10 Export Back三來源 | buttonStatusChanged | Review/Adv/Trouble分流 | OK |
| U10 Palette四來源Back/Next | leavingPaletteWizardPage | Color/Review/Adv/Trouble對稱 | OK |
| U10 子頁Back/Next同返 | Edit/RemoveBackground頁 | Seg/Bg Back與Next皆回來源 | 部分 |
| U10 Adv dirty Back/Next換鈕 | Revert/Update help | 還原/更新取代且快捷鍵相同 | OK |
| U10 Skip後Export Back | Skip checkbox help | 回Review(可再進) | OK |
| U10 fastForward Export Back | fastForwardMruAdvSettings槽 | 回Adv末頁 | OK |

## 逐項表

### F流程（110 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Load Image：進入條件 | 22頁/buttonStatusChanged/help | 起始/Reset後 | OK |
| Load Image：Back | 22頁/buttonStatusChanged/help | Back停用 | 部分 |
| Load Image：Next | 22頁/buttonStatusChanged/help | 有圖→Wizard Mode | OK |
| Load Image：Start/Reset | 22頁/buttonStatusChanged/help | Reset關閉目前圖片(audit9B修) | OK |
| Load Image：Help | 22頁/buttonStatusChanged/help | key0 | OK |
| Batch Processing：進入條件 | 22頁/buttonStatusChanged/help | Load批次鈕 | OK |
| Batch Processing：Back | 22頁/buttonStatusChanged/help | →Load | OK |
| Batch Processing：Next | 22頁/buttonStatusChanged/help | →Batch Settings | OK |
| Batch Processing：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load保留清單 | OK |
| Batch Processing：Help | 22頁/buttonStatusChanged/help | key40 | OK |
| Batch Settings：進入條件 | 22頁/buttonStatusChanged/help | Processing Next | OK |
| Batch Settings：Back | 22頁/buttonStatusChanged/help | →Processing | OK |
| Batch Settings：Next | 22頁/buttonStatusChanged/help | →Batch Summary | OK |
| Batch Settings：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Batch Settings：Help | 22頁/buttonStatusChanged/help | key41 | OK |
| Batch Summary：進入條件 | 22頁/buttonStatusChanged/help | Settings Next/批次完成 | OK |
| Batch Summary：Back | 22頁/buttonStatusChanged/help | →Settings | OK |
| Batch Summary：Next | 22頁/buttonStatusChanged/help | 末頁停用 | OK |
| Batch Summary：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Batch Summary：Help | 22頁/buttonStatusChanged/help | key42 | OK |
| Wizard Mode：進入條件 | 22頁/buttonStatusChanged/help | 載入完成/Back | OK |
| Wizard Mode：Back | 22頁/buttonStatusChanged/help | →Load | OK |
| Wizard Mode：Next | 22頁/buttonStatusChanged/help | 依模式分支;audit10B Auto Next先applyPreset重算goAfterWork | OK |
| Wizard Mode：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Wizard Mode：Help | 22頁/buttonStatusChanged/help | key1 | OK |
| Image Type：進入條件 | 22頁/buttonStatusChanged/help | Basic Next/點選前進 | OK |
| Image Type：Back | 22頁/buttonStatusChanged/help | →Wizard Mode | OK |
| Image Type：Next | 22頁/buttonStatusChanged/help | alpha→Transparency否則Color | OK |
| Image Type：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Image Type：Help | 22頁/buttonStatusChanged/help | key21 | OK |
| Transparency：進入條件 | 22頁/buttonStatusChanged/help | alpha條件頁 | OK |
| Transparency：Back | 22頁/buttonStatusChanged/help | →Image Type | OK |
| Transparency：Next | 22頁/buttonStatusChanged/help | →Color Mode | OK |
| Transparency：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Transparency：Help | 22頁/buttonStatusChanged/help | key10 | OK |
| Color Mode：進入條件 | 22頁/buttonStatusChanged/help | Transparency/Type | OK |
| Color Mode：Back | 22頁/buttonStatusChanged/help | alpha→Transparency否則Type | OK |
| Color Mode：Next | 22頁/buttonStatusChanged/help | 自訂→Palette否則Quality | OK |
| Color Mode：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Color Mode：Help | 22頁/buttonStatusChanged/help | key17 | OK |
| Palette Selection：進入條件 | 22頁/buttonStatusChanged/help | Color自訂/Review/進階/疑難 | OK |
| Palette Selection：Back | 22頁/buttonStatusChanged/help | 依來源返回 | OK |
| Palette Selection：Next | 22頁/buttonStatusChanged/help | 依來源前進 | OK |
| Palette Selection：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Palette Selection：Help | 22頁/buttonStatusChanged/help | key11 | OK |
| Quality/Detail：進入條件 | 22頁/buttonStatusChanged/help | Color/Palette | OK |
| Quality/Detail：Back | 22頁/buttonStatusChanged/help | 自訂→Palette否則Color | OK |
| Quality/Detail：Next | 22頁/buttonStatusChanged/help | →Review/Skip→Export | OK |
| Quality/Detail：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Quality/Detail：Help | 22頁/buttonStatusChanged/help | key23三類型共用 | 部分 |
| Working：進入條件 | 22頁/buttonStatusChanged/help | 任一重算/載入/批次 | OK |
| Working：Back | 22頁/buttonStatusChanged/help | 導覽隱藏+白名單 | OK |
| Working：Next | 22頁/buttonStatusChanged/help | 完成→目的地;取消→觸發頁(audit9B) | OK |
| Working：Start/Reset | 22頁/buttonStatusChanged/help | 隱藏 | OK |
| Working：Help | 22頁/buttonStatusChanged/help | 原版無help檔 | 部分 |
| Review Result：進入條件 | 22頁/buttonStatusChanged/help | Quality/Auto/Recent | OK |
| Review Result：Back | 22頁/buttonStatusChanged/help | →Quality/疑難 | OK |
| Review Result：Next | 22頁/buttonStatusChanged/help | Done/Next→Export | OK |
| Review Result：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Review Result：Help | 22頁/buttonStatusChanged/help | key24 | OK |
| Export Result：進入條件 | 22頁/buttonStatusChanged/help | Review/Skip/疑難 | OK |
| Export Result：Back | 22頁/buttonStatusChanged/help | →Review/疑難 | OK |
| Export Result：Next | 22頁/buttonStatusChanged/help | 末頁停用 | OK |
| Export Result：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Export Result：Help | 22頁/buttonStatusChanged/help | key15 | OK |
| Export Adv：進入條件 | 22頁/buttonStatusChanged/help | 進階平滑Next/fastForward | OK |
| Export Adv：Back | 22頁/buttonStatusChanged/help | →平滑頁 | OK |
| Export Adv：Next | 22頁/buttonStatusChanged/help | 末頁停用 | OK |
| Export Adv：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Export Adv：Help | 22頁/buttonStatusChanged/help | key15共用 | OK |
| Export Bitmap：進入條件 | 22頁/buttonStatusChanged/help | Export頁內disclosure標題切換(classic/adv各自expanded鍵,audit11B);原版另有頁id20標題,獨立頁流程無證據 | OK |
| Export Bitmap：Back | 22頁/buttonStatusChanged/help | 同Export | OK |
| Export Bitmap：Next | 22頁/buttonStatusChanged/help | 同Export | OK |
| Export Bitmap：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Export Bitmap：Help | 22頁/buttonStatusChanged/help | 頁id20 help空字串;widget說明在wp_single_save Bitmap Export段,我方key15涵蓋 | 部分 |
| Adv Palette群1-5：進入條件 | 22頁/buttonStatusChanged/help | Advanced/點選 | OK |
| Adv Palette群1-5：Back | 22頁/buttonStatusChanged/help | →Wizard Mode | OK |
| Adv Palette群1-5：Next | 22頁/buttonStatusChanged/help | →Adv Segmentation | OK |
| Adv Palette群1-5：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Adv Palette群1-5：Help | 22頁/buttonStatusChanged/help | key30 | OK |
| Adv Segmentation群6-12：進入條件 | 22頁/buttonStatusChanged/help | Adv Palette Next | OK |
| Adv Segmentation群6-12：Back | 22頁/buttonStatusChanged/help | →Adv Palette | OK |
| Adv Segmentation群6-12：Next | 22頁/buttonStatusChanged/help | →Adv Smoothing | OK |
| Adv Segmentation群6-12：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Adv Segmentation群6-12：Help | 22頁/buttonStatusChanged/help | key31 | OK |
| Adv Smoothing群13-19：進入條件 | 22頁/buttonStatusChanged/help | Adv Seg Next | OK |
| Adv Smoothing群13-19：Back | 22頁/buttonStatusChanged/help | →Adv Segmentation | OK |
| Adv Smoothing群13-19：Next | 22頁/buttonStatusChanged/help | →Export Adv | OK |
| Adv Smoothing群13-19：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Adv Smoothing群13-19：Help | 22頁/buttonStatusChanged/help | key32 | OK |
| Edit Segmentation：進入條件 | 22頁/buttonStatusChanged/help | Review/疑難編輯 | OK |
| Edit Segmentation：Back | 22頁/buttonStatusChanged/help | 依來源返回 | OK |
| Edit Segmentation：Next | 22頁/buttonStatusChanged/help | 依來源返回 | OK |
| Edit Segmentation：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Edit Segmentation：Help | 22頁/buttonStatusChanged/help | key13 | OK |
| Remove Background：進入條件 | 22頁/buttonStatusChanged/help | Review/進階/疑難 | OK |
| Remove Background：Back | 22頁/buttonStatusChanged/help | 依來源返回 | OK |
| Remove Background：Next | 22頁/buttonStatusChanged/help | 依來源返回 | OK |
| Remove Background：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Remove Background：Help | 22頁/buttonStatusChanged/help | key14 | OK |
| Troubleshooting：進入條件 | 22頁/buttonStatusChanged/help | 進階Improve | OK |
| Troubleshooting：Back | 22頁/buttonStatusChanged/help | →進階平滑頁 | OK |
| Troubleshooting：Next | 22頁/buttonStatusChanged/help | →Export | OK |
| Troubleshooting：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Troubleshooting：Help | 22頁/buttonStatusChanged/help | key18內容推定 | 部分 |
| Help overlay：進入條件 | 22頁/buttonStatusChanged/help | F1/說明鈕 | OK |
| Help overlay：Back | 22頁/buttonStatusChanged/help | 歷史上一頁 | OK |
| Help overlay：Next | 22頁/buttonStatusChanged/help | 歷史下一頁/Contents/Close | OK |
| Help overlay：Start/Reset | 22頁/buttonStatusChanged/help | 導覽關Help跳轉 | OK |
| Help overlay：Help | 22頁/buttonStatusChanged/help | 逐頁key | OK |

### C分支（77 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Type點選Photo/AA/Logo | WizardButton點選即前進help | 選取+applyPreset+Working→Transparency/Color(audit9B) | OK |
| Type Next不改選取 | help Next不改selection | 依現選取前進 | OK |
| alpha Type Next | 條件頁 | →Transparency | OK |
| 無alpha Type Next | 條件頁 | 跳過→Color | OK |
| Transparency點選三式 | help點擊選取並移下一頁 | 選取+Working→Color(audit9B) | OK |
| Transparency hover預覽 | hoveredWithButtonId | hover壓平預覽不改選取 | OK |
| Transparency Next | 流程 | →Color | OK |
| Color點選兩色 | WizardButton | slider2+Working→Quality(audit9B) | OK |
| Color點選自訂 | WizardButton | →Palette來源7(audit9B更正只選取) | OK |
| Color點選無限 | WizardButton | auto開+Working→Quality(audit9B) | OK |
| Color Next自訂 | 流程 | →Palette | OK |
| Quality點選高/中/低 | WizardButton | applyPreset+Working→Review/Export(audit9B) | OK |
| Quality Next | 流程 | →Review/Skip Export | OK |
| Review細節鈕點選 | Improve群非WizardButton | 重算留Review不前進(audit9B區分lp) | OK |
| WizardMode點選Auto | Single-click | Working→Review/Skip Export(audit9B) | OK |
| WizardMode點選Basic | WizardButton | →Image Type(audit9B) | OK |
| WizardMode點選Advanced | WizardButton | →Adv Palette頁(audit9B) | OK |
| 頂部模式列切Auto | 自訂常駐列 | Working→Review留主流程 | 部分 |
| 頂部模式列切Basic/Adv | 自訂常駐列 | 同頁換內容step保留 | 部分 |
| Palette來源Color Back/Next | 來源追蹤 | Back Color/Next Quality | OK |
| Palette來源Review Back/Next | 來源追蹤 | 皆回Review | OK |
| Palette來源進階 Back/Next | 來源追蹤 | 皆回Adv Palette頁 | OK |
| Palette來源疑難 Back/Next | 來源追蹤 | 皆回Troubleshooting | OK |
| Palette單擊建議列 | cellClicked | 套用Working留Palette | OK |
| Palette雙擊已套用列 | cellDoubleClicked | 不重算直接前進 | OK |
| Palette雙擊未套用列 | cellDoubleClicked | 先套用Working完成後再雙擊;audit10B拒絕覆寫不前進,套用後前進 | OK |
| Skip關Quality/Auto | skip_trouble_shooting | →Review | OK |
| Skip開Quality/Auto/Recent | skip鍵 | →Export Back回Review | OK |
| Skip勾選同步Review/群19 | 同鍵 | 雙向同步持久化 | OK |
| Adv三頁Back/Next | 拆頁 | 逐頁逆/順,末→Export Adv | OK |
| Adv dirty Back | help Revert取代Back | 還原快照不跳頁(audit9B) | OK |
| Adv dirty Next | help Update取代Next | runVectorize不跳頁(audit9B) | OK |
| Adv auto任一開變更 | auto_*鍵 | 250ms timer全重算dirty清 | OK |
| Adv auto全關變更 | help未套用 | dirty導覽換還原/更新(audit9B) | OK |
| Export Adv Back | 流程 | →Smoothing頁 | OK |
| Export single Back | 流程 | →Review/疑難 | OK |
| Export疑難排解鈕 | help回Review | →Review(audit9B新增) | OK |
| Batch三頁Back/Next | 拆頁 | Processing↔Settings↔Summary末停用 | OK |
| Batch完成 | batchProgress | Working→Summary | OK |
| Batch取消 | cancel | →Summary摘要未處理 | OK |
| 載入匯入完成 | 流程 | Working→Wizard Mode | OK |
| 載入匯入取消Working | 取消語意 | 回Load不進Wizard(audit9B) | OK |
| 載入貼上完成 | paste starts over | Working→Wizard Mode | OK |
| Recent檔案載入 | MRU | Working→Wizard Mode | OK |
| Recent資料夾取消對話框 | 對話框 | 留Load | OK |
| 拖放單檔起始頁 | drop | Working→Wizard Mode | OK |
| 拖放單檔非起始頁確認 | Images only start page字串 | 回Load載入→Wizard | OK |
| 拖放單檔非起始頁取消 | 同上 | 留原頁 | OK |
| 拖放多檔非批次頁 | add these images複數 | 進批次清單(audit9B) | OK |
| 拖放批次頁多檔 | addImageFilenames | 加清單不載入單圖 | OK |
| 命令列載入 | 檔案關聯推定 | Working→Wizard Mode | 部分 |
| Working完成一般重算 | task完成 | 回觸發頁保留捲動 | OK |
| Working取消一般重算 | cancelTask | 回觸發頁保留舊結果 | OK |
| Working取消目的地型 | 取消語意 | 忽略afterWork(audit9B) | OK |
| Working期間導覽/設定鍵 | 白名單 | 擋 | OK |
| Working期間圖層/浮動導覽 | 白名單 | 允許 | OK |
| 批次期間Timer | 泵訊息 | 不啟動單圖Working | OK |
| 批次期間關窗 | 關窗 | 取消+完成後自動關(audit9B) | OK |
| 單圖Working期間關窗 | 關窗 | 取消+完成後自動關(audit9B) | OK |
| Help開啟底層命令 | HelpView取代sidebar | 隱藏+白名單擋 | OK |
| Help側欄點擊 | 覆蓋 | 不點穿 | OK |
| Help歷史回退重開 | backward/forward | 顯示目前頁 | OK |
| 疑難調整細節Back | 來源 | 回疑難 | OK |
| 疑難自訂/編輯/背景子頁 | 來源 | 回疑難 | OK |
| 疑難手動進階 | 來源 | →Adv Palette | OK |
| 疑難完成Export Back | 來源 | 回疑難 | OK |
| Review Hand-pick | go start hand-pick字串 | →Wizard Mode | OK |
| Saved play | help play預填進階 | →Adv Palette | OK |
| Saved fastForward | help proceeds to export | Working→Export Adv(audit9B更正) | OK |
| Saved fastForward取消 | 取消 | 回Wizard Mode(audit9B) | OK |
| Saved批次play/fast | batch toggle | 留批次套用設定 | OK |
| RecentBasic套用 | help點擊向量化 | Working→Review/Skip Export | OK |
| RecentBasic取消 | 取消 | 回Wizard Mode(audit9B) | OK |
| RecentBasic固定調色盤 | help只用顏色數 | 清customized只用數(audit9B) | OK |
| Start非Load頁 | help回Load | 保留圖/結果 | OK |
| Reset Load頁 | help closes image | 關圖清結果回拖放目標(audit9B) | OK |
| Restore Defaults | resetEverything | 清設定/MRU/圖回Load | OK |

### K快捷鍵（57 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Ctrl-O開啟 | Ctrl-O字串 | accelerator anywhere,編輯框亦可 | OK |
| Ctrl-S存檔 | Ctrl-S字串 | accelerator依格式SaveAs | OK |
| Alt-R Start/Reset | help Alt-R | accelerator | OK |
| Alt-B Back/Revert | help Alt-B | accelerator,dirty時Revert | OK |
| Alt-Left Back | help | accelerator | OK |
| PageUp Back | help | accelerator,焦點控件不攔 | OK |
| Alt-N Next/Update | help Alt-N | accelerator,dirty時Update | OK |
| Alt-Right Next | help | accelerator | OK |
| PageDown Next | help | accelerator,焦點控件不攔 | OK |
| Enter Next | help Enter | accelerator,按鈕/清單/編輯焦點不攔 | OK |
| Alt-U Update | &Update | mnemonic掃描 | OK |
| Alt-A RecentBasic | Recent B&asic | mnemonic掃描 | OK |
| Alt-S Saved/Save | &Saved/&Save | mnemonic依可見頁 | OK |
| Alt-E Edit/BitmapExport標籤 | &Edit/Bitmap &Export | Edit鈕可;標籤無buddy;audit10B Alt-E聚焦Bitmap寬度欄 | OK |
| Alt-I Improve | &Improve | mnemonic掃描 | OK |
| Alt-T SaveSettings | Save Se&ttings | mnemonic掃描 | OK |
| Alt-Q QuickSave | &Quick Save | mnemonic掃描 | OK |
| Alt-W QuickBrowse | Bro&wse | mnemonic掃描 | OK |
| Alt-O BitmapBrowse | Br&owse | mnemonic掃描 | OK |
| Alt-V BitmapSave/Revert | Sa&ve/Re&vert | mnemonic依可見頁 | OK |
| Alt-C Cancel | &Cancel | mnemonic Working | OK |
| F1 Help | 推定 | accelerator,編輯框亦可(audit9B) | 部分 |
| Esc Cancel/關Help | &Cancel/對話框慣例 | accelerator | 部分 |
| B按住Bitmap | help press-hold | 暫時切放開彈回 | OK |
| V按住Vector | help press-hold | 暫時切放開彈回 | OK |
| B/V auto-repeat | 事件 | 不覆寫base | OK |
| B/V雙鍵同按 | 推定 | 最後按下優先,全放彈回 | 部分 |
| Ctrl-B/V | help無修飾 | 不觸發圖層 | OK |
| Alt-B/V圖層 | help無修飾 | Alt-B導覽,V mnemonic | OK |
| Z Undo seg/bg | 工具名(Z) | accelerator頁面守衛 | OK |
| Y Redo seg/bg | 工具名(Y) | accelerator頁面守衛 | OK |
| T Revert seg/bg | 工具名(T) | accelerator頁面守衛 | OK |
| A Pan seg/bg | 工具名(A) | accelerator頁面守衛 | OK |
| D Zap/Erase | 工具名(D) | accelerator頁面守衛 | OK |
| F Fill | 工具名(F) | accelerator | OK |
| X Pencil | 工具名(X) | accelerator | OK |
| C Color | 工具名(C) | accelerator | OK |
| Ctrl-Z/Y/T/A/D/F/X/C | help無Ctrl | 不觸發工具(audit9B守衛) | OK |
| Alt-工具字母 | help無Alt | 不觸發工具(audit9B) | OK |
| Tab順序 | help tab order | WS_TABSTOP+GetNextDlgTabItem(audit9B) | OK |
| Shift-Tab反向 | Qt慣例 | 反向(audit9B) | OK |
| Space啟動焦點鈕 | help Space/Enter | 原生Button | OK |
| Enter啟動焦點鈕 | help | 焦點鈕不攔為Next | OK |
| 方向鍵radio群 | Qt慣例 | GetNextDlgGroupItem+選取(audit9B) | OK |
| 方向鍵滑桿 | Qt | 原生Trackbar | OK |
| 方向鍵清單/下拉 | Qt | 原生 | OK |
| 編輯框Ctrl-A/C/V/X/Z | Windows編輯 | 原生Edit,accelerator守衛 | OK |
| 編輯框Esc/Page | 焦點行為 | 不攔截導覽 | 部分 |
| 下拉Enter/Space展開 | Qt | 原生ComboBox | OK |
| 清單多選Ctrl/Shift | ExtendedSelection | 原生ListBox | OK |
| 滑鼠滾輪側欄 | QScrollArea | 捲動面板 | OK |
| 滑鼠滾輪預覽 | zoom angleDelta/12 | 游標錨點縮放 | OK |
| 滑鼠滾輪PaletteList | 清單 | 列捲動 | OK |
| Working/Help側欄滾輪 | 覆蓋 | 不縮放預覽 | OK |
| Shift平移seg/bg | 說明Shift暫用Pan | Shift拖曳平移 | OK |
| Ctrl滴管混合 | ctrl-click blend | running average夾24 | OK |
| Ctrl調色盤取色混合 | 證據 | 同上 | OK |

### D對話框（57 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| 開啟圖片對話框 | Import/Ctrl-O | 篩選All/BMP/GIF/JPG/PNG/TIF,初始current_directory | OK |
| 開啟取消 | 對話框 | 留原頁不跳 | OK |
| 開啟不存在/壞檔 | Failed to Open字串 | 警告框 | OK |
| 副檔名不辨識 | File extension not recognized | 警告框 | OK |
| 處理中開啟 | Cannot Open While Processing | 資訊框擋 | OK |
| 過大圖縮小詢問 | Your image is %1x%2/Shrink | Yes縮小/No原尺寸/Cancel不載入,門檻1.6MP推定 | 部分 |
| 換圖覆寫分割/調色盤 | Overwrite Edits字串 | Yes/No確認 | OK |
| 貼上無圖 | No image on clipboard | 資訊框/按鈕停用 | OK |
| 剪貼簿過大預覽 | Image too large+2M反組譯 | 佔位啟用按鈕 | OK |
| 非24/32 DIB貼上 | QImage DIB | 1/4/8/16/32通用解碼(audit9B) | OK |
| 選擇顏色flatten | Select Color | ChooseColor全開RGBinit | OK |
| 選擇顏色取消 | 對話框 | 不改色不重算 | OK |
| 調色盤選色 | Select | ChooseColor保留alpha | OK |
| 覆寫調色盤編輯 | Overwrite Palette | Yes/No | OK |
| 另存新檔 | Save As | 格式篩選/defExt/初始export_directory | OK |
| 另存覆寫來源 | Cannot Overwrite Source | 警告擋 | OK |
| 另存覆寫既有 | Overwrite | Yes/No | OK |
| 另存寫入失敗 | Trouble writing | 警告含路徑 | OK |
| 處理中存檔 | Cannot Save While Processing | 資訊框擋 | OK |
| 無結果存檔 | complete vectorization字串 | 資訊框擋 | OK |
| QuickSave空/非法檔名 | Filename empty/invalid | 警告擋 | OK |
| QuickSave資料夾不存在 | 目錄流程 | 詢問建立 | OK |
| QuickSave路徑非資料夾 | 目錄流程 | 警告 | OK |
| QuickSave覆寫來源/既有 | 字串 | 擋/確認 | OK |
| QuickSave成功提示 | green indicator/QTimer5000 | 已儲存5秒 | OK |
| Bitmap PNG存檔 | Bitmap Export | stem預設+export資料夾,多格式對話框+覆寫prompt(audit11B) | OK |
| Bitmap透明選PNG | Please choose PNG | 透明結果選JPG/BMP/TIF擋下提示改PNG(audit11B) | OK |
| 選擇資料夾批次/匯出 | browseForTargetDirectory | SHBrowse初始目錄 | OK |
| QuickBrowse最近資料夾 | help browse recent | 選單最近/新/總管(audit9B) | OK |
| 批次加入檔案多選 | Add Images | 多選對話框 | OK |
| 批次加入資料夾 | Add Folder | 掃描圖片副檔名 | OK |
| 批次重複/不支援加入 | already added ignored字串 | 警告部分忽略 | OK |
| 批次無檔案開始 | 清單空 | 資訊框 | OK |
| 批次覆寫衝突 | Overwrite/Skip/Cancel | 三選一,全衝突Skip不處理 | OK |
| 批次同stem互相覆寫 | Would Overwrite | 衝突偵測 | OK |
| 儲存設定命名 | Change Settings Label | prompt預設1 | OK |
| 儲存設定覆寫確認 | Overwrite Settings | Yes/No | OK |
| 儲存設定非法名 | 名稱驗證 | 警告 | OK |
| 重新命名設定 | rename動作 | prompt+覆寫確認 | OK |
| 刪除設定確認 | delete動作 | Yes/No | OK |
| Export Adv設定選單 | help add/rename/delete | 選單三動作(audit9B) | OK |
| 關於對話框 | About | 版本資訊框 | OK |
| 還原預設確認 | Reset Everything字串 | Yes/No範圍設定+saved+MRU | OK |
| 語言對話框 | showLanguageDialog/restart | 清單文字+重啟提示,單語;audit11B accept/reject(OK/Cancel)、開啟不寫入、選單多語標籤 | 部分 |
| 檢查更新 | checkForUpdate/URL字串 | stub不連原廠;audit10B文案坐實help開瀏覽器檢查,不連原廠端點 | 部分 |
| More Options選單 | 選單順序 | About/Restore/Language | OK |
| SavedAdv四動作選單 | play/fast/rename/delete | 子選單 | OK |
| 拖放回起始確認 | Return to Start字串 | Yes/No | OK |
| OOM中止 | Out of memory | 階段文字保留舊結果 | 部分 |
| prompt Enter確定 | QInputDialog慣例 | Enter=確定 | OK |
| prompt Esc/關閉取消 | 慣例 | Esc/X=取消 | OK |
| prompt Tab循環 | tab order | edit/確定/取消(audit9B) | OK |
| prompt初始全選 | 慣例 | EM_SETSEL全選 | OK |
| prompt modal擋主窗 | QDialog modal | EnableWindow FALSE | OK |
| MessageBox modal泵 | Windows | Working執行緒續跑,完成訊息排隊 | OK |
| 檔案對話框modal泵 | Windows | 同上 | OK |
| 選單TrackPopup泵 | Windows | 批次泵中選單不可開(白名單) | OK |

### P持久化（60 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| wizard_mode | exe設定鍵字串 | 模式還原;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| use_advanced_mode | exe設定鍵字串 | 進階旗標 | OK |
| image_category | exe設定鍵字串 | 類型 | OK |
| image_quality | exe設定鍵字串 | 品質 | OK |
| palette_mode | exe設定鍵字串 | 顏色模式 | OK |
| num_palette_colors | exe設定鍵字串 | 顏色數 | OK |
| flatten_image_mode | exe設定鍵字串 | 壓平模式 | OK |
| flatten_image_color | exe設定鍵字串 | 壓平色 | OK |
| recommended_flatten_image_mode | exe設定鍵字串 | 未計算未存 | 缺口 |
| adv_num_colors | exe設定鍵字串 | 進階顏色數 | OK |
| adv_color_sensitivity | exe設定鍵字串 | 敏感度 | OK |
| adv_use_palette_aa | exe設定鍵字串 | 調色盤AA | OK |
| adv_segmentation_complexity | exe設定鍵字串 | 複雜度 | OK |
| adv_min_num_pixels | exe設定鍵字串 | 最小像素 | OK |
| adv_anti_aliasing_rejection | exe設定鍵字串 | 雜邊拒絕 | OK |
| adv_cluster_colors | exe設定鍵字串 | 分群 | OK |
| adv_contour_smoothness | exe設定鍵字串 | 平滑 | OK |
| adv_detect_sharp_corners | exe設定鍵字串 | 尖角 | OK |
| adv_curve_complexity | exe設定鍵字串 | 節點 | OK |
| adv_use_contour_aa | exe設定鍵字串 | 輪廓AA | OK |
| adv_color_mode | exe設定鍵字串 | 進階顏色模式;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| auto_palette | exe設定鍵字串 | 自動更新調色盤 | OK |
| auto_segment | exe設定鍵字串 | 自動更新分割 | OK |
| auto_contour | exe設定鍵字串 | 自動更新向量化 | OK |
| batch_shrink_image_mode | exe設定鍵字串 | 批次縮放 | OK |
| batch_num_colors | exe設定鍵字串 | 批次顏色數 | OK |
| batch_resize_sel | exe設定鍵字串 | 批次縮放sel;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| batch_type_sel | exe設定鍵字串 | 批次類型sel;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| batch_quality_sel | exe設定鍵字串 | 批次品質sel;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| batch_colormode_sel | exe設定鍵字串 | 批次顏色模式sel;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| batch_numcolors_sel | exe設定鍵字串 | 批次顏色數sel;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| batch_transparency_sel | exe設定鍵字串 | 批次透明sel;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| batch_format_sel | exe設定鍵字串 | 批次格式sel與export同步(audit9B);audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| export_directory | exe設定鍵字串 | 匯出資料夾 | OK |
| export_format | exe設定鍵字串 | 匯出格式與batch同步(audit9B) | OK |
| cake_stack_mode | exe設定鍵字串 | 形狀模式 | OK |
| shape_stroking_mode | exe設定鍵字串 | 描邊模式 | OK |
| dxf_mode | exe設定鍵字串 | DXF模式 | OK |
| eps_compatibility_mode | exe設定鍵字串 | EPS相容 | OK |
| minimize_on_drag | exe設定鍵字串 | 拖曳最小化 | OK |
| scale | exe設定鍵字串 | Bitmap縮放%換圖保留(audit9B) | OK |
| transparent | lea xref 0x140015e2f唯一引用:bool函式setProperty式動態屬性(多widget呼叫者) | audit13B更正:非設定鍵,無持久化消費者,原缺口誤判 | OK |
| language | exe設定鍵字串 | 語言zh-TW | OK |
| version | exe設定鍵字串 | 版本 | OK |
| platform | exe設定鍵字串 | 平台 | OK |
| current_directory | exe設定鍵字串 | 開啟初始目錄 | OK |
| mru_files | exe設定鍵字串 | 最近檔案 | OK |
| mru_directories | exe設定鍵字串 | 最近資料夾 | OK |
| mru_file_details | 存0x14003b52c/讀0x140047fb5兩引用,MainModel欄位+0x350 | 未存;格式(QVariantList推定)未分離不編造 | 缺口 |
| mru_file_icon_%1 | 存0x14003b5b3迴圈逐檔/讀0x14004822f | 未存縮圖icon;格式未分離 | 缺口 |
| num_adv_settings | exe設定鍵字串 | Saved計數 | OK |
| num_mcu_settings | exe設定鍵字串 | RecentBasic計數 | OK |
| skip_trouble_shooting | exe設定鍵字串 | 跳過Review | OK |
| size_w/size_h | exe設定鍵字串 | 視窗尺寸;audit10B更正:鍵名原版字串不存在(自創登錄鍵,功能持久化但證據欄過度宣稱) | 部分 |
| is_maximized | exe設定鍵字串 | 最大化 | OK |
| RecentFiles/Dirs別名 | exe設定鍵字串 | 相容鍵 | OK |
| RecentBasicSettings | exe設定鍵字串 | 基本設定清單 | OK |
| Settings/Names+15值 | exe設定鍵字串 | audit15B Saved序列化補全24值(adv15+flatten/recommended/useAdv/category/quality/batchNum/palette/numPalette) | OK |
| batch_directory | exe設定鍵字串 | 僅語言路徑寫入未還原;audit10B刪除自創鍵,共用export_directory同步兩欄 | OK |
| SkipReview舊鍵 | exe設定鍵字串 | 相容讀 | OK |

### E事件（136 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Load Import點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Load Paste點擊/停用 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Load Batch點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| RecentDirs展開 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| RecentFiles展開 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Update點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| MoreOptions展開 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| WizardMode三選點選前進 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| RecentBasic展開 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| SavedAdv展開 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Type三選點選前進 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Transparency三選點選前進 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| QuickColor八色點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Eyedropper toggle | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| SelectColor點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| ColorMode三選點選前進 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Palette色票單擊選取 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Palette色票再點取消 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Palette Add+ | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Palette Delete- | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Palette Select選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Suggested列單擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Suggested列雙擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| AddAdditionalPalette | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| PaletteList滾輪 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Quality三選點選前進 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review Done | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review Skip勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review Detail三鈕 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review Unlimited | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review Custom | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review RemoveBg勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review EditResult | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Review Handpick | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| CurrentPalette標籤點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| CurrentPalette hover brown(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Export SaveAs | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Export Folder編輯 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Export Browse | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Export Filename編輯 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Filename killfocus驗證(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Format下拉變更同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| QuickSave點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| QuickBrowse選單(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Save點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Drag拖出OLE | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Drag雙擊開啟 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| MinimizeOnDrag勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bitmap W編輯耦合 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bitmap H編輯耦合 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bitmap Scale編輯耦合 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Scale快捷1x/2x/3x/4x(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bitmap Browse選單 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| SavePNG點擊 | moc信號/stylesheet/help | Save多格式PNG/JPG/BMP/TIF依副檔名encoder(audit11B) | OK |
| ShapeMode下拉 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| StrokingMode下拉 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| DXFMode下拉 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| EPSMode下拉 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| ExportAdv SaveSettings選單(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Export疑難排解鈕(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv開啟調色盤x2 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Pick/Flexible radio | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Compare按住放開 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Revert | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Colors滑桿 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Sensitivity三選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv AA引擎群5 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv AutoPalette勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Complexity滑桿 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv MinPixels滑桿 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv AARejection三選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Cluster勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv AutoSegmentation勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv開啟背景移除 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Smoothness滑桿 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Sharp勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv AA引擎群15 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Nodes滑桿 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv AutoVectorization勾選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Improve | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv SaveSettings | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Adv Skip群19 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch AddFiles | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch AddFolder | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch清單多選 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch ClearAll | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch RemoveSelected停用同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch Start | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch Cancel | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch Folder編輯 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch Browse | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch ShowExportFolder | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch Saved入口 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch六下拉變更持久化 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Batch Format同步(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Seg Undo/Redo停用同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Seg Revert停用同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Seg Pan/Zap/Fill/Pencil/Color工具 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Seg畫布點擊/拖曳 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Seg Pencil放開重建 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bg Undo/Redo停用同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bg Revert | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bg Pan/Erase | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bg AutoRemove勾選同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bg畫布點形狀 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Trouble六選項 | moc信號/stylesheet/help | 處理器+refresh同步 | 部分 |
| Working Cancel/Cancelling | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Working雙進度條 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Help Back/Next/Contents/Close | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Nav六方向/置中/fit | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Zoom滑桿拖曳 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Zoom滾輪 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Bitmap圖層按住 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Vector圖層按住/無結果停用(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Segments圖層僅分割頁(audit9B) | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Paths勾選/無結果停用 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 預覽拖曳平移 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 預覽游標cross/hand | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 視窗resize重排 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 視窗最小尺寸 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 剪貼簿變更通知預覽 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 拖放檔案進入 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 焦點綠框 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| hover橘框 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| pressed位移 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| checked橘/selected綠/recommended藍 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| disabled灰字 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| combo dropped=pressed | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| combo彈出原生清單 | moc信號/stylesheet/help | 處理器+refresh同步 | 部分 |
| tooltip顯示 | moc信號/stylesheet/help | 處理器+refresh同步 | 部分 |
| 捲動保留Working覆蓋 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 模式/檢視勾選同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 調色盤按鈕enable同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| 批次Remove enable同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Help勾選同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
| Skip勾選同步 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |

### S未修正複核（30 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| stylesheet ToggleGroupBox清單形態22 | stylesheet | 選單代展開清單,標題滿寬 | 部分 |
| stylesheet Elided/SettingsLineItem列8 | stylesheet | 選單全路徑無even/odd列 | 部分 |
| stylesheet LabelLink hover brown4 | stylesheet | CurrentPalette hover brown+bg226(audit9B修) | OK |
| stylesheet TroubleShootingItem alert6 | stylesheet | alert歸屬未明未套 | 缺口 |
| stylesheet Drag背景圖3 | stylesheet | 自繪不用原廠圖 | 部分 |
| stylesheet directory_browse_label等6 | stylesheet | 單點未套 | 部分 |
| stylesheet min-width違規9 | stylesheet | 改寬破版面列明 | 部分 |
| stylesheet動態片段歸屬10 | stylesheet | 推定未套 | 無證據 |
| Export adv完整拆分 | wp_adv_save shared+SaveSettings | 共享內容+設定選單(audit9B) | OK |
| Export Bitmap獨立頁 | 22頁定義 | 頁id20存在/help空;audit13B全text搜尋cmp $0x14無頁面分派引用(僅定義movl),進入改disclosure切換(audit11B),獨立頁路徑仍無證據 | 部分 |
| Flatten Recommended | setter+help分析;recommended鍵存/讀0x140057dcf/0x140058758為設定序列化欄位 | audit15B 存讀+標示機制已接(g_recommendedFlattenMode);detect算法仍未分離不自創 | 部分 |
| mnemonic Alt啟動 | &字串 | 掃描BM_CLICK+編輯框可用(audit9B) | OK |
| combo彈出原生 | stylesheet無QComboBox規則 | 原生即忠實 | OK |
| 非24/32 DIB縮圖 | QImage | 通用解碼(audit9B修) | OK |
| Reset完整重置 | help closes image | 關圖清結果(audit9B修),設定保留 | OK |
| 疑難排解內容 | goToTroubleShootingPage | 選項推定 | 部分 |
| Transparency flexible節點差 | 核心域 | GUI無關列核心 | 部分 |
| GM island | 核心域 | GUI無關列核心 | 部分 |
| Update網路檢查 | update_check URL | stub不連原廠 | 缺口 |
| 語言單語 | 5語言字串 | 僅繁中 | 部分 |
| 批次縮圖清單 | Please wait佔位 | 文字清單 | 部分 |
| 批次Recent Folders | batch_most_recent_dirs_widget/help Browse/tryAddingBatchFileFromMruDirectory | audit12B行為+12A就地列:Recent目錄逐列Browse開該目錄對話框加入 | 部分 |
| 進階群1/2就地色票 | GroupBox | 入口鈕代 | 部分 |
| Compare palette image | showPaletteImage | 顯示原圖;audit10B按住顯示round到最近調色盤色 | OK |
| 面板/Help鍵盤捲動 | QScrollArea/QTextBrowser | Tab/滾輪,無捲軸鍵 | 部分 |
| Export檔名completer | QCompleter | killfocus驗證代,無自動完成 | 部分 |
| 狀態列URL連結 | status_bar/padded_label/<a href>字串+vectorMagicUrlClicked/linkActivated槽 | 未做(獨立實作不掛原廠連結,邊界偏離) | 缺口 |
| Default Adv重啟重置vs adv_*鍵 | help vs設定鍵 | 鍵持久化,help衝突列明 | 部分 |
| WizardButton點選前進 | help絕對證據 | 全Basic選擇頁接通(audit9B) | OK |
| Adv Revert/Update導覽 | help絕對證據 | dirty接通(audit9B) | OK |

### G進階群（76 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| 群1開啟調色盤：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群1開啟調色盤：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群1開啟調色盤：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群1開啟調色盤：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群2目前調色盤：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群2目前調色盤：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群2目前調色盤：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群2目前調色盤：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群3Pick/Flexible：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群3Pick/Flexible：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群3Pick/Flexible：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群3Pick/Flexible：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群4Colors：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群4Colors：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群4Colors：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群4Colors：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群5Sensitivity：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群5Sensitivity：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群5Sensitivity：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群5Sensitivity：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群6AA引擎：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群6AA引擎：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群6AA引擎：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群6AA引擎：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群7AutoPalette：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群7AutoPalette：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群7AutoPalette：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群7AutoPalette：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群8Complexity：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群8Complexity：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群8Complexity：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群8Complexity：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群9MinPixels：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群9MinPixels：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群9MinPixels：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群9MinPixels：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群10AARejection：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群10AARejection：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群10AARejection：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群10AARejection：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群11Cluster：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群11Cluster：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群11Cluster：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群11Cluster：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群12AutoSegmentation：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群12AutoSegmentation：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群12AutoSegmentation：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群12AutoSegmentation：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群13開啟背景移除：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群13開啟背景移除：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群13開啟背景移除：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群13開啟背景移除：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群14Smoothness：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群14Smoothness：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群14Smoothness：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群14Smoothness：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群15SharpCorners：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群15SharpCorners：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群15SharpCorners：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群15SharpCorners：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群16AA引擎：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群16AA引擎：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群16AA引擎：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群16AA引擎：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群17Nodes：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群17Nodes：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群17Nodes：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群17Nodes：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群18AutoVectorization：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群18AutoVectorization：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群18AutoVectorization：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群18AutoVectorization：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |
| 群19Improve/Save/Skip：進入頁面 | 群定義/advChanged | 依三頁分組顯示/隱藏 | OK |
| 群19Improve/Save/Skip：變更事件 | 群定義/advChanged | advChanged dirty/auto排程 | OK |
| 群19Improve/Save/Skip：Revert還原 | 群定義/advChanged | 快照欄位還原 | OK |
| 群19Improve/Save/Skip：工作完成快照 | 群定義/advChanged | captureAdvSnap更新基準 | OK |

### G匯出格式（24 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| SVG：格式選取同步 | formats表 | expFormat+batch同步+持久化 | OK |
| SVG：SaveAs篩選/副檔名 | formats表 | defExt對應 | OK |
| SVG：QuickSave檔名副檔名 | formats表 | killfocus補正 | OK |
| SVG：Drag格式拖出 | formats表 | 暫存檔OLE拖出 | OK |
| EPS：格式選取同步 | formats表 | expFormat+batch同步+持久化 | OK |
| EPS：SaveAs篩選/副檔名 | formats表 | defExt對應 | OK |
| EPS：QuickSave檔名副檔名 | formats表 | killfocus補正 | OK |
| EPS：Drag格式拖出 | formats表 | 暫存檔OLE拖出 | OK |
| PDF：格式選取同步 | formats表 | expFormat+batch同步+持久化 | OK |
| PDF：SaveAs篩選/副檔名 | formats表 | defExt對應 | OK |
| PDF：QuickSave檔名副檔名 | formats表 | killfocus補正 | OK |
| PDF：Drag格式拖出 | formats表 | 暫存檔OLE拖出 | OK |
| DXF：格式選取同步 | formats表 | expFormat+batch同步+持久化 | OK |
| DXF：SaveAs篩選/副檔名 | formats表 | defExt對應 | OK |
| DXF：QuickSave檔名副檔名 | formats表 | killfocus補正 | OK |
| DXF：Drag格式拖出 | formats表 | 暫存檔OLE拖出 | OK |
| AI：格式選取同步 | formats表 | expFormat+batch同步+持久化 | OK |
| AI：SaveAs篩選/副檔名 | formats表 | defExt對應 | OK |
| AI：QuickSave檔名副檔名 | formats表 | killfocus補正 | OK |
| AI：Drag格式拖出 | formats表 | 暫存檔OLE拖出 | OK |
| SVGZ：格式選取同步 | formats表 | expFormat+batch同步+持久化 | OK |
| SVGZ：SaveAs篩選/副檔名 | formats表 | defExt對應 | OK |
| SVGZ：QuickSave檔名副檔名 | formats表 | killfocus補正 | OK |
| SVGZ：Drag格式拖出 | formats表 | 暫存檔OLE拖出 | OK |

### GWorking（21 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| 載入圖片：進度文字 | WorkingTask/cancel | 階段標籤 | OK |
| 載入圖片：取消檢查點 | WorkingTask/cancel | 執行緒旗標 | OK |
| 載入圖片：OOM檢查點 | WorkingTask/cancel | 階段OOM文字 | OK |
| 選擇調色盤：進度文字 | WorkingTask/cancel | 階段標籤 | OK |
| 選擇調色盤：取消檢查點 | WorkingTask/cancel | 執行緒旗標 | OK |
| 選擇調色盤：OOM檢查點 | WorkingTask/cancel | 階段OOM文字 | OK |
| 分段：進度文字 | WorkingTask/cancel | 階段標籤 | OK |
| 分段：取消檢查點 | WorkingTask/cancel | 執行緒旗標 | OK |
| 分段：OOM檢查點 | WorkingTask/cancel | 階段OOM文字 | OK |
| 平滑輪廓：進度文字 | WorkingTask/cancel | 階段標籤 | OK |
| 平滑輪廓：取消檢查點 | WorkingTask/cancel | 執行緒旗標 | OK |
| 平滑輪廓：OOM檢查點 | WorkingTask/cancel | 階段OOM文字 | OK |
| 擬合貝茲：進度文字 | WorkingTask/cancel | 階段標籤 | OK |
| 擬合貝茲：取消檢查點 | WorkingTask/cancel | 執行緒旗標 | OK |
| 擬合貝茲：OOM檢查點 | WorkingTask/cancel | 階段OOM文字 | OK |
| 匯出：進度文字 | WorkingTask/cancel | 階段標籤 | OK |
| 匯出：取消檢查點 | WorkingTask/cancel | 執行緒旗標 | OK |
| 匯出：OOM檢查點 | WorkingTask/cancel | 階段OOM文字 | OK |
| 批次處理：進度文字 | WorkingTask/cancel | 階段標籤 | OK |
| 批次處理：取消檢查點 | WorkingTask/cancel | 執行緒旗標 | OK |
| 批次處理：OOM檢查點 | WorkingTask/cancel | 階段OOM文字 | OK |

### G批次（15 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| 清單空Start行為 | batch流程/No Files To Process字串 | audit14B更正audit13判定理由:Start啟用,空清單點按跳No Files對話框(原版字串證據),非停用 | OK |
| 清單選取Remove啟用 | batch流程 | 同步 | OK |
| 全選清單 | batch流程 | Ctrl+A全選(audit19B實作;原誤稱ListBox原生) | OK |
| 清單刪除鍵 | batch流程 | 無證據未接;audit10B Delete移除所選(deleteSelectedPressed槽) | OK |
| 輸出路徑預覽 | batch流程 | folder+stem+格式 | OK |
| 衝突預檢 | batch流程 | 開始前掃描 | OK |
| 失敗續跑 | batch流程 | 單檔失敗續下一 | OK |
| 摘要成功/失敗計數 | batch流程 | Summary文字 | OK |
| 摘要Next停用 | batch流程 | 末頁 | OK |
| 批次設定持久化 | batch流程 | 六sel鍵 | OK |
| 批次縮放套用 | batch流程 | shrink模式 | OK |
| 批次透明套用 | batch流程 | transparency sel | OK |
| 批次顏色模式套用 | batch流程 | colormode sel | OK |
| 批次Auto類型 | batch流程 | classifyImageEx | OK |
| 批次Auto品質 | batch流程 | classifyImageEx(audit9B) | OK |

### U第十輪攻堅（42 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| Update按鈕位置/寬80/tooltip | exe strings/help/槽名 | Load頁footer,80寬,tooltip檢查軟體更新 | OK |
| Update點擊說明 | exe strings/help/槽名 | help:開預設瀏覽器官網檢查;本版明示不連原廠端點 | OK |
| Update網路檢查/下載 | exe strings/help/槽名 | 不做原廠端點(任務邊界) | 部分 |
| Update Alt-U mnemonic | exe strings/help/槽名 | (&U)掃描接通 | OK |
| Update Working/Help期間 | exe strings/help/槽名 | Help隱藏;Working導覽覆蓋 | OK |
| 語言選單項序 | exe strings/help/槽名 | About/Restore/Change Language三項,Update獨立鈕 | OK |
| 語言id順序0-4 | exe strings/help/槽名 | English/Français/Deutsch/Italiano/Español(audit10B修) | OK |
| 語言標題/標籤 | exe strings/help/槽名 | Application Language + Language/Langue/Sprache/Lingua/Idioma: | OK |
| 語言重啟提示五語 | exe strings/help/槽名 | 英/法/德/義/西原文行(audit10B修) | OK |
| 語言實際切換/重啟 | exe strings/help/槽名 | 單語繁中偏離,不可選 | 部分 |
| 語言鍵持久化 | exe strings/help/槽名 | language=zh-TW | OK |
| 語言對話框副作用 | exe strings/help/槽名 | audit10B移除資料夾寫入與自創batch_directory鍵 | OK |
| Compare pressed | exe strings/help/槽名 | showPaletteImage:round到最近調色盤色(audit10B修) | OK |
| Compare released | exe strings/help/槽名 | hidePaletteImage彈回原檢視 | OK |
| Compare Space鍵盤 | exe strings/help/槽名 | keydown顯示/keyup隱藏(audit10B) | OK |
| Compare tooltip | exe strings/help/槽名 | Compare the chosen palette to the image譯文 | OK |
| Compare Flexible停用 | exe strings/help/槽名 | updateComparePaletteButtonState對應停用 | OK |
| Compare不觸發重算 | exe strings/help/槽名 | 命令no-op,僅預覽 | OK |
| Seg工具再點deselect | exe strings/help/槽名 | 回Pan base mode(help,audit10B修) | OK |
| Seg Pan再點 | exe strings/help/槽名 | 維持Pan | OK |
| Seg Color取色後 | exe strings/help/槽名 | 回previously selected tool(help,audit10B修) | OK |
| Seg Color透明處 | exe strings/help/槽名 | 無色可取,維持Color工具 | OK |
| Seg工具勾選同步 | exe strings/help/槽名 | deselect/回上一工具皆同步orange勾選 | OK |
| Seg工具快捷鍵A/D/F/X/C | exe strings/help/槽名 | accelerator同按鈕路徑含deselect | OK |
| 批次Delete鍵 | exe strings/help/槽名 | deleteSelectedPressed槽,移除所選(audit10B) | OK |
| 批次Delete處理中 | exe strings/help/槽名 | g_batchRunning守衛不刪 | OK |
| 批次Browse持久化 | exe strings/help/槽名 | export_directory寫入(audit10B修) | OK |
| 批次/單圖資料夾同步 | exe strings/help/槽名 | Browse/killfocus雙欄同步(audit10B修) | OK |
| batch_directory鍵 | exe strings/help/槽名 | 原版不存在,已移除(audit10B修) | OK |
| Alt-E Bitmap Export | exe strings/help/槽名 | Alt-E命中disclosure標題切換展開/收合(audit11B更正audit10聚焦寬度欄) | OK |
| Palette雙擊拒絕覆寫 | exe strings/help/槽名 | 不前進留Palette(audit10B修) | OK |
| Palette雙擊套用成功 | exe strings/help/槽名 | 前進依來源(processNextPress) | OK |
| Wizard Next Auto | exe strings/help/槽名 | applyPreset重算後goAfterWork Review/Export(audit10B修) | OK |
| Wizard Next Auto Skip | exe strings/help/槽名 | 重算後直達Export | OK |
| Wizard Next Auto取消Working | exe strings/help/槽名 | 回觸發頁不進目的地 | OK |
| 精靈點選即前進複核 | exe strings/help/槽名 | Type/Transparency/Color/Quality/Mode五處 | OK |
| 精靈Back條件頁複核 | exe strings/help/槽名 | alpha/自訂/來源分支 | OK |
| 進階dirty Revert/Update複核 | exe strings/help/槽名 | 導覽換鈕,快照還原/重算不跳頁 | OK |
| Saved fastForward複核 | exe strings/help/槽名 | 直達Export Adv | OK |
| RecentBasic固定調色盤複核 | exe strings/help/槽名 | 只用顏色數 | OK |
| Reset關圖複核 | exe strings/help/槽名 | closes current image | OK |
| 持久化鍵名證據複核 | exe strings/help/槽名 | 44鍵逐一對exe strings,10自創鍵更正判定 | OK |

### U2第十一輪攻堅（55 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U2 ExportBitmap頁id | 頁定義movl $0x14;Working $0x15;help空字串0xb8593 | 頁id20/21坐實;我方無獨立頁,widget在Export頁 | 部分 |
| U2 Bitmap disclosure標題 | help disclosure groupbox;bitmap_save/open圖 | 標題改按鈕▶/▼切換(audit11B) | OK |
| U2 Bitmap收合隱藏控件 | custom_groupbox expanded屬性 | 收合隱藏尺寸/寬高/縮放/瀏覽/儲存/快捷 | OK |
| U2 Bitmap展開還原控件 | expanded=true stylesheet | 展開全顯示 | OK |
| U2 classic expanded鍵 | bitmap_size_widget設定鍵 | 切換即寫+啟動還原(audit11B) | OK |
| U2 adv expanded鍵 | adv_bitmap_size_widget設定鍵 | Export adv來源分開狀態(audit11B) | OK |
| U2 expanded缺鍵預設 | 無證據 | 預設展開保留舊行為,標推定 | 部分 |
| U2 Restore清expanded | resetEverything清設定 | 刪兩鍵+狀態回展開(audit11B) | OK |
| U2 Alt-E切換 | Bitmap &Export mnemonic | 命中標題BM_CLICK切換(audit11B) | OK |
| U2 Alt-E Help期間 | Help取代sidebar | 不聚焦隱藏寬度欄(audit11B守衛) | OK |
| U2 SaveSettings不隨收合 | adv_save_settings_container獨立鍵 | 儲存設定鈕收合時仍顯示 | OK |
| U2 疑難排解鈕不隨收合 | wp_single_save Troubleshooting段 | 收合時仍顯示 | OK |
| U2 Bitmap格式PNG | Portable Network Graphics字串 | encoder image/png | OK |
| U2 Bitmap格式JPG | Joint Photography Experts Group字串 | encoder image/jpeg(audit11B) | OK |
| U2 Bitmap格式BMP | Bitmap格式名字串 | encoder image/bmp(audit11B) | OK |
| U2 Bitmap格式TIF | Tagged Image Format字串 | encoder image/tiff(audit11B) | OK |
| U2 Bitmap未知副檔名 | tryBitmapSave | 警告擋下(audit11B) | OK |
| U2 Bitmap透明非PNG | Please choose PNG字串 | 擋下提示改PNG(audit11B) | OK |
| U2 Bitmap Sa&ve標籤 | Sa&ve字串 | 儲存(&V)非僅PNG(audit11B) | OK |
| U2 Bitmap目錄/檔名欄 | Bitmap Directory/Filename字串;QuickSave式widget | 瀏覽+存檔對話框代行,無就地欄 | 部分 |
| U2 QuickSave disclosure | classic/adv_quick_save_widget鍵;help disclosure | 常駐展開未切換 | 部分 |
| U2 Drag disclosure | classic/adv_drag_result鍵 | 常駐展開未切換 | 部分 |
| U2 ExportOptions disclosure | classic/adv/batch_export_options_widget鍵 | 常駐展開未切換 | 部分 |
| U2 RecentDirs disclosure鍵 | most_recent_dirs_widget鍵;help disclosure | audit12B切換寫鍵+啟動還原+Restore清鍵,列已就地展開(audit11A) | OK |
| U2 RecentFiles disclosure鍵 | most_recent_files_widget鍵 | audit12B切換寫鍵+啟動還原+Restore清鍵 | OK |
| U2 BatchRecentDirs鍵 | batch_most_recent_dirs_widget鍵 | audit12B行為+12A就地展開,expanded鍵寫/還原/Restore清除 | 部分 |
| U2 MRUSettings disclosure鍵 | mru_settings_widget鍵 | audit12B切換寫鍵+啟動還原+Restore清鍵 | OK |
| U2 AdvSettingsToggle鍵 | adv/batch_adv_settings_toggle_widget鍵 | 選單代行未持久化expanded | 部分 |
| U2 AdvSaveSettingsContainer鍵 | adv_save_settings_container鍵 | 按鈕代行未持久化expanded | 部分 |
| U2 Update URL參數 | update_check?version=1.21&platform=pc字串 | 不連原廠端點(邊界),文案明示 | 部分 |
| U2 accepted_major_version鍵 | 設定鍵字串 | 未寫入(不做授權/更新接受流程) | 缺口 |
| U2 accepted_minor_version鍵 | 設定鍵字串 | 未寫入 | 缺口 |
| U2 Update瀏覽器開啟 | help launches default browser | 不開啟原廠站,資訊框代行 | 部分 |
| U2 Update僅Load頁 | help Load頁段;footer鈕 | page0顯示,Help/Working隱藏 | OK |
| U2 語言選單多語標籤 | Change Language/Langue/Sprache/Lingua/Idioma | 選單已含多語尾綴(audit11B) | OK |
| U2 語言accept/reject | Cancel+accept()/reject()槽 | OK/Cancel(audit11B) | OK |
| U2 語言開啟不寫入 | 對話框語意 | 移除開啟即寫language(audit11B) | OK |
| U2 語言Cancel無副作用 | reject槽 | 取消不改設定(audit11B) | OK |
| U2 language_id屬性 | moc language_id/setCurrentLanguageId | 無對應屬性,單語 | 部分 |
| U2 Language/code鍵 | Language+code字串 | 寫language=zh-TW自創值,無code鍵 | 部分 |
| U2 vmqt_翻譯資源 | vmqt_+語言碼字串 | 無翻譯資源,繁中寫死 | 部分 |
| U2 語言重啟實際行為 | restart提示五語 | 不重啟,僅提示 | 部分 |
| U2 Next無圖Load | Next停用/buttonStatus | 加速鍵亦擋(audit11B) | OK |
| U2 Next無圖WizardAuto | Auto單擊完成help | Enter/Alt-N不直達Review(audit11B修) | OK |
| U2 Next無圖WizardBasic/Adv | 流程分支 | 加速鍵擋(audit11B) | OK |
| U2 Next無圖Type/Trans/Color | 條件頁分支 | 加速鍵擋(audit11B) | OK |
| U2 Next無圖Palette/Quality/Review | 流程分支 | 加速鍵擋(audit11B) | OK |
| U2 Next無圖Adv三頁 | 進階分支 | 加速鍵擋,不進ExportAdv(audit11B) | OK |
| U2 Next無圖Trouble | goToTroubleShootingPage | 加速鍵擋(audit11B) | OK |
| U2 Next批次無單圖 | 批次獨立線 | 批次三頁Next不受守衛影響 | OK |
| U2 Back無圖Load | Back停用 | 加速鍵handler no-op | OK |
| U2 StartPage清extra狀態 | help Return to Load | page0,extra殘留不影響顯示/導覽 | 部分 |
| U2 ModeChoice無圖 | Wizard Mode頁 | 選模式不前進,Next守衛擋 | OK |
| U2 Ctrl-S無結果 | Cannot Save字串 | 資訊框擋 | OK |
| U2 Ctrl-O處理中 | Cannot Open While Processing | 資訊框擋 | OK |

### U3第十二輪攻堅+新域（95 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U3 拖放單檔起始頁無圖 | help Drag&Drop/blockDrops | Working→Wizard Mode | OK |
| U3 拖放單檔起始頁有圖無編輯 | help starts over clearing unsaved | 直接換圖重啟精靈 | OK |
| U3 拖放單檔有分割/調色盤編輯 | Overwrite Segmentation/Palette Edits字串 | confirmReplace確認,取消留原圖 | OK |
| U3 拖放單檔非起始頁確認Yes | Images only start page/Return to Start字串 | 回Load載入→Wizard | OK |
| U3 拖放單檔非起始頁確認No | 同上 | 留原頁不載入 | OK |
| U3 拖放多檔起始頁 | add these images複數 | 進批次清單 | OK |
| U3 拖放多檔非起始頁確認/取消 | Return to Start字串 | Yes進批次/No留原頁 | OK |
| U3 拖放多檔批次頁 | addImageFilenames | 加清單不載入單圖 | OK |
| U3 拖放處理中 | blockDrops/help except during processing | 靜默擋下不跳對話框 | OK |
| U3 拖放批次處理中 | blockDrops | 靜默擋下 | OK |
| U3 拖放不支援副檔名單檔 | File extension not recognized字串 | 警告框不換圖 | OK |
| U3 拖放不支援副檔名多檔 | File extension(s) not recognized字串 | audit12B分類訊息(副檔名無法辨識) | OK |
| U3 拖放重複檔批次 | already added ignored字串 | audit12B分類訊息(已加入忽略) | OK |
| U3 拖放混合重複+不支援 | 兩字串 | audit12B混合訊息 | OK |
| U3 拖放資料夾單一 | 無證據 | 副檔名警告;原版是否掃描資料夾無證據不編造 | 部分 |
| U3 拖放不存在檔 | Failed To Open字串 | 警告/批次失敗計數 | OK |
| U3 拖放Help開啟時 | Help取代sidebar | 關Help後確認/載入;取消確認時Help已關 | 部分 |
| U3 拖放過大圖 | Your image is %1x%2字串 | 縮小/原尺寸/取消三選 | 部分 |
| U3 剪貼簿無圖按鈕停用 | help entire button disabled | 停用+無圖佔位 | OK |
| U3 剪貼簿有圖縮圖 | updateClipboardPixmap/90x58 | 縮圖啟用 | OK |
| U3 剪貼簿過大佔位 | W*H>2000000反組譯 | 佔位啟用 | OK |
| U3 剪貼簿變更通知 | dataChanged槽 | WM_CLIPBOARDUPDATE刷新 | OK |
| U3 貼上DIB 24/32 | QImage DIB | 通用解碼分類重啟精靈 | OK |
| U3 貼上DIB 1/4/8/16 | QImage | 調色盤/bitfields解碼 | OK |
| U3 貼上HDROP單檔 | clipboard檔案 | loadImage路徑含確認/分類 | OK |
| U3 貼上HDROP多檔 | help單數bitmap | 只取第一檔 | 部分 |
| U3 貼上無圖觸發 | No image on clipboard推定 | 資訊框 | OK |
| U3 貼上處理中 | Cannot Open While Processing | 資訊框擋 | OK |
| U3 貼上過大取消 | oversize字串 | 取消不誤報無圖 | 部分 |
| U3 貼上換圖編輯確認 | Overwrite Edits字串 | 確認後才貼 | OK |
| U3 貼上後來源標籤 | [From clipboard]/clipboard.png字串 | 標籤剪貼簿圖片,QuickSave stem同 | 部分 |
| U3 剪貼簿文字/HTML | 無圖 | 按鈕停用 | OK |
| U3 剪貼簿CF_BITMAP合成DIB | Windows合成 | CF_DIB路徑 | OK |
| U3 複製結果到剪貼簿 | copyToClipboard槽屬授權/錯誤報告脈絡 | 無結果複製功能,證據歸屬未明不做 | 部分 |
| U3 開啟壞檔 | Failed to Open字串 | 警告留原頁 | OK |
| U3 開啟不存在檔 | Failed To Open字串 | 警告 | OK |
| U3 開啟不支援副檔名 | extension not recognized | 警告 | OK |
| U3 處理中開啟 | Cannot Open While Processing | 資訊框 | OK |
| U3 處理中存檔 | Cannot Save While Processing | 資訊框 | OK |
| U3 無結果存檔 | No Vectorized result字串 | 資訊框 | OK |
| U3 存檔寫入失敗 | Could not open file for writing | 警告含路徑 | OK |
| U3 存檔覆寫來源 | Cannot Overwrite Source推定 | 擋下 | OK |
| U3 QuickSave空檔名 | Filename empty推定 | 警告擋 | OK |
| U3 QuickSave非法字元 | invalid filename推定 | 警告擋 | OK |
| U3 QuickSave資料夾不存在 | 目錄流程 | 詢問建立 | OK |
| U3 批次無檔案開始 | No Files To Process字串 | 資訊框 | OK |
| U3 批次全衝突Skip | None can be processed字串 | 不處理提示 | OK |
| U3 批次單檔失敗續跑 | batch log證據 | 失敗計數續下一檔 | OK |
| U3 批次加入空資料夾 | Failed To Add File(s)脈絡 | audit12B專屬警告(原靜默) | OK |
| U3 批次AddImages選太多檔 | 對話框錯誤路徑 | audit12B緩衝65536+FNERR提示(原8192靜默) | OK |
| U3 Bitmap透明選非PNG | Please choose PNG字串 | 擋下提示 | OK |
| U3 Bitmap未知副檔名 | tryBitmapSave | 警告擋 | OK |
| U3 OOM | Out of memory/will now close字串 | 保留舊結果不關閉(刻意偏離) | 部分 |
| U3 設定名非法/覆寫 | Change Settings Label/Overwrite Settings | 警告/確認 | OK |
| U3 Working取消一般重算 | cancelTask/cancelledTask槽 | 回觸發頁保留舊結果 | OK |
| U3 Working取消目的地型 | cancelledTask | 忽略afterWork不跳目的地 | OK |
| U3 Working取消載入 | cancelledTask | 回Load不進Wizard | OK |
| U3 Working雙擊取消 | Cancelling字串 | 取消中停用鈕,冪等 | OK |
| U3 Esc取消Working | &Cancel | 同取消鈕 | 部分 |
| U3 批次取消Working鈕 | cancelPressed | batchCancel+取消中 | OK |
| U3 批次取消批次頁鈕 | cancel槽 | 同旗標 | OK |
| U3 批次取消摘要 | batch log | 摘要未處理計數 | OK |
| U3 關窗Working中 | close流程 | 取消+完成後自動關 | OK |
| U3 關窗批次中 | close流程 | 取消+完成後自動關 | OK |
| U3 對話框取消開啟 | QDialog reject | 留原頁 | OK |
| U3 對話框取消另存 | reject | 不寫檔 | OK |
| U3 prompt Esc/X取消 | QInputDialog慣例 | 無副作用 | OK |
| U3 語言對話框Cancel | reject槽 | 無副作用(audit11B) | OK |
| U3 覆寫確認No | Overwrite字串 | 不覆寫留原狀 | OK |
| U3 過大圖Cancel | oversize對話框 | 不載入留原圖 | 部分 |
| U3 BatchRecent逐列Browse | help:open file dialog in each directory | audit12B batchBrowseImages逐列開該目錄多選對話框(12A就地列) | OK |
| U3 BatchRecent加入資料夾掃描 | 原版批次頁無Add Folder鈕(help僅Add Images+Recent) | 12A移除無證據小鈕改Recent toggle,B域掃描行為隨之移除 | OK |
| U3 BatchRecent空清單 | No items in list字串 | 灰字清單中沒有項目 | OK |
| U3 BatchRecent目錄已不存在 | 錯誤路徑 | 對話框不設初始目錄,仍可選 | 部分 |
| U3 BatchAddImages初始目錄 | current_directory鍵 | audit12B初始=current_directory | OK |
| U3 Batch加入成功更新RecentDirs | mru_directories鍵 | audit12B推入目錄+saveRecent | OK |
| U3 Batch加入成功更新current_directory | current_directory鍵 | audit12B寫入 | OK |
| U3 Batch加入全失敗不更新Recent | MRU語意 | 不推入 | OK |
| U3 MRU dirs expanded持久化 | most_recent_dirs_widget鍵 | audit12B寫/還原/Restore清 | OK |
| U3 MRU files expanded持久化 | most_recent_files_widget鍵 | audit12B寫/還原/Restore清 | OK |
| U3 MRU settings expanded持久化 | mru_settings_widget鍵 | audit12B寫/還原/Restore清 | OK |
| U3 MRU expanded缺鍵預設 | 無證據 | 預設收合保留舊行為標推定 | 部分 |
| U3 Saved刪除同步批次引用 | Saved列行為一致性 | audit12B清g_batchAdvName | OK |
| U3 Saved改名同步批次引用 | 同上 | audit12B更新g_batchAdvName | OK |
| U3 Saved play批次留批次 | help replay | 套用留批次 | OK |
| U3 Saved fastForward批次 | help proceeds to export(單圖) | 批次留批次套用 | 部分 |
| U3 Saved列就地形態 | SettingsLineItem stylesheet | 選單代行,列版面留A域 | 部分 |
| U3 Flatten首次進入分析 | help:upon viewing first time analyzes | 無算法不標推薦 | 缺口 |
| U3 Flatten Recommended鍵 | recommended_flatten_image_mode鍵 | audit15B 全域+Saved存讀已接,未算不寫0 | 部分 |
| U3 Flatten hover預覽 | help hover preview | hover壓平預覽 | OK |
| U3 ExportBitmap獨立頁進入 | 頁id20/help空 | disclosure切換為證據,獨立頁路徑無證據 | 部分 |
| U3 Update瀏覽器開啟 | help launches default browser | 不連原廠端點(邊界) | 部分 |
| U3 Update accepted版本鍵 | accepted_major/minor_version鍵 | 未寫入(不做授權流程) | 缺口 |
| U3 語言實際切換 | language_id/vmqt_證據 | 單語繁中偏離 | 部分 |
| U3 語言accept寫入 | accept槽 | OK不寫語言值(單語) | 部分 |

### U4第十三輪攻堅+新域（72 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U4 Flatten算法分離 | detectFlattenImageMode僅moc字串,無lea xref | 算法在未分離函式,不自創啟發式 | 缺口 |
| U4 Flatten Recommended鍵序列化 | 存0x140057dcf/讀0x140058758設定欄位 | audit15B 存讀已接(struct offset0xb0/缺鍵預設0證據) | 部分 |
| U4 Flatten hover預覽複核 | hoveredWithButtonId/help | hover壓平預覽不改選取 | OK |
| U4 Flatten點選前進複核 | WizardButton help | 選取+Working→Color | OK |
| U4 Flatten自訂色不前進 | CustomFlattenColorWidget | 選色/快色/滴管留頁重算,Next前進 | OK |
| U4 ExportBitmap頁id20定義 | movl $0x14@0x140012262,help空字串 | disclosure切換承接 | 部分 |
| U4 ExportBitmap進入分派 | 全text cmp $0x14搜尋 | 無頁面分派引用,路徑無證據不編造跳頁 | 部分 |
| U4 ExportBitmap Working id21 | movl $0x15@0x14001231c | Working覆蓋頁對應 | OK |
| U4 Update URL參數複核 | update_check?version/platform字串 | 不連原廠端點(邊界) | 部分 |
| U4 Update accepted鍵 | accepted_major/minor/eula存讀引用0x140064d54起 | 不做授權/更新接受流程未寫入 | 缺口 |
| U4 語言language_id/vmqt_ | moc屬性+vmqt_ lea 0x1400328b5 | 單語繁中偏離 | 部分 |
| U4 語言對話框accept/reject複核 | accept()/reject()槽 | OK/Cancel,開啟不寫入 | OK |
| U4 transparent鍵更正 | lea 0x140015e2f動態屬性 | 非設定鍵,原缺口誤判更正 | OK |
| U4 mru_file_details存讀 | 0x14003b52c/0x140047fb5 | 未存,格式未分離 | 缺口 |
| U4 mru_file_icon逐檔 | 0x14003b5b3迴圈/0x14004822f | 未存縮圖 | 缺口 |
| U4 mrs_directories獨立清單 | 存0x14003b564/讀0x140047e42,欄位+0x2e0異於mru+0x310 | audit13B新增g_mrsDirs持久化 | OK |
| U4 DirBrowse Mrs選單 | DirBrowseAndOpenWidget/updateMrsMenu/updateDirFromMrs槽 | audit13B Quick/Bmp Browse選單改Mrs清單(原誤用載入MRU) | OK |
| U4 Mrs加入時機 | updateMrsMenu語意(推定:成功儲存目錄) | audit13B QuickSave/SaveAs/Bitmap/批次成功加入,上限10推定 | 部分 |
| U4 Mrs選取同步 | updateDirFromMrs(QAction*) | audit13B選取同步exp+batch兩欄+export_directory | OK |
| U4 Mrs Restore清除 | resetEverything清MRU | audit13B清清單+刪鍵 | OK |
| U4 狀態列URL | status_bar/<a href>/vectorMagicUrlClicked槽 | 不掛原廠連結(邊界) | 缺口 |
| U4 狀態列zoom% | updateZoomMessage(qreal)槽 | 右側zoom%+v1.0(A域繪製) | OK |
| U4 視窗標題載入 | updateWindowTitle槽 | 載入顯示檔名,Reset/Restore回預設(audit13B補Restore) | OK |
| U4 格式鈕同步批次 | export_format單一鍵/batchExportFormatChanged槽 | audit13B格式鈕寫batch_format_sel+同步批次下拉(原漏) | OK |
| U4 批次格式反向同步 | 同上 | audit13B批次下拉同步格式鈕+檔名副檔名(原漏) | OK |
| U4 格式檔名空stem | ensureFilenameValid槽 | audit13B空stem不產生".svg" | OK |
| U4 SaveAs成功同步 | exportDirectoryChanged槽 | audit13B同步兩目錄欄/格式三處+Mrs(原僅寫登錄) | OK |
| U4 QuickSave成功同步 | 同上 | audit13B同步batch欄/格式+Mrs | OK |
| U4 Bitmap匯出成功同步 | tryBitmapSave槽 | audit13B同步兩目錄欄+Mrs | OK |
| U4 批次選夾同步 | batchExportDirectoryChanged槽 | audit13B同步單圖欄+Mrs | OK |
| U4 Bitmap寬高scale鍵 | scale鍵/setBitmapExportScale槽 | audit13B寬高編輯寫scale鍵(原僅scale欄) | OK |
| U4 設定預設名 | "Settings %1"字串+checkNewName槽 | audit13B預設"設定 N"取未使用編號(原固定預設1撞名) | OK |
| U4 設定名驗證 | checkNewName槽 | audit13B首尾空白/點名拒絕 | OK |
| U4 Restore批次Recent展開 | batch_most_recent_dirs_widget鍵 | audit13B清g_mruOpen[3](原刪鍵未清狀態) | OK |
| U4 Restore格式鈕 | resetEverything | audit13B格式鈕回SVG(原殘留) | OK |
| U4 Restore導覽殘留 | resetEverything | audit13B清extra/advPage/batchPage/exportFromAdv/reviewFromTrouble/advDirty | OK |
| U4 Restore標題/hover/compare | resetEverything | audit13B清標題/hover/compare/palList/flatEye | OK |
| U4 Start導覽殘留 | startOver槽/help回Load | audit13B清extra/exportFromAdv/reviewFromTrouble/palSel | OK |
| U4 Reset導覽殘留 | help closes current image | audit13B清extra/來源旗標/compare | OK |
| U4 advDirty套用後清除 | captureAdvSnap基準語意 | audit13B finishWork成功清dirty(原Back仍換Revert) | OK |
| U4 調色盤離頁取消取色 | leavingPaletteWizardPage槽 | audit13B Back/Next/雙擊/Start清palSel(原殘留滴管) | OK |
| U4 精靈Load→Mode複核 | 22頁/help | 載入Working→Wizard Mode,Back→Load | OK |
| U4 精靈Mode三分支複核 | Single-click help | Auto→Review/Export,Basic→Type,Adv→AdvPalette | OK |
| U4 精靈Type alpha分支複核 | 條件頁 | alpha→Transparency否則Color | OK |
| U4 精靈Transparency→Color複核 | 流程 | 點選/Next皆→Color | OK |
| U4 精靈Color自訂分支複核 | 流程 | 自訂→Palette,兩色/無限→Quality | OK |
| U4 精靈Palette來源複核 | 來源追蹤 | Color/Review/Adv/疑難Back-Next依來源 | OK |
| U4 精靈Quality Skip複核 | skip_trouble_shooting鍵 | Skip開→Export,關→Review | OK |
| U4 精靈Review Done複核 | Done Reviewing字串 | →Export,Back→Quality/疑難 | OK |
| U4 精靈Export末頁複核 | buttonStatusChanged | Next停用,Back依來源 | OK |
| U4 精靈Adv三頁複核 | 拆頁 | Palette→Segmentation→Smoothing→ExportAdv | OK |
| U4 精靈Adv dirty複核 | help Revert/Update取代導覽 | dirty換鈕,套用後audit13B清dirty | OK |
| U4 精靈Batch三頁複核 | 拆頁 | Processing↔Settings↔Summary | OK |
| U4 精靈Working取消複核 | cancelledTask槽 | 回觸發頁不進目的地 | OK |
| U4 精靈Start/Reset複核 | Sta&rt/&Reset字串 | 非Load回Load,Load關圖 | OK |
| U4 表單Import/Paste/Batch複核 | moc槽/help | 處理器+停用同步 | OK |
| U4 表單MRU四清單複核 | ToggleGroupBox/expanded鍵 | 展開/清除列/列動作+持久化 | OK |
| U4 表單Type/Detail點選複核 | WizardButton help | 點選即前進,Review細節不前進 | OK |
| U4 表單Palette增刪選複核 | addColor/deleteSelectedColor槽 | 上限24/下限2/選取同步 | OK |
| U4 表單Export欄位複核 | ensureFilenameValid/directoryChanged槽 | killfocus驗證+兩欄同步 | OK |
| U4 表單Bitmap尺寸耦合複核 | updateFromWidth/Height/Scale槽 | W/H/Scale耦合+快捷1-4x | OK |
| U4 表單Adv群控件複核 | advChanged/auto_*鍵 | dirty/auto排程/Revert快照 | OK |
| U4 表單Batch清單複核 | deleteSelectedPressed槽 | 多選/Delete/Remove停用同步 | OK |
| U4 表單Seg/Bg工具複核 | 工具名快捷鍵/help | deselect/回上一工具/undo同步 | OK |
| U4 表單Help歷史複核 | backward/forwardAvailable槽 | Back/Next/Contents/Close | OK |
| U4 表單圖層/導覽複核 | floating toolbar證據 | 按住彈回/方向/zoom | OK |
| U4 新域BrowseToSamples | browseToSamples槽/Browse to Samples字串 | 授權對話框脈絡,不做 | 部分 |
| U4 新域openFolder | openFolder()/openFolder(int)槽 | ShowExportFolder/QuickBrowse總管已承接 | OK |
| U4 新域clearMru | clearMruFiles/clearMruSettings槽 | MRU清除列+Restore承接 | OK |
| U4 新域deleteImageRecords | deleteImageRecord(s)槽 | 批次清單Remove/Clear承接,縮圖刪未做 | 部分 |
| U4 新域oversize雙文案 | Large time/Too large memory兩字串+%1x%2(Recommended) | 現行三選一,尺寸清單形態未分離 | 部分 |
| U4 新域Directory不存在 | Directory Does Not Exist字串 | QuickSave詢問建立承接 | OK |

### U5第十四輪攻堅+新域（116 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U5 Flatten算法分離 | detectFlattenImageMode僅moc字串無lea xref | 算法未分離,不自創啟發式 | 缺口 |
| U5 Flatten Recommended鍵 | recommended_flatten_image_mode存0x140057dcf/讀0x140058758 | audit15B 存讀+Recommended標示已接;偵測值未算 | 部分 |
| U5 Flatten hover預覽 | hoveredWithButtonId/help | hover壓平預覽不改選取 | OK |
| U5 Flatten點選前進 | WizardButton help | 選取+Working→Color | OK |
| U5 ExportBitmap獨立頁id20 | movl $0x14定義/help空/cmp $0x14無分派 | disclosure切換承接,進入路徑無證據 | 部分 |
| U5 disclosure classic_quick_save_widget | 鍵存讀配對(0x14006444c/0x1400685d0序列) | 常駐展開未切換未持久化 | 部分 |
| U5 disclosure adv_quick_save_widget | 同上鍵序列 | 常駐展開未切換未持久化 | 部分 |
| U5 disclosure classic_drag_result | exe鍵字串 | 常駐展開未切換未持久化 | 部分 |
| U5 disclosure adv_drag_result | exe鍵字串 | 常駐展開未切換未持久化 | 部分 |
| U5 disclosure classic_export_options_widget | 鍵序列0x1400c34ae起 | 常駐展開未切換未持久化 | 部分 |
| U5 disclosure adv_export_options_widget | 鍵序列 | 常駐展開未切換未持久化 | 部分 |
| U5 disclosure batch_export_options_widget | 鍵序列 | 批次無對應展開區 | 部分 |
| U5 disclosure adv_settings_toggle_widget | 鍵序列 | 選單代行未持久化expanded | 部分 |
| U5 disclosure batch_adv_settings_toggle_widget | 鍵序列 | 選單代行未持久化expanded | 部分 |
| U5 disclosure adv_save_settings_container | exe鍵字串 | 按鈕代行未持久化expanded | 部分 |
| U5 disclosure存讀函式配對 | save 0x140064434起/load 0x1400685b8起逐鍵 | 十鍵存讀坐實,缺鍵預設值未分離 | 部分 |
| U5 mru_file_details | 存0x14003b52c/讀0x140047fb5 | 格式未分離未存 | 缺口 |
| U5 mru_file_icon逐檔 | mru_file_icon_%1迴圈 | 縮圖未存 | 缺口 |
| U5 oversize Large分支選項 | 0x140046eed文案+Leave unchanged(0x1400bbdff)+%1x%2(Recommended)(0x1400bbe0f) | 現行Yes縮小/No保持/Cancel三選,選項形態不同 | 部分 |
| U5 oversize TooLarge分支選項 | 0x140047331文案+%1x%2(0x1400bbd96)+Recommended,無Leave unchanged | 現行仍可選No保持原尺寸,與原版分支不符 | 部分 |
| U5 oversize觸發門檻 | cmp $0x186a00 @0x140046e80 | 1,600,000像素門檻一致 | OK |
| U5 oversize記憶體分支判準 | cmp %edi,%eax @0x140046ea4,eax來源函式未分離 | 雙文案分支判準未還原 | 部分 |
| U5 oversize對話框形態 | signal emit 0x140082f40(id15,bool+三QString) | GUI槽接收端形態未分離,MessageBox代行 | 部分 |
| U5 Update網路檢查 | update_check URL/help launches browser | 不連原廠端點(邊界) | 部分 |
| U5 accepted版本/EULA鍵 | accepted_major/minor/eula存讀引用 | 不做授權流程未寫入 | 缺口 |
| U5 語言實際切換 | language_id/vmqt_ lea 0x1400328b5 | 單語繁中偏離 | 部分 |
| U5 狀態列URL連結 | status_bar/<a href>/vectorMagicUrlClicked槽 | 不掛原廠連結(邊界) | 缺口 |
| U5 Saved Advanced列形態 | SettingsLineItem stylesheet | 選單代行,列版面屬A域 | 部分 |
| U5 疑難排解內容 | goToTroubleShootingPage/TroubleShootingItem | 選項推定(A域平行進行中) | 部分 |
| U5 批次縮圖清單 | Please wait佔位字串 | 文字清單代行 | 部分 |
| U5 Export檔名completer | help:auto-completion+輸入..或C:\導覽 | audit16B ..與磁碟根導覽已接;auto-completion清單仍無 | 部分 |
| U5 QuickSave預設目錄 | help:same directory as input file | audit16B finishLoadImage重置exp/batch資料夾欄+export_directory為輸入目錄(根目錄保留C:\) | OK |
| U5 QuickSave成功綠色指示 | help:green indicator left of save button,briefly | 標籤在下方顯示5秒,位置不同 | 部分 |
| U5 Bitmap widget目錄檔名欄 | help:同QuickSave widget+尺寸欄 | 瀏覽+存檔對話框代行,無就地目錄/檔名欄 | 部分 |
| U5 面板/Help鍵盤捲動 | QScrollArea/QTextBrowser | Tab/滾輪,無捲軸鍵 | 部分 |
| U5 Default Adv重啟重置vs adv鍵 | help vs adv_*鍵存讀 | 鍵持久化,help衝突列明 | 部分 |
| U5 Drag暫存檔關閉移除 | help:temporary file removed when program closes | audit14B追蹤g_dragTempFiles,WM_DESTROY刪除(原遺留) | OK |
| U5 Drag雙擊預設程式開啟 | help double click icon | writeDragTempFile+ShellExecute | OK |
| U5 Minimize on drag形態 | help:shrink down to just the title bar | audit14B縮至標題列高(原SW_MINIMIZE到工作列) | OK |
| U5 Minimize on drag還原 | help同上 | audit14B SetWindowPlacement還原位置/最大化 | OK |
| U5 Drag縮小minmax放行 | WM_GETMINMAXINFO最小高600 | audit14B g_dragShrunk時放行高度 | OK |
| U5 主Export Browse目錄同步 | exportDirectoryChanged槽/共用export_directory | audit14B id290主Browse同步批次欄(原四路徑漏此路) | OK |
| U5 NAV fit滑桿同步 | zoom slider/updateZoomMessage槽 | audit14B NAV1同步slider pos101(原殘留舊pos滾輪跳回) | OK |
| U5 NAV center 100%滑桿同步 | help zoom to 100%+center | NAV3 zoom=1+pan歸零+slider101 | OK |
| U5 zoom語意fit與100% | help zoom100%/fit為兩鈕,slider 0.2-24x | g_zoom=1同時表fit與狀態列100%,語意合併 | 部分 |
| U5 WM_VSCROLL非zoom守衛 | 批次紀錄EDIT WS_VSCROLL | audit14B僅g_zoomSlider改zoom(原捲紀錄改zoom) | OK |
| U5 WM_HSCROLL非slider守衛 | trackbar通知語意 | audit14B僅基本/進階slider觸發重算 | OK |
| U5 WM_TIMER未知id守衛 | timer1重算/timer2提示隱藏 | audit14B未知id不觸發重算 | OK |
| U5 SaveAs剪貼簿空stem | ensureFilenameValid/空stem不產生.svg(audit13B) | audit14B stem空改result(原def=.svg) | OK |
| U5 SaveAs點檔名stem | 同上 | stem空同改result | OK |
| U5 MRU檔案大小寫去重 | Windows路徑不分大小寫/batchListContains icmp | audit14B addRecent icmp去重 | OK |
| U5 MRU目錄大小寫去重 | 同上 | audit14B icmp去重 | OK |
| U5 Mrs目錄大小寫去重 | mrs_directories/updateMrsMenu槽 | audit14B icmp去重 | OK |
| U5 批次Recent目錄大小寫去重 | mru_directories鍵 | audit14B batchAddFiles icmp去重 | OK |
| U5 設定名存在大小寫 | 登錄值名不分大小寫 | audit14B settingNameExists icmp(原異大小寫繞過覆寫確認且撞值) | OK |
| U5 設定改名僅大小寫 | 同上 | audit14B僅更新清單大小寫,不走刪除覆寫路徑(原會刪自己值) | OK |
| U5 設定預設名大小寫 | Settings %1/checkNewName槽 | audit14B未使用編號以icmp判定 | OK |
| U5 prompt modal WM_QUIT | QDialog accept/reject語意 | audit14B modal迴圈重post WM_QUIT(原吞掉無法結束) | OK |
| U5 prompt Enter/Esc | enterPressed/reject槽 | Enter確定/Esc取消 | OK |
| U5 換圖已儲存提示清除 | imageChanged/resetVmController | audit14B finishLoadImage清g_expSavedVisible | OK |
| U5 換圖hover/compare清除 | hoveredWithButtonId/showPaletteImage | audit14B刪hover/compare bitmap+compareHeld | OK |
| U5 換圖調色盤hover清除 | cellHovered槽 | audit14B清palHover/listHover/listScroll/transHover | OK |
| U5 批次Start空清單 | No Files To Process字串 | Start啟用,空清單點按跳對話框(更正audit13理由) | OK |
| U5 批次Next空清單 | Batch三頁流程 | Next進Settings不擋 | OK |
| U5 格式按鈕建立狀態 | Formats button help | g_expFmtBtn[5]從未建立(null守衛),handler293-297不可達,下拉代行 | 部分 |
| U5 Formats下拉按鈕 | help formats button select format | 格式ComboBox代行,無Formats按鈕形態 | 部分 |
| U5 View切換按鈕 | 圖層B/V help | g_viewBtn恆隱藏死控件,圖層鈕代行 | 部分 |
| U5 Step2調色盤頁可達性 | 22頁流程 | step2無任何跳轉進入,死頁(autoColors/slider控件) | 部分 |
| U5 Preprocess勾選可見性 | Quality頁三選項 | 勾選恆隱藏僅供引擎狀態 | 部分 |
| U5 頂部模式切換Basic | Wizard Mode頁分支 | 切Basic保留原step(可能停Review),原版模式切換入口未分離 | 部分 |
| U5 進階群11分割編輯入口 | Segmentation Editor help/工具列 | 群11僅說明文字無開啟鈕,Review/疑難入口代行 | 部分 |
| U5 圖層suppress殘留 | press-and-hold snap back help | audit15B 僅鈕內放開才抑制BN_CLICKED,鈕外/capture遺失不殘留 | OK |
| U5 Help Working頁對應 | help逐頁對應 | Working extra6 key16落目錄頁 | 部分 |
| U5 Tab隱藏控件焦點 | tab order/green focus help | audit16B Tab迴圈跳過隱藏/停用控件 | OK |
| U5 滾輪批次紀錄 | QTextEdit滾輪語意 | 側欄滾輪捲頁面非紀錄內容 | 部分 |
| U5 Bitmap尺寸欄清空 | updateFromWidth/Height/Scale槽 | 清空v=0不耦合,匯出clamp 1 | 部分 |
| U5 QuickSave保留檔名 | ensureFilenameValid槽 | audit15B CON/PRN/AUX/NUL/COM1-9/LPT1-9專屬驗證 | OK |
| U5 QuickSave尾隨空白點 | ensureFilenameValid槽 | audit15B quickSave+killfocus stem尾隨空白/點正規化 | OK |
| U5 寫檔部分寫入殘留 | Could not open file for writing字串 | audit15B WriteFile失敗/短寫刪除截斷檔 | OK |
| U5 批次Mrs加入時機 | updateMrsMenu語意推定 | 衝突取消前已addMrsDir,時機推定；audit18B已修正 | OK |
| U5 advDirty基本工作快照 | captureAdvSnap基準語意 | 基本模式工作完成亦capture+清dirty,基準可能被覆寫；audit18B已修正 | OK |
| U5 Start保留advDirty | startOver槽 | 未套用進階變更仍保留dirty | OK |
| U5 Reset保留advDirty | help closes current image | 關圖未清advDirty,重進進階仍Revert/Update；audit18B已修正 | OK |
| U5 Ctrl-O/S Working守衛 | Cannot Open/Save While Processing字串 | Working期間WM_COMMAND全擋 | OK |
| U5 Esc關Help | &Cancel/Esc | 非忙碌Esc關Help | OK |
| U5 Alt mnemonic可見性 | &字串 | 僅掃描可見啟用按鈕 | OK |
| U5 B/V編輯框守衛 | B/V press-and-hold help | 編輯/Ctrl/Alt不觸發圖層 | OK |
| U5 Delete批次焦點守衛 | deleteSelectedPressed槽 | 僅清單焦點且非處理中 | OK |
| U5 Enter按鈕焦點守衛 | Enter=Next help | 焦點在按鈕/清單/編輯不攔截 | OK |
| U5 PageUp/Down導覽 | Alt-B/Left/Page-Up,Alt-N/Right/Page-Down/Enter help | accelerator一致 | OK |
| U5 F1編輯框焦點 | Help鍵 | 編輯中F1仍開說明 | OK |
| U5 Shift暫用Pan分割 | help holding Shift pan | Shift+拖曳平移不編輯 | OK |
| U5 Shift暫用Pan背景 | 同上 | Shift+拖曳平移不擦除 | OK |
| U5 Shift調色盤滴管 | Shift pan help | 滴管選取中Shift點擊不平移 | 部分 |
| U5 Ctrl滴管running average | help Ctrl eye dropper average | 計數夾24混合 | OK |
| U5 Compare Space按住 | show/hidePaletteImage槽 | keydown顯示/keyup隱藏 | OK |
| U5 Seg工具再點deselect | help deselect回Pan | 再點已選回Pan | OK |
| U5 Bg工具再點 | Pan/Erase工具 | 再點維持該工具且勾選同步,原版deselect證據未分離 | 部分 |
| U5 調色盤新增上限 | addColor槽/24上限 | 24停用 | OK |
| U5 調色盤刪除下限 | deleteSelectedColor槽 | 2色下限+選取守衛 | OK |
| U5 批次下拉預設值 | batch設定鍵/選項序 | resize依建議/type,quality,colormode,colors,transparency自動/format SVG | OK |
| U5 批次下拉持久化 | batch_*_sel鍵 | CBN_SELCHANGE即存,啟動還原clamp | OK |
| U5 Export Options持久化 | cake/stroking/dxf/eps鍵 | 下拉即存,啟動還原 | OK |
| U5 Bitmap disclosure expanded | bitmap_size_widget/adv_鍵 | classic/adv分開切換寫鍵還原 | OK |
| U5 MRU expanded持久化 | most_recent_*/mru_settings/batch_most_recent鍵 | 四清單切換寫鍵還原 | OK |
| U5 Restore expanded清除 | resetEverything槽 | 刪鍵+狀態回預設 | OK |
| U5 Start/Reset導覽殘留 | startOver/help closes image | 清extra/來源/compare/palSel | OK |
| U5 Skip Review持久化 | skip_trouble_shooting鍵 | Review/進階群19同步寫鍵 | OK |
| U5 Working取消目的地 | cancelledTask槽 | 回觸發頁不進目的地 | OK |
| U5 處理中關窗 | close流程 | 取消+完成後自動關 | OK |
| U5 拖放單多檔分支 | help Drag&Drop/blockDrops | 單檔精靈/多檔批次/處理中擋 | OK |
| U5 剪貼簿預覽狀態 | updateClipboardPixmap反組譯 | 無圖停用/縮圖/過大佔位 | OK |
| U5 Saved play/fastForward | play/fastForwardMruAdvSettings槽+help | play進進階/fastForward直達Export,批次留批次 | OK |
| U5 RecentBasic套用 | vectorizeImageWithMruSettings槽 | 只用顏色數,重算進Review/Export | OK |
| U5 Help歷史Back/Next/Contents | backward/forwardAvailable/goHome槽 | 歷史堆疊+Contents | OK |
| U5 Tooltip Compare/Revert/Update | 原版tooltip字串 | 繁中譯文掛載 | OK |

### U6第十五輪攻堅+新域（96 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U6 Flatten setter槽 | moc setRecommendedFlattenImageMode/new_recommended_flatten_image_mode | g_recommendedFlattenMode標示機制已接(audit15B) | 部分 |
| U6 Flatten detect槽 | moc detectFlattenImageMode無lea xref | 算法未分離,不自創啟發式 | 缺口 |
| U6 Flatten序列化offset | 存mov 0xb0(%rdi)@0x140057dc3/讀mov %eax,0xb0(%rbp)@0x140058786 | Saved recommendedFlatten存讀(audit15B) | OK |
| U6 Flatten缺鍵預設 | 讀取xor %edx@0x14005877e後toInt | Saved缺鍵不套用;全域缺鍵=-1未算不標0 | 部分 |
| U6 Flatten全域持久化 | recommended_flatten_image_mode鍵 | savePersistentState有值才寫,restore缺鍵-1(audit15B) | OK |
| U6 Flatten換圖清除 | imageChanged/resetVmController | finishLoadImage清-1(audit15B) | OK |
| U6 Flatten Restore清除 | resetEverything | 刪鍵+變數-1(audit15B) | OK |
| U6 Flatten標示繪製 | WizardButton[recommended] stylesheet | cid201+mode藍調標示(audit15B,值>=0才標) | OK |
| U6 Flatten hover白邊判準 | help:white outline hovering Custom→flatten white | hover預覽已做,自動判準未分離 | 部分 |
| U6 Flatten模式序列化 | flatten_image_mode存0x140057cf1/讀0x1400585ac | Saved flattenMode存讀套用(audit15B) | OK |
| U6 Flatten顏色序列化 | flatten_image_color存0x140057dae/讀0x1400586a9 | Saved flattenColor+hex標籤同步(audit15B) | OK |
| U6 Flatten舊設定相容 | 序列化逐鍵has檢查 | 舊Saved缺新鍵不覆寫現況(audit15B) | OK |
| U6 Flatten刪除/改名新鍵 | kAdvSuffixes全集 | delete/rename涵蓋新9鍵(audit15B) | OK |
| U6 Flatten批次套用 | Saved批次play | loadAdvSettings套flatten留批次 | OK |
| U6 ExportBitmap頁定義 | lea Export Bitmap@0x1400121c2,movl $0x14@0x140012262 | id20定義坐實,無獨立頁 | 部分 |
| U6 ExportBitmap help | help空字串@0x1400b8593,下一頁Working id21 movl $0x15 | key15涵蓋widget說明 | 部分 |
| U6 ExportBitmap進入分派 | 全.text cmp $0x14無頁面分派(僅定義) | disclosure切換承接,進入路徑無證據 | 部分 |
| U6 ExportBitmap widget槽 | tryBitmapSave/setBitmapExportScale/bitmapExportScaleChanged | exportPng+尺寸耦合代行 | 部分 |
| U6 ExportBitmap目錄檔名欄 | Bitmap Directory:/Filename:字串 | 存檔對話框代行,無就地欄 | 部分 |
| U6 ExportBitmap透明警告 | Will Flatten Image/Please choose PNG字串xref@0x1400635cf | 非PNG+alpha擋下警告(audit11B) | OK |
| U6 ExportBitmap格式 | PNG/JPG/BMP/TIF格式名字串 | 依副檔名encoder | OK |
| U6 ExportBitmap尺寸耦合 | updateFromWidth/Height/Scale槽 | 寬高scale三欄耦合+scale鍵 | OK |
| U6 ExportBitmap清空欄位 | updateFrom*槽 | 清空v=0不耦合,匯出clamp1 | 部分 |
| U6 ExportBitmap expanded classic | bitmap_size_widget鍵 | 切換寫鍵還原 | OK |
| U6 ExportBitmap expanded adv | adv_bitmap_size_widget鍵 | classic/adv分開 | OK |
| U6 ExportBitmap目錄同步 | exportDirectoryChanged共用目錄 | 成功同步export_directory+Mrs+批次欄 | OK |
| U6 ExportBitmap來源覆寫 | Cannot Overwrite Source File | samePathCI擋下 | OK |
| U6 ExportBitmap處理中守衛 | Cannot Save While Processing | busy/batch擋下 | OK |
| U6 Update按鈕 | Update/Check for updates字串,checkForUpdate槽 | 說明對話框,不連原廠(邊界) | 部分 |
| U6 Update URL | update_check URL字串@0xc2228 | 不開啟原廠端點(邊界) | 部分 |
| U6 Update瀏覽器開啟 | help launches default browser | 不啟動瀏覽器(邊界偏離) | 部分 |
| U6 語言選單 | Change Language...字串,showLanguageDialog槽 | 選單+對話框代行 | 部分 |
| U6 語言清單 | LanguageDialog/language_id moc | 繁中+五語列示不可選 | 部分 |
| U6 語言重啟提示 | changing language will cause restart五語字串 | 對話框內提示 | OK |
| U6 語言持久化 | language鍵 | 寫zh-TW,單語偏離 | 部分 |
| U6 語言accept/reject | QDialog accept/reject | OK/Cancel無副作用 | OK |
| U6 EULA accepted鍵 | accepted_eula/major/minor字串@0xc2253起 | 不做授權流程未寫入 | 缺口 |
| U6 版本字串 | v1.21 status_bar字串 | 本版v1.0標示 | 部分 |
| U6 狀態列URL | status_bar/<a href>/vectorMagicUrlClicked | 不掛原廠連結(邊界) | 缺口 |
| U6 About | About字串 | 關於對話框 | OK |
| U6 Restore Defaults | resetEverything槽 | 逐鍵清除+控件同步+recommended清(audit15B) | OK |
| U6 More Options選單 | menu_tool_button/processAction槽 | About/Restore/Language三項 | OK |
| U6 Update mnemonic | &Update字串 | 更新(&U)可見頁掃描 | OK |
| U6 語言mnemonic | Change Language字串無& | 選單項無mnemonic一致 | OK |
| U6 Saved序列化鍵序 | 存0x140057cb2起逐鍵name→num_palette_colors | 24值全集(audit15B) | OK |
| U6 Saved name欄 | name鍵@0x1400bd085 | Names清單承接 | OK |
| U6 Saved use_advanced_mode | use_advanced_mode鍵存讀 | useAdv存入,導覽由play/fast承接 | 部分 |
| U6 Saved image_category | image_category鍵存讀 | category存讀+typeRadio同步(audit15B) | OK |
| U6 Saved image_quality | image_quality鍵存讀 | quality存讀+detailRadio同步(audit15B) | OK |
| U6 Saved palette_mode | palette_mode鍵存讀 | paletteMode存讀+colorModeBtn同步(audit15B) | OK |
| U6 Saved num_palette_colors | num_palette_colors鍵存讀 | numPaletteColors存讀+slider clamp2-24(audit15B) | OK |
| U6 Saved batch_num_colors | batch_num_colors鍵存讀 | batchNumColors sel索引存讀+combo同步(audit15B),語意推定 | 部分 |
| U6 Saved adv九鍵複核 | adv_num_colors至adv_use_contour_aa存讀序列 | adv滑桿/勾選存讀 | OK |
| U6 Saved not named預設 | 讀取not named字串@0x14005850f | 我方預設設定N命名,形態不同 | 部分 |
| U6 Saved play套flatten | playMruAdvSettings槽 | play套flatten/category/quality/palette | OK |
| U6 Saved fastForward套flatten | fastForwardMruAdvSettings槽 | 重算前套用全欄位 | OK |
| U6 Saved覆寫確認 | Overwrite Settings字串 | 同名確認後覆寫全24值 | OK |
| U6 Saved改名大小寫新鍵 | 登錄值名不分大小寫 | 僅大小寫不刪值(audit14B)涵蓋新鍵 | OK |
| U6 Saved刪除批次引用 | deleteSelected槽 | 清g_batchAdvName | OK |
| U6 Saved空清單 | No items in list字串 | 選單灰字清單中沒有項目 | 部分 |
| U6 Saved計數鍵 | num_adv_settings鍵 | writeSavedNames同步 | OK |
| U6 Saved批次引用改名 | updateMrsMenu語意 | g_batchAdvName同步新名 | OK |
| U6 圖層鈕內放開抑制 | press-and-hold snap back help | BN_CLICKED抑制一次(audit15B) | OK |
| U6 圖層鈕外放開 | Win32 button capture語意 | 不抑制,下次Space正常(audit15B) | OK |
| U6 圖層capture遺失 | WM_CAPTURECHANGED語意 | 還原view且不抑制(audit15B) | OK |
| U6 圖層鍵盤Space | B/V press-and-hold help | 鍵盤啟動不被殘留吞(audit15B) | OK |
| U6 QuickSave CON保留 | ensureFilenameValid/Windows裝置名 | 專屬警告(audit15B) | OK |
| U6 QuickSave COM/LPT保留 | 同上COM1-9/LPT1-9 | 專屬警告(audit15B) | OK |
| U6 QuickSave保留大小寫 | Windows不分大小寫 | towupper判定(audit15B) | OK |
| U6 QuickSave尾隨點 | ensureFilenameValid | stem尾隨點去除(audit15B) | OK |
| U6 QuickSave尾隨空白 | 同上 | stem尾隨空白去除(audit15B) | OK |
| U6 檔名killfocus尾隨 | editingFinished/ensureFilenameValid | stem正規化後補副檔名(audit15B) | OK |
| U6 寫檔短寫刪除 | Could not open file for writing | 短寫刪截斷檔(audit15B) | OK |
| U6 寫檔失敗刪除 | 同上 | WriteFile失敗刪檔(audit15B) | OK |
| U6 寫檔成功保留 | save流程 | 完整寫入回true | OK |
| U6 Drag暫存寫失敗 | help temporary file | writeFileUtf8失敗不追蹤不拖曳 | OK |
| U6 Batch寫失敗 | batch save流程 | 部分檔刪除不留截斷 | OK |
| U6 Reset advDirty | help closes current image | 關圖保留dirty,原版未分離；audit18B已修正 | OK |
| U6 Start advDirty | startOver槽 | 保留未套用變更 | OK |
| U6 Adv快照基本工作 | captureAdvSnap基準 | 基本工作完成亦capture,基準推定；audit18B已修正 | OK |
| U6 Tab隱藏控件 | tab order/green focus help | audit16B Tab迴圈跳過隱藏/停用控件 | OK |
| U6 面板鍵盤捲動 | QScrollArea | Tab/滾輪代行 | 部分 |
| U6 批次紀錄滾輪 | QTextEdit滾輪 | 側欄滾輪捲頁非紀錄；audit18B已修正 | OK |
| U6 Shift滴管 | Shift pan help | 滴管選取中Shift點擊不平移；audit18B已修正 | OK |
| U6 Bg工具再點 | Pan/Erase工具 | 維持工具,deselect證據未分離 | 部分 |
| U6 Seg工具再點 | help deselect回Pan | 再點回Pan | OK |
| U6 Compare Space | show/hidePaletteImage槽 | keydown顯示keyup隱藏 | OK |
| U6 Compare滑鼠 | pressed/released槽 | 按住顯示放開隱藏 | OK |
| U6 Drag雙擊 | help double click icon | ShellExecute開啟暫存 | OK |
| U6 Drag縮標題列 | help shrink to title bar | 縮高+還原placement | OK |
| U6 Zoom fit滑桿同步 | updateZoomMessage槽 | NAV1同步slider | OK |
| U6 目錄同步四路 | exportDirectoryChanged槽 | Browse/Quick/Bitmap/批次同步 | OK |
| U6 MRU大小寫去重 | Windows路徑語意 | icmp去重 | OK |
| U6 prompt WM_QUIT | QDialog語意 | 重post WM_QUIT | OK |
| U6 換圖殘留清除 | imageChanged槽 | hover/compare/已儲存/recommended清 | OK |
| U6 死控件盤點 | Formats/View/step2/preprocess | 形態留A域 | 部分 |

### U7第十六輪攻堅+新域（133 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U7 QuickSave預設目錄換圖 | help same directory | finishLoadImage重置兩欄+鍵(audit16B) | OK |
| U7 QuickSave預設目錄根目錄 | Windows路徑語意 | C:\file→C:\不退化C:(audit16B) | OK |
| U7 QuickSave預設目錄剪貼簿 | help input file | 無路徑不動目錄 | OK |
| U7 檔名欄..導覽 | help type .. navigate | 上層目錄+檔名回base(audit16B) | OK |
| U7 檔名欄磁碟根導覽 | help type C:\ navigate | X:/X:\切根目錄(audit16B) | OK |
| U7 檔名欄子目錄導覽 | help navigate tree | 僅..與磁碟根,子目錄名未接；audit17B既有子目錄名/路徑導覽 | OK |
| U7 檔名completer清單 | help auto-completion | 無下拉完成清單 | 部分 |
| U7 資料夾欄清空同步 | 共用export_directory | 清空同步另一欄+鍵(audit16B) | OK |
| U7 資料夾欄尾隨空白 | Windows路徑語意 | killfocus trim(audit16B) | OK |
| U7 QuickSave巢狀目錄建立 | Directory Does Not Exist/Qt mkpath | 逐層建立(audit16B) | OK |
| U7 QuickSave相對巢狀目錄 | mkpath語意 | 相對路徑逐層建立(audit16B) | OK |
| U7 QuickSave目錄為檔案 | Directory流程 | 專屬警告不建立 | OK |
| U7 QuickSave綠色指示位置 | help left of save button | 下方標籤5秒,位置屬A域 | 部分 |
| U7 Bitmap就地目錄檔名欄 | help同QuickSave widget | 存檔對話框代行 | 部分 |
| U7 Bitmap預設目錄 | help同QuickSave | 對話框初始=expFolder(已隨換圖重置) | OK |
| U7 SaveAs初始目錄 | export_directory鍵 | 讀鍵且存在才用 | OK |
| U7 SaveAs長路徑緩衝 | FNERR_BUFFERTOOSMALL語意 | MAX_PATH緩衝,超長靜默取消；audit17B 32768緩衝+FNERR訊息 | OK |
| U7 Open長路徑緩衝 | 同上 | MAX_PATH,超長靜默失敗；audit17B 32768緩衝+FNERR訊息 | OK |
| U7 Bitmap存檔長路徑 | 同上 | MAX_PATH靜默取消；audit17B 32768緩衝+FNERR訊息 | OK |
| U7 Batch多選緩衝 | FNERR_BUFFERTOOSMALL | 64K+專屬警告 | OK |
| U7 覆寫來源先後 | Cannot Overwrite Source | Bitmap先OFN覆寫確認後才擋來源；audit18B已修正 | OK |
| U7 Bitmap透明洞JPG | Will Flatten/Please choose PNG | 僅路徑alpha<255擋,透明洞填黑未警告；audit17B無背景路徑亦警告 | OK |
| U7 Bitmap尺寸上限夾制 | updateFromWidth槽 | 匯出8192靜默夾,單邊夾變形；audit18B已修正 | OK |
| U7 Bitmap欄大數溢位 | Win32 edit語意 | _wtoi64+夾制(audit16B) | OK |
| U7 Bitmap scale鍵大數 | scale鍵 | 夾10000(audit16B) | OK |
| U7 Bitmap清空欄耦合 | updateFrom*槽 | 清空不耦合,匯出clamp1 | 部分 |
| U7 寫檔截斷刪除 | Could not open字串 | audit15B短寫刪檔 | OK |
| U7 Bitmap寫失敗殘檔 | save流程 | GDI+失敗可能留截斷檔未刪；audit17B新建檔失敗刪除殘檔 | OK |
| U7 B/V失焦彈回 | press-and-hold snap back | WM_ACTIVATEAPP清held還原(audit16B) | OK |
| U7 Compare失焦彈回 | pressed/released槽 | 失焦清compareHeld(audit16B) | OK |
| U7 鉛筆失焦收尾 | 工具語意 | 失焦afterSegEdit(audit16B) | OK |
| U7 平移失焦收尾 | pan語意 | 失焦清dragging(audit16B) | OK |
| U7 圖層suppress失焦 | snap back | 失焦清suppress(audit16B) | OK |
| U7 Tab跳隱藏控件 | tab order help | 迴圈跳隱藏/停用(audit16B) | OK |
| U7 Shift-Tab跳隱藏 | tab order help | 反向同迴圈(audit16B) | OK |
| U7 Tab全隱藏防無限迴圈 | Win32語意 | 400次上限+回原焦點停 | OK |
| U7 Alt mnemonic選單&跳脫 | Win32選單語意 | menuText跳脫(audit16B) | OK |
| U7 Saved名含&選單 | Win32選單語意 | 兩處Saved選單跳脫(audit16B) | OK |
| U7 Mrs目錄含&選單 | Win32選單語意 | Browse選單跳脫(audit16B) | OK |
| U7 MRU列含&按鈕文字 | Win32按鈕語意 | 列文字&仍作mnemonic(A域文字) | 部分 |
| U7 Ctrl-Z分割編輯 | Undo (Z)工具名 | 僅Z,Ctrl-Z無作用；help絕對證據:Ctrl modifier not expected,僅Z正確(audit17B複核strings) | OK |
| U7 Ctrl-Y重做 | Redo (Y)工具名 | 僅Y；同上,僅Y正確 | OK |
| U7 Esc編輯框 | &Cancel/Esc | 編輯焦點不攔截 | OK |
| U7 F1編輯框 | Help鍵 | 編輯中仍開說明 | OK |
| U7 Enter滑桿焦點 | Enter=Next help | 滑桿焦點Enter前進 | 部分 |
| U7 PageUp批次清單 | Page-Up=Back help | 清單焦點捲清單不導覽 | OK |
| U7 方向鍵radio群 | Qt radio語意 | 焦點移動,autoradio才點擊 | 部分 |
| U7 B/V編輯框守衛 | B/V help | 編輯/Ctrl/Alt不觸發 | OK |
| U7 B/V auto-repeat | press-and-hold | repeat不重存base | OK |
| U7 Space Compare repeat | pressed槽 | repeat不重建bitmap | OK |
| U7 Delete批次清單 | deleteSelectedPressed | 僅清單焦點 | OK |
| U7 Alt-B/N/R accelerator | help Alt-B/N/R | SYSKEY走accelerator | OK |
| U7 Alt mnemonic重複 | &字串 | EnumChild首個可見啟用命中 | 部分 |
| U7 面板鍵盤捲動 | QScrollArea | 無捲軸鍵,Tab/滾輪代行 | 部分 |
| U7 批次紀錄滾輪 | QTextEdit滾輪 | 側欄滾輪捲頁非紀錄；audit18B已修正 | OK |
| U7 高解析滾輪zoom | slider+=angleDelta/12 | delta<12不縮放；audit18B已修正 | OK |
| U7 面板滾輪量 | QScrollArea | 固定60/格不依delta；audit18B已修正 | OK |
| U7 調色盤清單滾輪 | cellHovered槽 | 固定28/格 | OK |
| U7 鉛筆未改色undo | undoStackChanged | 不入undo不清redo(audit16B) | OK |
| U7 鉛筆拖曳首次改色undo | undo語意 | 拖曳前快照入undo(audit16B) | OK |
| U7 鉛筆快速拖曳插值 | Pencil工具 | 逐點塗,快速移動有間隙；audit17B線性插值連續筆觸 | OK |
| U7 Flood Zap/Fill undo | undo語意 | 僅實際變更pushUndo | OK |
| U7 調色盤套用Revert基準 | revertPaletteEdits | 套用即更新orig(audit16B) | OK |
| U7 調色盤新增Revert | revertPaletteEdits | 還原尺寸,label索引可能越界；audit17B label映射最近orig色不越界 | OK |
| U7 調色盤刪除Revert | revertPaletteEdits | palette還原,label已合併不還原 | 部分 |
| U7 調色盤雙擊未套用 | cellDoubleClicked | 首擊套用進Working,雙擊被吞;audit19B已修正(Working中第二擊設完成目的地) | OK |
| U7 調色盤雙擊拒絕覆寫 | 覆寫確認 | 雙擊再跳一次確認 | 部分 |
| U7 滴管Shift平移 | Shift pan(seg頁help) | 調色盤頁Shift不平移；audit18B已修正 | OK |
| U7 滴管Ctrl平均 | help Ctrl average | 計數夾24 | OK |
| U7 Bg工具再點 | deselect(seg help) | 維持工具,證據未分離 | 部分 |
| U7 Seg工具再點 | help deselect回Pan | 再點回Pan | OK |
| U7 Bg undo/redo逐筆 | bitset證據 | toggle list無上限 | OK |
| U7 Seg undo上限50 | undoStackChanged | 50筆上限推定 | 部分 |
| U7 拖放單檔失敗還原頁 | Images only start page | 失敗/取消還原原頁(audit16B) | OK |
| U7 拖放多檔全失敗還原 | add these images | 全失敗還原原頁(audit16B) | OK |
| U7 拖放資料夾單檔 | drop語意 | 副檔名錯誤對話框 | 部分 |
| U7 拖放批次頁摘要頁 | addImageFilenames | 任一batchPage皆加入清單 | 部分 |
| U7 拖放Help開啟 | blockDrops | 關Help後處理 | OK |
| U7 拖放處理中 | Cannot Open While Processing | 直接忽略 | OK |
| U7 剪貼簿HDROP多檔 | paste語意 | 僅取第一檔 | 部分 |
| U7 剪貼簿文字貼上 | paste starts over | 無圖訊息 | OK |
| U7 剪貼簿預覽更新 | updateClipboardPixmap | CLIPBOARDUPDATE即時 | OK |
| U7 命令列引號路徑 | 檔案關聯推定 | 引號路徑解析；audit17B CommandLineToArgvW | OK |
| U7 命令列無引號空白路徑 | 檔案關聯推定 | 空白截斷；audit17B CommandLineToArgvW(未引號空白仍為多參數,Windows語意) | OK |
| U7 命令列多參數 | 檔案關聯推定 | 僅第一參數 | 部分 |
| U7 命令列資料夾參數 | loadImage | 副檔名錯誤對話框 | 部分 |
| U7 Drag暫存固定檔名 | temporary file help | 固定名,多實例互覆；audit17B檔名含PID多實例不互覆 | OK |
| U7 Drag雙擊覆寫開啟中檔 | double click help | 同暫存檔覆寫；audit18B已修正 | OK |
| U7 Drag暫存關閉刪除 | help removed on close | WM_DESTROY刪除 | OK |
| U7 批次目錄不存在 | Directory Does Not Exist | 逐檔寫失敗,無建立詢問；audit17B Create directory?詢問+mkpath逐層建立 | OK |
| U7 批次目錄為檔案 | export dir語意 | 逐檔寫失敗紀錄；audit17B專屬警告不處理 | OK |
| U7 批次stem空 | ensureFilenameValid | .png→.svg輸出；audit17B跳過+紀錄,不產生.svg | OK |
| U7 批次保留名stem | Windows裝置名 | CON.png→CON.svg寫失敗紀錄；audit17B跳過+紀錄 | OK |
| U7 批次同stem衝突 | Would Overwrite清單 | 預掃+Skip/Overwrite | OK |
| U7 批次取消摘要 | cancelTask | 未處理數計入摘要 | OK |
| U7 批次標題還原 | batchProgress | 完成還原圖片名(audit16B) | OK |
| U7 批次紀錄上限 | QTextEdit | EDIT預設上限,長紀錄截斷；audit17B EM_SETLIMITTEXT解除預設上限 | OK |
| U7 批次Saved引用刪除 | deleteSelected槽 | 清batchAdvName | OK |
| U7 批次處理中導覽 | Working白名單 | WM_COMMAND全擋除白名單 | OK |
| U7 批次泵訊息滑桿 | batchProgress泵訊息 | HSCROLL未守衛,隱藏滑桿鍵盤可觸發；audit17B HSCROLL busy/batch守衛 | OK |
| U7 Working滑桿鍵盤 | Working白名單 | 同上HSCROLL未擋；audit17B同上 | OK |
| U7 Working zoom滾輪 | floating toolbar | 側欄滾輪不縮放,預覽可縮 | OK |
| U7 標題工作後還原 | imageChanged | APP_DONE還原圖片名(audit16B) | OK |
| U7 視窗位置持久化 | size/is_maximized鍵 | 僅尺寸/最大化,位置固定 | 部分 |
| U7 視窗高度下限 | minTrack證據 | 還原夾366<minTrack600；audit17B還原夾600同minTrack | OK |
| U7 Restore殘留狀態 | resetEverything | help堆疊/批次紀錄/狀態文字未清；audit17B清批次紀錄/摘要/狀態/Help歷史 | OK |
| U7 Restore鍵殘留 | resetEverything | export_directory空值/skip0/version留；audit18B已修正 | OK |
| U7 Saved名底線碰撞 | 序列化鍵序 | name_suffix無碰撞 | OK |
| U7 Saved值型別損壞 | 序列化讀取 | 型別未驗,損壞值以預設/clamp | 部分 |
| U7 MRU損壞值 | mru鍵 | 非REG_SZ忽略 | OK |
| U7 RecentBasic損壞行 | num_mcu_settings | 解析失敗跳行+clamp | OK |
| U7 設定名&字元 | checkNewName | 允許&,選單已跳脫 | OK |
| U7 prompt位置螢幕外 | QDialog語意 | 主窗邊緣時可能超出螢幕；audit17B夾工作區 | OK |
| U7 prompt Tab循環 | QDialog語意 | GetNextDlgTabItem循環 | OK |
| U7 prompt WM_QUIT | QDialog語意 | 重post WM_QUIT | OK |
| U7 Reset advDirty | help closes image | 關圖保留dirty未分離；audit18B已修正 | OK |
| U7 Start advDirty | startOver槽 | 保留未套用變更 | OK |
| U7 頂部模式列切換 | Wizard Mode分支 | 保留step,入口未分離 | 部分 |
| U7 Auto頂部列Load頁 | Single-click | applyPreset但留Load頁 | 部分 |
| U7 Back step2死頁 | 22頁流程 | step2無進入路徑 | 部分 |
| U7 Next無圖守衛 | buttonStatusChanged | 加速鍵繞停用已擋 | OK |
| U7 Help Working頁 | help逐頁 | key16落目錄 | 部分 |
| U7 Flatten偵測算法 | detectFlattenImageMode | 算法未分離不自創 | 缺口 |
| U7 ExportBitmap獨立頁 | id20定義 | 進入路徑無證據 | 部分 |
| U7 disclosure十鍵 | 鍵存讀序列 | 常駐展開未切換 | 部分 |
| U7 mru_file_details | 存讀引用 | 格式未分離 | 缺口 |
| U7 mru_file_icon | 迴圈鍵 | 縮圖未存 | 缺口 |
| U7 oversize雙文案分支 | 雙文案xref | 分支判準未還原 | 部分 |
| U7 Update/語言/URL | 槽證據 | 邊界偏離不連原廠 | 部分 |
| U7 EULA accepted鍵 | accepted_*字串 | 不做授權流程 | 缺口 |
| U7 Saved列形態 | SettingsLineItem | 選單代行屬A域 | 部分 |
| U7 批次縮圖清單 | Please wait字串 | 文字清單代行 | 部分 |
| U7 死控件盤點 | Formats/View/step2 | 形態留A域 | 部分 |

### U8第十七輪攻堅+新域

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U8 對話框Open圖片：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框Open圖片：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框Open圖片：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框Open圖片：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder) | OK |
| U8 對話框Open圖片：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框Open圖片：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 對話框SaveAs向量：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框SaveAs向量：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框SaveAs向量：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框SaveAs向量：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder) | OK |
| U8 對話框SaveAs向量：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框SaveAs向量：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 對話框Bitmap匯出：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框Bitmap匯出：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框Bitmap匯出：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框Bitmap匯出：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder) | OK |
| U8 對話框Bitmap匯出：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框Bitmap匯出：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 對話框Batch多選：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框Batch多選：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框Batch多選：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框Batch多選：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder) | OK |
| U8 對話框Batch多選：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框Batch多選：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 對話框PickFolder：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框PickFolder：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框PickFolder：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框PickFolder：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder)；audit18B已修正 | OK |
| U8 對話框PickFolder：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框PickFolder：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 對話框ChooseColor：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框ChooseColor：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框ChooseColor：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框ChooseColor：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder) | OK |
| U8 對話框ChooseColor：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框ChooseColor：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 對話框Prompt輸入：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框Prompt輸入：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框Prompt輸入：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框Prompt輸入：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder) | OK |
| U8 對話框Prompt輸入：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框Prompt輸入：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 對話框覆寫確認：取消無副作用 | Qt QDialog/QFileDialog語意+槽證據 | 取消不改狀態/頁面 | OK |
| U8 對話框覆寫確認：處理中守衛 | Qt QDialog/QFileDialog語意+槽證據 | busy/batch擋或白名單 | OK |
| U8 對話框覆寫確認：初始目錄 | Qt QDialog/QFileDialog語意+槽證據 | export/current_directory或輸入目錄 | OK |
| U8 對話框覆寫確認：長路徑 | Qt QDialog/QFileDialog語意+槽證據 | 32768緩衝或MAX_PATH(pickFolder) | OK |
| U8 對話框覆寫確認：焦點還原 | Qt QDialog/QFileDialog語意+槽證據 | 關閉後回主窗；audit18B已修正 | OK |
| U8 對話框覆寫確認：Esc取消 | Qt QDialog/QFileDialog語意+槽證據 | Esc/取消鈕等效 | OK |
| U8 快捷鍵Enter=Next@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Enter=Next@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Enter=Next@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Enter=Next@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵PageUp=Back@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵PageUp=Back@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵PageUp=Back@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵PageUp=Back@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵PageDown=Next@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵PageDown=Next@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵PageDown=Next@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵PageDown=Next@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Alt-B@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-B@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-B@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-B@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Alt-N@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-N@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-N@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-N@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Alt-R@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-R@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-R@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Alt-R@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Esc取消@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Esc取消@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Esc取消@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Esc取消@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵F1 Help@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵F1 Help@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵F1 Help@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵F1 Help@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Z Undo@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Z Undo@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Z Undo@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Z Undo@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Y Redo@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Y Redo@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Y Redo@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Y Redo@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵B圖層@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵B圖層@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵B圖層@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵B圖層@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵V圖層@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵V圖層@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵V圖層@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵V圖層@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Ctrl-O@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Ctrl-O@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Ctrl-O@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Ctrl-O@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Ctrl-S@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Ctrl-S@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Ctrl-S@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Ctrl-S@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Tab@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Tab@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Tab@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Tab@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Shift-Tab@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Shift-Tab@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Shift-Tab@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Shift-Tab@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵Delete批次@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Delete批次@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Delete批次@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵Delete批次@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 快捷鍵方向鍵radio@一般頁 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵方向鍵radio@編輯框 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵方向鍵radio@Working | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | OK |
| U8 快捷鍵方向鍵radio@Help開啟 | help shortcut段/Undo(Z)/Ctrl不應使用strings | 依上下文守衛(編輯不攔字母、Working白名單、Help底層停用) | 部分 |
| U8 精靈Load：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Load：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | 部分 |
| U8 精靈Load：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Mode：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | 部分 |
| U8 精靈Mode：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Type：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | 部分 |
| U8 精靈Type：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Transparency：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | 部分 |
| U8 精靈Transparency：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈ColorMode：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | 部分 |
| U8 精靈ColorMode：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Palette：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | 部分 |
| U8 精靈Palette：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Quality：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Working：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | 部分 |
| U8 精靈Working：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Review：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：Back來源 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：Next分支 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：點選即前進 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：Start保留 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：Help key | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：無圖守衛 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：alpha條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：自訂條件 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：SkipReview | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 精靈Export：取消回觸發頁 | 22頁/buttonStatusChanged/help流程 | Load→Mode→Type→Transparency(僅alpha)→Color→Palette(僅自訂)→Quality→Working→Review→Export分支承接 | OK |
| U8 持久化export_directory：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化export_directory：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化export_directory：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化export_directory：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化export_format：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化export_format：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化export_format：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化export_format：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化batch_format_sel：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化batch_format_sel：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化batch_format_sel：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化batch_format_sel：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化scale：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化scale：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化scale：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化scale：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化size_w/h：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化size_w/h：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化size_w/h：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化size_w/h：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化is_maximized：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化is_maximized：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化is_maximized：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化is_maximized：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化current_directory：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化current_directory：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化current_directory：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化current_directory：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mru_files：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mru_files：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mru_files：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mru_files：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mrs_directories：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mrs_directories：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mrs_directories：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化mrs_directories：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化language：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | 部分 |
| U8 持久化language：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | 部分 |
| U8 持久化language：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | 部分 |
| U8 持久化language：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | 部分 |
| U8 持久化bitmap_size_widget：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化bitmap_size_widget：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化bitmap_size_widget：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化bitmap_size_widget：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化adv_bitmap_size_widget：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化adv_bitmap_size_widget：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化adv_bitmap_size_widget：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化adv_bitmap_size_widget：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化recommended_flatten：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化recommended_flatten：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化recommended_flatten：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化recommended_flatten：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化flatten_mode：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化flatten_mode：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化flatten_mode：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化flatten_mode：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化num_adv_settings：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化num_adv_settings：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化num_adv_settings：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化num_adv_settings：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化wizard_mode：寫入時機 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化wizard_mode：讀取缺鍵預設 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化wizard_mode：損壞值夾制 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 持久化wizard_mode：Restore清除 | 設定鍵strings/序列化逐鍵 | 登錄存讀+clamp+Restore逐鍵清 | OK |
| U8 匯出SVG：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出SVG：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出SVG：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出SVG：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出SVG：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出SVG：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出EPS：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出EPS：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出EPS：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出EPS：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出EPS：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出EPS：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PDF：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PDF：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PDF：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PDF：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PDF：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PDF：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出AI：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出AI：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出AI：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出AI：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出AI：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出AI：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出DXF：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出DXF：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出DXF：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出DXF：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出DXF：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出DXF：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PNG：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PNG：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PNG：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PNG：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PNG：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出PNG：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出JPG：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出JPG：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出JPG：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出JPG：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出JPG：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出JPG：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出BMP：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出BMP：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出BMP：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出BMP：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出BMP：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出BMP：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出TIF：副檔名正規化 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出TIF：覆寫確認 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出TIF：來源覆寫擋 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出TIF：目錄同步Mrs | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出TIF：格式同步批次 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 匯出TIF：寫失敗刪殘檔 | 格式名字串/Cannot Overwrite Source | quickSave/saveDialog/exportPng承接 | OK |
| U8 批次：目錄建立詢問 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：目錄為檔案 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：空stem跳過 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：保留名跳過 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：同stem衝突 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：取消摘要 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：HSCROLL守衛 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：紀錄無上限 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：標題還原 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 批次：Saved引用 | Directory does not exist/Create directory?/mkpath匯入(audit17B strings複核) | runBatch承接(audit17B修正) | OK |
| U8 QuickSave檔名欄：子目錄導覽 | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | OK |
| U8 QuickSave檔名欄：..導覽 | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | OK |
| U8 QuickSave檔名欄：磁碟根導覽 | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | OK |
| U8 QuickSave檔名欄：completer清單 | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | 部分 |
| U8 QuickSave檔名欄：尾隨點空白 | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | OK |
| U8 QuickSave檔名欄：保留裝置名 | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | OK |
| U8 QuickSave檔名欄：巢狀mkpath | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | OK |
| U8 QuickSave檔名欄：綠色指示 | help Quick Save段(auto-completion/.. /C:\) | killfocus導覽+正規化 | 部分 |
| U8 編輯：鉛筆插值 | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |
| U8 編輯：鉛筆undo首次改色 | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |
| U8 編輯：Flood undo | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |
| U8 編輯：調色盤Revert越界 | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |
| U8 編輯：滴管Ctrl平均 | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |
| U8 編輯：Bg undo逐筆 | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |
| U8 編輯：Seg工具再點回Pan | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |
| U8 編輯：失焦held彈回 | undoStackChanged/revertPaletteEdits/press-and-hold | seg/palette承接(audit17B插值+Revert映射) | OK |

### U9第十八輪攻堅+新域（138 項）

| 項目 | 原版證據 | 我方現況（修正後） | 判定 |
|---|---|---|---|
| U9 持久化鍵Restore刪除：RecentBasicSettings | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_anti_aliasing_rejection | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_bitmap_size_widget | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_cluster_colors | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_color_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_color_sensitivity | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_contour_smoothness | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_curve_complexity | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_detect_sharp_corners | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_min_num_pixels | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_num_colors | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_segmentation_complexity | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_use_contour_aa | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：adv_use_palette_aa | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：auto_contour | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：auto_palette | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：auto_segment | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：batch_format_sel | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：batch_most_recent_dirs_widget | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：batch_num_colors | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：batch_shrink_image_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：bitmap_size_widget | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：cake_stack_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：current_directory | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：dxf_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：eps_compatibility_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：export_directory | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：export_format | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：flatten_image_color | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：flatten_image_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：image_category | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：image_quality | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：is_maximized | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：language | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：minimize_on_drag | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：most_recent_dirs_widget | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：most_recent_files_widget | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：mru_settings_widget | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：num_adv_settings | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：num_mcu_settings | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：num_palette_colors | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：palette_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：platform | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：recommended_flatten_image_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：scale | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：shape_stroking_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：size_h | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：size_w | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：skip_trouble_shooting | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：use_advanced_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：version | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 持久化鍵Restore刪除：wizard_mode | resetEverything逐鍵清除 | 刪除清單含此鍵 | OK |
| U9 對話框焦點還原：Open圖片 | Qt modal焦點回原控件 | FocusGuard@1000 | OK |
| U9 對話框焦點還原：SaveAs向量 | Qt modal焦點回原控件 | FocusGuard@1236 | OK |
| U9 對話框焦點還原：Bitmap匯出 | Qt modal焦點回原控件 | FocusGuard@4031 | OK |
| U9 對話框焦點還原：Batch多選 | Qt modal焦點回原控件 | FocusGuard@3243 | OK |
| U9 對話框焦點還原：PickFolder | Qt modal焦點回原控件 | FocusGuard@3120 | OK |
| U9 對話框焦點還原：調色盤ChooseColor | Qt modal焦點回原控件 | FocusGuard@584 | OK |
| U9 對話框焦點還原：Prompt輸入 | Qt modal焦點回原控件 | FocusGuard@3780 | OK |
| U9 對話框焦點還原：Flatten ChooseColor | Qt modal焦點回原控件 | FocusGuard@4902 | OK |
| U9 滾輪面板捲動 delta=(120,) | Qt angleDelta比例(120=一格) | 累積位移60px（期望≈60） | OK |
| U9 滾輪面板捲動 delta=(-120,) | Qt angleDelta比例(120=一格) | 累積位移-60px（期望≈-60） | OK |
| U9 滾輪面板捲動 delta=(60, 60) | Qt angleDelta比例(120=一格) | 累積位移60px（期望≈60） | OK |
| U9 滾輪面板捲動 delta=(30, 30, 30, 30) | Qt angleDelta比例(120=一格) | 累積位移60px（期望≈60） | OK |
| U9 滾輪面板捲動 delta=(-40, -40, -40) | Qt angleDelta比例(120=一格) | 累積位移-60px（期望≈-60） | OK |
| U9 滾輪面板捲動 delta=(240,) | Qt angleDelta比例(120=一格) | 累積位移120px（期望≈120） | OK |
| U9 滾輪面板捲動 delta=(10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | Qt angleDelta比例(120=一格) | 累積位移60px（期望≈60） | OK |
| U9 滾輪調色盤清單捲動 delta=(120,) | Qt angleDelta比例(120=一格) | 累積位移28px（期望≈28） | OK |
| U9 滾輪調色盤清單捲動 delta=(-120,) | Qt angleDelta比例(120=一格) | 累積位移-28px（期望≈-28） | OK |
| U9 滾輪調色盤清單捲動 delta=(60, 60) | Qt angleDelta比例(120=一格) | 累積位移28px（期望≈28） | OK |
| U9 滾輪調色盤清單捲動 delta=(30, 30, 30, 30) | Qt angleDelta比例(120=一格) | 累積位移28px（期望≈28） | OK |
| U9 滾輪調色盤清單捲動 delta=(-40, -40, -40) | Qt angleDelta比例(120=一格) | 累積位移-27px（期望≈-28） | OK |
| U9 滾輪調色盤清單捲動 delta=(240,) | Qt angleDelta比例(120=一格) | 累積位移56px（期望≈56） | OK |
| U9 滾輪調色盤清單捲動 delta=(10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10) | Qt angleDelta比例(120=一格) | 累積位移29px（期望≈28） | OK |
| U9 滾輪zoom delta=(120,) | slider+=angleDelta/12 | 步進10（期望10） | OK |
| U9 滾輪zoom delta=(-120,) | slider+=angleDelta/12 | 步進-10（期望-10） | OK |
| U9 滾輪zoom delta=(6, 6) | slider+=angleDelta/12 | 步進1（期望1） | OK |
| U9 滾輪zoom delta=(4, 4, 4) | slider+=angleDelta/12 | 步進1（期望1） | OK |
| U9 滾輪zoom delta=(-6, -6) | slider+=angleDelta/12 | 步進-1（期望-1） | OK |
| U9 滾輪zoom delta=(10, 10, 10) | slider+=angleDelta/12 | 步進2（期望2） | OK |
| U9 滾輪批次紀錄路由 | QTextEdit滾輪語意 | 游標在紀錄上EM_LINESCROLL 120=3行@5491 | OK |
| U9 滾輪Working側欄 | Working白名單 | 側欄不縮放預覽（既有） | OK |
| U9 滾輪Help側欄 | HelpView取代sidebar | 側欄不縮放（既有），Help內文捲動無捲軸鍵 | 部分 |
| U9 快捷鍵accelerator：{FCONTROL | FVIRTKEY, 'O', IDC_OPEN | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FCONTROL | FVIRTKEY, 'S', IDC_SAVE_SVG | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, VK_ESCAPE, IDC_CANCEL_WORK | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'Z', 231 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'Y', 232 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'T', 233 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'A', 234 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'D', 235 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'F', 236 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'X', 237 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, 'C', 238 | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, VK_F1, IDC_HELPBTN | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, VK_PRIOR, IDC_BACK | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, VK_NEXT, IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FVIRTKEY, VK_RETURN, IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FALT | FVIRTKEY, 'B', IDC_BACK | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FALT | FVIRTKEY, 'N', IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FALT | FVIRTKEY, 'R', IDC_START_PAGE | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FALT | FVIRTKEY, VK_LEFT, IDC_BACK | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 快捷鍵accelerator：FALT | FVIRTKEY, VK_RIGHT, IDC_NEXT | help快捷鍵/槽名 | 訊息迴圈守衛（編輯/Ctrl/Alt/Help/Working） | OK |
| U9 精靈跳轉：Load→Wizard Mode | 22頁/buttonStatusChanged/help | @4665 | OK |
| U9 精靈跳轉：Auto→Review | 22頁/buttonStatusChanged/help | @4200 | OK |
| U9 精靈跳轉：Auto Skip→Export | 22頁/buttonStatusChanged/help | @4199 | OK |
| U9 精靈跳轉：Type點選前進 | 22頁/buttonStatusChanged/help | @4892 | OK |
| U9 精靈跳轉：ColorMode兩色→Quality | 22頁/buttonStatusChanged/help | @4923 | OK |
| U9 精靈跳轉：Working取消回觸發頁 | 22頁/buttonStatusChanged/help | @712 | OK |
| U9 精靈跳轉：批次完成→摘要頁 | 22頁/buttonStatusChanged/help | @3431 | OK |
| U9 精靈跳轉：Review Done→Export | 22頁/buttonStatusChanged/help | @76 | OK |
| U9 精靈跳轉：Palette雙擊依來源返回 | 22頁/buttonStatusChanged/help | @5061 | OK |
| U9 精靈跳轉：Reset關圖 | 22頁/buttonStatusChanged/help | @5021 | OK |
| U9 精靈跳轉：Start回Load | 22頁/buttonStatusChanged/help | @4735 | OK |
| U9 精靈跳轉：advDirty Revert取代Back | 22頁/buttonStatusChanged/help | @5056 | OK |
| U9 精靈跳轉：advDirty Update取代Next | 22頁/buttonStatusChanged/help | @5100 | OK |
| U9 Shift暫切Pan：調色盤滴管Shift | help:always temporarily switch to pan holding Shift | @5552 | OK |
| U9 Shift暫切Pan：Flatten滴管Shift | help:always temporarily switch to pan holding Shift | @5577 | OK |
| U9 Shift暫切Pan：Seg工具Shift | help:always temporarily switch to pan holding Shift | @5619 | OK |
| U9 Shift暫切Pan：Bg Erase Shift | help:always temporarily switch to pan holding Shift | @5594 | OK |
| U9 completer下拉清單 | help auto-completion | 導覽已接、清單未做（形態屬A域） | 部分 |
| U9 disclosure十鍵形態 | 十鍵存讀坐實 | 常駐展開未切換（形態屬A域） | 部分 |
| U9 Flatten偵測算法 | setter/detect槽 | 算法未分離不自創 | 部分 |
| U9 ExportBitmap獨立頁id20 | 頁定義movl $0x14 | 進入分派無證據 | 部分 |
| U9 oversize雙文案分支 | Large/TooLarge兩字串 | 分支判準未還原 | 部分 |
| U9 mru_file_details/icon | 鍵字串 | 格式未分離未存 | 部分 |
| U9 Update/語言/URL/EULA | 字串/槽名 | 邊界偏離不連原廠/單語 | 部分 |
| U9 批次縮圖清單 | Please wait佔位 | 文字清單代行 | 部分 |
| U9 Saved列形態 | SettingsLineItem stylesheet | 選單代行屬A域 | 部分 |
| U9 面板/Help鍵盤捲動 | QScrollArea/QTextBrowser | Tab/滾輪代行，無捲軸鍵 | 部分 |
| U9 Bitmap就地目錄檔名欄 | help同QuickSave widget | 存檔對話框代行 | 部分 |
| U9 QuickSave綠色指示位置 | help left of save button | 下方標籤，位置屬A域 | 部分 |
| U9 頂部模式列切換 | 自訂常駐列 | 原版入口未分離 | 部分 |
| U9 命令列多參數 | 檔案關聯推定 | 僅第一參數 | 部分 |
| U9 視窗位置持久化 | size_w/h自創鍵 | 僅尺寸/最大化 | 部分 |
| U9 Bg工具再點deselect | Pan/Erase工具 | 證據未分離 | 部分 |
| U9 調色盤刪除Revert label | revertPaletteEdits | label合併不還原 | 部分 |
| U9 死控件Formats/View/step2 | help/22頁 | 形態屬A域 | 部分 |

## 驗證

未編譯打包（依任務）；未 Windows 實機驗證：IFileOpenDialog選目錄、FocusGuard焦點還原、滾輪比例/累積/紀錄路由、Shift-pan滴管、批次Mrs時機、Drag唯一暫存名、advDirty快照/Reset、Restore刪鍵、Bitmap覆寫順序/等比夾制皆待實機確認；平行 A 域改動未納入判定。滾輪算術以鏡像程式驗證（U9逐項）。
