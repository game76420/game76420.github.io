// engine.h — 點陣圖轉向量圖核心（依 engine_project.dll 反編譯證據重做）
//
// 證據對照（函式名來自反編譯 .c 與 exe import 表）：
//   VmController 分階段管線：classifyImage → findPalettes → segmentImage →
//     pushSegmentation → contourSmoothImage → bezierFitImage → writeVectorFileW
//   PaletteFinder：use_16_hist_bins / use_26_connected_peaks / cost_per_color
//   PixelSegmenter：stepLambda / swapPixel / mergeSegments / enforceMinNumPixels
//   VectorImage：節點與邊由相鄰色塊共享（共享邊界圖），ContourSmoother 在共享邊上平滑
//   BezierFitter：initializeFragments / fitBezierCurve / mergeAndSwapLoop / selectKeepers
//   參數預設：DLL 內嵌明文 10 組 × 100 參數（見 analysis/presets.md）
// 本實作為依上述證據重新撰寫的原創程式碼，不含原 DLL 的反編譯內容。
#pragma once
#include <atomic>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace vec {

struct Color {
    uint8_t r = 0, g = 0, b = 0, a = 255;
    bool operator==(const Color& o) const { return r == o.r && g == o.g && b == o.b && a == o.a; }
};

struct Image {
    int width = 0, height = 0;
    std::vector<Color> pixels;
    const Color& at(int x, int y) const { return pixels[(size_t)y * width + x]; }
};

