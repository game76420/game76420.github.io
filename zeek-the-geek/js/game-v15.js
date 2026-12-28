'use strict';
/* Zeek the Geek 主線合併版（Part One 15 關 → Part Two 30 關）＋ 6 謎題包（原謎題包 6/7 與主線重複，第九輪移除）
   證據來源：原版 exe 靜態反組譯（seg2 tick 主邏輯、seg3 Piclasop/危害/鍵盤、
   seg5 繪圖/滑鼠/存讀檔、seg6 音效）。第三輪依反編譯複核改為 tick 對齊引擎：
   tick=100ms、決策在 tick 開頭、移動 8 tick/格（每 tick 4.5px）、
   踩格效果決策時觸發、分數次 tick 結算、Bonus 不在重開重置。
   使用者指定合併設計（非原版）：45 關連續主線、分數延續、總關編號顯示、
   自由選關/跳關不扣分、移除存檔功能（原版跳關扣分且含存讀檔）。
   Web 適配（揭露）：繁中介面、名人堂 localStorage、搖桿、輸入堆疊長按、
   MIDI WebAudio 合成、繪製插值平滑（邏輯仍 tick 對齊）。 */
const W = 17, H = 12, TILE = 36, OX = 10, OY = 10;
const TICK_MS = 100;
/* 加速減速（使用者指定追加，非原版規則）：一顆按鈕循環切換倍率，
   等比縮放 tick 間隔（1x=100ms 原版速度），規則/幀序不變，BGM 不變速。 */
const SPEED_LEVELS = [1, 1.5, 2, 0.5];
const RULES = {
  bonusFirst: 8050, bonusNext: 8001,
  score: { flower: 50, egg: 100, gate: 200, crystalEach: 200, chest: 1000 },
  pillTicks: 200, digestAppleTicks: 135, digestRottenTicks: 815, // 含獵物15tick(seg2:2934/2c3c)
  budOpenTicks: 6, crystalDissolveTicks: 38, fuseTicks: 121,
  explosionAnimTicks: 1, laserTicks: 2, preyTicks: 15, sleepTicks: 60,
};
const TILE_BMP = {
  12: 722, 13: 798, 14: 703, 17: 734, 18: 807, 19: 735, 20: 784,
  21: 808, 22: 736, 23: 848, 24: 848, 25: 849, 26: 849, 66: 792, 67: 731, 68: 732,
  78: 721, 79: 800, 80: 761, 81: 761, 83: 809, 84: 810, 85: 811,
  86: 757, 87: 758, 88: 852, 89: 739, 90: 853, 91: 854, 92: 855,
  93: 856, 94: 759, 95: 760, 100: 722, 235: 832, 4000: 793, 4200: 816,
};
const WALLS = new Set([79, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95]);
const PUSHABLE = new Set([14, 23, 24, 25, 26, 78, 80, 4000]);
const $ = (s) => document.querySelector(s);
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_ORDER_RLUD = ['right', 'left', 'up', 'down'];

/* ---------------- 圖片（只預載實際繪製的 id，含邊框 744-747） ---------------- */
const images = {};
let imagesReady = false;
function loadImage(src) {
  return new Promise((res) => {
    const img = new Image();
    const timer = setTimeout(() => res(null), 6000); // 卡住視同失敗放行
    img.onload = () => { clearTimeout(timer); res(img); };
    img.onerror = () => { clearTimeout(timer); res(null); };
    img.src = src;
  });
}
async function preloadImages() {
  const ids = new Set(Object.values(TILE_BMP));
  [700,701,702,705,706,707,708,709,710,711,712,713,714,715,716,717,718,719,720,
   723,724,725,726,727,728,729,730,733,775,776,777,778,
   737,738,740,741,742,743,744,745,746,747,752,779,780,781,782,
   785,786,787,788,793,794,795,796,802,803,
   816,817,818,819,820,821,822,823,824,825,826,827,
   828,829,830,831,832,833,834,835,836,837,838,839,840,841,842,843,844,845,
   859,860,861,862,863,864,865,866,867,868,869,870,871,872,873].forEach(i => ids.add(i));
  await Promise.all([...ids].map(async (id) => {
    images[id] = await loadImage('image/bmp_' + id + '.png');
  }));
  imagesReady = true;
}
function drawBmp(ctx, id, x, y, w, h) {
  const img = images[id];
  if (img) ctx.drawImage(img, Math.round(x * 2) / 2, Math.round(y * 2) / 2,
                         w || img.width, h || img.height);
}

/* ---------------- 音效（索引對照 seg6:1a1d 載入序 950-957） ----------------
   950 腳步（進度1/3/5/7）、951 踩消耗格、952 死亡（3200 進度10，seg2:2ec9）、
   953 紫花進食、954 爆炸、955 雷射、956 Piclasop 咬死、957 水晶消散完成 */
let soundOn = true, musicOn = true;
const SFX = { step: 950, consume: 951, death: 952, eat: 953, explosion: 954,
              laser: 955, bite: 956, crystal: 957 };
const sfxPool = {};
function initSfxPool() {
  for (const id of [950, 951, 952, 953, 954, 955, 956, 957]) {
    sfxPool[id] = [];
    for (let i = 0; i < 3; i++) {
      const a = new Audio('sound/sound_' + id + '.wav');
      a.preload = 'auto'; a.volume = 0.85;
      sfxPool[id].push(a);
    }
  }
}
function playSfx(name) {
  if (!soundOn) return;
  const pool = sfxPool[SFX[name]];
  if (!pool) return;
  const a = pool.find(x => x.paused || x.ended) || pool[0];
  try { a.currentTime = 0; a.play().catch(() => {}); } catch (e) {}
}

/* 背景音樂：17 首原版 MIDI 離線渲染 Opus（sound/music_XX.opus）循環播放，
   選曲公式照原版證據。瀏覽器不支援 Opus 時才懶載入 music-data 合成備援。
   音效維持原版 WAVE，不在此列。 */
const Music = {
  audio: null, trackIdx: 0, playing: false, opusOk: null,
  ctx: null, timer: null, startedAt: 0, nextNote: 0, synthMode: false,
  ensureCtx() { // 使用者手勢當下呼叫：解鎖音效池（iOS）＋備援合成 ctx
    for (const pool of Object.values(sfxPool)) {
      const a = pool[0];
      if (a && a.paused) { const pr = a.play(); if (pr) pr.then(() => { a.pause(); a.currentTime = 0; }).catch(() => {}); }
    }
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  supportsOpus() {
    if (this.opusOk == null) {
      const a = document.createElement('audio');
      this.opusOk = !!(a.canPlayType('audio/ogg; codecs="opus"') ||
                       a.canPlayType('audio/opus'));
    }
    return this.opusOk;
  },
  start(trackIdx) {
    this.trackIdx = trackIdx;
    this.stopSynth();
    if (!musicOn) { this.playing = false; if (this.audio) this.audio.pause(); return; }
    if (this.supportsOpus()) {
      this.synthMode = false;
      if (!this.audio) {
        this.audio = new Audio();
        this.audio.loop = true;
        this.audio.preload = 'auto';
        this.audio.volume = 0.9;
      }
      const src = 'sound/music_' + String(trackIdx).padStart(2, '0') + '.opus';
      if (!this.audio.src.endsWith(src)) this.audio.src = src;
      try { this.audio.currentTime = 0; } catch (e) {}
      this.playing = true;
      const pr = this.audio.play();
      if (pr) pr.catch(() => {});
    } else {
      this.synthMode = true;
      if (this.audio) this.audio.pause();
      this.ensureCtx();
      if (window.ZEEK_MUSIC) this.playTrack();
      else {
        const sc = document.createElement('script');
        sc.src = 'js/music-data-v15.js';
        sc.onload = () => { if (musicOn && this.synthMode) this.playTrack(); };
        document.head.appendChild(sc);
      }
    }
  },
  pause() {
    if (this.audio && !this.audio.paused) this.audio.pause();
    this.stopSynth();
  },
  resume() {
    if (!musicOn || $('#game').hidden) return;
    if (this.synthMode) { this.ensureCtx(); this.playTrack(); return; }
    if (this.audio && this.playing) {
      const pr = this.audio.play();
      if (pr) pr.catch(() => {});
    } else if (G.pack) {
      const li = levelInfo(G.levelIdx);
      this.start(trackFor(li.originPackId, li.originLocal));
    }
  },
  stop() {
    this.playing = false;
    if (this.audio) this.audio.pause();
    this.stopSynth();
  },
  stopSynth() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  },
  // ---- Opus 不支援時的合成備援（舊版 WebAudio，僅備援）----
  playTrack() {
    const track = (window.ZEEK_MUSIC || [])[this.trackIdx];
    if (!track || !musicOn || !this.ctx) return;
    this.stopSynth();
    this.playing = true;
    this.startedAt = this.ctx.currentTime + 0.08;
    this.nextNote = 0;
    const schedule = () => {
      if (!this.playing || !this.synthMode) return;
      const horizon = this.ctx.currentTime + 0.35;
      while (this.nextNote < track.notes.length) {
        const [t, dur, note, chan, vel, prog] = track.notes[this.nextNote];
        const when = this.startedAt + t / 1000;
        if (when > horizon) break;
        this.playNote(when, dur / 1000, note, chan, vel, prog);
        this.nextNote++;
      }
      if (this.nextNote >= track.notes.length &&
          this.ctx.currentTime > this.startedAt + track.duration / 1000) {
        this.playTrack();
        return;
      }
      this.timer = setTimeout(schedule, 90);
    };
    schedule();
  },
  playNote(when, dur, note, chan, vel, prog) {
    if (chan === 9) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = prog >= 32 && prog <= 39 ? 'triangle' : (chan % 2 ? 'square' : 'triangle');
    osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
    const vol = Math.min(0.14, (vel / 127) * 0.16);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.015);
    gain.gain.setValueAtTime(vol, Math.max(when + 0.015, when + dur - 0.04));
    gain.gain.linearRampToValueAtTime(0, when + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(when); osc.stop(when + dur + 0.02);
  },
};

/* 原版選曲（seg3:0fe2）：Part1/Zeek1 包 level%7；Part2/Zeek2 包 (level+7)%17；
   其他謎題包 16-(level%17)。合併主線以來源段+段內關號計算，不可套全域索引。
   第九輪移除與主線重複的 Zeek1/Zeek2 包，主線 part1/part2 選曲不受影響。 */
function trackFor(originPackId, originLocal) {
  if (originPackId === 'part1') return originLocal % 7;
  if (originPackId === 'part2') return (originLocal + 7) % 17;
  return 16 - (originLocal % 17);
}

