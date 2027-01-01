# DXF Writer 規格萃取（engine DxfWriter + formats.dll/dxflib）

> 方法：只萃取規格與數值，不複製原版程式碼。證據來源縮寫：
> - **[C]** `~/workspace/user/files/engine_project.dll.c`（Hex-Rays 偽 C，行號為該檔行號；參數順序經反編譯扭曲，語意以呼叫關係＋符號表交叉確認）
> - **[E]** `engine_project.dll` import/export 符號表（objdump）
> - **[F]** `formats.dll` export 表／strings／objdump 反組譯（dxflib 2.2.0.0）
> - **[S]** 官方樣本 `Samples/Sample Output/*.dxf` 4 檔實測（只讀解析 group code/value 配對）
> - **[X]** 同安裝包 `Vector Magic.exe` 介面字串（補充證據，僅用於 mode 選項名稱）
> - **[A]** `architecture.md`、`core-gap-inventory.md` 既有盤點
>
> 每項標 **確定**（多源互證或直接數值）／**推定**（單源＋推理）／**查不到**。

---

## 0. 結論速覽

| 項目 | 規格 | 判定 |
|---|---|---|
| 實體類型 | 只有 `LINE` 與 `SPLINE` 兩種；**無** LWPOLYLINE/POLYLINE/HATCH/SOLID/填色 | 確定 [E][S] |
| 預設樣本輸出 | 4 檔全 LINE（1046/4892/1128/2430 條），無 SPLINE | 確定 [S] |
| SPLINE 形態 | 每段 cubic Bezier = 1 個 SPLINE：degree 3、8 knots `[0,0,0,0,1,1,1,1]`、4 control points、0 fit points、flags 8（planar，非 closed/rational）、無權重 | 確定 [C][F] |
| 封閉 | 無封閉旗標；區域邊界逐段輸出，靠端點重合隱含封閉，不補 closing entity | 確定 [C][S] |
| 圖層 | `0` + `shape<N>`（補零至總 shape 數位數）或 cake 模式 `color#RRGGBBAA` | 確定 [C][S]；色序推定 |
| 顏色 | 圖層 ACI 62=7（`0` 層 250）、實體 62=256 BYLAYER；**無 420 true color**，RGB 只可能藏在 color# 圖層名 | 確定 [C][S] |
| 線型/線寬 | 圖層 6=CONTINUOUS、370=100（1.00mm）；實體 6=BYLAYER、370=-1 | 確定 [C][S] |
| 版本 | `$ACADVER=AC1015`（AutoCAD 2000），`999 dxflib 2.2.0.0` | 確定 [C][F][S] |
| 單位 | `$INSUNITS=4`（mm），但座標數值是英吋量級（px/72）——單位與數值不一致，照抄才對齊原版 | 確定 [C][S] |
| 座標 | `x' = x·ptW/(72·imW)`，`y' = (imH−y)·ptH/(72·imH)`，z=0 | 確定 [C][S] |
| 精度 | `%.16lf` 後去尾零（保留至少一位小數，如 `0.0`）；CRLF；group code 右對齊寬 3 | 確定 [F][S] |

---

## 1. 寫入路徑（engine 側）

### 1.1 呼叫鏈 — 確定 [C][E][A]

```
Exporter::writeVectorFileW ──依副檔名──> Exporter::writeDXF(wstring)
  └─ 建構 DxfWriter（帶入 ExporterSettings 副本、檔名、numShapes、補零位數）
     └─ Exporter::writeW(Writer&)          ← 與 SVG/EPS/PDF/AI 共用的走訪器
        ├─ vtable setupWriter(imSize, ptSize, settings)
        │    └─ DxfWriter::writeDxfHeader()  ← 開檔＋寫到 ENTITIES 段開頭
        ├─ 逐 region: includeRegion(color) → isShapeVisible → startGroup
        │             → startRegion(color, hasNegativeChildren)
        │             → 逐 curve: writeLineOrCurve → writeLine / writeCurve
        │             → （compound/negative children 再走一輪，方向反轉）
        │             → finalizeRegion → endGroup
        └─ finalize()  ← ENDSEC(ENTITIES) + OBJECTS + EOF + close
```

