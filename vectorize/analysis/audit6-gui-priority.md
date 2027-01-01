# 第六輪全方位審計（GUI 優先，1000+ 項）

日期：2027-01-01。原版 exe/DLL 未執行；strings/objdump/stylesheet/IAT 立即數
+ 偽C + 既有證據，對照 src/main_win32.cpp、src/engine.cpp/h。
子報告：audit6-partA-pages.md、audit6-partB-behavior.md、audit6-partC-core.md。

## 統計

| 子域 | 比對 | 一致/OK | 錯誤 | 缺口/部分 | 無證據/其他 |
|---|---:|---:|---:|---:|---:|
| A 頁面控件（存在/順序/文字/尺寸/顏色/狀態） | 370 | 121 | 187 | 36 | 26 |
| B 事件/流程/快捷鍵/選單/對話框/持久化 | 449 | 209 | 33 | 198 | 9 |
| C 核心代碼抽查 | 428 | 344 | 17（含純bug16） | 66 | 1 |
| **合計** | **1247** | **674** | **237** | **300** | **36** |

GUI 合計 819 項（≥700），核心 428 項（≥300）。

## 本輪已修正（絕對證據）

GUI（src/main_win32.cpp）：
1. **進階 Smoothness 滑桿死控件**：指派原被 `//` 註解吞掉，指標恆 nullptr；已移出註解，滑桿 1-12 初始6 真正存在。
2. **Color Clustering 開關無作用**：readSettings 未讀 g_advCluster；已接 `Settings.clusterColors`（adv_cluster_colors/setAdvClusterColors 證據，消費者 clusterSegColors 推定標明）。
3. **Working/批次期間可導覽**：WM_COMMAND 入口擋 Back/Next/Start/模式/顏色模式/Done/Edit/Custom/Handpick，保留取消/說明/批次取消。
4. **調色盤 Next/Back 回錯頁**：記錄來源（顏色模式/檢視），Back 回來源、Next 前進細節/回檢視，不再迴圈回 Image Type。
5. **Image Type Back** 改回精靈模式頁（原回 step0 開圖步）。
6. **Batch Back/Next**：Back 回載入頁，Next 留批次頁（設定/摘要同頁段），不再去 step0。
7. **Review Colors 同步** g_colorMode（Unlimited=2、Custom=1）。
8. **Recenter** 設 zoom=100%+pan=0（setScaleToOne 證據，原只 pan=0）；滑桿同步 pos101。
9. **Esc 取消批次**（原只取消向量化/關 Help）。
10. **Alt 快捷鍵**補 Alt-B/Alt-N/Alt-R/Alt-Left/Alt-Right（help 證據）。
11. **標題框逐頁頁名**（圖片類型/輸入品質/輸出細節程度/檢視結果，原主流程一律程式名）；「請選擇最佳選項：」擴至類型/細節/透明/顏色模式選擇頁。
12. **WizardButton 狀態繪製**：pressed+checked 橘、hover 漸層 255→190、disabled 灰化（stylesheet 證據；checked=selected 綠調維持，checked/selected 分離仍為已知差異）。

核心（src/engine.h/cpp）：
13. clusterColors 欄位閘門 clusterSegColors 三處呼叫。
14. sanitize 補 CG restart≥1（除零）、minIter/knockOut≥0、paletteMode/flattenMode 值域夾制。
15. findPalettes 入口 validImage 驗證（原空/短 pixels 進 median/edge）。

## 專章：表單按鈕逐頁逐顆行為檢查

範圍：sidebar 各頁表單按鈕（浮動工具次要，僅列末行）。
檢查面向：點擊動作、選取狀態、停用條件、跳頁結果、雙擊/按住/hover、快捷鍵。

