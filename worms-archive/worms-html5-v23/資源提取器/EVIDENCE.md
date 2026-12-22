# 《百戰天蟲 Worms》DOS 版資源格式證據報告（提取器 v1）

對象：使用者上傳 `worms_dosbox.rar`，內容為
**Worms Multiplayer Demo Version 2 (Bug-fixed)，October 1995，(C) 1995 Team17**
（證據：`worms/README.TXT`、`worms/FILE_ID.DIZ`）。`dosbox.conf` 掛載
`worms` 後執行 `WRMS`；主程式 `worms/WRMS.EXE`（407,997 bytes，DOS4GW
保護模式 LE 執行檔），另有 `T17VIEW.EXE`、`DOS4GW.EXE`。
DATA 下共 64 個資源檔。以下每項結論皆以本包檔案實測驗證
（解壓 checksum、渲染目視、波形統計、EXE 反組譯交叉參照），
未證實者標「待證據」。

## 1. GSC3 壓縮（核心格式，28 檔）

- 檔頭 12 bytes：magic `GSC3`、u32 LE checksum、u32 LE 解壓後大小，
  其後為 token stream。
- 解碼規則（由 `WRMS.EXE` depack 常式反組譯還原，顯示位址約
  `0x14ff6`，輔助函數約 `0x14f54`/`0x14f98`/`0x14fcd`；
  顯示位址 = 物件偏移 + `0x10000`）：
  - 長度 token 首 byte `b`：`flag = b>>7`，`code = (b>>5)&3` 為後續
    額外 byte 數，`value = b & 0x1f`，之後每讀一 byte
    `value = (value<<8)|byte`，`length = value+1`。
  - `flag=0`：literal run，直接複製 `length` bytes。
  - `flag=1`：back-reference，再讀距離 token：首 byte `b2`，
    `code2 = b2>>6`，`value2 = b2 & 0x3f`，額外 byte 同樣
    big-endian 併入，`distance = value2+1`，逐 byte 自輸出
    `[-distance]` 複製 `length` bytes（允許重疊）。
- Checksum：`c=0`，對每解壓 byte `c = rol32(c,1) XOR byte`。
- 驗證：28 個 GSC3 檔全數解壓大小正確、輸入恰好消耗完、
  checksum 完全吻合。EXE 內字串 `GSC3`、
  `Depack buffer too small for %s!` 與此互證。
- 例外：`MARS/SCORBDAT` 有一筆 `distance=640`、當時輸出位置 638
  的參照（回溯至輸出起點前 2 bytes）。原版應解壓至既有緩衝區並
  讀到前置內容；以零填充前綴解碼後大小 3,840、輸入恰耗完、
  checksum 吻合。**原版前置緩衝內容本身待證據**，提取器以零前綴
  處理並驗證 checksum。

## 2. 色盤 .WCT / COLTAB1 / FCOLTAB（18 檔，各 1,024 bytes）

- 格式：256 色 × 4 bytes `[0, R, G, B]`，byte0 恆為 0，RGB 8-bit。
  例：MARS `COLTAB1` 第 0 色黑、第 1 色白 (255,255,255)。
- `LOGO1.WCT` 色值多為 4 的倍數（疑 6-bit 色階放大來源），
  檔案本身仍 8-bit，提取直接使用。
- `FCOLTAB` 前 176 色為洋紅 (255,0,255)，疑前端未用/保留區；
  確切用途待證據，提取保留原色盤。
- 遊戲載入色盤後清零第 0 色，並依主題對前 176 色重映射
  （EXE 約 `0x10528` 函數，灰階加權後依主題縮放各通道）。
  提取器保留原檔色盤、不自行改色；重映射細節待 HTML5 階段還原。
- 透明索引：sprite/地形/背景以 index 128 (`0x80`) 為透明
  （EXE 約 `0x108a6` 函數把緩衝區 `0x80` 改 0 佐證）。
  PNG 輸出將 128 轉 alpha=0（僅用於證實以 128 為背景的圖），
  manifest 記錄 `transparent_index`。

## 3. 索引圖（尺寸皆經渲染目視驗證）

