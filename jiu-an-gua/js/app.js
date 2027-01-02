/* 《九安卦》現代版畫面層（第四輪：完全移除 DOS 畫面，使用者指定）。
   算法與資料由 core.js／co-data.js 提供，逐行對照原版 KWA.BAS，未改。
   卦盤文字位置沿用原版 LOCATE 行列座標換算成 SVG 座標；
   籤文直接顯示（使用者指定，不列印）。 */
(function () {
  "use strict";
  var panel = document.getElementById("panel");
  var state = new KWA.State();
  var screen = "menu";
  var cur = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function setScreen(name) { screen = name; document.body.dataset.screen = name; }

  // ---- 主選單 ----
  function showMenu() {
    setScreen("menu");
    panel.innerHTML =
      '<div class="menu-btns">' +
      '<button class="menu-btn" data-c="1"><span class="menu-icon">時</span>' +
      '<span><span class="menu-btn-t">時間</span>' +
      '<span class="menu-btn-s">輸入年齡、月日、時刻</span></span></button>' +
      '<button class="menu-btn" data-c="2"><span class="menu-icon">音</span>' +
      '<span><span class="menu-btn-t">大小音</span>' +
      '<span class="menu-btn-s">輸入小音、中音、大音</span></span></button>' +
      '<button class="menu-btn" data-c="3"><span class="menu-icon">數</span>' +
      '<span><span class="menu-btn-t">取六字數</span>' +
      '<span class="menu-btn-s">輸入三個一位數</span></span></button></div>';
    panel.querySelectorAll("[data-c]").forEach(function (b) {
      b.onclick = function () { startInput({1:"time",2:"sound",3:"six"}[b.dataset.c]); };
    });
  }

  // ---- 輸入 ----
  var MODES = {
    time:  { title: "時間",   labels: ["年齡", "月日", "時刻"],
             hints: ["例：39", "四位數，例：0420", "四位數，例：0700"], max: [3, 4, 4] },
    sound: { title: "大小音", labels: ["小音", "中音", "大音"],
             hints: ["兩位數，例：12", "兩位數，例：34", "兩位數，例：56"], max: [2, 2, 2] },
    six:   { title: "取六字數", labels: ["第一位數", "第二位數", "第三位數"],
             hints: ["一位數 0–9", "一位數 0–9", "一位數 0–9"], max: [1, 1, 1] }
  };
  function startInput(mode) {
    setScreen("input");
    cur = { mode: mode, step: 0, values: ["", "", ""] };
    drawPanelInput();
  }
  function drawPanelInput() {
    var m = MODES[cur.mode];
    var fields = m.labels.map(function (label, i) {
      return '<button type="button" class="num-field' + (i === cur.step ? " active" : "") +
        '" data-step="' + i + '" aria-label="' + esc(label) + '">' +
        '<span class="num-field-label">' + esc(label) + '</span>' +
        '<span class="num-field-value">' + (cur.values[i] || "—") + '</span>' +
        '<span class="num-field-hint">' + esc(m.hints[i]) + '</span></button>';
    }).join("");
    var keys = ["1","2","3","4","5","6","7","8","9","清除","0","刪除"].map(function (k) {
      return '<button type="button" class="key-btn" data-key="' + k + '">' + k + '</button>';
    }).join("");
    var wordBox = cur.mode === "six"
      ? '<div class="word-box"><input id="wordInput" maxlength="3" autocomplete="off" ' +
        'placeholder="或報三個字，自動算筆畫" aria-label="報三個字">' +
        '<div class="word-info" id="wordInfo">默想所問，隨心報三個字，取筆畫個位數</div></div>'
      : "";
    panel.innerHTML =
      '<div class="screen-title">' + esc(m.title) + '</div>' + wordBox +
      '<div class="num-fields">' + fields + '</div>' +
      '<div class="keypad" aria-label="數字鍵盤">' + keys + '</div>' +
      '<div class="field-row"><button class="big-btn primary" id="ok">開始計算</button>' +
      '<button class="big-btn" id="back">回主選單</button></div>' +
      '<p class="panel-note">點欄位可修改，填滿會自動跳下一欄。</p>';
    panel.querySelectorAll("[data-step]").forEach(function (b) {
      b.onclick = function () { cur.step = Number(b.dataset.step); drawPanelInput(); };
    });
    panel.querySelectorAll("[data-key]").forEach(function (b) {
      b.onclick = function () { pressKey(b.dataset.key); };
    });
    document.getElementById("ok").onclick = submitInput;
    var wi = document.getElementById("wordInput");
    if (wi) wi.oninput = function () { applyWords(wi.value); };
    document.getElementById("back").onclick = showMenu;
  }
  function strokeOf(ch) {
    var cp = ch.codePointAt(0);
    if (!window.KWA_STROKES || cp < 0x4E00 || cp >= 0xA000) return 0;
    return window.KWA_STROKES.charCodeAt(cp - 0x4E00) - 48;
  }
  function applyWords(text) {
    var chars = Array.from(text.trim()).slice(0, 3);
    var info = document.getElementById("wordInfo");
    if (!chars.length) { info.textContent = "默想所問，隨心報三個字，取筆畫個位數"; return; }
    var parts = chars.map(function (ch) {
      var st = strokeOf(ch);
      return st ? ch + " " + st + "畫→" + (st % 10) : ch + " 查無筆畫";
    });
    info.textContent = parts.join("　");
    if (chars.length === 3 && chars.every(function (ch) { return strokeOf(ch) > 0; })) {
      cur.values = chars.map(function (ch) { return String(strokeOf(ch) % 10); });
      cur.step = 2;
      panel.querySelectorAll(".num-field").forEach(function (f, i) {
        f.classList.toggle("active", i === cur.step);
        f.querySelector(".num-field-value").textContent = cur.values[i];
      });
    }
  }
  function pressKey(k) {
    if (navigator.vibrate) navigator.vibrate(8);
    var m = MODES[cur.mode], v = cur.values[cur.step];
    if (k === "刪除") cur.values[cur.step] = v.slice(0, -1);
    else if (k === "清除") cur.values[cur.step] = "";
    else if (v.length < m.max[cur.step]) {
      cur.values[cur.step] = v + k;
      if (cur.values[cur.step].length >= m.max[cur.step] && cur.step < 2) cur.step++;
    }
    drawPanelInput();
  }
  function submitInput() {
    if (cur.values[0] === "") { showMenu(); return; } // 照原版空輸入回主選單
    if (cur.values.some(function (v) { return v === ""; }) && cur.mode !== "six") {
      cur.step = cur.values.indexOf("");
      drawPanelInput();
      var note = panel.querySelector(".panel-note");
      if (note) note.textContent = "還有欄位沒填，請先填完三欄。";
      return;
    }
    var v = cur.values;
    if (cur.mode === "time") {
      var r = KWA.modeTimeT1(v[0], v[1], v[2]);
      showGua(r.T1, { mode: "time", x1: v[0], x2: r.x2, x3: r.x3 });
    } else if (cur.mode === "sound") {
      showGua(v[0] + v[1] + v[2], { mode: "sound", x1: v[0], x2: v[1], x3: v[2] });
    } else {
      showSix(KWA.modeSix(state, v[0], v[1], v[2]), v);
    }
  }

  // ---- 取六字數結果 ----
  function showSix(r, v) {
    setScreen("six");
    var digits = [v[0], v[1], v[2], r.R, r.S].map(function (d) {
      return "<span>" + esc(d) + "</span>";
    }).join("");
    panel.innerHTML =
      '<div class="screen-title">取六字數</div>' +
      '<div class="six-card"><div class="six-digits">' + digits + '</div>' +
      '<p class="panel-note" style="margin:0 0 10px">前三位是你輸入的，第四、第五位是算出來的</p>' +
      '<div class="six-lines">' + esc(r.lines.join("\n")) + '</div></div>' +
      '<div class="action-row"><button class="big-btn primary" id="cast">用第一組起盤</button>' +
      '<button class="big-btn" id="again">再算一次</button>' +
      '<button class="big-btn" id="copy">複製結果</button>' +
      '<button class="big-btn" id="back">回主選單</button></div>';
    document.getElementById("cast").onclick = function () {
      var seed = (r.lines[0] || "").replace(/\D/g, "").padStart(6, "0").slice(0, 6);
      showGua(seed, { mode: "sound", x1: seed.slice(0,2), x2: seed.slice(2,4), x3: seed.slice(4,6) });
    };
    document.getElementById("back").onclick = showMenu;
    document.getElementById("again").onclick = function () { startInput("six"); };
    document.getElementById("copy").onclick = function () {
      copyText("九安卦 取六字數 " + v.join("、") + " 第四位數" + r.R + " 第五位數" + r.S +
        "\n" + r.lines.join("\n"), this);
    };
  }

  // ---- 卦盤 SVG（位置沿用原版行列座標：x=欄*8、y=列*18）----
  function plateSvg(g) {
    function X(col) { return (col - 1) * 8 + 8; }
    function Y(row) { return (row - 1) * 18 + 9; }
    var s = '<svg class="plate" viewBox="0 18 462 400" role="img" aria-label="卦盤">';
    // 外八角與內八角（原版 ESC L 座標）
    var outer = KWA.LINES.slice(8, 16), inner = KWA.LINES.slice(0, 8), links = KWA.LINES.slice(16);
    function poly(lines, fill, stroke, w) {
      var pts = lines.map(function (L) { return L[0] + "," + L[1]; }).join(" ");
      return '<polygon points="' + pts + '" fill="' + fill + '" stroke="' + stroke +
        '" stroke-width="' + w + '" stroke-linejoin="round"/>';
    }
    s += poly(outer, "#fdf6e7", "#c9a86a", 3);
    links.forEach(function (L) {
      s += '<line x1="' + L[0] + '" y1="' + L[1] + '" x2="' + L[2] + '" y2="' + L[3] +
        '" stroke="#d8c49a" stroke-width="2"/>';
    });
    s += poly(inner, "#faf0da", "#b5543f", 2.5);
    function textAt(x, y, ch, size, fill) {
      return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + size +
        '" fill="' + fill + '" font-weight="bold" text-anchor="middle" ' +
        'dominant-baseline="central">' + esc(ch) + "</text>";
    }
    var CX = 231, CY = 208;
    function polar(deg, rx, ry) {
      var a = deg * Math.PI / 180;
      return [CX + rx * Math.cos(a), CY + ry * Math.sin(a)];
    }
    // 干支 12 組合併成一組標籤，依原方位排在八角外，不重疊
    for (var i = 0; i < 12; i++) {
      var mx = (X(g.stems[i].col) + X(g.branches[i].col)) / 2 - CX;
      var my = (Y(g.stems[i].row) + Y(g.branches[i].row)) / 2 - CY;
      var deg = Math.atan2(my, mx) * 180 / Math.PI;
      var pt = polar(deg, 188, 172);
      s += textAt(pt[0], pt[1], g.stems[i].ch + g.branches[i].ch, 24, "#8a6f4d");
    }
    // 八卦依原方位排內圈
    g.chars8.forEach(function (c) {
      var deg = Math.atan2(Y(c.row) - CY, X(c.col) - CX) * 180 / Math.PI;
      var pt = polar(deg, 72, 68);
      s += textAt(pt[0], pt[1], c.ch, 31, "#8a5a3b");
    });
    // 九字：中央＋八方位扇區中央
    var nineDeg = { 4: -90, 5: -45, 6: 0, 7: 45, 8: 90, 1: 135, 2: 180, 3: -135 };
    g.chars27.forEach(function (c, idx) {
      if (idx === 0) { s += textAt(CX, CY - 12, c.ch, 42, "#a03d2a"); return; }
      var pt = polar(nineDeg[idx], 118, 110);
      s += textAt(pt[0], pt[1], c.ch, 41, "#5a3d2b");
    });
    // 中央兩組干支放中央字下方一行
    s += textAt(CX, CY + 28, g.stems[12].ch + g.branches[12].ch + " " +
      g.stems[13].ch + g.branches[13].ch, 17, "#8a6f4d");
    return s + "</svg>";
  }

  // ---- 卦盤＋籤文 ----
  function showGua(T1, header) {
    setScreen("gua");
    var g = KWA.gua(state, T1, window.KWA_CO);
    var head;
    if (header.mode === "time") {
      head = '<div class="meta">年齡 ' + esc(header.x1) + '　月日 ' + esc(header.x2) +
        '　時刻 ' + esc(header.x3) + '</div>';
    } else {
      head = '<div class="meta sound-row"><span>小音 ' + esc(header.x1) + '</span>' +
        '<span>中音 ' + esc(header.x2) + '</span><span>大音 ' + esc(header.x3) + '</span></div>';
    }
    var verses = g.fortunes.map(function (f) {
      var lines = f.text.split(/[．.]/).filter(function (t) { return t.trim(); })
        .map(esc).join("．");
      return '<div class="verse"><span class="verse-no">第' + f.no + '籤</span>' +
        '<div class="verse-lines">' + lines + '</div></div>';
    }).join("");
    var missing = g.fortunes.length < 4
      ? '<p class="panel-note">本組籤號 ' + g.fortuneNos.join("、") +
        ' 有重複，原版亦只印得出 ' + g.fortunes.length + ' 首，照原樣顯示。</p>' : "";
    var bottom = g.bottom.map(function (b) {
      return "<span>" + esc(b.text.trim()) + "</span>";
    }).join("");
    panel.innerHTML =
      '<div class="plate-card" id="plateCard">' + plateSvg(g) +
      '<div class="bottom-nums">' + bottom + '</div></div>' +
      '<div class="fortune">' + head +
      '<div class="t1">' + esc(T1) + '</div><hr class="sep"><div class="verses">' + verses + '</div></div>' + missing +
      '<div class="action-row"><button class="big-btn primary" id="again">再算一次</button>' +
      '<button class="big-btn" id="zoom">放大卦盤</button>' +
      '<button class="big-btn" id="copy">複製籤文</button>' +
      '<button class="big-btn" id="back">回主選單</button></div>';
    document.getElementById("back").onclick = showMenu;
    document.getElementById("again").onclick = function () { startInput(header.mode); };
    document.getElementById("zoom").onclick = zoomPlate;
    document.getElementById("copy").onclick = function () {
      copyText("九安卦 " + T1 + "\n" + g.fortunes.map(function (f) {
        return "第" + f.no + "籤 " + f.text;
      }).join("\n"), this);
    };
  }

  function copyText(text, btn) {
    function done() {
      if (btn) { var t = btn.textContent; btn.textContent = "已複製";
        setTimeout(function () { btn.textContent = t; }, 1500); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
  }
  function zoomPlate() {
    var ov = document.createElement("div");
    ov.className = "zoom-overlay";
    ov.innerHTML = '<div class="zoom-box"></div>' +
      '<div class="zoom-bar"><button class="big-btn" id="zoomToggle">放大 200%</button>' +
      '<button class="big-btn primary" id="zoomClose">關閉</button></div>';
    var box = ov.querySelector(".zoom-box");
    box.appendChild(document.getElementById("plateCard").cloneNode(true));
    document.body.appendChild(ov);
    ov.querySelector("#zoomClose").onclick = function () { ov.remove(); };
    ov.querySelector("#zoomToggle").onclick = function () {
      var big = box.classList.toggle("big");
      this.textContent = big ? "縮回 100%" : "放大 200%";
    };
  }

  document.addEventListener("keydown", function (e) {
    if (screen === "input") {
      if (/^[0-9]$/.test(e.key)) pressKey(e.key);
      else if (e.key === "Backspace") { e.preventDefault(); pressKey("刪除"); }
      else if (e.key === "Enter") submitInput();
    } else if (screen === "menu" && ["1","2","3"].indexOf(e.key) >= 0) {
      startInput({1:"time",2:"sound",3:"six"}[e.key]);
    }
  });
  showMenu();
})();
