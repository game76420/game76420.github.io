# 第五輪證據深挖：advanced 平滑幾何插值（只查證據，未改 src/）

日期：2027-01-01。範圍：`VmController::populateSettings` 的 contour/bezier
分支（偽 C `engine_project.dll.c:89098-89484`，平滑迴圈 89359-89399）、
八組 min/max 全域表（DLL `.data` 實讀，未執行 DLL）、原版 exe
SliderWidget 建構/標籤格位（objdump，未執行）、我方
`src/engine.h/cpp` `Settings.smooth` 消費者與 `src/main_win32.cpp`
平滑滑桿映射。承接 audit4 平滑段與 audit3-partA #13/#110/#111/#119、
audit3-partB B012-B016/B024。

## 結論摘要

1. **八組表、公式、寫入欄位全部坐實**（確定）：advanced 且
   contour/bezier 階段時，三 phase 的 `prior_strengths` 與
   `length_penalty_weights` 同時以
   `float(min · exp(log(max/min)/11 · (smooth-1)))` 覆寫，
   `smooth` 為 settings+36 的 int，aa/非 aa 由 settings+48
   （aa-cont，`adv_use_contour_aa`）選表，不是圖片類型、也不是
   aa-pal（+16）。
2. **prior 與 length 都取 float**（確定，修正任務前提的單邊說法）：
   兩者乘積都經 `cvtsd2ss`→`cvtss2sd` 後以 double 存入引擎欄位。
3. **basic 完全不受影響**（確定）：basic 只載
   `ep_files[type*3+detail]` preset，populate 不讀 smooth/aa-cont；
   contour token basic 亦無 smooth 尾段。
4. **標籤方向更正**（確定）：原版 SliderWidget 格位是
   **Less Smoothing 在左（col 0）、More Smoothing 在右（col 2）**，
   滑桿值 1→12 直接對應 smooth 1→12（左端 min 弱平滑、右端 max
   強平滑）。audit3-partB B014 與我方 GUI「更多平滑 ←→ 更少平滑」
   的左右順序都反了；同型錯誤亦在 Complexity（Fewer 左/More 右）
   與 Number of Nodes（Fewer 左/More 右），本輪只記錄、不展開。
5. 我方現行是自創倍率：adv 滑桿 1-12/初始 6 →
   `st.smooth = 2^((6-pos)/6)` 只乘三 phase prior、length 不動；
   basic 隱藏滑桿 0-15/10 亦乘 prior。與原版在量級、phase 差異、
   length、basic 語意、標籤方向五處皆異。

## 1. 八組 min/max 表【確定：DLL .data 實讀】

PE 匯出表定位（image base `0x36c950000`，皆 `.data`、`double[3]`、
phase 0/1/2 序，每表佔 0x20 bytes）：

| 符號 | RVA | phase0 | phase1 | phase2 |
|---|---|---:|---:|---:|
| `length_penalty_weights_max` | 0x91480 | 40 | 40 | 40 |
| `length_penalty_weights_min` | 0x914a0 | 0.5 | 0.5 | 0.5 |
| `length_penalty_weights_max_aa` | 0x914c0 | 10 | 1 | 1 |
| `length_penalty_weights_min_aa` | 0x914e0 | 0.25 | 0.05 | 0.005 |
| `prior_strengths_max` | 0x91500 | 20 | 20 | 20 |
| `prior_strengths_min` | 0x91520 | 0.05 | 0.01 | 0.45 |
| `prior_strengths_max_aa` | 0x91540 | 10 | 10 | 10 |
| `prior_strengths_min_aa` | 0x91560 | 0.05 | 0.01 | 0.45 |

與 audit4 實讀值逐筆一致。注意 prior min 兩表相同、max 不同；
length 兩表全異。phase 索引方式：迴圈 `v12=0,4,8`，表讀取
`(char*)&table + 2*v12`（即 byte offset 0/8/16 = double[phase]），
機器碼 `movsd (%rdx,%rdi,2)` 同義（populate `0x36c9b75d0` 起）。

