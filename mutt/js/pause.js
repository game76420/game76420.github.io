// 切到別的分頁或視窗時暫停：遊戲時鐘、倒數、動畫、音效全部凍結
(function () {
  'use strict';
  var realNow = performance.now.bind(performance);
  var realSet = window.setTimeout.bind(window), realClear = window.clearTimeout.bind(window);
  var realRAF = window.requestAnimationFrame.bind(window);
  var paused = false, pausedAt = 0, lost = 0, seq = 0;
  var timers = {}, frames = [], sounds = new Set(), held = [], mask;

  function now() { return (paused ? pausedAt : realNow()) - lost; }
  performance.now = now;

  function arm(t) {
    t.start = now();
    t.real = realSet(function () {
      if (t.every) { t.left = t.every; arm(t); } else delete timers[t.id];
      t.fn.apply(null, t.args);
    }, t.left);
  }
  function add(fn, ms, args, repeat) {
    var t = { id: ++seq, fn: fn, args: args, left: ms || 0, every: repeat ? (ms || 1) : 0 };
    timers[t.id] = t;
    if (!paused) arm(t);
    return t.id;
  }
  function remove(id) { if (timers[id]) { realClear(timers[id].real); delete timers[id]; } }
  window.setTimeout = function (fn, ms) { return add(fn, ms, [].slice.call(arguments, 2), false); };
  window.setInterval = function (fn, ms) { return add(fn, ms, [].slice.call(arguments, 2), true); };
  window.clearTimeout = window.clearInterval = remove;
  window.requestAnimationFrame = function (fn) {
    return realRAF(function () { if (paused) frames.push(fn); else fn(now()); });
  };

  var realPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    var a = this;
    if (!sounds.has(a)) {
      sounds.add(a);
      a.addEventListener('ended', function () { sounds.delete(a); });
    }
    if (paused) { held.push(a); return Promise.resolve(); }
    return realPlay.call(a);
  };

  function pause() {
    if (paused) return;
    pausedAt = realNow(); paused = true;
    Object.keys(timers).forEach(function (k) {
      var t = timers[k];
      realClear(t.real);
      t.left = Math.max(0, t.left - (pausedAt - lost - t.start));
    });
    sounds.forEach(function (a) { if (!a.paused) { a.pause(); held.push(a); } });
    if (document.body) {
      mask = document.createElement('div');
      mask.textContent = '遊戲暫停，點一下繼續';
      mask.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);color:#fff;font:bold 32px sans-serif';
      mask.addEventListener('pointerdown', resume);
      document.body.appendChild(mask);
    }
  }
  function resume() {
    if (!paused || document.hidden) return;
    lost += realNow() - pausedAt; paused = false;
    if (mask) { mask.remove(); mask = null; }
    Object.keys(timers).forEach(function (k) {
      var t = timers[k];
      // 週期計時器先跑完剩餘時間，之後回到原週期
      arm(t);
    });
    frames.splice(0).forEach(function (fn) { window.requestAnimationFrame(fn); });
    held.splice(0).forEach(function (a) { var p = realPlay.call(a); if (p) p.catch(function () {}); });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else resume(); });
  window.addEventListener('blur', pause);
  window.addEventListener('focus', resume);
  if (document.hidden) pause();
})();
