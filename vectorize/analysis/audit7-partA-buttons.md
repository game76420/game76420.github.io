# 第七輪審計子域 A：GUI 表單按鈕／頁面控件（400+ 項）＋精靈流程專章

日期：2027-01-01。工作區 `~/workspace/vectorize-v4/`。
先讀 `audit6-gui-priority.md`、`audit6-partA-pages.md`，專攻其錯誤／缺口，
不重複 audit6 已修項（Smoothness 死滑桿、Color Clustering 接引擎、Working 擋導覽、
調色盤來源、標題逐頁、WizardButton pressed/hover/disabled、Alt 快捷鍵、Recenter 100%）。
對照原版證據 `analysis/gui-*.md`、`audit*.md`（含 audit6-partB 流程／mnemonic 證據），
逐頁逐顆檢查表單按鈕行為／狀態／跳頁、控件文字／尺寸／顏色；絕對證據者直接修正
`src/main_win32.cpp`（原創繁中文案、自繪圖示，不複製原版程式碼／圖示／長文字）。
未執行原版 exe，未 Windows 實機驗證。

## 統計

計數法：(1) 頁面控件 370 項沿用 audit6-partA 的逐項清單（存在／順序／文字／尺寸／
顏色／狀態），本輪逐項對現行程式碼複核並更新判定；(2) 流程跳轉 72 項為本輪新增專章
（22 頁 × Back／Next／Start ＝ 66 ＋ 三模式分支／Skip／條件頁 6），與 (1) 的存在性
檢查不重複計。合計 **442 項**。

| 範圍 | 比對 | OK | 錯誤 | 缺口／部分 | 無證據 |
|---|---:|---:|---:|---:|---:|
| 頁面控件（audit6-partA 370 項複核） | 370 | 164 | 144 | 36 | 26 |
| 精靈流程跳轉（本輪專章） | 72 | 58 | 6 | 8 | 0 |
| **合計** | **442** | **222** | **150** | **44** | **26** |

audit6-partA 原判定 OK 121／錯誤 187／缺口 36／無證據 26；audit6 已修約 15 項、
本輪修正 24 組（見下）影響約 28 項由錯誤轉 OK。剩餘錯誤絕大多數是
Qt stylesheet 逐控件狀態 Win32 原生控件無法逐項套用、合併頁未拆
（Batch 三頁、進階 19 群、Export single/adv/Bitmap）、ToggleGroupBox 清單形態、
工具列應浮動右中、剪貼簿預覽控件缺席——屬結構性差距，非單顆按鈕行為錯誤。

### 逐頁控件項數（370，沿用 audit6-partA 分區）與本輪重點

| 區 | 項 | 本輪修正／結論 |
|---|---:|---|
| 00 共通框架 | 55 | 導覽壓狀態列修；Back/Next/Start mnemonic；Next 末頁停用 |
| 01 Load Image | 24 | Paste 圖示文字被白紙蓋修；Update mnemonic；載入先 Working |
| 02–04 Batch 三頁 | 42 | Remove 初始停用；Back 啟用；Next 捲至設定／摘要段 |
| 05 Wizard Mode | 13 | Recent/Saved mnemonic；三模式 Next 分支修 |
| 06 Image Type | 11 | Back→精靈模式（audit6）；Next 條件透明頁 OK |
| 07 Transparency | 16 | 自訂色補 GIF 行；quick-color checked 橘；hex courier |
| 08–10 Quality/Detail 三頁 | 30 | 移除附加「去除雜邊」勾選（狀態保留供引擎） |
| 11 Color Mode | 9 | 三選項說明補第三行；Custom 點選不跳頁、Next 才進調色盤 |
| 12 Palette fixed | 24 | Add/Delete/Select pitch 28→27；Custom View 210×80 框；Add Additional 停用狀態；建議標籤去附加字 |
| 13 Palette adv | 15 | Flexible 停用群4/5；Revert 僅手動編輯後啟用 |
| 14 Image Segmentation | 9 | 合併 19 群維持（缺口） |
| 15 Edit Segmentation | 10 | Undo/Redo 啟用隨 refresh 同步；Back/Next 回來源 |
| 16 Remove Background | 8 | 同上；Back/Next 回進階來源 |
| 17 Path Smoothing | 8 | 合併維持（缺口） |
| 18 Export single | 18 | 刪重複上段（格式五鈕／快速／拖出／PNG）；下段單組上移 y240；Quick 三鈕 h20＋mnemonic；已儲存 darkgreen bold |
| 19 Export adv | 9 | 共用 single 維持（缺口） |
| 20 Review | 12 | Skip 移至 Done 正下方＋說明；刪匯出 SVG/EPS 鈕；細節三鈕／無限顏色單選同步；Hand-pick 回精靈模式 |
| 21 Export Bitmap | 10 | 補瀏覽(&O)／儲存 PNG(&V) 列；標籤 mnemonic |
| 22 Working | 13 | 刪附加「正在處理」標籤；第二條標籤改批次語意 |
| 23 預覽浮動 | 14 | 方向鍵＋zoom 垂直置中（navY 中心修正） |
| 24 進階群 11/12/18/19 | 20 | Improve 改跳 Review 改善群（原跳 Export）；Improve/Save mnemonic |

