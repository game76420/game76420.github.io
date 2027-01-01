# GUI 功能缺口全面盤點（原版證據 vs main_win32.cpp 現況）

更新日期：2027-01-01
基準：gui-24pages-audit（22 頁）、gui-missing-pages、gui-pages-basic/advanced、
gui-left-preview、writer-evidence / writer-part-palette-gui 證據
＋目前 src/main_win32.cpp（2613 行，上一版 1868 行）。
上一版後已實作並經本輪逐項核對程式碼確認：分割編輯工具、Transparency
flatten、快捷鍵、Color Mode 三選擇項頁、Bitmap PNG 匯出、Working 非同步
進度＋取消、PDF/AI/DXF 匯出、色票尺寸更正（Custom 24×24 pitch26、
List 18×18 pitch20 高311）＋Add/Delete/Select＋滴管。

狀態定義：完成＝主要流程與控件皆接通，僅剩外觀/文案小差；
部分＝已實作但缺控件、合併頁面或簡化實作；stub＝按鈕在、無作用；
未做＝無頁面/無入口；不做＝授權相關，依指示不做。
證據標記：已有證據未實作＝analysis/ 已有規格、只差實作；
可挖證據＝exe/DLL/內嵌資源中應有線索、尚未萃取；
無絕對證據＝伺服器端或執行期行為，靜態分析拿不到確定規格。

