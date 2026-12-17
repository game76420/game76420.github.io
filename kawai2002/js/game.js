/* Kawai 連連看 2002 (Kawai2002.exe v1.02) HTML 重製 Step1
   所有邏輯依 exe 反編譯證據（VB5 Native Code，ASPack 脫殼後靜態解析，未執行原版）。
   函式位址對照見 README.txt。推定/HTML 補償處均有標註。 */
(function () {
  'use strict';

  /* ===== 常數（證據） ===== */
  var COLS = 18, ROWS = 11;            // 棋盤含邊界 18x11，可玩 16x9 (Proc_0_1_4A8730)
  var TILE_W = 40, TILE_H = 50;        // 牌格 40x50 (Pic_Show_MouseDown)
  var OFF_X = 24, OFF_Y = 6;           // 棋盤原點 (Proc_0_0_4A7D00: (768-720)/2, (550-550)/2+6)
  var VIEW_W = 768, VIEW_H = 550;      // Pic_Show 尺寸 (Proc_0_0_4A7D00)
  var TIME_LIMIT = 600;                // 每關 600 秒 (Proc_0_19_4B02E0: var_C0=600)
  var START_LIVES = 10;                // 殘局機會初始 10 (Proc_0_19_4B02E0: var_86=10)
  var LEVELS = 7;                      // 7 關 / 7 張背景 Pic_Level(0..6) (Proc_0_21_4B0AF0)

  /* ===== 連線判定（Proc_0_14_4AE7C0 分派，Proc_0_15/16/17/18 搜尋順序） =====
     原版手法：路徑經過格中有牌格數恰為 2（只有起訖兩牌）才通暢。
     以下以「中間格全空」等價實作，搜尋順序與原版相同，畫線位置一致。 */
  function segClear(board, x1, y1, x2, y2, ax, ay, bx, by) {
    var dx = Math.sign(x2 - x1), dy = Math.sign(y2 - y1), x = x1, y = y1;
    while (true) {
      if (!(x === ax && y === ay) && !(x === bx && y === by) && board[y][x]) return false;
      if (x === x2 && y === y2) return true;
      x += dx; y += dy;
    }
  }
  function pathClear(board, pts) {
    var a = pts[0], b = pts[pts.length - 1];
    for (var i = 0; i < pts.length - 1; i++)
      if (!segClear(board, pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], a[0], a[1], b[0], b[1])) return false;
    return true;
  }
  function findPath(board, x1, y1, x2, y2) {
    var i, pts;
    if (x1 === x2 && y1 === y2) return null;
    if (x1 === x2) { /* Proc_0_15_4AE890 同欄：直線 -> 繞左 -> 繞右 */
      pts = [[x1,y1],[x2,y2]];
      if (pathClear(board, pts)) return pts;
      for (i = x1 - 1; i >= 0; i--) { pts = [[x1,y1],[i,y1],[i,y2],[x2,y2]]; if (pathClear(board, pts)) return pts; }
      for (i = x1 + 1; i < COLS; i++) { pts = [[x1,y1],[i,y1],[i,y2],[x2,y2]]; if (pathClear(board, pts)) return pts; }
      return null;
    }
    if (y1 === y2) { /* Proc_0_16_4AEC10 同列：直線 -> 繞上 -> 繞下 */
      pts = [[x1,y1],[x2,y2]];
      if (pathClear(board, pts)) return pts;
      for (i = y1 - 1; i >= 0; i--) { pts = [[x1,y1],[x1,i],[x2,i],[x2,y2]]; if (pathClear(board, pts)) return pts; }
      for (i = y1 + 1; i < ROWS; i++) { pts = [[x1,y1],[x1,i],[x2,i],[x2,y2]]; if (pathClear(board, pts)) return pts; }
      return null;
    }
    /* Proc_0_17_4AEF60 / Proc_0_18_4AF920 一般情況（正規化 x1<x2） */
    var flip = false;
    if (x1 > x2) { var tx=x1,ty=y1; x1=x2; y1=y2; x2=tx; y2=ty; flip = true; }
    function done(p) { return flip ? p.slice().reverse() : p; }
    pts = [[x1,y1],[x2,y1],[x2,y2]]; if (pathClear(board, pts)) return done(pts);   // 一轉折 L1
    pts = [[x1,y1],[x1,y2],[x2,y2]]; if (pathClear(board, pts)) return done(pts);   // 一轉折 L2
    for (i = x1 + 1; i < x2; i++) { pts = [[x1,y1],[i,y1],[i,y2],[x2,y2]]; if (pathClear(board, pts)) return done(pts); } // 中間欄
    var yLo = Math.min(y1,y2), yHi = Math.max(y1,y2), yDir = y1 < y2 ? 1 : -1;
    for (i = y1 + yDir; i !== y2; i += yDir) { pts = [[x1,y1],[x1,i],[x2,i],[x2,y2]]; if (pathClear(board, pts)) return done(pts); } // 中間列
    for (i = yLo - 1; i >= 0; i--) { pts = [[x1,y1],[x1,i],[x2,i],[x2,y2]]; if (pathClear(board, pts)) return done(pts); }          // 上方通道
    for (i = yHi + 1; i < ROWS; i++) { pts = [[x1,y1],[x1,i],[x2,i],[x2,y2]]; if (pathClear(board, pts)) return done(pts); }        // 下方通道
    for (i = x1 - 1; i >= 0; i--) { pts = [[x1,y1],[i,y1],[i,y2],[x2,y2]]; if (pathClear(board, pts)) return done(pts); }          // 左方通道
    for (i = x2 + 1; i < COLS; i++) { pts = [[x1,y1],[i,y1],[i,y2],[x2,y2]]; if (pathClear(board, pts)) return done(pts); }        // 右方通道
    return null;
  }
  /* Proc_0_13_4AE590：全盤搜尋是否存在可消除配對 */
  function hasMove(board) {
    var cells = [];
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++)
      if (board[y][x]) cells.push([x, y, board[y][x].type]);
    for (var i = 0; i < cells.length; i++)
      for (var j = i + 1; j < cells.length; j++)
        if (cells[i][2] === cells[j][2] &&
            findPath(board, cells[i][0], cells[i][1], cells[j][0], cells[j][1])) return true;
    return false;
  }

  /* ===== 消除後重整（Proc_0_4..9，依關卡 Proc_0_20_4B0720 跳躍表） =====
     第1關(索引0)無重整；索引1往上、2往下、3往左、4往右、
     5左右半部往兩側、6左右半部往中央。 */
  function compactLine(board, coords) {
    var tiles = coords.map(function (c) { return board[c[1]][c[0]]; }).filter(Boolean);
    coords.forEach(function (c, i) { board[c[1]][c[0]] = tiles[i] || null; });
  }
  function applyGravity(board, level) {
    var x, y, coords;
    if (level === 1 || level === 2) {
      for (x = 1; x <= 16; x++) {
        coords = []; for (y = 1; y <= 9; y++) coords.push([x, y]);
        if (level === 2) coords.reverse();
        compactLine(board, coords);
      }
    } else if (level === 3 || level === 4) {
      for (y = 1; y <= 9; y++) {
        coords = []; for (x = 1; x <= 16; x++) coords.push([x, y]);
        if (level === 4) coords.reverse();
        compactLine(board, coords);
      }
    } else if (level === 5 || level === 6) {
      for (y = 1; y <= 9; y++) {
        var left = [], right = [];
        for (x = 1; x <= 8; x++) left.push([x, y]);
        for (x = 9; x <= 16; x++) right.push([x, y]);
        if (level === 5) { compactLine(board, left); compactLine(board, right.reverse()); }   // 往兩側
        else { compactLine(board, left.reverse()); compactLine(board, right); }               // 往中央
      }
    }
  }

  /* Proc_0_3_4A90C0 洗牌：收集有牌格，80 輪每位置與隨機位置交換，再填回原位置 */
  function shuffleBoard(board, rnd) {
    rnd = rnd || Math.random;
    var pos = [], tiles = [];
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++)
      if (board[y][x]) { pos.push([x, y]); tiles.push(board[y][x]); }
    for (var round = 0; round < 80; round++)
      for (var i = 0; i < tiles.length; i++) {
        var j = Math.floor(rnd() * tiles.length), t = tiles[i]; tiles[i] = tiles[j]; tiles[j] = t;
      }
    pos.forEach(function (c, i) { board[c[1]][c[0]] = tiles[i]; });
  }

  /* Proc_0_1_4A8730 開局：144 張，36 種類型每種 4 張
     前 136 張 icon=type=i\4（0..33），最後 8 張 icon=34..41、type=34（4張）/35（4張） */
  function newBoard() {
    var board = [], tiles = [], i;
    for (var y = 0; y < ROWS; y++) { board.push([]); for (var x = 0; x < COLS; x++) board[y].push(null); }
    for (i = 0; i < 144; i++) tiles.push({ icon: i < 136 ? Math.floor(i / 4) : i - 102, type: Math.floor(i / 4) });
    i = 0;
    for (y = 1; y <= 9; y++) for (x = 1; x <= 16; x++) board[y][x] = tiles[i++];
    return board;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { findPath: findPath, hasMove: hasMove, applyGravity: applyGravity,
                       shuffleBoard: shuffleBoard, newBoard: newBoard };
    return;
  }

  /* ===== 以下為瀏覽器 UI ===== */
  var canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  var images = {}, sprites = null;
  var state = {
    mode: 'title',           // title | playing | anim | over
    board: null, level: 0, score: 0, lives: START_LIVES, remaining: 144,
    color: 0, sel: null, sel2: null, hover: null,
    startAt: 0, elapsed: 0, lastTick: 0, quit: false, line: null,
    musicOn: true, soundOn: true, playerName: 'Player', musicStarted: false
  };

  function loadImage(name, src) {
    return new Promise(function (res, rej) {
      var im = new Image(); im.onload = function () { images[name] = im; res(); };
      im.onerror = rej; im.src = src;
    });
  }
  var loads = [loadImage('title','image/title.jpg'), loadImage('data','image/data.gif'),
               loadImage('tiles','image/tiles.jpg')];
  for (var li = 0; li < 7; li++) loads.push(loadImage('bg'+li, 'image/bg'+li+'.jpg'));
  Promise.all(loads).then(function () { buildSprites(); drawTitle(); });

  /* 牌面合成（Proc_0_10_4AABB0 的 BitBlt 順序）：
     SRCAND 黑色 mask -> SRCPAINT 彩色牌底（選取時 y=556 亮版）->
     SRCAND 圖示剪影 mask -> SRCPAINT 圖示。等價結果預先合成 42x6x2 張。 */
  function buildSprites() {
    /* 不讀像素（file:// 開啟時 getImageData 會被瀏覽器擋下），
       改用 canvas 合成等價原版 BitBlt：multiply=SRCAND、lighter=SRCPAINT */
    sprites = [];
    for (var icon = 0; icon < 42; icon++) {
      sprites[icon] = [];
      var ix = (icon % 9) * 40, iy = Math.floor(icon / 9) * 50;
      for (var color = 0; color < 6; color++) {
        sprites[icon][color] = [];
        for (var sel = 0; sel < 2; sel++) {
          var c = document.createElement('canvas'); c.width = 46; c.height = 56;
          var cc = c.getContext('2d');
          cc.drawImage(images.tiles, color * 46, sel ? 556 : 500, 46, 56, 0, 0, 46, 56);
          cc.globalCompositeOperation = 'multiply';
          cc.drawImage(images.tiles, ix, iy + 250, 40, 50, 3, 3, 40, 50);
          cc.globalCompositeOperation = 'lighter';
          cc.drawImage(images.tiles, ix, iy, 40, 50, 3, 3, 40, 50);
          sprites[icon][color][sel] = c;
        }
      }
    }
  }

  /* ===== 音效（BasWave.Proc_3_4B5330 LoadResData CUSTOM + sndPlaySound） =====
     201 右鍵取消 / 202 選取 / 203 消除成功 / 204 過關與配對失敗 /
     205 時間到 / 206 殘局（呼叫點常數由組語確認） */
  var wavCache = {};
  function playWav(id) {
    if (!state.soundOn) return;
    if (!wavCache[id]) wavCache[id] = new Audio('sound/' + id + '.wav');
    var a = wavCache[id].cloneNode(); a.play().catch(function () {});
  }
  function ensureMusic() {
    /* 瀏覽器禁止自動播放：第一次點按啟動；若被擋下，之後每次點按都重試 */
    if (state.musicOn && !KawaiMidi.playing) KawaiMidi.play(KawaiMidi.index || 0);
  }
  document.addEventListener('pointerdown', ensureMusic);

  /* ===== 繪圖 ===== */
  function drawDigits(text, x, y) {  // Pic_Data 數字每字 15x25，來源 y=0
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], idx = ch === ':' ? 10 : ch.charCodeAt(0) - 48;
      if (idx >= 0 && idx <= 10) ctx.drawImage(images.data, idx * 15, 0, 15, 25, x + i * 15, y, 15, 25);
    }
  }
  function drawTitle() {  // Proc_0_12_4AE040
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!images.title) return;
    ctx.drawImage(images.title, (VIEW_W - 500) / 2, (VIEW_H - 375) / 2 - 20);
    ctx.drawImage(images.data, 220, 0, 290, 25, (VIEW_W - 290) / 2, VIEW_H - 30, 290, 25);
  }
  function remainingSec() { return Math.max(0, TIME_LIMIT - Math.floor(state.elapsed / 1000)); }
  function draw() {
    if (state.mode === 'title') { drawTitle(); return; }
    ctx.drawImage(images['bg' + state.level], 0, 0, VIEW_W, VIEW_H); // Pic_Level 拉伸全畫面
    /* HUD（Proc_0_10_4AABB0）：左殘局機會、中央時間條、右分數 */
    if (state.lives > 0) {
      ctx.drawImage(images.data, 0, 25, 20, 30, 15, 10, 20, 30);
      drawDigits(String(state.lives), 25, 10);
    }
    var barX = (VIEW_W - 300) / 2, barW = remainingSec() * 0.5;
    ctx.strokeStyle = '#ffff00'; ctx.lineWidth = 1;
    ctx.strokeRect(barX - 2.5, 5.5, 305, 20);
    if (barW > 0) ctx.drawImage(images.data, 20, 25, barW, 15, barX, 8, barW, 15);
    drawDigits(String(Math.floor(state.score)), VIEW_W - 100, 10);
    /* 牌 */
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
      var t = state.board[y][x]; if (!t) continue;
      var sel = state.sel && state.sel[0] === x && state.sel[1] === y ? 1 : 0;
      ctx.drawImage(sprites[t.icon][state.color][sel],
                    OFF_X + x * TILE_W - 3, OFF_Y + y * TILE_H - 3);
    }
    /* hover 三層框：QBColor 12 紅 / 14 黃 / 12 紅（Proc_0_10_4AABB0） */
    if (state.hover && state.board[state.hover[1]][state.hover[0]]) {
      var hx = OFF_X + state.hover[0] * TILE_W, hy = OFF_Y + state.hover[1] * TILE_H;
      [['#ff0000',-1],['#ffff00',1],['#ff0000',3]].forEach(function (f) {
        ctx.strokeStyle = f[0]; ctx.lineWidth = 1;
        ctx.strokeRect(hx + f[1] + 0.5, hy + f[1] + 0.5, TILE_W - f[1] * 2 - 1, TILE_H - f[1] * 2 - 1);
      });
    }
    /* 連線（Proc_0_11_4AC3F0）：DrawWidth 6/4/2，QBColor 14/12/15 */
    if (state.line) {
      var pts = state.line.map(function (p) {
        return [OFF_X + p[0] * TILE_W + TILE_W / 2, OFF_Y + p[1] * TILE_H + TILE_H / 2];
      });
      [[6,'#ffff00'],[4,'#ff0000'],[2,'#ffffff']].forEach(function (s) {
        ctx.strokeStyle = s[1]; ctx.lineWidth = s[0]; ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        pts.slice(1).forEach(function (p) { ctx.lineTo(p[0], p[1]); });
        ctx.stroke();
      });
    }
  }

  /* ===== 遊戲流程（Proc_0_19_4B02E0 主迴圈） ===== */
  function startLevel() {
    state.board = newBoard();
    state.color = Math.floor(Math.random() * 6);   // 牌底顏色隨機 0..5
    state.remaining = 144; state.sel = state.sel2 = state.hover = state.line = null;
    do { shuffleBoard(state.board); } while (!hasMove(state.board));
    state.elapsed = 0; state.lastTick = performance.now(); state.mode = 'playing';
    draw();
  }
  function newGame() {
    if (!sprites) return;
    state.level = 0; state.score = 0; state.lives = START_LIVES; state.quit = false;
    ensureMusic(); startLevel();
  }
  function endToTitle() {
    state.mode = 'title'; state.line = null;
    drawTitle();
  }
  setInterval(function () {  // 原版迴圈 Delay 30ms + DoEvents
    if (state.mode !== 'playing') return;
    var now = performance.now();
    state.elapsed += now - state.lastTick; state.lastTick = now;
    if (state.elapsed >= TIME_LIMIT * 1000) { onTimeout(); return; }
    draw();
  }, 30);

  function checkPair() {  // Proc_0_20_4B0720
    if (!state.sel || !state.sel2) return;
    var a = state.sel, b = state.sel2;
    var ta = state.board[a[1]][a[0]], tb = state.board[b[1]][b[0]];
    var path = (ta && tb && ta.type === tb.type)
      ? findPath(state.board, a[0], a[1], b[0], b[1]) : null;
    if (!path) {  // 配對失敗：音效 204，清除選取
      playWav(204); state.sel = state.sel2 = null; draw(); return;
    }
    playWav(203);
    state.mode = 'anim'; state.line = path; draw();
    setTimeout(function () {  // Proc_0_11_4AC3F0 畫線後 Delay 200ms
      if (state.mode !== 'anim') return;
      state.line = null;
      state.board[a[1]][a[0]] = null; state.board[b[1]][b[0]] = null;
      state.sel = state.sel2 = null;
      applyGravity(state.board, state.level);
      state.score += 20; state.remaining -= 2;   // 每對 +20 分
      state.mode = 'playing'; state.lastTick = performance.now();
      if (state.remaining < 1) onLevelClear();
      else if (!hasMove(state.board)) onDeadBoard();
      else draw();
    }, 200);
  }
  function onLevelClear() {  // Proc_0_21_4B0AF0
    playWav(204);
    state.level++; state.lives++;
    var timeBonus = remainingSec();
    if (state.level <= 6) {
      state.score += timeBonus;
      state.mode = 'over';
      msgBox('成功', '恭喜通過第 ' + state.level + ' 關。\n剩餘時間能量可以獲得 ' + timeBonus + ' 分',
             function () { startLevel(); });
    } else {
      state.score += timeBonus + state.lives * 50;
      state.mode = 'over';
      msgBox('恭喜破關', '剩餘時間及生命能量可以獲得 ' + timeBonus + ' 分\n累計總得分為 ' +
             Math.floor(state.score) + ' 分', function () { finishGame(); });
    }
    draw();
  }
  function onDeadBoard() {  // Proc_0_22_4B10C0
    playWav(206);
    state.lives--;
    if (state.lives < 0) {
      state.mode = 'over';
      msgBox('殘局', '已無牌可消除，遊戲結束。', function () { finishGame(); });
      draw(); return;
    }
    do { shuffleBoard(state.board); } while (!hasMove(state.board));
    draw();
  }
  function onTimeout() {  // Proc_0_23_4B12F0
    playWav(205);
    var bonus = state.lives * 50;
    state.score += bonus; state.mode = 'over';
    msgBox('殘局', '剩餘生命能量可以獲得 ' + bonus + ' 分\n累計總得分為 ' +
           Math.floor(state.score) + ' 分', function () { finishGame(); });
    draw();
  }
  function finishGame() {
    var rank = qualifyRank(Math.floor(state.score));
    if (rank >= 0) showRecord(rank, function () { endToTitle(); });
    else endToTitle();
  }

  /* ===== 排行榜（Form_Table + Proc_0_24/25，d4s.hst 改 localStorage 為 HTML 補償） ===== */
  function loadRecords() {
    try {
      var r = JSON.parse(localStorage.getItem('kawai2002_records') || 'null');
      if (Array.isArray(r) && r.length === 10) return r;
    } catch (e) {}
    var def = []; for (var i = 0; i < 10; i++) def.push({ name: '', score: 0 });
    return def;
  }
  function saveRecords(r) { localStorage.setItem('kawai2002_records', JSON.stringify(r)); }
  function qualifyRank(score) {  // Proc_0_25_4B1840：高於第 10 名才登錄（推定比較方向）
    var r = loadRecords();
    return score > r[9].score ? insertRecord(r, score) : -1;
  }
  function insertRecord(r, score) {
    var i = 9;
    r[9] = { name: state.playerName, score: score };
    while (i > 0 && r[i].score > r[i-1].score) { var t = r[i]; r[i] = r[i-1]; r[i-1] = t; i--; }
    saveRecords(r); return i;
  }
  function byteLen(s) {  // Form_Table.Proc_2_2_4B46D0：StrConv 位元組長度上限 8
    var n = 0; for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) > 255 ? 2 : 1; return n;
  }
  function showRecord(hl, onClose) {
    var r = loadRecords();
    var html = '<div class="record-wrap"><table class="record"><tr><th>名次</th><th>姓名</th><th>積分</th></tr>';
    r.forEach(function (rec, i) {
      html += '<tr' + (i === hl ? ' class="hl"' : '') + '><td>' + (i + 1) + '</td><td class="rn">' +
              escapeHtml(rec.name) + '</td><td>' + (rec.score || '') + '</td></tr>';
    });
    html += '</table><label>玩家姓名<br><input id="recName" value="' +
            escapeHtml(state.playerName) + '"></label></div>';
    showModal('連連看2', html, function () {
      if (hl >= 0) {
        var recs = loadRecords(); recs[hl].name = state.playerName; saveRecords(recs);
      }
      if (onClose) onClose();
    });
    var input = document.getElementById('recName');
    input.addEventListener('input', function () {
      if (byteLen(input.value) > 8) input.value = state.playerName;
      else state.playerName = input.value;
      if (hl >= 0) {
        var cell = document.querySelectorAll('.rn')[hl];
        if (cell) cell.textContent = state.playerName;
      }
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') document.getElementById('modalOk').click();
    });
    if (hl >= 0) { input.focus(); input.select(); }
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
    });
  }

  /* ===== 對話框（MsgBox / Form_Explain / Form_Author） ===== */
  var modalCb = null;
  function showModal(title, bodyHtml, cb) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHtml;
    document.getElementById('modalBack').hidden = false;
    modalCb = cb || null;
  }
  function msgBox(title, text, cb) { showModal(title, escapeHtml(text), cb); }
  document.getElementById('modalOk').addEventListener('click', function () {
    document.getElementById('modalBack').hidden = true;
    var cb = modalCb; modalCb = null; if (cb) cb();
  });

  /* ===== 滑鼠（Pic_Show_MouseDown / MouseMove） ===== */
  function toCell(e) {
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) * VIEW_W / rect.width;
    var y = (e.clientY - rect.top) * VIEW_H / rect.height;
    return [Math.floor((x - OFF_X) / TILE_W), Math.floor((y - OFF_Y) / TILE_H)];
  }
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  canvas.addEventListener('pointermove', function (e) {
    if (state.mode !== 'playing') return;
    var c = toCell(e);
    state.hover = (c[0] >= 0 && c[0] < COLS && c[1] >= 0 && c[1] < ROWS &&
                   state.board[c[1]][c[0]]) ? c : null;
  });
  canvas.addEventListener('pointerdown', function (e) {
    if (state.mode !== 'playing') return;
    if (e.button === 2) {  // 右鈕=取消，音效 201
      state.sel = state.sel2 = null; playWav(201); draw(); return;
    }
    if (e.button !== 0) return;
    var c = toCell(e);
    if (c[0] < 0 || c[0] >= COLS || c[1] < 0 || c[1] >= ROWS) return;
    if (!state.board[c[1]][c[0]]) {
      if (state.sel) { state.sel = state.sel2 = null; playWav(201); draw(); }
      return;
    }
    if (!state.sel) {
      state.sel = c; playWav(202); draw();
    } else if (state.sel[0] === c[0] && state.sel[1] === c[1]) {
      state.sel = state.sel2 = null; playWav(201); draw();
    } else {
      state.sel2 = c; checkPair();
    }
  });

  /* ===== 選單（Form_Main 選單事件） ===== */
  function on(id, fn) { document.getElementById(id).addEventListener('click', fn); }
  on('mRecord', function () { showRecord(-1); });
  on('mMusic', function () {
    state.musicOn = !state.musicOn;
    this.classList.toggle('on', state.musicOn);
    if (state.musicOn) { state.musicStarted = true; KawaiMidi.play(KawaiMidi.index || 0); }
    else KawaiMidi.stop();
  });
  on('mSound', function () {
    state.soundOn = !state.soundOn;
    this.classList.toggle('on', state.soundOn);
  });
  on('tNew', newGame);
  on('tCancel', function () {
    if (state.mode === 'playing' && state.sel) {
      state.sel = state.sel2 = null; playWav(201); draw();
    }
  });
  on('tQuit', function () { state.quit = true; endToTitle(); });
  on('tFull', function () {
    var el = document.getElementById('app');
    if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
    if (screen.orientation && screen.orientation.lock)
      screen.orientation.lock('landscape').catch(function () {});
  });
  on('mExplain', function () { showModal('遊戲說明', '<img src="image/explain.gif" alt="遊戲說明">'); });
  on('mAuthor', function () { showModal('作者', '<img src="image/author.jpg" alt="作者">'); });
})();