## 本輪修正（絕對證據，24 組）

流程（詳專章）：
1. **載入跳過 Working**：匯入／貼上／Recent／拖放／已儲存進階載入後，原立即切頁
   把 Working 蓋掉；改 `goAfterWork()` 記錄去向，Working 完成（或取消）後才進
   精靈模式／進階頁。
2. **Color Mode Custom 點選即跳調色盤** → 只選取，按 Next 才進調色盤
   （選擇項＋Next 的精靈語意）；調色盤雙擊前進依來源（顏色模式→細節、檢視→檢視）。
3. **Review Next 直接開存檔對話框且文字「完成」** → Next 與 Done 同進 Export 頁，
   文字回「下一步」。
4. **Export Next 倒退回 Review** → Export 為末頁，Next 停用且 handler 無動作。
5. **Advanced Next 逐 step 空轉、末步存檔** → 進階（19 群合併頁）Next 進 Export、
   Back 回精靈模式；Fully Automatic Back 回精靈模式。
6. **Wizard Mode Next 分支**：全自動→Review（Skip 勾選→Export）、基本→Image Type、
   進階→進階群；原全自動 Next 落在 step 不定頁。
7. **Quality Back**：自訂顏色時回調色盤（原回顏色模式跳過調色盤），
   調色盤 Back 再回顏色模式，逆序完整。
8. **編輯分割／背景移除 Back/Next** 回記錄來源（Review／進階），原回 step 不定頁。
9. **Hand-pick** 原直接進進階模式 → 回精靈模式手動挑新設定
   （字串證據「回起始手動挑設定」）。
10. **進階 Improve Result** 原跳 Export → 跳 Review 改善群
    （原版 goToTroubleShootingPage；無疑難排解專頁，Review 為替代，列缺口）。
11. **Batch Back 被停用**（step0 時 enable 公式誤擋）→ Back 只要非載入頁皆可用；
    Batch Next 捲至設定段／摘要段、Back 先捲回頂再回載入頁（合併頁替代三頁跳轉）。
12. **Recent Basic Skip 時 Export Back 落點** step 改 4，Back 回 Review。

按鈕／控件：
13. **導覽列壓狀態列 14px**：`kFooterH` 58→82（導覽 58＋狀態列 24）。
14. **Paste 圖示「剪貼簿沒有圖片」被後畫白紙覆蓋**：改先白紙後文字，
    有圖時才畫紙紋線。
15. **Batch Remove 初始未停用** → 初始停用，選取後啟用（既有 LBN_SELCHANGE）。
16. **Transparency 自訂色說明缺 GIF 行**補上；**Color Mode** 自訂／無限補第三行說明；
    quick-color 選中框綠→橘（checked 橘 stylesheet）；hex 標籤改 Courier New。
17. **調色盤**：Add/Delete/Select pitch 28→27（26＋spacing1）；Custom View 補
    210×80 框；Add Additional 按下停用、算完恢復、24 組上限保持停用；
    「建議調色盤」標籤去附加說明字。
18. **進階 Flexible** 時停用 Compare/Revert 與 Palette Generation 控件；
    **Revert** 僅 `g_palCustomized` 時啟用（paletteCustomized→setEnabled 證據）。
