# 第三輪審計 B：GUI 設定 → EngineParams 映射域（只審計，不改 src）

- 範圍：`src/main_win32.cpp` 全部 `readSettings()`、滑桿／下拉／radio／checkbox 建立與範圍、
  `applyPreset()`、批次下拉、設定存讀；`src/engine.h` 的 `Settings`/`EngineParams`、
  `src/engine.cpp` 的 `presetParams()` 與各欄位實際消費者。
- 對照：`analysis/presets.md`（DLL 明文 10 組×100 參數）、`gui-pages-advanced.md`、
  `gui-missing-pages.md`、`writer-part-palette-gui.md`，及原版
  `analysis/vm-install/PFiles64/Vector Magic/Vector Magic.exe`（未執行；strings + objdump）。
- 快照注意：審計期間 `src/main_win32.cpp` 被並行修改（行號漂移），下文以函式名／控件名為準，
  行號為審計當下約值。`engine.h` md5 `4998e3e1…`、`engine.cpp` md5 `66a7b08b…`。
- 證據等級：**[絕對]** = exe 立即數／字串、presets.md 明文、或本程式碼消費者可直接驗證；
  **[推定]** = 原版映射公式／預設值無絕對證據，只能標推定；**[內部]** = 與自身 preset／標籤矛盾。
- 判定：`OK`、`錯`、`死控件`（改了不影響引擎）、`未證實`（無證據支持現行值）、`缺`（原版有、我方無）。

## 0. 本輪新挖到的原版絕對證據（滑桿／數值列範圍）

方法：PE import 解析 IAT（`QAbstractSlider::setMinimum` 槽 `0x140280188`、`setMaximum`
`0x140280180`、`setValue` `0x1402801c8`、`setPageStep` `0x1402801a8`、
`QSlider::setTickInterval` `0x1402805b8`、`setTickPosition` `0x1402805c0`），
再讀 SliderWidget 建構子 `0x1400216d0` 與其三個呼叫端、數值列建構子 `0x1400223d0`
與其兩個呼叫端的立即數。

1. **SliderWidget（0x1400216d0）**：參數 `r9d=min`、第 5 參數 `=max`；
   `setMinimum(min)`、`setMaximum(max)`、初始值 `setValue((min+max)/2)`（整數除法）、
   `setPageStep(max-min>5 ? (max-min)/6 : 1)`、`setTickInterval(1)`、`setTickPosition(2=TicksBelow)`。
   三個呼叫端（字串 lea 定義歸屬）全部傳 `min=1, max=12`：
   - `0x140071aad` Complexity（More Segments / Fewer Segments）
   - `0x14007341c` Smoothness（More Smoothing / Less Smoothing）
   - `0x140073a16` Number of Nodes（More Nodes / Fewer Nodes，標題 Bezier Curve Complexity）
   ⇒ 三支進階滑桿原版皆 **1–12、初始 6、pageStep 1、tick 1 且顯示刻度**。[絕對]
2. **數值列（0x1400223d0）**：參數 `r9d=min`、第 5 參數 `=max`、第 6 參數為初始值
   （尾段呼叫 `0x14001af70(初始值,1)` 設定），第 7 參數兩處皆 4（歸屬未定，疑位數／步進）。
   - Palette Generation 的 Number of Colors（呼叫端 `0x140071100`）：**min 2、max 24、初始 4**。[絕對]
   - Minimum Number of Pixels（呼叫端 `0x140071c85`）：**min 0、max 100、初始 0**。[絕對]
3. **adv_* 設定鍵**（strings，file offset `0xbbc64` 起連續）：
   `flatten_image_mode, flatten_image_color, recommended_flatten_image_mode, adv_num_colors,
   adv_color_sensitivity, adv_use_palette_aa, adv_segmentation_complexity, adv_min_num_pixels,
   adv_anti_aliasing_rejection, adv_cluster_colors, adv_contour_smoothness,
   adv_detect_sharp_corners, adv_curve_complexity, adv_use_contour_aa, use_advanced_mode,
   image_category, image_quality, batch_num_colors, palette_mode, num_palette_colors`；
   另有 `export_directory, export_format`（`0xb5d91`）、`skip_trouble_shooting`（`0xc2055`）、
   `batch_shrink_image_mode`、`cake_stack_mode, eps_compatibility_mode, shape_stroking_mode,
   dxf_mode`、`mru_directories, mru_files, num_mcu_settings, num_adv_settings`。[絕對：鍵名存在]
4. RadioGroup 值序（gui-missing-pages §4）：Color Sensitivity `Low,Medium,High` 值序 `"2,1,0"`；
   AA Rejection `None,Moderate,Aggressive` 值序 `"2,1,0"`。[絕對：既有反組譯]

---

## 1. 滑桿／數值控件：範圍、步進、預設、公式、消費者（B001–B030）

我方滑桿建立：基本 5 支 `SliderDef defs[5]`（顏色數 2–64/32、擬合容差 0–40/13、
曲線平滑 0–15/10、轉角 30–170/100、去除雜點 0–200/20），進階 5 支
（`g_advColors` 2–64/32、`g_advComplexity` 0–100/50、`g_advMinPix` 0–200/0、
`g_advSmooth` 0–15/10、`g_advNodes` 0–40/13）；全部 `TBS_HORZ|TBS_NOTICKS`，
無 `TBM_SETLINESIZE/PAGESIZE/TICFREQ`。`readSettings()` 公式見各列。