| 檔案 | 解壓/原始大小 | 尺寸 | 色盤 | 備註 |
|---|---:|---:|---|---|
| MARS/LOGO1.WRW | 64,000 | 320×200 | LOGO1.WCT | Ocean 商標 |
| MARS/LOGO2.WRW | 64,000 | 320×200 | LOGO2.WCT | Team17 商標 |
| MARS/LOGO3.WRW | 76,800 raw | 320×240 | LOGO3.WCT | WORMS! 標題，未壓縮 |
| PICS/SC0–SCB.WRW | 各 53,760 | 320×168 | 同名 .WCT | 展示截圖圖 12 張 |
| MARS/WLOGO | 54,080 | 320×169 | MARS COLTAB1 | WORMS 紅色商標 |
| MARS/LAYER2、LAYER3 | 各 82,944 | 432×192 | MARS | 背景中/遠層，LAYER2 上半透明 |
| HELL/BACK1、BACK2 | 各 82,944 | 432×192 | HELL | 地獄背景，BACK1 上半透明 |
| MARS/WORMS | 245,760 | 320×768 | MARS，透明128 | 蟲/武器/特效 sprite sheet |
| MARS/ICONS | 30,720 | 320×96 | MARS，透明128 | 武器圖示 sheet |
| MARS/SCORB | 10,240 | 320×32 | MARS | 計分板/WIND 底圖 |
| MARS/SCORBDAT | 3,840 | 320×12 | MARS | 漸層條（見 GSC3 例外） |
| MARS/KODATA | 16,128 | 288×56 | MARS | 4 條 KO 能量條，每條 288×14 |
| MARS/FRONTFNT | 12,800 | 320×40 | MARS | 前端字型，字格 10×10，2 色×64 字 |
| MARS/FONT1 | 3,840 raw | 480×8 | MARS，透明128 | 字格 8×8，60 字（EXE `(char-0x20)*8` 佐證） |
| MARS/FONT2 | 7,104 raw | 296×24 | MARS，透明128 | 4 色變體各 296×6，字格 5×6（EXE stride 296 佐證） |
| PICS/L1H、L1S、L2H | 各 384,000 raw | 960×400 | HELL/SNOW，透明128 | 地形圖（800×480 渲染為雜訊，已排除） |

- WATER / HELL/LAVA：解壓各 95,040。EXE 常數：幀距
  `0x948=2,376`、層距 `0x4a40=19,008`、幀索引 `&7` 循環，
  故結構為 **5 層 × 8 幀 × 每幀 216×11**。逐幀渲染呈波浪條紋，
  層越後越亮。用 MARS 色盤看 WATER 偏綠，疑因主題色盤重映射
  （見 §2），提取保留索引與原色盤。
- 地形圖首 4 bytes：`L1H` 首 dword=1、`L2H`=3（主題編號），
  `L1S` 為 `80 80 80 80`。EXE 載入後把首 dword 存為主題 id，
  再覆寫為 `0x80808080` 透明；提取 PNG 同樣以透明覆寫，
  manifest 記錄主題編號。L1S 主題 id 待證據。
- 待證據：WORMS sprite sheet 逐格動畫表（16×16 格為合理推測，
  格號/幀序/偏移/速度未由 EXE 動畫表完整還原）、ICONS 每格
  尺寸與武器對照、KODATA 子矩形繪製規則。

## 4. 地形高度表 .TAB（3 檔）

- `L1H.TAB`、`L2H.TAB` raw 3,840 bytes；`L1S.TAB` 為 GSC3，
  解壓後同為 3,840。
- 結構：960 個 u32 LE，對應地形寬 960 的每欄地表高度。
  實測與地形圖比對：多數欄位 `TAB[x] ≈ 首個非透明像素 y − 1`，
  空欄為 0；裝飾物（雪人、惡魔）上方欄位有例外，顯示 TAB
  可能只記錄主地表。**精確生成規則待證據**。
- 提取輸出 JSON 陣列。

## 5. 音效 WORMS.SFX（710,912 bytes）

- 開頭 67 個 u32 LE offset（268 bytes，首筆為 0，單調遞增），
  其後為 PCM 資料，共 **67 段**，末段至 EOF。
  EXE 選單字串 `TEST EFFECTS (0-67)` 與段數差 1，**待證據**
  （可能含一段程式產生音或標示誤差）。
- PCM：signed 8-bit、單聲道（signed 平均 ≈0.36、相鄰差分
  平均絕對值 ≈7.64，波形連續；unsigned 解讀平均偏離中點）。
- 取樣率：WAV 以 **15,000 Hz** 寫出。證據：README 稱
  Soundblaster 自動偵測重播頻率 15 kHz；EXE 內常數
  `15000 (0x3a98)`；後續版 Worms Reinforcements 官方 sampling
  文件稱樣本以 15,000 Hz 播放。**這是重播率基準，素材原生
  取樣率未完全證實。**
- 提取切出 67 個 16-bit PCM WAV，manifest 記錄各段資訊。
  各段正式名稱/用途對照待證據。

## 6. 音樂 .ARM / .SAM（4 組，部分待證據）

- `.ARM`：magic `ARMED1\0`，byte7=`0x82`，offset 32–62 為
  31 個空格、63 為 0（64-byte 檔頭含空白名稱欄）。
  Body 自相關在 lag 12 多數最強（`WORMS.ARM` 為 lag 14），
  疑 tracker row 結構，但 **pattern/音符/效果/樂器表編碼
  尚未證實**。公開搜尋未找到 `ARMED1` 格式文件。
  提取器原樣複製 + 檔頭分析 JSON，狀態「待證據」。
