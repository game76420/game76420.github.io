# 左側預覽區絕對證據（反組譯，未執行原版）

方法：objdump 反組譯 + PE import IAT slot 定位 Qt call site + .pdata 函式邊界
+ vtable 還原 + 字串 lea xref + .rdata double 常數讀取。位址為 VA（base 0x140000000）。

## 0. 最重要的結構事實（確定）
浮動控件**不是 move() 定位**（全 exe 只有一處 QWidget::move，在主視窗還原幾何
0x1400683bd）。MainView 本身掛了一個 **QGridLayout**（this+0x28），浮動框是
grid cell 內的子 widget，靠 alignment + spacer 定位。resizeEvent 不碰浮動框位置。

MainView 類別：ctor 0x14005c540–0x14006108a，vtable 0x14025abd0。
自有虛擬函式：mousePress 0x140061580、mouseMove 0x1400620a0、
wheel 0x140062280、resizeEvent 0x140062000、drawBackground 0x14005bc60。

## 1. MainView / QGraphicsView（ctor 0x14005c540）
| 項目 | 證據 | 強度 |
|---|---|---|
| 繼承 QGraphicsView，objectName `vm_main_view` | ctor call QGraphicsViewC2；字串 0x1400bf4b5 | 確定 |
| setRenderHints(1) = Antialiasing | 0x14005c856，edx=1 | 確定 |
| setDragMode(1) = ScrollHandDrag | 0x14005c870，edx=1 | 確定 |
| 水平/垂直捲軸 policy 皆 2 = AlwaysOff | 0x14005c88a / 0x14005c8a4，edx=2 | 確定 |
| setAcceptDrops(true) | 0x14005c8bb | 確定 |
| setMinimumSize(150,150) | 主視窗建構 0x14006c33b | 確定 |
| 無 setTransformationAnchor/setResizeAnchor/setAlignment 呼叫 | 全 exe 無此 import 使用 | 確定（用 Qt 預設 NoAnchor/置中） |
| 無 fitInView | 全 exe 無此 import | 確定（自寫 fit，見 §3） |
| scene 由外部傳入（ctor 第 4 參數），setScene 在 ctor 尾 0x1400603b8 | — | 確定 |

### 棋盤格背景（確定）
- ctor 載入 `:/Resources/checker.png`（0x14005c9c1）→ QImage → QBrush(QImage)
  （0x14005ca89）存 this+0x1d8。**不是 setBackgroundBrush**，是自繪：
- drawBackground 0x14005bc60：mode==10（拖放頁）或 this+0x238 旗標為真時直接 return；
  否則 painter->resetTransform() 後 fillRect(QRect(0,0,viewport寬,viewport高), checkerBrush)。
  即棋盤格以**視窗座標**平鋪、不隨縮放變大，填滿整個 viewport。
- checker.png 格子像素尺寸在 Qt 資源內，未解包 → 查不到（截圖約 12px 格，推定）。

### sceneRect / 圖片置中（確定）
- updateSceneRect 0x14005acd0 → 0x14005abf0：
  margin = (viewport尺寸 + 1 − m) × 0.5 / scale，其中 m = this+0x234
  （ctor 0x14005cb33 由字體度量高度寫入，約等於字高）；
  setSceneRect(QRectF(−margin, imageSize + 2×margin))。
  效果：圖片永遠可捲到置中，四周留白 = 半個 viewport。
- centerOn(imageSize × 0.5)：0x14005aa10，常數 0.5（0x1400bfd48），
  經 vtable+0x1e0 呼叫。recenter / fit 後都呼叫它。
- resizeEvent 0x140062000：依模式呼叫 updateSceneRect 或 segments 網格重排
  （0x14005c150：cell 120×120、欄數 = 寬/120），再呼叫基底 resizeEvent，
  必要時重套 zoom（0x14005b7f0）。**不重新 fit**（縮放比例保持）。

## 2. 浮動方向鍵 / recenter / fitzoom（確定）
結構：QFrame（this+0x38，sizePolicy Fixed/Fixed）+ QVBoxLayout（this+0x40，
sizeConstraint=3 SetFixedSize，margins 2,2,2,2）內含 QGridLayout（this+0x48，
水平/垂直 spacing 皆 1，0x14005d2c6/0x14005d2d5）。

