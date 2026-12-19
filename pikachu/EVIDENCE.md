# 皮卡丘打排球 原版 exe 反編譯證據

來源檔案：`upload.exe`（153 KB，PE32，1998-03-19 連結時間）
SHA-256：`d0bca342c3f487aea81c7ac8feda1a78fe9b94fb73bda25117beaf1ea1ff171b`

## 脫殼過程（證據，非推定）

- exe 有 `.adata` / `.udata` section，entry point 在 `0x48a000`，是 ASPack 加殼。
- 用 Unicorn 模擬執行殼的 stub（假造 VirtualAlloc/VirtualFree/GetProcAddress），
  stub 依序解壓 5 個 section（大小 0xe200 / 0xc00 / 0x1000 / 0xe00 / 0x72940），
  修復 119 個 import 後跳到原始 entry point `0x40a350`（MSVC CRT startup）。
- 解壓後的 image dump 與反組譯清單在工作目錄 `unpacked_image.bin` / `text.asm`，
  以下所有位址都是解壓後 image 的虛擬位址（ImageBase 0x400000）。

## 主迴圈節奏：40 ms 一 tick（25 FPS）— 手感差異最大來源

- App 建構子 `0x401000`：`[this+0x50] = 0x28`（40），`[this+0x54] = timeGetTime()`。
- 主迴圈 `0x401460`：`if (timeGetTime() - last < [this+0x50]) return 0;`
  通過後 `last = timeGetTime()`（不是累加，所以最快 25 tick/秒，慢了就慢，不補幀），
  讀兩組輸入、呼叫遊戲 update、繪圖。
- SetTimer 1000 ms（`0x40132a` push 0x3e8）只用來算標題列的 `fps = %d`。
- html 版：FPS=60 × gameSpeedMultiplier 0.8 = 48 tick/秒，**比原版快 1.92 倍**。
  每 tick 的位移常數就算一樣，整體速度、跳躍滯空、球的拋物線全都快近一倍。
- 第五輪補查 html 驅動方式：原版是 busy loop 盯著 timeGetTime，40ms 到就 tick；
  html 用 requestAnimationFrame 時回呼被螢幕更新率量化，照抄 `last = now` 的話
  60Hz 螢幕間隔第一次 >= 40ms 是 50ms，實際只有 20 tick/秒（慢 20%），
  120Hz 是 41.7ms 一 tick（24 tick/秒）。已改相位保留
  （`last += interval * floor(elapsed / interval)`，只更新一次）：
  任何更新率平均恰好 25 tick/秒，60Hz 上 tick 間隔 33/50ms 交替屬 rAF 量化取捨；
  長間隔/卡頓只更新一次、不追趕，維持原版掉幀語意。Node 測試以合成 rAF 時間戳驗證。

## 座標系（全部是中心座標，整數）

- 畫面 432×304（`0x401240` 視窗大小 0x1b0×0x130；`0x404c30` push 0x130/0x1b0）。
- 玩家：x 夾在左 [32,184] / 右 [248,400]，地面 y=244（0xf4），sprite 64×64 畫在 (x-32,y-32)。
  夾限公式在 `0x402045` 起：`half = isPlayer2*216`，`x-32 < half → x = half+32`，
  `half+216 < x+32 → x = half+184`。
- 球：半徑 20，觸地 y=252（0xfc），發球位置左 (56,0) / 右 (376,0)，初速 (0,1)。
  重置位置 `0x403a90`：玩家 (36,244)/(396,244)，球 x=0x38=56 或 0x178=376，y=0，vx=0，vy=1。
- 球網：中心 x=216，碰撞半寬 24（|x-216|<=0x18），頂端 y=176（0xb0），
  圓帽/側面分界 y=192（0xc0）。見球移動 `0x402dc0`。

## 每 tick 執行順序（`0x403dd0` 物理步）