- `.SAM`：無檔頭，signed 8-bit PCM 樣本庫串接（平均≈0、
  波形連續）。各樂器樣本邊界、loop 點、基準音高在 ARM
  樂器表中，**待證據**。提取器整檔以 15,000 Hz 匯出 WAV
  供試聽/波形檢視，標明邊界未切分。

## 7. WRMS.EXE 佐證

- LE 格式：LE header 於 file offset `0x2a50`；Object 1
  virtual size `0x3a3fd`、base `0x10000`；Object 2
  `0x223f80`、base `0x50000`。Fixup table 解析 10,954 筆，
  用於字串/緩衝區交叉參照。
- 字串表含完整版主題路徑（FORREST、SNOW、MARS、HELL、
  DESERT、BEACH、CANDY、NAM、JUNK、GEIGER 等），demo 只附
  部分主題；`LOADING.WRW/.WCT` 字串存在但 demo 包內無此檔。
- 載入順序（約 `0x108c6` 起）：MARS `COLTAB1`、`LAYER2`、
  `LAYER3`、`WATER`、`WORMS`、`ICONS`、`SCORB`、`SCORBDAT`、
  `KODATA`、`FONT1`、`FONT2`、`WLOGO`、`FRONTFNT`；
  緩衝區位址差與解壓大小吻合（如 LAYER2/3、COLTAB 各差
  82,944）。
- 地形載入：demo 交替載入 `data/pics/l1h`+`.tab` 與
  `l2h`+`.tab`；`L1S` 在包內但未見 demo 載入字串
  （原因待證據）。
- 音訊檔名字串含完整版多首 `.arm/.sam` 與多語 SFX 變體，
  demo 只附 4 組音樂與 `WORMS.SFX`。

## 8. 公開來源（僅作線索，結論以本包驗證）

- `https://github.com/kai-dj/wkWormsOne`：搜尋摘要提及 Team17
  GSC3 packing、320 寬 sprite sheet、COLTAB1 8-bit 色盤。
  **未抄其程式碼**；GSC3 演算法由本包 EXE 反組譯獨立還原並
  以 checksum 驗證。
- `https://www.twoayem.co.uk/worms/original/team17/sampling.txt`：
  Worms Reinforcements 樣本文件（15,000 Hz、8-bit），屬後續
  版本，僅輔助 SFX 取樣率判定。
- `https://www.twoayem.co.uk/worms/original/team17/gfxcon.txt`：
  自訂圖形流程說明（色盤前 80 色、colour 0 transparent），
  與本包透明索引 128 不同，不可混用，僅作背景參考。

## 9. 實測統計（提取器 v1，本包全量）

- 資源總數 64：成功 56、部分（待證據）4（.SAM）、
  待證據 4（.ARM）、失敗 0。
- 輸出 266 檔（+ manifest.json），共 6.29 MB：
  PNG 圖片（含色票、水波/熔岩逐幀 80 張）、WAV 71 段
  （SFX 67 + SAM 4）、JSON 與索引資料。
- GSC3 28/28 checksum 吻合。

## 10. 待證據清單

1. `.ARM` pattern/音符/效果/樂器表完整解碼。
2. `.SAM` 各樣本邊界、loop、基準音高、原生取樣率。
3. SFX 67 段正式名稱與用途；選單 0–67 與段數差 1；
   15,000 Hz 為重播率、原生取樣率未證實。
4. `FCOLTAB` 確切用途。
5. WORMS sprite sheet 逐格動畫定義；ICONS 每格對照；
   KODATA 子矩形規則。
6. `.TAB` 精確生成規則與裝飾物例外原因。
7. 主題色盤重映射對 WATER 等圖的最終顯示色。
8. `SCORBDAT` GSC3 回溯前置緩衝的原始內容。
9. `L1S` 主題 id 與 demo 未載入原因。

## 11. v2 破解未解資源（2026-12-22）

研究報告：`research_v2/arm_sam.md`、`research_v2/sfx_palette.md`、
`research_v2/sprites_terrain.md`（含驗證腳本）。以下位址為 LE Object1 VA
（顯示位址 = 物件偏移 + 0x10000）。

### 11.1 .ARM 音樂序列 — 完整破解

- 佈局（u32 LE）：0 `ARMED1\0`、7 `0x82`（播放器未讀）、32–63 名稱欄、
  64 channels（≤8，檢查 `0x34ecc`）、68 patterns、72 order u8[256]
  （0xFF 結尾）、328 初始 pan（`pan=(b<<4)&0xFF`）、360 instruments、
  364 樂器表（每筆 12 bytes：length、loop_field、volume 0–255），
  其後 pattern 資料。載入器 `0x34e66`、包裝 `0x3545a`。
- Pattern 為 channel-major（for channel → for pattern → 64 rows），
  每 row 6-byte cell `[note, instrument, eff1, param1, eff2, param2]`
  （1-based、雙效果欄）；cell 前 `0xFF,n` = 該 cell 連續重複 n rows
  （含音符時每 row 重觸發）。Row 解碼 `0x34cf2`。
