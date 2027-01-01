# 第三輪反編譯比對審計：管線／設定映射域

子報告：audit3-partA.md（token/設定欄位 140 項）、audit3-partB.md（GUI 映射 156 項）、
audit3-partC.md（管線順序/取消/進度 160 項）。**合計比對 456 項**（要求 ≥350）。

## 統計

| 域 | 項數 | 一致/OK | 錯誤 | 缺失/死控件 | 推定/查不到 |
|---|---|---|---|---|---|
| A token/設定 | 140 | 6 | 44 | 85 | 5 |
| B GUI 映射 | 156 | 27 | 62 | 36（缺26+死10） | 31 |
| C 管線/進度 | 160 | 29 | 92（絕對57+推定35） | — | 39 |
| 合計 | 456 | 62 | 198 | 121 | 75 |

## 本輪已修正（絕對證據，src/engine.h/cpp、main_win32.cpp、main_cli.cpp）

1. **類型/細節/Review 細節按鈕點選無效**（B055-57）：BS_OWNERDRAW 無 autoradio，
   handler 補手動 BM_SETCHECK，基本流程選擇恢復有效。
2. **進階 radio 三組互斥**（B031-34）：Color Mode/Sensitivity/AA Rejection 首顆加 WS_GROUP。
3. **進階控件範圍/初始**（exe objdump 絕對）：Complexity/Smoothness/Nodes 1–12 初始 6；
   顏色數 2–24 初始 4；最小像素 0–100 初始 0；基本顏色數上限 24；Revert/已存設定同步夾值。
4. **fitTol 死欄位**（B019）：節點數滑桿改映射 ep.bezierStatThresh；CLI 移除 fitTol 自創公式。
5. **平滑方向反轉**（B014）：左 More 右 Less，值小更平滑。映射公式本身標推定。
6. **複雜度映射**改 1–12 中心 6（左更多分割提高 lambda；公式推定，原版 populate 以 12-cmplx 插值）。
7. **最小像素 0 不清除 preset**（B010）；applyPreset/CLI/批次移除 minArea 20px 下限與 fitTol 公式，
   不再預設清 <20px 色塊、不破壞兩色模式（B026/B064）。
8. **進進階同步 preset**（B050）：AA 引擎（兩處）與雜邊拒絕依目前 type/detail preset 初始化，
   不被靜態勾選無聲覆寫。
9. **Custom/Pick 調色盤進引擎**（B036）：Settings.fixedPalette，非空直接以固定色表分割
   （paletteMode fixed/two 語意），GUI basic/adv 皆傳入。
10. **批次縮圖整數因子**（partC 絕對）：k=ceil(sqrt(px/1.6M))，尺寸整除 k，
    例 2000×1000→1000×500（原連續 scale 1789×894 錯）。
11. **transparencyMode 三值**（partC 絕對）：0 全不透明／1 僅全透明／2 有半透明；
    imageHasAlpha 改 alpha<255（原 a<250 錯）。
12. **flatten 門檻**：mode>2 不壓平（原版 (mode-1)<=1 才壓）。
13. **進度階段拆分**：smoothing(55)/fitting(70)/assemble(85)，GUI 階段文字同步；
    取消檢查點增加 smooth 後與每條 chain fit 前。
14. **Working 取消按鈕**改字 "Cancelling" 並停用（原版證據），開始時還原。
15. **顏色數引擎上限 24**（findPalette 夾值）。

## 未修正（架構級／無絕對證據，不擬合）

- **token 快取域全缺**（A 前列）：六槽 token、needsTo* 逐欄失效、取消清槽回滾、
  成功寫 currentSettings；我方仍全管線重跑。需 VmVectorizationSettings 等價結構
  （+0..+160 欄序、reset/resetPalette/set、paletteMode 三態）整體重構，未在本輪半套實作。
- **advanced populate 公式**：以 EP_LOGO_MED_AA 為底、cmplx/smooth/curve 幾何插值
  （常數 0.5446785951916348/0.4816652151407306、/11、×0.05/×0.1）；sub_36C9C3590/3950
  本體與 min/max 表未坐實，公式標推定不擬合。
- **sens/aa-seg/clust/aa-pal/aa-cont/det-c** 獨立欄位與引擎旗標路徑未還原；
  我方 costPerColor 三檔、noiseOrder 代替、cluster cost×0.5 皆推定。
- **載入預乘 alpha**（partC 絕對發現）：與 flatten 交互（ensureFlattened 是否還原）未坐實，
  單獨套用會使壓平雙重變暗，未實作。
- **取消深入內層**：原版 triggerProgress 擲 CancelTaskException；我方階段邊界+chain 檢查。
- **進度百分比體系**：PROGRESS_* 表值、task2/8 語意查不到；我方 5/30/55/70/85/100 為自訂。
- **持久化鍵全集**（B §6）：adv_*/batch_* 等原版鍵多數未存；已存設定命名/改名/刪除缺。
- **palette 候選快取**：tokenForPalette 不含色數/detail，改色數不重找；我方仍重找。
- flatten 枚舉順序（原版 -1 哨兵、值≤2 壓平）與 GUI 三選映射未以 exe 證據定序，不改。
- +136/+160/+80 第二 list/+248 token 槽語意未證實。

## 驗證

- CLI（g++）官方 Samples 節點不變：227 / 401 / 345 / 253（官方 128/381/253/280）。
- zig 交叉編譯 Windows exe 通過（1.4MB，pdb 已刪）。
- 未 Windows 實機驗證：類型/細節點選、radio 分組、滑桿範圍需實機確認。
