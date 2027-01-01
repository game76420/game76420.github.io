# 第三輪核心代碼審計 A 段：engine.cpp 行 1–900（唯讀）

日期：2027-01-01。範圍：`src/engine.cpp` 行 1–900 全文逐函式，對照
`~/workspace/user/files/engine_project.dll.c` 對應函式定義（下稱偽 C，行號指該檔），
並驗證 `audit-core-params.md`、`audit2-partA.md` 已修項在現行代碼是否真的已修。
只述規格，不複製反編譯程式碼。未改任何 src 檔案。

判定：**一致**／**錯誤-絕對證據可修**（附偽 C 函式名+關鍵值/條件）／
**錯誤-證據不足**（含產品保護、架構銜接、精度差）／**查不到**／**推定**／**代碼bug**
（與原版無關的純 bug：越界、除零、空容器、溢位、UB、死碼、執行緒安全）。

## 統計（132 項）

| 域 | 項 | 一致 | 錯誤-可修 | 錯誤-證據不足 | 查不到 | 推定 | 代碼bug |
|---|---:|---:|---:|---:|---:|---:|---:|
| A 色彩/EdgeImage（26–91） | 14 | 12 | 0 | 1 | 0 | 0 | 1 |
| B WeightsFinder QP（95–180） | 16 | 13 | 0 | 1 | 2 | 0 | 0 |
| C medianFilter（182–200） | 8 | 0 | 0 | 0 | 8 | 0 | 0 |
| D histogramPeaks/PRNG（204–266） | 16 | 14 | 0 | 0 | 0 | 0 | 2 |
| E findPaletteK（268–367） | 20 | 15 | 1 | 1 | 1 | 0 | 2 |
| F classify/findPaletteAuto/findPalette（369–471） | 16 | 11 | 0 | 2 | 1 | 1 | 1 |
| G Ward/QuadTree（482–573） | 16 | 12 | 1 | 1 | 0 | 0 | 2 |
| H segmentPixels/subPixelMerge 頭（575–900） | 26 | 12 | 5 | 3 | 1 | 0 | 5 |
| **合計** | **132** | **89** | **7** | **9** | **13** | **1** | **13** |

## audit2-partA 已修項驗證（現行代碼實查）

- **已修且驗證屬實**：#46 8-bin 路徑（行 216–217 shift5、中心+16）、#49 face-neighbor
  （行 232–233 Manhattan==1）、#67/#68/#70 doKMeans 時機（行 310 final=收斂或 iter9、
  行 313 final 才清 clusterW、行 323 累積 inten、收斂 break 在 mean 前、耗盡不重指派）、
  #69 空 cluster 歸零（行 326 lastSw 為最後 mean 權重、行 352 `==0.0` 四通道歸零在
  cost/量化前）、#89 size penalty（行 500–504）、#106 強制合併 `lambda==lambdaFinalF`
  float 等號（行 711 附近）、#117 break 用步進前 lambda（行 787–791）、
  #118 週期 renumber（行 759 `(iter+1)%numIterBtwnRenum==0`）。
- **仍未修**：#71 AA boundary cost 用 WeightsFinder 預測色（行 356 仍 palette 色）、
  #104/#108/#110/#111 逐鄰接即時 considerMergeAndSwap（行 663 起仍批次 pair 去重+
  union-find+全圖 swap）、#119 diagonal mode1/extrusion+min 暫設 0（無此流程，
  `engine.h` 亦無 diag 旗標欄位）、#120 enforceMin mode2（行 800 起仍 Ward+minArea+64 輪）。
- **部分驗證**：#123 interior 統計、#131 neighbors8 表序——註解與表序在行 876–882
  屬實，但統計本體在行 900 之外，本段不判定。

---