- 音高：period 表 `[1712…907]`（`0x31cb6`）`>>octave` 展開 120 音，
  播放率 `3579546 // period` Hz（`0x33ebd`），note 37（C）= 16,726 Hz。
  時序：PIT divisor 0x40A2 → IRQ 72.113 Hz（`0x151c3`），tempo 累加器
  初始 0xB6DB（125 BPM），speed 初始 6。循環：WORMS 回 order 0，
  其餘回 order 1。
- 效果（十進位）：1/2 porta、3 tone portamento、4 vibrato、
  5 param=1 關 loop、9 sample offset（雙欄皆 9）、10 vol slide、
  11 set pan、12 set volume、13 pattern break（BCD）、14 extended、
  15 speed/tempo；0/6/7/8 無實作。效果常式 `0x348c5`/`0x34692`。
- 驗證（4 首全過）：pattern 資料恰消耗至 EOF、樂器 length 總和恰等於
  SAM 大小、order/note/instrument/loop 值域合法。一遍時長：
  WO-DRUMS 11.49s、WO-HELL 353.73s、WO-ICE 215.81s、WORMS 55.91s。
  提取器匯出事件 JSON + MIDI（note37=C5，效果保留於 JSON）。

### 11.2 .SAM 樣本庫 — 邊界/loop 破解

- 邊界完全由 ARM 樂器表決定（offset 累加）；`loop_field=0` 不 loop，
  否則 loop 起點 = 樣本起點 + loop_field − 2。8 組跨曲逐位元組相同
  樣本佐證邊界正確。
- 無固定原生取樣率：loop 樣本自相關週期恰 32/64/128 samples，
  以 note 37 的 16,726 Hz 播放得 ≈523/261/131 Hz（C5/C4/C3），
  證明依 note 37=C 調音。提取器逐樂器以 16,726 Hz 匯出 WAV。
  15,000 Hz 是 SFX 混音率，與音樂無關（已排除）。

### 11.3 WORMS.SFX — 檔頭更正、段名、取樣率

- **更正 §5**：檔頭是 **2,048 bytes**（`start[256]` + `end[256]` u32 表，
  PCM 自 0x800 起），非 268。證據：播放常式 `0x33c1d` 以
  `base+0x800+start[idx]`/`end[idx]` 取段；`end[66]=708,864=
  檔案大小−2,048`；每段長度皆 256 倍數。v1 切段整體位移 1,780 bytes，
  v2 已修正。
- 67 段、索引 0–66，播放常式無範圍檢查/無 +1/無第 0 段特殊；
  遊戲內最大用到 66。TEST EFFECTS 在 demo 點擊處理 `0x1ff9f`
  只實作 AUDIO QUALITY 與 PLAY THEME，測試功能未實作；
  `(0-67)` 應為完整版標示或標示誤差，無程式產生音證據。
- 段名對照（EXE 無名稱表）：證實 6 段（14 落水、45 TIME'S UP、
  50 投降、55 爆炸、64 熔岩、65 鼻涕）、推測 53 段（呼叫點上下文+
  波形）、demo 未用 8 段（22、32、33、51、56、58、59、62）。
  全表見 `research_v2/sfx_palette.md` §2 與提取輸出 `sfx_segments.json`。
- 取樣率 **15,360 Hz**（載入 `0x33b4a`：ENGLISH ecx=0x1400，
  頻率=ecx×3；其他語系 14,334 Hz）。15,000 Hz 是 AUDIO QUALITY=10
  的混音率（`quality*1000+5000`）；§5 引的 0x3a98 常數在 `0x20da7`
  是聯賽分數上限，與音訊無關。WAV 改以 15,360 Hz 寫出。

### 11.4 FCOLTAB 與主題色盤重映射

- FCOLTAB：demo 主程式**不載入**（無字串、無載入點），疑完整版
  前端色盤。前 176 色洋紅 = 主題色區保留標記（非遮罩，透明是 128）；
  後 80 色與 MARS COLTAB1 僅差 16 色。遊戲視 176–255 為固定區
  （淡入淡出預設只處理前 176 色 `0x1e3f0`）。
- 重映射（`0x10528`，僅前 176 色）：`gray=(2R+5G+B)//8`，
  `R'=gray*cr//256` 等。係數：FOREST/NAM/GEIGER (240,256,224)、
  SNOW/JUNK (224,240,256)、MARS/CANDY (256,224,192)、
  HELL/DESERT/BEACH (256,240,224)。
- 定位更正：這是**回合開始暫時單色調效果**（主題載入 `0x10688`
  在計時器非零時備份原色盤後重映射，計時歸零淡入還原並顯示
  GET 'EM），非常態顯示色。WATER 常態色由主題色盤決定：
  SNOW 藍階為水（正確）、MARS 綠階是 snot、HELL 橙黃是 lava。
  提取器 WATER 改以 SNOW 色盤預覽，並輸出各主題重映射色盤。

