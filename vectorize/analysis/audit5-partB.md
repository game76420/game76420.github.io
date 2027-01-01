# 第五輪錯誤路徑審計 子域B：數值/索引（除零/NaN/Inf/越界）

範圍：src/engine.cpp（審計時 4005 行，審計期間並行修改 +49 行，行號以 02:27 版為準）全部除法/sqrt/log/exp/pow/atan2/陣列與 vector[] 索引/shift/mod/int 溢位/遞迴；對照 ~/workspace/user/files/engine_project.dll.c 與 analysis 證據。唯讀未改碼。

判定定義：一致=與證據/不變量相符（含原版同病）；錯誤-絕對=與絕對證據矛盾；錯誤-防護=防護缺失或刻意防護偏離（純 bug 項）；查不到=證據不足。★=真正可達 bug；○=可達但無害；◐=理論可達（需 >2^31 像素等極端條件）。

統計：共 182 項；一致 152、錯誤-絕對 1、錯誤-防護 21、查不到 8。

| 編號 | 行號 | 項目 | 證據/不變量 | 判定 | 建議 |
|---|---|---|---|---|---|
| B001 | 30 | toLab lin: v/12.92、pow((v+.055)/1.055,2.4) | v=uint8/255∈[0,1]，pow 底數>0；dll Lab 對應查不到 | 一致 | 無 |
| B002 | 33,35 | X/0.95047、Z/1.08883 | 常數分母非零，分子有界 | 一致 | 無 |
| B003 | 36 | cbrt(t) t>0.008856 才走；16/116 | t 由非負 RGB 組合≥0，cbrt 負數亦有定義 | 一致 | 無 |
| B004 | 52 | colorNorm /255.0 ×4 | 常數分母；1/255 正規化 dll 反覆出現（blackbox） | 一致 | 無 |
| B005 | 62 | EdgeImage::weightAt bytes[]/255；索引 y*width+x 無檢查 | 呼叫端皆同圖座標；bytes 大小=width*height（computeEdgeImage L69） | 一致 | 內部不變量，勿公開 weightAt |
| B006 | 84 | sqrt(S)*255/√12，S=色差平方和 | S≥0 有限（≤16）；dll L28542 fsqrt 同式，blackbox §EdgeImage | 一致 | 無 |
| B007 | 85 | uint8(clamp(trunc(v))) | v∈[0,255] 後轉換，NaN 不可能（輸入 uint8） | 一致 | 無 |
| B008 | 115 | QP n=2 tRaw=num/d2 | L114 d2<=0 先回傳，d2>0 才除 | 一致 | 無 |
| B009 | 116 | 0.01/(d2+0.02) | 分母≥0.02 | 一致 | 無 |
| B010 | 159 | 高斯消去 f=M[row][col]/M[col][col] | L158 |pivot|<1e-18 continue 跳過該 col；但 pivot 恰 1e-18 時 f 可達 ~1e18，M 元素有界（colors∈[0,1]、A+0.01I）實務不溢位 | 一致 | 可加 isfinite 後檢（低優先） |
| B011 | 163 | w[i]=M[i][N]/M[i][i] 守衛 |M[i][i]|>1e-18 | 同上，M[i][i] 可能是未消去的近零對角，w 巨大但有限；pred 傳播至 cost | 查不到 | w 非有限時回退均勻權重（防護） |
| B012 | 241-242 | scale=256/nb、scale/2 | nb∈{8,16}（use16HistBins bool） | 一致 | 無 |
| B013 | 260 | PRNG (state*2003)%9973、state/9973.0 | state<9973，乘積<2e7 無溢位；dll PRNG 確定（residual） | 一致 | 無 |
| B014 | 281 | inten += bytes[]/255 | 同 B005 索引不變量 | 一致 | 無 |
| B015 | 346 | k-means nv=sum[i][ch]/sw[i] | L330 sw[i]<=0 走 PRNG 分支 continue；sw 為 edge weight 和，weightAt≥0.0032 或 1.0，不為負 | 一致 | 無 |
| B016 | 431 | log10(T+1.0) | T=平方和≥0；dll L48894 log10(float+1) 同式；T 上限 ~4N 有限 | 一致 | 無 |
| B017 | 433-437 | quantize q(v)=uint8(clamp(floor(v*255+.5))) | ctr 有限時安全；ctr NaN 時 max(0,min(255,NaN))=255（std::min(255,NaN)=255? min(a,b)=b<a?b:a，NaN<255 假→255）靜默變白 | 查不到 | ctr 來源有限（B015），不修 |
| B018 | 506 | rankPairs sort comparator NaN 分支 return x.second<y.second | score NaN 時 comparator 可能違反 strict-weak-ordering（傳遞性）→ sort UB；score NaN 需 costPerColor NaN 或 T NaN，preset/CLI 不可達（ep 公開欄位可） | 錯誤-防護 | NaN 視為 +inf 排序鍵再比 k |
| B019 | 524 | ★○ f[36+k]=(logCost-mn)/(mx-mn) | 單色/全同 cost 圖 mx==mn→0/0=NaN，註解明示照抄；classifyPaletteMode 不讀 f38..f48，NaN 不傳播 | 一致 | 保留；勿讓下游讀 f38..f48 |
| B020 | 525-530 | f[49+k]=clusterWeights 最小值，空時 m=1e100 | clusterW 大小=k≥2 非空 | 一致 | 無 |
| B021 | 535-537 | cands[chosen]，chosen∈[2,12] 或 mode 輸出 2..9/13→2 | classifyPaletteMode 輸出域確定；cands[13] 陣列 | 一致 | 無 |
| B022 | 570 | ward a2/A.n+b2/B.n-ab2/(A.n+B.n) | L563 !A.n||!B.n 回 0；n 為 int，A.n+B.n 理論溢位見 B141 | 一致 | 無 |
| B023 | 574-576 | pow(1.0/A.n,sizePenaltyPower) 等三項 | n≥1 底數∈(0,1]；power 負大值（ep 公開欄位、preset=1、weight=0 不觸發）→pow 溢位 inf | 查不到 | weight>0 時 clamp power（低優先） |
| B024 | 601 | half=size/2 | size 起始 16 遞迴至 1 先回傳，half≥1 | 一致 | 無 |
| B025 | 611 | var=(sumQ-sumS2/st.n)/st.n | L608 if(st.n) 守衛；浮點誤差 var 可微負→lambdaPre>=var 恆真不切分，無 sqrt | 一致 | 無 |
| B026 | 636 | cur%W、cur/W（quadTree renumber） | W>0 由呼叫端（classify/vectorize 守衛）；cur=(int)i 截斷見 B142 | 一致 | 無 |
| B027 | 678 | curvature 中點 (x0+x1)/2 整數除 | 端點已守衛在圖內；x0+x1 在 W>2^30 時 int 溢位（理論） | 錯誤-防護 | 改 x0+(x1-x0)/2（順手） |
| B028 | 684 | (b0-2bm+b1)/255 | 常數分母，分子∈[-510,510] | 一致 | 無 |
| B029 | 754-755 | da=(a-pal.a)/2.55、cost/25.0 | 常數分母；Lab 有限，float 轉換不溢位（cost≤~1e4） | 一致 | 無 |
| B030 | 763 | label[i]=min_element(costs)-begin | palette 非空（L743 guard）costs 大小=palette | 一致 | 無 |
| B031 | 848 | cur%W、cur/W（renumberStats） | 同 B026；stack int 截斷 B142 | 一致 | 無 |
| B032 | 869-870 | exp(log(lambdaFinal/lambdaInitial)/(segIter*riseFraction)) | 守衛 initial>0、final>initial、iter>0、rise>0；★CLI --lambda inf→log(inf)=inf、factor=inf、lambda=inf 全合併（不崩）；riseFraction 極小正數使分母下溢 0→inf（ep 公開欄位） | 錯誤-防護 | CLI 驗證 lambda 有限；factor isfinite 檢查 |
| B033 | 883-884 | consider mean=sum/n（center/neigh） | id 皆由現存像素 seg[] resolve 而來，該段 n≥1（swap/merge 後空段無像素指向，見 B106）；不變量脆弱無 assert | 一致 | 加 assert(n>0) 於 debug |
| B034 | 929 | (iter+1)%numIterBtwnRenum | 守衛 >0 | 一致 | 無 |
| B035 | 948 | snap mean=sum/n | L947 if(!stats[id].n) continue | 一致 | 無 |
| B036 | 1019,1028 | cur%W、cur/W（subPixel flood/interior） | W>0 呼叫端保證；label.size() 假設=W*H 見 B108 | 一致 | 無 |
| B037 | 1051 | interiorCost mean=S.sum/S.n | L1047 S.n<=0 回 0 | 一致 | 無 |
| B038 | 1078,1115 | cur%W、cur/W（boundary/cost） | 同 B039 | 一致 | 無 |
| B039 | 1127-1128 | cacheKey ids: nIds<<54、(ids[j]&63)<<(6j) | nIds≤9，位元 0..53 與 54+ 不重疊；palette≤63 才用 cache，label≤62 六位元足夠 | 一致 | 無 |
| B040 | 1141 | w=wr.w.empty()?1:wr.w[0]；max(0,1-w) 掩蓋 NaN | neighColors 非空（ids≥1）w 非空；w NaN 時 std::max(0,NaN)=0 懲罰被吞、pred NaN 使 metric 比較全假不合併 | 查不到 | 無（結果安全） |
| B041 | 1195-1196 | normP hypot、a/l 守衛 l<1e-12 | l=inf（座標差溢位）→inf/inf=NaN；唯一呼叫 L1900 輸入為 buildChains 整數座標差∈[-1,1]，不可達 | 一致 | 無 |
| B042 | 1354 | eps=maxStep/maxD | maxD*eps>maxStep 且 maxStep>0 才除→maxD>0；★maxD=inf（梯度 inf）→eps=0，後續 B043 NaN；dll doQuadraticLineSearch 同式無防護（audit3 B#61） | 一致 | eps 下限 clamp minEps（防護偏離） |
| B043 | 1363 | a=(f2-2f1+f0)/(2eps²) | eps=0（B042）→NaN/Inf；eps 極小 eps² 下溢 0 同；a>0 假→不取 delta、bestT=0，x 不動（靜默） | 一致 | 同 B046 |
| B044 | 1365 | delta=-(...)/(2a) | a>0 守衛；a 極小正數 delta 巨大→B048 clamp；a=inf delta=NaN，fq=NaN 不選 | 一致 | 無 |
| B045 | 1367,1403 | copysign(maxStep/maxD,delta/step) | 進入條件 |delta|*maxD>maxStep>0→maxD>0；maxD=inf→0 步長安全 | 一致 | 無 |
| B046 | 1378 | (f0-bestF)/f0 | f0!=0 守衛；f0=inf→inf/inf=NaN 比較假 break；f0 NaN 同 | 一致 | 無 |
| B047 | 1393 | counter%=period | lineType==5 && period>0 守衛；dll period=0 除零（audit3 B#76），preset period=52 | 錯誤-防護 | 保留防護 |
| B048 | 1403-1415 | ★ blind step: fNew>fOld 才回退 | step/d 含 NaN→x=NaN、fNew=NaN，NaN>fOld 假→接受 NaN 步（dll 嚴格大於證據同病）；後續 gm/detectAnti (int)floor(NaN) UB（B064/B065）；觸發鏈：logo_aa type5 + 梯度 NaN（B060）或 CLI --smooth nan/inf | 一致 | fNew 非有限視為失敗回退（防護偏離，優先修） |
| B049 | 1435 | relImprove=absImprove/fPrev | fPrev>0 守衛；fPrev=inf→NaN，good 假 knock 累計終止 | 一致 | 無 |
| B050 | 1441 | beta=ggNew/ggOld | ggOld<1e-30→0 守衛；ggOld=inf 且 ggNew=inf→NaN beta→d NaN（dll fabs≥1e-30 同，audit3 B#84） | 一致 | beta 非有限→0 並 d=-g（防護） |
| B051 | 1444 | iter%restart | restart>0 守衛；dg=NaN 時 -dg<=0 假，d 保持 NaN 至 restart 輪 | 一致 | 同 B053 |
| B052 | 1548-1551 | DDA tx=(nextBx-p0.x)/dx 等四式 | dx>0/dx<0 分支守衛，dx=0 哨兵 2.0；dx 極小（denormal）tx=inf→tx>=1 結束安全；p0 NaN 時 dx NaN 四分支皆假 tx=ty=2 結束，但起點 push 已 UB（B117） | 一致 | 無 |
| B053 | 1599 | atan2(dy,dx) | atan2(0,0)=0 有定義；零長邊角度 0 參與 cum，dll atan2 包裝 L98673 同 | 一致 | 無 |
| B054 | 1598,1626-1638 | (i+1)%n、(i+2)%n、(i+n-1)%n | segCount>0→n≥2（open）/n≥1（closed，實際≥4）；i+2、i+n-1 不溢位（n≤像素數） | 一致 | 無 |
| B055 | 1605-1610 | ang[segCount-1]、cum[segCount-1] | closed 且 segCount=n≥4 | 一致 | 無 |
| B056 | 1637-1643 | ang[i+1]（左側 cumL） | k>0→i≤segCount-2，i+1 合法 | 一致 | 無 |
| B057 | 1696 | corner=((cs%4)+4)%4 | cs 為 int，負值修正正確；cs 來源 floor(s) cast 見 B066 | 一致 | 無 |
| B058 | 1725,1736 | (id+1)%segCount | 短路：chain 相同且 segCount>0 才算；id<segCount | 一致 | 無 |
| B059 | 1750,1825 | poly[(k+1)%poly.size()] | fragList 元素 size>2 或尾 size==2，poly 非空 | 一致 | 無 |
| B060 | 1805-1807 | ★ contrib t=(cPt-q1)/denom、u=(q0-q1)/denom，denom=q0[oth]-q1[oth] | axis 選擇保證 oth 軸差非零，除非 p0==p1（平滑後兩點重合）→denom=0→t/u NaN/Inf→梯度 NaN→B048 鏈；dll computePartialGradients 同式無守衛（dll.c 該函式 v17 直接除） | 一致 | denom==0 跳過 contrib（防護偏離，優先修） |
| B061 | 1881 | cur%img.width（air flood） | width>0；compMap 大小=label.size() 假設 W*H（B139） | 一致 | 無 |
| B062 | 1899 | mid=(a+b)/2 | chain 首段整數座標，有限 | 一致 | 無 |
| B063 | 1908,1912 | compMap[py*W+px]、airRegions[cId] | px,py 已界檢；cId=-1 或 <airRegions.size() | 一致 | 無 |
| B064 | 1950 | cellKey ((cx+100000)<<32)|(uint)(cy+100000) | cx<-100000（x<-200000）負數左移 UB（理論，座標飛出）；cx 近 INT_MAX 加法溢位（cast 已 UB B065） | 錯誤-防護 | 改 uint64_t 轉換後 shift |
| B065 | 1953-1956,1968-1971 | ★ (int)floor(coord/cellSize) ×8（detectAnti） | coord NaN（B048）或 |coord|>2^31（CG 大跳步）→float→int UB；dll 同類 cast 無防護 | 一致 | isfinite+clamp 後 cast（防護，優先修） |
| B066 | 1957,1972 | x1-x0>64 退化處理 | x0,x1 為 UB cast 結果時差亦 UB；正常座標差≤段長/2+1 | 一致 | 隨 B065 |
| B067 | 1994 | varId[sg->ci][(sg->i+1)%n] | n=pts.size()≥2，i<segCount≤n | 一致 | 無 |
| B068 | 2063-2066 | angular: cosT=dot/(l1*l2)、sqrt(max(0,2-2cosT+.001)) | l1/l2<1e-12 回 0（dll L12766-12774 無零守衛、單位化除零、sqrt 負走 assert 樁 sub_36C9C2FB0）；cosT>1 時 max 保護 sqrt；l 巨大 dot/l1l2=inf/inf=NaN→max(0,NaN)=0 吞掉 | 錯誤-絕對 | 明標偏離保留（防護）；或照原版傳播 NaN 不建議 |
| B069 | 2079-2080,2206-2207 | prior/anti ip/in 索引 | closed 取模、open i∈[1,n-2]/idx 內部點或 clamp [0,n-1] | 一致 | 無 |
| B070 | 2111,2193,2230 | 數值梯度 /(2eps)，eps=1e-6 常數 | 分母常數；ep/em NaN 時梯度 NaN 傳播（B048 鏈源頭之一） | 一致 | 無 |
| B071 | 2130-2135 | meas type2 coef=2(1-0.7/len) | len>0.7 守衛；len=inf coef=2，梯度 2*dx=inf | 一致 | 無 |
| B072 | 2175 | signedArea pointAt((i+1)%n) | segCount>0→n≥2 | 一致 | 無 |
| B073 | 2266 | iter%10 | 常數模數 | 一致 | 無 |
| B074 | 2283 | pt wrap ((idx%n)+n)%n | n>6 守衛（L2279） | 一致 | 無 |
| B075 | 2293-2296 | puncture u=(b-a)/edgeLen，edgeLen>0 守衛 | 零長邊零向量（audit2 B#20 證據）；edgeLen=inf→u=NaN | 一致 | 無 |
| B076 | 2322,2330,2332 | mean4=f0/4、mean3=f2/3、var3=sq3/3-mean3² | 常數分母 | 一致 | 無 |
| B077 | 2326,2333 | sqrt(var4)/sqrt(var3)，var<0 留負值不開根 | dll L15198/L15269 var<0 走 assert 樁後 sqrt 不執行、值留 var，同行為 | 一致 | 無 |
| B078 | 2372-2381 | fit t[i]=cum[i]/total，total==0→1 | dll blackbox L==0 取 1 防除零確定；total NaN（pts NaN）t NaN→sse NaN，metric 比較全假不合併 | 一致 | 無 |
| B079 | 2384 | m<=2 用 t[0] | m∈{1,2} t 大小 m≥1 | 一致 | 無 |
| B080 | 2401 | q1=rhs/A，A=1e-5+Σbasis² | A≥1e-5；rhs NaN 時 q1 NaN | 一致 | 無 |
| B081 | 2410-2411 | (2.0/3.0) 常數 | 無風險 | 一致 | 無 |
| B082 | 2430-2436 | c1/c2 除 det，|det|>1e-18 守衛 | M 為 PSD+1e-5I，det 理論≥~1e-10，守衛幾乎不觸發；det 恰大於門檻時 c 巨大→writer sanitize 夾 1e15（B173） | 一致 | 無 |
| B083 | 2470 | cos(cornerDeg*PI/180) | ★CLI --corner nan/inf→cos=NaN，corner 判定假，退化為距離抽稀，不崩 | 錯誤-防護 | CLI 驗證有限 |
| B084 | 2474 | dot/(l1*l2) 守衛 l1,l2>1e-9 | 同 B068 溢位情形需座標 ~1e154，不可達（pts 來自平滑） | 一致 | 無 |
| B085 | 2487 | fit cache key ((long long)a<<32)|(uint)b | a,b∈[0,n) 非負，shift 安全 | 一致 | 無 |
| B086 | 2511-2512 | exp(log(statThresh/statInitial)/(maxIter*0.5)) | 守衛 maxIter>0、initial>0；thresh≤0（ep 公開/GUI 映射恆正）→log(≤0)=NaN/-inf→factor NaN/0→thresh NaN 後 metric<thresh 全假不合併；dll 同式無守衛（blackbox factor 確定） | 一致 | thresh>0 一併守衛（防護） |
| B087 | 2546 | pts[f.end] | frag end∈[1,n-1] 不變量（swap 長度守衛 L2532/2534） | 一致 | 無 |
| B088 | 2556-2558 | reversedSegs segs[i]、segs[i-1] | i 逆序範圍內，i==0 用 fitStart | 一致 | 無 |
| B089 | engine.h:29 | Image::at pixels[y*width+x] 無界檢 | 全引擎索引安全根基；呼叫端多已 clamp/迴圈界檢，例外 B139/B108 | 查不到 | 入口驗證 pixels.size()（B139） |
| B090 | 69-85 | computeEdgeImage bytes[y*W+x]、px() 鏡射 clamp | W/H=1 時 W-2=-1 再 clamp 0 安全；W 或 H≤0 時 assign((size_t)W*H) 巨大配置 throw（呼叫端守衛） | 一致 | 無 |
| B091 | 98-104 | QP r.w[0]、colors[0]（n==1） | n 守衛分支 | 一致 | 無 |
| B092 | 126-163 | QP A[i][j]/M[row][col]/active[k] 索引 | i,j<n，active 元素<n，M 大小 N=n+m，n+1+k<N | 一致 | 無 |
| B093 | 180-198 | medianFilter vals[ch][4]、img.at clamp、pixels[y*W+x] | 3x3 固定 n=9；W/H≤0 迴圈不跑；pixels 不足時 at 越界（B139） | 一致 | 隨 B139 |
| B094 | 213-248 | histogramPeaks bins[r][g][b][a]、鄰居界檢 | r,g,b,a<nb≤16，鄰居 nr 等界檢後存取；thread_local bins 512KB 靜態 | 一致 | 無 |
| B095 | 222 | bins[c.r>>shift]... shift∈{4,5} | uint8 右移結果<16/<8 | 一致 | 無 |
| B096 | 295 | peaks[i] i<peaks.size() 守衛 | 不足 PRNG 填 | 一致 | 無 |
| B097 | 313-356 | ctr/assign/sum/sw/clusterW/lastSw 索引 k 範圍 | k≥1 呼叫端保證（auto 2..12、findPalette max(1)）；k≤0 內部函式 vector(k) 巨大配置，外部不可達 | 一致 | 無 |
| B098 | 368-428 | lab/mask[i+1/i+W/i+W+1]、ids[9]、ctr[lab[i]]、ctr[assign[ei]] | 2x2 迴圈 x+1<W,y+1<H；i+W+1<W*H；nIds<9 守衛；lab 值=assign∈[0,k) | 一致 | 無 |
| B099 | 413-414 | idsKey nIds<<36、(ids[j]&15)<<(4j) | j<9 位移<36；k>16 時 cache 停用，&15 碰撞不使用 | 一致 | 無 |
| B100 | 488-537 | cands[k] k=2..12、f[索引]≤61、arr[13]、ranks[k] | f[62] 內；rankPairs topK[4] arr 大小 13 | 一致 | 無 |
| B101 | 520 | f[37]=peaks.back() 空守衛 ?0: | dll 空陣列 UB（註解明示），產品保護偏離 | 錯誤-防護 | 保留防護 |
| B102 | 582-648 | quadTree seg[]/out[]/stack、setId 界檢 | setId 逐格界檢；compute x>=W||y>=H 回空；seg 值 compact 後 <N | 一致 | 無 |
| B103 | 658-737 | diagonalExtrusions idAt 界檢、idmap[cand] | cand 座標在 2x2 塊內；idmap 大小假設 W*H（呼叫端 segment/subPixel 保證） | 一致 | 無 |
| B104 | 743-763 | segmentPixels palLab[pi]、palette[pi]、label[i] | palette 空先回；i<pixels.size()，label 大小 W*H 假設 pixels 足量（B139） | 一致 | 隨 B139 |
| B105 | 790-800 | stats[seg[i]]，maxId 由 seg 最大值+1 | seg compact id≥0（透明 -1 跳過）；stats 大小 maxId | 一致 | 無 |
| B106 | 806-820 | redirect[root] resolve 路徑壓縮 | redirect 值恆為合法 id（mergeSegs survivor/absorbed 皆現存段）；無環（absorbed 指向 survivor，survivor 後被併時鏈向前） | 一致 | 無 |
| B107 | 822-837 | mergeSegs/swapPix stats[survivor/absorbed/from/to] | id 來源同 B106；swap 後空段 n=0 但無像素指向 | 一致 | 無 |
| B108 | 840-862 | renumberStats nseg/seg[ni]/resolve(seg[ni]) | ni 界檢；seg[ni]≥0 才 resolve | 一致 | 無 |
| B109 | 872-957 | consider/mergeAndSwapLoop seg[ni]、stats[center/neigh]、segLabel[resolve] | ni 界檢；segLabel 大小=stats，resolve 值<stats.size()（renumber 後 redirect 重建） | 一致 | 無 |
| B110 | 968-1168 | subPixel comp/label/members/palette 索引 | label 值界檢 palette（L1063/1109 前、neigh nl 界檢）；members[0] 非空（建構即 push）；★label.size() 與 img.pixels 假設 W*H，vectorize 保證、公開 API 不保證（B139） | 一致 | 隨 B139 |
| B111 | 1065,1150 | label[comps[].members[0]] | members 非空不變量 | 一致 | 無 |
| B112 | 1120-1145 | ids[9]、palette[ids[j]] | nIds<9 守衛，ids 值已界檢 palette | 一致 | 無 |
| B113 | 1200-1300 | buildChains lab() 界檢、units[]、atVertex[] | lab 出界回 -1；cand 來自 atVertex 合法 unit id；chain pts≥2/closed≥4 才收 | 一致 | 無 |
| B114 | 1210 | vkey y*(W+1)+x long long | W,H 為 int，乘積 <2^62（記憶體先爆） | 一致 | 無 |
| B115 | 1337-1450 | doCG x/g/d[i]、evalAt xt[i] | i<n=x.size()；n=0 先回（dll exit，偏離防護） | 錯誤-防護 | 保留防護 |
| B116 | 1495-1610 | gm cells[j*W+i] push 界檢、ang/cum[i] | push i,j 界檢；cells 大小 W*H，label[idx] 假設 label 大小 W*H（B139） | 一致 | 隨 B139 |
| B117 | 1525-1545 | dropEdge 起訖 (int)floor(p0)/(int)p1 | ★p NaN/巨大→UB，同 B065；正常平滑座標在圖附近 | 一致 | cast 前 clamp（防護） |
| B118 | 1645-1665 | insertCorners (int)floor(s0)/(int)ceil(s1) 迴圈 | s∈約[-1,5] 迴圈≤~9 次；s NaN（pt NaN）cast UB | 一致 | 隨 B122 |
| B119 | 1700-1830 | fragList/poly/regNodes[reg]/palette[reg] | reg 界檢後存取；cov float 累積 | 一致 | 無 |
| B120 | 1785-1830 | contrib ptAt(chain,e0/e1)、addGrad 索引 | e0<0 回、E crumb e1<0 回；idx 值∈[-1,n) 設計；varId[ci][idx] 在 addGrad 內 idx≥0 | 一致 | 無 |
| B121 | 1835-1865 | smooth varId[ci][i]、vars、x[i*2] | varId 每 chain 大小=n；vars idx<n；x 大小 2*vars | 一致 | 無 |
| B122 | 1860 | pointAt varId[ci][idx]、chains[ci].pts[idx] | 呼叫端 idx 合法（B069/B120）；gm addGrad idx 合法 | 一致 | 無 |
| B123 | 1870-1915 | air comp/compMap/airRegions 索引 | 同 B063；label[i] 迴圈 W*H 假設 label 足量 | 一致 | 隨 B139 |
| B124 | 1935-2000 | detectAnti segs/seen[sj]/varId | sj 來自 grid 合法 si；seen 大小=segs | 一致 | 無 |
| B125 | 2040-2055 | ep 陣列 [phase] phase<3 | phaseEnabled/priorStrengths 等 [3] | 一致 | 無 |
| B126 | 2090-2235 | fg varId/idx3/grad[vid*2+axis] | vid≥0 守衛，vid<vars，grad 大小 2*vars（doCG g 大小 n=2*vars） | 一致 | 無 |
| B127 | 2140-2155 | addGrad varId[ci][idx] | idx 合法（B120） | 一致 | 無 |
| B128 | 2275-2348 | puncture varId[ci][i]、寫回 chains[vars[i].chain].pts[idx] | i<end≤n；vars 不變量 | 一致 | 無 |
| B129 | 2364-2445 | fitBezier pts[first/last/first+1/last-1/first+1+i] | 呼叫端 frag 長≥1（B130）；m≤0 分支 first+1=last、last-1=first 合法；直接呼叫 first==last 會越界，內部不可達 | 一致 | 無 |
| B130 | 2453-2546 | fitChain pts.front/back、thinned.back、frags[i+1] | n<2 先回；thinned 先 push front；掃描 i+2<size 保證 i+1 合法 | 一致 | 無 |
| B131 | 2586,2611 | preset table[type][detail]、cgRestartT[type][i] | type/detail clamp [0,2]，i<3 | 一致 | 無 |
| B132 | 2650-2850 | classify f[0..19]、prof/d/L 陣列、segSum[seg[i]]、center[best]、bins[][] | seg compact≥0；best=-1 守衛後 center[best]（K≥1 因假峰）；profile 迴圈 x∈[2,W-4] 保證 x-2+i 合法；bins 鄰居界檢 L2810 | 一致 | 無 |
| B133 | 2768,2782 | edge.weightAt(i%W,i/W) | W>0（classify 守衛 L2655）、i<N | 一致 | 無 |
| B134 | 2816-2825 | 清峰 bins[r][g][bb][al] clamp [0,15] | round 後 >>4 再 clamp，負值 >>4 後 clamp 0 | 一致 | 無 |
| B135 | 2884-2925 | flattenAlpha pixels 迭代、lround 後 uint8 | a∈[0,1] 混合值∈[0,255]；mode 界檢 | 一致 | 無 |
| B136 | 2940-3075 | assemble area[l] 界檢、order、uses、chains[u.chain].pts front/back、label 邊框 | l 界檢；chains pts≥2；★label 大小假設 W*H（vectorize/FromLabels 保證）；palette[idx] idx<order 大小=palette | 一致 | 無 |
| B137 | 3005-3045 | 方向取樣 pts[k] while 守衛 k+1<m/k>0 | m≥2 守衛 | 一致 | 無 |
| B138 | 3065 | (img.width+img.height)/2 | W+H int 溢位需 W,H~2^30（理論） | 錯誤-防護 | 改 long long（順手） |
| B139 | 3085-3125 | vectorize/FromLabels 入口 | ★vectorize 只檢 W/H>0 不檢 pixels.size()≥W*H；FromLabels 檢 labels 大小不檢 pixels；pixels 不足→median/edge/gm at() 越界 UB。loader 保證，公開 API 可達 | 錯誤-防護 | 兩入口加 pixels 大小檢（優先修） |
| B140 | 3095-3100 | noiseOrder min(3,noiseOrder) 迴圈 | noiseOrder 負→迴圈不跑；preset 0..3 | 一致 | 無 |
| B141 | 3138-3145 | sanitizeCoord NaN→0、clamp ±1e15 | inf→±1e15；writer 全座標經 f2/real/TX/TY（B173） | 錯誤-防護 | 刻意防護保留（原版印 nan/inf） |
| B142 | 3149-3220 | imSizeOf isfinite 守衛、mx clamp 1e9、(int)floor(mx+.5) | cast 安全；只看 start/p 不看 c1/c2，控制點巨大不影響尺寸（座標仍夾 1e15 輸出） | 錯誤-防護 | 保留；可納 c1/c2（行為變更需證據） |
| B143 | 3224-3245 | subPathSignedArea sanitize 後累積 | seg.c1/c2 NaN/Inf 在貝茲式 0*inf=NaN→add sanitize→0，面積有限但錯誤；sum 溢位需座標 1e15 平方=1e30 有限 | 一致 | 無 |
| B144 | 3248-3270 | pointInSubPath poly[j] j=size-1、除 (b.y-a.y) | poly≥1（start）；除法在 (a.y>pt.y)!=(b.y>pt.y) 短路後，分母非零；pt NaN 比較全假回 false | 一致 | 無 |
| B145 | 3248-3285 | splitRegions areas[i]/regions[best]/cp.subs[oi] | oi=regionOuterIdx[k]，L3275 if(oi<0) continue 已守衛零面積 region；best 為 regions 索引合法 | 一致 | 無 |
| B146 | 3300-3301 | buildGroups key shift r<<24 等 | uint32 shift 安全 | 一致 | 無 |
| B147 | 3315-3330 | f2/rgb3/hexRgb snprintf buf | sanitize 後 %.2f ≤18 字元 buf64；rgb 通道 uint8 | 一致 | 無 |
| B148 | 3360,3520 | alpha/255.0 | 常數分母 | 一致 | 無 |
| B149 | 3407 | EPS X=x*imW/imW，imW 守衛 | x NaN/inf→f2 sanitize；imW=0 回 x | 一致 | 無 |
| B150 | 3445-3545 | PDF offsets[n] n∈{1..8}、obj 編號 | offsets[9] 內；alpha 集合迭代 | 一致 | 無 |
| B151 | 3636-3637 | DXF TX/TY /72 | 常數分母，sanitize 先行 | 一致 | 無 |
| B152 | 3645-3660 | DXF real() t.back() | t 非空（%.16lf 恆有字元）；pop 迴圈 size>1 守衛 | 一致 | 無 |
| B153 | 3670-3680 | numShapes padWidth n/=10 迴圈 | n≥0；countShapes int 累積溢位理論（B146） | 一致 | 無 |
| B154 | 3800-3900 | DXF hBlock[i]/hLayout[layoutHandleIdx[li]]/keep[k] | i<3；layoutHandleIdx 值域需複核（常數表）；keep 元素∈[0,29] pts[30] 內 | 查不到 | 複核 layoutHandleIdx 常數 |
| B155 | 3882-3895 | DXF 攤平 t=i/29、pts[i-1/i-2]、accum | i∈[2,30)；座標 NaN→accum NaN 不 keep，writeLine sanitize→0 | 一致 | 無 |
| B156 | 277,373,411,495,748,2746 | colorKey (uint32 a<<24)|(r<<16)|(g<<8)|b 多處 | uint32 shift 24 安全，無符號溢位定義明確 | 一致 | 無 |
| B157 | 287 | kv.first>>16/>>8/>>24 後 uint8 截斷 | 還原通道正確 | 一致 | 無 |
| B158 | 587 | quadTree nextId=W*H int | ★◐ W*H>2^31 signed overflow UB；loader 無尺寸上限，記憶體先爆（pixels 8GB+）理論可達 | 錯誤-防護 | nextId 改 long long 或入口限 N<2^31 |
| B159 | 636,848,1019,1881 | stack push (int)i、cur%W | ◐ i≥2^31 截斷負值→cur%W 負→索引越界，同 B158 條件 | 錯誤-防護 | stack 改 size_t 或限 N |
| B160 | 800-837 | SegStat n int 累加/merge A.n+=B.n | ◐ 段像素 >2^31 溢位，同條件 | 錯誤-防護 | 同 B141 |
| B161 | 1060 | seenStamp int ++ 每 comp | ◐ comps 數近 2^31 溢位，同條件；每 pass 重置 | 錯誤-防護 | 同 B141 |
| B162 | 1450-1500 | gm cells vector(W*H) 配置 | ◐ 巨大圖 bad_alloc 未捕捉→terminate；dll 同無防護證據 | 查不到 | 入口尺寸上限一併處理 |
| B163 | 1855,2348 | vars.size()*2 配置、vid*2+axis int | ◐ vars 近 2^30 vid*2 溢位，同 B158 條件 | 錯誤-防護 | 同 B141 |
| B164 | 2948-3075 | nodeCount/regionCount int += | ◐ segs 總數 >2^31 理論 | 錯誤-防護 | 同 B141 |
| B165 | 582-625 | quadTree compute 遞迴 | 深度固定 16→8→4→2→1 共 5 層，分支總節點 341/block，無爆棧 | 一致 | 無 |
| B166 | 806-813 | resolve 迭代非遞迴 | 鏈長≤段數，路徑壓縮 | 一致 | 無 |
| B167 | 全域 | 其他遞迴搜尋 | engine.cpp 無其他自我遞迴（flood/buildChains/CG/fit 皆迭代或有界迴圈）；DDA guard 100000 上限 L1545 | 一致 | 無 |
| B168 | 1545 | DDA guard<100000 靜默截斷 | 正常段長≤圖對角，穿越數≤W+H；座標巨大/NaN 時截斷後終點照投，coverage 壞像素排除 | 一致 | 無 |
| B169 | 1645-1665 | insertCorners 迴圈次數 | s 正常範圍 ≤~9；s 巨大（pt 遠離 cell）cs 迴圈可達 hi-floor(s0) 大值→cornerCrumb 爆量配置；pt 來自平滑近圖面，實務不可達 | 查不到 | cs 次數 clamp ≤8（防護） |
| B170 | 1957 | detectAnti grid 配對量 | cellSize=2，段長退化只入一格；正常段入格數≤~段長，配對 seen 去重 | 一致 | 無 |
| B171 | 2515-2540 | fitChain frags.erase 迴圈 | 每輪 i 遞增或合併後 ++i，maxIter 有界；cache 無上限（frag 對數 O(n²) 理論，thinned 後 n 有限） | 一致 | 無 |
| B172 | 3089-3130 | NaN 來源總匯：smooth/lambda/corner CLI nan/inf、gm denom、CG beta | ★CLI atof 接受 nan/inf 字串（main_cli L24-26 無驗證）；GUI slider 有界不可達 | 錯誤-防護 | CLI 參數 isfinite 驗證（優先修） |
| B173 | 3138-3660 | NaN/Inf→writer 全路徑 | f2/real/TX/TY 皆 sanitize；EPS Y=imH-y、AI/PDF 同經 f2；SVG start/seg 經 f2；DXF writeLine/Spline 經 TX/TY+real；imSize isfinite 守衛。結論：writer 不輸出 nan/inf 字串，代價座標變 0/±1e15 形狀損壞但檔案合法 | 錯誤-防護 | 刻意防護保留 |
| B174 | 3224-3270 | NaN→splitRegions 面積/pointIn | 面積 sanitize 有限；NaN 座標子路徑面積趨 0→零面積 region→觸發 B145 oi=-1 路徑 | 一致 | 隨 B145 修 |
| B175 | 2650-2850 | NaN→classify 特徵 | 輸入 uint8 像素，特徵全有限；f15/f16 sw≥1e-6 守衛 L2785 分母 | 一致 | 無 |
| B176 | 484-537 | NaN→palette 決策 | T/logCost/score 有限（preset）；f38-48 NaN 惰性（B019） | 一致 | 無 |
| B177 | 739-965 | NaN→segment | palette uint8、mean 有限、metric 有限；lambda NaN（CLI --lambda nan）factor 守衛→1，lambda=min(NaN,..)=NaN，merge 判定全假只 swap，不崩 | 錯誤-防護 | 隨 B172 CLI 驗證 |
| B178 | 1835-2350 | NaN→smooth 寫回 pts | ★B048/B060 鏈使 pts NaN，fit sse NaN、segs 控制點 NaN，writer sanitize；assemble hypot(NaN)<0.01 假、找下一鏈全假，路徑截斷但不崩（除 B065 UB cast 在 smooth 內先發生） | 一致 | 修 B048/B060/B065 源頭 |
| B179 | 全域 | int 除法總覽 | 整數除法僅：256/nb、size/2、cur/W、中點/2、(W+H)/2、i/29.0(double)、n/=10、i%W/i/W(classify long long)；分母皆守衛或常數，無 int 除零 | 一致 | 無 |
| B180 | 全域 | sqrt 總覽（8 處） | L84 S≥0、L2066 max 保護、L2326/2333 var<0 不開、L2669/2670 平方和/N、L2742 sqrt(N) N>0、L2816 pixelCost≥0；無 sqrt 負實數路徑 | 一致 | 無 |
| B181 | 全域 | log/exp/pow 總覽 | log10 L431、log L869/L2511、exp 同、pow L30/L574-576；非正 log 僅 ep/CLI 異常參數（B032/B086） | 一致 | 隨參數驗證 |
| B182 | 全域 | atan2/trig 總覽 | atan2 L1599 一處、cos L2470 一處；無 asin/acos/tan | 一致 | 無 |

