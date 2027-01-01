# Writer 與 SuperPixel 證據彙總

> 原則：只萃取規格，不複製原版程式碼。每項確定/推定/查不到與證據位址見各子報告。
> 子報告：`writer-part-svg-eps-pdf-ai.md`、`writer-part-dxf.md`、`writer-part-superpixel.md`、`writer-part-palette-gui.md`
> 來源：`engine_project.dll.c` 偽C + `engine_project.dll`/`formats.dll`/GUI exe 反組譯與字串 + 官方 Samples 輸出檔只讀檢查。未執行原版程式。

## 1. 共通 ExporterSettings（確定，printState 標籤坐實）

| 欄位 | 語意 | 預設/備註 |
|---|---|---|
| cake_stack_mode | 0=逐 region 無複合、1=複合 holes、2=複合+依色分組 | 建構預設 2；官方樣本呈現 1；GUI 預設查不到 |
| eps_compatibility_mode | 1=完整運算子名、0=縮寫 (mt/ct/lt/np/cp/sc/er/lw) | 預設 1 |
| shape_stroking_mode | 0=同色描邊 0.09375、非 0=只填色 | 預設 1 |
| dxf_mode | 0=Lines+splines、1=攤平少線 (門檻 0.002)、2=攤平多線 (0.0005) | GUI 預設查不到；樣本為 1 或 2 |

- 尺寸：imSize = 節點座標最大值四捨五入；ptSize = trunc(im×72/dpi)，dpi 預設 72 故 pt=im。無邊距、無 clamp、無矩陣運算子（逐點烘焙變換）。
- 座標：SVG 用 im 原始座標 Y 向下；EPS/PDF/AI/DXF 用 `x'=ptW·x/imW, y'=(imH−y)·ptH/imH`（DXF 再除 72，見 §3）。
- 顏色：儲存序 B,G,R,A，輸出 RGB（byte×0.0039215689f）。全格式無 CMYK/gray/even-odd；holes 靠複合子路徑反向 + nonzero winding。
- 排序：writer 不排序；cake=2 依色首次出現序分組（組內索引遞增，會改繪製序）。背景無特殊處理，隱藏 shape 由 isShapeVisible 跳過。
- 精度：iostream 狀態機非 printf。座標 fixed+precision2（等效 %.2f）、RGB precision3；fixed 黏性使 PDF 首 region 顏色為有效數字 3（如 0.0784）、其後 %.3f（0.078）；EPS/AI 恆 %.3f；SVG hex %02x、opacity %0.2f（alpha>250 輸出字面 1.00）。
- include 門檻：SVG/PDF alpha>10 才輸出；EPS/AI alpha>50，且完全忽略 alpha 值（半透明變不透明）。

## 2. SVG / EPS / PDF / AI（確定為主，詳子報告）