### 11.5 Sprite / ICONS / KODATA 切格

- WORMS sheet：**16×16、20 欄×48 列 = 960 格**（868 非空）。
  索引公式 `0x1dd42`：`offset=(index/20)*5120+(index%20)*16`；
  鏡像圖 `0x11f05` 逐格水平翻轉（朝左用）；繪製 `0x1e064` 16×16 blit。
  無動畫資料表，幀號程式碼驅動（如 `0x1b9aa` 幀 303–314）；
  逐狀態完整幀表仍待證據。提取器逐幀切 PNG + 幀表 JSON
  （列分類為目視推定）。
- ICONS：**24×24、13 欄×4 列**（彩色 2 列+剪影 2 列，剪影偏移
  +15360）。武器表 `0x5c266` 共 30 筆×20 bytes，名稱/圖示對照
  全有證據（BAZOOKA…BLOWTORCH、DRILL、NINJA ROPE、BUNGEE、
  GIRDERS、KAMIKAZE、PROD、MINIGUN、BANANA、SHEEP、SKIP GO、
  SURRENDER）；面板 2 頁×12 格，表 24–29 疑箱子替換槽（待證據）。
- KODATA：左條 133 + KO 徽章 22 + 右條 133，4 條 288×14
  （黃滿/紫紅空/加黑線半條版）。繪製 `0x11910`：
  滿寬 `q=133*顯示值/(4*max)`、空寬 `133-q`；樣式 0/1 左右隊
  14 高、2–5 上下半條 7 高。

### 11.6 .TAB / SCORBDAT / L1S

- .TAB：主地表高度曲線（編輯器匯出，不含裝飾物），唯一使用點
  `0x23f6e` 出生點抽樣（x∈[32,927]，接受 32–334）；碰撞不用 TAB。
  吻合率（TAB==首個非透明 y−1）：L1H 568/763 固體欄（74.4%）、
  L2H 552/817（67.6%）、L1S 402/960（41.9%，|diff|≤1 為 72.7%）；
  例外段恰對應裝飾物（雪人、惡魔等）。HTML5 應直接用原版 TAB。
- SCORBDAT 前置 2 bytes = **0, 0（證實）**：載入順序 SCORBDAT
  先於 KODATA（`0x10933`<`0x10942`），緩衝區屬 BSS 清零區；
  零前綴 checksum 0x37684746 完全吻合。v1 處理正確。
- L1S 與主題更正：主題表（switch `0x106cc`）0 FORREST、**1 SNOW**、
  2 MARS、**3 HELL**、4 DESERT、5 BEACH、6 CANDY、7 NAM、8 JUNK、
  9 GEIGER。故 **L1H（id1）是雪地、L2H（id3）是地獄**，
  SNOW/COLTAB1 是給 L1H 用的（v1 誤用 HELL 色盤渲染 L1H，v2 更正）。
  L1S 為 SNOW 舊地圖遺留檔（首 dword 無 id、TAB 為 GSC3、時間較舊），
  demo 地形載入 `0x24617` 硬編碼交替 l1h/l2h，EXE 無 `l1s` 字串。

### 11.7 v2 實測統計

- 資源總數 64：成功 **64**、部分 0、待證據 0、失敗 0
  （語意層待證據見 §12，不影響解碼）。
- 全量輸出 **1,252 檔 + manifest.json**，共 **8.01 MB**
  （8,396,508 bytes）：含 sprite 逐幀 868 張、ICONS 逐格、
  SFX 67 WAV（15,360 Hz）、SAM 逐樂器 WAV、ARM 事件 JSON + 4 首 MIDI。
- GUI（Xvfb 實測）掃描顯示可提取 64、待證據 0、失敗 0；
  ARM/SFX/SAM 資訊欄顯示解析摘要、段名與樂器表。

## 12. 待證據清單（v2 更新，取代 §10）

1. SFX 53 段推測段的確切名稱/英文台詞；8 段未用段完整版用途；
   `(0-67)` 來源（需完整版 SFX 比對或試聽）。
2. WORMS sprite 逐狀態完整幀表與各列武器歸屬的程式證據；
   武器表 24–29 替換時機；KODATA 隊色對應。
3. ARM byte7 `0x82`、offset 8–31 殘留 byte 語義；混音器插值細節；
   效果 4/5/9/13 本包未使用（僅程式碼證實）。
4. FCOLTAB 在完整版/T17VIEW 的實際載入點；重映射計時器確切啟動時機。
5. TAB 編輯器原始高度曲線生成方式；空欄 0 與 ~397 區分規則。
6. 其他語系 SFX（14,334 Hz）與非 demo 音樂曲目不在本包，無法驗證。

## 13. HTML5 v1（繁體中文版，2026-12-22）

