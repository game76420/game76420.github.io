// Super Depth ver1.00a HTML 重製
// 證據：640x480、32px框、主畫面32-608x32-352、12面=Deep/Sky/Space/Boss x3周、
// Z右側/X左側發射、Left初始2、一擊死、分數顯示x10、計分表、道具7種、Hoot掉道具、
// 清除雷達全部敵人過關。第二輪（2026-12-29）依反編譯證據修正：敵配置表0x43fae8、
// 道具套用0x40aab0、雷達0x4093d0/0x4097a0、EMERGENCY轉場0x412956、Boss弱點30命中0x404bfa。
// 第五輪（2026-12-30）使用者實測「水下潛艇往後跑、速度太快」查證修正：
// 原版邏輯幀率33ms/幀（0x421327 push 33、0x424ab0 deadline+=33），非推定60；
// Deep繪製switch 0x4075b7/出生switch 0x405fee、Sky繪製0x40e796：選圖方向與
// 精靈對應修正（pair=[左向,右向]），敵速改原版整數px/幀範圍，出生x=-320/896
// 越界消失重生（不反彈）。仍推定：射頻、Boss2/3周耐久、Sky傾斜選幀、Space精靈對應。
// 第七輪（2026-12-30）使用者指定追加「遊戲本體要無框，等比放到最大」：
// 磚牆框為原版640x480一部分（四邊32px框圖案0x9d9、主畫面32-608x32-352、
// HUD y352-416、底框y416-480）。本輪裁掉框：畫布改576x384（遊玩區576x320
// ＋HUD 64），繪製以(-32,-32)平移原邏輯座標、HUD改在新座標滿寬重繪
// （Score/Left/雷達不裁），邏輯/規則/速度不變；拖曳座標換算同步修正。
// 此為使用者指定介面追加，與原版畫面分開揭露。
window.SuperDepthGame = (function () {
  var W = 576, H = 384; // 第七輪無框畫布（原640x480裁四邊32px框＋底框）
  var PF = { x: 32, y: 32, w: 576, h: 320 }; // 主畫面區
  var api = null;
  var state = 'title'; // title|ready|play|hit|clear|gameover|ending|rank|name
  var frame = 0, stateTimer = 0, acc = 0;
  var score = 0, left = 2, stage = 1; // score 為內部值，顯示 x10
  var player = { x: 288, y: 64, alive: true };
  var shots = [], enemies = [], ebullets = [], explosions = [], popups = [], item = null;
  var power = null;
  var boss = null;
  var spawnQueue = [], spawnTimer = 0, damaged = false;
  var scroll = 0;
  var rankKey = 'superdepth_rank_v1';
  var rankDefaults = [];
  for (var i = 0; i < 10; i++) rankDefaults.push({ score: (100 - i * 10) * 10, name: 'Bio_100%', date: '--/--/--' });
  var rank = rankDefaults;
  var pendingRank = -1;

  // 計分表（內部值，exe 0x43fe70；顯示 x10）敵種1-5（5=Hoot）
  var SCORE_TABLE = {
    1: [0, 5, 30, 20, 50, 30, 0, 0, 0, 10],
    2: [0, 10, 20, 30, 50, 10, 0, 0, 0, 10],
    3: [0, 10, 20, 30, 200, 10, 11, 12, 13, 10],
    4: [0, 1000, 10, 20, 500, 20, 0, 0, 0, 0]
  };
  var TYPE_NAME = { 1: 'Deep（深海）', 2: 'Sky（天空）', 3: 'Space（宇宙）', 4: 'Boss（魔王）' };
  var ENEMY_NAME = {
    1: ['Tiddler', 'Asthmatic', 'Coypu', 'Wigwam'],
    2: ['Eyewash', 'Spooky', 'Fratricide', 'Scourge'],
    3: ['Mean', 'Chirstie', 'Poppy', 'Rob']
  };
  // 敵精靈 pair=[左向圖,右向圖]，draw 以 vx<0 選 [0]（第五輪依繪製 switch
  // 0x4075b7/0x40e796 與精靈實測朝向修正：成對圖偶數朝右、奇數朝左）
  var ENEMY_SPRITE = {
    // Deep：k1 變體#16/17或#24/25（spawn時定）、k2金潛艇#8/9、k3 Coypu 32x32#4/5、
    // k4 Wigwam對稱#5、k5#6/7；Hoot 32x32 swd_3232#0/1（draw特例）
    1: [['swd_6432#17', 'swd_6432#16'], ['swd_6432#9', 'swd_6432#8'],
        ['swd_3232#4', 'swd_3232#5'], ['swd_6432#5', 'swd_6432#5'], ['swd_6432#7', 'swd_6432#6']],
    // Sky：k1 Eyewash直升機傾斜組（選幀推定）、k2 Spooky飛機#32/33、k3 Fratricide正面#28、
    // k4 Scourge（精靈對應推定，方向已正）、k5 goldheri傾斜組（選幀推定）
    2: [['swd_3232#27', 'swd_3232#26'], ['swd_6432#33', 'swd_6432#32'],
        ['swd_6432#28', 'swd_6432#28'], ['swd_6432#31', 'swd_6432#30'], ['goldheri#1', 'goldheri#8']],
    // Space：逐種pattern未追完（推定），至少方向與精靈朝向一致
    3: [['swd_6432#35', 'swd_6432#34'], ['swd_6432#36', 'swd_6432#36'],
        ['swd_6432#31', 'swd_6432#30'], ['swd_6432#39', 'swd_6432#38'], ['swd_6432#3', 'swd_6432#2']]
  };
  // 道具訊息原文與字色（exe 0x40a630，fntcyan/red/green/yellow/mag/white）
  var ITEMS = [
    { id: 1, name: 'Speed Up', msg: 'Speed Up!', color: '#00ffff', sprite: 'swd_1616#14' },
    { id: 2, name: 'Shot Max Up', msg: 'Shot Max Up!', color: '#ff4444', sprite: 'swd_1616#10' },
    { id: 3, name: 'Shot Power Up', msg: 'Shot Power Up!', color: '#00ff00', sprite: 'swd_1616#12' },
    { id: 4, name: 'Flash Bomb', msg: 'Flush Bomb!', color: '#ffff00', sprite: 'swd_1616#13' },
    { id: 5, name: 'Shot Special', msg: 'Shot Special!', color: '#ff00ff', sprite: 'swd_1616#11' },
    { id: 6, name: 'Full Power', msg: 'Full Power!', color: '#ffffff', sprite: 'swd_1616#15' },
    { id: 7, name: 'Ship 1up', msg: 'Ship 1up!', color: '#ffff00', sprite: 'swd_1616#16' }
  ];
  // 敵配置表（exe 0x43fae8，每面16 dword：面號+15隻敵種，9=Hoot；同時上限10、依序補充）
  var STAGE_ENEMIES = {
    1: [2,3,1,5,5,1,1,9,9,1,1,1,1,1,1], 2: [2,2,3,1,1,1,5,5,9,1,1,1,1,1,1],
    3: [2,2,3,1,1,1,1,1,9,1,1,1,1,1,1], 5: [4,3,2,2,1,1,1,9,9,1,1,1,1,1,1],
    6: [3,3,2,2,2,1,1,1,9,1,1,1,1,1,1], 7: [4,3,2,2,2,1,1,1,9,1,1,1,1,1,1],
    9: [4,4,3,3,2,2,1,9,9,1,1,1,1,1,1], 10: [4,3,3,3,2,2,1,9,9,1,1,1,1,1,1],
    11: [4,4,4,3,3,2,1,9,9,1,1,1,1,1,1]
  };
  // 宇宙面腳本（stage3.bin 275筆：spawn76隻 kind分佈1:17/2:20/3:20/4:1/5:3/9:15，等待總2439幀）
  // 此處依原順序節錄 kind 序列，間隔取原等待中位數約10幀（7/11面同表加速，推定）
  var SPACE_SCRIPT = [9,9,3,3,3,3,3,3,3,3,3,3,9,2,2,2,2,2,2,2,2,2,9,2,9,2,2,2,2,2,2,3,2,3,2,3,2,3,2,3,9,3,3,3,3,3,9,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,9,5,5,5,9,9,9,9,9,4,9,9];

  function rand(n) { return Math.floor(Math.random() * n); }
  function stageType(s) { return ((s - 1) % 4) + 1; }
  function loopOf(s) { return Math.floor((s - 1) / 4) + 1; }

  function resetPower() {
    power = { speed: 2, shotMax: 4, shotPower: 0, special: false };
  }

  function start(a) {
    api = a;
    rank = Engine.loadRank(rankKey, rankDefaults);
    resetPower();
    toTitle();
  }
  function stop() { GameAudio.stopBgm(); }

  function toTitle() {
    state = 'title'; frame = 0;
    GameAudio.playBgm('bgm02');
    api.showPanel(
      '<h2>Super Depth</h2>' +
      '<p class="center">THE ULTIMATE HYPER BATTLESHIP<br>12 面：深海 → 天空 → 宇宙 → 魔王，共 3 周。<br>清除雷達上所有敵人過關，被擊中即損失一艘。</p>' +
      '<p>操作：← → 移動（宇宙／魔王面可上下）<br>Z／空白鍵：右側發射　X：左側發射<br>手機：拖曳畫面移動，或用按鈕＋「右射」「左射」（宇宙／魔王面按鈕自動換上下）<br>擊破 Hoot 掉落道具，拾取強化。</p>' +
      '<button id="sd-start" type="button">開始遊戲</button>' +
      '<button id="sd-rank" type="button">排行榜</button>' +
      '<button id="sd-menu" type="button">回選單</button>');
    document.getElementById('sd-start').onclick = function () { api.hidePanel(); newGame(); };
    document.getElementById('sd-rank').onclick = function () { showRankPanel(true); };
    document.getElementById('sd-menu').onclick = function () { api.backToMenu(); };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function rankHtml(highlight) {
    var html = '<table class="rank-table"><tr><td>名次</td><td class="score">分數</td><td>名字</td><td>日期</td></tr>';
    rank.forEach(function (r, idx) {
      var style = idx === highlight ? ' style="color:#ffe94d;font-weight:bold"' : '';
      html += '<tr' + style + '><td>' + (idx + 1) + '</td><td class="score">' + r.score + '</td><td>' +
        escapeHtml(r.name) + '</td><td>' + r.date + '</td></tr>';
    });
    return html + '</table>';
  }
  function showRankPanel(fromTitle) {
    api.showPanel('<h2>Top Score Ranking</h2>' + rankHtml(pendingRank) +
      '<button id="sd-back" type="button">返回</button>');
    document.getElementById('sd-back').onclick = function () {
      if (fromTitle) toTitle(); else finishPanel();
    };
  }

  function newGame() {
    score = 0; left = 2; stage = 1; pendingRank = -1; damaged = false;
    resetPower();
    setupStage();
    state = 'ready'; stateTimer = 0;
  }

  function bgmForStage() {
    var t = stageType(stage);
    GameAudio.playBgm({ 1: 'bgm03', 2: 'bgm04', 3: 'bgm05', 4: 'bgm06' }[t]);
  }

  function setupStage() {
    shots = []; enemies = []; ebullets = []; explosions = []; popups = []; item = null; boss = null;
    frame = 0; scroll = 0;
    var t = stageType(stage), loop = loopOf(stage);
    player.alive = true;
    if (t === 1) { player.x = 288; player.y = 72; }
    else if (t === 2) { player.x = 288; player.y = 300; }
    else { player.x = 96; player.y = 176; }
    bgmForStage();
    if (t === 3) GameAudio.sfx('plane', 0.35);
    if (t === 3 || t === 4) power.speed = Math.max(power.speed, 4); // 宇宙/魔王面速度下限4（0x40fad3/0x403e7c）
    spawnQueue = []; spawnTimer = 0;
    if (t === 4) {
      var hp = 30; // 弱點命中30次（0x404bfa cmp 0x1e；2/3周同值為推定）
      boss = {
        x: 420, y: 150, vx: -1.2, vy: 0.8, hp: hp, hpMax: hp,
        w: loop === 1 ? 128 : 160, h: loop === 1 ? 96 : 110,
        timer: 0, shotTimer: 0, flash: 0, dead: false, deadTimer: 0, loop: loop
      };
      return;
    }
    // 敵配置：原版配置表（海/空15隻）或宇宙面腳本（76隻），同時上限10依序補充
    spawnQueue = (t === 3 ? SPACE_SCRIPT : (STAGE_ENEMIES[stage] || STAGE_ENEMIES[1])).slice();
    while (enemies.length < 10 && spawnQueue.length) spawnEnemy(t, spawnQueue.shift(), false);
  }

  // 敵速原版整數 px/幀（Deep出生switch 0x405fee、Sky 0x40cf39、Space腳本消費者0x4100d0；
  // 33ms/幀換算 px/秒 = 值x30.3）。kind1 Deep原版 rand&3 可為0（靜止畫面外），
  // 此處下限1防卡關（明標偏離，auto-balance加速段未實作）
  function enemySpeed(t, kind) {
    if (kind === 9) return t === 2 ? 3 + rand(3) : 1 + (rand(4)); // Hoot Deep/Space 1-4、Sky 3-5
    if (t === 1) return [0, Math.max(1, rand(4)), 1 + rand(3), 2 + rand(4), 3 + rand(4), 2 + rand(2)][kind];
    if (t === 2) return [0, 1 + rand(3), 2 + rand(4), rand(4), 5, rand(3)][kind];
    return 2 + rand(3); // Space vx -2..-4（腳本另有-6，逐種對應推定）
  }
  function spawnEnemy(t, kind, isHoot) {
    isHoot = kind === 9;
    // Space多由右側向左（0x4100d0），其餘左右隨機；出生x=-320/896（0x405fee）
    var fromLeft = t === 3 ? Math.random() < 0.15 : Math.random() < 0.5;
    var small = isHoot || (t === 1 && kind === 3); // Hoot/Coypu 32x32
    var e = {
      kind: kind, hoot: isHoot, w: small ? 32 : 64, h: 32, anim: rand(60),
      x: fromLeft ? -320 : 896,
      vx: (fromLeft ? 1 : -1) * enemySpeed(t, kind),
      vy: 0, shotTimer: 120 + rand(240), hp: kind === 4 ? 3 : 1, dead: false,
      variant: rand(2)
    };
    if (t === 1) e.y = kind === 4 ? 300 : 120 + rand(170);
    else if (t === 2) {
      e.y = 52 + rand(150);
      if (kind === 1 || kind === 5) e.vy = 2 + rand(4); // Eyewash/goldheri vy 2-5 向下
      if (kind === 3) { e.y = PF.y - 40; e.vy = 3 + rand(5); e.x = 160 + rand(320); e.vx = (e.x < 320 ? 1 : -1) * rand(4); }
    } else { e.y = 52 + rand(260); e.vy = (Math.random() - 0.5) * 0.8; }
    if (isHoot) e.y = t === 1 ? 150 + rand(120) : 80 + rand(160);
    e.baseY = e.y;
    enemies.push(e);
    return e;
  }

  function fire(side) {
    if (!player.alive || state !== 'play') return;
    var t = stageType(stage);
    if (shots.length >= power.shotMax) return;
    var px = player.x, py = player.y;
    // Shot Power=3WAY（0x404273 cmp 1）、Shot Special=彈速提升（vx -12→-18，0x40423e）；海面 special=WAVE
    if (t === 1) {
      shots.push({ x: px + (side === 'right' ? 52 : 4), y: py + 22, vx: 0, vy: power.shotPower ? 3.4 : 2.4,
                   wave: power.special, t: 0, kind: 'charge' });
      GameAudio.sfx('drop', 0.7);
    } else if (t === 2) {
      var avy = -(power.special ? 9 : 6);
      shots.push({ x: px + (side === 'right' ? 44 : 12), y: py - 6, vx: 0, vy: avy, wave: false, t: 0, kind: 'aa' });
      if (power.shotPower) {
        shots.push({ x: px + 28, y: py - 6, vx: -1.8, vy: avy, t: 0, kind: 'aa' });
        shots.push({ x: px + 28, y: py - 6, vx: 1.8, vy: avy, t: 0, kind: 'aa' });
      }
      GameAudio.sfx('depth05', 0.6);
    } else {
      var dir = side === 'right' ? 1 : -1;
      var svx = dir * (power.special ? 9 : 6);
      shots.push({ x: px + (dir > 0 ? 60 : -8), y: py + 12, vx: svx, vy: 0, t: 0, kind: 'shot' });
      if (power.shotPower) {
        shots.push({ x: px + (dir > 0 ? 60 : -8), y: py + 4, vx: svx, vy: -1.6, t: 0, kind: 'shot' });
        shots.push({ x: px + (dir > 0 ? 60 : -8), y: py + 20, vx: svx, vy: 1.6, t: 0, kind: 'shot' });
      }
      GameAudio.sfx('depth05', 0.6);
    }
  }

  function explode(x, y, big) {
    explosions.push({ x: x, y: y, frame: 0, big: !!big });
    GameAudio.sfx('burn', big ? 0.8 : 0.5);
  }

  function killEnemy(e) {
    e.dead = true;
    var t = stageType(stage);
    var pts = e.hoot ? SCORE_TABLE[t][9] : SCORE_TABLE[t][e.kind];
    score += pts;
    explode(e.x, e.y - 16, false);
    if (e.hoot && !item) {
      var def = ITEMS[rand(ITEMS.length)];
      if (def.id === 7 && !damaged) def = ITEMS[rand(6)]; // 無傷時 Ship 1up 不出現（網路參照）
      item = { x: e.x + 24, y: e.y, vy: stageType(stage) === 1 ? -0.7 : 0.9, def: def, timer: 0 };
    }
  }

  function applyItem(def) {
    // 套用公式：exe 0x40aab0（速度上限8、威力布林、ShotMax+=2+(非海面?威力:0)上限16）
    GameAudio.sfx('item');
    popups.push({ text: def.msg, color: def.color, timer: 110, big: true });
    var t = stageType(stage);
    if (def.id === 1) power.speed = Math.min(8, power.speed + 1);
    else if (def.id === 2) power.shotMax = Math.min(16, power.shotMax + 2 + (t !== 1 ? power.shotPower : 0));
    else if (def.id === 3) {
      power.shotPower = 1;
      if (power.shotMax < 15 && t !== 1) power.shotMax += 2;
    }
    else if (def.id === 4) { ebullets = []; }
    else if (def.id === 5) power.special = true;
    else if (def.id === 6) { power.speed = 8; power.shotMax = 16; power.shotPower = 1; power.special = true; }
    else if (def.id === 7) left++;
  }

  function hitPlayer() {
    if (state !== 'play' || !player.alive) return;
    player.alive = false; damaged = true;
    explode(player.x - 8, player.y - 24, true);
    state = 'hit'; stateTimer = 0;
    resetPower(); // 死亡道具全失（網路參照）
  }

  function step(actions) {
    frame++;
    if (state === 'title' || state === 'rank' || state === 'name') return;
    if (state === 'ready') {
      stateTimer++;
      updateEnemies(true); // Ready期間敵人已入場移動（出生x=-320/896，150幀後進畫面），不射擊
      if (stateTimer >= 150) { state = 'play'; stateTimer = 0; } // Ready計時150（0x40a8c0）
      return;
    }
    if (state === 'hit') {
      stateTimer++; updateExplosions(); updatePopups();
      if (stateTimer > 20) { // 死亡計時10每2幀-1（0x405dd7）
        if (left > 0) { left--; setupStage(); state = 'ready'; stateTimer = 0; }
        else {
          state = 'gameover'; stateTimer = 0;
          GameAudio.playBgm('bgm07');
        }
      }
      return;
    }
    if (state === 'clear') {
      stateTimer++; updateExplosions(); updatePopups();
      if (stateTimer > (stageType(stage) === 3 ? 70 : 150)) { // EMERGENCY轉場70幀（0x412a32）
        if (stage >= 12) { state = 'ending'; stateTimer = 0; GameAudio.playBgm('bgm14'); showEnding(); }
        else { stage++; setupStage(); state = 'ready'; stateTimer = 0; }
      }
      return;
    }
    if (state === 'gameover') {
      stateTimer++; updateExplosions();
      if (stateTimer > 300) finishGame(); // Game Over計時300（0x40a925）
      return;
    }
    if (state === 'ending') { stateTimer++; return; }
    if (state !== 'play') return;

    var t = stageType(stage);
    scroll += t === 3 ? 1 : 0.4;
    // 移動
    var d = Engine.dir(), dy = Engine.dirY();
    if (d !== 0) player.x += d * power.speed; // 原版無滑鼠操作（鍵盤/搖桿）
    if (t === 3 || t === 4) player.y += dy * power.speed;
    // 手指拖曳移動（使用者指定追加）：以原移動速度朝手指位置移動，不瞬移；
    // 海空面左右拖、宇宙/魔王面上下拖；按鈕/鍵盤優先
    if (Engine.drag) {
      if ((t === 1 || t === 2) && d === 0) {
        var tx = Engine.drag.x; // 無框畫布座標=原邏輯x-32，船身左緣目標=手指x
        if (Math.abs(tx - player.x) > 2) player.x += (tx > player.x ? 1 : -1) * Math.min(power.speed, Math.abs(tx - player.x));
      } else if ((t === 3 || t === 4) && dy === 0) {
        var ty = Engine.drag.y + 16; // 無框畫布座標=原邏輯y-32，船身中心對手指
        if (Math.abs(ty - player.y) > 2) player.y += (ty > player.y ? 1 : -1) * Math.min(power.speed, Math.abs(ty - player.y));
      }
    }
    player.x = Engine.clamp(player.x, 48, 527);
    if (t === 3 || t === 4) player.y = Engine.clamp(player.y, PF.y + 4, PF.y + PF.h - 40);

    actions.forEach(function (a) {
      if (a === 'fire') fire('right');
      if (a === 'sub' || a === 'confirm') fire('left'); // Enter=原版按鈕2
    });

    updateShots();
    updateEnemies();
    updateBullets();
    updateExplosions();
    updatePopups();
    if (item) {
      item.timer++;
      item.y += item.vy;
      if (Engine.overlap({ x: item.x, y: item.y, w: 16, h: 16 },
          { x: player.x, y: player.y, w: 64, h: 32 })) {
        applyItem(item.def);
        item = null;
      } else if (item.y < PF.y - 20 || item.y > PF.y + PF.h + 10 || item.timer > 900) item = null;
    }
    if (boss) updateBoss();
    // 補充出現（同時上限10；宇宙面依腳本間隔）
    spawnTimer++;
    if (spawnQueue.length && enemies.length < 10 && spawnTimer >= (t === 3 ? 24 : 30)) {
      spawnTimer = 0;
      spawnEnemy(t, spawnQueue.shift(), false);
    }
    if (t === 4) {
      if (boss && boss.dead && boss.deadTimer > 200) stageClear(); // 死亡演出200幀播clear曲（0x404605）
    } else if (enemies.length === 0 && spawnQueue.length === 0) stageClear();
  }

  function stageClear() {
    if (state !== 'play') return;
    state = 'clear'; stateTimer = 0;
    var t = stageType(stage);
    // Deep->Sky bgm09、Sky->Space bgm10（推定）、Space->Boss EMERGENCY bgm15、Boss bgm11/12/13
    GameAudio.playBgm(t === 1 ? 'bgm09' : t === 2 ? 'bgm10' : t === 3 ? 'bgm15' :
      stage === 4 ? 'bgm11' : stage === 8 ? 'bgm12' : 'bgm13');
  }

  function updateShots() {
    shots.forEach(function (s) {
      s.t++;
      s.x += s.vx + (s.wave ? Math.sin(s.t * 0.18) * 1.6 : 0);
      s.y += s.vy;
    });
    shots = shots.filter(function (s) {
      return s.x > PF.x - 24 && s.x < PF.x + PF.w + 24 && s.y > PF.y - 24 && s.y < PF.y + PF.h + 24;
    });
    shots.forEach(function (s) {
      if (s.hit) return;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (e.dead) continue;
        if (Engine.overlap({ x: s.x, y: s.y, w: 12, h: 14 }, e)) {
          s.hit = true;
          e.hp--;
          if (e.hp <= 0) killEnemy(e);
          else { explode(s.x - 20, s.y - 20, false); }
          break;
        }
      }
      if (!s.hit && boss && !boss.dead &&
          Engine.overlap({ x: s.x, y: s.y, w: 12, h: 14 },
            { x: boss.x, y: boss.y - 8, w: boss.w, h: boss.h + 16 })) {
        s.hit = true;
        // 弱點帶 y+28..+52（0x404c01）；弱點命中+100分、depth06音（0x404c1b）
        if (s.y + 7 >= boss.y + 28 && s.y + 7 <= boss.y + 52) {
          boss.hp--; boss.flash = 4;
          score += SCORE_TABLE[4][2];
          GameAudio.sfx('depth06', 0.7);
          explode(s.x - 24, s.y - 24, false);
          if (boss.hp <= 0) {
            boss.dead = true; boss.deadTimer = 0;
            score += SCORE_TABLE[4][1];
            popups.push({ text: 'Destroyed!', color: '#ffff00', timer: 140, big: true });
            explode(boss.x + 30, boss.y + 10, true);
          }
        }
      }
    });
    shots = shots.filter(function (s) { return !s.hit; });
    enemies = enemies.filter(function (e) { return !e.dead; });
  }

  function updateEnemies(moveOnly) {
    var t = stageType(stage);
    enemies.forEach(function (e) {
      e.anim++;
      e.x += e.vx;
      e.y += e.vy;
      if (t === 3) {
        if (e.y < PF.y + 8 || e.y > PF.y + PF.h - 44) e.vy *= -1;
      }
      // 越界消失重生（原版 x<-64或>=896 消失，0x4074e2；不反彈）
      if ((e.vx < 0 && e.x < -64) || (e.vx > 0 && e.x >= 896) ||
          (e.vy > 0 && e.y > PF.y + PF.h + 32)) { e.exited = true; return; }
      // 射擊
      if (!moveOnly) e.shotTimer--;
      if (!moveOnly && e.shotTimer <= 0 && e.x > PF.x && e.x < PF.x + PF.w - 64) {
        e.shotTimer = Math.max(60, 170 + rand(220) - loopOf(stage) * 25 - (power.shotPower && power.special ? 40 : 0)); // auto-balance推定（0x462180）
        var bx = e.x + 28, by = e.y + (t === 1 ? 0 : 28);
        var vx = 0, vy = 0;
        if (t === 1) vy = -2.4;
        else if (t === 2) vy = 3;
        else { vx = player.x > e.x ? 2.6 : -2.6; vy = Engine.clamp((player.y - e.y) * 0.01, -1, 1); }
        if (e.kind === 4 && t === 1) { // Wigwam 一次4發（網路參照）
          for (var k = 0; k < 4; k++) ebullets.push({ x: bx + (k - 1.5) * 14, y: by, vx: (k - 1.5) * 0.5, vy: vy, anim: 0 });
        } else {
          ebullets.push({ x: bx, y: by, vx: vx, vy: vy, anim: 0 });
        }
        GameAudio.sfx('eneshot', 0.3);
      }
      // 接觸（宇宙/魔王面含接觸死亡；海空面敵人不在玩家高度）
      if (!moveOnly && (t === 3) && player.alive &&
          Engine.overlap(e, { x: player.x + 8, y: player.y + 4, w: 48, h: 24 })) {
        killEnemy(e);
        hitPlayer();
      }
    });
    var exited = enemies.filter(function (e) { return e.exited && !e.dead; });
    enemies = enemies.filter(function (e) { return !e.dead && !e.exited; });
    exited.forEach(function (e) { spawnEnemy(t, e.kind, e.hoot); });
  }

  function updateBullets() {
    ebullets.forEach(function (b) {
      b.anim++; b.x += b.vx; b.y += b.vy;
      if (player.alive && Engine.overlap({ x: b.x, y: b.y, w: 10, h: 14 },
          { x: player.x + 10, y: player.y + 4, w: 44, h: 24 })) {
        b.hit = true;
        hitPlayer();
      }
    });
    ebullets = ebullets.filter(function (b) {
      return !b.hit && b.x > PF.x - 30 && b.x < PF.x + PF.w + 30 && b.y > PF.y - 30 && b.y < PF.y + PF.h + 30;
    });
  }

  function updateExplosions() {
    explosions.forEach(function (ex) { ex.frame++; });
    explosions = explosions.filter(function (ex) { return ex.frame < 32; });
  }
  function updatePopups() {
    popups.forEach(function (p) { p.timer--; });
    popups = popups.filter(function (p) { return p.timer > 0; });
  }

  function updateBoss() {
    var b = boss;
    if (b.flash > 0) b.flash--;
    if (b.dead) {
      b.deadTimer++;
      if (b.deadTimer % 8 === 0) explode(b.x + rand(b.w - 64), b.y + rand(b.h - 40), true);
      return;
    }
    b.timer++; b.shotTimer++;
    b.x += b.vx; b.y += b.vy;
    if (b.x < 300 || b.x > 470) b.vx *= -1;
    if (b.y < 60 || b.y > 230) b.vy *= -1;
    if (b.shotTimer > 55) {
      b.shotTimer = 0;
      var n = b.loop + 1;
      for (var k = 0; k < n; k++) {
        ebullets.push({ x: b.x + 10, y: b.y + 20 + k * 26, vx: -3.2, vy: (k - (n - 1) / 2) * 0.8, anim: 0 });
      }
      GameAudio.sfx('eneshot', 0.4);
    }
    if (player.alive && Engine.overlap({ x: b.x + 16, y: b.y + 12, w: b.w - 32, h: b.h - 24 },
        { x: player.x + 8, y: player.y + 4, w: 48, h: 24 })) hitPlayer();
  }

  function showEnding() {
    api.showPanel('<h2>Congratulation!!</h2>' +
      '<p class="center">Yamaboku find another earth.<br>（Yamaboku 找到了另一顆地球）</p>' +
      '<p class="center">最終分數 ' + (score * 10) + '</p>' +
      '<p>Game Design: alty &amp; tacox<br>Character Design: tacox &amp; alty<br>' +
      'Music Composition: FIN &amp; CLAUDE<br>Font Design: tacox<br>Programming: alty<br>Bio_100% Presents</p>' +
      '<button id="sd-end-ok" type="button">確定</button>');
    document.getElementById('sd-end-ok').onclick = function () { finishGame(); };
  }

  function finishGame() {
    var finalScore = score * 10;
    if (finalScore > rank[9].score) {
      state = 'name';
      GameAudio.playBgm('bgm08');
      var d = new Date();
      var dateStr = String(d.getFullYear()).slice(2) + '/' +
        String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
      api.showPanel('<h2>遊戲結束</h2><p class="center">分數 ' + finalScore + '<br>恭喜進入排行榜！請輸入名字：</p>' +
        '<p class="center"><input type="text" id="sd-name" maxlength="10" value="PLAYER"></p>' +
        '<button id="sd-ok" type="button">登錄</button>');
      document.getElementById('sd-ok').onclick = function () {
        var name = (document.getElementById('sd-name').value || 'PLAYER').toUpperCase().slice(0, 10);
        rank.push({ score: finalScore, name: name, date: dateStr });
        rank.sort(function (a, b) { return b.score - a.score; });
        pendingRank = rank.findIndex(function (r) { return r.score === finalScore && r.name === name; });
        rank = rank.slice(0, 10);
        Engine.saveRank(rankKey, rank);
        finishPanel();
      };
    } else finishPanel();
  }

  function finishPanel() {
    state = 'rank';
    api.showPanel('<h2>遊戲結束</h2><p class="center">分數 ' + (score * 10) + '　到達第 ' + stage + ' 面</p>' +
      rankHtml(pendingRank) +
      '<button id="sd-again" type="button">再玩一次</button>' +
      '<button id="sd-title" type="button">回標題</button>' +
      '<button id="sd-menu2" type="button">回選單</button>');
    document.getElementById('sd-again').onclick = function () { api.hidePanel(); newGame(); };
    document.getElementById('sd-title').onclick = function () { toTitle(); };
    document.getElementById('sd-menu2').onclick = function () { api.backToMenu(); };
  }

  function onPauseKey() {
    if (['title','rank','name','ending','gameover'].indexOf(state) >= 0) return;
    if (api.isPaused()) { api.setPaused(false); api.hidePanel(); return; }
    api.setPaused(true);
    api.showPanel('<h2>暫停（PAUSE）</h2><p>操作：← → 移動（宇宙／魔王面 ↑ ↓）、Z 右射、X 左射。<br>' +
      '清除雷達全部敵人過關；Hoot 掉道具；被擊中損失一艘並失去強化。</p>' +
      '<button id="sd-resume" type="button">繼續</button>' +
      '<button id="sd-restart" type="button">重新開始</button>' +
      '<button id="sd-quit" type="button">回選單</button>');
    document.getElementById('sd-resume').onclick = function () { api.setPaused(false); api.hidePanel(); };
    document.getElementById('sd-restart').onclick = function () { api.setPaused(false); api.hidePanel(); newGame(); };
    document.getElementById('sd-quit').onclick = function () { api.setPaused(false); api.backToMenu(); };
  }

  // ---------- 繪圖 ----------
  function drawHudPanel() {
    // 第七輪無框：不繪原版四邊32px磚牆框與底框；HUD灰面板滿寬
    // （原HUD面板0x9ba/9bf/9b9 y352-416，平移至新畫布y320-384滿寬576）
    var ctx = Engine.ctx;
    ctx.fillStyle = '#a4a4a4';
    ctx.fillRect(0, 320, W, 64);
    ctx.fillStyle = '#c0dcc0'; ctx.fillRect(0, 320, W, 3);
    ctx.fillStyle = '#4a4a4a'; ctx.fillRect(0, 381, W, 3);
  }

  function drawBackground() {
    var ctx = Engine.ctx;
    var t = stageType(stage);
    ctx.save();
    ctx.beginPath(); ctx.rect(PF.x, PF.y, PF.w, PF.h); ctx.clip();
    if (state === 'title') {
      for (var x = PF.x; x < PF.x + PF.w; x += 64) {
        Engine.drawSprite('depth1_sky01#0', x, PF.y);
        Engine.drawSprite('depth1_sea01#0', x, PF.y + 64);
        Engine.drawSprite('depth1_sea02#0', x, PF.y + 128);
        Engine.drawSprite('depth1_sea03#0', x, PF.y + 192);
        Engine.drawSprite('depth1_sea04#0', x, PF.y + 256);
      }
      Engine.drawSprite('staff_depthlogo#0', 134, 70);
      Engine.drawSprite('swd_6432#0', 288, 250);
    } else if (t === 1) {
      var sea = loopOf(stage) >= 2 ? 'depth2_' : 'depth1_';
      for (var x1 = PF.x; x1 < PF.x + PF.w; x1 += 64) {
        Engine.drawSprite(sea + 'sky01#0', x1, PF.y);
        Engine.drawSprite(sea + 'sea01#0', x1, PF.y + 64);
        Engine.drawSprite(sea + 'sea02#0', x1, PF.y + 128);
        Engine.drawSprite(sea + 'sea03#0', x1, PF.y + 192);
        Engine.drawSprite(sea + 'sea04#0', x1, PF.y + 256);
      }
    } else if (t === 2) {
      for (var x2 = PF.x; x2 < PF.x + PF.w; x2 += 64) {
        Engine.drawSprite('depth1_sky02#0', x2, PF.y);
        Engine.drawSprite('depth1_sky01#0', x2, PF.y + 64);
        Engine.drawSprite('depth1_sky03#0', x2, PF.y + 128);
        Engine.drawSprite('depth1_sea01#0', x2, PF.y + 192);
        Engine.drawSprite('depth1_sea03#0', x2, PF.y + 256);
      }
    } else {
      ctx.fillStyle = '#000010';
      ctx.fillRect(PF.x, PF.y, PF.w, PF.h);
      Engine.drawSprite(loopOf(stage) >= 2 ? 'space_SPACE2#0' : 'space_SPACE1#0', 90, 36);
      ctx.fillStyle = '#fff';
      for (var s = 0; s < 90; s++) {
        var sx = PF.x + ((s * 97 - scroll * (1 + (s % 3))) % PF.w + PF.w) % PF.w;
        var sy = PF.y + (s * 61) % PF.h;
        ctx.fillRect(sx, sy, s % 5 === 0 ? 2 : 1, s % 5 === 0 ? 2 : 1);
      }
    }
    ctx.restore();
  }

  function drawPlayer() {
    if (!player.alive || state === 'gameover') return;
    var t = stageType(stage);
    if (t === 2) {
      var f = 28 + (Math.floor(frame / 6) % 2);
      Engine.drawSprite('swd_3232#' + f, player.x, player.y);
    } else {
      Engine.drawSprite('swd_6432#0', player.x, player.y);
    }
  }

  function draw() {
    var ctx = Engine.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    // 無框：原邏輯座標平移(-32,-32)，主畫面32-608x32-352貼齊畫布左右上緣
    ctx.setTransform(1, 0, 0, 1, -32, -32);
    drawBackground();
    ctx.save();
    ctx.beginPath(); ctx.rect(PF.x, PF.y, PF.w, PF.h); ctx.clip();
    enemies.forEach(function (e) {
      var name;
      if (e.hoot) name = e.vx < 0 ? 'swd_3232#1' : 'swd_3232#0'; // Hoot 32x32（0x407648）
      else if (stageType(stage) === 1 && e.kind === 1 && e.variant) {
        name = e.vx < 0 ? 'swd_6432#25' : 'swd_6432#24'; // Tiddler灰色變體（0x4075c7）
      } else {
        var pair = ENEMY_SPRITE[stageType(stage)][e.kind - 1];
        name = pair[e.vx < 0 ? 0 : 1]; // pair=[左向,右向]
      }
      Engine.drawSprite(name, e.x, e.y); // Hoot 閃爍只在雷達白點（0x4099d3），精靈無外框
    });
    if (boss && !(boss.dead && boss.deadTimer > 90)) {
      if (!(boss.flash > 0 && Math.floor(frame / 2) % 2 === 0)) {
        if (boss.loop === 1) Engine.drawSprite('boss1#0', boss.x, boss.y);
        else if (boss.loop === 2) {
          Engine.drawSprite('STAGE3BOSS#' + (Math.floor(frame / 12) % 4), boss.x, boss.y);
          Engine.drawSprite('STAGE3BOSS#' + (Math.floor(frame / 12) % 4), boss.x + 64, boss.y, true);
        } else {
          Engine.drawSprite('FIN_6464#6', boss.x, boss.y);
          Engine.drawSprite('FIN_6464#7', boss.x + 64, boss.y);
          Engine.drawSprite('FIN_6464#10', boss.x + 32, boss.y + 48);
        }
      }
      // 原版無 Boss HP 條；EMERGENCY 為宇宙面過關轉場文字（見 clear 繪製）
    }
    if (item) Engine.drawSprite(item.def.sprite, item.x, item.y); // 原版道具無文字標籤
    shots.forEach(function (s) {
      if (s.kind === 'charge') Engine.drawSprite('swd_1616#' + (Math.floor(s.t / 5) % 6), s.x, s.y);
      else if (s.kind === 'aa') Engine.drawSprite('swd_1616#20', s.x, s.y);
      else Engine.drawSprite(s.vx >= 0 ? 'swd_1616#27' : 'swd_1616#25', s.x, s.y);
    });
    ebullets.forEach(function (b) {
      Engine.drawSprite('swd_1616#7', b.x, b.y);
    });
    drawPlayer();
    explosions.forEach(function (ex) {
      var idx = Math.min(7, Math.floor(ex.frame / 4));
      if (ex.big) Engine.drawSprite('swd_6464#' + idx, ex.x, ex.y);
      else Engine.drawSprite('swd_1616#' + (22 + Math.min(2, Math.floor(ex.frame / 8))), ex.x + 20, ex.y + 16);
    });
    popups.forEach(function (p) {
      // 道具訊息固定中央 row11（y176，0x40a630）
      Engine.text(p.text, 320, 176, 18, p.color || '#fff', 'center', true);
    });
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawHudPanel();
    drawHud();
    // 狀態文字（Stage/Ready等）維持原邏輯座標平移，與遊玩區對齊
    ctx.setTransform(1, 0, 0, 1, -32, -32);
    if (state === 'ready') {
      // Stage col32 row10 紅 + 面號白、Ready col36 row10 紅（0x40a840/0x40a8e0）
      Engine.text('Stage', 256, 160, 18, '#ff0000', 'left', true);
      Engine.text(String(stage).padStart(2, '0'), 352, 160, 18, '#ffffff', 'left', true);
      if (stateTimer > 60) Engine.text('Ready', 288, 192, 18, '#ff0000', 'left', true);
    } else if (state === 'clear') {
      if (stageType(stage) === 3) {
        // EMERGENCY col31 row10 紅（0x412996）
        if (Math.floor(frame / 7) % 2 === 0) Engine.text('EMERGENCY', 248, 160, 18, '#ff0000', 'left', true);
      } else Engine.text('Clear!', 320, 170, 34, '#ffe94d', 'center', true);
    } else if (state === 'gameover') {
      Engine.text('Game Over', 240, 160, 18, '#ff0000', 'left', true); // col30 row10（0x40a949）
    } else if (state === 'ending') {
      Engine.drawSprite('ending_earth192#0', 254, 60);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function drawHud() {
    // 無框新座標（原Score(10,360)/Left(60,360) y-32；x維持不裁切，0x40959f）
    Engine.text('Score', 10, 328, 14, '#ff0000', 'left', true);
    Engine.text(String(score).padStart(5, '0') + '0', 10, 360, 14, '#ffffff', 'left', true);
    Engine.text('Left', 60, 328, 14, '#ff0000', 'left', true);
    Engine.text(String(Math.max(0, left)).padStart(2, '0'), 62, 360, 14, '#ffffff', 'left', true);
    // 雷達：原x240-400平移-32→208-368（576畫布置中）、黑底160x48 y328
    // （原y360，0x409433/0x409563）、infoarea上下邊y320/376
    var ctx = Engine.ctx;
    ctx.fillStyle = '#000';
    ctx.fillRect(208, 328, 160, 48);
    for (var ix = 208; ix < 368; ix += 16) {
      Engine.drawSprite('infoarea1#0', ix, 320);
      Engine.drawSprite('infoarea2#0', ix, 376);
    }
    // 雷達點：原dotX=280+x/8、dotY=362+y/8，平移(-32,-32)
    function radarDot(x, y, color, w, h) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(248 + x / 8), Math.round(330 + y / 8), w || 8, h || 4);
    }
    var t = stageType(stage);
    var radarColor = t === 3
      ? { 1: '#ffffff', 2: '#ff0000', 3: '#ff0000', 4: '#ff0000', 5: '#ffff00' }
      : { 1: '#ffff00', 2: '#ff0000', 3: '#00ff00', 4: '#800080', 5: '#00ffff' };
    enemies.forEach(function (e) {
      if (e.hoot) {
        if (frame % 2 === 1) radarDot(e.x, e.y, '#ffffff', 4, 4);
      } else radarDot(e.x, e.y, radarColor[e.kind] || '#ffffff', e.kind === 3 && t !== 3 ? 4 : 8, 4);
    });
    if (boss && !boss.dead) radarDot(boss.x, boss.y, '#ff0000', 12, 16);
    radarDot(player.x, player.y, '#ffffff', 8, 4);
    // 原版 HUD 無 Stage/剩餘敵人/速度等資訊文字，不繪製
  }

  function update(dt, actions) {
    acc += dt;
    var first = true;
    while (acc >= 0.033) { // 原版邏輯幀率33ms/幀（0x421327 push 33、0x424ab0 deadline+=33）
      acc -= 0.033;
      step(first ? actions : []);
      first = false;
      if (acc > 0.25) acc = 0;
    }
    if (first && actions.length && state === 'play') {
      actions.forEach(function (a) {
        if (a === 'fire') fire('right');
        if (a === 'sub' || a === 'confirm') fire('left'); // Enter=原版按鈕2
      });
    }
  }

  return {
    title: 'Super Depth', W: W, H: H, hasSub: true,
    touchLabels: ['右射', '左射'],
    touchAxis: function () { var t = stageType(stage); return (t === 3 || t === 4) ? 'y' : 'x'; },
    start: start, stop: stop, update: update, draw: draw, onPauseKey: onPauseKey,
    gotoStage: function (n) { stage = n; setupStage(); state = 'ready'; stateTimer = 0; }, // 測試用跳關（無 UI 入口）
    debug: function () {
      return { state: state, stage: stage, score: score * 10, left: left,
               enemies: enemies.length, playerX: player.x, playerY: player.y, stageType: stageType(stage), enemyXs: enemies.map(function(e){return e.x;}), enemyList: enemies.map(function(e){return {kind:e.kind,hoot:e.hoot,x:Math.round(e.x),y:Math.round(e.y),vx:e.vx,vy:e.vy};}), bossX: boss ? boss.x : null, shots: shots.length, bossHp: boss ? boss.hp : null };
    }
  };
})();