1. 球先移動（`0x402dc0`），回傳「是否觸地」。
2. 兩位玩家依序更新（`0x401fc0`）；電腦玩家在更新內先由 AI `0x402360` 產生輸入。
   AI 拿到的是球移動後的狀態（含預測落點，`0x402d90` 會先跑 `0x4031b0` 算落點）。
3. 兩位玩家依序做球碰撞檢查（`0x403070`）與擊球（`0x4030a0`）。
4. 回到 `0x403b00`：若觸地且在對打狀態，計分（球 x<=216 右方得分，`0x403c9a` cmp 0xd8）。

html 版順序相反（先移動玩家、再移動球、最後判定），且判定每 tick 重複觸發。

## 玩家（`0x401fc0`，欄位：x=+0xa8, y=+0xac, vy=+0xb0, state=+0xc0）

state：0 一般、1 跳躍、2 跳躍殺球、3 飛撲、4 躺地、5 贏、6 輸。

- 水平：state<3 時 dx = xDirection*6；state=3（飛撲）dx = divingDirection*8；state>=5 不動。
- 跳躍：state<3 且 yDirection==-1 且 y==244 → vy=-16，state=1，frame=0。
- 垂直：y += vy；y<244 時 vy+=1；y>244 時 y=244、vy=0、frame=0，
  state=3 改為 4 並設 lyingDown=3，否則 state=0。y 剛好等於 244 時什麼都不做。
- 擊球鍵（powerHit，在垂直移動之後判定，按住也算，不需要剛按下）：
  - state=1 → state=2，frame=0，延遲計數器 [0xcc]=5。
  - state=0 且 xDirection!=0 → 飛撲：state=3，divingDirection=xDirection，vy=-5。
    注意飛撲當 tick 水平已用一般速度 6 移動、垂直還沒套 vy，下一 tick 才開始 8/tick。
- state=2 持續時間：先把延遲計數器 5 逐 tick 減到 0（按鍵當 tick 就減 1），
  之後 frame 每 tick +1，frame>4 時回 state=1。所以殺球判定窗含按鍵當 tick 共 9 tick。
- 躺地（state=4）：每 tick lyingDown 先 -1 存回，舊值 <0 才回 state=0 並且該 tick 直接 return。
  落地後共 5 tick 完全不能動，第 6 tick 才恢復移動。
- 動畫：state=0 時計數器每 3 tick 讓 frame 在 0..4 之間來回（ping-pong）；
  state=1 時 frame=(frame+1)%3 每 tick；state=2 見上；贏/輸 frame 每 4 tick +1 到 4 為止（`0x4025e0`）。
  一般碰球沒有專屬擊球動畫，state 不變。

## 球（移動 `0x402dc0`，欄位 x=+0x30, y=+0x34, vx=+0x38, vy=+0x3c, 落點=+0x40）

依序判定（全部用移動前的位置預測）：
1. 左右牆：x+vx-20 < 0 或 > 412（0x19c）→ vx=-vx。
   注意右邊不對稱：球中心可以到 432（半顆球出界），左邊最少 20。
2. 天花板：y+vy < 0 → vy=1（不是反彈）。
3. 球網：|x-216|<=24 且 y>176 時，y<=192 且 vy>0 → vy=-vy（頂端）；
   y>192 → vx = x<216 ? -|vx| : |vx|（側面推開）。
4. 地面：y+vy > 252 → y=252、vy=-vy、記錄觸地 x、回傳觸地；**這一 tick x 不移動**。
   否則 y+=vy、vy+=1、x+=vx。
- 球旋轉動畫：累加器 += vx/2（有號右移），超出 [0,50] 就 ∓50，frame = 累加器/10。

## 碰撞與擊球（`0x403070` / `0x4030a0`）

- 碰撞：|球.x-玩家.x|<=32 且 |球.y-玩家.y|<=32（中心距方形判定，跟 sprite 大小無關）。
- 每位玩家有 isCollisionWithBallHappened 旗標（+0xbc）：碰到且旗標為 0 才擊球並設 1，
  分開（判定不成立）才清 0。同一段接觸只擊一次，不會每 tick 重複頂球。
