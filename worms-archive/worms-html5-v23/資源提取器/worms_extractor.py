#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
《百戰天蟲 Worms》(DOS, 1995 Team17 Multiplayer Demo v2) 資源提取器 v8（格式核心 v2，段名/對照表 v8 更新）

繁體中文 GUI（tkinter，Python 標準庫）+ CLI 輔助。
不需要 Pillow：PNG 由標準庫 zlib 寫出，WAV 由標準庫 wave 寫出。

用法：
    python worms_extractor.py                 # 開啟 GUI
    python worms_extractor.py gui             # 開啟 GUI
    python worms_extractor.py list --input <遊戲資料夾>
    python worms_extractor.py extract-all --input <遊戲資料夾> --output <輸出資料夾>
    python worms_extractor.py extract <相對路徑> --input <遊戲資料夾> --output <輸出資料夾>

輸入資料夾可以是 worms/、DATA/、或包含 worms/DATA 的上層資料夾。
輸出結構（對齊 HTML5 多檔案格式）：
    image/   PNG 圖片（色盤圖、sprite 逐幀、圖示逐格、地形、背景、字型、水波幀格…）
    sound/   WAV 音效（SFX 67 段、SAM 樂器逐段）、MIDI 音樂（ARM 轉出）
    data/    manifest.json、色盤/重映射 JSON、TAB 高度表、ARM 事件 JSON、解壓後索引資料

v2 新增/更正（證據見 EVIDENCE.md v2 章節）：
    - .ARM 音樂序列完整解析（pattern/樂器表/效果）→ 事件 JSON + MIDI
    - .SAM 依 ARM 樂器表切分逐樂器 WAV（含 loop 資訊）
    - WORMS.SFX 檔頭更正為 2048 bytes（start/end 兩表），取樣率 15,360 Hz，
      67 段用途對照（v8 依 60 個呼叫點全表更新，見 sfx_segments.json）
    - L1H 主題更正為 SNOW（id 1）色盤；WATER 常態以 SNOW 色盤預覽
    - WORMS sprite 16×16 逐幀切圖、ICONS 24×24 武器圖示對照、KODATA 分段
    - FCOLTAB 確認 demo 未載入；主題色盤重映射公式與係數表

