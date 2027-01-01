# Writer 規格證據：SvgWriter / EpsWriter / CompatiblePdfWriter / AiWriter

> 只萃取功能規格、輸出格式字串常數與運算子；不含原版程式碼或偽 C 原文。
> 每項標 **確定**（偽 C 邏輯／DLL 常數／樣本直接坐實）／**推定**（由欄位語意或格式行為推論）／**查不到**。
> 證據來源以函式名、DLL strings/objdump 常數、官方樣本觀察標註。樣本為
> `Samples/Sample Output/` 下 4 組（With Blending / With Blending Small / With Transparency / Without Blending）× svg/eps/pdf/ai。

## 0. 共通架構（基底 Writer + Exporter）

### 0.1 介面與呼叫順序

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 基底類別 | `Writer`，四個 writer 各自覆寫同一組虛擬函式；基底本身有 `setupWriter`（存尺寸、複製設定、算群組旗標） | 確定 | DLL 符號表 mangled name；`Writer::setupWriter` |
| 虛擬函式組 | `setupWriter(imSize, ptSize, ExporterSettings)`、`includeRegion(color)`、`startGroup(color)`、`endGroup(color)`、`startRegion(color, bool)`、`finalizeRegion(color, bool)`、`writeLine(p0, p1, flag)`、`writeCurve(points[4], flag, bool)`、`finalize()` | 確定 | DLL 符號表簽名（Vec2\<int\>×2、Color4\<uchar\>、StartPointFlagType） |
| 主遍歷 | `Exporter::writeW`：setup → 逐 region（include? → startGroup? → 可見? → startRegion → 主輪廓曲線 → 複合子路徑 → finalizeRegion → endGroup?）→ finalize | 確定 | `Exporter::writeW` |
| startRegion/finalizeRegion 的 bool | 該 region 是否有複合子路徑（holes），僅 AiWriter 實際使用；Svg/Pdf/Eps 忽略此參數 | 確定 | `Exporter::writeW` 傳入 compound 清單非空與否；各 writer 函式體 |
| writeCurve 的 bool | 曲線點序是否被反轉（reversed）；四個 writer 皆不讀此參數，點序已由 Exporter 排好 | 確定 | `Exporter::writeLineOrCurve`；各 `writeCurve` |
| 錯誤回傳 | setup 開檔失敗回 4 並印 `Problem opening file <name>.` 到 cerr；其餘函式以 stream 的 fail/bad 位元決定回 0 或 4；writeW 遇非 0 立即中止傳回 | 確定 | 各 `setupWriter`；`Exporter::writeW` |
| 開檔模式 | ios::out 文字模式（無 binary）；Windows 下換行輸出 CRLF；EPS 用寬字元 stream，其餘窄字元；檔名先轉窄字串再開檔 | 確定 | `Exporter::writeEPS/writeSVG/writeAI/writePDF` 開檔常數；樣本四格式皆 CRLF |
| 副檔名分派 | `.pdf/.svg/.dxf/.ai/.eps` 小寫比對分派，不符印 `Error, format not valid` + extension | 確定 | `Exporter::writeVectorFileW` 字串常數 |

### 0.2 ExporterSettings 四個模式欄位

欄位順序由 `ExporterSettings::printState` 的標籤順序坐實；writer 內嵌一份設定副本。

| 欄位 | 值域與作用 | 預設（Exporter/writer 建構常數） | 狀態 | 證據 |
|---|---|---|---|---|
| `cake_stack_mode` | 0：逐 region 輸出、不用複合路徑；1：用複合路徑（holes 併入同一 path）、不分組；2：複合路徑 + 依顏色分組（start/endGroup） | 2 | 確定（值域作用）；名稱語意推定 | `Exporter::useCompoundPaths`（1 或 2）、`Exporter::writeW`（=2 才分組）、DLL .rdata 建構常數 (2,1,1,2) |
| `eps_compatibility_mode` | 1：EPS 用完整運算子名（moveto/curveto/…）且不寫縮寫定義；非 1：寫縮寫定義並用縮寫運算子 | 1 | 確定 | `EpsWriter::writeHeader` 及各輸出點的二選一 |
| `shape_stroking_mode` | 0：填色 + 同色描邊（線寬 0.09375）；非 0：只填色。命名與直覺相反（0=描邊開） | 1（不描邊） | 確定 | 四 writer 的 f/b、fill/er、stroke 屬性分支 |
| `dxf_mode` | 本四格式不用 | 2 | 確定 | 建構常數；四 writer 無引用 |