## A 色彩／EdgeImage（行 26–91）

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 1 | toLab 線性化 `v<=0.04045`、`/12.92`、`((v+.055)/1.055)^2.4`（28–31） | 偽 C 無 Lab 對應；產品初始標籤路徑，公式為標準 sRGB | 一致（無對應） |
| 2 | XYZ 矩陣 4 位小數係數、X/0.95047、Z/1.08883、Y 不除（32–34） | 無對應；係數截斷與 D65 精確值差 <1e-4 | 一致（無對應） |
| 3 | Lab f(t)：`t>0.008856` cbrt 否則 `7.787t+16/116`；116/500/200（35–37） | 無對應；門檻與 (6/29)^3 差 4.5e-7，連續性誤差可忽略；輸入 uint8 故 t>=0，cbrt/pow 無負底 | 一致（無對應） |
| 4 | labDist2 三分量平方和（39–43） | 無對應；double 無溢位 | 一致（無對應） |
| 5 | pixelCostNorm 四通道差平方和 i=0..3（45–49） | `PaletteFinder::computePixelCost` 偽 C 48805–48809：float 四通道差平方和（通道序 (0+1)+2)+3）；值域 0..4 | 一致（精度 double） |
| 6 | colorNorm r,g,b,a 各 /255（50–52） | 全域 byte×0.0039215689（float 1/255）；我們 double /255.0 | 一致（精度） |
| 7 | weightAt `max(0.0032, 1-42*byte/255)`（60–63） | `EdgeImage::getEdgeWeight` 偽 C 20331–20333：fmax(floor 欄位, 1-byte/255*scale 欄位)；0.0032/42 為 preset 值硬編碼 | 一致 |
| 8 | weightAt 無邊界檢查、bytes 與 width/height 不一致即越界（62） | 原版 indexOf 有邊界 assert（偽 C 20317）；預設建構 EdgeImage 被傳入 antiAliased 路徑即 OOB 讀 | 代碼bug（低，呼叫端現皆正確建構） |
| 9 | computeEdgeImage 掃描 y 外 x 內全圖、bytes 先 assign 0（65–78） | `EdgeImage::update` 偽 C 27607–27617 同序；尺寸變才重配、全覆寫 | 一致 |
| 10 | 鄰居序上、下、左、右（75–83） | update 偽 C 27647 上、27683 下、左（27706 起）、27753 右，同序 | 一致 |
| 11 | 鏡射邊界：邊座標取內側鄰居（69–74） | update：上 y+(y!=0?-1:1)、下 y+2*(H-1>y)-1、左右同理；W,H>=2 等效 | 一致 |
| 12 | W=1 或 H=1 時 clamp 回自身、byte=0（72–73） | 原版鏡射座標出界觸發 Array2 assert 中止 | 錯誤-證據不足（產品保護，不複製中止） |
| 13 | S 逐鄰居逐通道 double 累加（79–85） | 原版 float、每鄰居通道和後依上→下→左→右加總；trunc 邊界值可能差 1 byte | 一致（精度） |
| 14 | `trunc(sqrt(S)*255/3.464101615137754)` clamp 0..255（86–88） | update 偽 C 27775–27786：sqrt、*255/√12、>=0 且 <=255 才 trunc、>255 給 255、<0 給 0；S>=0 故等效；負 W/H 時 assign size_t 巨大值拋 bad_alloc（畸形輸入） | 一致 |

## B WeightsFinder QP（行 95–180）

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 15 | n=0：w 空、pred=target（102–106） | `WeightsFinder::computePixelF` 偽 C 95439 中心恆第一位 n>=1；n=0 無定義，我們不崩潰 | 查不到（不可達） |
| 16 | n=1：w[0]=1、pred=該色（103–104） | computePixelF 偽 C 95548–95560：n<=1 回 ids[0] 色、可選輸出寫 1.0 | 一致 |
| 17 | n=2 d2<=0：w=(.5,.5)、pred=c0（115） | computePixelF 偽 C 95643–95649：d2<=0 時權重各 0.5、pred=c0；d2=0 蕴含 c0=c1 故 pred 自洽 | 一致 |
| 18 | n=2 tRaw=num/d2 四通道含 alpha（110–117） | 偽 C 95638–95658 float 四通道差/點積；我們 double | 一致（精度） |
| 19 | n=2 收縮 `t=tRaw+(1-2tRaw)*0.01/(d2+0.02)` 後 clamp[0,1]（118–120） | 偽 C 95659–95677：同式（乘除結合序略異）、t<0→0、t<=1 保留、>1→1；w=(1-t,t) | 一致 |
| 20 | n>=3 只用 RGB、pred alpha=target alpha（131、176） | `setupQP` 偽 C 94517 n×3；computePixelF 偽 C 95602–95608 pred alpha 沿用目標 | 一致 |
| 21 | A=C·C^T+0.01I 對角加（126–135） | setupQP 偽 C 94622 對角 +0.01 | 一致 |
| 22 | b=C·p RGB 逐 i 累加（135） | `solveQP` 偽 C 94724 起 dgemv | 一致（精度） |
| 23 | 主動集初始空、等式首列 sum=1（138–152） | solveQP E 首列全 1 | 一致 |
| 24 | KKT 高斯-約旦部分樞軸、樞軸 tie 嚴格 > 取先出現（156–166） | 原版 Cholesky（偽 C 94647/95049 失敗 assert）；A 正定+E 列獨立（active<=n-1）時 KKT 非奇異，解相同 | 一致（精度） |
| 25 | 樞軸 <1e-18 continue、w 分量給 0（160、167） | 有限輸入下不可達（見 #24）；NaN 輸入時 fabs(NaN)<1e-18 為 false、NaN 傳播不崩潰；奇異時對角抽取不正確但不可達 | 查不到（不可達） |
| 26 | 最負搜尋 `w[i]<worstW`、初值 -0.0001、tie 先出現（168–172） | solveQP 偽 C 95309–95310：min 初值 0 嚴格 < 更新、<-0.0001 才加入；等號皆不加入，等效 | 一致 |
| 27 | 已在主動集跳過、每輪只加最負一個、永不移除（170–173） | solveQP active flag 跳過、同規則 | 一致 |
| 28 | round<n 上限（141） | 主動約束上限 n-1；第 n-1 個加入後唯一自由變數 w=1 不再觸發；迴圈必終止 | 一致 |
| 29 | 無 worst 即 break、終止不 clamp 不重正規化（173–176） | solveQP 同；微小負 w（>=-0.0001）照用 | 一致 |
| 30 | 每像素乾淨 active/E（138） | E 矩陣疑似不清零殘留（推定原版 bug） | 錯誤-證據不足（明示不照抄） |