/* ---------------- 主線合併包（使用者指定設計，levels.js 不動） ---------------- */
function buildMainPack() {
  const p1 = window.ZEEK_PACKS.find(p => p.id === 'part1');
  const p2 = window.ZEEK_PACKS.find(p => p.id === 'part2');
  return {
    id: 'main', title: 'Zeek the Geek 主線', isMain: true,
    levels: [...p1.levels, ...p2.levels],
    origins: [...p1.levels.map((_, i) => ({ packId: 'part1', local: i })),
              ...p2.levels.map((_, i) => ({ packId: 'part2', local: i }))],
  };
}
let MAIN_PACK = null;
function findPack(id) {
  if (id === 'main') return MAIN_PACK;
  return window.ZEEK_PACKS.find(p => p.id === id);
}
function levelInfo(idx) {
  const pack = G.pack;
  const o = pack.origins ? pack.origins[idx] : { packId: pack.id, local: idx };
  return {
    global: idx + 1, total: pack.levels.length,
    part: o.packId === 'part1' ? 1 : o.packId === 'part2' ? 2 : null,
    local: o.local + 1,
    localTotal: o.packId === 'part1' ? 15 : o.packId === 'part2' ? 30 : pack.levels.length,
    originPackId: o.packId, originLocal: o.local,
  };
}
function levelLabel(idx) {
  const li = levelInfo(idx);
  if (li.part) return '第 ' + li.global + '/' + li.total + ' 關・Part ' +
    (li.part === 1 ? 'One' : 'Two') + ' 第 ' + li.local + '/' + li.localTotal + ' 關';
  return G.pack.title + '・第 ' + li.global + '/' + li.total + ' 關';
}
// 工具列短標題：拿掉包名尾巴的關數（與第 n/total 重複），避免手機截斷
function levelShortLabel(idx) {
  const li = levelInfo(idx);
  if (li.part) return levelLabel(idx);
  const name = G.pack.title.replace(/\s*\d+\s*關$/, '');
  return name + '・第 ' + li.global + '/' + li.total + ' 關';
}

/* ---------------- 遊戲狀態 ---------------- */
const G = {
  pack: null, levelIdx: 0, grid: [], score: 0, levelStartScore: 0,
  levelEarned: 0, highWater: 0, pendingScore: 0,
  bonus: RULES.bonusFirst, hasKey: false, pillTicks: 0, idleTicks: 0,
  state: 'menu', dead: false, deathTicks: 0, deathKind: '', winFlag: false,
  zeek: { x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, dir: 'right',
          moving: false, progress: 0, push: null, consumed: null },
  piclasops: [], purple: {}, fuses: {}, animCells: {}, eyeFrames: {},
  inputStack: [], pendingDir: null, pendingSource: null, pendingAt: 0, mouseTarget: null, blurPaused: false,
  tick: 0, tickAcc: 0, lastTs: 0, gameTime: 0, dialogOpen: false, speedIdx: 0,
  transitionTimer: 0, lastPillSec: -1, pressedBtn: -1,
};
function cellAt(x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return 83;
  return G.grid[y * W + x];
}
function setCell(x, y, v) { if (x >= 0 && y >= 0 && x < W && y < H) G.grid[y * W + x] = v; }
const key2 = (x, y) => x + ',' + y;
function isInvisible() { return G.pillTicks > 0; }
function heldDir() {
  return G.inputStack.length ? G.inputStack[G.inputStack.length - 1].dir : null;
}
function setPending(source, dir) {
  G.pendingDir = dir; G.pendingSource = source; G.pendingAt = performance.now();
}
function inputDown(source, dir) {
  G.inputStack = G.inputStack.filter(s => s.source !== source);
  G.inputStack.push({ source, dir });
  setPending(source, dir);
  G.mouseTarget = null; // 鍵盤/搖桿奪回點格目標（第四輪手感修正）
}
function inputUp(source) {
  G.inputStack = G.inputStack.filter(s => s.source !== source);
  if (G.pendingSource === source && G.inputStack.length) {
    // 放開該方向但還有鍵按住：pending 改回堆疊頂，避免舊方向突發一步。
    // 堆疊已空＝輕點排隊，保留 pending 走一步（原版 WM_KEYDOWN 排隊語意）。
    setPending(G.inputStack[G.inputStack.length - 1].source, heldDir());
  }
}
function clearInputs() {
  G.inputStack = []; G.pendingDir = null; G.pendingSource = null; G.mouseTarget = null;
  if (typeof resetJoystick === 'function') resetJoystick();
}

