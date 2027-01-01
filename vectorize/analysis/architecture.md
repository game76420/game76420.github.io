# Vector Magic 1.21 整包串接分析

來源：用戶提供的 `PFiles64_0_bad5.7z`（19MB，111 個檔案），Vector Magic 1.21（2026-06-02，Qt 6.8 LTS）。
分析方法：解壓後看 import/export 表、字串、範例檔；未執行任何原版程式。

## 檔案組成

| 檔案 | 大小 | 角色 |
|---|---|---|
| `Vector Magic.exe` | 2.6MB | Qt 介面（精靈模式、調色盤/分割編輯、批次、授權/更新） |
| `engine_project.dll` | 794KB | 向量化核心（63 類別，見 presets.md） |
| `ann.dll` | 62KB | ANN 近似最近鄰 kd-tree（核心用 annkSearch） |
| `blas.dll` | 92KB | BLAS/LAPACK（dgemm/dgemv/dgesv，Optimizer 線性代數） |
| `formats.dll` | 149KB | dxflib（DL_Dxf，DXF 輸出） |
| `Qt6*.dll` + plugins | ~28MB | 介面、QImage 讀圖（imageformats）、QtSvg 預覽、網路（授權/更新） |
| `libstdc++-6.dll` 等 | ~6MB | MinGW runtime（核心與介面同編譯器，C++ ABI 直通） |
| `Samples/` | — | 4 張範例圖 + 官方 SVG/EPS/PDF/AI/DXF 輸出 |

## 串接方式（import 表證據）

```
Vector Magic.exe (Qt6 Widgets)
  │  只 import engine_project.dll 的 60 個符號，全部屬於 5 個類別：
  │    VmController（主 API，41）、VmVectorizationSettings（3）、ExporterSettings（9）、
  │    ToolActionRecord（6）、AdvVectorizationSettings（1，operator==；audit4 更正）
  ▼
engine_project.dll
  ├─ ann.dll      ANNkd_tree::annkSearch（最近鄰搜尋）
  ├─ blas.dll     dgemm_/dgemv_/dgesv_（共軛梯度最佳化的矩陣運算）
  └─ formats.dll  DL_Dxf::*（DXF 寫出；SVG/EPS/PDF/AI 在核心內建）
```

介面與核心之間**沒有 C API**，是同編譯器（MinGW g++）的 C++ 類別直通，
所以換編譯器/版本就接不上；這也是為什麼我們只能參考架構重寫，不能把原 DLL 塞進我們的 exe 用
（授權上也不行）。

## VmController API 流程（exe 實際呼叫的 60 個符號歸納）

1. **載入**：Qt QImage 解碼圖片 → `loadImageFromMemory(type, pixels, w, h)` 把像素交給核心
   （核心不讀檔格式；`capImageSize/maxImageSize/shrinkImageAsNeeded` 做尺寸上限）
2. **分類**：`classifyImage(settings)` 判斷 logo/logo_aa/photo
3. **分階段管線**，每階段有 `needsToXxx(settings, token)` 快取判斷，設定沒變就跳過重算：
   `findPalettes` → `segmentImage` → `pushSegmentation`（次像素推進）→
   `contourSmoothImage` → `bezierFitImage`
4. **預覽**：`paletteImagePointer` / `segmentationImagePointer` 拿中間結果圖；
   `numShapes/numCurves/getCurve/getShapeColor` 拿貝茲曲線在 Qt 裡畫向量預覽
5. **手動編輯**：`ToolActionRecord(InputModeType, ...)` 記錄分割編輯工具操作；
   `ExporterSettings::toggleShapeIsBackground` 背景移除（含 undo/redo）
6. **輸出**：`writeVectorFileW(filename, ExporterSettings)` → SVG/EPS/PDF/AI/DXF
7. **取消**：`cancelTask()` + CoreEngine progress callback

## 介面模式（exe 內建說明字串）

- Fully Automatic：一鍵全自動（我們的 v2 自動判斷對應這個）
- Basic Wizard：選擇題精靈（圖片類型、調色盤、細節程度…）
- Advanced Wizard：直接調內部參數（對應 presets.md 那 100 個參數）、可存設定檔、
  逐階段播放（play/fast-forward）、手動編輯調色盤與分割

## 與官方範例輸出對照（v2 實測）

| 範例 | 官方 SVG | 我們 v2 |
|---|---|---|
| Logo With Blending (400×400) | 13 paths / 344 curves / 15.3KB | 47 paths / 666 nodes / 18KB |
| Logo With Transparency (250×250) | 6 paths / 238 curves / 10.0KB | 184 paths / 1064 nodes / 20KB |
| Logo Without Blending (298×268) | 8 paths / 257 curves / 11.1KB | 15 paths / 628 nodes / 19KB |

視覺上接近（見 test/compare.png），差距在節點數約 2 倍、邊緣較抖、
透明圖齒輪尖角被磨圓——對應未還原的次像素分割與共享邊界最佳化。
