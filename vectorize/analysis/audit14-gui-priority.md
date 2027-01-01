# 第十四輪全方位審計（GUI優先，2000+項）詳細修改報告
日期 2027-01-01。原版 exe/dll 未執行；strings/objdump/stylesheet/偽C證據 vs src/main_win32.cpp、src/engine.cpp。子報告 audit14-partA-pages.md / partB-behavior.md / partC-core.md 逐項表。

## 統計（合計3107項）
| 域 | 比對 | OK/一致 | 部分/推定 | 缺口/證據不足 | 無證據 |
|---|---:|---:|---:|---:|---:|
| A GUI頁面/表單按鈕/stylesheet | 885 | 378 | 503 | 3 | 1 |
| B GUI行為/精靈流程 | 1042 | 880 | 137 | 24 | 1 |
| C 核心 | 1180 | 987 | 32 | 161 | 0 |
GUI合計1927，核心1180。

## A修正（絕對證據）
1. Trouble四項目版面：objdump坐實TroubleShootingItem ctor（VBox margins0/spacing3、標題粗體#000066、說明=tooltip、按鈕Grid間距5/2、addButton min70x32 icon20、checkable規則）+四項目9鈕順序。原6顆平鋪→四項目[掃描還是圖稿/細節/顏色/進階]高32，重用既有handler，checked同步。
2. Flatten Eye/Select寬：setFixedWidth(99)證據，130間距10→99x32間距3。
新坐實未改：Saved列三型別按鈕組/列高/IBeam游標、DirBrowse 26x26、Units步進18x20、CustomToolButton高公式（原因見子報告）。

## B修正10組
Drag暫存檔關閉刪除、Minimize on drag縮至標題列、Export Browse四路徑同步、NAV1 fit同步zoom滑桿、捲動守衛、WM_TIMER守衛、SaveAs空stem改result、大小寫icmp去重/改名專路、prompt modal WM_QUIT重post、換圖殘留清除。更正批次Start空清單判定。
未修正：Flatten Recommended算法未分離、oversize雙文案新證據但判準未分離、disclosure十鍵、QuickSave預設目錄、死控件盤點。

## C修正
1. junction端點共享可動變數（varCopies全副本寫回，measurement/GM/air/anti計入junction，wedge表已建）。
2. SegStat float統計（sum/q double→float，證據totalS/totalQ float）。
Samples節點detail1：203/393/342/249（audit13 203/365/342/249；官方128/381/253/280）。Blending上升歸因可動junction+float，證據優先不擬合。ASAN/UBSAN通過。
未完成：junction wedge prior triple暫緩啟用（anti環映射交互爆炸5869，根因anti dedup/identities，非wedge公式，程式碼已註明）；puncture逐側等價證明；removeRedundant/label alpha/pixelCost stale/抽稀保留。

## 未修正總覽
Flatten Recommended、Export Bitmap獨立頁進入、Update/語言、stylesheet部分、DPI完整、Saved列形態、DirBrowse標籤化、anti環映射。未Windows實機驗證。
