# 第五輪證據深挖：PROGRESS 表

日期：2027-01-01。範圍：只查證據、未改 `src/`。對象：`engine_project.dll`
（只解析 PE／讀 `.data`／`.rdata`，未執行）＋偽 C `engine_project.dll.c`
（行號皆指此檔）vs 現行 `src/engine.cpp` 的 `report()` 呼叫。
先讀 `analysis/audit4-dll-functions.md` PROGRESS 段：其結論（30 符號、
21 MOD 表 173 筆、task1×0.5、task8 scale/offset）本輪逐筆複核全部成立，
並補齊表值、呼叫點、公式分支與越界行為。

## 比對計數（合計 415 項，≥300）

| 子域 | 項數 | 方式 |
|---|---:|---|
| MOD 表條目 | 173 | 21 表逐筆讀 16B `{float f0,float f1,int t0,int t1}`，float 以 9 位有效數字寫出並驗證 round-trip 回原 binary32 |
| 呼叫點 | 85 | 偽 C grep `triggerProgress`／`triggerFinegrainedProgress`，扣除宣告 2＋定義 3（含 2 處內部轉呼叫） |
| PROGRESS_* 符號 | 30 | PE 匯出表解析（1075 符號中 plain 資料符號） |
| 基表槽位 | 82 | 9 基表語意槽位（max module+1）逐槽讀指標，21 非空、61 空 |
| scale/offset | 10 | `.rdata` 兩組 double[5] 實讀 |
| initializeTask 站點 | 7 | DLL 內 6 處字面 task＋VmController 通用包裝 1 處 |
| 公式分支 | 28 | computeProgress／triggerProgress／progressCallback 逐分支枚舉（下文 B1–B28） |

合計 173+85+30+82+10+7+28＝415（基表槽位與符號有重疊；即使扣除
82 槽位仍有 333 項）。

## 1. 30 符號與 module id 對應【確定】

匯出表實讀：9 基表（指標陣列，索引＝module id，空槽＝該 module 在此
組態無表）＋21 MOD 表（`_MOD<n>` 後綴 n＝module id，與基表非空槽
索引逐一吻合，21/21）。基表 RVA／語意槽數／非空槽：

| 基表 | RVA | 槽數 | 非空 module |
|---|---|---:|---|
| PROGRESS_EXP | 0x90660 | 12 | 11 |
| PROGRESS_BZF | 0x906c0 | 11 | 10 |
| PROGRESS_CSM_AA0 / AA1 | 0x90720 / 0x90780 | 9 / 9 | 8 |
| PROGRESS_SEG_AA0_FIXP0 | 0x907e0 | 7 | 2,3,6 |
| PROGRESS_SEG_AA1_FIXP1 | 0x90820 | 7 | 2,3,4,6 |
| PROGRESS_SEG_AA1_FIXP0 | 0x90860 | 7 | 2,3,4,6 |
| PROGRESS_SEG_AA0_FIXP1 | 0x908a0 | 7 | 2,6 |
| PROGRESS_CFY | 0x908e0 | 13 | 2,3,6,12 |

槽數為 max module+1【推定，強】：符號間距＝槽數×8 向上對齊 32B
（EXP 96、BZF 88→96、CSM 72→96、SEG 56→64、CFY 104→128），
對齊區全零。MOD 表同理：173 筆有效條目外有 5 個全零 16B 對齊槽
（EXP_MOD11、SEG_AA0_FIXP0_MOD3、SEG_AA1_FIXP1_MOD4、
SEG_AA1_FIXP0_MOD4、SEG_AA0_FIXP1_MOD2 各 1），非哨兵、不移植。
audit4 的「173 筆」由此坐實：間距槽 178−5 對齊＝173。

module id 語意（由呼叫點函式歸屬坐實）：

| module | 語意 | module | 語意 |
|---:|---|---:|---|
| 0 | 通用開始（phase −1）／結束（−2），DLL 內無呼叫點 | 7 | 無呼叫點、無表【查不到】 |
| 1 | PaletteFinder（k-means／findPalettes） | 8 | ContourSmoother |
| 2 | Segmenter 主體（AA0_FIXP1 的 assignK 步驟 0–4） | 9 | 無呼叫點、無表【查不到】 |
| 3 | PixelSegmenter（pre/over/cluster） | 10 | BezierFitter |
| 4 | SubPixelSegmenter（phase −2..46） | 11 | Exporter |
| 5 | SuperPixelSegmenter（死路徑，audit4 已證無呼叫者） | 12 | ParameterClassifier |
| 6 | Segmenter 後段（enforceMinNumPixels→finalize） | | |

表值統計【確定】：173 筆 t0 全為 0；85 筆 f0==f1 且 t1==0（常數）、
88 筆 t1>0（插值）；f1≥f0 全數成立；除 phase −2（結束值，近 1 或該
段終值）→−1（開始值）的回落外，f0 隨 phase 單調不減。t1 分佈：
0×85、1×5、2×20、3×19、4×4、10×4、35/40/45/47 各 1、48×9、
49×15、50×6、500×2。f 值為原版管線實測時間分數（開始值非 0、
結束值非 1，如 EXP 0.056559→0.96322），非整數百分比。

