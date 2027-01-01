# 第三輪審計 Part C：管線順序 / 取消 / 進度域

範圍：原版偽 C `~/workspace/user/files/engine_project.dll.c` 的
`VmController::{classifyImage,findPalettes,segmentImage,pushSegmentation,
contourSmoothImage,bezierFitImage,needsToVectorize,progressCallback(86470),
cancelTask,initializeTask,finalizeTask,loadImageFromMemory,transparencyMode,
ensureFlattened,shrinkImageAsNeeded,capImageSize,maxImageSize}` 及
`CoreEngine::{initializeTask,computeProgress,triggerProgress}`、
`Preprocessor::{loadFromMemory,rescaleImage,computeNewSize,setPixels,
setDownsampledPixels}`；我方 `src/engine.cpp`（vectorize /
vectorizeFromLabels / assembleFromLabels / flattenAlpha，行 2529–2721）、
`src/engine.h`（行 82–118）、`src/main_win32.cpp`（Working 行 150–156、
286–335、514–552、1453–1472、2670–2680、3119–3137；批次行 1840–1965；
載入行 622–688）。GUI 原版行為僅有既有反組譯證據
（gui-missing-pages.md §1–2、architecture.md），無證據處標【推定】。
只審計、不改 src；只述規格，不複製反編譯程式碼。

判定：【一致】與絕對證據相符；【錯誤-絕對】絕對證據可給精確修正；
【錯誤-推定】已知偏離但修正規格含推定；【查不到】原版無證據無法判定。

原版關鍵欄位（偽 C 行號）：controller+416=進度%、+420=取消旗標、
+408=transparencyMode 快取、+512=任務名字串、+544=上次通知%；
token 字串：+216 palette、+248（第二 token，語意未明）、+280 segment、
+312 push、+344 contour、+376 bezier（clearAllTokens 89690 清六個）。

## A. 階段順序與 task 編號（22 項）

1. 原版分階段 API 順序 classify→findPalettes→segmentImage→pushSegmentation→contourSmoothImage→bezierFitImage→writeVectorFileW（architecture.md import 歸納；各函式定義 92028/93148/91947/90634/91112/91375/88199）vs 我方 vectorize 單函式 palette→segment→subPixelMerge→assemble（engine.cpp:2681–2706），classify 在 GUI 載入時同步跑（main:680）、export 另行同步，無分階段 API【錯誤-絕對】建議：拆 stage 函式或至少在 vectorize 內依原序分段並保留中間結果供快取（見 B）。
2. task 編號：classify=1（92062）、segment=3（91976）、findPalettes=4（93219）、contour=5（91138）、bezier=6（91396）、write=7（88247）；編號非執行序（palette 4 在 segment 3 之後）vs 我方無 task 概念、進度只有 phase 字串【錯誤-絕對】若要對齊 computeProgress 權重須先引入 task id；勿依編號排序執行。
3. task=2 與 task=8 在 DLL 內無 initializeTask 呼叫點，僅 computeProgress 有分支（33586–33600 task2 同 palette 公式、33684 起 task8 組合權重），推定由 GUI 經 VmController::initializeTask（87748）以參數傳入【查不到】task2/8 語意（8 疑為 contour+bezier+export 組合，見 C15）不可寫死猜測，標推定。
4. pushSegmentation（90634）無 initializeTask/finalize、無進度歸零、無取消旗標重置，是 segment 之後的子步驟 vs 我方 subPixelMerge 併在 segment 後同一進度段（2703–2705）【一致】形式相符；但我方無 needsToPush 檢查（見 B14）。
5. contourSmoothImage 內序 BoundaryTracer::execute→ContourSmoother::execute（91160–91161）vs 我方 buildChains→smoothAllChains（2555–2556）【一致】順序相符。
6. bezierFitImage 內序 BezierFitter::execute→Exporter::generateCompoundCurves（91418–91426）vs 我方 fitChain 後另有 assemble 階段（2557、2559 report 80）【錯誤-絕對】原版無獨立 assemble 階段，compound curves 在 bezier task 內；我方 80%「組裝路徑」為自創階段文字。
7. classify 無 needsTo 檢查、每次呼叫必跑，且先 loadEngineParameters(EP_CLASSIFY) 再 ensureFlattened→setPixels→分類（92062–92111）vs 我方 classifyImage 在載入/批次時同步呼叫、結果只作預設選取（main:680–685、1918）【錯誤-推定】原版 classify 是有進度/取消的 task（task1），我方同步跑大圖會卡 UI 且不可取消。
8. findPalettes 在 segment 之前且產出多組 palette（min..max 色數逐一 findPalette+fetchPalette，93279–93298）vs 我方只產一組 palette（2694–2699）【錯誤-絕對】多組建議清單我方以同一 palette 前 k 色冒充（main:344–356 註解自承簡化）。
9. segmentImage 只做 Segmenter::execute（92003），push 才做 palette map 重建+updateStatistics+buildRegions（90713–90921）vs 我方 segmentPixels+subPixelMerge 後直接 buildChains【錯誤-推定】buildRegions 等價物缺席，區域統計在 assemble 重算（2561–2564）。
10. 每階段開頭固定序：進度=0→清任務名(+512)→取消旗標=0→CoreEngine::initializeTask(task)→populateSettings(level)（如 91971–91986）vs 我方 startWork 只歸零兩條 bar+階段文字（main:295–297），engine 內無對應【錯誤-絕對】取消旗標重置時機見 D3。
11. populateSettings level：findPalettes=1（93220）、segment=2（91977）、contour=3（91139）、bezier=4（91397）；classify 不走 populate、直接 load EP_CLASSIFY（92096）vs 我方 Settings 一次讀齊全程共用（main:200–245 readSettings）【錯誤-推定】分級載入參數的副作用（後段覆寫前段 engine 參數）我方不存在。
12. 階段成功後才 VmVectorizationSettings::set 把 settings 寫回 controller+32（各階段尾，如 92012）vs 我方無 settings 回寫、GUI 全域變數即真相【查不到】對單次 vectorize 無可見差，僅影響分階段重入。
13. segment 成功後清下游 token：push(+312)/contour(+344)/bezier(+376)（92004–92006）vs 我方無 token、全重跑【錯誤-絕對】見 B 域。
14. contour 成功後清 bezier token(+376)（91163）vs 我方無【錯誤-絕對】同上。
15. classify 清 segment token(+280)（92104，在分類執行前）但不清 palette/contour/bezier token vs 我方載入新圖清 bg 狀態但不清舊 result/labels（main:661–663，g_hasResult 未重置）【錯誤-推定】載入新圖後舊結果仍可匯出/編輯，直到新 vectorize 完成；原版 token 失效語意不同。
16. findPalettes 成功不清任何下游 token（93296–93406 全文無下游清除）vs 我方 palette 變更必全重跑【查不到】原版靠 token 內容比對使下游自然失效（token 含 palette 參數推定），我方無此機制。
17. bezier 成功不清 token（已是最末計算段）vs 我方 done 後無失效概念【一致】。
18. writeVectorFileW 開頭 initializeTask(7) 但結尾不設進度 100、不 finalize（88240–88336）vs 我方匯出完全無進度【錯誤-推定】原版匯出有 module11 進度（37906–38039 triggerProgress），我方大圖匯出 UI 無回饋。
19. resetVmController：新建 CoreEngine、setProgressCallback(自己)、clearAllTokens、取消=0、進度=0、transparency=-1、分類=-1（92860–92900）vs 我方無 reset、狀態散在全域【查不到】。
20. 我方 vectorizeFromLabels 跳過 palette/segment 直接 assemble（2709–2721）vs 原版編輯後走 push→contour→bezier（architecture.md 手動編輯）【錯誤-推定】我方重跑 flatten+median（2717–2719）供 smooth 用，原版前處理不重跑。
21. 我方 applyPreset 載入後立即 runVectorize（main:686、570）vs 原版精靈逐步呼叫各階段、Working 頁顯示【查不到】GUI 流程證據不足以判定立即全跑是否偏離，僅知階段文字存在（gui-missing-pages §1）。
22. 批次逐張完整 vectorize（main:1902–1956）vs 原版 batchProgressNotification(int,int) 雙參數通知（gui-missing-pages §1 確定）【錯誤-絕對】我方批次無 batch 進度條、僅改視窗標題（1908–1909）。

