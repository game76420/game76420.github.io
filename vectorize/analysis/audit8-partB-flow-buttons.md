# 第八輪審計子域 B：精靈流程＋表單按鈕再驗證（363 項）

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。證據：`analysis/audit7-partA-buttons.md`、`audit7-partB-behavior.md`、`gui-pages-basic.md`、`gui-pages-advanced.md`、`gui-missing-pages.md`、`gui-left-preview.md`。對照 `src/main_win32.cpp` 現行版（含同輪 A 域 Batch/進階/Export 拆頁結構），專找 audit7 修正後仍錯/回歸；絕對證據或內部一致性錯誤直接修正，原創繁中文案/自繪圖示，不複製原版資產。未執行原版 exe，未 Windows 實機驗證。

## 統計

計數法：逐列計項。F 流程 22 頁×（進入/Back/Next/Start/Help）＝110；C 條件分支逐情境；B 表單按鈕/控件逐顆（行為/選取/停用/跳頁合併一列判定）。判定為修正後現況。

| 範圍 | 比對 | OK | 部分 | 缺口 | 無證據 |
|---|---:|---:|---:|---:|---:|
| F流程 | 110 | 104 | 5 | 1 | 0 |
| C分支 | 76 | 73 | 3 | 0 | 0 |
| B按鈕 | 177 | 165 | 12 | 0 | 0 |
| **合計** | **363** | **342** | **20** | **1** | **0** |

## 精靈順序流程（修正後）

Load → Wizard Mode → Image Type → Transparency（僅 alpha）→ Color Mode →
Palette（僅自訂，依來源返回）→ Quality/Detail → Working（覆蓋，保留捲動）→ Review → Export。
Fully Automatic：Wizard Mode Next→Review（Skip→Export）。
Advanced：Wizard Mode→調色盤群1-5→影像分割群6-12→路徑平滑群13-19→Export Adv（Back逆序，Export Back回平滑頁）。
Batch：Processing→Settings→Summary（Back逆序，Summary Next停用，批次完成進Summary）。
Troubleshooting（進階 Improve）：調整細節/自訂/編輯/背景子頁皆來源返回，Done/Next→Export 且 Back回疑難排解。
Start 任一頁回 Load；Load 頁為 Reset（部分重置，列部分）。

## 本輪修正（audit7 後仍錯/回歸，19 組）

1. **Load Next 永遠停用**：enable 公式漏 page0，有圖也按不了；改批次頁或有圖才啟用，Export/Batch Summary 末頁停用。
2. **疑難排解頁標題陣列越界**：`extraTitles[8]` 讀 extra=8 未定義行為；補第 9 項。進階頁標題不隨 step 漂移（拆頁標題由 A 域接續）。
3. **批次顏色數列與透明度列重疊**：`by += 29` 被 audit7B 註解吞掉，下拉同 y 疊住；恢復增量。
4. **Compare 放開觸發重算**：Compare 落入 advChanged，auto-update 開時每次比對都進 Working；改僅按住預覽、命令 no-op。
5. **Saved Adv 快速套用用錯設定**：Basic 模式下 loadAdvSettings 後 readSettings 忽略進階控件；運算期間強制 Advanced，失敗還原模式。
6. **「結果已儲存」常駐 Export**：extraCtrls 全顯示使提示未存檔也出現；改 Quick Save 後 5 秒旗標控制。
7. **調色盤雙擊前進被吞**：已套用列單擊仍重算進 Working，雙擊落到 Working 頁；已套用且未自訂時單擊 no-op，雙擊可前進（未套用列仍須先套用，列部分）。
8. **Review/疑難排解自訂顏色未關 autoColors**：固定調色盤被自動色數忽略；入口同步關閉。
9. **疑難排解→調整細節 Back 錯頁**：原回 Quality；加來源旗標 Back 回疑難排解，Quality/Auto/Recent 進入時清除。
10. **拆頁 Back/Next 未接線**（A 域拆 Batch/進階/Export Adv 後）：Batch 三頁、進階三頁逐頁 Back/Next、Export Adv 來源/Back 回平滑頁、Save Settings 僅 Export Adv、批次完成進 Summary、拆頁 Help key（進階30-32/批次40-42）。
11. **Export Adv Save Settings / Review Current Palette 標籤死按鈕**：id490 落入 advChanged 誤重算、id843 無處理；分別接儲存設定流程與自訂顏色入口。
12. **Working 覆蓋丟捲動位置**：進/出 Working 不重置 scroll，新目的地（載入→Wizard、Recent→Review）才歸頂。
13. **Help 歷史回退後重開錯頁**：以 stack 尾判斷改以目前 pos 判斷，Contents 同修。
14. **Help 點穿/透出**：側欄點擊不穿到調色盤/色票，palette/quick-color/色票繪製 Help 時不透出，Working/Help 側欄滾輪不縮放預覽，拖放時關 Help。
15. **批次泵訊息啟動單圖 Working**：Timer 在批次 message pump 觸發 runVectorize 劫持 Working 頁；批次中不啟動。批次中關窗先取消，不銷毀使用中控件。
16. **Reset/Restore 狀態不一致**：Reset 同步透明/顏色模式/自動色數/滴管勾選；Restore 補 autoColors、已儲存提示、批次 Saved 名、自訂調色盤、Remove 停用、zoom 滑桿。
17. **Batch Remove 停用不同步**：Clear All/Remove Selected/Restore 後依選取數同步。
18. **貼上 HDROP 失敗遺留跳過確認旗標**：副檔名錯誤時清除，避免下次載入誤跳覆寫確認。
19. **進階色票溢到其他頁**：目前調色盤色票僅主流程頁（進階調色盤頁）繪製，不覆蓋 Load/Export/Working/Help。