注意：官方樣本呈現的是 cake=1（有複合 holes、無顏色分組：SVG 無 `<g>`、同色 region 重複出現不合併）、
eps_compatibility=1（完整運算子名）、shape_stroking=1（只填色）。與 DLL 建構預設 cake=2 不一致，
代表 GUI/上層傳入的 ExporterSettings 覆寫了預設；上層預設值在 engine DLL 內**查不到**（推定樣本由舊版或 GUI 預設 cake=1 產生）。

### 0.3 尺寸：imSize 與 ptSize

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| imSize | 所有節點座標 x、y 各自的最大值，四捨五入成整數（max+0.5 後截斷）；初始 0。不是輸入圖片尺寸本身，而是節點包圍盒右下 | 確定 | `Exporter::computeImAndPtSizes` |
| ptSize | `trunc(imSize × 72 / dpi)`（float 運算後截斷）；dpi 為 Exporter 欄位、建構值 72，setup 傳入的分子亦為 72 | 確定 | `Exporter::computeImAndPtSizes` + objdump 交叉驗證（除數為欄位、非寫死 72）；`Exporter::setupExporter` |
| 一般情況 | dpi=72 時 ptSize = imSize（樣本四格式尺寸皆與像素數相同） | 確定 | 樣本觀察 |
| 邊距 | 無。所有頁面盒皆從 (0,0) 起，無 margin/padding | 確定 | 各 setupWriter/finalize |
| 座標鉗制 | writer 不做 clamp；負座標或超出盒的座標照寫（固定小數格式，含可能的 `-0.00`） | 確定（無 clamp 程式路徑）；-0.00 為推定 | 各 writeLine/writeCurve |

### 0.4 座標變換

| 格式 | X | Y | 狀態 | 證據 |
|---|---|---|---|---|
| SVG | 原始影像座標 x（不縮放） | 原始影像座標 y（不翻轉，左上原點） | 確定 | `SvgWriter::writeLine/writeCurve` 直接輸出點座標；樣本與 EPS 同點 y 互為 H−y |
| EPS / PDF / AI | `ptW × x / imW` | `(imH − y) × ptH / imH`（Y 翻轉，左下原點） | 確定 | 三者 `writeLine/writeCurve` 逐點公式相同 |
| 矩陣運算子 | 無。變換逐點烘焙進座標，不輸出 cm/CTM/concat/transform | 確定 | 字串常數清單無矩陣運算子；樣本無 |

### 0.5 顏色與 alpha（共通）

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 顏色儲存序 | Color4\<uchar\> 記憶體序為 B,G,R,A（alpha 在 byte 3）；輸出時反序為 R,G,B | 確定 | `SvgWriter::startRegion` 的 `%02x%02x%02x` 取 byte2,1,0；Pdf/Eps/Ai 取 [2],[1],[0] |
| 顏色空間 | 全格式只用 RGB；無 CMYK、無 gray、無 ICC/色彩設定檔 | 確定 | 字串常數無 setcmykcolor/DeviceCMYK/setgray；AI 檔頭雖宣告 DocumentProcessColors CMYK，內容仍是 RGB 運算子 Xa/XA |
| RGB 數值 | 每通道 `byte × 0.0039215689f`（float 1/255）後以 double 輸出 | 確定 | Pdf/Eps/Ai startRegion/finalizeRegion 常數；objdump .rdata float 常數 |
| includeRegion 門檻 | SVG/PDF：alpha > 10 才輸出；EPS/AI：alpha > 50 才輸出。門檻以下 region 整個跳過（含其 holes） | 確定 | 四個 `includeRegion` |
| alpha 表現 | SVG：opacity 屬性；PDF：ExtGState /CA+/ca；EPS/AI：完全忽略（alpha 51–254 以不透明輸出） | 確定 | 各 startRegion/finalize |
| 描邊色 | 與填色同色（同 RGB/hex），線寬一律字面常數 `0.09375`（SVG 為 user unit，其餘為 pt）；無 linejoin/linecap 設定（AI 除外，見 4.） | 確定 | 四 writer 字串常數 |

### 0.6 數字精度格式（iostream 狀態機，非 printf）