## B. 每階段前置檢查 / needsTo token（28 項）

23. needsToSegment/ContourSmooth/BezierFit/Push 同構：算 token 字串、與已存 token 長度+memcmp 比對、不同或未存才需重跑（90446、91071、91303、90593）vs 我方無 token、每次全跑【錯誤-絕對】建議：以 settings 相關欄位序列化作 token 快取中間結果，或至少快取 palette/segment。
24. token 在執行前就 assign 進 controller（needsTo 的 a9/a15 目的地，如 90593–90633 的 _M_assign），取消/失敗時由 finalize 清除 vs 我方無此狀態【錯誤-絕對】若實作 token 須照此時序，否則取消後誤判已完成。
25. needsToFindPalettes 額外檢查：token 相同時仍掃描 [min,max] 色數的已算旗標陣列（controller+488），有未算色數仍需跑（90160–90230）vs 我方單一 palette 無此概念【錯誤-絕對】。
26. findPalettes 的 min/max 由參數 a5/a6 正規化：max=max(a5,a6) 寫入 engine+9992 供進度公式（93231–93237）vs 我方 colors 單值（engine.h:82）【錯誤-絕對】。
27. needsToVectorize = needsToSegment || needsToContourSmooth || needsToBezierFit，短路求值、token 目的地傳 0 不 assign（91344–91372）vs 我方無等價查詢、GUI 無條件 runVectorize【錯誤-絕對】建議：加 needsToVectorize 供 GUI 決定是否進 Working 頁。
28. needsToVectorize 不含 palette/push/classify（91354–91370）vs 我方 palette 每次重算【錯誤-絕對】原版 vectorize 前置判定不看 palette，我方最貴的 palette 反而每次跑。
29. segment 的 ensureFlattened+setPixels 只在 needsToSegment 為真時執行（91987–92003），跳過時 preprocessor 像素保持舊值 vs 我方 flatten+median 每跑必做（2688–2690）【錯誤-絕對】效能與行為雙差：改 flatten 設定但 token 未變時原版不重壓（token 是否含 flatten 欄位查不到，見 36）。
30. findPalettes 的 PaletteFinder::clear+ensureFlattened+setDownsampledPixels 只在 needs 時（93255–93260）vs 我方 palette 前必 flatten+median+edge（2688–2693）【錯誤-絕對】。
31. findPalettes 的 EdgeImage::update 僅當 engine 旗標（v33[225]，推定 anti-aliased）為真（93262–93265）vs 我方 computeEdgeImage 無條件先算（2692）【錯誤-推定】非 AA 類型白算 edge。
32. contour 的 BoundaryTracer 只在 needsToContourSmooth 時（91149–91161）vs 我方 buildChains 每跑必做（2555）【錯誤-絕對】。
33. bezier 的 generateCompoundCurves 只在 needsToBezierFit 時（91407–91426），跳過時沿用舊 compound curves vs 我方 assemble 每跑必做【錯誤-絕對】。
34. push 的 needsToPushSegmentation 為假時直接回傳 0、不做任何事（90713–90714、90923）vs 我方 subPixelMerge 無條件（2704）【錯誤-絕對】。
35. classify 無前置檢查（92028 全文無 needsTo）vs 我方 classify 亦無條件【一致】但我方同步執行見 A7。
36. token 內容（tokenForPalette/Segmentation/Pushing/ContourSmoothing/BezierFitting 各自序列化哪些 settings 欄位）偽 C 僅見 ostringstream 拼字串，欄位對應未逐一坐實【查不到】實作 token 前須先挖 token 函式欄位，勿猜。
37. clearAllTokens 清六個 token（89690–89700：+216/+248/+280/+312/+344/+376）vs 我方無【錯誤-絕對】第二 token(+248) 語意未明，實作時保留欄位。
38. 階段跳過（needs 為假）仍走 finalize：進度=100、settings 回寫、回傳 0（各階段尾，如 92008–92013）vs 我方無跳過路徑【錯誤-推定】GUI 會看到 Working 一閃而過，原版同樣如此（推定）。
39. populateSettings 在 needsTo 檢查之前執行（91977 在 91987 前；93220 在 93238 前）vs 我方 settings 讀取在 GUI 執行緒、engine 無 populate【查不到】跳過階段仍載入參數的副作用我方不存在。
40. findPalettes 迴圈內逐色數檢查已算旗標、已算者跳過 findPalette（93281–93298）vs 我方無【錯誤-絕對】。
41. findPalettes 迴圈每圈先查取消旗標（93279）vs 我方 palette 內無取消點（2694–2700 之間無檢查）【錯誤-絕對】見 D 域。
42. findOptimalNumColors 僅當 engine+9992 為哨兵值 0xC00000002（即未指定色數範圍）時跑（93306）vs 我方 autoColors 走 findPaletteAuto 另一路徑（2694–2696）【錯誤-推定】原版 optimal 是多組 palette 算完後的挑選，我方是單組自動色數，語意不同。
43. optimal 挑選在迴圈後、finalize 前，且取消 break 後仍會跑 optimal（93279 break 落到 93306）vs 我方取消即回（2700）【錯誤-絕對】原版取消後仍做 optimal 標記（權重陣列寫 1.0/0.8/0.0，93352–93395），我方無此行為亦無此資料。
44. segment 執行後清下游 token 在 finalize 之前（92004–92006 在 92008 前），取消時下游 token 已清、自己 token 由 finalize 清 vs 我方無【查不到】。
45. contour 清 bezier token 同理在 finalize 前（91163）【查不到】我方無對應狀態。
46. classify 清 segment token 在分類執行前（92104）而非成功後，取消後 segment token 仍失效 vs 我方無【查不到】。
47. 我方 vectorize 空圖（w/h<=0）直接回空 Result（2685）、vectorizeFromLabels labels 尺寸不符回空（2715–2716），皆不設 cancelled/錯誤旗標 vs 原版 loadFromMemory w*h==0 回傳 1 錯誤（64561 起）【錯誤-絕對】我方 GUI 把空結果當成功（main:517–545 finishWork 無條件套用）。
48. 我方 palette 為空時 segment/assemble 無前置檢查（2702–2706）vs 原版 findPalette 回傳 1 時 findPalettes 立即 return 1（93296–93297）【錯誤-絕對】我方錯誤路徑缺失，空 palette 可能一路跑到 assemble 才出問題。
49. 我方 labels 值域僅在 assemble area 統計有 guard（2563），buildChains 前無檢查（2555）vs 原版 push 內 Array2 索引檢查+assert（90751–90915）【錯誤-推定】。
50. 我方 startWork 在 g_busy 時只設 pending 旗標、丟棄 job 本體（main:287），完成後以當時全域狀態重跑（550）vs 原版分階段呼叫無佇列概念【查不到】pending 期間改的設定會被套用、原 job 參數遺失，屬自創行為。