| # | 項目 | 我方 | 原版證據／消費者 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| B001 | adv 顏色數範圍 | 滑桿 2–64 | 數值列 2–24 [絕對 §0.2] | 錯 | 改數值列（LineEdit+上下箭頭）2–24；至少夾到 24（palette 上限亦 24） |
| B002 | adv 顏色數初始 | 32 | 初始 4 [絕對] | 錯 | 初始 4；且 32 超出原版 max，現行預設在原版不存在 |
| B003 | adv 顏色數控件型態 | trackbar 無數值顯示 | 數值列（寬 25 LineEdit+箭頭）[絕對] | 錯 | 換數值列；滑桿無法精確選色數亦無顯示 |
| B004 | adv 複雜度範圍 | 0–100 | SliderWidget 1–12 [絕對 §0.1] | 錯 | 改 1–12 |
| B005 | adv 複雜度初始 | 50 | 初始 6（=(1+12)/2）[絕對] | 錯 | 初始 6；中性點應為 6 不是 50 |
| B006 | adv 複雜度公式 | `lambdaFinal *= 2^((cx-50)/25)`，全程 ×0.25–×4 | 原版 `adv_segmentation_complexity`(1–12)→引擎公式無證據 [推定] | 未證實 | 公式標推定保留，但改以 6 為中性、12 檔離散；勿宣稱對齊 |
| B007 | adv 複雜度方向 | 值↑→lambda↑→合併多→分割少；標籤左 More 右 Fewer | 標籤方向同 [絕對]；merge metric<lambda [presets/引擎] | OK（方向） | — |
| B008 | adv 最小像素範圍 | 滑桿 0–200 | 數值列 0–100 [絕對] | 錯 | 改 0–100 數值列 |
| B009 | adv 最小像素初始 | 0 | 初始 0 [絕對] | OK | — |
| B010 | adv 最小像素映射 | `st.minArea=值; ep.minPixels=值`（覆寫 preset） | 原版鍵 `adv_min_num_pixels`→`Segmenter::min_num_pixels` 對應 [推定]；preset min 為 logo 4/4/3、aa 0、photo 2/4/7 [絕對 presets] | 錯[內部] | 進階預設 0 會把 logo/photo 的 preset minPixels 清零；應以 preset 為底、使用者改了才覆寫，或中性值=preset |
| B011 | adv 最小像素雙重消費 | 同值同時餵 `ep.minPixels`（強制合併）與 `st.minArea`（enforceMinNumPixels 迭代併小塊，>1 才跑） | 原版只有一個 min_num_pixels 機制 [推定] | 錯[內部] | 二選一；現行等於同一參數作用兩次，值 2–100 時小塊被雙重清除 |
| B012 | adv 平滑範圍 | 0–15 | 1–12 [絕對] | 錯 | 改 1–12 |
| B013 | adv 平滑初始 | 10（→smooth 1.0） | 初始 6 [絕對] | 錯 | 初始 6，中性映射須使 6→不改變 preset |
| B014 | adv 平滑方向 | 值↑→`smooth=值/10`↑→`priorStrengths[phase]*smooth`↑→更平滑；但標籤左「更多平滑」右「更少平滑」 | 原版標籤 More 左 Less 右 [絕對] | 錯 | 方向反了：右端（大值）應為更少平滑。改 `smooth=f(13-值)` 類反向映射 |
| B015 | adv 平滑 0 值 | 值 0→smooth 0→`fitChain` 走 `smooth<=0.001` 全直線段分支 | 原版 min 1，無 0 檔 [絕對] | 錯 | 範圍改 1–12 後此隱藏模式消失；若要保留須明示為自創 |
| B016 | adv 平滑公式 | 線性 /10，倍率 0–1.5 乘三 phase priorStrengths | 原版 `adv_contour_smoothness`→prior 公式無證據 [推定] | 未證實 | 標推定；中性點對齊初始 6 |
| B017 | adv 節點數範圍 | 0–40 | 1–12 [絕對] | 錯 | 改 1–12 |
| B018 | adv 節點數初始 | 13（→fitTol 1.3） | 初始 6 [絕對] | 錯 | 初始 6 |
| B019 | adv 節點數映射 | `st.fitTol=值/10` | **`fitTol` 在 engine.cpp 無任何消費者**（grep 僅 GUI/CLI 賦值；BezierFitter 只用 `ep.bezierStatThresh/Initial`）[絕對] | 死控件 | 改映射到 `ep.bezierStatThresh`（值↑→thresh↑→節點少，方向合標籤），公式標推定；或刪控件 |
| B020 | adv 節點方向 | 值↑→fitTol↑（若有效則節點少），標籤左 More 右 Fewer | 方向概念合 [絕對標籤]，但實際無效（B019） | 死控件 | 同 B019 |
| B021 | 基本顏色數滑桿 | 2–64/32，`applyPreset` 設 photo 24、其餘 32 | 基本流程原版無此滑桿（Color Mode 三選+Palette 頁）；色數上限證據 24 [絕對] | 錯（自創+超限） | 移除或夾 2–24；photo 24/其餘 32 的差別無證據 |
| B022 | 基本顏色數標籤 | 「顏色數上限 N 色」，但 autoColors 開時 `findPaletteAuto` 固定 k=2..12，完全不看 `st.colors` | 消費者 [絕對] | 錯[內部] | auto 時標籤說謊；應把 colors 當 auto 上限傳入或改標籤 |
| B023 | 基本擬合容差滑桿 | 0–40/13，`applyPreset` 以 `2.2*sqrt(stat/0.6)` 夾 1.3–3.2 設值 | `fitTol` 無消費者 [絕對]；公式自創 [推定] | 死控件 | 同 B019；且此滑桿在基本流程不可見（g_advCtrls 永遠 SW_HIDE，見 B029） |
| B024 | 基本曲線平滑滑桿 | 0–15/10，`applyPreset` 恆設 10 | 同 B012/B014/B015；基本原版無此滑桿 | 錯 | 移除基本版，只留進階 1–12 |
| B025 | 基本轉角滑桿 | 30–170/100，`cornerDeg` 餵 `fitChain` 抽稀 cos 門檻 | 原版只有 Detect Sharp Corners checkbox（`adv_detect_sharp_corners`），無角度滑桿 [絕對鍵名] | 錯（自創） | 移除；轉角行為應由 sharp checkbox＋puncture 參數決定 |
| B026 | 基本去除雜點滑桿 | 0–200，`applyPreset` 設 `max(ep.minPixels, detail==2?6:20)` | 原版 min pixels 0–100 且說明「通常保持 0」[絕對]；20/6 無證據 | 錯 | 基本流程不應預設清掉 <20px 色塊；改回 preset minPixels 或 0 |
| B027 | 滑桿刻度 | 全部 `TBS_NOTICKS` | SliderWidget tickInterval 1、TicksBelow [絕對] | 錯 | 開刻度（1–12 檔尤其需要） |
| B028 | 滑桿步進 | 未設 line/page size（Win32 預設） | pageStep=(max-min)/6，1–12 時=1 [絕對] | 未證實 | 明確設 line=1、page=1 |
| B029 | 基本滑桿 1–4 可見性 | 建在 `g_advCtrls`，`refreshLayout` 對 `g_advCtrls` 永遠 `SW_HIDE` | 程式碼 [絕對] | 死控件 | 這 4 支（擬合/平滑/轉角/雜點）使用者永遠看不到，卻仍被 readSettings 讀取；進階模式又被 adv 控件覆寫。應刪除整組 |
| B030 | zoom 滑桿 | 0–300、初始 101、對數映射 0.2–24× | range 0–300、maxHeight 150 [絕對 gui-pages-advanced]；映射公式既有證據 | OK | —（步進未設，同 B028  minor） |