## 22 頁
| # | 頁 | 狀態 | 現況／剩餘缺口 | 證據標記 |
|---|---|---|---|---|
| 1 | Load Image | 部分 | 匯入/貼上/批次/Recent 圖片・資料夾/More Options 皆接通；剪貼簿預覽（98×29 或寬132，歸屬未定）未做、Update stub、Recent 資料夾未切對話框初始目錄、Recent 清除清單未做 | 已有證據未實作（預覽尺寸歸屬可挖證據） |
| 2 | Batch Processing | 部分 | 與 Settings/Summary 合併為單一捲動頁；加入檔案（多選）/加入資料夾/清單（高180）完成；Clear all/Remove selected 按鈕不存在、縮圖未做、Recent Folders/Images 未入此頁 | 已有證據未實作 |
| 3 | Batch Settings | 部分 | 六下拉＋匯出資料夾/格式（五格式）＋Log 完成，類型/品質/顏色數/透明度已接引擎；Resize Policy 與 Color Mode 兩下拉未被 runBatch 讀取（選了沒作用）、Saved Advanced Settings 僅標籤、Num Colors 值列為自訂（16/32/自動） | 已有證據未實作（Resize 縮放語意可挖證據） |
| 4 | Batch Summary | 部分 | Log 有且逐檔記錄成功/跳過；獨立 Summary 頁未分、Show Export Folder 選擇項未做、批次同步執行（PeekMessage 泵）無進度頁/取消 | 已有證據未實作 |
| 5 | Wizard Mode | 部分 | 全自動/基本/進階三模式＋Saved Advanced Settings 清單接通；Recent Basic Settings stub（彈「尚未實作」） | 已有證據未實作 |
| 6 | Image Type | 部分 | 三選＋Recommended 藍調完成；多一顆原版沒有的「自動判斷」、Recommended 固定標 AA 而非依分類器結果 | 已有證據未實作 |
| 7 | Transparency | 部分 | 三選頁＋flatten 已接引擎（flattenAlpha，含自訂顏色 ChooseColor、批次壓平白色）；hover 預覽未做、扁平色票應為 28×26×8 quick-color 格（現用系統選色框代替）、說明長文未照原版 | 已有證據未實作 |
| 8 | Output Detail | 部分 | Low/Medium/High 接通；與下兩頁共用同一步驟 UI，標題/說明未依類型（photo fidelity/complexity）切換 | 已有證據未實作 |
| 9 | Input Quality aa | 部分 | 同上；artifacts/degraded/sharp 說明未區分 | 已有證據未實作 |
| 10 | Input Quality logo | 部分 | 同上；標題/說明未獨立 | 已有證據未實作 |
| 11 | Color Mode | 完成 | 基本流程三選擇項頁已獨立（Two=固定2色、Custom=進調色盤頁、Unlimited=自動色數），流程 類型→（有透明）透明度→顏色模式→細節 已串接；僅圖示自繪、無 Recommended 標示 | — |
| 12 | Palette Selection fixed | 部分 | Custom 色票格點選/再點取消/hover・選中框、Add（白色、24停用）/Delete（≤2停用、標籤重映射）/Select（ChooseColor）、滴管 hover 即時取色＋Ctrl running average（夾24）、Palette List 單擊套用/雙擊前進/覆寫確認/Add Additional/捲到底 皆接通；但建議清單為簡化版（現調色盤前 k 色組成 2–13 色，非引擎 findPalettes 多組）、Add Additional 為循環複製色非重算、推薦單/雙箭頭未做、>24 色截斷 | 已有證據未實作（findPalettes 參數/箭頭 score 門檻可挖證據） |
| 13 | Palette Selection adv | 部分 | 進階群 3–5（Color Mode radio、Compare/Revert、Generation 顏色數/敏感度/AA引擎/Auto-Update）接引擎；獨立頁未分、群1/2 僅文字標籤（色票須去調色盤頁編輯）、Compare 按住顯示原圖而非「round 到最近 palette 色」的 palette image、Generation 的 AA 引擎勾選（g_advAAEng1）未被 readSettings 讀取 | 已有證據未實作 |
| 14 | Image Segmentation | 部分 | 進階群 6–10（Complexity/Min Pixels/AA Rejection/Clustering/Auto-Update）接引擎；獨立頁未分、說明標籤簡化、Min Pixels 為滑桿非數值列 | 已有證據未實作 |
| 15 | Edit Segmentation | 完成 | Undo/Redo（堆疊上限50）/Revert/Pan/Zap/Fill/Pencil/Color 全部實際作用於 editLabels 並重建向量；僅工具列在 sidebar 非浮動、鉛筆半徑固定 2px、edit_instructions 圖文未做 | 鉛筆筆刷規格可挖證據 |
| 16 | Remove Background | 部分 | 自動移除（backgroundCandidate）完成；手動工具列 Undo/Redo/Revert/Pan/Erase 五顆按鈕（id 241–245）無 handler 為 stub、且自動移除勾選與 Review 共用 IDC_RMBG 讀的是 Review 那顆的狀態 | 已有證據未實作 |
| 17 | Path Smoothing | 部分 | 進階群 13–17（Smoothness/Sharp Corners/AA Engine/Number of Nodes/Auto-Update）接引擎；獨立頁未分 | 已有證據未實作 |
| 18 | Export single | 部分 | Save As/Quick Save（5秒提示）/Drag Result（OLE CF_HDROP）/五格式 SVG・EPS・PDF・AI・DXF/Bitmap 尺寸欄皆接通；檔名 QCompleter 與 ensureFilenameValid 未做、拖出固定 SVG 暫存檔不跟隨所選格式、匯出資料夾/格式不持久化 | 已有證據未實作 |
| 19 | Export adv | 部分 | 與 single 共用同一頁；classic_/adv_ 兩套註冊實例差異未分 | 已有證據未實作（版面差異可挖證據） |
| 20 | Review | 部分 | Done/Detail 三鈕/Unlimited/Custom/Remove Background/Edit Result 接通；Hand-pick stub、Current Palette 色票區未繪（色票僅步驟2/進階繪製）、Skip 勾選無 handler 不持久化、群組框/分隔線簡化 | 已有證據未實作（Hand-pick 流程可挖證據） |
| 21 | Export Bitmap | 部分 | PNG 實際匯出已接（GDI+ 依尺寸欄渲染路徑）；與 Export 頁合併未獨立、寬高預設固定 400×400 未同步原圖尺寸/長寬比、「原始尺寸 100 px」標籤寫死、Scale/Original Size/Browse・Save/Formats 選單未做 | 已有證據未實作 |
| 22 | Working | 部分 | 非同步執行緒＋雙進度條＋階段文字（palette/segmentation/boundary/assemble/done）＋取消（cancelFlag）已接；兩條進度條顯示同一百分比（原版 task/batch 雙通知未分）、批次不走 Working 頁、取消僅在階段邊界檢查（長階段內不即時）、齒輪為靜態文字無動畫 | 已有證據未實作（雙條語意可挖證據） |

