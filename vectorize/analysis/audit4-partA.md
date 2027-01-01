# 第四輪核心再檢查 A 域：Palette／Segmenter／SubPixel 未修架構項

日期：2027-01-01。範圍：`analysis/audit3-core-code.md` 未修清單 A#71、
A#113/#114/#117、A#127、A#129、A#131 及證據不足項。證據來源：
`~/workspace/user/files/engine_project.dll.c`（下稱偽 C，行號指該檔）、
DLL 本體反組譯（neighbors 表指標、updateNeighbors 指令流）、
`analysis/presets.md`、`analysis/residual-seg-palette.md`、
`analysis/blackbox-part3.md`。原則：絕對證據才改、不擬合、不複製
反編譯程式碼、原創實作；只改 `src/engine.cpp` Palette／Segmenter／
SubPixel 段，另加 `src/engine.h` 一欄位與 preset 接線（A#127 必要）。
改前重讀最新檔、精確最小改動；審計期間並行審計修改 C 域
（classify）與 B 域（SubPixel tie key），未覆寫。

判定：**已修**（本輪依絕對證據實作）／**一致**（現況與證據相符，
含產品銜接等價）／**精度差**／**證據不足未修**／**架構未修**
（證據確定但需段身分等架構，半套改會更偏）。

## 統計（96 項，≥70 要求）

| 域 | 項 | 已修 | 一致 | 精度差 | 證據不足未修 | 架構未修 |
|---|---:|---:|---:|---:|---:|---:|
| A Palette AA boundary cost（#1–18） | 18 | 11 | 4 | 2 | 1 | 0 |
| B PixelSegmenter 逐鄰接 consider（#19–42） | 24 | 16 | 5 | 2 | 1 | 0 |
| C diagonal extrusion（#43–56） | 14 | 12 | 0 | 1 | 0 | 1 |
| D enforceMin mode2（#57–64） | 8 | 6 | 0 | 0 | 1 | 1 |
| E SubPixel execute 排程（#65–84） | 20 | 12 | 4 | 0 | 1 | 3 |
| F 證據不足／架構項（#85–96） | 12 | 0 | 1 | 1 | 7 | 3 |
| **合計** | **96** | **57** | **14** | **6** | **11** | **8** |

## A Palette AA boundary cost（A#71）

| # | 項目 | 證據 | 現況→判定 |
|---|---|---|---|
| 1 | computeCost 先 update8 再逐像素 computePixelCost | 偽 C L48834–48885：update8 後 y/x 掃描累加 | AA 路徑逐像素 y/x 累加，已修 |
| 2 | update8 level 參數 | computeCost 傳 PaletteFinder+0；residual-seg-palette 欄位表 +0 建構值 2、無 preset 參數對應 | level=2 硬編碼並註明，已修 |
| 3 | update8 核心標記 | L27097：異質 2x2 塊（四 id 不全等）四像素標 level；全等不標 | 同規格實作，已修 |
| 4 | update8 dilation | L27280 起：level-1..1 逐層，含 >層值格的 2x2 塊零格填層值（8 鄰擴張一層/級） | level2 時一層填 1，已修 |
| 5 | mask>0 判定含 dilation 環 | computePixelCost L48682：AA 且 mask byte>0 走 WeightsFinder | 核心+環皆走預測色，已修 |
| 6 | AA 旗標門檻 | computePixelCost 先查 shared AA flag，非 AA 用 palette[label] | antiAliased 才啟用，已修 |
| 7 | 候選色來源 | computePixelCost 設 WeightsFinder 模式欄位 0／palette 旗標 1；getColorF L94302 以 id 索引 palette 陣列（未量化中心） | 候選色=ctr[id]，已修 |
| 8 | 候選 id 集合 | updateNeighbors L94425：中心 id 先、neighbors8 序、去重、>=0、上限 9 | 同序同上限，已修 |
| 9 | neighbors8 表序 | DLL 反組譯 updateNeighbors 取表指標；audit2 反組譯核對右下左上左下右上左上右下 | 沿用既有表序，一致 |
| 10 | ref 參數 -1 | computePixelCost 呼叫 computePixelF ref=-1（無替換段） | paletteOrId 模式 0 回原始 label，同義，一致 |
| 11 | 預測色 QP | computePixelF L95439：n<=1 回首色、n=2 解析解收縮、n>=3 QP，alpha 沿用目標 | 沿用 weightsFinderQP，一致 |
| 12 | pixel cost 公式 | 四通道 (預測-像素/255)² 和，float | 同公式 double，精度差 |
| 13 | 總成本累加型別 | computeCost float 總和、log10 存 float | double 累加，精度差 |
| 14 | label 圖來源 | assignK 最終指派寫 PixelMap；cost 用該 label | entry assign 映射回逐像素 label（同色同 label），已修 |
| 15 | 空 cluster 歸零時機 | doKMeans 歸零在 computeCost 前，label 不變 | 歸零後算 cost、候選含零色中心，已修（原順序） |
| 16 | 非 AA cost | palette[label] 色逐像素和 | entry 聚合 count×cost 數學等價，一致 |
| 17 | W=1 或 H=1 mask | update8 第一階段因 W<=1 或 H-1<=0 跳過，mask 全 0（level2 dilation 亦無核心） | 2x2 迴圈不跑、mask 全 0，已修 |
| 18 | PaletteFinder+0 是否被其他路徑改寫 | 偽 C 無明確寫入點坐實（建構值 2 為 residual 報告） | 假設恆 2，證據不足未修（若被改寫 level 不同） |

