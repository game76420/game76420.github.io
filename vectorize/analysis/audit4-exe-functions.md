# 第四輪審計：EXE 函式清單域

方法：原版 exe 未執行。`.pdata` 函式邊界 2,145 個、import 約 1,230 符號
（engine_project.dll 僅 60 個 VmController/VmVectorizationSettings/
ExporterSettings/ToolActionRecord）、字串 38,740 條、Qt 字串式
signal/slot 452 處/382 種/613 lea xref/349 connect 群、IAT call site
與常數參數反組譯，對照 `src/main_win32.cpp`。只萃取功能規格，
原創實作、自製圖示，不複製原廠程式碼/資產。

## 統計（597 項）

| 域 | 項數 | 一致 | 錯誤(絕對證據) | 缺口 | 無證據 |
|---|---|---|---|---|---|
| 事件處理 | 132 | 47 | 31 | 48 | 6 |
| 訊號連接 | 175 | —（含一致/部分） | 多項 | 多項 | 少數 |
| 對話框流程 | 110 | — | 多項 | 多項 | 少數 |
| 設定讀寫+錯誤處理 | 180 | — | 多項 | 多項 | 少數 |
| 合計 | 597 | | | | |

新證據更正舊筆記：MainView `setAcceptDrops(false)`、主視窗接受拖放；
滾輪函式 0x1400620a0（舊筆記與 paintEvent 標籤互換）；MainView 無
mouseMove 覆寫（ScrollHandDrag）；ScrollBarPolicy wizard H=1/V=2、
MainView 2/2、調色盤清單 1/1、批次清單 2/2（AsNeeded=0/AlwaysOff=1/
AlwaysOn=2）。原版僅字串式 connect、無 PMF connectImpl、無 blockSignals
實呼叫、disconnect 僅剪貼簿一處；QTimer singleShot 0ms refreshLayout/
500ms resizeSideBar/60ms showStartDialogs；QuickSave 提示 5000ms 一致。

## 本輪已修正（絕對證據）

事件：CS_DBLCLKS（雙擊原永不觸發）、有號座標 GET_X/Y_LPARAM、
WM_CAPTURECHANGED/CANCELMODE 清拖曳/塗抹、Shift 暫時 Pan、背景 Erase
toggle 還原、F1/PgUp/PgDn/Backspace/Enter/瀏覽器前後鍵、滾輪
slider+=delta/12 對數步進+游標錨點、拖出拖曳門檻+雙擊、圖層
Bitmap/Vector/Segments 按住暫顯放開回 base（鍵盤 Space 仍永久切換）、
WM_SETCURSOR 手形/十字、進度標題百分比、第二進度條不再與第一條同值、
剪貼簿 WM_CLIPBOARDUPDATE 啟停貼上鈕、批次清單選取啟停移除鈕、
調色盤清單單擊只選取（雙擊套用前進）、離開調色盤頁清選取、
Undo/Redo 按鈕依堆疊啟停、批次頁多檔拖入、處理中/批次中阻擋拖放。

訊號/流程：死按鈕 id251/252 改接 291/292、儲存鈕/Ctrl-S/完成鈕依所選
格式（原恆 SVG）、格式下拉 CBN_SELCHANGE 同步格式鈕/檔名/持久化、
起始頁按鈕 Reset 行為（重設模式/圖層/縮放/壓平/顏色模式，不清 MRU）。

對話框：開啟篩選器改原版分組（All/BMP/GIF/JPG/PNG/TIF，含
pgm/pbm/xpm/jng；原版 .pgm 漏星號為 bug 已修並標明）、副檔名無法辨識
與解碼失敗分開訊息且含路徑、批次執行中阻擋開啟/貼上/存檔/快速存檔/
拖出/PNG/拖放、來源覆寫以 GetFullPathName 正規化比對且在覆寫確認前、
存檔失敗含路徑、匯出目錄/格式成功後才持久化、另存初始目錄用持久化
匯出目錄、Quick Save 空檔名/非法字元/不存在目錄建立詢問/空資料夾
拒絕/既有檔案覆寫確認、拖出暫存失敗訊息、PNG 來源覆寫檢查、
資料夾選擇器初始目錄+結果檢查、空清單改停用選單項「清單中沒有項目」、
批次重複/不支援/目錄排除+「無法加入檔案」、批次覆寫開始前預掃
Overwrite/Skip/Cancel+全衝突 Skip 訊息、批次資料夾掃描含全部圖片副檔名、
Reset Everything 文案含「不會重設啟用資訊」且清圖片/結果/批次/匯出設定。

設定/錯誤：登錄讀取型別/長度驗證+動態配置（原固定 8192/4096 截斷）、
getText 動態、已儲存設定名單逐行去重（原 substring 誤判「預設1⊂預設10」）、
選單索引上界、loadAdvSettings 失敗不切頁、RecentBasic 載入夾制範圍、
視窗預設 890x685@(100,10)、auto_palette/segment/contour 預設 true 且
持久化、skip 鍵改 skip_trouble_shooting（相容讀舊 SkipReview）、
WriterOptions 預設 cake_stack_mode=2、dxf_mode=2（持久化預設證據，
與官方樣本呈現 cake=1 不同）、工作執行緒 bad_alloc 捕捉保留舊結果、
更新鈕文案改誠實說明獨立實作不連原廠伺服器。

## 刻意偏離（不冒充原廠）

登錄根維持 `HKCU\Software\VectorizeApp`（不共用/覆寫原廠設定）；
不實作授權/EULA/啟用/Trial、原廠更新端點、原廠 Producer/Creator 字串；
介面僅繁體中文（語言切換/五語系/重啟提示未做）；Esc 行為無原版證據，
維持取消工作/關說明並標明自創。

## 剩餘缺口（無絕對證據或架構級，未擬合）

大圖縮小建議對話框、剪貼簿預覽圖/過大佔位、命令列載入切頁證據、
長路徑 MAX_PATH 對話框緩衝、Save As 預設檔名 `_vectorized` 組成未坐實
（未照鄰近字串猜）、批次詳細 log 行格式、已儲存設定命名/改名/刪除/
play 與 fast-forward 分流、進階 Auto-Update 三階段分離、匯出
cake/stroking/dxf 選項 GUI 控件、Slider 數值編輯與 +/-/++/--、
檔名/路徑補全、批次縮圖、疑難排解頁、B/V 鍵放開回 base（accelerator
僅 keydown）、Tab 焦點鏈/NoFocus、面板/預覽捲軸 UI、tooltip、
dragEnter 驗證階段、視窗多螢幕夾制、局部重繪、DPI per-monitor、
批次改背景執行緒（現 UI 執行緒+訊息泵，已加進入阻擋降低重入風險）、
AutoRepeat 長按、animateClick 動畫。

## 驗證

zig 交叉編譯成功，PE32+ GUI x86-64，exe 2,225,664 bytes（strip）。
CLI 四樣本節點 233/485/364/245（官方 128/381/253/280；本輪數字受
並行核心審計修正影響，非本域改動）；writer 檢查 FAILURES 0。
Windows 實機未驗證：圖層按住、拖出門檻、剪貼簿啟停、批次預掃、
Quick Save 驗證流程、滾輪錨點手感。