統計：22 頁完成 2（Color Mode、Edit Segmentation）、部分 20、
stub 0、未做 0。上一版為完成 0、部分 21、stub 1、未做 0；
Edit Segmentation 由 stub 升完成，Color Mode 由部分升完成，
其餘頁面缺口多已縮小但仍屬部分（合併頁/簡化實作/stub 子項）。

## 進階 19 群
完成：19 群順序/控件、接引擎（顏色數/模式/敏感度/複雜度/最小像素/
AA拒絕/分群/平滑/尖角/AA引擎/節點數）、Auto-Update 三勾選、
Compare（按住切換）、Revert、Save Settings（登錄存讀 7 值）。
部分：群1 Suggested/群2 Custom 僅文字標籤無就地色票、群11/12
分割編輯/背景移除僅說明文字（工具在附加頁）、群18 Improve Result
跳匯出頁而非疑難排解頁、群19 Skip 勾選無作用、設定命名固定
「預設1」無命名 UI、Compare 顯示原圖非 palette image、
Generation AA 引擎勾選未接。證據標記：已有證據未實作
（疑難排解頁內容可挖證據）。

## 其他功能
| 類 | 狀態 | 缺口 | 證據標記 |
|---|---|---|---|
| 分割編輯工具 | 完成 | 全部工具＋undo/redo 堆疊接通；鉛筆半徑固定、浮動工具列未做 | 可挖證據（筆刷） |
| 背景移除 | 部分 | 自動完成；手動 Erase/Undo/Redo/Revert/Pan stub | 已有證據未實作 |
| 批次 | 部分 | Resize/Color Mode 下拉未讀、Clear/Remove 按鈕缺、Summary 未分頁、縮圖缺、同步無取消、Saved Settings 僅標籤 | 已有證據未實作 |
| 匯出格式 | 完成 | SVG/EPS/PDF/AI/DXF 五格式＋PNG 皆可匯出（writer 規格依 writer-evidence）；GUI 預設 cake/dxf_mode 查不到、現以樣本對齊值（cake=1、dxf 攤平） | 無絕對證據（GUI 預設值） |
| 快捷鍵 | 部分 | Ctrl-O/Ctrl-S/B/V/Esc accelerator 已接（編輯框輸入時不攔截）；其餘原版快捷鍵未盤點 | 可挖證據 |
| 選單 | 部分 | More Options 三項（About/Restore/Language）完成；語言僅提示 | 已有證據未實作 |
| 設定持久化 | 部分 | Recent 圖片/資料夾、進階設定登錄存讀完成；視窗尺寸/最大化、Skip Review、匯出資料夾/格式、批次設定未持久化 | 可挖證據（原版註冊表鍵） |
| 更新檢查 | stub | Update 按鈕彈「尚未實作」，未接網路 | 無絕對證據（伺服器端點/回應格式） |
| 語言 | 部分 | 僅繁中；原版多語系（flag 圖示語言對話框）未做 | 可挖證據（translations/字串表） |
| 授權 | 不做 | Trial/Activate/Buy/Activate to Enable Saving 依指示不做 | — |
| 拖放 | 完成 | 拖入圖片、Drag Result 拖出 SVG（OLE，需實機驗證）；拖出不跟隨格式 | 已有證據未實作（格式跟隨） |
| 剪貼簿 | 部分 | 貼上完成；預覽縮圖、複製結果到剪貼簿未做 | 已有證據未實作 |
| Recent | 部分 | 圖片/資料夾/已儲存進階設定完成；Recent Basic Settings stub、清除清單未做、資料夾未切初始目錄 | 已有證據未實作 |
| Help | 部分 | 面板（寬357）/四鈕/開關完成；僅關閉鈕有作用，Back/Next/Contents 歷史未接、內文自寫目錄、逐頁 help（20 頁 wp_*.html）未分 | 可挖證據（內嵌 HTML 結構已證實，內容不複製） |
| 狀態列 | 部分 | 尺寸/zoom%/版本完成；原版網址連結、游標座標/顏色未做 | 可挖證據 |
| 浮動工具 | 部分 | 方向鍵/recenter/fitzoom/zoom 滑桿/Bitmap・Vector 圖層完成；Segments 圖層 stub、Paths 勾選無 handler、Bitmap/Vector 為互斥檢視非獨立可見性、fit 按鈕與檢視三鈕被隱藏 | 已有證據未實作 |
| 捲動 | 部分 | 面板滾輪捲動（進階/批次/匯出頁）＋調色盤清單滾輪完成；無捲軸控件、鍵盤捲動未做、捲動上限寫死 1600 | 已有證據未實作 |
| 進度/取消 | 部分 | Working 非同步＋取消完成（單圖）；雙條同值、批次未整合、取消粒度僅階段邊界 | 已有證據未實作 |

