# 第三輪核心代碼審計 D 段（writer／管線尾段／engine.h 介面）

> 範圍：`src/engine.cpp` 行 2701–3467 全文（`vectorize` 尾段、
> `vectorizeFromLabels`、writer 共通層、SVG/EPS/PDF/AI/DXF、
> `saveTextFile`）+ `src/engine.h` 全文。唯讀審計，未改 `src`。
> 對照：`engine_project.dll.c` 對應定義（行號見各節）、
> `analysis/writer-evidence.md` 與 writer 子報告、官方 Samples。
> `classifyImage` 定義不在 D 段行號內（在 engine.cpp 前段），本段只審
> engine.h 的分類／設定介面與預設，不重審分類公式。
> 判定：一致／錯誤（=錯誤-絕對證據可修，附證據）／證據不足／查不到／
> 推定；`[純]` = 純代碼 bug（與原版等價性無關或另加標記）。
> 不複製反編譯程式碼，只引函式名、行號與行為規格。

## 統計（132 項）

| 判定 | 項數 |
|---|---|
| 一致 | 81 |
| 錯誤-絕對證據可修 | 21 |
| 證據不足 | 11 |
| 查不到 | 2 |
| 推定 | 17 |

## 已修項驗證（不重複計入 132 項）

- audit-writer 已修：PDF 物件 7/8/2 的 `>>endobj` 同行（現行
  engine.cpp toPdf 三物件皆然）、DXF LTYPE 22 種描述補全、
  DXF OBJECTS（DICTIONARYVAR×2、LAYOUT 順序與欄位、
  BLOCK_RECORD 340→LAYOUT／LAYOUT 330→BLOCK_RECORD）——逐項核對現行
  代碼仍為修正後形態，未退步。
- audit2-geometry 已修：`imSizeOf` 下限取影像尺寸（透明樣本
  viewBox 250）仍在；clampEdgeNodes／fitBezierCurve m≤0 在 D 段行號外，
  本段不重審。
- 已知刻意偏離維持：EPS `%%EOF`（現行 DLL 有、舊樣本無）、PDF
  Length 正確值／trailer Size 9（原版 bug 不照抄）、Producer／Creator／
  DXF 999 自家字串、DXF `%.16lf`（現行 formats.dll）vs 舊樣本
  17 位有效數字。

## A. 管線尾段與 engine.h 介面（1–16）

證據：VmController 管線順序見 architecture.md；ExporterSettings 欄位與
建構預設 (2,1,1,2) 見 writer-evidence §1、printState
（engine_project.dll.c:86980）；preset 噪聲階數見 presets.md。

