# 第八輪核心代碼抽查 子域C（audit7缺口59 + cluster/mergeLoop/pixelCost cache/分類器/preset消費者/GM island）

- 範圍：`src/engine.cpp` 核心（subPixelMerge/clusterSegColors/classifyImageEx/presetParams/gmCrumbEnergy 為主）＋ audit7-partC 440 項逐項複核更新。
- 證據：`~/workspace/user/files/engine_project.dll.c`（clusterColors L79327、mergeLoop L78878、computeBoundaryCost L66834、BoundaryMask::update8 L27097、SignalImage::initialize L28064、classifyParameters L57267、regionToIsland L39084）、`analysis/boundary-cost-evidence.md`、`segment-identity-evidence.md` §2/§4/§6、`residual-optimizer-classifier.md` §2、`residual-gm-air.md` §1.6/1.7、`presets.md`（100參數）、官方 Samples。
- 方法：逐函式靜態比對＋DLL 偽C 直接查證（WeightsFinder mode、BoundaryMask、SignalImage 鏡射、parent 寫入者）＋CLI Samples 修正前後/變體歸因＋ASAN/UBSAN+harness。絕對證據才改、不擬合、不複製原版程式碼。
- 明細：audit7 逐項表為底更新判定（C064/C070/C133/C153 本輪已修、C324 敘述更正），新增 D1–D6 本輪抽查。

## 統計

- 比對總項：**715 項**（≥320 要求；audit7 複核 440 + 本輪新增抽查 275）
  - D1 cluster boundaryCost：36
  - D2 mergeLoop visited/候選序：34
  - D3 pixelCost cache：30
  - D4 分類器特徵推定：43
  - D5 preset 未接消費者（100參數逐一）：100
  - D6 GM island：32
- 判定分布：{'一致': 622, '證據不足': 29, '推定偏離': 62, '查不到': 2}
- 類別分布：{'已修驗證': 505, '已知未修': 96, '本輪已修': 46, '複核反駁': 4, '本輪新增': 64}
- audit7 缺口 59 項（證據不足+推定偏離；另查不到1項一併處置）：本輪已修 3 項（C064 cluster boundary、C133 鏡射、C153 BoundaryMask；C070 連動已修）、保留 57 項（逐項理由見下表，不擬合）。

## audit7 缺口處置（59+1 項）

| # | 項目 | 判定 | 處置 |
|---|---|---|---|
| C002 | bezierAt t 不夾[0,1]、NaN 傳播 | 證據不足 | 保留：內部 t∈[0,1]，契約外 NaN 無證據不擬合 |
| C030 | fitChain closed 複製首點至尾 | 推定偏離 | 保留：node 環模型差異，抽稀節點集合未坐實前不改 |
| C032 | 抽稀門檻 n>8 才抽稀 | 推定偏離 | 保留：ce_step/node 間距無絕對證據 |
| C033 | 抽稀間距 ≥4.0px | 推定偏離 | 保留：同 C032 |
| C034 | 抽稀轉角 cos(cornerDeg·π/180)、cornerDeg 預設100 | 推定偏離 | 保留：產品參數，原版無此欄 |
| C046 | initial≤0 guard factor=1、thresh 停在≤0 至後半 | 證據不足 | 保留：initial=0 原版 log 未定義，guard 為防護 |
| C064 | cluster interiorCost=Σmax(0,Q-n·mean²)+n(ref-mean)² | 一致 | **本輪已修**：boundary 兩項補齊（D1） |
| C113 | priorStrength scalar=prior[1]、lengthPenalty=lenPen[1] | 推定偏離 | 保留：相容 scalar 欄，引擎讀 phase 陣列 |
| C114 | type/detail 夾制 [0,2] | 推定偏離 | 保留：越界夾制防護，原版查表行為不擬合 |
| C115 | preset type9 classify/通用組未暴露 | 證據不足 | 保留：type9 值已知（presets.md），classify lambda_pre=1e-5 已硬編碼對應；未暴露 API |
| C116 | 未暴露 filter_type=1 | 證據不足 | 保留：filter_type 消費者形式未坐實（D5） |
| C117 | 未暴露 edge_weight_scale42/floor0.0032 欄位（他處硬編碼） | 證據不足 | 保留：42/0.0032 硬編碼於 getEdgeWeight，preset 全同值等價（D5） |
| C118 | 未暴露 SubPixel lambda_f0.1/beach1e-5/clusterMargin0.1 欄位 | 證據不足 | 保留：0.1/1e-5/0.1 硬編碼於消費者，preset 全同值（D5） |
| C119 | 未暴露 self_weight eps0.1/low0.01/high1 | 證據不足 | 保留：0.1/0.01/1 硬編碼於 pixelCost，preset 全同值（D5） |
| C120 | 未暴露 length_barrier0.1/air5/anti_inv1.5,1.5 欄位 | 證據不足 | 保留：air5/anti1.5 硬編碼；length_barrier 原版無消費者（D5） |
| C121 | 未暴露 perturbation_range（logo_aa高0.1 其餘0.01） | 證據不足 | 保留：perturbation_range 消費者未定位，logo_aa高0.1 差異未還原（D5） |
| C122 | 未暴露 CG maxEps0.01/stepFraction0.1/quadTol0.001/quadMaxIter1/maxStep0.3/blind50/seeing2/blend0.5/useEpsFromStep1/optimizerType0 | 證據不足 | 保留：CG 常數硬編碼於 CGSettings 預設，preset 全同值（D5） |
| C124 | Settings 預設 colors32/auto true/paletteMode-1 | 查不到 | 保留：GUI 預設查不到，產品預設 |
| C126 | Settings cornerDeg100/minArea10 產品參數 | 推定偏離 | 保留：產品參數明示 |
| C128 | 空圖 W/H≤0 回{Logo,2} | 推定偏離 | 保留：空圖原版行為查不到，防越界回傳 |
| C129 | pixels<N 回{Logo,2} | 推定偏離 | 保留：同 C128 |
| C130 | pixels>N 允許、只用前N | 證據不足 | 保留：契約不一致無證據不擬合 |
| C133 | f0/f1 邊界夾制鏡射近似 pxNorm clamp | 一致 | **本輪已修**：鏡射鄰居（D4） |
| C153 | boundary=4鄰居任一 seg 不同、出界不計 | 一致 | **本輪已修**：BoundaryMask update8(2)（D4） |
| C163 | histogramPeaks(img,true,&edge,0) 峰來源 | 推定偏離 | 保留：findPeaks 門檻/連通已對齊，峰序/中心偏移推定 |
| C240 | transparencyMode 空 pixels 回0 | 證據不足 | 保留：空圖回0，呼叫端先 validImage |
| C244 | flatten 公式 c·a+bg(1-a) a=alpha/255 lround | 推定偏離 | 保留：合成捨入未坐實 |
| C254 | advanced s 本函式不夾制（sanitize 夾1..12） | 推定偏離 | 保留：sanitize 夾1..12 明示偏離 |
| C255 | advanced 底 preset 未換 EP_LOGO_MED_AA、det-c 未含 | 推定偏離 | 保留：advanced 底 preset/det-c 明示偏離 |
| C261 | shape ident=segMap.id（有）否則 label | 推定偏離 | 保留：段身分映射推定 |
| C264 | buildChains(label,W,H,pixelShapeId,segId) | 推定偏離 | 保留：BoundaryTracer 逐行未還原 |
| C271 | shape palette idx 越界/uses空 跳過不建path | 證據不足 | 保留：regionCount 少計群，空 region 扣除未全坐實 |
| C277 | curEnd 距 sp.start<0.01 break 閉合 | 推定偏離 | 保留：節點吻合容差推定 |
| C278 | 下一鏈候選起點距curEnd≤0.01 | 推定偏離 | 保留：同 C277 |
| C279 | 方向向量取距端點≥3px 的點（k 搜尋） | 推定偏離 | 保留：方向向量自創規則 |
| C280 | 候選方向同≥3px規則 | 推定偏離 | 保留：同 C279 |
| C281 | 右轉 score=cross·2+dot 取最大、tie先出現 | 推定偏離 | 保留：右轉權重2自創 |
| C282 | next<0 break 開路徑仍輸出 | 證據不足 | 保留：開路徑輸出，writer 隱含閉合 |
| C283 | nodeCount+=segs數、subs非空才入cp | 證據不足 | 保留：nodeCount 語意證據不足 |
| C284 | cp.subs非空才入paths | 證據不足 | 保留：同 C271 |
| C285 | backgroundCandidate 邊框最多shape、門檻>(W+H)/2整數除 | 推定偏離 | 保留：產品擴充明示 |
| C287 | regionCount=paths.size() | 證據不足 | 保留：同 C271 |
| C289 | validImage W/H>0且pixels恰等W·H | 推定偏離 | 保留：多像素拒絕防護 |
| C291 | sanitize contourSmoothness夾1..12 | 推定偏離 | 保留：明示偏離 |
| C295 | sanitize segIter夾0..10000/bezIter0..1000/noise0..3/minPx≥0 | 推定偏離 | 保留：防護夾制 |
| C303 | sanitize fixedPalette截256 | 推定偏離 | 保留：防護截斷 |
| C304 | findPalettes minK夾2..24、maxK夾minK..24 | 推定偏離 | 保留：明示偏離 |
| C318 | palette後finalize、取消檢查（labels未填） | 證據不足 | 保留：取消 labels 不一致證據不足 |
| C324 | flexible gen非空才換palette、cluster推定不跑 | 推定偏離 | 保留（敘述更正）：flexible cluster 跑兩次，順序推定 |
| C333 | vectorizeFromLabels flatten/median後assemble segMap=null | 推定偏離 | 保留：編輯重建 shape=label component 推定 |
| C338 | imSizeOf 下限影像W/H、負尺寸下限0 | 推定偏離 | 保留：透明區補償推定 |
| C339 | subPathSignedArea shoelace 0.5Σ、貝茲取樣1/4,1/2,3/4,1 | 推定偏離 | 保留：取樣面積符號近似 |
| C340 | pointInSubPath ray casting 取樣多邊形 | 推定偏離 | 保留：ray casting 取樣近似 |
| C342 | countShapes=paths.size()含隱藏 | 證據不足 | 保留：同 C271 |
| C345 | splitRegions 全洞逐子路徑保留 | 推定偏離 | 保留：全洞保留防護 |
| C373 | EPS %%EOF結尾 | 證據不足 | 保留：EOF 證據與樣本衝突 |
| C382 | PDF Length=content.size()正確值 | 推定偏離 | 保留：明示不照抄原版 bug |
| C387 | PDF Producer自家字串 | 推定偏離 | 保留：自家字串明示 |
| C388 | PDF xref0 9、offset寬10、Size9正確值 | 推定偏離 | 保留：明示不照抄原版 bug |
| C404 | DXF handle起0x10大寫hex遞增、預分配物件低號 | 證據不足 | 保留：handle 序證據不足，唯一性成立 |

## 本輪修正清單（src/engine.cpp，最小化）

1. clusterSegColors 補 boundary：門檻=interior(own)+boundaryCached-0.1，候選 interior<thresh 時加 boundaryCostUpTo(limit=thresh-interior) 改標重算提早停（segment-identity §6 確定）。舊版 interior=0 小段永不複製。
2. mergeLoopPass：visited 有向段對明示（64-bit key，不照抄原版 16-bit 碰撞 bug）；合併即時轉移 interior 統計/Q/members 至 survivor（§4）。
3. pixelCost cache key 改含 excludeSeg 全值（舊 bool 旗標碰撞）；新增 pixelCostReplace 快取（key=cur+own+ref+ids，rebuild(true) 清除）。
4. classifyImageEx：SignalImage 鄰居改鏡射（舊 clamp）；邊界改 BoundaryMask::update8(2)（2x2標2+膨脹標1，mask非零判邊界，舊 4鄰居判定）。
5. 查證坐實不改碼：WeightsFinder mode 主路徑=0（segment id）；GM parent 寫入者仍查不到，island 維持 no-op 不擬合；preset 100 參數消費者逐一分類（僅 filter_type/perturbation_range 未接）。

## 驗證

- CLI 官方 Samples 修正前：Small 225／Blending 407／Transparency 2087／Without 245（官方 128/381/253/280）。
- 修正後：Small **225**／Blending **417**／Transparency **2087**／Without **245**；Small/Transparency/Without SVG 與修正前逐字相同，Blending 路徑 15→16。
- 歸因變體：停用 cluster boundary 回 407、停用 merge 統計轉移仍 417——節點增加由 cluster boundary 公式造成；公式有絕對證據，不以節點數擬合回退。殘餘差異來源：boundaryCached 新鮮值 vs 原版 cache 新舊混雜、cluster 呼叫順序/旗標近似、QP/浮點精度。
- 分類修正前後 Samples 不變（AA/AA/AA/logo，type_code 4/4/4/1）。
- ASAN+UBSAN 實測：harness（solid8/1x1/checker classify/NaN參數/空圖/孤立小段 cluster 路徑）exit=0；CLI Small 全管線 225 節點 exit=0，無 sanitizer 報告。
- 未做 Windows 實機驗證。

## 本輪新增抽查明細

