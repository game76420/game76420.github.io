// 共用引擎：畫布、精靈 atlas、輸入（鍵盤/滑鼠/觸控，動作鍵佇列防短按遺失）、排名保存
window.Engine = (function () {
  var W = 640, H = 480;
  var canvas, ctx;
  var atlases = {};
  var keys = {};
  var actionQueue = []; // 'fire' | 'sub' | 'pause' | 'confirm'
  var mouseX = null;    // 滑鼠在邏輯座標的 x（null = 未使用）
  var touchDir = 0;
  var touchDirY = 0;
  var touchAxis = 'x';  // 移動按鈕軸向：x=◀▶，y=▲▼（Super 宇宙/魔王面）
  var drag = null;      // 手指拖曳 {id,x,y} 邏輯座標（使用者指定追加：拖曳移動）

  function init(cv) {
    canvas = cv;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ['super', 'win'].forEach(function (name) {
      var img = new Image();
      img.src = 'image/' + name + '_atlas.png';
      atlases[name] = img;
    });
    window.addEventListener('keydown', function (e) {
      var k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].indexOf(k) >= 0) e.preventDefault();
      if (!e.repeat) {
        if (k === ' ' || k === 'z' || k === 'Z') actionQueue.push('fire');
        if (k === 'x' || k === 'X') actionQueue.push('sub');
        if (k === 'Enter') actionQueue.push('confirm');
        if (k === 'p' || k === 'P' || k === 'q' || k === 'Q' || k === 'Escape') actionQueue.push('pause'); // Q=原版暫停鍵（Super Depth 證據）
      }
      keys[k] = true;
      mouseX = null;
    });
    window.addEventListener('keyup', function (e) { keys[e.key] = false; });

    function toLogical(e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width * W,
        y: (e.clientY - r.top) / r.height * H
      };
    }
    // 桌機滑鼠（原行為不動）：移動追蹤、左右鍵投彈/射擊
    canvas.addEventListener('mousemove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      mouseX = toLogical(e).x;
    });
    canvas.addEventListener('mousedown', function (e) {
      mouseX = toLogical(e).x;
      if (e.button === 0) actionQueue.push('fire');
      if (e.button === 2) actionQueue.push('sub');
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // 手指/觸控筆拖曳移動軍艦（追加）：Pointer Events 以 pointerId 追蹤，
    // 與按鈕多點觸控並存；拖曳本身不投彈，投彈用按鈕
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      var pt = toLogical(e);
      drag = { id: e.pointerId, x: pt.x, y: pt.y };
      mouseX = pt.x; // WinDepth 沿用原版滑鼠追蹤路徑
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      e.preventDefault();
      var pt = toLogical(e);
      drag.x = pt.x; drag.y = pt.y;
      mouseX = pt.x;
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      mouseX = null; // 放開即停，不繼續追舊座標
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    bindJoystick();
    bindTouch('t-fire', function (down) { if (down) actionQueue.push('fire'); });
    bindTouch('t-sub', function (down) { if (down) actionQueue.push('sub'); });
  }

  // 圓形搖桿（使用者指定追加，第四輪）：圓底座＋圓搖桿頭跟隨手指、
  // 放開彈回中心。推幅只決定方向（死區外即全速，速度照原版移動速度，
  // 不自創加速）；海空面/WinDepth 讀水平推力、Super 宇宙/魔王面讀垂直推力，
  // 同一支搖桿不用換按鈕。以 pointerId 追蹤，與圓形按鈕多點觸控並存，
  // 也與拖曳畫面移動並存（不同元件、不同 pointer）。
  var joy = { id: null, dx: 0, dy: 0 };
  function bindJoystick() {
    var base = document.getElementById('joystick');
    var knob = document.getElementById('joy-knob');
    if (!base || !knob) return;
    function apply(e) {
      var r = base.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var max = r.width / 2 - knob.offsetWidth / 2 + 6; // 搖桿頭可推到近底座邊緣
      var dx = e.clientX - cx, dy = e.clientY - cy;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      joy.dx = dx; joy.dy = dy;
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      var dz = Math.max(9, max * 0.28); // 死區
      if (touchAxis === 'y') {
        touchDir = 0;
        touchDirY = dy > dz ? 1 : (dy < -dz ? -1 : 0);
      } else {
        touchDirY = 0;
        touchDir = dx > dz ? 1 : (dx < -dz ? -1 : 0);
      }
      base.classList.toggle('push-l', touchDir < 0);
      base.classList.toggle('push-r', touchDir > 0);
      base.classList.toggle('push-u', touchDirY < 0);
      base.classList.toggle('push-d', touchDirY > 0);
    }
    function reset() {
      joy.id = null; joy.dx = 0; joy.dy = 0;
      touchDir = 0; touchDirY = 0;
      knob.style.transform = '';
      base.classList.remove('active', 'push-l', 'push-r', 'push-u', 'push-d');
    }
    base.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (joy.id !== null) return;
      joy.id = e.pointerId;
      base.classList.add('active');
      try { base.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      apply(e);
    });
    base.addEventListener('pointermove', function (e) {
      if (e.pointerId !== joy.id) return;
      e.preventDefault();
      apply(e);
    });
    function up(e) { if (e.pointerId === joy.id) { e.preventDefault(); reset(); } }
    base.addEventListener('pointerup', up);
    base.addEventListener('pointercancel', up);
    base.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  // 多點觸控：每顆按鈕以 pointerId 集合計數，同時按移動＋投彈不互相干擾；
  // 動作鍵在 pointerdown 立即入佇列，短按不漏
  function bindTouch(id, fn) {
    var el = document.getElementById(id);
    if (!el) return;
    var active = {};
    var count = 0;
    function down(e) {
      e.preventDefault();
      if (active[e.pointerId]) return;
      active[e.pointerId] = true; count++;
      el.classList.add('on');
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      if (count === 1) fn(true);
    }
    function up(e) {
      e.preventDefault();
      if (!active[e.pointerId]) return;
      delete active[e.pointerId]; count--;
      if (count === 0) { el.classList.remove('on'); fn(false); }
    }
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function dir() {
    var d = touchDir;
    if (keys['ArrowLeft'] || keys['a'] || keys['A'] || keys['h'] || keys['H'] || keys['4']) d = -1; // H/數字鍵盤4=原版左移
    if (keys['ArrowRight'] || keys['d'] || keys['D'] || keys['l'] || keys['L'] || keys['6']) d = 1; // L/數字鍵盤6=原版右移
    return d;
  }

  function dirY() {
    var d = touchDirY;
    if (keys['ArrowUp'] || keys['w'] || keys['W'] || keys['k'] || keys['K'] || keys['8']) d = -1;
    if (keys['ArrowDown'] || keys['s'] || keys['S'] || keys['j'] || keys['J'] || keys['2']) d = 1;
    return d;
  }

  function takeActions() {
    var a = actionQueue;
    actionQueue = [];
    return a;
  }

  function drawSprite(name, x, y, flipX) {
    var s = window.SPRITES[name];
    if (!s) return false;
    var img = atlases[s[0]];
    if (!img || !img.complete || !img.naturalWidth) return false;
    if (flipX) {
      ctx.save();
      ctx.translate(Math.round(x) + s[3], Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(img, s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]);
      ctx.restore();
    } else {
      ctx.drawImage(img, s[1], s[2], s[3], s[4], Math.round(x), Math.round(y), s[3], s[4]);
    }
    return true;
  }

  function spriteSize(name) {
    var s = window.SPRITES[name];
    return s ? { w: s[3], h: s[4] } : { w: 0, h: 0 };
  }

  function text(str, x, y, size, color, align, bold) {
    ctx.font = (bold ? 'bold ' : '') + (size || 16) + 'px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000';
    ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
  }

  // 排名（localStorage，限同一瀏覽器來源）
  function loadRank(key, defaults) {
    try {
      var raw = localStorage.getItem(key);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return arr;
      }
    } catch (e) { /* file:// 某些瀏覽器可能擋，忽略 */ }
    return defaults.slice();
  }
  function saveRank(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) { /* 忽略 */ }
  }

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  return {
    get W() { return W; }, get H() { return H; },
    setSize: function (w, h) { W = w; H = h; canvas.width = w; canvas.height = h; ctx.imageSmoothingEnabled = false; },
    init: init, dir: dir, dirY: dirY, takeActions: takeActions,
    drawSprite: drawSprite, spriteSize: spriteSize, text: text,
    loadRank: loadRank, saveRank: saveRank, clamp: clamp, overlap: overlap,
    get ctx() { return ctx; },
    get mouseX() { return mouseX; },
    clearMouse: function () { mouseX = null; },
    get drag() { return drag; },
    get joy() { return { active: joy.id !== null, dx: joy.dx, dy: joy.dy }; },
    setTouchAxis: function (axis) {
      if (axis !== touchAxis) { touchAxis = axis; touchDir = 0; touchDirY = 0; }
    },
    get touchAxis() { return touchAxis; }
  };
})();