- `DxfWriter` 方法全集（符號表 [E]）：`setupWriter(Vec2i,Vec2i,ExporterSettings)`、`includeRegion(Color4<u8>)`、`startGroup/endGroup(Color4)`（空操作）、`startRegion(Color4,bool)`、`finalizeRegion(Color4,bool)`（空操作）、`writeLine(Vec2d,Vec2d,StartPointFlag)`、`writeCurve(Vec2d[4],StartPointFlag,bool reversed)`、`writeDxfHeader()`、`finalize()`、`layerName(int)`。
- `startGroup/endGroup/finalizeRegion` 為空函式 [C:113088,113773,114779]：DXF 無 group 概念，compound path 在此被攤平。
- `includeRegion`：`alpha > 50` 才輸出 [C:113767]（Color4 第 4 byte 為 alpha，確定）。
- 背景/隱藏 shape 由 `ExporterSettings::isShapeVisible` 在 writeW 層擋下 [C:35592 起]，但圖層在 header 預先全數宣告（見 §3，樣本有未使用圖層實證 [S]）。
- 開檔失敗：印錯誤訊息至 cerr 並回傳 4；成功回傳 0 [C:114750 起]。

### 1.2 呼叫 formats.dll 的 DL_Dxf 方法 — 確定 [E]

engine 對 formats.dll 的 import 共 22 個符號，**全部**如下（即 DXF 路徑的完整外部相依）：

- 生命週期：`DL_Dxf()`、`~DL_Dxf()`、`out(wchar_t const*, DL_Codes::version)`、`DL_WriterA::close()`、DL_WriterA vtable
- Header/Tables：`writeHeader`、`writeVPort`、`writeLineType(DL_LineTypeData)`、`writeLayer(DL_LayerData, DL_Attributes)`、`writeStyle`、`writeView`、`writeUcs`、`writeDimStyle(double×5)`、`writeBlockRecord`
- Blocks：`writeBlock(DL_BlockData)`、`writeEndBlock(string)`
- Entities：`writeLine(DL_LineData, DL_Attributes)`、`writeSpline(DL_SplineData, DL_Attributes)`、`writeKnot(DL_KnotData)`、`writeControlPoint(DL_ControlPointData)`
- Objects：`writeObjects`、`writeObjectsEnd`

formats.dll 本身 export 127 個符號（含 writeHatch/writePolyline/writeArc 等完整 dxflib 讀寫器 [F]），但 engine **未 import** 其中任何其他實體寫入器 → 不可能產出 HATCH/POLYLINE/LWPOLYLINE/ARC/CIRCLE 等。**確定**。

其餘 group code（SECTION/ENDSEC/ENDTAB/TABLE/APPID 及 header 變數）由 engine 直接呼叫 DL_WriterA vtable 的 `dxfString/dxfInt/dxfReal/dxfHex` 寫出 [C:113780 起][F]。

### 1.3 dxf_mode 分支（LINE vs SPLINE）— 確定 [C][X]，預設值查不到

`ExporterSettings` 前 4 個 int 依序為 `cake_stack_mode, eps_compatibility_mode, shape_stroking_mode, dxf_mode` [C:86980 printState]。`DxfWriter::writeCurve` 依 `dxf_mode` 分流 [C:113095 起]：

| dxf_mode | 介面選項 [X] | 行為 |
|---|---|---|
| 0（及其他非 1/2 值） | "Lines and spline curves" | cubic Bezier → 1 個 SPLINE；直線段仍為 LINE |
| 1 | "Lines only, convert splines to fewer lines (smaller file)" | Bezier 攤平為 LINE 串，門檻 0.002 |
| 2 | "Lines only, convert splines to more lines (larger file)" | Bezier 攤平為 LINE 串，門檻 0.0005 |

- 選項順序與門檻大小對應關係為**推定**（字串順序＋門檻 0.002>0.0005 ⇒ 線較少；邏輯必然，信心高）。
- 直線段（curve type=1）永遠走 `writeLine`，與 mode 無關；curve type=2 走 `writeCurve`；其他 type 直接略過 [C:35016 writeLineOrCurve]。**確定**。
- 官方樣本 4 檔全 LINE ⇒ 樣本以 mode 1 或 2 產出；究竟哪一個、以及 GUI 預設值，**查不到**（樣本無標記；Writer 建構時的 settings 初值 `[2,1,1,2]` 會被 Exporter 的 settings 覆蓋 [C:36229 起]，不能當預設證據）。
- 線數量級參考 [S]：Blending 400×400、官方 SVG 344 curves → DXF 4892 LINE（≈14.2 段/curve）；Small 1046、Transparency 1128、Without Blending 2430。

