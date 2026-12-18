/* KAWAI 連連看 2002/2003/2004/2005 合一版
   邏輯證據來源：四版 exe 脫殼後 VBLens 反編譯（見 README.txt 證據對照表）。
   共通：連線路徑不超過兩個轉折、洗牌 80 輪、殘局洗到有解。 */
(function () {
'use strict';
var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d');
var W = 800, H = 600;

function $(id) { return document.getElementById(id); }
function rnd(n) { return Math.floor(Math.random() * n); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/* ---------- 圖片載入 ---------- */
var IMG = {};
var IMG_FILES = [
  'v02_title','v02_bg0','v02_bg1','v02_bg2','v02_bg3','v02_bg4','v02_bg5','v02_bg6',
  'v02_data','v02_tiles','v02_explain','v02_author',
  'v03_title','v03_select_random','v03_select_load','v03_rule','v03_author','v03_data',
  'v04_ui_title','v04_ui_game','v04_tiles','v04_title',
  'v05_title','v05_ui','v05_tiles','v05_msg'
];
var EXT = { v02_data:'gif', v02_explain:'gif', v03_rule:'gif', v03_author:'gif',
            v04_ui_title:'png', v04_ui_game:'png', v04_tiles:'png', v04_title:'png',
            v05_tiles:'gif', v05_msg:'gif' };
IMG_FILES.forEach(function (name) {
  var im = new Image();
  im.src = 'image/' + name + '.' + (EXT[name] || 'jpg');
  im.onload = function () { draw(); };
  IMG[name] = im;
});
function imgReady(im) { return im && im.complete && im.naturalWidth > 0; }

/* ---------- 版本設定（證據見 README） ---------- */
var LEVEL_NAMES_11 = ['一板一眼','石沉大海','撥雲見日','開天闢地','左右開弓','上下同心',
                      '左右逢源','上天入地','失之交臂','四大皆空','萬佛朝宗'];
/* 重整模式：2003/2004 十一關對照（跳躍表證據） */
var GRAVITY_11 = ['none','down','left','udOut','lrOut','udIn','lrIn','lrRev','udRev','lrOut+udOut','lrIn+udIn'];
/* 2004 第4關為左右+上下往兩側、第6關左右+上下往中央（與2003第4/6關不同） */
var GRAVITY_2004 = ['none','down','left','udOut','lrOut','udIn','lrIn','lrRev','udRev','lrOut+udOut','lrIn+udIn']; /* 跳躍表40DA9C：第4關僅udOut、第6關僅udIn */
/* 2002 七關：無/上/下/左/右/兩側/中央 */
var GRAVITY_2002 = ['none','up','down','left','right','lrOut','lrIn'];
/* 2005 每關隨機 1-10 號模式（集合證據，分派順序推定） */
var GRAVITY_2005 = ['down','left','udOut','lrOut','udIn','lrIn','lrRev','udRev','lrOut+udOut','lrIn+udIn']; /* 跳躍表465ac8：7=左下右上、8=上左下右 */

var CFG = {
  '2002': { cols:18, rows:11, tw:40, th:50, ox:37, oy:31, /* 原點(21,6)+偏移(16,25) */ levels:7, colors:6,
            gravity:GRAVITY_2002,
            sounds:{select:'v02_202',cancel:'v02_201',match:'v02_203',fail:'v02_204',
                    clear:'v02_205',timeout:'v02_204',dead:'v02_206'},
            music:['sound/v02_101.mid','sound/v02_102.mid'] /* 原版>102重置，103永不播 */ },
  '2003': { cols:18, rows:11, tw:40, th:50, ox:40, oy:31, levels:11, colors:6,
            gravity:GRAVITY_11,
            sounds:{select:'v03_102',cancel:'v03_103',match:'v03_104',fail:'v03_105',
                    failNoPath:'v03_105',clear:'v03_106',record:'v03_106'},
            music:['sound/v03_107.mid','sound/v03_108.mid','sound/v03_109.mid'] },
  '2004': { cols:18, rows:11, tw:40, th:50, ox:15, oy:55, levels:11, colors:6,
            gravity:GRAVITY_2004,
            sounds:{select:'v04_201',cancel:'v04_202',match:'v04_203',fail:'v04_204',
                    clear:'v04_205',shuffle:'v04_206',search:'v04_207',record:'v04_208',star:'v04_209'},
            musicMp3:'sound/v04_music.mp3' },
  '2005': { cols:20, rows:15, tw:40, th:40, ox:10, oy:15, levels:17, colors:7,
            gravity:GRAVITY_2005,
            sounds:{select:'v05_301',cancel:'v05_302',fail:'v05_303',match:'v05_304',
                    clear:'v05_305',timeout:'v05_306',shuffle:'v05_307',button:'v05_308'},
            music:['sound/v05_201.mid','sound/v05_202.mid','sound/v05_203.mid','sound/v05_204.mid',
                   'sound/v05_205.mid','sound/v05_206.mid','sound/v05_207.mid','sound/v05_208.mid'] }
};

/* ---------- 狀態 ---------- */
var S = {
  ver:'2002', mode:'title', board:null, sel:null, hover:null, hint:null,
  level:0, score:0, remain:0, color:0, busy:false,
  timeLeft:0, timeLimit:0, elapsed:0, lastTick:0,
  chances:10,                       /* 2002 殘局機會 */
  mode2003:'random', boardNo:1,     /* 2003 */
  diff:1, search:0, shuffle:0, stars:0, chanceType:0, hintOn:false, /* 2004 */
  arrange:1, hintItem:1, gravMode:'none', gravActive:false,        /* 2005 */
  musicOn:true, soundOn:true, paused:false, started:false
};
function cfg() { return CFG[S.ver]; }

/* ---------- 音效 / 音樂 ---------- */
var audioCache = {};
function playSound(kind) {
  if (!S.soundOn) return;
  var name = cfg().sounds[kind];
  if (!name) return;
  try {
    if (!audioCache[name]) audioCache[name] = new Audio('sound/' + name + '.wav');
    var a = audioCache[name];
    a.currentTime = 0;
    var p = a.play(); if (p && p.catch) p.catch(function(){});
  } catch (e) {}
}
var mp3 = null;
function startMusic() {
  if (!S.musicOn) return;
  if (cfg().musicMp3) {
    if (window.KawaiMusic) KawaiMusic.stop();
    if (!mp3) { mp3 = new Audio(cfg().musicMp3); mp3.loop = true; }
    var p = mp3.play(); if (p && p.catch) p.catch(function(){});
  } else if (window.KawaiMusic) {
    if (mp3) mp3.pause();
    KawaiMusic.setFiles(cfg().music); /* 同版保留曲目/位置，切版才從第一首 */
    if (!KawaiMusic.playing) KawaiMusic.play();
  }
}
function stopMusic() { /* 暫停/切背景/關音樂：保留位置，繼續時接續播放 */
  if (window.KawaiMusic) KawaiMusic.pause();
  if (mp3) mp3.pause();
}
function switchMusicForVersion() {
  stopMusic();
  if (S.musicOn && S.started) startMusic();
}

/* ---------- 棋盤基礎 ---------- */
function emptyBoard() {
  var c = cfg(), b = [];
  for (var r = 0; r < c.rows; r++) { b.push([]); for (var col = 0; col < c.cols; col++) b[r].push(null); }
  return b;
}
function cellAt(r, col) {
  var c = cfg();
  if (r < 0 || col < 0 || r >= c.rows || col >= c.cols) return undefined;
  return S.board[r][col];
}
function isEmpty(r, col) { return cellAt(r, col) === null; }

/* 144 張牌組（2002/2003/2004 證據）：36 種每種 4 張，icon34-41 對應 type34/35 */
function deck144() {
  var d = [], i;
  for (i = 0; i < 136; i++) d.push({ icon: Math.floor(i / 4), type: Math.floor(i / 4) });
  for (i = 34; i <= 41; i++) d.push({ icon: i, type: i <= 37 ? 34 : 35 });
  return d;
}
function fillPlayable(deck) {
  var c = cfg(), k = 0;
  S.board = emptyBoard();
  for (var r = 1; r < c.rows - 1; r++)
    for (var col = 1; col < c.cols - 1; col++)
      if (k < deck.length) S.board[r][col] = deck[k++];
  S.remain = deck.length;
}
function shuffleBoard() {
  /* 原版：收集有牌格，80 輪逐位置隨機交換，填回原位置 */
  var c = cfg(), cells = [], tiles = [], r, col, i, j, t;
  for (r = 1; r < c.rows - 1; r++) for (col = 1; col < c.cols - 1; col++)
    if (S.board[r][col]) { cells.push([r, col]); tiles.push(S.board[r][col]); }
  for (var round = 0; round < 80; round++)
    for (i = 0; i < tiles.length; i++) {
      j = (S.ver !== '2004') ? Math.floor(Math.random() * (tiles.length - 1)) : rnd(tiles.length); t = tiles[i]; tiles[i] = tiles[j]; tiles[j] = t;
    }
  cells.forEach(function (pos, idx) { S.board[pos[0]][pos[1]] = tiles[idx]; });
}
function shuffleUntilSolvable() {
  var guard = 0;
  /* Step79：四版都設上限。正常牌組必在少數輪內有解；狀態異常時
     無上限迴圈會卡死頁面、被瀏覽器殺掉重載（原版洗牌邏輯不變）。 */
  do { shuffleBoard(); guard++; } while (!findHint() && guard < 500);
  if (S.ver === '2005') playSound('shuffle'); /* 每次洗到有解播307 */
}

/* ---------- 連線判定（不超過兩個轉折；搜尋順序比照原版分派） ---------- */
function segClear(r1, c1, r2, c2) {
  /* 直線段中間格全空（端點不檢查） */
  var dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
  var r = r1 + dr, col = c1 + dc;
  while (r !== r2 || col !== c2) {
    if (!isEmpty(r, col)) return false;
    r += dr; col += dc;
  }
  return true;
}
function pathClear(pts) {
  for (var i = 0; i < pts.length - 1; i++) {
    var a = pts[i], b = pts[i + 1];
    if (a[0] !== b[0] && a[1] !== b[1]) return false;
    if (!segClear(a[0], a[1], b[0], b[1])) return false;
    if (i > 0 && !isEmpty(a[0], a[1])) return false; /* 轉折點須為空 */
  }
  return true;
}
function findPath(a, b) {
  var c = cfg(), r1 = a[0], c1 = a[1], r2 = b[0], c2 = b[1], x, y, pts;
  /* 直線 */
  if ((r1 === r2 || c1 === c2) && segClear(r1, c1, r2, c2)) return [a, b];
  /* 一個轉折（兩個 L 形） */
  pts = [a, [r1, c2], b]; if (pathClear(pts)) return pts;
  pts = [a, [r2, c1], b]; if (pathClear(pts)) return pts;
  /* 兩個轉折：垂直通道（中間欄 → 左方 → 右方） */
  var colsOrder = [];
  for (x = Math.min(c1, c2) + 1; x < Math.max(c1, c2); x++) colsOrder.push(x);
  for (x = Math.min(c1, c2) - 1; x >= 0; x--) colsOrder.push(x);
  for (x = Math.max(c1, c2) + 1; x < c.cols; x++) colsOrder.push(x);
  for (var i = 0; i < colsOrder.length; i++) {
    x = colsOrder[i];
    pts = [a, [r1, x], [r2, x], b];
    if (pathClear(pts)) return pts;
  }
  /* 兩個轉折：水平通道（中間列 → 上方 → 下方） */
  var rowsOrder = [];
  for (y = Math.min(r1, r2) + 1; y < Math.max(r1, r2); y++) rowsOrder.push(y);
  for (y = Math.min(r1, r2) - 1; y >= 0; y--) rowsOrder.push(y);
  for (y = Math.max(r1, r2) + 1; y < c.rows; y++) rowsOrder.push(y);
  for (var j = 0; j < rowsOrder.length; j++) {
    y = rowsOrder[j];
    pts = [a, [y, c1], [y, c2], b];
    if (pathClear(pts)) return pts;
  }
  return null;
}
function findHint() {
  var c = cfg(), cells = [], r, col, i, j;
  for (r = 1; r < c.rows - 1; r++) for (col = 1; col < c.cols - 1; col++)
    if (S.board[r][col]) cells.push([r, col]);
  for (i = 0; i < cells.length; i++)
    for (j = i + 1; j < cells.length; j++) {
      var A = cells[i], B = cells[j];
      if (S.board[A[0]][A[1]].type === S.board[B[0]][B[1]].type && findPath(A, B))
        return [A, B];
    }
  return null;
}

/* ---------- 重整（重力） ---------- */
function compactLine(get, set, n, dir) {
  /* dir: 'start' 往開頭靠 / 'end' 往結尾靠 */
  var vals = [], i;
  for (i = 0; i < n; i++) { var v = get(i); if (v) vals.push(v); }
  for (i = 0; i < n; i++) {
    if (dir === 'start') set(i, i < vals.length ? vals[i] : null);
    else set(i, i >= n - vals.length ? vals[i - (n - vals.length)] : null);
  }
}
function gravVertical(rFrom, rTo, dir) { /* 每欄在列範圍內靠攏 */
  var c = cfg();
  for (var col = 1; col < c.cols - 1; col++)
    (function (col) {
      compactLine(function (i) { return S.board[rFrom + i][col]; },
                  function (i, v) { S.board[rFrom + i][col] = v; },
                  rTo - rFrom + 1, dir);
    })(col);
}
function gravHorizontal(cFrom, cTo, dir) { /* 每列在欄範圍內靠攏 */
  var c = cfg();
  for (var r = 1; r < c.rows - 1; r++)
    (function (r) {
      compactLine(function (i) { return S.board[r][cFrom + i]; },
                  function (i, v) { S.board[r][cFrom + i] = v; },
                  cTo - cFrom + 1, dir);
    })(r);
}
function applyGravity(mode) {
  if (!mode || mode === 'none') return;
  mode.split('+').forEach(function (m) { applyGravityOne(m); });
}
function applyGravityOne(m) {
  var c = cfg();
  var rTop = 1, rBot = c.rows - 2, cLeft = 1, cRight = c.cols - 2;
  var rMid = S.ver === '2005' ? 6 : 4; /* 2003分界列4/5 */   /* 9 列: 上半1-4 下半5-9；13列:1-6/7-13 */
  var cMid = Math.floor((cLeft + cRight) / 2); /* 16欄:1-8/9-16；18欄:1-9/10-18 */
  switch (m) {
    case 'up':    gravVertical(rTop, rBot, 'start'); break;
    case 'down':  gravVertical(rTop, rBot, 'end'); break;
    case 'left':  gravHorizontal(cLeft, cRight, 'start'); break;
    case 'right': gravHorizontal(cLeft, cRight, 'end'); break;
    case 'udOut': gravVertical(rTop, rMid, 'start'); gravVertical(rMid + 1, rBot, 'end'); break;
    case 'udIn':  gravVertical(rTop, rMid, 'end');   gravVertical(rMid + 1, rBot, 'start'); break;
    case 'lrOut': gravHorizontal(cLeft, cMid, 'start'); gravHorizontal(cMid + 1, cRight, 'end'); break;
    case 'lrIn':  gravHorizontal(cLeft, cMid, 'end');   gravHorizontal(cMid + 1, cRight, 'start'); break;
    case 'lrRev': /* 左半往下、右半往上（上天入地） */
      for (var col = cLeft; col <= cRight; col++)
        (function (col) {
          compactLine(function (i) { return S.board[rTop + i][col]; },
                      function (i, v) { S.board[rTop + i][col] = v; },
                      rBot - rTop + 1, col <= cMid ? 'end' : 'start');
        })(col);
      break;
    case 'udRev': /* 上半往左、下半往右（失之交臂） */
      for (var r = rTop; r <= rBot; r++)
        (function (r) {
          compactLine(function (i) { return S.board[r][cLeft + i]; },
                      function (i, v) { S.board[r][cLeft + i] = v; },
                      cRight - cLeft + 1, r <= rMid ? 'start' : 'end');
        })(r);
      break;
  }
}
function currentGravity() {
  if (S.ver === '2005') return S.gravActive ? S.gravMode : 'none';
  return cfg().gravity[S.level] || 'none';
}

/* ---------- 牌面 sprite（原版 SRCAND/SRCPAINT 合成等價） ---------- */
var spriteCache = {};

/* ---------- 殘局自動存檔（Step79，HTML 補償） ----------
   原版 exe 無此機制；HTML 版瀏覽器可能因下拉重新整理、邊緣手勢、
   分頁被系統回收、webview 記憶體壓力而重載頁面。Step78 以前只在按
   「切換手機/電腦版」時存 sessionStorage，重載必丟局變新的一場。
   改為進行中每秒 + 切背景/離頁時存 localStorage，載入時還原同一局
   （還原後先暫停，點畫面繼續，時間不因重載流失）。結束/放棄/新局清除。 */
var SAVE_KEY = 'kawaiSave79';
function snapshotState() {
  return { board:S.board, remain:S.remain, remain0:S.remain0, score:S.score, level:S.level,
    timeLeft:S.timeLeft, timeLimit:S.timeLimit, elapsed:S.elapsed, chances:S.chances,
    search:S.search, shuffle:S.shuffle, stars:S.stars, arrange:S.arrange, hintItem:S.hintItem,
    diff:S.diff, color:S.color, chanceType:S.chanceType, chanceIcon:S.chanceIcon,
    mult:S.mult, gravMode:S.gravMode, gravActive:S.gravActive, grad2005:S.grad2005,
    bg2005:S.bg2005, mode2003:S.mode2003, boardNo:S.boardNo, scrollDir04:S.scrollDir04,
    mode:S.mode, paused:S.paused };
}
function saveGame() {
  try {
    if (S.mode !== 'playing' || !S.board || S.remain < 1) return;
    var d = snapshotState();
    d.ver = S.ver; d.ts = Date.now(); d.musicOn = S.musicOn; d.soundOn = S.soundOn;
    d.perVer = S._perVer || null;
    localStorage.setItem(SAVE_KEY, JSON.stringify(d));
    S._lastSave = Date.now();
  } catch (e) {}
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
function validSnapshot(d) {
  if (!d || !CFG[d.ver] || !Array.isArray(d.board)) return false;
  var c = CFG[d.ver];
  if (d.board.length !== c.rows) return false;
  var count = 0;
  for (var r = 0; r < c.rows; r++) {
    if (!Array.isArray(d.board[r]) || d.board[r].length !== c.cols) return false;
    for (var col = 0; col < c.cols; col++) {
      var t = d.board[r][col];
      if (t) { if (typeof t.icon !== 'number' || typeof t.type !== 'number') return false; count++; }
    }
  }
  return count > 0 && count === d.remain && d.level >= 0 && d.level < c.levels &&
         (d.ver === '2003' || d.timeLeft > 0);
}
function restoreSave() {
  try {
    var d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d || Date.now() - (d.ts || 0) > 7 * 24 * 3600 * 1000 || !validSnapshot(d)) {
      if (d) clearSave();
      return false;
    }
    S.ver = d.ver;
    Object.assign(S, d);
    delete S.ts; delete S.perVer;
    S._perVer = d.perVer || {};
    S.mode = 'playing'; S.sel = null; S.hover = null; S.hint = null; S.hintOn = false;
    S.busy = false; S.paused = true; /* 還原先暫停，避免重載期間扣時間 */
    S.started = false; S.lastTick = Date.now(); S._gen = (S._gen || 0) + 1;
    spriteCache = {};
    refreshRail(); draw();
    return true;
  } catch (e) { return false; }
}
function hasProgress() {
  return S.mode === 'playing' && S.board &&
    (S.score > 0 || S.elapsed > 15000 || (S.remain0 && S.remain < S.remain0));
}

function makeCanvas(w, h) {
  var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv;
}
function tileSprite(icon, selected, hinted) {
  var key = S.ver + '|' + icon + '|' + S.color + '|' + (selected ? 1 : 0) + '|' + (hinted ? 1 : 0);
  if (spriteCache[key]) return spriteCache[key];
  var cv, g, im;
  if (S.ver === '2002' || S.ver === '2003') {
    im = IMG.v02_tiles /* Step77: v03_tiles 與 v02 相同已去重 */;
    if (!imgReady(im)) return null;
    cv = makeCanvas(46, 56); g = cv.getContext('2d');
    g.globalCompositeOperation = 'multiply';
    g.drawImage(im, 276, 500, 46, 56, 0, 0, 46, 56);              /* 牌底 mask */
    g.globalCompositeOperation = 'lighter';
    g.drawImage(im, S.color * 46, selected ? 556 : 500, 46, 56, 0, 0, 46, 56);
    var ix = (icon % 9) * 40, iy = Math.floor(icon / 9) * 50;
    g.globalCompositeOperation = 'multiply';
    g.drawImage(im, ix, iy + 250, 40, 50, 3, 3, 40, 50);          /* 圖示 mask */
    g.globalCompositeOperation = 'lighter';
    g.drawImage(im, ix, iy, 40, 50, 3, 3, 40, 50);
  } else if (S.ver === '2004') {
    im = IMG.v04_tiles;
    if (!imgReady(im)) return null;
    cv = makeCanvas(46, 56); g = cv.getContext('2d');
    var col = hinted ? (S.color + 1) % 6 : S.color; /* 搜尋提示用次一色牌底（證據） */
    g.drawImage(im, col * 46, (selected || hinted) ? 216 : 160, 46, 56, 0, 0, 46, 56);
    g.drawImage(im, (icon % 9) * 32, Math.floor(icon / 9) * 32, 32, 32, 4, 9, 32, 32);
  } else { /* 2005 */
    var ui = IMG.v05_ui, tiles = IMG.v05_tiles;
    if (!imgReady(ui) || !imgReady(tiles)) return null;
    cv = makeCanvas(46, 46); g = cv.getContext('2d');
    var c05 = hinted ? (S.color + 1) % 6 : S.color;
    g.drawImage(ui, c05 * 46, (selected || hinted) ? 196 : 150, 46, 46, 0, 0, 46, 46);
    var jx = (icon % 20) * 32, jy = Math.floor(icon / 20) * 32;
    g.globalCompositeOperation = 'multiply';
    g.drawImage(tiles, jx, jy + 160, 32, 32, 7, 7, 32, 32);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(tiles, jx, jy, 32, 32, 7, 7, 32, 32);
  }
  spriteCache[key] = cv;
  return cv;
}
function cellXY(r, col) {
  var c = cfg();
  return [c.ox + col * c.tw, c.oy + r * c.th];
}
function drawTiles() {
  var c = cfg();
  if (!S.board) return;
  for (var r = 1; r < c.rows - 1; r++) for (var col = 1; col < c.cols - 1; col++) {
    var t = S.board[r][col];
    if (!t) continue;
    var sel = S.sel && S.sel[0] === r && S.sel[1] === col;
    var hinted = S.hint && ((S.hint[0][0] === r && S.hint[0][1] === col) ||
                             (S.hint[1][0] === r && S.hint[1][1] === col));
    var sp = tileSprite(t.icon, sel, hinted);
    var xy = cellXY(r, col);
    if (sp) { var off = S.ver === '2004' ? 0 : -3; ctx.drawImage(sp, xy[0] + off, xy[1] + off); }
    if ((sel || hinted) && S.ver !== '2004' && S.ver !== '2002') drawFrame(xy[0], xy[1], c.tw, c.th);
  }
  if (S.hover && S.mode === 'playing' && !S.paused && S.ver !== '2005') { /* 2005 滑過無反應 */
    var hv = S.board[S.hover[0]] && S.board[S.hover[0]][S.hover[1]];
    if (hv) { var p = cellXY(S.hover[0], S.hover[1]);
      if (S.ver === '2004' && imgReady(IMG.v04_tiles))
        ctx.drawImage(IMG.v04_tiles, 276, 160, 40, 50, p[0], p[1], 40, 50);
      else drawFrame(p[0], p[1], c.tw, c.th); }
  }
}
function drawFrame(x, y, w, h) {
  /* 原版 hover/選取：紅/黃/紅三層框 QBColor 12/14/12 */
  [['#ff0000', 0], ['#ffff00', 2], ['#ff0000', 4]].forEach(function (f) {
    ctx.strokeStyle = f[0]; ctx.lineWidth = 2;
    ctx.strokeRect(x + f[1] + 1, y + f[1] + 1, w - f[1] * 2 - 2, h - f[1] * 2 - 2);
  });
}
function drawPathLine(pts) {
  if (isPortrait() && S.portraitGrid) {
    var g = S.portraitGrid;
    [[6,'#ffffff'],[4,'#ff0000'],[2,'#ffff00']].forEach(function(st){
      ctx.strokeStyle=st[1]; ctx.lineWidth=st[0]; ctx.lineJoin='round'; ctx.beginPath();
      pts.forEach(function(p,i){
        var x=g.ox+(p[0]-g.rMin+1)*g.tsx, y=g.oy+(p[1]-g.cMin+1)*g.tsy;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }); ctx.stroke();
    }); return;
  }
  var t = coreTransform(); ctx.save(); ctx.translate(t.tx, t.ty); ctx.scale(t.sc, t.sc);
  /* 原版：DrawWidth 6/4/2，黃/亮紅/亮白，停 200ms */
  var c = cfg();
  ((S.ver === '2003' || S.ver === '2002') ? [[6, '#ffffff'], [4, '#ff0000'], [2, '#ffff00']] : [[6, '#ffff00'], [4, '#ff0000'], [2, '#ffffff']]).forEach(function (st) {
    ctx.strokeStyle = st[1]; ctx.lineWidth = st[0];
    ctx.lineJoin = 'round'; ctx.beginPath();
    pts.forEach(function (p, i) {
      var x = c.ox + p[1] * c.tw + (S.ver === '2004' ? 0 : c.tw / 2), y = c.oy + p[0] * c.th + (S.ver === '2004' ? 0 : c.th / 2);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  });
  ctx.restore();
}
function text(str, x, y, size, color, align, bold) {
  ctx.font = (bold === false ? '' : 'bold ') + size + 'px "Microsoft JhengHei","PingFang TC",sans-serif';
  ctx.fillStyle = color || '#fff';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  function p(n) { return (n < 10 ? '0' : '') + n; }
  return (h > 0 ? p(h) + ':' : '') + p(m) + ':' + p(s);
}

/* ---------- 各版畫面 ---------- */
function isPortrait() { return window.innerHeight > window.innerWidth; }
function fitCanvas() {
  var pw = Math.round(window.innerWidth * 2), ph = Math.round(window.innerHeight * 2);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; W = pw; H = ph; }
}
window.addEventListener('resize', function () { fitCanvas(); draw(); });
fitCanvas();
function hudLeft() { var bw = Math.max(14, W * 0.02), fs = Math.max(18, W * 0.024); return W - bw - 16 - fs * 4.2; }
function coreTransform() {
  var c = cfg();
  var rMin=99,rMax=0,cMin=99,cMax=0;
  if (S.board) for (var br=1;br<c.rows-1;br++) for (var bc=1;bc<c.cols-1;bc++) if (S.board[br][bc]) {
    if(br<rMin)rMin=br; if(br>rMax)rMax=br; if(bc<cMin)cMin=bc; if(bc>cMax)cMax=bc; }
  if (rMax===0){rMin=1;rMax=c.rows-2;cMin=1;cMax=c.cols-2;}
  var bw = (cMax - cMin + 2) * c.tw, bh = (rMax - rMin + 2) * c.th;
  var availW = hudLeft() - 8; /* 棋盤永遠不進右側資訊區，只縮到剛好不擋 */
  var sc = Math.min(availW / bw, H / bh);
  return { sc: sc, tx: Math.max(0, (availW - bw * sc) / 2) - (c.ox + (cMin - 0.5) * c.tw) * sc,
           ty: (H - bh * sc) / 2 - (c.oy + (rMin - 0.5) * c.th) * sc };
}
function hudLines() {
  var t = fmtTime(S.ver === '2003' ? S.elapsed / 1000 : S.timeLeft / 1000);
  if (S.ver === '2002') return ['關卡', String(S.level + 1), '分數', String(S.score), '時間', t, '機會', String(S.chances)];
  if (S.ver === '2003') return ['關卡', String(S.level + 1), '時間', t];
  if (S.ver === '2004') return ['關卡', String(S.level + 1), LEVEL_NAMES_11[S.level], ['弱','強','超強'][S.diff],
    '分數', String(S.score), '時間', t, '搜尋', String(S.search), '重整', String(S.shuffle),
    '星星', '★'.repeat(S.stars) + '☆'.repeat(Math.max(0,3-S.stars))];
  return ['關卡', String(S.level + 1), '分數', String(S.score), '時間', t, '重整', String(S.arrange), '提示', String(S.hintItem)];
}
function drawHud() {
  var bw = Math.max(14, W * 0.02), bx = W - bw - 6, bh = H * 0.9, by = H * 0.05;
  var frac = S.ver === '2003' ? 1 : Math.max(0, Math.min(1, S.timeLeft / S.timeLimit));
  ctx.fillStyle = '#333'; ctx.fillRect(bx, by, bw, bh);
  var grad = ctx.createLinearGradient(0, by + bh, 0, by);
  grad.addColorStop(0, '#ff0000'); grad.addColorStop(0.5, '#ffff00'); grad.addColorStop(1, '#00c000');
  ctx.fillStyle = grad; ctx.fillRect(bx, by + bh * (1 - frac), bw, bh * frac);
  ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
  var lines = hudLines().concat(['暫停']), fs = Math.max(18, W * 0.024), lh = fs * 1.35;
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(W - bw - 16 - fs * 4.2, 6, fs * 4.2, lh * lines.length + 12);
  S.hudBtns = [];
  lines.forEach(function (ln, i) {
    var clickable = (ln === '搜尋' || ln === '重整' || ln === '提示' || ln === '暫停');
    text(ln, W - bw - 16 - fs * 4.2 + 10, 16 + lh * i + fs / 2, fs, clickable ? '#00ffff' : '#ffff00', 'left');
    if (clickable) S.hudBtns.push({ label: ln, x: W - bw - 16 - fs * 4.2, y: 16 + lh * i - fs / 2,
      w: fs * 4.2, h: lh * 2 });
  });
  if (S.ver === '2004') {
    var sp = tileSprite(S.chanceType, false, false);
    if (sp) { var cs = Math.max(36, H * 0.05);
      text('機會', W - bw - 16 - fs * 4.2 + 10, 16 + lh * lines.length + fs / 2, fs, '#ffff00', 'left');
      ctx.drawImage(sp, W - bw - 16 - fs * 4.2 + 10, 16 + lh * (lines.length + 1), cs * 0.82, cs); }
  }
}
function draw() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  fitCanvas();
  if (S.mode === 'playing' && S.board && isPortrait()) {
    var c9 = cfg();
    var rMin=99,rMax=0,cMin=99,cMax=0;
    for (var br=1;br<c9.rows-1;br++) for (var bc=1;bc<c9.cols-1;bc++) if (S.board[br][bc]) {
      if(br<rMin)rMin=br; if(br>rMax)rMax=br; if(bc<cMin)cMin=bc; if(bc>cMax)cMax=bc; }
    if (rMax===0){rMin=1;rMax=c9.rows-2;cMin=1;cMax=c9.cols-2;}
    var gw = rMax - rMin + 2, gh = cMax - cMin + 2;
    var ar0 = 40 / 50; /* 與橫版相同密集排列 */
    var availW9 = hudLeft() - 8; /* 豎版同樣避開右側資訊區 */
    var tsy = Math.min(H / gh, availW9 / (gw * ar0));
    var tsx = tsy * ar0;
    var ox9 = Math.max(0, (availW9 - gw * tsx) / 2), oy9 = (H - gh * tsy) / 2;
    S.portraitGrid = { tsx: tsx, tsy: tsy, ox: ox9, oy: oy9, rMin: rMin, cMin: cMin };
    for (var r9 = 1; r9 < c9.rows - 1; r9++) for (var col9 = 1; col9 < c9.cols - 1; col9++) {
      var t9 = S.board[r9][col9]; if (!t9) continue;
      var sel9 = S.sel && S.sel[0] === r9 && S.sel[1] === col9;
      var hint9 = S.hint && ((S.hint[0][0] === r9 && S.hint[0][1] === col9) || (S.hint[1][0] === r9 && S.hint[1][1] === col9));
      var sp9 = tileSprite(t9.icon, sel9, hint9);
      var dx9 = ox9 + (r9 - rMin + 0.5) * tsx, dy9 = oy9 + (col9 - cMin + 0.5) * tsy;
      if (sp9) ctx.drawImage(sp9, dx9 - tsx * 0.075, dy9 - tsy * 0.06, tsx * 1.15, tsy * 1.12);
      if (sel9 || hint9) drawFrame(dx9, dy9, tsx, tsy);
    }
    drawHud();
    if (S.paused) { ctx.fillStyle='rgba(0,0,0,.72)'; ctx.fillRect(0,0,W,H);
      text('暫停中', W/2, H/2-40, Math.max(56,W*0.09), '#ffff00', 'center');
      text('點畫面繼續', W/2, H/2+40, Math.max(36,W*0.055), '#ffffff', 'center'); }
    return;
  }
  if (S.mode === 'playing' && S.board) {
    var t = coreTransform(); S.coreT = t;
    ctx.save(); ctx.translate(t.tx, t.ty); ctx.scale(t.sc, t.sc);
    drawTiles();
    ctx.restore();
    drawHud();
    if (S.paused) { ctx.fillStyle='rgba(0,0,0,.72)'; ctx.fillRect(0,0,W,H);
      text('暫停中', W/2, H/2-40, Math.max(56,W*0.09), '#ffff00', 'center');
      text('點畫面繼續', W/2, H/2+40, Math.max(36,W*0.055), '#ffffff', 'center'); }
    return;
  }
  if (S.mode === 'title' || S.mode === 'select2003') {
    /* Step79：手機版進主畫面自動開局只做一次。舊版每次 draw 都開，
       choose2003/2004 modal 按取消後，下一次 draw（滑動/縮放/切回）
       又重跳 modal，永遠取消不掉。取消後改畫主畫面，玩家可按新局。 */
    var autoKey = S.ver + ':' + S.mode;
    if (S._autoTitleKey !== autoKey) {
      S._autoTitleKey = autoKey;
      if (S.ver === '2003') choose2003(); else newGame();
      return;
    }
  }
  if (false) {
    text('KAWAI 連連看 ' + S.ver, W / 2, H / 2 - 40, 44, '#fff', 'center');
    text('點畫面開始', W / 2, H / 2 + 30, 26, '#ffff00', 'center');
    return;
  }
  if (S.ver === '2002') draw2002();
  else if (S.ver === '2003') draw2003();
  else if (S.ver === '2004') draw2004();
  else draw2005();
  if (S.paused && S.mode === 'playing' && S.ver === '2004') {
    ctx.fillStyle = 'rgb(22,108,31)'; ctx.fillRect(240, 200, 320, 200);
    text('GAME PAUSE', 400, 250, 32, '#fff', 'center');
    text('CLICK TO CONTINUE', 400, 320, 24, '#fff', 'center');
  } else if (S.paused && S.mode === 'playing' && S.ver !== '2005') {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, 0, W, H);
    text('LEVEL ' + (S.level + 1) + '  <<GAME PAUSE!>>', W / 2, H / 2, 34, '#ffff00', 'center');
    text('點畫面繼續', W / 2, H / 2 + 46, 20, '#fff', 'center');
  }
}
function draw2002() {
  var ox = 16, oy = 25;
  if (S.mode === 'title') {
    if (imgReady(IMG.v02_title)) ctx.drawImage(IMG.v02_title, ox + 134, oy + 67);
    if (imgReady(IMG.v02_data)) ctx.drawImage(IMG.v02_data, 220, 0, 290, 25, ox + 239, oy + 520, 290, 25);
    text('按左邊「新局」開始（共 7 關）', W / 2, oy + 490, 20, '#fff', 'center');
    return;
  }
  if (imgReady(IMG['v02_bg' + S.level])) ctx.drawImage(IMG['v02_bg' + S.level], ox + 84, oy + 50, 600, 450);
  drawTiles();
  if (imgReady(IMG.v02_data)) {
    if (S.chances > 0) {
      ctx.drawImage(IMG.v02_data, 0, 25, 20, 30, ox + 15, oy + 10, 20, 30);
      drawDigits02(String(S.chances), ox + 40, oy + 10);
    }
    ctx.fillStyle = '#ffff00'; ctx.fillRect(ox + 232, oy + 6, 304, 19);
    var remain02 = 600 - Math.floor(S.elapsed / 1000);
    if (remain02 > 0)
      ctx.drawImage(IMG.v02_data, 20, 25, 300, 15, ox + 234, oy + 8, Math.round(remain02 / 600 * 300), 15);
    drawDigits02(String(S.score), ox + 683, oy + 10);
  }
}
function drawDigits02(str, x, y) {
  for (var i = 0; i < str.length; i++) {
    var ch = str[i];
    var idx = ch === ':' ? 10 : ch.charCodeAt(0) - 48;
    if (idx < 0 || idx > 10) continue;
    ctx.drawImage(IMG.v02_data, idx * 15, 0, 15, 25, x + i * 15, y, 15, 25);
  }
}
function draw2003() {
  var ox = 16, oy = 25;
  /* 證據：Pic_Frame(0..4) 768x550 全圖貼 Pic_Buffer(0,0)；hover 判定 Proc_0_26/27/28
     常數表 0x401044..：標題鈕 X400-650 Y220+i*60 高40；選關鈕 X80-330 Y60+i*40 高35；
     時鐘 X350-385；返回鈕 (710,10,40,30) 來源 Pic_Data (40,570)/(0,570 hover) */
  function hover2003(x, y, w, h) {
    return S.mouseX >= ox + x && S.mouseX < ox + x + w && S.mouseY >= oy + y && S.mouseY < oy + y + h;
  }
  function returnBtn2003() {
    if (imgReady(IMG.v03_data))
      ctx.drawImage(IMG.v03_data, hover2003(710, 10, 40, 30) ? 0 : 40, 570, 40, 30, ox + 710, oy + 10, 40, 30);
  }
  var blink03 = Math.floor(Date.now() / 280) % 2 === 0;
  function clock03(x, y) {
    if (imgReady(IMG.v03_data))
      ctx.drawImage(IMG.v03_data, blink03 ? 80 : 112, 566, 32, 32, ox + x, oy + y, 32, 32);
  }
  if (S.mode === 'rule2003' || S.mode === 'author2003') {
    var fr = IMG[S.mode === 'rule2003' ? 'v03_rule' : 'v03_author'];
    if (imgReady(fr)) ctx.drawImage(fr, ox, oy, 768, 550);
    clock03(175, 25);
    if (S.mode === 'author2003' && hover2003(235, 450, 300, 50)) {
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#fff'; ctx.fillRect(ox + 235, oy + 450, 300, 50);
      ctx.globalCompositeOperation = 'source-over';
    }
    returnBtn2003();
    return;
  }
  if (S.mode === 'select2003') {
    var im = IMG[S.mode2003 === 'random' ? 'v03_select_random' : 'v03_select_load'];
    if (imgReady(im)) ctx.drawImage(im, ox, oy, 768, 550);
    if (imgReady(IMG.v03_data)) {
      for (var i = 0; i < 11; i++) {
        if (hover2003(80, 60 + i * 40, 250, 35) && (S.mode2003 === 'random' || S.loadedBoard)) {
          ctx.drawImage(IMG.v03_data, 0, 162 + i * 35, 250, 35, ox + 80, oy + 60 + i * 40, 250, 35);
          clock03(45, 60 + i * 40);
        }
        if (S.mode2003 === 'random' && hover2003(350, 60 + i * 40, 35, 35))
          ctx.drawImage(IMG.v03_data, 170, 545, 35, 35, ox + 350, oy + 60 + i * 40, 35, 35);
      }
      if (S.mode2003 === 'load' && hover2003(370, 27, 35, 35))
        ctx.drawImage(IMG.v03_data, 205, 545, 35, 35, ox + 370, oy + 27, 35, 35);
      if (S.mode2003 === 'load' && S.loadedBoard) {
        var bs = String(S.boardNo);
        for (var d = 0; d < bs.length; d++)
          ctx.drawImage(IMG.v03_data, (bs.charCodeAt(d) - 48) * 16, 545, 16, 21, ox + 265 + d * 16, oy + 25, 16, 21);
        ctx.drawImage(IMG.v03_data, 205, 545, 35, 35, ox + 370, oy + 27, 35, 35);
      }
    }
    returnBtn2003();
    return;
  }
  if (S.mode === 'title') {
    if (imgReady(IMG.v03_title)) ctx.drawImage(IMG.v03_title, ox, oy, 768, 550);
    if (imgReady(IMG.v03_data))
      for (var j = 0; j < 4; j++)
        if (hover2003(400, 220 + j * 60, 250, 40)) {
          ctx.drawImage(IMG.v03_data, 0, j * 40, 250, 40, ox + 400, oy + 220 + j * 60, 250, 40);
          clock03(365, 224 + j * 60);
        }
    return;
  }
  ctx.fillStyle = '#000'; ctx.fillRect(ox, oy, 768, 550);
  drawTiles();
  clock03(20, 5);
  if (imgReady(IMG.v03_data)) {
    var sec03 = Math.floor(S.elapsed / 1000);
    var ts03 = [Math.floor(sec03 / 3600) % 100, Math.floor(sec03 % 3600 / 60), sec03 % 60]
      .map(function (n) { return (n < 10 ? '0' : '') + n; }).join(':');
    var dx03 = ox + 60;
    for (var ci = 0; ci < ts03.length; ci++) {
      if (ts03[ci] === ':') { ctx.drawImage(IMG.v03_data, 160, 545, 9, 21, dx03, oy + 5, 9, 21); dx03 += 9; }
      else { ctx.drawImage(IMG.v03_data, (ts03.charCodeAt(ci) - 48) * 16, 545, 16, 21, dx03, oy + 5, 16, 21); dx03 += 16; }
    }
    ctx.drawImage(IMG.v03_data, 25, S.mode2003 === 'load' ? 45 : 5, 200, 30, ox + 183, oy, 200, 30);
    ctx.drawImage(IMG.v03_data, 30, S.level * 35 + 162, 190, 30, ox + 383, oy, 190, 30);
    if (S.mode2003 === 'load') {
      if (imgReady(IMG.v03_select_load))
        ctx.drawImage(IMG.v03_select_load, 205, 25, 60, 20, ox + 575, oy + 5, 60, 20);
      var bs2 = String(S.boardNo);
      for (var d2 = 0; d2 < bs2.length; d2++)
        ctx.drawImage(IMG.v03_data, (bs2.charCodeAt(d2) - 48) * 16, 545, 16, 21, ox + 630 + d2 * 16, oy + 5, 16, 21);
    }
  }
  if (S.mode === 'over' && S.panel2003 && imgReady(IMG.v03_data)) {
    ctx.drawImage(IMG.v03_data, 250, (S.panel2003 - 1) * 200, 320, 200, ox + 224, oy + 175, 320, 200);
    clock03(368, 135);
  }
  returnBtn2003();
}
function draw2004() {
  if (S.mode === 'title') {
    /* 證據 Proc_0_26/初始化 0x41a950：800x600 黑底，102 圖集 (0,0,480,369)
       貼在 (160,116) 原尺寸；說明/作者覆蓋 (480,0/255,312,255) 貼 (172,200) */
    var at = IMG.v04_ui_title;
    if (imgReady(at)) {
      ctx.drawImage(at, 0, 0, 480, 369, 160, 116, 480, 369);
      if (S.overlay2004 === 2) ctx.drawImage(at, 480, 0, 312, 255, 172, 200, 312, 255);
      if (S.overlay2004 === 3) ctx.drawImage(at, 480, 255, 312, 255, 172, 200, 312, 255);
      /* 勾選圖 (270,370,24,24)：難度 i6-8 @(260/325/390,169)，音樂/音效 i9-10 @(495/565,411) */
      ctx.drawImage(at, 270, 370, 24, 24, 260 + S.diff * 65, 169, 24, 24);
      if (S.musicOn) ctx.drawImage(at, 270, 370, 24, 24, 495, 411, 24, 24);
      if (S.soundOn) ctx.drawImage(at, 270, 370, 24, 24, 565, 411, 24, 24);
      /* hover：選單貼亮圖 (0,370+i*30,133,30) 於 (493,206+i*30)；
         勾選項畫紅框寬2（Proc_0_26 證據） */
      var zones04 = titleZones();
      for (var zi = 0; zi < zones04.length; zi++) {
        var z = zones04[zi];
        if (S.mouseX > z.x && S.mouseX <= z.x + z.w && S.mouseY > z.y && S.mouseY <= z.y + z.h) {
          if (zi < 6) ctx.drawImage(at, 0, 370 + zi * 30, 133, 30, 493, 206 + zi * 30, 133, 30);
          else { ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 2; ctx.strokeRect(z.x, z.y, z.w, z.h); }
          break;
        }
      }
    }
    return;
  }
  /* 原版 Proc_0_34：先貼整張 103 外框，再清棋盤區 (15,75)-(735,585) 貼花紋 */
  if (imgReady(IMG.v04_ui_game)) ctx.drawImage(IMG.v04_ui_game, 0, 0, 800, 600);
  ctx.fillStyle = '#000'; ctx.fillRect(15, 75, 720, 510);
  if (S.diff === 1 && imgReady(IMG.v04_ui_game)) {
    /* 強：100x100 花紋，來源列依關卡 Mod 3 */
    for (var i = 0; i < 5; i++) for (var j = 0; j < 7; j++)
      ctx.drawImage(IMG.v04_ui_game, (S.level % 3) * 100 + 400, 480, 100, 100,
                    25 + j * 100, 80 + i * 100, 100, 100);
  } else if (S.diff === 2 && imgReady(IMG.v04_tiles)) {
    /* 超強：50x50 花紋捲動（方向開關隨機8向、約40ms移1px、wrap50，Proc_0_34）；
       弱：無花紋黑底 */
    var dir = S.scrollDir04 || 0, t04 = Math.floor(Date.now() / 40) % 50;
    var dx = [0,1,1,1,0,-1,-1,-1][dir] * t04, dy = [-1,-1,0,1,1,1,0,-1][dir] * t04;
    for (var r = -1; r < 11; r++) for (var col = -1; col < 15; col++)
      ctx.drawImage(IMG.v04_tiles, 320, (S.level % 3) * 100, 50, 50,
                    25 + col * 50 + ((dx % 50) + 50) % 50 - 50, 80 + r * 50 + ((dy % 50) + 50) % 50 - 50, 50, 50);
  }
  /* 目前關卡名牌貼到上方 (195,36)，來源 (20, 關卡*20+80, 180x20) */
  if (imgReady(IMG.v04_ui_game))
    ctx.drawImage(IMG.v04_ui_game, 20, S.level * 20 + 80, 180, 20, 195, 36, 180, 20);
  /* 難度圖示 (740,290)，來源 (350, 難度*85+130, 50x85) */
  if (imgReady(IMG.v04_ui_game))
    ctx.drawImage(IMG.v04_ui_game, 350, S.diff * 85 + 130, 50, 85, 740, 290, 50, 85);
  drawTiles();
  /* HUD：分數6位大數字 (38,34)、時間條 (185,10) 來源 (200,80)、
     重整小數字 (512,42)、搜尋小數字 (567,42)（Proc_0_27 證據） */
  drawDigits04(String(S.score).padStart(6, '0').slice(0, 6), 38, 34, true);
  var bw = S.timeLimit > 0 ? clamp(S.timeLeft / S.timeLimit, 0, 1) * 200 : 0;
  if (bw > 0 && imgReady(IMG.v04_ui_game))
    ctx.drawImage(IMG.v04_ui_game, 200, 80, bw, 18, 185, 10, bw, 18);
  drawDigits04(String(S.shuffle).padStart(3, '0').slice(0, 3), 512, 42, false);
  drawDigits04(String(S.search).padStart(3, '0').slice(0, 3), 567, 42, false);
  /* 機會牌圖示 (750,139)、星星 (741+i*16,185) 來源 (380,100,16x16) */
  if (imgReady(IMG.v04_tiles)) {
    var ci = S.chanceIcon || 0;
    ctx.drawImage(IMG.v04_tiles, (ci % 9) * 32, Math.floor(ci / 9) * 32, 32, 32, 750, 139, 32, 32);
  }
  if (imgReady(IMG.v04_ui_game))
    for (var k = 0; k < S.stars; k++)
      ctx.drawImage(IMG.v04_ui_game, 380, 100, 16, 16, 741 + k * 16, 185, 16, 16);
  /* 遊戲中四區 50x50：重整(500,10)搜尋(555,10)暫停(610,10)離開(740,10)（Proc_0_46） */
  if (S.mode === 'playing' && imgReady(IMG.v04_ui_game)) {
    var fr = Math.floor(Date.now() / 200) % 3;
    if (S.shuffle > 0) ctx.drawImage(IMG.v04_ui_game, 200 + fr * 33, 100, 33, 28, 508, 15, 33, 28);
    if (S.search > 0) ctx.drawImage(IMG.v04_ui_game, 200 + fr * 33, 128, 33, 28, 563, 15, 33, 28);
    if (S.shuffle > 0) ctx.drawImage(IMG.v04_ui_game, 350, 390, 40, 20, 617, 25, 40, 20);
    ctx.drawImage(IMG.v04_ui_game, 340, 100, 36, 18, 747, 25, 36, 18);
    [[500, S.shuffle], [555, S.search], [610, S.shuffle], [740, 1]].forEach(function (b) {
      if (b[1] > 0 && S.mouseX > b[0] && S.mouseX <= b[0] + 50 && S.mouseY > 10 && S.mouseY <= 60) {
        ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 2; ctx.strokeRect(b[0], 10, 50, 50);
      }
    });
  }
  /* 過關/失敗/破關面板圖（103圖集） */
  if (S.panel2004 && imgReady(IMG.v04_ui_game)) {
    var ps = { fail: [20, 300], clear: [400, 80], allpass: [400, 280] }[S.panel2004.type];
    ctx.drawImage(IMG.v04_ui_game, ps[0], ps[1], 320, 200, 240, 200, 320, 200);
    if (S.panel2004.type === 'fail') {
      ctx.strokeStyle = '#ff0000'; ctx.lineWidth = 2;
      if (S.panel2004.cause === 2) ctx.strokeRect(404, 236, 102, 26);
      else ctx.strokeRect(295, 236, 102, 26);
    }
  }
}
function drawDigits04(str, x, y, big) {
  if (!imgReady(IMG.v04_tiles)) return;
  for (var i = 0; i < str.length; i++) {
    var d = str.charCodeAt(i) - 48;
    if (d < 0 || d > 9) continue;
    if (big) ctx.drawImage(IMG.v04_tiles, d * 15, 272, 15, 25, x + i * 15, y, 15, 25);
    else ctx.drawImage(IMG.v04_tiles, 150 + d * 9, 272, 9, 13, x + i * 9, y, 9, 13);
  }
}
var GRAD2005 = [['#1a237e','#4a148c'],['#004d40','#1b5e20'],['#4a148c','#880e4f'],
                ['#0d47a1','#006064'],['#3e2723','#bf360c'],['#263238','#37474f']];
function draw2005() {
  if (S.mode === 'title') {
    if (imgReady(IMG.v05_title)) ctx.drawImage(IMG.v05_title, 0, 0, 800, 600);
    /* 原版主畫面文字是獨立控制項：Pic_Title 210x29@(43,0) 來源 UI 圖集 (100,0)；
       Pic_Btn_Menu 100x29@Left355，來源 (325, index*29)（Form_Load BitBlt 證據） */
    if (imgReady(IMG.v05_ui)) {
      ctx.drawImage(IMG.v05_ui, 100, 0, 210, 29, 43, 0, 210, 29);
      /* 主畫面 Bak/Show(0,1) 永遠可見（證據） */
      [710, 745].forEach(function (x) {
        ctx.drawImage(IMG.v05_ui, 256, 58, 30, 29, x, 0, 30, 29);
      });
      ctx.drawImage(IMG.v05_ui, 100, 75, 26, 17, 712, 6, 26, 17);
      ctx.drawImage(IMG.v05_ui, 100, 58, 26, 17, 747, 6, 26, 17);
      for (var i = 0; i < 6; i++) {
        var hov05 = (S.mouseX >= 355 && S.mouseX < 455 && S.mouseY >= 200 + i * 29 && S.mouseY < 229 + i * 29);
        ctx.drawImage(IMG.v05_ui, hov05 ? 425 : 325, i * 29, 100, 29, 355, 200 + i * 29, 100, 29);
      }
    }
    return;
  }
  /* 證據版面（Proc_0_0/0_18）：Pic_Show(21,31,778x568)，棋盤原點表單座標(10,15)；
     背景 12 種垂直漸層隨機（Proc_0_7），步距5 */
  /* 銀色外框來自 Form_Main.Picture 全圖，Pic_Show 區域再覆蓋漸層 */
  if (imgReady(IMG.v05_title)) ctx.drawImage(IMG.v05_title, 0, 0, 800, 600);
  var grads = [[255,0,0],[0,255,0],[0,0,255],[255,255,0],[255,0,255],[0,255,255],
               [0,0,0],[128,0,255],[255,128,0],[0,255,128],[128,255,0],[0,128,255]];
  var gc = S.bg2005 === false ? [0,0,0] : grads[S.grad2005 || 0];
  for (var gy = 31; gy < 599; gy += 5) {
    var f = (gy - 31) / 568;
    ctx.fillStyle = 'rgb(' + Math.round(gc[0] * (1 - f)) + ',' +
                    Math.round(gc[1] * (1 - f)) + ',' + Math.round(gc[2] * (1 - f)) + ')';
    ctx.fillRect(21, gy, 778, 5);
  }
  if (!S.paused) drawTiles();
  else {
    /* 暫停：只畫牌底不畫圖示（Proc_0_19） */
    var c5 = cfg();
    for (var r5 = 1; r5 < c5.rows - 1; r5++) for (var col5 = 1; col5 < c5.cols - 1; col5++) {
      if (!S.board[r5][col5]) continue;
      var xy5 = cellXY(r5, col5);
      if (imgReady(IMG.v05_ui))
        ctx.drawImage(IMG.v05_ui, S.color * 46, 150, 46, 46, xy5[0] - 3, xy5[1] - 3, 46, 46);
    }
  }
  /* LEVEL 陰影字（Buffer 座標黑(3,-1)白(2,-2)，表單約(23,29)） */
  var lvText = 'LEVEL ' + (S.level + 1) + (S.paused ? '       << GAME PAUSE!>>' : '');
  text(lvText, 24, 38, 14, '#000', 'left');
  text(lvText, 23, 37, 14, '#fff', 'left');
  /* 護眼字幕：450秒後顯示30秒，Buffer(239,0) 表單(260,31) */
  var msgT = (Date.now() - (S.msgStart || Date.now())) / 1000;
  if (!S.paused && msgT > 450 && (msgT % 480) < 30 && imgReady(IMG.v05_msg)) {
    var mi = Math.floor(msgT / 480) % 5;
    ctx.drawImage(IMG.v05_msg, 0, mi * 20, 300, 20, 260, 31, 300, 20);
  }
  /* 頂欄證據座標：Title(43,0)來源(100,0)；Timer(300,0)來源(0,0)，紅覆蓋來源(0,87)
     寬=100*elapsed/limit；Score(420,0)來源(0,116)；Bak Left530/590/650/710/745
     來源(256,58)；Show Left=Bak+2 Top6，來源表 var_10C */
  if (imgReady(IMG.v05_ui)) {
    ctx.drawImage(IMG.v05_ui, 100, 0, 210, 29, 43, 0, 210, 29);
    ctx.drawImage(IMG.v05_ui, 0, 0, 100, 29, 300, 0, 100, 29);
    var bw = S.timeLimit > 0 ? clamp(S.elapsed / S.timeLimit, 0, 1) * 100 : 0;
    if (bw > 0) ctx.drawImage(IMG.v05_ui, 0, 87, bw, 29, 300, 0, bw, 29);
    ctx.drawImage(IMG.v05_ui, 0, 116, 100, 29, 420, 0, 100, 29);
    [530, 590, 650, 710, 745].forEach(function (x) {
      if (x === 590 && S.arrange <= 0) return;
      if (x === 650 && S.hintItem <= 0) return;
      ctx.drawImage(IMG.v05_ui, 256, 58, 30, 29, x, 0, 30, 29);
    });
    var icons = [
      [178, S.paused ? 58 : 75, 532],  /* 暫停/繼續 Show4/5 */
      [100, 109, 592],                 /* 重整循環圖示 */
      [100, 92, 652],                  /* 提示眼睛圖示 */
      [100, 75, 712],                  /* 最小化 Show1 */
      [100, 58, 747]                   /* 結束 Show0 */
    ];
    icons = icons.filter(function (ic) {
      if (ic[2] === 592 && S.arrange <= 0) return false;
      if (ic[2] === 652 && S.hintItem <= 0) return false;
      return true;
    });
    icons.forEach(function (ic) {
      var hov = (S.mouseX >= ic[2] && S.mouseX < ic[2] + 26 && S.mouseY >= 6 && S.mouseY < 23);
      ctx.drawImage(IMG.v05_ui, ic[0] + (hov ? 26 : 0), ic[1], 26, 17, ic[2], 6, 26, 17);
    });
  }
  text(String(S.score), 470, 15, 14, '#fff', 'center');
  if (S.arrange > 0) text(String(S.arrange), 620, 14, 16, '#ff0000', 'left');
  if (S.hintItem > 0) text(String(S.hintItem), 680, 14, 16, '#0000ff', 'left');
}
/* ---------- 排行榜（localStorage 取代原版 .hst，HTML 補償） ---------- */
function loadRecords(key, isTime) {
  try {
    var raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  var arr = [];
  for (var i = 0; i < 10; i++) arr.push({ name: '', score: isTime ? 356400 : 0 });
  return arr;
}
function saveRecords(key, arr) {
  try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
}
function recordKey() {
  if (S.ver === '2003') return 'kawai2003_records_' + S.level;
  if (S.ver === '2004') return 'kawai2004_records_' + S.diff;
  return 'kawai' + S.ver + '_records';
}
function qualifies(score, isTime) {
  var rec = loadRecords(recordKey(), isTime);
  return isTime ? score < rec[9].score : score > rec[9].score;
}
function showRecords(highlightIdx, askName, score, isTime, done) {
  var rec = loadRecords(recordKey(), isTime);
  var title = S.ver === '2002' ? '連連看2' : S.ver === '2003' ? '第' + (S.level + 1) + '關 記錄榜示'
            : S.ver === '2004' ? '最佳記錄（' + ['弱','強','超強'][S.diff] + '）' : '最佳記錄';
  var html = S.ver === '2002'
    ? '<div class="record-wrap"><table class="record"><tr><th>名次</th><th>姓名</th><th>積分</th></tr>'
    : S.ver === '2003'
    ? '<div class="record-wrap">TOP 10 記錄<table class="record"><tr><th>排名</th><th>玩家名字</th><th>時間記錄</th></tr>'
    : '<div class="record-wrap"><table class="record"><tr><th>NO</th><th>NAME</th><th>' +
      (isTime ? '時間' : 'SCORE') + '</th>' + (S.ver === '2004' ? '<th>LEVEL</th>' : '') + '</tr>';
  rec.forEach(function (r, i) {
    html += '<tr' + (i === highlightIdx ? ' class="hl"' : '') + '><td>' + (i + 1) + '</td><td>' +
            escapeHtml(r.name || '') + '</td><td>' +
            (S.ver === '2002' && r.score === 0 ? '' : isTime ? (r.score >= 356400 ? '' : [Math.floor(r.score/3600)%100,Math.floor(r.score%3600/60),r.score%60].map(function(n){return (n<10?'0':'')+n;}).join(':')) : r.score) + '</td>' +
            (S.ver === '2004' ? '<td>' + (r.score > 0 ? ((r.level || 0) > 10 ? 'ALL PASS' : String((r.level || 0) + 1).padStart(2, '0')) : '') + '</td>' : '') + '</tr>';
  });
  html += '</table>';
  if (askName) html += S.ver === '2004'
    ? '<label>CONGRATULATION<br>KEY IN YOUR NAME AND PRESS ENTER TO CONTINUE<br><input id="recName" maxlength="16" value=""></label>'
    : '<label>玩家姓名<br><input id="recName" maxlength="8" value="Player"></label>';
  html += '</div>';
  showModal(title, html, function () {
    if (askName) {
      var name = S.ver === '2004'
        ? $('recName').value.toUpperCase().replace(/[^A-Z ]/g, '').slice(0, 16)
        : (function (v) { /* 8 bytes 上限（全形2） */
            var out = '', bytes = 0;
            for (var ci2 = 0; ci2 < v.length; ci2++) {
              var w = v.charCodeAt(ci2) > 127 ? 2 : 1;
              if (bytes + w > 8) break;
              out += v[ci2]; bytes += w;
            }
            return out || 'Player';
          })($('recName').value);
      rec[highlightIdx].name = name;
      saveRecords(recordKey(), rec);
    }
    if (done) done();
  });
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (ch) {
    return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch];
  });
}
function finishWithRecord(score, isTime, done) {
  if (qualifies(score, isTime)) {
    var rec = loadRecords(recordKey(), isTime);
    var idx = 9;
    while (idx > 0 && (isTime ? score < rec[idx - 1].score : score > rec[idx - 1].score)) idx--;
    rec.splice(idx, 0, { name: S.ver === '2004' ? '' : 'Player', score: score, level: S.level });
    rec = rec.slice(0, 10);
    saveRecords(recordKey(), rec);
    if (S.ver !== '2003') playSound('record'); /* 2003完成音已播106 */
    showRecords(idx, true, score, isTime, done);
  } else if (done) done();
}

/* ---------- Modal ---------- */
var modalCb = null;
function showModal(title, bodyHtml, cb) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = bodyHtml;
  $('modalBack').hidden = false;
  $('modalOk').textContent = '確定';
  $('modalOk').disabled = false;
  modalCb = cb || null;
}
function closeModal() {
  $('modalBack').hidden = true;
  var cb = modalCb; modalCb = null;
  if (cb) cb();
}
function bindModalOk() { $('modalOk').addEventListener('click', closeModal); }
bindModalOk();
function showConfirm(title, msg, yesCb, noCb) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = escapeHtml(msg);
  $('modalBack').hidden = false;
  var btns = $('modalBtns');
  btns.innerHTML = '<button id="modalYes">是(Y)</button><button id="modalNo">否(N)</button>';
  $('modalYes').onclick = function () { btns.innerHTML = '<button id="modalOk">確定</button>'; bindModalOk(); $('modalBack').hidden = true; if (yesCb) yesCb(); };
  $('modalNo').onclick = function () { btns.innerHTML = '<button id="modalOk">確定</button>'; bindModalOk(); $('modalBack').hidden = true; if (noCb) noCb(); };
}
function showMsg(title, msg, cb) {
  showModal(title, escapeHtml(msg).replace(/\n/g, '<br>'), cb);
}

