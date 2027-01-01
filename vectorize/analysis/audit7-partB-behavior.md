# GUI 流程/快捷鍵/對話框/持久化審計子域 B — audit7

方法:原版未執行;以 `analysis/gui-*.md` 證據與 audit6 未修正清單逐項對照 `src/main_win32.cpp`,絕對證據者直接修正,推定標明。與 A 域分工:B 負責跳轉邏輯/條件,A 負責按鈕狀態;同檔併行修改,改前重讀最小化。未做 Windows 實機驗證。

## 統計

- 比對總數:**449 項**(audit6 449 項逐項複核更新判定)
- A 頁面流程:88 項(OK 54、部分 30、缺口 4、錯誤 0、無絕對證據 0、不做 0)
- B 選擇/預設:56 項(OK 45、部分 9、缺口 1、錯誤 0、無絕對證據 1、不做 0)
- C 啟用/停用:48 項(OK 39、部分 8、缺口 1、錯誤 0、無絕對證據 0、不做 0)
- D 快捷鍵:47 項(OK 24、部分 22、缺口 0、錯誤 0、無絕對證據 1、不做 0)
- E 選單/對話框:56 項(OK 34、部分 20、缺口 2、錯誤 0、無絕對證據 0、不做 0)
- F 持久化:49 項(OK 13、部分 32、缺口 0、錯誤 0、無絕對證據 0、不做 4)
- G 圖層/工具/事件:48 項(OK 30、部分 14、缺口 3、錯誤 0、無絕對證據 1、不做 0)
- H 進階/匯出/批次行為:57 項(OK 38、部分 17、缺口 2、錯誤 0、無絕對證據 0、不做 0)
- 判定合計:OK 277、部分 152、缺口 13、錯誤 0、無絕對證據 3、不做 4
- audit6 判定:OK 209、部分 120、缺口 78、錯誤 33;本輪錯誤清零,缺口降至 13。

## 本輪修正(audit7B)

- **B/V 按住彈回**:移除 accelerator 永久切換,訊息迴圈 WM_KEYDOWN/UP 按住暫時 Bitmap/Vector、放開還原 base view/seg;Ctrl/Alt/編輯框不攔,auto-repeat 不覆寫 base。雙鍵同按語意推定(最後按下優先)。
- **Paste 分類**:Load/Paste 共用 finishLoadImage——分類/Recommended/類型 radio/preset/清舊 result·調色盤·標籤·undo/點陣尺寸同步;無圖訊息;HDROP 不雙重確認。
- **過大圖對話框**:Load/Paste 超 1.6MP(縮圖門檻證據,觸發門檻推定)詢問縮小/保留/取消,縮小整數倍率同 shrinkForBatch。
- **換圖確認**:分割/調色盤已編輯時 Overwrite Segmentation/Palette Edits 確認。
- **Help 底層停用**:Help 開啟隱藏 sidebar 控件+WM_COMMAND 白名單擋底層,僅 Help/導覽/圖層可操作,導覽關 Help(推定)。
- **Working/批次白名單**:busy/batch 期間僅取消/說明/圖層/浮動導覽,其餘全擋(修訊息泵導覽);批次進 Working 頁,bar1=taskProgress、bar2=batchProgress+label(配對推定),單工隱藏 bar2;Cancel/Esc→Cancelling 停用。
- **Saved 設定全集**:命名 prompt(Change Settings Label)+覆寫確認+rename/delete(逐值)+四動作子選單(開啟/快速套用/重新命名/刪除,play/fastForward 語意推定);存讀 15 值(顏色/複雜度/最小像素/平滑/節點/銳角/cluster/敏感度/AA 拒絕/AA 調色盤/AA 輪廓/顏色模式/三 auto);批次頁 Saved 入口且實際套用於批次;num_adv_settings/num_mcu_settings 計數。
- **持久化鍵**:save/restorePersistentState 補 wizard_mode/use_advanced_mode/image_category/image_quality/palette_mode/num_palette_colors/flatten_image_mode+color/adv_* 全集/batch_*+六下拉/cake_stack/shape_stroking/dxf/eps_compatibility/minimize_on_drag/scale/language/version/platform/export+batch directory/current_directory/mru_files+mru_directories 別名;關閉存、下拉/minimize/scale 即時存;Restore Defaults 逐鍵清除+控件重置。
- **Improve 疑難排解專頁 extra8**:goToTroubleShootingPage;調整細節/自訂顏色/編輯分割/移除背景/手動進階/完成匯出,子頁與 Palette/Export 來源返回(頁面選項內容推定)。
- **Undo/Redo/Revert enable 同步**:Seg/Bg undo·redo 堆疊、Revert 依 customized/標籤差異;pushUndo/afterSegEdit/setCustomColor/背景操作後即時更新。
- **Drag 雙擊**:改 ShellExecute 開啟預設程式(STN_DBLCLK+子類雙擊),不再 Quick Save;拖出與雙擊共用暫存檔。
- **Revert Palette**:僅還原調色盤編輯(revertPaletteEdits+orig 快照),不再全域 preset 重置。
- **進階群1/2 入口**:開啟調色盤按鈕,來源追蹤回進階(群內色票未嵌,部分)。
- **批次**:NumColors 32→24 與 clamp 一致;同 stem 輸出衝突偵測(確認/跳過);transparency 執行前擷取。
- **匯出**:EPS 相容模式下拉接 exportText;Bitmap Scale% 與寬高雙向同步;移除永遠隱藏 Fit 死按鈕;Import 移除 Recommended 誤標。
- **快捷鍵**:移除無證據 Backspace/Browser Back/Forward;Enter/Page 焦點在按鈕/清單/下拉/編輯框不攔截;命令列載入進 Wizard Mode;Cancel mnemonic(&C)、Revert(&V) 等(A 域補多數 mnemonic)。
- **語言**:Application Language 清單+restart 提示+language 持久化(單語偏離,部分)。

## 精靈順序流程專章

順序:Load → Wizard Mode → Image Type → Transparency(條件)→ Color Mode → Palette(條件)→ Quality/Detail → Working(任一重算)→ Review → Export;Advanced/Fully Automatic 為 Wizard Mode 分支。