### 1.4 SPLINE 轉換（mode 0）— 確定 [C:113180 起][F]

每段 cubic Bezier（4 控制點 P0..P3）原樣轉成一個非有理 B-spline，**不做** Bezier→B-spline 合併或連續性拼接：

- `DL_SplineData{degree=3, nKnots=8, nControl=4, flags=8}`（欄位順序由 formats.dll `writeSpline` 反組譯坐實：70←flags、71←degree、72←nKnots、73←nControl、74←0 硬編 [F]）。
- flags=8 = planar；**無** closed(1)/periodic(2)/rational(4) 位元。
- Knots：依序寫 4 個 `0.0`、4 個 `1.0`（clamped knot vector），group code 40。無權重（無 code 41）。
- Control points：4 個，逐點座標變換（§4）後 `writeControlPoint`，寫 code 10/20/30，z=0 [F]。
- Fit points：74=0，無 code 11/21/31。
- 寫出順序：`0 SPLINE` → `5 <handle>` → entity attributes（8/62/370/6）→ `100 AcDbEntity` → `100 AcDbSpline` → `70/71/72/73/74` → 8×`40 knot` → 4×`10/20/30` [F]。
- 反轉（negative child）時控制點順序是否反轉：writeCurve 的 spline 分支未見依 reversed 旗標重排控制點（攤平分支有），**推定** spline 模式下反轉不影響輸出（或由上層先反轉點序，查不到）。

### 1.5 攤平轉換（mode 1/2）— 確定 [C:113260 起]

- Bezier 以 t = 0, 1/29, 2/29, …, 1 共 **30 個取樣點**求值（常數 29、步進 2 的 SIMD 迴圈坐實 [C]＋.rdata 常數 [E]）。
- 保留點判定：累積相鄰取樣段向量差的平方和 `Σ|Δᵢ − Δᵢ₋₁|²`（像素座標系）；累積值 **> 門檻**（mode1: 0.002、mode2: 0.0005）時標記該點並清零累積。起訖點必保留。
- 相鄰保留點之間輸出 1 條 LINE（經 `writeLine` 做座標變換）。reversed 時由尾到頭輸出。
- 每段 curve 最多 29 條、最少 1 條 LINE。無簡化後處理、無共線合併。

### 1.6 封閉與區域語意 — 確定 [C][S]

- 無任何封閉旗標（LINE 無、SPLINE flags 無 closed 位元）；區域邊界就是一串首尾相接的 LINE/SPLINE，填色語意完全遺失——DXF 輸出是「線框輪廓」而非面。
- compound（洞）子路徑與主路徑同圖層、方向反轉後同樣逐段輸出，無標記區分 [C:35592 起]。

---

## 2. 檔頭 / 版本 / 單位

寫出順序 [C:113780 起][S]，全部**確定**：

1. `999 / dxflib 2.2.0.0`（dxflib `out()` 寫入 [F]）
2. `SECTION HEADER`
   - `$ACADVER = AC1015`（`out(檔名, version=3)`；formats.dll 內版本字串僅 AC1009/AC1012/AC1014/AC1015 四個，index 3 = AC1015 [F][S]）
   - `$HANDSEED = FFFF`（固定值，不隨 handle 數更新 [S]）
   - 以下由 engine 追加：`$INSUNITS=4`、`$DIMEXE=1.25`、`$TEXTSTYLE=Standard`、`$LIMMIN=(0.0, 0.0)`
   - 無 `$LIMMAX/$EXTMIN/$EXTMAX/$MEASUREMENT/$LUNITS/$AUNITS` 等其他變數
