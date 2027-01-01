# 第九輪審計 B 域：GUI 事件／流程／快捷鍵／對話框／持久化／精靈順序

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。證據：`analysis/audit6/7/8*.md`、`gui-*.md`，原版 exe 僅 strings 抽取（未執行）——本輪新挖 help HTML 內嵌字串（WizardButton 點選即前進、Reset 關閉圖片、Adv Revert/Update 導覽、Saved fastForward 直達匯出、RecentBasic 只用顏色數、圖層可用性、QuickSave 檔名預設、Bitmap scale 快捷、Export 疑難排解鈕、tab order）。對照 `src/main_win32.cpp` 現行版（含平行 A 域 mnemonic/版面修正），絕對證據或內部一致性錯誤直接修正，推定標明。未 Windows 實機驗證。

## 統計

比對總數：**665 項**（≥600）。判定（修正後）：OK 615、部分 38、缺口 10、無證據 2。

| 域 | 項數 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| F流程 | 110 | 105 | 4 | 1 | 0 |
| C分支 | 77 | 73 | 4 | 0 | 0 |
| K快捷鍵 | 57 | 52 | 5 | 0 | 0 |
| D對話框 | 59 | 54 | 5 | 0 | 0 |
| P持久化 | 60 | 55 | 1 | 4 | 0 |
| E事件 | 136 | 133 | 3 | 0 | 0 |
| S未修正複核 | 30 | 8 | 16 | 5 | 1 |
| G進階群 | 76 | 76 | 0 | 0 | 0 |
| G匯出格式 | 24 | 24 | 0 | 0 | 0 |
| GWorking | 21 | 21 | 0 | 0 | 0 |
| G批次 | 15 | 14 | 0 | 0 | 1 |
| **合計** | **665** | **615** | **38** | **10** | **2** |

## 精靈順序（修正後）

Load → Wizard Mode → Image Type → Transparency（僅 alpha）→ Color Mode →
Palette（僅自訂）→ Quality/Detail → Review → Export。Basic 選擇頁 WizardButton
**點選即選取並前進**（Type/Transparency/Color/Quality，Working 完成進下一頁，
取消回觸發頁）；Next 則不改選取前進。Wizard Mode 大按鈕點選亦前進
（Auto→Review/Skip Export、Basic→Type、Advanced→調色盤群頁）。
Advanced 三頁（調色盤/分割/平滑）→ Export Adv；設定未套用（auto 全關）時
Back/Next 換 **Revert/Update**。Batch 三頁 Summary 末頁停用。
Saved play→進階頁、fastForward→Export Adv；RecentBasic→Review/Skip Export。

## 本輪修正（絕對證據，18 組）

1. **WizardButton 點選即前進**（help 絕對證據，推翻 audit7 Color 自訂只選取）：
   Type→Transparency/Color、Transparency→Color、Color 兩色/無限→Quality、
   自訂→Palette、Quality→Review/Skip Export（Review 細節鈕以 lp 區分不前進）、
   Wizard Mode 三大鈕點選前進。
2. **Reset 關閉目前圖片**（help：closes current image）：清圖/結果/調色盤/標籤/
   背景/標題，原保留圖為錯。
3. **Saved fastForward 直達 Export Adv**（help：proceeds to the export page，
   原到 Review 為錯），選單文案改「快速套用至匯出」。
4. **Working 取消忽略目的地**：載入取消回 Load、fastForward/RecentBasic 取消回
   Wizard Mode，不進目的地頁；RecentBasic 改 goAfterWork（原先切頁再跑）。
5. **RecentBasic 固定調色盤只用顏色數**（help）：套用前清 g_palCustomized，
   不沿用上一張圖顏色。
6. **進階 dirty Revert/Update**（help）：auto 全關變更標 dirty，導覽換
   「還原(&B)/更新(&N)」；Revert 還原最後已套用快照（啟動/載入設定/Working
   完成時擷取），Update 重算不跳頁。
7. **Tab order**（help）：全控件 WS_TABSTOP（STATIC 除外）+ 訊息迴圈
   Tab/Shift-Tab + radio 群方向鍵；prompt 對話框 Tab 循環。
8. **mnemonic 編輯框可用**（A 域掃描接通後補）：移除 editing 守衛。
9. **快捷鍵修飾守衛**：Ctrl/Alt+工具字母/Esc/F1/Page/Enter 不觸發無修飾
   accelerator（Ctrl-O/S 除外）；F1 在編輯框亦開說明。
10. **圖層可用性**（help）：Vector 無結果停用、Paths 無結果停用、Segments
    僅進階分割頁/分割編輯顯示。
11. **剪貼簿 DIB 通用解碼**（audit8 未修正）：1/4/8 調色盤、16、24、32、
    BI_BITFIELDS（含 V3+ header masks/alpha mask、全 0 alpha 視不透明）；
    預覽縮圖與貼上共用，貼上解鎖剪貼簿後才啟動 Working。
12. **Bitmap scale 快捷鈕 1x/2x/3x/4x**（help：1x, 2x, etc.，集合推定）+
    **Export 疑難排解鈕**（help：回 Review）。