19. **Review**：Skip 移至 Done 正下方（y227）＋「之後仍可從匯出頁回來」說明，
    其下各群下移 36；刪除附加匯出 SVG／EPS 鈕；細節高／中／低與無限顏色
    改句柄同步單選（原 pushlike 可多顆同時 checked）。
20. **Quality/Detail 附加「去除抗鋸齒雜邊」勾選**隱藏（原頁僅三選項；狀態保留供引擎）。
21. **Export 重複控件**：刪上段格式五鈕／快速存檔／拖出結果／匯出 PNG 與其標籤，
    下段單組（資料夾／檔名／格式／Quick／Drag／Bitmap）上移至 y240 起、
    Export Options 上移至 y780；Quick 三鈕高 32→20；「（結果已儲存）」
    改 darkgreen＋bold；Bitmap 補瀏覽／儲存 PNG 列。
22. **Mnemonic**（exe 字串 & 證據）：快速存檔(&Q)／瀏覽(&W)／儲存(&S)、
    點陣圖匯出(&E)／瀏覽(&O)／儲存 PNG(&V)、最近的基本設定(&A)／
    已儲存的進階設定(&S)、改善結果(&I)／儲存設定(&T)、更新(&U)、
    編輯結果(&E)、上一步(&B)／下一步(&N)／起始頁・重設(&R)。
23. **Working** 刪附加「正在處理…」標籤；第二進度標籤改「批次：—」
    （taskProgress＋batchProgress 雙條語意）。
24. **浮動導覽＋zoom 垂直置中**：navY 由 `bottom/2-160` 改 `bottom/2-126`
    （導覽 93＋間距 10＋zoom 150，中心 126）；分割／背景 Undo/Redo
    啟用狀態納入 `updatePaletteButtons()` 隨 refresh 同步。

## 專章：精靈順序流程逐頁檢查

主流程（Basic）：Load → Wizard Mode → Image Type →（有透明）Transparency →
Color Mode →（自訂顏色）Palette → Quality/Detail → Working（每次選取重算時插入，
完成回原頁）→ Review → Export。
Fully Automatic：Load → Wizard Mode →（Next）Review／（Skip）Export，跳過全部選擇頁。
Advanced：Load → Wizard Mode → 進階 19 群（Palette／Segmentation／Smoothing 合併頁）
→ Export；Improve → Review 改善群；背景移除為子頁。
Start（起始頁）任一頁回 Load（保留圖片）；Load 頁 Start 變 Reset（部分重置，列部分）。

| 頁面 | 進入條件 | Back 去向 | Next 去向 | 分支／備註 |
|---|---|---|---|---|
| Load Image | 起始／Start | 停用 | 精靈模式（無圖停用） | 匯入／貼上／Recent／拖放→Working→精靈模式；批次鈕→Batch |
| Batch Processing | Load 批次鈕 | Load | Settings 段（捲動） | 合併頁替代三頁，列部分 |
| Batch Settings | Batch Next | Processing 段 | Summary 段 | 六下拉／匯出資料夾格式同頁 |
| Batch Summary | Settings Next | Processing 段 | （同段） | 開啟匯出資料夾鈕；執行中擋導覽（audit6） |
| Wizard Mode | 載入完成／Type Back／進階 Back／Hand-pick | Load | 依模式分支（下三列） | Recent Basic／Saved Adv 入口 |
| Fully Automatic | 模式選全自動＋Next | 精靈模式 | Review→Export | Skip 勾選時 Next 直達 Export |
| Basic（主流程） | 模式選基本＋Next | — | Image Type | 逐頁選擇題 |
| Advanced（19 群） | 模式選進階＋Next／Saved Adv | 精靈模式 | Export | Improve→Review；開啟背景移除→子頁 |
| Image Type | Basic Next | 精靈模式 | 有透明→Transparency；無→Color Mode | 分類器 Recommended 預選 |
| Transparency | 圖片有 alpha 通道 | Image Type | Color Mode | 無透明通道整頁跳過（條件頁） |
| Color Mode | Transparency／Type Next | Transparency／Image Type | 自訂→Palette；兩色／無限→Quality | Custom 點選不跳頁（本輪修） |
| Palette Selection | Color Mode 自訂＋Next／Review 自訂顏色 | 顏色模式／Review（依來源） | Quality／Review（依來源） | 雙擊建議列同 Next |
| Quality/Detail | Color/Palette Next | 自訂→Palette；否則 Color Mode | Review；Skip→Export | 相片=Output Detail、圖稿=Input Quality |
| Working | 任一選取重算／載入分類 | 隱藏（取消鈕） | 隱藏 | 完成回觸發頁；載入完成進精靈模式；取消保留舊結果 |
| Review Result | Quality Next／全自動 Next／Improve | Quality（全自動→精靈模式） | Export | Done 同 Next；Skip 持久化；Edit→子頁；Hand-pick→精靈模式 |
| Export Result | Review Done/Next／進階 Next／Skip | Review | 停用（末頁） | Save As／Quick／Drag／Bitmap 同頁；進階來源 Back 亦回 Review（偏差，列缺口） |
| Edit Segmentation | Review 編輯結果 | Review | Review | Undo/Redo/Revert/Pan/Zap/Fill/Pencil/Color |
| Remove Background | 進階開啟背景移除 | 進階群 | 進階群 | Undo/Redo/Revert/Pan/Erase |
| Start／Reset | 任一頁起始頁鈕／Alt-R | — | Load（Load 頁為 Reset） | Reset 部分重置（模式／檢視／壓平／顏色模式），列部分 |
| Recent Basic | 精靈模式清單套用 | — | Review／Skip→Export | Working 插入後回該頁 |
| Saved Advanced | 精靈模式清單載入 | — | 進階群 | Working 完成才進頁（本輪修） |