## 2. 進階 radio／checkbox：預設、映射、群組（B031–B054）

進階控件建立順序與原版 19 群一致（gui-missing-pages §4）。但 radio 群組有結構性 bug：
`aradio()` 用 `BS_AUTORADIOBUTTON` 且**全程無 `WS_GROUP`**，Win32 radio 群組由 WS_GROUP
邊界劃分 ⇒ Color Mode（2）＋Sensitivity（3）＋AA Rejection（3）共 8 顆是**同一個群組**，
點任一顆會取消其他兩組的選取。[絕對：Win32 語意＋程式碼]

| # | 項目 | 我方 | 證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| B031 | radio 群組劃分 | 8 顆 adv radio 無 WS_GROUP，同群互斥 | Win32 語意 [絕對] | 錯 | 每組第一顆加 `WS_GROUP`（或改 owner-draw 自管狀態） |
| B032 | 群組 bug 後果-顏色模式 | 點 Sensitivity/AARej 後 Color Mode 兩顆皆未選→`autoColors=false`（Pick） | readSettings 只看 `g_advColorMode[1]` [絕對] | 錯 | 同 B031；修好前進階顏色模式實際不可靠 |
| B033 | 群組 bug 後果-敏感度 | 點 Color Mode/AARej 後 Sensitivity 全未選→cost 落入預設 0.15（Med） | readSettings 三段式 [絕對] | 錯 | 同 B031 |
| B034 | 群組 bug 後果-AA 拒絕 | 點其他組後 AARej 全未選→rej=0（None） | readSettings [絕對] | 錯 | 同 B031 |
| B035 | Color Mode 預設 | Pick the Colors 選取 | 原版預設值無證據（`palette_mode` 鍵存在）[推定] | 未證實 | 標推定；且 Pick 語意應為固定 palette（B036） |
| B036 | Pick the Colors 映射 | `autoColors=false`＋固定色數滑桿值；**不使用 g_customPalette** | 原版 Fixed：只用指定 palette 2–24 色分割（writer-part-palette-gui）[絕對] | 錯 | Settings 需帶 custom palette 傳入引擎；現行「挑選」只是固定色數自動找色 |
| B037 | Flexible Colors 映射 | `autoColors=true`（k=2..12 自動） | 原版 Flexible 語意為彈性 palette，非單純 auto 色數 [推定] | 未證實 | 標推定；至少色數滑桿在 Flexible 下應失效/隱藏，現行仍可拖但被忽略 |
| B038 | Sensitivity 預設 | Medium | 原版預設無證據 [推定]；值序 Low=2,Med=1,High=0 [絕對] | 未證實 | 標推定 |
| B039 | Sensitivity 公式 | Low→cost 0.30、Med→0.15、High→0.05 | preset cost_per_color 全 0.15 [絕對 presets]；三檔值自創 [推定]，方向（敏感↑→cost↓→色多）合理 | 未證實 | 標推定保留；勿宣稱原版數值 |
| B040 | Sensitivity 與 cluster 疊加 | cluster 未勾再 `cost*=0.5`，與敏感度相乘（最低 0.025） | 無證據 [推定] | 未證實 | 見 B047 |
| B041 | Palette AA checkbox（群5） | `g_advAAEng1` 預設勾，**readSettings 從不讀取** | 原版有獨立鍵 `adv_use_palette_aa`，與 contour 版分開（gui-missing §4）[絕對] | 死控件 | 接到 palette 階段的 antiAliased（findPalette 的 aa 參數），與 B050 分開 |
| B042 | Auto-Update Palette | 預設勾；`advChanged()` 三個 auto 任一勾就全量重跑 | 原版三階段各有 AutoCheckBox+timer 分別觸發 advUpdatePalette/Segmentation/Contours [絕對] | 錯 | 分階段觸發；現行任一 auto 開＝全部自動，三顆等效一顆 |
| B043 | Auto-Update Segmentation | 同上 | 同上 | 錯 | 同 B042 |
| B044 | Auto-Update Vectorization | 同上 | 同上 | 錯 | 同 B042 |
| B045 | auto 全關時 | adv 控件變更不重跑，也無 Update/Revert 按鈕列（原版 Back/Next 換 Revert/Update） | gui-missing/help 證據 [絕對] | 缺 | 補手動 Update 入口，否則全關＝改了沒反應且無從套用 |
| B046 | AA Rejection 預設 | Moderate（rej=1） | 原版預設無證據 [推定]；值序 None=2,Mod=1,Agg=0 [絕對] | 未證實 | 標推定 |
| B047 | AA Rejection 映射 | None/Mod/Agg→`noiseOrder=0/1/2; preprocess=rej>0`，覆寫 preset noise（logo 0、aa 2/1/0、photo 3/2/1） | preset noise [絕對]；映射自創 [推定] | 錯[內部] | 進階預設 Moderate 使 logo 也做 1 次中值濾波、photo low 由 3 次降 1 次；應以 preset 為中性或標明覆寫 |
| B048 | Color Clustering 預設 | 勾選 | 原版預設無證據 [推定] | 未證實 | 標推定 |
| B049 | Color Clustering 映射 | 未勾→`costPerColor*=0.5` | 原版 `adv_cluster_colors` 引擎對應無證據 [推定]；且與敏感度共用同一旋鈕（B040） | 未證實 | 標推定；兩控件共用 cost 使效果不可分辨，建議找證據或合併說明 |
| B050 | Contour AA Engine（群15） | `g_advAAEng` 預設勾→`ep.antiAliased=true` 覆寫 preset（logo/photo 本為 false） | preset is_anti_aliased：僅 logo_aa=1 [絕對]；鍵 `adv_use_contour_aa` [絕對] | 錯[內部] | 預設應隨類型（aa 才勾）；現行進進階一改任何東西，logo/photo 就被當抗鋸齒引擎處理（palette+segmentation 全變） |
| B051 | AA 引擎雙 checkbox 同步 | 群5（palette）與群15（contour）同名「使用抗鋸齒引擎」、狀態獨立、只有後者有效 | 原版兩鍵分開 [絕對] | 錯 | 群5 接 palette（B041）後兩者語意分開；標籤應區分 |
| B052 | Detect Sharp Corners 預設 | 勾選 | 原版預設無證據 [推定] | 未證實 | 標推定 |
| B053 | Sharp Corners 映射 | 勾→cornerDeg 100、未勾→170（餵抽稀 cos 門檻） | 原版 `adv_detect_sharp_corners` 對應 puncture/corner 機制 [推定]；100/170 自創 | 未證實 | 標推定；且與基本轉角滑桿（B025）重複，進階時滑桿被覆寫 |
| B054 | 進階 Revert 按鈕 | `applyPreset()`＋重置 complexity/minpix/smooth/nodes 四支；不重置顏色數/敏感度/AARej/cluster/sharp/AAEng/colorMode/auto | 原版 Revert 為 palette 群的 revertPaletteEdits；全域還原另有機制 [絕對 gui-missing §4] | 錯 | 現行 Revert 語意混雜（palette 群按鈕卻重置全域 preset 且不完整）；應只還原 palette 編輯，或完整重置全部 adv 控件到中性值（1–12 檔的 6 等） |

