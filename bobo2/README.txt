勇者泡泡龍2 專案版 Step27：第三輪稽核修正 + Game Boy 直版版面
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
- BEGIN 待機 46 分 40 秒 demo 電影已實作；開機 MARK/STORY 已還原（見 Step36）。
- PASSWORD 成功後重按 Enter 的原版 bug：刻意不複刻。ATCLOUD 殘段不刪除已依原版實作（見下）。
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

【Step27 第三輪稽核】
- 呈現/音效：繪製序細分（護盾/死神/fx兩層/建立序交錯）、HUD與浮字時序、
  刪除自創文字浮字、護盾計數/ghost/gdncey3級、B101警告每幀播、同名音效上限25。
- 敵人/BOSS：GRID_EXT更正（row30+為BSS動態區非字串表，移除稀疏格）、
  death夾限當幀寬、BAT seq、逐敵目標選擇、getAttr mode4、B1垂直跳表延長至401。
- 競賽/流程：輸入幀採樣mask、FIGHT出拳相位、競賽可暫停、BALL/FIGHT借命、
  CONTINUE/GAMEOVER缺圖補齊與狀態機、SELECT cursor雙段palette組合相位、
  PASSWORD error2/ok2定案未使用、英文模式不可達。
- PASS/END：tempo fps持續（總長逐部吻合）、film loop相位自出現幀、
  regpoint定位、transition wipe、matte alpha修正、214 cast無損重匯出；
  ink0x80定案縮放旗標非flipH（794/794證據），不翻轉。
- 資產：palette cycling四段（stage2/7 FG、FIGHT背景、SELECT cursor）、
  BG相位每關重置、BEGIN角色浮動period、音樂loop終點量測與rAF檢查。
- 殘留推定：draw-then-update相位、transition byte語意、選單mask佇列、
  WARRIOR方向未初始化值、cycling首幀±1tick。

Step28（第四輪稽核 audit4_A~E，架構與邊界）
- 主迴圈改原版門檻模型（elapsed>30ms跑一幀、不追幀；捲動>=40ms），RNG改MSVC CRT rand精確序列（seed1起、競賽reseed），捲動期全清單繪製。
- 選單輸入改全域mask幀採樣（點按幀前放開取消、連發30Hz上限、同幀多鍵依序、OPTION fallthrough、觸控直接寫mask）；P暫停autorepeat切換。SELECT Esc+confirm bug刻意不複刻。
- PASS/END transition byte解讀更正（byte2=flags/duration、byte3=chunk、byte5=type，推翻Step27 wipe讀法）：正確方向dissolve/wipe/center/edges/strips，transition延遲score（duration*250ms hold），七部總長含transition。
- 2P互動：玩家建立序/刪除跳格、同道具雙人各得、泡字母段序、無敵碰敵結束碰撞、字母歸屬lastPopper全域、膠囊幀尾切換、投射物/影子致死逐顆標刪、fx兩pass、分數dword wrap、WARRIOR方向定案（setter寫playerLeft+32）、cellExt trunc、FG cycling stage2每40tick/stage7首幀phase1。
- 轉場：捲動末幀補畫、捲動BG相位重置、MAP進關149tick、CONTINUE digit/逾時校準、死神退場音樂恢復50幀、音效finished slot每秒回收（25上限含未回收）。
- 失焦音樂Pause保留（WM_ACTIVATE 0x422d7b；第四輪A/B結論衝突採B）。
- 殘留推定：draw-then-update全域相位（需架構級拆除6處局部補償）、transition strips/dissolve精確演算法、D2其餘清單跳格/D4c/D4d/D8等未實作項（audit4_D附修法）。

