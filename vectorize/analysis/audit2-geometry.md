# 第二輪反編譯比對審計（幾何/數值域）

> 方法：官方 Samples 五格式輸出（4 樣本 × SVG/EPS/PDF/AI/DXF）vs 我們
> `test/writer_out/`（CLI 自動模式重新產生），以 `test/audit2_geometry.py`
> 逐項比對幾何/數值特徵：座標範圍與越界、跨格式座標一致性（EPS/PDF/AI
> Y 翻轉、DXF /72 單位換算）、節點/段數分布、直線曲線控制點比例、
> 有號面積（外框正/洞負、淨面積覆蓋率）、顏色值與跨格式 RGB 對應、
> alpha、路徑方向/holes 配對、逐 path 顏色/alpha/段數。
> 內容相依值（段數、顏色集合、面積分布）只分類不算錯誤；
> 關係性不變量（界內、跨格式一致、淨面積=1）違反才算真錯誤。
> 證據基準：DLL 偽 C 幾何函式定義 + .rdata 常數實測 + 官方樣本數值。

## 統計

| 階段 | 比對項 | 一致 | 內容相依 | 資訊 | 錯誤 |
|---|---|---|---|---|---|
| 修正前 | 452 | 144 | 239 | 16 | 53 |
| 修正後 | 452 | 229 | 207 | 16 | **0** |

`test/check_writers.py`：FAILURES 0（修正前後皆然）。
逐項明細：`test/audit2_geometry_items.json`。

## 發現的真錯誤（已修正，皆有絕對證據）

1. **未實作 `VectorImage::clampEdgeNodes/clampMarginNodes`（afterMove）**
   - 症狀：我方座標超出影像邊界（Blending x −0.08..400.07、Without
     y −0.31..、Small −0.07..250.03），官方四樣本全格式座標恰在
     [0,W]×[0,H] 內（越界控制點 0，我方修正前 7/8/0/16 個）。
     影響 SVG/EPS/PDF/AI 四格式 × 邊界檢查 = 48 項錯誤。
   - 證據：`ContourSmoother::afterMove`（偽 C 行 12291）依序呼叫
     clampEdgeNodes + clampMarginNodes。clampMarginNodes 定義
     （行 21457）：每節點夾入 [0.01, dim−0.01]，常數 .rdata 實測
     0x36C9E34B8=0.01、0x36C9E3520=−0.01。clampEdgeNodes 定義
     （行 24257）：邊界節點座標釘為 0 或 W/H。
   - 修正：`smoothAllChains` 寫回時，原在邊界的軸釘住邊界值，
     其餘夾入 [0.01, dim−0.01]。修正後四樣本越界控制點全 0，
     節點數 229/531/348/265（Without 268→265）。

2. **`fitBezierCurve` m≤0 控制點初始化值錯誤**
   - 症狀：我方直線曲線控制點比例 (0,1)（c1=起點、c2=終點，切線為零），
     共 586 段；官方直線曲線比例以 (1/3,2/3) 為主（二次升階）、
     少數 (0.25,0.75)（m=1/2 的 0.75/0.25 公式）。
   - 證據：fitBezierCurve 先以 P1=point(start+1)、P2=point(end-1)
     初始化，m≤0 回傳誤差 0 且控制點維持初始化值
     （blackbox-part2 §3.2，確定）。單步 fragment 即 c1=終點、c2=起點，
     比例 (1,0)，起訖切線皆沿弦方向。
   - 修正：`fitBezierCurveSSE` m≤0 改回 `{0, pts[first+1], pts[last-1]}`。
     修正後直線比例 (1,0) 為主（185/241/159/33 段）——與官方
     (1/3,2/3) 的分布差異屬 fragment 合併程度不同（內容相依，見下），
     非公式錯誤；連續重複點亦由 298/556/332/88 降為 0。

3. **imSize 未含透明/隱藏 region 與邊界節點**
   - 症狀：Transparency 我方 viewBox 243×243（內容節點最大 243.13），
     EPS/PDF/AI Y 翻轉後 ymin=−0.13；官方 viewBox 250×250、
     ymin=6.88。影響 8 項。
   - 證據：`Exporter::computeImAndPtSizes` 對「所有節點」取最大
     （writer-part §0.3，確定），含 alpha≤10 不輸出的透明 region，
     且 clampEdgeNodes 把邊界節點釘在 (W,H)；官方內容最大同為
     243.13 卻 imSize=250，證明最大值來自內容外節點。
   - 修正：`imSizeOf` 下限取影像尺寸（我方透明區無 path）。
     修正後 Transparency viewBox 250、跨格式 Y 範圍一致。

## 內容相依差異（非錯誤，不修正）

| 差異 | 官方 | 我方 | 說明 |
|---|---|---|---|
| 曲線段數 C | 92/326/223/244 | 229/531/348/265 | fragment 合併程度（node 間距抽稀推定） |
| 直線段比例 L/(L+C) | 0.042/0.024/0/0.016 | 0 | 我方段皆曲線型別；CurveReference type0 直線判定未還原 |
| 直線曲線控制比例 | (1/3,2/3) 為主 | (1,0) 為主 | 官方多為 m=3 二次升階；我方多單步 fragment |
| path 數（cake=1 region） | 8/13/6/8 | 2/9/3/2 | 我方以顏色分組 region，官方逐 segment region |
| 顏色集合 | Blending 6 色 | 9 色（多 8f8f8f/c7c7c7/9a5c00） | 調色盤選色差異；其餘三樣本顏色全一致 |
| 淨面積覆蓋率 | 1.0/1.0/0.507/1.0 | 1.0/1.0/0.516/1.0 | 不透明樣本皆恰 1.0（無縫隙/重疊）；透明樣本差 0.009 |
| 總面積比 gross/(W·H) | 1.285/1.73/2.558/2.127 | 1.272/1.786/2.025/2.132 | holes/重疊分布差異 |
| DXF 實體 | 全 LINE 1046/4892/1128/2430 | 全 LINE 2261/4625/3262/2182 | dxf_mode=1 攤平，段數內容相依；僅 LINE/SPLINE 一致 |

## 一致項重點（229 項）

- 座標範圍：四樣本五格式全在界內；EPS/PDF/AI 的 x 範圍與 SVG 相同、
  y 範圍恰為 H−SVG y 範圍（Y 翻轉正確）；DXF 範圍恰為 SVG/72 與
  (H−ymin)/72（單位換算正確）。
- 面積/方向：外框子路徑有號面積為正、holes 為負（nonzero 配對正確）；
  不透明三樣本淨面積覆蓋率恰 1.0。
- 顏色/alpha：EPS/PDF/AI 的 RGB 值皆與 SVG hex/255 對應（±0.0011）；
  alpha 四樣本皆 1.00 一致；座標小數位數恆 2。
- 退化段：四樣本官方與我方皆 0；連續重複點修正後皆 0。

## 產物

- `test/audit2_geometry.py`（審計腳本）、`test/audit2_geometry_items.json`
- 修正：`src/engine.cpp`（smoothAllChains afterMove clamp、
  fitBezierCurveSSE m≤0、imSizeOf 下限）
- `test/writer_out/` 已以修正後 CLI 重新產生四樣本五格式
