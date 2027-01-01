# 第八輪全方位審計（GUI 優先，1000+ 項）

日期：2027-01-01。原版 exe/DLL 未執行；證據（stylesheet 全文、反組譯、字串、DLL 偽C）對照 src/main_win32.cpp、src/engine.cpp。攻 audit7 未修正清單＋新域。
子報告：audit8-partA-newgui.md、audit8-partB-flow-buttons.md、audit8-partC-core.md。

## 統計

| 子域 | 比對 | 結果 |
|---|---:|---|
| A 新GUI域（stylesheet489/拆頁25/剪貼簿9/CurrentPalette6/Recommended11） | 540 | stylesheet 421套用68明示未套；拆頁18、剪貼簿7、CurrentPalette4、Recommended6 |
| B 精靈流程+表單按鈕再驗證（流程110/條件76/按鈕177） | 363 | OK342/部分20/缺口1；修正19組 |
| C 核心抽查（audit7複核440+新增275） | 715 | 一致622/證據不足29/推定偏離62/查不到2；本輪已修46 |
| **合計** | **1618** | GUI 903（≥700）、核心 715（≥300） |

## 本輪修正重點

GUI A：stylesheet 證實無 QCheckBox/QRadio/QCombo/QLineEdit/QList/QScrollBar/QMenu/QSpinBox 規則（原生即忠實）；有規則者 owner-draw 全套狀態機（漸層/checked orange/hover橘框/focus綠框/pressed位移/圓角分級/GroupBox/ProgressBar/zoom自繪/sidebar180/Help橘/Prompt漸層）。Batch拆三頁、進階19群拆三頁（調色盤/分割/平滑）、Export adv部分（完整拆分無證據明示）。剪貼簿預覽更正98x29歸屬錯誤→縮圖90x58、>2Mpx過大佔位、無圖停用整顆、WM_CLIPBOARDUPDATE。Review Current Palette色票區點擊回調色盤。Recommended移除Basic/Medium硬編碼（無setRecommendedWizardMode證據），改classifyImageEx+findPalettes決策樹動態。
GUI B：Load Next停用公式、extraTitles越界UB、批次下拉重疊、Compare放開重算、Saved Adv套用、結果已儲存旗標、調色盤雙擊、拆頁導覽接線、Working捲動保留、Help歷史/點穿、批次Timer劫持、Reset狀態同步等19組。
核心 C：cluster boundaryCost補齊公式、mergeLoop visited有向段對+統計即時轉移、pixelCost cache key含excludeSeg、分類器鏡射鄰居+BoundaryMask update8。preset僅filter_type/perturbation_range真未接；GM parent寫入者仍查不到 island no-op不擬合。

## 精靈流程結論

Load→Wizard Mode→Type→Transparency（僅alpha）→Color Mode→Palette（僅自訂、來源返回）→Quality→Working→Review→Export；Auto Skip直達Export Back回Review；Advanced三頁→Export Adv；Batch三頁Summary末頁停用。

## 未修正（老實講）

stylesheet 68項未套（ToggleGroupBox/ElidedLabel/LabelLink等）、Export adv/Bitmap完整拆分、Flatten Recommended、mnemonic Alt未接IsDialogMessage、combo彈出原生、非24/32bpp DIB無縮圖、Reset非完整原廠重置、疑難排解內容推定、Transparency flexible 2087 vs官方253、GM island。未Windows實機驗證。

## 驗證

zig -s交叉編譯exe通過；CLI Samples節點225/417/2087/245（官方128/381/253/280，Blending+10由cluster boundary公式證據造成不擬合回退）；ASAN抽查通過。
