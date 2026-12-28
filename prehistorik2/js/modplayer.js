// ProTracker MOD 播放器（原版 .TRK 解壓後即 MOD 格式）
// 原版 tracker 效果跳轉表 DS:0xB62 僅 A/B/C/D/F 有 handler，其餘
// 0-9/E 皆 ret 被忽略；本播放器照原版只實作 A/B/C/D/F。
// F 無條件設 speed（ticks/row），無 BPM 概念（0x256D）。
// tick 速率 50.02Hz：最終取樣率 8403.36Hz（時間常數 0xB4、
// 1193182/142）、DMA 區塊 168B，tick=168/8403.36=0.019992s。
// （第四輪誤讀中間 DSP 常數 15873Hz，第五輪更正。）
(function () {
  'use strict';
  var PERIODS = [1712,1616,1524,1440,1356,1280,1208,1140,1076,1016,960,906,
                 856,808,762,720,678,640,604,570,538,508,480,453,
                 428,404,381,360,339,320,302,285,269,254,240,226,
                 214,202,190,180,170,160,151,143,135,127,120,113,
                 107,101,95,90,85,80,75,71,67,63,60,56];
  function parseMOD(buf) {
    var d = new Uint8Array(buf);
    function str(o, n) { var s = ''; for (var i = 0; i < n; i++) if (d[o + i]) s += String.fromCharCode(d[o + i]); return s; }
    function u16(o) { return (d[o] << 8) | d[o + 1]; }
    var title = str(0, 20);
    var samples = [];
    for (var i = 0; i < 31; i++) {
      var o = 20 + i * 30;
      samples.push({
        name: str(o, 22), length: u16(o + 22) * 2,
        finetune: d[o + 24] & 15, volume: d[o + 25],
        loopStart: u16(o + 26) * 2, loopLength: u16(o + 28) * 2, data: null
      });
    }
    var songLength = d[950];
    var orders = [];
    for (i = 0; i < 128; i++) orders.push(d[952 + i]);
    var magic = str(1080, 4);
    var channels = 4;
    if (magic === '6CHN') channels = 6; else if (magic === '8CHN') channels = 8;
    var maxPattern = 0;
    for (i = 0; i < songLength; i++) maxPattern = Math.max(maxPattern, orders[i]);
    var patOff = 1084, patSize = 64 * channels * 4;
    var patterns = [];
    for (var p = 0; p <= maxPattern; p++) {
      var rows = [];
      for (var r = 0; r < 64; r++) {
        var row = [];
        for (var c = 0; c < channels; c++) {
          var q = patOff + p * patSize + (r * channels + c) * 4;
          row.push({
            sample: (d[q] & 0xF0) | (d[q + 2] >> 4),
            period: ((d[q] & 0x0F) << 8) | d[q + 1],
            effect: d[q + 2] & 0x0F, param: d[q + 3]
          });
        }
        rows.push(row);
      }
      patterns.push(rows);
    }
    var sOff = patOff + (maxPattern + 1) * patSize;
    for (i = 0; i < 31; i++) {
      var s = samples[i];
      s.data = new Int8Array(buf, sOff, Math.min(s.length, buf.byteLength - sOff));
      sOff += s.length;
    }
    return { title: title, samples: samples, songLength: songLength,
             orders: orders, patterns: patterns, channels: channels };
  }

  function ModPlayer(ctx) {
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0.35;
    this.gain.connect(ctx.destination);
    this.playing = false;
    this.buffers = {};
  }
  ModPlayer.prototype.loadBase64 = function (b64) {
    var bin = atob(b64);
    var buf = new ArrayBuffer(bin.length);
    var d = new Uint8Array(buf);
    for (var i = 0; i < bin.length; i++) d[i] = bin.charCodeAt(i);
    this.mod = parseMOD(buf);
    this.buffers = {};
  };
  ModPlayer.prototype.sampleBuffer = function (idx) {
    if (this.buffers[idx]) return this.buffers[idx];
    var s = this.mod.samples[idx - 1];
    if (!s || !s.length) return null;
    var b = this.ctx.createBuffer(1, s.length, 44100);
    var ch = b.getChannelData(0);
    for (var i = 0; i < s.length; i++) ch[i] = (s.data[i] || 0) / 128;
    this.buffers[idx] = b;
    return b;
  };
  ModPlayer.prototype.stop = function () {
    this.playing = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.channels) this.channels.forEach(function (c) {
      if (c.source) { try { c.source.stop(); } catch (e) {} c.source = null; }
    });
  };
  ModPlayer.prototype.play = function () {
    if (!this.mod) return;
    this.stop();
    var self = this;
    this.playing = true;
    this.order = 0; this.row = 0; this.tick = 0;
    this.speed = 6;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.channels = [];
    for (var i = 0; i < this.mod.channels; i++) {
      this.channels.push({ sample: 0, period: 0, volume: 64, source: null,
        gain: null, portaTarget: 0, portaSpeed: 0, vibPos: 0, vibSpeed: 0,
        vibDepth: 0, fineTune: 0 });
    }
    this.timer = setInterval(function () { self.schedule(); }, 25);
    this.schedule();
  };
  ModPlayer.prototype.tickDur = function () { return 168 * 142 / 1193182; };
  ModPlayer.prototype.schedule = function () {
    if (this.nextTime < this.ctx.currentTime - 0.2)
      this.nextTime = this.ctx.currentTime + 0.03; // 分頁隱藏回來不爆發
    while (this.playing && this.nextTime < this.ctx.currentTime + 0.15) {
      this.processTick(this.nextTime);
      this.nextTime += this.tickDur();
      this.tick++;
      if (this.tick >= this.speed) {
        this.tick = 0;
        this.row++;
        if (this.jumpOrder !== undefined) {
          this.order = this.jumpOrder; this.row = this.jumpRow || 0;
          this.jumpOrder = undefined; this.jumpRow = undefined;
        }
        if (this.row >= 64) { this.row = 0; this.order++; }
        if (this.order >= this.mod.songLength) this.order = 0;
      }
    }
  };
  ModPlayer.prototype.noteIndex = function (period) {
    var best = 0, bd = 1e9;
    for (var i = 0; i < PERIODS.length; i++) {
      var dd = Math.abs(PERIODS[i] - period);
      if (dd < bd) { bd = dd; best = i; }
    }
    return best;
  };
  ModPlayer.prototype.startNote = function (ch, note, when, offset) {
    var s = this.mod.samples[note.sample - 1];
    var buf = this.sampleBuffer(note.sample);
    if (!buf) return;
    if (ch.source) { try { ch.source.stop(when); } catch (e) {} }
    var src = this.ctx.createBufferSource();
    src.buffer = buf;
    if (s.loopLength > 2) {
      src.loop = true;
      src.loopStart = s.loopStart / 44100;
      src.loopEnd = Math.min(buf.duration, (s.loopStart + s.loopLength) / 44100);
    }
    var g = this.ctx.createGain();
    g.gain.value = (ch.volume / 64) * 0.35;
    src.connect(g); g.connect(this.gain);
    // 原版步長表量化（0x1F1A）：period 量化到最近音階後查步長，
    // 與 PAL 公式差 +11~+24 cents；此處以量化 period 近似。
    var qPeriod = PERIODS[this.noteIndex(ch.period)];
    var rate = (7093789.2 / (qPeriod * 2)) / 44100 * 1.008;
    src.playbackRate.value = rate;
    src.start(when, Math.min(buf.duration - 0.001, (offset || 0) / 44100));
    src.onended = function () { try { src.disconnect(); g.disconnect(); } catch (e) {} };
    ch.source = src; ch.gain = g;
  };
  ModPlayer.prototype.setRate = function (ch, period, when) {
    if (ch.source && period > 0) {
      ch.source.playbackRate.setValueAtTime((7093789.2 / (period * 2)) / 44100 * 1.008, when);
    }
  };
  ModPlayer.prototype.setVol = function (ch, when) {
    if (ch.gain) ch.gain.gain.setValueAtTime(Math.max(0, Math.min(64, ch.volume)) / 64 * 0.35, when);
  };
  ModPlayer.prototype.processTick = function (when) {
    var pat = this.mod.patterns[this.mod.orders[this.order]];
    if (!pat) return;
    var row = pat[this.row];
    for (var c = 0; c < this.mod.channels; c++) {
      var note = row[c], ch = this.channels[c];
      var fx = note.effect, prm = note.param;
      if (this.tick === 0) {
        if (note.sample > 0 && note.sample <= 31) {
          ch.sample = note.sample;
          ch.volume = this.mod.samples[note.sample - 1].volume;
          ch.fineTune = this.mod.samples[note.sample - 1].finetune;
          if (ch.fineTune > 7) ch.fineTune -= 16;
        }
        if (note.period > 0) {
          ch.period = note.period;
          var smp = ch.sample ? this.mod.samples[ch.sample - 1] : null;
          if (smp && smp.length) this.startNote(ch, { sample: ch.sample }, when, 0);
          else if (ch.source) { try { ch.source.stop(when); } catch (e) {} ch.source = null; }
        }
        // sample-only（無 period）不重觸發（0x24B0）
        // tick0 效果：僅 B/C/D/F（原版跳轉表）
        if (fx === 0xB) { this.jumpOrder = Math.min(prm, this.mod.songLength - 1); this.jumpRow = 0; }
        else if (fx === 0xD) {
          // 原版 D：row = param-1（原始 byte，非 BCD），order+1（0x2562）
          this.jumpOrder = this.order + 1;
          this.jumpRow = Math.max(0, Math.min(63, prm - 1));
        }
        else if (fx === 0xC) { ch.volume = Math.min(64, prm); this.setVol(ch, when); }
        else if (fx === 0xF) { if (prm > 0) this.speed = Math.min(31, prm); } // F00 無效
        // 其餘效果（0-9/E）原版忽略
      } else {
        // tick>0 效果：僅 A 音量滑動（0x252F）
        if (fx === 0xA) this.volSlide(ch, prm, when);
      }
    }
  };
  ModPlayer.prototype.volSlide = function (ch, prm, when) {
    if (prm >> 4) ch.volume = Math.min(64, ch.volume + (prm >> 4));
    else ch.volume = Math.max(0, ch.volume - (prm & 15));
    this.setVol(ch, when);
  };
  ModPlayer.prototype.setDuck = function (on) {
    // 原版音效佔用音樂第4聲道（0x2A10）：近似整體壓低
    if (this.gain) this.gain.gain.value = on ? 0.12 : 0.35;
  };
  window.ModPlayer = ModPlayer;
})();