## B PixelSegmenter 逐鄰接即時 considerMergeAndSwap（A#113/#114/#117）

| # | 項目 | 證據 | 現況→判定 |
|---|---|---|---|
| 19 | 掃描序 | mergeAndSwapLoop L62713 mode0：y 外 x 內逐像素 | 同序，已修 |
| 20 | mode0 鄰居方向 | neighbors4 前二項、僅查上界（dx,dy>=0）；audit2/3 判定右/下 | 右後下，已修（表值本身 .bss 執行期初始化，順序依前輪核對，見 #96） |
| 21 | 不去重、逐鄰接即時 | 每鄰接呼叫 considerMergeAndSwap，副作用即時可見 | 移除批次 pair 去重/union-find，已修 |
| 22 | 中心 id 刷新 | consider 回傳非 0 後以 idOf(中心像素) 刷新中心 id 續下一方向 | 同，已修 |
| 23 | merge 判定 | consider L62531：lambda>metric（嚴格） | 同，已修 |
| 24 | 強制合併 | lambda==lambda_final（float 等號）且任一段 n<min | 同，min 依 diagonal 暫設（#43），已修 |
| 25 | survivor | mergeSegments L62502：survivor=中心段，鄰居 redirect 併入 | 同，已修 |
| 26 | 被併段統計清零 | n/sum 歸零 | n/sum/q 歸零，已修 |
| 27 | redirect 語意 | PixelMap::redirect＋idOfWithReplace 解析鏈 | redirect 陣列＋路徑壓縮，已修 |
| 28 | swap 時機 | 不合併才試 swap | 同，已修 |
| 29 | swap 試探序 | 先中心像素、後鄰居像素，至多換一顆 | 同，已修 |
| 30 | swap 判定 | 離自己 mean 距離嚴格大於離對方 mean 才換（255 尺度、mean 含像素本身） | 正規化尺度等比判定，已修 |
| 31 | swap 距離精度 | float、mean=sum×(255/n)、像素 byte | double 正規化，精度差 |
| 32 | swapPixel 統計更新 | label 改屬、兩段 n/sum 即時增減；段可被掏空（n=1 時 mean=像素色，實務不觸發） | 同（移除舊 n<=1 守衛），已修 |
| 33 | metric 公式 | computeMergeMetric Ward 式＋size penalty（preset weight=0） | 沿用 wardMergeMetric，一致 |
| 34 | lambda 初始化 | initialize L62257：lambda=lambda_initial、factor=exp(log(final/initial)/(maxIter×rise)) 存 float | 同（audit3 已修 factor float），一致 |
| 35 | stepLambda | 每輪後 lambda=min(final, lambda×factor) float | 同，一致 |
| 36 | 迴圈輪數 | overSegmentation L62955 跑滿 max_iterations，無提早 break | 移除提早 break，已修 |
| 37 | 週期 renumber | (iter+1)%num_iter_btwn_renum==0 時 updateStatistics | 同條件 renumberStats，已修 |
| 38 | renumber 連通性 | updateStatistics/renumber 同 id 連通 flood 緊湊化（audit2/3 核對） | 4 連通 flood＋統計重算，已修 |
| 39 | 初始 segment | preSegmentation L62204：16x16 block QuadTree lambda_pre | 沿用 quadTreeSegments，一致 |
| 40 | 透明像素 | 原版無透明段、全部像素成段 | seg=-1 排除（產品銜接），架構差異標明，計一致（銜接） |
| 41 | palette 大小 1 跳過 | 原版 overSeg 不依 palette | 單色 snap 平凡、跳過不影響 label，證據不足未修（產品等價假設） |
| 42 | metric 精度 | float 統計與 metric | double 統計，精度差 |

