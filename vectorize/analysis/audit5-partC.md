# 第五輪錯誤路徑審計 子域C：檔案IO / GUI錯誤處理

- 範圍（唯讀，未改碼）：`src/image_io.cpp`（358行）、`src/main_win32.cpp`（3813行）、`src/main_cli.cpp`（71行）；`saveTextFile` 在 engine.cpp:3944 僅作 CLI 寫檔路徑參照。
- 原版證據來源：`strings "analysis/vm-install/PFiles64/Vector Magic/Vector Magic.exe"`、`analysis/gui-*.md`、`analysis/audit2-gui-behavior.md`。
- 重要前提：原版 EXE 內含 Qt6Gui + `imageformats/qgif.dll,qjpeg.dll,qico.dll,qsvg.dll`，PNG/BMP/PPM 解碼由 Qt QImage 負責，EXE 字串**沒有** PNG chunk/CRC/inflate 層級錯誤訊息。故解碼器內部項判定多為「?無證據」=無原版直接證據、依格式規格與 Qt 一般行為推定，不可宣稱原版如此；GUI 層訊息則有字串證據。另注意本實作 GUI 先走 GDI+ `Bitmap::FromFile`（main_win32.cpp:686,1958），`image_io` 僅 GDI+ 失敗後備援與 CLI 唯一路徑——損壞檔在 GUI 可能先被 GDI+ 接受/拒絕，行為與備援路徑不一致本身即一項缺口（C095）。
- 判定：✓符合（有證據且行為對齊）／△部分（有處理但訊息、時機或完整性不足）／✗缺口（未處理）／⚠嚴重（可崩潰、OOM、越界、資料遺失/誤覆寫）／?無證據（原版無直接證據，規格推定）。

## 原版證據代碼（EXE 字串原文）

| 代碼 | 原文 |
|---|---|
| E-OPEN | `Failed to open the file:` / `Failed To Open File` / `Failed To Open File(s)` |
| E-EXT | `File extension not recognized.  Failed to open the file:` / `File extension(s) not recognized.  Failed to open (some) file(s).` |
| E-SAVE | `Could not open file for writing:` / `Failed To Save File` |
| E-NOSAVE | `Cannot Save Vector Image` / `No Vectorized result is currently available.` / `If you wish to save a result, please complete a vectorization by following the vectorization wizard.` |
| E-BUSY | `Cannot Open Image While Processing` / `You are current processing another image.` / `Cannot Save Vector Image While Processing` / `There is an active processing job.` |
| E-SRC | `Cannot Overwrite Source File.` / `Export filename is the same as the source filename.  Please enter a different filename.` |
| E-OW | `This file already exists:` / `These files already exist:` / `Overwrite?` / `Overwrite Existing Files?` |
| E-FNAME | `Filename is empty.  Please enter a valid filename.` / `Invalid filename.` / `Directory does not exist.` / `Create directory?` / `Directory Does Not Exist.` |
| E-OOM | `Vector Magic Desktop Edition has run out of memory and will now close.` / `You can either close other programs to try to free up more memory, or shrink your image before processing it to require less memory.` / `Out of memory` |
| E-BATCH | `Starting batch processing of %1 images...` / `None of the selected files can be processed.` / `Please allow overwriting, change the export directory, or add additional files.` / `Would Overwrite:` / `The user has decided to overwrite any existing files.` / `The user has decided to skip any files that would overwrite exising files.` / `No Files To Process.` / `Failed To Add File(s)` / `Some/all of the selected filenames have already been added and have been ignored.` |
| E-BOW | `Overwrite Existing File(s)?` / `Some file(s) already exist. How would you like to proceed?` |
| E-CLIP | `Paste from Clipboard` / `Image currently on clipboard shown to the left.` / `[From clipboard]` / `clipboard.png`；gui-missing-pages.md:131-135 無圖顯示 `No image on clipboard` 兩行且按鈕停用、過大 `clipboard_too_large.png`+`Image too large`、`QClipboard::dataChanged()→updateClipboardPixmap()` |
| E-FMT | `All Image Formats (*.png *.jpg *.jpeg *.bmp *.tif *.tiff *.gif *.ppm .pgm *.pbm *.xpm)`（原版 `.pgm` 漏 `*`）及分類濾鏡 BMP/GIF/JPG/PNG/TIF |
| E-SET | `Unable to write Vector Magic settings` |
| E-UNSPEC | `Unspecified error.` |
| E-DROP | `Would you like to return to the start page and add these images?` / `Return to Start of Wizard?`；audit2-gui-behavior.md:330 `Images may only be added` 非起始頁詢問 |

## A. image_io 通用讀檔與 inflate（C001–C024）

