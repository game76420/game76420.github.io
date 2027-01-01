# 第二輪核心行為審計 A 域：engine.cpp 行 24–940

日期：2027-01-01。只審計、不改檔。不重複上一輪 `audit-core-params.md` 的參數／常數值比對，
專比函式行為：分支條件、迴圈界限、索引方向、`<` vs `<=`、初始化、回傳、副作用順序、
tie-breaking、空集合、邊界像素、累加重置、break/continue、排序穩定性。

證據來源：`~/workspace/user/files/engine_project.dll.c` 對應函式定義（下稱偽 C，行號指該檔）、
`analysis/blackbox-evidence.md`（下稱 BB）、`analysis/residual-seg-palette.md`（下稱 RS）、
少數處以 DLL 反組譯核對偽 C 遺漏的 memset／鄰居表常數。只述規格，不複製反編譯程式碼。

判定分類：

- **一致**：行為與證據相同（純 float/double 精度差、公式與順序相同者註記「精度」，
  不計錯誤；可能造成離散決策差異者才計錯誤）。
- **錯誤-可修**：絕對證據可修，給精確修正規格。
- **錯誤-不改**：行為與原版不同，但證據不足（推定）、屬產品保護，或需 segment 身分等
  現架構沒有的狀態，標明不改理由。
- **查不到**：靜態證據不足以判定。

## 統計

| 域 | 項 | 一致 | 錯誤-可修 | 錯誤-不改 | 查不到 |
|---|---:|---:|---:|---:|---:|
| A 色彩／EdgeImage（行 24–92） | 14 | 13 | 0 | 1 | 0 |
| B WeightsFinder（行 93–179） | 20 | 16 | 0 | 1 | 3 |
| C median（行 181–199） | 8 | 0 | 0 | 0 | 8 |
| D PaletteFinder（行 201–462） | 44 | 32 | 7 | 3 | 2 |
| E Ward／QuadTree／PixelSegmenter（行 464–810） | 35 | 21 | 9 | 4 | 1 |
| F SubPixel（行 812–940） | 24 | 7 | 9 | 6 | 2 |
| **合計** | **145** | **89** | **25** | **15** | **16** |

錯誤清單摘要見文末。

---

## A 色彩／EdgeImage（engine.cpp 行 24–92）

| # | 我們行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 1 | sRGB 線性化 `v<=0.04045` 走線性段（29） | 偽 C 無 Lab 對應函式；此為初始標籤產品路徑 | 一致（無對應，不宣稱對齊） |
| 2 | Lab `f(t)`：`t>0.008856` 用 cbrt，否則線性段（35） | 同上 | 一致（無對應） |
| 3 | `labDist2` 三分量差平方和、通道序 L,a,b（40–43） | 同上 | 一致（無對應） |
| 4 | `pixelCostNorm` 四通道差平方和、i=0..3 累加（45–49） | `PaletteFinder::computePixelCost` 偽 C 48612；BB Part2 §1.2 | 一致 |
| 5 | `colorNorm` 通道序 r,g,b,a 除 255（50–52） | 全域 byte×1/255、RGBA 序（BB Part1 §3.3） | 一致 |
| 6 | `weightAt`：`max(0.0032, 1-42*byte/255)`（60–63） | `EdgeImage::getEdgeWeight` 偽 C 20298/22542；BB Part1 §3.1 | 一致 |
| 7 | `weightAt` 不做邊界檢查，呼叫端保證界內（62） | 原版 indexOf 有邊界 assert；界內行為相同 | 一致 |
| 8 | update 掃描 y 外層、x 內層、0 起訖全圖（78） | `EdgeImage::update` 偽 C 27484，y 外 x 內 | 一致 |
| 9 | 鄰居序上、下、左、右（76–83） | update 偽 C 27647–27753 同序 | 一致 |
| 10 | 鏡射邊界：上邊取下一列、下邊取上一列、左右同理（69–74） | update：座標 0→1、max→max-1（偽 C 27647、27683、27753） | 一致（W,H>=2） |
| 11 | W=1 或 H=1 時 clamp 回自身像素、byte=0（72–73） | 原版鏡射座標出界觸發 Array2 assert 中止 | 錯誤-不改：產品保護，不複製中止行為 |
| 12 | S 以 double 逐鄰居逐通道累加（80–84） | 原版 float、每鄰居 ((c0+c1)+c2)+c3 後加總 | 一致（精度） |
| 13 | `trunc(sqrt(S)*255/sqrt(12))` 後 clamp 0..255（85–86） | update 偽 C 27774 起：v<0→0、v>255→255、否則 trunc | 一致 |
| 14 | bytes 先 assign 全 0 再逐像素覆寫（66–67） | `setSize` 偽 C 20245 尺寸變才重配；update 全覆寫 | 一致 |

