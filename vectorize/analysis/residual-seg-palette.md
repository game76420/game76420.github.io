# Residual 證據深挖：QuadTree 初始 segment / PaletteFinder 中心與選 k / SubPixel ref 語意

來源：`~/workspace/user/files/engine_project.dll.c`（Hex-Rays 偽 C，行號指此檔）＋ `engine_project.dll` 本體 objdump 反組譯交叉驗證。DLL image base `0x36c950000`，偽 C marker 位址即 VA。
原則：**確定**＝偽 C 與反組譯（或多處呼叫端）互相坐實；**推定**＝證據強但有一環未直接驗證；**查不到**＝靜態證據不足，註明原因。不複製原程式碼，只萃取公式／常數／流程。

對既有分析的三處更正（先講結論）：
1. `initializeK` **有隨機**：峰值不足 k 個時，剩餘中心用 PRNG 隨機填（更正 algorithm-evidence.md「非隨機」說法）。
2. `findOptimalNumColors` **不是**對懲罰分數取 argmin：懲罰分數只是 62 維特徵之一，最終由硬編碼決策樹 `classifyPaletteMode` 輸出模式字串。
3. `overSegmentation` 的 diagonal 模式（mode 1＋diagonal extrusion）是在 mode 0 迴圈**之後**執行，不是之前／交錯（更正 blackbox-evidence.md 的簡化順序）。

---

## 項目 3：QuadTree preSegmentation 初始 segment 定義

### 相關函式

| 函式 | 偽 C 行 | VA |
|---|---|---|
| `PixelSegmenter::preSegmentation` | 62204–62254 | `0x36c99a210` |
| `PixelSegmenter::initialize` | 62257–62283 | `0x36c99a2b0` |
| `PixelSegmenter::overSegmentation` | 62955–63078 | `0x36c99af20` |
| `QuadTree::computeVarianceAndSetIfTooHigh` | 27840–28000 | `0x36c96eff0` |
| `QuadTree::preSegmentBlock` | 28011–28048 | `0x36c96f430` |
| `QuadTree::setId` | 22861–22921 | `0x36c9694b0` |
| `QuadTree::variance`（薄封裝） | 20509–20515 | — |
| variance helper `sub_36C963AE0` | 17568–17593 | `0x36c963ae0` |
| `PixelSegmentation::initialize` | 65949–66004 | `0x36c99e3d0` |
| `PixelSegmentation::renumber` | 70251–70555 | — |
| `PixelSegmentation::updateStatistics` | 70587–70686 | — |

### 參數與欄位（確定）

參數註冊（行 32767–32832）定出佈局：`Segmenter` 物件在 CoreEngine+3400，`PixelSegmenter` 子物件在 Segmenter+8。`PixelSegmenter` 內：`+0 max_iterations`、`+4 lambda_pre`(float)、`+8 lambda_initial`、`+12 lambda_final`、`+16 min_num_pixels`、`+20 num_iter_btwn_renum`、`+24 rise_fraction`、`+28 size_penalty_weight`、`+32 size_penalty_power`、`+48` image 指標、`+56` PixelSegmentation 指標、`+72` label-map（PixelMap）指標、`+88` 目前 lambda、`+92` W×H、`+96` W、`+100` H、`+104` lambda 步進倍率。`Segmenter+0` 為 `use_over_seg_diag_extr`。
`lambda_pre` 預設（presets.md）：logo/logo_aa `0.0001`、photo `0.001`、classify/general `1e-005`；使用時 float→double。

### 初始 label 與 16×16 掃描（確定）

- `PixelSegmentation::initialize` 先把每像素 label 設為其線性索引 `0..N-1`，並重置 PixelMap redirect。
- `preSegmentation` 在 stack 建 QuadTree context：`+0=(double)lambda_pre`、`+8`=label-map 指標（PixelSegmenter+72）、`+16`=image 指標（+48）。
- `nextId` 初值 = `W*H`（反組譯 `0x36c99a21e`–`0x36c99a24c` 確認乘法與傳入），即 QuadTree leaf id 從 N 起，避免與初始 per-pixel 索引 label 衝突。
- 以 y 外層、x 內層、步距 16 掃描所有 16×16 block，逐塊呼叫 `preSegmentBlock(ctx, x, y, nextId)` 並串接回傳的更新後 nextId；`preSegmentBlock` 一律以 block size 16、root flag=1 起始遞迴。

