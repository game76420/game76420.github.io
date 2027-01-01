# 第五輪審計：資源/字串域（audit5-strings）

日期：2027-01-01。來源：原版 `Vector Magic.exe`（2.6MB，字串表實抽：ASCII 38,226、UTF-16 417；UI 英文區 0xb4000–0xc7000 候選 821、唯一 722）、`engine_project.dll`（ASCII 11,024、UTF-16 88）、安裝包 `translations/` 目錄、說明 HTML 檔名；我方 `src/main_win32.cpp` 繁中寬字串 766 處/唯一 481、自繪圖示分支 19 處。原則：不抄原廠圖、不抄說明長句；繁中為自寫翻譯，只查對應關係、缺漏、誤譯。未執行原版程式。

## 統計（比對 600 項 ≥350）

| 域 | 項數 | 符合 | 修正 | 部分/偏離 | 缺口 | 不做 |
|---|---:|---:|---:|---:|---:|---:|
| UI 文字（標題/按鈕/提示/tooltip/錯誤/選單） | 261 | 156 | 44 | 28 | 30 | 3 |
| 圖示/資源名（.png） | 194 | — | 7 組專屬圖示補齊 | 160 功能圖示以自繪/文字對應、32 說明截圖 | 見下 | 2 |
| 說明檔名（.html） | 109（24 主題） | — | 0 | 自寫繁中說明 12 主題 | 12 主題缺逐頁說明 | 0 |
| 翻譯 | 36（Qt .qm 31 + 應用語言 5） | — | 0 | 僅繁中 | 其餘語言未做 | 0 |
| **合計** | **600** | | | | | |

## 關鍵發現

1. **左右方向誤譯 2 處**：預覽在左、sidebar 在右，我方文字卻寫「拖進右邊視窗」「右邊即時預覽」。已改左邊。
2. **開發規格外洩到 UI 4 處**：「待處理檔案（最小高 180）」「拖出結果（66x80）」「色票 18x18…」「色票 24x24、8x3 格…」原版分別為 Files to process / Drag and Drop / 無此標籤。已改用戶文案。
3. **階段名誤譯 3 處**：原版 Analyzing Image Colors / Smoothing Result / Reducing Nodes，我方「尋找調色盤/平滑輪廓/擬合曲線」。已對齊；Classifying/Loading/Saving/Exporting 階段我方無對應（缺口）。
4. **說明行序與字串表相反 6 處**（Basic/Advanced/Custom/Unlimited 各兩行）。已對齊順序。
5. **Export Options 只有標籤、無下拉**：原版 Shape/Stroking/DXF mode 三組選項字串齊全，我方 writer 支援但 GUI 未暴露。本輪補三下拉並接 `exportText`（預設 cake=2、只填色、dxf=2，audit4 持久化證據）。
6. **完全沒有 tooltip**：原版 Compare/Revert/Update 有明確 tooltip 字串，工具名含快捷鍵（Undo (Z) 等）。本輪補 Win32 tooltip 22 處（Compare/Revert/Update/Help/縮放/導覽/圖層/分割與背景工具/調色盤三鈕/快速存檔/拖出）。
7. **大按鈕圖示落入通用調色盤 7 顆**：透明度三式（201–203）、顏色模式三式（271–273）、另存新檔（298）原版各有專屬圖（leave_transparent/flatten_to_white/flatten_to_custom/two_color/fixed_palette/flexible_palette/save_as）。本輪補自繪專屬圖；有/無混合邊緣原同圖，改柔邊/銳邊區分（type_logo_aa/type_logo）。
8. **剪貼簿空狀態缺佔位**：原版 No image on clipboard / editpaste_disabled，我方恆畫剪貼簿。本輪以 IsClipboardFormatAvailable 顯示「剪貼簿沒有圖片」；Image too large to display 門檻無證據，未做。
9. **進階說明群文案自創/不準**：分割殘留抗鋸齒、Shift 平移、背景移除目的與不匯出、AA 拒絕兩句。已依原版字串語意重寫繁中（不抄長句）。
10. **Restore 對話框多寫「不會重設啟用資訊」**：原版範圍為 settings+saved configurations+MRU lists，我方無授權系統。已改正確範圍。
11. **翻譯檔真相**：`translations/qt_*.qm` 31 個是 Qt 框架翻譯（含 qt_zh_TW），不是應用 UI 翻譯；應用語言字串只有 English/Français/Deutsch/Italiano/Español 5 種，說明 HTML 亦 de/es/fr/it（批次三頁缺 es、wp_make_background 與 table_of_contents 僅英文）。我方僅繁中，屬偏離明示。
12. **dll 字串**：多為診斷/錯誤/參數（Task was cancelled、VmController::writeVectorFileW Trouble...），無 UI 文字；我方取消/寫檔錯誤訊息語意對應，dll 內部診斷字串不需復刻。
13. **圖示名 194**：160 功能圖示、32 說明截圖（*_open/frame/widget 類，非按鈕圖）、2 授權相關不做。我方自繪 19 分支覆蓋大按鈕；小工具列圖示以文字按鈕+tooltip 代替（偏離）；checker/gears/drag_and_drop_target 以自繪棋盤/齒輪字元/虛線框對應；flag_us（語言）未做；clipboard_too_large 未做。

