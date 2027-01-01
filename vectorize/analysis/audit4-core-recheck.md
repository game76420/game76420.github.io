# 第四輪審計：核心代碼再檢查（未修架構級 + 證據不足項）

日期：2027-01-01。範圍：`analysis/audit3-core-code.md` 未修清單，
分 A（Palette/Segmenter/SubPixel）、B（GM/ContourSmoother）、
C（writer/分類）三域深挖 DLL 偽 C + 本體反組譯，坐實後原創實作。
原則：絕對證據才改、不擬合、不複製反編譯程式碼、不冒用原廠字串。
逐項明細：`audit4-partA.md`、`audit4-partB.md`、`audit4-partC.md`。

## 統計（合計 272 項，≥200 要求）

| 域 | 比對 | 已修/實作 | 一致 | 其他 |
|---|---:|---:|---:|---|
| A Palette/Segmenter/SubPixel | 96 | 57 | 14 | 精度差6、證據不足11、架構未修8 |
| B GM/ContourSmoother | 84 | 50（另更正3） | 16 | 證據不足10、明示偏離5 |
| C writer/分類 | 92 | 77 | 5 | 推定5、證據不足4、查不到1 |
| **合計** | **272** | **184** | **35** | 其餘見子報告 |

## 主要實作

- A#71 Palette AA boundary cost（BoundaryMask update8 語意坐實：
  level2、異質2x2標2、8鄰 dilation 標1、mask>0 用 WeightsFinder 預測色）；
  A#113/114/117 逐鄰接即時 considerMergeAndSwap（移除批次 union-find）；
  A#127 diagonal extrusion 全規格；A#129 enforceMin mode2；
  A#131 SubPixel execute 四階段排程。
- B#82 endOfIteration/anti 衰減全排程（僅 AA、puncture 每輪 decrement、
  iter%10==9 全域 flag、forceCGReset）；B#100/101 sParam 旗標 exact 判定；
  B#106 DDA 去 epsilon；B#122 checkInsert 雙 E 門檻；B#133/135 壞像素/
  總轉角待查集合；GM 解析梯度取代邊距離近似；B#17 tie key 改鄰居索引。
  前輪前提更正三處：B#111 邊0雙投不存在、B#120 單顆 run 不插角、
  island 掃描跳末片段。island parent 寫入者未定位，修正為 no-op
  （與原版能量等價，不擬合 parent）。
- C#136/137 分類 quality/ext（49 葉全還原、ext 大小寫敏感長度規則，
  `classifyImageEx` 新介面，type 不變）；D#24 cake2 空群組；
  D#26/103/106 逐 region 拆分與洞歸屬；D#50 EPS CreationDate 空白補齊；
  D#107/108 DXF 圖層不去重；D#124 移除 closing LINE；
  locale 小數逗號轉點、NaN/Inf 座標防護。

## 殘留未修（證據不足/架構，明示不擬合）

- A：splitAndMergeBeaches、段身分獨立於 palette label/colorF snap/
  clusterColors、Segmenter::execute 分支、median 形式、float 精度。
- B：flagInversionNodesForRegion 完整判定（嚴格交叉近似）、island parent
  寫入者、投放序 chain-major vs region-major、開鏈端點梯度丟棄。
- C：分類 palette mode/AA 旗標、BoundaryMask/特徵精度、vectorize 輸入驗證；
  quality 尚未接 CLI/GUI（待主線決定，接上會改 preset/節點）。

## 驗證：CLI Samples + ASAN

彙整時點（同期其他輪次亦在改 engine.cpp，節點不能全歸因本輪）
四張官方 Samples，顏色/路徑/節點（官方節點）：

| Sample | 本輪彙整 | 官方 |
|---|---:|---:|
| Logo With Blending Small | 2色/8路徑/233 | 128 |
| Logo With Blending | 6色/15路徑/507 | 381 |
| Logo With Transparency | 4色/5路徑/382 | 253 |
| Logo Without Blending | 2色/8路徑/245 | 280 |

註：Blending 選色 8→6 色與官方 fills 一致（A#71 效果）；節點上升來自
逐鄰接即時語意與段身分/snap/beaches 未還原的交互，未以擬合調參。
子域各自 ASAN/UBSAN 四張全 exit 0（C 域 ASAN Sample 因同期變慢中止、
合成測試全過）；彙整後 ASAN+UBSAN 重跑 Without Blending exit 0、
節點 245 一致；四張 SVG 無 NaN/inf。編譯一處 unused-function 警告
（regionCountOf）。未做 Windows 實機驗證。