function startPack(packId, levelIdx, score, opts) {
  opts = opts || {};
  G.pack = findPack(packId);
  G.score = score || 0;
  G.levelEarned = 0; G.highWater = opts.highWater || 0; G.pendingScore = 0;
  if (opts.bonus != null) G.bonus = opts.bonus;
  else if (!opts.keepBonus) { G.bonus = window.__zeekLaunched ? RULES.bonusNext : RULES.bonusFirst; window.__zeekLaunched = true; }
  document.body.classList.add('in-game');
  hideDialog(true);
  hideOverlay();
  fitStage();
  requestAnimationFrame(fitStage);
  Music.ensureCtx();
  loadLevel(levelIdx || 0, true);
}
function loadLevel(idx, freshScore) {
  G.levelIdx = idx;
  G.grid = G.pack.levels[idx].slice();
  G.piclasops = []; G.purple = {}; G.fuses = {}; G.animCells = {}; G.eyeFrames = {};
  G.hasKey = false; G.pillTicks = 0; G.idleTicks = 0;
  G.dead = false; G.deathTicks = 0; G.deathDelay = 0; G.deathEntryTicks = null; G.winFlag = false; G.pendingDeath = null;
  G.pendingDir = null; G.mouseTarget = null; // 實體按住的輸入堆疊保留（手感修正）
  if (freshScore) { G.levelStartScore = G.score; G.levelEarned = 0; G.highWater = 0; G.pendingScore = 0; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = cellAt(x, y);
    if (c === 4900) {
      Object.assign(G.zeek, { x, y, fx: x, fy: y, tx: x, ty: y, dir: 'down', // 4900 朝下
                              moving: false, progress: 0, push: null, consumed: null });
      setCell(x, y, 0);
    } else if (c === 4200) {
      G.piclasops.push({ x, y, fx: x, fy: y, tx: x, ty: y, dir: 'right',
                         moving: false, progress: 0, eatWait: 0,
                         turnTicks: 0, turnDir: null });
      setCell(x, y, 0);
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (cellAt(x, y) === 235) G.eyeFrames[key2(x, y)] = eyePupilBmp(x, y); // 開關卡即朝向Zeek,不先全朝東(seg2:231e)
  G.state = 'playing';
  hideOverlay();
  $('#game-title').textContent = levelShortLabel(idx);
  updateIndicators(true);
  // 原版載入關卡一律重啟音樂（seg3:0b12），含重開/選關/跳關
  const li = levelInfo(idx);
  Music.start(trackFor(li.originPackId, li.originLocal));
}
function restartLevel() {
  // 原版：重開清本關累計，不扣總分、不清水位、Bonus 不重置（seg3:0a1a）
  G.levelEarned = 0; G.pendingScore = 0;
  loadLevel(G.levelIdx, false);
  showOverlay('新 Zeek！（' + levelLabel(G.levelIdx) + '）', 700);
}
function updateIndicators(force) {
  $('#key-indicator').textContent = G.hasKey ? '🔑 鑰匙' : '';
  const sec = Math.ceil(G.pillTicks * TICK_MS / 1000);
  if (force || sec !== G.lastPillSec) {
    G.lastPillSec = sec;
    $('#pill-indicator').textContent = sec > 0 ? '隱形 ' + sec + ' 秒' : '';
  }
  const stage = $('#stage');
  if (stage && G.pack) stage.setAttribute('aria-label',
    levelLabel(G.levelIdx) + '，分數 ' + G.score);
}

/* ---------------- 移動決策（tick 開頭，seg2:0415） ---------------- */
function isBlockedForZeek(x, y) {
  const c = cellAt(x, y);
  if (WALLS.has(c)) return true;
  if ([12, 22, 61, 62, 70, 100, 230, 235, 260, 270, 4100].includes(c)) return true;
  if (c === 68 && !G.hasKey) return true;
  if (c === 67 && G.hasKey) return true; // 鑰匙只能帶一把（seg2:067f）
  if (G.piclasops.some(p => (p.x === x && p.y === y) || (p.moving && p.tx === x && p.ty === y)))
    return true;
  return false;
}
function tryStep(dir) {
  const [dx, dy] = DIRS[dir];
  const z = G.zeek;
  z.dir = dir;
  G.idleTicks = 0;
  const nx = z.x + dx, ny = z.y + dy;
  const c = cellAt(nx, ny);
  if (G.piclasops.some(p => p.x === nx && p.y === ny)) return false;
  if (PUSHABLE.has(c)) {
    const bx = nx + dx, by = ny + dy;
    // 原版：後方一格必須恰為 0（seg2:06c4），Piclasop 佔格自然阻擋
    if (bx >= 0 && by >= 0 && bx < W && by < H && cellAt(bx, by) === 0 &&
        !G.piclasops.some(p => (p.x === bx && p.y === by) || (p.moving && p.tx === bx && p.ty === by))) {
      beginMove(nx, ny, { code: c, fx: nx, fy: ny, tx: bx, ty: by });
      return true;
    }
    return false;
  }
  if (isBlockedForZeek(nx, ny)) return false;
  beginMove(nx, ny, null);
  return true;
}
function beginMove(nx, ny, push) {
  const z = G.zeek;
  z.moving = true; z.progress = 0; z.arriveRender = false;
  G.zeekStartedTick = G.tick; // 起步碼125/150/175/200當tick可被咬(seg3:013d)
  z.fx = z.x; z.fy = z.y; z.tx = nx; z.ty = ny; z.push = push; z.consumed = null;
  if (push) {
    setCell(push.fx, push.fy, 0);
    setCell(push.tx, push.ty, 70); // 目的地標記（原版碼 70）
    // 引信跟著炸藥格走
    const fk = key2(push.fx, push.fy);
    if (G.fuses[fk] != null) {
      G.fuses[key2(push.tx, push.ty)] = G.fuses[fk];
      delete G.fuses[fk];
    }
  } else {
    // 踩格效果決策當下觸發（seg2:05e2），目標格改消耗中 61
    const c = cellAt(nx, ny);
    if ([13, 17, 18, 19, 20, 21, 66, 67, 68].includes(c)) {
      z.consumed = { code: c, x: nx, y: ny };
      setCell(nx, ny, 61);
      if (c === 17) G.pendingScore += RULES.score.flower;
      else if (c === 21) { G.pendingScore += RULES.score.egg; attitudeEgg(); }
      else if (c === 66) G.pendingScore += RULES.score.chest;
      else if (c === 68) { G.hasKey = false; G.pendingScore += RULES.score.gate; }
      else if (c === 67) G.hasKey = true;
      else if (c === 13) G.pillTicks = RULES.pillTicks;
      else if (c === 19) G.winFlag = true;
      else if (c === 18 || c === 20) G.pendingDeath = c === 18 ? '藍花有毒！' : '吃到毒菇了！'; // 460旗標,到達才死(seg2:060e)
      updateIndicators(true);
    } else setCell(nx, ny, 70); // 空格移動目的地碼70,Piclasop等候(seg2:077e)
  }
}
function attitudeEgg() {
  // 決策同一 tick 全圖黃藍花互換（seg2:0998），無 overlay
  for (let i = 0; i < G.grid.length; i++) {
    if (G.grid[i] === 17) G.grid[i] = 18;
    else if (G.grid[i] === 18) G.grid[i] = 17;
  }
}
function arriveCell() {
  const z = G.zeek;
  if (cellAt(z.tx, z.ty) === 70 && !z.push) setCell(z.tx, z.ty, 0);
  G.zeekArrivedTick = G.tick; G.zeekDeparture = { x: z.fx, y: z.fy };
  z.x = z.tx; z.y = z.ty; z.moving = false; z.progress = 0; z.arriveRender = true;
  if (z.consumed) { setCell(z.consumed.x, z.consumed.y, 0); z.consumed = null; }
  if (z.push) {
    const p = z.push; z.push = null;
    setCell(p.tx, p.ty, p.code);
    if (p.code === 80) checkCrystalPairs(p.tx, p.ty, z.dir);
    if (p.code === 14 || (p.code >= 23 && p.code <= 26)) {
      // 蘋果到達後與閒置紫花相鄰：紫花轉開花狀態 100（seg2:16fe）
      for (const d of DIR_ORDER_RLUD) {
        const [dx, dy] = DIRS[d];
        if (cellAt(p.tx + dx, p.ty + dy) === 12)
          setCell(p.tx + dx, p.ty + dy, 100);
      }
    }
    if (p.code === 4000 && G.fuses[key2(p.tx, p.ty)] == null)
      G.fuses[key2(p.tx, p.ty)] = RULES.fuseTicks; // 推後到達起 121 tick（seg2:2f8a）
  }
  hazardCheck(); // 危害僅到達判定（seg3:04dc），含過關/死亡旗標已立時
  if (G.pendingDeath && !G.dead) { const m = G.pendingDeath; G.pendingDeath = null; die(m, 'plant'); }
}
function hazardCheck() {
  updateEyes(false, G.zeekDeparture); // 到達tick掃描序在出發格之後的眼球先更新瞳孔,隱形/死亡亦同(seg2:1c6f/231e)
  if (G.dead || isInvisible()) return;
  const z = G.zeek;
  for (const d of DIR_ORDER_RLUD) {
    const [dx, dy] = DIRS[d];
    const x = z.x + dx, y = z.y + dy, c = cellAt(x, y);
    if (c === 22 && !G.purple[key2(x, y)]) {
      G.purple[key2(x, y)] = { kind: 'opening', ticks: RULES.budOpenTicks };
    } else if (c === 12) {
      setCell(x, y, 100); // 鎖定 Zeek，次 tick 進食掃描
    }
  }
  updateEyes(true, G.zeekDeparture || { x: G.zeek.x, y: G.zeek.y });
}
function die(msg, kind) {
  if (G.dead) return;
  const z = G.zeek;
  // 死亡進度1-9不重繪(seg2:2e64):保留死亡瞬間圖/位置/可見性;
  // 起步當tick被咬保留起步前朝向圖,不是移動幀
  G.deathBmp = z.moving ? { right: 705, left: 709, down: 713, up: 717 }[z.dir] : zeekBmp();
  G.deathVisible = !isInvisible();
  if (z.moving) { // 咬擊寫3200於起點格,移動取消(seg3:0388)
    if (cellAt(z.tx, z.ty) === 70 && !z.push) setCell(z.tx, z.ty, 0);
    if (z.consumed) { setCell(z.consumed.x, z.consumed.y, 0); z.consumed = null; }
    if (z.push) { setCell(z.push.tx, z.push.ty, z.push.code); z.push = null; }
    z.x = z.fx; z.y = z.fy; z.tx = z.x; z.ty = z.y; z.moving = false; z.progress = 0;
  }
  z.arriveRender = false; // 死亡圖固定在格內,不偏1/8格抖動
  G.dead = true; G.deathTicks = 0; G.diedTick = G.tick; G.deathKind = kind || 'generic';
  if (G.deathEntryTicks == null) G.deathEntryTicks = 52;
  G.pendingDir = null; G.mouseTarget = null;
  hideOverlay(); // 原版死亡無overlay/對話框,世界繼續運作(seg2:2e5c)
}
function processWin() {
  const award = Math.floor(Math.max(0, G.bonus) / 10) * 10;
  G.score += award;
  G.bonus = RULES.bonusNext;
  G.levelEarned = 0; G.highWater = 0; G.pendingScore = 0;
  G.winFlag = false;
  if (G.levelIdx + 1 < G.pack.levels.length) {
    const next = G.levelIdx + 1;
    loadLevel(next, true);
    if (G.pack.isMain && next === 15) {
      // 合併銜接過場（使用者指定設計）：Part One 完成 → Part Two
      G.state = 'transition';
      G.transitionTimer = 2.2;
      showOverlay('Part One 完成！時間獎勵 +' + award +
        '\n接下來進入 Part Two\n小心 Piclasop 與 Atomic Eye');
    } else {
      showOverlay('過關！時間獎勵 +' + award + '\n' + levelLabel(next), 900);
    }
  } else {
    finishPack();
  }
}

/* ---------------- 水晶 / 炸藥 ---------------- */
function startDissolve(x, y) {
  setCell(x, y, 4100);
  G.animCells[key2(x, y)] = { kind: 'crystal', ticks: RULES.crystalDissolveTicks, born: G.tick };
}
function checkCrystalPairs(x, y, fromDir) {
  // 被推水晶到達才判定、排除來向（seg2:15cd）
  if (cellAt(x, y) !== 80) return;
  const back = { right: 'left', left: 'right', up: 'down', down: 'up' }[fromDir];
  for (const d of DIR_ORDER_RLUD) {
    if (d === back) continue;
    const [dx, dy] = DIRS[d];
    if (cellAt(x + dx, y + dy) === 80) {
      startDissolve(x, y); startDissolve(x + dx, y + dy);
      return;
    }
  }
}
function explode(cx, cy) {
  if (cellAt(cx, cy) !== 4000) return;
  delete G.fuses[key2(cx, cy)];
  setCell(cx, cy, 230);
  G.animCells[key2(cx, cy)] = { kind: 'explosion', ticks: RULES.explosionAnimTicks, center: true }; // 中心796一tick(seg2:1e80)
  playSfx('explosion'); // 954（seg2:226e）
  for (const d of DIR_ORDER_RLUD) {
    const [dx, dy] = DIRS[d];
    const x = cx + dx, y = cy + dy;
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const c = cellAt(x, y);
    if (c === 4000) { // 連鎖 121 tick（seg2:1ea9）
      if (G.fuses[key2(x, y)] == null) G.fuses[key2(x, y)] = RULES.fuseTicks;
      continue;
    }
    // 可毀範圍（seg2:1ec8）：排除牆/巨石/桶/水晶/82/目的地標記/消散中
    const protectedCodes = WALLS.has(c) || [70, 78, 80, 81, 4100].includes(c);
    if (!protectedCodes && c !== 0) {
      setCell(x, y, 230);
      G.animCells[key2(x, y)] = { kind: 'explosion', ticks: RULES.explosionAnimTicks };
      delete G.purple[key2(x, y)];
    } else if (c === 0) {
      setCell(x, y, 230);
      G.animCells[key2(x, y)] = { kind: 'explosion', ticks: RULES.explosionAnimTicks };
    }
    // Piclasop 靜止才死、移動中存活（seg2:1ec8 碼範圍）
    G.piclasops = G.piclasops.filter(p => !(p.x === x && p.y === y && !p.moving));
    if (!G.dead && G.zeek.x === x && G.zeek.y === y && !G.zeek.moving)
      die('被炸藥炸到了！', 'explosion');
    else if (!G.dead && G.zeek.moving && G.zeek.tx === x && G.zeek.ty === y)
      die('被炸藥炸到了！', 'explosion');
  }
}

/* ---------------- 紫花 ---------------- */
function purpleDigestStart(x, y, rotten) {
  G.purple[key2(x, y)] = {
    kind: 'digest', elapsed: 0,
    total: rotten ? RULES.digestRottenTicks : RULES.digestAppleTicks,
  };
  playSfx('eat'); // 953（seg2:127b）
}
function updatePurple() {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = cellAt(x, y);
    const k = key2(x, y);
    const st = G.purple[k];
    if (c === 22 && st && st.kind === 'opening') {
      if (--st.ticks <= 0) { delete G.purple[k]; setCell(x, y, 100); }
      continue;
    }
    if (c !== 100) continue;
    if (st && st.kind === 'eating') {
      // 吃 Zeek：獵物階段 15 tick（Zeek 格碼 550/525/575/600 遞減至
      // 535/510/560/585，seg2:2b32-2c39），之後花格改 396 咀嚼循環
      // 60 tick（seg2:287e-2921），永遠循環至重開（原版無結束）。
      st.elapsed++;
      if (st.preyTicks > 0) {
        st.preyTicks--;
        if (st.preyTicks === 0) st.elapsed = 0; // 咀嚼進度起算
      }
      continue;
    }
    if (st && st.kind === 'digest') {
      st.elapsed++;
      if (st.preyTicks > 0) st.preyTicks--;
      if (st.elapsed >= st.total) {
        delete G.purple[k];
        const z = G.zeek;
        const adjacent = Math.abs(z.x - x) + Math.abs(z.y - y) === 1;
        if (adjacent && !isInvisible() && !G.dead) {
          // 結束經花苞開花 6 tick 再開（seg2:2cb0），不直接 100
          setCell(x, y, 22);
          G.purple[k] = { kind: 'opening', ticks: RULES.budOpenTicks };
        } else setCell(x, y, 22);
      }
      continue;
    }
    // 活躍紫花：先 Zeek（右左上下）後蘋果（seg2:0aa6）
    let ate = false;
    const z = G.zeek;
    if (!G.dead && !isInvisible() && !z.moving &&
        Math.abs(z.x - x) + Math.abs(z.y - y) === 1) {
      // 吃 Zeek（seg2:0aaa-0e78）：花格改莖碼 397-400（bmp 723/725/727/729
      // 花莖朝 Zeek 彎），Zeek 格改獵物碼右550/左525/上575/下600，
      // 繪花頭 bmp 724/726/728/730（Zeek 紅腳露在花外），15 tick 後
      // Zeek 格消失、花格改 396 咀嚼 bmp 700/701/702 循環。
      // 舊版錯誤：只播通用死亡幀 785-788、花格無莖無頭（第七輪修正）。
      const dir = z.x > x ? 'right' : z.x < x ? 'left' : z.y < y ? 'up' : 'down';
      setCell(z.x, z.y, 63);
      G.animCells[key2(z.x, z.y)] =
        { kind: 'zeekPrey', ticks: RULES.preyTicks, dir, fx: x, fy: y };
      G.purple[k] = { kind: 'eating', elapsed: 0,
                      preyTicks: RULES.preyTicks, preyDir: dir };
      playSfx('eat'); // 953（seg2:127b）
      die('被紫花吃掉了！', 'purple');
      ate = true;
    }
    if (!ate) {
      for (const d of DIR_ORDER_RLUD) {
        const [dx, dy] = DIRS[d];
        const pc = cellAt(x + dx, y + dy);
        if (pc === 14 || (pc >= 23 && pc <= 26)) {
          // 獵物佔格 40 tick（seg2:2934 遞減、2958 門檻清格）。
          // 蘋果瞬間消失、被紫花花頭取代：獵物格原版碼依方向
          // 右450/左425/上475/下500（爛蘋果+200，seg2:0f08/100f/1103/11fb），
          // seg5:1b08 範圍表對應 bmp 775/776/777/778 傾斜花頭；
          // 紫花格改莖碼 397-400（seg2:0ed1/0fc6/10ba/11b1）
          // 對應 bmp 723/725/727/729 花莖朝獵物方向彎。
          setCell(x + dx, y + dy, 62);
          G.animCells[key2(x + dx, y + dy)] =
            { kind: 'prey', ticks: RULES.preyTicks, code: pc, dir: d, fx: x, fy: y };
          purpleDigestStart(x, y, pc !== 14);
          G.purple[k].preyDir = d;
          G.purple[k].preyTicks = RULES.preyTicks;
          ate = true;
          break;
        }
      }
    }
    if (!ate) setCell(x, y, 12); // 無獵物退回閒置（seg2:1254）
  }
}

/* ---------------- Piclasop（左手法則 seg3:0000） ---------------- */
const TURN_LEFT = { up: 'left', left: 'down', down: 'right', right: 'up' };
const TURN_RIGHT = { up: 'right', right: 'down', down: 'left', left: 'up' };
const TURN_BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
function scanIdx(x, y) { return y * W + x; }
function picCellKind(x, y, p) {
  // 前方格分類（seg3:00e6-02dc）：empty/zeek/eat/wait/blocked。
  // wait=原地等候不試左/右/後（70、27-61、96-230、398-700、3001-3200）。
  const z = G.zeek;
  if (x === z.x && y === z.y) {
    if (G.dead) return G.deathTicks >= (G.deathEntryTicks ?? 52) ? 'empty' : 'wait';
    if (G.zeekStartedTick === G.tick && z.moving)
      return (p && scanIdx(p.x, p.y) < scanIdx(z.fx, z.fy)) ? 'zeek' : 'wait'; // 起步碼在被掃到前可咬(seg3:013d)
    if (G.zeekArrivedTick === G.tick && G.zeekDeparture)
      return (p && scanIdx(p.x, p.y) > scanIdx(G.zeekDeparture.x, G.zeekDeparture.y)) ? 'zeek' : 'wait';
    if (G.zeekTurnedTick === G.tick) return 'wait'; // 轉向碼96-99等候(seg3:0274)
    return z.moving ? 'wait' : 'zeek'; // 移動碼遞減後等候,閒置/睡眠4501-6000咬
  }
  const c = cellAt(x, y);
  if (c === 0) return 'empty';
  // 可吃（seg3:0199-021c）：12-26、開花中花苞201-210、咀嚼271-396、消化701-3000。
  // 本引擎紫花狀態對應：opening=201-210（碼22）、eating/digest 且獵物階段結束=咀嚼/消化；
  // 獵物佔格階段（花莖397-400/獵物碼401-700）等候不可吃。雷射260/270不吃。
  if (c >= 12 && c <= 26) return 'eat';
  if (c === 100) {
    const st = G.purple[key2(x, y)];
    if (st && (st.kind === 'digest' || st.kind === 'eating'))
      return st.preyTicks > 0 ? 'wait' : 'eat';
    return 'wait'; // 活躍紫花100在96-230等候區間,不試其他方向
  }
  if (c === 61 || c === 230 || c === 70) return 'wait';
  return 'blocked';
}
function picSideAccept(x, y) {
  // 左/右轉向接受範圍（seg3:02ed/03ad）：0、70、12-26、101-230、271-396、
  // 701-3000、4501-6000。雷射/眼球/鑰匙/寶箱/活躍紫花不接受。
  const z = G.zeek;
  if (x === z.x && y === z.y)
    return !G.dead && G.zeekTurnedTick !== G.tick; // 閒置/睡眠與移動101-200接受,轉向96-99拒絕(seg3:02ed)
  const c = cellAt(x, y);
  if (c === 0 || c === 70 || c === 230) return true; // 消耗格61不在接受區間
  if (c >= 12 && c <= 26) return true;
  if (c === 100) {
    const st = G.purple[key2(x, y)];
    return !!(st && (st.kind === 'digest' || st.kind === 'eating') && !(st.preyTicks > 0));
  }
  return false;
}
function updatePiclasops() {
  for (const p of [...G.piclasops]) {
    if (!p.moving) p.arriveRender = false;
    if (p.moving) {
      p.progress++;
      if (p.progress >= 8) {
        p.x = p.tx; p.y = p.ty; p.moving = false; p.progress = 0; p.arriveRender = true;
      }
      continue;
    }
    if (p.turnTicks > 0) { // 轉向佔 1 tick（seg2:0a1a）
      if (--p.turnTicks <= 0) p.dir = p.turnDir;
      continue;
    }
    if (p.eatWait > 0) { p.eatWait--; continue; } // 吃後等候1決策tick,T+2才移入(seg3:026b)
    const [fdx, fdy] = DIRS[p.dir];
    const fx2 = p.x + fdx, fy2 = p.y + fdy;
    const frontBody = G.piclasops.some(o => o !== p && o.x === fx2 && o.y === fy2);
    const frontDest = G.piclasops.some(o => o !== p && o.moving && o.tx === fx2 && o.ty === fy2);
    // 前方本體=受阻;前方目的地碼70=等候不試其他方向(seg3:023b)
    const front = frontBody ? 'blocked' : frontDest ? 'wait' : picCellKind(fx2, fy2, p);
    if (front === 'wait') continue; // 前方等候:不試左/右/後(seg3:0232-02dc)
    if (front === 'zeek') {
      playSfx('bite'); // 956（seg3:0399），隱形不能防
      // 死亡相位依掃描序:Piclasop在Zeek之前同tick進度1,之後次tick(seg2:2e5c);
      // 入格門檻:西53/北52/東南51(對應B+53/B+52/B+52)
      const z = G.zeek;
      G.deathDelay = scanIdx(p.x, p.y) < scanIdx(z.x, z.y) ? 0 : 1;
      G.deathEntryTicks = p.x < z.x ? 53 : p.y < z.y ? 52 : 51;
      die('被 Piclasop 咬到了！', 'bite'); // 不移動無撲咬幀,原地等死亡動畫結束(seg3:0388)
      continue;
    }
    if (front === 'eat') {
      // 植物改230星芒733一tick、無音效無分數,等候1tick後移入（seg3:021e）
      const c = cellAt(fx2, fy2);
      if (c === 100 || c === 22) delete G.purple[key2(fx2, fy2)];
      setCell(fx2, fy2, 230);
      G.animCells[key2(fx2, fy2)] = { kind: 'explosion', ticks: RULES.explosionAnimTicks };
      p.eatWait = scanIdx(fx2, fy2) > scanIdx(p.x, p.y) ? 1 : 2; // 星芒/清格掃描相位:植物在後T+2移入,在前T+3(seg3:021e/026b)
      continue;
    }
    if (front === 'empty') {
      p.fx = p.x; p.fy = p.y; p.tx = fx2; p.ty = fy2;
      p.moving = true; p.progress = 0;
      continue;
    }
    // 前方受阻才試左、右、後（seg3:02df起）；後方僅空地（seg3:047e）
    for (const d of [TURN_LEFT[p.dir], TURN_RIGHT[p.dir], TURN_BACK[p.dir]]) {
      const [dx, dy] = DIRS[d];
      const nx = p.x + dx, ny = p.y + dy;
      if (G.piclasops.some(o => o !== p && o.x === nx && o.y === ny))
        continue; // 本體拒絕;目的地70側邊接受轉向(seg3:02ed)
      const ok = d === TURN_BACK[p.dir]
        ? picCellKind(nx, ny, p) === 'empty' : picSideAccept(nx, ny);
      if (ok) { p.turnDir = d; p.turnTicks = 1; break; } // 轉向佔tick(seg3:0436)
    }
  }
}
/* ---------------- Atomic Eye ---------------- */
function eyePupilBmp(x, y) {
  // 瞳孔16幀bmp_828-843、每幀22.5度扇區（seg2:231e-27e1）：
  // r=(EyeY-ZeekY)/(ZeekX-EyeX),dx=0時分母換+0.0001,門檻tan(11.25/33.75/56.25/78.75度)
  const z = G.zeek;
  const dx = z.x - x;
  const r = (y - z.y) / (dx === 0 ? 0.0001 : dx);
  const T = [0.199, 0.668, 1.497, 5.027];
  if (dx >= 0) {
    if (r < -T[3]) return 836;
    if (r < -T[2]) return 835;
    if (r < -T[1]) return 834;
    if (r < -T[0]) return 833;
    if (r < T[0]) return 832;
    if (r < T[1]) return 831;
    if (r < T[2]) return 830;
    if (r < T[3]) return 829;
    return 828;
  }
  if (r < -T[3]) return 828;
  if (r < -T[2]) return 843;
  if (r < -T[1]) return 842;
  if (r < -T[0]) return 841;
  if (r < T[0]) return 840;
  if (r < T[1]) return 839;
  if (r < T[2]) return 838;
  if (r < T[3]) return 837;
  return 836;
}
function updateEyes(fire, departure) {
  const z = G.zeek;
  let laserHit = false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (cellAt(x, y) !== 235) continue;
    // 瞳孔朝向Zeek（seg2:231e）：移動中凍結,死亡/隱形仍追蹤
    if (!z.moving && (!departure || G.zeekArrivedTick !== G.tick ||
        scanIdx(x, y) > scanIdx(departure.x, departure.y)))
      G.eyeFrames[key2(x, y)] = eyePupilBmp(x, y); // 到達tick僅出發格之後的眼球先更新(seg2:1c6f)
    if (!fire || G.dead || isInvisible()) continue;
    if (x !== z.x && y !== z.y) continue;
    const dx = Math.sign(z.x - x), dy = Math.sign(z.y - y);
    let cx = x + dx, cy = y + dy, clear = true;
    const path = [];
    while (cx !== z.x || cy !== z.y) {
      if (cellAt(cx, cy) !== 0 ||
          G.piclasops.some(p => p.x === cx && p.y === cy)) { clear = false; break; }
      path.push([cx, cy]);
      cx += dx; cy += dy;
    }
    if (clear) {
      // 四向全查、多眼球同時射、955只播一次（seg3:066e-0971）；
      // 雷射格260/270單幀844/845顯示2tick,眼球在左/上掃描序延後1tick出現
      for (const [lx, ly] of path) {
        // 雷射格在掃描到出發格時寫入:已過掃描位置的格次tick才顯示(seg2:27e4)
        const delay = departure && scanIdx(lx, ly) <= scanIdx(departure.x, departure.y) ? 1 : 0;
        setCell(lx, ly, dx !== 0 ? 260 : 270);
        G.animCells[key2(lx, ly)] = { kind: 'laser', ticks: RULES.laserTicks + delay };
      }
      laserHit = true;
    }
  }
  if (laserHit && !G.dead) {
    playSfx('laser'); // 955
    die('被 Atomic Eye 的雷射射中了！', 'laser');
  }
}
/* ---------------- Tick 主邏輯（100ms，seg2） ---------------- */
function settlePendingScore() {
  if (!G.pendingScore) return;
  G.levelEarned += G.pendingScore;
  G.pendingScore = 0;
  if (G.levelEarned > G.highWater) {
    G.score += G.levelEarned - G.highWater;
    G.highWater = G.levelEarned;
  }
}
function scanTimers() {
  // 水晶 81→80 只查左/上鄰（含消散中，seg2:128c）
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (cellAt(x, y) !== 81) continue;
    setCell(x, y, 80);
    for (const [dx, dy] of [[-1, 0], [0, -1]]) {
      const c = cellAt(x + dx, y + dy);
      if (c === 80 || c === 4100) {
        startDissolve(x, y);
        if (c === 80) startDissolve(x + dx, y + dy);
        break;
      }
    }
  }
  // 爛蘋果靜止循環 23→24→25→26→23（seg2:0806）
  for (let i = 0; i < G.grid.length; i++)
    if (G.grid[i] >= 23 && G.grid[i] <= 26)
      G.grid[i] = G.grid[i] === 26 ? 23 : G.grid[i] + 1;
  // 動畫格計時：消散/爆炸/雷射/獵物
  for (const [k, a] of Object.entries(G.animCells)) {
    if (a.born === G.tick) continue;
    if (--a.ticks > 0) continue;
    delete G.animCells[k];
    const [x, y] = k.split(',').map(Number);
    if (a.kind === 'crystal') {
      setCell(x, y, 230);
      G.animCells[k] = { kind: 'explosion', ticks: RULES.explosionAnimTicks };
      G.pendingScore += RULES.score.crystalEach; // 完成才給分（seg2:32b3）
      playSfx('crystal');
    } else {
      if ([230, 260, 270, 62, 63].includes(cellAt(x, y))) setCell(x, y, 0);
    }
  }
  // 炸藥引信（seg2:2f8a）：Zeek 移動中或鄰近消化紫花時延後
  for (const [k, ticks] of Object.entries(G.fuses)) {
    const [x, y] = k.split(',').map(Number);
    const pushTarget = G.zeek.push && G.zeek.push.tx === x && G.zeek.push.ty === y;
    if (cellAt(x, y) !== 4000 && !pushTarget) { delete G.fuses[k]; continue; }
    const remain = ticks - 1;
    G.fuses[k] = remain;
    if (remain <= 0) {
      const digestAdjacent = DIR_ORDER_RLUD.some(d => {
        const [dx, dy] = DIRS[d];
        const pk = G.purple[key2(x + dx, y + dy)]?.kind;
        return pk === 'digest' || pk === 'eating'; // 原版碼 397-700 皆延後
      });
      if (!G.zeek.moving && !digestAdjacent) explode(x, y);
      else G.fuses[k] = 1; // 條件不符延後爆
    }
  }
  updatePurple();
  updateEyes(false);
}
function tickGame() {
  G.tick++;
  G.bonus = Math.max(0, G.bonus - 1);
  settlePendingScore(); // 分數次 tick 結算水位（seg2:0254）
  if (G.winFlag && !G.zeek.moving) { processWin(); return; }
  if (G.pillTicks > 0) { G.pillTicks--; updateIndicators(); }
  scanTimers();
  const z = G.zeek;
  if (G.dead) {
    updatePiclasops();
    {
      G.deathTicks++;
      // 3200 死亡進度 10 播音效索引 2=952（seg2:2ec9-2ed6）
      if (G.deathTicks === 10 &&
          ['bite', 'laser', 'plant', 'generic'].includes(G.deathKind))
        playSfx('death');
    }
    if (z.moving) advanceZeek();
    return; // 世界繼續運作（Bonus/Piclasop/紫花/引信照走）
  }
  z.arriveRender = false; // 渲染尾段已補完
  // Zeek決策先行(seg2:035f),之後逐格掃描生物:Piclasop相位依掃描序判定
  if (z.moving) advanceZeek();
  else {
    // 決策：滑鼠優先於鍵盤（seg2:035f），平手選垂直（seg2:036d）
    let dir = null;
    if (G.mouseTarget) {
      const dx = G.mouseTarget.x - z.x, dy = G.mouseTarget.y - z.y;
      if (dx === 0 && dy === 0) G.mouseTarget = null;
      else dir = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
    if (dir) { G.pendingDir = null; G.pendingSource = null; } // 滑鼠決策清 pending，防突發
    if (!dir) {
      if (G.pendingDir && performance.now() - G.pendingAt > 1000) {
        G.pendingDir = null; G.pendingSource = null; // 緩衝逾時失效（Web 適配）
      }
      dir = G.pendingDir || heldDir();
      G.pendingDir = null; G.pendingSource = null;
    }
    if (dir && (dir !== z.dir || G.idleTicks >= RULES.sleepTicks)) {
      // 轉向耗1tick（seg2:07c0/08dc）：先改朝向,次tick才移動；睡醒同
      z.dir = dir; G.idleTicks = 0; G.zeekTurnedTick = G.tick;
    } else if (dir) {
      if (tryStep(dir)) advanceZeek();
      // 被擋：滑鼠目標保留反覆嘗試、不換軸不取消（seg2:074d）；鍵盤佇列已消費
    } else {
      G.idleTicks++;
      if (G.idleTicks === RULES.sleepTicks + 2) {
        G.pillTicks = 0; updateIndicators(); // 睡眠進度2清藥丸（seg2:392f）
        G.zeekDeparture = { x: z.x, y: z.y };
        hazardCheck(); // 睡著執行危害判定:花苞/紫花/眼球（seg2:3938）
      }
    }
  }
  updatePiclasops();
  // 咬擊在掃描序之前:死亡進度同tick開始;在之後:次tick開始(seg2:2e5c)
  if (G.dead && G.diedTick === G.tick && !G.deathDelay) G.deathTicks++;
}
function advanceZeek() {
  const z = G.zeek;
  z.progress++;
  if ([1, 3, 5, 7].includes(z.progress)) playSfx('step'); // seg2:13ef
  if (z.progress === 1 && z.consumed) playSfx('consume'); // 951
  if (z.progress >= 8) arriveCell();
}
// 渲染相位（第四輪手感修正）：決策 tick 已 advance 到 progress=1，
// 用 (progress-1+frac)/8 才不會起步瞬跳 1/8 格；到達後一 tick 渲染尾段補完最後 1/8。
function moveRenderT(progress, frac) {
  return Math.max(0, Math.min(1, (progress - 1 + frac) / 8));
}
function zeekRenderPos(frac) {
  const z = G.zeek;
  if (z.moving) {
    const t = moveRenderT(z.progress, frac);
    return [z.fx + (z.tx - z.fx) * t, z.fy + (z.ty - z.fy) * t];
  }
  if (z.arriveRender) {
    const t = Math.min(1, (7 + frac) / 8);
    return [z.fx + (z.tx - z.fx) * t, z.fy + (z.ty - z.fy) * t];
  }
  return [z.x, z.y];
}
function picRenderPos(p, frac) {
  if (p.moving) {
    const t = moveRenderT(p.progress, frac);
    return [p.fx + (p.tx - p.fx) * t, p.fy + (p.ty - p.fy) * t];
  }
  if (p.arriveRender) {
    const t = Math.min(1, (7 + frac) / 8);
    return [p.fx + (p.tx - p.fx) * t, p.fy + (p.ty - p.fy) * t];
  }
  return [p.x, p.y];
}

/* ---------------- 繪圖（backing 2x 超取樣、smoothing 關） ---------------- */
const canvas = $('#stage');
// 第四輪真機修正：backing 由 JS 自己設定，不依賴 index.html 的 width/height 屬性。
// 第三版 index 改 1264x904＋transform 2 倍，但真機空間快取到第二版 game.js（無 transform）
// 時，內容只畫左上四分之一、右下露白底。JS 自設 backing＋檔名 -v15 破快取，版本錯位也不縮小。
canvas.width = 1264;
canvas.height = 904;
const ctx = canvas.getContext('2d');
function zeekBmp() {
  const z = G.zeek;
  if (G.dead) {
    // 3200 死亡動畫（seg2:2e5c）：進度<10 維持原朝向圖，10/21→713，
    // 20/22/26→785、25/27/31→786、30/32/36→787、35/37→788，
    // 進度50 格改 230 爆炸動畫（793-796）後消失。舊版通用循環幀錯誤。
    const p = G.deathTicks;
    if (p < 10) return G.deathBmp || { right: 705, left: 709, down: 713, up: 717 }[z.dir];
    if (p < 20) return 713;
    if (p === 20) return 785;
    if (p === 21) return 713;
    if (p < 25) return 785;
    if (p === 25) return 786;
    if (p === 26) return 785;
    if (p < 30) return 786;
    if (p === 30) return 787;
    if (p === 31) return 786;
    if (p < 35) return 787;
    if (p === 35) return 788;
    if (p === 36) return 787;
    if (p <= 50) return 788;
    return 733; // 進度51星芒一tick,52消失(seg2:22e0)
  }
  if (G.idleTicks >= RULES.sleepTicks) {
    // 睡眠幀表（seg2:38cc）：713為主體、859短暫閃現、860/861後段交替、
    // 340起862最終靜止；進度=idleTicks-60
    const p = G.idleTicks - RULES.sleepTicks;
    const table = [[30,859],[31,713],[50,859],[51,713],[70,859],[71,713],
      [90,859],[91,713],[93,859],[94,713],[110,859],[125,713],[135,859],
      [160,713],[190,860],[210,861],[211,860],[230,861],[231,860],[234,861],
      [235,860],[250,861],[275,860],[278,861],[300,860],[301,861],[340,862]];
    let bmp = 713;
    for (const [t, b] of table) if (p >= t) bmp = b;
    return bmp;
  }
  const base = { right: 705, left: 709, down: 713, up: 717 }[z.dir];
  if (!z.moving) return base;
  // 幀序每 tick 1,2,3,0（seg2:1d3e）
  return base + [1, 2, 3, 0][Math.max(0, z.progress - 1) % 4];
}
function draw(frac) {
  const ss = canvas.width / 632; // 依實際 backing 推導，不寫死 2
  ctx.setTransform(ss, 0, 0, ss, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#c0c0c0';
  ctx.fillRect(0, 0, 632, 452);
  drawBmp(ctx, 745, 0, 0);
  drawBmp(ctx, 744, 0, 442);
  ctx.fillRect(514, 442, 118, 10);
  drawBmp(ctx, 746, 0, 10);
  drawBmp(ctx, 747, 622, 118);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(OX, OY, W * TILE, H * TILE);
  const z = G.zeek;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = cellAt(x, y);
    if (!c || (x >= 14 && y < 3) || c === 82 || c === 70) continue;
    const px = OX + x * TILE, py = OY + y * TILE;
    const a = G.animCells[key2(x, y)];
    if (c === 4100) { // 水晶消散38tick幀序(seg2:31dc):進度1-3原圖,4/22/32/35/37=802,14/28/34/36/38=803
      const el = RULES.crystalDissolveTicks - (a ? a.ticks : 0) + 1;
      const bmp = el < 4 ? 761 : el < 14 ? 802 : el < 22 ? 803 : el < 28 ? 802 : el < 32 ? 803 : el < 34 ? 802 : el < 35 ? 803 : el < 36 ? 802 : el < 37 ? 803 : el < 38 ? 802 : 803;
      drawBmp(ctx, bmp, px, py, TILE, TILE);
      continue;
    }
    if (c === 230) { // 爆炸僅1tick:中心796/鄰格星芒733(seg2:1e80/22e0)
      drawBmp(ctx, a?.center ? 796 : 733, px, py, TILE, TILE);
      continue;
    }
    if (c === 260 || c === 270) { // 雷射單幀:水平844/垂直845顯示2tick(seg2:2807/2871)
      if (!a || a.ticks <= RULES.laserTicks)
        drawBmp(ctx, c === 260 ? 844 : 845, px, py, TILE, TILE);
      continue;
    }
    if (c === 62) { // 獵物格：蘋果瞬間被紫花花頭取代（非縮小，證據見 updatePurple）
      const bmp = { right: 775, left: 776, up: 777, down: 778 }[a?.dir] || 775;
      drawBmp(ctx, bmp, px, py, TILE, TILE);
      continue;
    }
    if (c === 63) { // Zeek 獵物格：花頭 bmp 724/726/728/730，紅腳露在花外
      const bmp = { right: 724, left: 726, up: 728, down: 730 }[a?.dir] || 724;
      drawBmp(ctx, bmp, px, py, TILE, TILE);
      continue;
    }
    if (c === 61) continue; // 消耗中：星芒由 Zeek 移動繪製（progress=1）
    let bmp = TILE_BMP[c];
    const st = G.purple[key2(x, y)];
    if (c === 22 && st?.kind === 'opening')
      bmp = [736,737,737,738,738,722][Math.min(5, RULES.budOpenTicks - st.ticks)] || 736; // seg2:1dd4
    else if (c === 100 && st?.kind === 'eating' && st.preyTicks > 0)
      bmp = { right: 723, left: 725, up: 727, down: 729 }[st.preyDir] || 723; // 花莖朝 Zeek 彎
    else if (c === 100 && st?.kind === 'eating')
      // 咀嚼循環 60 tick（seg2:287e）：進度20/24/28→701、22/26→702、
      // 30→700，其餘維持前幀；起始幀 700（seg2:2b65 載入欄位 0x226）
      bmp = (() => { const p = (st.elapsed % 60) + 1;
        return p < 20 ? 700 : p < 22 ? 701 : p < 24 ? 702 : p < 26 ? 701
             : p < 28 ? 702 : p < 30 ? 701 : 700; })();
    else if (c === 100 && st?.kind === 'digest' && st.preyTicks > 0)
      bmp = { right: 723, left: 725, up: 727, down: 729 }[st.preyDir] || 723; // 花莖
    else if (c === 100 && st?.kind === 'digest')
      bmp = (() => { const e = Math.max(0, st.elapsed - RULES.preyTicks);
        const seg = st.total > 200 ? 200 : 30; // 蘋果每段30/爛蘋果每段200(seg2:2c3c)
        return 779 + Math.min(3, Math.floor(e / seg)); })();
    else if (c === 235)
      bmp = G.eyeFrames[key2(x, y)] || 832;
    else if (c >= 23 && c <= 26)
      bmp = c <= 24 ? 848 : 849; // 23/24=848、25/26=849,各顯示2tick(seg2:0806)
    if (bmp) drawBmp(ctx, bmp, px, py, TILE, TILE);
    if (c === 4000 && G.fuses[key2(x, y)] != null)
      drawBmp(ctx, (G.tick >> 1) % 2 ? 794 : 795, px, py, TILE, TILE); // 引信閃爍(seg2:2fc7)
  }
  // 被推物體跟隨移動（seg2:14eb）
  if (z.moving && z.push) {
    const p = z.push;
    const t = moveRenderT(z.progress, frac);
    const pbmp = p.code === 4000 ? ((z.progress >> 1) % 2 ? 794 : 795)
      : (p.code >= 23 && p.code <= 26)
        ? (((p.code + z.progress) % 4) < 2 ? 848 : 849) : TILE_BMP[p.code];
    drawBmp(ctx, pbmp,
            OX + (p.fx + (p.tx - p.fx) * t) * TILE,
            OY + (p.fy + (p.ty - p.fy) * t) * TILE, TILE, TILE);
  }
  // 消耗物品消失（seg2:19de）：物品本身立刻不見，移動進度第 1 tick
  // 只在該格閃紅色星芒 bmp_733（es:0x25a 載入 0x2dd=733，seg4:1324），
  // 第 2 tick 起畫空白 bmp_704（es:0x1c6 載入 0x2c0=704）即完全消失。
  // 原版影片逐幀亦同：花完整顯示到 Zeek 踏入、星芒一閃、消失，無縮小。
  if (z.moving && z.consumed && z.progress === 1) {
    // 依方向裁切靠近 Zeek 一側 4px（seg2:19fd）：裁切非縮放
    const img = images[733], px = OX + z.consumed.x * TILE, py = OY + z.consumed.y * TILE;
    if (img) {
      const c = { right: [4,0,32,36,4,0], left: [0,0,32,36,0,0],
                  up: [0,0,36,32,0,0], down: [0,4,36,32,0,4] }[z.dir] || [0,0,36,36,0,0];
      ctx.drawImage(img, c[0], c[1], c[2], c[3], px + c[4], py + c[5], c[2], c[3]);
    }
  }
  for (const p of G.piclasops) {
    const [rx, ry] = picRenderPos(p, frac);
    const base = { right: 816, left: 819, up: 822, down: 825 }[p.dir] || 816;
    const frame = p.moving ? [0,2,0,1,0,2,0,0][Math.min(7, Math.max(0, p.progress - 1))] : 0; // 移動幀序base/base+2/base/base+1(seg2:33b4)
    drawBmp(ctx, base + frame, OX + rx * TILE, OY + ry * TILE, TILE, TILE);
  }
  // 被紫花吃：Zeek 本體已被花頭/咀嚼幀取代；爆炸死：Zeek 格已改 230
  // 爆炸動畫格（seg2:1f61），兩者都不再繪製 Zeek 圖
  if (((G.dead ? (G.deathTicks >= 10 || G.deathVisible) : !isInvisible())) &&
      !(G.dead && G.deathTicks >= 52) &&
      !(G.dead && (G.deathKind === 'purple' || G.deathKind === 'explosion'))) {
    const [rx, ry] = zeekRenderPos(frac);
    drawBmp(ctx, zeekBmp(), OX + rx * TILE, OY + ry * TILE, TILE, TILE);
  }
  if (G.mouseTarget) { // 點格目標標記（Web 適配）
    ctx.strokeStyle = '#000080'; ctx.lineWidth = 2;
    ctx.strokeRect(OX + G.mouseTarget.x * TILE + 2, OY + G.mouseTarget.y * TILE + 2,
                   TILE - 4, TILE - 4);
  }
  drawScorepad();
}
function drawScorepad() {
  drawBmp(ctx, 752, 514, 0, 118, 118);
  if (!G.disp || G.bonus % 10 === 0) G.disp = { score: G.score, bonus: G.bonus, level: G.levelIdx }; // Bonus%10才重繪(seg2:019b)
  const li = levelInfo(G.levelIdx);
  // 原版計分板白框（bmp_752 實測）：Score x564-621、Level x602-621（僅20px，
  // 原版只顯示 1-2 位關號）、Bonus x586-621。合併版 Level 顯示「16/45」「1/60」
  // 放不進原框（真機回報文字超框），故 Level/Bonus 框向左微寬（同原版白底黑框
  // 樣式，合併設計適配揭露），三框再以量測寬度自動縮字，任何位數都不超框。
  const boxes = [
    { text: String(G.disp.score), x: 564, y: 12, w: 58, h: 16 },
    { text: li.global + '/' + li.total, x: 570, y: 38, w: 52, h: 16 },
    { text: String(Math.min(8000, Math.max(0, G.disp.bonus))), x: 578, y: 64, w: 44, h: 16 },
  ];
  for (const b of boxes) {
    // 框：灰影（左上）＋白底＋黑框，仿原版 bmp_752 樣式
    ctx.fillStyle = '#808080';
    ctx.fillRect(b.x - 3, b.y - 3, b.w + 4, 3);
    ctx.fillRect(b.x - 3, b.y - 3, 3, b.h + 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillRect(b.x + b.w, b.y - 2, 2, b.h + 4);
    ctx.fillRect(b.x - 2, b.y + b.h, b.w + 4, 2);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x + 0.75, b.y + 0.75, b.w - 1.5, b.h - 1.5);
    // 文字：15px 起量測，超過框內寬就縮小，右對齊留 3px 邊距
    let size = 15;
    ctx.font = 'bold ' + size + 'px "Microsoft JhengHei", sans-serif';
    const tw = ctx.measureText(b.text).width;
    if (tw > b.w - 6) {
      size = Math.max(8, Math.floor(size * (b.w - 6) / tw));
      ctx.font = 'bold ' + size + 'px "Microsoft JhengHei", sans-serif';
    }
    ctx.fillStyle = '#000';
    ctx.textAlign = 'right';
    ctx.fillText(b.text, b.x + b.w - 3, b.y + b.h / 2 + size * 0.36);
  }
  ctx.textAlign = 'left';
  // 四顆按鈕 x=523 起間距 25、y=88（seg4:00b6），條圖含按下幀
  const strips = [741, 742, 740, 743];
  strips.forEach((id, i) => {
    const bx = 523 + i * 25;
    if (i === 1) {
      // 原磁碟圖示已移除（存檔功能取消）：改畫選關格圖示，點擊開自由選關
      ctx.fillStyle = G.pressedBtn === i ? '#a8a8a8' : '#c0c0c0';
      ctx.fillRect(bx, 88, 25, 23);
      ctx.strokeStyle = G.pressedBtn === i ? '#404040' : '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.75, 88.75, 23.5, 21.5);
      ctx.strokeStyle = '#404040';
      ctx.strokeRect(bx + 1.75, 89.75, 21.5, 19.5);
      ctx.fillStyle = '#000080';
      for (let gy = 0; gy < 3; gy++) for (let gx = 0; gx < 3; gx++)
        ctx.fillRect(bx + 5 + gx * 6, 93 + gy * 5, 4, 3);
      return;
    }
    const img = images[id];
    if (img) ctx.drawImage(img, (G.pressedBtn === i ? 25 : 0), 0, 25, 23,
                           bx, 88, 25, 23);
  });
}

/* ---------------- 加速減速（使用者指定追加） ---------------- */
function gameSpeed() { return SPEED_LEVELS[G.speedIdx]; }
function speedLabel() { return '速度 ' + gameSpeed() + 'x'; }
function updateSpeedButtons() {
  document.querySelectorAll('.speed-btn').forEach(b => {
    b.textContent = speedLabel();
    b.setAttribute('aria-label', '遊戲速度 ' + gameSpeed() + ' 倍：點按切換倍率');
  });
}
function cycleSpeed() {
  G.speedIdx = (G.speedIdx + 1) % SPEED_LEVELS.length;
  updateSpeedButtons();
  return gameSpeed();
}

/* ---------------- 主迴圈（固定步長 accumulator） ---------------- */
function loop(ts) {
  requestAnimationFrame(loop);
  if (!G.lastTs) G.lastTs = ts;
  let elapsed = ts - G.lastTs;
  G.lastTs = ts;
  if ($('#game').hidden || G.dialogOpen || G.blurPaused) { G.tickAcc = 0; return; }
  if (G.state === 'transition') {
    G.transitionTimer -= Math.min(elapsed, 250) * gameSpeed() / 1000;
    if (G.transitionTimer <= 0) { G.state = 'playing'; hideOverlay(); }
    draw(0);
    return;
  }
  if (G.state !== 'playing') { draw(0); return; }
  elapsed = Math.min(elapsed, 250); // 掉幀補跑上限，超過視為暫停不跳格
  const scaled = elapsed * gameSpeed(); // 加速減速：等比縮放 tick 間隔，規則不變
  G.tickAcc += scaled;
  G.gameTime += scaled / 1000;
  const maxSteps = Math.ceil(3 * gameSpeed());
  let steps = 0;
  while (G.tickAcc >= TICK_MS && steps < maxSteps) {
    G.tickAcc -= TICK_MS;
    tickGame();
    steps++;
    if (G.state !== 'playing') { G.tickAcc = 0; break; }
  }
  if (steps === maxSteps) G.tickAcc = Math.min(G.tickAcc, TICK_MS - 1);
  draw(Math.min(1, G.tickAcc / TICK_MS));
}

/* ---------------- 完成 / 名人堂 ---------------- */
function finishPack() {
  G.state = 'menu';
  Music.stop();
  const hof = loadHof(G.pack.id);
  const qualifies = G.score > 0 && (hof.length < 10 || G.score > hof[hof.length - 1].score);
  const title = G.pack.isMain
    ? '恭喜完成主線全部 45 關（Part One 15 關＋Part Two 30 關）！'
    : '恭喜完成「' + G.pack.title + '」全部 ' + G.pack.levels.length + ' 關！';
  if (qualifies) {
    showDialog('恭喜！', title + '\n你的分數 ' + G.score +
      ' 分，有資格進入 Star Performers 名人堂！\n請輸入你的名字。',
      [{ label: '確定', action: (body) => {
          const name = (body.querySelector('input').value || 'Zeek').slice(0, 15);
          hof.push({ name, score: G.score });
          hof.sort((a, b) => b.score - a.score);
          if (!saveHof(G.pack.id, hof.slice(0, 10)))
            showDialog('檔案錯誤', '名人堂無法儲存（瀏覽器儲存空間不可用）。',
              [{ label: '確定', action: backToMenu }]);
          else showHof(true);
        } }], true);
  } else {
    showDialog('全部過關！', title + '\n總分：' + G.score,
      [{ label: '回第一關', action: backToMenu }]);
  }
}
function loadHof(packId) {
  try {
    const raw = JSON.parse(localStorage.getItem('zeek_hof_' + packId) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(e => e && typeof e.name === 'string' && Number.isFinite(Number(e.score)))
      .map(e => ({ name: e.name.slice(0, 15), score: Number(e.score) }))
      .sort((a, b) => b.score - a.score).slice(0, 10);
  } catch (e) { return []; }
}
function saveHof(packId, hof) {
  try {
    localStorage.setItem('zeek_hof_' + packId, JSON.stringify(hof));
    return localStorage.getItem('zeek_hof_' + packId) != null;
  } catch (e) { return false; }
}
function showHof(afterFinish) {
  const hof = loadHof(G.pack.id);
  let html = '<table class="hof-table"><tr><th>名字</th><th>分數</th></tr>';
  for (let i = 0; i < 10; i++) {
    const e = hof[i];
    html += '<tr><td>' + (e ? escapeHtml(e.name) : '---') + '</td><td>' +
            (e ? escapeHtml(String(e.score)) : '---') + '</td></tr>';
  }
  html += '</table>';
  openDialogRaw('Star Performers 名人堂', html,
    [{ label: '確定', action: () => { if (afterFinish || G.state === 'menu') backToMenu(); } }]);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* ---------------- 對話框（開啟全凍結 tick/動畫，seg2:0046） ---------------- */
let lastFocus = null;
function openDialogRaw(title, bodyHtml, buttons, withInput) {
  lastFocus = document.activeElement;
  $('#dialog-title').textContent = title;
  const body = $('#dialog-body');
  body.innerHTML = bodyHtml;
  if (withInput) {
    const input = document.createElement('input');
    input.type = 'text'; input.maxLength = 15; input.placeholder = '你的名字';
    input.setAttribute('aria-label', '名人堂名字');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = $('#dialog-buttons button');
        if (first) first.click();
      }
      e.stopPropagation();
    });
    body.appendChild(input);
  }
  const btns = $('#dialog-buttons');
  btns.innerHTML = '';
  (buttons || [{ label: '確定' }]).forEach(b => {
    const btn = document.createElement('button');
    btn.textContent = b.label;
    btn.onclick = () => { hideDialog(); if (b.action) b.action(body); };
    btns.appendChild(btn);
  });
  $('#dialog-backdrop').hidden = false;
  G.dialogOpen = true;
  clearInputs();
  const focusTarget = withInput ? body.querySelector('input')
                                : btns.querySelector('button');
  if (focusTarget) setTimeout(() => focusTarget.focus({ preventScroll: true }), 30);
}
function showDialog(title, bodyText, buttons, withInput) {
  openDialogRaw(title, escapeHtml(bodyText).replace(/\n/g, '<br>'), buttons, withInput);
}
function hideDialog(force) {
  if ($('#dialog-backdrop').hidden && !force) return;
  $('#dialog-backdrop').hidden = true;
  G.dialogOpen = false;
  if (lastFocus && lastFocus.blur) lastFocus.blur();
  lastFocus = null;
}
function showHelp() {
  showDialog('關於 Zeek（All About Zeek）',
    '在銀河另一端的小行星上住著 Geek 族：智商極高，卻缺乏常識。Zeek 是典型的 Geek，' +
    '他要為家人收集最愛的蘑菇，日常挑戰對他卻可能致命——這就是你出場的時候。\n\n' +
    '主線共 45 關：先 Part One 15 關，接著 Part Two 30 關連續挑戰，分數延續。' +
    '每關目標：引導 Zeek 到蘑菇。摘黃花、開鎖門、找寶箱、讓魔法水晶相碰都可得分，' +
    '越快過關 Bonus 越多；重開本關 Bonus 不會回補。\n\n' +
    '操作：方向鍵移動（輕點走一格、按住持續移動），或點目標格移動。Esc 或 Zeek 按鈕重開本關；' +
    '重開後須重新收集先前寶物，分數才再累積。\n\n' +
    'Part One 會遇到的東西：黃桶（推不動）、蘑菇、毒菇（致命）、巨石（可推）、' +
    '蘋果（可推）、黃花、鑰匙（只能帶一把）、紫花苞（靠近開花）、紫花（吃蘋果與附近 Zeek）、' +
    '魔法水晶（相碰消失）、炸藥（推了之後約 12 秒爆炸，炸毀多數障礙）。\n\n' +
    'Part Two 新增：Piclasop（草食恐龍，擋路致命）、Atomic Eye（直線雷射）、' +
    '藍花（摘了致命）、Attitude Egg（改變花顏色）、爛蘋果（紫花慢慢消化）、' +
    '隱形藥丸（短時間隱形）。\n\n' +
    '本版不需要存檔：主線 45 關與 6 個謎題包全部關卡都可自由選關、自由跳關，' +
    '跳關不扣分（原版跳關扣分且含存檔功能，此為本版設計）。計分板第二顆按鈕' +
    '（原磁碟圖示）改為選關入口。「速度」按鈕可切換遊戲速度' +
    '（1x／1.5x／2x／0.5x，預設 1x 原版速度，此為本版追加）。\n\n' +
    '（譯自原版 exe 內「ALL ABOUT ZEEK」說明；概念與設計 Paul H. Smith，' +
    '音樂 John B. Rodwig，© 2000 Sidewalk Software。主線合併、自由選關與繁中介面為本版設計。）',
    [{ label: '確定' }]);
}
/* ---------------- 自由選關 / 自由跳關（使用者指定設計，非原版） ----------------
   原版含存檔功能、跳關扣分；本版依使用者指示移除存檔，主線 45 關與
   6 個謎題包全部關卡可自由選關，跳關不扣分。名人堂保留（localStorage）。 */
