// engine.cpp — 依反編譯證據重做的向量化核心（原創實作）
// 管線：Preprocessor → PaletteFinder → PixelSegmenter → 共享邊界圖(VectorImage)
//       → ContourSmoother（共享邊平滑）→ BezierFitter（逐邊擬合）→ Svg/Eps Writer
#include "engine.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <cstdlib>
#include <numeric>
#include <queue>
#include <unordered_map>
#include <unordered_set>
#include <array>
#include <ctime>
#include <map>
#include <set>
#include <utility>

namespace vec {
namespace {

const double PI = 3.14159265358979323846;

// ---------- PROGRESS 表（audit5 絕對證據）----------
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

// audit5 安全偏離用表長（原版無邊界檢查）
static const int kProgressExpSizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3};
static const int kProgressBzfSizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6};
static const int kProgressCsmAA0Sizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 6};
static const int kProgressCsmAA1Sizes[] = {0, 0, 0, 0, 0, 0, 0, 0, 6};
static const int kProgressSegAA0FIXP0Sizes[] = {0, 0, 2, 7, 0, 0, 2};
static const int kProgressSegAA1FIXP1Sizes[] = {0, 0, 2, 6, 49, 0, 2};
static const int kProgressSegAA1FIXP0Sizes[] = {0, 0, 2, 6, 49, 0, 2};
static const int kProgressSegAA0FIXP1Sizes[] = {0, 0, 7, 0, 0, 0, 2};
static const int kProgressCfySizes[] = {0, 0, 2, 6, 0, 0, 2, 0, 0, 0, 0, 0, 4};

// audit5 PROGRESS 表移植（絕對證據 audit5-part-progress.md：173筆逐筆實讀、
// computeProgress B1-B28、呼叫點85處）。明示安全偏離：查表邊界檢查回-1
// （不複製越界讀鄰表）、ratio分母<=0時stat=滿格。一次性vectorize各階段
// 獨立initializeTask（原版語意），百分比為該task內分數、跨階段重置。
struct ProgressTracker {
    ProgressFn cb; const char* phaseName = "";
    int task = 0; bool aa = false; bool fixp = false;
    int kLo = 2, kHi = 12;
    int lastM = 0, lastP = -1000, lastS = -1000, lastPct = -100000;
    void initializeTask(int t, const char* name) {
        task = t; phaseName = name; lastM = 0; lastP = -1000; lastS = -1000; lastPct = -100000;
        kLo = 2; kHi = 12;
    }
    double tableLookup(const ProgressEntry* const* base, int baseSize, int m, int p, int s,
                       const int* sizes) const {
        if (m < 0 || m >= baseSize || !base[m]) return -1;
        int idx = p + 2;
        if (idx < 0 || idx >= sizes[m]) return -1; // 安全偏離
        const ProgressEntry& e = base[m][idx];
        if (s <= e.t0) return e.f0;
        if (s >= e.t1) return e.f1;
        return e.f0 + double(s - e.t0) / double(e.t1 - e.t0) * double(float(e.f1 - e.f0));
    }
    double computeProgress(int m, int p, int s) const {
        // B1-B4 palette 公式
        if ((task == 1 && m == 1) || task == 2 || task == 4) {
            if (m == 0 && (task == 2 || task == 4) && (p == -2 || p == -1))
                return p == -1 ? 0 : 1;
            double frac = std::min(1.0, 2.0 * s / 50.0);
            double num = frac + (p > kLo ? p - kLo : 0);
            double result = num / double(kHi - kLo + 1);
            if (m != 0 && task == 1) result = result * 0.5 + 0.5;
            return result;
        }
        const ProgressEntry* const* base = nullptr; int baseSize = 0; const int* sizes = nullptr;
        // sizes 陣列定義於表後（kProgress*Sizes）
        if (task == 1) { base = kProgressCfy; baseSize = 13; sizes = kProgressCfySizes; }
        else if (task == 3) {
            if (aa && fixp) { base = kProgressSegAA1FIXP1; sizes = kProgressSegAA1FIXP1Sizes; }
            else if (aa) { base = kProgressSegAA1FIXP0; sizes = kProgressSegAA1FIXP0Sizes; }
            else if (fixp) { base = kProgressSegAA0FIXP1; sizes = kProgressSegAA0FIXP1Sizes; }
            else { base = kProgressSegAA0FIXP0; sizes = kProgressSegAA0FIXP0Sizes; }
            baseSize = 7;
        } else if (task == 5 || (task == 8 && m != 10)) {
            if (aa) { base = kProgressCsmAA1; sizes = kProgressCsmAA1Sizes; }
            else { base = kProgressCsmAA0; sizes = kProgressCsmAA0Sizes; }
            baseSize = 9;
        } else if (task == 6 || (task == 8 && m == 10)) {
            base = kProgressBzf; baseSize = 11; sizes = kProgressBzfSizes;
        } else if (task == 7) {
            base = kProgressExp; baseSize = 12; sizes = kProgressExpSizes;
        } else {
            if (m != 0) return -1;
            if (p == -1) return 0;
            if (p == -2) return 1;
            return -1;
        }
        if ((task == 3 || task == 5 || task == 6 || task == 7) && m == 0 && (p == -2 || p == -1))
            return p == -1 ? 0 : 1;
        double result = tableLookup(base, baseSize, m, p, s, sizes);
        if (task == 1 && m != 0) result *= 0.5;
        if (task == 8) {
            if (m == 10) result = result * 0.1 + 0.8;
            else result = result * 0.6 + 0.2;
        }
        return result;
    }
    void trigger(int p, int m, int s) {
        if (!cb) return;
        if (m == lastM && p == lastP && s == lastS) return; // B22 三元組去重
        lastM = m; lastP = p; lastS = s;
        double frac = computeProgress(m, p, s);
        int pct = (int)(frac * 100 + 0.5); // B24
        if (pct != lastPct) { lastPct = pct; cb(pct, phaseName); }
    }
    void triggerRatio(int p, int m, long long num, long long den) {
        int s = den <= 0 ? 50 : (int)(50.0 * double(num) / double(den) + 0.5);
        trigger(p, m, s);
    }
    void triggerFine(int p, int m, long long num, long long den) {
        int s = den <= 0 ? 500 : (int)(500.0 * double(num) / double(den) + 0.5);
        trigger(p, m, s);
    }
    void finalize() { // B28 直接100
        if (cb && lastPct != 100) { lastPct = 100; cb(100, phaseName); }
    }
};
thread_local ProgressTracker* g_progress = nullptr;
void triggerProgress(int p, int m, int s) { if (g_progress) g_progress->trigger(p, m, s); }
void triggerProgressRatio(int p, int m, long long n, long long d) { if (g_progress) g_progress->triggerRatio(p, m, n, d); }


// 證據（確定）：PaletteFinder::computePixelCost = RGBA 逐通道差平方和，
// 顏色以 1/255 正規化（0.0039215689 反覆出現）。值域 0..4。
double pixelCostNorm(const double c[4], const double pal[4]) {
    double s = 0;
    for (int i = 0; i < 4; ++i) { double d = c[i] - pal[i]; s += d * d; }
    return s;
}
void colorNorm(Color c, double out[4]) {
    out[0] = c.r / 255.0; out[1] = c.g / 255.0; out[2] = c.b / 255.0; out[3] = c.a / 255.0;
}
// audit15：colorF 為 float[4]（segment+152，segment-identity
// 證據表確定），寫入窄化 float、距離以 double 讀 float 值。
void colorNormF(Color c, float out[4]) {
    double d[4]; colorNorm(c, d);
    for (int i = 0; i < 4; ++i) out[i] = (float)d[i];
}
double pixelCostNormF(const float c[4], const double pal[4]) {
    double d[4] = {c[0], c[1], c[2], c[3]};
    return pixelCostNorm(d, pal);
}

// ---------- EdgeImage（絕對證據 Part1 §3） ----------
// update：四鄰居四通道色差平方和開根號，×255/√12 clamp 0..255（鏡射邊界）
// getEdgeWeight：max(floor=0.0032, 1 − scale=42 × byte/255)（preset 值確定）
struct EdgeImage {
    int width = 0, height = 0;
    std::vector<uint8_t> bytes;
    double scale = 42, floorW = 0.0032; // audit11 preset 消費者（全 preset 恆定）
    double weightAt(int x, int y) const {
        double intensity = bytes[(size_t)y * width + x] / 255.0;
        return std::max(floorW, 1.0 - scale * intensity);
    }
};
EdgeImage computeEdgeImage(const Image& img, double scale = 42, double floorW = 0.0032) {
    EdgeImage e; e.width = img.width; e.height = img.height;
    e.scale = scale; e.floorW = floorW;
    e.bytes.assign((size_t)img.width * img.height, 0);
    auto px = [&](int x, int y) -> Color {
        x = x < 0 ? 1 : x >= img.width ? img.width - 2 : x;
        y = y < 0 ? 1 : y >= img.height ? img.height - 2 : y;
        x = std::max(0, std::min(img.width - 1, x));
        y = std::max(0, std::min(img.height - 1, y));
        return img.at(x, y);
    };
    const int dx[4] = {0, 0, -1, 1}, dy[4] = {-1, 1, 0, 0};
    for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) {
        double p[4]; colorNorm(img.at(x, y), p);
        double S = 0;
        for (int d = 0; d < 4; ++d) {
            double q[4]; colorNorm(px(x + dx[d], y + dy[d]), q);
            for (int ch = 0; ch < 4; ++ch) { double diff = q[ch] - p[ch]; S += diff * diff; }
        }
        double v = std::sqrt(S) * 255.0 / 3.464101615137754; // √12（確定常數）
        e.bytes[(size_t)y * img.width + x] = uint8_t(std::max(0.0, std::min(255.0, std::trunc(v))));
    }
    return e;
}

// ---------- WeightsFinder（絕對證據 Part2 §1） ----------
// QP：min ½|Cᵀw−p|² + 0.005|w|²，sum(w)=1，w>=0；主動集只加不刪，
// 容差 w_i < -0.0001 才加入約束，終止不 clamp 不重正規化。
// n=2 解析解（含 alpha）；n>=3 只用 RGB，alpha 沿用目標。
// 殘餘推定：E 矩陣殘留疑似原版 bug，本實作每像素乾淨求解（明示不照抄）。
struct WeightsResult { std::vector<double> w; double pred[4]; };
WeightsResult weightsFinderQP(const std::vector<std::array<double,4>>& colors,
                              const double target[4]) {
    int n = (int)colors.size();
    WeightsResult r;
    r.w.assign(n, 0);
    if (n <= 1) {
        if (n == 1) { r.w[0] = 1; for (int ch = 0; ch < 4; ++ch) r.pred[ch] = colors[0][ch]; }
        else for (int ch = 0; ch < 4; ++ch) r.pred[ch] = target[ch];
        return r;
    }
    if (n == 2) {
        double d[4], d2 = 0, num = 0;
        for (int ch = 0; ch < 4; ++ch) {
            d[ch] = colors[1][ch] - colors[0][ch];
            d2 += d[ch] * d[ch];
            num += (target[ch] - colors[0][ch]) * d[ch];
        }
        double t;
        if (d2 <= 0) { r.w = {0.5, 0.5}; for (int ch = 0; ch < 4; ++ch) r.pred[ch] = colors[0][ch]; return r; }
        double tRaw = num / d2;
        t = tRaw + (1 - 2 * tRaw) * 0.01 / (d2 + 0.02);
        t = std::max(0.0, std::min(1.0, t));
        r.w = {1 - t, t};
        for (int ch = 0; ch < 4; ++ch) r.pred[ch] = colors[0][ch] + t * d[ch];
        return r;
    }
    // n>=3：A = C·Cᵀ + 0.01I（RGB），b = C·p；主動集解 KKT
    std::vector<std::vector<double>> A(n, std::vector<double>(n, 0));
    std::vector<double> b(n, 0);
    for (int i = 0; i < n; ++i) {
        for (int j = 0; j < n; ++j) {
            double sum = 0;
            for (int ch = 0; ch < 3; ++ch) sum += colors[i][ch] * colors[j][ch];
            A[i][j] = sum + (i == j ? 0.01 : 0);
        }
        for (int ch = 0; ch < 3; ++ch) b[i] += colors[i][ch] * target[ch];
    }
    std::vector<int> active; // w_i = 0 的索引
    std::vector<double> w(n, 0);
    for (int round = 0; round < n; ++round) {
        int m = 1 + (int)active.size(); // 等式約束數（sum=1 + 主動集）
        int N = n + m;
        // KKT [A Eᵀ; E 0] [w; λ] = [b; (1,0,...)]
        std::vector<std::vector<double>> M(N, std::vector<double>(N + 1, 0));
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < n; ++j) M[i][j] = A[i][j];
            M[i][N] = b[i];
            M[i][n] = 1; M[n][i] = 1;
        }
        M[n][N] = 1;
        for (size_t k = 0; k < active.size(); ++k) {
            M[active[k]][n + 1 + k] = 1;
            M[n + 1 + k][active[k]] = 1;
        }
        // 高斯消去（部分樞軸；原版用 Cholesky，解相同）
        for (int col = 0; col < N; ++col) {
            int piv = col;
            for (int row = col + 1; row < N; ++row)
                if (std::fabs(M[row][col]) > std::fabs(M[piv][col])) piv = row;
            if (std::fabs(M[piv][col]) < 1e-18) continue;
            std::swap(M[piv], M[col]);
            for (int row = 0; row < N; ++row) {
                if (row == col) continue;
                double f = M[row][col] / M[col][col];
                for (int k = col; k <= N; ++k) M[row][k] -= f * M[col][k];
            }
        }
        for (int i = 0; i < n; ++i) w[i] = std::fabs(M[i][i]) > 1e-18 ? M[i][N] / M[i][i] : 0;
        int worst = -1; double worstW = -0.0001;
        for (int i = 0; i < n; ++i) {
            if (std::find(active.begin(), active.end(), i) != active.end()) continue;
            if (w[i] < worstW) { worstW = w[i]; worst = i; }
        }
        if (worst < 0) break;
        active.push_back(worst);
    }
    r.w = w;
    for (int ch = 0; ch < 3; ++ch) {
        double sum = 0;
        for (int i = 0; i < n; ++i) sum += w[i] * colors[i][ch];
        r.pred[ch] = sum;
    }
    r.pred[3] = target[3];
    return r;
}

// ---------- PaletteFinder ----------
// 證據：use_16_hist_bins=1、use_26_connected_peaks=1、cost_per_color=0.15

// Histogram peaks（residual-seg-palette.md 絕對證據）：
// 16 bins/通道 4D（含 alpha）、AA 時 edge weight 否則 1.0、候選權重>=2.0、
// 80 鄰居（3^4-1）嚴格大於才淘汰、peak 色=bin 中心、權重降冪+同權字典序降冪。
struct Peak { Color color; double weight; };
// use16HistBins=0 時 8 bins/shift5/中心+16；use26ConnectedPeaks=0 時
// 只查 Manhattan 距離 1 的面鄰居（audit2 A#46/#49，preset 恆 1/1 不觸發）
std::vector<Peak> histogramPeaks(const Image& img, bool antiAliased, const EdgeImage* edge, int centerOffset = 8,
                                 bool use16HistBins = true, bool use26ConnectedPeaks = true) {
    static thread_local double bins[16][16][16][16]; // audit3 重入安全
    memset(bins, 0, sizeof bins);
    const int nb = use16HistBins ? 16 : 8;
    const int shift = use16HistBins ? 4 : 5;
    for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) {
        Color c = img.at(x, y);
        double w = (antiAliased && edge) ? edge->weightAt(x, y) : 1.0;
        bins[c.r >> shift][c.g >> shift][c.b >> shift][c.a >> shift] += w;
    }
    std::vector<Peak> peaks;
    for (int a = 0; a < nb; ++a) for (int b = 0; b < nb; ++b)
    for (int g = 0; g < nb; ++g) for (int r = 0; r < nb; ++r) {
        double c = bins[r][g][b][a];
        if (c < 2.0) continue;
        bool peak = true;
        for (int da = -1; da <= 1 && peak; ++da) for (int db = -1; db <= 1 && peak; ++db)
        for (int dg = -1; dg <= 1 && peak; ++dg) for (int dr = -1; dr <= 1; ++dr) {
            if (!dr && !dg && !db && !da) continue;
            if (!use26ConnectedPeaks &&
                std::abs(dr) + std::abs(dg) + std::abs(db) + std::abs(da) != 1) continue;
            int nr = r + dr, ng = g + dg, nbb = b + db, na = a + da;
            if (nr < 0 || ng < 0 || nbb < 0 || na < 0 || nr >= nb || ng >= nb || nbb >= nb || na >= nb) continue;
            if (bins[nr][ng][nbb][na] > c) { peak = false; break; }
        }
        // PaletteFinder 峰色=bin 中心 +8（確定）；ImageClassification 峰色=bin<<4（確定）
        if (peak) {
            int scale = 256 / nb;
            int off = centerOffset > 0 ? scale / 2 : 0; // 16-bin:+8、8-bin:+16
            peaks.push_back({Color{uint8_t(r * scale + off), uint8_t(g * scale + off),
                                   uint8_t(b * scale + off), uint8_t(a * scale + off)}, c});
        }
    }
    std::sort(peaks.begin(), peaks.end(), [](const Peak& x, const Peak& y) {
        if (x.weight != y.weight) return x.weight > y.weight;
        // audit3：packed BGRA 字典序降冪（findPeaks list sort byte24..27）
        if (x.color.b != y.color.b) return x.color.b > y.color.b;
        if (x.color.g != y.color.g) return x.color.g > y.color.g;
        if (x.color.r != y.color.r) return x.color.r > y.color.r;
        return x.color.a > y.color.a;
    });
    return peaks;
}
// PRNG（確定）：state=(state*2003)%9973、初值1、無 reseeding、跨 k/影像延續
struct VmPrng {
    int state = 1;
    double next() { state = (state * 2003) % 9973; return state / 9973.0; }
};
VmPrng& globalPrng() { static VmPrng p; return p; }

struct PaletteCand {
    std::vector<Color> colors;
    std::vector<double> clusterWeights;
    double score = 0, logCost = 0, penalty = 0;
};
// 單一 k：initializeK（前 k peaks，不足 PRNG 填 alpha=1）→ k-means → cost
PaletteCand findPaletteK(const Image& img, int k, const std::vector<Peak>& peaks,
                         bool antiAliased, const EdgeImage* edge, double costPerColor) {
    // exact color entries（加速；權重 AA=edge weight 否則 count）
    struct HistAgg { int count = 0; double w = 0; double inten = 0; };
    std::unordered_map<uint32_t, HistAgg> hist;
    for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) {
        Color c = img.at(x, y);
        auto& e = hist[(uint32_t(c.a) << 24) | (uint32_t(c.r) << 16) | (uint32_t(c.g) << 8) | c.b];
        e.count++;
        e.w += (antiAliased && edge) ? edge->weightAt(x, y) : 1.0;
        // assignK 最終累積（確定）：AA 加 edge intensity，否則加 1.0
        e.inten += (antiAliased && edge) ? edge->bytes[(size_t)y * img.width + x] / 255.0 : 1.0;
    }
    struct Entry { double v[4]; int count; double w; double inten; uint32_t key; };
    std::vector<Entry> entries;
    entries.reserve(hist.size());
    for (auto& kv : hist) {
        Color c{uint8_t(kv.first >> 16), uint8_t(kv.first >> 8), uint8_t(kv.first), uint8_t(kv.first >> 24)};
        Entry e; colorNorm(c, e.v); e.count = kv.second.count; e.w = kv.second.w; e.inten = kv.second.inten;
        e.key = kv.first;
        entries.push_back(e);
    }
    std::vector<std::array<double,4>> ctr(k);
    for (int i = 0; i < k; ++i) {
        if (i < (int)peaks.size()) {
            double v[4]; colorNorm(peaks[i].color, v);
            ctr[i] = {v[0], v[1], v[2], v[3]};
        } else {
            // audit3：randomizeColor PRNG 序 R,G,B（+8,+4,+0）
            ctr[i][0] = globalPrng().next();
            ctr[i][1] = globalPrng().next();
            ctr[i][2] = globalPrng().next();
            ctr[i][3] = 1.0;
        }
    }
    std::vector<int> assign(entries.size(), 0);
    std::vector<double> clusterW(k, 0);
    // doKMeans 時機（audit2 A#67/#68/#70）：每輪先 assign，final 旗標=
    // 上輪已收斂或 iter==9，final 時才累積 clusterWeights；收斂後多跑
    // 一次 final assign 才 break；耗盡 10 輪時 label/clusterWeights 停在
    // iter9 中心（第 10 次 mean 之前），不再重指派。
    bool converged = false;
    std::vector<double> lastSw(k, 0);
    for (int iter = 0; iter < 10; ++iter) {
        triggerProgressRatio(k, 1, iter, 10); // audit5 doKMeans（dll.c:50121）
        bool finalAssign = converged || iter == 9;
        std::vector<std::array<double,4>> sum(k, {0,0,0,0});
        std::vector<double> sw(k, 0);
        if (finalAssign) std::fill(clusterW.begin(), clusterW.end(), 0.0);
        for (size_t ei = 0; ei < entries.size(); ++ei) {
            int best = 0; double bestD = 1e100;
            for (int i = 0; i < k; ++i) {
                double d = pixelCostNorm(entries[ei].v, ctr[i].data());
                if (d < bestD) { bestD = d; best = i; }
            }
            assign[ei] = best;
            for (int ch = 0; ch < 4; ++ch) sum[best][ch] += entries[ei].v[ch] * entries[ei].w;
            sw[best] += entries[ei].w;
            if (finalAssign) clusterW[best] += entries[ei].inten;
        }
        if (converged) break;
        lastSw = sw;
        double maxMove = 0;
        for (int i = 0; i < k; ++i) {
            if (sw[i] <= 0) {
                // 空 cluster（確定，computeMeanColors/computeWeightedMeanColors）：
                // PRNG 隨機化，呼叫序通道 2->1->0、alpha=1
                std::array<double,4> old = ctr[i];
                ctr[i][0] = globalPrng().next(); // audit3 PRNG 序 R,G,B
                ctr[i][1] = globalPrng().next();
                ctr[i][2] = globalPrng().next();
                ctr[i][3] = 1.0;
                for (int ch = 0; ch < 4; ++ch)
                    maxMove = std::max(maxMove, std::fabs(ctr[i][ch] - old[ch]));
                continue;
            }
            for (int ch = 0; ch < 4; ++ch) {
                double nv = sum[i][ch] / sw[i];
                maxMove = std::max(maxMove, std::fabs(nv - ctr[i][ch]));
                ctr[i][ch] = nv;
            }
        }
        if (maxMove < 0.01) converged = true;
    }
    // 空 cluster 歸零（audit2 A#69）：最後一次 mean 權重==0.0 的中心
    // 四通道歸零，在 cost 與量化之前（隨機色不進 palette）。
    for (int i = 0; i < k; ++i)
        if (lastSw[i] == 0.0) ctr[i] = {0, 0, 0, 0};
    // cost（未量化中心）。audit4 A#71：AA 時 computeCost 先
    // BoundaryMask::update8(level=PaletteFinder+0 建構值 2)：異質 2x2
    // 塊四像素標 2、再 8 鄰 dilation 一層標 1；mask>0 像素預測色改
    // WeightsFinder::computePixelF（中心 label 先、neighbors8 序去重、
    // 上限 9、候選色=未量化中心），其餘用中心色（dll.c L27097/
    // L48612/L48834/L94425/L95439）。非 AA 維持 entry 聚合（等價）。
    double T = 0;
    if (antiAliased && img.width > 0 && img.height > 0 && k > 0) {
        int W = img.width, H = img.height;
        std::unordered_map<uint32_t, int> labelOf;
        labelOf.reserve(entries.size() * 2);
        for (size_t ei = 0; ei < entries.size(); ++ei) labelOf[entries[ei].key] = assign[ei];
        std::vector<int> lab((size_t)W * H, 0);
        for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
            Color c = img.at(x, y);
            lab[(size_t)y * W + x] =
                labelOf[(uint32_t(c.a) << 24) | (uint32_t(c.r) << 16) | (uint32_t(c.g) << 8) | c.b];
        }
        std::vector<uint8_t> mask((size_t)W * H, 0);
        for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) {
            size_t i = (size_t)y * W + x;
            if (lab[i] == lab[i + 1] && lab[i] == lab[i + W] && lab[i] == lab[i + W + 1]) continue;
            mask[i] = mask[i + 1] = mask[i + W] = mask[i + W + 1] = 2;
        }
        // dilation 一層：2x2 塊含 >1 者，零格填 1（update8 第二階段）
        for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) {
            size_t i = (size_t)y * W + x;
            if (mask[i] <= 1 && mask[i + 1] <= 1 && mask[i + W] <= 1 && mask[i + W + 1] <= 1) continue;
            if (!mask[i]) mask[i] = 1;
            if (!mask[i + 1]) mask[i + 1] = 1;
            if (!mask[i + W]) mask[i + W] = 1;
            if (!mask[i + W + 1]) mask[i + W + 1] = 1;
        }
        const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1};
        const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1};
        std::map<std::pair<uint32_t,uint64_t>, double> costCache; // (顏色,候選序) 快取
        for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
            size_t i = (size_t)y * W + x;
            double pix[4]; colorNorm(img.pixels[i], pix);
            if (!mask[i]) {
                T += pixelCostNorm(pix, ctr[lab[i]].data());
                continue;
            }
            int ids[9]; int nIds = 0;
            ids[nIds++] = lab[i];
            for (int d = 0; d < 8 && nIds < 9; ++d) {
                int nx = x + dx8[d], ny = y + dy8[d];
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                int nl = lab[(size_t)ny * W + nx];
                bool dup = false;
                for (int j = 0; j < nIds; ++j) if (ids[j] == nl) { dup = true; break; }
                if (!dup) ids[nIds++] = nl;
            }
            Color pc = img.pixels[i];
            uint32_t colorKey = (uint32_t(pc.a) << 24) | (uint32_t(pc.r) << 16) |
                                (uint32_t(pc.g) << 8) | pc.b;
            uint64_t idsKey = (uint64_t)nIds << 36;
            for (int j = 0; j < nIds; ++j) idsKey |= (uint64_t)(ids[j] & 15) << (4 * j);
            auto cacheKey = std::make_pair(colorKey, idsKey);
            auto it = k <= 16 ? costCache.find(cacheKey) : costCache.end();
            if (it != costCache.end()) { T += it->second; continue; }
            std::vector<std::array<double,4>> cols;
            cols.reserve(nIds);
            for (int j = 0; j < nIds; ++j) cols.push_back(ctr[ids[j]]);
            auto wr = weightsFinderQP(cols, pix);
            double cost = pixelCostNorm(pix, wr.pred);
            if (k <= 16) costCache.emplace(cacheKey, cost);
            T += cost;
        }
    } else {
        for (size_t ei = 0; ei < entries.size(); ++ei)
            T += entries[ei].count * pixelCostNorm(entries[ei].v, ctr[assign[ei]].data());
    }
    PaletteCand cand;
    cand.logCost = std::log10(T + 1.0);
    cand.penalty = (k - 2) * costPerColor;
    cand.score = cand.logCost + cand.penalty;
    cand.clusterWeights = clusterW;
    for (auto& c : ctr) {
        auto q = [](double v) { return uint8_t(std::max(0.0, std::min(255.0, std::floor(v * 255.0 + 0.5)))); };
        cand.colors.push_back({q(c[0]), q(c[1]), q(c[2]), q(c[3])});
    }
    return cand;
}
// classifyPaletteMode 決策樹（完整閾值，確定；輸出 2..9/13）
int classifyPaletteMode(const double f[62]) {
    if (f[50] < 2.69034) {
        if (f[50] < 1.73555) {
            if (f[51] >= 217.677) return 2;
            return f[37] >= 35.25 ? 2 : 3;
        }
        if (f[51] >= 995.704 || f[36] < 2.5) return 2;
        if (f[39] >= 0.351533) {
            if (f[13] < 0.938407) return f[50] < 2.52056 ? 13 : 4;
            return 13;
        }
        return 3;
    }
    if (f[40] < 0.288933) {
        if (f[39] < 0.333629) return 3;
        if (f[15] < 6.5) {
            if (f[12] < 2.2514) {
                if (f[36] >= 3.5) return f[39] >= 0.413465 ? 4 : 3;
                return 3;
            }
            return 13;
        }
        return 4;
    }
    if (f[13] >= 2.04511) {
        if (f[36] >= 7.5) return 13;
        if (f[50] < 3.56775) return f[51] >= 3296.27 ? 2 : 13;
        return f[41] >= 0.160751 ? 13 : 5;
    }
    if (f[15] >= 7.5) {
        if (f[36] >= 5.5) {
            if (f[3] >= 8.5) return f[44] >= 0.129347 ? 9 : 8;
            if (f[16] < 6.5) return 13;
            return f[42] >= 0.313304 ? 7 : 6;
        }
        return f[41] >= 0.136787 ? 4 : 5;
    }
    if (f[51] >= 2004.84) return f[0] >= 986 ? 3 : 2;
    if (f[36] < 6.5) return 13;
    return f[10] >= 1.24186 ? 13 : 8;
}
// audit5 palette 真找：逐 k 真找填 25 槽；範圍恰 (2,12) 時 62 特徵+
// 決策樹+標記覆寫。cache 槽 valid 者跳過（原版 valid 語意）。
PaletteSearchResult searchPalettesInternal(const Image& img, bool antiAliased,
                                   const EdgeImage* edge, double costPerColor,
                                   bool use16, bool use26, int minK, int maxK,
                                   const PaletteSearchResult* cache) {
    PaletteSearchResult res;
    if (cache) res = *cache;
    for (int k = 0; k < 25; ++k) res.slots[k].k = k;
    auto peaks = histogramPeaks(img, antiAliased, edge, 8, use16, use26);
    PaletteCand cands[25];
    for (int k = 2; k < 25; ++k) if (res.slots[k].valid) {
        cands[k].colors = res.slots[k].colors;
        cands[k].clusterWeights = res.slots[k].clusterWeights;
        cands[k].score = res.slots[k].rawScore;
        cands[k].logCost = res.slots[k].logCost;
        cands[k].penalty = res.slots[k].penalty;
    }
    triggerProgress(-1, 1, 0); // audit5 findPalettes 開始（dll.c:53143）
    for (int k = minK; k <= maxK; ++k) {
        if (!res.slots[k].valid) {
            cands[k] = findPaletteK(img, k, peaks, antiAliased, edge, costPerColor);
            auto& slot = res.slots[k];
            slot.valid = true; slot.colors = cands[k].colors;
            slot.clusterWeights = cands[k].clusterWeights;
            slot.rawScore = slot.score = (float)cands[k].score;
            slot.logCost = (float)cands[k].logCost;
            slot.penalty = (float)cands[k].penalty;
        }
        triggerProgress(k, 1, 50); // 逐 k 後（dll.c:53149）
    }
    if (!(minK == 2 && maxK == 12)) return res; // 非 (2,12) 不覆寫標記
    double f[62] = {};
    {
        std::unordered_map<uint32_t, char> distinct;
        for (Color c : img.pixels)
            distinct[(uint32_t(c.a) << 24) | (uint32_t(c.r) << 16) | (uint32_t(c.g) << 8) | c.b] = 1;
        f[0] = (double)distinct.size();
    }
    f[1] = (double)img.width * img.height;
    // size-13 pair 陣列含 dummy (1e6,-1)
    auto rankPairs = [&](bool useScore, double* topK, double* topV, double* ranks) {
        std::pair<double,int> arr[13];
        arr[0] = {1e6, -1}; arr[1] = {1e6, -1};
        for (int k = 2; k <= 12; ++k)
            arr[k] = {useScore ? cands[k].score : cands[k].logCost, k};
        std::sort(arr, arr + 13, [](const std::pair<double,int>& x, const std::pair<double,int>& y) {
            if (std::isnan(x.first) || std::isnan(y.first)) return x.second < y.second;
            if (x.first != y.first) return x.first < y.first;
            return x.second < y.second;
        });
        for (int i = 0; i < 4; ++i) { topK[i] = arr[i].second; topV[i] = arr[i].first; }
        for (int i = 0; i < 13; ++i) if (arr[i].second > 1) ranks[arr[i].second] = i;
    };
    double topK[4], topV[4], ranks[13] = {};
    rankPairs(true, topK, topV, ranks);
    for (int i = 0; i < 4; ++i) f[2 + i] = topK[i];
    for (int k = 2; k <= 12; ++k) f[12 + k] = ranks[k]; // f14..f24
    rankPairs(false, topK, topV, ranks);
    for (int i = 0; i < 4; ++i) { f[6 + i] = topK[i]; f[10 + i] = topV[i]; }
    for (int k = 2; k <= 12; ++k) f[23 + k] = ranks[k]; // f25..f35
    f[36] = (double)peaks.size();
    f[37] = peaks.empty() ? 0 : peaks.back().weight; // 空陣列原版 UB，產品保護標偏離
    double mn = 1e100, mx = -1e100;
    for (int k = 2; k <= 12; ++k) { mn = std::min(mn, cands[k].logCost); mx = std::max(mx, cands[k].logCost); }
    for (int k = 2; k <= 12; ++k) f[36 + k] = (cands[k].logCost - mn) / (mx - mn); // f38..f48，NaN 照抄
    f[49] = mn; f[50] = mx;
    for (int k = 2; k <= 12; ++k) {
        double m = 1e100;
        for (double w : cands[k].clusterWeights) m = std::min(m, w);
        f[49 + k] = m; // f51..f61
    }
    int tree = classifyPaletteMode(f); // "2".."9"/"13"
    // 映射（確定）：2->mode0/num2、3..12->mode1/num自身、13->mode2/num12
    res.paletteMode = tree == 2 ? 0 : tree == 13 ? 2 : 1;
    res.numColors = tree == 13 ? 12 : tree;
    // 標記覆寫（確定，controller 版）：argmin 取 2..24 原始分數
    int argmin = 2; float best = res.slots[2].score;
    for (int k = 2; k < 25; ++k) {
        if (res.slots[k].score < best) { best = res.slots[k].score; argmin = k; }
        res.slots[k].score = 1.0f;
    }
    res.argminK = argmin;
    if (res.paletteMode == 2) res.slots[argmin].score = 0.75f;
    else if (res.numColors < 25) res.slots[res.numColors].score = 0.0f;
    res.recommendedValid = true;
    return res;
}
std::vector<Color> findPaletteAuto(const Image& img, bool antiAliased,
                                   const EdgeImage* edge, double costPerColor,
                                   bool use16 = true, bool use26 = true,
                                   int* outMode = nullptr) {
    auto res = searchPalettesInternal(img, antiAliased, edge, costPerColor,
                                      use16, use26, 2, 12, nullptr);
    if (outMode) *outMode = res.paletteMode;
    // diag-color-loss: mode2=flexible 不固定 palette（dll.c Segmenter::execute
    // AA非固定分支不 snap、flattenTo generatePaletteFromSegments）；argmin
    // 只供 0.75 標記，舊版以 argmin 選 k 把多色圖壓到 4 色（錯誤，已修）。
    return res.slots[res.numColors].colors;
}
std::vector<Color> findPalette(const Image& img, int maxColors, bool antiAliased,
                               const EdgeImage* edge, double costPerColor,
                               bool use16 = true, bool use26 = true) {
    auto peaks = histogramPeaks(img, antiAliased, edge, 8, use16, use26);
    return findPaletteK(img, std::max(1, maxColors), peaks, antiAliased, edge, costPerColor).colors;
}

// ---------- PixelSegmenter ----------
// 絕對證據已實作：
//  - segment 統計 {count, Σcolor}；swapPixel 只更新統計不算能量（確定）
//  - computeMergeMetric = ‖S1‖²/n1 + ‖S2‖²/n2 − ‖S1+S2‖²/(n1+n2)（確定，
//    用於 enforceMinNumPixels 選合併對象）
//  - stepLambda：lambda 幾何遞增封頂 lambda_final（確定）
// 絕對證據（blackbox-evidence.md Part3 §1）：merge metric 直接與 lambda
// 比較（無邊界長度）、swap 用 mean 距離、affinity=|色-mean|²+0.5×異鄰居
// （affinityLoop 無呼叫者，不在主流程，不實作）。
// audit14 絕對證據（segment-identity-evidence §段結構、dll.c
// addPixelF L105102-104/L106184-190）：totalS/totalQ 為 float[4]
// 逐像素 float 累加（PixelSegment 與 SubPixelSegment 同偏移），
// 先前 double 累加為精度偏離。改 float 儲存/累加；ward metric
// 等公式仍以 double 讀 float 值計算。q 為四通道平方和純量
// （原版 totalQ 逐通道 float[4]，我方合併純量為既有近似）。
struct SegStat {
    int n = 0;
    float sum[4] = {0, 0, 0, 0};
    float q = 0;
};
// 證據公式（確定）：Ward 群內平方和增量
double wardMergeMetric(const SegStat& A, const SegStat& B,
                       double sizePenaltyWeight = 0, double sizePenaltyPower = 1) {
    if (!A.n || !B.n) return 0;
    double a2 = 0, b2 = 0, ab2 = 0;
    for (int i = 0; i < 4; ++i) {
        a2 += A.sum[i] * A.sum[i];
        b2 += B.sum[i] * B.sum[i];
        double t = A.sum[i] + B.sum[i]; ab2 += t * t;
    }
    double metric = a2 / A.n + b2 / B.n - ab2 / (A.n + B.n);
    // size penalty（audit2 A#89，preset weight=0 不觸發）：
    // weight>0 時減 weight*(1/nA^p + 1/nB^p - 1/(nA+nB)^p)
    if (sizePenaltyWeight > 0)
        metric -= sizePenaltyWeight * (std::pow(1.0 / A.n, sizePenaltyPower) +
                                       std::pow(1.0 / B.n, sizePenaltyPower) -
                                       std::pow(1.0 / (A.n + B.n), sizePenaltyPower));
    return metric;
}

// QuadTree preSegmentation（residual-seg-palette.md 絕對證據）：
// 16x16 block 遞迴四分至 RGBA 母體變異數總和 <= lambda_pre（嚴格大於才切）
std::vector<int> quadTreeSegments(const Image& img, double lambdaPre) {
    int W = img.width, H = img.height;
    std::vector<int> seg((size_t)W * H, -1);
    int nextId = W * H;
    struct Stats { double S[4] = {0,0,0,0}, Q[4] = {0,0,0,0}; int n = 0; double var = 0; };
    std::function<void(int,int,int)> setId = [&](int x, int y, int size) {
        for (int yy = y; yy < y + size; ++yy) for (int xx = x; xx < x + size; ++xx)
            if (xx >= 0 && yy >= 0 && xx < W && yy < H) seg[(size_t)yy * W + xx] = nextId;
        ++nextId; // 出界 leaf 浪費 id 照抄（確定）
    };
    std::function<Stats(int,int,int,bool)> compute = [&](int x, int y, int size, bool root) -> Stats {
        Stats st;
        if (x >= W || y >= H) return st;
        if (size == 1) {
            double v[4]; colorNorm(img.at(x, y), v);
            for (int ch = 0; ch < 4; ++ch) { st.S[ch] = v[ch]; st.Q[ch] = v[ch] * v[ch]; }
            st.n = 1; st.var = 0;
            return st;
        }
        int half = size / 2;
        Stats child[4] = {compute(x, y, half, false), compute(x + half, y, half, false),
                          compute(x, y + half, half, false), compute(x + half, y + half, half, false)};
        for (auto& c : child) {
            st.n += c.n;
            for (int ch = 0; ch < 4; ++ch) { st.S[ch] += c.S[ch]; st.Q[ch] += c.Q[ch]; }
        }
        if (st.n) {
            double sumQ = 0, sumS2 = 0;
            for (int ch = 0; ch < 4; ++ch) { sumQ += st.Q[ch]; sumS2 += st.S[ch] * st.S[ch]; }
            st.var = (sumQ - sumS2 / st.n) / st.n;
        }
        if (lambdaPre >= st.var) { if (root) setId(x, y, size); }
        else {
            int cx[4] = {x, x + half, x, x + half};
            int cy[4] = {y, y, y + half, y + half};
            for (int i = 0; i < 4; ++i)
                if (lambdaPre >= child[i].var) setId(cx[i], cy[i], half);
        }
        return st;
    };
    for (int y = 0; y < H; y += 16) for (int x = 0; x < W; x += 16)
        compute(x, y, 16, true);
    // renumber：同 label 連通元件緊湊 id（相鄰同色 leaf 不合併，確定）
    std::vector<int> out((size_t)W * H, -1);
    std::vector<int> stack;
    int compact = 0;
    const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1};
    for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
        size_t i = (size_t)y * W + x;
        if (out[i] >= 0) continue;
        int id = compact++;
        stack.clear(); stack.push_back((int)i); out[i] = id;
        while (!stack.empty()) {
            int cur = stack.back(); stack.pop_back();
            int cx = cur % W, cy = cur / W;
            for (int d = 0; d < 4; ++d) {
                int nx = cx + dx[d], ny = cy + dy[d];
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                size_t ni = (size_t)ny * W + nx;
                if (out[ni] < 0 && seg[ni] == seg[i]) { out[ni] = id; stack.push_back((int)ni); }
            }
        }
    }
    return out;
}

// performDiagonalExtrusions（audit4 A#127，dll.c L69068；輔助
// wouldChangeTopology L22736、computeColorDistance L66169、
// computeDiagonalCurvature L68987）：掃 2x2 塊 a=(x,y) b=(x+1,y)
// c=(x,y+1) d=(x+1,y+1)，僅 a!=b,a!=c,b!=d,c!=d 時處理：
//  b==c,a!=d → 候選 d/a 併入 c 段；a==d,b!=c → 候選 c/b 併入 a 段；
//  棋盤格 a==d,b==c → 兩對角二階差分曲率和（2x2 鄰域）大者決定
//  方向，等值不動；其餘不動。拓撲旗標恰一真時翻另一候選、皆真
//  不翻、皆假時以候選像素對兩參考像素色距和決定（等值翻第一
//  候選）。只改 id 圖不更新統計（原版同，後續 updateStatistics）。
//  產品銜接：任一 id<0（透明）跳過（原版無透明段）。
void diagonalExtrusions(std::vector<int>& idmap, const Image& img) {
    int W = img.width, H = img.height;
    if (W <= 1 || H <= 1) return;
    auto idAt = [&](int x, int y) -> int {
        if (x < 0 || y < 0 || x >= W || y >= H) return -1;
        return idmap[(size_t)y * W + x];
    };
    auto wouldChange = [&](int x, int y, int dx, int dy) {
        int id = idAt(x, y);
        return id == idAt(x, y + dy) && id == idAt(x + dx, y) && id != idAt(x + dx, y + dy);
    };
    auto colorDist = [&](int x1, int y1, int x2, int y2) {
        double p[4], q[4];
        colorNorm(img.at(x1, y1), p); colorNorm(img.at(x2, y2), q);
        return pixelCostNorm(p, q);
    };
    // 對角二階差分：|P0-2Pmid+P1|^2/255^2，端點出界回 0
    auto curvature = [&](int x0, int y0, int x1, int y1) {
        if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H ||
            x1 < 0 || y1 < 0 || x1 >= W || y1 >= H) return 0.0;
        Color c0 = img.at(x0, y0), cm = img.at((x0 + x1) / 2, (y0 + y1) / 2), c1 = img.at(x1, y1);
        double b0[4] = {(double)c0.r, (double)c0.g, (double)c0.b, (double)c0.a};
        double bm[4] = {(double)cm.r, (double)cm.g, (double)cm.b, (double)cm.a};
        double b1[4] = {(double)c1.r, (double)c1.g, (double)c1.b, (double)c1.a};
        double s = 0;
        for (int ch = 0; ch < 4; ++ch) {
            double d = (b0[ch] - 2 * bm[ch] + b1[ch]) / 255.0;
            s += d * d;
        }
        return s;
    };
    for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) {
        int a = idAt(x, y), b = idAt(x + 1, y), c = idAt(x, y + 1), d = idAt(x + 1, y + 1);
        if (a < 0 || b < 0 || c < 0 || d < 0) continue;
        if (a == c || a == b || c == d || b == d) continue;
        // mode38: 候選 (x+1,y+1)/(x,y) 併入 c；mode17: (x,y+1)/(x+1,y) 併入 a
        bool mode38;
        if (a != d && b == c) mode38 = true;
        else if (a == d && b != c) mode38 = false;
        else if (a == d && b == c) {
            double diag = 0, anti = 0;
            for (int yy = y - 1; yy <= y; ++yy) for (int xx = x - 1; xx <= x; ++xx) {
                diag += curvature(xx, yy, xx + 2, yy + 2);
                anti += curvature(xx, yy + 2, xx + 2, yy);
            }
            if (diag > anti) mode38 = true;
            else if (anti > diag) mode38 = false;
            else continue;
        } else continue;
        int target, cand1x, cand1y, cand2x, cand2y, ref1x, ref1y, ref2x, ref2y;
        bool topo1, topo2; // topo1 對應 cand2 側、topo2 對應 cand1 側（原版 v25/v26）
        if (mode38) {
            target = c;
            cand1x = x + 1; cand1y = y + 1; cand2x = x; cand2y = y;
            ref1x = x; ref1y = y + 1; ref2x = x + 1; ref2y = y;
            topo1 = wouldChange(x, y, -1, -1);
            topo2 = wouldChange(x + 1, y + 1, 1, 1);
        } else {
            target = a;
            cand1x = x; cand1y = y + 1; cand2x = x + 1; cand2y = y;
            ref1x = x; ref1y = y; ref2x = x + 1; ref2y = y + 1;
            topo1 = wouldChange(x + 1, y, 1, -1);
            topo2 = wouldChange(x, y + 1, -1, 1);
        }
        if (topo1 || topo2) {
            if (topo1 && !topo2)
                idmap[(size_t)cand1y * W + cand1x] = target;
            else if (!topo1 && topo2)
                idmap[(size_t)cand2y * W + cand2x] = target;
            // 皆真不翻
        } else {
            double dist1 = colorDist(ref1x, ref1y, cand1x, cand1y) +
                           colorDist(ref2x, ref2y, cand1x, cand1y);
            double dist2 = colorDist(ref1x, ref1y, cand2x, cand2y) +
                           colorDist(ref2x, ref2y, cand2x, cand2y);
            if (dist1 <= dist2) idmap[(size_t)cand1y * W + cand1x] = target;
            else idmap[(size_t)cand2y * W + cand2x] = target;
        }
    }
}

// 段身分架構（segment-identity 輪）：segment id 獨立於 palette label。
// 證據：PixelMap id 圖 + redirect（beaches-evidence.md）、segment 欄位
// paletteIndex+28 / colorF+152 / interiorCount+96 / totalPixels+8
// （residual-seg-palette.md 項目6）；有效色 = paletteIndex>=0 ?
// palette[paletteIndex] : colorF（getColorFRef 確定）；snap 在
// SubPixel execute 之後（Segmenter::execute L77582-77661 確定）。
// 推定：colorF 初值 = 段像素 mean（rebuild 寫入點未坐實）。
struct SegInfo {
    int paletteIndex = -1;
    float colorF[4] = {0, 0, 0, 0}; // audit15 float[4]（+152 確定）
    int total = 0;
};
struct SegMap {
    std::vector<int> id;        // 逐像素 segment id，-1=透明
    std::vector<SegInfo> segs;  // 以 id 索引，total=0 為已併走/空段
};
SegMap segmentPixels(const Image& img, const std::vector<Color>& palette,
                               const Settings& st) {
    int W = img.width, H = img.height;
    std::vector<int> label((size_t)W * H, -1); // 僅 alpha 遮罩（原版無 palette label，audit2 A#100）
    if (palette.empty()) return SegMap{label, {}};
    // 原版無無段像素（segment-identity-evidence §3 確定）：透明像素
    // 亦成段，alpha 為第四通道；出口以 palette alpha 濾除。
    for (size_t i = 0; i < img.pixels.size(); ++i) label[i] = 0;
    // overSegmentation（audit4 A#113/#114/#117/#127/#129，dll.c
    // L62402 swapPixel、L62502 mergeSegments、L62531
    // considerMergeAndSwap、L62713 mergeAndSwapLoop、L62955
    // overSegmentation、L63094 enforceMinNumPixels）：
    //  - 逐鄰接即時 consider（不去重、不批次）：y/x 掃描，mode0 查
    //    右/下、mode1 查 neighbors8 全序；每鄰接先 merge 判定
    //    （metric<lambda，或 lambda==final 且任一段 n<min），
    //    survivor=中心段（redirect 被併段）；不合併才 swap，先試
    //    中心像素再試鄰居像素，離對方 mean 嚴格更近才換、至多換
    //    一顆；動作後刷新中心段 id 續掃下一方向。
    //  - diagonal（use_over_seg_diag_extr，logo preset=1）：mode0
    //    期間 min 暫設 0，迴圈後 mode1 一遍＋diagonalExtrusions，
    //    還原 min；之後 updateStatistics，min>0 時 mode2 一遍
    //    （右/下鄰接、任一段 n<min 即合併 survivor 中心段，無
    //    metric/swap/重複輪），再 updateStatistics/compact。
    //  - lambda 幾何步進封頂 final，跑滿 max_iterations 無提早
    //    break（原版同）。
    // 產品銜接：透明像素 seg=-1 不參與；最終 snap 吸附調色盤；
    // mode2 門檻取 st.minArea（CLI/GUI 預設同步為 minPixels，
    // --min-area/滑桿即此門檻；強制合併門檻用 ep.minPixels）。
    if (true) {
        // audit5 neighbors4 表序（絕對證據 dll.c:62712 mergeAndSwapLoop
        // mode0/2 終止 &neighbors4_i[2]）：(1,0),(0,1),(-1,0),(0,-1)，
        // 前二=右/下。舊序右/左/下/上使 mode0/2 永不查垂直鄰接。
        const int dx[4] = {1, 0, -1, 0}, dy[4] = {0, 1, 0, -1};
        const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1};
        const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1};
        size_t N = label.size();
        std::vector<int> seg = quadTreeSegments(img, st.ep.lambdaPre);
        int maxId = 0;
        for (size_t i = 0; i < N; ++i) {
            if (label[i] < 0) seg[i] = -1;
            else maxId = std::max(maxId, seg[i] + 1);
        }
        std::vector<SegStat> stats(maxId);
        for (size_t i = 0; i < N; ++i) {
            if (seg[i] < 0) continue;
            double v[4]; colorNorm(img.pixels[i], v);
            SegStat& S = stats[seg[i]];
            S.n++; S.q += v[0]*v[0] + v[1]*v[1] + v[2]*v[2] + v[3]*v[3];
            for (int ch = 0; ch < 4; ++ch) S.sum[ch] += v[ch];
        }
        // PixelMap redirect：被併段 id 解析到 survivor（路徑壓縮）
        std::vector<int> redirect(maxId);
        std::iota(redirect.begin(), redirect.end(), 0);
        auto resolve = [&](int id) {
            int root = id;
            while (redirect[root] != root) root = redirect[root];
            while (redirect[id] != root) { int nxt = redirect[id]; redirect[id] = root; id = nxt; }
            return root;
        };
        auto mergeSegs = [&](int survivor, int absorbed) {
            redirect[absorbed] = survivor;
            SegStat& A = stats[survivor];
            SegStat& B = stats[absorbed];
            A.n += B.n; A.q += B.q;
            for (int ch = 0; ch < 4; ++ch) A.sum[ch] += B.sum[ch];
            B = SegStat{};
        };
        auto swapPix = [&](size_t idx, int from, int to) {
            double v[4]; colorNorm(img.pixels[idx], v);
            double vq = v[0]*v[0] + v[1]*v[1] + v[2]*v[2] + v[3]*v[3];
            SegStat& A = stats[from];
            SegStat& B = stats[to];
            A.n--; A.q -= vq; B.n++; B.q += vq;
            for (int ch = 0; ch < 4; ++ch) { A.sum[ch] -= v[ch]; B.sum[ch] += v[ch]; }
            seg[idx] = to;
        };
        // updateStatistics：同 resolved id 連通 flood 緊湊化＋統計重算
        auto renumberStats = [&]() {
            std::vector<int> nseg(N, -1);
            std::vector<SegStat> nstats;
            std::vector<int> stack;
            for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
                size_t i = (size_t)y * W + x;
                if (seg[i] < 0 || nseg[i] >= 0) continue;
                int srcId = resolve(seg[i]);
                int id = (int)nstats.size();
                nstats.emplace_back();
                stack.clear(); stack.push_back((int)i); nseg[i] = id;
                while (!stack.empty()) {
                    int cur = stack.back(); stack.pop_back();
                    double v[4]; colorNorm(img.pixels[cur], v);
                    SegStat& S = nstats[id];
                    S.n++; S.q += v[0]*v[0] + v[1]*v[1] + v[2]*v[2] + v[3]*v[3];
                    for (int ch = 0; ch < 4; ++ch) S.sum[ch] += v[ch];
                    int cx = cur % W, cy = cur / W;
                    for (int d = 0; d < 4; ++d) {
                        int nx = cx + dx[d], ny = cy + dy[d];
                        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                        size_t ni = (size_t)ny * W + nx;
                        if (nseg[ni] < 0 && seg[ni] >= 0 && resolve(seg[ni]) == srcId) {
                            nseg[ni] = id; stack.push_back((int)ni);
                        }
                    }
                }
            }
            seg.swap(nseg);
            stats.swap(nstats);
            redirect.assign(stats.size(), 0);
            std::iota(redirect.begin(), redirect.end(), 0);
        };
        float lambda = (float)st.ep.lambdaInitial;
        float lambdaFinalF = (float)st.ep.lambdaFinal;
        // audit3 A#120：factor 存 float（PixelSegmenter::initialize 證據）
        float factor = (st.ep.lambdaInitial > 0 && st.ep.lambdaFinal > st.ep.lambdaInitial &&
                        st.ep.segIterations > 0 && st.ep.riseFraction > 0)
            ? (float)std::exp(std::log(st.ep.lambdaFinal / st.ep.lambdaInitial) /
                       (st.ep.segIterations * st.ep.riseFraction)) : 1.0f;
        auto consider = [&](size_t ci, size_t ni, int centerId, int neighId, int minEff) {
            double metric = wardMergeMetric(stats[centerId], stats[neighId],
                                            st.ep.sizePenaltyWeight, st.ep.sizePenaltyPower);
            bool forced = lambda == lambdaFinalF &&
                          (stats[centerId].n < minEff || stats[neighId].n < minEff);
            if (lambda > metric || forced) {
                mergeSegs(centerId, neighId);
                return true;
            }
            // swap：mean 含像素本身，255 尺度與正規化尺度等比（精度差標明）
            double meanC[4], meanN[4];
            for (int ch = 0; ch < 4; ++ch) {
                meanC[ch] = stats[centerId].sum[ch] / stats[centerId].n;
                meanN[ch] = stats[neighId].sum[ch] / stats[neighId].n;
            }
            double pix[4]; colorNorm(img.pixels[ci], pix);
            if (pixelCostNorm(pix, meanC) > pixelCostNorm(pix, meanN)) {
                swapPix(ci, centerId, neighId);
                return true;
            }
            colorNorm(img.pixels[ni], pix);
            if (pixelCostNorm(pix, meanN) > pixelCostNorm(pix, meanC)) {
                swapPix(ni, neighId, centerId);
                return true;
            }
            return false;
        };
        auto mergeAndSwapLoop = [&](int mode, int minEff) {
            const int* dirsX = mode == 1 ? dx8 : dx;
            const int* dirsY = mode == 1 ? dy8 : dy;
            int nDirs = mode == 1 ? 8 : 2; // mode0/2 只查 neighbors4 前二（右/下）
            for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
                size_t i = (size_t)y * W + x;
                if (seg[i] < 0) continue;
                int centerId = resolve(seg[i]);
                for (int d = 0; d < nDirs; ++d) {
                    int nx = x + dirsX[d], ny = y + dirsY[d];
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                    size_t ni = (size_t)ny * W + nx;
                    if (seg[ni] < 0) continue;
                    int neighId = resolve(seg[ni]);
                    if (neighId == centerId) continue;
                    if (mode == 2) {
                        if (stats[centerId].n < minEff || stats[neighId].n < minEff) {
                            mergeSegs(centerId, neighId);
                            centerId = resolve(seg[i]);
                        }
                    } else if (consider(i, ni, centerId, neighId, minEff)) {
                        centerId = resolve(seg[i]);
                    }
                }
            }
        };
        bool diag = st.ep.useOverSegDiagExtr;
        int minEff = diag ? 0 : st.ep.minPixels;
        for (int iter = 0; iter < st.ep.segIterations; ++iter) {
            triggerProgressRatio(1, 3, iter, st.ep.segIterations); // audit5 overSegmentation phase1
            if (st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed)) break; // audit4 內層取消
            mergeAndSwapLoop(0, minEff);
            if (st.ep.numIterBtwnRenum > 0 && (iter + 1) % st.ep.numIterBtwnRenum == 0)
                renumberStats();
            lambda = std::min(lambdaFinalF, (float)(lambda * factor)); // stepLambda
        }
        if (diag) {
            mergeAndSwapLoop(1, 0);
            for (size_t i = 0; i < N; ++i) if (seg[i] >= 0) seg[i] = resolve(seg[i]);
            diagonalExtrusions(seg, img);
        }
        renumberStats(); // updateStatistics（mode2 前）
        if (st.minArea > 0) {
            mergeAndSwapLoop(2, st.minArea); // enforceMinNumPixels mode2 一遍
            renumberStats();
        }
        // 段身分輸出：不 snap（snap 在 SubPixel 之後，確定）；
        // colorF = 段 mean（推定，見 SegMap 註記），paletteIndex=-1
        SegMap out;
        out.id.assign(N, -1);
        out.segs.resize(stats.size());
        for (size_t id = 0; id < stats.size(); ++id) {
            out.segs[id].total = stats[id].n;
            if (stats[id].n)
                for (int ch = 0; ch < 4; ++ch)
                    out.segs[id].colorF[ch] = stats[id].sum[ch] / stats[id].n;
        }
        for (size_t i = 0; i < N; ++i) if (seg[i] >= 0) out.id[i] = resolve(seg[i]);
        return out;
    }
}

// ---------- SubPixelSegmenter（段身分版） ----------
// 證據：execute 排程 mergeLoop 遞增上限→rebuild→mergeLoop→beaches→
// diagonal→mergeLoop(own<=4)（audit4 A#131）；merge metric =
// interiorCost(own, ref=鄰居段) - segmentCost(own)，ref 為 segment id、
// 有效色經 paletteIndex/colorF 解析（residual-seg-palette 項目6 確定）；
// considerMerge metric<lambda_f 時 mergeSegments(neighbor, own)，
// survivor=鄰居段（確定）；beaches 逐段 id 升冪、interiorCount==0、
// 軸向比<=1.2、delta<1e-5 改屬最重鄰居段（beaches-evidence 確定）。
// 段身分獨立於 palette：同 paletteIndex 相鄰段分開評估（本輪對齊）。
// audit12：rebuild 僅階段間（renumber+boundarySet/interior/colorF
// 重算），mergeLoop pass 間以 mergeSegments 增量狀態運作、
// beaches 用持久狀態不 rebuild（dll.c L73346/L74012/L78878/
// L80143/L80616 絕對證據）；beaches 鄰居集合排除自己段（讀法 B）。
void renumberComponents(SegMap& sm, int W, int H); // audit12 前置宣告
void subPixelMerge(SegMap& sm, const Image& img,
                   const std::vector<Color>& palette,
                   const EngineParams& ep = EngineParams{}) {
    int W = img.width, H = img.height;
    const double lambdaF = ep.subPixelLambdaF; // audit11 preset 消費者
    const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1};
    const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1};
    auto effColor = [&](int segId, double out[4]) {
        const SegInfo& sg = sm.segs[segId];
        if (sg.paletteIndex >= 0 && sg.paletteIndex < (int)palette.size())
            colorNorm(palette[sg.paletteIndex], out);
        else for (int ch = 0; ch < 4; ++ch) out[ch] = sg.colorF[ch];
    };
    struct RSeg {
        int total = 0;
        SegStat stat;              // interior 統計（n=interiorCount）
        double Q[4] = {0,0,0,0};
        std::vector<int> members;  // 全部像素（掃描序）
        // audit12：原版 boundarySet 為段的持久狀態（rebuild 建立、
        // mergeSegments 增量聯集），mergeLoop pass 間不重建；
        // dead 對應 redirect<0 的存活判定。
        std::set<int> boundarySet;
        bool dead = false;
    };
    std::vector<RSeg> rs;
    // audit8 pixelCost cache：key 含 cur+ids 序+excludeSeg（原 bool 旗標
    // 會讓不同 excludeSeg 碰撞，現行呼叫雖只 -1 仍為潛伏錯誤）；
    // eff 色僅在 rebuild(true) 重算 colorF 時變，該處清 cache。
    // 原版為逐像素 cache 陣列（updateAllPixelCosts 填、merge 只更新
    // loser boundary，新舊混雜確定）；我方 key 快取為新鮮值近似（標明）。
    std::unordered_map<std::string, double> pixelCostCache;
    std::unordered_map<std::string, double> pixelCostReplaceCache;
    // rebuild 語意（segment-identity-evidence §2 確定）：colorF 在
    // rebuild 時重算：interior>2 逐通道 median（nth_element n/2）、
    // <=2 total mean；merge 不更新 colorF/paletteIndex。
    // audit12（dll.c L73346 rebuildSubPixelSegments）：rebuild 先
    // renumber（同 id 不連通元件切新段、掃描序），再逐像素建
    // boundarySet（自段 boundary 像素 ∪ 異段鄰像素）與 interior
    // 統計；mergeLoop pass 間不 rebuild，狀態由 mergeSegments
    // 增量維護（見 mergeLoopPass）。
    auto rebuild = [&](bool recomputeColorF = false) {
        renumberComponents(sm, W, H);
        rs.assign(sm.segs.size(), RSeg{});
        std::vector<std::array<double,4>> totalS(sm.segs.size(), {0,0,0,0});
        for (size_t i = 0; i < sm.id.size(); ++i) {
            int id = sm.id[i];
            if (id < 0 || id >= (int)rs.size()) continue;
            rs[id].total++;
            rs[id].members.push_back((int)i);
            if (recomputeColorF) {
                double v[4]; colorNorm(img.pixels[i], v);
                for (int ch = 0; ch < 4; ++ch) totalS[id][ch] += v[ch];
            }
        }
        for (size_t id = 0; id < rs.size(); ++id) {
            sm.segs[id].total = rs[id].total;
            std::vector<std::array<uint8_t,4>> interiorVals;
            for (int cur : rs[id].members) {
                int cx = cur % W, cy = cur / W;
                bool interior = true;
                for (int d = 0; d < 8; ++d) {
                    int nx = cx + dx8[d], ny = cy + dy8[d];
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                    size_t ni = (size_t)ny * W + nx;
                    if (sm.id[ni] != (int)id) {
                        interior = false;
                        rs[id].boundarySet.insert((int)ni);
                    }
                }
                if (!interior) {
                    rs[id].boundarySet.insert(cur);
                    continue;
                }
                if (recomputeColorF) {
                    Color c = img.pixels[cur];
                    interiorVals.push_back({c.r, c.g, c.b, c.a});
                }
                double v[4]; colorNorm(img.pixels[cur], v);
                SegStat& S = rs[id].stat;
                S.n++; S.q += v[0]*v[0] + v[1]*v[1] + v[2]*v[2] + v[3]*v[3];
                for (int ch = 0; ch < 4; ++ch) {
                    S.sum[ch] += v[ch];
                    rs[id].Q[ch] += v[ch] * v[ch];
                }
            }
            if (recomputeColorF && rs[id].total > 0 &&
                sm.segs[id].paletteIndex < 0) {
                if (rs[id].stat.n > 2) {
                    for (int ch = 0; ch < 4; ++ch) {
                        std::vector<uint8_t> vals;
                        vals.reserve(interiorVals.size());
                        for (auto& a : interiorVals) vals.push_back(a[ch]);
                        std::nth_element(vals.begin(), vals.begin() + vals.size() / 2, vals.end());
                        sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0;
                    }
                } else {
                    for (int ch = 0; ch < 4; ++ch)
                        sm.segs[id].colorF[ch] = totalS[id][ch] / rs[id].total;
                }
            }
        }
        if (recomputeColorF) { pixelCostCache.clear(); pixelCostReplaceCache.clear(); }
    };
    auto interiorCost = [&](const RSeg& c, const double ref[4]) {
        const SegStat& S = c.stat;
        if (S.n <= 0) return 0.0;
        double cost = 0;
        for (int ch = 0; ch < 4; ++ch) {
            double mean = S.sum[ch] / S.n;
            cost += std::max(0.0, c.Q[ch] - S.n * mean * mean);
            double d = ref[ch] - mean;
            cost += S.n * d * d;
        }
        return cost;
    };
    // pixelCost：中心段在首位、鄰居段 dx8 序去重、上限 9（確定）
    auto pixelCost = [&](int cur, int excludeSeg,
                         std::vector<int>* outIds, std::vector<double>* outW) {
        int cx = cur % W, cy = cur / W;
        int ids[9]; int nIds = 0;
        auto addId = [&](int sid) {
            if (sid < 0 || sid >= (int)sm.segs.size() || sid == excludeSeg) return;
            for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return;
            if (nIds < 9) ids[nIds++] = sid;
        };
        addId(sm.id[cur]);
        for (int d = 0; d < 8; ++d) {
            int nx = cx + dx8[d], ny = cy + dy8[d];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            addId(sm.id[(size_t)ny * W + nx]);
        }
        if (nIds == 0) return 1e100;
        if (!outIds) {
            std::string key((const char*)&cur, sizeof(cur));
            key.append((const char*)&excludeSeg, sizeof(excludeSeg));
            key.append((const char*)ids, sizeof(int) * nIds);
            auto it = pixelCostCache.find(key);
            if (it != pixelCostCache.end()) return it->second;
            std::vector<std::array<double,4>> cols;
            for (int j = 0; j < nIds; ++j) {
                double c[4]; effColor(ids[j], c);
                cols.push_back({c[0], c[1], c[2], c[3]});
            }
            double pix[4]; colorNorm(img.pixels[cur], pix);
            auto wr = weightsFinderQP(cols, pix);
            double w = wr.w.empty() ? 1 : wr.w[0];
            double cost = pixelCostNorm(pix, wr.pred)
                + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w)
                + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w);
            pixelCostCache.emplace(std::move(key), cost);
            return cost;
        }
        std::vector<std::array<double,4>> cols;
        for (int j = 0; j < nIds; ++j) {
            double c[4]; effColor(ids[j], c);
            cols.push_back({c[0], c[1], c[2], c[3]});
        }
        double pix[4]; colorNorm(img.pixels[cur], pix);
        auto wr = weightsFinderQP(cols, pix);
        double w = wr.w.empty() ? 1 : wr.w[0];
        outIds->assign(ids, ids + nIds); *outW = wr.w;
        return pixelCostNorm(pix, wr.pred)
            + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w)
            + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w);
    };
    // boundaryCost(seg, ref)：逐 boundary 像素把 own 段改標為 ref 段
    // 後重算 pixelCost（boundary-cost-evidence §1 確定：改標去重、
    // w 取改標後中心身分；WeightsFinder mode 主路徑 0=segment id，
    // initialize 設 0、僅 SuperPixel 死路徑設 1，audit8 查證）
    auto pixelCostReplace = [&](int cur, int ownSeg, int refSeg) {
        int cx = cur % W, cy = cur / W;
        int ids[9]; int nIds = 0;
        auto addId = [&](int sid) {
            if (sid == ownSeg) sid = refSeg;
            if (sid < 0 || sid >= (int)sm.segs.size()) return;
            for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return;
            if (nIds < 9) ids[nIds++] = sid;
        };
        addId(sm.id[cur]);
        for (int d = 0; d < 8; ++d) {
            int nx = cx + dx8[d], ny = cy + dy8[d];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            addId(sm.id[(size_t)ny * W + nx]);
        }
        if (nIds == 0) return 1e100;
        // audit8：replace 結果快取，key=cur+own+ref+改標後 ids 序；
        // eff 色靜止期間（rebuild(true) 之間）結果確定，清 cache 同上
        std::string key((const char*)&cur, sizeof(cur));
        key.append((const char*)&ownSeg, sizeof(ownSeg));
        key.append((const char*)&refSeg, sizeof(refSeg));
        key.append((const char*)ids, sizeof(int) * nIds);
        auto itc = pixelCostReplaceCache.find(key);
        if (itc != pixelCostReplaceCache.end()) return itc->second;
        std::vector<std::array<double,4>> cols;
        for (int j = 0; j < nIds; ++j) {
            double c[4]; effColor(ids[j], c);
            cols.push_back({c[0], c[1], c[2], c[3]});
        }
        double pix[4]; colorNorm(img.pixels[cur], pix);
        auto wr = weightsFinderQP(cols, pix);
        double w = wr.w.empty() ? 1 : wr.w[0];
        double cost = pixelCostNorm(pix, wr.pred)
            + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w)
            + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w);
        pixelCostReplaceCache.emplace(std::move(key), cost);
        return cost;
    };
    auto mergeLoopPass = [&](int ownLimit, int neighLimit) {
        // audit12（dll.c L78878 mergeLoop、L74012 mergeSegments）：
        // pass 間不 rebuild；own 段 id 升冪、存活且 total<=ownLimit
        // 才評估；候選鄰段由持久 boundarySet 升冪掃描首次出現序
        // 決定（neighLimit 排除者不標 visited）；有向段對本 pass
        // 只評估一次（原版 key (own<<16)|neigh 於 id>=65536 碰撞
        // 為原版 bug，不照抄）；metric 嚴格小於 lambda_f 且嚴格
        // 改善才更新 best（平手保留先到者）；survivor=鄰段。
        int merges = 0;
        std::unordered_set<long long> visitedPairs;
        for (size_t id = 0; id < rs.size(); ++id) {
            if (rs[id].dead || rs[id].total == 0 ||
                rs[id].total > ownLimit) continue;
            std::vector<int> neighSegs;
            for (int cur : rs[id].boundarySet) {
                int nid = sm.id[cur];
                if (nid < 0 || nid >= (int)rs.size() || nid == (int)id ||
                    rs[nid].dead || rs[nid].total == 0 ||
                    rs[nid].total > neighLimit) continue;
                if (std::find(neighSegs.begin(), neighSegs.end(), nid) ==
                    neighSegs.end())
                    neighSegs.push_back(nid);
            }
            if (neighSegs.empty()) continue;
            double ownRef[4]; effColor((int)id, ownRef);
            double boundaryCost = 0;
            for (int cur : rs[id].boundarySet) {
                if (sm.id[cur] < 0) continue;
                boundaryCost += pixelCost(cur, -1, nullptr, nullptr);
            }
            double segCost = interiorCost(rs[id], ownRef) + boundaryCost;
            int bestSeg = -1; double bestMetric = lambdaF;
            for (int nid : neighSegs) {
                if (rs[nid].dead) continue;
                long long pairKey = ((long long)id << 32) | (unsigned int)nid;
                if (!visitedPairs.insert(pairKey).second) continue;
                double ref[4]; effColor(nid, ref);
                double metric = interiorCost(rs[id], ref) - segCost;
                if (metric <= lambdaF) {
                    double bcRef = 0;
                    for (int cur : rs[id].boundarySet) {
                        if (sm.id[cur] < 0) continue;
                        bcRef += pixelCostReplace(cur, (int)id, nid);
                    }
                    metric += bcRef;
                }
                if (metric < bestMetric) { bestMetric = metric; bestSeg = nid; }
            }
            if (bestSeg >= 0) {
                for (int cur : rs[id].members)
                    if (sm.id[cur] == (int)id) sm.id[cur] = bestSeg;
                RSeg& B = rs[bestSeg];
                RSeg& A = rs[id];
                B.total += A.total;
                B.stat.n += A.stat.n;
                B.stat.q += A.stat.q;
                for (int ch = 0; ch < 4; ++ch) {
                    B.stat.sum[ch] += A.stat.sum[ch];
                    B.Q[ch] += A.Q[ch];
                }
                // audit12 mergeSegments boundary 聯集：被併段
                // boundary 像素逐一 insert survivor 集合；僅
                // insert 重複（已在 survivor 集合）者才檢查是否
                // 已成 interior，是則移出集合並轉帳 interior
                // 統計；被併段獨有像素不檢查（即使已成 interior
                // 仍留在集合），survivor 獨有像素亦不重查。
                for (int cur : A.boundarySet) {
                    if (!B.boundarySet.insert(cur).second) {
                        int cx = cur % W, cy = cur / W;
                        bool interior = true;
                        for (int d = 0; d < 8; ++d) {
                            int nx = cx + dx8[d], ny = cy + dy8[d];
                            if (nx < 0 || ny < 0 || nx >= W || ny >= H)
                                continue;
                            if (sm.id[(size_t)ny * W + nx] != bestSeg) {
                                interior = false; break;
                            }
                        }
                        if (interior) {
                            B.boundarySet.erase(cur);
                            double v[4]; colorNorm(img.pixels[cur], v);
                            B.stat.n++;
                            B.stat.q += v[0]*v[0] + v[1]*v[1] +
                                        v[2]*v[2] + v[3]*v[3];
                            for (int ch = 0; ch < 4; ++ch) {
                                B.stat.sum[ch] += v[ch];
                                B.Q[ch] += v[ch] * v[ch];
                            }
                        }
                    }
                }
                B.members.insert(B.members.end(),
                                 A.members.begin(), A.members.end());
                A.dead = true;
                A.boundarySet.clear();
                A.members.clear();
                sm.segs[id].total = 0;
                ++merges;
            }
        }
        return merges;
    };
    const int INF = 0x7fffffff;
    const int maxIter = 20;
    auto dbgSegs = [&](const char* stage) {
        if (!std::getenv("VEC_DEBUG_SEG")) return;
        std::vector<char> seen(sm.segs.size(), 0);
        int alive = 0;
        for (int id : sm.id) if (id >= 0 && id < (int)seen.size() && !seen[id]) { seen[id] = 1; alive++; }
        std::fprintf(stderr, "[seg] %s alive=%d\n", stage, alive);
    };
    dbgSegs("enter");
    rebuild(true); // initialize
    for (int iter = 0; iter < maxIter; ++iter) {
        triggerProgressRatio(3, 4, iter, maxIter);
        if (!mergeLoopPass(iter + 1, iter + 1)) break;
    }
    dbgSegs("stage1");
    rebuild(true); // 階段間 rebuild（確定）
    for (int iter = 0; iter < maxIter; ++iter) {
        triggerProgressRatio(7, 4, iter, maxIter);
        if (!mergeLoopPass(iter + 1, INF)) break;
    }
    // audit9 進度 phase 依 SubPixelSegmenter::execute
    // （dll.c L80616-80925）確定：merge 三階段 phase 3/7/8
    // （12 為 use_connected_24 階段，preset 全0 不跑）、
    // beaches phase16 ratio、diagonal 後 17、末 merge phase21、
    // 結束 25。audit8 前誤用 12/16sub0/23/-2。
    for (int iter = 0; iter < maxIter; ++iter) {
        triggerProgressRatio(8, 4, iter, maxIter);
        if (!mergeLoopPass(INF, INF)) break;
    }
    dbgSegs("stage3");
    // splitAndMergeBeaches（段身分版）
    // audit12（dll.c L80143）：beaches 前不 rebuild，用 mergeLoop
    // 留下的持久狀態——interiorCount 為增量值（可能 stale）、
    // 候選像素只取 boundarySet 中仍屬本段者（升冪）；改屬只寫
    // id 圖、不更新段統計（後續 diagonal 後 rebuild 才重算）。
    {
        const double beachLambdaF = ep.beachLambdaF; // audit11 preset 消費者
        for (size_t id = 0; id < rs.size(); ++id) {
            if ((id & 3) == 0)
                triggerProgressRatio(16, 4, (long long)id, (long long)rs.size());
            if (rs[id].dead || rs[id].total == 0 || rs[id].stat.n != 0)
                continue;
            std::vector<int> remaining;
            for (int cur : rs[id].boundarySet)
                if (sm.id[cur] == (int)id) remaining.push_back(cur);
            if (remaining.empty()) continue;
            long axisHits = 0;
            for (int cur : remaining) {
                int cx = cur % W, cy = cur / W;
                auto same = [&](int nx, int ny) {
                    return nx >= 0 && ny >= 0 && nx < W && ny < H &&
                           sm.id[(size_t)ny * W + nx] == (int)id;
                };
                if (same(cx, cy - 1) || same(cx, cy + 1)) axisHits++;
                if (same(cx - 1, cy) || same(cx + 1, cy)) axisHits++;
            }
            if ((double)axisHits / (double)remaining.size() > 1.2) continue;
            while (!remaining.empty()) {
                int moved = 0;
                std::vector<int> keep;
                for (int cur : remaining) {
                    double oldCost = pixelCost(cur, -1, nullptr, nullptr);
                    std::vector<int> ids; std::vector<double> ws;
                    double newCost = pixelCost(cur, (int)id, &ids, &ws);
                    bool done = false;
                    if (!ids.empty() && newCost - oldCost < beachLambdaF) {
                        int best = 0;
                        for (size_t j = 1; j < ws.size(); ++j)
                            if (ws[j] > ws[best]) best = (int)j;
                        sm.id[cur] = ids[best];
                        moved++; done = true;
                    }
                    if (!done) keep.push_back(cur);
                }
                remaining.swap(keep);
                if (!moved) break;
            }
        }
    }
    dbgSegs("beaches");
    diagonalExtrusions(sm.id, img);
    triggerProgress(17, 4, 0);
    rebuild(true);
    for (int iter = 0; iter < maxIter; ++iter) {
        triggerProgressRatio(21, 4, iter, maxIter);
        if (!mergeLoopPass(4, INF)) break;
    }
    rebuild(true); // audit12 execute 末 rebuild(22) 重算 colorF（確定）
    dbgSegs("final");
    triggerProgress(25, 4, 0);
}

// snapColorsToPalette（確定）：跳過 paletteIndex>=0 或 interior<0 者；
// 以 colorF 四通道平方距離找最近 palette（嚴格小於、同距先出現），
// 同時寫 paletteIndex 與 colorF=palette 色。呼叫時機在 SubPixel 後。
void snapSegsToPalette(SegMap& sm, const std::vector<Color>& palette) {
    if (palette.empty()) return;
    for (auto& sg : sm.segs) {
        if (sg.total == 0 || sg.paletteIndex >= 0) continue;
        int best = 0; double bestD = 1e100;
        for (size_t pi = 0; pi < palette.size(); ++pi) {
            double pv[4]; colorNorm(palette[pi], pv);
            double d = pixelCostNormF(sg.colorF, pv);
            if (d < bestD) { bestD = d; best = (int)pi; }
        }
        sg.paletteIndex = best;
        colorNormF(palette[best], sg.colorF);
    }
}

// ---------- VectorImage 共享邊界圖 ----------
// 證據：原版 VectorImage 以節點/邊建模，相鄰色塊共用同一條邊，
// ContourSmoother 在共享邊上平滑、BezierFitter 逐邊擬合，
// 因此色塊之間沒有縫隙、邊緣穩定。本實作照此架構：
//   單位邊（像素邊）→ 節點（度數≠2 的頂點）→ 邊鏈（節點間的點串，兩側標籤固定）
struct Chain {
    std::vector<Point> pts;   // 平滑後點串（起訖為節點，閉環則首尾相接不重複）
    int labelRight = -1;      // 沿 pts 方向行進時右側的標籤（-1=透明/圖外）
    int labelLeft = -1;
    int compRight = -1, compLeft = -1; // audit5 兩側 shape id
    int segRight = -1, segLeft = -1;   // 段身分：兩側 segment id
    bool closed = false;
    std::vector<Segment> segs; // 擬合結果（沿 pts 方向）
    Point fitStart{0, 0};      // segs[0] 的起點
};

Point subP(Point a, Point b) { return {a.x - b.x, a.y - b.y}; }
double dotP(Point a, Point b) { return a.x * b.x + a.y * b.y; }
Point normP(Point a) {
    double l = std::hypot(a.x, a.y);
    return l < 1e-12 ? Point{1, 0} : Point{a.x / l, a.y / l};
}

std::vector<Chain> buildChains(const std::vector<int>& label, int W, int H,
                               const std::vector<int>* pixelShapeId = nullptr,
                               const std::vector<int>* identity = nullptr) {
    auto shp = [&](int x, int y) -> int {
        if (!pixelShapeId || x < 0 || y < 0 || x >= W || y >= H) return -1;
        return (*pixelShapeId)[(size_t)y * W + x];
    };
    auto lab = [&](int x, int y) -> int {
        if (x < 0 || y < 0 || x >= W || y >= H) return -1;
        return label[(size_t)y * W + x];
    };
    auto idn = [&](int x, int y) -> int {
        if (!identity) return lab(x, y);
        if (x < 0 || y < 0 || x >= W || y >= H) return -1;
        return (*identity)[(size_t)y * W + x];
    };
    // 單位邊：水平邊 h(x,y): (x,y)-(x+1,y)，x in [0,W), y in [0,H]
    //         垂直邊 v(x,y): (x,y)-(x,y+1)，x in [0,W], y in [0,H)
    struct Unit { int x1, y1, x2, y2; int right, left; int compRight = -1, compLeft = -1; int segRight = -1, segLeft = -1; bool used = false; };
    std::vector<Unit> units;
    std::unordered_map<long long, std::vector<int>> atVertex;
    auto vkey = [&](int x, int y) { return (long long)y * (W + 1) + x; };
    auto addUnit = [&](int x1, int y1, int x2, int y2, int right, int left,
                       int compRight = -1, int compLeft = -1,
                       int segRight = -1, int segLeft = -1) {
        int id = (int)units.size();
        units.push_back({x1, y1, x2, y2, right, left, compRight, compLeft, segRight, segLeft, false});
        atVertex[vkey(x1, y1)].push_back(id);
        atVertex[vkey(x2, y2)].push_back(id);
    };
    // 水平邊：方向 +x，右側=下方像素，左側=上方像素
    for (int y = 0; y <= H; ++y) for (int x = 0; x < W; ++x) {
        int above = lab(x, y - 1), below = lab(x, y);
        if (idn(x, y - 1) != idn(x, y)) addUnit(x, y, x + 1, y, below, above, shp(x, y), shp(x, y - 1), idn(x, y), idn(x, y - 1));
    }
    // 垂直邊：方向 +y，右側=左方像素，左側=右方像素（y 向下座標）
    for (int y = 0; y < H; ++y) for (int x = 0; x <= W; ++x) {
        int leftPx = lab(x - 1, y), rightPx = lab(x, y);
        if (idn(x - 1, y) != idn(x, y)) addUnit(x, y, x, y + 1, leftPx, rightPx, shp(x - 1, y), shp(x, y), idn(x - 1, y), idn(x, y));
    }
    auto degree = [&](int x, int y) {
        auto it = atVertex.find(vkey(x, y));
        return it == atVertex.end() ? 0 : (int)it->second.size();
    };
    std::vector<Chain> chains;
    // 從節點出發走邊鏈；無節點的閉環另外處理
    for (int startId = 0; startId < (int)units.size(); ++startId) {
        if (units[startId].used) continue;
        // 找鏈的起點：往回走到節點或回到起點
        // 簡化：若單位邊兩端都不是節點，先跳過，等閉環階段處理
        bool aNode = degree(units[startId].x1, units[startId].y1) != 2;
        bool bNode = degree(units[startId].x2, units[startId].y2) != 2;
        if (!aNode && !bNode) continue;
        // 方向：從節點端出發
        int cur = startId;
        int cx, cy;
        bool forward;
        if (aNode) { cx = units[cur].x1; cy = units[cur].y1; forward = true; }
        else { cx = units[cur].x2; cy = units[cur].y2; forward = false; }
        Chain chain;
        chain.pts.push_back({(double)cx, (double)cy});
        while (true) {
            units[cur].used = true;
            const Unit& u = units[cur];
            int nx = forward ? u.x2 : u.x1;
            int ny = forward ? u.y2 : u.y1;
            if (chain.pts.size() == 1) {
                chain.labelRight = forward ? u.right : u.left;
                chain.labelLeft = forward ? u.left : u.right;
                chain.compRight = forward ? u.compRight : u.compLeft;
                chain.compLeft = forward ? u.compLeft : u.compRight;
                chain.segRight = forward ? u.segRight : u.segLeft;
                chain.segLeft = forward ? u.segLeft : u.segRight;
            }
            chain.pts.push_back({(double)nx, (double)ny});
            if (degree(nx, ny) != 2) break; // 到達節點
            int next = -1;
            for (int cand : atVertex[vkey(nx, ny)])
                if (cand != cur && !units[cand].used) { next = cand; break; }
            if (next < 0) break;
            forward = (units[next].x1 == nx && units[next].y1 == ny);
            cur = next;
        }
        if (chain.pts.size() >= 2) chains.push_back(std::move(chain));
    }
    // 閉環（整圈度數皆為 2）
    for (int startId = 0; startId < (int)units.size(); ++startId) {
        if (units[startId].used) continue;
        Chain chain;
        chain.closed = true;
        int cur = startId;
        int cx = units[cur].x1, cy = units[cur].y1;
        bool forward = true;
        while (true) {
            units[cur].used = true;
            const Unit& u = units[cur];
            if (chain.pts.empty()) {
                chain.labelRight = forward ? u.right : u.left;
                chain.labelLeft = forward ? u.left : u.right;
                chain.compRight = forward ? u.compRight : u.compLeft;
                chain.compLeft = forward ? u.compLeft : u.compRight;
                chain.segRight = forward ? u.segRight : u.segLeft;
                chain.segLeft = forward ? u.segLeft : u.segRight;
            }
            chain.pts.push_back({(double)cx, (double)cy});
            int nx = forward ? u.x2 : u.x1;
            int ny = forward ? u.y2 : u.y1;
            int next = -1;
            for (int cand : atVertex[vkey(nx, ny)])
                if (cand != cur && !units[cand].used) { next = cand; break; }
            if (next < 0) break;
            forward = (units[next].x1 == nx && units[next].y1 == ny);
            cx = nx; cy = ny; cur = next;
        }
        if (chain.pts.size() >= 4) chains.push_back(std::move(chain));
    }
    return chains;
}

// ---------- Optimizer::doCG（絕對證據 Part3 §3） ----------
// Fletcher-Reeves beta、quadratic 線搜尋（eps 夾制 max_step=0.3、
// 三點二次極小、eps 衰減 0.5）、knockOut 條件、無梯度範數收斂。
// 殘餘：blind/seeing（line_search_type=5，部分 preset phase2）未啟用，
// 本實作 type=0 quadratic（preset 三 phase 多為 0）。
struct CGSettings {
    int maxIter = 50, minIter = 10, knockOut = 5, restart = 1000;
    double maxStep = 0.3, minEps = 1e-6, maxEps = 0.01;
    double relTol = 1e-5, absTol = 1e-5, quadRelTol = 0.001;
    int quadMaxIter = 1;
    int lineType = 0;              // 5=blind/seeing（logo_aa 三 phase，確定）
    int blindSteps = 50, seeingSteps = 2;
    double blindBlend = 0.5, stepFraction = 0.1;
    bool useEpsFromStep = true;
};
using EnergyGradFn = std::function<double(const std::vector<double>&, std::vector<double>*)>;
// Optimizer 物件狀態（audit2 B#25/#27）：learnedStep 與 knockCount 屬
// Optimizer 物件，建構清零、跨 phase 保留、initializeRun 不重設；
// 不跨圖/跨物件共用（Bezier 為另一 Optimizer，其 CG 已刪除見 C#76）。
struct OptimizerState {
    double learnedStep = 0;
    int knockCount = 0;
};
// Optimizer::doCG（residual-optimizer-classifier.md 絕對證據）
// Fletcher-Reeves、quadratic 線搜尋、type=5 blind/seeing、knockOut 單調基準。
// clampFn：afterMove 每 move（含試探步）clamp edge/margin 節點（B#42/#146）
// endOfIteration 回呼（audit4 B#82）：line search 後、knock 判定前呼叫；
// 可改 f/fPrev（resetBestYet）與 d（forceCGReset 時 d=-g_old，beta 之後
// 仍照常計算，故 d_new = beta*(-g_old) - g_new，與原版時序一致）
using EndOfIterationFn = std::function<void(int, const std::vector<double>&,
    double&, double&, std::vector<double>&, const std::vector<double>&)>;
double doCG(std::vector<double>& x, const EnergyGradFn& fg, const CGSettings& cs,
            OptimizerState& opt,
            const std::function<void(std::vector<double>&)>& clampFn = nullptr,
            const EndOfIterationFn& endOfIteration = nullptr) {
    int n = (int)x.size();
    if (!n) return 0; // 原版 exit，函式庫層改回傳（明示偏離）
    std::vector<double> g(n), d(n);
    if (clampFn) clampFn(x);
    // 初始 f 與梯度分開求值（audit2 B#22）：先 findPotential 存 f，再梯度
    double f = fg(x, nullptr);
    fg(x, &g);
    for (int i = 0; i < n; ++i) d[i] = -g[i];
    double ggOld = 0; for (double v : g) ggOld += v * v;
    double eps = cs.maxEps;
    int counter = 0;
    int period = cs.blindSteps + cs.seeingSteps;
    double fPrev = f; // 初始化推定（報告未明寫）
    auto evalAt = [&](const std::vector<double>& base, double t) {
        std::vector<double> xt(n);
        for (int i = 0; i < n; ++i) xt[i] = base[i] + t * d[i];
        if (clampFn) clampFn(xt); // 試探步亦 afterMove clamp（B#42）
        return fg(xt, nullptr);
    };
    // quadratic 線搜尋，回傳 totalStep，更新 x/f/eps
    std::function<double(int,bool)> quadratic = [&](int iter, bool updateLearned) -> double {
        double maxD = 0; for (double v : d) maxD = std::max(maxD, std::fabs(v));
        if (cs.maxStep > 0 && maxD * eps > cs.maxStep) eps = cs.maxStep / maxD;
        double epsEntry = eps;
        double totalStep = 0;
        for (int sub = 0; sub < std::max(1, cs.quadMaxIter); ++sub) {
            std::vector<double> base = x;
            double f0 = f, f1 = evalAt(base, eps), f2 = evalAt(base, 2 * eps);
            double bestT = 0, bestF = f0;
            if (f1 < bestF) { bestF = f1; bestT = eps; }
            if (f2 < bestF) { bestF = f2; bestT = 2 * eps; }
            double a = (f2 - 2 * f1 + f0) / (2 * eps * eps);
            if (a > 0) {
                double delta = -(((f2 - f0) / (2 * eps)) + 2 * eps * a) / (2 * a);
                if (cs.maxStep > 0 && std::fabs(delta) * maxD > cs.maxStep)
                    delta = std::copysign(cs.maxStep / maxD, delta);
                if (delta != 0) {
                    double fq = evalAt(base, 2 * eps + delta);
                    if (fq < bestF) { bestF = fq; bestT = 2 * eps + delta; }
                }
            }
            for (int i = 0; i < n; ++i) x[i] = base[i] + bestT * d[i];
            if (clampFn) clampFn(x);
            f = fg(x, nullptr);
            totalStep += bestT;
            eps = std::min(cs.maxEps, std::max(cs.minEps, eps * 0.5));
            if (!(f0 != 0 && (f0 - bestF) / f0 > cs.quadRelTol)) break;
        }
        if (cs.useEpsFromStep)
            eps = std::max(cs.minEps, std::min(cs.maxEps, std::fabs(totalStep) * cs.stepFraction));
        else eps = epsEntry;
        // learned 只在 blind/seeing 路徑的 quadratic 輪更新（audit2 B#45）；
        // type0 等路徑不更新
        if (updateLearned) {
            if (iter == 0) opt.learnedStep = totalStep;
            else opt.learnedStep = (1 - cs.blindBlend) * opt.learnedStep + cs.blindBlend * totalStep;
        }
        return totalStep;
    };
    for (int iter = 0; iter < cs.maxIter; ++iter) {
        if (cs.lineType == 5 && period > 0) {
            counter %= period;
            if (counter < cs.seeingSteps) {
                quadratic(iter, true);
                counter += 1;
            } else {
                std::vector<double> saved = x;
                double fOld = f;
                double maxD = 0; for (double v : d) maxD = std::max(maxD, std::fabs(v));
                double step = opt.learnedStep;
                if (cs.maxStep > 0 && std::fabs(step) * maxD > cs.maxStep)
                    step = std::copysign(cs.maxStep / maxD, step);
                step *= 0.8; // 硬編碼（確定），先夾後乘
                for (int i = 0; i < n; ++i) x[i] += step * d[i];
                if (clampFn) clampFn(x);
                double fNew = fg(x, nullptr);
                if (!std::isfinite(fNew) || fNew > fOld) { // 嚴格大於失敗（確定）；audit5防護:非有限亦回退
                    x = saved; f = fOld;
                    counter = 0;
                    quadratic(iter, true);
                    counter = 1;
                } else {
                    f = fNew;
                    counter += 1;
                }
            }
        } else if (cs.lineType == 3 || cs.lineType == 4) {
            // 回傳 0 不動（確定）
        } else if (cs.lineType == 1) {
            // type1 原版 assert 中止（audit2 B#39）；安全處理：不動、
            // 不落入 quadratic（preset 無此型別）
        } else if (cs.lineType == 2) {
            // type2：quadratic 後回傳效果（f 變化）為 0 時原版走
            // backtrack 中止（B#39）；安全處理：效果 0 即結束 CG
            double fBefore = f;
            quadratic(iter, false);
            if (f == fBefore) break;
        } else {
            quadratic(iter, false); // type 0/負/>5
        }
        if (endOfIteration) endOfIteration(iter, x, f, fPrev, d, g);
        double fNew = f;
        double absImprove = fPrev - fNew;
        double relImprove = fPrev > 0 ? absImprove / fPrev : 0;
        bool good = relImprove >= cs.relTol && (absImprove >= cs.absTol || absImprove < 0);
        opt.knockCount = good ? 0 : opt.knockCount + 1; // 跨 phase 保留（B#27）
        if (opt.knockCount > cs.knockOut && iter > cs.minIter) break;
        f = fg(x, &g);
        double ggNew = 0; for (double v : g) ggNew += v * v;
        double beta = (ggOld < 1e-30 || !std::isfinite(ggNew)) ? 0 : ggNew / ggOld; // audit5防護
        double dg = 0;
        for (int i = 0; i < n; ++i) { d[i] = beta * d[i] - g[i]; dg += d[i] * g[i]; }
        if (-dg <= 0 || (cs.restart > 0 && iter % cs.restart == 0))
            for (int i = 0; i < n; ++i) d[i] = -g[i];
        ggOld = ggNew;
        fPrev = std::min(fNew, fPrev);
    }
    return fg(x, nullptr);
}

// ---------- ContourSmoother ----------
// ContourSmoother 全域最佳化（絕對證據 Part1 §1-2、Part3 §3-4）
//  E = prior_strength[phase] × Σ angular prior
//    + prior_strength × air_pressure(5) × Σ_{area<=7 region} (area-target)²
//    + measurement（type1 logo_aa: GenerativeModel 0.5·Σ(rendered-observed)²；
//                   type0: Σ|moved|²）
//  length_barrier 無消費者，不實作（確定）。
//  殘餘推定：air target=原始像素數；GM coverage 為 crumb 光柵化 +
//  解析梯度（audit4）；puncture 命中跳後續 phase prior（節點自由）；
//  anti-inversion 依 endOfIteration 排程啟用（偵測為嚴格交叉近似）。
bool punctureDecision(const double f[21]) {
    // 硬編碼決策樹（確定，常數 .rdata 驗證）
    double C = f[6], S = f[0], M = f[15], m = f[16], T = f[2], F = f[8];
    // audit3 B#87/#88：外層門檻在先（isProbablyPuncturedNode 證據）
    if (C >= 0.611194) {
        if (M >= 0.5) {
            if (!(m < 0.097537)) return false;
            if (C < 1.42496 && T >= 0.122841 && S >= 0.445642) return F < 0.0046405;
            return true;
        }
        return C >= 1.72002;
    }
    if (!(C >= 0.282594 && S < 0.322933)) return false;
    if (S >= 0.0286571 && C < 0.483023) return T < 0.00209524;
    return true;
}

// GenerativeModel crumb 光柵化（residual-gm-air.md 絕對證據）
// Crumb 40B 概念結構、DDA 網格穿越、closePixel 角點插入、coverage 鞋帶
// 絕對座標 float 無 clamp、壞像素排除（負 coverage 且節點>=5 / 總和偏離>0.001）
// 偏離標明：region 以 palette label 代表（原版逐 segment 環）；parent
// （region+72）audit9 機器碼坐實為死欄位：全 DLL 對 +0x48 的 dword
// 寫入僅 buildRegions 初始化 -1（0x36c9aaae5）與無關物件
// （CoOccurrenceMatrix/ImageClassification palette mode），無索引
// 定址寫入；故 island 修正恆為 no-op，不另實作；
// 梯度依 findPixelGradient/computePartialGradients 證據（audit4），
// 端點以 chain 點索引參照（原版 node 索引）。
// flaggedRegs：壞像素片段 region 與總轉角異常 region 記入待查集合
// （原版 GM+288，checkFlaggedRegionsForInversions 消費）。
// addGrad(chain, pointIdx, gx, gy)：解析梯度分發（nullptr 時只算能量）
struct Crumb {
    int flags = 0; int id = 0; int reg = -1; int seq = 0;
    int chain = -1; int segCount = 0; // checkInsert 排除條件用（B#106）
    int idxA = -1, idxB = -1, idxNext = -1; // 遍歷方向邊端點/次一點
    float x = 0, y = 0, s = -1, angle = 0;
};
double gmCrumbEnergy(const std::vector<Chain>& chains,
                     const std::function<Point(int,int)>& ptAt,
                     const std::vector<Color>& palette, const Image& img,
                     const std::vector<int>& label,
                     const std::vector<int>* segPalette = nullptr,
                     std::set<int>* flaggedRegs = nullptr,
                     const std::function<void(int,int,double,double)>& addGrad = nullptr) {
    int W = img.width, H = img.height;
    auto regColor = [&](int reg, double col[4]) -> bool {
        int pi = segPalette ? (reg >= 0 && reg < (int)segPalette->size() ? (*segPalette)[reg] : -1) : reg;
        if (pi < 0 || pi >= (int)palette.size()) return false;
        colorNorm(palette[pi], col);
        return true;
    };
    std::vector<std::vector<Crumb>> cells((size_t)W * H);
    // audit4 B#100/#101：s 由旗標 bit8(v) 分支、座標 exact 相等判定，
    // double 計算後存 float；NW 角 s=4（非 0），NE=1、SE=2、SW=3
    auto sParam = [](int i, int j, double x, double y, int flags) -> float {
        if (!(flags & 1)) return -1;
        if (flags & 0x100) { // 垂直格線
            double dy = y - j;
            return (float)(x == (double)i ? 4.0 - dy : 1.0 + dy);
        }
        double dx = x - i; // 水平格線
        return (float)(y == (double)j ? dx : 3.0 - dx);
    };
    int dropSeq = 0;
    // audit4 B#100/#101/#106：起訖旗標以座標 exact 等於 floor 判定；
    // DDA 以格線座標狀態推進（bx/by 為目前交點座標，下一格線由其
    // floor/ceil 推導），無 epsilon 守衛、不重複同一穿越
    std::function<void(Point,Point,int,int,float,int,int,int,int,int)> dropEdge =
    [&](Point p0, Point p1, int reg, int id, float angle, int chainIdx,
        int segCount, int idxA, int idxB, int idxNext) {
        if (reg < 0) return;
        ++dropSeq;
        double dx = p1.x - p0.x, dy = p1.y - p0.y;
        auto push = [&](int i, int j, Point pt, int flags) {
            if (i < 0 || j < 0 || i >= W || j >= H) return; // 越界丟棄（確定）
            Crumb c; c.flags = flags; c.id = id; c.reg = reg; c.seq = dropSeq;
            c.chain = chainIdx; c.segCount = segCount;
            c.idxA = idxA; c.idxB = idxB; c.idxNext = idxNext;
            c.x = (float)pt.x; c.y = (float)pt.y; c.angle = angle;
            c.s = sParam(i, j, pt.x, pt.y, flags);
            cells[(size_t)j * W + i].push_back(c);
        };
        auto onGrid = [](double v) { return v == std::floor(v); };
        // 起點必投：格線上且方向為負時該軸像素 -1
        {
            int i = (int)std::floor(p0.x), j = (int)std::floor(p0.y);
            bool onV = onGrid(p0.x), onH = onGrid(p0.y);
            int fl = 4;
            if (onV && onH) { fl = 391; if (dx < 0) i--; if (dy < 0) j--; }
            else if (onV) { fl = 261; if (dx < 0) i--; }
            else if (onH) { fl = 133; if (dy < 0) j--; }
            push(i, j, p0, fl);
        }
        // DDA 步進：tx/ty 哨兵 2.0，皆 >=1 結束；ty>tx 垂直、否則水平
        double bx = p0.x, by = p0.y;
        for (int guard = 0; guard < 100000; ++guard) {
            double tx = 2.0, ty = 2.0, nextBx = bx, nextBy = by;
            if (dx > 0) { nextBx = std::floor(bx) + 1; tx = (nextBx - p0.x) / dx; }
            else if (dx < 0) { nextBx = std::ceil(bx) - 1; tx = (nextBx - p0.x) / dx; }
            if (dy > 0) { nextBy = std::floor(by) + 1; ty = (nextBy - p0.y) / dy; }
            else if (dy < 0) { nextBy = std::ceil(by) - 1; ty = (nextBy - p0.y) / dy; }
            if (tx >= 1.0 && ty >= 1.0) break;
            Point cur;
            int fl;
            if (ty > tx) { // 垂直格線
                cur = {nextBx, p0.y + dy * tx};
                by = cur.y; bx = nextBx;
                fl = 257;
            } else { // 水平格線（平手亦此分支，角點另判）
                cur = {p0.x + dx * ty, nextBy};
                bx = cur.x; by = nextBy;
                fl = 129;
            }
            // 像素索引為 trunc（原版 (int) 轉換，非 floor）
            int i = (int)cur.x, j = (int)cur.y;
            if (cur.x == (double)i && cur.y == (double)j) {
                push(i, j, cur, 387); push(i - 1, j, cur, 387);
                push(i, j - 1, cur, 387); push(i - 1, j - 1, cur, 387);
            } else if (fl == 257) {
                push(i, j, cur, fl); push(i - 1, j, cur, fl);
            } else {
                push(i, j, cur, fl); push(i, j - 1, cur, fl);
            }
        }
        // 終點僅格線投：像素 trunc，格線軸方向為正時 -1，旗標 +0x10
        {
            bool onV = onGrid(p1.x), onH = onGrid(p1.y);
            if (onV || onH) {
                int i = (int)p1.x, j = (int)p1.y;
                int fl;
                if (onV && onH) { fl = 407; if (dx > 0) i--; if (dy > 0) j--; }
                else if (onV) { fl = 277; if (dx > 0) i--; }
                else { fl = 149; if (dy > 0) j--; }
                push(i, j, p1, fl);
            }
        }
    };
    // 逐 chain 兩側投放。audit4 B#111 更正：原版每 region 邊只投一次
    // （迴圈 v24=n 時只累積總轉角、跳過投放），無邊0雙投。
    // 右側沿 chain 方向、左側逆序遍歷（id/累積轉角皆以遍歷序計），
    // 使 insertCorners 的 id 比較與轉角差符號對兩側皆成立。
    for (size_t ci = 0; ci < chains.size(); ++ci) {
        int n = (int)chains[ci].pts.size();
        int segCount = chains[ci].closed ? n : n - 1;
        if (segCount <= 0) continue;
        std::vector<double> ang(segCount), cum(segCount);
        for (int i = 0; i < segCount; ++i) {
            Point a = ptAt((int)ci, i), b = ptAt((int)ci, (i + 1) % n);
            ang[i] = std::atan2(b.y - a.y, b.x - a.x);
            if (i == 0) { cum[i] = 0; continue; }
            double d = ang[i] - ang[i - 1];
            while (d > PI) d -= 2 * PI;
            while (d < -PI) d += 2 * PI; // audit3 B#113 d=-pi 保留
            cum[i] = cum[i - 1] + d;
        }
        // 總轉角檢查（audit4 B#135）：閉環才有完整環；與 +-2pi 差
        // >0.001 記入待查集合（能量不受影響）。內側 label 依總轉角
        // 符號判定，近 0（自交）兩側皆記——chain 架構映射，見報告
        if (chains[ci].closed && flaggedRegs) {
            double d = ang[0] - ang[segCount - 1];
            while (d > PI) d -= 2 * PI;
            while (d < -PI) d += 2 * PI;
            double total = cum[segCount - 1] + d;
            if (std::fabs(std::fabs(total) - 2 * PI) > 0.001) {
                if (total > 0.001) {
                    if (chains[ci].labelRight >= 0) flaggedRegs->insert(chains[ci].segRight >= 0 ? chains[ci].segRight : chains[ci].labelRight);
                } else if (total < -0.001) {
                    if (chains[ci].labelLeft >= 0) flaggedRegs->insert(chains[ci].segLeft >= 0 ? chains[ci].segLeft : chains[ci].labelLeft);
                } else {
                    if (chains[ci].labelRight >= 0) flaggedRegs->insert(chains[ci].segRight >= 0 ? chains[ci].segRight : chains[ci].labelRight);
                    if (chains[ci].labelLeft >= 0) flaggedRegs->insert(chains[ci].segLeft >= 0 ? chains[ci].segLeft : chains[ci].labelLeft);
                }
            }
        }
        for (int i = 0; i < segCount; ++i) {
            int ib = (i + 1) % n;
            int iNext = chains[ci].closed ? (i + 2) % n
                        : (i + 2 < n ? i + 2 : -1);
            Point a = ptAt((int)ci, i), b = ptAt((int)ci, ib);
            dropEdge(a, b, chains[ci].segRight >= 0 ? chains[ci].segRight : chains[ci].labelRight, i, (float)cum[i],
                     (int)ci, segCount, i, ib, iNext);
        }
        // 左側逆序：遍歷序 id 與累積轉角（起點 segCount-1 為 0）
        double cumL = 0;
        for (int k = 0; k < segCount; ++k) {
            int i = segCount - 1 - k;
            int ib = (i + 1) % n;
            int iPrev = chains[ci].closed ? (i + n - 1) % n
                        : (i - 1 >= 0 ? i - 1 : -1);
            if (k > 0) {
                double d = (ang[i] + PI) - (ang[i + 1] + PI);
                while (d > PI) d -= 2 * PI;
                while (d < -PI) d += 2 * PI;
                cumL += d;
            }
            Point a = ptAt((int)ci, i), b = ptAt((int)ci, ib);
            dropEdge(b, a, chains[ci].segLeft >= 0 ? chains[ci].segLeft : chains[ci].labelLeft, k, (float)cumL,
                     (int)ci, segCount, ib, i, iPrev);
        }
    }
    // region 節點數（壞像素判定）
    std::vector<int> regNodes(segPalette ? segPalette->size() : palette.size(), 0);
    for (auto& ch : chains) {
        int rr = ch.segRight >= 0 ? ch.segRight : ch.labelRight;
        int rl = ch.segLeft >= 0 ? ch.segLeft : ch.labelLeft;
        if (rr >= 0 && rr < (int)regNodes.size()) regNodes[rr] += (int)ch.pts.size();
        if (rl >= 0 && rl < (int)regNodes.size()) regNodes[rl] += (int)ch.pts.size();
    }
    double E = 0;
    for (int j = 0; j < H; ++j) for (int i = 0; i < W; ++i) {
        size_t idx = (size_t)j * W + i;
        double obs[4]; colorNorm(img.at(i, j), obs);
        auto& cell = cells[idx];
        if (cell.empty()) {
            // audit16：無 crumb 像素 rendered = setup 預填的 region 色
            // （dll.c L39766，segment getColorUc；residual-gm-air §1.6）。
            // label 為 identity 圖（segment id），須經 segPalette 映射，
            // 不可直接當 palette 索引（舊版段 id 超界時 hard=0，
            // meas 能量膨脹百倍、CG knock 判定失真欠平滑）。
            int l = label[idx];
            int pi = segPalette ? (l >= 0 && l < (int)segPalette->size() ? (*segPalette)[l] : -1) : l;
            double hard[4] = {0,0,0,0};
            if (pi >= 0 && pi < (int)palette.size()) colorNorm(palette[pi], hard);
            for (int ch = 0; ch < 4; ++ch) { double d = hard[ch] - obs[ch]; E += 0.5 * d * d; }
            continue;
        }
        // closePixel + cleanOutTwoCrumbRegions + computePixelColor
        // audit4 B#120 更正：單顆 run 無相鄰對，closePixel 不插角、
        // cleanOut 刪除；成對 run 先插角（checkInsert 逐對 +
        // checkClose 尾接首），插完長度<=2 的非尾 run 刪除，
        // 尾 run 長度 2 保留（原版 cleanOut 尾段判定）、長度 1 刪除
        double rendered[4] = {0,0,0,0};
        double sumCov = 0;
        bool negBad = false;
        std::vector<std::pair<int, std::vector<Crumb>>> runs;
        for (auto& c : cell) {
            if (runs.empty() || runs.back().first != c.reg)
                runs.push_back({c.reg, {}});
            runs.back().second.push_back(c);
        }
        // 插角後保留的片段（供 coverage 與梯度共用同一鏈序）
        std::vector<std::pair<int, std::vector<Crumb>>> fragList;
        for (size_t ri = 0; ri < runs.size(); ++ri) {
            auto& crumbs = runs[ri].second;
            std::vector<Crumb> closed;
            if (crumbs.size() >= 2) {
                auto insertCorners = [&](const Crumb& cur, const Crumb& nxt) {
                    float s0 = cur.s, s1 = nxt.s;
                    double dAng = (double)(nxt.angle - cur.angle);
                    if (cur.id > nxt.id) dAng += 2 * PI;
                    auto cornerCrumb = [&](int cs) {
                        int corner = ((cs % 4) + 4) % 4;
                        Crumb c;
                        c.flags = 395; c.id = -2; c.reg = cur.reg;
                        c.x = (float)(i + (corner == 1 || corner == 2 ? 1 : 0));
                        c.y = (float)(j + (corner == 2 || corner == 3 ? 1 : 0));
                        c.s = (float)corner; c.angle = 0;
                        closed.push_back(c);
                    };
                    if (dAng >= 0) {
                        float hi = std::ceil(s1) + (s0 > s1 ? 4 : 0);
                        for (int cs = (int)std::floor(s0) + 1; cs < (int)hi; ++cs)
                            cornerCrumb(cs);
                    } else {
                        float lo = std::floor(s1) - (s1 > s0 ? 4 : 0);
                        for (int cs = (int)std::ceil(s0) - 1; cs > (int)lo; --cs)
                            cornerCrumb(cs);
                    }
                };
                for (size_t k = 0; k + 1 < crumbs.size(); ++k) {
                    closed.push_back(crumbs[k]);
                    const Crumb& cur = crumbs[k];
                    const Crumb& nxt = crumbs[k + 1];
                    // checkInsertCornerNodes：雙 E 才插；排除同 segment、
                    // 相鄰 segment 且 s 同、雙 C 且同 x 或同 y。
                    // audit4 B#122：原版以 region 環 id 判定，我方 id 為
                    // chain 遍歷序，須加 chain 身分才等價（見報告）
                    if (!((cur.flags & 1) && (nxt.flags & 1))) continue;
                    if (cur.chain == nxt.chain && cur.id == nxt.id) continue;
                    if (cur.chain == nxt.chain && cur.segCount > 0 &&
                        (cur.id + 1) % cur.segCount == nxt.id && cur.s == nxt.s) continue;
                    if ((cur.flags & 2) && (nxt.flags & 2) &&
                        (cur.x == nxt.x || cur.y == nxt.y)) continue;
                    insertCorners(cur, nxt);
                }
                closed.push_back(crumbs.back());
                // checkCloseRegion：尾首雙 E、非相鄰 segment 且 s 同
                const Crumb& last = crumbs.back();
                const Crumb& first = crumbs.front();
                if ((last.flags & 1) && (first.flags & 1) &&
                    !(last.chain == first.chain && last.segCount > 0 &&
                      (last.id + 1) % last.segCount == first.id && last.s == first.s))
                    insertCorners(last, first);
            } else {
                closed = crumbs;
            }
            bool isTail = ri + 1 == runs.size();
            if (closed.size() > 2 || (isTail && closed.size() == 2))
                fragList.push_back({runs[ri].first, std::move(closed)});
        }
        for (auto& kv : fragList) {
            auto& poly = kv.second;
            float cov = 0;
            for (size_t k = 0; k < poly.size(); ++k) {
                const Crumb& a = poly[k];
                const Crumb& b = poly[(k + 1) % poly.size()];
                cov += a.x * b.y - b.x * a.y;
            }
            cov *= 0.5f; // 有號無 clamp（確定）
            int reg = kv.first;
            if (cov < 0 && reg >= 0 && reg < (int)regNodes.size() && regNodes[reg] >= 5)
                negBad = true;
            sumCov += cov;
            {
                double col[4];
                if (regColor(reg, col))
                    for (int ch = 0; ch < 4; ++ch) rendered[ch] += cov * col[ch];
            }
        }
        // 壞像素：負 coverage 且節點>=5，或總和偏離>0.001（island
        // 修正 parent=-1 時為 no-op，audit4）；片段>10 原版 assert，
        // 我方標壞像素。壞像素貢獻 0、片段 region 記入待查集合、
        // 梯度跳過（原版清鏈）
        bool bad = negBad || std::fabs(sumCov - 1.0) > 0.001 || fragList.size() > 10;
        if (bad) {
            if (flaggedRegs)
                for (auto& kv : fragList)
                    if (kv.first >= 0) flaggedRegs->insert(kv.first);
            continue;
        }
        for (int ch = 0; ch < 4; ++ch) { double d = rendered[ch] - obs[ch]; E += 0.5 * d * d; }
        // findPixelGradient（audit4）：逐 crumb 對（cur, next 或 run 首）
        // 純量 s=0.5*sum_c color_reg[c]*(rendered-obs)[c]（parent=-1）；
        // E crumb 以 computePartialGradients 分發至邊兩端，非 E crumb
        // 分發至邊起點；插入角 id=-2 不分發但作對方座標
        if (addGrad) {
            double resid[4];
            for (int ch = 0; ch < 4; ++ch) resid[ch] = rendered[ch] - obs[ch];
            auto contrib = [&](const Crumb& c, const Crumb& other,
                               double sign, double scalar) {
                if (c.id < 0 || c.chain < 0) return;
                int e0 = c.idxA, e1 = c.idxB;
                if (c.flags & 0x10) { e0 = c.idxB; e1 = c.idxNext; }
                if (e0 < 0) return;
                if (!(c.flags & 1)) {
                    addGrad(c.chain, e0, sign * scalar * other.y,
                            -sign * scalar * other.x);
                    return;
                }
                if (e1 < 0) return;
                Point p0 = ptAt(c.chain, e0), p1 = ptAt(c.chain, e1);
                int axis;
                double coeff;
                if (((c.flags & 0x80) || p0.x == p1.x) && p0.y != p1.y) {
                    axis = 0; coeff = sign * other.y;
                } else {
                    axis = 1; coeff = -sign * other.x;
                }
                int oth = 1 - axis;
                double cPt[2] = {c.x, c.y};
                double q0[2] = {p0.x, p0.y}, q1[2] = {p1.x, p1.y};
                double denom = q0[oth] - q1[oth];
                // audit5/16 防護（明示偏離，原版無守衛）：denom 為邊投影長，
                // 節點塌縮時 denom→0 使梯度量測達 8e10、CG learned=0 卡死；
                // |denom|<1e-3px 跳過該 contrib（敏感度見 audit16 報告）
                if (std::fabs(denom) < 0.001 || !std::isfinite(denom)) return;
                double t = (cPt[oth] - q1[oth]) / denom;
                double u = (q0[axis] - q1[axis]) / denom;
                double out0[2], out1[2];
                out0[axis] = t; out0[oth] = -u * t;
                out1[axis] = 1 - t; out1[oth] = -u * (1 - t);
                double cs = coeff * scalar;
                addGrad(c.chain, e0, cs * out0[0], cs * out0[1]);
                addGrad(c.chain, e1, cs * out1[0], cs * out1[1]);
            };
            for (auto& kv : fragList) {
                int reg = kv.first;
                double col[4];
                if (!regColor(reg, col)) continue;
                double scalar = 0;
                for (int ch = 0; ch < 4; ++ch) scalar += col[ch] * resid[ch];
                scalar *= 0.5;
                auto& poly = kv.second;
                for (size_t k = 0; k < poly.size(); ++k) {
                    const Crumb& cur = poly[k];
                    const Crumb& nxt = poly[(k + 1) % poly.size()];
                    contrib(cur, nxt, 1.0, scalar);
                    contrib(nxt, cur, -1.0, scalar);
                }
            }
        }
    }
    return E;
}

void smoothAllChains(std::vector<Chain>& chains, const std::vector<int>& label,
                     const std::vector<Color>& palette, const Image& img,
                     const Settings& st,
                     const std::vector<int>* segPalette = nullptr) {
    // label 為 identity 圖（段身分版=segment id；編輯重建=palette label）
    // 無全域 smooth 門檻（audit2 B#121）：phase 以 is_enabled 逐一開關
    // 變數：每條 chain 的內部點（閉環全部點）＋開鏈端點。
    // audit14 絕對證據（dll.c L13480-13710 findPotential 逐 region 環
    // 逐節點 k，鄰點 (k-1)%n/(k+1)%n；node 48B 全域共享，residual-
    // gm-air §2.3/2.4）：junction 節點是共享可動變數（edge/margin
    // 由 clampAfterMove 釘/夾），且是各 region 環 prior triple 的
    // 中心。先前端點固定且無 triple 為 chain 模型偏離。改：同座標
    // 開鏈端點共用同一變數（varCopies 記錄全部副本，寫回全副本）。
    // audit15：junction triple 不是逐扇區 wedge，而是逐 region
    // 外環 triple（見下方 antiLoops 外環模型說明）。
    struct VarRef { int chain, idx; };
    std::vector<VarRef> vars;
    std::vector<std::vector<VarRef>> varCopies;
    std::vector<std::vector<int>> varId(chains.size());
    std::unordered_map<long long, int> endpointVar;
    for (size_t ci = 0; ci < chains.size(); ++ci) {
        int n = (int)chains[ci].pts.size();
        varId[ci].assign(n, -1);
        for (int i = 0; i < n; ++i) {
            if (!chains[ci].closed && (i == 0 || i == n - 1)) {
                Point p = chains[ci].pts[i];
                long long key = (llround(p.x) + 100000) * 1000000LL +
                                (llround(p.y) + 100000);
                auto it = endpointVar.find(key);
                int vid;
                if (it == endpointVar.end()) {
                    vid = (int)vars.size();
                    endpointVar[key] = vid;
                    vars.push_back({(int)ci, i});
                    varCopies.push_back({});
                } else vid = it->second;
                varId[ci][i] = vid;
                varCopies[vid].push_back({(int)ci, i});
                continue;
            }
            varId[ci][i] = (int)vars.size();
            vars.push_back({(int)ci, i});
            varCopies.push_back({{(int)ci, i}});
        }
    }
    if (vars.empty()) return;
    std::vector<double> x(vars.size() * 2), orig(vars.size() * 2);
    for (size_t i = 0; i < vars.size(); ++i) {
        Point pt = chains[vars[i].chain].pts[vars[i].idx];
        x[i*2] = orig[i*2] = pt.x; x[i*2+1] = orig[i*2+1] = pt.y;
    }
    std::vector<char> fixed(vars.size(), 0);
    auto pointAt = [&](const std::vector<double>& xv, int ci, int idx) -> Point {
        int vid = varId[ci][idx];
        if (vid >= 0) return {xv[vid*2], xv[vid*2+1]};
        return chains[ci].pts[idx];
    };
    // air region = 連通 component，target=原始像素數（確定）
    struct AirRegion { int label; int pixelCount; };
    std::vector<AirRegion> airRegions;
    std::vector<int> compMap(label.size(), -1);
    {
        std::vector<int>& comp = compMap;
        std::vector<int> stack;
        const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1};
        for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) {
            size_t i = (size_t)y * img.width + x;
            if (label[i] < 0 || comp[i] >= 0) continue;
            int id = (int)airRegions.size();
            airRegions.push_back({label[i], 0});
            stack.clear(); stack.push_back((int)i); comp[i] = id;
            while (!stack.empty()) {
                int cur = stack.back(); stack.pop_back();
                airRegions[id].pixelCount++;
                int cx = cur % img.width, cy = cur / img.width;
                for (int d = 0; d < 4; ++d) {
                    int nx = cx + dx[d], ny = cy + dy[d];
                    if (nx < 0 || ny < 0 || nx >= img.width || ny >= img.height) continue;
                    size_t ni = (size_t)ny * img.width + nx;
                    if (comp[ni] < 0 && label[ni] == label[i]) { comp[ni] = id; stack.push_back((int)ni); }
                }
            }
        }
    }
    const double airWeight = st.ep.airPressureWeight; // audit11 preset 消費者（全 5）
    // anti-inversion 狀態（audit4 B#82）：antiPrior=node+29 bit0x10、
    // antiCount=node+30（標記=3，衰減至 1 停）。初始全未標記；僅
    // is_anti_aliased 時 endOfIteration 標記/衰減，非 AA 全程不啟用。
    // 偵測 align3 改完整 flagInversionNodesForRegion 判定（見下）。
    std::vector<char> antiPrior(vars.size(), 0);
    std::vector<int> antiCount(vars.size(), 0);
    std::set<int> gmFlaggedRegs; // GM 待查 region 集合（累積至消費）
    // flagInversionNodesForRegion 完整判定（align3，證據：
    // residual-gm-air §2.4 + 偽C L20975-21360/L24389/L24769/L24988
    // 逐行核對）。原版以 region 環逐邊檢查：邊 i 只與 node i 出現表
    // 的邊比對（同邊走 OnUnitCircle、異邊四端點互異走
    // findIntersectionCrossProductSign ±1 端點在段上/±2 真交叉），
    // 無相交時以 baseSignOffset+累計符號 parity 判定 node i+1。
    // 映射（架構差明示）：region 環由 chain comp 兩側組環，
    // node 身分=chain 內部點 (ci,idx)、開鏈端點以初始座標合併；
    // audit14：端點已為共享可動變數，標記計入 junction 節點。
    // audit15 外環模型（絕對證據）：BoundaryTracer::execute
    // （dll.c L11310）逐 segment 只在首次遇到且 region 節點數=0
    // 時 traceBoundary 一次，segment 為同色連通元件；GM
    // findPotential 期望每 region 總轉角 +2π、coverage 恆正
    // （residual-gm-air §1.4/§1.6），island 由 parent coverage
    // 修正（§1.7）。故 region 環＝元件外環（有號面積>0），
    // 洞邊界只屬 island 自身外環、不屬父 region。先前 dedup
    // 合併兩側＋面積定向＋identities 合併為錯誤映射：洞側環
    // （面積<0）若保留會逐節點 parity 全標（實測 newly 數千、
    // antiPrior 被後續環 clear 為 0、detail2 爆炸至 5861，
    // 與 audit14 wedge 爆炸同型）；正面積環數恰等於 segment
    // 數（Blending 13、Small 8）。改：只保留面積>0 外環，
    // 不去重、不反向、identity 只取該環 segment。
    // OnUnitCircle 第二點身分本輪坐實：段 (node i,node i+2) 對
    // (node j,node j+2)、中心 node i+1（更正舊推定）。
    struct AntiLoop { std::vector<int> nodes; std::vector<int> identities; };
    struct AntiNodeRef { int chain, idx; };
    std::vector<AntiNodeRef> antiNodes;
    std::vector<AntiLoop> antiLoops;
    std::vector<std::vector<std::pair<int,int>>> antiApps; // node -> (loop,pos)
    {
        std::unordered_map<long long,int> nodeByKey;
        auto nodeIdOf = [&](int ci, int idx) {
            const Chain& c = chains[ci];
            long long key;
            if (!c.closed && (idx == 0 || idx == (int)c.pts.size() - 1)) {
                long long kx = llround(c.pts[idx].x), ky = llround(c.pts[idx].y);
                key = (kx + 100000) * 1000000LL + (ky + 100000);
            } else {
                key = -1 - ((long long)ci * 1000000LL + idx);
            }
            auto it = nodeByKey.find(key);
            if (it != nodeByKey.end()) return it->second;
            int id = (int)antiNodes.size();
            antiNodes.push_back({ci, idx});
            nodeByKey[key] = id;
            return id;
        };
        // 逐 shape 組環：compRight 正向、compLeft 反向（內側皆在右）
        std::map<int, std::vector<std::pair<int,bool>>> usesByShape;
        for (int ci = 0; ci < (int)chains.size(); ++ci) {
            usesByShape[chains[ci].compRight].push_back({ci, false});
            if (chains[ci].compLeft != chains[ci].compRight)
                usesByShape[chains[ci].compLeft].push_back({ci, true});
        }
        auto usePt = [&](const std::pair<int,bool>& u, int k) {
            const Chain& c = chains[u.first];
            int n = (int)c.pts.size();
            return u.second ? c.pts[n - 1 - k] : c.pts[k];
        };
        for (auto& kv : usesByShape) {
            auto& uses = kv.second;
            std::vector<char> used(uses.size(), 0);
            for (size_t s = 0; s < uses.size(); ++s) {
                if (used[s]) continue;
                AntiLoop loop;
                size_t cur = s;
                for (int guard = 0; guard <= (int)uses.size(); ++guard) {
                    used[cur] = 1;
                    auto u = uses[cur];
                    const Chain& c = chains[u.first];
                    int n = (int)c.pts.size();
                    if (guard == 0) {
                        int seg = u.second ? c.segLeft : c.segRight;
                        int lab = u.second ? c.labelLeft : c.labelRight;
                        loop.identities.push_back(seg >= 0 ? seg : lab);
                    }
                    int cnt = c.closed ? n : n - 1; // 末點為下一 use 起點
                    for (int k = 0; k < cnt; ++k) {
                        int idx = u.second ? n - 1 - k : k;
                        loop.nodes.push_back(nodeIdOf(u.first, idx));
                    }
                    if (c.closed) break;
                    Point end = usePt(u, n - 1);
                    size_t nxt = uses.size();
                    for (size_t t = 0; t < uses.size(); ++t) {
                        if (used[t]) continue;
                        Point st = usePt(uses[t], 0);
                        if (st.x == end.x && st.y == end.y) { nxt = t; break; }
                    }
                    if (nxt == uses.size()) break;
                    cur = nxt;
                }
                if (loop.nodes.size() >= 2) antiLoops.push_back(std::move(loop));
            }
        }
        {
            std::vector<AntiLoop> outer;
            for (auto& loop : antiLoops) {
                double area2 = 0;
                int n = (int)loop.nodes.size();
                for (int i = 0; i < n; ++i) {
                    Point a = chains[antiNodes[loop.nodes[i]].chain].pts[antiNodes[loop.nodes[i]].idx];
                    Point b = chains[antiNodes[loop.nodes[(i+1)%n]].chain].pts[antiNodes[loop.nodes[(i+1)%n]].idx];
                    area2 += a.x * b.y - b.x * a.y;
                }
                if (area2 > 0) outer.push_back(std::move(loop));
            }
            antiLoops = std::move(outer);
        }
        antiApps.assign(antiNodes.size(), {});
        for (int r = 0; r < (int)antiLoops.size(); ++r)
            for (int j = 0; j < (int)antiLoops[r].nodes.size(); ++j)
                antiApps[antiLoops[r].nodes[j]].push_back({r, j});
    }
    // 每外環像素數（region+0 segment 像素數映射）：以環首邊
    // 中點向環內（面積>0 時左法線）取樣 air component 像素數；
    // 取樣失敗退回 identity 在 label 圖的像素數。
    std::vector<int> ringPix(antiLoops.size(), 1000000);
    for (size_t ri = 0; ri < antiLoops.size(); ++ri) {
        const auto& loop = antiLoops[ri];
        if (loop.nodes.size() >= 2) {
            Point a = chains[antiNodes[loop.nodes[0]].chain].pts[antiNodes[loop.nodes[0]].idx];
            Point b = chains[antiNodes[loop.nodes[1]].chain].pts[antiNodes[loop.nodes[1]].idx];
            Point dir = normP(subP(b, a));
            double fx = (a.x + b.x) / 2 - 0.6 * dir.y;
            double fy = (a.y + b.y) / 2 + 0.6 * dir.x;
            int px = (int)std::floor(fx), py = (int)std::floor(fy);
            if (px >= 0 && py >= 0 && px < img.width && py < img.height) {
                int comp = compMap[(size_t)py * img.width + px];
                if (comp >= 0) ringPix[ri] = airRegions[comp].pixelCount;
            }
        }
        if (ringPix[ri] >= 1000000 && !loop.identities.empty()) {
            int cnt = 0;
            for (int v : label) if (v == loop.identities[0]) cnt++;
            if (cnt > 0) ringPix[ri] = cnt;
        }
    }
    // puncture segment 旗標逐環節點項（region+40 表逐項 bit0）：
    // 命中只跳該環該處 angular，不跳其他環同節點 triple。
    std::vector<std::vector<char>> punctureSkipRing(antiLoops.size());
    for (size_t ri = 0; ri < antiLoops.size(); ++ri)
        punctureSkipRing[ri].assign(antiLoops[ri].nodes.size(), 0);
    // anti prior triple 逐外環出現（findPotential 環迴圈內
    // L13640）：中心節點在幾條外環出現就計幾次，島邊界一次、
    // 並排邊界兩次；取代 audit13 antiMult 雙側與 audit14
    // wedge 扇區計數。anti meas 在環外逐 node 一次不乘。
    struct RingTriple { int prev, cur, next; };
    std::vector<std::vector<RingTriple>> ringTriplesByVid(vars.size());
    for (auto& loop : antiLoops) {
        int n = (int)loop.nodes.size();
        for (int i = 0; i < n; ++i) {
            int cur = loop.nodes[i];
            int vid = varId[antiNodes[cur].chain][antiNodes[cur].idx];
            if (vid >= 0)
                ringTriplesByVid[vid].push_back(
                    {loop.nodes[(i + n - 1) % n], cur,
                     loop.nodes[(i + 1) % n]});
        }
    }
    std::vector<char> antiNodeBit1(antiNodes.size(), 0);
    auto antiPos = [&](const std::vector<double>& xv, int node) {
        return pointAt(xv, antiNodes[node].chain, antiNodes[node].idx);
    };
    // isPointOnLineSegment（L20996）：容差 1e-4、端點重合 dist2<1e-8
    auto pointOnSeg = [](Point pt, Point a, Point b, Point unitDir) {
        Point d = subP(pt, a);
        if (std::fabs(unitDir.x * d.y - unitDir.y * d.x) >= 0.0001) return false;
        double proj = dotP(unitDir, d);
        if (proj < 0.0 || std::hypot(b.x - a.x, b.y - a.y) < proj) {
            if (dotP(d, d) >= 0.00000001) {
                Point e = subP(pt, b);
                return dotP(e, e) < 0.00000001;
            }
        }
        return true;
    };
    // findIntersectionCrossProductSign（L21037）：0/±1/±2，符號=cross(d1,d2)
    auto interSign =
        [&](Point p1, Point p2, Point p3, Point p4) -> int {
        Point d1 = subP(p2, p1), d2 = subP(p4, p3);
        double cr = d1.x * d2.y - d1.y * d2.x;
        if (cr == 0.0) return 0;
        int sign = cr > 0 ? 1 : -1;
        auto unit = [](Point v) {
            double l = std::hypot(v.x, v.y);
            return l > 0 ? Point{v.x / l, v.y / l} : v;
        };
        Point u1 = unit(d1), u2 = unit(d2);
        if (pointOnSeg(p1, p3, p4, u2) || pointOnSeg(p2, p3, p4, u2) ||
            pointOnSeg(p3, p1, p2, u1) || pointOnSeg(p4, p1, p2, u1))
            return sign;
        double vx = p1.x - p3.x, vy = p1.y - p3.y;
        double v40 = d2.x * vy - d2.y * vx;
        double v41 = d1.x * vy - d1.y * vx;
        if (cr < 0) { cr = -cr; v40 = -v40; v41 = -v41; }
        if (v40 <= 0.0 || cr <= v40 || v41 <= 0.0 || cr <= v41) return 0;
        return 2 * sign;
    };
    // findIntersectionCrossProductSignOnUnitCircle（L21178）：
    // 四點減中心後單位化（長度 0 保留差向量）再做相交符號
    auto interSignUnit = [&](Point p1, Point p2, Point p3, Point p4, Point ctr) {
        auto norm = [&](Point p) {
            Point d = subP(p, ctr);
            double l = std::hypot(d.x, d.y);
            return l > 0 ? Point{d.x / l, d.y / l} : d;
        };
        return interSign(norm(p1), norm(p2), norm(p3), norm(p4));
    };
    // findRayIntersectionCrossProductSign（L21285）逐式轉錄
    auto raySign = [](Point origin, Point dir, Point a, Point b) -> int {
        double v15 = b.y - a.y, v16 = b.x - a.x;
        double v17 = v15 * dir.x - v16 * dir.y;
        if (v17 == 0.0) return 0;
        if (std::fabs((b.y - origin.y) * dir.x - (b.x - origin.x) * dir.y) < 0.0001 ||
            std::fabs((a.y - origin.y) * dir.x - (a.x - origin.x) * dir.y) < 0.0001)
            return v17 > 0 ? 1 : -1;
        double v21 = origin.y - a.y, v22 = origin.x - a.x;
        double v23 = v16 * v21 - v15 * v22;
        double v24 = dir.x * v21 - dir.y * v22;
        if (v17 > 0) {
            if (v23 >= 0.0 && v24 > 0.0) return v17 > v24 ? 2 : 0;
            return 0;
        }
        if (v23 > 0.0 || v24 >= 0.0) return 0;
        if (v24 <= v17) return 0;
        return -2;
    };
    // computeInsideNormal（L24389）+ computeBaseSignOffset（L24769）
    auto baseSignOffset = [&](const AntiLoop& loop, int idx,
                              const std::vector<double>& xv) -> int {
        int n = (int)loop.nodes.size();
        if (n <= 2) return 2;
        Point p = antiPos(xv, loop.nodes[idx]);
        Point prev = antiPos(xv, loop.nodes[(idx + n - 1) % n]);
        Point next = antiPos(xv, loop.nodes[(idx + 1) % n]);
        auto unit = [](Point v) {
            double l = std::hypot(v.x, v.y);
            return l > 0 ? Point{v.x / l, v.y / l} : v;
        };
        Point u = unit(subP(prev, p)), w = unit(subP(next, p));
        Point candA{u.x + w.x, u.y + w.y};
        Point candB{u.y - w.y, w.x - u.x};
        Point normal;
        if (dotP(candA, candA) > dotP(candB, candB)) {
            if (w.y * u.x - u.y * w.x > 0.0) candA = {-candA.x, -candA.y};
            normal = candA;
        } else {
            normal = candB;
        }
        double nl = std::hypot(normal.x, normal.y);
        if (nl > 0) normal = {normal.x / nl, normal.y / nl};
        int sum = 0;
        for (int k = 1; k <= n - 2; ++k) {
            int j = (idx + k) % n;
            sum += raySign(p, normal, antiPos(xv, loop.nodes[j]),
                           antiPos(xv, loop.nodes[(j + 1) % n]));
        }
        return (sum & 1) == 0 ? 2 - sum : 2; // 奇數原版記 bad parity 回 2
    };
    // 回傳新標記變數節點數；onlyRegs 非空時只查 identity 在集合的環
    // （checkFlaggedRegionsForInversions 映射）
    auto detectAnti = [&](const std::vector<double>& xv,
                          const std::set<int>* onlyRegs) -> int {
        int newly = 0;
        auto mark = [&](int node) {
            if (!antiNodeBit1[node]) {
                antiNodeBit1[node] = 1;
                int vid = varId[antiNodes[node].chain][antiNodes[node].idx];
                if (vid >= 0) newly++;
            }
            int vid = varId[antiNodes[node].chain][antiNodes[node].idx];
            if (vid >= 0) { antiPrior[vid] = 1; antiCount[vid] = 3; }
        };
        for (int r = 0; r < (int)antiLoops.size(); ++r) {
            const AntiLoop& loop = antiLoops[r];
            if (onlyRegs) {
                bool hit = false;
                for (int idv : loop.identities) if (onlyRegs->count(idv)) hit = true;
                if (!hit) continue;
            }
            int n = (int)loop.nodes.size();
            int base = baseSignOffset(loop, 0, xv);
            // 清除本環 node 低 nibble（bit1+bit2+bit4；count 不清）
            for (int node : loop.nodes) {
                antiNodeBit1[node] = 0;
                int vid = varId[antiNodes[node].chain][antiNodes[node].idx];
                if (vid >= 0) antiPrior[vid] = 0;
            }
            int v108 = 0, v109 = 0;
            for (int i = 0; i < n; ++i) {
                int ni = loop.nodes[i];
                int ni1 = loop.nodes[(i + 1) % n];
                int v28 = 0, v100 = 0;
                for (auto& app : antiApps[ni]) {
                    int r2 = app.first, j = app.second;
                    const AntiLoop& loop2 = antiLoops[r2];
                    int n2 = (int)loop2.nodes.size();
                    int nj = loop2.nodes[j];
                    int nj1 = loop2.nodes[(j + 1) % n2];
                    if (r2 == r && nj1 == ni1) {
                        int s = interSignUnit(
                            antiPos(xv, ni), antiPos(xv, loop.nodes[(i + 2) % n]),
                            antiPos(xv, nj), antiPos(xv, loop2.nodes[(j + 2) % n2]),
                            antiPos(xv, ni1));
                        v28 += s;
                        v100 += std::abs(s);
                    } else if (ni != nj && ni != nj1 && ni1 != nj && ni1 != nj1) {
                        int s = interSign(antiPos(xv, ni), antiPos(xv, ni1),
                                          antiPos(xv, nj), antiPos(xv, nj1));
                        v100 += std::abs(s);
                        if (r2 == r) v28 += s;
                    }
                }
                v108 += v28;
                if (v100 != 0) {
                    mark(ni);
                    mark(ni1);
                } else if (base + v108 != 0) {
                    mark(ni1);
                    if (++v109 > 20) {
                        base = baseSignOffset(loop, i, xv);
                        v109 = -2147483647;
                        v108 = 0;
                    }
                } else {
                    v109 = 0; // 只置已檢查 bit（本架構無消費者，不存）
                }
            }
        }
        return newly;
    };
    auto decrementAntiCounts = [&]() {
        int decayed = 0;
        for (int& c : antiCount) if (c > 1) { c--; decayed++; }
        return decayed;
    };
    auto checkFlaggedAnti = [&](const std::vector<double>& xv) {
        if (gmFlaggedRegs.empty()) return 0;
        std::set<int> regs;
        regs.swap(gmFlaggedRegs);
        return detectAnti(xv, &regs);
    };

    // puncture 命中：segment 旗標使後續 phase 跳過該處 phase prior，
    // 節點仍自由（audit2 B#81；segment 身分現架構無，局部映射為
    // 跳過以命中節點為中心的 prior triple，不整 chain 跳過）
    OptimizerState optimizer; // 跨 phase 保留 learned/knock（B#25/#27）
    // afterMove clamp（audit2 B#146）：edge 節點釘一座標；margin 只夾
    // 初始近邊（<1.1 或 >dim-1.1）節點入 [0.01, dim-0.01]
    auto clampAfterMove = [&](std::vector<double>& xv) {
        for (size_t i = 0; i < vars.size(); ++i) {
            double ox = orig[i*2], oy = orig[i*2+1];
            bool edgeX = ox <= 0 || ox >= img.width;
            bool edgeY = oy <= 0 || oy >= img.height;
            if (ox <= 0) xv[i*2] = 0;
            else if (ox >= img.width) xv[i*2] = img.width;
            if (oy <= 0) xv[i*2+1] = 0;
            else if (oy >= img.height) xv[i*2+1] = img.height;
            // audit3 B#156-158：margin 節點級判定，任一軸近邊雙軸 clamp，
            // edge 節點不入 margin 表
            if (!edgeX && !edgeY &&
                (ox < 1.1 || ox > img.width - 1.1 || oy < 1.1 || oy > img.height - 1.1)) {
                xv[i*2] = std::max(0.01, std::min(img.width - 0.01, xv[i*2]));
                xv[i*2+1] = std::max(0.01, std::min(img.height - 0.01, xv[i*2+1]));
            }
        }
    };
    for (int phase = 0; phase < 3; ++phase) {
        if (g_progress) g_progress->triggerFine(2, 8, phase, 3); // audit5 CSM phase2 fine（映射：phase 比）
        if (st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed)) break; // audit4 內層取消
        if (!st.ep.phaseEnabled[phase]) continue;
        int measType = st.ep.measurementTypes[phase];
        int priorType = st.ep.priorTypes[phase];
        // audit4 B#169：原版 measurement>2 或 prior 非 0/1/3 印錯 exit；
        // 函式庫層改跳過該 phase（明示偏離，不靜默走 Angular/GM）
        if ((unsigned)measType > 2 ||
            (priorType != 0 && priorType != 1 && priorType != 3)) continue;
        double priorStrength = st.ep.priorStrengths[phase]; // audit5: advanced 插值已覆寫 ep，basic 用 preset 值
        double lenPen = st.ep.lengthPenalties[phase];
        auto quadTerm = [&](Point p0, Point p1, Point p2) {
            Point e1 = subP(p1, p0), e2 = subP(p2, p1);
            Point d = subP(e2, e1); // ce_step=1（audit16坐實:ContourElement ctor +8=1, dll.c L20549; AA僅刪圖框節點）
            return dotP(d, d);
        };
        auto angularTerm = [&](Point p0, Point p1, Point p2) {
            Point e1 = subP(p1, p0), e2 = subP(p2, p1);
            double l1 = std::hypot(e1.x, e1.y), l2 = std::hypot(e2.x, e2.y);
            if (l1 < 1e-12 || l2 < 1e-12) return 0.0;
            double cosT = dotP(e1, e2) / (l1 * l2);
            return std::sqrt(std::max(0.0, 2 - 2 * cosT + 0.001)) +
                   lenPen * (l2 - l1) * (l2 - l1);
        };
        EnergyGradFn fg = [&](const std::vector<double>& xv, std::vector<double>* grad) {
            double E = 0;
            if (grad) std::fill(grad->begin(), grad->end(), 0.0);
            const double eps = 1e-6;
            // prior 項（audit15 外環模型）：findPotential 逐
            // region 外環、逐環節點 triple 累加（dll.c
            // L13480-13710）。junction 中心 triple 由環鄰點決定，
            // 不是逐扇區 wedge（audit14 暫緩項就此結案：乾淨
            // wedge 實作實測無爆炸，爆炸來自洞側環 parity 全標
            // 的 anti 映射，見 antiLoops 說明）；島邊界只計
            // island 環一次、並排 segment 邊界兩環各計一次，
            // 取代 audit13 chain 雙側計數（島邊界雙計為偏離）。
            // 形式依該 region 像素數：<=7 Quadratic、>7 phase
            // prior；puncture 旗標逐環項跳 angular（quad 不受
            // 影響，分支序證據同 audit13）。prior_types 1 原版
            // sqrt assert abort，大 region 不加（明示偏離）。
            for (size_t ri = 0; ri < antiLoops.size(); ++ri) {
                const auto& loop = antiLoops[ri];
                int n = (int)loop.nodes.size();
                bool small = ringPix[ri] <= 7;
                for (int i = 0; i < n; ++i) {
                    int nd[3] = {loop.nodes[(i + n - 1) % n], loop.nodes[i],
                                 loop.nodes[(i + 1) % n]};
                    Point pts3[3] = {antiPos(xv, nd[0]), antiPos(xv, nd[1]),
                                     antiPos(xv, nd[2])};
                    int vids[3];
                    for (int k = 0; k < 3; ++k)
                        vids[k] = varId[antiNodes[nd[k]].chain]
                                       [antiNodes[nd[k]].idx];
                    bool punctSkip = punctureSkipRing[ri][i];
                    auto term = [&](Point q0, Point q1, Point q2) {
                        if (small || priorType == 0)
                            return quadTerm(q0, q1, q2);
                        if (priorType == 1 || punctSkip) return 0.0;
                        return angularTerm(q0, q1, q2);
                    };
                    E += priorStrength * term(pts3[0], pts3[1], pts3[2]);
                    if (grad) {
                        for (int k = 0; k < 3; ++k) {
                            int vid = vids[k];
                            if (vid < 0 || fixed[vid]) continue;
                            bool dup = false;
                            for (int j = 0; j < k; ++j)
                                if (vids[j] == vid) dup = true;
                            if (dup) continue;
                            for (int axis = 0; axis < 2; ++axis) {
                                Point save[3] = {pts3[0], pts3[1], pts3[2]};
                                for (int j = 0; j < 3; ++j)
                                    if (vids[j] == vid) {
                                        if (axis == 0) pts3[j].x += eps;
                                        else pts3[j].y += eps;
                                    }
                                double ep = term(pts3[0], pts3[1], pts3[2]);
                                for (int j = 0; j < 3; ++j) pts3[j] = save[j];
                                for (int j = 0; j < 3; ++j)
                                    if (vids[j] == vid) {
                                        if (axis == 0) pts3[j].x -= eps;
                                        else pts3[j].y -= eps;
                                    }
                                double em = term(pts3[0], pts3[1], pts3[2]);
                                for (int j = 0; j < 3; ++j) pts3[j] = save[j];
                                (*grad)[vid*2+axis] += priorStrength *
                                    (ep - em) / (2 * eps);
                            }
                        }
                    }
                }
            }
            // measurement 項（逐 phase type，B#139）
            if (measType == 0) {
                // 逐全部 node Σ|moved|²，不跳 fixed（audit2 B#138）
                for (size_t i = 0; i < vars.size(); ++i) {
                    double dx = xv[i*2] - orig[i*2], dy = xv[i*2+1] - orig[i*2+1];
                    E += dx*dx + dy*dy;
                    if (grad) { (*grad)[i*2] += 2*dx; (*grad)[i*2+1] += 2*dy; }
                }
            } else if (measType == 2) {
                // type2（audit2 B#140）：Σ max(0,|moved|-0.7)²，
                // 梯度 2(1-0.7/|moved|)·moved（|moved|>0.7 才有）
                for (size_t i = 0; i < vars.size(); ++i) {
                    double dx = xv[i*2] - orig[i*2], dy = xv[i*2+1] - orig[i*2+1];
                    double len = std::hypot(dx, dy);
                    if (len > 0.7) {
                        double excess = len - 0.7;
                        E += excess * excess;
                        if (grad) {
                            double coef = 2 * (1 - 0.7 / len);
                            (*grad)[i*2] += coef * dx;
                            (*grad)[i*2+1] += coef * dy;
                        }
                    }
                }
            } else if (measType == 1) {
                // GenerativeModel crumb 能量 + 解析梯度（audit4）；
                // 壞像素/總轉角 region 累積至 gmFlaggedRegs 待查
                std::function<void(int,int,double,double)> addGrad;
                if (grad) {
                    addGrad = [&](int ci, int idx, double gx, double gy) {
                        int vid = varId[ci][idx];
                        if (vid < 0 || fixed[vid]) return;
                        (*grad)[vid*2] += gx;
                        (*grad)[vid*2+1] += gy;
                    };
                }
                E += gmCrumbEnergy(chains,
                    [&](int ci, int idx) { return pointAt(xv, ci, idx); },
                    palette, img, label, segPalette, &gmFlaggedRegs, addGrad);
            }
            // air pressure（確定）：逐 region pixelCount<=7，
            // coef=prior_strength*airWeight，有號鞋帶面積
            // （updateArea 逐外環，audit15 取代 chain 符號組裝），
            // target=像素數。梯度解析分發逐環邊（residual-gm-air
            // §2.2 逐邊分發；符號以能量解析梯度為準：
            // node i += 純量*0.5*(p_next.y,-p_next.x)、
            // node next += 純量*0.5*(-p_i.y,p_i.x)）。
            for (size_t ri = 0; ri < antiLoops.size(); ++ri) {
                if (ringPix[ri] <= 0 || ringPix[ri] > 7) continue;
                const auto& loop = antiLoops[ri];
                int n = (int)loop.nodes.size();
                double area = 0;
                for (int i = 0; i < n; ++i) {
                    Point a = antiPos(xv, loop.nodes[i]);
                    Point b = antiPos(xv, loop.nodes[(i + 1) % n]);
                    area += 0.5 * (a.x * b.y - b.x * a.y);
                }
                double diff = area - ringPix[ri];
                double coef = priorStrength * airWeight;
                E += coef * diff * diff;
                if (grad) {
                    double scalar = 2 * coef * diff;
                    for (int i = 0; i < n; ++i) {
                        int ndA = loop.nodes[i], ndB = loop.nodes[(i + 1) % n];
                        Point a = antiPos(xv, ndA), b = antiPos(xv, ndB);
                        int vidA = varId[antiNodes[ndA].chain][antiNodes[ndA].idx];
                        int vidB = varId[antiNodes[ndB].chain][antiNodes[ndB].idx];
                        if (vidA >= 0 && !fixed[vidA]) {
                            (*grad)[vidA*2] += scalar * (0.5 * b.y);
                            (*grad)[vidA*2+1] += scalar * (-0.5 * b.x);
                        }
                        if (vidB >= 0 && !fixed[vidB]) {
                            (*grad)[vidB*2] += scalar * (-0.5 * a.y);
                            (*grad)[vidB*2+1] += scalar * (0.5 * a.x);
                        }
                    }
                }
            }
            // anti-inversion 附加項（audit4）：antiPrior 置位額外
            // 1.5*Quadratic（附加非取代），逐外環出現 triple 計
            // （audit15）；anti meas 1.5*antiCount*|moved|^2 逐
            // node 一次，count 標記 3、衰減至 1
            auto quad = [&](Point p0, Point p1, Point p2) {
                Point e1 = subP(p1, p0), e2 = subP(p2, p1);
                Point d = subP(e2, e1); // ce_step=1（audit16坐實:ContourElement ctor +8=1, dll.c L20549; AA僅刪圖框節點）
                return dotP(d, d);
            };
            for (size_t vi = 0; vi < vars.size(); ++vi) {
                if (!antiPrior[vi] && antiCount[vi] <= 0) continue;
                struct AntiTriple { Point p[3]; int vid[3]; };
                std::vector<AntiTriple> triples;
                if (antiPrior[vi]) {
                    for (auto& rt : ringTriplesByVid[vi]) {
                        int nd[3] = {rt.prev, rt.cur, rt.next};
                        AntiTriple t;
                        for (int k = 0; k < 3; ++k) {
                            t.p[k] = antiPos(xv, nd[k]);
                            t.vid[k] = varId[antiNodes[nd[k]].chain]
                                            [antiNodes[nd[k]].idx];
                        }
                        triples.push_back(t);
                    }
                    for (auto& t : triples)
                        E += st.ep.antiInvPriorScale *
                             quad(t.p[0], t.p[1], t.p[2]); // audit11
                }
                double dxm = xv[vi*2] - orig[vi*2], dym = xv[vi*2+1] - orig[vi*2+1];
                E += st.ep.antiInvMeasScale * antiCount[vi] * (dxm*dxm + dym*dym); // audit11
                if (grad && antiPrior[vi]) {
                    // Quadratic 梯度分發 prev/當前/next 三節點（B#147）；
                    // 同 vid 多次出現同時擾動
                    for (auto& t : triples) {
                        for (int k = 0; k < 3; ++k) {
                            int vid = t.vid[k];
                            if (vid < 0 || fixed[vid]) continue;
                            bool dup = false;
                            for (int j = 0; j < k; ++j)
                                if (t.vid[j] == vid) dup = true;
                            if (dup) continue;
                            for (int axis = 0; axis < 2; ++axis) {
                                Point save[3] = {t.p[0], t.p[1], t.p[2]};
                                for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) {
                                    if (axis == 0) t.p[j].x += eps; else t.p[j].y += eps;
                                }
                                double ep = quad(t.p[0], t.p[1], t.p[2]);
                                for (int j = 0; j < 3; ++j) t.p[j] = save[j];
                                for (int j = 0; j < 3; ++j) if (t.vid[j] == vid) {
                                    if (axis == 0) t.p[j].x -= eps; else t.p[j].y -= eps;
                                }
                                double em = quad(t.p[0], t.p[1], t.p[2]);
                                for (int j = 0; j < 3; ++j) t.p[j] = save[j];
                                (*grad)[vid*2+axis] +=
                                    st.ep.antiInvPriorScale *
                                    (ep - em) / (2 * eps); // audit11+15
                            }
                        }
                    }
                }
                if (grad && !fixed[vi]) {
                    (*grad)[vi*2] += 2 * st.ep.antiInvMeasScale * antiCount[vi] * dxm; // audit11
                    (*grad)[vi*2+1] += 2 * st.ep.antiInvMeasScale * antiCount[vi] * dym;
                }
            }
            return E;
        };
        CGSettings cs;
        cs.maxIter = st.ep.cgMaxIter[phase];
        cs.minIter = st.ep.cgMinIter[phase];
        cs.knockOut = st.ep.cgKnockOut[phase];
        cs.restart = st.ep.cgRestart[phase];
        cs.lineType = st.ep.cgLineType[phase];
        cs.minEps = st.ep.cgMinEps;
        cs.relTol = st.ep.cgRelTol[phase];
        cs.absTol = st.ep.cgAbsTol[phase];
        // audit11 CG preset 其餘消費者（全 preset/phase 恆定）
        cs.useEpsFromStep = st.ep.cgUseEpsFromStep;
        cs.quadMaxIter = st.ep.cgQuadMaxIter;
        cs.maxEps = st.ep.cgMaxEps;
        cs.stepFraction = st.ep.cgStepFraction;
        cs.quadRelTol = st.ep.cgQuadRelTol;
        cs.maxStep = st.ep.cgMaxStep;
        cs.blindSteps = st.ep.cgBlindSteps;
        cs.seeingSteps = st.ep.cgSeeingSteps;
        cs.blindBlend = st.ep.cgBlindBlend;
        // endOfIteration（audit4 B#82）：僅 AA；puncture phase 每輪
        // decrementNodeCounts+checkFlagged，有變化 resetBestYet；
        // 其他 phase 每 10 輪（iter%10==9）全域 flagInversionNodes
        // （先衰減、回傳含衰減數），其餘 checkFlagged，有新標記/
        // 衰減 forceCGReset（d=-g_old + afterCGReset resetBestYet）
        EndOfIterationFn endOfIteration;
        if (st.ep.antiAliased) {
            endOfIteration = [&](int iter, const std::vector<double>& xv,
                                 double& f, double& fPrev,
                                 std::vector<double>& d,
                                 const std::vector<double>& gOld) {
                auto resetBestYet = [&]() { f = fg(xv, nullptr); fPrev = f; };
                if (st.ep.punctureAfter[phase]) {
                    int changed = decrementAntiCounts() + checkFlaggedAnti(xv);
                    if (changed) resetBestYet();
                } else {
                    int changed = (iter % 10 == 9)
                        ? decrementAntiCounts() + detectAnti(xv, nullptr)
                        : checkFlaggedAnti(xv);
                    if (changed) {
                        for (size_t i = 0; i < d.size(); ++i) d[i] = -gOld[i];
                        resetBestYet();
                    }
                }
            };
        }
        doCG(x, fg, cs, optimizer, clampAfterMove, endOfIteration);
        // puncture（決策樹確定；特徵構造 Part3 §4.1）
        // audit15：punctureCorners 逐 region 外環、環節點數<=6
        // 跳過（dll.c L14985 region+32<=6），環上每節點為中心
        // （含 junction），特徵取環鄰點 i-3..i+3；命中設該環
        // 該項 segment 旗標。取代 chain 中心（開鏈端點附近
        // 缺失、chain 長度口徑錯誤）。
        if (st.ep.punctureAfter[phase]) {
            for (size_t ri = 0; ri < antiLoops.size(); ++ri) {
                const auto& loop = antiLoops[ri];
                int n = (int)loop.nodes.size();
                if (n <= 6) continue;
                auto pt = [&](int idx) {
                    int w = ((idx % n) + n) % n;
                    return antiPos(x, loop.nodes[w]);
                };
                for (int i = 0; i < n; ++i) {
                    double c[5]; double edgeLen[6];
                    Point u[6];
                    for (int k = 0; k < 6; ++k) {
                        Point a = pt(i - 3 + k), b = pt(i - 2 + k);
                        edgeLen[k] = std::hypot(b.x - a.x, b.y - a.y);
                        // 零長邊保留零向量：長度>0 才單位化（B#20/#87）
                        u[k] = edgeLen[k] > 0
                            ? Point{(b.x - a.x) / edgeLen[k], (b.y - a.y) / edgeLen[k]}
                            : Point{0, 0};
                    }
                    for (int k = 0; k < 5; ++k) c[k] = 2 - 2 * dotP(u[k], u[k + 1]);
                    double f[21] = {};
                    f[0] = c[0] + c[1] + c[3] + c[4];
                    f[1] = c[1] + c[3];
                    f[6] = c[2];
                    // f8=較大近角對側的遠角；three={c0,c4,min(c1,c3)}
                    // （audit2 B#74/#75）；f3=f4+f5、f4/f5/f7 依 c1/c3
                    // 分支（B#90）：c1<=c3 時 f4=c0,f5=c1,f7=c3；
                    // 否則 f4=c4,f5=c3,f7=c1（f7=max(c1,c3)）
                    if (c[1] <= c[3]) {
                        f[8] = c[4]; f[4] = c[0]; f[5] = c[1]; f[7] = c[3];
                    } else {
                        f[8] = c[0]; f[4] = c[4]; f[5] = c[3]; f[7] = c[1];
                    }
                    f[3] = f[4] + f[5];
                    double three[3] = {c[0], c[4], std::min(c[1], c[3])};
                    f[2] = three[0] + three[1] + three[2];
                    for (int k = 0; k < 6; ++k) f[9 + k] = edgeLen[k];
                    f[15] = (c[2] >= c[0] && c[2] >= c[1] && c[2] >= c[3]) ? 1.0 : 0.0; // 中心為 c0..c3 最大（確定，不含 c4）
                    double nonC[4] = {c[0], c[1], c[3], c[4]};
                    std::sort(nonC, nonC + 4);
                    f[16] = nonC[0];
                    f[17] = nonC[1];
                    double mean4 = f[0] / 4, sq4 = 0;
                    for (double v : {c[0], c[1], c[3], c[4]}) sq4 += v * v;
                    // 變異數<0 時 f 留負變異數不開根、不 clamp（B#82）
                    double var4 = 0.25 * sq4 - mean4 * mean4;
                    f[18] = var4 < 0 ? var4 : std::sqrt(var4);
                    double threeSorted[3] = {three[0], three[1], three[2]};
                    std::sort(threeSorted, threeSorted + 3);
                    f[19] = threeSorted[1];
                    double mean3 = f[2] / 3, sq3 = 0;
                    for (double v : three) sq3 += v * v;
                    double var3 = sq3 / 3 - mean3 * mean3;
                    f[20] = var3 < 0 ? var3 : std::sqrt(var3);
                    if (punctureDecision(f)) {
                        // 命中設旗標跳後續 phase 該環該處 prior，
                        // 節點仍自由、不釘死（audit2 B#81）
                        punctureSkipRing[ri][i] = 1;
                    }
                }
            }
        }
    }
    // afterMove clamp 已在每次 move 執行（B#146）；寫回前再套一次
    // 同一規則（edge 釘座標、margin 只夾初始近邊節點）
    clampAfterMove(x);
    // audit14：寫回全部副本（junction 共享變數的每條 chain 端點
    // 同步移動，維持無縫；只寫代表副本會使其他 chain 端點停在
    // 原格點而裂開）
    for (size_t i = 0; i < vars.size(); ++i)
        for (auto& cp : varCopies[i])
            chains[cp.chain].pts[cp.idx] = {x[i*2], x[i*2+1]};
}

// ---------- BezierFitter：逐邊 Schneider 最小二乘擬合 ----------
// 絕對證據（blackbox-evidence.md Part2 §3）：stat=原始 SSE、fragment merge/swap、切線懲罰。
Point bezierAt(Point p0, Point p1, Point p2, Point p3, double t) {
    double u = 1 - t;
    return {u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x,
            u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y};
}

// fitBezierCurve（絕對證據 Part2 §3.2）：stat = 原始 SSE（像素²，無正規化）
//  m<=0: SSE 0；m=1,2: P1=.75P0+.25P3、P2=.75P3+.25P0，SSE 只算第一內點
//  m=3: 二次 LS（1e-5 正則）升階；m>3: 三次 LS 固定端點（1e-5 正則）
//  time = 弦長正規化參數（computeDataAndTime，確定）
struct FitResult { double sse; Point c1, c2; };
FitResult fitBezierCurveSSE(const std::vector<Point>& pts, int first, int last) {
    // audit7 防護：內部呼叫保證 0<=first<last<n；契約外輸入不越界
    if (pts.empty() || first < 0 || last >= (int)pts.size() || first > last)
        return {0, {0, 0}, {0, 0}};
    Point p0 = pts[first], p3 = pts[last];
    int m = last - first - 1;
    // m<=0（確定）：誤差 0，控制點維持初始化 P1=point(start+1)、P2=point(end-1)
    // audit7：first==last 時夾制索引（原式 pts[first+1] 在尾端越界）
    if (m <= 0) return {0, pts[std::min(first + 1, (int)pts.size() - 1)],
                           pts[std::max(last - 1, 0)]};
    std::vector<double> t(m);
    {
        std::vector<double> cum(m);
        double acc = std::hypot(pts[first + 1].x - p0.x, pts[first + 1].y - p0.y);
        cum[0] = acc;
        for (int i = 1; i < m; ++i) {
            acc += std::hypot(pts[first + 1 + i].x - pts[first + i].x,
                              pts[first + 1 + i].y - pts[first + i].y);
            cum[i] = acc;
        }
        double total = acc + std::hypot(p3.x - pts[last - 1].x, p3.y - pts[last - 1].y);
        if (total == 0) total = 1;
        for (int i = 0; i < m; ++i) t[i] = cum[i] / total;
    }
    if (m <= 2) {
        Point c1{p0.x * 0.75 + p3.x * 0.25, p0.y * 0.75 + p3.y * 0.25};
        Point c2{p3.x * 0.75 + p0.x * 0.25, p3.y * 0.75 + p0.y * 0.25};
        Point interp{p0.x * (1 - t[0]) + p3.x * t[0], p0.y * (1 - t[0]) + p3.y * t[0]};
        double dx = pts[first + 1].x - interp.x, dy = pts[first + 1].y - interp.y;
        return {dx * dx + dy * dy, c1, c2};
    }
    if (m == 3) {
        // 二次 LS 解 Q1：基底 2t(1-t)，右端 data-((1-t)²P0+t²P3)，正則 1e-5
        double A = 1e-5; Point rhs{0, 0};
        for (int i = 0; i < m; ++i) {
            double ti = t[i], basis = 2 * ti * (1 - ti);
            A += basis * basis;
            Point base{p0.x * (1 - ti) * (1 - ti) + p3.x * ti * ti,
                       p0.y * (1 - ti) * (1 - ti) + p3.y * ti * ti};
            rhs.x += basis * (pts[first + 1 + i].x - base.x);
            rhs.y += basis * (pts[first + 1 + i].y - base.y);
        }
        Point q1{rhs.x / A, rhs.y / A};
        double sse = 0;
        for (int i = 0; i < m; ++i) {
            double ti = t[i];
            Point q{p0.x * (1-ti)*(1-ti) + 2*ti*(1-ti)*q1.x + p3.x*ti*ti,
                    p0.y * (1-ti)*(1-ti) + 2*ti*(1-ti)*q1.y + p3.y*ti*ti};
            double dx = pts[first + 1 + i].x - q.x, dy = pts[first + 1 + i].y - q.y;
            sse += dx * dx + dy * dy;
        }
        Point c1{p0.x + (2.0/3.0) * (q1.x - p0.x), p0.y + (2.0/3.0) * (q1.y - p0.y)};
        Point c2{p3.x + (2.0/3.0) * (q1.x - p3.x), p3.y + (2.0/3.0) * (q1.y - p3.y)};
        return {sse, c1, c2};
    }
    // m>3 三次 LS 固定端點
    double M[2][2] = {{1e-5, 0}, {0, 1e-5}};
    Point rhs[2] = {{0, 0}, {0, 0}};
    for (int i = 0; i < m; ++i) {
        double ti = t[i], mt = 1 - ti;
        double b0 = mt*mt*mt, b1 = 3*mt*mt*ti, b2 = 3*mt*ti*ti, b3 = ti*ti*ti;
        // 右端 data-((1-t)³P0+t³P3)，基底 b1/b2 對 P1/P2（audit7 刪死算式）
        Point base{p0.x * b0 + p3.x * b3, p0.y * b0 + p3.y * b3};
        double basis[2] = {b1, b2};
        for (int r = 0; r < 2; ++r) {
            for (int c = 0; c < 2; ++c) M[r][c] += basis[r] * basis[c];
            rhs[r].x += basis[r] * (pts[first + 1 + i].x - base.x);
            rhs[r].y += basis[r] * (pts[first + 1 + i].y - base.y);
        }
    }
    double det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    Point c1 = p0, c2 = p3;
    if (std::fabs(det) > 1e-18) {
        c1 = {(rhs[0].x * M[1][1] - rhs[1].x * M[0][1]) / det,
              (rhs[0].y * M[1][1] - rhs[1].y * M[0][1]) / det};
        c2 = {(M[0][0] * rhs[1].x - M[1][0] * rhs[0].x) / det,
              (M[0][0] * rhs[1].y - M[1][0] * rhs[0].y) / det};
    }
    double sse = 0;
    for (int i = 0; i < m; ++i) {
        Point q = bezierAt(p0, c1, c2, p3, t[i]);
        double dx = pts[first + 1 + i].x - q.x, dy = pts[first + 1 + i].y - q.y;
        sse += dx * dx + dy * dy;
    }
    return {sse, c1, c2};
}

// 擬合一條邊鏈：fragment merge/swap（絕對證據 Part2 §3.3/3.5、Part3 §4.3）
//  初始每節點一個 fragment；mergeMetric=fit(合併)-fitA-fitB < stat_thresh 合併；
//  否則 dislike 條件移動邊界一格；thresh 自 initial 幾何升至 final
//  （倍率 exp(ln(final/initial)/(max_iter*0.5))，後半固定 final，跑滿 max_iter）
//  原版 BezierFitter::execute 無 CG（audit2 C#76/#88）：fit 後直接用
//  fragment fit 結果，不做 findPotential 全域微調
void fitChain(Chain& chain, const Settings& st) {
    std::vector<Point> pts = chain.pts;
    if (chain.closed && pts.size() >= 2) pts.push_back(pts.front());
    int n = (int)pts.size();
    chain.segs.clear();
    chain.fitStart = pts.empty() ? Point{0, 0} : pts.front();
    if (n < 2) return;
    // audit5: 刪除原版不存在的 smooth<=0.001 全直線分支
    // audit16：ce_step 初值=1 坐實（ContourElement ctor dll.c L20549，
    // compaction ce_step=步距差 L11151）。
    // audit17：AA 不抽稀。原版 enumerateBoundaryNodes（dll.c L9594）
    // 每邊界頂點一 node，removeRedundantNodes（L10074）AA 僅刪圖框
    // 共線節點（pattern 段僅非 AA，L10422 !a3），initializeFragments
    // （L3644）逐節點建 fragment；無任何 >=4px 抽稀。舊抽稀使小環
    // 合併級聯斷裂：Small 小環（r~14）抽稀後 span2 合併 SSE=0.41>
    // stat_thresh 0.2 永不合併（span5 SSE 僅 0.0037、dense span28
    // SSE 0.028），節點 221；dense 後 133（官方引用 128）。
    // 非 AA 原版 pattern 刪除未實作，保留抽稀為明示近似（ce_step>1
    // 的節點集合近似），不宣稱證據。
    if (n > 8 && !st.ep.antiAliased) {
        std::vector<Point> thinned;
        thinned.push_back(pts.front());
        double cosT = std::cos(st.cornerDeg * PI / 180.0);
        for (int i = 1; i + 1 < n; ++i) {
            Point v1 = subP(pts[i - 1], pts[i]), v2 = subP(pts[i + 1], pts[i]);
            double l1 = std::hypot(v1.x, v1.y), l2 = std::hypot(v2.x, v2.y);
            bool corner = l1 > 1e-9 && l2 > 1e-9 && dotP(v1, v2) / (l1 * l2) > cosT;
            if (corner || std::hypot(pts[i].x - thinned.back().x, pts[i].y - thinned.back().y) >= 4.0)
                thinned.push_back(pts[i]);
        }
        thinned.push_back(pts.back());
        pts.swap(thinned);
        n = (int)pts.size();
    }
    struct Frag { int start, end; };
    std::vector<Frag> frags;
    for (int i = 0; i + 1 < n; ++i) frags.push_back({i, i + 1});
    std::unordered_map<long long, FitResult> cache;
    auto fit = [&](int a, int b) -> FitResult {
        long long key = ((long long)a << 32) | (unsigned)b;
        auto it = cache.find(key);
        if (it != cache.end()) return it->second;
        FitResult r = fitBezierCurveSSE(pts, a, b);
        cache[key] = r;
        return r;
    };
    auto dislike = [&](const Frag& f, int dStart, int dEnd) {
        double self = fit(f.start, f.end).sse;
        int a = std::max(0, f.start + dStart), b = std::min(n - 1, f.end + dEnd);
        if (b <= a) return 0.0;
        double v = self - fit(a, b).sse;
        if (dEnd > dStart) v = -v;
        return v;
    };
    // maxIter<=0 不跑 merge 迴圈（audit2 C#52，preset 10/20 不受影響）
    int maxIter = st.ep.bezierMaxIterations;
    double thresh = st.ep.bezierStatInitial;
    // factor float 捨入（C#54）：log 結果、除法、exp 結果依序 cast float；
    // final<=initial 時亦照算 factor<1（C#55）；initial<=0 原版 log
    // 無定義，保留 guard 並註明
    double factor = 1.0;
    if (maxIter > 0 && st.ep.bezierStatInitial > 0) {
        // audit3 C#67：log 與除法 double，僅商 cast float
        float quotient = (float)(std::log(st.ep.bezierStatThresh / st.ep.bezierStatInitial) / (maxIter * 0.5));
        factor = (double)(float)std::exp(quotient);
    }
    for (int iter = 0; iter < maxIter; ++iter) {
        // 掃描片段對（證據：只處理有 next 且 next 還有 next 者）
        for (size_t i = 0; i + 2 < frags.size(); ) {
            Frag A = frags[i], B = frags[i + 1];
            double metric = fit(A.start, B.end).sse - fit(A.start, A.end).sse - fit(B.start, B.end).sse;
            if (metric < thresh) {
                frags[i] = {A.start, B.end};
                frags.erase(frags.begin() + i + 1);
                // 合併後跳過合併後片段（audit2 C#61）：原版鏈結掃描
                // 增量讀 A.next（已改指 C），同輪不重比 A 與 C
                ++i;
                continue;
            }
            // swap 邊界一格；長度 guard 不參與決策（audit2 C#64/#66）：
            // 原版無 guard、靠 assert（左移須 A 長度>1、右移須 B 長度>1）；
            // 安全處理：決策成立但 assert 條件不成立時不移動，且不得
            // 改試另一方向
            if (dislike(B, -1, 0) - dislike(A, 0, -1) < 0) {
                if (A.end - A.start > 1) { frags[i].end--; frags[i + 1].start--; }
            } else if (dislike(A, 0, 1) - dislike(B, 1, 0) < 0) {
                if (B.end - B.start > 1) { frags[i].end++; frags[i + 1].start++; }
            }
            ++i;
        }
        if (iter < maxIter * 0.5) thresh *= factor;
        else thresh = st.ep.bezierStatThresh;
    }
    // 最後一對也嘗試合併（原版掃描不處理最後一對，保留其行為會多一段；
    // 此處照證據不處理）
    std::vector<Segment> segs;
    for (auto& f : frags) {
        FitResult r = fit(f.start, f.end);
        segs.push_back({r.c1, r.c2, pts[f.end], false});
    }
    chain.segs = segs;
}

// ---------- 形狀組裝：邊鏈依標籤串成封閉路徑 ----------
// 每條邊鏈只擬合一次；相鄰色塊共用同一組貝茲段（一正一反），保證無縫。
std::vector<Segment> reversedSegs(const Chain& chain) {
    std::vector<Segment> out;
    for (int i = (int)chain.segs.size() - 1; i >= 0; --i) {
        const Segment& s = chain.segs[i];
        Point prev = i == 0 ? chain.fitStart : chain.segs[i - 1].p;
        if (s.line) out.push_back({prev, prev, prev, true});
        else out.push_back({s.c2, s.c1, prev, false});
    }
    return out;
}

// flattenTo renumber（audit9，dll.c L70700-70856 確定）：逐像素 id
// 改寫為段 paletteIndex 後，renumber 切「同 paletteIndex 的
// 4-連通元件」為新段，paletteIndex 由舊段繼承、colorF=palette 色。
// AA 分支中段 flatten（固定 snap 後 L77608、非固定 cluster26 後
// L77715）使後續 flagShadow/split/cluster46 在元件段上運作，
// 與在原 SubPixel 段上運作的 interior/big-small 口徑不同。
// paletteIndex<0 的段（原版 flatten 前先 generate 故不存在）
// 保留為獨立元件並保留 colorF，為產品防護。
SegMap flattenSegMap(const SegMap& sm, const std::vector<Color>& palette,
                     int W, int H) {
    SegMap out;
    out.id.assign(sm.id.size(), -1);
    std::vector<size_t> stack;
    const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1};
    for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
        size_t i = (size_t)y * W + x;
        int sid = sm.id[i];
        if (sid < 0 || sid >= (int)sm.segs.size() || out.id[i] >= 0) continue;
        int pi = sm.segs[sid].paletteIndex;
        int id = (int)out.segs.size();
        out.segs.push_back(SegInfo{});
        out.segs[id].paletteIndex = pi;
        if (pi >= 0 && pi < (int)palette.size())
            colorNormF(palette[pi], out.segs[id].colorF);
        else
            for (int ch = 0; ch < 4; ++ch)
                out.segs[id].colorF[ch] = sm.segs[sid].colorF[ch];
        stack.clear(); stack.push_back(i); out.id[i] = id;
        while (!stack.empty()) {
            size_t cur = stack.back(); stack.pop_back();
            out.segs[id].total++;
            int cx = (int)(cur % (size_t)W), cy = (int)(cur / (size_t)W);
            for (int d = 0; d < 4; ++d) {
                int nx = cx + dx4[d], ny = cy + dy4[d];
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                size_t ni = (size_t)ny * W + nx;
                int nsid = sm.id[ni];
                if (out.id[ni] < 0 && nsid >= 0 &&
                    nsid < (int)sm.segs.size() &&
                    sm.segs[nsid].paletteIndex == pi && pi >= 0) {
                    out.id[ni] = id; stack.push_back(ni);
                }
            }
        }
    }
    return out;
}

// clusterColors（segment-identity-evidence §6 確定）：big=interior>2
// 依 interior 降冪取最大 100；small=interior<=2；門檻=
// computeSegmentCost(small,-1)-margin(0.1)=interior(own)+
// boundaryCached-0.1；候選 interior<thresh 時加
// boundaryCostUpTo(limit=thresh-interior, ref=big)（改標重算、
// 累計>limit 提早停），總成本嚴格<thresh 才收緊並複製 big 的
// colorF+paletteIndex。audit8 前缺 boundary 兩項：interior=0 小段
// 門檻=-0.1 永不複製，與原版 Δboundary 判定不符（已修）。
// 近似標明：boundaryCached 以新鮮 pixelCost 代原版 cache 陣列
// （新舊混雜，boundary-cost §3）；pixelCost 身分口徑同 mergeLoop。
void clusterSegColors(SegMap& sm, const Image& img,
                      const std::vector<Color>& palette,
                      int progressPhase = 46,
                      const EngineParams& ep = EngineParams{}) {
    // clusterColors 進度（dll.c L79475/L79501 確定）：phase 為
    // 呼叫端傳入 26/46，開始 sub0、逐段 (id&3)==0 ratio。
    triggerProgress(progressPhase, 4, 0);
    int W = img.width, H = img.height;
    const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1};
    const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1};
    struct St { int total = 0; SegStat stat; float Q[4] = {0,0,0,0}; // interior Q float[4]（audit15）
                std::vector<int> members; };
    std::vector<St> sts(sm.segs.size());
    for (size_t i = 0; i < sm.id.size(); ++i) {
        int id = sm.id[i];
        if (id < 0 || id >= (int)sts.size()) continue;
        sts[id].total++; sts[id].members.push_back((int)i);
    }
    for (size_t id = 0; id < sts.size(); ++id)
        for (int cur : sts[id].members) {
            int cx = cur % W, cy = cur / W;
            bool interior = true;
            for (int d = 0; d < 8; ++d) {
                int nx = cx + dx8[d], ny = cy + dy8[d];
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                if (sm.id[(size_t)ny * W + nx] != (int)id) { interior = false; break; }
            }
            if (!interior) continue;
            double v[4]; colorNorm(img.pixels[cur], v);
            sts[id].stat.n++;
            for (int ch = 0; ch < 4; ++ch) {
                sts[id].stat.sum[ch] = sts[id].stat.sum[ch] + (float)v[ch];
                sts[id].Q[ch] = sts[id].Q[ch] + (float)(v[ch] * v[ch]);
            }
        }
    auto eff = [&](int segId, double out[4]) {
        const SegInfo& sg = sm.segs[segId];
        if (sg.paletteIndex >= 0 && sg.paletteIndex < (int)palette.size())
            colorNorm(palette[sg.paletteIndex], out);
        else for (int ch = 0; ch < 4; ++ch) out[ch] = sg.colorF[ch];
    };
    auto interiorCost = [&](const St& c, const double ref[4]) {
        if (c.stat.n <= 0) return 0.0;
        double cost = 0;
        for (int ch = 0; ch < 4; ++ch) {
            double mean = c.stat.sum[ch] / c.stat.n;
            cost += std::max(0.0, c.Q[ch] - c.stat.n * mean * mean);
            double d = ref[ch] - mean;
            cost += c.stat.n * d * d;
        }
        return cost;
    };
    std::vector<int> big;
    for (size_t id = 0; id < sts.size(); ++id)
        if (sts[id].stat.n > 2) big.push_back((int)id);
    std::sort(big.begin(), big.end(), [&](int a, int b) {
        if (sts[a].stat.n != sts[b].stat.n) return sts[a].stat.n > sts[b].stat.n;
        return a > b;
    });
    if (big.size() > 100) big.resize(100);
    if (big.empty()) return;
    // pixelCost（同 subPixelMerge 口徑）：refSeg>=0 時 own 改標為 ref
    std::unordered_map<std::string, double> pcCache;
    auto pixelCostC = [&](int cur, int ownSeg, int refSeg) {
        int cx = cur % W, cy = cur / W;
        int ids[9]; int nIds = 0;
        auto addId = [&](int sid) {
            if (refSeg >= 0 && sid == ownSeg) sid = refSeg;
            if (sid < 0 || sid >= (int)sm.segs.size()) return;
            for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return;
            if (nIds < 9) ids[nIds++] = sid;
        };
        addId(sm.id[cur]);
        for (int d = 0; d < 8; ++d) {
            int nx = cx + dx8[d], ny = cy + dy8[d];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            addId(sm.id[(size_t)ny * W + nx]);
        }
        if (nIds == 0) return 1e100;
        std::string key((const char*)&cur, sizeof(cur));
        key.append((const char*)&ownSeg, sizeof(ownSeg));
        key.append((const char*)&refSeg, sizeof(refSeg));
        key.append((const char*)ids, sizeof(int) * nIds);
        auto itc = pcCache.find(key);
        if (itc != pcCache.end()) return itc->second;
        std::vector<std::array<double,4>> cols;
        for (int j = 0; j < nIds; ++j) {
            double c[4]; eff(ids[j], c);
            cols.push_back({c[0], c[1], c[2], c[3]});
        }
        double pix[4]; colorNorm(img.pixels[cur], pix);
        auto wr = weightsFinderQP(cols, pix);
        double w = wr.w.empty() ? 1 : wr.w[0];
        double cost = pixelCostNorm(pix, wr.pred)
            + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w)
            + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w);
        pcCache.emplace(std::move(key), cost);
        return cost;
    };
    std::vector<int> seenStamp(sm.id.size(), 0);
    int stamp = 0;
    for (size_t id = 0; id < sts.size(); ++id) {
        if ((id & 3) == 0)
            triggerProgressRatio(progressPhase, 4, (long long)id, (long long)sts.size());
        if (sts[id].stat.n > 2) continue; // small 含死段（§6）；死段 boundary 空、門檻-0.1 永不複製
        // boundarySet：自段 boundary 像素 ∪ 鄰段相鄰像素，升冪（§2 確定）
        std::vector<int> boundarySet;
        ++stamp;
        for (int cur : sts[id].members) {
            int cx = cur % W, cy = cur / W;
            bool boundary = false;
            for (int d = 0; d < 8; ++d) {
                int nx = cx + dx8[d], ny = cy + dy8[d];
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                size_t ni = (size_t)ny * W + nx;
                if (sm.id[ni] != (int)id) {
                    boundary = true;
                    if (seenStamp[ni] != stamp) { seenStamp[ni] = stamp; boundarySet.push_back((int)ni); }
                }
            }
            if (boundary && seenStamp[cur] != stamp) {
                seenStamp[cur] = stamp; boundarySet.push_back(cur);
            }
        }
        std::sort(boundarySet.begin(), boundarySet.end());
        double own[4]; eff((int)id, own);
        double boundaryCached = 0;
        for (int cur : boundarySet) {
            if (sm.id[cur] < 0) continue;
            boundaryCached += pixelCostC(cur, (int)id, -1);
        }
        double thresh = interiorCost(sts[id], own) + boundaryCached - ep.colorClusterMargin; // audit11
        int best = -1;
        for (int b : big) {
            if (b == (int)id) continue;
            double ref[4]; eff(b, ref);
            double interior = interiorCost(sts[id], ref);
            if (!(interior < thresh)) continue; // 原版 interior>=thresh 跳過候選
            double limit = thresh - interior, bc = 0;
            for (int cur : boundarySet) {
                if (sm.id[cur] < 0) continue;
                bc += pixelCostC(cur, (int)id, b);
                if (bc > limit) break; // boundaryCostUpTo 提早停（確定）
            }
            double cost = interior + bc;
            if (cost < thresh) { thresh = cost; best = b; }
        }
        if (best >= 0) {
            sm.segs[id].paletteIndex = sm.segs[best].paletteIndex;
            for (int ch = 0; ch < 4; ++ch)
                sm.segs[id].colorF[ch] = sm.segs[best].colorF[ch];
            pcCache.clear(); // eff 色已變，快取失效（原版 cache 不更新為新舊混雜近似差）
        }
    }
}

// ---------- flagShadowSegments + splitAndMergeFlagged（audit10） ----------
// 證據：exportFeatureFile 欄名表（dll.c L79948，41 名/42 doubles，
// f41 無名）＋ updateAllFeatureVectors L82281-84050 ＋
// flagShadowSegments L84051-84220 ＋ splitAndMergeFlagged L80925-82280
// ＋ isProbablyShadowingSegment L45120 ＋ isProbablyNotFalsePositive
// L45053 ＋ computePixelAntiAliasingSwapCost(InDirection) L68744-68960
// ＋ rebuildSubPixelSegments L73346（8/24 鄰 interior/boundarySet、
// colorF interior median/mean）＋ SignalImage::initialize L28064
// （右/左/下/上鏡射）＋ BoundaryMask::update8(2) L27097。
// 流程：resetPaletteIndices → rebuild(27,8鄰,renumber) → 42 特徵 →
// 決策樹標 flags bit0 → split rebuild(32,24鄰,skipRenumber,保留
// flags) → beforeCost=interiorCost+Σboundary pixelCostCache →
// 逐 flagged 段貪婪逐像素改屬（4 鄰非 flagged 段中鄰像素色差
// 最小者，成本最小像素先）→ renumber+initialize(36) 算 afterCost
// → 還原試算圖 → f33-38 填入、isProbablyNotFalsePositive 不成立
// 者還原原段 → renumber+initialize(43)。
// 推定/偏離：Config+264 類別值 audit11 坐實為副檔名類別
// （gif0/jpg,jpeg1/png2/其他-1，見 vectorize）；f7 curve_srs
// 照偽 C 與 f1 同值（疑原版 bug）；特徵以
// double 計（原版 float 訊號/共變異）；貪婪改屬以 PQ+懶重算代
// 原版 O(n^2) 清單掃描（平手以掃描序）；f33-38/f40 原版未初始化
// 記憶體，我方零初始化（split 使用前覆寫 f33-38）；空段/零分母
// 原版 NaN/Inf，我方防護為 0。
bool isProbablyShadowing(const double f[42]) {
    if (f[23] >= 0.00402429) {
        if (f[23] >= 0.0241458 || f[5] >= 0.0473801) return false;
        if (f[22] < 0.0138127) return f[39] >= 0.0102382;
        return true;
    }
    if (f[18] >= 1.5) {
        if (f[20] >= 0.5) {
            if (f[19] >= 0.5) {
                if (f[41] < 0.449972) {
                    if (f[21] >= 0.118876) return f[11] < 5.5;
                    return f[0] < 41.535;
                }
                return false;
            }
            return f[1] < 0.0112894;
        }
        return false;
    }
    if (f[14] >= 1.5) {
        if (f[5] >= 0.0491163) return f[22] >= 0.196468;
        return f[20] < 1.5;
    }
    return false;
}
bool isProbablyNotFalsePositive(int category, const double f[42]) {
    if (f[37] >= 3.57554) return f[35] < 0.00258463;
    if (f[28] >= 0.0442212) {
        if (!category) return true;
        if (f[34] < 0.694472) return f[0] >= 3.09081;
        return false;
    }
    if (f[39] < 0.00627504 && (category < 1 || category > 2))
        return f[4] >= 0.934367;
    return true;
}
// renumber：同 id 4-連通元件切新段（掃描序），paletteIndex/colorF
// 由來源段繼承（rebuild 隨即重算 colorF）。
void renumberComponents(SegMap& sm, int W, int H) {
    SegMap out;
    out.id.assign(sm.id.size(), -1);
    std::vector<size_t> stack;
    const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1};
    for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
        size_t i = (size_t)y * W + x;
        int sid = sm.id[i];
        if (sid < 0 || sid >= (int)sm.segs.size() || out.id[i] >= 0) continue;
        int id = (int)out.segs.size();
        out.segs.push_back(sm.segs[sid]);
        out.segs[id].total = 0;
        stack.clear(); stack.push_back(i); out.id[i] = id;
        while (!stack.empty()) {
            size_t cur = stack.back(); stack.pop_back();
            out.segs[id].total++;
            int cx = (int)(cur % (size_t)W), cy = (int)(cur / (size_t)W);
            for (int d = 0; d < 4; ++d) {
                int nx = cx + dx4[d], ny = cy + dy4[d];
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                size_t ni = (size_t)ny * W + nx;
                if (out.id[ni] < 0 && sm.id[ni] == sid) {
                    out.id[ni] = id; stack.push_back(ni);
                }
            }
        }
    }
    sm = std::move(out);
}
struct ShadowSegStat {
    // audit15：totalS/totalQ/interior S/Q 皆 float[4]
    // （segment+12/+100/+116/+132，segment-identity 證據確定）
    int total = 0, interior = 0;
    float sum[4] = {0,0,0,0}, Q[4] = {0,0,0,0};
    float intSum[4] = {0,0,0,0}, intQ[4] = {0,0,0,0};
    std::vector<int> members, boundarySet;
};
// rebuild 統計：connected24=0 用 8 鄰、=1 用 24 鄰（5x5 除中心）；
// interior=鄰居全同段或出界；boundarySet=自段 boundary 像素 ∪
// 鄰段相鄰像素（升冪）；colorF=interior>2 逐通道 median
// （nth_element n/2，byte/255）、<=2 total mean。
std::vector<ShadowSegStat> shadowRebuild(SegMap& sm, const Image& img,
                                         bool connected24) {
    int W = img.width, H = img.height;
    std::vector<ShadowSegStat> sts(sm.segs.size());
    for (size_t i = 0; i < sm.id.size(); ++i) {
        int id = sm.id[i];
        if (id < 0 || id >= (int)sts.size()) continue;
        sts[id].total++; sts[id].members.push_back((int)i);
        double v[4]; colorNorm(img.pixels[i], v);
        for (int ch = 0; ch < 4; ++ch) {
            sts[id].sum[ch] = sts[id].sum[ch] + (float)v[ch];
            sts[id].Q[ch] = sts[id].Q[ch] + (float)(v[ch] * v[ch]);
        }
    }
    int R = connected24 ? 2 : 1;
    std::vector<int> seen(sm.id.size(), 0);
    int stamp = 0;
    for (size_t id = 0; id < sts.size(); ++id) {
        sm.segs[id].total = sts[id].total;
        std::vector<std::array<uint8_t,4>> interiorVals;
        ++stamp;
        for (int cur : sts[id].members) {
            int cx = cur % W, cy = cur / W;
            bool boundary = false;
            for (int dy = -R; dy <= R; ++dy) for (int dx = -R; dx <= R; ++dx) {
                if (!dx && !dy) continue;
                int nx = cx + dx, ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                size_t ni = (size_t)ny * W + nx;
                if (sm.id[ni] != (int)id) {
                    boundary = true;
                    if (seen[ni] != stamp) {
                        seen[ni] = stamp;
                        sts[id].boundarySet.push_back((int)ni);
                    }
                }
            }
            if (boundary) {
                if (seen[cur] != stamp) {
                    seen[cur] = stamp;
                    sts[id].boundarySet.push_back(cur);
                }
            } else {
                sts[id].interior++;
                Color c = img.pixels[cur];
                interiorVals.push_back({c.r, c.g, c.b, c.a});
                double v[4]; colorNorm(c, v);
                for (int ch = 0; ch < 4; ++ch) {
                    sts[id].intSum[ch] = sts[id].intSum[ch] + (float)v[ch];
                    sts[id].intQ[ch] = sts[id].intQ[ch] + (float)(v[ch] * v[ch]);
                }
            }
        }
        std::sort(sts[id].boundarySet.begin(), sts[id].boundarySet.end());
        if (sts[id].total > 0) {
            if (sts[id].interior > 2) {
                for (int ch = 0; ch < 4; ++ch) {
                    std::vector<uint8_t> vals;
                    vals.reserve(interiorVals.size());
                    for (auto& a : interiorVals) vals.push_back(a[ch]);
                    std::nth_element(vals.begin(),
                                     vals.begin() + vals.size() / 2,
                                     vals.end());
                    sm.segs[id].colorF[ch] = vals[vals.size() / 2] / 255.0;
                }
            } else {
                for (int ch = 0; ch < 4; ++ch)
                    sm.segs[id].colorF[ch] = sts[id].sum[ch] / sts[id].total;
            }
        }
    }
    return sts;
}
void flagShadowSplit(SegMap& sm, const Image& img, int category,
                     const EngineParams& ep = EngineParams{}) {
    int W = img.width, H = img.height;
    if (W <= 0 || H <= 0 || sm.segs.empty()) return;
    const int dx8[8] = {1, 0, -1, 0, -1, 1, -1, 1};
    const int dy8[8] = {0, 1, 0, -1, 1, -1, -1, 1};
    // updateAllFeatureVectors：resetPaletteIndices + rebuild(27)
    for (auto& sg : sm.segs) sg.paletteIndex = -1;
    triggerProgress(27, 4, 0);
    renumberComponents(sm, W, H);
    auto sts = shadowRebuild(sm, img, false);
    int nSeg = (int)sm.segs.size();
    triggerProgress(30, 4, 0);
    // SignalImage s1/s2（右/左/下/上鏡射）+ BoundaryMask update8(2)
    std::vector<float> sig1(sm.id.size(), 0), sig2(sm.id.size(), 0);
    {
        const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1};
        auto pxNorm = [&](int x, int y, double v[4]) {
            if (x < 0) x = W > 1 ? 1 : 0; else if (x >= W) x = W > 1 ? W - 2 : 0;
            if (y < 0) y = H > 1 ? 1 : 0; else if (y >= H) y = H > 1 ? H - 2 : 0;
            colorNorm(img.at(x, y), v);
        };
        for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
            double p[4]; pxNorm(x, y, p);
            double s1 = 0, avg[4] = {0,0,0,0};
            for (int d = 0; d < 4; ++d) {
                double q[4]; pxNorm(x + dx[d], y + dy[d], q);
                for (int ch = 0; ch < 4; ++ch) {
                    double df = p[ch] - q[ch];
                    s1 += df * df; avg[ch] += q[ch] * 0.25;
                }
            }
            double s2 = 0;
            for (int ch = 0; ch < 4; ++ch) {
                double df = p[ch] - avg[ch]; s2 += df * df;
            }
            sig1[(size_t)y * W + x] = (float)s1;
            sig2[(size_t)y * W + x] = (float)s2;
        }
    }
    std::vector<unsigned char> bmask(sm.id.size(), 0);
    for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) {
        size_t i = (size_t)y * W + x;
        if (sm.id[i] == sm.id[i+1] && sm.id[i] == sm.id[i+W] &&
            sm.id[i] == sm.id[i+W+1]) continue;
        bmask[i] = bmask[i+1] = bmask[i+W] = bmask[i+W+1] = 2;
    }
    for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) {
        size_t i = (size_t)y * W + x;
        if (bmask[i] <= 1 && bmask[i+1] <= 1 && bmask[i+W] <= 1 &&
            bmask[i+W+1] <= 1) continue;
        if (!bmask[i]) bmask[i] = 1;
        if (!bmask[i+1]) bmask[i+1] = 1;
        if (!bmask[i+W]) bmask[i+W] = 1;
        if (!bmask[i+W+1]) bmask[i+W+1] = 1;
    }
    std::vector<std::array<double,42>> feat(nSeg);
    for (auto& f : feat) f.fill(0);
    std::vector<std::array<double,16>> outer(nSeg);
    for (auto& o : outer) o.fill(0);
    for (size_t i = 0; i < sm.id.size(); ++i) {
        int id = sm.id[i];
        if (id < 0 || id >= nSeg) continue;
        auto& f = feat[id];
        f[0] += sig1[i]; f[1] += sig2[i];
        f[6] += std::sqrt(std::max(0.0, (double)sig1[i]));
        f[7] += sig2[i]; // 偽 C curve_srs 與 curve_ssq 同累加（疑原版 bug）
        if (!bmask[i]) f[10] += 1.0;
        double v[4]; colorNorm(img.pixels[i], v);
        for (int a = 0; a < 4; ++a)
            for (int b = 0; b < 4; ++b) outer[id][a*4+b] += v[a] * v[b];
    }
    triggerProgress(30, 4, 1);
    // 共變異數主特徵向量冪迭代（初值 1 向量、至多 10 次、
    // |Δeig|<1e-6 停）；f41 隨後累主軸外殘差平方和
    std::vector<std::array<double,4>> eigvec(nSeg, {0,0,0,0});
    for (int id = 0; id < nSeg; ++id) {
        feat[id][41] = 0;
        if (sts[id].total <= 0) continue;
        double mean[4], cov[4][4];
        for (int a = 0; a < 4; ++a) mean[a] = sts[id].sum[a] / sts[id].total;
        for (int a = 0; a < 4; ++a)
            for (int b = 0; b < 4; ++b)
                cov[a][b] = outer[id][a*4+b] / sts[id].total - mean[a] * mean[b];
        double vec[4] = {1,1,1,1}, prev = 0;
        for (int iter = 0; iter < 10; ++iter) {
            double cv[4] = {0,0,0,0};
            for (int a = 0; a < 4; ++a)
                for (int b = 0; b < 4; ++b) cv[a] += cov[a][b] * vec[b];
            if (iter == 0) for (int a = 0; a < 4; ++a) vec[a] = cv[a];
            double norm = std::sqrt(vec[0]*vec[0] + vec[1]*vec[1] +
                                    vec[2]*vec[2] + vec[3]*vec[3]);
            if (norm > 0) for (int a = 0; a < 4; ++a) vec[a] /= norm;
            for (int a = 0; a < 4; ++a) eigvec[id][a] = vec[a];
            double cv2[4] = {0,0,0,0};
            for (int a = 0; a < 4; ++a)
                for (int b = 0; b < 4; ++b) cv2[a] += cov[a][b] * vec[b];
            double eig = vec[0]*cv2[0] + vec[1]*cv2[1] +
                         vec[2]*cv2[2] + vec[3]*cv2[3];
            if (std::fabs(prev - eig) < 1e-6) break;
            prev = eig;
            for (int a = 0; a < 4; ++a) vec[a] = cv2[a];
        }
    }
    triggerProgress(30, 4, 2);
    for (size_t i = 0; i < sm.id.size(); ++i) {
        int id = sm.id[i];
        if (id < 0 || id >= nSeg || sts[id].total <= 0) continue;
        double v[4], d[4], proj = 0;
        colorNorm(img.pixels[i], v);
        for (int a = 0; a < 4; ++a) {
            d[a] = v[a] - sts[id].sum[a] / sts[id].total;
            proj += d[a] * eigvec[id][a];
        }
        double res = 0;
        for (int a = 0; a < 4; ++a) {
            double r = d[a] - proj * eigvec[id][a];
            res += r * r;
        }
        feat[id][41] += res;
    }
    triggerProgress(30, 4, 3);
    auto grayOf = [&](int id) {
        const float* c = sm.segs[id].colorF; // RGBA 序，權重 0.30/0.59/0.11
        return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    };
    for (int id = 0; id < nSeg; ++id) {
        auto& f = feat[id];
        double total = sts[id].total;
        f[2] = f[0] < 0 ? f[0] : std::sqrt(f[0]);
        f[3] = f[1] < 0 ? f[1] : std::sqrt(f[1]);
        if (total > 0) {
            double g0 = f[0] / total, g1 = f[1] / total;
            f[4] = g0 < 0 ? g0 : std::sqrt(g0);
            f[5] = g1 < 0 ? g1 : std::sqrt(g1);
            f[25] = g0; f[26] = g1;
            f[27] = f[2] / total; f[28] = f[3] / total;
            f[29] = f[4] / total; f[30] = f[5] / total;
            f[31] = f[6] / total; f[32] = f[7] / total;
        }
        f[8] = total;
        f[9] = sts[id].interior;
        f[39] = 1.0213465204402346e100;
        for (int o = 0; o < nSeg; ++o) {
            if (sts[o].interior <= 10) continue;
            double co[4] = {sm.segs[o].colorF[0], sm.segs[o].colorF[1],
                            sm.segs[o].colorF[2], sm.segs[o].colorF[3]};
            double dist = pixelCostNormF(sm.segs[id].colorF, co);
            if (f[39] > dist) f[39] = dist;
        }
        f[21] = grayOf(id);
        if (total > 0) {
            double var = 0;
            for (int ch = 0; ch < 4; ++ch) {
                double mean = sts[id].sum[ch] / total;
                var += sts[id].Q[ch] / total - mean * mean;
            }
            f[22] = var;
        }
        f[23] = sts[id].boundarySet.empty() ? 0
            : (double)sts[id].interior / (double)sts[id].boundarySet.size();
        if (sts[id].boundarySet.empty()) {
            f[11] = -1.0;
            f[24] = H > 0 ? (double)W / H : 0;
        } else {
            std::set<int> neigh;
            int minX = W, maxX = 0, minY = H, maxY = 0;
            for (int cur : sts[id].boundarySet) {
                neigh.insert(sm.id[cur]);
                int cx = cur % W, cy = cur / W;
                minX = std::min(minX, cx); maxX = std::max(maxX, cx);
                minY = std::min(minY, cy); maxY = std::max(maxY, cy);
            }
            f[11] = (double)neigh.size() - 1.0;
            f[24] = (maxY > minY)
                ? (double)(maxX - minX) / (double)(maxY - minY) : 1e100;
            for (int nid : neigh) {
                if (nid == id || nid < 0 || nid >= nSeg) continue;
                int ni = sts[nid].interior, nt = sts[nid].total;
                if (ni == 0) f[12] += 1;
                if (ni > 4) { f[16] += 1; if (ni > 9) { f[17] += 1;
                    if (ni > 14) f[18] += 1; } }
                if (nt > 4) { f[13] += 1; if (nt > 9) { f[14] += 1;
                    if (nt > 14) f[15] += 1; } }
                if (grayOf(nid) <= f[21]) f[20] += 1; else f[19] += 1;
            }
        }
    }
    triggerProgress(30, 4, 4);
    std::vector<char> flagged(nSeg, 0);
    int nFlagged = 0;
    for (int id = 0; id < nSeg; ++id)
        if (sts[id].total > 0 && isProbablyShadowing(feat[id].data())) {
            flagged[id] = 1; nFlagged++;
        }
    if (std::getenv("VEC_DEBUG_SEG")) {
        std::fprintf(stderr, "[seg] flagShadow segs=%d flagged=%d\n",
                     nSeg, nFlagged);
        for (int id = 0; id < nSeg; ++id)
            if (!flagged[id] && sts[id].total > 0)
                std::fprintf(stderr,
                    "[seg] unflagged seg=%d total=%d interior=%d "
                    "color=%.3f,%.3f,%.3f,%.3f f23=%.5f f5=%.5f f22=%.5f\n",
                    id, sts[id].total, sts[id].interior,
                    sm.segs[id].colorF[0], sm.segs[id].colorF[1],
                    sm.segs[id].colorF[2], sm.segs[id].colorF[3],
                    feat[id][23], feat[id][5], feat[id][22]);
    }
    triggerProgress(31, 4, 0);
    triggerProgress(31, 4, 1);
    if (!nFlagged) return;
    // split：rebuild(32,24鄰,skipRenumber) 後算 beforeCost
    triggerProgress(32, 4, 0);
    auto sts24 = shadowRebuild(sm, img, true);
    // pixelCost 鄰居集合隨 connected24（rebuild 寫入 segm+120）：
    // beforeCost 的 cache 在 24 鄰 rebuild 後填、afterCost 在
    // initialize 的 8 鄰 rebuild 後算（boundary-cost §1.3）。
    auto pixelCost = [&](int cur, bool connected24) {
        int cx = cur % W, cy = cur / W;
        int ids[9]; int nIds = 0;
        auto addId = [&](int sid) {
            if (sid < 0 || sid >= (int)sm.segs.size()) return;
            for (int j = 0; j < nIds; ++j) if (ids[j] == sid) return;
            if (nIds < 9) ids[nIds++] = sid;
        };
        addId(sm.id[cur]);
        for (int d = 0; d < 8; ++d) {
            int nx = cx + dx8[d], ny = cy + dy8[d];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            addId(sm.id[(size_t)ny * W + nx]);
        }
        if (connected24)
            for (int dy = -2; dy <= 2; ++dy)
                for (int dx = -2; dx <= 2; ++dx) {
                    if (std::max(std::abs(dx), std::abs(dy)) != 2) continue;
                    int nx = cx + dx, ny = cy + dy;
                    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                    addId(sm.id[(size_t)ny * W + nx]);
                }
        if (!nIds) return 1e100;
        std::vector<std::array<double,4>> cols;
        for (int j = 0; j < nIds; ++j) {
            const float* c = sm.segs[ids[j]].colorF;
            cols.push_back({c[0], c[1], c[2], c[3]});
        }
        double pix[4]; colorNorm(img.pixels[cur], pix);
        auto wr = weightsFinderQP(cols, pix);
        double w = wr.w.empty() ? 1 : wr.w[0];
        return pixelCostNorm(pix, wr.pred)
            + ep.selfWeightPenaltyLow * std::max(0.0, 1 - w)
            + ep.selfWeightPenaltyHigh * std::max(0.0, ep.selfWeightEps - w);
    };
    struct FlaggedWork {
        int seg = -1;
        std::vector<int> own, boundary;
        double before = 0, after = 0;
    };
    std::vector<FlaggedWork> works;
    triggerProgress(35, 4, 0);
    for (int id = 0; id < nSeg; ++id) {
        if (!flagged[id]) continue;
        FlaggedWork wk; wk.seg = id;
        wk.own = sts24[id].members;
        double interiorCost = 0;
        if (sts24[id].interior > 0) {
            for (int ch = 0; ch < 4; ++ch) {
                double mean = sts24[id].intSum[ch] / sts24[id].interior;
                interiorCost += std::max(0.0, sts24[id].intQ[ch] -
                    sts24[id].interior * mean * mean);
                double d = sm.segs[id].colorF[ch] - mean;
                interiorCost += sts24[id].interior * d * d;
            }
        }
        wk.before = interiorCost;
        for (int cur : sts24[id].boundarySet) {
            wk.before += pixelCost(cur, true);
            if (sm.id[cur] != id) wk.boundary.push_back(cur);
        }
        works.push_back(std::move(wk));
    }
    triggerProgress(35, 4, 1);
    triggerProgress(35, 4, 2);
    triggerProgress(35, 4, 3);
    // 貪婪改屬：逐 flagged 段，成本最小像素先（PQ+懶重算）
    const int dx4[4] = {-1, 1, 0, 0}, dy4[4] = {0, 0, -1, 1};
    for (auto& wk : works) {
        auto swapCost = [&](int cur, int& outSeg) {
            double best = 1e10; outSeg = -1;
            int cx = cur % W, cy = cur / W;
            double pix[4]; colorNorm(img.pixels[cur], pix);
            for (int d = 0; d < 4; ++d) {
                int nx = cx + dx4[d], ny = cy + dy4[d];
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                size_t ni = (size_t)ny * W + nx;
                int nid = sm.id[ni];
                if (nid < 0 || nid >= nSeg || flagged[nid]) continue;
                double q[4]; colorNorm(img.pixels[ni], q);
                double cost = pixelCostNorm(pix, q);
                if (cost < best) { best = cost; outSeg = nid; }
            }
            return best;
        };
        using Node = std::tuple<double,int,int>; // cost, 掃描序, pixel
        std::priority_queue<Node, std::vector<Node>, std::greater<Node>> pq;
        for (size_t k = 0; k < wk.own.size(); ++k) {
            int outSeg; double c = swapCost(wk.own[k], outSeg);
            pq.emplace(c, (int)k, wk.own[k]);
        }
        size_t remaining = wk.own.size();
        while (remaining > 0 && !pq.empty()) {
            auto [cost, order, cur] = pq.top(); pq.pop();
            if (sm.id[cur] != wk.seg) continue; // 已改屬
            int outSeg; double now = swapCost(cur, outSeg);
            if (now != cost) { pq.emplace(now, order, cur); continue; }
            sm.id[cur] = outSeg; // 無候選時 -1（原版同，後續 renumber 跳過）
            remaining--;
        }
    }
    triggerProgress(35, 4, 4);
    // 試算：備份改屬圖 → renumber+initialize(36) → afterCost → 還原
    std::vector<int> backupId = sm.id;
    std::vector<SegInfo> backupSegs = sm.segs;
    renumberComponents(sm, W, H);
    triggerProgress(36, 4, 0);
    shadowRebuild(sm, img, false);
    triggerProgress(42, 4, 0);
    for (auto& wk : works) {
        wk.after = 0;
        for (int cur : wk.own) wk.after += pixelCost(cur, false);
        for (int cur : wk.boundary) wk.after += pixelCost(cur, false);
    }
    triggerProgress(42, 4, 1);
    sm.id = backupId;
    sm.segs = backupSegs;
    for (auto& wk : works) {
        double count = (double)(wk.own.size() + wk.boundary.size());
        auto& f = feat[wk.seg];
        f[33] = wk.before; f[34] = wk.after;
        f[35] = count > 0 ? wk.before / count : 0;
        f[36] = count > 0 ? wk.after / count : 0;
        f[37] = wk.after - wk.before;
        f[38] = count > 0 ? f[37] / count : 0;
        bool keep = isProbablyNotFalsePositive(category, f.data());
        if (std::getenv("VEC_DEBUG_SEG"))
            std::fprintf(stderr,
                "[seg] split seg=%d own=%zu boundary=%zu before=%.4f "
                "after=%.4f f28=%.5f f35=%.5f f37=%.4f f39=%.5f keep=%d\n",
                wk.seg, wk.own.size(), wk.boundary.size(), wk.before,
                wk.after, f[28], f[35], f[37], f[39], (int)keep);
        if (!keep)
            for (int cur : wk.own) sm.id[cur] = wk.seg;
    }
    triggerProgress(42, 4, 2);
    renumberComponents(sm, W, H);
    triggerProgress(43, 4, 0);
    shadowRebuild(sm, img, false);
}

} // namespace

EngineParams presetParams(int type, int detail) {
    // 全部數值來自 presets.md（DLL 明文參數，確定）；欄位順序 type×detail
    struct Row {
        int typeCode; bool aa; int noise; int segIter; double lamInit, lamFinal;
        int minPx; double prior[3]; double lenPen[3]; bool enabled[3]; bool punct[3];
        double punctFlat, punctCorner, statFinal;
    };
    static const Row table[3][3] = {
        {{0,false,0,50,0.0001,1.0,4,{20,20,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.7},
         {1,false,0,50,0.0001,0.5,4,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.6},
         {2,false,0,50,0.0001,0.1,3,{10,10,20},{5,0.5,0.1},{1,1,1},{0,1,0},0.2,1.2,0.5}},
        {{3,true,2,50,0.0001,1.0,0,{5,5,5},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2},
         {4,true,1,50,0.0001,0.5,0,{1,1,1},{5,0.5,0.5},{1,1,1},{0,1,0},0.4,1.0,0.2},
         {5,true,0,50,0.0001,0.1,0,{0.1,0.02,0.9},{0.5,0.1,0.01},{1,1,1},{0,1,0},0.4,0.5,0.2}},
        {{6,false,3,100,0.001,10.0,2,{5,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,10.0},
         {7,false,2,75,0.001,1.0,4,{2,1,1},{0.5,0.5,0.5},{1,0,0},{0,0,0},0.2,1.2,3.0},
         {8,false,1,50,0.001,0.1,7,{1,1,1},{0.5,0.5,0.5},{1,0,0},{0,1,0},0.2,1.2,0.5}},
    };
    type = std::max(0, std::min(2, type));
    detail = std::max(0, std::min(2, detail));
    const Row& r = table[type][detail];
    EngineParams ep;
    ep.typeCode = r.typeCode; ep.antiAliased = r.aa; ep.noiseOrder = r.noise;
    ep.costPerColor = 0.15; ep.segIterations = r.segIter;
    ep.lambdaInitial = r.lamInit; ep.lambdaFinal = r.lamFinal; ep.minPixels = r.minPx;
    for (int i = 0; i < 3; ++i) {
        ep.priorStrengths[i] = r.prior[i];
        ep.lengthPenalties[i] = r.lenPen[i];
        ep.phaseEnabled[i] = r.enabled[i];
        ep.punctureAfter[i] = r.punct[i];
    }
    ep.priorStrength = r.prior[1];
    ep.lengthPenalty = r.lenPen[1];
    ep.punctureFlatnessThresh = r.punctFlat;
    ep.punctureCornerThresh = r.punctCorner;
    ep.bezierStatThresh = r.statFinal;
    ep.riseFraction = 0.4;
    ep.bezierMaxIterations = type == 2 ? 10 : 20;      // 證據確定
    ep.bezierStatInitial = type == 2 ? 1e-4 : 1e-8;    // 證據確定
    ep.lambdaPre = type == 2 ? 0.001 : 0.0001;         // 證據確定
    // CG preset 表（detail 三檔相同，確定）
    static const int cgRestartT[3][3] = {{10,100,100},{5,25,25},{5,5,5}};
    static const int cgMaxIterT[3][3] = {{30,200,500},{30,225,300},{200,200,200}};
    for (int i = 0; i < 3; ++i) {
        ep.cgLineType[i] = type == 1 ? 5 : 0;
        ep.cgRestart[i] = cgRestartT[type][i];
        ep.cgMaxIter[i] = cgMaxIterT[type][i];
        ep.cgMinIter[i] = i == 0 ? 10 : i == 1 ? 50 : 20;
        ep.cgKnockOut[i] = (type == 2 && i == 0) ? 5 : 10;
        ep.cgRelTol[i] = (type == 1 && i == 2) ? 2e-5 : 1e-5;
        ep.cgAbsTol[i] = (type == 1 && i == 2) ? 0.01 : 1e-5;
    }
    ep.cgMinEps = type == 2 ? 1e-4 : 1e-6;
    // audit2 參數（presets.md 明文）：hist bins/26 連通全 1、
    // size penalty weight 全 0/power 全 1、renum 週期 logo_aa 5 其餘 1、
    // measurement logo_aa=1 其餘 0、prior type 全 3
    ep.use16HistBins = true;
    ep.use26ConnectedPeaks = true;
    ep.sizePenaltyWeight = 0;
    ep.sizePenaltyPower = 1;
    ep.numIterBtwnRenum = type == 1 ? 5 : 1;
    ep.useOverSegDiagExtr = type == 0; // presets.md：logo 1，其餘 0
    ep.perturbationRange = (type == 1 && detail == 2) ? 0.1 : 0.01; // audit11 presets.md
    for (int i = 0; i < 3; ++i) {
        ep.measurementTypes[i] = type == 1 ? 1 : 0;
        ep.priorTypes[i] = 3;
    }
    return ep;
}

namespace {
// audit12 絕對證據（dll.c L64561 Preprocessor::loadFromMemory）：
// 核心工作圖為 premultiplied RGBA——載入時 RGB 逐通道
// (int)((double)ch * (a/255.0)) 截斷、alpha 不變；分類/palette/
// 分割/cluster/flag/平滑量測全在此表示上運算。audit5 已坐實但
// 未修（架構差異），本輪 Transparency 上游深挖確認其為碎段化
// 主因（白透明 (255,255,255,0) 在原版為 (0,0,0,0)，與黑不透明
// 僅差 alpha 通道；我方 straight 表示使其成獨立色群）。
Image premultiplyImage(const Image& img) {
    Image out = img;
    for (auto& c : out.pixels) {
        double a = c.a / 255.0;
        c.r = (uint8_t)(int)((double)c.r * a);
        c.g = (uint8_t)(int)((double)c.g * a);
        c.b = (uint8_t)(int)((double)c.b * a);
    }
    return out;
}
// audit12 絕對證據（dll.c L91668 VmController::ensureFlattened）：
// 壓平在 premultiplied 圖上合成 out = premult + (1-a)*bg（四通道
// float 運算，bg 先量化 byte 再 *0.0039215689f），輸出 byte =
// (int)(float)(v*255.0f + 0.5f)；alpha 通道同式合成（bg 不透明
// 時為 255）。mode 1=白底、2=自訂底（產品對應既有）。
Image coreWorkImage(const Image& img, const Settings& st) {
    Image work = premultiplyImage(img);
    if (st.flattenMode == 1 || st.flattenMode == 2) {
        Color bg = st.flattenMode == 1 ? Color{255, 255, 255, 255}
                                       : st.flattenColor;
        float bgN[4] = {bg.r * 0.0039215689f, bg.g * 0.0039215689f,
                        bg.b * 0.0039215689f, bg.a * 0.0039215689f};
        for (auto& c : work.pixels) {
            float p[4] = {c.r * 0.0039215689f, c.g * 0.0039215689f,
                          c.b * 0.0039215689f, c.a * 0.0039215689f};
            float t = 1.0f - p[3];
            auto q = [](float v) {
                int n = (int)(float)(v * 255.0f + 0.5f);
                return (uint8_t)std::max(0, std::min(255, n));
            };
            c.r = q(p[0] + t * bgN[0]);
            c.g = q(p[1] + t * bgN[1]);
            c.b = q(p[2] + t * bgN[2]);
            c.a = q(p[3] + t * bgN[3]);
        }
    }
    // audit12：原版無像素濾波——ensureFiltered（dll.c L64475）、
    // setPixels（L64552）、setDownsampledPixels 僅在 filter_type
    // 1..3 時設 filtered 旗標，不改像素；reduce_noise_order
    // （CoreEngine+1348）全偽 C 僅註冊、無消費者，Preprocessor
    // 全部方法不讀 +4。先前 median 3x3 為推定形式，無證據，
    // 移除（st.preprocess/ep.noiseOrder/filterType 保留欄位）。
    return work;
}
} // namespace

// 分類器（residual-optimizer-classifier.md 絕對證據）：
// isStrongEdge 亮度 0.11/0.59/0.30、6 像素剖面、d[2] 最大且 >0.1（嚴格）
// f[0..19] 特徵 + 硬編碼決策樹（輸出 logo 2 / logo_aa 0,1,2 / photo 1）
// 峰色未除 255 照抄（疑似原版 bug，閾值已適應此尺度）
// 殘餘推定：SignalImage 鄰居集合、BoundaryMask、清峰累積、通道序對應
// audit4 C#136/#137：quality 與 ext 葉分支依 dll.c L11867 全樹還原。
Classification classifyImageEx(const Image& imgIn, const std::string& ext) {
    // audit12：原版分類在 premultiplied（且依設定壓平）圖上
    // （VmController::classifyImage L92101 ensureFlattened+setPixels）；
    // 本 API 無 flatten 設定，僅 premultiply（保留透明模式）。
    Image img = premultiplyImage(imgIn);
    int W = img.width, H = img.height;
    // 空圖/異常輸入（pixels 不足 W*H）：原版空圖行為查不到，維持舊回傳
    // {Logo,2} 不變，僅防越界（audit3 C#107/#6 純bug防護）。
    if (W <= 0 || H <= 0) return {ImageType::Logo, 2};
    long long N = (long long)W * H;
    if ((long long)img.pixels.size() < N) return {ImageType::Logo, 2};
    EdgeImage edge = computeEdgeImage(img);
    // audit8 SignalImage 鄰居鏡射（dll.c L28064/audit5-neighbors 確定：
    // 右/左/下/上，邊界取鏡像像素 x=0 左鄰=1、x=W-1 右鄰=W-2）；
    // 舊 clamp 使邊界鄰居差為零。W/H=1 原版索引異常，維持夾制防護。
    auto pxNorm = [&](int x, int y, double v[4]) {
        if (x < 0) x = W > 1 ? 1 : 0; else if (x >= W) x = W > 1 ? W - 2 : 0;
        if (y < 0) y = H > 1 ? 1 : 0; else if (y >= H) y = H > 1 ? H - 2 : 0;
        colorNorm(img.at(x, y), v);
    };
    double f[20] = {};
    // f0/f1 SignalImage（4 鄰居鏡射確定；s1 模糊圖來源未坐實，見報告）
    {
        double sumS1 = 0, sumS2 = 0;
        const int dx[4] = {1,-1,0,0}, dy[4] = {0,0,1,-1};
        for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
            double p[4]; pxNorm(x, y, p);
            double s1 = 0, avg[4] = {0,0,0,0};
            for (int d = 0; d < 4; ++d) {
                double q[4]; pxNorm(x + dx[d], y + dy[d], q);
                for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - q[ch]; s1 += df * df; avg[ch] += q[ch] * 0.25; }
            }
            double s2 = 0;
            for (int ch = 0; ch < 4; ++ch) { double df = p[ch] - avg[ch]; s2 += df * df; }
            sumS1 += s1 * s1; sumS2 += s2 * s2;
        }
        f[0] = std::sqrt(sumS1 / N);
        f[1] = std::sqrt(sumS2 / N);
    }
    // 邊剖面 prof[5]
    double prof[5] = {0,0,0,0,0};
    {
        long long strong = 0;
        auto profile = [&](int x, int y, bool horiz, double out[5]) -> bool {
            double L[6];
            for (int i = 0; i < 6; ++i) {
                Color c = horiz ? img.at(x - 2 + i, y) : img.at(x, y - 2 + i);
                L[i] = (0.30 * c.r + 0.59 * c.g + 0.11 * c.b) / 255.0; // BGRA 儲存序證據：0.11B+0.59G+0.30R（audit3 坐實）
            }
            double d[5];
            for (int i = 0; i < 5; ++i) d[i] = L[i + 1] - L[i];
            if (d[2] < 0) for (int i = 0; i < 5; ++i) d[i] = -d[i];
            if (d[1] < 0) { d[1] = 0; d[0] = 0; }
            if (d[3] < 0) { d[3] = 0; d[4] = 0; }
            for (int i = 0; i < 5; ++i) if (d[i] < 0) d[i] = 0;
            double mx = *std::max_element(d, d + 5);
            if (!(d[2] == mx && d[2] > 0.1)) return false;
            double sum = 0; for (double v : d) sum += v;
            for (int i = 0; i < 5; ++i) out[i] = sum > 0 ? d[i] / sum : 0;
            return true;
        };
        for (int y = 2; y <= H - 4; ++y) for (int x = 2; x <= W - 4; ++x) {
            double out[5];
            if (profile(x, y, true, out)) { for (int i = 0; i < 5; ++i) prof[i] += out[i]; ++strong; }
            if (profile(x, y, false, out)) { for (int i = 0; i < 5; ++i) prof[i] += out[i]; ++strong; }
        }
        if (strong) for (int i = 0; i < 5; ++i) prof[i] /= strong;
    }
    f[2] = 0.5 * (prof[4] + prof[0]);
    f[3] = 0.5 * (prof[3] + prof[1]);
    f[4] = prof[2];
    // 分割段（QuadTree lambda_pre classify=1e-5）+ 邊界
    std::vector<int> seg = quadTreeSegments(img, 1e-5);
    int segCount = 0;
    for (int id : seg) segCount = std::max(segCount, id + 1);
    std::vector<std::array<double,4>> segSum(segCount, {0,0,0,0});
    std::vector<int> segN(segCount, 0);
    for (long long i = 0; i < N; ++i) {
        int sid = seg[(size_t)i]; // audit7 防護：quadTree 保證 id 範圍，異常跳過不越界
        if (sid < 0 || sid >= segCount) continue;
        double v[4]; colorNorm(img.pixels[(size_t)i], v);
        for (int ch = 0; ch < 4; ++ch) segSum[sid][ch] += v[ch];
        segN[sid]++;
    }
    // audit8 BoundaryMask::update8(2)（dll.c L27097 確定）：2x2 塊
    // 非全同段者四像素標 2；再膨脹一層：含標 2 的 2x2 塊中未標
    // 像素標 1。classifyParameters 以 mask 非零判邊界（L58645）。
    // 舊 4 鄰居異段判定少了對角與膨脹層。
    std::vector<unsigned char> bmask((size_t)N, 0);
    for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) {
        size_t i = (size_t)y * W + x;
        if (seg[i] == seg[i + 1] && seg[i] == seg[i + W] && seg[i] == seg[i + W + 1]) continue;
        bmask[i] = bmask[i + 1] = bmask[i + W] = bmask[i + W + 1] = 2;
    }
    for (int y = 0; y + 1 < H; ++y) for (int x = 0; x + 1 < W; ++x) {
        size_t i = (size_t)y * W + x;
        if (bmask[i] <= 1 && bmask[i + 1] <= 1 && bmask[i + W] <= 1 && bmask[i + W + 1] <= 1) continue;
        if (!bmask[i]) bmask[i] = 1;
        if (!bmask[i + 1]) bmask[i + 1] = 1;
        if (!bmask[i + W]) bmask[i + W] = 1;
        if (!bmask[i + W + 1]) bmask[i + W + 1] = 1;
    }
    double sumAll = 0, sumB = 0, sumNB = 0;
    long long cntB = 0, cntNB = 0;
    for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
        long long i = (long long)y * W + x;
        double v[4]; colorNorm(img.pixels[(size_t)i], v);
        double d2 = 0;
        int sid = seg[(size_t)i];
        for (int ch = 0; ch < 4; ++ch) {
            double mean = (sid >= 0 && sid < segCount && segN[sid]) ? segSum[sid][ch] / segN[sid] : 0;
            double df = v[ch] - mean; d2 += df * df;
        }
        sumAll += d2;
        if (bmask[(size_t)i]) { sumB += d2; ++cntB; } else { sumNB += d2; ++cntNB; }
    }
    double avgB = cntB ? sumB / cntB : 0, avgNB = cntNB ? sumNB / cntNB : 0;
    f[5] = (avgB + avgNB) > 0 ? avgB / (avgB + avgNB) : 0;
    f[6] = sumAll / N;
    f[7] = avgB; f[8] = avgNB;
    f[9] = (double)N;
    f[10] = segCount + 1;
    f[11] = (segCount + 1) / (double)N;
    f[12] = (segCount + 1) / std::sqrt((double)N);
    {
        std::unordered_map<uint32_t, char> distinct;
        for (long long i = 0; i < N; ++i) { Color c = img.pixels[(size_t)i];
            distinct[(uint32_t(c.a) << 24) | (uint32_t(c.r) << 16) | (uint32_t(c.g) << 8) | c.b] = 1; }
        f[13] = (double)distinct.size();
    }
    // 直方圖峰 + f15/f16（峰色未除 255 照抄）+ f17/f18/f19 清峰殘餘
    auto peaks = histogramPeaks(img, true, &edge, 0);
    if (peaks.empty()) peaks.push_back({Color{0, 0, 0, 0}, (double)N}); // 無峰假峰（確定）
    {
        int K = std::min((int)peaks.size(), 12);
        std::vector<std::array<double,4>> center(K, {0,0,0,0});
        std::vector<double> cw(K, 0);
        std::vector<int> assign((size_t)N, -1);
        for (long long i = 0; i < N; ++i) {
            double v[4]; colorNorm(img.pixels[(size_t)i], v);
            int best = -1; double bestD = 1e100;
            for (int k = 0; k < K; ++k) {
                double pk[4] = {(double)peaks[k].color.r, (double)peaks[k].color.g,
                                (double)peaks[k].color.b, (double)peaks[k].color.a}; // 未除255照抄
                double d = pixelCostNorm(v, pk);
                if (d < bestD) { bestD = d; best = k; }
            }
            assign[(size_t)i] = best;
            if (best >= 0) {
                double w = edge.weightAt((int)(i % W), (int)(i / W));
                for (int ch = 0; ch < 4; ++ch) center[best][ch] += v[ch] * w;
                cw[best] += w;
            }
        }
        for (int k = 0; k < K; ++k) if (cw[k] > 0)
            for (int ch = 0; ch < 4; ++ch) center[k][ch] /= cw[k];
        double sw = 1e-6, s1 = 0, s2 = 0;
        for (long long i = 0; i < N; ++i) {
            if (assign[(size_t)i] < 0) continue;
            double v[4]; colorNorm(img.pixels[(size_t)i], v);
            double signedSum = 0;
            for (int ch = 0; ch < 4; ++ch) signedSum += v[ch] - center[assign[(size_t)i]][ch];
            double sv = signedSum * signedSum; // 先帶號求和再平方（確定）
            double w = edge.weightAt((int)(i % W), (int)(i / W));
            sw += w; s1 += w * sv; s2 += w * sv * sv;
        }
        f[15] = s1 / sw; f[16] = s2 / sw;
        // 清峰殘餘（累積清零推定）
        static thread_local double bins[16][16][16][16]; // audit3 重入安全
        memset(bins, 0, sizeof bins);
        double total = 0;
        for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
            Color c = img.at(x, y);
            double w = edge.weightAt(x, y);
            bins[c.r >> 4][c.g >> 4][c.b >> 4][c.a >> 4] += w;
            total += w;
        }
        auto remaining = [&]() {
            double rem = 0;
            for (int a = 0; a < 16; ++a) for (int b = 0; b < 16; ++b)
            for (int g = 0; g < 16; ++g) for (int r = 0; r < 16; ++r) rem += bins[r][g][b][a];
            return total > 0 ? rem / total : 0;
        };
        for (auto& pk : peaks)
            bins[pk.color.r >> 4][pk.color.g >> 4][pk.color.b >> 4][pk.color.a >> 4] = 0;
        f[17] = remaining();
        for (auto& pk : peaks)
            for (int da = -1; da <= 1; ++da) for (int db = -1; db <= 1; ++db)
            for (int dg = -1; dg <= 1; ++dg) for (int dr = -1; dr <= 1; ++dr) {
                int r = (pk.color.r >> 4) + dr, g = (pk.color.g >> 4) + dg;
                int b = (pk.color.b >> 4) + db, a = (pk.color.a >> 4) + da;
                if (r < 0 || g < 0 || b < 0 || a < 0 || r >= 16 || g >= 16 || b >= 16 || a >= 16) continue;
                bins[r][g][b][a] = 0;
            }
        f[18] = remaining();
        for (size_t i = 0; i < peaks.size(); ++i) for (size_t j = i + 1; j < peaks.size(); ++j) {
            double a[4], b[4]; colorNorm(peaks[i].color, a); colorNorm(peaks[j].color, b);
            double dist = std::sqrt(pixelCostNorm(a, b));
            int pts = int(16 * dist) + 3;
            for (int t = 0; t < pts; ++t) {
                double u = pts > 1 ? double(t) / (pts - 1) : 0;
                int r = int(std::round((a[0] + (b[0] - a[0]) * u) * 255)) >> 4;
                int g = int(std::round((a[1] + (b[1] - a[1]) * u) * 255)) >> 4;
                int bb = int(std::round((a[2] + (b[2] - a[2]) * u) * 255)) >> 4;
                int al = int(std::round((a[3] + (b[3] - a[3]) * u) * 255)) >> 4;
                r = std::max(0, std::min(15, r)); g = std::max(0, std::min(15, g));
                bb = std::max(0, std::min(15, bb)); al = std::max(0, std::min(15, al));
                bins[r][g][bb][al] = 0;
            }
        }
        f[19] = remaining();
    }
    // 決策樹一（dll.c L11867 classifyImageType 全樹，葉標籤含 quality；
    // audit4 C#136/#137 還原先前摺疊的 quality 子分支與 ext 葉）
    auto AA = [](int q) { return Classification{ImageType::LogoAA, q}; };
    auto PH = Classification{ImageType::Photo, 1};
    auto LG = Classification{ImageType::Logo, 2};
    // ext 逐字元比對（大小寫敏感）：長度 4 查 .bmp/.png、長度 5 查 .jpeg/.tiff
    bool extHit = (ext.size() == 4 && (ext == ".bmp" || ext == ".png")) ||
                  (ext.size() == 5 && (ext == ".jpeg" || ext == ".tiff"));
    if (f[18] >= 0.0134977) {
        if (f[5] >= 0.867741) {
            if (f[2] < 0.0124402) {
                if (f[4] < 0.984352) {
                    if (f[3] >= 0.091711) return AA(2);
                    return f[7] < 0.00301763 ? AA(2) : PH;
                }
                return LG;
            }
            if (f[0] >= 0.241446) return f[3] >= 0.132534 ? AA(2) : PH;
            if (f[3] >= 0.183605) {
                if (f[7] >= 0.00268996) return f[15] < 1.19829 ? AA(1) : PH;
                return PH;
            }
            if (f[2] >= 0.0225216) return f[2] >= 0.103327 ? AA(1) : PH;
            if (f[5] >= 0.915114) {
                if (f[4] < 0.649337) return AA(2);
                return f[13] >= 80543.5 ? AA(2) : PH;
            }
            return PH;
        }
        if (f[18] < 0.0649332) {
            if (f[15] < 0.0323685) return AA(2);
            return f[10] >= 9497.5 ? AA(1) : PH;
        }
        if (f[0] >= 0.20806) return f[0] >= 0.928628 ? AA(0) : PH;
        if (f[15] < 0.158062 && f[4] < 0.619184 && f[7] < 0.00190362)
            return f[1] < 0.00002355 ? AA(2) : PH;
        return PH;
    }
    if (f[4] >= 0.960049) {
        if (f[18] >= 0.000000516) {
            if (f[0] < 0.380912) return f[2] >= 0.00114401 ? AA(1) : AA(2);
            return AA(1);
        }
        return f[2] >= 0.00130897 ? AA(2) : LG;
    }
    if (f[2] >= 0.0197072) {
        if (f[18] < 0.00291393) {
            if (f[2] < 0.0285461) {
                if (f[4] < 0.674069) return f[2] >= 0.0238979 ? AA(1) : AA(2);
                if (f[18] >= 0.00132773) return AA(2);
                return extHit ? AA(1) : AA(2);
            }
            return AA(1);
        }
        if (f[12] < 2.63168) return f[2] >= 0.0540923 ? AA(1) : PH;
        if (f[2] >= 0.0380126 || f[0] >= 0.400423 || f[3] >= 0.136656) return AA(1);
        return f[8] >= 0.000193388 ? AA(2) : PH;
    }
    if (f[18] < 0.00219943) {
        if (f[3] >= 0.0923396) {
            if (f[2] >= 0.0111265) {
                if (f[8] < 0.000665414) {
                    if (f[9] >= 400368) return f[19] < 0.0000003515 ? AA(1) : AA(2);
                    return AA(2);
                }
                return AA(1);
            }
            return AA(2);
        }
        if (f[16] < 0.111529 || f[11] >= 0.00792502) return AA(2);
        return f[13] >= 57.5 ? AA(1) : AA(0);
    }
    if (f[0] >= 0.406237) return AA(2);
    return f[2] >= 0.0162755 ? PH : AA(2);
}

ImageType classifyImage(const Image& img) { return classifyImageEx(img).type; }

// ---------- CoreEngine / VmController 管線 ----------
int transparencyMode(const Image& img) {
    int mode = 0;
    for (auto& c : img.pixels) {
        if (c.a == 0) { if (mode == 0) mode = 1; }
        else if (c.a < 255) return 2;
    }
    return mode;
}
Image flattenAlpha(const Image& img, int mode, Color bg) {
    if (mode <= 0 || mode > 2) return img; // audit3: 原版(mode-1)<=1才壓平
    // audit19 絕對證據（dll.c L64561 loadFromMemory premultiply +
    // L91668 ensureFlattened，audit12 已坐實）：公開 API 先前仍用
    // straight+lround，與核心 coreWorkImage 不一致（差 <=1/通道、
    // bg alpha 非 255 時 alpha 亦異）。改走同一精確路徑：
    // premultiply 截斷後 float 合成 (int)(v*255+0.5f)。
    Settings st;
    st.flattenMode = mode;
    st.flattenColor = bg;
    return coreWorkImage(img, st);
}

namespace {
bool cancelledNow(const Settings& st) {
    return st.cancelFlag && st.cancelFlag->load(std::memory_order_relaxed);
}
// audit5 advanced 平滑幾何插值（絕對證據 audit5-part-smooth.md §2/§6.2）：
// 八組 min/max 表 .data 實讀；prior 與 length 同時覆寫、皆 float 取整；
// measurement/prior type 連帶覆寫。basic 不呼叫。
void applyAdvancedContourSmoothness(EngineParams& ep, int s, bool aa,
                                     bool detectSharp = true,
                                     int curve = 6) {
    static const double priorMin[2][3] = {{0.05,0.01,0.45},{0.05,0.01,0.45}};
    static const double priorMax[2][3] = {{20,20,20},{10,10,10}};
    static const double lenMin[2][3]   = {{0.5,0.5,0.5},{0.25,0.05,0.005}};
    static const double lenMax[2][3]   = {{40,40,40},{10,1,1}};
    int a = aa ? 1 : 0;
    for (int ph = 0; ph < 3; ++ph) {
        ep.measurementTypes[ph] = aa ? 1 : 0;
        ep.priorTypes[ph] = 3;
        ep.priorStrengths[ph] = (double)(float)(
            priorMin[a][ph] * std::exp(std::log(priorMax[a][ph] / priorMin[a][ph]) / 11.0 * (s - 1)));
        ep.lengthPenalties[ph] = (double)(float)(
            lenMin[a][ph] * std::exp(std::log(lenMax[a][ph] / lenMin[a][ph]) / 11.0 * (s - 1)));
        // audit19 絕對證據（dll.c L89395-89396）：同迴圈
        // do_puncture_corners[ph]=0（+7728）、is_enabled[ph]=1（+7740）
        ep.punctureAfter[ph] = false;
        ep.phaseEnabled[ph] = true;
    }
    // audit19 絕對證據（dll.c L89398-89401）：det-c（settings+40）
    // 非 0 -> do_puncture_corners[1]=1（+7732）；
    // 為 0 -> is_enabled[1]=0（+7744，phase1 非 phase2）
    if (detectSharp) ep.punctureAfter[1] = true;
    else ep.phaseEnabled[1] = false;
    // audit19 絕對證據（dll.c L89402-89405）：curve（settings+44）
    // v44=12-curve；stat_thresh_initial=(float)((v44+1)*0.0001)
    // （+9456）；stat_thresh_final=(float)(exp(v44*0.4816652151407306)*0.1)
    // （+9464，exp 後乘 0.1 再 float 取整）；aa-cont 寫
    // Shared::is_anti_aliased（+900=v34），stage3/4 皆然，
    // 故 smooth endOfIteration 與 fit dense/抽稀皆以 aa-cont 為準，
    // 不再用 preset/aa-pal 的 antiAliased。
    {
        int v44 = 12 - curve;
        ep.bezierStatInitial = (double)(float)(((double)v44 + 1.0) * 0.0001);
        ep.bezierStatThresh = (double)(float)(
            std::exp((double)v44 * 0.4816652151407306) * 0.1);
    }
    ep.antiAliased = aa;
    ep.priorStrength = ep.priorStrengths[1];
    ep.lengthPenalty = ep.lengthPenalties[1];
}
// boundary → smooth → fit → assemble（vectorize 與編輯重建共用）
Result assembleFromLabels(const Image& img, const Image& work, Result r,
                          std::vector<int> label, const Settings& st,
                          const ProgressFn& progress,
                          const SegMap* segMap = nullptr) {
    // audit5 PROGRESS：smooth=task5 CSM module8、fit=task6 BZF module10
    ProgressTracker tracker; tracker.cb = progress;
    tracker.aa = st.ep.antiAliased;
    ProgressTracker* prevProgress = g_progress; g_progress = &tracker;
    struct ProgressRestore { ProgressTracker* prev; ~ProgressRestore() { g_progress = prev; } } restore{prevProgress};
    auto report = [&](int pct, const char* phase) {
        if (progress) progress(pct, phase);
    };
    r.labels = label;
    if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; }
    tracker.initializeTask(5, "smoothing");
    tracker.trigger(-1, 8, 0); tracker.trigger(0, 8, 0); tracker.trigger(1, 8, 0);
    // audit5 shape=label 4-連通 component，掃描序賦 shapeId
    // （原版 segment 身分獨立於 palette，相鄰同 palette 異 segment
    //   在我方合併，架構近似標推定）
    r.pixelShapeId.assign(label.size(), -1);
    std::vector<int> shapeLabel, shapePixels;
    {
        std::vector<size_t> stack; // audit7: N>2^31 索引不溢位
        const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1}; // neighbors4 表序
        for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) {
            size_t i = (size_t)y * img.width + x;
            if (label[i] < 0 || r.pixelShapeId[i] >= 0) continue;
            int id = (int)shapeLabel.size();
            shapeLabel.push_back(label[i]); shapePixels.push_back(0);
            int ident0 = segMap ? segMap->id[i] : label[i];
            stack.clear(); stack.push_back(i); r.pixelShapeId[i] = id;
            while (!stack.empty()) {
                size_t cur = stack.back(); stack.pop_back();
                shapePixels[id]++;
                int cx = (int)(cur % (size_t)img.width), cy = (int)(cur / (size_t)img.width);
                for (int d = 0; d < 4; ++d) {
                    int nx = cx + dx4[d], ny = cy + dy4[d];
                    if (nx < 0 || ny < 0 || nx >= img.width || ny >= img.height) continue;
                    size_t ni = (size_t)ny * img.width + nx;
                    int identN = segMap ? segMap->id[ni] : label[ni];
                    if (r.pixelShapeId[ni] < 0 && identN == ident0 && label[ni] >= 0) {
                        r.pixelShapeId[ni] = id; stack.push_back(ni);
                    }
                }
            }
        }
    }
    std::vector<int> segPalette;
    if (segMap) for (auto& sg : segMap->segs) segPalette.push_back(sg.paletteIndex);
    std::vector<Chain> chains = buildChains(label, img.width, img.height, &r.pixelShapeId,
                                            segMap ? &segMap->id : nullptr);
    Settings stSmooth = st; // audit5: advanced 插值只覆寫本地副本
    if (stSmooth.advanced)
        applyAdvancedContourSmoothness(stSmooth.ep, stSmooth.contourSmoothness,
                                       stSmooth.useContourAa,
                                       stSmooth.detectSharpCorners,
                                       stSmooth.curveComplexity);
    smoothAllChains(chains, segMap ? segMap->id : label, r.palette, work, stSmooth,
                    segMap ? &segPalette : nullptr);
    tracker.trigger(3, 8, 0); tracker.trigger(-2, 8, 0); tracker.finalize();
    if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; }
    tracker.initializeTask(6, "fitting");
    tracker.trigger(-1, 10, 0); tracker.trigger(0, 10, 0);
    for (size_t ci = 0; ci < chains.size(); ++ci) {
        if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; }
        if ((ci & 3) == 0) tracker.triggerRatio(1, 10, (long long)ci, (long long)chains.size());
        fitChain(chains[ci], stSmooth); // audit19: advanced stage4 同 populate（aa-cont/curve）；basic stSmooth==st
    }
    tracker.trigger(2, 10, 0); tracker.trigger(3, 10, 0); tracker.trigger(-2, 10, 0);
    tracker.phaseName = "assemble"; tracker.finalize();
    // audit5 逐 shape 收集邊鏈（掃描序），串成封閉迴路（洞歸父 shape）
    struct ChainUse { int chain; bool reversed; bool used = false; };
    for (int shapeId = 0; shapeId < (int)shapeLabel.size(); ++shapeId) {
        int idx = shapeLabel[shapeId];
        if (idx < 0 || idx >= (int)r.palette.size()) continue;
        std::vector<ChainUse> uses;
        for (int i = 0; i < (int)chains.size(); ++i) {
            if (chains[i].compRight == shapeId) uses.push_back({i, false, false});
            else if (chains[i].compLeft == shapeId) uses.push_back({i, true, false});
        }
        if (uses.empty()) continue;
        ColorPath cp;
        cp.color = r.palette[idx];
        cp.shapeId = shapeId; cp.label = idx; cp.pixelCount = shapePixels[shapeId];
        auto useStart = [&](const ChainUse& u) {
            const Chain& c = chains[u.chain];
            return u.reversed ? c.pts.back() : c.pts.front();
        };
        auto useEnd = [&](const ChainUse& u) {
            const Chain& c = chains[u.chain];
            return u.reversed ? c.pts.front() : c.pts.back();
        };
        for (size_t ui = 0; ui < uses.size(); ++ui) {
            if (uses[ui].used) continue;
            SubPath sp;
            sp.start = chains[uses[ui].chain].closed
                ? chains[uses[ui].chain].fitStart // audit7 刪死三元（兩支相同）
                : useStart(uses[ui]);
            Point curEnd = sp.start;
            size_t cur = ui;
            while (true) {
                uses[cur].used = true;
                const Chain& c = chains[uses[cur].chain];
                std::vector<Segment> segs = uses[cur].reversed ? reversedSegs(c) : c.segs;
                for (auto& s : segs) sp.segs.push_back(s);
                curEnd = useEnd(uses[cur]);
                if (c.closed) break;
                if (std::hypot(curEnd.x - sp.start.x, curEnd.y - sp.start.y) < 0.01) break;
                // 在節點找下一條未用邊鏈（起點吻合），優先右轉
                int next = -1; double bestScore = -1e100;
                // 行進方向取邊鏈最後兩點；候選方向取其最初兩點
                Point dir{1, 0};
                {
                    const Chain& cc = chains[uses[cur].chain];
                    int m = (int)cc.pts.size();
                    if (m >= 2) {
                        if (uses[cur].reversed) {
                            int k = 1;
                            while (k + 1 < m && std::hypot(cc.pts[k].x - cc.pts[0].x, cc.pts[k].y - cc.pts[0].y) < 3) ++k;
                            dir = subP(cc.pts.front(), cc.pts[k]);
                        } else {
                            int k = m - 2;
                            while (k > 0 && std::hypot(cc.pts[k].x - cc.pts[m-1].x, cc.pts[k].y - cc.pts[m-1].y) < 3) --k;
                            dir = subP(cc.pts.back(), cc.pts[k]);
                        }
                    }
                }
                for (size_t cand = 0; cand < uses.size(); ++cand) {
                    if (uses[cand].used) continue;
                    Point s = useStart(uses[cand]);
                    if (std::hypot(s.x - curEnd.x, s.y - curEnd.y) > 0.01) continue;
                    const Chain& cc = chains[uses[cand].chain];
                    Point d2{1, 0};
                    {
                        int m = (int)cc.pts.size();
                        if (m >= 2) {
                            if (uses[cand].reversed) {
                                int k = m - 2;
                                while (k > 0 && std::hypot(cc.pts[k].x - cc.pts[m-1].x, cc.pts[k].y - cc.pts[m-1].y) < 3) --k;
                                d2 = subP(cc.pts[k], cc.pts.back());
                            } else {
                                int k = 1;
                                while (k + 1 < m && std::hypot(cc.pts[k].x - cc.pts[0].x, cc.pts[k].y - cc.pts[0].y) < 3) ++k;
                                d2 = subP(cc.pts[k], cc.pts.front());
                            }
                        }
                    }
                    double cross = dir.x * d2.y - dir.y * d2.x;
                    double dot = dotP(dir, d2);
                    // 順時針繞行（內部在右）：在節點優先選最靠右轉的邊
                    double score = cross * 2 + dot;
                    if (score > bestScore) { bestScore = score; next = (int)cand; }
                }
                if (next < 0) break;
                cur = next;
            }
            if (!sp.segs.empty()) {
                r.nodeCount += (int)sp.segs.size();
                cp.subs.push_back(std::move(sp));
            }
        }
        if (!cp.subs.empty()) r.paths.push_back(std::move(cp));
    }
    {
        // 背景候選（產品擴充，原版無自動候選）：邊框像素最多的 shape，
        // 門檻 >(W+H)/2 為自創明示；逐 shape 標記不進 undo。
        std::vector<int> borderCount(shapeLabel.size(), 0);
        auto bump = [&](int sh) { if (sh >= 0 && sh < (int)borderCount.size()) borderCount[sh]++; };
        // audit7: 每邊框像素只計一次（原角落雙計、H=1/W=1 全邊雙計）
        for (int x = 0; x < img.width; ++x) bump(r.pixelShapeId[x]);
        if (img.height > 1)
            for (int x = 0; x < img.width; ++x) bump(r.pixelShapeId[(size_t)(img.height - 1) * img.width + x]);
        for (int y = 1; y + 1 < img.height; ++y) {
            bump(r.pixelShapeId[(size_t)y * img.width]);
            if (img.width > 1) bump(r.pixelShapeId[(size_t)y * img.width + img.width - 1]);
        }
        int best = -1, bestCount = 0;
        for (size_t i = 0; i < borderCount.size(); ++i)
            if (borderCount[i] > bestCount) { bestCount = borderCount[i]; best = (int)i; }
        if (best >= 0 && bestCount > (img.width + img.height) / 2)
            for (auto& cp : r.paths) if (cp.shapeId == best) cp.backgroundCandidate = true;
    }
    r.regionCount = (int)r.paths.size(); // audit5 numShapes
    report(100, "done");
    return r;
}
} // namespace

namespace {
// audit5防護:入口驗證與參數有限性(原版Array assert/參數檔範圍;不複製中止行為)
bool validImage(const Image& img) {
    return img.width > 0 && img.height > 0 &&
           img.pixels.size() == (size_t)img.width * (size_t)img.height;
}
Settings sanitizeSettings(const Settings& st) {
    Settings s = st;
    auto fin = [](double v, double dflt) { return std::isfinite(v) ? v : dflt; };
    s.colors = std::max(1, std::min(24, s.colors));
    s.fitTol = fin(s.fitTol, 0); s.smooth = std::max(0.0, fin(s.smooth, 1.0));
    s.contourSmoothness = std::max(1, std::min(12, s.contourSmoothness)); // audit5 API 防護（原版 DLL 外推，明示偏離）
    s.curveComplexity = std::max(1, std::min(12, s.curveComplexity)); // audit19 API 防護（同上，明示偏離）
    s.segComplexity = std::max(1, std::min(12, s.segComplexity)); // audit20 API 防護（同上，明示偏離）
    s.segMinPixels = std::max(0, std::min(1000000, s.segMinPixels)); // audit20 同上（GUI 滑桿 0..100）
    s.cornerDeg = std::max(0.0, std::min(180.0, fin(s.cornerDeg, 100)));
    s.minArea = std::max(0, s.minArea);
    s.ep.costPerColor = std::max(0.0, fin(s.ep.costPerColor, 0.15));
    s.ep.lambdaInitial = std::max(1e-12, fin(s.ep.lambdaInitial, 0.0001));
    s.ep.lambdaFinal = std::max(0.0, fin(s.ep.lambdaFinal, 0.5));
    s.ep.lambdaPre = std::max(0.0, fin(s.ep.lambdaPre, 0.0001));
    s.ep.priorStrength = std::max(0.0, fin(s.ep.priorStrength, 10));
    s.ep.bezierStatThresh = std::max(0.0, fin(s.ep.bezierStatThresh, 0.6));
    s.ep.bezierStatInitial = std::max(0.0, fin(s.ep.bezierStatInitial, 1e-8));
    s.ep.segIterations = std::max(0, std::min(10000, s.ep.segIterations));
    s.ep.bezierMaxIterations = std::max(0, std::min(1000, s.ep.bezierMaxIterations));
    s.ep.noiseOrder = std::max(0, std::min(3, s.ep.noiseOrder));
    s.ep.minPixels = std::max(0, s.ep.minPixels);
    for (int i = 0; i < 3; ++i) {
        s.ep.priorStrengths[i] = std::max(0.0, fin(s.ep.priorStrengths[i], 10));
        s.ep.lengthPenalties[i] = std::max(0.0, fin(s.ep.lengthPenalties[i], 0.5));
        s.ep.cgMaxIter[i] = std::max(0, std::min(100000, s.ep.cgMaxIter[i]));
    }
    for (int i = 0; i < 3; ++i) { // audit6 CG參數防護（restart除零等）
        s.ep.cgRestart[i] = std::max(1, s.ep.cgRestart[i]);
        s.ep.cgMinIter[i] = std::max(0, s.ep.cgMinIter[i]);
        s.ep.cgKnockOut[i] = std::max(0, s.ep.cgKnockOut[i]);
        // audit7: CG 容差 NaN/負值使停止判定恆假或恆真，夾有限下限
        s.ep.cgRelTol[i] = std::max(0.0, fin(s.ep.cgRelTol[i], 1e-5));
        s.ep.cgAbsTol[i] = std::max(0.0, fin(s.ep.cgAbsTol[i], 1e-5));
    }
    // audit7: 其餘未覆蓋欄位有限性（preset 值域內不受影響）
    s.ep.cgMinEps = std::max(0.0, fin(s.ep.cgMinEps, 1e-6));
    s.ep.lengthPenalty = std::max(0.0, fin(s.ep.lengthPenalty, 0.5));
    s.ep.sizePenaltyWeight = std::max(0.0, fin(s.ep.sizePenaltyWeight, 0));
    s.ep.sizePenaltyPower = fin(s.ep.sizePenaltyPower, 1);
    s.ep.numIterBtwnRenum = std::max(1, s.ep.numIterBtwnRenum);
    s.ep.punctureCornerThresh = std::max(0.0, fin(s.ep.punctureCornerThresh, 1.2));
    s.ep.punctureFlatnessThresh = std::max(0.0, fin(s.ep.punctureFlatnessThresh, 0.2));
    s.ep.riseFraction = std::max(0.0, fin(s.ep.riseFraction, 0.4));
    s.minArea = std::min(s.minArea, 1000000000); // audit7 上限防極大值全合併溢位路徑
    // audit11 新欄位有限性（preset 值域內不受影響）
    s.ep.edgeWeightScale = std::max(0.0, fin(s.ep.edgeWeightScale, 42));
    s.ep.edgeWeightFloor = std::max(0.0, fin(s.ep.edgeWeightFloor, 0.0032));
    s.ep.subPixelLambdaF = std::max(0.0, fin(s.ep.subPixelLambdaF, 0.1));
    s.ep.beachLambdaF = std::max(0.0, fin(s.ep.beachLambdaF, 1e-5));
    s.ep.colorClusterMargin = fin(s.ep.colorClusterMargin, 0.1);
    s.ep.selfWeightEps = std::max(0.0, fin(s.ep.selfWeightEps, 0.1));
    s.ep.selfWeightPenaltyLow = std::max(0.0, fin(s.ep.selfWeightPenaltyLow, 0.01));
    s.ep.selfWeightPenaltyHigh = std::max(0.0, fin(s.ep.selfWeightPenaltyHigh, 1));
    s.ep.airPressureWeight = std::max(0.0, fin(s.ep.airPressureWeight, 5));
    s.ep.antiInvMeasScale = std::max(0.0, fin(s.ep.antiInvMeasScale, 1.5));
    s.ep.antiInvPriorScale = std::max(0.0, fin(s.ep.antiInvPriorScale, 1.5));
    s.ep.cgMaxEps = std::max(0.0, fin(s.ep.cgMaxEps, 0.01));
    s.ep.cgStepFraction = std::max(0.0, fin(s.ep.cgStepFraction, 0.1));
    s.ep.cgQuadRelTol = std::max(0.0, fin(s.ep.cgQuadRelTol, 0.001));
    s.ep.cgMaxStep = std::max(0.0, fin(s.ep.cgMaxStep, 0.3));
    s.ep.cgBlindBlend = fin(s.ep.cgBlindBlend, 0.5);
    s.ep.cgQuadMaxIter = std::max(0, std::min(1000, s.ep.cgQuadMaxIter));
    s.ep.cgBlindSteps = std::max(0, s.ep.cgBlindSteps);
    s.ep.cgSeeingSteps = std::max(0, s.ep.cgSeeingSteps);
    s.paletteMode = std::max(-1, std::min(2, s.paletteMode));
    s.flattenMode = std::max(0, std::min(2, s.flattenMode));
    if (s.fixedPalette.size() > 256) s.fixedPalette.resize(256); // 防護:costCache乘積
    return s;
}
} // namespace

PaletteSearchResult findPalettes(const Image& img, const Settings& stIn, int minK, int maxK,
                                 PaletteSearchResult* cache, const ProgressFn& progress) {
    Settings st = sanitizeSettings(stIn);
    if (!validImage(img)) return PaletteSearchResult{}; // audit6 入口驗證
    minK = std::max(2, std::min(24, minK));
    maxK = std::max(minK, std::min(24, maxK));
    if (cache) {
        bool allValid = true;
        for (int k = minK; k <= maxK; ++k) if (!cache->slots[k].valid) allValid = false;
        if (allValid && !(minK == 2 && maxK == 12 && !cache->recommendedValid))
            return *cache; // valid 全真不重找、不重覆寫（證據）
    }
    ProgressTracker tracker; tracker.cb = progress;
    tracker.aa = st.ep.antiAliased;
    tracker.initializeTask(4, "palette");
    tracker.kLo = minK; tracker.kHi = maxK;
    ProgressTracker* prev = g_progress; g_progress = &tracker;
    struct ProgressRestore { ProgressTracker* prev; ~ProgressRestore() { g_progress = prev; } } restore{prev}; // audit7 RAII（例外不懸空）
    Image work = coreWorkImage(img, st); // audit12 premultiply+壓平（見上）
    EdgeImage edgeImg = computeEdgeImage(work, st.ep.edgeWeightScale, st.ep.edgeWeightFloor); // audit11
    auto res = searchPalettesInternal(work, st.ep.antiAliased, &edgeImg, st.ep.costPerColor,
                                      st.ep.use16HistBins, st.ep.use26ConnectedPeaks,
                                      minK, maxK, cache);
    tracker.finalize();
    if (cache) *cache = res;
    return res;
}

Result vectorize(const Image& img, const Settings& stIn, const ProgressFn& progress) {
    Settings st = sanitizeSettings(stIn);
    Result r;
    r.width = img.width; r.height = img.height;
    ProgressTracker tracker; tracker.cb = progress;
    tracker.aa = st.ep.antiAliased;
    tracker.fixp = !st.fixedPalette.empty() || !st.autoColors; // palette_mode<=1
    ProgressTracker* prevProgress = g_progress; g_progress = &tracker;
    struct ProgressRestore { ProgressTracker* prev; ~ProgressRestore() { g_progress = prev; } } restore{prevProgress};
    auto report = [&](int pct, const char* phase) {
        if (progress) progress(pct, phase);
    };
    if (!validImage(img)) { report(100, "done"); return r; } // audit5 pixels驗證；audit7 無效圖亦報100防進度停滯
    tracker.initializeTask(4, "palette"); // audit5 findPalettes task4
    tracker.trigger(-1, 0, 0); // module0 開始=0
    if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; }

    Image work = coreWorkImage(img, st); // audit12 premultiply+壓平（見上）

    EdgeImage edgeImg = computeEdgeImage(work, st.ep.edgeWeightScale, st.ep.edgeWeightFloor); // audit11
    bool flexible = st.fixedPalette.empty() && st.paletteMode == 2;
    if (!st.fixedPalette.empty())
        r.palette = st.fixedPalette; // audit3: fixed/two 不重找palette
    else if (flexible)
        r.palette = {Color{0, 0, 0, 255}}; // 佔位；分割後 generatePaletteFromSegments
    else if (st.autoColors) {
        int autoMode = 1;
        r.palette = findPaletteAuto(work, st.ep.antiAliased, &edgeImg, st.ep.costPerColor,
                                    st.ep.use16HistBins, st.ep.use26ConnectedPeaks, &autoMode);
        flexible = st.paletteMode < 0 && autoMode == 2; // 決策樹13=flexible
    }
    else
        r.palette = findPalette(work, std::max(1, std::min(24, st.colors)), st.ep.antiAliased, &edgeImg, st.ep.costPerColor, // audit3上限24
                                st.ep.use16HistBins, st.ep.use26ConnectedPeaks);
    tracker.finalize();
    if (cancelledNow(st)) { r.cancelled = true; report(100, "done"); return r; }

    // audit20 絕對證據（dll.c L89327-89356 populateSettings stage2）：
    // advanced segment 階段覆寫 lambda_pre/initial/final、
    // min_num_pixels 與 aa-seg 兩旗標（公式/switch 見 engine.h）。
    // 在 palette（stage1）之後、分割之前套用，鏡像原版階段順序；
    // aa-seg 改的 antiAliased 只影響分割域，stage3/4 另由 aa-cont
    // 覆寫（applyAdvancedContourSmoothness）。basic 不套用。
    if (st.advanced) {
        int v55 = 12 - st.segComplexity;
        float lam0 = (float)(((double)v55 + 1.0) * 0.0001);
        st.ep.lambdaPre = lam0;
        st.ep.lambdaInitial = lam0;
        st.ep.lambdaFinal = (double)(float)(
            std::exp((double)v55 * 0.5446785951916348) * 0.05);
        st.ep.minPixels = st.segMinPixels;
        st.minArea = st.segMinPixels; // overSeg mode2 與尾段同欄
        switch (st.aaSegMode) {
            case 0: st.shadowSplit = true;  st.ep.antiAliased = true;  break;
            case 1: st.shadowSplit = false; st.ep.antiAliased = true;  break;
            case 2: st.shadowSplit = false; st.ep.antiAliased = false; break;
            default: break; // 原版 switch 無 default，不寫保留底值
        }
    }
    tracker.initializeTask(3, "segmentation"); // audit5 segmentImage task3
    tracker.aa = st.ep.antiAliased;
    tracker.trigger(-1, 2, 0); tracker.triggerRatio(0, 3, 0, 1);
    SegMap segMap = segmentPixels(work, r.palette, st);
    tracker.trigger(2, 3, 0); tracker.trigger(3, 3, 0);
    if (tracker.aa) tracker.trigger(-1, 4, 0); // SubPixelSegmenter 開始
    subPixelMerge(segMap, work, r.palette, st.ep); // audit11 preset 消費者
    // snap/cluster 順序（audit9 坐實，Segmenter::execute
    // dll.c L77483-77898 + Configuration ctor L105281-105285 +
    // populateSettings L89344-89356）：Shared+8 byte ctor=0 且全
    // DLL 無寫入者；+12/+16 ctor=1，僅 advanced segment 階段寫入
    // （+12=(aa-seg==0)、+16=adv_cluster_colors byte+32），basic
    // 不寫、保留 ctor 值（或 advanced 殘值）。故 basic AA：
    // 固定 palette（Shared+0，paletteMode<=1 含 auto 選色）=
    // snap→flatten→flagShadow→splitFlagged→cluster(46)→snap；
    // 非固定（flexible）= cluster(26)→flatten(generate+renumber)
    // →flagShadow→splitFlagged→cluster(46)→flatten，不 snap。
    // flagShadow/splitFlagged audit10 已還原（42 特徵+決策樹+
    // 貪婪改屬+before/afterCost 判定）；其 resetPaletteIndices 使
    // 後續 cluster/snap/flatten 改以 colorF（interior median）為準。
    // cluster 閘門：固定分支 cluster46 只受 +8（恆0）閘門，
    // adv_cluster_colors 關閉仍 cluster；flexible 兩次 cluster
    // 受 +16 閘門（basic 恆1、advanced 依 clusterColors）。
    // 非 AA 分支原版不跑 SubPixel/cluster，本管線為既有近似，
    // 維持舊序不擴大偏離。
    const bool clusterGate = !st.advanced || st.clusterColors;
    // audit11 Config+264（isProbably* 類別參數）絕對證據：
    // Configuration::setBaseDirectoryFrom（dll.c L29707，機器碼
    // 0x36c971902/aa4）先寫 -1，再以 strcmp（大小寫敏感）比對
    // 來源副檔名字串（Config+232，getFilenameComponents 輸出）
    // 與表 {".gif",".jpg",".jpeg",".png"}（.data 0x36c9e0640
    // 指標表），命中寫類別表 {0,1,1,2}（0x36c9e0620）。
    // CoreEngine::initialize/setImageFilename 皆呼叫之。
    // audit10「無寫入者推定 0」錯誤：寫入者在 setBaseDirectoryFrom，
    // 非 ctor/註冊表。PNG 樣本類別=2，非 0。
    const int shadowCategory =
        st.sourceExt == ".gif" ? 0 :
        (st.sourceExt == ".jpg" || st.sourceExt == ".jpeg") ? 1 :
        st.sourceExt == ".png" ? 2 : -1;
    // generatePaletteFromSegments（dll.c L66269 確定）：段 id 升冪、
    // colorF 量化 (int)(float)(v*255+0.5)、tryAddColorToMap 去重回填
    // paletteIndex；不 snap（AA非固定分支確定）。
    auto generatePalette = [&]() {
        std::vector<Color> gen;
        std::unordered_map<uint32_t, int> seen;
        for (auto& sg : segMap.segs) {
            if (sg.total == 0) continue;
            auto q = [](double v) {
                int n = (int)(float)(v * 255.0 + 0.5);
                return uint8_t(std::max(0, std::min(255, n)));
            };
            Color c{q(sg.colorF[0]), q(sg.colorF[1]), q(sg.colorF[2]), q(sg.colorF[3])};
            uint32_t key = (uint32_t(c.a) << 24) | (uint32_t(c.r) << 16) |
                           (uint32_t(c.g) << 8) | c.b;
            auto it = seen.find(key);
            if (it == seen.end()) {
                int idx = (int)gen.size();
                seen[key] = idx; gen.push_back(c); sg.paletteIndex = idx;
            } else sg.paletteIndex = it->second;
        }
        if (!gen.empty()) r.palette = std::move(gen);
    };
    if (flexible) {
        // audit11 Config+12 閘門：關閉時跳過 cluster26/flatten/flag/split
        // （Segmenter::execute flexible 分支），cluster46 仍受 +16 閘門。
        const bool shadowGate = !st.ep.antiAliased || st.shadowSplit;
        if (shadowGate && clusterGate) clusterSegColors(segMap, work, r.palette, 26, st.ep);
        generatePalette();
        if (st.ep.antiAliased && st.shadowSplit) {
            segMap = flattenSegMap(segMap, r.palette, img.width, img.height);
            flagShadowSplit(segMap, work, shadowCategory, st.ep);
        }
        if (clusterGate) clusterSegColors(segMap, work, r.palette, 46, st.ep);
        // flagShadow 已 reset paletteIndex；尾 flattenTo 先
        // generatePaletteFromSegments（L77769）再 renumber。
        if (st.ep.antiAliased) generatePalette();
        // AA 非固定分支不 snap（L77756 後直接 flatten L77769）；
        // audit8 前此處 snap 因 paletteIndex 已回填而為 no-op，
        // 非 AA 近似路徑保留舊行為。
        if (!st.ep.antiAliased) snapSegsToPalette(segMap, r.palette);
    } else if (st.ep.antiAliased) {
        // AA 固定 palette 分支：auto 選色（mode0/1）與 fixedPalette
        // 同屬 Shared+0=1（populateSettings palette 尾段
        // a3[33]<=1 寫固定 palette，L89413）；audit8 前 auto 路徑
        // 誤走非固定 cluster→snap，缺首 snap 與中段 flatten。
        // audit11 Config+12 閘門：關閉時跳過首 snap/flatten/flag/split，
        // 直接 cluster46→snap（Segmenter::execute fixed 分支）。
        if (st.shadowSplit) {
            snapSegsToPalette(segMap, r.palette);
            segMap = flattenSegMap(segMap, r.palette, img.width, img.height);
            flagShadowSplit(segMap, work, shadowCategory, st.ep);
        }
        clusterSegColors(segMap, work, r.palette, 46, st.ep); // +8 恆0，不受 adv 開關閘門
        snapSegsToPalette(segMap, r.palette);
    } else {
        if (!st.fixedPalette.empty()) snapSegsToPalette(segMap, r.palette);
        if (st.clusterColors) clusterSegColors(segMap, work, r.palette, 46, st.ep);
        snapSegsToPalette(segMap, r.palette);
    }
    std::vector<int> label(segMap.id.size(), -1);
    for (size_t i = 0; i < segMap.id.size(); ++i) {
        int sid = segMap.id[i];
        if (sid >= 0 && sid < (int)segMap.segs.size()) {
            int pi = segMap.segs[sid].paletteIndex;
            if (pi >= 0 && pi < (int)r.palette.size() && r.palette[pi].a >= 16)
                label[i] = pi;
        }
    }
    // flattenTo（確定）：id 改寫 paletteIndex 後 renumber 切同色
    // 4-連通元件為最終段；assemble 以 flattened 段為 shape/region
    SegMap flat;
    flat.id.assign(label.size(), -1);
    {
        std::vector<size_t> stack; // audit7 索引不溢位
        const int dx4[4] = {1, 0, -1, 0}, dy4[4] = {0, 1, 0, -1};
        for (int y = 0; y < img.height; ++y) for (int x = 0; x < img.width; ++x) {
            size_t i = (size_t)y * img.width + x;
            if (label[i] < 0 || label[i] >= (int)r.palette.size() || flat.id[i] >= 0) continue; // audit7 palette索引防護
            int id = (int)flat.segs.size();
            flat.segs.push_back(SegInfo{});
            flat.segs[id].paletteIndex = label[i];
            colorNormF(r.palette[label[i]], flat.segs[id].colorF);
            stack.clear(); stack.push_back(i); flat.id[i] = id;
            while (!stack.empty()) {
                size_t cur = stack.back(); stack.pop_back();
                flat.segs[id].total++;
                int cx = (int)(cur % (size_t)img.width), cy = (int)(cur / (size_t)img.width);
                for (int d = 0; d < 4; ++d) {
                    int nx = cx + dx4[d], ny = cy + dy4[d];
                    if (nx < 0 || ny < 0 || nx >= img.width || ny >= img.height) continue;
                    size_t ni = (size_t)ny * img.width + nx;
                    if (flat.id[ni] < 0 && label[ni] == label[i]) {
                        flat.id[ni] = id; stack.push_back(ni);
                    }
                }
            }
        }
    }
    segMap = std::move(flat);
    // audit12 絕對證據（dll.c L77882 Segmenter::execute 尾段、
    // L63094 enforceMinNumPixels）：主分支 flatten 後、buildRegions
    // 前恆呼叫 enforceMinNumPixels——min_num_pixels>0 時 mode2
    // 一遍（右/下鄰接、任一段 n<min 即併入中心段）＋
    // updateStatistics renumber（切不連通元件、保留 paletteIndex）。
    // 我方先前僅 overSegmentation 內做 mode2，漏尾段一次；logo_aa
    // preset min=0 不觸發，logo/photo 觸發。偏離：我方 flat 已濾
    // alpha<16 段，透明段不參與（原版全段參與）。
    if (st.ep.minPixels > 0 && !segMap.segs.empty()) {
        int W = img.width, H = img.height;
        std::vector<int> redirect(segMap.segs.size());
        std::iota(redirect.begin(), redirect.end(), 0);
        std::function<int(int)> resolve = [&](int id) {
            int root = id;
            while (redirect[root] != root) root = redirect[root];
            while (redirect[id] != root) {
                int nxt = redirect[id]; redirect[id] = root; id = nxt;
            }
            return root;
        };
        const int dx2[2] = {1, 0}, dy2[2] = {0, 1}; // neighbors4 前二
        for (int y = 0; y < H; ++y) for (int x = 0; x < W; ++x) {
            size_t i = (size_t)y * W + x;
            if (segMap.id[i] < 0) continue;
            int centerId = resolve(segMap.id[i]);
            for (int d = 0; d < 2; ++d) {
                int nx = x + dx2[d], ny = y + dy2[d];
                if (nx >= W || ny >= H) continue;
                size_t ni = (size_t)ny * W + nx;
                if (segMap.id[ni] < 0) continue;
                int neighId = resolve(segMap.id[ni]);
                if (neighId == centerId) continue;
                if (segMap.segs[centerId].total < st.ep.minPixels ||
                    segMap.segs[neighId].total < st.ep.minPixels) {
                    redirect[neighId] = centerId;
                    segMap.segs[centerId].total +=
                        segMap.segs[neighId].total;
                    segMap.segs[neighId].total = 0;
                    centerId = resolve(segMap.id[i]);
                }
            }
        }
        for (size_t i = 0; i < segMap.id.size(); ++i)
            if (segMap.id[i] >= 0) segMap.id[i] = resolve(segMap.id[i]);
        renumberComponents(segMap, W, H); // updateStatistics renumber
        for (size_t i = 0; i < segMap.id.size(); ++i) {
            int sid = segMap.id[i];
            label[i] = -1;
            if (sid >= 0 && sid < (int)segMap.segs.size()) {
                int pi = segMap.segs[sid].paletteIndex;
                if (pi >= 0 && pi < (int)r.palette.size() &&
                    r.palette[pi].a >= 16)
                    label[i] = pi;
            }
        }
    }
    tracker.trigger(-1, 6, 0); tracker.trigger(-2, 6, 0); tracker.finalize();
    if (cancelledNow(st)) { r.cancelled = true; r.labels = label; report(100, "done"); return r; }
    return assembleFromLabels(img, work, std::move(r), std::move(label), st, progress, &segMap);
}

Result vectorizeFromLabels(const Image& img, const std::vector<Color>& palette,
                           const std::vector<int>& labelsIn, const Settings& stIn,
                           const ProgressFn& progress) {
    Settings st = sanitizeSettings(stIn);
    std::vector<int> labels = labelsIn;
    for (int& v : labels) if (v < -1 || v >= (int)palette.size()) v = -1; // audit5防護:越界label正規化
    Result r;
    r.width = img.width; r.height = img.height;
    r.palette = palette;
    if (!validImage(img) || palette.empty() ||
        labels.size() != (size_t)img.width * (size_t)img.height) {
        if (progress) progress(100, "done"); // audit7 同 vectorize
        return r;
    }
    Image work = coreWorkImage(img, st); // audit12 premultiply+壓平（見上）
    return assembleFromLabels(img, work, std::move(r), labels, st, progress);
}

// ---------- Writers（規格依 analysis/writer-evidence.md 與子報告，原創實作）----------
// 共通：imSize=節點座標最大值四捨五入，ptSize=imSize（dpi=72）；無邊距、逐點烘焙變換；
// holes 靠子路徑反向 + nonzero winding（本核心子路徑以「標籤在右」定向，外框與洞天然反向）；
// include 門檻 SVG/PDF alpha>10、EPS/AI/DXF alpha>50；隱藏背景 shape 跳過；文字模式 CRLF。
// 偏離標明：Producer/Creator 用自家字串（不冒用原廠）；PDF Length/xref Size 寫正確值
// （原版文字模式 tellp 使 Length 少 1、Size 寫死 10 為其 bug，不照抄）。
namespace {

struct WRegion { Color color; std::vector<const SubPath*> subs; bool visible = true; };
struct WGroup { Color color; std::vector<WRegion> regions; };

// 異常座標防護（audit3 D#20/#32/#100 純bug）：NaN→0、Inf/極大值夾 ±1e15，
// 使格式化永遠產出合法數值且緩衝不截斷。正常座標不受影響。
double sanitizeCoord(double v) {
    if (std::isnan(v)) return 0;
    return std::max(-1e15, std::min(1e15, v));
}
// locale 小數逗號轉回點（audit3 D#36；dxflib 同作法為證據）：
// snprintf 受 C locale 影響，逗號 locale 下 %.2f 產 "1,50" 損壞五格式。
std::string fixDecimal(std::string t) {
    for (char& ch : t) if (ch == ',') ch = '.';
    return t;
}

std::pair<int, int> imSizeOf(const Result& r) {
    double mx = 0, my = 0;
    for (auto& cp : r.paths)
        for (auto& sp : cp.subs) {
            if (std::isfinite(sp.start.x)) mx = std::max(mx, sp.start.x);
            if (std::isfinite(sp.start.y)) my = std::max(my, sp.start.y);
            for (auto& s : sp.segs) {
                if (std::isfinite(s.p.x)) mx = std::max(mx, s.p.x);
                if (std::isfinite(s.p.y)) my = std::max(my, s.p.y);
            }
        }
    // 夾限避免 (int)floor 溢位 UB（異常座標，純bug防護）
    mx = std::min(mx, 1e9); my = std::min(my, 1e9);
    int w = (int)std::floor(mx + 0.5), h = (int)std::floor(my + 0.5);
    // computeImAndPtSizes 對「所有節點」取最大（確定），含透明/隱藏 region 與
    // clampEdgeNodes 釘在 (W,H) 的邊界節點；我方透明區無 path，
    // 故下限為影像尺寸（audit2：Transparency 官方 viewBox 250、內容最大 243.13）
    w = std::max(w, r.width);
    h = std::max(h, r.height);
    return {std::max(w, 0), std::max(h, 0)};
}

// 子路徑有號面積（audit4 D#26/#103）：本核心「標籤在右」定向使外框為正、
// 洞迴路為負（y 向下座標系 shoelace）。貝茲段取樣 t=1/4,1/2,3/4,1 近似，
// 符號判定不受取樣密度影響（退化零面積另行處理）。
double subPathSignedArea(const SubPath& sp) {
    double sum = 0;
    Point prev{sanitizeCoord(sp.start.x), sanitizeCoord(sp.start.y)};
    Point first = prev;
    auto add = [&](Point cur) {
        cur = {sanitizeCoord(cur.x), sanitizeCoord(cur.y)};
        sum += prev.x * cur.y - cur.x * prev.y;
        prev = cur;
    };
    for (auto& seg : sp.segs) {
        if (seg.line) { add(seg.p); continue; }
        Point p0 = prev;
        for (double t : {0.25, 0.5, 0.75, 1.0}) {
            double u = 1 - t;
            add({u*u*u*p0.x + 3*u*u*t*seg.c1.x + 3*u*t*t*seg.c2.x + t*t*t*seg.p.x,
                 u*u*u*p0.y + 3*u*u*t*seg.c1.y + 3*u*t*t*seg.c2.y + t*t*t*seg.p.y});
        }
    }
    sum += prev.x * first.y - first.x * prev.y;
    return 0.5 * sum;
}

// 點是否在子路徑內（ray casting，貝茲取樣多邊形）；洞歸屬外框判定用
bool pointInSubPath(Point pt, const SubPath& sp) {
    std::vector<Point> poly;
    poly.push_back({sanitizeCoord(sp.start.x), sanitizeCoord(sp.start.y)});
    Point prev = poly[0];
    for (auto& seg : sp.segs) {
        if (seg.line) {
            prev = {sanitizeCoord(seg.p.x), sanitizeCoord(seg.p.y)};
            poly.push_back(prev);
            continue;
        }
        Point p0 = prev;
        for (double t : {0.25, 0.5, 0.75, 1.0}) {
            double u = 1 - t;
            prev = {sanitizeCoord(u*u*u*p0.x + 3*u*u*t*seg.c1.x + 3*u*t*t*seg.c2.x + t*t*t*seg.p.x),
                    sanitizeCoord(u*u*u*p0.y + 3*u*u*t*seg.c1.y + 3*u*t*t*seg.c2.y + t*t*t*seg.p.y)};
            poly.push_back(prev);
        }
    }
    bool inside = false;
    for (size_t i = 0, j = poly.size() - 1; i < poly.size(); j = i++) {
        Point a = poly[i], b = poly[j];
        if ((a.y > pt.y) != (b.y > pt.y) &&
            pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x)
            inside = !inside;
    }
    return inside;
}

int countShapes(const Result& r) {
    return (int)r.paths.size(); // audit5 逐 shape：numShapes=paths 數（含隱藏）
}

// 把依色聚合的 ColorPath 拆回原版逐 region 形態（audit4 D#26/#87/#103）：
// cake 1/2（複合）：每外框一 region、洞迴路歸入包含它的最小外框 region
//   （原版 compound 子路徑清單）；無外框包含的洞自成 region（防護，不丟棄）。
// cake 非 1/2（逐 region 無複合，useCompoundPaths 證據）：只輸出外框，
//   洞靠內層 region 覆蓋（原版 cake=0 行為）；全無外框時逐子路徑輸出（防護）。
std::vector<WRegion> splitRegions(const ColorPath& cp, int cakeStackMode) {
    bool compound = cakeStackMode == 1 || cakeStackMode == 2;
    std::vector<double> areas;
    for (auto& sp : cp.subs) areas.push_back(subPathSignedArea(sp));
    std::vector<WRegion> regions;
    std::vector<int> regionOuterIdx; // 每 region 的外框子路徑索引（-1=非外框）
    for (size_t i = 0; i < cp.subs.size(); ++i) {
        if (areas[i] > 0 || areas[i] == 0) {
            regions.push_back({cp.color, {&cp.subs[i]}, !cp.background});
            regionOuterIdx.push_back(areas[i] > 0 ? (int)i : -1);
        }
    }
    if (regions.empty()) { // 異常：全為洞迴路，逐子路徑保留不丟棄
        for (auto& sp : cp.subs) regions.push_back({cp.color, {&sp}, !cp.background});
        return regions;
    }
    if (!compound) return regions; // cake=0：洞迴路不輸出
    for (size_t i = 0; i < cp.subs.size(); ++i) {
        if (areas[i] >= 0) continue;
        // audit7 多探針：洞觸邊時 start 落在外框邊界上 ray-casting 不穩，
        // 改以洞上多點（start/各段終點/質心）任一在外框內判定歸屬
        std::vector<Point> probes;
        probes.push_back({sanitizeCoord(cp.subs[i].start.x), sanitizeCoord(cp.subs[i].start.y)});
        for (auto& sg : cp.subs[i].segs)
            probes.push_back({sanitizeCoord(sg.p.x), sanitizeCoord(sg.p.y)});
        if (probes.size() > 1) {
            Point cen{0, 0};
            for (auto& q : probes) { cen.x += q.x; cen.y += q.y; }
            cen.x /= probes.size(); cen.y /= probes.size();
            probes.push_back(cen);
        }
        int best = -1; double bestArea = 0;
        for (size_t k = 0; k < regions.size(); ++k) {
            int oi = regionOuterIdx[k];
            if (oi < 0) continue;
            bool inside = false;
            for (auto& probe : probes)
                if (pointInSubPath(probe, cp.subs[oi])) { inside = true; break; }
            if (inside && (best < 0 || areas[oi] < bestArea)) { best = (int)k; bestArea = areas[oi]; }
        }
        if (best >= 0) regions[best].subs.push_back(&cp.subs[i]);
        else regions.push_back({cp.color, {&cp.subs[i]}, !cp.background});
    }
    return regions;
}

// 依 cake 模式組 region/group；alphaThresh 為 includeRegion 門檻（alpha>thresh 才輸出）
// writeW 序（dll.c L35592 絕對證據）：include 檢查在 startGroup 之前
// （整組 alpha 排除→無群組）；startGroup 在 isShapeVisible 之前、endGroup
// 無條件（整組隱藏背景→cake=2 仍輸出空群組，audit4 D#24）。
std::vector<WGroup> buildGroups(const Result& r, const WriterOptions& opt, int alphaThresh) {
    std::vector<WRegion> regions;
    for (auto& cp : r.paths) {
        if (cp.subs.empty()) continue;
        if ((int)cp.color.a <= alphaThresh) continue;
        for (auto& reg : splitRegions(cp, opt.cakeStackMode)) {
            // cake≠2 無群組包裹，隱藏 region 完全跳過（writeW isShapeVisible）
            if (opt.cakeStackMode != 2 && !reg.visible) continue;
            regions.push_back(std::move(reg));
        }
    }
    std::vector<WGroup> groups;
    if (opt.cakeStackMode == 2) {
        std::map<uint32_t, size_t> byColor;
        for (auto& reg : regions) {
            uint32_t key = ((uint32_t)reg.color.r << 24) | ((uint32_t)reg.color.g << 16) |
                           ((uint32_t)reg.color.b << 8) | reg.color.a;
            auto it = byColor.find(key);
            if (it == byColor.end()) {
                byColor[key] = groups.size();
                groups.push_back({reg.color, {}});
                it = byColor.find(key);
            }
            groups[it->second].regions.push_back(std::move(reg));
        }
    } else {
        for (auto& reg : regions) groups.push_back({reg.color, {std::move(reg)}});
    }
    return groups;
}

std::string f2(double v) { // 座標 fixed precision2（證據）
    char buf[64]; std::snprintf(buf, sizeof buf, "%.2f", sanitizeCoord(v));
    return fixDecimal(buf);
}
std::string rgb3(Color c) { // RGB precision3 fixed
    char buf[64];
    std::snprintf(buf, sizeof buf, "%.3f %.3f %.3f", (double)(c.r * 0.0039215689f), (double)(c.g * 0.0039215689f), (double)(c.b * 0.0039215689f)); // float乘證據 audit3
    return fixDecimal(buf);
}
std::string rgbSig(Color c) { // PDF 首 region：fixed 未設定，precision3 有效數字（證據怪癖照抄）
    char buf[64];
    std::snprintf(buf, sizeof buf, "%.3g %.3g %.3g", (double)(c.r * 0.0039215689f), (double)(c.g * 0.0039215689f), (double)(c.b * 0.0039215689f));
    return fixDecimal(buf);
}
std::string hexRgb(Color c) {
    char buf[16]; std::snprintf(buf, sizeof buf, "#%02x%02x%02x", c.r, c.g, c.b); return buf;
}
const std::string NL = "\r\n";

} // namespace

std::string toSvg(const Result& r, const WriterOptions& opt) {
    auto imSz = imSizeOf(r); int imW = imSz.first, imH = imSz.second;
    std::string s;
    s += "<?xml version=\"1.0\" encoding=\"UTF-8\" ?>"; s += NL;
    s += "<!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" "
         "\"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\">"; s += NL;
    s += "<svg width=\"" + std::to_string(imW) + "pt\" height=\"" + std::to_string(imH) +
         "pt\" viewBox=\"0 0 " + std::to_string(imW) + " " + std::to_string(imH) +
         "\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\">";
    for (auto& g : buildGroups(r, opt, 10)) {
        if (opt.cakeStackMode == 2) {
            char buf[32];
            std::snprintf(buf, sizeof buf, "#%02x%02x%02x%02x", g.color.r, g.color.g, g.color.b, g.color.a);
            s += NL; s += "<g id=\""; s += buf; s += "\">";
        }
        for (auto& reg : g.regions) {
            if (!reg.visible) continue; // cake=2 空群組僅留 <g></g>（D#24）
            s += NL;
            s += "<path fill=\"" + hexRgb(reg.color) + "\"";
            if (opt.shapeStrokingMode == 0)
                s += " stroke=\"" + hexRgb(reg.color) + "\" stroke-width=\"0.09375\"";
            char ob[32];
            if (reg.color.a > 250) std::snprintf(ob, sizeof ob, "1.00");
            else std::snprintf(ob, sizeof ob, "%0.2f", reg.color.a / 255.0);
            s += " opacity=\""; s += fixDecimal(ob); s += "\" d=\"";
            for (auto* sp : reg.subs) {
                s += " M " + f2(sp->start.x) + " " + f2(sp->start.y);
                for (auto& seg : sp->segs) {
                    if (seg.line) s += " L " + f2(seg.p.x) + " " + f2(seg.p.y);
                    else s += " C " + f2(seg.c1.x) + " " + f2(seg.c1.y) + " " +
                              f2(seg.c2.x) + " " + f2(seg.c2.y) + " " +
                              f2(seg.p.x) + " " + f2(seg.p.y);
                }
            }
            s += " Z\" />";
        }
        if (opt.cakeStackMode == 2) { s += NL; s += "</g>"; }
    }
    s += NL; s += "</svg>"; s += NL;
    return s;
}

std::string toEps(const Result& r, const WriterOptions& opt) {
    auto imSz = imSizeOf(r); int imW = imSz.first, imH = imSz.second;
    bool compat = opt.epsCompatibilityMode == 1;
    std::string s;
    s += "%!PS-Adobe-3.0 EPSF-3.0"; s += NL;
    // 原版 _ctime64（dll.c L115384）：日空白補齊、英文縮寫恆定（D#50）；
    // ctime 尾端換行去除後以 CRLF 結尾（原版文字模式同效）。
    std::time_t now = std::time(nullptr);
    std::string dateStr;
    if (const char* ct = std::ctime(&now)) {
        dateStr = ct;
        while (!dateStr.empty() && (dateStr.back() == '\n' || dateStr.back() == '\r'))
            dateStr.pop_back();
    }
    s += "%%CreationDate: "; s += dateStr; s += NL;
    s += "%%LanguageLevel: 3"; s += NL;
    s += "%%BoundingBox: 0 0 " + std::to_string(imW) + " " + std::to_string(imH); s += NL;
    s += "%%EndComments"; s += NL;
    if (!compat) {
        s += "/mt { moveto } def"; s += NL;
        s += "/ct { curveto } def"; s += NL;
        s += "/lt { lineto } def"; s += NL;
        s += "/np { newpath } def"; s += NL;
        s += "/cp { closepath } def"; s += NL;
        s += "/sc { setrgbcolor } def"; s += NL;
        s += "/er { gsave fill grestore 0.09375 setlinewidth stroke } def"; s += NL;
        s += "/lw { setlinewidth } def"; s += NL;
    }
    auto X = [&](double x) { return x; }; // audit7: pt=im(dpi72) 恆等，刪死算式
    auto Y = [&](double y) { return imH - y; };
    const char* NP = compat ? "newpath" : "np";
    const char* MT = compat ? "moveto" : "mt";
    const char* LT = compat ? "lineto" : "lt";
    const char* CT = compat ? "curveto" : "ct";
    const char* CP = compat ? "closepath" : "cp";
    const char* SC = compat ? "setrgbcolor" : "sc";
    for (auto& g : buildGroups(r, opt, 50)) {
        bool merged = opt.cakeStackMode == 2;
        bool pathStarted = false; // startRegion 才寫 newpath（空群組無 newpath，D#24）
        for (auto& reg : g.regions) {
            if (!reg.visible) continue;
            if (!merged || !pathStarted) { s += NP; s += NL; pathStarted = true; }
            for (auto* sp : reg.subs) {
                s += f2(X(sp->start.x)) + " " + f2(Y(sp->start.y)) + " " + MT; s += NL;
                for (auto& seg : sp->segs) {
                    if (seg.line) s += f2(X(seg.p.x)) + " " + f2(Y(seg.p.y)) + " " + LT;
                    else s += f2(X(seg.c1.x)) + " " + f2(Y(seg.c1.y)) + " " +
                              f2(X(seg.c2.x)) + " " + f2(Y(seg.c2.y)) + " " +
                              f2(X(seg.p.x)) + " " + f2(Y(seg.p.y)) + " " + CT;
                    s += NL;
                }
            }
            if (!merged) {
                s += CP; s += NL;
                s += rgb3(reg.color) + " " + SC; s += NL;
                s += (opt.shapeStrokingMode == 0
                          ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er")
                          : "fill");
                s += NL;
            }
        }
        if (merged) {
            s += CP; s += NL;
            s += rgb3(g.color) + " " + SC; s += NL;
            s += (opt.shapeStrokingMode == 0
                      ? (compat ? "gsave fill grestore 0.09375 setlinewidth stroke" : "er")
                      : "fill");
            s += NL;
        }
    }
    s += "%%EOF"; s += NL;
    return s;
}

std::string toPdf(const Result& r, const WriterOptions& opt) {
    auto imSz = imSizeOf(r); int imW = imSz.first, imH = imSz.second;
    auto Y = [&](double y) { return imH - y; };
    // 內容串流
    std::string content = "0.09375 w"; content += NL;
    std::vector<int> usedAlpha;
    int curAlpha = 255;      // 初始假設 255（證據）
    bool firstRegion = true; // 首 region 顏色有效數字格式（證據）
    for (auto& g : buildGroups(r, opt, 10)) {
        bool merged = opt.cakeStackMode == 2;
        for (auto& reg : g.regions) {
            if (!reg.visible) continue; // 空群組僅 endGroup 的 f/b（D#24）
            std::string col = firstRegion ? rgbSig(reg.color) : rgb3(reg.color);
            firstRegion = false;
            content += col + " RG"; content += NL;
            content += col + " rg"; content += NL;
            if ((int)reg.color.a != curAlpha) {
                curAlpha = reg.color.a;
                content += "/Vmt" + std::to_string(curAlpha) + " gs"; content += NL;
                if (std::find(usedAlpha.begin(), usedAlpha.end(), curAlpha) == usedAlpha.end())
                    usedAlpha.push_back(curAlpha);
            }
            for (auto* sp : reg.subs) {
                content += f2(sp->start.x) + " " + f2(Y(sp->start.y)) + " m"; content += NL;
                for (auto& seg : sp->segs) {
                    if (seg.line) content += f2(seg.p.x) + " " + f2(Y(seg.p.y)) + " l";
                    else content += f2(seg.c1.x) + " " + f2(Y(seg.c1.y)) + " " +
                                    f2(seg.c2.x) + " " + f2(Y(seg.c2.y)) + " " +
                                    f2(seg.p.x) + " " + f2(Y(seg.p.y)) + " c";
                    content += NL;
                }
            }
            if (!merged) { content += (opt.shapeStrokingMode == 0 ? "b" : "f"); content += NL; }
        }
        if (merged) { content += (opt.shapeStrokingMode == 0 ? "b" : "f"); content += NL; }
    }
    std::sort(usedAlpha.begin(), usedAlpha.end());
    // 物件組裝（順序 5,6,4,3,1,7,8,2，證據）
    std::string s = "%PDF-1.4"; s += NL;
    s += "%\xE2\xE3\xCF\xD3"; s += NL; // 二進位註解
    long long offsets[9] = {};
    auto obj = [&](int n, const std::string& body) {
        offsets[n] = (long long)s.size();
        s += std::to_string(n) + " 0 obj"; s += NL;
        s += body;
        s += "endobj"; s += NL; // body 無尾換行時 >>endobj 同行
    };
    {
        offsets[5] = (long long)s.size();
        s += "5 0 obj"; s += NL;
        s += "<</Length 6 0 R>>"; s += NL;
        s += "stream"; s += NL;
        s += content;
        s += "endstream"; s += NL;
        s += "endobj"; s += NL;
    }
    obj(6, std::to_string(content.size()) + NL);
    obj(4, "<</Type/Page/MediaBox [0 0 " + std::to_string(imW) + " " + std::to_string(imH) + "]" + NL +
           "/Parent 3 0 R" + NL + "/Resources<</ProcSet[/PDF]" + NL + "/ExtGState 8 0 R" + NL +
           ">>" + NL + "/Contents 5 0 R" + NL + ">>" + NL);
    obj(3, "<< /Type /Pages /Kids [" + NL + "4 0 R" + NL + "] /Count 1" + NL + ">>" + NL);
    obj(1, "<</Type /Catalog /Pages 3 0 R" + NL + ">>" + NL);
    obj(7, "<</Type/ExtGState" + NL + "/OPM 1>>"); // >>endobj 同行（證據）
    {
        std::string body = "<</R7" + NL + "7 0 R" + NL;
        for (int a : usedAlpha) {
            char buf[96];
            std::snprintf(buf, sizeof buf, "/Vmt%d <</CA %.3f/ca %.3f>>", a, a / 255.0, a / 255.0);
            body += fixDecimal(buf); body += NL;
        }
        body += ">>"; // >>endobj 同行（證據）
        obj(8, body);
    }
    obj(2, "<</Producer(VectorizeApp)" + NL + ">>"); // >>endobj 同行（證據） // 自家字串（偏離標明）
    long long xrefPos = (long long)s.size();
    s += "xref"; s += NL;
    s += "0 9"; s += NL;
    s += "0000000000 65535 f"; s += NL;
    for (int n = 1; n <= 8; ++n) {
        char buf[32];
        std::snprintf(buf, sizeof buf, "%010lld 00000 n", offsets[n]);
        s += buf; s += NL;
    }
    s += "trailer"; s += NL;
    s += "<< /Size 9 /Root 1 0 R /Info 2 0 R"; s += NL; // Size 正確值（原版寫死 10 之 bug 不照抄）
    s += ">>"; s += NL;
    s += "startxref"; s += NL;
    s += std::to_string(xrefPos); s += NL;
    s += "%%EOF"; s += NL;
    return s;
}

std::string toAi(const Result& r, const WriterOptions& opt) {
    auto imSz = imSizeOf(r); int imW = imSz.first, imH = imSz.second;
    auto Y = [&](double y) { return imH - y; };
    std::string s;
    auto line = [&](const std::string& t) { s += t; s += NL; };
    line("%!PS-Adobe-3.0");
    line("%%Creator: VectorizeApp"); // 自家字串（偏離標明；原版為 GNU libplot 樣式）
    line("%%For: (Unknown) (Unknown)");
    line("%%Title: (Untitled)");
    line("%%CreationDate: ");
    line("%%BoundingBox: 0 0 " + std::to_string(imW) + " " + std::to_string(imH));
    line("%%HiResBoundingBox: 0.0000 0.0000 " + f2(imW) + " " + f2(imH));
    line("%%DocumentProcessColors: Cyan Magenta Yellow Black");
    line("%%DocumentFonts: ");
    line("%%DocumentNeededResources: procset Adobe_level2_AI5 1.0 0");
    line("%%+ procset Adobe_typography_AI5 1.0 0");
    line("%%+ procset Adobe_Illustrator_AI6_vars Adobe_Illustrator_AI6");
    line("%%+ procset Adobe_Illustrator_AI5 1.0 0");
    line("%AI5_FileFormat 3");
    line("%AI3_ColorUsage: Color");
    line("%AI7_ImageSettings: 0");
    line("%AI3_DocumentPreview: None");
    line("%AI5_ArtSize: " + std::to_string(imW) + " " + std::to_string(imH));
    line("%AI5_RulerUnits: 0");
    line("%AI5_ArtFlags: 1 0 0 1 0 0 1 1 0");
    line("%AI5_TargetResolution: 800");
    line("%AI5_NumLayers: 1");
    line("%AI5_OpenViewLayers: 7");
    line("%%PageOrigin:0 0");
    line("%%AI3_PaperRect:0 0" + std::to_string(imW) + " " + std::to_string(imH)); // 缺空格為證據怪癖照抄
    line("%%AI3_Margin:0 0 0 0");
    line("%AI7_GridSettings: 72 8 72 8 1 0 0.8 0.8 0.8 0.9 0.9 0.9");
    line("%%EndComments");
    line("%%BeginProlog");
    line("%%IncludeResource: procset Adobe_level2_AI5 1.0 0");
    line("%%IncludeResource: procset Adobe_typography_AI5 1.0 0");
    line("%%IncludeResource: procset Adobe_Illustrator_AI6_vars Adobe_Illustrator_AI6");
    line("%%IncludeResource: procset Adobe_Illustrator_AI5 1.0 0");
    line("%%EndProlog");
    line("%%BeginSetup");
    line("Adobe_level2_AI5 /initialize get exec");
    line("Adobe_Illustrator_AI5_vars Adobe_Illustrator_AI5 Adobe_typography_AI5 /initialize get exec");
    line("Adobe_ColorImage_AI6 /initialize get exec");
    line("Adobe_Illustrator_AI5 /initialize get exec");
    line("%%EndSetup");
    line("%AI5_BeginLayer");
    line("1 1 1 1 0 0 0 79 128 255 Lb");
    line("(Layer 1) Ln");
    line("10.43 M");
    line("0.09375 w");
    line("[] 0.0000 d");
    const char* fillOp = opt.shapeStrokingMode == 0 ? "b" : "f";
    for (auto& g : buildGroups(r, opt, 50)) {
        if (opt.cakeStackMode == 2) line("u");
        for (auto& reg : g.regions) {
            if (!reg.visible) continue; // 空群組僅 u/U（D#24）
            line(rgb3(reg.color) + " Xa");
            if (opt.shapeStrokingMode == 0) line(rgb3(reg.color) + " XA");
            bool compound = reg.subs.size() > 1;
            if (compound) { line("u"); line("*u"); }
            for (size_t i = 0; i < reg.subs.size(); ++i) {
                const SubPath* sp = reg.subs[i];
                if (i > 0) line(fillOp); // 複合子路徑起點先填前一子路徑（證據 flag=2）
                line(f2(sp->start.x) + " " + f2(Y(sp->start.y)) + " m");
                for (auto& seg : sp->segs) {
                    if (seg.line) line(f2(seg.p.x) + " " + f2(Y(seg.p.y)) + " L");
                    else line(f2(seg.c1.x) + " " + f2(Y(seg.c1.y)) + " " +
                              f2(seg.c2.x) + " " + f2(Y(seg.c2.y)) + " " +
                              f2(seg.p.x) + " " + f2(Y(seg.p.y)) + "  C");
                }
            }
            line(fillOp);
            if (compound) { line("*U"); line("U"); }
        }
        if (opt.cakeStackMode == 2) line("U");
    }
    line("LB");
    line("%AI5_EndLayer--");
    line("%%PageTrailer");
    line("gsave annotatepage grestore showpage");
    line("%%Trailer");
    line("Adobe_Illustrator_AI5 /terminate get exec");
    line("Adobe_ColorImage_AI6 /terminate get exec");
    line("Adobe_typography_AI5 /terminate get exec");
    line("Adobe_level2_AI5 /terminate get exec");
    line("%%EOF");
    return s;
}

std::string toDxf(const Result& r, const WriterOptions& opt) {
    auto imSz = imSizeOf(r); int imH = imSz.second;
    auto TX = [&](double x) { return sanitizeCoord(x) / 72.0; };         // x·ptW/(72·imW), pt=im
    auto TY = [&](double y) { return (imH - sanitizeCoord(y)) / 72.0; }; // (imH−y)·ptH/(72·imH)；imH=0 亦同式（D#98）
    std::string s;
    auto pair = [&](int code, const std::string& v) {
        char buf[8]; std::snprintf(buf, sizeof buf, "%3d", code);
        s += buf; s += NL; s += v; s += NL;
    };
    auto real = [&](double v) {
        char buf[128]; std::snprintf(buf, sizeof buf, "%.16lf", sanitizeCoord(v));
        std::string t = fixDecimal(buf); // dxflib 小數逗號轉點（D#36）
        if (t.find('.') != std::string::npos) {
            while (t.size() > 1 && t.back() == '0') t.pop_back();
            if (t.back() == '.') t += '0';
        }
        if (t == "-0.0") t = "0.0";
        return t;
    };
    int handleCounter = 0x10;
    auto newHandle = [&]() {
        char buf[16]; std::snprintf(buf, sizeof buf, "%X", handleCounter++);
        return std::string(buf);
    };
    // 圖層規劃：cake=2 用 color#RRGGBBAA（palette 預宣告）；否則 shape<N> 全數預宣告
    // numShapes=region 總數（含隱藏/alpha 排除，writeDXF 證據 dll.c L36229；D#103）
    int numShapes = countShapes(r);
    int padWidth = 1;
    for (int n = numShapes; n >= 10; n /= 10) ++padWidth;
    auto shapeLayer = [&](int idx) {
        std::string num = std::to_string(idx);
        return "shape" + std::string(std::max(0, padWidth - (int)num.size()), '0') + num;
    };
    auto colorLayer = [&](Color c) {
        char buf[24];
        std::snprintf(buf, sizeof buf, "color#%02x%02x%02x%02x", c.r, c.g, c.b, c.a);
        return std::string(buf);
    };
    std::vector<std::string> layerNames;
    if (opt.cakeStackMode == 2) {
        // writeDxfHeader 逐 palette 條目寫 LAYER、不去重（dll.c L114380；D#107）；
        // palette 空即無 color 圖層，不以 path 顏色 fallback（D#108）。
        for (auto& c : r.palette) layerNames.push_back(colorLayer(c));
    } else {
        for (int i = 0; i < numShapes; ++i) layerNames.push_back(shapeLayer(i));
    }
    // 預分配被引用 handle
    std::string hStyleRec = newHandle();
    std::string hBlock[3] = {newHandle(), newHandle(), newHandle()};
    std::string hBlockRec[3] = {newHandle(), newHandle(), newHandle()};
    std::string hDictVar[2] = {newHandle(), newHandle()};
    std::string hRootDict = newHandle(), hGroupDict = newHandle(), hLayoutDict = newHandle(),
                hMlineDict = newHandle(), hPlotDict = newHandle(), hPlotStyleDict = newHandle(),
                hVarDict = newHandle(), hPlaceholder = newHandle(), hMlineStyle = newHandle(),
                hLayout[3] = {newHandle(), newHandle(), newHandle()};

    pair(999, "VectorizeApp DXF writer"); // 自家字串（偏離標明；原版為 dxflib 標記）
    pair(0, "SECTION"); pair(2, "HEADER");
    pair(9, "$ACADVER"); pair(1, "AC1015");
    pair(9, "$HANDSEED"); pair(5, "FFFF");
    pair(9, "$INSUNITS"); pair(70, "4");
    pair(9, "$DIMEXE"); pair(40, real(1.25));
    pair(9, "$TEXTSTYLE"); pair(7, "Standard");
    pair(9, "$LIMMIN"); pair(10, real(0)); pair(20, real(0));
    pair(0, "ENDSEC");
    pair(0, "SECTION"); pair(2, "TABLES");
    // VPORT
    pair(0, "TABLE"); pair(2, "VPORT"); pair(5, newHandle());
    pair(100, "AcDbSymbolTable"); pair(70, "1");
    pair(0, "VPORT"); pair(5, newHandle());
    pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbViewportTableRecord");
    pair(2, "*Active"); pair(70, "0");
    pair(10, real(0)); pair(20, real(0)); pair(11, real(1)); pair(21, real(1));
    pair(12, real(286.3055555555555)); pair(22, real(148.5));
    pair(13, real(0)); pair(23, real(0));
    pair(14, real(10)); pair(24, real(10)); pair(15, real(10)); pair(25, real(10));
    pair(16, real(0)); pair(26, real(0)); pair(36, real(1));
    pair(17, real(0)); pair(27, real(0)); pair(37, real(0));
    pair(40, real(297)); pair(41, real(1.92798353909465));
    pair(42, real(50)); pair(43, real(0)); pair(44, real(0));
    pair(50, real(0)); pair(51, real(0));
    pair(71, "0"); pair(72, "100"); pair(73, "1"); pair(74, "3");
    pair(75, "1"); pair(76, "1"); pair(77, "0"); pair(78, "0");
    pair(281, "0"); pair(65, "1");
    pair(110, real(0)); pair(120, real(0)); pair(130, real(0));
    pair(111, real(1)); pair(121, real(0)); pair(131, real(0));
    pair(112, real(0)); pair(122, real(1)); pair(132, real(0));
    pair(79, "0"); pair(146, real(0));
    pair(0, "ENDTAB");
    // LTYPE（25 種，證據；圖案為標準線型定義）
    struct LType { const char* name; const char* desc; std::vector<double> pat; };
    std::vector<LType> ltypes = {
        {"BYBLOCK", "", {}}, {"BYLAYER", "", {}}, {"CONTINUOUS", "Solid line", {}},
        {"ACAD_ISO02W100", "ISO Dashed __ __ __ __ __ __ __ __ __ __ _", {12, -3}},
        {"ACAD_ISO03W100", "ISO Dashed with Distance __    __    __    _", {12, -18}},
        {"ACAD_ISO04W100", "ISO Long Dashed Dotted ____ . ____ . __", {24, -3, 0, -3}},
        {"ACAD_ISO05W100", "ISO Long Dashed Double Dotted ____ .. __", {24, -3, 0, -3, 0, -3}},
        {"BORDER", "Border __ __ . __ __ . __ __ . __ __ . __ __ .", {12.7, -6.35, 12.7, -6.35, 0, -6.35}},
        {"BORDER2", "Border (.5x) __.__.__.__.__.__.__.__.__.__.__.", {6.35, -3.175, 6.35, -3.175, 0, -3.175}},
        {"BORDERX2", "Border (2x) ____  ____  .  ____  ____  .  ___", {25.4, -12.7, 25.4, -12.7, 0, -12.7}},
        {"CENTER", "Center ____ _ ____ _ ____ _ ____ _ ____ _ ____", {31.75, -6.35, 6.35, -6.35}},
        {"CENTER2", "Center (.5x) ___ _ ___ _ ___ _ ___ _ ___ _ ___", {19.05, -3.175, 3.175, -3.175}},
        {"CENTERX2", "Center (2x) ________  __  ________  __  _____", {63.5, -12.7, 12.7, -12.7}},
        {"DASHDOT", "Dash dot __ . __ . __ . __ . __ . __ . __ . __", {12.7, -6.35, 0, -6.35}},
        {"DASHDOT2", "Dash dot (.5x) _._._._._._._._._._._._._._._.", {6.35, -3.175, 0, -3.175}},
        {"DASHDOTX2", "Dash dot (2x) ____  .  ____  .  ____  .  ___", {25.4, -12.7, 0, -12.7}},
        {"DASHED", "Dashed __ __ __ __ __ __ __ __ __ __ __ __ __ _", {12.7, -6.35}},
        {"DASHED2", "Dashed (.5x) _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _ _", {6.35, -3.175}},
        {"DASHEDX2", "Dashed (2x) ____  ____  ____  ____  ____  ___", {25.4, -12.7}},
        {"DIVIDE", "Divide ____ . . ____ . . ____ . . ____ . . ____", {12.7, -6.35, 0, -6.35, 0, -6.35}},
        {"DIVIDE2", "Divide (.5x) __..__..__..__..__..__..__..__.._", {6.35, -3.175, 0, -3.175, 0, -3.175}},
        {"DIVIDEX2", "Divide (2x) ________  .  .  ________  .  .  _", {25.4, -12.7, 0, -12.7, 0, -12.7}},
        {"DOT", "Dot . . . . . . . . . . . . . . . . . . . . . .", {0, -6.35}},
        {"DOT2", "Dot (.5x) .....................................", {0, -3.175}},
        {"DOTX2", "Dot (2x) .  .  .  .  .  .  .  .  .  .  .  .  .", {0, -12.7}},
    };
    pair(0, "TABLE"); pair(2, "LTYPE"); pair(5, newHandle());
    pair(100, "AcDbSymbolTable"); pair(70, std::to_string(ltypes.size()));
    for (auto& lt : ltypes) {
        pair(0, "LTYPE"); pair(5, newHandle());
        pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbLinetypeTableRecord");
        pair(2, lt.name); pair(70, "0"); pair(3, lt.desc); pair(72, "65");
        pair(73, std::to_string(lt.pat.size()));
        double total = 0; for (double v : lt.pat) total += std::fabs(v);
        pair(40, real(total));
        for (double v : lt.pat) { pair(49, real(v)); pair(74, "0"); }
    }
    pair(0, "ENDTAB");
    // LAYER
    pair(0, "TABLE"); pair(2, "LAYER"); pair(5, newHandle());
    pair(100, "AcDbSymbolTable"); pair(70, std::to_string(layerNames.size() + 1));
    auto writeLayer = [&](const std::string& name, int aci) {
        pair(0, "LAYER"); pair(5, newHandle());
        pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbLayerTableRecord");
        pair(2, name); pair(70, "0"); pair(62, std::to_string(aci));
        pair(6, "CONTINUOUS"); pair(370, "100"); pair(390, "F");
    };
    writeLayer("0", 250);
    for (auto& n : layerNames) writeLayer(n, 7);
    pair(0, "ENDTAB");
    // STYLE
    pair(0, "TABLE"); pair(2, "STYLE"); pair(5, newHandle());
    pair(100, "AcDbSymbolTable"); pair(70, "1");
    pair(0, "STYLE"); pair(5, hStyleRec);
    pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbTextStyleTableRecord");
    pair(2, "Standard"); pair(70, "0");
    pair(40, real(0)); pair(41, real(0.75)); pair(50, real(0)); pair(71, "0");
    pair(42, real(2.5)); pair(3, "txt"); pair(4, "");
    pair(0, "ENDTAB");
    // VIEW / UCS（空）
    for (const char* t : {"VIEW", "UCS"}) {
        pair(0, "TABLE"); pair(2, t); pair(5, newHandle());
        pair(100, "AcDbSymbolTable"); pair(70, "0");
        pair(0, "ENDTAB");
    }
    // APPID
    pair(0, "TABLE"); pair(2, "APPID"); pair(5, newHandle());
    pair(100, "AcDbSymbolTable"); pair(70, "1");
    pair(0, "APPID"); pair(5, newHandle());
    pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbRegAppTableRecord");
    pair(2, "ACAD"); pair(70, "0");
    pair(0, "ENDTAB");
    // DIMSTYLE（欄位值依證據樣本）
    pair(0, "TABLE"); pair(2, "DIMSTYLE"); pair(5, newHandle());
    pair(100, "AcDbSymbolTable"); pair(70, "1");
    pair(100, "AcDbDimStyleTable"); pair(71, "0");
    pair(0, "DIMSTYLE"); pair(105, newHandle());
    pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbDimStyleTableRecord");
    pair(2, "Standard");
    pair(41, real(1)); pair(42, real(1)); pair(43, real(3.75)); pair(44, real(1));
    pair(70, "0"); pair(73, "0"); pair(74, "0"); pair(77, "1"); pair(78, "8");
    pair(140, real(1)); pair(141, real(2.5)); pair(143, real(0.03937007874016));
    pair(147, real(1));
    pair(171, "3"); pair(172, "1"); pair(271, "2"); pair(272, "2");
    pair(274, "3"); pair(278, "44"); pair(283, "0"); pair(284, "8");
    pair(340, hStyleRec);
    pair(0, "ENDTAB");
    // BLOCK_RECORD
    pair(0, "TABLE"); pair(2, "BLOCK_RECORD"); pair(5, newHandle());
    pair(100, "AcDbSymbolTable"); pair(70, "1");
    const char* blockNames[3] = {"*Model_Space", "*Paper_Space", "*Paper_Space0"};
    for (int i = 0; i < 3; ++i) {
        pair(0, "BLOCK_RECORD"); pair(5, hBlockRec[i]);
        pair(100, "AcDbSymbolTableRecord"); pair(100, "AcDbBlockTableRecord");
        pair(2, blockNames[i]); pair(340, hLayout[i]); // 340→LAYOUT（樣本證據）
    }
    pair(0, "ENDTAB");
    pair(0, "ENDSEC");
    // BLOCKS（三組空 block，證據）
    pair(0, "SECTION"); pair(2, "BLOCKS");
    for (int i = 0; i < 3; ++i) {
        pair(0, "BLOCK"); pair(5, hBlock[i]);
        pair(100, "AcDbEntity");
        if (i == 1) pair(67, "1");
        pair(8, "0");
        pair(100, "AcDbBlockBegin");
        pair(2, blockNames[i]); pair(70, "0");
        pair(10, real(0)); pair(20, real(0)); pair(30, real(0));
        pair(3, blockNames[i]); pair(1, "");
        pair(0, "ENDBLK"); pair(5, newHandle());
        pair(100, "AcDbEntity");
        if (i == 1) pair(67, "1");
        pair(8, "0");
        pair(100, "AcDbBlockEnd");
    }
    pair(0, "ENDSEC");
    // ENTITIES：只有 LINE / SPLINE（證據）
    pair(0, "SECTION"); pair(2, "ENTITIES");
    auto entityAttrs = [&](const std::string& layer) {
        pair(8, layer); pair(62, "256"); pair(370, "-1"); pair(6, "BYLAYER");
    };
    auto writeLine = [&](Point a, Point b, const std::string& layer) {
        pair(0, "LINE"); pair(5, newHandle());
        pair(100, "AcDbEntity"); pair(100, "AcDbLine");
        entityAttrs(layer);
        pair(10, real(TX(a.x))); pair(20, real(TY(a.y))); pair(30, real(0));
        pair(11, real(TX(b.x))); pair(21, real(TY(b.y))); pair(31, real(0));
    };
    auto writeSpline = [&](Point p0, Point p1, Point p2, Point p3, const std::string& layer) {
        pair(0, "SPLINE"); pair(5, newHandle());
        entityAttrs(layer);
        pair(100, "AcDbEntity"); pair(100, "AcDbSpline");
        pair(70, "8"); pair(71, "3"); pair(72, "8"); pair(73, "4"); pair(74, "0");
        for (int i = 0; i < 4; ++i) pair(40, real(0));
        for (int i = 0; i < 4; ++i) pair(40, real(1));
        for (Point p : {p0, p1, p2, p3}) {
            pair(10, real(TX(p.x))); pair(20, real(TY(p.y))); pair(30, real(0));
        }
    };
    double flatThresh = opt.dxfMode == 2 ? 0.0005 : 0.002;
    int regionOrdinal = 0;
    for (auto& g : buildGroups(r, opt, 50)) {
        for (auto& reg : g.regions) {
            if (!reg.visible) continue; // startRegion 不呼叫、不耗序號（writeW 證據）
            std::string layer = opt.cakeStackMode == 2 ? colorLayer(reg.color)
                                                       : shapeLayer(regionOrdinal);
            ++regionOrdinal;
            for (auto* sp : reg.subs) {
                Point cur = sp->start;
                for (auto& seg : sp->segs) {
                    if (seg.line) {
                        writeLine(cur, seg.p, layer);
                    } else if (opt.dxfMode != 1 && opt.dxfMode != 2) { // 非1/2走SPLINE（audit3）
                        writeSpline(cur, seg.c1, seg.c2, seg.p, layer);
                    } else {
                        // 攤平：30 取樣、累積二階差平方超門檻保留點（證據）
                        Point pts[30];
                        for (int i = 0; i < 30; ++i) {
                            double t = i / 29.0, u = 1 - t;
                            pts[i] = {u*u*u*cur.x + 3*u*u*t*seg.c1.x + 3*u*t*t*seg.c2.x + t*t*t*seg.p.x,
                                      u*u*u*cur.y + 3*u*u*t*seg.c1.y + 3*u*t*t*seg.c2.y + t*t*t*seg.p.y};
                        }
                        std::vector<int> keep{0};
                        double accum = 0;
                        // audit3 D#121：i=2..29 算二階差，超門檻標記前一點 i-1
                        for (int i = 2; i < 30; ++i) {
                            double dx = (pts[i].x - pts[i-1].x) - (pts[i-1].x - pts[i-2].x);
                            double dy = (pts[i].y - pts[i-1].y) - (pts[i-1].y - pts[i-2].y);
                            accum += dx * dx + dy * dy;
                            if (accum > flatThresh) { keep.push_back(i - 1); accum = 0; }
                        }
                        keep.push_back(29);
                        for (size_t k = 1; k < keep.size(); ++k)
                            writeLine(pts[keep[k-1]], pts[keep[k]], layer);
                    }
                    cur = seg.p;
                }
                // 不補 closing LINE：原版靠端點重合隱含封閉（D#124）；
                // 子路徑閉合由核心組裝保證，未閉合亦不自創補線。
            }
        }
    }
    pair(0, "ENDSEC");
    // OBJECTS（dxflib 預設字典群，欄位依官方樣本）
    pair(0, "SECTION"); pair(2, "OBJECTS");
    pair(0, "DICTIONARY"); pair(5, hRootDict);
    pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1");
    pair(3, "ACAD_GROUP"); pair(350, hGroupDict);
    pair(3, "ACAD_LAYOUT"); pair(350, hLayoutDict);
    pair(3, "ACAD_MLINESTYLE"); pair(350, hMlineDict);
    pair(3, "ACAD_PLOTSETTINGS"); pair(350, hPlotDict);
    pair(3, "ACAD_PLOTSTYLENAME"); pair(350, hPlotStyleDict);
    pair(3, "AcDbVariableDictionary"); pair(350, hVarDict);
    auto emptyDict = [&](const std::string& h) {
        pair(0, "DICTIONARY"); pair(5, h);
        pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1");
    };
    emptyDict(hGroupDict);
    pair(0, "ACDBDICTIONARYWDFLT"); pair(5, hPlotStyleDict);
    pair(100, "AcDbDictionary"); pair(281, "1");
    pair(3, "Normal"); pair(350, hPlaceholder);
    pair(100, "AcDbDictionaryWithDefault"); pair(340, hPlaceholder);
    pair(0, "ACDBPLACEHOLDER"); pair(5, hPlaceholder);
    pair(0, "DICTIONARY"); pair(5, hMlineDict);
    pair(100, "AcDbDictionary"); pair(280, "0"); pair(281, "1");
    pair(3, "Standard"); pair(350, hMlineStyle);
    pair(0, "MLINESTYLE"); pair(5, hMlineStyle);
    pair(100, "AcDbMlineStyle");
    pair(2, "STANDARD"); pair(70, "0"); pair(3, ""); pair(62, "256");
    pair(51, real(90)); pair(52, real(90)); pair(71, "2");
    pair(49, real(0.5)); pair(62, "256"); pair(6, "BYLAYER");
    pair(49, real(-0.5)); pair(62, "256"); pair(6, "BYLAYER");
    emptyDict(hPlotDict);
    pair(0, "DICTIONARY"); pair(5, hLayoutDict);
    pair(100, "AcDbDictionary"); pair(281, "1");
    pair(3, "Layout1"); pair(350, hLayout[1]);
    pair(3, "Layout2"); pair(350, hLayout[2]);
    pair(3, "Model"); pair(350, hLayout[0]);
    // LAYOUT 順序 Layout1/Model/Layout2，欄位值依官方樣本（dxflib writeObjects）
    struct LayoutSpec { const char* name; int tabOrder; const char* plot70; const char* plot74;
                        const char* plot75; double limX, limY, extMin, extMax; int blockIdx; };
    const LayoutSpec layouts[3] = {
        {"Layout1", 1, "688", "5", "16", 420, 297, 1e20, -1e20, 1},
        {"Model",   0, "1712", "0", "0", 12, 9, 0, 0, 0},
        {"Layout2", 2, "688", "5", "16", 12, 9, 0, 0, 2},
    };
    const int layoutHandleIdx[3] = {1, 0, 2};
    for (int li = 0; li < 3; ++li) {
        const LayoutSpec& L = layouts[li];
        pair(0, "LAYOUT"); pair(5, hLayout[layoutHandleIdx[li]]);
        pair(100, "AcDbPlotSettings");
        pair(1, "");
        pair(2, "C:\\Program Files\\AutoCAD 2002\\plotters\\DWF ePlot (optimized for plotting).pc3");
        pair(4, ""); pair(6, "");
        pair(40, real(0)); pair(41, real(0)); pair(42, real(0)); pair(43, real(0));
        pair(44, real(0)); pair(45, real(0)); pair(46, real(0)); pair(47, real(0));
        pair(48, real(0)); pair(49, real(0));
        pair(140, real(0)); pair(141, real(0)); pair(142, real(1)); pair(143, real(1));
        pair(70, L.plot70); pair(72, "0"); pair(73, "0"); pair(74, L.plot74);
        pair(7, ""); pair(75, L.plot75);
        pair(147, real(1)); pair(148, real(0)); pair(149, real(0));
        pair(100, "AcDbLayout");
        pair(1, L.name); pair(70, "1"); pair(71, std::to_string(L.tabOrder));
        pair(10, real(0)); pair(20, real(0));
        pair(11, real(L.limX)); pair(21, real(L.limY));
        pair(12, real(0)); pair(22, real(0)); pair(32, real(0));
        pair(14, real(L.extMin)); pair(24, real(L.extMin)); pair(34, real(L.extMin));
        pair(15, real(L.extMax)); pair(25, real(L.extMax)); pair(35, real(L.extMax));
        pair(146, real(0));
        pair(13, real(0)); pair(23, real(0)); pair(33, real(0));
        pair(16, real(1)); pair(26, real(0)); pair(36, real(0));
        pair(17, real(0)); pair(27, real(1)); pair(37, real(0));
        pair(76, "0");
        pair(330, hBlockRec[L.blockIdx]); // 330→BLOCK_RECORD（樣本證據）
    }
    // AcDbVariableDictionary + DICTIONARYVAR×2（樣本證據）
    pair(0, "DICTIONARY"); pair(5, hVarDict);
    pair(100, "AcDbDictionary"); pair(281, "1");
    pair(3, "DIMASSOC"); pair(350, hDictVar[1]);
    pair(3, "HIDETEXT"); pair(350, hDictVar[0]);
    pair(0, "DICTIONARYVAR"); pair(5, hDictVar[0]);
    pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "2");
    pair(0, "DICTIONARYVAR"); pair(5, hDictVar[1]);
    pair(100, "DictionaryVariables"); pair(280, "0"); pair(1, "1");
    pair(0, "ENDSEC");
    pair(0, "EOF");
    return s;
}

bool saveTextFile(const std::string& path, const std::string& text, std::string& err) {
    std::ofstream f(path, std::ios::binary);
    if (!f) { err = "cannot open for writing: " + path; return false; }
    f << text;
    f.flush();
    if (!f) { err = "write failed: " + path; return false; }
    f.close();
    if (!f) { err = "write failed: " + path; return false; }
    err.clear();
    return true;
}

} // namespace vec