流程剩餘錯誤／缺口（6 錯誤＋8 缺口中主要者）：
- Export Back 進階來源應回進階頁，現回 Review（改善入口語意，標偏差）。
- Improve 無疑難排解專頁，以 Review 改善群替代。
- Batch 三頁合併，Next/Back 以捲動段落替代獨立頁跳轉；批次執行未接 Working 頁。
- Advanced 四頁（Palette/Segmentation/Smoothing/Export adv）合併 19 群，
  Next 直接 Export，無逐頁 Back 歷史。
- Reset 非完整原廠重置（保留圖片／結果／Recent）。
- Working 第二條批次進度僅標籤語意，數值未接 batchProgress。
- 模式切換列常駐主流程頂部（原僅精靈模式頁），中途切模式的 step 落點為自訂語意。
- Skip 僅跳 Review；原版 skip_trouble_shooting 與疑難排解頁的完整對應未證實。

## 剩餘主要錯誤／缺口（控件，非流程）

- checked（橘）與 selected（綠）仍同一狀態來源；小按鈕／GroupBox／Toggle／
  進度條／zoom／浮動框未套 stylesheet（原生 Win32）。
- 合併頁未拆：Batch 三頁、進階 19 群、Export adv/Bitmap 獨立頁；
  Recent/Saved/Log 應 ToggleGroupBox 清單，現單顆按鈕彈選單。
- 剪貼簿獨立預覽控件缺；Review Current Palette 色票區缺；
  工具列應浮動預覽右中，現 sidebar 格狀排列。
- Recommended 硬編碼（Import／Basic／Medium 永遠藍調）無絕對證據，保留標明。
- 批次顏色數下拉 16／32 色為自創值（原版清單值查不到），未改以免再自創。
- Compare 按住顯示原圖（原版 palette image）；Add Additional 單／雙推薦箭頭門檻未做。
- Help 面板非全高、底層控件仍可操作；逐頁 help 內容為自寫摘要。
- 死控件仍在：檢視三鈕／符合／舊滑桿組／step0／step2（隱藏無入口，
  刪除需動版面索引，本輪未動）。

## 驗證

zig 交叉編譯通過（2.2 MB）：
`~/workspace/zig-x86_64-linux-0.14.1/zig c++ -target x86_64-windows-gnu -O2 -s -std=c++17 -municode -Wl,--subsystem,windows src/engine.cpp src/image_io.cpp src/main_win32.cpp -lgdiplus -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -luser32 -lole32 -luuid -o /tmp/audit7a.exe`
未 Windows 實機驗證；版面像素（footer 82 後內容捲動範圍、Export 單組上移、
Review Skip 下移）需實機截圖確認。