## C diagonal extrusion（A#127）

| # | 項目 | 證據 | 現況→判定 |
|---|---|---|---|
| 43 | diagonal 時 min 暫設 0 | overSegmentation：保存 min、設 0、mode0 後 mode1+extrusions、還原 | minEff=0 於 mode0/mode1，已修 |
| 44 | mode1 時機 | mode0 迴圈之後一次（maxIter<=0 時仍跑） | 同，已修 |
| 45 | mode1 鄰居 | mergeAndSwapLoop mode1：neighbors8 全序、雙向邊界檢查、consider+刷新 | 同，已修 |
| 46 | extrusions 時機 | mode1 後、還原 min 前；只改 id 圖不更新統計 | 同，後接 renumberStats，已修 |
| 47 | preset 旗標 | presets.md use_over_seg_diag_extr logo=1、其餘 0 | EngineParams 新欄位＋presetParams type0=1，已修 |
| 48 | 2x2 處理條件 | performDiagonalExtrusions L69068：a!=b,a!=c,b!=d,c!=d 才處理 | 同，已修 |
| 49 | b==c,a!=d 分支 | 候選 d/a 併入 c 段，參考像素 c/b | 同，已修 |
| 50 | a==d,b!=c 分支 | 候選 c/b 併入 a 段，參考像素 a/d | 同，已修 |
| 51 | 棋盤格分支 | a==d,b==c 時兩對角曲率和決定方向、等值不動；其餘四異不動 | 同，已修 |
| 52 | 曲率公式 | computeDiagonalCurvature L68987：\|P0-2Pmid+P1\|²/255²，端點出界回 0；2x2 鄰域四位置求和 | 同式 double，精度差 |
| 53 | 拓撲旗標 | wouldChangeTopology L22736：id==兩正交鄰且 !=對角鄰（出界 id=-1） | 同，已修 |
| 54 | 拓撲決策 | 恰一真翻另一候選、皆真不翻、皆假以色距決定 | 同，已修 |
| 55 | 色距決策 | computeColorDistance L66169 四通道正規化差平方和；候選對兩參考像素和、等值翻第一候選 | 同，已修 |
| 56 | 透明 2x2 | 原版無透明段 | 任一 id<0 跳過，架構未修（產品銜接） |

（#52 精度：原版 float 1/255 常數 0x3B808081，本實作 double 除 255。）

## D enforceMin mode2（A#129）

| # | 項目 | 證據 | 現況→判定 |
|---|---|---|---|
| 57 | mode2 掃描 | mergeAndSwapLoop mode2：y/x、右/下鄰接一遍 | 同，已修 |
| 58 | mode2 合併條件 | 任一段 n<min 即合併，無 metric/swap | 同，已修 |
| 59 | mode2 survivor | 中心段、動作後刷新中心 id | 同，已修 |
| 60 | mode2 時機 | overSegmentation 尾端 updateStatistics 後、min>0 才跑、後再 updateStatistics/compact | renumber→mode2→renumber，已修 |
| 61 | enforceMinNumPixels 獨立入口 | L63094：min>0 時 mode2+updateStatistics（呼叫端另有一次，見 #63） | 併入 overSeg 尾端一遍，已修 |
| 62 | 舊 Ward+64 輪 enforce | 與證據不符（選鄰/門檻/輪數皆異） | 全數移除，已修 |
| 63 | 呼叫端二次 enforce | Segmenter::execute 尾端再呼叫 enforceMinNumPixels（L77882 附近），等於 mode2 可能兩遍 | 本實作一遍；第二遍效果依分支未坐實，證據不足未修 |
| 64 | 門檻語意 | 原版 min_num_pixels（preset）；產品 minArea 滑桿/--min-area | mode2 門檻取 st.minArea（CLI/GUI 預設同步 minPixels），架構未修（產品映射） |

