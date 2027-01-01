# 調色盤色票互動規格（Palette Selection / Custom Palette / Suggested Palettes）

> 只萃取規格，不複製程式碼/圖示；未執行原版程式。
> 來源：GUI exe strings / objdump IAT call site 立即數 / Qt meta-object 字串與 vtable、
> 既有 gui-pages-basic/advanced、gui-missing-pages、gui-gap-inventory（palette 段落已先讀，避免重複）、
> engine_project.dll.c 的 VmController/VmVectorizationSettings 方法名。
> 每項標 **確定 / 推定 / 查不到** + 證據（字串 file offset、signal 名、call site 位址）。
> 位址皆為 exe VA（ImageBase 0x140000000）。

## 0. 重要更正（先讀）

| 項目 | 結論 | 證據 |
|---|---|---|
| 「色票 28×26」**不是** Custom Palette 色票 | **確定**：28×26 是 Flatten 頁 quick-color 按鈕（8 顆，pixmap 20×22，setFixedSize(28,26) @0x140023f52-61，預設色字串 `#000000,#ff0000,#00ff00,#0000ff,#808080,#ff00ff,#ffff00,#00ffff` @file 0xb80d0）。既有報告把 flatten 控件（0x140023670）誤標為 Custom Palette，需更正。 | call site + 字串 |
| Custom Palette 色票 | **確定**：24×24，pitch 26，8 欄×3 列=24 格（見 §2） | ctor 0x140016a70 |
| Palette List 色票 | **確定**：18×18，pitch 20，每列一組 palette（見 §4） | ctor 0x140013db0 |
| 兩者皆非 QListWidget/QGridLayout 色票 | **確定**：皆 QGraphicsView+QGraphicsScene+QGraphicsRectItem/PixmapItem 自繪；只有 flatten quick color 與 Review 的 ColorPalette 用 QGridLayout | IAT: QGraphicsViewC2/QGraphicsSceneC1/QGraphicsRectItemC1 |
| 名稱 | **確定**：基本頁標題 Suggested Palettes / Custom Palette（字串 @0xc4137/0xc414a）；內嵌說明稱 Quick Palettes / Custom Palette。同一控件兩種叫法。 | strings + help HTML |

控件類別（meta-object 字串，確定）：
`CustomPaletteWidget`（含 colorSelected/colorDeselected/addColor/deleteSelectedColor/pickSelectedColor/
setSelectedColor/setNoSelection/setHoveredColor/setSelectedColorTo/setPressed/clearPressed/updateView）、
`CustomPaletteView`（cellClicked/cellHovered）、
`CustomPaletteListWidget`（selectedSet/updateButtonEnabled/addedEntryToPaletteList/updateView/addPalette/
setSelectedPalette/setHoveredPalette）、`CustomPaletteListView`（cellClicked/cellDoubleClicked/cellHovered）、
`ColorPickerView`（resetColors/setSampleColor/setReferenceAndSampleColor/setReferenceColor）、
`PaletteSwatchItem`、`ColorPalette`（clicked/updateView）、`ColorSwatch`。

架構（確定）：Widget 為 QFrame，內含 View（QGraphicsView 子類）+ 按鈕/標籤；
Widget ctor 做全部 connect（Custom: 0x1400187d0；List: 0x140015680），
View ctor 建 scene/items（Custom: 0x140016a70；List: 0x140013db0）。

---

## 1. Palette Selection 頁面組成

| 項目 | 規格 | 判定/證據 |
|---|---|---|
| 基本頁（wp_fixed_palette.html） | 上：Custom Palette；下：Suggested/Quick Palettes 清單 + Add Additional Palette 按鈕 + 「Double click to choose.」斜體說明 | 確定：字串 @0xb71b0/0xb71df；help HTML @0xe1186 起 |
| 進階頁（wp_adv_palette.html） | Color Mode（Pick the Colors / Flexible Colors radio）+ Palette Selection（Custom 色票 + Compare/Revert）+ Palette Generation（Number of Colors、Color Sensitivity Low/Medium/High、Use Anti-Aliasing Engine、Auto-Update Palette） | 確定：字串 @0xc4160 起、gui-missing-pages §4；help @0x23f842 |
| Compare | 按住顯示「每像素 round 到最近 palette 色」的圖，放開還原；tooltip `Compare the chosen palette to the image`；pressed→showPaletteImage、released→hidePaletteImage；paletteChanged→updateComparePaletteButtonState | 確定：connect 字串 @0xc41b0-0xc4230 |
| Revert | tooltip `Revert all manual edits to the palette`；clicked→revertPaletteEdits；paletteCustomized(bool)/paletteSetFromList(bool)→setEnabled（有手動編輯才啟用，推定） | 確定（connect）；啟用條件推定 |
| 覆寫警告 | 手動改過 palette 後再選清單 palette 會跳確認：`You have made changes to the palette. Are you sure you want to overwrite them?` / 標題 `Overwrite Palette Edits?` | 確定：字串 @0xb9948/0xb9997，xref 0x140037783 |