## 3. 基本流程模式組合：類型×細節×顏色模式×透明（B055–B084）

| # | 項目 | 我方 | 證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| B055 | 類型按鈕點選 | `BS_OWNERDRAW` 無 `BS_AUTORADIOBUTTON`，click handler 只呼叫 `applyPreset()`，從不 `BM_SETCHECK` 點選項 | 程式碼 [絕對] | 錯（死選擇） | handler 依 id 設定三顆 checked 再 applyPreset；現行使用者點類型完全沒用，永遠是分類器推薦值 |
| B056 | 細節按鈕點選 | 同 B055 | 程式碼 [絕對] | 錯（死選擇） | 同上；細節永遠停在中（或 Recent 套用值） |
| B057 | Review 頁細節三鈕 | 與 detailRadio 共用 IDC_DETAIL_*，但 handler 讀的是 g_detailRadio | 程式碼 [絕對] | 死控件 | Review 細節鈕應同步 g_detailRadio 後 applyPreset |
| B058 | 類型顯示順序 | Photo / AA / Logo，sem 映射 2/1/0 正確 | gui-pages-basic 順序 [絕對] | OK | — |
| B059 | 細節顯示順序 | High / Medium / Low，sem 2/1/0 正確 | 同上 | OK | — |
| B060 | 類型預設 | 建立時 AA 勾選；載圖後改分類器推薦 | Recommended 機制 [絕對] | OK | — |
| B061 | 細節預設 | Medium | 「通常是最佳選擇」文案 [絕對]；預設值本身推定 | 未證實 | 標推定 |
| B062 | 分類器→類型 | classifyImage 三分類直接當選取＋Recommended | 原版分類後 prepopulate best settings（help 字串）[推定] | 未證實 | 標推定；品質（detail）分類未做（B063） |
| B063 | 品質自動判斷 | 無；detail 恆 Medium（且 B056 點不動） | 批次有 Image Quality Auto-detect 選項 [絕對]，基本流程原版是否自動選品質未證實 | 缺 | 至少修 B056 讓使用者能選 |
| B064 | applyPreset 覆寫滑桿 | 每次類型/細節變更重置顏色數/fitTol/平滑/轉角/雜點＋preprocess | 程式碼 [絕對] | 錯[內部] | 使用者手調值被無聲清掉；且顏色模式兩色（colors=2）會被重置回 32/24（B068） |
| B065 | applyPreset 不重置項 | 不重置 autoColors、g_colorMode、flatten、adv 控件 | 程式碼 [絕對] | 錯[內部] | 狀態不一致來源（B068/B069） |
| B066 | 顏色模式-兩色 | autoColors=false、colors=2、重跑 | Two Colors 選擇項 [絕對]；palette 下限 2 [絕對] | OK | —（但見 B064 被 applyPreset 破壞） |
| B067 | 顏色模式-自訂 | autoColors=false 後跳 Palette 頁；引擎仍以 slider colors 自動找色，不用自訂 palette | Custom=Fixed palette [絕對 writer-part] | 錯 | 同 B036：custom palette 必須進 Settings |
| B068 | 兩色後改類型/細節 | colors 被 applyPreset 重置 32/24，g_colorMode 仍=0（兩色） | 程式碼 [絕對] | 錯 | applyPreset 應尊重 colorMode（兩色保持 2） |
| B069 | 無限後改類型/細節 | autoColors 保持 true（正確），但 colors 滑桿被重置且標籤顯示上限（B022） | 程式碼 [絕對] | 錯[內部] | 同 B022 |
| B070 | 顏色模式預設 | Unlimited（g_colorMode=2、autoColors 勾） | 原版預設無證據 [推定] | 未證實 | 標推定 |
| B071 | 基本 autoColors checkbox | 調色盤步自創 checkbox，與 Color Mode 頁功能重複且可互相矛盾（手動取消勾選但 colorMode=無限） | 原版基本流程無此 checkbox [推定，頁面證據] | 錯 | 移除，以 Color Mode 為單一真相 |
| B072 | 基本 preprocess checkbox | 細節步自創；勾選只當 noiseOrder 的 gate：noise=0 的組合（logo 全、aa high）勾了也零次濾波 | 消費者 `min(3,noiseOrder)` [絕對] | 死控件（部分組合） | 移除或改為直接控制 noiseOrder；現行 logo 使用者勾「去除雜邊」完全無效 |
| B073 | preprocess 預設 | 建立勾選，applyPreset 後依 noiseOrder>0 同步 | 程式碼 [絕對] | 未證實 | 隨 B072 處理 |
| B074 | 透明-保持 | flattenMode 0，alpha 原樣進 palette/segmentation | flatten_image_mode 鍵 [絕對]；模式值對應推定 | OK（推定值） | — |
| B075 | 透明-壓白 | mode 1 強制白底合成，忽略 flattenColor | 程式碼 [絕對] | OK | — |
| B076 | 透明-自訂色 | mode 2 用 g_flattenColor；quick-color 8 色與原版字串一致 | `#000000,#ff0000,…` [絕對 writer-part] | OK | — |
| B077 | flatten 預設 | mode 0（保持透明），不依圖片推薦 | 原版有 `recommended_flatten_image_mode` 鍵 [絕對] | 缺 | 載圖時應算推薦值（hover 白邊判準）並預選 |
| B078 | flatten 與類型組合 | flatten 在 palette 前執行，aa 引擎仍依類型；壓平後 alpha 全 255 | 程式碼 [絕對] | OK | — |
| B079 | 無 alpha 圖的 flatten | 流程跳過透明頁，但 g_flattenMode 殘留舊值仍套用到新圖（mode1/2 對不透明圖無效果，mode2 色殘留） | 程式碼 [絕對] | 未證實 | 載新圖應重置/重算 flatten 推薦（B077） |
| B080 | 全自動模式 | MODE_AUTO 載圖/切換即 applyPreset（分類類型+Medium+autoColors 現值+flatten 現值） | Fully Automatic「All settings automatically detected」[絕對 help] | 錯 | 全自動應連品質/顏色模式/flatten 一併自動判斷；現行沿用使用者殘留狀態，非全自動 |
| B081 | 模式切換-基本→進階 | adv 控件保持建立預設（Pick/32/Moderate/AAEng 勾…），不繼承基本選擇 | 程式碼 [絕對]；原版 use_advanced_mode 切換語意未證實 | 錯[內部] | 首次進進階應以目前基本結果初始化 adv 控件，否則一改就跳變（B010/B047/B050） |
| B082 | 模式切換-進階→基本 | 基本滑桿/checkbox 保持舊值，readSettings 改走基本分支，adv 修改全丟 | 程式碼 [絕對] | 未證實 | 標推定；至少應提示或同步色數 |
| B083 | 進階模式下類型/細節 | adv 頁無類型/細節控件，g_ep 仍由基本 radio 決定；adv 覆寫只改 7 個欄位 | 程式碼 [絕對]；原版 image_category/quality 與 adv 並存 [絕對鍵名] | 未證實 | 進階應能看到/改 category/quality，或明示沿用基本選擇 |
| B084 | 分割編輯重建的設定 | runLabelRebuild 用 readSettings() 全量（含 adv 覆寫）重建，但 palette/labels 沿用舊的 | 程式碼 [絕對] | 錯[內部] | 編輯後改 adv 滑桿會以新 smooth/corner 重建（合理），但改顏色數/敏感度對 fromLabels 無效卻仍觸發全量重建；應分階段 |