## B WeightsFinder（行 93–179）

| # | 我們行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 15 | n=0：w 空、pred=target（102–106） | `computePixelF` 偽 C 95439 中心 id 恆第一位，n>=1；n=0 無定義 | 查不到（不可達） |
| 16 | n=1：w[0]=1、pred=該色（103–104） | n<=1 回 ids[0] 色、可選輸出寫 1.0、w 陣列不寫（BB Part2 §1.2）；呼叫端等效 | 一致（副作用差異不外露） |
| 17 | n=2 且 d2<=0：w=(0.5,0.5)、pred=c0（115） | d2=0 同（BB Part2 §1.4）；d2 不可能為負 | 一致 |
| 18 | n=2：先正則收縮 t 再 clamp [0,1]（117–119） | 同序（BB Part2 §1.4） | 一致 |
| 19 | n=2 含 alpha 四維、w=(1-t,t)（110–121） | 同（BB Part2 §1.4） | 一致 |
| 20 | n>=3 只用 RGB、pred alpha=target alpha（131、175） | setupQP n×3、F alpha 沿用目標（BB Part2 §1.2–1.3） | 一致 |
| 21 | A=C·C^T+0.01I，i,j 雙迴圈、對角加（126–134） | setupQP 偽 C 94517（BB Part2 §1.3） | 一致 |
| 22 | b=C·p 逐 i 累加 RGB（135） | solveQP 偽 C 94724（BB Part2 §1.3） | 一致 |
| 23 | 主動集初始空、等式首列 sum=1（138、146–152） | E 首列全 1（BB Part2 §1.5） | 一致 |
| 24 | KKT 高斯消去部分樞軸（樞軸 tie 取先出現，嚴格 >）（156–166） | 原版 Cholesky 前代/回代；解相同 | 一致（精度） |
| 25 | 樞軸近零 continue、w 該分量 0（160、167） | 原版 Cholesky 失敗 assert；A 正定、主動集獨立時不可達 | 查不到（不可達） |
| 26 | 最負搜尋：`w[i]<worstW` 嚴格、worstW 初值 -0.0001、tie 取先出現（168–172） | solveQP 偽 C 95265 起：min 初值 0、嚴格 < 更新、min<-0.0001 才加入；等號皆不加入 | 一致 |
| 27 | 已在主動集者跳過搜尋（170） | active flag byte 跳過（偽 C 95270） | 一致 |
| 28 | 每輪只加最負一個、永不移除（173） | 同（BB Part2 §1.5） | 一致 |
| 29 | round<n 上限（141） | 主動約束上限 n-1、加入前 assert（偽 C 95316 附近）；第 n-1 個加入後唯一自由變數 w=1 不再觸發 | 一致 |
| 30 | 無 worst 即 break 終止（173） | 同 | 一致 |
| 31 | 終止不 clamp、不重正規化，微小負 w 照用（174–176） | 同（BB Part2 §1.5） | 一致 |
| 32 | pred RGB=Σ w_i c_i，i 升序累加（175） | dgemv C^T w（BB Part2 §1.5） | 一致（精度） |
| 33 | 每像素乾淨 E（active 向量新建）（138） | E 矩陣疑似不清零殘留（BB Part2 §1.6，推定） | 錯誤-不改：證據為推定，明示不照抄疑似 bug |
| 34 | 無 getHeaviestSegmentId 對應、呼叫端用 w[0] | 該函式 count 欄位疑似 bug 永遠回 ids[0]（BB Part2 §2） | 查不到（本域無對應呼叫） |

## C median（行 181–199）