## 2. Custom Palette 色票格

### 2.1 尺寸/排列

| 項目 | 規格 | 判定/證據 |
|---|---|---|
| 排列 | 8 欄 × 3 列 = 24 格預建（對應上限 24 色） | 確定：ctor 雙迴圈 x=3..185 step26（cmp 0xd3）、y=3..55 step26（cmp 0x51）@0x140017a44-68 |
| 色票外框 rect | 24×24，左上 (1+26·col, 1+26·row)；間距 2 | 確定：QGraphicsRectItem(x,y,24.0,24.0) @0x14001724a，常數 24.0 @0x1400b8c30 |
| 棋盤格底 | checker.png 縮放 20×20，置於 (3+26·col, 3+26·row)，z=2；顏色以半透明疊在棋盤上（PaletteSwatchItem 自繪，brush 色欄位由 updateView 寫入） | 確定：scaled(20,20) @0x140017126、setPos/setZValue(2.0) @0x14001797a/9b1；自繪細節推定 |
| View 固定尺寸 | QGraphicsView setFixedSize(210,80)；sceneRect (0,0,208,78)；水平/垂直捲軸皆 AlwaysOff(1) | 確定：@0x140017dd9（210,80）、setSceneRect @0x14001718a、scrollbar policy @0x140017199/a8 |
| 顯示格數 | 只顯示目前 palette 色數的格，其餘 setVisible(false)；上限截斷 24 | 確定：updateView 0x1400162f0 迴圈 i<numColors 且 i<24（cmp 0x18） |
| 右側按鈕欄 | Add / Delete / Select（palette_picker）三顆 QToolButton 直排，26×26、icon 16×16、setAutoRaise(false)、toolButtonStyle=0（icon only）、stylesheet `QToolButton {padding: 0px;margin: 0px;}`、focusPolicy=0（NoFocus） | 確定：@0x140016eb2-17074；icon 字串 add_color/delete_color/palette_picker.png @0xb74c6/b74e0/b7500 |
| 左側預覽 | ColorPickerView（reference/sample 雙色預覽，80×45 或 41×80 依方向參數，checker 背景 brush） | 確定：ctor 0x1400166f0 setFixedSize(80,45)/(41,80)；哪個方向用哪個推定 |
| 底部提示標籤 | 初始文字 `Select a color above to change it.`，wordWrap，固定寬高依字體量測；選色後應切換為 `Click in image to set the color (ctrl-click to blend).` | 前者確定 @0x140017a92；後者字串存在 @0xb756b 但 xref 查不到（可能經 tr() 間接），切換時機**推定** |
| Layout | 外層 QVBoxLayout(spacing3,margins0)；上排 QHBoxLayout(spacing3)：ColorPickerView + 色票 View + 按鈕欄 QFrame(寬26,高 max(80,84)) 內 QVBoxLayout(spacing1)：Add/Delete/Select + stretch；下：提示標籤。sizeConstraint=2（SetFixedSize） | 確定：@0x140017c09-17dc8 |

### 2.2 點選/hover/選中框