Step29（第五輪稽核 audit5_A~E）
- draw-then-update：play/scroll/clearStage改先畫tick開始狀態再update（新生次tick畫、被刪當tick仍畫、seq首幀滿tick）；拆除seq11/EXTEND goneFrame補償，浮字/捲動off改公式，seq8/護盾lag/rectSnap經實測保留。選單/story/compete維持（已有相位補償）。殘差：逐清單交錯新生同tick出生位置未複刻。
- audit4_D未實作八項全實作：五清單跳格、chain移入碰撞、ATWEAPON站立吸附逐值、burstAbove全域延後讀、入場碰撞（hitbox零框定案）、尾段序（freeze 400幀）、SELECT palette狀態版、轉場雙BG疊加、BAT trans逐tick。
- PASS transition精確演算法：step量化、wipe每步2px、square餘數、boxy LFSR格序64步、patterns原版8x8表64步、strips方向全更正（39底錨右先/46頂錨左先/44右錨下先）。
- fuzz 52萬幀修2 bug：weapon2延伸負t繪製crash（正常遊玩可達）、BOSS7 side light雙死NaN永生投射物。
- PASSWORD同幀多鍵依序全執行、FIGHT/BALL分數位數取模、借命P2未進playerOrder回歸修復（Step28引入）。

Step30（hotfix）
- 修重大bug：keyup的maskClear呼叫被同行註解吞掉（Step28 patch4_B引入），按任何鍵放開後mask不清、變成連續按。已拆行修復並加回歸測試（audit 49項），全檔掃描無其他註解吞程式碼。

Step31（踩泡彈跳修正）
- 原版0x40af94深度判定用玩家rect底緣(+0x6c，移動前快照)減泡頂>12才踩破；HTML誤用移動後p.y，落速8+泡上升3閉合11/幀下多算8，幾乎必踩破。改pr.y2後按住跳落到泡上穩定彈跳。回歸測試audit 50項。

Step32（自訂按鍵）
- 2P原版P1 Ctrl吐泡+W跳會觸發瀏覽器Ctrl+W關分頁，預設改P1 A/D移動、W跳、F吐泡；P2方向鍵移動、↑跳、Enter吐泡。1P兩組皆可操作，Alt跳/Ctrl吐泡僅1P保留別名。
- 首頁右上⌨鈕開啟自訂按鍵：P1/P2左移/右移/跳躍/吐泡共8項，點按鈕後按任意鍵綁定（衝突自動交換、Esc取消），存localStorage，可恢復預設。選單/選角/競賽同步使用綁定鍵。

Step33（水火道具滿屏 + 中途卡死修復）
- ATCLOUD 依原版反組譯重做（ctor 0x428d10、update 0x428ec0、序列 0x4791c8）：
  原版不是一根柱子，而是一條段鏈——每段只畫一張 8px 切片（火 0-53/80寬、
  水 54-77/64寬、風 78-109/64寬、雷 110-153/56寬），第一次 update 依 frame
  相位生出下一段（+0x78 gate 生完即清），段本身上升/下降 8px，柱子逐段
  長滿全高。舊版只畫 20 片（160px）且幀號 %154 混四元素，所以只出現半截。
  初始段座標/frame/vx 依拾取碼 0x40b48a 起（火/水 x=100/300/500、風左右邊緣、
  雷頂部向下）；計數器 0x494304 僅初始段 +1，==60 全敵死亡、==130 自刪。
  殘段永不刪除（update內+0x2c僅0x428f41計數器==130一處，判定不分初始/子段：
  風130窗子段隔段刪除倖存半數、火/水/雷僅第1初始段自刪），柱子留到關卡結束；
  每段ctor播B92(0x428e2b)，音效池25 slot滿即丟棄(0x4557f0)，子段照播。
- 卡死根因（無頭模擬重現）：BAT 進 trans 態設 anim=-1，次幀 enemyFrame 負數
  取模得 undefined，enemyBox 每幀拋 TypeError，updatePlay 在玩家碰撞段中斷，
  世界凍結（2-3/2-4/2-5，約進關 10 秒後）；排在 BAT 前的敵人照樣傷玩家，
  死亡循環到 GAME OVER→CONTINUE 同關重載，即「恢復時整關重來」。
  修法：trans 幀索引防負、enemyBox 框缺失回退、主迴圈例外防護（保留關卡
  狀態續跑，不重載）。全 62 關無頭 fuzz 多種子零例外。