| 頁面 | 進入條件 | Back 去向 | Next 去向 | 分支/備註 |
|---|---|---|---|---|
| Load Image | 起始頁;有圖才Next enable | 停用 | Wizard Mode | Import/Paste成功→Working→Wizard Mode;Batch→批次頁;命令列→Wizard Mode |
| Wizard Mode | Load Next/載入完成 | Load | 依模式分支 | Basic→Image Type;Advanced→進階頁;Fully Automatic→Review(Skip→Export);Recent Basic/Saved Adv入口 |
| Image Type | Basic分支 | Wizard Mode | 有alpha→Transparency;無→Color Mode | Recommended=classifier;Paste同分類 |
| Transparency | Basic且圖片有alpha(條件頁) | Image Type | Color Mode | hover預覽,點擊flatten重算;無alpha跳過 |
| Color Mode | Basic | 有alpha→Transparency;無→Image Type | 自訂→Palette;兩色/無限→Quality/Detail | 兩色/無限點擊重算停留;自訂選取後Next進調色盤 |
| Palette Selection | Color Mode自訂/Review自訂/進階群1,2/疑難排解自訂 | 依來源:Color Mode/Review/進階/疑難排解 | 依來源:Quality/Review/進階/疑難排解 | 單擊建議調色盤套用→Working;雙擊前進依來源 |
| Quality/Detail | Basic非自訂或Palette後 | 自訂→Palette;否則Color Mode | Review;Skip勾選→Export | 標題依類型:Photo=Output Detail,Logo/AA=Input Quality |
| Working | 任一向量化/批次執行 | 導覽隱藏+白名單擋 | 完成回原頁/afterWork目的地;取消回原頁/批次頁 | bar1=task,bar2=batch(配對推定);單工隱藏bar2;Cancel→Cancelling |
| Review | Quality Next/Auto Next/Saved快速套用 | Quality/Detail | Export(Done/Next) | 細節/顏色/編輯分割/移除背景/手動挑選/Skip;Skip影響下次Quality/Auto |
| Export | Review Done/Next,Skip,進階Next,疑難排解完成 | 依來源:Review/疑難排解 | 末頁停用 | Save/Quick Save/Drag(雙擊開啟)/Bitmap/Options |
| Advanced | Wizard Mode進階分支/Saved開啟/疑難排解手動挑選 | Wizard Mode | Export | 19群;Improve→疑難排解;Save Settings命名;群1/2→Palette;背景→子頁回進階 |
| Fully Automatic | Wizard Mode自動分支 | Wizard Mode | Review;Skip→Export | 點選套preset;載入仍先Wizard Mode(部分,原版單擊行為未證) |
| 疑難排解(extra8) | 進階Improve Result | 來源(進階) | Export | 調整細節→Review;自訂→Palette回本頁;編輯/背景子頁回本頁;手動→進階;完成→Export回本頁 |
| Edit Segmentation(extra3) | Review編輯/疑難排解編輯 | 來源 Review/疑難排解 | 來源 | Undo/Redo/Revert enable同步 |
| Remove Background(extra4) | Review/進階/疑難排解 | 來源 | 來源 | Undo/Redo/Revert enable同步 |
| Batch(extra2) | Load Batch | 先捲頂再Load | 同頁段落捲動(Processing→Settings→Summary) | 六下拉+Saved Adv套用;執行→Working→回批次看log |
| Start Page/Reset | 任一頁Alt-R/起始頁鈕 | — | Load(step0) | 非Load回Load保留圖/結果;Load頁部分重置(原版語意推定) |
| Help overlay | F1/說明鈕 | 關閉回原頁 | 導覽鍵關Help後跳轉(推定) | 底層隱藏+命令擋;Back/Next/Contents/Close |

條件頁:Transparency 僅 alpha 圖;Palette 僅自訂顏色(或 Review/進階/疑難排解入口);Working 為覆蓋狀態非線性頁;Skip 使 Quality/Auto 直達 Export 且 Export Back 仍回 Review。

## 剩餘缺口/部分/無證據

- 缺口:Update 網路檢查 stub;狀態列 URL 連結;面板/Help 鍵盤捲動與捲軸;批次縮圖清單與 Recent Folders;Transparency Recommended 動態計算;進階 Palette/Segmentation/Smoothing Help key;Export Bitmap Help(原版無檔)。
- 部分:疑難排解頁選項內容、Working 雙條配對、過大觸發門檻、play/fastForward 語意、Help 導覽關閉、Start/Reset 語意、Fully Automatic 載入行為均推定;進階群內色票未嵌(僅入口);Compare 顯示原圖非調色盤圖;剪貼簿預覽縮圖未做;transparent 匯出鍵無控件(消費者未明);mru_file_details/recommended_flatten_image_mode 格式未明;Zoom 100% 與 Fit 未分絕對縮放;調色盤單擊進 Working 可能吞雙擊;批次三頁合併捲動;語言單語;Export 檔名 completer 僅副檔名。
- 無絕對證據:F1 Help、Seg Pencil 半徑、Batch Resize 預設——保留現況不硬改。
- 不做:EULA/product key/Activate/Trial 等授權項(4 項)。

## 逐項比對表(audit6 449 項複核)