## 剩餘部分/缺口（不硬改）

- Reset 非完整原廠重置；模式列常駐主流程頂部，中途切模式 step 保留為自訂語意。
- 疑難排解選項內容、Saved play/fastForward 語意、Working 雙條配對、過大圖門檻為推定。
- Transparency Recommended 動態、剪貼簿預覽細節、Current Palette 點擊語意證據弱（A 域處理中）。
- Export Bitmap/Working 原版無 help 檔，共用說明列缺口/部分；Quality 三頁 help 共用。
- 調色盤未套用列雙擊仍先套用進 Working，完成後需再雙擊前進。
- Update 網路檢查 stub、語言單語、批次 Auto-detect 部分語意維持 audit7 結論。

## 逐項表

### F流程（110 項）

| 項目 | 現況 | 判定 |
|---|---|---|
| Load Image：進入條件 | 起始/Start回來 | OK |
| Load Image：Back | 停用 | 部分 |
| Load Image：Next | 有圖→Wizard Mode（本輪修啟用） | OK |
| Load Image：Start/Reset | Reset部分重置 | 部分 |
| Load Image：Help | key0 | OK |
| Batch Processing：進入條件 | Load批次鈕,batchPage0 | OK |
| Batch Processing：Back | →Load | OK |
| Batch Processing：Next | →Batch Settings | OK |
| Batch Processing：Start/Reset | →Load保留清單 | OK |
| Batch Processing：Help | key40本輪修 | OK |
| Batch Settings：進入條件 | Batch Next,batchPage1 | OK |
| Batch Settings：Back | →Processing | OK |
| Batch Settings：Next | →Batch Summary | OK |
| Batch Settings：Start/Reset | →Load | OK |
| Batch Settings：Help | key41本輪修 | OK |
| Batch Summary：進入條件 | Settings Next/批次完成,batchPage2 | OK |
| Batch Summary：Back | →Settings | OK |
| Batch Summary：Next | 末頁停用 | OK |
| Batch Summary：Start/Reset | →Load | OK |
| Batch Summary：Help | key42本輪修 | OK |
| Wizard Mode：進入條件 | 載入Working完成/各頁Back | OK |
| Wizard Mode：Back | →Load | OK |
| Wizard Mode：Next | 依模式分支 | OK |
| Wizard Mode：Start/Reset | →Load | OK |
| Wizard Mode：Help | key1 | OK |
| Image Type：進入條件 | Basic Next | OK |
| Image Type：Back | →Wizard Mode | OK |
| Image Type：Next | alpha→Transparency,否則Color Mode | OK |
| Image Type：Start/Reset | →Load | OK |
| Image Type：Help | key21 | OK |
| Transparency：進入條件 | Basic且alpha條件頁 | OK |
| Transparency：Back | →Image Type | OK |
| Transparency：Next | →Color Mode | OK |
| Transparency：Start/Reset | →Load | OK |
| Transparency：Help | key10 | OK |
| Color Mode：進入條件 | Transparency/Type Next | OK |
| Color Mode：Back | alpha→Transparency,否則Type | OK |
| Color Mode：Next | 自訂→Palette,兩色/無限→Quality | OK |
| Color Mode：Start/Reset | →Load | OK |
| Color Mode：Help | key17 | OK |
| Palette Selection：進入條件 | Color自訂/Review/進階/疑難排解 | OK |
| Palette Selection：Back | 依來源返回 | OK |
| Palette Selection：Next | 依來源前進 | OK |
| Palette Selection：Start/Reset | →Load | OK |
| Palette Selection：Help | key11 | OK |
| Quality/Detail：進入條件 | Color/Palette Next | OK |
| Quality/Detail：Back | 自訂→Palette,否則Color | OK |
| Quality/Detail：Next | →Review,Skip→Export | OK |
| Quality/Detail：Start/Reset | →Load | OK |
| Quality/Detail：Help | key23三類型共用 | 部分 |
| Working：進入條件 | 任一重算/載入/批次 | OK |
| Working：Back | 導覽隱藏+白名單擋 | OK |
| Working：Next | 完成回原頁/目的地,取消保留舊結果 | OK |
| Working：Start/Reset | 隱藏 | OK |
| Working：Help | 原版無help檔,共用說明 | 部分 |
| Review Result：進入條件 | Quality/Auto/Recent/Saved快速 | OK |
| Review Result：Back | →Quality或疑難排解(本輪修) | OK |
| Review Result：Next | Done/Next→Export | OK |
| Review Result：Start/Reset | →Load | OK |
| Review Result：Help | key24 | OK |
| Export Result：進入條件 | Review/Skip/疑難排解 | OK |
| Export Result：Back | →Review/疑難排解 | OK |
| Export Result：Next | 末頁停用 | OK |
| Export Result：Start/Reset | →Load | OK |
| Export Result：Help | key15 | OK |
| Export Adv：進入條件 | 進階平滑頁Next | OK |
| Export Adv：Back | →路徑平滑頁(本輪修) | OK |
| Export Adv：Next | 末頁停用 | OK |
| Export Adv：Start/Reset | →Load | OK |
| Export Adv：Help | key15共用 | OK |
| Export Bitmap：進入條件 | Export頁內區段 | OK |
| Export Bitmap：Back | 同Export | OK |
| Export Bitmap：Next | 同Export | OK |
| Export Bitmap：Start/Reset | →Load | OK |
| Export Bitmap：Help | 原版無help檔 | 缺口 |
| Adv Palette群1-5：進入條件 | Advanced Next,advPage0 | OK |
| Adv Palette群1-5：Back | →Wizard Mode | OK |
| Adv Palette群1-5：Next | →Adv Segmentation | OK |
| Adv Palette群1-5：Start/Reset | →Load | OK |
| Adv Palette群1-5：Help | key30本輪修 | OK |
| Adv Segmentation群6-12：進入條件 | Adv Palette Next,advPage1 | OK |
| Adv Segmentation群6-12：Back | →Adv Palette | OK |
| Adv Segmentation群6-12：Next | →Adv Smoothing | OK |
| Adv Segmentation群6-12：Start/Reset | →Load | OK |
| Adv Segmentation群6-12：Help | key31本輪修 | OK |
| Adv Smoothing群13-19：進入條件 | Adv Seg Next,advPage2 | OK |
| Adv Smoothing群13-19：Back | →Adv Segmentation | OK |
| Adv Smoothing群13-19：Next | →Export Adv | OK |
| Adv Smoothing群13-19：Start/Reset | →Load | OK |
| Adv Smoothing群13-19：Help | key32本輪修 | OK |
| Edit Segmentation：進入條件 | Review/疑難排解編輯 | OK |
| Edit Segmentation：Back | 依來源返回 | OK |
| Edit Segmentation：Next | 依來源返回 | OK |
| Edit Segmentation：Start/Reset | →Load | OK |
| Edit Segmentation：Help | key13 | OK |
| Remove Background：進入條件 | Review勾選/進階/疑難排解 | OK |
| Remove Background：Back | 依來源返回 | OK |
| Remove Background：Next | 依來源返回 | OK |
| Remove Background：Start/Reset | →Load | OK |
| Remove Background：Help | key14 | OK |
| Troubleshooting：進入條件 | 進階Improve | OK |
| Troubleshooting：Back | →進階平滑頁 | OK |
| Troubleshooting：Next | →Export | OK |
| Troubleshooting：Start/Reset | →Load | OK |
| Troubleshooting：Help | key18,選項內容推定 | 部分 |
| Help overlay：進入條件 | F1/說明鈕 | OK |
| Help overlay：Back | 歷史上一頁,無歷史停用 | OK |
| Help overlay：Next | 歷史下一頁/Contents/Close | OK |
| Help overlay：Start/Reset | 導覽關Help跳轉 | OK |
| Help overlay：Help | 逐頁key | OK |