| 項目 | 規格 | 判定/證據 |
|---|---|---|
| 事件覆寫 | View 只覆寫 mousePress / mouseMove / leaveEvent；mouseRelease、mouseDoubleClick、keyPress、contextMenu 皆為 QGraphicsView 基底 thunk（無自訂） | 確定：vtable @0x14025e6b0 slot19=0x140015ca0、22=0x140015cc0、29=0x140015ce0，其餘為 Qt thunk |
| cell index 計算 | index = col + row·8，col=floor(x/26)、row=floor(y/26)；col==8 且 row≠2 時夾到 7（右緣容錯） | 確定：0x140015be0 除法魔數 + cmp 8/2 夾值 |
| 按下（任意鍵，含右鍵） | mousePress 不檢查 button，直接 emit cellClicked(index) → setSelectedColor(index)。即右鍵也會選色，無右鍵選單 | 確定：0x140015ca0 無 button 檢查；connect cellClicked→setSelectedColor @0x140018984 |
| 單擊選取 | 選中：selected=index，emit colorSelected(QColor)（→ 進入滴管模式 + ColorPickerView.setReferenceAndSampleColor），Delete 啟用（色數>2 時）、Select 啟用 | 確定：setSelectedColor 0x1400165c0；connect @0x1400189dc/16b61 |
| 再點同一格 = 取消選取 | 點已選中格、或點超出色數的空格（index≥numColors 或 <0）：selected=-1，emit colorDeselected（→ 離開滴管模式 + resetColors），Delete/Select 停用 | 確定：0x1400165c0 比較分支 @0x1400165e9-603 |
| 雙擊色票 | 無專屬行為（等於兩次單擊：選取→取消） | 確定：mouseDoubleClick 未覆寫（vtable slot21=基底） |
| hover | mouseMove emit cellHovered(index) → setHoveredColor：存 hovered 並 updateView；leaveEvent emit cellHovered(-1) | 確定：0x140015cc0/ce0、setHoveredColor 0x1400166e0 |
| hover 框 | 白 brush + pen 寬 3、灰 (200,200,200)，z=0，僅 hovered 格 visible | 確定：ctor 第一組 rect @0x140017200-7534（pen 色常數 @0x1400b8c40、寬 3.0 @0x1400b8c48）；updateView 以 hovered 欄位切 visible @0x14001644d |
| 選中框 | 白 brush + pen 寬 3、灰 (150,150,150)，z=1，僅 selected 格 visible（比 hover 深） | 確定：ctor 第二組 rect @0x140017542-7829（pen 色 @0x1400b8c50）；updateView @0x140016412 |
| tooltip | 色票無 tooltip（QGraphicsItem::setToolTip 全 exe 僅 1 處 @0x140004164，非 palette；按鈕亦無 setToolTip call site） | 確定（無證據即無此功能） |
| 鍵盤 | 無 Delete/方向鍵操作：View 與 Widget 的 keyPress/keyRelease 皆基底；按鈕 focusPolicy=NoFocus；無 QShortcut 連到 palette slot | 確定：vtable slot24/25 基底 thunk；setFocusPolicy(0) @0x140016af7/c52 |
| 游標 | 色票區未設自訂游標（setCursor call site 不在 palette ctor） | 確定 |

### 2.3 Add / Delete / Select 按鈕

| 按鈕 | 訊號對應 | 行為 | 判定/證據 |
|---|---|---|---|
| Add（add_color.png） | clicked(bool)→addColor() @0x140018898 | 尾端新增一色，預設**白色**（QColor spec=1, 全 ff）；色數==24 時按鈕停用（updateView 尾 setDisabled(numColors==24) @0x140016558）；新增後不自動選取（推定：addColor 無 setSelected 呼叫） | 確定；不自動選取推定。實作 0x140015f60→settings addColor 0x140059230（guard num≤24，UI 先擋） |
| Delete（delete_color.png） | clicked(bool)→deleteSelectedColor() @0x1400188c3 | 刪除選中色（後色前移），隨後 setSelectedColor(-1) 取消選取；初始停用；選取時色數≤2 則停用（最少保留 2 色） | 確定：0x1400166b0、初始 setDisabled(true) @0x140016cd1、條件 @0x140016684（cmp 2） |
| Select（palette_picker.png） | clicked(bool)→pickSelectedColor() @0x1400188ef | 開 QColorDialog::getColor(目前色, parent=this, title=空字串, options=1)；options=1 即 ShowAlphaChannel（推定，Qt enum）；取消（invalid 色）不改；確定則 setPaletteColor(selected, 新色) 並 emit colorSelected 更新預覽 | 確定：0x1400161e0，getColor call @0x14001624f，stack options=1；全 exe 僅 2 處 getColor（另一處 flatten pickColor @0x14001dd29） |
| 按鈕狀態同步 | paletteChanged()→updateView() + updateButtonStatus() | 任何 palette 變更重繪色票並刷新按鈕啟用 | 確定：connect @0x140018928/951 |

說明文件對照（確定，help HTML）：「Colors may be selected by clicking on them. Once selected,
a color may be changed or deleted.」三按鈕說明與上表一致；對話框支援 RGB / HSI 模型（Qt 標準對話框）。