## C. 進度百分比與階段文字（30 項）

51. progressCallback（86470–86495）：pct=(int)(fraction*100+0.5) 四捨五入、寫入 +416、與上次通知值(+544) 不同才呼叫 GUI callback、回傳取消旗標(+420) vs 我方 report 直接傳整數 pct（engine.cpp:2551、2684）【錯誤-絕對】我方無去重、無 fraction 語意。
52. progressCallback 不夾制 0–100（86479 直接 cast）vs 我方 pct 硬編碼 5/30/55/80/100 天然在範圍內【一致】結果範圍相同，機制不同；原版超界靠 GUI setValue 夾制（推定）。
53. triggerProgress 去重：last_module/last_phase/last_stat 三者全同不重發（33795–33834）vs 我方每次 report 必 PostMessage（main:302–305）【錯誤-絕對】我方僅 5 次 report 故影響小，但細粒度化後必須加去重。
54. triggerProgress(phase,module,stat) 三參數，computeProgress 依 current_task+module 查 PROGRESS_* 表插值（33540–33790）vs 我方 phase 字串+pct 兩參數（engine.h:111）【錯誤-絕對】。
55. triggerProgress 比例版 stat=(int)(50*done/total+0.5)（33835–33838）、fine-grained 版 500*done/total（33841–33844）vs 我方無比例進度、階段內進度不動【錯誤-絕對】長階段（segment/smooth）進度條停滯是此因。
56. computeProgress task1（classify）：module=1 時公式含色數範圍進度、整體 *0.5+0.5；其他 module 查 PROGRESS_CFY 表 *0.5（33555–33585）vs 我方 classify 無進度【錯誤-絕對】。
57. computeProgress task3（segment）：依 AA 旗標(engine+896/+900) 四選一 PROGRESS_SEG_AA{0,1}_FIXP{0,1} 表（33595–33635）vs 我方 segmentation 固定 30%（2702）【錯誤-絕對】。
58. computeProgress task5（contour）：依 AA 旗標選 PROGRESS_CSM_AA0/AA1（33640–33655）vs 我方 boundary 固定 55%（2554）且涵蓋 smooth+fit【錯誤-絕對】。
59. computeProgress task6（bezier）：PROGRESS_BZF 表（33656–33662）vs 我方無 bezier 進度段、fit 含在 55–80% 之間無更新【錯誤-絕對】。
60. computeProgress task7（export）：PROGRESS_EXP 表，module=11 時另計 export iterations（33663–33670、33740–33765）vs 我方匯出無進度【錯誤-絕對】。
61. computeProgress task4/2（palette）：以色數範圍 (stat 範圍/engine+9992 區間) 算 fraction（33586–33600 LABEL_9）vs 我方 palette 固定 5%（2693）【錯誤-絕對】palette 是我方最慢段之一卻只占 5→30 的跳變。
62. computeProgress phase=-1 回 0、phase=-2 回 1（33645–33652 LABEL_52 及各表路徑）vs 我方無 phase 起訖語意、done=100（2676）【錯誤-推定】。
63. computeProgress 未知 task/module 回 -1（33671–33683）vs 我方無此路徑【查不到】GUI 收到 -1 如何顯示無證據。
64. PROGRESS_* 表內容（各 module/phase 的起訖 fraction 與 stat 區間）偽 C 為 weak 符號無值（1260–1268）【查不到】精確百分比曲線須從 DLL .rdata 挖表，現階段只能近似並標推定。
65. task8 組合權重：contour 段 scale 0.6 offset 0.2、bezier scale 0.1 offset 0.8、export scale 0.1 offset 0.9（1365–1366 權重表 + 33684–33790）vs 我方 55/80/100 切分【錯誤-推定】若 task8 為全程 vectorize，則 segment/palette 占 0–20%、contour 20–80%、bezier 80–90%、export 90–100%，與我方切分差異大；task8 語意未坐實故標推定。
66. 階段文字原版字串："Classifying Image"/"Segmenting Image"/"Smoothing Result"/"Done classifying/finding palette/segmenting/smoothing/fitting"（gui-missing-pages §1 確定存在）vs 我方「尋找調色盤/分割影像/平滑與擬合輪廓/組裝路徑/完成」（main:3126–3130）【錯誤-絕對】缺 classifying、smoothing 與 fitting 未分、assemble 為自創、Done 系列未用。
67. taskStartedNotification(QString)→setText、taskProgressNotification(int)→setValue（gui-missing-pages §1 確定）vs 我方 WM_APP_PROGRESS 同時帶 pct+phase（main:3119–3133）【一致】形式等價。
68. batchProgressNotification(int,int)→updateBatchProgress（gui-missing-pages §1 確定）vs 我方批次改視窗標題文字（main:1908）【錯誤-絕對】見 A22。
69. Working 雙進度條+雙標籤交錯 bar/label/bar/label（gui-missing-pages §1 確定順序）vs 我方兩條 bar 同值（main:3122–3123）、第二標籤「階段：—」永不更新（1471）【錯誤-絕對】雙條語意（推定 task/batch）未分，第二標籤為死 UI。
70. Working 進度條 setTextVisible(true)、高 max(26,字體高+12)、range 上限 100（gui-missing-pages §1）vs 我方高 26、range 0–100（1460–1468），文字可見性未設（Win32 progress 預設無文字）【錯誤-推定】百分比數字不顯示。
71. 齒輪圖 300×132（gui-missing-pages §1）vs 我方靜態文字「⚙⚙⚙」300×132（1455–1458）【一致】尺寸相符、無動畫（原版是否動畫查不到）。
72. 我方進度跳變 5→30→55→80→100（2693/2702/2554/2559/2676），階段內不更新 vs 原版細粒度 trigger 散布各模組（全 DLL 90+ 呼叫點）【錯誤-絕對】建議：segment/smooth/fit 迴圈內加比例 report 並去重。
73. 我方 vectorizeFromLabels 進度從 55 起跳（2554），bar 先歸零再跳 55 vs 原版 contour task 從 0 起（91133）【錯誤-推定】編輯重建進度體驗偏離。
74. 我方 report(100,"done") 在 assemble 結尾（2676），取消時不發 100 vs 原版 finalize 無論取消與否進度=100（87763–87780、92009）【錯誤-絕對】但注意例外路徑不經 finalize（見 D10），兩種取消結局進度不同。
75. 我方 startWork 階段文字「階段：準備中」（main:297）vs 原版 taskStarted 帶階段名【查不到】「準備中」無原版字串證據。
76. 取消中文字：原版按鈕改 "Cancelling" 並停用（gui-missing-pages §1 確定）vs 我方階段標籤改「階段：取消中…」+停用按鈕（main:2675–2677），按鈕文字不變【錯誤-絕對】。
77. 取消按鈕寬以 "Cancelling" 文字寬量測（gui-missing-pages §1）vs 我方固定寬 140（1472）【錯誤-推定】。
78. 我方 progress PostMessage 失敗不檢查（main:304）、phase 指標靠靜態字面量（303 註解）vs 原版 callback 同步呼叫【查不到】視窗銷毀後 PostMessage 遺失、done 訊息同理（310），見 F 域。
79. CLI 進度印 \r pct+phase（main_cli.cpp:57–59）vs 原版無 CLI【一致】自家工具，不計偏離。
80. 我方進度百分比與實際耗時占比無對應（palette 5%、segment 30% 為硬編碼）vs 原版 PROGRESS 表為實測校準（推定）【錯誤-推定】修正需先挖表（C64）或實測校準並標推定。