## 2. 可直接移植的資料表【確定】

phase＝index−2（phase −2＝結束、−1＝開始、0 起為工作 phase）。
float 字面值經 round-trip 驗證與 DLL binary32 逐位元相同。

```cpp
struct ProgressEntry { float f0, f1; int t0, t1; };  // phase = index-2
// PROGRESS_EXP_MOD11  RVA 0x90960  3 entries, phase -2..0
static const ProgressEntry kProgressExpMOD11[] = {
    {0.96322f,0.96322f,0,0}/*ph-2*/, {0.0565590002f,0.0565590002f,0,0}/*ph-1*/,
    {0.0565590002f,0.96322f,0,50}/*ph0*/,
};
// PROGRESS_BZF_MOD10  RVA 0x909a0  6 entries, phase -2..3
static const ProgressEntry kProgressBzfMOD10[] = {
    {0.994268f,0.994268f,0,0}/*ph-2*/, {0.00461400021f,0.00461400021f,0,0}/*ph-1*/,
    {0.00564800017f,0.00564800017f,0,0}/*ph0*/, {0.00572500005f,0.938337982f,0,50}/*ph1*/,
    {0.971611977f,0.971611977f,0,0}/*ph2*/, {0.990265012f,0.990265012f,0,0}/*ph3*/,
};
// PROGRESS_CSM_AA0_MOD8  RVA 0x90a00  6 entries, phase -2..3
static const ProgressEntry kProgressCsmAA0MOD8[] = {
    {0.99999702f,0.99999702f,0,0}/*ph-2*/, {0.0355160013f,0.0355160013f,0,0}/*ph-1*/,
    {0.035645999f,0.0356969982f,0,1}/*ph0*/, {0.0357029997f,0.0357029997f,0,0}/*ph1*/,
    {0.0389639996f,0.999991f,0,500}/*ph2*/, {0.999994993f,0.999994993f,0,0}/*ph3*/,
};
// PROGRESS_CSM_AA1_MOD8  RVA 0x90a60  6 entries, phase -2..3
static const ProgressEntry kProgressCsmAA1MOD8[] = {
    {0.999998987f,0.999998987f,0,0}/*ph-2*/, {0.00375299994f,0.00375299994f,0,0}/*ph-1*/,
    {0.00417299988f,0.0264020003f,0,1}/*ph0*/, {0.0274989996f,0.0274989996f,0,0}/*ph1*/,
    {0.0320970006f,0.99673003f,0,500}/*ph2*/, {0.996731997f,0.996731997f,0,0}/*ph3*/,
};
// PROGRESS_SEG_AA0_FIXP0_MOD6  RVA 0x90ac0  2 entries, phase -2..-1
static const ProgressEntry kProgressSegAA0FIXP0MOD6[] = {
    {0.99998498f,0.99998498f,0,0}/*ph-2*/, {0.990143001f,0.990143001f,0,0}/*ph-1*/,
};
// PROGRESS_SEG_AA0_FIXP0_MOD3  RVA 0x90ae0  7 entries, phase -2..4
static const ProgressEntry kProgressSegAA0FIXP0MOD3[] = {
    {0.984340012f,0.984340012f,0,0}/*ph-2*/, {0.0591019988f,0.0591019988f,0,0}/*ph-1*/,
    {0.0594349988f,0.0714680031f,0,49}/*ph0*/, {0.104645997f,0.931273997f,0,49}/*ph1*/,
    {0.967715025f,0.967715025f,0,0}/*ph2*/, {0.984247029f,0.984247029f,0,0}/*ph3*/,
    {0.984275997f,0.984340012f,0,50}/*ph4*/,
};
// PROGRESS_SEG_AA0_FIXP0_MOD2  RVA 0x90b60  2 entries, phase -2..-1
static const ProgressEntry kProgressSegAA0FIXP0MOD2[] = {
    {0.0591019988f,0.0591019988f,0,0}/*ph-2*/, {0.0591019988f,0.0591019988f,0,0}/*ph-1*/,
};
// PROGRESS_SEG_AA1_FIXP1_MOD6  RVA 0x90b80  2 entries, phase -2..-1
static const ProgressEntry kProgressSegAA1FIXP1MOD6[] = {
    {0.999994993f,0.999994993f,0,0}/*ph-2*/, {0.999975979f,0.999975979f,0,0}/*ph-1*/,
};
// PROGRESS_SEG_AA1_FIXP1_MOD4  RVA 0x90ba0  49 entries, phase -2..46
static const ProgressEntry kProgressSegAA1FIXP1MOD4[] = {
    {0.999961972f,0.999961972f,0,0}/*ph-2*/, {0.265545994f,0.265545994f,0,0}/*ph-1*/,
    {0.268018991f,0.273633987f,0,3}/*ph0*/, {0.273642987f,0.391427994f,0,48}/*ph1*/,
    {0.392924994f,0.404960006f,0,2}/*ph2*/, {0.404973f,0.428252012f,0,35}/*ph3*/,
    {0.429062992f,0.450361013f,0,3}/*ph4*/, {0.450372994f,0.548615992f,0,48}/*ph5*/,
    {0.550539017f,0.561532021f,0,2}/*ph6*/, {0.561558008f,0.585884988f,0,45}/*ph7*/,
    {0.586389005f,0.63527602f,0,1}/*ph8*/, {0.63527602f,0.63527602f,0,0}/*ph9*/,
    {0.63527602f,0.63527602f,0,0}/*ph10*/, {0.63527602f,0.63527602f,0,0}/*ph11*/,
    {0.63527602f,0.63527602f,0,0}/*ph12*/, {0.63527602f,0.63527602f,0,0}/*ph13*/,
    {0.63527602f,0.63527602f,0,0}/*ph14*/, {0.63527602f,0.63527602f,0,0}/*ph15*/,
    {0.656551003f,0.656692028f,0,50}/*ph16*/, {0.658389986f,0.658389986f,0,0}/*ph17*/,
    {0.658397019f,0.666167974f,0,3}/*ph18*/, {0.666177988f,0.709106028f,0,48}/*ph19*/,
    {0.710666001f,0.715026021f,0,2}/*ph20*/, {0.715044022f,0.715044022f,0,0}/*ph21*/,
    {0.715158999f,0.728366017f,0,3}/*ph22*/, {0.728380978f,0.767934978f,0,48}/*ph23*/,
    {0.770335972f,0.774713993f,0,2}/*ph24*/, {0.77472502f,0.77472502f,0,0}/*ph25*/,
    {0.77472502f,0.77472502f,0,0}/*ph26*/, {0.780664027f,0.792524993f,0,3}/*ph27*/,
    {0.79253602f,0.824267983f,0,48}/*ph28*/, {0.825524986f,0.829959989f,0,2}/*ph29*/,
    {0.829972982f,0.87390101f,0,4}/*ph30*/, {0.873914003f,0.873920023f,0,1}/*ph31*/,
    {0.873924971f,0.875904977f,0,3}/*ph32*/, {0.875905991f,0.908656001f,0,10}/*ph33*/,
    {0.914708018f,0.91771698f,0,2}/*ph34*/, {0.917717993f,0.920080006f,0,4}/*ph35*/,
    {0.92987901f,0.930545986f,0,3}/*ph36*/, {0.930546999f,0.936482012f,0,10}/*ph37*/,
    {0.936771989f,0.937828004f,0,2}/*ph38*/, {0.937828004f,0.939508975f,0,3}/*ph39*/,
    {0.939508975f,0.953145981f,0,10}/*ph40*/, {0.95529902f,0.957901001f,0,2}/*ph41*/,
    {0.957901001f,0.958271027f,0,2}/*ph42*/, {0.962427974f,0.96322298f,0,3}/*ph43*/,
    {0.96322298f,0.969133973f,0,10}/*ph44*/, {0.969421029f,0.970448971f,0,2}/*ph45*/,
    {0.971322f,0.972931981f,0,48}/*ph46*/,
};
// PROGRESS_SEG_AA1_FIXP1_MOD3  RVA 0x90ec0  6 entries, phase -2..3
static const ProgressEntry kProgressSegAA1FIXP1MOD3[] = {
    {0.265513003f,0.265513003f,0,0}/*ph-2*/, {0.00815900043f,0.00815900043f,0,0}/*ph-1*/,
    {0.00849900022f,0.0189670008f,0,47}/*ph0*/, {0.0466919988f,0.249628007f,0,49}/*ph1*/,
    {0.259645998f,0.259645998f,0,0}/*ph2*/, {0.265513003f,0.265513003f,0,0}/*ph3*/,
};
// PROGRESS_SEG_AA1_FIXP1_MOD2  RVA 0x90f20  2 entries, phase -2..-1
static const ProgressEntry kProgressSegAA1FIXP1MOD2[] = {
    {0.00815900043f,0.00815900043f,0,0}/*ph-2*/, {0.00815900043f,0.00815900043f,0,0}/*ph-1*/,
};
// PROGRESS_SEG_AA1_FIXP0_MOD6  RVA 0x90f40  2 entries, phase -2..-1
static const ProgressEntry kProgressSegAA1FIXP0MOD6[] = {
    {0.999996006f,0.999996006f,0,0}/*ph-2*/, {0.999975026f,0.999975026f,0,0}/*ph-1*/,
};
// PROGRESS_SEG_AA1_FIXP0_MOD4  RVA 0x90f60  49 entries, phase -2..46
static const ProgressEntry kProgressSegAA1FIXP0MOD4[] = {
    {0.999961019f,0.999961019f,0,0}/*ph-2*/, {0.211301997f,0.211301997f,0,0}/*ph-1*/,
    {0.211796001f,0.214296997f,0,3}/*ph0*/, {0.214306995f,0.290937006f,0,49}/*ph1*/,
    {0.292380005f,0.298967004f,0,2}/*ph2*/, {0.298978001f,0.304531008f,0,48}/*ph3*/,
    {0.30489701f,0.325011998f,0,3}/*ph4*/, {0.325024992f,0.408284009f,0,49}/*ph5*/,
    {0.40863499f,0.415028989f,0,2}/*ph6*/, {0.415042013f,0.422807008f,0,48}/*ph7*/,
    {0.423045009f,0.436152995f,0,3}/*ph8*/, {0.436152995f,0.436152995f,0,0}/*ph9*/,
    {0.436152995f,0.436152995f,0,0}/*ph10*/, {0.436152995f,0.436152995f,0,0}/*ph11*/,
    {0.436152995f,0.436152995f,0,0}/*ph12*/, {0.436152995f,0.436152995f,0,0}/*ph13*/,
    {0.436152995f,0.436152995f,0,0}/*ph14*/, {0.436152995f,0.436152995f,0,0}/*ph15*/,
    {0.465030015f,0.465121001f,0,50}/*ph16*/, {0.466325015f,0.466325015f,0,0}/*ph17*/,
    {0.466333002f,0.471056998f,0,3}/*ph18*/, {0.471065015f,0.528707981f,0,49}/*ph19*/,
    {0.531181991f,0.535338998f,0,2}/*ph20*/, {0.535350025f,0.535350025f,0,0}/*ph21*/,
    {0.535416007f,0.551774025f,0,3}/*ph22*/, {0.551786005f,0.626645982f,0,49}/*ph23*/,
    {0.628898025f,0.632889986f,0,2}/*ph24*/, {0.632901013f,0.632901013f,0,0}/*ph25*/,
    {0.632925987f,0.639271021f,0,50}/*ph26*/, {0.642659009f,0.657620013f,0,3}/*ph27*/,
    {0.657631993f,0.717049003f,0,49}/*ph28*/, {0.719301999f,0.723316014f,0,2}/*ph29*/,
    {0.723326981f,0.754954994f,0,4}/*ph30*/, {0.754975975f,0.754983008f,0,1}/*ph31*/,
    {0.754989982f,0.762543976f,0,3}/*ph32*/, {0.762548029f,0.813685f,0,49}/*ph33*/,
    {0.813853979f,0.820556998f,0,2}/*ph34*/, {0.820563018f,0.822300017f,0,4}/*ph35*/,
    {0.838930011f,0.839658976f,0,3}/*ph36*/, {0.839659989f,0.856940985f,0,49}/*ph37*/,
    {0.857070029f,0.859170973f,0,2}/*ph38*/, {0.859176993f,0.864171028f,0,3}/*ph39*/,
    {0.864175022f,0.928435981f,0,49}/*ph40*/, {0.928606987f,0.935006022f,0,2}/*ph41*/,
    {0.935010016f,0.935455024f,0,2}/*ph42*/, {0.948382974f,0.949093997f,0,3}/*ph43*/,
    {0.949096024f,0.972818971f,0,49}/*ph44*/, {0.972927988f,0.974940002f,0,2}/*ph45*/,
    {0.97557801f,0.978317022f,0,49}/*ph46*/,
};
// PROGRESS_SEG_AA1_FIXP0_MOD3  RVA 0x91280  6 entries, phase -2..3
static const ProgressEntry kProgressSegAA1FIXP0MOD3[] = {
    {0.211287007f,0.211287007f,0,0}/*ph-2*/, {0.0284889992f,0.0284889992f,0,0}/*ph-1*/,
    {0.0286299996f,0.0336520001f,0,48}/*ph0*/, {0.0506919995f,0.202252999f,0,49}/*ph1*/,
    {0.208348006f,0.208348006f,0,0}/*ph2*/, {0.211287007f,0.211287007f,0,0}/*ph3*/,
};
// PROGRESS_SEG_AA1_FIXP0_MOD2  RVA 0x912e0  2 entries, phase -2..-1
static const ProgressEntry kProgressSegAA1FIXP0MOD2[] = {
    {0.0284889992f,0.0284889992f,0,0}/*ph-2*/, {0.0284889992f,0.0284889992f,0,0}/*ph-1*/,
};
// PROGRESS_SEG_AA0_FIXP1_MOD6  RVA 0x91300  2 entries, phase -2..-1
static const ProgressEntry kProgressSegAA0FIXP1MOD6[] = {
    {0.999688983f,0.999688983f,0,0}/*ph-2*/, {0.822445989f,0.822445989f,0,0}/*ph-1*/,
};
// PROGRESS_SEG_AA0_FIXP1_MOD2  RVA 0x91320  7 entries, phase -2..4
static const ProgressEntry kProgressSegAA0FIXP1MOD2[] = {
    {0.687255025f,0.687255025f,0,0}/*ph-2*/, {0.185839996f,0.185839996f,0,0}/*ph-1*/,
    {0.359279007f,0.359279007f,0,0}/*ph0*/, {0.470147014f,0.470147014f,0,0}/*ph1*/,
    {0.625665009f,0.625665009f,0,0}/*ph2*/, {0.686924994f,0.686924994f,0,0}/*ph3*/,
    {0.687255025f,0.687255025f,0,0}/*ph4*/,
};
// PROGRESS_CFY_MOD12  RVA 0x913a0  4 entries, phase -2..1
static const ProgressEntry kProgressCfyMOD12[] = {
    {0.999924004f,0.999924004f,0,0}/*ph-2*/, {0.655209005f,0.655209005f,0,0}/*ph-1*/,
    {0.853510022f,0.853510022f,0,0}/*ph0*/, {0.878838003f,0.878838003f,0,0}/*ph1*/,
};
// PROGRESS_CFY_MOD6  RVA 0x913e0  2 entries, phase -2..-1
static const ProgressEntry kProgressCfyMOD6[] = {
    {0.65515101f,0.65515101f,0,0}/*ph-2*/, {0.655076027f,0.655076027f,0,0}/*ph-1*/,
};
// PROGRESS_CFY_MOD3  RVA 0x91400  6 entries, phase -2..3
static const ProgressEntry kProgressCfyMOD3[] = {
    {0.651233971f,0.651233971f,0,0}/*ph-2*/, {0.0210129991f,0.0210129991f,0,0}/*ph-1*/,
    {0.0227349997f,0.0700969994f,0,49}/*ph0*/, {0.252178997f,0.577063978f,0,40}/*ph1*/,
    {0.622267008f,0.622267008f,0,0}/*ph2*/, {0.651233971f,0.651233971f,0,0}/*ph3*/,
};
// PROGRESS_CFY_MOD2  RVA 0x91460  2 entries, phase -2..-1
static const ProgressEntry kProgressCfyMOD2[] = {
    {0.0210129991f,0.0210129991f,0,0}/*ph-2*/, {0.0210129991f,0.0210129991f,0,0}/*ph-1*/,
};
// PROGRESS_EXP  RVA 0x90660  index=module id
static const ProgressEntry* const kProgressExp[] = { nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, kProgressExpMOD11 };
// PROGRESS_BZF  RVA 0x906c0  index=module id
static const ProgressEntry* const kProgressBzf[] = { nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, kProgressBzfMOD10 };
// PROGRESS_CSM_AA0  RVA 0x90720  index=module id
static const ProgressEntry* const kProgressCsmAA0[] = { nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, kProgressCsmAA0MOD8 };
// PROGRESS_CSM_AA1  RVA 0x90780  index=module id
static const ProgressEntry* const kProgressCsmAA1[] = { nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, nullptr, kProgressCsmAA1MOD8 };
// PROGRESS_SEG_AA0_FIXP0  RVA 0x907e0  index=module id
static const ProgressEntry* const kProgressSegAA0FIXP0[] = { nullptr, nullptr, kProgressSegAA0FIXP0MOD2, kProgressSegAA0FIXP0MOD3, nullptr, nullptr, kProgressSegAA0FIXP0MOD6 };
// PROGRESS_SEG_AA1_FIXP1  RVA 0x90820  index=module id
static const ProgressEntry* const kProgressSegAA1FIXP1[] = { nullptr, nullptr, kProgressSegAA1FIXP1MOD2, kProgressSegAA1FIXP1MOD3, kProgressSegAA1FIXP1MOD4, nullptr, kProgressSegAA1FIXP1MOD6 };
// PROGRESS_SEG_AA1_FIXP0  RVA 0x90860  index=module id
static const ProgressEntry* const kProgressSegAA1FIXP0[] = { nullptr, nullptr, kProgressSegAA1FIXP0MOD2, kProgressSegAA1FIXP0MOD3, kProgressSegAA1FIXP0MOD4, nullptr, kProgressSegAA1FIXP0MOD6 };
// PROGRESS_SEG_AA0_FIXP1  RVA 0x908a0  index=module id
static const ProgressEntry* const kProgressSegAA0FIXP1[] = { nullptr, nullptr, kProgressSegAA0FIXP1MOD2, nullptr, nullptr, nullptr, kProgressSegAA0FIXP1MOD6 };
// PROGRESS_CFY  RVA 0x908e0  index=module id
static const ProgressEntry* const kProgressCfy[] = { nullptr, nullptr, kProgressCfyMOD2, kProgressCfyMOD3, nullptr, nullptr, kProgressCfyMOD6, nullptr, nullptr, nullptr, nullptr, nullptr, kProgressCfyMOD12 };
```