/* ---------- 開局 / 關卡 ---------- */
function startLevel() {
  S._gen = (S._gen || 0) + 1; /* 使舊局的畫線 setTimeout 失效（Step79） */
  S._autoTitleKey = null;
  if (!S.msgStart) S.msgStart = Date.now(); /* 2005 護眼字幕全域計時起點 */
  var c = cfg();
  S.color = (S.ver === '2003' || S.ver === '2002') ? (Math.floor(Math.random() * 5) + (S.color || 0) + 1) % 6 :
            S.ver === '2004' ? (Math.round(Math.random() * 5) + (S.color || 0) + 1) % 6 :
            S.ver === '2005' ? (Math.round(Math.random() * 6) + (S.color || 0) + 1) % 7 : rnd(c.colors);
  S.sel = null; S.hover = null; S.hint = null; S.hintOn = false;
  S.paused = false; S.busy = false; S.elapsed = 0;
  if (S.ver === '2005') {
    var mask = window.KawaiMasks2005[S.level];
    var count = mask.split('').filter(function (ch) { return ch === '1'; }).length;
    /* 圖示隨機排列對映類型（證據）；每種4張 */
    var perm = [];
    for (var i = 0; i < 100; i++) perm.push(i);
    for (var round = 0; round < 20; round++)
      for (i = 0; i < perm.length; i++) {
        var j = Math.floor(Math.random() * 99), t = perm[i]; perm[i] = perm[j]; perm[j] = t;
      }
    var deck = [];
    for (i = 0; i < count; i++) {
      var type = Math.floor(i / 4);
      deck.push({ icon: perm[type % 100], type: type });
    }
    S.board = emptyBoard();
    var k = 0;
    for (var r = 0; r < 13; r++) for (var col = 0; col < 18; col++)
      if (mask[r * 18 + col] === '1') S.board[r + 1][col + 1] = deck[k++];
    S.remain = count;
    S.timeLimit = Math.round((count * 34 / 15 - 340 / 3 + 60) * 1000);
    S.timeLeft = S.timeLimit;
    S.gravMode = GRAVITY_2005[rnd(10)];
    S.grad2005 = rnd(12);
    S.gravActive = false;
    shuffleUntilSolvable();
  } else if (S.ver === '2003' && S.mode2003 === 'load' && S.loadedBoard) {
    S.board = S.loadedBoard.map(function (row) {
      return row.map(function (t) { return t ? { icon: t.icon, type: t.type } : null; });
    });
    S.remain = 144;
  } else {
    fillPlayable(deck144());
    shuffleUntilSolvable();
  }
  if (S.ver === '2002') { S.timeLimit = 600000; S.timeLeft = 600000; }
  if (S.ver === '2004') {
    var base = [320 - 20 * S.level, 225 - 15 * S.level, 160 - 10 * S.level][S.diff];
    S.timeLimit = base * 1000; S.timeLeft = S.timeLimit;
    S.scrollDir04 = rnd(8);
    newChanceType(); /* 星星跨關保留，僅開新局/補給返回歸零 */
  }
  S.mode = 'playing';
  S.remain0 = S.remain;
  S.lastTick = Date.now();
  draw();
  saveGame();
}
function newChanceType() {
  /* 2004 機會牌：隨機類型，分布同牌組 */
  var d = deck144();
  var t = d[rnd(143)]; /* Int(Rnd*143)：icon41永不出現 */
  S.chanceType = t.type;
  S.chanceIcon = t.icon;
}
function newGame() {
  clearSave(); /* 主動開新局：舊殘局作廢（Step79） */
  S._gen = (S._gen || 0) + 1;
  S.started = true;
  startMusic();
  if (S.ver === '2003') { S.mode = 'title'; S.panel2003 = 0; draw(); return; } /* 回主目錄照原版流程 */
  if (S.ver === '2004') { choose2004(); return; }
  S.level = 0; S.score = 0;
  if (S.ver === '2002') { S.chances = 10; S.color = 0; }
  if (S.ver === '2005') { S.arrange = 1; S.hintItem = 1; S.mult = 1; }
  startLevel();
}
function choose2003() {
  var html = '<div class="choice-grid">' +
    '<button data-m="random">隨機牌面資料模式</button>' +
    '<button data-m="load">載入牌面資料模式</button></div>' +
    '<div class="modal-note">練習版11關，各關獨立選關，以完成時間競速（無分數、無時間上限）。</div>';
  showModal('KAWAI 連連看 2003 練習版', html, null);
  $('modalOk').textContent = '取消';
  Array.prototype.forEach.call($('modalBody').querySelectorAll('button'), function (btn) {
    btn.addEventListener('click', function () {
      S.mode2003 = btn.getAttribute('data-m');
      if (S.mode2003 === 'load') choose2003BoardNo();
      else choose2003Level();
    });
  });
}
function choose2003Level() {
  var html = '<div class="choice-grid">';
  LEVEL_NAMES_11.forEach(function (name, i) {
    html += '<button data-lv="' + i + '">第' + (i + 1) + '關 ' + name + '</button>';
  });
  html += '</div>';
  showModal('請選擇想要練習的關卡', html, null);
  $('modalOk').textContent = '取消';
  Array.prototype.forEach.call($('modalBody').querySelectorAll('button'), function (btn) {
    btn.addEventListener('click', function () {
      S.level = parseInt(btn.getAttribute('data-lv'), 10);
      $('modalBack').hidden = true; modalCb = null;
      $('modalOk').textContent = '確定';
      startLevel();
    });
  });
}
function choose2003BoardNo() {
  showModal('輸入資料筆數',
    '<div class="record-wrap"><label>請輸入想要的資料編號數 1-1000<br>' +
    '<input id="boardNo" type="text" value="' + (Math.floor(Math.random()*1000)+1) + '"></label></div>', null);
  $('modalOk').textContent = '載入';
  modalCb = function () {
    $('modalOk').textContent = '確定';
    var raw = $('boardNo').value.trim();
    if (raw === '') { draw(); return; }
    if (!/^\d+$/.test(raw)) { showMsg('錯誤', '輸入非數值', draw); return; }
    var no = parseInt(raw, 10);
    if (no < 1 || no > 1000) { showMsg('錯誤', '輸入數值超出範圍', draw); return; }
    S.boardNo = no;
    loadBoard2003(S.boardNo).then(function (board) {
      S.loadedBoard = board;
      choose2003Level();
    }).catch(function () {
      showMsg('Read Error', '檔案不存在', draw);
    });
  };
}
var boards2003Cache = null;
function loadBoard2003(no) {
  function parse(buf) {
    /* 每筆 1188 bytes = 11x18 格 x 6 bytes（有牌/圖示/類型） */
    var off = (no - 1) * 1188, board = [];
    for (var r = 0; r < 11; r++) {
      board.push([]);
      for (var col = 0; col < 18; col++) {
        var p = off + (r * 18 + col) * 6;
        var has = buf[p] | (buf[p + 1] << 8);
        var icon = buf[p + 2] | (buf[p + 3] << 8);
        var type = buf[p + 4] | (buf[p + 5] << 8);
        board[r].push(has ? { icon: icon, type: type } : null);
      }
    }
    return board;
  }
  if (boards2003Cache) return Promise.resolve(parse(boards2003Cache));
  var b64 = window.KawaiBoards2003;
  if (b64 && window.DecompressionStream) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer().then(function (ab) {
      boards2003Cache = new Uint8Array(ab);
      return parse(boards2003Cache);
    });
  }
  return Promise.reject(new Error('牌面資料庫未載入'));
}
function choose2004() {
  var html = '<div class="choice-grid">' +
    '<button data-d="0">弱<br>320秒起・資源8/8</button>' +
    '<button data-d="1">強<br>225秒起・資源5/5</button>' +
    '<button data-d="2">超強<br>160秒起・資源5/5</button></div>' +
    '<div class="modal-note">11關。消除補時，機會牌集滿3星進資源補充區。</div>';
  showModal('KAWAI 連連看 2004 困難度', html, null);
  $('modalOk').textContent = '取消';
  Array.prototype.forEach.call($('modalBody').querySelectorAll('button'), function (btn) {
    btn.addEventListener('click', function () {
      S.diff = parseInt(btn.getAttribute('data-d'), 10);
      $('modalBack').hidden = true; modalCb = null;
      $('modalOk').textContent = '確定';
      S.level = 0; S.score = 0;
      S.search = S.diff === 0 ? 8 : 5;
      S.shuffle = S.diff === 0 ? 8 : 5;
      startLevel();
    });
  });
}

