// main_win32.cpp — 繁體中文介面，仿原版 Vector Magic 精靈式設計（原創實作）
// 原版證據（exe 內建字串）：模式 Fully Automatic / Basic Wizard / Advanced Wizard；
// 頁面 Load Image → Image Type → Palette Selection → Detail Level →
//      Review Result → Export Result；底部 Back / Next。
// 本介面照此流程：上方深藍標題列＋模式切換，左側步驟面板（問題＋選項），
// 右側預覽（原圖／向量／並排），底部上一步／下一步。
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <windowsx.h>
#include <commctrl.h>
#include <commdlg.h>
#include <cderr.h> // audit12B FNERR_BUFFERTOOSMALL
#include <shellapi.h>
#include <objidl.h>
#include <ole2.h>
#include <shlobj.h>
#include <shobjidl.h> // audit18B IFileOpenDialog選目錄長路徑
#include <gdiplus.h>
#include <algorithm>
#include <atomic>
#include <thread>
#include <cstring>
#include <cmath>
#include <string>
#include <vector>
#include <list>
#include <initializer_list>
#include <new>
#include "engine.h"

using namespace Gdiplus;

namespace {

const wchar_t* kClassName = L"VectorizeAppWindow";
HWND g_hwnd = nullptr;
HFONT g_font = nullptr, g_fontBold = nullptr, g_fontTitle = nullptr, g_fontSmall = nullptr;

// 版面常數
const int kBannerH = 64;    // 上方標題列
const int kPanelW = 357; // sidebar 固定寬證據
const int kFooterH = 82;    // audit7: 導覽58+狀態列24，導覽不再壓狀態列

enum Mode { MODE_AUTO = 0, MODE_BASIC = 1, MODE_ADVANCED = 2 };
int g_mode = MODE_BASIC;
int g_step = 0;             // 0 載入 1 類型 2 調色盤 3 細節 4 檢視匯出
int g_view = 1;             // 0 Bitmap 1 Vector（原版圖層無並排檢視）
int g_recommendedType = 1;  // 分類器推薦類型（Recommended 標示）
int g_recommendedDetail = 1; // audit8: classifyImageEx quality（setRecommendedImageQuality 證據）
int g_recommendedColorMode = -1; // audit8: 決策樹 paletteMode（setRecommendedPaletteMode 證據），-1 未算
int g_recommendedFlattenMode = -1; // audit15B setRecommendedFlattenImageMode/detectFlattenImageMode槽證據;偵測算法未分離,-1未算不標示
int g_batchPage = 0, g_advPage = 0; // audit8: Batch 三頁 / 進階三頁拆分
bool g_exportFromAdv = false; // audit8: Export adv 來源（標題+儲存設定）
Bitmap* g_clipThumb = nullptr; int g_clipState = 0; // audit8 剪貼簿預覽 0無 1縮圖 2過大
HWND g_currentPalLabel = nullptr, g_expSaveSetBtn = nullptr;
HWND g_expFolderBrowse = nullptr, g_expBmpBrowse = nullptr; bool g_palLabelHot = false; // audit9B
std::vector<HWND> g_toggleBtns, g_advGroupTitleCtrls;
std::vector<std::pair<HWND,int>> g_advCtrlGroup;
int g_advGroupTop[20] = {};
const int kSteps = 5;

enum CtrlId {
    IDC_MODE_AUTO = 101, IDC_MODE_BASIC, IDC_MODE_ADV,
    IDC_LOAD_IMPORT = 150, IDC_LOAD_PASTE, IDC_LOAD_BATCH, IDC_RECENT_DIRS, IDC_RECENT_FILES, IDC_START_PAGE,
    IDC_VIEW_ORIG, IDC_VIEW_VEC, IDC_VIEW_BOTH,
    IDC_BACK, IDC_NEXT, IDC_OPEN, IDC_SAVE_SVG, IDC_SAVE_EPS,
    IDC_TYPE_AUTO, IDC_TYPE_LOGO, IDC_TYPE_AA, IDC_TYPE_PHOTO,
    IDC_DETAIL_LOW, IDC_DETAIL_MED, IDC_DETAIL_HIGH,
    IDC_AUTOCOLORS, IDC_PREPROCESS,
    IDC_COLORS, IDC_FITTOL, IDC_SMOOTH, IDC_CORNER, IDC_MINAREA,
    IDC_LBL_COLORS, IDC_LBL_FITTOL, IDC_LBL_SMOOTH, IDC_LBL_CORNER, IDC_LBL_MINAREA,
    IDC_HEADING, IDC_DESC, IDC_STATUS, IDC_FILENAME,
    IDC_ZOOM, IDC_FIT, IDC_RMBG, IDC_LAYER_BMP, IDC_LAYER_FILL,
    IDC_NAV0 = 160, IDC_NAV1, IDC_NAV2, IDC_NAV3, IDC_NAV4, IDC_NAV5, IDC_PATHS,
    IDC_DONE_REVIEW = 170, IDC_COLORS_UNLIMITED, IDC_COLORS_CUSTOM, IDC_EDIT_RESULT, IDC_HANDPICK, IDC_SKIP_REVIEW,
    IDC_HELPBTN = 180, IDC_UPDATE, IDC_MORE_OPTIONS, IDC_RECENT_BASIC, IDC_SAVED_ADV, IDC_LAYER_SEG,
    IDC_ADV_BASE = 300, IDC_BATCH_BASE = 500, IDC_EXPORT_BASE = 600, IDC_HELP_BASE = 700,
    IDC_MENU_ABOUT = 800, IDC_MENU_RESTORE, IDC_MENU_LANG, IDC_RECENT_MENU_BASE = 810,
    IDC_CANCEL_WORK = 820, IDC_EXPORT_PNG = 253,
    IDC_SAVE_PDF = 830, IDC_SAVE_AI, IDC_SAVE_DXF,
};
std::vector<HWND> g_stepCtrls[kSteps];
std::vector<HWND> g_advCtrls;
HWND g_slider[5] = {}, g_valueLabel[5] = {};
HWND g_heading = nullptr, g_desc = nullptr, g_status = nullptr, g_filename = nullptr;
HWND g_backBtn = nullptr, g_nextBtn = nullptr;
HWND g_typeRadio[4] = {}, g_detailRadio[3] = {};
HWND g_autoColors = nullptr, g_preprocess = nullptr;
HWND g_modeBtn[3] = {}, g_viewBtn[3] = {};
HWND g_loadBtn[3] = {}, g_modeChoice[3] = {}, g_recentBtn[2] = {}, g_startBtn = nullptr;
int g_page = 0; // 0=載入 1=精靈模式 2=主流程 3=附加頁
int g_extra = -1; // 0透明 1調色盤 2批次 3分割編輯 4背景 5匯出 6處理中 7顏色模式 8疑難排解(audit7B goToTroubleShootingPage)
std::vector<HWND> g_extraCtrls[9]; // 6=Working 7=Color Mode 8=Troubleshooting
HWND g_zoomSlider = nullptr, g_fitBtn = nullptr, g_rmbgBtn = nullptr;
double g_zoom = 1.0;          // 1=符合視窗
double g_panX = 0, g_panY = 0;
bool g_dragging = false;
POINT g_dragStart{}; double g_panStartX = 0, g_panStartY = 0;
bool g_removeBg = false;
HWND g_layerBmp = nullptr, g_layerFill = nullptr;
HWND g_navBtn[6] = {}, g_pathsBtn = nullptr;
HWND g_helpBtn=nullptr,g_updateBtn=nullptr,g_moreBtn=nullptr,g_recentSetBtn[2]={},g_segBtn=nullptr;
bool g_showBmp = true, g_showFill = true;
bool g_showSeg = false, g_showPaths = false; // Segments/Paths 圖層（證據：floating_layer_button + Paths checkbox）
// 背景手動擦除（證據工具列 Undo/Redo/Revert｜Pan/Erase）
HWND g_bgToolBtn[5] = {}, g_bgStatus = nullptr, g_bgAutoBtn = nullptr;
int g_bgTool = 1; // 0=Pan 1=Erase（預設擦除）
// audit5 ExporterSettings 等價狀態（絕對證據）：bitset 逐 shape、
// undo/redo list 無上限逐筆 toggle；reset 不清 bits、redo:=undo 複本
std::vector<char> g_bgBits;
std::list<int> g_bgUndoList, g_bgRedoList;
void bgClearAll() { g_bgBits.clear(); g_bgUndoList.clear(); g_bgRedoList.clear(); }
// Review Skip 持久化 + 進階群19 Skip 同步
bool g_skipReview = false;
HWND g_skipBtn = nullptr, g_advSkip = nullptr;
// Transparency hover 預覽 + quick-color（證據：hoveredWithButtonId；28x26x8）
int g_transHover = -1; // -1 無，0/1/2 flatten mode
vec::Color g_transHoverColor{255,255,255,255};
bool g_flatEye = false;
Bitmap* g_hoverBitmap = nullptr;
Bitmap* g_compareBitmap = nullptr; bool g_compareHeld = false; // audit10B Compare palette image(help:round to nearest palette color)
HWND g_flatHexLabel = nullptr;
const vec::Color kQuickColors[8] = {{0,0,0,255},{255,0,0,255},{0,255,0,255},{0,0,255,255},
                                    {128,128,128,255},{255,0,255,255},{255,255,0,255},{0,255,255,255}};
const int kQuickX = 222, kQuickY = 490; // gui-fix:群內右側4x2,28x26間距3/1(證據grid hSpacing3/vSpacing1)
// 批次取消/摘要
std::atomic<bool> g_batchCancel{false};
bool g_batchRunning = false;
HWND g_batchSummary = nullptr, g_batchStartBtn = nullptr, g_batchCancelBtn = nullptr, g_batchRemoveBtn = nullptr;
// Recent Basic Settings（證據 quickLinkClicked→vectorizeImageWithMruSettings）
struct BasicSetting { int type, detail, colorMode, flattenMode, colors; bool autoColors; };
std::vector<BasicSetting> g_recentBasic;
std::vector<HWND> g_advGroupCtrls, g_helpCtrls;
int g_scrollY = 0;
bool g_helpVisible = false;
std::vector<std::wstring> g_recentFiles, g_recentDirs;
std::vector<std::wstring> g_mrsDirs; // audit13B mrs_directories:DirBrowseAndOpenWidget/updateMrsMenu獨立清單(與載入mru_directories分開,原版兩鍵兩欄位證據)
// 進階群控件句柄（接引擎）
HWND g_advColorMode[2]={}, g_advCompare=nullptr, g_advRevert=nullptr;
HWND g_advColors=nullptr, g_advSens[3]={}, g_advAAEng1=nullptr, g_advAutoPal=nullptr;
HWND g_advComplexity=nullptr, g_advMinPix=nullptr, g_advAARej[3]={}, g_advCluster=nullptr, g_advAutoSeg=nullptr;
HWND g_advSmooth=nullptr, g_advSharp=nullptr, g_advAAEng=nullptr, g_advNodes=nullptr, g_advAutoVec=nullptr;
HWND g_advImprove=nullptr, g_advSaveSet=nullptr, g_advBgBtn=nullptr;
HWND g_batchList=nullptr, g_batchCombo[7]={}, g_batchFolder=nullptr, g_batchLog=nullptr, g_batchBrowse=nullptr;
HWND g_expFolder=nullptr, g_expName=nullptr, g_expFormat=nullptr, g_expQuick=nullptr, g_expQuickBrowse=nullptr, g_expSaved=nullptr, g_expDrag=nullptr, g_expMini=nullptr;
HWND g_expShapeMode=nullptr, g_expStrokeMode=nullptr, g_expDxfMode=nullptr, g_expEpsMode=nullptr; // Export Options 下拉（原版字串/鍵證據）
HWND g_batchSavedBtn=nullptr, g_advPalBtn[2]={}, g_batchRecentBtn=nullptr; // audit12A Batch Recent Folders toggle標題 // audit7B 批次Saved入口/進階群1-2調色盤入口
int g_savedView = 1;
bool g_skipReplaceConfirm = false; // audit7B Paste HDROP避免雙重確認
int g_keyLayerHeld = 0, g_keyLayerBaseView = 1; bool g_keyLayerBaseSeg = false; // audit7B B/V按住暫時、放開彈回(help證據)

vec::EngineParams g_ep;
int g_currentType = 0;
vec::Image g_image;
bool g_hasImage = false;
std::wstring g_imagePath; std::wstring g_imageName; std::wstring g_batchAdvName; // audit16B 標題還原用顯示名 // audit7B 批次套用Saved Adv
Bitmap* g_bitmap = nullptr;
vec::Result g_result;
bool g_hasResult = false;
// Transparency / Color Mode
int g_flattenMode = 0;
vec::Color g_flattenColor{0,0,0,255}; // gui-fix:預設自訂色黑(截圖對照;原版QSettings預設查不到,推定)
bool g_imageHasAlphaCache = false; // gui-fix:載入時快取alpha,縮圖平均/剪貼簿DIB不得抹除Transparency條件
HWND g_transBtn[3] = {}, g_colorModeBtn[3] = {}, g_flatEyeBtn = nullptr; // audit8B Reset同步滴管勾選
int g_colorMode = 2; // 0兩色 1自訂 2無限
int g_paletteFrom = 7; // audit6: 調色盤來源 extra7顏色模式/4檢視，Back/Next 回正確頁
int g_subReturnPage = 2, g_subReturnStep = 4; // audit7: 編輯/背景子頁 Back/Next 回來源
int g_afterWorkPage = -1, g_afterWorkExtra = -1, g_afterWorkStep = 0; // audit7: Working 完成後去向（載入→精靈模式）
int g_troubleFromPage = 2, g_troubleFromStep = 4; // audit7B 疑難排解來源(進階/檢視)
int g_exportReturnExtra = -1; int g_subReturnExtra = -1;
bool g_expSavedVisible = false; // audit8B 已儲存提示僅QuickSave後5秒顯示,非進Export常駐
bool g_reviewFromTrouble = false; // audit8B 疑難排解→調整細節後Back回疑難排解
bool g_forceScrollReset = false; // audit8B Working覆蓋保留捲動,新目的地才歸頂 // audit7B 子頁回疑難排解 // audit7B Export Back:-1=Review 8=疑難排解
// 調色盤色票（證據：Custom 24x24 pitch26 8x3；List 18x18 pitch20 高311）
std::vector<vec::Color> g_customPalette, g_origPalette; // audit7B Revert僅還原調色盤編輯(revertPaletteEdits)
std::vector<std::vector<vec::Color>> g_palList;
vec::PaletteSearchResult g_palSearch; // audit5 真找 25 槽
std::vector<float> g_palListScore;    // 與 g_palList 平行，<0.5 雙箭頭
int g_palSel = -1, g_palHover = -1, g_palListSel = -1, g_palListHover = -1;
int g_palListScroll = 0, g_eyeAvgCount = 0;
bool g_palCustomized = false;
HWND g_palHint = nullptr, g_palAdd = nullptr, g_palDel = nullptr, g_palPick = nullptr, g_palAddMore = nullptr;
const int kPalGridX = 57, kPalGridY = 88; // gui-fix:上移64 // ColorPickerView 41寬 + spacing3 + view內1   // Custom 色票格原點（panel 內座標）
const int kPalListX = 24, kPalListY = 232, kPalListH = 311; // gui-fix
// Working 非同步
std::atomic<bool> g_cancelFlag{false};
bool g_busy = false, g_pendingRun = false, g_pendingLabels = false, g_userCancel = false;
bool g_advDirty = false, g_closePending = false; // audit9B 進階未套用Revert/Update證據;處理中關窗延後
void captureAdvSnap(); void restoreAdvSnap();
int g_prevPage = 2, g_prevExtra = -1, g_prevStep = 0;
HWND g_workBar1=nullptr, g_workBar2=nullptr, g_workStage=nullptr, g_workLabel2=nullptr, g_workCancel=nullptr; // audit7B bar1=task bar2=batch(配對推定)
int g_workPct[2] = {0, 0}; // audit8: QProgressBar stylesheet 自繪（SS_OWNERDRAW）
void setWorkBar(int idx, int pct) {
    g_workPct[idx] = std::max(0, std::min(100, pct));
    HWND c = idx == 0 ? g_workBar1 : g_workBar2;
    if (c) InvalidateRect(c, nullptr, FALSE);
}
const UINT WM_APP_PROGRESS = WM_APP + 1;
const UINT WM_APP_DONE = WM_APP + 2;
// 分割編輯
enum SegTool { TOOL_PAN, TOOL_ZAP, TOOL_FILL, TOOL_PENCIL, TOOL_COLOR };
SegTool g_segTool = TOOL_FILL, g_segPrevTool = TOOL_FILL; // audit10B Color取色後回上一工具(help證據)
int g_paintLabel = 0;
std::vector<int> g_editLabels, g_origLabels;
std::vector<std::vector<int>> g_undoStack, g_redoStack;
HWND g_segToolBtn[8] = {}, g_segStatus = nullptr;
Bitmap* g_labelBitmap = nullptr;
bool g_painting = false;
std::vector<int> g_paintBefore; bool g_paintUndoPushed = false; // audit16B 鉛筆首次實際改色才入undo
int g_paintLastX = -1, g_paintLastY = -1; // audit17B 鉛筆拖曳插值起點
HWND g_expBmpW=nullptr, g_expBmpH=nullptr, g_expBmpOrig=nullptr, g_expBmpScale=nullptr; // audit7B Scale欄(scale鍵/setBitmapExportScale)
HWND g_bmpExpTitle=nullptr; std::vector<HWND> g_bmpExpCtrls; // audit11B Bitmap Export disclosure(help:disclosure groupbox;custom_groupbox expanded)
bool g_bmpExpOpen[2]={true,true}; // audit11B classic/adv分開:bitmap_size_widget/adv_bitmap_size_widget鍵,缺鍵預設展開(推定,保留舊行為)
HWND g_expFmtBtn[5]={};
HWND g_reviewDetailBtn[3]={}, g_reviewUnlimitedBtn=nullptr; // audit7 Review 狀態同步
HWND g_troubleTitle[4]={}, g_troubleDetail[3]={}, g_troubleUnlimited=nullptr, g_troubleBtns[9]={}; // audit14A Trouble四項目
std::vector<int> g_helpStack; int g_helpPos=-1; HWND g_helpText=nullptr;
bool g_bmpSync=false;
bool g_suppressLayerCmd=false; int g_savedShowSeg=0;
void refreshLayout();
void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brush* brush, Pen* pen); // audit8
void fillRoundRect4(Graphics& g, const RectF& fr, float tl, float tr, float br, float bl, Brush* brush, Pen* pen); // audit11A toggle四角
std::wstring basicSettingLabel(const BasicSetting& b);
// audit11A ToggleGroupBox展開清單(MRU helper QFrame+VBox spacing0/margins0證據):
// 0最近資料夾 1最近圖片 2最近基本設定;列=CustomElidedLabel/SettingsLineItemWidget
// even rgb226/odd rgb214/padding-left4(stylesheet絕對證據),列高24為字體推算(標明)
bool g_mruOpen[4] = {}; // audit12A +3=Batch Recent Folders(batch_most_recent_dirs_widget證據)
HWND g_mruRows[4][11] = {}; // 每清單10列+清除列(空清單僅1列)
const int kMruRowH = 24;
// audit13A Recent Images列:icon LabelLink固定34x34(setFixedSize 0x22,0x22證據)+
// 外層HBox margins0/spacing5,列高須容34圖示框;其餘清單單行24(字體推算)
int mruRowH(int list) { return list == 1 ? 36 : kMruRowH; }
int mruCount(int list) { return list == 0 || list == 3 ? (int)g_recentDirs.size()
    : list == 1 ? (int)g_recentFiles.size() : (int)g_recentBasic.size(); }
int mruShown(int list) { int n = mruCount(list); return n == 0 ? 1 : std::min(n, 10) + 1; }
int mruListH(int list) { return g_mruOpen[list] ? mruShown(list) * mruRowH(list) + 2 : 0; }
void updateLabelBitmap();
bool imageHasAlpha();

std::wstring toWide(const std::string& s) {
    if (s.empty()) return {};
    int n = MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, nullptr, 0);
    std::wstring w(n, 0);
    MultiByteToWideChar(CP_UTF8, 0, s.c_str(), -1, w.data(), n);
    if (!w.empty() && w.back() == 0) w.pop_back();
    return w;
}
std::string toUtf8(const std::wstring& w) {
    if (w.empty()) return {};
    int n = WideCharToMultiByte(CP_UTF8, 0, w.c_str(), -1, nullptr, 0, nullptr, nullptr);
    std::string s(n, 0);
    WideCharToMultiByte(CP_UTF8, 0, w.c_str(), -1, s.data(), n, nullptr, nullptr);
    if (!s.empty() && s.back() == 0) s.pop_back();
    return s;
}

int selectedType() { // 0 商標 1 抗鋸齒 2 相片（原版僅三選，無自動判斷選項）
    for (int i = 0; i < 3; ++i)
        if (g_typeRadio[i] && SendMessageW(g_typeRadio[i], BM_GETCHECK, 0, 0) == BST_CHECKED) return i;
    return g_recommendedType;
}
int selectedDetail() {
    for (int i = 0; i < 3; ++i)
        if (SendMessageW(g_detailRadio[i], BM_GETCHECK, 0, 0) == BST_CHECKED) return i;
    return 1;
}

vec::Settings readSettings() {
    vec::Settings st;
    st.colors    = (int)SendMessageW(g_slider[0], TBM_GETPOS, 0, 0);
    st.fitTol    = SendMessageW(g_slider[1], TBM_GETPOS, 0, 0) / 10.0;
    // audit5: basic 不讀平滑滑桿（原版 basic 忽略 smooth）
    st.cornerDeg = (double)SendMessageW(g_slider[3], TBM_GETPOS, 0, 0);
    st.minArea   = (int)SendMessageW(g_slider[4], TBM_GETPOS, 0, 0);
    st.preprocess = SendMessageW(g_preprocess, BM_GETCHECK, 0, 0) == BST_CHECKED;
    st.autoColors = SendMessageW(g_autoColors, BM_GETCHECK, 0, 0) == BST_CHECKED;
    st.paletteMode = g_colorMode; // diag: 0兩色 1自訂 2無限=flexible
    st.ep = g_ep;
    { // audit11 Config+264 副檔名類別（setImageFilename 對應）
        size_t dp = g_imagePath.find_last_of(L'.');
        size_t sp = g_imagePath.find_last_of(L"\\/");
        if (dp != std::wstring::npos && (sp == std::wstring::npos || dp > sp))
            st.sourceExt = toUtf8(g_imagePath.substr(dp));
    }
    st.flattenMode = g_flattenMode;
    st.flattenColor = g_flattenColor;
    if (!st.autoColors && g_palCustomized && !g_customPalette.empty())
        st.fixedPalette = g_customPalette;
    if (g_mode == MODE_ADVANCED && g_advColors) {
        st.colors = (int)SendMessageW(g_advColors, TBM_GETPOS, 0, 0);
        // 顏色模式：挑選=固定色數、彈性=自動（adv_color_mode）
        st.autoColors = SendMessageW(g_advColorMode[1], BM_GETCHECK, 0, 0) == BST_CHECKED;
        st.paletteMode = st.autoColors ? 2 : 1; // diag: Flexible/Pick
        // audit5 敏感度=use16/use26 旗標組合（絕對證據）：Low(0,1)/Med(1,1)/High(1,0)
        if (SendMessageW(g_advSens[0], BM_GETCHECK, 0, 0) == BST_CHECKED) {
            st.ep.use16HistBins = false; st.ep.use26ConnectedPeaks = true;
        } else if (SendMessageW(g_advSens[2], BM_GETCHECK, 0, 0) == BST_CHECKED) {
            st.ep.use16HistBins = true; st.ep.use26ConnectedPeaks = false;
        } else { st.ep.use16HistBins = true; st.ep.use26ConnectedPeaks = true; }
        // audit20 絕對證據（dll.c L89327-89337 populateSettings
        // stage2）：cmplx/min 直傳引擎，lambda/min_num_pixels 由
        // 引擎公式覆寫（含 min=0 直接寫）；舊 pow2 映射與
        // mp>0 閘門移除。
        st.segComplexity = (int)SendMessageW(g_advComplexity, TBM_GETPOS, 0, 0); // 1-12,6=初始
        st.segMinPixels = (int)SendMessageW(g_advMinPix, TBM_GETPOS, 0, 0); // 0-100,0=初始
        st.minArea = st.segMinPixels;
        if (!st.autoColors && g_palCustomized && !g_customPalette.empty())
            st.fixedPalette = g_customPalette; // audit3 B036: Pick/Custom進引擎
        // audit20 絕對證據：AA Rejection 值序 None=2/Moderate=1/
        // Aggressive=0（audit3-partB）即 settings+28 aa-seg，
        // populate switch 寫 shadow/AA 兩旗標（dll.c L89341-89355）；
        // 舊 noiseOrder 映射（死欄位、原版無消費者）移除。
        int rej = SendMessageW(g_advAARej[2], BM_GETCHECK, 0, 0) == BST_CHECKED ? 2
                : SendMessageW(g_advAARej[1], BM_GETCHECK, 0, 0) == BST_CHECKED ? 1 : 0;
        st.aaSegMode = 2 - rej;
        st.clusterColors = SendMessageW(g_advCluster, BM_GETCHECK, 0, 0) == BST_CHECKED; // audit6 adv_cluster_colors
        // audit5: Less 左 More 右、pos 1-12 直傳幾何插值（絕對證據）
        st.advanced = true;
        st.contourSmoothness = (int)SendMessageW(g_advSmooth, TBM_GETPOS, 0, 0);
        st.cornerDeg = SendMessageW(g_advSharp, BM_GETCHECK, 0, 0) == BST_CHECKED ? 100 : 170;
        st.detectSharpCorners = SendMessageW(g_advSharp, BM_GETCHECK, 0, 0) == BST_CHECKED; // audit19 det-c
        // audit5: 群15=aa-cont 獨立欄；群5=aa-pal 寫 ep.antiAliased
        st.useContourAa = SendMessageW(g_advAAEng, BM_GETCHECK, 0, 0) == BST_CHECKED;
        if (g_advAAEng1) st.ep.antiAliased = SendMessageW(g_advAAEng1, BM_GETCHECK, 0, 0) == BST_CHECKED;
        // audit19 絕對證據：nodes 滑桿值即 curve（settings+44），
        // stat thresh 由 populate 公式覆寫（dll.c L89402-89404）；
        // 舊 pow2 映射方向相反（值↑門檻↑=節點↓，原版值↑門檻↓），移除。
        st.curveComplexity = (int)SendMessageW(g_advNodes, TBM_GETPOS, 0, 0);
    }
    return st;
}

void updateValueLabels() {
    wchar_t buf[64];
    wsprintfW(buf, L"%d 色", (int)SendMessageW(g_slider[0], TBM_GETPOS, 0, 0));
    SetWindowTextW(g_valueLabel[0], buf);
    swprintf(buf, 64, L"%.1f px", SendMessageW(g_slider[1], TBM_GETPOS, 0, 0) / 10.0);
    SetWindowTextW(g_valueLabel[1], buf);
    swprintf(buf, 64, L"%.1f", SendMessageW(g_slider[2], TBM_GETPOS, 0, 0) / 10.0);
    SetWindowTextW(g_valueLabel[2], buf);
    wsprintfW(buf, L"%d 度", (int)SendMessageW(g_slider[3], TBM_GETPOS, 0, 0));
    SetWindowTextW(g_valueLabel[3], buf);
    wsprintfW(buf, L"%d px", (int)SendMessageW(g_slider[4], TBM_GETPOS, 0, 0));
    SetWindowTextW(g_valueLabel[4], buf);
}

bool imageHasAlpha() {
    // gui-fix:alpha圖必進Transparency(流程證據audit20B);快取或即時掃描任一成立
    return g_imageHasAlphaCache || vec::transparencyMode(g_image) != 0; // audit3: alpha<255即有透明
}
void updateFlatHexLabel() { // gui-fix:證據字串 "hex: #"+"r: %1, g: %2, b: %3"
    if (!g_flatHexLabel) return;
    wchar_t buf[96];
    wsprintfW(buf, L"hex: #%02x%02x%02x,   r: %3d, g: %3d, b: %3d",
              g_flattenColor.r, g_flattenColor.g, g_flattenColor.b,
              g_flattenColor.r, g_flattenColor.g, g_flattenColor.b);
    SetWindowTextW(g_flatHexLabel, buf);
}
void updateLabelBitmap() {
    delete g_labelBitmap; g_labelBitmap = nullptr;
    if (!g_hasImage || g_editLabels.size() != (size_t)g_image.width * g_image.height) return;
    int W = g_image.width, H = g_image.height;
    g_labelBitmap = new Bitmap(W, H, PixelFormat32bppARGB);
    BitmapData bd{}; Rect rc(0, 0, W, H);
    if (g_labelBitmap->LockBits(&rc, ImageLockModeWrite, PixelFormat32bppARGB, &bd) != Ok) return;
    for (int y = 0; y < H; ++y) {
        uint8_t* row = (uint8_t*)bd.Scan0 + (size_t)y * bd.Stride;
        for (int x = 0; x < W; ++x) {
            int l = g_editLabels[(size_t)y * W + x];
            vec::Color c{0,0,0,0};
            if (l >= 0 && l < (int)g_result.palette.size()) c = g_result.palette[l];
            row[x*4] = c.b; row[x*4+1] = c.g; row[x*4+2] = c.r; row[x*4+3] = c.a;
        }
    }
    g_labelBitmap->UnlockBits(&bd);
}
struct WorkJob {
    vec::Image image;
    vec::Settings settings;
    bool fromLabels = false;
    std::vector<vec::Color> palette;
    std::vector<int> labels;
    bool removeBg = false;
    int type = 0, detail = 1;
};
struct WorkDone { vec::Result result; bool removeBg; int type, detail; bool fromLabels; };
void startWork(WorkJob job) {
    if (g_busy) { g_pendingRun = true; g_pendingLabels = job.fromLabels; return; }
    g_busy = true; g_userCancel = false;
    g_cancelFlag.store(false);
    job.settings.cancelFlag = &g_cancelFlag;
    if (!(g_page == 3 && g_extra == 6)) {
        g_prevPage = g_page; g_prevExtra = g_extra; g_prevStep = g_step;
    }
    g_page = 3; g_extra = 6;
    if (g_workBar1) setWorkBar(0, 0);
    if (g_workBar2) setWorkBar(1, 0);
    if (g_workStage) SetWindowTextW(g_workStage, L"階段：準備中");
    if (g_workCancel) { EnableWindow(g_workCancel, TRUE); SetWindowTextW(g_workCancel, L"✕ 取消(&C)"); }
    refreshLayout();
    HWND hwnd = g_hwnd;
    std::thread([job = std::move(job), hwnd]() mutable {
        auto progress = [hwnd](int pct, const char* phase) {
            // phase 字串為靜態字面量，指標可安全傳遞
            PostMessageW(hwnd, WM_APP_PROGRESS, (WPARAM)pct, (LPARAM)phase);
        };
        vec::Result r;
        try {
            r = job.fromLabels
                ? vec::vectorizeFromLabels(job.image, job.palette, job.labels, job.settings, progress)
                : vec::vectorize(job.image, job.settings, progress);
        } catch (const std::bad_alloc&) {
            r.cancelled = true; // 證據：Out Of Memory 專屬錯誤；以取消路徑保留舊結果
            PostMessageW(hwnd, WM_APP_PROGRESS, 0, (LPARAM)"oom");
        } catch (...) { // audit5防護:背景執行緒例外不terminate,保留舊結果
            r.cancelled = true;
            PostMessageW(hwnd, WM_APP_PROGRESS, 0, (LPARAM)"oom");
        }
        auto* done = new WorkDone{std::move(r), job.removeBg, job.type, job.detail, job.fromLabels};
        PostMessageW(hwnd, WM_APP_DONE, 0, (LPARAM)done);
    }).detach();
}
void runVectorize() {
    if (!g_hasImage) return;
    WorkJob job;
    job.image = g_image;
    job.settings = readSettings();
    job.removeBg = g_removeBg;
    job.type = g_currentType;
    job.detail = selectedDetail();
    startWork(std::move(job));
}
void runLabelRebuild() {
    if (!g_hasImage || !g_hasResult) return;
    WorkJob job;
    job.image = g_image;
    job.settings = readSettings();
    job.fromLabels = true;
    job.palette = g_result.palette;
    job.labels = g_editLabels;
    job.removeBg = g_removeBg;
    job.type = g_currentType;
    job.detail = selectedDetail();
    startWork(std::move(job));
}

// ===== 調色盤色票互動（證據 writer-part-palette-gui.md，簡化版標明）=====
void syncPaletteFromResult() {
    if (!g_hasResult) return;
    g_customPalette.assign(g_result.palette.begin(),
        g_result.palette.begin() + std::min<size_t>(24, g_result.palette.size()));
    g_palSel = -1; g_palHover = -1; g_palListSel = -1; g_palListScroll = 0;
    g_palCustomized = false;
    g_origPalette = g_customPalette; // audit7B Revert快照
    // audit5 建議清單真找：findPalettes(2,12) 逐 k 獨立 k-means（絕對證據）
    g_palList.clear(); g_palListScore.clear();
    g_palSearch = vec::PaletteSearchResult{};
    if (g_hasImage) {
        vec::Settings st = readSettings();
        g_palSearch = vec::findPalettes(g_image, st, 2, 12, &g_palSearch);
        // audit8 setRecommendedPaletteMode：決策樹 paletteMode 0兩色/1自訂/2無限
        if (g_palSearch.recommendedValid) g_recommendedColorMode = g_palSearch.paletteMode;
        for (int k = 2; k <= 12; ++k) if (g_palSearch.slots[k].valid) {
            g_palList.push_back(g_palSearch.slots[k].colors);
            g_palListScore.push_back(g_palSearch.slots[k].score);
            if (g_palSearch.slots[k].score < 0.5f) g_palListSel = (int)g_palList.size() - 1;
        }
    }
    if (g_palList.empty() && !g_result.palette.empty()) {
        g_palList.push_back(g_result.palette); g_palListScore.push_back(1.0f);
    }
}
void updatePaletteButtons() {
    if (g_palAdd) EnableWindow(g_palAdd, g_customPalette.size() < 24);
    if (g_palAddMore) { // audit7: 上限24組保持停用（updateButtonEnabled 證據）
        int numPal = 12;
        for (int k = 24; k >= 2; --k) if (g_palSearch.slots[k].valid) { numPal = k; break; }
        EnableWindow(g_palAddMore, numPal < 24 && g_hasImage);
    }
    { // audit7: Flexible 時 Palette Selection/Generation 停用；Revert 僅手動編輯後啟用
        bool flex = g_advColorMode[1] &&
            SendMessageW(g_advColorMode[1], BM_GETCHECK, 0, 0) == BST_CHECKED;
        if (g_advCompare) EnableWindow(g_advCompare, !flex);
        if (g_advRevert) EnableWindow(g_advRevert, !flex && g_palCustomized);
        if (g_advColors) EnableWindow(g_advColors, !flex);
        for (int i = 0; i < 3; ++i) if (g_advSens[i]) EnableWindow(g_advSens[i], !flex);
        if (g_advAAEng1) EnableWindow(g_advAAEng1, !flex);
        if (g_advAutoPal) EnableWindow(g_advAutoPal, !flex);
    }
    if (g_palDel) EnableWindow(g_palDel, g_palSel >= 0 && g_customPalette.size() > 2);
    if (g_palPick) EnableWindow(g_palPick, g_palSel >= 0);
    if (g_segToolBtn[0]) EnableWindow(g_segToolBtn[0], !g_undoStack.empty());
    if (g_segToolBtn[1]) EnableWindow(g_segToolBtn[1], !g_redoStack.empty());
    if (g_bgToolBtn[0]) EnableWindow(g_bgToolBtn[0], !g_bgUndoList.empty());
    if (g_bgToolBtn[1]) EnableWindow(g_bgToolBtn[1], !g_bgRedoList.empty());
    // audit7B Undo/Redo/Revert enable同步(undoStackChanged/isUndoAvailable證據;Revert條件推定)
    if (g_segToolBtn[2]) EnableWindow(g_segToolBtn[2], !g_origLabels.empty() && g_editLabels != g_origLabels);
    if (g_bgToolBtn[2]) { bool any=false; for(char b:g_bgBits) if(b) any=true;
        EnableWindow(g_bgToolBtn[2], any || !g_bgUndoList.empty()); }
    if (g_palHint) SetWindowTextW(g_palHint, g_palSel >= 0
        ? L"在圖片上移動即可取色（Ctrl 混合）。"
        : L"選擇上方顏色來變更它。");
}
void setCustomColor(int idx, vec::Color c) {
    if (idx < 0 || idx >= (int)g_customPalette.size()) return;
    vec::Color old = g_customPalette[idx];
    g_customPalette[idx] = c;
    if (idx < (int)g_result.palette.size()) g_result.palette[idx] = c;
    for (auto& cp : g_result.paths) if (cp.color == old) cp.color = c;
    g_palCustomized = true;
    updatePaletteButtons(); // audit7B Revert enable即時同步
    updateLabelBitmap();
    InvalidateRect(g_hwnd, nullptr, FALSE);
}
void selectPaletteColor(int idx) {
    // 單擊選取、再點同格或空格取消（證據）
    g_palSel = (idx == g_palSel || idx < 0 || idx >= (int)g_customPalette.size()) ? -1 : idx;
    g_eyeAvgCount = 0;
    updatePaletteButtons();
    if (g_segToolBtn[0]) EnableWindow(g_segToolBtn[0], !g_undoStack.empty());
    if (g_segToolBtn[1]) EnableWindow(g_segToolBtn[1], !g_redoStack.empty());
    if (g_bgToolBtn[0]) EnableWindow(g_bgToolBtn[0], !g_bgUndoList.empty());
    if (g_bgToolBtn[1]) EnableWindow(g_bgToolBtn[1], !g_bgRedoList.empty());
    { static int prevExtra = -1, prevPage = -1;
      if (prevPage == 3 && prevExtra == 1 && !(g_page == 3 && g_extra == 1)) g_palSel = -1;
      prevExtra = g_extra; prevPage = g_page; }
    InvalidateRect(g_hwnd, nullptr, FALSE);
}
int nearestColorIdx(const std::vector<vec::Color>& pal, vec::Color c) {
    int best = 0; long bestD = LONG_MAX;
    for (int i = 0; i < (int)pal.size(); ++i) {
        long dr = (long)pal[i].r - c.r, dg = (long)pal[i].g - c.g,
             db = (long)pal[i].b - c.b, da = (long)pal[i].a - c.a;
        long d = dr*dr + dg*dg + db*db + da*da;
        if (d < bestD) { bestD = d; best = i; }
    }
    return best;
}
bool applyPaletteListEntry(int idx) { // audit10B 回傳是否套用,雙擊拒絕覆寫時不前進
    if (idx < 0 || idx >= (int)g_palList.size() || !g_hasResult) return false;
    if (g_palCustomized && idx != g_palListSel) {
        if (MessageBoxW(g_hwnd, L"你已修改調色盤，確定要覆寫嗎？",
                        L"覆寫調色盤編輯？", MB_YESNO | MB_ICONQUESTION) != IDYES) return false;
    }
    std::vector<vec::Color> newPal = g_palList[idx];
    if (newPal.empty()) return false;
    if (idx == g_palListSel && !g_palCustomized && g_customPalette == newPal)
        return true; // audit8B 已套用列單擊不重算Working,雙擊前進才不被吞
    std::vector<int> mapIdx(g_result.palette.size(), 0);
    for (size_t i = 0; i < g_result.palette.size(); ++i)
        mapIdx[i] = nearestColorIdx(newPal, g_result.palette[i]);
    for (int& l : g_editLabels) if (l >= 0 && l < (int)mapIdx.size()) l = mapIdx[l];
    g_customPalette = newPal;
    g_result.palette = newPal;
    g_origPalette = newPal; // audit16B 套用建議調色盤即新Revert基準(原殘留套用前快照,
    // 之後手動編輯再Revert會還原成與label索引不符的舊調色盤)
    g_palListSel = idx; g_palSel = -1; g_palCustomized = false;
    updatePaletteButtons();
    runLabelRebuild();
    return true;
}
void paletteAddColor() {
    if (g_customPalette.size() >= 24) return;
    g_customPalette.push_back({255, 255, 255, 255}); // 新增白色（證據）
    if (g_result.palette.size() < g_customPalette.size())
        g_result.palette.push_back({255, 255, 255, 255});
    g_palCustomized = true;
    updatePaletteButtons();
    InvalidateRect(g_hwnd, nullptr, FALSE);
}
void paletteDeleteColor() {
    int idx = g_palSel;
    if (idx < 0 || g_customPalette.size() <= 2) return;
    std::vector<vec::Color> rest = g_customPalette;
    rest.erase(rest.begin() + idx);
    int repl = nearestColorIdx(rest, g_customPalette[idx]);
    for (int& l : g_editLabels) {
        if (l == idx) l = repl < idx ? repl : repl + 1;
        if (l > idx) --l;
    }
    // 上面 repl 換算後再遞減會錯位，改直接以新索引重算：
    // （已在迴圈中處理：l==idx 先換成舊座標 repl'，l>idx 遞減；repl'>idx 時遞減回 repl）
    g_customPalette = rest;
    g_result.palette = rest;
    g_palSel = -1; g_palCustomized = true;
    updatePaletteButtons();
    runLabelRebuild();
}
// audit18B Qt modal對話框關閉後焦點回原控件(原Win32通用對話框後焦點落主窗,鍵盤流程中斷)
struct FocusGuard { HWND f; FocusGuard():f(GetFocus()){}
    ~FocusGuard(){ if(f && IsWindow(f) && IsWindowVisible(f) && IsWindowEnabled(f)) SetFocus(f); } };
void palettePickColor() {
    if (g_palSel < 0 || g_palSel >= (int)g_customPalette.size()) return;
    static COLORREF custom[16] = {};
    vec::Color cur = g_customPalette[g_palSel];
    CHOOSECOLORW cc{}; cc.lStructSize = sizeof(cc); cc.hwndOwner = g_hwnd;
    cc.rgbResult = RGB(cur.r, cur.g, cur.b);
    cc.lpCustColors = custom; cc.Flags = CC_FULLOPEN | CC_RGBINIT;
    FocusGuard fg; // audit18B
    if (ChooseColorW(&cc))
        setCustomColor(g_palSel, {(uint8_t)GetRValue(cc.rgbResult),
                                  (uint8_t)GetGValue(cc.rgbResult),
                                  (uint8_t)GetBValue(cc.rgbResult), cur.a});
}
void paletteAddAdditional() {
    // audit5 真追加：findPalettes(numPal,numPal+1) 只新算一槽，上限 k=24
    int numPal = 12;
    for (int k = 24; k >= 2; --k) if (g_palSearch.slots[k].valid) { numPal = k; break; }
    if (numPal >= 24 || !g_hasImage) return;
    if (g_palAddMore) EnableWindow(g_palAddMore, FALSE); // audit7: 按下停用、算完恢復
    vec::Settings st = readSettings();
    g_palSearch = vec::findPalettes(g_image, st, numPal, numPal + 1, &g_palSearch);
    auto& slot = g_palSearch.slots[numPal + 1];
    if (slot.valid) {
        g_palList.push_back(slot.colors);
        g_palListScore.push_back(slot.score);
    }
    g_palListScroll = 100000; // 新增後捲到底（證據），paint 時夾制
    updatePaletteButtons();
    InvalidateRect(g_hwnd, nullptr, FALSE);
}
int palListRowTop(int row) { // 前12列高28、第13列起高48（證據）
    return row < 12 ? row * 28 : 336 + (row - 12) * 48;
}
int palListRowAt(int yOff) {
    if (yOff < 0) return -1;
    return yOff < 336 ? yOff / 28 : 12 + (yOff - 336) / 48;
}

// 登錄小工具（HKCU\Software\VectorizeApp）
void regPutDword(const wchar_t* name, DWORD v) {
    HKEY key;
    if (RegCreateKeyExW(HKEY_CURRENT_USER, L"Software\\VectorizeApp", 0, nullptr, 0,
                        KEY_WRITE, nullptr, &key, nullptr) != ERROR_SUCCESS) return;
    RegSetValueExW(key, name, 0, REG_DWORD, (const BYTE*)&v, 4);
    RegCloseKey(key);
}
DWORD regGetDword(const wchar_t* name, DWORD def) {
    HKEY key; DWORD v = def, sz = 4, type = 0;
    if (RegOpenKeyExW(HKEY_CURRENT_USER, L"Software\\VectorizeApp", 0, KEY_READ, &key) != ERROR_SUCCESS)
        return def;
    if (RegQueryValueExW(key, name, nullptr, &type, (BYTE*)&v, &sz) != ERROR_SUCCESS ||
        type != REG_DWORD || sz != 4) v = def;
    RegCloseKey(key);
    return v;
}
void regPutString(const wchar_t* name, const std::wstring& v) {
    HKEY key;
    if (RegCreateKeyExW(HKEY_CURRENT_USER, L"Software\\VectorizeApp", 0, nullptr, 0,
                        KEY_WRITE, nullptr, &key, nullptr) != ERROR_SUCCESS) return;
    RegSetValueExW(key, name, 0, REG_SZ, (const BYTE*)v.c_str(),
                   (DWORD)((v.size() + 1) * sizeof(wchar_t)));
    RegCloseKey(key);
}
std::wstring regGetString(const wchar_t* name) {
    HKEY key; DWORD sz = 0, type = 0;
    if (RegOpenKeyExW(HKEY_CURRENT_USER, L"Software\\VectorizeApp", 0, KEY_READ, &key) != ERROR_SUCCESS)
        return L"";
    std::wstring v;
    if (RegQueryValueExW(key, name, nullptr, &type, nullptr, &sz) == ERROR_SUCCESS &&
        type == REG_SZ && sz >= sizeof(wchar_t)) {
        std::vector<wchar_t> buf(sz / sizeof(wchar_t) + 1, 0);
        DWORD sz2 = sz;
        if (RegQueryValueExW(key, name, nullptr, nullptr, (BYTE*)buf.data(), &sz2) == ERROR_SUCCESS)
            v = buf.data();
    }
    RegCloseKey(key);
    return v;
}
// audit5 背景逐 shape：bitset 權威狀態；自動候選為產品擴充 overlay
void applyBackgroundState() {
    for (auto& cp : g_result.paths) {
        bool erased = cp.shapeId >= 0 && cp.shapeId < (int)g_bgBits.size() && g_bgBits[cp.shapeId];
        cp.background = erased || (g_removeBg && cp.backgroundCandidate);
    }
}
void bgToggleShape(int shape, bool clearRedo, bool recordUndo) {
    if (shape < 0) return;
    if (shape >= (int)g_bgBits.size()) g_bgBits.resize(shape + 1, 0);
    g_bgBits[shape] = !g_bgBits[shape];
    if (clearRedo) g_bgRedoList.clear();
    if (recordUndo) g_bgUndoList.push_back(shape);
}
void bgResetList() { g_bgRedoList = g_bgUndoList; g_bgUndoList.clear(); } // bits 不動（證據字面）
void bgSetNumShapes(int n) { g_bgBits.resize(std::max(0, n), 0); bgResetList(); }
void syncRmbgChecks() {
    if (g_rmbgBtn) SendMessageW(g_rmbgBtn, BM_SETCHECK, g_removeBg ? BST_CHECKED : BST_UNCHECKED, 0);
    if (g_bgAutoBtn) SendMessageW(g_bgAutoBtn, BM_SETCHECK, g_removeBg ? BST_CHECKED : BST_UNCHECKED, 0);
}
void bgStatus(const wchar_t* t) { if (g_bgStatus) SetWindowTextW(g_bgStatus, t); }
// audit5: 快照 undo 已由逐筆 list 取代（bgToggleShape 記錄）
void finishWork(WorkDone* done) {
    g_busy = false;
    bool cancelled = done->result.cancelled || g_userCancel;
    if (!cancelled) {
        g_result = std::move(done->result);
        g_removeBg = done->removeBg;
        bgSetNumShapes((int)g_result.paths.size()); // audit5 保留 bits 前綴
        applyBackgroundState();
        syncRmbgChecks();
        g_hasResult = true;
        g_editLabels = g_result.labels;
        if (!done->fromLabels) {
            g_origLabels = g_editLabels;
            g_undoStack.clear(); g_redoStack.clear();
            if (!g_result.palette.empty())
                g_paintLabel = std::min(g_paintLabel, (int)g_result.palette.size() - 1);
        }
        updateLabelBitmap();
        if (!done->fromLabels && !g_palCustomized) syncPaletteFromResult();
        else if (!done->fromLabels) g_origPalette.assign(g_result.palette.begin(), g_result.palette.begin()+std::min<size_t>(24,g_result.palette.size()));
        const wchar_t* typeNames[3] = {L"商標／插圖", L"抗鋸齒商標", L"相片"};
        const wchar_t* detailNames[3] = {L"低", L"中", L"高"};
        wchar_t buf[320];
        swprintf(buf, 320, L"圖片類型：%s（細節%s）\n尺寸：%d × %d\n調色盤：%d 色\n路徑：%d 條，節點：%d 個",
                 typeNames[done->type], detailNames[done->detail],
                 g_result.width, g_result.height, (int)g_result.palette.size(),
                 g_result.regionCount, g_result.nodeCount);
        if (g_status) SetWindowTextW(g_status, buf);
    }
    delete done;
    // 回到先前頁面（若期間呼叫端已切頁，如載入後進精靈模式，保留目前頁）
    if (g_page == 3 && g_extra == 6) {
        if (g_afterWorkPage >= 0 && !cancelled) { // audit7: 載入後先 Working、完成才進精靈模式
            g_page = g_afterWorkPage; g_extra = g_afterWorkExtra; g_step = g_afterWorkStep;
            g_forceScrollReset = true; // audit8B 新目的地歸頂
        } else { g_page = g_prevPage; g_extra = g_prevExtra; g_step = g_prevStep; } // audit9B 取消/OOM回觸發頁,不進目的地(載入取消不進精靈/快速套用取消不進匯出)
        g_afterWorkPage = -1;
        if (!cancelled && g_mode == MODE_ADVANCED) { captureAdvSnap(); g_advDirty = false; } // audit18B 基本/全自動工作不得覆寫進階Revert基準或清dirty(audit13B已套用即非dirty僅進階)
    }
    refreshLayout();
    InvalidateRect(g_hwnd, nullptr, FALSE);
    if (g_pendingRun && !g_userCancel) {
        g_pendingRun = false;
        if (g_pendingLabels) runLabelRebuild(); else runVectorize();
    } else g_pendingRun = false;
    if (g_closePending && !g_busy && !g_pendingRun) { g_closePending = false; PostMessageW(g_hwnd, WM_CLOSE, 0, 0); } // audit9B
}

// audit19B Fully Automatic help:All settings are automatically detected/single-click;
// 由基本自訂顏色切入全自動不得繼承固定調色盤(原僅載入時MODE_AUTO重置,模式頁/頂列切入漏)
void applyAutoColorMode() {
    g_colorMode = 2;
    if (g_autoColors) SendMessageW(g_autoColors, BM_SETCHECK, BST_CHECKED, 0);
    for (int i = 0; i < 3; ++i) if (g_colorModeBtn[i])
        SendMessageW(g_colorModeBtn[i], BM_SETCHECK, i == 2 ? BST_CHECKED : BST_UNCHECKED, 0);
}
void applyPreset(bool run = true) {
    int type = selectedType();
    int detail = selectedDetail();
    g_currentType = type;
    g_ep = vec::presetParams(type, detail);
    // audit3 B026/B064: 不預設清<20px、不破壞兩色模式；minArea=preset minPixels
    int vals[5] = { 24, 13, 10, 100, g_ep.minPixels };
    for (int i = 0; i < 5; ++i) SendMessageW(g_slider[i], TBM_SETPOS, TRUE, vals[i]);
    SendMessageW(g_preprocess, BM_SETCHECK, g_ep.noiseOrder > 0 ? BST_CHECKED : BST_UNCHECKED, 0);
    // audit3 B050: 進進階不被靜態預設覆寫，AA引擎/雜邊拒絕同步preset
    if (g_advAAEng) SendMessageW(g_advAAEng, BM_SETCHECK, g_ep.antiAliased ? BST_CHECKED : BST_UNCHECKED, 0);
    if (g_advAAEng1) SendMessageW(g_advAAEng1, BM_SETCHECK, g_ep.antiAliased ? BST_CHECKED : BST_UNCHECKED, 0);
    // audit20: AA Rejection 不隨 preset 同步（原版預設 Moderate，
    // 與 noiseOrder 無關；舊同步使 logo 變 None/aa-seg=2 關 AA）。
    updateValueLabels();
    if (run) runVectorize();
}

bool loadImage(const std::wstring& path);
void refreshLayout();
// Recent 清單：登錄 HKCU\Software\VectorizeApp（MRU，證據：most_recent_files/dirs_widget）
void saveRecent() {
    HKEY key;
    if (RegCreateKeyExW(HKEY_CURRENT_USER, L"Software\\VectorizeApp", 0, nullptr, 0,
                        KEY_WRITE, nullptr, &key, nullptr) != ERROR_SUCCESS) return;
    auto put = [&](const wchar_t* name, const std::vector<std::wstring>& v) {
        std::wstring joined;
        for (auto& e : v) { if (!joined.empty()) joined += L"\n"; joined += e; }
        RegSetValueExW(key, name, 0, REG_SZ, (const BYTE*)joined.c_str(),
                       (DWORD)((joined.size() + 1) * sizeof(wchar_t)));
    };
    put(L"RecentFiles", g_recentFiles);
    put(L"RecentDirs", g_recentDirs);
    put(L"mru_files", g_recentFiles); // audit7B 原版鍵名別名
    put(L"mru_directories", g_recentDirs);
    put(L"mrs_directories", g_mrsDirs); // audit13B
    RegCloseKey(key);
}
void loadRecent() {
    HKEY key;
    if (RegOpenKeyExW(HKEY_CURRENT_USER, L"Software\\VectorizeApp", 0, KEY_READ, &key) != ERROR_SUCCESS) return;
    auto get = [&](const wchar_t* name, std::vector<std::wstring>& v) {
        DWORD sz = 0, type = 0;
        if (RegQueryValueExW(key, name, nullptr, &type, nullptr, &sz) != ERROR_SUCCESS ||
            type != REG_SZ || sz < sizeof(wchar_t)) return;
        std::vector<wchar_t> buf(sz / sizeof(wchar_t) + 1, 0);
        DWORD sz2 = sz;
        if (RegQueryValueExW(key, name, nullptr, nullptr, (BYTE*)buf.data(), &sz2) != ERROR_SUCCESS) return;
        std::wstring all = buf.data(); size_t pos = 0;
        while (pos < all.size()) {
            size_t nl = all.find(L'\n', pos);
            std::wstring e = all.substr(pos, nl == std::wstring::npos ? nl : nl - pos);
            if (!e.empty()) v.push_back(e);
            if (nl == std::wstring::npos) break;
            pos = nl + 1;
        }
    };
    get(L"RecentFiles", g_recentFiles);
    get(L"RecentDirs", g_recentDirs);
    if (g_recentFiles.empty()) get(L"mru_files", g_recentFiles);
    if (g_recentDirs.empty()) get(L"mru_directories", g_recentDirs);
    get(L"mrs_directories", g_mrsDirs); // audit13B
    RegCloseKey(key);
}
void addRecent(const std::wstring& path) {
    auto push = [](std::vector<std::wstring>& v, const std::wstring& e) { // audit14B Windows路徑不分大小寫去重(同batchListContains)
        v.erase(std::remove_if(v.begin(), v.end(),
            [&](const std::wstring& o){ return _wcsicmp(o.c_str(), e.c_str()) == 0; }), v.end());
        v.insert(v.begin(), e);
        if (v.size() > 10) v.resize(10);
    };
    push(g_recentFiles, path);
    size_t slash = path.find_last_of(L"\\/");
    if (slash != std::wstring::npos) { std::wstring dir = path.substr(0, slash == 0 ? 1 : slash == 2 && path[1] == L':' ? 3 : slash); // audit20B 根目錄保留C:\(原C:為磁碟相對路徑,同finishLoadImage audit16B)
        push(g_recentDirs, dir); regPutString(L"current_directory", dir); } // audit7B current_directory鍵
    saveRecent();
}
void addMrsDir(const std::wstring& dir) { // audit13B 成功儲存/匯出的資料夾進Mrs清單(updateMrsMenu證據;上限10同MRU推定)
    if (dir.empty()) return;
    g_mrsDirs.erase(std::remove_if(g_mrsDirs.begin(), g_mrsDirs.end(), // audit14B 同上
        [&](const std::wstring& o){ return _wcsicmp(o.c_str(), dir.c_str()) == 0; }), g_mrsDirs.end());
    g_mrsDirs.insert(g_mrsDirs.begin(), dir);
    if (g_mrsDirs.size() > 10) g_mrsDirs.resize(10);
    saveRecent();
}
bool pasteFromClipboard();
bool hasImageExtension(const std::wstring& path) {
    size_t dot = path.find_last_of(L'.');
    if (dot == std::wstring::npos) return false;
    std::wstring ext = path.substr(dot);
    for (auto& c : ext) c = towlower(c);
    for (auto e : {L".png",L".jpg",L".jpeg",L".bmp",L".gif",L".tif",L".tiff",L".ppm",L".pgm",L".pbm",L".xpm",L".jng"})
        if (ext == e) return true;
    return false;
}
std::wstring normalizedPath(const std::wstring& path) {
    if (path.empty()) return path;
    DWORD n = GetFullPathNameW(path.c_str(), 0, nullptr, nullptr);
    if (!n) return path;
    std::vector<wchar_t> buf(n + 1, 0);
    if (!GetFullPathNameW(path.c_str(), n + 1, buf.data(), nullptr)) return path;
    return buf.data();
}

bool shrinkForBatch(vec::Image& img); // audit7B 定義於批次段(1.6M上限證據)
// audit7B 換圖覆寫確認(Overwrite Segmentation/Palette Edits字串證據)+清舊結果(imageChanged/resetVmController)
bool confirmReplaceImage() {
    if (g_skipReplaceConfirm) { g_skipReplaceConfirm = false; return true; }
    bool segEdit = g_hasResult && !g_origLabels.empty() && g_editLabels != g_origLabels;
    if (!segEdit && !g_palCustomized) return true;
    return MessageBoxW(g_hwnd, L"你已修改分割或調色盤，載入新圖片會覆寫這些編輯。確定繼續嗎？",
        segEdit ? L"覆寫分割編輯？" : L"覆寫調色盤編輯？", MB_YESNO | MB_ICONQUESTION) == IDYES;
}
// audit7B 過大圖對話框(Your image is %1x%2/Shrink字串證據;1.6M為shrinkImageAsNeeded上限,觸發門檻推定)
// 回傳 0取消 1保持原尺寸 2縮小
int oversizeChoice(int W, int H) {
    long long px = (long long)W * H;
    if (W <= 0 || H <= 0) return 0;
    if (px <= 1600000) return 1;
    int k = (int)std::ceil(std::sqrt((double)px / 1600000.0));
    wchar_t buf[320];
    swprintf(buf, 320, L"你的圖片是 %d x %d 像素。大圖可能需要很長時間處理。\n要縮小到約 %d x %d 像素嗎？\n\n是＝縮小，否＝保持原尺寸，取消＝不載入。",
             W, H, std::max(1, W / k), std::max(1, H / k));
    int ans = MessageBoxW(g_hwnd, buf, L"圖片過大", MB_YESNOCANCEL | MB_ICONQUESTION);
    return ans == IDYES ? 2 : ans == IDNO ? 1 : 0;
}
void rebuildBitmapFromImage() {
    delete g_bitmap; g_bitmap = nullptr;
    int W = g_image.width, H = g_image.height;
    if (W <= 0 || H <= 0 || g_image.pixels.size() != (size_t)W * H) return;
    g_bitmap = new Bitmap(W, H, PixelFormat32bppARGB);
    BitmapData bd{}; Rect rc(0, 0, W, H);
    if (g_bitmap->LockBits(&rc, ImageLockModeWrite, PixelFormat32bppARGB, &bd) != Ok) return;
    for (int y = 0; y < H; ++y) {
        uint8_t* row = (uint8_t*)bd.Scan0 + (size_t)y * bd.Stride;
        for (int x = 0; x < W; ++x) {
            auto c = g_image.pixels[(size_t)y * W + x];
            row[x*4] = c.b; row[x*4+1] = c.g; row[x*4+2] = c.r; row[x*4+3] = c.a;
        }
    }
    g_bitmap->UnlockBits(&bd);
}
// audit7B Load/Paste共用收尾:Paste同Load分類/Recommended/尺寸欄/清舊結果(原Paste未分類為錯)
void finishLoadImage(const std::wstring& name, const std::string& ext = "") {
    g_hasImage = true;
    g_imageHasAlphaCache = g_imageHasAlphaCache || vec::transparencyMode(g_image) != 0; // gui-fix
    g_hasResult = false; g_result = vec::Result();
    g_customPalette.clear(); g_origPalette.clear(); g_palList.clear(); g_palListScore.clear();
    g_palCustomized = false; g_palSel = -1; g_palListSel = -1;
    g_palHover = -1; g_palListHover = -1; g_palListScroll = 0; g_transHover = -1; // audit14B 換圖清hover/compare/已儲存提示殘留
    delete g_hoverBitmap; g_hoverBitmap = nullptr;
    delete g_compareBitmap; g_compareBitmap = nullptr; g_compareHeld = false;
    g_expSavedVisible = false; if (g_expSaved) ShowWindow(g_expSaved, SW_HIDE);
    g_editLabels.clear(); g_origLabels.clear(); g_undoStack.clear(); g_redoStack.clear();
    delete g_labelBitmap; g_labelBitmap = nullptr;
    bgClearAll();
    g_imageName = name; // audit16B
    SetWindowTextW(g_hwnd, (L"點陣圖轉向量圖 — " + name).c_str());
    wchar_t buf[512];
    swprintf(buf, 512, L"%s\n%d × %d 像素", name.c_str(), g_image.width, g_image.height);
    if (g_filename) SetWindowTextW(g_filename, buf);
    if (g_expBmpOrig) { wchar_t ob[96];
        wsprintfW(ob, L"原始尺寸 %d x %d px", g_image.width, g_image.height); // audit10 Original Size列
        SetWindowTextW(g_expBmpOrig, ob); }
    if (g_expBmpW && g_expBmpH) { g_bmpSync = true;
        int sc = 100; // audit9B scale持久化鍵:換圖保留縮放%,寬高依此耦合(原強制100覆寫)
        if (g_expBmpScale) { wchar_t sb[32] = {}; GetWindowTextW(g_expBmpScale, sb, 32);
            sc = std::max(1, std::min(10000, _wtoi(sb))); if (!sc) sc = 100; }
        wchar_t nb[32];
        wsprintfW(nb, L"%d", std::max(1, (int)std::lround(g_image.width * sc / 100.0))); SetWindowTextW(g_expBmpW, nb);
        wsprintfW(nb, L"%d", std::max(1, (int)std::lround(g_image.height * sc / 100.0))); SetWindowTextW(g_expBmpH, nb);
        g_bmpSync = false; }
    if (g_expName) { // audit9B QuickSave檔名預設=輸入檔base name(help絕對證據)
        std::wstring stem = name; size_t dot = stem.find_last_of(L'.');
        if (dot != std::wstring::npos) stem = stem.substr(0, dot);
        if (stem.empty()) stem = L"result";
        int fmt = g_expFormat ? (int)SendMessageW(g_expFormat, CB_GETCURSEL, 0, 0) : 0;
        const wchar_t* exts[5] = {L".svg", L".eps", L".pdf", L".ai", L".dxf"};
        SetWindowTextW(g_expName, (stem + exts[std::max(0, std::min(4, fmt))]).c_str()); }
    { // audit16B QuickSave預設目錄=輸入檔目錄(help絕對證據:same directory as the input file;
      // 原沿用舊export_directory,換圖後快速存檔落錯資料夾;剪貼簿無路徑不動)
      size_t sl = g_imagePath.find_last_of(L"\\/");
      if (sl != std::wstring::npos && sl > 0) { std::wstring dir = g_imagePath.substr(0, sl == 2 && g_imagePath[1] == L':' ? 3 : sl); // 根目錄保留C:\
          if (g_expFolder) SetWindowTextW(g_expFolder, dir.c_str());
          if (g_batchFolder) SetWindowTextW(g_batchFolder, dir.c_str());
          regPutString(L"export_directory", dir); } }
    if (g_mode == MODE_AUTO) { g_step = 4; g_colorMode = 2;
        if (g_autoColors) SendMessageW(g_autoColors, BM_SETCHECK, BST_CHECKED, 0); }
    else if (g_step == 0) g_step = 1;
    { // audit8 setRecommendedImageCategory/ImageQuality：分類器 (type,quality) 五組合證據；
      // quality 即 detail 檔位，推薦並預選（與 type 一致，prepopulate 推定）
      auto cl = vec::classifyImageEx(g_image, ext);
      g_recommendedType = cl.type == vec::ImageType::Photo ? 2 : cl.type == vec::ImageType::LogoAA ? 1 : 0;
      g_recommendedDetail = std::max(0, std::min(2, cl.quality));
      g_recommendedColorMode = -1; // 待 findPalettes 決策樹
      g_recommendedFlattenMode = imageHasAlpha() ? 0 : -1; // gui-fix:alpha圖預設建議保持透明(截圖對照;detectFlattenImageMode算法未分離,推定)
      for (int i = 0; i < 3; ++i) {
          if (g_typeRadio[i]) SendMessageW(g_typeRadio[i], BM_SETCHECK,
              i == g_recommendedType ? BST_CHECKED : BST_UNCHECKED, 0);
          if (g_detailRadio[i]) SendMessageW(g_detailRadio[i], BM_SETCHECK,
              i == g_recommendedDetail ? BST_CHECKED : BST_UNCHECKED, 0);
      } }
    applyPreset();
    refreshLayout();
}

bool loadImage(const std::wstring& path) {
    if (g_busy || g_batchRunning) { // 證據 Cannot Open Image While Processing
        MessageBoxW(g_hwnd, L"處理中無法開啟圖片，請等目前工作完成或先取消。",
                    L"處理中無法開啟圖片", MB_OK | MB_ICONINFORMATION);
        return false;
    }
    if (!hasImageExtension(path)) {
        g_skipReplaceConfirm = false; // audit8B 貼上HDROP失敗不可遺留跳過確認旗標
        MessageBoxW(g_hwnd, (L"副檔名無法辨識，無法開啟檔案：\n" + path).c_str(),
                    L"開啟檔案失敗", MB_OK | MB_ICONWARNING);
        return false;
    }
    if (!confirmReplaceImage()) return false; // audit7B
    Bitmap* bmp = Bitmap::FromFile(path.c_str());
    if (!bmp || bmp->GetLastStatus() != Ok) {
        delete bmp;
        vec::Image img; std::string err;
        if (!vec::loadImageFile(toUtf8(path), img, err)) {
            MessageBoxW(g_hwnd, (L"無法開啟檔案：\n" + path).c_str(),
                        L"開啟檔案失敗", MB_OK | MB_ICONWARNING);
            return false;
        }
        int choice = oversizeChoice(img.width, img.height); // audit7B
        if (choice == 0) return false;
        g_image = std::move(img);
        g_imageHasAlphaCache = vec::transparencyMode(g_image) != 0; // gui-fix:縮圖前快取
        if (choice == 2) shrinkForBatch(g_image);
        rebuildBitmapFromImage();
    } else {
        int W = (int)bmp->GetWidth(), H = (int)bmp->GetHeight();
        int choice = oversizeChoice(W, H); // audit7B 配置像素前先問
        if (choice == 0) { delete bmp; return false; }
        BitmapData data{};
        Rect rect(0, 0, W, H);
        if (bmp->LockBits(&rect, ImageLockModeRead, PixelFormat32bppARGB, &data) != Ok) {
            delete bmp;
            MessageBoxW(g_hwnd, L"讀取圖片像素失敗。", L"開啟失敗", MB_OK | MB_ICONWARNING);
            return false;
        }
        g_image.width = W; g_image.height = H;
        g_image.pixels.resize((size_t)W * H);
        for (int y = 0; y < H; ++y) {
            const uint8_t* row = (const uint8_t*)data.Scan0 + (size_t)y * data.Stride;
            for (int x = 0; x < W; ++x) {
                const uint8_t* p = row + x * 4;
                g_image.pixels[(size_t)y * W + x] = {p[2], p[1], p[0], p[3]};
            }
        }
        bmp->UnlockBits(&data);
        delete g_bitmap;
        g_bitmap = bmp;
        g_imageHasAlphaCache = vec::transparencyMode(g_image) != 0; // gui-fix:縮圖前快取
        if (choice == 2) { shrinkForBatch(g_image); rebuildBitmapFromImage(); }
    }
    g_imagePath = path;
    if (!path.empty()) addRecent(path);
    std::wstring name = path.substr(path.find_last_of(L"\\/") + 1);
    size_t dotPos = path.find_last_of(L'.');
    std::string ext = dotPos == std::wstring::npos ? "" : toUtf8(path.substr(dotPos));
    finishLoadImage(name, ext); // audit8 ext 大小寫敏感比對（classifyImageEx 證據）
    return true;
}

bool openDialog(const std::wstring& initialDir = L"") {
    if (g_busy || g_batchRunning) {
        MessageBoxW(g_hwnd, L"處理中無法開啟圖片，請等目前工作完成或先取消。",
                    L"處理中無法開啟圖片", MB_OK | MB_ICONINFORMATION);
        return false;
    }
    FocusGuard fg; // audit18B
    std::vector<wchar_t> fileBuf(32768, 0); // audit17B 長路徑:原MAX_PATH緩衝使>260路徑靜默失敗(Qt QFileDialog無此限)
    OPENFILENAMEW ofn{};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = g_hwnd;
    // 證據：All Image Formats + BMP/GIF/JPG/PNG/TIF 分類（原版 .pgm 漏星號為 bug，修為 *.pgm）
    ofn.lpstrFilter =
        L"所有圖片格式 (*.png;*.jpg;*.jpeg;*.bmp;*.tif;*.tiff;*.gif;*.ppm;*.pgm;*.pbm;*.xpm;*.jng)\0"
        L"*.png;*.jpg;*.jpeg;*.bmp;*.tif;*.tiff;*.gif;*.ppm;*.pgm;*.pbm;*.xpm;*.jng\0"
        L"BMP (*.bmp;*.ppm)\0*.bmp;*.ppm\0GIF (*.gif)\0*.gif\0"
        L"JPG (*.jpg;*.jpeg)\0*.jpg;*.jpeg\0PNG (*.png;*.jng)\0*.png;*.jng\0"
        L"TIF (*.tif;*.tiff)\0*.tif;*.tiff\0";
    ofn.lpstrFile = fileBuf.data();
    ofn.nMaxFile = (DWORD)fileBuf.size();
    ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST;
    ofn.lpstrTitle = L"載入圖片";
    std::wstring curDir = initialDir.empty() ? regGetString(L"current_directory") : initialDir; // audit7B current_directory鍵
    if (!curDir.empty() && GetFileAttributesW(curDir.c_str()) != INVALID_FILE_ATTRIBUTES)
        ofn.lpstrInitialDir = curDir.c_str();
    if (!GetOpenFileNameW(&ofn)) { // audit17B 緩衝不足不得靜默(同批次FNERR_BUFFERTOOSMALL)
        if (CommDlgExtendedError() == FNERR_BUFFERTOOSMALL)
            MessageBoxW(g_hwnd, L"檔案路徑太長，無法開啟。", L"載入圖片", MB_OK | MB_ICONWARNING);
        return false; }
    return loadImage(fileBuf.data());
}

// audit8 剪貼簿預覽（updateClipboardPixmap 反組譯證據）：
// W*H>2,000,000 顯示過大佔位；否則縮圖 scaled(90x58, KeepAspectRatio, Smooth)；
// 無圖佔位+整顆按鈕停用。98x29 舊歸屬錯誤（佔位文字 rect 為 97x61@y35）。
bool decodeDibImage(const BITMAPINFO* bi, vec::Image& img) { // audit9B 非24/32bpp DIB(1/4/8調色盤/16/bitfields)通用解碼
    if (!bi || bi->bmiHeader.biSize < sizeof(BITMAPINFOHEADER)) return false;
    const auto& h = bi->bmiHeader;
    int W = h.biWidth, H = std::abs(h.biHeight), bpp = h.biBitCount;
    if (W <= 0 || H <= 0 || h.biPlanes != 1) return false;
    if (h.biCompression != BI_RGB && h.biCompression != BI_BITFIELDS) return false;
    if (bpp != 1 && bpp != 4 && bpp != 8 && bpp != 16 && bpp != 24 && bpp != 32) return false;
    const uint8_t* base = (const uint8_t*)bi;
    uint32_t masks[4] = {0, 0, 0, 0};
    if (h.biCompression == BI_BITFIELDS) {
        if (h.biSize >= 52) memcpy(masks, base + 40, 12); // V3/V4/V5 header內masks
        else memcpy(masks, base + h.biSize, 12);
        if (h.biSize >= 56) memcpy(&masks[3], base + 52, 4); // alpha mask
    } else if (bpp == 16) { masks[0] = 0x7c00; masks[1] = 0x03e0; masks[2] = 0x001f; }
    else if (bpp == 32) { masks[0] = 0x00ff0000; masks[1] = 0x0000ff00; masks[2] = 0x000000ff; masks[3] = 0xff000000; }
    int palCount = bpp <= 8 ? (h.biClrUsed ? (int)h.biClrUsed : (1 << bpp)) : (int)h.biClrUsed;
    const RGBQUAD* pal = (const RGBQUAD*)(base + h.biSize +
        (h.biCompression == BI_BITFIELDS && h.biSize == sizeof(BITMAPINFOHEADER) ? 12 : 0));
    const uint8_t* bits = (const uint8_t*)pal + palCount * 4;
    int stride = ((W * bpp + 31) / 32) * 4;
    bool topDown = h.biHeight < 0;
    auto field = [](uint32_t v, uint32_t mask) -> uint8_t {
        if (!mask) return 255;
        int shift = 0; while (!((mask >> shift) & 1)) ++shift;
        int bitsN = 0; uint32_t m = mask >> shift; while (m & 1) { ++bitsN; m >>= 1; }
        uint32_t f = (v & mask) >> shift, mx = bitsN >= 32 ? 0xffffffffu : ((1u << bitsN) - 1);
        return (uint8_t)(mx ? (f * 255 + mx / 2) / mx : 0);
    };
    img.width = W; img.height = H; img.pixels.resize((size_t)W * H);
    bool anyAlpha = false;
    for (int y = 0; y < H; ++y) {
        const uint8_t* row = bits + (size_t)(topDown ? y : H - 1 - y) * stride;
        for (int x = 0; x < W; ++x) {
            vec::Color c{0, 0, 0, 255};
            if (bpp <= 8) {
                int idx = bpp == 8 ? row[x] : bpp == 4 ? ((x & 1) ? row[x/2] & 15 : row[x/2] >> 4)
                          : ((row[x/8] >> (7 - (x & 7))) & 1);
                if (idx < palCount) c = {pal[idx].rgbRed, pal[idx].rgbGreen, pal[idx].rgbBlue, 255};
            } else if (bpp == 24) {
                const uint8_t* px = row + x * 3; c = {px[2], px[1], px[0], 255};
            } else {
                uint32_t v = bpp == 16 ? (uint32_t)(row[x*2] | (row[x*2+1] << 8))
                             : (uint32_t)row[x*4] | ((uint32_t)row[x*4+1] << 8) |
                               ((uint32_t)row[x*4+2] << 16) | ((uint32_t)row[x*4+3] << 24);
                c = {field(v, masks[0]), field(v, masks[1]), field(v, masks[2]),
                     masks[3] ? field(v, masks[3]) : (uint8_t)255};
                if (c.a) anyAlpha = true;
            }
            img.pixels[(size_t)y * W + x] = c;
        }
    }
    if (bpp == 32 && !anyAlpha) for (auto& c : img.pixels) c.a = 255; // 全0 alpha視為不透明
    return true;
}
void updateClipboardPreview() {
    delete g_clipThumb; g_clipThumb = nullptr; g_clipState = 0;
    if (OpenClipboard(g_hwnd)) {
        if (HANDLE hm = GetClipboardData(CF_DIB)) {
            auto* bi = (BITMAPINFO*)GlobalLock(hm);
            if (bi && bi->bmiHeader.biSize >= sizeof(BITMAPINFOHEADER)) {
                int W = bi->bmiHeader.biWidth, H = std::abs(bi->bmiHeader.biHeight);
                int bpp = bi->bmiHeader.biBitCount;
                (void)bpp;
                if (W > 0 && H > 0 && (long long)W * H > 2000000) g_clipState = 2;
                else if (W > 0 && H > 0) { // audit9B 通用DIB解碼後縮圖
                    vec::Image img;
                    if (decodeDibImage(bi, img)) {
                        double sc = std::min(90.0 / W, 58.0 / H);
                        int tw = std::max(1, (int)std::lround(W * sc));
                        int th = std::max(1, (int)std::lround(H * sc));
                        g_clipThumb = new Bitmap(tw, th, PixelFormat32bppARGB);
                        BitmapData bd{}; Rect rc(0, 0, tw, th);
                        if (g_clipThumb->LockBits(&rc, ImageLockModeWrite, PixelFormat32bppARGB, &bd) == Ok) {
                            for (int y = 0; y < th; ++y) {
                                int sy = std::min(H - 1, (int)((y + 0.5) / sc));
                                uint8_t* out = (uint8_t*)bd.Scan0 + (size_t)y * bd.Stride;
                                for (int x = 0; x < tw; ++x) {
                                    int sx = std::min(W - 1, (int)((x + 0.5) / sc));
                                    auto c = img.pixels[(size_t)sy * W + sx];
                                    out[x*4] = c.b; out[x*4+1] = c.g; out[x*4+2] = c.r; out[x*4+3] = c.a;
                                }
                            }
                            g_clipThumb->UnlockBits(&bd);
                            g_clipState = 1;
                        } else { delete g_clipThumb; g_clipThumb = nullptr; }
                    }
                }
            }
            GlobalUnlock(hm);
        } else if (HANDLE hd = GetClipboardData(CF_HDROP)) {
            UINT flen = DragQueryFileW((HDROP)hd, 0, nullptr, 0); // audit20B 長路徑動態緩衝(同audit17B,原MAX_PATH截斷)
            std::vector<wchar_t> fbuf(flen + 1, 0);
            if (flen && DragQueryFileW((HDROP)hd, 0, fbuf.data(), flen + 1)) {
                Bitmap* bmp = Bitmap::FromFile(fbuf.data());
                if (bmp && bmp->GetLastStatus() == Ok) {
                    int W = (int)bmp->GetWidth(), H = (int)bmp->GetHeight();
                    if ((long long)W * H > 2000000) g_clipState = 2;
                    else if (W > 0 && H > 0) {
                        double sc = std::min(90.0 / W, 58.0 / H);
                        int tw = std::max(1, (int)std::lround(W * sc));
                        int th = std::max(1, (int)std::lround(H * sc));
                        g_clipThumb = new Bitmap(tw, th, PixelFormat32bppARGB);
                        Graphics tg(g_clipThumb);
                        tg.SetInterpolationMode(InterpolationModeHighQualityBicubic);
                        tg.DrawImage(bmp, RectF(0, 0, (float)tw, (float)th));
                        g_clipState = 1;
                    }
                }
                delete bmp;
            }
        }
        CloseClipboard();
    }
    if (g_loadBtn[1]) {
        EnableWindow(g_loadBtn[1], g_clipState != 0);
        InvalidateRect(g_loadBtn[1], nullptr, FALSE);
    }
}

bool pasteFromClipboard() {
    if (g_busy || g_batchRunning) {
        MessageBoxW(g_hwnd, L"處理中無法開啟圖片，請等目前工作完成或先取消。",
                    L"處理中無法開啟圖片", MB_OK | MB_ICONINFORMATION);
        return false;
    }
    if (!IsClipboardFormatAvailable(CF_DIB) && !IsClipboardFormatAvailable(CF_HDROP)) {
        MessageBoxW(g_hwnd, L"剪貼簿中沒有圖片。", L"貼上", MB_OK | MB_ICONINFORMATION);
        return false;
    }
    if (!confirmReplaceImage()) return false; // audit7B
    if (!OpenClipboard(g_hwnd)) return false;
    bool ok = false, cancelled = false; // audit7B 過大取消不誤報無圖
    if (HANDLE hd = GetClipboardData(CF_HDROP)) {
        UINT flen = DragQueryFileW((HDROP)hd, 0, nullptr, 0); // audit20B 長路徑動態緩衝(同上)
        std::vector<wchar_t> fbuf(flen + 1, 0);
        if (flen && DragQueryFileW((HDROP)hd, 0, fbuf.data(), flen + 1)) { std::wstring file = fbuf.data(); CloseClipboard(); g_skipReplaceConfirm = true; return loadImage(file); }
    }
    if (HANDLE hm = GetClipboardData(CF_DIB)) {
        auto* bi = (BITMAPINFO*)GlobalLock(hm);
        if (bi && bi->bmiHeader.biSize >= sizeof(BITMAPINFOHEADER)) {
            int W = bi->bmiHeader.biWidth, H = std::abs(bi->bmiHeader.biHeight);
            int bpp = bi->bmiHeader.biBitCount;
            (void)bpp;
            int choice = (W > 0 && H > 0) ? oversizeChoice(W, H) : 0; // audit7B 剪貼簿過大
            if (choice == 0 && W > 0 && H > 0) cancelled = true;
            vec::Image img;
            if (choice != 0 && decodeDibImage(bi, img)) { // audit9B 通用DIB;先解碼暫存,解鎖後才finish
                g_image = std::move(img);
                g_imageHasAlphaCache = vec::transparencyMode(g_image) != 0; // gui-fix
                if (choice == 2) shrinkForBatch(g_image); // audit7B
                ok = true;
            }
        }
        GlobalUnlock(hm);
    }
    CloseClipboard();
    if (ok) { rebuildBitmapFromImage(); g_imagePath.clear();
        finishLoadImage(L"剪貼簿圖片"); } // audit9B 不持剪貼簿鎖啟動Working
    if (!ok && !cancelled) MessageBoxW(g_hwnd, L"剪貼簿中沒有圖片。", L"貼上", MB_OK | MB_ICONINFORMATION);
    return ok;
}

bool writeFileUtf8(const std::wstring& path, const std::string& text) {
    HANDLE h = CreateFileW(path.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS,
                           FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    DWORD written = 0;
    BOOL ok = WriteFile(h, text.data(), (DWORD)text.size(), &written, nullptr);
    CloseHandle(h);
    if (!ok || written != text.size()) { DeleteFileW(path.c_str()); return false; } // audit15B 部分寫入不得遺留截斷檔
    return true;
}

// 匯出格式 0=SVG 1=EPS 2=PDF 3=AI 4=DXF（writer 證據）
const wchar_t* kFormatExt[5] = {L".svg", L".eps", L".pdf", L".ai", L".dxf"};
const wchar_t* kFormatName[5] = {L"SVG", L"EPS", L"PDF", L"AI", L"DXF"};
std::string exportText(int fmt, const vec::Result& r) {
    vec::WriterOptions opt; // 預設 cake=2/dxf=2（audit4 持久化證據）；匯出頁下拉可改
    auto sel = [](HWND c, int def) {
        if (!c) return def;
        int v = (int)SendMessageW(c, CB_GETCURSEL, 0, 0);
        return v >= 0 ? v : def;
    };
    opt.cakeStackMode = sel(g_expShapeMode, opt.cakeStackMode);
    opt.shapeStrokingMode = sel(g_expStrokeMode, opt.shapeStrokingMode);
    opt.dxfMode = sel(g_expDxfMode, opt.dxfMode);
    opt.epsCompatibilityMode = sel(g_expEpsMode, opt.epsCompatibilityMode); // audit7B eps_compatibility_mode
    switch (fmt) {
        case 1: return vec::toEps(r, opt);
        case 2: return vec::toPdf(r, opt);
        case 3: return vec::toAi(r, opt);
        case 4: return vec::toDxf(r, opt);
        default: return vec::toSvg(r, opt);
    }
}
bool samePathCI(const std::wstring& a, const std::wstring& b) {
    return !a.empty() && !b.empty() &&
           _wcsicmp(normalizedPath(a).c_str(), normalizedPath(b).c_str()) == 0;
}
void saveDialog(int fmt) {
    if (g_busy || g_batchRunning) { // 證據 Cannot Save Vector Image While Processing
        MessageBoxW(g_hwnd, L"處理中無法儲存向量圖，請等目前工作完成或先取消。",
                    L"處理中無法儲存", MB_OK | MB_ICONINFORMATION);
        return;
    }
    if (!g_hasResult) {
        MessageBoxW(g_hwnd, L"目前尚無向量結果。請先依向量化精靈完成向量化。",
                    L"無法儲存向量圖", MB_OK | MB_ICONINFORMATION);
        return;
    }
    FocusGuard fg; // audit18B
    std::vector<wchar_t> fileBuf(32768, 0); wchar_t* file = fileBuf.data(); // audit17B 長路徑同上
    std::wstring stem = g_imagePath.substr(g_imagePath.find_last_of(L"\\/") + 1);
    size_t dot = stem.find_last_of(L'.');
    if (dot != std::wstring::npos) stem = stem.substr(0, dot);
    if (stem.empty()) stem = L"result"; // audit14B 剪貼簿來源無檔名時不產生".svg"(同audit13B空stem)
    std::wstring def = stem + kFormatExt[fmt];
    wcsncpy_s(file, fileBuf.size(), def.c_str(), fileBuf.size() - 1);
    OPENFILENAMEW ofn{};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = g_hwnd;
    const wchar_t* filters[5] = {
        L"SVG 向量圖 (*.svg)\0*.svg\0", L"EPS 向量圖 (*.eps)\0*.eps\0",
        L"PDF 文件 (*.pdf)\0*.pdf\0", L"Illustrator AI (*.ai)\0*.ai\0",
        L"DXF 圖檔 (*.dxf)\0*.dxf\0"};
    ofn.lpstrFilter = filters[fmt];
    ofn.lpstrFile = file;
    ofn.nMaxFile = (DWORD)fileBuf.size();
    ofn.lpstrDefExt = kFormatExt[fmt] + 1;
    ofn.Flags = OFN_PATHMUSTEXIST;
    std::wstring initDir = regGetString(L"export_directory");
    if (!initDir.empty() && GetFileAttributesW(initDir.c_str()) != INVALID_FILE_ATTRIBUTES)
        ofn.lpstrInitialDir = initDir.c_str();
    std::wstring title = std::wstring(L"匯出 ") + kFormatName[fmt];
    ofn.lpstrTitle = title.c_str();
    if (!GetSaveFileNameW(&ofn)) { if (CommDlgExtendedError() == FNERR_BUFFERTOOSMALL) // audit17B
            MessageBoxW(g_hwnd, L"檔案路徑太長，無法儲存。", L"匯出", MB_OK | MB_ICONWARNING); return; }
    if (samePathCI(file, g_imagePath)) { // 證據 Cannot Overwrite Source File
        MessageBoxW(g_hwnd, L"不能覆寫來源檔案，請換一個檔名或資料夾。",
                    L"不能覆寫來源檔案", MB_OK | MB_ICONWARNING);
        return;
    }
    if (GetFileAttributesW(file) != INVALID_FILE_ATTRIBUTES &&
        MessageBoxW(g_hwnd, (L"檔案已存在，要覆寫嗎？\n" + std::wstring(file)).c_str(),
                    L"覆寫檔案", MB_YESNO | MB_ICONQUESTION) != IDYES) return;
    if (writeFileUtf8(file, exportText(fmt, g_result))) {
        std::wstring fp = file; size_t sl = fp.find_last_of(L"\\/");
        if (sl != std::wstring::npos) { std::wstring dir = fp.substr(0, sl == 0 ? 1 : sl == 2 && fp[1] == L':' ? 3 : sl); // audit20B 根目錄保留C:\;audit13B 另存成功同步
            regPutString(L"export_directory", dir); addMrsDir(dir);
            if (g_expFolder) SetWindowTextW(g_expFolder, dir.c_str());
            if (g_batchFolder) SetWindowTextW(g_batchFolder, dir.c_str()); }
        regPutDword(L"export_format", (DWORD)fmt);
        regPutDword(L"batch_format_sel", (DWORD)fmt); // audit13B 格式同步批次
        if (g_expFormat) SendMessageW(g_expFormat, CB_SETCURSEL, fmt, 0);
        if (g_batchCombo[6]) SendMessageW(g_batchCombo[6], CB_SETCURSEL, fmt, 0);
        for (int i = 0; i < 5; ++i) if (g_expFmtBtn[i])
            SendMessageW(g_expFmtBtn[i], BM_SETCHECK, i == fmt ? BST_CHECKED : BST_UNCHECKED, 0);
        std::wstring msg = L"已匯出：\n" + std::wstring(file);
        SetWindowTextW(g_status, msg.c_str());
    } else {
        MessageBoxW(g_hwnd, (L"無法開啟檔案寫入：\n" + std::wstring(file)).c_str(),
                    L"儲存檔案失敗", MB_OK | MB_ICONWARNING);
    }
}

// ---------- 繪製 ----------
void drawCheckerboard(Graphics& g, const RectF& r) {
    SolidBrush light(Color(255, 255, 255, 255)), dark(Color(255, 205, 205, 205));
    g.FillRectangle(&light, r);
    const float cell = 12;
    for (float y = r.Y; y < r.Y + r.Height; y += cell)
        for (float x = r.X; x < r.X + r.Width; x += cell) {
            int cx = (int)((x - r.X) / cell), cy = (int)((y - r.Y) / cell);
            if ((cx + cy) % 2)
                g.FillRectangle(&dark, RectF(x, y, std::min(cell, r.X + r.Width - x),
                                             std::min(cell, r.Y + r.Height - y)));
        }
}

void rebuildHoverBitmap() {
    delete g_hoverBitmap; g_hoverBitmap = nullptr;
    if (!g_hasImage || g_transHover < 0) return;
    vec::Image flat = vec::flattenAlpha(g_image, g_transHover, g_transHoverColor);
    int W = flat.width, H = flat.height;
    g_hoverBitmap = new Bitmap(W, H, PixelFormat32bppARGB);
    BitmapData bd{}; Rect rc(0, 0, W, H);
    if (g_hoverBitmap->LockBits(&rc, ImageLockModeWrite, PixelFormat32bppARGB, &bd) != Ok) return;
    for (int y = 0; y < H; ++y) {
        uint8_t* row = (uint8_t*)bd.Scan0 + (size_t)y * bd.Stride;
        for (int x = 0; x < W; ++x) {
            vec::Color c = flat.pixels[(size_t)y * W + x];
            row[x*4] = c.b; row[x*4+1] = c.g; row[x*4+2] = c.r; row[x*4+3] = c.a;
        }
    }
    g_hoverBitmap->UnlockBits(&bd);
}
void rebuildCompareBitmap() { // audit10B showPaletteImage:每像素round到最近調色盤色(help絕對證據)
    delete g_compareBitmap; g_compareBitmap = nullptr;
    const auto& pal = !g_customPalette.empty() ? g_customPalette : g_result.palette;
    if (!g_hasImage || pal.empty()) return;
    int W = g_image.width, H = g_image.height;
    g_compareBitmap = new Bitmap(W, H, PixelFormat32bppARGB);
    BitmapData bd{}; Rect rc(0, 0, W, H);
    if (g_compareBitmap->LockBits(&rc, ImageLockModeWrite, PixelFormat32bppARGB, &bd) != Ok) return;
    for (int y = 0; y < H; ++y) {
        uint8_t* row = (uint8_t*)bd.Scan0 + (size_t)y * bd.Stride;
        for (int x = 0; x < W; ++x) {
            vec::Color c = pal[nearestColorIdx(pal, g_image.at(x, y))];
            row[x*4] = c.b; row[x*4+1] = c.g; row[x*4+2] = c.r; row[x*4+3] = c.a;
        }
    }
    g_compareBitmap->UnlockBits(&bd);
}
void drawPreview(Graphics& g, const RectF& area, bool vectorSide) {
    drawCheckerboard(g, area);
    if (!g_hasImage) return;
    double scale = std::min(area.Width / g_image.width, area.Height / g_image.height) * g_zoom;
    float dw = (float)(g_image.width * scale), dh = (float)(g_image.height * scale);
    float dx = area.X + (area.Width - dw) / 2 + (float)g_panX;
    float dy = area.Y + (area.Height - dh) / 2 + (float)g_panY;
    Region clip(area);
    g.SetClip(&clip);
    if (g_compareHeld && g_compareBitmap) { // audit10B Compare按住顯示palette image,非原圖
        g.SetInterpolationMode(InterpolationModeHighQualityBicubic);
        g.DrawImage(g_compareBitmap, RectF(dx, dy, dw, dh));
    } else if (g_page == 3 && g_extra == 0 && g_transHover >= 0 && g_hoverBitmap) {
        // Transparency hover 預覽（證據 hoveredWithButtonId）
        g.SetInterpolationMode(InterpolationModeHighQualityBicubic);
        g.DrawImage(g_hoverBitmap, RectF(dx, dy, dw, dh));
    } else if (g_showSeg && g_labelBitmap) {
        // Segments 圖層：label 圖（最近鄰，證據 segmentationImagePointer）
        g.SetInterpolationMode(InterpolationModeNearestNeighbor);
        g.DrawImage(g_labelBitmap, RectF(dx, dy, dw, dh));
    } else if (!vectorSide && g_showBmp) {
        if (g_bitmap) {
            g.SetInterpolationMode(InterpolationModeHighQualityBicubic);
            g.DrawImage(g_bitmap, RectF(dx, dy, dw, dh));
        } else {
            for (int y = 0; y < g_image.height; ++y)
                for (int x = 0; x < g_image.width; ++x) {
                    vec::Color c = g_image.at(x, y);
                    if (c.a < 16) continue;
                    SolidBrush b(Color(c.a, c.r, c.g, c.b));
                    g.FillRectangle(&b, dx + x * (float)scale, dy + y * (float)scale,
                                    (float)scale + 1, (float)scale + 1);
                }
        }
    } else if (vectorSide && g_page == 3 && g_extra == 3 && g_labelBitmap) {
        g.SetInterpolationMode(InterpolationModeNearestNeighbor);
        g.DrawImage(g_labelBitmap, RectF(dx, dy, dw, dh));
    } else if (vectorSide && g_hasResult && g_showFill) {
        g.TranslateTransform(dx, dy);
        g.ScaleTransform((float)scale, (float)scale);
        for (auto& cp : g_result.paths) {
            if (cp.background) continue;
            GraphicsPath path(FillModeAlternate);
            for (auto& sp : cp.subs) {
                path.StartFigure();
                PointF cur((float)sp.start.x, (float)sp.start.y);
                for (auto& seg : sp.segs) {
                    PointF end((float)seg.p.x, (float)seg.p.y);
                    if (seg.line) path.AddLine(cur, end);
                    else path.AddBezier(cur, PointF((float)seg.c1.x, (float)seg.c1.y),
                                        PointF((float)seg.c2.x, (float)seg.c2.y), end);
                    cur = end;
                }
                path.CloseFigure();
            }
            SolidBrush brush(Color(cp.color.a, cp.color.r, cp.color.g, cp.color.b));
            g.FillPath(&brush, &path);
        }
        g.ResetTransform();
    }
    // Paths 圖層：路徑外框 + 節點（證據 Paths checkbox；顏色無證據，取對比色標明推定）
    if (g_showPaths && g_hasResult) {
        g.TranslateTransform(dx, dy);
        g.ScaleTransform((float)scale, (float)scale);
        float lw = (float)(1.2 / std::max(scale, 0.01));
        float nr = (float)(2.5 / std::max(scale, 0.01));
        for (auto& cp : g_result.paths) {
            Pen pen(cp.background ? Color(255, 160, 160, 160) : Color(255, 220, 0, 120), lw);
            SolidBrush node(cp.background ? Color(255, 160, 160, 160) : Color(255, 220, 0, 120));
            for (auto& sp : cp.subs) {
                GraphicsPath path;
                PointF cur((float)sp.start.x, (float)sp.start.y);
                g.FillEllipse(&node, RectF(cur.X - nr, cur.Y - nr, nr * 2, nr * 2));
                for (auto& seg : sp.segs) {
                    PointF end((float)seg.p.x, (float)seg.p.y);
                    if (seg.line) path.AddLine(cur, end);
                    else path.AddBezier(cur, PointF((float)seg.c1.x, (float)seg.c1.y),
                                        PointF((float)seg.c2.x, (float)seg.c2.y), end);
                    g.FillEllipse(&node, RectF(end.X - nr, end.Y - nr, nr * 2, nr * 2));
                    cur = end;
                }
                path.CloseFigure();
                g.DrawPath(&pen, &path);
            }
        }
        g.ResetTransform();
    }
    g.ResetClip();
}

const wchar_t* kStepNames[kSteps] = {L"載入圖片", L"圖片類型", L"調色盤", L"細節程度", L"檢視與匯出"};
const wchar_t* kStepHeadings[kSteps] = {
    L"載入要轉換的圖片",
    L"這是哪一種圖片？",
    L"選擇調色盤",
    L"輸出要多細緻？",
    L"檢視結果",
};
const wchar_t* kStepDescs[kSteps] = {
    L"把圖片拖進左邊預覽區，或按下方按鈕開啟。\n支援 PNG、JPG、BMP、GIF、TIFF。",
    L"類型會決定降噪、分割與擬合參數。\n已依圖片特徵標示建議選項。",
    L"顏色越少，檔案越小、形狀越乾淨；\n顏色越多，越接近原圖。色票為目前調色盤。",
    L"細節高會保留更多小形狀與節點；\n細節低節點少、邊緣更平滑。",
    L"確認左邊向量結果，滿意就匯出。\n不滿意可按「上一步」調整。",
};

void paint(HDC hdc) {
    RECT rc; GetClientRect(g_hwnd, &rc);
    HDC mem = CreateCompatibleDC(hdc);
    HBITMAP bmp = CreateCompatibleBitmap(hdc, rc.right, rc.bottom);
    HGDIOBJ oldBmp = SelectObject(mem, bmp);
    Graphics g(mem);
    g.SetSmoothingMode(SmoothingModeAntiAlias);
    g.SetTextRenderingHint(TextRenderingHintClearTypeGridFit);

    // 背景：原版 WizardPage 灰漸層 rgb(246,246,246)->rgb(215,215,215)
    LinearGradientBrush bg(RectF(0, 0, (float)rc.right, (float)rc.bottom),
                           Color(255, 246, 246, 246), Color(255, 215, 215, 215),
                           LinearGradientModeVertical);
    g.FillRectangle(&bg, 0, 0, rc.right, rc.bottom);

    float panelX = (float)(rc.right - kPanelW);
    int syOff = g_scrollY; // QScrollArea：頁面內容（含標題框）捲動，導覽/狀態列固定
    // 右面板 = WizardPage 灰漸層 246->215（stylesheet 證據）；先畫面板再畫標題框，
    // 舊版順序相反使標題框被面板覆蓋（審計修正）
    {
        // audit8 *#sidebar rgb(180,180,180) 僅左邊框；內層 WizardPage 漸層 246->215；
        // QScrollArea#scroll_area border 1px rgb(140,140,140)
        SolidBrush sidebar(Color(255, 180, 180, 180));
        g.FillRectangle(&sidebar, RectF(panelX, 0, kPanelW, (float)rc.bottom));
        LinearGradientBrush panel(RectF(panelX + 4, 3, kPanelW - 7, (float)rc.bottom - 6),
                                  Color(255, 246, 246, 246), Color(255, 215, 215, 215),
                                  LinearGradientModeVertical);
        g.FillRectangle(&panel, RectF(panelX + 4, 3, kPanelW - 7, (float)rc.bottom - 6));
        Pen scrollEdge(Color(255, 140, 140, 140));
        g.DrawRectangle(&scrollEdge, RectF(panelX + 4.5f, 3.5f, kPanelW - 8, (float)rc.bottom - 7)); // audit18A pen內縮0.5,border全在scroll_area box內
        g.DrawLine(&scrollEdge, panelX + 0.5f, 0.0f, panelX + 0.5f, (float)rc.bottom); // audit18A sidebar border-left在box內(原半寬溢入預覽)
    }
    // 標題框 #babbd9 圓角5；sidebar margins 4/3/3 + page margins 8/5/8/5
    {
        SolidBrush banner(Color(255, 186, 187, 217));
        GraphicsPath frame;
        RectF fr(panelX + 12.5f, 8.5f - syOff, kPanelW - 24, 41); // gui-fix:框高42=margins5+Help鈕32(一般鈕minHeight32證據)+5;pen內縮
        float r = 5;
        frame.AddArc(fr.X, fr.Y, r * 2, r * 2, 180, 90);
        frame.AddArc(fr.X + fr.Width - r * 2, fr.Y, r * 2, r * 2, 270, 90);
        frame.AddArc(fr.X + fr.Width - r * 2, fr.Y + fr.Height - r * 2, r * 2, r * 2, 0, 90);
        frame.AddArc(fr.X, fr.Y + fr.Height - r * 2, r * 2, r * 2, 90, 90);
        frame.CloseFigure();
        g.FillPath(&banner, &frame);
        Pen frameEdge(Color(255, 186, 187, 217));
        g.DrawPath(&frameEdge, &frame);
    }
    FontFamily family(L"Microsoft JhengHei");
    Font titleFont(&family, 17, FontStyleRegular, UnitPixel);
    Font subFont(&family, 14, FontStyleRegular, UnitPixel);
    SolidBrush titleBrush(Color(255, 0, 0, 0));
    SolidBrush lightBlue(Color(255, 54, 95, 145));
    const wchar_t* extraTitles[9] = {L"透明度", L"調色盤選擇", L"批次處理", L"編輯分割", L"移除背景", L"匯出結果", L"處理中", L"顏色模式", L"疑難排解"}; // audit8B extra8越界修正
    // audit8 拆頁標題：Batch 三頁/進階三頁/Export adv
    const wchar_t* batchTitles[3] = {L"批次處理", L"批次設定", L"批次摘要"};
    const wchar_t* advTitles[3] = {L"調色盤選擇", L"影像分割", L"路徑平滑"};
    const wchar_t* pageTitle = g_page == 0 ? L"載入圖片" : g_page == 1 ? L"精靈模式"
        : g_page == 3 && g_extra == 2 ? batchTitles[g_batchPage]
        : g_page == 3 && g_extra == 5 && g_exportFromAdv ? L"匯出結果（進階）"
        : g_page == 3 ? extraTitles[g_extra]
        : g_mode == MODE_ADVANCED ? advTitles[g_advPage]
        : (g_step == 4 ? L"檢視結果" : g_step == 3 ? (selectedType() == 2 ? L"輸出細節程度" : L"輸入品質") : g_step == 1 ? L"圖片類型" : L"點陣圖轉向量圖");
    g.DrawString(pageTitle, -1, &titleFont, PointF(panelX + 20, 18 - syOff), &titleBrush); // gui-fix:17px標題於42高框內置中(證據font-size17px)
    // gui-fix:選擇頁僅標題框+提示+大按鈕(證據:WizardPage ctor "Please select the best option:");
    // Transparency以說明段取代提示(證據:頁定義說明字串),故extra0不繪提示
    if (!g_helpVisible && (g_page < 2 || (g_page == 2 && g_mode == MODE_BASIC && g_step >= 1 && g_step <= 4) || (g_page == 3 && (g_extra == 5 || g_extra == 7)))) // gui-fix:Review/Export同選擇頁形式(推定)
        g.DrawString(L"請選擇最佳選項：", -1, &subFont, PointF(panelX + 12, 55 - syOff), &lightBlue);

    // audit11A toggle_groupbox框:漸層240->210、border140、半徑TL0/TR10/BR10/BL10
    if (!g_helpVisible && (g_page == 0 || g_page == 1 ||
        (g_page == 3 && g_extra == 2 && g_batchPage == 0))) { // audit12A 批次Recent框
        int titleY[4] = {394, 436 + mruListH(0), 394, 260}; // gui-fix:選擇鈕上移後Recent跟隨
        for (int list = 0; list < 4; ++list) {
            bool onPage = list == 3 ? (g_page == 3 && g_extra == 2 && g_batchPage == 0)
                                    : g_page == (list == 2 ? 1 : 0);
            if (!g_mruOpen[list] || !onPage) continue;
            RectF fr(panelX + 12, (float)(titleY[list] + 36 - syOff),
                     (float)(kPanelW - 23), (float)mruListH(list));
            LinearGradientBrush bg2(fr, Color(255,240,240,240), Color(255,210,210,210),
                                    LinearGradientModeVertical);
            Pen edge(Color(255,140,140,140));
            fillRoundRect4(g, RectF(fr.X + 0.5f, fr.Y + 0.5f, fr.Width - 1, fr.Height - 1), 0, 10, 10, 10, &bg2, &edge); // audit18A toggle_groupbox border pen內縮
        }
    }
    // 調色盤色票（步驟 3 / 進階模式）
    if (!g_helpVisible && g_page == 2 && g_mode == MODE_ADVANCED && g_advPage == 0) { // audit10 群1建議(18x18)/群2自訂(24x24)就地色票
        if (!g_palList.empty()) for (size_t i = 0; i < g_palList[0].size() && i < 12; ++i) {
            vec::Color c = g_palList[0][i]; float x = panelX + 21 + i * 20, y = (float)(82 - syOff); // gui-fix:進階群上移64
            drawCheckerboard(g, RectF(x, y, 18, 18));
            SolidBrush b(Color(c.a, c.r, c.g, c.b)); g.FillRectangle(&b, RectF(x, y, 18, 18));
            Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, RectF(x, y, 18, 18));
        }
        const auto& pal = !g_customPalette.empty() ? g_customPalette : g_result.palette;
        for (size_t i = 0; i < pal.size() && i < 24; ++i) {
            vec::Color c = pal[i]; float x = panelX + 21 + (i % 8) * 26, y = (float)(223 - syOff) + (i / 8) * 26; // gui-fix
            drawCheckerboard(g, RectF(x, y, 24, 24));
            SolidBrush b(Color(c.a, c.r, c.g, c.b)); g.FillRectangle(&b, RectF(x, y, 24, 24));
            Pen edge(Color(255, 140, 140, 140)); g.DrawRectangle(&edge, RectF(x, y, 24, 24));
        }
    }
    if (!g_helpVisible && g_hasResult && g_page == 2 && g_mode == MODE_BASIC && g_step == 2) { // audit8B 色票不溢到其他頁/Help
        int swY = 210 - syOff; // gui-fix:標題/模式列移除後上移
        Font small(&family, 13, FontStyleRegular, UnitPixel);
        SolidBrush gray(Color(255, 100, 110, 125));
        g.DrawString(L"目前調色盤", -1, &small, PointF(panelX + 24, (float)swY - 20), &gray);
        int perRow = 8; // Custom 色票 24x24 pitch26（證據）
        for (size_t i = 0; i < g_result.palette.size() && i < 24; ++i) {
            vec::Color c = g_result.palette[i];
            float x = panelX + 24 + (i % perRow) * 26, y = (float)swY + (i / perRow) * 26;
            drawCheckerboard(g, RectF(x, y, 24, 24));
            SolidBrush b(Color(c.a, c.r, c.g, c.b));
            g.FillRectangle(&b, RectF(x, y, 24, 24));
            Pen edge(Color(255, 170, 178, 190));
            g.DrawRectangle(&edge, RectF(x, y, 24, 24));
        }
    }


    // audit8 Review Current Palette 色票（ColorPalette spacing3/margins0、checker 背景證據；
    // 色票 24x24 pitch26 沿用 Custom 規格，歸屬推定）
    if (!g_helpVisible && g_hasResult && g_page == 2 && g_step == 4 && g_mode != MODE_ADVANCED) {
        for (size_t i = 0; i < g_result.palette.size() && i < 24; ++i) {
            vec::Color c = g_result.palette[i];
            float x = panelX + 12 + (i % 8) * 26, y = (float)(735 - syOff) + (i / 8) * 26; // gui-fix:Review整頁上移46
            drawCheckerboard(g, RectF(x, y, 24, 24));
            SolidBrush b(Color(c.a, c.r, c.g, c.b));
            g.FillRectangle(&b, RectF(x, y, 24, 24));
            Pen edge(Color(255, 140, 140, 140));
            g.DrawRectangle(&edge, RectF(x, y, 24, 24));
        }
    }
    // gui-fix:Transparency "Change Custom Color"群(CustomGroupBox stylesheet證據:
    // 漸層240->210/radius10/border140/標題牌left11 padding2x7) + 大色塊 + quick色票4x2
    if (!g_helpVisible && g_page == 3 && g_extra == 0) {
        RectF grp(panelX + 12, (float)(464 - syOff), (float)(kPanelW - 23), 118);
        LinearGradientBrush gbg(grp, Color(255,240,240,240), Color(255,210,210,210),
                                LinearGradientModeVertical);
        Pen gedge(Color(255,140,140,140));
        fillRoundRect(g, RectF(grp.X + 0.5f, grp.Y + 10.5f, grp.Width - 1, grp.Height - 11), 10, &gbg, &gedge);
        Font gf(&family, 14, FontStyleRegular, UnitPixel);
        SolidBrush plate(Color(255,240,240,240)), gtb(Color(255,0,0,0));
        RectF measure; g.MeasureString(L"變更自訂顏色", -1, &gf, PointF(0,0), &measure);
        RectF pr(grp.X + 11, grp.Y, measure.Width + 16, 20);
        fillRoundRect(g, RectF(pr.X + 0.5f, pr.Y + 0.5f, pr.Width - 1, pr.Height - 1), 5, &plate, &gedge);
        g.DrawString(L"變更自訂顏色", -1, &gf, PointF(pr.X + 8, pr.Y + 3), &gtb);
        // 大色塊:目前自訂顏色(證據FlattenColorWidget;尺寸截圖對照推定)
        SolidBrush big(Color(255, g_flattenColor.r, g_flattenColor.g, g_flattenColor.b));
        g.FillRectangle(&big, RectF(panelX + 21, (float)(490 - syOff), 84, 46));
        Pen bigEdge(Color(255,140,140,140));
        g.DrawRectangle(&bigEdge, RectF(panelX + 21.5f, (float)(490 - syOff) + 0.5f, 83, 45));
        for (int i = 0; i < 8; ++i) { // 證據色表 #000000,#ff0000,... 28x26 grid間距3/1
            vec::Color c = kQuickColors[i];
            float qx = panelX + kQuickX + (i % 4) * 31, qy = (float)(kQuickY - syOff) + (i / 4) * 27;
            SolidBrush b(Color(255, c.r, c.g, c.b));
            g.FillRectangle(&b, RectF(qx, qy, 28, 26));
            bool sel = g_flattenMode == 2 && g_flattenColor.r == c.r &&
                       g_flattenColor.g == c.g && g_flattenColor.b == c.b;
            Pen edge(sel ? Color(255, 255, 165, 0) : Color(255, 140, 140, 140), sel ? 3.0f : 1.0f);
            g.DrawRectangle(&edge, RectF(qx, qy, 28, 26));
        }
    }
    // 調色盤頁色票繪製（證據尺寸；hover 框灰200/選中框灰150、pen 寬3，List 列框 pen 寬5）
    if (!g_helpVisible && g_page == 3 && g_extra == 1) { // audit8B Help覆蓋時不透出
        // ColorPickerView 41x80（證據尺寸；reference/sample 雙色，方向歸屬推定）
        {
            vec::Color ref = (g_palSel >= 0 && g_palSel < (int)g_customPalette.size())
                ? g_customPalette[g_palSel] : vec::Color{255,255,255,255};
            SolidBrush rb(Color(255, ref.r, ref.g, ref.b));
            g.FillRectangle(&rb, RectF(panelX + 12, (float)(kPalGridY - syOff), 41, 40));
            SolidBrush sb2(Color(255, 255, 255, 255));
            g.FillRectangle(&sb2, RectF(panelX + 12, (float)(kPalGridY + 40 - syOff), 41, 40));
            Pen pe(Color(255, 140, 140, 140));
            g.DrawRectangle(&pe, RectF(panelX + 12, (float)(kPalGridY - syOff), 41, 80));
        }
        { Pen vf(Color(255, 140, 140, 140)); // audit7: Custom View 210x80 框
          g.DrawRectangle(&vf, RectF(panelX + kPalGridX - 1, (float)(kPalGridY - syOff) - 1, 210, 80)); }
        // Custom Palette 24x24 pitch26 8x3
        for (size_t i = 0; i < g_customPalette.size() && i < 24; ++i) {
            vec::Color c = g_customPalette[i];
            float x = panelX + kPalGridX + (i % 8) * 26;
            float y = (float)(kPalGridY - syOff) + (i / 8) * 26;
            drawCheckerboard(g, RectF(x, y, 24, 24));
            SolidBrush b(Color(c.a, c.r, c.g, c.b));
            g.FillRectangle(&b, RectF(x, y, 24, 24));
            Pen edge(Color(255, 170, 178, 190));
            g.DrawRectangle(&edge, RectF(x, y, 24, 24));
        }
        auto frame = [&](int idx, int gray) {
            if (idx < 0 || idx >= (int)g_customPalette.size()) return;
            float x = panelX + kPalGridX + (idx % 8) * 26;
            float y = (float)(kPalGridY - syOff) + (idx / 8) * 26;
            Pen pen(Color(255, gray, gray, gray), 3);
            g.DrawRectangle(&pen, RectF(x - 1, y - 1, 26, 26));
        };
        frame(g_palHover, 200);
        frame(g_palSel, 150);
        // Palette List 18x18 pitch20、viewport 高311、列高28/48
        int totalH = g_palList.empty() ? 0 : palListRowTop((int)g_palList.size());
        g_palListScroll = std::max(0, std::min(g_palListScroll, std::max(0, totalH - kPalListH)));
        Region listClip(RectF(panelX + kPalListX - 4, (float)(kPalListY - syOff), 291, (float)kPalListH)); // 寬=捲軸+264+10
        g.SetClip(&listClip);
        for (size_t row = 0; row < g_palList.size(); ++row) {
            float ry = (float)(kPalListY - syOff + palListRowTop((int)row) - g_palListScroll);
            if (ry > kPalListY - syOff + kPalListH || ry + 48 < kPalListY - syOff) continue;
            auto& entry = g_palList[row];
            for (size_t i = 0; i < entry.size() && i < 24; ++i) {
                vec::Color c = entry[i];
                float x = panelX + kPalListX + 1 + (i % 12) * 20;
                float y = ry + 5 + (i / 12) * 20;
                drawCheckerboard(g, RectF(x, y, 18, 18));
                SolidBrush b(Color(c.a, c.r, c.g, c.b));
                g.FillRectangle(&b, RectF(x, y, 18, 18));
                Pen edge(Color(255, 170, 178, 190));
                g.DrawRectangle(&edge, RectF(x, y, 18, 18));
            }
            auto rowFrame = [&](int selRow, int gray) {
                if ((int)row != selRow) return;
                Pen pen(Color(255, gray, gray, gray), 5);
                g.DrawRectangle(&pen, RectF(panelX + kPalListX - 2, ry + 2, 244, 24));
            };
            rowFrame(g_palListHover, 200);
            rowFrame(g_palListSel, 150);
            // audit5 推薦雙箭頭：score<0.5f（自製圖形，不用原廠 pixmap）
            if (row < g_palListScore.size() && g_palListScore[row] < 0.5f) {
                Pen arrow(Color(255, 40, 160, 40), 3);
                float ax = panelX + kPalListX + 248, ay = ry + 7;
                for (int a = 0; a < 2; ++a) {
                    g.DrawLine(&arrow, ax + a * 10, ay, ax + 8 + a * 10, ay + 7);
                    g.DrawLine(&arrow, ax + 8 + a * 10, ay + 7, ax + a * 10, ay + 14);
                }
            }
        }
        g.ResetClip();
        Pen listEdge(Color(255, 140, 140, 140));
        g.DrawRectangle(&listEdge, RectF(panelX + kPalListX - 4, (float)(kPalListY - syOff), 291, (float)kPalListH));
    }

    // 左側預覽區（證據：MainView grid margins 5、棋盤格填滿 viewport 不隨 zoom）
    int pw = (int)panelX, ph = rc.bottom - 24;
    int batchCnt = (g_page == 3 && g_extra == 2 && g_batchList)
        ? (int)SendMessageW(g_batchList, LB_GETCOUNT, 0, 0) : 0;
    if (batchCnt > 0) { // audit10 批次縮圖牆(help:主顯示區縮圖;objdump格120/圖100x100@10,10/檔名y110寬120/字10)
        SolidBrush whiteBg(Color(255, 245, 245, 245));
        g.FillRectangle(&whiteBg, 0, 0, pw, ph);
        static std::vector<std::pair<std::wstring, Bitmap*>> thumbCache; // nullptr=broken
        int cols = std::max(1, pw / 120);
        Font nameFont(&family, 10, FontStyleRegular, UnitPixel);
        SolidBrush nameBrush(Color(255, 0, 0, 0));
        StringFormat center; center.SetAlignment(StringAlignmentCenter);
        for (int i = 0; i < batchCnt; ++i) {
            int len = (int)SendMessageW(g_batchList, LB_GETTEXTLEN, i, 0);
            std::vector<wchar_t> buf(len + 1, 0);
            SendMessageW(g_batchList, LB_GETTEXT, i, (LPARAM)buf.data());
            std::wstring path = buf.data();
            Bitmap* thumb = nullptr; bool cached = false;
            for (auto& kv : thumbCache) if (kv.first == path) { thumb = kv.second; cached = true; break; }
            if (!cached) {
                Bitmap* full = Bitmap::FromFile(path.c_str());
                if (full && full->GetLastStatus() == Ok)
                    thumb = (Bitmap*)full->GetThumbnailImage(100, 100, nullptr, nullptr);
                delete full;
                if (thumb && thumb->GetLastStatus() != Ok) { delete thumb; thumb = nullptr; }
                thumbCache.push_back({path, thumb});
            }
            float cx = (float)(i % cols) * 120, cy = (float)(i / cols) * 162;
            if (cy > ph) break;
            SolidBrush cellBg(Color(255, 255, 255, 255)); Pen cellEdge(Color(255, 140, 140, 140));
            g.FillRectangle(&cellBg, RectF(cx + 4, cy + 4, 112, 154));
            g.DrawRectangle(&cellEdge, RectF(cx + 4, cy + 4, 112, 154));
            if (thumb) {
                float tw = (float)thumb->GetWidth(), th = (float)thumb->GetHeight();
                float sc = std::min(100.0f / tw, 100.0f / th); if (sc > 1) sc = 1;
                g.DrawImage(thumb, RectF(cx + 10 + (100 - tw * sc) / 2, cy + 10 + (100 - th * sc) / 2, tw * sc, th * sc));
            } else { // brokenThumbnail證據:自繪破圖標記
                Pen xp(Color(255, 180, 60, 60), 3);
                g.DrawLine(&xp, cx + 35, cy + 35, cx + 85, cy + 85);
                g.DrawLine(&xp, cx + 85, cy + 35, cx + 35, cy + 85);
                g.DrawString(L"無法載入", -1, &nameFont, RectF(cx, cy + 88, 120, 14), &center, &nameBrush);
            }
            std::wstring name = path.substr(path.find_last_of(L"\\/") + 1);
            g.DrawString(name.c_str(), -1, &nameFont, RectF(cx, cy + 110, 120, 40), &center, &nameBrush);
        }
    } else if (!g_hasImage) {
        SolidBrush whiteBg(Color(255, 245, 245, 245)); // audit8 central_widget rgb(245,245,245)
        g.FillRectangle(&whiteBg, 0, 0, pw, ph);
        // 拖放虛線框置中 + 36px #bebebe 文字（證據）
        float bw = 450, bh = 380;
        float bx = (pw - bw) / 2, by = (ph - bh) / 2;
        Pen dash(Color(255, 190, 190, 190), 3);
        dash.SetDashStyle(DashStyleDash);
        GraphicsPath dp;
        float r = 24;
        dp.AddArc(bx, by, r*2, r*2, 180, 90);
        dp.AddArc(bx+bw-r*2, by, r*2, r*2, 270, 90);
        dp.AddArc(bx+bw-r*2, by+bh-r*2, r*2, r*2, 0, 90);
        dp.AddArc(bx, by+bh-r*2, r*2, r*2, 90, 90);
        dp.CloseFigure();
        g.DrawPath(&dash, &dp);
        Font big(&family, 36, FontStyleRegular, UnitPixel);
        SolidBrush hint(Color(255, 190, 190, 190));
        StringFormat center;
        center.SetAlignment(StringAlignmentCenter);
        g.DrawString(L"把圖片拖放到\n這裡", -1, &big,
                     RectF(bx, by + 196, bw, 90), &center, &hint);
    } else {
        bool vectorSide = g_view == 1 || (g_view == 2 && g_hasResult);
        drawPreview(g, RectF(0, 0, (float)pw, (float)ph), vectorSide);
    }
    // audit17A floating_toolbar兩variant歸屬(objdump caller):方向/recenter/fitzoom
    // 工具列=transparent/border none(0x14005bce0兩caller);zoom/圖層=180/border140/radius6
    if (g_hasImage) {
        SolidBrush tb(Color(255, 180, 180, 180));
        Pen tbEdge(Color(255, 140, 140, 140));
        int navY = rc.bottom / 2 - 126;
        // audit9 grid margin5+frame margins2/5：zoom框/圖層框分開;導覽框透明不繪
        fillRoundRect(g, RectF(39.5f, (float)navY + 97.5f, 40, 159), 6, &tb, &tbEdge); // audit18A floating_toolbar border pen內縮
        fillRoundRect(g, RectF(5.5f, (float)rc.bottom - 24 - 5 - 28 * 4 - 4.5f, 87, 28 * 4 + 6), 6, &tb, &tbEdge); // audit18A 同上
    }
    // 狀態列（證據：左資訊、右 zoom% + 版本，padded margin 5）
    {
        SolidBrush sb(Color(255, 240, 240, 240)); // QStatusBar rgb(240,240,240)
        g.FillRectangle(&sb, 0, rc.bottom - 24, rc.right, 24);
        Font sf(&family, 13, FontStyleRegular, UnitPixel);
        SolidBrush st(Color(255, 0, 0, 0));
        Pen sbEdge(Color(255, 140, 140, 140));
        g.DrawLine(&sbEdge, 0.0f, rc.bottom - 23.5f, (float)rc.right, rc.bottom - 23.5f); // audit18A QStatusBar border-top在24高box內
        wchar_t info[256] = {};
        if (g_hasImage)
            wsprintfW(info, L"%d x %d 像素", g_image.width, g_image.height);
        g.DrawString(info, -1, &sf, PointF(5, (float)rc.bottom - 20), &st);
        wchar_t right[128] = {};
        wsprintfW(right, L"%d%%    v1.0", (int)(g_zoom * 100 + 0.5));
        StringFormat rf; rf.SetAlignment(StringAlignmentFar);
        g.DrawString(right, -1, &sf, RectF(0, (float)rc.bottom - 20, (float)rc.right - 5, 20), &rf, &st);
    }

    // 底部導覽列分隔線
    Pen footerEdge(Color(255, 195, 203, 214));
    g.DrawLine(&footerEdge, panelX, rc.bottom - kFooterH, rc.right, rc.bottom - kFooterH);

    BitBlt(hdc, 0, 0, rc.right, rc.bottom, mem, 0, 0, SRCCOPY);
    SelectObject(mem, oldBmp);
    DeleteObject(bmp);
    DeleteDC(mem);
}


// ===== audit8 stylesheet owner-draw（原版 exe stylesheet 字串證據，逐控件可套用部分）=====
// QPushButton/CustomToolButton/WizardButton 共通狀態機：
// 預設漸層 245->200、border1 rgb(140,140,140)、padding3；checked 橘色（CSS orange=255,165,0）；
// hover/focus !checked 漸層 255->190、border2 橘/綠（CSS green=0,128,0）、padding2；
// pressed checked 橘+border2/140；pressed !checked 漸層反轉 200->245+border2/140；
// pressed padding 3,3,1,1 使內容右下移 1px。無 :disabled 規則：背景照常、文字灰（Qt 預設）。
void fillRoundRect(Graphics& g, const RectF& fr, float rad, Brush* brush, Pen* pen) {
    GraphicsPath path;
    float d = rad * 2;
    path.AddArc(fr.X, fr.Y, d, d, 180, 90);
    path.AddArc(fr.X + fr.Width - d, fr.Y, d, d, 270, 90);
    path.AddArc(fr.X + fr.Width - d, fr.Y + fr.Height - d, d, d, 0, 90);
    path.AddArc(fr.X, fr.Y + fr.Height - d, d, d, 90, 90);
    path.CloseFigure();
    if (brush) g.FillPath(brush, &path);
    if (pen) g.DrawPath(pen, &path);
}
// audit11A 四角不同半徑(toggle_groupbox TL0/TR10/BR10/BL10、title expanded上5下0)
void fillRoundRect4(Graphics& g, const RectF& fr, float tl, float tr, float br, float bl,
                    Brush* brush, Pen* pen) {
    GraphicsPath path;
    auto arc = [&](float x, float y, float rad, float start, float cx, float cy) {
        if (rad > 0) path.AddArc(x, y, rad * 2, rad * 2, start, 90);
        else path.AddLine(cx, cy, cx, cy);
    };
    arc(fr.X, fr.Y, tl, 180, fr.X, fr.Y);
    arc(fr.X + fr.Width - tr * 2, fr.Y, tr, 270, fr.X + fr.Width, fr.Y);
    arc(fr.X + fr.Width - br * 2, fr.Y + fr.Height - br * 2, br, 0, fr.X + fr.Width, fr.Y + fr.Height);
    arc(fr.X, fr.Y + fr.Height - bl * 2, bl, 90, fr.X, fr.Y + fr.Height);
    path.CloseFigure();
    if (brush) g.FillPath(brush, &path);
    if (pen) g.DrawPath(pen, &path);
}
// 回傳內容位移（pressed +1）
int drawButtonFace(Graphics& g, const RectF& fr, float rad, bool checked, bool pressed,
                   bool hot, bool foc, bool disabled,
                   bool selected = false, bool recommended = false,
                   float radBot = -1, Color pressedBorder = Color(255,140,140,140)) {
    Color top(255,245,245,245), bot(255,200,200,200);
    if (recommended) top = Color(255,201,221,255);
    if (selected) bot = Color(255,207,255,207);
    if (checked && !selected && !recommended) { top = bot = Color(255,255,165,0); }
    Color borderC(255,140,140,140); float borderW = 1;
    int shift = 0;
    // audit11A stylesheet僅:hover:pressed(:checked/!checked)與:focus:pressed:!checked;
    // 純pressed(滑出/checked+focus)無規則,維持checked/預設面
    if (!disabled && pressed && (hot || (foc && !checked))) {
        borderW = 2; shift = 1; borderC = pressedBorder;
        if (checked) { top = bot = Color(255,255,165,0); }
        else { top = Color(255,200,200,200); bot = Color(255,245,245,245); }
    } else if (!disabled && !checked && (hot || foc)) {
        // audit16A WizardButton[selected/recommended]規則字串序後於base:hover,
        // hover/focus保留綠/藍調僅換邊框色(優先序推定,見audit16)
        if (!selected && !recommended) { top = Color(255,255,255,255); bot = Color(255,190,190,190); }
        borderW = 2; borderC = hot ? Color(255,255,165,0) : Color(255,0,128,0);
    }
    LinearGradientBrush bg(RectF(fr.X, fr.Y, fr.Width, fr.Height + 1), top, bot,
                           LinearGradientModeVertical);
    Pen pen(borderC, borderW);
    // audit17A GDI+ pen以路徑為中心:fr為控件寬-1,內縮borderW/2並補回1,
    // 使border-width1/2全在控件內可見(Qt border在box內,原左/上被裁半)
    RectF pr(fr.X + borderW / 2, fr.Y + borderW / 2,
             fr.Width + 1 - borderW, fr.Height + 1 - borderW);
    if (radBot >= 0) fillRoundRect4(g, pr, rad, rad, radBot, radBot, &bg, &pen);
    else fillRoundRect(g, pr, rad, &bg, &pen);
    return shift;
}
bool ctrlHot(HWND c, UINT itemState) {
    return (itemState & ODS_HOTLIGHT) || GetPropW(c, L"audit8hot") != nullptr;
}
void drawSmallButton(HDC hdc, HWND c, const RECT& r, UINT itemState) {
    Graphics g(hdc);
    g.SetSmoothingMode(SmoothingModeAntiAlias);
    int cid = GetDlgCtrlID(c);
    bool checked = SendMessageW(c, BM_GETCHECK, 0, 0) == BST_CHECKED;
    bool pressed = (itemState & ODS_SELECTED) != 0;
    bool disabled = (itemState & ODS_DISABLED) != 0 || !IsWindowEnabled(c);
    bool hot = ctrlHot(c, itemState), foc = (itemState & ODS_FOCUS) != 0;
    if ((cid >= IDC_NAV0 && cid <= IDC_NAV5) || (cid >= 213 && cid <= 215)) foc = false; // audit20A focusPolicy=0(NoFocus):Win32點擊焦點不得畫:focus面
    // audit11A MRU清單列:even226/odd214、padding-left4、無邊框(stylesheet絕對證據)
    if (cid >= 850 && cid < 850 + 48) { // audit12A +批次清單列
        // audit13A 列形態深挖(objdump絕對證據):LabelLink ctor type0=is_icon(34x34白底
        // 藍框,highlighted棕框)/type1=文字連結(<u>底線,藍字,highlighted棕字+bg226);
        // Recent Images列=HBox[icon34, VBox[檔名連結, margin-left5副標]] spacing5;
        // Recent Basic列=type1連結;Recent Dirs列=elided標籤+Browse鈕+開夾圖示鈕;
        // 空清單=<i>No items in list</i>斜體。副標原為設定摘要,此處以目錄路徑代(部分)
        int list = (cid - 850) / 12, row = (cid - 850) % 12;
        int n = mruCount(list);
        bool empty = n == 0, clearRow = !empty && row >= std::min(n, 10);
        bool linkRow = (list == 1 || list == 2) && !empty && !clearRow && !disabled;
        // audit15A LabelLink[is_icon=false][highlighted] bg226僅文字連結列(list2);
        // list1列底維持is_even 226/214,檔名連結區另繪226
        int bgv = (list == 2 && linkRow && hot) ? 226 : (row % 2 == 0) ? 226 : 214;
        SolidBrush rowBg(Color(255, bgv, bgv, bgv));
        g.FillRectangle(&rowBg, RectF((float)r.left, (float)r.top,
                                      (float)(r.right - r.left), (float)(r.bottom - r.top)));
        wchar_t rt[512] = {}; GetWindowTextW(c, rt, 512);
        HFONT rf = (HFONT)SendMessageW(c, WM_GETFONT, 0, 0);
        static HFONT underlineFont = nullptr, italicFont = nullptr;
        if (rf && !underlineFont) {
            LOGFONTW lf{}; GetObjectW(rf, sizeof(lf), &lf);
            lf.lfUnderline = TRUE; underlineFont = CreateFontIndirectW(&lf);
            lf.lfUnderline = FALSE; lf.lfItalic = TRUE;
            italicFont = CreateFontIndirectW(&lf);
        }
        SetBkMode(hdc, TRANSPARENT);
        auto drawText = [&](const std::wstring& t, RECT rr, HFONT f, COLORREF col) {
            HGDIOBJ o = f ? SelectObject(hdc, f) : nullptr;
            SetTextColor(hdc, col);
            DrawTextW(hdc, t.c_str(), -1, &rr,
                      DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_END_ELLIPSIS | DT_NOPREFIX); // audit17A 路徑/選項&非mnemonic
            if (o) SelectObject(hdc, o);
        };
        COLORREF linkCol = hot ? RGB(165, 42, 42) : RGB(0, 0, 255); // brown/blue
        if (list == 1 && !empty && !clearRow) {
            RectF icon((float)r.left, (float)r.top + 1, 34, 34);
            SolidBrush white(Color(255, 255, 255, 255));
            g.FillRectangle(&white, icon);
            Pen iconEdge(hot && !disabled ? Color(255, 165, 42, 42)
                                          : Color(255, 0, 0, 255));
            g.DrawRectangle(&iconEdge, RectF(icon.X + 0.5f, icon.Y + 0.5f, icon.Width - 1, icon.Height - 1)); // audit18A LabelLink icon border pen內縮,34x34不溢
            // 自繪圖片圖示(不用原廠縮圖/圖示):太陽+山形
            SolidBrush sun(Color(255, 255, 180, 0));
            g.FillEllipse(&sun, RectF(icon.X + 21, icon.Y + 5, 8, 8));
            PointF mtn[4] = {{icon.X + 4, icon.Y + 28}, {icon.X + 14, icon.Y + 14},
                             {icon.X + 21, icon.Y + 22}, {icon.X + 30, icon.Y + 28}};
            SolidBrush mtnB(Color(255, 90, 160, 90));
            g.FillPolygon(&mtnB, mtn, 4);
            std::wstring path = rt;
            size_t sl = path.find_last_of(L"\\/");
            std::wstring name = sl == std::wstring::npos ? path : path.substr(sl + 1);
            std::wstring dir = sl == std::wstring::npos ? L"" : path.substr(0, sl);
            int tx = r.left + 34 + 5; // spacing5
            if (hot && !disabled) { SolidBrush hb(Color(255,226,226,226)); // audit15A
                g.FillRectangle(&hb, RectF((float)tx, (float)r.top + 1, (float)(r.right - 4 - tx), 18)); }
            drawText(name, RECT{tx, r.top + 1, r.right - 4, r.top + 19},
                     underlineFont, disabled ? RGB(128,128,128) : linkCol);
            drawText(dir, RECT{tx + 5, r.top + 18, r.right - 4, r.bottom - 1},
                     rf, disabled ? RGB(128,128,128) : RGB(0,0,0)); // margin-left5
        } else if (list == 2 && !empty && !clearRow) {
            drawText(rt, RECT{r.left + 4, r.top, r.right - 4, r.bottom},
                     underlineFont, disabled ? RGB(128,128,128) : linkCol);
        } else if ((list == 0 || list == 3) && !empty && !clearRow) {
            drawText(rt, RECT{r.left + 4, r.top, r.right - 91, r.bottom},
                     rf, disabled ? RGB(128,128,128) : RGB(0,0,0));
            // audit15A DirBrowse:Browse minWidth60+spacing1+開夾鈕26寬(高受列高24限22,推定)
            RectF bb((float)r.right - 87, (float)r.top + 1, 60, 22);
            // audit18A DirBrowse Browse=menu_tool_button:padding-left3+border1=4
            // (pressed border2=5),indicator 8x8 right4 origin padding,pressed top/left+1
            drawButtonFace(g, bb, 4, false, pressed, hot, false, disabled, false, false, -1.0f, Color(255,143,143,145)); // audit19A menu_tool:hover:pressed border#8f8f91(stylesheet絕對證據,原140)
            drawText(L"瀏覽", RECT{(int)bb.X + 4 + (pressed && hot ? 1 : 0), (int)bb.Y,
                                   (int)(bb.X + bb.Width) - 8, (int)(bb.Y + bb.Height)}, // audit19A 內容右=外寬61-(border1+padR8)
                     rf, disabled ? RGB(128,128,128) : RGB(0,0,0));
            { float icx = bb.X + bb.Width - 8 + (pressed ? 1 : 0); // audit20A ::menu-indicator:pressed無:hover限定(面/文字仍hover:pressed)
              float icy = bb.Y + bb.Height / 2 + (pressed ? 1 : 0);
              PointF ip[3] = {{icx - 4, icy - 2}, {icx + 4, icy - 2}, {icx, icy + 3}};
              SolidBrush ib(disabled ? Color(255,128,128,128) : Color(255,60,60,60));
              g.FillPolygon(&ib, ip, 3); }
            float fx = (float)r.right - 25, fy = (float)r.top + 4; // audit15A 開夾區26寬內置中24圖示
            SolidBrush folder(Color(255, 240, 200, 90));
            g.FillRectangle(&folder, RectF(fx, fy + 3, 24, 14));
            g.FillRectangle(&folder, RectF(fx, fy, 11, 5));
            Pen fEdge(Color(255, 180, 140, 60));
            g.DrawRectangle(&fEdge, RectF(fx, fy + 3, 24, 14));
        } else {
            drawText(rt, RECT{r.left + 4, r.top, r.right - 4, r.bottom},
                     empty ? italicFont : rf,
                     disabled ? RGB(128,128,128) : RGB(0,0,0));
        }
        return;
    }
    // control_flow_button radius10；toggle_groupbox_title expanded上5下0/收合5；其餘 radius4
    bool toggleTitle = cid == IDC_RECENT_DIRS || cid == IDC_RECENT_FILES ||
                       cid == IDC_RECENT_BASIC || cid == IDC_SAVED_ADV || cid == 222 ||
                       cid == 496; // audit15A Bitmap&Export同toggle_groupbox_title
    bool expanded = (cid == IDC_RECENT_DIRS && g_mruOpen[0]) ||
                    (cid == IDC_RECENT_FILES && g_mruOpen[1]) ||
                    (cid == IDC_RECENT_BASIC && g_mruOpen[2]) ||
                    (cid == 222 && g_mruOpen[3]) ||
                    (cid == 496 && g_bmpExpOpen[g_exportFromAdv ? 1 : 0]); // audit15A expanded上5下0
    float rad = (cid == IDC_START_PAGE || cid == IDC_BACK || cid == IDC_NEXT) ? 10.0f
        : toggleTitle ? 5.0f : 4.0f;
    RectF fr((float)r.left, (float)r.top, (float)(r.right - r.left - 1),
             (float)(r.bottom - r.top - 1));
    // audit17A menu_tool/more_options stylesheet無:focus/:focus:pressed規則,
    // 僅:hover與:hover:pressed;原通用foc綠框/pressed反轉為錯誤
    wchar_t preText[256] = {}; GetWindowTextW(c, preText, 256);
    bool menuTool = cid == IDC_MORE_OPTIONS || wcsncmp(preText, L"\u700f\u89bd", 2) == 0; // audit19A 瀏覽(&W)/(&O)同menu_tool,原全等比對漏indicator/padR8/pressed邊框
    // audit11A more_options_button:hover:pressed border#8f8f91(異於一般140)
    int shift = drawButtonFace(g, fr, rad, checked, pressed, hot,
        menuTool ? false : foc, disabled,
        false, false, expanded ? 0.0f : -1.0f,
        menuTool ? Color(255,143,143,145) : Color(255,140,140,140)); // audit19A menu_tool/more_options:hover:pressed border#8f8f91
    wchar_t text[256] = {};
    GetWindowTextW(c, text, 256);
    bool leftAlign = cid == IDC_RECENT_DIRS || cid == IDC_RECENT_FILES ||
                     cid == IDC_RECENT_BASIC || cid == IDC_SAVED_ADV || cid == 222 || cid == 496 ||
                     cid == IDC_START_PAGE || cid == IDC_BACK || cid == IDC_NEXT; // audit9 control_flow/toggle text-align:left
    bool floatingIcon = cid >= IDC_NAV0 && cid <= IDC_NAV5; // floating_icon_button padding1
    bool floatingLayer = cid == IDC_LAYER_BMP || cid == IDC_LAYER_FILL || cid == IDC_LAYER_SEG;
    // audit15A 內容框=border+padding(stylesheet絕對證據,原少算border1px):
    // 一般/ layer:預設x4右-4,hover border2+pad2同,pressed x5右-3(shift1);
    // floating_icon pad1:hover x3右-3,pressed x3右-2;more_options右-15+shift
    if (floatingLayer) leftAlign = true;
    int contentL, contentR;
    if (floatingIcon) {
        bool hoverState = !disabled && (hot || foc) && !checked;
        contentL = (shift || hoverState) ? 3 : 2;
        contentR = (hoverState && !shift) ? 3 : 2;
        shift = 0; // floating_icon pressed內容x同hover,不再位移
    } else if (cid == IDC_MORE_OPTIONS) {
        contentL = 4 + shift; contentR = 15 - shift; shift = 0;
    } else if (menuTool) { // audit17A menu_tool padding-right8:內容右-9,pressed右-8
        contentL = 4 + shift; contentR = 9 - shift; shift = 0;
    } else {
        contentL = 4 + shift; contentR = 4 - shift;
    }
    // audit16A floating_layer pressed padding-top1/bottom0+border2:內容中心位移0.5px取0,
    // 原通用shift1過移;floating_icon同理已歸零,一般/more/menu pressed中心+1維持
    int shiftY = floatingLayer ? 0 : shift;
    RECT tr{r.left + contentL, r.top + shiftY, r.right - contentR, r.bottom + shiftY};
    HFONT font = (HFONT)SendMessageW(c, WM_GETFONT, 0, 0);
    HGDIOBJ oldFont = font ? SelectObject(hdc, font) : nullptr;
    SetBkMode(hdc, TRANSPARENT);
    SetTextColor(hdc, disabled ? RGB(128,128,128) : RGB(0,0,0));
    bool navBtn = cid == IDC_START_PAGE || cid == IDC_BACK || cid == IDC_NEXT;
    if (navBtn || cid == IDC_HELPBTN || cid == 204 || cid == 205) { // gui-fix:Eye Dropper/Select Color圖示(colorpicker/palette_picker證據,自繪)
        // gui-fix:control_flow圖示證據 player_start/1leftarrow/1rightarrow,Help=question_mark;
        // 自繪藍三角/?圓,圖示+文字整組置中(截圖對照;stylesheet text-align:left+前導空格字串)
        std::wstring label;
        for (const wchar_t* q = text; *q; ++q) if (*q != L'&') label += *q;
        SIZE ts{}; GetTextExtentPoint32W(hdc, label.c_str(), (int)label.size(), &ts);
        float iconW = cid == IDC_HELPBTN ? 20.0f : cid == IDC_START_PAGE ? 22.0f : (cid == 204 || cid == 205) ? 18.0f : 16.0f;
        float gx = (r.left + r.right - iconW - 6 - ts.cx) / 2.0f + shift;
        float cy = (r.top + r.bottom) / 2.0f + shiftY;
        Color ic = disabled ? Color(255,160,160,160) : Color(255,25,110,190);
        SolidBrush ib(ic);
        auto tri = [&](float x, float dir) {
            PointF pts[3] = {{x, cy - 9}, {x, cy + 9}, {x + dir * 13, cy}};
            if (dir < 0) { pts[0] = {x + 13, cy - 9}; pts[1] = {x + 13, cy + 9}; pts[2] = {x, cy}; }
            g.FillPolygon(&ib, pts, 3);
        };
        if (cid == IDC_HELPBTN) {
            g.FillEllipse(&ib, RectF(gx, cy - 10, 20, 20));
            FontFamily ff(L"Microsoft JhengHei");
            Font qf(&ff, 15, FontStyleBold, UnitPixel);
            SolidBrush wb(Color(255,255,255,255));
            StringFormat sf; sf.SetAlignment(StringAlignmentCenter);
            g.DrawString(L"?", -1, &qf, RectF(gx, cy - 10, 20, 20), &sf, &wb);
        } else if (cid == 204) { // 自繪滴管:斜管+尖端
            Pen pipe(Color(255,60,60,60), 4);
            g.DrawLine(&pipe, gx + 15, cy - 9, gx + 5, cy + 5);
            SolidBrush tip(Color(255,40,160,80));
            PointF tp[3] = {{gx + 2, cy + 10}, {gx + 8, cy + 3}, {gx + 11, cy + 9}};
            g.FillPolygon(&tip, tp, 3);
            g.FillEllipse(&ib, RectF(gx + 12, cy - 12, 7, 7));
        } else if (cid == 205) { // 自繪彩虹色票
            Color cols[4] = {Color(255,230,60,60), Color(255,255,180,0),
                             Color(255,60,180,80), Color(255,60,120,230)};
            for (int k = 0; k < 4; ++k) {
                SolidBrush cb(cols[k]);
                g.FillRectangle(&cb, RectF(gx + k * 4.5f, cy - 8, 4.5f, 16));
            }
        } else if (cid == IDC_START_PAGE) {
            g.FillRectangle(&ib, RectF(gx, cy - 9, 4, 18));
            tri(gx + 6, -1);
        } else if (cid == IDC_BACK) tri(gx, -1);
        else tri(gx, 1);
        RECT lr{(int)(gx + iconW + 6), r.top + shiftY, r.right, r.bottom + shiftY};
        DrawTextW(hdc, label.c_str(), -1, &lr, DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_NOPREFIX);
    } else {
        DrawTextW(hdc, text, -1, &tr, DT_SINGLELINE | DT_VCENTER | DT_END_ELLIPSIS |
                  (leftAlign ? DT_LEFT : DT_CENTER));
    }
    if (oldFont) SelectObject(hdc, oldFont);
    if (menuTool && cid != IDC_MORE_OPTIONS) { // audit18A menu_tool indicator 8x8 right4 origin padding;pressed top/left+1
        float cx = (float)r.right - 9 + (pressed ? 1 : 0); // audit19A origin padding中心W-9;audit20A :pressed無:hover限定
        float cy = (r.top + r.bottom) / 2.0f + (pressed ? 1 : 0);
        PointF pts[3] = {{cx - 4, cy - 2}, {cx + 4, cy - 2}, {cx, cy + 3}};
        SolidBrush b(disabled ? Color(255,128,128,128) : Color(255,60,60,60));
        g.FillPolygon(&b, pts, 3);
    }
    if (cid == IDC_MORE_OPTIONS) { // menu-indicator 8x8、right8（自繪三角，不用原廠圖）
        float cx = (float)r.right - 12, cy = (r.top + r.bottom) / 2.0f; // audit10 more indicator:open不位移
        PointF pts[3] = {{cx - 4, cy - 2}, {cx + 4, cy - 2}, {cx, cy + 3}};
        SolidBrush b(disabled ? Color(255,128,128,128) : Color(255,60,60,60));
        g.FillPolygon(&b, pts, 3);
    }
}
LRESULT CALLBACK hoverProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR, DWORD_PTR) {
    // audit12A LabelLink ctor QCursor(PointingHand=13)絕對證據:目前調色盤連結(id843)手形游標
    // audit13A 同證據擴及Recent Images/Basic連結列(type0/1 LabelLink,僅資料列)
    int cursorId = GetDlgCtrlID(hwnd);
    bool mruLink = cursorId >= 862 && cursorId < 886 &&
        ((cursorId - 850) % 12) < std::min(mruCount((cursorId - 850) / 12), 10);
    if (msg == WM_SETCURSOR && (cursorId == 843 || mruLink)) {
        SetCursor(LoadCursorW(nullptr, IDC_HAND));
        return TRUE;
    }
    if (msg == WM_MOUSEMOVE) {
        TRACKMOUSEEVENT tme{sizeof(tme), TME_LEAVE, hwnd, 0};
        TrackMouseEvent(&tme);
        if (!GetPropW(hwnd, L"audit8hot")) {
            SetPropW(hwnd, L"audit8hot", (HANDLE)1);
            InvalidateRect(hwnd, nullptr, FALSE);
        }
    } else if (msg == WM_MOUSELEAVE) {
        RemovePropW(hwnd, L"audit8hot");
        InvalidateRect(hwnd, nullptr, FALSE);
    }
    return DefSubclassProc(hwnd, msg, wp, lp);
}
// audit15A directory_browse_label border 1px rgb(140,140,140)(stylesheet絕對證據):
// DirBrowse EDIT以NCPAINT重繪邊框色,文字/游標/選取維持原生EDIT
LRESULT CALLBACK editBorderProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR, DWORD_PTR) {
    if (msg == WM_NCPAINT) {
        LRESULT r = DefSubclassProc(hwnd, msg, wp, lp);
        HDC hdc = GetWindowDC(hwnd);
        if (hdc) {
            RECT rc; GetWindowRect(hwnd, &rc);
            HPEN pen = CreatePen(PS_SOLID, 1, RGB(140, 140, 140));
            HGDIOBJ oldPen = SelectObject(hdc, pen);
            HGDIOBJ oldBrush = SelectObject(hdc, GetStockObject(NULL_BRUSH));
            Rectangle(hdc, 0, 0, rc.right - rc.left - 1, rc.bottom - rc.top - 1); // audit19A GDI Rectangle右/下排除,原W/H使右下邊框落在窗外被裁
            SelectObject(hdc, oldBrush); SelectObject(hdc, oldPen);
            DeleteObject(pen); ReleaseDC(hwnd, hdc);
        }
        return r;
    }
    if (msg == WM_SETFOCUS || msg == WM_KILLFOCUS)
        RedrawWindow(hwnd, nullptr, nullptr, RDW_FRAME | RDW_INVALIDATE);
    return DefSubclassProc(hwnd, msg, wp, lp);
}
// menu_tool_button 形態：下拉以自繪按鈕面呈現（padding-right8、indicator 8x8 right4）；
// 彈出清單本身 stylesheet 無規則，維持原生。
LRESULT CALLBACK comboProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR, DWORD_PTR) {
    if (msg == WM_MOUSEMOVE) {
        TRACKMOUSEEVENT tme{sizeof(tme), TME_LEAVE, hwnd, 0};
        TrackMouseEvent(&tme);
        if (!GetPropW(hwnd, L"audit8hot")) {
            SetPropW(hwnd, L"audit8hot", (HANDLE)1);
            InvalidateRect(hwnd, nullptr, FALSE);
        }
    } else if (msg == WM_MOUSELEAVE) {
        RemovePropW(hwnd, L"audit8hot");
        InvalidateRect(hwnd, nullptr, FALSE);
    } else if (msg == WM_SETFOCUS || msg == WM_KILLFOCUS) {
        InvalidateRect(hwnd, nullptr, FALSE);
    } else if (msg == WM_ERASEBKGND) {
        return 1;
    } else if (msg == WM_PAINT) {
        PAINTSTRUCT ps; HDC hdc = BeginPaint(hwnd, &ps);
        RECT r; GetClientRect(hwnd, &r);
        Graphics g(hdc);
        g.SetSmoothingMode(SmoothingModeAntiAlias);
        bool dropped = SendMessageW(hwnd, CB_GETDROPPEDSTATE, 0, 0) != 0;
        bool disabled = !IsWindowEnabled(hwnd);
        RectF fr(0, 0, (float)(r.right - 1), (float)(r.bottom - 1));
        bool hot = GetPropW(hwnd, L"audit8hot") != nullptr;
        // audit11A menu_tool_button:hover:pressed border#8f8f91(異於一般140)
        // audit17A menu_tool無:focus規則,焦點不換面;pressed僅hover:pressed
        int shift = drawButtonFace(g, fr, 4, false, dropped, hot,
                                   false, disabled, false, false, -1,
                                   Color(255,143,143,145));
        int sel = (int)SendMessageW(hwnd, CB_GETCURSEL, 0, 0);
        wchar_t text[256] = {};
        if (sel >= 0) SendMessageW(hwnd, CB_GETLBTEXT, sel, (LPARAM)text);
        // audit15A menu_tool內容框=border+padding:預設/hover x4右-9,pressed x5右-8
        RECT tr{4 + shift, shift, r.right - 9 + shift, r.bottom + shift};
        HFONT font = (HFONT)SendMessageW(hwnd, WM_GETFONT, 0, 0);
        HGDIOBJ oldFont = font ? SelectObject(hdc, font) : nullptr;
        SetBkMode(hdc, TRANSPARENT);
        SetTextColor(hdc, disabled ? RGB(128,128,128) : RGB(0,0,0));
        DrawTextW(hdc, text, -1, &tr, DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_END_ELLIPSIS | DT_NOPREFIX); // audit17A 路徑/選項&非mnemonic
        if (oldFont) SelectObject(hdc, oldFont);
        // audit11A menu-indicator 8x8 right4;pressed/open top1 left1
        float cx = (float)r.right - 9 + (dropped ? 1 : 0), cy = r.bottom / 2.0f + (dropped ? 1 : 0); // audit19A origin padding同上
        PointF pts[3] = {{cx - 4, cy - 2}, {cx + 4, cy - 2}, {cx, cy + 3}};
        SolidBrush b(disabled ? Color(255,128,128,128) : Color(255,60,60,60));
        g.FillPolygon(&b, pts, 3);
        EndPaint(hwnd, &ps);
        return 0;
    }
    return DefSubclassProc(hwnd, msg, wp, lp);
}

// audit11A QSlider#zoom_slider stylesheet自繪:groove寬3 border#999999漸層#B1B1B1->#c4c4c4
// margins上下3左右12;margin4;handle高14 radius6漸層#b4b4b4->#8f8f8f border#5c5c5c
// margins上下-2左右-8;hover border2橘高12;hover:pressed還原border1高14
LRESULT CALLBACK zoomProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR, DWORD_PTR) {
    if (msg == WM_MOUSEMOVE) {
        TRACKMOUSEEVENT tme{sizeof(tme), TME_LEAVE, hwnd, 0};
        TrackMouseEvent(&tme);
        if (!GetPropW(hwnd, L"audit8hot")) {
            SetPropW(hwnd, L"audit8hot", (HANDLE)1);
            InvalidateRect(hwnd, nullptr, FALSE);
        }
    } else if (msg == WM_MOUSELEAVE) {
        RemovePropW(hwnd, L"audit8hot");
        InvalidateRect(hwnd, nullptr, FALSE);
    } else if (msg == WM_ERASEBKGND) {
        return 1;
    } else if (msg == WM_PAINT) {
        PAINTSTRUCT ps; HDC hdc = BeginPaint(hwnd, &ps);
        RECT r; GetClientRect(hwnd, &r);
        Graphics g(hdc);
        g.SetSmoothingMode(SmoothingModeAntiAlias);
        // 底色透出floating_toolbar 180
        SolidBrush tb(Color(255, 180, 180, 180));
        g.FillRectangle(&tb, RectF(0, 0, (float)r.right, (float)r.bottom));
        // audit17A Qt box model:groove width3為content,+border1x2=總寬5;
        // handle margins左右-8 => 總寬21;原以3/19計少2px
        float gx = (r.right - 5) / 2.0f;
        LinearGradientBrush groove(RectF(gx, 7, 5, (float)r.bottom - 14),
            Color(255, 0xB1, 0xB1, 0xB1), Color(255, 0xC4, 0xC4, 0xC4), LinearGradientModeVertical);
        Pen grooveEdge(Color(255, 0x99, 0x99, 0x99));
        g.FillRectangle(&groove, RectF(gx, 7, 5, (float)r.bottom - 14));
        g.DrawRectangle(&grooveEdge, RectF(gx + 0.5f, 7.5f, 4, (float)r.bottom - 15));
        RECT thumb{}; SendMessageW(hwnd, TBM_GETTHUMBRECT, 0, (LPARAM)&thumb);
        POINT zpt; GetCursorPos(&zpt); ScreenToClient(hwnd, &zpt);
        // audit20A ::handle:vertical:hover僅把手子控件範圍,非整個滑桿窗(原hover groove亦橘框)
        bool hot = GetPropW(hwnd, L"audit8hot") != nullptr &&
                   zpt.x >= (r.right - 5) / 2 - 8 && zpt.x < (r.right - 5) / 2 + 13 &&
                   zpt.y >= (thumb.top + thumb.bottom) / 2 - 8 &&
                   zpt.y < (thumb.top + thumb.bottom) / 2 + 8;
        bool pressed = (GetKeyState(VK_LBUTTON) & 0x8000) && hot;
        // audit17A handle height14/hover12為content,+border1x2/2x2=總高恆16
        float hh = 16.0f;
        float cy = (thumb.top + thumb.bottom) / 2.0f;
        RectF hr(gx - 8, cy - hh / 2, 21, hh); // handle左右margin-8:寬5+16=21
        LinearGradientBrush handle(RectF(hr.X, hr.Y, hr.Width, hr.Height),
            Color(255, 0xB4, 0xB4, 0xB4), Color(255, 0x8F, 0x8F, 0x8F), LinearGradientModeForwardDiagonal);
        Pen handleEdge((hot && !pressed) ? Color(255,255,165,0) : Color(255,0x5C,0x5C,0x5C),
                       (hot && !pressed) ? 2.0f : 1.0f);
        float hbw = (hot && !pressed) ? 2.0f : 1.0f; // audit17A pen內縮,border全可見
        fillRoundRect(g, RectF(hr.X + hbw / 2, hr.Y + hbw / 2, hr.Width - hbw, hr.Height - hbw),
                      6, &handle, &handleEdge);
        EndPaint(hwnd, &ps);
        return 0;
    }
    return DefSubclassProc(hwnd, msg, wp, lp);
}

// ---------- 控件 ----------
HWND makeControl(const wchar_t* cls, const wchar_t* text, DWORD style,
                 int x, int y, int w, int h, int id, HFONT font = nullptr) {
    bool toggle = false;
    if (wcscmp(cls, L"BUTTON") == 0) {
        DWORD type = style & BS_TYPEMASK;
        // audit8: QPushButton/CustomToolButton 有 stylesheet 規則 -> owner-draw；
        // QCheckBox/QRadioButton 無規則，維持原生（Qt 預設外觀）
        if (type == BS_PUSHBUTTON || type == BS_DEFPUSHBUTTON ||
            (type == BS_AUTOCHECKBOX && (style & BS_PUSHLIKE))) {
            toggle = type == BS_AUTOCHECKBOX;
            style = (style & ~BS_TYPEMASK) | BS_OWNERDRAW;
        }
    }
    if (wcscmp(cls, L"STATIC") != 0) style |= WS_TABSTOP; // audit9B Qt tab order證據(焦點綠框)
    HWND c = CreateWindowExW(0, cls, text, WS_CHILD | WS_VISIBLE | style,
                             x, y, w, h, g_hwnd, (HMENU)(INT_PTR)id, nullptr, nullptr);
    SendMessageW(c, WM_SETFONT, (WPARAM)(font ? font : g_font), TRUE);
    if (toggle) g_toggleBtns.push_back(c); // owner-draw 無自動切換，WM_COMMAND 手動 toggle
    if (wcscmp(cls, L"BUTTON") == 0 && (style & BS_TYPEMASK) == BS_OWNERDRAW)
        SetWindowSubclass(c, hoverProc, 90, 0);
    if (wcscmp(cls, L"COMBOBOX") == 0)
        SetWindowSubclass(c, comboProc, 91, 0);
    return c;
}

std::vector<std::pair<HWND, RECT>> g_basePos;
void captureBasePos() {
    auto add = [](HWND c) {
        if (!c) return;
        RECT r; GetWindowRect(c, &r);
        POINT tl{r.left, r.top}; ScreenToClient(g_hwnd, &tl);
        g_basePos.push_back({c, {tl.x, tl.y, tl.x + (r.right - r.left), tl.y + (r.bottom - r.top)}});
    };
    add(g_heading); add(g_desc);
    for (HWND c : g_loadBtn) add(c);
    for (HWND c : g_modeChoice) add(c);
    for (HWND c : g_recentBtn) add(c);
    for (HWND c : g_recentSetBtn) add(c);
    for (auto& v : g_extraCtrls) for (HWND c : v) add(c);
    for (auto& v : g_stepCtrls) for (HWND c : v) add(c);
    for (HWND c : g_advCtrls) add(c);
    for (HWND c : g_advGroupCtrls) add(c);
}
// audit10 Detail三頁說明依類型(字串證據:photo fidelity/complexity;logo(_aa) sharp/degraded/artifacts,logo頁重用同文)
void updateDetailTexts() {
    if (!g_detailRadio[0]) return;
    static int lastType = -1; int t = selectedType();
    if (t == lastType) return; lastType = t;
    const wchar_t* photo[3] = {L"低\n低保真\n低複雜度（檔案較小、較易編輯）",
        L"中\n中保真\n中複雜度\n通常是最佳選擇", L"高\n高保真\n高複雜度（檔案較大、較難編輯）"};
    const wchar_t* logo[3] = {L"低\n模糊\n明顯退化\n有很多壓縮雜邊或其他噪點",
        L"中\n有些退化\n有一些壓縮雜邊或其他噪點", L"高\n銳利\n未退化\n幾乎沒有壓縮雜邊或其他噪點"};
    for (int i = 0; i < 3; ++i) SetWindowTextW(g_detailRadio[i], t == 2 ? photo[i] : logo[i]);
}
void refreshLayout() {
    updateDetailTexts();
    RECT rc; GetClientRect(g_hwnd, &rc);
    int panelX = rc.right - kPanelW;
    // QScrollArea 證據：所有 WizardPage 垂直 AlwaysOn/水平 AlwaysOff；
    // 捲動範圍依本頁內容底 - 導覽列頂動態計算（原寫死 1600 且僅三頁可捲為誤）
    {
        static int lastKey = -1;
        int key = g_page * 10000 + g_extra * 1000 + g_step * 100 + g_mode * 10 +
                  (g_page == 3 && g_extra == 2 ? g_batchPage : g_mode == MODE_ADVANCED ? g_advPage : 0); // audit8 拆頁捲動歸頂
        bool workingKey = key >= 36000 && key < 37000; // page3/extra6
        bool lastWorking = lastKey >= 36000 && lastKey < 37000;
        if (g_forceScrollReset) { g_scrollY = 0; g_forceScrollReset = false; }
        else if (key != lastKey && !workingKey && !lastWorking) g_scrollY = 0; // audit8B Working覆蓋不丟捲動位置
        lastKey = key;
    }
    int maxScroll = 0;
    {
        std::vector<HWND> cur;
        if (g_page == 0) { for (HWND c : g_loadBtn) cur.push_back(c); for (HWND c : g_recentBtn) cur.push_back(c); }
        else if (g_page == 1) { for (HWND c : g_modeChoice) cur.push_back(c); for (HWND c : g_recentSetBtn) cur.push_back(c); }
        else if (g_page == 3) { if (g_extra >= 0 && g_extra < 9) cur = g_extraCtrls[g_extra]; }
        else if (g_mode == MODE_ADVANCED) cur = g_advGroupCtrls;
        else { cur = g_stepCtrls[g_mode == MODE_AUTO ? 4 : g_step]; cur.push_back(g_heading); cur.push_back(g_desc); }
        int bottom = 0;
        for (HWND c : cur) for (auto& [h, r] : g_basePos) if (h == c) bottom = std::max(bottom, (int)r.bottom);
        // audit8 拆頁位移：Batch 設定段640/摘要段1018、進階群首頂 -> 124
        if (g_page == 3 && g_extra == 2)
            bottom -= g_batchPage == 1 ? 516 : g_batchPage == 2 ? 894 : 0;
        else if (g_page == 2 && g_mode == MODE_ADVANCED && g_advPage > 0) {
            int firstGroup = g_advPage == 1 ? 6 : 13;
            if (g_advGroupTop[firstGroup] > 60) bottom -= g_advGroupTop[firstGroup] - 60; // gui-fix
        }
        // audit11A ToggleGroupBox展開清單增加內容高
        if (g_page == 0) bottom += mruListH(0) + mruListH(1);
        else if (g_page == 1) bottom += mruListH(2);
        else if (g_page == 3 && g_extra == 2 && g_batchPage == 0) bottom += mruListH(3); // audit12A
        if (!(g_page == 3 && g_extra == 6)) // Working 進度列取代導覽，不捲
            maxScroll = std::max(0, bottom + 8 - ((int)rc.bottom - kFooterH));
    }
    g_scrollY = std::max(0, std::min(maxScroll, g_scrollY));
    int scroll = g_scrollY;
    for (auto& [c, r] : g_basePos) {
        int off = 0; // audit8 拆頁位移
        if (g_page == 3 && g_extra == 2 &&
            std::find(g_extraCtrls[2].begin(), g_extraCtrls[2].end(), c) != g_extraCtrls[2].end())
            off = g_batchPage == 1 ? 516 : g_batchPage == 2 ? 894 : 0;
        else if (g_page == 2 && g_mode == MODE_ADVANCED && g_advPage > 0 &&
                 std::find(g_advGroupCtrls.begin(), g_advGroupCtrls.end(), c) != g_advGroupCtrls.end()) {
            int firstGroup = g_advPage == 1 ? 6 : 13;
            if (g_advGroupTop[firstGroup] > 60) off = g_advGroupTop[firstGroup] - 60; // gui-fix
        }
        int dy = 0; // audit11A 展開清單推擠下方toggle標題
        if (c == g_recentBtn[1]) dy = mruListH(0);
        else if (c == g_recentSetBtn[1]) dy = mruListH(2);
        else if (g_page == 3 && g_extra == 2 && g_batchPage == 0 && r.top >= 306 && r.top < 640 &&
                 std::find(g_extraCtrls[2].begin(), g_extraCtrls[2].end(), c) != g_extraCtrls[2].end())
            dy = mruListH(3); // audit12A 批次Recent展開推擠檔案清單以下
        MoveWindow(c, panelX + r.left, r.top - off - scroll + dy, r.right - r.left, r.bottom - r.top, TRUE);
    }
    // Help 面板覆蓋 sidebar（寬357證據）
    for (size_t i = 0; i < g_helpCtrls.size(); ++i) {
        HWND c = g_helpCtrls[i];
        ShowWindow(c, g_helpVisible ? SW_SHOW : SW_HIDE);
        if (i < 4) MoveWindow(c, panelX + 8 + (int)i * 86, 60, 82, 32, TRUE); // gui-fix
        else MoveWindow(c, panelX + 16, 108, kPanelW - 32, 420, TRUE); // gui-fix
    }
    // 頁面順序：載入 -> 精靈模式 -> 主流程
    for (HWND c : g_loadBtn) ShowWindow(c, g_page == 0 ? SW_SHOW : SW_HIDE);
    for (HWND c : g_recentBtn) ShowWindow(c, g_page == 0 ? SW_SHOW : SW_HIDE);
    for (HWND c : g_modeChoice) {
        ShowWindow(c, g_page == 1 ? SW_SHOW : SW_HIDE);
        SendMessageW(c, BM_SETCHECK, BST_UNCHECKED, 0);
    }
    if (g_page == 1) SendMessageW(g_modeChoice[g_mode], BM_SETCHECK, BST_CHECKED, 0);
    for (int i = 0; i < 3; ++i) ShowWindow(g_modeBtn[i], SW_HIDE); // gui-fix:移除頂部模式列(原版僅Wizard Mode頁大按鈕;入口=Start Page->Next/Back回模式頁)
    for (int i = 0; i < 9; ++i)
        for (HWND c : g_extraCtrls[i]) ShowWindow(c, g_page == 3 && g_extra == i ? SW_SHOW : SW_HIDE);
    // audit8 Batch 三頁拆分：Processing(y<592)/Settings(640..1017)/Summary(>=1018)；
    // y592 重複「批次紀錄」標籤不屬任一頁，恆隱藏
    if (g_page == 3 && g_extra == 2) {
        for (HWND c : g_extraCtrls[2]) {
            int top = -1;
            for (auto& [h, r] : g_basePos) if (h == c) top = r.top;
            bool show = g_batchPage == 0 ? top < 592
                      : g_batchPage == 1 ? (top >= 640 && top < 1018) : top >= 1018;
            ShowWindow(c, show ? SW_SHOW : SW_HIDE);
        }
    }
    if (g_expSaveSetBtn) ShowWindow(g_expSaveSetBtn, // audit8 Export adv 才有 Save Settings
        g_page == 3 && g_extra == 5 && g_exportFromAdv ? SW_SHOW : SW_HIDE);
    if (g_helpBtn) SendMessageW(g_helpBtn, BM_SETCHECK, // audit8 Help checkable 證據
        g_helpVisible ? BST_CHECKED : BST_UNCHECKED, 0);
    if (g_expSaved) ShowWindow(g_expSaved, // audit8B 僅QuickSave後顯示
        g_page == 3 && g_extra == 5 && g_expSavedVisible ? SW_SHOW : SW_HIDE);
    { bool bmpOpen = g_bmpExpOpen[g_exportFromAdv ? 1 : 0]; // audit11B 進入Export依來源還原展開狀態
      if (g_bmpExpTitle) SetWindowTextW(g_bmpExpTitle,
          bmpOpen ? L"\u25bc \u9ede\u9663\u5716\u532f\u51fa(&E)" : L"\u25b6 \u9ede\u9663\u5716\u532f\u51fa(&E)");
      if (g_page == 3 && g_extra == 5 && !bmpOpen)
          for (HWND c : g_bmpExpCtrls) ShowWindow(c, SW_HIDE); }
    ShowWindow(g_heading, SW_HIDE); // gui-fix:移除自創大標題(原版僅標題框頁名+提示)
    ShowWindow(g_desc, SW_HIDE); // gui-fix:移除自創說明段(Transparency說明段為頁定義證據,另建)
    MoveWindow(g_helpBtn, panelX + 266, 13 - scroll, 72, 32, TRUE); // gui-fix:標題框margins8/5/8/5+鈕高32
    ShowWindow(g_updateBtn, g_page == 0 ? SW_SHOW : SW_HIDE);
    ShowWindow(g_moreBtn, g_page == 0 ? SW_SHOW : SW_HIDE);
    MoveWindow(g_updateBtn, panelX + 12, rc.bottom - kFooterH - 52, 80, 32, TRUE); // audit16A
    MoveWindow(g_moreBtn, panelX + 206, rc.bottom - kFooterH - 52, 140, 32, TRUE); // audit16A
    for (HWND c : g_recentSetBtn) ShowWindow(c, g_page == 1 ? SW_SHOW : SW_HIDE);
    { // audit11A ToggleGroupBox展開清單列定位/文字/箭頭
        if (g_recentBtn[0]) SetWindowTextW(g_recentBtn[0], g_mruOpen[0] ? L"▼ 最近的資料夾" : L"▶ 最近的資料夾");
        if (g_recentBtn[1]) SetWindowTextW(g_recentBtn[1], g_mruOpen[1] ? L"▼ 最近的圖片" : L"▶ 最近的圖片");
        if (g_recentSetBtn[0]) SetWindowTextW(g_recentSetBtn[0],
            g_mruOpen[2] ? L"▼ 最近的基本設定(&A)" : L"▶ 最近的基本設定(&A)");
        if (g_batchRecentBtn) SetWindowTextW(g_batchRecentBtn,
            g_mruOpen[3] ? L"▼ 最近的資料夾" : L"▶ 最近的資料夾"); // audit12A
        int titleY[4] = {394, 436 + mruListH(0), 394, 260}; // gui-fix:選擇鈕上移後Recent跟隨
        int listPage[4] = {0, 0, 1, 3};
        for (int list = 0; list < 4; ++list) {
            int n = mruCount(list), shown = mruShown(list);
            for (int row = 0; row < 11; ++row) {
                HWND c = g_mruRows[list][row];
                if (!c) continue;
                bool show = g_mruOpen[list] && g_page == listPage[list] &&
                            (list != 3 || (g_extra == 2 && g_batchPage == 0)) &&
                            !g_helpVisible && row < shown; // audit12A
                if (show) {
                    std::wstring t;
                    if (n == 0) t = L"清單中沒有項目";
                    else if (row < std::min(n, 10))
                        t = list == 0 || list == 3 ? g_recentDirs[row]
                          : list == 1 ? g_recentFiles[row]
                                      : basicSettingLabel(g_recentBasic[row]);
                    else t = L"清除清單";
                    SetWindowTextW(c, t.c_str());
                    EnableWindow(c, n > 0);
                    MoveWindow(c, panelX + 13, titleY[list] + 36 + 1 - scroll + row * mruRowH(list),
                               kPanelW - 25, mruRowH(list), TRUE); // audit13A 圖片列36
                }
                ShowWindow(c, show ? SW_SHOW : SW_HIDE);
            }
        }
    }
    { bool segPage = (g_page == 3 && g_extra == 3) || // audit9B Segments僅進階分割頁/分割編輯(help證據)
                       (g_page == 2 && g_mode == MODE_ADVANCED && g_advPage == 1);
      ShowWindow(g_segBtn, g_hasImage && segPage ? SW_SHOW : SW_HIDE); }
    MoveWindow(g_segBtn, 7, rc.bottom - 24 - 5 - 28 * 3 - 2, 84, 28, TRUE);
    ShowWindow(g_startBtn, SW_SHOW);
    MoveWindow(g_startBtn, panelX + 4, rc.bottom - kFooterH + 7, 110, 44, TRUE); // gui-fix:control_flow大按鈕(高推定,截圖對照)
    SetWindowTextW(g_startBtn, g_page == 0 ? L"重設(&R)" : L"起始頁(&R)"); // gui-fix:圖示自繪,不用字元圖示;Sta&rt/&Reset證據
    // 標題與說明
    if (g_mode == MODE_AUTO) {
        SetWindowTextW(g_heading, L"全自動轉換");
        SetWindowTextW(g_desc, L"載入圖片後自動判斷類型、調色盤與細節，\n直接產生向量結果。");
    } else if (g_mode == MODE_ADVANCED) {
        SetWindowTextW(g_heading, L"進階設定");
        SetWindowTextW(g_desc, L"直接調整內部參數，左邊即時預覽。");
    } else if (g_step == 3) {
        // Quality 三頁依類型切換（證據：photo=Output Detail、logo_aa/logo=Input Quality；
        // 說明關鍵字 fidelity/complexity、artifacts/degraded/sharp，中文文案為自寫）
        if (g_currentType == 2) {
            SetWindowTextW(g_heading, L"輸出細節程度");
            SetWindowTextW(g_desc, L"相片輸出要多細緻？\n高細節保真度高、複雜度也高。");
        } else if (g_currentType == 1) {
            SetWindowTextW(g_heading, L"輸入品質");
            SetWindowTextW(g_desc, L"這張抗鋸齒圖稿的品質如何？\n品質差會有雜邊，品質好邊緣銳利。");
        } else {
            SetWindowTextW(g_heading, L"輸入品質");
            SetWindowTextW(g_desc, L"這張無混合邊緣圖稿的品質如何？\n品質差會退化模糊，品質好銳利清晰。");
        }
        const wchar_t* dn[3][3] = {
            {L"低\n退化模糊、節點少", L"中\n平衡，通常是最佳選擇", L"高\n銳利清晰、保留細節"},
            {L"低\n雜邊多、節點少", L"中\n平衡，通常是最佳選擇", L"高\n銳利清晰、保留細節"},
            {L"低\n複雜度低、檔案小", L"中\n平衡，通常是最佳選擇", L"高\n保真度高、節點多"},
        };
        for (int i = 0; i < 3; ++i) SetWindowTextW(g_detailRadio[i], dn[g_currentType][i]);
    } else {
        SetWindowTextW(g_heading, kStepHeadings[g_step]);
        SetWindowTextW(g_desc, kStepDescs[g_step]);
    }
    if (g_skipBtn) SendMessageW(g_skipBtn, BM_SETCHECK, g_skipReview ? BST_CHECKED : BST_UNCHECKED, 0);
    for (int i = 0; i < 3; ++i) if (g_reviewDetailBtn[i]) // audit7: 高2/中1/低0 單選同步
        SendMessageW(g_reviewDetailBtn[i], BM_SETCHECK, selectedDetail() == 2 - i ? BST_CHECKED : BST_UNCHECKED, 0);
    if (g_reviewUnlimitedBtn) SendMessageW(g_reviewUnlimitedBtn, BM_SETCHECK,
        g_colorMode == 2 ? BST_CHECKED : BST_UNCHECKED, 0);
    for (int i = 0; i < 3; ++i) if (g_troubleDetail[i]) // audit14A Trouble Detail checkable+exclusive同步(高2/中1/低0)
        SendMessageW(g_troubleDetail[i], BM_SETCHECK, selectedDetail() == 2 - i ? BST_CHECKED : BST_UNCHECKED, 0);
    if (g_troubleUnlimited) SendMessageW(g_troubleUnlimited, BM_SETCHECK,
        g_colorMode == 2 ? BST_CHECKED : BST_UNCHECKED, 0); // audit14A
    if (g_advSkip) SendMessageW(g_advSkip, BM_SETCHECK, g_skipReview ? BST_CHECKED : BST_UNCHECKED, 0);
    // 顯示/隱藏各步驟控件
    for (int i = 0; i < kSteps; ++i)
        for (HWND c : g_stepCtrls[i])
            ShowWindow(c, g_page == 2 && ((g_mode == MODE_BASIC && i == g_step) ||
                          (g_mode == MODE_AUTO && i == 4)) ? SW_SHOW : SW_HIDE);
    for (HWND c : g_advCtrls) ShowWindow(c, SW_HIDE);
    for (HWND c : g_advGroupCtrls) { // audit8 進階三頁：群1-5調色盤/6-12分割/13-19平滑
        int grp = 0;
        for (auto& [h, gi] : g_advCtrlGroup) if (h == c) grp = gi;
        bool inPage = g_advPage == 0 ? grp <= 5 : g_advPage == 1 ? (grp >= 6 && grp <= 12) : grp >= 13;
        ShowWindow(c, g_page == 2 && g_mode == MODE_ADVANCED && inPage ? SW_SHOW : SW_HIDE);
    }
    // 模式與檢視按鈕狀態
    for (int i = 0; i < 3; ++i) {
        SendMessageW(g_modeBtn[i], BM_SETCHECK, i == g_mode ? BST_CHECKED : BST_UNCHECKED, 0);
        SendMessageW(g_viewBtn[i], BM_SETCHECK, i == g_view ? BST_CHECKED : BST_UNCHECKED, 0);
    }
    // 底部導覽
    bool working = (g_page == 3 && g_extra == 6); // 進度列取代導覽列（QStackedLayout 證據）
    ShowWindow(g_backBtn, working ? SW_HIDE : SW_SHOW);
    ShowWindow(g_nextBtn, working ? SW_HIDE : SW_SHOW);
    ShowWindow(g_startBtn, working ? SW_HIDE : SW_SHOW);
    EnableWindow(g_backBtn, g_page > 0); // audit7: 批次(step0)/附加頁 Back 亦可用
    { bool advDirtyNav = g_advDirty && g_page == 2 && g_mode == MODE_ADVANCED; // audit9B 未套用時Back/Next換Revert/Update(help證據)
      SetWindowTextW(g_backBtn, advDirtyNav ? L"還原(&B)" : L"上一步(&B)"); // gui-fix:箭頭自繪(1leftarrow證據)
      SetWindowTextW(g_nextBtn, advDirtyNav ? L"更新(&N)" : L"下一步(&N)"); } // gui-fix:1rightarrow證據
    EnableWindow(g_nextBtn, !(g_page == 3 && g_extra == 5) && // Export 為末頁
                 !(g_page == 3 && g_extra == 2 && g_batchPage == 2) && // audit8 Batch Summary 末頁
                 ((g_page == 3 && g_extra == 2) || g_hasImage)); // audit8B Load有圖Next啟用(原page0永遠停用)
    // 底部按鈕位置
    MoveWindow(g_backBtn, panelX + 124, rc.bottom - kFooterH + 7, 110, 44, TRUE); // gui-fix
    MoveWindow(g_nextBtn, panelX + 244, rc.bottom - kFooterH + 7, 110, 44, TRUE); // gui-fix
    // 模式按鈕（標題列右側）
    for (int i = 0; i < 3; ++i)
        MoveWindow(g_modeBtn[i], panelX + 12 + i * 112, 76 - scroll, 104, 36, TRUE);
    // 浮動控件（證據：grid cell 定位；導覽+zoom 左緣垂直置中，圖層左下）
    for (int i = 0; i < 3; ++i) ShowWindow(g_viewBtn[i], SW_HIDE);
    ShowWindow(g_fitBtn, SW_HIDE);
    int navY = rc.bottom / 2 - 126; // audit7: 導覽93+間距10+zoom150 垂直置中
    int navPos[6][2] = {{1,0},{2,0},{0,1},{1,1},{2,1},{1,2}};
    for (int i = 0; i < 6; ++i) {
        ShowWindow(g_navBtn[i], g_hasImage ? SW_SHOW : SW_HIDE);
        MoveWindow(g_navBtn[i], 7 + navPos[i][0] * 35, navY + navPos[i][1] * 31, 34, 30, TRUE); // grid margins5 + frame margins2
    }
    ShowWindow(g_zoomSlider, g_hasImage ? SW_SHOW : SW_HIDE);
    MoveWindow(g_zoomSlider, 41, navY + 92 + 10, 37, 150, TRUE); // VBox 置中對齊（證據 alignment）
    SendMessageW(g_layerBmp, BM_SETCHECK, !g_showSeg && g_view == 0 ? BST_CHECKED : BST_UNCHECKED, 0);
    SendMessageW(g_layerFill, BM_SETCHECK, !g_showSeg && g_view == 1 ? BST_CHECKED : BST_UNCHECKED, 0);
    if (g_segBtn) SendMessageW(g_segBtn, BM_SETCHECK, g_showSeg ? BST_CHECKED : BST_UNCHECKED, 0);
    if (g_pathsBtn) SendMessageW(g_pathsBtn, BM_SETCHECK, g_showPaths ? BST_CHECKED : BST_UNCHECKED, 0);
    ShowWindow(g_layerBmp, g_hasImage ? SW_SHOW : SW_HIDE);
    ShowWindow(g_layerFill, g_hasImage ? SW_SHOW : SW_HIDE);
    EnableWindow(g_layerFill, g_hasResult); // audit9B Vector無結果停用(help證據)
    EnableWindow(g_pathsBtn, g_hasResult);
    ShowWindow(g_pathsBtn, g_hasImage ? SW_SHOW : SW_HIDE);
    MoveWindow(g_layerBmp, 7, rc.bottom - 24 - 5 - 28 * 4 - 3, 84, 28, TRUE);
    MoveWindow(g_layerFill, 7, rc.bottom - 24 - 5 - 28 * 2 - 1, 84, 28, TRUE);
    MoveWindow(g_pathsBtn, 7, rc.bottom - 24 - 5 - 28, 84, 28, TRUE);
    // audit7B Working第二條=batch進度,單圖時隱藏(batchProgressNotification證據,配對推定)
    if (working && !g_batchRunning) {
        if (g_workBar2) ShowWindow(g_workBar2, SW_HIDE);
        if (g_workLabel2) ShowWindow(g_workLabel2, SW_HIDE);
    }
    // audit7B HelpView取代sidebar(寬357證據):底層頁控件隱藏,保留導覽列/說明鈕/左側浮動工具
    if (g_helpVisible) {
        for (auto& [c, r] : g_basePos) ShowWindow(c, SW_HIDE);
        for (int i = 0; i < 3; ++i) ShowWindow(g_modeBtn[i], SW_HIDE);
        ShowWindow(g_updateBtn, SW_HIDE);
        ShowWindow(g_moreBtn, SW_HIDE);
    }
    updatePaletteButtons();
    InvalidateRect(g_hwnd, nullptr, FALSE);
}

void createControls() {
    int x = 12, w = kPanelW - 23; // sidebar margins 4/3 + WizardPage margins 8/8（證據）
    // 模式切換（標題列）
    const wchar_t* modeNames[3] = {L"全自動", L"基本精靈", L"進階"};
    int modeIds[3] = {IDC_MODE_AUTO, IDC_MODE_BASIC, IDC_MODE_ADV};
    for (int i = 0; i < 3; ++i)
        g_modeBtn[i] = makeControl(L"BUTTON", modeNames[i],
                                   BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE,
                                   0, 0, 108, 36, modeIds[i], g_fontBold);
    // 檢視切換
    const wchar_t* viewNames[3] = {L"原圖", L"向量", L"並排"};
    int viewIds[3] = {IDC_VIEW_ORIG, IDC_VIEW_VEC, IDC_VIEW_BOTH};
    for (int i = 0; i < 3; ++i)
        g_viewBtn[i] = makeControl(L"BUTTON", viewNames[i],
                                   BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE,
                                   0, 0, 76, 30, viewIds[i]);
    // 載入頁（原版第一頁）：三顆 WizardButton + Recent
    const wchar_t* loadNames[3] = {
        L"從資料夾匯入\n提示：可用下方最近使用的圖片與資料夾\n快速鍵：Ctrl-O",
        L"從剪貼簿貼上\n剪貼簿中的圖片會顯示在左側",
        L"批次處理\n以相同設定批次處理多張圖片",
    };
    int loadIds[3] = {IDC_LOAD_IMPORT, IDC_LOAD_PASTE, IDC_LOAD_BATCH};
    for (int i = 0; i < 3; ++i)
        g_loadBtn[i] = makeControl(L"BUTTON", loadNames[i], BS_OWNERDRAW,
                                   x, 78 + i * 103, w, 100, loadIds[i]); // gui-fix:標題框+提示下直接大按鈕,高100間距3證據
    g_recentBtn[0] = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 394, w, 36, IDC_RECENT_DIRS); // gui-fix // audit9 ToggleGroupBox 標題滿寬
    g_recentBtn[1] = makeControl(L"BUTTON", L"▶ 最近的圖片", BS_PUSHBUTTON, x, 436, w, 36, IDC_RECENT_FILES); // gui-fix
    // 精靈模式頁：三顆 WizardButton
    const wchar_t* modeChoiceNames[3] = {
        L"全自動\n一鍵向量化",
        L"基本\n簡單的選擇題\n與網頁版非常相似",
        L"進階\n精細控制\n較複雜的選擇",
    };
    for (int i = 0; i < 3; ++i)
        g_modeChoice[i] = makeControl(L"BUTTON", modeChoiceNames[i], BS_OWNERDRAW,
                                      x, 78 + i * 103, w, 100, modeIds[i]); // gui-fix:模式僅此頁大按鈕呈現
    const wchar_t* navNames[6] = {L"∧", L"⛶", L"＜", L"✥", L"＞", L"∨"};
    for (int i = 0; i < 6; ++i) {
        g_navBtn[i] = makeControl(L"BUTTON", navNames[i], BS_PUSHBUTTON, 0, 0, 34, 30, IDC_NAV0 + i);
        // audit18A FixedIconBtn focusPolicy=0(NoFocus)絕對證據:不得進Tab序
        SetWindowLongPtrW(g_navBtn[i], GWL_STYLE,
            GetWindowLongPtrW(g_navBtn[i], GWL_STYLE) & ~WS_TABSTOP);
    }
    g_pathsBtn = makeControl(L"BUTTON", L"Paths", BS_AUTOCHECKBOX, 0, 0, 76, 26, IDC_PATHS);
    // 附加頁（證據：透明度/調色盤/批次/分割編輯/背景/匯出）
    auto bigBtn = [&](int pg, const wchar_t* t, int yy, int id) {
        HWND c = makeControl(L"BUTTON", t, BS_OWNERDRAW, x, yy, w, 100, id);
        g_extraCtrls[pg].push_back(c); return c;
    };
    auto smallBtn = [&](int pg, const wchar_t* t, int xx, int yy, int ww, int id, DWORD style = BS_PUSHBUTTON) {
        HWND c = makeControl(L"BUTTON", t, style, xx, yy, ww, 32, id); // audit15A 高38->32(CustomToolButton高公式方向,pitch不變)
        g_extraCtrls[pg].push_back(c); return c;
    };
    auto label = [&](int pg, const wchar_t* t, int yy) {
        HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, 0, g_fontBold);
        g_extraCtrls[pg].push_back(c); return c;
    };
    // 0 透明度 gui-fix:說明段(頁定義字串證據,繁中自譯;後段原版<b>粗體)取代自創標題
    { HWND d1 = makeControl(L"STATIC",
          L"有時透明區域的邊緣是抗鋸齒到某種顏色，\n而不是抗鋸齒到透明。此時必須壓平圖片\n才能得到好結果。",
          0, x, 55, w, 54, 0, g_fontSmall);
      g_extraCtrls[0].push_back(d1);
      HWND d2 = makeControl(L"STATIC",
          L"如果滑鼠移到「壓平為自訂顏色」上時出現\n白色輪廓，就應該壓平為白色。",
          0, x, 109, w, 36, 0, g_fontBold);
      SendMessageW(d2, WM_SETFONT, (WPARAM)g_fontSmall, TRUE); // 粗體小字:以small尺寸重設後改粗體見下
      static HFONT boldSmall = CreateFontW(-14, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
          DEFAULT_CHARSET, 0, 0, 0, 0, L"Microsoft JhengHei");
      SendMessageW(d2, WM_SETFONT, (WPARAM)boldSmall, TRUE);
      g_extraCtrls[0].push_back(d2); }
    g_transBtn[0] = bigBtn(0, L"保持透明\n適合抗鋸齒到透明的圖片\nPNG 常見", 150, 201);
    g_transBtn[1] = bigBtn(0, L"壓平為白色\n適合抗鋸齒到白色的圖片\nGIF 常見", 253, 202);
    g_transBtn[2] = bigBtn(0, L"壓平為自訂顏色\n適合抗鋸齒到其他顏色的圖片\nGIF 常見", 356, 203);
    SendMessageW(g_transBtn[0], BM_SETCHECK, BST_CHECKED, 0);
    g_flatHexLabel = label(0, L"hex: #000000,   r:   0, g:   0, b:   0", 544); // gui-fix:群內hex/r/g/b證據字串
    { static HFONT courier = CreateFontW(-13, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, // gui-fix:hex行寬適配群寬(courier證據)
          0, 0, 0, FIXED_PITCH, L"Courier New"); // audit7 hex courier 證據
      SendMessageW(g_flatHexLabel, WM_SETFONT, (WPARAM)courier, TRUE); }
    // audit14A Flatten Eye/Select:wide_button_99 setFixedWidth(99)絕對證據,Grid水平間距3;高32=minHeight推定
    g_flatEyeBtn = makeControl(L"BUTTON", L"滴管取色", BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE, x + 102, 490, 99, 32, 204); // gui-fix:群內Eye Dropper wide99證據
    g_extraCtrls[0].push_back(g_flatEyeBtn);
    { HWND c = makeControl(L"BUTTON", L"選擇顏色", BS_PUSHBUTTON, x + 102, 525, 99, 32, 205); // gui-fix:Select Color
      g_extraCtrls[0].push_back(c); }
    // gui-fix:移除自創提示(說明段已含hover說明證據)
    // 1 調色盤選擇（證據：Custom 24x24 pitch26 8x3 + 右側 Add/Delete/Select 26x26；
    //    List 18x18 pitch20 高311；滴管無按鈕，選色後 hover 影像取色）
    label(1, L"自訂調色盤", 60); // gui-fix
    {
        auto palBtn = [&](const wchar_t* t, int yy, int id) {
            HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, 269, yy, 26, 26, id); // view右緣266+spacing3
            // audit18A Add/Delete/Select QToolButton focusPolicy=0(NoFocus)絕對證據
            SetWindowLongPtrW(c, GWL_STYLE, GetWindowLongPtrW(c, GWL_STYLE) & ~WS_TABSTOP);
            g_extraCtrls[1].push_back(c); return c;
        };
        g_palAdd = palBtn(L"＋", kPalGridY, 213);
        g_palDel = palBtn(L"－", kPalGridY + 27, 214); // audit7 spacing1
        g_palPick = palBtn(L"選", kPalGridY + 54, 215);
    }
    g_palHint = label(1, L"選擇上方顏色來變更它。", 171); // gui-fix // audit9 色票底232+spacing3
    label(1, L"建議調色盤", 204); // gui-fix
    g_palAddMore = smallBtn(1, L"新增建議調色盤", x, 549, 170, 216); // gui-fix // audit9 list底607+addSpacing6
    {
        HWND c = makeControl(L"STATIC", L"雙擊以選擇。", 0, x + 176, 556, 130, 24, 0); // gui-fix // addSpacing6
        g_extraCtrls[1].push_back(c);
    }
    // 2 批次
    label(2, L"批次處理", 124);
    bigBtn(2, L"加入圖片\n提示：可一次選多個檔案", 152, 221); // audit10 Add Images WizardButton證據
    { HWND b = makeControl(L"BUTTON", L"▶ 最近的資料夾", BS_PUSHBUTTON, x, 260, w, 36, 222); // audit12A Batch Recent Folders ToggleGroupBox滿寬(原加入資料夾小鈕無證據)
      g_batchRecentBtn = b; g_extraCtrls[2].push_back(b); }
    label(2, L"待處理檔案", 306); // Files to process
    // 證據：檔案清單 Clear all / Remove selected 按鈕列
    smallBtn(2, L"全部清除", x, 520, 130, 225); // audit10 清單下移
    g_batchRemoveBtn = smallBtn(2, L"移除所選", x + 140, 520, 130, 226);
    g_batchStartBtn = smallBtn(2, L"開始批次", x, 566, 160, 223);
    g_batchCancelBtn = smallBtn(2, L"取消批次", x + 170, 566, 130, 227);
    EnableWindow(g_batchCancelBtn, FALSE);
    EnableWindow(g_batchRemoveBtn, FALSE); // audit7: 無選取停用
    label(2, L"批次紀錄", 592);
    // 3 分割編輯
    label(3, L"編輯分割", 60); // gui-fix
    const wchar_t* segTools[8] = {L"復原", L"重做", L"還原", L"平移", L"清除", L"填滿", L"鉛筆", L"取色"};
    for (int i = 0; i < 8; ++i)
        g_segToolBtn[i] = smallBtn(3, segTools[i], x + (i % 4) * 82, 88 + (i / 4) * 46, 76, 231 + i, // gui-fix
            i >= 3 ? (BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE) : BS_PUSHBUTTON);
    SendMessageW(g_segToolBtn[5], BM_SETCHECK, BST_CHECKED, 0); // 填滿
    g_segStatus = label(3, L"填滿：先用「取色」選目標顏色，再點區域", 196); // gui-fix
    label(3, L"清除=刪除該區域；鉛筆=拖曳塗抹；平移=拖曳預覽", 228); // gui-fix
    // 4 背景移除
    label(4, L"移除背景", 60); // gui-fix
    const wchar_t* bgTools[5] = {L"復原", L"重做", L"還原", L"平移", L"擦除"};
    for (int i = 0; i < 5; ++i)
        g_bgToolBtn[i] = smallBtn(4, bgTools[i], x + (i % 4) * 82, 88 + (i / 4) * 46, 76, 241 + i, // gui-fix
            i >= 3 ? (BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE) : BS_PUSHBUTTON);
    SendMessageW(g_bgToolBtn[4], BM_SETCHECK, BST_CHECKED, 0); // 擦除
    g_bgStatus = label(4, L"擦除：點選左邊要標為背景的形狀", 196); // gui-fix
    g_bgAutoBtn = smallBtn(4, L"自動移除背景", x, 228, 190, 246, BS_AUTOCHECKBOX); // gui-fix
    label(4, L"標為背景的形狀不會出現在預覽與匯出中", 274); // gui-fix
    // 5 匯出
    bigBtn(5, L"另存新檔\n提示：可用下方拖放\n快速鍵 Ctrl-S", 78, 298); // gui-fix
    // audit7: 刪除重複的格式五鈕/快速/拖出/PNG 上段，下段單組上移至 y240 起
    // 6 Working（證據：齒輪標籤300x132、bar/label/bar/label、取消）
    {
        HWND gears = makeControl(L"STATIC", L"⚙⚙⚙", SS_CENTER, x + 17, 140, 300, 132, 260, g_fontTitle);
        g_extraCtrls[6].push_back(gears);
    }
    {
        g_workBar1 = makeControl(L"STATIC", L"", SS_OWNERDRAW, x, 302, w, 26, 261); // audit8 QProgressBar stylesheet
        g_extraCtrls[6].push_back(g_workBar1);
    }
    g_workStage = label(6, L"階段：準備中", 331);
    {
        g_workBar2 = makeControl(L"STATIC", L"", SS_OWNERDRAW, x, 358, w, 26, 262);
        g_extraCtrls[6].push_back(g_workBar2);
    }
    g_workLabel2 = label(6, L"批次：—", 387); // audit7B 第二條=batchProgress
    g_workCancel = smallBtn(6, L"✕ 取消(&C)", x, 414, 140, IDC_CANCEL_WORK); // audit7B &Cancel
    // 7 Color Mode 基本流程三選擇項（證據：Two/Custom/Unlimited）
    // gui-fix:移除自創標題,提示+大按鈕
    g_colorModeBtn[0] = bigBtn(7, L"兩種顏色\n只用兩種顏色", 78, 271);
    g_colorModeBtn[1] = bigBtn(7, L"自訂顏色\n檢視建議顏色\n只用你指定的顏色\n可減少噪點錯誤", 181, 272);
    g_colorModeBtn[2] = bigBtn(7, L"無限顏色\n用所有需要的顏色\n適合漸層\n可能留下噪點錯誤", 284, 273);
    SendMessageW(g_colorModeBtn[2], BM_SETCHECK, BST_CHECKED, 0);
    // 8 疑難排解 audit14A 絕對證據(objdump):TroubleShootingItem四項目
    // [Scan or drawing?/Detail Level/Colors/Advanced],標題粗體#000066、說明為tooltip、
    // 按鈕Grid水平間距5/垂直2、minWidth70/minHeight32、除Process as Artwork外checkable、
    // 項目VBox margins0/spacing3、非alert後addSpacing5;按鈕順序/ id見下,重用既有handler
    {
        struct TBtn { const wchar_t* t; int id; };
        struct TItem { const wchar_t* title; TBtn btns[3]; int n; };
        const TItem items[4] = {
            {L"掃描還是圖稿？", {{L"以圖稿處理", IDC_TYPE_AA}}, 1},
            {L"細節程度", {{L"高", IDC_DETAIL_HIGH}, {L"中", IDC_DETAIL_MED}, {L"低", IDC_DETAIL_LOW}}, 3},
            {L"顏色", {{L"無限顏色", IDC_COLORS_UNLIMITED}, {L"自訂顏色", IDC_COLORS_CUSTOM}}, 2},
            {L"進階", {{L"移除背景", 841}, {L"編輯結果(&E)", IDC_EDIT_RESULT}, {L"手動挑選設定", IDC_HANDPICK}}, 3},
        };
        int ty = 124, bi = 0;
        for (int i = 0; i < 4; ++i) {
            HWND t = makeControl(L"STATIC", items[i].title, 0, x, ty, w, 22, 0, g_fontBold);
            g_troubleTitle[i] = t; g_extraCtrls[8].push_back(t); ty += 25; // 標題22+spacing3
            for (int j = 0; j < items[i].n; ++j) {
                HWND b = makeControl(L"BUTTON", items[i].btns[j].t, BS_PUSHBUTTON,
                                     x, ty, 220, 32, items[i].btns[j].id);
                g_extraCtrls[8].push_back(b); g_troubleBtns[bi++] = b;
                if (i == 1) g_troubleDetail[j] = b;
                if (i == 2 && j == 0) g_troubleUnlimited = b;
                ty += 34; // 高32+垂直間距2
            }
            ty += 3; // 末列無垂直間距(-2)+項目後spacing5
        }
    }
    g_helpBtn = makeControl(L"BUTTON", L"說明", BS_PUSHBUTTON, 0, 0, 72, 32, IDC_HELPBTN); // gui-fix:?圖示自繪(question_mark證據)
    g_updateBtn = makeControl(L"BUTTON", L"更新(&U)", BS_PUSHBUTTON, x, 0, 80, 32, IDC_UPDATE); // audit16A center_text高公式32
    g_moreBtn = makeControl(L"BUTTON", L"更多選項", BS_PUSHBUTTON, 0, 0, 140, 32, IDC_MORE_OPTIONS); // audit16A 高32(pitch不變) // audit9 font-size12/indicator自繪不重複
    { static HFONT f12 = CreateFontW(-12, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, 0, 0, 0, 0, L"Microsoft JhengHei");
      SendMessageW(g_moreBtn, WM_SETFONT, (WPARAM)f12, TRUE); }
    g_recentSetBtn[0] = makeControl(L"BUTTON", L"▶ 最近的基本設定(&A)", BS_PUSHBUTTON, x, 394, w, 36, IDC_RECENT_BASIC); // gui-fix // audit9 滿寬
    g_recentSetBtn[1] = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, 436, w, 36, IDC_SAVED_ADV); // gui-fix
    // audit11A ToggleGroupBox展開清單列(位置/文字/顯示由refreshLayout依清單內容更新)
    for (int list = 0; list < 4; ++list) // audit12A +批次清單列
        for (int row = 0; row < 11; ++row) {
            g_mruRows[list][row] = makeControl(L"BUTTON", L"", BS_PUSHBUTTON,
                x + 1, 0, w - 2, kMruRowH, 850 + list * 12 + row);
            ShowWindow(g_mruRows[list][row], SW_HIDE);
        }
    g_segBtn = makeControl(L"BUTTON", L"Segments", BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_SEG);
    g_startBtn = makeControl(L"BUTTON", L"起始頁(&R)", BS_PUSHBUTTON, 0, 0, 110, 44, IDC_START_PAGE, g_fontBold); // gui-fix
    // 標題與說明
    g_heading = makeControl(L"STATIC", L"", 0, x, 124, w, 34, IDC_HEADING, g_fontTitle);
    g_desc = makeControl(L"STATIC", L"", 0, x, 162, w, 44, IDC_DESC, g_fontSmall);

    int y = 78; // gui-fix:類型/細節大按鈕緊接提示(原222被模式列+標題+說明推下)
    // 步驟 0：載入
    g_stepCtrls[0].push_back(makeControl(L"BUTTON", L"開啟圖片…", BS_PUSHBUTTON,
                                         x, y, w, 44, IDC_OPEN, g_fontBold));
    g_filename = makeControl(L"STATIC", L"尚未載入圖片", 0, x, y + 58, w, 48, IDC_FILENAME);
    g_stepCtrls[0].push_back(g_filename);
    // 步驟 1：圖片類型
    struct TypeChoice { int sem; const wchar_t* name; int id; };
    TypeChoice typeChoices[3] = {
        {2, L"相片\n以相機拍攝的影像", IDC_TYPE_PHOTO},
        {1, L"有混合邊緣的圖稿\n已抗鋸齒\n最常見的類別", IDC_TYPE_AA},
        {0, L"無混合邊緣的圖稿\n未抗鋸齒\n放大檢查邊緣確認", IDC_TYPE_LOGO},
    };
    for (int i = 0; i < 3; ++i) {
        g_typeRadio[typeChoices[i].sem] = makeControl(L"BUTTON", typeChoices[i].name,
                                     BS_OWNERDRAW | (i == 0 ? WS_GROUP : 0),
                                     x, y + i * 103, w, 100, typeChoices[i].id);
        g_stepCtrls[1].push_back(g_typeRadio[typeChoices[i].sem]);
    }
    SendMessageW(g_typeRadio[1], BM_SETCHECK, BST_CHECKED, 0); // 預設抗鋸齒（最常見）
    // 步驟 2：調色盤
    g_autoColors = makeControl(L"BUTTON", L"自動決定顏色數", BS_AUTOCHECKBOX,
                               x, y, w, 30, IDC_AUTOCOLORS);
    SendMessageW(g_autoColors, BM_SETCHECK, BST_CHECKED, 0);
    g_stepCtrls[2].push_back(g_autoColors);
    // 步驟 3：細節
    struct DetailChoice { int sem; const wchar_t* name; int id; };
    DetailChoice detailChoices[3] = {
        {2, L"高\n保留細節、節點多", IDC_DETAIL_HIGH},
        {1, L"中\n平衡，通常是最佳選擇", IDC_DETAIL_MED},
        {0, L"低\n節點少、檔案小", IDC_DETAIL_LOW},
    };
    for (int i = 0; i < 3; ++i) {
        g_detailRadio[detailChoices[i].sem] = makeControl(L"BUTTON", detailChoices[i].name,
                                       BS_OWNERDRAW | (i == 0 ? WS_GROUP : 0),
                                       x, y + i * 103, w, 100, detailChoices[i].id);
        g_stepCtrls[3].push_back(g_detailRadio[detailChoices[i].sem]);
    }
    SendMessageW(g_detailRadio[1], BM_SETCHECK, BST_CHECKED, 0);
    g_preprocess = makeControl(L"BUTTON", L"去除抗鋸齒雜邊", BS_AUTOCHECKBOX,
                               x, y + 318, w, 30, IDC_PREPROCESS);
    SendMessageW(g_preprocess, BM_SETCHECK, BST_CHECKED, 0);
    ShowWindow(g_preprocess, SW_HIDE); // audit7: Quality 頁僅三選項，狀態保留供引擎
    // 步驟 4：Review Result（證據：Done Reviewing + Skip 緊接其下 + Improve Result 群組）
    g_stepCtrls[4].push_back(makeControl(L"BUTTON",
        L"檢視完成\n點這裡繼續\n勾選下方可下次跳過此頁",
        BS_OWNERDRAW, x, 78, w, 100, IDC_DONE_REVIEW));
    g_skipBtn = makeControl(L"BUTTON", L"下次跳過此頁", BS_AUTOCHECKBOX, x, 181, 150, 28, IDC_SKIP_REVIEW); // gui-fix
    g_stepCtrls[4].push_back(g_skipBtn);
    g_stepCtrls[4].push_back(makeControl(L"STATIC", L"之後仍可從匯出頁回來", 0, x + 154, 184, w - 154, 24, 0));
    g_stepCtrls[4].push_back(makeControl(L"STATIC", L"改善結果", 0, x, 222, w, 24, 0, g_fontBold));
    g_stepCtrls[4].push_back(makeControl(L"STATIC", L"細節程度", 0, x, 248, w, 22, 0));
    const wchar_t* rd[3] = {L"↺ 高", L"↺ 中", L"↺ 低"};
    int rdIds[3] = {IDC_DETAIL_HIGH, IDC_DETAIL_MED, IDC_DETAIL_LOW};
    for (int i = 0; i < 3; ++i) {
        g_reviewDetailBtn[i] = makeControl(L"BUTTON", rd[i],
            BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE, x, 272 + i * 42, 130, 32, rdIds[i]); // gui-fix // audit15A
        g_stepCtrls[4].push_back(g_reviewDetailBtn[i]);
    }
    g_stepCtrls[4].push_back(makeControl(L"STATIC", L"顏色", 0, x, 402, w, 22, 0));
    g_reviewUnlimitedBtn = makeControl(L"BUTTON", L"無限顏色",
        BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE, x, 426, 170, 32, IDC_COLORS_UNLIMITED); // gui-fix // audit15A
    g_stepCtrls[4].push_back(g_reviewUnlimitedBtn);
    g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"自訂顏色",
        BS_PUSHBUTTON, x, 468, 170, 32, IDC_COLORS_CUSTOM)); // gui-fix // audit15A
    g_stepCtrls[4].push_back(makeControl(L"STATIC", L"進階", 0, x, 514, w, 22, 0));
    g_rmbgBtn = makeControl(L"BUTTON", L"移除背景", BS_AUTOCHECKBOX, x, 538, 190, 36, IDC_RMBG); // gui-fix
    g_stepCtrls[4].push_back(g_rmbgBtn);
    g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"編輯結果(&E)", BS_PUSHBUTTON, x, 578, 190, 32, IDC_EDIT_RESULT)); // audit15A
    g_stepCtrls[4].push_back(makeControl(L"BUTTON", L"手動挑選設定", BS_PUSHBUTTON, x, 618, 190, 32, IDC_HANDPICK)); // audit15A
    g_status = makeControl(L"STATIC", L"", 0, x, 660, w, 40, IDC_STATUS); // gui-fix
    g_stepCtrls[4].push_back(g_status);
    // audit8 Current Palette（Review 色票區證據；標籤 link 點擊回調色盤頁，推定）
    g_currentPalLabel = makeControl(L"STATIC", L"目前調色盤（變更）", SS_NOTIFY, x, 708, w, 24, 843, g_fontBold); // gui-fix
    { // audit13A LabelLink type1文字以<u>包覆(底線)證據:調色盤連結補底線字體
      static HFONT palLinkFont = CreateFontW(-16, 0, 0, 0, FW_BOLD, FALSE, TRUE, FALSE,
          DEFAULT_CHARSET, 0, 0, 0, 0, L"Microsoft JhengHei");
      SendMessageW(g_currentPalLabel, WM_SETFONT, (WPARAM)palLinkFont, TRUE); }
    g_stepCtrls[4].push_back(g_currentPalLabel);
    { HWND spacer = makeControl(L"STATIC", L"", 0, x, 736, w, 80, 0); // gui-fix // 色票繪製區捲動範圍
      g_stepCtrls[4].push_back(spacer); }
    // audit7: Review 無匯出 SVG/EPS 鈕，Done/Next 進 Export 頁

    // 滑桿（調色盤步用顏色數；其餘進階模式顯示）
    struct SliderDef { const wchar_t* label; int mn, mx, val; int id; };
    SliderDef defs[5] = {
        {L"顏色數上限",   2, 24, 24, IDC_COLORS}, // audit3: 原版上限24
        {L"擬合容差",     0, 40, 13, IDC_FITTOL},
        {L"曲線平滑",     0, 15, 10, IDC_SMOOTH},
        {L"轉角保留角度", 30, 170, 100, IDC_CORNER},
        {L"去除雜點",     0, 200, 20, IDC_MINAREA},
    };
    for (int i = 0; i < 5; ++i) {
        int sy = (i == 0) ? y + 44 : y + 196 + (i - 1) * 56;
        HWND lbl = makeControl(L"STATIC", defs[i].label, 0, x, sy, 180, 20, 0);
        g_valueLabel[i] = makeControl(L"STATIC", L"", SS_RIGHT, x + 180, sy, w - 180, 20, 0);
        g_slider[i] = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ | TBS_NOTICKS,
                                  x, sy + 20, w, 26, defs[i].id);
        SendMessageW(g_slider[i], TBM_SETRANGE, TRUE, MAKELONG(defs[i].mn, defs[i].mx));
        SendMessageW(g_slider[i], TBM_SETPOS, TRUE, defs[i].val);
        if (i == 0) {
            g_stepCtrls[2].push_back(lbl);
            g_stepCtrls[2].push_back(g_valueLabel[i]);
            g_stepCtrls[2].push_back(g_slider[i]);
        } else {
            g_advCtrls.push_back(lbl);
            g_advCtrls.push_back(g_valueLabel[i]);
            g_advCtrls.push_back(g_slider[i]);
        }
    }

    // ===== 進階 19 GroupBox 群（證據順序，margins 9/15/9/6）=====
    {
        int ay = 60; int aid = IDC_ADV_BASE; int curGroup = 0; // gui-fix:模式列/標題移除後進階群上移
        auto tag = [&](HWND c) { g_advCtrlGroup.push_back({c, curGroup}); return c; };
        auto group = [&](const wchar_t* title, int h) {
            ++curGroup;
            if (curGroup < 20) g_advGroupTop[curGroup] = ay;
            // audit8 CustomGroupBox stylesheet 自繪（漸層240->210/radius10/標題牌）
            HWND c = makeControl(L"STATIC", title, SS_OWNERDRAW, x, ay, w, h, aid++);
            g_advGroupCtrls.push_back(c); g_advGroupTitleCtrls.push_back(c); tag(c);
            int top = ay + 22; ay += h + 13; return top;
        };
        auto alabel = [&](const wchar_t* t, int yy, int hh = 20) {
            HWND c = makeControl(L"STATIC", t, 0, x + 9, yy, w - 18, hh, aid++);
            g_advGroupCtrls.push_back(c); return tag(c);
        };
        auto acheck = [&](const wchar_t* t, int yy, bool on = false) {
            HWND c = makeControl(L"BUTTON", t, BS_AUTOCHECKBOX, x + 9, yy, w - 18, 24, aid++);
            if (on) SendMessageW(c, BM_SETCHECK, BST_CHECKED, 0);
            g_advGroupCtrls.push_back(c); return tag(c);
        };
        auto aradio = [&](const wchar_t* t, int xx, int yy, int ww, bool on = false, bool grp = false) {
            // audit3 B031-34：每組首顆 WS_GROUP，否則三組互斥
            HWND c = makeControl(L"BUTTON", t, BS_AUTORADIOBUTTON | (grp ? WS_GROUP : 0), xx, yy, ww, 24, aid++);
            if (on) SendMessageW(c, BM_SETCHECK, BST_CHECKED, 0);
            g_advGroupCtrls.push_back(c); return tag(c);
        };
        auto abtn = [&](const wchar_t* t, int xx, int yy, int ww) {
            HWND c = makeControl(L"BUTTON", t, BS_PUSHBUTTON, xx, yy, ww, 32, aid++);
            g_advGroupCtrls.push_back(c); return tag(c);
        };
        auto aslider = [&](int yy, int mn, int mx, int val) {
            HWND c = makeControl(TRACKBAR_CLASSW, L"", TBS_HORZ | TBS_AUTOTICKS, x + 9, yy, w - 18, 26, aid++); // audit9 ticksBelow
            SendMessageW(c, TBM_SETRANGE, TRUE, MAKELONG(mn, mx));
            SendMessageW(c, TBM_SETPOS, TRUE, val);
            g_advGroupCtrls.push_back(c); return tag(c);
        };
        int t;
        t = group(L"建議調色盤", 128);           // 1 Suggested Palettes(audit10 就地色票列18x18 pitch20)
        alabel(L"於調色盤頁點選建議調色盤套用。", t + 28);
        g_advPalBtn[0]=abtn(L"開啟調色盤", x + 9, t + 56, 150);
        t = group(L"自訂調色盤", 194);           // 2 Custom Palette(audit10 就地色票24x24 pitch26 8x3)
        alabel(L"於調色盤頁編輯自訂顏色；\n選色後在圖片上移動取色。", t + 88, 44);
        g_advPalBtn[1]=abtn(L"開啟調色盤", x + 9, t + 138, 150);
        t = group(L"顏色模式", 56);              // 3 Color Mode
        g_advColorMode[0]=aradio(L"挑選顏色", x + 9, t, 130, true, true); g_advColorMode[1]=aradio(L"彈性顏色", x + 149, t, 130);
        t = group(L"調色盤選擇", 64);            // 4 Palette Selection
        g_advCompare=abtn(L"比對（按住）", x + 9, t, 130); g_advRevert=abtn(L"還原(&V)", x + 149, t, 130); // audit7B Re&vert
        t = group(L"調色盤產生", 176); // audit9 內容底150+margins           // 5 Palette Generation
        alabel(L"顏色數：", t); g_advColors=aslider(t + 20, 2, 24, 4); // audit3: 原版數值列2-24初始4
        alabel(L"顏色敏感度：", t + 50);
        g_advSens[0]=aradio(L"低", x + 9, t + 72, 70, false, true); g_advSens[1]=aradio(L"中", x + 89, t + 72, 70, true); g_advSens[2]=aradio(L"高", x + 169, t + 72, 70);
        g_advAAEng1=acheck(L"使用抗鋸齒引擎", t + 100, true);
        g_advAutoPal=acheck(L"自動更新調色盤", t + 126, true);
        t = group(L"複雜度", 76);                // 6 Complexity
        alabel(L"更多分割 ←→ 更少分割", t); g_advComplexity=aslider(t + 22, 1, 12, 6); // audit3: SliderWidget 1-12初始6
        t = group(L"最小像素數", 84);            // 7 Min Pixels
        alabel(L"通常應保持 0。", t); g_advMinPix=aslider(t + 22, 0, 100, 0); // audit3: 0-100初始0
        t = group(L"抗鋸齒雜邊拒絕", 104);       // 8 AA Rejection（audit9 兩行說明不裁切/不重疊）
        alabel(L"抗鋸齒會在形狀間產生多餘分割，\n拒絕功能可移除這類分割。", t, 44);
        g_advAARej[0]=aradio(L"無", x + 9, t + 48, 70, false, true); g_advAARej[1]=aradio(L"中等", x + 89, t + 48, 80, true); g_advAARej[2]=aradio(L"強力", x + 179, t + 48, 80);
        t = group(L"顏色分群", 64);              // 9 Color Clustering
        g_advCluster=acheck(L"分群相似顏色", t, true);
        t = group(L"自動更新", 56);              // 10 Auto-Update Segmentation
        g_advAutoSeg=acheck(L"自動更新分割", t, true);
        t = group(L"分割編輯說明", 84);          // 11
        alabel(L"分割可能殘留抗鋸齒雜邊；復原/重做/還原\n可修正錯誤，平移工具也可按住 Shift 暫用。", t, 44);
        t = group(L"背景移除說明", 116);         // 12
        alabel(L"標記結果中應為背景的形狀；\n被移除的形狀不會匯出。", t, 44);
        g_advBgBtn = abtn(L"開啟背景移除", x + 9, t + 46, 150);
        t = group(L"平滑度", 76);                // 13 Smoothness
        alabel(L"更少平滑 ←→ 更多平滑", t); g_advSmooth=aslider(t + 22, 1, 12, 6); // audit6: 指派原被註解吞掉
        t = group(L"偵測尖角", 64);              // 14 Sharp Corners
        g_advSharp=acheck(L"偵測尖角", t, true);
        t = group(L"抗鋸齒引擎", 64);            // 15 AA Engine
        g_advAAEng=acheck(L"使用抗鋸齒引擎", t, true);
        t = group(L"節點數", 84);                // 16 Number of Nodes
        alabel(L"貝茲曲線複雜度：更多節點 ←→ 更少", t); g_advNodes=aslider(t + 24, 1, 12, 6);
        t = group(L"自動更新", 56);              // 17 Auto-Update Vectorization
        g_advAutoVec=acheck(L"自動更新向量化", t, true);
        t = group(L"改善與儲存設定", 84);        // 18 Improve/Save Settings
        g_advImprove=abtn(L"改善結果(&I)", x + 9, t, 140); g_advSaveSet=abtn(L"儲存設定(&T)", x + 159, t, 130);
        t = group(L"改善結果", 76);              // 19 Improve Result
        g_advSkip = acheck(L"下次跳過此頁", t);
        alabel(L"可從匯出結果頁回到此頁。", t + 26);
    }
    // ===== 批次子頁補齊（證據：六列下拉 FormLayout 10/3）=====
    {
        int by = 640; int bid = IDC_BATCH_BASE;
        auto blabel = [&](const wchar_t* t, int yy) {
            HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, bid++);
            g_extraCtrls[2].push_back(c); return c;
        };
        int bcomboIdx = 0;
        auto bcombo = [&](const wchar_t* label, int yy, std::initializer_list<const wchar_t*> opts) {
            HWND l = makeControl(L"STATIC", label, 0, x, yy + 3, 110, 22, bid++);
            g_extraCtrls[2].push_back(l);
            HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 200, bid++);
            for (auto o : opts) SendMessageW(c, CB_ADDSTRING, 0, (LPARAM)o);
            SendMessageW(c, CB_SETCURSEL, (WPARAM)(opts.size() - 1), 0);
            if (bcomboIdx < 7) g_batchCombo[bcomboIdx++] = c;
            g_extraCtrls[2].push_back(c); return c;
        };
        blabel(L"向量化設定", by); by += 28;
        bcombo(L"縮放政策", by, {L"盡量避免", L"依建議"}); by += 29;
        bcombo(L"圖片類型", by, {L"相片", L"有混合邊緣的圖稿", L"無混合邊緣的圖稿", L"自動判斷"}); by += 29;
        bcombo(L"圖片品質", by, {L"低品質", L"中品質", L"高品質", L"自動判斷"}); by += 29;
        bcombo(L"顏色模式", by, {L"自訂顏色", L"無限顏色", L"自動判斷"}); by += 29;
        bcombo(L"顏色數", by, {L"16 色", L"24 色", L"自動判斷"}); by += 29; // audit8B 原by+=29被註解吞掉致透明度列重疊
        bcombo(L"透明度", by, {L"保留透明", L"壓平為白色", L"自動判斷"}); by += 40;
        blabel(L"匯出資料夾與檔案格式", by); by += 28;
        {
            HWND e = makeControl(L"EDIT", L"", WS_BORDER | ES_AUTOHSCROLL, x, by, w - 61, 26, bid++); // audit15A DirBrowse高26+spacing1
            g_batchFolder = e; SetWindowSubclass(e, editBorderProc, 93, 0); // audit15A border140
            g_extraCtrls[2].push_back(e);
            HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, by, 60, 26, 224); // audit15A Browse minW60高26
            g_batchBrowse = b;
            g_extraCtrls[2].push_back(b); by += 36;
            { HWND fc = bcombo(L"匯出格式", by, {L"SVG", L"EPS", L"PDF", L"AI", L"DXF"});
              SendMessageW(fc, CB_SETCURSEL, 0, 0); } by += 40;
        }
        blabel(L"已儲存的進階設定", by); by += 28;
        { HWND b = makeControl(L"BUTTON", L"▶ 已儲存的進階設定(&S)", BS_PUSHBUTTON, x, by, w, 36, IDC_SAVED_ADV); // audit9 滿寬
          g_batchSavedBtn = b; g_extraCtrls[2].push_back(b); by += 44; } // audit7B 批次Saved入口(ToggleGroupBox證據)
        blabel(L"批次處理紀錄", by); by += 28;
        {
            HWND log = makeControl(L"EDIT", L"", WS_BORDER | ES_MULTILINE | ES_READONLY | WS_VSCROLL,
                                    x, by, w, 110, bid++);
            g_batchLog = log;
            g_extraCtrls[2].push_back(log);
            by += 118;
            // Summary（證據：Show Export Folder + 完成/跳過統計；獨立頁歸屬推定，併入本頁）
            HWND sum = makeControl(L"STATIC", L"摘要：尚未執行批次", 0, x, by, w, 24, bid++);
            g_batchSummary = sum;
            g_extraCtrls[2].push_back(sum); by += 30;
            HWND show = makeControl(L"BUTTON", L"開啟匯出資料夾\n在檔案總管中檢視匯出資料夾", BS_OWNERDRAW, x, by, w, 100, 228); // audit10 ShowExportFolder WizardButton證據
            g_extraCtrls[2].push_back(show);
        }
        HWND lst = makeControl(L"LISTBOX", L"", WS_BORDER | LBS_EXTENDEDSEL, // audit8 QListWidget 捲軸關閉證據
                               x, 334, w, 180, bid++); // audit10 AddImages大按鈕下移,清單高180證據
        g_batchList = lst;
        g_extraCtrls[2].push_back(lst);
    }
    // ===== 匯出子頁補齊（證據 helper 規格）=====
    {
        int ey = 194; int eid = IDC_EXPORT_BASE; // gui-fix:匯出大按鈕上移後跟隨
        auto elabel = [&](const wchar_t* t, int yy) {
            HWND c = makeControl(L"STATIC", t, 0, x, yy, w, 24, eid++);
            g_extraCtrls[5].push_back(c); return c;
        };
        elabel(L"匯出資料夾：", ey); ey += 26;
        {
            HWND e = makeControl(L"EDIT", L"", WS_BORDER | ES_AUTOHSCROLL, x, ey, w - 61, 26, eid++); // audit15A DirBrowse高26+spacing1
            g_expFolder = e; SetWindowSubclass(e, editBorderProc, 93, 0); // audit15A border140
            g_extraCtrls[5].push_back(e);
            HWND b = makeControl(L"BUTTON", L"瀏覽", BS_PUSHBUTTON, x + w - 60, ey, 60, 26, 290); // audit15A Browse minW60高26
            g_expFolderBrowse = b;
            g_extraCtrls[5].push_back(b); ey += 36;
        }
        { HWND fl = elabel(L"檔名：", ey); SetWindowPos(fl, nullptr, x, ey, 60, 24, SWP_NOZORDER); } // addSpacing4 後接編輯框
        {
            HWND e = makeControl(L"EDIT", L"result.svg", WS_BORDER | ES_AUTOHSCROLL, x + 64, ey, w - 64, 28, eid++);
            g_expName = e;
            g_extraCtrls[5].push_back(e); ey += 36;
        }
        { HWND fl = elabel(L"格式：", ey); SetWindowPos(fl, nullptr, x, ey, 60, 24, SWP_NOZORDER); }
        {
            HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 64, ey, 60, 120, eid++);
            g_expFormat = c;
            for (auto n : {L"SVG", L"EPS", L"PDF", L"AI", L"DXF"})
                SendMessageW(c, CB_ADDSTRING, 0, (LPARAM)n);
            SendMessageW(c, CB_SETDROPPEDWIDTH, 80, 0);
            SendMessageW(c, CB_SETITEMHEIGHT, (WPARAM)-1, 14); // audit9 格式選單固定高20
            SendMessageW(c, CB_SETCURSEL, 0, 0);
            g_extraCtrls[5].push_back(c); ey += 36;
        }
        elabel(L"快速存檔", ey); ey += 28;
        {
            HWND b1 = makeControl(L"BUTTON", L"快速存檔(&Q)", BS_PUSHBUTTON, x, ey, 100, 20, 291); // audit7 h20/&Quick
            HWND b2 = makeControl(L"BUTTON", L"瀏覽(&W)", BS_PUSHBUTTON, x + 101, ey, 80, 20, 290); // Bro&wse
            g_expQuick = b1; g_expQuickBrowse = b2;
            HWND b3 = makeControl(L"BUTTON", L"儲存(&S)", BS_PUSHBUTTON, x + 182, ey, 80, 20, IDC_SAVE_SVG); // &Save
            HWND saved = makeControl(L"STATIC", L"（結果已儲存）", 0, x, ey + 24, w, 22, eid++, g_fontBold); // darkgreen bold
            g_expSaved = saved; ShowWindow(saved, SW_HIDE);
            for (HWND c : {b1, b2, b3, saved}) g_extraCtrls[5].push_back(c);
            ey += 54;
        }
        elabel(L"拖放結果", ey); ey += 28;
        {
            HWND drag = makeControl(L"STATIC", L"拖我", SS_OWNERDRAW | SS_NOTIFY, x, ey, 66, 80, 292); // audit8 border#8f8f91/padding-top56
            g_expDrag = drag;
            HWND note = makeControl(L"STATIC", L"拖到其他應用程式，或", 0, x + 76, ey, w - 76, 44, eid++);
            HWND mini = makeControl(L"BUTTON", L"拖曳時最小化", BS_AUTOCHECKBOX, x + 76, ey + 48, w - 76, 24, eid++);
            g_expMini = mini;
            for (HWND c : {drag, note, mini}) g_extraCtrls[5].push_back(c);
            ey += 90;
        }
        { HWND bt = makeControl(L"BUTTON", L"\u25bc \u9ede\u9663\u5716\u532f\u51fa(&E)", BS_PUSHBUTTON, x, ey, w, 28, 496); // audit11B disclosure標題(Bitmap &Export)
          g_bmpExpTitle = bt; g_extraCtrls[5].push_back(bt); ey += 28; }
        { // audit10 Export Size底線置中標題(<center><u>字串證據)
          HWND sz = makeControl(L"STATIC", L"匯出尺寸", SS_CENTER, x, ey, w, 24, eid++, g_fontBold);
          static HFONT ul = CreateFontW(-16, 0, // audit17A 字高16
             0, 0, FW_BOLD, 0, TRUE, 0, DEFAULT_CHARSET, 0, 0, 0, 0, L"Microsoft JhengHei");
          SendMessageW(sz, WM_SETFONT, (WPARAM)ul, TRUE);
          g_extraCtrls[5].push_back(sz); g_bmpExpCtrls.push_back(sz); ey += 26; }
        g_expBmpOrig = elabel(L"原始尺寸 —", ey); g_bmpExpCtrls.push_back(g_expBmpOrig); ey += 26; // Original Size+置中值(值更新見finishLoadImage)
        {
            // audit10 QGridLayout列:標籤/數值框寬50/單位標籤寬25(units_textfield_label證據)
            auto bmpRow = [&](const wchar_t* lab, const wchar_t* val, const wchar_t* unit) {
                // audit15A UnitsTextField文字框固定高20/單位標籤寬25;Bitmap VBox spacing1->pitch21
                HWND l = makeControl(L"STATIC", lab, 0, x, ey, 110, 20, eid++);
                HWND e = makeControl(L"EDIT", val, WS_BORDER | ES_NUMBER, x + 120, ey, 50, 20, eid++);
                HWND u = makeControl(L"STATIC", unit, 0, x + 175, ey, 25, 20, eid++);
                for (HWND c : {l, e, u}) { g_extraCtrls[5].push_back(c); g_bmpExpCtrls.push_back(c); }
                ey += 21; return e;
            };
            g_expBmpW = bmpRow(L"寬度：", L"400", L"px");
            g_expBmpH = bmpRow(L"高度：", L"400", L"px");
            g_expBmpScale = bmpRow(L"縮放：", L"100", L"%"); // Scale欄(scale鍵證據)
            ey += 7; // addSpacing7
            HWND bb = makeControl(L"BUTTON", L"瀏覽(&O)", BS_PUSHBUTTON, x, ey, 80, 32, 290); // Br&owse
            g_expBmpBrowse = bb;
            HWND bs = makeControl(L"BUTTON", L"儲存(&V)", BS_PUSHBUTTON, x + 87, ey, 110, 32, IDC_EXPORT_PNG); // audit11B Sa&ve(非僅PNG,格式見exportPng)
            g_extraCtrls[5].push_back(bb); g_extraCtrls[5].push_back(bs);
            g_bmpExpCtrls.push_back(bb); g_bmpExpCtrls.push_back(bs); // audit11B
            g_expSaveSetBtn = makeControl(L"BUTTON", L"儲存設定(&T)", BS_PUSHBUTTON, x + 204, ey, 130, 32, 490);
            g_extraCtrls[5].push_back(g_expSaveSetBtn);
            { // audit9B Bitmap scale快捷鈕+Export疑難排解鈕
              HWND sl2 = makeControl(L"STATIC", L"縮放快捷：", 0, x, ey + 39, 90, 22, eid++);
              g_extraCtrls[5].push_back(sl2); g_bmpExpCtrls.push_back(sl2); // audit11B
              const wchar_t* scn[4] = {L"1x", L"2x", L"3x", L"4x"};
              for (int i = 0; i < 4; ++i) {
                  HWND sb = makeControl(L"BUTTON", scn[i], BS_PUSHBUTTON, x + 92 + i * 56, ey + 36, 50, 28, 491 + i);
                  g_extraCtrls[5].push_back(sb); g_bmpExpCtrls.push_back(sb); // audit11B
              }
              HWND tb = makeControl(L"BUTTON", L"疑難排解（回到檢視）", BS_PUSHBUTTON, x, ey + 70, 220, 32, 495);
              g_extraCtrls[5].push_back(tb);
            }
        }
    }
    // ===== Export Options 三下拉（原版字串：Shape/Stroking/DXF mode + 各選項）=====
    {
        int oy = 860; int oid = IDC_EXPORT_BASE + 40; // audit10 Bitmap列展開下移
        auto olabel = [&](const wchar_t* t, int yy) { // audit9 QFormLayout 水平10/垂直3
            HWND c = makeControl(L"STATIC", t, 0, x, yy + 3, 110, 22, oid++);
            g_extraCtrls[5].push_back(c); return c;
        };
        auto ocombo = [&](int yy, std::initializer_list<const wchar_t*> opts, int def) {
            HWND c = makeControl(L"COMBOBOX", L"", CBS_DROPDOWNLIST, x + 120, yy, w - 120, 160, oid++);
            for (auto o : opts) SendMessageW(c, CB_ADDSTRING, 0, (LPARAM)o);
            SendMessageW(c, CB_SETCURSEL, def, 0);
            g_extraCtrls[5].push_back(c); return c;
        };
        olabel(L"形狀模式：", oy);
        g_expShapeMode = ocombo(oy, {L"形狀互相堆疊", L"形狀嵌入下方形狀的鏤空處",
                                     L"形狀嵌入鏤空處並依顏色分組"}, 2); oy += 31;
        olabel(L"描邊模式：", oy);
        g_expStrokeMode = ocombo(oy, {L"描繪形狀邊界", L"不描繪形狀邊界"}, 1); oy += 31;
        olabel(L"DXF 模式：", oy);
        g_expDxfMode = ocombo(oy, {L"直線與雲形曲線",
                                   L"僅直線，雲形曲線轉較少直線（檔案較小）",
                                   L"僅直線，雲形曲線轉較多直線（檔案較大）"}, 2); oy += 31;
        olabel(L"EPS 相容模式：", oy); // audit7B eps_compatibility_mode鍵
        g_expEpsMode = ocombo(oy, {L"縮寫運算子", L"完整運算子名"}, 1);
    }
    // ===== Help 面板（證據：寬357、Back/Next/Contents/關閉 min80）=====
    {
        const wchar_t* hb[4] = {L"◀ 上一頁", L"下一頁 ▶", L"目錄", L"✕ 關閉"};
        for (int i = 0; i < 4; ++i) {
            HWND c = makeControl(L"BUTTON", hb[i], BS_PUSHBUTTON,
                                 8 + i * 86, 76, 82, 32, IDC_HELP_BASE + i); // audit15A
            g_helpCtrls.push_back(c);
        }
        HWND txt = g_helpText = makeControl(L"STATIC",
            L"說明目錄\n\n1. 載入圖片：匯入、貼上或批次處理\n"
            L"2. 精靈模式：全自動 / 基本 / 進階\n"
            L"3. 圖片類型與品質\n4. 調色盤與顏色模式\n"
            L"5. 檢視結果與改善\n6. 匯出 SVG / EPS / PDF / AI / DXF\n\n"
            L"左側預覽可用方向鍵、縮放滑桿與圖層開關操作。",
            0, 16, 124, kPanelW - 32, 420, IDC_HELP_BASE + 4);
        g_helpCtrls.push_back(txt);
    }
    // 預覽縮放（原版 zoom_slider 垂直滑桿）＋符合視窗
    g_zoomSlider = makeControl(TRACKBAR_CLASSW, L"", TBS_VERT | TBS_NOTICKS | TBS_REVERSED,
                               0, 0, 28, 220, IDC_ZOOM);
    SendMessageW(g_zoomSlider, TBM_SETRANGE, TRUE, MAKELONG(0, 300));
    SendMessageW(g_zoomSlider, TBM_SETPOS, TRUE, 101);
    SetWindowSubclass(g_zoomSlider, zoomProc, 92, 0); // audit11A zoom_slider stylesheet自繪
    // audit7B 移除永遠隱藏的Fit死控件(NAV1 fitzoom代行)
    // 圖層開關（原版 layers_frame）
    g_layerBmp = makeControl(L"BUTTON", L"Bitmap (B)", BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_BMP);
    g_layerFill = makeControl(L"BUTTON", L"Vector (V)", BS_PUSHBUTTON | BS_AUTOCHECKBOX | BS_PUSHLIKE, 0, 0, 84, 28, IDC_LAYER_FILL);
    SendMessageW(g_layerBmp, BM_SETCHECK, BST_CHECKED, 0);
    SendMessageW(g_layerFill, BM_SETCHECK, BST_CHECKED, 0);
    // 底部導覽
    g_backBtn = makeControl(L"BUTTON", L"上一步(&B)", BS_PUSHBUTTON, 24, 0, 110, 44, IDC_BACK, g_fontBold); // gui-fix
    g_nextBtn = makeControl(L"BUTTON", L"下一步(&N)", BS_PUSHBUTTON, 0, 0, 110, 44, IDC_NEXT, g_fontBold); // gui-fix
    updateValueLabels();
}


// ===== 本輪功能：批次 / Quick Save / Drag / 設定存讀 / Compare =====
std::wstring getText(HWND c){
    if (!c) return L"";
    int n = GetWindowTextLengthW(c);
    std::vector<wchar_t> b(n + 1, 0);
    GetWindowTextW(c, b.data(), n + 1);
    return b.data();
}
// audit16B 選單文字&為mnemonic標記(Win32語意):設定名/目錄含&須跳脫為&&,原顯示缺字且Alt誤觸
std::wstring menuText(const std::wstring& s){
    std::wstring o; for (wchar_t c : s) { if (c == L'&') o += L"&&"; else o += c; } return o;
}
void batchLog(const std::wstring& line){
    if(!g_batchLog) return;
    SendMessageW(g_batchLog,EM_SETLIMITTEXT,0,0); // audit17B 原EDIT預設上限使長批次紀錄截斷(QTextEdit無此限)
    int len=GetWindowTextLengthW(g_batchLog);
    SendMessageW(g_batchLog,EM_SETSEL,len,len);
    std::wstring t=line+L"\r\n";
    SendMessageW(g_batchLog,EM_REPLACESEL,FALSE,(LPARAM)t.c_str());
}
int CALLBACK pickFolderCb(HWND h, UINT m, LPARAM, LPARAM data) {
    if (m == BFFM_INITIALIZED && data) SendMessageW(h, BFFM_SETSELECTIONW, TRUE, data);
    return 0;
}
std::wstring pickFolder(const std::wstring& initial = L""){
    FocusGuard fg; // audit18B
    std::wstring init = initial.empty() ? regGetString(L"export_directory") : initial;
    // audit18B Qt QFileDialog選目錄無MAX_PATH限;SHGetPathFromIDListW使>260目錄回空,
    // 改IFileOpenDialog FOS_PICKFOLDERS取完整路徑,失敗才退舊SHBrowse
    IFileOpenDialog* dlg = nullptr;
    if (SUCCEEDED(CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER,
                                   IID_PPV_ARGS(&dlg))) && dlg) {
        DWORD opts = 0; dlg->GetOptions(&opts);
        dlg->SetOptions(opts | FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST);
        dlg->SetTitle(L"選擇資料夾");
        if (!init.empty() && GetFileAttributesW(init.c_str()) != INVALID_FILE_ATTRIBUTES) {
            IShellItem* item = nullptr;
            if (SUCCEEDED(SHCreateItemFromParsingName(init.c_str(), nullptr, IID_PPV_ARGS(&item))) && item) {
                dlg->SetFolder(item); item->Release();
            }
        }
        std::wstring result;
        if (SUCCEEDED(dlg->Show(g_hwnd))) {
            IShellItem* item = nullptr;
            if (SUCCEEDED(dlg->GetResult(&item)) && item) {
                PWSTR path = nullptr;
                if (SUCCEEDED(item->GetDisplayName(SIGDN_FILESYSPATH, &path)) && path) {
                    result = path; CoTaskMemFree(path);
                }
                item->Release();
            }
        }
        dlg->Release();
        return result;
    }
    BROWSEINFOW bi{}; bi.hwndOwner=g_hwnd; bi.lpszTitle=L"選擇資料夾";
    bi.lpfn = pickFolderCb; bi.lParam = (LPARAM)init.c_str();
    bi.ulFlags=BIF_RETURNONLYFSDIRS|BIF_NEWDIALOGSTYLE;
    PIDLIST_ABSOLUTE pidl=SHBrowseForFolderW(&bi);
    if(!pidl) return L"";
    wchar_t path[MAX_PATH]={};
    BOOL okPath = SHGetPathFromIDListW(pidl,path);
    CoTaskMemFree(pidl); return okPath ? std::wstring(path) : std::wstring();
}
bool loadImagePixels(const std::wstring& path, vec::Image& img){
    Bitmap* bmp=Bitmap::FromFile(path.c_str());
    if(!bmp||bmp->GetLastStatus()!=Ok){ delete bmp; std::string e; return vec::loadImageFile(toUtf8(path),img,e); }
    int W=(int)bmp->GetWidth(),H=(int)bmp->GetHeight();
    BitmapData d{}; Rect r(0,0,W,H);
    if(bmp->LockBits(&r,ImageLockModeRead,PixelFormat32bppARGB,&d)!=Ok){delete bmp;return false;}
    img.width=W; img.height=H; img.pixels.resize((size_t)W*H);
    for(int y=0;y<H;++y){ const uint8_t* row=(const uint8_t*)d.Scan0+(size_t)y*d.Stride;
        for(int x=0;x<W;++x){ const uint8_t* q=row+x*4; img.pixels[(size_t)y*W+x]={q[2],q[1],q[0],q[3]}; } }
    bmp->UnlockBits(&d); delete bmp; return true;
}
// 批次縮放：證據 VmController::shrinkImageAsNeeded 上限 1,600,000 像素、
// rescaleImage 僅在像素數超過上限時縮小（面積平均）。Resize Policy 兩選項
// Avoid if possible / As recommended 與上限的對應無絕對證據，
// 本實作：As recommended 套用 1.6M 上限、Avoid 不縮（推定，標明）。
bool shrinkForBatch(vec::Image& img) {
    const long long kCap = 1600000;
    long long px = (long long)img.width * img.height;
    if (px <= kCap) return false;
    // audit3 partC: computeNewSize整數因子 k=ceil(sqrt(px/cap))【絕對】
    int k = (int)std::ceil(std::sqrt((double)px / (double)kCap));
    if (k < 1) k = 1;
    int nw = std::max(1, img.width / k);
    int nh = std::max(1, img.height / k);
    vec::Image out; out.width = nw; out.height = nh;
    out.pixels.resize((size_t)nw * nh);
    for (int y = 0; y < nh; ++y) {
        int y0 = y * img.height / nh, y1 = std::max(y0 + 1, (y + 1) * img.height / nh);
        for (int x = 0; x < nw; ++x) {
            int x0 = x * img.width / nw, x1 = std::max(x0 + 1, (x + 1) * img.width / nw);
            long long sr = 0, sg = 0, sb = 0, sa = 0, cnt = 0;
            for (int yy = y0; yy < y1; ++yy)
                for (int xx = x0; xx < x1; ++xx) {
                    vec::Color c = img.pixels[(size_t)yy * img.width + xx];
                    sr += c.r; sg += c.g; sb += c.b; sa += c.a; ++cnt;
                }
            out.pixels[(size_t)y * nw + x] = {(uint8_t)(sr / cnt), (uint8_t)(sg / cnt),
                                              (uint8_t)(sb / cnt), (uint8_t)(sa / cnt)};
        }
    }
    img = std::move(out);
    return true;
}
bool batchListContains(const std::wstring& f) {
    int n = (int)SendMessageW(g_batchList, LB_GETCOUNT, 0, 0);
    for (int i = 0; i < n; ++i) {
        int len = (int)SendMessageW(g_batchList, LB_GETTEXTLEN, i, 0);
        std::vector<wchar_t> buf(len + 1, 0);
        SendMessageW(g_batchList, LB_GETTEXT, i, (LPARAM)buf.data());
        if (_wcsicmp(normalizedPath(buf.data()).c_str(), normalizedPath(f).c_str()) == 0) return true;
    }
    return false;
}
int batchAddFiles(const std::vector<std::wstring>& files) {
    // audit12B 錯誤分類(原版字串:already added ignored/extension(s) not recognized/Failed To Add File(s))
    int failed = 0, dup = 0, badExt = 0; bool added = false;
    for (auto& f : files) {
        DWORD attr = GetFileAttributesW(f.c_str());
        if (attr != INVALID_FILE_ATTRIBUTES && !(attr & FILE_ATTRIBUTE_DIRECTORY) &&
            hasImageExtension(f) && batchListContains(f)) { ++failed; ++dup; continue; }
        if (attr == INVALID_FILE_ATTRIBUTES || (attr & FILE_ATTRIBUTE_DIRECTORY) ||
            !hasImageExtension(f)) { ++failed; ++badExt; continue; }
        SendMessageW(g_batchList, LB_ADDSTRING, 0, (LPARAM)f.c_str()); added = true;
        size_t slash = f.find_last_of(L"\\/"); // audit12B 加入成功更新RecentDirs/current_directory(Batch Recent Folders資料來源)
        if (slash != std::wstring::npos) {
            std::wstring dir = f.substr(0, slash == 0 ? 1 : slash == 2 && f[1] == L':' ? 3 : slash); // audit20B 根目錄保留C:(根目錄)
            g_recentDirs.erase(std::remove_if(g_recentDirs.begin(), g_recentDirs.end(), // audit14B 路徑不分大小寫去重
                [&](const std::wstring& o){ return _wcsicmp(o.c_str(), dir.c_str()) == 0; }), g_recentDirs.end());
            g_recentDirs.insert(g_recentDirs.begin(), dir);
            if (g_recentDirs.size() > 10) g_recentDirs.resize(10);
            regPutString(L"current_directory", dir);
        }
    }
    if (added) saveRecent(); // audit12B
    if (failed > 0) {
        const wchar_t* msg = dup == failed ? L"所選檔案中有部分或全部已加入清單，已忽略重複項目。"
            : badExt == failed ? L"副檔名無法辨識，無法開啟部分檔案。"
            : L"部分檔案無法加入清單（重複、格式不支援或不存在）。";
        MessageBoxW(g_hwnd, msg, L"無法加入檔案", MB_OK | MB_ICONWARNING);
    }
    return failed;
}
// audit12B Batch Add Images/Recent Directories Browse共用:help證據Recent每列Browse在該目錄開檔案對話框加入
void batchBrowseImages(const std::wstring& initialDir) {
    FocusGuard fg; // audit18B
    OPENFILENAMEW ofn{}; ofn.lStructSize = sizeof(ofn); ofn.hwndOwner = g_hwnd;
    ofn.lpstrFilter = L"所有圖片格式\0*.png;*.jpg;*.jpeg;*.bmp;*.gif;*.tif;*.tiff;*.ppm;*.pgm;*.pbm;*.xpm;*.jng\0";
    ofn.Flags = OFN_FILEMUSTEXIST | OFN_ALLOWMULTISELECT | OFN_EXPLORER;
    std::vector<wchar_t> big(65536, 0); ofn.lpstrFile = big.data(); ofn.nMaxFile = (DWORD)big.size();
    if (!initialDir.empty() && GetFileAttributesW(initialDir.c_str()) != INVALID_FILE_ATTRIBUTES)
        ofn.lpstrInitialDir = initialDir.c_str();
    if (GetOpenFileNameW(&ofn)) {
        std::wstring dir = big.data(); size_t off = dir.size() + 1;
        std::vector<std::wstring> files;
        if (big[off] == 0) files.push_back(dir);
        else while (big[off]) { files.push_back(dir + L"\\" + (big.data() + off));
            off += wcslen(big.data() + off) + 1; }
        batchAddFiles(files);
    } else if (CommDlgExtendedError() == FNERR_BUFFERTOOSMALL) // audit12B 錯誤路徑:選太多檔不靜默失敗
        MessageBoxW(g_hwnd, L"所選檔案太多，無法一次加入。請分批加入。", L"無法加入檔案", MB_OK | MB_ICONWARNING);
}
void runBatch(){
    if(g_batchRunning){ MessageBoxW(g_hwnd,L"批次處理進行中。",L"批次處理",MB_OK); return; }
    if(g_busy){ MessageBoxW(g_hwnd,L"正在處理中，請稍候。",L"批次處理",MB_OK); return; }
    int n=(int)SendMessageW(g_batchList,LB_GETCOUNT,0,0);
    if(n<=0){ MessageBoxW(g_hwnd,L"清單中沒有檔案。",L"批次處理",MB_OK); return; }
    std::wstring folder=getText(g_batchFolder);
    if(folder.empty()) folder=pickFolder();
    if(folder.empty()) return;
    int fmt=(int)SendMessageW(g_batchCombo[6],CB_GETCURSEL,0,0); if(fmt<0||fmt>4) fmt=0;
    int resizeSel=(int)SendMessageW(g_batchCombo[0],CB_GETCURSEL,0,0); // 0避免 1依建議
    int typeSel=(int)SendMessageW(g_batchCombo[1],CB_GETCURSEL,0,0);
    int qualSel=(int)SendMessageW(g_batchCombo[2],CB_GETCURSEL,0,0);
    int colorModeSel=(int)SendMessageW(g_batchCombo[3],CB_GETCURSEL,0,0); // 0自訂 1無限 2自動
    int colorSel=(int)SendMessageW(g_batchCombo[4],CB_GETCURSEL,0,0);
    // 證據：開始前先掃描覆寫衝突（Overwrite/Skip/Cancel），全衝突且 Skip 則不處理
    int overwriteMode=-1;
    {
        int conflicts = 0;
        std::vector<std::wstring> seenStems; // audit7B 同stem輸出互相覆寫偵測(Would Overwrite清單證據)
        for (int i = 0; i < n; ++i) {
            int len = (int)SendMessageW(g_batchList, LB_GETTEXTLEN, i, 0);
            std::vector<wchar_t> buf(len + 1, 0);
            SendMessageW(g_batchList, LB_GETTEXT, i, (LPARAM)buf.data());
            std::wstring path = buf.data();
            std::wstring stem = path.substr(path.find_last_of(L"\\/") + 1);
            size_t dot = stem.find_last_of(L'.');
            if (dot != std::wstring::npos) stem = stem.substr(0, dot);
            std::wstring stemLow=stem; for(auto& c:stemLow) c=towlower(c);
            bool dup=std::find(seenStems.begin(),seenStems.end(),stemLow)!=seenStems.end();
            if(!dup) seenStems.push_back(stemLow);
            if (dup || GetFileAttributesW((folder + L"\\" + stem + kFormatExt[fmt]).c_str()) != INVALID_FILE_ATTRIBUTES)
                ++conflicts;
        }
        if (conflicts > 0) {
            int ans = MessageBoxW(g_hwnd,
                L"匯出資料夾已有同名檔案，或多張圖片輸出同名互相覆寫。\n是＝覆寫，否＝跳過同名，取消＝中止批次。",
                L"覆寫既有檔案？", MB_YESNOCANCEL | MB_ICONQUESTION);
            if (ans == IDCANCEL) return;
            overwriteMode = (ans == IDYES) ? 1 : 0;
            if (overwriteMode == 0 && conflicts == n) {
                MessageBoxW(g_hwnd, L"沒有可處理的檔案：所有輸出檔案都已存在。",
                            L"批次處理", MB_OK | MB_ICONINFORMATION);
                return;
            }
        }
    }
    // audit19B 覆寫確認通過後才建資料夾(取消不留新建目錄,同audit18B Mrs時機)
    { // audit17B 證據:Directory does not exist./Create directory?字串+QDir::mkpath匯入;
      // 原批次目錄不存在逐檔寫失敗,QuickSave已有建立詢問而批次沒有
        DWORD fa=GetFileAttributesW(folder.c_str());
        if(fa==INVALID_FILE_ATTRIBUTES){
            if(MessageBoxW(g_hwnd,(L"資料夾不存在，要建立嗎？\n"+folder).c_str(),
                           L"建立資料夾",MB_YESNO|MB_ICONQUESTION)!=IDYES) return;
            bool made=true;
            for(size_t i=1;i<=folder.size();++i)
                if(i==folder.size()||folder[i]==L'\\'||folder[i]==L'/'){
                    std::wstring part=folder.substr(0,i);
                    if(part.size()>1&&part.back()!=L':'&&
                       GetFileAttributesW(part.c_str())==INVALID_FILE_ATTRIBUTES&&
                       !CreateDirectoryW(part.c_str(),nullptr)){made=false;break;} }
            if(!made){ MessageBoxW(g_hwnd,(L"無法建立資料夾：\n"+folder).c_str(),
                                   L"批次處理",MB_OK|MB_ICONWARNING); return; }
        } else if(!(fa&FILE_ATTRIBUTE_DIRECTORY)){
            MessageBoxW(g_hwnd,(L"匯出路徑不是資料夾：\n"+folder).c_str(),
                        L"批次處理",MB_OK|MB_ICONWARNING); return; }
    }
    SetWindowTextW(g_batchFolder,folder.c_str()); // audit20B Mrs/export_directory待實際寫出成功才寫(原覆寫確認後、處理前即寫:全失敗/立即取消亦進Mrs,同quickSave成功才addMrsDir)
    int transSel=(int)SendMessageW(g_batchCombo[5],CB_GETCURSEL,0,0); // audit7B Working前擷取,泵訊息不可改
    g_batchRunning=true; g_batchCancel.store(false);
    if(g_batchStartBtn) EnableWindow(g_batchStartBtn,FALSE);
    if(g_batchCancelBtn) EnableWindow(g_batchCancelBtn,TRUE);
    // audit7B 批次走Working雙進度條(batchProgressNotification證據):bar1單張 bar2批次
    int batchPrevPage=g_page,batchPrevExtra=g_extra,batchPrevStep=g_step;
    g_page=3; g_extra=6;
    if(g_workBar1) setWorkBar(0, 0);
    if(g_workBar2) setWorkBar(1, 0);
    if(g_workStage) SetWindowTextW(g_workStage,L"階段：準備中");
    if(g_workLabel2){ wchar_t t[96]; wsprintfW(t,L"批次：0/%d",n); SetWindowTextW(g_workLabel2,t); }
    if(g_workCancel){ EnableWindow(g_workCancel,TRUE); SetWindowTextW(g_workCancel,L"✕ 取消(&C)"); }
    refreshLayout();
    wchar_t startMsg[128]; wsprintfW(startMsg,L"開始批次處理 %d 張圖片…",n);
    batchLog(startMsg);
    int ok=0,fail=0,skipped=0;
    std::vector<std::wstring> seenOut; // audit7B
    for(int i=0;i<n;++i){
        if(g_batchCancel.load()){ skipped=n-i; batchLog(L"批次已取消。"); break; }
        int tlen=(int)SendMessageW(g_batchList,LB_GETTEXTLEN,i,0);
        std::vector<wchar_t> buf(tlen+1,0);
        SendMessageW(g_batchList,LB_GETTEXT,i,(LPARAM)buf.data());
        std::wstring path=buf.data();
        wchar_t prog[128]; wsprintfW(prog,L"處理圖片 %d/%d…",i+1,n);
        SetWindowTextW(g_hwnd,prog);
        if(g_workBar2) setWorkBar(1, n?i*100/n:0); // audit7B batchProgress
        if(g_workLabel2){ wchar_t t[128]; wsprintfW(t,L"批次：處理圖片 %d/%d",i+1,n); SetWindowTextW(g_workLabel2,t); }
        if(g_workBar1) setWorkBar(0, 0);
        vec::Image img;
        if(!loadImagePixels(path,img)){ batchLog(L"跳過（無法載入）："+path); ++fail; continue; }
        if(resizeSel==1){
            int ow=img.width, oh=img.height;
            if(shrinkForBatch(img)){
                wchar_t sm[160]; wsprintfW(sm,L"依建議縮小：%d x %d → %d x %d",ow,oh,img.width,img.height);
                batchLog(sm);
            }
        }
        std::string ext; { size_t dp=path.find_last_of(L'.');
            if(dp!=std::wstring::npos) ext=toUtf8(path.substr(dp)); }
        auto cl=vec::classifyImageEx(img,ext); // audit9B Batch Auto-detect用分類器(type+quality),原quality固定中
        int type=typeSel>=3?(cl.type==vec::ImageType::Photo?2:cl.type==vec::ImageType::LogoAA?1:0)
                          :(typeSel==0?2:typeSel==1?1:0);
        int detail=qualSel>=3?std::max(0,std::min(2,cl.quality)):qualSel;
        vec::Settings st; st.ep=vec::presetParams(type,detail);
        // Color Mode（證據 Custom/Unlimited/Auto-detect）：
        // 自訂=固定顏色數、無限=自動色數、自動判斷=依顏色數下拉
        if(colorModeSel==0){ st.autoColors=false; st.colors=colorSel==0?16:24; }
        else if(colorModeSel==1){ st.autoColors=true; st.colors=24; }
        else { st.autoColors=colorSel>=2; st.colors=colorSel==0?16:24; }
        st.minArea=st.ep.minPixels; // audit3: 不預設清<20px
        st.preprocess=st.ep.noiseOrder>0;
        st.flattenMode=transSel==1?1:0; // 保留透明/壓平白色/自動判斷
        if (!g_batchAdvName.empty()) { // audit7B 批次Saved Adv實際套用
            int saveMode = g_mode; g_mode = MODE_ADVANCED;
            vec::Settings adv = readSettings(); g_mode = saveMode;
            adv.flattenMode = st.flattenMode;
            st = adv;
            if (i == 0) batchLog(L"使用進階設定：" + g_batchAdvName);
        }
        st.sourceExt=ext; // audit11 Config+264 副檔名類別
        st.cancelFlag=&g_batchCancel;
        // progress 回呼泵訊息，讓取消按鈕在單張處理中也能生效
        int lastPct=-1;
        vec::Result r=vec::vectorize(img,st,[&](int pct,const char* phase){
            if(pct!=lastPct){ lastPct=pct; // audit7B bar1=taskProgress
                if(g_workBar1) setWorkBar(0, pct);
                if(g_workStage&&phase){ const wchar_t* nm=L"階段：處理中";
                    if(!strcmp(phase,"palette")) nm=L"階段：分析影像顏色";
                    else if(!strcmp(phase,"segmentation")) nm=L"階段：分割影像";
                    else if(!strcmp(phase,"smoothing")) nm=L"階段：平滑結果";
                    else if(!strcmp(phase,"fitting")) nm=L"階段：減少節點";
                    else if(!strcmp(phase,"assemble")) nm=L"階段：組裝路徑";
                    else if(!strcmp(phase,"done")) nm=L"階段：完成";
                    SetWindowTextW(g_workStage,nm); } }
            MSG msg; while(PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)){TranslateMessage(&msg);DispatchMessageW(&msg);}
        });
        if(r.cancelled || g_batchCancel.load()){
            skipped=n-i; batchLog(L"批次已取消。"); break;
        }
        std::wstring stem=path.substr(path.find_last_of(L"\\/")+1);
        size_t dot=stem.find_last_of(L'.'); if(dot!=std::wstring::npos) stem=stem.substr(0,dot);
        while(!stem.empty()&&(stem.back()==L' '||stem.back()==L'.')) stem.pop_back(); // audit17B ensureFilenameValid尾隨正規化
        { std::wstring up=stem; for(auto& ch:up) ch=towupper(ch); // audit17B 空stem(.png)/保留名(CON.png)原產生.svg/CON.svg寫失敗無說明
          bool reserved=up==L"CON"||up==L"PRN"||up==L"AUX"||up==L"NUL"||
              (up.size()==4&&(up.rfind(L"COM",0)==0||up.rfind(L"LPT",0)==0)&&up[3]>=L'1'&&up[3]<=L'9');
          if(stem.empty()||reserved){ batchLog(L"跳過（輸出檔名無效）："+path); ++fail; continue; } }
        std::wstring out=folder+L"\\"+stem+kFormatExt[fmt];
        { std::wstring stemLow=stem; for(auto& c:stemLow) c=towlower(c);
          bool dup=std::find(seenOut.begin(),seenOut.end(),stemLow)!=seenOut.end();
          if(!dup) seenOut.push_back(stemLow);
          if(overwriteMode==0 && (dup || GetFileAttributesW(out.c_str())!=INVALID_FILE_ATTRIBUTES)){
              batchLog(L"跳過（同名輸出）："+out); ++skipped; continue;
          } }
        if(writeFileUtf8(out,exportText(fmt,r))){ batchLog(L"完成："+out); ++ok; }
        else { batchLog(L"跳過（無法寫入）："+out); ++fail; }
        MSG msg; while(PeekMessageW(&msg,nullptr,0,0,PM_REMOVE)){TranslateMessage(&msg);DispatchMessageW(&msg);}
    }
    wchar_t done[192];
    wsprintfW(done,L"摘要：完成 %d、失敗 %d、未處理 %d（共 %d）",ok,fail,skipped,n);
    batchLog(done);
    if(g_batchSummary) SetWindowTextW(g_batchSummary,done);
    SetWindowTextW(g_hwnd, g_hasImage && !g_imageName.empty() ? (L"點陣圖轉向量圖 — " + g_imageName).c_str() : L"點陣圖轉向量圖"); // audit16B 同上(批次)
    if(g_workBar2) setWorkBar(1, 100);
    g_batchRunning=false;
    if(ok>0){ regPutString(L"export_directory",folder); if(g_expFolder) SetWindowTextW(g_expFolder,folder.c_str()); addMrsDir(folder); } // audit20B 同上
    g_page=batchPrevPage; g_extra=batchPrevExtra; g_step=batchPrevStep; g_batchPage=2; // audit8B 完成進批次摘要頁看Log
    if(g_batchStartBtn) EnableWindow(g_batchStartBtn,TRUE);
    if(g_batchCancelBtn) EnableWindow(g_batchCancelBtn,FALSE);
    refreshLayout();
    if(g_closePending){ g_closePending=false; PostMessageW(g_hwnd,WM_CLOSE,0,0); } // audit9B
}
void quickSave(){
    if(g_busy || g_batchRunning){ MessageBoxW(g_hwnd,L"處理中無法儲存向量圖，請等目前工作完成或先取消。",L"處理中無法儲存",MB_OK|MB_ICONINFORMATION); return; }
    if(!g_hasResult){ MessageBoxW(g_hwnd,L"目前尚無向量結果。請先依向量化精靈完成向量化。",L"無法儲存向量圖",MB_OK); return; }
    int fmt=(int)SendMessageW(g_expFormat,CB_GETCURSEL,0,0); if(fmt<0||fmt>4) fmt=0;
    std::wstring folder=getText(g_expFolder), name=getText(g_expName);
    // 證據：空檔名/非法字元/不存在目錄各有專屬流程
    std::wstring base=name;
    size_t dot=base.find_last_of(L'.');
    if(dot!=std::wstring::npos) base=base.substr(0,dot);
    while(!base.empty() && (base.back()==L' ' || base.back()==L'.')) base.pop_back(); // audit15B Windows尾隨空白/點正規化(ensureFilenameValid)
    { std::wstring up=base; for(auto& ch:up) ch=towupper(ch); // audit15B Windows保留裝置名(CON.svg亦保留)
      bool reserved = up==L"CON"||up==L"PRN"||up==L"AUX"||up==L"NUL"||
          (up.size()==4 && (up.rfind(L"COM",0)==0||up.rfind(L"LPT",0)==0) && up[3]>=L'1'&&up[3]<=L'9');
      if(reserved){ MessageBoxW(g_hwnd,L"檔名為 Windows 保留裝置名稱，請換一個檔名。",L"檔名無效",MB_OK|MB_ICONWARNING); return; } }
    if(base.empty() || base.find_first_of(L"\\/:*?\"<>|")!=std::wstring::npos ||
       base==L"." || base==L".."){
        MessageBoxW(g_hwnd,L"檔名為空或包含非法字元，請修正後再試。",L"檔名無效",MB_OK|MB_ICONWARNING);
        return;
    }
    name=base+kFormatExt[fmt];
    if(folder.empty()){
        MessageBoxW(g_hwnd,L"尚未指定匯出資料夾。",L"快速存檔",MB_OK|MB_ICONWARNING);
        return;
    }
    // audit19B 來源/覆寫確認先於建資料夾副作用(取消覆寫不應留下新建目錄,同audit18B時機原則)
    std::wstring path=folder+L"\\"+name;
    if(samePathCI(path,g_imagePath)){ MessageBoxW(g_hwnd,L"不能覆寫來源檔案，請換一個檔名或資料夾。",L"不能覆寫來源檔案",MB_OK|MB_ICONWARNING); return; }
    if(GetFileAttributesW(path.c_str())!=INVALID_FILE_ATTRIBUTES &&
       MessageBoxW(g_hwnd,(L"檔案已存在，要覆寫嗎？\n"+path).c_str(),
                   L"覆寫檔案",MB_YESNO|MB_ICONQUESTION)!=IDYES) return;
    DWORD attr=GetFileAttributesW(folder.c_str());
    if(attr==INVALID_FILE_ATTRIBUTES){
        if(MessageBoxW(g_hwnd,(L"資料夾不存在，要建立嗎？\n"+folder).c_str(),
                       L"建立資料夾",MB_YESNO|MB_ICONQUESTION)!=IDYES) return;
        // audit16B 巢狀目錄逐層建立(Qt mkpath語意;原CreateDirectory單層,父目錄不存在必失敗)
        bool made = true;
        for (size_t i = 1; i <= folder.size(); ++i)
            if (i == folder.size() || folder[i] == L'\\' || folder[i] == L'/') {
                std::wstring part = folder.substr(0, i);
                if (part.size() > 1 && part.back() != L':' &&
                    GetFileAttributesW(part.c_str()) == INVALID_FILE_ATTRIBUTES &&
                    !CreateDirectoryW(part.c_str(), nullptr)) { made = false; break; }
            }
        if(!made){
            MessageBoxW(g_hwnd,(L"無法建立資料夾：\n"+folder).c_str(),L"快速存檔",MB_OK|MB_ICONWARNING);
            return;
        }
    } else if(!(attr&FILE_ATTRIBUTE_DIRECTORY)){
        MessageBoxW(g_hwnd,(L"匯出路徑不是資料夾：\n"+folder).c_str(),L"快速存檔",MB_OK|MB_ICONWARNING);
        return;
    }
    if(writeFileUtf8(path,exportText(fmt,g_result))){
        regPutString(L"export_directory",folder); regPutDword(L"export_format",(DWORD)fmt);
        regPutDword(L"batch_format_sel",(DWORD)fmt); addMrsDir(folder); // audit13B 共用目錄/Mrs同步
        if(g_batchFolder) SetWindowTextW(g_batchFolder,folder.c_str());
        if(g_batchCombo[6]) SendMessageW(g_batchCombo[6],CB_SETCURSEL,fmt,0);
        g_expSavedVisible=true; ShowWindow(g_expSaved,SW_SHOW); // audit8B
        SetTimer(g_hwnd,2,5000,nullptr); // 證據 QTimer 5000ms 隱藏提示
        SetWindowTextW(g_status,(L"已儲存："+path).c_str());
    } else MessageBoxW(g_hwnd,(L"無法開啟檔案寫入：\n"+path).c_str(),L"儲存檔案失敗",MB_OK|MB_ICONWARNING);
}
// OLE 拖出暫存 SVG（CF_HDROP）
struct DropSource : IDropSource {
    LONG ref=1;
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid,void** ppv) override {
        if(riid==IID_IUnknown||riid==IID_IDropSource){*ppv=this;AddRef();return S_OK;}
        *ppv=nullptr; return E_NOINTERFACE; }
    ULONG STDMETHODCALLTYPE AddRef() override { return ++ref; }
    ULONG STDMETHODCALLTYPE Release() override { if(--ref==0){delete this;return 0;} return ref; }
    HRESULT STDMETHODCALLTYPE QueryContinueDrag(BOOL esc,DWORD keys) override {
        if(esc) return DRAGDROP_S_CANCEL;
        if(!(keys&MK_LBUTTON)) return DRAGDROP_S_DROP;
        return S_OK; }
    HRESULT STDMETHODCALLTYPE GiveFeedback(DWORD) override { return DRAGDROP_S_USEDEFAULTCURSORS; }
};
struct FileData : IDataObject {
    LONG ref=1; std::wstring file;
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid,void** ppv) override {
        if(riid==IID_IUnknown||riid==IID_IDataObject){*ppv=this;AddRef();return S_OK;}
        *ppv=nullptr; return E_NOINTERFACE; }
    ULONG STDMETHODCALLTYPE AddRef() override { return ++ref; }
    ULONG STDMETHODCALLTYPE Release() override { if(--ref==0){delete this;return 0;} return ref; }
    HRESULT STDMETHODCALLTYPE GetData(FORMATETC* fe,STGMEDIUM* m) override {
        if(fe->cfFormat!=CF_HDROP) return DV_E_FORMATETC;
        size_t bytes=sizeof(DROPFILES)+(file.size()+2)*sizeof(wchar_t);
        HGLOBAL h=GlobalAlloc(GMEM_MOVEABLE|GMEM_ZEROINIT,bytes);
        if(!h) return E_OUTOFMEMORY;
        auto* df=(DROPFILES*)GlobalLock(h);
        df->pFiles=sizeof(DROPFILES); df->fWide=TRUE;
        memcpy((char*)df+sizeof(DROPFILES),file.c_str(),(file.size()+1)*sizeof(wchar_t));
        GlobalUnlock(h);
        m->tymed=TYMED_HGLOBAL; m->hGlobal=h; m->pUnkForRelease=nullptr;
        return S_OK; }
    HRESULT STDMETHODCALLTYPE GetDataHere(FORMATETC*,STGMEDIUM*) override { return E_NOTIMPL; }
    HRESULT STDMETHODCALLTYPE QueryGetData(FORMATETC* fe) override {
        return fe->cfFormat==CF_HDROP?S_OK:DV_E_FORMATETC; }
    HRESULT STDMETHODCALLTYPE GetCanonicalFormatEtc(FORMATETC*,FORMATETC* o) override { o->ptd=nullptr; return E_NOTIMPL; }
    HRESULT STDMETHODCALLTYPE SetData(FORMATETC*,STGMEDIUM*,BOOL) override { return E_NOTIMPL; }
    HRESULT STDMETHODCALLTYPE EnumFormatEtc(DWORD dir,IEnumFORMATETC** pp) override {
        if(dir!=DATADIR_GET) return E_NOTIMPL;
        FORMATETC fe{CF_HDROP,nullptr,DVASPECT_CONTENT,-1,TYMED_HGLOBAL};
        return SHCreateStdEnumFmtEtc(1,&fe,pp); }
    HRESULT STDMETHODCALLTYPE DAdvise(FORMATETC*,DWORD,IAdviseSink*,DWORD*) override { return OLE_E_ADVISENOTSUPPORTED; }
    HRESULT STDMETHODCALLTYPE DUnadvise(DWORD) override { return OLE_E_ADVISENOTSUPPORTED; }
    HRESULT STDMETHODCALLTYPE EnumDAdvise(IEnumSTATDATA**) override { return OLE_E_ADVISENOTSUPPORTED; }
};
std::vector<std::wstring> g_dragTempFiles; bool g_dragShrunk = false; // audit14B help:暫存檔於程式關閉時移除
bool writeDragTempFile(std::wstring& file){ // audit7B Drag/雙擊共用暫存檔
    if(g_busy || g_batchRunning){ MessageBoxW(g_hwnd,L"處理中無法儲存向量圖，請等目前工作完成或先取消。",L"處理中無法儲存",MB_OK|MB_ICONINFORMATION); return false; }
    if(!g_hasResult){ MessageBoxW(g_hwnd,L"目前尚無向量結果。請先依向量化精靈完成向量化。",L"無法儲存向量圖",MB_OK); return false; }
    int fmt=g_expFormat?(int)SendMessageW(g_expFormat,CB_GETCURSEL,0,0):0; if(fmt<0||fmt>4) fmt=0;
    wchar_t tmp[MAX_PATH]={}; GetTempPathW(MAX_PATH,tmp);
    { static unsigned dragSeq = 0; wchar_t pn[80]; wsprintfW(pn,L"vectorize_result_%lu_%u",(unsigned long)GetCurrentProcessId(),++dragSeq); // audit18B 每次唯一名:雙擊開啟中檔案不被下次Drag覆寫(help暫存檔關閉時移除)
      file=std::wstring(tmp)+pn+kFormatExt[fmt]; }
    if(!writeFileUtf8(file,exportText(fmt,g_result))){
        MessageBoxW(g_hwnd,(L"無法開啟檔案寫入：\n"+file).c_str(),L"儲存檔案失敗",MB_OK|MB_ICONWARNING);
        return false;
    }
    if (std::find(g_dragTempFiles.begin(), g_dragTempFiles.end(), file) == g_dragTempFiles.end())
        g_dragTempFiles.push_back(file); // audit14B 關閉時刪除(help絕對證據)
    return true;
}
void openDragResult(){ // audit7B help:double-click icon open with default program(原誤做quickSave)
    std::wstring file;
    if(writeDragTempFile(file))
        ShellExecuteW(g_hwnd,L"open",file.c_str(),nullptr,nullptr,SW_SHOWNORMAL);
}
void dragResultOut(){
    std::wstring file;
    if(!writeDragTempFile(file)) return;
    bool mini=g_expMini&&SendMessageW(g_expMini,BM_GETCHECK,0,0)==BST_CHECKED;
    WINDOWPLACEMENT wp{}; wp.length=sizeof(wp); GetWindowPlacement(g_hwnd,&wp);
    if(mini){ // audit14B help:shrink down to just the title bar(非SW_MINIMIZE到工作列)
        RECT r; GetWindowRect(g_hwnd,&r);
        int th=GetSystemMetrics(SM_CYCAPTION)+2*GetSystemMetrics(SM_CYSIZEFRAME);
        g_dragShrunk=true;
        SetWindowPos(g_hwnd,nullptr,r.left,r.top,r.right-r.left,th,SWP_NOZORDER|SWP_NOACTIVATE);
    }
    auto* data=new FileData(); data->file=file;
    auto* src=new DropSource(); DWORD effect=0;
    DoDragDrop(data,src,DROPEFFECT_COPY,&effect);
    data->Release(); src->Release();
    if(mini){ g_dragShrunk=false; SetWindowPlacement(g_hwnd,&wp); } // audit14B 還原拖曳前位置/最大化狀態
}
// 設定存/讀（登錄 HKCU\Software\VectorizeApp\Settings）
// audit7B Saved Adv全集(adv_*鍵證據)+命名/覆寫確認/rename/delete/play/fastForward(MRU helper動作證據,play/fast語意推定)
const wchar_t* kAdvSuffixes[] = {L"colors",L"complexity",L"minpix",L"smooth",L"nodes",L"sharp",L"cluster",
    L"sens",L"aaRej",L"aaPal",L"aaCont",L"colorMode",L"autoPal",L"autoSeg",L"autoVec",
    // audit15B VectorizationSettings序列化全集(objdump存0x140057cb2起/讀0x140058554起逐鍵):
    // name/flatten_image_mode/flatten_image_color/recommended_flatten_image_mode/adv_*/use_advanced_mode/
    // image_category/image_quality/batch_num_colors/palette_mode/num_palette_colors
    L"flattenMode",L"flattenColor",L"recommendedFlatten",L"useAdv",L"category",L"quality",
    L"batchNumColors",L"paletteMode",L"numPaletteColors"};
std::vector<std::wstring> savedSettingNames();
void writeSavedNames(const std::vector<std::wstring>& names){
    HKEY key;
    if(RegCreateKeyExW(HKEY_CURRENT_USER,L"Software\\VectorizeApp\\Settings",0,nullptr,0,KEY_WRITE,nullptr,&key,nullptr)!=ERROR_SUCCESS) return;
    std::wstring joined;
    for(auto& n:names){ if(!joined.empty()) joined+=L"\n"; joined+=n; }
    RegSetValueExW(key,L"Names",0,REG_SZ,(const BYTE*)joined.c_str(),(DWORD)((joined.size()+1)*2));
    RegCloseKey(key);
    regPutDword(L"num_adv_settings",(DWORD)names.size()); // audit7B num_adv_settings鍵
}
bool settingNameExists(const std::vector<std::wstring>& names, const std::wstring& n){ // audit14B 登錄值名不分大小寫,同名異大小寫會撞值
    for (auto& o : names) if (_wcsicmp(o.c_str(), n.c_str()) == 0) return true;
    return false;
}
std::wstring defaultSettingName() { // audit13B 原版"Settings %1"命名模式+checkNewName:取未使用編號,不預設撞名覆寫
    auto names = savedSettingNames();
    for (int i = 1;; ++i) { wchar_t b[32]; wsprintfW(b, L"設定 %d", i);
        if (!settingNameExists(names, b)) return b; } // audit14B
}
bool validSettingName(const std::wstring& n){
    return !n.empty() && n.size()<=64 && n.front()!=L' ' && n.back()!=L' ' && n!=L"." && n!=L".." && n.find_first_of(L"\\/:*?\"<>|\n\r")==std::wstring::npos; // audit13B checkNewName:首尾空白/點名無效
}
void saveAdvSettings(const std::wstring& name){
    HKEY key;
    if(RegCreateKeyExW(HKEY_CURRENT_USER,L"Software\\VectorizeApp\\Settings",0,nullptr,0,KEY_WRITE,nullptr,&key,nullptr)!=ERROR_SUCCESS) return;
    auto put=[&](const wchar_t* n,long v){ RegSetValueExW(key,(name+L"_"+n).c_str(),0,REG_DWORD,(const BYTE*)&v,4); };
    auto chk=[](HWND c){ return c&&SendMessageW(c,BM_GETCHECK,0,0)==BST_CHECKED?1:0; };
    put(L"colors",(long)SendMessageW(g_advColors,TBM_GETPOS,0,0));
    put(L"complexity",(long)SendMessageW(g_advComplexity,TBM_GETPOS,0,0));
    put(L"minpix",(long)SendMessageW(g_advMinPix,TBM_GETPOS,0,0));
    put(L"smooth",(long)SendMessageW(g_advSmooth,TBM_GETPOS,0,0));
    put(L"nodes",(long)SendMessageW(g_advNodes,TBM_GETPOS,0,0));
    put(L"sharp",chk(g_advSharp)); put(L"cluster",chk(g_advCluster));
    put(L"sens",chk(g_advSens[2])?2:chk(g_advSens[0])?0:1);
    put(L"aaRej",chk(g_advAARej[2])?2:chk(g_advAARej[1])?1:0);
    put(L"aaPal",chk(g_advAAEng1)); put(L"aaCont",chk(g_advAAEng));
    put(L"colorMode",chk(g_advColorMode[1])?1:0);
    put(L"autoPal",chk(g_advAutoPal)); put(L"autoSeg",chk(g_advAutoSeg)); put(L"autoVec",chk(g_advAutoVec));
    put(L"flattenMode",g_flattenMode); // audit15B 序列化欄位(原Saved設定遺失壓平設定)
    put(L"flattenColor",(long)RGB(g_flattenColor.r,g_flattenColor.g,g_flattenColor.b));
    put(L"recommendedFlatten",std::max(0,g_recommendedFlattenMode)); // 缺鍵預設0(objdump讀取xor edx證據)
    put(L"useAdv",g_mode==MODE_ADVANCED?1:0);
    put(L"category",selectedType()); put(L"quality",selectedDetail());
    put(L"batchNumColors",g_batchCombo[4]?(long)std::max(0,(int)SendMessageW(g_batchCombo[4],CB_GETCURSEL,0,0)):0);
    put(L"paletteMode",g_colorMode);
    put(L"numPaletteColors",g_slider[0]?(long)SendMessageW(g_slider[0],TBM_GETPOS,0,0):24);
    RegCloseKey(key);
    auto names=savedSettingNames();
    if(!settingNameExists(names,name)) names.push_back(name); // audit14B
    writeSavedNames(names);
}
bool loadAdvSettings(const std::wstring& name, bool run=true){
    HKEY key;
    if(RegOpenKeyExW(HKEY_CURRENT_USER,L"Software\\VectorizeApp\\Settings",0,KEY_READ,&key)!=ERROR_SUCCESS) return false;
    auto get=[&](const wchar_t* n,long def){ DWORD v=0,sz=4;
        return RegQueryValueExW(key,(name+L"_"+n).c_str(),nullptr,nullptr,(BYTE*)&v,&sz)==ERROR_SUCCESS?(long)v:def; };
    SendMessageW(g_advColors,TBM_SETPOS,TRUE,std::max(2L,std::min(24L,get(L"colors",4))));
    SendMessageW(g_advComplexity,TBM_SETPOS,TRUE,std::max(1L,std::min(12L,get(L"complexity",6))));
    SendMessageW(g_advMinPix,TBM_SETPOS,TRUE,std::max(0L,std::min(100L,get(L"minpix",0))));
    SendMessageW(g_advSmooth,TBM_SETPOS,TRUE,std::max(1L,std::min(12L,get(L"smooth",6))));
    SendMessageW(g_advNodes,TBM_SETPOS,TRUE,std::max(1L,std::min(12L,get(L"nodes",6))));
    SendMessageW(g_advSharp,BM_SETCHECK,get(L"sharp",1)?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(g_advCluster,BM_SETCHECK,get(L"cluster",1)?BST_CHECKED:BST_UNCHECKED,0);
    long sens=std::max(0L,std::min(2L,get(L"sens",1)));
    for(int i=0;i<3;++i) SendMessageW(g_advSens[i],BM_SETCHECK,i==sens?BST_CHECKED:BST_UNCHECKED,0);
    long rej=std::max(0L,std::min(2L,get(L"aaRej",1)));
    for(int i=0;i<3;++i) SendMessageW(g_advAARej[i],BM_SETCHECK,i==rej?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(g_advAAEng1,BM_SETCHECK,get(L"aaPal",1)?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(g_advAAEng,BM_SETCHECK,get(L"aaCont",1)?BST_CHECKED:BST_UNCHECKED,0);
    long cm=get(L"colorMode",0)?1:0;
    for(int i=0;i<2;++i) SendMessageW(g_advColorMode[i],BM_SETCHECK,i==cm?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(g_advAutoPal,BM_SETCHECK,get(L"autoPal",1)?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(g_advAutoSeg,BM_SETCHECK,get(L"autoSeg",1)?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(g_advAutoVec,BM_SETCHECK,get(L"autoVec",1)?BST_CHECKED:BST_UNCHECKED,0);
    { // audit15B 序列化欄位套用(舊設定缺鍵用原版讀取預設:flatten/recommended/category/quality/palette預設0系,僅在鍵存在時套用避免覆寫現況)
      auto has=[&](const wchar_t* n){ DWORD sz=4; return RegQueryValueExW(key,(name+L"_"+n).c_str(),nullptr,nullptr,nullptr,&sz)==ERROR_SUCCESS; };
      if(has(L"flattenMode")){ g_flattenMode=(int)std::max(0L,std::min(2L,get(L"flattenMode",0)));
          for(int i=0;i<3;++i) if(g_transBtn[i]) SendMessageW(g_transBtn[i],BM_SETCHECK,i==g_flattenMode?BST_CHECKED:BST_UNCHECKED,0); }
      if(has(L"flattenColor")){ DWORD fc=(DWORD)get(L"flattenColor",RGB(255,255,255));
          g_flattenColor={(uint8_t)GetRValue(fc),(uint8_t)GetGValue(fc),(uint8_t)GetBValue(fc),255};
          updateFlatHexLabel(); } // gui-fix
      if(has(L"recommendedFlatten")) g_recommendedFlattenMode=(int)std::max(0L,std::min(2L,get(L"recommendedFlatten",0)));
      if(has(L"category")){ int t=(int)std::max(0L,std::min(2L,get(L"category",0))); g_currentType=t;
          for(int i=0;i<3;++i) if(g_typeRadio[i]) SendMessageW(g_typeRadio[i],BM_SETCHECK,i==t?BST_CHECKED:BST_UNCHECKED,0); }
      if(has(L"quality")){ int d=(int)std::max(0L,std::min(2L,get(L"quality",0)));
          for(int i=0;i<3;++i) if(g_detailRadio[i]) SendMessageW(g_detailRadio[i],BM_SETCHECK,i==d?BST_CHECKED:BST_UNCHECKED,0); }
      if(has(L"paletteMode")){ g_colorMode=(int)std::max(0L,std::min(2L,get(L"paletteMode",0)));
          for(int i=0;i<3;++i) if(g_colorModeBtn[i]) SendMessageW(g_colorModeBtn[i],BM_SETCHECK,i==g_colorMode?BST_CHECKED:BST_UNCHECKED,0); }
      if(has(L"numPaletteColors")&&g_slider[0]) SendMessageW(g_slider[0],TBM_SETPOS,TRUE,std::max(2L,std::min(24L,get(L"numPaletteColors",24))));
      if(has(L"batchNumColors")&&g_batchCombo[4]) SendMessageW(g_batchCombo[4],CB_SETCURSEL,std::max(0L,std::min(2L,get(L"batchNumColors",0))),0);
    }
    RegCloseKey(key);
    updatePaletteButtons();
    g_advDirty = false; captureAdvSnap(); // audit9B play/fastForward基準
    if(run) runVectorize();
    return true;
}
std::vector<std::wstring> savedSettingNames(){
    std::vector<std::wstring> v; HKEY key;
    if(RegOpenKeyExW(HKEY_CURRENT_USER,L"Software\\VectorizeApp\\Settings",0,KEY_READ,&key)!=ERROR_SUCCESS) return v;
    DWORD sz=0,type=0; std::vector<wchar_t> buf;
    if(RegQueryValueExW(key,L"Names",nullptr,&type,nullptr,&sz)==ERROR_SUCCESS && type==REG_SZ && sz>=2){
        buf.assign(sz/2+1,0); DWORD sz2=sz;
        if(RegQueryValueExW(key,L"Names",nullptr,nullptr,(BYTE*)buf.data(),&sz2)!=ERROR_SUCCESS) buf.clear();
    }
    if(!buf.empty()){
        std::wstring all=buf.data(); size_t pos=0;
        while(pos<all.size()){ size_t nl=all.find(L'\n',pos);
            std::wstring e=all.substr(pos,nl==std::wstring::npos?nl:nl-pos);
            if(!e.empty()) v.push_back(e);
            if(nl==std::wstring::npos) break; pos=nl+1; } }
    RegCloseKey(key); return v;
}
void deleteAdvSettingValues(const std::wstring& name){
    HKEY key;
    if(RegOpenKeyExW(HKEY_CURRENT_USER,L"Software\\VectorizeApp\\Settings",0,KEY_WRITE,&key)!=ERROR_SUCCESS) return;
    for(auto suf:kAdvSuffixes) RegDeleteValueW(key,(name+L"_"+suf).c_str());
    RegCloseKey(key);
}
bool deleteAdvSettings(const std::wstring& name){
    if(MessageBoxW(g_hwnd,(L"確定要刪除已儲存設定「"+name+L"」嗎？").c_str(),
        L"刪除設定",MB_YESNO|MB_ICONQUESTION)!=IDYES) return false;
    deleteAdvSettingValues(name);
    auto names=savedSettingNames();
    names.erase(std::remove(names.begin(),names.end(),name),names.end());
    writeSavedNames(names);
    if (g_batchAdvName == name) g_batchAdvName.clear(); // audit12B 刪除後批次不得再引用已刪設定
    return true;
}
bool renameAdvSettings(const std::wstring& oldName,const std::wstring& newName){
    if(oldName==newName) return true;
    if(_wcsicmp(oldName.c_str(),newName.c_str())==0){ // audit14B 僅改大小寫:值名相同,不得走覆寫刪除路徑(會刪掉自己的值)
        auto names=savedSettingNames();
        for(auto& n:names) if(n==oldName) n=newName;
        writeSavedNames(names);
        if(g_batchAdvName==oldName) g_batchAdvName=newName;
        return true;
    }
    auto names=savedSettingNames();
    if(settingNameExists(names,newName)){ // audit14B
        if(MessageBoxW(g_hwnd,(L"設定「"+newName+L"」已存在，要覆寫嗎？").c_str(),
            L"覆寫設定",MB_YESNO|MB_ICONQUESTION)!=IDYES) return false; // Overwrite Settings證據
        deleteAdvSettingValues(newName);
        names.erase(std::remove(names.begin(),names.end(),newName),names.end());
    }
    HKEY key;
    if(RegOpenKeyExW(HKEY_CURRENT_USER,L"Software\\VectorizeApp\\Settings",0,KEY_READ|KEY_WRITE,&key)!=ERROR_SUCCESS) return false;
    for(auto suf:kAdvSuffixes){
        DWORD v=0,sz=4;
        if(RegQueryValueExW(key,(oldName+L"_"+suf).c_str(),nullptr,nullptr,(BYTE*)&v,&sz)==ERROR_SUCCESS)
            RegSetValueExW(key,(newName+L"_"+suf).c_str(),0,REG_DWORD,(const BYTE*)&v,4);
        RegDeleteValueW(key,(oldName+L"_"+suf).c_str());
    }
    RegCloseKey(key);
    for(auto& n:names) if(n==oldName) n=newName;
    writeSavedNames(names);
    if (g_batchAdvName == oldName) g_batchAdvName = newName; // audit12B 改名同步批次引用
    return true;
}
// audit7B 設定命名對話框(Change Settings Label證據;自製modal小窗)
HWND g_promptEdit=nullptr; bool g_promptDone=false,g_promptOk=false;
LRESULT CALLBACK promptEditProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp,UINT_PTR,DWORD_PTR){
    if(msg==WM_KEYDOWN&&wp==VK_RETURN){ g_promptOk=true; g_promptDone=true; return 0; }
    if(msg==WM_KEYDOWN&&wp==VK_ESCAPE){ g_promptOk=false; g_promptDone=true; return 0; }
    return DefSubclassProc(hwnd,msg,wp,lp);
}
LRESULT CALLBACK promptProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp){
    if(msg==WM_COMMAND){ g_promptOk=LOWORD(wp)==1; g_promptDone=true; return 0; }
    if(msg==WM_CLOSE){ g_promptOk=false; g_promptDone=true; return 0; }
    if(msg==WM_ERASEBKGND){ // audit8 QDialog 漸層 246->215
        RECT rc; GetClientRect(hwnd,&rc);
        Graphics g((HDC)wp);
        LinearGradientBrush bg(RectF(0,0,(float)rc.right,(float)rc.bottom),
            Color(255,246,246,246),Color(255,215,215,215),LinearGradientModeVertical);
        g.FillRectangle(&bg,RectF(0,0,(float)rc.right,(float)rc.bottom));
        return 1;
    }
    if(msg==WM_DRAWITEM){ auto* di=(DRAWITEMSTRUCT*)lp; drawSmallButton(di->hDC,di->hwndItem,di->rcItem,di->itemState); return TRUE; } // audit8
    if(msg==WM_CTLCOLORSTATIC){ SetBkMode((HDC)wp,TRANSPARENT);
        return (LRESULT)GetStockObject(NULL_BRUSH); }
    return DefWindowProcW(hwnd,msg,wp,lp);
}
bool promptText(const wchar_t* title,const wchar_t* label,const std::wstring& initial,std::wstring& out){
    static bool registered=false;
    if(!registered){
        WNDCLASSEXW wc{}; wc.cbSize=sizeof(wc); wc.lpfnWndProc=promptProc;
        wc.hInstance=GetModuleHandleW(nullptr); wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);
        wc.hbrBackground=(HBRUSH)(COLOR_BTNFACE+1); wc.lpszClassName=L"VectorizePrompt";
        RegisterClassExW(&wc); registered=true;
    }
    FocusGuard fg; // audit18B 關閉後焦點回原控件
    RECT rc; GetWindowRect(g_hwnd,&rc);
    RECT wa{}; SystemParametersInfoW(SPI_GETWORKAREA,0,&wa,0); // audit17B 主窗近螢幕邊緣時對話框不得超出工作區(Qt置中於父窗)
    int px=std::max((int)wa.left,std::min((int)rc.left+180,(int)wa.right-380));
    int py=std::max((int)wa.top,std::min((int)rc.top+180,(int)wa.bottom-170));
    HWND dlg=CreateWindowExW(WS_EX_DLGMODALFRAME,L"VectorizePrompt",title,
        WS_POPUP|WS_CAPTION|WS_SYSMENU,px,py,380,170,g_hwnd,nullptr,GetModuleHandleW(nullptr),nullptr);
    if(!dlg) return false;
    auto mk=[&](const wchar_t* cls,const wchar_t* t,DWORD st,int x,int y,int w,int h,int id){
        HWND c=CreateWindowExW(0,cls,t,WS_CHILD|WS_VISIBLE|(wcscmp(cls,L"STATIC")?WS_TABSTOP:0)|st,x,y,w,h,dlg,(HMENU)(INT_PTR)id,nullptr,nullptr); // audit18A QLabel NoFocus:STATIC不得進Tab序(同makeControl)
        SendMessageW(c,WM_SETFONT,(WPARAM)g_font,TRUE); return c; };
    mk(L"STATIC",label,0,16,14,340,24,0);
    g_promptEdit=mk(L"EDIT",initial.c_str(),WS_BORDER|ES_AUTOHSCROLL,16,44,340,26,3); // audit15A QLineEdit高26方向
    SetWindowSubclass(g_promptEdit,promptEditProc,1,0);
    // audit17A QPushButton min-width80為content總寬88(+padding6+border2,Qt box model)
    HWND okBtn=mk(L"BUTTON",L"確定",BS_OWNERDRAW,172,92,88,32,1);
    HWND cancelBtn=mk(L"BUTTON",L"取消",BS_OWNERDRAW,268,92,88,32,2);
    SetWindowSubclass(okBtn,hoverProc,90,0); SetWindowSubclass(cancelBtn,hoverProc,90,0);
    g_promptDone=false; g_promptOk=false;
    EnableWindow(g_hwnd,FALSE); ShowWindow(dlg,SW_SHOW); SetForegroundWindow(dlg);
    SetFocus(g_promptEdit); SendMessageW(g_promptEdit,EM_SETSEL,0,-1);
    MSG msg; int gm = 1;
    while(!g_promptDone&&(gm=GetMessageW(&msg,nullptr,0,0))>0){
        if(msg.message==WM_KEYDOWN&&msg.wParam==VK_TAB){ // audit9B 對話框Tab循環
            HWND nxt=GetNextDlgTabItem(dlg,GetFocus(),(GetKeyState(VK_SHIFT)&0x8000)!=0);
            if(nxt) SetFocus(nxt); continue; }
        TranslateMessage(&msg); DispatchMessageW(&msg); }
    if(g_promptOk){ int n=GetWindowTextLengthW(g_promptEdit);
        std::vector<wchar_t> b(n+1,0); GetWindowTextW(g_promptEdit,b.data(),n+1); out=b.data(); }
    EnableWindow(g_hwnd,TRUE); DestroyWindow(dlg); SetForegroundWindow(g_hwnd);
    if (gm == 0) PostQuitMessage((int)msg.wParam); // audit14B modal迴圈不得吞WM_QUIT
    return g_promptOk;
}
LRESULT CALLBACK compareProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp,UINT_PTR,DWORD_PTR){
    // audit10B pressed->showPaletteImage/released->hidePaletteImage(原版槽名+help round證據);鍵盤Space同pressed
    if(msg==WM_LBUTTONDOWN||(msg==WM_KEYDOWN&&wp==VK_SPACE&&!(lp&(1<<30)))){
        rebuildCompareBitmap(); g_compareHeld=true; InvalidateRect(g_hwnd,nullptr,FALSE); }
    if(msg==WM_LBUTTONUP||msg==WM_CAPTURECHANGED||(msg==WM_KEYUP&&wp==VK_SPACE)){
        g_compareHeld=false; InvalidateRect(g_hwnd,nullptr,FALSE); }
    return DefSubclassProc(hwnd,msg,wp,lp);
}
LRESULT CALLBACK dragProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp,UINT_PTR,DWORD_PTR){
    static POINT down{}; static bool armed=false;
    if(msg==WM_LBUTTONDOWN){ down={GET_X_LPARAM(lp),GET_Y_LPARAM(lp)}; armed=true; SetCapture(hwnd); return 0; }
    if(msg==WM_MOUSEMOVE && armed && (wp&MK_LBUTTON)){
        if(abs(GET_X_LPARAM(lp)-down.x)>GetSystemMetrics(SM_CXDRAG) ||
           abs(GET_Y_LPARAM(lp)-down.y)>GetSystemMetrics(SM_CYDRAG)){
            armed=false; ReleaseCapture(); dragResultOut();
        }
        return 0;
    }
    if(msg==WM_LBUTTONUP||msg==WM_CAPTURECHANGED){ armed=false; ReleaseCapture(); return 0; }
    if(msg==WM_LBUTTONDBLCLK){ armed=false; ReleaseCapture(); openDragResult(); return 0; } // audit7B 雙擊以預設程式開啟
    return DefSubclassProc(hwnd,msg,wp,lp);
}
LRESULT CALLBACK layerProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp,UINT_PTR,DWORD_PTR data){
    int which=(int)data; // 0 Bitmap 1 Vector 2 Segments
    if(msg==WM_LBUTTONDOWN){
        g_savedView=g_view; g_savedShowSeg=g_showSeg?1:0;
        if(which==2){ g_showSeg=true; updateLabelBitmap(); }
        else { g_view=which; g_showSeg=false; }
        InvalidateRect(g_hwnd,nullptr,FALSE);
    }
    if(msg==WM_LBUTTONUP||msg==WM_CAPTURECHANGED){
        g_view=g_savedView; g_showSeg=g_savedShowSeg!=0;
        // audit15B 僅放開在鈕內才會有BN_CLICKED需抑制;鈕外放開/capture遺失無click,
        // 原無條件抑制殘留會吞下一次鍵盤Space啟動
        if(msg==WM_LBUTTONUP){ RECT rc; GetClientRect(hwnd,&rc);
            POINT pt{GET_X_LPARAM(lp),GET_Y_LPARAM(lp)};
            g_suppressLayerCmd = PtInRect(&rc,pt)!=FALSE; }
        InvalidateRect(g_hwnd,nullptr,FALSE);
    }
    return DefSubclassProc(hwnd,msg,wp,lp);
}
struct AdvSnap { int colors, complexity, minpix, smooth, nodes, sens, rej, cm;
                 bool sharp, cluster, aaPal, aaCont, autoPal, autoSeg, autoVec; };
AdvSnap g_advSnap{}; bool g_advSnapValid = false;
void captureAdvSnap() { // audit9B Revert基準=最後已套用進階設定
    if (!g_advColors) return;
    auto chk = [](HWND c){ return c && SendMessageW(c, BM_GETCHECK, 0, 0) == BST_CHECKED; };
    auto pos = [](HWND c){ return c ? (int)SendMessageW(c, TBM_GETPOS, 0, 0) : 0; };
    g_advSnap = {pos(g_advColors), pos(g_advComplexity), pos(g_advMinPix), pos(g_advSmooth),
                 pos(g_advNodes), chk(g_advSens[2]) ? 2 : chk(g_advSens[0]) ? 0 : 1,
                 chk(g_advAARej[2]) ? 2 : chk(g_advAARej[1]) ? 1 : 0, chk(g_advColorMode[1]) ? 1 : 0,
                 chk(g_advSharp), chk(g_advCluster), chk(g_advAAEng1), chk(g_advAAEng),
                 chk(g_advAutoPal), chk(g_advAutoSeg), chk(g_advAutoVec)};
    g_advSnapValid = true;
}
void restoreAdvSnap() {
    if (!g_advSnapValid) return;
    auto setChk = [](HWND c, bool v){ if (c) SendMessageW(c, BM_SETCHECK, v ? BST_CHECKED : BST_UNCHECKED, 0); };
    auto setPos = [](HWND c, int v){ if (c) SendMessageW(c, TBM_SETPOS, TRUE, v); };
    setPos(g_advColors, g_advSnap.colors); setPos(g_advComplexity, g_advSnap.complexity);
    setPos(g_advMinPix, g_advSnap.minpix); setPos(g_advSmooth, g_advSnap.smooth);
    setPos(g_advNodes, g_advSnap.nodes);
    for (int i = 0; i < 3; ++i) { setChk(g_advSens[i], i == g_advSnap.sens); setChk(g_advAARej[i], i == g_advSnap.rej); }
    for (int i = 0; i < 2; ++i) setChk(g_advColorMode[i], i == g_advSnap.cm);
    setChk(g_advSharp, g_advSnap.sharp); setChk(g_advCluster, g_advSnap.cluster);
    setChk(g_advAAEng1, g_advSnap.aaPal); setChk(g_advAAEng, g_advSnap.aaCont);
    setChk(g_advAutoPal, g_advSnap.autoPal); setChk(g_advAutoSeg, g_advSnap.autoSeg);
    setChk(g_advAutoVec, g_advSnap.autoVec);
    updatePaletteButtons();
}
void advChanged(){
    if (g_advAutoPal) regPutDword(L"auto_palette",
        SendMessageW(g_advAutoPal, BM_GETCHECK, 0, 0) == BST_CHECKED ? 1 : 0);
    if (g_advAutoSeg) regPutDword(L"auto_segment",
        SendMessageW(g_advAutoSeg, BM_GETCHECK, 0, 0) == BST_CHECKED ? 1 : 0);
    if (g_advAutoVec) regPutDword(L"auto_contour",
        SendMessageW(g_advAutoVec, BM_GETCHECK, 0, 0) == BST_CHECKED ? 1 : 0);
    bool anyAuto=(g_advAutoPal&&SendMessageW(g_advAutoPal,BM_GETCHECK,0,0)==BST_CHECKED)||
                 (g_advAutoSeg&&SendMessageW(g_advAutoSeg,BM_GETCHECK,0,0)==BST_CHECKED)||
                 (g_advAutoVec&&SendMessageW(g_advAutoVec,BM_GETCHECK,0,0)==BST_CHECKED);
    if(anyAuto) { g_advDirty = false; SetTimer(g_hwnd,1,250,nullptr); }
    else if (!g_advDirty) { g_advDirty = true; refreshLayout(); } // audit9B 無auto-update=未套用,導覽換Revert/Update
}


// ===== 分割編輯（Zap/Fill/Pencil/Color/Pan/Undo/Redo）=====
void segStatus(const wchar_t* t) { if (g_segStatus) SetWindowTextW(g_segStatus, t); }
void pushUndo() {
    g_undoStack.push_back(g_editLabels);
    if (g_undoStack.size() > 50) g_undoStack.erase(g_undoStack.begin());
    g_redoStack.clear();
    updatePaletteButtons(); // audit7B Undo/Redo enable同步
}
void pushUndoSnapshot() { // audit16B 鉛筆拖曳前快照入undo(首次改色時)
    g_undoStack.push_back(g_paintBefore);
    if (g_undoStack.size() > 50) g_undoStack.erase(g_undoStack.begin());
    g_redoStack.clear(); g_paintUndoPushed = true;
    updatePaletteButtons();
}
bool previewToImage(int mx, int my, int& ix, int& iy) {
    if (!g_hasImage) return false;
    RECT rc; GetClientRect(g_hwnd, &rc);
    double pw = rc.right - kPanelW, ph = rc.bottom - 24;
    if (mx < 0 || mx >= pw || my < 0 || my >= ph) return false;
    double scale = std::min(pw / g_image.width, ph / g_image.height) * g_zoom;
    double dx = (pw - g_image.width * scale) / 2 + g_panX;
    double dy = (ph - g_image.height * scale) / 2 + g_panY;
    ix = (int)std::floor((mx - dx) / scale);
    iy = (int)std::floor((my - dy) / scale);
    return ix >= 0 && iy >= 0 && ix < g_image.width && iy < g_image.height;
}
// 連通區域 flood fill 改 label（target=-1 為清除 Zap）
bool floodRelabel(int sx, int sy, int target) {
    int W = g_image.width, H = g_image.height;
    if (g_editLabels.size() != (size_t)W * H) return false;
    int src = g_editLabels[(size_t)sy * W + sx];
    if (src == target) return false;
    pushUndo();
    std::vector<int> stack{(int)((size_t)sy * W + sx)};
    g_editLabels[stack[0]] = target;
    while (!stack.empty()) {
        int cur = stack.back(); stack.pop_back();
        int cx = cur % W, cy = cur / W;
        const int nb[4][2] = {{1,0},{-1,0},{0,1},{0,-1}};
        for (auto& d : nb) {
            int nx = cx + d[0], ny = cy + d[1];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            size_t ni = (size_t)ny * W + nx;
            if (g_editLabels[ni] == src) { g_editLabels[ni] = target; stack.push_back((int)ni); }
        }
    }
    return true;
}
bool pencilPaint(int ix, int iy) {
    int W = g_image.width, H = g_image.height;
    if (g_editLabels.size() != (size_t)W * H) return false;
    bool changed = false;
    const int R = 2;
    for (int y = iy - R; y <= iy + R; ++y)
        for (int x = ix - R; x <= ix + R; ++x) {
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            if ((x-ix)*(x-ix) + (y-iy)*(y-iy) > R*R) continue;
            size_t i = (size_t)y * W + x;
            if (g_editLabels[i] != g_paintLabel) { g_editLabels[i] = g_paintLabel; changed = true; }
        }
    return changed;
}
void afterSegEdit() {
    updatePaletteButtons(); // audit7B Undo/Redo/Revert enable同步
    updateLabelBitmap();
    InvalidateRect(g_hwnd, nullptr, FALSE);
    runLabelRebuild();
}
void segClick(int mx, int my) {
    int ix, iy;
    if (!previewToImage(mx, my, ix, iy)) return;
    size_t idx = (size_t)iy * g_image.width + ix;
    if (idx >= g_editLabels.size()) return;
    int cur = g_editLabels[idx];
    switch (g_segTool) {
        case TOOL_COLOR:
            if (cur >= 0) {
                g_paintLabel = cur;
                wchar_t buf[128];
                swprintf(buf, 128, L"已取色：調色盤 #%d（填滿/鉛筆使用）", cur);
                segStatus(buf);
                g_segTool = g_segPrevTool; // audit10B single click選色後回previously selected tool(help)
                for (int i = 3; i < 8; ++i) if (g_segToolBtn[i])
                    SendMessageW(g_segToolBtn[i], BM_SETCHECK,
                        (i == 3 && g_segTool == TOOL_PAN) || (i == 4 && g_segTool == TOOL_ZAP) ||
                        (i == 5 && g_segTool == TOOL_FILL) || (i == 6 && g_segTool == TOOL_PENCIL)
                        ? BST_CHECKED : BST_UNCHECKED, 0);
            } else segStatus(L"該處為透明/已清除，無顏色可取");
            break;
        case TOOL_ZAP:
            if (floodRelabel(ix, iy, -1)) { segStatus(L"已清除該區域"); afterSegEdit(); }
            break;
        case TOOL_FILL:
            if (floodRelabel(ix, iy, g_paintLabel)) { segStatus(L"已填滿該區域"); afterSegEdit(); }
            else segStatus(L"該區域已是目標顏色");
            break;
        case TOOL_PENCIL: // audit16B 未改色點擊不得入undo/清redo(原pushUndo無條件)
            g_paintBefore = g_editLabels; g_paintUndoPushed = false;
            g_painting = true; g_paintLastX = ix; g_paintLastY = iy; // audit17B
            if (pencilPaint(ix, iy)) { pushUndoSnapshot(); updateLabelBitmap(); InvalidateRect(g_hwnd, nullptr, FALSE); }
            break;
        case TOOL_PAN: break;
    }
}
void segUndoRedo(bool redo) {
    auto& from = redo ? g_redoStack : g_undoStack;
    auto& to = redo ? g_undoStack : g_redoStack;
    if (from.empty()) { segStatus(redo ? L"沒有可重做的編輯" : L"沒有可復原的編輯"); return; }
    to.push_back(g_editLabels);
    g_editLabels = from.back(); from.pop_back();
    segStatus(redo ? L"已重做" : L"已復原");
    afterSegEdit();
}
// ===== Bitmap PNG 匯出（GDI+，依 Bitmap Export 尺寸欄）=====
bool getPngEncoder(CLSID& clsid, const wchar_t* mime = L"image/png") { // audit11B Bitmap格式PNG/JPG/BMP/TIF(原版格式名字串)
    UINT num = 0, size = 0;
    GetImageEncodersSize(&num, &size);
    if (!size) return false;
    std::vector<uint8_t> buf(size);
    auto* info = (ImageCodecInfo*)buf.data();
    if (GetImageEncoders(num, size, info) != Ok) return false;
    for (UINT i = 0; i < num; ++i)
        if (wcscmp(info[i].MimeType, mime) == 0) { clsid = info[i].Clsid; return true; }
    return false;
}
void exportPng() {
    if (g_busy || g_batchRunning) { MessageBoxW(g_hwnd, L"處理中無法儲存，請等目前工作完成或先取消。", L"處理中無法儲存", MB_OK|MB_ICONINFORMATION); return; }
    if (!g_hasResult) { MessageBoxW(g_hwnd, L"目前尚無向量結果。請先依向量化精靈完成向量化。", L"無法儲存向量圖", MB_OK); return; }
    int W = g_expBmpW ? _wtoi(getText(g_expBmpW).c_str()) : g_result.width;
    int H = g_expBmpH ? _wtoi(getText(g_expBmpH).c_str()) : g_result.height;
    W = std::max(1, W); H = std::max(1, H);
    if (W > 8192 || H > 8192) { double k = std::min(8192.0 / W, 8192.0 / H); // audit18B 寬高耦合(updateFromWidth/Height證據):超限等比縮,原單邊夾制變形
        W = std::max(1, (int)std::lround(W * k)); H = std::max(1, (int)std::lround(H * k)); }
    FocusGuard fg; // audit18B
    std::vector<wchar_t> fileBuf(32768, 0); wchar_t* file = fileBuf.data(); // audit17B 長路徑
    wcscpy_s(file, fileBuf.size(), L"result.png");
    { std::wstring stem=g_imagePath.substr(g_imagePath.find_last_of(L"\\/")+1);
      size_t dot=stem.find_last_of(L'.'); if(dot!=std::wstring::npos) stem=stem.substr(0,dot);
      if(!stem.empty()) wcsncpy_s(file,fileBuf.size(),(stem+L".png").c_str(),fileBuf.size()-1); } // audit9B 預設同base name
    OPENFILENAMEW ofn{}; ofn.lStructSize = sizeof(ofn); ofn.hwndOwner = g_hwnd;
    ofn.lpstrFilter = L"PNG 點陣圖 (*.png)\0*.png\0JPG 點陣圖 (*.jpg)\0*.jpg\0BMP 點陣圖 (*.bmp)\0*.bmp\0TIF 點陣圖 (*.tif)\0*.tif\0"; // audit11B
    ofn.lpstrFile = file; ofn.nMaxFile = (DWORD)fileBuf.size(); ofn.lpstrDefExt = L"png";
    ofn.Flags = OFN_PATHMUSTEXIST; // audit18B 覆寫確認改手動且在來源檢查之後(原OFN先問覆寫才擋Cannot Overwrite Source)
    ofn.lpstrTitle = L"匯出點陣圖"; // audit11B
    std::wstring pngDir = g_expFolder ? getText(g_expFolder) : regGetString(L"export_directory");
    if (!pngDir.empty() && GetFileAttributesW(pngDir.c_str()) != INVALID_FILE_ATTRIBUTES)
        ofn.lpstrInitialDir = pngDir.c_str(); // audit9B
    if (!GetSaveFileNameW(&ofn)) { if (CommDlgExtendedError() == FNERR_BUFFERTOOSMALL) // audit17B
            MessageBoxW(g_hwnd, L"檔案路徑太長，無法儲存。", L"匯出點陣圖", MB_OK | MB_ICONWARNING); return; }
    if (samePathCI(file, g_imagePath)) {
        MessageBoxW(g_hwnd, L"不能覆寫來源檔案，請換一個檔名或資料夾。",
                    L"不能覆寫來源檔案", MB_OK | MB_ICONWARNING);
        return;
    }
    // audit11B 依副檔名選encoder;透明結果選不支援透明格式時擋下(原版字串:Please choose PNG...)
    std::wstring fpath = file, fext;
    { size_t d = fpath.find_last_of(L'.'); if (d != std::wstring::npos) fext = fpath.substr(d);
      for (auto& ch : fext) ch = towlower(ch); }
    const wchar_t* mime = L"image/png";
    if (fext == L".jpg" || fext == L".jpeg") mime = L"image/jpeg";
    else if (fext == L".bmp") mime = L"image/bmp";
    else if (fext == L".tif" || fext == L".tiff") mime = L"image/tiff";
    else if (fext != L".png") { MessageBoxW(g_hwnd, L"不支援的點陣圖格式，請選 PNG、JPG、BMP 或 TIF。",
        L"匯出點陣圖", MB_OK | MB_ICONWARNING); return; }
    if (wcscmp(mime, L"image/png") != 0) {
        bool hasAlpha = false, hasBg = false; // audit17B 無背景路徑=透明洞,JPG/BMP/TIF填黑亦須警告(Will Flatten證據)
        for (auto& cp : g_result.paths) { if (cp.background) hasBg = true;
            if (!cp.background && cp.color.a < 255) hasAlpha = true; }
        if (!hasBg) hasAlpha = true;
        if (hasAlpha) { MessageBoxW(g_hwnd,
            L"結果可能包含透明度，但所選格式不支援透明。\n請改選 PNG 匯出透明點陣圖。",
            L"匯出點陣圖", MB_OK | MB_ICONWARNING); return; }
    }
    if (GetFileAttributesW(file) != INVALID_FILE_ATTRIBUTES && // audit19B 格式/透明驗證通過後才問覆寫(同audit18B來源檢查先後)
        MessageBoxW(g_hwnd, (L"檔案已存在，要覆寫嗎？\n" + std::wstring(file)).c_str(),
                    L"覆寫檔案", MB_YESNO | MB_ICONQUESTION) != IDYES) return;
    Bitmap bmp(W, H, PixelFormat32bppARGB);
    Graphics g(&bmp);
    g.SetSmoothingMode(SmoothingModeAntiAlias);
    g.Clear(Color(0, 0, 0, 0));
    g.ScaleTransform((float)W / g_result.width, (float)H / g_result.height);
    for (auto& cp : g_result.paths) {
        if (cp.background) continue;
        GraphicsPath path(FillModeAlternate);
        for (auto& sp : cp.subs) {
            path.StartFigure();
            PointF cur((float)sp.start.x, (float)sp.start.y);
            for (auto& seg : sp.segs) {
                PointF end((float)seg.p.x, (float)seg.p.y);
                if (seg.line) path.AddLine(cur, end);
                else path.AddBezier(cur, PointF((float)seg.c1.x, (float)seg.c1.y),
                                    PointF((float)seg.c2.x, (float)seg.c2.y), end);
                cur = end;
            }
            path.CloseFigure();
        }
        SolidBrush brush(Color(cp.color.a, cp.color.r, cp.color.g, cp.color.b));
        g.FillPath(&brush, &path);
    }
    CLSID clsid;
    bool existedBefore = GetFileAttributesW(file) != INVALID_FILE_ATTRIBUTES; // audit17B
    if (getPngEncoder(clsid, mime) && bmp.Save(file, &clsid, nullptr) == Ok) { // audit11B
        { std::wstring fp = file; size_t sl = fp.find_last_of(L"\\/"); // audit13B Bitmap匯出成功同步共用目錄+Mrs
          if (sl != std::wstring::npos) { std::wstring dir = fp.substr(0, sl == 0 ? 1 : sl == 2 && fp[1] == L':' ? 3 : sl); // audit20B 根目錄保留C:(根目錄)
              regPutString(L"export_directory", dir); addMrsDir(dir);
              if (g_expFolder) SetWindowTextW(g_expFolder, dir.c_str());
              if (g_batchFolder) SetWindowTextW(g_batchFolder, dir.c_str()); } }
        if (g_status) SetWindowTextW(g_status, (std::wstring(L"已匯出點陣圖：") + file).c_str()); // audit11B
    } else { if (!existedBefore) DeleteFileW(file); // audit17B GDI+失敗殘留截斷檔(原僅文字寫檔有刪)
        MessageBoxW(g_hwnd, (L"無法開啟檔案寫入：\n" + std::wstring(file)).c_str(),
                       L"儲存檔案失敗", MB_OK | MB_ICONWARNING); }
}

// ===== Recent Basic Settings（證據 quickLinkClicked→vectorizeImageWithMruSettings）=====
std::wstring basicSettingLabel(const BasicSetting& b) {
    const wchar_t* tn[3] = {L"無混合邊緣圖稿", L"有混合邊緣圖稿", L"相片"};
    const wchar_t* dn[3] = {L"低細節", L"中細節", L"高細節"};
    const wchar_t* cn[3] = {L"兩種顏色", L"自訂顏色", L"無限顏色"};
    wchar_t buf[160];
    wsprintfW(buf, L"%s・%s・%s", tn[std::max(0,std::min(2,b.type))],
              dn[std::max(0,std::min(2,b.detail))], cn[std::max(0,std::min(2,b.colorMode))]);
    return buf;
}
void saveRecentBasic() {
    std::wstring joined;
    for (auto& b : g_recentBasic) {
        wchar_t line[96];
        wsprintfW(line, L"%d,%d,%d,%d,%d,%d", b.type, b.detail, b.colorMode,
                  b.flattenMode, b.colors, b.autoColors ? 1 : 0);
        if (!joined.empty()) joined += L"\n";
        joined += line;
    }
    regPutString(L"RecentBasicSettings", joined);
    regPutDword(L"num_mcu_settings", (DWORD)g_recentBasic.size()); // audit7B num_mcu_settings鍵
}
void loadRecentBasic() {
    g_recentBasic.clear();
    std::wstring all = regGetString(L"RecentBasicSettings");
    size_t pos = 0;
    while (pos < all.size() && g_recentBasic.size() < 10) {
        size_t nl = all.find(L'\n', pos);
        std::wstring e = all.substr(pos, nl == std::wstring::npos ? nl : nl - pos);
        BasicSetting b{}; int ac = 1;
        if (swscanf(e.c_str(), L"%d,%d,%d,%d,%d,%d", &b.type, &b.detail, &b.colorMode,
                    &b.flattenMode, &b.colors, &ac) == 6) {
            b.autoColors = ac != 0;
            b.type = std::max(0, std::min(2, b.type));
            b.detail = std::max(0, std::min(2, b.detail));
            b.colorMode = std::max(0, std::min(2, b.colorMode));
            b.flattenMode = std::max(0, std::min(2, b.flattenMode));
            b.colors = std::max(2, std::min(64, b.colors));
            g_recentBasic.push_back(b);
        }
        if (nl == std::wstring::npos) break;
        pos = nl + 1;
    }
}
void goAfterWork(int page, int extra, int step) { // audit7
    if (g_busy) { g_afterWorkPage = page; g_afterWorkExtra = extra; g_afterWorkStep = step; }
    else { g_page = page; g_extra = extra; g_step = step; }
}
void recordRecentBasic() {
    if (g_mode != MODE_BASIC || !g_hasImage) return;
    BasicSetting b;
    b.type = g_currentType;
    b.detail = selectedDetail();
    b.colorMode = g_colorMode;
    b.flattenMode = g_flattenMode;
    b.colors = (int)SendMessageW(g_slider[0], TBM_GETPOS, 0, 0);
    b.autoColors = SendMessageW(g_autoColors, BM_GETCHECK, 0, 0) == BST_CHECKED;
    g_recentBasic.erase(std::remove_if(g_recentBasic.begin(), g_recentBasic.end(),
        [&](const BasicSetting& o) {
            return o.type == b.type && o.detail == b.detail && o.colorMode == b.colorMode &&
                   o.flattenMode == b.flattenMode && o.colors == b.colors &&
                   o.autoColors == b.autoColors;
        }), g_recentBasic.end());
    g_recentBasic.insert(g_recentBasic.begin(), b);
    if (g_recentBasic.size() > 10) g_recentBasic.resize(10);
    saveRecentBasic();
}
void applyRecentBasic(const BasicSetting& b) {
    g_mode = MODE_BASIC;
    for (int i = 0; i < 3; ++i)
        SendMessageW(g_typeRadio[i], BM_SETCHECK, i == b.type ? BST_CHECKED : BST_UNCHECKED, 0);
    for (int i = 0; i < 3; ++i)
        SendMessageW(g_detailRadio[i], BM_SETCHECK, i == b.detail ? BST_CHECKED : BST_UNCHECKED, 0);
    g_colorMode = std::max(0, std::min(2, b.colorMode));
    for (int i = 0; i < 3; ++i)
        SendMessageW(g_colorModeBtn[i], BM_SETCHECK, i == g_colorMode ? BST_CHECKED : BST_UNCHECKED, 0);
    g_flattenMode = std::max(0, std::min(2, b.flattenMode));
    for (int i = 0; i < 3; ++i)
        SendMessageW(g_transBtn[i], BM_SETCHECK, i == g_flattenMode ? BST_CHECKED : BST_UNCHECKED, 0);
    g_step = 4; // audit7: Skip 時 Export Back 仍回 Review
    g_palCustomized = false; // audit9B RecentBasic固定調色盤只用顏色數不用顏色本身(help證據)
    applyPreset(false);
    SendMessageW(g_slider[0], TBM_SETPOS, TRUE, std::max(2, std::min(64, b.colors)));
    SendMessageW(g_autoColors, BM_SETCHECK, b.autoColors ? BST_CHECKED : BST_UNCHECKED, 0);
    updateValueLabels();
    recordRecentBasic();
    g_reviewFromTrouble = false; g_forceScrollReset = true; // audit8B
    runVectorize();
    if (g_skipReview) { g_exportFromAdv=false; g_exportReturnExtra=-1; goAfterWork(3,5,4); } // audit9B 取消回精靈模式頁
    else goAfterWork(2,-1,4);
    refreshLayout();
}

// Help 逐頁 + Back/Next/Contents 歷史（證據 backwardAvailable/forwardAvailable/goHome）
int currentHelpKey() { // audit8B 拆頁Help對應
    if (g_page == 0) return 0;
    if (g_page == 1) return 1;
    if (g_page == 3 && g_extra == 2) return 40 + g_batchPage;
    if (g_page == 3) return 10 + g_extra;
    if (g_mode == MODE_ADVANCED) return 30 + g_advPage;
    if (g_mode == MODE_AUTO) return 24;
    return 20 + g_step;
}
const wchar_t* helpTextFor(int key) {
    switch (key) {
        case 0: return L"說明：載入圖片\n\n從資料夾匯入、貼上剪貼簿圖片，或進入批次處理。\n最近使用的圖片與資料夾在下方清單。\n快速鍵 Ctrl-O 開啟圖片。";
        case 1: return L"說明：精靈模式\n\n全自動一鍵完成；基本以選擇題逐步設定；\n進階可精細調整每個參數。";
        case 10: return L"說明：透明度\n\n選擇透明邊緣保持透明，或壓平為白色/自訂顏色。\n滑鼠移到選項上可預覽結果。";
        case 11: return L"說明：調色盤選擇\n\n單擊色票選取，再點一次取消；選取後在圖片上\n移動即可取色，Ctrl 點擊混合。雙擊建議調色盤選擇。";
        case 12: return L"說明：批次處理\n\n加入多張圖片，以相同設定批次向量化，\n並輸出到指定資料夾與格式。";
        case 13: return L"說明：編輯分割\n\n清除、填滿、鉛筆與取色工具可修正分割；\n快速鍵 Z/Y/T/A/D/F/X/C。";
        case 14: return L"說明：移除背景\n\n擦除要標為背景的形狀，匯出時不會出現；\n快速鍵 Z/Y/T/A/D。";
        case 15: return L"說明：匯出結果\n\n另存新檔（Ctrl-S）、快速存檔、拖出結果，\n或匯出點陣圖。格式可選 SVG/EPS/PDF/AI/DXF。";
        case 17: return L"說明：顏色模式\n\n兩種顏色、自訂顏色或無限顏色。";
        case 18: return L"說明：疑難排解\n\n結果不理想時，可調整細節、自訂顏色、\n編輯分割、移除背景，或手動挑選進階設定。"; // audit7B
        case 21: return L"說明：圖片類型\n\n相片、有混合邊緣的圖稿、無混合邊緣的圖稿。\n建議選項已依圖片特徵標示。";
        case 23: return L"說明：細節程度\n\n細節越高保留越多小形狀，節點也越多；\n中通常是最佳選擇。";
        case 24: return L"說明：檢視結果\n\n確認向量結果；可調整細節與顏色、移除背景、\n編輯結果，或勾選下次跳過此頁。";
        case 30: return L"說明：進階調色盤\n\n建議/自訂調色盤、顏色模式與調色盤產生設定。"; // audit8B
        case 31: return L"說明：影像分割\n\n複雜度、最小像素、雜邊拒絕、顏色分群與分割/背景編輯。";
        case 32: return L"說明：路徑平滑\n\n平滑度、尖角偵測、抗鋸齒引擎、節點數與改善結果。";
        case 40: return L"說明：批次處理\n\n加入檔案或資料夾，確認待處理清單後按下一步。";
        case 41: return L"說明：批次設定\n\n向量化設定、匯出資料夾與檔案格式。";
        case 42: return L"說明：批次摘要\n\n檢視批次紀錄與完成/失敗摘要，可開啟匯出資料夾。";
        default: return L"說明目錄\n\n1. 載入圖片\n2. 精靈模式\n3. 圖片類型與品質\n4. 調色盤與顏色模式\n5. 檢視結果與改善\n6. 匯出\n\n左側預覽可用方向鍵、縮放滑桿與圖層開關操作。\n圖層快速鍵 B（Bitmap）/ V（Vector）。";
    }
}
void updateHelp() {
    if (g_helpText) {
        int key = (g_helpPos >= 0 && g_helpPos < (int)g_helpStack.size())
                      ? g_helpStack[g_helpPos] : -1;
        SetWindowTextW(g_helpText, helpTextFor(key));
    }
    if (g_helpCtrls.size() >= 4) {
        EnableWindow(g_helpCtrls[0], g_helpPos > 0);
        EnableWindow(g_helpCtrls[1], g_helpPos + 1 < (int)g_helpStack.size());
        EnableWindow(g_helpCtrls[2], TRUE);
        EnableWindow(g_helpCtrls[3], TRUE);
    }
}
void openHelp() {
    int key = currentHelpKey();
    if (g_helpPos < 0 || g_helpPos >= (int)g_helpStack.size() || g_helpStack[g_helpPos] != key) { // audit8B 回退後重開顯示目前頁
        if (g_helpPos + 1 < (int)g_helpStack.size())
            g_helpStack.resize(g_helpPos + 1);
        g_helpStack.push_back(key);
        g_helpPos = (int)g_helpStack.size() - 1;
    }
    g_helpVisible = true;
    updateHelp();
    refreshLayout();
}

// Transparency 按鈕 hover 子類別（證據 hoveredWithButtonId）
LRESULT CALLBACK transHoverProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR, DWORD_PTR data) {
    int mode = (int)data;
    if (msg == WM_MOUSEMOVE) {
        TRACKMOUSEEVENT tme{sizeof(tme), TME_LEAVE, hwnd, 0};
        TrackMouseEvent(&tme);
        if (g_transHover != mode) {
            g_transHover = mode;
            g_transHoverColor = mode == 1 ? vec::Color{255,255,255,255} : g_flattenColor;
            rebuildHoverBitmap();
            InvalidateRect(g_hwnd, nullptr, FALSE);
        }
    } else if (msg == WM_MOUSELEAVE) {
        if (g_transHover == mode) {
            g_transHover = -1;
            rebuildHoverBitmap();
            InvalidateRect(g_hwnd, nullptr, FALSE);
        }
    }
    return DefSubclassProc(hwnd, msg, wp, lp);
}

// Tooltip（原版字串證據：Compare/Revert/Update 明確 tooltip；工具名含快捷鍵 Undo (Z) 等）
void setupTooltips() {
    HWND tip = CreateWindowExW(WS_EX_TOPMOST, TOOLTIPS_CLASSW, nullptr,
        WS_POPUP | TTS_ALWAYSTIP | TTS_NOPREFIX, 0, 0, 0, 0, g_hwnd, nullptr,
        GetModuleHandleW(nullptr), nullptr);
    if (!tip) return;
    SendMessageW(tip, TTM_SETMAXTIPWIDTH, 0, 320);
    auto add = [&](HWND c, const wchar_t* t) {
        if (!c) return;
        TOOLINFOW ti{}; ti.cbSize = sizeof(ti);
        ti.uFlags = TTF_IDISHWND | TTF_SUBCLASS;
        ti.hwnd = g_hwnd; ti.uId = (UINT_PTR)c; ti.lpszText = (LPWSTR)t;
        SendMessageW(tip, TTM_ADDTOOLW, 0, (LPARAM)&ti);
    };
    add(g_advCompare, L"把所選調色盤與原圖比對（按住）");
    add(g_advRevert, L"還原調色盤的所有手動編輯");
    add(g_updateBtn, L"檢查軟體更新");
    add(g_helpBtn, L"說明（F1）");
    add(g_moreBtn, L"更多選項");
    add(g_zoomSlider, L"縮放");
    add(g_fitBtn, L"縮放至符合視窗");
    const wchar_t* navTip[6] = {L"向上平移", L"縮放至符合視窗", L"向左平移",
                                L"回到中心", L"向右平移", L"向下平移"};
    for (int i = 0; i < 6; ++i) add(g_navBtn[i], navTip[i]);
    add(g_layerBmp, L"點陣圖圖層（B）");
    add(g_segBtn, L"分割圖層");
    add(g_layerFill, L"向量圖層（V）");
    add(g_pathsBtn, L"路徑");
    const wchar_t* segTip[8] = {L"復原（Z）", L"重做（Y）", L"還原（T）", L"平移（A）",
                                L"清除（D）", L"填滿（F）", L"鉛筆（X）", L"取色（C）"};
    for (int i = 0; i < 8; ++i) add(g_segToolBtn[i], segTip[i]);
    const wchar_t* bgTip[5] = {L"復原（Z）", L"重做（Y）", L"還原（T）", L"平移（A）", L"擦除（D）"};
    for (int i = 0; i < 5; ++i) add(g_bgToolBtn[i], bgTip[i]);
    add(g_palAdd, L"新增顏色");
    add(g_palDel, L"刪除所選顏色");
    add(g_palPick, L"選擇顏色");
    add(g_expQuick, L"快速存檔");
    add(g_expDrag, L"拖到其他應用程式，或雙擊開啟");
    // audit14A Trouble說明為tooltip(標題/按鈕),中文自寫
    { const wchar_t* tt[4] = {L"目前以相片方式處理，改以圖稿方式處理",
        L"換個品質設定，讓結果更平滑或更細緻", L"挑選或編輯自訂調色盤，或用無限顏色",
        L"進階疑難排解選項"};
      for (int i = 0; i < 4; ++i) add(g_troubleTitle[i], tt[i]); }
    { const wchar_t* tb[9] = {L"改以圖稿方式處理", L"盡量保留細節",
        L"保留部分細節並做些平滑", L"強力平滑，細節較少但對模糊圖較穩健",
        L"用程式判斷需要的顏色數", L"編輯自訂調色盤的顏色",
        L"標記向量圖中應為背景的部分", L"快速修補小瑕疵",
        L"回到精靈起點手動挑選新設定"};
      for (int i = 0; i < 9; ++i) add(g_troubleBtns[i], tb[i]); }
}

// audit7B 持久化鍵全集(原版設定鍵字串證據):adv_*/batch/flatten/palette/export options/minimize/scale/language
void savePersistentState() {
    auto chk=[](HWND c){ return c&&SendMessageW(c,BM_GETCHECK,0,0)==BST_CHECKED?1:0; };
    auto pos=[](HWND c){ return c?(DWORD)SendMessageW(c,TBM_GETPOS,0,0):0; };
    auto sel=[](HWND c){ int v=c?(int)SendMessageW(c,CB_GETCURSEL,0,0):0; return (DWORD)std::max(0,v); };
    regPutDword(L"wizard_mode",(DWORD)g_mode);
    regPutDword(L"use_advanced_mode",g_mode==MODE_ADVANCED?1:0);
    regPutDword(L"image_category",(DWORD)selectedType());
    regPutDword(L"image_quality",(DWORD)selectedDetail());
    regPutDword(L"palette_mode",(DWORD)g_colorMode);
    regPutDword(L"num_palette_colors",pos(g_slider[0]));
    regPutDword(L"flatten_image_mode",(DWORD)g_flattenMode);
    if(g_recommendedFlattenMode>=0) regPutDword(L"recommended_flatten_image_mode",(DWORD)g_recommendedFlattenMode); // audit15B 未算不寫0冒充推薦
    regPutDword(L"flatten_image_color",RGB(g_flattenColor.r,g_flattenColor.g,g_flattenColor.b));
    regPutDword(L"adv_num_colors",pos(g_advColors));
    regPutDword(L"adv_color_sensitivity",chk(g_advSens[2])?2:chk(g_advSens[0])?0:1);
    regPutDword(L"adv_use_palette_aa",chk(g_advAAEng1));
    regPutDword(L"adv_segmentation_complexity",pos(g_advComplexity));
    regPutDword(L"adv_min_num_pixels",pos(g_advMinPix));
    regPutDword(L"adv_anti_aliasing_rejection",chk(g_advAARej[2])?2:chk(g_advAARej[1])?1:0);
    regPutDword(L"adv_cluster_colors",chk(g_advCluster));
    regPutDword(L"adv_contour_smoothness",pos(g_advSmooth));
    regPutDword(L"adv_detect_sharp_corners",chk(g_advSharp));
    regPutDword(L"adv_curve_complexity",pos(g_advNodes));
    regPutDword(L"adv_use_contour_aa",chk(g_advAAEng));
    regPutDword(L"adv_color_mode",chk(g_advColorMode[1])?1:0);
    regPutDword(L"batch_shrink_image_mode",sel(g_batchCombo[0]));
    regPutDword(L"batch_num_colors",sel(g_batchCombo[4]));
    const wchar_t* bk[7]={L"batch_resize_sel",L"batch_type_sel",L"batch_quality_sel",L"batch_colormode_sel",
                          L"batch_numcolors_sel",L"batch_transparency_sel",L"batch_format_sel"};
    for(int i=0;i<7;++i) regPutDword(bk[i],sel(g_batchCombo[i]));
    regPutDword(L"cake_stack_mode",sel(g_expShapeMode));
    regPutDword(L"shape_stroking_mode",sel(g_expStrokeMode));
    regPutDword(L"dxf_mode",sel(g_expDxfMode));
    regPutDword(L"eps_compatibility_mode",sel(g_expEpsMode));
    regPutDword(L"minimize_on_drag",chk(g_expMini));
    if(g_expBmpScale) regPutDword(L"scale",(DWORD)std::max(1,_wtoi(getText(g_expBmpScale).c_str())));
    { int fmt=(int)sel(g_expFormat); regPutDword(L"export_format",(DWORD)std::min(4,fmt));
      regPutDword(L"batch_format_sel",(DWORD)std::min(4,fmt)); } // audit9B 單一/批次格式同步
    regPutDword(L"bitmap_size_widget",g_bmpExpOpen[0]?1:0); // audit11B
    regPutDword(L"adv_bitmap_size_widget",g_bmpExpOpen[1]?1:0);
    regPutDword(L"most_recent_dirs_widget",g_mruOpen[0]?1:0); // audit12B
    regPutDword(L"most_recent_files_widget",g_mruOpen[1]?1:0);
    regPutDword(L"mru_settings_widget",g_mruOpen[2]?1:0);
    regPutDword(L"batch_most_recent_dirs_widget",g_mruOpen[3]?1:0); // audit12A
    regPutString(L"language",L"zh-TW");
    regPutString(L"version",L"1.0");
    regPutString(L"platform",L"win64");
}
void restorePersistentState() {
    auto clampD=[](DWORD v,DWORD lo,DWORD hi){ return std::max(lo,std::min(hi,v)); };
    g_mode=(int)clampD(regGetDword(L"wizard_mode",MODE_BASIC),0,2);
    int type=(int)clampD(regGetDword(L"image_category",1),0,2);
    int detail=(int)clampD(regGetDword(L"image_quality",1),0,2);
    for(int i=0;i<3;++i){
        if(g_typeRadio[i]) SendMessageW(g_typeRadio[i],BM_SETCHECK,i==type?BST_CHECKED:BST_UNCHECKED,0);
        if(g_detailRadio[i]) SendMessageW(g_detailRadio[i],BM_SETCHECK,i==detail?BST_CHECKED:BST_UNCHECKED,0);
    }
    g_currentType=type;
    g_colorMode=(int)clampD(regGetDword(L"palette_mode",2),0,2);
    for(int i=0;i<3;++i) if(g_colorModeBtn[i])
        SendMessageW(g_colorModeBtn[i],BM_SETCHECK,i==g_colorMode?BST_CHECKED:BST_UNCHECKED,0);
    if(g_slider[0]) SendMessageW(g_slider[0],TBM_SETPOS,TRUE,clampD(regGetDword(L"num_palette_colors",24),2,24));
    g_flattenMode=(int)clampD(regGetDword(L"flatten_image_mode",0),0,2);
    { DWORD rf=regGetDword(L"recommended_flatten_image_mode",(DWORD)-1); // audit15B 缺鍵=未算(-1),不套原版結構預設0為推薦標示
      g_recommendedFlattenMode = rf==(DWORD)-1 ? -1 : (int)clampD(rf,0,2); }
    DWORD fc=regGetDword(L"flatten_image_color",RGB(0,0,0)); // gui-fix:預設黑(截圖對照,推定)
    g_flattenColor={(uint8_t)GetRValue(fc),(uint8_t)GetGValue(fc),(uint8_t)GetBValue(fc),255};
    for(int i=0;i<3;++i) if(g_transBtn[i])
        SendMessageW(g_transBtn[i],BM_SETCHECK,i==g_flattenMode?BST_CHECKED:BST_UNCHECKED,0);
    updateFlatHexLabel(); // gui-fix
    auto setPos=[](HWND c,DWORD v){ if(c) SendMessageW(c,TBM_SETPOS,TRUE,v); };
    auto setChk=[](HWND c,DWORD v){ if(c) SendMessageW(c,BM_SETCHECK,v?BST_CHECKED:BST_UNCHECKED,0); };
    setPos(g_advColors,clampD(regGetDword(L"adv_num_colors",4),2,24));
    int sens=(int)clampD(regGetDword(L"adv_color_sensitivity",1),0,2);
    for(int i=0;i<3;++i) setChk(g_advSens[i],i==sens);
    setChk(g_advAAEng1,regGetDword(L"adv_use_palette_aa",1));
    setPos(g_advComplexity,clampD(regGetDword(L"adv_segmentation_complexity",6),1,12));
    setPos(g_advMinPix,clampD(regGetDword(L"adv_min_num_pixels",0),0,100));
    int rej=(int)clampD(regGetDword(L"adv_anti_aliasing_rejection",1),0,2);
    for(int i=0;i<3;++i) setChk(g_advAARej[i],i==rej);
    setChk(g_advCluster,regGetDword(L"adv_cluster_colors",1));
    setPos(g_advSmooth,clampD(regGetDword(L"adv_contour_smoothness",6),1,12));
    setChk(g_advSharp,regGetDword(L"adv_detect_sharp_corners",1));
    setPos(g_advNodes,clampD(regGetDword(L"adv_curve_complexity",6),1,12));
    setChk(g_advAAEng,regGetDword(L"adv_use_contour_aa",1));
    int acm=regGetDword(L"adv_color_mode",0)?1:0;
    for(int i=0;i<2;++i) setChk(g_advColorMode[i],i==acm);
    const wchar_t* bk[7]={L"batch_resize_sel",L"batch_type_sel",L"batch_quality_sel",L"batch_colormode_sel",
                          L"batch_numcolors_sel",L"batch_transparency_sel",L"batch_format_sel"};
    const int bmax[7]={1,3,3,2,2,2,4};
    const int bdef[7]={1,3,3,2,2,2,0};
    for(int i=0;i<7;++i) if(g_batchCombo[i])
        SendMessageW(g_batchCombo[i],CB_SETCURSEL,
            i==6 ? clampD(regGetDword(L"export_format",0),0,4) // audit9B 不被stale batch_format_sel覆寫
                 : clampD(regGetDword(bk[i],bdef[i]),0,bmax[i]),0);
    if(g_expShapeMode) SendMessageW(g_expShapeMode,CB_SETCURSEL,clampD(regGetDword(L"cake_stack_mode",2),0,2),0);
    if(g_expStrokeMode) SendMessageW(g_expStrokeMode,CB_SETCURSEL,clampD(regGetDword(L"shape_stroking_mode",1),0,1),0);
    if(g_expDxfMode) SendMessageW(g_expDxfMode,CB_SETCURSEL,clampD(regGetDword(L"dxf_mode",2),0,2),0);
    if(g_expEpsMode) SendMessageW(g_expEpsMode,CB_SETCURSEL,clampD(regGetDword(L"eps_compatibility_mode",1),0,1),0);
    setChk(g_expMini,regGetDword(L"minimize_on_drag",0));
    if(g_expBmpScale){ wchar_t b[32];
        wsprintfW(b,L"%lu",(unsigned long)clampD(regGetDword(L"scale",100),1,10000));
        g_bmpSync=true; SetWindowTextW(g_expBmpScale,b); g_bmpSync=false; }
    updateValueLabels();
}
LRESULT CALLBACK wndProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
        case WM_CREATE:
            g_hwnd = hwnd;
            loadRecent();
            loadRecentBasic();
            g_skipReview = regGetDword(L"skip_trouble_shooting",
                                       regGetDword(L"SkipReview", 0)) != 0;
            createControls();
            setupTooltips();
            for (int i = 0; i < 3; ++i)
                if (g_transBtn[i]) SetWindowSubclass(g_transBtn[i], transHoverProc, 2, (DWORD_PTR)i);
            if (g_advCompare) SetWindowSubclass(g_advCompare, compareProc, 1, 0);
            if (g_currentPalLabel) SetWindowSubclass(g_currentPalLabel, hoverProc, 93, 0); // audit9B LabelLink hover
            if (g_expDrag) SetWindowSubclass(g_expDrag, dragProc, 3, 0);
            if (g_layerBmp) SetWindowSubclass(g_layerBmp, layerProc, 4, 0);
            if (g_layerFill) SetWindowSubclass(g_layerFill, layerProc, 5, 1);
            if (g_segBtn) SetWindowSubclass(g_segBtn, layerProc, 6, 2);
            captureBasePos();
            { // export_directory / export_format 持久化（原版設定鍵證據）
                std::wstring dir = regGetString(L"export_directory");
                int fmt = (int)regGetDword(L"export_format", 0);
                if (fmt < 0 || fmt > 4) fmt = 0;
                if (!dir.empty()) {
                    if (g_expFolder) SetWindowTextW(g_expFolder, dir.c_str());
                    if (g_batchFolder) SetWindowTextW(g_batchFolder, dir.c_str());
                }
                if (g_expFormat) SendMessageW(g_expFormat, CB_SETCURSEL, fmt, 0);
                if (g_batchCombo[6]) SendMessageW(g_batchCombo[6], CB_SETCURSEL, fmt, 0);
                for (int i = 0; i < 5; ++i)
                    if (g_expFmtBtn[i]) SendMessageW(g_expFmtBtn[i], BM_SETCHECK,
                        i == fmt ? BST_CHECKED : BST_UNCHECKED, 0);
                if (g_expName) SetWindowTextW(g_expName,
                    (std::wstring(L"result") + kFormatExt[fmt]).c_str());
            }
            if (g_advAutoPal) SendMessageW(g_advAutoPal, BM_SETCHECK,
                regGetDword(L"auto_palette", 1) ? BST_CHECKED : BST_UNCHECKED, 0);
            if (g_advAutoSeg) SendMessageW(g_advAutoSeg, BM_SETCHECK,
                regGetDword(L"auto_segment", 1) ? BST_CHECKED : BST_UNCHECKED, 0);
            if (g_advAutoVec) SendMessageW(g_advAutoVec, BM_SETCHECK,
                regGetDword(L"auto_contour", 1) ? BST_CHECKED : BST_UNCHECKED, 0);
            restorePersistentState(); // audit7B 持久化鍵還原
            g_bmpExpOpen[0] = regGetDword(L"bitmap_size_widget", 1) != 0; // audit11B expanded鍵
            g_bmpExpOpen[1] = regGetDword(L"adv_bitmap_size_widget", 1) != 0;
            g_mruOpen[0] = regGetDword(L"most_recent_dirs_widget", 0) != 0; // audit12B expanded還原
            g_mruOpen[1] = regGetDword(L"most_recent_files_widget", 0) != 0;
            g_mruOpen[2] = regGetDword(L"mru_settings_widget", 0) != 0;
            g_mruOpen[3] = regGetDword(L"batch_most_recent_dirs_widget", 0) != 0; // audit12A
            captureAdvSnap(); // audit9B
            AddClipboardFormatListener(hwnd);
            updateClipboardPreview(); // audit8 dataChanged->updateClipboardPixmap
            DragAcceptFiles(hwnd, TRUE);
            refreshLayout();
            return 0;
        case WM_COMMAND: {
            int id = LOWORD(wp);
            // audit7B Working/批次期間僅保留取消/說明/圖層/導覽浮動工具,其餘全擋(泵訊息不可導覽/改設定)
            if ((g_busy || g_batchRunning) &&
                id != IDC_CANCEL_WORK && id != IDC_HELPBTN && id != 227 &&
                !(id >= IDC_HELP_BASE && id <= IDC_HELP_BASE + 3) &&
                id != IDC_LAYER_BMP && id != IDC_LAYER_FILL && id != IDC_LAYER_SEG &&
                id != IDC_PATHS && !(id >= IDC_NAV0 && id <= IDC_NAV5) && id != IDC_FIT &&
                id != IDC_OPEN && id != IDC_SAVE_SVG) return 0; // audit20B Ctrl-O/S須達Cannot Open/Save While Processing警告(原白名單吞沒使守衛不可達;函式守衛仍擋實際開啟/存檔)
            // audit7B Help開啟底層停用(HelpView取代sidebar):僅Help/導覽/圖層可操作,導覽時關Help(推定)
            if (g_helpVisible && id != IDC_HELPBTN &&
                !(id >= IDC_HELP_BASE && id <= IDC_HELP_BASE + 3) &&
                id != IDC_LAYER_BMP && id != IDC_LAYER_FILL && id != IDC_LAYER_SEG &&
                id != IDC_PATHS && !(id >= IDC_NAV0 && id <= IDC_NAV5)) {
                if (id == IDC_BACK || id == IDC_NEXT || id == IDC_START_PAGE || id == IDC_CANCEL_WORK)
                    g_helpVisible = false;
                else return 0;
            }
            if (id == 292 && HIWORD(wp) == STN_DBLCLK) { openDragResult(); return 0; } // audit7B Drag雙擊開啟
            // audit8 owner-draw toggle 無自動切換，手動反轉（原生 BS_PUSHLIKE 行為）
            if (HIWORD(wp) == BN_CLICKED && lp &&
                std::find(g_toggleBtns.begin(), g_toggleBtns.end(), (HWND)lp) != g_toggleBtns.end())
                SendMessageW((HWND)lp, BM_SETCHECK,
                    SendMessageW((HWND)lp, BM_GETCHECK, 0, 0) == BST_CHECKED ? BST_UNCHECKED : BST_CHECKED, 0);
            if (HIWORD(wp) == EN_CHANGE && !g_bmpSync && g_hasImage &&
                ((HWND)lp == g_expBmpW || (HWND)lp == g_expBmpH || (HWND)lp == g_expBmpScale)) {
                // Bitmap Export 長寬比同步（證據 updateFromWidth/updateFromHeight）
                g_bmpSync = true;
                // audit16B 大數夾制(原_wtoi溢位/寬高乘積溢位未定義,scale鍵可寫入天文數字)
                long long vv = _wtoi64(getText((HWND)lp).c_str());
                int v = (int)std::max(0LL, std::min((HWND)lp == g_expBmpScale ? 10000LL : 100000LL, vv));
                if (v > 0 && g_image.width > 0 && g_image.height > 0) {
                    wchar_t buf[32];
                    if ((HWND)lp == g_expBmpScale) { // audit7B Scale%同步寬高
                        wsprintfW(buf, L"%d", std::max(1, (int)std::lround(g_image.width * v / 100.0)));
                        SetWindowTextW(g_expBmpW, buf);
                        wsprintfW(buf, L"%d", std::max(1, (int)std::lround(g_image.height * v / 100.0)));
                        SetWindowTextW(g_expBmpH, buf);
                        regPutDword(L"scale", (DWORD)v);
                    } else if ((HWND)lp == g_expBmpW) {
                        wsprintfW(buf, L"%d", std::max(1, (int)std::lround(
                            v * (double)g_image.height / g_image.width)));
                        SetWindowTextW(g_expBmpH, buf);
                    } else {
                        wsprintfW(buf, L"%d", std::max(1, (int)std::lround(
                            v * (double)g_image.width / g_image.height)));
                        SetWindowTextW(g_expBmpW, buf);
                    }
                    if ((HWND)lp != g_expBmpScale && g_expBmpScale) {
                        int wv = _wtoi(getText(g_expBmpW).c_str());
                        int scv = std::max(1, (int)std::lround(wv * 100.0 / g_image.width));
                        wsprintfW(buf, L"%d", scv);
                        SetWindowTextW(g_expBmpScale, buf);
                        regPutDword(L"scale", (DWORD)scv); // audit13B 寬高編輯同步scale鍵(原僅scale欄編輯寫入)
                    }
                }
                g_bmpSync = false;
                return 0;
            }
            if (HIWORD(wp) == EN_KILLFOCUS && (HWND)lp == g_expName) { // audit9B ensureFilenameValid(editingFinished證據)
                std::wstring nm = getText(g_expName);
                size_t b = nm.find_first_not_of(L" \t"), e = nm.find_last_not_of(L" \t");
                nm = b == std::wstring::npos ? L"" : nm.substr(b, e - b + 1);
                int fmt = g_expFormat ? (int)SendMessageW(g_expFormat, CB_GETCURSEL, 0, 0) : 0;
                fmt = std::max(0, std::min(4, fmt));
                // audit16B help絕對證據:檔名欄輸入".."或"C:\"導覽目錄樹(原被當檔名正規化吞掉);
                // 導覽後檔名回輸入檔base name預設,目錄兩欄+export_directory同步
                if (nm == L".." || (nm.size() >= 2 && iswalpha(nm[0]) && nm[1] == L':' &&
                                     (nm.size() == 2 || nm[2] == L'\\' || nm[2] == L'/'))) {
                    std::wstring dir = getText(g_expFolder);
                    if (nm == L"..") { while (dir.size() > 3 && (dir.back() == L'\\' || dir.back() == L'/')) dir.pop_back();
                        size_t sl = dir.find_last_of(L"\\/");
                        if (sl != std::wstring::npos && sl > 0) dir = dir.substr(0, sl == 2 && dir[1] == L':' ? 3 : sl); }
                    else dir = nm.substr(0, 2) + L"\\";
                    if (g_expFolder) SetWindowTextW(g_expFolder, dir.c_str());
                    if (g_batchFolder) SetWindowTextW(g_batchFolder, dir.c_str());
                    regPutString(L"export_directory", dir);
                    std::wstring stem = g_imagePath.substr(g_imagePath.find_last_of(L"\\/") + 1);
                    size_t d0 = stem.find_last_of(L'.');
                    if (d0 != std::wstring::npos) stem = stem.substr(0, d0);
                    if (stem.empty()) stem = L"result";
                    SetWindowTextW(g_expName, (stem + kFormatExt[fmt]).c_str());
                    return 0;
                }
                { // audit17B help導覽目錄樹+auto-completion:輸入既有子目錄名/路徑亦導覽(原僅..與磁碟根)
                    std::wstring cur = getText(g_expFolder);
                    std::wstring cand = nm;
                    while (cand.size() > 1 && (cand.back() == L'\\' || cand.back() == L'/')) cand.pop_back();
                    std::wstring full = (cand.size() >= 2 && cand[1] == L':') || (!cand.empty() && (cand[0] == L'\\' || cand[0] == L'/'))
                        ? cand : (cur.empty() ? cand : cur + L"\\" + cand);
                    DWORD da = cand.empty() ? INVALID_FILE_ATTRIBUTES : GetFileAttributesW(full.c_str());
                    bool looksDir = nm.find_first_of(L"\\/") != std::wstring::npos || da != INVALID_FILE_ATTRIBUTES;
                    if (looksDir && da != INVALID_FILE_ATTRIBUTES && (da & FILE_ATTRIBUTE_DIRECTORY)) {
                        if (g_expFolder) SetWindowTextW(g_expFolder, full.c_str());
                        if (g_batchFolder) SetWindowTextW(g_batchFolder, full.c_str());
                        regPutString(L"export_directory", full);
                        std::wstring stem0 = g_imagePath.substr(g_imagePath.find_last_of(L"\\/") + 1);
                        size_t d0 = stem0.find_last_of(L'.');
                        if (d0 != std::wstring::npos) stem0 = stem0.substr(0, d0);
                        if (stem0.empty()) stem0 = L"result";
                        SetWindowTextW(g_expName, (stem0 + kFormatExt[fmt]).c_str());
                        return 0;
                    }
                }
                size_t dot = nm.find_last_of(L'.');
                std::wstring stem = dot == std::wstring::npos ? nm : nm.substr(0, dot);
                while (!stem.empty() && (stem.back() == L' ' || stem.back() == L'.')) stem.pop_back(); // audit15B 同quickSave尾隨正規化
                if (!stem.empty() && stem != L"." && stem != L"..")
                    SetWindowTextW(g_expName, (stem + kFormatExt[fmt]).c_str());
                return 0;
            }
            if (HIWORD(wp) == EN_KILLFOCUS && ((HWND)lp == g_expFolder || (HWND)lp == g_batchFolder)) {
                std::wstring d = getText((HWND)lp);
                // audit16B 清空/尾隨空白亦須同步(原空值不處理:另一欄與export_directory殘留舊目錄,
                // 重啟後舊目錄復活;尾隨空白使GetFileAttributes失敗誤觸建立資料夾)
                size_t b = d.find_first_not_of(L" \t"), e = d.find_last_not_of(L" \t");
                d = b == std::wstring::npos ? L"" : d.substr(b, e - b + 1);
                SetWindowTextW((HWND)lp, d.c_str());
                regPutString(L"export_directory", d); // audit9B 手打資料夾即時持久化
                HWND other = (HWND)lp == g_expFolder ? g_batchFolder : g_expFolder;
                if (other) SetWindowTextW(other, d.c_str()); // audit10B 共用export_directory,兩欄同步
                return 0;
            }
            if (HIWORD(wp) == LBN_SELCHANGE && (HWND)lp == g_batchList) {
                if (g_batchRemoveBtn) EnableWindow(g_batchRemoveBtn,
                    SendMessageW(g_batchList, LB_GETSELCOUNT, 0, 0) > 0);
                return 0;
            }
            if (HIWORD(wp) == CBN_SELCHANGE && (HWND)lp == g_expFormat) {
                int fmt = (int)SendMessageW(g_expFormat, CB_GETCURSEL, 0, 0);
                if (fmt >= 0 && fmt <= 4) {
                    for (int i = 0; i < 5; ++i)
                        if (g_expFmtBtn[i]) SendMessageW(g_expFmtBtn[i], BM_SETCHECK,
                            i == fmt ? BST_CHECKED : BST_UNCHECKED, 0);
                    if (g_expName) { std::wstring nm = getText(g_expName);
                        size_t dot = nm.find_last_of(L'.');
                        if (dot != std::wstring::npos) nm = nm.substr(0, dot);
                        if (!nm.empty()) SetWindowTextW(g_expName, (nm + kFormatExt[fmt]).c_str()); }
                    regPutDword(L"export_format", (DWORD)fmt);
                    regPutDword(L"batch_format_sel", (DWORD)fmt); // audit9B 同步批次格式
                    if (g_batchCombo[6]) SendMessageW(g_batchCombo[6], CB_SETCURSEL, fmt, 0);
                }
                return 0;
            }
            if (HIWORD(wp) == CBN_SELCHANGE && (HWND)lp == g_batchCombo[6]) { // audit9B 反向同步
                int fmt = (int)SendMessageW(g_batchCombo[6], CB_GETCURSEL, 0, 0);
                if (fmt >= 0 && fmt <= 4) {
                    if (g_expFormat) SendMessageW(g_expFormat, CB_SETCURSEL, fmt, 0);
                    for (int i = 0; i < 5; ++i) if (g_expFmtBtn[i]) // audit13B 反向同步格式鈕+檔名副檔名(原僅正向)
                        SendMessageW(g_expFmtBtn[i], BM_SETCHECK, i == fmt ? BST_CHECKED : BST_UNCHECKED, 0);
                    if (g_expName) { std::wstring nm = getText(g_expName);
                        size_t dot = nm.find_last_of(L'.');
                        if (dot != std::wstring::npos) nm = nm.substr(0, dot);
                        if (!nm.empty()) SetWindowTextW(g_expName, (nm + kFormatExt[fmt]).c_str()); }
                    regPutDword(L"export_format", (DWORD)fmt);
                    regPutDword(L"batch_format_sel", (DWORD)fmt);
                }
                savePersistentState(); return 0;
            }
            if (HIWORD(wp) == CBN_SELCHANGE) { // audit7B 批次/匯出選項持久化
                bool persist=false;
                for (int i=0;i<7;++i) if ((HWND)lp==g_batchCombo[i]) persist=true;
                if ((HWND)lp==g_expShapeMode||(HWND)lp==g_expStrokeMode||
                    (HWND)lp==g_expDxfMode||(HWND)lp==g_expEpsMode) persist=true;
                if (persist) { savePersistentState(); return 0; }
            }
            if ((HWND)lp == g_expMini && id != 0) { savePersistentState(); return 0; } // minimize_on_drag
            if (id == IDC_OPEN) { if (openDialog()) goAfterWork(1, -1, g_step); refreshLayout(); }
            else if (id == IDC_SAVE_SVG) {
                int fmt = g_expFormat ? (int)SendMessageW(g_expFormat, CB_GETCURSEL, 0, 0) : 0;
                saveDialog(fmt < 0 || fmt > 4 ? 0 : fmt);
            }
            else if (id == IDC_SAVE_PDF) saveDialog(2);
            else if (id == IDC_SAVE_AI) saveDialog(3);
            else if (id == IDC_SAVE_DXF) saveDialog(4);
            else if (id == IDC_SAVE_EPS) saveDialog(1);
            else if (id == IDC_LOAD_IMPORT) { if (openDialog()) goAfterWork(1, -1, g_step); refreshLayout(); }
            else if (id == IDC_LOAD_BATCH) { g_page = 3; g_extra = 2; g_batchPage = 0; refreshLayout(); } // audit8B 批次三頁入口
            else if (id == IDC_LOAD_PASTE) {
                if (pasteFromClipboard()) { goAfterWork(1, -1, g_step); refreshLayout(); }
            }
            else if (id == IDC_RECENT_DIRS || id == IDC_RECENT_FILES) {
                // audit11A ToggleGroupBox就地展開/收合(取代彈出選單形態)
                int list = id == IDC_RECENT_FILES ? 1 : 0;
                g_mruOpen[list] = !g_mruOpen[list];
                regPutDword(list ? L"most_recent_files_widget" : L"most_recent_dirs_widget", // audit12B disclosure expanded鍵
                            g_mruOpen[list] ? 1 : 0);
                refreshLayout();
            }
            else if (id >= 850 && id < 850 + 48) { // audit11A MRU清單列+audit12A批次Recent列
                int list = (id - 850) / 12, row = (id - 850) % 12;
                int n = mruCount(list);
                if (n > 0 && row == std::min(n, 10)) { // 清除列(clearAllClicked證據)
                    if (list == 0 || list == 3) { g_recentDirs.clear(); saveRecent(); }
                    else if (list == 1) { g_recentFiles.clear(); saveRecent(); }
                    else { g_recentBasic.clear(); saveRecentBasic(); }
                    refreshLayout();
                } else if (row < n && row < 10) {
                    if (list == 1) { if (loadImage(g_recentFiles[row])) { goAfterWork(1, -1, g_step); } }
                    else if (list == 0) { if (openDialog(g_recentDirs[row])) { goAfterWork(1, -1, g_step); } }
                    else if (list == 3) batchBrowseImages(g_recentDirs[row]); // audit12A 列Browse:該目錄開對話框加入(help證據,B行為)
                    else if (!g_hasImage)
                        MessageBoxW(hwnd, L"請先載入圖片。", L"最近的基本設定", MB_OK);
                    else applyRecentBasic(g_recentBasic[row]);
                    refreshLayout();
                }
            }
            else if (id == IDC_HELPBTN) { if (g_helpVisible) { g_helpVisible=false; refreshLayout(); } else openHelp(); }
            else if (id >= IDC_HELP_BASE && id <= IDC_HELP_BASE + 3) {
                if (id == IDC_HELP_BASE + 3) { g_helpVisible = false; refreshLayout(); }
                else if (id == IDC_HELP_BASE && g_helpPos > 0) { --g_helpPos; updateHelp(); }
                else if (id == IDC_HELP_BASE + 1 && g_helpPos + 1 < (int)g_helpStack.size()) { ++g_helpPos; updateHelp(); }
                else if (id == IDC_HELP_BASE + 2) { // Contents
                    if (g_helpPos < 0 || g_helpPos >= (int)g_helpStack.size() || g_helpStack[g_helpPos] != -1) { // audit8B
                        g_helpStack.resize(g_helpPos + 1); g_helpStack.push_back(-1);
                        g_helpPos = (int)g_helpStack.size() - 1;
                    }
                    updateHelp();
                }
            }
            else if (id == IDC_MORE_OPTIONS) {
                HMENU menu = CreatePopupMenu();
                AppendMenuW(menu, MF_STRING, IDC_MENU_ABOUT, L"關於點陣圖轉向量圖");
                AppendMenuW(menu, MF_STRING, IDC_MENU_RESTORE, L"還原預設設定");
                AppendMenuW(menu, MF_STRING, IDC_MENU_LANG, L"變更語言 Language/Langue/Sprache/Lingua/Idioma"); // audit11B 原版選單字串
                RECT br; GetWindowRect((HWND)lp, &br);
                int cmd = TrackPopupMenu(menu, TPM_RETURNCMD, br.left, br.bottom, 0, hwnd, nullptr);
                DestroyMenu(menu);
                if (cmd == IDC_MENU_ABOUT)
                    MessageBoxW(hwnd, L"點陣圖轉向量圖 v1.0\n繁體中文介面，單一 exe。", L"關於", MB_OK);
                else if (cmd == IDC_MENU_RESTORE) {
                    if (MessageBoxW(hwnd, L"確定要把所有設定、已儲存設定與最近使用清單\n還原為原廠預設嗎？",
                                    L"還原預設設定", MB_YESNO | MB_ICONQUESTION) == IDYES) {
                        g_recentFiles.clear(); g_recentDirs.clear(); g_mrsDirs.clear(); saveRecent(); // audit13B Mrs清單一併清除(resetEverything)
                        g_recentBasic.clear(); saveRecentBasic();
                        g_skipReview = false; regPutDword(L"skip_trouble_shooting", 0);
                        RegDeleteKeyW(HKEY_CURRENT_USER, L"Software\\VectorizeApp\\Settings");
                        g_mode = MODE_BASIC; g_page = 0; g_step = 0; g_scrollY = 0;
                        g_hasImage = false; g_hasResult = false; g_imagePath.clear(); g_imageName.clear(); // audit19B 檔名狀態殘留
                        g_image = vec::Image(); g_result = vec::Result(); g_imageHasAlphaCache = false; // gui-fix
                        delete g_bitmap; g_bitmap = nullptr;
                        delete g_labelBitmap; g_labelBitmap = nullptr;
                        g_editLabels.clear(); g_origLabels.clear();
                        g_undoStack.clear(); g_redoStack.clear();
                        if (g_batchList) SendMessageW(g_batchList, LB_RESETCONTENT, 0, 0);
                        if (g_expFolder) SetWindowTextW(g_expFolder, L"");
                        if (g_batchFolder) SetWindowTextW(g_batchFolder, L"");
                        if (g_expFormat) SendMessageW(g_expFormat, CB_SETCURSEL, 0, 0);
                        if (g_expName) SetWindowTextW(g_expName, L"result.svg");
                        if (g_filename) SetWindowTextW(g_filename, L"尚未載入圖片");
                        regPutString(L"export_directory", L"");
                        regPutDword(L"export_format", 0);
                        g_flattenMode = 0; g_colorMode = 2; g_removeBg = false;
                        bgClearAll();
                        g_zoom = 1.0; g_panX = g_panY = 0; g_view = 1;
                        g_showSeg = false; g_showPaths = false;
                        for (int i = 0; i < 3; ++i)
                            SendMessageW(g_typeRadio[i], BM_SETCHECK, i == 1 ? BST_CHECKED : BST_UNCHECKED, 0);
                        for (int i = 0; i < 3; ++i)
                            SendMessageW(g_detailRadio[i], BM_SETCHECK, i == 1 ? BST_CHECKED : BST_UNCHECKED, 0);
                        { // audit7B Restore Defaults逐鍵清除+控件同步(resetEverything證據)
                            HKEY rk;
                            if (RegOpenKeyExW(HKEY_CURRENT_USER, L"Software\\VectorizeApp", 0, KEY_WRITE, &rk) == ERROR_SUCCESS) {
                                const wchar_t* keys[] = {L"wizard_mode",L"use_advanced_mode",L"image_category",L"image_quality",
                                    L"palette_mode",L"num_palette_colors",L"flatten_image_mode",L"flatten_image_color",L"recommended_flatten_image_mode", // audit15B
                                    L"adv_num_colors",L"adv_color_sensitivity",L"adv_use_palette_aa",L"adv_segmentation_complexity",
                                    L"adv_min_num_pixels",L"adv_anti_aliasing_rejection",L"adv_cluster_colors",L"adv_contour_smoothness",
                                    L"adv_detect_sharp_corners",L"adv_curve_complexity",L"adv_use_contour_aa",L"adv_color_mode",
                                    L"batch_shrink_image_mode",L"batch_num_colors",L"batch_resize_sel",L"batch_type_sel",
                                    L"batch_quality_sel",L"batch_colormode_sel",L"batch_numcolors_sel",L"batch_transparency_sel",
                                    L"batch_format_sel",L"cake_stack_mode",L"shape_stroking_mode",L"dxf_mode",
                                    L"eps_compatibility_mode",L"minimize_on_drag",L"scale",L"language",
                                    L"auto_palette",L"auto_segment",L"auto_contour",L"current_directory",
                                    L"mru_files",L"mru_directories",L"num_adv_settings",L"num_mcu_settings",
                                    L"bitmap_size_widget",L"adv_bitmap_size_widget",
                                    L"most_recent_dirs_widget",L"most_recent_files_widget",
                                    L"mru_settings_widget",L"batch_most_recent_dirs_widget",L"mrs_directories",
                                    L"export_directory",L"export_format",L"skip_trouble_shooting",L"SkipReview", // audit18B Restore原寫回空值/0殘留,resetEverything應逐鍵刪除
                                    L"RecentBasicSettings",L"RecentFiles",L"RecentDirs", // audit19B saveRecent寫回空值殘留,resetEverything逐鍵刪除(同audit18B)
                                    L"size_w",L"size_h",L"is_maximized",L"version",L"platform"}; // audit11B+audit12B+audit13B
                                for (auto k : keys) RegDeleteValueW(rk, k);
                                RegCloseKey(rk);
                            }
                            restorePersistentState();
                            if (g_advAutoPal) SendMessageW(g_advAutoPal, BM_SETCHECK, BST_CHECKED, 0);
                            if (g_advAutoSeg) SendMessageW(g_advAutoSeg, BM_SETCHECK, BST_CHECKED, 0);
                            if (g_advAutoVec) SendMessageW(g_advAutoVec, BM_SETCHECK, BST_CHECKED, 0);
                            g_mode = MODE_BASIC; g_flattenMode = 0; g_colorMode = 2; g_recommendedFlattenMode = -1; // audit15B
                        }
                        SendMessageW(g_autoColors, BM_SETCHECK, BST_CHECKED, 0); // audit8B
                        g_expSavedVisible = false; g_batchAdvName.clear();
                        // audit17B Restore殘留:批次紀錄/摘要/狀態/Help歷史未清(resetEverything語意)
                        if (g_batchLog) SetWindowTextW(g_batchLog, L"");
                        if (g_batchSummary) SetWindowTextW(g_batchSummary, L"");
                        if (g_status) SetWindowTextW(g_status, L"");
                        g_helpStack.clear(); g_helpPos = -1; g_helpVisible = false;
                        g_bmpExpOpen[0] = g_bmpExpOpen[1] = true; // audit11B
                        g_mruOpen[0] = g_mruOpen[1] = g_mruOpen[2] = g_mruOpen[3] = false; // audit12B+audit13B 批次Recent展開狀態原未清
                        g_advDirty = false; g_extra = -1; g_advPage = 0; g_batchPage = 0; // audit13B 導覽殘留清除
                        g_exportFromAdv = false; g_reviewFromTrouble = false; g_flatEye = false;
                        if (g_flatEyeBtn) SendMessageW(g_flatEyeBtn, BM_SETCHECK, BST_UNCHECKED, 0);
                        g_palList.clear(); g_palListScore.clear(); g_palListSel = -1; g_transHover = -1;
                        delete g_hoverBitmap; g_hoverBitmap = nullptr;
                        delete g_compareBitmap; g_compareBitmap = nullptr; g_compareHeld = false;
                        for (int i = 0; i < 5; ++i) if (g_expFmtBtn[i]) // audit13B 格式鈕回SVG
                            SendMessageW(g_expFmtBtn[i], BM_SETCHECK, i == 0 ? BST_CHECKED : BST_UNCHECKED, 0);
                        SetWindowTextW(hwnd, L"點陣圖轉向量圖"); // audit13B 標題回預設
                        g_customPalette.clear(); g_origPalette.clear(); g_palCustomized = false; g_palSel = -1;
                        if (g_batchRemoveBtn) EnableWindow(g_batchRemoveBtn, FALSE);
                        SendMessageW(g_zoomSlider, TBM_SETPOS, TRUE, 101);
                        applyBackgroundState(); syncRmbgChecks();
                        refreshLayout();
                    }
                }
                else if (cmd == IDC_MENU_LANG) { // audit10B 語言id0-4順序English/Fran\u00e7ais/Deutsch/Italiano/Espa\u00f1ol+五語重啟提示(exe字串絕對證據);單語偏離,不寫原版不存在的batch_directory鍵
                    // audit11B 對話框accept/reject證據:開啟不寫入,取消無副作用;單語不可選
                    MessageBoxW(hwnd, L"Application Language\n\nLanguage/Langue/Sprache/Lingua/Idioma:\n\u25cf \u7e41\u9ad4\u4e2d\u6587\uff08\u76ee\u524d\uff09\n\u25cb English\n\u25cb Fran\u00e7ais\n\u25cb Deutsch\n\u25cb Italiano\n\u25cb Espa\u00f1ol\n\n\u672c\u7248\u50c5\u63d0\u4f9b\u7e41\u9ad4\u4e2d\u6587\u3002\nPlease note that changing the language will cause the application to restart.\nL'application red\u00e9marrera si vous changez la langue d'affichage.\nBitte beachten Sie, dass das Programm bei \u00c4nderung der Sprachauswahl neu startet.\nSi fa presente che il cambiamento di lingua comporter\u00e0 il riavvio dell'applicazione.\nPor favor observe que cambiando el idioma causar\u00e1 que la aplicaci\u00f3n se reinicie.",
                        L"\u8b8a\u66f4\u8a9e\u8a00", MB_OKCANCEL | MB_ICONINFORMATION); // audit11B accept/reject
                }
            }
            else if (id == IDC_SAVED_ADV) {
                // audit7B Saved Adv四動作子選單:開啟(play)/快速套用(fastForward)/重新命名/刪除(動作證據,語意推定)
                bool fromBatch = ((HWND)lp == g_batchSavedBtn);
                auto names=savedSettingNames();
                HMENU menu=CreatePopupMenu();
                if (names.empty()) AppendMenuW(menu,MF_STRING|MF_GRAYED,0,L"清單中沒有項目");
                for (size_t i=0;i<names.size();++i) {
                    HMENU sub=CreatePopupMenu();
                    AppendMenuW(sub,MF_STRING,1000+(int)i*4+0,L"開啟");
                    AppendMenuW(sub,MF_STRING,1000+(int)i*4+1,L"快速套用至匯出"); // audit9B help:proceeds to export page
                    AppendMenuW(sub,MF_STRING,1000+(int)i*4+2,L"重新命名");
                    AppendMenuW(sub,MF_STRING,1000+(int)i*4+3,L"刪除");
                    AppendMenuW(menu,MF_POPUP,(UINT_PTR)sub,menuText(names[i]).c_str()); // audit16B
                }
                RECT br; GetWindowRect((HWND)lp,&br);
                int cmd=TrackPopupMenu(menu,TPM_RETURNCMD,br.left,br.bottom,0,hwnd,nullptr);
                DestroyMenu(menu);
                if (cmd>=1000) {
                    int idx=(cmd-1000)/4, act=(cmd-1000)%4;
                    if (idx < (int)names.size()) {
                        std::wstring name=names[idx];
                        if (act==0) { // play:載入設定進進階頁(批次頁則留批次套用)
                            if (loadAdvSettings(name,false)) {
                                if (fromBatch) { g_batchAdvName=name; batchLog(L"已套用進階設定："+name+L"（批次將使用此設定）"); }
                                else { g_mode=MODE_ADVANCED; g_page=2; g_advPage=0; } // audit8B
                            }
                        } else if (act==1) { // fastForward:完整向量化後直達匯出頁(help絕對證據,audit9B更正原檢視頁)
                            if (fromBatch) { if(loadAdvSettings(name,false)) { g_batchAdvName=name; batchLog(L"已套用進階設定："+name+L"（批次將使用此設定）"); } }
                            else { int prevMode=g_mode; g_mode=MODE_ADVANCED; // audit8B 快速套用須以進階設定運算
                                if (loadAdvSettings(name,true)) {
                                    g_reviewFromTrouble=false; g_exportFromAdv=true; g_exportReturnExtra=-1;
                                    goAfterWork(3,5,4);
                                } else g_mode=prevMode;
                            }
                        } else if (act==2) { // rename:Change Settings Label
                            std::wstring nn;
                            if (promptText(L"變更設定標籤",L"設定名稱：",name,nn)) {
                                if (!validSettingName(nn))
                                    MessageBoxW(hwnd,L"名稱為空或包含非法字元。",L"重新命名",MB_OK|MB_ICONWARNING);
                                else renameAdvSettings(name,nn);
                            }
                        } else deleteAdvSettings(name);
                        refreshLayout();
                    }
                }
            }
            else if (id == IDC_UPDATE) {
                MessageBoxW(hwnd, L"檢查軟體更新\n\n目前版本：v1.0（繁體中文獨立實作）\n原版此按鈕會開啟預設瀏覽器前往官網檢查新版；\n本版不連接原廠更新伺服器，也不會自動下載。", L"檢查更新", MB_OK | MB_ICONINFORMATION); // audit10B help:launches default browser to check;不做原廠端點
            }
            else if (id == IDC_RECENT_BASIC) {
                // audit11A ToggleGroupBox就地展開/收合(列動作見850+列處理)
                g_mruOpen[2] = !g_mruOpen[2];
                regPutDword(L"mru_settings_widget", g_mruOpen[2] ? 1 : 0); // audit12B disclosure expanded鍵
                refreshLayout();
            }
            else if (id == IDC_LAYER_SEG) {
                if (g_suppressLayerCmd) { g_suppressLayerCmd = false; refreshLayout(); return 0; }
                g_showSeg = !g_showSeg;
                if (g_showSeg) updateLabelBitmap();
                refreshLayout();
            }
            else if (id == IDC_PATHS) {
                g_showPaths = SendMessageW(g_pathsBtn, BM_GETCHECK, 0, 0) == BST_CHECKED;
                InvalidateRect(hwnd, nullptr, FALSE);
            }
            else if (id == IDC_SKIP_REVIEW) {
                g_skipReview = SendMessageW(g_skipBtn, BM_GETCHECK, 0, 0) == BST_CHECKED;
                regPutDword(L"skip_trouble_shooting", g_skipReview ? 1 : 0);
                refreshLayout();
            }
            else if (id >= 201 && id <= 203) { // Transparency flatten
                g_flattenMode = id - 201;
                for (int i = 0; i < 3; ++i)
                    SendMessageW(g_transBtn[i], BM_SETCHECK, i == g_flattenMode ? BST_CHECKED : BST_UNCHECKED, 0);
                runVectorize();
                goAfterWork(3,7,g_step); // audit9B WizardButton點選即前進(help絕對證據)
            }
            else if (id == 204) { // 滴管取色（證據 Eye Dropper toggle）
                g_flatEye = SendMessageW((HWND)lp, BM_GETCHECK, 0, 0) == BST_CHECKED;
            }
            else if (id == 205) { // 選擇顏色（證據 Select Color）
                static COLORREF custom[16] = {};
                CHOOSECOLORW cc{}; cc.lStructSize = sizeof(cc); cc.hwndOwner = hwnd;
                cc.rgbResult = RGB(g_flattenColor.r, g_flattenColor.g, g_flattenColor.b);
                cc.lpCustColors = custom; cc.Flags = CC_FULLOPEN | CC_RGBINIT;
                FocusGuard fg; // audit18B
                if (ChooseColorW(&cc)) {
                    g_flattenColor = {(uint8_t)GetRValue(cc.rgbResult),
                                      (uint8_t)GetGValue(cc.rgbResult),
                                      (uint8_t)GetBValue(cc.rgbResult), 255};
                    g_flattenMode = 2;
                    for (int i = 0; i < 3; ++i)
                        SendMessageW(g_transBtn[i], BM_SETCHECK, i == 2 ? BST_CHECKED : BST_UNCHECKED, 0);
                    updateFlatHexLabel(); // gui-fix
                    runVectorize();
                }
            }
            else if (id >= 271 && id <= 273) { // Color Mode 三選擇項
                g_colorMode = id - 271;
                for (int i = 0; i < 3; ++i)
                    SendMessageW(g_colorModeBtn[i], BM_SETCHECK, i == g_colorMode ? BST_CHECKED : BST_UNCHECKED, 0);
                if (g_colorMode == 0) { // 兩色
                    SendMessageW(g_autoColors, BM_SETCHECK, BST_UNCHECKED, 0);
                    SendMessageW(g_slider[0], TBM_SETPOS, TRUE, 2);
                    updateValueLabels(); runVectorize(); goAfterWork(2,-1,3); // audit9B 點選即前進Quality
                } else if (g_colorMode == 1) { // 自訂：點選即進調色盤(audit9B更正audit7只選取)
                    SendMessageW(g_autoColors, BM_SETCHECK, BST_UNCHECKED, 0);
                    if (g_customPalette.empty()) syncPaletteFromResult();
                    g_paletteFrom = 7; g_page = 3; g_extra = 1; refreshLayout();
                } else { // 無限
                    SendMessageW(g_autoColors, BM_SETCHECK, BST_CHECKED, 0);
                    runVectorize(); goAfterWork(2,-1,3);
                }
            }
            else if (id == IDC_COLORS_UNLIMITED) {
                g_colorMode = 2;
                SendMessageW(g_autoColors, BM_SETCHECK, BST_CHECKED, 0);
                runVectorize();
            }
            else if (id >= 231 && id <= 235 && g_page == 3 && g_extra == 4) {
                SendMessageW(hwnd, WM_COMMAND, MAKEWPARAM(id + 10, 0), 0); // 背景頁 Z/Y/T/A/D
            }
            else if (id >= 231 && id <= 238 && g_page == 3 && g_extra == 3) { // 分割編輯工具
                if (id == 231) segUndoRedo(false);
                else if (id == 232) segUndoRedo(true);
                else if (id == 233) { // 還原
                    if (!g_origLabels.empty() && g_editLabels != g_origLabels) {
                        pushUndo(); g_editLabels = g_origLabels;
                        segStatus(L"已還原原始分割"); afterSegEdit();
                    }
                } else {
                    SegTool want = id == 234 ? TOOL_PAN : id == 235 ? TOOL_ZAP
                              : id == 236 ? TOOL_FILL : id == 237 ? TOOL_PENCIL : TOOL_COLOR;
                    if (want == g_segTool && want != TOOL_PAN) want = TOOL_PAN; // audit10B 再點已選工具deselect回Pan(help絕對證據)
                    if (want == TOOL_COLOR && g_segTool != TOOL_COLOR) g_segPrevTool = g_segTool;
                    g_segTool = want;
                    int wantId = g_segTool == TOOL_PAN ? 234 : g_segTool == TOOL_ZAP ? 235
                               : g_segTool == TOOL_FILL ? 236 : g_segTool == TOOL_PENCIL ? 237 : 238;
                    for (int i = 3; i < 8; ++i)
                        SendMessageW(g_segToolBtn[i], BM_SETCHECK, 231 + i == wantId ? BST_CHECKED : BST_UNCHECKED, 0);
                    segStatus(g_segTool == TOOL_PAN ? L"平移：拖曳左邊預覽"
                            : g_segTool == TOOL_ZAP ? L"清除：點選要刪除的區域"
                            : g_segTool == TOOL_FILL ? L"填滿：先用「取色」選目標顏色，再點區域"
                            : g_segTool == TOOL_PENCIL ? L"鉛筆：拖曳塗抹目標顏色"
                            : L"取色：點選區域取得目標顏色");
                }
            }
            else if (id == IDC_CANCEL_WORK) {
                if (g_batchRunning) { g_batchCancel.store(true); // audit7B Esc/Working取消批次
                    if (g_workCancel) { SetWindowTextW(g_workCancel, L"取消中…"); EnableWindow(g_workCancel, FALSE); }
                    if (g_batchCancelBtn) EnableWindow(g_batchCancelBtn, FALSE);
                }
                else if (g_busy) {
                    g_userCancel = true; g_pendingRun = false;
                    g_cancelFlag.store(true); if (g_workCancel) { SetWindowTextW(g_workCancel, L"取消中…"); EnableWindow(g_workCancel, FALSE); }
                    if (g_workStage) SetWindowTextW(g_workStage, L"階段：取消中…");
                    if (g_workCancel) EnableWindow(g_workCancel, FALSE);
                } else if (g_helpVisible) { g_helpVisible = false; refreshLayout(); }
            }
            else if (id >= 293 && id <= 297) { // 格式選單：選格式不立即存檔（Formats 證據）
                int fmt = id - 293;
                if (g_expFormat) SendMessageW(g_expFormat, CB_SETCURSEL, fmt, 0);
                for (int i = 0; i < 5; ++i)
                    if (g_expFmtBtn[i]) SendMessageW(g_expFmtBtn[i], BM_SETCHECK,
                        i == fmt ? BST_CHECKED : BST_UNCHECKED, 0);
                if (g_expName) { std::wstring nm = getText(g_expName);
                    size_t dot = nm.find_last_of(L'.');
                    if (dot != std::wstring::npos) nm = nm.substr(0, dot);
                    if (!nm.empty()) SetWindowTextW(g_expName, (nm + kFormatExt[fmt]).c_str()); } // audit13B 空stem不產生".svg"
                regPutDword(L"export_format", (DWORD)fmt);
                regPutDword(L"batch_format_sel", (DWORD)fmt); // audit13B 格式鈕同步批次(原僅下拉路徑同步)
                if (g_batchCombo[6]) SendMessageW(g_batchCombo[6], CB_SETCURSEL, fmt, 0);
            }
            else if (id == 298) { // Save As 依所選格式
                int fmt = g_expFormat ? (int)SendMessageW(g_expFormat, CB_GETCURSEL, 0, 0) : 0;
                saveDialog(fmt < 0 || fmt > 4 ? 0 : fmt);
            }
            else if (id == IDC_EXPORT_PNG) exportPng();
            else if (id == IDC_DONE_REVIEW) { recordRecentBasic(); g_exportFromAdv = false; g_exportReturnExtra = (g_page==3&&g_extra==8)?8:-1; g_page = 3; g_extra = 5; refreshLayout(); } // audit8B // audit7B
            else if (id == IDC_EDIT_RESULT) { g_subReturnExtra=(g_page==3&&g_extra==8)?8:-1; g_subReturnPage = 2; g_subReturnStep = 4; g_page = 3; g_extra = 3; g_view = 1; refreshLayout(); }
            else if (id == IDC_COLORS_CUSTOM || id == 843) { // audit8B Current Palette標籤同自訂顏色
                if (g_customPalette.empty()) syncPaletteFromResult(); g_colorMode = 1; SendMessageW(g_autoColors, BM_SETCHECK, BST_UNCHECKED, 0); g_paletteFrom = (g_page==3&&g_extra==8)?9:4; g_page = 3; g_extra = 1; refreshLayout(); } // audit8B 自訂須關自動色數;9=疑難排解
            else if (id == 840) { g_mode = MODE_BASIC; g_page = 2; g_step = 4; g_reviewFromTrouble = true; refreshLayout(); } // audit8B // audit7B 疑難排解→檢視調整細節
            else if (id == 841) { g_subReturnExtra = 8; g_subReturnPage = 3; g_page = 3; g_extra = 4; g_view = 1; g_showSeg = false; refreshLayout(); } // 疑難排解→移除背景
            else if (id == IDC_HANDPICK) {
                if (g_page == 3 && g_extra == 8) { g_mode = MODE_ADVANCED; g_page = 2; g_advPage = 0; } // audit8B // audit7B 疑難排解→進階
                else { g_page = 1; g_step = 1; } // audit7: 回起始（精靈模式）手動挑新設定
                refreshLayout();
            }
            else if (id == IDC_START_PAGE) {
                if (g_page == 0) {
                    g_mode = MODE_BASIC; g_step = 0; g_view = 1; g_showSeg = false;
                    g_showPaths = false; g_zoom = 1.0; g_panX = g_panY = 0;
                    g_flattenMode = 0; g_colorMode = 2; g_removeBg = false; g_flatEye = false;
                    for (int i = 0; i < 3; ++i) { // audit8B Reset後勾選與狀態一致
                        SendMessageW(g_transBtn[i], BM_SETCHECK, i == 0 ? BST_CHECKED : BST_UNCHECKED, 0);
                        SendMessageW(g_colorModeBtn[i], BM_SETCHECK, i == 2 ? BST_CHECKED : BST_UNCHECKED, 0);
                    }
                    SendMessageW(g_autoColors, BM_SETCHECK, BST_CHECKED, 0);
                    if (g_flatEyeBtn) SendMessageW(g_flatEyeBtn, BM_SETCHECK, BST_UNCHECKED, 0);
                    bgClearAll(); applyBackgroundState(); syncRmbgChecks();
                    SendMessageW(g_zoomSlider, TBM_SETPOS, TRUE, 101);
                    // audit9B Reset=關閉目前圖片(help絕對證據:closes current image,losing unsaved)
                    g_hasImage = false; g_hasResult = false; g_imagePath.clear(); g_imageName.clear(); // audit19B 同上
                    g_image = vec::Image(); g_result = vec::Result(); g_imageHasAlphaCache = false; // gui-fix
                    delete g_bitmap; g_bitmap = nullptr;
                    delete g_labelBitmap; g_labelBitmap = nullptr;
                    delete g_hoverBitmap; g_hoverBitmap = nullptr; g_transHover = -1;
                    g_customPalette.clear(); g_origPalette.clear(); g_palList.clear(); g_palListScore.clear(); // audit19B 平行分數向量殘留
                    g_palCustomized = false; g_palSel = -1; g_expSavedVisible = false;
                    g_extra = -1; g_exportFromAdv = false; g_reviewFromTrouble = false; g_advDirty = false; // audit18B Reset關圖(help closes current image)未套用進階變更隨圖消失,不留Revert/Update
                    delete g_compareBitmap; g_compareBitmap = nullptr; g_compareHeld = false;
                    g_editLabels.clear(); g_origLabels.clear();
                    g_undoStack.clear(); g_redoStack.clear();
                    SetWindowTextW(hwnd, L"點陣圖轉向量圖");
                    if (g_filename) SetWindowTextW(g_filename, L"尚未載入圖片");
                } else { g_page = 0; g_step = 0; g_extra = -1; g_exportFromAdv = false; g_reviewFromTrouble = false; g_palSel = -1; } // audit13B Start導覽殘留/離調色盤取消取色
                refreshLayout();
            }
            else if (id == IDC_MODE_AUTO || id == IDC_MODE_BASIC || id == IDC_MODE_ADV) {
                g_mode = id == IDC_MODE_AUTO ? MODE_AUTO : id == IDC_MODE_BASIC ? MODE_BASIC : MODE_ADVANCED;
                bool choiceBtn = (HWND)lp == g_modeChoice[0] || (HWND)lp == g_modeChoice[1] || (HWND)lp == g_modeChoice[2];
                if (g_mode == MODE_AUTO && g_hasImage) { g_step = 4; applyAutoColorMode(); applyPreset(); // audit19B
                    if (choiceBtn) { // audit9B 全自動單擊完成後檢視/Skip匯出
                        g_reviewFromTrouble = false;
                        if (g_skipReview) { g_exportFromAdv=false; g_exportReturnExtra=-1; goAfterWork(3,5,4); }
                        else goAfterWork(2,-1,4);
                    }
                } else if (choiceBtn && g_mode == MODE_BASIC) { g_page = 2; g_step = 1; } // audit9B 點選即前進
                else if (choiceBtn && g_mode == MODE_ADVANCED) { g_page = 2; g_advPage = 0; }
                refreshLayout();
            }
            else if (id == IDC_VIEW_ORIG || id == IDC_VIEW_VEC || id == IDC_VIEW_BOTH) {
                g_view = id == IDC_VIEW_ORIG ? 0 : id == IDC_VIEW_VEC ? 1 : 2;
                refreshLayout();
            }
            else if (id == IDC_BACK && g_advDirty && g_page == 2 && g_mode == MODE_ADVANCED) {
                restoreAdvSnap(); g_advDirty = false; refreshLayout(); // audit9B Revert取代Back
            }
            else if (id == IDC_BACK) { // audit7 流程專章
                if (g_page == 3 && g_extra == 1) { g_palSel = -1; updatePaletteButtons(); // audit13B leavingPaletteWizardPage:離頁取消取色選取
                    if (g_paletteFrom == 4) { g_page = 2; g_step = 4; }
                    else if (g_paletteFrom == 8) { g_page = 2; g_advPage = 0; } // audit8B 回進階調色盤頁
                    else if (g_paletteFrom == 9) { g_extra = 8; } // 回疑難排解
                    else { g_extra = 7; }
                }
                else if (g_page == 3 && g_extra == 8) { // audit7B 疑難排解Back回來源
                    g_page = g_troubleFromPage; g_step = g_troubleFromStep;
                }
                else if (g_page == 3 && g_extra == 2) { // audit8B Batch三頁Back
                    if (g_batchPage > 0) --g_batchPage; else g_page = 0;
                }
                else if (g_page == 3 && (g_extra == 3 || g_extra == 4)) {
                    if (g_subReturnExtra >= 0) { g_extra = g_subReturnExtra; }
                    else { g_page = g_subReturnPage; g_step = g_subReturnStep; }
                }
                else if (g_page == 3 && g_extra == 5) {
                    if (g_exportReturnExtra == 8) { g_extra = 8; } // audit7B Export→疑難排解
                    else if (g_exportFromAdv) { g_page = 2; g_advPage = 2; } // audit8B Export adv→路徑平滑頁
                    else { g_page = 2; g_step = 4; }
                }
                else if (g_page == 3 && g_extra == 0) { g_page = 2; g_step = 1; }
                else if (g_page == 3 && g_extra == 7) {
                    if (imageHasAlpha()) { g_extra = 0; } else { g_page = 2; g_step = 1; }
                }
                else if (g_page == 2 && g_mode == MODE_ADVANCED) { // audit8B 進階三頁Back
                    if (g_advPage > 0) --g_advPage; else g_page = 1;
                }
                else if (g_page == 2 && g_mode == MODE_AUTO) { g_page = 1; }
                else if (g_page == 2 && g_step == 1) { g_page = 1; }
                else if (g_page == 2 && g_step == 3) {
                    if (g_colorMode == 1) { g_page = 3; g_extra = 1; g_paletteFrom = 7; }
                    else { g_page = 3; g_extra = 7; }
                }
                else if (g_page == 2 && g_step == 4) {
                    if (g_reviewFromTrouble) { g_reviewFromTrouble = false; g_page = 3; g_extra = 8; }
                    else g_step = 3;
                }
                else if (g_page > 0) { --g_page; }
                refreshLayout();
            }
            else if (id == IDC_NEXT && g_advDirty && g_page == 2 && g_mode == MODE_ADVANCED) {
                g_advDirty = false; runVectorize(); refreshLayout(); // audit9B Update取代Next
            }
            else if (id == IDC_NEXT && !g_hasImage && !(g_page == 3 && g_extra == 2)) {
                // audit11B 加速鍵(Enter/Alt-N/PageDown)繞過停用Next:無圖不可進精靈/Review/Export(批次頁除外)
            }
            else if (id == IDC_NEXT) { // audit7 流程專章
                if (g_page == 0) { if (g_hasImage) g_page = 1; }
                else if (g_page == 1) {
                    if (g_mode == MODE_AUTO) { // audit10B Next同點選:全自動須先applyPreset重算再進Review/Export,原直接跳頁可能無結果
                        g_step = 4; g_reviewFromTrouble = false; applyAutoColorMode(); applyPreset(); // audit19B
                        if (g_skipReview) { g_exportFromAdv=false; g_exportReturnExtra=-1; goAfterWork(3,5,4); }
                        else goAfterWork(2,-1,4);
                    } else if (g_mode == MODE_ADVANCED) { g_page = 2; g_advPage = 0; } // audit8B
                    else { g_page = 2; g_step = 1; }
                }
                else if (g_page == 3 && g_extra == 0) { g_extra = 7; }
                else if (g_page == 3 && g_extra == 7) {
                    if (g_colorMode == 1) { g_extra = 1; g_paletteFrom = 7; }
                    else { g_page = 2; g_step = 3; }
                }
                else if (g_page == 3 && g_extra == 1) { g_palSel = -1; updatePaletteButtons(); // audit13B leavingPaletteWizardPage
                    if (g_paletteFrom == 8) { g_page = 2; g_advPage = 0; } // audit8B
                    else if (g_paletteFrom == 9) { g_extra = 8; }
                    else { g_page = 2; g_step = g_paletteFrom == 4 ? 4 : 3; }
                }
                else if (g_page == 3 && g_extra == 8) { // audit7B 疑難排解Next→Export
                    g_exportFromAdv = false; g_exportReturnExtra = 8; g_extra = 5;
                }
                else if (g_page == 3 && g_extra == 2) { // audit8B Batch三頁Next
                    if (g_batchPage < 2) ++g_batchPage;
                }
                else if (g_page == 3 && (g_extra == 3 || g_extra == 4)) {
                    if (g_subReturnExtra >= 0) { g_extra = g_subReturnExtra; }
                    else { g_page = g_subReturnPage; g_step = g_subReturnStep; }
                }
                else if (g_page == 3 && g_extra == 5) { /* Export 末頁 */ }
                else if (g_page == 2 && g_mode == MODE_ADVANCED) { // audit8B 進階三頁Next→Export adv
                    if (g_advPage < 2) ++g_advPage;
                    else { g_exportFromAdv = true; g_exportReturnExtra = -1; g_page = 3; g_extra = 5; }
                }
                else if (g_page == 2 && g_mode == MODE_AUTO) { g_exportFromAdv=false; g_exportReturnExtra=-1; g_page = 3; g_extra = 5; }
                else if (g_page == 2 && g_step == 1) {
                    g_page = 3; g_extra = imageHasAlpha() ? 0 : 7;
                }
                else if (g_page == 2 && g_step == 3) {
                    g_step = 4; g_reviewFromTrouble = false; recordRecentBasic();
                    if (g_skipReview) { g_exportFromAdv=false; g_exportReturnExtra=-1; g_page = 3; g_extra = 5; }
                }
                else if (g_page == 2 && g_step == 4) {
                    recordRecentBasic(); g_exportFromAdv=false; g_exportReturnExtra=-1; g_page = 3; g_extra = 5;
                }
                refreshLayout();
            }
            else if (id >= IDC_TYPE_LOGO && id <= IDC_TYPE_PHOTO) {
                // audit3 B055：BS_OWNERDRAW 無 autoradio，須手動 BM_SETCHECK
                int sem = id == IDC_TYPE_PHOTO ? 2 : id == IDC_TYPE_AA ? 1 : 0;
                for (int i = 0; i < 3; ++i) if (g_typeRadio[i])
                    SendMessageW(g_typeRadio[i], BM_SETCHECK, i == sem ? BST_CHECKED : BST_UNCHECKED, 0);
                applyPreset();
                if (g_page == 2 && g_step == 1) // audit9B WizardButton點選即前進
                    goAfterWork(3, imageHasAlpha() ? 0 : 7, g_step);
            }
            else if (id >= IDC_DETAIL_LOW && id <= IDC_DETAIL_HIGH) {
                int sem = id - IDC_DETAIL_LOW; // LOW0 MED1 HIGH2
                for (int i = 0; i < 3; ++i) if (g_detailRadio[i])
                    SendMessageW(g_detailRadio[i], BM_SETCHECK, i == sem ? BST_CHECKED : BST_UNCHECKED, 0);
                applyPreset();
                if ((HWND)lp == g_detailRadio[sem] && g_page == 2 && g_step == 3) { // audit9B Quality點選即前進;Review細節鈕不前進
                    recordRecentBasic(); g_reviewFromTrouble = false;
                    if (g_skipReview) { g_exportFromAdv=false; g_exportReturnExtra=-1; goAfterWork(3,5,4); }
                    else goAfterWork(2,-1,4);
                }
            }
            else if (id == IDC_PREPROCESS || id == IDC_AUTOCOLORS) runVectorize();
            else if (id == IDC_FIT) {
                g_zoom = 1.0; g_panX = g_panY = 0;
                SendMessageW(g_zoomSlider, TBM_SETPOS, TRUE, 101);
                InvalidateRect(hwnd, nullptr, FALSE);
            }
            else if (id == IDC_LAYER_BMP) {
                if (g_suppressLayerCmd) { g_suppressLayerCmd = false; refreshLayout(); return 0; }
                g_view = 0; g_showSeg = false; refreshLayout();
            }
            else if (id == IDC_LAYER_FILL) {
                if (g_suppressLayerCmd) { g_suppressLayerCmd = false; refreshLayout(); return 0; }
                g_view = 1; g_showSeg = false; refreshLayout();
            }
            else if (id >= IDC_NAV0 && id <= IDC_NAV5) {
                if (id == IDC_NAV1) { g_zoom = 1.0; g_panX = g_panY = 0; SendMessageW(g_zoomSlider, TBM_SETPOS, TRUE, 101); } // audit14B fit同步zoom滑桿(原殘留舊pos,下次滾輪跳回)
                else if (id == IDC_NAV3) { g_zoom = 1.0; g_panX = g_panY = 0; SendMessageW(g_zoomSlider, TBM_SETPOS, TRUE, 101); } // audit6 setScaleToOne
                else if (id == IDC_NAV0) g_panY += 40;
                else if (id == IDC_NAV5) g_panY -= 40;
                else if (id == IDC_NAV2) g_panX += 40;
                else if (id == IDC_NAV4) g_panX -= 40;
                InvalidateRect(hwnd, nullptr, FALSE);
            }
            else if (id >= 491 && id <= 494) { // audit9B scale快捷
                if (g_expBmpScale) { wchar_t b[16]; wsprintfW(b, L"%d", (id - 490) * 100);
                    SetWindowTextW(g_expBmpScale, b);
                    SendMessageW(hwnd, WM_COMMAND, MAKEWPARAM(GetDlgCtrlID(g_expBmpScale), EN_CHANGE), (LPARAM)g_expBmpScale); }
            }
            else if (id == 496) { // audit11B Bitmap Export disclosure切換,依來源寫expanded鍵
                int src = g_exportFromAdv ? 1 : 0;
                g_bmpExpOpen[src] = !g_bmpExpOpen[src];
                regPutDword(src ? L"adv_bitmap_size_widget" : L"bitmap_size_widget",
                            g_bmpExpOpen[src] ? 1 : 0);
                refreshLayout();
            }
            else if (id == 495) { // audit9B Export疑難排解回Review(help證據)
                g_mode = MODE_BASIC; g_page = 2; g_step = 4; g_reviewFromTrouble = false; refreshLayout();
            }
            else if (id >= IDC_ADV_BASE && id < IDC_BATCH_BASE) {
                HWND c = (HWND)lp;
                if (c == g_advRevert) { // audit7B 僅還原調色盤編輯(revertPaletteEdits),不做全域preset重置
                    if (g_palCustomized && !g_origPalette.empty()) {
                        // audit17B 新增色後label可指向orig外索引,Revert後越界;映射到最近orig色(-1保留)
                        for (int& l : g_editLabels)
                            if (l >= (int)g_origPalette.size())
                                l = (l < (int)g_customPalette.size())
                                    ? nearestColorIdx(g_origPalette, g_customPalette[l]) : 0;
                        g_customPalette = g_origPalette;
                        g_result.palette = g_origPalette;
                        g_palCustomized = false; g_palSel = -1;
                        updatePaletteButtons(); updateLabelBitmap();
                        runLabelRebuild();
                    }
                } else if (c == g_advCompare) {
                    // audit8B Compare僅按住預覽(compareProc),放開不可觸發advChanged重算
                } else if (c == g_advPalBtn[0] || c == g_advPalBtn[1]) { // audit7B 群1/2就地入口
                    if (g_customPalette.empty()) syncPaletteFromResult();
                    g_paletteFrom = 8; g_page = 3; g_extra = 1; refreshLayout();
                } else if (c == g_expSaveSetBtn) { // audit9B Export adv Save Settings widget:新增/改名/刪除(help絕對證據)
                    auto names = savedSettingNames();
                    HMENU menu = CreatePopupMenu();
                    AppendMenuW(menu, MF_STRING, 1200, L"新增目前設定…");
                    for (size_t i = 0; i < names.size(); ++i) {
                        HMENU sub = CreatePopupMenu();
                        AppendMenuW(sub, MF_STRING, 1201 + (int)i * 2, L"重新命名");
                        AppendMenuW(sub, MF_STRING, 1202 + (int)i * 2, L"刪除");
                        AppendMenuW(menu, MF_POPUP, (UINT_PTR)sub, menuText(names[i]).c_str()); // audit16B
                    }
                    RECT br; GetWindowRect(c, &br);
                    int cmd = TrackPopupMenu(menu, TPM_RETURNCMD, br.left, br.bottom, 0, hwnd, nullptr);
                    DestroyMenu(menu);
                    if (cmd == 1200) {
                        std::wstring name;
                        if (promptText(L"儲存設定", L"設定名稱：", defaultSettingName(), name)) { // audit13B
                            if (!validSettingName(name))
                                MessageBoxW(hwnd, L"名稱為空或包含非法字元。", L"儲存設定", MB_OK|MB_ICONWARNING);
                            else {
                                bool exists = settingNameExists(names, name); // audit14B
                                if (!exists || MessageBoxW(hwnd, (L"設定「"+name+L"」已存在，要覆寫嗎？").c_str(),
                                        L"覆寫設定", MB_YESNO|MB_ICONQUESTION) == IDYES) {
                                    saveAdvSettings(name);
                                    MessageBoxW(hwnd, (L"設定已儲存（"+name+L"）。").c_str(), L"儲存設定", MB_OK);
                                }
                            }
                        }
                    } else if (cmd >= 1201) {
                        int idx = (cmd - 1201) / 2; bool del = (cmd - 1201) % 2 == 1;
                        if (idx < (int)names.size()) {
                            if (del) deleteAdvSettings(names[idx]);
                            else { std::wstring nn;
                                if (promptText(L"變更設定標籤", L"設定名稱：", names[idx], nn)) {
                                    if (!validSettingName(nn))
                                        MessageBoxW(hwnd, L"名稱為空或包含非法字元。", L"重新命名", MB_OK|MB_ICONWARNING);
                                    else renameAdvSettings(names[idx], nn);
                                } }
                        }
                    }
                } else if (c == g_advSaveSet) { // audit7B 命名+覆寫確認
                    std::wstring name;
                    if (promptText(L"儲存設定", L"設定名稱：", defaultSettingName(), name)) { // audit13B
                        if (!validSettingName(name))
                            MessageBoxW(hwnd, L"名稱為空或包含非法字元。", L"儲存設定", MB_OK|MB_ICONWARNING);
                        else {
                            auto names = savedSettingNames();
                            bool exists = settingNameExists(names, name); // audit14B
                            if (!exists || MessageBoxW(hwnd, (L"設定「"+name+L"」已存在，要覆寫嗎？").c_str(),
                                    L"覆寫設定", MB_YESNO|MB_ICONQUESTION) == IDYES) {
                                saveAdvSettings(name);
                                MessageBoxW(hwnd, (L"設定已儲存（"+name+L"）。").c_str(), L"儲存設定", MB_OK);
                            }
                        }
                    }
                } else if (c == g_advImprove) { // audit7B goToTroubleShootingPage
                    g_troubleFromPage = 2; g_troubleFromStep = g_step;
                    g_page = 3; g_extra = 8; refreshLayout();
                }
                else if (c == g_advBgBtn) { g_subReturnExtra=-1; g_subReturnPage=2; g_subReturnStep=g_step; g_page=3; g_extra=4; g_view=1; g_showSeg=false; refreshLayout(); }
                else if (c == g_advSkip) {
                    g_skipReview = SendMessageW(g_advSkip, BM_GETCHECK, 0, 0) == BST_CHECKED;
                    regPutDword(L"skip_trouble_shooting", g_skipReview ? 1 : 0);
                    refreshLayout();
                }
                else advChanged();
            }
            else if (id == 213) paletteAddColor();
            else if (id == 214) paletteDeleteColor();
            else if (id == 215) palettePickColor();
            else if (id == 216) paletteAddAdditional();
            else if (id == 221) { // 批次加入檔案(audit12B 初始目錄=current_directory)
                batchBrowseImages(regGetString(L"current_directory"));
            }
            else if (id == 222) { // audit12A Batch Recent Folders ToggleGroupBox就地展開(batch_most_recent_dirs_widget證據;列Browse沿用audit12B行為,取代選單承接)
                g_mruOpen[3] = !g_mruOpen[3];
                regPutDword(L"batch_most_recent_dirs_widget", g_mruOpen[3] ? 1 : 0);
                refreshLayout();
            }
            else if (id == 223) runBatch();
            else if (id == 225) { // 全部清除
                if (!g_batchRunning) { SendMessageW(g_batchList, LB_RESETCONTENT, 0, 0);
                    if (g_batchRemoveBtn) EnableWindow(g_batchRemoveBtn, FALSE); } // audit8B
            }
            else if (id == 226) { // 移除所選（ExtendedSelection）
                if (!g_batchRunning) {
                    int cnt = (int)SendMessageW(g_batchList, LB_GETSELCOUNT, 0, 0);
                    if (cnt > 0) {
                        std::vector<int> sel(cnt);
                        SendMessageW(g_batchList, LB_GETSELITEMS, cnt, (LPARAM)sel.data());
                        for (int i = cnt - 1; i >= 0; --i)
                            SendMessageW(g_batchList, LB_DELETESTRING, sel[i], 0);
                        if (g_batchRemoveBtn) EnableWindow(g_batchRemoveBtn, // audit8B
                            SendMessageW(g_batchList, LB_GETSELCOUNT, 0, 0) > 0);
                    }
                }
            }
            else if (id == 227) { // 取消批次
                if (g_batchRunning) {
                    g_batchCancel.store(true);
                    if (g_batchCancelBtn) EnableWindow(g_batchCancelBtn, FALSE);
                    batchLog(L"正在取消批次…");
                }
            }
            else if (id == 228) { // 開啟匯出資料夾（證據 Show Export Folder）
                std::wstring folder = getText(g_batchFolder);
                if (folder.empty())
                    MessageBoxW(hwnd, L"尚未設定匯出資料夾。", L"匯出資料夾", MB_OK);
                else ShellExecuteW(hwnd, L"open", folder.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
            }
            else if (id == 224) { std::wstring d=pickFolder(getText(g_batchFolder)); if(!d.empty()) { SetWindowTextW(g_batchFolder,d.c_str()); if(g_expFolder) SetWindowTextW(g_expFolder,d.c_str()); regPutString(L"export_directory",d); } } // audit10B 批次/單圖共用export_directory鍵(BatchModel證據),原不持久化不同步
            else if (id == 290) { // audit9B QuickSave Browse=最近資料夾/瀏覽新資料夾/檔案總管(help證據)
                if ((HWND)lp == g_expQuickBrowse || (HWND)lp == g_expBmpBrowse) {
                    HMENU menu = CreatePopupMenu();
                    for (size_t i = 0; i < g_mrsDirs.size() && i < 10; ++i) // audit13B updateMrsMenu:儲存目錄清單,非載入MRU
                        AppendMenuW(menu, MF_STRING, 1300 + (int)i, menuText(g_mrsDirs[i]).c_str()); // audit16B
                    if (!g_mrsDirs.empty()) AppendMenuW(menu, MF_SEPARATOR, 0, nullptr);
                    AppendMenuW(menu, MF_STRING, 1298, L"瀏覽新資料夾…");
                    AppendMenuW(menu, MF_STRING, 1299, L"在檔案總管開啟目前資料夾");
                    RECT br; GetWindowRect((HWND)lp, &br);
                    int cmd = TrackPopupMenu(menu, TPM_RETURNCMD, br.left, br.bottom, 0, hwnd, nullptr);
                    DestroyMenu(menu);
                    if (cmd >= 1300 && cmd < 1300 + (int)g_mrsDirs.size()) { // audit13B updateDirFromMrs
                        SetWindowTextW(g_expFolder, g_mrsDirs[cmd - 1300].c_str());
                        if (g_batchFolder) SetWindowTextW(g_batchFolder, g_mrsDirs[cmd - 1300].c_str());
                        regPutString(L"export_directory", g_mrsDirs[cmd - 1300]);
                    } else if (cmd == 1298) {
                        std::wstring d = pickFolder(getText(g_expFolder));
                        if (!d.empty()) { SetWindowTextW(g_expFolder, d.c_str());
                            if (g_batchFolder) SetWindowTextW(g_batchFolder, d.c_str()); // audit13B
                            regPutString(L"export_directory", d); }
                    } else if (cmd == 1299) {
                        std::wstring d = getText(g_expFolder);
                        if (!d.empty()) ShellExecuteW(hwnd, L"open", d.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
                    }
                } else { std::wstring d = pickFolder(getText(g_expFolder)); // audit14B 主匯出Browse同步批次欄(原四路徑漏此路)
                    if (!d.empty()) { SetWindowTextW(g_expFolder, d.c_str());
                        if (g_batchFolder) SetWindowTextW(g_batchFolder, d.c_str());
                        regPutString(L"export_directory", d); } }
            }
            else if (id == 291) quickSave();
            else if (id == 292) dragResultOut();
            else if (id >= 241 && id <= 245) { // 背景移除工具列
                if (id == 241) { // Undo 逐筆 toggle（證據）
                    if (g_bgUndoList.empty()) bgStatus(L"沒有可復原的擦除");
                    else {
                        int shape = g_bgUndoList.back(); g_bgUndoList.pop_back();
                        if (shape >= 0 && shape < (int)g_bgBits.size()) g_bgBits[shape] = !g_bgBits[shape];
                        g_bgRedoList.push_front(shape);
                        applyBackgroundState(); updatePaletteButtons(); bgStatus(L"已復原擦除");
                        InvalidateRect(hwnd, nullptr, FALSE);
                    }
                } else if (id == 242) { // Redo
                    if (g_bgRedoList.empty()) bgStatus(L"沒有可重做的擦除");
                    else {
                        int shape = g_bgRedoList.front(); g_bgRedoList.pop_front();
                        if (shape >= 0 && shape < (int)g_bgBits.size()) g_bgBits[shape] = !g_bgBits[shape];
                        g_bgUndoList.push_back(shape);
                        applyBackgroundState(); updatePaletteButtons(); bgStatus(L"已重做擦除");
                        InvalidateRect(hwnd, nullptr, FALSE);
                    }
                } else if (id == 243) { // Revert（GUI 序列查不到，推定：undo 至空再 reset）
                    bool any = false;
                    for (char b : g_bgBits) if (b) any = true;
                    if (any || !g_bgUndoList.empty()) {
                        while (!g_bgUndoList.empty()) {
                            int shape = g_bgUndoList.back(); g_bgUndoList.pop_back();
                            if (shape >= 0 && shape < (int)g_bgBits.size()) g_bgBits[shape] = !g_bgBits[shape];
                        }
                        bgResetList(); g_bgRedoList.clear();
                        applyBackgroundState(); updatePaletteButtons(); bgStatus(L"已還原手動擦除");
                        InvalidateRect(hwnd, nullptr, FALSE);
                    } else bgStatus(L"尚無手動擦除可還原");
                } else { // Pan / Erase
                    g_bgTool = id == 244 ? 0 : 1;
                    SendMessageW(g_bgToolBtn[3], BM_SETCHECK, g_bgTool == 0 ? BST_CHECKED : BST_UNCHECKED, 0);
                    SendMessageW(g_bgToolBtn[4], BM_SETCHECK, g_bgTool == 1 ? BST_CHECKED : BST_UNCHECKED, 0);
                    bgStatus(g_bgTool == 0 ? L"平移：拖曳左邊預覽"
                                           : L"擦除：點選左邊要標為背景的形狀");
                }
            }
            else if (id == IDC_RMBG || id == 246) {
                g_removeBg = SendMessageW((HWND)lp, BM_GETCHECK, 0, 0) == BST_CHECKED;
                syncRmbgChecks();
                applyBackgroundState();
                InvalidateRect(hwnd, nullptr, FALSE);
            }
            return 0;
        }
        case WM_NOTIFY: { // audit8 QSlider#zoom_slider stylesheet 自繪（水平滑桿無規則，維持原生）
            auto* nm = (NMHDR*)lp;
            if (nm->hwndFrom == g_zoomSlider && nm->code == NM_CUSTOMDRAW) {
                auto* cd = (NMCUSTOMDRAW*)lp;
                if (cd->dwDrawStage == CDDS_PREPAINT) return CDRF_NOTIFYITEMDRAW;
                if (cd->dwDrawStage == CDDS_ITEMPREPAINT) {
                    Graphics g(cd->hdc); g.SetSmoothingMode(SmoothingModeAntiAlias);
                    RECT cr; GetClientRect(g_zoomSlider, &cr);
                    if (cd->dwItemSpec == TBCD_CHANNEL) { // groove width3 border#999 漸層
                        float gx = (cr.right - 5) / 2.0f;
                        // audit18A groove margin4+上下3=y7高-14,漸層垂直(x2:0,y2:1),同zoomProc
                        LinearGradientBrush gb(RectF(gx, 7, 5, (float)cr.bottom - 14),
                            Color(255,177,177,177), Color(255,196,196,196), LinearGradientModeVertical);
                        g.FillRectangle(&gb, RectF(gx, 7, 5, (float)cr.bottom - 14));
                        Pen ge(Color(255,153,153,153));
                        g.DrawRectangle(&ge, RectF(gx + 0.5f, 7.5f, 4, (float)cr.bottom - 15));
                        return CDRF_SKIPDEFAULT;
                    }
                    if (cd->dwItemSpec == TBCD_THUMB) { // handle radius6 對角漸層
                        RECT tr; SendMessageW(g_zoomSlider, TBM_GETTHUMBRECT, 0, (LPARAM)&tr);
                        POINT pt; GetCursorPos(&pt); ScreenToClient(g_zoomSlider, &pt);
                        bool hov = GetPropW(g_zoomSlider, L"audit8hot") && PtInRect(&tr, pt);
                        bool prs = (GetKeyState(VK_LBUTTON) & 0x8000) && PtInRect(&tr, pt);
                        float hh = 16.0f; // audit18A content高14/12+border=總高恆16,寬21同zoomProc
                        float cy = (tr.top + tr.bottom) / 2.0f;
                        float gx2 = (cr.right - 5) / 2.0f;
                        RectF hr(gx2 - 8, cy - hh / 2, 21, hh);
                        LinearGradientBrush hb(hr, Color(255,180,180,180), Color(255,143,143,143),
                                               LinearGradientModeForwardDiagonal);
                        Pen he(hov && !prs ? Color(255,255,165,0) : Color(255,92,92,92),
                               hov && !prs ? 2.0f : 1.0f);
                        { float bw2 = hov && !prs ? 2.0f : 1.0f; // audit18A pen內縮
                          fillRoundRect(g, RectF(hr.X + bw2/2, hr.Y + bw2/2, hr.Width - bw2, hr.Height - bw2), 6, &hb, &he); }
                        return CDRF_SKIPDEFAULT;
                    }
                }
            }
            return 0;
        }
        case WM_HSCROLL: { // audit14B 僅trackbar:編輯框/清單捲動不得觸發重算
            if (g_busy || g_batchRunning) return 0; // audit17B Working白名單漏HSCROLL:隱藏滑桿鍵盤/泵訊息可觸發重算
            HWND sc = (HWND)lp; bool isSlider = false;
            for (int i = 0; i < 5; ++i) if (sc == g_slider[i]) isSlider = true;
            if (sc == g_advColors || sc == g_advComplexity || sc == g_advMinPix ||
                sc == g_advSmooth || sc == g_advNodes) isSlider = true;
            if (!isSlider) return 0;
            updateValueLabels();
            if (g_mode == MODE_ADVANCED) advChanged();
            else SetTimer(hwnd, 1, 250, nullptr);
            return 0; }
        case WM_VSCROLL: {
            if ((HWND)lp != g_zoomSlider) return 0; // audit14B 批次紀錄捲軸不得改zoom
            int pos = (int)SendMessageW(g_zoomSlider, TBM_GETPOS, 0, 0);
            g_zoom = std::exp(pos / 300.0 * 4.787491742782046 - 1.6094379124341003); // 證據對數映射 0.2-24x
            InvalidateRect(hwnd, nullptr, FALSE);
            return 0;
        }
        case WM_MOUSEWHEEL: {
            int delta = GET_WHEEL_DELTA_WPARAM(wp);
            {
                POINT pt{GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
                ScreenToClient(hwnd, &pt);
                RECT rc3; GetClientRect(hwnd, &rc3);
                // audit18B Qt angleDelta比例捲動(120=一格):高解析滾輪小delta累積,原固定60/28使小delta亦跳整格
                static int wheelAccumPanel = 0, wheelAccumPal = 0;
                if (g_batchLog && IsWindowVisible(g_batchLog)) { // audit18B 游標在批次紀錄上滾輪捲紀錄(QTextEdit語意),原捲整個側欄頁
                    RECT lr; GetWindowRect(g_batchLog, &lr);
                    POINT sp{GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
                    if (PtInRect(&lr, sp)) {
                        static int wheelAccumLog = 0; wheelAccumLog += delta;
                        int lines = wheelAccumLog / 40; wheelAccumLog -= lines * 40; // 120=3行(Qt預設)
                        if (lines) SendMessageW(g_batchLog, EM_LINESCROLL, 0, -lines);
                        return 0;
                    }
                }
                if (g_page == 3 && g_extra == 1 && pt.x >= rc3.right - kPanelW &&
                    pt.y >= kPalListY - g_scrollY && pt.y < kPalListY - g_scrollY + kPalListH) {
                    wheelAccumPal += delta; int amt = wheelAccumPal * 28 / 120; wheelAccumPal -= amt * 120 / 28;
                    if (amt) { g_palListScroll = std::max(0, g_palListScroll - amt); InvalidateRect(hwnd, nullptr, FALSE); }
                    return 0;
                }
                bool scrollable = !(g_page == 3 && g_extra == 6) && !g_helpVisible;
                if (pt.x >= rc3.right - kPanelW && !scrollable) return 0; // audit8B Working/Help側欄滾輪不縮放預覽
                if (scrollable && pt.x >= rc3.right - kPanelW) {
                    wheelAccumPanel += delta; int amt = wheelAccumPanel * 60 / 120; wheelAccumPanel -= amt * 120 / 60;
                    if (amt) { g_scrollY = std::max(0, g_scrollY - amt); refreshLayout(); } // 依內容高度夾制捲動範圍
                    return 0;
                }
            }
            { // 證據：slider += angleDelta/12（對數映射），以游標為縮放錨點
                POINT pt{GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
                ScreenToClient(hwnd, &pt);
                RECT rc3; GetClientRect(hwnd, &rc3);
                double pw = rc3.right - kPanelW, ph = rc3.bottom - 24;
                static int wheelAccumZoom = 0; wheelAccumZoom += delta; // audit18B slider+=angleDelta/12:餘數累積,高解析滾輪delta<12原永不縮放
                int pos = (int)SendMessageW(g_zoomSlider, TBM_GETPOS, 0, 0) + wheelAccumZoom / 12;
                wheelAccumZoom -= (wheelAccumZoom / 12) * 12;
                pos = std::max(0, std::min(300, pos));
                double oldZoom = g_zoom;
                g_zoom = std::exp(pos / 300.0 * 4.787491742782046 - 1.6094379124341003);
                if (oldZoom > 0 && g_hasImage) {
                    double cx = pw / 2, cy = ph / 2, k = g_zoom / oldZoom;
                    g_panX = (pt.x - cx) - ((pt.x - cx) - g_panX) * k;
                    g_panY = (pt.y - cy) - ((pt.y - cy) - g_panY) * k;
                }
                SendMessageW(g_zoomSlider, TBM_SETPOS, TRUE, pos);
            }
            InvalidateRect(hwnd, nullptr, FALSE);
            return 0;
        }
        case WM_LBUTTONDOWN:
            { RECT rc2; GetClientRect(hwnd, &rc2);
            if (g_helpVisible && GET_X_LPARAM(lp) >= rc2.right - kPanelW) return 0; // audit8B Help覆蓋側欄不可點穿調色盤/色票
            if (g_page == 3 && g_extra == 1) {
                int mx = GET_X_LPARAM(lp), my = GET_Y_LPARAM(lp);
                int lx = mx - (rc2.right - kPanelW);
                if (mx >= rc2.right - kPanelW) {
                    // Custom 色票格：單擊選取、再點取消（證據）
                    if (lx >= kPalGridX && lx < kPalGridX + 210 &&
                        my + g_scrollY >= kPalGridY && my + g_scrollY < kPalGridY + 78) {
                        int col = std::min(7, (lx - kPalGridX) / 26);
                        int row = (my + g_scrollY - kPalGridY) / 26;
                        selectPaletteColor(col + row * 8);
                        return 0;
                    }
                    // Palette List：audit5 單擊套用、雙擊前進（絕對證據）
                    if (lx >= kPalListX - 4 && lx < kPalListX + 260 &&
                        my + g_scrollY >= kPalListY && my + g_scrollY < kPalListY + kPalListH) {
                        int row = palListRowAt(my + g_scrollY - kPalListY + g_palListScroll);
                        if (row >= 0 && row < (int)g_palList.size()) applyPaletteListEntry(row);
                        return 0;
                    }
                } else if (g_palSel >= 0 && !(GetKeyState(VK_SHIFT) & 0x8000)) {
                    return 0; // 滴管模式：點擊確認（hover 已即時改色），不平移;audit18B Shift恆暫切Pan(help絕對證據)落入下方平移
                }
            }
            if (g_page == 3 && g_extra == 0) {
                int mx = GET_X_LPARAM(lp), my = GET_Y_LPARAM(lp);
                int lx = mx - (rc2.right - kPanelW);
                // quick-color 色票 28x26、間距3
                if (mx >= rc2.right - kPanelW && my + g_scrollY >= kQuickY && my + g_scrollY < kQuickY + 53 &&
                    lx >= kQuickX && lx < kQuickX + 4 * 31) { // gui-fix:4x2色票
                    int idx = (lx - kQuickX) / 31 + ((my + g_scrollY - kQuickY) / 27) * 4;
                    if (idx >= 0 && idx < 8 && (lx - kQuickX) % 31 < 28 &&
                        (my + g_scrollY - kQuickY) % 27 < 26) {
                        g_flattenColor = kQuickColors[idx];
                        g_flattenMode = 2;
                        for (int i = 0; i < 3; ++i)
                            SendMessageW(g_transBtn[i], BM_SETCHECK, i == 2 ? BST_CHECKED : BST_UNCHECKED, 0);
                        updateFlatHexLabel(); // gui-fix
                        g_transHover = -1; rebuildHoverBitmap();
                        InvalidateRect(hwnd, nullptr, FALSE);
                        runVectorize();
                        return 0;
                    }
                }
                if (g_flatEye && !(GetKeyState(VK_SHIFT) & 0x8000) && mx < rc2.right - kPanelW) { // audit18B Shift暫切Pan不取色(help絕對證據)
                    int ix, iy;
                    if (previewToImage(mx, my, ix, iy)) {
                        vec::Color sample = g_image.at(ix, iy);
                        sample.a = 255;
                        g_flattenColor = sample;
                        g_flattenMode = 2;
                        for (int i = 0; i < 3; ++i)
                            SendMessageW(g_transBtn[i], BM_SETCHECK, i == 2 ? BST_CHECKED : BST_UNCHECKED, 0);
                        updateFlatHexLabel(); // gui-fix
                        runVectorize();
                    }
                    return 0;
                }
            }
            if (g_page == 3 && g_extra == 4 && g_bgTool == 1 && !(GetKeyState(VK_SHIFT) & 0x8000) &&
                GET_X_LPARAM(lp) < rc2.right - kPanelW) {
                // Erase：audit5 逐 shape 查 pixelShapeId（環驗證/鄰近搜尋未做，標推定）
                int ix, iy;
                if (!g_hasResult) bgStatus(L"尚無向量結果可擦除");
                else if (previewToImage(GET_X_LPARAM(lp), GET_Y_LPARAM(lp), ix, iy)) {
                    size_t idx = (size_t)iy * g_image.width + ix;
                    int shape = idx < g_result.pixelShapeId.size() ? g_result.pixelShapeId[idx] : -1;
                    if (shape < 0) bgStatus(L"該處為透明/已清除，無形狀可擦除");
                    else {
                        bool was = shape < (int)g_bgBits.size() && g_bgBits[shape];
                        bgToggleShape(shape, true, true);
                        applyBackgroundState(); updatePaletteButtons(); // audit7B Bg Undo enable同步
                        wchar_t buf[128];
                        if (was) bgStatus(L"已還原該形狀（取消背景標記）");
                        else {
                            int cnt = 0; for (char b : g_bgBits) if (b) cnt++;
                            wsprintfW(buf, L"已標為背景：形狀 #%d（共 %d 個）", shape, cnt);
                            bgStatus(buf);
                        }
                        InvalidateRect(hwnd, nullptr, FALSE);
                    }
                }
                return 0;
            }
            if (g_page == 3 && g_extra == 3 && g_segTool != TOOL_PAN && !(GetKeyState(VK_SHIFT) & 0x8000) &&
                GET_X_LPARAM(lp) < rc2.right - kPanelW) {
                segClick(GET_X_LPARAM(lp), GET_Y_LPARAM(lp));
                SetCapture(hwnd);
            } else if (GET_X_LPARAM(lp) < rc2.right - kPanelW) {
                g_dragging = true;
                g_dragStart = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
                g_panStartX = g_panX; g_panStartY = g_panY;
                SetCapture(hwnd);
            } }
            return 0;
        case WM_LBUTTONDBLCLK: {
            // audit19B 首擊套用新列即進Working(extra6),原雙擊因extra!=1被吞不前進;
            // cellDoubleClicked->processNextPress絕對證據:Working中雙擊改設完成目的地
            if (!g_helpVisible && g_page == 3 &&
                (g_extra == 1 || (g_busy && g_extra == 6 && g_prevExtra == 1))) { // audit8B
                RECT rc2; GetClientRect(hwnd, &rc2);
                int mx = GET_X_LPARAM(lp), my = GET_Y_LPARAM(lp);
                int lx = mx - (rc2.right - kPanelW);
                if (lx >= kPalListX - 4 && lx < kPalListX + 260 &&
                    my + g_scrollY >= kPalListY && my + g_scrollY < kPalListY + kPalListH) {
                    int row = palListRowAt(my + g_scrollY - kPalListY + g_palListScroll);
                    if (row >= 0 && row < (int)g_palList.size()) {
                        if (g_busy && row != g_palListSel) return 0; // audit19B Working中僅認首擊已套用列的第二擊
                        if (!g_busy && row != g_palListSel && !applyPaletteListEntry(row)) return 0; // audit10B 拒絕覆寫不前進(cellDoubleClicked->processNextPress僅套用後)
                        g_palSel = -1; updatePaletteButtons(); // audit13B leavingPaletteWizardPage
                        if (g_busy) { // audit19B 完成後依來源前進(取消仍回調色盤頁,finishWork語意)
                            if (g_paletteFrom == 8) { g_advPage = 0; goAfterWork(2, -1, g_step); }
                            else if (g_paletteFrom == 9) goAfterWork(3, 8, g_step);
                            else goAfterWork(2, -1, g_paletteFrom == 4 ? 4 : 3);
                        } else {
                            if (g_paletteFrom == 8) { g_page = 2; g_advPage = 0; } // audit8B
                            else if (g_paletteFrom == 9) { g_page = 3; g_extra = 8; }
                            else { g_page = 2; g_step = g_paletteFrom == 4 ? 4 : 3; }
                            refreshLayout(); // audit7B 雙擊前進依來源
                        }
                    }
                }
            }
            return 0;
        }
        case WM_MOUSEMOVE:
            if (g_page == 3 && g_extra == 0 && !g_dragging) {
                RECT rc2; GetClientRect(hwnd, &rc2);
                int mx = GET_X_LPARAM(lp), my = GET_Y_LPARAM(lp);
                int lx = mx - (rc2.right - kPanelW);
                int hov = -1;
                vec::Color hovColor = g_flattenColor;
                if (mx >= rc2.right - kPanelW && my + g_scrollY >= kQuickY && my + g_scrollY < kQuickY + 53 &&
                    lx >= kQuickX && lx < kQuickX + 4 * 31) { // gui-fix:4x2色票
                    int idx = (lx - kQuickX) / 31 + ((my + g_scrollY - kQuickY) / 27) * 4;
                    if (idx >= 0 && idx < 8 && (lx - kQuickX) % 31 < 28 &&
                        (my + g_scrollY - kQuickY) % 27 < 26) {
                        hov = 2; hovColor = kQuickColors[idx];
                    }
                }
                if (hov != g_transHover || (hov == 2 && !(hovColor == g_transHoverColor))) {
                    g_transHover = hov; g_transHoverColor = hovColor;
                    rebuildHoverBitmap();
                    InvalidateRect(hwnd, nullptr, FALSE);
                }
            }
            if (g_page == 3 && g_extra == 1 && !g_painting && !g_dragging) {
                RECT rc2; GetClientRect(hwnd, &rc2);
                int mx = GET_X_LPARAM(lp), my = GET_Y_LPARAM(lp);
                int lx = mx - (rc2.right - kPanelW);
                if (mx >= rc2.right - kPanelW) {
                    int hov = -1, listHov = -1;
                    if (lx >= kPalGridX && lx < kPalGridX + 210 &&
                        my + g_scrollY >= kPalGridY && my + g_scrollY < kPalGridY + 78) {
                        int col = std::min(7, (lx - kPalGridX) / 26);
                        hov = col + ((my + g_scrollY - kPalGridY) / 26) * 8;
                        if (hov >= (int)g_customPalette.size()) hov = -1;
                    }
                    if (lx >= kPalListX - 4 && lx < kPalListX + 260 &&
                        my + g_scrollY >= kPalListY && my + g_scrollY < kPalListY + kPalListH) {
                        listHov = palListRowAt(my + g_scrollY - kPalListY + g_palListScroll);
                        if (listHov >= (int)g_palList.size()) listHov = -1;
                    }
                    if (hov != g_palHover || listHov != g_palListHover) {
                        g_palHover = hov; g_palListHover = listHov;
                        InvalidateRect(hwnd, nullptr, FALSE);
                    }
                    return 0;
                }
                if (g_palSel >= 0) {
                    // 滴管：hover 影像即時改色；Ctrl 為 running average（計數夾24，證據）
                    int ix, iy;
                    if (previewToImage(mx, my, ix, iy)) {
                        vec::Color sample = g_image.at(ix, iy);
                        if (wp & MK_CONTROL) {
                            int n = std::min(g_eyeAvgCount, 24);
                            vec::Color cur = g_customPalette[g_palSel];
                            auto avg = [&](uint8_t a, uint8_t b) {
                                return (uint8_t)std::lround((a * (double)n + b) / (n + 1));
                            };
                            setCustomColor(g_palSel, {avg(cur.r, sample.r), avg(cur.g, sample.g),
                                                      avg(cur.b, sample.b), avg(cur.a, sample.a)});
                            g_eyeAvgCount = n + 1;
                        } else {
                            setCustomColor(g_palSel, sample);
                            g_eyeAvgCount = 1;
                        }
                    }
                    return 0;
                }
            }
            if (g_painting) {
                int ix, iy;
                if (previewToImage(GET_X_LPARAM(lp), GET_Y_LPARAM(lp), ix, iy)) {
                    // audit17B 快速拖曳逐點塗有間隙:沿上次點線性插值連續筆觸
                    bool changed = false;
                    int steps = std::max(abs(ix - g_paintLastX), abs(iy - g_paintLastY));
                    for (int si = 0; si <= steps; ++si) {
                        int px = steps ? g_paintLastX + (ix - g_paintLastX) * si / steps : ix;
                        int py = steps ? g_paintLastY + (iy - g_paintLastY) * si / steps : iy;
                        if (pencilPaint(px, py)) changed = true;
                    }
                    g_paintLastX = ix; g_paintLastY = iy;
                    if (changed) {
                        if (!g_paintUndoPushed) pushUndoSnapshot(); // audit16B 拖曳中首次改色入undo
                        updateLabelBitmap(); InvalidateRect(hwnd, nullptr, FALSE);
                    }
                }
            } else if (g_dragging) {
                g_panX = g_panStartX + (GET_X_LPARAM(lp) - g_dragStart.x);
                g_panY = g_panStartY + (GET_Y_LPARAM(lp) - g_dragStart.y);
                InvalidateRect(hwnd, nullptr, FALSE);
            }
            return 0;
        case WM_LBUTTONUP:
            if (g_painting) { g_painting = false; segStatus(L"鉛筆塗抹完成");
                if (g_paintUndoPushed) afterSegEdit(); } // audit19B 未實際改色不得進Working重建(同floodRelabel無變化不重算)
            g_dragging = false;
            ReleaseCapture();
            return 0;
        case WM_APP_PROGRESS: {
            int pct = (int)wp;
            const char* phase = (const char*)lp;
            if (g_workBar1) setWorkBar(0, pct);
            { wchar_t t[96]; wsprintfW(t, L"點陣圖轉向量圖 — %d%%", pct);
              SetWindowTextW(hwnd, t); }
            if (g_workStage && phase) {
                const wchar_t* names = L"處理中";
                if (!strcmp(phase, "palette")) names = L"階段：分析影像顏色";
                else if (!strcmp(phase, "segmentation")) names = L"階段：分割影像";
                else if (!strcmp(phase, "smoothing")) names = L"階段：平滑結果";
                else if (!strcmp(phase, "fitting")) names = L"階段：減少節點";
                else if (!strcmp(phase, "assemble")) names = L"階段：組裝路徑";
                else if (!strcmp(phase, "done")) names = L"階段：完成";
                else if (!strcmp(phase, "oom")) names = L"記憶體不足，工作已中止";
                if (!g_userCancel) SetWindowTextW(g_workStage, names);
            }
            return 0;
        }
        case WM_APP_DONE: // audit16B 進度標題結束還原圖片名(原每次工作後標題遺失檔名)
            SetWindowTextW(hwnd, g_hasImage && !g_imageName.empty()
                ? (L"點陣圖轉向量圖 — " + g_imageName).c_str() : L"點陣圖轉向量圖");
            finishWork((WorkDone*)lp);
            return 0;
        case WM_CLIPBOARDUPDATE:
            updateClipboardPreview(); // audit8
            return 0;
        case WM_CAPTURECHANGED:
        case WM_CANCELMODE:
            if (g_painting) { g_painting = false; if (g_paintUndoPushed) afterSegEdit(); } // audit19B 同上
            g_dragging = false;
            return 0;
        case WM_ACTIVATEAPP: // audit16B Alt-Tab失焦收不到keyup/mouseup:held狀態須彈回,
            // 原B/V圖層、Compare、繪製/平移殘留至下次按鍵(press-and-hold snap back證據)
            if (!wp) {
                if (g_keyLayerHeld) { g_keyLayerHeld = 0; g_view = g_keyLayerBaseView;
                    g_showSeg = g_keyLayerBaseSeg; }
                g_compareHeld = false; g_suppressLayerCmd = false;
                if (g_painting) { g_painting = false; if (g_paintUndoPushed) afterSegEdit(); } // audit19B 同上
                g_dragging = false;
                refreshLayout();
            }
            return 0;
        case WM_SETCURSOR: {
            if ((HWND)wp == hwnd && LOWORD(lp) == HTCLIENT) {
                POINT pt; GetCursorPos(&pt); ScreenToClient(hwnd, &pt);
                RECT rc3; GetClientRect(hwnd, &rc3);
                if (pt.x < rc3.right - kPanelW && g_hasImage) {
                    bool cross = (g_page == 3 && ((g_extra == 3 && g_segTool != TOOL_PAN) ||
                                 (g_extra == 4 && g_bgTool == 1) || g_palSel >= 0 || g_flatEye));
                    SetCursor(LoadCursorW(nullptr, cross ? IDC_CROSS : IDC_HAND));
                    return TRUE;
                }
            }
            break;
        }
        case WM_TIMER:
            if (wp == 2) { KillTimer(hwnd, 2); g_expSavedVisible = false; if (g_expSaved) ShowWindow(g_expSaved, SW_HIDE); return 0; } // audit8B
            if (wp != 1) return 0; // audit14B 未知timer不得觸發重算
            KillTimer(hwnd, 1);
            if (!g_batchRunning && !g_busy) runVectorize(); // audit20B debounce期間已啟動的工作已讀入新值(HSCROLL於Working被擋,無新變更遺失);原排pending使取消後仍重跑;同audit8B批次
            return 0;
        case WM_DROPFILES: {
            HDROP drop = (HDROP)wp;
            if (g_busy || g_batchRunning) { DragFinish(drop); return 0; }
            g_helpVisible = false; // audit8B 拖放載入/加批次時關Help,不留在新頁上
            if (g_page == 3 && g_extra == 2) { // 批次頁多檔拖入（證據 addImageFilenames）
                UINT cnt = DragQueryFileW(drop, 0xFFFFFFFF, nullptr, 0);
                std::vector<std::wstring> files;
                for (UINT i = 0; i < cnt; ++i) {
                    UINT len = DragQueryFileW(drop, i, nullptr, 0);
                    std::vector<wchar_t> buf(len + 1, 0);
                    DragQueryFileW(drop, i, buf.data(), len + 1);
                    files.push_back(buf.data());
                }
                batchAddFiles(files);
                DragFinish(drop);
                return 0;
            }
            UINT dropCnt = DragQueryFileW(drop, 0xFFFFFFFF, nullptr, 0);
            if (dropCnt > 1) { // audit9B 多檔拖入(add these images複數證據):進批次清單,不只取第一檔
                if (g_page != 0 && MessageBoxW(hwnd, L"圖片只能在起始頁加入。\n要回到起始頁並加入這些圖片嗎？",
                        L"加入圖片", MB_YESNO | MB_ICONQUESTION) != IDYES) { DragFinish(drop); return 0; }
                std::vector<std::wstring> files;
                for (UINT i = 0; i < dropCnt; ++i) {
                    UINT len = DragQueryFileW(drop, i, nullptr, 0);
                    std::vector<wchar_t> buf(len + 1, 0);
                    DragQueryFileW(drop, i, buf.data(), len + 1);
                    files.push_back(buf.data());
                }
                int svPage = g_page, svExtra = g_extra, svStep = g_step, svBatch = g_batchPage;
                g_page = 3; g_extra = 2; g_batchPage = 0;
                // audit16B 全數加入失敗還原原頁(原先跳批次頁才驗證,失敗也遺留批次頁)
                if (batchAddFiles(files) >= (int)files.size()) {
                    g_page = svPage; g_extra = svExtra; g_step = svStep; g_batchPage = svBatch; }
                refreshLayout(); DragFinish(drop); return 0;
            }
            UINT flen = DragQueryFileW(drop, 0, nullptr, 0); // audit20B 長路徑動態緩衝(多檔路徑已動態,單檔漏)
            std::vector<wchar_t> fbuf(flen + 1, 0);
            if (flen && DragQueryFileW(drop, 0, fbuf.data(), flen + 1)) { std::wstring file = fbuf.data();
                if (g_page != 0) { // 證據 Images may only be added on the start page
                    if (MessageBoxW(hwnd, L"圖片只能在起始頁加入。\n要回到起始頁並加入這張圖片嗎？",
                                    L"加入圖片", MB_YESNO | MB_ICONQUESTION) != IDYES) {
                        DragFinish(drop); return 0;
                    }
                }
                int svPage = g_page, svExtra = g_extra, svStep = g_step;
                if (g_page != 0) { g_page = 0; g_step = 0; }
                if (loadImage(file)) goAfterWork(1, -1, g_step);
                else { g_page = svPage; g_extra = svExtra; g_step = svStep; } // audit16B 載入失敗/取消還原原頁
                refreshLayout();
            }
            DragFinish(drop);
            return 0;
        }
        case WM_DRAWITEM: {
            auto* di = (DRAWITEMSTRUCT*)lp;
            Graphics g(di->hDC);
            g.SetSmoothingMode(SmoothingModeAntiAlias);
            RECT r = di->rcItem;
            int cid0 = GetDlgCtrlID(di->hwndItem);
            // audit8 靜態自繪：CustomGroupBox / QProgressBar / Drag 標籤
            if (di->CtlType == ODT_STATIC) {
                wchar_t text[256] = {}; GetWindowTextW(di->hwndItem, text, 256);
                bool dis = (di->itemState & ODS_DISABLED) != 0;
                FontFamily ff(L"Microsoft JhengHei");
                if (std::find(g_advGroupTitleCtrls.begin(), g_advGroupTitleCtrls.end(),
                              di->hwndItem) != g_advGroupTitleCtrls.end()) {
                    LinearGradientBrush bg(RectF((float)r.left, (float)r.top, (float)(r.right-r.left), (float)(r.bottom-r.top)),
                        Color(255,240,240,240), Color(255,210,210,210), LinearGradientModeVertical);
                    Pen edge(Color(255,140,140,140));
                    fillRoundRect(g, RectF((float)r.left + 0.5f, (float)r.top + 0.5f, (float)(r.right-r.left-1), (float)(r.bottom-r.top-1)), 10, &bg, &edge); // audit18A CustomGroupBox border pen內縮(原左上裁半)
                    Font tf(&ff, 14, FontStyleRegular, UnitPixel);
                    RectF measure; g.MeasureString(text, -1, &tf, PointF(0,0), &measure);
                    SolidBrush plate(Color(255,240,240,240));
                    RectF pr((float)r.left + 11, (float)r.top - 1, measure.Width + 16, 20); // audit19A ::title寬=文字+padding7x2+border1x2(原少border)
                    fillRoundRect(g, RectF(pr.X + 0.5f, pr.Y + 0.5f, pr.Width - 1, pr.Height - 1), 5, &plate, &edge); // audit18A ::title border pen內縮
                    SolidBrush tb(dis ? Color(255,128,128,128) : Color(255,0,0,0));
                    g.DrawString(text, -1, &tf, PointF(pr.X + 8, pr.Y + 3), &tb); // audit19A 文字=border1+padding(7,2)
                } else if (di->hwndItem == g_workBar1 || di->hwndItem == g_workBar2) {
                    int pct = g_workPct[di->hwndItem == g_workBar2 ? 1 : 0];
                    SolidBrush bg(Color(255,245,245,245)); Pen edge(Color(255,140,140,140));
                    fillRoundRect(g, RectF((float)r.left + 0.5f, (float)r.top + 0.5f, (float)(r.right-r.left-1), (float)(r.bottom-r.top-1)), 3, &bg, &edge); // audit18A QProgressBar border pen內縮
                    float innerW = (float)(r.right - r.left - 4); // audit16A border1+padding1兩側內縮
                    float fillW = innerW * pct / 100.0f;
                    if (fillW > 2) { // audit12A QProgressBar::chunk width12px/margin0/radius2 分段(stylesheet絕對證據),綠漸層 stops 0/.3/.7/1
                        LinearGradientBrush chunk(RectF((float)r.left+2, (float)r.top+2, 12, (float)(r.bottom-r.top-4)), // audit16A padding1
                            Color(255,171,237,172), Color(255,171,237,172), LinearGradientModeVertical);
                        Color stops[4] = {Color(255,171,237,172), Color(255,40,210,43),
                                          Color(255,40,210,43), Color(255,171,237,172)};
                        float pos[4] = {0.0f, 0.3f, 0.7f, 1.0f};
                        chunk.SetInterpolationColors(stops, pos, 4);
                        Region clip(RectF((float)r.left+2, (float)r.top+2, fillW, (float)(r.bottom-r.top-4))); // audit16A
                        g.SetClip(&clip);
                        for (float cx = (float)r.left + 2; cx < r.left + 2 + fillW; cx += 12)
                            fillRoundRect(g, RectF(cx, (float)r.top+2, 12, (float)(r.bottom-r.top-4)), 2, &chunk, nullptr); // audit16A
                        g.ResetClip();
                    }
                    wchar_t pctText[16]; wsprintfW(pctText, L"%d%%", pct);
                    Font pf(&ff, 14, FontStyleRegular, UnitPixel);
                    SolidBrush pb(Color(255,0,0,0));
                    StringFormat sf; sf.SetAlignment(StringAlignmentCenter);
                    sf.SetLineAlignment(StringAlignmentCenter);
                    g.DrawString(pctText, -1, &pf,
                        RectF((float)r.left, (float)r.top, (float)(r.right-r.left), (float)(r.bottom-r.top)), &sf, &pb);
                } else { // Drag 標籤：border#8f8f91、padding-top56、自繪圖形
                    SolidBrush bg(Color(255,255,255,255)); Pen edge(Color(255,143,143,145));
                    g.FillRectangle(&bg, RectF((float)r.left, (float)r.top, (float)(r.right-r.left), (float)(r.bottom-r.top)));
                    g.DrawRectangle(&edge, RectF((float)r.left + 0.5f, (float)r.top + 0.5f, (float)(r.right-r.left-1), (float)(r.bottom-r.top-1))); // audit18A Drag QLabel border pen內縮
                    float cx = (r.left + r.right) / 2.0f;
                    Color ic = dis ? Color(255,180,180,180) : Color(255,90,90,90);
                    SolidBrush ib(ic);
                    g.FillRectangle(&ib, RectF(cx-16, (float)r.top+10, 32, 24)); // 圖片框
                    SolidBrush wb(Color(255,255,255,255));
                    g.FillEllipse(&wb, RectF(cx-6, (float)r.top+16, 12, 12));
                    Pen arrow(ic, 3);
                    g.DrawLine(&arrow, cx, (float)r.top+38, cx, (float)r.top+50);
                    g.DrawLine(&arrow, cx-6, (float)r.top+44, cx, (float)r.top+50);
                    g.DrawLine(&arrow, cx+6, (float)r.top+44, cx, (float)r.top+50);
                    Font df(&ff, 14, FontStyleRegular, UnitPixel);
                    SolidBrush db(dis ? Color(255,128,128,128) : Color(255,0,0,0));
                    StringFormat sf; sf.SetAlignment(StringAlignmentCenter);
                    g.DrawString(text, -1, &df, RectF((float)r.left, (float)r.top+57, (float)(r.right-r.left), 20), &sf, &db); // audit19A 內容頂=border1+padding-top56
                }
                return TRUE;
            }
            // audit8 小按鈕 stylesheet 自繪（高100 為 WizardButton）
            if (r.bottom - r.top < 100) { drawSmallButton(di->hDC, di->hwndItem, di->rcItem, di->itemState); return TRUE; }
            bool checked = SendMessageW(di->hwndItem, BM_GETCHECK, 0, 0) == BST_CHECKED;
            int recTypeId = g_recommendedType == 2 ? IDC_TYPE_PHOTO
                          : g_recommendedType == 1 ? IDC_TYPE_AA : IDC_TYPE_LOGO;
            // audit8 Recommended 動態：分類器 type/detail、決策樹 color mode；
            // Wizard Mode/Flatten 無 setter 證據，不標（移除 Basic/Medium 硬編碼）
            bool recommended = cid0 == recTypeId ||
                cid0 == IDC_DETAIL_LOW + g_recommendedDetail ||
                (g_recommendedColorMode >= 0 && cid0 == 271 + g_recommendedColorMode) ||
                (g_recommendedFlattenMode >= 0 && cid0 == 201 + g_recommendedFlattenMode); // audit15B setRecommendedFlattenImageMode證據,值未算不標
            bool pressed = (di->itemState & ODS_SELECTED) != 0;
            bool disabled = (di->itemState & ODS_DISABLED) != 0;
            bool hot = ctrlHot(di->hwndItem, di->itemState), foc = (di->itemState & ODS_FOCUS) != 0;
            RectF fr((float)r.left, (float)r.top, (float)(r.right-r.left-1), (float)(r.bottom-r.top-1));
            // WizardButton [selected] 綠調；:checked 橘與 selected 優先序無證據，不套橘
            int shift = drawButtonFace(g, fr, 10, false, pressed, hot, foc, disabled,
                                       checked, recommended);
            // 圖示框 104x92
            RectF icon(fr.X+1+shift, fr.Y+4+shift, 104, 92); // frame margins1、高100置中；pressed 位移
            SolidBrush iconBg(Color(255,255,255,255));
            GraphicsPath ip; // audit20A icon QLabel border1在104x92 box內:pen內縮0.5(原置中溢出0.5)
            ip.AddArc(icon.X+0.5f, icon.Y+0.5f, 20.f, 20.f, 180, 90);
            ip.AddArc(icon.X+icon.Width-20.5f, icon.Y+0.5f, 20.f, 20.f, 270, 90);
            ip.AddArc(icon.X+icon.Width-20.5f, icon.Y+icon.Height-20.5f, 20.f, 20.f, 0, 90);
            ip.AddArc(icon.X+0.5f, icon.Y+icon.Height-20.5f, 20.f, 20.f, 90, 90);
            ip.CloseFigure();
            g.FillPath(&iconBg, &ip);
            Pen iconEdge(Color(255,143,143,145));
            g.DrawPath(&iconEdge, &ip);
            // 自製圖示（依按鈕 id 繪製類似元素，不用原廠圖）
            {
                int cid = GetDlgCtrlID(di->hwndItem);
                float cx = icon.X + 52, cy = icon.Y + 46;
                auto ellipse = [&](float x,float y,float w,float h,Color c){ SolidBrush b(c); g.FillEllipse(&b, RectF(x,y,w,h)); };
                auto rect = [&](float x,float y,float w,float h,Color c){ SolidBrush b(c); g.FillRectangle(&b, RectF(x,y,w,h)); };
                auto line = [&](float x1,float y1,float x2,float y2,Color c,float wd=4){ Pen pn(c,wd); g.DrawLine(&pn, PointF(x1,y1), PointF(x2,y2)); };
                if (cid == 221) { // audit10 Add Images:資料夾+加號(自繪)
                    rect(cx-36,cy-22,72,48,Color(255,240,200,90));
                    rect(cx-36,cy-30,34,12,Color(255,240,200,90));
                    rect(cx-36,cy-12,72,38,Color(255,120,180,220));
                    line(cx+22,cy+8,cx+22,cy+32,Color(255,40,160,40),6);
                    line(cx+10,cy+20,cx+34,cy+20,Color(255,40,160,40),6);
                } else if (cid == IDC_LOAD_IMPORT || cid == 228) { // 資料夾
                    rect(cx-36,cy-22,72,48,Color(255,240,200,90));
                    rect(cx-36,cy-30,34,12,Color(255,240,200,90));
                    rect(cx-36,cy-12,72,38,Color(255,120,180,220));
                } else if (cid == IDC_LOAD_PASTE) { // 剪貼簿預覽（audit8 證據見 updateClipboardPreview）
                    rect(cx-26,cy-34,52,68,Color(255,200,200,200));
                    rect(cx-20,cy-26,40,54,Color(255,255,255,255));
                    ellipse(cx-8,cy-40,16,12,Color(255,140,140,140));
                    FontFamily ff(L"Microsoft JhengHei");
                    Font cf(&ff, 12, FontStyleRegular, UnitPixel);
                    SolidBrush cb(Color(255,120,120,120));
                    StringFormat sf; sf.SetAlignment(StringAlignmentCenter);
                    if (g_clipState == 1 && g_clipThumb) { // 縮圖疊在剪貼簿圖上（Help 證據）
                        float tw = (float)g_clipThumb->GetWidth(), th = (float)g_clipThumb->GetHeight();
                        float sc = std::min(90.0f / tw, 58.0f / th);
                        if (sc > 1) sc = 1;
                        g.DrawImage(g_clipThumb, RectF(cx - tw*sc/2, cy - th*sc/2 + 2, tw*sc, th*sc));
                    } else if (g_clipState == 2) {
                        g.DrawString(L"圖片太大\n無法顯示", -1, &cf, RectF(cx-45,cy-14,90,36), &sf, &cb);
                    } else {
                        g.DrawString(L"剪貼簿\n沒有圖片", -1, &cf, RectF(cx-45,cy-14,90,36), &sf, &cb);
                    }
                } else if (cid == IDC_LOAD_BATCH) { // 齒輪
                    for (int k=0;k<3;++k){ float gx=cx-24+k*24, gy=cy+(k%2?14:-14);
                        ellipse(gx-14,gy-14,28,28,Color(255,150,150,150));
                        ellipse(gx-6,gy-6,12,12,Color(255,255,255,255)); }
                } else if (cid == IDC_MODE_AUTO) { // 綠色大按鈕
                    ellipse(cx-30,cy-28,60,56,Color(255,120,120,120));
                    ellipse(cx-28,cy-34,56,52,Color(255,60,200,60));
                    ellipse(cx-18,cy-30,24,16,Color(160,255,255,255));
                } else if (cid == IDC_MODE_BASIC) { // 流程方塊箭頭
                    Color bc(255,60,110,200);
                    rect(cx-34,cy-28,20,16,bc); rect(cx+14,cy-28,20,16,bc);
                    rect(cx-10,cy-6,20,16,bc); rect(cx-34,cy+16,20,16,bc); rect(cx+14,cy+16,20,16,bc);
                    line(cx-14,cy-20,cx+14,cy-20,Color(255,140,140,140),3);
                    line(cx,cy-12,cx,cy-6,Color(255,140,140,140),3);
                } else if (cid == IDC_MODE_ADV) { // 滑桿推桿
                    for (int k=0;k<4;++k){ float lx=cx-30+k*20;
                        line(lx,cy-30,lx,cy+30,Color(255,170,170,170),3);
                        rect(lx-7,cy-18+k*10,14,10,Color(255,240,240,240)); }
                } else if (cid == IDC_TYPE_PHOTO) { // gui-fix:自繪相機放大填滿圖示框(type_photo概念,不抄原廠圖)
                    rect(cx-40,cy-26,80,54,Color(255,70,70,70));
                    rect(cx-16,cy-36,32,12,Color(255,70,70,70));
                    ellipse(cx-20,cy-20,40,40,Color(255,60,140,220));
                    ellipse(cx-10,cy-10,20,20,Color(255,20,40,80));
                    ellipse(cx+24,cy-20,10,10,Color(255,240,220,120));
                } else if (cid == IDC_TYPE_AA || cid == IDC_TYPE_LOGO) {
                    // gui-fix:自繪藍色階梯曲線(type_logo_aa/type_logo概念,不抄原廠圖);
                    // AA階梯邊加半透明像素示意混合邊緣,LOGO銳邊
                    bool aa = cid == IDC_TYPE_AA;
                    // 左上小圖框
                    rect(cx-44,cy-40,22,20,Color(255,255,255,255));
                    { Pen fe(Color(255,120,120,120)); g.DrawRectangle(&fe, RectF(cx-44,cy-40,22,20)); }
                    { PointF m[3] = {{cx-41,cy-23},{cx-34,cy-33},{cx-26,cy-23}};
                      SolidBrush mb(Color(255,40,90,180)); g.FillPolygon(&mb, m, 3); }
                    // 階梯:由左下往右上,每階寬11高隨曲線
                    const int steps = 8;
                    for (int k = 0; k < steps; ++k) {
                        float sx = cx - 46 + k * 11.5f;
                        float sh = 8 + k * k * 1.15f; if (sh > 78) sh = 78;
                        rect(sx, cy + 42 - sh, 11.5f, sh, Color(255,20,80,180));
                        if (aa) rect(sx, cy + 42 - sh - 5, 11.5f, 5, Color(110,20,80,180));
                    }
                } else if (cid >= 201 && cid <= 203) {
                    // gui-fix:自繪棋盤格->灰箭頭->結果框(flatten_to_*概念,不抄原廠圖)
                    auto checker = [&](float bx, float by) {
                        for (int r2 = 0; r2 < 6; ++r2) for (int c2 = 0; c2 < 4; ++c2)
                            rect(bx + c2 * 8, by + r2 * 8, 8, 8,
                                 ((r2 + c2) % 2) ? Color(255,190,190,190) : Color(255,255,255,255));
                        Pen fe(Color(255,120,120,120));
                        g.DrawRectangle(&fe, RectF(bx, by, 32, 48));
                    };
                    checker(cx - 46, cy - 24);
                    { PointF ar[7] = {{cx-12,cy-6},{cx+2,cy-6},{cx+2,cy-13},{cx+16,cy},
                                      {cx+2,cy+13},{cx+2,cy+6},{cx-12,cy+6}};
                      SolidBrush ab(Color(255,110,110,110)); g.FillPolygon(&ab, ar, 7); }
                    if (cid == 201) checker(cx + 14, cy - 24);
                    else {
                        rect(cx + 14, cy - 24, 32, 48,
                             cid == 202 ? Color(255,255,255,255) : Color(255,0,0,0));
                        Pen fe(Color(255,120,120,120));
                        g.DrawRectangle(&fe, RectF(cx + 14, cy - 24, 32, 48));
                    }
                } else if (cid == 271) { // 兩種顏色（two_color 對應）
                    ellipse(cx-34,cy-26,52,52,Color(255,30,30,30));
                    ellipse(cx-2,cy-26,36,52,Color(255,255,255,255));
                } else if (cid == 272) { // 自訂顏色：固定色票格（fixed_palette 對應）
                    Color cols[6]={Color(255,230,60,60),Color(255,60,180,80),Color(255,60,120,230),
                                   Color(255,255,180,0),Color(255,150,80,200),Color(255,40,40,40)};
                    for (int k=0;k<6;++k) rect(cx-36+(k%3)*26,cy-24+(k/3)*28,22,24,cols[k]);
                } else if (cid == 273) { // 無限顏色：漸層（flexible_palette 對應）
                    for (int k=0;k<24;++k) rect(cx-36+k*3,cy-26,3,52,
                        Color(255,(BYTE)(255-k*9),(BYTE)(80+k*6),(BYTE)(40+k*8)));
                } else if (cid == 298) { // 另存新檔（save_as 對應，自繪磁片+箭頭）
                    rect(cx-30,cy-30,52,60,Color(255,60,110,200));
                    rect(cx-20,cy-30,32,20,Color(255,255,255,255));
                    line(cx+6,cy+22,cx+28,cy+22,Color(255,60,190,60),6);
                    line(cx+18,cy+12,cx+28,cy+22,Color(255,60,190,60),6);
                    line(cx+18,cy+32,cx+28,cy+22,Color(255,60,190,60),6);
                } else if (cid == IDC_DONE_REVIEW) { // 綠勾
                    ellipse(cx-32,cy-32,64,64,Color(255,60,190,60));
                    line(cx-16,cy,cx-4,cy+14,Color(255,255,255,255),7);
                    line(cx-4,cy+14,cx+18,cy-14,Color(255,255,255,255),7);
                } else if (cid == IDC_SAVE_SVG) { // 存檔磁片
                    rect(cx-28,cy-30,56,60,Color(255,60,110,200));
                    rect(cx-18,cy-30,36,22,Color(255,255,255,255));
                    rect(cx-18,cy+2,36,28,Color(255,255,255,255));
                } else if (cid >= IDC_DETAIL_LOW && cid <= IDC_DETAIL_HIGH) { // 細節階梯
                    int n = cid - IDC_DETAIL_LOW + 1;
                    for (int k=0;k<3;++k) rect(cx-30+k*22, cy+24-(k+1)*16, 18, (k+1)*16,
                        k < n ? Color(255,255,150,0) : Color(255,210,210,210));
                } else { // 通用調色盤
                    ellipse(cx-32,cy-28,64,56,Color(255,240,220,180));
                    ellipse(cx-22,cy-18,14,14,Color(255,230,60,60));
                    ellipse(cx-2,cy-22,14,14,Color(255,60,180,80));
                    ellipse(cx+14,cy-8,14,14,Color(255,60,120,230));
                    ellipse(cx-14,cy+4,14,14,Color(255,255,180,0));
                }
            }
            // 文字：標題+說明（按鈕文字以 \n 分隔）
            wchar_t text[256] = {};
            GetWindowTextW(di->hwndItem, text, 256);
            std::wstring all = text;
            size_t nl = all.find(L'\n');
            std::wstring title = nl == std::wstring::npos ? all : all.substr(0, nl);
            std::wstring desc = nl == std::wstring::npos ? L"" : all.substr(nl+1);
            FontFamily family(L"Microsoft JhengHei");
            // gui-fix:標題粗體(證據div bold 12px;繁中渲染推定14px對照截圖比例),說明bullet(證據ul/li)
            Font titleFont(&family, 14, FontStyleBold, UnitPixel);
            Font descFont(&family, 13, FontStyleRegular, UnitPixel);
            Font descBold(&family, 13, FontStyleBold, UnitPixel);
            Font descItal(&family, 13, FontStyleItalic, UnitPixel);
            SolidBrush tb(disabled ? Color(255,128,128,128) : Color(255,0,0,0)), db(disabled ? Color(255,128,128,128) : Color(255,0,0,0));
            SolidBrush darkRed(disabled ? Color(255,128,128,128) : Color(255,102,0,0)); // 證據#660000斜體強調
            float tx = fr.X + 1 + 104 + 5 + shift; // addSpacing5證據
            float textW = fr.Width - (tx - fr.X) - 8;
            g.DrawString(title.c_str(), -1, &titleFont, PointF(tx, fr.Y + 8 + shift), &tb);
            // bullet逐行繪製,長行依寬度換行(續行縮排對齊bullet後)
            float ly = fr.Y + 30 + shift;
            size_t pos = 0; int lineIdx = 0;
            while (pos <= desc.size() && !desc.empty()) {
                size_t nl2 = desc.find(L'\n', pos);
                std::wstring line = desc.substr(pos, nl2 == std::wstring::npos ? std::wstring::npos : nl2 - pos);
                bool boldLine = !disabled && ((cid0 == IDC_TYPE_AA && lineIdx == 0) ||
                    ((cid0 == 272 || cid0 == 273) && lineIdx == 2)); // 證據<b>Anti-aliased/Can/May reduce errors</b>
                bool redLine = cid0 == IDC_TYPE_AA && lineIdx == 1; // 證據<i><font color='#660000'>Most common
                Font* lf = redLine ? &descItal : boldLine ? &descBold : &descFont;
                SolidBrush* lb = redLine ? &darkRed : &db;
                // 換行:逐字量測
                std::wstring rest = line; bool firstSeg = true;
                while (!rest.empty() && ly < fr.Y + 76) {
                    float avail = textW - 14;
                    size_t fit = rest.size();
                    while (fit > 1) {
                        RectF m; g.MeasureString(rest.substr(0, fit).c_str(), -1, lf, PointF(0,0), &m);
                        if (m.Width <= avail) break;
                        --fit;
                    }
                    if (firstSeg) g.DrawString(L"\u2022", -1, lf, PointF(tx, ly), lb);
                    g.DrawString(rest.substr(0, fit).c_str(), -1, lf, PointF(tx + 14, ly), lb);
                    rest = rest.substr(fit); firstSeg = false; ly += 17;
                }
                if (nl2 == std::wstring::npos) break;
                pos = nl2 + 1; ++lineIdx;
            }
            if (checked || recommended) {
                Font recFont(&family, 13, FontStyleBold, UnitPixel); // 證據<b>Recommended</b>/<b>Selected</b>
                // 證據QLabel{color:#000066}/{#006600}:建議深藍左下/已選取綠右下(截圖對照位置)
                SolidBrush rb(disabled ? Color(255,128,128,128) : Color(255,0,102,0)), bb(disabled ? Color(255,128,128,128) : Color(255,0,0,102));
                if (recommended)
                    g.DrawString(L"建議", -1, &recFont, PointF(tx, fr.Y + 78 + shift), &bb);
                if (checked) {
                    StringFormat rf; rf.SetAlignment(StringAlignmentFar);
                    g.DrawString(L"已選取", -1, &recFont,
                                 RectF(tx, fr.Y + 78 + shift, textW, 18), &rf, &rb);
                }
            }
            return TRUE;
        }
        case WM_CTLCOLORSTATIC: {
            HDC hdc = (HDC)wp;
            SetBkMode(hdc, TRANSPARENT);
            bool palHot = (HWND)lp == g_currentPalLabel && GetPropW(g_currentPalLabel, L"audit8hot");
            bool troubleTitle = (HWND)lp == g_troubleTitle[0] || (HWND)lp == g_troubleTitle[1] ||
                                (HWND)lp == g_troubleTitle[2] || (HWND)lp == g_troubleTitle[3]; // audit14A #000066
            SetTextColor(hdc, troubleTitle ? RGB(0, 0, 102)
                : (HWND)lp == g_expSaved ? RGB(0, 100, 0)
                : palHot ? RGB(165, 42, 42) // audit9B LabelLink[highlighted] brown+bg226(stylesheet68)
                : (HWND)lp == g_currentPalLabel ? RGB(0, 0, 255)
                : (HWND)lp == g_desc ? RGB(54, 95, 145) : RGB(0, 0, 0));
            if (palHot) { static HBRUSH hotBg = CreateSolidBrush(RGB(226,226,226));
                SetBkMode(hdc, OPAQUE); SetBkColor(hdc, RGB(226,226,226)); return (LRESULT)hotBg; }
            return (LRESULT)GetStockObject(NULL_BRUSH);
        }
        case WM_PAINT: {
            PAINTSTRUCT ps;
            HDC hdc = BeginPaint(hwnd, &ps);
            paint(hdc);
            EndPaint(hwnd, &ps);
            return 0;
        }
        case WM_ERASEBKGND:
            return 1;
        case WM_SIZE:
            refreshLayout();
            return 0;
        case WM_DPICHANGED: { // audit15A 依建議矩形調整視窗(Qt logical尺寸方向)
            const RECT* sug = (const RECT*)lp;
            if (sug) SetWindowPos(hwnd, nullptr, sug->left, sug->top,
                                  sug->right - sug->left, sug->bottom - sug->top,
                                  SWP_NOZORDER | SWP_NOACTIVATE);
            return 0;
        }
        case WM_GETMINMAXINFO: {
            auto* mmi = (MINMAXINFO*)lp;
            // audit15A 最小寬864為logical,依視窗DPI縮放(動態GetDpiForWindow,缺則96)
            UINT dpi = 96;
            using GetDpiFn = UINT (WINAPI*)(HWND);
            HMODULE u32 = GetModuleHandleW(L"user32.dll");
            auto getDpi = u32 ? (GetDpiFn)GetProcAddress(u32, "GetDpiForWindow") : nullptr;
            if (getDpi) { UINT d = getDpi(hwnd); if (d) dpi = d; }
            mmi->ptMinTrackSize = {864 * (int)dpi / 96, g_dragShrunk ? 1 : 600 * (int)dpi / 96};
            return 0;
        }
        case WM_CLOSE:
            if (g_batchRunning || g_busy) { // audit9B 處理中關窗:先取消,完成後自動關(不銷毀使用中控件/不遺留執行緒PostMessage)
                g_closePending = true; g_batchCancel.store(true);
                if (g_busy) { g_userCancel = true; g_pendingRun = false; g_cancelFlag.store(true); }
                return 0; }
            savePersistentState(); // audit7B 關閉前存持久化鍵
            DestroyWindow(hwnd);
            return 0;
        case WM_DESTROY: {
            WINDOWPLACEMENT wp{}; wp.length = sizeof(wp);
            if (GetWindowPlacement(hwnd, &wp)) { // size/is_maximized 持久化證據
                regPutDword(L"size_w", (DWORD)(wp.rcNormalPosition.right - wp.rcNormalPosition.left));
                regPutDword(L"size_h", (DWORD)(wp.rcNormalPosition.bottom - wp.rcNormalPosition.top));
                regPutDword(L"is_maximized", wp.showCmd == SW_SHOWMAXIMIZED ? 1 : 0);
            }
            g_cancelFlag.store(true);
            for (auto& f : g_dragTempFiles) DeleteFileW(f.c_str()); // audit14B help:暫存檔於關閉時移除
            delete g_bitmap;
            delete g_labelBitmap;
            delete g_hoverBitmap;
            delete g_clipThumb;
            PostQuitMessage(0);
            return 0;
        }
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

} // namespace

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, LPWSTR cmdLine, int showCmd) {
    // audit15A DPI:原版exe無manifest、Qt6程式化high-DPI(PerMonitorV2方向);
    // 動態載入避免舊Windows缺函式,失敗退回system-aware。內容固定座標縮放仍為部分(見audit15)
    {
        using SetCtxFn = BOOL (WINAPI*)(HANDLE);
        HMODULE u32 = GetModuleHandleW(L"user32.dll");
        auto setCtx = u32 ? (SetCtxFn)GetProcAddress(u32, "SetProcessDpiAwarenessContext") : nullptr;
        // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = (HANDLE)-4
        if (!setCtx || !setCtx((HANDLE)(INT_PTR)-4)) SetProcessDPIAware();
    }
    OleInitialize(nullptr);
    INITCOMMONCONTROLSEX icc{sizeof(icc), ICC_BAR_CLASSES};
    InitCommonControlsEx(&icc);
    GdiplusStartupInput gdiplusInput;
    ULONG_PTR gdiplusToken = 0;
    GdiplusStartup(&gdiplusToken, &gdiplusInput, nullptr);
    auto makeFont = [](int px, int weight) {
        return CreateFontW(-px, 0, 0, 0, weight, FALSE, FALSE, FALSE,
                           DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
                           CLEARTYPE_QUALITY, DEFAULT_PITCH, L"Microsoft JhengHei");
    };
    g_font = makeFont(16, FW_NORMAL);
    g_fontBold = makeFont(16, FW_BOLD);
    g_fontTitle = makeFont(24, FW_BOLD);
    g_fontSmall = makeFont(14, FW_NORMAL);

    // audit12A 自繪視窗圖示(原版ICO含48/32/16三尺寸證據;不用原廠圖,節點+貝茲曲線自製)
    auto makeAppIcon = [](int sz) -> HICON {
        Bitmap bmp(sz, sz, PixelFormat32bppARGB);
        Graphics g(&bmp);
        g.SetSmoothingMode(SmoothingModeAntiAlias);
        SolidBrush bg(Color(255, 54, 95, 145));
        g.FillRectangle(&bg, 0, 0, sz, sz);
        float s = sz / 32.0f;
        Pen curve(Color(255, 255, 165, 0), 3 * s);
        g.DrawBezier(&curve, PointF(5*s, 24*s), PointF(12*s, 6*s), PointF(20*s, 26*s), PointF(27*s, 8*s));
        SolidBrush node(Color(255, 255, 255, 255));
        g.FillEllipse(&node, RectF(3*s, 22*s, 5*s, 5*s));
        g.FillEllipse(&node, RectF(24*s, 5*s, 5*s, 5*s));
        HBITMAP color = nullptr, mask = CreateBitmap(sz, sz, 1, 1, nullptr);
        bmp.GetHBITMAP(Color(0, 0, 0, 0), &color);
        ICONINFO ii{}; ii.fIcon = TRUE; ii.hbmColor = color; ii.hbmMask = mask;
        HICON icon = CreateIconIndirect(&ii);
        if (color) DeleteObject(color);
        if (mask) DeleteObject(mask);
        return icon;
    };
    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.style = CS_DBLCLKS;
    wc.lpfnWndProc = wndProc;
    wc.hInstance = hInst;
    wc.hIcon = makeAppIcon(48); // audit16A 原版ICO含48/32/16,大圖示用48
    wc.hIconSm = makeAppIcon(16);
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hbrBackground = (HBRUSH)(COLOR_BTNFACE + 1);
    wc.lpszClassName = kClassName;
    RegisterClassExW(&wc);

    int winW = (int)regGetDword(L"size_w", 890), winH = (int)regGetDword(L"size_h", 685);
    winW = std::max(864, std::min(4000, winW)); winH = std::max(600, std::min(3000, winH)); // audit17B 還原高度下限須同minTrack600(原366與WM_GETMINMAXINFO矛盾)
    HWND hwnd = CreateWindowExW(0, kClassName, L"點陣圖轉向量圖",
                                WS_OVERLAPPEDWINDOW, 100, 10,
                                winW, winH, nullptr, nullptr, hInst, nullptr);
    if (!hwnd) return 1;
    ShowWindow(hwnd, regGetDword(L"is_maximized", 0) ? SW_SHOWMAXIMIZED : showCmd);
    UpdateWindow(hwnd);

    if (cmdLine && cmdLine[0]) { // audit17B CommandLineToArgvW正確解析引號/空白(原手刻解析空引號/含空白路徑截斷)
        int argc = 0; LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
        if (argv && argc > 1 && argv[1][0] && loadImage(argv[1])) { goAfterWork(1, -1, g_step); refreshLayout(); } // audit7B 命令列載入進精靈模式
        if (argv) LocalFree(argv);
    }

    // 快捷鍵證據：Ctrl-O 開啟、Ctrl-S 存檔、B/V 圖層、Esc 取消
    ACCEL accels[] = {
        {FCONTROL | FVIRTKEY, 'O', IDC_OPEN},
        {FCONTROL | FVIRTKEY, 'S', IDC_SAVE_SVG},
        // audit7B B/V改按住暫時(見訊息迴圈),不放accelerator永久切換
        {FVIRTKEY, VK_ESCAPE, IDC_CANCEL_WORK},
        {FVIRTKEY, 'Z', 231}, {FVIRTKEY, 'Y', 232}, {FVIRTKEY, 'T', 233},
        {FVIRTKEY, 'A', 234}, {FVIRTKEY, 'D', 235}, {FVIRTKEY, 'F', 236},
        {FVIRTKEY, 'X', 237}, {FVIRTKEY, 'C', 238},
        {FVIRTKEY, VK_F1, IDC_HELPBTN},
        {FVIRTKEY, VK_PRIOR, IDC_BACK}, {FVIRTKEY, VK_NEXT, IDC_NEXT},
        {FVIRTKEY, VK_RETURN, IDC_NEXT}, // audit7B Backspace/Browser無證據移除
        {FALT | FVIRTKEY, 'B', IDC_BACK}, {FALT | FVIRTKEY, 'N', IDC_NEXT},
        {FALT | FVIRTKEY, 'R', IDC_START_PAGE},
        {FALT | FVIRTKEY, VK_LEFT, IDC_BACK}, {FALT | FVIRTKEY, VK_RIGHT, IDC_NEXT},
    };
    HACCEL hAccel = CreateAcceleratorTableW(accels, (int)(sizeof(accels)/sizeof(accels[0])));
    MSG msg;
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        // 編輯框輸入時不攔截 B/V/Esc
        wchar_t cls[64] = {};
        if (msg.hwnd) GetClassNameW(msg.hwnd, cls, 64);
        bool editing = wcscmp(cls, L"Edit") == 0 || wcscmp(cls, L"ComboBox") == 0;
        bool ctrlCombo = (GetKeyState(VK_CONTROL) & 0x8000) != 0;
        bool altCombo = (GetKeyState(VK_MENU) & 0x8000) != 0;
        // audit7B B/V按住暫時切圖層、放開彈回(help press-and-hold snap back證據)
        if ((msg.message == WM_KEYDOWN || msg.message == WM_KEYUP) &&
            (msg.wParam == 'B' || msg.wParam == 'V')) {
            int bit = msg.wParam == 'B' ? 1 : 2;
            if (msg.message == WM_KEYUP && (g_keyLayerHeld & bit)) {
                g_keyLayerHeld &= ~bit;
                if (!g_keyLayerHeld) { g_view = g_keyLayerBaseView; g_showSeg = g_keyLayerBaseSeg; refreshLayout(); }
                continue;
            }
            if (msg.message == WM_KEYDOWN && !editing && !ctrlCombo && !altCombo && g_hasImage) {
                if (!(msg.lParam & (1 << 30))) { // 非auto-repeat才存base
                    if (!g_keyLayerHeld) { g_keyLayerBaseView = g_view; g_keyLayerBaseSeg = g_showSeg; }
                    g_keyLayerHeld |= bit;
                    g_view = msg.wParam == 'B' ? 0 : 1; g_showSeg = false;
                    refreshLayout();
                }
                continue;
            }
        }
        // audit9 mnemonic Alt 啟動（原版 & 證據）：找可見啟用且文字含 (&X) 的按鈕點擊；
        // B/N/R 已有 accelerator，其餘 U/A/S/E/I/T/Q/W/O/V/C 在此接通
        if (msg.message == WM_SYSKEYDOWN && msg.wParam >= 'A' && msg.wParam <= 'Z' &&
            msg.wParam != 'B' && msg.wParam != 'N' && msg.wParam != 'R') { // audit9B 編輯框焦點Alt mnemonic亦有效(Qt)
            wchar_t pat[8]; wsprintfW(pat, L"(&%c)", (int)msg.wParam);
            struct Ctx { const wchar_t* pat; HWND hit; } ctx{pat, nullptr};
            EnumChildWindows(hwnd, [](HWND c, LPARAM lp) -> BOOL {
                auto* x = (Ctx*)lp; wchar_t cls2[64] = {}, txt[256] = {};
                GetClassNameW(c, cls2, 64); GetWindowTextW(c, txt, 256);
                if (wcscmp(cls2, L"Button") == 0 && IsWindowVisible(c) &&
                    IsWindowEnabled(c) && wcsstr(txt, x->pat)) { x->hit = c; return FALSE; }
                return TRUE;
            }, (LPARAM)&ctx);
            if (ctx.hit) { SendMessageW(ctx.hit, BM_CLICK, 0, 0); continue; }
            if (msg.wParam == 'E' && !g_helpVisible && g_page == 3 && g_extra == 5 && g_expBmpW && IsWindowVisible(g_expBmpW)) { // audit11B Alt-E先命中disclosure標題切換;此為標題不可見時fallback,Help/收合時不聚焦隱藏欄
                SetFocus(g_expBmpW); SendMessageW(g_expBmpW, EM_SETSEL, 0, -1); continue; }
        }
        if (msg.message == WM_KEYDOWN && msg.wParam == VK_DELETE && msg.hwnd == g_batchList && !g_batchRunning) {
            SendMessageW(hwnd, WM_COMMAND, MAKEWPARAM(226, 0), 0); continue; } // audit10B deleteSelectedPressed槽證據:清單Delete移除所選
        if (msg.message == WM_KEYDOWN && msg.wParam == 'A' && ctrlCombo && !altCombo &&
            msg.hwnd == g_batchList && !g_batchRunning) { // audit19B QListWidget Ctrl+A全選語意(Win32 ListBox無原生全選,原無反應)
            SendMessageW(g_batchList, LB_SETSEL, TRUE, -1);
            if (g_batchRemoveBtn) EnableWindow(g_batchRemoveBtn,
                SendMessageW(g_batchList, LB_GETSELCOUNT, 0, 0) > 0);
            continue; }
        if (msg.message == WM_KEYDOWN && msg.wParam == VK_TAB && !ctrlCombo && !altCombo) {
            // audit9B Tab order(help:button in tab order,Space/Enter啟動,綠框焦點)
            // audit16B 跳過隱藏/停用控件(原GetNextDlgTabItem可能落隱藏頁控件,焦點消失)
            bool rev = (GetKeyState(VK_SHIFT) & 0x8000) != 0;
            HWND nxt = GetFocus();
            for (int i = 0; i < 400; ++i) {
                nxt = GetNextDlgTabItem(hwnd, nxt, rev);
                if (!nxt) break;
                if (IsWindowVisible(nxt) && IsWindowEnabled(nxt)) break;
                if (nxt == GetFocus()) { nxt = nullptr; break; }
            }
            if (nxt && IsWindowVisible(nxt) && IsWindowEnabled(nxt)) SetFocus(nxt);
            continue;
        }
        if (msg.message == WM_KEYDOWN && wcscmp(cls, L"Button") == 0 && !ctrlCombo && !altCombo &&
            (msg.wParam == VK_LEFT || msg.wParam == VK_RIGHT || msg.wParam == VK_UP || msg.wParam == VK_DOWN)) {
            HWND nxt = GetNextDlgGroupItem(hwnd, GetFocus(),
                msg.wParam == VK_LEFT || msg.wParam == VK_UP); // audit9B radio群方向鍵
            if (nxt && nxt != GetFocus()) { SetFocus(nxt);
                if (SendMessageW(nxt, BM_GETCHECK, 0, 0) != BST_CHECKED &&
                    (GetWindowLongPtrW(nxt, GWL_STYLE) & BS_TYPEMASK) == BS_AUTORADIOBUTTON)
                    SendMessageW(nxt, BM_CLICK, 0, 0);
                continue; }
        }
        // audit9B Ctrl/Alt+工具字母不觸發無修飾accelerator(Z/Y/T/A/D/F/X/C/Esc/F1/Page/Enter)
        bool plainAccelKey = msg.message == WM_KEYDOWN &&
            (msg.wParam == VK_ESCAPE || msg.wParam == VK_F1 || msg.wParam == VK_PRIOR ||
             msg.wParam == VK_NEXT || msg.wParam == VK_RETURN ||
             (msg.wParam >= 'A' && msg.wParam <= 'Z'));
        if (plainAccelKey && (ctrlCombo || altCombo) &&
            !(ctrlCombo && !altCombo && (msg.wParam == 'O' || msg.wParam == 'S'))) {
            TranslateMessage(&msg); DispatchMessageW(&msg); continue;
        }
        // audit7B Enter/Page焦點在按鈕/清單/下拉/編輯框時不攔截為Next/Back
        bool focusControl = editing || wcscmp(cls, L"Button") == 0 || wcscmp(cls, L"ListBox") == 0;
        bool navKey = msg.message == WM_KEYDOWN &&
            (msg.wParam == VK_RETURN || msg.wParam == VK_PRIOR || msg.wParam == VK_NEXT);
        if ((editing && !ctrlCombo && msg.wParam != VK_F1) || (focusControl && navKey) || // audit9B F1在編輯框亦開說明
            !TranslateAcceleratorW(hwnd, hAccel, &msg)) {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }
    DestroyAcceleratorTable(hAccel);
    DeleteObject(g_font);
    DeleteObject(g_fontBold);
    DeleteObject(g_fontTitle);
    DeleteObject(g_fontSmall);
    GdiplusShutdown(gdiplusToken);
    return (int)msg.wParam;
}