## 4. presetParams：類型×細節 9 組合與欄位完整性（B085–B102）

`presetParams(type,detail)` 表格值逐欄核對 presets.md：typeCode、antiAliased、noiseOrder、
segIterations、lambdaInitial/Final、minPixels、priorStrengths[3]、lengthPenalties[3]、
phaseEnabled[3]、punctureAfter[3]、punctureFlatness/Corner、bezierStatThresh，
及衍生欄位 riseFraction、bezierMaxIterations、bezierStatInitial、lambdaPre、CG 表、
use16HistBins/use26ConnectedPeaks、sizePenalty、numIterBtwnRenum、measurementTypes、priorTypes。

| # | 項目 | 核對結果 | 證據 | 判定 | 建議 |
|---|---|---|---|---|---|
| B085 | logo 低/中/高（typeCode 0/1/2） | 全欄位與 presets.md 一致（lambdaFinal 1/0.5/0.1、min 4/4/3、prior 20³/10,10,20/同、stat 0.7/0.6/0.5） | presets.md [絕對] | OK | — |
| B086 | logo_aa 低/中/高（3/4/5） | 一致（noise 2/1/0、min 0、prior 5³/1³/0.1,0.02,0.9、flat 0.4、corner 1/1/0.5、stat 0.2） | presets.md [絕對] | OK | — |
| B087 | photo 低/中/高（6/7/8） | 一致（noise 3/2/1、segIter 100/75/50、lambdaFinal 10/1/0.1、min 2/4/7、phase 僅 0、stat 10/3/0.5） | presets.md [絕對] | OK | — |
| B088 | CG 衍生表 | restart/maxIter/minIter/knockOut/relTol/absTol/minEps/lineType 逐 type 核對一致 | presets.md phase_0/1/2 [絕對] | OK | — |
| B089 | type×detail→typeCode 對應本身 | 0–8 對應依 is_anti_aliased＋梯度推定，presets.md 明載推定 | presets.md 首段 | 未證實 | 文件/註解保留推定標示（現 engine.h 註解寫得像確定） |
| B090 | detail 語意 | 低/中/高=輸入品質（logo/aa）或輸出細節（photo），共用同一 detail 索引進 preset | 頁面文案 [絕對]；preset 欄位梯度方向一致 | OK（推定） | — |
| B091 | EngineParams 預設建構值 | typeCode=1、priorStrengths{10,10,20} 等近 logo 中，但 cgRestart{10,100,100}、cgMaxIter{30,200,500} 亦 logo 系；g_ep 載圖前為此值 | engine.h [絕對] | 未證實 | 載圖即 applyPreset 故少曝光；但 readSettings 在無圖時被呼叫會用此組，建議預設=presetParams(1,1) 明示 |
| B092 | priorStrength/lengthPenalty 單值欄位 | 設為 phase[1] 值，但引擎只用陣列版，單值僅 CLI 列印 | grep 消費者 [絕對] | 死欄位 | 刪除或註明僅顯示用，避免 GUI 誤接 |
| B093 | punctureFlatness/CornerThresh | preset 有填，引擎 puncture 改走決策樹，兩欄位無消費者 | grep [絕對] | 死欄位 | 同上 |
| B094 | 未還原 preset 欄位-前處理/邊 | filter_type、edge_weight_scale 42、floor 0.0032 無欄位 | presets.md [絕對] | 缺 | 補欄位或在 engine.h 列缺口清單 |
| B095 | 未還原-SubPixel/SuperPixel | lambda_f、beach_lambda_f、color_cluster_margin、self_weight_* 全組無欄位（引擎寫死 0.1 等） | presets.md [絕對] | 缺 | 同上；寫死值與 preset 相同屬巧合對齊，應改讀欄位 |
| B096 | 未還原-ContourSmoother 雜項 | optimizer_type、length_barrier_weight、air_pressure_weight、perturbation_range、anti_inv_pot_*_scale 無欄位 | presets.md [絕對] | 缺 | 同上 |
| B097 | 未還原-CG 細項 | cg_use_eps_from_step、quad_line_srch_*、max_eps、step_fraction、max_step_size、num_blind/seeing_steps、blind_blend_latest 無欄位 | presets.md [絕對] | 缺 | 同上 |
| B098 | 未還原-Segmenter | use_over_seg_diag_extr（logo=1 其餘 0）無欄位 | presets.md [絕對] | 缺 | logo 與其他類型的此差異目前完全遺失 |
| B099 | classify preset（typeCode 9） | 未實作；classifyImage 用自有決策樹 | presets.md 第 10 組 [絕對] | 缺 | 標明分類器未用 preset 9 |
| B100 | applyPreset 的 fitTol 推導 | `2.2*sqrt(stat/0.6)` 夾 1.3–3.2：logo 2.4/2.2/2.0、aa 1.3、photo 3.2/3.2/2.0 | 自創公式＋fitTol 無消費者 [絕對] | 死控件 | 隨 B019 刪除 |
| B101 | applyPreset 的 minArea 推導 | detail 低/中 20、高 6（photo 高 7） | 無證據 [推定]，且與「通常保持 0」矛盾 | 錯 | 同 B026 |
| B102 | applyPreset 的 colors 推導 | photo 24、其餘 32 | 無證據且 32 超 max 24 [絕對] | 錯 | 同 B021 |