/* ---------- 配對與各版規則 ---------- */
function onPair(a, b) {
  var A = S.board[a[0]][a[1]], B = S.board[b[0]][b[1]];
  var path = A.type === B.type ? findPath(a, b) : null;
  if (!path) {
    playSound(A.type === B.type && cfg().sounds.failNoPath ? 'failNoPath' : 'fail');
    S.sel = null; /* 手機版配對失敗清除選取，避免卡住感 */
    draw();
    return;
  }
  S.busy = true;
  if (S.ver === '2003') playSound('select'); /* 配對成功點擊102，畫線後104 */
  playSound('match');
  draw();
  drawPathLine(path);
  var genPair = S._gen || 0;
  setTimeout(function () {
    if (genPair !== (S._gen || 0) || S.mode !== 'playing') return; /* 已換局/切版，舊回呼不得刪新盤的牌（Step79） */
    S.board[a[0]][a[1]] = null;
    S.board[b[0]][b[1]] = null;
    S.sel = null;
    S.remain -= 2;
    if (S.hint && S.hintOn) { S.hint = null; S.hintOn = false; }
    else if (S.ver === '2005') S.hint = null;
    onMatched(A.type);
    if (!(S.ver === '2004' && S.stars >= 3)) applyGravity(currentGravity()); /* 進補給前不重力 */
    S.busy = false;
    draw();
    afterMatch();
  }, S.ver === '2005' ? 100 : (S.ver === '2004' ? 70 : (S.ver === '2003' ? 50 : 200)));
}
function onMatched(type) {
  if (S.ver === '2002') {
    S.score += 20;
  } else if (S.ver === '2004') {
    var mult = [1, 2, 3][S.diff];
    S.score += (S.diff + 1) * (S.level + 1) * mult;
    S.timeLeft = Math.min(S.timeLimit, S.timeLeft + [6000, 4000, 3000][S.diff]);
    if (type === S.chanceType) {
      S.stars++;
      if (S.stars >= 3) { /* 進補給區在 afterMatch 處理 */ }
    }
  } else if (S.ver === '2005') {
    S.score += (S.mult || 1) * 10;
  }
}
function afterMatch() {
  if (S.ver === '2004' && S.stars >= 3) { enterBonus(); return; } /* 補給優先於過關 */
  if (S.remain < 1) { onLevelClear(); return; }
  if (!findHint()) { onDeadEnd(); return; }
  if (S.ver === '2004') { newChanceType(); draw(); } /* 每消除一對重抽機會牌 */
  saveGame();
}
function onDeadEnd() {
  if (S.ver === '2002') {
    playSound('dead');
    S.chances--;
    if (S.chances < 0) {
      clearSave();
      S.mode = 'over';
      showMsg('殘局', '已無牌可消除，遊戲結束。', function () {
        finishWithRecord(S.score, false, toTitle);
      });
    } else {
      shuffleUntilSolvable(); draw(); saveGame(); /* 原版無提示窗直接重洗 */
    }
  } else if (S.ver === '2004') {
    if (S.shuffle > 0) {
      S.shuffle--;
      playSound('shuffle');
      shuffleUntilSolvable();
      newChanceType();
      draw(); saveGame(); /* 原版無提示窗立即繼續 */
    } else {
      playSound('fail');
      clearSave();
      S.mode = 'over';
      S.panel2004 = { type: 'fail', cause: 2, cb: function () { finishWithRecord(S.score, false, toTitle); } };
      draw();
    }
  } else { /* 2003/2005 自動換牌不扣資源 */
    if (S.ver === '2005') playSound('shuffle'); /* 2003殘局無音效 */
    shuffleUntilSolvable();
    draw(); saveGame();
  }
}
function onLevelClear() {
  clearSave(); /* 下一關 startLevel 會重新存檔 */
  S.mode = 'over';
  if (S.ver === '2002') {
    playSound('clear');
    var bonus = 600 - Math.floor(S.elapsed / 1000);
    S.chances++; /* 原版先關卡+1、機會+1再判定 */
    if (S.level >= 6) {
      S.score += bonus + S.chances * 50;
      showMsg('恭喜破關', '真是厲害!!恭喜完成所有關卡。\n剩餘時間及生命能量可以獲得 ' + bonus + ' 分\n累計總得分為 ' + S.score + ' 分',
        function () { finishWithRecord(S.score, false, toTitle); });
    } else {
      S.score += bonus;
      showMsg('成功', '過關成功，請進入第 ' + (S.level + 2) + ' 關。\n剩餘時間能量可以獲得 ' + bonus + ' 分',
        function () { S.level++; startLevel(); });
    }
  } else if (S.ver === '2003') {
    var sec = Math.floor(S.elapsed / 1000);
    S.panel2003 = S.mode2003 === 'load' ? 3 : (qualifies(sec, true) ? 1 : 2);
    playSound(S.panel2003 === 2 ? 'fail' : 'clear'); /* BA2=105, BA1/3=106 */
    draw();
    if (S.panel2003 === 1) finishWithRecord(sec, true, function () { draw(); });
  } else if (S.ver === '2004') {
    playSound('clear');
    var steps = Math.max(0, Math.ceil(S.timeLeft / 1000) - 1);
    S.score += steps * (S.diff + 1) * 2 * (S.level + 1) + (S.diff + 1) * (S.level + 1) * 50;
    if (S.level >= 10) {
      S.score += (S.diff + 1) * 5000 + (S.search + 1) * (S.diff + 1) * 100 +
                 (S.shuffle + 1) * (S.diff + 1) * 100;
      S.search = 0; S.shuffle = 0; S.level = 11;
      S.panel2004 = { type: 'allpass', cb: function () { finishWithRecord(S.score, false, toTitle); } };
    } else {
      S.panel2004 = { type: 'clear', cb: function () {
        S.search += 1; if (S.diff > 0) S.shuffle += 1; /* 點下一關才給資源 */
        S.level++; startLevel();
      } };
    }
    draw();
  } else { /* 2005 */
    if (S.level >= 16) {
      S.score += 20000 + S.arrange * 500 + S.hintItem * 500;
      S.arrange = 0; S.hintItem = 0;
      showMsg('', '恭喜完成所有關卡', function () {
        if (qualifies(S.score, false)) {
          playSound('clear');
          showMsg('新排名', '恭喜創下分數記錄！\n請登錄 Top 10 成績記錄！', function () {
            finishWithRecord(S.score, false, toTitle);
          });
        } else {
          playSound('timeout');
          showMsg('挑戰失敗', '可惜未創新成績而無法登錄！', toTitle);
        }
      });
    } else {
      playSound('clear');
      chanceDraw2005(function () { S.level++; S.mult = (S.mult || 1) + 1; startLevel(); });
    }
  }
}
function onTimeout() {
  clearSave();
  S.mode = 'over';
  if (S.ver === '2002') {
    playSound('timeout');
    var bonus = S.chances * 50;
    S.score += bonus;
    showMsg('殘局', '時間能量用盡，遊戲結束。\n剩餘生命能量可以獲得 ' + bonus + ' 分\n累計總得分為 ' + S.score + ' 分',
      function () { finishWithRecord(S.score, false, toTitle); });
  } else if (S.ver === '2004') {
    playSound('fail');
    S.panel2004 = { type: 'fail', cause: 1, cb: function () { finishWithRecord(S.score, false, toTitle); } };
    draw();
  } else if (S.ver === '2005') {
    playSound('timeout');
    showMsg('挑戰失敗', '時間用盡！挑戰失敗！', function () {
      var ask = function () {
        showConfirm('挑戰', '繼續挑戰第' + (S.level + 1) + '關？',
          function () { S.score = 0; S.arrange = 1; S.hintItem = 1; S.mult = 1; startLevel(); }, toTitle);
      };
      if (qualifies(S.score, false)) {
        playSound('clear');
        showMsg('新排名', '恭喜創下分數記錄！\n請登錄 Top 10 成績記錄！', function () {
          finishWithRecord(S.score, false, ask);
        });
      } else {
        playSound('timeout');
        showMsg('挑戰失敗', '可惜未創新成績而無法登錄！', ask);
      }
    });
  }
}
function toTitle() {
  clearSave();
  S._gen = (S._gen || 0) + 1;
  S._autoTitleKey = null;
  S.mode = 'title'; S.sel = null; S.hint = null; S.paused = false; S.panel2004 = null;
  draw();
}

