/* KAWAI 連連看 HTML 版 MIDI 即時播放引擎（取樣合成）
   取代舊 js/midi.js 的三角波合成：舊版所有樂器同一音色、忽略
   program/CC7/CC10/CC11/CC64/CC91/CC93/pitch bend，鼓組只是噪音，
   與原版 MCI 的 GM/GS 合成器差異極大。
   本引擎解析原始 .mid 完整事件流，以迷你取樣音色庫（window.KawaiBank，
   FluidR3_GM 渲染的每種樂器 1-3 個根音取樣 + 鼓組，Opus 內嵌）即時合成，
   CC/bend/sustain/reverb/chorus 全部即時作用，容量不需預渲染整首 mp3。

   遊戲端介面（與 Step75 js/music.js 相同）：
     window.KawaiMusic = { files, index, playing,
                           setFiles(files), play(), pause(), stop() }
   setFiles 同清單保留曲目與位置、不同清單才重置；pause 保留位置、
   play 接續；播完自動下一首循環；stop 停止並重置位置（切 2004 版時用）。
   files 為 'sound/v02_101.mid' 這類路徑；fetch 失敗（file://）時
   fallback window.KawaiMidiData 內嵌 base64。

   音色庫格式（window.KawaiBank）：
     { samples:[{p:program, r:rootNote, ls:loopStartSec, le:loopEndSec,
                 g:gain, d:"base64 opus"}],
       drums:  [{k:kitProgram, n:drumNote, g:gain, d:"base64 opus"}] }
   ls/le 為 0 表示不 loop；sample 已 peak normalize，g 為播放時乘回的
   相對音量。bank 缺失或 sample 缺失時 fallback 簡單 oscillator，不無聲。 */