| 編號 | 項目（錯誤路徑） | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C001 | readAll 開檔失敗與空檔同回 `{}`，上層一律「cannot open」 | image_io.cpp:10-14,350 | E-OPEN | △部分 | 回傳錯誤碼/errno，區分不存在、權限、空檔 |
| C002 | readAll 無檔案大小上限，超大檔全載入記憶體 | image_io.cpp:10-14 | E-OOM | ⚠嚴重 | 先取檔案大小設上限（如數百MB）再讀 |
| C003 | readAll 以 istreambuf_iterator 逐字讀，大檔極慢且中途讀取錯誤（網路磁碟中斷）不偵測、回傳截斷資料當成功 | image_io.cpp:13 | E-OPEN | ✗缺口 | 以大小預配置＋read()，檢查 gcount/failbit |
| C004 | 路徑為目錄/FIFO/裝置時 ifstream 行為未定義（可能阻塞或空讀） | image_io.cpp:11 | E-OPEN | ✗缺口 | 開檔前檢查一般檔案屬性 |
| C005 | readAll 配置失敗 bad_alloc 未捕捉，GUI/CLI 直接 terminate | image_io.cpp:13 | E-OOM | ⚠嚴重 | 呼叫端統一 try/catch 或大小預檢 |
| C006 | inflate 無輸出上限：zip-bomb 式 IDAT 可膨脹至任意大小 OOM | image_io.cpp:66-143 | E-OOM | ⚠嚴重 | 傳入預期 raw 大小上限，超限即失敗（最優先） |
| C007 | inflate 逐 byte push_back，膨脹攻擊同時 CPU 耗盡、無取消機制 | image_io.cpp:125,136 | E-OOM | ✗缺口 | 預配置至預期大小、批次寫入、檢查取消旗標 |
| C008 | BitReader.bits() EOF 回 -1，動態表 clen 以 uint8_t(-1)=255 寫入，Huffman::build counts[255] 越界寫 | image_io.cpp:21-30,104 | 無（Qt 解碼） | ⚠嚴重 | 每處 bits() 先驗 <0；build 驗 lengths[i]<=15 |
| C009 | hlit/hdist/hclen 讀取 EOF 時 -1 參與運算（hlit=256、hdist=0）未即時拒絕 | image_io.cpp:97-98 | 無 | ✗缺口 | 三值逐一驗 EOF 與範圍 |
| C010 | 重複碼 16/17/18 的 rep 讀取 EOF 得 2/2/10，靜默續行 | image_io.cpp:112-121 | 無 | ✗缺口 | rep 計算前驗 bits()>=0 |
| C011 | rep 超出 total 時靜默截斷（i<total 條件），應為格式錯誤卻被接受 | image_io.cpp:114,117,120 | 無 | ?無證據 | rep 使 i>total 即回 false |
| C012 | LEN_EXT/DIST_EXT 讀取 EOF 得 -1：len 變小、dist 可變 0，from=out.size() 後 out[from+i] 越界讀 | image_io.cpp:130-136 | 無 | ⚠嚴重 | ext 值驗 >=0 且 d>=1 |
| C013 | stored block NLEN 未驗證（僅跳過 4 byte），損壞資料被接受 | image_io.cpp:79-85 | 無 | ?無證據 | 驗 len ^ NLEN == 0xFFFF |
| C014 | stored block len 檢查 pos+len>size 在 32-bit size_t 可能溢位 | image_io.cpp:83 | 無 | ?無證據 | 用 len>size-pos 形式 |
| C015 | Huffman build 允許不完整碼（left>0），decode 可能走入未定義路徑回 -1 或誤解 | image_io.cpp:42-47 | 無 | ?無證據 | 依 zlib 規則：不完整碼僅單一碼等特例允許 |
| C016 | Huffman build 未驗 lengths 值域（>15 時 counts 越界，見 C008） | image_io.cpp:40 | 無 | ⚠嚴重 | 入口逐一驗 <=15 |
| C017 | decode symbols 索引未做邊界檢查，依賴 build 正確性 | image_io.cpp:54-64 | 無 | ?無證據 | 斷言 index+(code-first)<symbols.size() |
| C018 | btype==3 保留值正確拒絕 | image_io.cpp:123 | 無 | ✓符合 | 維持 |
| C019 | 距離 d>out.size() 正確拒絕（但 d==0 見 C012） | image_io.cpp:134 | 無 | △部分 | 補 d>=1 |
| C020 | sym 286/287（li>=29）與 dsym 30/31 正確拒絕 | image_io.cpp:129,132 | 無 | ✓符合 | 維持 |
| C021 | zlib header（CMF/FLG/FCHECK/FDICT）完全未驗，跳 2 byte 即 inflate | image_io.cpp:171-172 | 無 | ?無證據 | 驗 CM=8、FCHECK、FDICT 時拒絕或處理 |
| C022 | Adler-32 未驗證，損壞 IDAT 靜默產生錯圖（註解明載） | image_io.cpp:171 | 無 | ?無證據 | 驗 Adler，失敗回錯誤 |
| C023 | inflate 結束後尾端垃圾/多餘資料不檢查 | image_io.cpp:139-142 | 無 | ?無證據 | 至少記錄/可選嚴格模式 |
| C024 | inflate 失敗訊息僅「PNG inflate failed」，無位置/原因 | image_io.cpp:172 | E-UNSPEC | △部分 | 帶入失敗階段供 GUI 顯示 |

