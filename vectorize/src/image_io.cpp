// image_io.cpp — 內建讀圖：PNG（含自寫 inflate）/ BMP / PPM / PGM，不依賴外部函式庫
#include "engine.h"
#include <algorithm>
#include <cstring>
#include <fstream>

namespace vec {
namespace {

std::vector<uint8_t> readAll(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return {};
    return std::vector<uint8_t>(std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>());
}
uint16_t rd16(const uint8_t* p) { return uint16_t(p[0] | (p[1] << 8)); }
uint32_t rd32le(const uint8_t* p) { return uint32_t(p[0]) | (uint32_t(p[1]) << 8) | (uint32_t(p[2]) << 16) | (uint32_t(p[3]) << 24); }
uint32_t rd32be(const uint8_t* p) { return (uint32_t(p[0]) << 24) | (uint32_t(p[1]) << 16) | (uint32_t(p[2]) << 8) | p[3]; }

// ---------- inflate (RFC 1951) ----------
struct BitReader {
    const uint8_t* data; size_t size; size_t pos = 0; uint32_t bitbuf = 0; int bitcnt = 0;
    int bits(int n) {
        while (bitcnt < n) {
            if (pos >= size) return -1;
            bitbuf |= uint32_t(data[pos++]) << bitcnt;
            bitcnt += 8;
        }
        int v = bitbuf & ((1u << n) - 1);
        bitbuf >>= n; bitcnt -= n;
        return v;
    }
};
struct Huffman {
    // canonical Huffman：counts[len]、symbols 依序
    uint16_t counts[16] = {};
    std::vector<uint16_t> symbols;
    bool build(const uint8_t* lengths, int n) {
        memset(counts, 0, sizeof counts);
        for (int i = 0; i < n; ++i) counts[lengths[i]]++;
        if (counts[0] == n) return false;
        int left = 1;
        for (int len = 1; len <= 15; ++len) {
            left <<= 1; left -= counts[len];
            if (left < 0) return false;
        }
        uint16_t offs[16] = {};
        for (int len = 1; len < 15; ++len) offs[len + 1] = offs[len] + counts[len];
        symbols.assign(n, 0);
        for (int i = 0; i < n; ++i)
            if (lengths[i]) symbols[offs[lengths[i]]++] = uint16_t(i);
        return true;
    }
    int decode(BitReader& br) const {
        int code = 0, first = 0, index = 0;
        for (int len = 1; len <= 15; ++len) {
            int bit = br.bits(1);
            if (bit < 0) return -1;
            code |= bit;
            int count = counts[len];
            if (code - first < count) return symbols[index + (code - first)];
            index += count; first = (first + count) << 1; code <<= 1;
        }
        return -1;
    }
};
bool inflateData(const uint8_t* data, size_t size, std::vector<uint8_t>& out, size_t maxOut = (size_t)512*1024*1024) { // audit5防護:輸出上限防zip-bomb
    static const int LEN_BASE[29] = {3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258};
    static const int LEN_EXT[29]  = {0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0};
    static const int DIST_BASE[30] = {1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577};
    static const int DIST_EXT[30]  = {0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13};
    BitReader br{data, size};
    while (true) {
        int bfinal = br.bits(1), btype = br.bits(2);
        if (bfinal < 0 || btype < 0) return false;
        if (btype == 0) {
            br.bitbuf = 0; br.bitcnt = 0;
            if (br.pos + 4 > size) return false;
            int len = data[br.pos] | (data[br.pos + 1] << 8);
            br.pos += 4;
            if (br.pos + len > size) return false;
            if (out.size() + (size_t)len > maxOut) return false;
            out.insert(out.end(), data + br.pos, data + br.pos + len);
            br.pos += len;
        } else {
            Huffman lit, dist;
            if (btype == 1) {
                uint8_t ll[288], dd[32];
                for (int i = 0; i < 144; ++i) ll[i] = 8;
                for (int i = 144; i < 256; ++i) ll[i] = 9;
                for (int i = 256; i < 280; ++i) ll[i] = 7;
                for (int i = 280; i < 288; ++i) ll[i] = 8;
                for (int i = 0; i < 32; ++i) dd[i] = 5;
                if (!lit.build(ll, 288) || !dist.build(dd, 32)) return false;
            } else if (btype == 2) {
                int hlit = br.bits(5) + 257, hdist = br.bits(5) + 1, hclen = br.bits(4) + 4;
                if (hlit > 288 || hdist > 32) return false;
                static const int ORDER[19] = {16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15};
                uint8_t clen[19] = {};
                for (int i = 0; i < hclen; ++i) { int v = br.bits(3); if (v < 0) return false; clen[ORDER[i]] = uint8_t(v); } // audit5:EOF -1越界寫
                Huffman ch;
                if (!ch.build(clen, 19)) return false;
                uint8_t lengths[288 + 32] = {};
                int total = hlit + hdist;
                for (int i = 0; i < total;) {
                    int sym = ch.decode(br);
                    if (sym < 0) return false;
                    if (sym < 16) lengths[i++] = uint8_t(sym);
                    else if (sym == 16) {
                        if (i == 0) return false;
                        int e = br.bits(2); if (e < 0) return false; int rep = 3 + e;
                        while (rep-- > 0 && i < total) { lengths[i] = lengths[i - 1]; ++i; }
                    } else if (sym == 17) {
                        int e = br.bits(3); if (e < 0) return false; int rep = 3 + e;
                        while (rep-- > 0 && i < total) lengths[i++] = 0;
                    } else {
                        int e = br.bits(7); if (e < 0) return false; int rep = 11 + e;
                        while (rep-- > 0 && i < total) lengths[i++] = 0;
                    }
                }
                if (!lit.build(lengths, hlit) || !dist.build(lengths + hlit, hdist)) return false;
            } else return false;
            while (true) {
                int sym = lit.decode(br);
                if (sym < 0) return false;
                if (sym < 256) { if (out.size() >= maxOut) return false; out.push_back(uint8_t(sym)); }
                else if (sym == 256) break;
                else {
                    int li = sym - 257;
                    if (li >= 29) return false;
                    int le = LEN_EXT[li] ? br.bits(LEN_EXT[li]) : 0; if (le < 0) return false;
                    int len = LEN_BASE[li] + le;
                    int dsym = dist.decode(br);
                    if (dsym < 0 || dsym >= 30) return false;
                    int de = DIST_EXT[dsym] ? br.bits(DIST_EXT[dsym]) : 0; if (de < 0) return false;
                    int d = DIST_BASE[dsym] + de;
                    if (d <= 0 || d > (int)out.size() || out.size() + (size_t)len > maxOut) return false; // audit5:dist=0越界讀
                    size_t from = out.size() - d;
                    for (int i = 0; i < len; ++i) out.push_back(out[from + i]);
                }
            }
        }
        if (bfinal) break;
    }
    return true;
}

// ---------- PNG ----------
bool loadPng(const std::vector<uint8_t>& buf, Image& img, std::string& err) {
    static const uint8_t SIG[8] = {137, 80, 78, 71, 13, 10, 26, 10};
    if (buf.size() < 8 || memcmp(buf.data(), SIG, 8)) { err = "not a PNG"; return false; }
    int W = 0, H = 0, bitDepth = 8, colorType = 6, interlace = 0;
    std::vector<Color> palette;
    std::vector<uint8_t> trns, idat;
    size_t pos = 8;
    while (pos + 12 <= buf.size()) {
        uint32_t len = rd32be(&buf[pos]);
        const uint8_t* type = &buf[pos + 4];
        const uint8_t* data = &buf[pos + 8];
        if (pos + 12 + len > buf.size()) break;
        if (!memcmp(type, "IHDR", 4) && len >= 13) {
            W = rd32be(data); H = rd32be(data + 4);
            bitDepth = data[8]; colorType = data[9]; interlace = data[12];
        } else if (!memcmp(type, "PLTE", 4)) {
            for (uint32_t i = 0; i + 2 < len; i += 3)
                palette.push_back({data[i], data[i + 1], data[i + 2], 255});
        } else if (!memcmp(type, "tRNS", 4)) {
            trns.assign(data, data + len);
        } else if (!memcmp(type, "IDAT", 4)) {
            idat.insert(idat.end(), data, data + len);
        } else if (!memcmp(type, "IEND", 4)) break;
        pos += 12 + len;
    }
    // audit5防護:尺寸上限(原版too-large對話框/shrink證據)+格式白名單(bitDepth=0除零)
    bool fmtOk = (colorType==0 && (bitDepth==1||bitDepth==2||bitDepth==4||bitDepth==8||bitDepth==16)) ||
                 (colorType==2 && (bitDepth==8||bitDepth==16)) ||
                 (colorType==3 && (bitDepth==1||bitDepth==2||bitDepth==4||bitDepth==8)) ||
                 ((colorType==4||colorType==6) && (bitDepth==8||bitDepth==16));
    if (W <= 0 || H <= 0 || (int64_t)W * H > 100000000LL || !fmtOk ||
        (interlace != 0 && interlace != 1) || idat.size() < 2) { err = "bad PNG header"; return false; }
    std::vector<uint8_t> raw;
    // zlib 串流：跳過 2 byte header，尾端 Adler32 不驗證
    if (!inflateData(idat.data() + 2, idat.size() - 2, raw)) { err = "PNG inflate failed"; return false; }
    int channels = colorType == 0 ? 1 : colorType == 2 ? 3 : colorType == 3 ? 1 : colorType == 4 ? 2 : 4;
    img.width = W; img.height = H;
    img.pixels.assign((size_t)W * H, {0, 0, 0, 0});
    static const int X0[7] = {0, 4, 0, 2, 0, 1, 0}, Y0[7] = {0, 0, 4, 0, 2, 0, 1};
    static const int XD[7] = {8, 8, 4, 4, 2, 2, 1}, YD[7] = {8, 8, 8, 4, 4, 2, 2};
    int passes = interlace ? 7 : 1;
    size_t rp = 0;
    for (int pass = 0; pass < passes; ++pass) {
        int pw = interlace ? (W - X0[pass] + XD[pass] - 1) / XD[pass] : W;
        int ph = interlace ? (H - Y0[pass] + YD[pass] - 1) / YD[pass] : H;
        if (pw <= 0 || ph <= 0) continue;
        int bpp = std::max(1, channels * bitDepth / 8);
        size_t rowBytes = (size_t(pw) * channels * bitDepth + 7) / 8;
        std::vector<uint8_t> prev(rowBytes, 0), cur(rowBytes);
        for (int y = 0; y < ph; ++y) {
            if (rp + 1 + rowBytes > raw.size()) { err = "PNG data truncated"; return false; }
            int filter = raw[rp++];
            memcpy(cur.data(), &raw[rp], rowBytes); rp += rowBytes;
            for (size_t i = 0; i < rowBytes; ++i) {
                int a = i >= (size_t)bpp ? cur[i - bpp] : 0;
                int b = prev[i];
                int c = i >= (size_t)bpp ? prev[i - bpp] : 0;
                int v = cur[i];
                switch (filter) {
                    case 0: break;
                    case 1: v += a; break;
                    case 2: v += b; break;
                    case 3: v += (a + b) / 2; break;
                    case 4: {
                        int p = a + b - c;
                        int pa = abs(p - a), pb = abs(p - b), pc = abs(p - c);
                        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
                        break;
                    }
                    default: err = "bad PNG filter"; return false;
                }
                cur[i] = uint8_t(v);
            }
            prev = cur;
            // 取出像素
            auto sample = [&](int x, int ch) -> int {
                size_t bitPos = (size_t(x) * channels + ch) * bitDepth;
                size_t bytePos = bitPos / 8;
                if (bitDepth == 8) return cur[bytePos];
                if (bitDepth == 16) return cur[bytePos]; // 取高位元組
                int shift = 8 - bitDepth - int(bitPos % 8);
                int mask = (1 << bitDepth) - 1;
                int v = (cur[bytePos] >> shift) & mask;
                return v * 255 / mask;
            };
            int outY = interlace ? Y0[pass] + y * YD[pass] : y;
            for (int x = 0; x < pw; ++x) {
                int outX = interlace ? X0[pass] + x * XD[pass] : x;
                Color col{0, 0, 0, 255};
                if (colorType == 0) {
                    int g = sample(x, 0); col = {uint8_t(g), uint8_t(g), uint8_t(g), 255};
                    if (trns.size() >= 2) {
                        int tv = bitDepth == 16 ? trns[0] : (trns[0] << 8 | trns[1]) * 255 / ((1 << bitDepth) - 1);
                        if (g == tv) col.a = 0;
                    }
                } else if (colorType == 2) {
                    col = {uint8_t(sample(x, 0)), uint8_t(sample(x, 1)), uint8_t(sample(x, 2)), 255};
                } else if (colorType == 3) {
                    size_t bitPos = size_t(x) * bitDepth;
                    int idx;
                    if (bitDepth == 8) idx = cur[x];
                    else {
                        int shift = 8 - bitDepth - int(bitPos % 8);
                        idx = (cur[bitPos / 8] >> shift) & ((1 << bitDepth) - 1);
                    }
                    if (idx < (int)palette.size()) col = palette[idx];
                    if (idx < (int)trns.size()) col.a = trns[idx];
                } else if (colorType == 4) {
                    int g = sample(x, 0);
                    col = {uint8_t(g), uint8_t(g), uint8_t(g), uint8_t(sample(x, 1))};
                } else {
                    col = {uint8_t(sample(x, 0)), uint8_t(sample(x, 1)),
                           uint8_t(sample(x, 2)), uint8_t(sample(x, 3))};
                }
                img.pixels[(size_t)outY * W + outX] = col;
            }
        }
    }
    return true;
}

// ---------- BMP ----------
bool loadBmp(const std::vector<uint8_t>& buf, Image& img, std::string& err) {
    if (buf.size() < 54 || buf[0] != 'B' || buf[1] != 'M') { err = "not a BMP"; return false; }
    uint32_t dataOff = rd32le(&buf[10]);
    int W = (int32_t)rd32le(&buf[18]);
    int H = (int32_t)rd32le(&buf[22]);
    int bpp = rd16(&buf[28]);
    uint32_t compression = rd32le(&buf[30]);
    if (W <= 0 || H == 0 || compression != 0 || (bpp != 8 && bpp != 24 && bpp != 32)) {
        err = "unsupported BMP format"; return false;
    }
    if (H == INT32_MIN || W > 100000 || H > 100000 || (int64_t)W * (H<0?- (int64_t)H:H) > 100000000LL) { err = "BMP too large"; return false; } // audit5防護
    bool topDown = H < 0; H = abs(H);
    std::vector<Color> palette;
    if (bpp == 8) {
        uint32_t colorsUsed = rd32le(&buf[46]);
        if (colorsUsed == 0) colorsUsed = 256;
        size_t palOff = 14 + rd32le(&buf[14]);
        for (uint32_t i = 0; i < colorsUsed && palOff + i * 4 + 3 < buf.size(); ++i)
            palette.push_back({buf[palOff + i * 4 + 2], buf[palOff + i * 4 + 1], buf[palOff + i * 4], 255});
    }
    img.width = W; img.height = H;
    img.pixels.resize((size_t)W * H);
    size_t rowBytes = ((size_t(W) * bpp + 31) / 32) * 4;
    for (int y = 0; y < H; ++y) {
        int srcY = topDown ? y : (H - 1 - y);
        size_t row = dataOff + size_t(srcY) * rowBytes;
        if (row >= buf.size()) { err = "BMP truncated"; return false; }
        for (int x = 0; x < W; ++x) {
            Color c{0, 0, 0, 255};
            if (bpp == 24 && row + x * 3 + 2 < buf.size())
                c = {buf[row + x * 3 + 2], buf[row + x * 3 + 1], buf[row + x * 3], 255};
            else if (bpp == 32 && row + x * 4 + 3 < buf.size())
                c = {buf[row + x * 4 + 2], buf[row + x * 4 + 1], buf[row + x * 4], buf[row + x * 4 + 3]};
            else if (bpp == 8 && row + x < buf.size() && buf[row + x] < palette.size())
                c = palette[buf[row + x]];
            img.pixels[(size_t)y * W + x] = c;
        }
    }
    // 32bit BMP 若 alpha 全為 0 視為不透明
    if (bpp == 32) {
        bool anyAlpha = false;
        for (auto& c : img.pixels) if (c.a) { anyAlpha = true; break; }
        if (!anyAlpha) for (auto& c : img.pixels) c.a = 255;
    }
    return true;
}

// ---------- PPM / PGM ----------
bool loadPnm(const std::vector<uint8_t>& buf, Image& img, std::string& err) {
    if (buf.size() < 2 || buf[0] != 'P' || (buf[1] != '6' && buf[1] != '5' && buf[1] != '3' && buf[1] != '2')) {
        err = "not a PPM/PGM"; return false;
    }
    bool color = buf[1] == '6' || buf[1] == '3';
    bool binary = buf[1] == '6' || buf[1] == '5';
    size_t pos = 2;
    auto nextInt = [&]() -> int {
        while (pos < buf.size()) {
            if (buf[pos] == '#') { while (pos < buf.size() && buf[pos] != '\n') ++pos; }
            else if (isspace(buf[pos])) ++pos;
            else break;
        }
        int64_t v = 0;
        while (pos < buf.size() && isdigit(buf[pos])) { v = v * 10 + (buf[pos++] - '0'); if (v > 1000000000LL) return -1; } // audit5防護:溢位
        return (int)v;
    };
    int W = nextInt(), H = nextInt(), maxv = nextInt();
    if (W <= 0 || H <= 0 || maxv <= 0 || maxv > 65535 || (int64_t)W * H > 100000000LL) { err = "bad PPM header"; return false; } // audit5防護
    if (binary && pos < buf.size() && isspace(buf[pos])) ++pos;
    img.width = W; img.height = H;
    img.pixels.resize((size_t)W * H);
    int ch = color ? 3 : 1;
    for (size_t i = 0; i < img.pixels.size(); ++i) {
        int v[3] = {0, 0, 0};
        for (int c = 0; c < ch; ++c) {
            if (binary) {
                if (maxv > 255) { if (pos + 1 >= buf.size()) { err = "PPM truncated"; return false; } v[c] = buf[pos]; pos += 2; }
                else { if (pos >= buf.size()) { err = "PPM truncated"; return false; } v[c] = buf[pos++]; } // audit5:截斷不靜默補黑
            } else v[c] = nextInt();
            if (maxv != 255 && maxv <= 255) v[c] = v[c] * 255 / maxv;
        }
        img.pixels[i] = color ? Color{uint8_t(v[0]), uint8_t(v[1]), uint8_t(v[2]), 255}
                              : Color{uint8_t(v[0]), uint8_t(v[0]), uint8_t(v[0]), 255};
    }
    return true;
}

} // namespace

bool loadImageFile(const std::string& path, Image& out, std::string& err) {
    auto buf = readAll(path);
    if (buf.empty()) { err = "cannot open: " + path; return false; }
    Image tmp; // audit5防護:失敗不污染out
    bool ok = false;
    if (buf.size() >= 8 && buf[0] == 137 && buf[1] == 'P') ok = loadPng(buf, tmp, err);
    else if (buf.size() >= 2 && buf[0] == 'B' && buf[1] == 'M') ok = loadBmp(buf, tmp, err);
    else if (buf.size() >= 2 && buf[0] == 'P') ok = loadPnm(buf, tmp, err);
    else { err = "unsupported image format (PNG/BMP/PPM only in built-in loader)"; return false; }
    if (ok) out = std::move(tmp);
    return ok;
}

} // namespace vec