座標與顏色不是 printf 格式，而是 C++ ostream 的 precision + fixed 旗標組合；fixed 旗標一旦被座標輸出設定後就黏住，影響後續顏色輸出。

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 座標 | precision=2 + fixed，即等效 `%.2f`（含尾隨零，如 `0.00`、`298.00`） | 確定 | 各 setupWriter 設 precision 2；writeLine/writeCurve 每點輸出前設 fixed 旗標；樣本座標全 2 位小數 |
| RGB 顏色 | precision=3。fixed 已黏住時等效 `%.3f`（`1.000`、`0.416`）；PDF 第一個 region 的顏色在任何座標之前輸出，fixed 尚未設定，為預設格式 precision 3 有效數字（`1`、`0.0784`、`0.671`），之後的 region 才變 `%.3f` | 確定 | Pdf/Eps/Ai 顏色輸出前設 precision 3、後還原 2；樣本 PDF 首行 RG/rg 與後續行格式差異坐實 |
| AI 首色 | AI 檔頭 HiResBoundingBox 已輸出 fixed 座標，故第一個 Xa 亦為 `%.3f` | 確定 | `AiWriter::setupWriter`；樣本 AI 首色 `0.078` vs PDF 首色 `0.0784` |
| EPS 顏色 | 顏色在 finalizeRegion/endGroup、座標之後輸出，恆為 `%.3f` | 確定 | `EpsWriter::finalizeRegion/endGroup`；樣本 |
| SVG 顏色/opacity | 顏色 printf `%02x%02x%02x` 小寫 hex；opacity：alpha ≤ 250 時 `%0.2f`（alpha/255，double），alpha > 250 時字面 `1.00` | 確定 | `SvgWriter::startRegion` 格式字串常數 |
| SVG 群組 id | `%02x%02x%02x%02x`（R,G,B,A 四通道 hex） | 確定 | `SvgWriter::startGroup` |
| PDF alpha 值 | precision=3 + fixed（`%.3f`），值為 float alpha/255 | 確定 | `CompatiblePdfWriter::finalize` ExtGState 段 |
| 整數 | 頁面盒尺寸、物件編號、xref offset 皆整數輸出；xref offset 補零至寬 10、fill 字元 '0' | 確定 | 各 setup/finalize |
| 舍入 | iostream/printf 預設舍入（就近，tie 行為依 CRT） | 推定 | 無自訂舍入程式 |

### 0.7 形狀排序、背景、孔洞（holes）

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 排序 | writer 不排序。cake≠2 時依 region 原始索引序輸出（painter's order，後畫蓋前畫）；region 原始序的產生規則不在 writer 內 | 確定（writer 不排序）；原始序規則查不到 | `Exporter::writeW` |
| cake=2 分組序 | 依顏色（Color4 整個 dword，含 alpha）分組；組序 = 顏色首次出現序；組內 region 索引遞增。分組會改變繪製順序（同色提前合併） | 確定 | `Exporter::groupRegionsByColor`（map 查色 + 首次出現序的組清單）；組內旗標 0=首、3=中、1=末、2=單獨 |
| 背景形狀 | writer 無特殊處理：背景就是一般 region（樣本中為全幅矩形 + holes 的第一個 path）；被標記為背景而隱藏者由 `ExporterSettings::isShapeVisible` 在 writeW 跳過（startRegion 不呼叫，但 cake=2 的 start/endGroup 仍照常成對輸出，可能產生空群組） | 確定 | `Exporter::writeW`；樣本觀察 |
| holes 來源 | cake∈{1,2} 且複合曲線已生成時，每 region 主輪廓後接其複合子路徑清單；子路徑曲線以反向點序輸出（reversed=true） | 確定 | `Exporter::writeW`、`Exporter::writeLineOrCurve`（曲線型別 1/2 與 reversed 決定點序正反） |
| 填色規則 | 全格式 nonzero winding；無 even-odd（無 `f*`/`b*`/`eofill`/`fill-rule`）。holes 靠子路徑反向繞行抵銷 | 確定 | 字串常數清單；樣本無 even-odd 標記 |
| StartPointFlag | 0=續接（不 moveto）；1=新子路徑起點（moveto）；2=複合子路徑起點。SVG/EPS/PDF 對 1 與 2 同樣 moveto；AI 對 2 先輸出填色運算子 f/b 再 moveto（每子路徑各自填色） | 確定 | `Exporter::writeW`（主輪廓首段=1、其餘=0；複合子路徑首段=2、其餘=0）；各 writeLine/writeCurve |
| 直線/曲線 | CurveReference 型別 0=直線段（節點到下一節點）；1/2=三次貝茲（4 控制點，依 reversed 決定正反序） | 確定 | `Exporter::writeLineOrCurve` |

## 1. SvgWriter