## D. 取消檢查點與 finalize（26 項）

81. cancelTask 只設旗標 +420=1（89684–89687），不中斷執行緒 vs 我方 g_cancelFlag.store(true)（main:2675）【一致】。
82. 取消生效路徑：下一個 triggerProgress→progressCallback 回傳旗標→triggerProgress throw CancelTaskException（33803–33833）vs 我方階段邊界輪詢 cancelledNow（engine.cpp:2544–2546）【錯誤-絕對】原版取消粒度=進度觸發粒度，我方=階段粒度。
83. 我方取消檢查點僅 4 處：vectorize 開頭（2686）、palette 後（2700）、segment+subPixel 後（2705）、assemble 入口（2553）vs 原版 90+ trigger 點【錯誤-絕對】palette/segment/smooth/fit 內部不可取消，大圖取消延遲可達整段耗時。
84. 我方 smoothAllChains+fitChain 迴圈（2556–2557）無取消點 vs 原版 ContourSmoother/BezierFitter 內有 fine-grained trigger（12460、15809、7779）【錯誤-絕對】。
85. 我方 assemble 路徑組裝迴圈（2566–2675）無取消點 vs 原版無 assemble 段、compound curves 在 bezier 內有進度【錯誤-推定】。
86. 我方 flatten+median+edge（2688–2692）在首個取消檢查後、palette 前，無檢查 vs 原版 ensureFlattened/setPixels 無 trigger（91668 全文無）【一致】此段原版亦不可取消。
87. 我方 vectorizeFromLabels 在 flatten+median 前無取消檢查（2717–2720），assemble 入口才查（2553）vs 原版 contour task 開頭重置取消旗標（91137）【錯誤-推定】。
88. 每階段開頭取消旗標重置為 0（91975、93218、91137、91395、92061）vs 我方 startWork 重置一次（main:289）、批次每張共用同一旗標（1932）【錯誤-推定】原版前一階段取消不影響下一階段（GUI 決定是否續跑），我方整批取消。
89. finalizeTask：進度=100；未取消→settings 回寫回傳 0；已取消→清 token 字串回傳 2（87763–87780）vs 我方 Result.cancelled bool（engine.h:108）【錯誤-絕對】回傳碼 0/1/2 語意（1=錯誤見 B48）我方無。
90. 例外路徑：triggerProgress throw 後 DLL 內無 catch（CancelTaskException 僅 throw 點 33827 與 dtor），finalize 不執行、進度不停在 100、token 不清（已 assign 的 token 留存）vs 我方取消必經正常回傳、finishWork 必跑【錯誤-推定】原版 GUI catch 後如何收尾查不到；我方行為較乾淨但與原版不同，勿宣稱等價。
91. findPalettes 迴圈取消 break 後仍跑 optimal 再 finalize 回傳 2（93279→93306→93406）vs 我方取消立即回傳半成品（2700 回傳已算 palette、2705 回傳 labels）【錯誤-絕對】半成品內容語意不同。
92. classify 取消時分類結果已寫入 controller+8 才查旗標（92116–92136），回傳 2 但結果留存 vs 我方 classify 不可取消【查不到】。
93. segment/contour/bezier 取消（非例外路徑，即旗標在 execute 後才被設）時下游 token 已清、自己 token 清除、settings 不回寫（92008–92020 等）vs 我方取消時 g_result 不更新、保留舊結果（main:516–517）【一致】使用者可見結果相符（舊結果保留）。
94. 我方 g_userCancel 使已完成結果也被丟棄（main:516：cancelled = result.cancelled || g_userCancel）vs 原版完成後取消旗標不影響已 finalize 結果【錯誤-推定】競態：工作完成訊息在佇列中時按取消，我方丟棄新結果；原版推定接受。
95. 我方取消後 pendingRun 被清（main:2674、550–552）vs 原版無佇列【查不到】。
96. 批次取消：g_batchCancel 同時作單張 cancelFlag 與整批旗標（1932、1903、1937）vs 原版 batch 取消語意查不到【查不到】。
97. 批次取消檢查在每張開頭與 vectorize 後（1903、1937），單張內靠 progress 回呼泵訊息（1934–1936）但 progress 僅 5 次、泵訊息時機稀疏 vs 原版 trigger 細粒度【錯誤-絕對】批次單張取消延遲同 D83，且泵訊息可重入（見 F）。
98. 批次覆寫確認選取消中止整批（1946）vs 原版查不到【查不到】且確認在 vectorize 之後才問（1943–1952），已算完才問覆寫，浪費且與推定原版（先問）不同，標推定。
99. WM_DESTROY 設取消旗標（main:3324）但 detached 執行緒不 join、繼續存取已銷毀視窗 PostMessage（310）vs 原版 GUI 收尾查不到【錯誤-推定】我方有 use-after-destroy 風險（done 物件洩漏/訊息遺失）。
100. 我方取消按鈕在 g_busy 時才有效、否則當 help 關閉（2672–2679）vs 原版 Working 頁取消恆可用（gui-missing-pages §1）【查不到】。
101. 原版 progressCallback 回傳取消旗標給 CoreEngine，GUI callback 本身不決定取消（86470–86495）vs 我方 progress 回呼不回傳、取消靠共享 atomic【一致】等價。
102. 原版取消旗標為普通 byte、跨執行緒無 atomic（+420 直接讀寫）vs 我方 std::atomic<bool> relaxed（engine.h:91）【一致】我方較正確，不計偏離。
103. 我方 cancelledNow 在 cancelFlag 為 nullptr 時恆 false（2545）vs 原版旗標恆存在【一致】CLI 無取消與原版無 CLI 對應。
104. 階段跳過時取消旗標仍被重置且 finalize 查旗標（B38）vs 我方無跳過【查不到】。
105. findPalette 回傳 1（錯誤）立即 return、不 finalize、進度不設 100、token 已 assign（93296–93297）vs 我方 palette 失敗無錯誤路徑（B48）【錯誤-絕對】。
106. writeVectorFileW 錯誤只印 cerr 並回傳錯誤碼、不 finalize（88290–88336）vs 我方 writeFileUtf8 bool、批次計 fail（1953–1954）、單圖匯出失敗訊息另行處理【錯誤-推定】匯出取消/進度缺失見 A18。