## 2. 公式與寫入欄位【確定】

settings 版面（audit3-partA A 段，本輪複核 populate 機器碼偏移）：
`+36 int smooth`（reset=6）、`+40 int det-c`（reset=1）、
`+44 int curve`（reset=6）、`+48 bool aa-cont`（reset=1）、
`+52 bool advanced`（reset=0）；reset 偽 C 87715-87743。

populate contour/bezier 分支（偽 C 89359-89399；機器碼
`0x36c9b75a3-0x36c9b76a1` 非 aa、`0x36c9b78a8-0x36c9b78fb` aa）：

```text
v35 = (double)(smooth - 1)                  // settings+36, 無 clamp
aa  = settings+48 != 0                      // aa-cont 選表
for phase in 0..2:
    measurement_types[phase] = aa ? 1 : 0   // 引擎+7656+4*phase
    prior_types[phase]       = 3            // 引擎+7668+4*phase
    prior_strengths[phase]   = (double)(float)(
        prior_min[phase] * exp(log(prior_max[phase]/prior_min[phase])
                               / 11.0 * v35))   // 引擎+7680+8*phase
    length_penalty_weights[phase] = (double)(float)(
        len_min[phase] * exp(log(len_max[phase]/len_min[phase])
                             / 11.0 * v35))     // 引擎+7704+8*phase
    do_puncture_corners[phase] = 0          // 引擎+7728+4*phase
    is_enabled[phase]          = 1          // 引擎+7740+4*phase
// 迴圈後 det-c 覆寫（見 §3）
```

- 運算順序是 `log(max/min) / 11.0 * (smooth-1)` 再 `exp` 再乘 min，
  數學上等價 `min·(max/min)^((smooth-1)/11)`；實作應照此順序以
  貼近原版浮點結果，不要改寫成 `pow(max/min, (s-1)/11.0)` 後宣稱
  逐 bit 相同（libm exp/log 差異本就存在，見下）。
- `sub_36C9C3950` = `log`、`sub_36C9C3590` = `exp`【確定】：
  前者 errno 34/33、`-inf/NaN` 分支與 fyl2x 輔助函式；後者
  `1.4426950408889634`（log2e）、F2XM1/FSCALE、溢位門檻
  709.78…，皆靜態 libm 本體，非包裝推定（audit3 #121 由此坐實）。
- **float 取整兩邊都有**【確定】：prior 偽 C `float v41 = v38*v36`
  後存 double，機器碼 `cvtsd2ss/cvtss2sd` 在 `0x36c9b7634`（prior）
  與 `0x36c9b766c`（length），aa 分支 prior 在 `0x36c9b78f3`、
  length 共用同一尾段。故引擎欄位型別仍是 double，值是 float
  精度。任務描述「length 取 float」不完整，prior 同樣。
- 引擎偏移命名【確定】：ContourSmoother 子物件 = CoreEngine+7648，
  `measurement_types`=+8、`prior_types`=+20、`prior_strengths`=+32、
  `length_penalty_weights`=+56、`do_puncture_corners`=+80、
  `is_enabled`=+92（blackbox-evidence 註冊偏移反推一致）。
  對我方欄位即 `ep.measurementTypes/priorTypes/priorStrengths/
  lengthPenalties/punctureAfter/phaseEnabled`。
- **無 clamp**【確定】：DLL 對 smooth 不做範圍檢查，s<1 或 s>12
  直接外推（指數續增/續減）。1-12 範圍只由 GUI 滑桿保證（§4）；
  我方 API 層若 clamp 是產品防護、屬明示偏離。
- s=6 不是中性點、不還原任何 preset：advanced 底 preset
  EP_LOGO_MED_AA 的 prior={1,1,1}、length={5,0.5,0.5}，而 s=6
  插值結果見下表，兩者不同。audit3-partB B013「中性映射須使
  6→不改變 preset」是錯誤前提，勿照做。

