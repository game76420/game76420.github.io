// PC原人 / Prehistorik 2 (Titus 1993 DOS) HTML 重製
// 規則與資料來自原版檔案靜態反編譯與資源提取（見證據報告與
// work/round4_*.md、work/round4_fixlist.md）；無證據處標記為推導，
// 手機觸控、繁中提示、Esc 暫停為追加設計。原版程式絕不執行。
(function () {
  'use strict';
  var W = 320, H = 200, GAME_H = 176;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------------- 資產載入 ----------------
  var images = {};
  function loadImg(name, src) {
    var im = new Image();
    im.src = src;
    images[name] = im;
    return im;
  }
  ['titus', 'present', 'present_title', 'menu', 'menu2', 'motif', 'castle',
   'theend', 'gameover', 'map', 'LEVELHI_photo', 'statusbar', 'hud_glyphs',
   // 第十五輪資產：MAP標記sprite457(D119)、mode/password大字型(D078)、
   // 完成率小數字(D104)、MOTIF正確盤B114(D078)
   'map_marker', 'font_mode', 'font_completion', 'motif_b114',
   // 第十六輪資產（研究B）：完成率數字4變體、MENU2尾盤精靈圖集
   'font_digits', 'sprites_menu2']
    .forEach(function (n) { loadImg(n, 'image/' + n + '.png'); });
  var levelImages = [];
  window.LEVELS.forEach(function (lv, i) {
    var nn = ('0' + i).slice(-2);
    levelImages.push({
      back: loadImg('back' + i, 'image/back_' + nn + '.png'),
      tiles: loadImg('tiles' + i, 'image/tiles_' + nn + '.png'),
      front: loadImg('front' + i, 'image/front_' + nn + '.png'),
      sprites: images['sprites_pal' + lv.palette] ||
        loadImg('sprites_pal' + lv.palette, 'image/sprites_pal' + lv.palette + '.png')
    });
  });
  window.LEVELS.forEach(function (lv) {
    var bin = atob(lv.tilemap);
    var tm = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) tm[i] = bin.charCodeAt(i);
    lv.tm = tm;
    lv.tmOrig = tm.slice(); // 新載入還原 tilemap（秘密/ shifting 會改寫）
  });

  // ---------------- 音訊 ----------------
  // 音效索引對位（播放函數 0x476 全部呼叫點）：0 武器1/清敵、1 受傷/打火機、
  // 2 敵死、3 踩敵、4 愛心/1UP/彈簧、5 武器0、6 空、7 死亡、8 拾取/結算、
  // 9 特定受傷、10 武器2/3。跳躍/落地/傳送/檢查點無音效。
  var audioCtx = null, modPlayer = null, soundOn = true, currentMusic = null;
  var sfxBuffers = {}, currentSfx = null, lastSfx = -1, duckTimer = null;
  // E017 AdLib模式（第十六輪研究D方案A）：原版只用ch0一顆operator，
  // 包絡凍結峰值、相位凍結、無FM，輸出解析等於單極查表
  // y=C*10^(-0.75*TL/20)，TL=XLAT[(sample^0x80)>>1]（DS:0xF03全128項，
  // 第十五輪表缺尾3項[8,7,7]且10處差1已更正）。JS以WaveShaper做
  // AC分量(amp(TL)-amp_mid)*SCALE；C採設計意圖≈1校準音量（原版poll
  // 疑似寫反、真機可能小聲15-25dB且隨CPU變，明標校準值非證實音量）。
  // 殘餘近似：瀏覽器重取樣平滑零階保持、每128 IRQ雙倍保持缺口未重現、
  // DC以減中點近似無音效間保持衰減尾。有效取樣率8337.04Hz。
  var ADLIB_XLAT = [63,55,50,47,44,42,40,39,38,36,35,34,33,33,32,31,
    30,30,29,28,28,27,27,26,26,25,25,25,24,24,23,23,
    23,22,22,22,21,21,21,21,20,20,20,20,19,19,19,19,
    18,18,18,18,17,17,17,17,17,16,16,16,16,16,15,15,
    15,15,15,15,14,14,14,14,14,14,13,13,13,13,13,13,
    13,12,12,12,12,12,12,12,12,11,11,11,11,11,11,11,
    11,10,10,10,10,10,10,10,10,10,9,9,9,9,9,9,9,
    9,9,9,8,8,8,8,8,8,8,8,8,8,8,7,7];
  // SCALE：AC峰值0.2725*SCALE，經a.volume0.25+gain node0.25雙重衰減
  // （第十六輪Chromium實測MediaElementSource受element volume影響，
  // RMS比0.250，雙重生效證實）後與SB峰值0.25同級
  // -> SCALE=0.25/(0.2725*0.0625)≈14.7
  var ADLIB_SCALE = 14.7;
  var adlibNodes = {}; // idx -> {src, shaper, gain}
  function adlibCurve() {
    // 研究D方案A：單極amp減中點amp(15)=0.27384得AC分量（第十五輪
    // sign(x)*amp為自創映射：零交越跳變0.493、負峰值抹除，已更正）
    var curve = new Float32Array(256);
    var mid = Math.pow(10, -0.75 * 15 / 20);
    for (var i = 0; i < 256; i++) {
      var x = i / 127.5 - 1; // -1..1
      var byte = Math.max(-128, Math.min(127, Math.round(x * 127)));
      var tl = ADLIB_XLAT[((byte & 0xFF) ^ 0x80) >> 1];
      curve[i] = (Math.pow(10, -0.75 * tl / 20) - mid) * ADLIB_SCALE;
    }
    return curve;
  }
  function ensureAdlibNode(idx) {
    if (!audioCtx || adlibNodes[idx] || !sfxBuffers[idx]) return adlibNodes[idx];
    try {
      var src = audioCtx.createMediaElementSource(sfxBuffers[idx]);
      var shaper = audioCtx.createWaveShaper();
      shaper.curve = adlibCurve();
      var g = audioCtx.createGain(); g.gain.value = 0.25;
      src.connect(shaper); shaper.connect(g); g.connect(audioCtx.destination);
      adlibNodes[idx] = { src: src, shaper: shaper, gain: g };
    } catch (e) { adlibNodes[idx] = null; }
    return adlibNodes[idx];
  }
  function setAdlibMode(on) {
    adlibSpeed = !!on; acc = 0;
    if (adlibSpeed) {
      // 原版AdLib無音樂（0x4C0 SB旗標閘門）：停MOD，pending保留供切回
      if (modPlayer) modPlayer.stop();
      currentMusic = null;
      Object.keys(sfxBuffers).forEach(function (k) { ensureAdlibNode(+k); });
    } else if (pendingMusic) playMusic(pendingMusic);
  }
  function ensureAudio() {
    if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      modPlayer = new window.ModPlayer(audioCtx);
      applyMute();
      loadSfx();
      if (pendingMusic) playMusic(pendingMusic);
    } catch (e) { /* 無音訊裝置時靜默 */ }
  }
  function loadSfx() {
    for (var i = 0; i <= 10; i++) {
      if (i === 6) continue;
      (function (idx) {
        var a = new Audio('sound/sample_' + ('0' + idx).slice(-2) + '.wav');
        a.preload = 'auto';
        sfxBuffers[idx] = a;
      })(i);
    }
  }
  function playSfx(idx) {
    lastSfx = idx;
    if (!soundOn || !sfxBuffers[idx]) return;
    try {
      // 原版 SFX 與音樂同混音器固定聲道：單路搶占，不無限疊播（推導音量）
      if (currentSfx) { currentSfx.pause(); }
      var a = sfxBuffers[idx];
      a.currentTime = 0;
      if (adlibSpeed) ensureAdlibNode(idx); // E017 XLAT路徑（近似明標）
      a.playbackRate = adlibSpeed ? 8337.04 / 8402.69 : 1; // E017有效取樣率（研究D更正）
      a.volume = 0.25; // 與音樂單聲道 vol64 振幅 0.245 同級（E015）
      currentSfx = a;
      var pr = a.play();
      if (pr && pr.catch) pr.catch(function () {});
      if (!adlibSpeed && modPlayer && modPlayer.setDuck) { // AdLib無音樂不duck
        // 讓位時長＝SFX 實際長度（原版 ch3 被取代至播完，E014）；
        // metadata 未載入時 duration 為 NaN，暫以 350ms 兜底。
        modPlayer.setDuck(true);
        if (duckTimer) clearTimeout(duckTimer);
        var duckMs = (isFinite(a.duration) && a.duration > 0)
          ? a.duration * 1000 : 350;
        duckTimer = setTimeout(function () {
          duckTimer = null;
          if (modPlayer) modPlayer.setDuck(false);
        }, duckMs);
      }
    } catch (e) {}
  }
  var pendingMusic = null;
  function playMusic(name) {
    if (!name) return;
    pendingMusic = name;
    if (adlibSpeed) return; // E017：AdLib路徑無MOD音樂（0x4C0）
    if (!audioCtx || !modPlayer) return;
    if (currentMusic === name && modPlayer.playing) return; // 同曲不重啟（0x4C0）
    currentMusic = name;
    // 靜音時 tracker 照常推進、只壓 master gain（E016），不擋播放
    try {
      modPlayer.loadBase64(window.MUSIC_DATA[name]);
      modPlayer.play();
    } catch (e) {}
  }
  function applyMute() {
    // F3 只擋輸出（0x4DB）：音樂 master gain＋當前 SFX 音量，不 stop
    // 不重啟，取消靜音位置接續（E016）。新 SFX 由 playSfx 的 soundOn
    // 閘門擋下，與原版旗標擋播放函數同語意。
    if (modPlayer && modPlayer.setMuted) modPlayer.setMuted(!soundOn);
    if (currentSfx) currentSfx.volume = soundOn ? 0.25 : 0;
  }
  function stopMusic() {
    pendingMusic = null; currentMusic = null;
    if (modPlayer) modPlayer.stop();
  }

  // ---------------- 輸入（來源計數，鍵盤/搖桿/大按鈕互不清除） ----------------
  var keys = {}, pressed = {}, keySources = {};
  function keyDown(k, src) {
    keySources[k] = keySources[k] || {};
    if (!keys[k]) pressed[k] = true;
    keySources[k][src] = true;
    keys[k] = true;
  }
  function keyUp(k, src) {
    if (keySources[k]) delete keySources[k][src];
    keys[k] = !!(keySources[k] && Object.keys(keySources[k]).length);
  }
  function clearAllKeys() {
    keys = {}; pressed = {}; keySources = {};
    document.querySelectorAll('#touch button.on').forEach(function (b) {
      b.classList.remove('on');
    });
    var knob = document.getElementById('joyKnob');
    if (knob) knob.style.transform = '';
  }
  // 原版鍵位（handler 0x1A06、映射 0xFB1）：方向鍵、Enter/Space 攻擊、
  // Num5 看上方、F1 死亡、F2 game over、F3 音效開關；Esc 原版離開遊戲，
  // 本版 Esc 暫停為追加設計（明標）。a/d/w/s、z/x 為 HTML 適配追加。
  // 原版鍵位（0xFB1）：Q/`/Num8 上、A/Num2/Num- 下、L/\\/Num4 左、
  // ;/Num6/Num+ 右、Enter/Space/F11 攻擊、Num5 look。
  // W/S/D/Z/X 為 HTML 追加保留（A 原版為下，不再作左）。
  var KEYMAP = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'down',
    a: 'down', A: 'down', d: 'right', D: 'right', w: 'jump', W: 'jump',
    s: 'down', S: 'down', q: 'jump', Q: 'jump', '`': 'jump',
    l: 'left', L: 'left', ';': 'right', '\\': 'left',
    ' ': 'attack', Spacebar: 'attack', z: 'attack', Z: 'attack',
    x: 'jump', X: 'jump', Enter: 'confirm', Escape: 'esc',
    m: 'mute', M: 'mute', F3: 'mute', F1: 'f1', F2: 'f2', F11: 'attack',
    '1': 'num1', '2': 'num2'
  };
  var CODEMAP = { Numpad4: 'left', Numpad6: 'right', Numpad8: 'jump',
                  Numpad2: 'down', Numpad5: 'look', NumpadEnter: 'attack',
                  NumpadSubtract: 'down', NumpadAdd: 'right' };
  document.addEventListener('keydown', function (e) {
    ensureAudio();
    if (state === 'password' && handlePasswordKey(e)) { e.preventDefault(); return; }
    var k = CODEMAP[e.code] || KEYMAP[e.key];
    if (e.key === 'Enter' && state === 'play') k = 'attack'; // 原版 Enter 攻擊
    if (k) {
      if (!e.repeat) keyDown(k, 'kb');
      else { keySources[k] = keySources[k] || {}; keySources[k].kb = true; keys[k] = true; }
      e.preventDefault();
    }
  });
  window.addEventListener('blur', function () { clearAllKeys(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) clearAllKeys();
  });
  document.addEventListener('contextmenu', function (e) {
    if (e.target.closest && e.target.closest('#wrap')) e.preventDefault();
  });
  document.addEventListener('keyup', function (e) {
    var k = CODEMAP[e.code] || KEYMAP[e.key];
    if (e.key === 'Enter') { keyUp('attack', 'kb'); k = 'confirm'; }
    if (k) keyUp(k, 'kb');
  });
  document.querySelectorAll('#touch button').forEach(function (btn) {
    var k = btn.getAttribute('data-key');
    var pointers = {};
    function on(e) {
      e.preventDefault(); ensureAudio();
      pointers[e.pointerId] = true;
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      keyDown(k, 'btn');
      btn.classList.add('on');
    }
    function off(e) {
      e.preventDefault();
      delete pointers[e.pointerId];
      if (!Object.keys(pointers).length) {
        keyUp(k, 'btn');
        btn.classList.remove('on');
      }
    }
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('lostpointercapture', off);
    // 不用 pointerleave：capture 後滑出仍由 pointerup 結束（多指同鍵修正）
  });
  // 圓形搖桿（追加設計）：左右移動、上推跳躍、下推蹲下。
  (function () {
    var joy = document.getElementById('joy');
    var knob = document.getElementById('joyKnob');
    if (!joy || !knob) return;
    var activeId = null, originX = 0, originY = 0;
    var joyKeys = { left: false, right: false, jump: false, down: false };
    function setJoy(k, v) {
      if (v === joyKeys[k]) return;
      joyKeys[k] = v;
      if (v) keyDown(k, 'joy'); else keyUp(k, 'joy');
    }
    // 門檻（追加設計，依據原版搖桿 25% 行程 0xF08-0xF30）：左右 0.22、
    // 上/下 0.34，遲滯關閉 0.16/0.26；上推另需 |dy|>=0.55|dx| 防誤跳。
    function apply(dx, dy) {
      setJoy('left', joyKeys.left ? dx < -0.16 : dx < -0.22);
      setJoy('right', joyKeys.right ? dx > 0.16 : dx > 0.22);
      var up = joyKeys.jump ? -0.26 : -0.34;
      var dn = joyKeys.down ? 0.26 : 0.34;
      setJoy('jump', dy < up && Math.abs(dy) >= 0.55 * Math.abs(dx));
      setJoy('down', dy > dn && Math.abs(dy) >= 0.55 * Math.abs(dx));
    }
    function move(e) {
      var r = joy.getBoundingClientRect();
      var cx = r.left + r.width / 2 + originX, cy = r.top + r.height / 2 + originY;
      // knob 不溢出：最大位移 = 半徑 - knob 半徑（幾何修正）
      var knobR = knob.getBoundingClientRect().width / 2;
      var max = Math.max(10, r.width / 2 - knobR);
      var dx = e.clientX - cx, dy = e.clientY - cy;
      var len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      apply(dx / max, dy / max);
    }
    function end(e) {
      if (activeId === null || (e && e.pointerId !== activeId)) return;
      activeId = null; originX = 0; originY = 0;
      knob.style.transform = '';
      ['left', 'right', 'jump', 'down'].forEach(function (k) { setJoy(k, false); });
    }
    joy.addEventListener('pointerdown', function (e) {
      e.preventDefault(); ensureAudio();
      if (activeId !== null) return; // 第二指不劫持（追加修正）
      activeId = e.pointerId;
      // 動態原點（追加）：落點在 60% 半徑內以落點為原點
      var r = joy.getBoundingClientRect();
      var ox = e.clientX - (r.left + r.width / 2);
      var oy = e.clientY - (r.top + r.height / 2);
      var lim = r.width / 2 * 0.6, olen = Math.hypot(ox, oy);
      if (olen > lim) { ox = ox / olen * lim; oy = oy / olen * lim; }
      originX = ox; originY = oy;
      try { joy.setPointerCapture(e.pointerId); } catch (err) {}
      move(e);
    });
    joy.addEventListener('pointermove', function (e) {
      if (e.pointerId === activeId) { e.preventDefault(); move(e); }
    });
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);
    joy.addEventListener('lostpointercapture', end);
    window.__joyReset = end;
  })();
  canvas.addEventListener('pointerdown', function (e) {
    ensureAudio();
    var r = canvas.getBoundingClientRect();
    var x = (e.clientX - r.left) / r.width * W;
    var y = (e.clientY - r.top) / r.height * H;
    handleClick(x, y);
  });
  var pauseBtn = document.getElementById('pauseBtn');
  function syncPauseBtn() { pauseBtn.textContent = paused ? '繼續' : '暫停'; }
  pauseBtn.addEventListener('click', function () {
    ensureAudio();
    if (state === 'play') { paused = !paused; syncPauseBtn(); }
  });
  // 追加開關（揭露）：平滑顯示插值預設關、聲音路徑預設SB（24.275Hz）；
  // AdLib為原版硬體路徑（21.882Hz、無音樂、XLAT取樣近似，E017）
  var interpBtn = document.getElementById('interpBtn');
  var speedBtn = document.getElementById('speedBtn');
  if (interpBtn) interpBtn.addEventListener('click', function () {
    interpOn = !interpOn; needDraw = true;
    interpBtn.textContent = interpOn ? '平滑:開' : '平滑:關';
  });
  if (speedBtn) speedBtn.addEventListener('click', function () {
    setAdlibMode(!adlibSpeed); // E017真AdLib：關音樂+XLAT取樣+45.70ms
    speedBtn.textContent = adlibSpeed ? '聲音:AdLib' : '聲音:SB';
  });
  // 第九輪追加（張書維指定，與原版規則分開）：漢堡選單作弊＋物理參數。
  // 跨關保留；不寫 localStorage/存檔，重新整理即回復原版預設（比照雷曼規格）。
  var cheat = { noDmg: false, invincible: false, infLives: false, multiJump: false };
  var PHYS_DEF = [
    // key, 標籤, 原版預設, min, max, step, 單位
    ['maxSpeed', '移動最高速', 80, 16, 240, 8, ''],
    ['accel', '加速度', 16, 4, 64, 4, ''],
    ['friction', '摩擦力', 12, 0, 48, 2, ''],
    ['gravity', '重力', 16, 4, 48, 2, ''],
    ['fallMax', '落下最高速', 192, 48, 384, 16, ''],
    ['jumpPower', '跳躍力', 100, 50, 200, 10, '%'],
    ['hang', '跳躍滯空', 0, 0, 20, 1, '幀'],
    ['atkCd', '攻擊冷卻', 100, 0, 200, 25, '%'],
    ['knockback', '擊退強度', 100, 0, 200, 25, '%'],
    ['gameSpeed', '遊戲速度', 100, 25, 200, 25, '%'],
    ['enemySpeed', '怪物速度', 100, 25, 300, 25, '%'],
    // A133第三案（第十五輪）：原版蹲走32(0x6092)/跳躍夾48(0x6180)為
    // 獨立立即數、非最高速衍生，改獨立滑桿、預設原版值
    ['crouchSpeed', '蹲走最高速', 32, 8, 96, 4, ''],
    ['jumpSpeed', '跳躍水平上限', 48, 12, 144, 4, '']
  ];
  var PHYS = {};
  PHYS_DEF.forEach(function (d) { PHYS[d[0]] = d[2]; });
  var enemySpeedAcc = 0;
  // 漢堡選單（左上，追加）：作弊勾選／物理參數／跳關
  (function initBurger() {
    var btn = document.getElementById('burgerBtn');
    var menu = document.getElementById('burgerMenu');
    if (!btn || !menu) return;
    var wasPaused = false;
    function openMenu() {
      menu.hidden = false;
      wasPaused = paused;
      if (state === 'play') { paused = true; syncPauseBtn(); }
    }
    function closeMenu() {
      menu.hidden = true;
      if (state === 'play' && !wasPaused) { paused = false; syncPauseBtn(); }
      needDraw = true;
    }
    btn.addEventListener('click', function () {
      ensureAudio();
      if (menu.hidden) openMenu(); else closeMenu();
    });
    document.getElementById('burgerClose').addEventListener('click', closeMenu);
    function bindCheat(id, key) {
      var el = document.getElementById(id);
      el.addEventListener('change', function () { cheat[key] = el.checked; });
    }
    bindCheat('cheatNoDmg', 'noDmg');
    bindCheat('cheatInvincible', 'invincible');
    bindCheat('cheatInfLives', 'infLives');
    bindCheat('cheatMultiJump', 'multiJump');
    var list = document.getElementById('physList');
    PHYS_DEF.forEach(function (d) {
      var row = document.createElement('div'); row.className = 'phys-row';
      var lab = document.createElement('div'); lab.className = 'pl';
      lab.textContent = d[1];
      var val = document.createElement('div'); val.className = 'pv';
      var slider = document.createElement('input');
      slider.type = 'range'; slider.min = d[3]; slider.max = d[4];
      slider.step = d[5]; slider.value = d[2];
      slider.setAttribute('aria-label', d[1]);
      var reset = document.createElement('button');
      reset.type = 'button'; reset.className = 'pr'; reset.textContent = '原版';
      function show() {
        val.innerHTML = PHYS[d[0]] + d[6] +
          ' <small>原版 ' + d[2] + d[6] + '</small>';
      }
      slider.addEventListener('input', function () {
        PHYS[d[0]] = +slider.value; show();
      });
      reset.addEventListener('click', function () {
        PHYS[d[0]] = d[2]; slider.value = d[2]; show();
      });
      row.appendChild(lab); row.appendChild(val);
      row.appendChild(slider); row.appendChild(reset);
      list.appendChild(row); show();
      d._slider = slider; d._show = show;
    });
    document.getElementById('physResetAll').addEventListener('click', function () {
      PHYS_DEF.forEach(function (d) {
        PHYS[d[0]] = d[2];
        if (d._slider) { d._slider.value = d[2]; d._show(); }
      });
    });
    var grid = document.getElementById('levelGrid');
    '123456789ABCDEFG'.split('').forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = c;
      b.setAttribute('aria-label', '跳到 LEVEL ' + c);
      b.addEventListener('click', function () {
        ensureAudio();
        // 跳關（追加）：保留分數／命數／武器，只換關卡；energy 依 loadLevel 回滿
        loadLevel(i);
        menu.hidden = true; paused = false; syncPauseBtn(); needDraw = true;
      });
      grid.appendChild(b);
    });
  })();

  // ---------------- 全域狀態 ----------------
  var state = 'titus';
  var stateTime = 0;
  var paused = false;
  var mode = 'beginner', modeSel = 0; // 0 beginner / 1 expert（原版 DS:0xB193）
  var score = 0, lives = 2, energy = 3, subEnergy = 5, bonusMask = 0;
  var toolMask = 0, toolTimer = 0, bonusFlash = 0, next1UpCount = 0;
  var foodInv = new Array(110).fill(0); // 食物庫存 DS:0x6C0E，過關結算
  var foodCollected = 0, secretsFound = 0;
  // 完成率計數（0x2A70/72/74/76，D105）
  var compSecretTotal = 0, compSecretFound = 0;
  var compFoodTotal = 0, compFoodFound = 0, clearFoodCount = 0;
  var menuIdle = 0; // MENU閒置：27EC>=270單位≈360邏輯幀進demo（D077/R7）
  // MOTIF捲動（研究B §4a）：每vblank視窗左移4px=背景右移；垂直正弦積分
  var motifH = 0, motifY = 0, motifPhase = 2, motifAcc = 0;
  function resetMotif() { motifH = 0; motifY = 0; motifPhase = 2; motifAcc = 0; }
  function stepMotif() { // mode/password每邏輯幀推進vblank累積器（70Hz模式常數）
    motifAcc += 70 * (adlibSpeed ? STEP_ADLIB : STEP_MS) / 1000;
    while (motifAcc >= 1) {
      motifAcc--; motifH -= 4;
      motifPhase = (motifPhase + 1) & 0xFF;
      motifY = (motifY + (SIN_TABLE[motifPhase] >> 4)) % 200; // sar積分、週期漂移-127
    }
  }
  // 27EC計數模型（R10）：timer tick約18.21Hz（SB）/16.41Hz（AdLib），
  // 邏輯幀24.275/21.882Hz，兩模式每邏輯幀皆約+0.75單位
  var tick27EC = 0;
  var pwHistory = []; // 密碼失敗移位暫存（後門 D106）
  // demo 錄製/重播（0x0FB1/0x90C5，D108/D109）：RLE [keys,dur]
  var demoData = null, demoMode = false, demoIdx = 0, demoLeft = 0;
  var demoPrevKeys = 0, recRuns = null, recLevel = 0, recMode = 'beginner';
  var darknessStep = 0, darknessDir = 0; // 黑暗 palette 步進（D110）
  var bonusPending = false, toolPending = false; // 集滿幀尾處理（D040/D044）
  var levelIndex = 0, returnLevel = null;
  var passwordInput = '', passwordError = 0;
  var castleNext = null, mapNext = null;
  var MAP_MARKERS = [[5,85],[81,95],[120,127],[152,147],[233,138],[329,113],[425,106],[532,178],[606,108],[606,80]];
  // RNG1（0x286D: ax+=0x9248後ror3；狀態DS:0x28BD初值0x1234，
  // 載入不重播種、跨關持續，R3；原版直接呼叫點僅trail更新）
  var rngState = 0x1234;
  function rng() {
    rngState = (rngState + 0x9248) & 0xFFFF;
    rngState = ((rngState >> 3) | (rngState << 13)) & 0xFFFF;
    return rngState;
  }
  function rngRange(n) { return rng() % n; }
  // RNG2（0x3BC0，狀態DS:0x2CE8-2CEC，回傳al）：每載入關卡重播種
  // (0x3F3)+風粒子填表抽512次(B020/R3)，loadLevel內重置
  var rng2State = [0x05, 0x22, 0x86, 0x8D, 0xE5];
  function rng2() {
    var st = rng2State;
    var dx = ((st[3] | (st[4] << 8)) + st[0]) & 0xFFFF;
    st[3] = dx & 0xFF; st[4] = dx >> 8;
    st[0] = (st[0] + 3 + (dx >> 8)) & 0xFF;
    st[1] = (2 * (st[1] + st[2]) + st[0]) & 0xFF; // bl=2CE9; bl+=2CEA; bl+=bl; bl+=al
    st[2] = (st[2] ^ st[0] ^ st[1]) & 0xFF;
    return st[1];
  }

  // 逐關亮盤 DAC（靜態提取 tables）與暗盤 DS:0xACB3（D110）
  var PALETTES = [[[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [16, 40, 56], [40, 0, 8], [5, 5, 5], [56, 48, 8], [0, 24, 16], [8, 32, 12], [8, 48, 24], [16, 16, 16], [24, 24, 24], [32, 32, 32], [40, 40, 40], [56, 56, 56]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [24, 24, 36], [40, 0, 8], [0, 0, 0], [56, 48, 8], [24, 28, 44], [24, 36, 44], [40, 48, 56], [52, 32, 20], [0, 24, 20], [0, 36, 28], [20, 52, 44], [60, 60, 56]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [12, 8, 20], [40, 0, 8], [0, 0, 0], [56, 48, 8], [0, 14, 0], [0, 20, 0], [0, 26, 0], [12, 10, 2], [20, 24, 20], [28, 32, 32], [44, 40, 44], [60, 60, 56]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [16, 40, 56], [40, 0, 8], [4, 4, 0], [56, 48, 8], [24, 0, 0], [40, 4, 0], [60, 20, 0], [52, 32, 20], [32, 20, 36], [40, 28, 60], [44, 44, 60], [52, 56, 60]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [16, 40, 56], [40, 0, 8], [4, 4, 4], [56, 48, 8], [0, 16, 16], [0, 32, 16], [8, 48, 8], [20, 8, 0], [0, 24, 20], [0, 36, 28], [20, 52, 44], [60, 60, 60]], [[0, 0, 0], [60, 36, 20], [44, 12, 0], [28, 8, 4], [60, 48, 40], [40, 0, 8], [4, 4, 4], [60, 44, 8], [8, 24, 0], [24, 32, 12], [40, 44, 16], [52, 24, 16], [36, 8, 24], [44, 24, 36], [52, 36, 48], [60, 52, 56]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [16, 40, 56], [40, 0, 8], [4, 4, 4], [56, 48, 8], [0, 20, 20], [0, 32, 20], [8, 48, 28], [52, 32, 20], [4, 8, 28], [16, 20, 48], [20, 36, 56], [44, 52, 60]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [40, 52, 60], [40, 0, 8], [4, 4, 4], [56, 48, 8], [0, 20, 24], [0, 32, 28], [0, 48, 40], [8, 20, 12], [20, 28, 20], [32, 40, 32], [40, 48, 40], [56, 60, 56]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [36, 40, 60], [40, 0, 8], [4, 4, 4], [56, 48, 8], [0, 24, 16], [8, 32, 12], [8, 48, 24], [20, 16, 12], [28, 24, 20], [36, 32, 28], [44, 40, 36], [60, 56, 52]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [44, 40, 60], [40, 0, 8], [4, 4, 4], [56, 48, 8], [28, 0, 20], [44, 20, 28], [60, 28, 28], [12, 16, 24], [16, 20, 32], [20, 28, 44], [28, 40, 52], [44, 56, 60]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [16, 40, 56], [40, 0, 8], [0, 0, 0], [56, 48, 8], [0, 24, 16], [8, 32, 12], [8, 48, 24], [16, 16, 16], [24, 24, 24], [32, 32, 32], [40, 40, 40], [56, 56, 56]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [16, 40, 56], [40, 0, 8], [0, 0, 0], [56, 48, 8], [0, 20, 0], [0, 32, 0], [8, 48, 8], [52, 32, 20], [28, 8, 8], [40, 20, 20], [60, 40, 40], [56, 56, 56]], [[0, 0, 0], [56, 40, 32], [40, 24, 16], [32, 16, 8], [16, 40, 56], [40, 0, 8], [0, 0, 0], [56, 48, 8], [0, 20, 0], [0, 32, 0], [8, 48, 8], [52, 32, 20], [20, 24, 28], [28, 32, 36], [40, 40, 44], [56, 56, 56]]];
  var DARK_PAL = [[0,0,0],[15,18,24],[12,15,21],[9,12,18],[0,15,18],
    [12,12,18],[0,0,0],[0,21,24],[0,12,12],[0,15,15],[6,18,18],
    [0,9,12],[0,12,18],[0,15,24],[0,18,27],[15,21,27]];
  function dac8(v) { return (v << 2) | (v >> 4); }
  function updateDarkness() {
    // 步進計數器（0x697A）：每幀step+1，分量朝目標移動step（夾差）
    if (!darknessDir) return;
    darknessStep = Math.min(60, darknessStep + 1);
    darkness = darknessDir > 0 ? darknessStep / 60
                               : 1 - darknessStep / 60;
    if (darknessStep >= 60) {
      darkness = darknessDir > 0 ? 1 : 0;
      darknessTarget = darkness; darknessDir = 0;
    }
  }
  function applyDarknessLUT() {
    if (darkness <= 0) return; // 淡出完成（dir歸0/step=60）不得再套全暗 LUT
    if (darknessStep <= 0 && darkness <= 0) return;
    if (darknessDir < 0 && darknessStep >= 60) return;
    var step = darknessDir > 0 ? darknessStep
             : (darknessDir < 0 ? 60 - darknessStep : 60);
    if (step <= 0) return;
    var map = {};
    var pals = [PALETTES[0]];
    if (lv && PALETTES[lv.palette]) pals.push(PALETTES[lv.palette]);
    pals.forEach(function (pal) {
      pal.forEach(function (c, i) {
        var key = (dac8(c[0]) << 16) | (dac8(c[1]) << 8) | dac8(c[2]);
        var d = DARK_PAL[i];
        var out = c.map(function (v, k) {
          var nv = v + Math.max(-step, Math.min(step, d[k] - v));
          return dac8(Math.max(0, Math.min(63, nv)));
        });
        map[key] = out;
      });
    });
    var img;
    try { img = ctx.getImageData(0, 0, W, H); }
    catch (e) { // file:// canvas taint 降級罩層
      ctx.fillStyle = 'rgba(4,6,36,' + (0.72 * darkness) + ')';
      ctx.fillRect(0, 0, W, H); return;
    }
    var px = img.data;
    for (var i = 0; i < px.length; i += 4) {
      var key2 = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
      var o = map[key2];
      if (o) { px[i] = o[0]; px[i + 1] = o[1]; px[i + 2] = o[2]; }
    }
    ctx.putImageData(img, 0, 0);
  }
  function setState(s) {
    state = s; stateTime = 0;
    if (s === 'mode' || s === 'password') resetMotif(); // 每畫面重置（0x99AF）
    if (s === 'present') initPresent();
    document.body.dataset.state = s;
    pressed = {}; // 只清邊緣；按住狀態跨狀態保留（原版鍵盤陣列不清除）
    renderMenuTouch();
  }
  function confirmAction() {
    if (state === 'titus' || state === 'present') advanceTitle();
    else if (state === 'levelclear') nextLevel();
    else if (state === 'map') { var mn = mapNext; mapNext = null; loadLevel(mn); }
    else if (state === 'castle') toMenu();
    else if (state === 'theend') setState('photo'); // THEEND->照片（0x5249）
    else if (state === 'photo' || state === 'gameover' || state === 'menu2') toMenu();
  }
  function renderMenuTouch() {
    var box = document.getElementById('menuTouch');
    if (!box) return;
    box.innerHTML = '';
    box.className = state === 'password' ? 'pw' : '';
    var items = [];
    if (state === 'titus' || state === 'present') {
      items = [['繼續', 'wide', confirmAction]];
    } else if (state === 'menu2') {
      ctx.drawImage(images.menu2, 0, 0); // attract標題（D109）
    } else if (state === 'menu') {
      items = [['開始遊戲', 'wide', function () { handleClick(160, 130); }],
               ['密碼', 'wide', function () { handleClick(160, 160); }]];
    } else if (state === 'mode') {
      items = [['初學者', '', function () { handleClick(160, 90); }],
               ['專家', '', function () { handleClick(160, 120); }],
               ['返回', 'wide', function () { toMenu(); }]];
    } else if (state === 'password') {
      '0123456789ABCDEF'.split('').forEach(function (c) {
        items.push([c, '', function () { handlePasswordKey({ key: c }); }]);
      });
      items.push(['刪除', '', function () { handlePasswordKey({ key: 'Backspace' }); }]);
      items.push(['確認', 'span2', function () { handlePasswordKey({ key: 'Enter' }); }]);
      items.push(['返回', '', function () { handlePasswordKey({ key: 'Escape' }); }]);
    } else if (state === 'levelclear' || state === 'map') {
      items = [['繼續', 'wide', confirmAction]];
    } else if (state === 'castle') {
      items = [[(castleNext !== null && castleNext !== undefined) ? '繼續' : '回選單',
                'wide', confirmAction]];
    } else if (state === 'gameover' || state === 'theend' || state === 'photo' || state === 'menu2') {
      items = [['回選單', 'wide', confirmAction]];
    }
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'menu-btn' + (it[1] ? ' ' + it[1] : '');
      b.textContent = it[0];
      b.setAttribute('aria-label', it[0]);
      b.addEventListener('click', function () { ensureAudio(); it[2](); });
      box.appendChild(b);
    });
  }
  document.body.dataset.state = state;
  renderMenuTouch();

  function handleClick(x, y) {
    if (state === 'titus' || state === 'present') { advanceTitle(); }
    else if (state === 'menu') {
      if (y > 118 && y < 145) startModeSelect();
      else if (y >= 145 && y < 172) { passwordInput = ''; passwordError = 0; setState('password'); playMusic('CODE'); }
    } else if (state === 'mode') {
      if (y > 70 && y < 105) startGame('beginner');
      else if (y >= 105 && y < 140) startGame('expert');
    } else if (state === 'gameover' || state === 'theend' || state === 'photo' || state === 'castle') {
      confirmAction();
    } else if (state === 'levelclear') {
      nextLevel();
    }
  }
  function advanceTitle() {
    if (state === 'titus') { setState('present'); playMusic('PRESENTA'); }
    else if (state === 'present') toMenu();
  }
  function toMenu() {
    // 原版回選單不清 score/foodInv（D100，疑原版疏漏照抄）；
    // gameover 路徑另清 score（見 respawn/confirmAction 處理）。
    // 選單音樂維持 PRESENTA，不換 PRES（D075；PRES 為關卡曲）
    demoMode = false; menuIdle = 0;
    castleNext = null;
    setState('menu');
    playMusic('PRESENTA');
  }
  function startModeSelect() { setState('mode'); } // 保留上次 modeSel（D079，B193 殘值）
  function startGame(m, startLevel) {
    mode = m;
    // 開局不清 score/foodInv/next1UpCount(DS:0x6C08)（D083，0x334；僅 lives/bonus/tool/weapon）
    lives = 2; energy = 3; subEnergy = 0;
    bonusMask = 0; toolMask = 0; toolTimer = 0; bonusFlash = 0;
    modeSel = m === 'expert' ? 1 : 0;
    // demo 錄製開局填終止符（D108）：新緩衝存關卡/專家
    if (!demoMode) {
      recRuns = []; recLevel = startLevel || 0; recMode = m;
      demoData = { level: recLevel, mode: recMode, runs: recRuns };
    }
    weapon = 0; // weapon/BONUS/工具只在開局清除（0x33F），跨關保留
    returnLevel = null;
    var idx = startLevel || 0;
    if ((idx === 8 || idx === 9) && mode !== 'expert') {
      // CASTLE 是 beginner 結局（0x35C）：顯示後回選單，永不進 9/A；
      // expert 直接進關。原版不換音樂、無疊字。
      castleNext = null;
      setState('castle');
    } else if (idx < 10) { mapNext = idx; setState('map'); playMusic('CARTE'); }
    else loadLevel(idx);
  }
  function handlePasswordKey(e) {
    if (passwordError > 0) return true;
    if (/^[0-9a-fA-F]$/.test(e.key) && passwordInput.length < 4) {
      passwordInput += e.key.toUpperCase();
      return true;
    }
    if (e.key === 'Backspace') { passwordInput = passwordInput.slice(0, -1); return true; }
    if (e.key === 'Enter' && passwordInput.length === 4) { tryPassword(); return true; }
    if (e.key === 'Escape') { toMenu(); return true; }
    return false;
  }
  // 原版密碼公式 code(i)=rol16(((i xor 0x55A3)*checksum), 旋轉量)，
  // checksum 依原版機器 BIOS 而異、映像內無固定表；HTML 版以
  // checksum=1、rol3 產生（HTML 適配揭露，D107）。i: beginner=關號、
  // expert=關號+10，含 i=20（expert 第 11 關）。
  function passwordFor(i) {
    // rol3 對齊 386+（D107）；checksum=1 為 HTML 適配明標
    // （原版 checksum 依 BIOS 而異，映像無固定值）
    var v = ((i ^ 0x55A3) & 0xFFFF);
    v = ((v << 3) | (v >> 13)) & 0xFFFF;
    return ('000' + v.toString(16).toUpperCase()).slice(-4);
  }
  function startByPasswordIndex(i) {
    if (i <= 9) startGame('beginner', i);
    else if (i <= 19) startGame('expert', i - 10);
    else startGame('expert', 10);
  }
  function tryPassword() {
    var val = parseInt(passwordInput, 16);
    // 後門（D106，0x9C65）：前三筆失敗 DEAD/ADDE、C0DE、F00D 後，
    // 第四筆 0001-0015 接受 i=值-1
    if (pwHistory.length >= 3 &&
        (pwHistory[pwHistory.length - 3] === 0xDEAD ||
         pwHistory[pwHistory.length - 3] === 0xADDE) &&
        pwHistory[pwHistory.length - 2] === 0xC0DE &&
        pwHistory[pwHistory.length - 1] === 0xF00D &&
        val >= 1 && val <= 0x15) {
      pwHistory = [];
      startByPasswordIndex(val - 1);
      return;
    }
    for (var i = 0; i <= 20; i++) {
      if (passwordInput === passwordFor(i)) {
        pwHistory = [];
        startByPasswordIndex(i);
        return;
      }
    }
    pwHistory.push(val); // 失敗移位暫存（0x9CBF）
    if (pwHistory.length > 3) pwHistory.shift();
    passwordError = 140; // 錯誤密碼等 0x8C 幀後回選單（0x9BC3）
  }

  // ---------------- 常數表（反編譯證實值） ----------------
  var JUMP_TABLE = [-65, -51, -35, -20, -10, -5, -2, -1, 0];
  // 武器表 DS:0x7B00：冷卻 / 傷害 / flags（bit0 投射）
  var WEAPON_CD = [2, 6, 6, 12];
  var WEAPON_DMG = [25, 30, 20, 30];
  var WEAPON_SFX = [5, 0, 10, 10];
  var RUN_SEQ = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
  // 玩家動畫序列 DS:0x7CDB 指標表（每邏輯幀推進一格 0x6592，
  // 負值迴圈已換算 loop 起點；狀態改變重置 0x657B、idle 子動畫 0x6564）
  var PLAYER_SEQ = {
    0: { s: [9], loop: 0 },
    1: { s: RUN_SEQ, loop: 0 },
    2: { s: [11, 11, 11, 11, 12], loop: 4 },
    3: { s: [34, 34, 35, 35, 36, 36, 36], loop: 0 },
    4: { s: [21,21,21,21,22,22,22,22,23,23,23,23,24,24,24,24,
             19,19,19,19,20,20,20,20], loop: 0 },
    5: { s: [18,18,18,18,18,17,17,17,17,17], loop: 0 },
    6: { s: [37,37,37,38,38,38,14,14,14], loop: 0 },
    7: { s: [15,15,15,35,35,35,16,16,16], loop: 0 },
    8: { s: [33], loop: 0 },
    16: { s: [6,6,6,7,7,7,6,6,6,6,7,7,7,7,6,6,6,6,6,7,7,7,7,7], loop: 14 },
    17: { s: [9,9,9,9,10,10,10,10,9,9,9,9,8,8,8,8], loop: 0 },
    18: { s: [25,25,26,26,27,27,28,28], loop: 4 },
    19: { s: [29,29,29,31,31,31], loop: 0 },
    32: { s: [47], loop: 0 },
    33: { s: [39,39,40,40,41,41,42,42,43,43,44,44], loop: 0 }
  };
  // 武器實體表 DS:0x79EC/7A2E/7A70/7AB8（0x6291 依玩家圖查格）：
  // [武器圖, dx, dy]，dx 面向右相對錨點、dy 負=上方；缺格=無武器
  var WEAPON_ENT = [
    { 34:[58,-11,-16], 35:[59,-7,-25], 36:[60,23,-2], 37:[61,-11,-3],
      38:[62,-8,-21], 14:[63,18,-27], 15:[64,-8,-18], 16:[65,9,10] },
    { 34:[235,-15,-31], 35:[236,6,-15], 36:[240,26,10], 37:[238,-20,0],
      38:[236,6,-15], 14:[239,25,-20], 15:[235,-14,-31], 16:[237,18,21] },
    { 34:[67,-8,-39], 35:[67,-2,-30], 36:[68,12,-13], 37:[68,-2,-30],
      14:[68,0,-32], 15:[67,-8,-37], 16:[68,6,-3] },
    { 34:[274,-8,-19], 35:[275,-2,-10], 36:[276,12,3], 37:[277,-2,-10],
      14:[276,0,-12], 15:[274,-8,-17], 16:[274,6,17] }
  ];
  // 分數表 DS:0xA34F 內部值 ×10 顯示
  var SCORE_VALUES = [100, 200, 300, 500, 600, 700, 750, 800, 1000, 2000,
                      5000, 8000, 10000, 20000, 30000, 60000, 100000];
  var POPUP_COUNT = [1, 2, 3, 4, 6, 8, 0, 0]; // DS:0xA3ED
  // 食物 sprite 110-219 結算分（顯示值；索引表 DS:0xA371 + 值表重算）
  var FOOD_SCORE = [
    100000,60000,20000,30000,10000,10000,20000,30000,100,100,
    100,100,100,100,100,100,100,100,500,500,
    300,300,200,200,500,300,500,500,500,300,
    500,100,100,100,100,100,200,300,300,500,
    500,200,500,500,200,500,8000,200,100,500,
    200,500,300,300,300,100,500,300,200,100,
    300,500,200,200,200,300,500,200,500,500,
    100,2000,5000,1000,1000,2000,5000,1000,800,1000,
    8000,5000,600,750,600,800,700,600,600,700,
    800,600,8000,800,500,750,750,750,750,500,
    750,5000,800,700,700,8000,5000,1000,2000,100];
  // 敵人動畫序列目錄 DS:0xA86B（34 組 type:sprite，負值=迴圈位移/2 格，
  // 每邏輯幀推進一格；p=後續階段、d=死亡序列）
  var ENEMY_SEQ = {"0:352":{"s":[352,-2],"p":[[350,350,350,350,349,349,349,349,351,351,351,351,349,349,349,349,-32]],"d":[354,-2]},"1:317":{"s":[317,-2],"p":[],"d":[317,-2]},"2:318":{"s":[318,319,-2],"p":[[318,-2]],"d":[329,-2]},"2:319":{"s":[319,-2],"p":[[318,-2]],"d":[329,-2]},"3:366":{"s":[366,366,367,367,368,368,369,369,318,-2],"p":[[319,-2],[320,320,321,321,322,322,323,323,-16],[328,328,324,324,325,325,326,326,327,327,-16]],"d":[329,-2]},"4:318":{"s":[318,319,-2],"p":[],"d":[329,-2]},"5:330":{"s":[330,331,-4],"p":[[332,333,-4]],"d":[334,-2]},"5:331":{"s":[331,-4],"p":[[332,333,-4]],"d":[334,-2]},"6:331":{"s":[331,-4],"p":[],"d":[334,-2]},"6:453":{"s":[453,453,453,454,454,454,455,455,455,454,454,454,-24],"p":[],"d":[456,-2]},"6:454":{"s":[454,454,454,455,455,455,454,454,454,-24],"p":[],"d":[456,-2]},"7:331":{"s":[331,-4],"p":[[330,331,-4]],"d":[334,-2]},"7:402":{"s":[402,402,402,402,403,403,403,403,-24],"p":[[404,-2]],"d":[402,-2]},"8:341":{"s":[341,-2],"p":[[340,-2],[341,-2]],"d":[340,-2]},"8:342":{"s":[342,-2],"p":[[343,343,344,344,342,342,-12],[343,343,344,344,342,342,-12]],"d":[342,-2]},"8:345":{"s":[345,-2],"p":[[346,346,346,346,348,-2],[348,348,348,348,347,-2]],"d":[346,-2]},"8:349":{"s":[349,-2],"p":[[352,352,353,-2],[352,-2]],"d":[354,-2]},"8:396":{"s":[396,396,396,396,396,396,397,397,397,397,397,397,-24],"p":[[399,-2],[400,-2]],"d":[401,-2]},"8:397":{"s":[397,397,397,397,397,397,-24],"p":[[399,-2],[400,-2]],"d":[401,-2]},"9:313":{"s":[313,313,314,314,315,315,314,314,-16],"p":[],"d":[316,-2]},"9:314":{"s":[314,314,315,315,314,314,-16],"p":[],"d":[316,-2]},"9:335":{"s":[335,335,336,336,-8],"p":[],"d":[339,-2]},"9:336":{"s":[336,336,-8],"p":[],"d":[339,-2]},"9:355":{"s":[355,355,356,356,357,357,-12],"p":[],"d":[358,-2]},"9:356":{"s":[356,356,357,357,-12],"p":[],"d":[358,-2]},"9:382":{"s":[382,382,383,383,384,384,-12],"p":[],"d":[385,-2]},"9:383":{"s":[383,383,384,384,-12],"p":[],"d":[385,-2]},"9:441":{"s":[441,441,441,442,442,442,443,443,443,-18],"p":[],"d":[444,444,445,445,446,446,450,450,451,451,447,447,-20]},"10:370":{"s":[370,-2],"p":[[370,370,370,371,371,371,372,372,372,373,373,373,374,374,374,375,375,375,-12],[375,375,375,376,376,376,377,377,377,378,378,378,378,-2]],"d":[375,-2]},"10:381":{"s":[381,-2],"p":[[380,380,380,380,379,379,379,379,312,312,312,312,315,315,315,315,313,313,313,314,314,314,315,315,315,314,314,314,-24],[312,312,379,379,380,380,381,381,-2]],"d":[316,-2]},"10:386":{"s":[386,-2],"p":[[387,387,387,388,388,388,389,389,389,390,390,390,391,391,391,392,392,392,393,393,393,394,394,394,-24],[390,390,389,389,388,388,387,387,386,386,-2]],"d":[395,-2]},"11:359":{"s":[359,359,359,360,360,360,359,359,359,360,360,360,359,359,359,360,360,360,361,361,362,362,363,363,364,364,-8],"p":[],"d":[365,-2]},"12:355":{"s":[355,355,356,356,357,357,-12],"p":[],"d":[358,-2]},"12:440":{"s":[440,448,449,-4],"p":[],"d":[444,444,445,445,446,446,450,450,451,451,447,447,-20]}};
  var SPAWN_B4 = {0:0x07,1:0x17,2:0x05,3:0x37,4:0x05,5:0x05,6:0x05,7:0x05,
                  8:0x05,10:0x17,11:0x37,12:0x8F}; // type9 = 記錄值|0x05
  var TYPE10_OFFSETS = [120, 100, -90, 110, -120, 40, 80, 60]; // DS:0xA33F
  // type4 sin/cos 表 DS:0x6F8C/0x708C（振幅64，0x7D84 查表 sar2 後 imul 半徑 sar4）
  var SIN_TABLE = [0, 1, 3, 4, 6, 7, 9, 10, 12, 14, 15, 17, 18, 20, 21, 23, 24, 25, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 54, 55, 56, 57, 57, 58, 59, 59, 60, 60, 61, 61, 62, 62, 62, 63, 63, 63, 63, 63, 63, 63, 64, 63, 63, 63, 63, 63, 63, 63, 62, 62, 62, 61, 61, 60, 60, 59, 59, 58, 57, 57, 56, 55, 54, 54, 53, 52, 51, 50, 49, 48, 47, 46, 45, 44, 42, 41, 40, 39, 38, 36, 35, 34, 32, 31, 30, 28, 27, 25, 24, 23, 21, 20, 18, 17, 15, 14, 12, 10, 9, 7, 6, 4, 3, 1, -1, -2, -4, -5, -7, -8, -10, -11, -13, -15, -16, -18, -19, -21, -22, -24, -25, -26, -28, -29, -31, -32, -33, -35, -36, -37, -39, -40, -41, -42, -43, -45, -46, -47, -48, -49, -50, -51, -52, -53, -54, -55, -55, -56, -57, -58, -58, -59, -60, -60, -61, -61, -62, -62, -63, -63, -63, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -63, -63, -63, -62, -62, -61, -61, -60, -60, -59, -58, -58, -57, -56, -55, -55, -54, -53, -52, -51, -50, -49, -48, -47, -46, -45, -43, -42, -41, -40, -39, -37, -36, -35, -33, -32, -31, -29, -28, -26, -25, -24, -22, -21, -19, -18, -16, -15, -13, -11, -10, -8, -7, -5, -4, -2];
  var COS_TABLE = [64, 63, 63, 63, 63, 63, 63, 63, 62, 62, 62, 61, 61, 60, 60, 59, 59, 58, 57, 57, 56, 55, 54, 54, 53, 52, 51, 50, 49, 48, 47, 46, 45, 44, 42, 41, 40, 39, 38, 36, 35, 34, 32, 31, 30, 28, 27, 25, 24, 23, 21, 20, 18, 17, 15, 14, 12, 10, 9, 7, 6, 4, 3, 1, 0, -2, -4, -5, -7, -8, -10, -11, -13, -15, -16, -18, -19, -21, -22, -24, -25, -26, -28, -29, -31, -32, -33, -35, -36, -37, -39, -40, -41, -42, -43, -45, -46, -47, -48, -49, -50, -51, -52, -53, -54, -55, -55, -56, -57, -58, -58, -59, -60, -60, -61, -61, -62, -62, -63, -63, -63, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -64, -63, -63, -63, -62, -62, -61, -61, -60, -60, -59, -58, -58, -57, -56, -55, -55, -54, -53, -52, -51, -50, -49, -48, -47, -46, -45, -43, -42, -41, -40, -39, -37, -36, -35, -33, -32, -31, -29, -28, -26, -25, -24, -22, -21, -19, -18, -16, -15, -13, -11, -10, -8, -7, -5, -4, -2, 0, 1, 3, 4, 6, 7, 9, 10, 12, 14, 15, 17, 18, 20, 21, 23, 24, 25, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 54, 55, 56, 57, 57, 58, 59, 59, 60, 60, 61, 61, 62, 62, 62, 63, 63, 63, 63, 63, 63, 63];
  // 一般踩踏 popup 表 DS:0xA3E1（word 偏移 stage+1）：奇數 stage 才出現，
  // sprite 224/225/301/302/303 非 74-90 分數 sprite，0x8A9F 不加分（僅浮字）
  var STOMP_POPUP = {1:224, 3:225, 5:301, 7:302, 9:303};
  // LEVEL6 部件表（每組 2 部件 x,y,sprite；索引3 為受擊閃爍幀）
  var L6_PARTS_A = [[[937,2004,420],[977,1977,421]],[[930,1958,422],[948,1951,423]],
                    [[918,1930,424],[950,1948,425]],[[992,1941,438],[0,0,-1]]]; // DS:0xA481 a326
  var L6_PARTS_B = [[[981,1985,426],[1018,1974,427]],[[1000,1960,428],[1023,1928,429]],
                    [[985,1947,430],[1023,1960,431]],[[1029,1961,439],[0,0,-1]]]; // DS:0xA4B1 a325
  var L6_PART_C = [[995,1907,432],[996,1905,433],[996,1907,434]]; // DS:0xA4E1 a324
  // Kong 五部件複合表 DS:0xA56D 19組[root,body,head,arm,back]，
  // sprite 含 0x8000 預翻轉；相對座標由偏移查表 DS:0xA6E9 合成
  // （未翻轉朝左）；序列 DS:0xA423 起 12 入口（第九輪提取）
  var KONG_COMPOSITE = [[418,410,405,415,416],[418,410,406,413,416],[418,410,406,412,416],[417,409,406,413,33181],[418,411,406,413,33181],[418,409,33176,414,33182],[418,410,408,412,33181],[418,410,405,414,33182],[418,409,405,414,33181],[419,409,405,414,33181],[418,409,405,414,416],[419,409,405,413,416],[419,411,405,414,33181],[419,411,405,413,33181],[419,411,405,413,416],[418,410,408,412,33181],[418,410,407,414,33181],[418,410,407,413,33182],[419,410,405,33184,33181]];
  var KONG_PART_POS = [[[0,0],[-5,-21],[-10,-43],[-27,-6],[4,-2]],[[0,0],[-5,-21],[-10,-43],[-37,-36],[4,-2]],[[0,0],[-5,-21],[-10,-43],[-35,-41],[4,-2]],[[0,0],[-10,-37],[-11,-61],[-45,-52],[23,-58]],[[0,0],[-10,-24],[-18,-33],[-46,-22],[16,-31]],[[0,0],[-8,-23],[-9,-47],[-50,-46],[36,-51]],[[0,0],[-5,-21],[-10,-43],[-35,-41],[19,-39]],[[0,0],[-5,-21],[-10,-43],[-49,-43],[36,-43]],[[0,0],[-8,-23],[-9,-47],[-50,-46],[25,-44]],[[0,0],[-19,-16],[-20,-40],[-61,-39],[14,-37]],[[0,0],[-8,-23],[-9,-47],[-50,-46],[10,-7]],[[0,0],[-19,-16],[-20,-40],[-54,-31],[-1,0]],[[0,0],[-21,-16],[-29,-25],[-71,-21],[5,-23]],[[0,0],[-21,-16],[-29,-25],[-57,-14],[5,-23]],[[0,0],[-21,-16],[-29,-25],[-57,-14],[-9,14]],[[0,0],[-5,-21],[-10,-43],[-35,-41],[19,-39]],[[0,0],[-5,-21],[-10,-43],[-49,-43],[19,-39]],[[0,0],[-5,-21],[-10,-43],[-37,-36],[36,-43]],[[0,0],[-16,-14],[-21,-36],[-36,8],[8,-32]]];
  var KONG_SEQS = {
    0xA423:[0,0,0,0,0,0,64,64,64,64,64,64,-12],
    0xA430:[0,0,0,64,64,64,-6],
    0xA437:[16,80,16,17,81,17,16,80,16,17,81,17,16,80,16,17,81,17,0,0,64,64,0,0,64,64,0,0,64,64,0,0,64,64,-34],
    0xA45A:[3,-1],0xA45C:[4,-1],0xA45E:[7,-1],
    0xA460:[13,13,13,14,14,14,-6],0xA467:[13,13,12,12,-4],
    0xA46C:[13,13,14,14,-4],0xA471:[18,18,82,18,14,14,78,14,-8],
    0xA47A:[5,-1],0xA47C:[5,5,15,15,-4]};
  // LEVEL A script 資料 DS:0xA500 起（段表 0xA4F5、反應段 0xA530/0xA53C）
  var LA_SCRIPT = [0, 86, 165, 2, 0, 23, 165, 2, 0, 60, 165, 1, 0, 255, 255, 232, 255, 0, 0, 23, 165, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 232, 3, 3, 3, 253, 3, 3, 3, 3, 3, 3, 3, 241, 0, 0, 255, 3, 3, 254, 3, 0, 0, 0, 3, 3, 3, 3, 0, 254, 0, 3, 3, 3, 0, 0, 3, 3, 3, 231, 4, 4, 4, 4, 4, 4, 4, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 255, 0, 0, 0, 0, 234, 162, 1, 154, 1, 149, 1, 159, 1, 160, 1, 23, 164, 11, 164, 5, 164, 255, 163, 17, 164, 162, 1, 154, 1, 150, 1, 157, 1, 160, 1, 23, 164, 11, 164, 5, 164, 255, 163, 17, 164, 162, 1, 154, 1, 150, 1, 156, 1, 160, 1, 23];
  var LA_SEGMENTS = [[0xA517,5],[0xA556,1],[0xA517,3],[0xA556,2],[0xA517,2],[0xA53C,1]];

  // ---------------- 關卡狀態 ----------------
  var lv = null, camX = 0, camY = 0, frame = 0, hScroll = 0;
  var frameSuppressInc = false; // update內loadLevel當幀不遞增（新關首幀讀0）
  var updating = false;
  // 第九輪相機狀態（0x5844-0x59B8）：behavior 可變（gate 清除）、
  // gate byte6 凍結、垂直/水平鎖存與錨點
  var behState = 0, scrollFreeze = 0, vLatch = 0, vAnchor = 0, hLatch = 0;
  var player = null, enemies = [], items = [], platforms = [], popups = [];
  var projectiles = [], particles = [], kong = null, boss = null;
  var weapon = 0, checkpoint = null, levelTimer = 0;
  var curDmg = 20; // DS:0x7B15 目前傷害凍結值，開局初值20（0x344）
  var hasLighter = false, darkness = 0, darknessTarget = 0, shake = 0;
  var secretState = {}, secretCooldown = 0, gateWindow = 0;
  var shiftingState = [], type10Rot = 0, type0Alt = 1;
  var clearDest = null, clearQueue = [], clearFoods = [], clearDone = false;
  var clearScan = 110; // 結算round-robin掃描（D037）
  var clearSecret = false, clearAnim = null;
  var windForce = 0, windStage = 0; // LEVEL G風力（A019，僅idx15指標非終止）
  var WIND_SEG = [[440, 1, 40], [880, 6, 100], [1320, 1, 255]]; // DS:0x2D72
  var windSlots = new Uint16Array(256); // 風粒子位置表DS:0x6CA5（C109）
  var windPixels = []; // 本幀待繪風粒子（螢幕座標）
  var chainDots = [], lastChainDots = 0; // type2/3/4鏈點20槽DS:0x7DE2（B015）
  var trailDots = []; // trail 20項stride8 DS:0x6EA5（D120），永不消失
  var kongSeqTargetPersist = 0; // Kong A3FD跨關保留（B128，靜態初值0）
  var secretTileCell = null; // p2&0x20 踩踏秘密磚單格記錄（C046）
  var projSeq = 0;

  function remapSprite(sprite, offset) {
    // 載入重映射 0x4363：sprite>=offset ? sprite-offset+312 : sprite
    return sprite >= offset ? sprite - offset + 312 : sprite;
  }
  function loadLevel(idx, preserve) {
    levelIndex = idx;
    lv = window.LEVELS[idx];
    if (!preserve) {
      lv.tm = lv.tmOrig.slice();
      // 載入套用秘密外觀磚 sc[0]（0x408E xchg）；命中還原 sc[1]
      lv.secrets.forEach(function (sc) {
        if (sc[3] !== 255 && sc[4] !== 255 && sc[4] < lv.height)
          lv.tm[sc[4] * 256 + sc[3]] = sc[0];
      });
    } else if (preserve.tm) lv.tm = preserve.tm;
    hasLighter = false; darkness = 0; darknessTarget = 0;
    darknessStep = 0; darknessDir = 0;
    if (!preserve) {
      // 完成率逐關算術（D105，0x408E/0x4254/0x4282）
      var secTotal = lv.secrets.filter(function (sc) {
        return sc[3] !== 255 && sc[4] !== 255;
      }).length;
      // D105結案：110-117與128-219計入、118-127翅膀不計（0x4254）
      var foodTotal = lv.items.filter(function (it) {
        return (it.sprite >= 110 && it.sprite <= 117) ||
               (it.sprite >= 128 && it.sprite <= 219);
      }).length;
      if (idx <= 10) {
        compSecretTotal = secTotal; compSecretFound = 0;
        compFoodTotal = foodTotal; compFoodFound = 0;
      } else {
        compSecretTotal >>= 1; compFoodTotal >>= 1; // 已收集不清
        compSecretTotal += secTotal; compFoodTotal += foodTotal;
      }
      if (idx < 10 && ([255,12,11,10,255,255,255,255,255,14])[idx] !== 255) {
        compSecretTotal <<= 1; compFoodTotal <<= 1;
      }
    }
    checkpoint = preserve && checkpoint ? checkpoint : null;
    levelTimer = 0; windForce = 0; windStage = 0; secretTileCell = null;
    // 載入清除（0x5425清6BC0..6C07 + 0x3E8-0x402）：frame載入清零、
    // 首幀更新讀0繪製後1（研究C §5.1相位靜態可定）；type0Alt重置。
    // RNG2路徑分流（研究C §5.3）：正常進關填表512抽後重播種、
    // type10Rot=0；死亡還原（preserve.death）只填表不重播種、
    // type10Rot保留（還原後RNG2自填表後狀態續行）。
    frame = 0; frameSuppressInc = updating; type0Alt = 1;
    if (!(preserve && preserve.death)) type10Rot = 0;
    for (var wi = 0; wi < 256; wi++)
      windSlots[wi] = (rng2() << 8) | rng2();
    if (!(preserve && preserve.death))
      rng2State = [0x05, 0x22, 0x86, 0x8D, 0xE5];
    windPixels = []; chainDots = []; trailDots = [];
    popups = []; lastPopup = null; // A33A模型適配：清槽同步清參照（研究A §3.1）
    projectiles = []; particles = [];
    secretState = (preserve && preserve.secretState) || {};
    secretCooldown = 0; gateWindow = 0;
    energy = 3; subEnergy = 0; // 每關 energy=3、subEnergy 清 0（0x5425/0x5496）
    toolTimer = 0; bonusFlash = 0; gateWindow = 0; // 跨關清除（0x5425）
    player = {
      x: lv.start[0], y: lv.start[1], vx: 0, vy: 0, dir: 1,
      onGround: false, crouch: false, attackTime: 0, attackCd: 0,
      jumpPhase: 0, invuln: 0, animTime: 0, pantTime: 0, moveTime: 0,
      dead: 0, deadTimer: 0, runAnim: 0, fallFrames: 0, landRecover: 0,
      charge: 0, wing: false, wingEnergy: 0, look: false, shift: 0,
      attackState: 0, attackFrame: 0, attackHitDone: false, stun: 0,
      attackLatch: false, // 6BCC反相閂鎖（B059，type6/Kong怒氣讀取）
      skidTime: 0, wingPhase: 0, wingCount: 0, wingLift: 0, onPlatform: false,
      animId: -1, seqIdx: 0, curSprite: 9, breatheT: 0, weaponEnt: null,
      _move: 0, _jumpHeld: false
    };
    if (preserve && preserve.checkpoint) {
      player.x = preserve.checkpoint.x;
      player.y = preserve.checkpoint.y;
      checkpoint = preserve.checkpoint;
    }
    enemies = lv.enemies.map(function (e, i) {
      var sprite = remapSprite(e.sprite, lv.enemySpriteOffset);
      var b4 = e.type === 9 ? (e.unknown1 | 0x05) : (SPAWN_B4[e.type] || 0x05);
      if (e.type === 9 && idx === 6) b4 |= 0x80; // 第 7 關 type9
      return {
        idx: i, type: e.type, sprite: sprite, curSprite: sprite,
        x: e.x, y: e.y, sx: e.x, sy: e.y, rect: e.rect || null,
        hp: e.hp !== undefined ? e.hp : e.param5,
        b4: b4, b6: e.b6 !== undefined ? e.b6 : e.pause,
        byte7: e.byte7 || 0, scoreIdx: e.scoreIdx !== undefined ? e.scoreIdx : e.score_idx,
        extra: e.extra || [], flag80: !!e.flag80,
        vx: 0, vy: 0, state: 0, t: 0, spawned: false,
        recordAlive: !(preserve && preserve.enemiesDead && preserve.enemiesDead[i]),
        deadState: false, flashWhite: 0, blink: 0, stompCount: 0,
        origHp: e.hp !== undefined ? e.hp : e.param5,
        origB4: b4, misc: 0,
        seqPhase: -1, seqIdx: 0, eventFlag: false, grounded: false,
        angle: 0, angleDir: 1, anglePhase: 0, timer2: 0,
        vxStore: e.type === 9 && e.extra && e.extra[4] !== undefined
          ? (e.extra[4] > 127 ? e.extra[4] - 256 : e.extra[4]) : 0,
        fx: e.x * 8, fy: e.y * 8, velx8: 0, vely8: 0, randTimer: 0,
        _seqEvent: false, _t10placed: false, slot: -1, drawn: false,
        suppressRespawn: false
      };
    });
    items = lv.items.filter(function (it) {
      return it.sprite !== 32767 && it.sprite !== 65535; // 空槽 0x7FFF
    }).map(function (it, i) {
      var taken = false;
      if (preserve && preserve.itemsTaken) {
        taken = !!preserve.itemsTaken[it.x + ',' + it.y + ',' + it.sprite];
        // 例外 sprite 重生不恢復、會重置（0x5171）
        if ([66, 97, 118, 222, 223, 235, 277].indexOf(it.sprite) >= 0) taken = false;
      }
      var spr = it.sprite;
      if (preserve && preserve.itemsState && preserve.itemsState[i]) {
        // 保存記錄本身全表還原（D048），例外sprite重置taken
        spr = preserve.itemsState[i].sprite;
        taken = preserve.itemsState[i].taken;
        if ([66, 97, 118, 222, 223, 235, 277].indexOf(spr) >= 0) taken = false;
      } else if (preserve) {
        if (spr === 278 && (toolMask & 2)) spr = 279;
      }
      return { x: it.x, y: it.y, sprite: spr, taken: taken, idx: i,
               flip: !!it.flip, falling: false, vx: 0, vy: 0, cool: 0,
               bobS: 0, bobOff: 0, flashFrame: -1,
               staticFood: (spr >= 110 && spr <= 117) ||
                           (spr >= 128 && spr <= 219) };
    });
    platforms = lv.platforms.filter(function (p) { return p.sprite !== 65535; })
      .map(function (p) {
        return { x: p.x, y: p.y, sx: p.x, sy: p.y,
                 sprite: remapSprite(p.sprite, lv.enemySpriteOffset),
                 behavior: p.behavior, speed: p.speed, distance: p.distance,
                 dropDelay: p.drop_delay !== undefined ? p.drop_delay : p.dropDelay, // 記錄 byte9（state2 重置用）
                 delayByte13: (p.raw && p.raw.length > 13) ? p.raw[13] : (p.drop_delay !== undefined ? p.drop_delay : p.dropDelay), // 記錄 byte13 延遲初值（第十五輪深挖：18 筆 behavior8 byte9==byte13）
                 t: 0, dx: 0, dy: 0, falling: false, vy: 0, standTime: 0,
                 vel: 0, counter: 0, phase: 0, state8: 0, residual: 0,
                 standingPrev: false, _inSlot: true,
                 delay: (p.raw && p.raw.length > 13) ? p.raw[13] : ((p.drop_delay !== undefined ? p.drop_delay : p.dropDelay) || 0) };
      });
    shiftingState = (preserve && preserve.shiftingState) ? preserve.shiftingState
      : lv.shifting.filter(function (r) { return r[0] !== 255; })
        .map(function (r) {
          return { rec: r, steps: r[8], active: false, done: false };
        });
    kong = null; boss = null;
    behState = lv.scrollBehavior; scrollFreeze = 0;
    vLatch = 0; hLatch = 0; hScroll = 0;
    if (lv.kong && lv.kong.state === 0) { // 通用 Kong（LEVEL3/9）
      kong = { x: lv.kong.x, y: lv.kong.y, left: lv.kong.left,
               right: lv.kong.right, param: lv.kong.param,
               health: lv.kong.health, maxHealth: lv.kong.health,
               state: 0, vx: 0, vy: 0, timer: 0, anger: 0, hitCd: 0, lastHitFrame: -1000,
               flash: 0, dead: false, grounded: false,
               // B128：A3FD跨關保留、6C06每關清0；seqTarget=0視同A423
               seqTarget: kongSeqTargetPersist, seqPrev: 0, seqCursor: 0,
               group: 0, seqByte: 0, parts: [] };
      buildKongParts(kong);
    } else if (idx === 5) { // LEVEL6特殊實體（0x6F65，部件x918-1030）
      // C118結案：LEVEL6 Kong記錄state255為死資料，boss部件座標為
      // 寫死表DS:0xA481起，與記錄x176/y1952無換算關係，勿誤用
      // gate 前不啟動（0x6A3B：behavior&0xFE==0 才跑）；計數器初值
      // 於 gate 觸發時寫入（0x55B0）：hits=5、a326=1、a327=110、a328=8
      boss = { kind: 'level6', x: 970, y: 1960, health: 150, active: false,
               stage: 0, hits: 5, timer: 0, hitCd: 0, flash: 0, dead: false,
               a320: 0, a324: 0, a325: 0, a326: 1, a327: 110, a328: 8,
               parts: [] };
      updateBossParts();
    } else if (idx === 9) { // LEVEL A script boss（0x6D0E，health 24）
      boss = { kind: 'levelA', x: 210, y: 80, health: 24, timer: 0,
               hitCd: 0, flash: 0, dead: false, segIdx: 0, scriptPtr: null,
               delay: 0, counter: 3, frameVal: 0 };
    }
    initCamera();
    setState('play');
    paused = false;
    syncPauseBtn();
    playMusic(lv.music);
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function maxCamX() {
    var hard = 236 * 16;
    if (lv && player && player.x <= (lv.scrollLimit + 20) * 16) {
      return Math.min(hard, lv.scrollLimit * 16);
    }
    return hard;
  }
  function maxCamY() { return Math.max(0, (lv.height - 11) * 16); }
  function vScrollStep(d) {
    if (d <= 5) return 1;
    if (d <= 23) return 2;
    if (d <= 50) return 3;
    if (d <= 63) return 4;
    if (d <= 72) return 5;
    if (d <= 79) return 6;
    if (d <= 85) return 7;
    if (d <= 88) return 8;
    if (d <= 91) return 9;
    if (d <= 93) return 10;
    if (d <= 95) return 11;
    if (d === 96) return 12;
    if (d === 97) return 13;
    if (d === 98) return 14;
    return 16;
  }
  // 相機（第九輪照 0x5844-0x59B8 轉寫）：鎖存式錨點＋軟上限閘門。
  // scrollLimitY 不是 maxCamY：淺層（player.y<=(L+11)*16）下捲只在
  // camTileY<=L 時允許、camTileY>=L+2 鎖存中強制上捲；深層解除。
  function camTileX() { return Math.floor(camX / 16); }
  function camTileY() { return Math.floor(camY / 16); }
  function scrollDownPx(dl) { // 下捲原語 0x358E，false=被硬上限擋
    if (camTileY() >= lv.height - 11) return false;
    camY += dl;
    if (camTileY() >= lv.height - 11) camY = maxCamY();
    return true;
  }
  function scrollUpPx(dl) { // 上捲原語 0x3544（camTileY=0 即擋，原版怪癖）
    if (camTileY() === 0) return false;
    camY -= dl; return true;
  }
  function scrollRightTile() { // 右捲原語 0x3616，水平軟上限同構
    var cap = (lv.scrollLimit < Math.floor(player.x / 16) - 20)
      ? 236 : lv.scrollLimit;
    if (camTileX() >= cap) return false;
    camX += 16; return true;
  }
  function scrollLeftTile() {
    if (camTileX() === 0) return false;
    camX -= 16; return true;
  }
  // C071負距離步長表DS:0x7862..0x78C1（表前96位元組，索引dist+96）；
  // 僅強制上捲分支可達dist[-96,-1]，尾端0/70/121照原版。維持淨位移
  // 不照抄次像素byte溢位（研究C §4裁決建議A案：溢位屬未定義行為、
  // 畫面依賴VGA頁面殘留不可驗證；B案夾一步sub+16待張書維裁決明標）。
  // R2：前景副表/2DF0在386+與主表同表，舊死碼已刪。
  var VSTEP_PRE = [
    28,16,16,49,16,59,16,48,28,34,32,27,32,50,40,33,
    32,40,20,21,16,32,16,31,16,30,24,28,40,32,20,30,
    20,35,20,62,28,25,28,25,28,25,20,16,20,18,16,14,
    52,41, 8,22,12,23,12,23,12,23,16,23,12,24,16,24,
    16,24,16,23,16,27,16,27,16,24,12,24,16,20,25,28,
    32,27,24,29,24,38,20,34,16,26,23,23, 0, 0,70,121];
  function vStep(dist) {
    if (dist < 0) return VSTEP_PRE[Math.max(-96, dist) + 96];
    return vScrollStep(dist); // 恆用主表（386+對齊，R2）
  }
  function updateCameraV(snap) {
    if (!snap && (behState & 4)) { scrollDownPx(1); return; } // 自動下捲
    if (player.vy === 0) vLatch = 0;
    var dy = Math.floor(player.y / 16) - camTileY();
    function setA(a) { vAnchor = a; vLatch = (vLatch + 1) & 0xFF; }
    if (player.vy !== 0) {
      if (dy >= 9) setA(3); else if (dy <= 2) setA(8);
    } else if (!(behState & 1)) {
      if (dy >= 10) setA(9); else if (dy <= 3) setA(8);
    } else {
      if (dy >= 8) setA(7); else if (dy <= 5) setA(6);
    }
    if (!vLatch) return;
    var L = lv.scrollLimitY, sub = camY - camTileY() * 16;
    var shallow = player.y <= (L + 11) * 16;
    if (shallow && camTileY() >= L + 2) { // 強制上捲（不看 anchor/dy）
      var dl = snap ? 16
        : vStep((camTileY() + vAnchor) * 16 - (player.y - sub));
      if (!scrollUpPx(dl)) vLatch = 0;
      return;
    }
    if (vAnchor === dy) { vLatch = 0; return; }
    if (vAnchor > dy) {
      var dl2 = snap ? 16
        : vStep((camTileY() + vAnchor) * 16 - (player.y - sub));
      if (!scrollUpPx(dl2)) vLatch = 0;
    } else {
      if (shallow && camTileY() > L) { vLatch = 0; return; } // 軟閘門
      var dl3 = snap ? 16
        : vStep((player.y - sub) - (camTileY() + vAnchor) * 16);
      if (!scrollDownPx(dl3)) vLatch = 0;
    }
  }
  function updateCameraH() {
    var dx = Math.floor(player.x / 16) - camTileX();
    if (dx >= 0 && dx < 20 && !player.onPlatform && player.vx === 0) {
      hLatch = 0; return;
    }
    if (hLatch === 0) {
      if (player.vx > 0) { if (dx >= 16) hLatch = 1; }
      else if (player.vx < 0) { if (dx <= 4) hLatch = 2; }
      else if (dx >= 10) hLatch = 1; // vx=0 原版 dx>=10（C058）
      else if (dx <= 4) hLatch = 2;
      return; // 觸發幀不捲
    }
    if (hLatch === 1) {
      if (dx <= 5) { hLatch = 0; return; }
      if (!scrollRightTile()) hLatch = 0;
    } else {
      if (dx >= 15) { hLatch = 0; return; }
      if (!scrollLeftTile()) hLatch = 0;
    }
  }
  function updateCameraSnap(snap) {
    if (scrollFreeze) return;
    if (!(behState & 2)) updateCameraH(); // 水平先於垂直
    updateCameraV(snap);
  }
  function updateCamera() {
    // look 捲動（0x5F93）：bit1 或凍結時不捲，走原語受軟上限
    if (player.look && !player.onPlatform && !(behState & 2) && !scrollFreeze) { // 平台不捲、空中亦捲（A029/C061）
      var dx = Math.floor(player.x / 16) - camTileX();
      if (player.dir > 0 && dx > 2) scrollRightTile();
      else if (player.dir < 0 && dx < 17) scrollLeftTile();
    }
    updateCameraSnap(false);
    camX = clamp(camX, 0, 236 * 16);
    camY = clamp(camY, 0, maxCamY()); // 保險 clamp 只到硬上限
  }
  function initCamera() { // 0x3CD3 snap 迴圈（軟上限生效）
    camX = 0; camY = 0; vLatch = 0; hLatch = 0; hScroll = 0;
    if (scrollFreeze) return;
    var guard = 0;
    do { updateCameraSnap(true); }
    while ((vLatch || hLatch) && ++guard < 10000);
    if (!(behState & 2) && Math.floor(player.x / 16) - camTileX() >= 12)
      for (var i = 0; i < 10; i++) scrollRightTile();
  }

  // ---------------- Tile 屬性 ----------------
  // p0: 1 側牆、2 即死；p1: 1-5 地面（2/3/4 摩擦 shift 1/2/3）、6 即死；
  // p2: 低 nibble 1 天花板、2 即死，bit0x40 前景、0x20 秘密、0x10 塵土；
  // p3: 斜坡高度（0x6821 公式）。
  function tileAt(tx, ty) {
    if (tx < 0 || tx >= 256 || ty < 0 || ty >= lv.height) return 0;
    return lv.tm[ty * 256 + tx];
  }
  function propAt(tx, ty, which) {
    return lv.props[which][tileAt(tx, ty)];
  }
  function slopeHeight(px, p3) {
    if (!(p3 & 0x30)) return p3 & 15; // p3 低值常數高度（C052，0x6821）
    var t = Math.floor((px % 16) / 3);
    return (p3 & 0x10) ? (p3 & 15) + t : (p3 & 15) - t;
  }
  function groundYAt(px, py, vy) {
    var tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    // 下磚斜坡延續（0x67F6）：腳下 p1=0、vy=0、下磚 p3 斜坡<16 站下磚面
    // （tile121 雪坡/樹冠 47 格；落下 vy>0 穿過是原版行為）
    if (vy === 0 && propAt(tx, ty, 1) === 0) {
      var p3d = propAt(tx, ty + 1, 3);
      if (p3d !== 0) { // 下磚延續 p3!=0（C036）
        var hd = slopeHeight(px, p3d);
        if (hd < 16) return (ty + 1) * 16 + hd;
      }
    }
    for (var y = Math.max(0, ty); y < lv.height; y++) {
      var top = propAt(tx, y, 1);
      if (top === 5 && gateWindow > 0) continue; // 門磚窗內落下穿過（0x684C）
      if (top >= 1 && top <= 5) {
        var p3 = propAt(tx, y, 3);
        if (!p3 && y > 0) { // 上磚斜坡延續（0x6665）
          var p3u = propAt(tx, y - 1, 3);
          if (p3u !== 0) { // 上磚延續 p3!=0（C051）
            var hu = slopeHeight(px, p3u);
            if (hu < 16) return (y - 1) * 16 + hu;
          }
        }
        return y * 16 + slopeHeight(px, p3);
      }
    }
    return lv.height * 16 + 64;
  }
  function groundShiftAt(px, py) {
    var tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    for (var y = Math.max(0, ty); y < lv.height; y++) {
      var top = propAt(tx, y, 1);
      if (top >= 1 && top <= 5) {
        return top === 2 ? 1 : top === 3 ? 2 : top === 4 ? 3 : 0;
      }
    }
    return 0;
  }
  function solidAt(px, py) { // p0=1 側牆（0x6740）
    return propAt(Math.floor(px / 16), Math.floor(py / 16), 0) === 1;
  }
  function ceilingAt(px, py) { // p2 低 nibble 1（0x687A）
    return (propAt(Math.floor(px / 16), Math.floor(py / 16), 2) & 15) === 1;
  }
  // 即死磚三路徑（0x67B6，不扣 energy 不擊退、無敵/翅膀不擋），
  // 採樣照原版 0x5CA6 入口索引（積分後、snap 前）：
  // p1=6 查腳下磚 (xtile,ytile)；p2 低 nibble=2 查頭列 (xtile,ytile-2)
  // 且 vy<=0、ytile>=2（第十一輪更正第十輪 yt-1）；p0=2 查側欄
  // x+sign(vx)*9（vx=0 中心欄），列數=ceil(玩家sprite高/16)（1-3列），
  // y<=0 不查 p0。碰刺即死是原版行為（熊HP15一擊亦原版，見清單）。
  function deadlyTileCheck(p, sample) {
    var sx0 = sample ? sample.x : p.x, sy0 = sample ? sample.y : p.y;
    var side = sample ? sample.side : (p.vx > 0 ? 9 : p.vx < 0 ? -9 : 0);
    var xt = Math.floor(sx0 / 16), yt = Math.floor(sy0 / 16);
    if (propAt(xt, yt, 1) === 6) return true;
    if (p.vy <= 0 && yt >= 2 && (propAt(xt, yt - 2, 2) & 15) === 2) return true;
    if (p.y > 0) {
      var sx = Math.floor((sx0 + side) / 16);
      var h = (window.SPRITE_META.sizes[p.curSprite] || [16, 35])[1];
      var rows = Math.ceil(h / 16);
      for (var r = yt - 1; r >= Math.max(0, yt - rows); r--)
        if (propAt(sx, r, 0) === 2) return true;
    }
    return false;
  }
  // D032（第十六輪，張書維裁決滿槽刷分bug照原版複製）：分數32-bit
  // 內部值回繞（顯示x10，mod 42949672960）；1UP不在加分當下即時給，
  // 延後幀尾HUD點check1Up（0x47A3）一次檢查、單一popup227嘗試，
  // 在食物/擊殺popup之後搶槽（研究A §5.3）。
  function addScore(v) { score = (score + v) % 42949672960; }
  function check1Up() { // play步進幀尾呼叫一次（0x454->0x47A3）
    var q = Math.floor(score / 250000); // div25000內部值=顯示門檻250000
    if (q <= next1UpCount) return;
    // 原版div商>0xFFFF會#DE當機（顯示分>約16.38億，極端刷取才可達）；
    // JS不複製當機、命封頂99，明標分歧（研究A §6）
    lives = Math.min(99, lives + (q - next1UpCount));
    next1UpCount = q;
    if (player) addPopupSprite(227, player.x, player.y); // 單一嘗試
  }
  function dynSlotCount() { // 動態32槽DS:0x50A4（D032：popup16槽
    // DS:0x544C與動態完全分開、不計入；滿槽刷分bug照原版複製，
    // 靜態食物清除取決於popup分配成功（0x8A9F/0x87E0），動態只拾一次）
    var n = particles.length;
    items.forEach(function (it) {
      if (!it.taken && (it.bossItem || it.bossDrop || it.falling || it.idx >= 900)) n++;
    });
    return n;
  }
  function dynSlotFree() { return dynSlotCount() < 32; }
  var lastPopup = null; // DS:0xA33A最近成功分配的popup槽（D032）
  function addPopupSprite(sprite, x, y) {
    if (popups.length >= 16) return null; // 滿槽不建、不動lastPopup（0x8ACF）
    var pp = { x: x, y: y, sprite: sprite, t: 0, remain: 44 }; // 壽命word
    popups.push(pp); lastPopup = pp; return pp;
  }
  function agePopups() { // 0x62EF：老化在拾取/擊殺之前（主迴圈0x41C）
    popups = popups.filter(function (pp) {
      pp.t++; // 上升1px/幀（繪製y-pp.t）
      pp.remain = (pp.remain - 1) & 0xFFFF; // word遞減，恰減到0才釋放；
      return pp.remain !== 0; // 被stale扣成負值=實質永久佔槽（照抄）
    });
  }
  var PARTICLE_VEL = [[48,-128],[-48,-128],[32,-144],[-32,-144],[16,-160],[-16,-160]];
  function spawnParticles(x, y, count, sprite) {
    // 0x8F45 速度模式循環、life198（D034/B105）
    for (var i = 0; i < count; i++) {
      if (!dynSlotFree()) return;
      var v = PARTICLE_VEL[i % 6];
      particles.push({ x: x, y: y, sprite: sprite || 70,
                       vx: v[0], vy: v[1], t: 0, life: 198 });
    }
  }

  // ---------------- 受傷 / 死亡 / 重生 ----------------
  function hurtPlayer(source, fromX) {
    var p = player;
    if (p.invuln > 0 || p.dead) return;
    if (cheat.invincible) return; // 追加作弊：無敵不受傷（不扣血不擊退）
    // 擊退先於扣 energy（0x85BB）：vy=-128、vx=-4*原vx、硬直22幀、無敵44（A100）
    // 擊退強度為追加物理參數（預設100%=原版值）
    p.vy = Math.round(-128 * PHYS.knockback / 100);
    p.vx = Math.round((source === 'kong' ? (p.x < fromX ? -128 : 128)
                                          : -4 * p.vx) * PHYS.knockback / 100);
    p.invuln = 44; p.stun = 22; p._hurtFrame = frame;
    p.attackState = 0; p.attackTime = 0; p.attackLatch = false; // B059受傷清6BCC；跳躍phase不重置（0x85BB）
    var hadWing = p.wing;
    if (p.wing) { p.wing = false; p.wingPhase = 0; } // 受傷清翅膀（0x85E9）
    playSfx(source === 'kong' ? 1 : 9); // 敵人接觸 9、Kong 身體 1
    if (source === 'kong') {
      // Kong 接觸扣 subEnergy 借位（0x8424）、shift=3、翅膀保留
      if (hadWing) { p.wing = true; }
      p.shift = 3;
      if (!cheat.noDmg) { subEnergy--;
      if (subEnergy < 0) { subEnergy = 5; energy--; } }
    } else if (!hadWing && !cheat.noDmg) energy--; // 翅膀中只失翅膀不扣（0x85E9）
    if (energy < 0) killPlayer();
  }
  function killPlayer() {
    var p = player;
    if (p.dead) return;
    p.dead = 1;
    p.deadTimer = 0;
    p.deadVy = 15;
    p.vx = (p.x - Math.floor(camX / 16) * 16 < 160) ? 5 : -5; // 磚對齊門檻（A109）
    // 原版 0x67BA：lives=0 時不扣命不清 energy、設 gameover；否則扣命+energy=0
    if (!cheat.infLives && (lives <= 0 || p._forceGameOver)) {
      p._forceGameOver = true;
    } else {
      energy = 0;
      if (!cheat.infLives) lives--; // 死亡開始即扣；無限命作弊不扣
    }
    playSfx(7); // 死亡音效 7，不切音樂
  }
  function respawn() {
    if (demoMode || player._forceGameOver || lives < 0) {
      // gameover 清 score/next1UpCount（0x5251，D083/D101 demo 同路徑）
      score = 0; next1UpCount = 0; demoMode = false;
      setState('gameover');
      playMusic('BOULA');
      return;
    }
    // 保存道具/敵人狀態重載本關（0x5171），例外 sprite 在 loadLevel 重置
    var itemsTaken = {};
    var itemsState = [];
    items.forEach(function (it) {
      if (it.taken) itemsTaken[it.x + ',' + it.y + ',' + it.sprite] = true;
      if (it.idx < 900) itemsState[it.idx] = { sprite: it.sprite, taken: it.taken };
    });
    var enemiesDead = {};
    enemies.forEach(function (e) { if (!e.recordAlive) enemiesDead[e.idx] = true; });
    var keepCheckpoint = checkpoint;
    foodInv = new Array(110).fill(0); foodCollected = 0; clearFoodCount = 0; // 重生清食物庫存（A110）
    if (secretTileCell) { // 還原踩踏秘密磚後清除記錄（C046）
      lv.tm[secretTileCell.y * 256 + secretTileCell.x]--;
      secretTileCell = null;
    }
    loadLevel(levelIndex, { death: true, itemsTaken: itemsTaken, itemsState: itemsState, enemiesDead: enemiesDead,
                            checkpoint: keepCheckpoint,
                            secretState: secretState,
                            shiftingState: shiftingState,
                            tm: lv.tm });
  }

  // ---------------- 玩家動畫（第六輪：序列狀態機） ----------------
  function advancePlayerSeq(id) {
    var p = player;
    if (p.animId !== id) { p.animId = id; p.seqIdx = 0; } // 狀態改變重置（0x657B）
    var q = PLAYER_SEQ[id];
    p.curSprite = q.s[Math.min(p.seqIdx, q.s.length - 1)];
    p.seqIdx++;
    if (p.seqIdx >= q.s.length) p.seqIdx = q.loop;
    return p.curSprite;
  }
  function weaponEntFor(spr) {
    var p = player;
    if (p.wing) return null; // 翅膀近戰停用（0x8B1F）
    if (weapon < 2 && p.fallFrames > 0) return null; // 落下攻擊無武器（0x6285）
    var e = WEAPON_ENT[weapon][spr];
    if (!e) return null; // 武器2/3 上攻圖38 無此格（0x62EE）
    // 積分後座標近似原版積分前+一步位移，避免多算一步（A065/A073）
    return { sprite: e[0], x: p.x + p.dir * e[1], y: p.y + e[2] };
  }
  function attackEvent() {
    // 末格旗標 0x40：冷卻/音效/衝量/投射物（0x61D3-0x6285）
    var p = player;
    p.attackLatch = false; // B059：事件幀6BCC=0，敵人窗N+1..E
    curDmg = WEAPON_DMG[weapon] * (p.charge !== 0 ? 4 : 1); // 7B15先寫後事件
    p.attackCd = Math.round((WEAPON_CD[weapon] || 2) * PHYS.atkCd / 100); // 追加參數，預設100%
    playSfx(WEAPON_SFX[weapon]);
    if (!p.onPlatform) {
      p.vy += p.attackState === 3 ? -32 : (p.attackState === 7 ? -48 : 0);
      if (p.attackState === 7 && frame % 4 === 0) // A063
        particles.push({ x: p.x, y: p.y - 2, sprite: 53, vx: 0, vy: -16,
                         t: 0, life: 16 });
      if (p.vy < 0) p.onGround = false;
    }
    if (weapon >= 2 && projectiles.length < 4) {
      var spr = PLAYER_SEQ[p.attackState].s[p.attackFrame];
      var we = weaponEntFor(spr);
      var vx = p.dir * 208, vy = weapon === 2 ? -64 : -32;
      projectiles.push({ id: ++projSeq,
        x: (we ? we.x : p.x) + (vx >> 4), y: (we ? we.y : p.y - 24) + (vy >> 4),
        vx: vx, vy: vy, type: weapon === 2 ? 0 : 1,
        sprite: weapon === 2 ? 67 : 274, t: 0, seqIdx: 0,
        seq: weapon === 2 ? [67, 68, 69, 91] : [274, 275, 276, 277], // A076
        dmg: curDmg });
    }
  }
  function updatePlayerAnim() {
    var p = player, move = p._move || 0;
    if (p.dead) { p.curSprite = 33; p.weaponEnt = null; return; }
    if (p.stun > 0) { advancePlayerSeq(8); p.weaponEnt = null; return; }
    if (p.attackState) {
      p.animId = p.attackState;
      p.curSprite = PLAYER_SEQ[p.attackState].s[p.attackFrame];
      p.weaponEnt = p.attackHitDone ? null : weaponEntFor(p.curSprite);
      return;
    }
    p.weaponEnt = null;
    if (p.wing) {
      if (!p.onGround) { // 空中覆寫 vy<0=45、vy>=0=46（0x65CA）
        p.animId = -2; p.curSprite = p.vy < 0 ? 45 : 46;
      } else if (move !== 0) advancePlayerSeq(33);
      else advancePlayerSeq(32);
      return;
    }
    if (!p.onGround && !(p.vy === 0 && p._stateId === 0)) {
      if (p._landBounce) { p._landBounce = false; p.animId = -4; p.curSprite = 12; return; }
      if (p.vy > 0) { // 落下覆寫（0x65BC，fall>=12 為13，A039）
        p.animId = -3; p.curSprite = p.fallFrames >= 12 ? 13 : 12; return;
      }
      if (p._jumpHeld) { advancePlayerSeq(2); return; }
      if (p.crouch) { advancePlayerSeq(5); return; }
      if (move !== 0) { advancePlayerSeq(1); return; }
      return; // 空中 idle vy!=0 不換圖；vy=0 走下方 idle 分流（A026）
    }
    if (p.onGround && p.crouch && move !== 0 && Math.abs(p.vx) <= PHYS.crouchSpeed) { advancePlayerSeq(4); return; } // A133
    if (p.onGround && p.crouch && Math.abs(p.vx) <= PHYS.crouchSpeed) { advancePlayerSeq(5); return; } // A133
    // 蹲走超速走 idle 分流（A035）
    if (p.onGround && move !== 0 && !p.crouch) { advancePlayerSeq(1); return; }
    // idle 分流（0x5EEB）
    if (Math.abs(p.vx) >= 8 && (p.vx > 0) === (p.dir > 0)) {
      advancePlayerSeq(18); // 放開方向向前滑行 skid
      if (frame % 4 === 0)
        particles.push({ x: p.x, y: p.y, sprite: 53, vx: 0, vy: -16, t: 0, life: 44, noGrav: true }); // A027
      return;
    }
    if (p.vx !== 0) { p.animId = 0; p.seqIdx = 0; p.curSprite = 9; return; }
    if (p.moveTime >= 30 && !p.look) {
      advancePlayerSeq(16); // pant，計數 -3/幀（0x5F70）
      p.moveTime = Math.max(0, p.moveTime - 3);
      return;
    }
    if (p.look && !p.onPlatform) { advancePlayerSeq(19); return; }
    var bt = Math.floor(tick27EC) & 0x1FF; // 呼吸時窗27EC計數（A030/R10，週期約28.1s）
    if ((bt >= 16 && bt < 96) || (bt >= 128 && bt < 176) || bt >= 256) {
      advancePlayerSeq(17); return;
    }
    p.animId = 0; p.seqIdx = 0; p.curSprite = 9;
  }

  // ---------------- 玩家更新 ----------------
  // 輸入表 DS:0x7B7B（右16/左8/上4/下2/攻擊1，不對稱原樣）
  var INPUT_STATE = [0,3,5,7,2,6,0,0, 1,3,4,7,2,6,1,0,
                     1,3,4,7,2,6,0,0, 0,0,0,0,0,0,0,0];
  function updatePlayer() {
    var p = player;
    p.animTime++;
    if (p.invuln > 0 && p._hurtFrame !== frame) p.invuln--;
    if (p.bonusFlashT > 0) p.bonusFlashT--;
    if (bonusFlash > 0) bonusFlash--;
    if (toolTimer > 0) { toolTimer--; if (toolTimer === 7) shake = 9; }
    if (secretCooldown > 0) secretCooldown--;
    updateDarkness();
    if (pressed.f2) { // 原版 0x5A8C：設 gameover 旗標，死亡中亦可觸發
      p._forceGameOver = true;
      if (!p.dead) killPlayer();
      return;
    }
    if (p.dead) {
      p.curSprite = 33; p.weaponEnt = null;
      p.deadTimer++;
      p.x += p.vx;
      p.deadVy = Math.max(-16, p.deadVy - 1);
      p.y -= p.deadVy;
      if (p.deadTimer >= 60) respawn();
      return;
    }
    if (pressed.f1) { killPlayer(); return; }
    if (p.onGround && p.landRecover > 0) p.landRecover--;
    if (p.stun > 0 && p._hurtFrame !== frame) p.stun--;

    // 攻擊推進（閂鎖 6BCC），事件在末格（0x61D3）
    var atkLen = (p.attackState === 6 || p.attackState === 7) ? 9 : 7;
    if (p.attackState) {
      p.attackFrame++;
      if (p.attackFrame === atkLen - 1) attackEvent();
      if (p.attackFrame >= atkLen) { p.attackState = 0; p.attackFrame = 0; }
    }
    p.attackTime = p.attackState ? atkLen - p.attackFrame : 0;

    // 面向先更新，冷卻/攻擊/硬直中照翻（0x5AD6）
    if (keys.right && !keys.left) p.dir = 1;
    else if (keys.left && !keys.right) p.dir = -1;
    var bits = (keys.right ? 16 : 0) | (keys.left ? 8 : 0) |
               (keys.jump ? 4 : 0) | (keys.down ? 2 : 0) |
               (keys.attack ? 1 : 0);
    var stateId = INPUT_STATE[bits];
    if (p.attackCd > 0) stateId = 0; // 冷卻中輸入歸零（0x5B31）
    if (p.attackState) stateId = p.attackState; // 閂鎖 divert（0x61A3）
    if (p.stun > 0) stateId = 8; // 無敵>=22 強制狀態8（0x5B42）
    var dirHeld = !!(keys.right || keys.left);
    var move = (stateId === 1 || stateId === 4) ? p.dir : 0;
    if (stateId === 2 && dirHeld && !(keys.right && keys.left)) move = p.dir;
    p.look = stateId === 0 && !!(keys.look || (keys.left && keys.right));
    p.crouch = (stateId === 5 || stateId === 4);
    p._stateId = stateId;
    var gateSet = false;
    if (p.onPlatform) p.shift = 0;
    else if (p.onGround) p.shift = groundShiftAt(p.x, p.y);
    // 追加物理參數（預設＝原版 16/12/80，shift 地面摩擦等級照原版）
    var accel = Math.floor(PHYS.accel / (1 << p.shift));
    var friction = Math.floor(PHYS.friction / (1 << p.shift)); // A003 sar 取整
    var maxSpd = PHYS.maxSpeed;
    var crouchSpd = PHYS.crouchSpeed; // A133獨立滑桿，預設原版32(0x6092)
    var jumpSpd = PHYS.jumpSpeed;     // A133獨立滑桿，預設原版48(0x6180)
    function applyFriction() {
      if (p.vx > 0) p.vx = Math.max(0, p.vx - friction);
      else if (p.vx < 0) p.vx = Math.min(0, p.vx + friction);
    }
    // A018/C108風套用逐handler（0x64F3共6呼叫點）：idle/stun風→摩擦
    // 順序，攻擊/蹲/蹲走0次、移動1次、跳躍2次、翅膀空中0次
    function applyWind() { // 0x64F3：vx-=force>>3，下限-96每次各自夾
      if (levelIndex !== 15) return;
      p.vx = Math.max(-96, p.vx - (windForce >> 3));
    }
    function idleWind() { // 0x5EEB：無條件風→摩擦→空中條件第二次
      applyWind(); applyFriction();
      if (!p.onPlatform && p.vy !== 0 && p.jumpPhase > 4) applyWind();
    }
    // 翅膀空中相位：handler 不分派（0x5B7A）
    var wingAir = p.wing && p.wingPhase === 1 && !p.onGround;
    var tookOff = false;
    if (wingAir) {
      // 水平加速移至碰撞段（A012），同按朝 facing（A010）
      if (keys.down) { // 俯衝（A089）：lift-1，速度越快耐力回越多
        p.wingDive = true;
        p.wingLift = Math.max(0, (p.wingLift || 0) - 1);
        var wr = Math.abs(p.vx >> 4);
        if (p.wingLift <= 1 && p.wingEnergy < 5 * wr) p.wingEnergy += wr;
      } else {
        p.wingDive = false;
        if (keys.jump) { // A086/A087：每幀耗耐力，lift>=4 才爬升
          p.wingLift = Math.min(6, (p.wingLift || 0) + 1);
          if (p.wingLift >= 4 && p.wingEnergy > 0) p.vy = -64;
          if (p.wingEnergy > 0) p.wingEnergy--;
          if (p.wingLift === 6 && p.vy > 16) p.wingDive = true;
        } else if (p.wingEnergy > 0) p.wingEnergy--; // 滑翔亦耗耐力（A088）
      }
    } else if (p.wing && stateId !== 1 && stateId !== 2) {
      // 翅膀地面：其餘輸入走蹲下 handler（DS:0x7D6B），無攻擊
      applyFriction();
      if (p.charge <= 48) p.charge += 2; // 上限50（0x60C7 >48不加）
      gateWindow = 4; gateSet = true;
      p.crouch = true;
      p.wingCount = 0; // idle/crouch 清助跑（A082）
    } else {
      switch (stateId) {
        case 1: // 移動
          if (p.wing && Math.abs(p.vx) >= 64) { // 加速前判定（A083）
            p.wingCount = Math.min(255, p.wingCount + 1);
            if (p.wingCount === 23)
              particles.push({ x: p.x, y: p.y - 2, sprite: 53, vx: 0,
                               vy: -16, t: 0, life: 16, noGrav: true });
          }
          p.vx = clamp(p.vx + p.dir * accel, -maxSpd, maxSpd);
          applyWind(); // 0x6119（含翅膀地面移動）
          p.moveTime = Math.min(255, p.moveTime + 1);
          break;
        case 4: // 蹲走
          p.moveTime = 0;
          if (p.charge <= 48) p.charge += 2; // 上限50（0x60C7 >48不加）
          gateWindow = 4; gateSet = true;
          if (Math.abs(p.vx) > crouchSpd) idleWind(); // 超速divert idle（0x6095）
          else p.vx = clamp(p.vx + p.dir * accel, -crouchSpd, crouchSpd);
          break;
        case 5: // 蹲下（含空中）
          p.wingCount = 0; // A082（蹲走 case4 不清）
          applyFriction();
          if (p.charge <= 48) p.charge += 2; // 上限50（0x60C7 >48不加）
          gateWindow = 4; gateSet = true;
          break;
        case 2: // 跳躍水平段（0x6180 無號比較夾48）
          if (p.wing && p.onGround && p.wingCount >= 24) {
            // 起飛（A084）：vy 不改、count 清零
            p.wingPhase = 1; p.wingEnergy = 24; p.wingLift = 0;
            p.wingCount = 0; p.y -= 3; p.onGround = false; tookOff = true;
          } else if (dirHeld && !(keys.right && keys.left) &&
                     p.vx >= 0 && p.vx < jumpSpd) {
            // 未滿助跑翅膀走半力跳躍路徑、不蓄力（A071/A085）
            p.vx = clamp(p.vx + p.dir * accel, -jumpSpd, jumpSpd);
          } else if (p.vx >= jumpSpd || p.vx < 0) {
            p.vx += (p.vx > 0 ? -friction : friction);
          }
          // 0x619C/0x619F連套2次（含翅膀起飛jmp）；landRecover divert
          // idle改idleWind（0x6147不查地面）
          if (p.landRecover > 0 && !tookOff) idleWind();
          else { applyWind(); applyWind(); }
          break;
        case 3: case 6: case 7: // 攻擊 handler（0x61A3）：每幀重算7B15
          curDmg = WEAPON_DMG[weapon] * (p.charge !== 0 ? 4 : 1);
          applyFriction();
          p.moveTime = Math.min(255, p.moveTime + 1);
          if (!p.attackState && !p.wing) {
            p.attackState = stateId; p.attackLatch = true; // B059起始幀設閂鎖
            p.attackFrame = 0; p.attackHitDone = false;
            p.attackTime = stateId === 3 ? 7 : 9;
          }
          break;
        default: // idle(0x5EEB)/stun(0x5EDE)：風→摩擦（A018）
          if (stateId === 0) { p.wingCount = 0; idleWind(); } // A082
          else { applyWind(); applyFriction(); } // state8
          break;
      }
    }
    if (p.charge > 0) p.charge--; // 每幀末-1（0x5C5A）

    // 跳躍表（0x6140）：僅狀態2，冷卻/攻擊/蹲下不套
    var jumpHeld = stateId === 2 && !wingAir && !tookOff; // 翅膀半力跳（A085）
    p._move = move; p._jumpHeld = jumpHeld;
    // 追加作弊：連續跳躍——空中放開再按跳（上升緣）重啟跳躍表，不限次數；
    // 翅膀飛行（wingAir）與受傷硬直中不作用，選單文字已標明
    if (cheat.multiJump && jumpHeld && !p._jumpPrev && !p.onGround &&
        !p.wing && p.stun === 0 && !p.dead) {
      p.jumpPhase = 0; p.vy = 0; p.fallFrames = 0;
    }
    p._jumpPrev = jumpHeld;
    if (jumpHeld && p.onGround && p.landRecover === 0) {
      p.jumpPhase = 0; p.onGround = false;
    }
    if (jumpHeld && !p.onGround) {
      if (p.jumpPhase < JUMP_TABLE.length) {
        // 跳躍力為追加參數（預設100%=原版跳躍表）
        var jv = Math.round(JUMP_TABLE[p.jumpPhase] * PHYS.jumpPower / 100);
        p.vy += p.wing ? (jv >> 1) : jv; // 翅膀表值減半（A085）
        p.jumpPhase++;
      } else if (p.jumpPhase < JUMP_TABLE.length + PHYS.hang) {
        p.vy += Math.round(PHYS.gravity * 0.25); // 滯空（追加，預設0幀）
        p.jumpPhase++;
      } else {
        p.vy = Math.min(PHYS.fallMax, p.vy + PHYS.gravity);
      }
    }

    // LEVEL G風力成長移幀尾updateWind（A019），套用在各handler內（A018）
    // 水平積分 + 側牆（側欄符號照原版入口保存，牆壁預檢清vx前）
    var sideOff = p.vx > 0 ? 9 : p.vx < 0 ? -9 : 0;
    var nx = p.x + (p.vx >> 4);
    function wallAt(px) {
      // 原版只擋腳上第一列 yt-1（0x5D7A）；上列 p0=1 不擋人（頭可重疊懸空磚）
      return solidAt(px, Math.floor(p.y / 16) * 16 - 1);
    }
    if (p.vx > 0 && wallAt(nx + 9)) { nx = p.x; p.vx = 0; }
    else if (p.vx < 0 && wallAt(nx - 9)) { nx = p.x; p.vx = 0; }
    if (nx >= 8 && nx < 0xFF8 && nx < (lv.scrollLimit + 20) * 16) p.x = nx;
    // 垂直積分 + 地面
    var wasGround = p.onGround, vyBefore = p.vy;
    if (!p.onGround && p.vy > 0) p.landRecover = 6; // fallFrames 改重力後計（A050）
    if (wasGround) p._fallStartY = p.y;
    p.y += p.vy >> 4;
    var sample = { x: p.x, y: p.y, side: sideOff }; // 0x5CA6入口索引
    var gy = groundYAt(p.x, p.y, p.vy);
    var plat = platformUnder(p);
    p.onPlatform = !!plat;
    if (plat) gy = Math.min(gy, plat.y);
    // 平台站立貼頂（C084/C086 整合修）：AABB 命中時玩家 y 仍在
    // 平台 y 上方（平台圖高內），須當幀 snap 至 plat.y；否則次幀
    // overshoot 後 pl.y<p.y 被 platformUnder 跳過而穿落。
    if ((p.vy >= 0 && p.y >= gy && gy - p.y < 24) ||
        (plat && p.vy >= 0 && gy === plat.y)) {
      var drop = gy - (p._fallStartY !== undefined ? p._fallStartY : gy); // snap後（A051）
      p.y = gy;
      if (!wasGround) {
        if (vyBefore > 0) p.fallFrames++; // 落地幀計入（A050）
        if (p.fallFrames > 4)
          particles.push({ x: p.x, y: p.y - 2, sprite: 53, vx: 32, vy: -16, t: 0, life: 16 });
        if (p.fallFrames >= 20 && vyBefore > 160 && drop >= 32)
          shake = 8;
        if (p.fallFrames > 10 && !plat) { // A052 不查drop/vy
          if ((behState & 1) === 0) {
            p.vy = -32; p.onGround = false;
          } else {
            p.onGround = true; // bit0：vy 保留一幀（0x66C1）
            p._landRetain = true;
          }
          p.fallFrames = 0;
          p._landBounce = true;
        } else {
          p.vy = 0; p.onGround = true; p.jumpPhase = 0; p.fallFrames = 0;
        }
        if (p.wing) { p.wingPhase = 0; p.wingDive = false; }
      } else {
        if (p._landRetain) { p._landRetain = false; }
        p.vy = 0; p.onGround = true; p.jumpPhase = 0;
      }
      if (plat && p.onGround && plat.dy > 0) p.vy = plat.dy << 4; // 承載dy（C086，dx在平台更新套用）
    } else if (p.y < gy - 2) {
      p.onGround = false;
    }
    if (p.vy < 0) p.onGround = false;
    if (p.vy < 0 && p.y > 0 && !p.onGround) {
      // 天花板：呼叫端0x5E24擋vy>0、0x5D6B擋y<=0（C044第十五輪更正；
      // vy=0推擠0x6892目標指標[6BAD]無寫入點恆no-op，不實作玩家推擠）
      // 查頭列 yt-2 p2低nibble=1（0x687A）
      if ((propAt(Math.floor(p.x / 16), Math.floor(p.y / 16) - 2, 2) & 15) === 1) {
        p.vy = 0; // phase 不重置
        p.y = (p.y & ~15) + 16;
      }
    }
    // 空中加速/夾限移至地面判定後（A012）：同按朝facing、硬直亦加速（A010/A011）
    if (!p.onGround) {
      if (dirHeld) p.vx = clamp(p.vx + p.dir * accel, -maxSpd, maxSpd);
      else p.vx = clamp(p.vx, -maxSpd, maxSpd);
    }
    // 空中重力無條件（0x65BC->0x6510）：vy=0 照加，第七輪根因修復
    if (!p.onGround) {
      if (p.wing && p.wingPhase === 1 && !p.wingDive)
        p.vy = Math.min(PHYS.fallMax >> 3, p.vy + 4); // 翅膀上限fallMax>>3（0x6524，預設24，D051/A133）
      else
        p.vy = Math.min(PHYS.fallMax, p.vy + PHYS.gravity);
      if (p.wing && p.vy > 160) p.wingPhase = 1; // 高速落下進相位（0x5C0E）
      if (p.vy > 0) p.fallFrames++; else p.fallFrames = 0; // 重力後計（A050）
    }
    // p0分派採樣列ytile-1（0x6733）：塵土磚在地面上一列（LEVEL3 47格實證）
    if (p.onGround && (propAt(Math.floor(p.x / 16), Math.floor(p.y / 16) - 1, 2) & 0x10)) {
      // D120 trail生成（0x6733）：站在塵土磚每次落地判定生成一顆，
      // 找第一空槽、timer不初始化（沿用舊值）、滿20不生成、永不消失
      if (trailDots.length < 20)
        trailDots.push({ x: p.x << 3, y: p.y << 3, vx: 0, vy: 0,
                         timer: -86, mode: 0 }); // 表填0x55AA，timer byte0xAA有號-86
    }
    // p2&0x20 踩踏秘密磚（C046）：站上tm+1、離開還原-1，單格記錄可連鎖
    (function () {
      var tx = Math.floor(p.x / 16), ty = Math.floor(p.y / 16);
      if (secretTileCell && secretTileCell.x === tx &&
          secretTileCell.y === ty && p.onGround && !p.onPlatform) return;
      if (secretTileCell) {
        lv.tm[secretTileCell.y * 256 + secretTileCell.x]--;
        secretTileCell = null;
      }
      if (p.onGround && !p.onPlatform && ty >= 0 && ty < lv.height &&
          (propAt(tx, ty, 2) & 0x20)) {
        lv.tm[ty * 256 + tx]++;
        secretTileCell = { x: tx, y: ty };
      }
    })();
    if (deadlyTileCheck(p, sample)) { killPlayer(); return; }
    var camTileX = Math.floor(camX / 16), camTileY = Math.floor(camY / 16);
    var pTileX = Math.floor(p.x / 16), pTileY = Math.floor(p.y / 16);
    if (Math.abs(pTileY - camTileY) > 11 || Math.abs(pTileX - camTileX) > 20 ||
        p.y > (lv.height + 1) * 16 ||
        ((behState & 4) && p.y < camTileY * 16)) { // y<0 安全（0x5D13）
      if (levelIndex === 14) {
        setState('theend'); // FINAL 續播不重啟（0x5222 無音樂呼叫）
      } else killPlayer();
      return;
    }
    if (gateWindow > 0) gateWindow--; // 尾段飽和遞減（0x5C82）：蹲下幀窗=3
    updateShifting();
    updateCamera();
    updatePlayerAnim();
    if (p.attackCd > 0) p.attackCd--;
  }
  function platformUnder(p) {
    // 首承載+sprite7 AABB+平台y>玩家y+vy<=-16不清站立（C084，0x4CF9）；
    // viewport前7槽才可站（C085，_inSlot由updatePlatforms維護）
    if (p.vy <= -16) return null;
    for (var i = 0; i < platforms.length; i++) {
      var pl = platforms[i];
      if (pl._inSlot === false || pl.y < p.y) continue; // JS站立y=pl.y故允許等高
      if (aabbHit({ x: p.x, y: p.y, sprite: 7 },
                  { x: pl.x, y: pl.y, sprite: pl.sprite }, false).hit)
        return pl;
    }
    return null;
  }
  function enemyBox(e) {
    var sz = window.SPRITE_META.sizes[e.curSprite] || [32, 32];
    var an = window.SPRITE_META.anchors[e.curSprite] || [16, 32];
    var ax = an[0] > 127 ? an[0] - 256 : an[0];
    var left = e.x - ax;
    return { left: left, right: left + sz[0] / 2, w: sz[0] / 2,
             top: e.y - sz[1], bottom: e.y, h: sz[1] };
  }
  // 原版 AABB 0x8FA5：預檢 |dx|<64、|dy|<70；垂直以較下方實體高判重疊；
  // 踩踏旗標（非武器）：玩家 vy>=128 或重疊<=高/2 且較下方非玩家；
  // 水平左緣 x-anchorX（不鏡射），取較左實體寬，非武器寬/2、武器全寬。
  function aabbHit(a, b, weaponMode) {
    var miss = { hit: false, stomp: false, overlap: 0 };
    if (Math.abs(a.x - b.x) >= 64 || Math.abs(a.y - b.y) >= 70) return miss;
    var meta = window.SPRITE_META;
    var lower = a.y >= b.y ? a : b, upper = lower === a ? b : a;
    var lh = (meta.sizes[lower.sprite] || [32, 32])[1];
    if (lower.y - lh >= upper.y) return miss;
    var overlap = upper.y - (lower.y - lh);
    var stomp = false;
    if (!weaponMode) {
      if (player.vy >= 128) stomp = true;
      else if (overlap <= (lh >> 1) && !lower.isPlayer) stomp = true; // B096/D117
    }
    function leftOf(e) {
      // AABB anchor 無號 byte（B087：255 不轉 -1，繪製才有號）
      var an = (meta.anchors[e.sprite] || [16, 32])[0];
      return e.x - an;
    }
    var la = leftOf(a), lb = leftOf(b);
    var minEnt = la < lb ? a : (lb < la ? b : lower); // 等left取lower寬（B101）
    var w = (meta.sizes[minEnt.sprite] || [32, 32])[0];
    if (!weaponMode) w = w >> 1;
    if (Math.min(la, lb) + w <= Math.max(la, lb)) return miss;
    return { hit: true, stomp: stomp, overlap: overlap };
  }
  function playerEnt() {
    return { x: player.x, y: player.y, sprite: player.curSprite, isPlayer: true };
  }
  // subEnergy-- 借位 energy--（0x847E），含粒子；energy<0 死亡
  function subEnergyHit() {
    if (cheat.invincible || cheat.noDmg) return; // 追加作弊
    subEnergy--;
    if (subEnergy < 0) { subEnergy = 5; energy--; }
    particles.push({ x: player.x, y: player.y - 48, sprite: 70,
                     vx: (subEnergy & 1) ? -48 : 48, vy: -128, t: 0, life: 198 }); // A107
    if (energy < 0) killPlayer();
  }
  function attackHit(dmg) {
    // 順序（B141/D118）：敵人槽序 -> 秘密 -> Kong/Boss；Boss命中不彈跳
    var we = player.weaponEnt;
    if (!we) return false;
    var wsz = window.SPRITE_META.sizes[we.sprite] || [16, 16];
    var hx = we.x, hy = we.y - wsz[1] / 2;
    if (!player.wing) {
      var list = enemiesBySlot();
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e.spawned || e.deadState || (e.b4 & 0x10)) continue;
        if (aabbHit(we, { x: e.x, y: e.y, sprite: effSprite(e) }, true).hit) {
          damageEnemy(e, dmg, player.dir);
          if (player.vy !== 0) player.vy = -80; // 空中命中反彈（0x8B39）
          return true;
        }
      }
      if (checkSecretsHit(hx, we.y)) return true; // 秘密先於Kong（C095 y基準）
      // Kong/Boss武器判定移至updateKong/updateBoss部件重建後同幀
      // （kongBossWeaponCheck，研究C §3.3）；此處只判敵人/秘密
    } else {
      checkSecretsHit(hx, we.y);
    }
    return false;
  }
  function damageEnemy(e, dmg, dir) {
    if (e.deadState || (e.b4 & 0x10)) return;
    e.hp -= dmg;
    e.flashWhite = 1;
    e.blink = 1; // 原版一幀白閃
    if (e.hp < 0) { // HP=0 存活，借位才死（0x8E6F）
      killEnemy(e, dmg, dir);
    } else {
      e.x -= e.vx >> 2; // 擊退 x -= 敵人 vx>>2（0x8E4B）
    }
  }
  function killEnemy(e, dmg, dir, silent) {
    e.deadState = true;
    e.state = 0xFF;
    if (!silent) playSfx(2); // 222 清屏不逐隻播 sfx2
    var v = SCORE_VALUES[clamp(e.scoreIdx, 0, SCORE_VALUES.length - 1)] || 100;
    // 每 popup 各加一次分（0x8E9C/0x8A9F）；首個在敵人位、其後 x+=9 y+=7
    var count = POPUP_COUNT[(e.misc >> 3) & 7];
    if (!count) count = 1; // count=0 原版跑256次屬潛在bug，不照抄（U04）
    for (var i = 0; i < count; i++) {
      addScore(v); // 每輪照加，滿槽也加（0x8A9F先加分後找槽）
      // 首顆敵座標、後續每顆 +9/+7不論成敗（D031，0x8E9C）
      var pp = addPopupSprite(74 + clamp(e.scoreIdx, 0, 16),
                              e.x + i * 9, e.y + i * 7);
      // 壽命梯度44-4*剩餘數（0x8EC8）；滿槽失敗扣stale A33A舊槽，
      // 累計可扣至負值永久漏槽、進而無限刷（D032照抄，研究A §4）。
      // lastPopup為null不可達（滿槽必先有成功分配），guard不複製寫DS:0xC
      var target = pp || lastPopup;
      if (target) target.remain = (target.remain - 4 * (count - i)) & 0xFFFF;
    }
    setEnemyPhase(e, 'death');
    if (e.b4 & 0x01) {
      // 死亡飛出 bit3 清除，除非 (b4&0xC8)==0x88 保留（0x8F0E，F05）
      if ((e.b4 & 0xC8) !== 0x88) e.b4 &= ~0x08;
      e.vy = -Math.min(dmg || 25, 25) * 8;
      e.vx = (dir || player.dir) * Math.abs(e.vy) / 2;
    } else {
      spawnParticles(e.x, e.y, 6, 70); // B105 敵座標6粒子
      finishEnemyDeath(e);
    }
    // 無隨機食物掉落（移除自創 35%）
  }
  function finishEnemyDeath(e) {
    // 0x7F30：byte7=0；bit1=0 永久不再生成，bit1=1 可重生
    e.spawned = false; e.slot = -1; e.drawn = false; e._drawnSet = false;
    e.byte7 = 0;
    e._t10placed = false;
    if (!(e.b4 & 0x02) || e.suppressRespawn) e.recordAlive = false; // B109 223永久抑制
    else { e.deadState = false; e.state = 0; e.x = e.sx; e.y = e.sy;
           e.hp = e.origHp; e.stompCount = 0; e.misc = 0; e.b4 = e.origB4; }
  }
  function checkGates() {
    if (gateWindow <= 0 || player.wing) return false;
    var ptx = Math.floor(player.x / 16);
    var pty = Math.floor(player.y / 16); // packed 座標全等（0x56AA）
    for (var i = 0; i < lv.gates.length; i++) {
      var g = lv.gates[i];
      if (g[0] === 255) continue;
      if (ptx === g[0] && pty === g[1]) {
        player.x = g[4] * 16;
        player.y = g[5] * 16;
        player.vx = 0; player.vy = 0;
        camX = clamp(g[2] * 16, 0, 236 * 16);
        camY = clamp(g[3] * 16, 0, maxCamY()); // gate 不受軟上限
        scrollFreeze = g[6] || 0; // byte6 非0 相機凍結（6BD5）
        if (levelIndex === 5) {
          behState &= 1; // 清 bit1/bit2（0x55A9），boss 區啟動
          if (boss && boss.kind === 'level6' && !boss.active) {
            boss.active = true; boss.stage = 0; boss.hits = 5;
            boss.a320 = 0; boss.a324 = 0; boss.a325 = 0; boss.a326 = 1;
            boss.a327 = 110; boss.a328 = 8; boss.dead = false;
            items = items.filter(function (it) { return !it.bossDrop; });
            updateBossParts();
          }
        }
        gateWindow = 0;
        return true; // 無音效
      }
    }
    return false;
  }
  function secretDrop(sprite, x, y, vx, vy) {
    if (!dynSlotFree()) return; // 32槽（B018）
    items.push({ x: x, y: y, sprite: sprite, taken: false,
                 idx: 900 + items.length, falling: true,
                 vx: vx, vy: vy, cool: 0, hazard: sprite >= 300,
                 life: 198, bossItem: true }); // 通用動態（D029）
  }
  function openSecret(i) {
    var sc = lv.secrets[i];
    if (secretState[i]) return;
    secretState[i] = true;
    lv.tm[sc[4] * 256 + sc[3]] = sc[1]; // 還原原始磚（0x8DA1）
    secretsFound++; compSecretFound++; // flood 每格計（D105）
    // 全型別 flood fill 連鎖鄰格（C101，0x8C18）：直接開啟不掉物
    lv.secrets.forEach(function (o, j) {
      if (secretState[j] || o[3] === 255 || o[4] === 255) return;
      if (Math.abs(o[3] - sc[3]) <= 1 && Math.abs(o[4] - sc[4]) <= 1)
        openSecret(j);
    });
  }
  function checkSecretsHit(hx, hy) {
    var tx = Math.floor(hx / 16);
    for (var i = 0; i < lv.secrets.length; i++) {
      var sc = lv.secrets[i];
      if (sc[3] === 255 || sc[4] === 255 || secretState[i]) continue;
      if (Math.abs(sc[3] - tx) > 1 || Math.abs(sc[4] * 16 - (hy - 16)) >= 16) continue; // C095
      var type = sc[2];
      var left = secretState['n' + i];
      if (type & 0x80) {
        // bit0x80：rng2()&7重抽至非零+110=111-117（C096/R3 0x8CBA）
        var foodSpr;
        do { foodSpr = rng2() & 7; } while (foodSpr === 0);
        secretDrop(110 + foodSpr, sc[3] * 16 + 8, sc[4] * 16, 0, -112);
        openSecret(i);
        return true;
      }
      if (secretCooldown > 0) return false;
      secretCooldown = 6;
      if (type >= 64 && type <= 70) {
        if (left === undefined) left = type - 63; // 剩餘擊數，末擊剩餘type=64
        var hz = levelIndex === 3 ? 306
          : (levelIndex === 6 || levelIndex === 7) ? 300 : 308; // C097
        if (left <= 1) { // 末擊特殊型（C098）
          secretDrop(hz, sc[3] * 16, sc[4] * 16, 32, -48);
          secretDrop(hz, sc[3] * 16, sc[4] * 16, -32, -48);
          var second = levelIndex === 7 ? 310 : 229; // LEVEL8為310（C097）
          for (var k = 0; k < 4; k++)
            secretDrop(second, sc[3] * 16, sc[4] * 16, (k - 1.5) * 32, -96);
        } else { // 每擊4危害（C098）
          for (var k2 = 0; k2 < 4; k2++)
            secretDrop(hz, sc[3] * 16, sc[4] * 16, (k2 % 2 ? 48 : -48), -96);
        }
        left--;
        secretState['n' + i] = left;
        if (left <= 0) openSecret(i); // flood fill在openSecret（C101）
        return true;
      }
      // 小整數：每次掉隨機物、遞減借位還原
      var dropVal; // rng2()&0x7F，>=0x5F拒絕重抽（R3 0x8E3D）
      do { dropVal = rng2() & 0x7F; } while (dropVal >= 0x5F);
      var dropSpr = 128 + dropVal;
      secretDrop(dropSpr, sc[3] * 16 + 8, sc[4] * 16,
                 player.dir * 48, -112);
      if (left === undefined) left = type;
      left--;
      secretState['n' + i] = left;
      if (left < 0) openSecret(i);
      return true;
    }
    return false;
  }
  function updateShifting() {
    shiftingState.forEach(function (sh) {
      if (sh.done) return;
      var r = sh.rec;
      if (!sh.active) {
        var packedDiff = (Math.floor(player.x / 16) +
          (Math.floor(player.y / 16) << 8)) - (r[4] | (r[5] << 8));
        if (packedDiff >= 0 && packedDiff <= 8) {
          sh.active = true;
          shake = 7;
          // 快照 rows y-steps..y+h-1（C104，0x43AB）
          var x0 = r[0], y0 = r[1], w0 = r[2], h0 = r[3];
          sh.originY = y0;
          sh.snapshot = [];
          for (var sr = y0 - sh.steps; sr < y0 + h0; sr++) {
            var srow = [];
            for (var sc = 0; sc < w0; sc++)
              srow.push(sr >= 0 && sr < lv.height
                ? lv.tm[sr * 256 + x0 + sc] : 0);
            sh.snapshot.push(srow);
          }
          sh.snapIdx = sh.snapshot.length - 1;
        }
        return;
      }
      shake = 7; // 進行中每幀shake（C103）
      if (frame % 4 !== 0) return; // 全域幀每4幀移一列
      var x = r[0], y = r[1], w = r[2], h = r[3];
      sh.originY--; // 原點上移（C104）
      for (var row = sh.originY; row < y + h - 1; row++) {
        for (var col = x; col < x + w; col++) {
          if (row >= 0 && row + 1 < lv.height)
            lv.tm[row * 256 + col] = lv.tm[(row + 1) * 256 + col];
        }
      }
      // 底列填快照逆序下一列（C104）
      var fill = sh.snapshot[sh.snapIdx--];
      if (fill && y + h - 1 < lv.height)
        for (var fc = 0; fc < w; fc++)
          lv.tm[(y + h - 1) * 256 + x + fc] = fill[fc];
      sh.steps--;
      if (sh.steps <= 0) sh.done = true;
    });
  }

  // ---------------- 敵人 ----------------
  function effSprite(e) { return toolRemapSprite(e.curSprite); } // B010/D045
  function entityDrawn(x, y, sprite, flip) {
    // drawn bit13 精確邊界（B012）：left<320、right>=0、top<176、bottom>0
    var sz = window.SPRITE_META.sizes[sprite] || [32, 32];
    var an = window.SPRITE_META.anchors[sprite] || [16, 32];
    var ax = an[0] > 127 ? an[0] - 256 : an[0]; // 繪製 anchor 有號
    var left = (x - camX) - (flip ? (sz[0] - ax) : ax);
    var bottom = y - camY;
    return left < 320 && left + sz[0] >= 0 &&
           bottom - sz[1] < 176 && bottom > 0;
  }
  function enemyDrawn(e) {
    // 前一幀繪製結果（drawPlay 更新 e.drawn）；未繪過即時算
    if (e._drawnSet) return e.drawn;
    return entityDrawn(e.x, e.y, effSprite(e), e.vx < 0);
  }
  function enemiesBySlot() { // 活動槽序 0-11（B001/D115）
    return enemies.filter(function (e) { return e.spawned && e.slot >= 0; })
      .sort(function (a, b) { return a.slot - b.slot; });
  }
  function allocSlot(e) {
    var used = {};
    enemies.forEach(function (o) { if (o.spawned && o.slot >= 0) used[o.slot] = true; });
    for (var i = 0; i < 12; i++) if (!used[i]) { e.slot = i; return true; }
    return false;
  }
  function enemySeq(e) {
    return ENEMY_SEQ[e.type + ':' + e.sprite] || null;
  }
  function setEnemyPhase(e, phase) {
    var seq = enemySeq(e);
    if (!seq) return;
    if (phase === 'death') { e.seqPhase = 'death'; }
    else e.seqPhase = phase;
    e.seqIdx = 0;
  }
  function advanceEnemyAnim(e) {
    var seq = enemySeq(e);
    if (!seq) { e.curSprite = e.sprite; return; }
    var arr = e.seqPhase === 'death' ? seq.d
      : (e.seqPhase >= 0 && seq.p[e.seqPhase]) ? seq.p[e.seqPhase] : seq.s;
    if (e.seqIdx >= arr.length) e.seqIdx = arr.length - 1;
    var v = arr[e.seqIdx];
    if (v < 0) {
      e.seqIdx = Math.max(0, e.seqIdx + v / 2);
      v = arr[e.seqIdx];
      if (v < 0) v = e.sprite;
    }
    e.curSprite = v;
    // 動畫事件旗標 0x4000（0x6AA1）：type11 s[21]；type10 p0/p1 各一格
    e._seqEvent = (e.type === 11 && e.seqPhase === -1 && e.seqIdx === 21) ||
      (e.type === 10 && ((e.seqPhase === 0 &&
        e.seqIdx === (e.sprite === 381 ? 15 : 11)) ||
        (e.seqPhase === 1 &&
        e.seqIdx === (e.sprite === 370 ? 11 : e.sprite === 381 ? 6 : 8))));
    // 事件旗標 = 序列旗標 OR toolTimer 低位元組（0x6AA9，F01）
    e.eventFlag = e._seqEvent || (toolTimer & 0xFF) !== 0;
    e.seqIdx++;
    if (e.seqIdx >= arr.length) {
      var last = arr[arr.length - 1];
      e.seqIdx = last < 0 ? Math.max(0, arr.length - 1 + last / 2) : arr.length - 1;
    }
  }
  function timerReady(e) {
    // 計時常式 0x8232：b7 每幀 +1 飽和 255，(b7>>2)>=b6 觸發
    e.byte7 = Math.min(255, e.byte7 + 1);
    return (e.byte7 >> 2) >= e.b6;
  }
  function spawnTimerTick(e) {
    // spawn 計時飽和累計（0x7F7A/0x7F9F/0x7FE1）：(byte7>>2)>=b6 才生成
    e.byte7 = Math.min(255, e.byte7 + 1);
    return (e.byte7 >> 2) >= e.b6;
  }
  function activateEnemy(e, x, y, vx) {
    if (!allocSlot(e)) return false; // 第一空槽（B001）
    e.spawned = true; e.drawn = false; e._drawnSet = false;
    e.state = 0;
    e.hp = e.origHp; e.stompCount = 0; e.misc = 0;
    e.grounded = false; e.angle = 0; e.angleDir = 0; e.anglePhase = 0;
    e.timer2 = 0; e.randTimer = 0; e.velx8 = 0; e.vely8 = 0; e.blink = 0;
    e.vx = vx || 0; e.vy = 0; e.t = 0; e.vxStore = 0;
    e.x = x; e.y = y;
    e.fx = e.x * 8; e.fy = e.y * 8;
    e.seqPhase = -1; e.seqIdx = 0; e._seqEvent = false; e.eventFlag = false;
    e._t10placed = false;
    e.b4 = e.type === 9 ? e.origB4 : (SPAWN_B4[e.type] || 0x05);
    e.curSprite = e.sprite;
  }
  function spawnEnemies() {
    // 原版生成迴圈在敵人更新之後（0x6B25）；槽上限12，計時型槽滿仍累計
    var active = enemies.filter(function (e) { return e.spawned; }).length;
    var camTileX = Math.floor(camX / 16), camTileY = Math.floor(camY / 16);
    enemies.forEach(function (e) {
      if (e.spawned || !e.recordAlive || e.deadState) return;
      if (e.flag80 && mode !== 'expert') return; // 專家限定（0x6B39）
      if (e.type === 12) {
        // 先查距離、成立才累計 byte7（0x7F4C，F02）
        var ddx = Math.abs(player.x - e.sx), ddy = player.y - e.sy;
        if (!(ddy > 0 && ddx < 640 && (ddx >= 320 || (ddy > 180 && ddy < 360)))) return;
        if (!spawnTimerTick(e)) return;
        if (active >= 12) return;
        activateEnemy(e, e.sx, e.sy, 0);
        e.byte7 = 0; // 生成後 byte7 清零（0x7F97）
        active++;
        return;
      }
      if (e.type === 11) {
        // 先累計計時、再查接近（0x7F9F，F02）；遠處也累計
        if (!spawnTimerTick(e)) return;
        var dx11 = Math.floor(e.sx / 16) - camTileX;
        var dy11 = Math.floor(e.sy / 16) - camTileY;
        if (dx11 < -2 || dx11 > 22 || dy11 < -2 || dy11 > 13) return;
        if (active >= 12) return;
        activateEnemy(e, e.sx, e.sy - (rng2() & 63), 0); // y隨機 rng2（B084）
        active++;
        return;
      }
      if (e.type === 10) {
        // LEVEL6 gate 在計時之前：shake!=0 或 stage3 擋生成不累計（0x7FCC，F17）
        if (levelIndex === 5 && boss && boss.kind === 'level6' &&
            (shake !== 0 || boss.stage >= 3)) return;
        if (!spawnTimerTick(e)) return;
        if (!playerInRect(e)) return;
        if (active >= 12) return;
        // 偏移表輪替，失敗也消耗（0x8025）；x=玩家+偏移，右側 vx=-1 朝向
        var off = TYPE10_OFFSETS[type10Rot % TYPE10_OFFSETS.length];
        type10Rot++;
        var sx10 = player.x + off;
        var vx10 = player.x >= sx10 ? 0 : -1;
        // y：玩家磚列+4 向上最多掃10列，找地面磚且上二列空（0x8049，C04）
        var tx10 = Math.floor(sx10 / 16);
        var startRow = Math.floor(player.y / 16) + 4;
        var foundRow = -1;
        for (var r = startRow; r > startRow - 10; r--) {
          if (r < 3 || r >= lv.height) continue; // row下限3（B078）
          if (propAt(tx10, r, 1) !== 0 && propAt(tx10, r - 1, 1) === 0 &&
              propAt(tx10, r - 2, 1) === 0) { foundRow = r; break; }
        }
        if (foundRow < 0) return; // spawn 失敗，下一幀重試
        activateEnemy(e, sx10, foundRow * 16, vx10);
        e._t10placed = true;
        active++;
        return;
      }
      if (e.type === 0) {
        if (!playerInRect(e)) return;
        if (active >= 12) return;
        // 生成即在玩家 x±192（toggle 交替）、y-176 狀態0（0x819D，F08）
        type0Alt = -type0Alt;
        activateEnemy(e, player.x + type0Alt * 192, player.y - 176, 0);
        active++;
        return;
      }
      var dx = Math.floor(e.sx / 16) - camTileX;
      var dy = Math.floor(e.sy / 16) - camTileY;
      if (dx < -2 || dx > 22 || dy < -2 || dy > 13) return;
      if (active >= 12) return;
      activateEnemy(e, e.sx, e.sy, 0);
      active++;
    });
  }
  function despawnCheck(e) {
    // 通用消失 0x82B5：狀態FF/有畫到不消失；未畫到且 |dx|>320 或 |dy|>300
    // 才消失；狀態>=10 走 0x7F30（bit1 決定永久），<10 可重生。回傳是否消失。
    if (e.deadState || e.state === 0xFF) return false;
    if (enemyDrawn(e)) return false; // B012
    var cx = e.type === 4 ? e.sx : e.x; // type4 以記錄中心判定（0x82BA）
    var cy = e.type === 4 ? e.sy : e.y;
    if (e.type === 9) {
      var ex9 = e.extra;
      var l9 = (ex9[0] | (ex9[1] << 8)); if (l9 >= 32768) l9 -= 65536;
      var r9 = (ex9[2] | (ex9[3] << 8)); if (r9 >= 32768) r9 -= 65536;
      // 保留範圍 [left-480, right+480) 且 |dy|<190（0x796E）
      if (Math.abs(e.y - player.y) < 190 &&
          player.x >= l9 - 480 && player.x < r9 + 480) return false;
    } else if (Math.abs(cx - player.x) <= 320 &&
               Math.abs(cy - player.y) <= 300) return false;
    e.spawned = false; e.slot = -1; e.drawn = false; e._drawnSet = false;
    if (e.state >= 10 && !(e.b4 & 0x02)) e.recordAlive = false;
    e.state = 0; e.byte7 = 0; e._t10placed = false;
    e.x = e.sx; e.y = e.sy; e.vx = 0; e.vy = 0;
    e.seqPhase = -1; e.seqIdx = 0;
    return true;
  }
  function enemyTilePhysics(e) {
    // 地磚物理照 0x6BBD 轉寫（F03）：先牆後地面；牆探測磚
    // (tx+sign(vx), ty-1)，vx=0 探自己欄、vx=-1 探左欄，p0 非零即牆
    // （含 p0=2；U01 xlat 表值未證實，採報告建議 p0 非零，見 fixlist 假設）。
    // 地面只查腳下磚與上一列磚，p1 非零即地面（含 p1=6，同 U01 假設）。
    if (!(e.b4 & 0x08)) return;
    var tx = Math.floor(e.x / 16), ty = Math.floor(e.y / 16);
    var sign = e.vx > 0 ? 1 : (e.vx < 0 ? -1 : 0);
    var wall = propAt(tx + sign, ty - 1, 0) !== 0;
    if ((e.b4 & 0xC0) === 0xC0) {
      if (wall) { e.x -= e.vx >> 4; return; } // 退回本幀位移，跳過地面
      // 無牆：退段、vy=0、清 bit7、上階16px，跳過地面
      e.b4 &= ~0x80;
      e.vy = 0; e.y -= 16; e.grounded = true;
      if (e.type === 3 && e.state === 2) setEnemyPhase(e, 1);
      return;
    }
    if (wall) {
      if (e.b4 & 0x40) {
        // 進段、設 bit7、vy=-16 逐幀爬牆、x+=vx>>2，跳過地面/重力
        e.b4 |= 0x80;
        if (e.type === 3 && e.state === 2) setEnemyPhase(e, 2);
        e.vy = -16; e.x += e.vx >> 2; e.grounded = false;
        return;
      }
      // 無 bit6（含 bit7 單獨）：vx 反向後落入地面判定（0x6C48 fallthrough）
      e.vx = -e.vx; e.x += e.vx >> 4;
    }
    // 地面：先查上一列磚，再查腳下磚（0x6C52）
    var baseY = null, gtile = 0;
    if (propAt(tx, ty - 1, 1) !== 0) { baseY = (ty - 1) * 16; gtile = tileAt(tx, ty - 1); }
    else if (propAt(tx, ty, 1) !== 0) { baseY = ty * 16; gtile = tileAt(tx, ty); }
    if (baseY !== null) {
      e.y = baseY + slopeHeight(((e.x % 16) + 16) % 16, lv.props[3][gtile]);
      if (e.b4 & 0x20) e.vy = 0;
      else {
        var bv = (-e.vy) >> 1; // sar 語意
        e.vy = Math.abs(bv) <= 32 ? 0 : bv;
      }
      e.grounded = e.vy === 0;
    } else {
      e.grounded = false;
      if (e.vy < 256) e.vy += 16;
    }
  }
  function playerInRect(e) {
    if (!e.rect) return false;
    var tx = Math.floor(player.x / 16), ty = Math.floor(player.y / 16);
    // 嚴格含端點（0x819D/0x7FCC，F16）：0<=dx<=寬、0<=dy<=高
    return tx >= e.rect[0] && tx <= e.rect[0] + e.rect[2] &&
           ty >= e.rect[1] && ty <= e.rect[1] + e.rect[3];
  }
  function cbw(v) { return v > 127 ? v - 256 : v; }
  function spawnChain(e, angle, distByte) { // B015建立0x820A，bx=記錄
    var step = cbw(distByte & 0xFF) >> 2, r = step;
    for (var i = 0; i < 3; i++) {
      if (chainDots.length < 20) // 滿槽跳過（原版溢寫屬性表，安全降級明標）
        chainDots.push({ x: e.sx, y: e.sy - 24, angle: angle & 0xFF, radius: r });
      r = cbw((r + step) & 0xFF);
    }
  }
  function updateEnemies() {
    enemiesBySlot().forEach(function (e) { // 槽序更新（B001）
      if (!e.spawned) return;
      e.t++;
      // flashWhite/blink不在此遞減：命中幀須顯示bright，邏輯幀首清除（研究B）
      var ex = e.extra;
      // 位移（0x6A73）：vy 先、vx 後，vx=-1 朝向指示不位移；
      // type4 軌道、type6 1/8px 在 handler 定位（vx/vy 為 0/±1 等價）
      if (e.type !== 4 && e.type !== 6) {
        e.y += e.vy >> 4;
        if (e.vx !== -1) e.x += e.vx >> 4;
      }
      enemyTilePhysics(e); // bit3 者（含死亡保留 bit3，F05）
      if (toolTimer <= 0) advanceEnemyAnim(e);
      else e.eventFlag = e._seqEvent || (toolTimer & 0xFF) !== 0; // F01
      if (e.deadState) {
        // 死亡飛出 handler 0x7F0B（F04：無 t 上限）
        if (!(e.b4 & 0x01)) { finishEnemyDeath(e); return; }
        if (!enemyDrawn(e) && player.y < e.y) { finishEnemyDeath(e); return; }
        if (e.vy < 240) e.vy += 15;
        return;
      }
      // 消失檢查在 handler 開頭（type12 無通用消失 F19、type9 自有判定）
      if (e.type !== 12 && despawnCheck(e)) return;
      var dxp = player.x - e.x, dyp = player.y - e.y;
      // 朝向符號逐型核對（F07）：多數等 x 取 -，type3/5/6/7/12 等 x 取 +
      var toward = dxp > 0 ? 1 : -1;       // type0/8跳/10/11
      var towardEq = dxp >= 0 ? 1 : -1;    // type3/5/6面向/7/12
      switch (e.type) {
        case 0: // 觸發生成器（0x7EC1）：生成即在玩家±192,y-176 狀態0（F08）
          if (e.state === 0) {
            // state0 不清 vx/vy（B026，spawn 已清0）
            if (timerReady(e)) {
              if (e.y - player.y >= 176) { finishEnemyDeath(e); }
              else { e.b4 |= 0x08; e.state = 1; }
            }
          } else if (e.state === 1) {
            if (e.vy === 0) {
              e.state = 2;
              setEnemyPhase(e, 0);
              e.vx = e.x < player.x ? 32 : -32; // 等 x 取 -32
            }
          }
          break;
        case 1: // 靜止無敵裝飾（b4 bit4）
          e.vx = 0; e.vy = 0;
          break;
        case 2: // 垂直往返 extra=[距離,速度]（0x7E5E，F09 嚴格 >）
          if (e.state < 2) spawnChain(e, 0, (e.y - e.sy) & 0xFF); // B015 0x7E73
          if (e.state === 0) {
            e.vy = cbw(ex[1]) << 4;
            if (cbw((e.y - e.sy) & 0xFF) > cbw(ex[0])) {
              e.state = 1; setEnemyPhase(e, 0);
            }
          } else {
            e.vy = -(cbw(ex[1]) << 4);
            if (e.y < e.sy) { e.state = 0; e.seqPhase = -1; e.seqIdx = 1; }
          }
          e.vx = 0;
          break;
        case 3: // 掉落後地面走 extra=[觸發距離磚]（0x7DC2）
          if (e.state === 0) {
            e.vx = 0;
            if (timerReady(e) && (Math.abs(e.sx - player.x) >> 4) <= ex[0]) {
              e.state = 1;
              e.vy = 32;
              e.b4 &= ~0x10; // 不設 bit3，掉落只查腳下磚
              setEnemyPhase(e, 0);
            }
          } else if (e.state === 1) {
            spawnChain(e, 0, (e.y - e.sy) & 0xFF); // B015 0x7E02落地判定前
            // 腳下磚地面 prop 非零即落地、y 對齊磚界（0x7DFA）
            if (propAt(Math.floor(e.x / 16), Math.floor(e.y / 16), 1) !== 0) {
              e.y = Math.floor(e.y / 16) * 16;
              e.vy = 0; e.grounded = true;
              e.state = 2;
              e.b4 |= 0x48;
              e.vx = towardEq * 48; // 等 x 取 +48（0x7E35）
              setEnemyPhase(e, 1);
            }
          } else if (e.state === 2) {
            if (e.x < 0) e.vx = -e.vx;
          }
          break;
        case 4: { // 圓軌道 extra=[半徑,最大角]（0x7D10，F10 查表、先定位後更新角）
          e.vx = 0; e.vy = 0;
          var radius = ex[0], maxAngle = ex[1];
          function orbit() {
            var a = e.angle & 0xFF;
            e.x = e.sx + (((SIN_TABLE[a] >> 2) * radius) >> 4);
            e.y = e.sy + (((COS_TABLE[a] >> 2) * radius) >> 4);
            spawnChain(e, e.angle, radius); // B015 0x7DBE，角度遞增前
          }
          if (e.state === 0) {
            // state0 不重置 x（B046）
            if (timerReady(e)) {
              spawnChain(e, 0, (e.y - e.sy) & 0xFF); // B015 0x7D33計時到後
              // 原版不重置angle（spawn清0，B015）；首幀鏈角度由此而來
              if (radius <= ((e.y - e.sy) & 0xFF)) { e.state = 1; }
              else e.y += 2;
            }
          } else if (e.state === 1) {
            orbit();
            e.angle = (e.angle + 4) & 0xFF;
            if (e.angle >= maxAngle) {
              e.angle = maxAngle; e.state = 2; e.angleDir = 0;
            }
          } else if (e.state === 2) {
            orbit();
            e.angleDir += cbw(e.angle & 0xFF) < 0 ? 1 : -1;
            e.angle = (e.angle + e.angleDir) & 0xFF;
          }
          break;
        }
        case 5: // 斜向俯衝 extra=[距離X磚,距離Y磚,速度]（0x7C91）
          if (e.state === 0) {
            e.vx = towardEq;
            if ((Math.abs(dxp) >> 4) <= ex[0] &&
                (Math.abs(dyp) >> 4) <= ex[1]) {
              e.state = 10; // 觸發不切段，俯衝播330/331（B050/D114）
              e.vy = ex[2] << 4;
              e.vx = towardEq * (ex[2] << 4);
            }
          } else if (e.state === 10 && Math.abs(e.y - player.y) <= 8) {
            e.state = 11; e.vy = 0;
            setEnemyPhase(e, 0); // 拉平才切332/333
          }
          break;
        case 6: { // 追擊/隨機飛（0x7B1D，C02 啟動門檻、F11/F12 速度）
          e.vx = towardEq; // 面向永遠朝玩家，等 x 取 +1（0x7C81）
          if (e.state === 0) {
            if ((Math.abs(dxp) >> 4) <= ex[0]) {
              e.state = 1;
              e.randTimer = 24; // 先靜止約25幀
              e.velx8 = 0; e.vely8 = 0;
              e.fx = e.x * 8; e.fy = e.y * 8;
            }
            break;
          }
          var dist2 = dxp * dxp + dyp * dyp;
          if (dist2 < 10000 && player.attackLatch) { // B059 6BCC窗
            // 背離玩家閃避攻擊（0x7BA5），不查 extra 觸發距離
            if (Math.abs(dyp) >= 48) e.vely8 = -64; // byte 0xC0 cbw（F11）
            else e.velx8 = (dxp > 0 ? -1 : 1) * (dist2 < 3600 ? 104 : 64);
          } else {
            e.randTimer--;
            if (e.randTimer < 0) { // 遞減到負才重抽，間隔 4-19 幀（F12）
              e.randTimer = 3 + (rng2() & 15);
              var t1 = rng2() & 15; // t1=al&15 一抽（B057，ah=0）
              if (player.x < e.x) t1 = -t1;
              var t2 = rng2() & 15;
              if (player.y < e.y + 50) t2 = -t2;
              var magx = rng2() & 31;
              e.velx8 = t1 < 0 ? -magx : magx;
              var magy = t1 === 0 ? 2
                : Math.min(32, Math.floor(Math.abs(t2) * 8 / Math.abs(t1)));
              e.vely8 = t2 < 0 ? -magy : magy;
            }
          }
          e.fx += e.velx8; e.fy += e.vely8;
          e.x = Math.floor(e.fx / 8); e.y = Math.floor(e.fy / 8);
          break;
        }
        case 7: // 斜向俯衝 extra=[距離X磚,速度]（0x7AC9）
          if (e.state === 0) {
            e.vx = towardEq;
            if ((Math.abs(dxp) >> 4) <= ex[0]) {
              e.state = 10;
              e.vy = ex[1] << 4;
              e.vx = towardEq * (ex[1] << 4);
              setEnemyPhase(e, 0);
            }
          }
          break;
        case 8: { // 跳撲 extra=[距離X磚,跳速vy,跳速vx,距離Y磚]（0x7A0F，F13 原值）
          if (e.vx === 0) e.vx = towardEq; // 所有狀態皆然
          var jump8 = function () {
            e.state = 10;
            e.vy = -(cbw(ex[1]) << 4);
            e.vx = toward * (cbw(ex[2]) << 4); // 等 x 取負（0x7A69）
            e.b4 = (e.b4 & ~0x2C) | 0x2C;
            e.grounded = false;
            setEnemyPhase(e, 0);
          };
          if (e.state === 0) {
            if (timerReady(e) && (Math.abs(dxp) >> 4) <= ex[0] &&
                (Math.abs(dyp) >> 4) <= ex[3]) jump8();
          } else if (e.state === 10) {
            if (e.vy >= 0) { e.state = 11; setEnemyPhase(e, 1); }
          } else if (e.state === 11) {
            if (e.vy <= 0) {
              e.state = 12; e.seqPhase = -1;
              // 回前段落末幀續播（B067，如396段末幀397迴圈）
              var seq8 = enemySeq(e);
              e.seqIdx = seq8 ? Math.max(0, seq8.s.length - 2) : 0;
              e.vx = 0; e.byte7 = 0;
            }
          } else if (e.state === 12) {
            if (timerReady(e)) jump8(); // 計時到直接再跳，不查距離/落地
          }
          break;
        }
        case 9: { // 端點巡邏（0x796E，F09 右界嚴格 >）
          var left = (ex[0] | (ex[1] << 8));
          if (left >= 32768) left -= 65536;
          var right = (ex[2] | (ex[3] << 8));
          if (right >= 32768) right -= 65536;
          var cap9 = ex[5];
          if (e.state === 0) {
            e.vx = e.vxStore;
            if (e.vxStore + 3 <= cap9) e.vxStore += 3;
            if (e.x > right) e.state = 1;
          } else if (e.state === 1) {
            e.vx = e.vxStore;
            if (e.vxStore - 3 >= -cap9) e.vxStore -= 3;
            if (e.x <= left) e.state = 0;
          }
          break;
        }
        case 10: // 上方掉落變身 extra=[vx原值]（0x7896，F14-F17）
          // LEVEL6 shake 加速：狀態非3/FF 時 byte7=1（含狀態0/1，F17）
          if (levelIndex === 5 && shake !== 0 && e.state !== 3) e.byte7 = 1;
          if (e.state === 0) {
            e.b4 |= 0x18; // bit4+bit3（0x78BA）
            if (e.vy === 0) e.state = 1;
          } else if (e.state === 1) {
            if (e.vy !== 0) e.state = 0;
            else {
              e.state = 2; e.byte7 = 30; e.timer2 = 0;
              // bit4 無敵到事件變身才清（F15），此處不清
              setEnemyPhase(e, 0);
            }
          } else if (e.state === 2) {
            if (e.eventFlag && Math.abs(e.vx) < 16) {
              e.b4 = 0x0F;
              e.vx = toward * ex[0]; // 等 x 取負（0x7909）
            }
            if ((frame & 3) === 0 && e.byte7 > 0) {
              e.byte7--;
              if (e.byte7 === 0) {
                e.state = 3;
                e.vy = 0;
                e.vx = e.vx > 0 ? 0 : (e.vx < 0 ? -1 : 0); // vx sar15
                e.b4 = 0x36; // 無敵懸浮、可重生
                setEnemyPhase(e, 1);
              }
            }
          } else if (e.state === 3) {
            if (e.eventFlag) finishEnemyDeath(e); // 0x7F30，byte7 清零
          }
          break;
        case 11: // 自身跳躍投射 extra=[vx,vy上,vy上限]（0x7840，F18）
          if (e.state === 0) {
            e.vx = 0;
            if (e.eventFlag) {
              e.b4 &= ~0x10; // 不設 bit3，全程拋物線
              e.vx = toward * (cbw(ex[0]) << 4);
              e.vy = -(cbw(ex[1]) << 4);
              e.grounded = false;
              e.state = 1;
            }
          } else if (e.state === 1) {
            if (e.vy < (cbw(ex[2]) << 4)) e.vy += 8; // 可 overshoot ≤7
          }
          break;
        case 12: // 朝玩家衝鋒 extra=[速度]（0x77F5，F19 無通用消失）
          if (e.state === 0) {
            e.vx = towardEq * (cbw(ex[0]) << 4); // 等 x 取正（0x7807）
            e.state = 1; e.byte7 = 0;
          } else if (e.state === 1) {
            if (enemyDrawn(e)) e.byte7 = 0; // B012
            else if (++e.byte7 >= 154) {
              e.state = 255; e.deadState = true; // 逾時不切死亡段（B092）
            }
          }
          break;
      }
    });
    spawnEnemies(); // 生成在更新之後（0x6B25）
  }
  function updateEnemyCollision() {
    // 原版 0x84C6：invuln!=0 整段跳過（含踩踏）；未繪製 bit0x20 未設不碰撞；
    // AABB 0x8FA5 判定，vy>=128 必踩踏；hurt/踩踏 ret，該幀道具不跑（回傳 true）
    if (player.dead || player.invuln !== 0) return false;
    var list = enemiesBySlot(); // 槽序接觸（B001）
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e.spawned || e.deadState || (e.b4 & 0x10)) continue;
      if (!enemyDrawn(e)) continue; // B012
      var hit = aabbHit(playerEnt(),
                        { x: e.x, y: e.y, sprite: effSprite(e) }, false); // B010
      if (!hit.hit) continue;
      if (toolTimer > 0) {
        killEnemy(e, curDmg, player.dir); // 飛出速度用7B15（0x8F1F）
        continue;
      }
      if (!hit.stomp || player.vy < 0) {
        if (cheat.invincible) continue; // 追加作弊：無敵穿過不觸發
        e.b4 &= ~0x01; // 清該敵記錄 bit0（0x85C4）
        hurtPlayer('enemy', e.x);
        return true;
      }
      // 踩踏（0x851A/0x8579）
      if (player.wing && player.wingPhase === 1) {
        if (player.vy > 32) {
          var wcount = e.misc & 3;
          var wpopup = 82 + wcount * 2;
          addScore(SCORE_VALUES[wpopup - 74]);
          addPopupSprite(wpopup, e.x, e.y); // D031 來源座標
          e.flashWhite = 1;
          if (wcount === 2) {
            e.deadState = true; e.state = 0xFF;
            setEnemyPhase(e, 'death');
            e.b4 &= ~0x08;
            e.vy = -200;
            e.vx = 3 * Math.abs(player.vy) * (e.x > player.x ? 1 : -1);
          } else {
            e.misc++;
            e.stompCount++;
            player.vy = -96;
          }
        } else player.vy = -96;
        player.fallFrames = 0;
      } else {
        playSfx(3);
        var stage = e.misc >> 2;
        if (stage !== 11) {
          e.misc += 4; e.stompCount++;
          if (stage & 1) addPopupSprite(STOMP_POPUP[stage], e.x, e.y); // D031
        }
        player.vy = keys.jump ? -224 : -64; // phase 不重置
        player.y -= hit.overlap; // y 扣重疊量（0x85B3）
        player.fallFrames = 0;
      }
      return true;
    }
    return false;
  }
  // 投射物命中檢查在敵人/投射物移動之前（原版主迴圈0x8B01先於
  // 敵移動0x6A2A與投射物移動0x6417），傷害一律7B15凍結值curDmg，
  // 幾何走0x8FA5武器模式全寬（第十一輪移除點入半寬box與命中當下重算）
  function projectileHitCheck() {
    projectiles = projectiles.filter(function (pr) {
      var list = enemiesBySlot();
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e.spawned || e.deadState || (e.b4 & 0x10)) continue;
        if (aabbHit(pr, { x: e.x, y: e.y, sprite: effSprite(e) }, true).hit) {
          damageEnemy(e, curDmg, pr.vx > 0 ? 1 : -1);
          return false;
        }
      }
      checkSecretsHit(pr.x, pr.y); // 秘密先於Kong/Boss（B141/D118）
      return true; // Kong/Boss判定在部件重建後（kongBossWeaponCheck）
    });
  }

  function kongBossWeaponCheck() {
    // Kong/Boss更新尾段部件重建後立即武器判定（0x830F/0x71EC）：
    // 部件本幀新位置、武器上一幀玩家位置（研究C §3.3）。近戰先、
    // 投射物後；Boss不彈跳（B141）、冷卻/致命不消耗（B122）。
    if (player.attackState && !player.attackHitDone && player.weaponEnt &&
        !player.wing) {
      var we = player.weaponEnt, hit = false;
      if (kong && !kong.dead) {
        var kr = kongWeaponHit(we, curDmg);
        if (kr) hit = true;
      }
      if (!hit && boss && boss.active && !boss.dead && boss.kind === 'level6') {
        var part = boss.parts[boss.stage === 0 ? 0 : boss.stage === 1 ? 2 : 4];
        if (part && part.sprite >= 0 && aabbHit(we, part, true).hit) {
          damageBoss(curDmg); hit = true;
        }
      }
      if (hit) { player.attackHitDone = true; player.weaponEnt = null; }
    }
    projectiles = projectiles.filter(function (pr) {
      if (kong && !kong.dead) {
        var kr2 = kongWeaponHit(pr, curDmg);
        if (kr2 !== null) return !kr2;
      }
      if (boss && boss.active && !boss.dead && boss.kind === 'level6') {
        var part6 = boss.parts[boss.stage === 0 ? 0 : boss.stage === 1 ? 2 : 4];
        if (part6 && part6.sprite >= 0 && aabbHit(pr, part6, true).hit) {
          damageBoss(curDmg);
          return false;
        }
      }
      return true;
    });
  }
  function updateProjectiles() {
    projectiles = projectiles.filter(function (pr) {
      // 未繪製在移動前刪除（A077，邊界近似drawn定義明標）
      if (pr.x < camX - 32 || pr.x > camX + 352 ||
          pr.y < camY - 32 || pr.y > camY + 208) return false;
      pr.t++;
      pr.x += pr.vx >> 4;
      pr.y += pr.vy >> 4;
      if (pr.type === 0) pr.vy += 32;       // 武器2 type0（0x6417）
      else pr.vy -= 16;                      // 武器3 type1
      if (pr.seq) { // 動畫序列次幀起循環段（A076）
        pr.seqIdx = pr.seqIdx >= 3 ? 1 : pr.seqIdx + 1;
        pr.sprite = pr.seq[pr.seqIdx];
      }
      return true;
    });
  }
  var PLAT_DIRS = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
  function updatePlatforms() {
    // 平台（0x4AFB）：八方向、vel朝speed每幀+-1、counter==distance+1折返（R4）；
    // viewport前7槽（C085）、承載dx在此套用（C086）、behavior8三狀態
    var slotCount = 0;
    platforms.forEach(function (pl) {
      var inView = pl.x - camX > -32 && pl.x - camX < 352 &&
                   pl.y - camY > -32 && pl.y - camY < 208;
      pl._inSlot = inView && slotCount < 7;
      if (pl._inSlot) slotCount++;
      // 離屏保留bit6舊值（C085）：僅槽內重算standingPrev
      if (pl._inSlot)
        pl.standingPrev = platformUnder(player) === pl && player.onGround;
    });
    platforms.forEach(function (pl) {
      var ox = pl.x, oy = pl.y;
      pl.t++;
      if ((pl.behavior & 0x0F) === 8) {
        var standing = pl.standingPrev;
        if (pl.state8 === 0) {
          if (pl.y < pl.sy) pl.y = Math.min(pl.sy, pl.y + 8); // 緩升8px/幀（C087）
          if (pl.y >= pl.sy) pl.residual = 0; // 偏移歸零清殘速（C088）
          if (standing && pl.residual) { // 殘速立即掉落（C088）
            pl.state8 = 1; pl.vy = pl.residual;
          } else if (standing) {
            if (--pl.delay <= 0) { pl.state8 = 1; pl.vy = 0; }
          } // 離開 delay 保留不重置
        } else if (pl.state8 === 1) {
          pl.vy = Math.min(192, pl.vy + 8);
          pl.residual = pl.vy;
          pl.y += pl.vy >> 4;
          // 落點查平台磚p1（C089）
          var ptx = Math.floor(pl.x / 16), pty = Math.floor(pl.y / 16);
          var pp1 = propAt(ptx, pty, 1);
          if ((pp1 !== 0 && pp1 !== 6) || pty >= lv.height + 2) {
            pl.state8 = 2; pl.delay = 22;
          }
        } else {
          if (!standing && --pl.delay <= 0) {
            pl.state8 = 0; pl.vy = 0; pl.delay = pl.dropDelay || 0; // state2 重置用 byte9（原版）
          } // 回 state0 緩升，不瞬移
        }
      } else if (pl.distance > 0 && pl.speed !== 0) {
        var active = (pl.behavior & 0xC0) !== 0 || pl.vel !== 0 ||
                     pl.speed < 0 || pl.standingPrev; // C081
        if (active) {
          if (pl.vel < pl.speed) pl.vel++;
          else if (pl.vel > pl.speed) pl.vel--;
          if (pl.vel === pl.speed) {
            pl.counter++;
            if (pl.counter === pl.distance + 1) { // R4 counter==distance+1才折返
              pl.speed = -pl.speed; pl.counter = 0;
            }
          }
          var d = PLAT_DIRS[pl.behavior & 7];
          pl.x += d[0] * pl.vel; // phase 直接位移 px/幀（0x4C01）
          pl.y += d[1] * pl.vel;
        }
      }
      pl.dx = pl.x - ox; pl.dy = pl.y - oy;
      if (pl.standingPrev && pl.dx) player.x += pl.dx; // 承載dx（C086）
      if (pl.standingPrev && pl.dy < 0) player.y = pl.y; // 上行貼頂（C086）
    });
  }
  function updateParticles() {
    particles = particles.filter(function (pt) {
      pt.t++;
      pt.x += pt.vx >> 4;
      if (pt.x < 0) { pt.x = 0; pt.vx = -pt.vx; }
      var vyStep = pt.vy >> 4;
      pt.y += vyStep;
      if (!pt.noGrav) {
        if (pt.vy + 9 < 256) pt.vy += 9; // vy+=9 上限（D034）
        if (vyStep > 0 && lv &&
            propAt(Math.floor(pt.x / 16), Math.floor(pt.y / 16), 1) !== 0) {
          pt.vy = (-pt.vy) >> 1; // 碰地反彈半速（0x630E）
          pt.vx = pt.vx > 0 ? Math.max(0, pt.vx - 8) : Math.min(0, pt.vx + 8);
        }
      }
      return pt.t < pt.life;
    });
    if (shake > 0) shake--;
  }

  // ---------------- Kong / 特殊 boss ----------------
  function spawnBossFoods(x, y) {
    // 食物群（0x971D，B110/D028）：4件同基點，速度固定組；
    // sprite=rng2&0x7F 重抽至<95，128-222含220-222（B111/D017）
    var vxs = [32, -32, 16, -16], vys = [-160, -160, -176, -176];
    for (var i = 0; i < 4; i++) {
      if (!dynSlotFree()) return; // 32槽滿跳過（B018）
      var al;
      do { al = rng2() & 0x7F; } while (al >= 0x5F);
      items.push({ x: x, y: y, sprite: 128 + al,
                   taken: false, idx: 955 + i, falling: true,
                   vx: vxs[i], vy: vys[i], cool: 0, life: 198, bossItem: true });
    }
  }
  function damageKong(dmg, dir) {
    // 受擊 0x830F（F24）：幀差>22 才扣血（間隔至少23幀），
    // 冷卻中回傳 false 不消耗武器/投射物；命中回傳 true
    if (!kong || kong.dead) return false; // state6 上升中原版仍可命中
    var hitDiff = (frame - kong.lastHitFrame) & 0xFFFF; // B016有號16-bit差
    if (hitDiff > 0x7FFF) hitDiff -= 0x10000;
    if (Math.abs(hitDiff) <= 22) return false;
    kong.lastHitFrame = frame;
    kong.flash = 1; // bit14 一幀近白（0x8344）
    kong.anger = Math.min(255, kong.anger + 1); // 飽和 byte（0x77AB）
    player.wing = false; player.wingPhase = 0;
    playSfx(8);
    kong.health -= dmg;
    if (kong.health < 0) {
      kong.state = 6;
      kong.vy = -128;
      kong.grounded = false;
      return false; // 致命不消耗攻擊者（B122），timer不歸零
    } else {
      if (dmg > 20) {
        kong.vx = kong.x < player.x ? -48 : 48; // 背離玩家，等 x 取 +48
        kong.vy = kong.vy > 0 ? -128 : -64; // 下落中 -128
        kong.grounded = false;
        kong.state = 5;
      }
      kong.timer = 0;
    }
    return true;
  }
  function buildKongParts(k) {
    // 0x9620/0x95DC：五部件合成；玩家在右側才翻轉（0x73A8），
    // bit6 時 body y+2、head/arm/back y+1（0x96C5）
    var flipAll = k.x < player.x;
    var g = k.group, bit6 = (k.seqByte & 0x40) !== 0;
    k.parts = KONG_COMPOSITE[g].map(function (raw, i) {
      var pos = KONG_PART_POS[g][i];
      var v = raw ^ (flipAll ? 0x8000 : 0);
      return { x: k.x + (flipAll ? -pos[0] : pos[0]),
               y: k.y + pos[1] + (bit6 ? (i === 1 ? 2 : i === 0 ? 0 : 1) : 0),
               sprite: v & 0x1FFF, flip: (v & 0x8000) !== 0, drawn: false };
    });
  }
  function kongAdvanceSeq(k) {
    // 0x7765：目標改變才重置游標；負值相對跳躍同幀重讀
    kongSeqTargetPersist = k.seqTarget; // B128 A3FD跨關保留寫回
    if (k.seqTarget !== k.seqPrev) { k.seqPrev = k.seqTarget; k.seqCursor = 0; }
    // B128：A3FD=0（首次近距離）游標維持A423讀一格、不重置
    var seq = KONG_SEQS[k.seqTarget === 0 ? 0xA423 : k.seqTarget];
    for (;;) {
      var b = seq[k.seqCursor];
      if (b < 0) { k.seqCursor += b; continue; }
      k.seqByte = b; k.seqCursor++;
      k.group = b & 0x3F;
      return;
    }
  }
  function kongWeaponHit(atk, dmg) {
    // 0x830F：arm 412/413 只消耗武器；head 才扣血。回傳 null=未碰，
    // true=消耗攻擊者，false=冷卻/致命不消耗
    if (!kong.parts.length) return null;
    if (Math.abs(player.x - kong.x) > 400 ||
        Math.abs(player.y - kong.y) > 250) return null; // 距離閘門（B116）
    var arm = kong.parts[3], head = kong.parts[2];
    if ((arm.sprite === 412 || arm.sprite === 413) &&
        aabbHit(atk, arm, false).hit) return true;
    if (!aabbHit(atk, head, false).hit) return null;
    return damageKong(dmg, 0);
  }
  function kongBodyCollision() {
    // 身體碰撞 0x83E5：back/arm 須上一幀 drawn，兩者可同幀各觸發；
    // head 踩踏不查 drawn。用上一幀 parts（本幀重建在狀態機後）
    if (player.dead || !kong.parts.length) return;
    var k = kong;
    [4, 3].forEach(function (pi) {
      var part = k.parts[pi];
      if (!part.drawn) return;
      if (!aabbHit(playerEnt(), part, false).hit) return;
      if (cheat.invincible) return; // 追加作弊：無敵不擊退
      k.anger = Math.max(0, k.anger - (4 - k.param));
      player.invuln = 44; player.stun = 22; // 硬直照 invuln>=22（0x5B42）
      player.attackState = 0; player.attackTime = 0;
      player.attackLatch = false; // B059 Kong身體清6BCC（0x8456）
      player.vy = Math.round(-128 * PHYS.knockback / 100);
      player.vx = Math.round((player.x >= k.x ? 128 : -128) *
                             PHYS.knockback / 100);
      player.shift = 3;
      playSfx(1);
      subEnergyHit();
    });
    var h = aabbHit(playerEnt(), k.parts[2], false);
    if (h.hit && h.stomp) {
      player.vy = keys.jump ? -128 : -64;
      if (keys.jump) playSfx(3);
    }
  }
  function updateKong() {
    if (!kong) return;
    var k = kong;
    // 物理永遠跑（0x732D，F21）：x 超出 [left,right] 不移動、vx 保留
    var newX = k.x + (k.vx >> 4);
    if (newX >= 0 && newX >= k.left && newX <= k.right) k.x = newX;
    k.y += k.vy >> 4;
    if (k.vy >= 0) {
      var tx = Math.floor(k.x / 16), ty = Math.floor(k.y / 16);
      if (propAt(tx, ty, 1) !== 0) {
        k.y = ty * 16; // 對齊磚界
        if (k.vy !== 0) shake = 7;
        k.vy = 0; k.vx = 0; k.grounded = true; // 落地 vx 清除
      } else {
        k.grounded = false;
        if (k.vy < 224) k.vy += 16; // 可 overshoot 到 232
      }
    } else {
      k.grounded = false;
      if (k.vy < 224) k.vy += 16;
    }
    var dx = player.x - k.x, dy = player.y - k.y;
    var toward = dx > 0 ? 1 : -1; // 等 x 取 -（逐狀態核對，F07）
    // 狀態機 gate（F20）：|dx|>400 或 |dy|>250 不跑、不查受擊，timer 暫停
    if (Math.abs(dx) > 400 || Math.abs(dy) > 250) return;
    switch (k.state) {
      case 0:
        if (Math.abs(dx) < 250) { k.state = 1; k.timer = 0; }
        else { k.anger = 0; k.seqTarget = 0xA423; }
        break;
      case 1:
        // vx 保留至落地，不每幀清除（F21）
        if (Math.abs(dx) >= 250) { k.state = 0; }
        else {
          k.seqTarget = 0xA430; // 轉換幀序列已設（B117）
          k.timer++;
          if (k.health < 60) { k.state = 2; } // timer 不重置
          else if (k.timer >= 110) {
            k.state = 2; k.anger = Math.min(255, k.anger + 1); k.timer = 0;
          } else if (player.attackLatch && (frame & 7) === 0) { // B059
            k.anger = Math.min(255, k.anger + 1); // 該幀跳過 anger 門檻
          } else if (k.anger >= 10) { k.state = 3; k.timer = 0; }
          else if (k.anger > 3) { k.state = 2; k.timer = 0; }
          if (k.state === 1) k.seqTarget = 0xA430;
        }
        break;
      case 2:
        k.timer++;
        if (k.timer < 44) {
          kongBodyCollision();
          if (Math.abs(dx) < 75) { k.state = 3; k.timer = 0; }
          else k.seqTarget = 0xA437;
        } else if (k.timer === 44) {
          kongBodyCollision();
          k.seqTarget = 0xA45A;
          k.vy = -224; k.grounded = false;
          if (k.health < 40 && Math.abs(dx) < 80) { k.state = 4; k.timer = 0; }
        } else {
          // timer>44 不再身體碰撞；|dx|<=80 轉3 優先於 timer88 跳（F22）
          if (k.vy > 0) k.seqTarget = k.health >= 100 ? 0xA45C : 0xA45E;
          if (Math.abs(dx) <= 80) { k.state = 3; k.anger = 11; k.timer = 0; }
          else if (k.timer === 88) {
            k.seqTarget = 0xA45A;
            var adx2 = Math.abs(dx);
            if (adx2 > k.param * 80) { k.vy = -160; k.vx = toward * 48; }
            else { k.vy = -((Math.floor(adx2 / 14)) << 4); k.vx = toward * Math.abs(k.vy) / 2; }
            k.grounded = false;
          } else if (k.timer > 88 && k.vy === 0) {
            k.state = 1; k.timer = 0; k.anger = 3;
          }
        }
        break;
      case 3: {
        kongBodyCollision();
        k.timer++;
        var dur3 = Math.abs(k.health - 50) <= 25 ? 154 : 66;
        if (k.timer > dur3) { k.state = 2; k.timer = 0; break; } // 逾時優先
        if (k.vy < 0) { k.seqTarget = 0xA45A; break; }
        if (k.vy > 0) { k.seqTarget = 0xA460; break; }
        var adx = Math.abs(dx);
        if (adx >= 100) {
          k.vx = toward * 80; k.vy = -177; k.grounded = false;
        } else if (adx > 25 && adx <= 35) { k.state = 4; k.timer = 0; }
        else if (adx > 35 && k.anger === 0) {
          k.state = 7; k.timer = 0; k.seqTarget = 0xA467;
        } else if (adx <= 25) k.seqTarget = 0xA46C;
        break;
      }
      case 4:
        kongBodyCollision();
        k.timer++;
        if (k.timer > 66) { k.state = 3; k.timer = 0; }
        else { k.seqTarget = 0xA471; if (k.vy === 0) shake = 4; }
        break;
      case 5:
        k.timer++;
        if (k.timer > 19) { k.state = 1; k.timer = 0; }
        else k.seqTarget = 0xA47A;
        break;
      case 6:
        if (k.vy < 0) k.seqTarget = 0xA47C;
        if (k.vy >= 0) {
          // 死亡落地（B126）：4次食物群共16，基點root/+(32,32)/
          // +(-32,32)+(-64,-32)，99於root+(-64,-32)，無sfx2
          spawnBossFoods(k.x, k.y);
          spawnBossFoods(k.x + 32, k.y + 32);
          spawnBossFoods(k.x - 32, k.y + 32);
          spawnBossFoods(k.x - 64, k.y - 32);
          if (dynSlotFree()) items.push({ x: k.x - 64, y: k.y - 32, sprite: 99,
                       taken: false, idx: 960, falling: true, vx: 0, vy: 0,
                       cool: 0, life: 198, bossItem: true });
          kong = null;
        }
        break;
      case 7:
        k.timer++;
        if (k.timer > 44) { k.state = 1; } // timer 不歸零（F20）
        else if (k.vy < 0) k.seqTarget = 0xA45A;
        else if (k.vy > 0) k.seqTarget = 0xA45C;
        else {
          k.seqTarget = 0xA45A;
          k.vy = -97; k.vx = -toward * 48; k.grounded = false;
        }
        break;
    }
    if (kong && !(k.state === 6 && k.vy >= 0)) {
      kongAdvanceSeq(k);
      buildKongParts(k);
    }
  }
  function updateBossParts() {
    // LEVEL6 部件實體（0x7018-0x7089）：C(a324) / B對(a325) / A對(a326)
    if (!boss || boss.kind !== 'level6') return;
    var c = L6_PART_C[boss.a324];
    var b = L6_PARTS_B[boss.a325];
    var a = L6_PARTS_A[boss.a326 > 3 ? 0 : boss.a326]; // B131回繞255以索引0代繪（原版讀表外垃圾圖不複製，明標）
    boss.parts = [
      { x: c[0], y: c[1], sprite: boss.stage === 0 ? c[2] : -1 },
      { x: b[1][0], y: b[1][1], sprite: boss.stage < 2 ? b[1][2] : -1 },
      { x: b[0][0], y: b[0][1], sprite: boss.stage < 2 ? b[0][2] : -1 },
      { x: a[1][0], y: a[1][1], sprite: a[1][2] },
      { x: a[0][0], y: a[0][1], sprite: a[0][2] }
    ];
  }
  function damageBoss(dmg) {
    if (!boss || boss.dead) return;
    playSfx(8);
    if (boss.kind === 'levelA') {
      // 投射物框命中（0x6D95，F29）：反應段切換、health 飽和遞減
      boss.counter = (boss.counter + 1) & 3;
      boss.scriptPtr = boss.counter === 0 ? 0xA53C : 0xA530;
      if (boss.health > 0) boss.health--;
      if (boss.health === 0 && !boss.dead) {
        boss.dead = true;
        boss.frameVal = 2;
        // 死亡 4 顆 sprite311 粒子（0x6E0C，F31）：(185,30)，
        // vx 32,-32,16,-16 / vy -160,-160,-176,-176，不進收集流程
        var vxs = [32, -32, 16, -16], vys = [-160, -160, -176, -176];
        for (var i = 0; i < 4; i++) {
          items.push({ x: 185, y: 30, sprite: 311, taken: false,
                       idx: 970 + i, falling: true, vx: vxs[i], vy: vys[i],
                       cool: 0, life: 198, bossItem: true, particle311: true });
        }
      }
    } else { // level6 部件命中（0x7232）：無冷卻、武器消耗
      boss.flashFrame = frame; boss.flashStage = boss.stage; // bit14 一幀
      boss.a320 = 6;
      if (boss.stage < 2) { boss.a325 = 3; boss.a326 = 3; } // 閃爍幀
      boss.hits--;
      if (boss.hits <= 0) {
        boss.hits = 7;
        boss.stage++;
        if (boss.stage >= 3) {
          boss.dead = true; // 無sfx2（B138）
          var base = L6_PART_C[boss.a324];
          spawnBossFoods(base[0] - 200, base[1]);
          spawnBossFoods(base[0] - 168, base[1] + 32);
          spawnBossFoods(base[0] - 232, base[1] + 32);
          spawnBossFoods(base[0] - 264, base[1] - 32);
          if (dynSlotFree()) items.push({ x: base[0] - 264, y: base[1] - 32,
                       sprite: 99, taken: false, idx: 980, falling: true,
                       vx: 0, vy: 0, cool: 0, life: 198, bossItem: true });
          items.forEach(function (it) {
            if (it.bossDrop) it.taken = true; // 清掉落物
          });
        }
      }
      updateBossParts();
    }
  }
  function updateBoss() {
    if (!boss) return;
    boss.timer++;
    if (boss.kind === 'level6') {
      if (!boss.active || boss.dead || boss.stage >= 3) return;
      // 掉落物 435 五槽物理+接觸在 Boss 更新（玩家前，B134，0x6F65）
      items.forEach(function (it) {
        if (it.taken || !it.bossDrop) return;
        it.y += it.vy >> 4;
        it.vx += it.accel;
        if (it.vx >= 32 || it.vx < -32) it.accel = -it.accel;
        var dx435 = it.vx >> 4;
        it.x += dx435;
        it.sprite = 435 + (dx435 > 0 ? 1 : dx435 < 0 ? 2 : 0);
        if (it.y > 2008) { it.taken = true; return; }
        if (player.dead) return;
        if (aabbHit(playerEnt(), it, false).hit) {
          it.taken = true;
          if (!cheat.invincible) {
            player.invuln = 44; player.stun = 22;
            player.attackState = 0; player.attackTime = 0;
            player.attackLatch = false; // B059掉落物清6BCC（0x6F96）
            player.vy = Math.round(-128 * PHYS.knockback / 100);
            player.vx = Math.round(-128 * PHYS.knockback / 100);
            player.shift = 3;
            subEnergyHit();
          }
        }
      });
      updateBossParts(); // 部件重建先於 a324 推進（C 圖慢一幀，0x7089）
      if ((frame & 3) === 0) boss.a324 = boss.a324 >= 2 ? 0 : boss.a324 + 1;
      var bossPaused = boss.a320 >= 1;
      if (boss.a320 >= 1) {
        // 受擊停頓（0x709E）：a320==1 恢復值下一幀生效，索引3 圖滿6幀
        if (boss.a320 === 1) {
          boss.a325 = 2;
          boss.a326 = (boss.a326 - 1) & 0xFF; // B131 stage2可回繞255
          boss.a327 = (boss.a327 + 5) & 0xFF;
        }
        boss.a320--;
      } else if (boss.a327 === 0) {
        // 生成週期（0x70BC，C06）：a325/a326 循環，a326==1 不掉落
        boss.a325 = boss.a325 >= 2 ? 0 : boss.a325 + 1;
        boss.a326 = ((boss.a326 + 1) & 0xFF) > 2 ? 0 : (boss.a326 + 1) & 0xFF; // B131 255->0同幀回復
        var ah = 1;
        if (boss.a326 !== 1) {
          ah = 3;
          shake = 4;
          player.x += 2;
          var slots = items.filter(function (it) {
            return it.bossDrop && !it.taken;
          }).length;
          if (slots < 5) {
            var r1 = rng2(); // R3：一次RNG2同供偏移與速度位元（0x7105）
            var off = r1 & 0x7C;
            if (off & 4) off = -off;
            items.push({ x: player.x + off, y: player.y - 150,
                         sprite: 435, taken: false, idx: 990, falling: true,
                         vx: 0, vy: ((r1 & 3) + 1) << 4, cool: 0,
                         hazard: true, bossDrop: true, accel: 4 });
          }
        }
        boss.a327 = ah;
        boss.a328 = (boss.a328 - 1) & 0xFF;
        if (boss.a328 === 0) {
          boss.a328 = (rng2() & 15) << 3; // 0x714A call 0x3BC0=RNG2（第十五輪深挖證實）
          boss.a327 = ((rng2() & 15) << 3) + 64; // 0x7158 call 0x3BC0=RNG2
          boss.a325 = 0;
        }
        updateBossParts();
      }
      // 部件接觸（0x716D，F27）：A 對兩部件
      if (!player.dead) {
        var pa = boss.parts[4], pb = boss.parts[3];
        var hitA = pa.sprite >= 0 && aabbHit(playerEnt(), pa, false);
        var hitB = !hitA.hit && pb.sprite >= 0 &&
                   aabbHit(playerEnt(), pb, false).hit;
        if (!bossPaused && (hitA.hit || hitB) && !cheat.invincible) {
          player.vy = Math.round(-160 * PHYS.knockback / 100);
          if (player.y > 1979) {
            player.invuln = 44; player.stun = 22;
            player.attackState = 0; player.attackTime = 0;
            player.attackLatch = false; // B059 A部件清6BCC（0x71A5）
            player.vx = Math.round(-128 * PHYS.knockback / 100);
            player.shift = 3;
            subEnergyHit(); subEnergyHit(); subEnergyHit();
          }
        } else if (hitA.stomp) {
          // 踩踏部件彈跳（0x71C0）
          player.vy = keys.jump ? -128 : -64;
        }
      }
      // x>984 界外（0x72D6，F28）：不查 invuln、每幀觸發、無 stun
      if (player.x > 984 && !player.dead && !cheat.invincible) {
        player.invuln = 44; player.stun = 22;
        player.attackState = 0; player.attackTime = 0;
        player.attackLatch = false; // B059右界清6BCC（0x72E3）
        player.vy = Math.round(-144 * PHYS.knockback / 100);
        player.vx = Math.round(-160 * PHYS.knockback / 100);
        player.shift = 3;
        subEnergyHit();
      }
      if (boss.a327 > 0) boss.a327--; // 飽和遞減（0x72FC）
    } else if (boss.kind === 'levelA') {
      if (boss.health <= 0) { boss.frameVal = 2; return; } // 死亡幀（F31）
      if (boss.scriptPtr === null) {
        boss.segIdx = 0; boss.delay = 0; boss.counter = 3;
      }
      if (boss.delay === 0) {
        var seg = LA_SEGMENTS[boss.segIdx % LA_SEGMENTS.length];
        boss.scriptPtr = seg[0];
        boss.delay = seg[1];
        boss.segIdx++;
      }
      // 投射物框 [185,235)x[30,80)（0x6D74，F29）：每幀至多一發扣血
      for (var pi = 0; pi < projectiles.length; pi++) {
        var pr = projectiles[pi];
        if (pr.x >= 185 && pr.x < 235 && pr.y >= 30 && pr.y < 80) {
          damageBoss(pr.dmg);
          break;
        }
      }
      if (boss.health <= 0) { boss.frameVal = 2; return; }
      // script 執行（0x6DC2，C07）：FF=458、FE=459、FD=sfx2、
      // 負值相對跳躍+delay飽和遞減、正值動畫幀每幀一個
      var guard = 0;
      while (guard++ < 500) {
        var b = LA_SCRIPT[boss.scriptPtr - 0xA500];
        if (b === undefined) break;
        if (b === 0xFF) {
          items.push({ x: 200, y: 88, sprite: 458, taken: false, idx: 991,
                       falling: true, vx: -((rng2() & 15) << 3), vy: 0, // R3 0x6F09
                       cool: 0, hazard: true, life: 132, bossItem: true });
          boss.scriptPtr++;
        } else if (b === 0xFE) {
          items.push({ x: (rng2() & 0x7F) - 16, y: 0, sprite: 459, // R3 0x6F3C
                       taken: false, idx: 992, falling: true, vx: 0, vy: 0,
                       cool: 0, hazard: true, life: 66, bossItem: true });
          boss.scriptPtr++;
        } else if (b === 0xFD) {
          playSfx(2);
          boss.scriptPtr++;
        } else if (b >= 128) {
          if (boss.delay > 0) boss.delay--;
          boss.scriptPtr += b - 256;
        } else {
          boss.frameVal = b;
          boss.scriptPtr++;
          break;
        }
      }
    }
  }

  // ---------------- 道具 ----------------
  function itemEligibleStatic(it) {
    // 原版 0x8B4C：視窗 23x44 磚內依記錄序前 20 筆才生成實體；
    // 判定另需 drawn（0x8608 test bit0x20，畫到才可拾）
    var tx = Math.floor(it.x / 16) - Math.floor(camX / 16);
    var ty = Math.floor(it.y / 16) - Math.floor(camY / 16);
    if (tx < 0 || tx > 22 || ty < 0 || ty > 43) return false;
    var n = 0;
    for (var i = 0; i < items.length; i++) {
      var o = items[i];
      if (o.bossItem || o.bossDrop || o.falling || o.idx >= 900) continue;
      var ox = Math.floor(o.x / 16) - Math.floor(camX / 16);
      var oy = Math.floor(o.y / 16) - Math.floor(camY / 16);
      if (ox < 0 || ox > 22 || oy < 0 || oy > 43) continue;
      if (o === it) return n < 20 && itemDrawn(it);
      n++;
    }
    return false;
  }
  function itemDrawn(it) {
    var sz = window.SPRITE_META.sizes[it.sprite] || [32, 32];
    var an = window.SPRITE_META.anchors[it.sprite] || [16, 32];
    var sx = it.x - camX, sy = it.y + (it.bobOff || 0) - camY;
    return sx - an[0] < 320 && sx - an[0] + sz[0] > 0 &&
           sy - sz[1] < 176 && sy > 0;
  }
  function itemHit(it) {
    // 原版 AABB 0x8FA5 道具模式（半寬、玩家當幀 sprite 盒）；
    // bob 偏移入判定（0x8B4C 累加進記錄 y）
    return aabbHit({ x: it.x, y: it.y + (it.bobOff || 0), sprite: it.sprite },
                   playerEnt(), false).hit;
  }
  function advanceItemBob() {
    // 0x8B4C：偶數幀 s+=1、s>=4 時 s=-s+1，偏移累加 0..+6、週期14幀；
    // 視窗外/超20槽凍結（與 itemEligibleStatic 同篩選，drawn 不影響 bob）
    if (frame % 2 !== 0) return;
    var n = 0;
    items.forEach(function (it) {
      if (it.bossItem || it.bossDrop || it.falling || it.idx >= 900) return;
      var tx = Math.floor(it.x / 16) - Math.floor(camX / 16);
      var ty = Math.floor(it.y / 16) - Math.floor(camY / 16);
      if (tx < 0 || tx > 22 || ty < 0 || ty > 43 || n >= 20) return;
      n++;
      it.bobS = (it.bobS || 0) + 1;
      if (it.bobS >= 4) it.bobS = -it.bobS + 1;
      it.bobOff = (it.bobOff || 0) + it.bobS;
    });
  }
  function updateItems() {
    // 原版槽序：動態32槽在前、靜態20槽記錄序在後（0x8608）；
    // 279/311/281 分派 ret 截斷該幀後續道具
    var order = items.slice().sort(function (a, b) {
      var da = (a.bossItem || a.bossDrop || a.idx >= 900) ? 0 : 1;
      var db = (b.bossItem || b.bossDrop || b.idx >= 900) ? 0 : 1;
      return da - db || a.idx - b.idx;
    });
    var stop = false;
    order.forEach(function (it) {
      if (stop) return;
      if (it.taken) return;
      if (it.cool > 0) it.cool--;
      if (it.bossDrop) return; // 物理/接觸在 updateBoss 玩家前（B134）
      if (it.bossItem || it.falling) {
        if (it.life === undefined) it.life = 198; // falling同壽命（D026）
        // 動態道具通用物理（0x630E）：life遞減、反彈不吸附（D027）
        // x+=vx>>4（x<0 反彈）、y+=vy>>4、vy+=9上限、地面反彈不吸附
        if (it.life !== undefined) {
          it.life--;
          if (it.life <= -15) { it.taken = true; return; }
          if (it.life <= 0) return; // 閃爍消退期不移動
        }
        it.x += (it.vx || 0) >> 4;
        if (it.x < 0) { it.x = 0; it.vx = -it.vx; }
        var vyStep = it.vy >> 4;
        it.y += vyStep;
        if (it.vy + 9 < 256) it.vy += 9;
        if (vyStep > 0) {
          if (propAt(Math.floor(it.x / 16), Math.floor(it.y / 16), 1) !== 0) {
            it.vy = (-it.vy) >> 1;
            it.vx = it.vx > 0 ? Math.max(0, it.vx - 8)
              : Math.min(0, it.vx + 8);
          }
        } else if (propAt(Math.floor(it.x / 16),
                          Math.floor(it.y / 16) - 1, 0) !== 0) {
          it.vx = -it.vx;
          it.x += it.vx >> 4;
        }
        // 壽命門檻（0x861A）：life>188 不判定，生成後第10 tick才可拾；
        // LEVEL A boss 掉 311 是正常出口（0x6E0C），不再排除
        if (player.dead || (it.life !== undefined && it.life > 188)) return;
        if (!itemDrawn(it) || !itemHit(it)) return;
        if (collectItem(it)) stop = true;
        return;
      }
      if (player.dead) return;
      if (!it.falling && it.idx < 900 && !itemEligibleStatic(it)) return;
      if (!itemHit(it)) return;
      if (collectItem(it)) stop = true;
    });
    advanceItemBob(); // 判定後重建/bob（0x428 在 0x425 之後）
  }
  function collectFood(it, s) { // 0x87E0食物入庫（D032滿槽刷分照抄）
    // 靜態記錄背書食物：popup分配成功才清記錄；滿槽計數/分數/音效
    // 每幀重演、實體閃一幀，記錄留存待槽釋放（研究A §3.2）。
    // 動態食物（掉落/秘密/BONUS）實體在分派前已清、無條件taken只拾一次。
    var isStatic = !(it.bossItem || it.bossDrop || it.falling || it.idx >= 900);
    foodInv[s - 110] = (foodInv[s - 110] + 1) & 0xFF; // 庫存byte回繞
    foodCollected = (foodCollected + 1) & 0xFFFF; // 總數word回繞（6C9A）
    clearFoodCount = (clearFoodCount + 1) & 0xFFFF;
    if (it.staticFood) compFoodFound++; // 完成率分子僅靜態（低byte公式端處理）
    var fv = FOOD_SCORE[s - 110] || 100;
    addScore(fv); // 先加分（拾取即加、結算再加，原版雙重）
    var fidx = SCORE_VALUES.indexOf(fv);
    var pp = addPopupSprite(74 + (fidx >= 0 ? fidx : 0), it.x, it.y);
    if (pp || !isStatic) it.taken = true;
    else it.flashFrame = frame; // 滿槽：記錄留存、實體閃一幀，次幀重演
  }
  function collectItem(it) {
    var s = it.sprite;
    // 分派順序照原版 0x8608：排除 -> 精確值 -> 範圍 -> fallthrough 保留
    if ([229, 300, 306, 308, 310].indexOf(s) >= 0) return;
    if (s < 53) { it.taken = true; return; } // D020無聲消耗（資料面不可達）
    if (s === 278) { it.flashFrame = frame; return; } // 紅燈無反應、實體閃一幀（0x8657）
    if (s === 279) { it.taken = true; levelClear(false); return true; }
    if (s === 311) { it.taken = true; levelClear(true); return true; }
    if (s === 280) { it.flashFrame = frame; return; } // fallthrough 閃一幀
    if (s === 281) {
      items.forEach(function (o) { if (o.sprite === 280) o.sprite = 281; });
      it.sprite = 280;
      checkpoint = { x: player.x, y: player.y, item: it };
      return true; // 281 分派 ret 截斷（0x8A27）
    }
    if (s === 227) {
      it.taken = true;
      lives = Math.min(99, lives + 1);
      addPopupSprite(227, player.x, player.y); // D006 玩家座標（與A119衝突採D證據）
      playSfx(4);
      return;
    }
    if (s === 66) { it.taken = true; weapon = 0; playSfx(8); return; }
    if (s === 235) { it.taken = true; weapon = 1; playSfx(8); return; }
    if (s === 97) { it.taken = true; weapon = 2; playSfx(8); return; }
    if (s === 277) { it.taken = true; weapon = 3; playSfx(8); return; }
    if (s === 458 || s === 459) {
      it.taken = true;
      if (cheat.invincible) return; // 追加作弊：無敵不扣血不擊退
      if (energy < 1 && !cheat.noDmg) { killPlayer(); return; }
      playSfx(1);
      player.invuln = 44; player.stun = 22; player._hurtFrame = frame;
      spawnParticles(player.x, player.y - 48, 6 + subEnergy, 70); // 先粒子後清sub（A114）
      if (!cheat.noDmg) { energy--; subEnergy = 0; }
      return;
    }
    if (s === 226) {
      // 滿血不消耗、閃一幀、截斷道具迴圈（0x8720；更正第十輪誤判）
      if (energy >= 3) { it.flashFrame = frame; return true; }
      it.taken = true;
      energy = Math.min(3, energy + 1);
      playSfx(4);
      return;
    }
    if (s >= 53 && s <= 73) {
      it.taken = true;
      subEnergy++;
      if (subEnergy >= 6 && energy !== 3) { // D008 照抄!=3
        energy++; subEnergy = 0;
        addPopupSprite(226, it.x, it.y); // D031
      } // 滿血可囤積 >6（0x8804）
      playSfx(8);
      return;
    }
    if (s >= 74 && s <= 91) { it.flashFrame = frame; playSfx(8); return; } // D004不消耗閃一幀
    if (s >= 92 && s <= 96) {
      it.taken = true;
      bonusMask |= (1 << (s - 92)); // 原版無字母 popup
      playSfx(8);
      if (bonusMask === 0x1F) bonusPending = true; // 幀尾生成（D040）
      return;
    }
    if (s >= 98 && s <= 103) {
      it.taken = true;
      toolMask |= (1 << (s - 98));
      playSfx(8);
      if (s === 99) items.forEach(function (o) { if (o.sprite === 278) o.sprite = 279; });
      if ((toolMask & 0x38) === 0x38) toolPending = true; // 幀尾（D044）
      return;
    }
    if (s >= 104 && s <= 117) {
      // 彈簧/食物雙路徑（0x87AC）：掉落中 vy>=128 彈開，否則食物入庫
      if (it.falling && it.vy >= 128) {
        it.vy = -it.vy;
        it.vx = (rng2() & 1) ? 32 : -32; // R3彈簧方向RNG2 bit0（0x87BE）
        if (it.vx === -32) shake = 7; // 僅此分支（0x87CA）
        playSfx(4);
        return;
      }
      if (s < 110) { // 104-109資料面不可達（16關靜態0筆、動態域不含），
        it.taken = true; playSfx(4); return; // 不複製負索引污染（研究A §1.3）
      }
      collectFood(it, s); playSfx(4); return; // 110-117音效4（0x87AC）
    }
    if (s >= 118 && s <= 127) {
      playSfx(8);
      if (player.wing) { it.flashFrame = frame; return; } // 已翅膀保留、閃一幀
      it.taken = true;
      player.wing = true;
      // B059：翅膀拾取不清6BCC attackLatch（原版無此寫入）
      player.attackState = 0; player.attackTime = 0; player.stun = 0;
      player.animId = -1; // 狀態機重置idle等效0xFF（D012）
      return;
    }
    if (s === 198) // D120：全20項mode=7（背離玩家約112幀），再走食物拾取
      trailDots.forEach(function (d) { d.mode = 7; });
    if (s >= 128 && s <= 219) {
      collectFood(it, s); playSfx(8); return; // 128-219音效8（0x87DA）
    }
    if (s === 220 || s === 221) {
      it.taken = true;
      playSfx(1);
      player.invuln = 44; player.stun = 22; player._hurtFrame = frame;
      spawnParticles(player.x, player.y - 48, 6 * energy + subEnergy, 70);
      energy = 0; subEnergy = 0;
      shake = 7;
      addPopupSprite(228, it.x, it.y); // D031
      return;
    }
    if (s === 222) { // 0x88E1：先逐隻擊殺（各加分+多popup）、清記錄、後popup230
      it.taken = true;
      playSfx(0);
      enemiesBySlot().forEach(function (e) { // 槽序（B001）
        // 不排除deadState，死亡飛出可重擊（B107/D056）
        if (e.spawned && !(e.b4 & 0x10) && enemyDrawn(e))
          killEnemy(e, curDmg, -1, true); // B108：222飛出恆向左（sprite word先換FFFF）
      });
      shake = 9;
      addPopupSprite(230, it.x, it.y); // D031改序（研究A §3.4，幾乎必被擊殺popup擠掉）
      return;
    }
    if (s === 223) { // 0x8934：先逐隻抑制+掉4食物、清記錄、後popup231
      it.taken = true;
      playSfx(0); // 無 shake（0x8934）
      enemiesBySlot().forEach(function (e) {
        if (e.spawned && !(e.b4 & 0x10) && enemyDrawn(e)) {
          e.deadState = true; e.state = 0xFF; e.curSprite = -1;
          e.suppressRespawn = true; // 永久抑制重生（B109）
          spawnBossFoods(e.x, e.y);
          finishEnemyDeath(e);
        }
      });
      addPopupSprite(231, it.x, it.y); // D031改序（研究A §3.4）
      return;
    }
    if (s === 234) {
      it.taken = true;
      if (!hasLighter) { hasLighter = true; darknessTarget = 1; darknessDir = 1; darknessStep = 0; playSfx(1); }
      return;
    }
    if (s === 233) {
      it.taken = true;
      if (hasLighter) { hasLighter = false; darknessTarget = 0; darknessDir = -1; darknessStep = 0; }
      return;
    }
    it.flashFrame = frame; // fallthrough：不消耗、閃一幀（0x871D）
  }
  // ---------------- 出口 / 過關結算 ----------------
  function normalDest(idx) {
    // 0x8A54 重映射後 +1：3關->E、E->4關、7關->G、G->8關
    var remap = { 2: 12, 13: 2, 6: 14, 15: 6 };
    var r = remap[idx] !== undefined ? remap[idx] : idx;
    if (idx === 9) return null; // A 關正常出口不存在，推導結局
    var dest = r + 1;
    return dest > 15 ? null : dest;
  }
  var SECRET_TABLE = [255, 12, 11, 10, 255, 255, 255, 255, 255, 14];
  function secretDest(idx) {
    // 秘密對照表 DS:0x2CF2：idx<10 進獎勵關；idx>=10 反查 i 後
    // 走正常演出+食物結算再 +1（0x4E72，B->5、C->4、D->3、F->A）
    if (idx < 10) return SECRET_TABLE[idx] === 255 ? null : SECRET_TABLE[idx];
    for (var i = 0; i < SECRET_TABLE.length; i++)
      if (SECRET_TABLE[i] === idx) return i + 1;
    return null;
  }
  function secretIsReturn(idx) { return idx >= 10; }
  function levelClear(secret) {
    clearSecret = secret;
    clearDest = secret ? secretDest(levelIndex) : normalDest(levelIndex);
    clearQueue = [];
    clearFoods = []; // 食物段生成點frame&7==0（研究C §1.5）
    // 進獎勵關不結算；獎勵關返回走正常演出+食物結算（0x4E72）
    // dest為E/G(idx13/15)只淡出不結算演出（D087）
    var toEG = !secret && (clearDest === 13 || clearDest === 15);
    clearDone = (secret && !secretIsReturn(levelIndex)) || toEG;
    clearScan = 110;
    if (!clearDone) {
      for (var i = 0; i < foodInv.length; i++) {
        for (var j = 0; j < foodInv[i]; j++) clearQueue.push(i + 110);
      }
    }
    // 過關演出逐段（研究C §1，0x4F17起）：0跑入(60,175)公式幀數->
    // 1三燈滑入69幀->2skid17幀(x+31)->3食物vblank節奏(8N+32-p)->
    // 4等2vblank+跑出103幀(玩家+233)；無食物跳2/3段。各段先畫後移，
    // drawX/drawY為本幀繪製快照。實際螢幕座標不夾x（A121）
    clearAnim = { x: player.x - camX, y: player.y - camY, phase: 0,
                  drawX: player.x - camX, drawY: player.y - camY,
                  seqIdx: 0, sprite: 0, vx: 64, lightX: 360,
                  foodAcc: 0, waitV: 0,
                  lights: [{ x: 360, y: 175, spr: 100 },
                           { x: 360, y: 148, spr: 98 },
                           { x: 360, y: 155, spr: 104 }] };
    setState('levelclear');
    if (!clearDone) playMusic('BRAVO'); // 進獎勵/E/G不播結算曲（D087）
    if (darkness > 0) { darknessTarget = 0; darknessDir = -1; darknessStep = 0; }
  }
  function clearSeqAdvance(seq, loop) {
    var ca = clearAnim;
    ca.sprite = seq[Math.min(ca.seqIdx, seq.length - 1)];
    ca.seqIdx++;
    if (ca.seqIdx >= seq.length) ca.seqIdx = loop;
  }
  function clearLightAnim(ca) { // 第三燈104-109，繪製前frame&3推進（0x53DE）
    if (frame % 4 === 0)
      ca.lights[2].spr = 104 + (ca.lights[2].spr - 104 + 1) % 6;
  }
  function updateLevelClear() {
    updateDarkness();
    var ca = clearAnim;
    if (!ca) return;
    ca.drawX = ca.x; ca.drawY = ca.y; // 先畫後移快照
    ca.lights.forEach(function (L) { L.drawX = L.x; });
    ca.lightX = ca.lights[0].x;
    if (ca.phase === 0) { // 跑入（0x4F17）：各軸朝(60,175)移2px、無號判定怪癖
      clearSeqAdvance(RUN_SEQ, 0);
      var moved = false;
      [['x', 60], ['y', 175]].forEach(function (ax) {
        var d = ca[ax[0]] - ax[1];
        if (((d & 0xFFFF) >= 2)) { ca[ax[0]] -= d >= 0 ? 2 : -2; moved = true; }
        else ca[ax[0]] = ax[1]; // snap（v=target-1時先跳target+1次幀snap）
      });
      if (!moved) ca.phase = 1; // 段幀數=max(fx,fy)，公式見研究C §1.1
      return;
    }
    if (ca.phase === 1) { // 三燈滑入69幀：畫360..156、離開x=153（0x4F7C）
      clearSeqAdvance(RUN_SEQ, 0); // 玩家原地跑步續播不重置
      clearLightAnim(ca);
      ca.lights.forEach(function (L) { L.x -= 3; });
      ca.lightX = ca.lights[0].x;
      if (ca.lightX <= 153) {
        if (clearDone || clearFoodCount === 0) {
          // 無食物（6C9A==0）skid/食物整段跳過（0x4FD9）；EG/秘密亦跳
          clearDone = true; ca.phase = 4; ca.seqIdx = 0; ca.waitV = 0;
        } else { ca.phase = 2; ca.seqIdx = 0; ca.vx = 64; }
      }
      return;
    }
    if (ca.phase === 2) { // skid17幀（0x4FE3）：vx64摩擦3/幀、x+31至91
      clearSeqAdvance(PLAYER_SEQ[18].s, PLAYER_SEQ[18].loop);
      clearLightAnim(ca);
      ca.vx -= 3; // 摩擦|vx|-=12>>2（0x653A）
      ca.x += ca.vx >> 4;
      if ((ca.vx >> 4) === 0) { ca.phase = 3; ca.seqIdx = 0; ca.foodAcc = 0; }
      return;
    }
    if (ca.phase === 3) { // 食物段vblank節奏70Hz（0x5020，非邏輯幀）
      // 每邏輯幀推進70*step/1000個vblank迭代；總迭代8N+32-p
      // （p=入段frame mod8），frame逐vblank迭代遞增（研究C §1.5/5.2）
      ca.foodAcc += 70 * (adlibSpeed ? STEP_ADLIB : STEP_MS) / 1000;
      while (ca.foodAcc >= 1 && ca.phase === 3) {
        ca.foodAcc--;
        clearSeqAdvance(PLAYER_SEQ[17].s, 0); // 呼吸序列16格
        clearLightAnim(ca);
        ca.drawX = ca.x; ca.drawY = ca.y;
        ca.lights.forEach(function (L) { L.drawX = L.x; });
        frame = (frame + 1) & 0xFFFF; // 繪製遞增（生成判定讀遞增後值）
        var bp = clearFoods.length; // 落地前計數
        clearFoods = clearFoods.filter(function (cf) {
          if (cf.vy < 128) cf.vy += 8;
          cf.y += cf.vy >> 4;
          if (cf.y >= 145) { // 落地加分+音效8（0x5041，27次更新落地）
            addScore(FOOD_SCORE[cf.sprite - 110] || 100);
            foodInv[cf.sprite - 110]--;
            playSfx(8);
            return false;
          }
          return true;
        });
        if (frame % 8 === 0) { // 生成點：每8vblank生一件（同時最多4件）
          var pick = -1;
          if (clearQueue.length && clearFoods.length < 20) {
            for (var scan = 0; scan < 110; scan++) {
              var cand = 110 + ((clearScan - 110 + scan) % 110);
              var qi = clearQueue.indexOf(cand);
              if (qi >= 0) {
                pick = qi; clearScan = cand + 1 > 219 ? 110 : cand + 1; break;
              }
            }
            if (pick < 0) pick = 0;
            clearFoods.push({ sprite: clearQueue.splice(pick, 1)[0],
                              x: 155, y: 0, vy: 0 });
          } else if (!clearQueue.length && bp === 0) {
            clearDone = true; clearFoodCount = 0;
            foodInv = new Array(110).fill(0);
            ca.phase = 4; ca.seqIdx = 0; ca.waitV = 0;
          }
        }
      }
      return;
    }
    // phase4：先等2vblank（不繪製不換頁）再跑出103幀（0x50FC）
    if (ca.waitV < 2) {
      ca.waitV += 70 * (adlibSpeed ? STEP_ADLIB : STEP_MS) / 1000;
      if (ca.waitV < 2) return;
    }
    clearSeqAdvance(RUN_SEQ, 0);
    clearLightAnim(ca);
    ca.lights.forEach(function (L) { L.x -= 2; });
    ca.lightX = ca.lights[0].x;
    ca.x += ca.lightX >= 0 ? 2 : 3; // 燈遞減後判定，總位移+233
    if (ca.lightX <= -53) nextLevel(); // 畫至-51共103幀、離開-53
  }
  function settleAllFood() {
    clearQueue.forEach(function (s) { addScore(FOOD_SCORE[s - 110] || 100); });
    clearFoods.forEach(function (cf) {
      addScore(FOOD_SCORE[cf.sprite - 110] || 100);
    });
    clearQueue = []; clearFoods = []; clearDone = true; clearFoodCount = 0;
    foodInv = new Array(110).fill(0);
  }
  function nextLevel() {
    if (demoMode) { // demo結束走gameover路徑（D101）
      demoMode = false; score = 0; next1UpCount = 0;
      setState('gameover'); playMusic('BOULA'); return;
    }
    if (!clearDone) { settleAllFood(); return; }
    // 結算尾載入準備填風粒子表512抽（0x5153，研究C §5.3）：下一關
    // 進關再填一次才重播種，跨關粒子表為第二次填表結果（補抽）
    for (var wi = 0; wi < 256; wi++) { rng2(); rng2(); }
    if (clearDest === null || clearDest === undefined) {
      setState('theend'); return;
    }
    if ((clearDest === 8 || clearDest === 9) && mode !== 'expert') {
      castleNext = null; setState('castle'); return; // beginner 結局
    }
    if (clearDest < 10) { mapNext = clearDest; setState('map'); playMusic('CARTE'); }
    else loadLevel(clearDest);
  }

  // ---------------- 繪製 ----------------
  var TOOL_REMAP = [[312,316,139],[318,329,164],[330,339,162],[340,341,146],
    [342,344,145],[345,348,157],[349,354,153],[355,358,178],[359,365,161],
    [366,369,164],[370,378,160],[379,381,139],[382,385,143],[386,395,134],
    [396,401,147],[402,404,214]];
  function toolRemapSprite(spr) { // 工具計時期間敵圖重映射（DS:0xA7FD）
    if (!toolTimer) return spr;
    for (var i = 0; i < TOOL_REMAP.length; i++)
      if (spr >= TOOL_REMAP[i][0] && spr <= TOOL_REMAP[i][1]) return TOOL_REMAP[i][2];
    return spr;
  }
  // 剪影plane語意已證實（研究B §2，四繪製路徑逐指令核完）：
  // 模式0（blink）=idx0黑、模式0x10（bit14）=idx15當關盤、blink優先。
  // tint快取取代ctx.filter（色偏+Safari支援風險）；source-in只留alpha
  // 形狀（二值alpha與mask平面全等），不用getImageData無taint問題。
  var silCache = {};
  function silhouetteSprite(idx, sheet, mode) { // mode:'black'|'bright'
    var key = sheet.src + '|' + idx + '|' + mode + '|' +
              (lv ? lv.palette : -1);
    if (silCache[key]) return silCache[key];
    var r = window.SPRITE_META.rects[idx], sz = window.SPRITE_META.sizes[idx];
    var c = document.createElement('canvas');
    c.width = sz[0]; c.height = sz[1];
    var g = c.getContext('2d');
    g.drawImage(sheet, r[0], r[1], sz[0], sz[1], 0, 0, sz[0], sz[1]);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = mode === 'bright'
      ? ((lv && PALETTES[lv.palette]) ? palColor(15) : '#fff') : '#000';
    g.fillRect(0, 0, sz[0], sz[1]);
    silCache[key] = c; return c;
  }
  function drawSprite(idx, x, y, flip, sheet, white) {
    var meta = window.SPRITE_META;
    if (idx < 0 || idx >= meta.sizes.length) return;
    var r = meta.rects[idx], sz = meta.sizes[idx], an = meta.anchors[idx].slice();
    if (an[0] > 127) an[0] -= 256; // anchorX signed byte（255=-1）
    var dx = Math.round(x - an[0]);
    var dy = Math.round(y - an[1]);
    var src = sheet, sx = r[0], sy = r[1];
    if (white && sheet.complete && sheet.naturalWidth > 0) {
      // 圖集未載入時不建tint快取（避免快取空白圖），該幀畫原圖
      src = silhouetteSprite(idx, sheet, white === 'bright' ? 'bright' : 'black');
      sx = 0; sy = 0;
    }
    if (flip) {
      ctx.save();
      ctx.translate(Math.round(x + an[0]), 0);
      ctx.scale(-1, 1);
      ctx.drawImage(src, sx, sy, sz[0], sz[1], 0, dy, sz[0], sz[1]);
      ctx.restore();
    } else {
      ctx.drawImage(src, sx, sy, sz[0], sz[1], dx, dy, sz[0], sz[1]);
    }
  }
  function playerSprite() { return player.curSprite; }
  function itemBob(it) {
    // bob 偏移 0..+6px、週期14幀，判定與顯示共用（0x8B4C）
    return it.bobOff || 0;
  }
  // 渲染插值（追加設計，預設關）：邏輯不變，prev->curr lerp
  var interpOn = false, adlibSpeed = false, renderAlpha = 1;
  var prevSnap = null, currSnap = null;
  function snapState() {
    var m = {};
    enemies.forEach(function (e) { m['e' + e.idx] = [e.x, e.y]; });
    platforms.forEach(function (pl, i) { m['p' + i] = [pl.x, pl.y]; });
    projectiles.forEach(function (pr) { m['j' + pr.id] = [pr.x, pr.y]; });
    return { state: state, level: levelIndex, camX: camX, camY: camY,
             player: player ? [player.x, player.y] : null,
             kong: kong ? [kong.x, kong.y] : null,
             boss: boss ? [boss.x, boss.y] : null, m: m };
  }
  function ip(key, x, y) {
    if (!interpOn || renderAlpha >= 1 || !prevSnap || !currSnap ||
        prevSnap.state !== currSnap.state || prevSnap.level !== currSnap.level)
      return [x, y];
    var a = key === 'player' ? prevSnap.player :
            key === 'kong' ? prevSnap.kong :
            key === 'boss' ? prevSnap.boss : prevSnap.m[key];
    if (!a || Math.abs(x - a[0]) > 32 || Math.abs(y - a[1]) > 32) return [x, y];
    return [a[0] + (x - a[0]) * renderAlpha, a[1] + (y - a[1]) * renderAlpha];
  }
  function palColor(idx) {
    var c = PALETTES[lv.palette][idx];
    return 'rgb(' + dac8(c[0]) + ',' + dac8(c[1]) + ',' + dac8(c[2]) + ')';
  }
  function drawChainDots() { // B015繪製/釋放0x4D82：1px色15、繪後全釋放
    lastChainDots = chainDots.length;
    if (!chainDots.length) return;
    ctx.fillStyle = palColor(15);
    chainDots.forEach(function (d) {
      var px = d.x + (((SIN_TABLE[d.angle] >> 2) * d.radius) >> 4) - camX;
      var py = d.y + (((COS_TABLE[d.angle] >> 2) * d.radius) >> 4) - camY;
      if (px >= 0 && px < 320 && py >= 0 && py < 176) ctx.fillRect(px, py, 1, 1);
    });
    chainDots = [];
  }
  function updateTrail() { // D120更新0x56BB（繪序前景後）
    trailDots.forEach(function (d) {
      d.timer--;
      if (d.timer < 0) { // 重瞄
        d.timer = (rng() & 7) + 3; // RNG1 0x286D
        var tx = rng2() & 0xF;
        if (player.x < (d.x >> 3)) tx = -tx;
        if ((d.mode & 7) !== 0) tx = -tx;
        var ty = rng2() & 0xF;
        if (player.y < (d.y >> 3) + 32) ty = -ty;
        if ((d.mode & 7) !== 0) ty = -ty;
        var magx = rng() & 0x1F; // RNG1
        d.vx = tx < 0 ? -magx : magx;
        var magy = tx === 0 ? 2
          : Math.min(32, Math.floor(Math.abs(ty) * 8 / Math.abs(tx)));
        d.vy = ty < 0 ? -magy : magy;
        if ((frame & 0xF) === 0 && (d.mode & 7) !== 0) d.mode--;
      }
      var nx = d.x + d.vx;
      if (nx >= -32768 && nx <= 32767) d.x = nx; // 溢位還原該步（0x5789）
      d.y += d.vy;
    });
  }
  function drawTrail() { // D120單像素色14/15逐幀交替（timer奇偶）
    trailDots.forEach(function (d) {
      var px = (d.x >> 3) - camX, py = (d.y >> 3) - camY;
      if (px < 0 || px >= 320 || py < 0 || py >= 176) return;
      ctx.fillStyle = palColor((d.timer & 1) ? 15 : 14);
      ctx.fillRect(px, py, 1, 1);
    });
  }
  function stepWindParticles() { // C109粒子層0x3B44（幀尾updateWind內）
    windPixels.length = 0;
    if (!windForce) return; // force=0連重擲都不跑
    var half = windForce >> 1;
    for (var i = 0; i < windForce; i++) {
      var v = (windSlots[i] + 0x4F) & 0xFFFF;
      windSlots[i] = v;
      var bx = (v - camTileX()) & 0x1FFF; // 只減camTileX磚（視差怪癖照抄）
      if (bx >= 7000) { bx -= 7000; windSlots[i] = bx; }
      var cl = ((v & 1) << 1) | ((v >> 7) & 1);
      windPixels.push({ x: (bx % 40) * 8 + (6 - cl),
                        y: Math.floor(bx / 40),
                        wide: i < windForce - half });
    }
    var idx = rng2();
    windSlots[idx] = (rng2() << 8) | rng2(); // 每幀重擲一槽
  }
  function updateWind() { // A019幀尾成長0x3B03（玩家更新+繪製後原版序，
    // JS在update play分支末尾；frame/levelTimer載入清零、首幀讀0，
    // 成長在第4,8,12...幀，相位靜態可定（研究C §5.1撤銷不可考）
    if (levelIndex !== 15) return;
    if ((levelTimer & 3) !== 0) { stepWindParticles(); return; }
    var seg = WIND_SEG[windStage];
    if (seg[0] < levelTimer) {
      windForce += seg[1];
      var nextStart = windStage < 2 ? WIND_SEG[windStage + 1][0] : 0xFFFF;
      if (nextStart < levelTimer && windStage < 2) windStage++;
    }
    windForce = Math.max(0, Math.min(seg[2], windForce)); // 夾舊段cap
    stepWindParticles();
  }
  function drawWindParticles() { // C109更正（研究B）：GC3=0x10是OR非XOR，
    // 四平面全開OR 1 -> palette idx15純色像素，fillRect即精確（舊difference
    // 反色錯誤：深底應近白、重疊應冪等不二次反相）
    if (!windPixels.length) return;
    ctx.fillStyle = palColor(15);
    windPixels.forEach(function (pt) {
      ctx.fillRect(pt.x, pt.y, 1, 1);
      if (pt.wide && pt.y + 1 < 176) ctx.fillRect(pt.x, pt.y + 1, 2, 1);
    });
  }
  function drawPlay() {
    // frame已於邏輯幀尾遞增，繪製讀者讀遞增後值（研究C §5）；
    // render重複繪製不遞增、不改狀態
    var imgs = levelImages[levelIndex];
    // 震動垂直約 shake px 隔幀遞減（0x4E24），HUD 不跟震
    var shakeY = (shake > 0 && frame % 2 === 0) ? shake : 0;
    var rcamX = camX, rcamY = camY;
    if (interpOn && renderAlpha < 1 && prevSnap && currSnap &&
        prevSnap.state === currSnap.state && prevSnap.level === currSnap.level) {
      rcamX = prevSnap.camX + (camX - prevSnap.camX) * renderAlpha;
      rcamY = prevSnap.camY + (camY - prevSnap.camY) * renderAlpha;
    }
    var rviewY = rcamY - shakeY;
    ctx.drawImage(imgs.back, 0, -shakeY);
    var tx0 = Math.floor(rcamX / 16), ty0 = Math.floor(rviewY / 16);
    var tx1 = tx0 + 21, ty1 = ty0 + 12;
    var x, y, t;
    // 動畫磚p2&0x80三幀循環（C050）；LEVEL G風>=20每2幀（C109間隔）
    var animInterval = (levelIndex === 15 && windForce >= 20) ? 2 : 4;
    var animPhase = Math.floor(frame / animInterval) % 3;
    for (y = ty0; y <= ty1; y++) {
      for (x = tx0; x <= tx1; x++) {
        t = tileAt(x, y);
        if (lv.props[2][t] & 0x80) t = t + animPhase;
        if (lv.lookup[t] === 0x100 || lv.lookup[t] === 65535) continue;
        ctx.drawImage(imgs.tiles, (t % 16) * 16, Math.floor(t / 16) * 16, 16, 16,
                      Math.round(x * 16 - rcamX),
                      Math.round(y * 16 - rviewY), 16, 16);
      }
    }
    if (levelIndex === 9 && boss && boss.kind === 'levelA') {
      // 表情 tile 區塊（B150/D113，0x6E3E）：來源 cols20+6f..25+6f
      // rows0-6，目的像素(192,0) 6x7；f=4常態、2死亡
      var ff = clamp(boss.frameVal || 0, 0, 4);
      for (var fy = 0; fy < 7; fy++) {
        for (var fx = 0; fx < 6; fx++) {
          var ft = tileAt(20 + 6 * ff + fx, fy);
          if (lv.lookup[ft] === 0x100 || lv.lookup[ft] === 65535) continue;
          ctx.drawImage(imgs.tiles, (ft % 16) * 16, Math.floor(ft / 16) * 16,
                        16, 16, 192 + fx * 16, fy * 16, 16, 16); // 螢幕座標
        }
      }
    }
    drawChainDots(); // B015：tile後、sprite前（前景覆蓋差一層明標）
    // 繪製順序（0x289A）：Kong/平台 -> 浮字 -> 道具 -> 怪物 -> 投射物
    // -> 玩家 -> 武器；前景後粒子層（0x56BB）
    if (kong) {
      // 五部件畫序 arm→root→body→head→back（group18 root→arm→…），
      // back 最上層；flash 五部件一幀近白；drawn 供下幀身體碰撞
      var order = kong.group === 18 ? [0, 3, 1, 2, 4] : [3, 0, 1, 2, 4];
      order.forEach(function (pi) {
        var part = kong.parts[pi];
        if (!part) return;
        var msz = SPRITE_META.sizes[part.sprite] || [32, 32];
        var man = SPRITE_META.anchors[part.sprite] || [16, 32];
        var sx = part.x - rcamX, sy = part.y - rviewY;
        var lax = man[0] > 127 ? man[0] - 256 : man[0];
        part.drawn = sx - lax < 320 && sx - lax + msz[0] >= 0 && // R14右界>=
                     sy - msz[1] < 176 && sy > 0; // bit13 定義
        drawSprite(part.sprite, sx, sy, part.flip, imgs.sprites,
                   kong.flash > 0 ? 'bright' : false);
      });
      // kong.flash邏輯幀首清除，恰顯示一幀（render不改狀態）
      var hearts = (kong.state !== 6 && kong.parts[0] && kong.parts[0].drawn)
        ? Math.min(8, Math.max(0, kong.health) >> 3) : 0; // B127 閘門
      for (var hi = 0; hi < hearts; hi++)
        drawSprite(309, 13 + hi * 5, 170, false, imgs.sprites);
    }
    if (boss && (!boss.dead || boss.kind === 'levelA')) {
      if (boss.kind === 'level6') {
        if (boss.active) {
          // 畫序 A0→A1→B0→B1→C（槽遞減 0x289A）；flash 目標部件
          // 一幀近白剪影，索引3 圖正常顏色（0x7232）
          var flashIdx = boss.flashFrame === ((frame - 1) & 0xFFFF)
            ? (boss.flashStage === 0 ? [0]
               : boss.flashStage === 1 ? [2, 1] : [4, 3]) : [];
          [4, 3, 2, 1, 0].forEach(function (pi) {
            var part = boss.parts[pi];
            if (!part || part.sprite < 0) return;
            drawSprite(part.sprite, part.x - rcamX, part.y - rviewY,
                       false, imgs.sprites,
                       flashIdx.indexOf(pi) >= 0 ? 'bright' : false);
          });
          var lh = Math.max(0, (2 - boss.stage) * 2); // 血量圖示（0x6F65）
          for (var li = 0; li < lh; li++)
            drawSprite(309, 13 + li * 5, 170, false, imgs.sprites);
        }
      } else {
        // LEVEL A 本體是 tilemap 臉（cols12-19），不用 sprite438
        // （438為LEVEL6 flash圖）；表情tile區塊已實作於上方（E078結案）
        var bh = Math.max(0, boss.health) >> 2;
        for (var bi = 0; bi < bh; bi++)
          drawSprite(309, 13 + bi * 5, 170, false, imgs.sprites);
      }
    }
    platforms.forEach(function (pl, pli) {
      if (pl._inSlot === false) return; // 顯示槽上限7（C085）
      var pp2 = ip('p' + pli, pl.x, pl.y);
      drawSprite(pl.sprite, pp2[0] - rcamX, pp2[1] - rviewY, false, imgs.sprites);
    });
    popups.forEach(function (pp) {
      drawSprite(pp.sprite, pp.x - rcamX, pp.y - rviewY - pp.t,
                 false, imgs.sprites);
    });
    items.forEach(function (it) {
      if (it.taken || it.flashFrame === ((frame - 1) & 0xFFFF)) return; // 閃一幀
      var bob = it.falling ? 0 : itemBob(it);
      drawSprite(it.sprite, it.x - rcamX, it.y - rviewY + bob,
                 it.flip, imgs.sprites);
    });
    enemies.forEach(function (e) {
      if (!e.spawned) return;
      e.drawn = entityDrawn(e.x, e.y, effSprite(e), e.vx < 0); // B012前幀值
      e._drawnSet = true;
      var ep = ip('e' + e.idx, e.x, e.y);
      // 翻轉 = vx<0；閃爍白閃 1/4 幀不消失（0x28E2）
      // bit14受擊=bright idx15（舊版畫黑錯誤）；blink模式0黑且優先，
      // 計數在繪製常式遞減、=1遞減後歸0故命中幀顯示bright（研究B §2）
      var sil = (e.blink > 1 && frame % 4 !== 3) ? true
              : e.flashWhite > 0 ? 'bright' : false;
      drawSprite(toolRemapSprite(e.curSprite), ep[0] - rcamX, ep[1] - rviewY,
                 e.vx < 0, imgs.sprites, sil);
    });
    projectiles.forEach(function (pr) {
      var jp = ip('j' + pr.id, pr.x, pr.y);
      drawSprite(pr.sprite, jp[0] - rcamX, jp[1] - rviewY,
                 pr.vx < 0, imgs.sprites);
    });
    if (state !== 'levelclear') { // 過關演出玩家另繪（螢幕座標）
      var plp = ip('player', player.x, player.y);
      // 無敵閃爍：3/4 幀剪影、1/4 正常，武器同步（0x28E2/0x5B46）
      var blinkSil = player.invuln > 0 && frame % 4 !== 3 && !player.dead;
      drawSprite(playerSprite(), plp[0] - rcamX, plp[1] - rviewY,
                 !player.dead && player.dir < 0, imgs.sprites, blinkSil);
      if (player.weaponEnt && !player.dead) {
        drawSprite(player.weaponEnt.sprite,
                   player.weaponEnt.x - rcamX, player.weaponEnt.y - rviewY,
                   player.dir < 0, imgs.sprites, blinkSil);
      }
    }
    for (y = ty0; y <= ty1; y++) {
      for (x = tx0; x <= tx1; x++) {
        t = tileAt(x, y);
        var op = lv.opacity[t];
        if ((lv.props[2][t] & 0x40) !== 0 && op < 163) {
          ctx.drawImage(imgs.front, (op % 16) * 16, Math.floor(op / 16) * 16, 16, 16,
                        Math.round(x * 16 - rcamX),
                        Math.round(y * 16 - rviewY), 16, 16);
        }
      }
    }
    particles.forEach(function (pt) {
      drawSprite(pt.sprite, pt.x - rcamX, pt.y - rviewY, pt.vx < 0, imgs.sprites);
    });
    drawTrail(); // D120前景後（0x56BB）
    drawWindParticles(); // C109前景/粒子之上、HUD之下（0x449）
    drawHUD();
    applyDarknessLUT(); // 逐色palette插值含HUD（D110）
    if (paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暫停', 160, 92);
      ctx.font = '13px "Microsoft JhengHei", sans-serif';
      ctx.fillText('Esc 或「暫停」鈕繼續', 160, 116);
    }
  }
  function drawHUD() {
    ctx.drawImage(images.statusbar, 0, GAME_H);
    // 狀態列底圖320x23，底列無自加線（D059）
    var glyphs = images.hud_glyphs;
    function glyph(i, x, y) {
      ctx.drawImage(glyphs, i * 16, 0, 16, 12, x, y, 16, 12);
    }
    glyph(Math.min(9, Math.max(0, lives)), 40, 185);
    var s = ('0000000' + score).slice(-7);
    for (var i = 0; i < 7; i++) glyph(+s[i], 72 + i * 16, 185);
    for (i = 0; i < 3; i++) glyph(i < energy ? 10 : 11, 200 + i * 16, 185);
    var pos = [[264, 182], [272, 178], [280, 184], [288, 181], [296, 179]];
    for (i = 0; i < 5; i++) {
      if ((bonusMask & (1 << i)) &&
          !(bonusFlash > 0 && (frame & 2))) { // 集滿閃爍bit1（D042）
        glyph(12 + i, pos[i][0], pos[i][1]);
      }
    }
  }
  // D072/D078/D080/D104字型全套：完成率字母A-Z=sprite241-266、%=267
  // （當關圖集）、數字=ALLFONTS+0x1C70（font_digits 4變體列，依當關盤
  // 查列，第十六輪研究B §3；字格全不透明含idx0黑描邊）；mode/password=
  // ALLFONTS+0x1FE0大字型37字（font_mode，字序0-9A-Z_，B114盤）
  var DIGIT_VARIANT = {4:0,6:0,7:0,8:0, 1:1,2:1,10:1,11:1,12:1, 3:2, 5:3};
  function drawCompletionText(text, x, y) { // 16px前進（0x49B4/0x4974）
    var sheet = levelImages[levelIndex].sprites;
    var dv = DIGIT_VARIANT[lv.palette] || 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], gx = x + i * 16;
      if (ch === ' ') continue;
      ctx.fillStyle = '#000'; ctx.fillRect(gx, y, 16, 11); // 字格黑底（原版不透明）
      if (ch >= '0' && ch <= '9')
        ctx.drawImage(images.font_digits, (ch.charCodeAt(0) - 48) * 16, dv * 11,
                      16, 11, gx, y, 16, 11);
      else if (ch === '%')
        drawSprite(267, gx + 8, y + 11, false, sheet);
      else if (ch >= 'A' && ch <= 'Z')
        drawSprite(241 + ch.charCodeAt(0) - 65, gx + 8, y + 11, false, sheet);
    }
  }
  function drawModeText(text, x, y, advance) { // 16x12字形（列2-13裁切）
    var order = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_';
    for (var i = 0; i < text.length; i++) {
      var gi = order.indexOf(text[i] === '[' ? '_' : text[i]);
      if (gi >= 0)
        ctx.drawImage(images.font_mode, gi * 16, 0, 16, 12,
                      x + i * advance, y, 16, 12);
    }
  }
  function drawMotif() { // MOTIF B114盤；背景向右捲4px/vblank+垂直正弦
    // 積分捲動（研究B §4a，舊-3px/幀方向速率皆錯已更正；386+行為，
    // 8086/286原版無垂直捲動明標；70Hz為planar模式常數假設）
    var ox = ((-motifH) % 320 + 320) % 320;
    var oy = ((-motifY) % 200 + 200) % 200;
    ctx.drawImage(images.motif_b114, ox - 320, oy - 200);
    ctx.drawImage(images.motif_b114, ox, oy - 200);
    ctx.drawImage(images.motif_b114, ox - 320, oy);
    ctx.drawImage(images.motif_b114, ox, oy);
  }
  function completionPercent() {
    var denom = compSecretTotal + compFoodTotal;
    var numer = compSecretFound + compFoodFound;
    return denom === 0 ? 100 : Math.floor((numer & 0xFF) * 100 / denom);
  }
  function drawTextCenter(text, y, size, color) {
    ctx.font = 'bold ' + size + 'px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    var w = ctx.measureText(text).width + 16;
    ctx.fillRect(160 - w / 2, y - size - 4, w, size + 12);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(text, 160, y);
  }
  // present漸變（研究B §4b，indexed逐vblank分塊）：淡入32趟x8vblank
  // （每vblank處理32色、每分量+2上限61）->標題瞬時覆蓋頂部93列->
  // 漸變朝目標盤DS:0xACE3（每vblank82分量、+-2、|差|<2 snap計bp，
  // 整趟bp=0提前結束為原版bug照抄）總計約490vblank≈170邏輯幀(SB)。
  // bl分塊相位初值不可考（影響<1vblank分組錯位，明標）；70Hz模式常數。
  var presentAnim = null;
  function b64bytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function initPresent() {
    if (!window.PRESENT_DATA) { presentAnim = null; return; }
    presentAnim = {
      phase: 'fade', group: 0, passInc: 0, comp: 0, bp: 0, acc: 0,
      cur: new Uint8Array(768),
      pal: b64bytes(window.PRESENT_DATA.pal),
      target: b64bytes(window.PRESENT_DATA.target),
      pix: b64bytes(window.PRESENT_DATA.pix),
      title: b64bytes(window.PRESENT_DATA.title), done: false
    };
  }
  function stepPresentVblank(a) {
    var i, c;
    if (a.phase === 'fade') {
      for (i = a.group * 32; i < a.group * 32 + 32 && i < 255; i++)
        for (c = 0; c < 3; c++) {
          var k = i * 3 + c;
          if (a.cur[k] < a.pal[k] && a.cur[k] <= 61) { a.cur[k] += 2; a.passInc++; }
        }
      a.group++;
      if (a.group >= 8) {
        a.group = 0;
        if (!a.passInc) { // 淡入完：標題瞬時覆蓋（無等待）
          a.pix.set(a.title.subarray(0, 29760), 0);
          a.phase = 'grad'; a.comp = 0; a.bp = 0;
        }
        a.passInc = 0;
      }
    } else if (a.phase === 'grad') {
      for (i = 0; i < 82; i++) {
        var idx = a.comp, diff = a.target[idx] - a.cur[idx];
        if (diff) {
          if (Math.abs(diff) < 2) { a.cur[idx] = a.target[idx]; a.bp++; }
          else a.cur[idx] += diff > 0 ? 2 : -2;
        }
        a.comp++;
        if (a.comp >= 768) {
          a.comp = 0;
          if (!a.bp) { a.done = true; return; } // bp=0提前結束（原版bug）
          a.bp = 0;
        }
      }
    }
  }
  function stepPresent() {
    if (!presentAnim) initPresent();
    if (!presentAnim) return stateTime >= 170; // 資料缺失fallback時序
    var a = presentAnim;
    a.acc += 70 * (adlibSpeed ? STEP_ADLIB : STEP_MS) / 1000;
    while (a.acc >= 1 && !a.done) { a.acc--; stepPresentVblank(a); }
    return a.done;
  }
  function drawPresent() {
    if (!presentAnim) initPresent();
    if (!presentAnim) { // fallback：舊RGB圖+標題覆蓋（時序170幀）
      ctx.drawImage(images.present, 0, 0);
      ctx.drawImage(images.present_title, 0, 0);
      return;
    }
    var a = presentAnim;
    var img = ctx.createImageData(W, H), px = img.data;
    var lut = new Uint8Array(256 * 3);
    for (var i = 0; i < 256; i++)
      for (var c = 0; c < 3; c++) lut[i * 3 + c] = dac8(a.cur[i * 3 + c]);
    for (var n = 0; n < W * H; n++) {
      var ci = a.pix[n] * 3, o = n * 4;
      px[o] = lut[ci]; px[o + 1] = lut[ci + 1]; px[o + 2] = lut[ci + 2];
      px[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (state === 'titus') {
      // D074：淡入約32幀→停留70vblank→淡出約16幀，不等鍵無音樂
      // （邏輯幀近似vblank明標；任意鍵跳過為追加保留）
      ctx.drawImage(images.titus, 0, 0);
      var tAlpha = stateTime < 32 ? 1 - stateTime / 32
        : stateTime > 32 + 70 ? Math.min(1, (stateTime - 102) / 16) : 0;
      if (tAlpha > 0) { ctx.fillStyle = 'rgba(0,0,0,' + tAlpha + ')';
                        ctx.fillRect(0, 0, W, H); }
    } else if (state === 'present') {
      drawPresent(); // indexed淡入+標題瞬時覆蓋+漸變（研究B §4b）
    } else if (state === 'menu2') {
      // MENU2（研究B §4c）：尾盤藍天棕字（舊pal0紅底錯誤已重染）、
      // 精靈用尾盤圖集；淡入32vblank≈11邏輯幀（黑罩alpha近似明標，
      // 原版逐色+2）+動畫119邏輯幀（舊23幀錯誤）
      ctx.drawImage(images.menu2, 0, 0);
      var m2sheet = images.sprites_menu2;
      var APE_SEQ = [1,1,1,2,2,2,3,3,3,2,2,2]; // 猿猴圖號312+值（0xAB47）
      var f = stateTime - 11 + 1; // 動畫幀1..119（首幀玩家x=0）
      if (f >= 1 && f <= 69) { // 第一段：玩家+猿猴向右跑出
        drawSprite(RUN_SEQ[(f - 1) % 12], 5 * (f - 1), 169, false, m2sheet);
        drawSprite(312 + APE_SEQ[(f - 1) % 12],
                   48 + 5 * (f - 1) - Math.floor((f - 1) / 4), 169, false, m2sheet);
      } else if (f > 69 && f <= 119) { // 第二段：三clone翻轉彈跳入場
        var cf = f - 69; // 1..50
        for (var ci2 = 0; ci2 < 3; ci2++) {
          var cy = 166 - 3 * ci2, cvy = 0;
          for (var k = 0; k < cf; k++) { // 重力遞推（0x923F，逐隻獨立vy）
            if (cy > 169) cvy = -cvy;
            cvy += 8; cy += cvy >> 4;
          }
          drawSprite(312 + APE_SEQ[(8 + cf) % 12],
                     375 + 30 * ci2 - 5 * cf, cy, true, m2sheet);
        }
      }
      if (stateTime < 11) {
        ctx.fillStyle = 'rgba(0,0,0,' + (1 - stateTime / 11) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    } else if (state === 'menu') {
      ctx.drawImage(images.menu, 0, 0);
      drawTextCenter('1 開始遊戲　2 輸入密碼（也可點選）', 197, 11);
    } else if (state === 'mode') {
      drawMotif();
      // D078精確座標：MODE(96,80)前進32、選項(64,114)前進24，
      // 只顯示目前選項（BEGINNER/ EXPERT 8字）
      drawModeText('MODE', 96, 80, 32);
      drawModeText(modeSel === 0 ? 'BEGINNER' : ' EXPERT ', 64, 114, 24);
      drawTextCenter('方向鍵切換，Enter／空白鍵確認', 168, 12); // 中文追加
    } else if (state === 'password') {
      drawMotif();
      // D080精確座標：ENTER CODE(40,72)前進24、輸入(104,122)前進32，
      // 佔位字[=索引36底線字形
      drawModeText('ENTER CODE', 40, 72, 24);
      if (passwordError > 0) drawModeText('ERROR', 104, 122, 32);
      else drawModeText((passwordInput + '[[[[').slice(0, 4), 104, 122, 32);
      drawTextCenter('輸入 4 碼十六進位，Enter 確認，Esc 返回', 162, 12); // 中文追加
    } else if (state === 'play') {
      drawPlay();
    } else if (state === 'levelclear') {
      drawPlay();
      if (clearAnim) {
        clearAnim.lights.forEach(function (L) { // 三燈（A122，先畫後移快照）
          drawSprite(L.spr, L.drawX !== undefined ? L.drawX : L.x, L.y,
                     false, levelImages[levelIndex].sprites);
        });
        drawSprite(clearAnim.sprite,
                   clearAnim.drawX !== undefined ? clearAnim.drawX : clearAnim.x,
                   clearAnim.drawY !== undefined ? clearAnim.drawY : clearAnim.y,
                   false, levelImages[levelIndex].sprites);
      }
      clearFoods.forEach(function (cf) {
        drawSprite(cf.sprite, cf.x, cf.y, false,
                   levelImages[levelIndex].sprites);
      });
      // D104精確：SCORE(0,14)、分數(96,14)6位+尾隨0、LEVEL COMPLETED
      // (0,26)、百分比(256,26)最少2位+%(sprite267)
      drawCompletionText('SCORE', 0, 14);
      drawCompletionText(('00000' + Math.floor(score / 10)).slice(-6) + '0', 96, 14);
      drawCompletionText('LEVEL COMPLETED', 0, 26);
      var pct = completionPercent();
      drawCompletionText((pct < 10 ? '0' : '') + pct + '%', 256, 26);
    } else if (state === 'gameover') {
      ctx.drawImage(images.gameover, 0, 0); // 無分數疊字（D096）
      drawTextCenter('按 Enter 回主選單', 196, 12);
    } else if (state === 'castle') {
      ctx.drawImage(images.castle, 0, 0); // 原版無疊字
    } else if (state === 'theend') {
      ctx.drawImage(images.theend, 0, 0); // 原版無疊字
    } else if (state === 'map') {
      // D119/R12：MAP全寬640px捲動+等70，單位vblank(70Hz)≈每邏輯幀
      // 2.88px、總243邏輯幀；標記sprite457左上((x>>3)*8-off,y-32)環繞
      var mk = MAP_MARKERS[mapNext || 0] || [5, 85];
      var off = Math.min(640, Math.floor(stateTime * 70 / 24.275));
      ctx.drawImage(images.map, off, 0, Math.min(320, 640 - off), 200,
                    0, 0, Math.min(320, 640 - off), 200);
      if (off > 320) ctx.drawImage(images.map, 0, 0, off - 320, 200,
                                    640 - off, 0, off - 320, 200);
      var mkx = ((mk[0] >> 3) * 8) - off;
      ctx.drawImage(images.map_marker, mkx, mk[1] - 32);
      ctx.drawImage(images.map_marker, mkx + 640, mk[1] - 32); // 環繞
    } else if (state === 'photo') {
      // 照片640x415於640x480顯示區（D098）：等比縮至320寬、高208，
      // 垂直置中裁切，不壓扁
      ctx.drawImage(images.LEVELHI_photo, 0, 0, 640, 415, 0, -4, 320, 208);
    }
  }

  // ---------------- 主迴圈（固定步進 24.275Hz） ----------------
  var STEP_MS = 1000 * 49152 / 1193182; // SB/喇叭 24.275Hz
  var STEP_ADLIB = 1000 * 142 * 128 * 3 / 1193182; // AdLib 21.882Hz=45.70ms（E017必修：邏輯幀等3 tick）
  var last = 0, acc = 0, needDraw = true;
  function anyPressed() {
    return pressed.confirm || pressed.attack || pressed.jump ||
           pressed.left || pressed.right || pressed.down ||
           pressed.num1 || pressed.num2;
  }
  function demoKeyBits() {
    return (keys.right ? 1 : 0) | (keys.left ? 2 : 0) |
           (keys.jump ? 4 : 0) | (keys.down ? 8 : 0) |
           (keys.attack ? 16 : 0) | (keys.look ? 32 : 0);
  }
  function recordDemoFrame() {
    // 錄製發生點=輸入常式呼叫（研究C §2）：死亡演出60幀不呼叫不錄、
    // 結算/選單不錄、跨關/死亡續錄游標不重置；暫停原版忙碌輪詢污染
    // 機器相依不可重現，JS維持不錄明標。筆數上限1022（游標>=0x7FC停）
    if (!recRuns || demoMode || (player && player.dead)) return;
    var bits = demoKeyBits();
    var last = recRuns[recRuns.length - 1];
    if (last && last[0] === bits && last[1] < 256) last[1]++;
    else if (recRuns.length < 1022) recRuns.push([bits, 1]);
    if (demoData) demoData.runs = recRuns;
  }
  function startDemo() {
    if (!demoData || !demoData.runs.length) { toMenu(); return; }
    demoMode = true; demoIdx = 0; demoLeft = 0; demoPrevKeys = 0;
    mode = demoData.mode; lives = 2;
    bonusMask = 0; toolMask = 0; toolTimer = 0; weapon = 0;
    loadLevel(demoData.level);
  }
  function endDemoToGameover() {
    demoMode = false; score = 0; next1UpCount = 0;
    setState('gameover'); playMusic('BOULA');
  }
  function applyDemoFrame() {
    if (demoLeft <= 0) {
      if (demoIdx >= demoData.runs.length) { endDemoToGameover(); return false; }
      demoLeft = demoData.runs[demoIdx][1];
    }
    var bits = demoData.runs[demoIdx][0];
    demoLeft--;
    if (demoLeft <= 0) demoIdx++;
    var names = ['right', 'left', 'jump', 'down', 'attack', 'look'];
    keySources = {};
    names.forEach(function (n, i) {
      var on = !!(bits & (1 << i));
      if (on && !(demoPrevKeys & (1 << i))) pressed[n] = true;
      keys[n] = on;
    });
    demoPrevKeys = bits;
    return true;
  }
  function update() {
    updating = true;
    try { updateInner(); } finally {
      updating = false;
      // 非play/levelclear分支的loadLevel（demo/map等）在此消費suppress，
      // 下一play幀正常遞增；play/levelclear分支已自行消費
      if (state !== 'play' && state !== 'levelclear') frameSuppressInc = false;
    }
  }
  function updateInner() {
    // frame在邏輯幀邊界遞增（play/levelclear尾，render不遞增）
    stateTime++;
    tick27EC += 0.75; // R10 27EC模型（每邏輯幀約0.75單位，兩聲音路徑同）
    if (pressed.mute) {
      soundOn = !soundOn;
      applyMute(); // 不 stop/不重播，位置接續（E016）
    }
    if (state === 'titus') {
      // D074自動：淡入32+停留70+淡出16≈118邏輯幀（vblank近似明標）
      if (anyPressed() || stateTime >= 118) advanceTitle();
    } else if (state === 'present') {
      // 約490vblank≈170邏輯幀(SB)後進選單；任意鍵跳過為追加保留
      if (anyPressed() || stepPresent()) advanceTitle();
    } else if (state === 'menu') {
      if (pressed.num1 || pressed.confirm) { menuIdle = 0; startModeSelect(); }
      else if (pressed.num2) {
        menuIdle = 0;
        passwordInput = ''; passwordError = 0;
        setState('password'); playMusic('CODE');
      } else if (anyPressed()) menuIdle = 0;
      else if (++menuIdle >= 360) { menuIdle = 0; setState('menu2'); } // R7 27EC270單位≈360邏輯幀
    } else if (state === 'menu2') {
      // MENU2淡入約11+動畫119邏輯幀後進demo（研究B §4c）
      if (anyPressed()) toMenu();
      else if (stateTime >= 130) startDemo();
    } else if (state === 'mode') {
      stepMotif();
      // 任一方向鍵切換模式、Space/Enter 確認（0x9B5D）
      if (pressed.left || pressed.right || pressed.jump || pressed.down) {
        modeSel = modeSel ? 0 : 1;
      } else if (pressed.confirm || pressed.attack) {
        startGame(modeSel ? 'expert' : 'beginner');
      } else if (pressed.esc) toMenu();
    } else if (state === 'password') {
      stepMotif();
      if (passwordError > 0) {
        passwordError--;
        if (passwordError === 0) { passwordInput = ''; toMenu(); }
      }
    } else if (state === 'play') {
      if (demoMode && anyPressed()) { endDemoToGameover(); pressed = {}; return; } // 0x0FCD [2870]!=0→6BE1=1→0x5251 gameover（第十五輪深挖）
      if (pressed.esc && !demoMode) { paused = !paused; syncPauseBtn(); }
      if (!paused) {
        if (demoMode) { if (!applyDemoFrame()) { pressed = {}; return; } }
        else recordDemoFrame(); // 本局錄製（D108）
        levelTimer++;
        agePopups(); // 0x62EF老化在一切建popup更新之前（D032）
        // 受擊flash恰顯示一幀：邏輯幀首清除（繪製不改狀態，render
        // 重複繪製不漂移；bit14原版繪製時清除，研究B/C）
        enemies.forEach(function (e) {
          e.flashWhite = 0; if (e.blink > 0) e.blink--;
        });
        if (kong) kong.flash = 0;
        // 原版主迴圈順序（0x408）：武器命中->敵移動->投射->平台->玩家
        // ->敵碰撞->道具->傳送門
        projectileHitCheck(); // 0x8B01先掃投射物、再近戰
        if (player.attackState && !player.attackHitDone && player.weaponEnt) {
          if (attackHit(curDmg)) {
            player.attackHitDone = true;
            player.weaponEnt = null;
          }
        }
        // Kong/Boss在敵人前更新（原版0x7308/0x6F65先於0x6A56，
        // RNG2消耗序研究C §3.3），部件重建後同幀武器判定
        updateKong();
        updateBoss();
        kongBossWeaponCheck();
        // 怪物速度為追加參數（預設100%=每幀更新一次，與原版相同）
        enemySpeedAcc += PHYS.enemySpeed / 100;
        while (enemySpeedAcc >= 1) { updateEnemies(); enemySpeedAcc -= 1; }
        updateProjectiles();
        updatePlatforms();
        updateParticles();
        updateTrail(); // D120（原版0x446前景後、玩家前後序近似明標）
        updatePlayer();
        if (state === 'play') {
          // 原版 hurt/踩踏 ret，該幀道具迴圈不跑（0x85FE/0x85BA）
          if (!updateEnemyCollision()) updateItems();
          // 集滿幀尾（D040/D044）：BONUS滿該幀不查工具
          if (bonusPending) {
            bonusPending = false; bonusMask = 0; bonusFlash = 44;
            if (dynSlotFree()) items.push({ x: player.x, y: player.y - 112,
              sprite: 110, taken: false, idx: 995, falling: true, vx: 0, vy: 0,
              cool: 0, life: 198, bossItem: true }); // D041
          } else if (toolPending) {
            toolPending = false; toolMask &= ~0x38; toolTimer = 660;
          }
          checkGates();
          updateWind(); // A019幀尾成長+粒子（0x449，HUD繪製前）
          if (state === 'play') check1Up(); // 幀尾HUD點（0x47A3，D032）
        }
        // frame邏輯幀邊界遞增（研究C §5.2）：邏輯讀者遞增前值、
        // 繪製讀者遞增後值；render不遞增（插值/暫停不漂移）
        if (!frameSuppressInc) frame = (frame + 1) & 0xFFFF;
        frameSuppressInc = false;
      }
    } else if (state === 'levelclear') {
      agePopups(); // remain語意同play（結算期無食物拾取競爭）
      var clearPhaseAtStart = clearAnim ? clearAnim.phase : 4;
      updateLevelClear();
      if (state === 'levelclear' &&
          (pressed.confirm || pressed.attack)) { // Enter跳過為追加設計（D094）
        if (clearAnim && clearAnim.phase < 4) {
          settleAllFood();
          clearAnim.phase = 4; clearAnim.seqIdx = 0; clearAnim.waitV = 2;
        } else nextLevel();
      }
      // 食物段frame已逐vblank遞增，不再加邏輯幀；其餘段每邏輯幀+1
      if (clearPhaseAtStart !== 3 && !frameSuppressInc)
        frame = (frame + 1) & 0xFFFF;
      frameSuppressInc = false;
    } else if (state === 'map') {
      var need = 243; // R12：640+70 vblank≈243邏輯幀，攻擊鍵跳過
      if (pressed.confirm || pressed.attack || stateTime > need) confirmAction();
    } else if (state === 'castle' || state === 'theend' || state === 'photo') {
      if (pressed.confirm || pressed.attack) confirmAction();
    } else if (state === 'gameover') {
      // R12：27EC>=630單位≈840邏輯幀自動離開，攻擊鍵提前（confirm追加）
      if (pressed.confirm || pressed.attack || stateTime >= 840) toMenu();
    }
    pressed = {};
  }
  function loop(ts) {
    requestAnimationFrame(loop);
    if (!last) last = ts;
    var gap = ts - last;
    last = ts;
    var step = (adlibSpeed ? STEP_ADLIB : STEP_MS) * 100 / PHYS.gameSpeed; // 追加參數，預設100%
    // 卡頓/切分頁：原版不補幀慢動作（0x1E48），只跑 1 幀不瞬移
    if (gap > 250) acc = step;
    else acc += gap;
    if (acc > step * 2) acc = step * 2;
    var updated = false;
    while (acc >= step) {
      prevSnap = snapState();
      update();
      currSnap = snapState();
      acc -= step;
      updated = true;
    }
    renderAlpha = interpOn ? clamp(acc / step, 0, 1) : 1;
    if (interpOn || updated || needDraw) { draw(); needDraw = false; }
  }
  window.addEventListener('resize', function () { needDraw = true; });
  requestAnimationFrame(loop);

  // 測試鉤子（截圖/自動驗證用，不影響遊玩）
  window.__pre2 = {
    getState: function () {
      return { state: state, level: levelIndex, score: score, lives: lives,
               energy: energy, subEnergy: subEnergy, mode: mode,
               x: player ? player.x : null, y: player ? player.y : null,
               hasLighter: hasLighter, darkness: darkness,
               camX: camX, camY: camY,
               crouch: player ? player.crouch : null,
               frame: frame, paused: paused, weapon: weapon,
               vx: player ? player.vx : null, vy: player ? player.vy : null,
               onGround: player ? player.onGround : null,
               attackCd: player ? player.attackCd : null,
               attackState: player ? player.attackState : null,
               charge: player ? player.charge : null, curDmg: curDmg,
               interpOn: interpOn, adlibSpeed: adlibSpeed,
               cheat: Object.assign({}, cheat), phys: Object.assign({}, PHYS),
               attackTime: player ? player.attackTime : null,
               stun: player ? player.stun : null,
               invuln: player ? player.invuln : null,
               jumpPhase: player ? player.jumpPhase : null,
               fallFrames: player ? player.fallFrames : null,
               dir: player ? player.dir : null,
               stateId: player ? player._stateId : null,
               curSprite: player ? player.curSprite : null,
               animId: player ? player.animId : null,
               seqIdx: player ? player.seqIdx : null,
               weaponEnt: player ? player.weaponEnt : null,
               clearPhase: clearAnim ? clearAnim.phase : null,
               wing: player ? player.wing : null,
               bonusMask: bonusMask, toolMask: toolMask,
               foodInv: foodInv.reduce(function (a, b) { return a + b; }, 0),
               clearDone: clearDone, clearDest: clearDest,
               completion: completionPercent(),
               comp: [compSecretFound, compSecretTotal, compFoodFound, compFoodTotal],
               demoMode: demoMode, darknessStep: darknessStep,
               lastSfx: lastSfx, stepMs: STEP_MS, stepAdlibMs: STEP_ADLIB,
               windForce: windForce, windStage: windStage,
               windPixels: windPixels.length, levelTimer: levelTimer,
               chainDots: chainDots.length, lastChainDots: lastChainDots,
               trailDots: trailDots.length,
               trailModes: trailDots.map(function (d) { return d.mode; }),
               popups: popups.length, dynSlots: dynSlotCount(),
               popupRemains: popups.map(function (pp) { return pp.remain; }),
               motif: [motifH, motifY, motifPhase],
               clearAnim: clearAnim ? { phase: clearAnim.phase, x: clearAnim.x,
                 y: clearAnim.y, lightX: clearAnim.lightX,
                 queue: clearQueue.length, foods: clearFoods.length } : null,
               recRuns: recRuns ? recRuns.length : null,
               attackLatch: player ? player.attackLatch : null,
               tick27EC: tick27EC, stateTime: stateTime,
               rng2State: rng2State.slice(), type0Alt: type0Alt,
               type10Rot: type10Rot,
               kong: kong ? { health: kong.health, state: kong.state,
                              group: kong.group, parts: kong.parts,
                              x: kong.x, y: kong.y, timer: kong.timer,
                              anger: kong.anger, vx: kong.vx, vy: kong.vy } : null,
               behState: behState, scrollFreeze: scrollFreeze,
               boss: boss ? { kind: boss.kind, health: boss.health, active: !!boss.active,
                              a324: boss.a324, a325: boss.a325, a326: boss.a326,
                              a327: boss.a327, a328: boss.a328,
                              stage: boss.stage || 0, dead: boss.dead,
                              hits: boss.hits, parts: boss.parts || null,
                              frameVal: boss.frameVal } : null };
    },
    gotoLevel: function (i, m) { mode = m || 'expert'; loadLevel(i); },
    setState: function (s) { setState(s); },
    startGame: function (m, i) { startGame(m || 'expert', i || 0); if (state === 'map' || state === 'castle') loadLevel(i || 0); }, // 測試鉤子跳過 MAP
    giveLighter: function () { hasLighter = true; darknessTarget = 1; darknessDir = 1; darknessStep = 0; },
    teleport: function (x, y) {
      if (player) { player.x = x; player.y = y; player.vx = 0; player.vy = 0; initCamera(); }
    },
    getKeys: function () { return Object.assign({}, keys); },
    setInterp: function (v) { interpOn = !!v; },
    setAdlib: function (v) { setAdlibMode(!!v); },
    setWind: function (f, t) { windForce = f; if (t !== undefined) levelTimer = t; stepWindParticles(); },
    addPopups: function (n) { for (var i = 0; i < n; i++) addPopupSprite(74, player.x, player.y); return popups.length; },
    press: function (k) { keyDown(k, 'test'); },
    release: function (k) { keyUp(k, 'test'); },
    enemies: function () {
      return enemies.map(function (e) {
        return { type: e.type, sprite: e.sprite, curSprite: e.curSprite,
                 x: Math.round(e.x), y: Math.round(e.y), vx: e.vx, vy: e.vy,
                 hp: e.hp, state: e.state, spawned: e.spawned,
                 recordAlive: e.recordAlive, flag80: e.flag80,
                 flip: e.vx < 0, scoreIdx: e.scoreIdx,
                 seqPhase: e.seqPhase, seqIdx: e.seqIdx,
                 eventFlag: e.eventFlag, deadState: e.deadState,
                 b4: e.b4, byte7: e.byte7, misc: e.misc,
                 angle: e.angle, grounded: e.grounded,
                 velx8: e.velx8, vely8: e.vely8 };
      });
    },
    items: function () {
      return items.map(function (it) {
        return { sprite: it.sprite, x: it.x, y: it.y, taken: it.taken };
      });
    },
    collectAt: function (sprite) {
      var it = items.filter(function (o) { return o.sprite === sprite && !o.taken; })[0];
      if (it) {
        var ox = player.x, oy = player.y;
        player.x = it.x; player.y = it.y + 18;
        collectItem(it);
        if (state === 'play') { player.x = ox; player.y = oy; player.vx = 0; player.vy = 0; }
      }
      return !!it;
    },
    passwordFor: passwordFor,
    constants: function () {
      return { weaponDmg: WEAPON_DMG.slice(), weaponSfx: WEAPON_SFX.slice(),
               scoreValues: SCORE_VALUES.slice(),
               foodScore110: FOOD_SCORE[0], foodScore128: FOOD_SCORE[18],
               vStepNeg: [vStep(-96), vStep(-4), vStep(-3), vStep(-2), vStep(-1)],
               windSeg: WIND_SEG };
    }
  };
  var q = new URLSearchParams(location.search);
  if (q.has('level')) {
    mode = q.get('mode') || 'expert';
    loadLevel(parseInt(q.get('level'), 10) || 0);
    if (q.has('x')) player.x = parseFloat(q.get('x'));
    if (q.has('y')) player.y = parseFloat(q.get('y'));
    initCamera();
  } else if (q.has('screen')) {
    setState(q.get('screen'));
  }
})();
