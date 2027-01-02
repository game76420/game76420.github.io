/* 《九安卦》KWA.BAS 逐行對照核心邏輯。
   BASIC 語意：變數預設單精度（Math.fround 模擬 24-bit 尾數）、CDBL 為單精度值
   widen 至雙精度、STR$ 正數前導空白、VAL 忽略字串內空白、MID$/LEFT$/RIGHT$ 1-based。
   行號註解對照 KWA.BAS。原版 exe 只靜態分析、未執行。 */
(function (global) {
  "use strict";
  var f32 = Math.fround;

  function VAL(s) {
    if (s === null || s === undefined) return 0;
    var t = String(s).replace(/[ \t]/g, ""); // GW-BASIC VAL 忽略空白
    var m = /^[+-]?(\d+\.?\d*|\.\d+)([eEdD][+-]?\d+)?/.exec(t);
    if (!m) return 0;
    return f32(parseFloat(m[0].replace(/[dD]/, "e")));
  }
  function fmtSig(x, sig) {
    if (x === 0) return "0";
    var sign = x < 0 ? "-" : "", ax = Math.abs(x);
    var s = ax.toExponential(sig - 1), parts = s.split("e");
    var exp = parseInt(parts[1], 10);
    var digits = parts[0].replace(".", "").replace(/0+$/, "") || "0";
    var hi = sig > 7 ? 15 : 6;
    if (exp >= -2 && exp <= hi) {
      var out;
      if (exp >= 0) {
        out = digits.length <= exp + 1
          ? digits + "0".repeat(exp + 1 - digits.length)
          : digits.slice(0, exp + 1) + "." + digits.slice(exp + 1);
      } else {
        out = "0." + "0".repeat(-exp - 1) + digits;
      }
      return sign + out;
    }
    var m2 = digits[0] + (digits.length > 1 ? "." + digits.slice(1) : "");
    return sign + m2 + "E" + (exp >= 0 ? "+" : "-") + String(Math.abs(exp)).padStart(2, "0");
  }
  function STRsingle(x) {
    var body = fmtSig(f32(x), 7);
    return (body[0] === "-" ? "" : " ") + body;
  }
  function STRdouble(x) {
    x = Number(x);
    var body = (x === Math.trunc(x) && Math.abs(x) < 1e16) ? String(Math.trunc(x)) : fmtSig(x, 16);
    return (body[0] === "-" ? "" : " ") + body;
  }
  function MID(s, start, len) {
    s = String(s);
    if (start > s.length) return "";
    if (start < 1) { // GW-BASIC 會錯誤；夾住避免當機（報告明標）
      if (len !== undefined) { len = len + start - 1; if (len <= 0) return ""; }
      start = 1;
    }
    return len === undefined ? s.slice(start - 1) : s.slice(start - 1, start - 1 + len);
  }
  function LEFT(s, n) { return String(s).slice(0, Math.max(0, n)); }
  function RIGHT(s, n) { return n > 0 ? String(s).slice(-n) : ""; }
  function INT(x) { return Math.floor(x); }

  // DATA 1680-1760
  var EE = [263,425,601,49,702,402,99,404,801,259];                        // 1680
  var H27 = "佛龍景天鳳善覺刀凶人魚山木火兵水虎風魂魑鐵石魎煞魅魍地".split(""); // 1690
  var A27 = [[11,29],[17,18],[12,13],[7,18],[5,29],[7,40],[12,45],[17,40],[19,29]]; // 1700
  var H8 = "乾坎艮震巽離坤兌".split("");                                     // 1710
  var P8 = [[15,22],[12,19],[9,22],[8,29],[9,36],[12,39],[15,36],[16,29]]; // 1720
  var H10 = "甲乙丙丁戊己庚辛壬癸".split("");                                // 1730
  var T1C = [[21,16],[18,8],[13,4],[5,6],[2,16],[1,29],[2,42],[5,52],[11,56],[18,50],[21,42],[22,29],[13,31],[14,31]]; // 1740
  var H12 = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戍","亥"];   // 1750「戍」照原樣
  var T2C = [[22,16],[19,6],[13,2],[6,8],[3,16],[2,29],[3,42],[6,50],[11,54],[19,52],[22,42],[23,29],[13,27],[14,27]]; // 1760
  var LINES = [ // 2020-2270 ESC L 內框/外框/連線
    [211,256,181,226],[181,226,181,185],[181,185,211,155],[211,155,255,155],
    [255,155,284,184],[284,184,284,227],[284,227,255,256],[255,256,211,256],
    [161,361,76,276],[76,276,76,141],[76,141,161,56],[161,56,301,56],
    [301,56,386,141],[386,141,386,276],[386,276,301,361],[301,361,161,361],
    [211,256,161,361],[181,226,76,276],[181,185,76,141],[211,155,161,56],
    [255,155,301,56],[284,184,386,141],[284,227,386,276],[255,256,301,361]];

  function State() { this.reset(); }
  State.prototype.reset = function () { // 1560 CLEAR:RUN
    this.E = new Array(21).fill(0);     // E(1..17)
    this.Tarr = new Array(16).fill(""); // T$(2..15)
    this.A = this.B = this.C = 0;
  };

  function chain1580(st) { // 1580-1660，呼叫前 st.Tarr[2]=T2$
    var P = 1, I = 3;
    while (I <= 15) {
      var Tstr = STRdouble(f32(VAL(st.Tarr[I - 1]) * f32(st.E[P]))); // 1610
      if (P > 15) break;
      if (VAL(Tstr) === 0) { P++; continue; }                        // 1620
      st.Tarr[I] = MID(Tstr, 2, 9);                                  // 1630
      P++; I++;
    }
    return st.Tarr.slice(2, 16).join("");                             // 1650
  }

  function modeSix(st, uStr, vStr, wStr) { // 160-340 取六字數
    var U = VAL(uStr), V = VAL(vStr), W = VAL(wStr);
    var R = VAL(RIGHT(STRsingle(f32(U + V)), 1));                    // 180
    var S = VAL(RIGHT(STRsingle(f32(W + U)), 1));                    // 190
    var Us = STRsingle(U), Vs = STRsingle(V), Ws = STRsingle(W),
        Rs = STRsingle(R), Ss = STRsingle(S);                        // 210
    if (W === 0) { st.A = VAL(Us+Vs+Ws+Rs); st.B = VAL(Vs+Ws+Rs+Ss); st.C = VAL(Ws+Rs+Ss+Us); }        // 220
    if (W===1||W===4||W===7) { st.A = VAL(Ws+Rs+Us+Vs); st.B = VAL(Rs+Us+Vs+Ss); st.C = VAL(Us+Vs+Ss+Ws); } // 230
    if (W===2||W===5||W===8) { st.A = VAL(Ss+Vs+Us+Rs); st.B = VAL(Vs+Us+Rs+Ss); st.C = VAL(Us+Rs+Ss+Ws); } // 240
    if (W===3||W===6||W===9) { st.A = VAL(Vs+Ws+Rs+Ss); st.B = VAL(Us+Ws+Ss+Rs); st.C = VAL(Ss+Us+Vs+Rs); } // 250
    var Tstr = STRdouble(f32(f32(st.A * st.B) * st.C));              // 260
    var raw = STRdouble(f32(VAL(MID(Tstr,2,5)) * VAL(MID(Tstr,7,5)))); // 270
    var T2str = MID(raw, 2, raw.length);                             // 280
    var L = T2str.length;
    for (var I = 1; I <= L; I++) st.E[I] = VAL(MID(T2str, L + 1 - I, 1)); // 290
    st.Tarr[2] = T2str;
    chain1580(st);                                                   // 300
    var L2 = INT(Tstr.length / 6), lines = [];                       // 310-320
    for (var i = 0; i < L2; i++) lines.push(MID(Tstr, 1 + 6 * i, 6));
    return { U:U, V:V, W:W, R:R, S:S, A:st.A, B:st.B, C:st.C, T:Tstr, T2:T2str, lines:lines };
  }

  function modeTimeT1(x1, x2, x3) { // 410-440
    if (x2.length < 4) x2 = "0" + x2;
    if (x3.length < 4) x3 = "0" + x3;
    var s = f32(f32(f32(VAL(LEFT(x2,2)) + VAL(RIGHT(x2,2))) + VAL(LEFT(x3,2))) + VAL(RIGHT(x3,2)));
    var T2 = f32(f32(s * VAL(x1)) * f32(48332));                     // 430 48332!
    return { T1: MID(STRdouble(T2), 2, 6), x2: x2, x3: x3 };         // 440
  }

  function gua(st, T1, co) { // 610-1550；co=[[號,文],...] 檔案順序
    var SMs = LEFT(T1,2), MDs = MID(T1,3,2), LAs = RIGHT(T1,2);       // 620-640
    var SM = VAL(SMs) || 1, MD = VAL(MDs) || 1, LA = VAL(LAs) || 1;
    var S1 = LEFT(T1,1), S2 = MID(T1,2,1), S3 = MID(T1,3,1), S4 = MID(T1,4,1); // 650
    var E = st.E;
    E[1]=VAL(S2); E[2]=VAL(S4); E[3]=VAL(S1); E[4]=VAL(S3);          // 660
    E[5]=VAL(S2+S4); E[6]=VAL(S1+S3);                                // 670
    E[7]=VAL(SMs); E[8]=VAL(MDs);                                    // 680
    E[9]=VAL(S2+S3); E[10]=VAL(S1+S4);                               // 690
    E[11]=VAL(S3+S1+S2+S4); E[12]=VAL(S1+S2+S4+S3); E[13]=VAL(S2+S4+S3+S1); // 700-720
    var Ev = EE[VAL(LEFT(LAs,1))], Fv = EE[VAL(RIGHT(LAs,1))];       // 740-750 EE(數字+1)
    var prod = SM;
    [MD, LA, Ev, Fv].forEach(function (v) { prod = f32(prod * f32(v)); }); // 760
    st.Tarr[2] = MID(STRdouble(prod), 2, 9);
    var Tstr = LEFT(chain1580(st), 21);                              // 770-780
    var T8 = LEFT(RIGHT(Tstr,3),1);                                  // 790
    if (T8 === "9") T8 = "1";                                        // 800
    if (T8 === "0") T8 = "8";                                        // 810
    var T9 = RIGHT(Tstr,2), Tstr18 = LEFT(Tstr,18);                  // 820-830
    var Iarr = [];
    for (var i = 0; i < 9; i++) {                                    // 840-890
      var P = VAL(MID(Tstr18, 1 + 2 * i, 2));
      if (i + 1 === 5) P += 3;
      if (i + 1 === 9) P += 25;
      P = P - INT(P / 27) * 27;
      if (P === 0) P = 27;
      Iarr.push(P);
    }
    var G = new Array(15).fill(0);
    for (var gi = 1; gi <= 14; gi++) {                               // 910-990
      var g;
      if (gi === 1) g = VAL(T9);
      else if (gi === 4 || gi === 11) g = G[gi-1] + 2;
      else if (gi === 13) g = G[gi-1] + 4;
      else g = G[gi-1] + 3;
      g = g - INT(g / 60) * 60;
      if (g === 0) g = 60;
      G[gi] = g;
    }
    function stem(n) { return (n - INT(n/10)*10) || 10; }            // 1010
    function branch(n) { return (n - INT(n/12)*12) || 12; }          // 1020
    var chars27 = Iarr.map(function (p, idx) {
      return { ch: H27[p-1], row: A27[idx][0], col: A27[idx][1] }; }); // 1080
    var chars8 = [], K = VAL(T8);                                    // 1110
    for (var k = 0; k < 8; k++) {
      chars8.push({ ch: H8[k], row: P8[K-1][0], col: P8[K-1][1] });
      K++; if (K > 8) K = 1;
    }
    var stems = [], branches = [];
    for (var t = 1; t <= 14; t++) {
      stems.push({ ch: H10[stem(G[t])-1], row: T1C[t-1][0], col: T1C[t-1][1] });       // 1150
      branches.push({ ch: H12[branch(G[t])-1], row: T2C[t-1][0], col: T2C[t-1][1] });  // 1180
    }
    var T1val = VAL(T1);                                             // 1200
    st.Tarr[2] = MID(STRdouble(f32(T1val * f32(87785))), 2, 9);      // 1210 87785!
    var Tb = LEFT(chain1580(st), 26);                                // 1220
    var bottom = [];
    for (var b = 0; b < 13; b++) {                                   // 1230-1270
      var bp = VAL(MID(Tb, 1 + 2 * b, 2));
      bp = bp - INT(bp / 20) * 20;
      if (bp === 0) bp = 20;
      var Ps = STRsingle(bp);
      if (Ps.length === 2) Ps = " 0" + RIGHT(Ps, 1);
      bottom.push({ text: Ps, row: 24, col: (b + 1) * 4 });
    }
    var A_ = 2173709;                                                // 1330 A# 雙精度
    var T2s = MID(STRdouble(T1val * A_), 2, 9);                      // 1340
    var T3 = VAL(RIGHT(STRdouble(MD * A_), 2) + "00");              // 1350
    var T4 = VAL(RIGHT(STRdouble(LA * A_), 4));                      // 1360
    var T5s = RIGHT(STRsingle(f32(T3 + T4)), 3);                     // 1370
    var T6 = T2s + T5s, Gq = [], H = 0;                              // 1380
    for (var q = 1; q <= 4; q++) {                                   // 1395-1425
      var gq = VAL(MID(T6, q + H, 3));
      gq = gq - INT(gq / 384) * 384;
      if (gq === 0) gq = 384;
      Gq.push(gq); H += 2;
    }
    for (var si = 0; si < 3; si++)                                   // 1430-1455 排序
      for (var sj = si + 1; sj < 4; sj++)
        if (Gq[si] > Gq[sj]) { var tmp = Gq[si]; Gq[si] = Gq[sj]; Gq[sj] = tmp; }
    var ptr = 0, fortunes = [];                                      // 1470-1530 循序讀 CO 不回捲
    for (var fi = 0; fi < Gq.length; fi++) {
      var found = null;
      while (ptr < co.length) {
        var entry = co[ptr++];
        if (entry[0] === Gq[fi]) { found = entry[1]; break; }
      }
      if (found === null) break;                                     // EOF -> 1530
      fortunes.push({ no: Gq[fi], text: found });
    }
    var result = { T1:T1, SM:SM, MD:MD, LA:LA, E:E.slice(1,14), T8:T8, T9:T9,
      I:Iarr, G:G.slice(1,15), chars27:chars27, chars8:chars8, stems:stems,
      branches:branches, bottom:bottom, T6:T6, fortuneNos:Gq, fortunes:fortunes };
    st.reset();                                                      // 1560 CLEAR:RUN
    return result;
  }

  var api = { VAL:VAL, STRsingle:STRsingle, STRdouble:STRdouble, MID:MID, LEFT:LEFT,
    RIGHT:RIGHT, State:State, chain1580:chain1580, modeSix:modeSix,
    modeTimeT1:modeTimeT1, gua:gua, LINES:LINES, H27:H27, H8:H8, H10:H10, H12:H12 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.KWA = api;
})(typeof window !== "undefined" ? window : globalThis);