### 1.1 檔頭與頁面盒

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| XML 宣告 | `<?xml version="1.0" encoding="UTF-8" ?>` + 換行 | 確定 | `SvgWriter::setupWriter` 字串常數；樣本 |
| DOCTYPE | SVG 1.1 PUBLIC DTD（`http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd`）+ 換行 | 確定 | 同上 |
| 根元素 | `<svg width="<ptW>pt" height="<ptH>pt" viewBox="0 0 <imW> <imH>" version="1.1" xmlns="http://www.w3.org/2000/svg">`，無換行（下一個 startRegion/startGroup 才補換行） | 確定 | 同上；樣本 |
| Producer/Creator | 無（無 comment、無 metadata、無 title） | 確定 | 字串常數清單 |
| 尺寸不一致 | width/height 用 ptSize，viewBox 與座標用 imSize；dpi≠72 時顯示尺寸與座標系比例由 viewBox 吸收 | 確定 | setupWriter 欄位對應（pt 在前、im 在 viewBox） |

### 1.2 內容

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| region | 換行 + `<path fill="#rrggbb"`；stroking=0 時加 ` stroke="#rrggbb" stroke-width="0.09375"`（同色）；接 ` opacity="<%.2f 或 1.00>" d="` | 確定 | `SvgWriter::startRegion` |
| 路徑指令 | ` M x y`（flag 1/2）、` L x y`、` C x1 y1 x2 y2 x3 y3`（只寫後 3 點，起點為當前點）；座標 `%.2f`，指令前有空格、無逗號 | 確定 | `SvgWriter::writeLine/writeCurve`；樣本 |
| region 結尾 | ` Z" />`（只有一個 Z 在整個 d 結尾，即使多子路徑；其餘子路徑靠隱含閉合）。無 fill-rule、無 stroke-linejoin 等屬性 | 確定 | `SvgWriter::finalizeRegion` |
| 群組（cake=2） | 換行 + `<g id="#rrggbbaa">` … 換行 + `</g>`。id 以 # 開頭且含 alpha hex（非標準 id 用法，照寫）。群組本身不帶 fill/opacity，path 仍各自帶屬性 | 確定 | `SvgWriter::startGroup/endGroup` |
| 結尾 | 換行 + `</svg>` + 換行，關檔 | 確定 | `SvgWriter::finalize`；樣本 |
| 圖層 | 無 layer 概念；只有 cake=2 的顏色群組 | 確定 | — |

## 2. EpsWriter

### 2.1 檔頭與頁面盒

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 第一行 | `%!PS-Adobe-3.0 EPSF-3.0` | 確定 | `EpsWriter::writeHeader`；樣本 |
| CreationDate | `%%CreationDate: ` + ctime 現在時間（ctime 自帶換行） | 確定 | 同上；樣本日期為 2009（樣本產生時間） |
| LanguageLevel | `%%LanguageLevel: 3` | 確定 | 同上 |
| BoundingBox | `%%BoundingBox: 0 0 <ptW> <ptH>`（整數，ptSize） | 確定 | 同上（欄位為 pt） |
| EndComments | `%%EndComments` | 確定 | 同上 |
| Creator/Title/HiResBoundingBox | 無 | 確定 | 字串常數清單；樣本 |
| 縮寫定義（eps_compatibility≠1 時） | EndComments 後依序定義 `/mt` moveto、`/ct` curveto、`/lt` lineto、`/np` newpath、`/cp` closepath、`/sc` setrgbcolor、`/er`（gsave fill grestore 0.09375 setlinewidth stroke）、`/lw` setlinewidth | 確定 | `EpsWriter::writeHeader` 字串常數 |
| 相容模式（=1，樣本） | 不寫定義，內容全用完整運算子名；er 展開為完整 `gsave fill grestore 0.09375 setlinewidth stroke` | 確定 | 各輸出點二選一；樣本 |
| 結尾 | `%%EOF` + 換行；無 showpage、無 %%Trailer、無 restore | 確定 | `EpsWriter::finalize`；樣本尾為 fill 後直接結束——注意樣本尾無 %%EOF，與現行 DLL finalize 不符，推定樣本為舊版產生 |