| # | 項目 | 判定 | 說明 |
|---|---|---|---|
| 1 | vectorize 尾段順序：report(30) → segmentPixels → subPixelMerge → 取消檢查 → assembleFromLabels | 推定 | 與原版 segment→subpixel→contour→bezier 階段序相符；進度百分比為自家 GUI 規格，原版 triggerProgress 階段碼不同（writeW 每 4 region 觸發，dll.c:35696） |
| 2 | 分割後取消：cancelled=true、labels 保留、paths 空 | 推定 | 原版 cancelTask 語意（architecture.md §取消）；保留 labels 供編輯重建為自家設計 |
| 3 | segmentPixels／subPixelMerge 執行中無取消檢查（D 段內僅前後各一次） | 證據不足 [純] | 長分割期間取消延遲至整段完成；原版各階段內部檢查點未逐一坐實 |
| 4 | vectorizeFromLabels 驗證 width/height>0 且 labels.size()==w*h（短路求值，負尺寸不進乘法） | 推定 | 原版無此編輯重建入口；驗證本身正確 |
| 5 | img.pixels.size() 未驗證是否等於 w*h（vectorize 與 vectorizeFromLabels 皆然） | 錯誤 [純] | pixels 過短時 flattenAlpha 複製後 medianFilter／assemble 以 w*h 索引越界讀寫；介面未宣告此前提 |
| 6 | labels 值域未驗證：-1 允許，≥palette.size() 的值保留在 Result.labels 但不產 path | 證據不足 [純] | assemble 對 area 有 guard 不崩潰；但呼叫端無從得知標籤被忽略，DXF 圖層計數亦受影響（見 #103） |
| 7 | vectorizeFromLabels 先 flattenAlpha 再依 preprocess 跑 median，次數 min(3, noiseOrder)，負值跑 0 次 | 推定 | 與 vectorize 本體一致；編輯重建是否應重跑前處理無原版對應 |
| 8 | noiseOrder 上限夾 3 | 推定 | preset 明文最大值為 3（presets.md），夾限不影響預設；自訂 >3 時原版 Preprocessor 是否照跑查不到 |
| 9 | flattenMode 非 0/1/2（如 99、-1）被 flattenAlpha 當自訂色模式執行 | 錯誤 [純] | engine.h 明定 0/1/2 三值；無效值應拒絕或夾限，現行靜默改圖 |
| 10 | WriterOptions 預設 cake=1、dxfMode=1 | 推定 | DLL 建構預設為 cake=2、dxf=2，官方樣本呈現 cake=1、dxf 攤平；GUI 傳入值查不到，取樣本值已在 header 標明 |
| 11 | WriterOptions 預設 epsCompatibility=1、shapeStroking=1 | 一致 | 與 DLL 建構預設 (2,1,1,2) 中間兩值相同 |
| 12 | Settings 預設 colors=32、fitTol=0.95、smooth=1、cornerDeg=100、minArea=10 | 查不到 | GUI 預設值在 engine DLL 內查不到；屬自家介面預設 |
| 13 | Image::at 無邊界檢查，負座標經 (size_t) 轉換成巨大索引 | 錯誤 [純] | header 內聯函式；呼叫端傳負值即越界存取，無 assert |
| 14 | Color::operator== 含 alpha；cake=2 分組鍵含 alpha | 一致 | 原版 groupRegionsByColor 以 Color4 整 dword（含 alpha）分組（writer-part §0.7） |
| 15 | Result.labels 以 -1 表透明／清除；backgroundCandidate 與 background 分離 | 推定 | 原版隱藏背景以 shape 索引清單（isShapeVisible，dll.c:87201）管理；候選標記為自家 GUI 設計 |
| 16 | Settings.cancelFlag 為裸 atomic 指標，Settings 複製共享、relaxed load | 證據不足 [純] | 旗標物件生命週期由 GUI 保證，介面未文件化；relaxed 對取消旗標足夠 |

## B. Writer 共通層（17–36）

證據：computeImAndPtSizes（dll.c:34880）、useCompoundPaths
（dll.c:34972）、writeW（dll.c:35592）、groupRegionsByColor
（dll.c:35185）、各 includeRegion（PDF dll.c:106810、AI 112723、
DXF 113767、EPS 115455、SVG 116402）、isShapeVisible（dll.c:87201）。