### C分支（76 項）

| 項目 | 現況 | 判定 |
|---|---|---|
| alpha圖 Type Next | →Transparency | OK |
| 無alpha Type Next | 跳過Transparency→Color Mode | OK |
| Transparency Back alpha | →Type | OK |
| Color Back alpha | →Transparency | OK |
| Color Back無alpha | →Type | OK |
| Color兩色 Next | →Quality,slider2/auto關 | OK |
| Color自訂點選 | 只選取不跳頁 | OK |
| Color自訂 Next | →Palette來源7 | OK |
| Color無限 Next | →Quality,auto開 | OK |
| Quality Back自訂 | →Palette來源7 | OK |
| Quality Back非自訂 | →Color Mode | OK |
| Palette來源Color Back | →Color Mode | OK |
| Palette來源Color Next | →Quality | OK |
| Palette來源Review Back | →Review | OK |
| Palette來源Review Next | →Review | OK |
| Palette來源進階 Back | →Adv Palette頁(本輪修) | OK |
| Palette來源進階 Next | →Adv Palette頁 | OK |
| Palette來源疑難 Back | →Troubleshooting | OK |
| Palette來源疑難 Next | →Troubleshooting | OK |
| Palette雙擊未套用列 | 單擊套用Working,完成後再雙擊前進 | 部分 |
| Palette雙擊已套用列 | 不重算直接前進(本輪修) | OK |
| Skip關 Quality Next | →Review | OK |
| Skip開 Quality Next | →Export,Back回Review | OK |
| Skip開 Auto Next | →Export,Back回Review | OK |
| Skip開 Recent Basic | Working→Export,Back回Review | OK |
| Skip勾選持久化 | skip_trouble_shooting同步Review/進階群19 | OK |
| Auto點選 | applyPreset Working回模式頁 | OK |
| Auto Next | →Review/Export | OK |
| Basic Next | →Image Type | OK |
| Advanced Next | →Adv Palette頁advPage0 | OK |
| Adv Palette Next | →Segmentation | OK |
| Adv Seg Next | →Smoothing | OK |
| Adv Smoothing Next | →Export Adv,Save Settings顯示 | OK |
| Export Adv Back | →Smoothing | OK |
| Export single Back | →Review | OK |
| Batch Processing Next | →Settings | OK |
| Batch Settings Next | →Summary | OK |
| Batch Summary Next | 停用 | OK |
| Batch Summary Back | →Settings | OK |
| Batch Settings Back | →Processing | OK |
| Batch完成 | Working→Summary看log(本輪修) | OK |
| Batch取消 | Working取消→Summary,摘要未處理數 | OK |
| 載入匯入 | Working完成→Wizard Mode | OK |
| 載入貼上 | 分類同步Working→Wizard Mode | OK |
| 載入Recent檔案 | Working→Wizard Mode | OK |
| 載入Recent資料夾取消 | 留Load不跳頁 | OK |
| 拖放起始頁 | Working→Wizard Mode | OK |
| 拖放非起始頁確認 | 回Load載入→Wizard Mode | OK |
| 拖放非起始頁取消 | 留原頁 | OK |
| 拖放批次頁 | 多檔加清單不載入單圖 | OK |
| 命令列載入 | Working→Wizard Mode | OK |
| Working完成一般重算 | 回觸發頁保留捲動(本輪修) | OK |
| Working取消 | 回觸發頁保留舊結果 | OK |
| Working期間Back/Next鍵 | 白名單擋 | OK |
| Working期間改設定鍵 | 白名單擋 | OK |
| Working期間圖層/導覽浮動 | 允許 | OK |
| 批次期間Timer | 不啟動單圖Working(本輪修) | OK |
| 批次期間關窗 | 先取消批次不銷毀(本輪修) | OK |
| Help開啟底層按鈕 | 隱藏+白名單擋 | OK |
| Help開啟側欄點擊 | 不點穿調色盤/色票(本輪修) | OK |
| Help歷史回退後重開 | 顯示目前頁非舊頁(本輪修) | OK |
| 疑難排解調整細節Back | 回疑難排解(本輪修) | OK |
| 疑難排解自訂顏色 | Palette來源9返回 | OK |
| 疑難排解編輯分割 | 子頁來源8返回 | OK |
| 疑難排解移除背景 | 子頁來源8返回 | OK |
| 疑難排解手動進階 | →Adv Palette頁 | OK |
| 疑難排解完成 | Export Back回疑難排解 | OK |
| Review手動挑選 | →Wizard Mode | OK |
| Saved Adv開啟 | →Adv Palette頁 | OK |
| Saved Adv快速套用 | 進階設定運算Working→Review(本輪修) | OK |
| Saved Adv批次套用 | 留批次頁,批次使用該設定 | OK |
| Recent Basic套用 | Working→Review/Export | OK |
| 模式列切Auto | Working→Review | OK |
| 模式列切Basic/Advanced | 同頁換內容,step保留 | 部分 |
| Start非Load頁 | →Load保留圖/結果 | OK |
| Reset Load頁 | 模式/檢視/壓平/顏色同步(本輪修),部分重置 | 部分 |