## 3. computeProgress 公式（dll.c:33532–33793）【確定】

參數重命名：`triggerProgress(phase p, module m, stat s)`；
`computeProgress(m, p, s)`。全域：`current_task`、`num_export_iterations`、
匯出計數器（.bss 0xb6270）；engine 欄位：`+896` byte＝fixed-palette
旗標（populateSettings 89232/89413：palette_mode≤1 時為 1，含
two-colors 0 與 fixed 1；>1 flexible 為 0）【確定】、`+900` dword＝
`Shared::is_anti_aliased`（註冊 32651）【確定】、`+9992/+9996`＝
palette k 範圍 lo/hi（initializeTask 設 {2,12}；findPalettes 包裝
93237 設 {a5, max(a5,a6)}；resetVmController 92894 設 {−1,−1}）【確定】。
AA/FIXP 表名與旗標對應：AA1＝+900≠0、FIXP1＝+896≠0。

分支枚舉（B1–B28）：

- B1 task1 且 m==1，或 task2/4 任意 m → palette 公式（LABEL_9）：
  `frac=min(1, 2s/50)`；`num=frac+(p>lo ? p−lo : 0)`；
  `result=num/(hi−lo+1)`（原版以倒數乘法實作）。
- B2 B1 且 m≠0 且 task1 → `result=result*0.5+0.5`（palette 為
  classify 後半段）。