### A 頁面流程

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Load Image（page0）：Next | 22頁定義/buttonStatusChanged | 無圖 Next 停用 L1446 | OK |
| Load Image：Back | 22頁定義/buttonStatusChanged | Back 停用 L1444 | OK |
| Load Image：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | Reset 部分重置 L3129-3137；audit7B:audit6補 | OK |
| Load Image：Help | wp_*.html（Working/Bitmap 無） | help key0 L2664,2671 | OK |
| Batch Processing（extra2 合併頁）：Next | 22頁定義/buttonStatusChanged | Next→page2/step0 載入步 L3163；audit7B:audit6同頁段落捲動,三頁合併 | 部分 |
| Batch Processing：Back | 22頁定義/buttonStatusChanged | step0 時 Back 被停用 L1444；audit7B:audit6先捲頂再回Load | OK |
| Batch Processing：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁、狀態保留 L3136；audit7B:audit6補 | OK |
| Batch Processing：Help | wp_*.html（Working/Bitmap 無） | 與 Settings/Summary 共用 key12 | 部分 |
| Batch Settings（extra2 合併頁）：Next | 22頁定義/buttonStatusChanged | 無獨立 Next，併入批次頁 L1824-1878 | 部分 |
| Batch Settings：Back | 22頁定義/buttonStatusChanged | 無獨立 Back | 部分 |
| Batch Settings：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 同上；audit7B:audit6補 | OK |
| Batch Settings：Help | wp_*.html（Working/Bitmap 無） | 共用 key12 | 部分 |
| Batch Summary（extra2 合併頁）：Next | 22頁定義/buttonStatusChanged | 無獨立頁，摘要併入 L1867-1872 | 部分 |
| Batch Summary：Back | 22頁定義/buttonStatusChanged | 無獨立 Back | 部分 |
| Batch Summary：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 同上；audit7B:audit6補 | OK |
| Batch Summary：Help | wp_*.html（Working/Bitmap 無） | 共用 key12 | 部分 |
| Wizard Mode（page1）：Next | 22頁定義/buttonStatusChanged | Next→主流程 L3160 | OK |
| Wizard Mode：Back | 22頁定義/buttonStatusChanged | Back→載入頁 L3156 | OK |
| Wizard Mode：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁 L3136；audit7B:audit6補 | OK |
| Wizard Mode：Help | wp_*.html（Working/Bitmap 無） | key1 L2672 | OK |
| Image Type（step1）：Next | 22頁定義/buttonStatusChanged | Next→透明/顏色模式 L3164-3166 | OK |
| Image Type：Back | 22頁定義/buttonStatusChanged | Back→step0 開圖步，非模式頁 L3155；audit7B:audit6回Wizard Mode | OK |
| Image Type：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Image Type：Help | wp_*.html（Working/Bitmap 無） | key21 L2680 | OK |
| Transparency（extra0）：Next | 22頁定義/buttonStatusChanged | Next→顏色模式 L3161 | OK |
| Transparency：Back | 22頁定義/buttonStatusChanged | Back→類型 L3149 | OK |
| Transparency：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Transparency：Help | wp_*.html（Working/Bitmap 無） | key10 L2673 | OK |
| Output Detail (photo)（step3）：Next | 22頁定義/buttonStatusChanged | Next→Review/跳過匯出 L3168-3172 | OK |
| Output Detail (photo)：Back | 22頁定義/buttonStatusChanged | Back→顏色模式 L3154 | OK |
| Output Detail (photo)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Output Detail (photo)：Help | wp_*.html（Working/Bitmap 無） | key23 通用細節說明 | 部分 |
| Input Quality (logo_aa)（step3）：Next | 22頁定義/buttonStatusChanged | 同上 | OK |
| Input Quality (logo_aa)：Back | 22頁定義/buttonStatusChanged | 同上 | OK |
| Input Quality (logo_aa)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Input Quality (logo_aa)：Help | wp_*.html（Working/Bitmap 無） | key23 未分 aa | 部分 |
| Input Quality (logo)（step3）：Next | 22頁定義/buttonStatusChanged | 同上 | OK |
| Input Quality (logo)：Back | 22頁定義/buttonStatusChanged | 同上 | OK |
| Input Quality (logo)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Input Quality (logo)：Help | wp_*.html（Working/Bitmap 無） | key23 未分 logo | 部分 |
| Color Mode（extra7）：Next | 22頁定義/buttonStatusChanged | Next→細節 L3162 | OK |
| Color Mode：Back | 22頁定義/buttonStatusChanged | Back→透明/類型 L3150-3151 | OK |
| Color Mode：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Color Mode：Help | wp_*.html（Working/Bitmap 無） | key17 L2679 | OK |
| Palette Selection (fixed)（extra1）：Next | 22頁定義/buttonStatusChanged | Next 通用回 page2，step 不變 L3163；audit7B:來源追蹤Next | OK |
| Palette Selection (fixed)：Back | 22頁定義/buttonStatusChanged | Back 回 step 不變頁 L3153 | 部分 |
| Palette Selection (fixed)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Palette Selection (fixed)：Help | wp_*.html（Working/Bitmap 無） | key11 L2674 | OK |
| Palette Selection (adv)（進階群1-5 合併）：Next | 22頁定義/buttonStatusChanged | Next 只增 step L3168；audit7B:audit7B開啟調色盤入口;群內色票未嵌 | 部分 |
| Palette Selection (adv)：Back | 22頁定義/buttonStatusChanged | Back 只減 step L3155 | 部分 |
| Palette Selection (adv)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Palette Selection (adv)：Help | wp_*.html（Working/Bitmap 無） | 無 adv palette help key | 缺口 |
| Image Segmentation (adv)（進階群6-10 合併）：Next | 22頁定義/buttonStatusChanged | 同上 | 部分 |
| Image Segmentation (adv)：Back | 22頁定義/buttonStatusChanged | 同上 | 部分 |
| Image Segmentation (adv)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Image Segmentation (adv)：Help | wp_*.html（Working/Bitmap 無） | 無 adv segment help key | 缺口 |
| Edit Segmentation（extra3）：Next | 22頁定義/buttonStatusChanged | Next→Review(step4) L3163 | 部分 |
| Edit Segmentation：Back | 22頁定義/buttonStatusChanged | Back→Review L3153 | 部分 |
| Edit Segmentation：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Edit Segmentation：Help | wp_*.html（Working/Bitmap 無） | key13 L2676 | OK |
| Remove Background（extra4）：Next | 22頁定義/buttonStatusChanged | Next→原 step 頁 L3163 | 部分 |
| Remove Background：Back | 22頁定義/buttonStatusChanged | Back→原 step 頁 L3153 | 部分 |
| Remove Background：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Remove Background：Help | wp_*.html（Working/Bitmap 無） | key14 L2677 | OK |
| Path Smoothing (adv)（進階群13-17 合併）：Next | 22頁定義/buttonStatusChanged | Next 只增 step；audit7B:audit7B開啟調色盤入口;群內色票未嵌 | 部分 |
| Path Smoothing (adv)：Back | 22頁定義/buttonStatusChanged | Back 只減 step | 部分 |
| Path Smoothing (adv)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Path Smoothing (adv)：Help | wp_*.html（Working/Bitmap 無） | 無 smoothing help key | 缺口 |
| Export Result (single)（extra5）：Next | 22頁定義/buttonStatusChanged | Next→Review L3163 | 部分 |
| Export Result (single)：Back | 22頁定義/buttonStatusChanged | Back→Review L3153 | OK |
| Export Result (single)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Export Result (single)：Help | wp_*.html（Working/Bitmap 無） | key15 L2678 | OK |
| Export Result (adv)（extra5 共用）：Next | 22頁定義/buttonStatusChanged | 與 single 共用 Next | 部分 |
| Export Result (adv)：Back | 22頁定義/buttonStatusChanged | 與 single 共用 Back | 部分 |
| Export Result (adv)：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Export Result (adv)：Help | wp_*.html（Working/Bitmap 無） | 共用 key15 | 部分 |
| Review Result（step4）：Next | 22頁定義/buttonStatusChanged | Next 直接 Save 對話框 L3176-3177 | 部分 |
| Review Result：Back | 22頁定義/buttonStatusChanged | Back→細節 L3155 | OK |
| Review Result：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Review Result：Help | wp_*.html（Working/Bitmap 無） | key24 L2682 | OK |
| Export Bitmap（extra5 合併）：Next | 22頁定義/buttonStatusChanged | 無獨立 Next | 部分 |
| Export Bitmap：Back | 22頁定義/buttonStatusChanged | 無獨立 Back | 部分 |
| Export Bitmap：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 回起始頁；audit7B:audit6補 | OK |
| Export Bitmap：Help | wp_*.html（Working/Bitmap 無） | 原版無 help 檔，我方共用匯出說明 | 缺口 |
| Working（extra6）：Next | 22頁定義/buttonStatusChanged | 按鈕隱藏 L1440-1443，鍵盤 Next 未擋 L3947-3949；audit7B:audit7B白名單擋鍵盤導覽 | OK |
| Working：Back | 22頁定義/buttonStatusChanged | 按鈕隱藏，鍵盤 Back 未擋；audit7B:audit7B白名單擋 | OK |
| Working：StartOver/Reset | &Reset/Sta&rt Page/Alt-R | 按鈕隱藏，Alt-R 缺、鍵盤導覽未擋；audit7B:audit6補 | OK |
| Working：Help | wp_*.html（Working/Bitmap 無） | Help 鈕仍可開 L1383,2904 | 部分 |

