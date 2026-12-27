'use strict';
/* Hock-A-Loogie 網頁版：規則依 analysis/EVIDENCE_LEDGER.md 靜態逆向證據實作。
   適配/推定處見 README.md（純觸控手勢、第10關後結束、待機動畫驅動、type9 分支等）。 */
const D = window.HOCK_DATA, SPR = D.sprites, ANIM = D.anim, C = D.consts;
const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

/* ---------- 資源 ---------- */
const images = [];
const JPG_SPRITES = new Set([49, 71, 209, 210]); // 全不透明精靈改 JPG q80，其餘透明 PNG
for (let i = 0; i < 211; i++) {
  const im = new Image();
  im.src = 'image/sprite_' + String(i).padStart(3, '0') + (JPG_SPRITES.has(i) ? '.jpg' : '.png');
  images.push(im);
}
const pauseImg = new Image(); pauseImg.src = 'image/pause.jpg';

/* 音效 ID 對應（帳本 §10）：1-27 LoogN、28 Meghoker、29 Spit1、30 Megaloog、
   31 Megaspit、32 Rocktune、33 Bing、34 Yes、35 69（34/35 與 Hocker1 原版無觸發，不使用） */
const SOUND_FILE = {};
for (let i = 1; i <= 27; i++) SOUND_FILE[i] = 'sound/Loog' + i + '.mp3';
Object.assign(SOUND_FILE, {28:'sound/Meghoker.mp3',29:'sound/Spit1.mp3',30:'sound/Megaloog.mp3',
  31:'sound/Megaspit.mp3',32:'sound/Rocktune.mp3',33:'sound/Bing.mp3',34:'sound/Yes.mp3',35:'sound/69.mp3'});
const sounds = {}; let audioStarted = false;
function ensureAudio() {
  if (audioStarted) return; audioStarted = true;
  for (const id in SOUND_FILE) { const a = new Audio(SOUND_FILE[id]); a.preload = 'auto'; sounds[id] = a; }
  sounds[32].loop = true;
  sounds[32].play().catch(() => {}); // rocktune 循環（首次手勢後啟動，瀏覽器限制適配）
}
function playSnd(id, loop) {
  if (!audioStarted || !sounds[id]) return;
  const a = sounds[id]; a.loop = !!loop;
  try { a.currentTime = 0; } catch (e) {}
  a.play().catch(() => {});
}
function stopSnd(id) { if (sounds[id]) { sounds[id].pause(); sounds[id].loop = false; } }
function sndPlaying(id) { const a = sounds[id]; return !!(a && !a.paused && !a.ended); }
function anyPlaying(ids) { return ids.some(sndPlaying); }

/* ---------- 全域狀態（對應帳本 §6 全域變數） ---------- */
const G = {
  state: 0,            // 0選角 1遊戲 2關卡間 3結束
  character: 0,        // 0=Beavis(右) 1=Butt-Head(左)
  score: 0, goal: 0, displayGoal: 0, timeLeft: 0, level: 0,
  hiScore: parseInt(localStorage.getItem('LoogieHiScore') || '0', 10) || 0,
  megaStock: 0, hits: 0, globalMegaMark: 0,
  paused: false, tickCount: 0,
  mouseX: 160, mouseY: 120,      // 正規化到 320x240 的游標座標 (ecx, eby)
  leftHeld: false, rightHeld: false,
  selectLock: false, hoverSide: null, hoverFrame: 0, hoverTimer: 0,
  inter: null, gameTimer: 58,
  spawn: { t4: 120, t5: 250, t6: 40, t7: 0, t9: 1750 },
  type6Alt: 0,
};
let entities = [], player = null;

