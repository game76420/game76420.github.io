// WinDepth 0.41 HTML 重製
// 證據：512x384、20FPS、玩家 x224 y38 速度4、爆雷同時4顆 vy+3、LEFT初始4、
// 敵種 kind0-4/9 行為與計分、連鎖誘爆、道具魚->支援機、Boss HP25、
// WINDEPTH.DAT 20關參數原樣（js/data.js）。詳見證據帳本。
window.WinDepthGame = (function () {
  var W = 512, H = 384;
  var api = null;
  var state = 'title'; // title|ready|play|hit|clear|gameover|name|rank
  var frame = 0, stateTimer = 0, acc = 0;
  var score = 0, stageScore = 0, maxHit = 0, left = 4, stage = 1, loopCount = 1;
  var player = { x: 224, y: 38, alive: true };
  var bombs = [], enemies = [], ebullets = [], explosions = [], smallExpl = [], popups = [], items = [];
  var norma = 0, normaInit = 0, enemyMax = 0, weights = [], itemFishState = 0; // 0未觸發 1待生成 2已生成（原版 +0x4554）
  var turbo = false, extraKeys = {}, active = false;
  var challengeRows = [], challengeLeft = 0;
  var plane = null;
  var boss = null;
  var titleTimer = 0, showRank = false;
  var rankKey = 'windepth_rank_v1';
  var rankDefaults = [];
  for (var i = 0; i < 10; i++) rankDefaults.push({ score: 3000, stage: 8, maxhit: 10, name: 'BIO_100%', date: '97/09/28' });
  var rank = rankDefaults;
  var pendingRank = -1;

  var ENEMY_SPRITE = {
    0: ['NSUB_L#0', 'NSUB_R#0'], 1: ['SUB_L#0', 'SUB_R#0'], 2: ['GOLD_L#0', 'GOLD_R#0'],
    4: null, 9: ['FISH_L#0', 'FISH_R#0']
  };
  var ENEMY_SIZE = { 0: [64, 32], 1: [64, 32], 2: [64, 32], 3: [32, 32], 4: [64, 32], 9: [32, 32] };

  function rand(n) { return Math.floor(Math.random() * n); }
  function stageData(s) { return window.WINDEPTH_STAGES[String(s)]; }
  function isChallenge(s) { var d = stageData(s); return d && d.mode === 'Challenge'; }
  function isBoss(s) { return s === 19; }

  function start(a) {
    api = a; active = true;
    rank = Engine.loadRank(rankKey, rankDefaults);
    toTitle();
  }
  function stop() { active = false; GameAudio.stopBgm(); }
  // 原版鍵位補齊（engine 未映射）：H/L、數字鍵盤4/6 移動；T Turbo（5ms）/N 正常（50ms）（0x4083f0）
  window.addEventListener('keydown', function (e) {
    if (!active || (e.target && e.target.tagName === 'INPUT')) return;
    extraKeys[e.key] = true;
    if (e.key === 't' || e.key === 'T') turbo = true;
    if (e.key === 'n' || e.key === 'N') turbo = false;
  });
  window.addEventListener('keyup', function (e) { extraKeys[e.key] = false; });

  function toTitle() {
    state = 'title'; frame = 0; titleTimer = 0; showRank = false;
    score = 0; stage = 0; left = 4;
    setupStage(0, true);
    GameAudio.playBgm('Windepth');
    showTitlePanel();
  }

  function showTitlePanel() {
    api.showPanel(
      '<h2>WinDepth</h2>' +
      '<p class="center">戰艦投下深水炸彈，擊沉潛艇與海怪。<br>爆炸會誘爆附近敵人，連鎖得分倍增——但自己也可能被捲入！</p>' +
      '<p>操作：← → 移動（或滑鼠移動）<br>Z／空白鍵：左側投彈　X／Enter：右側投彈<br>手機：左右按鈕移動，「左投」「右投」投彈<br>共 20 關（普通／挑戰／魔王），殘艦 LEFT 初始 4。</p>' +
      '<button id="wd-start" type="button">開始遊戲</button>' +
      '<button id="wd-rank" type="button">排行榜</button>' +
      '<button id="wd-menu" type="button">回選單</button>');
    document.getElementById('wd-start').onclick = function () { api.hidePanel(); newGame(); };
    document.getElementById('wd-rank').onclick = function () { showRankPanel(true); };
    document.getElementById('wd-menu').onclick = function () { api.backToMenu(); };
  }

  function rankHtml(highlight) {
    var html = '<table class="rank-table"><tr><td>名次</td><td class="score">分數</td><td>關卡</td><td>最大連鎖</td><td>名字</td><td>日期</td></tr>';
    rank.forEach(function (r, idx) {
      var style = idx === highlight ? ' style="color:#ffe94d;font-weight:bold"' : '';
      html += '<tr' + style + '><td>' + String(idx + 1).padStart(2, '0') + '</td><td class="score">' + String(r.score).padStart(8, '0') + '</td><td>' +
        r.stage + '</td><td>' + r.maxhit + '</td><td>' + escapeHtml(r.name) + '</td><td>' + r.date + '</td></tr>';
    });
    return html + '</table>';
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function showRankPanel(fromTitle) {
    api.showPanel('<h2>排行榜（Top 10）</h2>' + rankHtml(pendingRank) +
      '<button id="wd-back" type="button">返回</button>');
    document.getElementById('wd-back').onclick = function () {
      if (fromTitle) showTitlePanel(); else toTitle();
    };
  }

  function newGame() {
    score = 0; maxHit = 0; left = 4; stage = 1; loopCount = 1; pendingRank = -1;
    GameAudio.sfx('start');
    GameAudio.playBgm('Windepth');
    setupStage(stage, false);
    state = 'play'; stateTimer = 0; // 原版 STAGE/READY 為進行中前50幀覆蓋顯示，非獨立狀態
  }

  function setupStage(s, demo) {
    var d = stageData(s);
    bombs = []; enemies = []; ebullets = []; explosions = []; smallExpl = []; popups = []; items = [];
    plane = null; boss = null;
    player.x = 224; player.y = 38; player.alive = true;
    stageScore = 0; frame = 0; itemFishState = 0;
    if (!d) return;
    if (d.mode === 'Challenge') {
      challengeRows = d.rows.slice();
      challengeLeft = challengeRows.length;
      norma = 0; enemyMax = 99; weights = [];
    } else {
      var row = d.rows[0];
      norma = normaInit = row[0];
      enemyMax = row[1];
      weights = row.slice(3, 8);
      challengeRows = []; challengeLeft = 0;
    }
    if (isBoss(s) && !demo) {
      var fromLeft = Math.random() < 0.5;
      boss = {
        x: fromLeft ? -128 : 512, y: 208, vx: fromLeft ? 6 : -6, vy: 0, ay: -1,
        hp: 25, state: 1, timer: 0, shotTimer: 0, interval: 35, flash: 0,
        dead: false, deadTimer: 0, toggle: 0, faceVx: fromLeft ? 6 : -6
      };
    }
  }

  function spawnEnemy(kind, x, y, vx, vy, challenge, vchange, nvx, nvy) {
    var size = ENEMY_SIZE[kind] || [64, 32];
    enemies.push({
      kind: kind, x: x, y: y, vx: vx, vy: vy || 0, w: size[0], h: size[1],
      anim: 0, animFrame: 0, facing: vx < 0 ? -1 : 1, shots: 0, timer: 0, brainState: 1, brainTimer: 0,
      challenge: !!challenge, vchange: vchange || 0, nvx: nvx || 0, nvy: nvy || 0,
      targetY: y, dead: false
    });
  }

  function spawnNormal() {
    if (norma <= 0 || enemies.length >= enemyMax) return;
    var sum = weights.reduce(function (a, b) { return a + b; }, 0);
    if (sum <= 0) return;
    var r = rand(sum), kind = 0, accw = 0;
    for (var k = 0; k < weights.length; k++) { accw += weights[k]; if (r < accw) { kind = k; break; } }
    var fromLeft = Math.random() < 0.5;
    if (kind === 3) {
      spawnEnemy(3, rand(480), 384, 0, -1);
      return;
    }
    var y, speed;
    if (kind === 0) { y = 80 + 8 * rand(10); speed = 3 + rand(4); }
    else if (kind === 1) { y = 128 + 8 * rand(20); speed = 1 + rand(5); }
    else if (kind === 2) { y = 256 + 8 * rand(12); speed = 1 + rand(3); }
    else { y = 160 + 8 * rand(18); speed = 4; } // 原版初速 ±4（0x4052bc），之後加速至 ±6
    if (state === 'title' && (kind === 0 || kind === 1) && y > 128 && y < 224) return; // 原版 demo 取消帶（0x405155/0x4051eb）
    spawnEnemy(kind, fromLeft ? -64 : 512, y, fromLeft ? speed : -speed, 0);
  }

  function spawnItemFish() {
    var fromLeft = Math.random() < 0.5;
    var y = 112 + 8 * rand(22);
    spawnEnemy(9, fromLeft ? -32 : 512, y, fromLeft ? 2 : -2, 0);
    enemies[enemies.length - 1].targetY = y - 8 + (rand(2) << 4); // 原版目標深度 y±8（0x40541f）
  }

  function spawnChallengeRow(row) {
    var t = row[0], kind = row[1], coord = row[2], vx = row[3], vy = row[4];
    var vchange = row[5], nvx = row[6], nvy = row[7];
    if (kind === 3) {
      spawnEnemy(kind, coord << 5, 384, vx, vy, true, vchange, nvx, nvy);
    } else {
      spawnEnemy(kind, vx < 0 ? 512 : -64, coord * 8 + 80, vx, vy, true, vchange, nvx, nvy);
    }
  }

  function addScore(n, x, y, chain) {
    score += n; stageScore += n;
    // 原版彈出顯示「基礎分 × 連鎖」（0x402cb0：chain>1 時顯示 n/chain 與 X 圖塊+chain），位置 x+(chain>1?8:16), y+24
    if (x != null) {
      var c = chain || 1;
      popups.push({ x: x + (c > 1 ? 8 : 16), y: y + 24, n: c > 1 ? Math.round(n / c) : n, chain: c, timer: 30 });
    }
  }

  function explode(x, y, chain, total) {
    explosions.push({ x: x, y: y, state: 1, timer: 0, chain: chain || 1, total: total || 1 });
    GameAudio.sfx('burn', 0.5);
  }

  function killEnemy(e, chain, total) {
    e.dead = true;
    var c = Math.min(10, chain || 1);
    var base = e.kind === 9 ? 100 : (e.kind + 1) * 10;
    addScore(base * c, e.x + e.w / 2 - 32, e.y + e.h / 2 - 32, c);
    if ((total || 1) > maxHit) maxHit = total || 1; // MAXHIT=連鎖總擊沉數（原版爆炸 +0x10 累計）
    explode(e.x + e.w / 2 - 32, e.y + e.h / 2 - 32, c + 1, total || 1);
    norma--;
    if (itemFishState === 0 && normaInit > 0 && norma === Math.floor(normaInit / 3) * 2) itemFishState = 1;
    if (e.kind === 9 && !isChallenge(stage) && state === 'play') {
      items.push({ x: e.x + e.w / 2 - 8, y: e.y + e.h / 2 - 8, timer: 0, stopped: false });
    }
  }


  function hitPlayer() {
    if (state !== 'play' || !player.alive) return;
    player.alive = false;
    explode(player.x, player.y - 16, 1);
    left--;
    player.x = 224; // 原版立即重設（0x402eb0）
    if (left < 0) { left = 0; state = 'gameover'; } else state = 'hit';
    stateTimer = 0;
  }

  function dropBomb(side) {
    var mine = bombs.filter(function (b) { return !b.plane; }).length;
    if (mine >= 4 || !player.alive) return;
    bombs.push({ x: side === 'left' ? player.x : player.x + 48, y: player.y, vy: 3, anim: 0, plane: false });
    GameAudio.sfx('drop', 0.7);
  }

  function enemyShoot(e) {
    if (state !== 'play' || isChallenge(stage)) return;
    if (e.kind === 1 && rand(120) === 0) {
      ebullets.push({ kind: 0, x: e.x + 12, y: e.y, vx: 0, vy: -2, anim: 0 });
      GameAudio.sfx('eneshot', 0.35);
    } else if (e.kind === 2 && rand(120) === 0) {
      ebullets.push({ kind: 1, x: e.x + 12, y: e.y, vx: 0, vy: -6, anim: 0 });
      GameAudio.sfx('eneshot', 0.35);
    } else if (e.kind === 4 && Math.abs(e.vx) < 4 && e.shots < 3 && rand(30) === 0) {
      e.shots++;
      ebullets.push({ kind: 2, x: e.x + 12, y: e.y, vx: 0, vy: -12, anim: 0 });
      GameAudio.sfx('eneshot', 0.4);
    }
  }

  function step(actions) {
    frame++;
    if (state === 'title') {
      titleTimer++;
      // demo：Stage 0 生成與移動，不射擊
      for (var s = 0; s < 33; s++) if (rand(300) === 0) spawnNormal();
      updateEnemies(true);
      updateExplosions();
      return;
    }
    if (state === 'hit') {
      stateTimer++;
      updateExplosions(); updatePopups();
      if (stateTimer > 20) { player.alive = true; state = 'play'; }
      return;
    }
    if (state === 'clear') {
      stateTimer++;
      updateExplosions(); updatePopups();
      if (stateTimer > 40) nextStage();
      return;
    }
    if (state === 'gameover') {
      stateTimer++;
      updateExplosions();
      if (stateTimer > 80) finishGame();
      return;
    }
    if (state !== 'play') return;

    // 玩家移動：鍵盤/觸控方向，或滑鼠追蹤（原版滑鼠控制 ±4）
    var d = Engine.dir();
    if (extraKeys['h'] || extraKeys['H'] || extraKeys['4']) d = -1;
    if (extraKeys['l'] || extraKeys['L'] || extraKeys['6']) d = 1;
    if (d !== 0) player.x += d * 4;
    else if (Engine.mouseX != null) {
      if (Engine.mouseX < player.x) player.x -= 4;
      else if (Engine.mouseX > player.x + 64) player.x += 4;
    }
    player.x = Engine.clamp(player.x, 0, 448);

    actions.forEach(function (a) {
      if (a === 'fire') dropBomb('left');
      if (a === 'sub' || a === 'confirm') dropBomb('right'); // Enter=右投（原版按鈕2）
    });

    // 生成
    if (isChallenge(stage)) {
      challengeRows = challengeRows.filter(function (row) {
        if (row[0] === frame) { spawnChallengeRow(row); challengeLeft--; return false; }
        return true;
      });
    } else if (!isBoss(stage)) {
      if (itemFishState === 1 && norma > 0 && enemies.length < enemyMax) { itemFishState = 2; spawnItemFish(); }
      for (var i = 0; i < 33; i++) if (rand(300) === 0) spawnNormal();
    }

    updateBombs();
    updateEnemies(false);
    updateBullets();
    updateExplosions();
    updateItems();
    updatePlane();
    updatePopups();
    if (boss) updateBoss();

    // 過關判定
    if (isBoss(stage)) {
      if (boss && boss.state === 10) stageClear();
    } else if (isChallenge(stage)) {
      if (challengeLeft <= 0 && enemies.length === 0) stageClear();
    } else {
      if (norma <= 0 && enemies.length === 0) stageClear();
    }
  }

  function stageClear() {
    if (state !== 'play') return;
    state = 'clear'; stateTimer = 0;
  }
  function nextStage() {
    stage++;
    if (stage > 20) { score += 1; stage = 1; loopCount++; }
    setupStage(stage, false);
    state = 'play'; stateTimer = 0;
  }

  function updateBombs() {
    bombs.forEach(function (b) { b.y += b.vy; b.anim++; });
    bombs = bombs.filter(function (b) { return b.y <= H; });
    // 爆雷命中敵人
    bombs.forEach(function (b) {
      if (b.hit) return;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (e.dead) continue;
        if (b.x + 8 > e.x && b.x < e.x + e.w - 8 && b.y + 8 > e.y && b.y < e.y + e.h - 8) {
          b.hit = true;
          killEnemy(e, 1);
          break;
        }
      }
      if (!b.hit && boss && !boss.dead) {
        if (b.x + 8 > boss.x && b.x < boss.x + 120 && b.y + 8 > boss.y + 8 && b.y < boss.y + 54) {
          b.hit = true;
          boss.hp--;
          if (boss.hp > 0) {
            boss.flash = 5; // 原版受擊閃爍計數（火花小爆炸），無 HP 條
            addScore(500, b.x - 24, b.y - 24);
          } else if (!boss.dead) {
            boss.dead = true; boss.state = 9; boss.deadTimer = 0; boss.shotTimer = 0; boss.interval = 180;
            boss.faceVx = boss.vx; boss.vx = 0; boss.vy = 0; boss.ay = 0;
            popups.push({ x: boss.x + 48, y: boss.y + 24, n: 0, chain: 1, timer: 30 });
          }
          smallExpl.push({ x: b.x - 4, y: b.y - 4, state: 1, timer: 0 });
          GameAudio.sfx('burn', 0.4);
        }
      }
    });
    bombs = bombs.filter(function (b) { return !b.hit; });
    enemies = enemies.filter(function (e) { return !e.dead; });
  }

  function sgn(v) { return v > 0 ? 1 : (v < 0 ? -1 : 0); }
  function stepToward(cur, target) { return cur + sgn(target - cur); }

  function updateEnemies(demo) {
    var alt = (frame % 2 === 0); // 原版 61f8 隔幀旗標
    enemies.forEach(function (e) {
      e.anim++;
      if (alt) e.animFrame++;
      if (e.vx !== 0) e.facing = sgn(e.vx);
      if (e.challenge && e.vchange > 0) {
        e.vchange--;
        if (e.vchange === 0) { e.vx = e.nvx; e.vy = e.nvy; }
      }
      if (e.kind === 3 && !e.challenge) {
        e.brainTimer++;
        if (e.brainTimer > 40) { e.brainTimer = 0; e.brainState = e.brainState === 1 ? 2 : 1; }
        if (alt) {
          if (e.brainState === 2) {
            var maxVx = e.y < 120 ? 3 : 1;
            e.vx = stepToward(e.vx, sgn(player.x - e.x + 16) * maxVx);
            e.vy = stepToward(e.vy, sgn(60 - e.y) * 3);
          } else { e.vx = stepToward(e.vx, 0); e.vy = stepToward(e.vy, 0); }
        }
        if (!demo && player.alive && state === 'play' &&
            e.x + e.w - 16 > player.x && e.x < player.x + 48 &&
            e.y + e.h - 4 > player.y && e.y < player.y + 28) {
          e.dead = true;
          hitPlayer();
        }
      }
      if (e.kind === 4 && !e.challenge && alt) {
        var nearShip = e.shots < 2 && e.x + e.w - 8 > player.x && e.x < player.x + 56;
        e.vx = stepToward(e.vx, sgn(e.vx || e.facing) * (nearShip ? 2 : 6));
      }
      if (e.kind === 9 && !e.challenge) e.vy += sgn(e.targetY - e.y); // 原版彈簧：每幀 ±1（0x405740）
      e.x += e.vx; e.y += e.vy;
      if (!demo) enemyShoot(e);
    });
    enemies = enemies.filter(function (e) {
      return !e.dead && e.x >= -64 && e.x <= 512 && e.y >= -32 && e.y <= 384;
    });
  }

  function updateBullets() {
    ebullets.forEach(function (b) {
      b.anim++;
      if (b.kind === 1) {
        // 原版整數追蹤（0x406a3b）：y>180（Boss關 y>120）時 vx 每幀朝艦 ±1，夾限 ±6；否則每幀朝 0 衰減 1
        var threshold = isBoss(stage) ? 120 : 180;
        if (b.y > threshold) b.vx = Engine.clamp(b.vx + sgn(player.x - b.x + 24), -6, 6);
        else b.vx = stepToward(b.vx, 0);
      }
      b.x += b.vx; b.y += b.vy;
      if (player.alive && state === 'play' && b.x > player.x && b.x < player.x + 48 &&
          b.y + 8 > player.y && b.y < player.y + 24) {
        b.hit = true;
        hitPlayer();
      }
    });
    ebullets = ebullets.filter(function (b) {
      return !b.hit && b.y >= -32 && b.x >= -32 && b.x <= 512;
    });
  }

  function updateExplosions() {
    var alt = (frame % 2 === 0);
    explosions.forEach(function (ex) {
      ex.timer++;
      if (alt) ex.state++;
      if (ex.state >= 2 && ex.state <= 5 && state === 'play') {
        enemies.slice().forEach(function (e) {
          if (!e.dead && ex.x + 56 > e.x && ex.x < e.x + e.w - 8 &&
              ex.y + 56 > e.y && ex.y < e.y + e.h - 8 &&
              e.x > -32 && e.x < 480 && e.y > -32 && e.y < 414) {
            ex.total++;
            killEnemy(e, ex.chain, ex.total);
          }
        });
        enemies = enemies.filter(function (e) { return !e.dead; });
        if (player.alive && ex.x + 40 > player.x && ex.x < player.x + 40 &&
            ex.y + 56 > player.y && ex.y < player.y + 28) hitPlayer();
      }
    });
    explosions = explosions.filter(function (ex) { return ex.state < 9; });
    smallExpl.forEach(function (ex) { ex.timer++; if (alt) ex.state++; });
    smallExpl = smallExpl.filter(function (ex) { return ex.state < 5; });
  }

  function updateItems() {
    items.forEach(function (it) {
      if (!it.stopped) {
        it.y -= 2;
        if (it.y < 54) it.stopped = true;
      } else it.timer++;
      if (player.alive && state === 'play' && it.x + 8 > player.x && it.x < player.x + 56 &&
          it.y > player.y && it.y < player.y + 24) {
        it.got = true;
        GameAudio.sfx('item');
        if (!plane) { // 原版支援機同時僅一架（0x406c91）
          plane = { x: -64, y: 10, timer: 0 };
          GameAudio.sfx('plane', 0.6);
        }
      }
    });
    items = items.filter(function (it) { return !it.got && it.timer <= 100; });
  }

  function updatePlane() {
    if (!plane) return;
    plane.x += 6; plane.timer++;
    if (plane.timer > 6) {
      plane.timer = 0;
      bombs.push({ x: plane.x + 24, y: plane.y + 16, vy: 5, anim: 0, plane: true });
    }
    if (plane.x > 512) plane = null;
  }

  function updatePopups() {
    popups.forEach(function (p) { p.timer--; }); // 原版靜止顯示 30 幀，不上浮
    popups = popups.filter(function (p) { return p.timer > 0; });
  }

  function updateBoss() {
    var b = boss;
    // 受擊火花（原版 flash 計數期間隨機小爆炸，0x405d42），無 HP 條
    if (b.flash > 0 && !b.dead) {
      var sx = Math.abs(b.vx) > 4 && b.vx >= 0 ? b.x + 64 + rand(48) : b.x + rand(112);
      smallExpl.push({ x: sx, y: b.y + rand(48), state: 1, timer: 0 });
      b.flash--;
    }
    if (b.dead) {
      b.deadTimer++;
      explode(b.x + rand(144) - 16, b.y + (rand(64) - 8), 1);
      if (rand(5) === 0) popups.push({ x: b.x + (rand(128) - 32) + 16, y: b.y + (rand(64) - 32) + 24, n: 0, chain: 1, timer: 30 });
      if (b.deadTimer >= 180 && b.state === 9) {
        b.state = 10;
        [[0,-24],[0,24],[64,-24],[64,24]].forEach(function (o) {
          popups.push({ x: b.x + o[0] + 16, y: b.y + o[1] + 24, n: 0, chain: 1, timer: 30 });
        });
        addScore(30000, b.x + 32, b.y);
      }
      return;
    }
    // 垂直振盪：|vy|>=8 時 ay 反向，vy+=ay（0x405aa2）
    if (Math.abs(b.vy) >= 8) b.ay = -b.ay;
    b.vy += b.ay;
    var nx = b.x + b.vx;
    if (nx <= -160 || nx >= 544) {
      var dir = -sgn(b.vx);
      if (b.hp <= 10 && rand(10) < 6) {
        b.state = 3; b.y = 192; b.vx = dir * 10; b.vy = 0; b.ay = 0; b.interval = 500;
      } else if (b.hp <= 20 && rand(10) < 6) {
        b.state = 2; b.y = 104; b.vx = dir * 12; b.vy = 0; b.ay = 0; b.interval = 8;
      } else {
        if (b.state !== 1) { b.y = 176 + 8 * rand(8); b.vy = 0; b.ay = -1; }
        b.state = 1; b.vx = dir * 6; b.interval = 25;
      }
      b.timer = 0; b.shotTimer = 0;
    }
    if (b.state === 3) { b.timer++; if (b.timer > 15) { b.state = 4; b.vx = sgn(b.vx) * 4; b.vy = 0; b.ay = 0; b.interval = 5; b.timer = 0; b.shotTimer = 0; } }
    else if (b.state === 4) { b.timer++; if (b.timer > 40) { b.state = 5; b.vx = sgn(b.vx) * 16; b.vy = 0; b.ay = 0; b.interval = 500; b.timer = 0; b.shotTimer = 0; } }
    b.x += b.vx; b.y += b.vy;
    b.faceVx = b.vx;
    // 射擊（0x405fbe）：計時達間隔且朝向側在畫面內
    b.shotTimer++;
    if (b.shotTimer >= b.interval && ((b.vx < 0 && b.x >= 0) || (b.vx > 0 && b.x <= 384))) {
      b.shotTimer = 0;
      var front = b.vx >= 0 ? 72 : 0;
      if (b.state === 1) {
        ebullets.push({ kind: 1, x: b.x + 11 + front, y: b.y + 20, vx: sgn(b.vx) * 6, vy: -6, anim: 0 });
        ebullets.push({ kind: 1, x: b.x + 29 + front, y: b.y + 20, vx: sgn(b.vx) * 6, vy: -6, anim: 0 });
        GameAudio.sfx('eneshot', 0.4);
      } else if (b.state === 2) {
        ebullets.push({ kind: 0, x: b.x + 56, y: b.y + 12, vx: 0, vy: -3, anim: 0 });
      } else if (b.state === 4) {
        b.toggle = b.toggle ? 0 : 1;
        var bx = b.x + (b.toggle ? 29 : -7) + (b.vx >= 0 ? 54 : 0);
        ebullets.push({ kind: 3, x: bx, y: b.y + 20, vx: sgn(b.vx) * 16, vy: -16, anim: 0 });
        GameAudio.sfx('eneshot', 0.4);
      }
    }
  }

  function finishGame() {
    var qualifies = score > rank[9].score;
    if (qualifies) {
      state = 'name';
      GameAudio.playBgm('NAMEINN');
      var d = new Date();
      var dateStr = String(d.getFullYear()).slice(2) + '/' +
        String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
      api.showPanel('<h2>遊戲結束</h2><p class="center">分數 ' + score + '　到達第 ' + stage +
        ' 關　最大連鎖 ' + maxHit + '<br>恭喜進入排行榜！請輸入名字：</p>' +
        '<p class="center"><input type="text" id="wd-name" maxlength="8" value=""></p>' +
        '<button id="wd-ok" type="button">登錄</button>');
      document.getElementById('wd-ok').onclick = function () {
        var name = (document.getElementById('wd-name').value || '').toUpperCase().replace(/[^ -_]/g, '').slice(0, 8); // 原版上限8字、字元表0x20-0x5F
        rank.push({ score: score, stage: stage, maxhit: maxHit, name: name, date: dateStr });
        rank.sort(function (a, b) { return b.score - a.score; });
        pendingRank = rank.findIndex(function (r) { return r.score === score && r.name === name; });
        rank = rank.slice(0, 10);
        Engine.saveRank(rankKey, rank);
        GameAudio.playBgm('Windepth');
        showRankPanel(false);
        state = 'rank';
      };
    } else {
      state = 'rank';
      api.showPanel('<h2>遊戲結束</h2><p class="center">分數 ' + score + '　到達第 ' + stage +
        ' 關　最大連鎖 ' + maxHit + '</p>' + rankHtml(-1) +
        '<button id="wd-again" type="button">再玩一次</button>' +
        '<button id="wd-title" type="button">回標題</button>' +
        '<button id="wd-menu2" type="button">回選單</button>');
      document.getElementById('wd-again').onclick = function () { api.hidePanel(); newGame(); };
      document.getElementById('wd-title').onclick = function () { toTitle(); };
      document.getElementById('wd-menu2').onclick = function () { api.backToMenu(); };
    }
  }

  function onPauseKey() {
    if (['title','rank','name','gameover'].indexOf(state) >= 0) return;
    if (api.isPaused()) { api.setPaused(false); api.hidePanel(); return; }
    api.setPaused(true);
    api.showPanel('<h2>暫停</h2><p>操作：← → 移動、Z 左投、X 右投（或滑鼠移動＋左右鍵）。<br>' +
      '擊沉敵人達 Norma 過關；爆炸誘爆連鎖得分倍增，小心捲入自己。</p>' +
      '<button id="wd-resume" type="button">繼續</button>' +
      '<button id="wd-restart" type="button">重新開始</button>' +
      '<button id="wd-quit" type="button">回選單</button>');
    document.getElementById('wd-resume').onclick = function () { api.setPaused(false); api.hidePanel(); };
    document.getElementById('wd-restart').onclick = function () { api.setPaused(false); api.hidePanel(); newGame(); };
    document.getElementById('wd-quit').onclick = function () { api.setPaused(false); api.backToMenu(); };
  }

  // ---------- 繪圖 ----------
  function drawBackground() {
    var ctx = Engine.ctx;
    for (var x = 0; x < W; x += 64) {
      Engine.drawSprite('SKY#0', x, 0);
      Engine.drawSprite('SEA01#0', x, 64);
      Engine.drawSprite('SEA02#0', x, 128);
      Engine.drawSprite('SEA02#0', x, 192);
      Engine.drawSprite('SEA02#0', x, 256);
      Engine.drawSprite('SEA03#0', x, 320);
    }
  }

  function enemySprite(e) {
    var left = e.facing < 0;
    if (e.kind === 3) return 'BRAIN' + (1 + (e.animFrame % 2)) + '#0';
    if (e.kind === 4) return (left ? 'SWIM_L' : 'SWIM_R') + (1 + (e.animFrame % 3)) + '#0';
    var pair = ENEMY_SPRITE[e.kind];
    return pair ? pair[left ? 0 : 1] : 'SUB_L#0';
  }

  function draw() {
    var ctx = Engine.ctx;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (state === 'title') {
      drawBackground();
      enemies.forEach(function (e) { Engine.drawSprite(enemySprite(e), e.x, e.y); });
      Engine.drawSprite('YAMABOKU#0', 224, 38);
      // 原版標題：WDLOGO4(20,160)+FIREWALL捲動(每幀16px)，與排名表每120幀交替（0x4076bc；面板覆蓋時仍繪製底圖）
      if (Math.floor(titleTimer / 120) % 2 === 0) {
        var fireX = 24 - ((frame * 16) % 450);
        Engine.drawSprite('FIREWALL#0', fireX, 160);
        Engine.drawSprite('FIREWALL#0', fireX + 450, 160);
        Engine.drawSprite('WDLOGO4#0', 20, 160);
      }
      drawHud();
      return;
    }
    drawBackground();
    // 道具
    items.forEach(function (it) {
      if (it.timer >= 60 && frame % 2 === 0) return; // 原版 timer>=60 隔幀閃爍（0x4072bc）
      Engine.drawSprite('ITEM1#0', it.x, it.y);
    });
    enemies.forEach(function (e) { Engine.drawSprite(enemySprite(e), e.x, e.y); });
    if (boss && boss.state < 10) {
      // 原版兩半靜態圖（0x406fad）：左向 L1+L2、右向 R2+R1，無翻轉/動畫/HP條
      if (boss.faceVx < 0) {
        Engine.drawSprite('BOSS_L1#0', boss.x, boss.y);
        Engine.drawSprite('BOSS_L2#0', boss.x + 64, boss.y);
      } else {
        Engine.drawSprite('BOSS_R2#0', boss.x, boss.y);
        Engine.drawSprite('BOSS_R1#0', boss.x + 64, boss.y);
      }
    }
    if (plane) Engine.drawSprite('PLANE#0', plane.x, plane.y);
    bombs.forEach(function (b) {
      var name = b.plane ? 'PBOMB' + (1 + (Math.floor(b.anim / 4) % 3)) : 'BOMB' + (1 + [0, 0, 1, 0, 2][Math.floor(b.anim / 3) % 5]);
      Engine.drawSprite(name + '#0', b.x, b.y);
    });
    ebullets.forEach(function (b) {
      if (b.kind === 0) Engine.drawSprite('CRACK' + (1 + (Math.floor(b.anim / 4) % 3)) + '#0', b.x, b.y);
      else if (b.kind === 2) Engine.drawSprite('FIRE1#0', b.x, b.y);
      else if (b.kind === 3) Engine.drawSprite(b.vx < 0 ? 'FIRE2_L#0' : 'FIRE2_R#0', b.x, b.y);
      else {
        var tier = Math.abs(b.vx) >= 5 ? 3 : (Math.abs(b.vx) >= 3 ? 2 : 1);
        var idx = b.vx === 0 ? 'MISSLE0' : 'MISSLE' + tier + (b.vx < 0 ? 'L' : 'R');
        Engine.drawSprite(idx + '#0', b.x, b.y);
      }
    });
    if (player.alive && state !== 'gameover') Engine.drawSprite('YAMABOKU#0', player.x, player.y);
    explosions.forEach(function (ex) { Engine.drawSprite('BURN' + ex.state + '#0', ex.x, ex.y); });
    smallExpl.forEach(function (ex) { Engine.drawSprite('S_BURN' + ex.state + '#0', ex.x, ex.y); });
    popups.forEach(function (p) {
      Engine.text(String(p.n), p.x, p.y, 14, '#ffe94d', 'left', true);
      if (p.chain > 1) {
        var xw = String(p.n).length * 8;
        Engine.drawSprite('X#0', p.x + xw, p.y); // 原版 X 圖塊（tile72，0x402a1a）
        Engine.text(String(p.chain), p.x + xw + 8, p.y, 14, '#ff9d4d', 'left', true);
      }
    });
    drawHud();
    if (state === 'play' && frame < 50) {
      if (isChallenge(stage)) {
        Engine.drawSprite('CHALLENG#0', 180, 180);
        Engine.drawSprite('STAGE#0', 276, 180);
        Engine.text(String(stage), 324, 180, 16, '#ffb3e6', 'left', true);
      } else {
        Engine.drawSprite('STAGE#0', 228, 180);
        Engine.text(String(stage), 276, 180, 16, '#ffb3e6', 'left', true);
      }
      Engine.drawSprite('READY#0', 236, 220);
    } else if (state === 'clear') {
      Engine.drawSprite('CLEAR#0', 232, 200);
      if (isChallenge(stage)) {
        Engine.drawSprite('TOTAL#0', 212, 240);
        Engine.text(String(stageScore), 260, 240, 16, '#7dff7d', 'left', true);
      }
    } else if (state === 'gameover') {
      Engine.drawSprite('GAMEOVER#0', 220, 200);
    }
  }

  function drawHud() {
    Engine.drawSprite('SCORE#0', 8, 2);
    Engine.text(String(score).padStart(8, '0'), 54, 2, 15, '#ffd81f', 'left', true);
    Engine.drawSprite('HISCORE#0', 222, 2);
    Engine.text(String(Math.max(score, rank[0].score)).padStart(8, '0'), 284, 2, 15, '#ffd81f', 'left', true);
    Engine.drawSprite('LEFT#0', 460, 2);
    Engine.text(String(Math.max(0, left)), 500, 2, 15, '#fff', 'left', true);
    // 原版 HUD 僅 SCORE/HISCORE/LEFT（0x4073e1），無剩餘敵人/還需擊沉/關號底欄
  }

  function update(dt, actions) {
    acc += dt;
    var first = true;
    var interval = turbo ? 0.005 : 0.05; // 原版幀間隔 50ms，Turbo 5ms
    while (acc >= interval) {
      acc -= interval;
      step(first ? actions : []);
      first = false;
      if (acc > 0.25) acc = 0;
      if (turbo && acc > 0.05) acc = 0;
    }
    if (first && actions.length && state === 'play') {
      // 保證短按投彈不遺失：即使本幀未到邏輯步也先處理
      actions.forEach(function (a) {
        if (a === 'fire') dropBomb('left');
        if (a === 'sub') dropBomb('right');
      });
    }
  }

  return {
    title: 'WinDepth', W: W, H: H, hasSub: true,
    touchLabels: ['左投', '右投'], touchSwap: true,
    touchAxis: function () { return 'x'; },
    start: start, stop: stop, update: update, draw: draw, onPauseKey: onPauseKey,
    gotoStage: function (n) { stage = n; setupStage(stage, false); state = 'play'; stateTimer = 0; }, // 測試用跳關（無 UI 入口）
    debug: function () {
      return { state: state, stage: stage, score: score, left: left, norma: norma,
               enemies: enemies.length, playerX: player.x, enemyXs: enemies.map(function(e){return e.x;}), bossX: boss ? boss.x : null, bossVx: boss ? boss.vx : null, bossY: boss ? boss.y : null, bombs: bombs.length, bossHp: boss ? boss.hp : null };
    }
  };
})();