### B 選擇/預設

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Load 三選順序 Import/Paste/Batch | 定義順序 | 同序 L1495-1503 | OK |
| Load 預設無選取 | 截圖/定義 | 無 checked | OK |
| Load Import Recommended 標示 | 無證據標 Import | 藍調+建議 L3683-3684；audit7B:audit7B移除誤標 | OK |
| Mode 三選 Auto/Basic/Advanced | 定義順序 | 同序 L1507-1514 | OK |
| Mode 預設 Basic | 截圖 | g_mode=BASIC L44 | OK |
| Mode Recommended=Basic | stylesheet/截圖 | 藍調 L3683 | OK |
| Mode 點選後停留待 Next | WizardButton 選取+Next | 停留 page1 L3139-3142 | OK |
| Auto 點選即運算 | Fully Automatic single-click | applyPreset 但仍停模式頁 L3141 | 部分 |
| Type 三選 Photo/AA/Logo 順序 | 定義順序 | 同序 L1651-1655 | OK |
| Type 無 Auto 選項 | 僅三選 | 無 Auto | OK |
| Type 預設=分類器 | Recommended 行為 | 載入分類選取 L771-777 | OK |
| Type Recommended 動態 | 分類器 | 動態 L3681-3682 | OK |
| Paste 後分類/Recommended | 同載入流程 | 貼上未分類 L855-860；audit7B:audit7B共用finishLoadImage分類/Recommended/尺寸同步 | OK |
| Transparency 三選順序 | 定義 | Leave/White/Custom L1534-1536 | OK |
| Transparency 預設 Leave | 首項 | checked L1537 | OK |
| Transparency Recommended 動態 | recommended_flatten_image_mode 鍵 | 固定 Leave，無推薦計算 | 缺口 |
| Transparency hover 預覽 | hoveredWithButtonId | hover 壓平 L2713-2731,3511-3530 | OK |
| Quick-color 8 色順序 | 色票證據 | 同序 L110-111 | OK |
| Flatten 滴管 hover/Ctrl 混合 | flattenEyeDropperHover/Press(bool) | 僅點擊取色 L3442-3456 | 部分 |
| Quality High/Medium/Low 順序 | 定義 | 高/中/低 L1670-1674 | OK |
| Quality 預設 Medium | usually best | 中 checked L1681 | OK |
| Quality Recommended=Medium | 說明文字 | 藍調 L3684 | OK |
| Photo 標題 Output Detail | wp_photo_detail | 依類型切換 L1404-1406 | OK |
| AA 標題 Input Quality | wp_logo_aa_quality | 切換 L1407-1409 | OK |
| Logo 標題 Input Quality | wp_logo_quality | 切換 L1410-1412 | OK |
| Color Mode Two/Custom/Unlimited 順序 | 定義 | 同序 L1628-1630 | OK |
| Color Mode 預設 Unlimited | Review 截圖 | checked L1631, g_colorMode=2 L147 | OK |
| Two Colors=固定2色 | palette_mode | slider=2+運算 L3059-3062 | OK |
| Custom 點選行為 | 選取後 Next 進調色盤 | 點選立即跳調色盤 L3063-3065 | 部分 |
| Unlimited=自動色數 | flexible palette | autoColors 開 L3066-3068 | OK |
| Review Done Reviewing | 定義 | 進匯出 L3123 | OK |
| Review Detail 高/中/低 | 截圖 | 三鈕 L1692-1696，checked 未同步 | 部分 |
| Review Colors Unlimited | 截圖 | 未設 g_colorMode=2 L3071-3073；audit7B:audit6同步colorMode | OK |
| Review Colors Custom | 截圖 | 未設 g_colorMode=1 L3125；audit7B:audit6同步colorMode | OK |
| Review Skip 預設 | checkbox+skip_trouble_shooting | 登錄還原 L2779-2780 | OK |
| Export 預設格式 | export_format | 登錄還原 L2793-2805 | OK |
| Export 格式選取不存檔 | Formats 選單 | 選格式同步 L3106-3116 | OK |
| Batch Resize 預設 | 下拉 Avoid/As recommended | 預設末項 As recommended L1837,1842 | 無絕對證據 |
| Batch Type 預設 Auto-detect | 下拉末項 | 末項 L1837,1843 | OK |
| Batch Quality 預設 Auto-detect | 下拉末項 | 末項，運算固定中 L2165 | 部分 |
| Batch ColorMode 預設 Auto-detect | 下拉末項 | 末項 L1845 | OK |
| Batch NumColors 選項/預設 | %1 colors/Auto-detect | 16/32/Auto，32 實際夾24 L1846,2169-2171；audit7B:audit7B 24色 | OK |
| Batch Transparency 預設 Auto-detect | 下拉末項 | 末項，運算=保留透明 L2174-2175 | 部分 |
| Batch Format 預設 | export_format | 還原 L2800，變更不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| Adv ColorMode 預設 Pick | RadioGroup | 挑選 checked L1783 | OK |
| Adv Sensitivity 預設 Medium | RadioGroup 值序2,1,0 | 中 checked L1789 | OK |
| Adv AA Rejection 預設 Moderate | RadioGroup | 中 checked，preset 同步 L1798,633-637 | OK |
| Adv Cluster 預設開 | checkbox | 開 L1800，但未接引擎 | 部分 |
| Adv Sharp 預設開 | checkbox | 開 L1811 | OK |
| Adv AA Engine 群5/群15 預設 | checkbox x2 | 開且 preset 同步 L1790,1813,628-629 | OK |
| Adv Auto-Update x3 預設開 | AutoCheckBox | 開+登錄 L1791,1802,1817,2807-2812；audit7B:250ms延遲推定,auto任一開全重算 | 部分 |
| Adv MinPixels 預設0 | normally 0 | 0 L1795 | OK |
| Seg 工具預設 Fill | 工具列 | 填滿 checked L1580, g_segTool L168 | OK |
| Bg 工具預設 Erase | 工具列 | 擦除 checked L1589, g_bgTool=1 L95 | OK |
| Palette Custom 上限24/下限2/Add白色 | palette 證據 | 24/2/白 L394-396,453-461 | OK |
| 預設圖層 Vector | Review 截圖 | g_view=1 L46 | OK |

### C 啟用/停用

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Load Back 停用 | 截圖 | 停用 L1444 | OK |
| Load Next 停用 | 截圖 | 停用 L1446 | OK |
| Load Reset 可用 | 截圖 | 可用 L1391-1393 | OK |
| Mode Back/Next 可用 | 流程 | 可用 | OK |
| Working Back/Next/Start 隱藏 | QStackedLayout | 隱藏 L1440-1443 | OK |
| Working Cancel 可用→按下停用+Cancelling | cancel()/Cancelling | L3101 | OK |
| Working 鍵盤導覽阻擋 | 進度列取代導覽 | Page/Enter/Backspace 未擋 L3947-3949；audit7B:audit7B焦點控件不攔截;全域Next證據仍弱 | 部分 |
| Batch Start 執行中停用 | acceptingBatchFileListEdits | 停用 L2141 | OK |
| Batch Cancel 閒置停用/執行可用 | 進度框 | L1572,2142,2201 | OK |
| Batch Clear/Remove 執行中停用 | 清單編輯狀態 | 僅 handler 擋，視覺未停用 L3269-3281 | 部分 |
| Batch Add/Combo/Folder 執行中停用 | 清單編輯狀態 | 未停用，pump 可改 L2178-2179；audit7B:audit7B批次白名單擋改設定 | OK |
| Batch Remove 無選取停用 | deleteSelectedPressed | 初始可用，選取後才同步 L1569,2841-2844；audit7B:audit7B刪除確認+逐值刪除 | OK |
| Palette Add 滿24停用 | updateButtonEnabled | L394 | OK |
| Palette Delete 無選取/≤2停用 | 同上 | L395 | OK |
| Palette Select 無選取停用 | 同上 | L396 | OK |
| Palette Revert 未修改停用 | paletteCustomized→setEnabled | 永遠可用且做 applyPreset L3217-3222；audit7B:audit7B customized才enable | OK |
| Compare 按住/放開 | pressed/released | 按住原圖 L2369-2372；audit7B:仍顯示原圖非調色盤圖 | 部分 |
| Help Back 無歷史停用 | backwardAvailable | L2693 | OK |
| Help Next 無前進停用 | forwardAvailable | L2694 | OK |
| Help Contents/Close 可用 | goHome/setHelpClosed | L2695-2696 | OK |
| Seg Undo 空堆疊停用 | undoStackChanged | 按鈕未同步，僅文字 L2510；audit7B:audit7B Seg/Bg Undo/Redo/Revert enable同步 | OK |
| Seg Redo 空堆疊停用 | 同上 | 同上；audit7B:audit7B enable同步 | OK |
| Bg Undo 空清單停用 | isUndoAvailable | 按鈕未同步，僅文字 L3302；audit7B:audit7B Seg/Bg Undo/Redo/Revert enable同步 | OK |
| Bg Redo 空清單停用 | isRedoAvailable | 同上 L3311；audit7B:audit7B enable同步 | OK |
| Layers 無圖隱藏 | setHaveImage | 隱藏 L1468-1470,1389 | OK |
| Nav 無圖隱藏 | MainView | 隱藏 L1459 | OK |
| Zoom 無圖隱藏 | zoom_slider | 隱藏 L1462 | OK |
| Paths 無圖隱藏 | Paths checkbox | 隱藏 L1470 | OK |
| Fit 按鈕可用 | fitzoom | g_fitBtn 永遠隱藏 L1455,1988；audit7B:audit7B移除死按鈕 | 部分 |
| Save 處理中阻擋 | Cannot Save While Processing | L906-910 | OK |
| Open 處理中阻擋 | Cannot Open While Processing | L710-714,784-788 | OK |
| Paste 處理中阻擋 | 同上 | L809-813 | OK |
| Drop 處理中阻擋 | 同上 | 靜默丟棄 L3644 | 部分 |
| QuickSave/Drag/PNG 無結果提示 | Cannot Save Vector Image | 皆提示 L2205,2293,2530 | OK |
| Save/QuickSave/PNG 覆寫來源阻擋 | Cannot Overwrite Source File | L940-944,2235,2541-2545 | OK |
| Paste 按鈕無剪貼簿圖停用 | help: whole button disabled | DIB/HDROP 同步 L2814-2815,3615-3617 | OK |
| Update 按鈕 | checkForUpdate | stub 訊息 L2985-2986；audit7B:無網路檢查,stub | 缺口 |
| More Options 可用 | InstantPopup | 選單 L2917-2923 | OK |
| Recent 空清單提示 | No items in list | 灰選單項 L2877-2881 | OK |
| Saved Adv 空清單提示 | MRU widget | L2966-2971 | OK |
| Recent Basic 空清單提示 | MRU widget | L2989-2994 | OK |
| Adv 群1/2 就地色票操作 | Suggested/Custom GroupBox | 僅文字，無入口 L1778-1781；audit7B:audit7B開啟調色盤入口,色票未嵌 | 部分 |
| Improve Result 跳疑難排解 | goToTroubleShootingPage | 跳匯出頁 L3226；audit7B:audit7B疑難排解專頁extra8;頁面選項內容推定 | 部分 |
| Save Settings 命名/覆寫確認 | Change Settings Label/Overwrite Settings | 固定預設1靜默覆寫 L3223-3225；audit7B:audit7B promptText | OK |
| Help 開啟時底層控件阻擋 | HelpView 取代 sidebar | 底層仍顯示/可點 L1363-1388；audit7B:audit7B隱藏+擋命令 | OK |
| Batch 執行中導覽阻擋 | batchProgressNotification | pump 可導覽 L2178-2179,2192；audit7B:audit7B白名單 | OK |
| Working 期間 Help/圖層/縮放 | Working 頁 | 仍可操作 | 部分 |
| Esc 取消批次 | &Cancel | Esc 只取消單圖/關 Help L3098-3104；audit7B:audit6/7B | OK |