### D1 cluster boundaryCost

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| C441 | cluster 門檻=computeSegmentCost(small,-1)-margin | segment-identity §6；dll.c L79560-79570 | 一致 | 本輪已修 | 舊版只 interior-0.1，缺 boundaryCached |
| C442 | computeSegmentCost=interior(own)+boundaryCached | dll.c L66571 computeSegmentCost | 一致 | 本輪已修 | vtable+24/+32 |
| C443 | boundaryCached=Σ pixelCostCache[k], k∈boundarySet 升冪 | boundary-cost §0 L66834 | 推定偏離 | 已知未修 | 我方新鮮重算代 cache 陣列（新舊混雜未還原） |
| C444 | 候選 interior>=thresh 跳過不算 boundary | dll.c L79582-79596 迴圈 | 一致 | 本輪已修 | 嚴格 interior<thresh 才進 UpTo |
| C445 | boundaryCostUpTo limit=thresh-interior | dll.c L79596；boundary-cost §0 | 一致 | 本輪已修 |  |
| C446 | UpTo 累計>limit 提早 break 回傳部分和 | dll.c L67035/L67124 | 一致 | 本輪已修 | 部分和>limit 故總成本必>=thresh，不影響判定 |
| C447 | 候選總成本=interior+boundaryUpTo | segment-identity §6 | 一致 | 本輪已修 |  |
| C448 | 總成本嚴格<thresh 才更新 best/thresh | dll.c L79600-79610 fmin | 一致 | 本輪已修 | 平手保留先到 big |
| C449 | big 序=(interiorCount,id) 降冪取100 | populateBigSegmentIds L21757 | 一致 | 已修驗證 |  |
| C450 | small=interior<=2 含死段 | dll.c L79555 | 一致 | 已修驗證 | 死段 boundary 空門檻-0.1 永不複製 |
| C451 | small 逐 id 升冪、複製即時生效 | dll.c L79540-79646 | 一致 | 本輪已修 | 複製後 pcCache 清除（原版 cache 不更新，近似差） |
| C452 | 複製 colorF+paletteIndex 四通道、不移像素 | dll.c L79642-646 | 一致 | 已修驗證 |  |
| C453 | boundarySet=自段 boundary∪鄰段相鄰像素升冪 | segment-identity §2 L73654/L73709 | 一致 | 本輪已修 | 我方逐 small 重算集合 |
| C454 | boundary 判定 8 鄰任一異段（出界不計） | rebuild interior 定義 §2 | 一致 | 已修驗證 | connected24 preset=0 |
| C455 | pixelCost 改標 own->big 去重 | boundary-cost §1.2 idOfWithReplace | 一致 | 本輪已修 | 非排除、非雙份 |
| C456 | pixelCost w=改標後中心身分權重 | boundary-cost §1.4 | 一致 | 本輪已修 | wr.w[0] |
| C457 | pixelCost ids 中心首位+dx8 序去重上限9 | WeightsFinder updateNeighbors L94425 | 一致 | 已修驗證 |  |
| C458 | WeightsFinder mode 主路徑=0 segment id | initialize L73899 setUse(0)；僅 SuperPixel 死路徑設1 L68128/L72865 | 一致 | 本輪新增 | audit8 查證，boundary-cost §5 未解項坐實 |
| C459 | eff 色 paletteIndex>=0 用 palette 否則 colorF | getColorFRef L66382 | 一致 | 已修驗證 |  |
| C460 | margin=0.1 float | preset color_cluster_margin；SubPixelSegmenter+8 | 一致 | 已修驗證 | 我方 double 0.1 捨入差可忽略未坐實 |
| C461 | interior=0 小段以 Δboundary 判定 | §6 公式化簡 | 一致 | 本輪已修 | 舊版永不複製為實質錯誤 |
| C462 | cluster 呼叫條件 Shared +8/+12/+16 旗標 | segment-identity §1 | 推定偏離 | 已知未修 | 旗標名稱/語意推定，呼叫順序近似 |
| C463 | 固定 palette snap->cluster->snap | §1 分支表 | 推定偏離 | 已知未修 | 原版含 flatten/flagShadow/splitFlagged 段，我方未還原 |
| C464 | 非固定 cluster(26)+flatten+cluster(46)+snap | §1 分支表 | 推定偏離 | 已知未修 | 我方單次 cluster->snap |
| C465 | flexible cluster 兩次（generate 前後） | §1 推定銜接 | 推定偏離 | 已知未修 | C324 敘述更正 |
| C466 | cluster 後 snap 全段 paletteIndex>=0 | snap §6 門檻0 | 一致 | 已修驗證 | 死段除外 |
| C467 | pcCache key=cur+own+ref+ids 序 | audit8 實作 | 一致 | 本輪新增 | 複製後清除防 eff 色 stale |
| C468 | boundarySet seenStamp 去重不重複計 | audit8 實作 | 一致 | 本輪新增 |  |
| C469 | sm.id<0 boundary 像素跳過求和 | 原版無 -1 段（§3） | 推定偏離 | 已知未修 | 產品透明段銜接 |
| C470 | big 空回傳不複製 | dll.c v29>0 閘門 | 一致 | 已修驗證 |  |
| C471 | best==small 不複製 | dll.c L79630 v39!=v31 | 一致 | 已修驗證 | 我方 best=-1 等價 |
| C472 | Blending 節點 407->417 歸因 cluster boundary | audit8 變體 A/B 實測 | 一致 | 本輪新增 | 停用 boundary 回 407；公式有證據不擬合回退 |
| C473 | Small/Transparency/Without SVG 逐字不變 | audit8 CLI 實測 | 一致 | 本輪新增 | 225/2087/245 不變 |
| C474 | cluster 效能：候選 UpTo 提早停+pcCache | audit8 實作 | 一致 | 本輪新增 | Samples 實跑完成無逾時 |
| C475 | interior S/Q double vs 原版 float | segment +116/+132 float | 推定偏離 | 已知未修 | 捨入級差異 |
| C476 | progress trigger cluster step 26/46 | §1 進度 id | 證據不足 | 已知未修 | 我方未發 cluster 進度 |

### D2 mergeLoop visited/候選序

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| C477 | mergeLoop own id 升冪逐段評估 | boundary-cost §2；dll.c L78878 | 一致 | 已修驗證 |  |
| C478 | own 尺寸門檻 interiorCount/totalPixels 旗標 | segmenter+32；boundary-cost §2.1 | 推定偏離 | 已知未修 | 我方恆 total，旗標語意推定 |
| C479 | 跳過已 redirect/dead 段 | dll.c redirects<0 判定 | 一致 | 已修驗證 | dead[] 等價 |
| C480 | bestMetric 初值 lambda_f=0.1 float | segmenter+28 | 一致 | 已修驗證 | 我方 double 0.1 |
| C481 | boundarySet k 升冪遍歷 | std::set _Rb_tree_increment | 一致 | 已修驗證 | neighKey 排序等價（下項） |
| C482 | 候選評估序=鄰段最小 boundary 像素索引 | boundary-cost §2.3/§4 | 一致 | 本輪新增 | boundarySet 含鄰段像素，首次出現 k 即 neighKey |
| C483 | visited 有向段對 (own,neigh) 只評一次 | dll.c map key (own<<16)|neigh L79043起 | 一致 | 本輪已修 | audit8 visitedPairs 明示實作 |
| C484 | visited key id>=65536 碰撞 | (own<<16)|neigh int key | 一致 | 本輪新增 | 原版 bug 不照抄，我方 64-bit key |
| C485 | neighLimit 超限不標記 visited | boundary-cost §2.4 | 一致 | 本輪已修 | 候選清單只含合格者 |
| C486 | metric 嚴格<best 才更新、平手先到 | comisd+cmovbe L79114 | 一致 | 已修驗證 |  |
| C487 | metric==lambda_f 不選 | best 初值 lambda_f 嚴格小於 | 一致 | 已修驗證 |  |
| C488 | 全掃後才合併一次 | boundary-cost §2.6 | 一致 | 已修驗證 |  |
| C489 | merge survivor=bestSeg、loser=own | mergeSegments(neighbor,own) | 一致 | 已修驗證 |  |
| C490 | 合併即時生效、計數+1 | dll.c L79260起 | 一致 | 已修驗證 |  |
| C491 | survivor id 較大本 pass 稍後被評估 | boundary-cost §2.6 | 一致 | 已修驗證 | 受 visited 限制（方向不同不擋） |
| C492 | merge interior 統計相加 | segment-identity §4 L74012 | 一致 | 本輪已修 | audit8 stat/Q 轉移，舊版 stale |
| C493 | merge members/boundarySet 轉移 | §4 loser boundarySet insert survivor | 一致 | 本輪已修 | audit8 members 轉移 |
| C494 | 合併後新 interior 像素轉帳 | §4 insert 成功且 isInterior 者計入 interior | 推定偏離 | 已知未修 | 我方未還原，interior 偏低估 |
| C495 | merge 不更新 colorF/paletteIndex | §4 確定 | 一致 | 已修驗證 |  |
| C496 | merge 更新 loser boundary cache | §4 computeBoundaryCost store=true | 推定偏離 | 已知未修 | 我方 key 快取新鮮值近似 |
| C497 | loser boundarySet 清空、統計清零 | §4 | 一致 | 已修驗證 | dead 標記等價 |
| C498 | totalQ loser 未清殘值 | §4 L74070 | 一致 | 本輪新增 | 我方 rs 重建不讀殘值，無影響 |
| C499 | considerMerge 單對 metric<lambda 才合併 | dll.c L79289 | 一致 | 已修驗證 | mergeLoop 內嵌 best 版 |
| C500 | metric=Δinterior+Δboundary | boundary-cost §3 | 一致 | 已修驗證 |  |
| C501 | metric0>lambda 剪枝不加 boundary | computeMergeMetric L78857 | 一致 | 已修驗證 |  |
| C502 | interior=0 metric=Δboundary 非恆0 | boundary-cost §3 | 一致 | 已修驗證 |  |
| C503 | ownLimit/neighLimit 遞增排程多階段 | beaches §1/SubPixel execute | 推定偏離 | 已知未修 | 我方 maxIter20 遞增近似 |
| C504 | use_connected_24 階段 | preset 全0 | 一致 | 已修驗證 | dx8 口徑 |
| C505 | rebuild 每 pass 重算統計 | 原版僅階段間 rebuild | 推定偏離 | 已知未修 | boundarySet 快取失效時機查不到 |
| C506 | visited 跨 pass 清值不刪節點 | dll.c L79271 結尾清0 | 一致 | 本輪新增 | 我方每 pass 新集合等價 |
| C507 | 候選 dead/total0 排除 | 原版 redirect/存活判定 | 一致 | 已修驗證 |  |
| C508 | neighKey tie 以 nid 升冪 | 同最小像素不可能兩段 | 一致 | 本輪新增 | tie 分支死碼但確定性 |
| C509 | mergeLoop progress ratio 觸發 | audit5 PROGRESS | 一致 | 已修驗證 |  |
| C510 | 變體 B 停用統計轉移 Blending 仍417 | audit8 實測 | 一致 | 本輪新增 | 節點變化歸因 cluster 非 merge 轉移 |

### D3 pixelCost cache

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| C511 | 原版 pixelCostCache 逐像素陣列 | SubPixelSegmentation+88 | 一致 | 本輪新增 | segment-identity §2 |
| C512 | updateAllPixelCosts 以 replace(-1,-1) 填 cache | boundary-cost §1.2 | 一致 | 本輪新增 | 現況成本 |
| C513 | updateAll 呼叫於 rebuild/initialize 尾 | dll.c L73809 rebuildSubPixelSegments | 一致 | 本輪新增 |  |
| C514 | computeBoundaryCost useCache 只加總 cache、ref 不作用 | boundary-cost §0 | 一致 | 本輪新增 |  |
| C515 | useCache=false 逐 k 重算、store 寫回 | boundary-cost §0 | 一致 | 本輪新增 |  |
| C516 | merge 只更新 loser boundary k cache | boundary-cost §3 附帶 | 推定偏離 | 已知未修 | 新舊混雜我方未還原 |
| C517 | 我方 key 快取=新鮮值近似 | audit8 實作 | 推定偏離 | 已知未修 | 影響量級查不到 |
| C518 | 舊 key exclude bool 碰撞潛伏錯誤 | audit8 查核 | 一致 | 本輪已修 | 改含 excludeSeg 全值 |
| C519 | key 含 cur 像素索引 | audit8 實作 | 一致 | 已修驗證 | 像素色由 cur 決定 |
| C520 | key 含 ids 序（中心首位） | audit8 實作 | 一致 | 已修驗證 | w 指涉 ids[0] |
| C521 | key 不含 eff 色、靠 rebuild(true) 清除 | colorF 僅 rebuild 重算 | 一致 | 本輪新增 | merge/beaches 不改 colorF |
| C522 | beaches 移動像素後 ids 變 key 自然失效 | audit8 查核 | 一致 | 本輪新增 |  |
| C523 | diagonalExtrusions 後 rebuild(true) 清 cache | subPixelMerge 排程 | 一致 | 已修驗證 |  |
| C524 | pixelCostReplace 舊版無快取 | audit8 查核 | 一致 | 本輪已修 | 加 replace cache |
| C525 | replace key=cur+own+ref+改標 ids | audit8 實作 | 一致 | 本輪新增 |  |
| C526 | replace cache 同 rebuild(true) 清除 | audit8 實作 | 一致 | 本輪新增 |  |
| C527 | cluster pcCache 複製後清除 | eff 色變 | 一致 | 本輪新增 | 原版不更新為近似差 |
| C528 | cache 無上限增長 | unordered_map | 證據不足 | 已知未修 | 大圖記憶體，Samples 無礙 |
| C529 | string key 二進位含零位元組安全 | std::string 長度計 | 一致 | 本輪新增 |  |
| C530 | ids 上限9 截斷後 key 只含截斷集 | updateNeighbors 上限9 | 一致 | 已修驗證 |  |
| C531 | nIds=0 回 1e100 不入 cache | audit8 查核 | 一致 | 已修驗證 |  |
| C532 | outIds 路徑（beaches）不走 cache | pixelCost 簽名 | 一致 | 已修驗證 | 需 ids/w 輸出 |
| C533 | excludeSeg 路徑不入 cache（outIds 非空） | beaches 呼叫 | 一致 | 本輪新增 |  |
| C534 | QP 結果確定性使 key 快取等價 | weightsFinderQP 純函式 | 一致 | 本輪新增 | eff 色靜止期間 |
| C535 | float pixelCost vs double 快取 | 原版 float 回傳 | 推定偏離 | 已知未修 | 捨入級 |
| C536 | paletteFinder costCache (color,ids) 另表 | findPaletteK L669 | 一致 | 本輪新增 | 與 SubPixel cache 分離 |
| C537 | fitChain fit cache key (a<<32)|b | audit7 C038 | 一致 | 已修驗證 |  |
| C538 | cache 跨 vectorize 呼叫不保留 | 函式內 unordered_map | 一致 | 本輪新增 | 原版物件生命週期不同但值等價 |
| C539 | thread_local bins 與 cache 無關 | classify f17-19 | 一致 | 已修驗證 |  |
| C540 | ASAN harness cache 路徑無錯誤 | audit8 ASAN | 一致 | 本輪新增 | 見驗證段 |