function setState(s) {
  G.state = s;
  requestAnimationFrame(fitCanvas);
}
function rand(n) { return Math.floor(Math.random() * n); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
/* 滑鼠映射（帳本 §2）：gameX = ecx*320/260-30，gameY = eby*240/180-30 */
function gameX() { return Math.trunc(G.mouseX * 320 / 260) - 30; }
function gameY() { return Math.trunc(G.mouseY * 240 / 180) - 30; }
function riseOf(charge) { // 速度表查表式上升距離（帳本 §4）
  let s = 0, r = charge;
  while (r > 0) { s += C.speedTable[((r >> 1) & ~3) / 4]; r--; }
  return s;
}

/* ---------- 實體 ---------- */
function addEntity(type, table, x, y, extra) {
  const e = Object.assign({ type, table, x, y, vx: 0, vy: 0, frame: 0, timer: 0,
    state: 0, charge: 0, mega: 0, dead: false }, extra || {});
  entities.push(e); return e;
}
function frameDur(e) { return ANIM[e.table][e.frame][1]; }
function advance(e, lo, hi) { // 通用 duration 推進，frame 在 [lo,hi] 循環
  if (++e.timer >= frameDur(e)) { e.timer = 0; e.frame = e.frame >= hi ? lo : e.frame + 1; }
}
function bboxOf(e, frameOverride) {
  const f = (frameOverride === undefined ? e.frame : frameOverride);
  const bb = ANIM[e.table][f][2];
  return bb ? { x: e.x + bb[0], y: e.y + bb[1], w: bb[2], h: bb[3] } : null;
}
function overlap(a, b) {
  return a && b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function initLevelEntities() {
  entities = [];
  player = addEntity(1, G.character === 1 ? 'playerButtHead' : 'playerBeavis', 160, 240,
    { state: 0, charge: 0, megaCharge: false, pendingSpit: false });
  addEntity(2, 'type2', 248, 24, { frame: 1 }); // 紅旗背景件
}
function resetLevelCounters() { // 401440
  G.spawn = { t4: 120, t5: 250, t6: 40, t7: 0, t9: 1750 };
  G.megaStock = 0; G.hits = 0; G.type6Alt = 0; G.globalMegaMark = 0; G.gameTimer = 58;
}

/* ---------- 流程 ---------- */
function chooseCharacter(ch) {
  if (G.state !== 0 || G.selectLock) return;
  ensureAudio();
  G.character = ch; G.selectLock = true;
  const sndId = ch === 1 ? 23 : 15; // Butt-Head loog23 / Beavis loog15
  playSnd(sndId);
  // 原版忙等選角音播完；網頁版等 ended（上限 3 秒避免卡住）
  const started = Date.now();
  const wait = setInterval(() => {
    if (!sndPlaying(sndId) || Date.now() - started > 3000) {
      clearInterval(wait); G.selectLock = false;
      G.score = 0; G.level = 0; G.timeLeft = 0; G.goal = 0; G.displayGoal = 0;
      initLevelEntities(); startIntermission();
    }
  }, 50);
}
function startIntermission() { // 4013F0 + 4016F0
  const bonus = G.timeLeft;
  G.timeLeft = C.levelTime[G.level];
  G.goal = G.score + C.goalInc[G.level];
  G.inter = { phase: 0, timer: 60, bonus, hadBonus: bonus > 0 };
  setState(2);
}
function startLevel() {
  resetLevelCounters(); initLevelEntities(); setState(1);
}
function gameOver() { // 4014E0
  if (G.score > G.hiScore) {
    G.hiScore = G.score;
    try { localStorage.setItem('LoogieHiScore', String(G.hiScore)); } catch (e) {}
  }
  playSnd(G.character === 1 ? 11 : 21);
  setState(3);
}
function restart() { // 結束畫面點一下回選角（嵌入選單 New Game 命令18 有據適配）
  ensureAudio();
  for (const id in sounds) if (+id !== 32) stopSnd(+id);
  if (audioStarted && !sndPlaying(32)) sounds[32].play().catch(() => {});
  G.paused = false; document.body.classList.remove('paused');
  clearChargeInput(); G.selectLock = false;
  G.score = 0; G.level = 0; G.timeLeft = 0; G.goal = 0; G.displayGoal = 0;
  G.inter = null; G.megaStock = 0; G.hits = 0; G.globalMegaMark = 0; G.hoverSide = null;
  entities = []; player = null;
  setState(0);
}

/* ---------- 得分/命中（帳本 §5） ---------- */
function hitCount() { // 404280：每滿10次 Mega+1（上限11），計數上限1000歸零
  G.hits++;
  if (G.hits % 10 === 0) G.megaStock = Math.min(11, G.megaStock + 1);
  if (G.hits >= 1000) G.hits = 0;
}
function addScore(points) { // 4016C0：全域 Mega 標記非0時 x2（原版 quirk）
  G.score += G.globalMegaMark !== 0 ? points * 2 : points;
}
function playHitVoice() { // 4042D0：檢查表任一播放中則不播
  const check = G.character === 1 ? C.voiceCheckButtHead : C.voiceCheckBeavis;
  if (anyPlaying(check)) return;
  const table = G.character === 1 ? C.voiceButtHead : C.voiceBeavis;
  playSnd(table[rand(table.length)]);
}
function registerHit(points, extraHit) {
  hitCount(); if (extraHit) hitCount();
  addScore(points); playHitVoice();
}
/* 目標檢查口水（帳本 §4/§5）：frame 窗口 + AABB（每幀 bbox） */
function checkSpitHit(target, frameLo, frameHi) {
  const tb = bboxOf(target);
  for (const s of entities) {
    if (s.type !== 3 || s.dead) continue;
    if (s.frame < frameLo || s.frame > frameHi) continue;
    if (overlap(tb, bboxOf(s, s.frame + s.mega))) {
      s.frame = 13; s.timer = 0; // 濺開段
      return s;
    }
  }
  return null;
}

/* ---------- 玩家（402C80） ---------- */
function spawnSpit(charge, mega) {
  const big = charge >= 30;
  addEntity(3, 'spit', player.x, big ? 154 : 172,
    { charge, mega: mega ? 17 : 0 });
  if (mega) G.megaStock = Math.max(0, G.megaStock - 1);
}
function startCharge(mega) {
  player.state = 1; player.charge = 0; player.megaCharge = mega;
  player.frame = 14; player.timer = 0;
  G.globalMegaMark = mega ? 17 : 0;
  addEntity(8, 'chargeInd', 0, 140);
  playSnd(mega ? 30 : 28);
}
function releaseCharge() {
  stopSnd(28); stopSnd(30);
  const charge = player.charge, mega = player.megaCharge;
  if (charge < 30) {
    player.state = 2; player.frame = 16; player.timer = 0;
    spawnSpit(charge, mega); playSnd(29); // spit1
  } else {
    player.state = 3; player.frame = 21; player.timer = 0;
    player.pendingSpit = true; playSnd(31); // megaspit，口水於 frame22 生成
  }
}
function updatePlayer() {
  player.x = clamp(gameX(), 0, 319); player.y = 240;
  if (player.state === 0) {
    if (G.leftHeld) startCharge(false);
    else if (G.rightHeld && G.megaStock > 0) startCharge(true);
    else { // 待機：duration 表通用推進（驅動點未追蹤，推定；避開蓄力/吐出幀）
      if (++player.timer >= frameDur(player)) {
        player.timer = 0;
        player.frame = player.frame === 13 ? 24 : player.frame >= 36 ? 0 : player.frame + 1;
        if (player.frame > 13 && player.frame < 24) player.frame = 24;
      }
    }
  } else if (player.state === 1) {
    const held = player.megaCharge ? G.rightHeld : G.leftHeld;
    if (!held) releaseCharge();
    else {
      player.charge = Math.min(61, player.charge + 1);
      if (player.frame === 14 && ++player.timer >= frameDur(player)) {
        player.frame = 15; player.timer = 0;
      }
    }
  } else { // 吐出動畫 16-17（小）/ 21-23（大）
    if (++player.timer >= frameDur(player)) {
      player.timer = 0; player.frame++;
      if (player.state === 3 && player.frame === 22 && player.pendingSpit) {
        player.pendingSpit = false; spawnSpit(player.charge, player.megaCharge);
      }
      if ((player.state === 2 && player.frame > 17) ||
          (player.state === 3 && player.frame > 23)) {
        player.state = 0; player.frame = 0;
        entities.forEach(e => { if (e.type === 8) e.dead = true; });
      }
    }
  }
  // 蓄力指示 y：頂點上方 32px（帳本 §4）
  for (const e of entities) if (e.type === 8 && !e.dead) {
    e.y = 140 - riseOf(player.charge) - (player.charge >= 30 ? 18 : 0);
    advance(e, 0, 1);
  }
}

/* ---------- 目標生成（402850） ---------- */
function spawner() {
  const s = G.spawn;
  if (--s.t4 <= 0) { s.t4 = 800 + (rand(256)); addEntity(4, 'type4', 379, 22, { vx: -2 }); }
  if (--s.t5 <= 0) { s.t5 = 500 + rand(512); addEntity(5, 'type5', 360, 82 + rand(32), { vx: -1 }); }
  if (--s.t6 <= 0) {
    s.t6 = 300 + rand(512);
    const start = G.type6Alt ? 29 : 0; G.type6Alt ^= 1;
    addEntity(6, 'type6', 160, 36, { frame: start, startFrame: start, endFrame: start ? 54 : 29 });
    if (rand(5) === 0) { // 1/5 機率 loog9（角色語音未播放時）
      const check = G.character === 1 ? C.voiceCheckButtHead : C.voiceCheckBeavis;
      if (!anyPlaying(check)) playSnd(9);
    }
  }
  if (--s.t7 <= 0) {
    s.t7 = 400;
    const e = addEntity(7, 'type7', 86, 187, { vx: 0, vy: -1, frame: 0 });
    const r = rand(4);
    if (r === 0) { e.frame = 7; e.vx = 1; } else if (r === 1) { e.frame = 1; e.vx = -1; }
  }
  if (s.t9 > 0 && --s.t9 <= 0) { // 每關一次，轉負不再生成
    s.t9 = -1;
    addEntity(9, 'type9', -20, 130, { vx: 1, frame: 11, state: 0, pauseTimer: 0, moveFlip: 0, prevState: 0 });
  }
}

/* ---------- 實體更新 ---------- */
function updateEntity(e) {
  switch (e.type) {
    case 2: advance(e, 1, 7); break; // 紅旗
    case 3: { // 口水（403060）
      if (e.charge > 0) { e.y -= C.speedTable[((e.charge >> 1) & ~3) / 4]; e.charge--; }
      if (++e.timer >= 6) { e.timer = 0; if (++e.frame >= 17) e.dead = true; }
      break;
    }
    case 4: { // 汽車
      e.x += e.vx;
      if (e.state === 0) {
        advance(e, 0, 3);
        if (checkSpitHit(e, 8, 10)) { e.state = 1; e.frame = 4; e.timer = 0; registerHit(10); }
      } else if (++e.timer >= frameDur(e)) {
        e.timer = 0; e.frame++;
        if (e.frame > 5) { e.frame = 0; e.state = 0; }
      }
      if (e.x <= -60) e.dead = true;
      break;
    }
    case 5: { // 機車
      e.x += e.vx;
      if (e.state === 0) {
        advance(e, 0, 3);
        if (checkSpitHit(e, 7, 11)) { e.state = 1; e.frame = 4; e.timer = 0; registerHit(2); }
      } else if (++e.timer >= frameDur(e)) {
        e.timer = 0; e.frame++;
        if (e.frame > 6) { e.frame = 0; e.state = 0; }
      }
      if (e.x <= -40) e.dead = true;
      break;
    }
    case 6: { // 小蟲/松鼠類
      if (e.state === 0) {
        const spit = checkSpitHit(e, 7, 9);
        if (spit) {
          if (e.frame < C.type6disp.length) e.x += C.type6disp[e.frame];
          e.frame = e.startFrame === 0 ? 58 : 54; e.endFrame = 62; e.state = 1; e.timer = 0;
          registerHit(5, true);
          break;
        }
      }
      if (++e.timer >= frameDur(e)) {
        e.timer = 0; e.frame++;
        if (e.frame >= e.endFrame) e.dead = true;
      }
      break;
    }
    case 7: { // 方向三角
      e.x += e.vx; e.y += e.vy;
      if (checkSpitHit(e, 4, 7)) {
        e.frame = (e.frame + 1) & 7;
        e.vx = C.type7vx[e.frame]; e.vy = C.type7vy[e.frame];
        registerHit(7);
      }
      if (e.x <= -16 || e.x >= 336 || e.y <= -16) e.dead = true;
      break;
    }
    case 9: updateType9(e); break;
  }
}
/* type9 路人狀態機主幹（帳本 §5；停頓/轉向分支未逐一驗證，見 README） */
function updateType9(e) {
  const segLo = e.vx > 0 ? 9 : 27; // 方向段（推定對應）
  if (e.state === 0 || e.state === 1) { // 行走/停頓
    const spit = checkSpitHit(e, 7, 12);
    if (spit) {
      registerHit(1);
      if (spit.mega) { e.state = 4; e.frame = 36; e.timer = 0; playSnd(1); }
      else {
        e.state = 3; e.frame = 36; e.timer = 0;
        const check = G.character === 1 ? C.voiceCheckButtHead : C.voiceCheckBeavis;
        if (!anyPlaying(check)) playSnd(C.type9voice[rand(4)]);
      }
      return;
    }
  }
  if (e.state === 0) {
    e.moveFlip ^= 1;
    if (e.moveFlip) e.x += e.vx; // 隔 tick 移動 0.5px/tick
    if (e.frame < segLo || e.frame > segLo + 8) e.frame = segLo + 2;
    advance(e, segLo, segLo + 8);
    if (e.x >= 340) { e.vx = -1; e.frame = 29; }
    if (e.x <= -20 && e.vx < 0) { e.vx = 1; e.frame = 11; }
    if (rand(512) === 0) { e.state = 1; e.pauseTimer = (rand(2) ? 100 + rand(256) : 20 + rand(64)); }
  } else if (e.state === 1) {
    if (--e.pauseTimer <= 0) e.state = 0;
  } else if (e.state === 3) { // 一般受擊序列後恢復
    if (++e.timer >= frameDur(e)) {
      e.timer = 0; e.frame++;
      if (e.frame > 43) { e.state = 0; e.frame = segLo + 2; }
    }
  } else if (e.state === 4) { // Mega 命中：播 loog1，播完進狀態5
    advance(e, 36, 47);
    if (audioStarted && !sndPlaying(1)) { e.state = 5; e.pauseTimer = 300; }
    if (!audioStarted && ++e.pauseTimer > 300) { e.state = 5; e.pauseTimer = 300; }
  } else if (e.state === 5) { // 特殊序列循環後恢復（獨立模式）
    advance(e, 36, 47);
    if (--e.pauseTimer <= 0) { e.state = 0; e.frame = segLo + 2; }
  }
}

/* ---------- 各狀態更新 ---------- */
function updateSelect() {
  // hover 判定用畫面座標（點畫面角色可選，觸控適配）；bbox 取自 hover 表
  const butt = { x: 40, y: 240 }, beavis = { x: 280, y: 240 };
  const inBox = (pos, table) => {
    const bb = ANIM[table][0][2];
    return G.mouseX >= pos.x + bb[0] && G.mouseX <= pos.x + bb[0] + bb[2] &&
           G.mouseY >= pos.y + bb[1] && G.mouseY <= pos.y + bb[1] + bb[3];
  };
  G.hoverSide = inBox(butt, 'selButtHover') ? 'butt' : inBox(beavis, 'selBeavisHover') ? 'beavis' : null;
  if (++G.hoverTimer >= 6) { G.hoverTimer = 0; G.hoverFrame = (G.hoverFrame + 1) % 6; }
  if (G.leftHeld && G.hoverSide && !G.selectLock)
    chooseCharacter(G.hoverSide === 'butt' ? 1 : 0);
}
function updateInter() {
  const it = G.inter;
  entities.forEach(e => { if (e.type === 2) updateEntity(e); });
  if (it.phase === 0) { if (--it.timer <= 0) { it.phase = 1; if (it.bonus > 0) playSnd(33, true); } }
  else if (it.phase === 1) {
    if (it.bonus > 0) { it.bonus--; G.timeLeft++; }
    if (it.bonus <= 0) { stopSnd(33); it.phase = 2; it.timer = 60; }
  } else if (it.phase === 2) {
    if (--it.timer <= 0) { playSnd(33); it.phase = 3; it.timer = 150; }
  } else if (it.phase === 3) {
    if (--it.timer <= 0 || G.leftHeld || G.rightHeld) {
      G.displayGoal = G.goal; startLevel();
    }
  }
}
function updateGame() {
  updatePlayer();
  spawner();
  for (const e of entities) if (e.type !== 1 && e.type !== 8) updateEntity(e);
  entities = entities.filter(e => !e.dead);
  // 計時：60 tick = 1 遊戲秒（初值58）
  if (--G.gameTimer <= 0) { G.gameTimer = 60; G.timeLeft--; }
  if (G.timeLeft <= 0) { G.timeLeft = 0; gameOver(); }
  else if (G.score >= G.goal) {
    if (G.level >= 9) gameOver(); // 第11關原版未定義：10關達標直接結束（適配揭露）
    else { G.level++; startIntermission(); }
  }
}
function update() {
  G.tickCount++;
  if (G.state === 0) updateSelect();
  else if (G.state === 1) updateGame();
  else if (G.state === 2) updateInter();
  else if (G.state === 3) entities.forEach(e => { if (e.type === 2) updateEntity(e); });
}

/* ---------- 繪圖 ---------- */
function drawSprite(idx, x, y) {
  const s = SPR[idx], im = images[idx];
  if (im.complete && im.naturalWidth) ctx.drawImage(im, x + s[2], y + s[3]);
}
function drawNumber(value, x, y) { // 數字精靈131-140，字寬10，最多5位
  const str = String(Math.max(0, Math.min(99999, value)));
  for (let i = 0; i < str.length; i++) drawSprite(131 + (+str[i]), x + i * 10, y);
  return str.length * 10;
}
function drawHUD() {
  drawSprite(147, 5, 2); // SCORE:
  let x = 68 + drawNumber(G.score, 68, 16);
  drawSprite(141, x, 16); x += 10; // /
  drawNumber(G.displayGoal, x, 16);
  drawSprite(142, 230, 2); // TIME:
  drawNumber(G.timeLeft, 280, 16);
  for (let i = 0; i < G.megaStock; i++) drawSprite(192, 20 + 25 * i, 236);
}
function entitySprite(e) {
  if (e.type === 3) return ANIM.spit[e.frame + e.mega][0];
  return ANIM[e.table][e.frame][0];
}
function entityZ(e) { // 帳本 §3
  if (e.type === 2) return 400;
  if (e.type === 7) return 390;
  if (e.type === 3 || e.type === 8) return 1000;
  return e.y + 16;
}
function drawEntities() {
  const list = entities.slice().sort((a, b) => entityZ(a) - entityZ(b));
  for (const e of list) drawSprite(entitySprite(e), e.x, e.y);
}
function draw() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 320, 240);
  if (G.paused) { if (pauseImg.complete) ctx.drawImage(pauseImg, 0, 0); return; }
  if (G.state === 0) {
    drawSprite(210, 0, 0);
    drawSprite(G.hoverSide === 'butt' ? ANIM.selButtHover[G.hoverFrame][0] : 194, 40, 240);
    drawSprite(G.hoverSide === 'beavis' ? ANIM.selBeavisHover[G.hoverFrame][0] : 201, 280, 240);
    drawSprite(208, clamp(G.mouseX, 0, 319), clamp(G.mouseY, 0, 239)); // 手形游標
    return;
  }
  drawSprite(209, 0, 0);
  drawEntities();
  drawHUD();
  if (G.state === 2 && G.inter) {
    if (G.inter.phase <= 1 && G.inter.hadBonus) {
      drawSprite(144, 100, 80); // TIME BONUS:
      drawNumber(G.inter.bonus, 212, 94);
    } else if (G.inter.phase === 3) {
      drawSprite(146, 65, 80); // NEXT LEVEL
      const w = drawNumber(G.goal, 170, 92);
      drawSprite(143, 170 + w + 6, 81); // POINTS（實圖證實，非斜線）
    }
  }
  if (G.state === 3) {
    drawSprite(193, 120, 70); // GAME OVER
    drawSprite(145, 95, 95);  // HIGH SCORE:
    drawNumber(G.hiScore, 210, 109);
  }
}