function allPacksForSelect() {
  return [MAIN_PACK, ...window.ZEEK_PACKS.filter(p => p.id !== 'part1' && p.id !== 'part2')];
}
function packSelectLabel(pack) {
  return pack.isMain ? '主線（Part One＋Part Two）45 關' : pack.title;
}
function jumpToLevel(packId, idx) {
  const pack = findPack(packId);
  if (!pack || idx < 0 || idx >= pack.levels.length) return;
  const samePackInGame = G.pack && G.pack.id === packId && !$('#game').hidden;
  const keepScore = samePackInGame ? G.score : 0;
  G.levelEarned = 0; G.highWater = 0; G.pendingScore = 0;
  G.bonus = RULES.bonusNext; // 選關/跳關 Bonus 回到 8001 起算，不扣分
  if (samePackInGame) {
    G.score = keepScore;
    loadLevel(idx, true);
    showOverlay(levelLabel(idx), 900);
  } else {
    startPack(packId, idx, 0, { keepBonus: true });
  }
}
function nextLevelFree() {
  if (!G.pack || $('#game').hidden) return;
  if (G.levelIdx + 1 < G.pack.levels.length) jumpToLevel(G.pack.id, G.levelIdx + 1);
  else showLevelSelect(G.pack.id);
}
function showLevelSelect(packId) {
  const packs = allPacksForSelect();
  const currentId = packId || (G.pack ? G.pack.id : 'main');
  const wrap = document.createElement('div');
  wrap.className = 'level-select';
  const note = document.createElement('p');
  note.className = 'level-note';
  note.textContent = '主線 45 關與 6 個謎題包全部關卡自由選，跳關不扣分（合計 230 關）。';
  const label = document.createElement('label');
  label.textContent = '選擇關卡包';
  label.htmlFor = 'level-pack-select';
  const sel = document.createElement('select');
  sel.id = 'level-pack-select';
  packs.forEach(pack => {
    const opt = document.createElement('option');
    opt.value = pack.id;
    opt.textContent = packSelectLabel(pack);
    sel.appendChild(opt);
  });
  sel.value = packs.some(p => p.id === currentId) ? currentId : 'main';
  const grid = document.createElement('div');
  grid.className = 'level-grid';
  const renderGrid = () => {
    const pack = findPack(sel.value);
    grid.innerHTML = '';
    pack.levels.forEach((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = String(i + 1);
      b.setAttribute('aria-label', packSelectLabel(pack) + ' 第 ' + (i + 1) + ' 關');
      if (G.pack && G.pack.id === pack.id && G.levelIdx === i && !$('#game').hidden)
        b.classList.add('current');
      b.onclick = () => { hideDialog(); jumpToLevel(pack.id, i); };
      grid.appendChild(b);
    });
  };
  sel.onchange = renderGrid;
  renderGrid();
  wrap.append(note, label, sel, grid);
  openDialogRaw('自由選關', '', [
    { label: '返回系列', action: showHamburgerMenu },
    { label: '取消' }]);
  $('#dialog-body').appendChild(wrap);
}
// 首頁＝第一版第一關（主線第 1/45 關）；完成全部關卡後回首頁
function backToMenu() {
  clearInputs();
  startPack('main', 0, 0);
}
/* 漢堡選單（使用者指定入口）：選系列→自由選關；音樂/音效/說明/名人堂收進來 */
function showHamburgerMenu() {
  const wrap = document.createElement('div');
  wrap.className = 'hamburger-menu';
  const note = document.createElement('p');
  note.className = 'menu-note';
  note.textContent = '選擇系列，進入後可自由選關（跳關不扣分，不需要存檔）。';
  const list = document.createElement('div');
  list.className = 'series-list';
  allPacksForSelect().forEach(pack => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = packSelectLabel(pack);
    if (G.pack && G.pack.id === pack.id) b.classList.add('current');
    b.onclick = () => showLevelSelect(pack.id);
    list.appendChild(b);
  });
  const actions = document.createElement('div');
  actions.className = 'menu-actions';
  const mk = (label, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = fn;
    actions.appendChild(b);
    return b;
  };
  const musicBtn = mk('音樂：' + (musicOn ? '開' : '關'), () => {
    toggleMusic();
    musicBtn.textContent = '音樂：' + (musicOn ? '開' : '關');
  });
  const soundBtn = mk('音效：' + (soundOn ? '開' : '關'), () => {
    toggleSound();
    soundBtn.textContent = '音效：' + (soundOn ? '開' : '關');
  });
  mk('說明', () => showHelp());
  mk('名人堂', () => showHof(false));
  mk('效果測試', () => { location.href = 'effects.html'; });
  mk('重開本關', () => { hideDialog(); if (G.state === 'playing') restartLevel(); });
  mk('下一關', () => { hideDialog(); nextLevelFree(); });
  wrap.append(note, list, actions);
  openDialogRaw('☰ 選擇系列', '', [{ label: '關閉' }]);
  $('#dialog-body').appendChild(wrap);
}
function fitStage() {
  const wrap = $('#stage-wrap');
  if (!wrap || $('#game').hidden) return;
  if (canvas.width !== 1264 || canvas.height !== 904) {
    canvas.width = 1264; canvas.height = 904; // 自我修復 backing（防版本錯位）
  }
  const aw = wrap.clientWidth, ah = wrap.clientHeight;
  if (!aw || !ah) return;
  const s = Math.min(aw / 632, ah / 452);
  canvas.style.width = Math.floor(632 * s) + 'px';
  canvas.style.height = Math.floor(452 * s) + 'px';
  // overlay 中心跟著 canvas（豎版貼頂後不能再以 wrap 中央為準）
  const ov = $('#overlay');
  if (ov) ov.style.top = (canvas.offsetTop + canvas.offsetHeight / 2) + 'px';
}
function toggleMusic() {
  musicOn = !musicOn;
  if (!musicOn) Music.stop();
  else if (G.pack) {
    const li = levelInfo(G.levelIdx);
    Music.start(trackFor(li.originPackId, li.originLocal));
  }
}
function toggleSound() {
  soundOn = !soundOn;
}
let overlayTimer = null;
function showOverlay(text, ms) {
  const ov = $('#overlay');
  ov.textContent = text;
  ov.hidden = false;
  if (overlayTimer) clearTimeout(overlayTimer);
  overlayTimer = ms ? setTimeout(hideOverlay, ms) : null;
}
function hideOverlay() {
  $('#overlay').hidden = true;
  if (overlayTimer) { clearTimeout(overlayTimer); overlayTimer = null; }
}