Grid 位置（addWidget row,col，0x14005d2db–0x14005d3eb）：
```
        (0,1) up        (0,2) fitzoom
(1,0) left  (1,1) recenter  (1,2) right
        (2,1) down
```
圖示建立順序 up/down/left/right/recenter/fitzoom（字串 0x1400bf4da 起），
objectName `floating_icon_button`。訊號：stepUp/stepDown/stepLeft/stepRight、
setScaleToOne（recenter 槽名）、setScaleToFitAndRecenter（fitzoom）。

按鈕尺寸（FixedIconBtn helper 0x140019d80，確定公式）：
- 高 h = max(26, QFontMetrics::height() + 12)
- 寬 = h + 4；iconSize = (h−6) × (h−6)；focusPolicy=0、sizePolicy Fixed
- 預設字體下約 h≈29–30、寬≈33–34（推定，依字體）

定位：此框與 zoom 框、另一框（this+0x138）同在 VBoxLayout（this+0x30，
margins 0、spacing 10）內，依序 addWidget 對齊 0x44/0x84/0x24
（下+水平置中 / 垂直置中+水平置中 / 上+水平置中）；
該 VBox 放在 MainView grid 的 **(row=1, col=0)、alignment 0x81 = 左+垂直置中**。
→ 方向鍵群貼左緣、整組垂直置中，zoom 在其下（spacing 10）。與截圖一致。

## 3. zoom_slider（確定）
- QSlider 子類（this+0x90），objectName `zoom_slider`，parent=MainView
- setOrientation(2)=Vertical；setMinimum(0)；setMaximum(300)；
  setMaximumHeight(150)（0x14005d516–0x14005d562）
- 所在框 this+0x80 + QHBoxLayout（this+0x88）margins 左2 上5 右2 下5
  （0x14005d471–0x14005d495，setContentsMargins(2,5,2,5)）
- stylesheet：groove 寬 3、左右 margin 12、把手高 14 圓角 6（既有證據）
- **縮放對應（對數，確定）**：scale = exp(value/300 × 4.787491742782046 − 1.6094379124341003)
  常數在 0x1400bfd50/58/60；即 value 0→0.2×、300→24×（4.787=ln120、1.609=ln5）。
  反算 value = (ln(scale)+1.6094379) × 300 / 4.7874917（0x14005ae49 起）。
- setScale 0x14005ad80：clamp scale 到 [0.2, 24]（常數 0x1400bfd80/78），
  resetTransform + scale(s,s) + updateSceneRect + centerOn(目前中心) + update；
  旗標為真時同步 slider 值（blockSignals 包住）。
- fit（setScaleToFitAndRecenter）0x14005aec0：
  scale = min((viewport寬+1−m)/image寬, (viewport高+1−m)/image高)，m=this+0x234
  （字體高度量），再 setScale + centerOn(圖片中心)。
  **沒有額外 margin 百分比**，只扣 m（約一個字高）。
- 100%（setScaleToOne）0x14005ae90：setScale(1.0) + centerOn。
- 初始：ctor 尾 setScale(1.0) + centerOn（0x140060556 起）。

## 4. 圖層浮動開關（確定）
- 框 this+0x178，放在 MainView grid **(row=2, col=0)、alignment 0x41 = 左+底**
  → 貼左下角（grid margins 見 §8）。與截圖一致。
- 內容順序：Bitmap (B) / Segments / Vector (V) 三顆 floating_layer_button
  （pressed 切到該層、released 回到 base 層，訊號字串 0x1400bf7bc 起）+
  Paths QCheckBox（字串 0x1400bf7ab）；另有可見性 checkbox 組
  （setBitmap/Fills/Segmentation/PathsVisible）。
- 框 margins 2,2,2,2、spacing 1（既有證據）；按鈕尺寸由文字/字體決定，
  無 setFixedSize 立即數 → 確切像素查不到。

## 5. drag_and_drop_target（確定）
- `:/Resources/drag_and_drop_target.png`（0x1400bf490）→ QGraphicsPixmapItem
  （this+0x278），pos(0,0)，加入 QGraphicsItemGroup（this+0x268）。
- 其 pixmap 尺寸存 this+0x2b0，作為拖放模式（mode 10）的 scene 尺寸
  （fit/center 都用它）。**虛線框是圖片本身**，不是程式畫的框；
  圖片像素尺寸在 Qt 資源內 → 查不到（截圖比例約 450×440，推定）。