/* ---------- 2004 補給區 ---------- */
function enterBonus() {
  playSound('star');
  var table = [[1,1,1,1,2,2,2,3,3,3],[1,1,1,1,1,1,2,2,2,3],[1,1,1,1,1,1,1,2,2,3]][S.diff];
  var picks = table[rnd(10)];
  var cards = [];
  for (var i = 0; i < 18; i++) cards.push(i);
  for (i = cards.length - 1; i > 0; i--) {
    var j = rnd(i + 1), t = cards[i]; cards[i] = cards[j]; cards[j] = t;
  }
  S.bonusPicks = picks;
  var html = '<div class="modal-note">集滿 3 顆星星！可點選 ' + picks + ' 次</div>' +
             '<div class="bonus-grid" id="bonusGrid">';
  cards.forEach(function (type, idx) {
    html += '<button data-type="' + type + '">？</button>';
  });
  html += '</div><div class="modal-note" id="bonusInfo"></div>';
  showModal('資源補充區', html, null);
  $('modalOk').textContent = '返回挑戰';
  $('modalOk').disabled = true;
  $('modalOk').style.display = 'none'; /* 選完等2秒自動返回，不可提前 */
  modalCb = function () {
    $('modalOk').disabled = false;
    $('modalOk').style.display = '';
    S.stars = 0;
    if (S.remain < 1) { onLevelClear(); return; }
    applyGravity(currentGravity()); /* 返回：先重力→免費洗牌→換機會牌 */
    shuffleUntilSolvable();
    newChanceType();
    S.mode = 'playing'; S.lastTick = Date.now();
    draw(); saveGame();
  };
  Array.prototype.forEach.call($('bonusGrid').querySelectorAll('button'), function (btn) {
    btn.addEventListener('click', function () {
      if (S.bonusPicks <= 0 || btn.disabled) return;
      var type = parseInt(btn.getAttribute('data-type'), 10);
      btn.disabled = true; btn.classList.add('open');
      playSound('select');
      var label;
      if (type <= 2) { S.timeLeft = Math.min(S.timeLimit, S.timeLeft + 10000); label = '時間+10秒'; }
      else if (type <= 4) { S.timeLeft = Math.min(S.timeLimit, S.timeLeft + 15000); label = '時間+15秒'; }
      else if (type === 5) { S.timeLeft = Math.min(S.timeLimit, S.timeLeft + 20000); label = '時間+20秒'; }
      else if (type <= 11) { var n = [1,1,1,2,2,3][type - 6]; S.shuffle += n; label = '重整+' + n; }
      else { var m = [1,1,1,2,2,3][type - 12]; S.search += m; label = '搜尋+' + m; }
      btn.textContent = label;
      S.bonusPicks--;
      $('bonusInfo').textContent = '剩餘點選 ' + S.bonusPicks + ' 次　搜尋 ' + S.search + '　重整 ' + S.shuffle;
      if (S.bonusPicks <= 0) {
        $('modalOk').disabled = false;
        var bonusCb = modalCb;
        setTimeout(function () {
          if (!$('modalBack').hidden && modalCb === bonusCb && S.mode === 'bonus') closeModal();
        }, 2000);
      }
    });
  });
  S.mode = 'bonus';
}

