/* 《老爹披薩店歷險記》音效系統 window.PL_AUDIO
 *
 * 資料來源（data-meta.js）：PL_SOUNDS[name]->路徑、PL_MUSIC[i]->{volume,loop,tracks[4]}。
 * 音樂比照原版（frame_3 證據）：4 軌同步同一段、Track1 結束推進、到底跳 loop 段。
 * file:// 下不能把 media element 接進 WebAudio（CORS 靜音），故主體用
 * Audio 元素；pan（StereoPanner）只在 http/https 同源時啟用，
 * file:// 下 pan 降級為無聲像（音量行為不變，揭露）。
 *
 * 第四輪修正（evidence/round4/D_音效渲染觸控.md）：
 * - D019 startApartmentMusic(i)：進房間播該 world 曲、音量 50、pan 75。
 * - D020 intoBoxMusic()：進關 iris 期間逐幀呼叫，4 軌 pan 漂移
 *   （步進 10/20/20/30、方向 +1/-1/+1/-1、超出 ±100 反向）、音量每幀 -5。
 * - D024 音效開關：靜音續播（只設 volume=0、段落照常推進）；
 *   重開照原版 DefineSprite_812：Track 音量 100（world3-5 原 80 也變 100、
 *   apartment 原 50 也變 100，原版 bug 照保留並揭露）、FX 音量 50。
 * - D025 FX 四聲道：play(name, vol, channel)，channel =
 *   "char"|"charfx"|"fx"|"enemy"（亦接受 CharSound/CharFXSound/FXSound/
 *   EnemySound），同聲道新音取代舊音不重疊；未給 channel 走舊池
 *   （相容未更新的呼叫處）。
 * - D026 stopMusic() 連帶 stopFX()（原版 stopMusic->stopFX）；
 *   startMusic/startApartmentMusic 亦先 stopMusic（原版語意，含 stopFX），
 *   故 papadying/beatlevel 須先 stopMusic 再 play（呼叫順序由 game.js 負責）。
 * - D113/D114 串流音：playStream("stream_5057"|5057, vol)，
 *   stopStream()；檔案 sound/stream_<id>.mp3。stopMusic 不停串流
 *   （開場 frame_9 stopMusic 後串流/introsoundtrack 續播）。
 * - A187 暫停：pauseMusic()（=stopMusic 並記住歌曲/段落）、
 *   resumeMusic()（由該段開頭續播，比照原版 playMusic(playlistnum)）。
 * - D159 init 後背景預載常用 sfx。
 *
 * Autoplay：init() 由第一次手勢呼叫；init 前 startMusic 記待播，
 * play 嘗試播放並吞拒絕 promise，不 throw。
 */