插值值（照原式 + float 取整計算，s=1/6/12）：

| 表 | s=1 | s=6 | s=12 |
|---|---|---|---|
| prior 非 aa | 0.05, 0.01, 0.45 | 0.76159579, 0.31656885, 2.5247622 | 20, 20, 20 |
| prior aa | 0.05, 0.01, 0.45 | 0.55576694, 0.23101297, 1.84242 | 10, 10, 10 |
| length 非 aa | 0.5, 0.5, 0.5 | 3.6644678 ×3 | 40, 40, 40 |
| length aa | 0.25, 0.05, 0.005 | 1.3370545, 0.19514044, 0.055576697 | 10, 1, 1 |

每步倍率（phase 序）：prior 非 aa ×1.724/×1.996/×1.412、
prior aa ×1.619/×1.874/×1.326、length 非 aa ×1.489（全 phase）、
length aa ×1.398/×1.313/×1.619。即 phase 間比例隨 s 改變，
單一全域倍率（我方現行）不可能等價。

## 3. 何時覆寫 preset、basic 是否受影響【確定】

populateSettings(stage) 呼叫點：findPalettes/classify stage=1、
segmentImage stage=2、contourSmoothImage stage=3、
bezierFitImage stage=4（偽 C 93220/89564、91977、91139、91397）。

- **stage=1**：載 EP_CLASSIFY；advanced 時 aa-pal（+16）→引擎+900、
  sens switch；basic 時 +900=(type==1)。不讀 smooth。
- **basic（advanced=0，stage≠1）**：載
  `ep_files[(type==1?3:type==2?6:0)+detail]` 後直接跳 palette
  尾段。smooth/det-c/curve/aa-cont/cmplx/min/aa-seg/clust/aa-pal
  全不讀（audit3 #119）。**basic 平滑完全由 type/detail preset
  決定，改 smooth 欄位不改結果、不失效 contour token**
  （tokenForContourSmoothing basic 無尾段，偽 C 91031 的
  advanced 條件；advanced 尾段依序印 smooth/det-c/aa-cont）。
- **advanced（stage≠1）**：一律先載 **EP_LOGO_MED_AA** 為底
  （不看 type/detail，偽 C 89293 起），再依 stage 覆寫：
  stage=2 只覆寫 seg 域（cmplx/min/aa-seg/clust），不碰平滑；
  stage=3 與 stage=4（及任何非 1/2 值）都跑 §2 迴圈 + det-c +
  curve stat thresh + aa-cont→引擎+900。亦即 contour 與 bezier
  兩階段各自重載底 preset 並重算平滑，冪等；改 smooth 只失效
  contour+bezier token，不失效 palette/seg/push（audit3 #92）。
- 同迴圈連帶覆寫（實作平滑時不可假裝不存在）：
  `measurement_types` 全 phase = aa-cont?1:0、`prior_types`=3、
  `do_puncture_corners`=0、`is_enabled`=1；其後 det-c：
  `det-c!=0 → do_puncture_corners[1]=1`（引擎+7732）；
  `det-c==0 → is_enabled[1]=0`（引擎+7744=7740+4）。
  **更正 audit3-partA #112**：+7744 是 phase1 的 is_enabled，
  不是 phase2。sharp 開 = 三 phase 全跑且 phase1 後 puncture；
  sharp 關 = 只跑 phase0/2、無 puncture。
- aa-cont 同時寫引擎+900（Shared::is_anti_aliased，偽 C 89405），
  與 aa-pal（stage1）、aa-seg（stage2 switch）是三個獨立欄位
  寫同一引擎旗標，依階段先後覆寫。我方 `ep.antiAliased` 一欄
  合三者，選表時必須用 aa-cont 的值、不能用 preset 的
  antiAliased 或圖片類型代替。

## 4. 原版 GUI 滑桿【確定格位；slot 本體推定】