/* ---------- 2005 幸運大放送 ---------- */
function chanceDraw2005(done) {
  var cats = [
    { name: '牌重整機會', values: [0,1,2,3,4,5], apply: function (v) { S.arrange += v; return '+' + v; } },
    { name: '提示牌機會', values: [0,1,2,3,4,5], apply: function (v) { S.hintItem += v; return '+' + v; } },
    { name: '加分機會', values: [0,100,200,300,400,500],
      apply: function (v) { var p = v * (S.mult || 1); S.score += p; return '+' + p + '分'; } }
  ];
  var picked = 0;
  var html = '<div class="modal-note">恭喜您通過此關，您可以從以下的機會中各點選一張幸運卡片，祝您好運！</div>';
  cats.forEach(function (cat, ci) {
    var vals = cat.values.slice();
    for (var rd = 0; rd < 20; rd++) for (var i = 0; i < 6; i++) {
      var j = rnd(6), t = vals[i]; vals[i] = vals[j]; vals[j] = t;
    }
    html += '<div class="modal-note">' + cat.name + '</div><div class="bonus-grid" data-cat="' + ci + '">';
    vals.forEach(function (v) { html += '<button data-v="' + v + '">※選我※</button>'; });
    html += '</div>';
  });
  showModal('幸運大放送', html, null);
  $('modalOk').disabled = true;
  modalCb = function () { $('modalOk').disabled = false; done(); };
  Array.prototype.forEach.call($('modalBody').querySelectorAll('.bonus-grid'), function (grid) {
    var ci = parseInt(grid.getAttribute('data-cat'), 10);
    Array.prototype.forEach.call(grid.querySelectorAll('button'), function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        var v = parseInt(btn.getAttribute('data-v'), 10);
        var label = cats[ci].apply(v);
        Array.prototype.forEach.call(grid.querySelectorAll('button'), function (b) {
          b.disabled = true;
          var bv = parseInt(b.getAttribute('data-v'), 10);
          b.textContent = bv === 0 ? '銘謝惠顧' : (ci === 2 ? '+' + bv * (S.mult || 1) + '分' : '+' + bv);
        });
        btn.classList.add('open');
        btn.style.background = ['#ff0000', '#00c000', '#ff00ff'][ci];
        btn.style.color = '#fff';
        playSound(v > 0 ? 'button' : 'fail');
        picked++;
        if (picked >= 3) $('modalOk').disabled = false;
      });
    });
  });
}