- 一般擊球：vx = ±|球.x-玩家.x|/3（整數除法，向零截斷，符號看球在玩家哪一側）；
  球與玩家同 x 時 vx 不變；算出 vx=0 時 vx = rand()%3-1。
  vy = -max(|vy|, 15)。
- 殺球（state=2 時碰到）：vx = (球.x<216 ? +1 : -1) * (|xDirection|+1) * 10；
  vy = |vy|（已套上一步的 max 15）* yDirection * 2。
  方向鍵讀的是**碰撞當 tick** 按住的方向，不是按下擊球鍵當 tick。
  飛撲碰球用一般擊球公式，沒有加成。

## 電腦 AI（`0x402360`，輸入產生器；boldness=+0xd8 每球 rand()%5，whereToStandBy=+0xdc）

- 目標 x：預設是球的預測落點（`0x4031b0` 用跟球完全相同的公式模擬到觸地）。
  若 |玩家.x-球.x|>100 且 |球.vx|<boldness+5 且落點不在自己半場 → 待命：
  whereToStandBy=0 站自己半場中央（108/324）；=1 目標仍是落點（會被夾限擋在網前）。
- 移動：|玩家.x-目標|>boldness+8 才往目標移動（速度同玩家 6，沒有加速）。
  已到位時每 tick 有 1/20 機率重骰 whereToStandBy（rand()%20==0 時 rand()%2）。
- state=0 起跳條件（全部成立）：|球.vx|<boldness+3、|玩家.x-球.x|<32、
  -36<球.y<boldness*6+84、球.vy>0。
- state=0 飛撲條件：落點在自己半場內、|玩家.x-球.x|>boldness*5+64、
  球在自己半場內、球.y>174 → powerHit=1，xDirection=朝球的方向。
- state=1/2：|玩家.x-球.x|>8 時往球移動；|dx|<48 且 |dy|<48 時呼叫 `0x402630` 挑殺球方向：
  依序試 xDirection=1、0（外圈），yDirection 依 rand()%2 試 1/0/-1 或 -1/0/1（含水平殺球），
  每組用 `0x402870` 模擬落點（注意模擬的 vy 沒套 max(|vy|,15)，跟實際擊球略有不同）；
  第一個「落點在自己半場外且離對手 x 超過 64」的組合就採用並按 powerHit；
  若 |玩家.x-對手.x|<80 且 yDirection!=-1，強制 yDirection=-1。
  沒有組合合格就不按 powerHit（球碰到只會是一般擊球）。
- AI 沒有預測路徑規劃、沒有追球加速、沒有殺球機率骰，全部是上面的門檻判斷。

## 得分後流程（`0x403b00` 狀態機，state 在 gameplay 物件 +0x48）

- 0 開場：frame 計到 70 後進 2（對打），球直接掉落。
- 2 對打：物理步；觸地計分後進 3（未達勝利分數）或 4（達 15 分，frame=5）。
- 3 得分後：frame 0..5 每 tick 先 busy-wait 200 ms 再跑物理（慢動作 6 tick，約 1.2 秒），
  frame 6..10 每 tick 直接 return（凍結 5 tick），frame>10 時重置站位/發球、進 1。
- 1 發球準備：只畫面不跑物理，frame 計到 30 後進 2，球才開始掉。
- 4 結束：frame 計到 70 後可按擊球鍵離開；frame 到 210 自動離開（`0x404070`）。
- 雙方都是電腦的展示模式計時 900 tick（0x384），按擊球鍵可中斷。

## html 版主要差異（修正前）

1. 48 tick/秒 vs 原版 25 tick/秒（快 1.92 倍）。
2. 碰撞用矩形重疊：地面判定寬 34（且朝網側偏移中心 10.5px）、跳躍 55、殺球再 +15 前方/+15 上方，
   球 40×40 → 有效判定 |dx| 最大約 62、|dy| 最大約 63，原版是 32/32。