(function () {
  'use strict';

  var enabled = true;
  var inited = false;
  var audioCtx = null;
  var panSupported = /^https?:$/.test(window.location.protocol);

  var warned = {};
  function warnOnce(key, msg) {
    if (warned[key]) return;
    warned[key] = true;
    if (window.console && console.warn) console.warn('[PL_AUDIO] ' + msg);
  }

  function clamp01(v) {
    v = Number(v);
    if (!isFinite(v)) return 1;
    if (v > 1) v = v / 100; // 容忍原版 0-100 音量寫法
    return Math.max(0, Math.min(1, v));
  }

  function resolveSrc(name) {
    if (name == null) return null;
    if (typeof name === 'object') {
      return name.src || name.path || name.url || name.file || name.data || null;
    }
    var key = String(name);
    var table = window.PL_SOUNDS;
    if (table && Object.prototype.hasOwnProperty.call(table, key)) {
      var v = table[key];
      if (typeof v === 'string') return v;
      if (v && typeof v === 'object') return v.src || v.path || v.url || v.file || v.data || null;
      return null;
    }
    if (/^(data:|blob:|https?:|\/|\.\/|\.\.\/)/.test(key) || key.indexOf('/') >= 0 ||
        /\.(mp3|ogg|wav|m4a|opus)(\?.*)?$/i.test(key)) {
      return key;
    }
    return null;
  }

  /* ---------- pan（僅 http/https；file:// 降級無聲像） ---------- */
  var panNodes = new WeakMap(); // Audio element -> StereoPannerNode
  function applyPan(el, pan100) {
    if (!panSupported || !audioCtx || !el) return;
    try {
      var node = panNodes.get(el);
      if (!node) {
        var src = audioCtx.createMediaElementSource(el);
        node = audioCtx.createStereoPanner();
        src.connect(node);
        node.connect(audioCtx.destination);
        panNodes.set(el, node);
      }
      node.pan.value = Math.max(-1, Math.min(1, pan100 / 100));
    } catch (e) { /* 路由失敗不影響 Audio 元素本身播放 */ }
  }

  function safePlay(el) {
    try {
      var p = el.play();
      if (p && p.catch) p.catch(function () {});
      return p;
    } catch (e) { return null; }
  }

  /* ---------- FX 四聲道（D025）+ 相容舊池 ---------- */
  var CHANNELS = {
    char: 'char', charfx: 'charfx', fx: 'fx', enemy: 'enemy', track1: 'track1',
    CharSound: 'char', CharFXSound: 'charfx',
    FXSound: 'fx', EnemySound: 'enemy'
  };
  var channelEls = { char: null, charfx: null, fx: null, enemy: null, track1: null };
  var sfxPools = {};
  var SFX_POOL_MAX = 8;

  function play(name, volume01, channel) {
    var src = resolveSrc(name);
    if (!src) {
      warnOnce('sfx:' + name, '找不到音效「' + name + '」（PL_SOUNDS 無此 key），略過');
      return false;
    }
    var vol = volume01 == null ? 1 : clamp01(volume01);
    var ch = channel != null ? CHANNELS[channel] : null;
    if (channel != null && !ch) {
      warnOnce('channel:' + channel, '未知 FX 聲道「' + channel + '」，改走相容池');
    }
    var el;
    if (ch) {
      // 同聲道單一 Sound 物件：新 attach 取代舊音（原版語意）
      el = channelEls[ch] || (channelEls[ch] = new Audio());
      el.preload = 'auto';
      try { el.pause(); } catch (e) {}
      if (el.dataset.plSrc !== src) {
        el.dataset.plSrc = src;
        el.src = src;
      } else {
        try { el.currentTime = 0; } catch (e) {}
      }
    } else {
      var pool = sfxPools[name] || (sfxPools[name] = { src: src, els: [], next: 0 });
      if (pool.src !== src) { pool.src = src; pool.els = []; pool.next = 0; }
      el = null;
      for (var i = 0; i < pool.els.length; i++) {
        if (pool.els[i].paused || pool.els[i].ended) { el = pool.els[i]; break; }
      }
      if (!el && pool.els.length < SFX_POOL_MAX) {
        el = new Audio(src);
        el.preload = 'auto';
        pool.els.push(el);
      }
      if (!el) {
        el = pool.els[pool.next % pool.els.length];
        pool.next++;
      }
      try { if (el.currentTime > 0) el.currentTime = 0; } catch (e) {}
    }
    // 靜音時照播但 volume=0（段落/時序繼續，D024）
    el.volume = enabled ? vol : 0;
    el._plVol = vol;
    safePlay(el);
    return true;
  }

  function stopFX() {
    Object.keys(channelEls).forEach(function (ch) {
      var el = channelEls[ch];
      if (el) { try { el.pause(); el.currentTime = 0; } catch (e) {} }
    });
    Object.keys(sfxPools).forEach(function (name) {
      sfxPools[name].els.forEach(function (el) {
        try { el.pause(); el.currentTime = 0; } catch (e) {}
      });
    });
  }

  /* ---------- 串流音（D113/D114） ---------- */
  var streamEl = null, streamName = null, pendingStream = null;
  function playStream(nameOrId, volume01) {
    if (!inited) { pendingStream = [nameOrId, volume01]; } // 待播補播（D11-032）
    var key = String(nameOrId);
    var m = key.match(/^(?:stream_)?(\d+)$/);
    var src = m ? 'sound/stream_' + m[1] + '.mp3' : resolveSrc(key);
    if (!src) {
      warnOnce('stream:' + key, '找不到串流音「' + key + '」，略過');
      return false;
    }
    if (!streamEl) streamEl = new Audio();
    streamEl.preload = 'auto';
    try { streamEl.pause(); } catch (e) {}
    if (streamEl.dataset.plSrc !== src) {
      streamEl.dataset.plSrc = src;
      streamEl.src = src;
    } else {
      try { streamEl.currentTime = 0; } catch (e) {}
    }
    streamName = key;
    streamEl.volume = enabled ? clamp01(volume01 == null ? 1 : volume01) : 0;
    streamEl._plVol = clamp01(volume01 == null ? 1 : volume01);
    safePlay(streamEl);
    return true;
  }
  function stopStream() {
    pendingStream = null; // 不復活（D12-048）
    if (streamEl) { try { streamEl.pause(); streamEl.currentTime = 0; } catch (e) {} }
    streamName = null;
  }

  /* ---------- 音樂：4 軌同步段落 ---------- */
  var trackEls = [null, null, null, null];
  var musicGen = 0;
  var fallbackTimer = null;
  var currentSongIndex = null;
  var currentSegment = 0;
  var musicPlaying = false;
  var pending = null; // {index, apartment} init 前待播
  var pausedSong = null; // pauseMusic 記住 {index, segment, apartment}
  var apartmentMode = false;
  var currentSongVol = 1;
  var musicVol = 1; // 目前 Track 音量 0-1（apartment 0.5 / intoBox 漸弱 / 開關重開 1）
  var trackPan = [0, 0, 0, 0]; // -100..100
  var panDir = [1, -1, 1, -1];
  var warmCache = {};

  function normalizeSong(raw, index) {
    if (!raw) return null;
    var volume = raw.volume != null ? raw.volume
      : raw.vol != null ? raw.vol
      : (index === 3 || index === 4 || index === 5 ? 80 : 100);
    var loop = raw.loop != null ? raw.loop
      : raw.loopIndex != null ? raw.loopIndex
      : raw.TrackLoop != null ? raw.TrackLoop
      : raw.loopSegment != null ? raw.loopSegment : 0;
    var tracks = null;
    if (Array.isArray(raw.tracks)) tracks = raw.tracks;
    else if (Array.isArray(raw.segments)) {
      tracks = [[], [], [], []];
      raw.segments.forEach(function (seg) {
        for (var t = 0; t < 4; t++) tracks[t].push(Array.isArray(seg) ? seg[t] : null);
      });
    } else if (raw.track1 || raw.Track1) {
      tracks = [raw.track1 || raw.Track1, raw.track2 || raw.Track2,
                raw.track3 || raw.Track3, raw.track4 || raw.Track4];
    } else if (Array.isArray(raw)) tracks = raw;
    if (!tracks) return null;
    tracks = [0, 1, 2, 3].map(function (t) {
      return Array.isArray(tracks[t]) ? tracks[t] : [];
    });
    var segCount = tracks[0].length ||
      Math.max(tracks[0].length, tracks[1].length, tracks[2].length, tracks[3].length);
    if (!segCount) return null;
    loop = Math.max(0, Math.min(segCount - 1, Number(loop) || 0));
    return { volume: clamp01(volume), loop: loop, tracks: tracks, segCount: segCount };
  }

  function segmentSrc(song, track, seg) {
    var entry = song.tracks[track][seg];
    if (entry == null || entry === '' || entry === 'none') return null;
    var src = resolveSrc(entry);
    if (!src) warnOnce('music:' + entry, '找不到音樂段落「' + entry + '」，該軌該段靜音');
    return src;
  }

  function warm(src) {
    if (!src || src.indexOf('data:') === 0 || warmCache[src]) return;
    if (Object.keys(warmCache).length > 96) warmCache = {};
    var el = new Audio();
    el.preload = 'auto';
    el.src = src;
    warmCache[src] = el;
  }

  function applyTrackVolumes() {
    trackEls.forEach(function (el, t) {
      if (!el) return;
      el.volume = enabled ? musicVol : 0;
      applyPan(el, trackPan[t]);
    });
  }

  function stopTrackEls() {
    trackEls.forEach(function (el) {
      if (!el) return;
      el.onended = null;
      el.onerror = null;
      try { el.pause(); } catch (e) {}
    });
    if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
  }

  function playSegment(song, seg, gen) {
    if (gen !== musicGen) return;
    currentSegment = seg;
    stopTrackEls();
    var track1El = null;
    for (var t = 0; t < 4; t++) {
      var src = segmentSrc(song, t, seg);
      var nextSeg = seg + 1 >= song.segCount ? song.loop : seg + 1;
      warm(segmentSrc(song, t, nextSeg));
      if (!src) continue;
      var el = trackEls[t] || (trackEls[t] = new Audio());
      el.preload = 'auto';
      el.loop = false;
      el.volume = enabled ? musicVol : 0;
      applyPan(el, trackPan[t]);
      if (el.dataset.plSrc !== src) {
        el.dataset.plSrc = src;
        el.src = src;
      } else {
        try { el.currentTime = 0; } catch (e) {}
      }
      if (t === 0) track1El = el;
      (function (elRef, isTrack1) {
        var p = safePlay(elRef);
        if (p && p.catch) {
          p.catch(function () {
            if (isTrack1 && gen === musicGen && !inited) {
              musicPlaying = false;
              pending = { index: currentSongIndex, apartment: apartmentMode };
              stopTrackEls();
            }
          });
        }
      })(el, t === 0);
    }
    function advance() {
      if (gen !== musicGen || !musicPlaying) return;
      var next = seg + 1;
      if (next >= song.segCount) next = song.loop;
      playSegment(song, next, gen);
    }
    if (track1El) {
      track1El.onended = advance;
      track1El.onerror = function () {
        warnOnce('music-err:' + seg, 'Track1 段落載入失敗，跳下一段');
        if (fallbackTimer) clearTimeout(fallbackTimer);
        fallbackTimer = setTimeout(advance, 250);
      };
      var armFallback = function () {
        if (gen !== musicGen) return;
        var d = track1El.duration;
        if (isFinite(d) && d > 0) {
          if (fallbackTimer) clearTimeout(fallbackTimer);
          fallbackTimer = setTimeout(advance, d * 1000 + 300);
        }
      };
      if (track1El.readyState >= 1) armFallback();
      else track1El.addEventListener('loadedmetadata', armFallback, { once: true });
    } else {
      fallbackTimer = setTimeout(advance, 1000);
    }
  }

  function startMusicInternal(songIndex, apartment, startSegment) {
    if (songIndex == null) songIndex = 1; // 原版 which==undefined -> 1
    var song = normalizeSong(window.PL_MUSIC ? window.PL_MUSIC[songIndex] : null,
                             songIndex);
    if (!song) {
      warnOnce('song:' + songIndex, '找不到歌曲索引 ' + songIndex + '，不播放音樂');
      return false;
    }
    // 原版 startMusic/startApartmentMusic 先 stopMusic（連帶 stopFX，D026）
    stopMusic();
    currentSongIndex = songIndex;
    apartmentMode = !!apartment;
    musicVol = apartment ? 0.5 : song.volume;
    currentSongVol = musicVol;
    trackPan = apartment ? [75, 75, 75, 75] : [0, 0, 0, 0];
    panDir = [1, -1, 1, -1];
    pausedSong = null;
    if (!inited) {
      pending = { index: songIndex, apartment: apartmentMode };
      currentSegment = startSegment || 0;
      return true;
    }
    pending = null;
    musicPlaying = true;
    playSegment(song, Math.min(startSegment || 0, song.segCount - 1), ++musicGen);
    return true;
  }

  function startMusic(songIndex) { return startMusicInternal(songIndex, false, 0); }
  function startApartmentMusic(songIndex) {
    return startMusicInternal(songIndex, true, 0);
  }

  /* 進關 iris 逐幀呼叫（frame_3 intoBoxMusic）：pan 漂移 + 音量 -5/幀。
     原版反向判定讀的是未定義的 trackNpan 變數（疑永不反向）；
     此處依 D 清單精確改法以實際 pan 超出 ±100 反向，揭露差異。 */
  function intoBoxMusic() {
    var steps = [10, 20, 20, 30];
    for (var t = 0; t < 4; t++) {
      if (trackPan[t] < -100 || trackPan[t] > 100) panDir[t] *= -1;
      trackPan[t] += steps[t] * panDir[t];
    }
    if (enabled) musicVol = Math.max(0, musicVol - 0.05);
    applyTrackVolumes();
  }

  function endIntoBox() { // iris 結束：音量/pan 回復歌曲值
    musicVol = currentSongVol;
    trackPan = apartmentMode ? [75, 75, 75, 75] : [0, 0, 0, 0];
    applyTrackVolumes();
  }
  function stopMusic() {
    pausedSong = null; // D15-035：停音樂後 resume 不得復活（pauseMusic 內部保留）
    musicGen++;
    musicPlaying = false;
    pending = null;
    currentSongIndex = null;
    currentSegment = 0;
    apartmentMode = false;
    stopTrackEls();
    stopFX(); // D026：原版 stopMusic 連帶 stopFX（串流不在此列）
  }

  function pauseMusic() {
    if (currentSongIndex != null) {
      pausedSong = { index: currentSongIndex, segment: currentSegment,
                     apartment: apartmentMode };
    }
    var keep = pausedSong;
    stopMusic();
    pausedSong = keep;
  }
  function resumeMusic() {
    if (!pausedSong) return false;
    var p = pausedSong;
    return startMusicInternal(p.index, p.apartment, p.segment);
  }

  /* ---------- 開關（D024 靜音續播） ----------
     第二十輪（使用者指示「音效開關收到漢堡按鈕」）：畫面外獨立音效鈕
     移除，開關改在漢堡選單內（#btn-sound-menu，與生命無限/無敵並列）。
     狀態行為不變：預設開啟、不持久化，重開回復開啟。 */
  function syncSoundButton() {
    var btn = document.getElementById('btn-sound-menu');
    if (!btn) return;
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btn.classList.toggle('is-on', enabled);
    var state = btn.querySelector('.cheat-state');
    if (state) state.textContent = enabled ? '開' : '關';
  }

  function setEnabled(on) {
    on = !!on;
    if (on === enabled) { syncSoundButton(); return; }
    enabled = on;
    if (!enabled) {
      // 8 軌 setVolume(0) 續播：音樂段落與 FX/串流都不停、只靜音
      applyTrackVolumes();
      Object.keys(channelEls).forEach(function (ch) {
        if (channelEls[ch]) channelEls[ch].volume = 0;
      });
      Object.keys(sfxPools).forEach(function (name) {
        sfxPools[name].els.forEach(function (el) { el.volume = 0; });
      });
      if (streamEl) streamEl.volume = 0;
    } else {
      // 原版重開：Track 100（不分歌曲/apartment，原版 bug）、FX 50
      musicVol = 1;
      applyTrackVolumes();
      Object.keys(channelEls).forEach(function (ch) {
        // D15-031：原版 Track1 解靜音 100、其餘 FX 50
        if (channelEls[ch]) channelEls[ch].volume = ch === 'track1' ? 1.0 : 0.5;
      });
      Object.keys(sfxPools).forEach(function (name) {
        sfxPools[name].els.forEach(function (el) {
          if (!el.paused && !el.ended) el.volume = 0.5;
        });
      });
      if (streamEl && !streamEl.paused) {
        streamEl.volume = streamEl._plVol != null ? streamEl._plVol : 1;
      }
      if (pending && inited) {
        var p = pending;
        pending = null;
        startMusicInternal(p.index, p.apartment, currentSegment);
      }
    }
    syncSoundButton();
  }

  /* ---------- 初始化 ---------- */
  var COMMON_SFX = ['jump1', 'jump2', 'coin', 'paddlepull', 'paddleswing',
    'jumpland', 'hitenemy', 'getheart', 'getpepper', 'cheesed'];
  function init() {
    if (!inited) {
      inited = true;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC && !audioCtx) audioCtx = new AC();
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      } catch (e) {}
      try {
        var silent = new Audio(
          'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=');
        silent.volume = 0;
        safePlay(silent);
      } catch (e) {}
      // 背景預載常用 sfx（D159），不阻塞
      COMMON_SFX.forEach(function (name) { warm(resolveSrc(name)); });
    } else if (audioCtx && audioCtx.state === 'suspended') {
      try { audioCtx.resume(); } catch (e) {}
    }
    if (pending) {
      var p = pending;
      pending = null;
      startMusicInternal(p.index, p.apartment, currentSegment);
    }
    if (pendingStream) { var ps = pendingStream; pendingStream = null; playStream(ps[0], ps[1]); }
  }

  function wireSoundButton() {
    var btn = document.getElementById('btn-sound-menu');
    if (!btn || btn.dataset.plSoundWired) return;
    btn.dataset.plSoundWired = '1';
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      init();
      setEnabled(!enabled); // 音樂/FX/串流音量即時生效（D024 靜音續播）
      btn.blur();
    });
    syncSoundButton();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireSoundButton);
  } else {
    wireSoundButton();
  }

  var api = {
    init: init,
    play: play,
    stopFX: stopFX,
    stopAllSfx: stopFX,
    playStream: playStream,
    stopStream: stopStream,
    startMusic: startMusic,
    startApartmentMusic: startApartmentMusic,
    intoBoxMusic: intoBoxMusic,
    endIntoBox: endIntoBox,
    stopMusic: stopMusic,
    pauseMusic: pauseMusic,
    resumeMusic: resumeMusic,
    setEnabled: setEnabled,
    syncSoundButton: syncSoundButton,
    getState: function () {
      return {
        enabled: enabled, inited: inited,
        songIndex: currentSongIndex, segment: currentSegment,
        playing: musicPlaying, apartment: apartmentMode,
        musicVol: musicVol, trackPan: trackPan.slice(),
        panSupported: panSupported, stream: streamName
      };
    }
  };
  Object.defineProperty(api, 'enabled', {
    enumerable: true,
    get: function () { return enabled; }
  });
  window.PL_AUDIO = api;
})();