function option2005() {
  var html = '<div class="modal-note">背景</div><div class="choice-grid">' +
    '<button data-o="bg1">有背景顏色' + (S.bg2005 === false ? '' : ' ✓') + '</button>' +
    '<button data-o="bg0">無背景顏色' + (S.bg2005 === false ? ' ✓' : '') + '</button></div>' +
    '<div class="modal-note">聲音</div><div class="choice-grid">' +
    '<button data-o="music">背景音樂播放' + (S.musicOn ? ' ✓' : '') + '</button>' +
    '<button data-o="sound">音效播放' + (S.soundOn ? ' ✓' : '') + '</button></div>' +
    '<div class="modal-note">所有的選項功能改變，只有在返回主畫面後才會真正變更。</div>';
  showModal('功能設定', html, null);
  Array.prototype.forEach.call($('modalBody').querySelectorAll('button'), function (btn) {
    btn.addEventListener('click', function () {
      var o = btn.getAttribute('data-o');
      if (o === 'bg1') S.bg2005 = true;
      else if (o === 'bg0') S.bg2005 = false;
      else if (o === 'music') { S.musicOn = !S.musicOn; if (S.musicOn) startMusic(); else stopMusic(); }
      else if (o === 'sound') S.soundOn = !S.soundOn;
      refreshRail(); option2005();
    });
  });
}
/* ---------- 主畫面按鈕熱區（2003/2004/2005） ---------- */
function titleZones() {
  var zones = [];
  if (S.ver === '2003' && S.mode === 'title') {
    var acts = [
      function () { S.mode2003 = 'random'; S.mode = 'select2003'; draw(); },
      function () { S.mode2003 = 'load'; S.loadedBoard = null; S.mode = 'select2003'; draw(); },
      function () { S.mode = 'rule2003'; draw(); },
      function () { S.mode = 'author2003'; draw(); }
    ];
    acts.forEach(function (fn, i) {
      zones.push({ x: 416, y: 245 + i * 60, w: 250, h: 40, action: fn });
    });
  } else if (S.ver === '2003' && (S.mode === 'rule2003' || S.mode === 'author2003')) {
    zones.push({ x: 726, y: 35, w: 40, h: 30, action: function () { S.mode = 'title'; draw(); } });
    if (S.mode === 'author2003')
      zones.push({ x: 251, y: 475, w: 300, h: 50, action: function () {
        window.open('http://myweb.hinet.net/home4/cps-chen/', '_blank'); } });
  } else if (S.ver === '2003' && S.mode === 'select2003') {
    zones.push({ x: 726, y: 35, w: 40, h: 30, action: function () { S.mode = 'title'; draw(); } });
    if (S.mode2003 === 'load')
      zones.push({ x: 386, y: 52, w: 35, h: 35, action: choose2003BoardNo });
    LEVEL_NAMES_11.forEach(function (name, i) {
      zones.push({ x: 96, y: 85 + i * 40, w: 250, h: 35, action: function () {
        if (S.mode2003 === 'load' && !S.loadedBoard) return;
        S.level = i; startLevel();
      }});
      if (S.mode2003 === 'random')
        zones.push({ x: 366, y: 85 + i * 40, w: 35, h: 35, action: function () {
          S.level = i; showRecords(-1, false, 0, true);
        }});
    });
  } else if (S.ver === '2004' && S.mode === 'title') {
    /* 證據初始化表 var_10：選單 130x30 @(495,206+i*30)；難度 24x24 @(260+i*65,169)；
       音樂/音效 24x24 @(495/565,411)；功能跳躍表 Proc_0_38 */
    var acts4 = [
      function () { S.overlay2004 = 0; S.level = 0; S.score = 0; S.stars = 0; S.color = 0; S.search = S.diff === 0 ? 8 : 5; S.shuffle = S.diff === 0 ? 8 : 5; startLevel(); },
      function () { S.overlay2004 = 0; showRecords(-1, false, 0, false); },
      function () { S.overlay2004 = 2; draw(); },
      function () { S.overlay2004 = 3; draw(); },
      function () { S.overlay2004 = 0; draw(); window.open('http://myweb.hinet.net/home4/cps-chen/', '_blank'); },
      function () { showMsg('結束離開', '關閉這個分頁即可離開遊戲。'); }
    ];
    acts4.forEach(function (fn, i) {
      zones.push({ x: 495, y: 206 + i * 30, w: 130, h: 30, action: fn });
    });
    [0, 1, 2].forEach(function (d) {
      zones.push({ x: 260 + d * 65, y: 169, w: 24, h: 24, action: function () { S.diff = d; draw(); } });
    });
    zones.push({ x: 495, y: 411, w: 24, h: 24, action: function () { $('mMusic').click(); draw(); } });
    zones.push({ x: 565, y: 411, w: 24, h: 24, action: function () { $('mSound').click(); draw(); } });
  } else if (S.ver === '2005' && S.mode === 'title') {
    var acts5 = [
      function () { newGame(); },
      function () { showRecords(-1, false, 0, false); },
      function () { showMsg('功能設定', '背景音樂：' + (S.musicOn ? '開' : '關') +
        '\n音效：' + (S.soundOn ? '開' : '關') + '\n（用右邊音樂/音效按鈕切換）'); },
      function () { showModal('遊戲說明', '<img src="image/v03_rule.gif" alt="遊戲說明">'); },
      function () { showMsg('製作團隊', 'KAWAI連連看2005  v1.00\n本程式為自由使用軟體(Freeware)\n製作群：   2005.02.19\n陳一進 (程式設計)\n希望本軟體可以為您帶來歡樂。\n陳暐霖 (程式測試)\n目前就讀小學一年級\n陳玟達 (程式測試)\n目前就讀幼稚園中班\nhttp://myweb.hinet.net/home4/cps-chen/'); },
      function () { showMsg('結束離開', '關閉這個分頁即可離開遊戲。'); }
    ];
    acts5.forEach(function (fn, i) {
      zones.push({ x: 355, y: 200 + i * 29, w: 100, h: 29, action: fn });
    });
  }
  return zones;
}

