# 第五輪錯誤路徑審計 Part A：引擎輸入/尺寸/取消/記憶體

範圍：`src/engine.cpp` vectorize/vectorizeFromLabels/flattenAlpha/transparencyMode/classify 入口及下游錯誤路徑，唯讀未改碼。對照 `~/workspace/user/files/engine_project.dll.c`（grep loadImageFromMemory/capImageSize/maxImageSize/shrinkImageAsNeeded/cancelTask/CancelTaskException/_wassert）與 analysis/*.md 既有證據。判定：一致／錯誤-絕對（有原版絕對證據證明不一致）／錯誤-防護（我方缺防護、可能崩潰/hang/靜默錯果，不論原版是否同病）／查不到（原版無證據）。

## 原版證據摘要

- dll.c L88400 loadImageFromMemory→L64561 Preprocessor::loadFromMemory：`if(a6*a5)` 才 setSize+逐像素複製+premultiply(RGB*=a/255 截斷)，回 0 成功/1 失敗；無 pixels 長度參數可驗
- dll.c 全檔 _wassert 542 處（array.h/array2.h 越界印錯後 assert）；Array2 存取越界另 throw bad_cast（L64631-64669）
- dll.c L88145 shrinkImageAsNeeded→rescaleImage(上限 1600000)；L64776 rescale 僅 W*H>上限才縮、面積平均；L88157 maxImageSize=1000*min(a3/200,a5/100,20000)；L88177 capImageSize 同式 rescale。audit4:主載入路徑未用 cap/max/shrink
- dll.c L89684 cancelTask 只設 byte flag=1；L86470 progressCallback 回傳該 flag；L33795 triggerProgress：callback 回真→throw CancelTaskException（what='Task was cancelled' L116733）；無 callback 則不查、不取消。audit4 L115-116:階段開始0/結束100(取消亦100)/變化才通知
- dll.c L88338 transparencyMode：有快取(!=-1 直接回)；H<=0 回0；逐 W*H 掃 alpha：0→mode1、1..254→立即回2
- dll.c L91668 ensureFlattened：a3=0 直接 set 原圖；W*H<=0 空陣列；壓平公式後段偽C難讀。audit2-partC#148 flatten mode0 原圖形式一致

## 統計

總計 167 項：錯誤-絕對 18、錯誤-防護 60、一致 46、查不到 43。

| 區 | 項數 | 一致 | 錯誤-絕對 | 錯誤-防護 | 查不到 |
|---|---|---|---|---|
| A. 入口/尺寸/pixels 長度 | 32 | 9 | 4 | 15 | 4 |
| B. 特殊圖（1x1/1xN/全透明/全同色） | 26 | 11 | 3 | 2 | 10 |
| C. 超大圖/int 溢位/記憶體 | 25 | 3 | 1 | 18 | 3 |
| D. 取消/progress | 25 | 8 | 7 | 7 | 3 |
| E. Settings/EngineParams 極端值 | 44 | 11 | 3 | 11 | 19 |
| F. fixedPalette/labels 越界 | 15 | 4 | 0 | 7 | 4 |


## A. 入口/尺寸/pixels 長度

| 編號 | 案例 | 我方行為（檔案行號） | 原版證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| A1 | vectorize 0x0 空圖 | engine.cpp:3084 W/H<=0 直接 return 空 Result（width/height 照抄0），不報 progress | 原版 load a6*a5=0 回1失敗、不 setSize；後續管線無圖 | 錯誤-絕對 | 回傳語意不同（失敗 vs 空成功）；至少標 cancelled/錯誤或報100，文件註明偏離 |
| A2 | vectorize W=0,H=100 | 3084 return，r.height=100、無 palette/labels | 同上回失敗 | 錯誤-絕對 | 同 A1；r 尺寸應歸零或標錯 |
| A3 | vectorize W=100,H=0 | 3084 return，r.width=100 | 同上 | 錯誤-絕對 | 同 A1 |
| A4 | vectorize 負 W（-5x10） | 3084 return，r.width=-5 原樣外洩給 writer | load：a6*a5=-50 非零→setSize(-5,10) 行為查不到、Array assert 風險 | 錯誤-防護 | 入口 clamp/拒絕負尺寸，r.width 不得為負 |
| A5 | vectorize 負 H | 3084 return，r.height 負值外洩 | 同上 | 錯誤-防護 | 同 A4 |
| A6 | vectorize 雙負（-5x-5，乘積正） | 3084 因 <=0 return，安全 | load 乘積25非零→setSize(-5,-5) 查不到 | 一致 | 我方較安全，保留 |
| A7 | pixels 空但 W=H=10 | 3084 只查尺寸不查 pixels.size；3088 flatten 空、3090 median at() 越界、3092 computeEdgeImage:66-85 at() 越界 UB | 原版指標+W/H，無長度概念，讀越界記憶體/assert | 錯誤-防護 | 入口驗 pixels.size()==(size_t)W*H，不符 return 空/標錯（最優先） |
| A8 | pixels 不足一半 | 同 A7：histogramPeaks:213、findPaletteK:276 at() 越界；segmentPixels:759 只掃 pixels.size 但 quadTree:582 at() 越界 | 同上 | 錯誤-防護 | 同 A7 |
| A9 | pixels 多於 W*H（尾巴垃圾） | flatten/transparency/findPaletteAuto distinct:494 掃全 pixels 含尾巴；edge/hist 只掃 W*H，結果不一致 | 原版只讀 W*H，尾巴不存在 | 錯誤-防護 | 入口截斷或拒絕多餘 pixels；各掃描統一以 N=W*H 為界 |
| A10 | pixels 恰 W*H | 正常管線 | load 複製 W*H+premultiply | 一致 | —（premultiply 差異見 B 區） |
| A11 | vectorizeFromLabels labels 長度不符 | 3117-3118 驗 labels.size()!=(size_t)W*H return，但 r.palette 已填、無 progress/100 | 原版無此入口 | 錯誤-防護 | 補 progress 100 或標錯；palette 不應先填 |
| A12 | vectorizeFromLabels pixels 不足 | 3117 不查 pixels；3119 flatten、3121 median at() 越界；smooth gmCrumb img.at 越界 | 原版無此入口 | 錯誤-防護 | 同 A7 驗 pixels 長度 |
| A13 | vectorizeFromLabels pixels 多餘 | flatten 掃尾巴、smooth 只掃 W*H，不一致 | 原版無此入口 | 錯誤-防護 | 同 A9 |
| A14 | vectorizeFromLabels 負尺寸 | 3117 <=0 短路 return（(size_t)乘法不執行），安全但 r 尺寸負值 | 原版無此入口 | 錯誤-防護 | r 尺寸歸零 |
| A15 | classify 0x0/負尺寸 | classifyImageEx:2645 W/H<=0 回 {Logo,2} | 原版 classify 空圖查不到（註解自承） | 查不到 | 保留，文件註明推定 |
| A16 | classify pixels 不足 | 2646-2647 long long N 驗 size<N 回 {Logo,2}，安全 | 原版查不到 | 一致 | 防護良好，vectorize 應比照 |
| A17 | classify pixels 多餘 | 只用前 N（2644 只擋 <），尾巴忽略 | 原版只讀 W*H | 一致 | — |
| A18 | transparencyMode 空 pixels | 2910-2916 掃 pixels，空回0 | H<=0 回0（L88338） | 一致 | — |
| A19 | transparencyMode 尺寸與 pixels 不符 | 只掃 pixels：不足漏掃、多餘誤判；不看 W/H | 逐 W*H 掃 array 尺寸 | 錯誤-絕對 | 改掃 min(pixels,N) 或先驗長度 |
| A20 | transparencyMode 快取 | 每次重掃 O(N) | 快取欄位 !=-1 直接回，load 時重置 -1（L64752） | 一致 | 結果一致僅效能差；大圖重呼叫可加快取 |
| A21 | flattenAlpha 空/尺寸不符 | 2918-2929 只掃 pixels、尺寸照抄，不驗長度 | ensureFlattened W*H<=0 空陣列 | 錯誤-防護 | 驗長度或註明呼叫端保證 |
| A22 | flattenAlpha mode 負/0/3/INT_MAX | 2919 mode<=0 或 >2 回原圖 | ensureFlattened a3 bool；mode 對應查不到全表 | 查不到 | 保留；INT_MAX 安全 |
| A23 | flattenAlpha mode1 忽略 bg | 2920 強制白底 | Transparency 頁證據 mode1=白（engine.h:97） | 一致 | — |
| A24 | flattenAlpha mode2 bg alpha!=255 | 2922-2927 bg.a 被忽略、輸出 a=255 | 原版自訂色 alpha 處理查不到 | 查不到 | 文件註明 bg 視為不透明 |
| A25 | flattenAlpha 四捨五入 | 2924-2926 lround | load premultiply 為截斷 (int)(c*a) L64701-64707；flatten 公式查不到 | 查不到 | 若求一致需挖 ensureFlattened 後段 |
| A26 | Image::at 越界 | engine.h:29 無邊界檢查 pixels[y*W+x] | Array/Array2 越界印錯+assert（542處） | 錯誤-防護 | debug 版加 assert；release 靠入口驗長度 |
| A27 | loadImageFile 空檔/不存在 | image_io.cpp loadImageFile buf.empty 回 false+err | 原版 Qt QImage 解碼、核心不讀檔（architecture.md:39） | 一致 | — |
| A28 | PNG W/H 巨大 header（宣告 100000x100000） | image_io loadPng 只查 W/H>0，pixels.assign((size_t)W*H) 先配置 40GB→bad_alloc 未捕捉崩潰，inflate 後才驗截斷 | 原版 Qt 解碼後 cap/shrink 1.6M | 錯誤-防護 | 配置前查 W*H 上限（如 256M）並回 err |
| A29 | PNG W/H 負（rd32be 轉 int） | W=rd32be 指派 int 可能負，W<=0 擋下 | — | 一致 | — |
| A30 | BMP H=INT_MIN | loadBmp H==0 擋、topDown 後 abs(H)：abs(INT_MIN) UB | — | 錯誤-防護 | 先查 H!=INT_MIN 或用 int64 |
| A31 | PPM W/H 溢位文字（99999999999） | loadPnm nextInt v=v*10+d int 溢位 UB | — | 錯誤-防護 | nextInt 加上限檢查 |
| A32 | PPM maxv 巨大/0 | maxv<=0 擋；maxv>255 走 2byte 且不縮放（值截 uint8） | — | 錯誤-防護 | maxv>65535 拒絕；16bit 應 >>8 |

## B. 特殊圖（1x1/1xN/全透明/全同色）

| 編號 | 案例 | 我方行為（檔案行號） | 原版證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| B1 | 1x1 不透明 vectorize | palette auto:peaks 權重1<2 空（213-260）、k=2..12 PRNG 中心；segment quadTree 1格；buildChains 閉環4單位邊；assemble 1 path | 原版 1x1 行為查不到；load 正常 | 查不到 | 加回歸測試鎖定現行輸出 |
| B2 | 1x1 全透明 a=0 | segmentPixels:761 a<16 label=-1；chains 無邊（全-1相等）；0 paths；palette 仍產出 | transparencyMode=1；下游查不到 | 查不到 | — |
| B3 | 1x1 半透明 a=128 | a>=16 參與分割，palette 含 alpha；flatten mode0 保留 | premultiply 後 RGB 減半、alpha 不變；我方不 premultiply | 錯誤-絕對 | 半透明圖色彩與原版系統性不同（已知架構差，文件明示） |
| B4 | 1xN（1x1000） | computeEdgeImage:70-72 鏡射 x=W-2=-1 再 clamp 0 安全；median clamp 安全；chains 長條閉環 | 原版鏡射邊界證據同 | 一致 | — |
| B5 | Nx1（1000x1） | 同 B4 y 方向 clamp 安全 | 同上 | 一致 | — |
| B6 | 2x2 全異色 | quadTree/segment/diagonalExtrusions:658 W/H>1 才跑；chains 度數4節點 | 查不到 | 查不到 | 回歸測試 |
| B7 | 全透明大圖 1000x1000 | palette 照跑 k=2..12 全掃（浪費）；label 全-1；subPixelMerge 無 comp；0 paths | transparency=1 後原版是否短路查不到 | 錯誤-防護 | 全透明可短路回空，省記憶體/時間 |
| B8 | 全同色不透明 | peaks=1；空 cluster 中心歸零含 alpha0（findPaletteK 末段）；snap 取距離0中心；外框 1 path | 空 cluster 歸零為確定證據（audit2 A#69） | 一致 | — |
| B9 | 全同色半透明 | 同 B8 但 alpha 中心；writer alpha 門檻可能整圖被濾掉（SVG>10/EPS>50） | premultiply 差異同 B3 | 錯誤-絕對 | 同 B3 |
| B10 | 全黑不透明 vs 全透明黑 | 黑不透明正常 path；透明黑 a<16 無 path，RGB 被忽略 | premultiply 後透明黑 RGB=0 與原圖同；transparency 區分 | 一致 | — |
| B11 | alpha=15 與 16 邊界 | 761 a<16 透明、16 參與（產品門檻） | 原版透明段門檻查不到（segment 無 -1 概念，註解自承產品銜接） | 查不到 | 文件註明自創門檻 |
| B12 | alpha 1..254 混雜 transparency | 2914 任一回2 | (a-1)<=253 回2 同 | 一致 | — |
| B13 | 僅 a=0 與 255 transparency | 回1 | 同 | 一致 | — |
| B14 | 全白圖 | peaks bin 中心 248 非255；palette 量化後近白；path 外框 | peak 色 bin 中心+8 確定證據 | 一致 | — |
| B15 | 棋盤格 1px 交錯（極多 region） | segment merge 大量、chains 單位邊 ~2N、smooth vars ~N、CG 數值梯度 O(vars*chains) 可能極慢/記憶體爆 | 原版同樣重但有 1.6M shrink 上限 | 錯誤-防護 | 靠尺寸上限（C區）緩解；加棋盤格效能測試 |
| B16 | 漸層照片型 | auto palette k 決策樹、segment 正常 | — | 一致 | — |
| B17 | classify 1x1 | edge 鏡射、profile 迴圈 y<=H-4 空、quadTree 1格、peaks 空補假峰、決策樹回某葉 | 查不到 | 查不到 | 回歸測試 |
| B18 | classify 1xN/Nx1 | profile 只跑一方向或全空，f2-f4 部分0 | 查不到 | 查不到 | — |
| B19 | classify 全同色 | f0/f1=0、segCount 小、peaks=1、決策樹葉 | 閾值為絕對證據、特徵推定部分見 audit2-partC | 查不到 | — |
| B20 | classify 全透明 | alpha 通道參與特徵（colorNorm 含 a） | 原版 premultiply 後 RGB=0，分類特徵不同 | 錯誤-絕對 | 同 B3 premultiply 架構差 |
| B21 | flatten 全透明 mode1/2 | 輸出全 bg 色不透明，後續 vectorize 產全幅 path | ensureFlattened 後同理 | 一致 | — |
| B22 | flatten 全不透明 mode1/2 | a=1 原色不變、a=255 | 同 | 一致 | — |
| B23 | medianFilter 1x1/1xN | 183-202 clamp 鄰居，原色不變 | Preprocessor 中值形式推定（audit2-partA#38 查不到） | 查不到 | — |
| B24 | noiseOrder 作用於全透明 | median alpha 通道一併中值，邊緣 alpha 擴散 | 原版 filter 通道查不到 | 查不到 | — |
| B25 | segmentPixels palette=1 色 | 785 palette.size()>1 才 over-seg；label 全0（透明-1） | 原版 k>=2 | 查不到 | — |
| B26 | segmentPixels palette 空（內部） | 742-744 label 全-1 return | 原版無 | 一致 | 防護存在；但 vectorize fixedPalette 空走 auto（見 F） |

## C. 超大圖/int 溢位/記憶體

| 編號 | 案例 | 我方行為（檔案行號） | 原版證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| C1 | W*H 超 1.6M（如 4000x4000=16M）vectorize | engine 無 shrink/cap，直接全尺寸跑（GUI batch 才 shrink main_win32:1972） | shrink 上限 1600000、rescale 面積平均（主路徑是否呼叫 audit4 稱未用） | 錯誤-絕對 | 引擎入口或 GUI 主路徑補 shrink；至少文件明示僅 batch |
| C2 | maxImageSize 公式 | 我方無此函式 | 1000*min(a3/200,a5/100,20000)，參數語意（記憶體?）查不到 | 查不到 | 不實作可接受，註明 |
| C3 | capImageSize | 我方無 | 同式 rescale | 查不到 | 同上 |
| C4 | W=46341,H=46341（W*H 溢 int32） | 多處 (size_t)W*H 安全（68,584,742）；但 quadTree nextId=W*H int 溢位 UB（585）、segment stack (int)i 截斷 | 原版 int 乘法同溢（a6*a5、v21*v20 L64689）+assert | 錯誤-防護 | nextId/stack 改 int64/size_t 或入口限 N<2^31 |
| C5 | W=100000,H=100000（N=1e10） | pixels 本身 40GB 無法存在；若偽造尺寸+小 pixels 走 A7 越界；真 pixels 則配置 bad_alloc 未捕捉 | 原版 shrink 先行 | 錯誤-防護 | 入口 N 上限+try/catch bad_alloc 回空 |
| C6 | W=INT_MAX,H=2 | 3084 通過；flatten 複製 pixels；edge assign (size_t)W*H=4.29e9 bytes 配置可能 bad_alloc；迴圈 int x<W 正常但 y*W size_t 安全 | load a6*a5 溢位負→仍非零 setSize 查不到 | 錯誤-防護 | 同 C5 上限 |
| C7 | W=2,H=INT_MAX | 同 C6；buildChains y<=H 迴圈 y++ 溢位（H=INT_MAX 時 y<=H 永真+溢 UB） | 查不到 | 錯誤-防護 | 迴圈改 y<H+1 用 int64 或限尺寸 |
| C8 | buildChains W=INT_MAX | vkey (long long)y*(W+1)：W+1 int 溢位 UB | 查不到 | 錯誤-防護 | (long long)W+1 |
| C9 | assemble border (H-1)*W | 3060 (size_t)(H-1)*W 安全；3065 (W+H)/2 int 溢位（W=H=INT_MAX） | 查不到 | 錯誤-防護 | 改 long long |
| C10 | classify N 巨大 | 2643 long long N 安全；computeEdge assign N bytes、assign 向量 N、distinct map 全掃，bad_alloc 未捕捉 | 原版 classify 前已 shrink?查不到 | 錯誤-防護 | 同 C5 |
| C11 | histogramPeaks bins | 213 static thread_local double[16]^4=512KB/執行緒，memset 全清；重入同執行緒巢狀呼叫會互踩（classify 內亦有 static bins 另一份） | 原版堆疊/成員查不到 | 錯誤-防護 | 巢狀呼叫路徑確認：classify→histogramPeaks 與自身 bins 不同陣列安全；同函式遞迴不存在，註明 |
| C12 | findPaletteAuto 11 次 findPaletteK 全掃 | 490-491 k=2..12 各建 hist+10輪 kmeans+AA cost 全圖掃，16M 圖記憶體/時間 x11 | 原版 findPalettes 同 k 範圍（確定）但圖已 shrink | 一致 | 靠 C1 上限 |
| C13 | segmentPixels costCache | 746 unordered_map 每 distinct 色一 vector<float>(palette)；照片 distinct~N、fixedPalette 大時記憶體乘積爆 | 原版查不到 | 錯誤-防護 | cache 上限或 palette 上限（F區） |
| C14 | subPixelMerge 每 round 配置 | 968-1128 20 round 各配 comp/label 副本/boundary inSet(N bytes/ comp)；大圖記憶體峰值高 | 原版查不到 | 錯誤-防護 | inSet 改時間戳陣列重用 |
| C15 | smoothAllChains vars/x/orig | 1786 vars 每 chain 內點、x/orig 2*vars double、CG 每 eval 複製 xp/xm 全向量（數值梯度）→棋盤格 O(N^2) 時間 | 原版解析梯度（audit2 B#137） | 錯誤-防護 | 已知效能差；尺寸上限緩解 |
| C16 | gmCrumbEnergy cells | 1502 vector<vector<Crumb>>(W*H) 每格 24B overhead，16M 圖 ~384MB+ | 原版查不到 | 錯誤-防護 | 同 C1 |
| C17 | buildChains units/atVertex | 1150 units ~邊界數、unordered_map 每頂點 vector，棋盤格記憶體數倍 N | 原版 VectorImage 節點/邊 | 錯誤-防護 | 同 C1 |
| C18 | bad_alloc 全管線 | engine 無 try/catch，配置失敗例外穿出 GUI 背景執行緒→terminate | 原版 operator new 失敗同樣 throw；assert 路徑多 | 錯誤-防護 | vectorize 外層 catch bad_alloc 回空+標錯 |
| C19 | stack overflow quadTree 遞迴 | 582 compute 遞迴深度 log2(16)=4 安全；renumber/segment flood 用顯式 stack 安全 | 原版查不到 | 一致 | — |
| C20 | stack overflow classify/其他遞迴 | 無深遞迴 | — | 一致 | — |
| C21 | int 截斷 label 索引 (int)i | quadTree renumber stack (int)i、segment renumber (int)i、subPixel members int：N>2^31 截斷負值越界 | 原版 int 索引+assert | 錯誤-防護 | 同 C4 限 N |
| C22 | area/borderCount int 計數 | 2957 area int，單色 N>2^31 溢位 | 查不到 | 錯誤-防護 | 同 C4 |
| C23 | nodeCount/regionCount int | 3047 += segs 數，極端溢位 | 查不到 | 查不到 | — |
| C24 | Result labels 複製 | 2944 r.labels=label 複製一份 N int；assemble 參數 label by value 再複製 | 原版 token 快取 | 錯誤-防護 | move 語意已部分用；r.labels 賦值可 move 後續需 label 則保留，註明 |
| C25 | work/flatten/median 多份全圖複製 | 3088-3090 flatten 1份+median 每輪1份（最多3）+原圖，峰值 ~5x 圖 | 原版 Array set 複製 | 錯誤-防護 | median 就地雙緩衝 |

## D. 取消/progress

| 編號 | 案例 | 我方行為（檔案行號） | 原版證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| D1 | cancelFlag=nullptr | 2933-2934 cancelledNow 回 false，永不取消 | 無 callback 則 triggerProgress 不查（L33804） | 一致 | — |
| D2 | progress=nullptr（空回呼） | 3081-3082 report 檢查 progress 才呼叫，安全；cancel 仍靠 flag | p_progressCallback 空不呼叫不取消——我方 flag 與 progress 解耦更強 | 一致 | 語意差註明 |
| D3 | progress 空 std::function 傳入 | 同 D2 bool 檢查安全 | — | 一致 | — |
| D4 | 進場前已取消 vectorize | 3085 先報0、3086 查取消報100 return cancelled=true、無 palette/labels | initializeTask progress0、取消亦100（audit4） | 一致 | — |
| D5 | 空圖+已取消 | 3084 空圖 return 在報0/查取消之前：無 progress、cancelled=false | 查不到 | 錯誤-絕對 | 空圖也應報0/100 或標 cancelled |
| D6 | palette 階段取消（findPaletteAuto 中） | 3096-3101 無內層檢查，跑完 11k 才 3102 查；大圖延遲久 | triggerProgress 在進度點 throw，粒度查不到全表 | 錯誤-防護 | findPaletteK 迴圈加取消檢查（需傳 flag） |
| D7 | flatten/median/edge 階段取消 | 3088-3092 無檢查 | 同上 | 錯誤-防護 | 階段間加檢查（便宜） |
| D8 | segmentation 內層取消 | 927 segmentPixels 每 iter 查 break；但 quadTree/renumber/diag/mode2/snap 無檢查，break 後仍跑完後段才 3107 標 cancelled | throw 立即 unwind | 錯誤-絕對 | break 後應跳過 diag/renumber/mode2/snap 直接回 |
| D9 | subPixelMerge 取消 | 3106 無檢查，20 round 跑滿 | 同上 | 錯誤-防護 | round 迴圈加檢查 |
| D10 | assemble 入口取消 | 2945 查、報100、r.labels 已填、無 paths | 取消亦100 | 一致 | — |
| D11 | smooth phase 取消 | 2046 每 phase 查 break；phase 內 CG 無檢查（cgMaxIter 500 全跑）；break 後仍 writeback+assemble 繼續 fit | throw unwind | 錯誤-絕對 | CG 迴圈加檢查；smooth 取消後 assemble 應直接標 cancelled 不再 fit |
| D12 | fit 階段取消 | 2951-2953 每 chain 查，cancelled 回、已 fit 部分丟棄、無 paths | 同上 | 一致 | 粒度 chain 級可接受 |
| D13 | assemble 組裝階段取消 | 2955 後無檢查，組裝跑完報100 cancelled=false（即使中途取消） | throw | 錯誤-防護 | 組裝迴圈加檢查或結束前複查 flag |
| D14 | vectorizeFromLabels 取消 | 無起始0/檢查，3119-3121 flatten/median 後 assemble 2945 才查；取消時已浪費前段且 progress 直接100 | 原版無此入口；階段開始0證據 | 錯誤-絕對 | 入口報0+查取消 |
| D15 | vectorizeFromLabels 正常 progress | 首報55（assemble lastPct=-1）→70→85→100，無0/5/30 | 階段開始0 | 錯誤-絕對 | 補報0 |
| D16 | progress 去重 | 3081/2941 pct 變化才通知；但 vectorize 與 assemble 各自 lastPct，assemble 首報55 不與前段重複 | progressCallback 變化才通知（L86486 v7!=v6） | 一致 | — |
| D17 | progress 百分比值 | 0/5/30/55/70/85/100 粗粒度自創（engine.h:123 自承非 PROGRESS 表格） | computeProgress 模組/phase/stat 表格插值（L33740-33783） | 錯誤-絕對 | 已知偏離，文件明示（已做） |
| D18 | progress phase 字串 | palette/segmentation/smoothing/fitting/assemble/done 自創 | 原版 callback 只給 double 百分比 | 查不到 | 產品 UI 用，註明 |
| D19 | 取消後 Result 內容不一致 | palette 後取消:有 palette 無 labels；segment 後:有 labels；assemble:有 labels 無 paths；fit:同 | throw 後無 Result、token 狀態查不到 | 查不到 | 文件定義各階段 cancelled Result 欄位 |
| D20 | 取消 flag 不重置 | 引擎不清除 flag，呼叫端須重置（GUI main_win32:299 有做）；連續呼叫第二次立即取消 | cancelTask 設1、initializeTask 是否清查不到（L33505 未清 +420） | 查不到 | 文件註明呼叫端責任（已部分） |
| D21 | cancelFlag 指向已銷毀 atomic | 裸指標懸空 UB | 原版 flag 在 controller 物件內 | 錯誤-防護 | 文件警告生命週期；或改 shared_ptr |
| D22 | progress 回呼中設取消 | report 後下一檢查點生效；progress 本身不回傳取消 | callback 回傳 flag→throw 立即 | 錯誤-絕對 | 粒度差同 D6-D13 |
| D23 | progress 回呼 throw 例外 | 穿出 vectorize 無 catch，Result 遺失 | CancelTaskException 為原版機制 | 一致 | 行為近似原版，註明 |
| D24 | 多執行緒同時 vectorize 同 Settings | cancelFlag atomic 安全；globalPrng:262 static 無鎖，findPaletteK 並發 race；histogram bins thread_local 安全 | CoreEngine 全域 last_module/phase/stat（L33510）原版亦非執行緒安全 | 錯誤-防護 | PRNG 加鎖或 thread_local（會改序列，註明） |
| D25 | 取消延遲上界 | 最差 palette 全程+subPixel 20round+CG phase 全程 | 進度點粒度查不到 | 錯誤-防護 | 同 D6/D9/D11 |

## E. Settings/EngineParams 極端值

| 編號 | 案例 | 我方行為（檔案行號） | 原版證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| E1 | colors<=0 非 auto | 3100 clamp max(1,min(24,colors))=1 | 原版色數範圍查不到；audit3 上限24 | 查不到 | 保留 clamp |
| E2 | colors=1000 非 auto | clamp 24 | 同上 | 查不到 | — |
| E3 | colors 任意 auto=true | colors 被忽略 | auto 由 cost_per_color 決策樹 | 一致 | — |
| E4 | costPerColor=0 | findPaletteK penalty=(k-2)*0，score=logCost，選 k 偏大 | preset 0.15 確定；0 查不到 | 查不到 | — |
| E5 | costPerColor 負 | penalty 負、score 隨 k 降，選最大 k | 查不到 | 查不到 | 入口 clamp >=0 建議 |
| E6 | costPerColor NaN | score NaN；rankPairs sort 有 isnan guard（508）但 classifyPaletteMode 比較全 false 走固定葉；chosen argmin NaN 比較 false 選2 | 原版參數檔 NaN 查不到 | 錯誤-防護 | 入口 isfinite 驗證回預設 |
| E7 | costPerColor Inf | score Inf（k>2）、k=2 penalty0 有限，選2 | 查不到 | 查不到 | 同 E6 |
| E8 | lambdaInitial<=0 | 864 lambda<=0；867 factor guard 回1；876 lambda>metric 多 false、forced lambda==final? 若 final 也<=0 可能強制合併 | preset 0.0001/0.001 確定 | 查不到 | clamp >0 |
| E9 | lambdaFinal<=0 | lambdaFinalF<=0，stepLambda min(final,lambda*factor) 變負/0，後續不合併 | preset 0.1-10 | 查不到 | clamp |
| E10 | lambdaInitial>lambdaFinal | 867 factor=1（final>initial 才算）；lambda 恆 initial、forced 永不（lambda!=final）minPixels 不強制 | stepLambda 幾何封頂形式確定，此情境查不到 | 查不到 | — |
| E11 | lambda NaN/Inf | float NaN：比較全 false 不合併不 swap? consider metric 比較 false 走 swap；Inf lambda>metric 恆真全合併成一段 | 查不到 | 錯誤-防護 | isfinite 驗證 |
| E12 | lambdaPre<=0/NaN | quadTree 613 lambdaPre>=var：<=0 僅 var=0 葉停、切到1px；NaN 比較 false 全切到1px，seg 數=N 記憶體/時間爆 | preset 1e-4/1e-3 確定 | 錯誤-防護 | clamp lambdaPre>0 |
| E13 | segIterations<=0 | 926 迴圈不跑，直接 diag/renumber/mode2/snap；factor guard | preset 50-100 | 查不到 | — |
| E14 | segIterations 巨大（INT_MAX） | 926 跑滿不提早 break（原版同）→實質 hang，僅 cancel 每 iter 可救 | max_iterations 跑滿確定 | 錯誤-防護 | 上限 clamp（如 10000） |
| E15 | minPixels<=0（ep） | forced n<minEff 永假；diag minEff=0 同 | logo_aa preset min=0 確定 | 一致 | — |
| E16 | minArea<=0（Settings） | 939 >0 才 mode2，跳過 enforce | 產品參數（engine.h:94） | 一致 | — |
| E17 | minArea 巨大 | mode2 全合併至一段（鄰接鏈式） | enforceMinNumPixels 形式確定 | 查不到 | clamp <=N |
| E18 | noiseOrder 負 | 3090 min(3,負) 迴圈不跑 | preset 0-3 | 一致 | — |
| E19 | noiseOrder 巨大 | 3090 clamp 3 次 median | preset 最大3 | 一致 | — |
| E20 | preprocess=false+noiseOrder>0 | 跳過 median | filter_type 查不到對應 | 查不到 | — |
| E21 | smooth<=0.001 | fitChain:2460 全直線段；但 smoothAllChains priorStrength=smooth*prior 近0/負仍跑 CG | 無全域 smooth 門檻（audit2 B#121） | 錯誤-絕對 | 已知產品參數偏離；smooth<=0 應跳過 smooth phase 省時 |
| E22 | smooth 負大/NaN/Inf | priorStrength 負→CG 最大化 prior 可能發散/NaN 座標；NaN 毒化 x 全 NaN→writer sanitize?座標 NaN 輸出查 writer | advanced smooth 幾何插值 audit4 未移植 | 錯誤-防護 | clamp smooth 有限正值 |
| E23 | cornerDeg 負/0/360/NaN | 2470 cos 計算，NaN→corner 永假只靠間距抽稀，不崩 | 產品參數 | 查不到 | clamp 0-180 |
| E24 | fitTol 任意/NaN | 死欄位不使用（engine.h:92） | stat thresh preset 決定 | 一致 | — |
| E25 | flattenMode 極端 | 見 A22 安全 | — | 一致 | — |
| E26 | priorStrengths 負/NaN/Inf | 2054 乘 smooth 進 CG 能量，NaN 毒化 | preset 正值確定 | 錯誤-防護 | isfinite 驗證 ep |
| E27 | lengthPenalties 負/NaN | angularTerm lenPen*(dl)^2，NaN 毒化 | preset 正值 | 錯誤-防護 | 同上 |
| E28 | bezierStatInitial<=0 | 2509 guard factor=1、thresh<=0 merge metric<thresh 難成立，片段多 | 原版 log 無定義註解自承 | 查不到 | 保留 guard |
| E29 | bezierStatThresh 負/NaN | 後段 thresh=負/NaN 不合併 | preset 0.2-10 | 查不到 | clamp |
| E30 | bezierMaxIterations<=0 | 2454 迴圈不跑，逐像素片段直出 segs 多 | audit2 C#52 maxIter<=0 不跑 | 一致 | — |
| E31 | bezierMaxIterations 巨大 | 每 iter 掃 frags O(n^2) erase，hang 且 fit 無 cancel 檢查（chain 內） | preset 10/20 | 錯誤-防護 | clamp+fitChain 內取消 |
| E32 | cgMaxIter 負/巨大 | doCG iter<maxIter 負不跑；巨大 hang 無取消 | preset 30-500 | 錯誤-防護 | clamp+CG 取消 |
| E33 | cgMinEps<=0/NaN | doCG eps clamp min/max，NaN 比較毒化步長 | preset 1e-6/1e-4 | 錯誤-防護 | isfinite |
| E34 | cgRestart<=0 | doCG restart>0 才取模（166）安全 | preset 正值 | 一致 | — |
| E35 | cgKnockOut 負 | knockCount>負恆真、iter>minIter 後早停 | preset 5/10 | 查不到 | — |
| E36 | riseFraction<=0/NaN | 867 factor guard 回1，lambda 不升 | preset 0.4 | 查不到 | — |
| E37 | numIterBtwnRenum<=0 | 929 >0 才 renumber，安全 | preset 1/5 | 一致 | — |
| E38 | sizePenaltyWeight>0+power NaN/負 | 573-576 pow(1/n,NaN)=NaN metric NaN 不合併；power 負 pow 巨大 | preset weight0/power1 不觸發 | 錯誤-防護 | weight>0 時驗 power 有限 |
| E39 | measurementTypes 越界 | smooth phase meas>2 跳過 phase（audit4 B#169 明示偏離） | 原版印錯 exit | 錯誤-絕對 | 已知偏離保留 |
| E40 | priorTypes 非0/1/3 | 同上跳過 phase；=1 大 region 不加 prior | 原版 assert abort（sqrt） | 錯誤-絕對 | 已知偏離保留 |
| E41 | phaseEnabled 全 false | smooth 跳過三 phase，chains 原像素點直 fit | is_enabled 逐 phase 確定 | 一致 | — |
| E42 | puncture 閾值 NaN | 決策特徵比較 false 不 puncture，不崩 | preset 確定 | 查不到 | — |
| E43 | presetParams type/detail 越界 | 2517 clamp 0-2 | image_type_code 0-8 無夾制證據（audit2-partC#97） | 查不到 | 保留 |
| E44 | ep.typeCode/antiAliased 不一致手改 | antiAliased 影響 palette/segment/GM，typeCode 幾乎不用，組合任意 | Shared::is_anti_aliased/image_type_code 參數檔 | 查不到 | 文件註明 |

## F. fixedPalette/labels 越界

| 編號 | 案例 | 我方行為（檔案行號） | 原版證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| F1 | fixedPalette 空 | 3094 空走 auto/findPalette（視為未設定） | Pick/Custom 空查不到 | 查不到 | 文件註明空=自動 |
| F2 | fixedPalette 1 色 | segment palette=1 見 B25；assemble area[0] | Two-color 最少2?查不到 | 查不到 | — |
| F3 | fixedPalette 2 色同色重複 | label 全歸 index0（min_element 取先），area[1]=0 無 path，palette 保留重複 | 查不到 | 查不到 | 可去重提示 |
| F4 | fixedPalette 全透明色 | label 依 Lab+alpha 距離仍歸類（像素不透明也歸透明色），writer alpha 門檻濾掉整圖 | 查不到 | 錯誤-防護 | 警告/拒絕全透明 palette |
| F5 | fixedPalette 超大 100000 色 | segment costCache 每 distinct 色 100k float、palLab 100k、assemble area/order/border 100k 排序；時間記憶體爆 | 原版 palette 上限查不到（k<=12 auto、manual 24?） | 錯誤-防護 | 上限 clamp（如 256）或拒絕 |
| F6 | fixedPalette 含 alpha 0..255 混雜 | dataCosts alpha 差/2.55 參與，snap 同 | 查不到 | 查不到 | — |
| F7 | labels 全 -1 | buildChains 無單位邊、area 全0、0 paths、border best=-1 安全 | 原版無 -1 段（產品透明） | 一致 | — |
| F8 | labels 全 -2/-100（非-1負值） | buildChains 視為 distinct label 產邊鏈；area guard 忽略；order 只 palette idx→鏈不組裝，靜默空結果；smooth airRegions label 負、gm palette guard 安全 | 原版 segment id 非負+assert | 錯誤-防護 | 入口正規化 label<0 全改 -1 |
| F9 | labels >= palette.size() | 同 F8：邊鏈產出但不組裝成 path，圖面破洞靜默；smooth reg guard 安全不崩 | Array assert | 錯誤-防護 | 入口驗 label<palette.size()，越界改 -1 或拒絕 |
| F10 | labels = INT_MAX | buildChains labelRight=INT_MAX，area guard 安全，chainTouches set 查安全 | assert | 錯誤-防護 | 同 F9 |
| F11 | palette 空+labels 全0 | assemble area 空、order 空、0 paths、border 空安全；smooth vars 仍跑 CG 浪費 | 原版無 | 錯誤-防護 | palette 空短路 |
| F12 | palette 空+labels 全-1 | 0 paths 安全 | — | 一致 | — |
| F13 | labels 長度對但 palette 與 img 色無關 | 照 labels 組裝，work 只影響 smooth GM 觀測色 | 編輯重建語意 | 一致 | — |
| F14 | vectorize 產出 labels 值域 | segment snap best<palette、透明-1，保證 [-1,palette) | — | 一致 | — |
| F15 | assemble label 與 palette 不符（內部） | area/border/gm 皆 guard，唯 buildChains/組裝靜默丟鏈（F8/F9） | assert | 錯誤-防護 | 同 F9 入口驗證一處解決 |

## 可修清單（依優先序）

- **P0 入口長度驗證**：vectorize/vectorizeFromLabels/classify 統一驗 `W>0&&H>0&&pixels.size()==(size_t)W*H`（A7/A8/A12），不符回空並報 progress 100；transparency/flatten 同步以 N 為界（A9/A19/A21）。這是唯一可由正常 API 誤用直接觸發 UB 的路徑。
- **P0 尺寸上限**：引擎入口加 N 上限（比照 shrink 1,600,000 或至少 N<2^31 且配置前檢查，C1/C4/C5/C17）；PNG/BMP/PPM loader 配置前查上限（A28/A30/A31）。同時修 buildChains W+1/y<=H、assemble W+H int 溢位（C7/C8/C9）。
- **P1 labels 正規化**：vectorizeFromLabels 入口把 label<0 改 -1、label>=palette.size() 改 -1 或拒絕（F8/F9/F10），避免靜默破洞；palette 空短路（F11）。
- **P1 取消粒度**：segment break 後跳過 diag/renumber/mode2/snap（D8）；smooth 取消後不再 fit（D11）；palette/subPixel/CG/fitChain 內層加檢查（D6/D9/D11/E33/E34）；組裝結束前複查（D13）；vectorizeFromLabels 補報 0+入口檢查（D14/D15）；空圖補 progress（D5）。
- **P1 參數有限性**：Settings/EngineParams 入口 isfinite+範圍 clamp：costPerColor/lambda*/lambdaPre/smooth/prior/length/bezier/cg 參數（E6/E11/E12/E22/E27/E28/E35）、segIterations/bezierMaxIterations/cgMaxIter 上限（E14/E33/E34）、fixedPalette 上限（F5）。
- **P2 已知絕對偏離文件化**（不一定要改）：premultiply 缺失影響半透明色彩與 classify（B3/B9/B20）、progress 百分比自創（D17）、空圖回空成功 vs 原版 load 失敗（A1）、measurement/prior 越界跳過 vs 原版 exit/assert（E43/E44）。
- **P2 記憶體**：bad_alloc 外層 catch（C18）、subPixel inSet 重用（C14）、median 雙緩衝（C25）、全透明短路（B7）、globalPrng 執行緒安全（D24）。

## 未驗證/限制
- 未實際編譯執行案例（唯讀審計，行為由程式碼推導）；1x1/全透明等輸出建議加回歸測試鎖定。
- maxImageSize/capImageSize 參數語意、ensureFlattened 壓平公式後段、原版取消進度點粒度查不到，已標查不到未編造。