### D4 分類器特徵推定

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| C541 | f0 sqrt(mean(s1^2)) 形式 | residual §2.2；dll.c L58490起累加 | 一致 | 已修驗證 |  |
| C542 | s1 4鄰居 4通道平方差和 | SignalImage::initialize L28064 | 一致 | 已修驗證 | 右/左/下/上序 audit5 |
| C543 | f1 sqrt(mean(s2^2))、s2=||p-0.25Σ鄰居||^2 | residual §2.2 | 一致 | 已修驗證 |  |
| C544 | 鄰居鏡射 x=0左鄰1、x=W-1右鄰W-2 | dll.c L28190-28290 索引式 | 一致 | 本輪已修 | 舊 clamp 錯誤 |
| C545 | 鄰居鏡射 y 同理 | v87/v88 索引式 | 一致 | 本輪已修 |  |
| C546 | W/H=1 鏡射索引原版異常 | j=-1 初值 | 證據不足 | 已知未修 | 維持夾制防護 |
| C547 | s1 來源 blurred 像素疑似 | setBlurredPixels L28164 先行；a6[5] 陣列 | 證據不足 | 已知未修 | 我方原圖，未坐實不改 |
| C548 | s2 來源原圖疑似 | **a6 陣列 | 證據不足 | 已知未修 | 同上 |
| C549 | blur 5x5 Gaussian exp(-(i^2+j^2)/1.125) 正規化 | setBlurredPixels L63961 | 一致 | 本輪新增 | 消費者對應未坐實 |
| C550 | f2/f3/f4 邊剖面組合 | residual §2.2 | 一致 | 已修驗證 |  |
| C551 | isStrongEdge 6像素剖面/亮度權重 | dll.c L54507 | 一致 | 已修驗證 |  |
| C552 | BoundaryMask update8(2) 2x2標2 | dll.c L27097 | 一致 | 本輪已修 |  |
| C553 | BoundaryMask 膨脹標1（level遞減） | dll.c L27230起 | 一致 | 本輪已修 | param2 只一層 |
| C554 | mask 非零判邊界 f5/f7/f8 | classifyParameters L58645 | 一致 | 本輪已修 |  |
| C555 | f5 avgB/(avgB+avgNB) | residual §2.2 | 一致 | 已修驗證 |  |
| C556 | f6 全圖平均（樹未用） | residual §2.2 | 一致 | 已修驗證 |  |
| C557 | f7/f8 邊界/非邊界平均 | residual §2.2 | 一致 | 已修驗證 |  |
| C558 | 段平均色=totalS/total（PixelSegment mean） | dll.c L58520 segment+20/+8 | 一致 | 本輪新增 |  |
| C559 | seg 來源 PixelMap 分割 | classifyParameters idOf L58514 | 推定偏離 | 已知未修 | 我方 quadTree lambda_pre=1e-5 近似 |
| C560 | f9=N、f10=segCount+1 | residual §2.2 | 一致 | 已修驗證 |  |
| C561 | f11/f12 正規化段數 | residual §2.2 | 一致 | 已修驗證 |  |
| C562 | f13 相異 ARGB 集合 | dll.c set 插入 L58580 | 一致 | 已修驗證 |  |
| C563 | f14 峰度樹未用恆0 | residual §2.2 | 一致 | 已知未修 | 無輸出影響 |
| C564 | histogram 16bin edge-weight 加權 | classifyParameters L57720起 | 一致 | 已修驗證 |  |
| C565 | findPeaks 門檻2.0/26連通 | residual §2.2 | 推定偏離 | 已知未修 | 峰序/中心偏移推定 |
| C566 | 無峰假峰色0權重N | dll.c L58018 | 一致 | 已修驗證 |  |
| C567 | f15/f16 最近峰/中心/帶號平方 | residual §2.2 | 一致 | 已修驗證 | 峰色未除255照抄 |
| C568 | f17 清峰bin remaining | zeroOutColor 模式0 L52311 | 一致 | 已修驗證 | 累積清推定 |
| C569 | f18 清3^4鄰域 remaining | zeroOutColor 模式1 | 一致 | 已修驗證 |  |
| C570 | f19 峰對插值清bin remaining | residual §2.2 | 一致 | 已修驗證 |  |
| C571 | 直方圖淺複製不還原推定 | residual §2.2 | 推定偏離 | 已知未修 | f17>=f18>=f19 單調 |
| C572 | 決策樹53門檻逐序逐值 | dll.c L11867 | 一致 | 已修驗證 | audit7 腳本 |
| C573 | ext 葉 .bmp/.png/.jpeg/.tiff 大小寫敏感 | dll.c L12040 | 一致 | 已修驗證 |  |
| C574 | 葉僅 logo2/logo_aa0,1,2/photo1 | classifyImageType | 一致 | 已修驗證 |  |
| C575 | 特徵 float 精度 vs 我方 double | 物件+264 float[20] | 推定偏離 | 已知未修 | 門檻邊界捨入差 |
| C576 | edge weight 42/0.0032 | preset/EdgeImage | 一致 | 已修驗證 |  |
| C577 | classify 前置序 Signal->Boundary->Edge->直方圖 | dll.c L57701-57720 | 一致 | 本輪新增 | 我方順序等價（edge 先算無副作用） |
| C578 | Samples 分類修正前後不變 | audit8 CLI | 一致 | 本輪新增 | AA/AA/AA/logo |
| C579 | checker/white 合成 classify harness | audit8 harness | 一致 | 本輪新增 | 見驗證段 |
| C580 | 空圖/pixels不足回{Logo,2} | 原版查不到 | 推定偏離 | 已知未修 | C128/C129 |
| C581 | pixels>N 只用前N | 契約 | 證據不足 | 已知未修 | C130 |
| C582 | quadTree lambda_pre classify=1e-5 | preset type9 | 一致 | 已修驗證 |  |
| C583 | training bases 無呼叫者不參與 | residual §2.1 | 一致 | 本輪新增 | correlateBases 等死路徑 |

### D5 preset 未接消費者（100參數逐一）

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| C584 | preset Shared::is_anti_aliased 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C585 | preset Shared::image_type_code 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C586 | preset Preprocessor::filter_type 消費者 | presets.md 100參數表 | 證據不足 | 已知未修 | 消費者形式未坐實；medianFilter 推定 |
| C587 | preset Preprocessor::reduce_noise_order 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C588 | preset PaletteFinder::cost_per_color 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C589 | preset PaletteFinder::use_16_hist_bins 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C590 | preset PaletteFinder::use_26_connected_peaks 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C591 | preset EdgeImage::edge_weight_scale 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼42於 getEdgeWeight，preset全同 |
| C592 | preset EdgeImage::edge_weight_floor 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼0.0032，preset全同 |
| C593 | preset Segmenter::max_iterations 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C594 | preset Segmenter::lambda_pre 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C595 | preset Segmenter::lambda_initial 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C596 | preset Segmenter::lambda_final 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C597 | preset Segmenter::min_num_pixels 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C598 | preset Segmenter::num_iter_btwn_renum 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C599 | preset Segmenter::rise_fraction 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C600 | preset Segmenter::size_penalty_weight 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C601 | preset Segmenter::size_penalty_power 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C602 | preset Segmenter::use_over_seg_diag_extr 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C603 | preset SubPixelSegmenter::lambda_f 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼0.1於 subPixelMerge，preset全同 |
| C604 | preset SubPixelSegmenter::beach_lambda_f 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼1e-5，preset全同 |
| C605 | preset SubPixelSegmenter::color_cluster_margin 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼0.1於 cluster，preset全同 |
| C606 | preset SubPixelSegmenter::use_connected_24_iteration 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | preset全0，dx8口徑等價 |
| C607 | preset SuperPixelSegmenter::lambda_f 消費者 | presets.md 100參數表 | 一致 | 本輪新增 | SuperPixel 死路徑確定不做 |
| C608 | preset SuperPixelSegmenter::use_connected_24_iteration 消費者 | presets.md 100參數表 | 一致 | 本輪新增 | 死路徑 |
| C609 | preset SubPixelSegmentation::self_weight_eps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼0.1於 pixelCost |
| C610 | preset SubPixelSegmentation::self_weight_penalty_low 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼0.01 |
| C611 | preset SubPixelSegmentation::self_weight_penalty_high 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼1.0 |
| C612 | preset SuperPixels::self_weight_eps 消費者 | presets.md 100參數表 | 一致 | 本輪新增 | 死路徑 |
| C613 | preset SuperPixels::self_weight_penalty_low 消費者 | presets.md 100參數表 | 一致 | 本輪新增 | 死路徑 |
| C614 | preset SuperPixels::self_weight_penalty_high 消費者 | presets.md 100參數表 | 一致 | 本輪新增 | 死路徑 |
| C615 | preset FlowField::affinity_cost_scale 消費者 | presets.md 100參數表 | 一致 | 本輪新增 | FlowField 死路徑確定 |
| C616 | preset ContourSmoother::measurement_types 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C617 | preset ContourSmoother::optimizer_type 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | preset全0，doCG 單路徑 |
| C618 | preset ContourSmoother::prior_types 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C619 | preset ContourSmoother::prior_strengths 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C620 | preset ContourSmoother::length_penalty_weights 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C621 | preset ContourSmoother::do_puncture_corners 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C622 | preset ContourSmoother::is_enabled 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C623 | preset ContourSmoother::length_barrier_weight 消費者 | presets.md 100參數表 | 一致 | 本輪新增 | 原版無消費者（engine註記確定） |
| C624 | preset ContourSmoother::air_pressure_weight 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼5.0，preset全同 |
| C625 | preset ContourSmoother::perturbation_range 消費者 | presets.md 100參數表 | 證據不足 | 已知未修 | 消費者未定位；logo_aa高0.1唯一差異未還原 |
| C626 | preset ContourSmoother::puncture_flatness_thresh 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C627 | preset ContourSmoother::puncture_corner_thresh 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C628 | preset ContourSmoother::anti_inv_pot_meas_scale 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼1.5，preset全同 |
| C629 | preset ContourSmoother::anti_inv_pot_prior_scale 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | 硬編碼1.5，preset全同 |
| C630 | preset ContourSmoother::phase_0.cg_line_search_type 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C631 | preset ContourSmoother::phase_0.cg_iter_for_restart 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C632 | preset ContourSmoother::phase_0.cg_min_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C633 | preset ContourSmoother::phase_0.cg_max_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C634 | preset ContourSmoother::phase_0.cg_knock_out_count_down 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C635 | preset ContourSmoother::phase_0.cg_use_eps_from_step 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | preset全1，eps步長更新恆啟用等價 |
| C636 | preset ContourSmoother::phase_0.cg_quad_line_srch_max_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | quadMaxIter=1硬編碼，preset全同 |
| C637 | preset ContourSmoother::phase_0.cg_min_eps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | ep.cgMinEps 欄位+消費者（photo1e-4其餘1e-6） |
| C638 | preset ContourSmoother::phase_0.cg_max_eps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | CGSettings maxEps=0.01硬編碼，preset全同 |
| C639 | preset ContourSmoother::phase_0.cg_step_fraction 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | stepFraction=0.1硬編碼，preset全同 |
| C640 | preset ContourSmoother::phase_0.cg_rel_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C641 | preset ContourSmoother::phase_0.cg_abs_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C642 | preset ContourSmoother::phase_0.cg_quad_line_srch_rel_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | quadRelTol=0.001硬編碼，preset全同 |
| C643 | preset ContourSmoother::phase_0.cg_max_step_size 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | maxStep=0.3硬編碼，preset全同 |
| C644 | preset ContourSmoother::phase_0.cg_num_blind_steps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | blindSteps=50硬編碼，preset全同 |
| C645 | preset ContourSmoother::phase_0.cg_num_seeing_steps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | seeingSteps=2硬編碼，preset全同 |
| C646 | preset ContourSmoother::phase_0.cg_blind_blend_latest 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | blindBlend=0.5硬編碼，preset全同 |
| C647 | preset ContourSmoother::phase_1.cg_line_search_type 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C648 | preset ContourSmoother::phase_1.cg_iter_for_restart 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C649 | preset ContourSmoother::phase_1.cg_min_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C650 | preset ContourSmoother::phase_1.cg_max_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C651 | preset ContourSmoother::phase_1.cg_knock_out_count_down 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C652 | preset ContourSmoother::phase_1.cg_use_eps_from_step 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | preset全1，eps步長更新恆啟用等價 |
| C653 | preset ContourSmoother::phase_1.cg_quad_line_srch_max_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | quadMaxIter=1硬編碼，preset全同 |
| C654 | preset ContourSmoother::phase_1.cg_min_eps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | ep.cgMinEps 欄位+消費者（photo1e-4其餘1e-6） |
| C655 | preset ContourSmoother::phase_1.cg_max_eps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | CGSettings maxEps=0.01硬編碼，preset全同 |
| C656 | preset ContourSmoother::phase_1.cg_step_fraction 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | stepFraction=0.1硬編碼，preset全同 |
| C657 | preset ContourSmoother::phase_1.cg_rel_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C658 | preset ContourSmoother::phase_1.cg_abs_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C659 | preset ContourSmoother::phase_1.cg_quad_line_srch_rel_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | quadRelTol=0.001硬編碼，preset全同 |
| C660 | preset ContourSmoother::phase_1.cg_max_step_size 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | maxStep=0.3硬編碼，preset全同 |
| C661 | preset ContourSmoother::phase_1.cg_num_blind_steps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | blindSteps=50硬編碼，preset全同 |
| C662 | preset ContourSmoother::phase_1.cg_num_seeing_steps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | seeingSteps=2硬編碼，preset全同 |
| C663 | preset ContourSmoother::phase_1.cg_blind_blend_latest 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | blindBlend=0.5硬編碼，preset全同 |
| C664 | preset ContourSmoother::phase_2.cg_line_search_type 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C665 | preset ContourSmoother::phase_2.cg_iter_for_restart 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C666 | preset ContourSmoother::phase_2.cg_min_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C667 | preset ContourSmoother::phase_2.cg_max_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C668 | preset ContourSmoother::phase_2.cg_knock_out_count_down 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C669 | preset ContourSmoother::phase_2.cg_use_eps_from_step 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | preset全1，eps步長更新恆啟用等價 |
| C670 | preset ContourSmoother::phase_2.cg_quad_line_srch_max_iter 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | quadMaxIter=1硬編碼，preset全同 |
| C671 | preset ContourSmoother::phase_2.cg_min_eps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | ep.cgMinEps 欄位+消費者（photo1e-4其餘1e-6） |
| C672 | preset ContourSmoother::phase_2.cg_max_eps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | CGSettings maxEps=0.01硬編碼，preset全同 |
| C673 | preset ContourSmoother::phase_2.cg_step_fraction 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | stepFraction=0.1硬編碼，preset全同 |
| C674 | preset ContourSmoother::phase_2.cg_rel_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C675 | preset ContourSmoother::phase_2.cg_abs_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C676 | preset ContourSmoother::phase_2.cg_quad_line_srch_rel_tol 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | quadRelTol=0.001硬編碼，preset全同 |
| C677 | preset ContourSmoother::phase_2.cg_max_step_size 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | maxStep=0.3硬編碼，preset全同 |
| C678 | preset ContourSmoother::phase_2.cg_num_blind_steps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | blindSteps=50硬編碼，preset全同 |
| C679 | preset ContourSmoother::phase_2.cg_num_seeing_steps 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | seeingSteps=2硬編碼，preset全同 |
| C680 | preset ContourSmoother::phase_2.cg_blind_blend_latest 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | blindBlend=0.5硬編碼，preset全同 |
| C681 | preset BezierFitter::max_iterations 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C682 | preset BezierFitter::stat_thresh_initial 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |
| C683 | preset BezierFitter::stat_thresh_final 消費者 | presets.md 100參數表 | 一致 | 已修驗證 | EngineParams 欄位+消費者，presetParams 逐欄對齊（audit7 531欄） |