## 3. 滴管取色（Eye Dropper）流程

Custom Palette **沒有** Eye Dropper 按鈕（那是 Flatten 頁的 wide_button，見 §6）；
滴管是選色後自動進入的模式：

| 步驟 | 規格 | 判定/證據 |
|---|---|---|
| 進入 | 選中一色 → colorSelected → 主視圖 enterPalEyeDropperMode()；取消選取/離開精靈頁 → colorDeselected/leavingPaletteWizardPage → leavePalEyeDropperMode()/setNoSelection() | 確定：connect @0x1400189dc/a0b/b20 |
| hover 影像 | 主視圖 emit palEyeDropperHover(QColor,bool ctrl) → 同時 setSampleColor（預覽 sample 色）+ setSelectedColorTo（即時把選中色改為 hover 色，live preview） | 確定：connect @0x140018a41/a93，同一 signal 兩 slot |
| 按下影像 | palEyeDropperPress(QColor,bool) → setSampleColor + setPressed（記錄 pressed 狀態/色） | 確定：connect @0x140018a6a/ac2 |
| 放開影像 | palEyeDropperRelease(QColor,bool) → clearPressed() | 確定：connect @0x140018af1 |
| Ctrl 混合 | bool 參數 = Ctrl 是否按下；Ctrl 時計算 running average（移動平均）色：新色 = 舊色·(n/(n+1)) + 取樣·(1/(n+1))，計數上限夾 24；非 Ctrl 直接覆寫並重置計數=1 | 確定：setSelectedColorTo 0x1400160f0、平均實作 0x140015f80（alpha/R/G/B 分別平均，cmp 0x18 夾值）；help「Holding Ctrl…running average color」 |
| 寫入引擎設定 | 每次 hover/press 更新即呼叫 settings setPaletteColor(selected, color)，並標記 paletteCustomized（customized 旗標=1）→ 觸發 paletteChanged 重繪 | 確定：0x140056ab0 寫入 + 旗標 @0x140056ae9 |
| 未選色時 | 滴管不作用（setSelectedColorTo 先檢查 pressed 旗標、selected 範圍） | 確定：0x1400160f6-12d |
| 游標形狀 | 主視圖滴管游標：colorpicker.png 資源存在（@0xbe27d 另一引用）；實際 setCursor call site 在主視圖（0x14005bxxx 群），熱點/尺寸查不到 | 推定/查不到 |

## 4. Palette List（Suggested / Quick Palettes）

### 4.1 尺寸/排列

| 項目 | 規格 | 判定/證據 |
|---|---|---|
| 容器 | QGraphicsView+Scene；水平捲軸 AlwaysOff(1)、垂直捲軸 AlwaysOn(2) | 確定：@0x140013ecb/eda |
| View 固定尺寸 | 高 311（0x137）；寬 = 垂直捲軸寬 + 264 + 10（264 為欄位常數 @0x1400b87d8，240 為色票區寬欄位） | 確定：setFixedSize @0x14001512f-13c；既有報告「寬查不到」可更正為此公式 |
| 列高 | 前 12 列高 28；第 13 列起高 48（scene 高 = max(308, 依列數計算)；欄位 0x58=308） | 確定：row top/height 函式 0x140013500/13550、index 函式 0x1400133e0（y≤335 除以 28，之後 12+(y-336)/48） |
| 每列內容 | 一組 palette 的全部色票橫排：18×18、pitch 20、x=1+20·i（i 模 240 換行，y 列內 +5 起、換行 +20），checker 底 18×18（z=1.5），色票 rect z=2（推定，依 setZValue 順序） | 確定：ctor 內迴圈 @0x140014871-8fb（18.0 @0x1400b8818、step 0x14）；z 值部分推定 |
| 預建量 | 12 列 × 24 色 item 預建，updateView 依實際 palette 數/色數切 visible 並填 brush | 確定：ctor 外迴圈 cmp 0xb（12 列）；updateView 0x1400139a0 |
| 推薦箭頭 | 每列右側（x=-27 偏移處）pixmap：play.png（單箭頭）/ 2rightarrow.png（雙箭頭）/ 空，依該 palette score 門檻切換；help：單/雙箭頭表示程式認為最可能正確 | 確定：字串 @0xb7200/b7215、setPixmap 切換 @0x140013c18-13ce3、setPos(-27.0) @0x140014d68；score 門檻常數查不到（float @0x1400b87c0 未解） |
| 列外框 hover | 白 brush + pen 寬 5、灰 (200,200,200)，rect (-2, 列top+2, 244, 24)，z=0，初始 invisible | 確定：ctor @0x140014018-4335（pen 寬 5.0 @0x1400b8800） |
| 列外框選中 | 白 brush + pen 寬 5、灰 (150,150,150)，同 rect，z=1，初始 invisible | 確定：ctor @0x140014337-45a7；setSelectedPalette 切 visible @0x140013800（向量 0x90）、setHoveredPalette @0x1400138e0（向量 0x78） |
| 底部區 | QHBoxLayout：Add Additional Palette 按鈕（helper 0x14001a210 建）+ 「Double click to choose.」標籤（RichText、wordWrap）；layout spacing3、addSpacing(6) | 確定：@0x140013e8d/14f04/15026-150ef |