多檔案：`game/worms-html5/`（index.html + css/ + js/ + image/ + sound/ + data/），
交付 zip 不含原版素材；資源由使用者以提取器 v2 提取後放根目錄，
或在遊戲內選提取輸出資料夾存 IndexedDB 自動套用。
中文化層：全部 UI 繁體中文，武器 30 筆逐一翻譯（`中文化對照表.md`，
英文原名保留對照）；中文字型指定微軟正黑體
（`"Microsoft JhengHei","微軟正黑體",...`，CSS 與 Canvas 相同堆疊），
非 Windows 退回系統 sans-serif。原版點陣字型僅英文，不用於中文；
標題圖英文商標不動；SCORB 含英文 WIND，HUD 改中文自繪不使用該圖。

### 13.1 證據常數（README.TXT / §11）
- 2 隊 × 4 蟲、血量 100、回合 60 秒、比賽 10 分鐘 1 回合。
- 操作：左右移動、Enter 跳躍、上下瞄準、空白蓄力射擊、右鍵武器圖示、
  C 回到目前蟲蟲、滑鼠捲動地形。
- 武器傷害/彈藥：火箭筒 50 無限受風、追蹤飛彈 50×2、霰彈槍 25×2 槍、
  烏茲約 50、手榴彈 50 無限不受風引信 1–5 秒、集束炸彈 50×5（小彈 25×5）、
  火焰拳 30、龍焰彈 30、炸藥 75×1 引信 5 秒、地雷 50×2、空襲×1、瞬移×2、
  噴火鑽/氣動鑽 15、鋼樑×5（v1 未實作）；綿羊/香蕉/繩索/蹦極/箱子
  試玩版未開放（README 明載）。
- 掉水/熔岩/出左右界即死；血量歸零自爆波及附近蟲。
- 地形 960×400（L1H 雪地、L2H 地獄）、TAB 出生抽樣 x∈[32,927]、
  高度 32–334；sprite 16×16 朝左翻轉；水/熔岩 5 層×8 幀；
  SFX 證實段 14/45/50/55/64/65；音樂 ARM 事件 + SAM 樂器 tracker 播放
  （note 37=C 調音、loop 依樂器表，效果僅實作音量 12/聲像 11）。

### 13.2 待證據（v1 用合理值先行，不假裝原版數值）
- 重力 340 px/s²、投射速度 130–530、風力範圍 ±10 與加速度、
  爆炸半徑（火箭筒 30、炸藥 42 等）、傷害距離衰減、擊退量。
- 移動 46 px/s、跳躍初速、墜落傷害門檻、自爆半徑 24/傷害 25、
  空襲單顆傷害 30、神風傷害 50、追蹤轉向率、摩擦。
- sprite 逐狀態幀號為列分類目視推定（待機列 9、走路列 39、墜落列 44、
  各武器瞄準列 0–6/12），非 EXE 動畫表證據。
- 雪地背景層：demo 僅附 MARS LAYER2/3 與 HELL BACK1/2，
  雪地 v1 用 LAYER2/3 原色（偏紫），原版雪地色盤套用方式待證據。
- 音樂效果滑音/顫音等未還原；循環點 v1 整首循環（原版 WORMS 回 order 0、
  其餘回 order 1，§11.1）；SFX 推測段（發射 11、槍聲 21、彈跳 13、
  受傷 16、跳躍 3）為推測對照。
- 比賽時間到以總血量判定為 v1 規則（原版判定方式待證據）。

### 13.3 實測
- 本機伺服器 + Chromium（CDP）：標題選單→雪地/地獄戰鬥→武器選單→
  火箭筒投擲爆炸（敵方 100→64、自己濺傷 100→83、地形破壞、擊退）
  →回合切換至藍隊，console 無錯誤；無資源時顯示中文說明畫面。
- 截圖 `shots/worms_html5v1_*_20261222_052006.png`（選單/雪地瞄準/
  爆炸/武器選單/地獄/資源說明）。本機 Linux 無微軟正黑體，
  截圖中文為備援字型渲染；Windows 將優先使用微軟正黑體。

## 14. HTML5 v2 手機觸控控制（2026-12-22）

不改玩法常數與證據結論，僅新增輸入方式：觸控按鈕與鍵盤共用
同一邏輯（引擎 `Game.input`：移動/瞄準按住、跳躍、發射按住蓄力
放開發射、引信切換、回目前蟲蟲、點地圖指定目標）。
鏡頭新增單指拖曳平移與雙指捏合縮放（1–2.6 倍，Pointer Events；
滑鼠拖曳與滾輪縮放同步支援），拖曳超過門檻不觸發點選指定目標。
觸控裝置偵測（pointer: coarse / 首次觸控 / ?touch=1）才顯示觸控
按鈕層並把 HUD 移至上方，桌機介面不變；直式顯示旋轉提示但可玩；
safe-area 內距、touch-action:none、防長按選單/選取。
資源選擇畫面在觸控裝置顯示手機提醒（iPhone Safari 等不支援
資料夾選擇時改放 image/sound/data 進遊戲根目錄）。

