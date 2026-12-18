/* 原版證據：Form_Main.Form_Load / Timer_PlayMidi_Timer / BasWave.Proc_3_4B55A0
   把 MIDI 資源 (101/102/103) 寫出 D4S.MID 後用 MCI 播放，Timer 每 100ms
   檢查停止後切換下一首。瀏覽器不能播 .mid，HTML 補償：解析原始 .mid
   音符資料，以 WebAudio 合成播放（音色與原版 MCI 合成器不同，屬推定近似）。
   切換順序 101->102->103 為推定（反編譯 Timer 條件有還原誤差）。 */
(function (global) {
  'use strict';
  function parseMidi(buf) {
    var d = new Uint8Array(buf), p = 0;
    function u32() { var v = (d[p] << 24) | (d[p+1] << 16) | (d[p+2] << 8) | d[p+3]; p += 4; return v >>> 0; }
    function u16() { var v = (d[p] << 8) | d[p+1]; p += 2; return v; }
    function vlq() { var v = 0, b; do { b = d[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80); return v; }
    if (String.fromCharCode(d[0],d[1],d[2],d[3]) !== 'MThd') throw new Error('not midi');
    p = 4; u32(); var format = u16(), ntrk = u16(), division = u16();
    var notes = [], progs = {}, tempos = [{ tick: 0, us: 500000 }], maxTick = 0;
    for (var t = 0; t < ntrk; t++) {
      if (String.fromCharCode(d[p],d[p+1],d[p+2],d[p+3]) !== 'MTrk') break;
      p += 4; var len = u32(), end = p + len, tick = 0, status = 0, on = {};
      while (p < end) {
        tick += vlq();
        var b = d[p];
        if (b & 0x80) { status = b; p++; }
        var hi = status & 0xf0, ch = status & 0x0f;
        if (status === 0xff) {
          var type = d[p++], mlen = vlq();
          if (type === 0x51 && mlen === 3) tempos.push({ tick: tick, us: (d[p] << 16) | (d[p+1] << 8) | d[p+2] });
          p += mlen;
        } else if (status === 0xf0 || status === 0xf7) {
          p += vlq();
        } else if (hi === 0x90 || hi === 0x80) {
          var note = d[p], vel = d[p+1]; p += 2;
          var key = ch + ':' + note;
          if (hi === 0x90 && vel > 0) { (on[key] = on[key] || []).push({ tick: tick, vel: vel }); }
          else if (on[key] && on[key].length) {
            var s = on[key].shift();
            notes.push({ ch: ch, prog: progs[ch]||0, note: note, vel: s.vel, start: s.tick, end: tick });
          }
        } else if (hi === 0xc0) { progs[ch] = d[p]; p += 1; } else if (hi === 0xd0) { p += 1; }
        else { p += 2; }
        if (tick > maxTick) maxTick = tick;
      }
      p = end;
    }
    tempos.sort(function (a, b) { return a.tick - b.tick; });
    function tickToSec(tick) {
      var sec = 0, prev = 0, us = 500000;
      for (var i = 0; i < tempos.length; i++) {
        if (tempos[i].tick >= tick) break;
        sec += (tempos[i].tick - prev) * us / division / 1e6;
        prev = tempos[i].tick; us = tempos[i].us;
      }
      return sec + (tick - prev) * us / division / 1e6;
    }
    notes.forEach(function (n) { n.t0 = tickToSec(n.start); n.t1 = Math.max(n.t0 + 0.05, tickToSec(n.end)); });
    return { notes: notes, duration: tickToSec(maxTick) + 0.5, format: format };
  }

  var player = {
    ctx: null, timer: null, nodes: [], playing: false, index: 0,
    files: [], cache: {},
    setFiles: function (f) { this.files = f; this.cache = {}; },
    ensureCtx: function () {
      if (!this.ctx) {
        this.ctx = new (global.AudioContext || global.webkitAudioContext)();
        this.master = this.ctx.createGain(); this.master.gain.value = 1.1;
        var comp = this.ctx.createDynamicsCompressor();
        var lp = this.ctx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=6500;
        this.master.connect(lp); lp.connect(comp); comp.connect(this.ctx.destination);
        /* 簡易殘響，接近原版 MCI 合成器空間感 */
        var conv = this.ctx.createConvolver(), irLen = this.ctx.sampleRate*1.4;
        var ir = this.ctx.createBuffer(2, irLen, this.ctx.sampleRate);
        for (var c=0;c<2;c++){ var d=ir.getChannelData(c);
          for (var k=0;k<irLen;k++) d[k]=(Math.random()*2-1)*Math.pow(1-k/irLen,2.6); }
        conv.buffer = ir;
        var wet = this.ctx.createGain(); wet.gain.value = 0.22;
        this.master.connect(conv); conv.connect(wet); wet.connect(comp);
      }
      return this.ctx;
    },
    load: function (i) {
      var self = this;
      if (this.cache[i]) return Promise.resolve(this.cache[i]);
      return fetch(this.files[i]).then(function (r) { return r.arrayBuffer(); })
        .catch(function () {
          var b64 = (global.KawaiMidiData || {})[self.files[i].split('/').pop()];
          if (!b64) throw new Error('no midi');
          var bin = atob(b64), buf = new Uint8Array(bin.length);
          for (var k = 0; k < bin.length; k++) buf[k] = bin.charCodeAt(k);
          return buf.buffer;
        })
        .then(function (buf) { self.cache[i] = parseMidi(buf); return self.cache[i]; });
    },
    play: function (i) {
      var self = this; this.stop();
      this.playing = true; this.index = i;
      var ctx = this.ensureCtx();
      /* 等 AudioContext 真正 running 才排音符，避免手機上排進過去時間被吞掉 */
      var ready = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
      ready.then(function () { return self.load(i); }).then(function (song) {
        if (!self.playing || self.index !== i) return;
        var sorted = song.notes.slice().sort(function(a,b){return a.t0-b.t0;}), idx = 0;
        var offset = sorted.length ? Math.max(0, sorted[0].t0 - 0.3) : 0; /* 修掉開頭長空白 */
        var t0 = ctx.currentTime + 0.1 - offset;
        function schedule() {
          if (!self.playing || self.index !== i) return;
          var horizon = ctx.currentTime - t0 + 2;
          while (idx < sorted.length && sorted[idx].t0 < horizon) {
            var n = sorted[idx++];
            var g = ctx.createGain(); g.connect(self.master);
            var dur = Math.max(0.08, n.t1 - n.t0);
            var vol = (n.ch === 9 ? 0.05 : 0.13) * Math.pow(n.vel / 127, 1.4);
            var atk = (n.prog >= 40 && n.prog < 56) ? 0.06 : 0.008; /* 弦樂慢起音 */
            g.gain.setValueAtTime(0, t0 + n.t0);
            g.gain.linearRampToValueAtTime(vol, t0 + n.t0 + atk);
            g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol*0.55), t0 + n.t0 + Math.min(dur, atk+0.25));
            g.gain.setValueAtTime(Math.max(0.001, vol*0.55), Math.max(t0+n.t0+atk, t0+n.t1-0.04));
            g.gain.linearRampToValueAtTime(0, t0 + n.t1 + 0.06);
            if (n.ch === 9) { /* 鼓組：噪音 */
              var nb = ctx.createBuffer(1, ctx.sampleRate*0.15, ctx.sampleRate);
              var nd = nb.getChannelData(0);
              for (var q=0;q<nd.length;q++) nd[q]=(Math.random()*2-1)*(1-q/nd.length);
              var src = ctx.createBufferSource(); src.buffer = nb;
              var bp = ctx.createBiquadFilter(); bp.type='bandpass';
              bp.frequency.value = n.note < 40 ? 120 : n.note < 50 ? 1800 : 6000;
              src.connect(bp); bp.connect(g); src.start(t0+n.t0); self.nodes.push(src);
            } else {
              var f = 440 * Math.pow(2, (n.note - 69) / 12);
              [[1,1,'triangle'],[2,0.35,'sine'],[3,0.12,'sine']].forEach(function(h){
                var osc = ctx.createOscillator(), og = ctx.createGain();
                osc.type = h[2]; osc.frequency.value = f*h[0];
                og.gain.value = h[1]; osc.connect(og); og.connect(g);
                osc.start(t0+n.t0); osc.stop(t0+n.t1+0.1); self.nodes.push(osc);
              });
            }
          }
          self.schedTimer = setTimeout(schedule, 500);
        }
        schedule();
        self.timer = setTimeout(function () {
          if (self.playing) self.play((i + 1) % self.files.length);
        }, (song.duration - offset) * 1000);
      }).catch(function () { self.playing = false; /* 失敗不阻擋遊戲，下次點按重試 */ });
    },
    stop: function () {
      this.playing = false;
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
      if (this.schedTimer) { clearTimeout(this.schedTimer); this.schedTimer = null; }
      this.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} });
      this.nodes = [];
    }
  };
  global.KawaiMidi = player;
  if (typeof module !== 'undefined' && module.exports) module.exports = { parseMidi: parseMidi };
})(typeof window !== 'undefined' ? window : globalThis);