| | SVG | EPS | PDF | AI |
|---|---|---|---|---|
| 檔頭 | XML 1.0 + SVG 1.1 DTD，無 Producer | PS-Adobe-3.0 EPSF-3.0、LanguageLevel 3、CreationDate=ctime | %PDF-1.4 + 二進位註解、Producer (VectorMagic.com) | PS-Adobe-3.0、Creator: GNU libplot 4.1、AI5_FileFormat 3 |
| 頁面盒 | width/height=pt、viewBox=im | BoundingBox=pt | MediaBox=im | BBox/HiRes/ArtSize/PaperRect=im |
| 路徑 | M/L/C + 單一 Z | moveto/lineto/curveto + closepath | m/l/c（無 h） | m/L/`␣␣C` |
| 填/描 | fill/stroke 屬性 | setrgbcolor + fill | rg+RG、f/b | Xa/XA、f/b |
| alpha | opacity | 忽略 | /Vmt<alpha> gs + ExtGState CA/ca（僅變更時輸出、初始假設 255） | 忽略 |
| holes | 同 d 多 M | 同 path 多 moveto | 同 path 多 m | u/*u 包裹、每子路徑各自 f、*U/U |
| cake=2 | <g id="#rrggbbaa"> | 路徑合併單次 fill | 路徑合併單次 f/b（顏色逐 region 重寫） | u/U 包裹 |
| 結尾 | </svg> | %%EOF（樣本缺，疑舊版產生） | 物件序 5,6,4,3,1,7,8,2；xref 0 9 但 trailer Size 寫死 10；不壓縮 | LB/EndLayer/PageTrailer/terminate×4/%%EOF，單一 Layer 1、M 10.43、w 0.09375 |

怪癖（確定）：PDF /R7（OPM 1）從不使用；AI PaperRect 缺空格（`0 0298 268`）；SVG 群組 id 以 # 開頭含 alpha；EPS 青色描邊輪廓模式呼叫端恆傳 false 不可達；全格式文字模式開檔（CRLF，PDF Length 受 tellp 影響樣本少 1）；AI 宣告 CMYK 但內容 RGB。

查不到：GUI 傳入 settings 預設、dpi 何時 ≠72、region 原始排序規則、cake 各值官方名稱。複合子路徑生成演算法未深挖（非 writer 本體）。

## 3. DXF（確定為主）

- 實體只有 LINE 與 SPLINE：engine 對 formats.dll 只 import 22 符號，實體寫入器僅 writeLine/writeSpline/writeKnot/writeControlPoint；無 LWPOLYLINE/POLYLINE/HATCH/填色。
- dxf_mode 攤平法：Bezier 取 t=0..1 共 30 點，累積二階差平方（像素系）超門檻（mode1: 0.002 / mode2: 0.0005）才保留點。官方 4 樣本全 LINE（1046/4892/1128/2430 條）。
- SPLINE：每段 cubic 一個，degree 3、knots [0,0,0,0,1,1,1,1]、4 control points、fit=0、flags=8（planar，非 closed/rational）、無權重；封閉靠端點重合。
- 圖層：`0` 層（ACI 250）+ `shape<N>` 補零至 numShapes 位數（8→shape0、13→shape00），header 全數預宣告（Transparency 宣告 11 層僅用 6）；cake=2 改 `color#RRGGBBAA`（色序推定）。圖層 62=7/370=100/6=CONTINUOUS；實體 62=256/370=-1/6=BYLAYER；無 420 true color。
- 檔頭：999 dxflib 2.2.0.0、$ACADVER=AC1015、$HANDSEED=FFFF 固定、$INSUNITS=4（mm）、$DIMEXE=1.25、$TEXTSTYLE=Standard、$LIMMIN=0,0；TABLES 序 VPORT/LTYPE(25)/LAYER/STYLE/VIEW/UCS/APPID/DIMSTYLE/BLOCK_RECORD；BLOCKS 三組空 block；OBJECTS 為 dxflib 預設字典群。
- 座標/格式：x'=x·ptW/(72·imW)、y'=(imH−y)·ptH/(72·imH)、z=0；dpi=72 時即 px/72 英吋量級，與 INSUNITS=mm 不一致（原版既有行為，勿修正）。%.16lf 去尾零保留一位小數、group code 右對齊寬 3、CRLF、handle 大寫 hex 遞增。
- 查不到：GUI 預設 mode、writeDimStyle 參數原值（樣本欄位可對照）、spline 反轉是否反序（推定不反）、dpi 是否可改（推定恆 72）。

## 4. SuperPixelSegmenter（確定：內部死路徑）

- DLL 內部無任何呼叫者：Segmenter::execute 全部分派只走 Pixel/SubPixel/PaletteFinder；objdump 全 .text 直接引用 0、VA 指標 0、RVA 僅 .pdata 與匯出表（序號 599–614，排除 vtable 間接）。屬對外匯出的預留 API；exe 端是否呼叫查不到（architecture.md 旁證為否）。主流程不實作不影響等價性。
- 無啟用條件：無 image_type/尺寸門檻；10 組 preset 參數全相同（lambda_f=0.01、use_connected_24=0、self_weight 0.1/0.01/1），無啟用旗標。
- 規格：execute = initialize(true) → mergeLoop → swapLoop → mergeLoop，各單趟貪婪、不含 spawnLoop、無 flatten 回寫。初始 SuperPixel = 既有 PixelMap segment 一對一（非 QuadTree/SLIC），經 rebuildSubPixelSegments + assignPaletteColors（最近 palette 色）+ buildSuperPixels（質心、鄰居表、FlowField affinity）。
- lambda_f 是乘數非門檻：delta = interior + affinity − 目前 cost + lambda_f×deltaNumSegments，≤0 再加 boundary 增量（反組譯坐實）；merge 接受 ≤0、swap/spawn 嚴格 <0；spawnLoop 硬編碼門檻 segmentCost/n < 0.15 跳過。與 SubPixel lambda_f=0.1 門檻語意完全不同。
- 查不到：use_connected_24_iteration 讀取點（推定未接線）、Shared 旗標語意、buildSuperPixels 後段統計、FlowField 由誰先 build。

## 5. 調色盤色票互動（確定為主；更正舊報告）

- 更正：舊「色票 28×26」是 Flatten quick-color 按鈕，非 Custom Palette。三套色票皆 QGraphicsView+Scene 自繪：
  - Custom Palette：24×24、pitch 26、8×3=24 格，view 210×80、scene 208×78，checker 20×20；右側 Add/Delete/Select 三顆 26×26 QToolButton（icon 16）。
  - Palette List：18×18、pitch 20、view 高 311、寬=捲軸寬+264+10；前 12 列高 28、第 13 列起高 48；預建 12 列×24 色；推薦單/雙箭頭 pixmap。
  - Flatten quick color：28×26×8 顆。
- Custom 互動：單擊選取、再點同格或空格取消；hover/選中框白底 pen 寬 3 灰 200/150、z0/z1；Add 新增白色、24 色停用；Delete 色數 ≤2 停用；Select 開 QColorDialog::getColor（options=1、空標題，取消不改）。
- 滴管無按鈕：選色自動進入，hover 即 live 改色、Ctrl 為 running average（計數夾 24）、放開 clearPressed、離頁 setNoSelection。
- List 互動：單擊套用（selectedSet→setPaletteFromList）、雙擊前進（"Double click to choose."）、Add Additional 上限 24 組、新增後捲到底、無刪除項目；手動編輯後選清單有覆寫確認對話框。
- vtable 證實：Custom 無雙擊/右鍵選單/Delete 鍵（press 不檢查 button，右鍵同左鍵選色）；色票/按鈕無 tooltip。
- Mode：Two=Fixed 2 色捷徑、Custom/Pick=Fixed 2–24 色、Unlimited/Flexible=獨立估色；引擎 API findPalettes/getPaletteColor/paletteImagePointer/resetPalette，ExporterSettings 無 palette 方法。
- 查不到：提示標籤切換時機、推薦箭頭 score 門檻、addPalette 參數 11、VmPaletteModeType 確切數值、滴管游標熱點。

## 6. 對實作的結論

1. PDF/AI/DXF writer 規格已足夠照證據實作（頁面盒、運算子、精度、怪癖皆確定）；僅 GUI 預設 settings（cake/dxf_mode）查不到，需明示選擇（建議對齊樣本 cake=1、dxf 攤平 mode）。
2. SuperPixel 不需實作（死路徑，確定）。
3. 色票互動規格已足夠實作 Custom/List/滴管；舊 28×26 尺寸需更正為 24×24（Custom）/18×18（List）。