/* ---------- 主迴圈：17ms tick 累積器 ---------- */
let lastTime = performance.now(), accumulator = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (G.paused) { lastTime = now; draw(); return; }
  accumulator += now - lastTime; lastTime = now;
  let ticks = Math.floor(accumulator / 17);
  if (ticks > 10) ticks = 10; // 防分頁切換回來暴衝（網頁適配）
  accumulator -= ticks * 17;
  if (accumulator > 170) accumulator = 0;
  for (let i = 0; i < ticks; i++) update();
  draw();
}
requestAnimationFrame(loop);

/* ---------- 輸入（無按鈕，純畫面直接控制） ----------
   桌機滑鼠照原版：移動瞄準（ecx 公式）、左鍵按住蓄力、右鍵 Mega、
   點角色選角、Pause 鍵暫停、ESC 回主選單（選角）、GAME OVER 點畫面回選角；
   左上角 ☰ 選單（說明／回主選單，開啟自動暫停）。
   手機觸控（HTML 適配，張書維裁決「在遊戲畫面直接控制最快」
   「因為可以直接觸控玩，所以不需要做按鈕」）：
   - 選角：點畫面左半大頭蛋（Butt-Head）／右半痞四（Beavis）。
   - 一根手指按住畫面左右拖曳（豎版也可在底下觸控區相對滑動）：角色跟隨手指 x
     （手指到哪、角色到哪；觸控映射反解原版公式 mouseX=(目標x+30)*260/320，
     與滑鼠公式不同屬適配揭露），按住同時蓄力、放開吐口水。
   - 兩根手指同時按住：轉 Mega 蓄力（第二指加入即切換，移動跟隨主指；
     主指先放開由另一指接手不跳位），放開到零指才吐 Mega；
     無 Mega 庫存時兩指退回普通蓄力，不卡死。
   - 三指輕點：暫停（取消蓄力不誤吐）；暫停畫面點一下恢復。
   - GAME OVER 點一下畫面回選角；遊戲中不提供誤觸重開。 */