### D6 GM island

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| C684 | GM parent=region+72 | dump_islands L39201 parent: | 一致 | 本輪新增 |  |
| C685 | buildRegions parent 初始化-1 | dll.c L77435 | 一致 | 本輪新增 |  |
| C686 | parent 寫入者偽C未定位 | grep 144*+72 僅讀取 | 查不到 | 已知未修 | audit8 重查：讀取 L39206/L43099/L43200，寫入僅初始化 |
| C687 | region stride144 parent 偏移72 | dump_islands 144*v17+72 | 一致 | 本輪新增 |  |
| C688 | island 修正僅總和偏離且未觸發負coverage條 | residual §1.6/1.7 | 一致 | 本輪新增 |  |
| C689 | 候選掃描片段 parent>=0 且不在表 | residual §1.7（audit4 更正掃描範圍） | 一致 | 本輪新增 |  |
| C690 | 多候選保留第一、其餘計數 GM+344 | residual §1.7 | 一致 | 本輪新增 |  |
| C691 | 候選追加片段 coverage=+1 | residual §1.7 | 一致 | 本輪新增 |  |
| C692 | 子片段從父表項扣 coverage | residual §1.7 | 一致 | 本輪新增 |  |
| C693 | parent<0 且候選存在扣渲染色/總和 | residual §1.7 | 一致 | 本輪新增 |  |
| C694 | coverage 槽位 off-by-one count 索引 | 反組譯 0x36c982eb6 | 一致 | 本輪新增 | 疑原版 bug，未實作故不照抄 |
| C695 | 修正後負 coverage 排除 | residual §1.6b | 一致 | 已修驗證 | 我方直接判壞等價（parent=-1時） |
| C696 | 修正後總和偏離>0.001 排除 | residual §1.6c | 一致 | 已修驗證 |  |
| C697 | 負 coverage 且節點>=5 直接排除 | residual §1.6a | 一致 | 已修驗證 |  |
| C698 | 壞像素貢獻0/清鏈/記待查集合 | residual §1.6 | 一致 | 已修驗證 | flaggedRegs |
| C699 | parent 全-1 時 island 為 no-op | audit4-partB #64 | 一致 | 本輪新增 | 條件等價證明 |
| C700 | 我方無 parent 資料結構 | gmCrumbEnergy chain 模型 | 推定偏離 | 已知未修 | 不擬合 parent 拓撲 |
| C701 | regionToIsland 查片段表索引 | dll.c L39084 | 一致 | 本輪新增 | 非 parent 查詢，名稱易誤 |
| C702 | 梯度 scalar 含 island 色差項 | blackbox §1.3 s=0.5Σ(color-color_island)d | 推定偏離 | 已知未修 | 我方 parent=-1 第二項0 |
| C703 | coverage 鞋帶有號無 clamp | residual §1.6 | 一致 | 已修驗證 |  |
| C704 | 片段>10 原版 assert | GM+160 陣列10 | 推定偏離 | 已知未修 | 我方標壞像素防護 |
| C705 | crumb DDA/旗標/closePixel | residual §1.2-1.5 | 一致 | 已修驗證 | audit4 逐項 |
| C706 | cleanOutTwoCrumbRegions 尾段判定 | audit4 B#120 | 一致 | 已修驗證 |  |
| C707 | checkInsertCornerNodes 排除條件 | audit4 B#122 | 一致 | 已修驗證 | chain 身分映射推定 |
| C708 | 總轉角異常記待查 | audit4 B#135 | 一致 | 已修驗證 |  |
| C709 | air target=原始像素數 | residual §2 | 一致 | 已修驗證 |  |
| C710 | anti-inversion prior 附加非取代 | residual §0.2 | 一致 | 已修驗證 |  |
| C711 | findPixelGradient 梯度分發 | residual/blackbox §1.3 | 推定偏離 | 已知未修 | chain 點索引代替 node 索引 |
| C712 | GM setup 條件 measurement=1 | audit2-partB #150 | 推定偏離 | 已知未修 | 我方 measurementTypes 閘門近似 |
| C713 | margin nodes/clamp | core-gap VectorImage | 推定偏離 | 已知未修 | clampFn 近似 |
| C714 | insertCornerNodes 精確 | residual §1 | 推定偏離 | 已知未修 |  |
| C715 | island 實作決策：不擬合 | 絕對證據原則 | 一致 | 本輪新增 | parent 寫入者查不到前維持 no-op |

## audit7 複核明細（440 項，判定已更新）