### QuadTree 遞迴與切分條件（確定，反組譯驗證 ABI）

真實 ABI：rcx=context、edx=x、r8d=y、r9d=block size，stack 參數含 nextId 指標、sum／sum-of-squares／count／variance 輸出、flag byte。

- block 左上角在影像外：sum=0、sumsq=0、count=0、variance=0，本次呼叫不寫 id。
- size=1 且在界內：sum＝該像素 RGBA×(1/255)（double）、sumsq＝逐通道平方、count=1、variance=0；不直接 `setId`，由父層決定。
- 否則遞迴四象限（size/2），順序經反組譯確認：`(x,y)`、`(x+half,y)`、`(x,y+half)`、`(x+half,y+half)`；遞迴呼叫 flag=0（`0x36c96f1f5` 明確存 0）。彙總子 sum／sumsq／界內 count，算整塊 variance。
  - `lambda_pre >= variance`：夠均勻。僅當 flag 為真（實務上只有 root 16×16）才對整塊 `setId`；非 root 的均勻象限由父層在父層太不均勻時寫入。
  - `lambda_pre < variance`：對每個 `lambda_pre >= childVariance` 的子象限 `setId`；仍超標的子象限不在此寫（其自身遞迴已寫好可接受的子象限）。
- 等號不切：只有 variance **嚴格大於** lambda_pre 才切。leaf size ∈ {16,8,4,2,1}，受影像邊界裁切。

### Variance 公式（確定）

helper 參數序經反組譯確認：sum `S[4]`、sumsq `Q[4]`、count `n`。

```
variance = ( Σc Qc − (Σc Sc²)/n ) / n = Σc Var_c
```

即界內像素的母體變異數、對四個 RGBA 通道求和，顏色正規化 [0,1]、double 精度。Alpha 計入；helper 內無逐通道 clamp；count 只算界內像素（部分出界 block 用裁切後統計）；count=0 時 variance 定義為 0。

### setId 與邊界怪癖（確定）

`setId(ctx,x,y,size,nextIdPtr)` 迭代 `[x,x+size)×[y,y+size)`，只寫界內像素，之後**無條件** `++*nextId`。因此：部分出界 leaf 寫入裁切後區域但仍耗一個 id；完全出界象限因 variance=0 可能被不均勻父層傳入 `setId`，什麼都不寫但浪費一個 id（renumber 時消失）。在 lambda_pre 為正的正常情況下，由遞迴歸納每個界內像素恰被一個接受的 leaf 覆蓋。

### 從 leaf 到初始 segment（確定）

`preSegmentation` 後 `overSegmentation` 立即呼叫 `updateStatistics`，其先呼叫 `renumber`：線性掃描像素，對每個仍非負的 label 做同 label 連通元件 flood-fill，賦予下一個緊湊 id（先取負、最後翻正）。每個 QuadTree leaf id 唯一且連通，故通常一 leaf＝一初始 segment；相鄰 leaf 即使同色也不在此合併（label 不同）；浪費的出界 id 不產生 segment。之後 `updateStatistics` 重置 segment 統計並累加每像素正規化 RGBA。

**初始 segment 定義（確定）**：把影像切成 16×16 block，對每塊遞迴四分，直到子塊的 RGBA 母體變異數總和 ≤ lambda_pre；所得裁切後方形 leaf 即初始 segment，再以同 label 連通元件緊湊重編號。

### overSegmentation 流程（確定；呼叫端 flag 對應為推定）

