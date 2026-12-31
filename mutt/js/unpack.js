/* 貓狗大戰 v46 解包器（比照老爹披薩店歷險記 js/unpack.js）：
   data-pack.js 內嵌 gzip+base64（232 張 SVG 去重 216 張＋顯示清單＋
   軌跡，原文無損）。優先 DecompressionStream('gzip')；不支援的瀏覽器
   （舊 Safari）改用下方純 JS inflate 備援，file:// 雙擊不需 fetch。
   解包後建立 LocalAssets（SVG 以 Blob URL 供應，與舊 image/*.svg
   同一原文）、SVG_SPRITES、TRAJECTORIES，再依序載入 audio/game。 */
(function () {
  "use strict";
  function showError(msg) {
    var text = document.getElementById("loading-text");
    if (text) text.textContent = "載入失敗：" + msg + "。請確認檔案完整，或重新整理頁面。";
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
      window.MUTT_UNPACK_MODE = "decompression-stream";
      var stream = new Blob([bytes]).stream()
        .pipeThrough(new DecompressionStream("gzip"));
      return new Response(stream).arrayBuffer()
        .then(function (buf) { return new Uint8Array(buf); })
        .catch(function () {
          window.MUTT_UNPACK_MODE = "pure-js-inflate";
          return gunzipPure(bytes);
        });
    }
    window.MUTT_UNPACK_MODE = "pure-js-inflate";
    return Promise.resolve().then(function () { return gunzipPure(bytes); });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.onload = resolve;
      s.onerror = function () { reject(new Error(src + " 載入失敗")); };
      document.body.appendChild(s);
    });
  }
  gunzip(b64ToBytes(window.MUTT_DATA_PACK)).then(function (bytes) {
    var pack = JSON.parse(new TextDecoder("utf-8").decode(bytes));
    window.SVG_SPRITES = pack.sprites;
    window.TRAJECTORIES = pack.traj;
    var urls = {}, cache = {};
    function shapeUrl(id) {
      var key = pack.alias[String(id)] || String(id);
      if (!urls[key])
        urls[key] = URL.createObjectURL(
          new Blob([pack.shapes[key]], { type: "image/svg+xml" }));
      return urls[key];
    }
    window.LocalAssets = {
      url: function (path) {
        var m = path.match(/^shapes\/(.+)\.svg$/);
        return m ? shapeUrl(m[1]) : path.replace(/^sounds\//, "sound/");
      },
      shape: function (id) {
        if (!cache[id]) {
          cache[id] = new Image();
          cache[id].src = shapeUrl(id);
        }
        return cache[id];
      }
    };
    var imgs = document.querySelectorAll("img[data-shape]");
    for (var i = 0; i < imgs.length; i++)
      imgs[i].src = shapeUrl(imgs[i].getAttribute("data-shape"));
    return loadScript("js/audio.js?v=48")
      .then(function () { return loadScript("js/game.js?v=48"); });
  }).catch(function (e) { showError(e && e.message || e); });
})();