## 本輪修正（src/main_win32.cpp，皆有字串證據）

- 文字 18 處：左右方向 2、冒號 1、規格外洩 4、行序 6、階段名 3、Restore 範圍 1、進階說明 3 組（AA 拒絕/分割/背景）。
- 圖示：新增 7 顆專屬自繪 + AA/無混合區分 + 剪貼簿空佔位。
- Tooltip：新增 setupTooltips() 22 處。
- Export Options：新增形狀/描邊/DXF 三下拉（選項照原版字串翻譯）並接 writer；位置在匯出子頁尾端（原版在 Export Options 群內，位置偏離明示）。

## 未修正（缺口/偏離，老實講）

- Review 細節/顏色說明、進階多數群說明句（敏感度/AA 引擎/分群/尖角）未補標籤（版面高度需重排）。
- 設定命名/改名/刪除/覆寫確認、Segmentation 覆寫確認、大圖縮小對話框、Bitmap 透明警告、Scale 欄、批次 Log 設定明細：字串存在、功能未做。
- 說明逐頁 24 主題我方僅 12 主題自寫摘要；多語言未做。
- 圖層名 Bitmap/Segments/Vector/Paths 與 Cancelling 未譯（原版即英文，保留）。
- 未 Windows 實機驗證（tooltip/圖示/下拉需實機確認）。

## 驗證

zig 交叉編譯通過（-target x86_64-windows-gnu -O2 -s -municode，輸出 /tmp/audit5_test.exe 2.2MB，未覆寫交付 exe 待彙整打包）。

## 附表 A：UI 文字對照（261 項）

