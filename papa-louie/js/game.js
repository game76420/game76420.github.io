/* 老爹披薩店歷險記 HTML5 重製 — 遊戲本體
   規則與數值依原版 SWF（Flipline v2.0）AS2 反編譯證據，見 EVIDENCE.md。
   原版只靜態分析、未執行。排行榜/Mochi/Kongregate 線上服務不重製（揭露省略）。 */
(function () {
  "use strict";
  var W = 550, H = 400, TILE = 32;
  var GW = 416, GH = 288; // 遊玩區邏輯尺寸（原 gamearea 可視 13x9 tile）
  var canvas, ctx;
  var screen = "loading"; // loading logo title slots howto about controls intro apartment room game score beatgame
  var screenT = 0;
  var SYM = window.PL_SYMBOLS || {};
  function sym(name, fallback) { return SYM[name] || fallback; }
  // 第十輪 S01：FX 四聲道接線。聲道依原版 attachSound 的 Sound 物件
  // （Char/CharFX/FX/Enemy，同聲道新音取代舊音）；papadying/beatlevel
  // 原版佔 Track1（音樂軌），不走 FX 聲道、呼叫前已 stopMusic。
  var SND_CHANNEL = {
    jump1: "char", jump2: "char", hatglider: "char",
    paddlepull: "charfx", paddleswing: "charfx", jumpland: "charfx",
    saucesplat: "charfx", papahurt1: "charfx", papahurt2: "charfx",
    papadyingvoice: "charfx", papashakeoff: "charfx", scorebuzz: "charfx",
    getkeymusic: "charfx",
    enemyspit: "enemy", hitenemy: "enemy", hitmonster: "enemy",
    unlockdoor: "enemy", sarge_laugh: "enemy"
  };
  function snd(name, vol, channel) {
    if (window.PL_AUDIO) PL_AUDIO.play(name, vol == null ? 1 : vol,
      channel || SND_CHANNEL[name] || "fx");
  }
  function sndTrack1(name, vol) { // Track1 獨佔聲道（D11-021）
    if (window.PL_AUDIO) PL_AUDIO.play(name, vol == null ? 1 : vol, "track1");
  }
  /* 第十一輪通用內層 timeline（B 線約30組同根因）：照原精靈幀數
     24fps 逐幀播，stop/gotoAndPlay/gotoAndStop 腳本表由反編譯
     DefineSprite frame DoAction 靜態提取（0=stop、正=gotoAndPlay、
     負=gotoAndStop）。不再 %8/3幀截斷。 */
  var TIMELINE_SCRIPTS = {};
  "4:12=0;24:2=0;32:2=0;36:1=0;38:1=0;71:38=0;98:1=0;127:1=0;142:23=0;349:1=0;369:1=0;377:1=0;387:1=0;407:8=0;408:1=0;414:8=0;415:1=0;417:1=0;437:4=0;438:1=0;440:1=0;453:8=0;454:1=0;457:3=0;461:8=0;468:25=1;469:1=0;481:8=0;482:1=0;487:3=0,4=-3;494:8=0;495:3=0,4=-3;496:1=0;499:3=0,4=-3;504:8=0;505:3=0,4=-3;506:1=0;525:1=0;532:8=4;550:8=0;551:1=0;563:1=0;564:1=0;568:1=0;572:1=0;573:1=0;586:6=0;587:1=0;667:1=0;670:8=0;671:1=0;675:3=0;677:23=0;678:1=0;685:6=0;686:1=0;689:1=0;692:1=0;695:1=0;698:1=0;701:1=0;704:1=0;707:1=0;710:1=0;713:1=0;716:1=0;719:1=0;722:1=0;725:1=0;728:1=0;731:1=0;738:1=0;801:1=0;811:1=0;830:12=4;860:7=6;871:12=4;861:1=0,11=0;863:1=0;868:1=0;876:9=5;890:1=0;892:1=0;902:4=0;915:9=0,16=0;919:1=0;922:12=4;923:12=4;924:9=5;928:9=5;931:2=0;933:12=4;939:12=4;940:12=0;941:12=0;960:1=0,15=2;961:1=0,7=3;962:54=0;963:1=0;1018:16=0;1019:16=0;1020:1=0;1021:1=0;1022:1=0;1089:1=0;1096:3=0,4=-3;1098:23=0;1099:3=0,4=-3;1100:1=0;1103:7=0,8=-7;1108:23=0;1114:10=0;1115:13=3;1117:13=12;1118:1=0;1122:7=0,8=-7;1123:80=1;1124:23=0;1125:7=0;1126:7=0;1127:7=0,8=-7;1128:5=0;1129:1=0;1130:1=0;1135:8=0;1140:1=0;1147:1=0;1150:1=0;1153:1=0;1166:1=0;1169:1=0;1170:1=0;1171:1=0;1174:1=0;1177:1=0;1180:1=0;1181:1=0;1209:8=4;1213:8=4;1234:6=0,7=8;1235:8=4;1237:1=0;1257:1=0;1260:1=0;1263:1=0;1267:1=0,56=-1;1278:1=0;1280:1=0;1285:1=0;1346:1=0;1371:1=0;1377:1=0;1384:1=0;1390:1=0;1396:1=0;1401:1=0;1416:1=0;1423:1=0;1427:1=0;1452:1=0;2981:1=0,8=-1;3865:10=1,20=11;3885:10=1,20=11;3905:10=1,20=11;3926:10=1,20=11;3947:10=1,20=11;3967:10=1,20=11;3968:10=1,20=11;3969:10=1,20=11;3970:10=1,20=11;3971:10=1,20=11;3972:10=1,20=11;3973:10=1,20=11;4025:10=1,20=11;4047:10=1,20=11;4068:10=1,20=11;4089:10=1,20=11;4091:10=1,20=11;4092:10=1,20=11;4093:10=1,20=11;4094:10=1,20=11;4162:1=0;4175:1=0,7=-1;4184:1=0;4190:1=0;4206:16=0;4207:1=0;4208:1=0;4209:1=0;4211:1=0;4225:1=0;4238:14=0,15=-14;4239:1=0;4240:1=0;4248:1=0;4304:1=0;4611:1=0;4627:1=0;4661:1=0;4666:1=0;4671:1=0;4679:9=0;4693:1=0;4714:93=23;4717:90=18;4720:133=19;4723:126=25;4726:147=22;4729:143=91;4732:341=0;4740:154=34;4743:10=0;4749:1=0;4756:1=0;4772:1=0;4777:1=0;4778:1=0;4784:1=0;4785:36=0;4786:10=0;4814:10=0;4827:1=0,4=0,7=-1;4836:1=0,17=-1;4845:1=0,17=-1;4860:1=0;4868:1=0;4871:1=0;4874:1=0;4897:1=0;4900:1=0;4904:1=0;4909:1=0;4925:1=0;4932:16=0;4951:72=0;4953:37=0;4954:75=0;4956:43=0;4960:1=0;5050:1=0,60=0,61=0,62=0;5051:1=0;5063:12=4;5064:12=4;5065:12=4;5123:1=0,13=0;5135:132=0;5139:21=0;5141:1=0".split(";").forEach(function (part) {
    var kv = part.split(":"), m = {};
    kv[1].split(",").forEach(function (e) { var a = e.split("="); m[a[0]] = +a[1]; });
    TIMELINE_SCRIPTS[kv[0]] = m;
  });
  function timelineFrame(id, t) {
    var spr = (window.PL_SPRITES || {})[id];
    var fc = spr ? spr.fc : 1;
    if (!fc || fc <= 1) return 1;
    t = Math.max(0, Math.floor(t || 0));
    var frame = 1, seen = {}, scripts = TIMELINE_SCRIPTS[id] || {};
    for (var i = 0; i < t; i++) {
      if (seen[frame] != null) {
        var cycle = i - seen[frame];
        if (cycle > 0) {
          var skip = Math.floor((t - i) / cycle) * cycle;
          if (skip > 0) { i += skip; if (i >= t) break; seen = {}; continue; }
        }
      }
      seen[frame] = i;
      var sc = scripts[frame];
      if (sc === 0) break;
      if (sc > 0) frame = sc;
      else if (sc < 0) { frame = -sc; break; }
      else frame = frame >= fc ? 1 : frame + 1;
    }
    frame = Math.max(1, Math.min(fc, frame));
    // 第十六輪走路閃爍根因：循環末幀（如871 f12）display list 為空、
    // 只有 goto 腳本，原版進入即跳回循環起點、永不渲染該空幀；
    // 回傳空幀會讓角色每循環消失1 tick。空幀+goto 時解析到目標幀
    // （非空幀時序不動，861等意圖空白幀無goto不受影響）。
    for (var g = 0; g < 8; g++) {
      var gs = scripts[frame];
      var glist = spr && spr.frames ? spr.frames[frame - 1] : null;
      if (!gs || (glist && glist.length)) break;
      frame = Math.max(1, Math.min(fc, Math.abs(gs)));
    }
    return frame;
  }
  function music(i) { if (window.PL_AUDIO) PL_AUDIO.startMusic(i); }
  function stopMusic() { if (window.PL_AUDIO) PL_AUDIO.stopMusic(); }

  /* ---------- 存檔（對應原版 PizzaPanicSlot1/2/3 SharedObject） ---------- */
  var SAVE_KEY = "PizzaPanicSlot";
  var tempPlayerId = (function () { // F3 tempplayerid 載入生成一次共用（A11-029）
    var id = "", chars = "0123456789abcdefghijklmnopqrstuvwxyz";
    for (var i = 0; i < 8; i++) id += chars[Math.floor(Math.random() * chars.length)];
    return id;
  })();
  function clampInt(v, lo, hi, dflt) {
    v = Math.floor(Number(v));
    if (!isFinite(v)) v = dflt;
    return Math.max(lo, Math.min(hi, v));
  }
  function normalizeSave(s) { // 壞存檔正規化（A11-035~038，防禦性明標）
    if (!s || typeof s !== "object" || Array.isArray(s)) return null;
    s.playerid = typeof s.playerid === "string" && s.playerid ? s.playerid : tempPlayerId;
    s.points = clampInt(s.points, 0, 999999, 0);
    s.pepperbombs = clampInt(s.pepperbombs, 0, 9999, 2);
    s.savedpizzas = clampInt(s.savedpizzas, 0, 9999, 0);
    s.world = clampInt(s.world, 1, 5, 1);
    s.level = clampInt(s.level, 0, 4, 0);
    s.openworld = clampInt(s.openworld, 1, 5, 1);
    s.openlevel = clampInt(s.openlevel, 0, 3, 0);
    if (s.openworld > 1 && s.openlevel < 1) s.openlevel = 1;
    s.unlockworld = clampInt(s.unlockworld, -10, 5, -10);
    s.unlocklevel = clampInt(s.unlocklevel, -10, 4, -10);
    var ls = Array.isArray(s.levelscores) ? s.levelscores : [];
    s.levelscores = [];
    for (var i = 0; i < 15; i++) s.levelscores.push(clampInt(ls[i], -999999, 999999, 0));
    var kc = Array.isArray(s.kongcoins) ? s.kongcoins : [];
    s.kongcoins = [];
    for (var j = 0; j < 36; j++) s.kongcoins.push(Number(kc[j]) === 1 ? 1 : 0); // A15-117 字串"0"不誤判
    s.beatlevel = !!s.beatlevel; s.chardead = !!s.chardead;
    return s;
  }
  function newSave() {
    return { playerid: tempPlayerId, points: 0, pepperbombs: 2, world: 1, level: 0, savedpizzas: 0,
      openworld: 1, openlevel: 0, unlockworld: -10, unlocklevel: -10,
      levelscores: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
      kongcoins: new Array(36).fill(0), beatlevel: false, chardead: false };
  }
  function loadSlot(n) {
    try { var s = localStorage.getItem(SAVE_KEY + n); return s ? normalizeSave(JSON.parse(s)) : null; }
    catch (e) { return null; }
  }
  function saveSlot() {
    if (!G.slot) return;
    try { localStorage.setItem(SAVE_KEY + G.slot, JSON.stringify(G.save)); } catch (e) {}
  }
  function eraseSlot(n) { try { localStorage.removeItem(SAVE_KEY + n); } catch (e) {} }

  var G = {
    slot: 0, save: null, cheat: false,
    menuSel: 0, slotSel: 0, eraseAsk: -1,
    aptWorld: 1, aptLevel: 0, // 公寓選關游標（level 0=下樓/店面,1-3 門,4=上樓）
    roomWorld: 1, roomLevel: 0, buySel: 1,
    level: null, levelIndex: -1, training: false, boss: false,
    char: null, enemies: [], pmonsters: [], items: [], boxes: [], bullets: [], bombs: [],
    moving: [], goal: null, trapped: [], camX: 0, camY: 0,
    points: 0, pepperbombs: 2, numpizzas: 0, totalpizzas: 0, carrying: 0,
    paused: false, pauseT: 0, startTick: 0, pauseAccum: 0, coinsAtStart: 0,
    goalPhase: 0, goalT: 0, deadT: 0, bonusShow: 0, signText: "", signT: 0,
    score: null, introSkip: false, cheatBuf: "", sauceFrame: 1, conveyorDir: 1,
    conveyorDir1: -1, conveyorDir2: 1, boulders: [], effects: [], collisionTiles: {},
    sarge: null, levelNameT: 0, trainingPopup: null, hurtFlash: 0, whichHurt: 1,
    buyPending: 0, buyCoins: 0, buyDone: false, roomCharFrame: 1, roomT: 0,
    aptPanY: null, aptCharX: null, aptOnDot: true, stagePhase: 0, stageT: 0,
    shiftDown: false, cheatCollect: "", trainingEnd: 0, dboy: null, popup: 0,
    ctrlSel: 0, ctrlWait: false, ctrlMsg: "", bossEnterT: -1,
    aptDeadT: 0, aptUnlockT: 0, aptStandT: 0, trainRetry: false,
    anyKeyBuf: [], aptEnterGate: false, pendingMusic: null, irisType: 1,
    aptFacing: 4, aptWasOnDot: true, stageDur: 71, canPressBonus: true,
    buyT: 0, aptClickEnter: false, popupPage: 0, popupLatch: false, trainingEndPage: 0, effectSeq: 0,
    buyWaitKey: false, pausePress: false, pauseUnlockTick: 0, trainingEndLatch: false,
    // 第十八輪使用者指定追加（非原版，後續不得改掉）：漢堡選單
    // 生命無限/無敵預設全關、重開回復預設、不寫入存檔。
    cheatMenu: { open: false, infiniteLife: false, invincible: false }
  };

  // 第十三輪 C 線告示對齊：逐型與告示牌面主題一致。AS2 告示只有
  // 牌面精靈、無底部彈窗；彈窗機制保留並明標為中文化追加適配。
  // 第十九輪（使用者回報「文字解說要說鍵盤按鈕，不是只有手機按鈕」）：
  // 告示彈窗/牌面/提示/玩法說明一律鍵盤＋手機按鈕並列，鍵名依自訂鍵
  // 設定（CONTROLS）實際綁定顯示，改鍵後文字跟著變（kbShort 見下）。
  function trainingSignText(type) {
    var S = {
      23: "走路：" + kbPair("left", "right", "方向鍵") + "（手機搖桿）左右移動。",
      24: "跳躍！按" + kbShort("jump") + "（手機跳躍鈕）跳起來。",
      25: "揮鏟：按" + kbShort("swing") + "（手機揮鏟鈕）打敵人。",
      26: "胡椒炸彈：按" + kbShort("throw") + "（手機炸彈鈕）丟出。",
      27: "小心！披薩怪鏟子打不動。", 28: "打碎磚塊：有些磚塊一打就碎。",
      29: "滾石攻擊：打它滾動，小心反彈。", 30: "裝盒啦！把起司球打回怪物。",
      31: "抱披薩：站在盒上按" + kbShort("down") + "（手機搖桿往下）撿起。",
      32: "被起司困住！連按" + kbShort("jump") + "（手機跳躍鈕）掙脫。",
      33: "滑翔：空中按住" + kbShort("jump") + "（手機跳躍鈕）。",
      34: "爬梯子：在梯上按" + kbPair("up", "down", "↑／↓鍵") + "（手機搖桿上下）。",
      35: "蓄勢走路：按住" + kbShort("swing") + "（手機揮鏟鈕）走，放開揮出。",
      36: "升起閘門：收集全部披薩盒，站上平台救顧客。",
      37: "滑輪系統：披薩的重量壓下平台。",
      54: "爬繩子：在繩上按" + kbPair("up", "down", "↑／↓鍵") + "（手機搖桿上下）。",
      55: "門開關：披薩的重量壓下平台。"
    };
    return S[type];
  }

  function goto(s) { screen = s; screenT = 0; G.anyKeyBuf = []; PL_INPUT.clearEdges();
    if (s === "title") G.menuSel = 0; // 回標題選單重置（A12-096）
    syncLayout(); }
  function consumeAnyKey(exclude) {
    var buf = G.anyKeyBuf; G.anyKeyBuf = [];
    return buf.some(function (k) { return !exclude || exclude.indexOf(k) < 0; });
  }
  /* 第九輪（使用者指定追加版面，後續不得改回黑框）：遊玩畫面拿掉原版
     frame 精靈 1250 黑框，gamearea 416x288 等比滿版；非遊玩畫面維持
     全舞台 550x400。canvas backing 遊玩時 832x576（邏輯 416x288 x2），
     非遊玩 550x400；CSS 以 body.playing 切舞台比例。相機/可見範圍/
     遊戲邏輯不變，只是顯示放大。 */
  /* 第十五輪 D15-014/019/020/084 高解析（最高優先）：backing=
     round(CSS顯示寬×min(DPR,2))、上限寬2200，邏輯座標不變，
     draw/drawGame 以 viewScale setTransform；形狀快取倍率同步
     engine（clamp(ceil(顯示scale×DPR),1,4) 等效 backing/邏輯寬）。
     resize/orientation 重算（init 註冊 listener 節流）。 */
  var viewScale = 1;
  function syncLayout() {
    if (!canvas) return;
    var playing = screen === "game";
    document.body.classList.toggle("playing", playing);
    var lw = playing ? GW : W, lh = playing ? GH : H;
    var rect = canvas.getBoundingClientRect();
    var cssW = rect && rect.width > 0 ? rect.width : lw;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bw = Math.max(lw, Math.min(2200, Math.round(cssW * dpr)));
    var bh = Math.round(bw * lh / lw);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw; canvas.height = bh;
    }
    viewScale = bw / lw;
    if (window.PL_ENGINE && PL_ENGINE.setRenderScale)
      PL_ENGINE.setRenderScale(viewScale);
  }

  /* 第八輪手機按鈕適配（追加操作方式，與原版鍵盤規則分開揭露）：
     原版鍵位證據不變（方向37-40、jump Space32/C、swing Z/W/Y、
     throw X、bonus B、pause Enter）。
     第十九輪：提示/解說文字不再依裝置二選一（觸控筆電桌機曾只看到
     手機說法），一律鍵盤按鈕＋手機按鈕並列；鍵名取自訂鍵設定
     CONTROLS 的實際綁定（操作設定改鍵後文字跟著變，預設方向鍵/
     空白鍵/Z/X/B/Enter）。isTouchUI 只剩改鍵入口判定用途。 */
  function isTouchUI() {
    try {
      return window.matchMedia("(pointer: coarse)").matches ||
        document.body.classList.contains("has-touch");
    } catch (e) { return false; }
  }
  var KB_DEFAULT = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp",
    down: "ArrowDown", jump: " ", swing: "z", throw: "x", bonus: "b",
    pause: "Enter" };
  function kbBound(action) {
    return (typeof CONTROLS !== "undefined" && CONTROLS && CONTROLS[action]) ||
      KB_DEFAULT[action];
  }
  function kbShort(action) { // 解說用短鍵名：空白鍵/Z鍵/↓鍵/Enter鍵…
    var k = kbBound(action);
    if (k === " ") return "空白鍵";
    if (k === "Enter") return "Enter鍵";
    if (k === "ArrowLeft") return "←鍵";
    if (k === "ArrowRight") return "→鍵";
    if (k === "ArrowUp") return "↑鍵";
    if (k === "ArrowDown") return "↓鍵";
    return keyLabel(k).replace(/\s+/g, "");
  }
  function kbPair(a, b, arrowText) { // 左右/上下：預設方向鍵合稱，改鍵後逐鍵列
    var ka = kbBound(a), kb = kbBound(b);
    if (/^Arrow/.test(ka) && /^Arrow/.test(kb)) return arrowText;
    return kbShort(a) + "／" + kbShort(b);
  }
  // canvas 點按送一次 jump edge（短按佇列不丟鍵）；已按住跳躍鈕時不打斷
  var tapJumpSeq = 0, tapJumpHeld = false;
  function tapJump() { // token 管理（D11-091）：不取消玩家按住的跳躍
    if (PL_INPUT.isDown("jump") && !tapJumpHeld) return;
    var seq = ++tapJumpSeq;
    tapJumpHeld = true;
    PL_INPUT.setTouch("jump", true, "tap"); // 來源分流不取消玩家按住（D12-098）
    setTimeout(function () {
      if (seq !== tapJumpSeq) return;
      tapJumpHeld = false;
      PL_INPUT.setTouch("jump", false, "tap");
    }, 60);
  }
  // 被起司困住時跳躍鈕改標「掙脫！」閃爍（追加適配），脫困/離開遊戲自動恢復
  var lastCheeseLabel = null;
  function updateTouchHints() {
    var cheesed = screen === "game" && !!(G.char && G.char.cheesed); // 暫停保留掙脫標籤（D12-082）
    if (cheesed === lastCheeseLabel) return;
    lastCheeseLabel = cheesed;
    var btn = document.querySelector(".tc-jump");
    if (!btn) return;
    btn.classList.toggle("is-cheese", cheesed);
    btn.textContent = cheesed ? "掙脫！" : "跳躍";
    btn.setAttribute("aria-label", cheesed ? "連按掙脫起司" : "跳躍／滑翔");
  }
  function signTextFor(type) { return trainingSignText(type); }

  /* ---------- 畫面：標題/選單 ---------- */
  // 原版主選單 3 項（4682 frame51）；關於遊戲靠 credits 點擊（追加保留中文入口於左下）
  // 第十五輪 D15-004/005：選單盒依原按鈕 bounds（172x34/172x28/118x24）
  var MENU = [
    { label: "開始遊戲", x: 393, y: 171, w: 172, h: 34, act: function () { goto("slots"); } },
    { label: "玩法說明", x: 393, y: 199, w: 172, h: 28, act: function () { goto("howto"); } },
    { label: "操作設定", x: 419, y: 228, w: 118, h: 24, act: function () { goto("controls"); } }
  ];
  function drawBox(x, y, w, h, sel) {
    ctx.save();
    ctx.fillStyle = sel ? "#ffd640" : "#281408"; // 不透明防英文 ghost
    ctx.strokeStyle = sel ? "#7a4a00" : "#d8a860"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawText(s, x, y, size, color, align, bold) {
    ctx.save();
    ctx.font = (bold === false ? "" : "bold ") + size + "px 'Microsoft JhengHei','PingFang TC',sans-serif";
    ctx.fillStyle = color || "#fff"; ctx.textAlign = align || "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
    ctx.fillText(s, x, y); ctx.restore();
  }
  // 第十九輪：雙寫解說較長（改鍵後鍵名可能更長），依量測自動縮字不溢出牌面/彈窗
  function drawTextFit(s, x, y, size, color, maxW, align) {
    var fs = size;
    ctx.save();
    while (fs > 9) {
      ctx.font = "bold " + fs + "px 'Microsoft JhengHei','PingFang TC',sans-serif";
      if (ctx.measureText(s).width <= maxW) break;
      fs -= 0.5;
    }
    ctx.restore();
    drawText(s, x, y, fs, color, align);
  }
  function drawSpriteAt(id, frame, x, y, opts) {
    ctx.save(); ctx.translate(x, y);
    PL_ENGINE.drawChar(ctx, id, frame, opts || { clipPlay: true });
    ctx.restore();
  }
  function drawSpriteScaled(id, frame, x, y, sx, sy, opts) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
    PL_ENGINE.drawChar(ctx, id, frame, opts || { clipPlay: false });
    ctx.restore();
  }
  /* ---------- 第九輪全面中文化（使用者指定，含素材內嵌英文） ----------
     作法：文字層直接改繁中；素材內嵌英文（logo/告示牌/招牌/結算標籤等）
     以同色塊覆蓋＋繁中重繪（保留原版面/顏色/尺寸），不改打包資料、
     不增素材檔。秘技密碼 PAPALUCCI 與鍵盤按鍵名稱（Z/X/B 等）保留，
     那是密碼/鍵名不是介面文字。清單見 evidence/round9_中文化清單.md。 */
  var LEVEL_NAMES_ZH = {
    "MULTIGRAIN FIELDS": "雜糧田野", "RIDE THE BLIMP": "搭乘飛船",
    "BLOCKS AND BOULDERS": "磚塊與滾石", "BEWARE THE ONION TRIBE": "小心洋蔥部落",
    "JUNGLE RUINS": "叢林遺跡", "PASTA JUNGLE TREETOPS": "義大利麵叢林樹梢",
    "AQUEDUCTS? SAUCE-QUEDUCTS?": "水道？醬汁道？", "FIGHT THE CURRENT": "逆流而上",
    "MARINARA RAPIDS": "番茄醬急流", "SAUSAGE MINES": "香腸礦坑",
    "CONVEYOR SWITCHES": "輸送帶開關", "PIZZA CONVEYORS": "披薩輸送帶",
    "FINAL SHOWDOWN: SGT. CRUSHIDA PEPPER": "最終決戰：胡椒中士",
    "TRAINING STAGE: LEARN THE BASICS": "訓練關：學習基本操作"
  };
  function levelNameZh(L) { return L ? (LEVEL_NAMES_ZH[L.name] || L.name) : ""; }
  // 告示牌素材原文（enemy23-37/54/55 精靈圖面）→ 繁中重繪。
  // 第十九輪牌面並列鍵盤鍵名（依實際綁定）＋手機按鈕名，縮字防溢出。
  function signPlaqueLines(type) {
    var S = {
      23: ["走路", kbPair("left", "right", "方向鍵") + "或搖桿", "左右移動"],
      24: ["跳躍！", kbShort("jump") + "／跳躍鈕", ""],
      25: ["揮鏟", kbShort("swing") + "／揮鏟鈕", "打敵人"],
      26: ["胡椒炸彈", kbShort("throw") + "／炸彈鈕", "丟出"],
      27: ["小心！", "披薩怪", "鏟子打不動"], 28: ["打碎磚塊", "有些磚塊", "一打就碎"],
      29: ["滾石攻擊", "打它滾動", "小心反彈"], 30: ["裝盒啦！", "把起司球", "打回怪物"],
      31: ["抱披薩", "站盒上按" + kbShort("down"), "或搖桿下撿起"],
      32: ["被起司困住！", "連按" + kbShort("jump") + "／跳躍鈕", "掙脫出來"],
      33: ["滑翔", "空中按住", kbShort("jump") + "／跳躍鈕"],
      34: ["爬梯子", kbPair("up", "down", "↑／↓鍵") + "或搖桿", "上下爬"],
      35: ["蓄勢走路", "按住" + kbShort("swing") + "／揮鏟鈕", "移動·放開揮出"],
      36: ["升起閘門", "收集全部披薩盒", "站上平台救顧客"],
      37: ["滑輪系統", "披薩的重量", "壓下平台"],
      54: ["爬繩子", kbPair("up", "down", "↑／↓鍵") + "或搖桿", "上下爬"],
      55: ["門開關", "披薩的重量", "壓下平台"]
    };
    return S[type];
  }
  function patchRect(x, y, w, h, fill) {
    ctx.save(); ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); ctx.restore();
  }
  function plaque(x, y, w, h, fill, stroke) {
    ctx.save(); ctx.fillStyle = fill; ctx.strokeStyle = stroke || "rgba(90,50,0,0.65)";
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x, y, w, h, 6);
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function outlineText(str, x, y, size, color, outline) {
    ctx.save();
    ctx.font = "bold " + size + "px 'Microsoft JhengHei','PingFang TC',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.strokeStyle = outline || "#fff"; ctx.lineWidth = Math.max(3, size / 6);
    ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
    ctx.restore();
  }
  // 標題 logo 中文化：覆蓋原英文 logo 區、紅字白邊重繪（原版配色）
  function drawLogoZh(cx, cy, scale, bg) {
    // D15-003：框依原 logo bounds 312x78（x132-444/y56-134@scale1），字32/15
    var w = 312 * scale, h = 78 * scale;
    patchRect(cx - w / 2, cy - h / 2, w, h, bg);
    outlineText("老爹披薩店歷險記", cx, cy - 13 * scale, 32 * scale, "#d62b1f", "#fff");
    outlineText("披薩來襲！", cx, cy + 22 * scale, 15 * scale, "#333", "#fff");
  }
  /* 第十七輪標題黑塊根因：4682 depth49 "anim"（4679）是 Deluxe Edition
     星芒徽章入場動畫 9 幀（scale 2.352→1、cxform 黑→正常色、中心
     (-23,-33)→(83,75)，f9 stop；4678 腳本 stamp_shape/shadow 每幀
     _rotation+=1）。舊版 clipPlay:false 把子精靈凍在第1幀，巨大黑色
     星芒中心在舞台外、鋸齒邊侵入白橫幅左側＝使用者回報黑塊。
     修法：隱藏原 4679（英文 Deluxe Edition!），依原幀表逐幀重繪
     星芒（4675 幾何：32 齒、外徑28.15/內徑23.8、填 #fccb60；
     shadow 偏移 (-2,+3.5) alpha .2812）＋繁中「豪華版！」，
     旋轉 1°/幀照原腳本。幀表 [scale, 中心x, 中心y, cxform mult]
     由 4679 PlaceObject matrix/cxform 靜態提取換算（evidence/round17）。 */
  var STAMP_FRAMES = [
    [2.352, -23.32, -32.57, 0], [2.1097, 4.97, -4.35, 0.168],
    [1.8674, 29.18, 19.87, 0.332], [1.625, 49.49, 40.21, 0.5],
    [1.3827, 65.81, 56.61, 0.668], [1.1403, 78.07, 69.15, 0.832],
    [0.898, 86.4, 77.89, 1], [0.949, 84.96, 76.4, 1],
    [1, 83.4, 74.7, 1]
  ];
  function drawStampZh(elapsed) {
    if (elapsed < 0) return;
    var f = STAMP_FRAMES[Math.min(8, Math.floor(elapsed))];
    var scale = f[0], mult = f[3];
    function mix(r, g, b) {
      return "rgb(" + Math.round(r * mult) + "," + Math.round(g * mult) +
        "," + Math.round(b * mult) + ")";
    }
    function burst(cx, cy, fill) {
      ctx.save(); ctx.translate(cx, cy);
      ctx.rotate(elapsed * Math.PI / 180); // stamp_shape._rotation += 1/幀
      ctx.beginPath();
      for (var i = 0; i < 64; i++) {
        var a = i * Math.PI / 32 - Math.PI / 2;
        var r = (i % 2 ? 23.8 : 28.15) * scale;
        var px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
    }
    burst(f[1] - 2 * scale, f[2] + 3.5 * scale, "rgba(0,0,0,0.2812)");
    burst(f[1], f[2], mix(252, 203, 96)); // #fccb60 × cxform mult
    ctx.save(); ctx.translate(f[1], f[2] + scale); ctx.rotate(-0.24);
    ctx.font = "bold " + 11 * scale + "px 'Microsoft JhengHei','PingFang TC',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.strokeStyle = mix(255, 241, 185); ctx.lineWidth = 3 * scale;
    ctx.strokeText("豪華版！", 0, 0);
    ctx.fillStyle = mix(0, 0, 0); ctx.fillText("豪華版！", 0, 0);
    ctx.restore();
  }
  /* 第十七輪開場溢出根因：原版 frame 精靈 1250（attachMovie depth
     1000004，(275,200)）黑框＋logo 覆蓋在 introclip（depth1）之上，
     只露 gamearea 窗口 (67,56) 416x288；舊版沒畫 frame，街景/海報段
     素材超出窗口直接溢出舞台、兩側黑楔形。結算 frame_13、結局
     frame 延續同理。修法：場景後疊原 frame 1250，英文 logo 以繁中
     覆蓋（全面中文化追加）。遊玩畫面無黑框滿版追加不變。 */
  function drawFrameZh() {
    drawSpriteAt(1250, 1, 275, 200, { clipPlay: false });
    patchRect(140, 0, 270, 54, "#000000"); // 蓋原英文 logo（bounds 約x155-395/y2-52）
    outlineText("老爹披薩店歷險記", 275, 19, 23, "#d62b1f", "#fff");
    drawText("披薩來襲！", 275, 42, 11, "#cccccc");
  }
  function drawSignZh(e) {
    var lines = signPlaqueLines(e.type);
    if (!lines) return;
    var x = e.x - 50, y = e.y - 80; // 告示牌精靈邊界 x-50..48, 板面 y-80..-24
    var g = ctx.createLinearGradient(x, y, x, y + 68);
    g.addColorStop(0, "#e3c184"); g.addColorStop(1, "#cfa75e");
    plaque(x, y, 98, 68, g, "#8a6428");
    drawTextFit(lines[0], e.x - 1, y + 13, lines[0].length > 5 ? 14 : 16, "#4a2f10", 92);
    if (lines[1]) drawTextFit(lines[1], e.x - 1, y + 31, 13, "#4a2f10", 92);
    if (lines[2]) drawTextFit(lines[2], e.x - 1, y + 46, 13, "#4a2f10", 92);
  }

  function stepTitle() {
    if (screenT < 51) { PL_INPUT.clearEdges(); G.anyKeyBuf = []; return; } // 選單51幀才建立（A12-027）
    if (G.shiftDown) { PL_INPUT.clearEdges(); return; } // Shift+C 秘技輸入不觸發 engine 的 C=jump 追加鍵
    // 上下 clamp 1-3 不循環（C122）；確認不播自創 coin（D085）
    if (PL_INPUT.pressed("up")) G.menuSel = Math.max(0, G.menuSel - 1);
    if (PL_INPUT.pressed("down")) G.menuSel = Math.min(MENU.length - 1, G.menuSel + 1);
    // A13-114：上下按住時其他鍵不啟動（F3keyDown !isDown(38)&&!isDown(40)）
    if ((PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause") ||
        consumeAnyKey(["ArrowUp", "ArrowDown", "Shift"])) &&
        !PL_INPUT.isDown("up") && !PL_INPUT.isDown("down")) MENU[G.menuSel].act();
  }
  function drawTitle() {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    // 原版標題精靈 splashMC 第1幀 titleMC（4682）：第51幀 onmenu 有 stop()
    // （frame_51 DoAction），之後是 openslots/howto/about/controls 轉場段，
    // 線性播到137會落到白色說明頁背景，故停在51。
    var f = Math.min(51, 1 + screenT);
    // 隱藏原版英文按鈕子精靈，中文盒移到原按鈕錨點（C121a）；clipPlay:false 防閃爍（C123）
    drawSpriteAt(4815, 1, 275, 200, { clipPlay: false,
      hide: function (n, id) { return id === 4679 || n === "playgame_btn" || n === "howtoplay_btn" || n === "options_btn"; },
      childFrame: function (n, id) { return id === 4682 ? f : null; } });
    { // 素材英文中文化覆蓋（第九輪，標題動畫全程）：logo/製作名單/版權/宣傳/續作徽章
      // 第十五輪 D15-003~010：覆蓋框逐項依原 bounds 縮小對位
      drawLogoZh(288, 95, 1, "#ffffff");
      plaque(68, 320, 270, 20, "#180c04"); // 版權依 bounds（右緣加寬蓋英文尾字 S ghost，第十七輪）
      drawText("© 2006-2010 弗利普萊恩工作室", 194, 330, 11, "#fff");
      plaque(66, 345, 59, 26, "#180c04"); // 弗利普萊恩 x66-125/y345-371
      drawText("弗利普萊恩", 95, 358, 10, "#fff");
      plaque(138, 164, 64, 26, "#ffffff"); // 披薩盒字縮至盒面（D15-011）
      drawText("披薩", 170, 177, 11, "#d62b1f");
      plaque(212, 344, 137, 34, "#b42814", "#ffd640"); // 網站框 x212-349/y344-378
      drawText("把遊戲放到", 280, 355, 12, "#fff");
      drawText("你的網站！", 280, 368, 12, "#fff");
      patchRect(438, 384, 84, 16, "#000000"); // 徽章下緣原圖碎片
      ctx.save(); ctx.beginPath(); ctx.arc(450, 336, 49, 0, Math.PI * 2); // 徽章原 bounds
      ctx.fillStyle = "#1a4a9a"; ctx.fill();
      ctx.strokeStyle = "#ffd640"; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      drawText("試試新遊戲", 450, 314, 9, "#fff");
      outlineText("老爹披薩店 2", 450, 336, 12, "#ff5040", "#fff");
      drawText("漢堡來襲！", 450, 355, 9, "#ffe9b0");
      plaque(420, 268, 66, 20, "#180c04"); // 製作名單 x420-486/y268-288
      drawText("製作名單", 453, 278, 12, "#ffe9b0");
    }
    drawStampZh(screenT - 50); // anim 於標題51幀（screenT50）入場，9幀後停在(83,75)旋轉
    if (screenT >= 51) { // onmenu 51幀（A12-147）
      MENU.forEach(function (m, i) {
        drawBox(m.x - m.w / 2, m.y - m.h / 2, m.w, m.h, i === G.menuSel);
        drawText(m.label, m.x, m.y, 15, i === G.menuSel ? "#5a3200" : "#ffe9b0");
      });
      drawBox(18, 374, 96, 24, false); // 關於入口不與弗利普萊恩框疊壓（D15-009）
      drawText("關於遊戲", 66, 386, 12, "#ffe9b0");
      drawTextFit(kbPair("up", "down", "方向鍵") + "／搖桿選擇，" + kbShort("jump") +
        "／跳躍鈕確認（或點選單）", 340, 389, 11, "#fff", 416);
    }
  }

  function stepSlots() {
    if (G.shiftDown) { PL_INPUT.clearEdges(); return; }
    if (G.eraseAsk >= 0) {
      if (PL_INPUT.pressed("swing")) { G.eraseAsk = -1; return; } // 揮鏟/Z 取消刪除確認
      if (PL_INPUT.pressed("left") || PL_INPUT.pressed("right")) G.eraseAsk = G.eraseAsk === 10 ? 11 : 10;
      if (PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause")) {
        if (G.eraseAsk === 10) eraseSlot(G.slotSel + 1);
        G.eraseAsk = -1;
      }
      return;
    }
    if (PL_INPUT.pressed("up")) G.slotSel = Math.max(0, G.slotSel - 1);
    if (PL_INPUT.pressed("down")) G.slotSel = Math.min(2, G.slotSel + 1);
    if (PL_INPUT.pressed("throw")) { var sv0 = loadSlot(G.slotSel + 1);
      if (sv0 && !(sv0.openworld === 1 && sv0.openlevel === 0)) G.eraseAsk = 10; } // 預設刪除/新槽無刪除（A12-086/087）
    if (PL_INPUT.pressed("swing")) { goto("title"); return; }
    // A13-115：四方向任一按住時其他鍵不開始（F3keyDown slot 分支）
    if ((PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause") ||
        consumeAnyKey(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
          "x", "X", "z", "Z", "Shift"])) &&
        !PL_INPUT.isDown("up") && !PL_INPUT.isDown("down") &&
        !PL_INPUT.isDown("left") && !PL_INPUT.isDown("right")) startSlot(G.slotSel + 1);
  }
  function startSlot(n) {
    G.slot = n;
    var s = loadSlot(n);
    var isNew = !s || (s.openworld === 1 && s.openlevel === 0);
    // R10C-130：open1/0 既有存檔視為新檔重置（訓練所得不保留，cheat 除外）
    G.save = (isNew && !G.cheat) ? newSave() : (s || newSave());
    // 舊檔載入重置（A177）：chardead/beatlevel=false、unlock=-10、缺欄補預設
    G.save.chardead = false; G.save.beatlevel = false;
    G.save.unlockworld = -10; G.save.unlocklevel = -10;
    if (!G.save.levelscores) G.save.levelscores = newSave().levelscores;
    if (!G.save.kongcoins) G.save.kongcoins = new Array(36).fill(0);
    if (!G.save.playerid) G.save.playerid = newSave().playerid;
    G.save.saveslot = n;
    if (G.cheat) {
      // cheatdata 整包取代（A183/C125），不立即寫入槽避免污染既有存檔
      G.save = newSave(); G.save.playerid = tempPlayerId; // A11-030 G.save.saveslot = n;
      G.save.points = 999; G.save.pepperbombs = 99; G.save.world = 5; G.save.level = 1;
      G.save.openworld = 5; G.save.openlevel = 1; G.save.savedpizzas = 0;
    } else if (isNew) saveSlot(); // 舊檔載入不立即 flush（原版等下個事件）
    // 移除自創 getkeymusic 選槽觸發（D089）；開場停 Intro 只播 introsoundtrack（D023/D028）
    if (isNew && !G.cheat) { stopMusic(); goto("intro"); snd("introsoundtrack", 1.0); }
    // 靜音串流已移除（D12-020），不雙軌播放
    else enterApartment();
  }
  function drawSlots() {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    // titleMC 停在 gotoslots（第67幀，frame_67 splashMC.gotoAndStop(3)）
    drawSpriteAt(4815, 3, 275, 200, { clipPlay: false,
      hide: function (n, id) { return id === 4679; },
      childFrame: function (n, id) { return id === 4682 ? 67 : null; } });
    drawStampZh(16 + screenT); // 轉場51→67幀已播完入場，徽章續旋轉
    patchRect(119, 38, 312, 60, "#ffffff"); // logo 覆蓋依原 bounds 寬（D15-021）
    patchRect(431, 52, 32, 48, "#ffffff"); // 蓋 TM 碎片（第十七輪）
    drawText("老爹披薩店歷險記", 275, 70, 21, "#d62b1f"); // 白牌補中文logo（D12-117）
    plaque(140, 120, 60, 22, "#ffffff"); drawText("披薩", 170, 131, 11, "#d62b1f");
    plaque(68, 314, 254, 24, "#180c04"); // 右緣蓋英文尾字 S（第十七輪）
    drawText("© 2006-2010 弗利普萊恩工作室", 185, 326, 11, "#fff");
    patchRect(40, 340, 150, 30, "#000000"); // FLIPLINE STUDIOS 透出覆蓋
    patchRect(180, 340, 200, 40, "#000000"); // GET THIS GAME 透出覆蓋
    drawBox(205, 16, 140, 36, false);
    drawText("選擇存檔", 275, 34, 22, "#ffd640");
    for (var i = 0; i < 3; i++) {
      var s = loadSlot(i + 1), y = 110 + i * 74;
      drawBox(125, y - 28, 300, 56, i === G.slotSel); // D15-021 槽盒縮小
      var col = i === G.slotSel ? "#5a3200" : "#ffe9b0";
      if (s && !(s.openworld === 1 && s.openlevel === 0)) {
        drawText("存檔 " + (i + 1) + "　進度 " + s.openworld + "-" + Math.max(1, s.openlevel) +
          "　金幣 " + s.points + "　胡椒 " + s.pepperbombs, 275, y - 8, 16, col);
        drawText("已救披薩 " + (s.savedpizzas || 0) + "　老爹金幣 " +
          (s.kongcoins || []).filter(function (v) { return v; }).length + "/36", 275, y + 16, 13, col);
      } else drawText("存檔 " + (i + 1) + "　— 新遊戲 —", 275, y, 17, col);
      if (s && !(s.openworld === 1 && s.openlevel === 0)) { // 新槽無刪除鈕（A12-087）
        drawBox(448, y - 16, 52, 32, false);
        drawText("刪除", 474, y, 13, "#ffb3a0");
      }
    }
    drawBox(18, 352, 84, 32, false);
    drawText("← 返回", 60, 368, 13, "#ffe9b0");
    drawBox(110, 352, 422, 32, false);
    drawTextFit(kbShort("jump") + "／點存檔開始　" + kbShort("throw") + "／炸彈鈕刪除　" +
      kbShort("swing") + "／揮鏟鈕返回", 321, 368, 13, "#fff", 410);
    if (G.eraseAsk >= 0) {
      ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(0, 0, W, H);
      drawBox(145, 138, 260, 132, false); // hint 收進確認框不壓槽3（D12-118）
      drawText("確定刪除這個存檔？", 275, 164, 18, "#ffe9b0");
      drawBox(175, 186, 90, 30, G.eraseAsk === 10); drawText("刪除", 220, 201, 15, G.eraseAsk === 10 ? "#5a3200" : "#ffe9b0");
      drawBox(285, 186, 90, 30, G.eraseAsk === 11); drawText("取消", 330, 201, 15, G.eraseAsk === 11 ? "#5a3200" : "#ffe9b0");
      drawTextFit(kbPair("left", "right", "←／→鍵") + "或搖桿選擇，" + kbShort("jump") +
        "／跳躍鈕確認", 275, 238, 12, "#fff", 248);
      drawTextFit(kbShort("swing") + "／揮鏟鈕取消，或直接點刪除／取消",
        275, 256, 11, "#fff", 248);
    }
  }

  function drawInfoPage(frame, title, lines) {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    // titleMC 停幀：howtoplay=94、gameabout=123、controls=137（各幀 DoAction stop）
    var tf = frame === 2 ? 94 : frame === 4 ? 123 : 137;
    drawSpriteAt(4815, frame, 275, 200, { clipPlay: false,
      hide: function (n, id) { return id === 4679; }, // 原幀cx alpha0本不可見，防凍幀黑塊
      childFrame: function (n, id) { return id === 4682 ? tf : null; } });
    patchRect(0, 0, W, 64, "#000");
    drawLogoZh(275, 30, 0.62, "#000000"); // logo 不裁切（D11-122）
    ctx.fillStyle = "#140a04"; ctx.fillRect(55, 64, 440, 288);
    ctx.strokeStyle = "#d8a860"; ctx.lineWidth = 2; ctx.strokeRect(55, 64, 440, 288);
    drawText(title, 275, 90, 24, "#ffd640");
    lines.forEach(function (l, i) { drawTextFit(l, 275, 126 + i * 27, 15, "#fff8e6", 428); });
    drawTextFit("按" + kbShort("swing") + "／" + kbShort("jump") + "，或點畫面／跳躍鈕返回",
      275, 372, 13, "#fff", 430);
  }
  function stepInfo() {
    if (PL_INPUT.pressed("swing") || PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause") ||
        consumeAnyKey(["Shift"])) goto("title"); // 任意鍵返回（A11-023）
  }

  /* ---------- 公寓選關（frame_4 setupLevelSelect 證據） ---------- */
  function doorState(world, level) {
    var s = G.save;
    if (world === 6) return 2;
    if (world === 5 && level > 1) return 2;
    // 狀態4：剛解鎖（beatlevel + unlockworld/level，C114）
    if (s.beatlevel && s.unlockworld === world && s.unlocklevel === level) return 4;
    if (world < s.openworld) return 3;
    if (world === s.openworld) {
      if (level < s.openlevel) return 3;
      if (level === s.openlevel) return 1;
      return 2;
    }
    return 2;
  }
  function upState(world) {
    var s = G.save;
    if (s.beatlevel && s.unlockworld === world && s.unlocklevel === 4) return 4;
    if (world < s.openworld) return 1;
    return 2;
  }
  function downState(world) { return 1; } // 原版 down 全樓1（A11-018）
  function enterApartment(fromTraining) {
    G.aptWorld = Math.min(5, Math.max(1, G.save.world || 1));
    G.aptLevel = Math.max(0, Math.min(G.aptWorld === 5 ? 1 : 4, G.save.level || 0));
    if (G.save.openlevel === 0 && G.save.openworld === 1) { G.aptWorld = 1; G.aptLevel = 0; }
    G.aptPanY = null; G.aptCharX = null; G.aptOnDot = true; G.aptFacing = 4; G.aptWasOnDot = true;
    // A13-131：canEnterLevel 只看 13/32（jump/pause 等效），up/down 不設 gate
    G.aptEnterGate = PL_INPUT.isDown("jump") || PL_INPUT.isDown("pause");
    G.aptDeadT = 0; G.aptUnlockT = 0; G.aptStandT = 0;
    // 狀態4觸發條件（F4 setupLevelSelect）：beatlevel 且 unlock>=open
    // 且 unlockworld<7 才播解鎖動畫，否則清 beatlevel（重打舊關不亮4）
    // 跨樓 unlock=(本樓,4)<open=(下樓,1) 仍保留上樓解鎖動畫（A11-009/C11-191）
    if (G.save.beatlevel && !((G.save.unlockworld >= G.save.openworld &&
        G.save.unlocklevel >= G.save.openlevel && G.save.unlockworld < 7 &&
        G.save.unlockworld > 0) ||
        (G.save.unlocklevel === 4 && G.save.unlockworld === G.save.openworld - 1)))
      G.save.beatlevel = false;
    // 訓練結束路徑原版不播 Hallway（D018）；一般選關播
    if (!fromTraining) music(7);
    goto("apartment");
  }
  function aptDotX(world, level) { // 4925 dot 中心實測（A11-013/014）
    return world === 5 ? [201.5, 362.5][Math.min(1, level)]
      : [110.5, 199.5, 273.5, 348.5, 437.5][level];
  }
  function stepApartment() {
    // 第十輪倒下/解鎖（A003-A015）：死亡回公寓橫躺，957 54幀
    // （f44 papashakeoff、f54 清 chardead）約2.25秒自動起身；
    // 過關解鎖門 4896 58幀（f32 unlockdoor、f38 coin、f58 游標
    // 自動前進+清 beatlevel/unlock）。期間選關輸入全鎖（F4:453-465）。
    if (G.save.chardead) {
      PL_INPUT.clearEdges(); // 期間按壓不保留（原版不呼叫 detectSelectKeys）
      G.aptDeadT++;
      if (G.aptDeadT === 44) snd("papashakeoff", 0.5);
      if (G.aptDeadT >= 54) {
        G.save.chardead = false; saveSlot(); G.aptStandT = 4;
        if (G.trainRetry) { G.trainRetry = false; startLevel(13); }
      }
      return;
    }
    if (G.save.beatlevel) {
      PL_INPUT.clearEdges();
      G.aptUnlockT++;
      if (G.aptUnlockT === 32) snd("unlockdoor", 0.6);
      if (G.aptUnlockT === 38) snd("coin", 0.6);
      if (G.aptUnlockT >= 58) {
        G.save.beatlevel = false;
        G.save.unlockworld = -10; G.save.unlocklevel = -10;
        G.aptLevel = Math.min(G.aptWorld === 5 ? 1 : 4, G.aptLevel + 1);
        saveSlot();
      }
      return;
    }
    if (G.aptStandT > 0) G.aptStandT--;
    var w = G.aptWorld, l = G.aptLevel;
    // 主角以 10px/幀走向 dot、樓層 20px/幀捲動（C116）；移動中不可再移/確認
    var targetPan = (w - 1) * 288;
    if (G.aptPanY === null) G.aptPanY = targetPan;
    var panning = false;
    if (G.aptPanY < targetPan) { G.aptPanY = Math.min(targetPan, G.aptPanY + 20); panning = true; }
    else if (G.aptPanY > targetPan) { G.aptPanY = Math.max(targetPan, G.aptPanY - 20); panning = true; }
    if (G.aptCharX === null) G.aptCharX = aptDotX(w, l);
    var tx = aptDotX(w, l), walking = false;
    if (G.aptCharX < tx) { G.aptCharX = Math.min(tx, G.aptCharX + 10); walking = true; }
    else if (G.aptCharX > tx) { G.aptCharX = Math.max(tx, G.aptCharX - 10); walking = true; }
    var wasOnDot = G.aptOnDot;
    G.aptOnDot = !walking && !panning;
    if (walking) G.aptFacing = tx > G.aptCharX ? 4 : 2; // 站立保留走向（A12-112）
    // A15-078 公寓固定鍵37/39/13/32/38/40 不隨改鍵；觸控追加保留
    var hd = (PL_INPUT.fixedDown(39) || PL_INPUT.isTouchDown("right")) ? 1
      : (PL_INPUT.fixedDown(37) || PL_INPUT.isTouchDown("left")) ? -1 : 0;
    if (!G.aptOnDot) { PL_INPUT.clearEdges(); return; } // 走動中按放確認不佇列（A12-030）
    // 按住連移：到 dot 後方向仍按住立即再移（A12-111），edge 先移
    var arrived = !wasOnDot;
    var aptDirPressed = false;
    if (PL_INPUT.fixedPressed(39) || PL_INPUT.pressed("right") && PL_INPUT.isTouchDown("right") || (arrived && hd > 0)) {
      l = Math.min(w === 5 ? 1 : 4, l + 1); aptDirPressed = true;
    } else if (PL_INPUT.fixedPressed(37) || PL_INPUT.pressed("left") && PL_INPUT.isTouchDown("left") || (arrived && hd < 0)) {
      l = Math.max(0, l - 1); aptDirPressed = true;
    }
    if (l !== G.aptLevel) G.aptFacing = l > G.aptLevel ? 4 : 2;
    // A15-088 邊界 clamp 未移動但方向按住/按下，同幀不確認（moveSelect 語意）
    var aptMoved = l !== G.aptLevel || aptDirPressed || hd !== 0;
    G.aptWorld = w; G.aptLevel = l;
    var jumpPauseDown = PL_INPUT.fixedDown(13) || PL_INPUT.fixedDown(32) ||
      PL_INPUT.isTouchDown("jump") || PL_INPUT.isTouchDown("pause");
    var confirmDown = jumpPauseDown || PL_INPUT.fixedDown(38) ||
      PL_INPUT.fixedDown(40) || PL_INPUT.isTouchDown("up") ||
      PL_INPUT.isTouchDown("down");
    if (G.aptEnterGate && !jumpPauseDown) G.aptEnterGate = false;
    // 確認 isDown+canEnterLevel：按住↑/↓可連續換樓（A13-131），
    // 按住 jump/pause 進門/換樓後須放開才再觸發（A13-132）
    // A14-071 move+confirm 同幀只移動不進房（frame_4 先 moveSelect
    // 設 onLevelDot=false 再查確認）；A14-072 鎖門嘗試不設 gate，
    // gate 只在成功進房/換樓時設，按住確認移回解鎖門到 dot 即進入
    if (!aptMoved && !G.aptEnterGate && (confirmDown || G.aptClickEnter)) {
      var aptClick = G.aptClickEnter;
      G.aptClickEnter = false; // 點門意圖為觸控追加
      var aptEntered = false;
      if (l === 0) {
        if (w === 1) { enterRoom(1, 0); aptEntered = true; }
        else if (downState(w) !== 2) { G.aptWorld = w - 1; G.aptLevel = 4; aptEntered = true; }
      } else if (l === 4) {
        if (upState(w) !== 2 && w < 5) { G.aptWorld = w + 1; G.aptLevel = 0; aptEntered = true; }
      } else if (doorState(w, l) !== 2) { enterRoom(w, l); aptEntered = true; }
      if (aptEntered && (jumpPauseDown || aptClick)) G.aptEnterGate = true;
    }
  }
  function drawApartment() {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    // clip 黑邊修復（D12-008）：416寬精靈外以牆/地色帶填滿全寬，
    // 座標/門位不變，Papa 不被黑邊切半
    var wallCol = ["#e8dcc8", "#d8e0c8", "#e0d0b0", "#d0c0a8", "#c8b8c0"][G.aptWorld - 1] || "#e8dcc8";
    var floorCol2 = ["#c0a888", "#a8b898", "#b8a078", "#a89078", "#988088"][G.aptWorld - 1] || "#c0a888";
    ctx.fillStyle = wallCol; ctx.fillRect(0, 56, W, 184);
    ctx.fillStyle = floorCol2; ctx.fillRect(0, 240, W, 104);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 56, W, 288); ctx.clip();
    var pan = G.aptPanY === null ? (G.aptWorld - 1) * 288 : G.aptPanY;
    ctx.translate(275, 344 + pan);
    PL_ENGINE.drawChar(ctx, 4925, 1, {
      clipPlay: false,
      childFrame: function (name, id) {
        if (id === 4896) return Math.min(58, G.aptUnlockT + 1); // 解鎖門動畫
        if (!name) return null;
        var m = name.match(/^level_(\d)_(\d)$/);
        if (m) return doorState(+m[1], +m[2]);
        m = name.match(/^up_(\d)$/);
        if (m) return upState(+m[1]);
        m = name.match(/^down_(\d)$/);
        if (m) return downState(+m[1]);
        m = name.match(/^door/);
        if (m) return 1; // door_ 保持1，進入時才播開門（C114）
        m = name.match(/^bonus_(\d)_(\d)_(\d)$/);
        if (m) {
          if (+m[1] > 4) return 1; // bonus dot 只設1-4樓
          var idx = (+m[1] - 1) * 9 + (+m[2] - 1) * 3 + (+m[3] - 1);
          return G.save.kongcoins[idx] ? 1 : 2; // 已拿1未拿2（C114）
        }
        return null;
      }
    });
    ctx.restore();
    // HUD floortitle 隨 world（C138）：4932 停1幀、childFrame 設 floortitle
    // 4932 HUD 停1幀（滑入16幀省略明標）；子精靈無 floortitle 命名，
    // 樓層名靠下方中文覆蓋（A044/A045）
    drawSpriteAt(4932, 1, 67, 56, { clipPlay: false });
    // 選關主角走向 dot（C116）；chardead 幀44
    var cx = G.aptCharX === null ? aptDotX(G.aptWorld, G.aptLevel) : G.aptCharX;
    var walking = Math.abs(cx - aptDotX(G.aptWorld, G.aptLevel)) > 0;
    // 素材英文中文化覆蓋：選擇關卡/樓層名/門牌/獎勵標籤/下緣英文
    patchRect(150, 16, 250, 48, "#ffffff");
    outlineText("選擇關卡：", 275, 42, 30, "#d62b1f", "#fff");
    plaque(165, 124, 220, 42, "#f3e9d8"); // 不透明，防 First Floor 鬼影
    drawText("第 " + G.aptWorld + " 樓", 275, 145, 24, "#8a6a4a");
    // 門牌依樓層分流（Z16）：1樓左店面右2樓↑、中間樓左下樓右上樓、
    // 5樓左4樓↓右屋頂；牌面蓋滿原英文牌（Z14）
    if (G.aptWorld === 5) { // 5樓門位移（D11-126）
      plaque(150, 168, 110, 22, "#1a6a3a");
      drawText("4 樓 ↓", 205, 179, 11, "#fff");
      plaque(330, 168, 110, 22, "#1a6a3a");
      drawText("屋頂", 385, 179, 11, "#fff");
    } else {
      plaque(58, 144, 104, 28, "#1a6a3a");
      drawText(G.aptWorld === 1 ? "老爹披薩店" :
        (G.aptWorld - 1) + " 樓 ↓", 110, 158, 10.5, "#fff");
      plaque(400, 144, 104, 28, "#1a6a3a");
      drawText((G.aptWorld + 1) + " 樓 ↑", 452, 158, 11, "#fff");
    }
    // 獎勵牌移到 BONUS 字行整行覆蓋（D12-008/121），金幣 dot 在牌上方
    // 不被遮；5樓無 bonus 不畫獎勵牌（D12-122）；Papa 在牌後繪不被切
    if (G.aptWorld < 5) { // 蓋 BONUS 英文字（第十七輪，地板同色）
      patchRect(148, 288, 30, 14, "#c9b18c"); patchRect(368, 288, 30, 14, "#c9b18c");
    }
    if (G.aptWorld < 5) [185, 365].forEach(function (bx) {
      plaque(bx - 40, 314, 80, 18, "#180c04"); // D15-022 縮寬下移不蓋 dot
      drawText("獎勵", bx, 323, 11, "#ffe9b0");
    });
    patchRect(0, 344, 550, 56, "#f3e9d8"); // D15-022 底部同色系不生硬白條
    var aptFrame = G.save.chardead ? 44
      : G.aptStandT > 0 ? 49 - G.aptStandT // 起身過渡外層45-48（推定等效）
      : (cx < aptDotX(G.aptWorld, G.aptLevel) ? 4 : cx > aptDotX(G.aptWorld, G.aptLevel) ? 2 : (G.aptFacing || 4)); // 站立朝向（A12-112）
    drawSpriteAt(sym("char", 963), aptFrame,
      cx, 300, { clipPlay: false, childFrame: function (n, id) {
        if (n !== "char") return null;
        if (G.save.chardead) return Math.min(54, G.aptDeadT + 1); // 957 起身
        return walking ? 4 + (PL_ENGINE.getTick() % 8) : 1; }, // 走路逐幀4-11（第十六輪修正A11-120：f12空幀goto walking）
        hide: function (n) { return n === "footsplash"; } });
    var label = G.aptLevel === 0 ? (G.aptWorld === 1 ? "1樓 店面（買胡椒炸彈）" : (G.aptWorld - 1) + "樓 下樓")
      : G.aptLevel === 4 ? (G.aptWorld + 1) + "樓 上樓"
      : G.aptWorld + "-" + G.aptLevel + (doorState(G.aptWorld, G.aptLevel) === 2 ? "（未解鎖）" : "");
    drawBox(165, 340, 220, 26, true);
    drawText(label, 275, 353, 16, "#5a3200");
    drawTextFit(kbPair("left", "right", "←／→鍵") + "或搖桿選門　" + kbShort("jump") +
      "／跳躍鈕進入　金幣 " + G.save.points + "　胡椒 " + G.save.pepperbombs,
      275, 382, 12, "#5a3200", 536);
  }

  /* ---------- 房間 / 店面（frame_6 roomMC） ---------- */
  function enterRoom(world, level) {
    G.roomWorld = world; G.roomLevel = level;
    // chooseSelect 只設 world/level 不 flush（A12-090，cheat 不污染槽）
    G.save.world = world; G.save.level = level;
    if (window.PL_AUDIO) PL_AUDIO.startApartmentMusic(world); // S02 房間音樂
    G.buyPending = 0; G.buyCoins = G.save.points; G.buyDone = false; G.roomT = 0; G.buyT = 0;
    G.buyWaitKey = false;
    // roomclip 停幀：store61 / training60 / (w-1)*3+level（C117）；char 幀照 enterRoom 條件
    if (world === 1 && level === 0) G.roomCharFrame = 7;
    else if (!G.save.chardead && !G.save.beatlevel)
      G.roomCharFrame = (world >= G.save.openworld && level >= G.save.openlevel) || (world === 5 && level === 1) ? 1 : 4;
    else if (G.save.beatlevel)
      G.roomCharFrame = (world >= G.save.openworld && level >= G.save.openlevel) ? 2 : 5;
    else G.roomCharFrame = ((world >= G.save.openworld && level >= G.save.openlevel) || (world === 5 && level === 1)) ? 3 : 6;
    goto("room");
  }
  // A13-141：商店 char7 內層 f13 openTrainingPopup 後才可買（觸控鈕同閘門）
  function buyPlus() { if (G.roomT >= 13 && !G.buyDone && G.buyCoins - 10 >= 0) { G.buyPending++; G.buyCoins -= 10; } }
  function buyMinus() { if (G.roomT >= 13 && !G.buyDone && G.buyPending > 0) { G.buyPending--; G.buyCoins += 10; } }
  function finishBuyWait() { // A13-142 結帳後等任意鍵才 char8/9 自動離開
    G.buyWaitKey = false; G.buyT = 0;
    G.roomCharFrame = G.buyPending > 0 ? 8 : 9;
    PL_INPUT.clearEdges(); G.anyKeyBuf = [];
  }
  function doBuy() { // 結帳（店面/訓練結束共用，規則同原版 A100/C118）
    if (G.buyDone) return false;
    G.save.points = G.buyCoins; G.save.pepperbombs += G.buyPending;
    snd("peppersale", 0.5); saveSlot(); G.buyDone = true;
    return true;
  }
  function stepRoom() {
    G.roomT++;
    if (G.roomLevel === 0) { // 店面買胡椒：上+1下-1逐顆可退、無上限、確認結帳（A100/C118）
      if (!G.buyDone) {
        if (G.roomT < 13) { PL_INPUT.clearEdges(); G.anyKeyBuf = []; } // A13-141 f13 前不可買
        else if (PL_INPUT.pressed("up")) buyPlus();
        else if (PL_INPUT.pressed("down")) buyMinus();
        else if (PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause") ||
                 PL_INPUT.pressed("swing") || PL_INPUT.pressed("throw") ||
                 PL_INPUT.pressed("bonus") || PL_INPUT.pressed("left") ||
                 PL_INPUT.pressed("right")) { // 任意鍵結帳（原版）
          // A13-142（取代第十二輪自動離開）：結帳後 textbox2 等任意鍵，
          // 不按鍵停留；按鍵後才 char8/9 自動離開（1449f10 listener）
          if (doBuy()) { G.buyWaitKey = true; G.buyT = 0; PL_INPUT.clearEdges(); G.anyKeyBuf = []; }
        }
      } else if (G.buyWaitKey) {
        var anyBuyKey = consumeAnyKey(["Shift"]);
        var anyBuyPressed = ["jump","pause","swing","throw","bonus","left","right","up","down"]
          .some(function (k) { return PL_INPUT.pressed(k); });
        if (anyBuyKey || anyBuyPressed) finishBuyWait();
      } else {
        // 等鍵後自動離開：bought>0 第20幀 getkeymusic（4958f20）、71幀回公寓；
        // bought=0 第19幀回公寓；按鍵加速跳過為追加明標
        G.buyT++;
        if (G.buyPending > 0 && G.buyT === 20) snd("getkeymusic", 0.5);
        if (PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause") || PL_INPUT.pressed("swing")) {
          if (G.buyPending > 0 && G.buyT < 20) snd("getkeymusic", 0.5);
          enterApartment();
        } else if (G.buyT >= (G.buyPending > 0 ? 71 : 19)) enterApartment();
      }
      return;
    }
    if (PL_INPUT.pressed("swing")) { enterApartment(); return; }
    // A13-140 房間音效幀：char1/4 內層 f13 jump1、f25 portalsound
    // （char4 另 f52 portalsound）；getkeymusic 只屬 char2/5 與商店 bought
    if (G.roomT === 13) snd("jump1", 0.25, "charfx");
    if (G.roomT === 25) snd("portalsound", 1.0);
    if (G.roomCharFrame === 4 && G.roomT === 52) snd("portalsound", 1.0);
    // 原版 char 內層幀腳本自動進關（A11-046/047）：f1 第61幀、f4 第64幀；
    // 手動跳躍提前進入為追加保留
    var autoAt = G.roomCharFrame === 1 ? 61 : G.roomCharFrame === 4 ? 64 : 0;
    if (PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause") ||
        (autoAt && G.roomT >= autoAt)) {
      startLevel((G.roomWorld - 1) * 3 + (G.roomLevel - 1));
    }
  }
  function drawRoom() {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(67, 56, 416, 288); ctx.clip();
    var roomFrame = G.roomLevel === 0 ? 61 : (G.roomWorld - 1) * 3 + G.roomLevel;
    drawSpriteAt(5051, 1, 285, 175, { clipPlay: false,
      childFrame: function (name, id) {
        if (name === "roomclip") return roomFrame;
        // D13-088：4951-4958 內層依 roomT 逐幀（先於 name char 判定，
        // 否則內層被外層幀值凍結在第1幀）
        if (id >= 4951 && id <= 4958) return Math.min(160, G.roomT + 1);
        if (name === "char") return G.roomCharFrame;
        // 房間顧客幀（C003）：((w-1)*3+l)*2-1 / *2
        if (name === "trappedchar1") return ((G.roomWorld - 1) * 3 + G.roomLevel) * 2 - 1;
        if (name === "trappedchar2") return ((G.roomWorld - 1) * 3 + G.roomLevel) * 2;
        return null;
      } });
    ctx.restore();
    if (G.roomLevel === 0) {
      // 招牌/菜單板素材英文覆蓋
      ctx.save(); ctx.beginPath(); ctx.rect(67, 56, 416, 288); ctx.clip(); // 牌不浮出房間框（D11-128）
      plaque(150, 68, 104, 78, "#1a8a4a", "#0f5a30");
      drawText("感謝光臨", 202, 94, 13, "#fff");
      drawText("老爹披薩店", 202, 118, 15, "#ffe9b0");
      plaque(70, 96, 70, 88, "#20402a", "#d8a860"); // 菜單板
      drawText("菜單", 105, 114, 13, "#ffd640");
      drawText("披薩", 105, 134, 11, "#fff");
      drawText("胡椒炸彈", 105, 152, 10, "#fff");
      drawText("10 金幣", 105, 168, 10, "#ffe9b0");
      plaque(70, 60, 60, 24, "#f2c53d");
      drawText("胡椒", 100, 72, 11, "#7a2a00");
      ctx.restore();
      drawBox(85, 262, 380, 104, false);
      drawText("老爹披薩店 — 胡椒炸彈 10 金幣/顆", 275, 284, 17, "#ffd640");
      if (!G.buyDone) {
        drawText("待買 " + G.buyPending + " 顆　剩餘金幣 " + G.buyCoins +
          "　持有胡椒 " + G.save.pepperbombs, 275, 310, 15, "#fff8e6");
        // －/＋/結帳可點按鈕（第八輪手機適配；搖桿上下＋跳躍亦可）
        drawBox(120, 330, 56, 32, false); drawText("－", 148, 346, 18, "#ffe9b0");
        drawBox(186, 330, 56, 32, false); drawText("＋", 214, 346, 18, "#ffe9b0");
        drawBox(252, 330, 150, 32, true);
        drawTextFit("結帳：" + kbShort("jump") + "／跳躍鈕", 327, 346, 15, "#5a3200", 142);
      } else {
        drawText(G.buyPending > 0 ? "買了 " + G.buyPending + " 顆胡椒炸彈！" : "沒有買任何東西。", 275, 310, 16, "#fff8e6");
        drawBox(195, 330, 160, 32, true);
        drawTextFit(G.buyWaitKey ? "按任意鍵／按鈕繼續"
          : "返回公寓：" + kbShort("jump") + "／跳躍鈕", 275, 346, 15, "#5a3200", 152);
      }
    } else {
      var L = (window.PL_LEVELS || [])[(G.roomWorld - 1) * 3 + (G.roomLevel - 1)];
      drawBox(105, 282, 340, 78, false);
      drawText(G.roomWorld + "-" + G.roomLevel + " " + levelNameZh(L), 275, 306, 17, "#ffd640");
      drawTextFit(kbShort("jump") + "／跳躍鈕進入關卡　" + kbShort("swing") +
        "／揮鏟鈕返回公寓", 275, 334, 14, "#fff", 328);
      drawBox(18, 352, 84, 32, false);
      drawText("← 返回", 60, 368, 13, "#ffe9b0");
    }
  }

  /* ---------- 關卡建立 ---------- */
  function tileAttr(id) { return (window.PL_TILES || [])[id] || null; }
  function tileAt(tx, ty) {
    var L = G.level;
    if (!L || ty < 0 || ty >= L.mapHeight || tx < 0 || tx >= L.mapWidth) return null;
    return L.map[ty][tx];
  }
  var solidForChar = false; // goal 平台只擋 char/bomb 下落（B133）
  function isSolid(tx, ty) {
    if (G.collisionTiles[tx + "," + ty]) return true; // collision 敵人實心格（B013）
    if (solidForChar && G.goal && G.goalPhase === 0 && G.goal.solidSet &&
        G.goal.solidSet[tx + "," + ty]) return true; // goal platform 可站
    if (G.moving) for (var mi = 0; mi < G.moving.length; mi++) {
      var mm = G.moving[mi];
      if (mm.donut && !mm.falling &&
          Math.floor(mm.x / TILE) === tx && Math.floor(mm.y / TILE) === ty)
        return true; // donut 格實心（waittrigger 時，B126）
    }
    var id = tileAt(tx, ty);
    if (id === null) return true;
    var a = tileAttr(id);
    if (!a) return false;
    if (a.cloud || a.ladder || a.rope) return false;
    return !a.walkable;
  }
  var EFFECT_DEPTH = { 734: 510600, 1068: 511001, 387: 650000, 369: 511700, 1144: -1000 };
  // 特效 frame/depth 語意（D12-051~061）：stopFrame=外層停幀（getitems
  // 型別/cheesehit 方向/bombhit），clipPlay=內層逐幀，depth 呼叫端傳入
  function addEffect(id, x, y, frames, frame, opts) {
    opts = opts || {};
    // B13-148：同名同深度特效取代不疊加（enemyhit attach 同名同深度）
    if (opts.depth != null)
      G.effects = G.effects.filter(function (ef) {
        return !(ef.id === id && ef.depth === opts.depth);
      });
    G.effects.push({ id: id, x: x, y: y, t: 0, frames: frames || 11,
      frame: frame || 1, stopFrame: opts.stopFrame || 0,
      clipPlay: !!opts.clipPlay,
      depth: opts.depth != null ? opts.depth
        : (EFFECT_DEPTH[id] != null ? EFFECT_DEPTH[id] : 650000) });
  }
  function drawEffectsRange(lo, hi) {
    G.effects.forEach(function (ef) {
      if (ef.depth >= lo && ef.depth < hi)
        // D13-063~065：clipPlay 特效內層幀=ef.t+1（依自身壽命，
        // 不用全域 tick 相位）；stopFrame 為外層型別/方向幀
        drawSpriteAt(ef.id, ef.stopFrame || Math.min(ef.frames, ef.t + 1),
          ef.x, ef.y, { clipPlay: false,
            childFrame: ef.clipPlay ? function () {
              return Math.min(ef.frames, ef.t + 1);
            } : undefined });
    });
  }
  function changeConveyors() { G.conveyorDir1 *= -1; G.conveyorDir2 *= -1; G.conveyorDir = G.conveyorDir2; }
  function conveyorPush(ob) {
    // checkConveyor：中心 sauce 優先；左/右角 conveyor 觸發、方向取中心格（B11-101/103）
    var a = tileAttr(tileAt(Math.floor(ob.x / TILE), Math.floor(ob.y / TILE)));
    if (a && a.sauce) {
      if (a.saucex) collideMove(ob, a.saucex * (a.speed || 3), 0);
      if (a.saucey) collideMove(ob, 0, a.saucey * (a.speed || 3));
      return;
    }
    // C13-116/128/140/151：checkConveyor 以 body tile（ob.ytile=
    // floor(y/32)）左右角觸發；輸送帶格為 walkable 疊層、腳下為
    // conveyoranim/cloud，以 feet tile 判定永不觸發（站帶 dx=0 根因）
    var ty = Math.floor(ob.y / TILE);
    var leftA = tileAttr(tileAt(Math.floor((ob.x - (ob.width || 14)) / TILE), ty));
    var rightA = tileAttr(tileAt(Math.floor((ob.x + (ob.width || 14)) / TILE), ty));
    var feetA = tileAttr(tileAt(Math.floor(ob.x / TILE), ty));
    if ((leftA && leftA.conveyor) || (rightA && rightA.conveyor) ||
        (feetA && feetA.conveyor)) {
      // 方向只取中心格 conveyorx，不 fallback 角格（B12-099）
      var cx = feetA && feetA.conveyorx;
      if (cx) collideMove(ob, 5 * (cx === 1 ? G.conveyorDir1 : G.conveyorDir2), 0);
    }
  }
  // B13-119 checkMoving 角落幾何：左右角 x±width 落入平台 x±half
  // （type1/2/9 half32、donut half16；char±47/敵±46/盒±33、
  // donut 盒±17/敵±30/char±31）＋lasty+height<=平台頂＋feet 在頂~頂+32
  function movingCornerHit(ob, m) {
    var half = m.donut ? 16 : 32, w = ob.width || 14;
    return (ob.x - w >= m.x - half && ob.x - w <= m.x + half) ||
           (ob.x + w >= m.x - half && ob.x + w <= m.x + half);
  }
  function platformGroundY(ob) { // moving/goal 平台承載（B11-084/119/136）
    var best = Infinity, feet = ob.y + (ob.height || 14);
    G.moving.forEach(function (m) {
      if (m.donut && m.falling) return;
      if (movingCornerHit(ob, m) && feet >= m.y && feet <= m.y + 32 &&
          (ob.lastFeet == null || ob.lastFeet <= m.y - Math.min(0, m.dy || 0)))
        best = Math.min(best, m.y);
    });
    if (G.goal && G.goalPhase === 0) G.goal.tiles.forEach(function (t) {
      if ([2,4,6,8,12,17,22,27].indexOf(t.type) >= 0 &&
          ob.x > t.x * TILE - 16 && ob.x < (t.x + 1) * TILE + 16 &&
          feet >= t.y * TILE - 20 && feet <= t.y * TILE + 24)
        best = Math.min(best, t.y * TILE);
    });
    return best;
  }
  function isCloud(tx, ty) { var a = tileAttr(tileAt(tx, ty)); return !!(a && a.cloud); }
  function slopeAt(tx, ty) { var a = tileAttr(tileAt(tx, ty)); return a && a.slope ? a.slope : 0; }

  function startLevel(index) {
    var L = (window.PL_LEVELS || [])[index];
    if (!L) return;
    G.level = L; G.levelIndex = index;
    G.training = index === 13;
    G.boss = index === 12;
    if (!G.save) G.save = newSave();
    if (!G.training && !G.boss) { G.save.world = L.world; G.save.level = L.level; }
    G.points = G.save.points; G.pepperbombs = G.save.pepperbombs;
    G.coinsAtStart = G.points;
    G.carrying = 0; G.numpizzas = 0; G.totalpizzas = L.pizzaMonsters.length;
    G.boxes = []; G.bullets = []; G.bombs = []; G.boulders = []; G.effects = []; G.collisionTiles = {}; G.goal = null; G.paused = false; G.dboy = null; G.popup = 0; G.trainingEnd = 0;
    G.goalPhase = 0; G.goalT = 0; G.deadT = 0; G.bonusShow = 0; G.signT = 0;
    G.conveyorDir1 = -1; G.conveyorDir2 = 1; G.conveyorDir = 1; G.pauseAccum = 0; G.startTick = PL_ENGINE.getTick();
    G.stageDur = G.boss ? 317 : 71; // 名卡內層幀數（A12-128/129）
    G.levelNameT = G.stageDur; G.stagePhase = 1; G.stageT = 0; G.bossEnterT = G.boss ? 71 : -1;
    G.whichHurt = 1; G.canPressBonus = true; // 每關重置（A12-085/131）
    G.char = {
      x: L.startPoint.x * TILE + 16, y: (L.startPoint.y + 1) * TILE - 14,
      width: 15, height: 14, health: 5, maxhealth: 5, facing: 1, frame: 4,
      jump: true, jumpspeed: 0, jumpstart: -26, gravity: 2, shortjump: -16, // 出生 fall jump=true（A15-022/025）
      duck: false, climb: false, rope: false, glide: false, cheesed: false, cheesePress: 0,
      swing: false, swinging: false, swingT: 0, toss: false, tossing: false, tossT: 0,
      running: false, runspeed: 6, runTimer: 0, runDir: 0, skidT: 0, skidDir: 0,
      hurtT: 0, onGround: false, onSlope: false, pickupT: 0, pickupNum: 0, walkT: 0, whichJump: 1,
      duckSlideSpeed: 0, dead: false, walkSkidT: 0, walkSkidDir: 0, skidSpeed: 0,
      ropeDir: 1, duckT: 0, standupT: 0, cheeseAnim: 2, cheeseCanJump: true, cheeseQueued: 0, bossEndT: 0, animT: 0
    };
    G.enemies = L.enemies.map(function (e, i) { return makeEnemy(e, i); });
    G.pmonsters = L.pizzaMonsters.map(function (p, i) {
      var proto = (window.PL_ENEMIES || {})["PMonsterp" + p.type] || {};
      return { type: p.type, x: p.x * TILE + 16, y: (p.y + 1) * TILE - 15, width: 15, height: 15,
        dir: proto.xMove || 1, xMove: proto.xMove || 1, yMove: 0, speed: proto.speed || 2,
        walkable: !!proto.walkable, spittable: proto.spittable !== false, duckable: !!proto.duckable,
        shootspeed: proto.shootspeed || 2000, walk: false, walkT: 0,
        spitT: -99999, spitting: 0, // lastshot=0：首次 onScreen 即可吐（B11-056）
        hit: false, hitT: 0, ducking: false, duckT: 0, id: i, bosscontrol: false, animT: 0 };
    });
    if (G.boss && G.pmonsters.length >= 2) {
      // pmcontrol=1 指蹲下者 pmonster1（右側7型）；左側8型先吐（B149 死鎖修正）
      G.pmonsters[1].bosscontrol = true; G.pmonsters[1].ducking = true; G.pmonsters[1].spittable = false;
      G.sarge = { x: Math.floor(L.mapWidth / 2) * TILE + 16, y: Math.floor(L.mapHeight / 2) * TILE + 16,
        width: 15, height: 15, health: 7, dir: -1, xMove: -1, yMove: 0, facing: -1, speed: 3,
        jump: false, jumpspeed: 0, gravity: 2, jumpstart: -22, cheesed: false, cheeseT: 0,
        duck: false, duckT: 0, dead: false, hit: false, toss: false, tossT: 0, turn: false, turnT: 0,
        throwT: 0, jumpT: 0, jumpDelay: 24 * 25, pmcontrol: 1, frame: 2, animT: 0 };
      // bossenter 延至關卡名卡第71幀（D080/B163），由 stepGame 計時
    } else G.sarge = null;
    G.items = L.items.map(function (it) { return { type: it.type, x: it.x, y: it.y, taken: false }; });
    (L.kongCoins || []).forEach(function (kc, i) {
      var idx = (L.world - 1) * 9 + (L.level - 1) * 3 + i;
      if (!G.save.kongcoins[idx]) G.items.push({ type: 6, x: kc.x, y: kc.y, taken: false, kongIndex: idx });
    });
    G.moving = (L.movingTiles || []).map(function (m) {
      var proto = (window.PL_ENEMIES || {})["MovingTilep" + m.type] || {};
      // type1 起點 min(x1,x2)/min(y1,y2) dir=1（B11-091）；type2 waittrigger
      // 起點 (x1,y1)，垂直先下沉一幀（B11-093，sinkT）
      var sx = m.type === 1 ? Math.min(m.x1, m.x2) : m.x1;
      var sy = m.type === 1 ? Math.min(m.y1, m.y2) : m.y1;
      return { type: m.type, x1: m.x1, x2: m.x2, y1: m.y1, y2: m.y2,
        x: sx * TILE + 16, y: sy * TILE, t: 0, dir: 1, falling: false, vy: 0, waitT: 0,
        sinkT: (m.type === 2 && m.y1 !== m.y2) ? 1 : 0, donutT: 0, animT: 0, standing: false,
        waitable: !!proto.waitable, waittrigger: !!proto.waittrigger, donut: !!proto.donut,
        fakedonut: !!proto.fakedonut, springboard: !!proto.springboard, dx: 0, dy: 0, frame: m.type };
    });
    G.goal = L.goalTiles && L.goalTiles.length ? {
      tiles: L.goalTiles, pulleys: L.goalPulleys || [], dy: 0, cageDy: 0, solidSet: {} } : null;
    if (G.goal) G.goal.tiles.forEach(function (t) {
      if ([2,4,6,8,12,17,22,27].indexOf(t.type) >= 0) G.goal.solidSet[t.x + "," + t.y] = true;
    });
    G.trapped = (L.trappedChars || []).map(function (t, i) {
      var frame = G.training ? (i === 0 ? 60 : 44) :
        ((L.world - 1) * 3 + L.level) * 2 - i;
      return { x: t.x * TILE + 16, y: t.y * TILE + 16, frame: Math.max(1, Math.min(60, frame)) };
    });
    // intoBox 作用於公寓音樂、轉場結束才切關卡音樂（D11-023）
    G.pendingMusic = G.training ? 1 : Math.min(5, L.world || 1);
    G.irisType = G.roomCharFrame || 1;
    snd("portalsound_fallout", 1.0); // 進關（D021/D106）
    goto("game");
  }
  function makeEnemy(e, i) {
    // 根因修正 B001：查表鍵 'Enemyp'+type，旗標複製到實例（不可共用 proto）
    var proto = ((window.PL_ENEMIES || {})["Enemyp" + e.type]) || {};
    var en = { type: e.type, proto: proto, id: i, gone: false, hit: false, animT: 0, hitT: 0 };
    Object.keys(proto).forEach(function (k) { en[k] = proto[k]; });
    en.width = proto.width || 14; en.height = proto.height || 14;
    en.x = e.x * TILE + 16; en.y = (e.y + 1) * TILE - en.height;
    en.xtile0 = e.x; en.ytile0 = e.y;
    en.dir = en.xMove || 0;
    if (en.bushjumper) { en.xMove = 0; en.yMove = 0; } // buildMap 改0（B052）
    if (en.crawler) { // plat 依生成位置判定（buildMap 順序 bottom/top/right/left）
      if (isSolid(e.x, e.y + 1)) { en.plat = "bottom"; en.xMove = 1; en.yMove = 0; }
      else if (isSolid(e.x, e.y - 1)) { en.plat = "top"; en.xMove = -1; en.yMove = 0; }
      else if (isSolid(e.x + 1, e.y)) { en.plat = "right"; en.xMove = 0; en.yMove = -1; }
      else if (isSolid(e.x - 1, e.y)) { en.plat = "left"; en.xMove = 0; en.yMove = 1; }
      else { en.plat = "bottom"; en.xMove = 1; en.yMove = 0; }
    }
    en.speed = proto.speed || 2;
    // B13-007：Enemyp7 proto jump=true/jumpspeed=2 出生保留，首幀下沉落地
    en.jumpspeed = proto.jumpspeed != null ? proto.jumpspeed : 0;
    en.jump = !!proto.jump;
    en.hitVy = proto.jumpstart || -12; en.jumpstart0 = proto.jumpstart || -12;
    en.pauseT = Math.floor(Math.random() * 25) + 1;
    if (en.jumppause) en.jumppause = Math.floor(Math.random() * 25) + 1;
    en.objectSpeed = 0; en.alreadyhit = false; en.cornerT = 0;
    if (e.boundX != null || e.boundY != null) { // boundaries B003
      en.boundaries = true;
      en.minx = Math.min(e.x, e.boundX != null ? e.boundX : e.x);
      en.maxx = Math.max(e.x, e.boundX != null ? e.boundX : e.x);
      en.miny = Math.min(e.y, e.boundY != null ? e.boundY : e.y);
      en.maxy = Math.max(e.y, e.boundY != null ? e.boundY : e.y);
    }
    if (en.collision) G.collisionTiles[e.x + "," + e.y] = true;
    return en;
  }

  /* ---------- 遊戲邏輯（24Hz，數值依 EVIDENCE.md） ---------- */
  function groundYAt(x, y) { // 回傳腳下地面 y（tile 頂），無地面回 Infinity
    var tx = Math.floor(x / TILE), ty = Math.floor((y + 15) / TILE);
    for (var yy = ty; yy < ty + 3; yy++) {
      if (isSolid(tx, yy) || isCloud(tx, yy)) return yy * TILE;
      var sl = slopeAt(tx, yy);
      if (sl) {
        var frac = (x - tx * TILE) / TILE;
        return yy * TILE + (sl > 0 ? (1 - frac) * TILE : frac * TILE);
      }
    }
    return Infinity;
  }
  function collideMove(ob, dx, dy) {
    // 水平
    if (dx) {
      var nx = ob.x + dx;
      var edgeX = dx > 0 ? nx + ob.width : nx - ob.width;
      var tx = Math.floor(edgeX / TILE);
      var top = Math.floor((ob.y - ob.height * (ob.duck ? 1 : 3) + 4) / TILE);
      var bot = Math.floor((ob.y + ob.height - 2) / TILE);
      var blocked = false;
      for (var ty = top; ty <= bot; ty++) if (isSolid(tx, ty)) { blocked = true; break; }
      if (!blocked) ob.x = nx;
      else ob.x = dx > 0 ? tx * TILE - ob.width - 0.01 : (tx + 1) * TILE + ob.width + 0.01;
      ob.hitWall = blocked;
      if (blocked && ob.skidT) { ob.skidT = 0; ob.skidSpeed = 0; } // runskid 撞牆清（A12-039）
    }
    if (dy) {
      var ny = ob.y + dy;
      if (dy > 0) {
        var gy = groundYAt(ob.x, ny);
        if (ny + ob.height >= gy) { ob.y = gy - ob.height; ob.landed = true; }
        else { ob.y = ny; ob.landed = false; }
      } else {
        var hy = ny - ob.height * (ob.duck ? 1 : 3);
        var htx = Math.floor(ob.x / TILE), hty = Math.floor(hy / TILE);
        if (isSolid(htx, hty)) { ob.y = (hty + 1) * TILE + ob.height * (ob.duck ? 1 : 3); ob.hitHead = true; }
        else { ob.y = ny; ob.hitHead = false; }
      }
    }
  }
  function hurtChar(noLose) {
    var c = G.char;
    if (G.cheatMenu.invincible) return; // 指定追加無敵：不受傷不閃爍不擊退不掉盒
    if (c.hurtT > 0 || c.dead || G.goalPhase === 2) return; // goal期炸彈可傷（A12-075）
    if (!G.cheatMenu.infiniteLife) c.health--; // 指定追加生命無限：血量不減、死亡不扣命（閃爍/掉盒照原版）
    else if (c.health < 1) c.health = 1;
    // 第十四輪閃爍修復：原版 flickerHurt 為 30ms setInterval×30 牆鐘
    // （frame_5:6005/6028），致死分支不啟動 interval（B14-012）
    c.hurtT = c.health > 0 ? 22 : 0; c.hurtStart = performance.now();
    snd("papahurt" + G.whichHurt, 0.15); // 交替音量15（A109/D099）
    G.whichHurt = G.whichHurt === 1 ? 2 : 1;
    if (!noLose) losePizzas();
    if (c.health <= 0) {
      c.dead = true; G.deadT = 0;
      stopMusic(); sndTrack1("papadying", 0.75); snd("papadyingvoice", 0.25); // D035/D098 先停音樂
    }
  }
  function dropPizzas() {
    if (!G.carrying) return;
    // 整疊放下為 1 個 number=carrying 盒（A127）
    G.boxes.push({ x: G.char.x, y: G.char.y, vx: 0, vy: 0, speed: 3, settled: false, number: G.carrying }); // fall() 落地（B11-133）；speed=proto3（B13-138）
    G.carrying = 0; updatePizzaCount();
  }
  function losePizzas() {
    // 每盒 mydirx=random(3)-1、speed=random(3)+1、jumpstart=-8-random(8)（A108）
    for (var i = 0; i < G.carrying; i++) {
      var loseDir = Math.floor(Math.random() * 3) - 1;
      var loseSpd = Math.floor(Math.random() * 3) + 1; // speed 保存供 slope 滑速（B13-138）
      G.boxes.push({ x: G.char.x, y: G.char.y, number: 1, // 出生y=char.y（B12-112）
        vx: loseDir * loseSpd, speed: loseSpd,
        vy: -8 - Math.floor(Math.random() * 8), settled: false });
    }
    G.carrying = 0; updatePizzaCount();
  }
  function updatePizzaCount() {
    G.numpizzas = G.carrying + G.boxes.length +
      G.pmonsters.filter(function (p) { return !p.hit; }).length * 0; // tally 顯示抱著+已變盒
    G.numpizzas = G.carrying;
  }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }

  function stepChar() {
    solidForChar = true;
    try { stepCharInner(); } finally { solidForChar = false; }
  }
  function stepCharInner() {
    var c = G.char, L = G.level;
    c.animT++;
    if (c.footsplashT > 0) c.footsplashT--;
    c.skidAnimT = c.skidT > 0 ? (c.skidAnimT || 0) + 1 : 0;
    if (c.dead) {
      G.deadT++;
      if (G.deadT > 56) exitLevel(false); // 內層955 56幀後 irisOut（A061）
      return;
    }
    if (G.goalPhase === 2) { updateCharFrame(); return; } // bossScript 吸附在 stepGame
    var left = PL_INPUT.isDown("left"), right = PL_INPUT.isDown("right");
    var up = PL_INPUT.isDown("up"), down = PL_INPUT.isDown("down");
    var jumpDown = PL_INPUT.isDown("jump");
    var tx = Math.floor(c.x / TILE), ty = Math.floor(c.y / TILE);
    var tileHere = tileAttr(tileAt(tx, ty)), tileBelow = tileAttr(tileAt(tx, ty + 1));
    // A15-046 梯繩入口 AS2 三格幾何：checkUp=head(y-42-speed)/feet 格、
    // checkDown=feet+speed 格（speed=6）
    function attrAtPx(px, py) { return tileAttr(tileAt(Math.floor(px / TILE), Math.floor(py / TILE))); }
    var headAttr = attrAtPx(c.x, c.y - 42 - 6);
    var feetAttr = attrAtPx(c.x, c.y + c.height - 1);
    var belowAttr = attrAtPx(c.x, c.y + c.height + 6);
    var checkUpLadder = !!((headAttr && headAttr.ladder) || (feetAttr && feetAttr.ladder));
    var checkDownLadder = !!(belowAttr && belowAttr.ladder);
    var checkUpRope = !!((headAttr && headAttr.rope) || (feetAttr && feetAttr.rope));
    var checkDownRope = !!(belowAttr && belowAttr.rope);
    var onLadder = checkUpLadder || checkDownLadder;
    var onRope = checkUpRope || checkDownRope;

    if (c.cheesed) {
      // 915 三段動畫：3 次脫困+自動跳（A118 裁決）；短按 edge 佇列保留
      if (PL_INPUT.pressed("jump")) c.cheeseQueued = Math.min(3, (c.cheeseQueued || 0) + 1);
      if (c.cheeseAnim > 2 && c.cheeseAnim !== 9 && c.cheeseAnim !== 16) {
        c.cheeseAnim++;
        if (c.cheeseAnim >= 20) {
          c.cheesed = false; c.cheesePress = 0; c.cheeseAnim = 2; c.cheeseQueued = 0;
          c.jump = true; c.jumpspeed = c.jumpstart; c.onGround = false; c.rope = false;
        }
      } else if ((jumpDown && c.cheeseCanJump) || c.cheeseQueued > 0) {
        if (c.cheeseQueued > 0) c.cheeseQueued--;
        c.cheeseCanJump = !jumpDown; c.cheesePress++;
        c.cheeseAnim = c.cheeseAnim <= 2 ? 3 : c.cheeseAnim === 9 ? 10 : 17;
      }
      if (!jumpDown) c.cheeseCanJump = true;
      // pickup 入帳照常（A12-062）；繩上滑繩不套重力（A12-064）
      if (c.pickupT > 0) { c.pickupT--;
        if (c.pickupT === 0) { G.carrying += c.pickupNum; c.pickupNum = 0; updatePizzaCount(); } }
      // A14-017 walkskid 在 cheesed 中仍推動（原版條件無 cheesed 排除）
      if (!(left || right) && c.walkSkidT > 0 && !c.jump) {
        collideMove(c, c.walkSkidDir * 3, 0); c.walkSkidT--;
      }
      conveyorPush(c); // cheesed 亦被推動（A12-054）
      if (c.rope) { c.x = tx * TILE + 16; if (checkDownRope || checkUpRope) c.y += 1; else c.rope = false; } // A15-049
      else applyGravity(c);
      updateCharFrame();
      return;
    }

    // 撿盒鎖定 8 幀：禁移動/攻擊，允許跳（A12-009），結束入帳
    if (c.pickupT > 0) {
      c.pickupT--;
      if (c.pickupT === 0) { G.carrying += c.pickupNum; c.pickupNum = 0; updatePizzaCount(); }
      if (jumpDown && !c.jump) { // A15-022 入口只看 !jump
        c.jump = true; c.jumpspeed = c.jumpstart; c.onGround = false;
        snd("jump" + c.whichJump, 0.25); c.whichJump = c.whichJump === 1 ? 2 : 1;
      }
      conveyorPush(c);
      applyGravity(c); updateCharFrame(); return;
    }

    // 跳躍先於揮/丟（A12-001/002 detectKeys 順序）；swinging/tossing
    // 期間旗標未清擋跳（A12-006）
    if (jumpDown && !c.jump && !c.duck && !c.swing && !c.toss &&
        !c.swinging && !c.tossing) { // A15-022 無 onGround 要求（fall 路徑皆設 jump）
      var slopeTy = Math.floor((c.y + c.height + 2) / TILE);
      if (slopeAt(tx, slopeTy)) {
        var gyS = groundYAt(c.x, c.y);
        if (gyS !== Infinity) c.y = gyS - c.height;
      }
      c.jump = true; c.jumpspeed = c.jumpstart; c.climb = false; c.rope = false; c.onGround = false;
      c.skidT = 0; c.walkSkidT = 0; c.gravity = 2;
      snd("jump" + c.whichJump, 0.25); c.whichJump = c.whichJump === 1 ? 2 : 1;
    }
    if (!jumpDown && c.jump && c.jumpspeed < c.shortjump && c.gravity === 2) c.jumpspeed = c.shortjump;

    // 揮鏟 / 丟彈蓄勢與釋放（A15-028 tossing 中不可揮，toss 旗標至 f11 才清）
    if (PL_INPUT.isDown("swing") && !c.swing && !c.swinging && !c.duck && !c.climb && !c.rope && !c.toss && !c.tossing) {
      c.swing = true; c.swingT = 0; snd("paddlepull", 0.15); dropPizzas(); c.glide = false;
      c.running = false; c.runTimer = 0; c.skidT = 0; c.walkSkidT = 0;
    }
    if (!PL_INPUT.isDown("swing") && c.swing) {
      c.swing = false; c.swinging = true; c.swingT = 0; snd("paddleswing", 0.15);
    }
    if (PL_INPUT.isDown("throw") && !c.toss && !c.tossing && !c.swing && !c.swinging && !c.duck && !c.climb && !c.rope && G.pepperbombs > 0) {
      c.toss = true; c.tossT = 0; snd("paddlepull", 0.15); dropPizzas(); c.glide = false;
      c.running = false; c.skidT = 0; c.walkSkidT = 0; // A14-014 toss 保留 keydown timer/runspeed
    }
    if (!PL_INPUT.isDown("throw") && c.toss) {
      c.toss = false; c.tossing = true; c.tossT = 0; snd("paddleswing", 0.15);
      G.pepperbombs--; // 放開即扣（A085）；生成在內層幀5（A086）
    }
    if (c.swing) c.swingT++;
    if (c.toss) c.tossT++;
    if (c.swinging) {
      c.swingT++;
      if (c.swingT >= 3 && c.swingT <= 6) swingHit(); // swingcontact 內層7-11（A11-075）
      if (c.swingT >= 7) { c.swinging = false;
        G.enemies.forEach(function (e) { if (e.conveyorswitch) { e.alreadyhit = false; e.hit = false; } });
      }
    }
    if (c.tossing) {
      c.tossT++;
      if (c.tossT === 1) // 內層幀5 生成（A086/A087）
        G.bombs.push({ x: c.x + c.facing * 15, y: c.y - 14, vx: c.facing * 7, vy: -14,
          width: 10, height: 10, bounced: false, fromBoss: false });
      if (c.tossT >= 7) c.tossing = false; // 內層幀11結束
    }

    // 撿盒獨立判定：空中下落按↓亦撿（A12-023/061），蓄勢/揮動中不撿（A12-008）
    var nearBox = null, nearPm = null;
    // A13-089：原版迴圈 break 取第一個符合者（非最後匹配者）
    G.boxes.forEach(function (b) {
      if (!nearBox && Math.abs(b.x - c.x) < 20 &&
          Math.floor(b.y / TILE) === Math.floor(c.y / TILE)) nearBox = b;
    });
    G.pmonsters.forEach(function (pm) {
      if (!nearPm && pm.hit && Math.abs(pm.x - c.x) < 20 &&
          Math.floor(pm.y / TILE) === Math.floor(c.y / TILE)) nearPm = pm;
    });
    var nearBoxDown = down && (nearBox || nearPm);
    if (down && (nearPm || nearBox) && !c.duck && !c.swing && !c.toss && !c.swinging &&
        !c.tossing && !c.climb && !c.rope) { // A15-040 duck 中不撿
      c.pickupNum = 0;
      if (nearPm) { G.pmonsters.splice(G.pmonsters.indexOf(nearPm), 1); c.pickupNum += 1; }
      if (nearBox) { G.boxes.splice(G.boxes.indexOf(nearBox), 1); c.pickupNum += nearBox.number || 1; }
      c.pickupT = 8;
      updateCharFrame(); return;
    }

    // 爬梯 / 爬繩：空中可抓（A12-043/044），梯上↑優先（A12-015），
    // 梯/繩上左右改朝向（A12-019），拾道具（A12-072/073）
    if (((up && checkUpLadder) || (down && checkDownLadder && !nearBoxDown)) &&
        !c.swing && !c.toss &&
        !c.swinging && !c.tossing && !c.duck && !c.cheesed) { // A14-015/A15-046
      if (!c.climb) { c.jump = false; c.jumpspeed = 0; }
      c.climb = true; c.rope = false;
    }
    if (((up && checkUpRope) || (down && checkDownRope && !nearBoxDown)) &&
        !c.swing && !c.toss && !c.climb &&
        !c.swinging && !c.tossing && !c.duck && !c.cheesed) { // A14-015/A15-046
      if (!c.rope) { c.jump = false; c.jumpspeed = 0; dropPizzas(); c.walkSkidT = 0; }
      c.rope = true; c.climb = false;
    }
    if (c.climb) {
      if (left || right) c.facing = right ? 1 : -1;
      if (up || down || (!(left || right) && !(c.walkSkidT > 0))) c.x = tx * TILE + 16;
      if (up) c.y -= 6; else if (down) c.y += 6;
      if (up && !checkUpLadder) { // laddertop：站上梯頂地面（A15-046）
        var gyT = groundYAt(c.x, c.y);
        if (gyT !== Infinity) c.y = gyT - c.height;
        c.climb = false; c.onGround = true;
      }
      if (!onLadder && !up) c.climb = false;
      if (left || right) {
        // A13-082：四角 walkable 時水平移動且保留 climb（原版 moveChar），
        // 不淨空只轉向；離梯判定次幀
        var dirL = right ? 1 : -1;
        var sideTx = Math.floor((c.x + dirL * (c.width + 2)) / TILE);
        var clearSide = !isSolid(sideTx, Math.floor((c.y - c.height * 3 + 4) / TILE)) &&
                        !isSolid(sideTx, Math.floor(c.y / TILE));
        if (clearSide && c.climb) collideMove(c, dirL * 6, 0);
      }
      if (c.climb) c.onGround = false;
      // A14-017 walkskid 在 climb 中仍推動（原版條件無 climb 排除）
      if (!(left || right) && c.walkSkidT > 0 && !c.jump) {
        collideMove(c, c.walkSkidDir * 3, 0); c.walkSkidT--;
      }
      conveyorPush(c); findItems();
      updateCharFrame(); return;
    }
    if (c.rope) {
      if (left || right) c.facing = right ? 1 : -1;
      c.x = tx * TILE + 16;
      // 繩端邊界（A12-048）+ A15-049 無鍵滑繩僅上下繩格成立才 +1
      if (up) { if (checkUpRope) c.y -= 6; c.ropeDir = -1; }
      else if (down) { if (checkDownRope || (feetAttr && feetAttr.rope)) c.y += 12; c.ropeDir = 1; }
      else if (checkDownRope || checkUpRope) { c.y += 1; c.ropeDir = 1; }
      else c.rope = false;
      conveyorPush(c);
      if (up || down) findItems(); // A13-085：滑繩（無鍵）不拾道具
      updateCharFrame(); return;
    }

    // 蹲：蓄勢中按↓取消揮/丟進 duck（A12-007），丟蓄勢取消不扣胡椒
    var wasDuck = c.duck;
    // A15-053 duck 入口 jumpspeed>0 且（!jump 或 moving/goal 平台）
    var onPlatDuck = platformGroundY(c) !== Infinity;
    if (down && (c.jumpspeed > 0 || onPlatDuck) && (!c.jump || onPlatDuck)) {
      if (!c.duck) {
        c.swing = false; c.toss = false; c.swinging = false; c.tossing = false; c.skidT = 0; c.walkSkidT = 0; // A14-035
      }
      c.duck = true; if (G.carrying) dropPizzas();
    } else if (wasDuck) {
      var headTy = Math.floor((c.y - c.height * 3) / TILE);
      var clear = !isSolid(Math.floor((c.x - 15) / TILE), headTy) &&
                  !isSolid(Math.floor((c.x + 15) / TILE), headTy);
      if (clear) { c.standupT++; if (c.standupT >= 3) { c.duck = false; c.standupT = 0; } }
      else c.standupT = 0;
    } else c.duck = false;
    // A14-011 主角斜坡蹲滑不存在：duckSlide 全域唯一呼叫點為
    // moveBoxes 對盒子（frame_5:5696），主角 duck 只 duckChar 且
    // duckslidespeed=0；刪除前輪自創滑移段（盒子斜坡滑速不動）
    if (c.duck) c.duckT++;
    else { c.duckT = 0; c.duckSlideSpeed = 0; }

    // A14-012/013 計時重置：duck runspeed=ob.speed=6、swing 蓄勢
    // speed=2 故 runspeed=2、glide/cheesed speed=6（frame_5:949-977）
    if (c.swing) { c.running = false; c.runspeed = 2; c.runTimer = 0; }
    else if (c.glide || c.cheesed) { c.running = false; c.runspeed = 6; c.runTimer = 0; }
    if (c.duck) { c.running = false; c.runTimer = 0; c.runspeed = 6; }

    // 水平移動與跑步（runskid 按住反向滑行衰減 A12-038；跑速第14幀
    // A12-031；running 空中續增 A12-033；walkskid 速度 A12-035）
    var speed = (c.swing || c.toss) && !c.jump ? 2 : 6;
    var dir = right ? 1 : left ? -1 : 0; // 左右同按右優先（else if）
    if (c.swinging || c.tossing) dir = 0;
    if (dir && !c.duck) {
      c.walkSkidT = 0;
      if (!(c.swing || c.toss) || c.jump) c.facing = dir;
      if (c.running && c.runDir !== dir && !c.jump && !c.skidT) {
        c.skidSpeed = c.runspeed; c.skidDir = c.runDir; c.skidT = 99;
        c.running = false; c.runTimer = 0; c.runspeed = 6;
      }
      if (c.skidT > 0 && dir === -c.skidDir && c.onGround) {
        c.skidSpeed--; // A15-010 先遞減後移動，距離 (r-1)+...+1
        if (c.skidSpeed <= 0) c.skidT = 0;
        else collideMove(c, c.skidDir * c.skidSpeed, 0);
        c.walkT++;
      } else {
        if (c.skidT > 0 && dir === c.skidDir) c.skidT = 0;
        if (c.onGround && !c.jump) {
          c.runTimer++;
          if (c.runTimer > 13) { c.running = true; c.runDir = dir; }
        }
        // swing/toss 地面蓄勢為 strafing，速度恆 speed=2（frame_5:908-922）
        // A15-008 先以舊 runspeed 移動、後 +1（running 觸發幀先以6移動）
        var sp = (c.swing || c.toss) && !c.jump ? speed
          : c.running && c.runDir === dir ? c.runspeed : speed;
        collideMove(c, dir * sp, 0);
        if (c.running && c.runDir === dir && !((c.swing || c.toss) && !c.jump))
          c.runspeed = Math.min(12, c.runspeed + (c.onGround || c.jump ? 1 : 0));
        c.walkT++;
      }
    } else {
      if (!(left || right) && c.walkT > 0 && c.onGround && !c.duck && c.walkSkidT === 0 && !c.skidT) {
        c.walkSkidT = 5; c.walkSkidDir = c.facing; // 200ms≈5幀（A011）
      }
      c.walkT = 0;
      // A14-016 runskid 放開反向鍵後改走 walkskid 向新朝向滑
      // （frame_5:925-940），不再向舊方向滑完整段
      if (!(left || right) && c.skidT > 0 && c.onGround && !c.jump) {
        c.skidT = 0; c.skidSpeed = 0; c.running = false;
        c.walkSkidT = 5; c.walkSkidDir = c.facing;
      }
      // A14-014 tossing/swinging 期間 dir 強制0但方向鍵仍按住，
      // keydown timer 不重置（原版只在放開方向鍵時重置）
      if (!c.jump && !(left || right)) { c.runTimer = 0; c.running = false;
        c.runspeed = (c.swing || c.toss) ? 2 : 6; } // 蓄勢 speed=2
      if (c.skidT > 0 && c.onGround) {
        c.skidSpeed--; // A15-010 先遞減後移動
        if (c.skidSpeed <= 0) c.skidT = 0;
        else collideMove(c, c.skidDir * c.skidSpeed, 0);
      } else if (c.walkSkidT > 0 && c.onGround && !c.duck) {
        collideMove(c, c.walkSkidDir * ((c.swing || c.toss) ? 1 : 3), 0); c.walkSkidT--;
      }
    }
    if (c.jump && !c.running) c.runTimer = 0;

    conveyorPush(c); // 醬汁/輸送帶（C053/C077）
    applyGravity(c);

    // 移動平台承載（checkMovingTiles 幾何：橫向±47、lasty 防下方吸附；
    // 載人四角判定擋牆/天花板脫離；donut 16幀延遲；spring cheesed 不承載）
    G.moving.forEach(function (m) {
      if (m.springboard && c.cheesed) return;
      var feet = c.y + c.height;
      var onIt = movingCornerHit(c, m) && feet >= m.y - 14 && feet <= m.y + 32 &&
        c.jumpspeed >= 0 && (c.lastFeet == null || c.lastFeet <= m.y + 14); // B13-119 角落幾何
      if (onIt) {
        if (m.waitable && m.type === 2) m.waittrigger = false;
        var nx2 = c.x + (m.dx || 0);
        var wallTx = Math.floor((nx2 + Math.sign(m.dx || 0) * c.width) / TILE);
        var blocked = (m.dx && (isSolid(wallTx, Math.floor(c.y / TILE)) ||
          isSolid(wallTx, Math.floor((c.y - c.height * 3 + 4) / TILE)))) ||
          (m.dy < 0 && isSolid(Math.floor(c.x / TILE),
            Math.floor((m.y - c.height * 4) / TILE)));
        if (!blocked) {
          c.x = nx2; c.y = m.y - c.height; c.onGround = true; c.jump = false; c.jumpspeed = 0;
        } // 擋住則脫離平台（不 snap）
        if (m.donut && !m.fakedonut && !m.falling && !m.donutT) m.donutT = 1; // timeline 續計（B11-095）
        if (m.springboard) m.springT = 6;
        if (m.springboard && !c.cheesed) {
          if (!c.springjump) snd("jump1", 0.25);
          c.springjump = true;
          c.jump = true; c.jumpspeed = -31; c.gravity = 1; c.onGround = false;
        }
      }
    });
    c.lastFeet = c.y + c.height;
    if (c.onGround) c.springjump = false;
    if (c.onGround && c.gravity !== 2 && c.jumpspeed === 0) c.gravity = 2;

    // 掉出地圖：原版無掉落死亡碼，移除自創死亡（A038）；僅夾回地圖底避免無限下落（追加保護揭露）
    if (c.y > L.mapHeight * TILE + 60) c.y = L.mapHeight * TILE + 60;

    findItems();
    checkGoal();
    updateCharFrame();
  }
  function applyGravity(c) {
    var wasGround = c.onGround;
    if (c.jump || !c.onGround) {
      if (c.jumpspeed > 0) c.gravity = 2; // 彈簧下落段 gravity 回2（A112）
      // 先加後移（A018/B009），上限18
      c.jumpspeed = Math.min(18, c.jumpspeed + c.gravity);
      var vy = c.jumpspeed;
      var wasGlide = c.glide;
      c.glide = false;
      var headLadder = tileAttr(tileAt(Math.floor(c.x / TILE),
        Math.floor((c.y - c.height * 3) / TILE)));
      // A13-060：已 glide 中撿盒入帳不清 glide，抱盒續滑（入口才查 carrying）
      if (c.jump && c.jumpspeed > 0 && PL_INPUT.isDown("jump") &&
          (!G.carrying || wasGlide) &&
          !(headLadder && headLadder.ladder) && // 梯子上方不滑翔（A11-084）
          !c.swing && !c.toss && !c.climb && !c.rope && !c.duck && !c.cheesed) {
        vy = 2; c.glide = true; c.swinging = false; c.tossing = false; // glide 清 swinging/tossing（A12-040）
        if (!c.glideSnd) { snd("hatglider", 0.25); c.glideSnd = true; }
      } else c.glideSnd = false;
      collideMove(c, 0, vy);
      if (c.hitHead && c.jumpspeed < 0) c.jumpspeed = 0;
      if (c.landed && vy > 0) {
        c.onGround = true; c.jump = false; c.jumpspeed = vy; c.glide = false; c.gravity = 2; // 落地保留正 jumpspeed（A15-053 duck 條件）
        if (!wasGround) {
          var under = tileAttr(tileAt(Math.floor(c.x / TILE), Math.floor((c.y + 16) / TILE)));
          c.footsplashT = 6; c.footsplashSauce = !!(under && under.sauce); // A11-128
          snd(under && under.sauce ? "saucesplat" : "jumpland", 0.25); // D095/D107
        }
      } else c.onGround = false;
    } else {
      var gy = groundYAt(c.x, c.y);
      if (gy === Infinity || gy - (c.y + c.height) > 20) { c.onGround = false; c.jump = true; c.jumpspeed = 0; }
      else c.y = gy - c.height;
    }
  }
  function updateCharFrame() {
    var c = G.char, L = c.facing < 0;
    if (G.goalPhase === 1) c.frame = G.carrying ? (L ? 19 : 20) : (L ? 2 : 4); // A11-110
    else if (G.goalPhase === 2) c.frame = L ? 47 : 48; // Boss結局（A062）
    else if (c.dead) c.frame = L ? 42 : 43;
    else if (c.cheesed) c.frame = c.jump ? (L ? 26 : 27) : (L ? 13 : 14);
    else if (c.climb) c.frame = G.carrying ? 23 : 8;
    else if (c.rope) c.frame = c.ropeDir < 0 ? 45 : 46;
    else if (c.swing || c.swinging) c.frame = c.jump ? (L ? 28 : 29) : (L ? 9 : 10);
    else if (c.toss || c.tossing) c.frame = c.jump ? (L ? 34 : 35) : (L ? 32 : 33);
    else if (c.duck) c.frame = L ? 11 : 12;
    else if (c.pickupT > 0) c.frame = L ? 15 : 16;
    else if (c.skidT > 0 && !c.jump) c.frame = G.carrying ? (L ? 41 : 40) : (L ? 39 : 38); // A11-123
    else if (G.carrying) { // 抱盒滑翔顯示抱盒落幀 21/22（A13-060）
      // A13-050 apex jumpspeed=0 維持跳升幀（原版無 diry=0 分支）
      if (c.jump) c.frame = c.jumpspeed <= 0 ? (L ? 19 : 20) : (L ? 21 : 22);
      else if (c.running) c.frame = L ? 36 : 37;
      else c.frame = L ? 17 : 18;
    }
    else if (c.glide) c.frame = L ? 24 : 25;
    else if (c.jump) c.frame = c.jumpspeed <= 0 ? (L ? 1 : 5) : (L ? 6 : 7); // apex A13-050
    else if (c.skidT > 0) c.frame = G.carrying ? (L ? 41 : 40) : (L ? 39 : 38);
    else if (PL_INPUT.isDown("left") || PL_INPUT.isDown("right"))
      c.frame = c.running ? (L ? 30 : 31) : (L ? 2 : 4);
    else c.frame = L ? 2 : 4;
  }
  function charInnerFrame(name, id) {
    var c = G.char;
    if (name === "footsplash") { // 861 醬汁/落地/skid（A11-127~129）
      if (c.footsplashT > 0) return c.footsplashSauce ? 6 : 7;
      if (c.skidT > 0) return c.facing < 0 ? 11 : 12;
      var underF = tileAttr(tileAt(Math.floor(c.x / TILE), Math.floor((c.y + 16) / TILE)));
      if (underF && underF.sauce && (PL_INPUT.isDown("left") || PL_INPUT.isDown("right")))
        return c.running ? (c.facing < 0 ? 5 : 4) : (c.facing < 0 ? 3 : 2);
      return 1;
    }
    if (name === "frontfoot" || name === "backfoot") { // strafe/skid 腳幀（A064）
      if (c.walkSkidT > 0) return 2;
      if ((c.swing || c.toss) && !c.jump) {
        var dir = (PL_INPUT.isDown("right") ? 1 : 0) - (PL_INPUT.isDown("left") ? 1 : 0);
        return dir === 0 ? 1 : dir === c.facing ? 2 : 3;
      }
      return 1;
    }
    if (name !== "char") return null;
    switch (id) {
      case 871: return (PL_INPUT.isDown("left") || PL_INPUT.isDown("right")) && !c.duck
        ? 4 + (c.walkT % 8) : (c.walkSkidT > 0 ? 2 : 1); // 走4-11逐幀（第十六輪：f12空幀+gotoAndStop("walking")/play，原版永不顯示，%9每9tick消失1幀=走路閃爍根因）
      case 899: case 932: return c.swing ? Math.min(4, c.swingT + 1) : 4 + c.swingT; // 蓄1-4停、揮5-11
      case 937: case 938: return c.toss ? Math.min(4, c.tossT + 1) : 4 + c.tossT;
      case 902: return c.duck ? Math.min(4, c.duckT) : 4 + c.standupT; // holding停4、起身5-7
      case 915: return c.cheeseAnim;
      case 931: return c.onGround ? 2 : 1;
      case 920: case 921: return Math.min(7, Math.max(1, 9 - c.pickupT)); // f8空幀觸發幀不顯示（第十六輪同類）
      case 883: case 925: return (PL_INPUT.isDown("up") || PL_INPUT.isDown("down"))
        ? 1 + (c.animT % 8) : 1; // 爬梯逐幀（A11-124）
      case 955: return Math.min(56, G.deadT + 1);
      case 962: return Math.min(55, c.bossEndT + 1);
      case 922: case 933: case 939: // 抱盒走/跑4-11/站1（第十六輪修正A11-121：f12空幀goto walking）
        return (PL_INPUT.isDown("left") || PL_INPUT.isDown("right")) && !c.jump
          ? 4 + (c.walkT % 8) : 1;
      case 940: case 941: return Math.min(12, 1 + (c.skidAnimT || 0)); // skid 停12（A11-122）
      case 830: case 923: return 4 + (c.animT % 8); // 跳循環4-11（第十六輪：f12空幀gotoAndPlay(4)）
      case 876: case 924: case 928: return 5 + (c.animT % 4); // 落/滑翔5-8（第十六輪：f9空幀gotoAndPlay(5)）
      case 960: return 2 + (c.animT % 13); // 繩上2-14（第十六輪：f15空幀gotoAndPlay(2)）
      case 961: return 3 + (c.animT % 4); // 3-6（第十六輪：f7空幀gotoAndPlay(3)）
      default: return timelineFrame(id, c.animT);
    }
  }
  function distY(ob) { // ydist 修正：敵y-(char.y-height)，蹲下用 char.y（B005）
    var c = G.char, dy = ob.y - (c.duck ? c.y : c.y - c.height), dx = ob.x - c.x;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function hitEnemy(e, vol, keepCollision) {
    if (e.hit && !e.object) { e.hit = true; return; } // 已hit不重播（B11-115/120）
    e.hitT = 0;
    // B13-014：objectable 未變 object 前照常飛出（fly 排除只留 object/
    // conveyorswitch）；已是 object 才只設 hit 不飛
    if (e.object) {
      e.hit = true;
      addEffect(sym("enemyhit", 734), e.x, e.y, 11, 1, { depth: 510600 + Math.min(99, e.id || 0) }); // D12-060
      snd("hitenemy", vol == null ? 0.3 : vol);
      return;
    }
    e.hit = true; e.hitVy = e.jumpstart != null ? e.jumpstart : -12;
    if (e.collision) { if (!keepCollision) delete G.collisionTiles[Math.floor(e.x / TILE) + "," + Math.floor(e.y / TILE)]; e.collision = false; } // B15-131 object 路徑不清 collision 格
    addEffect(sym("enemyhit", 734), e.x, e.y, 11, 1, { depth: 510600 + Math.min(99, e.id || 0) }); // D12-060
    snd("hitenemy", vol == null ? 0.3 : vol);
  }
  function swingHit() {
    var c = G.char;
    G.enemies.forEach(function (e) {
      if (e.gone) return;
      if (e.spikes || e.sign || e.nonhittable) return;
      if (distY(e) >= e.width + c.width + 28) return;
      if (e.x === c.x) return; // B13-147：swing 嚴格左右，同 x 不命中
      var side = e.x < c.x ? -1 : 1;
      if (side !== c.facing) return;
      if (e.conveyorswitch) {
        // hitdir 方向限定 + alreadyhit 防重複（A078/B057）：facing left 需 hitdir1、right 需 -1
        var need = c.facing < 0 ? 1 : -1;
        if (e.hitdir === need && !e.alreadyhit) {
          e.hit = true; e.alreadyhit = true; e.hitdir *= -1;
          changeConveyors(); snd("hitenemy", 0.3);
          addEffect(sym("enemyhit", 734), e.x, e.y, 11, 1, { depth: 510600 + Math.min(99, e.id || 0) }); // D12-060
        }
        return;
      }
      if (e.hit && !e.object) return; // 接觸窗去重（A11-075）
      if (e.object || e.objectable) {
        if (e.objectable && !e.object) { e.speed = e.objectspeed || 9; e.object = true; }
        // B13-148：object 已 hit 且滾動方向與 facing 相同不重播音效/特效
        var replayObj = !e.hit || e.xMove === -c.facing;
        e.hit = true; e.xMove = c.facing; e.yMove = 0; e.dir = c.facing;
        if (replayObj) {
          snd("hitenemy", 0.3); addEffect(sym("enemyhit", 734), e.x, e.y, 11, 1, { depth: 510600 + Math.min(99, e.id || 0) });
        }
      } else hitEnemy(e);
    });
    // 打回 bullet/boulder 在 stepProjectiles swinging 期間逐幀判定（B166/B173）
    if (G.sarge && G.sarge.cheesed && !G.sarge.hit && distY(G.sarge) < 70 &&
        (c.facing > 0 ? G.sarge.x > c.x : G.sarge.x < c.x)) hitSarge(); // 嚴格左右（B11-074）
  }
  function findItems() {
    var c = G.char, ctx2 = Math.floor(c.x / TILE), cty = Math.floor(c.y / TILE);
    G.items.forEach(function (it, itIdx) {
      if (it.taken) return;
      if (it.x === ctx2 && (it.y === cty || it.y === cty - 1)) { // 只查兩格（A150）
        it.taken = true;
        // D13-065：型別1-4 內層13幀、型別6/7 內層31幀播滿
        addEffect(sym("getitems", 1068), it.x * TILE + 16, it.y * TILE + 16,
          it.type >= 6 ? 31 : 13, it.type,
          { stopFrame: it.type, clipPlay: true, depth: (it.type === 6 ? 514001 : 511001) + itIdx }); // B15-150 Kong getitems 514001
        if (it.type === 1) { G.points += 1; snd("coin", 0.6); }
        else if (it.type === 2) { G.points += 10; snd("coin", 0.6); }
        else if (it.type === 3) { G.pepperbombs += 1; snd("getpepper", 0.6); }
        else if (it.type === 4) { if (c.health < c.maxhealth) c.health++; snd("getheart", 0.6); }
        else if (it.type === 5) { /* A15-096 訓練觸發改 x 範圍預觸發（stepGame） */ }
        else if (it.type === 6) {
          G.save.kongcoins[it.kongIndex] = 1; snd("getheart", 0.6); saveSlot();
          G.bonusShow = 56; G.canPressBonus = false; // Kong 路徑56幀（A12-132）
        }
      }
    });
    // 告示牌（訓練教學；sign 旗標修復後觸發 B012）
    G.enemies.forEach(function (e) {
      if (e.sign && trainingSignText(e.type) && Math.abs(e.x - c.x) < 40 && Math.abs(e.y - c.y) < 60) {
        G.signText = signTextFor(e.type); G.signT = 90;
      }
    });
  }
  function checkGoal() {
    if (!G.goal || G.goalPhase || G.boss) return;
    var c = G.char;
    if (G.carrying !== G.totalpizzas || G.totalpizzas === 0) return;
    // checkGoalTiles：diry!=-1、lasty、feet 在格高內、左右角在格內（B11-085）
    if (c.jump && c.jumpspeed < 0) return;
    var feet = c.y + c.height;
    var onPlat = G.goal.tiles.some(function (t) {
      return [2,4,6,8].indexOf(t.type) >= 0 &&
        feet >= t.y * TILE && feet <= t.y * TILE + 32 &&
        (c.lastFeet == null || c.lastFeet <= t.y * TILE + 32) &&
        c.x - c.width >= t.x * TILE - 32 && c.x + c.width <= (t.x + 1) * TILE + 32 &&
        c.x > t.x * TILE - 16 && c.x < (t.x + 1) * TILE + 16;
    });
    if (onPlat && (c.onGround || c.jumpspeed >= 0)) {
      G.goalPhase = 1; G.goalT = 0; stopMusic(); sndTrack1("beatlevel", 1.0); // D036
      // goalScript 清狀態旗標（A122）
      c.jump = false; c.swing = false; c.swinging = false; c.duck = false;
      c.cheesed = false; c.glide = false; c.pickupT = 0;
    }
  }

  function onScreen(ob) {
    // checkOnScreen tile 化 + 地圖邊緣中心修正（B004）
    var c = G.char, ctx2 = Math.floor(c.x / TILE), cty = Math.floor(c.y / TILE);
    var etx = Math.floor(ob.x / TILE), ety = Math.floor(ob.y / TILE);
    var right = ctx2 + 10, left = ctx2 - 10, top = cty - 8, bot = cty + 8;
    if (ctx2 < 6) { right = 14; left = -2; }
    else if (ctx2 > G.level.mapWidth - 7) { left = G.level.mapWidth - 13; right = G.level.mapWidth - 1; }
    return etx < right && etx > left && ety < bot && ety > top;
  }
  function enemyGravity(e) {
    // 先加速後移、上限18、落地事件（B009）；spring 上升 gravity1 下落回2
    if (e.jumpspeed > 0 && e.gravity === 1) e.gravity = (e.proto && e.proto.gravity) || 2;
    e.jumpspeed = Math.min(18, e.jumpspeed + (e.gravity || 2));
    e.y += e.jumpspeed;
    var gy = Math.min(groundYAt(e.x, e.y), platformGroundY(e));
    if (e.jumpspeed > 0 && e.y + e.height >= gy) {
      e.y = gy - e.height; e.jump = false; e.jumpspeed = 0;
      if (e.bushjumper && !e.hiding) { e.bushjumper = false; e.jumpstart = -12; e.xMove = G.char.x > e.x ? 1 : -1; }
      if (!e.hit && e.chaser && e.chasing) { e.spearing = true; e.spearT = 0; } // 先靜止持矛
      if (!e.hit && e.poker && e.poking) e.spearing = true;
      return true;
    }
    return false;
  }
  function stepEnemies() {
    var c = G.char;
    G.enemies.forEach(function (e) {
      if (e.gone) return;
      if (e.conveyorswitch && !c.swinging) { e.hit = false; e.alreadyhit = false; }
      e.animT++;
      if (e.hit) e.hitT = (e.hitT || 0) + 1;
      if (e.cornerT > 0) e.cornerT--;
      if (!onScreen(e)) return; // 畫面外凍結含 hit 飛出（B004）
      // hit 飛出無豁免：spikes/sign/harmless/foreground/immobile 皆飛（B11-015~045）
      if (e.hit && !e.object && !e.conveyorswitch) { // B13-014 objectable 飛出
        e.y += e.hitVy; e.hitVy += 3; e.x += (e.x < c.x ? -5 : 5);
        if (!onScreen(e)) e.gone = true;
        return;
      }
      if (e.foreground && !e.hit) return;
      var etx = Math.floor(e.x / TILE), ety = Math.floor(e.y / TILE);
      var ctx2 = Math.floor(c.x / TILE), cty = Math.floor(c.y / TILE);

      if (e.crawler) {
        if (e.plat !== "bottom" && ctx2 === etx && cty > ety && e.fallercrawler) {
          e.plat = "bottom"; e.xMove = c.x < e.x ? -1 : 1; e.yMove = 0;
          e.crawler = false; e.jump = true; e.jumpspeed = 0;
        } else {
          // 四面爬行：沿 plat 面移動，面消失轉角、牆擋轉面（B055）
          var nx = e.x + e.xMove * e.speed, ny = e.y + e.yMove * e.speed;
          var ntx = Math.floor(nx / TILE), nty = Math.floor(ny / TILE);
          var faceSolid = e.plat === "bottom" ? (isSolid(ntx, nty + 1) || isCloud(ntx, nty + 1) || slopeAt(ntx, nty + 1))
            : e.plat === "top" ? isSolid(ntx, nty - 1)
            : e.plat === "left" ? isSolid(ntx - 1, nty) : isSolid(ntx + 1, nty);
          var wall = isSolid(Math.floor((nx + e.xMove * e.width) / TILE), Math.floor((ny + e.yMove * e.height) / TILE)) &&
                     !(e.plat === "bottom" && e.yMove === 0 && slopeAt(ntx, nty + 1));
          if (faceSolid && !wall) { e.x = nx; e.y = ny; }
          else if (!faceSolid) { // 轉角繞到相鄰面＋snap 座標（enemyBrain 公式）
            e.cornerT = 28; // corner 內層468 28幀（B11-021）
            var ctxT = Math.floor(e.x / TILE), ctyT = Math.floor(e.y / TILE);
            if (e.plat === "bottom") {
              e.plat = e.xMove < 0 ? "right" : "left"; e.yMove = 1; e.xMove = 0;
              e.y = (ctyT + 1) * TILE + 1; e.x = ctxT * TILE + e.width;
            } else if (e.plat === "top") {
              e.plat = e.xMove < 0 ? "right" : "left"; e.yMove = -1; e.xMove = 0;
              e.y = (ctyT - 1) * TILE + e.height + (e.height - 1); e.x = ctxT * TILE + e.width;
            } else if (e.plat === "right") {
              e.plat = e.yMove < 0 ? "bottom" : "top"; e.xMove = 1; e.yMove = 0;
              e.x = (ctxT + 1) * TILE + 1; e.y = ctyT * TILE + e.height;
            } else {
              e.plat = e.yMove < 0 ? "bottom" : "top"; e.xMove = -1; e.yMove = 0;
              e.x = (ctxT - 1) * TILE + e.width + (e.width - 1); e.y = ctyT * TILE + e.height;
            }
            e.x += e.xMove * e.speed; e.y += e.yMove * e.speed; // B13-021 轉角同幀續移
          } else { // 撞牆轉面
            e.cornerT = 28; // corner 內層468 28幀（B11-021）
            if (e.plat === "bottom") { e.plat = e.xMove > 0 ? "right" : "left"; e.yMove = -1; e.xMove = 0; }
            else if (e.plat === "top") { e.plat = e.xMove > 0 ? "right" : "left"; e.yMove = 1; e.xMove = 0; }
            else if (e.plat === "left") { e.plat = e.yMove < 0 ? "top" : "bottom"; e.xMove = 1; e.yMove = 0; }
            else { e.plat = e.yMove < 0 ? "top" : "bottom"; e.xMove = -1; e.yMove = 0; }
            e.x += e.xMove * e.speed; e.y += e.yMove * e.speed; // B13-021 同幀續移
          }
        }
      } else if (e.laddercrawler) {
        // B13-008：未來角翻向、x 不吸附（conveyor 推離後不回中）
        var futY = e.y + e.yMove * e.speed;
        var upA = tileAttr(tileAt(etx, Math.floor((futY - e.height) / TILE)));
        var dnA = tileAttr(tileAt(etx, Math.floor((futY + e.height) / TILE)));
        if (e.yMove < 0 && !(upA && upA.ladder)) e.yMove = 1;
        else if (e.yMove > 0 && !(dnA && dnA.ladder)) e.yMove = -1;
        e.y += e.yMove * e.speed;
      } else if (e.bushjumper && e.hiding && !e.jump) {
        if (Math.abs(ctx2 - etx) <= 2 && Math.abs(cty - ety) <= 3) {
          e.hiding = false; e.jump = true; e.jumpspeed = e.jumpstart; // -24
          if (e.leaves) addEffect(sym("boosher_leaves", 1144), e.x, e.y - 20, 11, 1, { depth: -1000 + (e.id || 0) }); // D12-055/058
        }
      } else if (e.xMove === 0 && !e.object || e.flying) {
        if (e.boundaries) {
          var leftX = Math.floor((e.x - e.width) / TILE), rightX = Math.floor((e.x + e.width) / TILE);
          var upY = Math.floor((e.y - e.height) / TILE), downY = Math.floor((e.y + e.height) / TILE);
          if (e.minx > leftX && e.xMove !== 0) e.xMove = 1;
          else if (e.maxx < rightX && e.xMove !== 0) e.xMove = -1;
          if (e.miny > upY || e.maxy < downY) e.yMove = -e.yMove;
        }
        if (!e.immobile) {
          var fx = e.x + e.xMove * e.speed, fy = e.y + e.yMove * e.speed;
          if (isSolid(Math.floor((fx + e.xMove * e.width) / TILE), Math.floor(fy / TILE)) && e.xMove) e.xMove *= -1;
          else if (isSolid(Math.floor(fx / TILE), Math.floor((fy + e.yMove * e.height) / TILE)) && e.yMove) e.yMove *= -1;
          else { e.x = fx; e.y = fy; }
        }
      } else if (!e.immobile) {
        // chaser（B091）
        if (e.chaser) {
          if (e.spearing && !e.running && !e.jump) {
            e.spearT = (e.spearT || 0) + 1;
            if (e.spearT >= 11) e.running = true; // 內層1114幀11才 running
          }
          var sight = Math.abs(ctx2 - etx) <= 4 && Math.abs(cty - ety) <= 3 &&
            ((e.xMove === 1 && c.x > e.x) || (e.xMove === -1 && c.x < e.x));
          var runSight = Math.abs(cty - ety) <= 3 &&
            ((e.xMove === 1 && (c.x > e.x || Math.abs(ctx2 - etx) <= 2)) ||
             (e.xMove === -1 && (c.x < e.x || Math.abs(ctx2 - etx) <= 2)));
          if (!e.chasing && sight && !e.jump && !e.runskidding) {
            e.chasing = true; e.jump = true; e.jumpspeed = e.jumpstart;
          } else if (e.chasing && !runSight && !e.jump) {
            e.spearing = false; e.runskidding = true; e.runskidspeed = 12;
            e.running = false; e.chasing = false;
            e._lostSightDouble = true; // B13-039 失去視線額外 moveChar 一次
          }
          if (e.running && e.runspeed < e.runmaxspeed && !e.runskidding) e.runspeed++;
          if (e.runskidding && e.runskidspeed === 0) { e.xMove = -e.xMove; e.runskidding = false; } // 不重置 runspeed
        }
        // poker（B093）
        if (e.poker) {
          var front = e.xMove === 1 ? ctx2 - etx : etx - ctx2;
          var pokeSight = false;
          if (ctx2 === etx - 1 && cty === ety - 2) { pokeSight = true; e.speardir = "up"; }
          else if (front > 0 && front <= 5 && ety - cty <= 1) { pokeSight = true; e.speardir = "front"; }
          else if (ctx2 === etx && ety - cty > 0 && ety - cty <= 4) { pokeSight = true; e.speardir = "up"; }
          if (!e.poking && pokeSight && !e.jump) { e.poking = true; e.pokeT = 0; e.jump = true; e.jumpspeed = e.jumpstart; }
          else if (e.poking && e.spearing) {
            e.pokeT = (e.pokeT || 0) + 1;
            // B13-040/041 兩段結束：離視線立即 spearing=false（矛傷停），
            // 內層1126(front)播至8幀/1128(up)播至6幀才 poking=false
            if (!pokeSight) e.spearing = false;
            if (e.pokeT >= (e.speardir === "up" ? 6 : 8)) e.poking = false;
          } else if (e.poking && !e.jump) {
            // spearing 已停、poking 未結束期間不重矛，計時續行至內層末幀
            e.pokeT = (e.pokeT || 0) + 1;
            if (e.pokeT >= (e.speardir === "up" ? 6 : 8)) e.poking = false;
          }
        }
        if (e.boundaries && !e.chasing) {
          var lX = Math.floor((e.x - e.width) / TILE), rX = Math.floor((e.x + e.width) / TILE);
          if (e.minx > lX && e.xMove !== 0) e.xMove = 1;
          else if (e.maxx < rX && e.xMove !== 0) e.xMove = -1;
        }
        // B13-039 runskid 先遞減後移：序列 11,10,…（moveChar runskidspeed--）
        var skidSp = e.runskidding ? --e.runskidspeed : 0;
        var moveSp = e.object ? e.speed : e.runskidding ? skidSp
          : (e.chaser && e.spearing && !e.running && !e.jump) ? 0
          : (e.chaser && e.running) ? e.runspeed : e.speed;
        if (!(e.poker && !e.walkable)) {
          var mx = e.x + e.xMove * moveSp;
          var aheadTx = Math.floor((mx + e.xMove * e.width) / TILE);
          var footTy = Math.floor((e.y + e.height + 2) / TILE);
          var wallHit = isSolid(aheadTx, Math.floor(e.y / TILE));
          var edge = !isSolid(aheadTx, footTy) && !isCloud(aheadTx, footTy) && !slopeAt(aheadTx, footTy);
          if (wallHit || (edge && !e.fallable && !e.jump)) {
            e.xMove = -e.xMove;
            if (e.chasing && e.running) {
              e.spearing = false; e.runskidding = true; e.runskidspeed = 12;
              e.running = false; e.chasing = false;
            }
          } else {
            e.x = mx;
            if (e._lostSightDouble) e.x += e.xMove * moveSp; // 雙移第二段
          }
        }
        e._lostSightDouble = false;
      }
      e.dir = e.xMove;

      if (!e.immobile) conveyorPush(e);
      if (e.collision) G.collisionTiles[Math.floor(e.x / TILE) + "," + Math.floor(e.y / TILE)] = true;

      // 滾動物體撞敵/清 colobject（B039；B15-130 靜止重疊亦 hit 無 xMove 條件）
      if (e.object && e.hit) {
        var otx = Math.floor(e.x / TILE), oty = Math.floor(e.y / TILE);
        if (e.xMove !== 0) {
          // 未來位置前方上下角 colobject（B12-129 enemyBrain:3929-3962）
          var ftx = Math.floor((e.x + e.speed * e.xMove + e.xMove * e.width) / TILE);
          delete G.collisionTiles[ftx + "," + oty];
          delete G.collisionTiles[ftx + "," + (oty - 1)];
        }
        G.enemies.forEach(function (o) {
          if (o !== e && Math.floor(o.x / TILE) === otx && Math.floor(o.y / TILE) === oty) {
            if (o.hit) return; // 只處理 !hit（B11-131）
            if (o.object) { o.hit = true; o.hitT = 0; o.xMove = e.xMove; e.xMove = -e.xMove; snd("hitenemy", 0.5); }
            else hitEnemy(o, 0.5, true); // B15-131 object 路徑不清 collision 格
          }
        });
      }

      // 跳躍類（jumprandom 5%、jumppause 25幀、jumpable 落地即跳+35%換向）
      if (e.jumprandom) e.jumpable = !e.jump && Math.floor(Math.random() * 20) > 18;
      else if (e.jumppause != null && e.jumppausedelay) {
        if (e.jumppause < e.jumppausedelay) { e.jumppause++; e.jumpable = false; }
        else { e.jumpable = true; e.jumppause = 1; }
      }
      if (e.jumpable && !e.jump && !e.chaser && !e.poker && !e.immobile && !e.flying && !e.crawler && !e.laddercrawler) {
        e.jumpskip = -(e.jumpskip || 1);
        e.jumpspeed = e.jumpstart;
        if (e.jumpchangedir && Math.floor(Math.random() * 20) > 12) e.xMove = -e.xMove;
        e.jump = true;
      }
      if ((e.jump || (!grounded(e) && !e.immobile && !e.flying && !e.crawler && !e.laddercrawler &&
           !(e.bushjumper && e.hiding))) && !e.flying) {
        if (!e.jump) { e.jump = true; e.jumpspeed = 0; } // fall()
        enemyGravity(e);
      } else if (!e.immobile && !e.flying && !e.crawler && !e.laddercrawler) {
        var gy2 = groundYAt(e.x, e.y);
        if (gy2 !== Infinity && Math.abs(e.y + e.height - gy2) < 20) e.y = gy2 - e.height;
      }

      triggerMoving(e, false); // donut/spring/waitable 敵人資格（B12-086/088/089）
      // 接觸傷害（B005：y-14、豁免 harmless/hiding/靜止object；矛傷 +50/+35）
      var hurtDist = e.width + c.width;
      var spear = false;
      if (e.spearing) {
        var extra = e.sword ? 35 : 50, dxs = Math.abs(e.x - c.x), dys = Math.abs(e.y - (c.duck ? c.y : c.y - c.height));
        if (e.speardir === "front" && ((e.xMove === 1 && c.x > e.x) || (e.xMove === -1 && c.x < e.x)) &&
            dxs < hurtDist + extra && dys < hurtDist) spear = true;
        if (e.speardir === "up" && c.y < e.y && dys < hurtDist + extra && dxs < hurtDist) spear = true;
      }
      // B13-147：swing 窗內 contact 為 else-if 不評估（錯向/spikes 亦然）
      var swingWindow = c.swinging && c.swingT >= 3 && c.swingT <= 6 &&
        distY(e) < e.width + c.width + 28;
      if (!swingWindow && (distY(e) < hurtDist || spear) && !c.dead && !e.harmless &&
          (!e.hit || e.object) && (!e.object || e.xMove !== 0 || e.yMove !== 0) &&
          (!e.bushjumper || e.jump || !e.hiding)) hurtChar();
      e.lastFeet = e.y + e.height; // B13-119 lasty 供次幀 checkMoving
    });
  }
  function grounded(ob) {
    var gy = groundYAt(ob.x, ob.y);
    return gy !== Infinity && Math.abs(ob.y + ob.height - gy) < 6;
  }
  function stepPMonsters() {
    var c = G.char;
    G.pmonsters.forEach(function (p) {
      p.animT++;
      if (p.hit) { p.hitT++; return; }
      if (p.ducking) {
        p.duckT++;
        // duck 動畫12幀；frame6 非bosscontrol random>980 才起身（B126）
        if (p.duckT === 6 && !p.bosscontrol && Math.floor(Math.random() * 1000) <= 980) p.duckT = 5;
        if (p.duckT >= 12 && !p.bosscontrol) { p.ducking = false; p.duckT = 0; }
        if (dist(c, p) < p.width + c.width) hurtChar();
        return;
      }
      if (p.spitting > 0) {
        p.spitting--;
        var total = (p.type >= 7) ? 16 : 13;
        if (total - p.spitting === 8) { // 子精靈第8幀生成
          p.spitT = PL_ENGINE.getTick();
          if (p.type <= 3) {
            G.bullets.push({ x: p.x + p.dir * 15, y: p.y - 15, vx: p.dir * 5, vy: 0,
              width: 8, height: 8, returned: false, dirx: p.dir, speed: 5 });
          } else if (p.type <= 6) {
            G.boulders.push({ x: p.x + p.dir * 15, y: p.y - 30, dirx: p.dir, realdirx: p.dir,
              speed: 6, jumpspeed: -8, gravity: 2, width: 15, height: 15, hit: false, flying: false, jump: true });
          } else {
            G.boulders.push({ x: p.x + p.dir * 15, y: p.y - 30, dirx: p.dir, realdirx: p.dir,
              speed: 2 + Math.floor(Math.random() * 4), jumpspeed: -30 + Math.floor(Math.random() * 3),
              gravity: 2, width: 15, height: 15, hit: false, flying: true, jump: true });
          }
        }
        if (dist(c, p) < p.width + c.width) hurtChar();
        return;
      }
      // walking 23幀、frame19 random>900 循環（B126）；dir=xMove 固定
      if (p.walk) {
        p.walkT++;
        if (p.walkT === 19 && Math.floor(Math.random() * 1000) > 900) p.walkT = 1;
        if (p.walkT >= 23) { p.walk = false; p.walkT = 0; }
        else {
          var nx = p.x + p.dir * 2;
          var aheadTx = Math.floor((nx + p.dir * 15) / TILE);
          if (isSolid(aheadTx, Math.floor(p.y / TILE)) || slopeAt(aheadTx, Math.floor(p.y / TILE)) ||
              !isSolid(aheadTx, Math.floor((p.y + 17) / TILE)) && !isCloud(aheadTx, Math.floor((p.y + 17) / TILE)))
            { p.dir *= -1; p.xMove = p.dir; }
          else p.x = nx;
        }
      } else if (p.walkable && Math.floor(Math.random() * 1000) > 900) { p.walk = true; p.walkT = 0; }
      var canSpit = p.spittable && !p.ducking && !p.walk && (!G.sarge || !G.sarge.dead) &&
        (onScreen(p) || G.boss); // spit 查 onScreen，walk/接觸不查
      if (canSpit && Math.floor(Math.random() * 1000) > 780 &&
          PL_ENGINE.getTick() - p.spitT > p.shootspeed / 1000 * 24) {
        p.spitting = (p.type >= 7) ? 16 : 13;
        snd("enemyspit", 0.5);
      }
      if (dist(c, p) < p.width + c.width) hurtChar();
    });
  }
  function monsterToBox(p, silent, keepDuck) {
    if (p.hit) return;
    p.hit = true; p.hitT = 0; p.walk = false; p.spitting = 0; // B14-077 hit 後內層走 hit 幀
    if (!keepDuck) p.ducking = false; // B13-103 boulder 路徑不清 ducking
    // 原版 clip 本身變盒；炸彈路徑不播 hitmonster（D12-033）
    if (!silent) snd("hitmonster", 0.5);
  }
  function cheeseChar(bx, by, dirx) {
    var c = G.char;
    if (G.cheatMenu.invincible) return; // 指定追加無敵：起司球亦不困住不掉盒
    // B13-091/100：cheesehit 在彈丸處、方向幀；D13-063 壽命6幀內層逐幀
    if (bx != null) addEffect(sym("cheesehit", 387), bx, by, 6, dirx < 0 ? 1 : 2,
      { stopFrame: dirx < 0 ? 1 : 2, clipPlay: true, depth: 650000 });
    if (c.cheesed) { c.cheesePress = 0; c.cheeseAnim = 2; c.cheeseQueued = 0; return; } // 重置（A120）
    c.cheesed = true; c.cheesePress = 0; c.cheeseAnim = c.jump ? 1 : 2; c.cheeseCanJump = true;
    c.cheeseQueued = 0; PL_INPUT.pressed("jump"); // 丟棄被困前的殘留 jump edge
    snd("cheesed", 0.5);
    losePizzas();
    // 清除表對齊原版（A12-065）：只清 glide/swing/duck/climb/toss，
    // 保留 swinging/tossing/pickup/running/rope
    c.jumpspeed = 0; c.jump = !c.onGround; c.glide = false; c.swing = false; // A14-018 地面 cheesed jump=false
    c.toss = false; c.duck = false; c.climb = false;
    if (bx == null) addEffect(sym("cheesehit", 387), c.x, c.y - 14, 6, 1,
      { stopFrame: 1, clipPlay: true, depth: 650000 });
  }
  // 機關觸發資格（B12-086/088/089）：敵/盒站 donut/spring/waitable
  function triggerMoving(ob, isBox) {
    if (ob.immobile) return; // B13-141 immobile 敵不下落不觸發機關
    var springSndDone = false;
    G.moving.forEach(function (m) {
      var feet = ob.y + (ob.height || 14);
      // B13-119 角落幾何＋lasty：角落入平台、feet 頂~頂+32、上幀 feet<=頂
      if (!movingCornerHit(ob, m) || feet < m.y || feet > m.y + 32 ||
          (ob.lastFeet != null && ob.lastFeet > m.y - Math.min(0, m.dy || 0))) return;
      if (m.waitable && m.type === 2) m.waittrigger = false;
      if (m.donut && !m.fakedonut && !m.falling && !m.donutT) m.donutT = 1;
      if (m.springboard && (ob.jumpspeed == null || ob.jumpspeed >= 0) &&
          (ob.vy == null || ob.vy >= 0)) {
        m.springT = 6;
        if (!springSndDone) { snd("jump1", 0.25); springSndDone = true; } // B15-108 任何 ob 觸發彈簧皆有音
        // B13-123 盒 spring gravity1（jumpspeed>0 後回2，見 stepBoxes）
        if (isBox) { ob.vy = -31; ob.gravity = 1; ob.springjump = true; ob.settled = false; }
        else { ob.jump = true; ob.jumpspeed = -31; ob.gravity = 1; }
      }
    });
  }
  function stepBoxes() { // moveBoxes（B12-091/100/103/106/109/110/111）
    var newBoxes = [];
    G.boxes.forEach(function (b) {
      b.width = 1; b.height = 1; // 原版盒 width/height=1（B12-110）
      conveyorPush(b); // 空中盒亦被 conveyor/sauce 推（B12-100/103）
      triggerMoving(b, true); // donut/spring/waitable 盒資格（B12-086/088/089）
      if (!b.settled) {
        if (b.vy > 0) b.gravity = 2; // B13-123 spring gravity1 下落段回2
        b.vy = Math.min(31, (b.vy || 0) + (b.gravity || 2)); // 下落上限31（B12-111）
        var nx = b.x + (b.vx || 0);
        var wallTx = Math.floor((nx + Math.sign(b.vx || 0) * 8) / TILE);
        var wallA = tileAttr(tileAt(wallTx, Math.floor(b.y / TILE)));
        if (b.vx && wallA && wallA.boxable && (b.number || 1) > 1) {
          // unstack 全拆單盒（B12-109）：原盒留1，餘每盒 number=1
          for (var ui = 0; ui < (b.number || 1) - 1; ui++) {
            var unSpd = 3 + Math.floor(Math.random() * 3); // unstack speed（B13-138）
            newBoxes.push({ x: b.x, y: b.y, width: 1, height: 1, // B13-136 y 不偏移
              vx: -Math.sign(b.vx) * unSpd, speed: unSpd,
              vy: -8 - Math.floor(Math.random() * 8), settled: false, number: 1 });
          }
          b.number = 1; b.vx = 0;
        } else if (!(b.vx && isSolid(wallTx, Math.floor(b.y / TILE)) && !slopeAt(wallTx, Math.floor(b.y / TILE)))) b.x = nx;
        else b.vx = 0;
        b.y += b.vy;
        var gy = Math.min(groundYAt(b.x, b.y), platformGroundY(b));
        if (b.vy > 0 && b.y + 1 >= gy) { b.y = gy - 1; b.settled = true; b.vx = 0; b.vy = 0; }
      }
      if (b.settled) {
        // moving 平台承載跟隨（B12-091）；B13-117 擋牆/天花板脫離
        G.moving.forEach(function (m) {
          if (movingCornerHit(b, m) && Math.abs(b.y + 1 - m.y) <= 20) {
            var nxB = b.x + (m.dx || 0);
            var wallTxB = Math.floor((nxB + Math.sign(m.dx || 0) * 8) / TILE);
            var blockedB = (m.dx && isSolid(wallTxB, Math.floor(b.y / TILE))) ||
              (m.dy < 0 && isSolid(Math.floor(b.x / TILE),
                Math.floor((m.y - 32) / TILE)));
            if (blockedB) { b.settled = false; b.vy = 0; } // 脫離平台 fall
            else { b.x = nxB; b.y = m.y - 1; }
          }
        });
        var sl = slopeAt(Math.floor(b.x / TILE), Math.floor((b.y + 16) / TILE));
        // B13-138 slope 滑速=box.speed（lose1-3/drop3/unstack3-5）
        if (sl) collideMove(b, -sl * (b.speed || 3), 0);
        var gy2 = Math.min(groundYAt(b.x, b.y), platformGroundY(b));
        if (gy2 === Infinity) { b.settled = false; b.vy = 0; }
        else if (Math.abs(gy2 - (b.y + 1)) <= 20) b.y = gy2 - 1;
      }
      b.lastFeet = b.y + 1; // B13-119 lasty 供次幀 checkMoving
    });
    G.boxes = G.boxes.concat(newBoxes);
  }
  function stepMovingTiles() { // moveTiles 先行（B11-137）
    var c = G.char;
    G.moving.forEach(function (m) {
      var ox = m.x, oy = m.y;
      m.animT = (m.animT || 0) + 1;
      if (m.springT > 0) m.springT--; // step 遞減不靠 draw（D12-062）
      m.standing = !!(c && Math.abs(c.x - m.x) < 47 &&
        Math.abs(c.y + c.height - m.y) < 20);
      if (m.donut && !m.fakedonut && !m.falling && m.donutT > 0) {
        m.donutT++; // 離開續計（B11-095）
        if (m.donutT >= 16) { m.falling = true; m.donutT = 0; }
      }
      if (m.falling) {
        m.vy = 12; m.y += m.vy;
        if (Math.floor(m.y / TILE) > Math.floor(c.y / TILE) + 20) {
          m.x = m.x1 * TILE + 16; m.y = m.y1 * TILE; m.falling = false; m.vy = 0; m.frame = m.type;
        }
      } else if (m.type === 1 || m.type === 2) {
        if (!(m.waitable && m.waittrigger)) {
          if (m.sinkT > 0) { m.sinkT--; m.y += 2; } // type2 先下沉（B11-093）
          else {
            m.t += m.dir * 2;
            var dx = (m.x2 - m.x1) * TILE, dy = (m.y2 - m.y1) * TILE;
            var len = Math.max(Math.abs(dx), Math.abs(dy), 1);
            // B13-114 先判邊界後移、不 clamp t，允許 overshoot<=2px
            if (m.type === 1) { // 起點 min，t 沿正向
              if (m.t > len || m.t < 0) m.dir *= -1;
              m.x = Math.min(m.x1, m.x2) * TILE + 16 + Math.abs(dx) * (m.t / len);
              m.y = Math.min(m.y1, m.y2) * TILE + Math.abs(dy) * (m.t / len);
            } else {
              if (m.t > len || m.t < 0) {
                m.dir *= -1;
                if (m.t <= 0 && !m.standing) { m.waittrigger = true; m.t = 0; }
              }
              m.x = m.x1 * TILE + 16 + dx * (m.t / len);
              m.y = m.y1 * TILE + dy * (m.t / len);
            }
          }
        }
      }
      m.dx = m.x - ox; m.dy = m.y - oy;
    });
  }
  function stepDboy() { // 訓練彈窗任意鍵逐頁（A12-125），trainpressing 閘門
    if (!G.dboy) return;
    var d = G.dboy, c = G.char;
    d.animT = (d.animT || 0) + 1;
    if (d.phase === 0) {
      // 第十八輪：原版 trainingScript（frame_5:6298-6335）dboy 跳入後
      // jumpChar 至落地（jump=false）才 openTrainingPopup；舊版在最高點
      // （vy>=0）就開彈窗，dboy 凍在空中 90px、主角還在下落。
      if (d.groundY == null) d.groundY = d.y;
      d.vy = Math.min(18, d.vy + 2); d.y += d.vy;
      if (d.vy >= 0) d.front = true; // 最高點 swapDepths(1000007) 到地形前（frame_5:6304-6315）
      if (d.vy > 0 && d.y >= d.groundY) { d.y = d.groundY; d.vy = 0;
        d.phase = 1; G.popup = 1; G.popupPage = 0;
        G.popupLatch = ["left","right","up","down","jump","swing","throw","bonus","pause"]
          .some(function (k) { return PL_INPUT.isDown(k); });
        G.anyKeyBuf = []; PL_INPUT.clearEdges(); }
    } else if (G.popup > 0) {
      var anyDown = ["left","right","up","down","jump","swing","throw","bonus","pause"]
        .some(function (k) { return PL_INPUT.isDown(k); });
      if (G.popupLatch) { if (!anyDown) G.popupLatch = false; G.anyKeyBuf = []; PL_INPUT.clearEdges(); }
      else if (consumeAnyKey(["Shift"]) ||
          ["jump","swing","throw","bonus","pause"].some(function (k) { return PL_INPUT.pressed(k); })) {
        G.popupPage++;
        G.popupLatch = anyDown; // 按住不連推
        if (G.popupPage >= 2) { G.popup = 0; G.popupPage = 0; d.phase = 2; }
      }
    }
    else if (d.phase === 2) { d.vy = -20; d.phase = 3; }
    if (d.phase === 3) { // 關彈窗後原版再跳一次、落地換 frame3 消失（frame_5:6320-6332,6386-6405）
      if (d.groundY == null) d.groundY = d.y;
      d.vy = Math.min(18, d.vy + 2); d.y += d.vy;
      if (d.vy >= 0) d.front = false; // 最高點 swap 回 -15 地形後
      if (d.vy > 0 && d.y >= d.groundY) G.dboy = null;
    }
  }
  function stepProjectiles() {
    var c = G.char;
    // ---- bullets ----（goal期只結算 bombs A12-075）
    if (G.goalPhase !== 1) G.bullets = G.bullets.filter(function (b) {
      b.x += b.vx;
      var frontTx = Math.floor((b.x + Math.sign(b.vx) * b.width) / TILE);
      // 四角 walkable：slope/donut 格照 tile walkable 穿過（B11-113）
      function bulletWall(tx, ty) {
        if (G.collisionTiles[tx + "," + ty]) return true;
        var a = tileAttr(tileAt(tx, ty));
        return !!(a && !a.walkable && !a.slope && !a.cloud && !a.ladder && !a.rope);
      }
      if (bulletWall(frontTx, Math.floor((b.y - 4) / TILE)) || bulletWall(frontTx, Math.floor((b.y + 4) / TILE))) {
        addEffect(sym("cheesehit", 387), b.x, b.y, 6, b.dirx < 0 ? 1 : 2,
          { stopFrame: b.dirx < 0 ? 1 : 2, clipPlay: true, depth: 511500 }); // D13-063
        return false;
      }
      // B13-094 順序：敵→pm→揮回→cheese；未 hit 同幀揮回不命中、次幀才命中
      if (b.returned) {
        var bulletGone = false;
        // B13-092 敵多目標逐隻結算（spikes 觸發不設 hit 仍移除 bullet）
        G.enemies.forEach(function (e) {
          if (e.gone || dist(b, e) >= 8 + e.width) return;
          if (e.spikes) bulletGone = true;
          else if (!e.harmless && !e.sign && !e.nonhittable) {
            hitEnemy(e); bulletGone = true;
          }
        });
        // B13-093 pm 多目標逐隻結算（閃躲鏈式比較待裁決明標不改）
        G.pmonsters.forEach(function (p) {
          if (!p.ducking && dist(b, p) < 23) {
            if (!p.hit) monsterToBox(p);
            bulletGone = true; // 含已hit消失無音（B11-116）
          }
        });
        G.pmonsters.forEach(function (p) {
          var d = dist(b, p);
          if (!p.hit && p.duckable && !p.ducking && d >= 46 && d <= 69 &&
              Math.floor(Math.random() * 1000) > 970) {
            p.ducking = true; p.duckT = 0; p.walk = false; p.spitting = 0;
          }
        });
        if (bulletGone) return false;
      } else {
        if (c.swinging && dist(c, b) < 53 && c.facing === -b.dirx) {
          b.returned = true; b.dirx = c.facing; b.speed = 10; b.vx = c.facing * 10;
          // 打回無 hitenemy 音（D12-023）
        } else if (dist(b, c) < 23 && !c.dead && !c.duck && !c.swinging) { // B11-118
          cheeseChar(b.x, b.y, b.dirx); return false; // B13-091 特效在彈丸處
        }
      }
      return Math.abs(Math.floor(b.x / TILE) - Math.floor(c.x / TILE)) <= 16;
    });
    // ---- bombs ----
    G.bombs = G.bombs.filter(function (b) {
      if (b.vy > 0) b.gravity = 2; // boss 彈 gravity1 僅上升段
      b.vy = Math.min(22, b.vy + (b.gravity || 2)); b.x += b.vx; b.y += b.vy;
      var explode = false, trigger = null;
      solidForChar = true;
      var gy = groundYAt(b.x, b.y);
      solidForChar = false;
      var sideTx = Math.floor((b.x + Math.sign(b.vx) * b.width) / TILE);
      var sideHit = isSolid(sideTx, Math.floor(b.y / TILE));
      var ceilHit = b.vy < 0 && isSolid(Math.floor(b.x / TILE),
        Math.floor((b.y - b.height) / TILE));
      var landHit = b.vy > 0 && b.y + b.height >= gy;
      if (!landHit && b.vy > 0) { // moving 平台碰撞
        G.moving.forEach(function (m) {
          if (Math.abs(b.x - m.x) < 47 && b.y + b.height >= m.y &&
              b.y + b.height < m.y + 20) landHit = true;
        });
      }
      if (sideHit || landHit || ceilHit) {
        if (!b.bounced) {
          b.bounced = true; b.vy = -14; snd("pepperclink", 0.3);
          if (sideHit || ceilHit) b.vx = -b.vx;
          if (landHit) b.y = gy - b.height;
        } else explode = true;
      }
      G.pmonsters.forEach(function (p) { if (dist(b, p) < 35) { explode = true; trigger = p; } }); // 含已hit（B11-127）
      G.enemies.forEach(function (e) {
        if (!e.gone && !e.collision && !e.sign && !e.nonhittable &&
            dist(b, e) < b.width + e.width + 10) { explode = true; trigger = e; } // 含已hit/spikes（B11-126）
      });
      G.moving.forEach(function (m) { // bomb 碰 moving 副作用（B11-125）
        if (Math.abs(b.x - m.x) < 47 && Math.abs(b.y + b.height - m.y) < 20) {
          if (m.waitable) m.waittrigger = false;
          if (m.springboard && b.vy > 0) { b.vy = -31; b.gravity = 1; b.bounced = true; }
          if (m.donut && !m.falling && !m.donutT) m.donutT = 1;
        }
      });
      if (G.sarge && !G.sarge.dead && G.sarge.cheesed && !G.sarge.hit && dist(b, G.sarge) < 35) { explode = true; trigger = G.sarge; } // B14-127
      var dyC = b.y - (c.duck ? c.y : c.y - c.height), dxC = b.x - c.x;
      if (Math.sqrt(dxC * dxC + dyC * dyC) < 35 && !c.hurtT && !c.dead &&
          ((!b.bounced && b.vy > 0) || b.bounced)) { explode = true; trigger = c; }
      if (explode) { explodeBomb(b, trigger); return false; }
      return true; // B13-108 原版無射程/出界移除
    });
    // ---- boulders（moveBoulders B172-B175）----
    if (G.goalPhase !== 1) G.boulders = G.boulders.filter(function (b) {
      if (!b.flying || b.jump || b.hit) b.x += b.realdirx * b.speed;
      b.jumpspeed = Math.min(17, b.jumpspeed + b.gravity); // boulder 上限17（B12-125）
      b.y += b.jumpspeed;
      var gy = Math.min(groundYAt(b.x, b.y), platformGroundY(b)); // B11-119
      if (b.jumpspeed > 0 && b.y + b.height >= gy) {
        b.y = gy - b.height; b.jump = false; b.jumpspeed = 0; // 落地滾動（jumpChar 每幀呼叫）
      }
      triggerMoving(b, false); // B14-138/145/148 boulder 觸發 donut/spring/waitable
      var frontTx = Math.floor((b.x + b.realdirx * b.width) / TILE);
      if (isSolid(frontTx, Math.floor(b.y / TILE)) && !slopeAt(frontTx, Math.floor(b.y / TILE))) {
        addEffect(sym("cheesehit", 387), b.x, b.y, 6, b.realdirx < 0 ? 1 : 2,
          { stopFrame: b.realdirx < 0 ? 1 : 2, clipPlay: true, depth: 511500 }); // D13-063
        return false;
      }
      if (b.flying && !b.jump && !b.hit) { // airboulder 落地消失
        addEffect(sym("cheesehit", 387), b.x, b.y, 6, b.realdirx < 0 ? 1 : 2,
          { stopFrame: b.realdirx < 0 ? 1 : 2, clipPlay: true, depth: 511500 });
        return false;
      }
      // B13-102 順序：敵→Boss→pm；Boss cheese 移除後 pm 仍結算
      if (b.hit) {
        var boulderGone = false;
        G.enemies.forEach(function (e) {
          if (!e.gone && !e.harmless && !e.sign && !e.nonhittable &&
              dist(b, e) < 15 + e.width) {
            if (!e.spikes) hitEnemy(e); // spikes 觸發不設 hit；不消失續行
          }
        });
        if (G.sarge && !G.sarge.dead && dist(b, G.sarge) < 35) {
          cheeseSarge(b.x, b.y, b.realdirx); boulderGone = true; // B13-079 特效在彈丸處
        }
        // B13-103 pm 多目標逐隻結算、不清 ducking
        G.pmonsters.forEach(function (p) {
          if (dist(b, p) < 30) {
            if (!p.hit) monsterToBox(p, false, true);
            boulderGone = true;
          }
        });
        if (boulderGone) return false;
      } else if (c.swinging && dist(c, b) < 60) {
        // 兩分支：面朝==-realdirx，或 diry 恆-1 使同向亦可（B173 原版行為）
        b.hit = true; b.speed = 10; b.dirx = c.facing; b.realdirx = c.facing;
        // 打回無 hitenemy 音（D12-024）
      } else if (dist(b, c) < 30 && !c.dead && !c.swinging) { // B11-123
        cheeseChar(b.x, b.y, b.realdirx); return false; // B13-100 特效在彈丸處；蹲下不豁免
      }
      b.lastFeet = b.y + b.height;
      return true; // B13-104 原版無射程/出界移除
    });
    stepBoxes();
    G.effects = G.effects.filter(function (ef) { ef.t++; return ef.t < ef.frames; });
  }
  function explodeBomb(b, trigger) {
    snd("pepperexplode", 0.7);
    addEffect(sym("bombhit", 369), b.x, b.y, 10, 1, { stopFrame: 1, clipPlay: true, depth: 511700 + (G.effectSeq++ % 200) }); // D13-064 壽命10幀
    // 多目標逐一距離結算（moveBombs 各自獨立 if，同幀可傷多目標）
    var c = G.char;
    var dyC = b.y - (c.duck ? c.y : c.y - c.height), dxC = b.x - c.x;
    // B14-128 主角段條件：上升未彈跳 bomb 不傷主角（frame_5 moveBombs char 段）
    if (Math.sqrt(dxC * dxC + dyC * dyC) < 35 && !c.dead && !c.hurtT &&
        ((!b.bounced && b.vy > 0) || b.bounced)) hurtChar();
    if (G.sarge && !G.sarge.dead && G.sarge.cheesed && !G.sarge.hit && dist(b, G.sarge) < 35) // B14-127
      hitSarge(true); // B13-078 bomb 路徑無 hitenemy/sarge_hit/enemyhit
    G.pmonsters.forEach(function (p) {
      if (dist(b, p) < 35 && !p.hit) monsterToBox(p, true); // 爆炸不播 hitmonster（D12-033）
    });
    G.enemies.forEach(function (e) {
      if (e.gone || e.collision || e.sign || e.nonhittable ||
          dist(b, e) >= b.width + e.width + 10) return;
      if (e.spikes) { e.hit = e.hit; return; } // spikes 觸發不設 hit（B11-126）
      hitEnemy(e); // harmless/已hit 亦結算，hitEnemy 內去重音效
    });
  }
  function cheeseSarge(bx, by, dirx) {
    var s = G.sarge;
    if (!s || s.dead) return;
    if (s.cheesed) { s.cheeseT = 0; } // 再困只重置計時不清 jumpspeed（B12-076）
    else { s.cheesed = true; s.cheeseT = 0; s.jumpspeed = 0; s.jump = true; }
    s.duck = false; s.toss = false;
    snd("cheesed", 0.5);
    // B13-079 特效在 boulder 處、方向幀；D13-063 壽命6幀
    addEffect(sym("cheesehit", 387), bx != null ? bx : s.x, by != null ? by : s.y,
      6, dirx < 0 ? 1 : 2,
      { stopFrame: dirx < 0 ? 1 : 2, clipPlay: true, depth: 650000 });
  }
  function hitSarge(fromBomb) {
    var s = G.sarge;
    if (!s || s.dead || s.hit) return;
    s.health--; s.cheesed = false; s.hit = true;
    s.jumpspeed = -30; s.jump = true;
    // B13-078：bomb 路徑只扣血/跳/死亡，不播兩音不加特效；揮鏟路徑保留
    if (!fromBomb) {
      snd("hitenemy", 0.3); snd("sarge_hit", 0.3);
      addEffect(sym("enemyhit", 734), s.x, s.y, 11, 1, { depth: 590001 });
    }
    if (s.health <= 0) {
      s.jumpspeed = -20; s.hit = false; s.dead = true;
      G.goalPhase = 2; G.goalT = 0; G.char.bossEndT = 0;
      stopMusic(); music(6); // EndTrack
    }
    // pmonster 輪替在 hit 落地時（B159），見 stepBoss
  }
  function bossGravity(s) {
    s.jumpspeed = Math.min(17, s.jumpspeed + 2); // B13-082 cap=tileH-height=17
    s.y += s.jumpspeed;
    var gy = groundYAt(s.x, s.y);
    if (s.jumpspeed > 0 && s.y + s.height >= gy) {
      var wasJump = s.jump;
      s.y = gy - s.height; s.jump = false;
      if (wasJump && !s.dead) snd("sargeland", 0.25);
      if (s.dead) s.jumpspeed = 0;
    }
  }
  function stepBoss() {
    var s = G.sarge, c = G.char;
    if (!s) return;
    s.animT++;
    if (s.dead) { // jumpspeed>=0 後凍結半空，不落地
      if (s.jump && s.jumpspeed < 0) bossGravity(s);
      else s.jump = false;
      return;
    }
    s.jumpT++; s.throwT++; // 牆鐘計時：cheesed/hit/duck/toss 期間照常到期（B12-067）
    if (s.cheesed) {
      s.cheeseT++;
      if (s.cheeseT === 27 || s.cheeseT === 95 || s.cheeseT === 155) snd("jump1", 0.25, "fx");
      if (s.cheeseT === 49 || s.cheeseT === 113) snd("jump2", 0.25, "fx"); // 1232 幀音（B11-072/D11-010）
      if (s.jump) bossGravity(s);
      if (s.cheeseT >= 158) { // 1232 158幀解除+跳起（B156）
        // B13-075：解除重置 lastjump（更正 B12-075），30秒後才再跳
        s.cheesed = false; s.jumpspeed = -22; s.jump = true;
        s.jumpT = 0; s.jumpDelay = 720;
      }
      return;
    }
    if (!s.hit) {
      if (!s.toss && !s.duck) {
        var leftX = Math.floor((s.x - s.width) / TILE), rightX = Math.floor((s.x + s.width) / TILE);
        var cxTile = Math.floor(G.level.mapWidth / 2);
        if (leftX < cxTile - 3) s.xMove = 1;
        else if (rightX > cxTile + 3) s.xMove = -1;
        s.x += s.xMove * s.speed;
      }
      if (!s.jump && !s.toss && !s.duck) {
        var wantFace = c.x < s.x ? -1 : 1;
        if (wantFace !== s.facing && !s.turn) { s.turn = true; s.turnT = 9; s.facing = wantFace; } // 1214 9幀（B11-066）
      }
      if (s.turn && --s.turnT <= 0) s.turn = false;
      if (!s.jump && !s.toss && !s.duck && s.jumpT > s.jumpDelay) {
        s.jumpT = 0; s.jumpDelay = 24 * 30;
        var under = tileAttr(tileAt(Math.floor(s.x / TILE), Math.floor((s.y + 16) / TILE)));
        snd("sarge_jump", 0.3);
        if (under && under.cloud) { s.jumpspeed = 0; s.jump = true; } // pistonpush 掉落
        else { s.jumpspeed = -22; s.jump = true; }
      }
      // duck：場上有玩家炸彈且主角 tossing（B154）
      if (!s.duck && G.bombs.length > 0 && c.tossing) { s.duck = true; s.toss = false; s.duckT = 0; }
      else if (s.duck && G.bombs.length === 0) {
        s.duckT = Math.max(6, s.duckT); // holding 停6、續播7-12（B11-068）
        if (++s.duckT >= 12) { s.duck = false; s.duckT = 0; }
      } else if (s.duck) s.duckT = Math.min(6, s.duckT + 1);
      if (!s.jump && !s.toss && !s.duck && s.throwT > 24 * 21) {
        s.throwT = 0; s.toss = true; s.tossT = 0;
      }
    }
    if (s.toss) {
      s.tossT++;
      if (s.tossT === 8) snd("sarge_laugh", 0.5);
      var kinds = { 25: [7, -20, 2], 44: [9, -20, 1], 63: [10, -30, 1] };
      if (kinds[s.tossT]) {
        var k = kinds[s.tossT];
        G.bombs.push({ x: s.x + s.facing * 10, y: s.y - 30, vx: s.facing * k[0], vy: k[1],
          gravity: k[2], width: 10, height: 10, bounced: false, fromBoss: true });
        snd("paddlepull", 0.15, "fx"); // D11-011
      }
      if (s.tossT >= 74) { s.toss = false; s.tossT = 0; }
    }
    if (s.jump) bossGravity(s);
    else {
      var gy2 = groundYAt(s.x, s.y);
      if (gy2 !== Infinity && Math.abs(s.y + s.height - gy2) < 20) s.y = gy2 - s.height;
      else { s.jump = true; s.jumpspeed = 0; }
    }
    // hit 落地輪替（B159）
    if (s.hit && !s.jump) {
      var old = G.pmonsters[s.pmcontrol];
      if (old) { old.bosscontrol = false; old.spittable = true;
        old.duckT = 5; } // ducking 保留約7幀（holding→12）後才起身
      s.pmcontrol = s.pmcontrol === 1 ? 0 : 1;
      var nw = G.pmonsters[s.pmcontrol];
      if (nw) { nw.bosscontrol = true; nw.spitting = 0; nw.spittable = false; nw.ducking = true; nw.duckT = 0; }
      changeConveyors();
      s.hit = false;
    }
    if (distY(s) < 30 && !s.hit && !s.cheesed) hurtChar(true); // 不掉盒（B160）
  }
  function exitLevel(won) {
    G.save.points = G.points; G.save.pepperbombs = G.pepperbombs;
    if (won && G.boss) {
      // beatgame→score（levelscores[13]）→curtain bossbattle→logo（C103）
      var secsB = Math.max(0, Math.floor((PL_ENGINE.getTick() - G.startTick - G.pauseAccum) / 24));
      var scoreB = Math.floor(2000 - 2 * secsB + (G.points - G.coinsAtStart) * 10);
      var isNewB = scoreB > (G.save.levelscores[13] || 0);
      if (isNewB) G.save.levelscores[13] = scoreB;
      G.score = { secs: secsB, timeBonus: 2000 - 2 * secsB, coinBonus: (G.points - G.coinsAtStart) * 10,
        coins: G.points - G.coinsAtStart, score: scoreB, isNew: isNewB, boss: true,
        gameScore: G.save.levelscores.slice(1, 14).reduce(function (a, b) { return a + b; }, 0) };
      G.save.beatlevel = true; G.save.chardead = false;
      saveSlot(); goto("beatgame"); return;
    }
    if (won && !G.training) {
      var L = G.level;
      if (G.carrying === G.totalpizzas) G.save.savedpizzas = (G.save.savedpizzas || 0) + G.carrying;
      var secs = Math.max(0, Math.floor((PL_ENGINE.getTick() - G.startTick - G.pauseAccum) / 24));
      var timeBonus = 2000 - 2 * secs;
      var coinBonus = (G.points - G.coinsAtStart) * 10;
      var score = Math.floor(timeBonus + coinBonus);
      var idx = (L.world - 1) * 3 + L.level;
      var isNew = score > (G.save.levelscores[idx] || 0);
      if (isNew) G.save.levelscores[idx] = score;
      G.score = { secs: secs, timeBonus: timeBonus, coinBonus: coinBonus,
        coins: G.points - G.coinsAtStart, score: score, isNew: isNew,
        gameScore: G.save.levelscores.slice(1, 14).reduce(function (a, b) { return a + b; }, 0) };
      // unlockNextLevel：僅 open==當前才解鎖（C115）
      if (G.save.openworld === L.world && G.save.openlevel === L.level) {
        var nw = L.world, nl = L.level + 1;
        if (nl > 3) { nw++; nl = 1; }
        G.save.openworld = Math.min(5, nw); G.save.openlevel = nw > 5 ? 1 : nl;
        if (L.level !== 3) { G.save.unlockworld = nw; G.save.unlocklevel = nl; }
        else { G.save.unlockworld = L.world; G.save.unlocklevel = 4; }
      }
      G.save.world = L.world; G.save.level = L.level;
      G.save.beatlevel = true; G.save.chardead = false;
      saveSlot(); goto("score"); return;
    }
    if (won && G.training) {
      // 訓練勝利走 exitMap 一般路徑：beatlevel=true、抱滿 savedpizzas+=2、
      // open(1,0) 時解鎖1-1（unlock=(1,1)），買胡椒後回公寓播解鎖動畫
      if (G.carrying === G.totalpizzas)
        G.save.savedpizzas = (G.save.savedpizzas || 0) + G.carrying;
      if (G.save.openworld === 1 && G.save.openlevel === 0) {
        G.save.openlevel = 1; G.save.unlockworld = 1; G.save.unlocklevel = 1;
      }
      G.save.beatlevel = true; G.save.chardead = false;
      saveSlot(); G.trainingEndPage = 0; goto("trainingend"); return; // 兩段文字非商店（A12-124）
    }
    // 死亡（A112/C130）；訓練死亡回公寓播倒下動畫後重打訓練（不死鎖）
    // A15-103 exitMap 無條件：死亡抱滿盒 savedpizzas 照加
    if (G.totalpizzas > 0 && G.carrying === G.totalpizzas)
      G.save.savedpizzas = (G.save.savedpizzas || 0) + G.carrying;
    G.save.chardead = true; G.save.beatlevel = false;
    G.trainRetry = G.training;
    saveSlot(); enterApartment();
  }
  function stepGame() {
    // 第十四輪（A14-001~003/B14-006/007/D14-002~004）：hurtT 遞減移至
    // stepGame 開頭無條件執行，暫停/訓練彈窗/goal/名卡皆不凍結，
    // 貼原版 setInterval 牆鐘；約 22 tick（0.92 秒）必停閃
    if (G.char && G.char.hurtT > 0) G.char.hurtT--;
    // stagenames 前置階段：停幀不可操作（C128）；bossenter 第71幀
    if (G.stagePhase === 1) {
      G.stageT++;
      if (G.bossEnterT > 0 && --G.bossEnterT === 0) snd("bossenter", 1.0);
      // 進關轉場（iris 段等效）：intoBoxMusic 逐幀 pan 漂移+漸弱、
      // portalsound/getkeymusic/jump 轉場音（D A056/A063/A079、S03）
      if (window.PL_AUDIO && G.stageT <= 20) PL_AUDIO.intoBoxMusic(); // 音量觸底停（D11-022）
      // 單一 iris 型別音效表（D11-037/009）：f1 jump13/portal25；f4 再 portal52
      if (G.stageT === 13) snd("jump1", 0.25, "charfx");
      if (G.stageT === 25) snd("portalsound", 1.0);
      if (G.stageT === 52 && G.irisType === 4) snd("portalsound", 1.0);
      if (PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause"))
        G.stageT = G.stageDur; // 名卡跳過為追加明標（A12-128 建議路徑）
      if (G.stageT >= G.stageDur) {
        G.stagePhase = 0; G.levelNameT = 0;
        G.startTick = PL_ENGINE.getTick(); // 計時自 buildMap（名卡後）
        G.pauseUnlockTick = G.startTick + 72; // A13-156 暫停3秒閘門（名卡跳過亦然）
        G.pausePress = false; // A15-112 按住暫停跨名卡，閘門到即觸發
        if (window.PL_AUDIO) PL_AUDIO.endIntoBox();
        if (G.pendingMusic != null) { music(G.pendingMusic); G.pendingMusic = null; }
      }
      G.camX = Math.max(0, Math.min(G.level.mapWidth * TILE - 416, G.char.x - 208));
      G.camY = Math.max(0, Math.min(G.level.mapHeight * TILE - 288, G.char.y - 144));
      return;
    }
    // A13-156/157 暫停 isDown+pausePress latch：3秒閘門前按住跨閘門觸發、
    // 放開重置 latch；名卡跳過後不可立即暫停
    if (!PL_INPUT.isDown("pause") && !G.popup) G.pausePress = false; // A14-073 彈窗期間 latch 凍結
    if (PL_INPUT.isDown("pause") && !G.pausePress &&
        PL_ENGINE.getTick() >= G.pauseUnlockTick &&
        !G.stagePhase && !G.goalPhase && !G.char.dead && !G.popup) {
      G.pausePress = true;
      G.paused = !G.paused;
      if (G.paused) { G.pauseT = PL_ENGINE.getTick(); stopMusic(); }
      else { G.pauseAccum += PL_ENGINE.getTick() - G.pauseT;
        music(G.training ? 1 : Math.min(5, G.level.world || 1)); }
    }
    if (G.paused) { PL_INPUT.clearEdges(); return; } // 暫停 edge 不佇列（A12-133）
    // Bonus isDown+latch（A12-131）：放開重置 latch，按住至顯示結束再觸發
    if (!PL_INPUT.isDown("bonus")) G.canPressBonus = true;
    var bonusEdge = PL_INPUT.pressed("bonus");
    if ((PL_INPUT.isDown("bonus") || bonusEdge) && G.canPressBonus &&
        !G.training && !G.boss && G.bonusShow === 0 &&
        !G.goalPhase && !G.char.dead && !G.popup) {
      G.bonusShow = 55; G.canPressBonus = false; // B 路徑55幀（A12-132）
    }
    if (G.bonusShow > 0) G.bonusShow--;
    if (G.signT > 0) G.signT--;
    if (G.goalPhase === 1) {
      G.goalT++;
      if (G.goal) {
        G.goal.dy = Math.min(18 * 8, G.goalT * 8); G.goal.cageDy = -G.goal.dy;
        // char 隨平台下降+向 pulley1.xtile-2 置中（A137）
        var plat = G.goal.tiles.filter(function (t) { return [2,4,6,8].indexOf(t.type) >= 0; })[0];
        if (plat) G.char.y = plat.y * TILE + G.goal.dy - G.char.height;
        if (G.goal.pulleys.length > 1) {
          // 拉向 pulley1（第二滑輪）xtile-2，±8/幀不 clamp 像素中心
          var targetTile = G.goal.pulleys[1].x - 2;
          if (Math.floor(G.char.x / TILE) < targetTile) G.char.x += 8;
          else if (Math.floor(G.char.x / TILE) > targetTile) G.char.x -= 8;
        }
      }
      // A15-100 goal 期只跑 goalScript：敵/投射物/炸彈全凍結
      updateCharFrame();
      // goal 相機跟隨（C11-193）
      G.camX = Math.max(0, Math.min(G.level.mapWidth * TILE - 416, G.char.x - 208));
      G.camY = Math.max(0, Math.min(G.level.mapHeight * TILE - 288, G.char.y - 144));
      if (G.goalT > 98) exitLevel(true); // 結算計時終點約98幀（A12-139）
      return;
    }
    if (G.goalPhase === 2) { // Boss 擊敗：主角吸附 sarge、196幀（B161）
      G.goalT++; G.char.bossEndT++;
      var s = G.sarge;
      if (s) {
        if (G.char.x < s.x) G.char.x = Math.min(s.x, G.char.x + 5);
        else if (G.char.x > s.x) G.char.x = Math.max(s.x, G.char.x - 5);
        if (G.char.y < s.y) G.char.y = Math.min(s.y, G.char.y + 5);
        else if (G.char.y > s.y) G.char.y = Math.max(s.y, G.char.y - 5);
      }
      updateCharFrame();
      stepBoss(); // goalPhase2 只 bossScript，投射物凍結（B083）
      if (G.goalT > 196) exitLevel(true);
      G.camX = Math.max(0, Math.min(G.level.mapWidth * TILE - 416, G.char.x - 208));
      G.camY = Math.max(0, Math.min(G.level.mapHeight * TILE - 288, G.char.y - 144));
      return;
    }
    // A15-096 訓練 dboy：trainingCheckOnScreen 只查 x 範圍（halfvisx6-2）
    // 預觸發，dboy 全程凍結 detectKeys（char 只重力），彈窗逐頁追加保留
    if (G.training && !G.dboy && !G.char.dead) {
      var ctxT = Math.floor(G.char.x / TILE);
      G.items.forEach(function (it) {
        if (it.type === 5 && !it.triggered && it.x < ctxT + 4 && it.x > ctxT - 4) {
          it.triggered = true; it.taken = true;
          // trainingDboyJump frame_5:6342-6355：出生 y=ytile*32-14（562，地面草頂下），
          // jumpChar 落地 snap y=(ytile+1)*32-height（frame_5:1377）=594，與主角同高。
          G.dboy = { x: it.x * TILE + 16, y: it.y * TILE - 14, leavesY: it.y * TILE - 14,
            groundY: (it.y + 1) * TILE - 14, vy: -20, jump: true, popup: 0, phase: 0 };
        }
      });
    }
    if (G.dboy && !G.char.dead) {
      stepDboy();
      if (G.char.jump || !G.char.onGround) applyGravity(G.char);
      updateCharFrame();
      G.camX = Math.max(0, Math.min(G.level.mapWidth * TILE - 416, G.char.x - 208));
      G.camY = Math.max(0, Math.min(G.level.mapHeight * TILE - 288, G.char.y - 144));
      return;
    }
    if (!G.popup && !G.char.dead) stepMovingTiles(); // moving 先行（B11-137）
    if (!G.popup) stepChar();
    if (screen !== "game") return;
    if (G.char.dead) {
      stepBoxes();
      G.effects = G.effects.filter(function (ef) { ef.t++; return ef.t < ef.frames; });
      stepDboy();
    } else if (G.popup) {
      stepDboy(); // popup 遞減不死鎖（C11-173），敵人/投射物凍結
    } else {
      stepEnemies(); stepPMonsters(); stepProjectiles(); stepBoss(); stepDboy();
    }
    G.camX = Math.max(0, Math.min(G.level.mapWidth * TILE - 416, G.char.x - 208));
    G.camY = Math.max(0, Math.min(G.level.mapHeight * TILE - 288, G.char.y - 144));
  }

  /* ---------- 遊戲繪製 ---------- */
  var TILESET_SPRITE = { 0: 3619, 1: 4150, 2: 3226, 3: 4113 };
  function enemyFrame(e) {
    // B13-015~037/054/056：sign/spikes/harmless+immobile xMove0 分支
    // moveChar(0,0)→外層 frame2 內層 stop1（foreground/開關維持原幀）
    if (!e.hit && (e.sign || e.spikes ||
        (e.harmless && e.immobile && !e.foreground && !e.conveyorswitch)))
      return 2;
    if ((e.foreground || (e.harmless && e.immobile)) && !e.hit)
      return 1;
    if (e.bushjumper && e.jump && !e.hiding) return e.xMove === -1 ? 1 : 5; // B11-020/042
    if (e.crawler) { // 轉角外層照 plat、內層468（B11-021）
      if (e.plat === "bottom") return e.xMove === 1 ? 17 : 16;
      if (e.plat === "top") return e.xMove === 1 ? 15 : 14;
      if (e.plat === "right") return e.yMove === -1 ? 10 : 12;
      return e.yMove === -1 ? 11 : 13;
    }
    if (e.conveyorswitch) return e.hit ? (e.hitdir === 1 ? 6 : 7) : (e.hitdir === -1 ? 2 : 4);
    if (!e.hit && e.poker && e.poking && e.jump) return e.xMove === -1 ? 1 : 5;
    if (!e.hit && e.poker && e.poking && e.spearing)
      return e.speardir === "up" ? (e.xMove === -1 ? 10 : 11) : (e.xMove === -1 ? 14 : 15);
    if (!e.hit && e.poker && e.poking)
      return e.speardir === "up" ? (e.xMove === -1 ? 12 : 13) : (e.xMove === -1 ? 16 : 17);
    if (!e.hit && e.chaser && e.chasing && e.jump) return e.xMove === -1 ? 1 : 5;
    if (!e.hit && e.chaser && e.chasing && e.spearing && !e.running) return e.xMove === -1 ? 10 : 11;
    if (!e.hit && e.chaser && e.chasing && e.spearing && e.running) return e.xMove === -1 ? 12 : 13;
    if (!e.hit && e.chaser && e.runskidding) return e.xMove === -1 ? 14 : 15;
    if (e.bushjumper && e.hiding) return e.xMove === -1 ? 8 : 9; // B13-020 xMove0=frame9（更正 B12-020）
    if (e.jump && !e.flying && e.xMove === 1) return e.jumpskip === 1 ? 9 : 5;
    if (e.jump && !e.flying && e.xMove === -1) return e.jumpskip === 1 ? 8 : 1;
    if (e.xMove === -1 && !e.hit) return 2;
    if (e.xMove === 1 && !e.hit) return 4;
    if (e.xMove === -1 && e.hit) return 6;
    if (e.xMove === 1 && e.hit) return 7;
    if (e.yMove !== 0) return e.hit ? 6 : 1;
    if (e.jump) return e.jumpskip === 1 ? 8 : 1;
    return e.hit ? 6 : 2;
  }
  function drawEnemy(e) {
    var sid = sym("enemy" + e.type, 0);
    if (!sid) return;
    drawSpriteAt(sid, enemyFrame(e), e.x, e.y, { clipPlay: false,
      childFrame: function (n, id) {
        if (n !== "char") return null;
        if (e.crawler && e.cornerT > 0) return timelineFrame(468, 28 - e.cornerT);
        // B14-022/025/026/031 靜止敵（xMove0/yMove0/!jump/!hit）內層
        // stop1（updateChar frame_5:2498），不續播走路內層
        if (!e.xMove && !e.yMove && !e.jump && !e.hit) return 1;
        return timelineFrame(id, e.hit ? (e.hitT || 0) : e.animT); // 內層逐幀
      } });
  }
  /* 第九輪 HUD 疊加條（使用者指定拿掉黑框後的追加版面）：原 frame 上下
     資訊逐項保留——血量（healthbar 1285 幀=health+1）、胡椒數、金幣數、
     披薩盒計數（原 pizzatally 抱著/總數）、Boss 血量（1452 幀=health+1）、
     獎勵彈窗（原 challenge：第X-X關＋3 顆老爹金幣狀態）。logo 依規格
     移除（明標）。半透明條在畫面上緣；第二十輪音效開關收進漢堡
     選單，畫面外只剩漢堡鈕，HUD 版面不變。 */
  function drawHUD() {
    var L = G.level, c = G.char;
    ctx.save();
    ctx.fillStyle = "rgba(24,12,4,0.55)"; ctx.fillRect(0, 0, GW, 34);
    ctx.fillStyle = "rgba(255,214,100,0.35)"; ctx.fillRect(0, 34, GW, 1.5);
    ctx.restore();
    // 計數版面（D11-067~069/103），計數不重疊至 points9999
    drawSpriteScaled(sym("healthbar", 1285), c.health + 1, 0, 7, 0.6, 0.6);
    if (G.boss) {
      drawText("中士", 92, 17, 11, "#ffb3a0", "left");
      drawSpriteScaled(1452, (G.sarge ? G.sarge.health : 0) + 1, 118, 9, 0.5, 0.5);
      drawSpriteAt(sym("items", 1089), 3, 206, 17, { clipPlay: false });
      drawText("×" + G.pepperbombs, 220, 17, 11, "#fff8e6", "left"); // 極端數字不貼 icon（D12-080）
      drawSpriteAt(sym("items", 1089), 1, 262, 17, { clipPlay: false });
      drawText("×" + G.points, 276, 17, 11, "#ffe9b0", "left");
    } else {
      drawSpriteAt(sym("items", 1089), 3, 92, 17, { clipPlay: false });
      drawText("胡椒×" + G.pepperbombs, 106, 17, 11, "#fff8e6", "left"); // D12-079
      drawSpriteAt(sym("items", 1089), 1, 178, 17, { clipPlay: false });
      drawText("金幣×" + G.points, 192, 17, 11, "#ffe9b0", "left");
      drawText("披薩盒" + G.carrying + "/" + G.totalpizzas, 344, 17, 11, "#fff8e6", "right");
    }
    if (G.bonusShow > 0 && !G.training && !G.boss) {
      plaque(118, 42, 180, 52, "#180c04", "#d8a860");
      drawText("第 " + L.world + "-" + L.level + " 關　老爹金幣", 208, 56, 13.5, "#ffd640");
      for (var bi = 0; bi < 3; bi++) {
        var got = G.save.kongcoins[(L.world - 1) * 9 + (L.level - 1) * 3 + bi];
        ctx.save(); if (!got) ctx.globalAlpha = 0.28;
        drawSpriteAt(sym("items", 1089), 6, 168 + bi * 40, 80, { clipPlay: false });
        ctx.restore();
      }
    }
  }
  function drawDboyBody() {
    // dboyclip(4248) 外層1=主角在左（水平翻轉）/2=主角在右（frame_5:6359-6366）；
    // 內層 dboy(339) 跳躍中 frame6、落地站立 frame1（frame_5:6303,6320）。
    drawSpriteAt(sym("dboyclip", 4248), G.char.x < G.dboy.x ? 1 : 2, G.dboy.x, G.dboy.y,
      { clipPlay: false, childFrame: function (n, id) {
          return id === 339 ? (G.dboy.phase === 1 ? 1 : 6) : null; } });
  }
  function drawGame() {
    var L = G.level, c = G.char;
    ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0); // D15-020 backing 依顯示，邏輯 416x288
    if (G.stagePhase === 1) {
      // 名卡 interstitial（C12-001/003/014）：期間不繪 game 世界/主角，
      // 不出現懸空缺地形；原版名卡移除後才建地圖
      ctx.fillStyle = "#180c04"; ctx.fillRect(0, 0, GW, GH);
      plaque(58, 92, 300, 104, "#2a160b", "#d8a860");
      drawText(G.training ? "訓練關" : "第 " + L.world + "-" + L.level + " 關",
        GW / 2, 126, 26, "#ffd640");
      drawText(G.training ? "學習基本操作" : levelNameZh(L), GW / 2, 162, 18, "#fff8e6");
      drawTextFit("按" + kbShort("jump") + "／點跳躍鈕跳過", GW / 2, 220, 12, "#c8a878", 380);
      return;
    }
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, GW, GH);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, GW, GH); ctx.clip();
    var bgX = -((G.camX / 2) % 416);
    [bgX - 416, bgX, bgX + 416].forEach(function (x) {
      drawSpriteAt(4163, 1, x, -Math.min(576, G.camY / 2), { clipPlay: false,
        childFrame: function () { return L.tileSet + 1; } });
    });
    ctx.translate(-G.camX, -G.camY);
    var x0 = Math.max(0, Math.floor(G.camX / TILE) - 1), x1 = Math.min(L.mapWidth - 1, x0 + 16);
    var y0 = Math.max(0, Math.floor(G.camY / TILE) - 1), y1 = Math.min(L.mapHeight - 1, y0 + 12);
    function inView(x, y) { return x > G.camX - 80 && x < G.camX + 500 && y > G.camY - 80 && y < G.camY + 380; }
    // 深度分層（D131）：sign/bush 背景 → tiles → trapped/goal → bullet/bomb/boulder
    // → items → moving → enemy → pmonster → boxes → sarge → char → foreground
    // B13-143 donut 停置負深度（-200層，依 depthcoord 排序）在 tiles 前；
    // B13-020 bush hiding/上升段背景層，下落段才 swap 敵層
    drawEffectsRange(-Infinity, 0); // B15-165 leaves(-1000+id) 在 donut/sign 下
    G.moving.filter(function (m) { return m.donut && !m.falling; })
      .sort(function (a, b) {
        return (a.y1 * L.mapWidth + (L.mapWidth - a.x1)) -
               (b.y1 * L.mapWidth + (L.mapWidth - b.x1));
      }).forEach(function (m) {
        drawSpriteAt(sym("movingtiles", 4240), m.type, m.x - 16, m.y,
          { clipPlay: false, childFrame: function (n, id) {
            return timelineFrame(id, m.animT || 0);
          } });
      });
    G.enemies.forEach(function (e) {
      var bushBg = e.bushjumper &&
        (e.hiding || (e.jump && e.jumpspeed <= 0));
      if (!e.gone && (e.sign || bushBg) && inView(e.x, e.y)) {
        drawEnemy(e);
        if (e.sign) drawSignZh(e); // 告示牌素材英文→繁中木牌重繪（第九輪）
      }
    });
    if (G.dboy) {
      // dboy_leaves(391) 固定在跳出點地面（frame_5:6356-6358），不隨 dboy 上升；
      // 第11幀為空（extracted/sprites/391.json），播完自然消失。depth-14 地形後。
      drawSpriteAt(391, Math.min(11, (G.dboy.animT || 0) + 1), G.dboy.x,
        G.dboy.leavesY != null ? G.dboy.leavesY : G.dboy.y, { clipPlay: false });
      if (!G.dboy.front) drawDboyBody();
    }
    drawEffectsRange(0, 510001);
    var tsSprite = TILESET_SPRITE[L.tileSet] || 4150;
    for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) {
      var id = L.map[ty][tx];
      if (!id) continue;
      var a = tileAttr(id);
      drawSpriteAt(tsSprite, a && a.frame ? a.frame : id, tx * TILE, ty * TILE, { clipPlay: true });
    }
    if (G.dboy && G.dboy.front) drawDboyBody(); // depth1000007 地形前（彈窗期間全身可見）
    if (G.goal) {
      G.trapped.forEach(function (t) {
        drawSpriteAt(sym("trappedchar", 349), t.frame, t.x, t.y, { clipPlay: false }); // 顧客不隨籠上升
      });
      G.goal.tiles.forEach(function (t) {
        var dy = t.type <= 10 ? G.goal.dy : G.goal.cageDy;
        drawSpriteAt(sym("goaltiles", 801), t.type, t.x * TILE, t.y * TILE + dy, { clipPlay: false });
      });
      /* 繩索/滑輪（第九輪修 bug）：原版 frame_5 buildMap——ropetile1
         x=pulley0.x*32+3、ropetile2 x=pulley1.x*32+35，y=yTop*32+16，
         寬5、高=(yBottom-yTop)*32-16，goalrope(738) 第1幀拉伸至該高；
         pulley(804) x 分別 -7/+14、y=yTop*32。過關時 moveGoalTiles
         繩1高+8/幀、繩2高-8/幀（=dy/cageDy）。舊碼誤讀 pu.y（資料欄位
         為 yTop/yBottom）→ NaN，繩與滑輪從未繪出，只剩平台/籠頂鉤子，
         看起來像繩子斷掉；平台單鉤吊掛本身是原版設計。 */
      G.goal.pulleys.forEach(function (pu, i) {
        var ropeDy = i === 0 ? G.goal.dy : G.goal.cageDy;
        var ropeX = pu.x * TILE + (i === 0 ? 3 : 35);
        var ropeY = pu.yTop * TILE + 16;
        var ropeH = Math.max(0, (pu.yBottom - pu.yTop) * TILE - 16 + ropeDy); // B11-087
        if (ropeH > 0) drawSpriteScaled(sym("goalrope", 738), 1, ropeX, ropeY, 1, ropeH / 5);
        drawSpriteAt(sym("pulley", 804), 1,
          pu.x * TILE + (i === 0 ? -7 : 14), pu.yTop * TILE, { clipPlay: false });
      });
    }
    drawEffectsRange(510001, 510500);
    // B13-144 深度序：bullet510500→enemyhit510600→bomb510700→
    // boulder510800→items511001→moving512001→kong514001
    G.bullets.forEach(function (b) {
      drawSpriteAt(sym("bullet", 377), b.returned ? (b.dirx < 0 ? 3 : 4) : (b.dirx < 0 ? 1 : 2),
        b.x, b.y, { clipPlay: false });
    });
    drawEffectsRange(510600, 510700); // enemyhit
    G.bombs.forEach(function (b) {
      drawSpriteAt(sym("pepperbomb", 936), 1, b.x, b.y, { clipPlay: true });
    });
    G.boulders.forEach(function (b) {
      drawSpriteAt(sym("cheeseboulder", 1166), b.hit ? (b.realdirx < 0 ? 3 : 4) : (b.realdirx < 0 ? 1 : 2),
        b.x, b.y, { clipPlay: false });
    });
    G.items.forEach(function (it) {
      if (it.type !== 6 && !it.taken && inView(it.x * TILE, it.y * TILE))
        drawSpriteAt(sym("items", 1089), it.type, it.x * TILE + 16, it.y * TILE + 16, { clipPlay: false });
    });
    drawEffectsRange(510700, 512001); // getitems/bombhit/cheesehit彈
    G.moving.forEach(function (m) {
      if (m.donut && !m.falling) return; // 已在負深度層繪（B13-143）
      drawSpriteAt(sym("movingtiles", 4240), m.type, m.x - 16, m.y, { clipPlay: false,
        childFrame: function (n, id) {
          if (m.donut && m.falling) return 3; // donut 內層3（B11-096）
          if (m.springboard && m.springT > 0) return 2; // B11-099
          if (m.type === 1 || m.type === 2)
            return m.standing ? timelineFrame(id, m.animT) : 1; // 4175 站上播（B11-094）
          return timelineFrame(id, m.animT || 0);
        } });
    });
    G.items.forEach(function (it) { // kong514001 在 moving 後（B13-144）
      if (it.type === 6 && !it.taken && inView(it.x * TILE, it.y * TILE))
        drawSpriteAt(sym("items", 1089), it.type, it.x * TILE + 16, it.y * TILE + 16, { clipPlay: false });
    });
    G.enemies.forEach(function (e) {
      var bushBg2 = e.bushjumper && (e.hiding || (e.jump && e.jumpspeed <= 0));
      if (!e.gone && !e.foreground && !e.sign && !bushBg2 && inView(e.x, e.y)) drawEnemy(e);
    });
    G.pmonsters.forEach(function (p) {
      if (!inView(p.x, p.y)) return;
      var frame = p.ducking ? (p.dir < 0 ? 7 : 8) // B13-067 ducking 優先於 hit
        : p.hit ? (p.dir < 0 ? 9 : 10)
        : p.spitting > 0 ? (p.dir < 0 ? 5 : 6)
        : p.walk ? (p.dir < 0 ? 3 : 4) : (p.dir < 0 ? 1 : 2);
      drawSpriteAt(sym("pmonster" + p.type, 1020), frame, p.x, p.y, { clipPlay: false,
        childFrame: function (n, id) {
          if (n !== "char") return null;
          if (p.spitting > 0) return ((p.type >= 7 ? 16 : 13) - p.spitting) + 1;
          if (p.walk) return Math.min(23, p.walkT + 1);
          if (p.ducking) return Math.min(12, p.duckT + 1);
          if (p.hit) return Math.min(16, p.hitT + 1);
          return timelineFrame(id, p.animT); // idle12幀逐幀
        } });
    });
    G.boxes.forEach(function (b) {
      drawSpriteAt(sym("carrypizzas", 919), b.number || 1, b.x, b.y + 1, { clipPlay: false }); // 盒height1（B12-110）
    });
    function drawSarge() {
      if (!G.sarge) return;
      var s = G.sarge;
      var sf = s.cheesed ? (s.facing < 0 ? 12 : 13)
        : s.hit ? (s.facing < 0 ? 16 : 17)
        : s.dead ? (s.facing < 0 ? 18 : 19)
        : s.duck ? (s.facing < 0 ? 14 : 15)
        : s.toss ? (s.facing < 0 ? 10 : 11)
        : s.turn ? (s.facing < 0 ? 9 : 8)
        : s.jump ? (s.jumpspeed < 0 ? (s.facing < 0 ? 1 : 5) : (s.facing < 0 ? 6 : 7))
        : (s.facing < 0 ? 2 : 4);
      drawSpriteAt(sym("sarge", 1237), sf, s.x, s.y, { clipPlay: false,
        childFrame: function (n, id) {
          if (n !== "char") return null;
          if (s.cheesed) return Math.min(158, s.cheeseT + 1);
          if (s.toss) return Math.min(74, s.tossT + 1);
          if (s.duck) return Math.min(12, s.duckT + 1);
          if (s.turn) return Math.min(9, 10 - s.turnT); // 1214 9幀
          if (s.dead) return Math.min(196, G.goalT + 1);
          return timelineFrame(id, s.animT);
        } });
    }
    drawEffectsRange(512001, 590000); // D14-114 深度帶缺口補齊不漏繪
    if (G.sarge && !G.sarge.dead) drawSarge(); // sarge590000 在 char 前
    drawEffectsRange(590000, 650000); // B13-145 boss enemyhit590001 在 char 前
    // B15-161 carrypizzas 599999 在 char(600000) 前繪；不隨 hurt 閃爍消失
    if (G.carrying) {
      var bx = c.climb ? c.x : c.x + c.facing * 15;
      var by = c.climb ? c.y - 29 : c.y - 22;
      drawSpriteAt(sym("carrypizzas", 919), G.carrying, bx, by, { clipPlay: false });
    }
    // 第十四輪（A14-008/B14-005/D14-001/005）：可見性改 30ms 牆鐘相位
    if (!(c.hurtT > 0 && Math.floor((performance.now() - (c.hurtStart || 0)) / 30) % 2)) {
      drawSpriteAt(sym("char", 963), c.frame, c.x, c.y,
        { clipPlay: false, childFrame: charInnerFrame }); // footsplash 顯示（A11-127）
    }
    drawEffectsRange(650000, 700000); // cheesehit650000
    if (G.sarge && G.sarge.dead) drawSarge(); // B15-164 dead690000 cheesehit 後 foreground 前
    G.enemies.forEach(function (e) {
      if (!e.gone && e.foreground && inView(e.x, e.y)) drawEnemy(e);
    });
    drawEffectsRange(700000, Infinity);
    ctx.restore();
    drawHUD();
    if (G.signT > 0 && G.signText && !c.cheesed && !G.popup) { // D13-096 popup 時不畫告示 box
      drawBox(18, 240, 380, 40, false);
      drawTextFit(G.signText, GW / 2, 260, 13.5, "#fff8e6", 366);
    }
    if (G.popup > 0 && !c.cheesed) {
      drawBox(28, 228, 360, 52, false);
      drawText(G.popupPage === 0 ? "外送員：歡迎來到訓練關！" : // trainingMC(1449) f1 頭像實例名 dboy，非籠中推銷員
        "照告示牌練習，救出籠子裡的顧客吧。", GW / 2, 246, 14, "#fff8e6");
      drawText("按任意鍵／按鈕繼續", GW / 2, 266, 11, "#c8a878");
    }
    if (G.goalPhase === 1 && G.goalT > 18) {
      // 過關字中文化（原 levelend 4246 英文→繁中重繪，放大進場）
      var lp = Math.min(1, (G.goalT - 18) / 14);
      outlineText("過關！", GW / 2, 120, 30 + 26 * lp, "#ffd640", "#7a2a00");
    }
    if (G.paused) {
      ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(0, 0, GW, GH);
      outlineText("暫停", GW / 2, 128, 44, "#fff", "#7a2a00"); // 原 pauseclip 英文→繁中
      // 原版無暫停選單/退出鍵（A189），不自創離開選項，只提示如何繼續
      drawBox(83, 240, 250, 34, false);
      drawTextFit("已暫停 — 再按" + kbShort("pause") + "／暫停鈕繼續",
        GW / 2, 257, 14, "#fff", 238);
    }
    if (c.cheesed) { // 掙脫提示追加保留；D13-097 暫停時上移避開暫停提示
      var cheeseY = G.paused ? 204 : 248;
      drawBox(108, cheeseY, 200, 32, true);
      drawTextFit("連按" + kbShort("jump") + "／跳躍鈕掙脫！", GW / 2, cheeseY + 16, 15, "#5a3200", 188);
    }
  }

  /* ---------- 自訂鍵（A190/C139：9項、存 PapaLouieControls、禁用鍵、重複提示） ---------- */
  var CTRL_ACTIONS = [
    ["left", "左移", "ArrowLeft"], ["right", "右移", "ArrowRight"],
    ["up", "上／爬梯", "ArrowUp"], ["down", "下／蹲下", "ArrowDown"],
    ["jump", "跳躍", " "], ["swing", "揮鏟", "z"], ["throw", "丟胡椒炸彈", "x"],
    ["bonus", "查看獎勵", "b"], ["pause", "暫停", "Enter"]
  ];
  function loadControls() {
    var out = {};
    CTRL_ACTIONS.forEach(function (a) { out[a[0]] = a[2]; });
    try {
      var saved = JSON.parse(localStorage.getItem("PapaLouieControls") || "null");
      if (saved) CTRL_ACTIONS.forEach(function (a) { if (saved[a[0]]) out[a[0]] = saved[a[0]]; });
    } catch (e) {}
    return out;
  }
  var CONTROLS = loadControls();
  function keyLabel(k) {
    // 按鍵名稱中文化；單字母鍵顯示為「Z 鍵」等鍵名（鍵名保留字母）
    if (k === " ") return "空白鍵";
    if (k === "Enter") return "確認鍵";
    if (k === "ArrowLeft") return "左方向鍵";
    if (k === "ArrowRight") return "右方向鍵";
    if (k === "ArrowUp") return "上方向鍵";
    if (k === "ArrowDown") return "下方向鍵";
    if (/^[a-zA-Z]$/.test(k)) return k.toUpperCase() + " 鍵";
    if (/^[0-9]$/.test(k)) return k + " 鍵"; // A13-121 數字鍵可指派
    var KN = { Shift: "換檔鍵", Control: "控制鍵", Alt: "交替鍵", Meta: "系統鍵",
      Escape: "跳出鍵", Tab: "定位鍵", Backspace: "倒退鍵", Delete: "刪除鍵",
      Home: "首頁鍵", End: "結尾鍵", PageUp: "上頁鍵", PageDown: "下頁鍵",
      CapsLock: "大寫鎖定鍵", Insert: "插入鍵" };
    return KN[k] || "自訂鍵";
  }
  function stepControls() {
    if (G.ctrlWait) {
      // 等待實體鍵捕捉（onKey）；觸控揮鏟鍵可取消，不卡死（第八輪）
      if (PL_INPUT.pressed("swing")) { G.ctrlWait = false; G.ctrlMsg = ""; PL_INPUT.clearEdges(); }
      else { PL_INPUT.pressed("jump"); PL_INPUT.pressed("pause"); } // 丟棄殘留 edge
      return;
    }
    if (PL_INPUT.pressed("up")) G.ctrlSel = Math.max(0, G.ctrlSel - 1);
    if (PL_INPUT.pressed("down")) G.ctrlSel = Math.min(CTRL_ACTIONS.length - 1, G.ctrlSel + 1);
    if (PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause")) {
      // 手機無實體鍵：不進入等鍵狀態（第八輪修卡死），桌機改鍵功能保留
      if (isTouchUI()) G.ctrlMsg = "手機用搖桿＋按鈕操作，改鍵需接鍵盤";
      else { G.ctrlWait = true; G.ctrlMsg = "請按新的按鍵…（可續按覆寫，點左下結束）"; snd("pepperclink", 0.5, "enemy"); }
    }
    if (PL_INPUT.pressed("swing")) {
      PL_INPUT.setCustomKeys(CONTROLS); // 同步 engine，預設備用鍵失效（A12-101/102）
      goto("title");
    }
  }
  function drawControls() {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    drawSpriteAt(4815, 5, 275, 200, { clipPlay: false,
      hide: function (n, id) { return id === 4679; },
      childFrame: function (n, id) { return id === 4682 ? 137 : null; } });
    patchRect(0, 0, W, 52, "#000"); // D13-150 蓋 When Pizzas Attack! 副標
    drawLogoZh(275, 20, 0.55, "#000000");
    ctx.fillStyle = "#140a04"; ctx.fillRect(95, 52, 360, 312); // 不遮 logo 副標（D12-120）
    ctx.strokeStyle = "#d8a860"; ctx.lineWidth = 2; ctx.strokeRect(95, 52, 360, 312);
    drawText("操作設定（自訂鍵）", 275, 74, 22, "#ffd640");
    CTRL_ACTIONS.forEach(function (a, i) {
      var y = 108 + i * 25;
      if (i === G.ctrlSel) drawBox(130, y - 12, 290, 24, true);
      drawText(a[1], 205, y, 15, i === G.ctrlSel ? "#5a3200" : "#fff8e6", "right");
      drawText(keyLabel(CONTROLS[a[0]]), 345, y, 15, i === G.ctrlSel ? "#5a3200" : "#ffe9b0", "left");
    });
    drawTextFit(G.ctrlMsg || (kbPair("up", "down", "↑／↓鍵") + "或搖桿選擇　" +
      kbShort("jump") + "改鍵　" + kbShort("swing") + "／揮鏟鈕返回"),
      290, 340, 13, "#fff", 348);
    drawBox(18, 366, 96, 28, G.ctrlWait);
    drawText(G.ctrlWait ? "取消改鍵" : "← 返回", 66, 380, 13, G.ctrlWait ? "#5a3200" : "#ffe9b0");
  }

  /* ---------- 結算 / 結局 / 開場 ---------- */
  function drawScore() {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    drawSpriteAt(5135, Math.min(132, 1 + screenT), 67, 56, { clipPlay: true });
    drawFrameZh(); // 第十七輪：原 frame_13 attach frame，遮結算素材溢出窗口
    var s = G.score || { secs: 0, timeBonus: 0, coinBonus: 0, coins: 0, score: 0, gameScore: 0 };
    var mm = Math.floor(s.secs / 60), ss = String(s.secs % 60).padStart(2, "0");
    // 結算素材英文標籤全覆蓋：不透明面板＋繁中列（原版黃/黑配色）
    plaque(88, 62, 374, 238, "#140a04", "#d8a860");
    outlineText("你的分數", 275, 92, 28, "#ffffff", "#7a2a00");
    drawText("關卡完成！", 275, 126, 20, "#ffd640");
    drawText("時間 " + mm + ":" + ss + "　時間獎勵 " + s.timeBonus, 275, 162, 15, "#fff8e6");
    drawText("金幣 " + s.coins + "　金幣獎勵 " + s.coinBonus, 275, 190, 15, "#fff8e6");
    drawText("本關分數 " + s.score + (s.isNew ? "　新紀錄！" : ""), 275, 222, 17, "#ffd640");
    drawText("總分 " + s.gameScore, 275, 252, 15, "#fff8e6");
    plaque(195, 296, 160, 40, "#d62b1f", "#fff");
    drawText("繼續", 275, 316, 17, "#fff");
    drawTextFit("按" + kbShort("jump") + "／點畫面或跳躍鈕繼續", 275, 366, 14, "#fff", 430);
  }
  function stepScore() {
    if (screenT === 22) snd("scorebuzz", 0.3);
    if (screenT === 50 || screenT === 64 || screenT === 78) snd("pepperclink", 0.3);
    if (screenT === 100) snd("pepperexplode", 0.7);
    if (PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause")) {
      if (G.score && G.score.boss) { music(0); goto("title"); }
      else enterApartment();
    }
  }

  /* ---------- 主迴圈 ---------- */
  function step() {
    if (G.cheatMenu.open) { PL_INPUT.clearEdges(); G.anyKeyBuf = []; return; } // 漢堡選單開啟凍結遊戲（追加）
    screenT++;
    updateTouchHints();
    switch (screen) {
      case "logo":
        if (screenT === 1 && window.PL_AUDIO) PL_AUDIO.playStream(5057, 1.0);
        if (screenT > 134 || PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause")) {
          if (window.PL_AUDIO) PL_AUDIO.stopStream();
          music(0); goto("title");
        }
        break;
      case "title": stepTitle(); break;
      case "slots": stepSlots(); break;
      case "howto": case "about": stepInfo(); break;
      case "controls": stepControls(); break;
      case "trainingend": {
        // C13-172 兩段文字逐頁 latch：同一按壓只推一頁，放開才接受下一按
        var teAnyDown = ["left","right","up","down","jump","swing","throw","bonus","pause"]
          .some(function (k) { return PL_INPUT.isDown(k); });
        if (G.trainingEndLatch) {
          if (!teAnyDown) G.trainingEndLatch = false;
          G.anyKeyBuf = []; PL_INPUT.clearEdges();
        } else {
          var teAnyKey = consumeAnyKey(["Shift"]);
          var tePressed = ["jump","swing","throw","bonus","pause","up","down","left","right"]
            .some(function (k) { return PL_INPUT.pressed(k); });
          if (teAnyKey || tePressed) {
            G.trainingEndPage++;
            G.trainingEndLatch = teAnyDown;
            PL_INPUT.clearEdges(); G.anyKeyBuf = [];
            if (G.trainingEndPage >= 2) enterApartment(true);
          }
        }
        break;
      }
      case "intro":
        // A13-169 結束幀986；D13-012 跳過/結束停 introsoundtrack(FX)
        if (screenT >= 986 || PL_INPUT.pressed("jump") || PL_INPUT.pressed("pause")) {
          if (window.PL_AUDIO) { PL_AUDIO.stopStream(); PL_AUDIO.stopFX(); }
          startLevel(13);
        }
        break;
      case "apartment": stepApartment(); break;
      case "room": stepRoom(); break;
      case "game": stepGame(); break;
      case "score": stepScore(); break;
      case "beatgame":
        if (screenT === 1) snd("portalsound_fallout", 0.25);
        if (screenT === 110) snd("pepperexplode", 0.4);
        if (screenT > 736 || PL_INPUT.pressed("jump")) goto("score");
        break;
    }
  }
  function draw() {
    if (!ctx) return;
    if (screen !== "game") ctx.setTransform(viewScale, 0, 0, viewScale, 0, 0); // D15-020 邏輯550x400
    switch (screen) {
      case "loading":
        ctx.fillStyle = "#1a0e04"; ctx.fillRect(0, 0, W, H);
        // 標題/進度只由 HTML 載入層顯示，canvas 不重複畫防重疊（Z01）
        break;
      case "logo":
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
        drawSpriteAt(5057, Math.min(134, 1 + screenT), 275, 200, { clipPlay: true });
        // 工作室商標英文覆蓋：原 FLIP 字樣由畫面下緣滑入，舊中段覆蓋帶
        // 蓋不到下緣會露出；改全畫面黑底（同原版底色）＋繁中，全程覆蓋
        patchRect(0, 0, W, H, "#000");
        outlineText("弗利普萊恩", 275, 188, 32, "#fff", "#000");
        outlineText("工作室", 275, 220, 21, "#fff", "#000");
        break;
      case "title": drawTitle(); break;
      case "slots": drawSlots(); break;
      case "howto":
        // 第十九輪：玩法說明鍵盤＋手機並列（鍵名依實際綁定），補獎勵/暫停對照
        drawInfoPage(2, "玩法說明", [
          "披薩怪綁架了老爹的顧客，關在大樓每一戶的籠子裡！",
          "移動：" + kbPair("left", "right", "方向鍵") + "或搖桿；跳躍：" +
            kbShort("jump") + "或跳躍鈕，空中按住滑翔。",
          "揮鏟：按住" + kbShort("swing") + "／揮鏟鈕蓄勢，放開打食物怪（披薩怪打不動）。",
          "把披薩怪吐的起司球打回去，或按" + kbShort("throw") + "／炸彈鈕丟胡椒炸彈，",
          "牠會變成披薩盒。按" + kbShort("down") + "或搖桿往下撿盒，抱滿全部盒子後",
          "跳上懸吊平台升起籠子救出顧客！",
          "被起司困住連按" + kbShort("jump") + "／跳躍鈕脫困；抱盒時不能攻擊／滑翔。",
          "獎勵：" + kbShort("bonus") + "或獎勵鈕查看老爹金幣；暫停：" +
            kbShort("pause") + "或暫停鈕。",
          "金幣可向店面買胡椒炸彈（10金幣／顆）。每關藏3顆老爹金幣。"
        ]);
        break;
      case "controls": drawControls(); break;
      case "about":
        drawInfoPage(4, "關於遊戲", [
          "老爹披薩店歷險記（2006）",
          "弗利普萊恩工作室經典平台冒險，老爹系列第一作。",
          "本重製版依原版檔案反編譯證據製作，",
          "圖形與音效取自原版素材，數值照原版常數。",
          "排行榜等線上服務未重製。",
          "存檔保存在此瀏覽器（三個存檔槽）。"
        ]);
        break;
      case "intro":
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
        // 第十七輪：場景＋覆蓋 clip 在原 frame 窗口 (67,56) 416x288 內，
        // 之後疊 frame 1250（原 depth1000004）遮溢出＋繁中 logo
        ctx.save(); ctx.beginPath(); ctx.rect(67, 56, 416, 288); ctx.clip();
        drawSpriteAt(sym("FULL_INTRO_CLIP", 4530), Math.min(986, 1 + screenT), 275, 200, { clipPlay: true });
        if (screenT < 86) { // 開場街景招牌英文覆蓋（第 1-85 幀街景段，位置對位招牌）
          plaque(80, 216, 74, 52, "#a89a90", "#8a7a70"); // 放大覆蓋（D11-143）
          drawText("保利", 117, 234, 12, "#f0e6dc");
          drawText("胡椒店", 117, 251, 12, "#f0e6dc");
          plaque(204, 236, 146, 42, "#2e7d4f", "#1a5a34");
          drawText("老爹披薩店", 277, 258, 14, "#d8f0c8");
        } else if (screenT <= 210) {
          // 海報段（約第 86-210 幀）：遮棚 Papa's＋海報 Free Pizza for
          // Every Tenant! TODAY ONLY 全覆蓋繁中重繪（保留綠遮棚/白海報/
          // 黃星芒/紅綠黑字配色與傾斜版面）
          patchRect(67, 56, 416, 34, "#4a7a3a"); // 遮棚在 frame 窗口內（第十七輪）
          drawText("老爹披薩店", 275, 74, 30, "#a8d88a");
          ctx.save(); ctx.translate(345, 235); ctx.rotate(0.14);
          ctx.fillStyle = "#fdfdf6"; ctx.strokeStyle = "#d8d0c0"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.rect(-128, -112, 256, 224); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#f7e27a"; ctx.beginPath(); // 黃色星芒（原海報底圖）
          for (var si = 0; si < 16; si++) {
            var sa = si * Math.PI / 8, sr = si % 2 ? 52 : 96;
            var sx2 = Math.cos(sa) * sr * 1.25, sy2 = Math.sin(sa) * sr * 0.82;
            if (si === 0) ctx.moveTo(sx2, sy2); else ctx.lineTo(sx2, sy2);
          }
          ctx.closePath(); ctx.fill();
          drawText("免費披薩", 0, -62, 42, "#d63a1f");
          drawText("每位住戶都有！", 0, -8, 25, "#3a7a1f");
          drawText("只限今天！", 0, 52, 24, "#222222");
          ctx.restore();
        } else if (screenT > 210 && screenT < 700) {
          // 211-329 缺口段＋330-699 盒字覆蓋（D12-131~134）
          if (screenT < 330) {
            plaque(100, 60, 220, 44, "#20402a", "#d8a860"); // 菜單板補字（窗口內）
            drawText("菜單　披薩　胡椒炸彈", 210, 82, 16, "#ffe9b0");
          }
          // D14-182 披薩盒特寫段（約340幀起）plaque 下移蓋盒面
          // PAPA'S PIZZA 紅字，櫃檯段維持上方對位
          var introBoxY = screenT >= 340 ? 178 : 118;
          ctx.save(); ctx.translate(275, introBoxY); ctx.rotate(-0.06);
          plaque(-118, -34, 236, 68, "#fff8e6", "#c33");
          drawText("老爹披薩", 0, 0, 34, "#c33");
          ctx.restore();
          if (screenT < 340) {
            plaque(70, 138, 92, 32, "#fff8e6", "#c33"); // 左側盒字覆蓋（窗口內）
            drawText("老爹披薩", 116, 154, 12, "#c33");
          }
        }
        if (screenT >= 700 && screenT < 800) { // D13-164 盒頂字覆蓋
          plaque(182, 130, 100, 28, "#fff8e6", "#c33");
          drawText("老爹披薩", 232, 144, 15, "#c33");
        } else if (screenT >= 800 && screenT < 920) { // D13-165 左緣盒側字覆蓋
          plaque(67, 252, 76, 92, "#fff8e6", "#c33"); // 窗口左緣內（第十七輪）
          drawText("披薩", 105, 282, 16, "#c33");
          drawText("老爹", 105, 308, 16, "#c33");
        }
        ctx.restore();
        drawFrameZh();
        drawBox(322, 328, 156, 28, false);
        drawTextFit("按" + kbShort("jump") + "／點畫面跳過開場", 400, 343, 12, "#fff", 164); // skipbuttonMC@(400,343) 原depth1000009在frame上
        break;
      case "trainingend":
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
        drawBox(65, 130, 420, 140, false);
        if (G.trainingEndPage === 0) {
          drawText("推銷員：訓練結束，幹得好！", 275, 172, 18, "#fff8e6");
          drawText("胡椒炸彈去 1 樓店面買，一顆 10 金幣。", 275, 206, 15, "#fff8e6");
        } else {
          drawText("進大樓每一戶救出顧客，", 275, 172, 18, "#fff8e6");
          drawText("查出幕後主使！", 275, 206, 18, "#ffd640");
        }
        drawText("按任意鍵／按鈕繼續", 275, 244, 12, "#c8a878");
        break;
      case "apartment": drawApartment(); break;
      case "room": drawRoom(); break;
      case "game": drawGame(); break;
      case "score": drawScore(); break;
      case "beatgame":
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
        // 第十七輪：5107 原主時間軸放置 (67,56)，舊版畫在 (275,200)
        // 整場景偏移右下、大片黑區；改回原座標＋frame 覆蓋
        drawSpriteAt(5107, Math.min(736, 1 + screenT), 67, 56, { clipPlay: true });
        drawFrameZh();
        if (screenT >= 240 && screenT < 400) { // 店內段招牌（正確座標對位）
          plaque(132, 118, 112, 48, "#1a8a4a", "#0f5a30"); // 蓋原招牌英文全寬
          drawText("感謝光臨", 188, 134, 11, "#fff");
          drawText("老爹披薩店", 188, 152, 12, "#ffe9b0");
          plaque(67, 108, 42, 84, "#20402a", "#d8a860"); // 左側菜單板
          drawText("菜單", 88, 126, 10, "#ffd640");
          drawText("披薩", 88, 146, 10, "#fff");
          drawText("胡椒", 88, 166, 10, "#fff");
        } else if (screenT >= 400 && screenT < 520) { // 盒蓋特寫段
          plaque(360, 185, 115, 60, "#fff8e6", "#c33");
          drawText("老爹披薩", 417, 215, 17, "#c33");
        }
        if (screenT >= 520) { // Thanks For Playing 披薩特寫（窗口內）
          plaque(110, 292, 330, 44, "#180c04", "#d8a860");
          outlineText("感謝遊玩！", 275, 314, 26, "#ffd640", "#7a2a00");
        }
        if (screenT < 520) drawText("恭喜破關！顧客全部獲救！", 275, 352, 18, "#ffd640");
        plaque(175, 364, 200, 28, "#180c04", "#d8a860");
        drawTextFit("按" + kbShort("jump") + "／點畫面或跳躍鈕看結算", 275, 378, 13, "#fff", 430);
        break;
    }
    drawSceneExtension();
  }

  /* 第十九輪指定追加（非原版）：舞台兩側黑邊改真實場景延伸。
     作法：把當前畫面以舞台寬為一磚、左右鏡射 ping-pong 平鋪到兩側
     延伸區（1:1 不拉伸變形、不裁遊戲內容，接縫像素連續，天空/地形/
     背景依邊緣延續）；延伸降採樣柔化（遊玩0.15、非遊玩0.1）＋向外
     漸暗，鏡射牌面/選單文字不可讀、區分可玩區。遊玩畫面 HUD 上緣條
     改邊緣像素橫向延展（條色延續、不鏡射血量/文字圖示）。非遊玩畫面
     （標題/存檔/開場/公寓/商店/結算/結局）柔化壓暗較多，讀作氛圍
     延伸而非第二個舞台。只填舞台左右兩側、與舞台同高；
     豎版舞台滿寬無兩側，上下控制區不動。 */
  var extCanvas = null, extCtx = null, extGeo = "";
  var extSmall = null, extSmallCtx = null;
  function drawSceneExtension() {
    if (!canvas) return;
    if (!extCanvas) {
      extCanvas = document.getElementById("scene-ext");
      if (!extCanvas) return;
      extCtx = extCanvas.getContext("2d");
    }
    var vw = window.innerWidth, vh = window.innerHeight;
    // 延伸區壓暗氛圍用，backing 1x 足夠且省軟體渲染成本
    if (extCanvas.width !== vw || extCanvas.height !== vh) {
      extCanvas.width = vw; extCanvas.height = vh; extGeo = "";
    }
    var r = canvas.getBoundingClientRect();
    var leftW = r.left, rightW = vw - r.right;
    var geo = [Math.round(r.left), Math.round(r.top), Math.round(r.width),
      Math.round(r.height), vw, vh].join(",");
    extCtx.setTransform(1, 0, 0, 1, 0, 0);
    if (geo !== extGeo) { extCtx.clearRect(0, 0, vw, vh); extGeo = geo; }
    else { // 只清兩側條帶，不整頁重清
      if (leftW >= 2) extCtx.clearRect(0, r.top, leftW, r.height);
      if (rightW >= 2) extCtx.clearRect(r.right, r.top, rightW, r.height);
    }
    if ((leftW < 2 && rightW < 2) || r.width < 10 || r.height < 10) return;
    var playing = screen === "game";
    var hudH = playing ? r.height * 34 / GH : 0;
    var srcScale = canvas.width / r.width; // CSS px -> canvas bitmap px
    /* 非遊玩畫面來源內縮：開場/商店/結算/結局有原版 frame 黑框
       (67,56)416x288，取邊緣只會延續黑框；改自內窗邊緣取景延伸。
       標題/存檔/說明/操作邊緣多為黑底，內縮至內容邊緣取景。
       遊玩/公寓全幅場景不內縮，接縫連續。 */
    var insetLogical = playing ? 0 :
      ({ intro: 67, room: 67, score: 67, beatgame: 67, slots: 60,
         title: 30, howto: 55, about: 55, controls: 60 }[screen] || 0);
    var inset = insetLogical * canvas.width / W;
    function bar(x0, w, side) { // side -1 左、+1 右；只繪條帶寬的來源切片
      if (w < 2) return;
      /* 降採樣柔化：延伸先繪到小畫布再放大（遊玩 0.15、非遊玩 0.1），
         地形/天空形狀延續但鏡射牌面/選單文字不可讀，不像複製 UI；
         同時省軟體渲染成本。 */
      var k = playing ? 0.15 : 0.1;
      var sw = Math.max(1, Math.ceil(w * k)), sh = Math.max(1, Math.ceil(r.height * k));
      if (!extSmall) { extSmall = document.createElement("canvas"); extSmallCtx = extSmall.getContext("2d"); }
      if (extSmall.width < sw || extSmall.height < sh) {
        extSmall.width = Math.max(extSmall.width, sw);
        extSmall.height = Math.max(extSmall.height, sh);
      }
      var sc = extSmallCtx;
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.clearRect(0, 0, sw, sh);
      sc.setTransform(k, 0, 0, k, 0, 0); // 以下用條帶本地 CSS 座標
      var tileW = r.width, covered = 0, i = 0;
      while (covered < w && i < 6) {
        var mirror = i % 2 === 0;
        var tw = Math.min(tileW, w - covered), srcTw = tw * srcScale;
        sc.save();
        if (side < 0) { // 本地座標：舞台接縫在 x=w，向左延伸
          var tx = w - covered; // 本磚右緣
          if (mirror) {
            sc.translate(tx, 0); sc.scale(-1, 1);
            sc.drawImage(canvas, inset, 0, srcTw, canvas.height, 0, 0, tw, r.height);
          } else sc.drawImage(canvas, canvas.width - inset - srcTw, 0, srcTw,
            canvas.height, tx - tw, 0, tw, r.height);
        } else { // 舞台接縫在 x=0，向右延伸
          var tx2 = covered; // 本磚左緣
          if (mirror) {
            sc.translate(tx2 + tw, 0); sc.scale(-1, 1);
            sc.drawImage(canvas, canvas.width - inset - srcTw, 0, srcTw,
              canvas.height, 0, 0, tw, r.height);
          } else sc.drawImage(canvas, inset, 0, srcTw, canvas.height,
            tx2, 0, tw, r.height);
        }
        sc.restore();
        covered += tileW; i++;
      }
      extCtx.save();
      extCtx.beginPath(); extCtx.rect(x0, r.top, w, r.height); extCtx.clip();
      extCtx.imageSmoothingEnabled = true;
      extCtx.drawImage(extSmall, 0, 0, sw, sh, x0, r.top, w, r.height);
      if (playing && hudH > 0) { // HUD 帶：邊緣欄延展，不鏡射圖示/文字
        var srcX = canvas.width - 3; // 右緣欄為 HUD 底色，左緣有血量心形會拖紅影
        extCtx.drawImage(canvas, srcX, 0, 1, canvas.height * 34 / GH,
          x0, r.top, w, hudH);
      }
      var g = extCtx.createLinearGradient(side < 0 ? r.left : r.right, 0,
        side < 0 ? 0 : vw, 0);
      g.addColorStop(0, playing ? "rgba(0,0,0,0.10)" : "rgba(0,0,0,0.12)");
      g.addColorStop(1, playing ? "rgba(0,0,0,0.30)" : "rgba(0,0,0,0.32)");
      extCtx.fillStyle = g;
      extCtx.fillRect(x0, r.top, w, r.height);
      extCtx.restore();
    }
    bar(0, leftW, -1);
    bar(r.right, rightW, 1);
  }

  window.PL_GAME = {
    onKey: function (key, pressed) {
      if (pressed) (G.anyKeyBuf = G.anyKeyBuf || []).push(key);
      // 自訂鍵捕捉
      if (screen === "controls" && G.ctrlWait && pressed) {
        var disabled = ["Backspace","Tab","Pause","CapsLock","Escape","NumLock","ScrollLock"];
        // A13-121：數字鍵 48-57 不在禁用表，可指派
        if (disabled.indexOf(key) >= 0 || /^F\d+$/.test(key)) {
          G.ctrlMsg = "這個按鍵不能使用"; snd("cheesed", 0.5, "enemy"); // 維持等待（A12-099）
          PL_INPUT.clearEdges(); return;
        }
        var act = CTRL_ACTIONS[G.ctrlSel][0], dup = false;
        CTRL_ACTIONS.forEach(function (a) { if (a[0] !== act && CONTROLS[a[0]] === key) dup = true; });
        if (dup) { G.ctrlMsg = "按鍵重複，請換一個"; snd("cheesed", 0.5, "enemy"); }
        else {
          CONTROLS[act] = key; // 返回標題才寫入（A11-043）
          G.ctrlMsg = "已設定 " + keyLabel(key); snd("pepperclink", 0.5, "enemy");
        }
        // 指派後 listener 不關閉、續按覆寫（A12-098）；點返回/取消才結束
        PL_INPUT.clearEdges(); return;
      }
      // 自訂鍵由 engine customKeys 處理，不再雙軌轉譯（A12-102）
      // 秘技：按住 Shift 輸入、放開 Shift 判定（A181/C125）
      if (key === "Shift") {
        if (pressed) { G.shiftDown = true; G.cheatCollect = ""; }
        else {
          G.shiftDown = false;
          if ((screen === "title" || screen === "slots" || screen === "howto" ||
               screen === "about" || screen === "controls") &&
              G.cheatCollect === "PAPALUCCI") {
            G.cheat = true; snd("sarge_laugh", 0.5, "fx"); // D11-013
          }
          G.cheatCollect = "";
        }
        return;
      }
      if (!pressed && G.shiftDown && /^[PALUCI]$/i.test(key))
        G.cheatCollect += key.toUpperCase(); // 只收 PALUCI 六字母
    },
    onTouchKey: function () {},
    _state: function () { return { screen: screen, screenT: screenT, G: G }; },
    _startLevel: startLevel,
    _goto: goto,
    _setScreenT: function (t) { screenT = t; }, // 測試 staging hook
    _view: function () { // 第十五輪 backing/DPR 量測 hook
      var r = canvas ? canvas.getBoundingClientRect() : { width: 0, height: 0 };
      return { backing: canvas ? [canvas.width, canvas.height] : [0, 0],
        css: [r.width, r.height], viewScale: viewScale,
        dpr: window.devicePixelRatio || 1,
        renderScale: window.PL_ENGINE && PL_ENGINE.getRenderScale
          ? PL_ENGINE.getRenderScale() : null };
    }
  };

  /* 第十八輪指定追加：漢堡選單接線。跳關走正常 startLevel 名卡流程；
     跳關前後還原 save.world/level，openworld/openlevel 等進度不清除、
     不立即寫檔（startLevel 本身不 flush）。 */
  function setupCheatMenu() {
    var btn = document.getElementById("btn-menu");
    var menu = document.getElementById("cheat-menu");
    var backdrop = document.getElementById("cheat-backdrop");
    if (!btn || !menu || !backdrop) return;
    function setOpen(open) {
      G.cheatMenu.open = open;
      // 第二十輪：開啟選單時同步音效開關列顯示（狀態以 PL_AUDIO 為準）
      if (open && window.PL_AUDIO && PL_AUDIO.syncSoundButton) PL_AUDIO.syncSoundButton();
      menu.hidden = !open; backdrop.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      PL_INPUT.clearEdges(); G.anyKeyBuf = [];
    }
    btn.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation(); setOpen(!G.cheatMenu.open); btn.blur();
    });
    backdrop.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation(); setOpen(false);
    });
    document.getElementById("cheat-close").addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation(); setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (G.cheatMenu.open && e.key === "Escape") { e.preventDefault(); setOpen(false); }
    }, true);
    // 只接生命無限/無敵（data-cheat）；音效列由 audio.js 接線（第二十輪）
    Array.prototype.forEach.call(menu.querySelectorAll(".cheat-toggle[data-cheat]"), function (t) {
      t.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        var k = t.getAttribute("data-cheat");
        G.cheatMenu[k] = !G.cheatMenu[k];
        t.classList.toggle("is-on", G.cheatMenu[k]);
        t.setAttribute("aria-pressed", G.cheatMenu[k] ? "true" : "false");
        t.querySelector(".cheat-state").textContent = G.cheatMenu[k] ? "開" : "關";
        t.blur();
      });
    });
    var box = document.getElementById("cheat-levels");
    var order = [13, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    order.forEach(function (idx) {
      var L = (window.PL_LEVELS || [])[idx]; if (!L) return;
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("data-level", idx);
      b.textContent = idx === 13 ? "訓練關" :
        (idx === 12 ? "5-1 Boss" : L.world + "-" + L.level) + " " + levelNameZh(L);
      b.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation(); setOpen(false);
        var prevWorld = G.save ? G.save.world : null;
        var prevLevel = G.save ? G.save.level : null;
        startLevel(idx);
        if (G.save && prevWorld != null) { G.save.world = prevWorld; G.save.level = prevLevel; }
        b.blur();
      });
      box.appendChild(b);
    });
  }
  function init() {
    if (window.CanvasRenderingContext2D &&
        !CanvasRenderingContext2D.prototype.roundRect) {
      CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        r = Math.min(r || 0, w / 2, h / 2);
        this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r);
        this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r);
        this.arcTo(x, y, x + w, y, r); this.closePath();
      };
    }
    canvas = document.getElementById("game");
    ctx = canvas.getContext("2d");
    setupCheatMenu();
    syncLayout();
    // D15-084 resize/orientation 重算 backing（rAF 節流）
    var resizeQueued = false;
    function onResize() {
      if (resizeQueued) return; resizeQueued = true;
      requestAnimationFrame(function () {
        resizeQueued = false; syncLayout();
        if (window.PL_ENGINE) PL_ENGINE.requestDraw();
      });
    }
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    canvas.addEventListener("pointerdown", function (e) {
      if (window.PL_AUDIO) PL_AUDIO.init();
      var r = canvas.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width * (screen === "game" ? GW : W);
      var y = (e.clientY - r.top) / r.height * (screen === "game" ? GH : H);
      handleClick(x, y);
    });
    var pct = document.getElementById("loading-pct");
    var bar = document.getElementById("loading-bar");
    var count = document.getElementById("loading-count");
    PL_ENGINE.preload(function (done, total) {
      var p = total ? Math.floor(done / total * 100) : 100;
      if (pct) pct.textContent = p + "%"; // 標題已有「載入中..」，此處只寫百分比避免重複
      if (bar) bar.style.width = p + "%";
      if (count) count.textContent = done + " / " + total;
    }, function () {
      var loading = document.getElementById("loading");
      if (loading) loading.style.display = "none";
      goto("logo");
    });
    PL_ENGINE.startLoop(step, draw);
  }
  function handleClick(x, y) {
    // 第八輪手機適配：各畫面 canvas 點按對齊繪製的按鈕盒；動作仍走原版
    // 等效鍵/規則，不新增原版沒有的功能（如暫停離開選單）。
    function inBox(bx, by, bw, bh) { return x >= bx && x <= bx + bw && y >= by && y <= by + bh; }
    if (screen === "title" && screenT >= 51) {
      MENU.forEach(function (m, i) {
        if (Math.abs(x - m.x) < 80 && Math.abs(y - m.y) < 14) { G.menuSel = i; m.act(); }
      });
      if (x < 140 && y > 355) goto("about"); // credits 點擊（點擊區對齊繪製盒）
    } else if (screen === "controls") {
      if (inBox(18, 366, 96, 28)) { // 返回／取消改鍵（不卡死）
        if (G.ctrlWait) { G.ctrlWait = false; G.ctrlMsg = ""; PL_INPUT.clearEdges(); }
        else { PL_INPUT.setCustomKeys(CONTROLS); goto("title"); } // 同步 engine（A12-101/102）
        return;
      }
      if (G.ctrlWait) return; // 等鍵中點列不重入
      for (var ci = 0; ci < CTRL_ACTIONS.length; ci++) {
        if (Math.abs(y - (108 + ci * 25)) < 12 && x > 130 && x < 420) {
          G.ctrlSel = ci;
          // 手機點列只選取＋提示，不進入等實體鍵卡死；桌機照舊改鍵
          if (isTouchUI()) G.ctrlMsg = "手機用搖桿＋按鈕操作，改鍵需接鍵盤";
          else { G.ctrlWait = true; G.ctrlMsg = "請按新的按鍵…（可續按覆寫，點左下結束）"; snd("pepperclink", 0.5, "enemy"); }
        }
      }
    } else if (screen === "slots") {
      if (G.eraseAsk >= 0) { // 刪除確認：只認刪除/取消兩鈕，不誤觸開始遊戲
        if (inBox(175, 186, 90, 30)) { eraseSlot(G.slotSel + 1); G.eraseAsk = -1; }
        else if (inBox(285, 186, 90, 30)) G.eraseAsk = -1;
        return;
      }
      if (inBox(18, 352, 84, 32)) { goto("title"); return; }
      for (var i = 0; i < 3; i++) {
        var sy = 110 + i * 74;
        var sv1 = loadSlot(i + 1);
        if (sv1 && !(sv1.openworld === 1 && sv1.openlevel === 0) && inBox(448, sy - 16, 52, 32)) {
          G.slotSel = i; G.eraseAsk = 10; return; // 預設刪除（A12-086）
        }
        if (x > 115 && x < 435 && Math.abs(y - sy) < 30) { G.slotSel = i; startSlot(i + 1); }
      }
    } else if (screen === "apartment") {
      if (G.save.chardead || G.save.beatlevel) return;
      if (!G.aptOnDot || y < 120 || y > 340) return; // 移動中/標籤區不佇列（D11-092/110）
      var centers = G.aptWorld === 5 ? [201.5, 362.5] : [110.5, 199.5, 273.5, 348.5, 437.5];
      var col = 0, bd = 1e9;
      centers.forEach(function (cx, i) { var d = Math.abs(x - cx); if (d < bd) { bd = d; col = i; } });
      G.aptLevel = col; G.aptClickEnter = true; // 走到 dot 後進入（觸控追加）
      tapJump();
    } else if (screen === "room") {
      if (G.roomLevel === 0) { // 店面：－/＋/結帳分開點，不再點任何處就結帳
        if (G.buyDone) { if (G.buyWaitKey) finishBuyWait(); else enterApartment(); return; }
        if (inBox(120, 330, 56, 32)) buyMinus();
        else if (inBox(186, 330, 56, 32)) buyPlus();
        else if (inBox(252, 330, 150, 32) && G.roomT >= 13) {
          if (doBuy()) { G.buyWaitKey = true; G.buyT = 0; }
        }
      } else {
        if (inBox(18, 352, 84, 32)) { enterApartment(); return; }
        tapJump();
      }
    } else if (screen === "trainingend") {
      G.trainingEndPage++; // 點畫面逐頁（A12-124）
      if (G.trainingEndPage >= 2) enterApartment(true);
    } else if (screen === "score" || screen === "intro" || screen === "logo" ||
               screen === "beatgame") {
      tapJump();
    } else if (screen === "howto" || screen === "about") goto("title");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