3. `SECTION TABLES`（順序固定）：
   - `VPORT`：1 筆 `*Active`（dxflib 預設值，中心 286.3055…,148.5、高度 297、aspect 1.92798…，4 檔完全相同 [S]）
   - `LTYPE`：25 筆（§3.3）
   - `LAYER`：1 + N 筆（§3.1）
   - `STYLE`：1 筆 Standard（txt 字型，dxflib 預設 [S]）
   - `VIEW`：0 筆；`UCS`：0 筆
   - `APPID`：1 筆 `ACAD`（engine 手寫 [C]）
   - `DIMSTYLE`：1 筆 Standard（`writeDimStyle(1.0,1.0,…)`，樣本 41=1.0/42=1.0/43=3.75/44=1.0/140=1.0/141=2.5/143=0.03937007874016… [S]；其餘參數因反編譯扭曲**查不到**，但樣本值完整可抄規格）
   - `BLOCK_RECORD`：3 筆 `*Model_Space/*Paper_Space/*Paper_Space0`（表頭 70=1 但實際 3 筆，dxflib 怪癖 [S]）
4. `SECTION BLOCKS`：`*Model_Space`、`*Paper_Space`（67=1）、`*Paper_Space0` 三組空 BLOCK/ENDBLK，圖層 `0` [C][S]
5. `SECTION ENTITIES`：全部 LINE/SPLINE（Model Space，無 67/330 owner 欄位 [S]）
6. `SECTION OBJECTS`：dxflib 預設字典群（DICTIONARY×6、ACDBDICTIONARYWDFLT、ACDBPLACEHOLDER、MLINESTYLE、LAYOUT×3、DICTIONARYVAR×2；含 AutoCAD 2002 DWF ePlot 路徑字串、Layout 420×297 等 [S]），由 `writeObjects/writeObjectsEnd` 產生，engine 無參數介入
7. `0 EOF`

單位判定：`$INSUNITS=4` 依 DXF 規格為毫米（**確定**，規格知識）；但座標數值為 px/72 英吋量級（§4），且 VPORT/LAYOUT 是 A3 毫米量級（420×297）。三者不一致是原版既有行為；重寫時照抄數值才與原版輸出一致，勿「修正」。

---

## 3. 圖層 / 顏色 / 線型

### 3.1 圖層命名 — 確定 [C][S]（色序推定）

兩種模式由 `cake_stack_mode` 決定（選項 [X]：0=Stack shapes、1=Place in cut-outs、2=Place in cut-outs and group by color）：

- **cake ≠ 2**：圖層 `shape<N>`，N 從 0 起、補零至「numShapes 的十進位位數」寬（`floor(log10(numShapes))+1`，numShapes≤0 時寬 1 [C:36229 起]；`layerName` 以 ostringstream `setw+setfill('0')` 組裝 [C:114850 起]）。
  - 樣本實證 [S]：8 shapes → `shape0..shape7`；13 → `shape00..shape12`；11 → `shape00..shape10`；8 → `shape0..shape7`。
  - Header 預宣告 `numShapes` 個 shape 圖層（不論是否可見/被輸出）；Transparency 宣告 11 層但實體只用 shape00–05，其餘 5 層未使用 [S]。
  - 實體圖層名由 startRegion 計數器逐 region 遞增產生 [C:113447 起]；計數器只在 cake≠2 分支遞增。隱藏 shape 是否消耗序號：writeW 先擋 invisible 再呼叫 startRegion，**推定**不消耗（樣本實體圖層序號連續、無跳號，與此一致 [S]）。
- **cake = 2**：圖層 `color#` + 8 位小寫 hex（`%02x`×4）[C:113447,114380 起]。
  - Header 依 palette 顏色數宣告（float 色 ×255 四捨五入轉 byte）；startRegion 依 region 的 Color4<u8> 組名，兩處格式相同。
  - byte 順序：格式引數為記憶體 offset [2],[1],[0],[3]，alpha 在 [3]（includeRegion 坐實）⇒ 記憶體為 BGRA、輸出為 `RRGGBBAA`。**推定**（與 SVG writer 的 `#RRGGBB` 同引數順序互證 [C:116337]，信心高）。
  - 同色 region 共用圖層（group by color 語意）；無 shape 序號圖層。

### 3.2 顏色 / 線寬 — 確定 [C][S]

| 對象 | 8 圖層 | 62 顏色 | 370 線寬 | 6 線型 | 70 旗標 | 390 |
|---|---|---|---|---|---|---|
| 圖層 `0` | — | 250 | 100 | CONTINUOUS | 0 | F |
| shape/color 圖層 | — | 7 | 100 | CONTINUOUS | 0 | F |
| LINE/SPLINE 實體 | 目前圖層名 | 256 (BYLAYER) | -1 | BYLAYER | — | — |