行 62955–63078 觀察流程：
1. `preSegmentation`
2. `updateStatistics`
3. diagonal flag 為真時：保存 `min_num_pixels`，暫設為 0。
4. `mergeAndSwapLoop(mode 0)` 跑 `max_iterations` 輪；每輪後若輪數可被 `num_iter_btwn_renum` 整除則 `updateStatistics`；目前 lambda 幾何步進、上限 `lambda_final`。
5. diagonal flag 為真時，**mode 0 迴圈之後**：跑一次 `mergeAndSwapLoop(mode 1)`，再 `performDiagonalExtrusions`，還原 `min_num_pixels`。
6. `updateStatistics`
7. `min_num_pixels > 0` 時跑 `mergeAndSwapLoop(mode 2)`，再 `updateStatistics`。
8. `compact`。

mode 語意沿用 blackbox-evidence.md：0=4-鄰居 merge/swap、1=8-鄰居、2=最小像素強制合併。
呼叫端（行 77572、77674、77838、77870 附近）顯示 diagonal flag 依分支傳字面 0 或 1；一分支檢查 `*(DWORD*)SegmenterObject`（與 `use_over_seg_diag_extr` 一致）才傳 1，anti-aliased/SubPixel 分支傳 0。此對應**推定**（未逐一反組譯每個呼叫端），其餘流程**確定**。

---

## 項目 4：PaletteFinder 初始中心與 findOptimalNumColors

### 相關函式

| 函式 | 偽 C 行 | VA |
|---|---|---|
| `PaletteFinder::PaletteFinder` | 50828–50880 | `0x36c98be30` |
| `PaletteFinder::computePixelCost` | 48612–48810 | `0x36c989850` |
| `PaletteFinder::computeCost` | 48834–48903 | `0x36c989c90` |
| `PaletteFinder::initializeK` | 48925–49024 | `0x36c989db0` |
| `PaletteFinder::randomizeColor` | 48908–48922 | `0x36c989d70` |
| `myPrngVm` | 86972–86976 | `0x36c9b4fa0` |
| `PaletteFinder::assignK` | 49027–49321 | `0x36c989fa0` |
| `PaletteFinder::doKMeans` | 50065–50278 | `0x36c98afe0` |
| `ColorHistogram::setNumBins` | 50392–50452 | `0x36c98b540` |
| `ColorHistogram::addColor` | 50459–50533 | `0x36c98b680` |
| `ColorHistogram::findPeaks` | 52466–52832 | `0x36c98e280` |
| peak list sort `sub_36C988D50` | 47873–48027 | `0x36c988d50` |
| `PaletteFinder::doHistogram` | 52845–52961 | `0x36c98ea20` |
| `PaletteFinder::findPalette` | 52970–53080 | `0x36c98ec80` |
| `PaletteFinder::findPalettes` | 53094–53241 | `0x36c98ee40` |
| `PaletteFinder::findOptimalNumColors` | 50884–52310 | `0x36c98c0e0` |
| `classifyPaletteMode` | 12121–12278 | `0x36c95da40` |
| `sla::compareAscending<pair<double,int>>` | 109364–109378 | `0x36c9cfc20` |
| `ImageClassification::setPaletteModeFromString` | 59895–60291 | `0x36c997810` |

### 欄位（確定）

PaletteFinder 在 CoreEngine+2608（建構呼叫行 34363），參數註冊行 32708–32735：`+0` int（建構值 2，語意與本項無關）、`+4 cost_per_color`(float，建構預設 0.3f，全部預設覆寫為 0.15)、`+8 use_16_hist_bins`(建構 1)、`+12 use_26_connected_peaks`(建構 1)、`+16` 25 個 Palette 陣列（size 在 +24；`findPalettes` 以 k 為索引，k=2..12）、`+32` 內嵌 ColorHistogram、`+64` shared 指標（CoreEngine+896；shared+4 為 anti-aliased flag）、`+72` image、`+80` EdgeImage、`+88` PixelMap、`+96` BoundaryMask 相關、`+104` WeightsFinder（CoreEngine+3920）、`+112` 目前 Palette（CoreEngine+152）、`+120` W、`+124` H、`+128` 像素數、`+132` histogram-done bool、`+136` 起 62 個 double 特徵向量（至 +624）、`+632`/`+664` std::string、`+696` Color4 float 陣列（k-means 新均值中心，size +704）、`+712` float 陣列（cluster 權重，size +720）、`+728` peak 顏色陣列 Color4\<uchar\>（size +736）、`+744` peak 權重陣列 double（size +752）。
Palette 物件（96 bytes）：`+0` Color4 float 陣列、`+8` 顏色數、`+16` double 陣列（size +24；最終 assignK 存每色累積 count/weight）、`+80` float score、`+84` float log cost、`+88` float penalty。