- 文字 QGraphicsTextItem（this+0x298）：setTextWidth(450.0)（0x140060444，
  常數 0x1400bfda0），內容 `Drag and drop<br>your image here`，
  HTML 樣式 `<div style="font-size: 36px; margin-bottom: 5px"><font color='#bebebe'><center>`
  （0x14005bf60），pos(0, 196)（常數對 0x1400bfdb0），zValue 10.0。
- 整組 addItem 到 scene（0x1400604e7）。置中靠 centerOn(pixmap尺寸×0.5)。

## 6. status_bar（主視窗建構 0x14006bfc4 起，確定）
- QStatusBar objectName `status_bar`，setStatusBar（0x14006c285）。
- addPermanentWidget（stretch=0，靠右）依序：`v1.21` 標籤、
  `<a href="https://vectormagic.com">https://vectormagic.com</a> ` 連結標籤、
  空標籤（zoom 百分比，updateZoomMessage(qreal) 槽，0x14006c341）。
  永久區顯示順序為加入順序的左→右，截圖右下為「100% 網址 v1.21」，
  故實際加入順序與顯示對應屬推定（標籤成員歸屬未完全還原）。
- addWidget（靠左，stretch=0）：資訊標籤（this+0x50）。
- 四個標籤 objectName 皆 `padded_label`（stylesheet 左右 margin 5px）。
- 高度無 setFixedHeight → 由字體/QStatusBar 預設決定，確切像素查不到。

## 7. Trial 框（確定存在與位置）
- 框 this+0x1a8，MainView grid **(row=0, col=0)、alignment 0x21 = 左+上**
  → 貼左上角。內容：標籤 `Trial Version (No Saving)`、
  按鈕 `Buy Full Version`（purchaseLicenseButtonRepeater）、
  `Activate Software`（showRegistrationDialog）（字串 0x1400bf96a 起）。
- 我們不做授權功能，可省略或放佔位；位置證據如上。

## 8. 主視窗 layout（確定/推定）
- MainView grid（this+0x28）margins：左5 上5 右5 下(m+5)，m=this+0x234
  字體高度量（0x14005fca4–0x14005fcc2，setContentsMargins(5,5,5,m+5)）；
  spacing 0。浮動框距預覽邊緣 5px（下緣多一個字高，避開狀態列方向）。
- grid 內容：(0,0) Trial 左上、(1,0) 導覽+zoom 左中、(2,0) 圖層左下、
  (1,2) 另一 VBox（spacing 15，含分割編輯框 this+0x98）右中、
  (1,3) 框 this+0xf8 右中；spacer：col4 三列水平 expanding、
  row3 三欄垂直 expanding（0x14005fd6e 起）→ 中間大面積留給圖片。
- sidebar 固定寬 357、MainView 最小 150×150、主視窗最小寬 864（既有證據）；
  central_widget 內 sidebar 與 MainView 的 layout 型別/spacing 本輪未定位到
  組裝 call site → 查不到（推定 QHBoxLayout spacing 0，預覽吃剩餘寬）。
- 底部導覽列（sidebar 內）在既有證據：control_flow_button 三顆，
  高度無立即數（字體推算）→ 確切像素查不到。

## 給實作的對照清單（左側照此做）
1. 預覽填滿左側，棋盤格以視窗座標平鋪全域（不隨 zoom 放大），拖放頁不畫棋盤格。
2. 圖片置中；fit = min(可用寬/圖寬, 可用高/圖高)，可用尺寸只扣約一個字高；
   zoom 範圍 0.2×–24× 對數滑桿 0–300，滑桿高上限 150。
3. 左緣垂直置中：方向鍵十字（上/下/左/右，中心 recenter，右上 fitzoom，
   按鈕約 34×30、間距 1），其下 10px 是垂直 zoom 滑桿框。
4. 左下角圖層框：Bitmap(B)/Segments/Vector(V) 按鈕 + Paths checkbox，距邊 5px。
5. 左上角 Trial 框（可省略）。
6. 拖放頁：虛線框圖置中，框內下方 36px 灰字 #bebebe 兩行置中文字，寬 450。
7. 狀態列：左資訊、右 zoom% + 網址 + 版本，標籤左右 margin 5。