- DL_Attributes 傳入值：實體 `{layer=目前圖層, color=256, width=-1, lineType=BYLAYER}`；圖層 `{layer="", color=7 或 250, width=100, lineType=CONTINUOUS}` [C]，與樣本逐欄吻合 [S]。
- **無 true color（420）、無 transparency（440）、無 ACI 近似色計算**：shape 的 RGB 在 cake≠2 時完全不進 DXF；cake=2 時只進圖層名。CAD 裡所有圖層顯示同為 ACI 7（白/黑）。
- 圖層記錄欄位順序 [S]：`0 LAYER / 5 handle / 100 AcDbSymbolTableRecord / 100 AcDbLayerTableRecord / 2 名稱 / 70 0 / 62 / 6 / 370 / 390 F`。

### 3.3 線型表 — 確定 [C][S]

engine 明確逐筆寫 25 種 [C:114060 起]，圖案參數由 dxflib 依名稱查表產生 [F]，樣本值 [S]：

`BYBLOCK, BYLAYER, CONTINUOUS`（73=0 實線）＋ `ACAD_ISO02W100, ACAD_ISO03W100, ACAD_ISO04W100, ACAD_ISO05W100, BORDER, BORDER2, BORDERX2, CENTER, CENTER2, CENTERX2, DASHDOT, DASHDOT2, DASHDOTX2, DASHED, DASHED2, DASHEDX2, DIVIDE, DIVIDE2, DIVIDEX2, DOT, DOT2, DOTX2`（含 49 圖案段長，如 DASHED 總長 19.05 = 12.7/−6.35，毫米量級）。

實際使用到的只有 CONTINUOUS（圖層）與 BYLAYER（實體）；其餘 23 種為陪襯宣告。

---

## 4. 座標變換與格式

### 4.1 變換公式 — 確定 [C:113240 起,114985 起][S]

LINE 兩端點與 SPLINE 控制點共用同一變換（像素座標、y 向下 → DXF y 向上）：

```
x' = x · ptW / (72 · imW)
y' = (imH − y) · ptH / (72 · imH)
z' = 0
```

- `imSize`：所有 curve 點座標最大值四捨五入（`Exporter::computeImAndPtSizes` [C:34880 起]），非必然等於圖片像素尺寸。
- `ptSize = trunc(72 · imSize / dpi)`，dpi 為 Exporter 欄位（setupExporter 以 72 呼叫 [C:34961 起]；dpi 來源/預設**推定** 72，樣本 4 檔 bbox 均為 px/72 量級且 PNG 內嵌 dpi 被忽略 [S]）。
- dpi=72 時化簡為 `x'=x/72, y'=(imH−y)/72`（英吋）。樣本 bbox [S]：400×400→5.5556×5.5556；250×250→3.4722；298×268→4.1389×3.7222；Transparency 內容內縮 0.0975..3.3747。
- 無平移（原點在左下）、無旋轉、x/y 分別以 ptW/imW、ptH/imH 縮放（dpi 截斷可能造成極微非等比）。

### 4.2 數值格式 — 確定 [F][S]

- DL_WriterA::dxfReal：`%.16lf` 格式化 → 小數點逗號轉點 → 去除尾零但保留至少一位小數 [F 反組譯]。樣本座標小數位數分佈以 15–16 位為主，整數值寫 `0.0`/`1.0` [S]。
- group code 行右對齊寬 3（如 `  0`、` 62`、`370`），值行不縮排；行尾 **CRLF**；檔尾 `0/EOF/CRLF` [S]。
- handle（code 5）為大寫 hex、無前導零，由 dxflib 計數器依寫出順序遞增：實體 handle 緊接圖層之後、OBJECTS 的 DICTIONARYVAR handle 緊接最後實體之後 [S]。`$HANDSEED=FFFF` 固定不更新。
- 編碼：ASCII（圖層名/字串皆 ASCII）；檔名以 wide string 傳入 `out()` [E]。

### 4.3 LINE 實體欄位 — 確定 [F][S]