### Histogram 建構（確定）

`findPalette` 每個 clear 週期只做一次 histogram（`+132` flag），故 k=2..12 共用同一組 peaks。
`doHistogram`：bins 數 `use_16_hist_bins==0 ? 8 : 16`（`setNumBins` assert 只能 8/16；shift 分別 5/4）。每像素權重：anti-aliased flag 非零時 `EdgeImage::getEdgeWeight(pixelIndex)`，否則恰 1.0。之後 `findPeaks(hist, peakColors, peakWeights, use_26_connected_peaks)`。
`addColor`：每通道 bin = `byte >> shift`（16-bin 寬 16、8-bin 寬 32）；4D 索引等效 `(((bin3*B+bin2)*B+bin1)*B+bin0)`；權重（double）累加；alpha 是完整第四維。

### Peak 定義（確定）

`findPeaks` 以通道 3 最外層、2、1、0 最內層迭代 bin。候選 bin 權重須 `>= 2.0`（加權權重，AA 模式下不必然是 2 個像素）。檢查四維各 −1/0/+1 鄰居：
- `use_26_connected_peaks != 0`：檢查 4D 3^4 鄰域全部界內鄰居（自已不嚴格大於自己，故至多 80 個，儘管參數名指 26-連通）。
- `== 0`：只檢查 Manhattan 距離恰 1 的鄰居（4D 至多 8 個面鄰居）。
候選為 peak ⇔ 無受檢界內鄰居權重**嚴格大於**候選；等權 plateau 鄰居互不淘汰，多個 plateau bin 可同為 peak。
Peak 顏色 byte = bin 中心 `(bin<<shift)+(1<<(shift-1))`：16-bin 為 8,24,…,248；8-bin 為 16,48,…,240。Alpha 亦 bin 中心，此階段不強制 255。
Peak list 節點存 double 權重＋packed RGBA 中心 bytes，經 `sub_36C988D50`（libstdc++ list sort merge，反組譯 `0x36c988e05` 起比較段確認）排序：**權重降冪**；同權時顏色 bytes 通道 0→1→2→3 **字典序降冪**。排序後複製到 +728／+744 陣列。`zeroOutColor`（行 52311–52459）在此路徑未被 `findPeaks` 使用。

### initializeK：峰值優先、不足隨機填（確定；更正舊分析）

`initializeK(k)`：
1. 目前 palette 顏色數設為 k；+696／+712 兩輔助陣列 resize 到 k；PixelMap max id 依 k 設定。
2. 中心 i=0..k−1：
   - `i < numPeaks`：中心恰為 `peakColors[i]` 每 byte ×(1/255)，含 alpha。不重縮放、不抖動、不與 bin 內容平均，就是 bin 中心色。
   - 否則隨機：PRNG 呼叫順序通道 2→1→0，alpha 恰 1.0f（與 `randomizeColor` 同邏輯，疑似 inline）。
3. 即 k ≤ numPeaks 時中心為排序前 k 個 peaks；k > numPeaks 時先用全部 peaks、其餘隨機。

PRNG `myPrngVm`：全域狀態初值 1（偽 C 行 1277 與 DLL .data 讀值確認）；乘法同餘產生器 mod 9973、乘數 2003；回傳 state/9973.0，存入中心通道時轉 float。偽 C 內找不到 reseeding，狀態唯一寫入點在 `myPrngVm` 內，故狀態跨中心、跨 k、跨空 cluster 隨機化、甚至同 process 跨影像延續；空 cluster 處理（均值計算）亦呼叫 PRNG，確切隨機序列依賴先前 k-means 行為。

### k-means 脈絡（確定）