/* ---------------- 輸入 ----------------
   原版鍵盤：WM_KEYDOWN 掃描碼排隊、無 keyup、最後一鍵勝（seg3:097f）。
   Web 手感適配：輕點排隊走一步（不被吃掉）、按住以輸入堆疊持續移動、
   多鍵放開一鍵不中斷、圓形虛擬搖桿推方向移動。 */
const CODE_DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
                    KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
document.addEventListener('keydown', (e) => {
  if (!$('#dialog-backdrop').hidden) {
    if (e.key === 'Escape') { hideDialog(); e.preventDefault(); }
    if (e.key === 'Tab') { // 焦點圈在對話框內
      const btns = [...document.querySelectorAll('#dialog button, #dialog input, #dialog select')];
      if (btns.length) {
        const i = btns.indexOf(document.activeElement);
        const next = btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length];
        next.focus(); e.preventDefault();
      }
    }
    return;
  }
  if ($('#game').hidden) return;
  if (e.key === ' ' || e.key === 'Enter') {
    if (document.activeElement?.tagName === 'BUTTON') e.preventDefault();
    return;
  }
  if (CODE_DIRS[e.code]) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (G.state === 'transition') { G.state = 'playing'; hideOverlay(); }
    if (!e.repeat) inputDown('key:' + e.code, CODE_DIRS[e.code]);
    else if (heldDir() === CODE_DIRS[e.code]) setPending('key:' + e.code, CODE_DIRS[e.code]);
    // autorepeat 只補排隊自己仍是堆疊頂時，不覆寫較新的另一鍵
  } else if (e.key === 'Escape') {
    if (!e.repeat && G.state === 'playing') restartLevel();
  }
});
document.addEventListener('keyup', (e) => {
  if (CODE_DIRS[e.code]) inputUp('key:' + e.code);
});
window.addEventListener('blur', () => {
  clearInputs();
  if (!$('#game').hidden && G.state === 'playing') { G.blurPaused = true; Music.pause(); }
});
window.addEventListener('focus', () => {
  if (G.blurPaused) { G.blurPaused = false; Music.resume(); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    Music.pause();
  } else if (musicOn && (G.state === 'playing' || G.state === 'transition') && G.pack) {
    Music.resume();
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let canvasPointerId = null;
function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return [(e.clientX - rect.left) * 632 / rect.width,
          (e.clientY - rect.top) * 452 / rect.height];
}
function setMouseTargetAt(cx, cy) {
  // 目標 clamp 到盤面內；計分板右側條不設目標（第四輪手感修正）
  if (cx >= 514) return false;
  const gx = Math.max(0, Math.min(16, Math.floor((cx - OX) / TILE)));
  const gy = Math.max(0, Math.min(11, Math.floor((cy - OY) / TILE)));
  if (gx > 13 && gy < 3) return false;
  G.mouseTarget = { x: gx, y: gy };
  G.pendingDir = null; G.pendingSource = null;
  return true;
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return; // 原版僅左鍵
  if (G.state === 'transition') { G.state = 'playing'; hideOverlay(); }
  const [cx, cy] = canvasPos(e);
  if (cx >= 514 && cy < 118) {
    // 計分板按鈕：圖形 x=523 起每 25px 一顆，命中對齊圖形再對稱放大（Web 適配）
    const i = Math.floor((cx - 523 + 6) / 25);
    if (cy >= 78 && i >= 0 && i < 4 && cx >= 517 && cx < 523 + 4 * 25 + 6) {
      G.pressedBtn = i;
      setTimeout(() => { G.pressedBtn = -1; }, 150);
      [() => { if (G.state === 'playing') restartLevel(); },
       () => showLevelSelect(), showHelp, () => showHof(false)][i]();
    } else {
      G.mouseTarget = null; // 點計分板死區取消點格目標
    }
    return;
  }
  if (G.state !== 'playing' || G.dead) return;
  if (setMouseTargetAt(cx, cy)) {
    canvasPointerId = e.pointerId;
    try { canvas.setPointerCapture?.(e.pointerId); } catch (err) {}
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== canvasPointerId) return;
  if (G.state !== 'playing' || G.dead) return;
  const [cx, cy] = canvasPos(e);
  setMouseTargetAt(cx, cy); // 按住拖曳更新目標（Web 適配）
});
const canvasOff = (e) => { if (e.pointerId === canvasPointerId) canvasPointerId = null; };
canvas.addEventListener('pointerup', canvasOff);
canvas.addEventListener('pointercancel', canvasOff);
/* 圓形虛擬搖桿（使用者指定）：推方向移動，四方向以主軸判定，
   死區為半徑 18%，推住連續移動（節奏照原版 8 tick/格），
   滑動換向即時更新，放開搖桿頭回中停止。 */
const joyEl = document.querySelector('#joystick');
const joyKnob = document.querySelector('#joy-knob');
let joyPointerId = null, joyDir = null;
function joySetKnob(dx, dy) {
  joyKnob.style.transform =
    'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
}
function resetJoystick() {
  if (joyPointerId != null) inputUp('joy:' + joyPointerId);
  joyPointerId = null; joyDir = null;
  joyEl.classList.remove('active');
  joySetKnob(0, 0);
}
function joyUpdate(e) {
  const r = joyEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const radius = r.width / 2;
  const maxTravel = radius * 0.52;
  const dist = Math.hypot(dx, dy);
  if (dist > maxTravel) { dx *= maxTravel / dist; dy *= maxTravel / dist; }
  joySetKnob(dx, dy);
  const dead = radius * 0.18;
  let dir = null;
  if (dist > dead) {
    dir = Math.abs(e.clientX - cx) >= Math.abs(e.clientY - cy)
      ? (e.clientX > cx ? 'right' : 'left')
      : (e.clientY > cy ? 'down' : 'up');
  }
  if (dir !== joyDir) {
    joyDir = dir;
    if (dir) inputDown('joy:' + joyPointerId, dir);
    else inputUp('joy:' + joyPointerId);
  }
}
joyEl.addEventListener('contextmenu', (e) => e.preventDefault());
joyEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (joyPointerId != null) return;
  joyPointerId = e.pointerId;
  try { joyEl.setPointerCapture?.(e.pointerId); } catch (err) {}
  joyEl.classList.add('active');
  if (G.state === 'transition') { G.state = 'playing'; hideOverlay(); }
  joyUpdate(e);
});
joyEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  e.preventDefault();
  joyUpdate(e);
});
const joyOff = (e) => {
  if (e.pointerId !== joyPointerId) return;
  e.preventDefault();
  resetJoystick();
};
joyEl.addEventListener('pointerup', joyOff);
joyEl.addEventListener('pointercancel', joyOff);