## B. PNG（C025–C058）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C025 | 簽名檢查正確（8 byte 全驗） | image_io.cpp:147 | E-EXT | ✓符合 | 維持 |
| C026 | chunk CRC 完全未驗，損壞 chunk 靜默接受 | image_io.cpp:154-168 | 無 | ?無證據 | 驗 CRC32，IHDR/PLTE/IDAT 錯誤即拒絕 |
| C027 | chunk len 截斷時 break 後以已讀資料續行，可能用半截 PLTE/IDAT 產圖或誤報 header 錯 | image_io.cpp:158 | E-OPEN | ✗缺口 | 截斷即明確錯誤，不續行 |
| C028 | IHDR len<13 時 data[8..12] 越 chunk 讀（近 EOF 時越 buf） | image_io.cpp:159-161 | 無 | ⚠嚴重 | 驗 IHDR len==13 |
| C029 | 多個 IHDR 後者覆寫前者、PLTE 重複 append、chunk 順序（PLTE 在 IDAT 後）不驗 | image_io.cpp:159-167 | 無 | ?無證據 | 狀態機驗順序與唯一性 |
| C030 | 未知 critical chunk 被忽略（規格應拒絕），未知 ancillary 忽略正確 | image_io.cpp:167 | 無 | ?無證據 | 大寫首字母未知 chunk 拒絕 |
| C031 | 無 IEND 也接受；IEND 後垃圾忽略 | image_io.cpp:166,168-173 | 無 | ?無證據 | 要求 IEND 存在 |
| C032 | W/H 為 rd32 轉 int，>2^31 成負值被 W<=0 擋下（實作定義行為） | image_io.cpp:160,170 | E-OOM | △部分 | 以 uint32 讀並設尺寸上限 |
| C033 | 無尺寸/像素總量上限，偽造 100000×100000 先 assign pixels 再驗 raw，OOM | image_io.cpp:170-176 | E-OOM | ⚠嚴重 | 配置前以 W*H 與 raw 預期量交叉驗證＋上限 |
| C034 | 先 inflate 全量（無上限 C006）才知 raw 是否足夠，順序使 bomb 先爆 | image_io.cpp:171-176 | E-OOM | ⚠嚴重 | 由 IHDR 算預期 raw 大小傳入 inflate 上限 |
| C035 | bitDepth 非法值（0,3,5,6,7,9…）不驗：0 時 mask=0 除以零崩潰、shift 為負 UB | image_io.cpp:161,214-222 | 無 | ⚠嚴重 | 白名單 {1,2,4,8,16} |
| C036 | colorType 非法值（1,5,7）不驗，channels 預設 4 當 RGBA 解 | image_io.cpp:161,174 | 無 | ✗缺口 | 白名單 {0,2,3,4,6} |
| C037 | bitDepth×colorType 非法組合不驗（type3+16、type2/4/6+1/2/4）產錯圖 | image_io.cpp:174,228-251 | 無 | ✗缺口 | 依 PNG 規格組合表驗證 |
| C038 | compression/filter method byte（data[10],data[11]）未驗 | image_io.cpp:161 | 無 | ?無證據 | 非 0 拒絕 |
| C039 | interlace 非 0/1 值一律當 Adam7 七趟解 | image_io.cpp:161,179-180 | 無 | ✗缺口 | 僅允許 0/1 |
| C040 | PLTE len 非 3 倍數尾巴靜默丟、>256 色不驗、type3 無 PLTE 不報錯 | image_io.cpp:162-163 | 無 | ✗缺口 | 驗 len%3==0、1..256、type3 必有 PLTE |
| C041 | palette 索引越界（idx>=palette.size()）靜默黑像素不報錯 | image_io.cpp:244 | 無 | ✗缺口 | 越界即錯誤或至少計數警告 |
| C042 | tRNS 用於 type3 時 idx 越界有防護（僅套用範圍內） | image_io.cpp:245 | 無 | ✓符合 | 維持 |
| C043 | tRNS type2（RGB 透明色）完全忽略，透明變不透明 | image_io.cpp:234-235 | 無 | ✗缺口 | 實作 16-bit RGB tRNS 比對 |
| C044 | tRNS type0 換算公式低 bitDepth 時 tv 可能 >255 永不相等；16-bit 僅比高位元組 | image_io.cpp:230-232 | 無 | △部分 | 以原始 sample 值比對再縮放 |
| C045 | tRNS 出現在 PLTE 前、重複 tRNS 覆寫、type4/6 帶 tRNS 均不驗 | image_io.cpp:164-165 | 無 | ?無證據 | 順序/適用性驗證 |
| C046 | 16-bit sample 取高位元組（合理降階）但 alpha/灰階同此，無提示 | image_io.cpp:218 | 無 | △部分 | 文件標明或做正確縮放 |
| C047 | 低 bitDepth 灰階縮放 v*255/mask 正確；但 type2 低深度（非法組合）同路徑產錯色 | image_io.cpp:219-222 | 無 | △部分 | 隨 C037 一併擋 |
| C048 | rowBytes 以 size_t 計算但 pw*channels*bitDepth 中間值型別需確認 32-bit 溢位 | image_io.cpp:186 | E-OOM | ?無證據 | 全程 size_t/uint64 並查上限 |
| C049 | raw 截斷逐列檢查 rp+1+rowBytes，正確回「PNG data truncated」 | image_io.cpp:190 | E-OPEN | ✓符合 | 維持（但 img 已部分寫入，見 C057） |
| C050 | filter 型別 >4 在逐 byte 迴圈內才報錯，且已改寫 cur 前段 | image_io.cpp:191-209 | 無 | △部分 | 列首先驗 filter 0..4 |
| C051 | raw 多餘資料（列數超過 H）靜默忽略 | image_io.cpp:188-255 | 無 | ?無證據 | 嚴格模式檢查 rp==raw.size() |
| C052 | Adam7 空趟 pw/ph<=0 跳過，公式對小圖正確 | image_io.cpp:182-184 | 無 | ✓符合 | 維持 |
| C053 | gAMA/iCCP/sRGB/cHRM 忽略，色彩管理與 GDI+/Qt 路徑不一致 | image_io.cpp:154-168 | 無 | ?無證據 | 至少文件標明；或套用 sRGB 假設一致化 |
| C054 | APNG（acTL/fcTL）忽略，只解第一幀靜默 | image_io.cpp:154-168 | 無 | ?無證據 | 偵測 acTL 提示僅取首幀 |
| C055 | IDAT 總量無上限且 insert 複製，與 buf+raw+pixels 三份記憶體並存 | image_io.cpp:165,171 | E-OOM | ✗缺口 | 串流 inflate 或釋放 buf/idat 時機提前 |
| C056 | idat.size()<2 擋下，但 =2（僅 zlib header）進 inflate 後失敗訊息含糊 | image_io.cpp:170-172 | E-UNSPEC | △部分 | 明確「IDAT 空」錯誤 |
| C057 | 失敗時 img 已被改寫（寬高/pixels 部分），呼叫端若沿用舊 img 會拿到半成品 | image_io.cpp:175-176,190,208 | E-OPEN | ✗缺口 | 先解至暫存 Image，成功才 move 給 out |
| C058 | err 訊息全英文且 GUI 丟棄不用（見 C098），使用者只見泛用訊息 | image_io.cpp:147,170,172,190,208 | E-OPEN | △部分 | GUI 顯示 err 細節（繁中對照） |