- SliderWidget 建構子 `0x1400216d0`：QSlider 水平、
  `setMinimum(min)/setMaximum(max)/setValue((min+max)/2)`、
  pageStep=(max-min)/6、tickInterval=1、TicksBelow；三個呼叫端
  （Complexity `0x140071aad`、Smoothness `0x14007341c`、
  Nodes `0x140073a16`）皆傳 min=1、max=12 ⇒ 初始 6、pageStep 1。
  建構子內無 setInvertedAppearance/setInvertedControls 呼叫；
  QSlider `valueChanged(int)` 直連 SliderWidget 的
  `updateView()`（只把值寫進數值標籤）與 `valueChanged(int)`
  轉發，無 13−值之類變換。
- 標籤格位【確定】：SliderWidget 參數序
  `(parent, title, min, max, leftLabel, rightLabel)`；
  Smoothness 呼叫端 leftLabel="Less Smoothing"、
  rightLabel="More Smoothing"、title="Smoothness"；建構子把
  leftLabel 放 QGridLayout (row2,col0)、數值標籤 (row2,col1)、
  rightLabel (row2,col2)、滑桿 (row1,col0,span 1×3)。
  故左端值 1 = Less、右端值 12 = More，與公式 s↑→prior/length↑
  一致，**不需反轉**。Complexity/Nodes 同參數序：
  Fewer Segments/Nodes 在左、More 在右。
- Smoothness 的 valueChanged 連到
  `1setAdvContourSmoothness(int)`（connect 點 `0x1400734a3` 起）；
  設定鍵 `adv_contour_smoothness` 在 adv_* 鍵序中位於
  adv_cluster_colors 與 adv_detect_sharp_corners 之間，與
  settings 欄序 +32 clust/+36 smooth/+40 det-c 對應。
  slot 本體未定位【推定-強】：exe 全文無 13−值模式、SliderWidget
  無反轉、標籤方向與公式自洽，故 slot 直接寫入
  settings+36 = 滑桿值；但未讀到 slot 寫入指令本身，不列絕對。

## 5. 我方現行 GUI/引擎傳什麼【確定：程式碼】

- `Settings.smooth` 是 `double` 倍率、預設 1.0（engine.h:92，
  註解已明示原版幾何插值未移植）。
- basic：`readSettings()` 先讀隱藏滑桿 `g_slider[2]`
  （0-15、applyPreset 恆設 10）→ `st.smooth = pos/10`
  （main_win32.cpp:209）；該滑桿在 g_advCtrls 內永遠 SW_HIDE，
  實際恆 1.0，但欄位語意仍是 basic 可改、與原版 basic 忽略
  smooth 相反（audit3 #63）。
- advanced：`g_advSmooth` 1-12/初始 6（main_win32.cpp:1758），
  標籤「更多平滑 ←→ 更少平滑」（左右反，見 §4），
  `st.smooth = pow(2, (6-pos)/6)`（:241）：pos1→×1.782、
  pos6→×1.0、pos12→×0.5。存檔/載入/Revert 皆以 pos 1-12
  存取（:2244/:2271/:3105，載入 clamp 1-12、預設 6）。
- 引擎消費者僅兩處：`smoothAllChains`
  `priorStrength = ep.priorStrengths[phase] * st.smooth`
  （engine.cpp:2005；air pressure 係數亦乘此值 :2134），
  `lenPen = ep.lengthPenalties[phase]` 不隨 smooth 變（:2006）；
  `fitChain` 的 `st.smooth <= 0.001` 全直線段分支（:2411，
  原版無此模式，basic 滑桿 pos0 或 CLI --smooth 0 才觸發）。
- aa 欄位合併：adv 群15「使用抗鋸齒引擎」`g_advAAEng` →
  `st.ep.antiAliased`（:243），同時餵 palette/segment 的 AA
  行為；群5 的 `g_advAAEng1`（aa-pal 對應）只被 applyPreset
  同步勾選、readSettings 不讀。applyPreset 把兩顆都同步成
  preset 的 antiAliased（:594-595）。即現行無 aa-cont 獨立欄，
  選表所需的布林目前不存在。