3. 判定每 tick 重複觸發（無接觸旗標），球貼著角色會被連續頂。
4. 執行順序相反；殺球在移動前用上一 tick 位置判定；擊球鍵只認剛按下（原版人類輸入也是 edge-trigger，見第二輪更正）。
5. 發球位置球在角色正上方（中心 86/346）、vy=0、凍結 60 tick；
   原版球 (56/376,0) vy=1、玩家 (36/396,244)，得分後是慢動作+準備凍結流程。
6. 球牆/天花板/地面/球網門檻用球的左上角座標，整體偏移 20px（球網圓帽實際在中心 y 196..212）。
7. AI 用完美預測+1.8 倍追球速度+4×4 策略格+跳躍全程模擬，比原版強很多且行為不同。
8. 飛撲當 tick 就以 8 移動且套 vy、躺地少 1 tick、移動邊界不夾限（會 overshoot）。

## 第二輪逐函式對照更正與補充（2026-12-19）

### 更正：人類擊球鍵是 edge-trigger，不是按住有效
- 輸入裝置 poll `0x4078a0` 回傳 `(new & ~prev) | (new & levelMask)`；
  初始化 `0x401a33`/`0x401950` 對兩組輸入呼叫 `0x407930(0x30)`，levelMask=~0x30，
  bit4（power）與 bit5（extra）不在 levelMask 內 → power 只在剛按下那 tick 有效，
  按住不放之後都是 0，必須放開重按。方向鍵 bit0-3 是 level-trigger。
- 第一輪只看玩家 update `0x401fc0` 誤判為按住有效，已更正。
- AI 在玩家 update 內直接產生 input，不經輸入裝置，條件成立每 tick 都給 power，不受 edge 過濾。

### 按鍵（`0x401950`，每人兩套同時生效）
- P1 左：R上 F下 D左 G右 Z power X extra；第二套 R上 V下 D左 F右 Z X。
  F 同時是下與右，按 F 等於下+右。左右同按左優先、上下同按上優先。
- P2 右：方向鍵、N power、M extra；第二套 NumPad 8/2/4/6、Enter power、M。
- Space 原版無作用（html 保留為額外鍵，刻意偏離）。

### 選單/模式/demo/暫停
- 標題 `0x405930`：單人/雙人兩選項，上下 toggle；單人由按 power 的鍵組決定人類邊
  （P1→左人類、P2→右人類）；第一球左發球。
- 選單閒置約 301 tick 自動進 demo（雙方電腦，`0x403a00` timer=900），
  demo 中任一 power（edge）或 timer 歸零回標題。
- Esc `0x401440` 任何場景切換暫停 `0x4016d0`，主迴圈停止更新；暫停中不 poll 輸入。
- 速度選單三檔 interval 50/40/33ms（慢/普通/快）；規則 5/10/15 分，比賽中鎖定 winScore。

### 玩家/球細節
- 右側移動夾限基準 `(432-3)>>1=214`，中心範圍 [246,398]（左 [32,184]）。
- normal 動畫計數器 +0xcc 舊值>2 才推進 → 每 4 tick 一格；贏/輸每 5 tick 一格；
  +0xcc 同時是 state2 延遲與贏/輸計數器（共用）。
- 球旋轉累加 `trunc(vx/2)`（負奇數與 >>1 不同）；球重置不清旋轉。
- 圓圈：球 +0x4c counter，觸地（中心 y=272）與殺球命中（球中心）設 20，
  繪製時 -2、畫 2*counter 尺寸圓圖。拖尾旗標 +0x68：殺球開、一般擊球/重置關，
  畫前一 tick 與目前位置拖尾圖。
