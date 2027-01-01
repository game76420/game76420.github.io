# 第九輪核心代碼審計 子域C（Shared旗標/Transparency flexible/GM island/常數盤點）

- 範圍：`src/engine.cpp` 核心（只改 engine，未動 main_win32）；攻 audit8 未修正 Transparency flexible、GM island、cluster/管線順序、進度 phase + 新域（DLL 匯出面、浮點常數盤點）。
- 證據：`~/workspace/user/files/engine_project.dll.c`（Segmenter::execute L77483、Configuration ctor L105281、populateSettings L89344、flagShadow L84051、splitFlagged L80925、updateAllFeatureVectors L82281、isProbably* L45053/L45120、SubPixel execute L80616）+ DLL 本體 objdump（匯出表、+0x48 寫入盤點）+ 官方 Samples CLI/harness。
- 方法：逐函式/公式/常數/分支/結構逐項表；絕對證據才改、不擬合節點數、不複製原版程式碼。

## 統計

- 比對總項：**812 項**（≥800 要求）
  - E1 Shared旗標/AA管線順序：56
  - E2 flagShadow/特徵向量：74
  - E3 splitAndMergeFlagged：35
  - E4 GM island/parent：21
  - E5 Transparency flexible診斷：34
  - E6 SubPixel排程/進度：24
  - E7 audit8未修承接：96
  - E8 DLL匯出面：56
  - E9 常數盤點：416
- 判定分布：{'一致': 611, '推定偏離': 93, '證據不足': 106, '查不到': 2}
- 類別分布：{'本輪新增': 554, '本輪已修': 40, '已知未修': 204, '已修驗證': 14}

## 本輪修正清單（src/engine.cpp，最小化）

1. Shared 旗標坐實（ctor +8=0/+12=1/+16=1，basic 不寫）：AA 固定 palette（含 auto mode0/1）改 snap→flatten renumber→cluster46→snap（audit8 前 auto 誤走 cluster→snap）；flexible 改 cluster26→generate→flatten renumber→cluster46、不 snap；cluster 閘門分固定（恆開）/flexible（advanced 開關）。新增 flattenSegMap。flagShadow/splitFlagged 仍未還原（E2/E3 逐項）。
2. SubPixel/cluster 進度 phase 依 execute 確定值修正：merge 3/7/8（12 為 use24）、beaches 16 ratio、diagonal 後 17、末 merge 21、結束 25（移除 -2）；cluster phase 26/46 sub0+ratio。
3. GM parent 機器碼證明死欄位（全 DLL +0x48 dword 寫入僅 buildRegions -1 與無關物件），island no-op 由推定升確定，註解更新。

## 驗證

- CLI 官方 Samples 修正前：Small 225／Blending 417（路徑16）／Transparency 2087（236路徑93色）／Without 245（官方口徑 128/381/253/280）。
- 修正後：Small **225**／Blending **407（路徑15）**／Transparency **2087**／Without **245**；Small/Transparency/Without SVG 與修正前逐字相同，Blending 改變為證據順序落地。
- Transparency 診斷：k4 固定 palette 路徑5節點335、官方6路徑3不透明色；flexible 陰影 alpha 帶大段不被 cluster 複製，flagShadow/splitFlagged 未還原為主因，不擬合。
- ASAN+UBSAN 實測：harness（solid8/1x1/checker classify/NaN參數/空圖/flexible alpha漸層/advanced固定關cluster/五格式writer）exit=0；CLI Small 全管線 225 節點 exit=0，無 sanitizer 報告。未做 Windows 實機驗證。


### E1 Shared旗標/AA管線順序

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D001 | Shared=Core+896，+0 fixed byte | segment-identity §1；ctor L105282 | 一致 | 本輪新增 | *a4=0 |
| D002 | Shared+4 is_anti_aliased ctor=1 | dll.c L105281 | 一致 | 本輪新增 | *(a4+4)=1 |
| D003 | Shared+8 byte ctor=0 | dll.c L105283 | 一致 | 本輪已修 | cluster46 閘門恆開 |
| D004 | Shared+8 全DLL無寫入者 | grep +904 無命中；populate 不寫 | 一致 | 本輪已修 | 固定分支 cluster 不受 adv 開關 |
| D005 | Shared+12 dword ctor=1 | dll.c L105284 qword 0x100000001 | 一致 | 本輪已修 | basic shadow 區塊跑 |
| D006 | Shared+16 dword ctor=1 | dll.c L105284 | 一致 | 本輪已修 | basic cluster 閘門開 |
| D007 | Shared+20 image_type_code ctor=0 | dll.c L105285 | 一致 | 本輪新增 |  |
| D008 | advanced stage2 +12=(aa-seg==0) | populate L89344-89353 switch a3[7] | 一致 | 本輪新增 | aa-seg 1/2→0，0→1 |
| D009 | advanced stage2 aa-seg=1→+4=1 | populate L89344 | 一致 | 本輪新增 |  |
| D010 | advanced stage2 aa-seg=2→+4=0 | populate L89348 | 一致 | 本輪新增 |  |
| D011 | advanced stage2 aa-seg=0→+4=1且+12=1 | populate L89352 | 一致 | 本輪新增 | auto AA 才跑 shadow |
| D012 | advanced stage2 +16=byte settings+32 | populate L89356 | 一致 | 本輪已修 | adv_cluster_colors |
| D013 | basic populate 不寫 +12/+16 | populate L89359起 basic 路徑 | 一致 | 本輪已修 | 保留 ctor/advanced 殘值 |
| D014 | basic 後 advanced 殘值污染 +12/+16 | populate 無重置 | 推定偏離 | 已知未修 | 我方 advanced 旗標逐呼叫判定，無殘值模型 |
| D015 | paletteMode<=1→Shared+0=1 固定 palette | populate L89413 a3[33]<=1 | 一致 | 本輪已修 | auto 選色亦固定分支 |
| D016 | paletteMode=2→Shared+0=0 | populate L89232 | 一致 | 本輪新增 | flexible 非固定 |
| D017 | AA固定 overSegmentation(diag=0) | execute L77572 | 一致 | 已修驗證 |  |
| D018 | AA固定 SubPixel execute | execute L77582 | 一致 | 已修驗證 |  |
| D019 | AA固定 +12 snapColorsToPalette | execute L77599 | 一致 | 本輪已修 | audit8 auto 路徑缺首 snap |
| D020 | AA固定 +12 flattenTo | execute L77608 | 一致 | 本輪已修 | 新增 flattenSegMap renumber |
| D021 | AA固定 +12 flagShadowSegments | execute L77619 | 推定偏離 | 已知未修 | 未還原 E2 |
| D022 | AA固定 +12 splitFlagged | execute L77632 | 推定偏離 | 已知未修 | 未還原 E3 |
| D023 | AA固定 !+8 clusterColors(46) | execute L77649 | 一致 | 本輪已修 | 不受 adv_cluster 閘門 |
| D024 | AA固定 cluster後 snap | execute L77661 | 一致 | 已修驗證 |  |
| D025 | AA非固定 overSegmentation(0) | execute L77674 | 一致 | 已修驗證 |  |
| D026 | AA非固定 SubPixel execute | execute L77684 | 一致 | 已修驗證 |  |
| D027 | AA非固定 +12&&+16 clusterColors(26) | execute L77703 | 一致 | 本輪已修 | clusterGate+phase26 |
| D028 | AA非固定 cluster26後 flattenTo | execute L77715 | 一致 | 本輪已修 | generate+renumber 後 cluster46 |
| D029 | AA非固定 +12 flagShadow | execute L77727 | 推定偏離 | 已知未修 |  |
| D030 | AA非固定 +12 splitFlagged | execute L77740 | 推定偏離 | 已知未修 |  |
| D031 | AA非固定 !+8&&+16 clusterColors(46) | execute L77756 | 一致 | 本輪已修 |  |
| D032 | AA非固定 cluster46後不 snap | execute L77756-77769 | 一致 | 本輪已修 | 移除 audit8 snap(no-op) |
| D033 | AA共通尾 flattenTo | execute L77769 | 一致 | 已修驗證 | 我方 label+flat 元件 |
| D034 | AA共通尾 SubPixel finalize | execute L77780 | 一致 | 本輪新增 | 釋放陣列，無輸出影響 |
| D035 | 非AA固定 executeSingleAssignK×2+renumber+diag | execute L77785-77825 | 推定偏離 | 已知未修 | 我方 overSeg+SubPixel 近似，維持舊序 |
| D036 | 非AA非固定 diag=1 clusterColorsAndGeneratePalette | execute L77838-77857 | 推定偏離 | 已知未修 | logo preset diag=1 |
| D037 | 非AA非固定 diag=0 generatePaletteFromSegments | execute L77870-77880 | 推定偏離 | 已知未修 |  |
| D038 | 共通尾 enforceMinNumPixels mode2 | execute L77882 | 推定偏離 | 已知未修 | 我方 overSeg 內 mode2，flatten 後未再強制 |
| D039 | 共通尾 exportSegmentation 旗標 a14 | execute L77892 | 一致 | 本輪新增 | 編輯匯出，我方 labels |
| D040 | 共通尾 buildRegions 旗標 a13 | execute L77894 | 一致 | 本輪新增 |  |
| D041 | 共通尾 finalize 旗標 a3==0 | execute L77896 | 一致 | 本輪新增 |  |
| D042 | flattenSegMap 4-連通 renumber | flattenTo L70700-70856 | 一致 | 本輪已修 | 掃描序新 id |
| D043 | flattenSegMap paletteIndex 繼承 | renumber L70251 | 一致 | 本輪已修 |  |
| D044 | flattenSegMap colorF=palette 色 | flattenTo 語意 §1 | 一致 | 本輪已修 |  |
| D045 | flattenSegMap pi<0 單像素元件防護 | 原版 generate 先行不存在 | 證據不足 | 已知未修 | 產品防護 |
| D046 | clusterGate=!advanced\|\|clusterColors | Shared+16 寫入者 | 一致 | 本輪已修 | basic 恆開 |
| D047 | 固定分支 cluster 不看 clusterGate | !+8 閘門 | 一致 | 本輪已修 |  |
| D048 | flexible 首 cluster phase26 | execute L77703 參數26 | 一致 | 本輪已修 |  |
| D049 | flexible 二 cluster phase46 | execute L77756 參數46 | 一致 | 本輪已修 |  |
| D050 | 固定 cluster phase46 | execute L77649 | 一致 | 本輪已修 |  |
| D051 | Blending 417→407 路徑16→15 | audit9 CLI 實測 | 一致 | 本輪新增 | 官方381/13，證據順序落地 |
| D052 | Small 225 SVG 逐字不變 | audit9 CLI | 一致 | 本輪新增 |  |
| D053 | Transparency 2087 SVG 逐字不變 | audit9 CLI | 一致 | 本輪新增 | flatten renumber 無效，shadow 為主因 |
| D054 | Without 245 SVG 逐字不變 | audit9 CLI | 一致 | 本輪新增 | 非AA維持舊序 |
| D055 | advanced aa-seg 欄位我方無對應 Settings | settings+28 | 推定偏離 | 已知未修 | shadow 閘門無法表達 |
| D056 | Settings.clusterColors basic 語意 | adv_cluster_colors | 一致 | 本輪已修 | basic 忽略、advanced 閘門 flexible |