- CLI：`--smooth f` 直接寫 double 倍率（main_cli.cpp:24），
  無 advanced 概念。

## 6. 實作規格（引擎 + GUI 欄位設計）

### 6.1 Settings 欄位（取代 double smooth）

```cpp
struct Settings {
    // ...既有欄位...
    bool advanced = false;        // 原版 settings+52, reset 0
    int  contourSmoothness = 6;   // 原版 settings+36, reset 6, GUI 1..12
    bool useContourAa = true;     // 原版 settings+48, reset 1
    // 刪除 double smooth（fitChain <=0.001 分支一併刪除）
};
```

- 命名對應鍵名 `adv_contour_smoothness` / `adv_use_contour_aa`；
  日後做完整 VmVectorizationSettings 時此三欄即 +52/+36/+48。
- 引擎入口防護：`contourSmoothness` clamp 到 [1,12]（明示偏離：
  原版 DLL 外推、GUI 保證範圍；clamp 只防 API 誤用）。
- CLI：`--smooth N` 改為整數 1-12，設定
  `advanced=true, contourSmoothness=N`；新增
  `--contour-aa 0|1`（預設 1）。舊 `--smooth 0.5` 類倍率用法
  不相容，須在用法字串明示。

### 6.2 引擎套用點

在 contour 階段開始前（我方 `assembleFromLabels` 呼叫
`smoothAllChains` 前；vectorize 與 vectorizeFromLabels 共用此路）
以本地副本套用，不改呼叫端 Settings：

```cpp
// 僅 advanced 時覆寫；basic 原封不動（preset 值）
void applyAdvancedContourSmoothness(EngineParams& ep, int s, bool aa) {
    static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}};
    static const double priorMax[2][3] = {{20,20,20},{10,10,10}};
    static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}};
    static const double lenMax[2][3]   = {{40,40,40},{10,1,1}};
    for (int ph = 0; ph < 3; ++ph) {
        ep.measurementTypes[ph] = aa ? 1 : 0;
        ep.priorTypes[ph] = 3;
        ep.priorStrengths[ph] = (double)(float)(
            priorMin[aa][ph] * std::exp(
                std::log(priorMax[aa][ph] / priorMin[aa][ph])
                / 11.0 * (s - 1)));
        ep.lengthPenalties[ph] = (double)(float)(
            lenMin[aa][ph] * std::exp(
                std::log(lenMax[aa][ph] / lenMin[aa][ph])
                / 11.0 * (s - 1)));
    }
    ep.priorStrength = ep.priorStrengths[1];   // 單值鏡像欄同步
    ep.lengthPenalty = ep.lengthPenalties[1];
}
```

- `smoothAllChains` 改讀 `ep.priorStrengths[phase]` 本值
  （刪 `* st.smooth`）；`lenPen` 讀法不變、值已被覆寫。
- 本規格是「平滑域最小忠實版」：底 preset 仍是我方所選
  type/detail preset，**未**換成原版 advanced 的
  EP_LOGO_MED_AA 底、亦未連帶覆寫
  punctureAfter/phaseEnabled（det-c 域）與 bezier stat
  （curve 域）。此三項屬 populate 全域重構，實作時須在
  engine.h 明示偏離，不得宣稱 advanced 已與原版等價。
  measurementTypes/priorTypes 因與 aa 選表同迴圈、且
  useContourAa 欄位已引入，一併照原版覆寫。
- basic 路徑：`advanced=false` 時完全不呼叫上函式，
  prior/length/measurement 皆 preset 值；basic 滑桿值不得
  進 Settings。

### 6.3 GUI

