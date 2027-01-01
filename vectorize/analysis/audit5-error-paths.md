# 第五輪審計：錯誤路徑/邊界域

子報告：audit5-partA.md（引擎輸入/尺寸/取消/記憶體，167項）、
audit5-partB.md（數值/索引，182項）、audit5-partC.md（檔案IO/GUI，160項）。
合計比對 **509 項**（要求 ≥350）。原則：絕對證據才對齊行為；
防護性修正（原版 assert/abort/無守衛處）明標，不複製中止行為。

## 統計

| 子域 | 比對 | 一致/符合 | 錯誤-絕對 | 錯誤-防護/嚴重+缺口 | 查不到/無證據 |
|---|---:|---:|---:|---:|---:|
| A 引擎輸入 | 167 | 46 | 18 | 60 | 43 |
| B 數值/索引 | 182 | 152 | 1 | 21 | 8 |
| C IO/GUI | 160 | 19 | （嚴重28） | 缺口46+部分43 | 24 |
| 合計 | 509 | 217 | 19+ | 170 | 75 |

## 原版關鍵證據

- `loadImageFromMemory`→`Preprocessor::loadFromMemory`（dll.c:64561）：
  `a6*a5` 非零才 setSize+複製+premultiply，回 0/1；無長度參數。
- `shrinkImageAsNeeded`（88145）上限 1,600,000 px；EXE 字串
  「too large to be processed」「Out of memory」「Cannot Overwrite
  Source File」「Cannot Open/Save While Processing」「Image too large」
  （剪貼簿）、「Failed To Open/Save File」。
- 取消：`cancelTask`（89684）只設 flag；`triggerProgress`（33795）
  callback 回真 throw CancelTaskException；`_wassert` 全檔 542 處
  （Array 索引、Cholesky、prior type1 等中止路徑，不照抄）。

## 本輪已修正

### 引擎（src/engine.cpp，防護為主）
1. 入口驗證：`vectorize`/`vectorizeFromLabels` 查 `pixels.size()==W*H`
   （原只查 W/H，pixels 不足 at() 越界 UB；classify 已有同檢）。
2. labels 越界值（<-1 或 ≥palette）正規化為 -1；palette 空回空結果。
3. Settings/EngineParams 有限性 sanitize：NaN/Inf/負值回退 preset 預設、
   colors 夾 1..24、迭代數上限、fixedPalette 夾 256（costCache 乘積）。
4. NaN 鏈斷點（B060，logo_aa 可達）：GM contrib denom==0/非有限跳過、
   blind 步 fNew 非有限回退（原版同病無守衛）、beta 非有限歸零、
   chainComp floor cast 前 isfinite（NaN cast 為 UB）。

### 檔案 IO（src/image_io.cpp，防護）
5. inflate 輸出上限 512MB（zip-bomb）；EOF -1 全檢：clen 255 越界寫、
   repeat/ext/dist EOF、dist=0 越界讀全修。
6. PNG：IHDR len≥13、bitDepth/colorType 組合白名單（bitDepth=0 除零）、
   interlace 0/1、像素數上限 1e8（原版 too-large/shrink 證據，門檻為防護值）。
7. BMP：H=INT32_MIN abs UB、尺寸/像素上限；PPM：nextInt 溢位、
   maxv≤65535、截斷回失敗（原靜默補黑成功）。
8. `loadImageFile` 失敗不污染 out（先載 tmp）。

### CLI/GUI
9. CLI 參數逐項解析：--remove-bg 無值（原配對錯位）、未知選項報錯、
   數值 strtod 全檢+有限性（--smooth nan 原直入引擎）、輸入=輸出阻擋
   （原版 Cannot Overwrite Source File 絕對證據）。
10. GUI 背景執行緒 catch(...)（原僅 bad_alloc，其他例外 terminate）。

## 未修正（明示）
- premultiply 缺失、progress 百分比自創、空圖回空成功 vs 原版 load
  失敗、取消粒度（階段 vs 進度觸發 throw）：絕對偏離已文件化，
  架構級未改（audit5-partA D/P2）。
- CRC/Adler/zlib header 未驗、寫檔 CREATE_ALWAYS 先截斷、批次同 stem
  互覆、剪貼簿 CF_DIB GlobalSize、訊息泵重入：partC P0/P1 列明未修。
- 超大圖引擎內 shrink/cap 未移植（loader 上限先擋）；全管線 bad_alloc
  僅 GUI 層捕捉；globalPrng 並發 race。
- prior type1/CG line type1 原版 abort：保留安全偏離（B068 等）。

## 驗證
- ASAN+UBSAN（-fno-sanitize-recover=all）編譯通過；官方 Samples
  四張 exit 0 無 sanitizer 報告（節點隨並行審計改動浮動，O2 實測
  233/507/382/245，官方 128/381/253/280）。
- 損壞輸入實測全正確拒絕 exit 1：空檔、截斷 PNG、bitDepth=0、
  宣告 100000²、PPM 溢位尺寸、PPM 截斷；1x1 正常完成；
  --smooth nan 拒絕、輸入=輸出拒絕、--remove-bg 無值正常。
- 未做 Windows 實機驗證（GUI catch 路徑）。