// 原版參數預設（DLL 明文提取）：type 0/1/2=logo 低/中/高，3/4/5=logo_aa，6/7/8=photo
struct EngineParams {
    int    typeCode = 1;
    bool   antiAliased = false;
    int    noiseOrder = 0;             // Preprocessor::reduce_noise_order
    double costPerColor = 0.15;        // PaletteFinder::cost_per_color
    int    segIterations = 50;         // Segmenter::max_iterations
    double lambdaInitial = 0.0001;     // Segmenter::lambda_initial
    double lambdaFinal = 0.5;          // Segmenter::lambda_final
    int    minPixels = 4;              // Segmenter::min_num_pixels
    double priorStrength = 10;         // ContourSmoother::prior_strengths[1]
    double lengthPenalty = 0.5;        // ContourSmoother::length_penalty_weights[1]
    double punctureCornerThresh = 1.2; // ContourSmoother::puncture_corner_thresh
    double bezierStatThresh = 0.6;     // BezierFitter::stat_thresh_final
    // 三 phase 參數（presets.md 明文，確定）
    double priorStrengths[3] = {10, 10, 20};   // ContourSmoother::prior_strengths
    double lengthPenalties[3] = {5, 0.5, 0.1}; // ContourSmoother::length_penalty_weights
    bool   phaseEnabled[3] = {true, true, true}; // ContourSmoother::is_enabled（photo 僅 phase0）
    bool   punctureAfter[3] = {false, true, false}; // ContourSmoother::do_puncture_corners
    double punctureFlatnessThresh = 0.2; // ContourSmoother::puncture_flatness_thresh
    double riseFraction = 0.4;         // Segmenter::rise_fraction
    int    bezierMaxIterations = 20;   // BezierFitter::max_iterations（photo 10）
    double bezierStatInitial = 1e-8;   // BezierFitter::stat_thresh_initial
    double lambdaPre = 0.0001;         // Segmenter::lambda_pre（photo 0.001，確定）
    // ContourSmoother CG 三 phase（residual-optimizer-classifier.md，確定）
    int    cgLineType[3] = {0,0,0};   // logo_aa 全 5，其餘 0
    int    cgRestart[3] = {10,100,100};
    int    cgMinIter[3] = {10,50,20};
    int    cgMaxIter[3] = {30,200,500};
    int    cgKnockOut[3] = {10,10,10};
    double cgMinEps = 1e-6;
    double cgRelTol[3] = {1e-5,1e-5,1e-5};
    double cgAbsTol[3] = {1e-5,1e-5,1e-5};
    // audit2 參數路徑（preset 值確定，預設行為不變）
    bool   use16HistBins = true;       // PaletteFinder::use_16_hist_bins（全 preset 1）
    bool   use26ConnectedPeaks = true; // PaletteFinder::use_26_connected_peaks（全 preset 1）
    double sizePenaltyWeight = 0;      // Segmenter::size_penalty_weight（全 preset 0）
    double sizePenaltyPower = 1;       // Segmenter::size_penalty_power（全 preset 1）
    int    numIterBtwnRenum = 1;       // Segmenter::num_iter_btwn_renum（logo_aa 5，其餘 1）
    int    measurementTypes[3] = {0,0,0}; // ContourSmoother::measurement_types（logo_aa 1，其餘 0）
    int    priorTypes[3] = {3,3,3};    // ContourSmoother::prior_types（preset 全 3=Angular）
    bool   useOverSegDiagExtr = false; // Segmenter::use_over_seg_diag_extr（logo 1，其餘 0）
    // audit11 preset 消費者接線（presets.md 100 參數，值全 preset 恆定者註明）：
    int    filterType = 1;             // Preprocessor::filter_type（全 1；ensureFiltered 1..3 設旗標）
    double edgeWeightScale = 42;       // EdgeImage::edge_weight_scale（全 42）
    double edgeWeightFloor = 0.0032;   // EdgeImage::edge_weight_floor（全 0.0032）
    double subPixelLambdaF = 0.1;      // SubPixelSegmenter::lambda_f（全 0.1）
    double beachLambdaF = 1e-5;        // SubPixelSegmenter::beach_lambda_f（全 1e-5）
    double colorClusterMargin = 0.1;   // SubPixelSegmenter::color_cluster_margin（全 0.1）
    bool   useConnected24 = false;     // SubPixelSegmenter::use_connected_24_iteration（全 0，階段不跑）
    double superPixelLambdaF = 0.01;   // SuperPixelSegmenter::lambda_f（死路徑，僅欄位）
    bool   superPixelUseConnected24 = false; // SuperPixelSegmenter::use_connected_24_iteration（死路徑）
    double selfWeightEps = 0.1;        // SubPixelSegmentation::self_weight_eps（全 0.1）
    double selfWeightPenaltyLow = 0.01;// SubPixelSegmentation::self_weight_penalty_low（全 0.01）
    double selfWeightPenaltyHigh = 1;  // SubPixelSegmentation::self_weight_penalty_high（全 1）
    double superSelfWeightEps = 0.1;   // SuperPixels::self_weight_eps（死路徑）
    double superSelfWeightPenaltyLow = 0.01;  // SuperPixels::self_weight_penalty_low（死路徑）
    double superSelfWeightPenaltyHigh = 1;    // SuperPixels::self_weight_penalty_high（死路徑）
    double flowAffinityCostScale = 0.0001;    // FlowField::affinity_cost_scale（affinityLoop 無呼叫者）
    int    optimizerTypes[3] = {0,0,0};// ContourSmoother::optimizer_type（全 0）
    double lengthBarrierWeight = 0.1;  // ContourSmoother::length_barrier_weight（原版無消費者）
    double airPressureWeight = 5;      // ContourSmoother::air_pressure_weight（全 5）
    double perturbationRange = 0.01;   // ContourSmoother::perturbation_range（logo_aa 高 0.1，消費者未坐實）
    double antiInvMeasScale = 1.5;     // ContourSmoother::anti_inv_pot_meas_scale（全 1.5）
    double antiInvPriorScale = 1.5;    // ContourSmoother::anti_inv_pot_prior_scale（全 1.5）
    bool   cgUseEpsFromStep = true;    // phase_*.cg_use_eps_from_step（全 1）
    int    cgQuadMaxIter = 1;          // phase_*.cg_quad_line_srch_max_iter（全 1）
    double cgMaxEps = 0.01;            // phase_*.cg_max_eps（全 0.01）
    double cgStepFraction = 0.1;       // phase_*.cg_step_fraction（全 0.1）
    double cgQuadRelTol = 0.001;       // phase_*.cg_quad_line_srch_rel_tol（全 0.001）
    double cgMaxStep = 0.3;            // phase_*.cg_max_step_size（全 0.3）
    int    cgBlindSteps = 50;          // phase_*.cg_num_blind_steps（全 50）
    int    cgSeeingSteps = 2;          // phase_*.cg_num_seeing_steps（全 2）
    double cgBlindBlend = 0.5;         // phase_*.cg_blind_blend_latest（全 0.5）
};
EngineParams presetParams(int type, int detail); // type 0=logo 1=logo_aa 2=photo

enum class ImageType { Logo, LogoAA, Photo };
// audit4 C#136/#137：原版 classifyImageType 輸出 (type,quality)，僅五種組合
// logo 2 / logo_aa 0,1,2 / photo 1（dll.c L11867 絕對證據）。
// quality 即 presetParams 的 detail 檔位（0=低 1=中 2=高）。
struct Classification { ImageType type; int quality; };
// ext 為含點的副檔名字串，逐字元大小寫敏感比對：長度 4 查 .bmp/.png、
// 長度 5 查 .jpeg/.tiff（.jpg/.PNG/完整檔名皆不命中，與原版儲存字串比對相同）。
// ext 僅影響一條 logo_aa 1/2 葉分支，不影響 type。
Classification classifyImageEx(const Image& img, const std::string& ext = "");
ImageType classifyImage(const Image& img); // 相容包裝：ext 空、只回 type