## C. BMP（C059–C078）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C059 | 簽名與最小長度 54 檢查存在 | image_io.cpp:262 | E-EXT | ✓符合 | 維持 |
| C060 | DIB header size（buf[14]）未驗：OS/2 12-byte core header、BITMAPV4/V5 均以 40-byte 欄位硬讀 | image_io.cpp:263-267 | 無（Qt 解碼） | ✗缺口 | 依 header size 分流或明確拒絕非 40+ |
| C061 | planes 欄位未驗（應為1） | image_io.cpp:263-267 | 無 | ?無證據 | 驗 planes==1 |
| C062 | bpp 僅 8/24/32：1/4/16bpp 合法 BMP 被拒（GUI 靠 GDI+ 救、CLI 無救） | image_io.cpp:266,269 | E-FMT | △部分 | 補 1/4bpp palette 與 16bpp 或訊息標明 |
| C063 | compression 非 0 全拒：RLE8/RLE4/BI_BITFIELDS 合法 BMP 被拒 | image_io.cpp:267,269 | E-FMT | △部分 | 至少 BI_BITFIELDS 32bpp 常見格式支援 |
| C064 | W<=0 拒絕、H==0 拒絕、負 H top-down 處理正確 | image_io.cpp:264-272 | 無 | ✓符合 | 維持 |
| C065 | H=INT_MIN 時 abs(H) UB | image_io.cpp:272 | 無 | ⚠嚴重 | 先轉 int64 再取絕對值並設上限 |
| C066 | 無尺寸上限，偽造大 W/H 先 resize pixels 後才查截斷，OOM | image_io.cpp:280-282 | E-OOM | ⚠嚴重 | 配置前以檔案大小反推可容納像素上限 |
| C067 | dataOff 未驗：可指向 header/palette 內、為 0、或遠超檔案 | image_io.cpp:263,285 | 無 | ✗缺口 | 驗 dataOff>=14+headerSize+palette 且 <size |
| C068 | 列截斷檢查僅 row>=size，列內不足以逐像素邊界檢查靜默補黑，截斷檔「成功」產半黑圖 | image_io.cpp:286-297 | E-OPEN | ✗缺口 | 預驗 dataOff+rowBytes*H<=size，不足即錯誤 |
| C069 | palette colorsUsed>256 不驗，迴圈靠 buf 邊界停，palette 半截靜默 | image_io.cpp:275-278 | 無 | ✗缺口 | 驗 <=256 且 palette 完整存在 |
| C070 | palOff=14+rd32 未驗溢位/越界（64-bit size_t 下僅越界、迴圈不執行→全黑） | image_io.cpp:277-278 | 無 | ✗缺口 | 驗 palOff 範圍 |
| C071 | 8bpp 索引越 palette 靜默黑，不報錯 | image_io.cpp:294 | 無 | ✗缺口 | 同 C041 |
| C072 | 24/32bpp 逐像素邊界檢查防越界讀（雖靜默補黑） | image_io.cpp:290-293 | 無 | △部分 | 改整列預驗後移除逐像素檢查兼顧效能 |
| C073 | 32bpp alpha 全 0 視為不透明（常見 BMP 慣例） | image_io.cpp:300-304 | 無 | ✓符合 | 維持；剪貼簿路徑應一致（C123） |
| C074 | bfSize 欄位忽略、檔案尾多餘資料忽略 | image_io.cpp:261-306 | 無 | ?無證據 | 可接受，文件標明 |
| C075 | rowBytes 公式 ((W*bpp+31)/32)*4 正確含 padding | image_io.cpp:282 | 無 | ✓符合 | 維持 |
| C076 | 失敗（BMP truncated）時 img 已 resize 部分寫入，同 C057 | image_io.cpp:280-286 | E-OPEN | ✗缺口 | 暫存後 move |
| C077 | 色彩空間/ICC（V4/V5 profile）忽略 | image_io.cpp:261-306 | 無 | ?無證據 | 文件標明 |
| C078 | err 僅「unsupported BMP format」不分 bpp/compression/尺寸原因 | image_io.cpp:270 | E-UNSPEC | △部分 | 細分錯誤原因 |

## D. PPM/PGM 與分派（C079–C094）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C079 | 僅 P6/P5/P3/P2，P1/P4（PBM）/P7（PAM）拒絕；但 GUI 副檔名清單含 .pbm，開檔必失敗 | image_io.cpp:309；main_win32.cpp:662 | E-FMT（*.pbm 在清單） | ✗缺口 | 補 P1/P4 或自清單移除 .pbm |
| C080 | nextInt 數字溢位 int UB（超長數字串） | image_io.cpp:324-325 | 無 | ⚠嚴重 | 累加上限檢查 |
| C081 | 負號/非數字 token 使 nextInt 回 0，W/H/maxv 檢查擋下（標頭） | image_io.cpp:327-328 | 無 | △部分 | 明確 token 合法性檢查 |
| C082 | ASCII 資料缺 token 時 nextInt 回 0 補黑「成功」，截斷不報錯 | image_io.cpp:340 | E-OPEN | ✗缺口 | 計數已讀 sample，不足即錯誤 |
| C083 | binary 資料截斷補 0「成功」，不報錯 | image_io.cpp:337-338 | E-OPEN | ✗缺口 | 預驗 pos+W*H*ch*bytes<=size |
| C084 | 無尺寸上限，偽造 W/H 先 resize 再讀，OOM（同 C033/C066） | image_io.cpp:330-332 | E-OOM | ⚠嚴重 | 配置前以檔案大小驗證 |
| C085 | maxv>255（16-bit）取高位元組且 pos+=2 不查邊界；maxv>65535 不驗 | image_io.cpp:337 | 無 | ✗缺口 | 驗 maxv<=65535，正確 16-bit 縮放 |
| C086 | maxv<255 縮放正確；但 sample 值 >maxv 不驗、縮放後可 >255 截斷成 uint8 繞回 | image_io.cpp:341,343 | 無 | ✗缺口 | clamp 或拒絕超值 sample |
| C087 | binary 標頭後僅跳 1 個 whitespace，CRLF 檔 \n 被當第一像素全圖偏移一 byte | image_io.cpp:329 | 無 | ✗缺口 | 處理 \r\n 為單一分隔 |
| C088 | 註解 # 處理存在；註解在 maxv 後、二進位資料前會被當像素 | image_io.cpp:317-318,329 | 無 | △部分 | 標頭解析統一走 nextInt 後定位 |
| C089 | 「P6x」等黏連 token 靠 nextInt 回 0 間接擋下，訊息含糊 | image_io.cpp:308-328 | E-UNSPEC | △部分 | 驗 magic 後須為 whitespace/註解 |
| C090 | isspace/isdigit 傳 uint8_t 提升 int，安全 | image_io.cpp:318-324 | 無 | ✓符合 | 維持 |
| C091 | 分派僅看首 byte：PNG 只驗 137+'P'（完整簽名在 loadPng 再驗）、「BM」文字檔進 BMP、「P*」任意進 PNM | image_io.cpp:351-353 | E-EXT | △部分 | 分派前驗完整 magic |
| C092 | 內容與副檔名不一致時 CLI 以內容為準、GUI 以副檔名先擋，行為不一致 | image_io.cpp:348-355；main_win32.cpp:681 | E-EXT | △部分 | 統一策略並文件化 |
| C093 | 不支援格式訊息標明僅 PNG/BMP/PPM，但 GUI 清單含 jpg/gif/tif 靠 GDI+，CLI 訊息易誤導 | image_io.cpp:354 | E-FMT | △部分 | 訊息分 GUI/CLI 情境 |
| C094 | loadImageFile 失敗時 out 可能已被部分改寫（C057/C076），且 err 未保證清空/設定一致 | image_io.cpp:348-356 | E-OPEN | ✗缺口 | 暫存 move＋err 一律設定 |