### 2.2 內容

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| region 開始 | `newpath`/`np` + 換行；cake=2 群組內只有第一個 region 寫 newpath，後續 region 直接接續同一 path（合併成單一填色路徑） | 確定 | `EpsWriter::startRegion`（pathStarted 旗標）、`startGroup` |
| 路徑指令 | `x y moveto`、`x y lineto`、`x1 y1 x2 y2 x3 y3 curveto`，每指令一行，座標 `%.2f` | 確定 | `EpsWriter::writeLine/writeCurve`；樣本 |
| region 結尾（非群組或 cake≠2） | `closepath` 行 → `R G B setrgbcolor` 行（`%.3f`）→ stroking≠0：`fill` 行；stroking=0：`er`/展開式行（填色後同色 0.09375 描邊） | 確定 | `EpsWriter::finalizeRegion` |
| 群組結尾（cake=2） | 各 region 的 finalizeRegion 被抑制（不 closepath/不填色）；endGroup 一次輸出 closepath + 顏色 + fill/er，整組合併填色。注意 closepath 只閉合最後子路徑，其餘靠 fill 隱含閉合 | 確定 | `EpsWriter::finalizeRegion/endGroup` 旗標邏輯 |
| 描邊輪廓模式（隱藏） | writeEPS 的 bool 參數為真時，finalize/endGroup 改輸出 `0 1 1 setrgbcolor`（青色）+ `0.200 setlinewidth`（precision 3）+ `closepath stroke`，不填色。現行 DLL 兩個呼叫端皆傳 false，此模式實際不可達 | 確定（邏輯）；不可達為確定 | `EpsWriter::finalizeRegion/endGroup` 額外成員旗標；`Exporter::writeEPS` 呼叫端 |
| alpha/透明 | 無。alpha ≤ 50 的 region 跳過，其餘不透明 | 確定 | `includeRegion`；無透明運算子 |
| 群組/圖層 | 無 PS 群組標記；cake=2 只是路徑合併 | 確定 | `startGroup` 只設旗標、不輸出 |

## 3. CompatiblePdfWriter

### 3.1 檔頭、物件結構、頁面盒

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 檔頭 | `%PDF-1.4` + 換行 + 二進位註解行 + 換行。DLL 內註解字串為 UTF-8 雙重編碼的 9 bytes（% 後接 8 bytes 高位元組）；樣本為 4 個高位元組的舊版形式 | 確定 | `CompatiblePdfWriter::setupWriter`；DLL .rdata bytes；樣本觀察 |
| 物件順序 | 內容串流物件 5 先寫（setup 即開 stream），finalize 依序補 6（Length）、4（Page）、3（Pages）、1（Catalog）、7（ExtGState OPM）、8（ExtGState 字典）、2（Info），最後 xref/trailer | 確定 | setupWriter/finalize；樣本物件序相同 |
| 內容串流 | `5 0 obj` / `<</Length 6 0 R>>` / `stream` … `endstream` / `endobj`；無 Filter（不壓縮）；Length 為間接物件 6 的整數 | 確定 | 同上；樣本 |
| Length 計算 | finalize 時 tellp 減 stream 起始位置 +1。樣本 Length 比 stream 實際 bytes 少 1（文字模式 tellp 與 CRLF 的差異），照此公式重現會有 ±1 差異 | 確定（公式）；樣本差異確定 | `CompatiblePdfWriter::finalize`；樣本量測 |
| Page 物件 | `<</Type/Page/MediaBox [0 0 <imW> <imH>]`（注意：imSize，非 ptSize）/ `/Parent 3 0 R` / `/Resources<</ProcSet[/PDF]` / `/ExtGState 8 0 R` / `>>` / `/Contents 5 0 R` / `>>` | 確定 | finalize 欄位對應；樣本（pt=im 故看不出） |
| Pages/Catalog | `<< /Type /Pages /Kids [` / `4 0 R` / `] /Count 1` / `>>`；`<</Type /Catalog /Pages 3 0 R` / `>>`。單頁 | 確定 | finalize；樣本 |
| Info 物件 | `<</Producer(VectorMagic.com)` / `>>endobj`。只有 Producer，無 Creator/Title/日期 | 確定 | finalize 字串常數；樣本 |
| xref | `xref` / `0 <物件數+1>`（固定流程下為 `0 9`）/ 自由項 `0000000000 65535 f` / 每物件 offset 補零寬 10 + ` 00000 n`；trailer `<< /Size 10 /Root 1 0 R /Info 2 0 R`（Size 寫死 10，與 xref 項數 9 不一致，為原版 bug，照抄才一致）/ `startxref` / xref 位置 / `%%EOF` | 確定 | finalize；樣本 Size 10 vs 0 9 坐實 |
| offset 記錄 | 每物件 startObject 時 tellp 記錄；物件編號上限 20 的 Vec 檢查 | 確定 | `CompatiblePdfWriter::startObject` |