## C medianFilter（行 182–200）

原版 `Preprocessor`（偽 C 63749 起）只有 downsample/blur 等，filter_type/reduce_noise_order
消費者未坐實；以下全項查不到，不擬合。內部安全檢查附註。

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 31 | y 外 x 內、out 副本不就地改（184–185） | 查不到 | 查不到 |
| 32 | 3×3 鄰域 dy,dx=-1..1（188） | 查不到 | 查不到 |
| 33 | 邊界 clamp 複製邊緣非鏡射（189–190） | 查不到 | 查不到 |
| 34 | 逐通道獨立中值含 alpha（191–196） | 查不到 | 查不到 |
| 35 | nth_element 取 index 4/9、n 恆 9（187–195） | 查不到；內部：vals[4][9] 索引安全、邊界重複取樣使 n 恆 9 | 查不到 |
| 36 | dst 指標陣列寫 c 四欄位（193–196） | 查不到；內部：指標皆指向存活的 c，無懸空 | 查不到 |
| 37 | 空圖 W 或 H=0 迴圈不跑回副本（185） | 查不到；負尺寸同樣不跑（out=img） | 查不到 |
| 38 | pixels.size()<W*H 時 at()/寫入越界（189–198） | 查不到；Image 不變量未驗證（見 #124 同類） | 查不到 |

## D histogramPeaks／PRNG（行 204–266）

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 39 | HistEntry 結構定義未使用（204） | 全檔僅此一處；死碼 | 代碼bug（死碼，低） |
| 40 | bins static 16^4 double、每次 memset 清零（214–215） | 原版 histogram 物件持有；static 使並行/重入呼叫互相污染（GUI 背景執行緒+主執行緒同時 vectorize 即競態） | 代碼bug（執行緒安全） |
| 41 | nb/shift：16-bin shift4、8-bin shift5（216–217） | `PaletteFinder::doHistogram` 偽 C 52878：use_16=0→8 否則 16；`ColorHistogram::setNumBins` 偽 C 50392 只允許 8/16 | 一致（audit2 #46 已修） |
| 42 | 掃描 y/x、AA 用 edge weight 否則 1.0、bin=byte>>shift 四維含 alpha（218–222） | doHistogram 偽 C 52879–52960 線性掃描、AA 分支 getEdgeWeight/否則 1.0；`addColor` 偽 C 50459 | 一致 |
| 43 | peak 掃描 a,b,g,r 外到內（224–225） | `ColorHistogram::findPeaks` 偽 C 52540–52552 同序（Code=a 外層、r 內層） | 一致 |
| 44 | 候選權重 c<2.0 跳過、>=2.0 才評估（227） | findPeaks 偽 C 52557 `>=2.0` | 一致 |
| 45 | 80 鄰居全查；use26=0 只查 Manhattan==1 面鄰居（229–238） | findPeaks 偽 C 52595–52612：旗標 0 時四維 |offset| 和==1 才查；中心 offset 和=0 自然跳過，我們顯式跳過等效 | 一致（audit2 #49 已修） |
| 46 | 鄰居嚴格 >c 才淘汰、等權 plateau 多 peak 並存（237） | findPeaks 偽 C 52637 `>v13` break | 一致 |
| 47 | 出界鄰居跳過（236） | findPeaks 偽 C 52614–52621 四維界內才查 | 一致 |
| 48 | peak 色 r*scale+off、16-bin +8、8-bin +16、centerOffset=0 時 +0（240–246） | findPeaks 偽 C 52657–52666：byte=(bin<<shift)+(1<<(shift-1))，即 +8/+16；+0 為分類路徑產品銜接（audit-core-params #10） | 一致 |
| 49 | centerOffset 語意：>0 一律 scale/2、<=0 一律 0（243） | 傳 4 不會得到 +4；API 名實不符易誤用（現呼叫端只傳 8/0） | 代碼bug（低，API 陷阱） |
| 50 | peak 色 uint8 轉換不溢位（244–245） | 最大 15*16+8=248、7*32+16=240，安全 | 一致 |
| 51 | sort 權重降冪、同權 r,g,b,a 字典序降冪（248–254） | findPeaks 尾 list sort（偽 C 52697）；總序無 tie（異 bin 異色）故 sort 穩定性無關 | 一致 |
| 52 | PRNG state=(state*2003)%9973、初值 1、回 state/9973（256–259） | `myPrngVm` 偽 C 86972–86975 同式；state int 最大 9972*2003<2^31 無溢位；回值 [0,1) | 一致 |
| 53 | globalPrng static 單例不 reseeding、跨 k/影像延續（260） | 原版全域 dword 同；但執行緒不安全（同 #40 類，計入該項不重複） | 一致 |
| 54 | 空圖 peaks 空回傳（218–254） | 原版 findPeaks 空表回空；下游 f37 處理見 #84 | 一致 |