- B3 B1 且 m≠0 且 task2/4 → result 原樣（module 值除 0 外被忽略）。
- B4 B1 且 m==0（僅 task2/4 可達）且 p∈{−2,−1} → p==−1?0:1；
  p 其他值 → 公式 result。
- B5 task1 且 m≠1 → CFY 表（不論 aa/fixp），無 m==0 守衛。
- B6 task3 → SEG_AA{aa}_FIXP{fixp} 表；B7 task5 → CSM_AA{aa}；
  B8 task6 → BZF；B9 task7 → EXP 且 v8=(m==11)；
  B10 task8 → m==10 ? BZF : CSM_AA{aa}（m≠10 一律 CSM，含 m=11/12）。
- B11 task3/5/6/7 且 m==0 且 p∈{−2,−1} → p==−1?0:1（LABEL_52，
  不查表）；task1/8 無此守衛（m==0 查表得空槽）。
- B12 其他 task（0、9 以上）→ m≠0 回 −1；m==0 且 p=−1 回 0、
  p=−2 回 1、其他 p 回 −1。
- B13 查表：`base[m]` 空槽 → result=−1。m／p 無邊界檢查
  （越界讀鄰表，見第 5 節）。
- B14 插值：`e=base[m][p+2]`；s≤t0 → f0；t0<s<t1 →
  `f0+(s−t0)/(t1−t0)*(f1−f0)`（f1−f0 以 float 計、其餘 double）；
  s≥t1 → f1。因 t0 全 0，s≤0 即 f0。
