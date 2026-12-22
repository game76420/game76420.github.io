#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""百戰天蟲 HTML5 一鍵合併：自動提取原版資源並複製進遊戲資料夾。

用法：
  python 一鍵合併.py [原版 worms 資料夾路徑]
不給路徑時自動偵測同層或上層常見位置（worms/、worms_dosbox/worms/ 等），
找不到時請手動指定。完成後 worms-html5/ 內含 image/sound/data，可直接遊玩。
本腳本不含原版素材，資源來自使用者自己的原版檔案。
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
GAME = ROOT / "worms-html5"
EXTRACTOR = ROOT / "資源提取器" / "worms_extractor.py"
CANDIDATES = ["worms", "worms_dosbox/worms", "../worms", "WORMS", "original/worms"]
# 關鍵檔契約（v9 C3-01）：與提取器、assets.js detect/import 共用同一組
KEY_FILES = ("image/mars/logo3.png", "image/mars/worms.png", "image/mars/icons.png",
             "image/pics/l1h.png", "image/pics/l2h.png", "data/manifest.json")


def validate_output(out):
    """複製前驗 manifest 統計＋關鍵檔，驗不過回傳錯誤訊息（不動遊戲資料夾）。"""
    mpath = out / "data" / "manifest.json"
    if not mpath.exists():
        return "提取輸出缺少 data/manifest.json"
    try:
        m = json.loads(mpath.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        return f"manifest.json 無法解析：{e}"
    stats = m.get("stats") or {}
    if not str(m.get("game", "")).startswith("Worms") or stats.get("總數", 0) < 60 \
            or stats.get("失敗"):
        return f"提取不完整（總數 {stats.get('總數')}、失敗 {stats.get('失敗')}），原版可能不完整"
    missing = [k for k in KEY_FILES
               if not (out / k).is_file() or (out / k).stat().st_size == 0]  # 0 byte 視同缺檔（v10）
    if missing:
        return "提取輸出缺少關鍵檔：" + "、".join(missing)
    # v11 asset_index 用途分類驗證：game/data 類逐檔須存在且非 0 byte，
    # reference/legacy 缺失不擋（逐幀等研究用）；舊提取器無 index 時跳過不誤殺
    ipath = out / "data" / "asset_index.json"
    if ipath.exists():
        try:
            idx = json.loads(ipath.read_text(encoding="utf-8"))
        except Exception as e:  # noqa: BLE001
            return f"asset_index.json 無法解析：{e}"
        bad = [f["path"] for f in idx.get("files", [])
               if f.get("usage") in ("game", "data")
               and (not (out / f["path"]).is_file()
                    or (out / f["path"]).stat().st_size == 0)]
        if bad:
            return "提取輸出 game/data 類缺檔：" + "、".join(bad[:8])
        inv = idx.get("inventory") or {}
        print("  素材用途分類：" + "、".join(
            f"{k} {v.get('files', 0)} 檔" for k, v in sorted(inv.items())))
        driven = [f for f in idx.get("files", []) if f.get("driven")]
        if driven:  # v15 slim 輸出應 100% driven（reference/legacy 已略）
            total_f = len(idx.get("files", []))
            print(f"  遊戲真正驅動：{len(driven)}/{total_f} 檔"
                  f"（{len(driven) / total_f:.1%}）")
            if idx.get("slim") and len(driven) != total_f:
                return "slim 輸出含未驅動檔，提取器分類異常"
        # v15 sheet/logo色票誤刪防護：engine/ui 直接引用，slim 須保留
        for k in ("image/water_sheet.png", "image/hell/lava_sheet.png",
                  "image/palette/mars_logo2.png",
                  "image/palette/mars_logo3.png"):
            if not (out / k).is_file():
                return f"提取輸出缺少遊戲引用檔：{k}"
        # v16 音效/音樂/sprite 摘要驗證（提取器v15欄位；舊輸出跳過不誤殺）
        sx = m.get("sfx_summary") or {}
        if sx:
            print(f"  音效段：{sx.get('playable')}/{sx.get('segments')} 可播"
                  f"（不可達 {sx.get('unreached')}）")
            if sx.get("playable") != 60 or sx.get("segments") != 67:
                return "SFX 摘要異常（應60/67（+65火星條件）），提取器分類異常"
            wav = [f"sound/worms_{i:02d}.wav" for i in range(67)
                   if not (out / f"sound/worms_{i:02d}.wav").is_file()]
            if wav:
                return "提取輸出缺少音效段：" + "、".join(wav[:8])
        mu = m.get("music_summary") or {}
        if mu:
            print(f"  音樂：demo附 {len(mu.get('songs_present',[]))} 首"
                  f"（八槽缺 {mu.get('missing')}，demo未附檔）")
            for song in mu.get("songs_present", []):
                if not (out / f"data/music/{song}.arm.json").is_file():
                    return f"提取輸出缺少音樂資料：{song}.arm.json"
        sp = m.get("sprite_summary") or {}
        if sp:
            print(f"  sprite：非空格 {sp.get('nonempty')}/{sp.get('cells')}"
                  f"（anim {sp.get('anim_states')} 筆）")
            if sp.get("nonempty") != 868:
                return "sprite 非空格數異常（應868）"
        rs = m.get("resources_summary") or {}
        if rs:
            print(f"  原版資源用途：{rs.get('game')}/{rs.get('total')} game，"
                  f"legacy {len(rs.get('legacy', []))}（demo未載入）")
        dt = m.get("data_tables") or {}
        if dt:  # 42表登記；slim實際在輸出40（legacy2略過，v17 data_tables_present）
            total = sum(len(dt.get(k, [])) for k in ("driven", "api", "legacy"))
            present = m.get("data_tables_present") or {}
            print(f"  data對照表：driven {len(dt.get('driven',[]))}＋api {len(dt.get('api',[]))}"
                  f"（warmUp自動驅動）＋legacy登記{len(dt.get('legacy',[]))}＝{total}，"
                  f"輸出實有 {present.get('total_present', total)}")
            if total != 42:
                return f"data對照表登記不完整（{total}/42）"
            if idx.get("slim") and present and present.get("total_present") not in (40, 42):
                return "slim data對照表實有數異常（應42，v22變體表入slim）"
        # v17 index/manifest一致性：bytes非0且與實檔相符、slim manifest outputs皆存在
        zero = [f["path"] for f in idx.get("files", []) if not f.get("bytes")]
        if zero and m.get("extractor_version", "") >= "v16":
            return "asset_index 有 bytes=0 檔：" + "、".join(zero[:8])
        stale = [o for r in m.get("resources", []) for o in r.get("outputs", [])
                  if not (out / o).is_file()]
        if stale and m.get("extractor_version", "") >= "v16":
            return "manifest outputs 含不存在檔：" + "、".join(stale[:8])
        ix = m.get("indexed_summary") or {}
        if ix:
            print(f"  indexed中間格式：{ix.get('files')} 檔（reference，slim略過整圖已驅動）")
            if idx.get("slim") and ix.get("files"):
                return "slim 不應含 indexed 檔"
        # v17 ARM pan_init/樂器使用稽核（提取器v16欄位，舊輸出跳過）
        for song in ("worms", "wo-drums", "wo-ice", "wo-hell"):
            ap = out / f"data/music/{song}.arm.json"
            if ap.is_file():
                arm = json.loads(ap.read_text(encoding="utf-8"))
                if "pan_init" in arm and len(arm["pan_init"]) != arm.get("channels"):
                    return f"ARM {song} pan_init 與 channels 不符"
                if arm.get("unused_instruments"):
                    return f"ARM {song} 有未用樂器 {arm['unused_instruments']}"
                # v18 ARM loop稽核（提取器v17欄位，舊輸出跳過）
                for inst in arm.get("instruments", []):
                    if inst.get("loop_length") and inst.get("loop_end_exact") is False:
                        return f"ARM {song} 樂器{inst['index']} loop未至樣本尾"
                if "loop_instruments" in arm:
                    print(f"  ARM {song}：loop樂器{arm['loop_instruments']}"
                          f" 零音量{arm.get('zero_volume_instruments', [])}")
        # v18 palette remap/manifest交叉稽核（舊輸出跳過）
        for theme in ("snow", "hell", "mars"):
            rp = out / f"data/{theme}_coltab1_remap.palette.json"
            if rp.is_file():
                rj = json.loads(rp.read_text(encoding="utf-8"))
                if rj.get("tail_unchanged") is False:
                    return f"{theme} remap 176-255 固定區被改（應不動，0x10528）"
                if "changed_colors" in rj:
                    print(f"  remap {theme}：改變{rj['changed_colors']}色"
                          f" 係數{rj.get('coefficients')}")
        au = m.get("audit_summary") or {}
        if au:
            print(f"  manifest稽核：資源{au.get('resources_total')}"
                  f" 失敗{au.get('resources_failed')}"
                  f" GSC3壞{au.get('gsc3_checksum_bad')}"
                  f" index{au.get('index_files')}檔")
            if au.get("resources_failed") or au.get("gsc3_checksum_bad"):
                return "manifest稽核異常：有失敗資源或GSC3 checksum壞"
            if au.get("key_files_present") is False:
                return "manifest稽核異常：關鍵檔缺失"
        # v19逐檔引用盤點驗證（提取器v18欄位，舊輸出跳過不誤殺）
        ra = idx.get("reference_audit") or m.get("reference_audit") or {}
        if ra:
            print(f"  逐檔引用盤點：{ra.get('referenced')}/{ra.get('total')} 檔被引用"
                  f"（{ra.get('by_kind')}）")
            unref = ra.get("unreferenced") or ra.get("unreferenced_game_data") or []
            if unref:
                return "有 game/data 檔未被任何程式引用：" + "、".join(unref[:8])
            if idx.get("slim") and ra.get("referenced") != ra.get("total"):
                return "slim 逐檔引用盤點異常（應全引用，v22為288/288）"
            for f in idx.get("files", []):
                if f.get("usage") in ("game", "data") and not f.get("referenced_by"):
                    return f"asset_index 逐檔引用缺失：{f['path']}"
        # v20 legacy鑑識/reference分解驗證（提取器v19欄位，舊輸出跳過）
        lf = m.get("legacy_forensics") or {}
        if lf:
            fc, l1s, tab = lf.get("fcoltab") or {}, lf.get("l1s") or {}, lf.get("l1s_tab") or {}
            print(f"  legacy鑑識：FCOLTAB保留洋紅{fc.get('reserved_magenta')}/176"
                  f" L1S透明{l1s.get('transparent_pixels')} L1S.TAB GSC3解壓{tab.get('decompressed_bytes')}")
            if fc.get("reserved_magenta") != 176:
                return "FCOLTAB 鑑識異常（前176應全洋紅保留）"
            if tab.get("decompressed_bytes") != 3840 or tab.get("entries") != 960:
                return "L1S.TAB 鑑識異常（GSC3解壓應3840=960個u32）"
            if lf.get("exe_hits"):
                return "legacy 鑑識異常：EXE不應有FCOLTAB/L1S字串"
        rb = m.get("reference_breakdown") or {}
        if rb:
            tot = (rb.get("total") or {}).get("files")
            print(f"  reference中間格式：{tot} 檔（整表已驅動，slim略過）")
            if idx.get("slim") and tot:
                return "slim 不應含 reference 中間格式檔"
        ma = m.get("mars_theme_audit") or {}  # v22 MARS完整性+變體（舊輸出跳過）
        if ma:
            print(f"  MARS主題：資料夾{ma.get('folder_count')}檔、缺{len(ma.get('missing',[]))}類"
                  f"（land1/mlayer/snot/音樂），可玩={ma.get('playable')}")
            if ma.get("playable"):
                return "MARS主題完整性異常：缺地形不應標可玩"
            if idx.get("slim"):
                for vf in ("image/pics/l1s.png", "data/l1s.tab.json",
                           "image/palette/mars_fcoltab.png",
                           "data/mars_fcoltab.palette.json"):
                    if not (out / vf).exists():
                        return f"slim 缺v22追加變體檔：{vf}"
        fa = m.get("final_audit") or {}  # v23最終盤點驗證（舊輸出跳過）
        if fa:
            print(f"  最終盤點：資源{fa.get('resources_game')}+legacy"
                  f"{len(fa.get('resources_legacy') or [])}={fa.get('resources_total')}"
                  f" 輸出{fa.get('output_files')}檔 引用{fa.get('referenced_files')}"
                  f" 驅動{fa.get('driven_files')} {fa.get('output_by_usage')}")
            if fa.get("resources_total") != 64 or fa.get("resources_failed"):
                return "最終盤點異常：64資源應全成功"
            if fa.get("unreferenced_game_data"):
                return "最終盤點異常：有game/data檔未引用"
            if idx.get("slim") and (fa.get("output_files") != 288
                                    or fa.get("referenced_files") != 288
                                    or fa.get("driven_files") != 288):
                return "最終盤點異常：slim應288檔全引用全驅動"
    return None


def _looks_original(p):
    return p.is_dir() and ((p / "DATA").is_dir() or (p / "WRMS.EXE").exists()
                           or p.name.upper() == "DATA")


def find_original(arg):
    if arg:
        p = Path(arg)
        # 指定路徑也要驗證像原版資料夾，避免對錯誤目錄提取（v8）
        if _looks_original(p):
            return p
        # 拖放上層資料夾時往下找 worms/
        for sub in (p / "worms", p / "WORMS"):
            if _looks_original(sub):
                return sub
        return None
    for c in CANDIDATES:
        p = ROOT / c
        if (p / "DATA").is_dir() or (p / "WRMS.EXE").exists():
            return p
        if p.is_dir() and p.name.upper() == "DATA":
            return p
    return None


def main():
    if len(sys.argv) > 2:  # 多餘參數不靜默忽略（v9 C3-16）
        print("用法：python 一鍵合併.py [原版 worms 資料夾路徑]")
        return 2
    original = find_original(sys.argv[1] if len(sys.argv) > 1 else None)
    if original is None:
        print("找不到原版 worms 資料夾。請把原版資料夾放在本資料夾同層，")
        print("或執行：python 一鍵合併.py <原版 worms 資料夾路徑>")
        return 1
    if not EXTRACTOR.exists():
        print(f"找不到提取器：{EXTRACTOR}")
        return 1
    if not GAME.is_dir():
        print(f"找不到遊戲資料夾：{GAME}")
        return 1
    out = ROOT / "_extract_out"
    if out.exists() and not out.is_dir():  # 殘留為檔案時人話報錯（v9 C3-16）
        print(f"_extract_out 已存在且不是資料夾，請先移除：{out}")
        return 1
    if out.exists():
        shutil.rmtree(out)  # 清除上次失敗殘留，避免混入舊輸出
    print(f"原版資料夾：{original}")
    print("步驟 1/2：提取資源…")
    try:
        r = subprocess.run([sys.executable, str(EXTRACTOR), "extract-all", "--slim",
                            "--input", str(original), "--output", str(out)],  # v15精簡:略reference+legacy，100%driven
                           timeout=600)  # 提取器卡住 10 分鐘逾時報錯，不無限等待（v10）
    except subprocess.TimeoutExpired:
        print("提取逾時（10 分鐘），請確認原版資料夾未被防毒/網路磁碟卡住。")
        shutil.rmtree(out, ignore_errors=True)
        return 1
    except KeyboardInterrupt:
        print("已取消，未變更遊戲資料夾既有資源。")
        shutil.rmtree(out, ignore_errors=True)
        return 130
    if r.returncode != 0:
        print("提取失敗，請確認原版資料夾完整（含 DATA）。")
        shutil.rmtree(out, ignore_errors=True)
        return r.returncode
    # 先驗證輸出完整（manifest＋關鍵檔），驗不過不動遊戲資料夾（v9 C3-01）
    err = validate_output(out)
    if err:
        print(err + "。未變更遊戲資料夾既有資源。")
        shutil.rmtree(out, ignore_errors=True)
        return 1
    print("步驟 2/2：複製 image/sound/data 進遊戲資料夾…")
    names = ("image", "sound", "data")
    try:
        # 三目錄先全部複製到暫存驗證齊全，再換名；中途失敗不混版（v9 C3-16）
        for name in names:
            tmp = GAME / (name + "._new")
            if tmp.exists():
                shutil.rmtree(tmp)
            shutil.copytree(out / name, tmp)
        for name in names:  # 換名：舊目錄先改 _old 備份，成功才刪，失敗還原
            dst, tmp, old = GAME / name, GAME / (name + "._new"), GAME / (name + "._old")
            if old.exists():
                shutil.rmtree(old)
            if dst.exists():
                dst.rename(old)
            try:
                tmp.rename(dst)
            except OSError:
                if old.exists() and not dst.exists():
                    old.rename(dst)  # 還原既有資源
                raise
            if old.exists():
                shutil.rmtree(old)
            print(f"  {name}/ 已複製")
    except OSError as e:
        print(f"複製失敗：{e}（既有資源已盡量保留）")
        return 1
    finally:
        for name in names:  # 清理暫存，避免真資源殘留被打包散布（v9 C3-16）
            for suffix in ("._new", "._old"):
                leftover = GAME / (name + suffix)
                # _old 僅在新目錄已就位時清；還原失敗時保留供人工復原
                if leftover.exists() and (suffix == "._new" or (GAME / name).exists()):
                    shutil.rmtree(leftover, ignore_errors=True)
        shutil.rmtree(out, ignore_errors=True)
    print()
    print("完成！worms-html5/ 已是可直接遊玩的完整版。")
    print("開啟方式：在 worms-html5 資料夾執行 python -m http.server，")
    print("瀏覽器開 http://localhost:8000")
    return 0


if __name__ == "__main__":
    sys.exit(main())
