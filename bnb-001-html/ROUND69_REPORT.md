# 《彈水阿給》BnB_001 第六十九輪報告（fixed69）

基準 fixed68。查證「搭飛碟無法吃到道具」是否原版規則。
空間同步與 GitHub 交主代理，本輪未直接提交；原版 exe/dll 未執行。

## 結論先行

**正常，這是原版規則，不是 bug，玩法不改。**【證實】

原版人物有專門欄位 `m_fAbNotEatItem`（+0xfc）。騎上飛碟
（Airship）與破損飛碟（AirshipBroken）時，上騎流程依 Ship
紀錄能力編號 1 把此欄位設為 1；道具拾取判定函數 `0x4429f0`
在 `0x442b30` 查 getter，非 0 於 `0x442b37` 直接 return，
連拾取請求都不發出。烏龜、卡丁車、貓頭鷹、章魚、軌道車的
Ship 紀錄都沒有能力 1，騎乘中照常吃道具；下碟清除後恢復
拾取。現行版 `js/engine.js` pickup() 開頭騎
airship/airshipBroken 直接 return（約 2203 行）與原版一致，
維持不改。玩家回報「騎飛碟吃不到道具」可回覆為原版設定。

- 清單 **82/82 PASS**：實質修正 **0**、證據查證 16、驗證 66
  （UFO 實測 17＋verify 40＋diff 4＋AI 4＋file 1）。誠實計數：
  本輪無玩法修正，只有查證與驗證，不灌水。
- 與 fixed68 逐檔 diff 僅 `README.md`、`index.html`（版號
  fixed68→fixed69）不同；`js/engine.js`、`js/ai.js` 與 fixed68
  逐字相同（cmp 一致）；fixed69 與 fixed69_space 逐檔一致。
- AI 預設 1VS3 隨機 8 場全到結算，開局 12 秒存活未被困
  23/24（1 名 Cemetery16 於 11.6s 被隊友 Computer1 困、非自陷
  且未死），整場自陷 0、自殺 0（ai.js 未改，隨機差異）。
- JS 錯誤 0、404 為 0、205/205 地圖、解壓 `file://` 雙擊桌機
  到結算＋豎版暫停位置 FILE PASS。
- 真機/FB 未測：待玩家在真機騎飛碟走過道具確認與本輪量化
  一致，不得宣稱玩家已確認。

## 證據摘要（round69_evidence/UFO69_EVIDENCE.md、UFO69_CURRENT.md）

- 欄位身分【證實】：除錯傾印 `0x48928f` lea +0xfc 配字串
  `0x54e778` "m_fAbNotEatItem = "；setter `0x4880c0`、
  getter `0x4880f0`；PassBox +0xe4 setter `0x488080`/
  getter `0x4880b0`。
- 能力分派 `0x42a3e0` jump table：1=NotEatItem、2=PassBox
  （穿箱）、3=+0x120 語意【未解】、4=Kart 狀態。
- 上騎 `0x42d515`–`0x42d57c` 讀 Ship v3..v6 以值 1 分派四次；
  下騎 `0x42c4f0` 以值 0 分派五次清除，恢復可吃。
- Ship values【證實】：Airship [2,10,0,**1,2**,0,0,0,2]、
  AirshipBroken [2,2,0,**1,2**,0,0,0,6] 皆 v3=1 不吃＋v4=2
  穿箱；Turtle0/Turtle1 無能力、Kart 只有 4、
  Owl/Octopus0/Octopus1/RailCar v3..v6 全 0，皆照常吃。
  判定看能力欄位 +0xfc，不是騎乘旗標本身，故只有飛碟吃不到。
- 拾取消費點（本輪新追，R48 未追）【證實】：`0x4429f0` 於
  `0x442b30` call getter、`0x442b37` jne `0x442b7c` return；
  getter/setter 全域各僅一個呼叫點；逐幀主迴圈 `0x446e03`
  對全部 8 名人物呼叫，玩家/AI 一體適用。
- AI【證實】：尋路讀 PassBox（`0x49eeed`/`0x4a04df`）、不讀
  NotEatItem，AI 騎飛碟同被拾取函數擋下。現行版 ai.js 多處
  主動避開騎飛碟道具目標屬單機取捨、原版無證據，結果
  （吃不到）與原版一致，本輪不改，是否調整交主代理裁決。