原版 `Preprocessor` 偽 C 63749 起只有 downsample/blur（5x5 高斯，setBlurredPixels 63961）等函式，
`filter_type`/`reduce_noise_order` 消費者未坐實（audit-core-params 已列未還原）。
以下全項查不到，不擬合。

| # | 我們行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 35 | 掃描 y 外 x 內、輸出另存 out 不就地改（184–185） | 查不到 | 查不到 |
| 36 | 3x3 鄰域 dy,dx=-1..1（188） | 查不到 | 查不到 |
| 37 | 邊界 clamp 複製邊緣（非鏡射）（189–190） | 查不到 | 查不到 |
| 38 | 逐通道獨立中值（193–196） | 查不到 | 查不到 |
| 39 | nth_element 取 index 4/9（195） | 查不到 | 查不到 |
| 40 | alpha 通道一併中值（191、193） | 查不到 | 查不到 |
| 41 | 每像素 n 恆 9（邊界重複取樣）（187–191） | 查不到 | 查不到 |
| 42 | 空圖（W 或 H=0）迴圈不跑、回傳副本（185） | 查不到 | 查不到 |

## D PaletteFinder（行 201–462）

| # | 我們行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 43 | histogram 掃描 y/x、AA 用 edge weight 否則 1.0（213–217） | `doHistogram` 偽 C 52845（RS 項目4） | 一致 |
| 44 | bin=byte>>4、四維含 alpha（216） | `addColor` 偽 C 50459（RS 項目4） | 一致 |
| 45 | bins static、每次 memset 清零（211–212） | histogram 每 clear 週期算一次；值相同（執行緒不安全不計） | 一致 |
| 46 | 恆 16 bins，無 8-bin 路徑（210） | `use_16_hist_bins=0` 時 8 bins、shift 5（RS 項目4）；preset 恆 1 | 錯誤-可修：加 bins 參數，0 時 8 bins/shift5/中心+16；preset 不觸發 |
| 47 | peak 掃描 a,b,g,r 外到內（通道 3,2,1,0）（220–221） | `findPeaks` 偽 C 52466 同序（RS 項目4） | 一致 |
| 48 | 候選權重 c<2.0 跳過（223） | 候選須 >=2.0（RS 項目4） | 一致 |
| 49 | 恆查 80 鄰居（3^4-1）（225–232） | `use_26_connected_peaks=0` 只查 Manhattan 距離 1 的面鄰居（RS 項目4）；preset 恆 1 | 錯誤-可修：加參數，0 時只查 8 面鄰居；preset 不觸發 |
| 50 | 鄰居權重嚴格 > c 才淘汰（231） | 同（RS 項目4） | 一致 |
| 51 | 等權 plateau 鄰居互不淘汰、多 peak 並存（231） | 同（RS 項目4） | 一致 |
| 52 | 出界鄰居跳過（230） | 只查界內鄰居（RS 項目4） | 一致 |
| 53 | peak 色 bin*16+centerOffset，PaletteFinder +8／分類 +0（234–236） | 同（RS 項目4、audit-core-params #10） | 一致 |
| 54 | sort 權重降冪（238） | list sort 同（RS 項目4） | 一致 |
| 55 | 同權顏色 r,g,b,a 字典序降冪、總序無 tie（239–243） | 通道 0→3 字典序降冪（RS 項目4） | 一致 |
| 56 | PRNG state=(state*2003)%9973、初值 1、全域不 reseeding（245–249） | `myPrngVm` 偽 C 86972（RS 項目4） | 一致 |
| 57 | initializeK 前 k 個 peaks 為中心（283–287） | `initializeK` 偽 C 48925（RS 項目4） | 一致 |
| 58 | peaks 不足隨機填：通道序 2→1→0、alpha=1（289–292） | 同（RS 項目4） | 一致 |
| 59 | exact-color 聚合 entries、unordered_map 迭代序累加（262–281、298–306） | 原版逐像素掃描累加；數學等效、累加序不同 | 一致（精度） |
| 60 | assignK tie：`d<bestD` 嚴格、先出現中心勝（300–303） | assignK 偽 C 49222：best<=cand 不更新 | 一致 |
| 61 | assign 每 entry 獨立、label 覆寫（304） | assignK 偽 C 49027 逐像素寫 label | 一致 |
| 62 | mean 累加器 sum/sw 每輪新建歸零（296–297） | computeMean/WeightedMean 開頭 memset +696/+712（反組譯 0x36c98aa57 起，偽 C 遺漏） | 一致 |
| 63 | mean 權重 AA=edge weight、非 AA=count（305–306） | computeWeightedMeanColors 49471 用 getEdgeWeight；computeMeanColors 計數 | 一致 |
| 64 | 空 cluster sw<=0 隨機化、通道序 2→1→0、alpha=1（312–321） | 權重<=0 隨機化（偽 C 49584、49952） | 一致 |
| 65 | maxMove 含隨機化中心的移動量、四通道取 max（318–328） | doKMeans 複製迴圈對新舊中心四通道 |abs| 取 max（偽 C 50155 起） | 一致 |
| 66 | maxMove<0.01 收斂 break（330） | 門檻 float 0.0099999998（偽 C 50174） | 一致（精度） |
| 67 | 10 輪 assign+mean 後一律以最終中心重指派（295–345） | doKMeans 偽 C 50119 起：assignK(final=收斂或 iter==9)；收斂後多跑一次 final assign 才 break；耗盡 10 輪時 label/clusterWeights 停在 iter9 中心（第 10 次 mean 之前），不再重指派 | 錯誤-可修：照 doKMeans 順序——每輪先 assign（final 旗標=上輪收斂或 iter==9，final 時累積 clusterWeights），收斂 break，否則 mean 更新；耗盡不重指派 |
| 68 | clusterWeights 最終指派累積 AA intensity／非 AA 1.0（332–345） | 累積公式同（RS 項目4），但時機同 #67：耗盡時為 iter9 指派 | 錯誤-可修：隨 #67，final assign 時才累積且先清零 |
| 69 | 空 cluster 中心保留隨機色進 palette（312–321、354–357） | doKMeans 結尾：最後一次 mean 權重==0.0 的中心四通道歸零（偽 C 50239 起） | 錯誤-可修：保留最後一輪 sw，迴圈後 sw[i]==0 者 ctr[i]=0（在 cost 與量化之前） |
| 70 | cost 用重指派 label＋未歸零中心（347–349） | computeCost 在 doKMeans 後：label 為 final assign（收斂）或 iter9 assign（耗盡），中心為 mean 後且可能已歸零 | 錯誤-可修：隨 #67/#69，cost 的 label 與中心分屬上述時點 |
| 71 | cost 一律 palette[label] 色（348） | AA 且 boundary mask>0 時預測色來自 WeightsFinder::computePixelF（RS 項目4） | 錯誤-可修：還原 boundary mask，AA boundary 像素 cost 改用 WeightsFinder 預測色 |
| 72 | T=Σ count*cost、double 累加（347–349） | computeCost 全像素 float 總和（偽 C 48834） | 一致（精度） |
| 73 | logCost=log10(T+1)、penalty=(k-2)*costPerColor、score 和（351–353） | 同（RS 項目4） | 一致 |
| 74 | 量化在 cost 後、floor(v*255+0.5) clamp（354–356） | byte=(int)(center*255+0.5f) trunc 無 clamp（偽 C 53045 起）；中心在 [0,1] 可達範圍等效 | 一致 |
| 75 | k=2..12 逐一、peaks 只算一次（403–406） | findPalettes 偽 C 53094 同（RS 項目4） | 一致 |
| 76 | f0=distinct exact RGBA 數、f1=像素數（408–415） | 同（RS 項目4） | 一致 |
| 77 | pair 陣列 13、dummy (1e6,-1) 兩格（418–421） | 同（RS 項目4） | 一致 |
| 78 | rank sort 值升冪、同值 k 升冪（422–426） | compareAscending 同（RS 項目4） | 一致 |
| 79 | NaN 時 comparator 只比 k、std::sort（423） | 原版 qsort＋同 comparator；NaN 使序非傳遞，結果依排序實作 | 查不到 |
| 80 | f2–f35 top/rank 映射（429–435） | 62 特徵映射（RS 項目4）逐項同 | 一致 |
| 81 | f36=peak 數、f37=最小 peak 權重、空 peaks 時 0（436–437） | f37 對空陣列解參考 UB（RS 項目4） | 錯誤-不改：產品保護，不複製 UB |
| 82 | f38–f48 正規化、mx==mn 時 NaN 照抄（438–441） | 同公式（RS 項目4） | 一致 |
| 83 | f49=mn、f50=mx、f51–f61 各 k 最小 clusterWeights（442–447） | 同（RS 項目4） | 一致 |
| 84 | classifyPaletteMode 全分支比較方向（359–399） | 決策樹（RS 項目4）逐節點同：< 與 >= 方向、輸出 2..9/13 | 一致 |
| 85 | mode 13 取 score argmin（嚴格 <、tie 小 k）（449–453） | "13" 下游保留 score、num colors 12，下游語意推定（RS 項目4） | 錯誤-不改：證據不足，產品決策已標明 |
| 86 | findPalette k<1 夾到 1、每次重算 peaks（455–459） | 原版 k=0 assignK assert；histogram 有 done flag 重用（值相同） | 錯誤-不改：k<1 產品保護 |