- 影子 32x8 固定 y=269；玩家置中、球影子 x=中心-20。網柱屬背景 x=213 寬 8，
  繪圖順序背景（含網柱）→左影子/左玩家→右影子/右玩家→球影子→球→分數。
- 分數 `0x404950`：左 x=14、右 x=354、y=10，十位非 0 才畫、個位固定 +32。

### AI 細節
- 殺球候選 yDirection 含 0（1/0/-1 或 -1/0/1）。
- AI 模擬 `0x402870` 球網邏輯與實際/落點模擬不同：網側面區 y>192 且 vy>0 翻 vy、
  不推 vx（穿網）；圓帽區等於不變。照抄原版模擬。
- 待命/飛撲半場判定是開區間（左 0<exp<216 等）。

### 音效
- 跳躍與飛撲共用玩家音效 +0x90（每次觸發都播，含按住上再跳）；進 state2 播 +0x94；
  贏家轉 state5 播 +0x98；殺球碰球播球 +0x24；觸地播 +0x28（早於計分）；
  一般擊球無聲。對打音效依 x SetPan((x-216)*100)，超出 +-10000 處理不明（推定 clamp）。
- html 各 wav 與原版資源 140-146 的對應未查證，音色對應屬推定。

### 得分/結束 tick
- 得分後：慢動作物理 6 次 → 凍結 5 次 → 重置呼叫同時算 ready 第 1 次 → ready 共 30 次。
- 結束 state4：物理繼續、玩家轉贏/輸不能移動；frame>70（約第 66 次呼叫）後
  power 回標題，frame>210（共 206 次）自動回標題。

## 第三輪：原版資源抽出對照（2026-12-19）

從脫殼映像的 .rsrc 抽出全部資源。音效 md5 逐一比對：
140=win.wav（勝利）、141=Data_2.wav（進殺球狀態）、142=jump.wav（跳躍/飛撲）、
143=hit.wav（選單切換）、144=pikachu.wav（選單確認）、145=html 缺失（殺球碰球，已補 powerhit.wav）、
146=score.wav（觸地）。第二輪把 141/143 用反，第三輪更正。

圖庫：103 玩家 320x464（state 列 y=0/64/128/192/256/320，dive/lying 同列 frame0，
目的地 center-32 的 64x64）、104 球 200x80（旋轉列、圓圈 (0,40)、拖尾 A (40,40) t-1、
拖尾 B (80,40) t-2；frame5 讀拖尾 A 是原版 bug 照抄）、106 背景（天空 tile (16,0)、
山景 (0,48)、地面/前緣列、網柱段 (32,0/8)、雲 (0,16,48,24)、波浪 (104,0,16,32)）、
114 影子、113 対戦、115 副標、119 logo、120 標題皮卡丘 tile、121 サワヤカン、
122 試合開始、123 數字、124 Ready?、125 選項兩列、126 版權、131 Game Set!。
綠色 (0,255,0) 為透明色鍵，已轉 alpha 存 img/orig_*.png，舊裁切圖移除。

取消 html y+6 偏移：groundHeight 26->32，GROUND_Y=272，玩家中心 244、球觸地 252、
網頂 176、天花板 0，全部回到原版絕對座標；AI 起跳上門檻改回 boldness*6+84。

標題 0x405930：intro サワヤカン (172,97) 淡入、frame100 淡出、165 tick/power 進選單；
menu 背景 tile 斜捲 2px/tick、対戦中心 (100,70) 放大後 9 tick 脈動、logo 滑入/壓縮/拉伸
41 tick、副標 (170,40)、選項 y=184/214 選中放大到 144x40、版權 (36,264)；
選項 level 方向定選項、按住重置閒置、改變才播切換聲；phase<4 power 只跳動畫；
確認後淡出約 15 tick 才開局，確認時按住左右方向進 demo；閒置舊值>300 進 demo。

背景 0x404530/0x404770：靜態預渲染天空/山景/地面/前緣/網柱；10 朵雲向右移+
呼吸縮放表、27 格波浪 offset 上升 2/下降 1+隨機抖動，綁 tick 推進，凍結段不推進。