`findPalettes` 對 k=2..12 逐一 `findPalette(k)` 存入 `palettes[k]`；histogram/peaks 只算一次；每個 k 重新 `doKMeans(k)`→`initializeK(k)`（peak 中心重複、隨機填中心因 PRNG 狀態推進而不同）。
`findPalette(k)` 順序：確保 histogram → `doKMeans`（加權均值模式由 AA flag 決定）→ `computeCost` → 每中心通道量化到 byte 精度（byte=(int)(center*255.0f+0.5f) 截斷存 uchar，center=byte×1/255）→ 複製到 `palettes[k]`。注意成本在 byte 量化**之前**算，用 k-means 最終 label。

### 像素成本與懲罰分數（確定）

`computePixelCost(x,y)`：AA flag 且該像素 boundary mask >0 時，預測色來自 `WeightsFinder::computePixelF`（觀察到的呼叫 ref 參數 −1）；否則預測色 = `palette[label[pixel]]`。成本＝四通道 (預測 − 原像素×1/255)² 總和，float 累積回傳。
`computeCost`：全像素成本 float 總和 T。
- Palette+84 `logCost = (float)log10((float)T + 1.0f)`（反組譯確認 log10、轉 float、存 +0x54）。
- Palette+88 `penalty = (float)(numColors − 2) * cost_per_color`（反組譯 `0x36c989d37`–`0x36c989d4a` 確認減 2、乘 PaletteFinder+4、加到 logCost）。
- Palette+80 `score = logCost + (k − 2) * cost_per_color`。

即 `cost_per_color` 不與原始 SSE 直接比較、也不是 per-pixel 門檻，而是 log10 總成本空間中「每多一色（超過 2）」的線性懲罰。預設 0.15 下，k 加 1 須使 log10(T+1) 降超過 0.15 才改善懲罰分數（不計後續分類器）。

### findOptimalNumColors：不是 argmin（確定）

`findPalettes` 僅在 classification 輸出指標非 null 時呼叫；回傳 palette-mode 字串，再由 `setPaletteModeFromString` 解析。候選 k 已算好 2..12。
函式內：
1. 以 32-bit 像素值 set 計 distinct exact RGBA 顏色數。
2. 建兩組 13 個 (double,int) pair 陣列，初值 (1e6,−1)；k=2..12 填 score 陣列 =(palettes[k].score80, k)、log 陣列 =(palettes[k].logCost84, k)；索引 0、1 留 dummy。
3. 正規化 log 陣列 size 13 初值 1.0，2..12 先放 logCost，算 min/max 後正規化 `(logCost[k]−min)/(max−min)`。邊界：全部 logCost 相等時分母 0、特徵變 NaN（由公式結構觀察，未實測）。
4. 兩陣列以 `qsort`＋`compareAscending` 排序。反組譯 `0x36c9cfc20` 確認真實 ABI rcx=p1、rdx=p2：值小者先（升冪），同值 k 小者先；NaN 時只比 k。（偽 C 參數看似反序是 Hex-Rays 移位。）
5. rank 陣列 size 13 初值 −1，依排序位置 i 對 k>1 者存 rank；score 與 log 各一份。
6. 建 62 維 double 特徵向量於 PaletteFinder+136。
7. 複製若干 shared/classification 字串到 PaletteFinder 字串欄位（副作用，與選 k 非核心）。
8. 呼叫 `classifyPaletteMode(featureVector, outputString)`。

### 62 維特徵映射（確定，行 51427–52117 逐項核對）

特徵索引 =(offset−136)/8。
- 0：distinct exact RGBA 顏色數
- 1：像素數 N
- 2–5：懲罰分數排序前四的 k
- 6–9：log cost 排序前四的 k
- 10–13：log cost 排序前四的值
- 14–24：k=2..12 的懲罰分數 rank
- 25–35：k=2..12 的 log cost rank
- 36：peak 數
- 37：peak 權重最小值（對 +744 陣列逐一 fmin，行 51650–51663；陣列空時印 "Array<T,K>::min: Error…" 後仍解參考首元素，屬 UB，**查不到**安全 fallback）
- 38–48：k=2..12 正規化 log cost
- 49：k=2..12 log cost 最小值
- 50：k=2..12 log cost 最大值
- 51–61：k=2..12 各 palette 的每色累積 cluster 權重最小值