let mouseOwnerId = null;                 // 滑鼠蓄力擁有者（pointerId）
const touchPointers = new Map();         // 觸控 id -> { x, y }（client 座標）
const swallowedPointers = new Set();     // 已處理的點按（選角/恢復/重開/三指暫停），放開前不觸發其他動作
let primaryTouchId = null;               // 主指（移動跟隨）
let primaryAimOffset = 0;                // 主指接手時的目标 x 與手指 x 差（遊戲 px，避免跳位）
let touchMode = null;                    // 'normal' | 'mega'
let swallowTouchUntil = 0;               // 恢復/重開後短暫吞掉同手勢其餘手指，避免誤蓄力/誤選角
function tryCapture(el, ev) { try { el.setPointerCapture(ev.pointerId); } catch (e) {} }
function setAimPlayerX(px) { // 目標角色 x（0-319）反解回 mouseX，讓 gameX() 回到該 x
  G.mouseX = (clamp(px, 0, 319) + 30) * 260 / 320;
}
function canvasGameX(clientX) {
  const r = canvas.getBoundingClientRect();
  return (clientX - r.left) / r.width * 320;
}
function updateMouseFromEvent(ev) { // 原版滑鼠映射：ecx/eby 正規化到 320x240
  const r = canvas.getBoundingClientRect();
  G.mouseX = clamp(Math.trunc((ev.clientX - r.left) / r.width * 320), 0, 319);
  G.mouseY = clamp(Math.trunc((ev.clientY - r.top) / r.height * 240), 0, 239);
}
function aimFromTouch(ev) { // 畫面直接控制：手指 x 即角色瞄準 x
  const r = canvas.getBoundingClientRect();
  setAimPlayerX(canvasGameX(ev.clientX) + primaryAimOffset);
  G.mouseY = clamp(Math.trunc((ev.clientY - r.top) / r.height * 240), 0, 239);
}
function cancelCharge() { // 暫停/重開時取消蓄力，恢復後不誤吐
  if (player && player.state === 1) {
    player.state = 0; player.frame = 0; player.timer = 0;
    player.charge = 0; player.megaCharge = false; player.pendingSpit = false;
    G.globalMegaMark = 0;
    entities.forEach(e => { if (e.type === 8) e.dead = true; });
    stopSnd(28); stopSnd(30);
  }
}
function clearChargeInput() {
  mouseOwnerId = null; primaryTouchId = null; touchMode = null;
  touchPointers.clear();
  G.leftHeld = G.rightHeld = false;
}
function convertChargeToMega() { // 第二指加入：普通蓄力即時轉 Mega
  if (player && player.state === 1 && !player.megaCharge) {
    player.megaCharge = true; G.globalMegaMark = 17;
    stopSnd(28); playSnd(30);
  }
}

