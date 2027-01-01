# 第十七輪全方位審計（GUI 優先，2000+ 項）詳細修改報告

日期：2027-01-01。原版 exe/dll 未執行；反組譯/strings/stylesheet/objdump caller
＋偽C 證據，對照 src/main_win32.cpp、src/engine.cpp/h。
子報告：audit17-partA-pages.md、audit17-partB-behavior.md、audit17-partC-core.md
（逐項表、證據、原狀、修正、檔案位置在子報告）。

## 統計（3413 項，GUI 2361＋核心 1052）

| 子域 | 比對 | OK/一致 | 部分/推定 | 缺口/證據不足 | 無證據 |
|---|---:|---:|---:|---:|---:|
| A GUI 頁面/表單按鈕/stylesheet | 725 | 633 | 91 | 1 | 0 |
| B GUI 行為/精靈流程 | 1636 | 1365 | 243 | 27 | 1 |
| C 核心 | 1052 | 852 | 70（推定偏離） | 130（證據不足） | 0 |
| **合計** | **3413** | **2850** | **404** | **158** | **1** |

**一致性百分比：OK/一致 2850/3413 ≈ 83.5%；GUI 部分（A+B 334 項）算半分 ≈ 88.4%。**
（A 87.3%、B 83.4%（半分 90.9%）、C 81.0%）

## A 修正 8 組（src/main_win32.cpp，audit17A 標記）
1. 導覽浮動框透明：objdump caller 坐實 transparent 兩 caller 為方向鍵組/
   recenter+fitzoom 組，180 caller 為 zoom/圖層/undo；原導覽框填 180＋邊框改不繪。
2. menu_tool/more_options 無 :focus 規則：移除通用 foc 綠框/pressed+focus 反轉。
3. Browse 內容右距：padding-right8＋border1，右-4→右-9。
4. MRU/combo 文字 DT_NOPREFIX，路徑 & 不消失。
5. 按鈕 border pen 路徑內縮 borderW/2，補回被裁半寬。
6. zoom groove 總寬 5、handle 21×16 恆定（Qt content 尺寸）。
7. hex/匯出尺寸字高 +16→-16。
8. prompt 鈕寬 84→88（min-width80 content＋邊框）。

## B 修正 12 組（src/main_win32.cpp，audit17B 標記 24 處）
1. Open/SaveAs/Bitmap 長路徑 32768 緩衝＋FNERR_BUFFERTOOSMALL 訊息。
2. 批次目錄不存在詢問逐層建立（mkpath 證據）；目錄為檔案警告中止。
3. 批次空 stem/保留名跳過＋紀錄。
4. Bitmap 透明洞 JPG/BMP/TIF 警告；寫失敗刪殘檔。
5. Working/批次 WM_HSCROLL 守衛。
6. 鉛筆快速拖曳線性插值連續筆觸。
7. 調色盤新增色後 Revert label 越界映射最近 orig 色。
8. 檔名欄子目錄/路徑導覽。
9. 批次紀錄 EM_SETLIMITTEXT 解除上限。
10. 視窗還原高度夾 600。
11. Restore Defaults 清殘留。
12. prompt 夾工作區、CommandLineToArgvW、Drag 暫存名含 PID。
另複核 Ctrl-Z/Y：原版僅 Z/Y，改判 OK 未改程式。

## C 核心修正：Small 根因結案
根因不在平滑 wiggle，在自創 ≥4px 抽稀阻斷合併級聯：小環 span2 合併
SSE=0.41 > stat_thresh 0.2，貪婪合併永遠啟動不了。原版證據：
enumerateBoundaryNodes 每邊界頂點一 node；removeRedundantNodes AA 僅刪圖框
共線、pattern 僅非 AA；initializeFragments 逐節點；ce_step=1。AA 無抽稀。
修正：AA 擬合移除抽稀改 dense 逐節點 fragment（非 AA 保留抽稀明示近似）。

Samples 節點 detail1（官方引用 128/381/253/280）：
Small 221→**133**（差距 93→5）、Blending 353→397（變差如實記錄，
dense SSE 累積大環 wiggle）、Transparency 330→320、Without 245。
顏色 2/6/4/2、路徑 8/13/6/8 不變。ASAN/UBSAN 通過。
實驗未採用（擬合/證據未坐實）：次像素初始偏移、GM outer-only/pair、
抽稀 1/1.5px，量化在子報告。

## 未修正（原因逐項在子報告）
Toggle/mode/control_flow 高耦合、Export Bitmap 獨立頁進入、Units 步進鈕、
DPI 內容縮放、捲軸、background-image 不用原廠圖、Flatten 偵測算法、
completer 清單、GM 雙側投放/pair、initializeNodePosition＋隨機擾動、
puncture type3、removeRedundant pattern/圖框共線、prior 解析梯度、
CG learned 塌陷。Update/語言/授權不做。未 Windows 實機驗證。
