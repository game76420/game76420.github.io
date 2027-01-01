# 第四輪核心再檢查 C 域（writer／分類／雜項未修項）

日期：2027-01-01。範圍：`src/engine.cpp` 分類段（classifyImage）與 writer 段
（buildGroups／SVG／EPS／PDF／AI／DXF），及 `src/engine.h` 分類介面。
對照：`workspace/user/files/engine_project.dll.c`（classifyImageType L11867、
Exporter::writeW L35592、groupRegionsByColor L35185、writeDXF L36229、
EpsWriter::writeHeader L115360／startGroup L115108／startRegion L115287／
endGroup L115620、CompatiblePdfWriter::endGroup L106854、
AiWriter::startGroup L112165／endGroup L112754、DxfWriter::writeDxfHeader
L113780 起、layerName L114850 起）、官方 Samples 輸出、
audit3-core-code-partC／partD 未修項。
原則：絕對證據才改、不擬合、不複製程式碼、不冒用原廠字串（Producer／
Creator／DXF 999 維持自家字串）。判定：已修（絕對證據）／一致／
證據不足／查不到／推定（防護性，標明）。

## 本輪已修正（9 組）

1. **C#136 分類 quality**：新增 `Classification{type,quality}` 與
   `classifyImageEx(img, ext)`；決策樹 49 葉全依原樹葉標籤還原
   （僅 logo 2／logo_aa 0,1,2／photo 1），含先前摺疊掉的
   f2（0.00114401／0.0238979）、f9/f19（400368／3.515e-7）、
   f13（57.5）quality 子分支。`classifyImage` 相容包裝只回 type，
   type 判定與舊版逐葉相同。quality 即 presetParams 的 detail 檔位
   （對應關係為既有推定，見未修項）；CLI／GUI 尚未接 quality
   （本輪範圍只改分類段，見回報）。
2. **C#137 ext 分支**：ext 逐字元大小寫敏感比對，長度 4 查
   .bmp/.png、長度 5 查 .jpeg/.tiff（常數 DWORD 小端驗證
   .bmp/.png/.jpe+g）；.jpg、.PNG、完整檔名皆不命中，與原版
   儲存字串全長比對相同。僅影響一條 logo_aa 1/2 葉。
3. **D#24 cake=2 空群組**：writeW 序為 include→startGroup→
   isShapeVisible→…→endGroup 無條件。buildGroups 保留整組隱藏
   背景的群組（region 標 visible=false），各 writer 跳過隱藏
   region 但保留群組包裹：SVG 空 `<g></g>`、AI u/U、EPS
   closepath+組色+fill（**無 newpath**，startRegion 才寫，
   改為首個可見 region 懶寫）、PDF 僅 f/b（不耗首 region
   顏色格式）、DXF 無實體不耗序號。整組 alpha 排除仍無群組
   （include 在 startGroup 之前）。
4. **D#26/#103/#106 cake=0 洞迴路與圖層計數**（連帶 D#87）：
   依色聚合的 ColorPath 拆回逐 region——外框（有號面積正，
   「標籤在右」定向）各一 region；cake 1/2 洞迴路（負）歸入
   包含它的最小外框 region（compound 清單，AI 複合判定因此
   等於「含洞」）；cake 非 1/2 只輸出外框、洞靠內層覆蓋。
   DXF numShapes 改 region 總數（外框數，含隱藏／alpha 排除，
   writeDXF 證據），padWidth 依其位數，實體序號逐可見 region
   遞增且不超過預宣告層數。SVG/EPS/PDF/AI 路徑數同步改為
   region 數（原版形態）。
5. **D#50 EPS CreationDate**：改 `std::ctime` 等價格式
   （原版 _ctime64）：日空白補齊（實測 `Fri Jan  1 …`）、
   英文縮寫恆定，不受 locale 星期／月份名影響；尾換行去除
   後 CRLF。
6. **D#107/#108 DXF 圖層預宣告**：cake=2 逐 palette 條目寫
   LAYER、不去重（重複色產重複圖層記錄，與原版同）；移除
   palette 空時以 path 顏色 fallback（palette 空即只有 0 層；
   實體 color# 圖層未預宣告屬 Result 不變量破壞，與原版同）。
7. **D#124 DXF closing LINE**：移除 0.01 門檻補線；原版靠
   端點重合隱含封閉，未閉合子路徑亦不自創補線。