### A Bezier/cluster

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C001 | bezierAt Bernstein 1/3/3/1 雙軸 | 3042-3046 | blackbox-part2 §3.4 | 一致 | 已修驗證 |  |
| C002 | bezierAt t 不夾[0,1]、NaN 傳播 | 3042 | 內部 t∈[0,1] | 證據不足 | 已知未修 | 函式契約無防護 |
| C003 | fit m=last-first-1 定義 | 3055 | dll fitBezierCurve m 內點數 | 一致 | 已修驗證 |  |
| C004 | m<=0 SSE=0 | 3057 | blackbox §3.2 | 一致 | 已修驗證 | audit2 C#21 已修 |
| C005 | m<=0 c1=pts[first+1],c2=pts[last-1] | 3057 | 原版初始化 P1/P2 | 一致 | 已修驗證 | 相鄰跨度 c1=p3,c2=p0 |
| C006 | m<=0 且 first=last=n-1 時 pts[first+1] 越界 | 3057 | — | 一致 | 本輪已修 | 內部呼叫保證 first<last，契約未明示；建議入口 assert/夾制；audit7 入口防護+索引夾制，契約外不越界 |
| C007 | 弦長 cum 首點距 p0 | 3061-3063 | computeDataAndTime | 一致 | 已修驗證 |  |
| C008 | 弦長逐內點累加順序 | 3064-3068 | computeDataAndTime | 一致 | 已修驗證 |  |
| C009 | total=cum末+距p3 | 3069 | 同上 | 一致 | 已修驗證 |  |
| C010 | total==0→1 防除零 | 3070 | blackbox total==0 處理 | 一致 | 已修驗證 |  |
| C011 | t=cum/total 單調[0,1]（有限座標） | 3071 | 同上 | 一致 | 已修驗證 | NaN 座標 t=NaN |
| C012 | m=1,2 c1=.75p0+.25p3 | 3074 | .rdata 0.75/0.25 | 一致 | 已修驗證 |  |
| C013 | m=1,2 c2=.75p3+.25p0 | 3075 | 同上 | 一致 | 已修驗證 |  |
| C014 | m=1,2 SSE 只算第一內點線性插值 | 3076-3078 | blackbox §3.2 | 一致 | 已修驗證 | m=2 第二點不計照原版 |
| C015 | m=3 二次基底 2t(1-t) | 3082 | fitDataFixedEnds 二次 | 一致 | 已修驗證 |  |
| C016 | m=3 右端扣 (1-t)²p0+t²p3 | 3084-3086 | 同上 | 一致 | 已修驗證 |  |
| C017 | m=3 正則 A 初值 1e-5 | 3081 | .rdata 1e-5 | 一致 | 已修驗證 |  |
| C018 | m=3 q1=rhs/A 無除零（A≥1e-5） | 3089 | 同上 | 一致 | 已修驗證 |  |
| C019 | m=3 SSE 二次曲線逐點累加 | 3090-3097 | 同上 | 一致 | 已修驗證 | 回傳二次 SSE 非升階後 |
| C020 | m=3 升階 c1=p0+2/3(q1-p0) | 3098 | 同上 | 一致 | 已修驗證 |  |
| C021 | m=3 升階 c2=p3+2/3(q1-p3) | 3099 | 同上 | 一致 | 已修驗證 |  |
| C022 | m>3 基底 b0..b3 三次 Bernstein | 3107 | fitDataFixedEnds 三次 | 一致 | 已修驗證 |  |
| C023 | m>3 base 先算(b0+b1)p0+(b2+b3)p3 再覆寫死算式 | 3108-3110 | — | 一致 | 本輪已修 | 結果正確，audit3 已指出未清；建議刪死算式；audit7 刪死算式 |
| C024 | m>3 右端 data-(b0 p0+b3 p3) | 3110-3114 | blackbox §3.2 | 一致 | 已修驗證 |  |
| C025 | m>3 M 對角初值 1e-5 非對角0 | 3104 | MᵀM+1e-5I | 一致 | 已修驗證 |  |
| C026 | m>3 Gram 外積+rhs 累加序 i 遞增 | 3111-3115 | dgesv 路徑 | 一致 | 已修驗證 | 捨入級差異 |
| C027 | det guard |det|>1e-18 否則 c1=p0,c2=p3 | 3117-3123 | 原版 dgesv 無 guard | 一致 | 已知未修 | M 半正定 det≥1e-10 有限輸入下 guard 死碼 |
| C028 | Cramer 解 c1/c2 分子分母對應 | 3119-3122 | 正規方程 | 一致 | 已修驗證 | M 對稱位元相等 |
| C029 | m>3 SSE 以 bezierAt 逐內點 | 3124-3129 | stat=原始 SSE | 一致 | 已修驗證 | 無正規化 |
| C030 | fitChain closed 複製首點至尾 | 3144 | 閉環 fragment | 推定偏離 | 已知未修 | 原版 node 環無複製點 |
| C031 | fitChain n<2 清 segs 回傳、fitStart 設定 | 3145-3148 | — | 一致 | 已修驗證 | 空 pts fitStart={0,0} |
| C032 | 抽稀門檻 n>8 才抽稀 | 3153 | 原版 ce_step 未坐實 | 推定偏離 | 已知未修 | 自創 node 集合 |
| C033 | 抽稀間距 ≥4.0px | 3160 | 同上 | 推定偏離 | 已知未修 | SSE 量級與 stat_thresh 匹配為推定 |
| C034 | 抽稀轉角 cos(cornerDeg·π/180)、cornerDeg 預設100 | 3156,engine.h | 原版無此參數 | 推定偏離 | 已知未修 | 產品參數 |
| C035 | 轉角判定 dot/(l1·l2)>cosT 且 l>1e-9 | 3158-3159 | — | 一致 | 已修驗證 | 直線 dot=-1 不保留、銳角保留 |
| C036 | 抽稀保留首尾（含閉環複製點） | 3154,3162 | — | 一致 | 已修驗證 |  |
| C037 | 初始 fragment 每相鄰點一 frag | 3167-3168 | initializeFragments | 一致 | 已修驗證 | 抽稀後點集 |
| C038 | fit cache key (a<<32)|b | 3170-3176 | — | 一致 | 已修驗證 | a,b≥0；unordered_map |
| C039 | dislike=self-fit(偏移跨度) 符號規則 dEnd>dStart 取負 | 3177-3184 | computeDislikeOf xor 符號 | 一致 | 已修驗證 |  |
| C040 | dislike 夾制 a≥0,b≤n-1,b≤a 回0 | 3179-3180 | 原版無夾制靠 assert | 一致 | 已修驗證 | 內部呼叫等價（見報告） |
| C041 | maxIter=ep.bezierMaxIterations、≤0 不跑迴圈 | 3186-3187 | preset 20/10 | 一致 | 已修驗證 | audit2 C#52 |
| C042 | thresh 初值 statInitial | 3188 | this+0 | 一致 | 已修驗證 |  |
| C043 | factor quotient=(float)(log(final/initial)/(maxIter·0.5)) | 3193-3195 | dll L7331-7337 | 一致 | 已修驗證 | audit3 C#67 已修多一次捨入 |
| C044 | factor=(double)(float)exp(quotient) | 3195 | 同上 | 一致 | 已修驗證 |  |
| C045 | final≤initial 照算 factor<1 | 3193 | blackbox §3.3 | 一致 | 已修驗證 | audit2 C#55 |
| C046 | initial≤0 guard factor=1、thresh 停在≤0 至後半 | 3193 | 原版 log 無定義 | 證據不足 | 已知未修 | sanitize 允許 initial=0 |
| C047 | final=0,initial>0 時 log(0)=-inf→factor=0,thresh 前半歸0 | 3194-3217 | 原版未定義 | 一致 | 複核反駁 | sanitize 允許 thresh=0；建議 final≤0 時 factor=0 且 thresh 直接 final 或夾下限；final=0 時 log(0)=-inf、exp=0，thresh 首輪後歸0，與公式極限等價，非bug；不改 |
| C048 | 掃描 i+2<frags.size() 不處理最後一對 | 3198 | considerMergeAndSwap 掃描 | 一致 | 已修驗證 |  |
| C049 | mergeMetric=fit(A.start,B.end)-fitA-fitB | 3200 | mergeMetric 定義 | 一致 | 已修驗證 |  |
| C050 | metric<thresh 嚴格小於才合併 | 3201 | this+112 門檻 | 一致 | 已修驗證 | 等號不合併 |
| C051 | 合併後 ++i 跳過合併片段同輪不重比 | 3202-3207 | 鏈結掃描增量 | 一致 | 已修驗證 | audit2 C#61 |
| C052 | swap 左移條件 dislike(B,-1,0)-dislike(A,0,-1)<0 | 3212 | computeSwapMetric | 一致 | 已修驗證 |  |
| C053 | swap 右移 else-if dislike(A,0,1)-dislike(B,1,0)<0 | 3214 | 同上 | 一致 | 已修驗證 | 左移成立不試右移 |
| C054 | swap 長度 guard A/B 長>1 才移動、不改試另一向 | 3213,3215 | 原版 assert 條件 | 一致 | 已修驗證 | audit2 C#64/#66 |
| C055 | thresh 更新 iter<maxIter·0.5 乘 factor 否則=final | 3218-3219 | blackbox §3.3 | 一致 | 已修驗證 | 奇數 maxIter 比較為 double |
| C056 | 跑滿 maxIter 無提早停止 | 3197 | mergeAndSwapLoop | 一致 | 已修驗證 |  |
| C057 | 輸出 segs 逐 frag fit c1/c2/pts[end] line=false | 3223-3227 | fragment fit 結果 | 一致 | 已修驗證 | 無 CG 微調 audit2 C#76 |
| C058 | reversedSegs 逆序 c2/c1 交換終點 prev | 3239-3247 | 共享邊反向 | 一致 | 已修驗證 |  |
| C059 | reversedSegs line 段 prev,prev,prev | 3244 | — | 一致 | 已修驗證 |  |
| C060 | cluster dx8/dy8 表序 (1,0)(0,1)(-1,0)(0,-1)(-1,1)(1,-1)(-1,-1)(1,1) | 3259-3260 | neighbors8 表序 | 一致 | 已修驗證 | 集合等價、順序不影響 interior |
| C061 | cluster interior=8鄰同段或出界 | 3272-3280 | segment-identity §6 interiorCount | 一致 | 已修驗證 | 出界 continue |
| C062 | cluster interior 統計 n/sum/Q colorNorm | 3281-3287 | interior S/Q | 一致 | 已修驗證 | double 非 float |
| C063 | cluster eff paletteIndex 有效用 palette 色否則 colorF | 3289-3294 | 證據 ref=big colorF | 一致 | 複核反駁 | 非固定分支 snap 前 colorF 可≠palette 色；建議 ref/own 一律 colorF 或坐實 computeSegmentCost；computeInteriorCost/getColorFRef 絕對證據：ref段 paletteIndex≥0 用 palette 色、否則 colorF（residual-seg-palette.md），eff 正確；audit6 建議改 colorF 有誤，不改 |
| C064 | cluster interiorCost=Σmax(0,Q-n·mean²)+n(ref-mean)² | 3295-3304 | interiorCost 形式 | 一致 | 本輪已修 | audit8 補 boundaryCached+boundaryCostUpTo（§6/dll.c L79327），見 D1 |
| C065 | cluster big interior>2 | 3306-3307 | §6 big 定義 | 一致 | 已修驗證 |  |
| C066 | cluster big 依 n 降冪、tie id 降冪取100 | 3308-3312 | (interiorCount,id)由大到小取100 | 一致 | 已修驗證 |  |
| C067 | cluster big 空回傳 | 3313 | — | 一致 | 已修驗證 |  |
| C068 | cluster small interior≤2 | 3315 | §6 small 含死段 | 一致 | 本輪已修 | 現值 total==0 跳過死段；證據 small 含死段。建議移除 total==0 排除或證明死段 paletteIndex 後續不用；audit7 移除 total==0 排除，small 含死段照 §6；死段 interior=0、門檻-0.1 永不複製，結果等價 |
| C069 | cluster 門檻 ownCost-0.1 margin | 3317 | color_cluster_margin=0.1 preset | 一致 | 已修驗證 |  |
| C070 | cluster 逐 big cost<thresh 嚴格收緊 best | 3319-3324 | §6 逐候選收緊 | 一致 | 本輪已修 | audit8 逐候選 interior<thresh 才加 boundaryUpTo(limit)，嚴格收緊，見 D1 |
| C071 | cluster 複製 best paletteIndex+colorF 四通道 | 3325-3329 | L79642-646 | 一致 | 已修驗證 | 不移像素 |
### B preset

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C072 | logo低 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type0/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C073 | logo低 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C074 | logo低 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C075 | logo低 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C076 | logo中 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type1/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C077 | logo中 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C078 | logo中 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C079 | logo中 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C080 | logo高 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type2/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C081 | logo高 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C082 | logo高 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C083 | logo高 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C084 | logo_aa低 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type3/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C085 | logo_aa低 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C086 | logo_aa低 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C087 | logo_aa低 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C088 | logo_aa中 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type4/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C089 | logo_aa中 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C090 | logo_aa中 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C091 | logo_aa中 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C092 | logo_aa高 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type5/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C093 | logo_aa高 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C094 | logo_aa高 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C095 | logo_aa高 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C096 | photo低 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type6/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C097 | photo低 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C098 | photo低 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C099 | photo低 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C100 | photo中 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type7/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C101 | photo中 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C102 | photo中 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C103 | photo中 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C104 | photo高 scalar 19欄(typeCode/aa/noise/segIter/lambdaPre/Init/Final/minPx/renum/rise/bezIter/statInit/Final/cost/punctFlat/Corner/use16/use26/diagExtr) | 3332-3405 | presets_raw.json type8/presets.md | 一致 | 已修驗證 | 實跑 presetParams 比對 19/19 |
| C105 | photo高 phase0 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C106 | photo高 phase1 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
| C107 | photo高 phase2 prior/len/enabled/punct/cgLine/Restart/MaxIter/rel/abs/minEps | 3332-3405 | presets_raw.json | 一致 | 已修驗證 | 10/10 |
### B preset/欄位

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C108 | cgMinIter 10/50/20 三 phase 全類型 | 3385 | presets phase cg_min_iter | 一致 | 已修驗證 | 實跑 harness v[19..21] |
| C109 | cgKnockOut photo phase0=5 其餘10 | 3386 | presets cg_knock_out | 一致 | 已修驗證 |  |
| C110 | measurementTypes logo_aa=1 其餘0 | 3399 | presets measurement_types | 一致 | 已修驗證 |  |
| C111 | priorTypes 全3 Angular | 3400 | presets prior_types | 一致 | 已修驗證 |  |
| C112 | sizePenaltyWeight=0/power=1 全 preset | 3393-3394 | presets size_penalty | 一致 | 已修驗證 |  |
| C113 | priorStrength scalar=prior[1]、lengthPenalty=lenPen[1] | 3363-3364 | 原版無 scalar 欄 | 推定偏離 | 已知未修 | 相容欄位 |
| C114 | type/detail 夾制 [0,2] | 3358-3359 | 原版 typeCode 0..8 查表 | 推定偏離 | 已知未修 | 越界不報錯改夾制 |
| C115 | preset type9 classify/通用組未暴露 | 3332 | presets 10組 | 證據不足 | 已知未修 | classify lambda_pre=1e-5 另硬編碼 |
| C116 | 未暴露 filter_type=1 | engine.h EngineParams | presets 全1 | 證據不足 | 已知未修 |  |
| C117 | 未暴露 edge_weight_scale42/floor0.0032 欄位（他處硬編碼） | engine.h | presets | 證據不足 | 已知未修 |  |
| C118 | 未暴露 SubPixel lambda_f0.1/beach1e-5/clusterMargin0.1 欄位 | engine.h | presets | 證據不足 | 已知未修 | cluster 0.1 硬編碼 |
| C119 | 未暴露 self_weight eps0.1/low0.01/high1 | engine.h | presets | 證據不足 | 已知未修 |  |
| C120 | 未暴露 length_barrier0.1/air5/anti_inv1.5,1.5 欄位 | engine.h | presets | 證據不足 | 已知未修 | 他處硬編碼 |
| C121 | 未暴露 perturbation_range（logo_aa高0.1 其餘0.01） | engine.h | presets | 證據不足 | 已知未修 | 唯一非全同未暴露值 |
| C122 | 未暴露 CG maxEps0.01/stepFraction0.1/quadTol0.001/quadMaxIter1/maxStep0.3/blind50/seeing2/blend0.5/useEpsFromStep1/optimizerType0 | engine.h | presets CG 列 | 證據不足 | 已知未修 | 他處硬編碼或未實作 |
| C123 | EngineParams 預設值=logo中近似（typeCode1,prior10/10/20,len5/.5/.1） | engine.h:29-68 | preset logo中 | 一致 | 已修驗證 | lengthPenalty scalar .5 |
| C124 | Settings 預設 colors32/auto true/paletteMode-1 | engine.h:91-94 | GUI 預設查不到 | 查不到 | 已知未修 | 產品預設 |
| C125 | Settings fitTol0.95 死欄位、smooth1.0 已棄用 | engine.h:95-96 | audit3/audit5 | 一致 | 已修驗證 | 引擎不讀 |
| C126 | Settings cornerDeg100/minArea10 產品參數 | engine.h:104-105 | 原版無 | 推定偏離 | 已知未修 |  |
| C127 | WriterOptions 預設 cake2/epsCompat1/stroking1/dxf2 | engine.h:172-177 | writer-evidence 建構預設 | 一致 | 已修驗證 | 樣本呈現 cake1 |
### C classify

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C128 | 空圖 W/H≤0 回{Logo,2} | 3410 | 原版查不到 | 推定偏離 | 已知未修 | 防越界 |
| C129 | pixels<N 回{Logo,2} | 3412 | 同上 | 推定偏離 | 已知未修 | audit3 防護 |
| C130 | pixels>N 允許、只用前N | 3412 | — | 證據不足 | 已知未修 | vectorize 要求恰等，classify 不一致；建議統一契約；契約不一致保留：classify 只用前N、vectorize 要求恰等；無證據不擬合 |
| C131 | f0 sqrt(mean(s1²)) s1=4鄰居4通道平方差和 | 3418-3432 | residual §2.2 f0 | 一致 | 已修驗證 | 鄰居集合推定 |
| C132 | f1 sqrt(mean(s2²)) s2=‖p-0.25Σ鄰居‖² | 3424-3433 | §2.2 f1 | 一致 | 已修驗證 | avg 0.25/鄰居 |
| C133 | f0/f1 邊界夾制鏡射近似 pxNorm clamp | 3414-3417 | 邊界鏡射索引 | 一致 | 本輪已修 | audit8 pxNorm 改鏡射（dll.c L28064/audit5-neighbors），W/H=1 維持夾制防護 |
| C134 | 邊剖面 6像素 x-2..x+3 / y-2..y+3 | 3441-3444 | isStrongEdge L54507 | 一致 | 已修驗證 |  |
| C135 | 亮度 0.30R+0.59G+0.11B 除255 | 3444 | 儲存序0.11B+0.59G+0.30R | 一致 | 已修驗證 | audit3 坐實通道序 |
| C136 | d[i]=L[i+1]-L[i] i0..4 | 3446-3447 | §2.3 | 一致 | 已修驗證 |  |
| C137 | d[2]<0 全體變號 | 3448 | §2.3 | 一致 | 已修驗證 |  |
| C138 | d[1]<0⇒d[1]=d[0]=0 向外截斷 | 3449 | §2.3 | 一致 | 已修驗證 |  |
| C139 | d[3]<0⇒d[3]=d[4]=0 | 3450 | §2.3 | 一致 | 已修驗證 |  |
| C140 | 其餘負 d 歸零 | 3451 | §2.3 | 一致 | 已修驗證 |  |
| C141 | 強邊 d[2]==max 且 d[2]>0.1 嚴格 | 3452-3453 | 門檻0.1嚴格 | 一致 | 已修驗證 | 同值可 |
| C142 | 剖面正規化 d/Σd、sum≤0 回0 | 3454-3456 | 輸出恆正規化 | 一致 | 已修驗證 | 強邊 sum>0.1 故防護死碼 |
| C143 | 掃描 x,y=2..W-4/H-4 雙方向累加 strong 計數 | 3458-3462 | computeEdgeProfileFeature | 一致 | 已修驗證 | W/H≤5 prof=0 |
| C144 | prof 除 strong 平均 | 3463 | §2.3 | 一致 | 已修驗證 |  |
| C145 | f2=0.5(prof4+prof0) | 3465 | §2.2 | 一致 | 已修驗證 |  |
| C146 | f3=0.5(prof3+prof1) | 3466 | §2.2 | 一致 | 已修驗證 |  |
| C147 | f4=prof2 | 3467 | §2.2 | 一致 | 已修驗證 |  |
| C148 | quadTree lambda_pre classify=1e-5 | 3469 | preset type9 lambda_pre | 一致 | 已修驗證 |  |
| C149 | segCount=max(id+1) | 3470-3471 | 段數 | 一致 | 已修驗證 | id 負值時 segCount 可0 |
| C150 | segSum/segN 以 seg[i] 直接索引無檢查 | 3480-3486 | quadTree 保證 id∈[0,segCount) | 一致 | 本輪已修 | seg 長度/負 id 契約未驗；建議 assert 或夾制；audit7 seg id 範圍防護 |
| C151 | 段平均色 segSum/segN、segN0 時0 | 3495 | §2.2 f5-8 | 一致 | 已修驗證 |  |
| C152 | d2=‖p-段平均‖² 4通道 | 3493-3498 | §2.2 | 一致 | 已修驗證 | 0-1尺度 |
| C153 | boundary=4鄰居任一 seg 不同、出界不計 | 3500-3506 | BoundaryMask 推定 | 一致 | 本輪已修 | audit8 BoundaryMask::update8(2) 2x2標2+膨脹標1、mask非零判邊界（dll.c L27097/L58645） |
| C154 | f5=avgB/(avgB+avgNB)、分母0回0 | 3510 | §2.2 f5 | 一致 | 已修驗證 |  |
| C155 | f6=sumAll/N（樹未用） | 3511 | §2.2 f6 | 一致 | 已修驗證 |  |
| C156 | f7=avgB,f8=avgNB | 3512 | §2.2 | 一致 | 已修驗證 | cnt0 時0 |
| C157 | f9=N | 3513 | §2.2 | 一致 | 已修驗證 | double |
| C158 | f10=segCount+1 | 3514 | §2.2 | 一致 | 已修驗證 |  |
| C159 | f11=(segCount+1)/N | 3515 | §2.2 | 一致 | 已修驗證 |  |
| C160 | f12=(segCount+1)/sqrt(N) | 3516 | §2.2 | 一致 | 已修驗證 |  |
| C161 | f13 相異 ARGB uint32 集合大小 | 3518-3523 | §2.2 | 一致 | 已修驗證 | 只計前N |
| C162 | f14 恆0未算（樹未用） | 3418 | f14 峰度式樹未用 | 一致 | 已知未修 | 對輸出無影響 |
| C163 | histogramPeaks(img,true,&edge,0) 峰來源 | 3525 | findPeaks 門檻2.0/26連通 | 推定偏離 | 已知未修 | 他域實作 |
| C164 | 無峰假峰色0權重N | 3526 | L58018-58077 | 一致 | 已修驗證 |  |
| C165 | K=min(peaks,12) | 3528 | §2.2 f15 | 一致 | 已修驗證 |  |
| C166 | 最近峰距離峰色 byte 未除255照抄 | 3536-3540 | §2.2 確定疑似原bug | 一致 | 已修驗證 |  |
| C167 | assign tie 嚴格<先出現勝、bestD初1e100 | 3534-3541 | — | 一致 | 已修驗證 | K≥1 故 best≥0 |
| C168 | 叢集中心 edge-weight 加權平均 | 3543-3549 | §2.2 | 一致 | 已修驗證 | cw0 中心留0 |
| C169 | sw 初值1e-6 | 3550 | §2.2 另加1e-6 | 一致 | 已修驗證 |  |
| C170 | s=(Σc(p_c-center_c))² 先帶號求和再平方 | 3555-3557 | §2.2 確定 | 一致 | 已修驗證 |  |
| C171 | f15=s1/sw E_w[s] | 3561 | §2.2 | 一致 | 已修驗證 |  |
| C172 | f16=s2/sw E_w[s²] | 3561 | §2.2 | 一致 | 已修驗證 |  |
| C173 | bins 16^4 thread_local memset 清零 | 3563-3564 | 16-bin直方圖 | 一致 | 已修驗證 | 512KB/執行緒 audit3 重入安全 |
| C174 | bins 以 r/g/b/a>>4 累 edge weight、total | 3566-3572 | ColorHistogram | 一致 | 已修驗證 |  |
| C175 | remaining=Σbins/total、total0回0 | 3573-3578 | §2.2 f17-19 | 一致 | 已修驗證 | 迴圈序不影響和（捨入級） |
| C176 | f17 清峰 bin 後 remaining（樹未用） | 3579-3581 | zeroOutColor 模式0 | 一致 | 已修驗證 | 不還原累積清 |
| C177 | f18 再清峰3^4鄰域 remaining | 3582-3591 | zeroOutColor 模式1 | 一致 | 已修驗證 | 邊界夾制跳過 |
| C178 | f19 峰對插值 pts=int(16·dist)+3 | 3592-3596 | §2.2 f19 | 一致 | 已修驗證 | dist=colorNorm歐氏 |
| C179 | f19 u=t/(pts-1)、round byte>>4 夾[0,15] 清bin | 3597-3604 | §2.2 | 一致 | 已修驗證 | pts≥3 |
| C180 | ext 長4 .bmp/.png 長5 .jpeg/.tiff 大小寫敏感 | 3601-3603 | dll L12040-12052 | 一致 | 已修驗證 | audit4 C#137；.jpg/.PNG 不命中 |
| C181 | 葉輸出僅 logo2/logo_aa0,1,2/photo1 | 3605-3670 | classifyImageType 五葉 | 一致 | 已修驗證 | audit4 C#136 |
| C182 | classifyImage 包裝 ext空只回type | 3673 | — | 一致 | 已修驗證 | quality 遺失為 API 設計 |
| C183 | 實跑 4x4 全白 classify=LogoAA2 | harness | 樹推演 f18=0,f4=0,f2=0,f3=0,f16=0→AA2 | 一致 | 已修驗證 |  |
### C classify樹

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C184 | 門檻#1 f[18]>=0.0134977 | 3605-3670 | dll.c classifyImageType L11867 第1比較 0.0134977 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C185 | 門檻#2 f[5]>=0.867741 | 3605-3670 | dll.c classifyImageType L11867 第2比較 0.867741 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C186 | 門檻#3 f[2]<0.0124402 | 3605-3670 | dll.c classifyImageType L11867 第3比較 0.0124402 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C187 | 門檻#4 f[4]<0.984352 | 3605-3670 | dll.c classifyImageType L11867 第4比較 0.984352 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C188 | 門檻#5 f[3]>=0.091711 | 3605-3670 | dll.c classifyImageType L11867 第5比較 0.091711 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C189 | 門檻#6 f[7]<0.00301763 | 3605-3670 | dll.c classifyImageType L11867 第6比較 0.00301763 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C190 | 門檻#7 f[0]>=0.241446 | 3605-3670 | dll.c classifyImageType L11867 第7比較 0.241446 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C191 | 門檻#8 f[3]>=0.132534 | 3605-3670 | dll.c classifyImageType L11867 第8比較 0.132534 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C192 | 門檻#9 f[3]>=0.183605 | 3605-3670 | dll.c classifyImageType L11867 第9比較 0.183605 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C193 | 門檻#10 f[7]>=0.00268996 | 3605-3670 | dll.c classifyImageType L11867 第10比較 0.00268996 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C194 | 門檻#11 f[15]<1.19829 | 3605-3670 | dll.c classifyImageType L11867 第11比較 1.19829 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C195 | 門檻#12 f[2]>=0.0225216 | 3605-3670 | dll.c classifyImageType L11867 第12比較 0.0225216 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C196 | 門檻#13 f[2]>=0.103327 | 3605-3670 | dll.c classifyImageType L11867 第13比較 0.103327 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C197 | 門檻#14 f[5]>=0.915114 | 3605-3670 | dll.c classifyImageType L11867 第14比較 0.915114 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C198 | 門檻#15 f[4]<0.649337 | 3605-3670 | dll.c classifyImageType L11867 第15比較 0.6493370000000001 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C199 | 門檻#16 f[13]>=80543.5 | 3605-3670 | dll.c classifyImageType L11867 第16比較 80543.5 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C200 | 門檻#17 f[18]<0.0649332 | 3605-3670 | dll.c classifyImageType L11867 第17比較 0.0649332 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C201 | 門檻#18 f[15]<0.0323685 | 3605-3670 | dll.c classifyImageType L11867 第18比較 0.0323685 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C202 | 門檻#19 f[10]>=9497.5 | 3605-3670 | dll.c classifyImageType L11867 第19比較 9497.5 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C203 | 門檻#20 f[0]>=0.20806 | 3605-3670 | dll.c classifyImageType L11867 第20比較 0.20806 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C204 | 門檻#21 f[0]>=0.928628 | 3605-3670 | dll.c classifyImageType L11867 第21比較 0.928628 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C205 | 門檻#22 f[15]<0.158062 | 3605-3670 | dll.c classifyImageType L11867 第22比較 0.158062 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C206 | 門檻#23 f[4]<0.619184 | 3605-3670 | dll.c classifyImageType L11867 第23比較 0.619184 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C207 | 門檻#24 f[7]<0.00190362 | 3605-3670 | dll.c classifyImageType L11867 第24比較 0.00190362 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C208 | 門檻#25 f[1]<0.00002355 | 3605-3670 | dll.c classifyImageType L11867 第25比較 0.00002355 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C209 | 門檻#26 f[4]>=0.960049 | 3605-3670 | dll.c classifyImageType L11867 第26比較 0.960049 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C210 | 門檻#27 f[18]>=0.000000516 | 3605-3670 | dll.c classifyImageType L11867 第27比較 0.000000516 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C211 | 門檻#28 f[0]<0.380912 | 3605-3670 | dll.c classifyImageType L11867 第28比較 0.380912 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C212 | 門檻#29 f[2]>=0.00114401 | 3605-3670 | dll.c classifyImageType L11867 第29比較 0.00114401 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C213 | 門檻#30 f[2]>=0.00130897 | 3605-3670 | dll.c classifyImageType L11867 第30比較 0.00130897 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C214 | 門檻#31 f[2]>=0.0197072 | 3605-3670 | dll.c classifyImageType L11867 第31比較 0.0197072 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C215 | 門檻#32 f[18]<0.00291393 | 3605-3670 | dll.c classifyImageType L11867 第32比較 0.00291393 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C216 | 門檻#33 f[2]<0.0285461 | 3605-3670 | dll.c classifyImageType L11867 第33比較 0.0285461 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C217 | 門檻#34 f[4]<0.674069 | 3605-3670 | dll.c classifyImageType L11867 第34比較 0.674069 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C218 | 門檻#35 f[2]>=0.0238979 | 3605-3670 | dll.c classifyImageType L11867 第35比較 0.0238979 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C219 | 門檻#36 f[18]>=0.00132773 | 3605-3670 | dll.c classifyImageType L11867 第36比較 0.00132773 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C220 | 門檻#37 f[12]<2.63168 | 3605-3670 | dll.c classifyImageType L11867 第37比較 2.63168 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C221 | 門檻#38 f[2]>=0.0540923 | 3605-3670 | dll.c classifyImageType L11867 第38比較 0.0540923 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C222 | 門檻#39 f[2]>=0.0380126 | 3605-3670 | dll.c classifyImageType L11867 第39比較 0.0380126 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C223 | 門檻#40 f[0]>=0.400423 | 3605-3670 | dll.c classifyImageType L11867 第40比較 0.400423 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C224 | 門檻#41 f[3]>=0.136656 | 3605-3670 | dll.c classifyImageType L11867 第41比較 0.136656 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C225 | 門檻#42 f[8]>=0.000193388 | 3605-3670 | dll.c classifyImageType L11867 第42比較 0.000193388 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C226 | 門檻#43 f[18]<0.00219943 | 3605-3670 | dll.c classifyImageType L11867 第43比較 0.00219943 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C227 | 門檻#44 f[3]>=0.0923396 | 3605-3670 | dll.c classifyImageType L11867 第44比較 0.09233959999999999 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C228 | 門檻#45 f[2]>=0.0111265 | 3605-3670 | dll.c classifyImageType L11867 第45比較 0.0111265 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C229 | 門檻#46 f[8]<0.000665414 | 3605-3670 | dll.c classifyImageType L11867 第46比較 0.000665414 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C230 | 門檻#47 f[9]>=400368 | 3605-3670 | dll.c classifyImageType L11867 第47比較 400368.0 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C231 | 門檻#48 f[19]<0.0000003515 | 3605-3670 | dll.c classifyImageType L11867 第48比較 0.0000003515 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C232 | 門檻#49 f[16]<0.111529 | 3605-3670 | dll.c classifyImageType L11867 第49比較 0.111529 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C233 | 門檻#50 f[11]>=0.00792502 | 3605-3670 | dll.c classifyImageType L11867 第50比較 0.00792502 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C234 | 門檻#51 f[13]>=57.5 | 3605-3670 | dll.c classifyImageType L11867 第51比較 57.5 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C235 | 門檻#52 f[0]>=0.406237 | 3605-3670 | dll.c classifyImageType L11867 第52比較 0.406237 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
| C236 | 門檻#53 f[2]>=0.0162755 | 3605-3670 | dll.c classifyImageType L11867 第53比較 0.0162755 | 一致 | 已修驗證 | 順序/嚴格性逐一比對 |
### D flatten/advanced

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C237 | transparencyMode 全不透明0 | 3676-3682 | audit3 絕對 | 一致 | 已修驗證 |  |
| C238 | transparencyMode 僅全透明像素1 | 3679 | 同上 | 一致 | 已修驗證 |  |
| C239 | transparencyMode 半透明1-254 立即回2 | 3680 | 同上 | 一致 | 已修驗證 | 優先於1 |
| C240 | transparencyMode 空 pixels 回0 | 3678 | — | 證據不足 | 已知未修 | 空圖與全不透明同碼；建議呼叫端先 validImage；空圖回0保留，呼叫端先 validImage |
| C241 | flatten mode≤0或>2 回原圖 | 3685 | 原版(mode-1)≤1才壓平 | 一致 | 已修驗證 |  |
| C242 | flatten mode1 bg 強制白255 | 3686 | Transparency頁 | 一致 | 已修驗證 |  |
| C243 | flatten mode2 自訂 bg | 3687-3694 | 同上 | 一致 | 已修驗證 |  |
| C244 | flatten 公式 c·a+bg(1-a) a=alpha/255 lround | 3690-3693 | 合成公式推定 | 推定偏離 | 已知未修 | 捨入方式未坐實；實跑128灰→177,152,127 |
| C245 | flatten 輸出 alpha=255、尺寸不變 | 3687,3693 | — | 一致 | 已修驗證 |  |
| C246 | advanced priorMin 非aa/aa 皆{0.05,0.01,0.45} | 3706 | audit5-part-smooth .data | 一致 | 已修驗證 | 6值 |
| C247 | advanced priorMax 非aa{20,20,20} aa{10,10,10} | 3707 | 同上 | 一致 | 已修驗證 | 6值 |
| C248 | advanced lenMin 非aa{0.5,0.5,0.5} aa{0.25,0.05,0.005} | 3708 | 同上 | 一致 | 已修驗證 | 6值 |
| C249 | advanced lenMax 非aa{40,40,40} aa{10,1,1} | 3709 | 同上 | 一致 | 已修驗證 | 6值 |
| C250 | advanced 公式 min·exp(log(max/min)/11·(s-1)) 運算序 | 3714-3717 | audit5 §2 公式 | 一致 | 已修驗證 | 不改 pow |
| C251 | advanced prior/length 皆(float)取整存double | 3713-3717 | audit5 兩邊 float | 一致 | 已修驗證 |  |
| C252 | advanced measurement=aa?1:0、priorType=3 連帶覆寫 | 3712-3713 | audit5 | 一致 | 已修驗證 |  |
| C253 | advanced scalar prior/length 同步 phase1 | 3719-3720 | 相容欄位 | 一致 | 已修驗證 |  |
| C254 | advanced s 本函式不夾制（sanitize 夾1..12） | 3705,3913 | DLL 無 clamp 外推 | 推定偏離 | 已知未修 | 明示偏離 |
| C255 | advanced 底 preset 未換 EP_LOGO_MED_AA、det-c 未含 | 3723註 | audit5 明示偏離 | 推定偏離 | 已知未修 |  |
| C256 | basic 不呼叫 advanced（stSmooth.advanced 閘門） | 3778-3780 | audit5 basic忽略 | 一致 | 已修驗證 |  |
### E 管線/assemble

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C257 | assemble r.labels=label 先填、取消回 cancelled+100 | 3736-3737 | 進度取消語意 | 一致 | 已修驗證 | paths 為傳入值不清（呼叫端新鮮r） |
| C258 | assemble smooth task5/module8 trigger -1,0,1 | 3738-3739 | audit5 PROGRESS | 一致 | 已修驗證 |  |
| C259 | shape flood 4連通 dx4表序右下左上 | 3745 | neighbors4 表序 | 一致 | 已修驗證 | audit5 已修 |
| C260 | shape 掃描序賦 id、label<0 跳過 | 3746-3752 | renumber 掃描序 | 一致 | 已修驗證 |  |
| C261 | shape ident=segMap.id（有）否則 label | 3751,3760 | segment身分 | 推定偏離 | 已知未修 | 相鄰同palette異segment靠segMap區分 |
| C262 | shape flood stack int 索引 N>2^31 溢位 | 3752-3762 | — | 一致 | 本輪已修 | validImage 無像素上限；audit7 flood stack 改 size_t（assemble+flatten 兩處） |
| C263 | segPalette 由 segMap.segs paletteIndex 組 | 3767-3768 | — | 一致 | 已修驗證 |  |
| C264 | buildChains(label,W,H,pixelShapeId,segId) | 3769-3770 | BoundaryTracer | 推定偏離 | 已知未修 | 他域 |
| C265 | smoothAllChains 用 stSmooth、fitChain 用原 st | 3778-3790 | advanced只覆寫smooth參數 | 一致 | 已修驗證 | bezier參數不變 |
| C266 | smooth 後 trigger3,-2,finalize、取消檢查 | 3782-3783 | PROGRESS CSM | 一致 | 已修驗證 |  |
| C267 | fit task6/module10 trigger-1,0、每4 chain ratio | 3784-3789 | PROGRESS BZF | 一致 | 已修驗證 | ci&3==0 |
| C268 | fit 取消逐 chain 檢查回100 | 3787 | 取消語意 | 一致 | 已修驗證 | paths未組、regionCount0 |
| C269 | fit 後 trigger2,3,-2,phase=assemble,finalize | 3791-3792 | PROGRESS | 一致 | 已修驗證 |  |
| C270 | 逐 shape 掃描序收集 compRight正向/compLeft反向 uses | 3796-3801 | 逐shape邊鏈 | 一致 | 已修驗證 | O(shapes×chains)效能 |
| C271 | shape palette idx 越界/uses空 跳過不建path | 3797,3802 | numShapes含空region證據 | 證據不足 | 已知未修 | regionCount=paths數將少計；建議 regionCount 用 shapeLabel.size() 或坐實空region扣除；numShapes=region數扣空region（segment-identity §7.5）；uses空視空region，palette越界跳過仍少計，證據未全坐實保留 |
| C272 | ColorPath color/shapeId/label/pixelCount 賦值 | 3804-3805 | audit5逐shape | 一致 | 已修驗證 | background預設false |
| C273 | useStart/useEnd reversed 取 pts back/front | 3806-3813 | 邊鏈方向 | 一致 | 已修驗證 | pts空時 front/back UB 契約 |
| C274 | closed sp.start 三元兩支皆 fitStart 死分支 | 3818-3820 | — | 一致 | 本輪已修 | 結果正確；建議簡化避免誤讀 reversed 起點；audit7 刪死三元 |
| C275 | 串鏈 segs 依 reversed reversedSegs 否則原segs | 3826-3828 | 共享邊 | 一致 | 已修驗證 |  |
| C276 | closed chain 串一條即 break | 3830 | 閉環 | 一致 | 已修驗證 |  |
| C277 | curEnd 距 sp.start<0.01 break 閉合 | 3831 | 節點吻合容差推定 | 推定偏離 | 已知未修 |  |
| C278 | 下一鏈候選起點距curEnd≤0.01 | 3855-3857 | 節點吻合 | 推定偏離 | 已知未修 |  |
| C279 | 方向向量取距端點≥3px 的點（k 搜尋） | 3836-3850 | — | 推定偏離 | 已知未修 | 自創 |
| C280 | 候選方向同≥3px規則 | 3859-3872 | — | 推定偏離 | 已知未修 |  |
| C281 | 右轉 score=cross·2+dot 取最大、tie先出現 | 3873-3876 | 內部在右繞行 | 推定偏離 | 已知未修 | 權重2自創 |
| C282 | next<0 break 開路徑仍輸出 | 3878-3879 | 原版region環閉合 | 證據不足 | 已知未修 | writer隱含閉合 |
| C283 | nodeCount+=segs數、subs非空才入cp | 3882-3885 | numCurves語意 | 證據不足 | 已知未修 | 段數非節點數 |
| C284 | cp.subs非空才入paths | 3887 | 空region | 證據不足 | 已知未修 | 同上 regionCount少計；同 C271 |
| C285 | backgroundCandidate 邊框最多shape、門檻>(W+H)/2整數除 | 3890-3899 | 原版無自動候選 | 推定偏離 | 已知未修 | 產品擴充明示 |
| C286 | borderCount 角落雙計、H=1/W=1 全邊雙計 | 3893-3894 | — | 一致 | 本輪已修 | audit2/3已載；小圖偏向角落；audit7 邊框每像素只計一次 |
| C287 | regionCount=paths.size() | 3900 | numShapes=region數 | 證據不足 | 已知未修 | 跳過shape時少計（見上）；同 C271；solid 8x8/1x1 實測 region=1 |
| C288 | assemble 結尾 report100 done | 3901 | 進度 | 一致 | 已修驗證 |  |
| C289 | validImage W/H>0且pixels恰等W·H | 3904-3906 | load失敗回1 | 推定偏離 | 已知未修 | 多像素拒絕 |
| C290 | sanitize colors夾1..24 | 3911 | palette上限24 | 一致 | 已修驗證 |  |
| C291 | sanitize contourSmoothness夾1..12 | 3913 | DLL外推 | 推定偏離 | 已知未修 | 明示 |
| C292 | sanitize cornerDeg夾0..180 NaN→100 | 3914 | — | 一致 | 已修驗證 |  |
| C293 | sanitize minArea≥0 無上限 | 3915 | minPixels語意 | 一致 | 本輪已修 | 極大值 enforceMin 全合併；建議夾N或上限；audit7 minArea 夾上限 1e9 |
| C294 | sanitize cost/lambda/prior/stat 有限性+下限 | 3916-3922 | 參數範圍 | 一致 | 已修驗證 | lambdaInitial下限1e-12 |
| C295 | sanitize segIter夾0..10000/bezIter0..1000/noise0..3/minPx≥0 | 3923-3926 | — | 推定偏離 | 已知未修 | 防護夾制 |
| C296 | sanitize prior/len三phase≥0有限、cgMaxIter夾0..100000 | 3927-3931 | — | 一致 | 已修驗證 |  |
| C297 | sanitize 未處理 cgRestart=0（CG iter%restart除零） | 3908-3934 | residual §1.5 restart0除零無防護 | 一致 | 已修驗證 | 建議夾≥1；preset不觸發；audit6 後已夾 cgRestart≥1，本輪複核 |
| C298 | sanitize 未處理 cgMinIter/cgKnockOut負值、cgRel/Abs/MinEps NaN/負 | 3908-3934 | CG停止判定 | 一致 | 本輪已修 | 建議有限性+下限；cgMinIter/cgKnockOut 已夾；audit7 補 cgRelTol/cgAbsTol/cgMinEps 有限下限 |
| C299 | sanitize 未處理 lengthPenalty scalar NaN（prior scalar有） | 3920 | 相容欄位 | 一致 | 本輪已修 | 目前引擎不讀scalar length，影響低；audit7 lengthPenalty scalar 有限下限 |
| C300 | sanitize 未處理 sizePenaltyWeight/Power NaN、numIterBtwnRenum≤0 | 3908-3934 | preset 0/1/1or5 | 一致 | 本輪已修 | renum週期0可能除模；建議夾制；audit7 sizePenaltyWeight/Power 有限、numIterBtwnRenum≥1（使用處原已有 >0 防護） |
| C301 | sanitize 未處理 measurement/priorTypes任意值、puncture門檻NaN | 3908-3934 | preset值域 | 一致 | 本輪已修 | 建議白名單/有限性；measurement/priorTypes 使用處已白名單跳過 phase（engine.cpp smooth 迴圈）；audit7 補 puncture 門檻有限下限 |
| C302 | sanitize 未處理 paletteMode/flattenMode越界（靜默走預設分支） | 3908-3934 | mode語意 | 一致 | 已修驗證 | flatten越界回原圖、paletteMode非2走auto/fixed；audit6 後已夾 paletteMode[-1,2]/flattenMode[0,2]，本輪複核 |
| C303 | sanitize fixedPalette截256 | 3933 | costCache乘積防護 | 推定偏離 | 已知未修 |  |
| C304 | findPalettes minK夾2..24、maxK夾minK..24 | 3940-3941 | 原版不clamp | 推定偏離 | 已知未修 | 明示 |
| C305 | findPalettes cache全valid回傳不重找（2,12需recommendedValid） | 3942-3947 | audit5 palette | 一致 | 已修驗證 |  |
| C306 | findPalettes 無validImage檢查（空/短pixels進median/edge/search） | 3937-3963 | vectorize有檢查 | 一致 | 已修驗證 | 嚴重：建議入口 validImage 回空結果；cache命中先回掩蓋；audit6 後已加 validImage 入口，本輪 harness 實測空結果 |
| C307 | findPalettes g_progress 手動還原非RAII、例外懸空 | 3953-3960 | assemble/vectorize RAII | 一致 | 本輪已修 | 建議 RAII guard；audit7 g_progress RAII guard |
| C308 | findPalettes flatten→median(noiseOrder≤3)→edge→search順序 | 3954-3959 | 管線序 | 一致 | 已修驗證 | preprocess閘門 |
| C309 | findPalettes tracker task4/kLo/kHi/finalize、cache寫回 | 3948-3962 | PROGRESS palette | 一致 | 已修驗證 |  |
| C310 | vectorize 無效圖回r(width/height)不報progress100 | 3968-3978 | load失敗 | 一致 | 本輪已修 | 呼叫端進度可能停滯；建議 report100或錯誤碼；audit7 無效圖報 progress 100，harness 實測 |
| C311 | vectorize palette task4 trigger-1 module0、取消回100 | 3979-3981 | PROGRESS | 一致 | 已修驗證 |  |
| C312 | vectorize flatten→median≤3→edge | 3983-3987 | 管線序 | 一致 | 已修驗證 |  |
| C313 | flexible判定 fixed空且paletteMode==2 | 3988 | palette mode13 | 一致 | 已修驗證 |  |
| C314 | fixedPalette非空直接用不重找 | 3989-3990 | audit3 | 一致 | 已修驗證 |  |
| C315 | flexible佔位palette黑、分割後生成 | 3991-3992 | generatePaletteFromSegments | 一致 | 已修驗證 |  |
| C316 | autoColors findPaletteAuto、autoMode2且paletteMode<0轉flexible | 3993-3997 | 決策樹13 | 一致 | 已修驗證 |  |
| C317 | 非auto findPalette colors夾1..24 | 3999-4000 | 上限24 | 一致 | 已修驗證 |  |
| C318 | palette後finalize、取消檢查（labels未填） | 4001-4002 | 取消語意 | 證據不足 | 已知未修 | 與後段取消labels不一致 |
| C319 | segmentation task3 trigger-1/2,ratio0/3 | 4004-4006 | PROGRESS segment | 一致 | 已修驗證 |  |
| C320 | segmentPixels→AA trigger-1/4→subPixelMerge | 4007-4010 | SubPixel排程 | 一致 | 已修驗證 |  |
| C321 | flexible generatePalette 段id升冪、total0跳過 | 4018-4020 | dll L66269 | 一致 | 已修驗證 |  |
| C322 | flexible量化 q=(int)(float)(v·255+0.5)夾0..255 | 4021-4024 | tryAddColorToMap | 一致 | 已修驗證 | 負值截斷向零後夾 |
| C323 | flexible去重key ARGB、回填paletteIndex | 4026-4033 | 同上 | 一致 | 已修驗證 |  |
| C324 | flexible gen非空才換palette、cluster推定不跑 | 4035 | Shared+16未坐實 | 推定偏離 | 已知未修 | audit8 複核：flexible 現行 cluster 跑兩次（generate 前後），audit7「不跑」敘述過時；順序仍推定 |
| C325 | 非flexible fixed:snap→cluster→snap；非fixed:cluster→snap | 4036-4040 | segment-identity §1分支表 | 一致 | 已修驗證 |  |
| C326 | label由seg paletteIndex填、sid越界留-1 | 4041-4046 | flattenTo前置 | 一致 | 已修驗證 | paletteIndex本身未驗範圍 |
| C327 | flatten 4連通同label切元件、掃描序新id | 4052-4076 | flattenTo renumber | 一致 | 已修驗證 |  |
| C328 | flatten r.palette[label[i]] 無範圍檢查 | 4060 | label應< palette.size() | 一致 | 本輪已修 | paletteIndex異常即OOB；建議檢查留-1；audit7 flatten palette 索引防護 |
| C329 | flatten flat.segs total/paletteIndex/colorF賦值 | 4058-4060 | 段統計 | 一致 | 已修驗證 | 其餘SegInfo預設 |
| C330 | seg後trigger-1/6,-2/6,finalize、取消填labels回100 | 4079-4080 | PROGRESS | 一致 | 已修驗證 |  |
| C331 | vectorizeFromLabels label越界正規化-1 | 4087-4088 | audit5防護 | 一致 | 已修驗證 | palette空全-1 |
| C332 | vectorizeFromLabels 無效/空palette/labels長度不符回r不報progress | 4091-4094 | — | 一致 | 本輪已修 | 同vectorize進度問題；audit7 同 C310，harness 實測 |
| C333 | vectorizeFromLabels flatten/median後assemble segMap=null | 4095-4098 | 編輯重建 | 推定偏離 | 已知未修 | shape=label component |
### F writer

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C334 | sanitizeCoord NaN→0、夾±1e15 | 4114-4116 | audit4防護 | 一致 | 已修驗證 | Inf夾限 |
| C335 | fixDecimal 逗號轉點 | 4120-4123 | dxflib同作法 | 一致 | 已修驗證 | locale防護 |
| C336 | imSizeOf 只取start/seg.p最大值不含控制點 | 4125-4135 | computeImAndPtSizes節點陣列 | 一致 | 已修驗證 |  |
| C337 | imSizeOf 非有限忽略、夾1e9、floor(max+0.5) | 4130-4138 | max+0.5截斷 | 一致 | 已修驗證 |  |
| C338 | imSizeOf 下限影像W/H、負尺寸下限0 | 4139-4142 | 透明樣本viewBox | 推定偏離 | 已知未修 | 補償透明區無path |
| C339 | subPathSignedArea shoelace 0.5Σ、貝茲取樣1/4,1/2,3/4,1 | 4150-4169 | 外框正/洞負定向 | 推定偏離 | 已知未修 | 取樣近似符號 |
| C340 | pointInSubPath ray casting 取樣多邊形 | 4173-4195 | 洞歸屬 | 推定偏離 | 已知未修 | probe在邊界上判定不穩 |
| C341 | regionCountOf 死碼 maybe_unused | 4200-4209 | audit5保留 | 一致 | 本輪已修 | 編譯警告已抑制；audit7 移除 regionCountOf 死碼 |
| C342 | countShapes=paths.size()含隱藏 | 4213-4215 | numShapes | 證據不足 | 已知未修 | assemble跳過shape時少計（同E）；同 C271/C287 |
| C343 | splitRegions compound=cake1或2 | 4223 | useCompoundPaths | 一致 | 已修驗證 | cake其他值視0 |
| C344 | splitRegions 面積>0或=0 為region、洞<0待歸屬 | 4227-4232 | 逐region拆分 | 一致 | 已修驗證 | 零面積outerIdx=-1 |
| C345 | splitRegions 全洞逐子路徑保留 | 4234-4237 | 防護不丟棄 | 推定偏離 | 已知未修 |  |
| C346 | splitRegions cake0只輸出外框洞靠覆蓋 | 4238 | cake0行為 | 一致 | 已修驗證 | 實跑SVG0一path無洞 |
| C347 | splitRegions 洞歸包含它的最小外框 | 4239-4251 | compound清單 | 一致 | 已修驗證 | probe=洞start |
| C348 | splitRegions 孤兒洞自成region填實 | 4252 | 原版negative children歸父 | 一致 | 本輪已修 | 外框零面積/洞觸邊時洞變實心；建議probe取洞內點或面積絕對值歸屬；audit7 多探針（start/段終點/質心）歸屬；觸邊洞合成測試由2 path變1 path；零面積外框仍自成 region 保留 |
| C349 | buildGroups subs空跳過、alpha≤thresh整組排除 | 4261-4263 | writeW include在startGroup前 | 一致 | 已修驗證 |  |
| C350 | buildGroups cake≠2隱藏region完全跳過 | 4265-4266 | isShapeVisible | 一致 | 已修驗證 |  |
| C351 | buildGroups cake2依色首次出現序分組、組內序保留 | 4271-4284 | groupRegionsByColor | 一致 | 已修驗證 | map key RGBA |
| C352 | buildGroups cake≠2逐region一group | 4285-4287 | writeW序 | 一致 | 已修驗證 |  |
| C353 | f2 %.2f+sanitize+fixDecimal | 4290-4292 | 座標fixed2 | 一致 | 已修驗證 | -0.00照printf |
| C354 | rgb3 %.3f float乘0.0039215689f | 4293-4296 | RGB precision3 | 一致 | 已修驗證 |  |
| C355 | rgbSig %.3g PDF首region有效數字 | 4297-4300 | fixed黏性怪癖 | 一致 | 已修驗證 | 實跑1 0 0 |
| C356 | hexRgb #%02x小寫 | 4301-4303 | SVG hex | 一致 | 已修驗證 |  |
| C357 | NL=CRLF全格式 | 4304 | 文字模式CRLF | 一致 | 已修驗證 | 樣本CRLF |
| C358 | SVG XML1.0/DTD1.1檔頭逐字 | 4314-4317 | 官方樣本 | 一致 | 已修驗證 | 實跑比對 |
| C359 | SVG width/height pt、viewBox im、version/xmlns | 4318-4320 | 樣本298pt/268pt | 一致 | 已修驗證 | dpi72 pt=im |
| C360 | SVG cake2 <g id=#rrggbbaa>、空群組留<g></g> | 4322-4346 | audit4 D#24 | 一致 | 已修驗證 | 實跑隱藏組空g |
| C361 | SVG alpha門檻>10（buildGroups10） | 4321 | include門檻 | 一致 | 已修驗證 | alpha5排除實跑 |
| C362 | SVG fill hex、stroking0加stroke+0.09375 | 4330-4332 | shapeStrokingMode | 一致 | 已修驗證 |  |
| C363 | SVG opacity alpha>250字面1.00否則%0.2f alpha/255 | 4333-4336 | opacity證據 | 一致 | 已修驗證 |  |
| C364 | SVG path M/L/C單一Z、子路徑多M | 4337-4345 | 樣本 | 一致 | 已修驗證 |  |
| C365 | EPS PS-Adobe-3.0 EPSF-3.0/LanguageLevel3/BoundingBox/EndComments | 4357-4369 | 樣本 | 一致 | 已修驗證 |  |
| C366 | EPS CreationDate ctime日空白補齊去尾換行 | 4360-4367 | _ctime64 D#50 | 一致 | 已修驗證 | 實跑Fri Jan  1 |
| C367 | EPS compat0縮寫定義mt/ct/lt/np/cp/sc/er/lw | 4370-4379 | epsCompatibilityMode | 一致 | 已修驗證 |  |
| C368 | EPS X=x·imW/imW恆等、imW0回x死算式 | 4380 | x'=ptW·x/imW dpi72 | 一致 | 本輪已修 | 結果正確；建議X=x並註明dpi72；audit7 X=x 刪死算式 |
| C369 | EPS Y=imH-y翻轉 | 4381 | 座標變換 | 一致 | 已修驗證 |  |
| C370 | EPS alpha門檻>50、忽略alpha值 | 4387 | include門檻 | 一致 | 已修驗證 |  |
| C371 | EPS cake2合併單path、首visible才newpath、空組closepath+色+fill無newpath | 4388-4418 | D#24 | 一致 | 已修驗證 | 實跑第二組無newpath |
| C372 | EPS 非合併逐region closepath/rgb3/setrgbcolor/fill或描邊串 | 4402-4410 | EpsWriter | 一致 | 已修驗證 | 0.09375 |
| C373 | EPS %%EOF結尾 | 4420 | 樣本缺EOF疑舊版 | 證據不足 | 已知未修 | 現行證據寫EOF |
| C374 | PDF %PDF-1.4+二進位註解 | 4448-4449 | 樣本 | 一致 | 已修驗證 |  |
| C375 | PDF內容首行0.09375 w | 4432 | 線寬 | 一致 | 已修驗證 |  |
| C376 | PDF alpha門檻>10、curAlpha初255僅變更輸出/Vmt gs | 4436-4453 | startRegion | 一致 | 已修驗證 |  |
| C377 | PDF首visible region rgbSig其後rgb3、RG+rg雙寫 | 4442-4446 | fixed黏性 | 一致 | 已修驗證 | 空組不耗首色 |
| C378 | PDF m/l/c無h、Y翻轉 | 4454-4463 | 樣本 | 一致 | 已修驗證 |  |
| C379 | PDF cake2合併f/b、空組僅f/b、非合併逐region f/b | 4464-4467 | D#24 | 一致 | 已修驗證 | 實跑cake2 f f |
| C380 | PDF usedAlpha去重遞增序 | 4468 | finalize掃0..255 | 一致 | 已修驗證 |  |
| C381 | PDF物件序5,6,4,3,1,7,8,2 | 4470-4495 | finalize序 | 一致 | 已修驗證 |  |
| C382 | PDF Length=content.size()正確值 | 4480 | 原版tellp少1 bug不照抄 | 推定偏離 | 已知未修 | 明示偏離 |
| C383 | PDF MediaBox im、ProcSet/ExtGState8/Contents5 | 4481-4483 | 物件4 | 一致 | 已修驗證 |  |
| C384 | PDF Pages/Kids/Count1、Catalog/Pages3 | 4484-4485 | 物件3/1 | 一致 | 已修驗證 |  |
| C385 | PDF物件7 ExtGState OPM1、/R7不用、>>endobj同行 | 4486 | 怪癖照抄 | 一致 | 已修驗證 |  |
| C386 | PDF物件8 /Vmt CA/ca %.3f alpha/255 | 4487-4494 | ExtGState字典 | 一致 | 已修驗證 | double與float256值同 |
| C387 | PDF Producer自家字串 | 4495 | 不冒用原廠 | 推定偏離 | 已知未修 | 明示 |
| C388 | PDF xref0 9、offset寬10、Size9正確值 | 4496-4508 | 原版Size寫死10不照抄 | 推定偏離 | 已知未修 | 明示 |
| C389 | AI檔頭Creator自家/For/Title/CreationDate空/BoundingBox/HiRes f2 | 4525-4532 | 樣本逐行 | 一致 | 已修驗證 | Creator明示偏離 |
| C390 | AI DocumentProcessColors/Fonts/NeededResources四行 | 4533-4537 | 樣本 | 一致 | 已修驗證 |  |
| C391 | AI FileFormat3/ColorUsage/ImageSettings/Preview/ArtSize/Ruler/ArtFlags/Target800/NumLayers1/OpenView7 | 4538-4547 | 樣本 | 一致 | 已修驗證 |  |
| C392 | AI PageOrigin/PaperRect缺空格/Margin/GridSettings | 4548-4551 | 怪癖照抄 | 一致 | 已修驗證 | 0 0298形式 |
| C393 | AI Prolog/Setup initialize四行序 | 4552-4562 | 樣本 | 一致 | 已修驗證 |  |
| C394 | AI BeginLayer/Lb/Ln/10.43M/0.09375w/[]0.0000d | 4563-4568 | 樣本 | 一致 | 已修驗證 |  |
| C395 | AI alpha門檻>50忽略alpha | 4570 | include門檻 | 一致 | 已修驗證 |  |
| C396 | AI cake2 u/U包裹、空組僅u/U | 4571,4593 | D#24 | 一致 | 已修驗證 |  |
| C397 | AI Xa填色、stroking0加XA | 4574-4575 | AiWriter | 一致 | 已修驗證 | rgb3 |
| C398 | AI compound subs>1 u/*u…*U/U、子路徑間先fillOp | 4576-4590 | flag=2證據 | 一致 | 已修驗證 | 實跑cake1 fill兩次 |
| C399 | AI m/L/雙空格C、Y翻轉 | 4582-4587 | 樣本 | 一致 | 已修驗證 |  |
| C400 | AI LB/EndLayer/PageTrailer/showpage/Trailer/terminate×4/EOF | 4595-4603 | 樣本 | 一致 | 已修驗證 |  |
| C401 | DXF TX=x/72、TY=(imH-y)/72 sanitize | 4610-4611 | 座標公式dpi72 | 一致 | 已修驗證 | imH0同式D#98 |
| C402 | DXF pair code寬3右對齊+CRLF | 4613-4617 | dxflib格式 | 一致 | 已修驗證 |  |
| C403 | DXF real %.16lf去尾零留一位、-0.0→0.0、逗號轉點 | 4618-4627 | dxflib格式 | 一致 | 已修驗證 |  |
| C404 | DXF handle起0x10大寫hex遞增、預分配物件低號 | 4628-4655 | 樣本handle序 | 證據不足 | 已知未修 | 實跑VPORT表25 vs樣本8；唯一性成立 |
| C405 | DXF numShapes=countShapes、padWidth位數、shape<N>補零 | 4636-4642 | writeDXF | 一致 | 已修驗證 | 8→shape0,13→shape00 |
| C406 | DXF cake2 layer color#rrggbbaa逐palette不去重、palette空無層 | 4647-4652 | D#107/#108 | 一致 | 已修驗證 | 實跑含alpha5層 |
| C407 | DXF 999自家字串、HEADER AC1015/HANDSEED FFFF/INSUNITS4/DIMEXE1.25/TEXTSTYLE/LIMMIN | 4657-4665 | 樣本 | 一致 | 已修驗證 | 999明示偏離 |
| C408 | DXF VPORT表欄位值（286.3055…/148.5/297/1.92798…等） | 4668-4684 | 樣本 | 一致 | 已修驗證 |  |
| C409 | DXF LTYPE 25種名稱/描述/圖案/total=Σ|pat| | 4686-4718 | 樣本 | 一致 | 已修驗證 |  |
| C410 | DXF LAYER 0層ACI250、其餘62=7/370=100/CONTINUOUS/390F | 4720-4730 | 樣本 | 一致 | 已修驗證 |  |
| C411 | DXF STYLE Standard 40/41=.75/42=2.5/txt | 4732-4739 | 樣本 | 一致 | 已修驗證 |  |
| C412 | DXF VIEW/UCS空表70=0 | 4741-4746 | 樣本 | 一致 | 已修驗證 |  |
| C413 | DXF APPID ACAD | 4748-4753 | 樣本 | 一致 | 已修驗證 |  |
| C414 | DXF DIMSTYLE欄位值組 | 4755-4765 | 樣本 | 一致 | 已修驗證 | 143=0.03937007874016 |
| C415 | DXF BLOCK_RECORD三名340→LAYOUT | 4767-4774 | 樣本 | 一致 | 已修驗證 | 表70=1但三記錄照樣本 |
| C416 | DXF BLOCKS三空block、i=1加67=1 | 4777-4790 | 樣本 | 一致 | 已修驗證 |  |
| C417 | DXF LINE欄位序8/62=256/370=-1/6=BYLAYER/10..31 | 4795-4802 | 樣本 | 一致 | 已修驗證 |  |
| C418 | DXF SPLINE 70=8/71=3/72=8/73=4/74=0 knots0×4,1×4 control4 | 4803-4812 | 樣本 | 一致 | 已修驗證 | 屬性在100前照證據 |
| C419 | DXF flatThresh mode2=0.0005其餘0.002 | 4813 | dxf_mode門檻 | 一致 | 已修驗證 | mode非1/2走SPLINE |
| C420 | DXF regionOrdinal逐visible遞增、隱藏不耗號、cake2用color層 | 4814-4820 | writeW序 | 一致 | 已修驗證 |  |
| C421 | DXF攤平30取樣t=i/29、二階差累積>thresh標i-1、keep首尾29 | 4826-4842 | 攤平法證據 | 一致 | 已修驗證 | D#121 |
| C422 | DXF不補closing LINE | 4845 | D#124 | 一致 | 已修驗證 |  |
| C423 | DXF OBJECTS root dict六項/emptyDict/plotStyle/placeholder/mline/plot/layout dict | 4850-4878 | 樣本 | 一致 | 已修驗證 |  |
| C424 | DXF MLINESTYLE 51/52=90、49=±0.5 | 4870-4876 | 樣本 | 一致 | 已修驗證 |  |
| C425 | DXF LAYOUT三組序Layout1/Model/Layout2欄位/plot值/extMinMax | 4880-4915 | 樣本 | 一致 | 已修驗證 | pc3路徑字串照樣本 |
| C426 | DXF DICTIONARYVAR DIMASSOC=1/HIDETEXT=2序 | 4916-4924 | 樣本 | 一致 | 已修驗證 | hDictVar[1]/[0]對應 |
| C427 | DXF ENDSEC/EOF結尾 | 4925-4926 | 樣本 | 一致 | 已修驗證 |  |
| C428 | saveTextFile binary開檔失敗err、寫後flush/close檢查 | 4967-4976 | E-SAVE語意 | 一致 | 已修驗證 | 不覆寫來源檢查在GUI層 |
### G 本輪新增驗證

| # | 項目 | 行號 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|---|
| C429 | preset 9組逐欄比對 presets_raw（scalar+phase+CG）531欄 | harness | presets_raw.json | 一致 | 本輪新增 | 531/531 相等，0 不符 |
| C430 | classify 決策樹53門檻與 dll.c classifyImageType 前53比較逐序逐值 | script | dll.c L11867起 | 一致 | 本輪新增 | 順序/值全等（後續為 classifyPaletteMode） |
| C431 | cluster ref 有效色來源複核 | 3268-3344 | computeInteriorCost L66463/getColorFRef | 一致 | 複核反駁 | paletteIndex≥0→palette色，否則colorF；eff正確 |
| C432 | cluster 死段等價性 | 3325-3344 | clusterColors L79327 | 一致 | 本輪新增 | interior0成本0<門檻-0.1不成立，永不複製 |
| C433 | bezier final=0 factor 等價性 | 3200-3210 | mergeAndSwapLoop公式 | 一致 | 複核反駁 | exp(log(0)/..)=0 照公式 |
| C434 | solid 8x8 全圖 region/path/node | harness | — | 一致 | 本輪新增 | paths=1 region=1 nodes=5 |
| C435 | 1x1 單像素 region/path/node | harness | — | 一致 | 本輪新增 | paths=1 region=1 nodes=3 |
| C436 | sanitize NaN/負值全欄位 vectorize 不崩 | harness | — | 一致 | 本輪新增 | cg容差/length/size/puncture/rise NaN+minArea極大，正常輸出 |
| C437 | 無效圖 vectorize/vectorizeFromLabels/findPalettes | harness | — | 一致 | 本輪新增 | progress=100/100/空結果 |
| C438 | 孤兒洞觸邊多探針歸屬 | splitRegions | negative children歸父 | 一致 | 本輪新增 | 合成觸邊洞 cake1 由2 path變1 path |
| C439 | 官方Samples修正前後SVG逐字相同 | CLI | 官方Samples | 一致 | 本輪新增 | 225/407/2087/245 不變，4/4 SVG identical |
| C440 | ASAN+UBSAN Sample+harness | CLI | — | 一致 | 本輪新增 | Blending Small 225節點 exit0，harness exit0 |

## 結論

- audit7 59 缺口：3 項以絕對證據修復（cluster boundary、分類鏡射、BoundaryMask），其餘保留並逐項說明，不擬合。
- 新抽查坐實：WeightsFinder mode=0、mergeLoop 候選序等價+visited、pixelCost cache key 錯誤、preset 僅 filter_type/perturbation_range 真未接（其餘硬編碼等價/死路徑/欄位消費者）、GM parent 寫入者仍查不到。
- 節點：225/417/2087/245（官方 128/381/253/280）；Blending +10 為證據公式落地結果，Transparency flexible 差異維持已知。