- B15 v8（僅 task7,m=11）且 num_export_iterations>1：
  p==−1 時計數器歸 0；p>0 時計數器先加 1；
  `result=(result+計數器)/num_export_iterations`。
  DLL 內 initializeTask 7 處全傳 1，此分支在 DLL 內休眠【確定】。
- B16 v8 且 task1 → ×0.5【不可達：v8 僅 task7】；
  B17 v8 且 task8 → ×0.1+0.9【不可達】；B18 v8 其他 → 原樣。
- B19 非 v8 且 task1：m≠0 → result×0.5（CFY 前半段）；m==0 → 原樣
  （空槽 −1 不縮放）。
- B20 非 v8 且 task8：`result=result*scale[v7−3]+offset[v7−3]`，
  v7=5（CSM）→ ×0.6+0.2；v7=6（BZF）→ ×0.1+0.8。
  scale={0.2,1.0,0.6,0.1,0.1}、offset={0,0,0.2,0.8,0.9}
  （.rdata 0x93fc0/0x94000 實讀）【確定】；索引 0/1/4（v7=3/4/7）
  在現行程式不可達【確定】，其組合設計意圖【推定】。
- B21 非 v8 且 task3/5/6/7 → result 原樣（各 task 自成 0..1）。
- B22 triggerProgress 去重：callback 為空、或 (m,p,s) 與上次三元組
  相同 → 完全不做事（連取消都不查）。