- 標籤改「更少平滑 ←→ 更多平滑」（Less 左/More 右）；
  `g_advSmooth` 維持 1-12/初始 6，
  `readSettings()` advanced 分支改：
  `st.advanced = true; st.contourSmoothness = pos;`
  （刪 pow2 倍率）；basic 分支 `st.advanced = false` 且不讀
  `g_slider[2]`（該隱藏滑桿建議整組刪除，audit3 B029）。
- 群15 `g_advAAEng` 改寫 `st.useContourAa`，不再寫
  `ep.antiAliased`；群5 `g_advAAEng1` 應寫 aa-pal 對應的
  `ep.antiAliased`（現行未讀，屬相鄰缺口，一併接上才不會
  因拆欄使 palette AA 失去控制）。applyPreset 同步兩顆
  勾選的現行行為保留（進 adv 時以 preset 為初值）。
- 存檔格式：`smooth` 鍵續存 pos 1-12，但語意已翻轉
  （舊 pos1=標籤 More/強倍率，新 pos1=Less/弱平滑）。
  載入舊存檔若要保留使用者當初的左右意圖，應一次性轉換
  `pos = 13 - oldPos`；是否轉換屬產品決策【查不到原版對應】，
  不轉換則舊存檔平滑方向反轉，須明示。
- Complexity/Nodes 標籤同為左右反（Fewer 左/More 右），
  其公式（lambda/thresh 的 pow2 映射）是圍繞反標籤設計的；
  本輪不改，但改平滑標籤時應同批更正三支標籤並重新檢視
  另兩支公式方向，避免只翻一支造成不一致。

### 6.4 驗證清單（實作輪）

1. 單元：s=1/6/12 × aa/非 aa 六組 prior/length 與 §2 表
   逐值相等（float 精度）；s=6 不等於 preset 值。
2. basic：任意 contourSmoothness/useContourAa 值下，
   prior/length 與 presetParams(type,detail) 逐值相等。
3. advanced：length 隨 s 改變（舊版不變）；phase 比例隨 s
   改變（舊版恆定）。
4. GUI 截圖：Less 左/More 右、初始 6、pos1 結果最貼合
   （弱平滑）、pos12 最平滑；basic 流程無平滑滑桿作用。
5. 官方 Samples 節點數變化須重新量測並記錄（advanced 路徑
   才受影響；basic/自動模式應不變，作回歸基準）。

## 7. 確定 / 推定 / 查不到

**確定**：八組表值與 RVA；公式與運算順序；exp/log 本體；
prior 與 length 皆 float 取整後存 double；smooth=+36 int、
aa 選表=+48 aa-cont、advanced 閘門=+52；reset 6/1/0；
stage 3/4 覆寫、stage 1/2 不碰、basic 全忽略且 token 無尾段；
advanced 底為 EP_LOGO_MED_AA；連帶覆寫
measurement/prior type/puncture/is_enabled 與 det-c 兩分支
（+7744=phase1 is_enabled，更正 audit3 #112）；DLL 無 clamp；
原版滑桿 1-12/初始 6/Less 左 More 右/SliderWidget 無反轉；
我方現行倍率公式、標籤、消費者與 aa 欄位合併現況。

**推定**：`setAdvContourSmoothness` slot 直接寫入
settings+36（slot 本體未定位，證據鏈見 §4，強推定）；
+36/+48 與鍵名 `adv_contour_smoothness`/`adv_use_contour_aa`
的對應（鍵序+欄序+slot 名三方一致）；
EP_LOGO_MED_AA = 我方 `presetParams(1,1)`（audit4 EP
image_type_code 實讀：logo_aa 中檔=4）；
prior/length 增大即平滑增強（標籤方向+公式單調性，
能量面語意未在本輪重驗）。

**查不到**：slot 本體寫入指令；原版 GUI 載入已存設定時
滑桿 setValue 的同步路徑；smooth 超出 1-12 時原版 GUI
（非 DLL）的任何防護；我方舊存檔 pos 語意翻轉的遷移
決策（產品決策，無原版對應）。