## E Ward／QuadTree／PixelSegmenter（行 464–810）

| # | 我們行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 87 | Ward metric 公式四通道（476–486） | computeMergeMetric 偽 C 62319（BB Part3 §1.2） | 一致 |
| 88 | 任一段 n=0 回傳 0（477） | 原版除以 n；呼叫端段皆非空 | 查不到（不可達） |
| 89 | 無 size penalty 項（476–486） | weight>0 時減 weight*(1/nA^p+1/nB^p-1/(nA+nB)^p)（BB Part3 §1.2）；preset weight=0 | 錯誤-可修：加參數項；preset 不觸發 |
| 90 | 16x16 block 掃描 y 外 x 內步距 16、nextId 初值 W*H（493、530–531） | preSegmentation 偽 C 62204（RS 項目3） | 一致 |
| 91 | 子象限遞迴序 TL,TR,BL,BR（512–513） | 同（RS 項目3） | 一致 |
| 92 | variance=(ΣQ-(ΣS^2)/n)/n、n 只算界內、n=0 時 var=0（505–519） | 同（RS 項目3） | 一致 |
| 93 | lambdaPre>=var 不切、等號不切（520） | 同（RS 項目3） | 一致 |
| 94 | 均勻時僅 root 整塊 setId、非 root 由父層寫（520） | 同（RS 項目3） | 一致 |
| 95 | 不均勻時對均勻子象限依 TL,TR,BL,BR setId（521–526） | 同（RS 項目3） | 一致 |
| 96 | setId 只寫界內、無條件 ++nextId（出界 leaf 浪費 id）（498–503） | setId 偽 C 22861 同（RS 項目3） | 一致 |
| 97 | size=1 不直接 setId、由父層決定（506–511） | 同（RS 項目3） | 一致 |
| 98 | lambdaPre<0 時像素 seg=-1，renumber 把相連 -1 併成一段（532–552） | 原版 label 保留初始線性索引、各自成段；preset lambdaPre>0 | 錯誤-不改：preset 不觸發 |
| 99 | renumber 線性掃描、同 label 4-連通 flood、緊湊 id 依掃描序（532–552） | renumber 偽 C 70251 同（RS 項目3） | 一致 |
| 100 | 初始 label=Lab 最近 palette、alpha<16 排除（566–585） | 原版 PixelSegmenter 無 palette label；palette 指派在 SubPixel snap | 錯誤-不改：架構銜接，產品路徑 |
| 101 | palette 空回全 -1、size=1 跳過 merge 迴圈（558、587） | overSegmentation 不依 palette 執行 | 錯誤-不改：架構銜接 |
| 102 | 透明像素 seg=-1 排除統計／pair／swap（581、602–603） | 原版透明像素同為 segment 參與 merge/swap | 錯誤-不改：架構銜接 |
| 103 | 初始 segment=QuadTree leaf、統計逐像素累加（595–615） | preSegmentation+updateStatistics（RS 項目3） | 一致 |
| 104 | 相鄰 pair 先全圖掃描去重、批次 union-find 合併（663–700） | mergeAndSwapLoop mode0 偽 C 62713：逐像素右/下鄰接即時 considerMergeAndSwap，同 pair 每條邊界鄰接重複試、副作用即時可見 | 錯誤-可修：改逐鄰接即時處理（y/x 掃描、右後下），不去重、不批次 |
| 105 | 合併條件 metric<lambda 嚴格（691） | considerMergeAndSwap 偽 C 62531：lambda>metric（BB Part3 §1.2） | 一致 |
| 106 | 強制合併條件 lambda>=lambdaFinal（689） | 原版 lambda==lambda_final（float 等號，偽 C 62601） | 錯誤-可修：改 ==（lambda 以 float 計）；preset final>initial 時僅初始>final 的假設情境有差 |
| 107 | 強制條件任一段 n<minPixels（690） | 同（BB Part3 §1.2） | 一致 |
| 108 | 合併 survivor=min id（root=ra）（692–697） | mergeSegments 偽 C 62502：survivor=中心像素段、鄰居段 redirect 併入 | 錯誤-可修：隨 #104，survivor=中心段 |
| 109 | 合併統計相加、被併段 n=0（sum 保留不用）（694–696） | mergeSegments 相加後被併段統計歸零；保留值無消費者 | 一致（等效） |
| 110 | 先批次 merge、再全圖 swap 掃描（685–732） | 原版 merge/swap 在同一鄰接處理內交錯：不合併才試 swap、回傳碼 1/2/3 後更新中心 id 繼續 | 錯誤-可修：隨 #104 交錯執行 |
| 111 | swap：每邊界像素選 4 鄰居中 mean 距離最小段（705–724） | 原版只試該鄰接兩像素：先中心像素、後鄰居像素，至多換一顆（BB Part3 §1.3） | 錯誤-可修：隨 #104 只試兩像素、依序 |
| 112 | swap 嚴格更近才換、tie 不換（714、721） | 嚴格大於才換（BB Part3 §1.3） | 一致 |
| 113 | swap mean 含像素本身、無 lambda/邊界項（710–721） | 同（BB Part3 §1.3）；原版 255 尺度 float | 一致（精度） |
| 114 | stats[cur].n<=1 跳過 swap（707） | 原版無此 guard，但單像素段 mean=像素色、距離 0 不嚴格大於對方，等效不換 | 一致（等效） |
| 115 | swap 即時更新兩段 n/sum/q 與 seg（725–730） | swapPixel 偽 C 62402 即時更新（q 原版不維護、無消費者） | 一致 |
| 116 | lambda 初值 initial、每輪後 min(final, lambda*factor)（656–659、733） | initialize/stepLambda 偽 C 62257/62286 同序（float 運算） | 一致（精度） |
| 117 | 無 merge/swap 且 lambda（步進後）>=final 即 break（734） | overSegmentation 偽 C 62955 跑滿 max_iterations 無提早 break；lambda 剛步進到 final 的那輪無動作時，我們跳過後續 final 輪的強制合併 | 錯誤-可修：break 條件改用步進前 lambda>=final，或移除提早 break |
| 118 | 無週期 renumber/updateStatistics（660–735） | 每輪後 (iter+1)%num_iter_btwn_renum==0 時 updateStatistics（偽 C 63020 附近）；partition 不變、id 緊湊化 | 錯誤-可修：依週期 renumber 重算統計（低影響） |
| 119 | 無 diagonal mode1/extrusion、minPixels 全程生效（587–738） | diagonal flag 時 mode0 期間 min_num_pixels 暫設 0，之後 mode1＋performDiagonalExtrusions 再還原（RS 項目3）；logo preset 啟用 | 錯誤-可修：還原 diagonal 流程 |
| 120 | enforceMin：label 連通區、Ward 最小鄰居、優先大鄰居、最多 64 輪、門檻 minArea（740–809） | enforceMinNumPixels 偽 C 63094：min>0 時 mergeAndSwapLoop mode2 一遍——y/x 掃描右/下鄰接、任一段 n<min 即就地合併（survivor 中心段）、不選 Ward、不重複輪次；overSegmentation 尾端亦跑 mode2 | 錯誤-可修：改 mode2 一遍即時合併、門檻用 minPixels |
| 121 | snap：段 mean 最近 palette（嚴格 <、tie 先出現）、全段執行（619–637、737） | snapColorsToPaletteLoop 偽 C 78567：跳過已 snap 或 n<門檻段、以 colorF（非 mean）找最近 palette、寫 index+colorF | 錯誤-不改：需 segment colorF/snap 狀態，現架構無 |