## E SubPixel execute 排程（A#131）

| # | 項目 | 證據 | 現況→判定 |
|---|---|---|---|
| 65 | 階段一遞增上限 | execute L80616：mergeLoop(own<=i+1,neigh<=i+1) 至回傳 0 或 maxIter | 同，已修 |
| 66 | 階段二 | rebuild 後 mergeLoop(own<=i+1,neigh 無上限) 遞增 | 同（每 pass 重建，見 #82），已修 |
| 67 | 階段三 | mergeLoop(無上限,無上限) | 同，已修 |
| 68 | 上限欄位對應 | mergeLoop L78878：自己段 n<=a5、鄰居段 n>a3 跳過 | own/neigh 對應核對後實作，已修 |
| 69 | max_iterations | SubPixelSegmenter+0 建構預設 20（blackbox-part3），非 preset 參數 | 20，已修 |
| 70 | use_connected_24 階段 | execute 旗標真時切 24 鄰居統計再跑；preset 全 0 | 不跑（preset 值域等價），一致 |
| 71 | beaches 階段 | splitAndMergeBeaches 在 diagonal 前，beach_lambda_f=1e-5 | 未還原，架構未修 |
| 72 | diagonal 階段 | beaches 後 performDiagonalExtrusions、rebuild | label 圖上 extrusion，已修（段身分差異見 #83） |
| 73 | 最終階段 | mergeLoop(own<=4,neigh 無上限) 後 rebuild | 同，已修 |
| 74 | mergeLoop 逐段即時 | 段 id 升序、合併即時生效、被併段跳過 | 連通區掃描序、即時改標、已併跳過，已修 |
| 75 | 候選鄰居段 | boundary set 8 鄰接段、對角接觸亦候選 | 鄰居連通區為候選（舊版以 label 為候選），已修 |
| 76 | tie 序 | boundary 像素索引升序首次出現（audit4 B#17 並行修正 key 為鄰居像素） | 保留並行修正，已修 |
| 77 | best 初值/嚴格性 | best=lambda_f、嚴格更小更新、metric<=lambda 加回 boundary | 同，一致 |
| 78 | interior 統計 | rebuild 只累 interior 像素（8 鄰同段） | 同，Q 預算一次，一致 |
| 79 | boundary set | own boundary ∪ 段外鄰接像素 | 同，一致 |
| 80 | pixelCost 快取 | 原版有快取陣列、rebuild 時更新；merge 後失效時機查不到 | (像素,候選序) 快取、鄰域 label 變即重算，證據不足未修（失效語意） |
| 81 | 合併方向 | mergeSegments(鄰居,own) survivor 鄰居段 | own 改標鄰居 label，已修 |
| 82 | rebuild 時機 | 原版階段間 rebuild、mergeLoop 內用既有 boundary set/統計 | 每 pass 重建連通區，架構未修（近似） |
| 83 | 段身分 | 原版段獨立於 palette label、同 label 相鄰段分開評估、ref 經 paletteIndex/colorF | 段=同 label 連通區、ref=palette 色，架構未修 |
| 84 | 固定 20 輪舊排程 | 與 execute 排程不符 | 移除，已修 |

## F 證據不足／架構項