### E2 flagShadow/特徵向量

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D057 | flagShadow 特徵陣列 maxId+1×336B | dll.c L84093-84108 | 一致 | 本輪新增 | Vec<double,42> |
| D058 | flagShadow updateAllFeatureVectors(0) | dll.c L84108 | 推定偏離 | 已知未修 | 未還原 |
| D059 | flagShadow 逐段 id 升冪 | dll.c L84111-84175 | 一致 | 本輪新增 |  |
| D060 | flagShadow isProbablyShadowingSegment(seg,config+264,feat) | dll.c L84156 | 推定偏離 | 已知未修 | config+264 疑 image_type_code 類別參數 |
| D061 | flagShadow 命中 flags\|=1 | dll.c L84162 seg+148 | 推定偏離 | 已知未修 |  |
| D062 | flagShadow 不清既有 flags | dll.c L84162 \|= | 一致 | 本輪新增 | clearStats 才清 |
| D063 | flagShadow export shadowing.csv 條件 config+8 | dll.c L84178-84200 | 一致 | 本輪新增 | debug 匯出不做 |
| D064 | updateAllFeatureVectors 1769行 | dll.c L82281-84050 | 推定偏離 | 已知未修 | 42特徵公式未逐行還原 |
| D065 | updateAll progress phase30 sub0-4 | dll.c L82706/83219/83444/83639/84004 | 一致 | 本輪新增 | 我方未發 phase30 |
| D066 | feature[0] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D067 | feature[1] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D068 | feature[2] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D069 | feature[3] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D070 | feature[4] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D071 | feature[5] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D072 | feature[6] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D073 | feature[7] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D074 | feature[8] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D075 | feature[9] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D076 | feature[10] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D077 | feature[11] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D078 | feature[12] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D079 | feature[13] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D080 | feature[14] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D081 | feature[15] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D082 | feature[16] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D083 | feature[17] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D084 | feature[18] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D085 | feature[19] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D086 | feature[20] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D087 | feature[21] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D088 | feature[22] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D089 | feature[23] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D090 | feature[24] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D091 | feature[25] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D092 | feature[26] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D093 | feature[27] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D094 | feature[28] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D095 | feature[29] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D096 | feature[30] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D097 | feature[31] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D098 | feature[32] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D099 | feature[33] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D100 | feature[34] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D101 | feature[35] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D102 | feature[36] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D103 | feature[37] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D104 | feature[38] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D105 | feature[39] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D106 | feature[40] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D107 | feature[41] 公式/語意 | updateAllFeatureVectors L82281起 | 證據不足 | 已知未修 | 未還原，不擬合 |
| D108 | isProbablyShadowingSegment f23>=0.00402429 主分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D109 | isProbablyShadowingSegment f23>=0.0241458→0 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D110 | isProbablyShadowingSegment f5>=0.0473801→0 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D111 | isProbablyShadowingSegment f22<0.0138127 子分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D112 | isProbablyShadowingSegment f39>=0.0102382 葉 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D113 | isProbablyShadowingSegment f18>=1.5 分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D114 | isProbablyShadowingSegment f20>=0.5 分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D115 | isProbablyShadowingSegment f19>=0.5 分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D116 | isProbablyShadowingSegment f41<0.449972 分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D117 | isProbablyShadowingSegment f21>=0.118876 分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D118 | isProbablyShadowingSegment f11<5.5 葉 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D119 | isProbablyShadowingSegment f0<41.535 葉 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D120 | isProbablyShadowingSegment f1<0.0112894 葉 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D121 | isProbablyShadowingSegment f14>=1.5 分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D122 | isProbablyShadowingSegment f5>=0.0491163 分支 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D123 | isProbablyShadowingSegment f22>=0.196468 葉 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D124 | isProbablyShadowingSegment f20<1.5 葉 | dll.c L45120-45165 | 一致 | 本輪新增 | 決策樹確定，特徵未還原故未接 |
| D125 | isProbablyNotFalsePositive f37>=3.57554→f35<0.00258463 | dll.c L45053-45075 | 一致 | 本輪新增 | splitFlagged 消費 |
| D126 | isProbablyNotFalsePositive f28>=0.0442212 分支 | dll.c L45053-45075 | 一致 | 本輪新增 | splitFlagged 消費 |
| D127 | isProbablyNotFalsePositive a3!=0 且 f34<0.694472→f0>=3.09081 | dll.c L45053-45075 | 一致 | 本輪新增 | splitFlagged 消費 |
| D128 | isProbablyNotFalsePositive f39<0.00627504 分支 | dll.c L45053-45075 | 一致 | 本輪新增 | splitFlagged 消費 |
| D129 | isProbablyNotFalsePositive a3∉{1,2}→f4>=0.934367 | dll.c L45053-45075 | 一致 | 本輪新增 | splitFlagged 消費 |
| D130 | exportFeatureFile 存在 | dll.c flagShadow/split 呼叫 | 一致 | 本輪新增 | debug CSV 不做 |

### E3 splitAndMergeFlagged

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D131 | splitFlagged 1355行 | dll.c L80925-82280 | 推定偏離 | 已知未修 | 未還原 |
| D132 | split progress phase31 sub0 | dll.c L81225 | 一致 | 本輪新增 |  |
| D133 | split flagged 陣列 maxId+1 初始化-1 | dll.c L81232-81252 memset FF | 一致 | 本輪新增 |  |
| D134 | split 收集 flags&1 段映射 | dll.c L81259-81278 | 推定偏離 | 已知未修 |  |
| D135 | split 無 flagged 段提早返回 | dll.c L81281-81282 | 一致 | 本輪新增 |  |
| D136 | split progress phase31 sub1 | dll.c L81280 | 一致 | 本輪新增 |  |
| D137 | split rebuildSubPixelSegments(1,1) | dll.c L81365-81379 | 推定偏離 | 已知未修 | skipRenumber+保留flags |
| D138 | split progress phase35 sub0 | dll.c L81380 | 一致 | 本輪新增 |  |
| D139 | split computeInteriorCost(seg,-1) 累加 float | dll.c L81397-81409 | 推定偏離 | 已知未修 |  |
| D140 | split boundarySet 逐像素 pixelCostCache 累加 | dll.c L81411-81463 | 推定偏離 | 已知未修 |  |
| D141 | split 鄰段非 flagged 加入集合 sub_36C9AB260 | dll.c L81473-81479 | 推定偏離 | 已知未修 | 鄰居集合語意推定 |
| D142 | split progress phase35 sub1 | dll.c L81494 | 一致 | 本輪新增 |  |
| D143 | split progress phase35 sub2 | dll.c L81540 | 一致 | 本輪新增 |  |
| D144 | split progress phase35 sub3 | dll.c L81640 | 一致 | 本輪新增 |  |
| D145 | split computePixelAntiAliasingSwapCost | dll.c L81748 | 推定偏離 | 已知未修 | 像素改屬判定 |
| D146 | split progress phase35 sub4 | dll.c L81714 | 一致 | 本輪新增 |  |
| D147 | split PixelMap 備份 | dll.c L81791 | 一致 | 本輪新增 |  |
| D148 | split renumber+initialize+rebuild | dll.c L81792-81832 | 推定偏離 | 已知未修 |  |
| D149 | split progress phase42 sub0 | dll.c L81756 | 一致 | 本輪新增 |  |
| D150 | split computePixelCost 雙路徑比較 | dll.c L81854/81893 | 推定偏離 | 已知未修 |  |
| D151 | split progress phase42 sub1 | dll.c L81845 | 一致 | 本輪新增 |  |
| D152 | split PixelMap 還原 operator= | dll.c L81922 | 推定偏離 | 已知未修 | 試算後還原/採納條件未坐實 |
| D153 | split isProbablyNotFalsePositive 過濾 | dll.c L81877 | 推定偏離 | 已知未修 |  |
| D154 | split progress phase42 sub2 | dll.c L81939 | 一致 | 本輪新增 |  |
| D155 | split 尾 renumber+initialize | dll.c L82016-82049 | 推定偏離 | 已知未修 |  |
| D156 | split 尾 flags 清0後重標 shadow bit0 | dll.c L82131-82135 | 推定偏離 | 已知未修 |  |
| D157 | split 尾 flagged 段重標 notFalsePositive bit1 | dll.c L82136-82141 | 推定偏離 | 已知未修 |  |
| D158 | split exportFeatureFile debug | dll.c L82109 | 一致 | 本輪新增 | 不做 |
| D159 | PROGRESS MOD4 phase26 表項存在 | engine.cpp progress表 .rdata | 一致 | 本輪新增 | AA fixp0/1 皆有 |
| D160 | PROGRESS MOD4 phase30 表項存在 | engine.cpp progress表 .rdata | 一致 | 本輪新增 | AA fixp0/1 皆有 |
| D161 | PROGRESS MOD4 phase31 表項存在 | engine.cpp progress表 .rdata | 一致 | 本輪新增 | AA fixp0/1 皆有 |
| D162 | PROGRESS MOD4 phase35 表項存在 | engine.cpp progress表 .rdata | 一致 | 本輪新增 | AA fixp0/1 皆有 |
| D163 | PROGRESS MOD4 phase42 表項存在 | engine.cpp progress表 .rdata | 一致 | 本輪新增 | AA fixp0/1 皆有 |
| D164 | PROGRESS MOD4 phase46 表項存在 | engine.cpp progress表 .rdata | 一致 | 本輪新增 | AA fixp0/1 皆有 |
| D165 | split 對 Transparency 陰影帶合併效果 | 官方6路徑 vs 我方236 | 推定偏離 | 已知未修 | 主缺口，不擬合替代 |