## E findPaletteK（行 268–367）

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 55 | exact-color 聚合 key a<<24\|r<<16\|g<<8\|b、解碼截斷正確（272–288） | 原版逐像素；聚合數學等效 | 一致 |
| 56 | entry w：AA edge weight 否則 count；inten：AA byte/255 否則 1.0/像素（277–280） | assignK final 累積偽 C 49249–49282：AA getEdgeIntensity、否則 +1.0；mean 權重見 #63 | 一致 |
| 57 | k<=0：ctr 空、assign best=0 寫 sum[0] 越界；k<0 vector 巨大拋例外（289–323） | 呼叫端 findPalette 夾 >=1、auto 2..12 故現不可達；函式本身無前置檢查/註明 | 代碼bug（低，防禦缺失） |
| 58 | initializeK 前 k peaks 為中心、colorNorm（290–293） | `initializeK` 偽 C 48998–49020：peak byte×1/255 float | 一致（精度） |
| 59 | peaks 不足 PRNG 填、通道序 2→1→0、alpha=1（294–299） | initializeK 偽 C 49002–49010：offset 8,4,0 依序、alpha 寫 1.0f | 一致 |
| 60 | entries 迭代序 unordered_map、sum/clusterW/T 累加序異於像素序（285–288、314–356） | 原版逐像素掃描；浮點結合序差異可影響 maxMove 門檻邊界 | 一致（精度） |
| 61 | assign tie `d<bestD` 嚴格、先出現中心勝（315–320） | assignK 偽 C 49222：best<=cand 不更新 | 一致 |
| 62 | sum/sw 每輪新建歸零（311–312） | computeMean/WeightedMean 開頭清零累加器（audit2 反組譯核對） | 一致 |
| 63 | mean 權重 AA=edge weight、非 AA=count（321–322） | `computeWeightedMeanColors` 偽 C 49471 getEdgeWeight；`computeMeanColors` 偽 C 49702 計數 | 一致 |
| 64 | 空 cluster sw<=0 PRNG 隨機化、通道序 2→1→0、alpha=1（329–340） | computeWeightedMeanColors 偽 C 49584–49600 權重<=0 隨機化同序；computeMeanColors 同 | 一致 |
| 65 | maxMove 含隨機化中心、四通道 |Δ| 取 max（337–346） | `doKMeans` 偽 C 50155–50174 複製迴圈四通道取 max 累計 | 一致 |
| 66 | maxMove<0.01 收斂（348） | doKMeans 偽 C 50174 float 0.0099999998；我們 double 0.01 | 一致（精度） |
| 67 | 每輪先 assign、final=上輪收斂或 iter9、final 才清+累積 clusterW、收斂 break 在 mean 前（309–326） | doKMeans 偽 C 50119–50134：assignK(final=v9\|\|iter==9)、v9 即 break；assignK 偽 C 49094 final 清 clusterWeights | 一致（audit2 #67/#68 已修） |
| 68 | 耗盡 10 輪：iter9 final assign 後仍做第 10 次 mean、label/clusterW 停 iter9 指派、cost 用 mean 後中心（309–356） | doKMeans 偽 C 50232–50234 iter 達 10 離開迴圈（mean 已做）；`computeCost` 在其後用該中心+iter9 label | 一致（audit2 #70 已修） |
| 69 | 空 cluster 歸零：lastSw==0.0 四通道歸零在 cost/量化前（326、351–352） | doKMeans 偽 C 50239–50257：最後 mean 權重==0.0f 中心歸零；收斂路徑 lastSw 為收斂前 mean 權重（final assign 不更新 lastSw，行 325–326）正確 | 一致（audit2 #69 已修） |
| 70 | cost T=Σcount*pixelCostNorm(未量化中心)（354–356） | computeCost 偽 C 48862–48885 逐像素 float 總和；但 AA 且 boundary mask>0 像素原版改用 WeightsFinder 預測色（見 #71） | 一致（非 AA 路徑） |
| 71 | AA boundary 像素 cost 仍用 palette[label] 色（356） | `computePixelCost` 偽 C 48682–48729：AA 旗標且 boundary mask byte>0 時呼叫 WeightsFinder::computePixelF 取預測色；computeCost 偽 C 48862 先 BoundaryMask::update8。我們未還原 | 錯誤-絕對證據可修 |
| 72 | logCost=log10(T+1)、penalty=(k-2)*costPerColor、score 和（358–360） | computeCost 偽 C 48894–48901：float total、log10 存 float、penalty/score float；我們 double | 一致（精度） |
| 73 | 量化 floor(v*255+0.5) clamp[0,255]、cost 後（362–365） | `findPalette` 偽 C 53053–53060：(int)(center*255+0.5f) trunc 無 clamp 且寫回量化中心/255；中心可達範圍 [0,1] 等效；寫回對下游無影響（中心每 k 重初始化） | 一致 |
| 74 | 空圖 entries 空：每輪全 cluster 隨機化、最後歸零、palette 全黑、PRNG 被消耗 30k 次（309–365） | 原版空圖行為未坐實；不崩潰但副作用（PRNG 狀態）影響後續影像 | 查不到 |

另：entry count 為 int（行 271），單色像素數 >2^31 時溢位——與 #57 同屬防禦缺失，
計入代碼bug #57 不另編號。中心/cost 全程 double vs 原版 float（#58/#66/#72）
屬精度差，計入錯誤-證據不足類的系統性議題，不逐項改判。