每色累積權重存 Palette+16 double 陣列；最終 `assignK` 以 memset 清零（反組譯 `0x36c98a1b7`–`0x36c98a1d2` 確認即使 size 不變也清）；每像素指派到某色時 AA 模式加 `EdgeImage::getEdgeIntensity(pixel)`、否則加 1.0。故特徵 51＝k=2 最小 cluster count/weight，餘類推。

### 決策樹與模式映射（確定；訓練理由查不到）

`classifyPaletteMode`（`0x36c95da40`，行 12121–12278）是對選定特徵的硬編碼決策樹，輸出 `"2"`–`"9"` 或 `"13"`，**不直接輸出** `"10"`/`"11"`/`"12"`。用到的特徵：f50（max log）、f51（k=2 最小 cluster 權重）、f37（最小 peak 權重）、f36（peak 數）、f39/f40/f41/f42/f44（k=3/4/5/6/8 正規化 log）、f10/f12/f13（log 排序第 1/3/4 值）、f3（分數排序第 2 的 k）、f15/f16（k=3/4 分數 rank）、f0（distinct 顏色數）。
樹結構（常數照錄，`→` 為輸出模式）：

```
f50 < 2.69034:
  f50 < 1.73555:
    f51 >= 217.677 → "2"
    否則 f37 >= 35.25 → "2"，否則 → "3"
  否則:
    f51 >= 995.704 或 f36 < 2.5 → "2"
    否則 f39 >= 0.351533:
        f13 < 0.938407: f50 < 2.52056 → "13"，否則 → "4"
        否則 → "13"
      否則 → "3"
否則 (f50 >= 2.69034):
  f40 < 0.288933:
    f39 < 0.333629 → "3"
    否則 f15 < 6.5:
        f12 < 2.2514:
            f36 >= 3.5: f39 >= 0.413465 → "4"，否則 → "3"
            否則 → "3"
        否則 → "13"
      否則 → "4"
  否則:
    f13 >= 2.04511:
        f36 >= 7.5 → "13"
        否則 f50 < 3.56775: f51 >= 3296.27 → "2"，否則 → "13"
        否則 f41 >= 0.160751 → "13"，否則 → "5"
    否則:
        f15 >= 7.5:
            f36 >= 5.5:
                f3 >= 8.5: f44 >= 0.129347 → "9"，否則 → "8"
                否則 f16 < 6.5 → "13"；否則 f42 >= 0.313304 → "7"，否則 → "6"
            否則 f41 >= 0.136787 → "4"，否則 → "5"
        否則:
            f51 >= 2004.84: f0 >= 986 → "3"，否則 → "2"
            否則 f36 < 6.5 → "13"
            否則 f10 >= 1.24186 → "13"，否則 → "8"
```

模式映射（初始化行 59658–59882）：mode type `"2"`→0、`"3"`–`"12"`→1、`"13"`→2；num colors `"2"`–`"12"` 對應自身、`"13"`→12。
`findOptimalNumColors` 後 `findPalettes` 解析模式字串；mode type ≤1 時把 k=2..12 的 `palettes[k].score80` 覆寫為選中 k 者 0.0f、其餘 1.0f（標記選中 palette 供下游取最小分數）；type=2（`"13"`）時保留原懲罰分數、num colors 仍記 12，下游可能改以分數選擇——下游確切語意未完整追蹤，**推定**。
決策樹閾值的訓練資料／理由在 DLL 內無證據，**查不到**。

**項目 4 結論**：候選 k=2..12（確定）；`cost_per_color` 只經懲罰分數及其 rank/top 特徵進入選擇（確定）；最終模式由 62 特徵硬編碼決策樹決定、非 argmin（確定）；`"13"` 為 type-2 特殊結果、對應 12 色但保留分數（確定，至下游語意為推定）。

---

## 項目 6：SubPixel ref 索引語意

### 相關函式