(function (global) {
  'use strict';

  /* ---------------- MIDI 解析 ----------------
     保留完整事件流（不只抽 notes），CC/bend 要在排程時即時作用。
     事件：{t:秒, k:'on'|'off'|'cc'|'prog'|'bend'|'reset', ch, a, b}
       on/off: a=note, b=velocity；cc: a=編號, b=值；
       prog: a=program；bend: b=-8192..8191。
     同時統計本曲用到的 program / 鼓組（供 lazy decode 音色庫）。 */
  function parseMidi(buf) {
    var d = new Uint8Array(buf), p = 0, seq = 0;
    function u32() { var v = ((d[p] << 24) | (d[p + 1] << 16) | (d[p + 2] << 8) | d[p + 3]) >>> 0; p += 4; return v; }
    function u16() { var v = (d[p] << 8) | d[p + 1]; p += 2; return v; }
    function vlq(end) {
      var v = 0, b, n = 0;
      do { if (p >= end || n++ >= 5) break; b = d[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80);
      return v;
    }
    if (d.length < 14 || String.fromCharCode(d[0], d[1], d[2], d[3]) !== 'MThd')
      throw new Error('not midi');
    p = 4;
    var headLen = u32();
    var format = u16(), ntrk = u16(), division = u16();
    p = 8 + headLen;
    var smpte = !!(division & 0x8000);
    var smpteSecPerTick = 0;
    if (smpte) {
      var fps = 256 - (division >> 8); /* 負值補數：-24/-25/-29/-30 */
      if (fps === 29) fps = 29.97;
      smpteSecPerTick = 1 / (fps * (division & 0xff));
    }
    if (!division) division = 480;

    var raw = [];            /* {tick, seq, k, ch, a, b} */
    var tempos = [{ tick: 0, us: 500000 }];
    var maxTick = 0;
    for (var t = 0; t < ntrk && p + 8 <= d.length; t++) {
      if (String.fromCharCode(d[p], d[p + 1], d[p + 2], d[p + 3]) !== 'MTrk') break;
      p += 4;
      var len = u32(), end = Math.min(p + len, d.length), tick = 0, status = 0;
      while (p < end) {
        tick += vlq(end);
        if (p >= end) break;
        var b = d[p];
        if (b & 0x80) { status = b; p++; }
        else if (!status) { p++; continue; } /* 無 running status 的雜訊，跳過 */
        var hi = status & 0xf0, ch = status & 0x0f;
        if (status === 0xff) {               /* meta */
          var type = d[p++], mlen = vlq(end);
          if (type === 0x51 && mlen === 3 && p + 3 <= end)
            tempos.push({ tick: tick, us: (d[p] << 16) | (d[p + 1] << 8) | d[p + 2] });
          p += mlen;
          status = 0;                        /* meta 清除 running status */
        } else if (status === 0xf0 || status === 0xf7) { /* SysEx 跳過 */
          var slen = vlq(end);
          /* GM/GS reset 辨識：F0 7E 7F 09 01 / F0 41 .. 42 12 40 00 7F .. */
          if (status === 0xf0 && slen >= 4 && p + 4 <= end) {
            if (d[p] === 0x7e && d[p + 2] === 0x09)
              raw.push({ tick: tick, seq: seq++, k: 'reset', ch: 0, a: 0, b: 0 });
            else if (d[p] === 0x41 && d[p + 2] === 0x42 && d[p + 3] === 0x12 && slen >= 7 &&
                     d[p + 4] === 0x40 && d[p + 5] === 0x00 && d[p + 6] === 0x7f)
              raw.push({ tick: tick, seq: seq++, k: 'reset', ch: 0, a: 0, b: 0 });
          }
          p += slen;
          status = 0;
        } else if (hi === 0x90 || hi === 0x80) {
          var note = d[p] & 0x7f, vel = d[p + 1] & 0x7f; p += 2;
          if (hi === 0x90 && vel > 0)
            raw.push({ tick: tick, seq: seq++, k: 'on', ch: ch, a: note, b: vel });
          else
            raw.push({ tick: tick, seq: seq++, k: 'off', ch: ch, a: note, b: vel });
        } else if (hi === 0xb0) {
          raw.push({ tick: tick, seq: seq++, k: 'cc', ch: ch, a: d[p] & 0x7f, b: d[p + 1] & 0x7f });
          p += 2;
        } else if (hi === 0xc0) {
          raw.push({ tick: tick, seq: seq++, k: 'prog', ch: ch, a: d[p] & 0x7f, b: 0 });
          p += 1;
        } else if (hi === 0xe0) {
          raw.push({ tick: tick, seq: seq++, k: 'bend', ch: ch, a: 0,
                     b: ((d[p + 1] & 0x7f) << 7 | (d[p] & 0x7f)) - 8192 });
          p += 2;
        } else if (hi === 0xd0 || hi === 0xa0) {
          p += (hi === 0xd0) ? 1 : 2;       /* channel/poly pressure 忽略 */
        } else {
          p += 2;
        }
        if (tick > maxTick) maxTick = tick;
      }
      p = end;
    }

    /* tempo map -> tick 換秒（分段累計） */
    tempos.sort(function (x, y) { return x.tick - y.tick; });
    var segs = [], sec = 0, prevTick = 0, us = 500000;
    for (var i = 0; i < tempos.length; i++) {
      if (tempos[i].tick > prevTick) {
        sec += smpte ? (tempos[i].tick - prevTick) * smpteSecPerTick
                     : (tempos[i].tick - prevTick) * us / division / 1e6;
        prevTick = tempos[i].tick;
      }
      us = tempos[i].us;
      segs.push({ tick: prevTick, sec: sec, us: us });
    }
    function tickToSec(tick) {
      var s = segs[0];
      for (var j = segs.length - 1; j >= 0; j--)
        if (segs[j].tick <= tick) { s = segs[j]; break; }
      return s.sec + (smpte ? (tick - s.tick) * smpteSecPerTick
                            : (tick - s.tick) * s.us / division / 1e6);
    }

    raw.sort(function (x, y) { return x.tick - y.tick || x.seq - y.seq; });
    var events = [], progs = [], usedProg = {}, usedDrum = {}, noteOns = 0;
    var firstNoteT = -1;
    for (var c = 0; c < 16; c++) progs[c] = 0;
    for (var e = 0; e < raw.length; e++) {
      var r = raw[e], tt = tickToSec(r.tick);
      events.push({ t: tt, k: r.k, ch: r.ch, a: r.a, b: r.b });
      if (r.k === 'prog') progs[r.ch] = r.a;
      else if (r.k === 'on') {
        noteOns++;
        if (firstNoteT < 0) firstNoteT = tt;
        if (r.ch === 9) usedDrum[progs[9] + ':' + r.a] = { kit: progs[9], note: r.a };
        else usedProg[progs[r.ch]] = true;
      } else if (r.k === 'reset') {
        for (var c2 = 0; c2 < 16; c2++) progs[c2] = 0;
      }
    }
    return {
      format: format, events: events, duration: tickToSec(maxTick),
      firstNoteT: firstNoteT < 0 ? 0 : firstNoteT, noteOns: noteOns,
      usedPrograms: Object.keys(usedProg).map(Number),
      usedDrums: Object.keys(usedDrum).map(function (k) { return usedDrum[k]; })
    };
  }

  /* ---------------- 樂器族群（GM program 分段） ----------------
     atk/rel 秒；decayTo/decayT 只在 sample 有 loop 時套用（looped 的
     piano/guitar/bass 需要包絡衰減模擬自然衰減，non-loop sample 本身
     已含衰減不重複衰減）；cutoff 為 velocity 明亮度 lowpass 基準；
     wave 為 sample 缺失時 oscillator fallback 波形。 */
  var FAMILIES = [
    /* 0-7 piano */        { atk: 0.003, rel: 0.15, decayTo: 0.30, decayT: 1.4, cutoff: 9500, wave: 'triangle' },
    /* 8-15 chromatic */   { atk: 0.003, rel: 0.20, decayTo: 0.20, decayT: 0.9, cutoff: 10000, wave: 'sine' },
    /* 16-23 organ */      { atk: 0.010, rel: 0.12, decayTo: 0.92, decayT: 0.4, cutoff: 7000, wave: 'square' },
    /* 24-31 guitar */     { atk: 0.004, rel: 0.12, decayTo: 0.22, decayT: 1.1, cutoff: 8000, wave: 'triangle' },
    /* 32-39 bass */       { atk: 0.005, rel: 0.10, decayTo: 0.35, decayT: 0.9, cutoff: 4500, wave: 'triangle' },
    /* 40-47 strings */    { atk: 0.020, rel: 0.25, decayTo: 0.90, decayT: 0.6, cutoff: 7500, wave: 'sawtooth' },
    /* 48-55 ensemble */   { atk: 0.020, rel: 0.30, decayTo: 0.90, decayT: 0.6, cutoff: 7000, wave: 'sawtooth' },
    /* 56-63 brass */      { atk: 0.015, rel: 0.18, decayTo: 0.85, decayT: 0.5, cutoff: 8500, wave: 'sawtooth' },
    /* 64-71 reed */       { atk: 0.012, rel: 0.15, decayTo: 0.88, decayT: 0.5, cutoff: 7500, wave: 'square' },
    /* 72-79 pipe */       { atk: 0.015, rel: 0.15, decayTo: 0.90, decayT: 0.5, cutoff: 9000, wave: 'sine' },
    /* 80-87 synth lead */ { atk: 0.008, rel: 0.15, decayTo: 0.85, decayT: 0.6, cutoff: 9000, wave: 'square' },
    /* 88-95 synth pad */  { atk: 0.020, rel: 0.30, decayTo: 0.92, decayT: 0.8, cutoff: 6500, wave: 'sawtooth' },
    /* 96-103 synth FX */  { atk: 0.010, rel: 0.25, decayTo: 0.70, decayT: 1.0, cutoff: 8000, wave: 'sawtooth' },
    /* 104-111 ethnic */   { atk: 0.006, rel: 0.18, decayTo: 0.40, decayT: 1.0, cutoff: 8500, wave: 'triangle' },
    /* 112-119 percussive */{ atk: 0.003, rel: 0.15, decayTo: 0.15, decayT: 0.7, cutoff: 10000, wave: 'sine' },
    /* 120-127 SFX */      { atk: 0.008, rel: 0.20, decayTo: 0.50, decayT: 1.0, cutoff: 8000, wave: 'sawtooth' }
  ];
  function family(prog) { return FAMILIES[Math.min(15, (prog / 8) | 0)]; }

  /* GM 鼓組 pan 慣例（-1..1，聽者視角微調） */
  var DRUM_PAN = { 35: 0, 36: 0, 37: 0.1, 38: -0.05, 39: -0.2, 40: -0.05,
    41: 0.25, 42: -0.18, 43: 0.15, 44: -0.18, 45: 0.05, 46: -0.18,
    47: -0.05, 48: -0.15, 49: -0.3, 50: -0.25, 51: 0.28, 52: 0.2,
    53: 0.28, 54: 0.15, 55: -0.25, 56: 0.3, 57: 0.3, 59: 0.28 };

  var MAX_VOICES = 96;
  var MASTER_GAIN = 1.05;   /* 校準：Step77 整合實測 v02_101 前30秒 mono 錄音
                             -27.4 LUFS（stereo 約 -24），比 Step75 渲染同段
                             -21.6 與 2004 mp3 -20.2 偏小，1.05 補回約 +2dB，
                             密集段靠 compressor 防削波 */

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function b64ToBuffer(b64) {
    var bin = atob(b64), buf = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return buf.buffer;
  }

  /* ---------------- 播放器 ---------------- */
  var player = {
    files: [], index: 0, playing: false,
    ctx: null, channels: null, voices: [],
    song: null, loadedIndex: -1, evIdx: 0, startCtxTime: 0, offset: 0,
    timer: null, errors: 0, gen: 0, state: 'idle', wantPlay: false,
    songCache: {}, bankRef: null, bankIndex: null, bufCache: {},
    _stats: null,

    _resetStats: function () {
      this._stats = { noteOns: 0, noteOffs: 0, cc: 0, bends: 0, progs: 0,
        sustainOn: 0, sustainHeld: 0, voices: 0, fallbacks: 0, steals: 0,
        skippedLate: 0, chokes: 0 };
    },

    /* ---- AudioContext 與節點鏈 ----
       voice -> channelGain(vol*expr) -> StereoPanner -> master
                                      \-> reverbSend -> Convolver -> master
                                      \-> chorusSend -> modulated delay -> master
       master -> compressor -> analyser -> destination */
    ensureCtx: function () {
      if (this.ctx) return this.ctx;
      var AC = global.AudioContext || global.webkitAudioContext;
      var ctx = new AC();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = MASTER_GAIN;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 4;
      comp.attack.value = 0.003; comp.release.value = 0.25;
      this._analyser = ctx.createAnalyser();
      this._analyser.fftSize = 2048;
      this.master.connect(comp); comp.connect(this._analyser);
      this._analyser.connect(ctx.destination);

      /* 共用殘響：程式生成 IR，約 1.8s 衰減噪音，能量正規化使 wet
         RMS 約為 send 輸入的 0.7 倍，return 前 lowpass 暗化尾音 */
      var conv = ctx.createConvolver();
      var irLen = Math.floor(ctx.sampleRate * 1.8);
      var ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      var energy = 0, c, i, v;
      for (c = 0; c < 2; c++) {
        var chd = ir.getChannelData(c);
        for (i = 0; i < irLen; i++) {
          v = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.4);
          chd[i] = v; energy += v * v;
        }
      }
      var scale = 0.7 / Math.sqrt(energy / 2);
      for (c = 0; c < 2; c++) {
        var chd2 = ir.getChannelData(c);
        for (i = 0; i < irLen; i++) chd2[i] *= scale;
      }
      conv.buffer = ir;
      var revLp = ctx.createBiquadFilter();
      revLp.type = 'lowpass'; revLp.frequency.value = 6000;
      var revReturn = ctx.createGain(); revReturn.gain.value = 0.9;
      conv.connect(revLp); revLp.connect(revReturn); revReturn.connect(this.master);
      this.reverbIn = conv;

      /* 共用合唱：18ms modulated delay、LFO 0.3Hz、depth 3ms，
         左右反相兩條 delay line 做立體聲寬度 */
      this.chorusIn = ctx.createGain();
      var choReturn = ctx.createGain(); choReturn.gain.value = 0.8;
      choReturn.connect(this.master);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.3;
      var lfoGain = ctx.createGain(); lfoGain.gain.value = 0.003;
      var lfoInv = ctx.createGain(); lfoInv.gain.value = -1;
      lfo.connect(lfoGain); lfoGain.connect(lfoInv);
      [-0.6, 0.6].forEach(function (panVal, idx) {
        var delay = ctx.createDelay(0.05); delay.delayTime.value = 0.018;
        var pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        player.chorusIn.connect(delay);
        if (idx === 0) lfoGain.connect(delay.delayTime);
        else lfoInv.connect(delay.delayTime);
        if (pan) { pan.pan.value = panVal; delay.connect(pan); pan.connect(choReturn); }
        else delay.connect(choReturn);
      });
      lfo.start();

      /* 16 channel 節點與狀態（GS 預設：vol100 pan64 expr127 rev40 cho0） */
      this.channels = [];
      for (c = 0; c < 16; c++) {
        var gain = ctx.createGain();
        var panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        var revSend = ctx.createGain();
        var choSend = ctx.createGain();
        gain.connect(revSend); revSend.connect(this.reverbIn);
        gain.connect(choSend); choSend.connect(this.chorusIn);
        if (panner) { gain.connect(panner); panner.connect(this.master); }
        else gain.connect(this.master);
        this.channels.push({
          gain: gain, panner: panner, revSend: revSend, choSend: choSend,
          program: 0, bankMSB: 0, bankLSB: 0, vol: 100, expr: 127, pan: 64,
          sustain: false, mod: 0, reverb: 40, chorus: 0,
          bend: 0, bendRange: 2, rpnMSB: 127, rpnLSB: 127, nrpn: false
        });
        this._applyChannel(c, ctx.currentTime, true);
      }
      return ctx;
    },

    _chanGainVal: function (st) {
      var v = st.vol / 127, e = st.expr / 127;
      return v * v * e * e; /* GS 音量曲線近似平方 */
    },
    _sendVal: function (cc, max) { var v = cc / 127; return max * Math.pow(v, 1.5); },

    _applyChannel: function (c, t, hard) {
      t = Math.max(0, t); /* 曲首 offset 可能讓 startCtxTime 為負，automation 時間不可為負 */
      var st = this.channels[c];
      function set(param, val) {
        if (hard) { param.cancelScheduledValues(t); param.setValueAtTime(val, t); }
        else param.setTargetAtTime(val, t, 0.01);
      }
      set(st.gain.gain, this._chanGainVal(st));
      if (st.panner) set(st.panner.pan, clamp((st.pan - 64) / 64, -1, 1));
      set(st.revSend.gain, this._sendVal(st.reverb, 0.6));
      set(st.choSend.gain, this._sendVal(st.chorus, 0.5));
    },

    _resetChannelState: function (c, t) {
      var st = this.channels[c];
      st.program = 0; st.bankMSB = 0; st.bankLSB = 0;
      st.vol = 100; st.expr = 127; st.pan = 64; st.sustain = false;
      st.mod = 0; st.reverb = 40; st.chorus = 0;
      st.bend = 0; st.bendRange = 2; st.rpnMSB = 127; st.rpnLSB = 127; st.nrpn = false;
      this._applyChannel(c, t, true);
    },
    _resetAllChannels: function (t) {
      for (var c = 0; c < 16; c++) this._resetChannelState(c, t);
    },

    /* ---- 音色庫索引與 lazy decode ---- */
    _indexBank: function () {
      var bank = global.KawaiBank || null;
      if (bank === this.bankRef) return this.bankIndex;
      this.bankRef = bank;
      this.bufCache = {};
      this._decoded = {};
      if (!bank) { this.bankIndex = null; return null; }
      var byProg = {}, drums = {};
      (bank.samples || []).forEach(function (s) {
        (byProg[s.p] = byProg[s.p] || []).push(s);
      });
      Object.keys(byProg).forEach(function (p) {
        byProg[p].sort(function (a, b) { return a.r - b.r; });
      });
      (bank.drums || []).forEach(function (dr) { drums[dr.k + ':' + dr.n] = dr; });
      this.bankIndex = { byProg: byProg, drums: drums };
      return this.bankIndex;
    },

    _pickSample: function (prog, note) {
      var idx = this._indexBank();
      if (!idx) return null;
      var list = idx.byProg[prog];
      if (!list || !list.length) return null;
      var best = list[0], bestDist = Math.abs(note - best.r);
      for (var i = 1; i < list.length; i++) {
        var dist = Math.abs(note - list[i].r);
        if (dist < bestDist) { best = list[i]; bestDist = dist; }
      }
      return best;
    },

    _pickDrum: function (kit, note) {
      var idx = this._indexBank();
      if (!idx) return null;
      var useKit = (kit === 24 || kit === 25) ? kit : 0;
      return idx.drums[useKit + ':' + note] || idx.drums['0:' + note] || null;
    },

    _decode: function (entry) {
      /* entry: sample 或 drum 物件；回傳 Promise<AudioBuffer|null>，cache */
      var key = entry.p !== undefined ? 's' + entry.p + ':' + entry.r
                                      : 'd' + entry.k + ':' + entry.n;
      if (this.bufCache[key]) return this.bufCache[key];
      var ctx = this.ctx, self = this;
      var promise = new Promise(function (resolve) {
        var done = false;
        function ok(buf) { if (!done) { done = true; resolve(buf); } }
        function bad() { if (!done) { done = true; resolve(null); } }
        try {
          var raw = b64ToBuffer(entry.d);
          var p = ctx.decodeAudioData(raw, ok, bad); /* Safari 舊版 callback 形式 */
          if (p && p.then) p.then(ok, bad);
        } catch (e) { bad(); }
      }).then(function (buf) {
        if (buf && entry.ls > 0 && entry.le > entry.ls)
          buf = self._repairLoop(buf, entry.ls, entry.le);
        return buf;
      });
      this.bufCache[key] = promise;
      return promise;
    },

    /* loop crossfade 修補：把 loop 尾端 60-80ms 與 loopStart 之前同長
       段落 crossfade，使 le 跳回 ls 時波形連續，消除 opus 邊界 click。
       回傳修補後的 buffer 副本（不動 decode 原始 buffer）。 */
    _repairLoop: function (buf, ls, le) {
      var sr = buf.sampleRate;
      var lsS = Math.floor(ls * sr), leS = Math.min(Math.floor(le * sr), buf.length);
      var xf = Math.min(Math.floor(0.07 * sr), lsS, leS - lsS);
      if (xf < 64) return buf;
      var out = this.ctx.createBuffer(buf.numberOfChannels, buf.length, sr);
      for (var c = 0; c < buf.numberOfChannels; c++) {
        var src = buf.getChannelData(c), dst = out.getChannelData(c);
        dst.set(src);
        for (var i = 0; i < xf; i++) {
          var w = i / xf; /* 等功率 crossfade */
          var a = Math.cos(w * Math.PI / 2), b = Math.sin(w * Math.PI / 2);
          dst[leS - xf + i] = src[leS - xf + i] * a + src[lsS - xf + i] * b;
        }
      }
      return out;
    },

    /* 只解碼目前曲目用到的 program（全部根音）與鼓組 */
    _decodeNeeded: function (song) {
      var idx = this._indexBank(), jobs = [], self = this, keys = {};
      if (!idx) return Promise.resolve(keys);
      song.usedPrograms.forEach(function (prog) {
        (idx.byProg[prog] || []).forEach(function (s) {
          keys['s' + s.p + ':' + s.r] = true; jobs.push(self._decode(s));
        });
      });
      song.usedDrums.forEach(function (ud) {
        var dr = self._pickDrum(ud.kit, ud.note);
        if (dr) { keys['d' + dr.k + ':' + dr.n] = true; jobs.push(self._decode(dr)); }
      });
      return Promise.all(jobs).then(function () { return keys; }, function () { return keys; });
    },
    /* Step79：PCM 快取只保留目前曲目需要的，跨歌/跨版不累積
       （全庫解碼 38.5MB，舊版永不釋放）。 */
    _pruneBuffers: function (keepKeys) {
      var self = this;
      Object.keys(this.bufCache).forEach(function (k) {
        if (!keepKeys[k]) delete self.bufCache[k];
      });
      if (this._decoded) Object.keys(this._decoded).forEach(function (k) {
        if (!keepKeys[k]) delete self._decoded[k];
      });
    },

    _bufferOf: function (entry) {
      /* 同步取已解碼 buffer（排程當下不能等 promise）；未解碼完回 null
         走 fallback。_decodeNeeded 已在開播前等全部解碼完成。 */
      var key = entry.p !== undefined ? 's' + entry.p + ':' + entry.r
                                      : 'd' + entry.k + ':' + entry.n;
      var rec = this._decoded && this._decoded[key];
      return rec || null;
    },

    /* ---- Voice ---- */
    _addVoice: function (voice) {
      if (this.voices.length >= MAX_VOICES) {
        /* 偷最舊的：優先已 release / 踏板延遲中的 */
        var victim = null, i;
        for (i = 0; i < this.voices.length; i++)
          if (this.voices[i].released || this.voices[i].held) { victim = this.voices[i]; break; }
        if (!victim) {
          victim = this.voices[0];
          for (i = 1; i < this.voices.length; i++)
            if (this.voices[i].startT < victim.startT) victim = this.voices[i];
        }
        this._stats.steals++;
        this._releaseVoice(victim, this.ctx.currentTime, 0.03);
        this._removeVoice(victim);
      }
      this.voices.push(voice);
      this._stats.voices++;
    },
    _removeVoice: function (voice) {
      var i = this.voices.indexOf(voice);
      if (i >= 0) this.voices.splice(i, 1);
    },
    /* Step79：voice 全部節點統一清理。舊版 onended 只斷 gain/filter：
       鼓組 StereoPanner 永遠留在 live graph（124-765 個/分鐘洩漏）、
       non-loop 取樣自然播完時 LFO 永不停（active source 永不 GC），
       長玩使手機 webview 記憶體/CPU 飽和、頁面被殺重載成新的一場。 */
    _cleanupVoice: function (voice) {
      if (voice._cleaned) return;
      voice._cleaned = true;
      this._removeVoice(voice);
      if (voice.lfo) { try { voice.lfo.stop(); } catch (e) {} }
      ['gain', 'filter', 'lfoGain', 'pan'].forEach(function (k) {
        if (voice[k]) { try { voice[k].disconnect(); } catch (e) {} }
      });
      if (voice.lfo) { try { voice.lfo.disconnect(); } catch (e) {} }
    },
    _releaseVoice: function (voice, t, rel) {
      if (voice.released) return;
      voice.released = true; voice.held = false;
      var g = voice.gain.gain;
      try {
        g.cancelScheduledValues(t);
        g.setTargetAtTime(0, t, Math.max(0.008, rel / 3.5));
        voice.src.stop(t + rel + 0.1);
        if (voice.lfo) voice.lfo.stop(t + rel + 0.1);
      } catch (e) {}
    },
    _killAllVoices: function (rel) {
      var t = this.ctx ? this.ctx.currentTime : 0;
      var list = this.voices.slice();
      this.voices = [];
      for (var i = 0; i < list.length; i++) this._releaseVoice(list[i], t, rel || 0.05);
    },

    _noteOn: function (ch, note, vel, t) {
      var ctx = this.ctx, st = this.channels[ch];
      this._stats.noteOns++;
      if (ch === 9) { this._drumOn(st, note, vel, t); return; }

      /* 同 channel 同音高 retrigger：舊 voice 快速 release 避免疊相位 */
      for (var i = 0; i < this.voices.length; i++) {
        var old = this.voices[i];
        if (!old.drum && old.ch === ch && old.note === note && !old.released)
          this._releaseVoice(old, t, 0.03);
      }

      var fam = family(st.program);
      var velGain = Math.pow(vel / 127, 1.6);
      var gain = ctx.createGain();
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.Q.value = 0.5;
      filter.frequency.value = clamp(fam.cutoff * (0.6 + 0.7 * vel / 127), 400, 16000);
      filter.connect(gain); gain.connect(st.gain);

      var src, peak, looped = false;
      var sample = this._pickSample(st.program, note);
      var buf = sample ? this._bufferOf(sample) : null;
      if (sample && buf) {
        src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = Math.pow(2, (note - sample.r) / 12);
        if (sample.ls > 0 && sample.le > sample.ls) {
          src.loop = true;
          src.loopStart = sample.ls;
          src.loopEnd = Math.min(sample.le, buf.duration);
          looped = true;
        }
        peak = (sample.g || 1) * velGain;
      } else {
        /* sample 缺失 fallback oscillator（依族群波形），不可無聲 */
        this._stats.fallbacks++;
        src = ctx.createOscillator();
        src.type = fam.wave;
        src.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
        peak = 0.22 * velGain;
        looped = true; /* oscillator 持續發聲，需要 decay 包絡 */
      }
      src.connect(filter);

      /* pitch bend 即時作用 detune（cents）；CC1 modulation LFO 疊加 */
      var bendCents = st.bend / 8192 * st.bendRange * 100;
      if (src.detune) src.detune.setValueAtTime(bendCents, t);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 5.5;
      var lfoGain = ctx.createGain();
      var modDepth = 50 * st.mod / 127;
      lfoGain.gain.setValueAtTime(0, t);
      if (modDepth > 0) {
        lfoGain.gain.setValueAtTime(0, t + 0.15);
        lfoGain.gain.linearRampToValueAtTime(modDepth, t + 0.55);
      }
      lfo.connect(lfoGain);
      if (src.detune) lfoGain.connect(src.detune);

      /* 包絡：attack 防 click；looped 的打擊族群加衰減至 sustain 層 */
      var g = gain.gain;
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(peak, t + fam.atk);
      if (looped && fam.decayTo < 0.85)
        g.exponentialRampToValueAtTime(Math.max(0.0001, peak * fam.decayTo), t + fam.atk + fam.decayT);
      else if (looped && fam.decayTo < 1)
        g.setTargetAtTime(peak * fam.decayTo, t + fam.atk, fam.decayT / 3);

      var voice = { ch: ch, note: note, drum: false, src: src, gain: gain,
        filter: filter, lfo: lfo, lfoGain: lfoGain, startT: t,
        released: false, held: false, rel: fam.rel };
      var self = this;
      src.onended = function () { self._cleanupVoice(voice); };
      this._addVoice(voice);
      src.start(t);
      lfo.start(t);
      if (!looped && sample) {
        /* non-loop sample 自然播完；給 onended 清理即可 */
      }
    },

    _drumOn: function (st, note, vel, t) {
      var ctx = this.ctx;
      /* open hihat(46) 被 closed(42/44) choke */
      if (note === 42 || note === 44) {
        for (var i = 0; i < this.voices.length; i++) {
          var v = this.voices[i];
          if (v.drum && v.note === 46 && !v.released) {
            this._stats.chokes++;
            this._releaseVoice(v, t, 0.03);
          }
        }
      }
      var velGain = Math.pow(vel / 127, 1.6);
      var gain = ctx.createGain();
      var panVal = DRUM_PAN[note] || 0;
      var pan = null;
      if (panVal && ctx.createStereoPanner) {
        pan = ctx.createStereoPanner(); pan.pan.value = panVal;
        gain.connect(pan); pan.connect(st.gain);
      } else gain.connect(st.gain);

      var src, peak;
      var drum = this._pickDrum(st.program, note);
      var buf = drum ? this._bufferOf(drum) : null;
      if (drum && buf) {
        src = ctx.createBufferSource(); /* 鼓組不移調 */
        src.buffer = buf;
        peak = (drum.g || 1) * velGain;
      } else {
        this._stats.fallbacks++;
        src = ctx.createOscillator();
        src.type = note < 45 ? 'sine' : 'square';
        src.frequency.setValueAtTime(note < 40 ? 120 : note < 50 ? 400 : 6000, t);
        src.frequency.exponentialRampToValueAtTime(note < 40 ? 45 : 200, t + 0.12);
        peak = 0.25 * velGain;
      }
      src.connect(gain);
      gain.gain.setValueAtTime(peak, t);
      if (!buf) gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      var voice = { ch: 9, note: note, drum: true, src: src, gain: gain, pan: pan,
        startT: t, released: false, held: false, rel: 0.05 };
      var self = this;
      src.onended = function () { self._cleanupVoice(voice); };
      this._addVoice(voice);
      src.start(t);
      if (!buf) { try { src.stop(t + 0.2); } catch (e) {} }
    },

    _noteOff: function (ch, note, t) {
      this._stats.noteOffs++;
      if (ch === 9) return; /* 鼓組 one-shot，忽略 note off（choke 除外） */
      var st = this.channels[ch];
      for (var i = 0; i < this.voices.length; i++) {
        var v = this.voices[i];
        if (!v.drum && v.ch === ch && v.note === note && !v.released) {
          if (st.sustain) { v.held = true; this._stats.sustainHeld++; }
          else this._releaseVoice(v, t, v.rel);
        }
      }
    },

    _cc: function (ch, num, val, t) {
      var st = this.channels[ch];
      this._stats.cc++;
      switch (num) {
        case 0: st.bankMSB = val; break;   /* GS variation bank：無對應
                                              sample 時 _pickSample 只看
                                              program，自動 fallback 同 program */
        case 32: st.bankLSB = val; break;
        case 1:
          st.mod = val;
          var depth = 50 * val / 127;
          for (var i = 0; i < this.voices.length; i++) {
            var v = this.voices[i];
            if (!v.drum && v.ch === ch && v.lfoGain && !v.released) {
              v.lfoGain.gain.cancelScheduledValues(t);
              v.lfoGain.gain.setTargetAtTime(depth, t, 0.08);
            }
          }
          break;
        case 7: st.vol = val; this._applyChannel(ch, t); break;
        case 10: st.pan = val; this._applyChannel(ch, t); break;
        case 11: st.expr = val; this._applyChannel(ch, t); break;
        case 64: {
          var was = st.sustain;
          st.sustain = val >= 64;
          if (st.sustain && !was) this._stats.sustainOn++;
          if (!st.sustain && was) {
            for (var j = 0; j < this.voices.length; j++) {
              var hv = this.voices[j];
              if (!hv.drum && hv.ch === ch && hv.held && !hv.released)
                this._releaseVoice(hv, t, hv.rel);
            }
          }
          break;
        }
        case 91: st.reverb = val; this._applyChannel(ch, t); break;
        case 93: st.chorus = val; this._applyChannel(ch, t); break;
        case 99: st.nrpn = true; st.rpnMSB = val; break;
        case 98: st.nrpn = true; st.rpnLSB = val; break;
        case 101: st.nrpn = false; st.rpnMSB = val; break;
        case 100: st.nrpn = false; st.rpnLSB = val; break;
        case 6: /* Data Entry MSB：RPN 0,0 = pitch bend sensitivity */
          if (!st.nrpn && st.rpnMSB === 0 && st.rpnLSB === 0)
            st.bendRange = clamp(val + (st._bendRangeLSB || 0) / 100, 0, 24);
          break;
        case 38:
          if (!st.nrpn && st.rpnMSB === 0 && st.rpnLSB === 0) {
            st._bendRangeLSB = val;
            st.bendRange = clamp(Math.floor(st.bendRange) + val / 100, 0, 24);
          }
          break;
        case 120: /* all sound off */
          for (var a = 0; a < this.voices.length; a++)
            if (this.voices[a].ch === ch) this._releaseVoice(this.voices[a], t, 0.03);
          break;
        case 121: /* reset all controllers（RP-015：不動 vol/pan/program） */
          st.mod = 0; st.expr = 127; st.bend = 0;
          if (st.sustain) {
            st.sustain = false;
            for (var b = 0; b < this.voices.length; b++) {
              var rv = this.voices[b];
              if (!rv.drum && rv.ch === ch && rv.held && !rv.released)
                this._releaseVoice(rv, t, rv.rel);
            }
          }
          for (var m = 0; m < this.voices.length; m++) {
            var mv = this.voices[m];
            if (!mv.drum && mv.ch === ch && mv.lfoGain && !mv.released) {
              mv.lfoGain.gain.cancelScheduledValues(t);
              mv.lfoGain.gain.setTargetAtTime(0, t, 0.08);
            }
          }
          this._applyBend(ch, t);
          this._applyChannel(ch, t);
          break;
        case 123: /* all notes off（不受踏板影響） */
          for (var n = 0; n < this.voices.length; n++) {
            var nv = this.voices[n];
            if (nv.ch === ch && !nv.released) this._releaseVoice(nv, t, nv.rel);
          }
          break;
        default: break; /* 其餘 CC（71-78 音色、94 delay 等）忽略 */
      }
    },

    _applyBend: function (ch, t) {
      var st = this.channels[ch];
      var cents = st.bend / 8192 * st.bendRange * 100;
      for (var i = 0; i < this.voices.length; i++) {
        var v = this.voices[i];
        if (!v.drum && v.ch === ch && v.src.detune && !v.released && v.startT <= t + 0.001)
          v.src.detune.setValueAtTime(cents, Math.max(t, v.startT));
      }
    },

    _processEvent: function (ev, t) {
      t = Math.max(0, t); /* 曲首 offset 前事件的 ctx 時間可能為負 */
      var now = this.ctx.currentTime;
      switch (ev.k) {
        case 'on':
          if (t < now - 0.3) { this._stats.skippedLate++; break; } /* 背景節流遲到太多就跳過，避免爆音串 */
          this._noteOn(ev.ch, ev.a, ev.b, Math.max(t, now));
          break;
        case 'off': this._noteOff(ev.ch, ev.a, Math.max(t, now)); break;
        case 'cc': this._cc(ev.ch, ev.a, ev.b, Math.max(t, now)); break;
        case 'prog':
          this._stats.progs++;
          this.channels[ev.ch].program = ev.a;
          break;
        case 'bend':
          this._stats.bends++;
          this.channels[ev.ch].bend = ev.b;
          this._applyBend(ev.ch, Math.max(t, now));
          break;
        case 'reset':
          this._killAllVoices(0.05);
          this._resetAllChannels(Math.max(t, now));
          break;
      }
    },

    /* ---- 排程：lookahead scheduler ---- */
    _tick: function () {
      if (this.state !== 'playing' || !this.song) return;
      var pos = this.ctx.currentTime - this.startCtxTime;
      var horizon = pos + 0.12;
      var events = this.song.events;
      while (this.evIdx < events.length && events[this.evIdx].t <= horizon) {
        var ev = events[this.evIdx++];
        this._processEvent(ev, this.startCtxTime + ev.t);
      }
      if (this.evIdx >= events.length && pos >= this.song.duration + 1.0) {
        /* 最後事件 + 1s 尾音後自動下一首循環 */
        this.index = (this.index + 1) % this.files.length;
        this._loadAndStart();
      }
    },

    _startSong: function () {
      var ctx = this.ctx;
      this._killAllVoices(0.05);
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      this._resetStats();
      /* 修掉開頭長空白（保留第一個音前 0.15s，與 Step75 修剪一致）；
         offset 前的 CC/program 事件仍會在第一個 tick 依序套用 */
      this.offset = Math.max(0, this.song.firstNoteT - 0.15);
      this.evIdx = 0;
      this.startCtxTime = ctx.currentTime + 0.08 - this.offset;
      this._resetAllChannels(this.startCtxTime); /* 以歌曲 t=0 為準，否則 reset 的 automation 會蓋掉 offset 前已排的曲首 CC */
      this.state = 'playing';
      this.playing = true;
      this.errors = 0;
      var self = this;
      this.timer = setInterval(function () { self._tick(); }, 25);
      this._tick();
    },

    _loadMidi: function (file) {
      if (this.songCache[file]) return Promise.resolve(this.songCache[file]);
      var self = this;
      function fromEmbedded() {
        var b64 = (global.KawaiMidiData || {})[file.split('/').pop()];
        if (!b64) throw new Error('no midi data: ' + file);
        return b64ToBuffer(b64);
      }
      var fetched;
      if (typeof fetch === 'function' && !(global.location && global.location.protocol === 'file:')) { /* file:// 直接用內嵌資料，避免 fetch 錯誤訊息 */
        fetched = fetch(file).then(function (r) {
          if (!r.ok) throw new Error('http ' + r.status);
          return r.arrayBuffer();
        }).catch(fromEmbedded);
      } else fetched = Promise.resolve().then(fromEmbedded);
      return fetched.then(function (buf) {
        var song = parseMidi(buf);
        self.songCache[file] = song;
        return song;
      });
    },

    _loadAndStart: function () {
      if (!this.files.length) { this.state = 'idle'; this.playing = false; return; }
      var gen = ++this.gen;
      var idx = this.index, self = this;
      this.state = 'loading';
      this.playing = false;
      this.ensureCtx();
      this._loadMidi(this.files[idx]).then(function (song) {
        if (gen !== self.gen) return;
        self.song = song;
        self.loadedIndex = idx;
        return self._decodeNeeded(song).then(function (keepKeys) {
          if (gen !== self.gen) return;
          self._pruneBuffers(keepKeys || {});
          /* 把已解碼 buffer 收進同步查表（排程當下不能等 promise） */
          var keys = Object.keys(self.bufCache);
          self._decoded = self._decoded || {};
          return Promise.all(keys.map(function (k) {
            return self.bufCache[k].then(function (buf) {
              if (buf) self._decoded[k] = buf;
            });
          }));
        }).then(function () {
          if (gen !== self.gen) return;
          if (self.wantPlay) self._startSong();
          else { self.state = 'loaded'; self.playing = false; }
        });
      }).catch(function (err) {
        if (global.console) console.error('KawaiMusic load failed:', err);
        if (gen !== self.gen) return;
        /* 載入失敗跳下一首；全部失敗停止，不無限跳 */
        if (++self.errors >= self.files.length) {
          self.state = 'idle'; self.playing = false; self.wantPlay = false;
          if (self.timer) { clearInterval(self.timer); self.timer = null; }
          return;
        }
        self.index = (self.index + 1) % self.files.length;
        self._loadAndStart();
      });
    },

    _halt: function () {
      this.gen++;
      this.wantPlay = false;
      this.playing = false;
      this.state = 'idle';
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      if (this.ctx) this._killAllVoices(0.05);
      this.song = null;
      this.loadedIndex = -1;
      this.evIdx = 0;
    },

    /* ---- 遊戲端介面（與 Step75 music.js 語意一致） ---- */
    setFiles: function (f) {
      if (this.files.join('|') === f.join('|')) return; /* 同版：保留曲目與位置 */
      this._halt();
      this.files = f.slice();
      this.index = 0;
      this.errors = 0;
      var keep = {}, self = this;
      f.forEach(function (file) { keep[file] = true; });
      Object.keys(this.songCache).forEach(function (file) {
        if (!keep[file]) delete self.songCache[file]; /* Step79：事件物件不跨版累積 */
      });
    },

    play: function () {
      if (!this.files.length || this.state === 'playing') return;
      this.wantPlay = true;
      var ctx = this.ensureCtx();
      var self = this;
      var ready = ctx.state === 'running' ? Promise.resolve()
        : ctx.resume().catch(function () {});
      ready.then(function () {
        if (!self.wantPlay) {
          if (self.state === 'paused' && ctx.state === 'running')
            ctx.suspend().catch(function () {});
          return;
        }
        if (self.state === 'paused' && self.song) {
          /* ctx.resume 已讓 currentTime 繼續，排程 timer 一直都在 */
          self.state = 'playing';
          self.playing = true;
        } else if (self.state === 'loaded' && self.song && self.loadedIndex === self.index) {
          self._startSong();
        } else if (self.state !== 'loading' && self.state !== 'playing') {
          self._loadAndStart();
        }
      });
    },

    pause: function () {
      this.wantPlay = false;
      this.playing = false;
      if (this.state === 'playing' && this.ctx) {
        this.state = 'paused';
        /* suspend 凍結 currentTime：位置、已排程事件、voice 全部保留，
           timer 繼續跑但 horizon 不前進，resume 後無縫接續 */
        this.ctx.suspend().catch(function () {});
      }
    },

    stop: function () { /* 切到 2004 等其他音樂來源時重置，下次從第一首 */
      this._halt();
      this.index = 0;
      this.errors = 0;
      /* Step79：舊版在此 ctx.resume()，讓已停止的 graph 繼續空轉。
         改為尾音後 suspend 凍結 audio thread，下次 play() 會 resume。 */
      var self = this;
      if (this.ctx && this.ctx.state === 'running') {
        setTimeout(function () {
          if (self.state === 'idle' && self.ctx && self.ctx.state === 'running')
            self.ctx.suspend().catch(function () {});
        }, 200);
      }
    },

    /* ---- 測試/診斷用 ---- */
    _parseMidi: parseMidi,
    _position: function () {
      if (!this.ctx || !this.song) return 0;
      return Math.max(0, this.ctx.currentTime - this.startCtxTime);
    }
  };
  player._resetStats();
  player._decoded = {};

  global.KawaiMusic = player;
  if (typeof module !== 'undefined' && module.exports)
    module.exports = { parseMidi: parseMidi, player: player };
})(typeof window !== 'undefined' ? window : globalThis);
