# 第十二輪全方位審計（GUI 優先，2000+ 項）詳細修改報告

日期：2027-01-01。原版 exe/DLL 未執行；strings/objdump/IAT xref/stylesheet/偽C＋既有證據，對照 src/main_win32.cpp、src/engine.cpp/h。
子報告：audit12-partA-pages.md（逐項表）、audit12-partB-behavior.md、audit12-partC-core.md。

## 統計
| 子域 | 比對 | OK/一致 | 部分/推定 | 錯誤 | 缺口/證據不足/無證據 |
|---|---:|---:|---:|---:|---:|
| A GUI頁面/表單按鈕/stylesheet/新域 | 1872 | 1338 | 468 | 0 | 66 |
| B GUI行為/精靈流程 | 855 | 760 | 81 | — | 14 |
| C 核心代碼/碎段化上游 | 1824 | 1379 | 21 | — | 424 |
| **合計** | **4551** | | | | |

GUI 合計 2727 項（≥1200），核心 1824 項（≥800）。

## 本輪修正（絕對證據）
### GUI A（5 組，繪製/佈局/stylesheet）
1. Batch Recent Folders 就地展開列：滿寬 toggle（▶/▼）+展開框（漸層240→210、TL0其餘10）+even226/odd214 列+清除列，推擠下方控件與捲動範圍；列點擊 browse 行為（B域）；展開狀態存 `batch_most_recent_dirs_widget`；移除無證據「加入資料夾」小鈕。
2. ProgressBar chunk 分段繪製：width12/margin0/radius2 逐段、末段裁切（原連續填滿）。
3. LabelLink 手形游標：目前調色盤連結 WM_SETCURSOR 手形（LabelLink ctor PointingHand(13) 證據）。
4. 自繪視窗圖示 32/16（藍底+橘貝茲+白節點，自製不用原圖）設 hIcon/hIconSm；原版 ICO 48/32/16、無 manifest 證據。
5. floating_toolbar 透明變體歸屬坐實（透明=容器 2 處、實底=工具列 5 處），我方三 solid 框判定 OK（無碼改）。

新證據：stylesheet 585 宣告逐條；QCursor PointingHand/IBeam/Arrow 呼叫；捲軸政策 7 組；is_alert 為 ctor 參數；QPushButton max-height 動態字串。

### GUI B（6 組，行為邏輯）
1. Batch Recent Folders 行為接通：每列 Browse 在該目錄開多選檔案對話框加入（help＋槽證據），與 A 域就地列共用。
2. 批次 MRU 更新：Add Images 初始目錄 `current_directory`；加入成功推入 RecentDirs（上限10）+寫鍵+saveRecent，全失敗不更新。
3. MRU disclosure expanded 持久化：三鍵切換寫入、啟動還原、關閉前寫、Restore 清四鍵並收合；缺鍵預設收合標推定。
4. 批次加入錯誤分類：全重複/全副檔名不辨識/混合三種原版字串訊息（原一律混合）。
5. Saved Advanced 改名/刪除同步批次引用（原引用失效）。
6. Add Images 對話框緩衝 8192→65536＋FNERR_BUFFERTOOSMALL 專屬提示（原選太多檔靜默失敗）。

### 核心 C（audit12 已修 30，Transparency 碎段化根因）
1. **工作圖 premultiply（主因）**：原版 loadFromMemory 載入即 premultiply（RGB 截斷乘 a/255），全管線 premultiplied RGBA；我方 straight 表示使白透明 (255,255,255,0) 成獨立色群。修正後段數 overSeg 567→82、SubPixel final 249→11、flagged 202→0。classify/findPalettes/vectorize/vectorizeFromLabels 統一 coreWorkImage；ensureFlattened premultiplied 合成公式/量化一併修正。
2. **移除推定 median 濾波**：ensureFiltered/setPixels 僅設旗標不改像素；reduce_noise_order 僅註冊無消費者。單獨 premultiply 時 Transparency 暴增 3798，移除後 330。
3. SubPixel 狀態增量維護：mergeLoop pass 間不 rebuild、boundarySet/interior 由 mergeSegments 增量（聯集僅重複者轉帳）、rebuild 先 renumber 切元件、beaches 不 rebuild 且候選只取 boundarySet。
4. 補尾段 enforceMinNumPixels（Segmenter::execute flatten 後恆呼叫，mode2+renumber；logo_aa min=0 不觸發）。
5. 末 rebuild 重算 colorF。
未擬合調參，preset 值全未動。

## Samples 節點（CLI detail=1 口徑）
| Sample | 官方 | audit11 | audit12 |
|---|---:|---:|---:|
| Blending Small | 128 | 225 | **215**（2色/8路徑） |
| Blending | 381 | 407 | 449（6色/13路徑） |
| Transparency | 253 | 2047 | **330**（4色/6路徑，不透明三色與官方完全一致） |
| Without Blending | 280 | 245 | 245 |

detail=2：225/437/330/257。Blending 節點上升如實記錄（premultiply/濾波移除的副作用，未調參掩蓋）。ASAN/UBSAN 抽查 Transparency+Without exit 0。

## 未修正（原因明示）
- Flatten Recommended 判準算法無絕對證據（槽/鍵坐實，算法未分離，不自創啟發式）
- Export Bitmap 獨立頁 id20 進入路徑無證據（維持 disclosure）
- Update 網路/語言實際切換（不連原廠、單語繁中偏離）
- Saved Advanced 列形態（行為域分派）、stylesheet 剩餘（LabelLink icon、Trouble alert、directory_browse_label、min-width 等證據不足）
- DPI PerMonitor 完整縮放屬大改；捲軸控件寬/樣式無證據，維持滾輪捲
- perturbation_range 消費者未坐實；pixelCost stale cache、float/double、mergeSegments +100 欄位、label alpha 濾除等列子報告
- 未 Windows 實機驗證（Batch Recent 列、MRU 還原、chunk 分段、圖示、游標、premultiply GUI 路徑待 Win11 確認）