const touchZone = document.getElementById('touchZone');
function onPointerMove(ev, zone) {
  if (ev.pointerType === 'mouse') {
    if (zone === 'pad' && mouseOwnerId === ev.pointerId && (G.leftHeld || G.rightHeld)) aimFromTouch(ev);
    else if (zone === 'canvas') updateMouseFromEvent(ev);
    return;
  }
  const p = touchPointers.get(ev.pointerId);
  if (!p) return;
  p.x = ev.clientX; p.y = ev.clientY;
  if (ev.pointerId === primaryTouchId) aimFromTouch(ev);
}
function onPointerDown(ev, zone) {
  ensureAudio(); ev.preventDefault();
  if (G.paused) { // 暫停畫面點一下恢復（該指放開前不蓄力）
    setPaused(false);
    if (ev.pointerType !== 'mouse') {
      swallowedPointers.add(ev.pointerId);
      swallowTouchUntil = performance.now() + 400;
    }
    return;
  }
  if (G.state === 3) { // GAME OVER 點一下回選角
    restart();
    if (ev.pointerType !== 'mouse') {
      swallowedPointers.add(ev.pointerId);
      swallowTouchUntil = performance.now() + 400;
    }
    return;
  }
  if (ev.pointerType !== 'mouse' && performance.now() < swallowTouchUntil) {
    swallowedPointers.add(ev.pointerId); return;
  }
  if (ev.pointerType === 'mouse') {
    if (zone === 'pad') { // 觸控區相對滑動（滑鼠亦可）
      primaryAimOffset = clamp(gameX(), 0, 319) - canvasGameX(ev.clientX);
    } else updateMouseFromEvent(ev);
    tryCapture(zone === 'pad' ? touchZone : canvas, ev);
    if (mouseOwnerId === null) mouseOwnerId = ev.pointerId;
    if (ev.button === 2) G.rightHeld = true; else if (ev.button === 0) G.leftHeld = true;
    return;
  }
  /* ---- 觸控 ---- */
  tryCapture(zone === 'pad' ? touchZone : canvas, ev);
  if (G.state === 0) { // 選角：點畫面左半大頭蛋／右半痞四（觸控區不選角）
    swallowedPointers.add(ev.pointerId);
    if (zone === 'canvas') {
      updateMouseFromEvent(ev);
      chooseCharacter(canvasGameX(ev.clientX) < 160 ? 1 : 0);
    }
    return;
  }
  touchPointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  const count = touchPointers.size;
  if (count >= 3) { // 三指輕點暫停：全部手指吞掉，放開不誤吐/不誤恢復
    for (const id of touchPointers.keys()) swallowedPointers.add(id);
    clearChargeInput(); cancelCharge();
    if (G.state === 1 || G.state === 2) setPaused(true);
    return;
  }
  if (count === 1) {
    primaryTouchId = ev.pointerId; touchMode = 'normal';
    // 畫面：手指 x 即角色 x（絕對）；觸控區：相對滑動 1:1（滑多少、角色移多少）
    primaryAimOffset = zone === 'pad'
      ? clamp(gameX(), 0, 319) - canvasGameX(ev.clientX) : 0;
    aimFromTouch(ev);
    G.leftHeld = true; G.rightHeld = false; // 按住＝移動＋蓄力
  } else if (count === 2 && touchMode !== 'mega') {
    if (G.state === 1 && G.megaStock > 0) { // 兩指＝Mega
      touchMode = 'mega'; G.leftHeld = false; G.rightHeld = true;
      convertChargeToMega();
    }
    // 無庫存（或關卡間）：維持普通蓄力，不卡死
  }
}
for (const [el, zone] of [[canvas, 'canvas'], [touchZone, 'pad']]) {
  el.addEventListener('pointermove', ev => onPointerMove(ev, zone));
  el.addEventListener('pointerdown', ev => onPointerDown(ev, zone));
  el.addEventListener('pointerup', releasePointer);
  el.addEventListener('pointercancel', releasePointer);
}
function releasePointer(ev) {
  if (ev.pointerType === 'mouse') {
    if (ev.button === 2) G.rightHeld = false;
    else if (ev.button === 0) G.leftHeld = false;
    if (!G.leftHeld && !G.rightHeld && mouseOwnerId === ev.pointerId) mouseOwnerId = null;
    return;
  }
  if (swallowedPointers.delete(ev.pointerId)) return;
  if (!touchPointers.delete(ev.pointerId)) return;
  if (touchPointers.size === 0) { // 放開到零指才吐出
    primaryTouchId = null; touchMode = null;
    G.leftHeld = false; G.rightHeld = false;
  } else if (ev.pointerId === primaryTouchId) {
    // 主指先放開：另一指接手移動，記偏移避免瞄準跳位；蓄力模式不變
    const [nextId, p] = touchPointers.entries().next().value;
    primaryTouchId = nextId;
    primaryAimOffset = clamp(gameX(), 0, 319) - canvasGameX(p.x);
  }
}
document.addEventListener('contextmenu', ev => ev.preventDefault());
window.addEventListener('pointerup', ev => { if (ev.button === 2) G.rightHeld = false; });
window.addEventListener('blur', () => { clearChargeInput(); cancelCharge(); });