## E. 縮圖上限 / flatten 時機 / 載入（30 項）

107. shrinkImageAsNeeded = rescaleImage(cap=1,600,000)（88145–88155）vs 我方 shrinkForBatch cap 同值（main:1856）【一致】上限值相符。
108. rescaleImage 僅像素數>cap 才縮、否則回傳 0 不動（64763 起、64870 附近 if px<=cap return 0）vs 我方 px<=cap 回 false 不動（1858）【一致】。
109. computeNewSize 縮放因子 k=ceil(sqrt(px/cap)) 整數（63778–63820），新尺寸 round(w/k)、round(h/k) vs 我方連續 scale=sqrt(cap/px)、round(w*scale)（1859–1861）【錯誤-絕對】例 2000×1000 cap1.6M：原版 k=2→1000×500，我方→1789×894，輸出尺寸與品質差異大。建議照整數因子實作。
110. rescale 像素為 k×k 區塊平均、邊緣區塊以實際寬高正規化、float 累加（64880–65050）vs 我方任意比例面積平均、整數累加截斷（1864–1880）【錯誤-絕對】隨 109 一併修正。
111. capImageSize：cap=min(a3/200, a5/100) 夾上限 20000、再 ×1000（88177–88197），即 cap 像素數由兩參數（推定可用記憶體/授權上限）推導 vs 我方無 capImageSize 等價物【錯誤-推定】參數語意查不到，但公式絕對；單圖載入無上限保護。
112. maxImageSize 同公式回傳 cap 值（88157–88175）vs 我方無【錯誤-推定】GUI 顯示/判斷最大尺寸的依據缺失。
113. 單圖載入我方不縮圖、不 cap（main:622–688 直接全尺寸）vs 原版 load 後 cap/shrink 時機查不到（architecture.md 僅列 API）【查不到】大圖（>20MP）我方記憶體/耗時無保護，至少應加 cap 並標推定。
114. 批次縮圖僅 resizeSel==1（As recommended）時套 1.6M（1912–1917），Avoid 不縮 vs 原版 Resize Policy 與 shrink/cap 對應無絕對證據（main:1851–1854 註解自承推定）【錯誤-推定】。
115. 批次縮圖在 classify 之前（1912–1918）vs 原版順序查不到【查不到】分類在縮圖後跑與原版 classify 全尺寸可能不同。
116. loadFromMemory：w*h==0 回傳 1；否則複製像素、逐像素預乘 alpha（rgb*=a/255 截斷，64680–64710）、清 flattened 旗標、transparency 快取=-1、回傳 0 vs 我方載入保留直 alpha（main:651–657、1847–1850）【錯誤-絕對】透明像素 RGB 我方保留、原版歸零，palette/segment 在 keep-transparent 模式下結果不同。
117. loadImageFromMemory：失敗回傳 1、成功設檔名回傳 0，且無論成敗都呼叫 transparencyMode() 預算快取（88400–88452）vs 我方載入失敗跳訊息回 false（632–636）、不算 transparency 分類【錯誤-絕對】。
118. transparencyMode 三值：0=全不透明、1=有全透明無半透明、2=有半透明（alpha 1–254），快取於 +408、-1 未知（88338–88398）vs 我方 imageHasAlpha 布林 a<250（main:254–257）【錯誤-絕對】alpha 250–254 原版算半透明(2)、我方算無 alpha；二值/半透明區分缺失影響 flatten 建議（推定）。
119. transparencyMode 掃描遇半透明立即回 2、全透明先記 1 續掃（88370–88398）vs 我方全掃布林【一致】結果語意差見 118，掃描方式不計。
120. ensureFlattened(flatten bool, bg color)：false 時直接以原圖（預乘）為 flattened 圖；true 時逐像素 out=src_premult+(1-a)*bg、alpha 通道同式、*255+0.5 截斷（91668–91920）vs 我方 flattenAlpha mode0 回原圖、mode1 白底、mode2 自訂、out=c*a+bg*(1-a)、alpha 寫 255（2529–2542）【一致】直 alpha 下數學等價（差預乘截斷與 alpha 通道，見 121）。
121. flatten 後 alpha：原版 (1-a)*bg_a+a，bg 不透明時=255；bg 半透明時<255 vs 我方恆 255（2540）【錯誤-推定】自訂色 alpha 我方 GUI 不提供（ChooseColor 無 alpha），實務等價。
122. flatten 觸發條件：settings flatten mode 1 或 2 才壓（(mode-1)<=1 無號比較，92001/92101/93259），mode0 與 >=3 不壓 vs 我方 mode0 不壓、mode1 白、其餘（含負值/>=3）自訂色（2530–2531）【錯誤-絕對】mode>=3 我方誤壓；GUI 只產生 0–2 故僅 API 層偏離。
123. flatten 時機：classify/findPalettes/segment 各自 ensureFlattened（92101/93259/92001），contour/bezier/push 不壓 vs 我方 vectorize 開頭壓一次全程共用（2688）【錯誤-推定】結果等價（同參數），但 token 跳過時原版不重壓（B29）我方必重壓。
124. findPalettes 用 setDownsampledPixels（降採樣像素，93260）、classify/segment 用 setPixels 全尺寸（92102/92002）vs 我方 palette 用全尺寸 work（2694–2699）【錯誤-絕對】palette 速度與結果皆差；downsample 規格（downsampleAliased 最近鄰，63830 起）可挖。
125. setPixels/setDownsampledPixels 前 ensureFiltered：filtered 旗標未設且模式 1–3 時設旗標（64475–64490、64552–64560）vs 我方 median 在 flatten 後、palette 前跑 min(3,noiseOrder) 次（2689–2690）【錯誤-推定】原版濾波時機/次數與 preprocessor 狀態綁定，我方每跑重濾且 palette 吃濾後圖（原版 palette 吃 downsampled，是否濾後查不到）。
126. 我方 median 次數夾上限 3（2690）vs 原版 reduce_noise_order 預設值見 presets、執行次數規格未在此域坐實【查不到】。
127. 批次 transparency：transSel==1 壓白、其餘（含 Auto-detect=2）保持透明（1930–1931）vs 原版 Auto-detect 應依 transparencyMode 判斷（推定）【錯誤-推定】批次自動模式實際等同保持透明。
128. 單圖 flatten 模式 GUI 三選 0/1/2（main:2602–2605）vs 原版 Leave Transparent/Flatten to White/Flatten to Custom Color（gui-pages-basic §Transparency）【一致】。
129. flatten hover 預覽我方 flattenAlpha 即時算（863）vs 原版 hoveredWithButtonId 預覽（gui-pages-basic）【一致】形式相符。
130. 載入格式：原版 Qt QImage 解碼後交像素、核心不讀檔（architecture.md）vs 我方 GDI+ 優先、loadImageFile 備援（main:628–637）【一致】架構等價；格式支援差異屬 image_io 域不在本審計。
131. 載入失敗我方訊息列支援格式（634）vs 原版訊息查不到【查不到】。
132. LockBits 失敗我方訊息回 false（646–649）但 g_image 可能已部分改寫（寬高未改、像素未動）vs 原版 load 失敗不動既有圖（推定）【一致】實務相符。
133. 剪貼簿載入我方不經 loadImage、直接寫 g_image 後 classify+applyPreset（721–762）vs 原版查不到【查不到】且不加 recent、不設路徑，與檔案載入路徑不一致（自家一致性問題）。
134. 拖放載入限起始頁、否則詢問（3144–3156）vs 原版字串證據 Images may only be added on the start page（main 註解）【一致】。
135. 處理中開啟圖片被擋（main:623–627、709–713、722–726）vs 原版 Cannot Open Image While Processing 字串證據【一致】但批次進行中（g_batchRunning）開圖未擋（623 只查 g_busy）【錯誤-推定】批次泵訊息期間可開圖改全域狀態。
136. 批次載入失敗計 fail 續跑（1910）vs 原版 batch log 語意查不到【查不到】。