| # | 原版英文 | 我方繁中 | 狀態 |
|---|---|---|---|
| U001 | Load Image | 載入圖片 | 符合 |
| U002 | Import from Folder | 從資料夾匯入 | 符合 |
| U003 | Tip: try the recently used images and folder listed below. | 提示：可用下方最近使用的圖片與資料夾 | 符合 |
| U004 | Shortcut: Ctrl-O | 快速鍵：Ctrl-O | 符合 |
| U005 | Paste from Clipboard | 從剪貼簿貼上 | 符合 |
| U006 | Image currently on clipboard shown to the left. | 剪貼簿中的圖片會顯示在左側 | 符合 |
| U007 | No image on clipboard | 剪貼簿沒有圖片（圖示框佔位） | 修正：原缺佔位，本輪補 |
| U008 | Image too large to display | — | 缺口：門檻無證據 |
| U009 | Batch Processing | 批次處理 | 符合 |
| U010 | Process multiple images in batch with the same settings. | 以相同設定批次處理多張圖片 | 符合 |
| U011 | Recent Folders | 最近的資料夾 | 符合 |
| U012 | Recent Images | 最近的圖片 | 符合 |
| U013 | Update | 更新 | 符合 |
| U014 | Check for updates to the software (tooltip) | 檢查軟體更新（tooltip） | 修正：原無 tooltip |
| U015 | More Options | 更多選項 | 符合 |
| U016 | About Vector Magic Desktop Edition | 關於點陣圖轉向量圖 | 偏離：自家品牌 |
| U017 | Restore Default Settings | 還原預設設定 | 符合 |
| U018 | Change Language/... | 變更語言 | 符合（僅繁中） |
| U019 | Wizard Mode | 精靈模式 | 符合 |
| U020 | Fully Automatic | 全自動 | 符合 |
| U021 | Single-click vectorization. | 一鍵向量化 | 符合 |
| U022 | Basic | 基本 | 符合 |
| U023 | Very similar to the web tool. | 與網頁版非常相似 | 修正：行序對齊 |
| U024 | Simple multiple choice questions. | 簡單的選擇題 | 修正：行序對齊 |
| U025 | Advanced | 進階 | 符合 |
| U026 | More complicated choices. | 較複雜的選擇 | 修正：行序對齊 |
| U027 | Fine-tuned control. | 精細控制 | 修正：行序對齊 |
| U028 | Recent Basic Settings | 最近的基本設定 | 符合 |
| U029 | Saved Advanced Settings | 已儲存的進階設定 | 符合 |
| U030 | Image Type | 圖片類型 | 符合 |
| U031 | Photograph | 相片 | 符合 |
| U032 | Artwork with blending | 有混合邊緣的圖稿 | 符合 |
| U033 | Artwork without blending | 無混合邊緣的圖稿 | 符合 |
| U034 | Most common category. | 最常見的類別 | 符合 |
| U035 | Zoom in on edge to inspect. | 放大檢查邊緣確認 | 符合 |
| U036 | Please select the best option: | 請選擇最佳選項： | 修正：補冒號 |
| U037 | recommended / selected | 建議 / 已選取 | 符合 |
| U038 | Transparency | 透明度 | 符合 |
| U039 | Leave Transparent | 保持透明 | 符合 |
| U040 | Typical of PNG images. | PNG 常見 | 符合 |
| U041 | Suitable if image is anti-aliased to transparent. | 適合抗鋸齒到透明的圖片 | 符合 |
| U042 | Flatten to White | 壓平為白色 | 符合 |
| U043 | Typical of GIF images. | GIF 常見 | 符合 |
| U044 | Flatten to Custom Color | 壓平為自訂顏色 | 符合 |
| U045 | Suitable if the image was anti-aliased to some other color. | 適合抗鋸齒到其他顏色的圖片 | 符合 |
| U046 | Eye Dropper | 滴管取色 | 符合 |
| U047 | Select Color | 選擇顏色 | 符合 |
| U048 | Change Custom Color | 自訂壓平顏色 | 符合 |
| U049 | Output Detail | 輸出細節程度 | 符合 |
| U050 | Input Quality | 輸入品質 | 符合 |
| U051 | High / Medium / Low | 高 / 中 / 低 | 符合 |
| U052 | High fidelity. High complexity (larger file size, harder to edit). | 高：保真度高、節點多 | 部分：未譯檔案大/難編輯 |
| U053 | Medium fidelity. Medium complexity. | 中：平衡，通常是最佳選擇 | 偏離：最佳選擇為自加 |
| U054 | Low fidelity. Low complexity (small file size, easier to edit). | 低：複雜度低、檔案小 | 符合 |
| U055 | Color Mode | 顏色模式 | 符合 |
| U056 | Two Colors | 兩種顏色 | 符合 |
| U057 | Use only two colors. | 只用兩種顏色 | 符合 |
| U058 | Custom Colors | 自訂顏色 | 符合 |
| U059 | Use only colors you specify. | 只用你指定的顏色 | 修正：行序對齊 |
| U060 | Review suggested colors. | 檢視建議顏色 | 修正：行序對齊 |
| U061 | Unlimited Colors | 無限顏色 | 符合 |
| U062 | Good for gradients. | 適合漸層 | 修正：行序對齊 |
| U063 | Use all colors necessary. | 用所有需要的顏色 | 修正：行序對齊 |
| U064 | Palette Selection | 調色盤選擇 | 符合 |
| U065 | Suggested Palettes | 建議調色盤 | 符合 |
| U066 | Custom Palette | 自訂調色盤 | 符合 |
| U067 | Add Additional Palette | 新增建議調色盤 | 符合 |
| U068 | Double click to choose. | 雙擊以選擇。 | 符合 |
| U069 | Select a color above to change it. | 選擇上方顏色來變更它。 | 符合 |
| U070 | Click in image to set the color (ctrl-click to blend). | 在圖片上移動即可取色（Ctrl 混合） | 部分：hover/點擊語意近似 |
| U071 | Current Palette | 目前調色盤 | 符合 |
| U072 | Image Segmentation | 影像分割（進階群） | 部分 |
| U073 | Edit Segmentation | 編輯分割 | 符合 |
| U074 | Remove Background | 移除背景 | 符合 |
| U075 | Path Smoothing | 路徑平滑（進階群） | 部分 |
| U076 | Review Result | 檢視結果 | 符合 |
| U077 | Done Reviewing | 檢視完成 | 符合 |
| U078 | Click here to continue. | 點這裡繼續 | 符合 |
| U079 | Skip this page next time by checking the box below. | 勾選下方可下次跳過此頁 | 符合 |
| U080 | Skip this page next time | 下次跳過此頁 | 符合 |
| U081 | You can always get back to it from the Export Result page | 可從匯出結果頁回到此頁。 | 符合 |
| U082 | Improve Result | 改善結果 | 符合 |
| U083 | Detail Level | 細節程度 | 符合 |
| U084 | Preserve as many details as possible. | （Review 高無說明） | 缺口 |
| U085 | Preserve some details but do some smoothing. | （Review 中無說明） | 缺口 |
| U086 | Strong smoothing, details lost but robust... | （Review 低無說明） | 缺口 |
| U087 | Colors | 顏色 | 符合 |
| U088 | Use as many colors as the program sees fit. | 無限顏色（無說明） | 缺口 |
| U089 | Edit the colors in the custom palette. | 自訂顏色（無說明） | 缺口 |
| U090 | Advanced (troubleshooting) | 進階 | 符合 |
| U091 | Advanced troubleshooting options. | （無） | 缺口 |
| U092 | Easily mark which parts... should be background. | 移除背景（無說明） | 缺口 |
| U093 | You can easily touch up small defects... | 編輯結果（無說明） | 缺口 |
| U094 | Go back to the start... hand-pick new settings. | 手動挑選設定 | 符合 |
| U095 | Hand-pick Settings | 手動挑選設定 | 符合 |
| U096 | Process as Artwork / Scan or drawing? | — | 缺口：相片誤判提示未做 |
| U097 | Export Result | 匯出結果 | 符合 |
| U098 | Save As | 另存新檔 | 符合 |
| U099 | Tip: try Drag and Drop below. | 提示：可用下方拖放 | 符合 |
| U100 | Export Options | 匯出選項 | 符合 |
| U101 | Shape mode: | 形狀模式： | 修正：原只有標籤無下拉 |
| U102 | Stack shapes on top of each other | 形狀互相堆疊 | 修正：本輪補下拉 |
| U103 | Place shapes in cut-outs in shapes below | 形狀嵌入下方形狀的鏤空處 | 修正：本輪補下拉 |
| U104 | Place shapes in cut-outs and group by color | 形狀嵌入鏤空處並依顏色分組 | 修正：本輪補下拉 |
| U105 | Stroking mode: | 描邊模式： | 修正：本輪補下拉 |
| U106 | Stroke shape boundaries | 描繪形狀邊界 | 修正：本輪補下拉 |
| U107 | Do not stroke shape boundaries | 不描繪形狀邊界 | 修正：本輪補下拉 |
| U108 | DXF mode: | DXF 模式： | 修正：本輪補下拉 |
| U109 | Lines and spline curves | 直線與雲形曲線 | 修正：本輪補下拉 |
| U110 | Lines only, convert splines to fewer lines (smaller file) | 僅直線，雲形曲線轉較少直線（檔案較小） | 修正：本輪補下拉 |
| U111 | Lines only, convert splines to more lines (larger file) | 僅直線，雲形曲線轉較多直線（檔案較大） | 修正：本輪補下拉 |
| U112 | Formats | 格式： | 符合 |
| U113 | Filename: | 檔名： | 符合 |
| U114 | Browse | 瀏覽 | 符合 |
| U115 | Drag and Drop | 拖放結果 | 符合 |
| U116 | Drag me | 拖我 | 符合 |
| U117 | Drag to another application, or double-click to open. | 拖到其他應用程式，或（缺雙擊開啟） | 部分 |
| U118 | Minimize on drag | 拖曳時最小化 | 符合 |
| U119 | Bitmap Export | 點陣圖匯出 | 符合 |
| U120 | Export Size | 匯出尺寸 | 符合 |
| U121 | Original Size | 原始尺寸 | 符合 |
| U122 | Width: / Height: | 寬度：/ 高度： | 符合 |
| U123 | Scale: | — | 缺口：縮放欄未做 |
| U124 | Working | 處理中 | 符合 |
| U125 | Cancelling | Cancelling（取消鈕改字） | 偏離：英文未譯 |
| U126 | Classifying Image | （無對應階段） | 缺口 |
| U127 | Analyzing Image Colors | 階段：分析影像顏色 | 修正：原譯尋找調色盤 |
| U128 | Segmenting Image | 階段：分割影像 | 符合 |
| U129 | Smoothing Result | 階段：平滑結果 | 修正：原譯平滑輪廓 |
| U130 | Reducing Nodes | 階段：減少節點 | 修正：原譯擬合曲線 |
| U131 | Loading Image / Saving / Exporting | （無） | 缺口 |
| U132 | Done classifying/finding palette/segmenting/smoothing/fitting | 階段：完成 | 部分 |
| U133 | Batch Settings | 批次處理（合併頁） | 部分 |
| U134 | Batch Summary | 摘要（合併頁） | 部分 |
| U135 | Add Images | 加入圖片/加入檔案 | 符合 |
| U136 | Tip: select more than one file at a time. | （無） | 缺口 |
| U137 | Files to process | 待處理檔案 | 修正：原外洩最小高180規格 |
| U138 | Clear all | 全部清除 | 符合 |
| U139 | Remove selected | 移除所選 | 符合 |
| U140 | Vectorization Settings | 向量化設定 | 符合 |
| U141 | Resize Policy | 縮放政策 | 符合 |
| U142 | Avoid if possible | 盡量避免 | 符合 |
| U143 | As recommended | 依建議 | 符合 |
| U144 | Image Quality | 圖片品質 | 符合 |
| U145 | Low/Medium/High quality | 低/中/高品質 | 符合 |
| U146 | Number of Colors | 顏色數 | 符合 |
| U147 | Auto-detect | 自動判斷 | 符合 |
| U148 | Preserve transparency | 保留透明 | 符合 |
| U149 | Flatten to white | 壓平為白色 | 符合 |
| U150 | Export Folder and File Format | 匯出資料夾與檔案格式 | 符合 |
| U151 | Export Folder: | 匯出資料夾： | 符合 |
| U152 | Export Format: | 匯出格式 | 符合 |
| U153 | Show Export Folder | 開啟匯出資料夾 | 符合 |
| U154 | View export folder in the Windows Explorer. | （無 tooltip） | 缺口 |
| U155 | Batch Processing Log | 批次處理紀錄 | 符合 |
| U156 | Starting batch processing of %1 images... | 開始批次處理 %d 張圖片… | 符合 |
| U157 | Processing image %1 of %2... | 處理圖片 %d/%d… | 符合 |
| U158 | Done processing images. | （摘要列） | 部分 |
| U159 | Elapsed time / End time | — | 缺口 |
| U160 | Pick the Colors | 挑選顏色 | 符合 |
| U161 | Flexible Colors | 彈性顏色 | 符合 |
| U162 | Compare | 比對（按住） | 符合 |
| U163 | Compare the chosen palette to the image | 把所選調色盤與原圖比對（tooltip） | 修正：原無 tooltip |
| U164 | Revert | 還原 | 符合 |
| U165 | Revert all manual edits to the palette | 還原調色盤的所有手動編輯（tooltip） | 修正：原無 tooltip |
| U166 | Palette Generation | 調色盤產生 | 符合 |
| U167 | Number of Colors: | 顏色數： | 符合 |
| U168 | Color Sensitivity: Low,Medium,High | 顏色敏感度：低/中/高 | 符合 |
| U169 | Higher color sensitivity can resolve smaller color differences... | （無說明） | 缺口 |
| U170 | Use Anti-Aliasing Engine | 使用抗鋸齒引擎 | 符合 |
| U171 | Enable the anti-aliasing engine if your image has blended edges... | （無說明） | 缺口 |
| U172 | Auto-Update Palette | 自動更新調色盤 | 符合 |
| U173 | Complexity | 複雜度 | 符合 |
| U174 | More Segments / Fewer Segments | 更多分割 ←→ 更少分割 | 符合 |
| U175 | Minimum Number of Pixels | 最小像素數 | 符合 |
| U176 | Should normally be left at 0, since it can destroy details. | 通常應保持 0。 | 部分：未譯破壞細節 |
| U177 | Anti-Aliasing Artifact Rejection | 抗鋸齒雜邊拒絕 | 符合 |
| U178 | None,Moderate,Aggressive | 無/中等/強力 | 符合 |
| U179 | Anti-aliasing can lead to undesired segments between shapes. | 抗鋸齒會在形狀間產生多餘分割 | 修正：原文案不準 |
| U180 | Artifact rejection removes such segments. | 拒絕功能可移除這類分割。 | 修正：原文案不準 |
| U181 | Color Clustering | 顏色分群 | 符合 |
| U182 | Cluster Similar Colors | 分群相似顏色 | 符合 |
| U183 | Makes similar colors identical, thereby using fewer colors. | （無說明） | 缺口 |
| U184 | Auto-Update Segmentation | 自動更新分割 | 符合 |
| U185 | Sometimes there are remnants of anti-aliasing left in the segmentation. | 分割可能殘留抗鋸齒雜邊 | 修正：原文案自創 |
| U186 | The undo, redo, and revert buttons allow you to correct mistakes... | 復原/重做/還原可修正錯誤 | 修正：原文案自創 |
| U187 | The pan tool... holding down the Shift key. | 平移工具也可按住 Shift 暫用 | 修正：原文案缺 |
| U188 | The purpose of this page is to let you remove background shapes... | 標記結果中應為背景的形狀 | 修正：原文案不準 |
| U189 | Removed shapes will not be exported. | 被移除的形狀不會匯出。 | 修正：原文案不準 |
| U190 | Smoothness | 平滑度 | 符合 |
| U191 | More Smoothing / Less Smoothing | 更多平滑 ←→ 更少平滑 | 符合 |
| U192 | Detect Sharp Corners | 偵測尖角 | 符合 |
| U193 | Produces crisper results for images containing shapes with sharp corners. | （無說明） | 缺口 |
| U194 | Anti-Aliasing Engine | 抗鋸齒引擎 | 符合 |
| U195 | Number of Nodes | 節點數 | 符合 |
| U196 | More Nodes / Fewer Nodes | 更多節點 ←→ 更少 | 符合 |
| U197 | Bezier Curve Complexity | 貝茲曲線複雜度 | 符合 |
| U198 | Auto-Update Vectorization | 自動更新向量化 | 符合 |
| U199 | Save Settings | 儲存設定 | 符合 |
| U200 | Setting name: / Name: | —（固定名預設1） | 缺口 |
| U201 | Change Settings Label | — | 缺口 |
| U202 | Delete Settings? | — | 缺口 |
| U203 | Overwrite Settings | （無確認） | 缺口 |
| U204 | Undo (Z) Redo (Y) Revert (T) Pan (A) | 復原/重做/還原/平移（tooltip 含鍵） | 修正：補 tooltip |
| U205 | Zap (D) Fill (F) Pencil (X) Color (C) | 清除/填滿/鉛筆/取色（tooltip 含鍵） | 修正：補 tooltip；Zap 譯清除 |
| U206 | Erase (D) | 擦除（tooltip 含鍵） | 修正：補 tooltip |
| U207 | Bitmap (B) Segments Vector (V) Paths | Bitmap (B)/Segments/Vector (V)/Paths | 偏離：圖層名未譯（原版即英文） |
| U208 | Start Page | 起始頁 | 符合 |
| U209 | Back / Next | 上一步 / 下一步 | 符合 |
| U210 | Contents | 目錄 | 符合 |
| U211 | Help | 說明 | 符合 |
| U212 | Page Title | （標題框） | 符合 |
| U213 | Cannot Open Image While Processing | 處理中無法開啟圖片 | 符合 |
| U214 | You are current processing another image... cancel the current job first. | 請等目前工作完成或先取消。 | 部分 |
| U215 | Cannot Save Vector Image While Processing | 處理中無法儲存向量圖 | 符合 |
| U216 | Cannot Save Vector Image / No Vectorized result... | 無法儲存向量圖/目前尚無向量結果 | 符合 |
| U217 | Cannot Overwrite Source File. | 不能覆寫來源檔案 | 符合 |
| U218 | Export filename is the same as the source filename... | 請換一個檔名或資料夾。 | 符合 |
| U219 | Failed To Open File / Failed to open the file: | 開啟失敗/無法開啟檔案： | 符合 |
| U220 | File extension not recognized. Failed to open the file: | 副檔名無法辨識，無法開啟檔案： | 符合 |
| U221 | Failed To Save File / Could not open file for writing: | 儲存檔案失敗/無法開啟檔案寫入： | 符合 |
| U222 | Failed To Add File(s) | 部分檔案無法加入清單 | 部分：標題未對應 |
| U223 | Some/all of the selected filenames have already been added... | （合併訊息） | 部分 |
| U224 | No Files To Process | 清單中沒有檔案。 | 部分 |
| U225 | There are no items in the list of files to process... | 清單中沒有檔案。 | 部分 |
| U226 | None of the selected files can be processed... | 沒有可處理的檔案：所有輸出檔案都已存在。 | 部分 |
| U227 | Overwrite Existing Files? / These files already exist: | 覆寫既有檔案？ | 符合 |
| U228 | Overwrite / Skip / Cancel | 覆寫/跳過/取消（批次對話框） | 符合 |
| U229 | Would Overwrite: | 跳過（既有檔案）： | 部分 |
| U230 | Using the following settings: | （Log 未印設定） | 缺口 |
| U231 | Number of Colors:/Image Category:/Image Quality:/Palette Mode:/Transparency Mode: | （Log 未印） | 缺口 |
| U232 | Filename is empty. Please enter a valid filename. | 檔名為空或包含非法字元，請修正後再試。 | 符合 |
| U233 | Invalid filename. | 檔名無效 | 符合 |
| U234 | Directory does not exist. Create directory? | 資料夾不存在，要建立嗎？ | 符合 |
| U235 | Directory Does Not Exist. | 尚未指定匯出資料夾。 | 部分 |
| U236 | Images may only be added on the start page. | 圖片只能在起始頁加入。 | 符合 |
| U237 | Would you like to return to the start page and add these images? | 要回到起始頁並加入這張圖片嗎？ | 符合 |
| U238 | Return to Start of Wizard? | （標題未對應） | 部分 |
| U239 | Overwrite Palette Edits? | 覆寫調色盤編輯？ | 符合 |
| U240 | You have made changes to the palette. Are you sure... | 你已修改調色盤，確定要覆寫嗎？ | 符合 |
| U241 | Overwrite Segmentation Edits? | — | 缺口 |
| U242 | Out of memory | 記憶體不足，工作已中止 | 部分 |
| U243 | Your image is %1x%2 pixels. Large images can take a long time... Shrink the image to: | （批次自動縮小，無對話框） | 缺口 |
| U244 | Leave unchanged | — | 缺口 |
| U245 | Will Flatten Image / transparency format warning | — | 缺口：Bitmap 透明警告未做 |
| U246 | Reset Everything | 還原預設設定 | 符合 |
| U247 | Are you sure... reset all settings, saved configurations and MRU lists... | 確定要把所有設定、已儲存設定與最近使用清單還原… | 修正：原多寫啟用資訊 |
| U248 | Application Language / Please note changing language will restart | 變更語言/目前僅提供繁體中文。 | 偏離：單語版 |
| U249 | Trial Version (No Saving) / Buy Full Version / Activate Software | — | 不做（授權/品牌） |
| U250 | Activate to Enable Saving | — | 不做（授權） |
| U251 | Software License Agreement / Accept | — | 不做（授權） |
| U252 | All Image Formats + BMP/GIF/JPG/PNG/TIF filters | 所有圖片格式+BMP/GIF/JPG/PNG/TIF | 符合 |
| U253 | Bitmap/JPEG/PNG/TIFF/AI/DXF/EPS/PDF/SVG format names | SVG/EPS/PDF/AI/DXF/PNG 簡稱 | 部分：全名未用 |
| U254 | Save Result As | 匯出 SVG/EPS…（對話框標題） | 偏離 |
| U255 | Find Target Directory | 選擇資料夾 | 符合 |
| U256 | Open Image | 載入圖片（對話框標題） | 部分 |
| U257 | 把圖片拖進左邊預覽區（原誤譯右邊） | 左邊預覽區 | 修正：左右方向 |
| U258 | 進階：左邊即時預覽（原誤譯右邊） | 左邊即時預覽 | 修正：左右方向 |
| U259 | 待處理檔案（最小高 180）規格外洩 | 待處理檔案 | 修正 |
| U260 | 拖出結果（66x80）規格外洩 | 拖出結果 | 修正 |
| U261 | 色票尺寸規格外洩 x2 | 用戶文案 | 修正 |

