/* 老爹披薩店歷險記 HTML5 重製 — 精靈渲染引擎
   素材為原版 SWF 提取的形狀 SVG/圖片與精靈幀放置清單（靜態反編譯證據）。
   矩陣 [a,b,c,d,tx,ty]，tx/ty 為 twips；canvas setTransform(a,b,c,d,tx/20,ty/20)。

   第四輪修正（evidence/round4/D_音效渲染觸控.md）：
   - D001/D002/D005/D006/D157：atlas preload 改 onload→img.decode() 完成才
     計數/onDone（手機關卡首幀全黑根因）；onerror/decode 失敗不計成功，
     停在 loading 並顯示失敗檔名（preload 第三參數 onError 可接手）。
   - D118/D119/D138：遮罩貼回保留主 ctx clip（clip 不受 setTransform 影響，
     貼回在 save/restore 內完成）；遮罩項 cx alpha 套入遮罩；hide 遮罩項時
     整組不裁切直接畫。
   - D123/D158：cxform 在 file:// 下 getImageData 污染拋錯時，改 composite
     近似（multiply/lighter/difference + destination-in 還原 alpha，
     不透明像素精確、半透明邊緣近似），不再退回未調色版。
   - D125：morph 依放置 ratio 選階梯形（PL_MORPH，tools/build_round4_data.py
     預渲染 atlas_morph*.png，preload 一併 decode）。
   - D127/D128/D129：按鈕四態（PL_BUTTONS up/over/down/hit，含共用 record）；
     opts.buttonState 可指定（字串或 function(name,id,depth)->state），
     未指定時引擎以 hit 區做 pointer hover/down 自動切換。
   - D131：深度順序支援 PL_ENGINE.drawInDepthOrder(ctx, [{depth, draw}...])。
   - D135：靜態文字多 record 逐段繪（PL_TEXT_RECORDS，x/y offset/字級/顏色）。
   - D134：tick 未推進不重繪（按鈕 hover 等以 PL_ENGINE.requestDraw() 強制）。
   - D153：鍵盤失焦/切背景清 down/edge，不卡鍵。
   - D163：離屏池上限回收。
   - A190/C139：自訂鍵引擎支援（localStorage PapaLouieControls，
     PL_INPUT.setCustomKeys/getCustomKeys/resetCustomKeys）。
   第六輪壓縮版（A）：形狀不再用 2x 光柵 atlas，改 SWF 式去重 bitmap
     （原生尺寸 WebP lossless 圖集＋原 JPEG）＋形狀幾何 ops（clip/path/
     漸層/描邊，tools/build_round6_pack.py），runtime 以 LRU 離屏快取
     （上限 16M px＝64MB）重建形狀後 drawImage，快取解析度同舊 atlas
     （小圖 2 倍、大圖 1 倍）；morph 階梯形同樣以幾何重建。 */
