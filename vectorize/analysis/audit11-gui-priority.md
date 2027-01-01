# 第十一輪全方位審計（GUI 優先，2000+ 項）詳細修改報告

日期：2027-01-01。原版 exe/DLL 未執行；strings/objdump/stylesheet/IAT 立即數＋偽C＋既有證據，對照 src/main_win32.cpp、src/engine.cpp/h。
子報告：audit11-partA-pages.md、audit11-partB-behavior.md、audit11-partC-core.md（逐項表與行號）。

## 統計
| 子域 | 比對 | OK/一致 | 部分/推定 | 錯誤 | 缺口/證據不足 |
|---|---:|---:|---:|---:|---:|
| A GUI頁面/表單按鈕/stylesheet | 1712 | 1304 | 346 | 0 | 62 |
| B GUI行為/精靈流程 | 760 | 683 | 64 | — | 13 |
| C 核心代碼 | 1709 | 1280 | 10 | — | 419 |
| **合計** | **4181** | | | | |

GUI 合計 2472 項，核心 1709 項。

## 本輪修正（絕對證據）
### GUI A（7 組）
1. ToggleGroupBox 就地展開清單（Recent 資料夾/圖片/基本設定，▼/▶，空清單+清除列、推擠捲動）
2. 清單列 even rgb226/odd rgb214、padding-left4
3. toggle 框/標題圓角（漸層240→210、半徑 TL0/TR10/BR10/BL10）
4. pressed 狀態機更正（僅 :hover:pressed 與 :focus:pressed:!checked）
5. menu/more pressed 邊框 #8f8f91 與 padding 位移
6. floating padding/位移修正
7. zoom_slider stylesheet 自繪（groove寬3、handle高14 radius6、hover橘邊）

### GUI B（5 組）
1. Bitmap disclosure ▶/▼ 切換、classic/adv expanded 鍵持久化
2. Alt-E 命中 disclosure 標題
3. Bitmap 多格式 PNG/JPG/BMP/TIF、透明非PNG擋下
4. 語言對話框 OK/Cancel accept/reject
5. 無圖 Next 守衛（Enter/Alt-N/PageDown 不繞過停用）

### 核心 C（已修69+新增12）
1. Shared+264 更正：副檔名類別 .gif=0/.jpg=1/.png=2/其他=-1，Settings.sourceExt 接線 CLI/GUI
2. preset 消費者接線：filterType閘門、edge scale/floor、subPixel/beach lambda、colorClusterMargin、self-weight、airPressure、antiInv、CG九項、perturbationRange、shadowSplit
3. Transparency 碎段化根因量化（quadTree 14629→overSeg 567→SubPixel 249→flagged 202），官方253為fixed口徑，不擬合調參

## Samples 節點
225 / 407 / 2047（flexible cat0→2 正確化上升，fixed 377）/ 245，官方 128/381/253/280。ASAN 通過。

## 未修正（原因明示）
- Flatten Recommended 判準無絕對證據（detectFlattenImageMode 槽坐實、算法不在核心）
- Export Bitmap 獨立頁進入路徑無證據（disclosure 為證據形態）
- Update 網路/語言實際切換（不連原廠、單語偏離）
- stylesheet 剩餘、Saved Advanced 列、Batch Recent Folders
- filter 濾波形式推定、perturbation 消費者未坐實
- 未 Windows 實機驗證