| 函式 | 偽 C 行 | VA |
|---|---|---|
| `SubPixelSegmentation::getColorFRef` | 66382–66421 | `0x36c99eb20` |
| `SubPixelSegmentation::resetPaletteIndices` | 66432–66460 | `0x36c99ebf0` |
| `SubPixelSegmentation::computeInteriorCost` | 66463–66560 | `0x36c99ec40` |
| `SubPixelSegmentation::computeSegmentCost` | 66571–66606 | `0x36c99ee70` |
| `SubPixelSegmentation::computeSegmentCostColorF` | 66611–66697 | `0x36c99eec0` |
| `SubPixelSegmenter::snapColorsToPaletteLoop` | 78567–78756 | — |
| `SubPixelSegmenter::computeMergeMetric` | 78842–78875 | `0x36c9abe50` |
| `SubPixelSegmenter::mergeLoop` | 78878–79271 | `0x36c9abee0` |
| `SubPixelSegmenter::considerMerge` | 79289–79312 | `0x36c9ac490` |
| `SubPixelSegmenter::clusterColors` | 79327–79661 | `0x36c9ac520` |
| `SuperPixelSegmentation::computeSuperPixelSegmentInteriorCost` | 68321–68349 | `0x36c9a09f0` |

### 物件與 segment 欄位（確定）

`SubPixelSegmentation` 建構：`+8` palette 指標（CoreEngine+152）、`+16` PixelMap（CoreEngine+248）、`+24` image（CoreEngine+8）、`+32` CoreEngine+24、`+40` shared（CoreEngine+896）、`+88` CoreEngine+296、`+112` WeightsFinder（CoreEngine+3920）；`+96` 起打包 float 約 0.1／0.01／1.0（self-weight epsilon 與 penalty，沿用 blackbox 分析）；`+128` 陣列指標、`+136` size。
Segment 欄位：`+28` palette index（int，−1＝無）、`+96` 像素數 n、`+116` 顏色和 S[4] float、`+132` 平方和 Q[4] float、`+148` flags byte 區、`+152` segment 自身 Color4 float `colorF`。
`resetPaletteIndices` 迭代 segment id 0..PixelMap max id（PixelMap+44）含端點，逐一設 +28=−1。

### getColorFRef 語意（確定）

`getColorFRef(segmentId)`：經 vtable+16 取 segment，讀 +28 palette index；`>=0` 回傳 `palette.colors[paletteIndex]` 指標（palette 為 SubPixelSegmentation+8，邊界檢查 palette+8 顏色數）；`<0` 回傳 segment 自身 `colorF`（+152）指標。即 segment 的參考色：已 snap 到 palette 時用 palette 色，否則用自身儲存浮點色。

### computeInteriorCost 真實 ABI 與公式（確定，反組譯坐實）

偽 C 參數移位嚴重，以反組譯 `0x36c99ec40` 為準：rcx=this、edx=segId（ebp 保存，首次 vtable+16 取統計 segment）、r8d=refSegId（edi）；`refSegId < 0` 時 `cmovs edi, ebp`，即 ref 落回 seg 自身。統計取 seg 的 n(+0x60)、S(+0x74)、Q(+0x84)；n≤0 回 0。參考色取 ref segment：palette index(+0x1c)≥0 時走 `0x36c99edb0` 分支取 `palette.colors[idx]`（idx×16＋palette+0 陣列，邊界檢查 palette+8），否則取 ref segment+0x98（+152）colorF。
公式：mean=S/n（float 和轉 double 後除）；逐通道內部 SSE `max(0, Qc − n·mean_c²)`；總成本

```
interiorCost(seg, ref) = Σc max(0, Qc − n·mean_c²) + n·||refColor − mean||²
```

等效 seg 像素對 refColor 的總 SSE（內部變異項逐通道 clamp ≥0）。

**核心結論（確定）**：`ref` 是 **segment id**，不是 palette 索引。索引對應鏈：refSegId → ref segment → 其 +28 palette index ≥0 則 palette 色、否則其 +152 colorF。`ref = −1`（或任何負值）為 sentinel，表示以 seg 自身為 ref segment。

### 呼叫端驗證（確定）