## 實測量化（round69_evidence/ufo69.js，17/17 PASS）

夾具揭露：固定地圖 Patrit00、凍結 AI（aiReadyAt=1e9）、清場
放指定道具、直接設定 ride/能力值、玩家無敵、清出一列走道
（比照 turn68 grid 夾具）；玩家移動為真實鍵盤、AI 為
moveEntity，拾取走遊戲 update 迴圈 pickup()，下碟走真實
trapEntity 受擊下騎路徑。

- 玩家騎飛碟站在威力道具格 900ms：道具剩 1、power 1→1；
  走過道具格後道具仍留地上、power 不變。
- 受擊下碟 ride=null 後站同一道具格：道具剩 0、power 1→2。
- 玩家騎破損飛碟：水球道具剩 1、maxBalloons 1→1。
- 玩家騎飛碟連針也不吃（全道具封鎖）：道具剩 1、needle 0→0。
- AI 騎飛碟走到威力道具格：道具剩 1、power 1→1；
  AI 騎破損飛碟：溜冰鞋剩 1、speedLv 1→1。
- 對照可吃：騎龜威力 power 1→2、騎卡丁車水球
  maxBalloons 1→2、騎貓頭鷹溜冰鞋 speedLv 1→2、
  無騎乘溜冰鞋 speedLv 1→2，道具皆剩 0。
- 已騎龜踩飛碟坐騎道具不換騎（原版 0x4878a0）：ride=turtle、
  道具剩 1。
- UFO 實測 JS 錯誤 0、404 為 0。

## 保留項驗證（verify69.js 40/40、ai69.js、file69.js）

- 橫版 844 十字鍵（死區 8px、四向、遲滯 1.25、對角不抖、
  夾限、第二指接管、多點水球）、水球與十字同高 diff=0.0px、
  排列不變 joy=132.6px。
- 豎版 390 十字鍵同項、主畫面滿寬 388/390、八人同一排、
  暫停中間最底 pauseY=788、真實觸控右拖 dx=85 換向 up 放開停。
- 預設 1VS3 不回退 enemy=3 座位開 4/8；桌機 playing；
  205 地圖載入 205/205；三情境 JS 錯誤 0、404 為 0。
- AI 1VS3 隨機 8 場（Cemetery01、Ice09、Cemetery16、
  Forest12、Patrit04、Village00、Mine04、Tomb13）全到結算，
  每場 35.7–37.1 秒（玩家無敵夾具＋20 秒後 setTimeLeft(15)
  加速揭露）；開局 12 秒 23/24、自陷 0、自殺 0。
- file:// 解壓新資料夾雙擊 index.html：桌機 Ocean10 到結算
  （state=over）、豎版 playing 暫停位置正確，FILE PASS。

## 未解

- 拾取函數前段動態物件分支（0x442aac–0x442b29）確切身分
  【未解】；騎飛碟仍觸發此分支，不影響道具拾取結論。
- 能力 3（+0x120）語意沿用 R48【未解】；拾取請求佇列
  （0x419e80）送出與伺服器裁決細節【未解】。
- 原版 AI 騎飛碟是否仍以道具為目標【推定可能】；現行版
  ai.js 主動避開為單機取捨，是否移除避開更貼原版待裁決。
- 真機/FB 未測（見結論）。

## 交付檔案

- `bnb_all_in_one_rerun_round69.zip`：10,572,092 B，
  SHA-256 `9baca55c1298ad986793a42801f76cbdd1e0695352bdfc6ed209876beb7e0d18`
  （解壓後雙擊 `index.html`，勿在壓縮檔內開啟）。
- `fixed69_space.zip`：同大小同 SHA（與 fixed69 逐檔一致，
  供空間同步）。
- `round69_extras.zip`：報告/清單/截圖/證據/腳本/log，SHA 見回報。
- 截圖分開存 `shots_round69/`：ufo_item_not_eaten、
  ufo_broken_item_not_eaten、ai_ufo_item_not_eaten、
  turtle_item_eaten、kart_item_eaten、after_landscape、
  after_portrait、after_portrait_dpad_drag、after_desktop、
  after_file_game/result/portrait。
- 清單 `ROUND69_LEDGER.csv` 82/82 PASS。
