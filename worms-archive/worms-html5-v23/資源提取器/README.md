# 《百戰天蟲 Worms》資源提取器 v12

繁體中文 GUI 的 Python 資源提取器，適用於使用者自己的 DOS 版
《Worms Multiplayer Demo Version 2》(1995-10, Team17) 遊戲檔案。
本工具**不包含任何原版圖片、音效或遊戲檔案**；它讀取你本機的原版
資料夾，把資源提取到你指定的輸出資料夾。

## 啟動方式

需求：Python 3.8 以上（Windows 官方安裝版即可，tkinter 為內建）。
**不需要 Pillow 或任何第三方套件**（PNG/WAV 皆由標準庫寫出）。

- Windows：雙擊 `啟動提取器.bat`，或在命令列執行
  `python worms_extractor.py`
- 直接雙擊 `worms_extractor.py` 也可以（若 .py 已關聯 Python）。
- 無參數執行 = 開啟繁體中文 GUI。

## GUI 使用步驟

1. 「原版遊戲資料夾」選擇 `worms/` 或 `DATA/`（或包含 `worms/DATA`
   的上層資料夾皆可辨認），程式自動掃描。
2. 清單列出全部資源：檔名、格式判定、大小、狀態（成功／待證據）。
   點選任一項，右側顯示預覽：圖片縮圖、音效波形，或待證據檔案的
   資訊與 hex。
3. 「輸出資料夾」選擇提取目的地。
4. 按「一鍵全部提取」（或「提取選取項目」），進度條與結果統計
   （成功／待證據數量）會即時顯示。

## CLI 輔助用法

```
python worms_extractor.py list --input <遊戲資料夾>
python worms_extractor.py extract-all --input <遊戲資料夾> --output <輸出資料夾>
python worms_extractor.py extract MARS/LOGO1.WRW --input <遊戲資料夾> --output <輸出資料夾>
```

## 輸出結構（對齊未來 HTML5 多檔案格式）

```
<輸出資料夾>/
  image/   PNG 圖片
             mars/、hell/、pics/   各主題圖片（logo、sprite、字型、地形…）
             mars/worms_frames/    sprite 16×16 逐幀（868 張非空幀）
             mars/icons/           武器圖示 24×24 逐格（含剪影版，檔名含武器名）
             mars/kodata/          KO 能量條 4 條
             palette/              256 色色票圖（含主題重映射版 *_remap.png）
             water/、hell/lava/    水波/熔岩逐幀圖（5 層×8 幀）
  sound/   worms_00.wav … worms_66.wav  SFX 67 段（15,360 Hz）
             music/*.mid           ARM 音樂轉 MIDI（4 首）
             music/<曲名>/*.wav    SAM 逐樂器樣本（16,726 Hz，note37 調音）
  data/    manifest.json（每檔來源、格式判定、尺寸、色盤、SHA-1、狀態）
             *.palette.json        色盤 RGB 陣列（含 *_remap 重映射版）
             *.tab.json            地形高度表（960 欄，含出生點規則）
             sfx_segments.json     SFX 67 段用途對照（證實/推測/未用）
             icons_weapons.json    武器圖示對照表
             worms_sprite_frames.json  sprite 幀表
             kodata.json           KO 能量條規則
             indexed/              解壓後原始索引資料（.bin，供 HTML5 直接用）
             music/*.arm.json      ARM 完整解析（樂器表、order、事件清單）
             music/*.instruments.json  SAM 樂器邊界/loop 表
```

未來 HTML5 骨架預計為 `index.html` + `css/` + `js/` + `image/` + `sound/`，
提取輸出可直接放入其中，`data/manifest.json` 供程式載入對照。

## 格式判定表（證據詳見 EVIDENCE.md）

| 格式 | 數量（demo 包） | 解碼規則 | 狀態 |
|---|---:|---|---|
| GSC3 壓縮 | 28 | 檔頭 `GSC3`+checksum+解壓大小；token 高位元旗標區分 literal / 回溯參照 | 成功（28/28 checksum 吻合） |
| 色盤 .WCT/COLTAB1/FCOLTAB | 18 | 1024 bytes = 256 色 × [0,R,G,B]，8-bit | 成功 |
| 索引圖 .WRW 等 | 31 | GSC3 或 raw 8bpp，尺寸逐檔判定（320×200/240/168、432×192、960×400…），透明索引 128 | 成功 |
| WATER/LAVA | 2 | GSC3；5 層×8 幀，每幀 216×11 | 成功 |
| 地形 .TAB | 3 | 960 個 u32 LE 高度 | 成功（精確生成規則待證據） |
| WORMS.SFX | 1 | 2048 bytes 檔頭（start/end 兩表）+ signed 8-bit PCM，67 段 | 成功（段名：證實6/推測53/未用8） |
| .SAM 樣本庫 | 4 | signed 8-bit PCM 串接，邊界由 ARM 樂器表決定 | 成功（逐樂器切分） |
| .ARM 音樂序列 | 4 | ARMED1；channel-major pattern、6-byte cell、雙效果欄 | 成功（事件 JSON + MIDI） |

SFX WAV 以 15,360 Hz 寫出（EXE 載入常式證據；15,000 Hz 是混音率上限，
非素材取樣率）。SAM 逐樂器以 note 37 播放率 16,726 Hz 寫出。見 EVIDENCE.md §11。

## v2 已破解（原 v1 待證據）

- `.ARM` pattern／音符／效果／樂器表完整解碼；`.SAM` 邊界與 loop 切分。
- SFX 檔頭更正為 2048 bytes、取樣率 15,360 Hz、67 段用途對照。
- sprite 16×16 切格、ICONS 武器對照、KODATA 分段與繪製規則。
- FCOLTAB 確認 demo 未載入；主題色盤重映射公式（回合開始暫時效果）。
- L1H 主題更正為 SNOW 色盤；SCORBDAT 前置 bytes 證實為零；L1S 為舊檔。

## 仍待證據（不會假裝解出）

- SFX 推測段的確切台詞、未用段的完整版用途。
- sprite 逐狀態完整幀表（幀號由程式碼驅動，無資料表）。
- 詳細清單見 EVIDENCE.md §12。

## 版權提醒

提取出的圖片與音效為原版遊戲素材，僅供你個人研究與本機重製使用，
請勿散布。本提取器 zip 內不含任何原版素材。

## v8 備註

- SFX 段名表依 WRMS.EXE 60 個呼叫點更新；無呼叫點段標「待證據」。
- ARM JSON 含每 row 的 speed/tick_sec/row_sec。
- MIDI 匯出為近似：部分 ARM 效果（porta/volslide/retrigger 等）無法完整對應 MIDI，遺失效果請以 ARM JSON 為準。
- manifest 只存輸入資料夾名，不洩漏本機絕對路徑；輸出檔數與實際一致。