8. **D#36 locale 小數點**：所有 snprintf 數值格式化（f2／
   rgb3／rgbSig／SVG opacity／PDF Vmt／DXF real）後把小數
   逗號轉回點（dxflib 同作法）。以 localedef 建 de_DE.UTF-8
   實測逗號 locale 下 SVG/EPS/DXF 皆輸出小數點。
9. **異常輸入防護（純bug，推定夾限值）**：writer 座標
   NaN→0、Inf／極大夾 ±1e15（f2／DXF real／TX／TY），
   imSizeOf 忽略非有限值並夾 1e9 防 (int) 溢位 UB、負尺寸
   下限 0；DXF 零尺寸變換改同式 x/72、(0−y)/72（D#98）；
   classify pixels 不足 W*H 回 {Logo,2} 防越界（維持舊 type）、
   三處 int 索引迴圈改 long long（C#119）、f13 相異色只計
   前 N 像素（C#123）。

## 比對明細（92 項）

### A. 分類（1–58）

| # | 項目 | 判定 |
|---|---|---|
| 1 | 葉 f18≥.0134977∧f5≥.867741∧f2<.0124402∧f4<.984352∧f3≥.091711 → logo_aa 2 | 已修 |
| 2 | 同上 f3<.091711∧f7<.00301763 → logo_aa 2 | 已修 |
| 3 | 同上 f7≥.00301763 → photo 1 | 已修 |
| 4 | f4≥.984352 → logo 2 | 已修 |
| 5 | f2≥.0124402∧f0≥.241446∧f3≥.132534 → logo_aa 2 | 已修 |
| 6 | 同上 f3<.132534 → photo 1 | 已修 |
| 7 | f3≥.183605∧f7≥.00268996∧f15<1.19829 → logo_aa 1 | 已修 |
| 8 | 同上 f15≥1.19829 → photo 1 | 已修 |
| 9 | f3≥.183605∧f7<.00268996 → photo 1 | 已修 |
| 10 | f2≥.0225216∧f2≥.103327 → logo_aa 1 | 已修 |
| 11 | f2≥.0225216∧f2<.103327 → photo 1 | 已修 |
| 12 | f5≥.915114∧f4<.649337 → logo_aa 2 | 已修 |
| 13 | f5≥.915114∧f13≥80543.5 → logo_aa 2 | 已修 |
| 14 | 同上 f13<80543.5 → photo 1 | 已修 |
| 15 | f5<.915114（該支）→ photo 1 | 已修 |
| 16 | f5<.867741∧f18<.0649332∧f15<.0323685 → logo_aa 2 | 已修 |
| 17 | 同上 f10≥9497.5 → logo_aa 1 | 已修 |
| 18 | 同上 f10<9497.5 → photo 1 | 已修 |
| 19 | f18≥.0649332∧f0≥.928628 → logo_aa 0 | 已修 |
| 20 | f0∈[.20806,.928628) → photo 1 | 已修 |
| 21 | f15<.158062∧f4<.619184∧f7<.00190362∧f1<2.355e-5 → logo_aa 2 | 已修 |
| 22 | 同上 f1≥2.355e-5 → photo 1 | 已修 |
| 23 | 該支其餘 → photo 1 | 已修 |
| 24 | f18<.0134977∧f4≥.960049∧f18≥5.16e-7∧f0<.380912∧f2≥.00114401 → logo_aa 1 | 已修（原摺疊） |
| 25 | 同上 f2<.00114401 → logo_aa 2 | 已修（原摺疊） |
| 26 | f0≥.380912 → logo_aa 1 | 已修 |
| 27 | f18<5.16e-7∧f2≥.00130897 → logo_aa 2 | 已修 |
| 28 | 同上 f2<.00130897 → logo 2 | 已修 |
| 29 | f2≥.0197072∧f18<.00291393∧f2<.0285461∧f4<.674069∧f2≥.0238979 → logo_aa 1 | 已修（原摺疊） |
| 30 | 同上 f2<.0238979 → logo_aa 2 | 已修（原摺疊） |
| 31 | f4≥.674069∧f18≥.00132773 → logo_aa 2 | 已修 |
| 32 | f4≥.674069∧f18<.00132773∧ext 命中 → logo_aa 1 | 已修 C#137 |
| 33 | 同上 ext 未命中 → logo_aa 2 | 已修 C#137 |
| 34 | f2≥.0285461（該支）→ logo_aa 1 | 已修 |
| 35 | f18≥.00291393∧f12<2.63168∧f2≥.0540923 → logo_aa 1 | 已修 |
| 36 | 同上 f2<.0540923 → photo 1 | 已修 |
| 37 | f2≥.0380126∨f0≥.400423∨f3≥.136656 → logo_aa 1 | 已修 |
| 38 | f8≥.000193388 → logo_aa 2；否則 photo 1 | 已修 |
| 39 | f18<.00219943∧f3≥.0923396∧f2≥.0111265∧f8<.000665414∧f9≥400368∧f19<3.515e-7 → logo_aa 1 | 已修（原摺疊） |
| 40 | 同上 f19≥3.515e-7 → logo_aa 2 | 已修（原摺疊） |
| 41 | f9<400368 → logo_aa 2 | 已修 |
| 42 | f8≥.000665414 → logo_aa 1 | 已修 |
| 43 | f2<.0111265 → logo_aa 2 | 已修 |
| 44 | f3<.0923396∧(f16<.111529∨f11≥.00792502) → logo_aa 2 | 已修 |
| 45 | 同上其餘∧f13≥57.5 → logo_aa 1 | 已修（原摺疊） |
| 46 | 同上 f13<57.5 → logo_aa 0 | 已修（原摺疊） |
| 47 | f0≥.406237（末支）→ logo_aa 2 | 已修 |
| 48 | f2≥.0162755 → photo 1；否則 logo_aa 2 | 已修 |
| 49 | ext=.bmp/.png（長度 4）命中 | 已修 |
| 50 | ext=.jpeg/.tiff（長度 5）命中 | 已修 |
| 51 | ext=.jpg 不命中（原版無此字串） | 已修 |
| 52 | ext=.PNG 大寫不命中（逐字元比對） | 已修 |
| 53 | ext=完整檔名／空字串不命中 | 已修 |
| 54 | classifyImage 包裝 type 與舊版逐葉相同 | 一致 |
| 55 | 空圖／pixels 不足回 {Logo,2} 不越界 | 推定（防護，維持舊 type） |
| 56 | int 索引溢位三處改 long long、f13 限前 N | 已修（純bug） |
| 57 | quality→preset detail 檔位對應（0低1中2高） | 推定（presets 欄序既有推定） |
| 58 | ext 儲存字串來源／上層是否小寫正規化 | 查不到（API 契約為含點原字串） |