## 附表 B：圖示/資源名（194 項）

| # | 資源名 | 類別 | 我方對應 |
|---|---|---|---|
| I001 | 0.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I002 | 0_disabled.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I003 | 1downarrow.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I004 | 1downarrow_small.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I005 | 1leftarrow.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I006 | 1rightarrow.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I007 | 1rightarrow_small.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I008 | 1uparrow.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I009 | 2downarrow.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I010 | 2rightarrow.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I011 | 2uparrow.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I012 | about_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I013 | activate_button.png | 不做（授權/品牌） | — |
| I014 | activate_icon.png | 不做（授權/品牌） | — |
| I015 | add_color.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I016 | add_palette_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I017 | adv_anti_aliasing_mode.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I018 | adv_color_clustering.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I019 | adv_complexity.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I020 | adv_contour_anti_aliasing.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I021 | adv_contour_auto_update.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I022 | adv_contour_detect_sharp_corners.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I023 | adv_curve_complexity.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I024 | adv_fast_forward.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I025 | adv_min_num_pixels.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I026 | adv_play.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I027 | adv_save_settings.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I028 | adv_save_settings_delete.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I029 | adv_save_settings_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I030 | adv_save_settings_rename.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I031 | adv_smoothness_slider.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I032 | adv_use_color_clustering.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I033 | back_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I034 | basic_interface.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I035 | basic_interface_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I036 | bitmap_save.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I037 | bitmap_save_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I038 | browse_mru.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I039 | browse_msr_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I040 | check_for_update.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I041 | checker.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I042 | checkmark.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I043 | clipboard.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I044 | clipboard_too_large.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I045 | colorpicker.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I046 | control_panel.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I047 | control_panel_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I048 | custom_palette.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I049 | delete_color.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I050 | destroy_base.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I051 | destroy_click.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I052 | destroy_hover.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I053 | divide_and_conquer.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I054 | down.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I055 | drag_and_drop_help_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I056 | drag_and_drop_target.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I057 | drag_result.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I058 | editclear.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I059 | editpaste.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I060 | editpaste_disabled.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I061 | editpaste_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I062 | editpaste_with_image.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I063 | editpaste_with_large_image.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I064 | fill.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I065 | fitzoom.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I066 | fixed_palette_alt.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I067 | fixed_palette_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I068 | flag_us.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I069 | flatten_color_widget_eye_dropper_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I070 | flatten_color_widget_select_color_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I071 | flatten_custom_color.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I072 | flatten_to_color.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I073 | flatten_to_custom_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I074 | flatten_to_transparent.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I075 | flatten_to_white_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I076 | flexible_palette_alt.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I077 | flexible_palette_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I078 | folder.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I079 | folder_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I080 | folder_open_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I081 | formats_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I082 | gears.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I083 | go_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I084 | go_button_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I085 | hand.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I086 | hotsync.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I087 | image_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I088 | image_icon_broken.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I089 | kill.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I090 | layers_bitmap_checkbox.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I091 | layers_fills_checkbox.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I092 | layers_frame.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I093 | layers_frame_with_segments.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I094 | layers_segmentation_checkbox.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I095 | leave_transparent_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I096 | left.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I097 | lock_and_key.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I098 | logo_aa_complexity_low.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I099 | logo_aa_complexity_medium.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I100 | logo_aa_high_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I101 | logo_aa_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I102 | logo_aa_low_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I103 | logo_aa_medium_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I104 | logo_complexity_low.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I105 | logo_complexity_medium.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I106 | logo_high_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I107 | logo_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I108 | logo_low_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I109 | logo_medium_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I110 | navigation_frame.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I111 | next_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I112 | open_in_explorer.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I113 | palette_add_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I114 | palette_del_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I115 | palette_generation.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I116 | palette_list_widget.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I117 | palette_picker.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I118 | palette_picker_alt.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I119 | palette_sel_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I120 | palette_selection_mode.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I121 | palette_widget.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I122 | pencil.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I123 | photo_complexity_high.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I124 | photo_complexity_low.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I125 | photo_complexity_medium.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I126 | photo_high_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I127 | photo_low_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I128 | photo_medium_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I129 | photograph_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I130 | pinched.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I131 | play.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I132 | play_green.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I133 | player_end_green.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I134 | player_start.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I135 | question_mark.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I136 | quick_save.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I137 | quick_save_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I138 | quick_save_save_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I139 | recent_basic_settings.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I140 | recent_basic_settings_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I141 | recent_directories.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I142 | recent_directories_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I143 | recent_images.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I144 | recent_images_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I145 | recenter.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I146 | recommended_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I147 | redo_dark.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I148 | remove_background.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I149 | reset.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I150 | reset_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I151 | reset_everything.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I152 | revert_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I153 | review_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I154 | right.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I155 | save_as_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I156 | saved_advanced_settings.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I157 | saved_advanced_settings_open.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I158 | scale_to_window.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I159 | segedit_fill_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I160 | segedit_frame.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I161 | segedit_pan_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I162 | segedit_pencil_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I163 | segedit_picker_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I164 | segedit_redo_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I165 | segedit_reset_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I166 | segedit_undo_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I167 | segedit_zap_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I168 | selected_and_recommended_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I169 | selected_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I170 | slider_frame.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I171 | small.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I172 | start_page_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I173 | temp.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I174 | transparency_anti_aliasing.png | 說明截圖（非按鈕圖示） | 自寫說明文字代替 |
| I175 | trouble_shooting_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I176 | two_color_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I177 | two_color_image.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I178 | type_logo.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I179 | type_logo_aa.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I180 | type_photo.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I181 | undo_dark.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I182 | up.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I183 | update_button.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I184 | vectorgfx.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I185 | vectorgfx_disabled.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I186 | vectorgfx_icon.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I187 | view_text.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I188 | vmde.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I189 | wpi_batch.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I190 | wpi_folder_open_plus.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I191 | wpi_open_in_explorer.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I192 | zap_demo.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I193 | zoom_button_to_fit.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |
| I194 | zoom_button_to_home.png | 功能圖示 | 自繪/文字按鈕對應（見下表分組） |

