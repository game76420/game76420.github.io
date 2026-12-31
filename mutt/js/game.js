// Fleabag vs. Mutt HTML5 重製
// 玩法數值依原版 SWF 反編譯證據（見 EVIDENCE.md）：
//  - 舞台 600x430、20fps；蓄力 p=1..33，每幀(50ms)+1，放開投擲
//  - 風 z：一般模式 {0,-7..-1,7..2}（有0無+1，DefineSprite_216）；exp 模式 -1/0/1
//  - 狗 qq = p - z，貓 qq = p + z；qq 決定落點與傷害（查表）
//  - 體力條 22 單位，回復 +7，傷害>=13 出現繃帶
//  - 道具每種整場一次、每回合限一種；回復會用掉回合；雙重投擲同力量同風再丟
//  - 電腦力量：新手 p=21、普通 p=22、放馬過來 p=20（原版電腦貓數值；
//    v45 1P 可選貓/狗，電腦改當另一方時沿用同一 p 表，期望傷害相近）；
//    1 人模式電腦方無道具，玩家方道具照常
//  - 回合計時 152 幀 = 7.6 秒，4 秒後出現時鐘，逾時跳過回合
(function () {
  'use strict';

  var W = 600, H = 430;
  var HP_MAX = 22, HEAL = 7, BANDAGE_AT = 13;
  var TURN_TIME = 7550, CLOCK_SHOW_AFTER = 3950; // timer sprite 152幀：第80幀(3.95s)出時鐘、第152幀(7.55s)逾時
  var AI_P = { 1: 21, 2: 22, 3: 20 };
  // qq -> [一般傷害, 大力投擲傷害]（原版血條加值逐幀加總）
  var DAMAGE = {
    dog: { 18: [2, 2], 19: [3, 3], 20: [5, 9], 21: [2, 3], 22: [3, 4] },
    cat: { 17: [1, 2], 18: [1, 2], 19: [2, 3], 20: [6, 9], 21: [2, 4], 22: [2, 3] }
  };
  // 反應標籤 tier：狗 gh2=18/19/21,gh3=20,gh4=22；貓 ph3=17/18/19/21,ph2=20,ph4=22（analyze.txt）
  var REACT_TIER = { dog: { 18: 2, 19: 2, 20: 3, 21: 2, 22: 4 },
                     cat: { 17: 3, 18: 3, 19: 3, 20: 2, 21: 3, 22: 4 } };
  // 命中結算分幀：qq -> {react:反應幀, steps:[[幀,傷害],[幀,大力傷害]]}（軌跡 sprite 腳本）
  var HIT_STEPS = {
    dog: { 18: { r: 19, s: [[20, 1, 1], [21, 1, 1]] },
           19: { r: 19, s: [[19, 1, 1], [20, 1, 1], [21, 1, 1]] },
           20: { r: 18, s: [[18, 2, 4], [19, 2, 4], [20, 1, 1]] },
           21: { r: 19, s: [[19, 1, 2], [20, 1, 1]] },
           22: { r: 18, s: [[18, 1, 2], [19, 1, 1], [20, 1, 1]] } },
    cat: { 17: { r: 20, s: [[20, 1, 2]] }, 18: { r: 20, s: [[20, 1, 2]] },
           19: { r: 19, s: [[19, 2, 3]] },
           20: { r: 19, s: [[19, 4, 6], [20, 2, 3]] },
           21: { r: 19, s: [[19, 2, 4]] },
           22: { r: 21, s: [[21, 2, 3]] } }
  };
  // 狗丟中貓的命中音效幀（sound308/122）；貓丟中與未中原版無聲
  var HIT_SOUND = { 18: [19, 'hit'], 19: [19, 'hit'], 20: [17, 'big-hit'], 21: [18, 'hit'], 22: [18, 'big-hit'] };
  // 反應動畫內音效（sprite 257/281/286/288 貓 gh、118/126/170/371 狗 ph 的
  // sound 放置幀）：[音效名, 幀]；tier1=嘲笑/閃避、tier2-4=挨打雙層音
  var REACT_SOUNDS = {
    cat: { 1: [['miss', 3]], 2: [['react26', 1], ['react267', 8]],
           3: [['react168', 3], ['react123', 10]], 4: [['react123', 1], ['react287', 16]] },
    dog: { 1: [['taunt-dog', 5]], 2: [['big-hit', 1], ['react123', 5]],
           3: [['react123', 1], ['react168', 8]], 4: [['hit', 1], ['react26', 5]] }
  };
  function playReactionSounds(foe, tier) {
    (REACT_SOUNDS[foe][tier] || []).forEach(function (e) {
      later(function () { GameAudio.play(e[0]); }, (e[1] - 1) * 50);
    });
  }
  // msg 泡泡可見幀數：雙重22幀/大力23幀/臭氣21幀（msg 205/325 段落 2/25/49）
  var MSG_MS = { double: 1100, power: 1150, stink: 1050 };
  // 道具圖示 shape：雙重52/大力53/臭氣54/回復55（buttons 180/183/186/189 證據）
  var ITEMS = [
    { id: 'double', shape: 52, name: '雙重投擲', msg: '雙重投擲！' },
    { id: 'power', shape: 53, name: '大力投擲', msg: '大力投擲！' },
    { id: 'stink', shape: 54, name: '臭氣炸彈', msg: '臭氣炸彈！' },
    { id: 'heal', shape: 55, name: '回復血量', msg: '回復體力！' }
  ];
  function itemIcon(item) { return LocalAssets.url('shapes/' + item.shape + '.svg'); }
  var POS = {
    cat: { x: 62.25, y: 294.75, btnX: 70, btnY: 300, imgX: 22, imgY: 258, size: 84 },
    dog: { x: 527.75, y: 337.35, btnX: 519, btnY: 332, imgX: 484, imgY: 292, size: 84 }
  };

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  // 高解析度繪製（v32）：邏輯座標維持原版 600x430，但畫布實際像素
  // 依顯示尺寸 x devicePixelRatio 設定，SVG 直接以螢幕解析度光柵化。
  // 舊版畫布固定 600x430 再由 CSS 拉滿視窗，SVG 先被壓成小圖再放大，
  // 全畫面出現馬賽克像素顆粒。
  var renderScaleX = 1, renderScaleY = 1, lastSizeKey = '';
  function resizeCanvas() {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    var bw = Math.round(rect.width * dpr), bh = Math.round(rect.height * dpr);
    var cap = 3840; // 超大螢幕上限，避免畫布過大拖慢逐幀繪製
    if (bw > cap || bh > cap) {
      var s = Math.min(cap / bw, cap / bh);
      bw = Math.round(bw * s); bh = Math.round(bh * s);
    }
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw; canvas.height = bh;
      if (typeof tintCache !== 'undefined') tintCache = {}; // 染色快取依新解析度重做
    }
    renderScaleX = bw / W; renderScaleY = bh / H;
  }
  function checkResize() {
    var key = window.innerWidth + 'x' + window.innerHeight + 'x' +
              (window.devicePixelRatio || 1);
    if (key !== lastSizeKey) { lastSizeKey = key; resizeCanvas(); }
  }
  window.addEventListener('resize', checkResize);
  window.addEventListener('orientationchange', checkResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', checkResize);
  var $ = function (id) { return document.getElementById(id); };

  var state = 'menu';           // menu | intro | aim | charging | throwing | over
  var mode = 1;                 // 1 = 單人, 2 = 雙人
  var humanSide = 'dog';        // 1P 玩家角色（v45 可選貓/狗，預設狗同原版）
  var difficulty = 1;
  var players, current, wind, power, chargeTimer, turnTimer, turnStart, clockShown;
  var projectile = null, reaction = null;
  var introStart = 0, startSignAt = 0, thinking = false, healFlash = null, winAt = 0, winnerSide = null;
  var token = 0;                // 取消舊的非同步流程
  var timers = [];

  function later(fn, ms) {
    var t = token;
    var id = setTimeout(function () { if (t === token) fn(); }, ms);
    timers.push(id);
    return id;
  }
  function clearTimers() {
    token++;
    timers.forEach(clearTimeout); timers = [];
    if (chargeTimer) { clearInterval(chargeTimer); chargeTimer = null; }
    if (turnTimer) { clearInterval(turnTimer); turnTimer = null; }
  }

  function newPlayer() {
    return { damage: 0, bandage: false, items: { double: true, power: true, stink: true, heal: true },
             flag: null, gateUsed: false };
  }
  function opponent(side) { return side === 'cat' ? 'dog' : 'cat'; }
  function isHuman(side) { return mode === 2 || side === humanSide; }
  function sideName(side) { return side === 'cat' ? 'Fleabag（貓）' : 'Mutt（狗）'; }

  function rollWind() {
    if (mode === 1 && difficulty === 3) {
      wind = [-1, 0, 1][Math.floor(Math.random() * 3)];
    } else {
      // 資源包 DefineSprite_216 腳本：go=random(14)+2 跳幀，z 依幀為
      // 0,-7,-6,-5,-4,-3,-2,-1,7,6,5,4,3,2（有 0、無 +1）
      wind = [0,-7,-6,-5,-4,-3,-2,-1,7,6,5,4,3,2][Math.floor(Math.random() * 14)];
    }
    updateWind();
  }
  function updateWind() { /* 風向計改 canvas 繪製（sprite 216：黃軌道+紅/藍填充條），DOM 牌隱藏 */ }

  // ---------- HUD ----------
  function buildItems() {
    ['cat', 'dog'].forEach(function (side) {
      var box = $('items-' + side);
      box.innerHTML = '';
      ITEMS.forEach(function (item) {
        var b = document.createElement('button');
        b.className = 'item-btn';
        b.title = item.name;
        b.innerHTML = '<img src="' + itemIcon(item) + '" alt="' + item.name + '">';
        b.dataset.side = side; b.dataset.item = item.id;
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); useItem(side, item); }); // 原版 on(press)
        box.appendChild(b);
      });
    });
  }
  // v47 手機版追加：舞台外道具按鈕（顯示目前回合真人玩家的道具）
  function buildTouchItems() {
    var box = $('tc-items');
    box.innerHTML = '';
    ITEMS.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tc-item';
      b.dataset.item = item.id;
      b.innerHTML = '<img src="' + itemIcon(item) + '" alt=""><span>' + item.name + '</span>';
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); useItem(current, item); });
      box.appendChild(b);
    });
  }
  function refreshTouchControls() {
    if (!players || !current) return;
    document.querySelectorAll('.tc-item').forEach(function (b) {
      var id = b.dataset.item;
      var usable = (state === 'aim' || state === 'intro') && isHuman(current) &&
                   players[current].items[id] && !players[current].gateUsed;
      b.disabled = !usable;
      b.classList.toggle('used', !players[current].items[id]);
      b.classList.toggle('selected', players[current].flag === id);
    });
    var charge = $('tc-charge');
    charge.disabled = !((state === 'aim' || state === 'charging') && isHuman(current));
    charge.classList.toggle('charging', state === 'charging');
  }
  function refreshHUD() {
    ['cat', 'dog'].forEach(function (side) {
      var hp = Math.max(0, HP_MAX - players[side].damage);
      $('fill-' + side).style.width = (hp / HP_MAX * 100) + '%';
    });
    ['cat','dog'].forEach(function(side){ $('powerup-'+side).classList.add('hidden'); }); // POWER UP 只在回復閃爍（canvas）
    document.querySelectorAll('.item-btn').forEach(function (b) {
      var side = b.dataset.side, id = b.dataset.item;
      var usable = (state === 'aim' || state === 'intro') && current === side && isHuman(side) &&
                   players[side].items[id] && !players[side].gateUsed;
      b.disabled = !usable;
      // 原版道具用掉後圖示消失（sprite 第2幀空白）；1P 電腦方道具不可見（frame_102 跳空白幀）
      b.style.visibility = (players[side].items[id] && isHuman(side)) ? 'visible' : 'hidden';
    });
    refreshTouchControls();
  }
  var msgTimer = null, msgInfo = null;
  function showMessage(text, ms, side, itemId) {
    msgInfo = { side: side, itemId: itemId, start: performance.now(), ms: ms || 1600 };
    var m = $('message');
    m.textContent = text; m.classList.remove('hidden');
    m.className = side === 'cat' ? 'bubble-cat' : 'bubble-dog';
    if (msgTimer) clearTimeout(msgTimer);
    msgTimer = setTimeout(function () { m.classList.add('hidden'); }, ms || 1600);
  }
  // ---------- 流程 ----------
  function showScreen(id) {
    $('screen-win').classList.toggle('hidden', id !== 'screen-win');
    $('screen-char').classList.toggle('hidden', id !== 'screen-char');
  }
  function startGame() {
    clearTimers();
    menuTimers.forEach(clearTimeout); menuTimers = []; menuFrame = 0; menuDone = null; setMenuButtons([]);
    players = { cat: newPlayer(), dog: newPlayer() };
    projectile = null; reaction = null;
    showScreen(null);
    $('hud').classList.remove('hidden');
    $('btn-quit').classList.remove('hidden');
    buildItems();
    buildTouchItems();
    $('touch-controls').classList.remove('hidden');
    $('hint').textContent = mode === 1
      ? '你是' + (humanSide === 'cat' ? '貓（左邊）' : '狗（右邊）') + '：按住角色蓄力，放開投擲'
      : '按住角色蓄力，放開投擲';
    // START sprite 179 共27幀：1-9空白、10-23木牌、24-26縮小、27消失；sound122@7幀、178@10幀
    startSignAt = performance.now();
    setTimeout(function () { GameAudio.play('big-hit'); }, 300); // sound122@第7幀
    setTimeout(function () { GameAudio.play('start'); }, 450); // sound178@第10幀
    startTurn('dog');           // 原版狗先攻
  }
  function startTurn(side) {
    token++; // 作廢上一回合未觸發的進場/結算計時
    current = side;
    players[side].flag = null;
    players[side].gateUsed = false;
    power = 0;
    state = 'intro';
    introStart = performance.now();
    thinking = false;
    // 風重擲時點：狗回合主幀103放置 w 即擲；貓回合主幀244 /w gotoAndPlay(1) 才重擲（進場第25幀）
    if (side === 'dog') rollWind();
    else later(function () { rollWind(); }, 1250);
    refreshHUD();
    // 進場：狗 pero 103->133 共30幀；貓 cam2 219->273 共54幀（前25幀反應姿、244起 gato 進場）
    // 1P 電腦貓：frame257 goto258，思考 sprite367 顯示14幀（258-272）後 frame272 設 p 投擲；
    // v45 電腦狗（玩家選貓時）：進場30幀後同樣思考14幀再投擲；真人回合直接瞄準
    var introMs = side === 'dog' ? 1500 : 2700;
    if (!isHuman(side)) {
      var thinkAt = side === 'cat' ? 1950 : 950;       // 貓主幀258；狗進場第20幀起
      later(function () { thinking = true; }, thinkAt);
      later(function () { thinking = false; state = 'aim'; aiThrow(); }, thinkAt + 700);
    } else {
      later(function () {
        state = 'aim';
        refreshHUD();
        startTurnClock();
      }, introMs);
    }
  }
  function startTurnClock() {
    turnStart = performance.now(); clockShown = false;
    GameAudio.play('turn'); // timer sprite220 第1幀 sound28 短 blip
    $('timer').classList.add('hidden');
    if (turnTimer) clearInterval(turnTimer);
    var t = token;
    turnTimer = setInterval(function () {
      if (t !== token) return;
      var elapsed = performance.now() - turnStart;
      if (elapsed >= TURN_TIME && (state === 'aim' || state === 'charging')) {
        stopCharge();
        endTurn();
      }
    }, 50); // 20fps 逐幀（箭頭/時鐘由 canvas 依幀繪製）
  }
  function stopTurnClock() {
    if (turnTimer) { clearInterval(turnTimer); turnTimer = null; }
    $('timer').classList.add('hidden');
  }
  function endTurn() {
    stopTurnClock();
    state = 'intro';
    refreshHUD();
    // 結算段：狗 cam201-218（18幀）、貓 cam1 341-365+cam3 366-387（46幀）；
    // 反應姿於 frame217/357（cam+16幀）重置
    var waitMs = current === 'dog' ? 900 : 2300;
    later(function () { reaction = null; }, 800);
    later(function () { startTurn(opponent(current)); }, waitMs);
  }

  // 繃帶旗標依血條跳幀落點設置/清除（208/209 腳本）：落14-22幀(damage13-21)設、落9-13幀清、
  // 其餘不變；貓落21/22幀(damage20/21)無腳本不設——含原版不清除/不設置行為
  function updateBandage(side) {
    var frame = players[side].damage + 1;
    if (frame >= 14 && frame <= (side === 'cat' ? 20 : 22)) players[side].bandage = true;
    else if (frame >= 9 && frame <= 13) players[side].bandage = false;
  }
  function useItem(side, item) {
    if ((state !== 'aim' && state !== 'intro') || current !== side || !isHuman(side)) return; // 原版 cka/ckb 於進場幀即開啟
    var p = players[side];
    if (!p.items[item.id] || p.gateUsed) return;
    p.items[item.id] = false;
    p.gateUsed = true;
    if (item.id === 'heal') {
      // 回復 sprite 191/199 共13幀：無對話泡泡；POWER UP 偶數幀閃爍；sound28@第2幀；血條第4-10幀各-1
      healFlash = { side: side, start: performance.now() };
      setTimeout(function () { GameAudio.play('heal'); }, 50);
      for (var hi = 0; hi < HEAL; hi++) (function (n) {
        setTimeout(function () {
          p.damage = Math.max(0, p.damage - 1);
          updateBandage(side);
          refreshHUD();
        }, 150 + n * 50);
      })(hi);
      refreshHUD();
      state = 'intro';           // 回復用掉這一回合（原版按鈕直接跳對方回合標籤）
      stopTurnClock();
      startTurn(opponent(side));
    } else {
      p.flag = item.id;
      showMessage(item.msg, MSG_MS[item.id], side, item.id);
      later(function () { GameAudio.play(side === 'dog' ? 'msg-dog' : 'msg-cat'); }, 50); // msg 泡泡第2幀 sound202/324
      refreshHUD();
    }
  }

  // ---------- 蓄力與投擲 ----------
  function beginCharge() {
    if (state !== 'aim' || !isHuman(current)) return;
    state = 'charging';
    power = 1;
    refreshHUD();
    if (chargeTimer) clearInterval(chargeTimer);
    var t = token;
    chargeTimer = setInterval(function () {
      if (t !== token) return;
      power++;
      if (power >= 33) { power = 33; releaseThrow(); }
    }, 50);
  }
  function stopCharge() {
    if (chargeTimer) { clearInterval(chargeTimer); chargeTimer = null; }
  }
  function releaseThrow() {
    if (state !== 'charging') return;
    stopCharge();
    doThrow(power);
  }
  function aiThrow() {
    // 原版主幀 272：依 lev 直接設定 p 後跳結算幀 307（無蓄力過程）
    if (state !== 'aim') return;
    power = AI_P[difficulty];
    doThrow(power);
  }

  function doThrow(p) {
    state = 'throwing';
    stopTurnClock();
    refreshHUD();
    var side = current, foe = opponent(side);
    var qq = side === 'dog' ? p - wind : p + wind;
    var flag = players[side].flag;
    var dmgTable = DAMAGE[side][qq];
    var damage = dmgTable ? dmgTable[flag === 'power' ? 1 : 0] : 0;
    // 軌跡座標/角度/幀數皆來自反編譯；qq<=0 用 qq=1、qq>=33 用 qq=33 軌跡（貓32/33 為不同 sprite）
    var trajQq = Math.max(1, Math.min(33, qq));
    var traj = window.TRAJECTORIES[side][trajQq];
    // 投擲姿 dog245(3幀)/grun375(4幀)，sound244 在第2幀（晚50ms）
    later(function () { GameAudio.play('throw'); }, 50);
    projectile = {
      side: side, flag: flag, qq: qq, damage: damage, traj: traj, power: p,
      start: performance.now(), dur: traj.frames * 50, settled: false
    };
    var pr = projectile;
    // 命中：反應與傷害在軌跡末段分幀觸發（HIT_STEPS）；未中：gh1/ph1 多在末幀、少數提早
    var hit = HIT_STEPS[side][qq];
    if (hit) {
      later(function () {
        reaction = { side: foe, tier: REACT_TIER[side][qq], start: performance.now() };
        playReactionSounds(foe, REACT_TIER[side][qq]); // 挨打雙層音依原版幀觸發
      }, (hit.r - 1) * 50);
      hit.s.forEach(function (st) {
        later(function () { applyDamage(foe, st[flag === 'power' ? 2 : 1], pr); }, (st[0] - 1) * 50);
      });
      if (side === 'dog' && HIT_SOUND[qq]) {
        later(function () { GameAudio.play(HIT_SOUND[qq][1]); }, (HIT_SOUND[qq][0] - 1) * 50);
      }
    } else {
      var missFrame = traj.frames;
      if (side === 'cat' && trajQq >= 29) missFrame = 16;       // sprite402-405 第16幀 ph1
      else if (side === 'cat' && trajQq === 1) missFrame = 14;  // sprite377 第14幀 ph1
      else if (side === 'cat' && trajQq === 5) missFrame = 17;
      else if (side === 'cat' && trajQq >= 23 && trajQq <= 28) missFrame = traj.frames - 2;
      later(function () {
        reaction = { side: foe, tier: 1, start: performance.now() };
        playReactionSounds(foe, 1); // 嘲笑音：貓252@3幀/狗117@5幀
      }, (missFrame - 1) * 50);
    }
    later(function () { landProjectile(); }, projectile.dur);
  }

  function applyDamage(foe, amount, pr) {
    if (!pr || pr.settled) return;
    players[foe].damage = Math.min(HP_MAX, players[foe].damage + amount);
    updateBandage(foe);
    refreshHUD();
    // 血條跳至第23幀當下觸發勝負（208/209 frame_23 腳本），不必等軌跡結束
    if (players[foe].damage >= HP_MAX) {
      pr.settled = true;
      gameOver(pr.side);
    }
  }

  function landProjectile() {
    var pr = projectile; projectile = null;
    if (!pr || pr.settled) return;
    pr.settled = true;
    refreshHUD();
    if (players[pr.side].flag === 'double') {
      players[pr.side].flag = null;      // 雙重投擲：同 p、同風再丟（frame218/358 重播投擲姿與 grp）
      state = 'intro';
      later(function () { reaction = null; }, 800); // frame217/357 重置反應姿
      later(function () { state = 'aim'; doThrow(pr.power); }, 850);
      return;
    }
    endTurn();
  }

  function gameOver(winner) {
    // 勝負分段（gatogano393/perrogano408）：敗者姿+勝利循環→標題字9幀縮放(sound413)
    // →sound419（貓勝+10幀/狗勝+9幀）→replay 按鈕（+11/+10幀，302,214）
    state = 'over';
    winnerSide = winner;
    winAt = performance.now();
    projectile = null;
    stopTurnClock();
    $('win-text').textContent = (winner === 'cat' ? '貓' : '狗') + '獲勝！';
    showScreen('screen-win');
    $('btn-replay').style.visibility = 'hidden';
    later(function () { GameAudio.play('win-title'); }, 50);          // sound413 標題首幀
    later(function () { GameAudio.play('win-long'); },
          winner === 'cat' ? 500 : 450);                              // sound419
    later(function () {
      $('btn-replay').style.visibility = 'visible';
      $('touch-controls').classList.add('hidden');
      setTouchPanel((winner === 'cat' ? '貓' : '狗') + '獲勝！', [
        { text: '再玩一次', fn: function () { quitToMenu(); } },
        { text: '回到主選單', fn: function () { quitToMenu(); } }
      ]);
    }, winner === 'cat' ? 550 : 500);
  }

  // ---------- 繪圖 ----------
  // 原版圖形：image/*.svg（證據見 EVIDENCE.md 與 timeline）
  function drawPack(img, x, y, w, h) {
    if (img && img.complete && img.naturalWidth) { ctx.drawImage(img, x, y, w, h); return true; }
    return false;
  }
  // 依反編譯顯示清單（js/svg-sprites.js）把 image/*.svg
  // 依原版矩陣逐幀擺放，子 sprite 依幀齡遞迴；含文字的幀（如 START）
  var LOOP_SPRITES = { 220: 1, 241: 1, 172: 1, 175: 1, 82: 1, 92: 1, 94: 1, 103: 1 }; // 計時/貓待機/難度hover配件循環（原版無stop）
  var tintCache = {};
  // 極小 placeholder shape（寬高皆 <1px，如貓挨打 gh2 的 261/264-280、
  // 狗挨打 ph2 的 121）：SVG 寬 0.1px，瀏覽器 naturalWidth 報 0。
  // 舊版以 naturalWidth 判定未載入，整組反應 sprite 判定失敗、退回
  // 重繪角色（v33 修正：視為已載入，繪製時跳過這個看不見的點）。
  function isTinyShape(id) {
    var b = window.SVG_SPRITES && SVG_SPRITES.bounds[id];
    return !!b && (b[1] - b[0]) < 1 && (b[3] - b[2]) < 1;
  }
  function shapeReady(id, img) {
    return !!img && img.complete && (img.naturalWidth > 0 || isTinyShape(id));
  }
  // 原版色彩變換 cxform（mult/add，256 為 1.0）：如 WIND 白字轉藍
  function tintedShape(id, img, cx) {
    if (!cx || (!cx.mult && !cx.add)) return img;
    var mult = cx.mult || [256,256,256,256], add = cx.add || [0,0,0,0];
    if (mult[0]===256 && mult[1]===256 && mult[2]===256 && !add[0] && !add[1] && !add[2]) return img;
    var key = id + JSON.stringify(cx);
    if (tintCache[key]) return tintCache[key];
    // 合成染色不讀像素：file:// 直接開啟也不會被瀏覽器擋。
    // 離屏畫布依目前繪製解析度放大，染色圖（黃色罩染/半透明裝飾）
    // 才不會比其他 SVG 先糊掉（v32；舊版固定 2 倍）。
    var f = Math.min(4, Math.max(2, Math.ceil(Math.max(renderScaleX, renderScaleY))));
    var w = Math.min(2600, Math.max(1, img.naturalWidth * f));
    var h = Math.min(2600, Math.max(1, img.naturalHeight * f));
    var c = document.createElement('canvas'); c.width=w; c.height=h;
    var g = c.getContext('2d');
    g.drawImage(img,0,0,w,h);
    g.globalCompositeOperation='multiply';
    g.fillStyle='rgb('+Math.min(255,mult[0])+','+Math.min(255,mult[1])+','+Math.min(255,mult[2])+')';
    g.fillRect(0,0,w,h);
    if (add[0]||add[1]||add[2]) {
      g.globalCompositeOperation='lighter';
      g.fillStyle='rgb('+Math.max(0,Math.min(255,add[0]))+','+Math.max(0,Math.min(255,add[1]))+','+Math.max(0,Math.min(255,add[2]))+')';
      g.fillRect(0,0,w,h);
    }
    g.globalCompositeOperation='destination-in';
    g.drawImage(img,0,0,w,h);
    tintCache[key]=c;
    return c;
  }
  function combineCx(parent, child) {
    if (!parent) return child;
    if (!child) return parent;
    var pm = parent.mult || [256,256,256,256], pa = parent.add || [0,0,0,0];
    var cm = child.mult || [256,256,256,256], ca = child.add || [0,0,0,0];
    return { mult: pm.map(function (v, i) { return v * cm[i] / 256; }),
             add: pa.map(function (v, i) { return v + ca[i] * pm[i] / 256; }) };
  }

  // 選單文字：使用系統中文字型，文字內容為 UI 標籤
  var MENU_TEXT = {
    3: ['未經授權，請勿將本遊戲放在你的網站上。'],
    4: ['', '本遊戲版權所有 © 2000 gametuner.com'],
    18: ['貓狗大戰'], 21: ['載入中..'], 23: ['版權所有 gametuner.com'],
    25: ['開始'], 27: ['開始'], 34: ['試玩版'],
    37: ['開始遊戲'], 38: ['開始遊戲'], 40: ['操作介紹'], 41: ['操作介紹'],
    51: ['貓和狗又槓上了！',
         '起風的日子，他們隔著籬笆互丟東西，',
         '直到一方投降為止。',
         '誰會是這個起風天的贏家？'],
    56: ['雙重', '投擲'], 57: ['大力投擲'], 58: ['臭氣炸彈'], 59: ['回復體力'],
    60: ['輪到角色時，按住滑鼠在角色上'],
    61: ['力量計會增加，直到放開'],
    62: ['看風向計來衡量投擲'],
    63: ['放開滑鼠丟出東西'],
    64: ['注意時間限制，不然會跳過一回合'],
    65: ['丟之前點選 4 種特殊道具'],
    66: ['操作介紹'], 177: ['開始', '！'],
    412: ['貓獲勝！'], 420: ['再玩一次'], 421: ['再玩一次'], 436: ['狗獲勝！']
  };
  function drawTextSVG(id, cx) {
    var data = window.SVG_SPRITES, info = data.texts && data.texts[id];
    var lines = MENU_TEXT[id];
    if (!info || !lines) return false;
    var m = info.m;
    ctx.save();
    ctx.transform(m[0], m[2], m[1], m[3], m[4], m[5]); // v43 矩陣欄位序 [ScaleX,RotateSkew0,RotateSkew1,ScaleY]，canvas 須交換 skew
    info.recs.forEach(function (rec, i) {
      var line = lines[i] || '';
      if (!line) return;
      var h = rec.h || 20;
      ctx.font = 'bold ' + h + 'px "Microsoft JhengHei", "PingFang TC", sans-serif';
      var w = ctx.measureText(line).width;
      var target = (info.bounds[1] - info.bounds[0]) * (id === 4 ? 1.35 : 0.98);
      var sx = w > 0 ? Math.min(1, target / w) : 1;
      // 中文每行置中於原版文字框，避免沿用英文行首座標造成歪斜
      var cxLine = (info.bounds[0] + info.bounds[1]) / 2;
      // 按鈕文字置中於木牌（原版英文框中心偏右，中文校正回木牌中心）
      var btnOff = { 37: -34.7, 38: -34.7, 40: -28.5, 41: -28.5, 25: -9.1, 27: -9.1 }[id] || 0;
      // 操作介紹藍字行與道具標籤：原版英文框中心偏左，中文校正置中（61-64 置中於畫面、56-59 置中於圖示下）
      var zhOff = { 56: -45, 57: -30, 58: -25, 59: -30, 61: 97, 62: 84, 63: 88, 64: 73 }[id] || 0;
      cxLine += btnOff + zhOff;
      var yLine = (rec.y != null ? rec.y : (info.bounds[2] + h * (i + 1) * 1.15)) - h * 0.08 + (id === 51 ? 26 : 0)
        + (id === 25 || id === 27 ? 7 : 0) + (id >= 37 && id <= 41 ? 3 : 0); // 木牌按鈕：中文垂直置中
      ctx.save();
      ctx.translate(cxLine, yLine);
      ctx.scale(sx, 1);
      if (menuFrame === 55 && (id === 18 || id === 25 || id === 27)) {
        var t = ctx.getTransform();
        ctx.setTransform(t.a, t.b, t.c, t.d, W / 2 * renderScaleX, t.f);
      }
      var c = rec.c || [0, 0, 0];
      if (cx && cx.add) c = c.map(function (v, k) { return Math.max(0, Math.min(255, v + cx.add[k])); });
      ctx.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(line, 0, 0);
      ctx.restore();
    });
    ctx.restore();
    return true;
  }
  var hoverBtn = 0, hoverStart = 0; // 目前 hover 的原版按鈕 id（0=無）
  // v45.3 選貓後的難度圖示：比照狗的造型配置，把狗頭 shape77 換成
  // 原版正面貓 shape73 的頭部裁切（同位置/近同寬度），配件照舊；
  // v45.4 貓頭改扶正（抵銷狗頭原版傾角），配件才不會看起來歪掉：
  // 新手=綠色嬰兒帽+奶嘴（78/hover 83+81）、普通=彩色帽（89/hover 91）、
  // 放馬過來=墨鏡（97/hover 103）。89/97 下半截是狗嘴、hover 的 93/99
  // 也是狗嘴，貓版裁掉/不畫，改露貓自己的鼻嘴。選狗時完全照原版。
  function isCatDiffIcon() {
    return humanSide === 'cat' && (menuFrame === 89 || menuFrame === 90);
  }
  function drawCatDiffShape(charId, cx, m) {
    if (!isCatDiffIcon()) return false;
    if (charId === 93 || charId === 99) return true; // hover 狗嘴不畫
    var data = window.SVG_SPRITES;
    if (charId === 77) { // 狗頭 -> 貓頭（shape73 裁頭部，放大 1.22 倍對齊配件）
      var img = LocalAssets.shape(73);
      if (!shapeReady(73, img)) return true;
      var src = tintedShape(73, img, cx);
      // 抵銷狗頭矩陣的傾角（約 10-13 度），貓頭扶正對齊水平配件；
      // 以貓頭中心 (2,-4.45) 為軸旋轉，位置不漂移
      ctx.save();
      ctx.translate(2, -4.45);
      ctx.rotate(-Math.atan2(m[2], m[0]));
      ctx.translate(-2, 4.45);
      ctx.drawImage(src, 0, 0, src.width, src.height * (22.2 / 57.35),
                    -30.1, -18, 64.2, 27.1);
      ctx.restore();
      return true;
    }
    if (charId === 89 || charId === 97) { // 只留帽子/墨鏡，裁掉下半截狗嘴
      var b = data.bounds[charId], im2 = LocalAssets.shape(charId);
      if (!b || !shapeReady(charId, im2)) return true;
      var keepH = charId === 89 ? 23.15 : 11.6; // 保留高度（原版座標）
      var src2 = tintedShape(charId, im2, cx);
      if (charId === 97) {
        // v45.4 貓墨鏡放大遮住眼睛：原版墨鏡對貓眼太小，放大 1.9x1.7、
        // 左移 4 下移 4 並微轉 -7 度，兩眼完全遮住（hover 版同步，見 drawSpriteSVG）
        ctx.save();
        ctx.translate(-3.2, -3.8);
        ctx.rotate(-7 * Math.PI / 180);
        ctx.scale(1.9, 1.7);
        ctx.translate(3.2, 3.8);
        ctx.drawImage(src2, 0, 0, src2.width, src2.height * keepH / (b[3] - b[2]),
                      b[0] - 4, b[2] + 4, b[1] - b[0], keepH);
        ctx.restore();
      } else {
        ctx.drawImage(src2, 0, 0, src2.width, src2.height * keepH / (b[3] - b[2]),
                      b[0], b[2], b[1] - b[0], keepH);
      }
      return true;
    }
    return false;
  }
  function drawButtonSVG(id, cx) {
    var data = window.SVG_SPRITES, recs = data.buttons && data.buttons[id];
    if (!recs) return false;
    recs.slice().sort(function (a, b) { return a[2] - b[2]; }).forEach(function (r) {
      var stateFlags = r[0], charId = r[1], m = r[3];
      // 原版按鈕狀態旗標：1=up、2=over、4=down、8=hit（hit 不畫）
      if (!(stateFlags & (id === hoverBtn ? 2 : 1))) return;
      // 只跳過英文標籤字形（改中文覆蓋）；78/89/97 是狗配件、86/95/104 是
      // hover 配件動畫 sprite、80 是 hover 紅箭頭，皆為原版圖形須照畫（v40）
      if ([69,70,74,79,90,98].indexOf(charId) >= 0) return;
      var type = data.types[charId];
      ctx.save();
      ctx.transform(m[0], m[2], m[1], m[3], m[4], m[5]); // v43 矩陣欄位序 [ScaleX,RotateSkew0,RotateSkew1,ScaleY]，canvas 須交換 skew
      var ccx = combineCx(cx, r[4]);
      if (type === 'shape') {
        if (!drawCatDiffShape(charId, ccx, m)) {
          var b = data.bounds[charId], img = LocalAssets.shape(charId);
          if (b && shapeReady(charId, img) && !isTinyShape(charId))
            ctx.drawImage(tintedShape(charId, img, ccx), b[0], b[2], b[1] - b[0], b[3] - b[2]);
        }
      } else if (type === 'text') drawTextSVG(charId, ccx);
      else if (type === 'sprite') drawSpriteSVG(charId, 1, Math.floor((performance.now() - hoverStart) / 50), ccx, true);
      ctx.restore();
    });
    return true;
  }
  function drawMainFrame(frame) {
    var data = window.SVG_SPRITES;
    if (!data || !data.main || !data.main[frame]) return false;
    var list = data.main[frame];
    for (var j = 0; j < list.length; j++) {
      var e = list[j], charId = e[0], m = e[1], ratio = e[2], age = e[3], cx = e[4];
      var type = data.types[charId];
      ctx.save();
      var mm = m;
      // 選單介紹貓狗小圖示置中於文字上方，避免被中文擋住
      if (frame === 82 && charId === 43) mm = [m[0], m[1], m[2], m[3], 262, 102];
      else if (frame === 82 && charId === 45) mm = [m[0], m[1], m[2], m[3], 324, 104];
      else if (frame === 82 && charId === 46) mm = [m[0], m[1], m[2], m[3], m[4] + 63, m[5] - 10];
      if (frame === 55 && type === 'button') mm = [mm[0], mm[1], mm[2], mm[3], W / 2, mm[5]];
      ctx.transform(mm[0], mm[2], mm[1], mm[3], mm[4], mm[5]); // v43 同上交換 skew
      if (cx && cx.mult && cx.mult[3] < 256) ctx.globalAlpha *= cx.mult[3] / 256;
      if (charId === 67 || charId === 76) { ctx.restore(); continue; } // 英文標題字形，改中文覆蓋
      if (type === 'shape') {
        var b = data.bounds[charId], img = LocalAssets.shape(charId);
        if (b && shapeReady(charId, img) && !isTinyShape(charId))
          ctx.drawImage(tintedShape(charId, img, cx), b[0], b[2], b[1] - b[0], b[3] - b[2]);
      } else if (type === 'sprite') {
        var nf = (data.sprites[charId] || []).length || 1;
        drawSpriteSVG(charId, Math.min(nf, age + 1), 0, cx);
      } else if (type === 'text') drawTextSVG(charId, cx);
      else if (type === 'button') drawButtonSVG(charId, cx);
      ctx.restore();
    }
    return true;
  }
  function drawSpriteSVG(id, frame, extraAge, cxAccum, propagateAge) {
    // v45.4 貓版 hover 墨鏡（sprite103）同步放大遮眼，閃光路徑一併放大；
    // hover 墨鏡本體較薄，縱向放大 2.4 倍才遮得住眼睛
    if (id === 103 && isCatDiffIcon()) {
      ctx.translate(-4.85, 4.25);
      ctx.rotate(-7 * Math.PI / 180);
      ctx.scale(1.9, 2.4);
    }
    var data = window.SVG_SPRITES;
    if (!data || !data.sprites[id]) return false;
    var frames = data.sprites[id];
    var list = frames[Math.max(1, Math.min(frames.length, frame)) - 1];
    if (!list) return false;
    // 先確認全部 shape 已載入，避免畫一半
    for (var i = 0; i < list.length; i++) {
      var t0 = data.types[list[i][0]];
      if (!t0) return false;
      if (t0 === 'shape') {
        var im0 = LocalAssets.shape(list[i][0]);
        if (!shapeReady(list[i][0], im0)) return false;
      }
    }
    for (var j = 0; j < list.length; j++) {
      var e = list[j], charId = e[0], m = e[1], ratio = e[2], age = e[3];
      var cx = combineCx(cxAccum, e[4]);
      var type = data.types[charId];
      ctx.save();
      if (charId === 177) { // 「開始！」合成一行，置中於木牌（sprite 原點）
        var k = m[0] / 2.0298, shadow = !!(cx && cx.mult && cx.mult[0] === 0);
        ctx.font = 'bold ' + (56 * k) + 'px "Microsoft JhengHei", "PingFang TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = shadow ? '#000' : '#f00';
        ctx.fillText('開始！', shadow ? 2.6 * k : 0, shadow ? 0.9 * k : 0);
        ctx.restore();
        continue;
      }
      ctx.transform(m[0], m[2], m[1], m[3], m[4], m[5]); // v43 矩陣欄位序 [ScaleX,RotateSkew0,RotateSkew1,ScaleY]，canvas 須交換 skew
      if (cx && cx.mult && cx.mult[3] < 256) ctx.globalAlpha *= cx.mult[3] / 256;
      if (type === 'text') {
        drawTextSVG(charId, cx);
      } else if (type === 'button') {
        drawButtonSVG(charId, cx);
      } else if (type === 'shape') {
        if (!drawCatDiffShape(charId, cx, m)) {
          var b = data.bounds[charId];
          var img = LocalAssets.shape(charId);
          if (b && img && !isTinyShape(charId)) ctx.drawImage(tintedShape(charId, img, cx), b[0], b[2], b[1] - b[0], b[3] - b[2]);
        }
      } else if (type === 'sprite') {
        var nf = (data.sprites[charId] || []).length || 1;
        var nage = age + (extraAge || 0);
        var nframe = LOOP_SPRITES[charId] ? (nage % nf) + 1
                                          : Math.min(nf, nage + 1);
        if (!drawSpriteSVG(charId, nframe, propagateAge ? extraAge : 0, cx, propagateAge)) { ctx.restore(); return false; }
      } else if (type === 'morph') {
        // morph242/369 計時紅條：寬度依 ratio 由 66.05 插值至 1.85（證據見 EVIDENCE）
        var r = (ratio || 0) / 65535;
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(14.1, -3, 66.05 + (1.85 - 66.05) * r, 8.4);
      }
      ctx.restore();
    }
    return true;
  }
  // cx,cy = 放置中心；ox,oy = SVG sprite 原點（預設同 cx,cy）
  function drawSpriteC(id, frame, cx, cy, scale, flip, extraAge, ox, oy) {
    ctx.save();
    ctx.translate(ox === undefined ? cx : ox, oy === undefined ? cy : oy);
    ctx.scale((flip ? -1 : 1) * (scale || 1), scale || 1);
    var ok = drawSpriteSVG(id, frame, extraAge || 0);
    ctx.restore();
    return ok;
  }
  // 角色目前應顯示的原版 sprite [id, frame, scale]
  function charSprite(side, now) {
    var dog = side === 'dog';
    if (state === 'over' && players) {
      var f = Math.floor((now - winAt) / 50);
      if (side === winnerSide) return dog ? [425, f % 20 + 1, 0.8] : [418, f % 12 + 1, 1];
      // 敗者 sprite（原版匯出圖證據）：411=狗躺平舉白旗、435=貓躲箱後舉白旗；
      // v43 兩者對調，狗獲勝時左邊貓的位置會出現狗（v44 修正）。
      // 位置/縮放依原版主幀 404（貓勝）/408（狗勝）與匯出圖模板比對：
      // 狗敗原點約 (550,348) scale1、貓敗原點約 (57.5,329.5) scale1，
      // 故回傳 [id,幀,scale,幀齡,dx,dy] 相對 POS 偏移
      return dog ? [411, 1, 1, 0, 22, 11] : [435, 1, 1, 0, -5, 35];
    }
    if (reaction && reaction.side === side) {
      var rage = Math.floor((now - reaction.start) / 50);
      return dog ? [372, reaction.tier + 1, 0.8, rage] : [289, reaction.tier + 1, 1, rage]; // gh1/ph1=第2幀起+子sprite幀齡
    }
    if (state === 'throwing' && projectile && projectile.side === side) {
      var tf = Math.floor((now - projectile.start) / 50) + 1;
      if (dog && tf <= 3) return [245, tf, 0.8];
      if (!dog && tf <= 4) return [375, tf, 1];
    }
    if (current === side && (state === 'intro' || state === 'aim' || state === 'charging')) {
      var fr;
      if (state === 'charging') fr = Math.min(63, 30 + power); // pero/gato 第31-63幀 = p1-33
      else if (state === 'aim') fr = 30;
      else {
        var ifr = Math.floor((now - introStart) / 50) + 1;
        fr = dog ? Math.min(30, ifr) : Math.max(1, Math.min(30, ifr - 25));
        if (!dog && ifr <= 25) return [176, players.cat.bandage ? 2 : 1, 1, ifr]; // 貓進場前25幀 dega 待機（繃帶姿/子動畫）
      }
      return dog ? [166, fr, 0.8] : [364, fr, 1];
    }
    // 防守待機：繃帶旗標 mipe/miga 決定姿勢（狗 sprite112 第2幀、貓 dega176
    // 第2幀）；貓待機子動畫 172(11幀)/175(10幀) 循環推進
    var band = players && players[side].bandage;
    if (dog) return [112, band ? 2 : 1, 0.8];
    return [176, band ? 2 : 1, 1, Math.floor(now / 50)];
  }
  function drawArc(side, segments) {
    // 蓄力弧已含在 pero166/gato364 第31-63幀內；grp246 是放開後（主幀167/307）
    // 才放置的凍結弧，蓄力中不另外畫，避免雙弧
    if (state === 'charging' || segments <= 0) return;
    // grp246 弧 sprite 32幀，狗 scale0.8@(527.7,337.25)、貓鏡像@(86.25,314.75)
    if (side === 'dog') drawSpriteC(246, Math.min(32, segments), 527.7, 337.25, 0.8, false);
    else drawSpriteC(246, Math.min(32, segments), 86.25, 314.75, 0.8, true);
  }
  function drawWind() {
    if (!players || state === 'over' || state === 'menu') return;
    // w216 風向 sprite：幀2=z0、3-9=z-7..-1、10-15=z7..2、16=z+1(exp)
    var wf = { '0': 2, '-7': 3, '-6': 4, '-5': 5, '-4': 6, '-3': 7, '-2': 8, '-1': 9,
               '7': 10, '6': 11, '5': 12, '4': 13, '3': 14, '2': 15, '1': 16 }[String(wind)];
    // 風力框左右收窄為 55%（文字不壓扁）
    ctx.save();
    ctx.translate(297.6, 0); ctx.scale(0.55, 1); ctx.translate(-297.6, 0);
    if (wf) drawSpriteC(216, wf, 297.6, 51.1, 1, false);
    // WIND 英文字形改中文覆蓋
    ctx.save();
    ctx.fillStyle = '#f9a826';
    ctx.beginPath(); ctx.roundRect(262, 36, 72, 24, 10); ctx.fill();
    ctx.restore();
    ctx.restore(); // 結束收窄，文字照原比例畫
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 16px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillText('風力', 298, 49);
    ctx.restore();
  }
  function drawTimer(now) {
    if (state !== 'aim' && state !== 'charging') return;
    // timer243狗(490.15,266.3)/370貓(29.15,231.3)；1-79幀閃爍旋轉箭頭、80幀起時鐘+紅條
    var base = current === 'dog' ? { x: 490.15, y: 266.3 } : { x: 29.15, y: 231.3 };
    var fr = Math.floor((now - turnStart) / 50) + 1;
    // timer243（狗）/370（貓）共152幀，SVG 依原點擺放
    drawSpriteC(current === 'dog' ? 243 : 370, Math.min(152, fr),
                base.x + 45, base.y + 14, 1, false, 0, base.x, base.y);
  }

  // ---------- 原版選單：依主幀顯示清單擺放----------
  // 主幀證據：1-55進場(sound9@21/15@39/26@50)、55 START按鈕29@(304.3,358.75)、
  // 56-82轉場、82選單(how btn42@(296.4,268.1)/play btn39@(296.1,336.05))、
  // 83 how(play@(296.1,371.25))、87模式(1P btn72@(224.65,205.8)/2P btn75@(357.3,209.1))、
  // 89難度(btn88@(303.65,162.95)/96@(294.95,218.9)/105@(296.3,272.45))
  var assetsReady = false;
  var menuFrame = 0, menuStart = 0, menuFrom = 0, menuTo = 0, menuDone = null, menuTimers = [];
  var menuCharOpen = false;   // v45 選角色面板開啟時不畫背景選單字，免得被面板半遮
  function menuActive() { return state === 'menu' && menuFrame > 0; }
  // v48 手機版追加：每個畫面對應大按鈕（舞台外，與畫面內原版按鈕同一動作）
  var TC_LABELS = { 'START': '開始', 'how to play': '操作介紹', "let's play": '開始遊戲',
    '1 player': '1 人遊玩', '2 players': '2 人遊玩', 'level 1': '我是新手',
    'level 2': '我很普通', 'expert': '放馬過來！' };
  var TC_TITLES = { 55: '貓狗大戰', 82: '貓狗大戰', 83: '操作介紹', 87: '選擇遊戲', 89: '選擇難度' };
  function setTouchPanel(title, list) {
    var panel = $('touch-panel'), box = $('tc-panel-btns');
    if (!panel || !box) return;
    $('tc-panel-title').textContent = title || '';
    box.innerHTML = '';
    (list || []).forEach(function (b) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'tc-panel-btn';
      el.innerHTML = (b.img ? '<img src="' + b.img + '" alt="">' : '') + '<span>' + b.text + '</span>';
      el.addEventListener('click', function () { b.fn(); });
      box.appendChild(el);
    });
    panel.classList.toggle('hidden', !(list && list.length));
  }
  function setMenuButtons(list) {
    var layer = $('menu-layer'); if (!layer) return;
    layer.innerHTML = ''; hoverBtn = 0;
    list.forEach(function (b) {
      var el = document.createElement('button');
      el.style.left = ((b.x - b.w / 2) / 600 * 100) + '%';
      el.style.top = ((b.y - b.h / 2) / 402 * 100) + '%';
      el.style.width = (b.w / 600 * 100) + '%';
      el.style.height = (b.h / 402 * 100) + '%';
      el.setAttribute('aria-label', b.label || '');
      el.addEventListener('pointerenter', function () {
        GameAudio.play('select');
        if (b.btn) { hoverBtn = b.btn; hoverStart = performance.now(); }
      });
      el.addEventListener('pointerleave', function () {
        if (b.btn && hoverBtn === b.btn) hoverBtn = 0;
      });
      el.addEventListener('click', function () { hoverBtn = 0; setMenuButtons([]); b.fn(); });
      layer.appendChild(el);
    });
    layer.classList.toggle('hidden', !list.length);
    setTouchPanel(TC_TITLES[menuFrame] || '', list.map(function (b) {
      return { text: TC_LABELS[b.label] || b.label, fn: function () {
        hoverBtn = 0; setMenuButtons([]); b.fn(); } };
    }));
  }
  function playMenuFrames(from, to, done) {
    menuTimers.forEach(clearTimeout); menuTimers = [];
    setMenuButtons([]);
    $('screen-win').classList.add('hidden');
    $('screen-char').classList.add('hidden');
    menuFrom = from; menuTo = to; menuStart = performance.now(); menuFrame = from; menuDone = done;
    var sounds = { 21: 'intro9', 39: 'intro15', 50: 'intro26' };
    for (var f = from; f <= to; f++) if (sounds[f])
      menuTimers.push(setTimeout((function (n) { return function () { GameAudio.play(n); }; })(sounds[f]), (f - from) * 50));
    menuTimers.push(setTimeout(function () {
      menuFrame = to; var d = menuDone; menuDone = null; if (d) d();
    }, (to - from + 1) * 50));
  }
  function menuStartScreen() {
    showScreen(null);
    menuFrame = 55;
    setMenuButtons([{ x: W / 2, y: 358.75, w: 240, h: 44, label: 'START', btn: 29,
      fn: function () { playMenuFrames(56, 82, menuTitle); } }]);
  }
  function menuTitle() {
    menuFrame = 82;
    setMenuButtons([
      { x: 296.4, y: 268.1, w: 228, h: 40, label: 'how to play', btn: 42, fn: menuHow },
      { x: 296.1, y: 336.05, w: 228, h: 40, label: "let's play", btn: 39, fn: menuMode }
    ]);
  }
  function menuHow() {
    menuFrame = 83;
    setMenuButtons([{ x: 296.1, y: 371.25, w: 228, h: 40, label: "let's play", btn: 39, fn: menuMode }]);
  }
  function menuMode() {
    menuCharOpen = false;
    showScreen(null);
    menuFrame = 87;
    setMenuButtons([
      { x: 224.65, y: 205.8, w: 120, h: 90, label: '1 player', btn: 72,
        fn: function () { mode = 1; playMenuFrames(88, 89, menuChar); } },
      { x: 357.3, y: 209.1, w: 140, h: 90, label: '2 players', btn: 75,
        fn: function () { mode = 2; playMenuFrames(92, 101, startGame); } }
    ]);
  }
  // v45 1P 選角色：原版無此畫面，用 DOM 面板（圖為原版 shape43貓/47狗（有眼睛））；
  // 選完接原版難度畫面 menuDiff，返回接原版模式畫面 menuMode
  function menuChar() {
    menuCharOpen = true;
    menuFrame = 87;   // 背景用模式畫面木牌（選單字不畫，免得被面板半遮）
    setMenuButtons([]);
    showScreen('screen-char');
    setTouchPanel('選擇角色', [
      { text: '當貓', img: LocalAssets.url('shapes/43.svg'),
        fn: function () { humanSide = 'cat'; menuDiff(); } },
      { text: '當狗', img: LocalAssets.url('shapes/47.svg'),
        fn: function () { humanSide = 'dog'; menuDiff(); } },
      { text: '返回', fn: function () { menuMode(); } }
    ]);
  }
  function menuDiff() {
    menuCharOpen = false;
    showScreen(null);
    menuFrame = 89;
    setMenuButtons([
      { x: 303.65, y: 162.95, w: 280, h: 52, label: 'level 1', btn: 88,
        fn: function () { difficulty = 1; playMenuFrames(90, 101, startGame); } },
      { x: 294.95, y: 218.9, w: 280, h: 52, label: 'level 2', btn: 96,
        fn: function () { difficulty = 2; playMenuFrames(90, 101, startGame); } },
      { x: 296.3, y: 272.45, w: 280, h: 52, label: 'expert', btn: 105,
        fn: function () { difficulty = 3; playMenuFrames(90, 101, startGame); } }
    ]);
  }

  function drawMenuLabels(frame) {
    if (menuCharOpen) return;
    var labels = {
      87: [['選擇遊戲', 300, 92, 34], ['1 人遊玩', 224.65, 248, 24, 72, '#f00'],
           ['2 人遊玩', 357.3, 248, 24, 75, '#f00']],
      89: [['選擇難度', 300, 92, 34], ['我是新手', 362, 166, 24, 88, '#ff0'],
           ['我很普通', 362, 222, 24, 96, '#ff0'], ['放馬過來！', 362, 276, 24, 105, '#ff0']]
    }[frame];
    if (!labels) return;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    labels.forEach(function (l) {
      ctx.font = 'bold ' + l[3] + 'px "Microsoft JhengHei", "PingFang TC", sans-serif';
      ctx.fillStyle = (l[4] && hoverBtn === l[4]) ? l[5] : '#000';
      ctx.fillText(l[0], l[1], l[2]);
    });
    ctx.restore();
  }
  function draw(now) {
    checkResize();
    ctx.setTransform(renderScaleX, 0, 0, renderScaleY, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, W, H);
    // 圖片載入完成前維持空白
    if (state === 'menu' && !assetsReady) {
      requestAnimationFrame(draw);
      return;
    }
    if (menuActive()) {
      if (menuDone) menuFrame = Math.min(menuTo, menuFrom + Math.floor((now - menuStart) / 50));
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      drawMainFrame(menuFrame);
      drawMenuLabels(menuFrame);
      requestAnimationFrame(draw);
      return;
    }
    // 背景 shape30（599.9x402.65@(299.95,200.3)）+ 底部白條 + 前景
    // shape106 桶/箱@(101.65,328.25)、shape107 狗碗 scale0.8@(496.25,351.35)
    drawPack(LocalAssets.shape(30), 0, -1, 600, 403);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 402, W, H - 402);
    drawPack(LocalAssets.shape(106), 101.65 - 173.5 / 2, 328.25 - 84.75 / 2, 173.5, 84.75);
    drawPack(LocalAssets.shape(107), 496.25 - 91.95 * 0.4, 351.35 - 38.45 * 0.4, 91.95 * 0.8, 38.45 * 0.8);
    if (players && state !== 'menu') {
      // 血條 pbar208@(450.8,29.9)/gbar209 鏡像@(147.5,30.5)，幀=damage+1
      drawSpriteC(208, Math.min(23, players.dog.damage + 1), 450.8, 29.9, 1, false);
      drawSpriteC(209, Math.min(23, players.cat.damage + 1), 147.5, 30.5, 1, true);
      // 中央頭像 shape11@(267.6,18.9)/shape10@(329.75,20.1) scale0.202
      drawPack(LocalAssets.shape(11), 267.6 - 28.6, 18.9 - 17.9, 57.3, 35.8);
      drawPack(LocalAssets.shape(10), 329.75 - 29.8, 20.1 - 16.8, 59.5, 33.5);
    }

    ['cat', 'dog'].forEach(function (side) { // 選單畫面也用原版角色（待機 sprite）
      var pos = POS[side], cs = charSprite(side, now);
      // 角色原點：貓(62.5,294.45)、狗(527.75,337.35)；cs[4]/cs[5] 為結算敗者偏移
      drawSpriteC(cs[0], cs[1], pos.x + (cs[4] || 0), pos.y + (cs[5] || 0), cs[2], false, cs[3] || 0);
    });

    // 蓄力弧：蓄力段數=power-1（p=1無弧）；放開後 grp 凍結段數=p（上限32）至結算段移除
    if (state === 'charging') drawArc(current, Math.max(0, power - 1));
    else if (state === 'throwing' && projectile) drawArc(projectile.side, Math.min(32, projectile.power));

    // 投擲物：逐幀離散放置（座標+角度皆反編譯矩陣），超過最後placement幀即消失（空幀等待結算）
    if (projectile) {
      var frame = Math.floor((now - projectile.start) / 50) + 1;
      var pts = projectile.traj.points;
      var pt = null;
      for (var j = 0; j < pts.length; j++) if (pts[j][0] === frame) pt = pts[j];
      // 狗 qq20 頭部撞擊星芒 shape311：第18幀54x32、第19幀90x54（貓 qq20 無）
      if (projectile.side === 'dog' && projectile.qq === 20 && (frame === 18 || frame === 19)) {
        var sw = frame === 18 ? 54 : 90, sh = frame === 18 ? 32 : 54;
        drawPack(LocalAssets.shape(311), 48 - sw / 2, 266 - sh / 2, sw, sh);
      }
      if (pt) {
        ctx.save();
        ctx.translate(pt[1], pt[2]);
        ctx.rotate(pt[3] * Math.PI / 180);
        // bn291（狗）/can376（貓）：幀1一般、2大力、3臭氣，SVG 依原點擺放
        var pframe = projectile.flag === 'power' ? 2 : projectile.flag === 'stink' ? 3 : 1;
        drawSpriteSVG(projectile.side === 'dog' ? 291 : 376, pframe, 0);
        ctx.restore();
      }
    }

    drawWind();
    drawTimer(now);

    // START 木牌 sprite179：延遲9幀出現、14幀全幅、3幀縮小（218x153@(306,174)）
    if (startSignAt && state !== 'menu') {
      var sf = Math.floor((now - startSignAt) / 50) + 1;
      if (sf >= 1 && sf <= 27) drawSpriteC(179, sf, 306.45, 174.5, 1, false); // START sprite179 全27幀
    }
    // 電腦思考標記 sprite367（37.75,226.9）：4小形狀繞中心旋轉+標籤，1P電腦回合14幀；
    // 電腦狗時整組移到右邊（不鏡像，免得「思考」字形左右顛倒）
    if (thinking) {
      var tf = Math.floor(now / 50) % 25 + 1;
      if (current === 'dog') drawSpriteC(367, tf, 475, 226.9, 1, false, 0, 475, 226.9);
      else drawSpriteC(367, tf, 93, 226.9, 1, false, 0, 37.75, 226.9);
    }
    // 道具對話泡泡 msg205（狗@(439.45,226)）/msg1 325（貓@(166.65,226)）：
    // 段落起幀 雙重1/大力24/臭氣48，逐幀播放至段落結束
    if (msgInfo && now - msgInfo.start < msgInfo.ms) {
      var segStart = { double: 1, power: 24, stink: 48 }[msgInfo.itemId] || 1;
      var mf = segStart + Math.floor((now - msgInfo.start) / 50);
      drawSpriteC(msgInfo.side === 'dog' ? 205 : 325, Math.min(70, mf),
                  msgInfo.side === 'dog' ? 439.45 : 166.65, 226, 1, false);
    }
    // POWER UP 閃爍：回復 sprite191(狗)/199(貓) 共13幀，偶數幀顯示 shape190；
    // 原點為回復按鈕位置（狗523,60/貓198,60）
    if (healFlash) {
      var hf = Math.floor((now - healFlash.start) / 50) + 1;
      if (hf > 13) healFlash = null;
      else {
        var hx = healFlash.side === 'dog' ? 523.2 : 198.15;
        drawSpriteC(healFlash.side === 'dog' ? 191 : 199, hf, hx, 60, 1, false, 0, hx, 59.95);
      }
    }

    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  // ---------- 輸入 ----------
  function canvasPos(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width * W,
             y: (e.clientY - rect.top) / rect.height * H };
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return; // 右鍵/中鍵不蓄力
    if (state !== 'aim' || !isHuman(current)) return;
    var p = canvasPos(e), pos = POS[current];
    // 原版蓄力按鈕218/368 hittest shape217 為 110x101 矩形（非圓）
    if (Math.abs(p.x - pos.btnX) <= 55 && Math.abs(p.y - pos.btnY) <= 50.5) { beginCharge(); }
    
  });
  window.addEventListener('pointerup', function () { releaseThrow(); });
  window.addEventListener('pointercancel', function () { releaseThrow(); });
  // 鎖定右鍵選單（整個頁面）
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  // ---------- 選單 ----------
  // DefineButtonSound：選單按鈕 hover（idleToOverUp）有 sound28、release 無聲；道具/角色按鈕無按鈕音
  document.querySelectorAll('.screen button').forEach(function (b) {
    b.addEventListener('pointerenter', function () { GameAudio.play('select'); });
  });
  $('btn-char-cat').addEventListener('click', function () { humanSide = 'cat'; menuDiff(); });
  $('btn-char-dog').addEventListener('click', function () { humanSide = 'dog'; menuDiff(); });
  $('btn-char-back').addEventListener('click', function () { menuMode(); });
  $('btn-replay').addEventListener('click', function () { quitToMenu(); }); // btn423 goto74 標題
  $('btn-quit').addEventListener('click', function () { quitToMenu(); });
  // v47 手機版追加按鈕：蓄力按住/放開與原版按角色蓄力同一邏輯
  $('tc-charge').addEventListener('pointerdown', function (e) { e.preventDefault(); beginCharge(); });
  $('tc-charge').addEventListener('pointerup', function (e) { e.preventDefault(); releaseThrow(); });
  $('tc-charge').addEventListener('pointercancel', function () { releaseThrow(); });
  $('tc-charge').addEventListener('contextmenu', function (e) { e.preventDefault(); });
  $('tc-menu').addEventListener('click', function () { quitToMenu(); });
  $('btn-sound').addEventListener('click', function () {
    var on = GameAudio.toggle();
    $('btn-sound').textContent = '音效：' + (on ? '開' : '關');
  });
  function quitToMenu() {
    clearTimers();
    state = 'menu'; projectile = null; reaction = null; thinking = false; startSignAt = 0;
    $('hud').classList.add('hidden');
    $('btn-quit').classList.add('hidden');
    $('touch-controls').classList.add('hidden');
    playMenuFrames(74, 82, menuTitle);
  }

  // 預載所有圖片並顯示載入進度，完成後進入開始畫面（v42）
  var loadIds = Object.keys(SVG_SPRITES.bounds), loadDone = 0;
  function updateLoading() {
    var pct = loadIds.length ? Math.round(loadDone / loadIds.length * 100) : 100;
    var fill = $('loading-fill'), text = $('loading-text'), count = $('loading-count');
    if (fill) fill.style.width = pct + '%';
    if (text) text.textContent = '載入中.. ' + pct + '%';
    if (count) count.textContent = loadDone + ' / ' + loadIds.length;
  }
  updateLoading();
  Promise.all(loadIds.map(function (id) {
    var im = LocalAssets.shape(id);
    return new Promise(function (done) {
      var finish = function () { loadDone++; updateLoading(); done(); };
      if (im.complete) return finish();
      im.addEventListener('load', finish);
      im.addEventListener('error', finish);
    });
  })).then(function () {
    assetsReady = true;
    var loading = $('loading');
    if (loading) {
      loading.classList.add('done');
      setTimeout(function () { loading.remove(); }, 300);
    }
    if (state === 'menu' && !menuFrame) menuStartScreen();
  });

  // 供自動化測試檢查核心數值
  window.__game = { DAMAGE: DAMAGE, AI_P: AI_P, HP_MAX: HP_MAX, HEAL: HEAL, WIND_NORMAL: [0,-7,-6,-5,-4,-3,-2,-1,7,6,5,4,3,2] };
})();
