# 第十八輪全方位審計（GUI 優先，2000+ 項）詳細修改報告

日期：2027-01-01。原版 exe/DLL 未執行（僅 strings/objdump/stylesheet/偽 C 靜態分析）；
對照 `src/main_win32.cpp`、`src/engine.cpp/h`。原則：絕對證據才修正、不擬合、不自創、
不複製原版程式碼/圖示/長文字；證據與推定分開，查不到標明不硬做。
子報告逐項表：`audit18-partA-pages.md`、`audit18-partB-behavior.md`、`audit18-partC-core.md`。

## 統計

| 子域 | 比對 | OK/一致 | 部分/推定偏離 | 缺口/證據不足 | 無證據 |
|---|---:|---:|---:|---:|---:|
| A GUI 頁面/表單按鈕/stylesheet | 881 | 731 | 147 | 2 | 1 |
| B GUI 行為/精靈流程 | 1774 | 1509 | 237 | 27 | 1 |
| C 核心代碼 | 840 | 779 | 15 | 46 | 0 |
| **合計** | **3495** | **3019** | **399** | **75** | **2** |

GUI 合計 2655 項（≥1200），核心 840 項（≥800）。

**一致性百分比：OK/一致 3019/3495 ≈ 86.4%；部分/推定偏離算半分
(3019+399/2)/3495 ≈ 92.1%。** 分域：A 83.0%、B 85.1%（半分 91.7%）、C 92.7%。
註：B 域含 audit17 逐項複核 1636 項，百分比與前輪口徑不完全相同，不宜直接跨輪相減。

## 本輪修正（絕對證據）

### A GUI 頁面/表單按鈕（5 組，`src/main_win32.cpp` audit18A 標記）
1. menu_tool indicator：獨立「瀏覽」鈕與 MRU 列內 Browse 補 8×8 自繪三角
   （right 4、pressed +1+1）；列內文字左距 +10→4（pressed 5）、右距 9，
   face 不再吃 focus。證據：stylesheet `::menu-indicator` + DirBrowse
   Browse=menu_tool_button。
2. NoFocus tabstop：方向鍵 6 顆（FixedIconBtn focusPolicy=0）與調色盤
   Add/Delete/Select（QToolButton focusPolicy=0）移除 WS_TABSTOP。
3. 邊框 pen 內縮：audit17A 原則擴及 12 處 stylesheet 框（scroll_area、
   sidebar 左線、title_frame、toggle_groupbox、floating_toolbar×2、
   QStatusBar border-top、LabelLink icon、CustomGroupBox+title、
   QProgressBar、Drag QLabel），路徑內縮 0.5、總框不變。
4. zoom NM_CUSTOMDRAW 對齊：死路徑舊值改與 zoomProc/stylesheet 一致
   （y7 垂直漸層、handle 21×16 pen 內縮）。
5. prompt STATIC tabstop：mk 對 STATIC 不再加 WS_TABSTOP，
   與 makeControl/QLabel NoFocus 一致。

### B GUI 行為/精靈流程（10 組，audit18B 標記 25 處）
1. pickFolder 長路徑：IFileOpenDialog FOS_PICKFOLDERS 取完整路徑
   （Qt QFileDialog 無 MAX_PATH 限），失敗退舊 SHBrowse；補 shobjidl.h。
2. 對話框焦點還原：FocusGuard RAII ×8（Open/SaveAs/Bitmap/Batch 多選/
   PickFolder/兩處 ChooseColor/Prompt）。
3. 滾輪比例＋餘數累積：面板/調色盤清單依 angleDelta 比例、
   高解析 zoom delta<12 累積（slider += angleDelta/12）。
4. 批次紀錄滾輪路由 EM_LINESCROLL（120=3 行，QTextEdit 語意）。
5. Shift 暫切 Pan：調色盤/Flatten 滴管選取中 Shift 落入平移（help 證據）。
6. 批次 Mrs/export_directory 移至覆寫確認通過後寫入（取消不進最近目錄）。
7. Drag 暫存名 PID+序號唯一化（雙擊開啟中檔案不被覆寫）。
8. advDirty：僅進階工作完成 capture 快照/清 dirty；Reset 關圖清 advDirty。
9. Restore Defaults 刪除清單補 10 鍵（export_directory/export_format/
   skip/SkipReview/RecentBasicSettings/size_w/h/is_maximized/version/platform）。
10. Bitmap 匯出：覆寫確認移至來源檢查之後；8192 超限等比縮不變形。

audit17 部分項本輪修正轉 OK 共 25 項（B 域）。

### C 核心（0 組修正，結案 Blending 變差）
本輪無程式碼修正：候選修正全部經證據排除，不擬合調參。

**Blending 變差根因（量化結論：證據正確的必然結果，非實作錯誤）**
- dense 條件正確：`removeRedundantNodes` 傳 `is_anti_aliased`（偽 C L11788），
  pattern 僅非 AA（L10422）；我方僅 `!antiAliased` 抽稀。type×detail 36 組
  全矩陣實跑排除 type/detail 選錯（Blending detail0/1/2=459/397/391）。
  唯一未連動：advanced `useContourAa` 未改 `ep.antiAliased`，證據不足不改。
- merge 級聯實作無誤：掃描/合併跳過/末對不處理/thresh 排程/float factor/
  dislike 符號/fit SSE 分支逐項對偽 C 一致；Python 複刻 fitChain 與 C++
  逐鏈 frag 數完全一致後消融，no_skip/both2/uniform_time/cubic3 皆更差；
  maxIter=40 反而更差（407），非輪數不足。
- 數學必然：stat 為原始 SSE 不除點數，dense 內點約 thin4 的 4 倍；
  Blending frag dense 204 vs thin4 182（節點 353→397），Small 相反
  69 vs 113。thresh 敏感度僅量化不調參（preset 0.2 明文確定）。
  偏差是形狀級（GM/init/prior/節點集合等既有未坐實項），非 dense 錯誤。

## 差分驗證
- Samples 節點 detail1：**133 / 397 / 320 / 245**
  （官方引用 128/381/253/280；官方 SVG 段 96/334/223/248），
  顏色 2/6/4/2、路徑 8/13/6/8 與官方拓撲一致；本輪核心未改、節點不變。
- 使用者人物圖 detail1：自動抗鋸齒商標，236×359、190 色、228 路徑、3675 節點。
- ASAN/UBSAN Small/Blending detail1：exit 0、無報告，節點與 -O2 一致。
- 未 Windows 實機驗證（indicator 位置、Tab 序、IFileOpenDialog、
  FocusGuard、滾輪、Shift-pan 待實機確認）。

## 未修正（逐項原因見子報告）
- Flatten 偵測算法、Export Bitmap 獨立頁 id20 進入流程：無絕對證據。
- Toggle 高耦合、DPI、捲軸、stylesheet 剩餘部分項、background-image
  不用原廠圖、Trouble alert 歸屬、色票框邊/非 palette 圖示色（歸屬推定）。
- disclosure 十鍵形態、mru_file_details/icon 格式、oversize 雙文案分支
  判準、completer 清單、批次縮圖、Saved 列形態、面板/Help 鍵盤捲動。
- Update/語言/URL/EULA：授權與伺服器邊界，刻意不做。
- 核心證據不足 46 項、推定偏離 15 項（GM/init/prior 形狀級偏差等）。

彙整編譯修正：QStatusBar DrawLine 引數型別歧義（int/float overload）加 float cast，zig -s 編譯通過，PE32+ GUI x86-64。