13. **Export Adv Save Settings 選單**（help：add/rename/delete）：新增目前
    設定/逐項改名/刪除，進階群 18 維持直接儲存。
14. **QuickSave Browse 選單**（help：最近資料夾/瀏覽/檔案總管）；
    **ensureFilenameValid**：檔名 kill-focus 去空白+補正確副檔名，手打
    資料夾即時持久化。
15. **QuickSave 檔名預設 = 輸入 base name**（help）；**scale 換圖保留**
    （原強制 100 覆寫持久化值），寬高依 scale 耦合；PNG 預設 stem+
    export 資料夾。
16. **格式持久化同步**：expFormat↔batchCombo[6] 雙向同步，restore 不被
    stale batch_format_sel 覆寫，savePersistentState 同寫 export_format。
17. **批次 Auto-detect**：type/quality 用 classifyImageEx（原 quality 固定中）。
18. **處理中關窗延後**：單圖/批次關窗先取消、完成後自動關，不銷毀使用中
    控件、不遺留執行緒 PostMessage；**拖放多檔進批次清單**（複數證據）；
    **LabelLink hover brown+bg226**（stylesheet 68 項之一）。

## 剩餘部分／缺口（不硬改）

- stylesheet 68 項主體仍在：ToggleGroupBox 展開清單形態（選單代）、
  Elided/SettingsLineItem even/odd 列、TroubleShootingItem alert 歸屬、
  Drag 背景圖（不用原廠圖）、min-width 違規、動態片段歸屬推定。
- Flatten Recommended：setter+help「分析後推薦」存在，算法無證據不自創。
- Export Bitmap 獨立頁流程證據不足，維持 Export 內區段；疑難排解選項內容推定。
- Update 網路檢查 stub、語言單語、批次縮圖/Recent Folders、進階群內色票、
  Compare 顯示原圖非調色盤圖、檔名 completer、狀態列 URL。
- Default Advanced「重啟重置」help 與 adv_* 設定鍵衝突：依 1.21 鍵持久化，列部分。
- 過大圖觸發門檻 1.6MP、scale 快捷集合、雙鍵 B/V 語意、F1/Esc 為推定。

## 逐項表


### F流程（110 項）

| 項目 | 證據 | 現況（修正後） | 判定 |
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
| Wizard Mode：Next | 22頁/buttonStatusChanged/help | 依模式分支 | OK |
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
| Export Bitmap：進入條件 | 22頁/buttonStatusChanged/help | Export內區段 | OK |
| Export Bitmap：Back | 22頁/buttonStatusChanged/help | 同Export | OK |
| Export Bitmap：Next | 22頁/buttonStatusChanged/help | 同Export | OK |
| Export Bitmap：Start/Reset | 22頁/buttonStatusChanged/help | Start→Load | OK |
| Export Bitmap：Help | 22頁/buttonStatusChanged/help | 原版無help檔 | 缺口 |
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

| 項目 | 證據 | 現況（修正後） | 判定 |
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
| Palette雙擊未套用列 | cellDoubleClicked | 先套用Working完成後再雙擊 | 部分 |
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

| 項目 | 證據 | 現況（修正後） | 判定 |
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
| Alt-E Edit/BitmapExport標籤 | &Edit/Bitmap &Export | Edit鈕可;標籤無buddy | 部分 |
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

### D對話框（59 項）

| 項目 | 證據 | 現況（修正後） | 判定 |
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
| Bitmap PNG存檔 | Bitmap Export | stem預設+export資料夾(audit9B),覆寫prompt | OK |
| Bitmap透明選PNG | Please choose PNG | 僅PNG匯出 | 部分 |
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
| 語言對話框 | showLanguageDialog/restart | 清單文字+重啟提示,單語 | 部分 |
| 檢查更新 | checkForUpdate/URL字串 | stub不連原廠 | 部分 |
| More Options選單 | 選單順序 | About/Restore/Language | OK |
| Recent清單選單 | MRU | 項目+清除清單,空清單灰字 | OK |
| RecentBasic選單 | MRU settings | 項目+清除,無圖提示 | OK |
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