| # | 項目 | 判定 | 說明 |
|---|---|---|---|
| 17 | imSizeOf 只取 subpath 起點與 seg 終點，不含貝茲控制點 c1/c2 | 一致 | 原版對節點陣列取最大（dll.c:34911 起，步距 6 doubles），控制點不在節點陣列 |
| 18 | 四捨五入 floor(max+0.5) vs 原版逐節點條件更新 (int)(x+0.5) | 一致 | 正座標下等價：原版僅 x>現行整數寬時更新，終值恆為 floor(max+0.5)；隨機驗算 10 萬組無反例 |
| 19 | imSize 含隱藏／alpha 排除／背景 path 的節點，且下限為影像尺寸 | 一致 | 原版對所有節點取最大；下限為 audit2 已修項（透明區無 path 的補償） |
| 20 | imSizeOf 對 Inf 座標 (int)floor(inf+0.5) 為 UB；NaN 被 std::max 忽略；r.width 為負時寬為負 | 錯誤 [純] | Result 不變量未強制；異常座標應夾限或拒絕 |
| 21 | ptSize 恆等於 imSize（dpi=72 寫死，無 dpi 選項） | 證據不足 | 原版 ptSize=trunc(im×72/dpi)（dll.c:34944），dpi 欄位建構 72、setup 傳 72；dpi 何時 ≠72 查不到 |
| 22 | include 門檻 alpha>10（SVG/PDF）、alpha>50（EPS/AI/DXF），以 <=thresh 跳過實現嚴格 > | 一致 | 五個 includeRegion 定義逐一核對（0x0A／0x32） |
| 23 | 背景（隱藏）shape 在 cake≠2 時完全跳過 | 一致 | writeW isShapeVisible 檢查後 goto 下一 region（dll.c:35752） |
| 24 | cake=2 且整組皆背景時，空群組被 buildGroups 整組丟棄 | 錯誤 | 原版 startGroup 在 isShapeVisible 檢查之前呼叫（dll.c:35737–35744）、endGroup 在最後一 region 無條件呼叫（dll.c:35861）：SVG 應有空 `<g></g>`、AI 應有 u/U、EPS 應有 closepath+顏色+fill、PDF 應有 f/b。alpha 排除則在 startGroup 之前（dll.c:35723），整組 alpha 排除不產群組——我方該情形正確 |
| 25 | cakeStackMode 無效值（3、-1 等）被當複合路徑（buildGroups else 分支） | 錯誤 | 原版 useCompoundPaths 僅 cake∈{1,2} 為真（(cake-1)<=1 無號比較，dll.c:34974）；無效值應比照 cake=0 逐 region 無複合 |
| 26 | cake=0 把同一 ColorPath 的所有子路徑（含洞迴路）逐一拆成獨立填色 region | 錯誤 | 原版 cake=0 逐 segment region 輸出其主輪廓，洞靠內層 shape 覆蓋；我方洞迴路被同色填滿，洞內為透明／隱藏背景時洞消失。修法：cake=0 只輸出外框迴路（有號面積正者，audit2 已坐實外框正、洞負） |
| 27 | cake=1/2 複合路徑含全部子路徑、nonzero winding、子路徑方向天然反向 | 一致 | 原版複合子路徑反向輸出（writer-part §0.7）；我方標籤在右定向使外框與洞反向，audit2 面積檢查通過 |
| 28 | cake=2 分組序＝顏色首次出現序、組內維持原序、map 僅查表不排序 | 一致 | 原版 groupRegionsByColor 同語意（首次出現序組清單） |
| 29 | subs 為空的 ColorPath 在分組前跳過（cake=2 時整組可能消失） | 證據不足 | 原版 region 恆有輪廓，無對應情形；與 #24 同屬空群組問題但證據較弱 |
| 30 | WRegion 以裸指標引用 Result 的 SubPath，buildGroups 回傳值在呼叫端迴圈內使用 | 一致 | Result 為 const 引用且存活至 writer 結束；range-for 暫存 vector 生命週期涵蓋迴圈 |
| 31 | f2 座標 %.2f 含尾隨零、負小值輸出 -0.00 | 一致 | 原版 fixed+precision2；iostream 對負小值同樣 -0.00（audit-writer 已分類非錯誤） |
| 32 | f2 緩衝 64 bytes：極大座標 %.2f 被 snprintf 截斷；NaN/Inf 輸出 nan/inf | 錯誤 [純] | snprintf 本身安全不溢位，但截斷座標使輸出檔損壞且無警告 |
| 33 | rgb3 以 double byte/255 格式化 %.3f | 一致 | 原版 float byte×0.0039215689f；256 值逐一驗算 %.3f 結果全同 |
| 34 | rgbSig %.3g 模擬 PDF 首 region 有效數字 3 | 一致 | byte/255 值域內 %.3g 與 ostream 預設格式 precision3 逐值相同（0→0、1→1、20/255→0.0784） |
| 35 | hexRgb 小寫 %02x、緩衝大小充足 | 一致 | 原版 SvgWriter startRegion 格式字串相同（dll.c:116337） |
| 36 | snprintf 數值格式受 C locale 小數點影響（逗號 locale 輸出 1,50） | 錯誤 [純] | DXF 原版 dxflib 明確把小數逗號轉回點（writer-part-dxf §4）；我方 f2/rgb3/real 皆無轉換，逗號 locale 下五格式全損壞 |

## C. SVG（37–48）

證據：SvgWriter setupWriter（dll.c:116153）、startGroup（116001）、
startRegion（116301 起）、finalizeRegion（116408）、endGroup（116416）、
finalize（116446 起）。