## 真正可達 bug（★）與可修清單（依優先序）

1. **B060+B048+B065/B117 NaN 鏈**（logo_aa）：gm contrib denom=0（平滑兩點重合）→梯度 NaN→beta/d NaN→blind 步 fNew=NaN 不大於 fOld 被接受→x=NaN→detectAnti/gm (int)floor(NaN) UB。原版同病（dll computePartialGradients 無守衛、blind 嚴格大於），防護偏離修三處任一可斷鏈，建議全修：denom==0 跳過、fNew 非有限回退、cast 前 isfinite+clamp。
2. **B172/B032/B083 CLI 參數 nan/inf**：--smooth nan/inf 直接餵 B048 鏈；--lambda inf 全合併、nan 只 swap；--corner nan 退化抽稀。修：main_cli atof 後 isfinite 驗證。
3. **B139 入口 pixels 大小未驗證**：vectorize/vectorizeFromLabels 公開 API，pixels 不足 W*H 時 at() 越界。loader 保證故產品路徑不可達，API 層可達。修：兩入口加檢（classify 已有同檢可抄）。
4. **B042/B043/B050 CG eps=0/beta NaN**：梯度 inf/NaN 時 eps=0、a=NaN 靜默不動（不崩），beta NaN 使 d NaN。修：eps 下限、beta 非有限重置。
5. **B018 rankPairs comparator**：score NaN 時 sort UB（需 ep 異常參數）。修：NaN 排序鍵視為 +inf。
6. 理論項 B158-B164（>2^31 像素 int 溢位/截斷）：loader 無尺寸上限但記憶體先爆；入口加 N 上限可一併解。
7. 順手項 B027/B138 中點與 W+H 溢位改 long long；B064 cellKey 負 shift 改 uint64。

## 無害可達（○）
- B019 單色圖 f38..f48=NaN（照抄原版，下游不讀）。
- B173 writer sanitize：NaN/Inf 座標輸出 0/±1e15，五格式不出現 nan/inf 字串，檔案合法、形狀損壞。

## 結論
常數分母、守衛分母、sqrt/log 定義域在 preset 參數下全數安全；索引不變量（段 id、frag 長、palette 界檢、chain pts 長）完整，索引越界無實質案例（B145 oi<0 已守衛）。數值風險集中在 NaN 注入點（gm denom、CLI 參數）與 CG 對 NaN 的接受語意，writer 末端已有 sanitize 兜底。