- B23 否則更新 last 三元組、computeProgress、呼叫 callback；
  callback 回傳真（取消旗標）→ 擲 CancelTaskException。
- B24 VmController::progressCallback（86470）：
  `pct=(int)(frac*100+0.5)`（截斷）；存 controller+416；
  與上次 pct（+544）不同才通知 GUI；回傳取消 byte（+420）。
  frac=−1 → pct=−49（(int)(−99.5) 截斷向零）【確定】。
- B25 6 參數版 stat＝`(int)(50*num/den+0.5)`（33837）；
  B26 fine 版 stat＝`(int)(500*num/den+0.5)`（33843，僅 contour
  phase2，表 t1=500 與之對應）。
- B27 initializeTask（33505）：last_module=0、last_phase=−1000、
  last_stat=−1000、current_task=task、k 範圍={2,12}、
  num_export_iterations=參數。VmController::initializeTask（87748）
  另歸零 pct、清取消、num_export 固定 1，task 由 exe 傳入。
- B28 finalizeTask（87763）：pct 直接設 100（不經表），取消時回 2。
  故各表結束值 <1 由 finalize 補 100；writeVectorFileW（task7）
  例外：不 finalize、不設 100（audit3 已記）。

task 對應【確定】：1=classifyImage（92062）、3=segmentImage（91976）、
4=findPalettes（93219）、5=contourSmoothImage（91138）、
6=bezierFitImage（91396）、7=writeVectorFileW（88247）。
task2（palette 公式同 task4）與 task8（contour 0.2–0.8＋bezier
0.8–0.9 組合）在 DLL 內無 initializeTask 站點，只能由 exe 經
VmController::initializeTask 傳入；其 GUI 語意【查不到】，由公式
推定 task8 為 contour+bezier 合併段（export 不在內：m=11 在 task8
查 CSM 空槽得 −1×0.6+0.2=−0.4）。

