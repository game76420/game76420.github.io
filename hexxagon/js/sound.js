// Hexxagon sound: WebAudio synthesis approximating the original game's
// observed sounds (no original audio files used).
// Observed on hexxagon.com: menu/start/quit/invalid clicks are silent;
// selecting a piece is a short ~0.14s blip gliding roughly 460->760 Hz;
// a move (copy or jump, player or computer) is a series of short noisy
// "splat" bursts decaying like echoes, ending with two quiet ~5 kHz pings.
(function () {
  let ctx = null, master = null, muted = false;
  window.__soundLog = [];

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function blip(t0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(460, t0);
    o.frequency.exponentialRampToValueAtTime(760, t0 + 0.07);
    o.frequency.exponentialRampToValueAtTime(580, t0 + 0.14);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + 0.16);
  }

  function splat(t0, vol, bright) {
    // filtered noise burst + low thump, like the original move sound
    const dur = 0.2;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(bright ? 1600 : 900, t0);
    bp.frequency.exponentialRampToValueAtTime(320, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t0);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(190, t0);
    o.frequency.exponentialRampToValueAtTime(110, t0 + 0.16);
    og.gain.setValueAtTime(vol * 0.8, t0);
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    o.connect(og); og.connect(master);
    o.start(t0); o.stop(t0 + 0.2);
  }

  function ping(t0, vol, dur) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 5016;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  window.HexSound = {
    unlock() { ensure(); },
    get muted() { return muted; },
    get state() { return ctx ? ctx.state : "none"; },
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      window.__soundLog.push({ event: muted ? "mute" : "unmute" });
      return muted;
    },
    select() {
      window.__soundLog.push({ event: "select" });
      if (!ensure() || muted) return;
      blip(ctx.currentTime);
    },
    move(convertedCount) {
      window.__soundLog.push({ event: "move", converted: convertedCount || 0 });
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      splat(t, 0.85, false);
      splat(t + 0.18, 0.52, true);
      splat(t + 0.34, 0.4, true);
      splat(t + 0.48, 0.27, true);
      if (convertedCount > 0) splat(t + 0.6, 0.45, true);
      ping(t + 0.72, 0.07, 0.2);
      ping(t + 0.94, 0.04, 0.14);
    }
  };

  // Unlock audio on first interaction (autoplay policy), no sound on load.
  window.addEventListener("pointerdown", () => ensure(), { passive: true });
})();