## 5. 批次下拉：選項、預設、映射（B103–B123）

批次六列下拉由 `bcombo()` 建立，預設一律 `CB_SETCURSEL(最後一項)`；格式列另設 SVG。
`runBatch()` 自行組 Settings，不經 readSettings。

| # | 項目 | 我方 | 證據 | 判定 | 建議修正 |
|---|---|---|---|---|---|
| B103 | 縮放政策選項 | 盡量避免/依建議，預設依建議 | Avoid if possible / As recommended [絕對]；預設值無證據 | 未證實 | 預設標推定 |
| B104 | 縮放政策映射 | 依建議→1.6M 像素上限縮小，避免→不縮 | shrinkImageAsNeeded 上限證據；對應關係程式碼自註推定 | 未證實 | 標推定保留 |
| B105 | 圖片類型選項/順序 | 相片/混合/無混合/自動，預設自動 | 原版順序同 [絕對] | OK（預設推定） | — |
| B106 | 圖片類型映射 | sel 0→photo2、1→aa1、2→logo0、3→classify | 程式碼 [絕對] | OK | — |
| B107 | 圖片品質選項 | 低/中/高/自動，預設自動 | 原版同 [絕對] | OK（預設推定） | — |
| B108 | 品質自動映射 | auto→detail 恆 1（中），不分類 | 程式碼 [絕對] | 錯 | Auto-detect 應依圖判斷品質；現行與選「中」無差別 |
| B109 | 顏色模式選項 | 自訂/無限/自動，預設自動 | Custom/Unlimited/Auto-detect [絕對]（注意無 Two Colors） | OK（預設推定） | — |
| B110 | 顏色模式-自訂映射 | autoColors=false、colors=16 或 32 | Custom 應為固定 palette，批次無 palette 可挑 [推定] | 錯 | 同 B036；至少色數夾 24 |
| B111 | 顏色模式-無限映射 | autoColors=true、colors=32（被忽略） | 同 B022 | 未證實 | — |
| B112 | 顏色模式-自動映射 | 依顏色數下拉：auto→autoColors、16/32→固定 | 自創邏輯 [推定] | 未證實 | 標推定 |
| B113 | 顏色數選項 | 16 色/32 色/自動，預設自動 | 原版 `"%1 colors"/Auto-detect`，具體值查不到 [絕對 gui-missing] | 未證實 | 16/32 為自創；32 超 palette 上限 24 應移除 |
| B114 | 顏色數映射 | 16→16、32→32、自動→auto | 程式碼 [絕對] | 錯 | 同 B113 |
| B115 | 透明度選項 | 保留/壓白/自動，預設自動 | Preserve/Flatten to white/Auto-detect [絕對]（無自訂色） | OK（預設推定） | — |
| B116 | 透明度自動映射 | auto→flattenMode 0（保留），不判斷 | 程式碼 [絕對]；recommended_flatten 鍵存在 | 錯 | 同 B077/B108，自動應真判斷 |
| B117 | 匯出格式下拉 | SVG/EPS/PDF/AI/DXF 預設 SVG，與 export_format 同步 | 格式選單證據 [絕對] | OK | — |
| B118 | 批次 Settings 其餘欄位 | smooth 1、corner 100、minArea 20/6、fitTol 公式、preprocess=noise>0 | 同 B100/B101；fitTol 死 | 錯 | 批次與基本應共用同一組裝函式，避免三處（基本/批次/CLI）公式漂移 |
| B119 | 批次忽略進階設定 | Saved Advanced Settings 群存在於頁面但 runBatch 不讀 adv 控件/已存設定 | 程式碼 [絕對]；原版批次頁有 Saved Advanced Settings [絕對] | 缺 | 批次應可套用已存 adv 設定 |
| B120 | 批次忽略 flatten 自訂色/顏色模式 palette | 無此欄位（原版批次亦無自訂色） | 選項證據 [絕對] | OK | — |
| B121 | 下拉預設一律最後一項 | 六列全預設 Auto/依建議，靠 bcombo 統一邏輯而非逐列證據 | 程式碼 [絕對] | 未證實 | 逐列標推定；原版預設可能由上次設定還原（B124 起） |
| B122 | 下拉選擇不持久化 | 關閉重開全回預設 | 原版有 batch_shrink_image_mode/batch_num_colors 等鍵 [絕對] | 缺 | 見 §6 |
| B123 | 批次 type 分類重複呼叫 | classifyImage 每圖呼叫兩次（typeSel>=3 分支三元式） | 程式碼 [絕對] | 錯（效能） | 存一次結果；分類不便宜 |