### B按鈕（177 項）

| 項目 | 現況 | 判定 |
|---|---|---|
| 共通：Start/Reset(&R) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 共通：Back(&B) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 共通：Next(&N) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 共通：Help說明鈕 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 共通：模式列全自動 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| 共通：模式列基本 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| 共通：模式列進階 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| Load：Import WizardButton | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Load：Paste WizardButton | 無剪貼簿圖停用,圖示文字不被白紙蓋 | OK |
| Load：Batch WizardButton | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Load：Recent Folders | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Load：Recent Images | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Load：Update(&U) | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| Load：More Options選單 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Load：About選單項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Load：Restore Defaults選單項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Load：Change Language選單項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| Load：Clear Recent清單項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Fully Automatic選項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Basic選項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Advanced選項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Recent Basic(&A) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Saved Advanced(&S) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Recent Basic清除清單 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Saved開啟play | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| WizardMode：Saved快速套用 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| WizardMode：Saved重新命名 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| WizardMode：Saved刪除 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Type：Photograph選項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Type：Artwork Blended選項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Type：Artwork NoBlend選項 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：Leave Transparent | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：Flatten White | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：Flatten Custom | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor黑 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor紅 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor綠 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor藍 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor灰 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor洋紅 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor黃 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：QuickColor青 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：Eyedropper滴管 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Transparency：Select Color | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| ColorMode：Two Colors | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| ColorMode：Custom Colors | Review入口關autoColors(本輪修) | OK |
| ColorMode：Unlimited Colors | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Custom色票格單擊 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Custom色票格再點取消 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Add顏色+ | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Delete顏色- | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Select顏色選 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Suggested列單擊 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Suggested列雙擊 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Palette：Add Additional Palette | 按下停用,24組上限停用 | 部分 |
| Palette：Palette List滾輪 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Quality：Detail High | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Quality：Detail Medium | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Quality：Detail Low | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Done Reviewing | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Skip checkbox | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Detail高 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Detail中 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Detail低 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Unlimited Colors | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Custom Colors | Review入口關autoColors(本輪修) | OK |
| Review：Remove Background勾選 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Edit Result(&E) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Hand-pick | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Review：Current Palette標籤(本輪接線) | 同Review自訂顏色進調色盤 | OK |
| Export：Save As WizardButton | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Export Folder欄 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Browse資料夾 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Filename欄 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Format下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Quick Save(&Q) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Quick Browse(&W) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Save(&S) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Drag Result拖出 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Drag Result雙擊開啟 | 預設程式開啟暫存檔 | OK |
| Export：Minimize on Drag | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Bitmap Width欄 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Bitmap Height欄 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Bitmap Scale欄 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Bitmap Browse(&O) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Save PNG(&V) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Shape Mode下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Stroking Mode下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：DXF Mode下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：EPS Compatibility下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Export：Export Adv Save Settings(&T)(本輪接線) | 同進階儲存設定流程 | OK |
| Adv群1-5：開啟調色盤(建議) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：開啟調色盤(自訂) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Pick Colors radio | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Flexible Colors radio | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Compare按住 | 按住原圖放開彈回,不觸發重算(本輪修) | 部分 |
| Adv群1-5：Revert(&V) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Number of Colors滑桿 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Sensitivity Low | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Sensitivity Medium | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Sensitivity High | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Use AA Engine群5 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群1-5：Auto-Update Palette | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：Complexity滑桿 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：Min Pixels滑桿 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：AA Rejection None | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：AA Rejection Moderate | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：AA Rejection Aggressive | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：Cluster Similar Colors | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：Auto-Update Segmentation | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群6-12：開啟背景移除 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群13-19：Smoothness滑桿 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群13-19：Detect Sharp Corners | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群13-19：Use AA Engine群15 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群13-19：Number of Nodes滑桿 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群13-19：Auto-Update Vectorization | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群13-19：Improve Result(&I) | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Adv群13-19：Save Settings(&T) | 命名+覆寫確認 | OK |
| Adv群13-19：Skip this page群19 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Add Files | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Add Folder | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Files清單多選 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Clear All | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Remove Selected | 無選取/清除/刪除後停用同步(本輪修) | OK |
| Batch：Start Batch | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Cancel Batch | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Export Folder欄 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Browse資料夾 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Show Export Folder | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Saved Advanced入口 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Resize Policy下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Image Type下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Image Quality下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Color Mode下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Number of Colors下拉 | 16/24/Auto,與透明度列不重疊(本輪修) | OK |
| Batch：Transparency下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Batch：Export Format下拉 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Undo Z | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Redo Y | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Revert T | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Pan A | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Zap D | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Fill F | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Pencil X | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| SegEdit：Color C | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| BgRemove：Undo Z | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| BgRemove：Redo Y | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| BgRemove：Revert T | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| BgRemove：Pan A | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| BgRemove：Erase D | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| BgRemove：Auto Remove Background勾選 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Trouble：調整細節程度 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Trouble：自訂顏色/調色盤 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Trouble：編輯分割結果 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Trouble：移除背景 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Trouble：手動挑選進階設定 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Trouble：完成前往匯出 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Working：Cancel(&C) | 按下Cancelling停用 | OK |
| Working：Task進度條 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Working：Batch進度條 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Working：Stage標籤 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Working：Batch標籤 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Help：Help Back | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Help：Help Next | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Help：Help Contents | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| Help：Help Close | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Nav Up | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Nav FitZoom | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Nav Left | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Nav Recenter | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Nav Right | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Nav Down | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Zoom滑桿 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |
| 預覽浮動：Bitmap B圖層 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| 預覽浮動：Segments圖層 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| 預覽浮動：Vector V圖層 | 行為/選取/停用/跳頁對照處理器與refresh同步 | 部分 |
| 預覽浮動：Paths勾選 | 行為/選取/停用/跳頁對照處理器與refresh同步 | OK |

## 驗證

zig 交叉編譯通過到 `/tmp/a8b.exe`（2,359,296 bytes，標準指令對工作區現行檔編譯）。"
"未 Windows 實機驗證；拆頁版面/捲動像素需實機截圖確認。