實測（本機伺服器 + Chromium 觸控模擬，console 無錯誤）：
844×390 橫式戰鬥觸控移動/瞄準/武器選單點選手榴彈/按住發射蓄力
（power 0.56）放開投擲/拖曳平移/雙指縮放至 2.6 倍皆通過；
390×844 直式旋轉提示顯示；1280×720 桌機觸控鈕隱藏、鍵盤移動正常。
截圖 `shots/worms_v2mobile_*_20261222_053044.png`
（橫式戰鬥/武器選單/蓄力/縮放/直式提示/桌機回歸）。
已知限制：投射物飛行期間鏡頭自動跟隨，與手動拖曳同時進行時
以跟隨為準；縮放下限 1 倍（不縮小到全地圖）。

## 15. v3 反編譯證據與施工（2026-12-22）

研究報告：`research_v3_physics.md`（物理/武器常數）、`research_v3_behavior.md`（動畫表/HUD/行為）。
關鍵新證據：50.078fps tick、1px=512定點、重力61/幀²≈299px/s²、初速∝(power-15)滿蓄540、
風±16加速度20.9×wind僅火箭、爆炸半徑多數45（炸藥75/地雷45/空襲24×8/神風與自爆38）、
二次傷害衰減、擊退dmg×3.125、洞口61/41/25、步行17.2、跳躍-100/47.5、無墜落傷害、
摩擦0.898/雪地0.969、反彈MAX0.6/MIN0.2、鋼樑彈藥3、動畫表0x5b38e（67筆）、
F2手榴彈組/F3霰彈組、突然死亡續戰、demo有CPU AI（0x31bb4）。
v3共104項修正逐條見遊戲內`更新紀錄_v3.md`。
資源使用：64項中61項已接（95.3%），未接3項為demo未載入FCOLTAB/L1S/L1S.TAB；
SFX 59/67段接入，8段demo未用維持不接。
待證據：比賽時間README 10分 vs EXE demo 2分衝突、SC/WO-DRUMS觸發時機、
SFX推測段語意、追蹤公式細節、爬坡上限、鑽頭速率。

## v4 查證修正（2026-12-22）
- 三份反編譯研究：research_v4_weapons.md（57項）、research_v4_flow.md（48項）、research_v4_audio_sprite.md（66項），共171候選差異。
- 定案：追蹤飛彈整數平方根公式、爬坡上限7px、鑽頭3px/幀21幀、預置地雷預設8、SFX原版使用64/67（僅56/59/62未用）。
- 實作112項修正，逐條見 game/worms-html5/更新紀錄_v4.md。
- 比賽時間維持10分鐘（使用者未決定）；突然死亡不升水位。

## v5 查證修正（2026-12-22）
三路反編譯研究 research_v5_weapons.md（64 候選）、research_v5_flow.md（56）、research_v5_audio_sprite.md（60），合計 180 候選；實作 112 項真修正，逐條見遊戲內 更新紀錄_v5.md。
新定案：BANZAI 半徑 trunc(r×3/2) 上限 90（0x25b40）；ENERGY 75–500 步距 25 環繞（0x22319）；地雷放置 250 tick 不觸發（0x18403）；迷你機槍 demo 可用 24 發/散佈±4/上限80（0x18371）；霰彈/烏茲/迷你/龍焰無重力（0x284cd）；撤退扣 5 秒僅忍者繩（0x2c28d）；SC 展示 63 秒閒置/每張 4 秒/不循環（0x22f3a）；attract 30 秒雙 AI（0x22c57）；WO-DRUMS 為開局 intro 音樂 549 tick（0x134dd）；語音分派優先序更正（0x1d660）；ARM eff12 順序、porta period 域、periodOf (note-1)；FRONTFNT charset 表 0x5e678；WATER/LAVA 60ms 層相位+2；pending 傷害結算（0x1d924）。
素材使用率：資源 61/64 維持（FCOLTAB/L1S/L1S.TAB demo 未載入不接）；SFX 播放 48→56/67（56/59/62 原版未用、63 忍者繩/65 火星維持未接註明，63 暫作選武器音標推測）；sprite 參照約 276→430/960；ICONS 可達 28→30/52。
待證據：比賽時間 10 分 vs 2 分（維持 10 分）、未知狀態語意、AI 權重、重播還原範圍、attract 退出細節、部分 SFX 語意。

## v6 查證輪（2026-12-22）
三路反編譯研究 research_v6_weapons.md（73候選）／research_v6_flow.md（60）／research_v6_audio_sprite.md（60），實作112項，逐條見遊戲內更新紀錄_v6.md。
定案：空襲彈/集束小彈格448-455 3x3、集束母彈23/30小彈24/30（先前對調）、龍焰發射state35幀540-552、state12站穩/13頭栽/14踉蹌、64/65忍者繩、57/66死狀態不接、SFX 11擊飛/37神風/49+18瞬移/29炸藥引信/53鑽頭鋼樑/63忍者繩非選武器、語音優先序全表、重播快照+雙殺觸發、attract僅Esc退出+5秒再入、AI移動/目標隊bug/試算best bug、聯賽統計公式、傷害中心公式、判和bug。
素材實測更正：SFX播放v5為52/67（非56），v6接上後59/67；sprite參照約560格；ICONS非hover約35/52；提取載入約234/1252。
仍待證據：比賽時間10分vs2分（維持10分）、SFX61/66、空襲音、AI權重逐行、CREDITS解碼。