Step34（四路反編譯稽核修復）
玩家/泡泡：踩破泡+10與lastPopper被註解吞掉已修(0x40b023)；B2/B4困泡逾時+BOSS部位無敵碰觸中斷碰撞判定(0x40a603)；chainTimer初值改0(ctor 0x408754)。
敵人：BAT/PINCER/FIREMON方向改marginL奇偶(0x405b8f等，原spawn座標全偶數恆朝左)；生成期RNG消耗對齊(移除phase、pauseTh僅TREEMAN、目標僅FIREMON、12型方向落地才擲)；drop落地轉態幀不移動；投射物幀序模型(DRAGON段序固定幀/YACARE toggle閉合/FIGHTER still展開/MAGICER2方向固定幀)；DRAGON/MASKMAN/YACARE致死不刪；B101只播一次；demo spawner改逐項守衛；SNAKE/SHARK/MASKMAN/WARRIOR轉換幀序；TREEMAN/BLONE邊緣、死神exit幀、trapped計時半速、Hurry逐敵資格、FIREMON投射物vx映射。
BOSS/武器：武器2依0x41b692三分支重寫(平台延伸/撞牆對齊反向/垂直落下疊段、age150/170/190縮小、200刪除)，站立吸附改武器2(seq1)；B4影子象限seq映射[1,0,2,3]修永生影子；B1 WalkL探左緣；B2/B3困泡漂移extent guard；B3節段隱藏/還原pending一tick；BOSS死亡探針統一cell(31,y)/cell(608,y)/食物中心探針；ATWEAPON/MAGIC命中改draw快照rect(新生當幀零框)；B7目標含死亡玩家；武器2 burst讀全域掃描面向；B6掙脫部位漂移前座標、stun幀保持；BOSS食物/MAGIC雨RNG抽序對齊。
道具/流程範圍稽核無新差異，僅清死碼與註解筆誤。

Step35（第二輪四路稽核：資料表/繪製/音效輸入/逐型邏輯）
資料表逐值核對全同（62關地形74400格、742敵配置、碰撞框、精靈幀、軌跡表），僅DRAGON火焰尾段幀10/11原版零框無害已修（Step34猜框撤回）。
繪製：轉場清fx/護盾、捲動BG不疊加+stage4 period1、無敵閃爍隱藏6顯示4含入場死亡、MAP marker位置表、BALL角色圖示+籃框層序、道具閃爍相位、MAGICER閃爍相位、B6部位層序、B3白閃4tick、玩家建立序繪製。
邏輯：CONTINUE非BOSS回大關第1子關、困敵用draw快照框+新生泡不困、泡探針y越界守衛、BUTFLY wrap不誤pause、OX偵測移動後+charge先牆後邊緣、五型passFlag初值/落地、EXTEND集滿移尾段+skipCount不清、GHOST/TURTLE anim週期對調、九型落地不清anim、WIZARD凍結含dying、武器1平台幀2/3、武器泡撞牆burst延一幀。
音效/音樂/輸入/demo逐呼叫點核對無新差異。
未修（牽連大、待專項）：死亡結算相位移至updatePlay後固定P1→P2、借命respawn counter、HUD post-update相位。

Step36（MARK/STORY 開場電影還原）
使用者提供原版 PASS.rar：18 檔皆 raw DEFLATE 分塊壓縮（10240 bytes 明文/flush、
尾段 slack 填充至原檔大小），非加密；PASS1-6 恢復檔與明文逐字相同驗證。
MARK（69 幀、tempo13→15/18、約13.1秒、DOG-14 內嵌音效）與 STORY（344 幀、
tempo1 起、約155秒、10 film loop、24 transition、b167/b23/b77 等內嵌音效）
依 Director score 逐幀萃取（parser 先以 PASS1-6 逐幀零差異驗證），131 張 cast
圖（matte flood/background-transparent alpha、逐場景 palette）與 4 個新音效入庫。
開機/END 後/demo 輪替後走軌1 MARK（軌1無檔案靜默）→軌3 STORY（02.mp3）→BEGIN 軌2，
跳過比照 PASS（Space/Enter/Esc/點按；MARK 原版 mouseUp quit script 佐證點按跳過）。
MARK type28 random columns 已實作（Director標準行為，LFSR條帶序）；STORY ink4 反相3幀（frame223/231/236）已實作。