/* ---------- 輸入 ---------- */
function canvasPoint(e) {
  var rect = canvas.getBoundingClientRect();
  var sc = Math.min(rect.width / W, rect.height / H);
  var ox = rect.left + (rect.width - W * sc) / 2;
  var oy = rect.top + (rect.height - H * sc) / 2;
  return { x: (e.clientX - ox) / sc, y: (e.clientY - oy) / sc };
}
function eventCell(e) {
  var pt = canvasPoint(e);
  var x = pt.x, y = pt.y;
  if (isPortrait() && S.portraitGrid) {
    var g = S.portraitGrid, cc = cfg();
    var rr = Math.floor((x - g.ox) / g.tsx - 0.5) + g.rMin;
    var cl = Math.floor((y - g.oy) / g.tsy - 0.5) + g.cMin;
    if (rr < 1 || cl < 1 || rr >= cc.rows - 1 || cl >= cc.cols - 1) return null;
    return [rr, cl];
  }
  var c = cfg();
  var t = coreTransform();
  x = (x - t.tx) / t.sc; y = (y - t.ty) / t.sc;
  var col = Math.floor((x - c.ox) / c.tw);
  var r = Math.floor((y - c.oy) / c.th);
  if (r < 1 || col < 1 || r >= c.rows - 1 || col >= c.cols - 1) return null;
  return [r, col];
}
canvas.addEventListener('pointerdown', function (e) {
  if (S.mode === 'playing' && S.hudBtns) {
    var hp = canvasPoint(e);
    for (var hi = 0; hi < S.hudBtns.length; hi++) {
      var hb = S.hudBtns[hi];
      if (hp.x >= hb.x && hp.x <= hb.x + hb.w && hp.y >= hb.y && hp.y <= hb.y + hb.h) {
        $(hb.label === '暫停' ? 'tPause' : hb.label === '重整' ? 'tShuffle' : 'tSearch').click();
        return;
      }
    }
  }
  /* Step79：以下 2005 頂欄 / 2004 四區 / 2003 返回是電腦版 800x600
     座標的熱區，手機版畫面沒有畫這些按鈕、座標系也不同（tx=2*clientX），
     橫版時直接壓在棋盤第一列牌上：點第一列上緣就誤觸離開→立刻新局、
     或重整/搜尋/暫停。手機版功能走右側 HUD 與漢堡選單，舊熱區停用。 */
  if (false && S.ver === '2005') {
    var rect4 = canvas.getBoundingClientRect();
    var tx = (e.clientX - rect4.left) * W / rect4.width;
    var ty = (e.clientY - rect4.top) * H / rect4.height;
    if (ty >= 6 && ty < 23 && e.button === 0) {
      if (tx >= 532 && tx < 558) { $('tPause').click(); return; }
      if (tx >= 592 && tx < 618 && S.arrange > 0) { $('tShuffle').click(); return; }
      if (tx >= 652 && tx < 678 && S.hintItem > 0) { $('tSearch').click(); return; }
      if (tx >= 712 && tx < 738) { return; } /* 最小化：瀏覽器補償無反應 */
      if (tx >= 747 && tx < 773) { toTitle(); return; }
    }
  }

  S.started = true;
  if (S.musicOn && window.KawaiMusic && !KawaiMusic.playing && !cfg().musicMp3) startMusic();
  if (S.ver === '2004' && S.panel2004) {
    if (e.button !== 0) return;
    var pr = canvas.getBoundingClientRect();
    var px = (e.clientX - pr.left) * W / pr.width, py = (e.clientY - pr.top) * H / pr.height;
    if (px > 240 && px < 560 && py > 200 && py < 400) {
      playSound('select');
      var cb04 = S.panel2004.cb; S.panel2004 = null;
      if (cb04) cb04(); else draw();
    }
    return;
  }
  if (false && S.ver === '2004' && S.mode === 'playing' && !S.paused && e.button === 0) {
    var br = canvas.getBoundingClientRect();
    var bx = (e.clientX - br.left) * W / br.width, by = (e.clientY - br.top) * H / br.height;
    if (by > 10 && by <= 60) {
      if (bx > 500 && bx <= 550) { playSound('select'); $('tShuffle').click(); return; }
      if (bx > 555 && bx <= 605) { playSound('select'); $('tSearch').click(); return; }
      if (bx > 610 && bx <= 660) { playSound('select'); $('tPause').click(); return; }
      if (bx > 740 && bx <= 790) { playSound('select'); toTitle(); return; }
    }
  }
  if (S.mode === 'title' || S.mode === 'select2003' || S.mode === 'rule2003' || S.mode === 'author2003') {
    if (e.button !== 0) return; /* 主選單僅左鍵 */
    var rect2 = canvas.getBoundingClientRect();
    var mx = (e.clientX - rect2.left) * W / rect2.width;
    var my = (e.clientY - rect2.top) * H / rect2.height;
    var zones = titleZones();
    for (var zi = 0; zi < zones.length; zi++) {
      var z = zones[zi];
      if (mx >= z.x && mx <= z.x + z.w && my >= z.y && my <= z.y + z.h) {
        if (S.ver !== '2005') playSound('select');
        z.action();
        break;
      }
    }
    return;
  }
  if (false && S.ver === '2003' && (S.mode === 'playing' || S.mode === 'over') && e.button === 0) {
    var rr = canvas.getBoundingClientRect();
    var rx = (e.clientX - rr.left) * W / rr.width, ry = (e.clientY - rr.top) * H / rr.height;
    if (rx >= 726 && rx < 766 && ry >= 35 && ry < 65) {
      playSound('select'); S.panel2003 = 0; S.mode = 'select2003'; draw(); return;
    }
  }
  if (S.mode !== 'playing' || S.busy) return;
  if (S.paused) { if (e.button === 0) resumePause(); return; }
  if (e.button !== 0) { if (S.ver === '2003') { S.sel = null; playSound('cancel'); draw(); } else cancelSelect(); return; }
  var cell = eventCell(e);
  if (!cell || !S.board[cell[0]][cell[1]]) return; /* 點空格保留選取（四版證據） */
  if (S.sel && S.sel[0] === cell[0] && S.sel[1] === cell[1]) { if (S.ver === '2005') { S.sel = null; draw(); } return; } /* 點同格保留選取 */
  if (!S.sel) {
    S.sel = cell;
    playSound('select');
    draw();
  } else {
    var a = S.sel;
    onPair(a, cell);
  }
});
canvas.addEventListener('pointermove', function (e) {
  var rct = canvas.getBoundingClientRect();
  S.mouseX = (e.clientX - rct.left) / rct.width * 800;
  S.mouseY = (e.clientY - rct.top) / rct.height * 600;
  if (S.mode !== 'playing') { draw(); return; } /* 主畫面 hover 變亮需要重繪 */
  if (e.pointerType === 'touch') return; /* 觸控無 hover，拖動不重繪（Step79 降 CPU） */
  var cell = eventCell(e);
  var changed = JSON.stringify(cell) !== JSON.stringify(S.hover);
  S.hover = cell;
  if (changed && !S.busy) draw();
});
canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
function cancelSelect() {
  if (S.sel) { S.sel = null; playSound('cancel'); draw(); }
}
function resumePause() {
  S.paused = false;
  saveGame();
  if (S.musicOn) startMusic();
  if (S.ver === '2004') playSound('select'); /* 手機版暫停恢復不洗牌不扣資源 */
  S.lastTick = Date.now();
  draw();
}

