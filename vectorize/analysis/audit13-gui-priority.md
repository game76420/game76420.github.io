# 第十三輪全方位審計（GUI 優先，2000+ 項）詳細修改報告

日期：2027-01-01。原版 exe/DLL 未執行；strings/objdump/IAT xref/stylesheet/偽C＋既有證據，對照 src/main_win32.cpp、src/engine.cpp/h。原則：絕對證據才改、不擬合、不複製原版程式碼/圖示/長文字。
子報告：audit13-partA-pages.md（逐項表）、audit13-partB-behavior.md、audit13-partC-core.md。

## 統計
| 子域 | 比對 | OK/一致 | 部分/推定 | 錯誤 | 缺口/證據不足/無證據 |
|---|---:|---:|---:|---:|---:|
| A GUI頁面/表單按鈕/stylesheet/對話框 | 1096 | 706 | 377 | 0 | 13 |
| B GUI行為/精靈流程 | 927 | 819 | 89 | — | 19 |
| C 核心代碼/Blending節點 | 1934 | 1470 | 40 | — | 424 |
| **合計** | **3957** | | | | |

GUI 合計 2023 項（≥1200），核心 1934 項（≥800）。

## 本輪修正（絕對證據）
### GUI A（4 組，繪製/佈局）
1. Recent Images 列形態+列高：LabelLink ctor type0=is_icon、setFixedSize(34,34)、列=HBox[icon,VBox[檔名連結,margin-left5副標]] spacing5。列高 24→36，34×34 白框藍/棕邊+自繪圖示、檔名藍底線（hover棕）、副標目錄路徑（原副標為設定摘要，列部分）。
2. Recent Basic 連結列+手形游標：type1 `<u>` 包覆、藍字/highlighted棕字+bg226、QCursor(PointingHand=13)。
3. Recent Dirs/Batch 列 Browse+開夾圖示：路徑右側繪 Browse 面+自繪資料夾圖示（獨立點擊區屬行為域，列部分）。
4. 空清單斜體 `<i>No items in list</i>`、調色盤連結底線。
另坐實 TroubleShootingItem 四項目 is_alert 建構時全 0、setter 無呼叫者，alert 框本版不顯示，不繪判定 OK。

### GUI B（8 組，行為邏輯）
1. Mrs 目錄清單：`mrs_directories`（欄位+0x2e0）異於 `mru_directories`（+0x310），Quick/Bmp Browse 選單原誤用載入 MRU，改獨立 `g_mrsDirs` 持久化（加入時機/上限10推定，列部分）。
2. 格式/目錄四路徑同步（格式鈕/批次下拉/檔名/SaveAs/QuickSave/Bitmap/選夾），空 stem 不再產生「.svg」。
3. Bitmap 寬高編輯補寫 `scale` 鍵。
4. 設定預設名「設定 N」取未使用編號（原固定名必撞）；首尾空白/點名拒絕。
5. Restore 殘留清除（mruOpen/格式鈕/advDirty/導覽來源/標題/hover/compare/palList/flatEye/Mrs）。
6. Start/Reset 導覽殘留清除。
7. finishWork 成功補清 `g_advDirty`。
8. 調色盤離頁取消取色（Back/Next/雙擊/Start 清 palSel）。
判定更正：`transparent` 非設定鍵，為動態屬性，原缺口誤判改 OK。

### 核心 C（2 組程式 + 2 項結案，Blending 節點上升根因）
- 上升非段數：final 皆 13 段/13 路徑；median 移除使 enter 413→466、邊界改屬，差全在平滑/擬合放大。口徑複算：官方 SVG L+C=96/334/223/248，引用值 128/381/253/280 約 L+C+2M+2~3；真實段差距三 AA excess、非 AA 無，指向 AA 平滑。
- 主因：原版 prior 逐 region 環累加（dll.c L13480–13710），內部邊界節點兩環各計一次、形式依該 region 大小（≤7px Quadratic、>7 Angular）；我方 chain 每 triple 只計一次、任一側小全 Quad，有效 prior 強度減半。
1. prior 逐側累加（chainCompA/B，圖外不計；puncture 不分側、junction triple/端點固定仍近似，標明）。
2. anti-prior 能量/梯度乘 sides 數。
3. perturbation_range 無消費者死參數結案；mergeSegments +100 欄位 cost 無消費者結案。removeRedundantNodes pattern 表 6 組抽取未實作。

## Samples 節點（CLI detail=1 口徑）
| Sample | 官方引用/段 | audit12 | audit13 |
|---|---:|---:|---:|
| Blending Small | 128/96 | 215 | **203** |
| Blending | 381/334 | 449 | **365** |
| Transparency | 253/223 | 330 | 342 |
| Without Blending | 280/248 | 245 | 249 |

detail2：231/401/329/247。detail0 Blending 409→457 變差（證據優先、不擬合）。ASAN/UBSAN Blending+Transparency detail1 exit 0。

## 未修正（原因明示）
- Flatten Recommended 判準算法無絕對證據（detectFlattenImageMode 僅 moc 字串無 xref，不自創啟發式）
- Export Bitmap 獨立頁 id20 進入路徑無證據（維持 disclosure）
- Update 網路/語言實際切換（不連原廠、單語繁中偏離）；狀態列 URL 不掛原廠連結
- Saved Advanced 四動作鈕列、Trouble 項目版面、directory_browse_label、mru_file_details/icon 格式未分離
- 捲軸寬/樣式、Pixmap 游標熱點無證據；DPI PerMonitor 完整縮放屬大改；對話框漸層形態
- 核心：junction triple/端點固定、抽稀 ≥4px 推定、label alpha、pixelCost stale cache、float/double 段統計
- 未 Windows 實機驗證（Recent 列高/icon/底線/手形、Mrs 清單、prior 平滑 GUI 路徑待 Win11 確認）