## 4. 呼叫點清單（85 處）【確定】

stat 形式：`0/1/…` 直接值（64 處）；`num/den` 為 6 參數版
（21 處，含 fine 2 處標 †）。行號為偽 C 行號。

| module | 函式 | phase | stat | 行號 |
|---:|---|---|---|---|
| 1 | PaletteFinder::findPalettes | −1；k（2..12，逐 k 後） | 0；50 | 53143；53149 |
| 1 | PaletteFinder::doKMeans | k | iter/10（iter 0..9） | 50121 |
| 2 | Segmenter::execute | −1；0,1,2,3,4（僅 AA0_FIXP1 分支） | 0 | 77564；77795,77807,77819,77821,77823 |
| 3 | PixelSegmenter::preSegmentation | 0 | 列/總列 | 62235 |
| 3 | PixelSegmenter::overSegmentation | 1；2；3 | iter/上限；0；0 | 63019；63049；63077 |
| 3 | PixelSegmenter::clusterColorsAndGeneratePalette | 4；4 | 0；segment/最大索引（每 4） | 63423；63443 |
| 4 | SubPixelSegmentation::rebuildSubPixelSegments | base,base（stat 0,1,2,3）,base+1,base+2（stat 0,1,2） | 直接；segment 比；直接 | 73472,73475,73487,73516,73536,73757,73808,73822 |
| 4 | SubPixelSegmenter::execute | −1；3；7；8；12；17；21；25 | 0；iter 比（分母 *a12）；同；同；同；0；iter 比；0 | 80674；80683,80705；80724,80745；80748,80767；80789,80806；80841；80857,80874；80892 |
| 4 | SubPixelSegmenter::splitAndMergeBeaches | 16 | segment/最大索引（每 4） | 80271 |
| 4 | SubPixelSegmenter::clusterColors | 26 或 46（呼叫端字面值） | 0；segment 比（每 4） | 79475；79501（呼叫 77703=26、77649/77756=46） |
| 4 | SubPixelSegmenter::splitAndMergeFlaggedSegmentsFromBlurryImage | 31（stat 0,1,1）；35（0..4）；42（0,1,2） | 直接 | 81225,81254,81280；81380,81494,81540,81640,81714；81756,81845,81939 |
| 4 | SubPixelSegmenter::updateAllFeatureVectors | 30（stat 0..4） | 直接 | 82706,83219,83444,83639,84004 |
| 4 | SubPixelSegmenter::finalize | −2 | 0 | 78835 |
| 5 | SuperPixelSegmenter::execute（死路徑） | 1,2,3 | 0 | 86267,86269,86284 |
| 6 | Segmenter::execute | −1（enforceMin 前）；−2（finalize 後） | 0 | 77881；77897 |
| 8 | ContourSmoother::execute | −1；1；3；−2 | 0 | 15855；15857；15899；15902 |
| 8 | ContourSmoother::restore | −1 | 0 | 14147 |
| 8 | ContourSmoother::initialize | 0；0 | 0；1 | 14750；14770 |
| 8 | ContourSmoother::executeCurrentPhase／endOfIteration | 2† | 累計 iteration/總 iteration | 15809；12460 |
| 10 | BezierFitter::execute | −1；0；2；3；−2 | 0 | 7954；7956；7966；7968；7970 |
| 10 | BezierFitter::segmentContours | 1 | contour/總數（每 4） | 7779 |
| 11 | Exporter::writeW | 0 | shape/總 shape（每 4） | 35697 |
| 11 | Exporter::execute（DLL 內無呼叫者，eps/svg/pdf 除錯匯出） | −1；1；2；−2 | 0 | 37906；37962；38002；38039 |
| 12 | ParameterClassifier::classifyParameters | −1；0；1；−2 | 0 | 57700；57708；58876；58998 |

rebuild 的 base 呼叫值【確定】：0（initialize 78801/80682、
SuperPixels::initialize 74430）、4/9/13/18/22（SubPixelSegmenter::
execute）、27（updateAllFeatureVectors）、32/39（splitBlurry）、
36/43（splitBlurry 內 initialize 81727/81951）。與直接 phase
（−2,−1,3,7,8,12,16,17,21,25,26,30,31,35,42,46）聯集恰覆蓋
MOD4 表 phase −2..46 全 49 筆，無缺口、無多餘。