## E. GUI 開檔 / 存檔（C095–C116）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C095 | GUI 先 GDI+ 後備援解碼器：同一損壞檔兩路徑接受/拒絕與色彩結果不一致，無記錄 | main_win32.cpp:686-695,1958-1959 | E-FMT（Qt 單一路徑） | △部分 | 固定優先序並在失敗訊息註明路徑 |
| C096 | 處理中開啟阻擋（loadImage/openDialog/paste 三處） | main_win32.cpp:676,750,775 | E-BUSY | ✓符合 | 維持 |
| C097 | 副檔名不辨識訊息含路徑 | main_win32.cpp:681-684 | E-EXT | ✓符合 | 維持；hasImageExtension 取最後一個點，目錄名含點而檔名無副檔名時誤判，宜先取檔名段 |
| C098 | 開檔失敗丟棄 err 細節，僅「無法開啟檔案：路徑」，權限/損壞/不支援不分 | main_win32.cpp:690-693 | E-OPEN＋E-UNSPEC | △部分 | 附 err 與 GetLastError 原因 |
| C099 | GDI+ LockBits 失敗有訊息，但 W/H 為 0 或超大時 resize 先行，bad_alloc 未捕捉崩潰 | main_win32.cpp:698-707 | E-OOM | ⚠嚴重 | 尺寸上限＋try/catch 包 loadImage |
| C100 | GDI+ Stride 可能為負（bottom-up）未處理，row 指標計算越界 | main_win32.cpp:709 | 無 | ?無證據 | 以 abs(Stride) 與 Scan0 方向處理 |
| C101 | 開檔成功即 addRecent＋改標題，後續 vectorize OOM/取消仍留下 Recent 與新圖狀態 | main_win32.cpp:719-744 | E-OOM | △部分 | 可接受但應文件化；或成功後再記 |
| C102 | openDialog 取消與錯誤不分（CommDlgExtendedError 未查），MAX_PATH 長路徑截斷/失敗無訊息 | main_win32.cpp:755-771 | E-OPEN | ✗缺口 | 查 CommDlgExtendedError、緩衝放大或長路徑支援 |
| C103 | initialDir 不存在時對話框行為未處理（Recent Dir 已刪） | main_win32.cpp:770,2784 | E-FNAME | △部分 | 傳入前驗目錄存在 |
| C104 | 存檔處理中阻擋、無結果阻擋，訊息對齊原版 | main_win32.cpp:864-873,2130-2131,2218-2219,2455-2456 | E-BUSY/E-NOSAVE | ✓符合 | 維持 |
| C105 | saveDialog fmt 未驗範圍即索引 kFormatExt[fmt]/filters[fmt]（內部呼叫目前安全） | main_win32.cpp:878,887,890 | 無 | △部分 | 入口 clamp 0..4 同其他處 |
| C106 | 剪貼簿圖 stem 為空，預設檔名變「.svg」 | main_win32.cpp:875-879 | E-FNAME | ✗缺口 | 空 stem 給預設名（如 clipboard） |
| C107 | 存檔對話框無 OFN_OVERWRITEPROMPT，改手動檢查：檢查與寫入間 TOCTOU、目錄存在也先問覆寫再失敗 | main_win32.cpp:891,903-905 | E-OW | △部分 | 用 OFN_OVERWRITEPROMPT 或檢查 FILE_ATTRIBUTE_DIRECTORY 先行 |
| C108 | 覆寫來源阻擋（save/quick/PNG 三處），samePathCI 以 GetFullPathName 正規化 | main_win32.cpp:898,2161,2467,859-862 | E-SRC | ✓符合 | 維持；symlink/硬連結/8.3 短名仍可繞過，宜以檔案 ID 比對 |
| C109 | writeFileUtf8 CREATE_ALWAYS 先截斷既有檔，寫入中途失敗（磁碟滿）原檔已毀 | main_win32.cpp:836-844 | E-SAVE | ⚠嚴重 | 寫暫存檔＋MoveFileEx 原子取代 |
| C110 | WriteFile 部分寫入不重試（僅比對 written），>4GB text DWORD 截斷，CloseHandle 失敗忽略（延遲寫錯誤遺失） | main_win32.cpp:840-843 | E-SAVE | ✗缺口 | 迴圈寫完、查大小、查 CloseHandle/Flush |
| C111 | 寫檔失敗訊息不含 GetLastError 原因（權限/唯讀/磁碟滿/路徑過長不分） | main_win32.cpp:913-914,2170,2224,2498 | E-SAVE | △部分 | 附系統錯誤文字 |
| C112 | exportText 配置失敗 bad_alloc 在 UI 執行緒未捕捉崩潰 | main_win32.cpp:849-858,906 | E-OOM | ⚠嚴重 | 存檔路徑 try/catch＋E-OOM 訊息 |
| C113 | quickSave 檔名驗證：空/非法字元/「.」「..」有擋 | main_win32.cpp:2135-2142 | E-FNAME | ✓符合 | 維持 |
| C114 | quickSave 未擋保留裝置名（CON/PRN/AUX/NUL/COM1）、尾隨空白/點、超長檔名；「a.b」被截成 a 靜默改名 | main_win32.cpp:2136-2143 | E-FNAME | ✗缺口 | 補保留名與尾隨字元檢查、截副檔名僅限已知格式 |
| C115 | quickSave 目錄不存在詢問建立，但 CreateDirectory 單層、父目錄不存在即失敗訊息含糊；folder 尾斜線造成雙斜線（無害） | main_win32.cpp:2148-2159 | E-FNAME（Create directory?） | △部分 | 遞迴建立或訊息說明 |
| C116 | PNG 匯出：W/H 靜默 clamp 1..8192、_wtoi 垃圾輸入變 1、result 寬高 0 時除零、Bitmap 狀態未查、編碼器缺失與寫檔失敗同訊息 | main_win32.cpp:2457-2499 | E-SAVE | ✗缺口 | 輸入驗證＋分開錯誤原因＋查 bmp.GetLastStatus |