## F SubPixel（行 812–940）

| # | 我們行為（行號） | 原版證據 | 判定 |
|---|---|---|---|
| 122 | component=同 palette label 連通區（830–856） | 原版 segment 身分獨立於 palette label，同 label 相鄰段仍分開評估 | 錯誤-不改：架構銜接 |
| 123 | interior 統計含 comp 全部像素（838–844） | rebuildSubPixelSegments 偽 C 73346：n/S/Q 只累加 interior 像素（8 鄰居皆同段者）；boundary 像素不入統計 | 錯誤-可修：統計只算 8 鄰居同 label 的像素（圖外鄰居不算異段） |
| 124 | interiorCost：n<=0 回 0、逐通道 max(0,Q-n*mean^2)+n*|ref-mean|^2（860–878） | computeInteriorCost 偽 C 66463 同（BB Part3 §2.1） | 一致 |
| 125 | Q 由 members 以 double 重算（869–874） | 原版 float S/Q 儲存（RS 項目6） | 一致（精度） |
| 126 | own ref=palette[label] 色（893–895） | ref=-1 自身段有效色：paletteIndex>=0 用 palette 色、否則 colorF（RS 項目6） | 錯誤-不改：需 colorF 狀態 |
| 127 | 鄰居 ref=palette[鄰居 label] 色（927–929） | ref=鄰居 segment id、經其 paletteIndex/colorF 解析（RS 項目6） | 錯誤-不改：需 segment 身分 |
| 128 | boundaryCost：own 像素中 4 鄰居異 label 者逐顆 computePixelCost（897–923） | boundary set=own boundary 像素 ∪ 8 鄰接的段外像素（rebuild 偽 C 73580 起插入兩者），computeBoundaryCost 偽 C 66834 對全 set 求和 | 錯誤-可修：boundary 判定改 8 鄰居異 label，set 含段外鄰接像素，各以其自身 label 為中心算 pixelCost |
| 129 | boundaryCost 每輪重算、無快取（897–923） | 原版有 pixel cost 快取陣列、rebuild 時 updateAllPixelCosts；merge 後快取是否失效未坐實 | 查不到 |
| 130 | pixelCost=|pix-pred|^2+0.01*max(0,1-w)+1*max(0,0.1-w)（918–921） | computePixelCost 偽 C 66706：兩懲罰皆 >0 才加，等號為 0，等效（BB Part3 §2.3） | 一致 |
| 131 | WeightsFinder 鄰居序 row-major 8 鄰居（904–915） | updateNeighbors 偽 C 94425 用 neighbors8 表序：右、下、左、上、左下、右上、左上、右下（表值反組譯核對） | 錯誤-可修：改表序（影響 QP 變數序與 active-set tie） |
| 132 | 中心 label 第一位、相異、上限 9、-1 跳過（905–915） | updateNeighbors 同（BB Part2 §1.1） | 一致 |
| 133 | 恆 8 鄰居 | use_connected_24 階段用 24 鄰居（updateNeighbors 旗標、execute 偽 C 80616） | 錯誤-可修：隨 #139 排程切換 24 |
| 134 | 鄰居 label 只查 4 鄰接（883–892） | mergeLoop 候選鄰居段來自 boundary set（8 鄰接），僅對角接觸段亦為候選 | 錯誤-可修：鄰居 label 改 8 鄰居收集 |
| 135 | metric=interior(ref)-(segCost)、<=lambda 時加回 boundary（930–932） | computeMergeMetric 偽 C 78842 同（RS 項目6） | 一致 |
| 136 | bestMetric 初值 lambda、嚴格 < 更新、tie 依 DFS 發現序（925–934） | mergeLoop 偽 C 78878：best 初值 lambda_f、嚴格更小更新、候選依 boundary set 像素索引升序首次出現 | 錯誤-可修：候選鄰居依最小 boundary 像素索引排序後評估 |
| 137 | 合併方向 own comp 改標鄰居 label（935–938） | considerMerge 偽 C 79289 mergeSegments(鄰居, own)，survivor 鄰居段 | 一致（label 層面） |
| 138 | 每輪全 comp 以 snapshot label 同時改標（880、940） | mergeLoop 段 id 升序逐段評估、合併即時生效、後續段見新統計 | 錯誤-可修：改逐 comp 即時合併（id 升序） |
| 139 | 固定 20 輪、無像素上限（819） | execute 偽 C 80616 排程：上限遞增 mergeLoop→rebuild→上限遞增→無上限→(24 連通階段)→beaches→diagonal→上限 4，每階段至無合併或 max_iterations | 錯誤-可修：還原 execute 排程與 own/鄰居像素上限 |
| 140 | 無合併即 break（941） | 各階段 mergeLoop 回傳合併數、0 即停（execute） | 一致 |
| 141 | lambda_f 硬編碼 0.1（816） | preset lambda_f=0.1（BB Part3 §2.6） | 一致 |
| 142 | 無 beaches/clusterColors/snap 階段（813–942） | execute 含 splitAndMergeBeaches、diagonal extrusions；snap/cluster 在呼叫端（偽 C 77599 起） | 錯誤-不改：架構未還原（audit-core-params 已列） |
| 143 | comp 掃描 y/x、members DFS 序（右左下上）（832–855） | 原版段 id 序來自 PixelSegmenter renumber；對應關係依架構 | 查不到 |
| 144 | label=-1 不成 comp、鄰居 -1 跳過（834、888） | 原版透明段同參與 | 錯誤-不改：架構銜接（同 #102） |
| 145 | label>=palette.size 時 palette[label] 越界（894、914、928） | 原版 palette index 有邊界檢查；snap 產生的 label 不可達 | 查不到（不可達） |