## F classifyPaletteMode／findPaletteAuto／findPalette（行 369–471）

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 75 | 決策樹全分支門檻與 < / >= 方向、輸出 2..9/13（369–409） | `classifyPaletteMode` 偽 C 12121–12278 逐節點核對：f50<2.69034、<1.73555、f51>=217.677、f37>=35.25、>=995.704、f36<2.5、f39>=0.351533、f13<0.938407、f50<2.52056、f40<0.288933、f39<0.333629、f15<6.5、f12<2.2514、f36>=3.5、f39>=0.413465、f13>=2.04511、f36>=7.5、f50<3.56775、f51>=3296.27、f41>=0.160751、f15>=7.5、f36>=5.5、f3>=8.5、f44>=0.129347、f16<6.5、f42>=0.313304、f41>=0.136787、f51>=2004.84、f0>=986、f36<6.5、f10>=1.24186 全同 | 一致 |
| 76 | NaN 特徵時比較全 false 走固定路徑（369–409） | 原版同比較序、同路徑 | 一致 |
| 77 | k=2..12 升序、peaks 只算一次（414–417） | `findPalettes` 偽 C 53142–53151 k 升序；findPalette 偽 C 53011 histogram done flag 只算一次 | 一致 |
| 78 | findPalette 回傳非零（取消）時原版停止 k 迴圈（415–417） | findPalettes 偽 C 53151 `v12<=12 && !return`；我們無取消輸入、恆跑滿 11 個 k | 查不到（產品取消映射未定） |
| 79 | f0=distinct exact RGBA 數、f1=W*H（420–426） | `findOptimalNumColors` 偽 C 50884 起 62 特徵（RS 項目4）；f1 double 乘法無 int 溢位 | 一致 |
| 80 | pair 陣列 13、dummy (1e6,-1) 兩格（427–433） | findOptimalNumColors qsort 13 元（偽 C 51374–51375 兩次） | 一致 |
| 81 | rank sort 值升冪、同值 k 升冪（434–438） | compareAscending 同規格（RS） | 一致 |
| 82 | NaN 值時 comparator 只比 k（435） | 可構成循環序（例 NaN/k5、0/k6、10/k4：NaN<0、0<10、10<NaN）違反 strict weak ordering，std::sort 為 UB；NaN 需 costPerColor=NaN 等畸形設定才出現 | 代碼bug（UB，低觸發） |
| 83 | f2–f35 top/rank 映射、f36=peak 數（441–449） | 62 特徵映射逐項同（RS）；索引 f[12+k]<=24、f[23+k]<=35 安全 | 一致 |
| 84 | f37=最小 peak 權重、空 peaks 時 0（450） | 原版對空陣列解參考 UB | 錯誤-證據不足（產品保護） |
| 85 | f38–f48=(logCost-mn)/(mx-mn)、mx==mn 時 NaN（451–454） | 同公式照抄；0/0=NaN 進決策樹走 #76 路徑 | 一致 |
| 86 | f49=mn、f50=mx、f51–f61 各 k 最小 clusterWeights（455–460） | 同映射；clusterW 恆 k 元非空，min 安全；索引 <=61 | 一致 |
| 87 | mode 13 取 score argmin、嚴格 <、tie 小 k（461–465） | findPalettes 偽 C 53172–53132：單字元 mode 才覆寫 score（選中 0/其餘 1），"13" 保留原 score；下游 argmin 為推定 | 錯誤-證據不足（推定，產品決策已標明） |
| 88 | cands[chosen] 索引安全（458–466） | mode 只回 2..9/13，chosen 2..12，cands[13] 內 | 一致 |
| 89 | findPalette k 夾 >=1、每次重算 peaks（466–471） | 原版 k=0 assignK assert；histogram 重用值相同、僅效能差 | 一致（產品保護） |
| 90 | rank 原版 qsort vs 我們 std::sort 的 NaN 序（434–438） | 原版 comparator 同、qsort 對非傳遞序行為依實作 | 推定 |