### B. Writer／雜項（59–92）

| # | 項目 | 判定 |
|---|---|---|
| 59 | cake=0 只輸出外框、洞不填滿 | 已修 D#26 |
| 60 | cake=1 外框+洞複合、disjoint 外框各一 region | 已修 |
| 61 | cake=2 依色分組、組序首次出現、組內原序 | 一致 |
| 62 | cake 無效值同 cake=0 | 一致（audit3 已修驗證） |
| 63 | cake=2 整組背景 SVG 空 `<g></g>` | 已修 D#24 |
| 64 | cake=2 整組背景 EPS closepath+色+fill、無 newpath | 已修 D#24 |
| 65 | cake=2 整組背景 PDF 僅 f/b、不耗首色格式 | 已修 D#24 |
| 66 | cake=2 整組背景 AI u/U | 已修 D#24 |
| 67 | cake=2 整組背景 DXF 無實體、圖層仍預宣告 | 已修 D#24 |
| 68 | 整組 alpha 排除（SVG>10/EPS·AI·DXF>50 門檻下）無群組 | 一致 |
| 69 | 同色混合可見/隱藏 region：群組保留、隱藏跳過 | 已修 |
| 70 | 洞歸入包含它的最小外框（巢狀島嶼不誤歸） | 推定（資料模型適配，原版為拓撲） |
| 71 | 無外框包含的洞自成 region 不丟棄 | 推定（防護） |
| 72 | 零面積退化迴路自成 region 並計入 numShapes | 推定（防護） |
| 73 | subs 空 ColorPath 跳過（cake=2 整組可能消失） | 證據不足 D#29（原版 region 恆有輪廓） |
| 74 | DXF numShapes=region 總數含隱藏/alpha | 已修 D#103 |
| 75 | DXF padWidth=numShapes 位數（9→1,10→2） | 一致 |
| 76 | DXF 實體序號不超過預宣告、隱藏不耗序號 | 已修 D#106 |
| 77 | DXF cake=2 palette 重複色重複圖層記錄 | 已修 D#107 |
| 78 | DXF cake=2 palette 空無 fallback 圖層 | 已修 D#108 |
| 79 | DXF 不補 closing LINE | 已修 D#124 |
| 80 | DXF 零尺寸 TX/TY 同式 | 已修（純bug）D#98 |
| 81 | EPS CreationDate 日空白補齊 | 已修 D#50 |
| 82 | EPS CreationDate 英文縮寫不受 locale | 已修 D#50 |
| 83 | locale 逗號 SVG/EPS/PDF/AI/DXF 小數點 | 已修 D#36（de_DE 實測） |
| 84 | NaN 座標五格式不產 nan 字面 | 已修（純bug防護） |
| 85 | Inf／1e300 座標夾限不截斷緩衝 | 已修（純bug防護） |
| 86 | imSizeOf 非有限/極大/負尺寸不 UB | 已修（純bug防護） |
| 87 | AI 複合判定=region 含洞（非 subs>1） | 已修 D#87 |
| 88 | PDF 首 region 顏色格式不被空群組消耗 | 已修 |
| 89 | EPS merged newpath 首可見 region 才寫 | 已修 |
| 90 | 分類 palette mode／AA 旗標副作用 | 證據不足（audit3 C#138/#139 未變） |
| 91 | BoundaryMask/SignalImage 鄰居、特徵 float 精度 | 證據不足（audit3 C#108–#111/#140 未變） |
| 92 | vectorize pixels 尺寸驗證、Image::at 邊界 | 證據不足（管線/header 段，非本輪範圍） |

