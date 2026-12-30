// 《三國演義》DOS 網頁版 第一輪
// 證據來源：原版字串（主選單/劇本/指令樹）、BASEMAS/BASESTA/BASEGEN 數據、
// DATA1/DATA3 提取圖。未解公式（內政/戰鬥/AI）不自創，指令以「尚未實作」明示。
(function () {
  "use strict";
  var DATA = window.SANGUO_DATA;
  var screen = document.getElementById("screen");
  var state = { scene: "intro", scenario: 0, rulerSlot: 0, difficulty: 5,
                month: 1, yearName: "", prov: 8, font: "kai",
                music: true, sound: true, voice: true };
  var SLOT_COLORS = ["#00aa00","#5555ff","#ff5555","#ffff55","#ff55ff","#aaaaaa",
                     "#00aaaa","#aa5500","#55ff55","#555555","#ffffff","#aa0000",
                     "#0000aa","#00aa55","#aa00aa","#555500"];
  var RANKS = ["君主","軍師","參軍","主簿","謀士","大將","副將","裨將","牙將"];
  var ZHOU = ["幽州","冀州","青州","弁州","充州","司隸","徐州","雍州","涼州","豫州","揚州","荊州","益州","交州"];
  var COMMANDS = {
    "查看": ["選擇州郡","將軍列表","檢視將軍","領土列表","郡地理誌","君主物品"],
    "軍事": ["調動軍隊","發動戰役","運送錢糧"],
    "兵士": ["訓練兵士","徵兵","購買武器","調整兵力"],
    "內政": ["土地開發","洪水防冶","建築關寨","休息"],
    "商業": ["買入米糧","賣出米糧","開倉賑民"],
    "人事": ["尋訪人才","登用人才","賞賜金帛","撤職"],
    "君主": ["指定軍師","指定太守","郡縣自冶","賞賜物品","登用他國人才"],
    "謀略": ["驅虎吞狼","遠交近攻","偽書使疑","策反人民","聯合出兵"],
    "其他": ["結束","儲存","音樂","音效","延時","戰役","年號","語音","調整"]
  };
  var TOP = Object.keys(COMMANDS);

  function el(html) { screen.innerHTML = html; }
  function sc() { return DATA[state.scenario]; }
  function ruler() { return sc().rulers.filter(function(r){return r.slot===state.rulerSlot;})[0]; }
  function provById(id) { return sc().provinces.filter(function(p){return p.id===id;})[0]; }
  function ownerName(p) {
    if (p.owner >= 16) return "（空白地）";
    var r = sc().rulers.filter(function(x){return x.slot===p.owner;})[0];
    return r ? r.name : "（空白地）";
  }
  function faceImg(gid, cls) {
    return '<img class="' + (cls||"") + '" src="image/F' + ("00"+gid).slice(-3) +
           '.FAC.png" alt="" onerror="this.style.display=\'none\'">';
  }

  function showIntro() {
    state.scene = "intro";
    el('<div class="intro"><div class="poem"><img class="pix" src="image/TZUE.IMG.png" alt="臨江仙"></div>' +
       '<div class="sunset"><img class="pix" src="image/SANTL.IMG.png" alt="">' +
       '<img class="pix" src="image/SANTR.IMG.png" alt=""></div>' +
       '<div class="hint">按任意鍵或點畫面繼續</div></div>');
    screen.onclick = showMenu;
  }

  function showMenu() {
    state.scene = "menu"; screen.onclick = null;
    el('<div class="menu"><div class="plaque">' +
       '<img class="pix" src="image/MENU0A.IMG.png" alt="三國">' +
       '<img class="pix" src="image/MENU0B.IMG.png" alt="演義"></div>' +
       '<div class="cols"><div class="side">主選擇單</div><div class="btns">' +
       '<button data-m="1">1.開始新遊戲</button><button data-m="4">4.使用隸書字</button>' +
       '<button data-m="2">2.載入舊進度</button><button data-m="5">5.音樂欣賞</button>' +
       '<button data-m="3">3.使用楷書字</button><button data-m="6">6.回作業系統</button>' +
       '</div></div></div>');
    screen.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () { menuPick(b.dataset.m); };
    });
  }
  function menuPick(m) {
    if (m === "1") showScenario();
    else if (m === "2") loadGame();
    else if (m === "3") { document.body.classList.remove("lishu"); state.font = "kai"; }
    else if (m === "4") { document.body.classList.add("lishu"); state.font = "lishu"; }
    else if (m === "5") showMusic();
    else if (m === "6") {
      el('<div class="panel-screen"><h1>回作業系統</h1>' +
         '<p class="note">網頁版無法回到 DOS。點下方按鈕回主選單。</p>' +
         '<div class="opts"><button id="back">回主選單</button></div></div>');
      document.getElementById("back").onclick = showMenu;
    }
  }
  function showMusic() {
    state.scene = "music";
    var songs = ["思古","小徑","風雲","戰鼓","末路"];
    el('<div class="panel-screen"><h1>音樂欣賞</h1><div class="opts">' +
       songs.map(function(s,i){return '<button data-s="'+i+'">'+(i+1)+'.'+s+'</button>';}).join("") +
       '<button id="back">回主選單</button></div>' +
       '<p class="note">曲目名來自原版字串；MUS 樂曲事件格式尚未解出，本輪無聲音（未解，明示）。</p></div>');
    document.getElementById("back").onclick = showMenu;
  }

  function showScenario() {
    state.scene = "scenario";
    el('<div class="panel-screen"><h1>請選擇劇本</h1><div class="opts">' +
       DATA.map(function(s,i){return '<button data-i="'+i+'">'+(i+1)+' '+s.name+'</button>';}).join("") +
       '</div><p class="note">六個時期來自原版字串與 BASE*.001-.006 數據。</p></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick = function(){ state.scenario = +b.dataset.i; showRuler(); };
    });
  }
  function showRuler() {
    state.scene = "ruler";
    el('<div class="panel-screen"><h1>' + sc().name + '　第1位，請選擇君主</h1>' +
       '<div class="ruler-grid">' +
       sc().rulers.map(function(r){
         return '<button data-slot="'+r.slot+'">' + faceImg(r.gid) +
                '<div class="nm"><span style="color:'+SLOT_COLORS[r.slot]+'">■</span> ' +
                r.name + '</div></button>';
       }).join("") + '</div>' +
       '<p class="note">君主名單來自 BASEMAS 君主槽；肖像編號對應武將編號為推測（F%03d.FAC）。' +
       '原版可 0-16 人玩與自創君主，本輪先做單人（追加簡化，明示）。</p></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick = function(){ state.rulerSlot = +b.dataset.slot; showDifficulty(); };
    });
  }
  function showDifficulty() {
    state.scene = "difficulty";
    var btns = "";
    for (var d = 1; d <= 20; d++) btns += '<button data-d="'+d+'">'+d+'</button>';
    el('<div class="panel-screen"><h1>請設定難度(1-20)</h1><div class="opts">'+btns+'</div>' +
       '<p class="note">增強版難度 1-20（README.DOC）；11-20 防守方主帥軍滅不算敗。' +
       '難度實際影響公式尚未反編譯證實，本輪只記錄設定。</p></div>');
    screen.querySelectorAll("button").forEach(function(b){
      b.onclick = function(){
        state.difficulty = +b.dataset.d; state.month = 1;
        var mine = sc().provinces.filter(function(p){return p.owner===state.rulerSlot;});
        state.prov = mine.length ? mine[0].id : 8;
        showMap("主公，請下您的命令:");
      };
    });
  }

  var mapImgs = null;
  function loadMapImgs(cb) {
    if (mapImgs) return cb(mapImgs);
    var names = ["MAINMAP4.IMG.png","MAINMAP5.IMG.png"];
    var imgs = [], done = 0;
    names.forEach(function(n,i){
      var im = new Image();
      im.onload = im.onerror = function(){ if (++done === names.length) { mapImgs = imgs; cb(imgs); } };
      im.src = "image/" + n; imgs[i] = im;
    });
  }
  function drawMap(canvas) {
    loadMapImgs(function(imgs){
      var ctx = canvas.getContext("2d");
      var W = canvas.width = canvas.clientWidth * (window.devicePixelRatio||1);
      var H = canvas.height = canvas.clientHeight * (window.devicePixelRatio||1);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#000"; ctx.fillRect(0,0,W,H);
      var scale = Math.min(W/336, H/336);
      var ox = (W - 336*scale)/2, oy = (H - 336*scale)/2;
      ctx.drawImage(imgs[0], ox, oy, 168*scale, 336*scale);
      ctx.drawImage(imgs[1], ox+168*scale, oy, 168*scale, 336*scale);
      sc().provinces.forEach(function(p){
        var x = ox + (p.x+18)*scale, y = oy + (p.y+14)*scale;
        ctx.fillStyle = p.owner < 16 ? SLOT_COLORS[p.owner] : "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, Math.max(4, 7*scale), 0, 7); ctx.fill();
        ctx.strokeStyle = p.id === state.prov ? "#ff0000" : "#000";
        ctx.lineWidth = p.id === state.prov ? 3 : 1; ctx.stroke();
        ctx.fillStyle = "#000"; ctx.font = "bold " + Math.max(10,13*scale) + "px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(p.id, x, y);
      });
      canvas._geo = {ox:ox, oy:oy, scale:scale};
    });
  }
  function season() { return ["春","夏","秋","冬"][Math.floor((state.month-1)/3)%4]; }
  function showMap(dialogText) {
    state.scene = "map"; screen.onclick = null;
    var p = provById(state.prov), r = ruler();
    var gensHere = sc().generals.filter(function(g){return g.prov===p.id && g.age>0 && g.age<200;});
    var troops = gensHere.reduce(function(a,g){return a+g.troops;},0);
    el('<div class="map-screen">' +
       '<div class="map-left">' + sc().name + '　' + state.month + '月' + season() + '</div>' +
       '<div class="map-mid"><canvas id="mapcv"></canvas></div>' +
       '<div class="map-right"><div class="info">' +
       (r ? faceImg(r.gid, "face") : "") +
       '<h2>' + p.name + '</h2> ' + ZHOU[p.zhou] + ' ' + p.id + '<br>' +
       '君主 ' + ownerName(p) + '<br>' +
       '土地價值 ' + p.land + '<br>洪水率 ' + p.flood + '<br>' +
       '民眾忠誠 ' + p.loyal + '<br>人口 ' + p.pop + '<br>' +
       '<span class="gold">金 ' + p.gold + '</span><br>' +
       '<span class="gold">米 ' + p.rice + '</span><br>' +
       '現役將 ' + gensHere.length + '<br>兵士 ' + troops + '<br>' +
       '難度 ' + state.difficulty + '　您是 ' + (r?r.name:"") +
       '</div><div class="dialog" id="dialog">' + (dialogText||"") + '</div>' +
       '<div class="cmd-grid" id="cmds">' +
       TOP.map(function(t,i){return '<button data-t="'+t+'">'+(i+1)+'.'+t+'</button>';}).join("") +
       '<button data-t="__menu">回主選單</button></div></div></div>');
    var canvas = document.getElementById("mapcv");
    drawMap(canvas);
    canvas.onclick = function(ev){
      var rect = canvas.getBoundingClientRect(), g = canvas._geo;
      if (!g) return;
      var mx = (ev.clientX-rect.left)*(window.devicePixelRatio||1);
      var my = (ev.clientY-rect.top)*(window.devicePixelRatio||1);
      var best = null, bd = 1e9;
      sc().provinces.forEach(function(pp){
        var dx = g.ox+pp.x*g.scale-mx, dy = g.oy+pp.y*g.scale-my, d = dx*dx+dy*dy;
        if (d < bd) { bd = d; best = pp; }
      });
      if (best) { state.prov = best.id; showMap(best.name + "（" + best.id + "）君主 " + ownerName(best)); }
    };
    document.getElementById("cmds").querySelectorAll("button").forEach(function(b){
      b.onclick = function(){
        if (b.dataset.t === "__menu") showMenu(); else showSub(b.dataset.t);
      };
    });
  }
  function setDialog(t) { var d = document.getElementById("dialog"); if (d) d.textContent = t; }
  function showSub(top) {
    var grid = document.getElementById("cmds");
    setDialog(top + "：請選擇");
    grid.innerHTML = COMMANDS[top].map(function(s,i){
      return '<button data-s="'+s+'">'+(i+1)+'.'+s+'</button>';
    }).join("") + '<button data-s="__back">0.返回</button>';
    grid.querySelectorAll("button").forEach(function(b){
      b.onclick = function(){ doCommand(top, b.dataset.s); };
    });
  }
  function backToTop(msg) { showMap(msg); }
  function doCommand(top, sub) {
    if (sub === "__back") return backToTop("主公，請下您的命令:");
    if (top === "查看") return viewCommand(sub);
    if (top === "其他") {
      if (sub === "結束") {
        state.month++; if (state.month > 12) state.month = 1;
        return backToTop("進入" + state.month + "月" + season() + "。（回合結算公式未解，本輪只推進月份）");
      }
      if (sub === "儲存") return saveGame();
      if (sub === "音樂") { state.music = !state.music; return backToTop("音樂狀態" + (state.music?"開啟":"關閉")); }
      if (sub === "音效") { state.sound = !state.sound; return backToTop("音效狀態" + (state.sound?"開啟":"關閉")); }
      if (sub === "語音") { state.voice = !state.voice; return backToTop("語音狀態" + (state.voice?"開啟":"關閉") + "（OKR 語音編碼未解，無聲）"); }
      return backToTop(sub + "：尚未實作（參數公式未解）。");
    }
    return backToTop(sub + "：尚未實作（公式未經反編譯證實，不自創規則）。");
  }
  function viewCommand(sub) {
    var p = provById(state.prov);
    if (sub === "選擇州郡") return backToTop("點地圖上的郡號選擇州郡。");
    if (sub === "將軍列表" || sub === "檢視將軍") {
      var gens = sc().generals.filter(function(g){return g.prov===p.id && g.age>0 && g.age<200;});
      return showList(p.name + " 將軍列表",
        ["姓名","年齡","體能","謀略","戰力","魅力","職位","忠誠","兵士"],
        gens.map(function(g){return [g.name,g.age,g.stats[0],g.stats[1],g.stats[2],g.stats[3],
                                     RANKS[g.rank]||g.rank,g.loyalty===255?"-":g.loyalty,g.troops];}));
    }
    if (sub === "領土列表") {
      var mine = sc().provinces.filter(function(x){return x.owner===state.rulerSlot;});
      return showList(ruler().name + " 領土列表", ["郡","州","金","米","人口","土地","洪水","民忠"],
        mine.map(function(x){return [x.id+" "+x.name,ZHOU[x.zhou],x.gold,x.rice,x.pop,x.land,x.flood,x.loyal];}));
    }
    if (sub === "郡地理誌") {
      return showList("郡地理誌", ["郡","州","君主","鄰接郡"],
        sc().provinces.map(function(x){return [x.id+" "+x.name,ZHOU[x.zhou],ownerName(x),x.neighbors.join(",")];}));
    }
    if (sub === "君主物品") {
      var items = ["玉璽","兵書","寶刀","美女","駿馬"];
      return showList(ruler().name + " 君主物品", ["物品","數量"],
        items.map(function(n,i){return [n, ruler().items[i]];}));
    }
    return backToTop(sub + "：尚未實作。");
  }
  function showList(title, heads, rows) {
    state.scene = "list";
    el('<div class="list-screen"><h1>' + title + '</h1><table><tr>' +
       heads.map(function(h){return "<th>"+h+"</th>";}).join("") + '</tr>' +
       rows.map(function(r){return "<tr>"+r.map(function(c){return "<td>"+c+"</td>";}).join("")+"</tr>";}).join("") +
       '</table><button class="back" id="back">返回</button></div>');
    document.getElementById("back").onclick = function(){ showMap("主公，請下您的命令:"); };
  }
  function saveGame() {
    try {
      localStorage.setItem("sanguo_save", JSON.stringify(
        {scenario:state.scenario, rulerSlot:state.rulerSlot,
         difficulty:state.difficulty, month:state.month, prov:state.prov}));
      backToTop("已儲存（瀏覽器 localStorage，網頁版追加）。");
    } catch (e) { backToTop("儲存失敗：" + e.message); }
  }
  function loadGame() {
    try {
      var s = JSON.parse(localStorage.getItem("sanguo_save") || "null");
      if (!s) { showMenu(); alert("沒有舊進度。"); return; }
      state.scenario = s.scenario; state.rulerSlot = s.rulerSlot;
      state.difficulty = s.difficulty; state.month = s.month; state.prov = s.prov;
      showMap("已載入舊進度。主公，請下您的命令:");
    } catch (e) { showMenu(); }
  }

  document.addEventListener("keydown", function(ev){
    if (state.scene === "intro") { showMenu(); return; }
    if (state.scene === "menu" && ev.key >= "1" && ev.key <= "6") menuPick(ev.key);
  });
  document.querySelectorAll("#touchbar button").forEach(function(b){
    b.onclick = function(){
      var k = b.dataset.key;
      document.dispatchEvent(new KeyboardEvent("keydown", {key:k}));
      if (state.scene === "intro") showMenu();
    };
  });
  window.addEventListener("resize", function(){
    if (state.scene === "map") { var c = document.getElementById("mapcv"); if (c) drawMap(c); }
  });
  // 測試鉤子（截圖驗證用，不影響遊玩）
  window.__sanguo = { state: state, showMenu: showMenu, showScenario: showScenario,
                      showRuler: showRuler, showMap: showMap };
  var hash = location.hash.replace("#","");
  if (hash === "menu") showMenu();
  else if (hash === "scenario") showScenario();
  else if (hash === "ruler") showRuler();
  else if (hash === "map") { state.prov = 8; showMap("劉備 主公:請對(8)齊郡下您的命令:"); }
  else showIntro();
})();