## 6. 持久化鍵：原版鍵 vs 我方登錄（B124–B154）

我方：`HKCU\Software\VectorizeApp` 下 `RecentFiles/RecentDirs/RecentBasicSettings/SkipReview/
export_directory/export_format/size_w/size_h/is_maximized`，及子鍵 `Settings` 下
`<名稱>_colors/complexity/minpix/smooth/nodes/sharp/cluster`＋`Names`。
原版：QSettings（`QSettings::setValue/value` import 存在 [絕對]），鍵名見 §0.3。

| # | 原版鍵／項目 | 我方 | 判定 | 建議修正 |
|---|---|---|---|---|
| B124 | flatten_image_mode | 未持久化（g_flattenMode 僅記憶體） | 缺 | 補存/讀 |
| B125 | flatten_image_color | 未持久化 | 缺 | 補存/讀（含 hex 同步） |
| B126 | recommended_flatten_image_mode | 無此概念（B077） | 缺 | 同 B077 |
| B127 | adv_num_colors | 僅已存設定子鍵 `<名>_colors`，且範圍 2–64 錯（B001） | 錯 | 改名/改範圍；當前值亦應持久化 |
| B128 | adv_color_sensitivity | 未存（saveAdvSettings 不含） | 缺 | 補；值序 Low=2/Med=1/High=0 |
| B129 | adv_use_palette_aa | 未存且控件死（B041） | 缺 | 先接線再存 |
| B130 | adv_segmentation_complexity | `<名>_complexity`，範圍 0–100 錯（應 1–12） | 錯 | 同 B004 |
| B131 | adv_min_num_pixels | `<名>_minpix`，範圍 0–200 錯（應 0–100） | 錯 | 同 B008 |
| B132 | adv_anti_aliasing_rejection | 未存 | 缺 | 補；值序 None=2/Mod=1/Agg=0 |
| B133 | adv_cluster_colors | `<名>_cluster` 有存 | OK（鍵名自創） | 改原版鍵名以利對照 |
| B134 | adv_contour_smoothness | `<名>_smooth`，範圍/方向錯（B012/B014） | 錯 | 同 B012 |
| B135 | adv_detect_sharp_corners | `<名>_sharp` 有存 | OK（鍵名自創） | 同 B133 |
| B136 | adv_curve_complexity | `<名>_nodes`，範圍錯且映射死（B017/B019） | 錯 | 同 B017 |
| B137 | adv_use_contour_aa | 未存 | 缺 | 補 |
| B138 | use_advanced_mode | 未持久化，啟動恆 MODE_BASIC | 缺 | 補存/讀 |
| B139 | image_category | 未持久化 | 缺 | 補（注意 B055 修好後才有意義） |
| B140 | image_quality | 未持久化 | 缺 | 補 |
| B141 | batch_num_colors | 未持久化（B122） | 缺 | 補 |
| B142 | palette_mode | 未持久化（g_colorMode/adv color mode 皆然） | 缺 | 補 |
| B143 | num_palette_colors | 未持久化（基本 colors 滑桿值不存） | 缺 | 補 |
| B144 | export_directory | 同名鍵有存/讀，啟動還原到匯出+批次資料夾 | OK [絕對鍵名] | — |
| B145 | export_format | 同名鍵有存/讀，夾 0–4，還原格式鈕/下拉/檔名 | OK | — |
| B146 | skip_trouble_shooting | 我方鍵名 `SkipReview`，功能對應（跳過 Review） | 錯（鍵名） | 改原版鍵名 |
| B147 | batch_shrink_image_mode | 未持久化 | 缺 | 補 |
| B148 | cake/eps/shape/dxf writer 鍵 | WriterOptions 寫死（cake1/eps1/stroking1/dxf1），無 GUI、無持久化 | 缺 | 補 GUI 或至少持久化；預設值本身未證實（engine.h 已註明） |
| B149 | mru_directories/mru_files | 我方 `RecentDirs/RecentFiles`，上限 10、換行分隔 | 錯（鍵名/格式推定） | 改鍵名；上限/格式標推定 |
| B150 | num_mcu_settings/num_adv_settings | 我方 RecentBasic 上限 10、已存 adv 無上限、Names 字串 | 未證實 | 原版以計數鍵管理多組設定；我方格式自創標推定 |
| B151 | 已存 adv 設定完整性 | 只存 7 項（colors/complexity/minpix/smooth/nodes/sharp/cluster），漏 colorMode/sensitivity/AARej/雙AA/auto×3/flatten/type/detail | 錯 | 存全量 adv 狀態；現行載入後其餘控件保持舊值，結果不可重現 |
| B152 | 已存設定命名/管理 | 儲存恆覆寫固定名「預設1」，無命名/改名/刪除/覆寫確認 | 錯 | 原版有 addOrOverwrite/rename/delete MruAdvSettings 與覆寫確認字串 [絕對 strings]；補齊 |
| B153 | loadAdvSettings 夾制 | 值不夾制直接 TBM_SETPOS（trackbar 自夾），sharp/cluster 非零即勾；不還原後重跑以外的同步（標籤/auto） | 未證實 | 明確夾制到新範圍（B001 等）並同步 UI |
| B154 | Restore Default Settings | 清 Recent/RecentBasic/SkipReview/Settings 子鍵＋部分狀態；不重置 adv 控件、基本滑桿（無圖時）、autoColors/preprocess/colorMode/flatten 按鈕、export_directory/format、批次下拉、視窗大小 | 錯 | 原版 resetEverything 清全部設定/組態/MRU（確認字串 [絕對]）；我方應全量重置含持久化鍵 |
| B155 | 視窗大小持久化 | size_w/size_h/is_maximized 自創鍵，預設 1180×760 | 未證實 | 原版僅知 minWidth 864，預設尺寸查不到（gui-pages-advanced）；標推定 |
| B156 | Recent Basic 內容 | 存 type/detail/colorMode/flattenMode/colors/autoColors；漏 flattenColor/custom palette/preprocess/細節外滑桿 | 錯 | 補 flattenColor 至少；套用時 applyPreset 後再覆 colors/auto 的順序正確但 colorMode 與 colors 可矛盾（B068） |