Step36（MARK/STORY還原+第三輪稽核）
開場電影：供應檔為raw DEFLATE分塊壓縮，恢復後Director projector萃取MARK 69幀約13秒、STORY 344幀約155秒，開機/END後/demo輪替走軌1 MARK→軌3 STORY→BEGIN。
結算：死亡結算移至updatePlay後固定P1→P2、counter遞減模型、借命不重置counter。
demo ACT僅seq<=9存活玩家消耗（舊版入場/死亡多消耗致desync）。
BOSS：死亡食物8→7件、BS3FIRE計時+2修正、B4 attack 31→30幀、B3首件食物座標、ATCLOUD殺B3十組食物；食物落速8+rand(4)與B7步長4/4獲證據定案。
競賽Esc正式模式無作用。
未修：HUD post-update overlay、碰撞框已繪製幀快照、競賽暫停/BALL借命/RNG reseed等競賽項、B6 pendingTrap待覆核。

Step37：HUD post-update overlay(0x4312cb)、碰撞框已繪製幀快照(0x40a293)、BEGIN/PASSWORD else-if優先鏈、BEGIN idle t170起算。
未修：競賽暫停/BALL借命/RNG reseed、FIGHT COM兩態、B6 pendingTrap待覆核。

Step38競賽：暫停只凍結物件狀態機照跑、BALL借命只射一次不可見、RNG每擲reseed+(rand&0xff)%n、FIGHT COM兩態、BALL儀表結算期擺動/繪製序、RUN圖示落後一步。
（Step39已修）

Step39 BOSS時序：B6 pendingTrap覆核成立(stun後leaf再困泡)、B7決策幀lights釋放、B3掙脫漂移/節段還原pending、B1困泡探針尺寸、B6 vertical phase2、B5雨RNG抽序。
殘留推定逐項覆核：多數已於Step26-39定案；剩護盾幀序/boss2 palette/逐清單交錯新生/cycling±1tick無新證據。ATCLOUD殘段/B92已依原版實作。

Step40殘留：MARK transition type28 random columns實作、STORY ink4反相3幀、README推定逐項覆核（多數已定案，剩視覺級無新證據未改）。

Step41全域稽核：RNG序列無新差異；EXTEND字母同幀雙人各觸發歸屬第二人；EXTEND多段捲動單一BG不疊加（更正Step35）；PASSWORD兩入口BG offset歸零。

Step42：註解吞碼三處修復（武器瓶旗標重置、advance死神音樂、placePlayer速度重置）；攻擊目標保存偵測者；OPTION音樂/音效toggle語意。逐敵目標其餘皆證據模型。

Step43：deadDir未初始化預設向左、競賽測試快照還原rngSeed/playerOrder、demo暫停秘技守衛。

Step44：keyMenu競賽凍結、跳關快照還原、compTest選單還原、BEGIN idle起算、註解吞碼再掃修4處（startAttack計時等）。

Step45：修字母拾取後被updateItems過濾、EXTEND不發放不顯示（Step35迴歸）。

Step46：膠囊競賽 1-tick 時序修復。原版證據（BoBo.org）：膠囊 frame66/67
分支 0x40be8a 寫 [0x4942b0]=1（clearCount）、全敵刪除旗標、[0x4940c0]=1、
[0x493ee8]=rand%3+6 直接寫模式變數，無 pending 旗標；模式只在主迴圈每 tick
開頭讀一次（0x405385 分派），play 內部不查。故拾取 tick N 剩餘 play 流程
全跑完（含 HUD、死亡結算，結算甚至可覆寫成 GAME OVER 蓋掉競賽），tick N+1
dispatcher 進競賽 handler 首 tick 只 init（建物件、Flip 畫 frame0、音樂軌8）
即 ret，N+2 才競賽 update counter=1。
修法：collectItem 膠囊分支補 clearCount=1（尾段 clearOld 讀得 1 遞增成 2，
與原版同幀尾段 ++ 一致，並擋 clearOld==300 時 advanceLevel 搶先、pending
殘留下一關誤觸發）；刪除 updatePlay 尾段同 tick 消費 pendingCompete，改由
tickOnce 開頭（consumeMenuMask 後、demo/update 分派前）比照 dispatcher 消費：
mode 仍 play 則 startCompete 後 draw 競賽 frame0 覆蓋 drawFirst 的 play 場景
並 return（該 tick 只 init，不跑 updateCompete、不重跑 settleDeaths，暫停中
亦消費因原版 init 不查暫停；demo 中亦消費，模式與 demo 旗標分離，demo 關
1-1/3-1/5-1 無膠囊 spawner、推進子關後可達，init tick 不讀 ACT）；mode 已被
結算覆寫（如 GAME OVER）則清 pending 不觸發。舊版競賽全程早 1 tick、frame0
從未呈現、拾取幀 HUD overlay 被跳過、音樂早 1 tick，皆已對齊。
驗證：全道具無頭實跑 item_pickup_test 22/22（原 21 項＋新增 clearOld==300
情境；膠囊項改斷言 tickN mode=play、N+1 mode=compete 且 comp.frame=0、
N+2 comp.frame=1），fuzz2 全 62 關 errors 0，node --check 通過。
已知未修：膠囊全敵刪除旗標與 0x4940c0 護盾清除旗標本次不做（enemies 含
影子/BOSS 部位需另行評估）。

