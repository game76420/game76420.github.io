// 音訊：BGM 為原版 MIDI 以 GeneralUser GS 音色庫渲染（GM 樂器對應，音色近似原版 GS 取樣）
// SFX 為原版 wav。file:// 下用 <audio> 載入相對路徑。
window.GameAudio = (function () {
  var enabled = true;
  var bgmEl = null;
  var bgmName = null;
  var sfxCache = {};

  function makeAudio(src, loop) {
    var a = new Audio(src);
    a.loop = !!loop;
    a.preload = 'auto';
    return a;
  }

  function playBgm(name) {
    if (bgmName === name && bgmEl && !bgmEl.paused) return;
    stopBgm();
    bgmName = name;
    if (!name) return;
    // Opus 優先，mp3 備援
    bgmEl = makeAudio('sound/' + name + '.opus', true);
    bgmEl.volume = 0.55;
    bgmEl.addEventListener('error', function () {
      if (bgmName !== name) return;
      bgmEl = makeAudio('sound/' + name + '.mp3', true);
      bgmEl.volume = 0.55;
      if (enabled) bgmEl.play().catch(function () {});
    });
    if (enabled) bgmEl.play().catch(function () {});
  }

  function stopBgm() {
    if (bgmEl) { bgmEl.pause(); bgmEl.removeAttribute('src'); bgmEl = null; }
    bgmName = null;
  }

  function sfx(name, vol) {
    if (!enabled || !name) return;
    var a = sfxCache[name];
    if (!a) { a = makeAudio('sound/' + name + '.wav', false); sfxCache[name] = a; }
    try {
      var c = a.cloneNode();
      c.volume = vol == null ? 0.8 : vol;
      c.play().catch(function () {});
    } catch (e) { /* 忽略 */ }
  }

  function setEnabled(v) {
    enabled = v;
    if (!enabled && bgmEl) bgmEl.pause();
    if (enabled && bgmEl) bgmEl.play().catch(function () {});
  }

  return {
    playBgm: playBgm, stopBgm: stopBgm, sfx: sfx, setEnabled: setEnabled,
    isEnabled: function () { return enabled; }
  };
})();