## G Ward／QuadTree（行 482–573）

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 91 | SegStat n/sum[4]/q 初始化 0（482–486） | 原版 segment 統計 n+sum float；q 在 segmentPixels 內只維護不讀（subPixel 另算），死維護 | 一致 |
| 92 | ward 公式 ‖S1‖²/n1+‖S2‖²/n2-‖S1+S2‖²/(n1+n2) 四通道（488–499） | `PixelSegmenter::computeMergeMetric` 偽 C 62364–62378 float 同式 | 一致（精度） |
| 93 | 任一段 n=0 回 0（490） | 原版除以 n；呼叫端段皆非空（merge 前查 n、enforce comp 非空） | 一致（不可達保護） |
| 94 | size penalty：weight>0 才減 weight*(1/nA^p+1/nB^p-1/(nA+nB)^p)（500–504） | computeMergeMetric 偽 C 62379–62395：weight>0 才減 weight*(1/nA^p+1/nB^p-1/(nA+nB)^p)，但原版先 pow(n,p) 再取倒數、float；preset weight=0 不觸發 | 一致（audit2 #89 已修；pow 形式精度差） |
| 95 | 16×16 block y 外 x 內步距 16、nextId 初值 W*H（509–513、545–546） | `preSegmentation` 偽 C 62220–62251：nextId 初值 W*H、block 步距 16；`preSegmentBlock` 偽 C 28036 size=16 root=1 | 一致 |
| 96 | nextId=W*H int 溢位（W*H>2^31）（512） | 原版同 int；我們 seg 向量 size_t 但 id int，超大圖 id 溢位/負值 | 代碼bug（超大圖） |
| 97 | 子象限遞迴序 TL,TR,BL,BR、half=size/2（525–528） | `computeVarianceAndSetIfTooHigh` 偽 C 27937–27953 座標向量序同 | 一致 |
| 98 | size=1 葉 S/Q/n=1/var=0 不直接 setId（518–524） | 偽 C 27912–27925 同；由父層決定 | 一致 |
| 99 | 出界子塊 n=0/var=0、setId 只寫界內但無條件 ++nextId 浪費 id（514–517、529） | 偽 C 27899–27911 出界回零統計；setId 偽 C 22861 同浪費 id | 一致 |
| 100 | variance=(ΣQ-ΣS²/n)/n、n 只算界內、n=0 時 0（530–537） | variance helper 偽 C 17581–17592 同式 double；消去誤差可使 var 微負，lambda>=var 仍成立無害 | 一致 |
| 101 | lambdaPre>=var 不切（等號不切）、僅 root 整塊 setId、非 root 由父層寫（538–544） | 偽 C 27977–27981 同；bottom-up 先算子塊、均勻父塊覆寫子塊已寫 id（浪費 id）與原版同序 | 一致 |
| 102 | 不均勻時均勻子象限依 TL,TR,BL,BR setId（539–544） | 偽 C 27982–27997 同序 | 一致 |
| 103 | lambdaPre<0：像素 seg 停 -1、renumber 把相連 -1 併成一段（538–568） | 原版 label 保留初始線性索引各自成段；preset lambdaPre>0 不觸發。修法：renumber 跳過 seg<0 或 lambdaPre 夾 >=0 並標偏離 | 錯誤-絕對證據可修（低，preset 不觸發） |
| 104 | renumber 線性掃描、同 label 4-連通 flood、緊湊 id 依掃描序（548–571） | `PixelSegmentation::renumber` 偽 C 70251 同規格；相鄰同色異 leaf 不合併 | 一致 |
| 105 | renumber stack 存 int 像素索引、cur%W/cur/W（554–563） | W=0 時迴圈不跑無除零；像素數 >2^31 時 (int)i 溢位 | 代碼bug（超大圖，同 #96 類分計） |
| 106 | 空圖 seg/out 空回傳（511–571） | 迴圈不跑；nextId=0 | 一致 |

## H segmentPixels／subPixelMerge 頭（行 575–900）