---

## 錯誤清單摘要

### 絕對證據可修（25 項）

PaletteFinder（7）：

- #46 8-bin 路徑、#49 face-neighbor peak 路徑（preset 不觸發）。
- #67/#68/#70 doKMeans 時機：final assign 只在收斂後或 iter9、耗盡不重指派，
  label/clusterWeights/cost 三者時點隨之。
- #69 空 cluster 中心歸零（最後 mean 權重==0）。
- #71 AA boundary cost 用 WeightsFinder 預測色。

PixelSegmenter（9）：

- #89 size penalty 項（preset 不觸發）。
- #104/#108/#110/#111 逐鄰接即時 considerMergeAndSwap（不去重批次、
  survivor 中心段、merge/swap 交錯、swap 只試兩像素）。
- #106 強制合併 lambda==final。
- #117 提早 break 跳過 final 輪強制合併。
- #118 週期 renumber、#119 diagonal mode1/extrusion＋min 暫設 0。
- #120 enforceMin 改 mode2 一遍即時合併。

SubPixel（9）：

- #123 interior 統計只算 interior 像素。
- #128 boundary set 含段外鄰接像素、8 鄰居判定。
- #131 WeightsFinder 鄰居表序、#133 24 鄰居階段、#134 對角候選鄰居。
- #136 tie 依 boundary 像素索引序、#138 逐段即時合併、#139 execute 排程與像素上限。

### 證據不足／產品保護／架構不改（15 項）

#11 單像素維度鏡射 clamp（原版 assert）、#33 WeightsFinder E 殘留（推定 bug）、
#81 f37 空 peaks 保護（原版 UB）、#85 mode13 argmin（推定）、#86 k<1 保護、
#98 lambdaPre<0（preset 不觸發）、#100/#101/#102/#144 初始 label／透明排除架構銜接、
#121 snap 用 mean 非 colorF、#122 同 label comp 合併身分、#126/#127 ref 色用 palette 非 colorF、
#142 beaches/cluster/snap 階段未還原。

### 查不到（16 項）

#15/#25/#34 WeightsFinder 不可達分支與 getHeaviest、#35–42 median 全項（消費者未坐實）、
#79 rank NaN 排序、#88 Ward 空段、#129 boundary cost 快取失效時機、
#143 comp 序對應、#145 label 越界不可達。