### D 快捷鍵

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Ctrl-O 開啟（全域） | Ctrl-O 字串/help | 開啟進模式頁 L3938,2860 | OK |
| Ctrl-S 另存（全域） | Ctrl-S 字串 | 依格式存檔 L3939,2861-2863 | OK |
| B Bitmap 圖層（按住暫時） | help press-and-hold snap back | 永久切換 L3940,3198-3200；audit7B:audit7B按住彈回 | OK |
| V Vector 圖層（按住暫時） | help press-and-hold | 永久切換 L3941,3202-3204；audit7B:audit7B按住彈回 | OK |
| Z Undo seg/bg | Undo (Z) | 兩頁作用 L3943,3075-3079,3301 | OK |
| Y Redo seg/bg | Redo (Y) | 兩頁作用 | OK |
| T Revert seg/bg | Revert (T) | 兩頁作用 | OK |
| A Pan seg/bg | Pan (A) | 兩頁作用 | OK |
| D Zap/Erase | Zap/Erase (D) | 依頁作用 | OK |
| F Fill | Fill (F) | 填滿 | OK |
| X Pencil | Pencil (X) | 鉛筆 | OK |
| C Color | Color (C) | 取色 | OK |
| Shift 暫時 Pan | help Shift pan | seg/bg 皆可 L3459,3484 | OK |
| Esc 取消工作 | &Cancel/kill | 取消單圖 L3942,3098-3103 | 部分 |
| Alt-R Reset | help Alt-R | 無 accelerator L3937-3950；audit7B:audit6補 | OK |
| Alt-B Back | help Alt-B | 無；audit7B:audit6補Alt導覽 | OK |
| Alt-Left Back | help Alt-Left | 無；audit7B:audit6補Alt-Left/Right | OK |
| Page-Up Back | help Page-Up | VK_PRIOR L3947 | OK |
| Alt-N Next | help Alt-N | 無；audit7B:audit6補 | OK |
| Alt-Right Next | help Alt-Right | 無；audit7B:audit6補 | OK |
| Page-Down Next | help Page-Down | VK_NEXT L3947 | OK |
| Enter Next | help Enter | VK_RETURN L3948，焦點控件衝突；audit7B:audit7B焦點控件不攔截;全域Next證據仍弱 | 部分 |
| Backspace Back | 無證據 | 額外綁定 L3948；audit7B:audit7B無證據移除 | OK |
| Browser Back/Forward | 無證據 | 額外綁定 L3949；audit7B:audit7B無證據移除 | OK |
| F1 Help | 無絕對證據 | 額外綁定 L3946 | 無絕對證據 |
| 編輯框單鍵不攔截 | 文字輸入 | Edit/Combo 繞過 L3955-3959 | OK |
| 編輯框 Ctrl-O/S 仍作用 | 全域快捷鍵 | ctrlCombo 放行 L3958-3959 | OK |
| 編輯框 Esc/Page/Enter | Qt 焦點行為 | 全被繞過，Enter 不前進；audit7B:audit7B焦點控件不攔截;全域Next證據仍弱 | 部分 |
| 清單/下拉 Enter/Space 焦點啟動 | Qt 預設 | Enter 被 Next 攔截；audit7B:audit7B焦點控件不攔截;全域Next證據仍弱 | 部分 |
| Mnemonic &Quick Save | exe 字串 & 標記 | 快速存檔 L1912，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Bro&wse（Quick Save） | exe 字串 & 標記 | 瀏覽 L1913，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Save（Quick Save） | exe 字串 & 標記 | 儲存 L1915，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Bitmap &Export | exe 字串 & 標記 | 點陣圖匯出標籤 L1931，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Br&owse（Bitmap） | exe 字串 & 標記 | 瀏覽 L1891，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Sa&ve（Bitmap） | exe 字串 & 標記 | 匯出 PNG L1606，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Save Se&ttings | exe 字串 & 標記 | 儲存設定 L1819，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Improve Result | exe 字串 & 標記 | 改善結果 L1819，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Recent B&asic Settings | exe 字串 & 標記 | 最近的基本設定 L1635，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Saved Advanced Settings | exe 字串 & 標記 | 已儲存的進階設定 L1636，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Reset | exe 字串 & 標記 | 重設 L1393，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Back | exe 字串 & 標記 | 上一步 L1995，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Next | exe 字串 & 標記 | 下一步 L1996，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Cancel | exe 字串 & 標記 | 取消 L1625，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Update | exe 字串 & 標記 | 更新 L1633，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic &Edit Result | exe 字串 & 標記 | 編輯結果 L1705，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Sta&rt Page | exe 字串 & 標記 | 起始頁 L1638，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |
| Mnemonic Re&vert | exe 字串 & 標記 | 還原 L1785，無 & mnemonic；audit7B:audit7A/B補多數(&X),Win32底線呈現 | 部分 |