| 頁 | 按鈕 | 點擊/跳頁 | 選取/停用 | 判定 |
|---|---|---|---|---|
| 載入 | 從資料夾匯入 | 開檔→精靈模式 | Recommended 藍調硬編碼 | 部分 |
| 載入 | 從剪貼簿貼上 | 貼圖→精靈模式；未分類/未同步尺寸 | 剪貼簿空停用已接；預覽缺 | 部分 |
| 載入 | 批次處理 | →批次頁 | — | OK |
| 載入 | 最近資料夾/圖片 | 選單載入/清單清除 | 空清單提示 | OK |
| 載入 | 更新/更多選項 | 更新 stub；選單三項 | — | 部分 |
| 精靈模式 | 全自動/基本/進階 | 選模式，Next 進流程；全自動跳檢視 | checked 綠、Basic 藍調硬編碼 | 部分 |
| 精靈模式 | 最近基本/已儲存進階 | 選單載入 | — | OK |
| 圖片類型 | 相片/有混合/無混合 | 手動 BM_SETCHECK+applyPreset | Recommended 依分類器；Back 本輪修正 | OK |
| 透明度 | 保持/壓白/自訂 | hover 預覽、點擊套用 flatten | checked 同步；quick 色票 28×26 八色 | OK |
| 透明度 | 滴管/選擇顏色 | 取色/ChooseColor | 滴管 toggle | OK |
| 顏色模式 | 兩色/自訂/無限 | 兩色固定2、自訂→調色盤、無限 flexible | checked 同步 | OK |
| 細節/品質 | 高/中/低 | BM_SETCHECK+applyPreset | Medium 藍調硬編碼 | 部分 |
| 調色盤 | 色票格 | 單擊選/再點取消、hover 框 | 24×24 pitch26 | OK |
| 調色盤 | Add/Delete/Select | 白色新增/刪除重映射/ChooseColor | Add 24停用、Delete ≤2停用 | OK |
| 調色盤 | 建議清單 | 單擊套用、雙擊前進、Add Additional | 18×18 pitch20 高311 | OK |
| 調色盤 | Back/Next | 本輪修正回來源/前進細節 | — | 已修正 |
| 檢視 | 檢視完成 | →匯出頁 | — | OK |
| 檢視 | 細節高/中/低、無限/自訂顏色 | 本輪同步 g_colorMode | Current Palette 缺 | 部分 |
| 檢視 | 移除背景勾選/編輯結果/手動挑選 | 同步勾選/→分割編輯/→進階 | — | OK |
| 檢視 | Skip 勾選 | 持久化、跳匯出 | — | OK |
| 進階群1-5 | 建議/自訂調色盤、顏色模式 radio、Compare/Revert、產生滑桿 | Compare 按住原圖放開回向量；Revert 全域重置（應只還原調色盤）；群1/2 無就地入口 | radio 互斥 | 部分 |
| 進階群6-10 | 複雜度/最小像素滑桿、AA拒絕 radio、顏色分群勾選、自動更新 | 分群本輪接引擎；滑桿 1-12/0-100 | Auto-Update 250ms 推定 | 已修正/部分 |
| 進階群11-12 | 開啟背景移除 | →背景頁 | 說明文字簡化 | OK |
| 進階群13-17 | 平滑滑桿（本輪修死控件）、尖角/AA引擎勾選、節點滑桿、自動更新 | 接引擎 | — | 已修正 |
| 進階群18-19 | 改善結果/儲存設定/Skip | 改善跳匯出（應疑難排解）；存固定名預設1 | 命名/rename/delete 缺 | 部分 |
| 批次 | 加入檔案/資料夾、清除/移除、開始/取消 | 多選/掃描/清單/逐張執行/取消；Esc 本輪可取消 | 移除依選取停用；取消依執行停用 | 已修正/部分 |
| 批次 | 六下拉/匯出資料夾/格式 | 接引擎；Resize 對應推定 | 批次中本輪擋導覽 | 部分 |
| 分割編輯 | Undo/Redo/Revert/Pan/Zap/Fill/Pencil/Color | 全部實際作用；Z/Y/T/A/D/F/X/C | Undo/Redo enable 未同步 | 部分 |
| 背景移除 | Undo/Redo/Revert/Pan/Erase、自動勾選 | 逐 shape 標背景、匯出同步 | enable 未同步 | 部分 |
| 匯出 | Save As/格式五鈕/Quick Save/Drag/PNG | 選格式同步下拉/副檔名；Quick 5秒提示；Drag OLE、雙擊應開啟卻 quickSave | 處理中阻擋存檔 | 部分 |
| Working | 取消 | 取消保留舊結果、改字 Cancelling 停用 | 第二進度條永不更新；導覽本輪擋 | 部分 |
| 共通 | 起始頁/上一步/下一步、說明 | Alt-R/B/N 本輪補；Help 歷史導覽 | Working 隱藏導覽；Help 底層仍可操作 | 部分 |
| 浮動（次要） | 方向鍵/zoom/圖層 B/V/Paths | Recenter 本輪 100%；B/V 應按住暫時放開彈回（現永久切換） | Segments/Paths 已接 | 部分 |

死按鈕結論：表單死按鈕本輪修 Smoothness 滑桿（最嚴重）；其餘死控件為隱藏的檢視三鈕/符合/舊滑桿（不顯示、無入口，建議移除，未動以免影響版面索引）。

## 未修正（老實講）

- A 域 187 錯誤多為 Qt stylesheet 逐控件狀態 Win32 原生控件無法逐項套用、合併頁未拆（Batch 三頁、進階19群、Export 三頁）、工具列應浮動右中、Recent 應 ToggleGroupBox 清單、剪貼簿預覽缺。
- B 域缺口：B/V 按住彈回、18 mnemonic、Paste 分類、過大圖對話框、Help 底層停用、Saved Adv 四動作/命名、持久化 30+ 鍵、Improve 疑難排解頁、Working 第二條語意。
- C 域：cluster ref colorF、死段、regionCount 少計、孤兒洞、sanitize 其餘欄位等逐項見子報告。
- Recommended 硬編碼（Import/Basic/Medium 永遠藍調）無證據，保留標明。
- 未 Windows 實機驗證。

## 驗證

- zig 交叉編譯 exe 2.2MB 通過，pdb 已刪。
- CLI Samples：225 / 407 / 2087（Transparency flexible 已知模式差異，官方樣本 fixed 產生）/ 245 節點；官方 128/381/253/280。