| # | 項目 | 判定 | 說明 |
|---|---|---|---|
| 37 | 檔頭 XML 宣告、SVG 1.1 DTD、svg width/height pt、viewBox、version、xmlns | 一致 | 字串逐一對照 setupWriter |
| 38 | width/height 用 imSize 而非 ptSize | 證據不足 | 原版 width=ptSize、viewBox=imSize；dpi=72 時相同（同 #21） |
| 39 | path fill hex；stroking=0 加同色 stroke 與 stroke-width 0.09375；非 0 不描邊 | 一致 | startRegion 分支（dll.c:116342） |
| 40 | opacity：alpha>250 輸出字面 1.00，alpha<=250 輸出 %0.2f（alpha/255） | 一致 | 嚴格 >250（0xFA，dll.c:116364）；alpha=250→0.98、251→1.00 |
| 41 | 路徑 M/L/C 空格格式、每 region 單一結尾 Z | 一致 | finalizeRegion 寫單一 Z（dll.c:116410）；子路徑間不閉合靠 fill 隱含閉合，與原版同 |
| 42 | cake=2 群組 `<g id="#rrggbbaa">` 小寫含 alpha、結尾 `</g>` | 一致 | startGroup %02x×4（dll.c:116026） |
| 43 | 無任何 region 時輸出檔頭+換行+`</svg>`+換行 | 推定 | 原版 finalize 無條件寫 `</svg>`；空內容換行位置未逐 byte 坐實 |
| 44 | 直線段只輸出終點 L、曲線段輸出 c1/c2/終點 C | 一致 | writeLine/writeCurve 分派 |
| 45 | 最後一段終點不等於起點時 Z 以直線閉合 | 一致 | 原版同為單一 Z；閉合段型別不另產曲線 |
| 46 | 無 XML 跳脫處理 | 一致 | 輸出僅含生成數值與 hex，無使用者文字注入面 |
| 47 | alpha=11 輸出且 opacity 0.04；alpha=10 排除 | 一致 | 門檻嚴格 >10（#22）與 opacity 公式組合正確 |
| 48 | 無 linejoin/linecap、描邊色恆同填色 | 一致 | 原版無此設定（writer-part §0.5） |

## D. EPS（49–62）

證據：EpsWriter writeHeader（dll.c:115360）、startGroup（115108）、
startRegion（115287）、finalizeRegion（115461）、endGroup（115620）、
finalize（115780 起）。

| # | 項目 | 判定 | 說明 |
|---|---|---|---|
| 49 | 檔頭 PS-Adobe-3.0 EPSF-3.0、LanguageLevel 3、BoundingBox、EndComments 順序 | 一致 | writeHeader 字串逐一對照 |
| 50 | CreationDate 以 strftime %d（零補齊，如 Jan 01）+ locale 星期/月份名 | 錯誤 | 原版用 ctime（dll.c:115384）：日為空白補齊（Jan␣␣1）、英文縮寫恆定；每月 1–9 日皆差一字元 |
| 51 | epsCompatibility≠1 時定義 mt/ct/lt/np/cp/sc/er/lw 八縮寫，順序與內容 | 一致 | writeHeader 分支（dll.c:115411）；lw 定義但不用，與原版同 |
| 52 | epsCompatibility=1 全用完整運算子名，er 展開為 gsave fill grestore 0.09375 setlinewidth stroke | 一致 | 各輸出點 ==1 二選一（dll.c:115304、115540 等） |
| 53 | 座標 X=x、Y=imH-y（dpi=72 時逐點烘焙變換） | 一致 | 原版 x'=ptW·x/imW、y'=(imH-y)·ptH/imH，pt=im 時化簡相同 |
| 54 | 非合併：每 region newpath…closepath、rgb setrgbcolor、fill/er | 一致 | startRegion/finalizeRegion 旗標邏輯 |
| 55 | cake=2 合併：整組一次 newpath、一次 closepath+組色+fill/er | 一致 | startGroup 只設旗標、endGroup 一次輸出（dll.c:115620） |
| 56 | closepath 只閉合最後子路徑，其餘靠 fill 隱含閉合 | 一致 | 原版同（writer-part §2） |
| 57 | alpha>50 才輸出且 alpha 值完全忽略（半透明變不透明） | 一致 | includeRegion 0x32；無透明運算子 |
| 58 | 青色描邊輪廓模式（0 1 1、0.200 setlinewidth）未實作 | 一致 | 原版呼叫端恆傳 false、不可達（writer-part §2），省略正確 |
| 59 | 結尾 %%EOF | 一致 | 現行 DLL finalize 明確寫入；舊樣本缺屬版本差（已驗證項） |
| 60 | localtime 回傳 null 時日期為空字串；localtime 非執行緒安全 | 證據不足 [純] | 原版 ctime 同樣有靜態緩衝問題；空日期為我方防禦行為 |
| 61 | 空結果輸出檔頭+%%EOF，BoundingBox 為影像尺寸或 0 0 | 推定 | 原版無 region 時仍寫檔頭與 EOF；imSize=0 時 BoundingBox 0 0 0 0 |
| 62 | BoundingBox 用 imSize 而非 ptSize | 證據不足 | 原版 BoundingBox=ptSize；dpi=72 相同（同 #21） |

## E. PDF（63–80）