## F. 剪貼簿 / 拖放（C117–C128）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C117 | OpenClipboard 失敗（被他程式占用）靜默 return false，無訊息、呼叫端亦不提示 | main_win32.cpp:780,2756-2758 | E-CLIP | ✗缺口 | 重試數次＋失敗訊息 |
| C118 | 無圖時訊息「剪貼簿中沒有圖片」；但原版無圖時按鈕停用，本實作靠 WM_CLIPBOARDUPDATE 啟停 | main_win32.cpp:832,3499-3502,2698 | E-CLIP | ✓符合 | 維持；初始狀態應同步一次 |
| C119 | CF_HDROP 僅取第一檔、多檔靜默忽略；MAX_PATH 截斷 | main_win32.cpp:782-784 | E-CLIP | △部分 | 多檔提示或轉批次 |
| C120 | CF_DIB 未查 GlobalSize，biSize/biClrUsed 偽造使 bits 指標越界讀崩潰 | main_win32.cpp:786-804 | E-CLIP | ⚠嚴重 | 以 GlobalSize 驗 header+palette+stride*H |
| C121 | CF_DIB bpp 僅 24/32，8bpp/16bpp/壓縮 DIB 被報「沒有圖片」誤導 | main_win32.cpp:790-791,832 | E-CLIP | △部分 | 支援 8bpp palette 或訊息改「不支援的剪貼簿格式」 |
| C122 | W*stride int 溢位、H=abs(INT_MIN) UB、超大圖 resize bad_alloc 未捕捉 | main_win32.cpp:789,794,797 | E-OOM/E-CLIP（Image too large） | ⚠嚴重 | 尺寸上限（對齊原版 too large 概念）＋int64 |
| C123 | 32bpp DIB alpha 全 0 未正規化（與 BMP 路徑 C073 不一致），圖可能全透明 | main_win32.cpp:802-803 | 無 | ✗缺口 | 同 C073 處理 |
| C124 | GlobalLock 失敗時仍 GlobalUnlock(hm)；applyPreset 在剪貼簿未關閉時執行（啟動背景工作/可能彈窗） | main_win32.cpp:825-830 | E-CLIP | ✗缺口 | 先複製像素、關剪貼簿後再 applyPreset |
| C125 | 預覽 Bitmap LockBits 失敗仍 ok=true，預覽空白但宣稱成功 | main_win32.cpp:807-826 | E-CLIP | △部分 | 檢查 LockBits 與 Bitmap 狀態 |
| C126 | 拖放處理中靜默 DragFinish 無訊息（與開啟阻擋訊息不一致） | main_win32.cpp:3528 | E-BUSY | △部分 | 補 E-BUSY 訊息 |
| C127 | 非起始頁拖放詢問回起始頁；但多檔僅取第一檔靜默、資料夾拖入走副檔名錯誤訊息 | main_win32.cpp:3542-3552 | E-DROP | △部分 | 多檔轉批次或提示僅第一檔 |
| C128 | 拖放路徑 MAX_PATH 固定緩衝，長路徑截斷後開錯檔/失敗 | main_win32.cpp:3542-3543 | E-OPEN | ✗缺口 | 以 DragQueryFile 長度動態配置（批次頁已如此） |