| # | 項目（行） | 證據/檢查 | 判定 |
|---|---|---|---|
| 107 | palette 空回全 -1（578–580） | 原版 overSegmentation 不依 palette 執行；架構銜接 | 錯誤-證據不足（架構） |
| 108 | 初始 label=Lab 最近 palette、alpha<16 排除為 -1（581–598） | 原版 PixelSegmenter 無 palette label、透明像素同為 segment；產品路徑。dataCosts 快取 reference 在使用期內不失效（unordered_map 節點穩定）安全 | 錯誤-證據不足（架構） |
| 109 | data cost=(labDist2+((Δa)/2.55)²)/25 存 float、min_element tie 先出現（587–597） | 無原版對應（產品公式）；palette 非空故 min_element 安全 | 一致（無對應） |
| 110 | palette size=1 跳過 merge 迴圈、直接 enforceMin（601） | 原版不依 palette；架構銜接（同 #107 類） | 一致（架構內自洽） |
| 111 | 初始 segment=QuadTree leaf、透明像素 seg=-1 排除統計（613–632） | preSegmentation+updateStatistics（偽 C 62984–62995）；透明排除為產品銜接。stats 洞（全透明 id）n=0 無像素引用，snap 預設 0 不可達 | 一致（銜接標明） |
| 112 | rebuild 第二分支（label 連通重建）永不執行：rebuild 只在 iter0 呼叫且 firstRebuild 必真（615–683） | 死碼；週期 renumber 走行 759 另一份實作，兩份 flood 邏輯重複易漂移 | 代碼bug（死碼） |
| 113 | 相鄰 pair 全圖掃描右/下、去重、批次 union-find 合併（685–725） | `mergeAndSwapLoop` mode0 偽 C 62881–62942：逐像素右/下鄰接即時 considerMergeAndSwap、不去重、副作用即時可見、回傳碼後更新中心 id 續掃。我們批次語意不同 | 錯誤-絕對證據可修 |
| 114 | 合併 survivor=min id root（708–721） | `mergeSegments` 偽 C 62502–62527：survivor=中心像素段、鄰居 redirect 併入、被併段 n/sum 歸零；我們 sum/q 保留但 n=0 無消費者 | 錯誤-絕對證據可修（隨 #113） |
| 115 | 合併條件 metric<lambda 嚴格（711） | `considerMergeAndSwap` 偽 C 62599 lambda>metric | 一致 |
| 116 | 強制合併 lambda==final（float）且任一段 n<minPixels（710–712） | considerMergeAndSwap 偽 C 62601–62604 lambda==lambda_final 且任一段 n<min | 一致（audit2 #106 已修） |
| 117 | 先批次 merge 再全圖 swap、每像素選 4 鄰居 mean 距離最小段（727–756） | considerMergeAndSwap 偽 C 62615–62699：不合併才試 swap、只試鄰接兩像素（先中心後鄰居、至多換一顆）、嚴格 > 才換、255 尺度 mean 含像素本身。我們交錯序/候選集/每像素至多換一次皆不同 | 錯誤-絕對證據可修（隨 #113） |
| 118 | swap 嚴格更近才換、tie 不換、n<=1 跳過（730–745） | 嚴格 >（偽 C 62653/62694）；單像素段 mean=像素色距離 0 等效不換 | 一致（等效） |
| 119 | swap 即時更新兩段 n/sum/q 與 seg（746–754） | `swapPixel` 偽 C 62402–62487 即時更新；段 n 不會被 swap 掏空（n>=2 才離開） | 一致 |
| 120 | lambda 初值 initial、每輪後 min(final, lambda*factor)（668–672、787–789） | `initialize` 偽 C 62267–62282 factor=exp(log(final/initial)/(maxIter*rise)) 存 **float**；`stepLambda`/overSeg 偽 C 62288/63038 float 乘法 fminf。我們 factor double、乘法 double 後 cast，lambda 軌跡差 ~1e-8 相對、邊界 merge 可翻轉 | 錯誤-絕對證據可修（factor 改 float、float 乘） |
| 121 | factor 計算：riseFraction=0 或 segIterations=0 除零得 inf、lambda 跳 final；lambdaInitial<=0 時 factor=1 lambda 永不到 final 跑滿輪（669–672） | preset rise=0.4/iter>0/initial>0 不觸發；設定無驗證、行為未定義於註解 | 代碼bug（低，設定防禦） |
| 122 | 提早 break：無 merge/swap 且步進前 lambda>=final（787–791） | overSegmentation 偽 C 63016–63045 跑滿 maxIter 無提早 break；我們條件已不跳過 final 輪強制合併（audit2 #117 已修），但 final 輪後仍可能因 renumber 分裂產生新小段而原版續跑——差異僅在無動作輪之後 | 一致（等效，renumber 分裂情形除外） |
| 123 | 週期 renumber：(iter+1)%numIter==0 時同 seg id flood 緊湊化+統計重算（759–786） | overSegmentation 偽 C 63023–63036 同條件 updateStatistics；原版 numIter=0 除零崩潰，我們 guard >0 為產品保護 | 一致（audit2 #118 已修） |
| 124 | Image 不變量：label 以 W*H 定尺寸但初始迴圈以 pixels.size() 迭代（577、594–598）；後續以 W*H 索引 pixels | pixels.size()>W*H 寫 label 越界、< 時讀 pixels 越界；全段（edge/median/histogram/segment）皆未驗證不變量 | 代碼bug（畸形 Image） |
| 125 | findRoot 遞迴路徑壓縮（703–705） | parent 鏈長可達段數級（逐次把 root 掛到另一 root），深鏈遞迴爆棧；改迭代 | 代碼bug（魯棒性） |
| 126 | pair key=a*stats.size()+b long long（700） | a,b<size，乘積 <size² fits int64（size<=像素數）；唯一性成立 | 一致 |
| 127 | diagonal 流程缺失：min 暫設 0→mode0→mode1(8 鄰居)+diagonal extrusions→還原 min（601–793 全段無） | overSegmentation 偽 C 62996–63047；mergeAndSwapLoop mode1 偽 C 62762–62823 用 neighbors8。logo preset 啟用（use_over_seg_diag_extr），`engine.h` 無對應欄位 | 錯誤-絕對證據可修 |
| 128 | snap：段 mean 最近 palette（嚴格 < tie 先出現）全段執行（633–649、793） | 原版 snap 用 colorF 非 mean、跳過已 snap/小段；需 segment colorF 狀態 | 錯誤-證據不足（架構） |
| 129 | enforceMin：label 連通區、Ward 最小鄰居、優先大鄰居、<=64 輪、門檻 minArea（800–861） | `enforceMinNumPixels` 偽 C 63094–63115：minPixels>0 時 mode2 一遍（mergeAndSwapLoop 偽 C 62825–62878：右/下鄰接、任一段 n<min 即就地合併 survivor 中心段、不選 Ward、不重複）；overSeg 尾端偽 C 63061–63075 亦跑 mode2。我們門檻/選鄰/輪數皆不同 | 錯誤-絕對證據可修 |
| 130 | enforceMin snapshot 失效：同時寫 next[cur] 與 label[cur]、結尾 swap 為 no-op（855–858） | 鄰居 label 判定（行 837 附近）讀到本輪已改標籤，結果依 comp 處理序、與 snapshot 意圖相悖，可能振盪靠 64 輪上限收尾 | 代碼bug |
| 131 | subPixelMerge 固定 20 輪（879）、comp=同 label 4-連通 DFS（886–900） | `SubPixelSegmenter::execute` 偽 C 80616 排程：像素上限遞增 mergeLoop→rebuild→無上限→24 連通→beaches→diagonal→上限 4；原版 segment 身分獨立於 palette label。20 輪與排程不符 | 錯誤-絕對證據可修（排程；身分屬架構） |
| 132 | subPixelMerge 頭：dx8/dy8 表序右下左上左下右上左上右下（877–878）、label.size() 與 W*H 不一致時 label[i] 越界（883–889） | neighbors8 表序與 audit2 反組譯核對一致；interior 統計本體在行 900 外未判定；comp 定尺寸 label.size() 但迴圈 W*H | 查不到（本體超出範圍；越界屬 #124 同類） |