struct Settings {
    int    colors     = 32;   // 顏色數上限
    bool   autoColors = true; // cost_per_color 自動決定
    int    paletteMode = -1;  // diag: -1=auto(決策樹) 0=two 1=fixed 2=flexible(不固定palette,每段獨立估色)
    double fitTol     = 0.95; // 產品參數（audit3 已證為死欄位，stat thresh 由 preset 決定）
    double smooth     = 1.0;  // 已棄用相容欄位（audit5：引擎不再讀取）
    // audit5 advanced 平滑（絕對證據 audit5-part-smooth.md）：
    // settings+52 advanced 閘門、+36 contourSmoothness 1..12（reset 6）、
    // +48 useContourAa（reset 1）；basic 完全忽略三欄。明示偏離：
    // 底 preset 未換 EP_LOGO_MED_AA（明示偏離，見 audit19/20）。
    bool   advanced = false;
    int    contourSmoothness = 6;
    bool   useContourAa = true;
    // audit19 絕對證據（dll.c L89359-89405 populateSettings stage3/4）：
    // det-c=settings+40（reset 1）、curve=settings+44（reset 6）；
    // advanced 時 aa-cont 寫 Shared::is_anti_aliased（+900）、
    // puncture 全 0/enabled 全 1 後 det-c 改 phase1、curve 覆寫
    // BezierFitter stat_thresh_initial/final（+9456/+9464）。
    bool   detectSharpCorners = true;
    int    curveComplexity = 6;
    // audit20 絕對證據（dll.c L89327-89356 populateSettings stage2，
    // advanced segment 階段）：cmplx=settings+20（reset 5，GUI 滑桿
    // 1..12 初始 6 由 GUI 直傳）、min=settings+24（reset 0）、
    // aa-seg=settings+28（reset 0；GUI AA Rejection 值序
    // None=2/Moderate=1/Aggressive=0，audit3-partB 絕對）。
    // advanced 時 lambda_pre=lambda_initial=(float)((12-cmplx+1)
    // *0.0001)（+3412/+3416）、lambda_final=(float)(exp((12-cmplx)
    // *0.5446785951916348)*0.05)（+3420）、min_num_pixels=min
    // （+3424 直接寫，含 0）；aa-seg switch 0→shadow(+908)=1,
    // is_anti_aliased(+900)=1；1→shadow=0,AA=1；2→shadow=0,AA=0；
    // 其他值不寫保留底值。basic 完全忽略三欄。
    int    segComplexity = 5;
    int    segMinPixels = 0;
    int    aaSegMode = 0;
    double cornerDeg  = 100;  // 轉角保留角度
    int    minArea    = 10;  // 產品參數（原版門檻為 ep.minPixels；CLI 已改傳 ep.minPixels）
    bool   preprocess = true;
    bool   clusterColors = true; // audit6 adv_cluster_colors（setAdvClusterColors證據，消費者clusterSegColors推定）
    // audit11 Config+12（populateSettings advanced aa_seg==0 時 1、1/2 時 0；
    // basic ctor=1）：flagShadow/split 閘門，關閉時連帶跳過其前
    // snap/flatten（fixed）與 cluster26/flatten（flexible），Segmenter::execute 證據。
    bool   shadowSplit = true;
    // audit11 Config+264 類別：setBaseDirectoryFrom 依來源副檔名 strcmp
    // （大小寫敏感） .gif=0 .jpg/.jpeg=1 .png=2 其他/無=-1（dll.c L29707
    // + .data 表 0x36c9e0620/0640 絕對證據）。含點副檔名，如 ".png"。
    std::string sourceExt;
    // Transparency 頁證據：0=保持透明 1=壓平為白色 2=壓平為自訂顏色
    int    flattenMode = 0;
    Color  flattenColor{255, 255, 255, 255};
    // Working 取消：GUI 背景執行緒設定此旗標，管線各階段檢查
    std::atomic<bool>* cancelFlag = nullptr;
    // audit3 B036：Pick/Custom 固定調色盤（paletteMode=fixed/two），非空時直接用此色表分割
    std::vector<Color> fixedPalette;
    EngineParams ep;
};