### E 選單/對話框

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| More: About | 選單順序 | 關於訊息框 L2919,2925-2926 | 部分 |
| More: Restore Defaults | 選單順序 | 確認後部分還原 L2927-2958；audit7B:audit7B逐鍵清除+控件重置;原版resetEverything範圍推定 | 部分 |
| More: Change Language | 選單順序 | 僅繁中訊息 L2961-2962；audit7B:audit7B語言清單+restart提示+持久化;單語偏離 | 部分 |
| Language 對話框清單 | showLanguageDialog 寬300 | 無清單；audit7B:audit7B語言清單+restart提示+持久化;單語偏離 | 部分 |
| Language 重啟提示 | changing language will restart | 未顯示；audit7B:audit7B語言清單+restart提示+持久化;單語偏離 | 部分 |
| Update 獨立按鈕+tooltip | Check for updates tooltip | 按鈕+tooltip，功能 stub L1633,2750,2985；audit7B:無網路檢查,stub | 缺口 |
| Recent Files 清單載入 | tryLoadingMruFile | 選單載入 L2883-2899 | OK |
| Recent Dirs 清單初始目錄 | tryBrowsingMruDirectory | 初始目錄開啟 L2899,804-805 | OK |
| Recent Clear All | clearAllClicked→clearMruFiles | 各清單分開清 L2891-2893 | 部分 |
| Recent Basic 清單套用 | quickLinkClicked | 選單套用 L2996-3009 | OK |
| Recent Basic Clear | clearMruSettings | 清除 L3004-3005 | OK |
| Saved Adv 清單載入 | MRU settings | 選單載入 L2974-2982 | OK |
| Saved Adv Play | playMruAdvSettings | 未做；audit7B:audit7B命名/覆寫/rename/delete/四動作;play/fastForward語意推定 | 部分 |
| Saved Adv FastForward | fastForwardMruAdvSettings | 未做；audit7B:audit7B命名/覆寫/rename/delete/四動作;play/fastForward語意推定 | 部分 |
| Saved Adv Rename | renameMruAdvSettings | 未做；audit7B:audit7B命名/覆寫/rename/delete/四動作;play/fastForward語意推定 | 部分 |
| Saved Adv Delete | deleteMruAdvSettings | 未做；audit7B:audit7B命名/覆寫/rename/delete/四動作;play/fastForward語意推定 | 部分 |
| Saved Adv Overwrite 確認 | Overwrite Settings 字串 | 固定名無確認；audit7B:audit7B命名/覆寫/rename/delete/四動作;play/fastForward語意推定 | 部分 |
| Format 選單 SVG | Formats | 選取 L1596,3106 | OK |
| Format EPS | Formats | 選取 | OK |
| Format PDF | Formats | 選取 | OK |
| Format AI | Formats | 選取 | OK |
| Format DXF | Formats | 選取 | OK |
| Open 對話框濾鏡分類 | All Image Formats+BMP/GIF/JPG/PNG/TIF | 同分類 L794-799 | OK |
| Open 對話框初始目錄 | current_directory 鍵 | 僅 Recent Dir 傳入 L804 | 部分 |
| Save 對話框覆寫確認 | Overwrite Existing File(s)? | 手動確認 L945-948 | OK |
| Color 對話框（palette/flatten） | QColorDialog | ChooseColor L480-490,3037-3053 | OK |
| Folder 對話框 | Browse/openClicked | SHBrowse L2020-2029 | OK |
| About 對話框內容 | showAboutBox | 僅版本一句 L2926 | 部分 |
| Restore 確認對話框 | reset 字串 | 確認 L2928-2929 | OK |
| No Files 對話框 | No Files To Process | 提示 L2101 | OK |
| Batch Overwrite 對話框 | Overwrite Existing Files? | 覆寫/跳過/取消 L2127-2137 | OK |
| Batch 同 stem 互相覆寫 | Would Overwrite 清單 | 未偵測同名輸出 L2114-2126；audit7B:audit7B同stem衝突偵測/跳過 | OK |
| Palette Overwrite 對話框 | Overwrite Palette Edits? | 確認 L437-440 | OK |
| Seg Overwrite 對話框 | Overwrite Segmentation Edits? | 換圖/重算未確認；audit7B:audit7B清舊result/調色盤/標籤/undo | OK |
| Drop 非起始頁對話框 | Images may only be added | 詢問回起始頁 L3660-3666 | OK |
| Drop 多檔（單圖頁） | addImageFilenames 批次 | 只取第一檔 L3658-3667 | 部分 |
| Clipboard 無圖提示 | No image on clipboard | 提示 L866（按鈕已停用） | OK |
| Clipboard 過大提示 | Image too large | 未做；audit7B:audit7B對話框已做,觸發門檻1.6MP推定 | 部分 |
| 圖片過大縮小對話框 | Your image is %1x%2 too large/Shrink | 未做，無上限 L720-780；audit7B:audit7B對話框已做,觸發門檻1.6MP推定 | 部分 |
| OOM 對話框 | Out of memory/will now close | Working 階段文字 L3606，保留舊結果 | 部分 |
| Bitmap 透明選 PNG | Please choose PNG | 僅 PNG 匯出 L2516-2573 | 部分 |
| Batch Resize 選項2 | 下拉證據 | 2項 L1842 | OK |
| Batch Type 選項4 | 下拉證據 | 4項 L1843 | OK |
| Batch Quality 選項4 | 下拉證據 | 4項 L1844 | OK |
| Batch ColorMode 選項3 | 下拉證據 | 3項 L1845 | OK |
| Batch NumColors 選項 | %1 colors/Auto | 16/32/Auto；audit7B:audit7B 24色 | OK |
| Batch Transparency 選項3 | 下拉證據 | 3項 L1847 | OK |
| QuickSave 空/非法檔名對話框 | Filename is empty/invalid | 提示 L2212-2215 | OK |
| QuickSave 資料夾不存在建立 | 目錄流程字串 | 詢問建立 L2223-2229 | OK |
| QuickSave 覆寫確認 | Overwrite Existing File(s)? | 確認 L2236-2238 | OK |
| Drag 雙擊開啟預設程式 | help double-click open | 雙擊變 quickSave L2385；audit7B:audit7B開啟預設程式 | OK |
| Export 檔名 completer | QCompleter+QFileSystemModel | 未做；audit7B:僅副檔名同步 | 部分 |
| Export ensureFilenameValid | editingFinished→ensureFilenameValid | 僅格式切換同步副檔名 L2846-2858 | 部分 |
| Seg/Bg 工具 tooltip 快捷鍵 | Undo (Z) 等 | tooltip 齊 L2762-2766 | OK |
| Compare/Revert tooltip | 原版 tooltip 字串 | 有 L2748-2749 | OK |
| 狀態列網址連結 | vectormagic.com 連結 | 未做；audit7B:無URL連結 | 缺口 |