/* ---------------- 初始化 ---------------- */
function init() {
  MAIN_PACK = buildMainPack();
  initSfxPool();
  $('#btn-menu').onclick = () => showHamburgerMenu();
  $('#btn-restart').onclick = () => { if (G.state === 'playing') restartLevel(); };
  $('#btn-skip').onclick = nextLevelFree;
  // GBA 排列下方中央小按鈕：Select 位選關、Start 位選單（既有功能，非新增）
  const btnSelect = $('#btn-select'), btnStart = $('#btn-start');
  if (btnSelect) btnSelect.onclick = () => showLevelSelect();
  if (btnStart) btnStart.onclick = () => showHamburgerMenu();
  // 加速減速按鈕（工具列＋手機中央列，標籤同步顯示倍率）
  document.querySelectorAll('.speed-btn').forEach(b => b.onclick = () => cycleSpeed());
  updateSpeedButtons();
  document.querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => b.blur()));
  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', () => {
    setTimeout(fitStage, 60); setTimeout(fitStage, 300);
  });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);
  if (window.ResizeObserver)
    new ResizeObserver(() => fitStage()).observe($('#stage-wrap'));
  // 打開直接進第一版第一關當首頁（主線第 1/45 關），不先停主選單
  startPack('main', 0, 0);
  requestAnimationFrame(loop);
  preloadImages();
  // 自動播放限制：首次手勢解鎖 BGM（開頁即播會被瀏覽器擋，點一下就出聲）
  const unlock = () => {
    Music.ensureCtx();
    if (musicOn && G.pack && G.state !== 'menu') Music.resume();
  };
  document.addEventListener('pointerdown', unlock, { once: true });
  document.addEventListener('keydown', unlock, { once: true });
}
document.addEventListener('DOMContentLoaded', init);
window.__zeek = { G, loadLevel, startPack, restartLevel, cellAt, setCell,
                  explode, tickGame, levelInfo, trackFor, showLevelSelect,
                  jumpToLevel, nextLevelFree, levelLabel, levelShortLabel,
                  showHamburgerMenu, backToMenu, tryStep, advanceZeek, updatePurple, updatePiclasops, updateEyes, eyePupilBmp, hazardCheck, zeekBmp,
                  SFX, RULES, Music, inputDown, inputUp, heldDir,
                  SPEED_LEVELS, gameSpeed, cycleSpeed };
