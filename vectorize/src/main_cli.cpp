// main_cli.cpp — 命令列版（測試核心用；Windows 交付版為 GUI 單一 exe）
#include "engine.h"
#include <cstdio>
#include <cstring>
#include <cstdlib>
#include <string>
#include <cmath>
#include <algorithm>

int main(int argc, char** argv) {
    if (argc < 3) {
        std::printf("用法: %s 輸入圖片 輸出.svg|.eps|.pdf|.ai|.dxf [--colors N] [--fit-tol px] [--smooth 1-12] [--contour-aa 0|1] [--sharp 0|1] [--curve 1-12] [--complexity 1-12] [--aa-seg 0|1|2] [--corner deg] [--min-area px] [--cake 0|1|2] [--dxf-mode 0|1|2] [--stroking 0|1]\n", argv[0]);
        return 1;
    }
    vec::Settings st;
    vec::WriterOptions wopt;
    int type = -1, detail = 1;
    bool userFitTol = false, userMinArea = false, removeBg = false;
    double userLambda = -1; // type: 0=logo 1=logo_aa 2=photo, -1=自動判斷
    // audit5防護:逐參數解析(--remove-bg無值)、未知選項報錯、數值有限性檢查
    for (int i = 3; i < argc; ++i) {
        std::string a = argv[i];
        if (a == "--remove-bg") { removeBg = true; continue; }
        if (i + 1 >= argc) { std::printf("選項缺值: %s\n", a.c_str()); return 1; }
        const char* v = argv[++i];
        char* end = nullptr;
        double dv = std::strtod(v, &end);
        bool numOk = end != v && *end == '\0' && std::isfinite(dv);
        if (!numOk) { std::printf("數值無效: %s %s\n", a.c_str(), v); return 1; }
        if (a == "--type") type = (int)dv;
        else if (a == "--detail") detail = (int)dv;
        else if (a == "--colors") st.colors = (int)dv;
        else if (a == "--fit-tol") { st.fitTol = dv; userFitTol = true; }
        else if (a == "--smooth") { st.advanced = true; st.contourSmoothness = (int)dv; } // audit5: 整數1-12 advanced 插值
        else if (a == "--contour-aa") st.useContourAa = dv != 0;
        else if (a == "--sharp") { st.advanced = true; st.detectSharpCorners = dv != 0; }
        else if (a == "--curve") { st.advanced = true; st.curveComplexity = (int)dv; }
        else if (a == "--complexity") { st.advanced = true; st.segComplexity = (int)dv; } // audit20 stage2 cmplx
        else if (a == "--aa-seg") { st.advanced = true; st.aaSegMode = (int)dv; } // audit20 stage2 aa-seg
        else if (a == "--lambda") userLambda = dv;
        else if (a == "--palette-mode") st.paletteMode = (int)dv;
        else if (a == "--corner") st.cornerDeg = dv;
        else if (a == "--min-area") { st.minArea = (int)dv; st.segMinPixels = (int)dv; userMinArea = true; } // audit20 advanced min 直傳
        else if (a == "--cake") wopt.cakeStackMode = (int)dv;
        else if (a == "--dxf-mode") wopt.dxfMode = (int)dv;
        else if (a == "--stroking") wopt.shapeStrokingMode = (int)dv;
        else { std::printf("未知選項: %s\n", a.c_str()); return 1; }
    }
    if (std::string(argv[1]) == std::string(argv[2])) { // audit5:原版Cannot Overwrite Source File證據
        std::printf("輸出不可覆寫來源檔案\n"); return 1;
    }
    vec::Image img; std::string err;
    if (!vec::loadImageFile(argv[1], img, err)) { std::printf("讀圖失敗: %s\n", err.c_str()); return 1; }
    if (type < 0) {
        auto ct = vec::classifyImage(img);
        type = ct == vec::ImageType::Photo ? 2 : ct == vec::ImageType::LogoAA ? 1 : 0;
        std::printf("自動判斷類型: %s\n", type == 2 ? "相片" : type == 1 ? "抗鋸齒商標" : "商標/插圖");
    }
    st.ep = vec::presetParams(type, detail);
    { // audit11 Config+264 副檔名類別（setImageFilename 對應）
        std::string in = argv[1];
        size_t dp = in.find_last_of('.');
        size_t sp = in.find_last_of("/\\");
        if (dp != std::string::npos && (sp == std::string::npos || dp > sp))
            st.sourceExt = in.substr(dp);
    }
    if (userLambda >= 0) st.ep.lambdaFinal = userLambda;
    if (!userMinArea) st.minArea = st.ep.minPixels; // audit3: 不預設清<20px
    if (!userFitTol) {
        st.fitTol = 0; // audit3: fitTol死欄位，stat thresh由preset決定
    }
    std::printf("預設 type_code=%d lambda_final=%g noise_order=%d prior=%g stat_thresh=%g simplify=%.2f\n",
                st.ep.typeCode, st.ep.lambdaFinal, st.ep.noiseOrder, st.ep.priorStrength,
                st.ep.bezierStatThresh, st.fitTol);
    auto r = vec::vectorize(img, st, [](int pct, const char* phase) {
        std::printf("\r%d%% %s   ", pct, phase); std::fflush(stdout);
    });
    if (removeBg) for (auto& cp : r.paths) cp.background = cp.backgroundCandidate;
    std::printf("\n尺寸 %dx%d，調色盤 %zu 色，路徑 %d 條，節點 %d 個\n",
                r.width, r.height, r.palette.size(), r.regionCount, r.nodeCount);
    std::string out = argv[2];
    auto hasExt = [&](const char* ext) {
        size_t n = std::strlen(ext);
        return out.size() > n && out.substr(out.size() - n) == ext;
    };
    std::string text;
    if (hasExt(".eps")) text = vec::toEps(r, wopt);
    else if (hasExt(".pdf")) text = vec::toPdf(r, wopt);
    else if (hasExt(".ai")) text = vec::toAi(r, wopt);
    else if (hasExt(".dxf")) text = vec::toDxf(r, wopt);
    else text = vec::toSvg(r, wopt);
    if (!vec::saveTextFile(out, text, err)) {
        std::printf("寫檔失敗: %s\n", err.c_str()); return 1;
    }
    std::printf("已輸出 %s\n", out.c_str());
    return 0;
}