開場 state0：試合開始圖 71 tick 縮放公式 edi=trunc(96f/50)，x=216-edi,y=50+2eh；
準備 Ready? frame%10>=5 閃爍於 (176,38)；結束 Game Set! frame<50 縮小公式、之後 (168,50)。
得分 fade：慢動作第 6 次亮度 255 步進 -25、重置進準備亮度 0 步進 +16，
以黑 overlay alpha 近似 palette fade（推定近似）。
圓圈遞減與拖尾歷史只在原版會畫球的 tick 推進（慢動作非物理 tick/凍結段不推進）。

## 第四輪：App/聲音/dispatch 細節（2026-12-19）

App：重玩任何場景回標題 intro（停 BGM、解暫停、啟用規則）；速度三檔 50/40/33ms
比賽中可改；規則 5/10/15 比賽期間灰掉；暫停標題加 ( PAUSED! )、BGM 不停；
fps 顯示旗標從未開啟（死碼，不要加）；失焦不處理（html blur 清 keys 修卡鍵，
屬友善偏離）。html 快速重開按鈕保留為刻意偏離，選單中按改回標題。

聲音：每物件單一 buffer，重觸發從頭播不重疊；SetPan 無 clamp，|x-216|>100
超界失敗保留上次 pan（API 規格推定）；進殺球先 Stop 跳躍聲；音量未調整。
BGM MIDS：150 BPM、83.25 秒、無限循環整首重播；html bgm.mp3 83.289 秒為同一首。
進比賽 BGM 立即播與確認聲重疊（html 原本等確認聲播完吃掉開頭，已修）；
回標題停並歸零。BGM 音量 0.5 為 html 取捨。

Dispatch：demo timer 所有 state 都遞減且可 power 中斷（含結束畫面，html 已補）；
結束畫面任一邊 power 可離開（第 66 次呼叫起）；每 tick 先 poll 輸入消耗 edge，
非物理段按住的 power 不留到 rally（html 改每 tick 輸入快照）；
左 AI 讀上一 tick expectedLandingX（getPos 先複製後重算），右 AI 讀新值；
發球第一 tick 左 AI 讀垃圾值往網邊挪一格——垃圾值不抄，標明偏離；
whereToStandBy 跨比賽保留（html 已補）。

## 第六輪：搖桿/VK/亂數/標題計數/present（2026-12-19）

搖桿是 winmm joyGetPosEx：P1 搖桿0、P2 搖桿1，啟動時偵測、死區約 ±15.3% 半行程，
按鈕1=power、按鈕2=extra（無人讀取），鍵盤永遠同時 OR。html 補 Gamepad API 同規格。
VK：主鍵盤與數字鍵盤 Enter 同為 VK_RETURN，html 原本 NumpadEnter 無反應，已正規化。
亂數從未 srand，種子固定 1，MSVC LCG；html 遊戲邏輯改 origRandMod 同序列。
標題先畫舊 phase 才轉換：intro 166 tick、phase0 畫 1..30、logo 14+11+16 格
（含寬 280 overshoot），html 改 titleDraw 快照對齊；toMenu 重置 menuIndex/selAnim/versus；
方向上優先、確認 P1 優先；idle 判定在 phase5 之後。
Present 是 GDI DIB + StretchBlt 無 vsync；palette slot0=實體/UI、slot1=背景，
選單背景延後約 30 tick 淡入，html 雙亮度近似；原版 fade 僅 8bpp 裝置可見，
html overlay 為還原當年效果。開局 fade-in step+15、回標題 step+10。
球旋轉/拖尾歷史跨場保留。音效修正：WebAudio pan 圖只在 ctx running 且 http(s)
時接，否則直接播 element（file:// 或未解鎖時接圖會靜音）。
標誌 logo 資源 119 背景是紅色色鍵（非綠色），抽圖時只去綠色會留下紅底，已補紅色透明。
比賽背景依用戶要求還原其原版 beach.png + stick.png 網柱（刻意偏離原版 tile 背景/雲/波浪）。

