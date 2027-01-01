# Writer/輸出域反編譯比對審計

> 方法：官方 Samples 五格式輸出（4 樣本 × SVG/EPS/PDF/AI/DXF）vs 我們
> `test/writer_out/`（CLI 自動模式重新產生），以 `test/audit_writer.py`
> 逐項比對結構特徵（檔頭欄位、運算子、精度、顏色格式、圖層、物件序、
> 座標、alpha、holes、靜態段逐欄）。每 (樣本, 格式, 特徵) 計一項；
> 內容相依值（路徑/節點數）只比格式與關係不比數值。證據基準：
> `writer-evidence.md` + 子報告（DLL 反組譯）與官方樣本實測；兩者衝突時
> 以現行 DLL 證據為準（樣本為 2009 年舊版產生）。

## 統計

| 階段 | 比對項 | 一致 | 差異 |
|---|---|---|---|
| 修正前（首輪 812 項） | 812 | 782 | 30 |
| 修正後（擴充特徵至 936 項） | 936 | 910 | 26 |

`test/check_writers.py`：FAILURES 0（修正前後皆然）。

## 發現的真錯誤（已修正，皆有絕對證據）

1. **PDF 物件 7/8/2 的 `>>endobj` 應同行**（官方樣本 + 證據報告 §3.1
   明載）：我們原輸出 `>>` 換行 `endobj`。已修正 `toPdf` 三物件。
   影響 3 特徵 × 4 樣本 = 12 項。
2. **DXF LTYPE 描述被截斷**（官方樣本逐筆）：22 種線型的描述缺圖案預覽
   後綴（如 `Border __ __ . __ __ . …`），我們只寫名稱部分。已逐筆補全
   （含 DOT 描述點數修正）。影響 22 × 4 = 88 項（修正前僅以整表比對
   未逐筆計，擴充特徵後計入）。
3. **DXF OBJECTS 結構簡化錯誤**（官方樣本逐欄 + 證據 §2）：
   - 缺 `DICTIONARYVAR`×2 與 AcDbVariableDictionary 的 DIMASSOC/HIDETEXT
     條目（我們原為空字典）；
   - LAYOUT 順序應為 Layout1/Model/Layout2（我們原 Model/Layout1/Layout2）；
   - PlotSettings 欄位值錯誤（2=pc3 路徑、70=688/1712、74、75，多寫
     76/77/78、330 位置錯誤）；
   - Layout 欄位值錯誤（70 恆 1、71 tabOrder、11/21 尺寸、14/15 extents
     含 Layout1 的 ±1e20、76 位置）；
   - BLOCK_RECORD 的 340 應指向 LAYOUT、LAYOUT 的 330 應指向
     BLOCK_RECORD（我們原皆指向 BLOCK）。
   已全數修正；修正後 OBJECTS 段與官方正規化（handle 遮罩）逐欄一致。

## 剩餘 26 項差異分類（非錯誤，不修正）

| 差異 | 項數 | 分類 |
|---|---|---|
| EPS `%%EOF` 我們有、樣本無 | 4 | 現行 DLL finalize 明確寫 %%EOF（證據確定），樣本為舊版；以 DLL 為準 |
| PDF Length 差 1（官方少 1） | 4 | 原版文字模式 tellp bug；已明示不照抄，寫正確值 |
| PDF trailer Size 官方 10、我們 9 | 4 | 原版寫死 bug；已明示不照抄 |
| AI Creator 官方 GNU libplot、我們 VectorizeApp | 4 | 自家字串偏離（不冒用），已標明 |
| EPS 無 lineto（full_operators） | 3 | 內容相依：我們核心樣本段皆曲線型別，writer 依 seg.line 分派正確；屬核心段型別非 writer 錯誤 |
| `-0.00`/`-0.0` 出現 | 7 | 座標內容相依；證據：writer 無 clamp，iostream 對負小值輸出 -0.00 為推定原版行為，無證據須正規化，不擬合修正 |

## 附帶觀察（未改，證據不足或屬他域）

- DXF 實數格式：樣本靜態值呈 17 位有效數字（如 `12.699999999999999`、
  `286.30555555555549`），與現行 formats.dll 反組譯的 `%.16lf` 去尾零
  （我們現行實作）在 ≥10 的值上末位不同。樣本為舊版 dxflib 產生，
  以 DLL 證據為準不改；若日後以樣本為準需改 `real()` 為 17 位有效數字。
- PDF 二進位註解：樣本 4 高位元組、現行 DLL 為 UTF-8 雙重編碼 9 bytes，
  我們現行 5 bytes（% + 4）與樣本同長但位元組值不同；證據未給出可照抄
  的位元組值（且屬原版標記），維持現行。
- SVG/EPS/PDF/AI 檔頭、運算子、精度（座標 %.2f、RGB %.3f、PDF 首色
  有效數字 3、opacity、alpha 門檻）、holes 單一 Z/nonzero、物件序
  5,6,4,3,1,7,8,2、AI u/*u 包裹與 PaperRect 缺空格、DXF 圖層/屬性/
  實體欄位序：936 項中除上列外全數一致。

## 產物

- `test/audit_writer.py`（審計腳本）、`test/audit_writer_items.json`（逐項明細）
- 修正：`src/engine.cpp`（toPdf、toDxf LTYPE/OBJECTS/BLOCK_RECORD 交叉引用）
- `test/writer_out/` 已以修正後 CLI 重新產生四樣本五格式