| # | 項目 | 證據 | 現況→判定 |
|---|---|---|---|
| 85 | medianFilter 形式 | Preprocessor filter_type/reduce_noise_order 消費者未坐實（audit3 C 段 8 項查不到） | 3x3 逐通道中值維持，證據不足未修 |
| 86 | snap/clusterColors | 呼叫端 snapColorsToPalette/clusterColors（L77599 起）以 colorF/paletteIndex 運作 | mean 吸附 palette 近似，架構未修 |
| 87 | Segmenter::execute 分支 | AA/logo/photo 分支組合不同（overSeg diag 旗標、SubPixel、singleAssignK、cluster 等，L77540 起） | 管線恆 segment+subPixel，架構未修 |
| 88 | executeSingleAssignK 路徑 | 非 AA 且 Shared 旗標真時不跑 overSeg/SubPixel | 未還原，架構未修 |
| 89 | WeightsFinder E 矩陣殘留 | solveQP E 疑似不清零（推定原版 bug） | 每像素乾淨求解、明示不照抄，證據不足未修 |
| 90 | float 統計全域 | 段統計/中心/cost 原版 float | double，精度差 |
| 91 | 分類 BoundaryMask | classifyParameters 用 update8(2) 特徵 | 分類器 4 鄰居近似（C 域），證據不足未修 |
| 92 | 取消/token 快取 | 原版分階段 token 與取消回傳 | cancelFlag 階段檢查近似，證據不足未修 |
| 93 | Image 不變量 | pixels.size()!=W*H 原版 assert | 未強制驗證，證據不足未修（畸形輸入） |
| 94 | 超大圖 int 溢位 | 原版同 int id/索引 | 同類風險，證據不足未修 |
| 95 | compact 細節 | overSeg 尾 compact 壓縮段表 | renumberStats 等價，一致 |
| 96 | neighbors4 表值 | .bss 執行期初始化、指標在 .data；表序依 audit2/3 核對與上界檢查結構推定右/下 | 採右/下，證據不足未修（表值未直接讀出） |

## 本輪修正彙總（5 組）

1. **A#71 Palette AA boundary cost**：BoundaryMask update8(level 2)
   ＋WeightsFinder 預測色逐像素 cost（候選中心先、neighbors8 序、
   上限 9），(顏色,候選序) 快取。
2. **A#113/#114/#117 逐鄰接即時 consider**：移除批次去重
   union-find＋全圖 swap，改 mergeAndSwapLoop mode0 即時語意
   （survivor 中心段、redirect、swap 先中心後鄰居至多一顆、
   動作後刷新中心 id、跑滿 maxIter）。
3. **A#127 diagonal**：`useOverSegDiagExtr` 欄位（logo preset=1）、
   min 暫設 0、mode1 一遍、performDiagonalExtrusions 全規格
   （2x2 模式/曲率/拓撲/色距）原創實作。
4. **A#129 enforceMin mode2**：移除 Ward 選鄰 64 輪，改 overSeg
   尾端 mode2 一遍即時合併。
5. **A#131 SubPixel execute 排程**：遞增上限→無上限→diagonal→
   own<=4 四階段、逐段即時合併、鄰居段上限、pixelCost 快取；
   beaches 與 use24（preset 0）未跑、標明。

未修：beaches、段身分/colorF/snap/cluster、execute 分支與
singleAssignK、median 形式、float 精度、二次 enforce、mode2
門檻產品映射、透明段排除、rebuild 時機近似（明細見上表）。

## 驗證：CLI Samples + ASAN

Linux CLI（g++ -O2 -std=c++17 -Wall -Wextra）四張官方 Samples，
顏色/路徑/節點。本輪開始基準（含並行審計已入的改動）→ A#71 後
→ 全部修正後（官方節點/官方 SVG fill 數）：

| Sample | 基準 | A#71 後 | 修正後 | 官方 |
|---|---:|---:|---:|---:|
| Logo With Blending Small | 2色/15路徑/227 | 227 | 2色/15路徑/233 | 128（2 fills） |
| Logo With Blending | 8色/17路徑/425 | 6色/453 | 6色/17路徑/485 | 381（6 fills） |
| Logo With Transparency | 4色/15路徑/345 | 345 | 4色/15路徑/364 | 253（3 fills） |
| Logo Without Blending | 2色/15路徑/245 | 245 | 2色/15路徑/245 | 280（2 fills） |

註：A#71 使 Blending 選色 8→6，與官方 6 fills 一致（方向坐實）；
逐鄰接即時 consider 使節點上升（233/485/364），與官方差距主要
仍在段身分/snap/beaches 未還原與平滑/擬合段，非本域可單獨收斂；
不以擬合調參。Without Blending（logo、diagonal 啟用）節點不變。
耗時受並行審計負載影響波動大（同機同檔 10–29s），不作效能結論；
mode0 迴圈本身量測 0.49s（Blending），主要耗時在 SubPixel
boundary QP（既有）。

ASAN/UBSAN（-O1 -fsanitize=address,undefined -fno-sanitize-recover=all）四張 Samples 全 exit 0、節點與 O2 一致（233/485/364/245），輸出 SVG 無 NaN/inf。

未做 Windows 實機驗證；GUI 未動（diag 欄位預設 false，preset
接線使 logo 路徑啟用）。