## F. 錯誤處理 / 執行緒 / 批次（24 項）

137. 我方背景執行緒 detached、無 join、無例外捕捉（main:301–311），engine 拋例外（bad_alloc 等）直接 terminate vs 原版 CancelTaskException 拋至 GUI catch（推定）【錯誤-推定】建議執行緒內 try/catch 轉錯誤訊息。
138. WorkDone 以 new 配置、PostMessage 傳遞、finishWork delete（309–310、547）vs 原版同步分階段呼叫【查不到】PostMessage 失敗或視窗銷毀時洩漏（見 D99）。
139. finishWork 取消時不更新結果但仍回先前頁面（514–552）vs 原版取消後頁面行為查不到【查不到】。
140. finishWork 成功無條件套用結果含空結果（517–545）vs 原版階段回傳碼區分成功/錯誤/取消（0/1/2）【錯誤-絕對】見 B47。
141. 批次在 UI 執行緒同步跑、靠 progress 回呼 PeekMessage 泵訊息（1934–1936、1955）vs 原版 batch 進度通知推定背景執行緒【錯誤-推定】泵訊息可重入：批次中按開始批次被 g_batchRunning 擋（1882）、但開圖/改設定/關視窗未擋（見 E135）。
142. 批次開始前檢查：已在跑、g_busy、清單空、資料夾空（1882–1889）vs 原版查不到【查不到】檢查本身合理。
143. 批次設定讀取時機：fmt/resize/type/quality/colorMode/color 在開始時讀（1890–1895），transparency 每張重讀（1930）vs 原版查不到【查不到】自家不一致：泵訊息期間改 transparency 下拉會影響後續張。
144. 批次 classify auto 時呼叫 classifyImage 兩次（1918 三元運算子重複呼叫）vs 原版 classify 一次【一致】結果相同、效能浪費（自家問題）。
145. 批次 detail auto（qualSel>=3）固定 1 中（1919）vs 原版 Auto-detect quality 語意查不到【查不到】。
146. 批次 colorMode 對應（1924–1926）與 colors 16/32 兩值 vs 原版 Num Colors 數值列查不到（gui-missing-pages §2）【查不到】。
147. 批次摘要完成/失敗/未處理計數（1957–1964），取消時 skipped=n-i 含當前張（1903/1937/1946）vs 原版 "Done processing images." 字串確定、計數語意查不到【查不到】。
148. 批次寫檔失敗計 fail（1954）、載入失敗計 fail（1910）、覆寫跳過計 skipped（1951）vs 原版查不到【查不到】分類合理。
149. 批次輸出檔名 stem+格式副檔名、覆寫確認只問一次記住選擇（1940–1952）vs 原版查不到【查不到】。
150. 批次不檢查輸出覆寫來源檔 vs 單圖 quickSave 有 samePathCI 檢查（1978）【錯誤-推定】批次輸出到來源資料夾同名不同副檔名不覆寫原圖，但同 stem 不同來源（a.png/a.jpg）互相覆寫不警告。
151. 我方 vectorize 無錯誤回傳通道（Result 無 error 欄位，engine.h:101–110）vs 原版回傳碼 0/1/2 + cerr 訊息【錯誤-絕對】建議 Result 加 status/error。
152. 原版 Array2 索引越界印 cerr+assert+throw bad_cast（push 90751 起多處）vs 我方多處直接索引（如 assemble label[x] 2666–2667 假設尺寸正確）【錯誤-推定】不建議照抄 assert，但入口尺寸檢查應補（B47/B49）。
153. 原版 loadEngineParameters 參數檔缺失行為查不到（classify 92096）vs 我方 preset 內建無此路徑【查不到】。
154. 我方 readSettings 從 GUI 控件讀值（main:200–245），startWork 前在 UI 執行緒完成、job 帶副本（313–320）vs 原版 settings 物件傳入各階段【一致】執行緒安全形式相符。
155. 我方 job.image 全圖複製（315）vs 原版核心持有像素、階段共用【查不到】效能差異，大圖複製成本。
156. pending 重跑以最新全域狀態（550）vs 原版無佇列【查不到】見 B50。
157. 批次結束還原按鈕狀態與標題（1960–1964），但取消/例外路徑同樣走尾段【一致】自家收尾完整；vectorize 拋例外時批次狀態不還原（無 try/catch）【錯誤-推定】。
158. Working 取消按鈕停用後 startWork 重新啟用（298）vs 原版 Cancelling 後還原 Cancel+啟用（gui-missing-pages §1）【一致】。
159. 我方進度/完成訊息無 job id，舊執行緒訊息可能套用到新工作（3119–3137 不驗證）vs 原版同步呼叫無此競態【錯誤-推定】pending+取消交錯時可能誤套，建議加序號。
160. CLI vectorize 後不查 cancelled/空結果直接寫檔（main_cli.cpp:57–71）vs 原版無 CLI【一致】自家工具；但空圖會寫出空 SVG 且回傳 0，屬自家錯誤處理缺口。