(function () {
  "use strict";
  var loaded = 0, total = 0, loadDone = false, loadFailed = [];
  var tick = 0;         // 全域 24Hz 邏輯幀計數
  var forceDraw = true;

  function decodeImg(img, src, onOk, onFail) {
    var settled = false;
    function ok() { if (!settled) { settled = true; onOk(); } }
    function fail() { if (!settled) { settled = true; onFail(src); } }
    img.onload = function () {
      if (img.decode) {
        // onload 只代表下載完成；2048 atlas 未 decode 時 drawImage 畫空白
        // （手機黑畫面根因），必須等 decode() 完成才算載入。
        img.decode().then(ok, fail);
      } else ok();
    };
    img.onerror = fail;
    img.src = src;
  }

  /* 第六輪：去重 bitmap 圖集（bmp<N>.webp）與原 JPEG（bmp_j<N>.jpg） */
  var sheetImages = [], sheetDecoded = [];
  var jpegImages = [], jpegDecoded = [];

  function showLoadFailure(failed) {
    var loading = document.getElementById("loading");
    var err = document.getElementById("loading-error");
    if (loading) loading.style.display = "";
    if (err) {
      err.textContent = "載入失敗：" + failed.join("、") +
        "。請確認檔案完整（解壓後再開啟），或重新整理頁面。";
      err.hidden = false;
    }
  }

  /* preload(onProgress(done,total), onDone, onError(failedSrcs))
     進度以 decode 完成計；任一 atlas 失敗不呼叫 onDone（停在 loading）。 */
  function preload(onProgress, onDone, onError) {
    var geo = window.PL_GEO || {};
    loaded = 0; loadDone = false; loadFailed = [];
    var jobs = [];
    for (var i = 0; i < (geo.sheetCount || 0); i++)
      jobs.push(["image/bmp" + i + ".webp", "sheet", i]);
    for (var m = 0; m < (geo.jpegCount || 0); m++)
      jobs.push(["image/bmp_j" + m + ".jpg", "jpeg", m]);
    total = jobs.length;
    if (!total) { loadDone = true; onDone && onDone(); return; }
    var settledJobs = 0;
    function finish() {
      if (loadFailed.length) {
        if (onError) onError(loadFailed.slice());
        else showLoadFailure(loadFailed);
        return;
      }
      loadDone = true;
      if (onDone) onDone();
    }
    jobs.forEach(function (job) {
      var img = new Image();
      if (job[1] === "sheet") sheetImages[job[2]] = img;
      else jpegImages[job[2]] = img;
      decodeImg(img, job[0], function () {
        if (job[1] === "sheet") sheetDecoded[job[2]] = true;
        else jpegDecoded[job[2]] = true;
        loaded++; settledJobs++;
        if (onProgress) onProgress(loaded, total);
        if (settledJobs >= total) finish();
      }, function (src) {
        loadFailed.push(src);
        settledJobs++;
        if (onProgress) onProgress(loaded, total);
        if (settledJobs >= total) finish();
      });
    });
  }

  /* ---- 第六輪形狀幾何重建（ops 格式見 js/unpack.js decodePack） ---- */
  function path2dOf(op, idx) {
    var p = op[idx];
    if (typeof p !== "object" || Array.isArray(p)) {
      var path = new Path2D();
      for (var i = 0; i < p.length;) {
        var cmd = p[i++];
        if (cmd === 0) path.moveTo(p[i++], p[i++]);
        else if (cmd === 1) path.lineTo(p[i++], p[i++]);
        else if (cmd === 2) path.quadraticCurveTo(p[i++], p[i++], p[i++], p[i++]);
        else path.closePath();
      }
      op[idx] = path;
      return path;
    }
    return p;
  }
  function rgbaStr(r, g, b, permille) {
    return "rgba(" + r + "," + g + "," + b + "," + (permille / 1000) + ")";
  }
  function gradientOf(ctx, grad) {
    // SWF 漸層空間 -819.2..819.2 px，gradientTransform 以 ctx 變換套用：
    // 先把 ctx 換成 base*gradMatrix、路徑以反矩陣換回，見 drawOps。
    var g = grad.kind === 0
      ? ctx.createLinearGradient(-819.2, 0, 819.2, 0)
      : ctx.createRadialGradient(0, 0, 0, 0, 0, 819.2);
    grad.stops.forEach(function (st) {
      g.addColorStop(Math.max(0, Math.min(1, st[0])),
                     rgbaStr(st[1], st[2], st[3], Math.round(st[4] * 1000)));
    });
    return g;
  }
  function fillGradientPath(ctx, grad, path, strokeWidth) {
    var m = grad.m;
    var det = m[0] * m[3] - m[1] * m[2];
    ctx.save();
    if (det && typeof DOMMatrix === "function") {
      var base = ctx.getTransform();
      var gm = new DOMMatrix([m[0], m[1], m[2], m[3], m[4], m[5]]);
      ctx.setTransform(base.multiply(gm));
      var inv = new Path2D();
      inv.addPath(path, gm.inverse());
      ctx.fillStyle = gradientOf(ctx, grad);
      if (strokeWidth == null) ctx.fill(inv, "evenodd");
      else { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = strokeWidth;
             ctx.stroke(inv); }
    } else {
      // 無 DOMMatrix 的舊瀏覽器近似：漸層端點直接變換（相似變換時精確）
      ctx.fillStyle = gradientOf(ctx, grad);
      if (strokeWidth == null) ctx.fill(path, "evenodd");
      else { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = strokeWidth;
             ctx.stroke(path); }
    }
    ctx.restore();
  }
  function drawOps(ctx, ops) {
    var geo = window.PL_GEO;
    for (var i = 0; i < ops.length; i++) {
      var op = ops[i], t = op[0];
      if (t === 0) {  // bitmap fill：clip 路徑裁切後以矩陣貼 bitmap
        var bmp = geo.bitmaps[op[1]];
        var img = bmp[0] === 0 ? sheetImages[bmp[1]] : jpegImages[bmp[1]];
        var decoded = bmp[0] === 0 ? sheetDecoded[bmp[1]]
                                   : jpegDecoded[bmp[1]];
        if (!img || !decoded) continue;
        ctx.save();
        ctx.clip(path2dOf(op, 4), "evenodd");
        var m = op[2];
        ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
        ctx.imageSmoothingEnabled = !!op[3];  // smooth 旗標（原 SVG pixelated）
        if (bmp[0] === 0)
          ctx.drawImage(img, bmp[2], bmp[3], bmp[4], bmp[5],
                        0, 0, bmp[4], bmp[5]);
        else
          ctx.drawImage(img, 0, 0, bmp[4], bmp[5]);
        ctx.restore();
      } else if (t === 1) {
        ctx.fillStyle = rgbaStr(op[1], op[2], op[3], op[4]);
        ctx.fill(path2dOf(op, 5), "evenodd");
      } else if (t === 2) {
        fillGradientPath(ctx, geo.gradients[op[1]], path2dOf(op, 2), null);
      } else if (t === 3) {
        ctx.strokeStyle = rgbaStr(op[1], op[2], op[3], op[4]);
        ctx.lineWidth = op[5];
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.stroke(path2dOf(op, 6));
      } else if (t === 4) {
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        fillGradientPath(ctx, geo.gradients[op[1]], path2dOf(op, 3), op[2]);
      }
    }
  }
  /* LRU 離屏快取：形狀以舊 atlas 解析度（小圖 2 倍、大圖 1 倍）重建一次，
     之後 drawImage；總像素上限 16M（64MB），超過淘汰最久未用者。 */
  var shapeCache = {}, cachePixels = 0, cacheClock = 0;
  var CACHE_MAX_PIXELS = 16 * 1024 * 1024;
  /* 第十五輪 D15-014/015/020 高解析：形狀光柵倍率依顯示 scale×DPR
     （game.js syncLayout 以 backing/邏輯寬傳入），clamp 1..4；
     單支上限 8M px、總快取維持 16M px，key 含倍率。 */
  var renderScale = 2;
  function setRenderScale(s) {
    var v = Math.max(1, Math.min(4, Math.ceil(s || 1)));
    renderScale = v;
  }
  var cacheHits = 0, cacheMisses = 0, cacheEvictions = 0;
  function drawGeoCached(ctx, key, ops, xmin, ymin, w, h) {
    if (!(w > 0) || !(h > 0)) return;
    key = key + "@" + renderScale;
    var entry = shapeCache[key];
    if (entry) {
      cacheHits++;
      entry.used = ++cacheClock;
      ctx.drawImage(entry.c, xmin, ymin, w, h);
      return;
    }
    cacheMisses++;
    var scale = renderScale;
    while (scale > 1 && w * scale * h * scale > 8 * 1024 * 1024) scale--;
    var rw = Math.max(1, Math.ceil(w * scale));
    var rh = Math.max(1, Math.ceil(h * scale));
    if (rw * rh > 8 * 1024 * 1024) {  // 巨型形狀不進快取，直接繪
      drawOps(ctx, ops);
      return;
    }
    var c = document.createElement("canvas");
    c.width = rw; c.height = rh;
    var x = c.getContext("2d");
    x.setTransform(scale, 0, 0, scale, -xmin * scale, -ymin * scale);
    drawOps(x, ops);
    entry = { c: c, pixels: rw * rh, used: ++cacheClock };
    shapeCache[key] = entry;
    cachePixels += entry.pixels;
    while (cachePixels > CACHE_MAX_PIXELS) {
      var lruKey = null, lruUsed = Infinity;
      for (var k in shapeCache) {
        if (k !== key && shapeCache[k].used < lruUsed) {
          lruUsed = shapeCache[k].used; lruKey = k;
        }
      }
      if (!lruKey) break;
      cachePixels -= shapeCache[lruKey].pixels;
      shapeCache[lruKey].c.width = shapeCache[lruKey].c.height = 0;
      delete shapeCache[lruKey];
      cacheEvictions++;
    }
    ctx.drawImage(c, xmin, ymin, w, h);
  }

  /* 繪製 character（sprite 遞迴 / button 四態 / morph 階梯形 / shape / text）
     frame: 1-based 幀（sprite 用）
     opts: {alpha, ratio（morph）, childFrame(name,id,depth)->frame|null,
            childFrameMap:{name或id:frame}, hide(name,id,depth)->bool,
            text(id)->string|null, clipPlay:bool,
            buttonState:"up"|"over"|"down"|function(name,id,depth)->state}
     子精靈預設：clipPlay 時依 (tick % fc)+1 播放，否則停第 1 幀；
     childFrame/childFrameMap 可覆寫（gotoAndStop 等效，A042/A064 由
     game.js 依主角狀態回傳內層幀）。
     PlaceObject 遮罩（it.k=clipDepth）與顏色變換（it.cx=cxform）照 SWF 語意。 */
  var offPool = [];
  function acquireOff(w, h) {
    for (var i = 0; i < offPool.length; i++) {
      if (!offPool[i].busy) {
        var o = offPool[i];
        if (o.c.width !== w) o.c.width = w;
        if (o.c.height !== h) o.c.height = h;
        o.busy = true;
        o.x.setTransform(1, 0, 0, 1, 0, 0);
        o.x.globalAlpha = 1;
        o.x.globalCompositeOperation = "source-over";
        o.x.clearRect(0, 0, w, h);
        return o;
      }
    }
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var entry = { c: c, x: c.getContext("2d"), busy: true };
    offPool.push(entry);
    return entry;
  }
  function releaseOff(o) {
    o.busy = false;
    // 離屏池上限：閒置超過 8 張釋放（D163）
    var idle = offPool.filter(function (e) { return !e.busy; });
    while (idle.length > 8) {
      var drop = idle.pop();
      drop.c.width = drop.c.height = 0;
      offPool.splice(offPool.indexOf(drop), 1);
    }
  }

  var boundsCache = {};
  function charBounds(id, guard) {
    if (boundsCache[id]) return boundsCache[id];
    guard = guard || 0;
    var out = null;
    function union(b) {
      if (!b) return;
      if (!out) out = b.slice();
      else {
        out[0] = Math.min(out[0], b[0]); out[1] = Math.min(out[1], b[1]);
        out[2] = Math.max(out[2], b[2]); out[3] = Math.max(out[3], b[3]);
      }
    }
    var btn = (window.PL_BUTTONS || {})[id];
    var spr = (window.PL_SPRITES || {})[id];
    if (btn && guard <= 10) {
      boundsCache[id] = [-2000, -2000, 2000, 2000];
      out = null;
      ["up", "over", "down", "hit"].forEach(function (state) {
        (btn[state] || []).forEach(function (rec) {
          var b = charBounds(rec[1], guard + 1);
          var m = rec[2] || [1, 0, 0, 1, 0, 0];
          [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].forEach(function (pt) {
            var x = m[0] * pt[0] + m[2] * pt[1] + m[4] / 20;
            var y = m[1] * pt[0] + m[3] * pt[1] + m[5] / 20;
            union([x, y, x, y]);
          });
        });
      });
    } else if (spr && guard <= 10) {
      boundsCache[id] = [-2000, -2000, 2000, 2000]; // 防遞迴環，先放寬鬆值
      out = null;
      spr.frames.forEach(function (list) {
        list.forEach(function (it) {
          var b = charBounds(it.c, guard + 1);
          if (!b) return;
          var m = it.m || [1, 0, 0, 1, 0, 0];
          [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].forEach(function (pt) {
            var x = m[0] * pt[0] + m[2] * pt[1] + m[4] / 20;
            var y = m[1] * pt[0] + m[3] * pt[1] + m[5] / 20;
            union([x, y, x, y]);
          });
        });
      });
    } else {
      var morph = (window.PL_MORPH || {})[id];
      if (morph && morph.length) {
        morph.forEach(function (s) { union([s[2], s[3], s[2] + s[4], s[3] + s[5]]); });
      } else {
        var sh = (window.PL_SHAPES || {})[id];
        if (sh) out = [sh[1], sh[2], sh[1] + sh[3], sh[2] + sh[4]];
        else {
          var tx = (window.PL_TEXTS || {})[id];
          if (tx && tx.bounds) out = [tx.bounds[0] / 20, tx.bounds[2] / 20,
            tx.bounds[1] / 20, tx.bounds[3] / 20];
        }
      }
    }
    if (!out) out = [-100, -100, 100, 100];
    out = [Math.max(-1600, out[0]), Math.max(-1600, out[1]),
           Math.min(1600, out[2]), Math.min(1600, out[3])];
    boundsCache[id] = out;
    return out;
  }
  function deviceRect(ctx, id) {
    var b = charBounds(id), t = ctx.getTransform();
    var xs = [], ys = [];
    [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].forEach(function (pt) {
      xs.push(t.a * pt[0] + t.c * pt[1] + t.e);
      ys.push(t.b * pt[0] + t.d * pt[1] + t.f);
    });
    var x0 = Math.max(0, Math.floor(Math.min.apply(null, xs)) - 2);
    var y0 = Math.max(0, Math.floor(Math.min.apply(null, ys)) - 2);
    var x1 = Math.min(ctx.canvas.width, Math.ceil(Math.max.apply(null, xs)) + 2);
    var y1 = Math.min(ctx.canvas.height, Math.ceil(Math.max.apply(null, ys)) + 2);
    return (x1 > x0 && y1 > y0) ? [x0, y0, x1 - x0, y1 - y0] : null;
  }

  function childFrameOf(it, opts) {
    var child = (window.PL_SPRITES || {})[it.c];
    if (!child) return 1;
    if (opts.childFrame) {
      var v = opts.childFrame(it.n, it.c, it.d);
      if (v) return v;
    }
    if (opts.childFrameMap) {
      var mv = opts.childFrameMap[it.n] != null ? opts.childFrameMap[it.n]
        : opts.childFrameMap[it.c];
      if (mv) return mv;
    }
    return opts.clipPlay ? (tick % child.fc) + 1 : 1;
  }

  /* ---- 按鈕 pointer 狀態（hit 區命中，D127） ---- */
  var buttonHits = {}; // key -> {canvas,x0,y0,x1,y1,seen,state}
  function registerButtonHit(ctx, id, btn) {
    var rect = null;
    (btn.hit && btn.hit.length ? btn.hit : btn.up || []).forEach(function (rec) {
      var b = charBounds(rec[1]);
      var m = rec[2] || [1, 0, 0, 1, 0, 0];
      var t = ctx.getTransform();
      [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].forEach(function (pt) {
        var lx = m[0] * pt[0] + m[2] * pt[1] + m[4] / 20;
        var ly = m[1] * pt[0] + m[3] * pt[1] + m[5] / 20;
        var dx = t.a * lx + t.c * ly + t.e;
        var dy = t.b * lx + t.d * ly + t.f;
        if (!rect) rect = [dx, dy, dx, dy];
        else {
          rect[0] = Math.min(rect[0], dx); rect[1] = Math.min(rect[1], dy);
          rect[2] = Math.max(rect[2], dx); rect[3] = Math.max(rect[3], dy);
        }
      });
    });
    if (!rect || rect[2] - rect[0] < 2 || rect[3] - rect[1] < 2) return null;
    var key = id + "@" + Math.round(rect[0]) + "," + Math.round(rect[1]) +
      "," + Math.round(rect[2]) + "," + Math.round(rect[3]);
    var entry = buttonHits[key] ||
      (buttonHits[key] = { state: "up" });
    entry.canvas = ctx.canvas;
    entry.x0 = rect[0]; entry.y0 = rect[1];
    entry.x1 = rect[2]; entry.y1 = rect[3];
    entry.seen = performance.now();
    return entry;
  }
  function updateButtonPointer(e, pressed) {
    var now = performance.now(), changed = false;
    Object.keys(buttonHits).forEach(function (key) {
      var h = buttonHits[key];
      if (now - h.seen > 600 || !h.canvas) {
        if (h.state !== "up") { h.state = "up"; changed = true; }
        return;
      }
      var r = h.canvas.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width * h.canvas.width;
      var y = (e.clientY - r.top) / r.height * h.canvas.height;
      var inside = x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1;
      var next = inside ? (pressed ? "down" : "over") : "up";
      if (next !== h.state) { h.state = next; changed = true; }
    });
    if (changed) forceDraw = true;
  }
  window.addEventListener("pointermove", function (e) {
    updateButtonPointer(e, e.buttons > 0);
  });
  window.addEventListener("pointerdown", function (e) {
    updateButtonPointer(e, true);
  });
  window.addEventListener("pointerup", function (e) {
    updateButtonPointer(e, false);
  });
  window.addEventListener("pointercancel", function (e) {
    updateButtonPointer(e, false);
  });

  /* cxform composite 近似（file:// 污染無法 getImageData 時）：
     out = in*mult + add。不透明像素精確；每步以 destination-in 原圖
     還原 alpha，半透明邊緣為近似（揭露）。 */
  var canvasTainted = false;
  function applyCxComposite(off, rect, cx) {
    var ox = off.x;
    var mask = acquireOff(off.c.width, off.c.height);
    mask.x.setTransform(1, 0, 0, 1, 0, 0);
    mask.x.globalAlpha = 1;
    mask.x.globalCompositeOperation = "source-over";
    mask.x.drawImage(off.c, rect[0], rect[1], rect[2], rect[3],
                     rect[0], rect[1], rect[2], rect[3]);
    function blend(op, style) {
      ox.setTransform(1, 0, 0, 1, 0, 0);
      ox.globalAlpha = 1;
      ox.globalCompositeOperation = op;
      ox.fillStyle = style;
      ox.fillRect(rect[0], rect[1], rect[2], rect[3]);
      ox.globalCompositeOperation = "destination-in";
      ox.drawImage(mask.c, rect[0], rect[1], rect[2], rect[3],
                   rect[0], rect[1], rect[2], rect[3]);
    }
    var mr = Math.min(255, Math.round(cx[0] / 256 * 255));
    var mg = Math.min(255, Math.round(cx[1] / 256 * 255));
    var mb = Math.min(255, Math.round(cx[2] / 256 * 255));
    if (mr < 255 || mg < 255 || mb < 255)
      blend("multiply", "rgb(" + mr + "," + mg + "," + mb + ")");
    var ar = Math.max(0, cx[4]), ag = Math.max(0, cx[5]), ab = Math.max(0, cx[6]);
    if (ar || ag || ab) blend("lighter", "rgb(" + ar + "," + ag + "," + ab + ")");
    var nr = Math.max(0, -cx[4]), ng = Math.max(0, -cx[5]), nb = Math.max(0, -cx[6]);
    if (nr || ng || nb) {
      // 反色 → lighter 加 |add|（溢出 clamp 即下限 0）→ 反色回來 = in-|add|
      blend("difference", "rgb(255,255,255)");
      blend("lighter", "rgb(" + nr + "," + ng + "," + nb + ")");
      blend("difference", "rgb(255,255,255)");
    }
    if (cx[7]) { // alpha add：lighter 白色以 alpha=cx[7]/255 疊加後還原形狀
      ox.setTransform(1, 0, 0, 1, 0, 0);
      ox.globalCompositeOperation = "lighter";
      ox.globalAlpha = Math.max(0, Math.min(1, cx[7] / 255));
      ox.fillStyle = "#ffffff";
      ox.fillRect(rect[0], rect[1], rect[2], rect[3]);
      ox.globalAlpha = 1;
      ox.globalCompositeOperation = "destination-in";
      ox.drawImage(mask.c, rect[0], rect[1], rect[2], rect[3],
                   rect[0], rect[1], rect[2], rect[3]);
    }
    if (cx[3] !== 256) { // alpha mult
      ox.setTransform(1, 0, 0, 1, 0, 0);
      ox.globalCompositeOperation = "destination-in";
      ox.globalAlpha = Math.max(0, Math.min(1, cx[3] / 256));
      ox.drawImage(mask.c, rect[0], rect[1], rect[2], rect[3],
                   rect[0], rect[1], rect[2], rect[3]);
      ox.globalAlpha = 1;
    }
    ox.globalCompositeOperation = "source-over";
    releaseOff(mask);
  }

  /* 繪單一 display list 項目（含 matrix 與 cxform） */
  function drawEntry(ctx, it, opts, depthGuard) {
    var cx = it.cx;
    if (cx && cx[3] === 0 && !cx[7]) return; // alpha mult 0 且無 add：完全透明
    ctx.save();
    var m = it.m || [1, 0, 0, 1, 0, 0];
    ctx.transform(m[0], m[1], m[2], m[3], m[4] / 20, m[5] / 20);
    var cf = childFrameOf(it, opts);
    var rgbCx = cx && (cx[0] !== 256 || cx[1] !== 256 || cx[2] !== 256 ||
                       cx[4] || cx[5] || cx[6] || cx[7]);
    if (!rgbCx) {
      if (cx) ctx.globalAlpha *= Math.max(0, Math.min(1, cx[3] / 256));
      drawCharInner(ctx, it.c, cf, opts, depthGuard + 1, it.r, it);
      ctx.restore();
      return;
    }
    // RGB cxform：離屏繪子樹後套 mult/add（範圍限縮在邊界內）
    var rect = deviceRect(ctx, it.c);
    if (!rect) { ctx.restore(); return; }
    var off = acquireOff(ctx.canvas.width, ctx.canvas.height);
    var ox = off.x;
    ox.setTransform(ctx.getTransform());
    ox.globalAlpha = ctx.globalAlpha; // 祖先 alpha 在離屏先套，貼回時不再重複
    drawCharInner(ox, it.c, cf, opts, depthGuard + 1, it.r, it);
    var done = false;
    if (!canvasTainted) {
      try {
        var img = ox.getImageData(rect[0], rect[1], rect[2], rect[3]);
        var d = img.data;
        var mr = cx[0] / 256, mg = cx[1] / 256, mb = cx[2] / 256, ma = cx[3] / 256;
        for (var i = 0; i < d.length; i += 4) {
          if (!d[i + 3] && !cx[7]) continue;
          d[i] = d[i] * mr + cx[4];
          d[i + 1] = d[i + 1] * mg + cx[5];
          d[i + 2] = d[i + 2] * mb + cx[6];
          d[i + 3] = d[i + 3] * ma + cx[7];
        }
        ox.setTransform(1, 0, 0, 1, 0, 0);
        ox.putImageData(img, rect[0], rect[1]);
        done = true;
      } catch (e) {
        canvasTainted = true; // file:// 污染：之後走 composite 近似
      }
    }
    if (!done) applyCxComposite(off, rect, cx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    // 主 ctx clip 在 save/restore 內保留，貼回仍受上層 clip 限制（D118）
    ctx.drawImage(off.c, rect[0], rect[1], rect[2], rect[3],
                  rect[0], rect[1], rect[2], rect[3]);
    releaseOff(off);
    ctx.restore();
  }

  function drawButton(ctx, id, btn, opts, depthGuard, placeIt) {
    var state = null;
    if (typeof opts.buttonState === "function")
      state = opts.buttonState(placeIt && placeIt.n, id, placeIt && placeIt.d);
    else if (typeof opts.buttonState === "string") state = opts.buttonState;
    var hitEntry = registerButtonHit(ctx, id, btn);
    if (!state) state = hitEntry ? hitEntry.state : "up";
    if (state !== "up" && state !== "over" && state !== "down") state = "up";
    var recs = btn[state];
    if (!recs || !recs.length) recs = btn.up || [];
    recs.forEach(function (rec) {
      var it = { d: rec[0], c: rec[1], m: rec[2], cx: rec[3] };
      if (opts.hide && opts.hide(null, it.c, it.d)) return;
      drawEntry(ctx, it, opts, depthGuard);
    });
  }

  function drawMorph(ctx, id, steps, ratio) {
    var r = ratio == null ? 0 : ratio;
    var best = steps[0], bestDiff = Math.abs(steps[0][0] - r);
    for (var i = 1; i < steps.length; i++) {
      var diff = Math.abs(steps[i][0] - r);
      if (diff < bestDiff) { best = steps[i]; bestDiff = diff; }
    }
    var ops = window.PL_GEO.morphSteps[best[1]];
    if (ops) drawGeoCached(ctx, "m" + best[1], ops,
                           best[2], best[3], best[4], best[5]);
  }

  function drawText(ctx, id, tx, opts) {
    var override = opts.text ? opts.text(id) : null;
    var records = (window.PL_TEXT_RECORDS || {})[id];
    ctx.save();
    ctx.textAlign = "left";
    if (records && records.length &&
        (override == null || String(override) === String(tx.text || ""))) {
      // 多 record 逐段繪（D135）：相對 offset/字級/顏色照原版，
      // 字型仍系統字近似（原版字型 glyph 未向量化，揭露）。
      var bx = tx.bounds ? tx.bounds[0] / 20 : 0;
      var by = tx.bounds ? tx.bounds[2] / 20 : 0;
      var minX = Math.min.apply(null, records.map(function (r) { return r[0]; }));
      var first = records[0];
      var baseBaseline = by + (first[2] / 20) * 0.85;
      records.forEach(function (rec) {
        var size = (rec[2] || 240) / 20;
        var c = rec[3] || [0, 0, 0, 255];
        ctx.font = "bold " + size + "px 'Microsoft JhengHei','PingFang TC',sans-serif";
        ctx.fillStyle = "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (c[3] / 255) + ")";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(String(rec[4] || ""),
                     bx + (rec[0] - minX) / 20,
                     baseBaseline + (rec[1] - first[1]) / 20);
      });
      ctx.restore();
      return;
    }
    var s = override != null ? override : tx.text;
    if (s) s = String(s).replace(/<[^>]*>/g, ""); // EditText HTML 標籤不顯示
    if (s) {
      var size2 = (tx.size || 240) / 20;
      ctx.font = "bold " + size2 + "px 'Microsoft JhengHei','PingFang TC',sans-serif";
      var c2 = tx.color || [0, 0, 0, 255];
      ctx.fillStyle = "rgba(" + c2[0] + "," + c2[1] + "," + c2[2] + "," + (c2[3] / 255) + ")";
      ctx.textAlign = tx.align === 2 ? "right" : tx.align === 1 ? "center" : "left";
      ctx.textBaseline = "top";
      var bx2 = tx.bounds ? tx.bounds[0] / 20 : 0;
      var by2 = tx.bounds ? tx.bounds[2] / 20 : 0;
      var bw = tx.bounds ? (tx.bounds[1] - tx.bounds[0]) / 20 : 0;
      var x = tx.align === 2 ? bx2 + bw : tx.align === 1 ? bx2 + bw / 2 : bx2;
      String(s).split("\n").forEach(function (line, li) {
        ctx.fillText(line, x, by2 + li * size2 * 1.15);
      });
    }
    ctx.restore();
  }

  function drawCharInner(ctx, id, frame, opts, depthGuard, ratio, placeIt) {
    if (depthGuard > 12) return;
    var btn = (window.PL_BUTTONS || {})[id];
    if (btn) { drawButton(ctx, id, btn, opts, depthGuard, placeIt); return; }
    var spr = (window.PL_SPRITES || {})[id];
    if (spr) {
      var f = Math.max(1, Math.min(spr.fc, frame || 1));
      var list = spr.frames[f - 1] || [];
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (opts.hide && opts.hide(it.n, it.c, it.d)) continue;
        if (it.k && it.k > it.d) {
          // 遮罩：其後 depth<=k 的項目繪到離屏，再以遮罩 alpha 裁切。
          // 勿關遮罩（與手機黑畫面無關，D003）。
          var group = [];
          var j = i + 1;
          for (; j < list.length && list[j].d <= it.k; j++) {
            if (!(opts.hide && opts.hide(list[j].n, list[j].c, list[j].d)))
              group.push(list[j]);
          }
          // hide 遮罩項已在迴圈開頭 continue 跳過，group 項目隨後逐一
          // 不裁切直接畫（D138 語意）。
          var off = acquireOff(ctx.canvas.width, ctx.canvas.height);
          var ox = off.x;
          ox.setTransform(ctx.getTransform());
          ox.globalAlpha = ctx.globalAlpha;
          group.forEach(function (g) { drawEntry(ox, g, opts, depthGuard); });
          var mask = acquireOff(ctx.canvas.width, ctx.canvas.height);
          var mx = mask.x;
          mx.setTransform(ctx.getTransform());
          // 遮罩cx alpha 套入（D119）；RGB 不影響 destination-in
          mx.globalAlpha = it.cx
            ? Math.max(0, Math.min(1, it.cx[3] / 256)) : 1;
          var mm = it.m || [1, 0, 0, 1, 0, 0];
          mx.transform(mm[0], mm[1], mm[2], mm[3], mm[4] / 20, mm[5] / 20);
          drawCharInner(mx, it.c, childFrameOf(it, opts), opts,
                        depthGuard + 1, it.r, it);
          ox.setTransform(1, 0, 0, 1, 0, 0);
          ox.globalAlpha = 1;
          ox.globalCompositeOperation = "destination-in";
          ox.drawImage(mask.c, 0, 0);
          releaseOff(mask);
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1;
          // clip 屬 ctx 狀態、setTransform 不清除，貼回仍受主 clip 限制
          ctx.drawImage(off.c, 0, 0);
          ctx.restore();
          releaseOff(off);
          i = j - 1;
          continue;
        }
        drawEntry(ctx, it, opts, depthGuard);
      }
      return;
    }
    var morph = (window.PL_MORPH || {})[id];
    if (morph && morph.length) { drawMorph(ctx, id, morph, ratio); return; }
    var sh = (window.PL_SHAPES || {})[id];
    if (sh) {
      var ops = window.PL_GEO.shapes[id];
      if (ops) drawGeoCached(ctx, "s" + id, ops, sh[1], sh[2], sh[3], sh[4]);
      return;
    }
    var tx = (window.PL_TEXTS || {})[id];
    if (tx) drawText(ctx, id, tx, opts);
  }

  function drawChar(ctx, id, frame, opts) {
    opts = opts || {};
    if (opts.alpha != null && opts.alpha !== 1) {
      ctx.save();
      ctx.globalAlpha *= Math.max(0, Math.min(1, opts.alpha));
      drawCharInner(ctx, id, frame, opts, 0, opts.ratio, null);
      ctx.restore();
    } else {
      drawCharInner(ctx, id, frame, opts, 0, opts.ratio, null);
    }
  }

  /* 深度順序繪製（D131）：entries = [{depth|d, draw|fn(ctx)}...]，
     依 depth 小→大穩定排序後逐一呼叫；game.js 場景分層用
     （sign/bush 負 depth、goal 510001、bullet 510500、items 511001、
      moving 512001、enemy 519001、pmonster 520001、boxes 570000、
      sarge 590000、char 600000、foreground 700000）。 */
  function drawInDepthOrder(ctx, entries) {
    entries.map(function (e, i) { return [e, i]; })
      .sort(function (a, b) {
        var da = a[0].depth != null ? a[0].depth : a[0].d || 0;
        var db = b[0].depth != null ? b[0].depth : b[0].d || 0;
        return da - db || a[1] - b[1];
      })
      .forEach(function (pair) {
        var fn = pair[0].draw || pair[0].fn;
        if (fn) fn(ctx);
      });
  }

  /* 輸入：鍵盤（可自訂）+ 觸控，短按佇列（pressedEdge 不丟鍵） */
  var KEY_ACTIONS = ["left", "right", "up", "down", "jump",
                     "swing", "throw", "bonus", "pause"];
  var DISABLED_KEY_CODES = [8, 9, 19, 20, 27, 144, 145,
    112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123];
  // 預設鍵位（原版 frame_5:6493-6512）：方向 37-40、jump Space32/C67、
  // swing Z90/W87/Y89、throw X88、bonus B66、pause Enter13
  var DEFAULT_KEYS = {
    left: [37], right: [39], up: [38], down: [40],
    jump: [32, 67], swing: [90, 87, 89], throw: [88], bonus: [66],
    pause: [13]
  };
  var customKeys = null;
  try {
    var stored = localStorage.getItem("PapaLouieControls");
    if (stored) customKeys = JSON.parse(stored);
  } catch (e) { /* file:// 某些瀏覽器 localStorage 不可用，忽略 */ }

  function actionForEvent(e) {
    for (var i = 0; i < KEY_ACTIONS.length; i++) {
      var action = KEY_ACTIONS[i];
      var binds = customKeys && customKeys[action] != null
        ? [].concat(customKeys[action]) : DEFAULT_KEYS[action];
      for (var j = 0; j < binds.length; j++) {
        var b = binds[j];
        if (typeof b === "number" && e.keyCode === b) return action;
        if (typeof b === "string" && (e.code === b || e.key === b)) return action;
      }
    }
    return null;
  }

  var down = {}, edge = {}, touchDown = {}, touchSources = {}; // 來源分流（D12-098）
  /* 第十五輪 A15-078：原版選單/公寓固定鍵碼（detectSelectKeys 13/32/
     37/38/39/40）不隨改鍵；原始鍵碼狀態獨立追蹤，觸控追加另查。 */
  var fixedDownSet = {}, fixedEdge = {};
  // 第十三輪 A13-021/022：同動作雙鍵逐實體鍵計數（原版 Key.isDown 逐鍵 OR），
  // 放開一鍵、另一鍵仍按住不誤釋放；edge 只在 0→1 時 +1。
  function downCount(k) { return down[k] ? Object.keys(down[k]).length : 0; }
  function setKey(k, pressed, phys) {
    var set = down[k] || (down[k] = {});
    var was = Object.keys(set).length > 0 || !!touchDown[k];
    if (pressed) set[phys || k] = true; else delete set[phys || k];
    var now = Object.keys(set).length > 0 || !!touchDown[k];
    if (pressed && now && !was) edge[k] = (edge[k] || 0) + 1; // 計數佇列防同幀雙擊塌陷
    if (window.PL_AUDIO) PL_AUDIO.init();
  }
  window.addEventListener("keydown", function (e) {
    if (!fixedDownSet[e.keyCode]) fixedEdge[e.keyCode] = (fixedEdge[e.keyCode] || 0) + 1;
    fixedDownSet[e.keyCode] = true;
    var k = actionForEvent(e);
    if (k) { setKey(k, true, e.code || ("kc" + e.keyCode)); e.preventDefault(); }
    if (window.PL_GAME && PL_GAME.onKey) PL_GAME.onKey(e.key, true);
  });
  window.addEventListener("keyup", function (e) {
    delete fixedDownSet[e.keyCode];
    var k = actionForEvent(e);
    if (k) { setKey(k, false, e.code || ("kc" + e.keyCode)); e.preventDefault(); }
    if (window.PL_GAME && PL_GAME.onKey) PL_GAME.onKey(e.key, false);
  });
  function clearAllKeys() {
    down = {}; edge = {}; touchDown = {}; touchSources = {};
    fixedDownSet = {}; fixedEdge = {};
    Object.keys(buttonHits).forEach(function (key) {
      buttonHits[key].state = "up";
    });
    forceDraw = true;
  }
  window.addEventListener("blur", clearAllKeys);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) clearAllKeys();
  });

  window.PL_INPUT = {
    isDown: function (k) { return downCount(k) > 0 || !!touchDown[k]; },
    isTouchDown: function (k) { return !!touchDown[k]; },
    fixedDown: function (code) { return !!fixedDownSet[code]; },
    fixedPressed: function (code) {
      if (fixedEdge[code] > 0) { fixedEdge[code]--; return true; } return false;
    },
    pressed: function (k) { if (edge[k] > 0) { edge[k]--; return true; } return false; },
    peekEdge: function (k) { return edge[k] > 0; },
    clearEdges: function () { edge = {}; fixedEdge = {}; },
    clearAll: clearAllKeys,
    setTouch: function (k, pressed, source) {
      var src = source || "touch";
      var set = touchSources[k] || (touchSources[k] = {});
      var was = Object.keys(set).length > 0;
      if (pressed) set[src] = true; else delete set[src];
      var now = Object.keys(set).length > 0;
      if (now && !was && downCount(k) === 0) edge[k] = (edge[k] || 0) + 1;
      touchDown[k] = now;
      if (window.PL_AUDIO) PL_AUDIO.init();
      if (window.PL_GAME && PL_GAME.onTouchKey) PL_GAME.onTouchKey(k, pressed);
    },
    /* 自訂鍵（A190/C139）：map = {action: keyCode|[keyCode...]|code字串}，
       存 localStorage PapaLouieControls；傳 null 回復預設。 */
    setCustomKeys: function (map) {
      customKeys = map || null;
      try {
        if (customKeys) localStorage.setItem("PapaLouieControls", JSON.stringify(customKeys));
        else localStorage.removeItem("PapaLouieControls");
      } catch (e) {}
      clearAllKeys();
    },
    getCustomKeys: function () { return customKeys; },
    resetCustomKeys: function () { PL_INPUT.setCustomKeys(null); },
    KEY_ACTIONS: KEY_ACTIONS,
    DISABLED_KEY_CODES: DISABLED_KEY_CODES,
    DEFAULT_KEYS: DEFAULT_KEYS
  };
  if (window.PL_TOUCH_QUEUE) {
    window.PL_TOUCH_QUEUE.forEach(function (q) { PL_INPUT.setTouch(q[0], q[1]); });
    window.PL_TOUCH_QUEUE = [];
  }

  /* 固定 24Hz 邏輯 + rAF 繪製（原版 24fps）；tick 未推進不重繪（D134） */
  function startLoop(stepFn, drawFn) {
    var acc = 0, last = performance.now();
    function raf(now) {
      acc += now - last; last = now;
      var stepMs = 1000 / 24, n = 0;
      while (acc >= stepMs && n < 5) { tick++; stepFn(tick); acc -= stepMs; n++; }
      if (acc > stepMs * 5) acc = 0;
      if (n > 0 || forceDraw) { drawFn(tick); forceDraw = false; }
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
  }

  window.PL_ENGINE = {
    setRenderScale: setRenderScale,
    getRenderScale: function () { return renderScale; },
    preload: preload,
    drawChar: drawChar,
    drawInDepthOrder: drawInDepthOrder,
    startLoop: startLoop,
    requestDraw: function () { forceDraw = true; },
    getTick: function () { return tick; },
    isLoaded: function () { return loadDone; },
    loadCounts: function () { return [loaded, total]; },
    loadFailed: function () { return loadFailed.slice(); },
    _cacheStats: function () {
      return { entries: Object.keys(shapeCache).length,
               pixels: cachePixels, bytes: cachePixels * 4,
               maxPixels: CACHE_MAX_PIXELS, hits: cacheHits,
               misses: cacheMisses, evictions: cacheEvictions };
    }
  };
})();