phase 覆蓋核對：BZF −2..3、CSM −2..3、CFY_MOD12 −2..1、
SEG_MOD6 −2/−1 全覆蓋；SEG_AA0_FIXP0_MOD3 呼叫 0..4（−2/−1 筆
未被直接呼叫，值與 MOD2/終值銜接）；AA1_MOD3 呼叫 0..3；
AA0_FIXP1_MOD2 呼叫 −1,0..4；其餘 MOD2 僅呼叫 −1。

## 5. 越界與異常行為【確定】

原版查表無邊界檢查，以下為記憶體佈局推得的實際讀值：

- EXP_MOD11 僅 phase −2..0；死路徑 Exporter::execute 的 phase1
  讀對齊零槽 → 0.0（進度歸零）、phase2 讀緊鄰 BZF_MOD10[0]
  → 0.994268。task7 下可達但該函式 DLL 內無呼叫者。
- CFY_MOD3 僅 −2..3；module3 phase4（clusterColorsAndGeneratePalette）
  在 task1 下讀緊鄰 CFY_MOD2[0]=0.021013，再 ×0.5。classify preset
  use_over_seg_diag_extr=0，該分支在 classify 不走【確定】；
  改參數才可達。
- SEG_AA1_*_MOD3 phase4 同理讀 MOD2[0]（0.008159/0.028489），
  但 AA1 分支不呼叫 clusterColorsAndGeneratePalette，不可達。
- module5 在所有基表皆空槽 → −1（task1 時 ×0.5=−0.5）；
  SuperPixel 為死路徑，不可達。
- ratio 分母為 0 時原版 double 除零後轉 int，行為未定義
  【推定 x86 轉換得 INT_MIN】；呼叫點分母多為總數/最大索引，
  單 segment 時 clusterColors/beaches 分母可為 0。
- 進度無單調保證：原版不做 clamp／max，跨 module 與上述越界
  皆可倒退；pct 去重只擋相同值。

## 6. 現行引擎對照與移植方案

現行（engine.cpp）：`vectorize()` report 0/5/30，`assembleFromLabels()`
report 55/70/85/100，兩處 lambda 各自 lastPct 去重（跨函式不共享，
且 assemble 重入時 lastPct 重置）；取消補 report(100)。
與原版差異：百分比自創、無 task/module/phase/stat、無三元組去重、
無 palette 公式、無 AA/FIXP 分表、匯出無進度。

移植方案（建議，未實作）：

1. engine.cpp 內新增 `ProgressTracker`（匿名 namespace）：
   持有 task、aa、fixp、kLo/kHi、last(m,p,s)、lastPct；
   `initializeTask(task)`、`trigger(p,m,s)`、`triggerRatio(p,m,num,den)`、
   `triggerFine(p,m,num,den)`；computeProgress 照 B1–B21 移植，
   資料表用第 2 節初始化清單。pct 換算照 B24；取消改查
   Settings::cancelFlag（等價 B23 擲例外，呼叫點檢查後 break，
   與 audit4 已加的內層檢查銜接）。ProgressFn 簽名不變。
2. 安全偏離（明示）：查表加邊界檢查，m 超出基表或 p 超出表範圍
   回 −1（不複製第 5 節越界讀鄰表）；ratio 分母 ≤0 時 stat=50
   （fine=500）。其餘公式逐字對齊，含 −1 結果與倒退不 clamp。
3. 階段對映：classify→task1（CFY module12/2/3/6＋palette module1
   後半）；palette 候選 k 迴圈→task4 公式（phase=k、stat=iter 比）；
   segment→task3 依 aa/fixp 選 SEG 表（module2 −1、module3
   phase0–4、module4 對應 phase、module6 −1/−2）；
   smooth→task5 CSM module8（phase2 用 fine iteration 比）；
   fit→task6 BZF module10（phase1 用 chain 比）；export→task7
   EXP module11 phase0 shape 比。若 GUI 要 contour+bezier 合併條，
   用 task8（0.2–0.9）而非自創切分；0–0.2 與 0.9–1.0 由前後
   task 補齊屬 GUI 層【推定】。
4. 注意表值是原版管線時間分數：我方管線步驟不完全對應時，
   進度形狀貼近原版但不保證與實際耗時成比例；跳過的 phase
   會造成跳變（原版亦然）。vectorize() 一次性路徑需決定 task
   切換點（原版各階段獨立 initializeTask＋finalize 100），
   不可把不同 task 的表值直接串成單調百分比而不經 task8 權重。
5. 驗證：移植後以固定 (task,m,p,s) 向量對照本表逐筆計算
   （173 筆 × s∈{0,t1/2,t1,50/500}），並記錄官方 Samples
   進度序列檢查單調性與起訖值。

## 未定案

- task2/task8 的 GUI 語意、module7/9 用途【查不到】（DLL 內無證據）。
- scale/offset 不可達索引的設計意圖【推定】。
- 基表宣告槽數（對齊推定）與匯出計數器在 exe 端是否被啟用
  （num_export_iterations>1）【查不到】。
