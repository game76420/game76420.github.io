勇者泡泡龍2 專案版 Step26：第二輪稽核修正 + Game Boy 直版版面
========================================================

【手機版操作】
- 左邊圓形虛擬搖桿（移動）：左右移動、上推跳、下推下蹲/穿台。
- 右邊斜排大按鈕：左下「發射」、右上「跳」，可多指同時操作。
- 直版：舞台上移，控制落在下方黑邊；橫版：控制半透明覆蓋左右邊緣。
- 選單也能用搖桿操作：搖桿選項目、發射=確認、跳=返回；
  SELECT 2P 時左右搖桿分別控制 P1/P2 選角。
- 競賽小遊戲 RUN/FIGHT/BALL 同樣可用搖桿+發射/跳。
- 頂部 🎮 按鈕可手動開關虛擬搖桿（會記住選擇）；網址加 ?touch=1 強制顯示。
- 暫停/跳關選單開啟時觸控層自動隱藏，避免擋住選單。

【Step25 全邏輯稽核】
以原版 BoBo.org 反組譯 + 資料檔逐項核對五個領域：
核心玩法 127 項、一般敵人/投射物/spawner、七隻 BOSS 79 項、
流程/選單/小遊戲/音訊/HUD 72 項、資料與資產全量程式化比對
（62 關 74,400 格、742 隻敵人三難度配置、1,522 精靈幀、碰撞框全表）。
確認與原版不同的地方已直接修正，主要包括：
- 武器泡 burst 方向反轉（朝右戳破產生向左武器）、貼牆門檻/符號、
  weapon2 位置 attr 調整、ATWEAPON spawn/命中框/各 type 探針與刪除門檻、
  type2 延伸平台門檻與父子 age、武器可殺困敵/重殺 dying。
- 死神相位：入場 147 幀、靜止至 timer>400 才選目標、首窗 290、
  同距選 P2、殺玩家後消失、不被凍結道具凍住。
- 凍結範圍：僅凍一般敵人（非困/非死亡），泡泡/武器/投射物/BOSS/死神照常。
- Hurry 一次性換速（凍結逢換速幀永久錯過、後生成不加速）。
- 玩家：6-12 出生例外、wrap 目的地、落下 clamp 探針與索引歸零再探針、
  y 超界 GetAttr、死亡 clamp、入場破泡幀、長待機計數、借命全模式。
- 泡泡：右貼牆生成、撞牆 pop 2 幀、戳/站泡精靈全框、困敵側邊刪除門檻、
  MAGIC 探針與死亡方向、CLOUD 全殺含 dying。
- 道具：字母窄框且在敵碰撞後判定、字母序號跨局保留、EXTEND 轉場幀、
  泡速依角色全域共享。
- 敵人：射手首發計時與 prologue 累加、MAGICER 門檻範圍、MASKMAN 觸發條件、
  DRAGON 偵測範圍、FIREMON 雙輪發射、SNAKE/ROACH/OX/SHARK/BLONE 時序、
  穿底計數 14 型、落地幀不移動型、投射物 spawn 座標/短軌跡表/逐型刪除邊界、
  FIGHTER 投射物移動段、偵測交替起始、邊緣出界判定。
- BOSS：B3 節段 traj、B1 WalkL 中心探針、困泡戳破連鎖/額外食物、
  碰撞框跨 type 讀框、B4 初始目標/attack 31 幀/影子 seq、B6 stun 幀數、
  MAGIC 死亡方向、B2 attack 調色盤紅/黃逐幀交替。
- 流程：PASS/END 跳過鍵 Space/Enter/Esc、數字鍵盤方向鍵、
  PASSWORD 輪播 48 幀與卡片首幀、MAP 等待 151 幀、BEGIN 靜態項目延後 1 幀、
  M/O 長按連發。
- 資產：ROACH 投射物改回 BALL.SPP（補 shot_ball 圖）、
  PASS/END 內嵌音效 15 種自原版 Director 檔萃取補齊（逐位元組驗證）、
  b113 原版為空檔故移除（武器 4 無聲與原版一致）。

【已知未修/刻意偏差】
- BEGIN 待機 46 分 40 秒 demo 電影、開機 MARK/STORY 外部程式：素材/語意未解析，未實作。
- PASSWORD 成功後重按 Enter 的原版 bug、ATCLOUD 殘段不刪除 bug：刻意不複刻（殘段 900 幀清理）。
- FIGHT 方向鍵 held state 為等價補償；按住輸入跨入場/重生的 autorepeat 時機差未複刻。
- 部分推定處（spawner 213 筆逐筆、PASS 逐幀、GetAttr 越界精確值等）無法證實，維持原模型。

【非原版便利功能】
首頁動畫任意鍵/點按跳過、跳關測試選單、暫停選單與秘技按鈕、
小遊戲測試入口、觸控虛擬搖桿、EXIT 結束畫面等，皆為便利功能不影響原版邏輯。

【Step26】
- 手機直版 Game Boy 版面：畫面貼最上面全寬，下方灰色機身控制區，
  左深色圓形搖桿、右紅色斜排發射/跳、中央 SELECT/START 式小按鈕列、右下喇叭孔。
- 第二輪稽核專攻第一輪無法證實項，幾乎全數定案並修正，含 Step25 回歸
  （敵人雙倍速）與兩處誤修改回（SNAKE pause/angry、死神殺人不刪除）。
- 核心：入場破泡幀序、trapAlt 奇偶來源與掙脫重置、武器泡頂部 wrap、
  戳泡 rect 快照、wrap margin 逐來源、泡速跨局殘留、autorepeat mask 模型。
- 敵人：探針寬逐型、投射物探針時機、anim rate 逐型、PINCER 發序短表、
  HEDGE/MAGICER/WARRIOR spawn、刪除邊界含等號與逐型 rect。
- BOSS：GetAttr 越界稀疏格精確表、移除落下 wrap、B1 垂直跳表延長、
  ATCLOUD 不重置死亡、B2 調色盤相位殘留。
- 流程：BEGIN 待機 demo 完整實作（ACTION1-3 逐幀輸入、46:40 觸發）、
  MARK/STORY 定案 no-op（原版包缺檔）、PASS tempo 定時等待、雙聲道回聲。
- 資產：spawner 213 筆核對、PASS film loop 修正+補 16 圖、DIABLO 護盾圖、
  37 張背景無損重匯出、PASSWORD help3 補圖、SHOOTERS 落地退出。
- 仍推定：護盾幀序、PASSWORD error2/ok2 時機、PASS loop 相位與 ink/transition、
  boss2 全域 palette 閃爍（視覺級）、少數原版 bug 刻意不複刻（同 Step25）。