### 4.2 互動

| 項目 | 規格 | 判定/證據 |
|---|---|---|
| 事件覆寫 | mousePress / mouseDoubleClick / mouseMove / leaveEvent 自訂；key/context 基底（無鍵盤、無右鍵選單；press 不檢查 button，右鍵同左鍵） | 確定：vtable @0x140260590 slot19/21/22/29 = 0x140013490/4e0/4b0/4d0 |
| 單擊列 | cellClicked(index)→setSelectedPalette(int)：高亮選中框 + emit selectedSet(int) → settings setPaletteFromList(int)（把該 palette 複製為目前 Custom Palette） | 確定：connect @0x140015969/9d3；setSelectedPalette 0x140013800 尾 emit selectedSet @0x14007c8b0 |
| 雙擊列 | cellDoubleClicked(index)→processNextPress()：等同按 Next 前進精靈（「Double click to choose.」）；單擊已先套用 palette，雙擊是確認前進 | 確定：connect @0x140015a8a；processNextPress 語意推定（主視窗 slot） |
| hover 列 | cellHovered(index)→setHoveredPalette(int)：hover 框跟隨；leave → -1 清除 | 確定：connect @0x1400159a2、0x1400134d0 |
| 手動編輯後 | paletteCustomized()→setSelectedPalette()（無參數版，清除清單選中高亮，表示目前 palette 已非清單原樣） | 確定：connect @0x140015a0d；清除語意推定 |
| Add Additional Palette | clicked(bool)→addPalette()：要求再算一組 palette（numPalettes+1，上限 24 組，參數含 11 的 findPalettes 呼叫 0x1400394e0），按下後按鈕停用，算完 paletteListSelectionMade/taskShowProgressNotification→updateButtonEnabled 恢復（numPalettes>23 保持停用） | 確定：0x140013770（cmp 0x17）、updateButtonEnabled 0x1400137d0、connect @0x14001593a/a4b；參數 11 意義查不到 |
| 新增後捲動 | addedEntryToPaletteList→updateView 後垂直捲軸捲到底（setValue(maximum)） | 確定：0x140013d60 |
| 初始組數 | 進頁先算 12 組（help：only the first twelve Quick Palettes are populated）；每組色數遞增（updateView 內迴圈上限隨列號增加，推定為 2..13 色之類） | 確定（12 組）；每組確切色數推定 |
| 刪除 palette | 無刪除清單項目的 UI/slot（meta 無 deletePalette） | 確定 |

與 help 的出入（確定）：help 說「Clicking on one of these palettes copies that palette to the
Custom Palette view」——與單擊套用一致；雙擊前進是 help 未寫、由標籤+connect 證實的現行行為。

## 5. Palette Mode 切換與引擎影響

