/* 第六輪壓縮版解包器：data-pack.js 內嵌 gzip+base64 的二進位資料
   （tools/build_round6_pack.py 產生：字串表／通用資料／精靈幀差分／
   去重 bitmap 索引／漸層／形狀幾何／morph 階梯形幾何，數值與第五輪
   相同，座標 twips、矩陣 ×10000、opacity 千分比皆無損）。
   優先 DecompressionStream('gzip')；不支援的瀏覽器（舊 Safari）改用
   下方純 JS inflate 備援，file:// 雙擊不需 fetch 本地檔案。
   解包後依序載入 audio/engine/game，觸控佇列 PL_TOUCH_QUEUE 照舊。 */
(function () {
  "use strict";
  function showError(msg) {
    var loading = document.getElementById("loading");
    var err = document.getElementById("loading-error");
    if (loading) loading.style.display = "";
    if (err) {
      err.textContent = "載入失敗：" + msg + "。請確認檔案完整（解壓後再開啟），或重新整理頁面。";
      err.hidden = false;
    }
  }
  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  /* ---- 純 JS inflate（RFC1951）備援 ---- */
  function inflate(bytes, pos) {
    var bitBuf = 0, bitLen = 0;
    function bits(n) {
      while (bitLen < n) { bitBuf |= bytes[pos++] << bitLen; bitLen += 8; }
      var v = bitBuf & ((1 << n) - 1); bitBuf >>= n; bitLen -= n; return v;
    }
    function huff(lengths) {
      var max = 0, i;
      for (i = 0; i < lengths.length; i++) if (lengths[i] > max) max = lengths[i];
      var counts = new Array(max + 1).fill(0);
      for (i = 0; i < lengths.length; i++) if (lengths[i]) counts[lengths[i]]++;
      var offs = new Array(max + 1).fill(0);
      for (i = 1; i <= max; i++) offs[i] = offs[i - 1] + counts[i - 1];
      var symbols = new Array(lengths.length);
      for (i = 0; i < lengths.length; i++)
        if (lengths[i]) symbols[offs[lengths[i]]++] = i;
      return { counts: counts, symbols: symbols, max: max };
    }
    function decode(h) {
      var code = 0, first = 0, index = 0;
      for (var len = 1; len <= h.max; len++) {
        code |= bits(1);
        var count = h.counts[len] || 0;
        if (code - first < count) return h.symbols[index + (code - first)];
        index += count; first = (first + count) << 1; code <<= 1;
      }
      throw new Error("inflate: bad code");
    }
    var LEN_BASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
    var LEN_EXT  = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
    var DIST_BASE= [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
    var DIST_EXT = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
    var out = [];
    var last = 0;
    while (!last) {
      last = bits(1);
      var type = bits(2), i;
      if (type === 0) {
        bitBuf = 0; bitLen = 0;
        var len = bytes[pos] | (bytes[pos + 1] << 8); pos += 4;
        for (i = 0; i < len; i++) out.push(bytes[pos++]);
        continue;
      }
      var litH, distH;
      if (type === 1) {
        var ll = [], dd = [];
        for (i = 0; i < 288; i++) ll.push(i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8);
        for (i = 0; i < 32; i++) dd.push(5);
        litH = huff(ll); distH = huff(dd);
      } else if (type === 2) {
        var hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
        var order = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
        var cl = new Array(19).fill(0);
        for (i = 0; i < hclen; i++) cl[order[i]] = bits(3);
        var clH = huff(cl), lens = [];
        while (lens.length < hlit + hdist) {
          var s = decode(clH);
          if (s < 16) lens.push(s);
          else if (s === 16) {
            var rep = 3 + bits(2), prev = lens[lens.length - 1];
            while (rep--) lens.push(prev);
          } else if (s === 17) { var r17 = 3 + bits(3); while (r17--) lens.push(0); }
          else { var r18 = 11 + bits(7); while (r18--) lens.push(0); }
        }
        litH = huff(lens.slice(0, hlit));
        distH = huff(lens.slice(hlit));
      } else throw new Error("inflate: bad block type");
      for (;;) {
        var sym = decode(litH);
        if (sym < 256) out.push(sym);
        else if (sym === 256) break;
        else {
          var li = sym - 257;
          var length = LEN_BASE[li] + bits(LEN_EXT[li]);
          var ds = decode(distH);
          var dist = DIST_BASE[ds] + bits(DIST_EXT[ds]);
          var start = out.length - dist;
          for (i = 0; i < length; i++) out.push(out[start + i]);
        }
      }
    }
    return new Uint8Array(out);
  }
  function gunzipPure(bytes) {
    if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) throw new Error("bad gzip header");
    var flg = bytes[3], pos = 10;
    if (flg & 4) { var xlen = bytes[pos] | (bytes[pos + 1] << 8); pos += 2 + xlen; }
    if (flg & 8) { while (bytes[pos++]) {} }
    if (flg & 16) { while (bytes[pos++]) {} }
    if (flg & 2) pos += 2;
    return inflate(bytes, pos);
  }
  function gunzip(bytes) {
    if (typeof DecompressionStream === "function") {
      window.PL_UNPACK_MODE = "decompression-stream";
      var stream = new Blob([bytes]).stream()
        .pipeThrough(new DecompressionStream("gzip"));
      return new Response(stream).arrayBuffer()
        .then(function (buf) { return new Uint8Array(buf); })
        .catch(function () {
          window.PL_UNPACK_MODE = "pure-js-inflate";
          return gunzipPure(bytes);
        });
    }
    window.PL_UNPACK_MODE = "pure-js-inflate";
    return Promise.resolve().then(function () { return gunzipPure(bytes); });
  }

  /* ---- 二進位資料解碼（格式見 tools/build_round6_pack.py） ---- */
  var GENERIC = ["PL_LEVELS", "PL_TILES", "PL_ENEMIES", "PL_SYMBOLS",
                 "PL_SOUNDS", "PL_MUSIC", "PL_TEXTS", "PL_BUTTONS",
                 "PL_TEXT_RECORDS"];
  function decodePack(bytes, target) {
    var pos = 0;
    function u8() { return bytes[pos++]; }
    function varint() {
      var b = bytes[pos++];
      if (b < 0x80) return b;
      var v = b & 0x7f, shift = 7;
      do { b = bytes[pos++]; v += (b & 0x7f) * (1 << shift); shift += 7; }
      while (b & 0x80);
      return v;
    }
    function svarint() {
      var v = varint();
      return (v % 2) ? -(v + 1) / 2 : v / 2;
    }
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4c || bytes[2] !== 0x36)
      throw new Error("bad pack magic");
    pos = 4;
    var nStr = varint(), strings = [], td = new TextDecoder("utf-8");
    for (var i = 0; i < nStr; i++) {
      var slen = varint();
      strings.push(td.decode(bytes.subarray(pos, pos + slen)));
      pos += slen;
    }
    function generic() {
      var tag = u8(), n, j, out;
      if (tag === 0) return null;
      if (tag === 1) return false;
      if (tag === 2) return true;
      if (tag === 3) return svarint();
      if (tag === 4) return svarint() / 10000;
      if (tag === 5) return strings[varint()];
      if (tag === 6) {
        n = varint(); out = new Array(n);
        for (j = 0; j < n; j++) out[j] = generic();
        return out;
      }
      if (tag === 7) {
        n = varint(); out = {};
        for (j = 0; j < n; j++) out[strings[varint()]] = generic();
        return out;
      }
      if (tag === 8) {
        n = varint(); out = new Array(n);
        for (j = 0; j < n; j++) out[j] = bytes[pos++];
        return out;
      }
      if (tag === 9) {
        n = varint(); out = new Array(n);
        for (j = 0; j < n; j++) out[j] = svarint();
        return out;
      }
      throw new Error("bad generic tag " + tag);
    }
    GENERIC.forEach(function (name) { target[name] = generic(); });

    /* 精靈幀差分重建 */
    var sprites = {}, nSpr = varint(), prevId = 0;
    for (var si = 0; si < nSpr; si++) {
      var id = prevId + varint(); prevId = id;
      var nameIdx = varint();
      var fc = varint();
      var frames = [], state = {};
      for (var f = 0; f < fc; f++) {
        var nOps = varint(), prevDepth = 0;
        for (var oi = 0; oi < nOps; oi++) {
          var depth = prevDepth + svarint(); prevDepth = depth;
          if (u8() === 0) { delete state[depth]; continue; }
          var flags = u8();
          var old = state[depth];
          var it = old ? { d: depth, c: old.c, m: old.m.slice() }
                       : { d: depth, c: 0, m: [1, 0, 0, 1, 0, 0] };
          if (old) {
            if (old.n !== undefined) it.n = old.n;
            if (old.r !== undefined) it.r = old.r;
            if (old.cx !== undefined) it.cx = old.cx;
            if (old.k !== undefined) it.k = old.k;
          }
          if (flags & 1) it.c = varint();
          if (flags & 2) {
            it.m[0] = svarint() / 10000; it.m[1] = svarint() / 10000;
            it.m[2] = svarint() / 10000; it.m[3] = svarint() / 10000;
          }
          if (flags & 4) it.m[4] = (old ? old.m[4] : 0) + svarint();
          if (flags & 8) it.m[5] = (old ? old.m[5] : 0) + svarint();
          if (flags & 16) {
            var nv = varint();
            if (nv) it.n = strings[nv - 1]; else delete it.n;
          }
          if (flags & 32) {
            var rv = varint();
            if (rv) it.r = rv - 1; else delete it.r;
          }
          if (flags & 64) {
            if (u8()) {
              it.cx = [svarint(), svarint(), svarint(), svarint(),
                       svarint(), svarint(), svarint(), svarint()];
            } else delete it.cx;
          }
          if (flags & 128) {
            var kv = varint();
            if (kv) it.k = kv - 1; else delete it.k;
          }
          state[depth] = it;
        }
        frames.push(Object.keys(state).sort(function (a, b) { return a - b; })
          .map(function (d) { return state[d]; }));
      }
      sprites[id] = { name: nameIdx ? strings[nameIdx - 1] : null,
                      fc: fc, frames: frames };
    }
    target.PL_SPRITES = sprites;

    /* bitmap 索引 / 漸層 / 形狀幾何 / morph */
    var sheetCount = varint(), jpegCount = varint();
    var nBmp = varint(), bitmaps = [];
    for (i = 0; i < nBmp; i++) {
      var kind = u8(), a = varint(), b = 0, c = 0;
      if (kind === 0) { b = varint(); c = varint(); }
      bitmaps.push([kind, a, b, c, varint(), varint()]);
    }
    var nGrad = varint(), gradients = [];
    for (i = 0; i < nGrad; i++) {
      var gkind = u8();
      var gm = [svarint() / 10000, svarint() / 10000, svarint() / 10000,
                svarint() / 10000, svarint() / 1000, svarint() / 1000];
      var nStops = varint(), stops = [];
      for (var gi = 0; gi < nStops; gi++) {
        var off = varint();
        stops.push([off / 1000, u8(), u8(), u8(), varint() / 1000]);
      }
      gradients.push({ kind: gkind, m: gm, stops: stops });
    }
    function path() {
      var scale = u8() === 0 ? 20 : 1000;  // twips 或 milli-px -> px
      var n = varint(), out = [], cx = 0, cy = 0, sx = 0, sy = 0;
      for (var j = 0; j < n; j++) {
        var cmd = u8();
        if (cmd === 3) { out.push(3); cx = sx; cy = sy; continue; }
        if (cmd === 2) {
          var qx = cx + svarint(), qy = cy + svarint();
          var x2 = qx + svarint(), y2 = qy + svarint();
          out.push(2, qx / scale, qy / scale, x2 / scale, y2 / scale);
          cx = x2; cy = y2;
        } else {
          var x = cx + svarint(), y = cy + svarint();
          out.push(cmd, x / scale, y / scale);
          cx = x; cy = y;
          if (cmd === 0) { sx = x; sy = y; }
        }
      }
      return out;
    }
    function ops() {
      var n = varint(), out = [];
      for (var j = 0; j < n; j++) {
        var t = u8();
        if (t === 0) {
          var bmp = varint();
          var m = [svarint() / 10000, svarint() / 10000, svarint() / 10000,
                   svarint() / 10000, svarint() / 1000, svarint() / 1000];
          var smooth = u8();
          out.push([0, bmp, m, smooth, path()]);
        } else if (t === 1) {
          out.push([1, u8(), u8(), u8(), varint(), path()]);
        } else if (t === 2) {
          out.push([2, varint(), path()]);
        } else if (t === 3) {
          out.push([3, u8(), u8(), u8(), varint(), varint() / 1000, path()]);
        } else if (t === 4) {
          out.push([4, varint(), varint() / 1000, path()]);
        } else throw new Error("bad op " + t);
      }
      return out;
    }
    var nShapes = varint(), shapeOps = {}, shapeBounds = {};
    prevId = 0;
    for (i = 0; i < nShapes; i++) {
      var sid2 = prevId + varint(); prevId = sid2;
      shapeBounds[sid2] = ["svg", svarint() / 20, svarint() / 20,
                           svarint() / 20, svarint() / 20];
      shapeOps[sid2] = ops();
    }
    target.PL_SHAPES = shapeBounds;
    var nMorphSteps = varint(), morphSteps = [];
    for (i = 0; i < nMorphSteps; i++) morphSteps.push(ops());
    var nMorph = varint(), morph = {};
    for (i = 0; i < nMorph; i++) {
      var mid = varint(), nSteps = varint(), steps = [];
      for (var mi = 0; mi < nSteps; mi++) {
        steps.push([varint(), varint(), svarint() / 10000,
                    svarint() / 10000, svarint() / 10000, svarint() / 10000]);
      }
      morph[mid] = steps;
    }
    target.PL_MORPH = morph;
    target.PL_MORPH_SHEETS = 0;
    target.PL_GEO = { sheetCount: sheetCount, jpegCount: jpegCount,
                      bitmaps: bitmaps, gradients: gradients,
                      shapes: shapeOps, morphSteps: morphSteps };
    if (pos !== bytes.length)
      throw new Error("pack trailing bytes " + (bytes.length - pos));
    return target;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { decodePack: decodePack, gunzipPure: gunzipPure,
                       b64ToBytes: b64ToBytes };
    return;
  }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error(src)); };
      document.body.appendChild(s);
    });
  }
  window.PL_PACK_READY = gunzip(b64ToBytes(window.PL_PACK_B64 || ""))
    .then(function (bytes) { decodePack(bytes, window); })
    .then(function () { return loadScript("js/audio.js?v=20"); })
    .then(function () { return loadScript("js/engine.js?v=20"); })
    .then(function () { return loadScript("js/game.js?v=20"); })
    .catch(function (e) { showError(e && e.message ? e.message : String(e)); throw e; });
})();