## G. 批次（C129–C142）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C129 | 加入檔案失敗（重複/不支援/不存在/目錄）合併一訊息；原版重複有專屬訊息 | main_win32.cpp:2010-2021 | E-BATCH（already been added） | △部分 | 分類計數與訊息 |
| C130 | LB_ADDSTRING 失敗（LB_ERRSPACE 清單滿）忽略，計為成功加入 | main_win32.cpp:2016 | E-BATCH | ✗缺口 | 檢查回傳值 |
| C131 | 加入資料夾非遞迴靜默、FindFirstFile 失敗靜默後以空清單呼叫 batchAddFiles 無任何訊息 | main_win32.cpp:3139-3151 | E-BATCH | ✗缺口 | 失敗訊息＋標明不含子資料夾 |
| C132 | 多選對話框緩衝 8192，超量時 GetOpenFileName 失敗靜默（同 C102） | main_win32.cpp:3124-3137 | E-BATCH | ✗缺口 | 查 CommDlgExtendedError 並提示減少選取 |
| C133 | 執行前覆寫掃描＋Overwrite/Skip/Cancel、全衝突 Skip 時阻擋並訊息 | main_win32.cpp:2038-2064 | E-BOW/E-BATCH | ✓符合 | 維持 |
| C134 | 掃描僅查既有檔：清單內同 stem（不同資料夾/副檔名）彼此覆寫未偵測，後者靜默蓋前者 | main_win32.cpp:2040-2052,2110-2116 | E-BOW | ⚠嚴重 | 掃描時以輸出路徑集合查內部衝突 |
| C135 | overwriteMode=-1（掃描無衝突）時執行中被外部建立的同名檔靜默覆寫；Skip 模式逐檔複查則正確 | main_win32.cpp:2113-2116 | E-BATCH | △部分 | 無衝突模式亦逐檔查或文件化 |
| C136 | 匯出資料夾未驗存在/為目錄/可寫，錯誤逐檔在 log 以「無法寫入」呈現、且已先 regPutString 記住壞路徑 | main_win32.cpp:2028-2031,2116-2117 | E-FNAME | ✗缺口 | 執行前驗資料夾（同 quickSave 流程） |
| C137 | 單檔載入失敗 log 跳過並計 fail、續行其餘檔案 | main_win32.cpp:2081 | E-BATCH | ✓符合 | 維持；log 宜附原因 |
| C138 | vectorize/loadImagePixels/exportText 的 bad_alloc 在 UI 執行緒未捕捉，整批崩潰且 g_batchRunning 不復原 | main_win32.cpp:2081,2104-2116,2125-2127 | E-OOM | ⚠嚴重 | 逐檔 try/catch，RAII 復原 running/按鈕狀態 |
| C139 | progress 回呼 PeekMessage 泵訊息造成重入：泵期間可關閉視窗，runBatch 續用已銷毀 HWND；亦可操作其他控件改設定 | main_win32.cpp:2104-2106,2118 | 無 | ⚠嚴重 | 批次改背景執行緒，或泵期間禁用相關操作並查視窗存活 |
| C140 | 取消旗標於檔間與 vectorize 內檢查、摘要計數 skipped=n-i；但 transSel 逐檔重讀 combo，執行中改選造成同批不一致 | main_win32.cpp:2073,2100,2107-2108 | E-BATCH | △部分 | 開始時快照全部設定 |
| C141 | batchLog 無上限累積，Edit 控件效能/記憶體隨批數惡化；len 以 int 計 | main_win32.cpp:1935-1941 | E-BATCH（Batch Processing Log） | △部分 | 設 log 上限或批次結束寫檔 |
| C142 | 清除/移除在執行中被擋；但拖放加入在批次執行中走 C126 靜默路徑、加入檔案/資料夾按鈕未停用 | main_win32.cpp:3154-3167,3528 | E-BATCH（acceptingBatchFileListEdits，audit2:229） | △部分 | 執行中停用全部清單編輯控件 |

## H. 背景執行緒 / 記憶體 / 啟動關閉（C143–C150）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C143 | 背景工作僅捕捉 bad_alloc，其他 std::exception（length_error 等）穿出執行緒 terminate | main_win32.cpp:311-326 | E-OOM/E-UNSPEC | ⚠嚴重 | catch(...) 轉錯誤結果 |
| C144 | OOM 時僅階段文字「記憶體不足，工作已中止」並保留舊結果續行；原版為彈窗告知將關閉 | main_win32.cpp:321-323,3490 | E-OOM | △部分 | 至少彈窗告知；是否關閉依產品決策文件化 |
| C145 | new WorkDone 配置失敗在執行緒內未捕捉；PostMessage 失敗（視窗已銷毀）時 done 洩漏且 g_busy 永不復原 | main_win32.cpp:325-326 | E-OOM | ⚠嚴重 | 檢查 PostMessage 回傳、失敗自行 delete 並復原狀態 |
| C146 | 執行緒 detach＋WM_DESTROY 僅設取消旗標即 PostQuitMessage，程序退出與執行緒存取全域競態 | main_win32.cpp:326,3714-3726 | 無 | ⚠嚴重 | 關閉時等待/確認執行緒結束或以共享狀態隔離 |
| C147 | g_busy 時新工作僅記 pendingRun/pendingLabels 布林，原 job 參數遺失，靠當下全域重跑可能與請求不一致 | main_win32.cpp:296-297,578-582（finishWork 段） | 無 | △部分 | 保存完整 pending job |
| C148 | undo/redo 棧各 50 份全圖 labels、bgUndo 同，超大圖記憶體倍增無上限提示 | main_win32.cpp:2377-2381,540-544 | E-OOM | ✗缺口 | 以像素總量設棧深上限 |
| C149 | label/hover Bitmap new 後未查 GetLastStatus，LockBits 失敗留空白圖；rebuildHover 全圖 flatten 每次 hover 配置 | main_win32.cpp:268-285,932-948 | E-OOM | △部分 | 查狀態、失敗清指標 |
| C150 | 啟動 OleInitialize/GdiplusStartup/RegisterClassEx/CreateFont/InitCommonControls 均未查回傳；命令列多檔僅取第一、引號未閉合解析含糊；GetMessage 回 -1 與 WM_QUIT 不分、msg 可能未初始化 | main_win32.cpp:3735-3767,3771-3776,3795-3812 | E-UNSPEC | ✗缺口 | 逐一查回傳並給啟動失敗訊息 |

## I. main_cli（C151–C160）