（B124–B156 共 33 項；標題範圍含 B155/B156。）

---

## 7. 統計與優先修正清單

### 統計（共 156 項）

| 判定 | 項數 | 說明 |
|---|---|---|
| OK | 27 | 含 preset 9 組合核對（B085–B088 等）、方向/順序正確項、export 持久化 |
| 錯 | 62 | 其中絕對證據做錯：滑桿/數值範圍與初始（B001–B005、B008、B012–B018）、radio 群組（B031–B034）、類型/細節點不動（B055–B057）、顏色數超 24（B021/B113）等 |
| 死控件/死欄位 | 10 | fitTol 全鏈（B019/B020/B023/B100）、palette AA（B041）、基本滑桿組（B029）、preprocess 部分組合（B072）、單值欄位（B092/B093）等 |
| 未證實（推定冒充確定） | 31 | 映射公式（敏感度/複雜度/平滑/cluster/sharp）、各預設值、批次預設、鍵格式等 |
| 缺 | 26 | 持久化鍵大半、recommended flatten、auto 真判斷、writer 選項、preset 未還原欄位群 |

（分類互斥計數：OK 27＋錯 62＋死 10＋未證實 31＋缺 26＝156。）

### 優先修正（依影響排序，皆不需新證據即可動手）

1. **B055/B056/B057**：類型/細節/Review 細節點選無效——基本流程核心選擇是死的，先修。
2. **B031–B034**：adv radio 加 WS_GROUP 分三組，否則進階三組 radio 互相取消。
3. **B001–B018**：adv 控件改原版範圍/初始：顏色數數值列 2–24/4、最小像素 0–100/0、
   複雜度/平滑/節點滑桿 1–12/6、刻度開、平滑方向反轉（B014）。
4. **B019**：節點數（與基本擬合容差）改映射 `bezierStatThresh`，fitTol 死欄位刪除。
5. **B036/B067/B110**：custom palette 進 Settings 傳引擎，Pick/Custom 才名實相符。
6. **B050/B047/B010/B081**：進進階時以目前類型/preset 初始化 adv 控件，
   避免 AA 引擎/noise/minPixels 被靜態預設無聲覆寫。
7. **B026/B101/B064/B068**：applyPreset 不再預設清 <20px、不破壞兩色模式、不無聲清手調值。
8. **B151/B152＋§6**：已存 adv 設定存全量、可命名/改名/刪除；當前狀態持久化補原版鍵名。
9. **B108/B116/B077/B080**：各 Auto-detect/全自動改真判斷（品質、flatten 推薦）。
10. **B029/B071/B072/B025**：刪除不可見/自創的基本滑桿組與重複 checkbox，單一真相。

### 仍無絕對證據、修正時須標推定者

- adv 三滑桿（1–12）→引擎參數的公式（complexity→lambda、smoothness→prior、
  curve complexity→stat thresh）：只有範圍/初始/方向是絕對的，公式全推定。
- Sensitivity 三檔 cost 值、cluster 的 cost×0.5、sharp 的 100/170、AARejection→noiseOrder。
- 各控件原版預設值（color mode、sensitivity、AA rejection、cluster、sharp、auto-update、
  批次六列預設）：控件初始值（滑桿 6、顏色數 4、minpix 0）是絕對的，
  但 settings 層預設（載入已存設定後）未挖到，勿混為一談。
- type×detail→typeCode 0–8 對應（presets.md 明載推定）、writer 選項預設、MRU 上限/格式。