---

## 錯誤-絕對證據可修清單（7 項）

1. **#71 findPaletteK cost（行 356）**：AA boundary 像素仍用 palette 色。證據：
   `PaletteFinder::computePixelCost` 偽 C 48682–48729（AA 且 boundary mask>0 用
   WeightsFinder::computePixelF 預測色）、`computeCost` 偽 C 48862 先 update8。
   修正：還原 boundary mask，AA boundary 像素 cost 改預測色（需逐像素而非 entry 聚合）。
2. **#103 quadTreeSegments lambdaPre<0（行 538–568）**：-1 像素被 renumber 併段。
   證據：原版 label 保留初始線性索引。修正：renumber 跳過 seg<0（preset 不觸發，低）。
3. **#113/#114/#117 segmentPixels merge/swap（行 685–756）**：批次去重 union-find+
   全圖 swap。證據：`mergeAndSwapLoop` mode0 偽 C 62881 起逐鄰接即時
   `considerMergeAndSwap`（偽 C 62531）、survivor 中心段（`mergeSegments` 偽 C 62502）、
   swap 只試兩像素先中心後鄰居嚴格 >（偽 C 62653/62694）。
   修正：改逐鄰接即時處理（y/x 掃、右後下、回傳碼更新中心 id），不去重不批次。
4. **#120 lambda factor 精度（行 669–672、788）**：factor double。證據：
   `PixelSegmenter::initialize` 偽 C 62276–62282 factor 存 float、`stepLambda`
   偽 C 62288 fminf float 乘。修正：factor 宣告 float、lambda*factor 以 float 計。
5. **#127 diagonal 流程缺失**：證據 `overSegmentation` 偽 C 62996–63047
   （diagonal 時 min 暫 0、mode0 後 mode1+performDiagonalExtrusions、還原 min）。
   修正：engine.h 加 diag 旗標（preset use_over_seg_diag_extr），還原流程。
6. **#129 enforceMin（行 800–861）**：Ward+minArea+64 輪。證據：
   `enforceMinNumPixels` 偽 C 63094（minPixels>0 時 mode2 一遍）、mode2 偽 C 62825
   （右/下鄰接、任一段 n<min 即合併 survivor 中心段）。修正：改 mode2 一遍即時合併、
   門檻 minPixels（minArea 產品語意需另行決策）。
7. **#131 subPixelMerge 輪數（行 879）**：固定 20 輪。證據：
   `SubPixelSegmenter::execute` 偽 C 80616 階段排程與像素上限。修正：還原 execute 排程
   （本體在行 900 外，屬後段審計範圍，此處僅標輪數入口）。

## 代碼bug 清單（13 項）

1. **#8 EdgeImage::weightAt（行 62）** 無邊界/尺寸檢查，畸形 EdgeImage 越界讀。
2. **#39 HistEntry（行 204）** 死碼結構。
3. **#40 histogramPeaks static bins（行 214）** 執行緒/重入不安全，並行呼叫互相污染。
4. **#49 centerOffset 語意（行 243）** >0 一律 scale/2、<=0 一律 0，名實不符。
5. **#57 findPaletteK k<=0（行 289–323）** sum[0] 越界/負尺寸拋例外，無前置檢查；
   entry count int 單色 >2^31 像素溢位同屬防禦缺失。
6. **#82 rankPairs NaN comparator（行 435）** 非傳遞序、std::sort UB（畸形設定觸發）。
7. **#96 quadTree nextId=W*H int 溢位（行 512）** 超大圖 id 溢位。
8. **#105 renumber int 像素索引（行 554–563）** 像素數 >2^31 溢位（segment/enforce/
   subPixel 的 int stack 同類）。
9. **#112 rebuild 第二分支死碼（行 615–683）** 永不執行、flood 邏輯重複兩份。
10. **#121 lambda factor 設定防禦（行 669–672）** riseFraction/segIterations=0 除零
    inf、lambdaInitial<=0 永不到 final。
11. **#124 Image 不變量未驗證（行 577、594）** pixels.size()!=W*H 全段多處越界讀寫。
12. **#125 findRoot 遞迴（行 703–705）** parent 深鏈爆棧，應改迭代。
13. **#130 enforceMin snapshot 失效（行 855–858）** 同時寫 next 與 label、
    swap 為 no-op，結果依處理序。