### F 持久化

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| export_directory | exe 設定鍵字串 | 登錄持久化 L934,950,2792 | OK |
| export_format | exe 設定鍵字串 | 登錄持久化 L951,2793 | OK |
| transparent | exe 設定鍵字串 | 未持久化/無控件；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| minimize_on_drag | exe 設定鍵字串 | 勾選不持久化 L1926,2301；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| scale | exe 設定鍵字串 | bitmap scale 未持久化/無欄；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| cake_stack_mode | exe 設定鍵字串 | 下拉不持久化 L1957-1958；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| eps_compatibility_mode | exe 設定鍵字串 | 無 GUI 控件，writer 預設；audit7B:audit7B相容模式下拉接exportText | 部分 |
| shape_stroking_mode | exe 設定鍵字串 | 下拉不持久化 L1960；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| dxf_mode | exe 設定鍵字串 | 下拉不持久化 L1962-1964；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| mru_directories | exe 設定鍵字串 | 以 RecentDirs 代替 L652-653 | 部分 |
| mru_files | exe 設定鍵字串 | 以 RecentFiles 代替 L652 | 部分 |
| mru_file_details | exe 設定鍵字串 | 未持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| num_mcu_settings | exe 設定鍵字串 | RecentBasic 無計數鍵；audit7B:audit7B saveRecentBasic寫計數 | OK |
| num_adv_settings | exe 設定鍵字串 | Names 清單代替 | 部分 |
| batch_shrink_image_mode | exe 設定鍵字串 | 批次下拉不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| current_directory | exe 設定鍵字串 | 未持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| language | exe 設定鍵字串 | 未持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| flatten_image_mode | exe 設定鍵字串 | 未持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| flatten_image_color | exe 設定鍵字串 | 未持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| recommended_flatten_image_mode | exe 設定鍵字串 | 未計算/持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| adv_num_colors | exe 設定鍵字串 | 僅存設定檔 colors L2315 | 部分 |
| adv_color_sensitivity | exe 設定鍵字串 | 未存；audit7B:audit7B持久化+Saved全集 | OK |
| adv_use_palette_aa | exe 設定鍵字串 | 未存；audit7B:audit7B持久化+Saved | OK |
| adv_segmentation_complexity | exe 設定鍵字串 | 僅存設定檔 complexity | 部分 |
| adv_min_num_pixels | exe 設定鍵字串 | 僅存設定檔 minpix | 部分 |
| adv_anti_aliasing_rejection | exe 設定鍵字串 | 未存；audit7B:audit7B持久化+Saved | OK |
| adv_cluster_colors | exe 設定鍵字串 | 僅存設定檔 cluster | 部分 |
| adv_contour_smoothness | exe 設定鍵字串 | smooth 存 null 滑桿值0 L2318；audit7B:audit6修復滑桿指派 | OK |
| adv_detect_sharp_corners | exe 設定鍵字串 | 僅存設定檔 sharp | 部分 |
| adv_curve_complexity | exe 設定鍵字串 | 僅存設定檔 nodes | 部分 |
| adv_use_contour_aa | exe 設定鍵字串 | 未存；audit7B:audit7B持久化+Saved | OK |
| use_advanced_mode | exe 設定鍵字串 | 模式不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| image_category | exe 設定鍵字串 | 類型不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| image_quality | exe 設定鍵字串 | 品質不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| batch_num_colors | exe 設定鍵字串 | 批次顏色數不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| palette_mode | exe 設定鍵字串 | 顏色模式不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| num_palette_colors | exe 設定鍵字串 | 調色盤色數不持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| size | exe 設定鍵字串 | size_w/size_h 代替 L3875-3876,3920 | 部分 |
| is_maximized | exe 設定鍵字串 | 登錄持久化 L3877,3926 | OK |
| auto_palette | exe 設定鍵字串 | 登錄 L2404,2807 | OK |
| auto_segment | exe 設定鍵字串 | 登錄 L2406,2809 | OK |
| auto_contour | exe 設定鍵字串 | 登錄 L2408,2811 | OK |
| skip_trouble_shooting | exe 設定鍵字串 | 登錄 L2779,3025 | OK |
| version | exe 設定鍵字串 | 未持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| platform | exe 設定鍵字串 | 未持久化；audit7B:audit7B補30+鍵存/讀/Restore清除;transparent/mru_file_details未明 | 部分 |
| accepted_eula | exe 設定鍵字串 | 授權相關 | 不做 |
| product_key | exe 設定鍵字串 | 授權相關 | 不做 |
| user_name | exe 設定鍵字串 | 授權相關 | 不做 |
| user_organization | exe 設定鍵字串 | 授權相關 | 不做 |

### G 圖層/工具/事件

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| Bitmap 圖層滑鼠按住暫時 | pressed/release base layer | 按住切、放開還原 L2388-2401 | OK |
| Segments 圖層滑鼠按住暫時 | 同上 | 按住顯示 L2392 | OK |
| Vector 圖層滑鼠按住暫時 | 同上 | 按住切 L2393 | OK |
| Paths checkbox | setPathsVisible | 外框節點 L3019-3021,1048-1074 | OK |
| Bitmap/Vector/Segments 互斥選取 | floating_layer_button | checked 同步 L1464-1467 | OK |
| Nav Up/Down/Left/Right 平移 | stepUp/Down/Left/Right | ±40px L3206-3213 | OK |
| Recenter 100%+置中 | setScaleToOne | 僅 pan=0，未設 zoom=100% L3208；audit7B:audit6 zoom=1,絕對100%與Fit未分 | 部分 |
| FitZoom 符合視窗 | setScaleToFitAndRecenter | zoom=fit+pan0 L3207 | OK |
| Zoom slider 0-300 對數0.2-24x | 公式常數 | 同公式 L3352-3355 | OK |
| Zoom slider 初始100% | setScale(1.0) | pos101≈1.003x L1987；audit7B:audit7B Scale%與寬高雙向同步+持久化 | OK |
| Mouse wheel zoom 錨點 | slider+=angleDelta/12 | 同式+錨點 L3377-3391 | OK |
| Drag pan | ScrollHandDrag | 拖曳平移 L3488-3492,3581-3584 | OK |
| Seg Pan/Zap/Fill/Pencil/Color | 工具列 | 皆作用 L2477-2505 | OK |
| Seg Undo/Redo/Revert | 工具列 | 堆疊50 L2419-2422,2507-2514,3081-3085 | OK |
| Seg Pencil 半徑 | 筆刷規格查不到 | 固定 R2 L2462 | 無絕對證據 |
| Bg Pan/Erase | 工具列 | 皆作用 L3331-3336,3459-3482 | OK |
| Bg Undo/Redo 逐筆 toggle | ExporterSettings list | 逐筆 L3301-3318 | OK |
| Bg Revert | resetMakeBackgroundShapeList | 推定序列 L3319-3330 | 部分 |
| Bg 自動移除 overlay | backgroundCandidate（產品擴充） | 勾選同步 L3339-3343,556-560 | 部分 |
| Palette hover 框 | cellHovered | hover 框 L3535-3551 | OK |
| Palette 單擊選/再點取消 | cellClicked | L411-423,3403-3408 | OK |
| Palette List 單擊套用 | setSelectedPalette | 套用+重建 L435-451,3410-3415 | OK |
| Palette List 雙擊前進 | cellDoubleClicked→Next | 單擊先進 Working，雙擊可能被吞 L3503-3506 | 部分 |
| Palette 滴管 hover 取色 | palEyeDropperHover | 即時改色 L3554-3573 | OK |
| Palette Ctrl running average 夾24 | ctrl-click blend | L3559-3567 | OK |
| Palette Add Additional 重算 | findPalettes(numPal,numPal+1) | 真追加 L492-506 | OK |
| Palette 建議清單 score/箭頭 | findPalettes score<0.5 | 清單+score，箭頭繪製未驗 | 部分 |
| Flatten quick-color hover | flattenEyeDropperHover | hover 預覽 L3518-3529 | OK |
| Compare palette image | showPaletteImage | 顯示原圖非 palette image L2370；audit7B:仍顯示原圖非調色盤圖 | 部分 |
| 面板滾輪捲動 | QScrollArea AlwaysOn | 滾輪捲、無捲軸 L3370-3375；audit7B:面板/Help鍵盤捲動未做 | 缺口 |
| 面板鍵盤捲動 | QScrollArea | Page 鍵被導覽佔用 | 缺口 |
| Help 面板捲動 | QTextBrowser | 靜態文字無捲動 L1974-1980；audit7B:audit7B無證據移除 | OK |
| 剪貼簿預覽縮圖 | 98x29/132 證據 | 未做，僅按鈕停用；audit7B:audit7B無圖/過大對話框;預覽縮圖未做 | 部分 |
| 複製結果到剪貼簿 | 無絕對證據 | 未做；audit7B:audit7B無圖/過大對話框;預覽縮圖未做 | 部分 |
| 拖入圖片（起始頁） | drag_and_drop_target | 拖入載入 L3642-3671 | OK |
| 批次頁多檔拖入 | addImageFilenames | 多檔加入 L3645-3656 | OK |
| Drag Result 跟隨格式 | saveTemporaryFile | 跟隨 L2294-2296 | OK |
| Drag Result minimize on drag | minimize_on_drag | 勾選最小化 L2301-2307 | OK |
| QuickSave 提示5秒 | QTimer 5000 | 5秒隱藏 L2241-2242,3638 | OK |
| Working 雙進度條 task/batch | task/batchProgressNotification | bar2 永不更新 L3595,1620-1624；audit7B:audit7B bar2=batch,配對推定 | 部分 |
| Working 階段文字 | taskStartedNotification | 階段映射 L3598-3607 | 部分 |
| Working 取消粒度 | cancelTask | 階段邊界（引擎 cancelFlag） | 部分 |
| 批次進度 Working 頁 | batchProgressNotification | 批次不進 Working，標題顯示進度 L2152-2153 | 部分 |
| Auto-Update 延遲250ms | AutoCheckBox timer（值查不到） | 250ms L2413,3350；audit7B:無網路檢查,stub；audit7B:250ms延遲推定,auto任一開全重算 | 部分 |
| Adv 任一變更觸發 auto-update | 三 AutoCheckBox 各自 timeout | 任一 auto 開即全重算 L2410-2413；audit7B:無網路檢查,stub | 缺口 |
| 滑桿拖曳即時/放開更新 | valueChanged | WM_HSCROLL 每步排程250ms L3347-3350 | 部分 |
| 視窗 resize 保持 zoom/pan | resizeEvent 不 refit | 保持，refreshLayout L3864-3865 | OK |
| 最小視窗寬864 | setMinimumWidth(864) | 864x600 L3867-3870 | OK |