## 附表 C：說明檔主題（24 主題 / 109 檔）

| # | 主題 | 語言 | 檔數 | 我方 |
|---|---|---|---|---|
| H01 | app_overview.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H02 | main_view_overview.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H03 | table_of_contents.html | en | 1 | 自寫繁中說明主題對應/缺 |
| H04 | wizard_overview.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H05 | wp_adv_palette.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H06 | wp_adv_save.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H07 | wp_adv_segment.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H08 | wp_batch_settings.html | de,en,fr,it | 4 | 自寫繁中說明主題對應/缺 |
| H09 | wp_batch_summary.html | de,en,fr,it | 4 | 自寫繁中說明主題對應/缺 |
| H10 | wp_contour_smoothing.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H11 | wp_fixed_palette.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H12 | wp_image_type.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H13 | wp_load_batch.html | de,en,fr,it | 4 | 自寫繁中說明主題對應/缺 |
| H14 | wp_load_image.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H15 | wp_logo_aa_quality.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H16 | wp_logo_quality.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H17 | wp_make_background.html | en | 1 | 自寫繁中說明主題對應/缺 |
| H18 | wp_palette_mode.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H19 | wp_photo_detail.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H20 | wp_review.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H21 | wp_segedit.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H22 | wp_single_save.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H23 | wp_transparency.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |
| H24 | wp_wizard_mode.html | de,en,es,fr,it | 5 | 自寫繁中說明主題對應/缺 |

## 附表 D：翻譯（36 項）

- Qt 框架翻譯 `translations/qt_*.qm` 31 個：ar,bg,ca,cs,da,de,en,es,fa,fi,fr,gd,he,hr,hu,it,ja,ka,ko,lg,lv,nl,nn,pl,pt_BR,ru,sk,tr,uk,zh_CN,zh_TW。非應用 UI 翻譯，我方不需對應。
- 應用語言 5 種：English, Français, Deutsch, Italiano, Español（字串證據；切換會重啟）。我方僅繁體中文，偏離明示。