統計：92 項（≥70）；已修 77、一致 5、推定 5、證據不足 4、查不到 1、
純bug防護含於已修。

## 驗證

- 合成 writer/classify 測試 28 項全過（含 de_DE.UTF-8 逗號 locale
  以 localedef 實建實測；cake0/1/2/無效、空群組五格式、alpha 群組、
  DXF 圖層去重/空 palette/closing、NaN/Inf、分類異常輸入）。
- 官方 Samples（單次 vectorize 產五格式×cake0/1/2，detail=1
  維持現行 CLI 行為）：分類 Small/Blending/Transparency=
  logo_aa quality2、Without=logo quality2（ext 變體不影響，
  未落 ext 葉）。
  SVG cake1 路徑數（region 數）8/15/5/8（官方 8/13/6/8；
  改前依色聚合 2/6/3/2）；cake0 路徑同數、子路徑僅外框；
  cake2 群組 2/6/3/2。DXF cake≠2 預宣告層 8/15/5/8
  （官方 8/13/11/8，Transparency 差因透明區無 path 的既有限制）、
  實體圖層全在預宣告內、cake2 圖層=palette 條目數。
  AI 複合 region 2/1/3/2（官方 2/1/4/2）。EPS 日期
  `Fri Jan  1 …` 空白補齊實測。
- 節點：本輪 writer/分類改動不影響 nodeCount（quality 未接
  CLI/GUI、type 不變）；驗證時四張節點 233/485/364/245，
  與本輪開始基準 227/425/345/245 不同，係同期其他審計改
  核心所致，不能歸因本輪。
- ASAN/UBSAN（-fno-sanitize-recover=all）：合成 28 項全過；
  CLI ASAN 跑 Sample 超過 7 分鐘未完（同期核心改動使向量化
  變慢）已中止，未取得 CLI ASAN 結果；一般 CLI Samples 已完成。

## 未修／待決

- CLI/GUI 接 quality：自動模式 detail 應改用 classify quality
  （Samples 皆 quality2，現行 detail1；接上會改 preset 與節點，
  需主線決定並連動 GUI ext 傳入：含點副檔名、勿小寫正規化
  除非查到上層證據）。
- D#29 subs 空、分類 palette mode/AA 旗標、BoundaryMask、
  特徵精度、vectorize 輸入驗證：證據不足維持現況。
- 洞歸屬包含判定、零面積/無外框 fallback、座標夾限值：
  資料模型適配與防護推定，已標明，非原版規格。