證據：CompatiblePdfWriter setupWriter（dll.c:106437）、startRegion
（106679）、finalizeRegion（106816）、endGroup（106854）、finalize
（106892）、writeLine（107338）、writeCurve（106325）。

| # | 項目 | 判定 | 說明 |
|---|---|---|---|
| 63 | 檔頭 %PDF-1.4 + 二進位註解 4 高位元組 | 查不到 | 樣本 4 bytes、現行 DLL 為雙重編碼 9 bytes；我方 5 bytes 與樣本同長不同值，無可照抄證據（audit-writer 已記錄） |
| 64 | 內容串流首行 0.09375 w | 一致 | setupWriter 字面常數 |
| 65 | 每 region 重寫 RG（描邊色）與 rg（填色），cake=2 群組內亦然，順序 RG→rg→gs | 一致 | startRegion（dll.c:106746–106784） |
| 66 | 首個輸出 region 顏色有效數字格式、其後 %.3f | 一致 | fixed 旗標黏性；被排除 region 不影響首色判定，我方以 buildGroups 後首 region 判定正確 |
| 67 | alpha 初始假設 255、僅變更時輸出 /Vmt<alpha> gs；回到 255 時輸出並登記 255 | 一致 | startRegion alpha 比較（dll.c:106780） |
| 68 | 已用 alpha 去重後遞增序寫入 ExtGState 物件 8 | 一致 | 原版 finalize 掃描 0–255 bool 陣列遞增輸出（dll.c:107088–107133），等價 |
| 69 | 路徑 m/l/c、Y 翻轉、無 h 閉合運算子 | 一致 | writeLine/writeCurve 旗標 1/2 才寫 m（dll.c:106371） |
| 70 | stroking≠0 用 f、=0 用 b；cake=2 整組一次 f/b | 一致 | finalizeRegion 旗標抑制、endGroup 一次輸出（dll.c:106826、106865） |
| 71 | 物件順序 5,6,4,3,1,7,8,2 | 一致 | finalize 逐物件核對（已驗證項） |
| 72 | MediaBox 用 imSize、Resources ProcSet[/PDF]+ExtGState 8 0 R、Contents 5 0 R | 一致 | finalize 物件 4（dll.c:107036） |
| 73 | 物件 7 ExtGState OPM 1、/R7 從不使用、>>endobj 同行 | 一致 | 已驗證項 |
| 74 | 物件 8 /Vmt<alpha> CA/ca 同值 %.3f | 一致 | alpha/255 double 與原版 float 256 值驗算全同 |
| 75 | Producer 自家字串而非原廠字串 | 推定 | 刻意偏離不冒用，已在代碼標明 |
| 76 | Length 寫正確值、trailer Size 寫 9 | 推定 | 原版 Length 少 1（文字模式 tellp）、Size 寫死 10 為其 bug，刻意不照抄 |
| 77 | xref 0 9、free entry、每 entry %010lld 00000 n + CRLF 共 20 bytes | 一致 | 原版 entry 格式相同；offsets 陣列索引 1–8 在界內 |
| 78 | 檔案 >9,999,999,999 bytes 時 xref offset 欄位溢出；整檔字串駐留記憶體 | 證據不足 [純] | 原版串流寫檔；我方 content+s 雙份複製，大圖記憶體約 2 倍輸出大小 |
| 79 | 空結果內容串流僅線寬行、物件完整、MediaBox 為影像尺寸或 0 0 | 推定 | 原版 setup/finalize 無條件執行 |
| 80 | Length 含內容串流尾端 CRLF | 一致 | stream 關鍵字換行後至 endstream 前的位元組數即 content.size() |

## F. AI（81–94）

證據：AiWriter setupWriter（dll.c:112300）、startGroup（112165）、
startRegion（112614）、finalizeRegion（112729）、endGroup（112754）、
finalize（112762）、writeCurve（112173）、writeLine（112830）。