## 剩餘缺口重要性排序（前 18）
1. 背景手動擦除（Erase/Undo/Redo/Revert/Pan 五顆 stub 按鈕）— 已有證據未實作
2. 批次補完：Clear all/Remove selected、Resize Policy＋Color Mode 下拉接引擎、非同步進度＋取消、Summary 分頁＋Show Export Folder、縮圖、Saved Settings 清單 — 已有證據未實作（Resize 語意可挖證據）
3. 建議調色盤改真 findPalettes 多組＋推薦箭頭＋Add Additional 重算（現簡化版）— 已有證據未實作（參數/score 門檻可挖證據）
4. Review 補完：Hand-pick 流程、Current Palette 色票區、Skip 持久化；進階 Improve Result 改跳疑難排解頁 — 已有證據未實作（Hand-pick/疑難排解內容可挖證據）
5. Segments/Paths 圖層實際顯示（現 stub/無 handler）— 已有證據未實作
6. Help 逐頁內容＋Back/Next/Contents 歷史導覽 — 可挖證據
7. Recent Basic Settings＋清除 MRU 清單＋Recent 資料夾切初始目錄 — 已有證據未實作
8. Transparency hover 預覽＋28×26 quick-color 色票格（取代系統選色框）— 已有證據未實作
9. Quality 三頁（photo/logo_aa/logo）標題/說明依類型切換；Image Type 移除多餘「自動判斷」、Recommended 依分類器 — 已有證據未實作
10. 進階群1/2 就地色票、Compare 改 palette image、設定命名 UI、Generation AA 勾選接線 — 已有證據未實作
11. Export adv/single 分頁、檔名 completer/驗證、拖出跟隨格式、匯出設定持久化；Bitmap Scale/Original Size/長寬比同步 — 已有證據未實作
12. Working 雙進度條語意分開（task/batch）、批次進度整合、取消粒度細化、齒輪動畫 — 已有證據未實作（雙條語意可挖證據）
13. 剪貼簿預覽縮圖＋複製結果到剪貼簿 — 已有證據未實作
14. 更新檢查接網路 — 無絕對證據（伺服器端）
15. 多語言切換 — 可挖證據
16. 視窗幾何/Skip/匯出/批次設定持久化 — 可挖證據
17. 捲軸控件＋鍵盤捲動（現僅滾輪） — 已有證據未實作
18. 狀態列網址連結/游標座標・顏色、快捷鍵全盤點、鉛筆筆刷規格 — 可挖證據

證據狀態分類（前 18 項）：已有證據未實作 13 項（#1、2、3、4、5、
7、8、9、10、11、12、13、17，其中 #2、3、4、12 含可挖證據子項）、
可挖證據為主 4 項（#6、15、16、18）、無絕對證據 1 項
（#14 更新檢查伺服器端）。合計 18 項。