## 統計

- 總項數：160（A22 + B28 + C30 + D26 + E30 + F24）。
- 【一致】29 項；【錯誤-絕對】57 項；【錯誤-推定】35 項；【查不到】39 項。
  （以每項首個判定標記計；135、157 兩項另有次要判定。）
- 錯誤合計 92 項，其中絕對證據可直接修 57 項。

## 優先修正建議（依影響排序）

1. **取消粒度**（D82–D84、C72）：segment/smooth/fit/palette 迴圈內加比例
   progress+取消檢查，progress 去重（C53）；這是 Working 體驗最大落差。
2. **縮圖整數因子**（E109–E110）：computeNewSize k=ceil(sqrt(px/cap))，
   批次輸出尺寸目前與原版差近一倍像素。
3. **預乘 alpha 載入**（E116）+ transparencyMode 三值（E118）：
   keep-transparent 模式結果正確性。
4. **進度語意**（C51–C66）：fraction+去重、階段文字對齊原版字串、
   雙條分工（task/batch）、取消按鈕文字 Cancelling。
5. **錯誤通道**（B47–B48、F140、F151）：Result 加 status（0/1/2 對應
   成功/錯誤/取消），空圖/空 palette 不再當成功。
6. **token 快取**（B23–B34）：先挖 token 欄位（B36）再實作 needsTo*，
   否則每次全跑；needsToVectorize 先行（B27）。
7. **palette downsample**（E124）與多組 palette（A8、B25、B42）。
8. **執行緒收尾**（F137–F138、D99、F159）：try/catch、job 序號、
   WM_DESTROY 後訊息防護。
9. 待挖證據：PROGRESS_* 表值（C64）、task2/8 語意（A3）、
   capImageSize 參數語意（E111）、token 欄位（B36）、
   Resize Policy 對應（E114）、batch Auto-detect 語意（E127、F145）。