| 模式 | GUI 入口 | 引擎對應 | 判定/證據 |
|---|---|---|---|
| Two Colors | 基本頁選擇項（two_color_image.png） | Fixed palette 且色數=2 的捷徑（help 明言 shortcut） | 確定：字串 @0xb6d71、help @0xdcb74 |
| Custom Colors / Pick the Colors | 基本頁選擇項（fixed_palette_alt.png）；進階 radio 第一項 | VmPaletteModeType=Fixed：只用指定 palette（2–24 色）分割；palette 編輯（add/delete/setColor）即時寫入 VmVectorizationSettings 的 palette 向量並標 customized | 確定：字串 @0xb6e09/c4160、help Fixed Palette 段；settings 寫入 @0x140056ab0 |
| Unlimited Colors / Flexible Colors | 基本頁選擇項（flexible_palette_alt.png）；進階 radio 第二項 | Flexible：每形狀獨立估色、色數不限、適合漸層；Palette Selection/Generation 控件停用（help：no further options） | 確定：字串 @0xb6ea0、help @0x23f999 |
| 切換訊號 | RadioGroup buttonChanged(int) / batch indexChanged(int) → setPaletteMode(int)；settings emit paletteChanged 等 | 確定：字串 @0xc3d0c、meta setPaletteMode(VmPaletteModeType) |
| 列舉值 | GUI settings 側 VmPaletteModeType 與字串 No palette / Fixed Palette / Flexible Palette 三值對應（@0xbbb68/7e/8c）；engine 分類字串映射："2"→0、"3".."12"→1、"13"→2（色數字串→mode，engine_project.dll.c:59661 起） | 前者推定（順序對應）；後者確定（.c 原文）。確切 enum 數值定義查不到 |
| 引擎 API（palette 相關） | VmController::findPalettes(settings,int,int)、needsToFindPalettes、getPaletteColor(int,int,VmColor&,float&)、paletteImagePointer/Width/Height（Compare 圖）、VmVectorizationSettings::resetPalette（清空 palette、色數重置 2）；ExporterSettings 無 palette 方法（僅 shape 可見性/undo） | 確定：exe import mangled 名 @0x27cc96 起；.c:87540 resetPalette |
| GUI settings API | clearPaletteList / setPaletteColor / setPaletteListColor(num_colors,index,color,score) / addColor / deleteColor / addPalette(emitChange) / setPaletteFromList / revertPaletteEdits / setAdvNumColors / setAdvColorSensitivity / setAdvUsePaletteAa / advUpdatePalette | 確定：meta 字串 @0x252b40 起 |
| Palette Generation 影響 | Number of Colors / Color Sensitivity / Use AA Engine 改變 → advancedSettingsChanged → Auto-Update 開啟時 timeout→advUpdatePalette 重算 palette；關閉需手動（推定） | 確定（connect @0xc42e2 起）；手動觸發方式查不到 |

## 6. 對照：Flatten / Review 的色票（避免再混淆）

| 控件 | 規格 | 判定/證據 |
|---|---|---|
| Flatten quick colors（0x140023670） | Eye Dropper（colorpicker.png）+ Select Color（palette_picker.png）兩顆 wide_button_99（objectName，min-width 90 推定）；8 顆 quick color 按鈕 28×26、icon pixmap 20×22、QButtonGroup idClicked→setFromQuickColor；hex 標籤 courier 字體、初始 `#ffffff`；grid hSpacing3/vSpacing1、columnStretch(4,1) | 確定：@0x140023670-24095；wide_button_99 寬度值查不到 |
| Flatten 滴管 | Eye Dropper 按鈕 clicked→setEyeDropperMode(bool)（toggle，推定 checkable）→eyeDropperModeChanged→主視圖 setFlattenEyeDropperMode；hover→setSampleColor、press→（同 hover 處理）、release→setReferenceAndSampleColor（放開才確認，推定） | 確定（connect @0x14002376f-39c6）；toggle/checkable 推定 |
| Review Current Palette（ColorPalette 0x140022c50） | QGridLayout spacing3/margins0、checker 背景、游標 CursorShape=13（PointingHand，推定）；clicked→clickPalette（跳回 palette 頁，推定）；標籤 `Current Palette (change):` linkActivated | 確定：@0x140022c50-23564；游標 enum 推定 |
| ColorSwatch（分割編輯工具列） | clicked/updateView；與 palette 頁無關 | 確定：meta @0x249a88 |

## 7. 查不到 / 未證實清單

- 提示標籤兩段文字的切換時機（`Click in image…` 無 xref，推定選色後切換）。
- 推薦箭頭 score 門檻常數、每組 Suggested palette 的確切色數序列。
- addPalette 呼叫參數 11 的意義（推定目標色數或批次量）。
- QColorDialog options=1 是否 ShowAlphaChannel（Qt enum 推定）；對話框標題為空字串（確定）。
- 主視圖滴管游標圖示尺寸/熱點；Compare 圖的實際渲染（paletteImagePointer 引擎側）。
- VmPaletteModeType 三值確切數值；wide_button_99 的 min-width 數值。
- 色票/按鈕 tooltip：無證據，判定不存在（非查不到）。
- 鍵盤 Delete/方向鍵、右鍵選單：vtable 證實不存在（非查不到）。