`0 LINE / 5 handle / 100 AcDbEntity / 100 AcDbLine / 8 圖層 / 62 256 / 370 -1 / 6 BYLAYER / 10,20,30 起點 / 11,21,31 終點`。無 39 厚度、無 210 extrusion。

---

## 5. 樣本實測總表 — 確定 [S]

| 樣本 | 檔案大小 | LINE | 其他實體 | 圖層（含 `0`） | 實體用到的圖層 | bbox (x / y) |
|---|---|---|---|---|---|---|
| Logo With Blending | 1,090,208 | 4,892 | 無 | 14（shape00–12） | 13 | 0..5.5556 / 0..5.5556 |
| Logo With Blending Small | 243,141 | 1,046 | 無 | 9（shape0–7） | 8 | 0..3.4722 / 0..3.4722 |
| Logo With Transparency | 262,742 | 1,128 | 無 | 12（shape00–10） | 6（shape00–05） | 0.0975..3.3747 / 0.0975..3.3747 |
| Logo Without Blending | 545,685 | 2,430 | 無 | 9（shape0–7） | 8 | 0..4.1389 / 0..3.7222 |

四檔共通 [S]：sections = HEADER/TABLES/BLOCKS/ENTITIES/OBJECTS；`$ACADVER=AC1015`、`$INSUNITS=4`、`$DIMEXE=1.25`、`$TEXTSTYLE=Standard`、`$LIMMIN=0,0`；TABLES 9 張（VPORT 1、LTYPE 25、LAYER 9–14、STYLE 1、VIEW 0、UCS 0、APPID 1、DIMSTYLE 1、BLOCK_RECORD 3）；BLOCKS 3 組空 block；OBJECTS 14 筆字典類物件；所有實體 62=256、370=-1、6=BYLAYER、z=0、無 420。

---

## 6. 重寫實作清單（原創實作對照規格）

1. **模式**：dxf_mode 0 → LINE+SPLINE（§1.4）；1/2 → 全 LINE 攤平（30 取樣、累積二階差平方門檻 0.002/0.0005，像素系判定）。
2. **圖層**：cake≠2 預宣告 `shape<N>`（補零寬 = numShapes 位數）全數宣告、實體序號逐可見 region 遞增；cake=2 預宣告 palette 的 `color#RRGGBBAA`（小寫 hex、alpha 入名）。
3. **屬性**：圖層 62=7（`0` 層 250）/370=100/6=CONTINUOUS/70=0/390=F；實體 62=256/370=-1/6=BYLAYER。不寫 true color。
4. **座標**：§4.1 公式，Y 翻轉，z=0；dpi 預設 72 時即 px/72。
5. **檔頭**：999 dxflib 行、AC1015、HANDSEED FFFF、INSUNITS 4、DIMEXE 1.25、TEXTSTYLE Standard、LIMMIN 0,0；TABLES/BLOCKS/OBJECTS 依 §2 順序與 dxflib 預設值（VPORT/STYLE/DIMSTYLE/LAYOUT 等數值以樣本 [S] 為準逐項對照）。
6. **格式**：`%.16lf` 去尾零保留一位小數、code 右對齊寬 3、CRLF、handle 大寫 hex 依序遞增。
7. **不做**：HATCH/POLYLINE/LWPOLYLINE/填色/封閉旗標/true color——原版皆無，做了反而偏離。

## 7. 查不到 / 待實機驗證

- GUI 預設 dxf_mode 與 cake_stack_mode 值（樣本只能證明 dxf∈{1,2}、cake∈{0,1}）。**查不到** [S]；需 GUI 截圖或設定檔證據。
- `writeDimStyle` 五個 double 參數的完整原值（反編譯扭曲）；樣本 DIMSTYLE 欄位值完整，照樣本寫即可。**查不到**（不影響輸出對齊）。
- spline 模式下 reversed（洞）控制點是否反序。**推定**不反序 [C]。
- dpi 欄位是否曾被 GUI/圖片 metadata 改寫。**推定**恆 72 [S]。
- color# 的 RRGGBBAA 色序。**推定**（BGRA 記憶體＋SVG 互證），cake=2 無樣本可驗。
- handle 起始值與 tables 區 handle 分配細節（dxflib 內部計數）：樣本可逐項對照，但逐 byte 一致需照樣本 handle 序列實作。**推定**可由樣本完全重建。