## 第七輪：全部物理邏輯核對
- 玩家中心改整數（SPRITE_W 56）：原 55 使中心帶 .5、碰撞窗每側窄 0.5px。
- gameEnded 後 state 0-4 照常移動/跳躍/飛撲，tick 結束仍 state 0 才轉贏/輸（原 html 空中凍結水平、落地晚 1 tick）。
- 右 AI 自己半場上界 648 補上（待命＋殺球接受兩處）。
- 更正前輪誤讀：AI 殺球模擬 0x402870 整個球網區 vy>0 都反轉 vy、不推 vx（非圓帽翻兩次不變）。
- rand 消耗順序：背景 tick 移到物理之前、開局先骰雲再骰 boldness、建構子不消耗序列（種子重置 1）。
- 模擬上限 900→100000；netTopCapHeight 接上物理、netWidth/Height 接上繪圖、autoRestartDelay 206。
- 線上：正規化輸入封包（NumPad/N/手把兩邊一致）、Guest 每 tick 消耗 power edge、快照同 seq 只套一次＋補欄位/ack、斷線回選單清輸入、按鍵逾時 500ms、拒絕第二 Guest、Guest BGM/清暫停、phase 轉換強制對齊。
- 背景維持用戶 beach.png + stick.png，雲/波浪保留。

## 第八輪：四項推定改證據定案
- pan 超界：SetPan 包裝 0x408470 無 clamp、6 呼叫點 (x-216)*100 忽略回傳；DirectSound 規格 lPan 合法 ±10000 centi-dB、超界 DSERR_INVALIDPARAM 不改變現值。html 保留上次 pan 正確；映射改 dB 衰減增益換算（原線性映射聽感曲線不同）。
- palette fade：公式 trunc(channel*brightness/255)（0x408dc0），黑 overlay 數學等價、差異僅 ±1 rounding；雙組 slot 分離段 html 背景先暗、UI 後畫、整體 overlay 只在 slot0 未滿時作用，結果等價。更正：fade 在真彩裝置也看得到（SetDIBColorTable）。
- 得分慢動作：busy-wait 200ms（0x403b45），poll 在等待前、每 200ms 一次。html 改慢動作非物理 tick 不 snapshot：等待中按下按住下次物理觸發、短按放開不觸發，與原版一致。殘差：原版輸入比物理舊 200ms 取樣相位，html 物理 tick 當下取樣。
- demo 中斷更正前說法：原版中斷 call 不跑物理不重畫，只多一次背景 tick，下一 tick 才進標題。html 改 pendingToMenu 兩段。

## 第九輪：已知不抄/近似六項改原版
- 發球垃圾落點：球 heap 配置建構子不初始化物理欄位；重置 struct 第5欄未寫入，expectedLandingX=stack 殘留大正數（開局指標值、得分後 return address 0x403dbd 量級）。html 重置寫入 0x403dbd，左 AI 第一 tick 行為與原版一致（往網邊 6px）。
- 慢動作取樣相位：輸入緩衝 5 tick，物理用 200ms 前取樣，與原版 poll 在 busy-wait 前一致。
- fade：逐像素 trunc(channel*brightness/255) ImageData 套用，無 rounding 差。
- 原作者說明 Dialog 117 原文做進設定面板（標題/1997 SACHI SOFT/皮卡丘排球 Ver 1.0/知道了）；速度三檔 50/40/33ms 與規則 5/10/15 分預設按鈕，預設勾選普通/15分。
- 觸控搖桿門檻統一原版搖桿死區 0.153（方向顯示與輸入同值）。
- 鍵盤字母鍵改 e.key 佈局字元對應原版 VK，方向/NumPad 維持 code，兩顆 Enter 同 VK_RETURN。