| 編號 | 項目 | 行號 | 原版證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| C151 | 參數不足印用法回 1；但無 --help、錯誤全印 stdout 非 stderr | main_cli.cpp:10-13,35,66 | 無（原版無 CLI 證據） | ?無證據 | 錯誤改 stderr、加 --help |
| C152 | 未知選項靜默忽略；奇數尾參被 i+1<argc 丟棄 | main_cli.cpp:19-31 | 無 | ✗缺口 | 未知選項報錯退出 |
| C153 | --remove-bg 以 continue 搭配 i+=2，會跳過下一個選項，配對錯位 | main_cli.cpp:26 | 無 | ✗缺口 | 改逐一解析迴圈 |
| C154 | atoi/atof 不驗：垃圾值變 0、type/detail/colors/cake/dxf/stroking 越界直入 preset/引擎、fitTol/lambda 可為 NaN/Inf | main_cli.cpp:20-30,42-48 | 無 | ⚠嚴重 | strtol/strtod 全字串驗證＋範圍 clamp/拒絕 |
| C155 | 輸入=輸出同路徑無阻擋，讀完後 saveTextFile 截斷來源（同 C109 原子性問題） | main_cli.cpp:34,58-67 | E-SRC | ⚠嚴重 | 同 GUI 來源覆寫檢查 |
| C156 | 輸出副檔名大小寫敏感（.SVG 落入 SVG 預設）、未知副檔名靜默寫 SVG 內容 | main_cli.cpp:58-65 | E-SAVE | ✗缺口 | 不分大小寫比對、未知副檔名報錯 |
| C157 | loadImageFile/vectorize/saveTextFile 例外（bad_alloc 等）未捕捉直接 terminate、無退出碼區分 | main_cli.cpp:35,51-67 | E-OOM | ⚠嚴重 | main 包 try/catch，區分讀/算/寫退出碼 |
| C158 | 讀圖/寫檔失敗訊息含 err 但回傳碼皆 1，腳本無法分辨 | main_cli.cpp:35,66 | E-OPEN/E-SAVE | △部分 | 分碼（如 2/3/4） |
| C159 | progress 回呼假設 phase 非空、printf 格式與型別（regionCount/nodeCount int）目前相符 | main_cli.cpp:51-56 | 無 | △部分 | phase 空防護 |
| C160 | 覆寫既有輸出無警告（CLI 慣例可接受，但與 GUI E-OW 行為不一致未文件化） | main_cli.cpp:65-68 | E-OW | ?無證據 | 文件標明或加 --force 語意 |

## 統計

共 **160 項**（C001–C160，編號連續無重複）：

| 判定 | 項數 | 佔比 |
|---|---|---|
| ⚠嚴重（崩潰/OOM/越界/資料遺失） | 28 | 17.5% |
| ✗缺口（未處理/靜默吞錯） | 46 | 28.8% |
| △部分（有處理但不足） | 43 | 26.9% |
| ?無證據（原版 Qt 解碼、規格推定） | 24 | 15.0% |
| ✓符合（有原版證據且對齊） | 19 | 11.9% |

分域：A 通用/inflate 24、B PNG 34、C BMP 20、D PNM/分派 16、E GUI 開/存檔 22、F 剪貼簿/拖放 12、G 批次 14、H 執行緒/記憶體/啟動 8、I CLI 10。嚴重項集中於：inflate/PNG 偽造尺寸與膨脹（C006/C008/C012/C033–C035）、寫檔非原子截斷（C109/C155）、批次同 stem 覆寫與訊息泵重入（C134/C139）、背景執行緒例外/關閉競態（C143/C145/C146）、剪貼簿 DIB 未驗 GlobalSize（C120）。

## 可修清單（依優先序）

### P0 嚴重（崩潰/OOM/資料遺失）
1. C006+C034+C033/C066/C084：inflate 輸出上限綁 IHDR 預期 raw 大小；三格式配置 pixels 前以檔案大小/尺寸上限交叉驗證。
2. C008/C016/C012：inflate bits() EOF 全面檢查、Huffman lengths 值域、dist>=1。
3. C035/C036/C037/C039：PNG bitDepth/colorType/組合/interlace 白名單（除以零與 UB）。
4. C065/C080/C122：abs(INT_MIN)、PNM 數字溢位、剪貼簿尺寸/溢位與 GlobalSize 驗證（C120）。
5. C109/C155：寫檔改暫存＋原子取代；CLI 來源覆寫阻擋。
6. C134：批次同 stem 內部覆寫衝突掃描。
7. C138/C139：批次逐檔 try/catch＋RAII 復原；訊息泵重入/關窗防護（或移背景執行緒）。
8. C143/C145/C146：背景執行緒 catch(...)、PostMessage 失敗處理、關閉等待。
9. C099/C112/C157：GUI 開檔/存檔與 CLI 全域 bad_alloc 防護＋E-OOM 訊息。
10. C154：CLI 數值參數驗證（NaN/越界）。

### P1 缺口（錯誤被靜默吞掉/誤報成功）
11. C027/C041/C068/C071/C082/C083：截斷與 palette 越界改明確錯誤，不補黑成功。
12. C057/C076/C094：解碼先暫存、成功才 move 給 out。
13. C026/C022/C021：PNG CRC、Adler、zlib header 驗證。
14. C079/C062/C063/C121：.pbm 與 1/4/16bpp、BI_BITFIELDS、8bpp DIB 支援或清單/訊息對齊。
15. C098/C111/C137：開/存/批次失敗附具體原因（err/GetLastError）。
16. C102/C132：CommDlgExtendedError 與長路徑。
17. C117/C124/C126/C128：剪貼簿占用訊息、關閉時序、拖放訊息與長路徑。
18. C136/C114/C115/C116：批次資料夾預驗、quickSave 保留名、PNG 匯出輸入驗證。
19. C152/C153/C156：CLI 未知選項、--remove-bg 配對、副檔名大小寫/未知報錯。
20. C150：啟動 API 回傳檢查。

### P2 部分/一致性
21. C043/C044 tRNS 補完；C053/C054 色彩/APNG 提示；C095 雙解碼路徑一致化；C106/C107/C123/C127/C129/C140/C141/C142/C144/C147/C149 細節對齊原版訊息與狀態。