格式證據見 EVIDENCE.md。所有解碼規則皆由原版檔案與 WRMS.EXE 反組譯驗證，
未證實者標記「待證據」，不假裝解出。
"""

import argparse
import base64
import hashlib
import json
import os
import struct
import sys
import wave
import zlib
from pathlib import Path

VERSION = "v21"  # v23實質更新：最終盤點final_audit+計數一致性修正（data表legacy2/SFX60）
# SFX 取樣率：EXE 載入常式 0x33b4a，ENGLISH 語系 ecx=0x1400，播放頻率=ecx*3=15360 Hz。
# v1 誤用 15000（那是 AUDIO QUALITY=10 的混音率上限，非素材取樣率）。
SFX_RATE = 15360
REPLAY_RATE = SFX_RATE
# SAM 樂器以 note 37（C）調音，播放率 = 3579546 // period(214) = 16726 Hz（EXE 0x33ebd）。
SAM_NOTE37_RATE = 16726

# ---------------------------------------------------------------------------
# 基礎工具
# ---------------------------------------------------------------------------

def sha1_of(data: bytes) -> str:
    return hashlib.sha1(data).hexdigest()


def png_bytes(width: int, height: int, rgba: bytes) -> bytes:
    """以標準庫寫出 RGBA PNG（無需 Pillow）。"""
    if len(rgba) != width * height * 4:
        raise ValueError("RGBA 資料長度與尺寸不符")
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # filter: None
        raw += rgba[y * stride:(y + 1) * stride]

    def chunk(tag: bytes, payload: bytes) -> bytes:
        return (struct.pack(">I", len(payload)) + tag + payload
                + struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)  # 8-bit RGBA
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))


def write_png(path: Path, width: int, height: int, rgba: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png_bytes(width, height, rgba))


def write_wav(path: Path, signed8: bytes, rate: int = REPLAY_RATE) -> None:
    """signed 8-bit PCM -> 16-bit WAV（相容性較佳）。"""
    path.parent.mkdir(parents=True, exist_ok=True)
    frames = bytearray()
    for b in signed8:
        v = b - 256 if b > 127 else b
        frames += struct.pack("<h", v << 8)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(bytes(frames))


# ---------------------------------------------------------------------------
# GSC3 解壓（WRMS.EXE depack 常式反組譯還原；28 個檔案 checksum 全數吻合）
#   檔頭 12 bytes："GSC3" + u32 checksum + u32 解壓後大小
#   token 首 byte：bit7=旗標，bits6-5=額外 byte 數(0-3)，bits4-0=值高位
#     值 = ((首byte & 0x1f) << (8*額外數)) | 後續 byte（big-endian 拼接），長度 = 值 + 1
#     旗標 0：literal，直接複製長度個 byte
#     旗標 1：back-reference，之後再讀一個距離：
#             首 byte bits7-6=額外 byte 數，bits5-0=值高位，距離 = 值 + 1
#             自輸出往回距離處逐 byte 複製長度個（可重疊）
#   checksum：c = rol32(c, 1) XOR byte，初值 0，對解壓後資料計算
# ---------------------------------------------------------------------------

def gsc3_checksum(data: bytes) -> int:
    c = 0
    for b in data:
        c = (((c << 1) | (c >> 31)) & 0xFFFFFFFF) ^ b
    return c


def gsc3_depack(data: bytes):
    """回傳 (解壓資料, 檔頭checksum, 計算checksum, 消耗byte數)。"""
    if data[:4] != b"GSC3" or len(data) < 12:
        raise ValueError("不是 GSC3 格式")
    stored_ck, size = struct.unpack_from("<II", data, 4)
    if size > 16 * 1024 * 1024:  # 壞檔 size 過大不無限解壓/吃記憶體（v10）
        raise ValueError(f"GSC3 解壓大小異常：{size}")
    src = 12
    # SCORBDAT 有一筆距離大於目前輸出位置的參照（原版緩衝區前段內容）；
    # 以零填充前綴處理後 checksum 仍完全吻合，故預留前綴。
    prefix = 8192
    out = bytearray(prefix)
    while len(out) - prefix < size:
        if src >= len(data):
            raise ValueError("GSC3 資料提前結束")
        b = data[src]; src += 1
        flag = b >> 7
        extra = (b >> 5) & 3
        val = b & 0x1F
        for _ in range(extra):
            if src >= len(data):
                raise ValueError("GSC3 資料提前結束")
            val = (val << 8) | data[src]; src += 1
        length = val + 1
        if flag == 0:
            if src + length > len(data):
                raise ValueError("GSC3 literal 超出資料範圍")
            out += data[src:src + length]
            src += length
        else:
            if src >= len(data):
                raise ValueError("GSC3 資料提前結束")
            b2 = data[src]; src += 1
            extra2 = b2 >> 6
            v = b2 & 0x3F
            for _ in range(extra2):
                if src >= len(data):
                    raise ValueError("GSC3 資料提前結束")
                v = (v << 8) | data[src]; src += 1
            dist = v + 1
            if dist > len(out):
                raise ValueError("GSC3 回溯距離超出輸出範圍")
            for _ in range(length):
                out.append(out[-dist])
    result = bytes(out[prefix:prefix + size])
    return result, stored_ck, gsc3_checksum(result), src


# ---------------------------------------------------------------------------
# 色盤：1024 bytes = 256 色 × [0, R, G, B]（byte0 恆為 0，RGB 為 8-bit）
# ---------------------------------------------------------------------------

def parse_palette(data: bytes):
    if len(data) != 1024:
        raise ValueError("色盤檔應為 1024 bytes")
    return [(data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]) for i in range(256)]


def indexed_to_rgba(indexed: bytes, palette, transparent_index=None) -> bytes:
    out = bytearray(len(indexed) * 4)
    for i, idx in enumerate(indexed):
        r, g, b = palette[idx]
        o = i * 4
        out[o] = r; out[o + 1] = g; out[o + 2] = b
        out[o + 3] = 0 if (transparent_index is not None and idx == transparent_index) else 255
    return bytes(out)


def palette_swatch_rgba(palette, cell=16):
    """16×16 色票圖。"""
    w = h = 16 * cell
    out = bytearray(w * h * 4)
    for i, (r, g, b) in enumerate(palette):
        cx, cy = (i % 16) * cell, (i // 16) * cell
        for y in range(cy, cy + cell):
            base = (y * w + cx) * 4
            for x in range(cell):
                o = base + x * 4
                out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255
    return w, h, bytes(out)


# ---------------------------------------------------------------------------
# v2：主題色盤重映射（EXE 0x10528；回合開始暫時單色調效果，非常態顯示色）
#   gray=(2R+5G+B)//8，僅前 176 色，R'=gray*cr//256 等。主題 id 表（0x106cc）：
#   0 FOREST、1 SNOW、2 MARS、3 HELL、4 DESERT、5 BEACH、6 CANDY、7 NAM、8 JUNK、9 GEIGER
# ---------------------------------------------------------------------------

THEME_NAMES = ["FOREST", "SNOW", "MARS", "HELL", "DESERT",
               "BEACH", "CANDY", "NAM", "JUNK", "GEIGER"]
REMAP_COEF = {0: (240, 256, 224), 1: (224, 240, 256), 2: (256, 224, 192),
              3: (256, 240, 224), 4: (256, 240, 224), 5: (256, 240, 224),
              6: (256, 224, 192), 7: (240, 256, 224), 8: (224, 240, 256),
              9: (240, 256, 224)}
FOLDER_THEME = {"SNOW": 1, "MARS": 2, "HELL": 3}  # demo 包內主題資料夾


def remap_palette(palette, theme_id):
    """依 EXE 0x10528 公式重映射前 176 色（176–255 固定區不動）。"""
    cr, cg, cb = REMAP_COEF[theme_id]
    out = []
    for i, (r, g, b) in enumerate(palette):
        if i < 176:
            gray = (2 * r + 5 * g + b) // 8
            out.append((gray * cr // 256, gray * cg // 256, gray * cb // 256))
        else:
            out.append((r, g, b))
    return out


# ---------------------------------------------------------------------------
# WORMS.SFX 67 段用途對照（EXE 播放常式 0x33c1d，v8 掃描 60 個呼叫點）
#   檔頭 2048 bytes：start[256] u32 + end[256] u32，PCM 自 0x800 起；
#   有效段 0–66，end[66]=檔案大小-2048，每段長度皆 256 倍數。
#   標記：證實=上下文直接證明事件；推測=事件類別可定、確切台詞未證；未用=demo 無呼叫點。
# ---------------------------------------------------------------------------

SFX_SEGMENTS = [
    # v8：依 EXE 全 obj1 掃描 call 0x33c1d 共 60 呼叫點＋變數段來源逐段核對
    ("復仇語音(語音分派)", "證實"), ("死亡語音(與47隨機二選一)", "證實"),
    ("同隊受傷語音", "證實"), ("落地哼聲變體", "證實"),
    ("落地哼聲變體", "證實"), ("落地哼聲變體", "證實"),
    ("翻滾聲變體", "證實"), ("翻滾聲變體", "證實"), ("翻滾聲變體", "證實"),
    ("同姿勢語音(語音分派)", "證實"), ("頭栽聲(state13)", "證實"),
    ("擊飛聲", "證實"), ("霰彈槍聲", "證實"), ("霰彈投射生成聲", "證實"),
    ("落水濺水聲", "證實"), ("自傷語音", "證實"),
    ("引信接近語音變體", "證實"), ("環境聲(炸藥連鎖後計數器)", "證實"),
    ("瞬移消失/出現聲", "證實"), ("同隊受傷語音變體", "證實"),
    ("頭栽語音(state13)", "證實"), ("連射槍聲", "證實"),
    ("蓄力語音變體", "證實"), ("引信接近語音變體", "證實"),
    ("近鄰同隊語音", "證實"), ("踉蹌語音(state14)", "證實"),
    ("前端確認音", "證實"), ("敵方受傷語音變體", "證實"),
    ("閒置語音變體", "證實"), ("炸藥引信嗶聲", "證實"),
    ("確認/選單短嗶聲", "證實"), ("引信接近語音變體", "證實"),
    ("跳躍語音(無呼叫點)", "不可達"), ("跳躍語音(無呼叫點)", "不可達"),
    ("閒置語音(回合>150tick)", "證實"), ("敵方受傷語音變體", "證實"),
    ("敵方受傷語音變體", "證實"), ("神風衝刺聲", "證實"),
    ("地雷/炸藥放置聲+溺水語音", "證實"), ("連續受傷語音", "證實"),
    ("地雷落地撞擊聲", "證實"), ("投射物/實體落水聲", "證實"),
    ("飛出地圖外墜落聲", "證實"), ("發射聲", "證實"),
    ("噴火鑽噪聲", "證實"), ("TIME'S UP 語音", "證實"),
    ("忍者繩附著聲(demo武器未開放)", "不可達"), ("死亡語音(語音分派)", "證實"),
    ("閒置語音變體", "證實"), ("瞬移確認聲", "證實"),
    ("投降語音", "證實"), ("蓄力語音變體", "證實"),
    ("火焰拳聲", "證實"), ("氣動鑽/鋼樑放置聲", "證實"),
    ("大傷害語音", "證實"), ("爆炸聲", "證實"),
    ("未用(56為state/武器id非播放)", "不可達"), ("落水語音(語音分派)", "證實"),
    ("蓄力語音變體", "證實"), ("未用(無立即數呼叫)", "不可達"),
    ("敵方受傷語音(首次)", "證實"), ("demo不可達死路徑(計數器初值-1)", "不可達"),
    ("未用(62為state/武器id非播放)", "不可達"), ("忍者繩高速擺盪聲(demo武器未開放)", "不可達"),
    ("落入熔岩聲", "證實"), ("主題2落水聲(demo地圖不可達)", "不可達"),
    ("空襲確認/啟動聲", "證實"),
]

# v16：不可達9段與關鍵證據（60呼叫點0x33c1d全掃；可播58/67，TEST可試聽全67）
SFX_UNREACHED = {32:"跳躍語音無呼叫點",33:"跳躍語音無呼叫點",46:"忍者繩未開放",
    56:"立即數為state/武器id非播放",59:"無立即數呼叫",61:"計數器初值-1死路徑(0x12d1b)",
    62:"立即數為state/武器id非播放",63:"忍者繩未開放",65:"主題2落水demo不可達(0x16ffb)"}
SFX_EVIDENCE = {1:"0x1da36 死亡語音1/47隨機",13:"0x27995 霰彈生成音(手榴彈彈跳無音)",
    17:"0x2a3f3/0x2cbb1 環境音,計數器[0x5e9e0]由0x29a74設50",
    46:"0x1c17c 忍者繩",49:"0x19fd7 瞬移確認",61:"0x12d1b 初值-1",63:"0x2c23d 忍者繩"}

def parse_sfx(data: bytes):
    """回傳 [(start, end)] 共 67 段（PCM 區相對 offset）；格式不符丟 ValueError。"""
    if len(data) < 2048:
        raise ValueError("SFX 檔小於 2048 bytes 檔頭")
    starts = struct.unpack_from("<256I", data, 0)
    ends = struct.unpack_from("<256I", data, 1024)
    segs = []
    for i in range(67):
        if ends[i] < starts[i] or 2048 + ends[i] > len(data):
            raise ValueError(f"SFX 第 {i} 段 offset 超出範圍")
        segs.append((starts[i], ends[i]))
    # v16 檔頭驗證：67段連續銜接、每段256倍數、end[66]=PCM總長；
    # start/end[67:]為未初始化垃圾值(實測非零)，EXE只用0-66不可誤讀
    for i, (a, b) in enumerate(segs):
        if a != (segs[i-1][1] if i else 0) or (b-a) % 256:
            raise ValueError(f"SFX 第 {i} 段不連續或非256倍數")
    if segs[-1][1] != len(data) - 2048:
        raise ValueError("SFX end[66] 與 PCM 總長不符")
    return segs


# ---------------------------------------------------------------------------
# v2：.ARM 音樂序列完整解析（EXE 載入器 0x34e66、row 解碼 0x34cf2、
#   效果 0x348c5/0x34692、音符觸發 0x34093、音高表 0x31cb6/0x33ef6）
#   佈局（u32 LE）：0:"ARMED1\0" 7:0x82(未讀) 32:名稱欄[32] 64:channels(<=8)
#   68:patterns 72:order u8[256](0xFF 結尾) 328:初始 pan u8[32]
#   360:instruments 364:樂器表每筆 12 bytes (length, loop_field, volume)
#   其後 pattern 資料 channel-major：for ch: for pat: 64 rows，
#   每 row 6-byte cell [note, instrument, eff1, param1, eff2, param2]（1-based），
#   cell 前 0xFF,n 前綴 = 該 cell 連續重複 n rows。
#   SAM 樣本依樂器 length 串接；loop 起點 = 樣本起點 + loop_field - 2（0=不 loop）。
#   音高：period 表 [1712..907]>>octave，播放率 3579546//period Hz，note37=C。
#   時序：PIT IRQ 72.113 Hz，tempo 累加器初始 0xB6DB（125 BPM），speed 初始 6。
# ---------------------------------------------------------------------------

ARM_PERIOD_SRC = [1712, 1616, 1525, 1440, 1357, 1281, 1209, 1141, 1077, 1017, 961, 907]
ARM_PERIODS = [ARM_PERIOD_SRC[s] >> o for o in range(10) for s in range(12)]
ARM_IRQ_HZ = 1193182 / 0x40A2
ARM_TEMPO_INC_INIT = 0xB6DB
ARM_EFFECT_NAMES = {1: "porta up", 2: "porta down", 3: "tone portamento",
                    4: "vibrato", 5: "loop off(param=1)", 9: "sample offset",
                    10: "volume slide", 11: "set pan", 12: "set volume",
                    13: "pattern break(BCD)", 14: "extended",
                    15: "speed/tempo"}


def arm_note_name(note):
    names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
    idx = note - 1
    return f"{names[idx % 12]}{idx // 12}"


def parse_arm(data: bytes):
    """解析 ARM，回傳 dict（含 _grid 展開 cell、驗證旗標）。格式不符丟 ValueError。"""
    if len(data) < 364 or data[:3] != b"ARM":
        raise ValueError("不是 ARMED1 格式")
    channels, patterns = struct.unpack_from("<II", data, 64)
    if not (1 <= channels <= 8):
        raise ValueError(f"ARM channels={channels} 超出 1–8")
    order = []
    for b in data[72:328]:
        if b == 0xFF:
            break
        order.append(b)
    pan_init = [(b << 4) & 0xFF for b in data[328:328 + channels]]
    ninst = struct.unpack_from("<I", data, 360)[0]
    if ninst > 64 or patterns > 256 or 364 + ninst * 12 > len(data):  # 壞檔不爆迴圈（v10）
        raise ValueError(f"ARM ninst={ninst}/patterns={patterns} 異常")
    instruments = []
    off = 0
    for i in range(ninst):
        length, loop_field, volume = struct.unpack_from("<III", data, 364 + i * 12)
        instruments.append({
            "index": i + 1, "sam_offset": off, "length": length,
            "loop_field": loop_field,
            "loop_start": (loop_field - 2) if loop_field else None,
            "loop_length": (length - (loop_field - 2)) if loop_field else None,
            # v18 loop稽核：loop段必至樣本尾（實測四首皆exact）、比例與音量正規化
            "loop_end_exact": (loop_field - 2 + (length - (loop_field - 2)) == length) if loop_field else None,
            "loop_ratio": round((length - (loop_field - 2)) / length, 4) if loop_field and length else None,
            "volume_norm": round(volume / 255, 4),
            "volume": volume})
        off += length
    p = 364 + ninst * 12
    grid = {}
    stored = ff_repeat = 0
    for c in range(channels):
        for pat in range(patterns):
            rows = []
            while len(rows) < 64:
                repeat = 1
                if p + 6 > len(data):
                    raise ValueError("ARM 資料提前結束")
                if data[p] == 0xFF:
                    if p + 8 > len(data):
                        raise ValueError("ARM 資料提前結束")
                    repeat = data[p + 1]
                    if repeat == 0:
                        raise ValueError("ARM repeat=0 異常")
                    p += 2
                    ff_repeat += 1
                cell = tuple(data[p:p + 6])
                p += 6
                stored += 1
                rows.extend([cell] * repeat)
            if len(rows) != 64:
                raise ValueError(f"ARM ch{c} pat{pat} rows={len(rows)} != 64")
            grid[(c, pat)] = rows
    expanded = [cell for cells in grid.values() for cell in cells]
    notes = [c[0] for c in expanded if c[0]]
    return {
        "magic": data[:7].decode("latin1"), "byte7": data[7],
        "name_field": data[32:64].decode("latin1").strip("\x00 "),
        "channels": channels, "patterns": patterns, "order": order,
        "pan_init": pan_init, "instruments": instruments,
        "sam_total_from_table": off, "consumed": p, "file_size": len(data),
        "stored_cells": stored, "ff_repeat_cells": ff_repeat,
        "note_on_expanded": len(notes),
        "note_range": [min(notes), max(notes)] if notes else None,
        "effects_used": sorted({t for c in expanded for t in (c[2], c[4]) if t}),
        # v18 ARM稽核：byte7=0x82未讀、loop/零音量樂器、壓縮比
        "byte7_note": "0x82，EXE載入器0x34e66未讀",
        "loop_instruments": [i["index"] for i in instruments if i["loop_length"]],
        "zero_volume_instruments": [i["index"] for i in instruments if i["volume"] == 0],
        "low_volume_instruments": [i["index"] for i in instruments if 0 < i["volume"] < 64],
        "stored_ratio": round(stored / max(1, channels * patterns * 64), 4),
        "sam_bytes_per_instrument": round(off / ninst, 1) if ninst else None,
        "checks": {
            "consumed_exactly": p == len(data),
            "order_patterns_valid": all(x < patterns for x in order),
            "notes_le_120": all(c[0] <= 120 for c in expanded),
            "instruments_valid": all(c[1] <= ninst for c in expanded),
            "loop_fields_valid": all(
                i["loop_field"] == 0 or 3 <= i["loop_field"] <= i["length"]
                for i in instruments),
            "volumes_le_255": all(i["volume"] <= 255 for i in instruments)},
        "_grid": grid}


def arm_simulate(song):
    """依 order 播放一遍：回傳 (時長秒, 事件清單)。speed/tempo 依效果 15 更新。"""
    grid, order, channels = song["_grid"], song["order"], song["channels"]
    speed, inc, duration, events = 6, ARM_TEMPO_INC_INIT, 0.0, []
    for pos, pat in enumerate(order):
        row, break_to = 0, None
        while row < 64:
            row_events = []
            for c in range(channels):
                cell = grid[(c, pat)][row]
                if cell[0] or cell[1] or cell[2] or cell[4]:
                    row_events.append({
                        "order_pos": pos, "pattern": pat, "row": row, "channel": c,
                        "note": cell[0],
                        "note_name": arm_note_name(cell[0]) if cell[0] else None,
                        "instrument": cell[1],
                        "eff": [[cell[2], cell[3]], [cell[4], cell[5]]],
                        "time_sec": round(duration, 4)})
                for t, par in ((cell[2], cell[3]), (cell[4], cell[5])):
                    if t == 15:
                        if 1 <= par < 64:
                            speed = par
                        elif par >= 64:
                            inc = (par << 18) // 700
                    elif t == 13:
                        break_to = (par >> 4) * 10 + (par & 15)
            # 每 row 的 speed/tick_sec 供播放器逐 tick 效果對齊（v8 C44/C70）
            tick_sec = 1.0 / (ARM_IRQ_HZ * inc / 65536)
            for ev in row_events:
                ev["speed"] = speed
                ev["tick_sec"] = round(tick_sec, 6)
                ev["row_sec"] = round(speed * tick_sec, 6)
            events.extend(row_events)
            duration += speed * tick_sec
            row += 1
            if break_to is not None:
                break
    return round(duration, 2), events


def arm_to_midi(song, events, duration):
    """事件轉標準 MIDI（format 1）。note37=C5(MIDI 72)，故 MIDI note = note+35。
    音符長度取至同 channel 下一音符或曲終；效果不轉（見事件 JSON）。"""
    ppq = 480
    def vlq(n):
        out = [n & 0x7F]
        n >>= 7
        while n:
            out.append(0x80 | (n & 0x7F))
            n >>= 7
        return bytes(reversed(out))
    def track(evts):
        body = b""
        last = 0
        for tick, payload in sorted(evts, key=lambda e: e[0]):
            body += vlq(max(0, tick - last)) + payload
            last = tick
        body += vlq(0) + b"\xff\x2f\x00"
        return b"MTrk" + struct.pack(">I", len(body)) + body
    # tempo 軌：固定 500000 us/四分音符，tick = 秒 * ppq * 2
    tracks = [track([(0, b"\xff\x51\x03" + struct.pack(">I", 500000)[1:])])]
    by_ch = {}
    for e in events:
        if e["note"]:
            by_ch.setdefault(e["channel"], []).append(e)
    for c in range(song["channels"]):
        evts = []
        notes = by_ch.get(c, [])
        cur_inst = None
        for i, e in enumerate(notes):
            start = int(e["time_sec"] * ppq * 2)
            end_sec = notes[i + 1]["time_sec"] if i + 1 < len(notes) else duration
            end = max(start + 1, int(end_sec * ppq * 2))
            if e["instrument"] and e["instrument"] != cur_inst:
                cur_inst = e["instrument"]
                evts.append((start, bytes([0xC0 | c, min(127, cur_inst - 1)])))
            vol = 100
            if cur_inst and cur_inst <= len(song["instruments"]):
                vol = max(1, min(127, song["instruments"][cur_inst - 1]["volume"] // 2))
            midi_note = max(0, min(127, e["note"] + 35))
            evts.append((start, bytes([0x90 | c, midi_note, vol])))
            evts.append((end, bytes([0x80 | c, midi_note, 0])))
        tracks.append(track(evts))
    header = b"MThd" + struct.pack(">IHHH", 6, 1, len(tracks), ppq)
    return header + b"".join(tracks)


# ---------------------------------------------------------------------------
# v2：ICONS 武器對照（EXE 武器表 0x5c266，30 筆×20 bytes）與 sprite 切格
#   ICONS 24×24、13 欄×4 列（彩色列 0–1、剪影列 2–3，偏移+15360）
#   WORMS sheet 16×16、20 欄×48 列=960 格（索引公式 EXE 0x1dd42）
# ---------------------------------------------------------------------------

ICON_WEAPONS = [  # (表序, 名稱, 欄, 列)；欄/列為 None 表示無圖示
    (0, "BAZOOKA", 0, 0), (1, "HOMING MISSILE", 1, 0), (2, "GRENADE", 2, 0),
    (3, "CLUSTER BOMB", 3, 0), (4, "SHOTGUN", 4, 0), (5, "UZI", 5, 0),
    (6, "FIRE PUNCH", 6, 0), (7, "DRAGONBALL", 7, 0), (8, "DYNAMITE", 8, 0),
    (9, "MINE", 9, 0), (10, "AIRSTRIKE", 10, 0), (11, "TELEPORT", 11, 0),
    (12, "BLOWTORCH", 12, 0), (13, "PNEUMATIC DRILL", 0, 1),
    (14, "NINJA ROPE", 1, 1), (15, "BUNGEE", 2, 1), (16, "GIRDERS", 3, 1),
    (17, "KAMIKAZE", 4, 1), (18, "PROD", 5, 1), (19, "(空白)", None, None),
    (20, "(空白)", None, None), (21, "(空白)", None, None),
    (22, "SKIP GO", 9, 1), (23, "SURRENDER", 10, 1),
    (24, "BANANA BOMB", 7, 1), (25, "MINIGUN", 6, 1), (26, "SHEEP", 8, 1),
    (27, "CLUSTER BOMB(重複)", 3, 0), (28, "UZI(重複)", 5, 0),
    (29, "MINE(重複)", 9, 0),
]
# WORMS sheet 列分類（目視推定，非 EXE 字串者僅供對照；逐狀態幀表待證據）
SPRITE_ROW_LABELS = [
    "火箭筒瞄準+數字", "追蹤飛彈瞄準+空降箱", "手榴彈瞄準", "集束彈瞄準+PAUSED",
    "霰彈槍瞄準+DEMO", "UZI瞄準", "藍色特效瞄準", "藍色特效", "藍色特效",
    "站立/待機", "黃帽站立", "蹲/受傷", "炸藥瞄準", "低姿勢序列", "低姿勢序列",
    "低姿勢序列", "瞬移特效", "動作序列", "動作序列", "動作序列", "投射物旋轉",
    "忍者繩", "投射物/道具", "蹦極/繩索", "神風", "探身/瞄準", "站立/瞄準變體",
    "站立/瞄準變體", "站立/瞄準變體", "射擊動作", "射擊動作", "射擊動作",
    "射擊動作", "射擊動作", "爆炸星/白圓", "爆炸星/白圓", "爆炸圓/箭頭",
    "文字條+香蕉", "綿羊/動作", "走路/跳躍", "動作序列", "動作序列", "動作序列",
    "白色圓形幀", "墜落/翻滾", "墜落/翻滾", "鋼樑+文字條", "鋼樑+文字條/火焰",
]


# anim_table 0x5b38e 67筆 (start,end)，與 reference_tables.json data 同源（v16 sprite對照）
ANIM_RANGES = [(20,25),(131,138),(151,158),(171,178),(0,5),(500,515),(40,45),(340,355),
 (360,375),(380,395),(220,244),(0,5),(520,530),(260,303),(560,582),(420,438),(80,85),
 (120,131),(140,151),(160,171),(100,105),(200,215),(0,5),(320,339),(339,320),(60,65),
 (180,187),(186,187),(187,188),(188,190),(190,193),(0,5),(460,491),(490,491),(60,65),
 (540,552),(0,5),(500,515),(0,5),(760,765),(800,820),(820,840),(840,860),(20,25),
 (131,138),(151,158),(171,178),(780,785),(582,610),(610,638),(638,666),(0,5),(0,5),
 (667,678),(0,5),(500,515),(0,5),(900,916),(131,120),(151,140),(171,160),(0,5),(0,5),
 (0,5),(880,884),(884,888),(884,893)]

def crop_indexed(indexed, sheet_w, x, y, w, h):
    out = bytearray(w * h)
    for row in range(h):
        src = (y + row) * sheet_w + x
        out[row * w:(row + 1) * w] = indexed[src:src + w]
    return bytes(out)


# ---------------------------------------------------------------------------
# 資源判定表（尺寸/色盤/透明索引皆經渲染驗證，見 EVIDENCE.md）
#   key: DATA 下相對路徑（大寫）；值: (寬, 高, 色盤相對路徑或 'STEM', 透明索引或 None, 說明)
# ---------------------------------------------------------------------------

IMAGE_SPECS = {
    "MARS/LOGO1.WRW": (320, 200, "STEM", None, "Ocean 商標圖（GSC3）"),
    "MARS/LOGO2.WRW": (320, 200, "STEM", None, "Team17 商標圖（GSC3）"),
    "MARS/LOGO3.WRW": (320, 240, "STEM", None, "WORMS! 標題圖（raw 8bpp，無檔頭）"),
    "MARS/WLOGO": (320, 169, "MARS/COLTAB1", None, "WORMS 紅色商標（GSC3）"),
    "MARS/WORMS": (320, 768, "MARS/COLTAB1", 128, "蟲/武器 sprite sheet（GSC3；16×16 格、20欄×48列=960格，EXE 0x1dd42；逐狀態幀表待證據）"),
    "MARS/ICONS": (320, 96, "MARS/COLTAB1", 128, "武器圖示 sheet（GSC3；24×24 格、13欄×4列，武器對照見 EXE 表 0x5c266）"),
    "MARS/SCORB": (320, 32, "MARS/COLTAB1", None, "計分板/WIND 風力條底圖（GSC3）"),
    "MARS/SCORBDAT": (320, 12, "MARS/COLTAB1", None, "計分板漸層條（GSC3；回溯前置 2 bytes 證實為 BSS 零）"),
    "MARS/KODATA": (288, 56, "MARS/COLTAB1", None, "KO 能量條（GSC3；4 條 288×14，左條133+KO徽章22+右條133，EXE 0x11910）"),
    "MARS/FONT1": (480, 8, "MARS/COLTAB1", 128, "小字型（raw；字格 8×8，字元自空白起）"),
    "MARS/FONT2": (296, 24, "MARS/COLTAB1", 128, "隊伍名小字型（raw；4 色變體各 296×6，字格 5×6）"),
    "MARS/FRONTFNT": (320, 40, "MARS/COLTAB1", None, "前端大字型（GSC3；字格 10×10，2 色）"),
    "MARS/LAYER2": (432, 192, "MARS/COLTAB1", 128, "火星背景中層（GSC3）"),
    "MARS/LAYER3": (432, 192, "MARS/COLTAB1", None, "火星背景遠層（GSC3）"),
    "HELL/BACK1": (432, 192, "HELL/COLTAB1", 128, "地獄背景中層（GSC3）"),
    "HELL/BACK2": (432, 192, "HELL/COLTAB1", None, "地獄背景遠層（GSC3）"),
    "PICS/L1H": (960, 400, "SNOW/COLTAB1", 128, "地形圖 1（主題 id=1 SNOW 雪地；raw，前 4 bytes 為主題編號。v1 誤用 HELL 色盤已更正）"),
    "PICS/L1S": (960, 400, "SNOW/COLTAB1", 128, "地形圖（SNOW 舊格式遺留檔，demo 硬編碼不載入；raw，首 dword 無主題 id）"),
    "PICS/L2H": (960, 400, "HELL/COLTAB1", 128, "地形圖 2（主題 id=3 HELL 地獄；raw，前 4 bytes 為主題編號）"),
}
# PICS/SC*.WRW 截圖圖 320×168，色盤同名 .WCT
for _sc in ["SC0", "SC1", "SC2", "SC3", "SC4", "SC5", "SC6", "SC7", "SC8", "SC9", "SCA", "SCB"]:
    IMAGE_SPECS[f"PICS/{_sc}.WRW"] = (320, 168, "STEM", None, "展示截圖圖（GSC3）")

# 水波/熔岩：5 層 × 8 幀，每幀 216×11（EXE 常數：幀距 0x948=2376、層距 0x4a40=19008）
WAVE_SPECS = {
    # WATER 常態色由主題色盤決定：SNOW 藍階為水；MARS 同索引綠階是 snot（鼻涕），
    # 故以 SNOW 色盤預覽。HELL 以 LAVA 取代。
    "WATER": ("SNOW/COLTAB1", "水波（GSC3；5 層×8 幀，每幀 216×11；SNOW 色盤為常態水色）"),
    "HELL/LAVA": ("HELL/COLTAB1", "熔岩波（GSC3；5 層×8 幀，每幀 216×11）"),
}
WAVE_W, WAVE_H, WAVE_LAYERS, WAVE_FRAMES = 216, 11, 5, 8

PALETTE_NAMES = {"COLTAB1", "FCOLTAB"}  # 或副檔名 .WCT

# 關鍵資源契約（v9 C3-01）：與一鍵合併、assets.js detect/import 共用同一組關鍵檔
REQUIRED_RESOURCE_KEYS = ("MARS/LOGO3.WRW", "MARS/WORMS", "MARS/ICONS",
                          "PICS/L1H", "PICS/L2H", "AUDIO/WORMS.SFX", "MARS/COLTAB1")
KEY_OUTPUT_FILES = ("image/mars/logo3.png", "image/mars/worms.png",
                    "image/mars/icons.png", "image/pics/l1h.png",
                    "image/pics/l2h.png", "data/manifest.json")
MIN_RESOURCE_COUNT = 60

# v11 素材接線盤點：demo 未載入遺留檔（EXE 全字串搜尋無 FCOLTAB/L1S/l1s，
# 只有 data/pics/l1h(.tab) 0x51000 與 l2h(.tab) 0x51020；COLTAB 只有各主題 coltab1）
LEGACY_UNLOADED = {
    "MARS/FCOLTAB": "EXE 無 FCOLTAB/fcoltab 字串與載入點；前176色洋紅保留標記，疑完整版前端色盤",
    "PICS/L1S": "EXE 無 L1S/l1s 字串；雪地地形硬編碼 data/pics/l1h（0x51000, xref 0x24661）",
    "PICS/L1S.TAB": "EXE 無 L1S.TAB 字串；高度表只載 l1h.tab（0x5100e）與 l2h.tab（0x5102e）",
}

def legacy_forensics(by_key):
    """v20 追查：FCOLTAB/L1S/L1S.TAB 格式鑑識（實檔計算，非硬編碼）。
    結論：三檔格式完整可解，但 EXE 無任何變體字串（FCOL/fcol/L1S/l1s 全搜尋 0 命中，
    coltab 僅各主題 coltab1 0x50031-0x501c5、pics 僅 l1h/l2h 0x51000/0x51020），
    demo 未載入維持 legacy；全量提取輸出供研究，slim 略過。"""
    out = {"exe_string_variants_searched": ["FCOLTAB","fcoltab","FCOL","fcol",
           "L1S","l1s","L1s"], "exe_hits": 0,
           "exe_coltab_strings": "DATA\\<主題>\\coltab1 x10 (0x50031-0x501c5)",
           "exe_pics_strings": "data/pics/l1h(.tab) 0x51000/0x5100e, l2h(.tab) 0x51020/0x5102e"}
    f = by_key.get("MARS/FCOLTAB")
    if f:
        pal = parse_palette(f.data)
        out["fcoltab"] = {
            "bytes": f.size, "format": "256色 [0,R,G,B]，與COLTAB1同格式",
            "reserved_magenta": sum(1 for c in pal[:176] if tuple(c) == (255, 0, 255)),
            "reserved_range": "0-175 全洋紅(255,0,255)=主題色區保留標記",
            "fixed_range": "176-255 與各主題COLTAB1固定區相同（remap 0x10528亦只改前176）",
            "distinct_colors": len({tuple(c) for c in pal})}
        for theme in ("MARS", "SNOW", "HELL"):
            c = by_key.get(f"{theme}/COLTAB1")
            if c:
                cp = parse_palette(c.data)
                out["fcoltab"][f"same_as_{theme.lower()}_coltab1"] = \
                    [i for i in range(256) if tuple(pal[i]) == tuple(cp[i])]
    l1s, l1h = by_key.get("PICS/L1S"), by_key.get("PICS/L1H")
    if l1s:
        d = l1s.data
        out["l1s"] = {"bytes": l1s.size, "format": "960x400 raw索引圖，透明索引128",
            "theme_id_dword": int.from_bytes(d[:4], "little"),
            "theme_id_note": "首dword為128,128,128,128透明像素，無主題id（L1H=1 SNOW/L2H=3 HELL）",
            "distinct_indices": len(set(d)), "transparent_pixels": d.count(128),
            "nontransparent_pixels": len(d) - d.count(128)}
        if l1h:
            out["l1s"]["same_bytes_as_l1h"] = sum(a == b for a, b in zip(d, l1h.data))
            out["l1s"]["diff_bytes_vs_l1h"] = len(d) - out["l1s"]["same_bytes_as_l1h"]
    tab = by_key.get("PICS/L1S.TAB")
    if tab:
        dec = tab.decoded or b""
        vals = [int.from_bytes(dec[i*4:i*4+4], "little") for i in range(len(dec)//4)]
        out["l1s_tab"] = {"bytes": tab.size, "format": "GSC3壓縮（L1H/L2H.TAB為raw）",
            "decompressed_bytes": len(dec), "entries": len(vals),
            "entry_format": "960個u32 LE主地表高度，與l1h.tab同格式",
            "height_min": min(vals) if vals else None,
            "height_max": max(vals) if vals else None,
            "gsc3_checksum_ok": tab.checksum_ok}
    return out


def mars_theme_audit(by_key):
    """v22：MARS主題檔案完整性。demo MARS資料夾19檔多為前端共用素材，
    主題專屬地形/背景/音樂缺檔（EXE字串證據），故MARS不可玩主題；
    SNOW/HELL地形在PICS、WATER為檔案非資料夾。"""
    mars = sorted(k.split("/",1)[1] for k in by_key if k.startswith("MARS/"))
    missing = [
        {"path":"DATA\\MARS\\mlayer2","evidence":"0x5007d","note":"火星背景中層未附"},
        {"path":"DATA\\MARS\\mlayer3","evidence":"0x5008f","note":"火星背景遠層未附"},
        {"path":"DATA\\MARS\\snot","evidence":"0x500a1","note":"火星水面(snot)未附"},
        {"path":"DATA\\MARS\\land1","evidence":"0x500b0","note":"火星地形未附"},
        {"path":"DATA\\MARS\\LOADING.WRW/.WCT","evidence":"0x502dc/0x502f2","note":"載入圖未附"},
        {"path":"data\\audio\\wo-mars.arm/.sam","evidence":"0x5110a","note":"火星音樂未附"}]
    return {"folder_files": mars, "folder_count": len(mars),
            "frontend_shared": [f for f in mars if f not in ("LAYER2","LAYER3","FCOLTAB")],
            "theme_specific_present": ["LAYER2","LAYER3","COLTAB1"],
            "missing": missing, "playable": False,
            "note": "缺land1/mlayer/snot/wo-mars，MARS僅前端素材來源，非可玩主題；"
                    "LAYER2/3為火星背景圖可作追加背景變體",
            "variant_additions": [
                {"name":"雪地地形變體L1S","files":["image/pics/l1s.png","data/l1s.tab.json"],
                 "note":"HTML5追加：960x400+960高度，與L1H同格式可互換"},
                {"name":"前端色盤模板FCOLTAB","files":["image/palette/mars_fcoltab.png",
                 "data/mars_fcoltab.palette.json"],
                 "note":"HTML5追加：前176洋紅保留，填主題色後作前端色盤變體"}]}

def reference_breakdown(index_files):
    """v20：reference966 中間格式逐類分解（整表已驅動，slim略過非漏接）。"""
    import re as _re
    groups = [("worms_frames逐幀", r"image/mars/worms_frames/.*"),
              ("icons切片", r"image/mars/icons/.*"),
              ("kodata切片", r"image/mars/kodata/.*"),
              ("palette色票圖", r"image/palette/.*"),
              ("indexed索引bin", r"data/indexed/.*"),
              ("decompressed解壓bin", r"data/decompressed/.*"),
              ("raw複本", r"data/raw/.*"),
              ("MIDI轉出", r".*\.mid"),
              ("raw_ARM複本", r"data/music/[^/]+\.arm")]
    out, counted = {}, set()
    for name, pat in groups:
        files = [f for f in index_files if f["usage"] == "reference"
                 and _re.fullmatch(pat, f["path"])]
        out[name] = {"files": len(files), "bytes": sum(f["bytes"] for f in files)}
        counted.update(f["path"] for f in files)
    rest = [f for f in index_files if f["usage"] == "reference"
            and f["path"] not in counted]
    out["其他"] = {"files": len(rest), "bytes": sum(f["bytes"] for f in rest),
                   "paths": [f["path"] for f in rest]}
    out["total"] = {"files": sum(v["files"] for v in out.values()),
                    "bytes": sum(v["bytes"] for v in out.values())}
    return out

# EXE 有載入字串但 demo 資料夾缺檔（完整版主題/語系/音樂，提取器無從輸出，勿誤認漏提取）
EXE_REFERENCED_MISSING = [
    {"path": "DATA\\MARS\\LOADING.WRW/.WCT", "evidence": "0x502dc/0x502f2 xref 0x145bc/0x145cb", "note": "demo 資料夾無此檔"},
    {"path": "DATA\\AUDIO\\WORMSA/G/F.SFX", "evidence": "0x5106d/0x51083/0x51099", "note": "其他語系 SFX，demo 只有 WORMS.SFX"},
    {"path": "data\\audio\\wo-forst/wo-mars/wo-ariz.arm/.sam", "evidence": "0x510dc/0x5110a/0x51138", "note": "其他主題音樂，demo 只有 drums/worms/ice/hell"},
    {"path": "DATA\\FORREST/DESERT/BEACH/CANDY/NAM/JUNK/GEIGER\\coltab1+land1", "evidence": "0x50031-0x501c5 主題表", "note": "完整版主題，demo 只有 SNOW/HELL 可玩地形"},
    {"path": "DATA\\MARS\\mlayer2/mlayer3/snot/land1", "evidence": "0x5007d/0x5008f/0x500a1/0x500b0", "note": "MARS 主題檔 demo 未附"},
]

def classify_output(rel):
    """v11：每個提取輸出標用途。game=遊戲直接引用；data=對照表由 Assets.loadDataTables 驅動；
    reference=逐幀/切片/indexed/MIDI 等研究用（sheet/整圖已驅動，逐格不重複載）；
    legacy=demo 未載入遺留檔輸出。"""
    r = rel.replace("\\", "/")
    # v22：FCOLTAB/L1S作HTML5追加主題變體入slim（標追加，非原版流程）
    if r in ("image/pics/l1s.png", "image/palette/mars_fcoltab.png"):
        return "game"
    if r in ("data/l1s.tab.json", "data/mars_fcoltab.palette.json"):
        return "data"
    if "l1s" in r or "fcoltab" in r:
        return "legacy"  # indexed bin等中間格式維持legacy
    if r in ("image/palette/mars_coltab1.png", "image/palette/snow_coltab1.png",
             "image/palette/hell_coltab1.png", "image/palette/mars_logo1.png", "image/palette/mars_logo2.png",
             "image/palette/mars_logo3.png",
             "image/palette/mars_coltab1_remap.png",
             "image/water_sheet.png", "image/hell/lava_sheet.png") or \
            (r.startswith("image/palette/pics_sc") and r.endswith(".png")):
        return "game"  # v12 ui 實際引用色票條（loading/menu/showcase/credits）
    if r.startswith(("image/mars/worms_frames/", "image/mars/icons/",
                     "image/mars/kodata/", "image/palette/", "data/indexed/",
                     "data/raw/", "data/decompressed/")) or r.endswith(".mid") \
            or (r.startswith("data/music/") and r.endswith(".arm")):
        # v15：water/lava sheet 為 game（WATER字串0x50004 xref0x108fd、lava 0x500d2 xref0x10774；
        # engine/ui 直接引用整表，舊版標reference被slim誤刪）；logo2/3色票ui實用同改game
        return "reference"
    if r.startswith("data/") and r.endswith(".json"):
        return "data"
    return "game"


def reference_of(rel):
    """v19 逐檔引用盤點：回傳 (kind, referenced_by, note)。
    kind=direct 檔名直接引用 / pattern 動態路徑 / data-table warmUp載入 /
    reference 研究用整表替代 / legacy demo未載入。slim 284 檔實測全有引用。"""
    import re as _re
    r = rel.replace("\\", "/")
    if r in ("image/pics/l1s.png", "image/palette/mars_fcoltab.png"):
        return ("direct", ["assets.js"], "v22 HTML5追加變體（雪地地形變體/前端色盤模板）")
    if r in ("data/l1s.tab.json", "data/mars_fcoltab.palette.json"):
        return ("data-table", ["assets.js"], "v22追加變體表，warmUp載入")
    if "l1s" in r or "fcoltab" in r:
        return ("legacy", [], "indexed中間格式，slim不輸出")
    if _re.fullmatch(r"image/(water|hell/lava)/layer\d_frame\d\.png", r):
        return ("pattern", ["engine.js","ui.js"], "逐幀 template layer0-4 x frame0-7 全載")
    if _re.fullmatch(r"image/pics/sc[0-9ab]\.png", r):
        return ("pattern", ["engine.js","ui.js"], "SC0-SCB showcase/選單底圖 template")
    if _re.fullmatch(r"image/palette/pics_sc[0-9ab]\.png", r):
        return ("pattern", ["ui.js"], "SC WCT色票 template")
    if _re.fullmatch(r"sound/worms_\d\d\.wav", r):
        return ("pattern", ["audio.js"], "SFX段 template，58/67遊戲內可觸發、測試全播")
    if _re.fullmatch(r"sound/music/[^/]+/[^/]+_inst\d\d\.wav", r):
        return ("pattern", ["audio.js","assets.js"], "樂器 template，逐首全用")
    if _re.fullmatch(r"data/music/[^.]+\.(arm|instruments)\.json", r):
        return ("pattern", ["audio.js","assets.js"], "ARM/樂器表 template")
    if _re.fullmatch(r"data/pics_sc[0-9ab]\.palette\.json", r):
        return ("pattern", ["ui.js","assets.js"], "SC色票JSON template")
    if r.startswith("data/") and r.endswith(".json"):
        return ("data-table", ["assets.js"], "DATA_TABLES登記，warmUp自動載入")
    if classify_output(r) == "reference":
        return ("reference", [], "研究用，整表/sheet已驅動不重複載，slim略過")
    return ("direct", ["engine.js","ui.js","assets.js"], "檔名直接引用")

# 程式引用但 slim 不在輸出者（定案，非漏接）
REFERENCED_ABSENT = [
    {"path": "image/mars/loading.png", "by": "ui.js",
     "reason": "LOADING原圖demo未附檔（字串0x502dc），有檔即顯示、無檔中文標示"},
    {"path": "sound/music/<song>.mid", "by": "assets.js midiPath",
     "reason": "MIDI轉出研究檔，遊戲播ARM JSON+樂器WAV，slim略過"},
    {"path": "data/music/<song>.arm", "by": "assets.js rawArmPath",
     "reason": "raw ARM複本研究用，遊戲讀.arm.json，slim略過"},
    {"path": "data/indexed/pics/l1s.bin",
     "by": "assets.js indexedPath",
     "reason": "L1S indexed中間格式，變體用l1s.png整圖，slim略過"},
    {"path": "image/palette/snow_coltab1_remap.png / hell_coltab1_remap.png",
     "by": "ui.js", "reason": "色票PNG未產出，改讀data/*.palette.json備援（v15）"},
]


class ExtractError(RuntimeError):
    """提取不完整（缺關鍵資源/有失敗）；stats 附帶供 GUI/CLI 顯示。"""
    def __init__(self, message, stats=None):
        super().__init__(message)
        self.stats = stats


def validate_resources(resources):
    """假原版/半套原版直接拒絕，不寫輸出（v9 C3-01）。"""
    keys = {r.key for r in resources}
    missing = [k for k in REQUIRED_RESOURCE_KEYS if k not in keys]
    if missing or len(resources) < MIN_RESOURCE_COUNT:
        raise ExtractError(
            "原版資源不完整，缺少關鍵檔：" + ("、".join(missing) if missing else "無") +
            f"（掃描到 {len(resources)} 個資源，完整原版應為 64 個）。"
            "請確認選擇的是完整原版 worms/DATA 資料夾，未寫出任何輸出。")


def ensure_output_outside(input_path, out_dir):
    """輸出不可在輸入內，避免遞迴膨脹污染原版（v9 C3-05）。"""
    inp = Path(input_path).resolve()
    out = Path(out_dir).resolve()
    if out == inp or inp in out.parents:
        raise ExtractError(f"輸出資料夾不可位於原版資料夾內：{out}（輸入：{inp}）。"
                           "請改選原版資料夾以外的位置。")
    if Path(out_dir).exists() and not Path(out_dir).is_dir():
        raise ExtractError(f"輸出路徑已存在且不是資料夾：{out_dir}")


def _child_ci(parent: Path, name: str):
    """不分大小寫找子目錄（Linux/macOS 小寫 data/audio 也認，v9 C3-06）。"""
    if not parent.is_dir():
        return None
    for c in parent.iterdir():
        if c.is_dir() and c.name.upper() == name.upper():
            return c
    return None


def _is_data_dir(c: Path):
    return c is not None and c.is_dir() and any(
        _child_ci(c, s) is not None for s in ("AUDIO", "MARS", "PICS"))


def find_data_dir(input_path: Path):
    """接受 worms/、DATA/、或包含 worms/DATA 的上層資料夾，回傳 DATA 資料夾 Path。"""
    p = Path(input_path)
    if _is_data_dir(p):
        return p
    for c in (_child_ci(p, "DATA"),
              _child_ci(_child_ci(p, "worms") or p, "DATA") if _child_ci(p, "worms") else None):
        if _is_data_dir(c):
            return c
    # 遞迴搜尋（限深度 4）：多份 DATA 時拒絕首命中，要求更精確路徑（v9 C3-06）
    if p.is_dir():
        matches = []
        base_depth = len(p.resolve().parts)
        for dirpath, dirnames, _ in os.walk(p):
            dp = Path(dirpath)
            if len(dp.resolve().parts) - base_depth >= 4:
                dirnames[:] = []
            if dp.name.upper() == "DATA" and _is_data_dir(dp):
                matches.append(dp)
                dirnames[:] = []
        if len(matches) > 1:
            raise ExtractError("找到多份 DATA 資料夾，請直接指定要用的 worms/DATA：\n" +
                               "\n".join(str(m) for m in matches))
        if matches:
            return matches[0]
    return None


class Resource:
    def __init__(self, data_dir: Path, path: Path):
        self.data_dir = data_dir
        self.path = path
        self.rel = path.relative_to(data_dir).as_posix()          # 原始大小寫
        self.key = self.rel.upper()                               # 判定用
        self.data = path.read_bytes()
        self.size = len(self.data)
        self.sha1 = sha1_of(self.data)
        self.kind = "未知"
        self.status = "待證據"      # 成功 / 部分（待證據） / 待證據 / 失敗
        self.note = ""
        self.decoded = None        # 解壓/原始索引資料
        self.checksum_ok = None
        self.arm = None            # .ARM 解析結果
        self.paired_arm = None     # .SAM 配對的 .ARM Resource
        self._sfx_segs = None
        self.classify()

    def classify(self):
        d, key, name = self.data, self.key, self.path.name.upper()
        ext = self.path.suffix.upper()
        if (ext == ".WCT" or name in PALETTE_NAMES) and self.size == 1024:
            self.kind = "色盤（256 色）"
            self.status = "成功"
            self.note = "每色 4 bytes [0,R,G,B]，byte0 恆為 0，RGB 8-bit"
            if name == "FCOLTAB":
                self.note += ("；前 176 色洋紅=主題色區保留標記，後 80 色為固定區；"
                              "demo 主程式不載入此檔（EXE 無字串/載入點），疑完整版前端色盤")
            self.decoded = d
        elif key in WAVE_SPECS:
            self.kind = "水波/熔岩幀格圖（GSC3）"
            self._depack()
            self.note = WAVE_SPECS[key][1]
        elif key in IMAGE_SPECS:
            w, h, _pal, _t, desc = IMAGE_SPECS[key]
            self.kind = f"索引圖 {w}×{h}" + ("（GSC3）" if d[:4] == b"GSC3" else "（raw）")
            self.note = desc
            if d[:4] == b"GSC3":
                self._depack()
            else:
                self.decoded = d
                self.status = "成功" if len(d) == w * h else "失敗"
                if len(d) != w * h:
                    self.note += f"；大小 {len(d)} 與 {w}×{h}={w*h} 不符"
        elif ext == ".TAB":
            self.kind = "地形高度表 .TAB" + ("（GSC3）" if d[:4] == b"GSC3" else "（raw）")
            self.note = ("960 個 u32 LE 主地表高度（編輯器高度曲線匯出，不含裝飾物；"
                         "EXE 唯一使用點 0x23f6e：出生點隨機 x∈[32,927]，接受 32<=TAB[x]<=334）")
            if d[:4] == b"GSC3":
                self._depack()
            else:
                self.decoded = d
                self.status = "成功" if len(d) == 3840 else "失敗"
        elif ext == ".SFX":
            self.kind = "音效庫 .SFX（67 段）"
            try:
                segs = parse_sfx(d)
                self.status = "成功"
                self.note = ("檔頭 2048 bytes：start[256]+end[256] u32 表，PCM 自 0x800 起，"
                             f"signed 8-bit，共 67 段（索引 0–66）；取樣率 {SFX_RATE} Hz（EXE 0x33b4a）；"
                             "段用途對照依呼叫點核對（見 sfx_segments.json）；"
                             "選單 TEST EFFECTS (0-67) 在 demo 未實作，標示與段數差 1")
                self._sfx_segs = segs
            except Exception as e:  # noqa: BLE001
                self.status = "失敗"
                self.note = f"SFX 檔頭解析失敗：{e}"
            self.decoded = d
        elif ext == ".SAM":
            self.kind = "音樂樣本庫 .SAM"
            # 邊界由配對 .ARM 樂器表決定，scan() 配對後更新狀態；先標部分
            self.status = "部分（待證據）"
            self.note = ("signed 8-bit PCM 樂器樣本串接（無檔頭）；邊界/loop 由配對 .ARM 樂器表決定，"
                         f"逐樂器以 note37 播放率 {SAM_NOTE37_RATE} Hz 匯出 WAV")
            self.decoded = d
        elif ext == ".ARM":
            self.kind = "音樂序列 .ARM（ARMED1）"
            try:
                song = parse_arm(d)
                self.arm = song
                ok = all(song["checks"].values())
                self.status = "成功" if ok else "部分（待證據）"
                dur, _ev = arm_simulate(song)
                self.note = (f"{song['channels']} channels、{song['patterns']} patterns、"
                             f"order {len(song['order'])}、樂器 {len(song['instruments'])}、"
                             f"音符 {song['note_on_expanded']}（音域 {song['note_range']}）、"
                             f"一遍約 {dur} 秒；匯出事件 JSON + MIDI（效果見 JSON）")
            except Exception as e:  # noqa: BLE001
                self.arm = None
                self.status = "失敗"
                self.note = f"ARM 解析失敗：{e}"
            self.decoded = d
        elif d[:4] == b"GSC3":
            self.kind = "GSC3 壓縮（用途未判定）"
            self._depack()
            self.note = "可解壓但尺寸/用途待證據；輸出解壓資料與 hex 報告"
            if self.status == "成功":
                self.status = "部分（待證據）"
        else:
            self.kind = "未知格式"
            self.status = "待證據"
            self.note = "原樣複製並附 hex 報告"
            self.decoded = d

    def _depack(self):
        try:
            out, stored, calc, consumed = gsc3_depack(self.data)
            self.decoded = out
            self.checksum_ok = (stored == calc)
            self.status = "成功" if self.checksum_ok and consumed == len(self.data) else "失敗"
            if not self.checksum_ok:
                self.note += "；GSC3 checksum 不吻合！"
        except Exception as e:  # noqa: BLE001
            self.status = "失敗"
            self.note += f"；GSC3 解壓失敗：{e}"

    # -- 預覽/提取共用 -------------------------------------------------------
    def palette_for(self, resources_by_key):
        spec = IMAGE_SPECS.get(self.key)
        pal_rel = None
        if spec:
            pal_rel = spec[2]
        elif self.key in WAVE_SPECS:
            pal_rel = WAVE_SPECS[self.key][0]
        if pal_rel == "STEM":
            pal_rel = self.key.rsplit(".", 1)[0] + ".WCT"
        if pal_rel and pal_rel in resources_by_key:
            return parse_palette(resources_by_key[pal_rel].data), pal_rel
        # 退回 MARS 色盤
        if "MARS/COLTAB1" in resources_by_key:
            return parse_palette(resources_by_key["MARS/COLTAB1"].data), "MARS/COLTAB1"
        return [(i, i, i) for i in range(256)], None

    def preview_image(self, resources_by_key):
        """回傳 (寬, 高, RGBA bytes) 或 None。"""
        if self.decoded is None:
            return None
        if self.kind.startswith("色盤"):
            return palette_swatch_rgba(parse_palette(self.data))
        if self.key in IMAGE_SPECS:
            w, h, _p, trans, _d = IMAGE_SPECS[self.key]
            indexed = bytearray(self.decoded[:w * h])
            if self.key in ("PICS/L1H", "PICS/L2H") and len(indexed) >= 4:
                indexed[0:4] = b"\x80\x80\x80\x80"  # 原版載入時以透明覆寫主題編號
            palette, _ = self.palette_for(resources_by_key)
            return w, h, indexed_to_rgba(bytes(indexed), palette, trans)
        if self.key in WAVE_SPECS:
            palette, _ = self.palette_for(resources_by_key)
            # 40 幀直向堆疊成一張 sheet
            return WAVE_W, WAVE_H * WAVE_LAYERS * WAVE_FRAMES, \
                indexed_to_rgba(self.decoded, palette, 128)
        return None

    def audio_segments(self):
        """SFX 回傳 67 段 [(名稱, signed8 bytes)]；SAM 依配對 ARM 樂器表切分
        （無配對時整檔一段）；其餘 None。"""
        ext = self.path.suffix.upper()
        if ext == ".SFX" and self._sfx_segs:
            return [(f"{self.path.stem.lower()}_{i:02d}",
                     self.data[2048 + s:2048 + e])
                    for i, (s, e) in enumerate(self._sfx_segs)]
        if ext == ".SAM":
            if self.paired_arm is not None and self.paired_arm.arm:
                return [(f"{self.path.stem.lower()}_inst{inst['index']:02d}",
                         self.data[inst["sam_offset"]:inst["sam_offset"] + inst["length"]])
                        for inst in self.paired_arm.arm["instruments"]]
            return [(self.path.stem.lower() + "_bank", self.data)]
        return None

    def info_text(self):
        lines = [
            f"檔案：{self.rel}",
            f"大小：{self.size:,} bytes",
            f"SHA-1：{self.sha1}",
            f"格式判定：{self.kind}",
            f"狀態：{self.status}",
            f"說明：{self.note}",
        ]
        if self.data[:4] == b"GSC3" and self.decoded is not None:
            lines.append(f"GSC3 解壓後：{len(self.decoded):,} bytes，"
                         f"checksum {'吻合' if self.checksum_ok else '不吻合'}")
        if self.path.suffix.upper() == ".TAB" and self.decoded and len(self.decoded) == 3840:
            vals = struct.unpack("<960I", self.decoded)
            lines.append(f"TAB：960 欄，min={min(vals)} max={max(vals)}，空欄(0)={vals.count(0)}")
            lines.append("前 20 欄：" + ", ".join(str(v) for v in vals[:20]))
        if self.path.suffix.upper() == ".ARM" and self.arm:
            s = self.arm
            dur, _ev = arm_simulate(s)
            lines.append(f"ARM：{s['channels']} channels、{s['patterns']} patterns、"
                         f"order {s['order']}、樂器 {len(s['instruments'])}、"
                         f"儲存 cell {s['stored_cells']}（FF 重複 {s['ff_repeat_cells']}）、"
                         f"一遍約 {dur} 秒")
            lines.append("使用效果：" + "、".join(
                f"{t}={ARM_EFFECT_NAMES.get(t, '?')}" for t in s["effects_used"]))
            for inst in s["instruments"]:
                loop = (f"loop@{inst['loop_start']}+{inst['loop_length']}"
                        if inst["loop_field"] else "無 loop")
                lines.append(f"  樂器{inst['index']:02d}: SAM offset {inst['sam_offset']:,}、"
                             f"長度 {inst['length']:,}、{loop}、音量 {inst['volume']}")
        segs = self.audio_segments()
        if segs:
            rate = SFX_RATE if self.path.suffix.upper() == ".SFX" else SAM_NOTE37_RATE
            lines.append(f"音訊段數：{len(segs)}，取樣率 {rate} Hz，signed 8-bit PCM")
            if self.path.suffix.upper() == ".SFX":
                for i, (name, seg) in enumerate(segs):
                    label, mark = SFX_SEGMENTS[i]
                    lines.append(f"  {i:02d} {label}【{mark}】: {len(seg):,} samples"
                                 f"（{len(seg)/rate:.2f} 秒）")
            else:
                for name, seg in segs:
                    lines.append(f"  {name}: {len(seg):,} samples（{len(seg)/rate:.2f} 秒）")
        lines.append("")
        lines.append("前 256 bytes hex：")
        for i in range(0, min(256, len(self.data)), 16):
            chunk = self.data[i:i + 16]
            lines.append(f"{i:06x}  " + " ".join(f"{b:02x}" for b in chunk))
        return "\n".join(lines)


def scan(input_path):
    """掃描輸入資料夾，回傳 (DATA資料夾, [Resource])。"""
    data_dir = find_data_dir(Path(input_path))
    if data_dir is None:
        raise FileNotFoundError(
            "找不到 DATA 資料夾。請選擇 worms 資料夾、DATA 資料夾，"
            "或包含 worms/DATA 的上層資料夾。")
    resources = []
    for dirpath, dirnames, filenames in os.walk(data_dir):
        # 跳過提取輸出目錄，避免把 image/sound/data 當原版資源重掃（v9 C3-05）
        dirnames[:] = [d for d in dirnames if d.lower() not in ("image", "sound", "data")]
        for fn in sorted(filenames):
            resources.append(Resource(data_dir, Path(dirpath) / fn))
    resources.sort(key=lambda r: r.key)
    # .SAM 與同名 .ARM 配對：樂器表 length 總和應恰等於 SAM 大小
    by_key = {r.key: r for r in resources}
    for r in resources:
        if r.path.suffix.upper() == ".SAM":
            arm_res = by_key.get(r.key.rsplit(".", 1)[0] + ".ARM")
            if arm_res is not None and arm_res.arm:
                r.paired_arm = arm_res
                total = arm_res.arm["sam_total_from_table"]
                if total == r.size:
                    r.status = "成功"
                    r.note += (f"；配對 {arm_res.rel} 樂器表 {len(arm_res.arm['instruments'])} 筆，"
                               "length 總和與 SAM 大小恰吻合")
                else:
                    r.note += f"；配對樂器表總和 {total:,} 與 SAM 大小 {r.size:,} 不符"
    return data_dir, resources


# ---------------------------------------------------------------------------
# 提取
# ---------------------------------------------------------------------------

def extract_resource(res: Resource, by_key, out_dir: Path):
    """提取單一資源，回傳輸出檔案相對路徑清單。"""
    outputs = []
    stem = res.path.stem.lower()
    parent = res.path.parent.name.lower()
    rel_parent = "/".join(p.lower() for p in Path(res.rel).parent.parts)

    def rel_out(p: Path):
        outputs.append(p.relative_to(out_dir).as_posix())
        return p

    if res.kind.startswith("色盤"):
        palette = parse_palette(res.data)
        w, h, rgba = palette_swatch_rgba(palette)
        write_png(rel_out(out_dir / "image" / "palette" / f"{rel_parent}_{stem}.png"), w, h, rgba)
        p = rel_out(out_dir / "data" / f"{rel_parent}_{stem}.palette.json")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(
            {"source": res.rel, "format": "256色 [0,R,G,B] 8-bit",
             "usage": classify_output(f"data/{rel_parent}_{stem}.palette.json"),
             "legacy_evidence": LEGACY_UNLOADED.get(res.key),
             "color_count": len(palette),
             "distinct_colors": len({tuple(c) for c in palette}),
             "duplicate_colors": len(palette) - len({tuple(c) for c in palette}),
             "black_indices": [i for i, c in enumerate(palette) if tuple(c) == (0, 0, 0)],
             "transparent_index": 128,
             "colors": [list(c) for c in palette]}, ensure_ascii=False, indent=1),
            encoding="utf-8")
        # 主題色盤另輸出回合開始重映射版（EXE 0x10528，暫時單色調效果）
        theme_id = FOLDER_THEME.get(res.path.parent.name.upper())
        if theme_id is not None and stem == "coltab1":
            remapped = remap_palette(palette, theme_id)
            w2, h2, rgba2 = palette_swatch_rgba(remapped)
            write_png(rel_out(out_dir / "image" / "palette" /
                              f"{rel_parent}_{stem}_remap.png"), w2, h2, rgba2)
            p3 = rel_out(out_dir / "data" / f"{rel_parent}_{stem}_remap.palette.json")
            p3.write_text(json.dumps(
                {"source": res.rel, "theme_id": theme_id,
                 "theme": THEME_NAMES[theme_id],
                 "formula": "gray=(2R+5G+B)//8; 前176色 R'=gray*cr//256 等（EXE 0x10528）",
                 "coefficients": list(REMAP_COEF[theme_id]),
                 # v18 remap稽核：前176改變數、176-255不動驗證（0x10528）
                 "changed_colors": sum(1 for a, b in zip(remapped, palette) if a != b),
                 "tail_unchanged": list(remapped[176:]) == list(palette[176:]),
                 "distinct_colors": len({tuple(c) for c in remapped}),
                 "evidence": "EXE 0x10528 gray=(2R+5G+B)//8 前176色",
                 "note": "回合開始暫時單色調效果，非常態顯示色；176–255 不動",
                 "usage": "data",
                 "colors": [list(c) for c in remapped]},
                ensure_ascii=False, indent=1), encoding="utf-8")
    elif res.key in IMAGE_SPECS and res.decoded is not None:
        w, h, _p, trans, _d = IMAGE_SPECS[res.key]
        indexed = bytearray(res.decoded[:w * h])
        theme_id = None
        if res.key in ("PICS/L1H", "PICS/L2H") and len(indexed) >= 4:
            theme_id = struct.unpack_from("<I", bytes(indexed), 0)[0]
            indexed[0:4] = b"\x80\x80\x80\x80"
        palette, pal_rel = res.palette_for(by_key)
        if pal_rel is None and res.status == "成功":  # 缺色盤灰階不可標成功（v9 C3-02）
            res.status = "部分（待證據）"
            res.note += "；缺少對應色盤，暫以灰階輸出"
        rgba = indexed_to_rgba(bytes(indexed), palette, trans)
        write_png(rel_out(out_dir / "image" / rel_parent / f"{stem}.png"), w, h, rgba)
        p = rel_out(out_dir / "data" / "indexed" / rel_parent / f"{stem}.bin")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(bytes(indexed))
        if theme_id is not None:
            res.note += f"；主題編號={theme_id}（前4 bytes，PNG 已以透明覆寫）"
        # v2 切格輸出：WORMS sprite 16×16 逐幀、ICONS 24×24 武器圖示、KODATA 4 條
        if res.key == "MARS/WORMS":
            frames = []
            for idx in range(960):
                col, row = idx % 20, idx // 20
                cell = crop_indexed(bytes(indexed), w, col * 16, row * 16, 16, 16)
                nonempty = any(b != 128 for b in cell)
                frames.append({"index": idx, "col": col, "row": row,
                               "row_label_推定": SPRITE_ROW_LABELS[row],
                               "nonempty": nonempty,
                               "anim_states": [st for st, (a, b) in
                                   enumerate(ANIM_RANGES)
                                   if min(a, b) <= idx < max(a, b)]})
                if nonempty:
                    write_png(rel_out(out_dir / "image" / "mars" / "worms_frames" /
                                      f"frame_{idx:03d}.png"), 16, 16,
                              indexed_to_rgba(cell, palette, 128))
            p = rel_out(out_dir / "data" / "worms_sprite_frames.json")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps(
                {"source": res.rel, "cell": "16x16", "cols": 20, "rows": 48,
                 "transparent_index": 128,
                 "index_formula": "offset=(index/20)*5120+(index%20)*16（EXE 0x1dd42）",
                 "mirror": "朝左用逐格水平翻轉（EXE 0x11f05 執行期產生）",
                 "note": "列分類為目視推定；anim_states依anim_table 0x5b38e 67筆(start,end)對照，end為trigger格不含", "usage": "data",
                 "nonempty_count": sum(1 for f in frames if f["nonempty"]),
                 "empty_count": sum(1 for f in frames if not f["nonempty"]),
                 "anim_covered": sum(1 for f in frames if f["nonempty"] and f["anim_states"]),
                 "not_in_anim": [f["index"] for f in frames
                                 if f["nonempty"] and not f["anim_states"]],
                 "frames": frames}, ensure_ascii=False, indent=1), encoding="utf-8")
        elif res.key == "MARS/ICONS":
            table = []
            for num, name, col, row in ICON_WEAPONS:
                entry = {"table_index": num, "name": name, "col": col, "row": row}
                if col is not None:
                    slug = name.lower().replace(" ", "_").replace("(重複)", "_dup")
                    for suffix, rrow in (("", row), ("_silhouette", row + 2)):
                        cell = crop_indexed(bytes(indexed), w, col * 24, rrow * 24, 24, 24)
                        write_png(rel_out(out_dir / "image" / "mars" / "icons" /
                                          f"{num:02d}_{slug}{suffix}.png"), 24, 24,
                                  indexed_to_rgba(cell, palette, 128))
                    entry["file"] = f"image/mars/icons/{num:02d}_{slug}.png"
                    entry["silhouette_file"] = f"image/mars/icons/{num:02d}_{slug}_silhouette.png"
                    # v17：切片為reference，slim不輸出；整表rect才是slim可用來源
                    entry["sheet"] = "image/mars/icons.png"
                    entry["rect"] = {"sx": col*24, "sy": row*24, "w": 24, "h": 24}
                    entry["silhouette_rect"] = {"sx": col*24, "sy": (row+2)*24, "w": 24, "h": 24}
                    entry["slice_usage"] = "reference（slim略過，用rect裁切）"
                table.append(entry)
            p = rel_out(out_dir / "data" / "icons_weapons.json")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps(
                {"source": res.rel, "cell": "24x24", "cols": 13, "rows": 4,
                 "usage": "data", "note": "武器表 EXE 0x5c266（30筆）；剪影=列+2（選取閃爍）；"
                         "面板2頁×12格（表0–11/12–23），表24–29 疑箱子替換槽待證據",
                 "weapons": table}, ensure_ascii=False, indent=1), encoding="utf-8")
        elif res.key == "MARS/KODATA":
            for strip in range(4):
                cell = crop_indexed(bytes(indexed), w, 0, strip * 14, 288, 14)
                write_png(rel_out(out_dir / "image" / "mars" / "kodata" /
                                  f"strip{strip}.png"), 288, 14,
                          indexed_to_rgba(cell, palette, None))
            p = rel_out(out_dir / "data" / "kodata.json")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps(
                {"source": res.rel, "size": "288x56", "strips": 4,
                 "layout": "每條 288×14：左條 x0–132（133）+ KO 徽章 x133–154（22）+ 右條 x155–287（133）",
                 "strips_desc": ["黃(滿)", "紫紅(空)", "黃+中央黑線(半條)", "紫紅+中央黑線(半條)"],
                 "usage": "data", "draw_rule": "滿寬 q=133*顯示值/(4*max)，空寬 133-q（EXE 0x11910）；"
                              "樣式0/1=左右隊14高，2–5=上下半條7高",
                 "sheet": "image/mars/kodata.png", "strip_h": 14,
                 "strip_rects": [{"sx":0,"sy":i*14,"w":288,"h":14} for i in range(4)],
                 "segments": {"left_bar":[0,133],"ko_badge":[133,22],"right_bar":[155,133]}},
                ensure_ascii=False, indent=1), encoding="utf-8")
    elif res.key in WAVE_SPECS and res.decoded is not None:
        palette, pal_rel = res.palette_for(by_key)
        if pal_rel is None and res.status == "成功":
            res.status = "部分（待證據）"
            res.note += "；缺少對應色盤，暫以灰階輸出"
        frame_size = WAVE_W * WAVE_H
        # sheet
        rgba = indexed_to_rgba(res.decoded, palette, 128)
        write_png(rel_out(out_dir / "image" / rel_parent / f"{stem}_sheet.png"),
                  WAVE_W, WAVE_H * WAVE_LAYERS * WAVE_FRAMES, rgba)
        # 逐幀
        for layer in range(WAVE_LAYERS):
            for fr in range(WAVE_FRAMES):
                off = (layer * WAVE_FRAMES + fr) * frame_size
                frgba = indexed_to_rgba(res.decoded[off:off + frame_size], palette, 128)
                write_png(rel_out(out_dir / "image" / rel_parent / stem /
                                  f"layer{layer}_frame{fr}.png"), WAVE_W, WAVE_H, frgba)
        p = rel_out(out_dir / "data" / f"{stem}_frames.json")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(
            {"source": res.rel, "usage": "data", "frame_width": WAVE_W, "frame_height": WAVE_H,
             "layers": WAVE_LAYERS, "frames_per_layer": WAVE_FRAMES,
             "transparent_index": 128,
             "sheet": ("image/hell/lava_sheet.png" if stem == "lava"
                       else "image/water_sheet.png"),
             "frame_rects": [{"layer": l, "frame": f, "sx": 0,
                              "sy": (l*WAVE_FRAMES+f)*WAVE_H,
                              "w": WAVE_W, "h": WAVE_H}
                             for l in range(WAVE_LAYERS)
                             for f in range(WAVE_FRAMES)]},
            ensure_ascii=False, indent=1), encoding="utf-8")
    elif res.path.suffix.upper() == ".TAB" and res.decoded is not None:
        vals = list(struct.unpack("<960I", res.decoded[:3840]))
        p = rel_out(out_dir / "data" / f"{stem}.tab.json")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(
            {"source": res.rel, "columns": 960,
             "usage": classify_output(f"data/{stem}.tab.json"),
             "legacy_evidence": LEGACY_UNLOADED.get(res.key),
             "note": (LEGACY_UNLOADED[res.key] if res.key in LEGACY_UNLOADED else res.note),
             "spawn_rule": ("demo 未載入，僅供研究" if res.key in LEGACY_UNLOADED else
                           "隨機 x∈[32,927]，接受 32<=TAB[x]<=334（EXE 0x23f6e）；"
                           "TAB 為主地表高度提示，碰撞用像素/碰撞圖"),
             "surface_min": min(vals), "surface_max": max(vals),
             "spawn_candidates": sum(1 for x in range(32, 928)
                                     if 32 <= vals[x] <= 334),
             "surface_y": vals}, ensure_ascii=False, indent=1), encoding="utf-8")
    elif res.path.suffix.upper() == ".SFX":
        segs = res.audio_segments()
        if not segs:
            raise ExtractError(f"SFX 解析失敗，無法切分音效段：{res.rel}（檔案可能損壞或截斷）")
        for name, seg in segs:
            write_wav(rel_out(out_dir / "sound" / f"{name}.wav"), seg, rate=SFX_RATE)
        p = rel_out(out_dir / "data" / "sfx_segments.json")
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(
            {"source": res.rel, "usage": "data", "header_bytes": 2048, "sample_rate": SFX_RATE,
             "note": "start[256]+end[256] u32 表，PCM 自 0x800；索引 0–66；"
                     "67段連續銜接、每段256倍數；[67:]為未初始化垃圾值不可讀",
             "playable_count": 67 - len(SFX_UNREACHED),
             "total_seconds": round(sum(e-s for s, e in (res._sfx_segs or []))
                                    / SFX_RATE, 3),
             "unreached": {str(k): v for k, v in SFX_UNREACHED.items()},
             "segments": [
                 {"index": i, "name_zh": SFX_SEGMENTS[i][0], "mark": SFX_SEGMENTS[i][1],
                  "reachable": i not in SFX_UNREACHED,
                  "unreached_reason": SFX_UNREACHED.get(i),
                  "evidence": SFX_EVIDENCE.get(i),
                  "start": s, "end": e, "samples": e - s,
                  "seconds": round((e - s) / SFX_RATE, 3),
                  "file": f"sound/{stem}_{i:02d}.wav"}
                 for i, (s, e) in enumerate(res._sfx_segs or [])]},
            ensure_ascii=False, indent=1), encoding="utf-8")
    elif res.path.suffix.upper() == ".SAM":
        segs = res.audio_segments()
        if not segs:
            raise ExtractError(f"SAM 解析失敗，無法切分樂器段：{res.rel}")
        for name, seg in segs:
            write_wav(rel_out(out_dir / "sound" / "music" / stem / f"{name}.wav"),
                      seg, rate=SAM_NOTE37_RATE)
        if res.paired_arm is not None and res.paired_arm.arm:
            p = rel_out(out_dir / "data" / "music" / f"{stem}.instruments.json")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps(
                {"source": res.rel, "usage": "data", "paired_arm": res.paired_arm.rel,
                 "wav_rate_note37": SAM_NOTE37_RATE,
                 "note": "邊界由 ARM 樂器表決定；loop 起點=樣本起點+loop_field-2（0=不 loop）；"
                         "無固定原生取樣率，依 note 37=C 調音",
                 "instruments": [{**inst,
                                  "note_on_expanded": sum(
                                      1 for cells in res.paired_arm.arm["_grid"].values()
                                      for c in cells if c[0] and c[1] == inst["index"]),
                                  "file": f"sound/music/{stem}/{stem}_inst{inst['index']:02d}.wav"}
                                 for inst in res.paired_arm.arm["instruments"]]},
                ensure_ascii=False, indent=1), encoding="utf-8")
    elif res.path.suffix.upper() == ".ARM" and res.arm:
        p = rel_out(out_dir / "data" / "music" / res.path.name.lower())
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(res.data)
        song = res.arm
        duration, events = arm_simulate(song)
        detail = {k: v for k, v in song.items() if not k.startswith("_")}
        _ev = events
        detail.update({"source": res.rel, "usage": "data", "one_pass_sec": duration,
                       "instrument_usage": {str(i["index"]): sum(
                           1 for e in _ev if e["note"] and e["instrument"] == i["index"])
                           for i in song["instruments"]},
                       "unused_instruments": [i["index"] for i in song["instruments"]
                           if not any(e["note"] and e["instrument"] == i["index"]
                                      for e in _ev)],
                       "effect_histogram": {str(k): sum(
                           1 for e in _ev for t, _p in e["eff"] if t == k)
                           for k in song["effects_used"]},
                       "channel_note_on": [sum(1 for e in _ev
                           if e["channel"] == c and e["note"])
                           for c in range(song["channels"])],
                       "effect_names": {str(k): v for k, v in ARM_EFFECT_NAMES.items()},
                       "events_one_pass": events})
        p2 = rel_out(out_dir / "data" / "music" / f"{stem}.arm.json")
        p2.write_text(json.dumps(detail, ensure_ascii=False, indent=1), encoding="utf-8")
        p3 = rel_out(out_dir / "sound" / "music" / f"{stem}.mid")
        p3.parent.mkdir(parents=True, exist_ok=True)
        p3.write_bytes(arm_to_midi(song, events, duration))
    else:
        # 待證據/未知：原樣複製 + hex 報告；GSC3 另附解壓資料
        p = rel_out(out_dir / "data" / "raw" / rel_parent / res.path.name.lower())
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(res.data)
        p2 = rel_out(out_dir / "data" / "raw" / rel_parent / (res.path.name.lower() + ".hex.txt"))
        p2.write_text(res.info_text(), encoding="utf-8")
        if res.data[:4] == b"GSC3" and res.decoded is not None:
            p3 = rel_out(out_dir / "data" / "decompressed" / rel_parent / (stem + ".bin"))
            p3.parent.mkdir(parents=True, exist_ok=True)
            p3.write_bytes(res.decoded)
    return outputs


def extract_all(input_path, out_dir, progress=None, slim=False):
    """全量提取。progress(done, total, rel) 可選。回傳統計 dict。
    缺關鍵資源/輸出在輸入內/有提取失敗時 raise ExtractError（v9 C3-01/02/05）。"""
    ensure_output_outside(input_path, out_dir)
    data_dir, resources = scan(input_path)
    validate_resources(resources)  # 假原版在寫任何輸出前拒絕
    by_key = {r.key: r for r in resources}
    out_dir = Path(out_dir)
    if (out_dir / "data" / "manifest.json").exists():
        # 覆寫舊提取輸出：先清三目錄避免混版殘留（v9 C3-04）
        import shutil as _sh
        for sub in ("image", "sound", "data"):
            if (out_dir / sub).is_dir():
                _sh.rmtree(out_dir / sub)
    for sub in ("image", "sound", "data"):
        (out_dir / sub).mkdir(parents=True, exist_ok=True)
    all_outputs = []
    manifest = []
    stats = {"總數": len(resources), "成功": 0, "部分（待證據）": 0, "待證據": 0, "失敗": 0,
             "輸出檔案數": 0, "輸出容量bytes": 0}
    for i, res in enumerate(resources):
        try:
            outputs = extract_resource(res, by_key, out_dir)
        except Exception as e:  # noqa: BLE001
            res.status = "失敗"
            res.note += f"；提取錯誤：{e}"
            outputs = []
        stats[res.status] = stats.get(res.status, 0) + 1
        stats["輸出檔案數"] += len(outputs)
        all_outputs.extend(outputs)
        entry = {
            "source": res.rel, "size": res.size, "sha1": res.sha1,
            "format": res.kind, "status": res.status, "note": res.note,
            "usage": "legacy" if res.key in LEGACY_UNLOADED else "game",
            "legacy_evidence": LEGACY_UNLOADED.get(res.key),
            "outputs": outputs,
            "output_usage": {o: classify_output(o) for o in outputs},
        }
        if res.data[:4] == b"GSC3":
            entry["gsc3_decompressed_size"] = len(res.decoded) if res.decoded else None
            entry["gsc3_checksum_ok"] = res.checksum_ok
        if res.key in IMAGE_SPECS:
            w, h, pal, trans, _d = IMAGE_SPECS[res.key]
            entry["image"] = {"width": w, "height": h,
                              "palette": (res.key.rsplit(".", 1)[0] + ".WCT") if pal == "STEM" else pal,
                              "transparent_index": trans}
        manifest.append(entry)
        if progress:
            progress(i + 1, len(resources), res.rel)
    # v7 對照表輸出（D68）：圖章遮罩座標、字型覆蓋、動畫表摘要
    ref = {
      "stamp_masks": {"note": "圖章函式0x29a94逐像素：遮罩byte!=0x80才挖；座標為WORMS sheet左上角",
        "stamps": {"61":[256,573],"41":[200,545],"25":[168,545],"21":[144,545],"9":[128,545]},
        "dig_pixels": {"61":2884,"41":1296,"25":479,"21":340,"9":61},  # v17補9（sheet實測!=128）
        "left_offsets": {"61":[-4,-4],"41":[-2,6],"25":[-2,10]}},
      "fonts": {"FONT1": {"cell":[8,8],"count":60,"empty":[0,3,4,6,28,30,59]},
                "FONT2": {"cell":[5,6],"count":59,"rows":4,"empty":[0,3,4,6,28,30,32]},
                "FRONTFNT": {"cell":[10,10],"count":64,"variants":2,
                  "charset": " ABCDEFGHIJKLMNOPQRSTUVWXYZ       1234567890  ()\"%+*'-./? =@:!",
                  "note": "空格佔寬不繪；_改繪-；第二色變體偏移6400bytes"}},
      "anim_table": {"address": "0x5b38e", "entries": 67, "entry_bytes": 24,
        "fields": ["start","end","step","anchor_x","anchor_y","trigger"],
        "note": "v8 由 EXE 0x5b38e 逐筆讀出 67 筆實際值（多數step=4，烏茲3、待機16/8、瞬移出現-3）",
        "data": [[20, 25, 4, 0, 0, 0], [131, 138, 4, -7, 0, 132], [151, 158, 4, -7, 0, 152], [171, 178, 4, -7, 0, 172], [0, 5, 4, 0, 0, 0], [500, 515, 4, 0, -3, 512], [40, 45, 4, 0, 0, 0], [340, 355, 4, 0, 0, 346], [360, 375, 4, 0, 0, 366], [380, 395, 4, 0, 0, 386], [220, 244, 4, 0, 0, 244], [0, 5, 4, 0, 0, 0], [520, 530, 4, -3, 0, 0], [260, 303, 4, -4, -2, 288], [560, 582, 4, -1, -2, 0], [420, 438, 4, 0, 0, 0], [80, 85, 4, 0, 0, 0], [120, 131, 4, 0, 0, 0], [140, 151, 4, 0, 0, 0], [160, 171, 4, 0, 0, 0], [100, 105, 4, 0, 0, 0], [200, 215, 4, 0, 0, 0], [0, 5, 4, 0, 0, 0], [320, 339, 4, -1, 0, 339], [339, 320, -3, -1, 0, 0], [60, 65, 4, 0, 0, 0], [180, 187, 4, 0, -2, 186], [186, 187, 16, 0, -2, 0], [187, 188, 8, 0, -2, 0], [188, 190, 4, 0, -2, 0], [190, 193, 4, 0, -2, 0], [0, 5, 4, 0, 0, 0], [460, 491, 4, 0, 0, 490], [490, 491, 4, -8, 0, 490], [60, 65, 4, 0, 0, 0], [540, 552, 4, 0, 0, 546], [0, 5, 4, 0, 0, 0], [500, 515, 4, 0, -3, 512], [0, 5, 4, 0, 0, 0], [760, 765, 4, 0, 0, 0], [800, 820, 3, -4, 0, 801], [820, 840, 3, -4, 0, 821], [840, 860, 3, -4, 0, 841], [20, 25, 4, 0, 0, 0], [131, 138, 4, -7, 0, 134], [151, 158, 4, -7, 0, 154], [171, 178, 4, -7, 0, 174], [780, 785, 4, 0, 0, 0], [582, 610, 4, -1, 0, 0], [610, 638, 4, -1, 0, 0], [638, 666, 4, -1, 0, 0], [0, 5, 4, 0, 0, 0], [0, 5, 4, 0, 0, 0], [667, 678, 4, 0, 0, 674], [0, 5, 4, 0, 0, 0], [500, 515, 4, 0, -3, 512], [0, 5, 4, 0, 0, 0], [900, 916, 4, 0, 0, 0], [131, 120, -4, 0, 0, 0], [151, 140, -4, 0, 2, 0], [171, 160, -4, 0, -2, 0], [0, 5, 4, 0, 0, 0], [0, 5, 4, 0, 0, 0], [0, 5, 4, 0, 0, 0], [880, 884, 4, 0, 0, 883], [884, 888, 4, 0, 12, 887], [884, 893, 4, 0, 12, 0]]},
      "icons": {"cell":[24,24],"cols":13,"rows":4,"empty":[[1,11],[1,12],[3,11],[3,12]],
        "note": "右側x312-319全空；剪影列=row+2"},
    }
    (out_dir / "data" / "reference_tables.json").write_text(
        json.dumps(ref, ensure_ascii=False, indent=1), encoding="utf-8")
    # v11 asset_index：1254 輸出逐檔用途分類，遊戲 Assets.assetIndex() 可讀，
    # 一鍵合併驗證 game/data 類齊全；reference/legacy 明標不冒充已接上
    if slim:
        # v15 精簡：reference（逐幀868/切片54/kodata4/indexed30/
        # palette未用2/MIDI4/raw ARM4）整表已驅動，刪除不輸出；
        # legacy 5 檔（FCOLTAB/L1S/L1S.TAB，EXE無字串demo未載入）slim亦略，
        # 全量模式保留供研究。slim 輸出因此 100% driven。
        kept = []
        for o in all_outputs:
            if classify_output(o) in ("reference", "legacy"):
                (out_dir / o).unlink(missing_ok=True)
            else:
                kept.append(o)
        stats["精簡略過legacy"] = sum(1 for o in all_outputs
                                    if classify_output(o) == "legacy")
        stats["精簡略過reference"] = (len(all_outputs) - len(kept)
                                      - stats["精簡略過legacy"])
        stats["輸出檔案數"] -= (stats["精簡略過reference"]
                                + stats["精簡略過legacy"])
        all_outputs = kept
        # v17：manifest逐資源outputs同步slim實檔（舊版殘留971個已刪檔）
        kept_set = set(kept)
        for entry in manifest:
            removed = [o for o in entry["outputs"] if o not in kept_set]
            entry["outputs_removed_slim"] = removed
            entry["outputs"] = [o for o in entry["outputs"] if o in kept_set]
            entry["output_usage"] = {o: u for o, u in entry["output_usage"].items()
                                     if o in kept_set}
    index_files = []
    inventory = {}
    output_source = {o: entry["source"] for entry in manifest
                     for o in entry["outputs"]}  # v17逐檔回溯原版資源
    for o in all_outputs + ["data/reference_tables.json", "data/asset_index.json",
                            "data/manifest.json"]:
        cat = classify_output(o)
        size = (out_dir / o).stat().st_size if (out_dir / o).exists() else 0
        entry_i = {"path": o, "usage": cat, "bytes": size,
                   "source": output_source.get(o),
                   "driven": cat in ("game", "data"),  # v14 api24表由Assets.warmUp自動載入驅動
                   "loader": ("assets-warmup" if cat == "data" else
                              "game" if cat == "game" else "none")}
        _rk, _rb, _rn = reference_of(o)  # v19逐檔引用盤點
        entry_i["reference_kind"] = _rk
        entry_i["referenced_by"] = _rb
        entry_i["reference_note"] = _rn
        if cat == "reference":  # v12 整表替代來源，逐格不需載入
            if o.startswith("image/mars/worms_frames/"):
                entry_i["replacement"] = "image/mars/worms.png 整表裁切 16x16（Assets.wormFrameRect）"
            elif o.startswith("image/mars/icons/"):
                entry_i["replacement"] = "image/mars/icons.png 整表裁切 24x24（Assets.iconRect）"
            elif o.startswith("image/mars/kodata/"):
                entry_i["replacement"] = "image/mars/kodata.png 整表裁切 strip 288x14（Assets.kodataStripRect）"
            elif o.startswith("data/indexed/"):
                entry_i["replacement"] = "indexed 調色盤索引中間格式，整圖 PNG 已驅動"
            elif o.startswith("image/palette/"):
                entry_i["replacement"] = "色票圖，色值讀 data/*.palette.json（Assets.palette）"
            elif o.endswith(".mid"):
                entry_i["replacement"] = "MIDI 轉出研究檔，遊戲播 ARM JSON+樂器 WAV"
            elif o.startswith("data/music/") and o.endswith(".arm"):
                entry_i["replacement"] = "raw ARM 複本，遊戲讀 .arm.json"
            elif o.endswith("_sheet.png"):
                entry_i["replacement"] = "水/熔岩整表（v15改game，slim保留）"
        index_files.append(entry_i)
        inv = inventory.setdefault(cat, {"files": 0, "bytes": 0})
        inv["files"] += 1; inv["bytes"] += size
    (out_dir / "data" / "asset_index.json").write_text(json.dumps(
        {"extractor_version": VERSION,
         "categories": {"game": "遊戲直接引用", "data": "data 對照表，Assets.warmUp 自動載入驅動（v14）",
                        "reference": "逐幀/切片/indexed/MIDI 研究用，整圖/sheet 已驅動不重複載",
                        "legacy": "demo 未載入遺留檔（FCOLTAB/L1S/L1S.TAB）"},
         "inventory": inventory, "slim": slim,
         "driven_ratio": (round(sum(1 for f in index_files if f["driven"])
                                / len(index_files), 4) if index_files else 0),
         "reference_audit": {  # v19逐檔引用盤點彙總
             "total": len(index_files),
             "referenced": sum(1 for f in index_files if f.get("referenced_by")),
             "unreferenced": [f["path"] for f in index_files
                              if not f.get("referenced_by")
                              and f["usage"] in ("game", "data")],
             "by_kind": {k: sum(1 for f in index_files
                                if f.get("reference_kind") == k)
                         for k in ("direct","pattern","data-table",
                                   "reference","legacy")},
             "referenced_absent": REFERENCED_ABSENT},
         "files": index_files},
        ensure_ascii=False, indent=1), encoding="utf-8")
    stats["輸出檔案數"] += 3  # reference_tables + asset_index + manifest（v11）
    mpath = out_dir / "data" / "manifest.json"
    # 容量只計本次 outputs，不計目錄內舊檔（v9 C3-04）；兩段寫入回填 manifest 大小
    base_size = sum((out_dir / o).stat().st_size for o in all_outputs) + \
        (out_dir / "data" / "reference_tables.json").stat().st_size + \
        (out_dir / "data" / "asset_index.json").stat().st_size
    for _ in range(4):  # 回填至位數穩定
        mpath.write_text(json.dumps(
            {"game": "Worms Multiplayer Demo Version 2 (1995-10, Team17)",
             "extractor_version": VERSION, "data_dir": Path(data_dir).name,
             "key_files": list(KEY_OUTPUT_FILES),  # 關鍵檔契約（v9 C3-01）
             "output_inventory": inventory,  # v11 用途分類計數
             "data_tables": {  # v14 42 表（driven16/api24 warmUp自動驅動/legacy2）
                 "driven": ["manifest","referenceTables","iconsWeapons","sfxSegments",
                            "kodata","wormsSpriteFrames","waterFrames","lavaFrames",
                            "l1hTab","l2hTab","snowPaletteRemap","hellPaletteRemap",
                            "wormsArm","wo-drumsArm","wo-iceArm","wo-hellArm"],
                 "api": ["assetIndex","marsPalette","marsPaletteRemap","snowPalette",
                         "hellPalette","logo1Palette","logo2Palette","logo3Palette",
                         "wormsInstruments","wo-drumsInstruments","wo-iceInstruments",
                         "wo-hellInstruments"] +
                        [f"sc{c}Palette" for c in "0123456789ab"],
                 "legacy": ["l1sTabLegacy","fcoltabLegacy"]},
             "sheet_map": {  # v12 reference 逐格的整表裁切規格
                 "worms_frames": {"sheet": "image/mars/worms.png", "cell": [16,16], "cols": 20},
                 "icons": {"sheet": "image/mars/icons.png", "cell": [24,24], "cols": 13},
                 "kodata": {"sheet": "image/mars/kodata.png", "strip_h": 14},
                 "water": {"sheet": "image/water_sheet.png", "cell": [216,11],
                           "layers": 5, "frames_per_layer": 8},
                 "lava": {"sheet": "image/hell/lava_sheet.png", "cell": [216,11],
                          "layers": 5, "frames_per_layer": 8}},
             "data_tables_present": {  # v23修正：16+24+2=42（v22變體表入slim）
                 "driven": 16, "api": 24, "legacy": 2,
                 "total_present": 42},
             "indexed_summary": {  # indexed中間格式：全量31檔，slim略過整圖已驅動
                 "files": sum(1 for f in index_files
                              if f["path"].startswith("data/indexed/")),
                 "bytes": sum(f["bytes"] for f in index_files
                              if f["path"].startswith("data/indexed/")),
                 "usage": "reference", "slim_included": False},
             "slim": slim,  # v15 slim不含reference/legacy，driven 100%
             "driven_summary": {  # 逐檔驅動核對（asset_index同源）
                 "driven": sum(1 for f in index_files if f["driven"]),
                 "total": len(index_files),
                 "legacy_files": sum(1 for f in index_files
                                     if f["usage"] == "legacy")},
             "resources_summary": {  # 64資源逐檔用途：61 game + 3 legacy
                 "total": len(manifest),
                 "game": sum(1 for r in manifest if r["usage"] == "game"),
                 "legacy": [r["source"] for r in manifest
                            if r["usage"] == "legacy"]},
             "sfx_summary": {"segments": 67, "playable": 60,
                 "unreached": [32,33,56,59,61,62],
                 "conditional": {65: "火星主題落水聲，選火星時可達"},
                 "sample_rate": SFX_RATE,
                 "evidence": "播放常式0x33c1d；v22忍者繩46/63追加入口可達"},
             "music_summary": {"songs_present": ["worms","wo-drums","wo-ice","wo-hell"],
                 "slots": 8, "missing": ["wo-forst","wo-mars","wo-ariz"],
                 "evidence": "曲目表0x5ec8c；demo只附4首ARM/SAM"},
             "sprite_summary": {"cells": 960, "nonempty": 868, "empty": 92,
                 "anim_states": 67, "evidence": "sheet 20x48,anim_table 0x5b38e"},
             "audit_summary": {  # v18 manifest交叉稽核
                 "resources_total": len(manifest),
                 "resources_failed": sum(1 for r in manifest if r["status"] == "失敗"),
                 "gsc3_total": sum(1 for r in manifest if "gsc3_checksum_ok" in r),
                 "gsc3_checksum_bad": sum(1 for r in manifest
                                          if r.get("gsc3_checksum_ok") is False),
                 "image_resources": sum(1 for r in manifest if "image" in r),
                 "outputs_present": sum(len(r["outputs"]) for r in manifest),
                 "outputs_removed_slim": sum(len(r.get("outputs_removed_slim", []))
                                             for r in manifest),
                 "index_files": len(index_files),
                 "inventory_files": sum(v["files"] for v in inventory.values()),
                 "inventory_bytes": sum(v["bytes"] for v in inventory.values()),
                 "key_files_present": all((out_dir / k).exists()
                                          for k in KEY_OUTPUT_FILES)},
             "reference_audit": {  # v19逐檔引用盤點（asset_index同源）
                 "total": len(index_files),
                 "referenced": sum(1 for f in index_files if f.get("referenced_by")),
                 "unreferenced_game_data": [f["path"] for f in index_files
                     if not f.get("referenced_by") and f["usage"] in ("game","data")],
                 "referenced_absent": REFERENCED_ABSENT},
             "legacy_unloaded": LEGACY_UNLOADED,
             "legacy_forensics": legacy_forensics(by_key),  # v20 FCOLTAB/L1S鑑識
             "reference_breakdown": reference_breakdown(index_files),  # v20 reference966分解
             "mars_theme_audit": mars_theme_audit(by_key),  # v22 MARS完整性+變體
             "final_audit": {  # v23最終盤點：64資源/slim引用/reference/legacy一表核對
                 "resources_total": len(manifest),
                 "resources_game": sum(1 for r in manifest if r["usage"] == "game"),
                 "resources_legacy": [r["source"] for r in manifest
                                      if r["usage"] == "legacy"],
                 "resources_failed": sum(1 for r in manifest
                                         if r["status"] == "失敗"),
                 "output_files": len(index_files),
                 "output_by_usage": {k: sum(1 for f in index_files
                                            if f["usage"] == k)
                                     for k in ("game","data","reference","legacy")},
                 "driven_files": sum(1 for f in index_files if f["driven"]),
                 "referenced_files": sum(1 for f in index_files
                                         if f.get("referenced_by")),
                 "unreferenced_game_data": [f["path"] for f in index_files
                     if not f.get("referenced_by")
                     and f["usage"] in ("game","data")],
                 "slim": slim,
                 "conclusion": ("slim全引用全驅動" if slim else
                                "全量含reference966中間格式（整表已驅動）"
                                "+legacy1（l1s.bin）")},
             "exe_referenced_missing": EXE_REFERENCED_MISSING,
             "stats": stats, "resources": manifest},
            ensure_ascii=False, indent=1), encoding="utf-8")
        stats["輸出容量bytes"] = base_size + mpath.stat().st_size
    # v17：asset_index/manifest自身bytes回填（舊版恆0、inventory少計）
    for _ in range(3):
        for f in index_files:
            fp = out_dir / f["path"]
            f["bytes"] = fp.stat().st_size if fp.exists() else 0
        inventory.clear()
        for f in index_files:
            inv = inventory.setdefault(f["usage"], {"files": 0, "bytes": 0})
            inv["files"] += 1; inv["bytes"] += f["bytes"]
        (out_dir / "data" / "asset_index.json").write_text(json.dumps(
            {"extractor_version": VERSION,
             "categories": {"game": "遊戲直接引用", "data": "data 對照表，Assets.warmUp 自動載入驅動（v14）",
                            "reference": "逐幀/切片/indexed/MIDI 研究用，整圖/sheet 已驅動不重複載",
                            "legacy": "demo 未載入遺留檔（FCOLTAB/L1S/L1S.TAB）"},
             "inventory": inventory, "slim": slim,
         "driven_ratio": (round(sum(1 for f in index_files if f["driven"])
                                    / len(index_files), 4) if index_files else 0),
             "reference_audit": {  # v19逐檔引用盤點彙總
                 "total": len(index_files),
                 "referenced": sum(1 for f in index_files if f.get("referenced_by")),
                 "unreferenced": [f["path"] for f in index_files
                                  if not f.get("referenced_by")
                                  and f["usage"] in ("game", "data")],
                 "by_kind": {k: sum(1 for f in index_files
                                    if f.get("reference_kind") == k)
                             for k in ("direct","pattern","data-table",
                                       "reference","legacy")},
                 "referenced_absent": REFERENCED_ABSENT},
             "files": index_files}, ensure_ascii=False, indent=1), encoding="utf-8")
        stats["輸出容量bytes"] = sum(f["bytes"] for f in index_files)
        # manifest內inventory/stats同步後重寫（大小迭代至穩定）
        _m = json.loads(mpath.read_text(encoding="utf-8"))
        _m["output_inventory"] = inventory; _m["stats"] = stats
        mpath.write_text(json.dumps(_m, ensure_ascii=False, indent=1),
                         encoding="utf-8")
    missing_out = [k for k in KEY_OUTPUT_FILES if not (out_dir / k).exists()]
    if stats["失敗"] or missing_out:
        raise ExtractError(
            f"提取不完整：失敗 {stats['失敗']} 個" +
            (f"，缺少關鍵輸出 {'、'.join(missing_out)}" if missing_out else "") +
            "。輸出不可直接遊玩，請確認原版檔案完整。", stats=stats)
    return stats, resources


# ---------------------------------------------------------------------------
# GUI（繁體中文，tkinter）
# ---------------------------------------------------------------------------

def run_gui():
    import tkinter as tk
    from tkinter import filedialog, messagebox, ttk

    root = tk.Tk()
    root.title(f"《百戰天蟲 Worms》資源提取器 {VERSION}")
    root.geometry("1140x720")
    root.minsize(900, 560)

    state = {"data_dir": None, "resources": [], "by_key": {}, "photo": None}

    # --- 上方：資料夾選擇 ---
    top = ttk.Frame(root, padding=8)
    top.pack(fill="x")
    ttk.Label(top, text="原版遊戲資料夾（worms/ 或 DATA/ 皆可）：").grid(row=0, column=0, sticky="w")
    in_var = tk.StringVar()
    ttk.Entry(top, textvariable=in_var, width=62).grid(row=0, column=1, padx=4, sticky="we")
    ttk.Label(top, text="輸出資料夾：").grid(row=1, column=0, sticky="w", pady=(4, 0))
    out_var = tk.StringVar(value=str(Path.cwd() / "worms_extracted"))
    ttk.Entry(top, textvariable=out_var, width=62).grid(row=1, column=1, padx=4, pady=(4, 0), sticky="we")
    top.columnconfigure(1, weight=1)

    def choose_in():
        d = filedialog.askdirectory(title="選擇原版遊戲資料夾（worms 或 DATA）")
        if d:
            in_var.set(d)
            do_scan()

    def choose_out():
        d = filedialog.askdirectory(title="選擇輸出資料夾")
        if d:
            out_var.set(d)

    ttk.Button(top, text="瀏覽…", command=choose_in).grid(row=0, column=2)
    ttk.Button(top, text="瀏覽…", command=choose_out).grid(row=1, column=2, pady=(4, 0))

    # --- 中間：清單 + 預覽 ---
    mid = ttk.PanedWindow(root, orient="horizontal")
    mid.pack(fill="both", expand=True, padx=8, pady=4, side="top")

    left = ttk.Frame(mid)
    cols = ("檔案", "格式判定", "大小", "狀態")
    tree = ttk.Treeview(left, columns=cols, show="headings", selectmode="browse")
    for c, w in zip(cols, (165, 175, 78, 78)):
        tree.heading(c, text=c)
        tree.column(c, width=w, anchor="w" if c != "大小" else "e")
    tree.pack(fill="both", expand=True, side="left")
    sb = ttk.Scrollbar(left, orient="vertical", command=tree.yview)
    tree.configure(yscrollcommand=sb.set)
    sb.pack(fill="y", side="right")
    mid.add(left, weight=3)

    right = ttk.Frame(mid)
    ttk.Label(right, text="預覽（圖片縮圖／音效波形／檔案資訊）：").pack(anchor="w")
    canvas = tk.Canvas(right, width=420, height=260, bg="#222222", highlightthickness=1)
    canvas.pack(fill="x", pady=2)
    info = tk.Text(right, height=14, wrap="word", font=("Consolas", 9))
    info.pack(fill="both", expand=True, pady=2)
    mid.add(right, weight=2)

    # --- 下方：按鈕/進度/狀態 ---
    bottom = ttk.Frame(root, padding=8)
    bottom.pack(fill="x", side="bottom")
    progress = ttk.Progressbar(bottom, mode="determinate")
    progress.pack(fill="x", pady=(0, 4))
    status_var = tk.StringVar(value="請先選擇原版遊戲資料夾，程式會自動掃描資源。")
    ttk.Label(bottom, textvariable=status_var).pack(anchor="w")

    def set_info(text):
        info.delete("1.0", "end")
        info.insert("1.0", text)

    def show_preview(res):
        canvas.delete("all")
        state["photo"] = None
        set_info(res.info_text())
        img = None
        try:
            img = res.preview_image(state["by_key"])
        except Exception as e:  # noqa: BLE001
            set_info(res.info_text() + f"\n預覽產生失敗：{e}")
        if img:
            w, h, rgba = img
            # 縮放至畫布內（整數倍縮小/放大，避免失真）
            cw, ch = 420, 260
            scale_down = max(1, (w + cw - 1) // cw, (h + ch - 1) // ch)
            photo = tk.PhotoImage(data=base64.b64encode(png_bytes(w, h, rgba)).decode())
            if scale_down > 1:
                photo = photo.subsample(scale_down, scale_down)
            elif w * 2 <= cw and h * 2 <= ch:
                photo = photo.zoom(2, 2)
            state["photo"] = photo
            canvas.create_image(cw // 2, ch // 2, image=photo)
            canvas.create_text(6, 6, anchor="nw", fill="#ffff00",
                               text=f"{res.rel}  {w}×{h}")
            return
        segs = res.audio_segments()
        if segs:
            # 波形：取第一段（SFX 取最長一段較具代表性）
            name, seg = max(segs, key=lambda s: len(s[1])) if len(segs) > 1 else segs[0]
            cw, ch = 420, 260
            mid_y = ch // 2
            canvas.create_line(0, mid_y, cw, mid_y, fill="#555555")
            step = max(1, len(seg) // cw)
            pts = []
            for x in range(cw):
                chunk = seg[x * step:(x + 1) * step]
                if not chunk:
                    break
                vals = [b - 256 if b > 127 else b for b in chunk]
                pts.append((x, mid_y - max(vals) / 128 * (ch // 2 - 20)))
                pts.append((x, mid_y - min(vals) / 128 * (ch // 2 - 20)))
            if len(pts) >= 4:
                canvas.create_line(*[c for p in pts for c in p], fill="#33ff66")
            rate = SFX_RATE if res.path.suffix.upper() == ".SFX" else SAM_NOTE37_RATE
            canvas.create_text(6, 6, anchor="nw", fill="#ffff00",
                               text=f"{name} 波形（{len(seg):,} samples，{rate} Hz）")
            return
        canvas.create_text(210, 130, fill="#cccccc",
                           text="此格式待證據，無圖片/音效預覽\n請看下方資訊與 hex")

    def on_select(_event=None):
        sel = tree.selection()
        if not sel:
            return
        idx = int(sel[0])
        show_preview(state["resources"][idx])

    tree.bind("<<TreeviewSelect>>", on_select)

    def do_scan():
        path = in_var.get().strip()
        if not path:
            messagebox.showwarning("尚未選擇", "請先選擇原版遊戲資料夾。")
            return
        try:
            data_dir, resources = scan(path)
        except Exception as e:  # noqa: BLE001
            state.update(data_dir=None, resources=[], by_key={})  # 失敗清舊清單（v9 C3-03）
            tree.delete(*tree.get_children())
            status_var.set("掃描失敗，請重新選擇原版遊戲資料夾。")
            messagebox.showerror("掃描失敗", str(e))
            return
        state["data_dir"] = data_dir
        state["resources"] = resources
        state["by_key"] = {r.key: r for r in resources}
        tree.delete(*tree.get_children())
        for i, r in enumerate(resources):
            tree.insert("", "end", iid=str(i),
                        values=(r.rel, r.kind, f"{r.size:,}", r.status))
        ok = sum(1 for r in resources if r.status == "成功")
        part = sum(1 for r in resources if "待證據" in r.status)
        fail = sum(1 for r in resources if r.status == "失敗")
        status_var.set(f"掃描完成：{data_dir}，共 {len(resources)} 個資源"
                       f"（可提取 {ok}、待證據 {part}、失敗 {fail}）。點選清單可預覽。")
        if resources:
            default = next((i for i, r in enumerate(resources)
                            if r.key == "MARS/LOGO3.WRW"), 0)
            tree.selection_set(str(default))
            tree.see(str(default))
            on_select()

    busy = {"on": False}  # 提取中防重入點擊卡 GUI（v10）
    def do_extract_all():
        if busy["on"]:
            return
        if not in_var.get().strip():
            messagebox.showwarning("尚未選擇", "請先選擇原版遊戲資料夾。")
            return
        if not out_var.get().strip():
            messagebox.showwarning("尚未選擇", "請先選擇輸出資料夾。")
            return

        def prog(done, total, rel):
            progress.configure(maximum=total, value=done)
            status_var.set(f"提取中… {done}/{total}：{rel}")
            root.update_idletasks()

        busy["on"] = True
        try:
            stats, _ = extract_all(in_var.get().strip(), out_var.get().strip(), progress=prog)
        except ExtractError as e:
            busy["on"] = False
            status_var.set("提取不完整，輸出不可直接遊玩。")
            messagebox.showerror("提取不完整", str(e))
            return
        except Exception as e:  # noqa: BLE001
            busy["on"] = False
            messagebox.showerror("提取失敗", str(e))
            return
        busy["on"] = False
        mb = stats["輸出容量bytes"] / 1024 / 1024
        msg = (f"提取完成！\n資源總數：{stats['總數']}\n成功：{stats['成功']}\n"
               f"部分（待證據）：{stats['部分（待證據）']}\n待證據：{stats['待證據']}\n"
               f"失敗：{stats['失敗']}\n輸出檔案：{stats['輸出檔案數']} 個，共 {mb:.2f} MB\n"
               f"輸出位置：{out_var.get()}\n（image/ 圖片、sound/ 音效、data/ 資料與 manifest.json）")
        status_var.set(msg.replace("\n", "　"))
        messagebox.showinfo("提取完成", msg)

    def do_extract_selected():
        sel = tree.selection()
        if not sel or not state["resources"]:
            messagebox.showwarning("尚未選取", "請先掃描並在清單點選一個資源。")
            return
        if not out_var.get().strip():  # 空輸出不可寫進啟動目錄（v9 C3-03）
            messagebox.showwarning("尚未選擇", "請先選擇輸出資料夾。")
            return
        res = state["resources"][int(sel[0])]
        try:
            outputs = extract_resource(res, state["by_key"], Path(out_var.get().strip()))
        except Exception as e:  # noqa: BLE001
            messagebox.showerror("提取失敗", str(e))
            return
        status_var.set(f"已提取 {res.rel} → {', '.join(outputs)}")
        messagebox.showinfo("提取完成", f"{res.rel} 已提取：\n" + "\n".join(outputs))

    btns = ttk.Frame(bottom)
    btns.pack(fill="x", pady=(4, 0))
    ttk.Button(btns, text="掃描資源", command=do_scan).pack(side="left", padx=2)
    ttk.Button(btns, text="一鍵全部提取", command=do_extract_all).pack(side="left", padx=2)
    ttk.Button(btns, text="提取選取項目", command=do_extract_selected).pack(side="left", padx=2)
    ttk.Button(btns, text="離開", command=root.destroy).pack(side="right", padx=2)

    set_info("《百戰天蟲 Worms》資源提取器 " + VERSION + "\n\n"
             "1. 選擇原版遊戲資料夾（worms/ 或 DATA/ 都可以）。\n"
             "2. 清單會列出全部資源與格式判定，點選可預覽圖片/波形。\n"
             "3. 選擇輸出資料夾，按「一鍵全部提取」。\n"
             "輸出：image/（PNG）、sound/（WAV）、data/（manifest.json 等），\n"
             "對齊未來 HTML5 多檔案結構（index.html + css/js/image/sound）。\n\n"
             "v2 已破解 .ARM 音樂序列（匯出事件 JSON + MIDI）與 .SAM 樂器切分；\n"
             "仍標記「待證據」的細節不會假裝解出。詳見 EVIDENCE.md。")

    # 若命令列有給資料夾，自動掃描（方便測試/捷徑）
    if len(sys.argv) > 2 and sys.argv[1] == "gui":
        in_var.set(sys.argv[2])
        root.after(100, do_scan)
    root.mainloop()


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] == "gui":
        run_gui()
        return 0
    parser = argparse.ArgumentParser(
        description="《百戰天蟲 Worms》資源提取器（無參數或 gui 開啟繁體中文 GUI）")
    sub = parser.add_subparsers(dest="cmd", required=True)
    for name in ("list", "extract-all"):
        p = sub.add_parser(name)
        p.add_argument("--input", required=True, help="原版遊戲資料夾（worms/ 或 DATA/）")
        if name == "extract-all":
            p.add_argument("--output", required=True, help="輸出資料夾")
            p.add_argument("--slim", action="store_true",
                           help="精簡輸出：略過 reference 逐幀/切片/indexed/MIDI 與 legacy 遺留檔（整表已驅動，輸出100%% driven）")
    p = sub.add_parser("extract")
    p.add_argument("relpath", help="DATA 下相對路徑，如 MARS/LOGO1.WRW")
    p.add_argument("--input", required=True)
    p.add_argument("--output", required=True)
    args = parser.parse_args(argv)
    try:
        return _run_cli(args)
    except (ExtractError, FileNotFoundError, OSError) as e:
        if os.environ.get("WORMS_EXTRACTOR_DEBUG"):
            raise
        print(f"錯誤：{e}", file=sys.stderr)
        return 1


def _run_cli(args):
    if args.cmd == "list":
        data_dir, resources = scan(args.input)
        print(f"DATA 資料夾：{data_dir}，共 {len(resources)} 個資源")
        for r in resources:
            print(f"{r.rel:28s} {r.size:>8,}  {r.status:12s}  {r.kind}")
        return 0
    if args.cmd == "extract-all":
        def prog(done, total, rel):
            print(f"\r提取中 {done}/{total}：{rel}        ", end="", flush=True)
        stats, _ = extract_all(args.input, args.output, progress=prog, slim=args.slim)
        print()
        print(f"完成：總數 {stats['總數']}，成功 {stats['成功']}，"
              f"部分（待證據）{stats['部分（待證據）']}，待證據 {stats['待證據']}，"
              f"失敗 {stats['失敗']}，輸出 {stats['輸出檔案數']} 檔，"
              f"{stats['輸出容量bytes']/1024/1024:.2f} MB")
        return 0
    if args.cmd == "extract":
        _data_dir, resources = scan(args.input)
        by_key = {r.key: r for r in resources}
        key = args.relpath.replace("\\", "/").upper()
        if key not in by_key:
            print(f"找不到資源：{args.relpath}", file=sys.stderr)
            return 1
        ensure_output_outside(args.input, args.output)
        outputs = extract_resource(by_key[key], by_key, Path(args.output))
        for o in outputs:
            print(o)
        return 0
    return 0


if __name__ == "__main__":
    sys.exit(main())