### 3.2 內容串流

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 串流開頭 | `0.09375 w` 一行（線寬，字面常數） | 確定 | setupWriter |
| region 開始 | `R G B RG` 行（描邊色）+ `R G B rg` 行（填色），每 region 都重寫（cake=2 群組內亦然）；顏色 precision 3（首 region 預設格式、其後 `%.3f`，見 0.6） | 確定 | `CompatiblePdfWriter::startRegion`；樣本 |
| alpha 切換 | alpha 與目前值不同時輸出 `/Vmt<alpha> gs` 行（alpha 為 0–255 整數），並記錄該 alpha 為已用；初始目前值假設 255，故首 region alpha=255 時不輸出 gs、也不登記 255 | 確定 | startRegion；樣本全不透明故無 gs 行 |
| 路徑指令 | `x y m`、`x y l`、`x1 y1 x2 y2 x3 y3 c`，每指令一行，座標 `%.2f`；無 `h` 閉合指令（靠 f/b 隱含閉合） | 確定 | writeLine/writeCurve；樣本 |
| region 結尾 | stroking≠0：`f` 行；stroking=0：`b` 行（closepath+fill+stroke）。cake=2 群組內各 region 抑制，endGroup 一次輸出 f/b（整組合併為單一路徑填色） | 確定 | finalizeRegion/endGroup/startGroup 旗標 |
| ExtGState 物件 7 | `<</Type/ExtGState` / `/OPM 1>>endobj`（overprint mode 1）；在物件 8 中以 `/R7` 引用，但內容串流從不使用 /R7 | 確定 | finalize；樣本 |
| ExtGState 物件 8 | `<</R7` / `7 0 R`，接每個已用 alpha 遞增序一行 `/Vmt<alpha> <</CA <a>/ca <a>>>`（a=alpha/255，`%.3f`，CA 描邊 alpha、ca 填色 alpha 同值），最後 `>>endobj`。無已用 alpha 時只有 /R7 一項 | 確定 | finalize alpha 迴圈；樣本 |
| 其他運算子 | 無 cm、無 q/Q、無 clip、無色彩空間設定（預設 DeviceRGB）、無線帽/接合/虛線設定 | 確定 | 字串常數清單；樣本 |
| 群組/圖層 | 無 OCG 圖層；cake=2 只是路徑合併 | 確定 | startGroup 只設旗標 |

## 4. AiWriter（Illustrator AI5 相容 PostScript）

### 4.1 檔頭與頁面盒

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| 第一行 | `%!PS-Adobe-3.0`（無 EPSF 標記） | 確定 | `AiWriter::setupWriter`；樣本 |
| Creator | `%%Creator: GNU libplot drawing library 4.1`（借用 libplot 檔頭樣式，非 VectorMagic） | 確定 | 字串常數；樣本 |
| For/Title/Date | `%%For: (Unknown) (Unknown)`、`%%Title: (Untitled)`、`%%CreationDate: `（空值） | 確定 | 同上 |
| BoundingBox | `%%BoundingBox: 0 0 <imW> <imH>`（整數，imSize 非 ptSize） | 確定 | setupWriter 欄位對應 |
| HiResBoundingBox | `%%HiResBoundingBox: 0.0000 0.0000 <imW>.00 <imH>.00`（後兩值 fixed 2 位小數輸出） | 確定 | 同上；樣本 |
| 程序色彩/字型 | `%%DocumentProcessColors: Cyan Magenta Yellow Black`、`%%DocumentFonts: `（空）——內容實際用 RGB，與宣告不一致 | 確定 | 字串常數；樣本 |
| NeededResources | 四行 procset：Adobe_level2_AI5 1.0 0、Adobe_typography_AI5 1.0 0、Adobe_Illustrator_AI6_vars、Adobe_Illustrator_AI5 1.0 0（%%DocumentNeededResources + %%+ 續行） | 確定 | 同上 |
| AI 私有註解 | `%AI5_FileFormat 3`、`%AI3_ColorUsage: Color`、`%AI7_ImageSettings: 0`、`%AI3_DocumentPreview: None`、`%AI5_ArtSize: <imW> <imH>`、`%AI5_RulerUnits: 0`、`%AI5_ArtFlags: 1 0 0 1 0 0 1 1 0`、`%AI5_TargetResolution: 800`、`%AI5_NumLayers: 1`、`%AI5_OpenViewLayers: 7`、`%%PageOrigin:0 0`、`%%AI3_PaperRect:0 0<imW> <imH>`（0 與 imW 間缺空格，為原版 bug，照抄）、`%%AI3_Margin:0 0 0 0`、`%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9` | 確定 | 字串常數 + 欄位對應；樣本 PaperRect 缺空格坐實 |
| Prolog/Setup | `%%EndComments`、`%%BeginProlog`、四行 `%%IncludeResource: procset …`（同 NeededResources 清單）、`%%EndProlog`、`%%BeginSetup`、四行 initialize exec（level2_AI5、Illustrator_AI5_vars+typography、ColorImage_AI6、Illustrator_AI5）、`%%EndSetup`。不內嵌 procset 本體，靠 Illustrator 提供 | 確定 | 字串常數；樣本 |
| 圖層開始 | `%AI5_BeginLayer`、`1 1 1 1 0 0 0 79 128 255 Lb`、`(Layer 1) Ln`、`10.43 M`（miter limit）、`0.09375 w`（線寬）、`[] 0.0000 d`（實線） | 確定 | 字串常數；樣本 |
| 結尾 | `LB`、`%AI5_EndLayer--`、`%%PageTrailer`、`gsave annotatepage grestore showpage`、`%%Trailer`、四行 terminate exec（Illustrator_AI5、ColorImage_AI6、typography_AI5、level2_AI5）、`%%EOF` | 確定 | `AiWriter::finalize`；樣本 |

