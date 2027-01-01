# 第三輪追加審計：核心代碼逐段檢查

日期：2027-01-01。範圍：`src/engine.cpp` 全文（審計開始 3467 行）逐函式
對照 `workspace/user/files/engine_project.dll.c` 對應函式定義，含輸入輸出、
公式逐項、常數、分支、迴圈、比較嚴格性、索引/記憶體安全。
原則：有絕對證據才修正；推定標明不擬合；不複製反編譯程式碼。
逐項明細見四份子報告：
- `audit3-core-code-partA.md`：行 1–900（Edge/Weights/Palette/Segmenter/SubPixel 前段）
- `audit3-core-code-partB.md`：行 901–1800（SubPixel/buildChains/doCG/puncture/GM/smooth）
- `audit3-core-code-partC.md`：行 1801–2700（Bezier/preset/分類/組裝/管線）
- `audit3-core-code-partD.md`：行 2701–3467 + `engine.h`（writer/saveTextFile）

## 比對項數統計（合計 613 項，≥400 要求）

| 段 | 比對 | 一致 | 錯誤-絕對證據可修 | 證據不足 | 查不到 | 推定 |
|---|---:|---:|---:|---:|---:|---:|
| A | 132 | 89 | 7 | 9 | 13 | 1（另代碼bug 13） |
| B | 178 | 103 | 32 | 35 | 6 | 2（純bug 24，重疊計） |
| C | 171 | 94 | 5 | 51 | 6 | 15（純bug 32，重疊計） |
| D | 132 | 81 | 21 | 11 | 2 | 17 |
| **合計** | **613** | **367** | **65** | **106** | **27** | **35** |

audit1/audit2 已修項逐段驗證多數屬實；發現 audit2 三處誤判一致
（punctureDecision 分支序、insertCorners 多插一角、cumAngle wrap 嚴格性），
本輪已修正（見下）。

## 本輪已修正（絕對證據，12 組，改動最小化）

1. **punctureDecision 分支序**（B#87/#88）：內外層顛倒。改外層門檻在先
   （高 C 高 M 先查 m<0.097537；低 C 先查 C≥0.282594 且 S<0.322933）。
   反例修正前原版 0、我方 1。
2. **insertCorners 兩端多插一角**（B#124/#125）：上界改 `cs<hi`、下界改 `cs>lo`。
3. **cumAngle wrap 嚴格性**（B#113）：`d<=-π` 改 `d<-π`（d=−π 保留）。
4. **lambda factor 型別**（A#120）：factor 改 float 儲存/相乘
   （PixelSegmenter::initialize/stepLambda 證據），並加 segIterations/
   riseFraction>0 防護（純bug）。
5. **Bezier stat factor 捨入**（C#67）：log 與除法 double、僅商 cast float
   （更正 audit2 C#54 敘述）。
6. **margin clamp 語意**（B#156–#158）：改節點級判定（任一軸近邊雙軸
   clamp 入 [0.01,dim−0.01]），edge 節點不入 margin 表。
7. **puncture skip 條件**（B#170）：改「非小 region」才跳（原 `!useQuad`
   使 priorType=0 大 region 不跳）。
8. **measurement 型別分派**（B#175）：僅 type1 走 GenerativeModel，
   其他型別（≠0/1/2）無 measurement（原 else 全走 GM）。
9. **DXF 攤平保留點索引**（D#121）：迴圈 i=2..29 算二階差、超門檻
   標記前一點 i−1（原 i=2..28 標記 i 本身，系統性偏移）。
10. **static bins 重入安全**（A#40/C#129）：兩處 16^4 static 緩衝改
    `thread_local`，行為不變。
11. **saveTextFile**（D#132 純bug）：flush+close 檢查、成功清 err。

註：審計期間其他第三輪審計（結構/版面/管線）同時修改 engine.cpp
（cake/dxfMode 無效值、rgb float 乘等），本輪改前已重讀最新檔案、
以精確字串最小化套用，未覆寫他人改動。

## 未修正的可修項（架構級/需連動，明示不半套改）

- A#71 Palette AA boundary cost 用 WeightsFinder 預測色（BoundaryMask
  update8 語意未坐實）；A#113/#114/#117 PixelSegmenter 逐鄰接即時
  considerMergeAndSwap；A#127 diagonal extrusion 流程；A#129 enforceMin
  mode2；A#131 SubPixel execute 排程。
- B#82 endOfIteration/anti 衰減（需回呼介面）；B#100/#101 sParam 旗標
  驅動+exact 判定；B#106 DDA epsilon 守衛；B#111 邊0雙投；
  B#120 單顆 run 先插角；B#122 checkInsert chain 條件；B#133/#135
  壞像素清鏈/總轉角檢查；B#169 priorType 非 0/3 中止（現安全偏離
  走 Angular，preset 全 3 不觸發）；B#17 subPixel tie key。
- C#136/#137 分類 quality/ext 分支（需改 API 連動 GUI）。
- D#24 cake=2 空群組輸出；D#26/#103/#106 cake=0 洞迴路（資料模型差）；
  D#50 EPS CreationDate 空白補齊；D#107/#108 DXF 圖層預宣告去重；
  D#124 DXF closing LINE 移除（待確認子路徑閉合段存在性後再動）。

證據不足 106 項、查不到 27 項、推定 35 項明細見子報告，重點：
chain 模型 vs region 環、GM 梯度近似/island parent、抽稀間距、
assemble 排序/背景候選啟發式、median 濾波形式（8 項查不到）、
分類 BoundaryMask/SignalImage、取消/token 快取、locale 小數逗號（純bug）、
異常輸入不變量未強制（pixels 尺寸、NaN/Inf 座標 cast）。

## 驗證：CLI Samples + ASAN

Linux CLI（g++ -O2 -std=c++17 -Wall -Wextra，無警告）四張官方 Samples，
顏色/路徑/節點，修正前（本輪開始基準）→ 修正後（官方節點）：

| Sample | 修正前 | 修正後 | 官方 |
|---|---:|---:|---:|
| Logo With Blending Small | 2色/15路徑/227 | 2色/15路徑/227 | 128 |
| Logo With Blending | 9色/17路徑/401 | 9色/17路徑/415 | 381 |
| Logo With Transparency | 4色/15路徑/345 | 4色/15路徑/345 | 253 |
| Logo Without Blending | 2色/15路徑/253 | 2色/15路徑/245 | 280 |

註：節點變化含同期其他第三輪審計對 engine.cpp 的改動，不能全歸因
本輪 12 組修正；方向混合（Blending +14、Without −8）。
ASAN/UBSAN（-fsanitize=address,undefined -fno-sanitize-recover=all）
四張 Samples 全 exit 0、節點與 O2 一致；輸出 SVG 無 NaN/inf。
未做 Windows 實機驗證；GUI 未動。