Step47：膠囊全敵刪除旗標（0x40c840，影子除外、D2跳格）與競賽返回旗標0x4940c0（競賽退出雙人護盾清零、殘留advance走競賽返回分支）。

Step48：護盾雙欄位模型（advance只刪物件、等級保留隱形、入場破泡重建可見；護盾跨子關保留、競賽獎勵護盾帶入下一關）。

Step49：欄位保留語意逐項對照無新差異；跳關/compTest快照補泡速表/letterCycle/skipCount還原。

Step50：全敵行為四路稽核修約40項（MAGICER傳送重做、PINCER方向、BLONE幀速、BAT trans、passFlag註解吞碼、投射物幀序/週期、drop靜止幀、冷卻時序等）。

Step51：walkingStep探針改GetAttr extent guard（邊緣/落地mode8、撞牆mode3/1）；全敵偵測改繪製快照rect。

Step52：enemyAttack發射座標快照混用對齊（HEDGE/ROACH/PINCER y讀快照、繪製寬）。

Step53：BOSS四路稽核（B1/B2繪製wrap軟鎖、BS2BOMB計時+2、B3逐節段死亡、B4受擊重置計時/殘影、B6入場時機/MAGIC部位、武器2三分支重寫、B7 release跳格等）。

Step54：音樂換opus（game_audio 02-18軌號，存檔01-17.opus），循環點依opus頭尾靜音量測重定。

Step55：玩家四路稽核（wrap目的地/相位、地面mode4、hitbox已繪製幀、BOSS傷後中斷、泡泡探針/快照/困敵不吸附/字母併入泡掃描/chainTimer51）+B4初始飛行模式+B6 MAGIC部位死亡修正。

Step56：護盾幀週期4tick、B2 palette相位、新生同tick出生幀補畫、cycling首幀、ATCLOUD殘段不刪+子段B92依原版。

Step57：修泡泡卡住（removedInUpdate旗標未清、困敵容器後一泡每tick跳格）；武器泡burst同tick刪除。

Step58：D2跳格旗標全清單稽核（泡泡/道具/敵人/投射物/fx皆pass內local，唯玩家skipNextPlayer為全域跨tick殘留）；改pass內local，末位玩家gone同tick結算重生不再次tick凍結1幀(0x430e98)。

Step59：流程init tick/選單快照、競賽發令員/BALL快照/COM共用、P全域暫停/捲動鍵盤排隊/EXTEND集滿相位、新生補畫分段層序。未做：MAP palette cycling需相位資產。

Step60：MAP palette cycling（117起6色/5tick、33起10色/7tick，overlay資產）+demo殘留子模式依原版。

Step61：效能優化（分段合成延後、spawner預篩、免逐幀分配、查表快路徑），邏輯不變。

Step62：效能修復（流暢度）。物件層改直接繪製主畫布，移除8張離屏段畫布逐層合成；幀率改相位累積器，維持原版31ms/tick且各螢幕更新率一致（舊版60Hz僅30fps、75/144Hz掉至25~28.8fps）；音效idle分批預載免首次觸發冷載入卡幀。邏輯與原版時序不變。