## v7 查證輪（2026-12-22）
三路反編譯研究 research_v7_weapons.md（76候選）／research_v7_flow.md（58）／research_v7_audio_sprite.md（68），實作125項，逐條見遊戲內更新紀錄_v7.md。
定案：CREDITS解碼plain=stored-(line+1) 11行、DEL名字+血量同隱/mode1固定隊/12tick防抖、準星30px dir30(0x25e6f)、龍焰水平150px/s壽命20、追蹤轉向公式、SFX66空襲確認聲(0x1a09f)、SFX61 demo不可達死路徑、圖章遮罩逐像素(0x29a94)、動畫step=4、AI危險分打包4bytes(0x2e3e8)+64 tie-breaker、M漸進縮放、P暫停、比賽時間EXE預設15分/README10分（維持10分，demo2分無證據）。
素材實測：SFX播放59→60/67；sprite參照約560→575格；ICONS約35/52；提取載入約234→236/1252；資源61/64維持（3項demo未載入）。
仍待證據：見更新紀錄_v7.md末段。

## v8 查證輪（2026-12-22）
三路反編譯研究：武器物理 64 候選、流程 AI HUD 64 候選、音效 sprite 提取器 70 候選；實作 154 項真修正，逐條見遊戲內 `更新紀錄_v8.md`。
新定案：SFX 距離值為聲像非衰減（0x16e55/0x3339a）、ARM note delay 單欄生效（0x34163）、獎項四公式（0x21718）、聯賽 A/D 語意（0x232b5）、RANKINGS PTS（0x204a0）、F7/F8 對應（0x191a5）、武器面板 24 槽（0x5c26a）、撞牆 -0.6vx（0x1ad8f）、子彈/鑽頭擊退 768 單位、推 512 單位、神風同向 1536、爆炸音量 (3r+32)/255（0x25bbb）、震屏正弦模型（0x16a9b）、空中幀（0x1b9aa）、動畫表全表（0x5b38e）、預置地雷武裝延遲=0。
素材實測更正：SFX 證實可播 57/67（v7 宣稱 60/67 組成有疑）；sprite 參照 620/960、非空格 612/868；ICONS 48/52；資源 61/64 維持（FCOLTAB/L1S/L1S.TAB demo 未載入）。
舊節 superseded：SFX 段名/統計、素材使用率數字以本節與更新紀錄_v8.md 為準。
仍待證據：先手判定、SCORB 繪製、替代武器取得方式、SFX 段 1/17/32/33、背景視差；比賽時間維持 10 分鐘待使用者決定。

## v9 查證輪（2026-12-22）
三路研究 93+56+57 候選，實作約 165 項真修正，逐條見遊戲內更新紀錄_v9.md。
定案：上下鍵根因 selectTimer 浮點殘值（原版整數冷卻 0x19a00、無選武器延遲）、先手隨機 0x12c93、cheat stub 封死 0x1e1d7、死亡語音段1 0x1da36、sprite src 空白三處、anchor 公式、trigger tick 全表。
素材：資源 61/64、SFX 57/67、提取引用開局 223/1254 可達 232。比賽時間維持 10 分鐘。

## v10（2026-12-22）
流程卡住根因：爆炸 age 被註解吞；DOS 選單流程對齊（0x1ea80/0x1eed4/0x5e860）；約134項。比賽時間10分鐘。

## v11（2026-12-22）
素材接線109項；SFX58/67段17推翻；資源61/64確認；提取1255檔分類。比賽10分鐘。

## v12（2026-12-22）
素材深挖114項；sprite747/868；driven263/1255。比賽10分鐘。

## v14（2026-12-22）
素材深挖110項；sprite782/868；slim driven280/285。比賽10分鐘。

## v15（2026-12-22）
素材深挖110項；sprite810/868；slim driven100%。比賽10分鐘。

## v16（2026-12-22）
全面查證144項；武器/影像選項定案。比賽10分鐘。

## v17（2026-12-23）
素材深挖116項；sprite810/868已無可接未接。比賽10分鐘。

## v18（2026-12-23）
素材深挖108項。比賽10分鐘。

## v19（2026-12-23）
素材盤點110項；slim284/284引用。比賽10分鐘。

## v20（2026-12-23）
剩餘追查110項；香蕉綿羊彈藥閘門更正。比賽10分鐘。

## v22（2026-12-23）
忍者繩蹦極火星開放。比賽10分鐘。

## v23（2026-12-23）
最後追查；SFX61/67。比賽10分鐘。