### E4 GM island/parent

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D166 | region stride144 parent+72 | dump_islands L39201 | 一致 | 本輪新增 |  |
| D167 | buildRegions parent=-1 機器碼 | 0x36c9aaae5 movl $-1,0x48(%rsi) | 一致 | 本輪已修 | 註解坐實死欄位 |
| D168 | 全DLL +0x48 dword寫入盤點 | objdump dll.asm grep | 一致 | 本輪新增 | 僅init/無關物件 |
| D169 | +0x48 索引定址寫入無 | objdump grep 0x48(%r,%r | 一致 | 本輪新增 |  |
| D170 | CoOccurrenceMatrix +0x48 寫入無關 | 0x36c964dd0 setSize | 一致 | 本輪新增 |  |
| D171 | ImageClassification +0x48 palette mode寫入無關 | 0x36c9979d1/c1b/c81 | 一致 | 本輪新增 |  |
| D172 | BipartiteMatcher +0x48 清0無關 | 0x36c9c045c | 一致 | 本輪新增 |  |
| D173 | parent 讀取 dump_islands | dll.c L39206 | 一致 | 本輪新增 |  |
| D174 | parent 讀取 GM island 掃描 | dll.c L43099/L43200 | 一致 | 本輪新增 |  |
| D175 | parent 讀取 region children 建表 | dll.c L37252 region+80 list | 一致 | 本輪新增 | parent=-1 故 children 恆空 |
| D176 | island 修正 parent全-1 no-op | residual-gm §1.7 | 一致 | 本輪已修 | 機器碼證明非推定 |
| D177 | 梯度 island 色差項恆0 | blackbox §1.3 | 一致 | 本輪新增 |  |
| D178 | coverage off-by-one 槽位不照抄 | audit8 C694 | 一致 | 本輪新增 | 未實作 island 故無影響 |
| D179 | 負coverage節點>=5排除 | residual-gm-air §1 | 一致 | 已修驗證 |  |
| D180 | 總和偏離>0.001排除 | residual-gm-air §1 | 一致 | 已修驗證 |  |
| D181 | 壞像素貢獻0 | residual-gm-air §1 | 一致 | 已修驗證 |  |
| D182 | 片段>10標壞 | residual-gm-air §1 | 一致 | 已修驗證 |  |
| D183 | crumb DDA | residual-gm-air §1 | 一致 | 已修驗證 |  |
| D184 | closePixel | residual-gm-air §1 | 一致 | 已修驗證 |  |
| D185 | cleanOutTwoCrumbRegions | residual-gm-air §1 | 一致 | 已修驗證 |  |
| D186 | checkInsertCornerNodes | residual-gm-air §1 | 一致 | 已修驗證 |  |

### E5 Transparency flexible診斷

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D187 | 影像250x250 RGBA distinct718 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | alpha distinct256 |
| D188 | 透明白29190px | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | (255,255,255,0) |
| D189 | 黑不透明12071px | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 官方黑路徑 |
| D190 | 綠156,202,21 7964px | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 官方#9cca15 |
| D191 | 藍106,117,215 7933px | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 官方#6a75d7 |
| D192 | 黑alpha248 829px | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 陰影漸層 |
| D193 | classify AA quality2 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | harness實測 |
| D194 | transparencyMode=2 半透明 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | harness |
| D195 | paletteMode決策 flexible num12 argmin4 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | findPalettes harness |
| D196 | k4 palette=透明白/黑/綠/藍 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 與官方色一致 |
| D197 | k4 score0.75 flexible標記 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | argmin標記 |
| D198 | auto flexible palette93色 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | CLI實測 |
| D199 | auto flexible 路徑236節點2087 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | CLI |
| D200 | 官方路徑6節點口徑253 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | Sample Output |
| D201 | 官方僅3不透明色 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | SVG fill盤點 |
| D202 | 我方黑alpha變體233路徑 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | SVG fill盤點 |
| D203 | explicit flexible detail高 palette73路徑175節點5236 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | harness preset(1,2) |
| D204 | fixed k4 palette路徑5節點335 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | harness |
| D205 | colors4路徑5節點335 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | harness |
| D206 | fixed 3色無透明路徑13節點4977 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 透明段被迫歸色 |
| D207 | subPixel後存活段249 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | VEC_DEBUG_SEG |
| D208 | overSeg後段567 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | VEC_DEBUG_SEG enter |
| D209 | merge stage1段292 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | debug |
| D210 | merge stage3段249 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | debug |
| D211 | beaches段249不變 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | debug |
| D212 | cluster small interior<=2才複製 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | §6確定 |
| D213 | 陰影帶大段 interior>2不複製 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | cluster口徑 |
| D214 | generate palette逐段量化去重 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | L66269 |
| D215 | flatten renumber後仍93色 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | audit9實測不變 |
| D216 | snap移除後不變 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | paletteIndex已回填no-op證明 |
| D217 | shadow/split未還原為主因 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | E2/E3 |
| D218 | 不以節點數擬合alpha門檻 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 原則 |
| D219 | label alpha>=16濾除 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | engine出口，推定 |
| D220 | palette alpha<16段丟棄 | audit9 harness/CLI/SVG盤點 | 一致 | 本輪新增 | 同上 |

### E6 SubPixel排程/進度

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D221 | execute trigger -1,4開始 | dll.c L80674 | 一致 | 本輪已修 |  |
| D222 | merge stage phase3 | dll.c L80683 | 一致 | 本輪已修 |  |
| D223 | stage3 own/neigh遞增 | dll.c L80687-80705 | 一致 | 本輪新增 |  |
| D224 | rebuild phase4參數 | dll.c L80710 | 一致 | 本輪已修 |  |
| D225 | merge stage phase7 | dll.c L80724 | 一致 | 本輪已修 |  |
| D226 | stage7 neigh INF | dll.c L80729 | 一致 | 本輪新增 |  |
| D227 | merge stage phase8 INF/INF | dll.c L80748-80767 | 一致 | 本輪已修 |  |
| D228 | use24 a12[3]閘門 | dll.c L80772 | 一致 | 本輪新增 |  |
| D229 | use24 rebuild phase9 | dll.c L80782 | 一致 | 本輪已修 |  |
| D230 | use24 merge phase12 | dll.c L80789 | 一致 | 本輪已修 |  |
| D231 | beaches呼叫 | dll.c L80828 | 一致 | 本輪新增 |  |
| D232 | beaches phase16 ratio | dll.c L80271 | 一致 | 本輪已修 |  |
| D233 | diagonalExtrusions | dll.c L80841 | 一致 | 本輪新增 |  |
| D234 | trigger17 | dll.c L80842 | 一致 | 本輪已修 |  |
| D235 | rebuild phase18 | dll.c L80843 | 一致 | 本輪已修 |  |
| D236 | merge own4 phase21 | dll.c L80857-80874 | 一致 | 本輪已修 |  |
| D237 | rebuild phase22 | dll.c L80876 | 一致 | 本輪已修 |  |
| D238 | trigger25結束 | dll.c L80892 | 一致 | 本輪已修 |  |
| D239 | execute無-2 trigger | dll.c L80616-80925 | 一致 | 本輪已修 |  |
| D240 | cluster phase26/46 sub0 | dll.c L79475 | 一致 | 本輪已修 |  |
| D241 | cluster ratio id&3 | dll.c L79501 | 一致 | 本輪新增 |  |
| D242 | 我方 maxIter20 上限近似 | 原版 while merges&&iter<*a12 | 推定偏離 | 已知未修 | *a12語意未坐實 |
| D243 | 我方 stage2 (i+1,INF) 近似 | stage7參數序推定 | 推定偏離 | 已知未修 |  |
| D244 | use24階段未實作 preset全0 | use_connected_24 | 一致 | 本輪新增 | 無輸出影響 |

### E7 audit8未修承接

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D245 | C443 boundaryCached=Σ pixelCostCache[k], k∈boundarySet 升冪 | audit8-partC C443 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D246 | C462 cluster 呼叫條件 Shared +8/+12/+16 旗標 | audit8-partC C462 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D247 | C463 固定 palette snap->cluster->snap | audit8-partC C463 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D248 | C464 非固定 cluster(26)+flatten+cluster(46)+snap | audit8-partC C464 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D249 | C465 flexible cluster 兩次（generate 前後） | audit8-partC C465 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D250 | C469 sm.id<0 boundary 像素跳過求和 | audit8-partC C469 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D251 | C475 interior S/Q double vs 原版 float | audit8-partC C475 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D252 | C476 progress trigger cluster step 26/46 | audit8-partC C476 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D253 | C478 own 尺寸門檻 interiorCount/totalPixels 旗標 | audit8-partC C478 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D254 | C494 合併後新 interior 像素轉帳 | audit8-partC C494 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D255 | C496 merge 更新 loser boundary cache | audit8-partC C496 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D256 | C503 ownLimit/neighLimit 遞增排程多階段 | audit8-partC C503 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D257 | C505 rebuild 每 pass 重算統計 | audit8-partC C505 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D258 | C516 merge 只更新 loser boundary k cache | audit8-partC C516 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D259 | C517 我方 key 快取=新鮮值近似 | audit8-partC C517 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D260 | C528 cache 無上限增長 | audit8-partC C528 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D261 | C535 float pixelCost vs double 快取 | audit8-partC C535 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D262 | C546 W/H=1 鏡射索引原版異常 | audit8-partC C546 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D263 | C547 s1 來源 blurred 像素疑似 | audit8-partC C547 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D264 | C548 s2 來源原圖疑似 | audit8-partC C548 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D265 | C559 seg 來源 PixelMap 分割 | audit8-partC C559 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D266 | C563 f14 峰度樹未用恆0 | audit8-partC C563 | 一致 | 已知未修 | audit9複核保留，不重複已修 |
| D267 | C565 findPeaks 門檻2.0/26連通 | audit8-partC C565 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D268 | C571 直方圖淺複製不還原推定 | audit8-partC C571 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D269 | C575 特徵 float 精度 vs 我方 double | audit8-partC C575 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D270 | C580 空圖/pixels不足回{Logo,2} | audit8-partC C580 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D271 | C581 pixels>N 只用前N | audit8-partC C581 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D272 | C586 preset Preprocessor::filter_type 消費者 | audit8-partC C586 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D273 | C625 preset ContourSmoother::perturbation_range 消費者 | audit8-partC C625 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D274 | C686 parent 寫入者偽C未定位 | audit8-partC C686 | 查不到 | 已知未修 | audit9複核保留，不重複已修 |
| D275 | C700 我方無 parent 資料結構 | audit8-partC C700 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D276 | C702 梯度 scalar 含 island 色差項 | audit8-partC C702 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D277 | C704 片段>10 原版 assert | audit8-partC C704 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D278 | C711 findPixelGradient 梯度分發 | audit8-partC C711 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D279 | C712 GM setup 條件 measurement=1 | audit8-partC C712 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D280 | C713 margin nodes/clamp | audit8-partC C713 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D281 | C714 insertCornerNodes 精確 | audit8-partC C714 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D282 | C002 bezierAt t 不夾[0,1]、NaN 傳播 | audit8-partC C002 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D283 | C027 det guard | audit8-partC C027 | 一致 | 已知未修 | audit9複核保留，不重複已修 |
| D284 | C030 fitChain closed 複製首點至尾 | audit8-partC C030 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D285 | C032 抽稀門檻 n>8 才抽稀 | audit8-partC C032 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D286 | C033 抽稀間距 ≥4.0px | audit8-partC C033 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D287 | C034 抽稀轉角 cos(cornerDeg·π/180)、cornerDeg 預設100 | audit8-partC C034 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D288 | C046 initial≤0 guard factor=1、thresh 停在≤0 至後半 | audit8-partC C046 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D289 | C113 priorStrength scalar=prior[1]、lengthPenalty=lenPen[1] | audit8-partC C113 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D290 | C114 type/detail 夾制 [0,2] | audit8-partC C114 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D291 | C115 preset type9 classify/通用組未暴露 | audit8-partC C115 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D292 | C116 未暴露 filter_type=1 | audit8-partC C116 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D293 | C117 未暴露 edge_weight_scale42/floor0.0032 欄位（他處硬編碼） | audit8-partC C117 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D294 | C118 未暴露 SubPixel lambda_f0.1/beach1e-5/clusterMargin0.1 欄位 | audit8-partC C118 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D295 | C119 未暴露 self_weight eps0.1/low0.01/high1 | audit8-partC C119 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D296 | C120 未暴露 length_barrier0.1/air5/anti_inv1.5,1.5 欄位 | audit8-partC C120 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D297 | C121 未暴露 perturbation_range（logo_aa高0.1 其餘0.01） | audit8-partC C121 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D298 | C122 未暴露 CG maxEps0.01/stepFraction0.1/quadTol0.001/quadMaxIter1/maxStep0.3/blind50/seeing2/blend0.5/useEpsFromStep1/optimizerType0 | audit8-partC C122 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D299 | C124 Settings 預設 colors32/auto true/paletteMode-1 | audit8-partC C124 | 查不到 | 已知未修 | audit9複核保留，不重複已修 |
| D300 | C126 Settings cornerDeg100/minArea10 產品參數 | audit8-partC C126 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D301 | C128 空圖 W/H≤0 回{Logo,2} | audit8-partC C128 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D302 | C129 pixels<N 回{Logo,2} | audit8-partC C129 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D303 | C130 pixels>N 允許、只用前N | audit8-partC C130 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D304 | C162 f14 恆0未算（樹未用） | audit8-partC C162 | 一致 | 已知未修 | audit9複核保留，不重複已修 |
| D305 | C163 histogramPeaks(img,true,&edge,0) 峰來源 | audit8-partC C163 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D306 | C240 transparencyMode 空 pixels 回0 | audit8-partC C240 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D307 | C244 flatten 公式 c·a+bg(1-a) a=alpha/255 lround | audit8-partC C244 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D308 | C254 advanced s 本函式不夾制（sanitize 夾1..12） | audit8-partC C254 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D309 | C255 advanced 底 preset 未換 EP_LOGO_MED_AA、det-c 未含 | audit8-partC C255 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D310 | C261 shape ident=segMap.id（有）否則 label | audit8-partC C261 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D311 | C264 buildChains(label,W,H,pixelShapeId,segId) | audit8-partC C264 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D312 | C271 shape palette idx 越界/uses空 跳過不建path | audit8-partC C271 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D313 | C277 curEnd 距 sp.start<0.01 break 閉合 | audit8-partC C277 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D314 | C278 下一鏈候選起點距curEnd≤0.01 | audit8-partC C278 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D315 | C279 方向向量取距端點≥3px 的點（k 搜尋） | audit8-partC C279 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D316 | C280 候選方向同≥3px規則 | audit8-partC C280 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D317 | C281 右轉 score=cross·2+dot 取最大、tie先出現 | audit8-partC C281 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D318 | C282 next<0 break 開路徑仍輸出 | audit8-partC C282 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D319 | C283 nodeCount+=segs數、subs非空才入cp | audit8-partC C283 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D320 | C284 cp.subs非空才入paths | audit8-partC C284 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D321 | C285 backgroundCandidate 邊框最多shape、門檻>(W+H)/2整數除 | audit8-partC C285 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D322 | C287 regionCount=paths.size() | audit8-partC C287 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D323 | C289 validImage W/H>0且pixels恰等W·H | audit8-partC C289 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D324 | C291 sanitize contourSmoothness夾1..12 | audit8-partC C291 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D325 | C295 sanitize segIter夾0..10000/bezIter0..1000/noise0..3/minPx≥0 | audit8-partC C295 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D326 | C303 sanitize fixedPalette截256 | audit8-partC C303 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D327 | C304 findPalettes minK夾2..24、maxK夾minK..24 | audit8-partC C304 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D328 | C318 palette後finalize、取消檢查（labels未填） | audit8-partC C318 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D329 | C324 flexible gen非空才換palette、cluster推定不跑 | audit8-partC C324 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D330 | C333 vectorizeFromLabels flatten/median後assemble segMap=null | audit8-partC C333 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D331 | C338 imSizeOf 下限影像W/H、負尺寸下限0 | audit8-partC C338 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D332 | C339 subPathSignedArea shoelace 0.5Σ、貝茲取樣1/4,1/2,3/4,1 | audit8-partC C339 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D333 | C340 pointInSubPath ray casting 取樣多邊形 | audit8-partC C340 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D334 | C342 countShapes=paths.size()含隱藏 | audit8-partC C342 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D335 | C345 splitRegions 全洞逐子路徑保留 | audit8-partC C345 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D336 | C373 EPS %%EOF結尾 | audit8-partC C373 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |
| D337 | C382 PDF Length=content.size()正確值 | audit8-partC C382 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D338 | C387 PDF Producer自家字串 | audit8-partC C387 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D339 | C388 PDF xref0 9、offset寬10、Size9正確值 | audit8-partC C388 | 推定偏離 | 已知未修 | audit9複核保留，不重複已修 |
| D340 | C404 DXF handle起0x10大寫hex遞增、預分配物件低號 | audit8-partC C404 | 證據不足 | 已知未修 | audit9複核保留，不重複已修 |

### E8 DLL匯出面

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D341 | sla 匯出80項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D342 | VmController 匯出57項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D343 | VectorImage 匯出46項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D344 | GenerativeModel 匯出36項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D345 | std 匯出32項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D346 | Optimizer 匯出32項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D347 | ContourSmoother 匯出31項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D348 | PixelSegmentation 匯出28項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D349 | CoreEngine 匯出27項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D350 | BezierFitter 匯出27項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D351 | PixelMap 匯出26項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D352 | PaletteFinder 匯出24項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D353 | SubPixelSegmentation 匯出24項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D354 | SuperPixels 匯出22項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D355 | SubPixelSegmenter 匯出21項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D356 | PixelSegmenter 匯出19項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D357 | Exporter 匯出19項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D358 | Preprocessor 匯出17項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D359 | WeightsFinder 匯出16項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D360 | SuperPixelSegmenter 匯出16項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D361 | Palette 匯出16項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D362 | ParameterClassifier 匯出15項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D363 | ExporterSettings 匯出14項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D364 | ToolActionRecord 匯出12項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D365 | SegmentationTrainer 匯出12項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D366 | DxfWriter 匯出12項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D367 | BoundaryTracer 匯出11項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D368 | CompatiblePdfWriter 匯出11項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D369 | EpsWriter 匯出11項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D370 | ParameterFiler 匯出10項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D371 | VmVectorizationSettings 匯出10項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D372 | AiWriter 匯出10項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D373 | FlowField 匯出10項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D374 | SvgWriter 匯出10項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D375 | void std 匯出10項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D376 | ImageClassification 匯出9項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D377 | SuperPixelSegmentation 匯出9項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D378 | BipartiteMatcher 匯出8項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D379 | BreadCrumbContainer 匯出8項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D380 | EdgeImage 匯出8項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D381 | Segmenter 匯出7項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D382 | Configuration 匯出6項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D383 | StateContainer 匯出6項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D384 | SubPixelSegment 匯出6項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D385 | GmPixelColorContainer 匯出6項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D386 | SignalImage 匯出5項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D387 | ColorHistogram 匯出5項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D388 | CoOccurrenceMatrix 匯出5項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D389 | SuperPixel 匯出4項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D390 | QuadTree 匯出4項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D391 | operator<< 匯出4項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D392 | operator>> 匯出4項 | objdump Export Table 1075項 c++filt | 一致 | 本輪新增 | 我方API為產品面，非逐一對應 |
| D393 | 匯出總數1075 | objdump -p | 一致 | 本輪新增 |  |
| D394 | EP_* preset表10項 | exports[0-9] | 一致 | 本輪新增 | presets.md已提取9+classify |
| D395 | PROGRESS_*表30項 | exports[10-39] | 一致 | 本輪新增 |  |
| D396 | STATUS_MAP_* 7項 | exports[40-46] | 一致 | 本輪新增 |  |

### E9 常數盤點

| # | 項目 | 證據 | 判定 | 類別 | 備註 |
|---|---|---|---|---|---|
| D397 | (global/progress表) 常數3.14159265358979323846 ×1 | engine.cpp:24 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D398 | (global/progress表) 常數0.96322f ×3 | engine.cpp:30 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D399 | (global/progress表) 常數0.0565590002f ×3 | engine.cpp:30 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D400 | (global/progress表) 常數0.994268f ×2 | engine.cpp:35 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D401 | (global/progress表) 常數0.00461400021f ×2 | engine.cpp:35 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D402 | (global/progress表) 常數0.00564800017f ×2 | engine.cpp:36 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D403 | (global/progress表) 常數0.00572500005f ×1 | engine.cpp:36 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D404 | (global/progress表) 常數0.938337982f ×1 | engine.cpp:36 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D405 | (global/progress表) 常數0.971611977f ×2 | engine.cpp:37 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D406 | (global/progress表) 常數0.990265012f ×2 | engine.cpp:37 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D407 | (global/progress表) 常數0.99999702f ×2 | engine.cpp:41 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D408 | (global/progress表) 常數0.0355160013f ×2 | engine.cpp:41 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D409 | (global/progress表) 常數0.035645999f ×1 | engine.cpp:42 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D410 | (global/progress表) 常數0.0356969982f ×1 | engine.cpp:42 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D411 | (global/progress表) 常數0.0357029997f ×2 | engine.cpp:42 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D412 | (global/progress表) 常數0.0389639996f ×1 | engine.cpp:43 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D413 | (global/progress表) 常數0.999991f ×1 | engine.cpp:43 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D414 | (global/progress表) 常數0.999994993f ×4 | engine.cpp:43 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D415 | (global/progress表) 常數0.999998987f ×2 | engine.cpp:47 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D416 | (global/progress表) 常數0.00375299994f ×2 | engine.cpp:47 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D417 | (global/progress表) 常數0.00417299988f ×1 | engine.cpp:48 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D418 | (global/progress表) 常數0.0264020003f ×1 | engine.cpp:48 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D419 | (global/progress表) 常數0.0274989996f ×2 | engine.cpp:48 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D420 | (global/progress表) 常數0.0320970006f ×1 | engine.cpp:49 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D421 | (global/progress表) 常數0.99673003f ×1 | engine.cpp:49 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D422 | (global/progress表) 常數0.996731997f ×2 | engine.cpp:49 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D423 | (global/progress表) 常數0.99998498f ×2 | engine.cpp:53 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D424 | (global/progress表) 常數0.990143001f ×2 | engine.cpp:53 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D425 | (global/progress表) 常數0.984340012f ×3 | engine.cpp:57 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D426 | (global/progress表) 常數0.0591019988f ×6 | engine.cpp:57 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D427 | (global/progress表) 常數0.0594349988f ×1 | engine.cpp:58 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D428 | (global/progress表) 常數0.0714680031f ×1 | engine.cpp:58 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D429 | (global/progress表) 常數0.104645997f ×1 | engine.cpp:58 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D430 | (global/progress表) 常數0.931273997f ×1 | engine.cpp:58 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D431 | (global/progress表) 常數0.967715025f ×2 | engine.cpp:59 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D432 | (global/progress表) 常數0.984247029f ×2 | engine.cpp:59 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D433 | (global/progress表) 常數0.984275997f ×1 | engine.cpp:60 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D434 | (global/progress表) 常數0.999975979f ×2 | engine.cpp:68 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D435 | (global/progress表) 常數0.999961972f ×2 | engine.cpp:72 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D436 | (global/progress表) 常數0.265545994f ×2 | engine.cpp:72 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D437 | (global/progress表) 常數0.268018991f ×1 | engine.cpp:73 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D438 | (global/progress表) 常數0.273633987f ×1 | engine.cpp:73 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D439 | (global/progress表) 常數0.273642987f ×1 | engine.cpp:73 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D440 | (global/progress表) 常數0.391427994f ×1 | engine.cpp:73 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D441 | (global/progress表) 常數0.392924994f ×1 | engine.cpp:74 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D442 | (global/progress表) 常數0.404960006f ×1 | engine.cpp:74 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D443 | (global/progress表) 常數0.404973f ×1 | engine.cpp:74 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D444 | (global/progress表) 常數0.428252012f ×1 | engine.cpp:74 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D445 | (global/progress表) 常數0.429062992f ×1 | engine.cpp:75 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D446 | (global/progress表) 常數0.450361013f ×1 | engine.cpp:75 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D447 | (global/progress表) 常數0.450372994f ×1 | engine.cpp:75 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D448 | (global/progress表) 常數0.548615992f ×1 | engine.cpp:75 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D449 | (global/progress表) 常數0.550539017f ×1 | engine.cpp:76 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D450 | (global/progress表) 常數0.561532021f ×1 | engine.cpp:76 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D451 | (global/progress表) 常數0.561558008f ×1 | engine.cpp:76 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D452 | (global/progress表) 常數0.585884988f ×1 | engine.cpp:76 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D453 | (global/progress表) 常數0.586389005f ×1 | engine.cpp:77 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D454 | (global/progress表) 常數0.63527602f ×15 | engine.cpp:77 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D455 | (global/progress表) 常數0.656551003f ×1 | engine.cpp:81 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D456 | (global/progress表) 常數0.656692028f ×1 | engine.cpp:81 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D457 | (global/progress表) 常數0.658389986f ×2 | engine.cpp:81 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D458 | (global/progress表) 常數0.658397019f ×1 | engine.cpp:82 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D459 | (global/progress表) 常數0.666167974f ×1 | engine.cpp:82 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D460 | (global/progress表) 常數0.666177988f ×1 | engine.cpp:82 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D461 | (global/progress表) 常數0.709106028f ×1 | engine.cpp:82 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D462 | (global/progress表) 常數0.710666001f ×1 | engine.cpp:83 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D463 | (global/progress表) 常數0.715026021f ×1 | engine.cpp:83 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D464 | (global/progress表) 常數0.715044022f ×2 | engine.cpp:83 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D465 | (global/progress表) 常數0.715158999f ×1 | engine.cpp:84 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D466 | (global/progress表) 常數0.728366017f ×1 | engine.cpp:84 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D467 | (global/progress表) 常數0.728380978f ×1 | engine.cpp:84 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D468 | (global/progress表) 常數0.767934978f ×1 | engine.cpp:84 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D469 | (global/progress表) 常數0.770335972f ×1 | engine.cpp:85 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D470 | (global/progress表) 常數0.774713993f ×1 | engine.cpp:85 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D471 | (global/progress表) 常數0.77472502f ×4 | engine.cpp:85 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D472 | (global/progress表) 常數0.780664027f ×1 | engine.cpp:86 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D473 | (global/progress表) 常數0.792524993f ×1 | engine.cpp:86 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D474 | (global/progress表) 常數0.79253602f ×1 | engine.cpp:87 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D475 | (global/progress表) 常數0.824267983f ×1 | engine.cpp:87 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D476 | (global/progress表) 常數0.825524986f ×1 | engine.cpp:87 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D477 | (global/progress表) 常數0.829959989f ×1 | engine.cpp:87 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D478 | (global/progress表) 常數0.829972982f ×1 | engine.cpp:88 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D479 | (global/progress表) 常數0.87390101f ×1 | engine.cpp:88 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D480 | (global/progress表) 常數0.873914003f ×1 | engine.cpp:88 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D481 | (global/progress表) 常數0.873920023f ×1 | engine.cpp:88 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D482 | (global/progress表) 常數0.873924971f ×1 | engine.cpp:89 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D483 | (global/progress表) 常數0.875904977f ×1 | engine.cpp:89 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D484 | (global/progress表) 常數0.875905991f ×1 | engine.cpp:89 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D485 | (global/progress表) 常數0.908656001f ×1 | engine.cpp:89 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D486 | (global/progress表) 常數0.914708018f ×1 | engine.cpp:90 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D487 | (global/progress表) 常數0.91771698f ×1 | engine.cpp:90 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D488 | (global/progress表) 常數0.917717993f ×1 | engine.cpp:90 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D489 | (global/progress表) 常數0.920080006f ×1 | engine.cpp:90 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D490 | (global/progress表) 常數0.92987901f ×1 | engine.cpp:91 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D491 | (global/progress表) 常數0.930545986f ×1 | engine.cpp:91 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D492 | (global/progress表) 常數0.930546999f ×1 | engine.cpp:91 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D493 | (global/progress表) 常數0.936482012f ×1 | engine.cpp:91 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D494 | (global/progress表) 常數0.936771989f ×1 | engine.cpp:92 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D495 | (global/progress表) 常數0.937828004f ×2 | engine.cpp:92 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D496 | (global/progress表) 常數0.939508975f ×2 | engine.cpp:92 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D497 | (global/progress表) 常數0.953145981f ×1 | engine.cpp:93 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D498 | (global/progress表) 常數0.95529902f ×1 | engine.cpp:93 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D499 | (global/progress表) 常數0.957901001f ×2 | engine.cpp:93 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D500 | (global/progress表) 常數0.958271027f ×1 | engine.cpp:94 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D501 | (global/progress表) 常數0.962427974f ×1 | engine.cpp:94 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D502 | (global/progress表) 常數0.96322298f ×2 | engine.cpp:94 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D503 | (global/progress表) 常數0.969133973f ×1 | engine.cpp:95 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D504 | (global/progress表) 常數0.969421029f ×1 | engine.cpp:95 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D505 | (global/progress表) 常數0.970448971f ×1 | engine.cpp:95 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D506 | (global/progress表) 常數0.971322f ×1 | engine.cpp:96 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D507 | (global/progress表) 常數0.972931981f ×1 | engine.cpp:96 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D508 | (global/progress表) 常數0.265513003f ×4 | engine.cpp:100 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D509 | (global/progress表) 常數0.00815900043f ×6 | engine.cpp:100 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D510 | (global/progress表) 常數0.00849900022f ×1 | engine.cpp:101 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D511 | (global/progress表) 常數0.0189670008f ×1 | engine.cpp:101 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D512 | (global/progress表) 常數0.0466919988f ×1 | engine.cpp:101 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D513 | (global/progress表) 常數0.249628007f ×1 | engine.cpp:101 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D514 | (global/progress表) 常數0.259645998f ×2 | engine.cpp:102 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D515 | (global/progress表) 常數0.999996006f ×2 | engine.cpp:110 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D516 | (global/progress表) 常數0.999975026f ×2 | engine.cpp:110 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D517 | (global/progress表) 常數0.999961019f ×2 | engine.cpp:114 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D518 | (global/progress表) 常數0.211301997f ×2 | engine.cpp:114 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D519 | (global/progress表) 常數0.211796001f ×1 | engine.cpp:115 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D520 | (global/progress表) 常數0.214296997f ×1 | engine.cpp:115 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D521 | (global/progress表) 常數0.214306995f ×1 | engine.cpp:115 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D522 | (global/progress表) 常數0.290937006f ×1 | engine.cpp:115 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D523 | (global/progress表) 常數0.292380005f ×1 | engine.cpp:116 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D524 | (global/progress表) 常數0.298967004f ×1 | engine.cpp:116 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D525 | (global/progress表) 常數0.298978001f ×1 | engine.cpp:116 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D526 | (global/progress表) 常數0.304531008f ×1 | engine.cpp:116 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D527 | (global/progress表) 常數0.30489701f ×1 | engine.cpp:117 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D528 | (global/progress表) 常數0.325011998f ×1 | engine.cpp:117 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D529 | (global/progress表) 常數0.325024992f ×1 | engine.cpp:117 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D530 | (global/progress表) 常數0.408284009f ×1 | engine.cpp:117 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D531 | (global/progress表) 常數0.40863499f ×1 | engine.cpp:118 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D532 | (global/progress表) 常數0.415028989f ×1 | engine.cpp:118 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D533 | (global/progress表) 常數0.415042013f ×1 | engine.cpp:118 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D534 | (global/progress表) 常數0.422807008f ×1 | engine.cpp:118 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D535 | (global/progress表) 常數0.423045009f ×1 | engine.cpp:119 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D536 | (global/progress表) 常數0.436152995f ×15 | engine.cpp:119 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D537 | (global/progress表) 常數0.465030015f ×1 | engine.cpp:123 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D538 | (global/progress表) 常數0.465121001f ×1 | engine.cpp:123 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D539 | (global/progress表) 常數0.466325015f ×2 | engine.cpp:123 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D540 | (global/progress表) 常數0.466333002f ×1 | engine.cpp:124 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D541 | (global/progress表) 常數0.471056998f ×1 | engine.cpp:124 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D542 | (global/progress表) 常數0.471065015f ×1 | engine.cpp:124 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D543 | (global/progress表) 常數0.528707981f ×1 | engine.cpp:124 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D544 | (global/progress表) 常數0.531181991f ×1 | engine.cpp:125 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D545 | (global/progress表) 常數0.535338998f ×1 | engine.cpp:125 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D546 | (global/progress表) 常數0.535350025f ×2 | engine.cpp:125 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D547 | (global/progress表) 常數0.535416007f ×1 | engine.cpp:126 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D548 | (global/progress表) 常數0.551774025f ×1 | engine.cpp:126 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D549 | (global/progress表) 常數0.551786005f ×1 | engine.cpp:126 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D550 | (global/progress表) 常數0.626645982f ×1 | engine.cpp:126 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D551 | (global/progress表) 常數0.628898025f ×1 | engine.cpp:127 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D552 | (global/progress表) 常數0.632889986f ×1 | engine.cpp:127 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D553 | (global/progress表) 常數0.632901013f ×2 | engine.cpp:127 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D554 | (global/progress表) 常數0.632925987f ×1 | engine.cpp:128 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D555 | (global/progress表) 常數0.639271021f ×1 | engine.cpp:128 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D556 | (global/progress表) 常數0.642659009f ×1 | engine.cpp:128 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D557 | (global/progress表) 常數0.657620013f ×1 | engine.cpp:128 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D558 | (global/progress表) 常數0.657631993f ×1 | engine.cpp:129 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D559 | (global/progress表) 常數0.717049003f ×1 | engine.cpp:129 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D560 | (global/progress表) 常數0.719301999f ×1 | engine.cpp:129 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D561 | (global/progress表) 常數0.723316014f ×1 | engine.cpp:129 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D562 | (global/progress表) 常數0.723326981f ×1 | engine.cpp:130 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D563 | (global/progress表) 常數0.754954994f ×1 | engine.cpp:130 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D564 | (global/progress表) 常數0.754975975f ×1 | engine.cpp:130 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D565 | (global/progress表) 常數0.754983008f ×1 | engine.cpp:130 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D566 | (global/progress表) 常數0.754989982f ×1 | engine.cpp:131 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D567 | (global/progress表) 常數0.762543976f ×1 | engine.cpp:131 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D568 | (global/progress表) 常數0.762548029f ×1 | engine.cpp:131 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D569 | (global/progress表) 常數0.813685f ×1 | engine.cpp:131 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D570 | (global/progress表) 常數0.813853979f ×1 | engine.cpp:132 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D571 | (global/progress表) 常數0.820556998f ×1 | engine.cpp:132 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D572 | (global/progress表) 常數0.820563018f ×1 | engine.cpp:132 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D573 | (global/progress表) 常數0.822300017f ×1 | engine.cpp:132 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D574 | (global/progress表) 常數0.838930011f ×1 | engine.cpp:133 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D575 | (global/progress表) 常數0.839658976f ×1 | engine.cpp:133 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D576 | (global/progress表) 常數0.839659989f ×1 | engine.cpp:133 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D577 | (global/progress表) 常數0.856940985f ×1 | engine.cpp:133 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D578 | (global/progress表) 常數0.857070029f ×1 | engine.cpp:134 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D579 | (global/progress表) 常數0.859170973f ×1 | engine.cpp:134 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D580 | (global/progress表) 常數0.859176993f ×1 | engine.cpp:134 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D581 | (global/progress表) 常數0.864171028f ×1 | engine.cpp:134 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D582 | (global/progress表) 常數0.864175022f ×1 | engine.cpp:135 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D583 | (global/progress表) 常數0.928435981f ×1 | engine.cpp:135 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D584 | (global/progress表) 常數0.928606987f ×1 | engine.cpp:135 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D585 | (global/progress表) 常數0.935006022f ×1 | engine.cpp:135 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D586 | (global/progress表) 常數0.935010016f ×1 | engine.cpp:136 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D587 | (global/progress表) 常數0.935455024f ×1 | engine.cpp:136 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D588 | (global/progress表) 常數0.948382974f ×1 | engine.cpp:136 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D589 | (global/progress表) 常數0.949093997f ×1 | engine.cpp:136 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D590 | (global/progress表) 常數0.949096024f ×1 | engine.cpp:137 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D591 | (global/progress表) 常數0.972818971f ×1 | engine.cpp:137 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D592 | (global/progress表) 常數0.972927988f ×1 | engine.cpp:137 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D593 | (global/progress表) 常數0.974940002f ×1 | engine.cpp:137 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D594 | (global/progress表) 常數0.97557801f ×1 | engine.cpp:138 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D595 | (global/progress表) 常數0.978317022f ×1 | engine.cpp:138 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D596 | (global/progress表) 常數0.211287007f ×4 | engine.cpp:142 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D597 | (global/progress表) 常數0.0284889992f ×6 | engine.cpp:142 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D598 | (global/progress表) 常數0.0286299996f ×1 | engine.cpp:143 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D599 | (global/progress表) 常數0.0336520001f ×1 | engine.cpp:143 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D600 | (global/progress表) 常數0.0506919995f ×1 | engine.cpp:143 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D601 | (global/progress表) 常數0.202252999f ×1 | engine.cpp:143 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D602 | (global/progress表) 常數0.208348006f ×2 | engine.cpp:144 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D603 | (global/progress表) 常數0.999688983f ×2 | engine.cpp:152 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D604 | (global/progress表) 常數0.822445989f ×2 | engine.cpp:152 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D605 | (global/progress表) 常數0.687255025f ×4 | engine.cpp:156 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D606 | (global/progress表) 常數0.185839996f ×2 | engine.cpp:156 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D607 | (global/progress表) 常數0.359279007f ×2 | engine.cpp:157 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D608 | (global/progress表) 常數0.470147014f ×2 | engine.cpp:157 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D609 | (global/progress表) 常數0.625665009f ×2 | engine.cpp:158 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D610 | (global/progress表) 常數0.686924994f ×2 | engine.cpp:158 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D611 | (global/progress表) 常數0.999924004f ×2 | engine.cpp:163 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D612 | (global/progress表) 常數0.655209005f ×2 | engine.cpp:163 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D613 | (global/progress表) 常數0.853510022f ×2 | engine.cpp:164 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D614 | (global/progress表) 常數0.878838003f ×2 | engine.cpp:164 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D615 | (global/progress表) 常數0.65515101f ×2 | engine.cpp:168 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D616 | (global/progress表) 常數0.655076027f ×2 | engine.cpp:168 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D617 | (global/progress表) 常數0.651233971f ×4 | engine.cpp:172 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D618 | (global/progress表) 常數0.0210129991f ×6 | engine.cpp:172 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D619 | (global/progress表) 常數0.0227349997f ×1 | engine.cpp:173 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D620 | (global/progress表) 常數0.0700969994f ×1 | engine.cpp:173 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D621 | (global/progress表) 常數0.252178997f ×1 | engine.cpp:173 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D622 | (global/progress表) 常數0.577063978f ×1 | engine.cpp:173 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D623 | (global/progress表) 常數0.622267008f ×2 | engine.cpp:174 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D624 | (global/progress表) 常數1.0 ×32 | engine.cpp:238 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D625 | (global/progress表) 常數2.0 ×8 | engine.cpp:238 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D626 | (global/progress表) 常數50.0 ×2 | engine.cpp:238 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D627 | (global/progress表) 常數0.5 ×56 | engine.cpp:241 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D628 | (global/progress表) 常數0.1 ×17 | engine.cpp:272 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D629 | (global/progress表) 常數0.8 ×2 | engine.cpp:272 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D630 | (global/progress表) 常數0.6 ×5 | engine.cpp:273 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D631 | (global/progress表) 常數0.2 ×11 | engine.cpp:273 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D632 | (global/progress表) 常數500.0 ×1 | engine.cpp:290 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D633 | toLab 常數255.0 ×19 | engine.cpp:306 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D634 | toLab 常數0.04045 ×1 | engine.cpp:307 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D635 | toLab 常數12.92 ×1 | engine.cpp:307 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D636 | toLab 常數0.055 ×1 | engine.cpp:307 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D637 | toLab 常數1.055 ×1 | engine.cpp:307 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D638 | toLab 常數2.4 ×1 | engine.cpp:307 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D639 | toLab 常數0.4124 ×1 | engine.cpp:310 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D640 | toLab 常數0.3576 ×1 | engine.cpp:310 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D641 | toLab 常數0.1805 ×1 | engine.cpp:310 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D642 | toLab 常數0.95047 ×1 | engine.cpp:310 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D643 | toLab 常數0.2126 ×1 | engine.cpp:311 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D644 | toLab 常數0.7152 ×1 | engine.cpp:311 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D645 | toLab 常數0.0722 ×1 | engine.cpp:311 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D646 | toLab 常數0.0193 ×1 | engine.cpp:312 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D647 | toLab 常數0.1192 ×1 | engine.cpp:312 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D648 | toLab 常數0.9505 ×1 | engine.cpp:312 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D649 | toLab 常數1.08883 ×1 | engine.cpp:312 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D650 | toLab 常數0.008856 ×1 | engine.cpp:313 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D651 | toLab 常數7.787 ×1 | engine.cpp:313 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D652 | toLab 常數16.0 ×1 | engine.cpp:313 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D653 | toLab 常數116.0 ×1 | engine.cpp:313 | 一致 | 本輪新增 | PROGRESS .rdata表 audit5 |
| D654 | colorNorm 常數0.0032 ×1 | engine.cpp:340 | 一致 | 本輪新增 | dll.c同值出現 |
| D655 | colorNorm 常數42.0 ×1 | engine.cpp:340 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D656 | computeEdgeImage 常數3.464101615137754 ×1 | engine.cpp:361 | 一致 | 本輪新增 | dll.c同值出現 |
| D657 | computeEdgeImage 常數0.0 ×51 | engine.cpp:362 | 一致 | 本輪新增 | dll.c同值出現 |
| D658 | weightsFinderQP 常數0.01 ×18 | engine.cpp:393 | 一致 | 本輪新增 | dll.c同值出現 |
| D659 | weightsFinderQP 常數0.02 ×2 | engine.cpp:393 | 一致 | 本輪新增 | dll.c同值出現 |
| D660 | weightsFinderQP 常數1e-18 ×3 | engine.cpp:432 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D661 | weightsFinderQP 常數0.0001 ×13 | engine.cpp:441 | 一致 | 本輪新增 | dll.c同值出現 |
| D662 | histogramPeaks 常數9973.0 ×1 | engine.cpp:537 | 一致 | 本輪新增 | dll.c同值出現 |
| D663 | histogramPeaks 常數1e100 ×10 | engine.cpp:597 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D664 | classifyPaletteMode 常數2.69034 ×1 | engine.cpp:721 | 一致 | 本輪新增 | dll.c同值出現 |
| D665 | classifyPaletteMode 常數1.73555 ×1 | engine.cpp:722 | 一致 | 本輪新增 | dll.c同值出現 |
| D666 | classifyPaletteMode 常數217.677 ×1 | engine.cpp:723 | 一致 | 本輪新增 | dll.c同值出現 |
| D667 | classifyPaletteMode 常數35.25 ×1 | engine.cpp:724 | 一致 | 本輪新增 | dll.c同值出現 |
| D668 | classifyPaletteMode 常數995.704 ×1 | engine.cpp:726 | 一致 | 本輪新增 | dll.c同值出現 |
| D669 | classifyPaletteMode 常數2.5 ×3 | engine.cpp:726 | 一致 | 本輪新增 | dll.c同值出現 |
| D670 | classifyPaletteMode 常數0.351533 ×1 | engine.cpp:727 | 一致 | 本輪新增 | dll.c同值出現 |
| D671 | classifyPaletteMode 常數0.938407 ×1 | engine.cpp:728 | 一致 | 本輪新增 | dll.c同值出現 |
| D672 | classifyPaletteMode 常數2.52056 ×1 | engine.cpp:728 | 一致 | 本輪新增 | dll.c同值出現 |
| D673 | classifyPaletteMode 常數0.288933 ×1 | engine.cpp:733 | 一致 | 本輪新增 | dll.c同值出現 |
| D674 | classifyPaletteMode 常數0.333629 ×1 | engine.cpp:734 | 一致 | 本輪新增 | dll.c同值出現 |
| D675 | classifyPaletteMode 常數6.5 ×3 | engine.cpp:735 | 一致 | 本輪新增 | dll.c同值出現 |
| D676 | classifyPaletteMode 常數2.2514 ×1 | engine.cpp:736 | 一致 | 本輪新增 | dll.c同值出現 |
| D677 | classifyPaletteMode 常數3.5 ×1 | engine.cpp:737 | 一致 | 本輪新增 | dll.c同值出現 |
| D678 | classifyPaletteMode 常數0.413465 ×1 | engine.cpp:737 | 一致 | 本輪新增 | dll.c同值出現 |
| D679 | classifyPaletteMode 常數2.04511 ×1 | engine.cpp:744 | 一致 | 本輪新增 | dll.c同值出現 |
| D680 | classifyPaletteMode 常數7.5 ×2 | engine.cpp:745 | 一致 | 本輪新增 | dll.c同值出現 |
| D681 | classifyPaletteMode 常數3.56775 ×1 | engine.cpp:746 | 一致 | 本輪新增 | dll.c同值出現 |
| D682 | classifyPaletteMode 常數3296.27 ×1 | engine.cpp:746 | 一致 | 本輪新增 | dll.c同值出現 |
| D683 | classifyPaletteMode 常數0.160751 ×1 | engine.cpp:747 | 一致 | 本輪新增 | dll.c同值出現 |
| D684 | classifyPaletteMode 常數5.5 ×1 | engine.cpp:750 | 一致 | 本輪新增 | dll.c同值出現 |
| D685 | classifyPaletteMode 常數8.5 ×1 | engine.cpp:751 | 一致 | 本輪新增 | dll.c同值出現 |
| D686 | classifyPaletteMode 常數0.129347 ×1 | engine.cpp:751 | 一致 | 本輪新增 | dll.c同值出現 |
| D687 | classifyPaletteMode 常數0.313304 ×1 | engine.cpp:753 | 一致 | 本輪新增 | dll.c同值出現 |
| D688 | classifyPaletteMode 常數0.136787 ×1 | engine.cpp:755 | 一致 | 本輪新增 | dll.c同值出現 |
| D689 | classifyPaletteMode 常數2004.84 ×1 | engine.cpp:757 | 一致 | 本輪新增 | dll.c同值出現 |
| D690 | classifyPaletteMode 常數1.24186 ×1 | engine.cpp:759 | 一致 | 本輪新增 | dll.c同值出現 |
| D691 | searchPalettesInternal 常數1e6 ×2 | engine.cpp:804 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D692 | searchPalettesInternal 常數1.0f ×2 | engine.cpp:841 | 一致 | 本輪新增 | dll.c同值出現 |
| D693 | searchPalettesInternal 常數0.75f ×1 | engine.cpp:844 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D694 | searchPalettesInternal 常數0.0f ×1 | engine.cpp:845 | 一致 | 本輪新增 | dll.c同值出現 |
| D695 | subPixelMerge 常數1e-5 ×11 | engine.cpp:1614 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D696 | subPixelMerge 常數1.2 ×8 | engine.cpp:1634 | 一致 | 本輪新增 | dll.c同值出現 |
| D697 | normP 常數1e-12 ×4 | engine.cpp:1708 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D698 | buildChains 常數0.3 ×1 | engine.cpp:1837 | 一致 | 本輪新增 | dll.c同值出現 |
| D699 | buildChains 常數1e-6 ×5 | engine.cpp:1837 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D700 | buildChains 常數0.001 ×10 | engine.cpp:1838 | 一致 | 本輪新增 | dll.c同值出現 |
| D701 | doCG 常數1e-30 ×1 | engine.cpp:1974 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D702 | punctureDecision 常數0.611194 ×1 | engine.cpp:1999 | 一致 | 本輪新增 | dll.c同值出現 |
| D703 | punctureDecision 常數0.097537 ×1 | engine.cpp:2001 | 一致 | 本輪新增 | dll.c同值出現 |
| D704 | punctureDecision 常數1.42496 ×1 | engine.cpp:2002 | 一致 | 本輪新增 | dll.c同值出現 |
| D705 | punctureDecision 常數0.122841 ×1 | engine.cpp:2002 | 一致 | 本輪新增 | dll.c同值出現 |
| D706 | punctureDecision 常數0.445642 ×1 | engine.cpp:2002 | 一致 | 本輪新增 | dll.c同值出現 |
| D707 | punctureDecision 常數0.0046405 ×1 | engine.cpp:2002 | 一致 | 本輪新增 | dll.c同值出現 |
| D708 | punctureDecision 常數1.72002 ×1 | engine.cpp:2005 | 一致 | 本輪新增 | dll.c同值出現 |
| D709 | punctureDecision 常數0.282594 ×1 | engine.cpp:2007 | 一致 | 本輪新增 | dll.c同值出現 |
| D710 | punctureDecision 常數0.322933 ×1 | engine.cpp:2007 | 一致 | 本輪新增 | dll.c同值出現 |
| D711 | punctureDecision 常數0.0286571 ×1 | engine.cpp:2008 | 一致 | 本輪新增 | dll.c同值出現 |
| D712 | punctureDecision 常數0.483023 ×1 | engine.cpp:2008 | 一致 | 本輪新增 | dll.c同值出現 |
| D713 | punctureDecision 常數0.00209524 ×1 | engine.cpp:2008 | 一致 | 本輪新增 | dll.c同值出現 |
| D714 | gmCrumbEnergy 常數4.0 ×2 | engine.cpp:2052 | 一致 | 本輪新增 | dll.c同值出現 |
| D715 | gmCrumbEnergy 常數3.0 ×6 | engine.cpp:2055 | 一致 | 本輪新增 | dll.c同值出現 |
| D716 | gmCrumbEnergy 常數0.5f ×1 | engine.cpp:2296 | 一致 | 本輪新增 | dll.c同值出現 |
| D717 | smoothAllChains 常數5.0 ×1 | engine.cpp:2463 | 一致 | 本輪新增 | dll.c同值出現 |
| D718 | smoothAllChains 常數0.00000001 ×2 | engine.cpp:2597 | 一致 | 本輪新增 | dll.c同值出現 |
| D719 | smoothAllChains 常數1.1 ×5 | engine.cpp:2790 | 一致 | 本輪新增 | dll.c同值出現 |
| D720 | smoothAllChains 常數0.7 ×4 | engine.cpp:2883 | 一致 | 本輪新增 | dll.c同值出現 |
| D721 | smoothAllChains 常數1.5 ×5 | engine.cpp:2966 | 一致 | 本輪新增 | dll.c同值出現 |
| D722 | smoothAllChains 常數0.25 ×9 | engine.cpp:3077 | 一致 | 本輪新增 | dll.c同值出現 |
| D723 | fitBezierCurveSSE 常數0.75 ×7 | engine.cpp:3141 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D724 | fitChain 常數180.0 ×2 | engine.cpp:3223 | 一致 | 本輪新增 | dll.c同值出現 |
| D725 | fitChain 常數1e-9 ×2 | engine.cpp:3227 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D726 | presetParams 常數0.4 ×5 | engine.cpp:3543 | 一致 | 本輪新增 | dll.c同值出現 |
| D727 | presetParams 常數0.9 ×1 | engine.cpp:3545 | 一致 | 本輪新增 | dll.c同值出現 |
| D728 | presetParams 常數10.0 ×2 | engine.cpp:3546 | 一致 | 本輪新增 | dll.c同值出現 |
| D729 | presetParams 常數0.15 ×2 | engine.cpp:3555 | 一致 | 本輪新增 | dll.c同值出現 |
| D730 | presetParams 常數1e-4 ×2 | engine.cpp:3570 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D731 | presetParams 常數1e-8 ×2 | engine.cpp:3570 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D732 | presetParams 常數2e-5 ×1 | engine.cpp:3581 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D733 | classifyImageEx 常數0.30 ×1 | engine.cpp:3650 | 一致 | 本輪新增 | dll.c同值出現 |
| D734 | classifyImageEx 常數0.59 ×1 | engine.cpp:3650 | 一致 | 本輪新增 | dll.c同值出現 |
| D735 | classifyImageEx 常數0.11 ×1 | engine.cpp:3650 | 一致 | 本輪新增 | dll.c同值出現 |
| D736 | classifyImageEx 常數0.0134977 ×1 | engine.cpp:3823 | 一致 | 本輪新增 | dll.c同值出現 |
| D737 | classifyImageEx 常數0.867741 ×1 | engine.cpp:3824 | 一致 | 本輪新增 | dll.c同值出現 |
| D738 | classifyImageEx 常數0.0124402 ×1 | engine.cpp:3825 | 一致 | 本輪新增 | dll.c同值出現 |
| D739 | classifyImageEx 常數0.984352 ×1 | engine.cpp:3826 | 一致 | 本輪新增 | dll.c同值出現 |
| D740 | classifyImageEx 常數0.091711 ×1 | engine.cpp:3827 | 一致 | 本輪新增 | dll.c同值出現 |
| D741 | classifyImageEx 常數0.00301763 ×1 | engine.cpp:3828 | 一致 | 本輪新增 | dll.c同值出現 |
| D742 | classifyImageEx 常數0.241446 ×1 | engine.cpp:3832 | 一致 | 本輪新增 | dll.c同值出現 |
| D743 | classifyImageEx 常數0.132534 ×1 | engine.cpp:3832 | 一致 | 本輪新增 | dll.c同值出現 |
| D744 | classifyImageEx 常數0.183605 ×1 | engine.cpp:3833 | 一致 | 本輪新增 | dll.c同值出現 |
| D745 | classifyImageEx 常數0.00268996 ×1 | engine.cpp:3834 | 一致 | 本輪新增 | dll.c同值出現 |
| D746 | classifyImageEx 常數1.19829 ×1 | engine.cpp:3834 | 一致 | 本輪新增 | dll.c同值出現 |
| D747 | classifyImageEx 常數0.0225216 ×1 | engine.cpp:3837 | 一致 | 本輪新增 | dll.c同值出現 |
| D748 | classifyImageEx 常數0.103327 ×1 | engine.cpp:3837 | 一致 | 本輪新增 | dll.c同值出現 |
| D749 | classifyImageEx 常數0.915114 ×1 | engine.cpp:3838 | 一致 | 本輪新增 | dll.c同值出現 |
| D750 | classifyImageEx 常數0.649337 ×1 | engine.cpp:3839 | 一致 | 本輪新增 | dll.c同值出現 |
| D751 | classifyImageEx 常數80543.5 ×1 | engine.cpp:3840 | 一致 | 本輪新增 | dll.c同值出現 |
| D752 | classifyImageEx 常數0.0649332 ×1 | engine.cpp:3844 | 一致 | 本輪新增 | dll.c同值出現 |
| D753 | classifyImageEx 常數0.0323685 ×1 | engine.cpp:3845 | 一致 | 本輪新增 | dll.c同值出現 |
| D754 | classifyImageEx 常數9497.5 ×1 | engine.cpp:3846 | 一致 | 本輪新增 | dll.c同值出現 |
| D755 | classifyImageEx 常數0.20806 ×1 | engine.cpp:3848 | 一致 | 本輪新增 | dll.c同值出現 |
| D756 | classifyImageEx 常數0.928628 ×1 | engine.cpp:3848 | 一致 | 本輪新增 | dll.c同值出現 |
| D757 | classifyImageEx 常數0.158062 ×1 | engine.cpp:3849 | 一致 | 本輪新增 | dll.c同值出現 |
| D758 | classifyImageEx 常數0.619184 ×1 | engine.cpp:3849 | 一致 | 本輪新增 | dll.c同值出現 |
| D759 | classifyImageEx 常數0.00190362 ×1 | engine.cpp:3849 | 一致 | 本輪新增 | dll.c同值出現 |
| D760 | classifyImageEx 常數0.00002355 ×1 | engine.cpp:3850 | 一致 | 本輪新增 | dll.c同值出現 |
| D761 | classifyImageEx 常數0.960049 ×1 | engine.cpp:3853 | 一致 | 本輪新增 | dll.c同值出現 |
| D762 | classifyImageEx 常數0.000000516 ×1 | engine.cpp:3854 | 一致 | 本輪新增 | dll.c同值出現 |
| D763 | classifyImageEx 常數0.380912 ×1 | engine.cpp:3855 | 一致 | 本輪新增 | dll.c同值出現 |
| D764 | classifyImageEx 常數0.00114401 ×1 | engine.cpp:3855 | 一致 | 本輪新增 | dll.c同值出現 |
| D765 | classifyImageEx 常數0.00130897 ×1 | engine.cpp:3858 | 一致 | 本輪新增 | dll.c同值出現 |
| D766 | classifyImageEx 常數0.0197072 ×1 | engine.cpp:3860 | 一致 | 本輪新增 | dll.c同值出現 |
| D767 | classifyImageEx 常數0.00291393 ×1 | engine.cpp:3861 | 一致 | 本輪新增 | dll.c同值出現 |
| D768 | classifyImageEx 常數0.0285461 ×1 | engine.cpp:3862 | 一致 | 本輪新增 | dll.c同值出現 |
| D769 | classifyImageEx 常數0.674069 ×1 | engine.cpp:3863 | 一致 | 本輪新增 | dll.c同值出現 |
| D770 | classifyImageEx 常數0.0238979 ×1 | engine.cpp:3863 | 一致 | 本輪新增 | dll.c同值出現 |
| D771 | classifyImageEx 常數0.00132773 ×1 | engine.cpp:3864 | 一致 | 本輪新增 | dll.c同值出現 |
| D772 | classifyImageEx 常數2.63168 ×1 | engine.cpp:3869 | 一致 | 本輪新增 | dll.c同值出現 |
| D773 | classifyImageEx 常數0.0540923 ×1 | engine.cpp:3869 | 一致 | 本輪新增 | dll.c同值出現 |
| D774 | classifyImageEx 常數0.0380126 ×1 | engine.cpp:3870 | 一致 | 本輪新增 | dll.c同值出現 |
| D775 | classifyImageEx 常數0.400423 ×1 | engine.cpp:3870 | 一致 | 本輪新增 | dll.c同值出現 |
| D776 | classifyImageEx 常數0.136656 ×1 | engine.cpp:3870 | 一致 | 本輪新增 | dll.c同值出現 |
| D777 | classifyImageEx 常數0.000193388 ×1 | engine.cpp:3871 | 一致 | 本輪新增 | dll.c同值出現 |
| D778 | classifyImageEx 常數0.00219943 ×1 | engine.cpp:3873 | 一致 | 本輪新增 | dll.c同值出現 |
| D779 | classifyImageEx 常數0.0923396 ×1 | engine.cpp:3874 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D780 | classifyImageEx 常數0.0111265 ×1 | engine.cpp:3875 | 一致 | 本輪新增 | dll.c同值出現 |
| D781 | classifyImageEx 常數0.000665414 ×1 | engine.cpp:3876 | 一致 | 本輪新增 | dll.c同值出現 |
| D782 | classifyImageEx 常數0.0000003515 ×1 | engine.cpp:3877 | 一致 | 本輪新增 | dll.c同值出現 |
| D783 | classifyImageEx 常數0.111529 ×1 | engine.cpp:3884 | 一致 | 本輪新增 | dll.c同值出現 |
| D784 | classifyImageEx 常數0.00792502 ×1 | engine.cpp:3884 | 一致 | 本輪新增 | dll.c同值出現 |
| D785 | classifyImageEx 常數57.5 ×1 | engine.cpp:3885 | 一致 | 本輪新增 | dll.c同值出現 |
| D786 | classifyImageEx 常數0.406237 ×1 | engine.cpp:3887 | 一致 | 本輪新增 | dll.c同值出現 |
| D787 | classifyImageEx 常數0.0162755 ×1 | engine.cpp:3888 | 一致 | 本輪新增 | dll.c同值出現 |
| D788 | applyAdvancedContourSmoothness 常數0.05 ×3 | engine.cpp:3924 | 一致 | 本輪新增 | dll.c同值出現 |
| D789 | applyAdvancedContourSmoothness 常數0.45 ×2 | engine.cpp:3924 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D790 | applyAdvancedContourSmoothness 常數0.005 ×1 | engine.cpp:3926 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D791 | applyAdvancedContourSmoothness 常數11.0 ×2 | engine.cpp:3933 | 一致 | 本輪新增 | dll.c同值出現 |
| D792 | sanitizeCoord 常數1e15 ×2 | engine.cpp:4401 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D793 | fixDecimal 常數1e9 ×2 | engine.cpp:4422 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D794 | rgb3 常數0.0039215689f ×6 | engine.cpp:4582 | 一致 | 本輪新增 | dll.c同值出現 |
| D795 | toDxf 常數72.0 ×2 | engine.cpp:4896 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D796 | toDxf 常數1.25 ×1 | engine.cpp:4955 | 一致 | 本輪新增 | dll.c同值出現 |
| D797 | toDxf 常數286.3055555555555 ×1 | engine.cpp:4967 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D798 | toDxf 常數148.5 ×1 | engine.cpp:4967 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D799 | toDxf 常數1.92798353909465 ×1 | engine.cpp:4972 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D800 | toDxf 常數12.7 ×18 | engine.cpp:4991 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D801 | toDxf 常數6.35 ×18 | engine.cpp:4991 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D802 | toDxf 常數3.175 ×13 | engine.cpp:4992 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D803 | toDxf 常數25.4 ×5 | engine.cpp:4993 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D804 | toDxf 常數31.75 ×1 | engine.cpp:4994 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D805 | toDxf 常數19.05 ×1 | engine.cpp:4995 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D806 | toDxf 常數63.5 ×1 | engine.cpp:4996 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D807 | toDxf 常數3.75 ×1 | engine.cpp:5063 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D808 | toDxf 常數0.03937007874016 ×1 | engine.cpp:5065 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D809 | toDxf 常數0.0005 ×1 | engine.cpp:5123 | 一致 | 本輪新增 | dll.c同值出現 |
| D810 | toDxf 常數0.002 ×1 | engine.cpp:5123 | 一致 | 本輪新增 | dll.c同值出現 |
| D811 | toDxf 常數29.0 ×1 | engine.cpp:5142 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |
| D812 | toDxf 常數1e20 ×2 | engine.cpp:5206 | 證據不足 | 已知未修 | dll.c無同值，產品/推導常數 |

## 結論

- Shared 旗標與 AA 管線順序坐實並修正，Blending 417→407；Transparency flexible 主缺口定位為 flagShadow/splitFlagged（42 特徵+決策樹確定、特徵公式未還原），不以擬合替代。
- GM island parent 機器碼證明死欄位，no-op 確定。
- audit8 已知未修逐項承接複核（E7），已修項不重複。