### H 進階/匯出/批次行為

| 項目 | 證據 | 現況 | 判定 |
|---|---|---|---|
| 進階群1 Suggested 順序 | 19群建構順序 | 同序 L1778 | OK |
| 群2 Custom 順序 | 同上 | L1780 | OK |
| 群3 Color Mode 順序 | 同上 | L1782 | OK |
| 群4 Palette Selection 順序 | 同上 | L1784 | OK |
| 群5 Palette Generation 順序 | 同上 | L1786 | OK |
| 群6 Complexity 順序 | 同上 | L1792 | OK |
| 群7 Min Pixels 順序 | 同上 | L1794 | OK |
| 群8 AA Rejection 順序 | 同上 | L1796 | OK |
| 群9 Color Clustering 順序 | 同上 | L1799 | OK |
| 群10 Auto-Update Seg 順序 | 同上 | L1801；audit7B:250ms延遲推定,auto任一開全重算 | 部分 |
| 群11 SegEdit 說明順序 | 同上 | L1803 | OK |
| 群12 Bg 說明順序 | 同上 | L1805 | OK |
| 群13 Smoothness 順序/滑桿 | 同上 | 滑桿被註解吞掉 L1809；audit7B:audit6修復滑桿指派 | OK |
| 群14 Sharp Corners 順序 | 同上 | L1810 | OK |
| 群15 AA Engine 順序 | 同上 | L1812 | OK |
| 群16 Number of Nodes 順序 | 同上 | L1814 | OK |
| 群17 Auto-Update Vec 順序 | 同上 | L1816；audit7B:250ms延遲推定,auto任一開全重算 | 部分 |
| 群18 Improve/Save 順序 | 同上 | L1818 | OK |
| 群19 Improve/Skip 順序 | 同上 | L1820 | OK |
| Adv Colors 變更接引擎 | setAdvNumColors | L228 | OK |
| Adv Sensitivity 變更 | setAdvColorSensitivity | 旗標組合 L232-238 | OK |
| Adv Palette AA 變更 | setAdvUsePaletteAa | ep.antiAliased L257 | OK |
| Adv Complexity 變更 | setAdvSegmentationComplexity | lambda 映射推定 L239-241 | 部分 |
| Adv MinPix 變更 | setAdvMinNumPixels | L242-243 | OK |
| Adv AARej 變更 | setAdvAntiAliasingRejection | noiseOrder L246-248 | OK |
| Adv Cluster 變更 | setAdvClusterColors | readSettings 未讀 g_advCluster；audit7B:audit6接clusterColors | OK |
| Adv Smooth 變更 | setAdvContourSmoothness | g_advSmooth=nullptr，值0 L253；audit7B:audit6修復滑桿指派 | OK |
| Adv Sharp 變更 | setAdvDetectSharpCorners | cornerDeg 100/170 L254 | 部分 |
| Adv Contour AA 變更 | setAdvUseContourAa | L256 | OK |
| Adv Curve/Nodes 變更 | setAdvCurveComplexity | 門檻映射推定 L259-260 | 部分 |
| Adv ColorMode Pick/Flexible | adv_color_mode | autoColors/paletteMode L230-231 | OK |
| Adv Revert Palette | revertPaletteEdits | applyPreset 全重置 L3217-3222；audit7B:audit7B僅還原調色盤+customized enable | OK |
| Save Settings 存7值完整性 | adv_* 設定全集 | 僅7值 L2315-2321 | 部分 |
| Load Settings 還原完整性 | 同上 | 僅7值+重算 L2342-2350 | 部分 |
| Bitmap Width 同步 Height | updateFromWidth | 長寬比 L2828-2831 | OK |
| Bitmap Height 同步 Width | updateFromHeight | 長寬比 L2832-2835 | OK |
| Bitmap Original Size 顯示 | Original Size | 原圖尺寸 L762-764 | OK |
| Bitmap Scale 欄 | setBitmapExportScale/scale鍵 | 未做；audit7B:audit7B Scale%與寬高雙向同步+持久化 | OK |
| Bitmap Browse/Save/Formats | Bitmap Export helper | 僅 PNG+Save 對話框 | 部分 |
| Export Options Shape 下拉 | cake_stack_mode 選項 | 三選預設2 L1957-1958 | OK |
| Export Options Stroking 下拉 | shape_stroking_mode | 兩選預設1 L1960 | OK |
| Export Options DXF 下拉 | dxf_mode | 三選預設2 L1962-1964 | OK |
| Export Options EPS compat | eps_compatibility_mode | 無控件；audit7B:audit7B EPS相容/Scale控件+持久化;transparent無控件 | 部分 |
| Export Options transparent | transparent 鍵 | 無控件；audit7B:audit7B EPS相容/Scale控件+持久化;transparent無控件 | 部分 |
| 批次 Resize 接引擎 | setBatchShrinkImageMode | As recommended 縮1.6M（推定）L2156-2162 | 部分 |
| 批次 Type/Quality 接引擎 | setImageCategory/Quality | 接，Auto quality 固定中 L2163-2165 | 部分 |
| 批次 ColorMode/NumColors 接引擎 | setPaletteMode/BatchNumColors | 接，32夾24 L2169-2171 | 部分 |
| 批次 Transparency 接引擎 | setFlattenImageMode | 保留/白，Auto=保留 L2174-2175 | 部分 |
| 批次 Saved Adv Settings | ToggleGroupBox | 僅標籤 L1859；audit7B:audit7B命名/覆寫/rename/delete/四動作;play/fastForward語意推定 | 部分 |
| 批次 Recent Folders | batch_most_recent_dirs_widget | 未入批次頁 | 缺口 |
| 批次縮圖清單 | Please wait 縮圖佔位 | 純文字清單 L1874-1877；audit7B:文字清單 | 缺口 |
| 批次取消單張中生效 | cancelPressed | progress pump+cancelFlag L2176-2182 | OK |
| 批次完成摘要/Log | batchLogChanged | 逐檔 log+摘要 L2194-2197 | OK |
| Recent Basic 記錄時機 | MRU settings | Done/Next step4 記錄 L3123,3171 | 部分 |
| Recent Basic 套用完整性 | vectorizeImageWithMruSettings | 缺 flatten color/custom palette L2638-2659 | 部分 |
| 換圖保留舊結果/調色盤 | imageChanged/resetVmController | 取消後舊結果對新圖、custom palette 保留；audit7B:audit7B清舊result/調色盤/標籤/undo | OK |
| 命令列檔案參數載入 | 檔案關聯（推定） | 載入但不進模式頁 L3929-3933；audit7B:audit7B載入後進Wizard Mode | OK |

## 編譯驗證

- `zig c++ -target x86_64-windows-gnu -O2 -std=c++17 -municode -mwindows -static -o /tmp/audit7b.exe src/engine.cpp src/image_io.cpp src/main_win32.cpp -lgdiplus -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -luser32 -lole32 -luuid` 成功(僅 -mwindows unused 警告),/tmp/audit7b.exe 約 2.6 MB。未做 Windows 實機驗證。