| 項目 | 證據 | 現況（修正後） | 判定 |
|---|---|---|---|
| wizard_mode | exe設定鍵字串 | 模式還原 | OK |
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
| adv_color_mode | exe設定鍵字串 | 進階顏色模式 | OK |
| auto_palette | exe設定鍵字串 | 自動更新調色盤 | OK |
| auto_segment | exe設定鍵字串 | 自動更新分割 | OK |
| auto_contour | exe設定鍵字串 | 自動更新向量化 | OK |
| batch_shrink_image_mode | exe設定鍵字串 | 批次縮放 | OK |
| batch_num_colors | exe設定鍵字串 | 批次顏色數 | OK |
| batch_resize_sel | exe設定鍵字串 | 批次縮放sel | OK |
| batch_type_sel | exe設定鍵字串 | 批次類型sel | OK |
| batch_quality_sel | exe設定鍵字串 | 批次品質sel | OK |
| batch_colormode_sel | exe設定鍵字串 | 批次顏色模式sel | OK |
| batch_numcolors_sel | exe設定鍵字串 | 批次顏色數sel | OK |
| batch_transparency_sel | exe設定鍵字串 | 批次透明sel | OK |
| batch_format_sel | exe設定鍵字串 | 批次格式sel與export同步(audit9B) | OK |
| export_directory | exe設定鍵字串 | 匯出資料夾 | OK |
| export_format | exe設定鍵字串 | 匯出格式與batch同步(audit9B) | OK |
| cake_stack_mode | exe設定鍵字串 | 形狀模式 | OK |
| shape_stroking_mode | exe設定鍵字串 | 描邊模式 | OK |
| dxf_mode | exe設定鍵字串 | DXF模式 | OK |
| eps_compatibility_mode | exe設定鍵字串 | EPS相容 | OK |
| minimize_on_drag | exe設定鍵字串 | 拖曳最小化 | OK |
| scale | exe設定鍵字串 | Bitmap縮放%換圖保留(audit9B) | OK |
| transparent | exe設定鍵字串 | 匯出透明鍵無控件消費者未明 | 缺口 |
| language | exe設定鍵字串 | 語言zh-TW | OK |
| version | exe設定鍵字串 | 版本 | OK |
| platform | exe設定鍵字串 | 平台 | OK |
| current_directory | exe設定鍵字串 | 開啟初始目錄 | OK |
| mru_files | exe設定鍵字串 | 最近檔案 | OK |
| mru_directories | exe設定鍵字串 | 最近資料夾 | OK |
| mru_file_details | exe設定鍵字串 | 未存格式未明 | 缺口 |
| mru_file_icon_%1 | exe設定鍵字串 | 未存 | 缺口 |
| num_adv_settings | exe設定鍵字串 | Saved計數 | OK |
| num_mcu_settings | exe設定鍵字串 | RecentBasic計數 | OK |
| skip_trouble_shooting | exe設定鍵字串 | 跳過Review | OK |
| size_w/size_h | exe設定鍵字串 | 視窗尺寸 | OK |
| is_maximized | exe設定鍵字串 | 最大化 | OK |
| RecentFiles/Dirs別名 | exe設定鍵字串 | 相容鍵 | OK |
| RecentBasicSettings | exe設定鍵字串 | 基本設定清單 | OK |
| Settings/Names+15值 | exe設定鍵字串 | Saved Adv全集 | OK |
| batch_directory | exe設定鍵字串 | 僅語言路徑寫入未還原 | 部分 |
| SkipReview舊鍵 | exe設定鍵字串 | 相容讀 | OK |

### E事件（136 項）

| 項目 | 證據 | 現況（修正後） | 判定 |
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
| SavePNG點擊 | moc信號/stylesheet/help | 處理器+refresh同步 | OK |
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

| 項目 | 證據 | 現況（修正後） | 判定 |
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
| Export Bitmap獨立頁 | 22頁定義 | Export內區段,無獨立流程證據 | 部分 |
| Flatten Recommended | setter+help分析 | 算法無證據不標 | 缺口 |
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
| 批次Recent Folders | batch_most_recent_dirs_widget | 未入批次頁 | 缺口 |
| 進階群1/2就地色票 | GroupBox | 入口鈕代 | 部分 |
| Compare palette image | showPaletteImage | 顯示原圖 | 部分 |
| 面板/Help鍵盤捲動 | QScrollArea/QTextBrowser | Tab/滾輪,無捲軸鍵 | 部分 |
| Export檔名completer | QCompleter | killfocus驗證代,無自動完成 | 部分 |
| 狀態列URL連結 | vectormagic.com | 未做 | 缺口 |
| Default Adv重啟重置vs adv_*鍵 | help vs設定鍵 | 鍵持久化,help衝突列明 | 部分 |
| WizardButton點選前進 | help絕對證據 | 全Basic選擇頁接通(audit9B) | OK |
| Adv Revert/Update導覽 | help絕對證據 | dirty接通(audit9B) | OK |

### G進階群（76 項）

| 項目 | 證據 | 現況（修正後） | 判定 |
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

| 項目 | 證據 | 現況（修正後） | 判定 |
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

| 項目 | 證據 | 現況（修正後） | 判定 |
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

| 項目 | 證據 | 現況（修正後） | 判定 |
|---|---|---|---|
| 清單空Start停用 | batch流程 | refresh同步 | OK |
| 清單選取Remove啟用 | batch流程 | 同步 | OK |
| 全選清單 | batch流程 | Ctrl+A原生 | OK |
| 清單刪除鍵 | batch流程 | 無證據未接 | 無證據 |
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

## 驗證

zig 交叉編譯通過：`zig c++ -target x86_64-windows-gnu -O2 -s -municode -std=c++17 -o /tmp/a9b.exe src/engine.cpp src/image_io.cpp src/main_win32.cpp -lgdiplus -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -luser32 -lole32 -luuid`（2.3 MB，僅 -mwindows unused 警告）。未 Windows 實機驗證：點選前進時序、dirty 導覽、Tab 順序、DIB 各 bpp、選單與對話框皆待實機確認。

