// 主程式：選單（使用者指定追加）-> 選擇 Super Depth / WinDepth，可回選單換款
(function () {
  var canvas = document.getElementById('game');
  Engine.init(canvas);
  var menuEl = document.getElementById('menu');
  var stageEl = document.getElementById('stage');
  var overlayEl = document.getElementById('overlay');
  var titleEl = document.getElementById('game-title');
  var current = null;
  var paused = false;
  var shownAxis = null;
  // 圓形搖桿軸向同步：Super 宇宙/魔王面讀垂直推力，其餘讀水平推力，
  // 同一支搖桿不用換按鈕；底座方向提示箭頭跟著軸向亮起（觸控追加）
  function syncTouchAxis() {
    var axis = (current && current.touchAxis) ? current.touchAxis() : 'x';
    if (axis === shownAxis) return;
    shownAxis = axis;
    Engine.setTouchAxis(axis);
    document.getElementById('joystick').dataset.axis = axis;
    document.getElementById('touch-hint').textContent =
      axis === 'y' ? '圓形搖桿上下推移動・也可拖曳畫面' : '圓形搖桿左右推移動・也可拖曳畫面';
  }
  var lastTs = 0;
  var rafId = null;

  var api = {
    showPanel: function (html) {
      overlayEl.innerHTML = '<div class="panel">' + html + '</div>';
      overlayEl.hidden = false;
    },
    hidePanel: function () { overlayEl.hidden = true; overlayEl.innerHTML = ''; },
    panelEl: function () { return overlayEl; },
    setPaused: function (v) { paused = v; },
    isPaused: function () { return paused; },
    backToMenu: backToMenu
  };

  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!current) return;
    var dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    var actions = Engine.takeActions();
    if (actions.indexOf('pause') >= 0 && current.onPauseKey) current.onPauseKey();
    if (!paused) current.update(dt, actions);
    syncTouchAxis();
    current.draw();
  }

  function startGame(game) {
    if (current && current.stop) current.stop();
    current = game;
    paused = false;
    shownAxis = null; syncTouchAxis();
    menuEl.hidden = true;
    stageEl.hidden = false;
    titleEl.textContent = game.title;
    document.getElementById('t-sub').style.display = game.hasSub ? '' : 'none';
    // 圓形按鈕斜排（掌機 A/B 式）：左側動作（左投/左射）偏左下、
    // 右側動作（右投/右射）偏右上，兩款語意一致
    var fireBtn = document.getElementById('t-fire'), subBtn = document.getElementById('t-sub');
    var leftBtn = game.touchSwap ? fireBtn : subBtn;
    var rightBtn = game.touchSwap ? subBtn : fireBtn;
    leftBtn.classList.add('btn-left-action'); leftBtn.classList.remove('btn-right-action');
    rightBtn.classList.add('btn-right-action'); rightBtn.classList.remove('btn-left-action');
    if (game.touchLabels) {
      document.getElementById('t-fire').textContent = game.touchLabels[0];
      document.getElementById('t-sub').textContent = game.touchLabels[1];
    }
    if (game.W && game.H) {
      Engine.setSize(game.W, game.H);
      canvas.style.setProperty('--ar', String(game.W / game.H));
    }
    api.hidePanel();
    game.start(api);
    lastTs = 0;
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function backToMenu() {
    if (current && current.stop) current.stop();
    current = null;
    paused = false;
    GameAudio.stopBgm();
    api.hidePanel();
    stageEl.hidden = true;
    menuEl.hidden = false;
  }

  document.getElementById('pick-super').addEventListener('click', function () { startGame(window.SuperDepthGame); });
  document.getElementById('pick-win').addEventListener('click', function () { startGame(window.WinDepthGame); });
  document.getElementById('btn-menu').addEventListener('click', backToMenu);
  document.getElementById('btn-pause').addEventListener('click', function () {
    if (current && current.onPauseKey) current.onPauseKey();
  });
  // 底部中央小顆選單/暫停（Start/Select 式位置，手機版面用；桌機不顯示）
  document.getElementById('t-menu').addEventListener('click', backToMenu);
  document.getElementById('t-pause').addEventListener('click', function () {
    if (current && current.onPauseKey) current.onPauseKey();
  });
  var soundBtn = document.getElementById('btn-sound');
  soundBtn.addEventListener('click', function () {
    var on = !GameAudio.isEnabled();
    GameAudio.setEnabled(on);
    soundBtn.textContent = on ? '🔊 音效' : '🔇 靜音';
  });

  // 測試掛鉤（自動化試玩用，不影響一般遊玩）
  window.__game = {
    startSuper: function () { startGame(window.SuperDepthGame); },
    startWin: function () { startGame(window.WinDepthGame); },
    backToMenu: backToMenu,
    current: function () { return current; }
  };
})();