/* ---------- 計時 ---------- */
setInterval(function () {
  /* Step79：說明/記錄等 modal 開著時凍結計時，不在 modal 後面時間到 */
  if (document.hidden || S.mode !== 'playing' || S.paused || !$('modalBack').hidden ||
      (S.busy && S.ver !== '2003' && S.ver !== '2002')) { S.lastTick = Date.now(); return; }
  var now = Date.now(), dt = now - S.lastTick;
  S.lastTick = now;
  /* Step79：dt 截斷（HTML 補償）。原版四版皆以 tick 差計時
     （2002/2003/2005 GetTickCount 差、2004 DirectX tick 差，exe 證據
     見 README Step79），且無任何自動重開路徑；瀏覽器背景節流/裝置
     睡眠/系統卡頓造成的 >1 秒跳躍不全額扣時，避免畫面時間還沒到
     就瞬間 timeout，與 Step63 切背景凍結計時一致。 */
  if (dt < 0) dt = 0;
  if (dt > 1000) dt = 1000;
  if (!S._lastSave || now - S._lastSave > 1000) saveGame();
  S.elapsed += dt;
  if (S.ver === '2003') { draw(); return; }
  S.timeLeft -= dt;
  if (S.ver === '2005' && !S.gravActive) {
    /* 重整模式啟動門檻：第4-10關經過1/4、第11關起1/2（證據） */
    var frac = S.level >= 10 ? 0.5 : (S.level >= 3 ? 0.75 : 2);
    if (S.elapsed > S.timeLimit * frac) {
      S.gravActive = true; S.sel = null;
      applyGravity(currentGravity());
      if (S.remain >= 1 && !findHint()) onDeadEnd();
      draw();
    }
  }
  if (S.timeLeft <= 0) { S.timeLeft = 0; draw(); onTimeout(); return; }
  draw();
}, 100);

/* ---------- 按鈕 ---------- */
function refreshRail() {
  var v = S.ver;
  $('tSearch').hidden = !(v === '2004' || v === '2005');
  $('tShuffle').hidden = !(v === '2004' || v === '2005');
  $('tPause').hidden = false;
  $('tSearch').textContent = v === '2005' ? '提示' : '搜尋';
  $('mMusic').classList.toggle('on', S.musicOn);
  $('mSound').classList.toggle('on', S.soundOn);
  Array.prototype.forEach.call(document.querySelectorAll('.ver'), function (b) {
    b.classList.toggle('on', b.getAttribute('data-ver') === v);
  });
}
Array.prototype.forEach.call(document.querySelectorAll('.ver'), function (btn) {
  btn.addEventListener('click', function () {
    var v = btn.getAttribute('data-ver');
    if (v === S.ver) return;
    if (!S._perVer) S._perVer = {};
    if (S.mode === 'playing' && S.board) S._perVer[S.ver] = snapshotState();
    S.ver = v;
    S._gen = (S._gen || 0) + 1;
    S._autoTitleKey = null;
    S.sel = null; S.hint = null; S.hintOn = false; S.paused = false; S.busy = false;
    var saved = S._perVer[v];
    if (saved && saved.board && saved.mode === 'playing') { Object.assign(S, saved); S.mode = 'playing'; S.lastTick = Date.now(); }
    else { S.mode = 'title'; S.board = null; S.score = 0; S.level = 0; }
    spriteCache = {};
    refreshRail();
    switchMusicForVersion();
    draw();
    if (S.mode === 'playing') saveGame(); else clearSave();
  });
});
$('tNew').addEventListener('click', function () {
  /* Step79：有進度時先確認，防誤點選單按鈕整局重開 */
  if (hasProgress()) showConfirm('新局', '目前這一場還沒結束，確定要開新局嗎？', newGame, function () { draw(); });
  else newGame();
});
$('tCancel').addEventListener('click', cancelSelect);
$('tQuit').addEventListener('click', function () {
  if (S.mode !== 'playing' && S.mode !== 'bonus') return;
  if (hasProgress()) showConfirm('放棄', '目前這一場還沒結束，確定要放棄嗎？', toTitle, function () { draw(); });
  else toTitle();
});
$('tFull').addEventListener('click', function () {
  var el = $('app');
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  var p = el.requestFullscreen && el.requestFullscreen();
  if (p && p.then) p.then(function () {
    if (screen.orientation && screen.orientation.lock)
      screen.orientation.lock('landscape').catch(function(){});
  }).catch(function(){});
});
$('mMusic').addEventListener('click', function () {
  S.musicOn = !S.musicOn; S.started = true;
  if (S.musicOn) startMusic(); else stopMusic();
  refreshRail();
});
$('mSound').addEventListener('click', function () {
  if (S.ver === '2004' && S.soundOn) playSound('select'); /* 先播再關；關→開不播 */
  S.soundOn = !S.soundOn;
  refreshRail();
  if (S.ver !== '2004' && S.soundOn) playSound('select');
});
$('tSearch').addEventListener('click', function () {
  if (S.mode !== 'playing' || S.busy || S.paused) return;
  if (S.ver === '2004') {
    if (S.hintOn || S.search <= 0) return;
    var hint = findHint();
    if (!hint) return;
    S.search--; S.hint = hint; S.hintOn = true; S.sel = null;
    playSound('search');
  } else if (S.ver === '2005') {
    if (S.hintItem <= 0 || S.hintOn) return;
    var h2 = findHint();
    if (!h2) return;
    S.hintItem--; S.hint = h2; S.hintOn = true; S.sel = null;
    S.elapsed -= 2500; S.timeLeft += 2500;
    playSound('button');
  }
  draw(); saveGame();
});
$('tShuffle').addEventListener('click', function () {
  if (S.mode !== 'playing' || S.busy || S.paused) return;
  if (S.ver === '2004') {
    if (S.shuffle <= 0) return;
    S.shuffle--;
    playSound('shuffle');
    shuffleUntilSolvable(); /* 不清選取/搜尋高亮 */
  } else if (S.ver === '2005') {
    if (S.arrange <= 0) return;
    shuffleUntilSolvable(); /* 播307，保留選取/提示 */
    S.arrange--;
    S.elapsed -= 2500; S.timeLeft += 2500;
  }
  draw(); saveGame();
});
$('tPause').addEventListener('click', function () {
  if (S.mode !== 'playing' || S.busy) return;
  if (S.paused) { resumePause(); return; }
  
  /* 手機版暫停不洗牌不扣重整/分數（2004/2005一致，偏離原版，chang要求） */
  S.paused = true; stopMusic();
  draw(); saveGame();
});
$('mRecord').addEventListener('click', function () {
  showRecords(-1, false, 0, S.ver === '2003');
});
$('mExplain').addEventListener('click', function () {
  var src = { '2002':'image/v02_explain.gif', '2003':'image/v03_rule.gif',
              '2004':'image/v04_explain.png', '2005':'image/v03_rule.gif' }[S.ver];
  showModal('遊戲說明', '<img src="' + src + '" alt="遊戲說明">');
});
$('mAuthor').addEventListener('click', function () {
  if (S.ver === '2002') showModal('作者', '<img src="image/v02_author.jpg" alt="作者">');
  else if (S.ver === '2003') showModal('關於製作', '<img src="image/v03_author.gif" alt="關於製作">');
  else if (S.ver === '2004') showModal('遊戲製作', '<img src="image/v04_author.png" alt="遊戲製作">');
  else showMsg('製作團隊', 'KAWAI連連看2005  v1.00\n本程式為自由使用軟體(Freeware)\n製作群：   2005.02.19\n陳一進 (程式設計)\n希望本軟體可以為您帶來歡樂。\n陳暐霖 (程式測試)\n目前就讀小學一年級\n陳玟達 (程式測試)\n目前就讀幼稚園中班\nhttp://myweb.hinet.net/home4/cps-chen/');
});
document.addEventListener('pointerdown', function () {
  if (!S.started) { S.started = true; if (S.musicOn) startMusic(); }
}, { once: false });

refreshRail();
/* Step79：先還原殘局再第一次 draw。手機版 draw 在 title 會自動開新局
   並覆寫存檔，若先 draw 再 restore，讀到的已經是新的一場。 */
if (!restoreSave()) draw();
document.addEventListener('visibilitychange',function(){if(document.hidden){saveGame();stopMusic();for(var k in audioCache){try{audioCache[k].pause();}catch(e){}}S.lastTick=Date.now();}else{S.lastTick=Date.now();if(S.started&&S.musicOn&&!S.paused)startMusic();}});
window.addEventListener('pagehide',function(){saveGame();stopMusic();});
window.addEventListener('beforeunload',function(){saveGame();stopMusic();});
document.addEventListener('visibilitychange',function(){if(!document.hidden)draw();});
window.addEventListener('focus',function(){draw();});
window.addEventListener('resize',function(){draw();});
/* Step79：按鈕點擊後釋放 focus，空白鍵/Enter 不會重觸發新局/放棄 */
document.addEventListener('click',function(e){
  if(e.target&&e.target.tagName==='BUTTON'&&e.target.blur)e.target.blur();
});
document.addEventListener('keydown',function(e){
  if((e.key===' '||e.key==='Enter')&&e.target&&e.target.tagName==='BUTTON'&&S.mode==='playing')e.preventDefault();
});
window.__saveGame=saveGame; /* 切換手機/電腦版前存檔（index.html 呼叫） */

})();

document.getElementById('hamburger').addEventListener('click',function(){document.body.classList.toggle('menu-open');});

document.querySelectorAll('#railLeft button,#railRight button').forEach(function(b){
  b.addEventListener('click',function(){document.body.classList.remove('menu-open');});
});
(function(){var L=document.getElementById('railLeft'),R=document.getElementById('railRight');
while(R.firstChild)L.appendChild(R.firstChild);R.style.display='none';})();