| # | 項目 | 判定 | 說明 |
|---|---|---|---|
| 81 | Creator 自家字串；For/Title 固定值、CreationDate 空值 | 推定 | 原版 Creator 為 GNU libplot 樣式，刻意偏離；其餘欄位與 setupWriter 相同 |
| 82 | BoundingBox/HiResBoundingBox/ArtSize/PaperRect（缺空格怪癖）/Margin | 一致 | setupWriter 字串逐一對照（dll.c:112413–112512） |
| 83 | DocumentProcessColors/Fonts/NeededResources/AI5 旗標行群 | 一致 | 逐行對照 setupWriter |
| 84 | BeginLayer：Lb 行、(Layer 1) Ln、10.43 M、0.09375 w、[] 0.0000 d | 一致 | 字面常數（dll.c:112575–112581） |
| 85 | 每 region Xa 填色、stroking=0 才加 XA 描邊色，順序 Xa→XA→複合包裹 | 一致 | startRegion（dll.c:112676–112703） |
| 86 | 複合包裹 u/*u、子路徑間先填前一子路徑、結尾填色+*U/U | 一致 | writeLine/writeCurve 旗標 2 先寫 f/b（dll.c:112221、112878）；finalizeRegion 寫 *U/U（dll.c:112736） |
| 87 | 複合判定以 subs.size()>1，而非原版「複合子路徑清單非空」 | 錯誤 | 同色多個不相交外框（我方依色聚合）被誤判複合而加 u/*u 包裹；原版 startRegion 旗標來自 writeW 的 compound 清單非空（dll.c:35736）。視覺相同但格式偏離，且與 #26 同源 |
| 88 | cake=2 群組 u/U 與複合 u/*u 巢狀 | 一致 | startGroup/endGroup 各寫 u/U 兩字元行（dll.c:112165、112754） |
| 89 | 路徑 m/L/雙空格 C、Y 翻轉 | 一致 | writeCurve 運算子字串含前導空格（dll.c:112272） |
| 90 | stroking≠0 用 f、=0 用 b | 一致 | finalizeRegion 分支（dll.c:112736–112746） |
| 91 | alpha>50 才輸出且忽略 alpha 值 | 一致 | includeRegion 0x32 |
| 92 | 結尾 LB/EndLayer/PageTrailer/showpage/terminate×4/%%EOF | 一致 | finalize 逐行對照（dll.c:112778–112817） |
| 93 | 空結果仍輸出完整檔頭、圖層與 trailer | 推定 | 原版 setup/finalize 無條件執行 |
| 94 | HiResBoundingBox 後兩值 f2(im) 輸出 .00 | 一致 | 原版 fixed precision2 輸出整數尺寸 |

## G. DXF（95–132）

證據：DxfWriter writeCurve（dll.c:113095）、setupWriter（113419）、
startRegion（113447）、writeDxfHeader（113780）、layerName（114850 起）、
writer-part-dxf 全文。

| # | 項目 | 判定 | 說明 |
|---|---|---|---|
| 95 | group code 右對齊寬 3、CRLF；999 行自家字串 | 推定 | 格式與 dxflib 相同；999 原版為 dxflib 版本標記，刻意偏離 |
| 96 | HEADER：AC1015、HANDSEED FFFF 固定、INSUNITS 4、DIMEXE 1.25、TEXTSTYLE Standard、LIMMIN 0,0 | 一致 | writeDxfHeader 追加段（dll.c:113994–114031）+ 樣本 |
| 97 | 座標變換 x/72、(imH-y)/72、z=0 | 一致 | 原版 x·ptW/(72·imW) 於 pt=im 化簡；INSUNITS=mm 與英吋量級不一致為原版行為 |
| 98 | imW 或 imH 為 0 時 TX 回傳 x（未除 72）、TY 回傳 y（未翻轉未除 72） | 錯誤 [純] | 空結果或零尺寸時座標系不一致；原版此情形除以 imSize 為未定義，我方 fallback 亦不自洽 |
| 99 | real() %.16lf 去尾零保留一位小數、-0.0 正規化為 0.0 | 一致 | dxflib dxfReal 規格；整數值輸出 0.0/1.0 |
| 100 | real() 對 NaN/Inf 輸出 nan/inf 字面 | 錯誤 [純] | DXF 實數欄位不合法；異常座標應夾限（同 #20、#32） |
| 101 | handle 起始 0x10、大寫 hex 無前導零遞增、HANDSEED 不隨更新 | 推定 | 樣本 handle 序列起點與分配為 dxflib 內部行為；唯一性與引用完整性成立 |
| 102 | handle 分配順序：我方預分配 OBJECTS/BLOCK 等低號、實體接續；樣本 DICTIONARYVAR 在實體之後 | 證據不足 | audit-writer 以 handle 遮罩正規化比對一致；逐值重建 dxflib 分配序屬推定（writer-part-dxf §4） |
| 103 | numShapes 以「subs 非空的 ColorPath 數」計，而非 region 數 | 錯誤 | 原版預宣告圖層數＝shape 數；我方依色聚合使計數偏小，padWidth 與預宣告層數皆偏離（與 #26/#87 同源的資料模型差） |
| 104 | padWidth＝numShapes 十進位位數（9→1、10→2、100→3、0→1） | 一致 | layerName setw+setfill('0')；迴圈 n>=10 逐位進位正確 |
| 105 | cake≠2 圖層全數預宣告（含未用層）、實體序號逐可見且 include 的 region 遞增 | 一致 | writeDxfHeader 迴圈預宣告（dll.c:114453）；startRegion 計數器僅在 writeW 通過可見與 include 檢查後遞增（dll.c:113757） |
| 106 | cake=0 實體序號可超過預宣告層數（子路徑數 > ColorPath 數）產出未宣告圖層 | 錯誤 | #26+#103 的 DXF 具體後果：如 1 個 ColorPath 含 3 子路徑，實體用 shape0/1/2 但僅預宣告 shape0 |
| 107 | cake=2 圖層以 palette 顏色去重後預宣告 | 錯誤 | 原版 writeDxfHeader 逐 palette 條目寫 LAYER、不去重（dll.c:114380 起迴圈）；palette 含重複色時原版產重複圖層記錄，我方去重偏離 |
| 108 | cake=2 且 palette 空時改以 path 顏色預宣告；path 顏色不在 palette 時實體圖層未預宣告 | 錯誤 [純] | 原版僅依 palette 預宣告；我方 fallback 為自創行為，且 Result 不變量（path 色 ∈ palette）未強制 |
| 109 | LTYPE 25 種名稱/描述/圖案/總長（fabs 和） | 一致 | 已驗證項（描述補全後逐筆對照樣本） |
| 110 | LAYER 記錄：0 層 ACI 250、其餘 62=7、370=100、390=F、CONTINUOUS、表頭計數 layerNames+1 | 一致 | 樣本逐欄對照 |
| 111 | STYLE Standard 欄位（41=0.75、42=2.5、txt 等）與 DIMSTYLE 340 引用 | 一致 | 樣本逐欄對照 |
| 112 | VIEW/UCS 空表、APPID 僅 ACAD | 一致 | 表序與計數對照樣本 |
| 113 | DIMSTYLE 欄位值（含 143=0.03937007874016、105 handle） | 一致 | 樣本逐欄對照；writeDimStyle 原參數查不到但欄位值完整 |
| 114 | BLOCK_RECORD 表頭 70=1 但寫 3 筆、340 指向 LAYOUT | 一致 | dxflib 怪癖，已驗證項 |
| 115 | BLOCKS 三組空 block、67=1 僅 *Paper_Space、圖層 0 | 一致 | 樣本逐欄對照 |
| 116 | LINE 實體欄位序：0/5/100/100/8/62/370/6/10,20,30/11,21,31 | 一致 | dxflib writeLine 規格 |
| 117 | SPLINE 欄位序：屬性在 100 之前、70=8/71=3/72=8/73=4/74=0、knots 0×4+1×4、4 控制點 | 一致 | writeCurve spline 分支（dll.c:113190 起）+ formats.dll 欄位對應 |
| 118 | dxfMode 0=SPLINE、1 攤平門檻 0.002、2 門檻 0.0005、累積嚴格 > 門檻才保留 | 一致 | writeCurve 門檻選擇（dll.c:113316–113318） |
| 119 | dxfMode 無效值（3、-1）被當攤平（門檻 0.002） | 錯誤 | 原版僅 mode∈{1,2} 攤平、其餘走 SPLINE（(mode-1)>1 無號比較，dll.c:113190） |
| 120 | 攤平取樣 30 點、t=i/29、三次 Bernstein 求值、像素座標系判定 | 一致 | writeCurve SIMD 取樣迴圈（dll.c:113288–113315） |
| 121 | 攤平保留點索引偏移一位，且漏算 i=29 的二階差 | 錯誤 | 原版累積迴圈自 pts[2] 起算二階差、寫入 flags[1..28]（dll.c:113319–113347），即超門檻時標記前一點 i-1，且含 i=29 的貢獻標記 flags[28]；我方迴圈 i=2..28 標記 i 本身。保留點集合系統性不同，LINE 條數與端點皆偏離 |
| 122 | 攤平累積超門檻後清零、起訖點必保留、每段至少 1 條 LINE | 一致 | 原版 flags[0]/flags[29] 預設保留；我方 keep 含 0 與 29 |
| 123 | 反向子路徑攤平方向與 SPLINE 控制點順序 | 證據不足 | 原版攤平分支依 reversed 反轉控制點再取樣、由尾到頭輸出；spline 分支未見重排（推定不反）。我方子路徑方向已烘焙，攤平等價性待 #121 修正後驗證 |
| 124 | 子路徑未閉合且間距 >0.01 時補一條 closing LINE | 錯誤 | 原版不補 closing entity、靠端點重合隱含封閉（writer-part-dxf §1.6）；0.01 門檻為自創，間距 ≤0.01 時又留缺口 |
| 125 | OBJECTS 根字典六條目與順序 | 一致 | 已驗證項 |
| 126 | 空字典、ACDBDICTIONARYWDFLT+PLACEHOLDER、MLINESTYLE 欄位 | 一致 | 已驗證項 |
| 127 | ACAD_LAYOUT 字典條目序 Layout1/Layout2/Model；LAYOUT 物件序 Layout1/Model/Layout2 | 一致 | 已驗證項 |
| 128 | LAYOUT PlotSettings 欄位（pc3 路徑、70=688/1712、74、75、extents 含 ±1e20、330→BLOCK_RECORD） | 一致 | 已驗證項 |
| 129 | AcDbVariableDictionary DIMASSOC/HIDETEXT 與 DICTIONARYVAR×2 值 | 一致 | 已驗證項 |
| 130 | 結尾 ENDSEC+EOF、無 LIMMAX/EXTMIN 等額外變數 | 一致 | 樣本對照 |
| 131 | saveTextFile 以 binary 模式寫入（CRLF 不轉換）、開啟失敗與寫入失敗回報 err | 推定 | 原版 writer 直接開檔寫入並回報 Problem opening file；我方字串+存檔分離為介面設計 |
| 132 | saveTextFile 未 flush/close 後檢查（磁碟滿可能誤報成功）、成功時不清除 err、窄字元路徑 | 錯誤 [純] | f<<text 後僅查串流狀態，close 失敗不偵測；原版 writeVectorFileW 為寬字元路徑，中文路徑在 Windows ANSI codepage 下可能開啟失敗 |

## 可修清單（錯誤 21 項，依優先序分組）

1. **DXF 攤平保留點索引**（#121）：累積迴圈改為 i=2..29 算二階差、
   超門檻標記 i-1；影響所有 dxfMode 1/2 輸出的 LINE 端點與條數。
2. **cake=0 洞迴路與圖層計數**（#26、#103、#106，連帶 #87）：
   cake=0 只輸出外框迴路；DXF numShapes／預宣告層數改以 region
   （外框迴路）數計；AI 複合判定改以「含洞迴路」而非 subs>1。
3. **cake=2 空群組**（#24）：整組背景時仍輸出空群組包裹
   （SVG g、AI u/U、EPS closepath+色+fill、PDF f/b）；
   alpha 整組排除維持不輸出。
4. **無效模式值分支**（#25、#119、#9）：cake 非 1/2 比照 0；
   dxfMode 非 1/2 走 SPLINE；flattenMode 非 0/1/2 拒絕或夾限。
5. **EPS CreationDate**（#50）：改 ctime 等價格式（日空白補齊、
   英文縮寫），不用 locale strftime。
6. **DXF closing LINE**（#124）：移除 0.01 門檻補線；子路徑閉合
   由核心不變量保證。
7. **DXF 圖層預宣告忠實度**（#107、#108）：cake=2 逐 palette 條目
   預宣告不去重；移除 palette 空 fallback，或強制 Result 不變量。
8. **異常輸入防禦**（#5、#13、#20、#32、#98、#100）：
   pixels 尺寸驗證、Image::at 邊界 assert、座標 NaN/Inf/極大值
   夾限、DXF 零尺寸變換自洽。
9. **locale 小數點**（#36）：數值格式化後把小數逗號轉回點，
   或以 classic locale 格式化。
10. **saveTextFile**（#132）：flush+close 後檢查、成功清 err、
    Windows 寬字元路徑。

## 附註

- #24/#26/#87/#103/#106 同源於我方「依色聚合 ColorPath+子路徑」
  與原版「逐 segment region+複合清單」資料模型差；修法皆可在
  writer 層以子路徑有號面積（外框正、洞負）與背景旗標還原，
  不需改核心。
- 本段未發現緩衝溢位：所有 snprintf 緩衝皆有界；主要風險為
  異常座標截斷（#32）與輸入不變量未強制（#5、#20）。