- `computeMergeMetric`（反組譯 `0x36c9abe50`）：rcx=SubPixelSegmenter this、edx=鄰居 segment id、r8d=自身 segment id。先 vtable+24 `computeSegmentCost(own, ref=−1)`，再 `computeInteriorCost(own, ref=neighbor)`；metric = interior − segmentCost；metric ≤ lambda_f（this+28 float）時加 boundary cost（vtable+32，stack 參數帶鄰居 id）。`mergeLoop` 中自身 id 為迴圈 segment、鄰居 id 為邊界像素經 `PixelMap::idOf` 得的 segment，呼叫方向與此一致；`considerMerge`（反組譯 `0x36c9ac490`）metric < lambda_f 時 `mergeSegments(neighbor, own)` 方向（edx/r8d 原樣傳遞）並回 1。
- `computeSegmentCost(seg)`：interior(seg, ref=−1 自身)＋boundary（vtable+32）。
- `clusterColors`（行 79581–79646）：小 segment（n≤2）逐一以大 segment id v42 為 ref 算 interiorCost，選最佳者後把大 segment 的 colorF 與 palette index 一併複製到小 segment——再次坐實 ref=segment id 且有效色由 palette index/colorF 共同決定。
- SuperPixel 路徑（行 68342–68345、68537–68540）：暫時把 segment+28 設為 superpixel 的 palette index（或傳入覆寫值），以 ref=−1 呼叫 interiorCost，再還原 +28。證明 palette index 是 segment 欄位、且 ref=−1 自身參考時有效色可由暫設 palette index 覆寫。
- 其餘呼叫點（行 67895 SuperPixels::computeSegmentCost、81397、85914 computeSwapMetric）型態一致：seg id＋ref segment id 或 −1。

### snap 與 palette index 生命週期（確定）

`snapColorsToPaletteLoop`：跳過 palette index 已 ≥0 或 n < 門檻（`snapColorsToPalette` 傳 0）的 segment；對其餘 segment 在 palette（SubPixelSegmenter+80）中找與 colorF 四通道平方距離最小的顏色（同距取先出現者，嚴格小於才更新），同時寫入 +28=該 palette index 且 colorF=該 palette 色。故 snap 後兩者一致，`getColorFRef` 的 palette 分支主要在 palette 之後被更換時才與 colorF 分歧。`resetPaletteIndices` 的觀察呼叫點在 rebuild 路徑（行 82690，`rebuildSubPixelSegments` 之前）。

### 附帶發現：computeSegmentCostColorF 條件還原（確定）

`computeSegmentCostColorF(seg, candidateColor, threshold)`（反組譯 `0x36c99eec0`）：保存 seg colorF、寫入 candidate、以 ref=−1 算 interior；僅當 interior < threshold（xmm8）時才加 boundary cost 並還原原 colorF；interior ≥ threshold 時 `jae` 跳過還原，candidate colorF **留在 segment 上**。且若 seg palette index ≥0，interior 的參考色走 palette 分支、candidate colorF 對成本無效，但仍被寫入（且可能留存）。此函式在偽 C 內無直接呼叫點，僅 vtable 分派；呼叫端是否保證 palette index=−1 **查不到**（靜態呼叫圖不完整）。

**項目 6 結論**：ref 語意完全坐實（確定）——segment id、負值＝自身、有效色經 ref segment 的 palette index／colorF 解析；merge metric 方向與 lambda_f 門檻比較確定。未解僅 ColorF 路徑呼叫端前置條件（查不到，原因如上）。

---

## 未解／推定彙總

- 推定：overSegmentation diagonal flag 呼叫端對應（項目 3）；mode `"13"` 下游選擇語意（項目 4）。
- 查不到：決策樹閾值訓練理由（DLL 內無證據）；peak 陣列空時 f37 的安全行為（疑似 UB）；`computeSegmentCostColorF` 呼叫端前置條件（vtable 分派、呼叫圖不完整）；正規化 log 在 max=min 時 NaN 的實際後果（未實測）。
- 本報告為靜態證據萃取，未做 Windows 實機／執行期驗證。