function setPaused(v) {
  if (G.paused === v) return;
  G.paused = v;
  document.body.classList.toggle('paused', v);
  if (v) { for (const id in sounds) sounds[id].pause(); clearChargeInput(); cancelCharge(); }
  else if (audioStarted) sounds[32].play().catch(() => {});
  draw();
}
/* ---------- 漢堡選單（唯一按鈕；說明／回主選單，開啟自動暫停，關閉恢復） ----------
   ESC 回主選單（選角畫面）為使用者指定追加；面板開著時 ESC 先關面板。
   原版規則/座標/蓄力公式不改，Pause 鍵暫停不變。 */
const helpOverlay = document.getElementById('helpOverlay');
const menuView = document.getElementById('menuView');
const helpView = document.getElementById('helpView');
let menuOpen = false, menuPausedGame = false, menuViewName = 'menu';
function showMenuView(name) {
  menuViewName = name;
  menuView.hidden = name !== 'menu';
  helpView.hidden = name !== 'help';
}
function setMenu(open) {
  if (menuOpen === open) return;
  menuOpen = open; helpOverlay.hidden = !open;
  if (open) {
    showMenuView('menu');
    menuPausedGame = !G.paused && (G.state === 1 || G.state === 2);
    if (menuPausedGame) setPaused(true); // 同時取消蓄力，開啟中不誤觸
  } else {
    swallowTouchUntil = performance.now() + 400; // 關閉的點按不誤蓄力
    if (menuPausedGame) { menuPausedGame = false; setPaused(false); }
  }
}
function goHome() { // 回主選單（選角）：重置分數/關卡/蓄力/輸入、解除暫停，不恢復舊局
  menuPausedGame = false;
  if (menuOpen) { menuOpen = false; helpOverlay.hidden = true; }
  swallowTouchUntil = performance.now() + 400;
  restart();
}
document.getElementById('btnHelp').addEventListener('click', ev => {
  ensureAudio(); ev.stopPropagation(); setMenu(true);
});
document.getElementById('btnHelpClose').addEventListener('click', ev => {
  ev.stopPropagation(); setMenu(false);
});
document.getElementById('btnMenuHelp').addEventListener('click', ev => {
  ev.stopPropagation(); showMenuView('help');
});
document.getElementById('btnHelpBack').addEventListener('click', ev => {
  ev.stopPropagation(); showMenuView('menu');
});
document.getElementById('btnMenuHome').addEventListener('click', ev => {
  ev.stopPropagation(); goHome();
});
helpOverlay.addEventListener('pointerdown', ev => {
  if (ev.target === helpOverlay) setMenu(false); // 點面板外關閉
  ev.preventDefault();
});
window.addEventListener('keydown', ev => {
  if (ev.code === 'Escape') {
    if (menuOpen) { setMenu(false); ev.preventDefault(); return; } // 面板開：ESC 只關面板
    if (G.state !== 0) { goHome(); ev.preventDefault(); } // 遊戲中/關卡間/GAME OVER 回選角；已在選角無動作
    return;
  }
  if (ev.code === 'Pause' && !menuOpen) { ensureAudio(); setPaused(!G.paused); ev.preventDefault(); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 1) setPaused(true); // 原版失焦暫停
});

/* ---------- 版面尺寸：320x240 等比放到最大置中（橫版滿高、豎版滿寬） ---------- */
function fitCanvas() {
  const portrait = window.innerHeight >= window.innerWidth;
  const availH = portrait ? window.innerHeight - 46 - 120 : window.innerHeight;
  const w = Math.max(160, Math.floor(Math.min(window.innerWidth, availH * 4 / 3)));
  canvas.style.width = w + 'px';
  canvas.style.height = Math.floor(w * 0.75) + 'px';
}
window.addEventListener('resize', fitCanvas);
setState(0); fitCanvas();

/* 測試注入介面（非遊戲 UI；供自動化驗證讀狀態） */
window.HOCK = { G, get entities() { return entities; }, get player() { return player; },
  chooseCharacter, restart, setPaused, riseOf,
  get touchCount() { return touchPointers.size; }, get touchMode() { return touchMode; },
  get helpOpen() { return menuOpen; },
  get menuOpen() { return menuOpen; }, get menuView() { return menuViewName; } };