struct Point { double x = 0, y = 0; };
struct Segment { Point c1, c2, p; bool line = false; };
struct SubPath { Point start; std::vector<Segment> segs; };
// audit5 background 逐 shape（絕對證據 audit5-part-background.md）：
// shape=region=segment，一 ColorPath 一 shape；backgroundCandidate 為
// 產品擴充（原版無自動候選，邊框最多 component，門檻自創明示）。
struct ColorPath { Color color; std::vector<SubPath> subs; bool backgroundCandidate = false; bool background = false;
                   int shapeId = -1; int label = -1; int pixelCount = 0; };

struct Result {
    int width = 0, height = 0;
    std::vector<ColorPath> paths;
    std::vector<Color> palette;
    int nodeCount = 0;
    int regionCount = 0;
    // 分割編輯用 label 圖（-1=透明/清除）；palette 索引
    std::vector<int> labels;
    // audit5 逐像素 shape id（-1=透明/圖外），掃描序賦號
    std::vector<int> pixelShapeId;
    bool cancelled = false;
};

// 進度回呼（audit5）：原版 PROGRESS_* 173 筆表格插值＋computeProgress 公式
// （audit5-part-progress.md）；各階段獨立 task（palette4/segment3/smooth5/fit6），
// 百分比為該 task 內分數、跨階段重置；三元組去重、pct 變化才通知、
// finalize/取消報 100。安全偏離：查表邊界檢查、ratio 分母<=0 滿格。
using ProgressFn = std::function<void(int, const char*)>;
// audit5 palette 真找（絕對證據 audit5-part-palette.md）：25 槽、槽號=k、
// 常規真找 2..12、追加至 24；score 標記覆寫僅範圍恰 (2,12) 時
// （選中0/flexible argmin 0.75/其餘1.0），箭頭判定 valid && score<0.5f。
struct PaletteCandidate {
    int k = 0; bool valid = false;
    std::vector<Color> colors;
    float score = 1e10f, rawScore = 1e10f, logCost = 0, penalty = 0;
    std::vector<double> clusterWeights;
};
struct PaletteSearchResult {
    PaletteCandidate slots[25];
    int paletteMode = 1; // 0 two / 1 fixed / 2 flexible
    int numColors = 2;
    int argminK = -1;
    bool recommendedValid = false;
};
// 對應 VmController::findPalettes(settings,minK,maxK)：只真找 invalid 槽，
// cache 可空（命中全 valid 直接回）；入口 clamp 2..24（原版不 clamp，明示偏離）
PaletteSearchResult findPalettes(const Image& img, const Settings& st, int minK, int maxK,
                                 PaletteSearchResult* cache = nullptr,
                                 const ProgressFn& progress = nullptr);
Result vectorize(const Image& img, const Settings& st, const ProgressFn& progress = nullptr);
// 以既有調色盤 + 編輯後 label 圖重建向量（分割編輯 Zap/Fill/Pencil 後使用）
Result vectorizeFromLabels(const Image& img, const std::vector<Color>& palette,
                           const std::vector<int>& labels, const Settings& st,
                           const ProgressFn& progress = nullptr);
// Transparency flatten：依 mode 把 alpha 合成到背景色（0=不變）
Image flattenAlpha(const Image& img, int mode, Color bg);
// audit3 partC：0=全不透明 1=僅全透明像素 2=有半透明(alpha 1-254)【絕對】
int transparencyMode(const Image& img);

// Writer 選項（ExporterSettings 證據，writer-evidence.md）：
//   cakeStackMode 0=逐 region 無複合 1=複合 holes（對齊官方樣本）2=複合+依色分組
//   epsCompatibilityMode 1=完整運算子名 0=縮寫；shapeStrokingMode 0=同色描邊 非0=只填色
//   dxfMode 0=LINE+SPLINE 1=攤平少線(0.002) 2=攤平多線(0.0005)；GUI 持久化預設 audit4 證據 cake=2/dxf=2
struct WriterOptions {
    int cakeStackMode = 2; // audit4: 持久化預設證據=2（樣本呈現1）
    int epsCompatibilityMode = 1;
    int shapeStrokingMode = 1;
    int dxfMode = 2; // audit4: 持久化預設證據=2
};
std::string toSvg(const Result& r, const WriterOptions& opt = WriterOptions{});
std::string toEps(const Result& r, const WriterOptions& opt = WriterOptions{});
std::string toPdf(const Result& r, const WriterOptions& opt = WriterOptions{});
std::string toAi(const Result& r, const WriterOptions& opt = WriterOptions{});
std::string toDxf(const Result& r, const WriterOptions& opt = WriterOptions{});
bool loadImageFile(const std::string& path, Image& out, std::string& err);
bool saveTextFile(const std::string& path, const std::string& text, std::string& err);

} // namespace vec