### 4.2 內容

| 項目 | 規格 | 狀態 | 證據 |
|---|---|---|---|
| region 開始 | `R G B Xa` 行（填色，`%.3f`）；stroking=0 時再加 `R G B XA` 行（描邊色，同色） | 確定 | `AiWriter::startRegion`；樣本（stroking=1 故只有 Xa） |
| 複合 region 包裹 | 有 holes 時 startRegion 在 Xa 後輸出 `u` 行 + `*u` 行，finalizeRegion 在 f/b 後輸出 `*U` 行 + `U` 行（Illustrator 複合路徑群組） | 確定 | startRegion/finalizeRegion bool 分支；樣本 u/*u/*U/U 計數相等 |
| 顏色群組（cake=2） | startGroup 輸出 `u` 行，endGroup 輸出 `U` 行（與複合包裹可巢狀：u … u *u … *U U … U） | 確定 | `AiWriter::startGroup/endGroup`（DLL .rdata 相鄰字串 u/U 交叉驗證） |
| 路徑指令 | `x y m`、`x y L`、`x1 y1 x2 y2 x3 y3  C`（C 前有兩個空格），每指令一行，座標 `%.2f` | 確定 | writeLine/writeCurve 字串常數；樣本 |
| 子路徑填色 | 主輪廓不在 finalize 前填色；每個複合子路徑起點（flag=2）先輸出 `f`（stroking≠0）或 `b`（stroking=0）填掉前一子路徑，再 moveto；finalizeRegion 再輸出最後一個 f/b。無 holes 時只有 finalize 的 f/b | 確定 | writeLine/writeCurve flag=2 分支；樣本 f 計數 = 子路徑數 |
| alpha/透明 | 無（AI5 格式無透明運算子輸出）；alpha ≤ 50 跳過，其餘不透明 | 確定 | includeRegion；字串常數清單 |
| 圖層 | 固定單一 Layer 1；cake=2 群組與複合路徑皆為 u/U 群組，非圖層 | 確定 | 檔頭/結尾常數 |

## 5. 四格式對照表

| 項目 | SVG | EPS | PDF | AI |
|---|---|---|---|---|
| 版本宣告 | XML 1.0 / SVG 1.1 DTD | PS-Adobe-3.0 EPSF-3.0、LanguageLevel 3 | %PDF-1.4 | PS-Adobe-3.0、AI5_FileFormat 3 |
| Producer/Creator | 無 | 無（只有 CreationDate） | Producer(VectorMagic.com) | Creator: GNU libplot 4.1 |
| 頁面盒 | width/height=pt、viewBox=im | BoundingBox=pt | MediaBox=im | BoundingBox/HiRes/ArtSize/PaperRect=im |
| 座標系 | im 原始、Y 向下 | pt 縮放、Y 翻轉 | pt 縮放、Y 翻轉 | pt 縮放、Y 翻轉 |
| 路徑運算子 | M/L/C + 單一 Z | moveto/lineto/curveto + closepath | m/l/c（無 h） | m/L/C（C 前雙空格） |
| 填色 | fill 屬性 | setrgbcolor + fill | rg + f | Xa + f |
| 描邊（mode 0） | stroke 屬性同色 | er（fill 後同色描邊） | RG + b | XA + b |
| 線寬 | 0.09375 user unit | 0.09375 pt（er 內） | 0.09375 w | 0.09375 w、M 10.43 |
| 顏色格式 | #rrggbb hex | %.3f RGB | %.3f RGB（首 region 有效數字 3） | %.3f RGB |
| alpha | opacity %.2f（>250→1.00） | 忽略（門檻 >50） | ExtGState CA/ca %.3f（門檻 >10） | 忽略（門檻 >50） |
| include 門檻 | alpha>10 | alpha>50 | alpha>10 | alpha>50 |
| holes | 同一 d 多 M 子路徑、nonzero | 同一 path 多 moveto、nonzero | 同一 path 多 m、nonzero | u/*u 包裹、每子路徑各自 f、*U/U |
| cake=2 群組 | `<g id="#rrggbbaa">` | 路徑合併單次 fill | 路徑合併單次 f/b | u/U 包裹 |
| 結尾 | `</svg>` | `%%EOF`（樣本缺，見 2.1） | xref/trailer/%%EOF | LB/EndLayer/Trailer/%%EOF |

## 6. 原版怪癖清單（重現時需決定照抄或修正）

1. **尺寸欄位不一致**（確定）：EPS BoundingBox 用 pt，PDF MediaBox 與 AI 各盒用 im，SVG width 用 pt 但 viewBox/座標用 im。dpi=72 時無差異；dpi≠72 時 PDF/AI 頁面盒與 pt 座標不匹配。
2. **PDF trailer Size 寫死 10**（確定）：xref 實際 9 項。
3. **PDF 首 region 顏色格式不同**（確定）：預設格式有效數字 3（`0.0784`），其後 `%.3f`（`0.078`）。源於 fixed 旗標黏性。
4. **AI PaperRect 缺空格**（確定）：`%%AI3_PaperRect:0 0298 268` 形式。
5. **SVG 群組 id 以 # 開頭含 alpha**（確定）：`<g id="#rrggbbaa">`。
6. **SVG 單一 Z**（確定）：多子路徑只有最後一個 Z。
7. **shape_stroking_mode 語意反轉**（確定）：0=描邊、非 0=不描邊。
8. **EPS/AI alpha 門檻 50 vs SVG/PDF 10**（確定）：同一圖不同格式可見 region 不同；EPS/AI 半透明以不透明呈現。
9. **PDF /R7 ExtGState 從不使用**（確定）；alpha=255 首 region 不登記，物件 8 可能只有 /R7。
10. **EPS 描邊輪廓模式不可達**（確定）：青色 0.200 線寬 stroke 模式存在但呼叫端恆傳 false。
11. **文字模式開檔**（確定）：CRLF 換行；PDF Length 與 tellp 受文字模式影響（樣本 Length 少 1）。
12. **AI 檔頭宣告 CMYK 但內容 RGB**（確定）；Creator 為 GNU libplot 而非 VectorMagic。
13. **樣本與現行 DLL 差異**（確定觀察）：樣本 cake=1、EPS 無 %%EOF、PDF 二進位註解為單 byte 形式；現行 DLL 建構預設 cake=2、EPS finalize 寫 %%EOF、PDF 註解為 UTF-8 雙重編碼。重現目標需先選定以 DLL 為準或以樣本為準。

## 7. 查不到 / 未定

| 項目 | 狀態 | 說明 |
|---|---|---|
| GUI 傳入的 ExporterSettings 預設（cake 是否為 1） | 查不到 | engine DLL 只見建構預設 (2,1,1,2) 與 execute 除錯路徑的 (bool,1,1,·)；樣本呈現 cake=1 |
| dpi 欄位何時被改成非 72 | 查不到 | Exporter 建構為 72；writer 規格內無改寫點，上層是否依圖片 DPI 設定未在本範圍查證 |
| region 原始排序規則 | 查不到 | writer 只照索引輸出；排序由 VectorImage/Exporter 上游決定 |
| cake_stack_mode 各值的官方名稱 | 查不到 | 只有欄位名與值域作用；0/1/2 語意為行為推定 |
| 複合子路徑的生成演算法（哪些曲線成為 holes） | 未深挖 | 屬 `Exporter::generateCompoundCurves`，非 writer 本體；writer 層規格（反向子路徑 + nonzero）已確定 |
| EPS %%EOF 與樣本不一致的原因 | 推定 | 樣本產生版本較舊；現行 DLL finalize 明確寫 %%EOF |
